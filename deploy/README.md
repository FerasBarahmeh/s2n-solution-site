# Deploy S2N to the VPS

- Site: **https://s2n.example.com**
- VPS: `<VPS_IP>` (Ubuntu, Nginx 1.18; other sites already run on it — these steps only *add* S2N)
- App folder on the VPS: `/srv/s2n` · runs as user `s2n` · internal port `3070`

---

## A. On your PC (Windows, in the `S2N` folder)

1. Fill in `.env.production` (mailbox password, `MAIL_TO`).
2. Package the project and upload it with the settings file (replace `root` with your SSH user if different):

```powershell
powershell -ExecutionPolicy Bypass -File deploy\package.ps1
scp s2n.tar.gz root@<VPS_IP>:/tmp/s2n.tar.gz
scp .env.production root@<VPS_IP>:/tmp/s2n.env
```

## B. On the VPS — first time only

Connect: `ssh root@<VPS_IP>`

```bash
# 1. Node.js 22 (skip if `node -v` already shows v20 or newer)
node -v || true
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo bash -
sudo apt-get install -y nodejs

# 2. Make sure port 3070 is free (no output = free)
ss -ltnp | grep 3070

# 3. App user and folder
sudo useradd --system --create-home --shell /usr/sbin/nologin s2n
sudo mkdir -p /srv/s2n
sudo tar -xzf /tmp/s2n.tar.gz -C /srv/s2n && sudo rm /tmp/s2n.tar.gz
sudo mv /tmp/s2n.env /srv/s2n/.env
sudo chown -R s2n:s2n /srv/s2n && sudo chmod 600 /srv/s2n/.env

# 4. Service (starts on boot, restarts on crash)
sudo cp /srv/s2n/deploy/s2n.service /etc/systemd/system/s2n.service
sudo systemctl daemon-reload
sudo systemctl enable s2n

# 5. Build and start
sudo bash /srv/s2n/deploy/deploy.sh

# 6. Nginx site — adds S2N only, other sites untouched
sudo cp /srv/s2n/deploy/nginx-s2n.conf /etc/nginx/sites-available/s2n
sudo ln -s /etc/nginx/sites-available/s2n /etc/nginx/sites-enabled/s2n
sudo nginx -t && sudo systemctl reload nginx

# 7. HTTPS certificate (free, auto-renews). Choose "redirect" if asked.
sudo apt-get install -y certbot python3-certbot-nginx   # skip if certbot exists
sudo certbot --nginx -d s2n.example.com

# 8. Final check from the VPS
cd /srv/s2n && sudo -u s2n npm run smoke -- https://s2n.example.com
```

Open **https://s2n.example.com** and send one test demo request; it must arrive at `MAIL_TO`.

## C. Every update afterwards

On the PC:
```powershell
powershell -ExecutionPolicy Bypass -File deploy\package.ps1
scp s2n.tar.gz root@<VPS_IP>:/tmp/s2n.tar.gz
```
On the VPS:
```bash
sudo bash /srv/s2n/deploy/deploy.sh
```
Only when `.env` changes: upload it again to `/srv/s2n/.env`, then `sudo systemctl restart s2n`.

## Troubleshooting

| Problem | Command |
|---|---|
| Site not responding | `sudo systemctl status s2n` · `sudo journalctl -u s2n -n 50` |
| 502 Bad Gateway | the service is stopped or `PORT` in `.env` ≠ `3070` in the Nginx file |
| Demo form says "not sent" | wrong SMTP password / `MAIL_FROM` ≠ `SMTP_USER` — see `journalctl -u s2n` |
| Nginx test fails | `sudo nginx -t` shows the line; remove the link and reload to undo: `sudo rm /etc/nginx/sites-enabled/s2n && sudo systemctl reload nginx` |
