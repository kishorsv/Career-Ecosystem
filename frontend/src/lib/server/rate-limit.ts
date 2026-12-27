export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

interface BucketEntry {
  timestamps: number[];
}

const buckets = new Map<string, BucketEntry>();
const MAX_BUCKETS = 2000;

function pruneExpiredBuckets(now: number, windowMs: number): void {
  const cutoff = now - windowMs;
  for (const [key, entry] of buckets.entries()) {
    const fresh = entry.timestamps.filter((t) => t > cutoff);
    if (fresh.length === 0) {
      buckets.delete(key);
    } else {
      buckets.set(key, { timestamps: fresh });
    }
  }
}

export function checkRateLimit(
  key: string,
  maxRequests = Number(process.env.RATE_LIMIT_PER_MINUTE || 60),
  windowMs = 60_000
): RateLimitResult {
  const now = Date.now();
  if (buckets.size > MAX_BUCKETS) {
    pruneExpiredBuckets(now, windowMs);
  }
  const windowStart = now - windowMs;
  const entry = buckets.get(key) || { timestamps: [] };
  const valid = entry.timestamps.filter((t) => t > windowStart);

  if (valid.length >= maxRequests) {
    const oldest = valid[0] ?? now;
    const resetAt = oldest + windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));
    buckets.set(key, { timestamps: valid });
    return {
      allowed: false,
      limit: maxRequests,
      remaining: 0,
      resetAt,
      retryAfterSeconds,
    };
  }

  valid.push(now);
  buckets.set(key, { timestamps: valid });

  return {
    allowed: true,
    limit: maxRequests,
    remaining: Math.max(0, maxRequests - valid.length),
    resetAt: now + windowMs,
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitsForTests(): void {
  buckets.clear();
}

export function getClientIdentifier(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "127.0.0.1";
}
