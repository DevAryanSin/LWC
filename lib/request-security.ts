import { NextResponse } from "next/server";

if (typeof window !== "undefined") {
  throw new Error("lib/request-security must only be imported on the server.");
}

export const NO_STORE_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store, private",
  Pragma: "no-cache",
};

export function jsonError(
  message: string,
  status: number,
  extraHeaders?: Record<string, string>,
): NextResponse {
  return NextResponse.json(
    { error: message },
    {
      status,
      headers: { ...NO_STORE_HEADERS, ...extraHeaders },
    },
  );
}

export function rateLimitedResponse(retryAfterSeconds: number): NextResponse {
  return jsonError("Too many requests. Please wait and try again.", 429, {
    "Retry-After": String(Math.max(1, retryAfterSeconds)),
  });
}

function getExpectedHost(request: Request): string {
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = request.headers.get("host")?.trim();
  if (forwardedHost) return forwardedHost.toLowerCase();
  if (host) return host.toLowerCase();
  try {
    return new URL(request.url).host.toLowerCase();
  } catch {
    return "";
  }
}

/**
 * Guards state-changing routes against cross-site requests by validating
 * Sec-Fetch-Site and Origin when present.
 */
export function verifySameOrigin(request: Request): NextResponse | null {
  const secFetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (secFetchSite === "cross-site") {
    return jsonError("Cross-site requests are not allowed.", 403);
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    return null;
  }

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return jsonError("Invalid request origin.", 403);
  }

  if (parsedOrigin.protocol !== "http:" && parsedOrigin.protocol !== "https:") {
    return jsonError("Invalid request origin.", 403);
  }

  const expectedHost = getExpectedHost(request);
  if (!expectedHost || parsedOrigin.host.toLowerCase() !== expectedHost) {
    return jsonError("Cross-origin requests are not allowed.", 403);
  }

  return null;
}

export function requireJsonContentType(request: Request): NextResponse | null {
  const contentType = request.headers.get("content-type") ?? "";
  const mediaType = contentType.split(";")[0]?.trim().toLowerCase();
  if (mediaType !== "application/json") {
    return jsonError("Content-Type must be application/json.", 415);
  }
  return null;
}

export type ReadJsonResult =
  | { ok: true; data: unknown }
  | { ok: false; response: NextResponse };

/**
 * Reads and parses a JSON request body while strictly enforcing a byte limit
 * on both Content-Length and the actual incoming stream.
 */
export async function readJsonBodyWithLimit(
  request: Request,
  maxBytes: number,
): Promise<ReadJsonResult> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return {
        ok: false,
        response: jsonError("Request payload is too large.", 413),
      };
    }
  }

  const reader = request.body?.getReader();
  if (!reader) {
    return {
      ok: false,
      response: jsonError("Invalid JSON request body.", 400),
    };
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        return {
          ok: false,
          response: jsonError("Request payload is too large.", 413),
        };
      }
      chunks.push(value);
    }
  } catch {
    return {
      ok: false,
      response: jsonError("Failed to read request body.", 400),
    };
  }

  if (totalBytes === 0) {
    return {
      ok: false,
      response: jsonError("Invalid JSON request body.", 400),
    };
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(combined);
    const data = JSON.parse(text) as unknown;
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: jsonError("Invalid JSON request body.", 400),
    };
  }
}
