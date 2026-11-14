// Server configuration from environment variables (documented in .env.example).

import { fileURLToPath } from 'node:url';

const env = process.env;
const bool = (value, fallback = false) => (value === undefined || value === '' ? fallback : /^(1|true|yes)$/i.test(value));

export const config = {
  port: Number(env.PORT) || 3000,
  host: env.HOST || '0.0.0.0',
  isProduction: (env.NODE_ENV || 'production') === 'production',
  siteUrl: (env.SITE_URL || '').replace(/\/$/, ''),
  publicDir: fileURLToPath(new URL('../public', import.meta.url)),
  /** Behind a reverse proxy (Nginx): trust X-Forwarded-For / X-Forwarded-Proto. */
  trustProxy: bool(env.TRUST_PROXY),

  // Demo request e-mail delivery (Sprint 08).
  smtp: {
    host: env.SMTP_HOST || '',
    port: Number(env.SMTP_PORT) || 587,
    secure: bool(env.SMTP_SECURE, Number(env.SMTP_PORT) === 465),
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
    allowInsecure: bool(env.SMTP_ALLOW_INSECURE), // local testing only
    rejectUnauthorized: !bool(env.SMTP_TLS_INSECURE), // local testing only
  },
  mail: {
    from: env.MAIL_FROM || '',
    to: (env.MAIL_TO || '').split(',').map((s) => s.trim()).filter(Boolean),
  },

  // Demo request rate limit per client IP.
  rateLimit: {
    max: Number(env.RATE_LIMIT_MAX) || 5,
    windowMs: (Number(env.RATE_LIMIT_WINDOW_MIN) || 10) * 60 * 1000,
  },
};

/** E-mail delivery is configured when host, sender and at least one recipient are set. */
export const mailConfigured = () => Boolean(config.smtp.host && config.mail.from && config.mail.to.length);
