import { NextResponse } from "next/server";
import { getAdminSecurityWarnings, isAdminAuthenticated } from "@/lib/admin-auth";
import {
  type AdminParticipantPatch,
  bulkUpdateParticipants,
  getAdminDashboardData,
  importOverrides,
  resetAllOverrides,
  updateParticipantOverride,
} from "@/lib/admin-store";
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

const MAX_PATCH_BODY_BYTES = 512 * 1024;
const MAX_BULK_EMAILS = 500;
const PATCH_RATE_LIMIT = 60;
const PATCH_WINDOW_MS = 60 * 1000;

async function requireAdmin() {
  const ok = await isAdminAuthenticated();
  if (!ok) {
    return jsonError("Unauthorized", 401);
  }
  return null;
}

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;

  const data = getAdminDashboardData();
  return NextResponse.json(
    {
      ...data,
      securityWarnings: getAdminSecurityWarnings(),
    },
    { headers: NO_STORE_HEADERS },
  );
}

export async function PATCH(request: Request) {
  const originError = verifySameOrigin(request);
  if (originError) return originError;

  const contentTypeError = requireJsonContentType(request);
  if (contentTypeError) return contentTypeError;

  const denied = await requireAdmin();
  if (denied) return denied;

  const clientIp = getClientIp(request);
  const limit = consumeRateLimit(`admin-patch:${clientIp}`, PATCH_RATE_LIMIT, PATCH_WINDOW_MS);
  if (!limit.allowed) {
    return rateLimitedResponse(limit.retryAfterSeconds);
  }

  const parsedBody = await readJsonBodyWithLimit(request, MAX_PATCH_BODY_BYTES);
  if (!parsedBody.ok) return parsedBody.response;

  if (!parsedBody.data || typeof parsedBody.data !== "object" || Array.isArray(parsedBody.data)) {
    return jsonError("Invalid JSON payload.", 400);
  }
  const body = parsedBody.data as Record<string, unknown>;

  const action = body.action;

  if (action === "reset_all") {
    if (body.confirm !== true) {
      return jsonError("Reset confirmation is required.", 400);
    }
    resetAllOverrides();
    const data = getAdminDashboardData();
    return NextResponse.json(
      { ...data, securityWarnings: getAdminSecurityWarnings() },
      { headers: NO_STORE_HEADERS },
    );
  }

  if (action === "import_overrides") {
    try {
      const { importedCount } = importOverrides(body.overrides);
      const data = getAdminDashboardData();
      return NextResponse.json(
        {
          ...data,
          importedCount,
          securityWarnings: getAdminSecurityWarnings(),
        },
        { headers: NO_STORE_HEADERS },
      );
    } catch (error) {
      return jsonError(
        error instanceof Error ? error.message : "Failed to import backup.",
        400,
      );
    }
  }

  const patch = sanitizePatch(body.patch);
  if (!patch) {
    return jsonError("Missing valid update fields.", 400);
  }

  if (Array.isArray(body.emails)) {
    const uniqueEmails = Array.from(
      new Set(
        body.emails
          .filter((item): item is string => typeof item === "string" && item.length <= 254)
          .map((item) => item.trim().toLowerCase())
          .filter(Boolean),
      ),
    );
    if (uniqueEmails.length === 0) {
      return jsonError("No valid emails provided.", 400);
    }
    if (uniqueEmails.length > MAX_BULK_EMAILS) {
      return jsonError(`Too many emails in bulk update (max ${MAX_BULK_EMAILS}).`, 400);
    }
    const { updatedCount } = bulkUpdateParticipants(uniqueEmails, patch);
    const data = getAdminDashboardData();
    return NextResponse.json(
      {
        ...data,
        updatedCount,
        securityWarnings: getAdminSecurityWarnings(),
      },
      { headers: NO_STORE_HEADERS },
    );
  }

  if (typeof body.email === "string" && body.email.length <= 254) {
    const result = updateParticipantOverride(body.email, patch);
    if (!result) {
      return jsonError("Participant not found.", 404);
    }
    const data = getAdminDashboardData();
    return NextResponse.json(
      {
        ...data,
        updatedRecord: result.record,
        securityWarnings: getAdminSecurityWarnings(),
      },
      { headers: NO_STORE_HEADERS },
    );
  }

  return jsonError("Specify email, emails, or action.", 400);
}

function sanitizePatch(raw: unknown): AdminParticipantPatch | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const input = raw as Record<string, unknown>;
  const patch: AdminParticipantPatch = {};
  let hasAny = false;

  if (Object.hasOwn(input, "name") && (input.name === null || typeof input.name === "string")) {
    patch.name = input.name;
    hasAny = true;
  }
  if (
    Object.hasOwn(input, "accessCodeRedeemed") &&
    (input.accessCodeRedeemed === null || typeof input.accessCodeRedeemed === "boolean")
  ) {
    patch.accessCodeRedeemed = input.accessCodeRedeemed;
    hasAny = true;
  }
  if (Object.hasOwn(input, "cardRedeemed") && typeof input.cardRedeemed === "boolean") {
    patch.cardRedeemed = input.cardRedeemed;
    hasAny = true;
  }
  if (Object.hasOwn(input, "notes") && typeof input.notes === "string") {
    patch.notes = input.notes.slice(0, 1000);
    hasAny = true;
  }

  return hasAny ? patch : null;
}
