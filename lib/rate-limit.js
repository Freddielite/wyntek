// Simple in-memory sliding-window rate limiter.
//
// Good enough for a single-server deployment (which is how this app is
// currently run). If this ever scales to multiple instances behind a load
// balancer, move this to a shared store (Redis, etc.) since each instance
// would otherwise keep its own independent counters.

const buckets = new Map();

const SWEEP_INTERVAL_MS = 5 * 60 * 1000;
let lastSweep = Date.now();

// Drop stale buckets periodically so this map doesn't grow forever.
function sweep(now) {
  if (now - lastSweep < SWEEP_INTERVAL_MS) return;
  lastSweep = now;
  for (const [key, hits] of buckets) {
    const fresh = hits.filter((t) => now - t < 60 * 60 * 1000);
    if (fresh.length) buckets.set(key, fresh);
    else buckets.delete(key);
  }
}

export function getClientIp(request) {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

/**
 * Sliding-window rate check.
 *
 * @param {string} key - unique bucket key, e.g. `coupon-check:${ip}`
 * @param {number} max - max hits allowed within windowMs
 * @param {number} windowMs - window size in ms
 * @param {{record?: boolean}} [opts] - pass `record: false` to check the
 *   current state without counting this call as a hit (useful when you only
 *   want to penalize failures, e.g. wrong-password attempts).
 * @returns {{limited: boolean, remaining: number}}
 */
export function rateLimit(key, max, windowMs, { record = true } = {}) {
  const now = Date.now();
  sweep(now);
  let hits = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  const limited = hits.length >= max;
  if (record && !limited) hits.push(now);
  buckets.set(key, hits);
  return { limited, remaining: Math.max(0, max - hits.length) };
}
