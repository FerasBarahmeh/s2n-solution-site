// Development mode: the production server (server/index.js) in dev mode,
// plus a rebuild on every source change and live reload.
//
//   npm run dev  →  http://localhost:5173/          English page
//                   http://localhost:5173/ar/       Arabic page
//                   http://localhost:5173/styleguide/
//
// Dev-only routes:
//   /__reload             Server-Sent Events used by the injected reload script
//   /_img/<file>          image derivatives from .cache/img (npm run assets:build)
//   /_assets/picture?id=  <picture> markup from the real helper (styleguide gallery)
// src/ is served after public/, so /styleguide/, /styles/ and /assets/… resolve in development.

import { watch } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, DEV_PUBLIC_DIR } from './build.js';
import { loadAssets, pictureHtml } from './lib/assets.js';
import { CACHE_DIR } from './lib/manifest.js';
import { createApp, startServer } from '../server/index.js';
import { MIME, safePath } from '../server/routes/static.js';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const PORT = Number(process.env.PORT) || 5173;
const HOST = process.env.HOST || 'localhost';
// One output folder per port, so two dev servers never overwrite each other.
const OUT_DIR = PORT === 5173 ? DEV_PUBLIC_DIR : `${DEV_PUBLIC_DIR}-${PORT}`;

const RELOAD_SNIPPET = `<script>new EventSource('/__reload').onmessage = () => location.reload();</script>`;
const clients = new Set();

async function devRoutes(req, res, url) {
  if (url.pathname === '/__reload') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(': connected\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return true;
  }

  if (url.pathname === '/_assets/picture') {
    try {
      const assets = await loadAssets({ fresh: true });
      const html = pictureHtml(assets, url.searchParams.get('id'), {
        sizes: url.searchParams.get('sizes') || '100vw',
        eager: url.searchParams.has('eager'),
        alt: url.searchParams.get('alt') || undefined,
        className: url.searchParams.get('class') || '',
        baseUrl: '/_img/',
      });
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(html);
    } catch (err) {
      res.writeHead(422, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(err.message);
    }
    return true;
  }

  if (url.pathname.startsWith('/_img/')) {
    const file = safePath(CACHE_DIR, url.pathname.slice('/_img'.length));
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Derivative not found — run npm run assets:build');
    }
    return true;
  }

  return false;
}

const notify = () => {
  for (const client of clients) client.write('data: reload\n\n');
};

async function rebuild(reason) {
  try {
    await build({ dev: true, quiet: true, outDir: OUT_DIR });
    console.log(`↻ rebuilt (${reason})`);
  } catch (err) {
    console.error(`✖ build failed: ${err.message}`);
  }
}

await rebuild('start');

const app = createApp({
  dev: true,
  publicDir: OUT_DIR,
  extraRoots: [SRC],
  beforeRoutes: devRoutes,
  transformHtml: (html) => html.replace('</body>', `${RELOAD_SNIPPET}</body>`),
  log: false,
});

try {
  await startServer(app, { port: PORT, host: HOST });
} catch {
  process.exit(1);
}
console.log(`B360 dev → http://${HOST}:${PORT}/  ·  /ar/  ·  /styleguide/`);

// Rebuild on changes that affect the pages; the styleguide only needs a reload.
const BUILD_INPUTS = ['views', 'locales', 'content', 'styles', 'js', 'icons', 'fonts', 'assets'];
let timer;
const pending = new Set();
watch(SRC, { recursive: true }, (_event, file) => {
  if (!file) return;
  pending.add(String(file).split(sep).join('/'));
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const changed = [...pending];
    pending.clear();
    if (changed.some((f) => BUILD_INPUTS.includes(f.split('/')[0]))) await rebuild(changed.slice(0, 3).join(', '));
    notify();
  }, 120);
});

