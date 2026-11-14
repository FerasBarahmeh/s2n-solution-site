// Request logging without personal data (no IP addresses, no query strings).

export function logRequest(req, res, started) {
  res.on('finish', () => {
    const ms = (performance.now() - started).toFixed(1);
    const path = (req.url ?? '/').split('?')[0];
    console.log(`${new Date().toISOString()} ${req.method} ${path} ${res.statusCode} ${ms}ms`);
  });
}
