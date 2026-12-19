import { Errors } from "./errors";

type Bucket = { count: number; resetAt: number };

type RateLimitGlobal = typeof globalThis & {
  __treeholeRateLimits?: Map<string, Bucket>;
};

function store() {
  const holder = globalThis as RateLimitGlobal;
  if (!holder.__treeholeRateLimits) {
    holder.__treeholeRateLimits = new Map();
  }
  return holder.__treeholeRateLimits;
}

/**
 * Small in-process fixed-window limiter. Enough for a single self-hosted
 * Next.js process; put a shared limiter at the reverse proxy if scaled out.
 */
export function consumeRateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const buckets = store();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  if (current.count >= limit) {
    const seconds = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    throw Errors.rateLimited(`操作有点频繁，请 ${seconds} 秒后再试。`);
  }
  current.count += 1;

  if (buckets.size > 5000) {
    for (const [bucketKey, bucket] of buckets) {
      if (bucket.resetAt <= now) {
        buckets.delete(bucketKey);
      }
    }
  }
}

export function resetRateLimits() {
  store().clear();
}
