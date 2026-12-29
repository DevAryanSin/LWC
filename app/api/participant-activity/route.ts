import { NextResponse } from "next/server";
import { getAuthenticatedParticipantEmail } from "@/lib/admin-auth";
import { recordParticipantCardDownload } from "@/lib/admin-store";
import { consumeRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  NO_STORE_HEADERS,
  jsonError,
  rateLimitedResponse,
  readJsonBodyWithLimit,
  requireJsonContentType,
  verifySameOrigin,
} from "@/lib/request-security";

export const dynamic = "force-dynamic";

const MAX_ACTIVITY_BODY_BYTES = 4 * 1024;
const ACTIVITY_WINDOW_MS = 10 * 60 * 1000;
const MAX_EVENTS_PER_USER = 20;
const MAX_EVENTS_PER_IP = 40;

export async function POST(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const contentTypeError = requireJsonContentType(request);
  if (contentTypeError) return contentTypeError;

  const authenticatedEmail = await getAuthenticatedParticipantEmail();
  if (!authenticatedEmail) {
    return jsonError("Unauthorized.", 401);
  }

  const clientIp = getClientIp(request);
  const ipLimit = consumeRateLimit(`participant-activity:ip:${clientIp}`, MAX_EVENTS_PER_IP, ACTIVITY_WINDOW_MS);
  if (!ipLimit.allowed) {
    return rateLimitedResponse(ipLimit.retryAfterSeconds);
  }

  const userLimit = consumeRateLimit(
    `participant-activity:user:${authenticatedEmail}`,
    MAX_EVENTS_PER_USER,
    ACTIVITY_WINDOW_MS,
  );
  if (!userLimit.allowed) {
    return rateLimitedResponse(userLimit.retryAfterSeconds);
  }

  const parsedBody = await readJsonBodyWithLimit(request, MAX_ACTIVITY_BODY_BYTES);
  if (!parsedBody.ok) return parsedBody.response;

  const body = parsedBody.data as {
    event?: unknown;
    displayName?: unknown;
  } | null;

  if (!body || typeof body !== "object" || body.event !== "card_downloaded") {
    return jsonError("Invalid payload.", 400);
  }

  const displayName =
    typeof body.displayName === "string" ? body.displayName.slice(0, 120) : undefined;

  const ok = recordParticipantCardDownload(authenticatedEmail, displayName);
  if (!ok) {
    return jsonError("Unauthorized.", 401);
  }

  return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
}
