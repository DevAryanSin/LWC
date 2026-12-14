import { NextResponse } from "next/server";
import { isAdminAuthenticated, isUsingDefaultAdminPassword } from "@/lib/admin-auth";
import {
  type AdminParticipantPatch,
  bulkUpdateParticipants,
  getAdminDashboardData,
  importOverrides,
  resetAllOverrides,
  updateParticipantOverride,
} from "@/lib/admin-store";

export const dynamic = "force-dynamic";

async function requireAdmin() {
  const ok = await isAdminAuthenticated();
  if (!ok) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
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
      usingDefaultPassword: isUsingDefaultAdminPassword(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const action = body.action;

  if (action === "reset_all") {
    resetAllOverrides();
    const data = getAdminDashboardData();
    return NextResponse.json(
      { ...data, usingDefaultPassword: isUsingDefaultAdminPassword() },
      { headers: { "Cache-Control": "no-store" } },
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
          usingDefaultPassword: isUsingDefaultAdminPassword(),
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Failed to import backup." },
        { status: 400 },
      );
    }
  }

  const patch = sanitizePatch(body.patch);
  if (!patch) {
    return NextResponse.json({ error: "Missing valid update fields." }, { status: 400 });
  }

  if (Array.isArray(body.emails)) {
    const emails = body.emails.filter((item): item is string => typeof item === "string");
    if (emails.length === 0) {
      return NextResponse.json({ error: "No valid emails provided." }, { status: 400 });
    }
    const { updatedCount } = bulkUpdateParticipants(emails, patch);
    const data = getAdminDashboardData();
    return NextResponse.json(
      {
        ...data,
        updatedCount,
        usingDefaultPassword: isUsingDefaultAdminPassword(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (typeof body.email === "string") {
    const result = updateParticipantOverride(body.email, patch);
    if (!result) {
      return NextResponse.json({ error: "Participant not found." }, { status: 404 });
    }
    const data = getAdminDashboardData();
    return NextResponse.json(
      {
        ...data,
        updatedRecord: result.record,
        usingDefaultPassword: isUsingDefaultAdminPassword(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json({ error: "Specify email, emails, or action." }, { status: 400 });
}

function sanitizePatch(raw: unknown): AdminParticipantPatch | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const input = raw as Record<string, unknown>;
  const patch: AdminParticipantPatch = {};
  let hasAny = false;

  if (input.name === null || typeof input.name === "string") {
    patch.name = input.name;
    hasAny = true;
  }
  if (input.accessCodeRedeemed === null || typeof input.accessCodeRedeemed === "boolean") {
    patch.accessCodeRedeemed = input.accessCodeRedeemed;
    hasAny = true;
  }
  if (typeof input.cardRedeemed === "boolean") {
    patch.cardRedeemed = input.cardRedeemed;
    hasAny = true;
  }
  if (typeof input.notes === "string") {
    patch.notes = input.notes;
    hasAny = true;
  }

  return hasAny ? patch : null;
}
