# Deploy B360 to the VPS

- Site: **https://b360-solution.3b-bracelet.com**
- VPS: `91.106.96.37` (Ubuntu, Nginx 1.18; other sites already run on it — these steps only *add* B360)
- App folder on the VPS: `/srv/b360` · runs as user `b360` · internal port `3060`

---

## A. On your PC (Windows, in the `B360` folder)

1. Fill in `.env.production` (mailbox password, `MAIL_TO`).
2. Package the project and upload it with the settings file (replace `root` with your SSH user if different):

```powershell
powershell -ExecutionPolicy Bypass -File deploy\package.ps1
scp b360.tar.gz root@91.106.96.37:/tmp/b360.tar.gz
scp .env.production root@91.106.96.37:/tmp/b360.env
```

## B. On the VPS — first time only

Connect: `ssh root@91.106.96.37`

```bash
# 1. Node.js 22 (skip if `node -v` already shows v20 or newer)
node -v || true
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo bash -
sudo apt-get install -y nodejs

# 2. Make sure port 3060 is free (no output = free)
ss -ltnp | grep 3060

# 3. App user and folder
sudo useradd --system --create-home --shell /usr/sbin/nologin b360
sudo mkdir -p /srv/b360
sudo tar -xzf /tmp/b360.tar.gz -C /srv/b360 && sudo rm /tmp/b360.tar.gz
sudo mv /tmp/b360.env /srv/b360/.env
sudo chown -R b360:b360 /srv/b360 && sudo chmod 600 /srv/b360/.env

# 4. Service (starts on boot, restarts on crash)
sudo cp /srv/b360/deploy/b360.service /etc/systemd/system/b360.service
sudo systemctl daemon-reload
sudo systemctl enable b360

# 5. Build and start
sudo bash /srv/b360/deploy/deploy.sh

# 6. Nginx site — adds B360 only, other sites untouched
sudo cp /srv/b360/deploy/nginx-b360.conf /etc/nginx/sites-available/b360
sudo ln -s /etc/nginx/sites-available/b360 /etc/nginx/sites-enabled/b360
sudo nginx -t && sudo systemctl reload nginx

# 7. HTTPS certificate (free, auto-renews). Choose "redirect" if asked.
sudo apt-get install -y certbot python3-certbot-nginx   # skip if certbot exists
sudo certbot --nginx -d b360-solution.3b-bracelet.com

# 8. Final check from the VPS
cd /srv/b360 && sudo -u b360 npm run smoke -- https://b360-solution.3b-bracelet.com
```

Open **https://b360-solution.3b-bracelet.com** and send one test demo request; it must arrive at `MAIL_TO`.

## C. Every update afterwards

On the PC:
```powershell
powershell -ExecutionPolicy Bypass -File deploy\package.ps1
scp b360.tar.gz root@91.106.96.37:/tmp/b360.tar.gz
```
On the VPS:
```bash
sudo bash /srv/b360/deploy/deploy.sh
```
Only when `.env` changes: upload it again to `/srv/b360/.env`, then `sudo systemctl restart b360`.

## Troubleshooting

| Problem | Command |
|---|---|
| Site not responding | `sudo systemctl status b360` · `sudo journalctl -u b360 -n 50` |
| 502 Bad Gateway | the service is stopped or `PORT` in `.env` ≠ `3060` in the Nginx file |
| Demo form says "not sent" | wrong SMTP password / `MAIL_FROM` ≠ `SMTP_USER` — see `journalctl -u b360` |
| Nginx test fails | `sudo nginx -t` shows the line; remove the link and reload to undo: `sudo rm /etc/nginx/sites-enabled/b360 && sudo systemctl reload nginx` |
