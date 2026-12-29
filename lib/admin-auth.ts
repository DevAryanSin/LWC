import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

if (typeof window !== "undefined") {
  throw new Error("lib/admin-auth must only be imported on the server.");
}

export const ADMIN_COOKIE_NAME = "gdgoc_admin_session";
export const PARTICIPANT_COOKIE_NAME = "gdgoc_participant_session";

const SESSION_DURATION_SECONDS = 60 * 60 * 12; // 12 hours
const PARTICIPANT_SESSION_DURATION_SECONDS = 60 * 60 * 4; // 4 hours
const MAX_PASSWORD_LENGTH = 512;
const MIN_RECOMMENDED_PASSWORD_LENGTH = 12;
const CLOCK_SKEW_SECONDS = 60;

// SHA-256 digest of the legacy fallback password that was previously hardcoded.
// Stored as a hash so the plaintext secret is not kept in source control.
const LEGACY_COMPROMISED_PASSWORD_SHA256 =
  "1a4eacf10e52ca072c206ab16f8e6602c22c3d92df0bf0956d520d06c31ed5de";

const FALLBACK_PROCESS_PARTICIPANT_KEY = randomBytes(32);
const derivedKeyCache = new Map<string, Buffer>();

function getConfiguredAdminPassword(): string | null {
  const configured = process.env.ADMIN_PASSWORD?.trim();
  return configured && configured.length > 0 ? configured : null;
}

function getConfiguredAdminSessionSecret(): string | null {
  const configured = process.env.ADMIN_SESSION_SECRET?.trim();
  return configured && configured.length > 0 ? configured : null;
}

function getConfiguredParticipantSessionSecret(): string | null {
  const configured = process.env.PARTICIPANT_SESSION_SECRET?.trim();
  return configured && configured.length > 0 ? configured : null;
}

function sha256Buffer(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

function deriveScopedKeyFromPassword(password: string, salt: string): Buffer {
  const cacheKey = `${salt}:${sha256Buffer(password).toString("hex")}`;
  const cached = derivedKeyCache.get(cacheKey);
  if (cached) return cached;

  const derived = scryptSync(password, salt, 32);
  if (derivedKeyCache.size > 8) {
    derivedKeyCache.clear();
  }
  derivedKeyCache.set(cacheKey, derived);
  return derived;
}

function deriveScopedKeyFromSecret(secret: string, domain: string): Buffer {
  return createHmac("sha256", secret).update(domain, "utf8").digest();
}

export function isAdminAuthConfigured(): boolean {
  return getConfiguredAdminPassword() !== null;
}

export function isAdminSessionSecretConfigured(): boolean {
  return getConfiguredAdminSessionSecret() !== null;
}

export function isWeakAdminPassword(): boolean {
  const configured = getConfiguredAdminPassword();
  if (!configured) return true;
  if (configured.length < MIN_RECOMMENDED_PASSWORD_LENGTH) return true;
  const digest = sha256Buffer(configured).toString("hex");
  return digest === LEGACY_COMPROMISED_PASSWORD_SHA256;
}

function getAdminSigningKey(): Buffer | null {
  const configuredSecret = getConfiguredAdminSessionSecret();
  if (configuredSecret) {
    return deriveScopedKeyFromSecret(configuredSecret, "gdgoc-lwc-admin-session-v2");
  }
  const password = getConfiguredAdminPassword();
  if (!password) return null;
  return deriveScopedKeyFromPassword(password, "gdgoc-lwc-admin-kdf-v2");
}

function getParticipantSigningKey(): Buffer {
  const participantSecret = getConfiguredParticipantSessionSecret();
  if (participantSecret) {
    return deriveScopedKeyFromSecret(participantSecret, "gdgoc-lwc-participant-session-v1");
  }
  const adminSecret = getConfiguredAdminSessionSecret();
  if (adminSecret) {
    return deriveScopedKeyFromSecret(adminSecret, "gdgoc-lwc-participant-session-v1");
  }
  const password = getConfiguredAdminPassword();
  if (password) {
    return deriveScopedKeyFromPassword(password, "gdgoc-lwc-participant-kdf-v1");
  }
  return FALLBACK_PROCESS_PARTICIPANT_KEY;
}

export function verifyAdminPassword(candidate: string): boolean {
  const configured = getConfiguredAdminPassword();
  if (!configured) return false;
  if (typeof candidate !== "string" || candidate.length === 0 || candidate.length > MAX_PASSWORD_LENGTH) {
    return false;
  }

  const expected = sha256Buffer(configured);
  const provided = sha256Buffer(candidate);
  return timingSafeEqual(expected, provided);
}

interface AdminSessionPayload {
  typ: "admin";
  jti: string;
  iat: number;
  exp: number;
}

interface ParticipantSessionPayload {
  typ: "participant";
  sub: string;
  jti: string;
  iat: number;
  exp: number;
}

function signEncodedPayload(encodedPayload: string, key: Buffer): string {
  return createHmac("sha256", key).update(encodedPayload, "utf8").digest("base64url");
}

function verifySignedToken<T extends { iat: number; exp: number }>(
  token: string | undefined,
  key: Buffer | null,
  maxLifetimeSeconds: number,
  validate: (parsed: Partial<T>) => parsed is T,
): T | null {
  if (!token || !key || token.length > 1024) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = signEncodedPayload(encodedPayload, key);
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  const providedBuf = Buffer.from(providedSig, "utf8");

  if (expectedBuf.length !== providedBuf.length) return null;
  if (!timingSafeEqual(expectedBuf, providedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8"),
    ) as Partial<T>;
    if (!parsed || typeof parsed !== "object") return null;
    if (typeof parsed.iat !== "number" || typeof parsed.exp !== "number") return null;
    if (!Number.isFinite(parsed.iat) || !Number.isFinite(parsed.exp)) return null;

    const now = Math.floor(Date.now() / 1000);
    if (parsed.iat > now + CLOCK_SKEW_SECONDS) return null;
    if (parsed.exp <= now) return null;
    if (parsed.exp <= parsed.iat || parsed.exp - parsed.iat > maxLifetimeSeconds) return null;

    return validate(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function createAdminSessionToken(): string {
  const key = getAdminSigningKey();
  if (!key) {
    throw new Error("Admin authentication is not configured.");
  }

  const now = Math.floor(Date.now() / 1000);
  const payload: AdminSessionPayload = {
    typ: "admin",
    jti: randomBytes(16).toString("base64url"),
    iat: now,
    exp: now + SESSION_DURATION_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = signEncodedPayload(encodedPayload, key);
  return `${encodedPayload}.${signature}`;
}

export function verifyAdminSessionToken(token: string | undefined): boolean {
  const parsed = verifySignedToken<AdminSessionPayload>(
    token,
    getAdminSigningKey(),
    SESSION_DURATION_SECONDS,
    (candidate): candidate is AdminSessionPayload =>
      candidate.typ === "admin" &&
      typeof candidate.jti === "string" &&
      candidate.jti.length >= 16,
  );
  return parsed !== null;
}

export async function isAdminAuthenticated(): Promise<boolean> {
  if (!isAdminAuthConfigured()) return false;
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token);
}

export function getAdminCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  };
}

export function createParticipantSessionToken(email: string): string {
  const normalizedEmail = email.trim().toLowerCase();
  const now = Math.floor(Date.now() / 1000);
  const payload: ParticipantSessionPayload = {
    typ: "participant",
    sub: normalizedEmail,
    jti: randomBytes(16).toString("base64url"),
    iat: now,
    exp: now + PARTICIPANT_SESSION_DURATION_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = signEncodedPayload(encodedPayload, getParticipantSigningKey());
  return `${encodedPayload}.${signature}`;
}

export function verifyParticipantSessionToken(token: string | undefined): string | null {
  const parsed = verifySignedToken<ParticipantSessionPayload>(
    token,
    getParticipantSigningKey(),
    PARTICIPANT_SESSION_DURATION_SECONDS,
    (candidate): candidate is ParticipantSessionPayload =>
      candidate.typ === "participant" &&
      typeof candidate.sub === "string" &&
      candidate.sub.length > 0 &&
      candidate.sub.length <= 254 &&
      typeof candidate.jti === "string" &&
      candidate.jti.length >= 16,
  );
  return parsed ? parsed.sub : null;
}

export async function getAuthenticatedParticipantEmail(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(PARTICIPANT_COOKIE_NAME)?.value;
  return verifyParticipantSessionToken(token);
}

export function getParticipantCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: PARTICIPANT_SESSION_DURATION_SECONDS,
  };
}

export function getAdminSecurityWarnings(): {
  weakPassword: boolean;
  missingSessionSecret: boolean;
} {
  return {
    weakPassword: isWeakAdminPassword(),
    missingSessionSecret: !isAdminSessionSecretConfigured(),
  };
}

export function constantTimeEqualString(expected: string, candidate: string): boolean {
  const expectedDigest = sha256Buffer(expected);
  const candidateDigest = sha256Buffer(candidate);
  return timingSafeEqual(expectedDigest, candidateDigest);
}
