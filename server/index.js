// S2N Solution Node.js server (node:http, no framework).
//
//   npm run build && npm start      production: serves public/
//   npm run dev                     development: same server + rebuild + live reload (scripts/dev.js)
//
// Routes: GET/HEAD static files, GET /api/health, POST /api/demo (server/routes/demo.js).

import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { config } from './config.js';
import { setSecurityHeaders } from './middleware/security.js';
import { logRequest } from './middleware/logger.js';
import { sendNotFound, serveStatic } from './routes/static.js';
import { handleDemo } from './routes/demo.js';

/**
 * Create the request handler.
 * @param {object} [options]
 * @param {boolean} [options.dev]                 development mode (no CSP, no caching)
 * @param {string[]} [options.extraRoots]         extra folders served after public/ (dev: src/)
 * @param {(req, res, url) => Promise<boolean>|boolean} [options.beforeRoutes]  dev-only routes
 * @param {(html: string) => string} [options.transformHtml]  dev live-reload injection
 * @param {boolean} [options.log]
 * @param {string} [options.publicDir]          built site folder (default public/)
 */
export function createApp({ dev = false, extraRoots = [], beforeRoutes, transformHtml, log = true, publicDir = config.publicDir } = {}) {
  const roots = [publicDir, ...extraRoots];

  return async function handle(req, res) {
    const started = performance.now();
    if (log) logRequest(req, res, started);
    const https = req.headers['x-forwarded-proto'] === 'https';
    setSecurityHeaders(res, { dev, https });

    try {
      const url = new URL(req.url ?? '/', 'http://localhost');

      if (beforeRoutes && (await beforeRoutes(req, res, url))) return;

      if (url.pathname === '/api/health') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ status: 'ok' }));
        return;
      }

      if (url.pathname === '/api/demo') {
        await handleDemo(req, res, url, { dev });
        return;
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Method not allowed');
        return;
      }

      if (await serveStatic(req, res, url.pathname, { roots, transformHtml, dev })) return;
      await sendNotFound(req, res, url.pathname, { root: publicDir, transformHtml, dev });
    } catch (err) {
      console.error(err);
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Internal server error');
    }
  };
}

/** Start listening; resolves with the server. Handles graceful shutdown. */
export function startServer(handler, { port = config.port, host = config.host } = {}) {
  const server = createServer(handler);
  server.keepAliveTimeout = 5000;

  const shutdown = (signal) => {
    console.log(`\n${signal} received — closing server…`);
    server.close(() => process.exit(0));
    server.closeIdleConnections?.();
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));

  return new Promise((resolvePromise, reject) => {
    server.once('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`\nPort ${port} is already in use. Stop the other server or set PORT (PowerShell: $env:PORT=3001; bash: PORT=3001).\n`);
      }
      reject(err);
    });
    server.listen(port, host, () => resolvePromise(server));
  });
}

// Production entry point.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer(createApp({ dev: false }))
    .then(() => {
      const shown = config.host === '0.0.0.0' ? 'localhost' : config.host;
      console.log(`S2N server → http://${shown}:${config.port}/  (serving public/)`);
    })
    .catch(() => process.exit(1));
}
