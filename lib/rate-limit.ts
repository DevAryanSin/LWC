if (typeof window !== "undefined") {
  throw new Error("lib/rate-limit must only be imported on the server.");
}

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  remaining: number;
}

const MAX_BUCKETS = 10_000;
const CLEANUP_INTERVAL_MS = 60_000;

const buckets = new Map<string, RateLimitBucket>();
let lastCleanupAt = Date.now();

function cleanupExpired(now: number): void {
  if (now - lastCleanupAt < CLEANUP_INTERVAL_MS && buckets.size < MAX_BUCKETS) {
    return;
  }
  lastCleanupAt = now;

  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }

  // Bound memory if an attacker churns many distinct keys inside a single window.
  if (buckets.size >= MAX_BUCKETS) {
    const excess = buckets.size - MAX_BUCKETS + 1;
    let removed = 0;
    for (const key of buckets.keys()) {
      buckets.delete(key);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

export function getRateLimitStatus(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  cleanupExpired(now);

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remaining: limit,
    };
  }

  if (bucket.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
      remaining: 0,
    };
  }

  return {
    allowed: true,
    retryAfterSeconds: 0,
    remaining: Math.max(0, limit - bucket.count),
  };
}

export function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  cleanupExpired(now);

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const bucket: RateLimitBucket = {
      count: 1,
      resetAt: now + windowMs,
    };
    buckets.set(key, bucket);
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remaining: Math.max(0, limit - 1),
    };
  }

  existing.count += 1;
  if (existing.count > limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      remaining: 0,
    };
  }

  return {
    allowed: true,
    retryAfterSeconds: 0,
    remaining: Math.max(0, limit - existing.count),
  };
}

export function resetRateLimit(key: string): void {
  buckets.delete(key);
}

/**
 * Extracts a bounded client IP key for best-effort in-memory rate limiting.
 * In distributed serverless environments, pair with edge/WAF rate limiting.
 */
export function getClientIp(request: Request): string {
  const vercelIp = request.headers.get("x-vercel-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const forwarded = request.headers.get("x-forwarded-for");

  const candidate = (vercelIp || realIp || forwarded || "unknown")
    .split(",")[0]
    .trim()
    .slice(0, 64);

  return /^[a-fA-F0-9:.]+$/.test(candidate) ? candidate : "unknown";
}
