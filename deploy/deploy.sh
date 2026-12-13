#!/usr/bin/env bash
# Run ON THE VPS after uploading s2n.tar.gz to /tmp:
#   sudo bash /srv/s2n/deploy/deploy.sh          (updates)
# First install: see deploy/README.md.
set -euo pipefail

APP=/srv/s2n
ARCHIVE=/tmp/s2n.tar.gz

cd "$APP"
[ -f .env ] || { echo "✖ $APP/.env is missing — upload .env.production as $APP/.env"; exit 1; }

if [ -f "$ARCHIVE" ]; then
  echo "→ Unpacking $ARCHIVE"
  tar -xzf "$ARCHIVE" -C "$APP"
  rm -f "$ARCHIVE"
fi
chown -R s2n:s2n "$APP"

SITE_URL=$(grep -E '^SITE_URL=' .env | cut -d= -f2- | tr -d '"')
echo "→ Building for $SITE_URL"
sudo -u s2n npm ci --no-audit --no-fund
sudo -u s2n npm run assets:build
sudo -u s2n env SITE_URL="$SITE_URL" NODE_ENV=production npm run build

echo "→ Restarting the service"
systemctl restart s2n
sleep 2
systemctl --no-pager --lines=5 status s2n

PORT=$(grep -E '^PORT=' .env | cut -d= -f2-)
echo "→ Health check"
curl -fsS "http://127.0.0.1:${PORT}/api/health" && echo
echo "✔ Done. Full public check:  sudo -u s2n npm run smoke -- $SITE_URL"
