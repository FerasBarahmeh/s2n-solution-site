// Post-deployment smoke test (no dependencies).
//
//   npm run smoke -- https://www.example.com
//   npm run smoke -- http://localhost:3000
//
// Checks pages, redirects, 404s, security/cache headers, compression, sitemap,
// robots, the OG image and the demo API validation. It never submits a valid demo
// request, so no e-mail is sent.

const base = (process.argv[2] || 'http://localhost:3000').replace(/\/$/, '');
const https = base.startsWith('https://');
const results = [];

async function check(name, fn) {
  try {
    const detail = await fn();
    results.push({ ok: true, name, detail: detail ?? '' });
  } catch (err) {
    results.push({ ok: false, name, detail: err.message });
  }
}

const assert = (cond, message) => {
  if (!cond) throw new Error(message);
};

const get = (path, init = {}) => fetch(base + path, { redirect: 'manual', ...init });

let cssPath = '';
let ogImage = '';

await check('GET / → 200, English, CSP', async () => {
  const res = await get('/', { headers: { 'Accept-Encoding': 'br, gzip' } });
  const html = await res.text();
  assert(res.status === 200, `status ${res.status}`);
  assert(/<html lang="en" dir="ltr">/.test(html), 'missing lang="en" dir="ltr"');
  assert(res.headers.get('content-security-policy'), 'no Content-Security-Policy');
  assert(res.headers.get('x-content-type-options') === 'nosniff', 'no nosniff');
  cssPath = html.match(/href="(\/assets\/main\.[0-9a-f]+\.css)"/)?.[1] ?? '';
  ogImage = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1] ?? '';
  return `cache: ${res.headers.get('cache-control')}`;
});

await check('GET /ar/ → 200, Arabic RTL', async () => {
  const res = await get('/ar/');
  const html = await res.text();
  assert(res.status === 200, `status ${res.status}`);
  assert(/<html lang="ar" dir="rtl">/.test(html), 'missing lang="ar" dir="rtl"');
});

await check('GET /ar → 301 /ar/', async () => {
  const res = await get('/ar');
  assert(res.status === 301 && res.headers.get('location')?.endsWith('/ar/'), `status ${res.status} → ${res.headers.get('location')}`);
});

await check('Unknown page → localized 404', async () => {
  const en = await get('/does-not-exist');
  const ar = await get('/ar/does-not-exist');
  assert(en.status === 404 && ar.status === 404, `status ${en.status}/${ar.status}`);
  assert(/lang="ar"/.test(await ar.text()), 'Arabic 404 not served');
});

await check('Hashed CSS → immutable + compressed', async () => {
  assert(cssPath, 'stylesheet link not found');
  const res = await get(cssPath, { headers: { 'Accept-Encoding': 'br, gzip' } });
  assert(res.status === 200, `status ${res.status}`);
  assert(/immutable/.test(res.headers.get('cache-control') ?? ''), `cache-control: ${res.headers.get('cache-control')}`);
  return `encoding: ${res.headers.get('content-encoding') ?? 'none (proxy may compress)'}`;
});

await check('GET /api/health → 200', async () => {
  const res = await get('/api/health');
  assert(res.status === 200, `status ${res.status}`);
});

await check('robots.txt and sitemap.xml', async () => {
  const robots = await get('/robots.txt');
  const sitemap = await get('/sitemap.xml');
  assert(robots.status === 200 && sitemap.status === 200, `status ${robots.status}/${sitemap.status}`);
  const xml = await sitemap.text();
  assert(xml.includes(`<loc>${base}/</loc>`), `sitemap does not list ${base}/ — check SITE_URL at build time`);
});

await check('OG image reachable', async () => {
  assert(ogImage, 'og:image meta missing');
  const path = ogImage.startsWith(base) ? ogImage.slice(base.length) : null;
  assert(path, `og:image points to ${ogImage}, not ${base} — check SITE_URL at build time`);
  const res = await get(path);
  assert(res.status === 200 && res.headers.get('content-type') === 'image/png', `status ${res.status}`);
});

await check('POST /api/demo (invalid) → 422', async () => {
  const res = await get('/api/demo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: JSON.stringify({ name: '', email: 'not-an-email' }),
  });
  assert(res.status === 422, `status ${res.status}`);
});

if (https) {
  await check('HSTS on HTTPS', async () => {
    const res = await get('/');
    assert(/max-age=/.test(res.headers.get('strict-transport-security') ?? ''), 'no Strict-Transport-Security (set TRUST_PROXY=true behind Nginx)');
  });
}

for (const r of results) console.log(`${r.ok ? '✔' : '✖'} ${r.name}${r.detail ? ` — ${r.detail}` : ''}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${failed ? '✖' : '✔'} ${results.length - failed}/${results.length} checks passed for ${base}`);
if (failed) process.exitCode = 1;
