// Security headers for every response.

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  // Project videos: YouTube embeds load only after a click (src/js/player.js).
  "frame-src https://www.youtube-nocookie.com",
  // blob: the hero film is played from memory (src/js/hero.js), so it needs no range requests.
  "media-src 'self' blob:",
  "form-action 'self'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
].join('; ');

/**
 * @param {import('node:http').ServerResponse} res
 * @param {{ dev?: boolean, https?: boolean }} options
 */
export function setSecurityHeaders(res, { dev = false, https = false } = {}) {
  // Development pages inject a live-reload script and the styleguide uses inline
  // style attributes, so the strict CSP applies to production only.
  if (!dev) res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  if (https && !dev) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
}
