import { NextResponse } from "next/server";
import { recordParticipantCardDownload } from "@/lib/admin-store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: unknown;
      accessCode?: unknown;
      event?: unknown;
      displayName?: unknown;
    };

    if (
      typeof body.email !== "string" ||
      typeof body.accessCode !== "string" ||
      body.event !== "card_downloaded"
    ) {
      return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
    }

    const ok = recordParticipantCardDownload(
      body.email,
      body.accessCode,
      typeof body.displayName === "string" ? body.displayName : undefined,
    );

    if (!ok) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}
