type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  resetAfterSec: number;
};

const memoryBuckets = new Map<string, { count: number; resetAt: number }>();

/**
 * Production-ready rate limiter:
 * - Uses Upstash Redis REST API when UPSTASH_REDIS_REST_URL & UPSTASH_REDIS_REST_TOKEN are configured
 * - Falls back cleanly to an in-memory fixed-window bucket in local dev / single-node deployments
 */
export async function checkRateLimit({
  key,
  limit,
  windowSec,
}: {
  key: string;
  limit: number;
  windowSec: number;
}): Promise<RateLimitResult> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (redisUrl && redisToken) {
    try {
      const redisKey = `mirn:rl:${key}`;
      const res = await fetch(`${redisUrl}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${redisToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", redisKey],
          ["TTL", redisKey],
        ]),
      });

      if (res.ok) {
        const data = (await res.json()) as Array<{ result: number }>;
        const count = Number(data?.[0]?.result ?? 1);
        let ttl = Number(data?.[1]?.result ?? -1);

        if (count === 1 || ttl < 0) {
          await fetch(`${redisUrl}/expire/${encodeURIComponent(redisKey)}/${windowSec}`, {
            method: "POST",
            headers: { Authorization: `Bearer ${redisToken}` },
          });
          ttl = windowSec;
        }

        return {
          allowed: count <= limit,
          remaining: Math.max(0, limit - count),
          resetAfterSec: Math.max(1, ttl),
        };
      }
    } catch (err) {
      console.warn("Upstash rate-limit fallback triggered:", err);
    }
  }

  // In-memory fallback
  const now = Date.now();
  const existing = memoryBuckets.get(key);

  if (!existing || existing.resetAt <= now) {
    memoryBuckets.set(key, { count: 1, resetAt: now + windowSec * 1000 });
    return { allowed: true, remaining: Math.max(0, limit - 1), resetAfterSec: windowSec };
  }

  existing.count += 1;
  const resetAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  return {
    allowed: existing.count <= limit,
    remaining: Math.max(0, limit - existing.count),
    resetAfterSec,
  };
}
