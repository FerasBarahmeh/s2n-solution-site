// POST /api/demo — demo requests from the landing page.
//
// Accepts JSON (fetch from demo-form.js) or application/x-www-form-urlencoded (no-JS submit).
// Validates with the same rules as the browser (src/js/form-validation.js).
//   JSON:  200 { ok: true } · 422 { ok: false, errors } · 4xx/5xx { ok: false, error }
//   Form:  303 redirect to /demo-sent.html or /demo-error.html (or the /ar/ versions)
//
// Delivery: e-mail via SMTP (server/services/notify.js) when SMTP_* / MAIL_* are set.
//   delivered → 200 · delivery failed → 502 { error: 'delivery_failed', id } · not configured → 503
//   (development without SMTP: 200, logged as "accepted_not_delivered").
// Rate limit: RATE_LIMIT_MAX requests per RATE_LIMIT_WINDOW_MIN minutes per IP → 429.
// Development (npm run dev): ?mock=success|error|slow|invalid simulates each outcome.

import { randomUUID } from 'node:crypto';
import { validateDemoRequest } from '../../src/js/form-validation.js';
import { clientIp, hit } from '../middleware/rate-limit.js';
import { isConfigured, sendDemoRequest } from '../services/notify.js';

const MAX_BODY = 10 * 1024;

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function redirect(res, location) {
  res.writeHead(303, { Location: location, 'Cache-Control': 'no-store' });
  res.end();
}

/** Read the request body up to MAX_BODY bytes. */
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        // Stop collecting, drain the rest so the client still gets a 413 response.
        req.removeAllListeners('data');
        req.resume();
        reject(Object.assign(new Error('Payload too large'), { status: 413 }));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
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

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {URL} url
 * @param {{ dev: boolean }} options
 */
export async function handleDemo(req, res, url, { dev }) {
  if (req.method !== 'POST') {
    res.writeHead(405, { Allow: 'POST', 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method not allowed');
    return;
  }

  // Same-origin only (browsers send Origin on POST).
  const origin = req.headers.origin;
  if (origin) {
    let sameHost = false;
    try {
      sameHost = new URL(origin).host === req.headers.host;
    } catch {
      sameHost = false;
    }
    if (!sameHost) return sendJson(res, 403, { ok: false, error: 'forbidden' });
  }

  const type = String(req.headers['content-type'] ?? '');
  const wantsJson = type.includes('application/json');

  let input;
  try {
    input = parseBody(await readBody(req), type);
  } catch (err) {
    const error = { 413: 'too_large', 415: 'unsupported_type' }[err.status] ?? 'bad_request';
    return sendJson(res, err.status ?? 400, { ok: false, error });
  }

  const { valid, errors, data, spam } = validateDemoRequest(input);
  const base = data.lang === 'ar' ? '/ar/' : '/';
  const respond = (ok, status, extra = {}) =>
    wantsJson ? sendJson(res, status, { ok, ...extra }) : redirect(res, `${base}${ok ? 'demo-sent.html' : 'demo-error.html'}`);

  // Development mock modes.
  const mock = dev ? url.searchParams.get('mock') : null;
  if (mock === 'slow') await wait(20000);
  if (mock === 'error') return respond(false, 500, { error: 'server_error' });
  if (mock === 'invalid') return respond(false, 422, { errors: { email: 'emailInvalid' } });

  // Rate limit per client IP (mock requests are exempt so development testing is not blocked).
  if (!mock) {
    const { allowed, retryAfter } = hit(`demo:${clientIp(req)}`);
    if (!allowed) {
      res.setHeader('Retry-After', String(retryAfter));
      log('rate_limited');
      return respond(false, 429, { error: 'rate_limited' });
    }
  }

  // Spam trap filled: pretend success, do nothing.
  if (spam) {
    log('spam_dropped');
    return respond(true, 200);
  }

  if (!valid) return respond(false, 422, { errors });

  const id = randomUUID().slice(0, 8);

  if (!isConfigured()) {
    if (dev) {
      log('accepted_not_delivered', { id, lang: data.lang, interests: data.interests.length });
      return respond(true, 200);
    }
    log('not_configured', { id });
    return respond(false, 503, { error: 'not_configured', id });
  }

  try {
    await sendDemoRequest(data, { id });
    log('delivered', { id, lang: data.lang, interests: data.interests.length });
    return respond(true, 200);
  } catch (err) {
    // No personal data in logs: only the reference id and the SMTP stage/code.
    log('delivery_failed', { id, stage: err.stage, code: err.code, message: err.message });
    return respond(false, 502, { error: 'delivery_failed', id });
  }
}

/** Structured log line (JSON), never containing personal data. */
function log(event, fields = {}) {
  console.log(JSON.stringify({ time: new Date().toISOString(), scope: 'demo', event, ...fields }));
}
