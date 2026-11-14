# Deployment Guide

The site is a Node.js server (`server/index.js`, no framework) serving the built `public/` folder and the demo-request API. Recommended setup: a Linux VPS with **Node.js 20+**, **Nginx** in front for HTTPS, and **systemd** (or PM2) to keep the server running.

## 1. First-time setup on the server
```bash
# as a deploy user, e.g. /srv/b360
git clone <your-repo-url> b360 && cd b360
npm ci                      # installs sharp (needed only for image builds)
cp .env.example .env        # then edit .env — see section 2
npm run assets:build        # image derivatives (AVIF/WebP) into .cache/img
npm run release             # release checks + production build into public/
```
`npm run release` fails until every release blocker is resolved (see `docs/release-checklist.md`). To build anyway for a staging server: `npm run build`.

## 2. `.env` (never commit it)
| Variable | Example | Notes |
|---|---|---|
| `PORT` | `3000` | Nginx proxies to this port |
| `HOST` | `127.0.0.1` | Listen only locally behind Nginx |
| `NODE_ENV` | `production` | |
| `SITE_URL` | `https://www.b360bracelet.com` | **Must be set before `npm run build` / `release`** (canonical, hreflang, sitemap, OG images) |
| `TRUST_PROXY` | `true` | Behind Nginx: real client IP for the rate limit, HSTS on HTTPS |
| `SMTP_HOST` / `SMTP_PORT` | `smtp.office365.com` / `587` | 587 = STARTTLS, 465 = TLS (`SMTP_SECURE=true`) |
| `SMTP_USER` / `SMTP_PASS` | mailbox + password / app password | |
| `MAIL_FROM` | `B360 Website <website@b360bracelet.com>` | often must equal `SMTP_USER` |
| `MAIL_TO` | `sales@b360bracelet.com` | comma-separated list allowed |
| `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_MIN` | `5` / `10` | per client IP |

## 3. systemd service — `/etc/systemd/system/b360.service`
```ini
[Unit]
Description=B360 landing page
After=network.target

[Service]
Type=simple
User=b360
WorkingDirectory=/srv/b360
ExecStart=/usr/bin/node --env-file-if-exists=.env server/index.js
Restart=always
RestartSec=3
Environment=NODE_ENV=production
# Hardening
NoNewPrivileges=true
ProtectSystem=strict
ReadWritePaths=/srv/b360
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```
```bash
sudo systemctl daemon-reload && sudo systemctl enable --now b360
journalctl -u b360 -f          # JSON logs (no personal data)
```
Alternative with PM2: `pm2 start server/index.js --name b360 --node-args="--env-file-if-exists=.env" && pm2 save && pm2 startup`.

## 4. Nginx — `/etc/nginx/sites-available/b360`
```nginx
server {
    listen 80;
    server_name b360bracelet.com www.b360bracelet.com;
    return 301 https://www.b360bracelet.com$request_uri;
}

server {
    listen 443 ssl http2;
    server_name www.b360bracelet.com;

    ssl_certificate     /etc/letsencrypt/live/www.b360bracelet.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/www.b360bracelet.com/privkey.pem;

    client_max_body_size 16k;          # demo form only

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```
HTTPS certificate: `sudo certbot --nginx -d b360bracelet.com -d www.b360bracelet.com`.
The Node server already sends compression (Brotli/gzip), cache headers, CSP and other security headers — Nginx does not need to add them.

## 5. Every release
```bash
git pull
npm ci
npm run assets:build           # only re-encodes changed images (cached)
npm run release                # checks + build (SITE_URL from .env must be exported, see below)
sudo systemctl restart b360
npm run smoke -- https://www.b360bracelet.com
```
`npm run release` / `build` read `SITE_URL` from the environment. Either export it (`export $(grep -v '^#' .env | xargs)`) or run `node --env-file=.env scripts/check.js --release`.

## 6. After going live
- `npm run smoke -- https://www.b360.example` → all checks green (includes HSTS on HTTPS).
- Submit one real demo request and confirm the e-mail arrives at `MAIL_TO` (reply goes to the requester).
- Submit `https://www.…/sitemap.xml` in Google Search Console.
- Run Lighthouse (Chrome DevTools → Lighthouse, mobile) on `/` and `/ar/`.
