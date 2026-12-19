# Self-hosted deployment

This project is a single Next.js process with a local SQLite database. On a small server it can share the machine with the DSH development agent, but keep the runtime data away from the source checkout and do not expose the DSH port publicly.

## Suggested layout

```text
/home/dsh/workspace/forum/     source checkout owned by dsh (development)
/srv/forum/                    built release owned by forum (production)
/srv/forum/data/treehole.db    SQLite database owned by forum, mode 600
/etc/forum/forum.env           secrets owned by root:forum, mode 640
/etc/systemd/system/treehole.service
/etc/nginx/sites-available/treehole
```

For a first preview on the Hangzhou trial server it is fine to run the app directly from the repository as the `dsh` user and access it only through SSH port forwarding.

## Environment

Start from `.env.example` and keep the real file out of Git:

```bash
cp .env.example .env.local
chmod 600 .env.local
```

Generate `APP_SECRET` with `openssl rand -hex 32`. Set `EMAIL_DELIVERY=smtp` and the SMTP variables once you have a mail account. For a private preview without SMTP, `EMAIL_DELIVERY=console` prints the code to the service log.

## systemd example

```ini
[Unit]
Description=Treehole forum
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=forum
Group=forum
WorkingDirectory=/srv/forum
Environment=NODE_ENV=production
EnvironmentFile=/etc/forum/forum.env
ExecStart=/usr/bin/node /srv/forum/node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3000
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

The service user needs read access to the release and read/write access to the directory containing the SQLite database. `DATABASE_PATH=/srv/forum/data/treehole.db` is a convenient absolute path.

## Nginx example

```nginx
server {
    listen 80;
    server_name treehole.example.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name treehole.example.com;

    ssl_certificate     /etc/letsencrypt/live/treehole.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/treehole.example.com/privkey.pem;

    client_max_body_size 1m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
    }
}
```

Set `COOKIE_SECURE=true` and `APP_ORIGIN=https://treehole.example.com` for this public HTTPS deployment.

## Backups

Use SQLite's online backup command so WAL contents are included:

```bash
sqlite3 /srv/forum/data/treehole.db ".backup '/var/backups/treehole/treehole-$(date +%F-%H%M%S).db'"
```

Copy backups off the server and test restoring one before opening registration. Back up `.env.local`/`APP_SECRET` separately and restrict access because verification codes are keyed with `APP_SECRET`.

## Preview via SSH tunnel

```bash
# on the server
npm run dev -- -H 127.0.0.1 -p 3000

# on your local machine
ssh -N -L 3000:127.0.0.1:3000 -L 3080:127.0.0.1:3080 dsh@SERVER_IP
```

Open `http://127.0.0.1:3000`. For a production build preview over the tunnel, set `COOKIE_SECURE=false`; switch it to `true` before exposing the site over HTTPS.
