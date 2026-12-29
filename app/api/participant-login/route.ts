import { NextResponse } from "next/server";
import {
  PARTICIPANT_COOKIE_NAME,
  createParticipantSessionToken,
  getParticipantCookieOptions,
} from "@/lib/admin-auth";
import { verifyParticipantCredentials } from "@/lib/admin-store";
import {
  consumeRateLimit,
  getClientIp,
  getRateLimitStatus,
  resetRateLimit,
} from "@/lib/rate-limit";
import {
  NO_STORE_HEADERS,
  jsonError,
  rateLimitedResponse,
  readJsonBodyWithLimit,
  requireJsonContentType,
  verifySameOrigin,
} from "@/lib/request-security";

export const dynamic = "force-dynamic";

const MAX_LOGIN_BODY_BYTES = 4 * 1024;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS_PER_IP = 20;
const MAX_FAILED_PER_EMAIL = 10;

export async function POST(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const contentTypeError = requireJsonContentType(request);
  if (contentTypeError) return contentTypeError;

  const clientIp = getClientIp(request);
  const ipLimit = consumeRateLimit(`participant-login:ip:${clientIp}`, MAX_ATTEMPTS_PER_IP, LOGIN_WINDOW_MS);
  if (!ipLimit.allowed) {
    return rateLimitedResponse(ipLimit.retryAfterSeconds);
  }

  const parsedBody = await readJsonBodyWithLimit(request, MAX_LOGIN_BODY_BYTES);
  if (!parsedBody.ok) return parsedBody.response;

  const body = parsedBody.data as { email?: unknown; accessCode?: unknown } | null;
  const email = body && typeof body === "object" && typeof body.email === "string" ? body.email : "";
  const accessCode =
    body && typeof body === "object" && typeof body.accessCode === "string" ? body.accessCode : "";

  const normalizedEmail = email.trim().toLowerCase().slice(0, 254);
  const emailFailKey = `participant-login:fail:email:${normalizedEmail}`;

  if (normalizedEmail) {
    const emailStatus = getRateLimitStatus(emailFailKey, MAX_FAILED_PER_EMAIL, LOGIN_WINDOW_MS);
    if (!emailStatus.allowed) {
      return rateLimitedResponse(emailStatus.retryAfterSeconds);
    }
  }

  const participant = verifyParticipantCredentials(email, accessCode);
  if (!participant) {
    if (normalizedEmail) {
      consumeRateLimit(emailFailKey, MAX_FAILED_PER_EMAIL, LOGIN_WINDOW_MS);
    }
    return jsonError("Invalid credentials.", 401);
  }

  if (normalizedEmail) {
    resetRateLimit(emailFailKey);
  }

  const token = createParticipantSessionToken(participant.email);
  const response = NextResponse.json(
    { participant },
    { headers: NO_STORE_HEADERS },
  );
  response.cookies.set(PARTICIPANT_COOKIE_NAME, token, getParticipantCookieOptions());
  return response;
}

export async function DELETE(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const response = NextResponse.json(
    { ok: true },
    { headers: NO_STORE_HEADERS },
  );
  response.cookies.set(PARTICIPANT_COOKIE_NAME, "", {
    ...getParticipantCookieOptions(),
    maxAge: 0,
  });
  return response;
}
