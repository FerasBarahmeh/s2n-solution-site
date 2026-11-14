// In-memory sliding-window rate limiter (one process). Keyed by client IP.

import { config } from '../config.js';

const hits = new Map();

/** Client IP; X-Forwarded-For is only trusted behind a configured proxy. */
export function clientIp(req) {
  if (config.trustProxy) {
    const forwarded = String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim();
    if (forwarded) return forwarded;
  }
  return req.socket.remoteAddress ?? 'unknown';
}

/**
 * Record a hit; returns { allowed, retryAfter } (seconds).
 * @param {string} key
 */
export function hit(key, { max = config.rateLimit.max, windowMs = config.rateLimit.windowMs } = {}) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return { allowed: false, retryAfter: Math.ceil((windowMs - (now - recent[0])) / 1000) };
  }
  recent.push(now);
  hits.set(key, recent);
  return { allowed: true, retryAfter: 0 };
}

// Forget idle clients so memory stays bounded.
setInterval(() => {
  const now = Date.now();
  for (const [key, times] of hits) if (times.every((t) => now - t >= config.rateLimit.windowMs)) hits.delete(key);
}, 60 * 1000).unref();
