import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "gdgoc_admin_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 12; // 12 hours
const DEFAULT_ADMIN_PASSWORD = "gdgoc-admin-2026";

function getAdminPassword(): string {
  const configured = process.env.ADMIN_PASSWORD?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_ADMIN_PASSWORD;
}

export function isUsingDefaultAdminPassword(): boolean {
  const configured = process.env.ADMIN_PASSWORD?.trim();
  return !configured;
}

function getSigningSecret(): string {
  const configuredSecret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (configuredSecret && configuredSecret.length > 0) {
    return configuredSecret;
  }
  return createHash("sha256")
    .update(`${getAdminPassword()}:gdgoc-lwc-admin-session-v1`)
    .digest("hex");
}

function sha256Buffer(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

export function verifyAdminPassword(candidate: string): boolean {
  if (!candidate) return false;
  const expected = sha256Buffer(getAdminPassword());
  const provided = sha256Buffer(candidate);
  return timingSafeEqual(expected, provided);
}

interface SessionPayload {
  iat: number;
  exp: number;
}

function signPayload(encodedPayload: string): string {
  return createHmac("sha256", getSigningSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export function createAdminSessionToken(): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    iat: now,
    exp: now + SESSION_DURATION_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = signPayload(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

export function verifyAdminSessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return false;

  const expectedSig = signPayload(encodedPayload);
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  const providedBuf = Buffer.from(providedSig, "utf8");

  if (expectedBuf.length !== providedBuf.length) return false;
  if (!timingSafeEqual(expectedBuf, providedBuf)) return false;

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8"),
    ) as Partial<SessionPayload>;
    if (typeof parsed.exp !== "number") return false;
    const now = Math.floor(Date.now() / 1000);
    return parsed.exp > now;
  } catch {
    return false;
  }
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token);
}

export function getAdminCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  };
}
