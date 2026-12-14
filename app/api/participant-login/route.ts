import { NextResponse } from "next/server";
import { verifyParticipantCredentials } from "@/lib/admin-store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let email = "";
  let accessCode = "";

  try {
    const body = (await request.json()) as { email?: unknown; accessCode?: unknown };
    if (typeof body.email === "string") email = body.email;
    if (typeof body.accessCode === "string") accessCode = body.accessCode;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const participant = verifyParticipantCredentials(email, accessCode);
  if (!participant) {
    return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
  }

  return NextResponse.json(
    { participant },
    { headers: { "Cache-Control": "no-store" } },
  );
}
