import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionToken,
  getAdminCookieOptions,
  getAdminSecurityWarnings,
  isAdminAuthConfigured,
  isAdminAuthenticated,
  verifyAdminPassword,
} from "@/lib/admin-auth";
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

const MAX_AUTH_BODY_BYTES = 4 * 1024;
const AUTH_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_PER_IP = 5;
const MAX_FAILED_GLOBAL = 30;
const GLOBAL_FAILURE_KEY = "admin-auth:fail:global";

export async function GET() {
  const configured = isAdminAuthConfigured();
  const authenticated = configured ? await isAdminAuthenticated() : false;
  return NextResponse.json(
    {
      configured,
      authenticated,
      securityWarnings: authenticated ? getAdminSecurityWarnings() : undefined,
    },
    { headers: NO_STORE_HEADERS },
  );
}

export async function POST(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const contentTypeError = requireJsonContentType(request);
  if (contentTypeError) return contentTypeError;

  if (!isAdminAuthConfigured()) {
    return jsonError(
      "Admin console is not configured. Set ADMIN_PASSWORD on the server.",
      503,
    );
  }

  const clientIp = getClientIp(request);
  const ipKey = `admin-auth:fail:ip:${clientIp}`;

  const ipStatus = getRateLimitStatus(ipKey, MAX_FAILED_PER_IP, AUTH_WINDOW_MS);
  if (!ipStatus.allowed) {
    return rateLimitedResponse(ipStatus.retryAfterSeconds);
  }

  const globalStatus = getRateLimitStatus(
    GLOBAL_FAILURE_KEY,
    MAX_FAILED_GLOBAL,
    AUTH_WINDOW_MS,
  );
  if (!globalStatus.allowed) {
    return rateLimitedResponse(globalStatus.retryAfterSeconds);
  }

  const parsedBody = await readJsonBodyWithLimit(request, MAX_AUTH_BODY_BYTES);
  if (!parsedBody.ok) return parsedBody.response;

  const body = parsedBody.data as { password?: unknown } | null;
  const password = body && typeof body === "object" && typeof body.password === "string"
    ? body.password
    : "";

  if (!verifyAdminPassword(password)) {
    consumeRateLimit(ipKey, MAX_FAILED_PER_IP, AUTH_WINDOW_MS);
    consumeRateLimit(GLOBAL_FAILURE_KEY, MAX_FAILED_GLOBAL, AUTH_WINDOW_MS);
    return jsonError("Incorrect admin password.", 401);
  }

  resetRateLimit(ipKey);

  const token = createAdminSessionToken();
  const response = NextResponse.json(
    {
      ok: true,
      securityWarnings: getAdminSecurityWarnings(),
    },
    { headers: NO_STORE_HEADERS },
  );
  response.cookies.set(ADMIN_COOKIE_NAME, token, getAdminCookieOptions());
  return response;
}

export async function DELETE(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const response = NextResponse.json(
    { ok: true },
    { headers: NO_STORE_HEADERS },
  );
  response.cookies.set(ADMIN_COOKIE_NAME, "", {
    ...getAdminCookieOptions(),
    maxAge: 0,
  });
  return response;
}
