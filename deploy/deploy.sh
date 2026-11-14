#!/usr/bin/env bash
# Run ON THE VPS after uploading b360.tar.gz to /tmp:
#   sudo bash /srv/b360/deploy/deploy.sh          (updates)
# First install: see deploy/README.md.
set -euo pipefail

APP=/srv/b360
ARCHIVE=/tmp/b360.tar.gz

cd "$APP"
[ -f .env ] || { echo "✖ $APP/.env is missing — upload .env.production as $APP/.env"; exit 1; }

if [ -f "$ARCHIVE" ]; then
  echo "→ Unpacking $ARCHIVE"
  tar -xzf "$ARCHIVE" -C "$APP"
  rm -f "$ARCHIVE"
fi
chown -R b360:b360 "$APP"

SITE_URL=$(grep -E '^SITE_URL=' .env | cut -d= -f2- | tr -d '"')
echo "→ Building for $SITE_URL"
sudo -u b360 npm ci --no-audit --no-fund
sudo -u b360 npm run assets:build
sudo -u b360 env SITE_URL="$SITE_URL" NODE_ENV=production npm run build

echo "→ Restarting the service"
systemctl restart b360
sleep 2
systemctl --no-pager --lines=5 status b360

PORT=$(grep -E '^PORT=' .env | cut -d= -f2-)
echo "→ Health check"
curl -fsS "http://127.0.0.1:${PORT}/api/health" && echo
echo "✔ Done. Full public check:  sudo -u b360 npm run smoke -- $SITE_URL"
