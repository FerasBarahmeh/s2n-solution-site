// Static files from public/ (the build output).
// - "/" → index.html, "/ar" → redirect "/ar/", "/ar/" → ar/index.html
// - Pre-compressed .br/.gz variants when the client accepts them, else gzip on the fly
// - Cache: hashed assets (/assets/*-<hash>/…, main.<hash>.css) immutable for a year; HTML revalidates
// - ETag / 304, HEAD support, path-traversal protection, localized 404 page

import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { createGzip } from 'node:zlib';

export const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.mp4': 'video/mp4',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
};

const COMPRESSIBLE = /\.(html|css|js|json|svg|txt|xml)$/;
const HASHED = /^\/assets\/(?:[a-z]+-[0-9a-f]{10}\/|main\.[0-9a-f]{10}\.css$)/;

/** Resolve a URL path inside root; null if it would escape. */
export function safePath(root, urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (decoded.includes('\0')) return null;
  const target = resolve(root, '.' + normalize('/' + decoded));
  return target === root || target.startsWith(root + sep) ? target : null;
}

async function fileInfo(path) {
  try {
    const info = await stat(path);
    if (info.isDirectory()) {
      const index = join(path, 'index.html');
      return { path: index, info: await stat(index), isIndex: true };
    }
    return { path, info, isIndex: false };
  } catch {
    return null;
  }
}

async function exists(path) {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

/**
 * Try to serve a file. Returns true when a response was sent.
 * @param {{ roots: string[], transformHtml?: (html: string) => string, dev?: boolean }} options
 */
export async function serveStatic(req, res, urlPath, { roots, transformHtml, dev = false }) {
  for (const root of roots) {
    const target = safePath(root, urlPath);
    if (!target) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad request');
      return true;
    }
    const found = await fileInfo(target);
    if (!found) continue;

    // Directory without trailing slash → redirect so relative URLs work (/ar → /ar/).
    if (found.isIndex && !urlPath.endsWith('/')) {
      res.writeHead(301, { Location: urlPath + '/' });
      res.end();
      return true;
    }

    await sendFile(req, res, found.path, found.info, { urlPath, transformHtml, dev });
    return true;
  }
  return false;
}

async function sendFile(req, res, path, info, { urlPath, transformHtml, dev, status = 200 }) {
  const ext = extname(path).toLowerCase();
  const type = MIME[ext] ?? 'application/octet-stream';
  const etag = `W/"${info.size.toString(16)}-${Math.floor(info.mtimeMs).toString(16)}"`;

  res.setHeader('Content-Type', type);
  res.setHeader('Vary', 'Accept-Encoding');
  if (dev) res.setHeader('Cache-Control', 'no-store');
  else if (HASHED.test(urlPath)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  else res.setHeader('Cache-Control', 'no-cache');

  if (status === 200) {
    res.setHeader('ETag', etag);
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304);
      res.end();
      return;
    }
  }

  // HTML that needs rewriting (dev live reload) is sent uncompressed.
  if (transformHtml && ext === '.html') {
    const html = transformHtml(await readFile(path, 'utf8'));
    res.writeHead(status, { 'Content-Length': Buffer.byteLength(html) });
    res.end(req.method === 'HEAD' ? undefined : html);
    return;
  }

  const accept = String(req.headers['accept-encoding'] ?? '');
  if (COMPRESSIBLE.test(ext)) {
    for (const [encoding, suffix] of [
      ['br', '.br'],
      ['gzip', '.gz'],
    ]) {
      if (accept.includes(encoding) && (await exists(path + suffix))) {
        const size = (await stat(path + suffix)).size;
        res.writeHead(status, { 'Content-Encoding': encoding, 'Content-Length': size });
        if (req.method === 'HEAD') return res.end();
        createReadStream(path + suffix).pipe(res);
        return;
      }
    }
    if (accept.includes('gzip') && info.size > 1024) {
      res.writeHead(status, { 'Content-Encoding': 'gzip' });
      if (req.method === 'HEAD') return res.end();
      createReadStream(path).pipe(createGzip()).pipe(res);
      return;
    }
  }

  res.writeHead(status, { 'Content-Length': info.size });
  if (req.method === 'HEAD') return res.end();
  createReadStream(path).pipe(res);
}

/** Localized 404: /ar/... gets the Arabic page. */
export async function sendNotFound(req, res, urlPath, { root, transformHtml, dev }) {
  const page = urlPath.startsWith('/ar/') || urlPath === '/ar' ? join(root, 'ar', '404.html') : join(root, '404.html');
  const info = await fileInfo(page);
  if (!info) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }
  await sendFile(req, res, info.path, info.info, { urlPath: '/404', transformHtml, dev, status: 404 });
}
