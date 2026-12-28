// P2G Solution on Cloudflare Workers (static assets + the demo form API).
//
// Same behaviour as the Node server (server/index.js) for production:
//   - static files from public/ (the build output), localized 404 pages
//   - GET /api/health
//   - POST /api/demo → validated, rate limited, e-mailed through the Resend HTTP API
//   - security headers on every response; www.s2nsolution.com → s2nsolution.com
//
// Config (wrangler.jsonc): vars MAIL_FROM, MAIL_TO; secret RESEND_API_KEY
// (`npx wrangler secret put RESEND_API_KEY`); rate limit binding DEMO_LIMITER.

import { validateDemoRequest } from '../src/js/form-validation.js';
import { formatDemoEmail, replyToFor } from '../server/services/demo-email.js';

const MAX_BODY = 10 * 1024;
const HASHED = /^\/assets\/(?:[a-z]+-[0-9a-f]{10}\/|main\.[0-9a-f]{10}\.css$)/;

const CSP = [
  "default-src 'self'",
  // Cloudflare Web Analytics (free, cookie-less) is injected by Cloudflare on the live site.
  "script-src 'self' https://static.cloudflareinsights.com",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self' https://cloudflareinsights.com",
  'frame-src https://www.youtube-nocookie.com',
  // blob: the hero film is played from memory (src/js/hero.js), so it needs no range requests.
  "media-src 'self' blob:",
  "form-action 'self'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
].join('; ');

const SECURITY_HEADERS = {
  'Content-Security-Policy': CSP,
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // One canonical origin: https, no www (local `wrangler dev` stays on http).
    const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (url.hostname.startsWith('www.') || (url.protocol === 'http:' && !isLocal)) {
      url.hostname = url.hostname.replace(/^www\./, '');
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }

    let response;
    try {
      if (url.pathname === '/api/health') {
        response = json(200, { status: 'ok' });
      } else if (url.pathname === '/api/demo') {
        response = await handleDemo(request, env, ctx, url);
      } else if (request.method !== 'GET' && request.method !== 'HEAD') {
        response = new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' } });
      } else {
        response = await env.ASSETS.fetch(request);
        if (HASHED.test(url.pathname) && response.status === 200) {
          response = new Response(response.body, response);
          response.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
        }
      }
    } catch (err) {
      console.error(err);
      response = new Response('Internal server error', { status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }

    return withSecurityHeaders(response);
  },
};

function withSecurityHeaders(response) {
  const out = new Response(response.body, response);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) out.headers.set(name, value);
  return out;
}

function json(status, body, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

const redirect = (location) => new Response(null, { status: 303, headers: { Location: location, 'Cache-Control': 'no-store' } });

async function readBody(request) {
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared > MAX_BODY) throw Object.assign(new Error('Payload too large'), { status: 413 });
  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY) throw Object.assign(new Error('Payload too large'), { status: 413 });
  return raw;
}

function parseBody(raw, type) {
  if (type.includes('application/json')) return JSON.parse(raw || '{}');
  if (type.includes('application/x-www-form-urlencoded')) {
    const params = new URLSearchParams(raw);
    const out = Object.fromEntries(params);
    out.interests = params.getAll('interests');
    return out;
  }
  throw Object.assign(new Error('Unsupported content type'), { status: 415 });
}

async function handleDemo(request, env, ctx, url) {
  if (request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST', 'Content-Type': 'text/plain; charset=utf-8' } });
  }

  // Same-origin only (browsers send Origin on POST).
  const origin = request.headers.get('origin');
  if (origin) {
    let sameHost = false;
    try {
      sameHost = new URL(origin).host === url.host;
    } catch {
      sameHost = false;
    }
    if (!sameHost) return json(403, { ok: false, error: 'forbidden' });
  }

  const type = request.headers.get('content-type') ?? '';
  const wantsJson = type.includes('application/json');

  let input;
  try {
    input = parseBody(await readBody(request), type);
  } catch (err) {
    const error = { 413: 'too_large', 415: 'unsupported_type' }[err.status] ?? 'bad_request';
    return json(err.status ?? 400, { ok: false, error });
  }

  const { valid, errors, data, spam } = validateDemoRequest(input);
  const base = data.lang === 'ar' ? '/ar/' : '/';
  const respond = (ok, status, extra = {}, headers = {}) =>
    wantsJson ? json(status, { ok, ...extra }, headers) : redirect(`${base}${ok ? 'demo-sent.html' : 'demo-error.html'}`);

  // Rate limit per client IP (Cloudflare rate limiting binding).
  if (env.DEMO_LIMITER) {
    const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
    const { success } = await env.DEMO_LIMITER.limit({ key: `demo:${ip}` });
    if (!success) {
      log('rate_limited');
      return respond(false, 429, { error: 'rate_limited' }, { 'Retry-After': '60' });
    }
  }

  // Spam trap filled: pretend success, do nothing.
  if (spam) {
    log('spam_dropped');
    return respond(true, 200);
  }

  if (!valid) return respond(false, 422, { errors });

  const id = crypto.randomUUID().slice(0, 8);
  const to = String(env.MAIL_TO ?? '').split(',').map((s) => s.trim()).filter(Boolean);

  if (!env.RESEND_API_KEY || !env.MAIL_FROM || !to.length) {
    log('not_configured', { id });
    return respond(false, 503, { error: 'not_configured', id });
  }

  const { subject, text } = formatDemoEmail(data, { id });
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.MAIL_FROM, to, reply_to: replyToFor(data), subject, text }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw Object.assign(new Error(detail.slice(0, 200)), { code: res.status });
    }
    log('delivered', { id, lang: data.lang, interests: data.interests.length });
    return respond(true, 200);
  } catch (err) {
    // No personal data in logs: only the reference id and the provider status.
    log('delivery_failed', { id, code: err.code, message: err.message });
    return respond(false, 502, { error: 'delivery_failed', id });
  }
}

function log(event, fields = {}) {
  console.log(JSON.stringify({ time: new Date().toISOString(), scope: 'demo', event, ...fields }));
}
