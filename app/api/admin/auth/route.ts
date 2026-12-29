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

export const dynamic = "force-dynamic";

export async function GET() {
  const configured = isAdminAuthConfigured();
  const authenticated = configured ? await isAdminAuthenticated() : false;
  return NextResponse.json(
    {
      configured,
      authenticated,
      securityWarnings: authenticated ? getAdminSecurityWarnings() : undefined,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  if (!isAdminAuthConfigured()) {
    return NextResponse.json(
      { error: "Admin console is not configured. Set ADMIN_PASSWORD on the server." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  let password = "";
  try {
    const body = (await request.json()) as { password?: unknown };
    if (typeof body?.password === "string") {
      password = body.password;
    }
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!verifyAdminPassword(password)) {
    return NextResponse.json(
      { error: "Incorrect admin password." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const token = createAdminSessionToken();
  const response = NextResponse.json(
    {
      ok: true,
      securityWarnings: getAdminSecurityWarnings(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
  response.cookies.set(ADMIN_COOKIE_NAME, token, getAdminCookieOptions());
  return response;
}

export async function DELETE() {
  const response = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  response.cookies.set(ADMIN_COOKIE_NAME, "", {
    ...getAdminCookieOptions(),
    maxAge: 0,
  });
  return response;
}
