# Nomily on a small VPS behind its own nginx

Use this when the box already runs nginx on 80/443 for other sites, or when you
want audio on disk rather than in MinIO — it is sized for a 2 vCPU / 1.6 GB
node. If the machine is free, the standalone stack in
[`deploy/README.md`](../README.md) is less work: it brings its own Caddy, MinIO
and TLS.

What this variant changes: no edge container, audio on disk instead of MinIO,
small Postgres, app on `127.0.0.1:8787` only. End-to-end context (pairing,
agents, backup, troubleshooting) is in
[docs/self-hosting.md](../../docs/self-hosting.md).

## 1. Files on the server

The compose file builds from the `self-host/` root, so `/opt/nomily` must hold
`server/` and `docs/` next to `deploy/vps/`. From the root of a checkout of
[Nomily-Ai/Nomily-app](https://github.com/Nomily-Ai/Nomily-app):

```sh
ssh you@your-host 'sudo mkdir -p /opt/nomily'
rsync -az --delete \
  --exclude node_modules --exclude .git \
  self-host/server/ self-host/docs/ self-host/deploy/ you@your-host:/opt/nomily/
ssh you@your-host 'cd /opt/nomily/deploy/vps && ls'
```

Only `server/`, `docs/` and `deploy/` are needed; the Flutter app is not part of
the server build.

## 2. Secrets

```sh
cd /opt/nomily/deploy/vps
./bootstrap.sh      # copies .env.example, fills every secret, prints what is left
$EDITOR .env        # NOMILY_PUBLIC_URL, NOMILY_ADMIN_EMAIL
```

`bootstrap.sh` only uses `openssl` and `sed`, writes mode 600, and leaves an
existing `.env` alone unless you pass `--force`. If you would rather do it by
hand, `cp .env.example .env` and fill `POSTGRES_PASSWORD`,
`NOMILY_APP_SECRET` and `NOMILY_ADMIN_PASSWORD` with `openssl rand -hex 32`.

`NOMILY_TENANT_QUOTA` is the per-tenant audio cap in bytes (`3221225472` =
3 GiB). `beginUpload` refuses an upload that would push usage past it, so a
phone cannot fill the VPS disk with recordings. It is applied **when a tenant
is created** and stored in the `tenants.quota_bytes` column; changing the env
later only affects *new* tenants. To change an existing tenant's cap, update
the row directly:

```sh
docker exec nomily-postgres-1 psql -U nomily -d nomily \
  -c "UPDATE tenants SET quota_bytes=3221225472;"
docker compose up -d --force-recreate app
```

`NOMILY_APP_SECRET` signs device tokens: changing it unpairs every phone.
`NOMILY_ADMIN_PASSWORD` is the login for the admin API (pairing codes,
integration keys, tenants, audit).

Two optional blocks in the same file: `NOMILY_LLM_*` (any OpenAI-compatible
endpoint, used for server-side summaries and ask) and `NOMILY_MAIL_RELAY_URL` /
`NOMILY_MAIL_FROM` (transcript-ready mail). Leave them empty and the server
reports those capabilities as off in `/v1/info`; the phone then keeps using its
own model and shows the mail account as "not configured" instead of failing at
the moment of use.

## 3. Run

```sh
docker compose up -d --build
docker compose ps
curl -s http://127.0.0.1:8787/v1/health
```

## 4. TLS and the vhost

```sh
sudo cp nginx-nomily.conf /etc/nginx/sites-available/
# first run the HTTP-only part, then:
sudo certbot certonly --webroot -w /var/www/html -d nomily.example.com
sudo ln -s /etc/nginx/sites-available/nginx-nomily.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

`options-ssl-nginx.conf` / `ssl-dhparams.pem` come from the certbot package
already used by the other vhosts on the box.

## 5. Pair a phone

Open `https://nomily.example.com/admin`, sign in with the admin credentials from
`.env`, and press the **Generate pairing code** button. The code is valid for ten minutes and can be
used once.

The same thing by curl:

```sh
TOKEN=$(curl -s -X POST https://nomily.example.com/v1/admin/login \
  -H 'content-type: application/json' \
  -d "{\"email\":\"$NOMILY_ADMIN_EMAIL\",\"password\":\"$NOMILY_ADMIN_PASSWORD\"}" \
  | jq -r .token)

curl -s -X POST https://nomily.example.com/v1/admin/pairing \
  -H "authorization: Bearer $TOKEN" | jq -r .code
```

Enter the address `https://nomily.example.com` and that code on the phone under
Settings → Storage → Self-hosted service. The code expires; issue a new one if
it does. Once paired, the phone uploads new recordings automatically (on launch,
on resume, and ~20 s after a recording is saved), throttled to one pass every
two minutes.

## 6. Admin console

`/admin` is a single self-contained page served by the app itself — no extra
container, no CDN, no separate origin:

- **Overview** — paired devices, clip count, audio usage against quota, retention,
  and the service accounts (model, mail domain, storage drivers).
- **Pairing code** — issue a one-time code with a live countdown.
- **Agent** — mint an `nmi_…` integration key and copy a ready-to-paste MCP config
  for Claude Desktop, Cursor or a generic `mcp-remote` client.
- **Devices** — list paired phones with last-seen time, revoke one (its token stops
  working immediately).
- **Recordings** — every clip on the server; the *release audio* action deletes the audio bytes but
  keeps the row as `text_only`, so transcripts survive.
- **Webhook** — subscribe an endpoint to `audio.ready`, `transcript.ready` and
  friends; the signing secret is shown once.
- **Automation** — the delivery log: every attempt, its status and error, replayable.
- **Integration keys / Audit** — `nmi_…` keys for scripts, and the last 100 gateway calls.

The session token lives in `sessionStorage`, so closing the tab logs you out.

Two endpoints back the phone's own page and are handy for checking a deployment:
`GET /v1/info` (public: capabilities, limits, service accounts) and
`GET /v1/status` (needs a device or admin token: quota, used bytes, counts).

## 7. Operating notes

- Audio lives in the `audio` volume (`docker volume inspect nomily_audio`) and
  Postgres in `pgdata`. Back up both, or at least the volume directories.
- The `audio` volume must be writable by uid 1000 (the image's `node` user).
  The image creates `/data/audio` with the right owner, so a fresh volume is
  fine; a volume inherited from an older deploy may need
  `docker run --rm -v nomily_audio:/data/audio alpine chown -R 1000:1000 /data/audio`.
- `RETENTION_DAYS` only governs the server-side trash; nothing is deleted while
  the phone still lists the clip as synced.
- `GET /v1/audio/:uid` supports `Range`, `HEAD` and `416`, which is what lets the
  phone stream and seek instead of downloading first. If you put another proxy
  in front, keep `proxy_buffering off` or seeking will stall.
- Memory: keep `mem_limit` where it is on a 1.6 GB box. Raising Postgres'
  `shared_buffers` is the first thing to do if the machine is bigger.
