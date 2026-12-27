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

export function getRateLimitBackendMode(): "upstash_redis" | "in_memory" {
  return process.env.UPSTASH_REDIS_REST_URL &&
    process.env.UPSTASH_REDIS_REST_TOKEN
    ? "upstash_redis"
    : "in_memory";
}

/**
 * Distributed sliding/fixed-window rate limiter backed by Upstash Redis REST
 * when UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN are set, falling back
 * gracefully to bounded in-memory checks in local/single-instance environments.
 */
export async function checkDistributedRateLimit(
  key: string,
  maxRequests = Number(process.env.RATE_LIMIT_PER_MINUTE || 60),
  windowMs = 60_000
): Promise<RateLimitResult> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!redisUrl || !redisToken) {
    return checkRateLimit(key, maxRequests, windowMs);
  }

  const windowSec = Math.max(1, Math.ceil(windowMs / 1000));
  const redisKey = `ce:rl:${key}:${Math.floor(Date.now() / windowMs)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);

  try {
    const resp = await fetch(`${redisUrl.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${redisToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, windowSec, "NX"],
      ]),
    });
    clearTimeout(timer);
    if (!resp.ok) {
      return checkRateLimit(key, maxRequests, windowMs);
    }
    const results = (await resp.json()) as Array<{ result?: number }>;
    const count = Number(results?.[0]?.result || 1);
    const resetAt = Math.ceil(Date.now() / windowMs) * windowMs;
    const allowed = count <= maxRequests;
    return {
      allowed,
      limit: maxRequests,
      remaining: Math.max(0, maxRequests - count),
      resetAt,
      retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((resetAt - Date.now()) / 1000)),
    };
  } catch {
    clearTimeout(timer);
    return checkRateLimit(key, maxRequests, windowMs);
  }
}
