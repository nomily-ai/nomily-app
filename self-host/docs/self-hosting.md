# Self-hosting Nomily

The app works on its own: a recorder, a phone, a local library. This guide is
for the optional second half — a server you run yourself, so the same recordings
and the same memory layer are reachable from any network, by any device, and by
agents you point at it.

Nothing in the app requires it. If the server is down, the phone keeps recording
and keep transcribing; uploads resume when it comes back.

## What the server adds

| Capability | What it means in practice |
| --- | --- |
| `audio` | Uploads are automatic (on launch, on resume, ~20 s after a recording is saved). The phone can stream and seek a clip straight from the server without downloading it. |
| `sync` | Recordings live in two places; the phone shows synced / local-only / cloud-only per clip. |
| `tools` | 52 MCP tools over `POST /v1/mcp`, so Claude Desktop, Cursor, Codex or a script can read and search your transcripts. |
| `ask` | Question answering over the mirrored memory. |
| `webhooks` | Events (`clip.created`, `audio.ready`, `transcript.ready`, `summary.ready`, `memory.created`) delivered to an HTTP endpoint with an HMAC signature, retried and replayable. |
| `llm` | Optional server-side model for summaries and ask. Off unless you configure one. |
| `mail` | Optional mail relay for "transcript is ready" notifications. Off unless you configure one. |
| `shares` | Share links for one or more recordings: anyone with the link can play them in a browser without a console account. |
| `/admin` | Bilingual console for pairing, devices, clips, share links, keys, webhooks and the automation log. |

The phone reads all of this from `GET /v1/info` and `GET /v1/status`, so its
self-hosted page shows which capabilities and service accounts a given
deployment actually has instead of assuming.

## Pick a path

| | Use when | Directory |
| --- | --- | --- |
| **A. Standalone stack** | A fresh machine, ports 80/443 free. Caddy gets the certificate, MinIO stores audio, Postgres stores rows. | [`deploy/`](../deploy/README.md) |
| **B. Behind your own nginx** | The box already serves other sites on 80/443, or you want audio on disk with no MinIO. | [`deploy/vps/`](../deploy/vps/README.md) |

Both run the same image built from [`server/Dockerfile`](../server/Dockerfile).

## Path A — standalone, one command

Requirements: Docker with Compose v2, a domain whose A record already points at
the machine, inbound 80 and 443 open.

```bash
git clone https://github.com/Nomily-Ai/Nomily-app.git
cd Nomily-app/self-host/deploy
cp .env.example .env
make init            # fills every empty secret with openssl rand
```

Edit `.env` — three lines matter (`make init` already generated the admin
password; override it here if you want a memorable one, but never leave it
empty — Compose refuses to start):

```ini
NOMILY_DOMAIN=nomily.example.com          # Caddy requests a certificate for this
NOMILY_PUBLIC_URL=https://nomily.example.com
NOMILY_ADMIN_EMAIL=you@example.com
NOMILY_ADMIN_PASSWORD=<from `grep NOMILY_ADMIN_PASSWORD .env`, or your own>
```

```bash
make up-app          # Postgres + MinIO + Caddy + the server
make ps
curl -s https://nomily.example.com/v1/health
```

If that first request hangs or returns a TLS error, give Caddy a few seconds:
it can only request the certificate once DNS resolves and 80/443 are reachable.
`docker compose logs edge` says which of the two is missing.

`make up` on its own starts only the backing services; the server is behind the
`app` profile, which is what `make up-app` turns on. First boot takes a minute:
the app waits for Postgres, then creates its schema (`CREATE TABLE IF NOT EXISTS`,
idempotent on every start) and the object-store bucket.

## Configure

Every setting is an environment variable read once at boot; `docker compose up -d`
after editing `.env` applies it.

| Variable | Default | Meaning |
| --- | --- | --- |
| `NOMILY_DOMAIN` | `localhost` | Domain Caddy serves and gets a certificate for. |
| `NOMILY_PUBLIC_URL` | `http://localhost` | Absolute origin the phone and agents use. Must match the certificate. |
| `NOMILY_APP_SECRET` | generated | Signs device tokens and admin sessions. **Rotating it unpairs every phone.** |
| `NOMILY_ADMIN_EMAIL` / `NOMILY_ADMIN_PASSWORD` | generated | Seed for the first owner account. Used only while no account exists; after that, accounts live in Postgres and are managed in the console. |
| `POSTGRES_PASSWORD`, `MINIO_ROOT_PASSWORD` | generated | Backing-service credentials. |
| `RETENTION_DAYS` | `30` | Server-side trash retention. Nothing is deleted while the phone still lists the clip as synced. |
| `NOMILY_TENANT_QUOTA` | `3221225472` (3 GiB) | Per-tenant audio cap. `beginUpload` refuses an upload that would cross it → HTTP 507. |
| `NOMILY_LLM_BASE_URL` / `NOMILY_LLM_KEY` / `NOMILY_LLM_MODEL` | empty | Any OpenAI-compatible endpoint. Empty means the phone uses its own model. |
| `NOMILY_MAIL_RELAY_URL` / `NOMILY_MAIL_FROM` | empty | Mail relay and sender. Empty means the `mail` capability reports itself as off. |

The model and mail variables are only a seed: **系统设置** ("system settings") in
the console writes the same values into the database and those win, so you can
point the server at a different model without touching `.env` or restarting.
Clearing a field there falls back to the environment again.

Two gotchas that cost people an evening:

- **The quota is copied into `tenants.quota_bytes` when the tenant row is
  created.** Editing `NOMILY_TENANT_QUOTA` later only affects new tenants. For an
  existing one:
  ```bash
  docker exec nomily-postgres-1 psql -U nomily -d nomily \
    -c "UPDATE tenants SET quota_bytes=3221225472;"
  docker compose up -d --force-recreate app
  ```
- **The audio volume must be writable by uid 1000** (the image runs as `node`).
  The Dockerfile pre-creates `/data/audio` with the right owner, so a fresh volume
  is fine; a volume inherited from an older deploy needs
  `docker run --rm -v nomily_audio:/data/audio alpine chown -R 1000:1000 /data/audio`.

## First login and pairing

Open `https://nomily.example.com/admin` and sign in with `NOMILY_ADMIN_EMAIL` /
`NOMILY_ADMIN_PASSWORD`. The tenant and its owner account are created on that
first login; the environment variables are not consulted again, so changing them
later does nothing.

From then on the account lives in the console:

- **账号设置** ("account") — change the sign-in address or the password. Both ask
  for the current password. Changing the password invalidates every other
  session and hands the open tab a fresh token.
- **用户与权限** ("users and permissions") — owner only. Add an account, pick its
  role (`owner` / `admin` / `viewer`), reset a password, disable or delete it.
  Leaving the space empty gives the new account **its own tenant**, so it signs in
  to an empty console and only ever sees its own devices, clips and keys. Pick an
  existing space instead to share data with it.
- **系统设置** ("system settings") — owner only. Model endpoint, model name and
  API key, plus the mail relay and sender. The key is never echoed back; leave
  the field empty to keep the stored one.

Roles are cumulative: `viewer` reads, `admin` also pairs devices, revokes keys and
deletes clips, `owner` additionally manages accounts and service settings. The
server checks the role on every route — hiding a menu item is only cosmetic.

Press the pairing button (**生成配对码**, "generate pairing code") — the code is
valid for ten minutes and can be used once.

Then on the phone: **Settings → Storage → Self-hosted service**, enter
`https://nomily.example.com` and the code. Pairing does three things at once: it
stores the device token in the keychain, turns uploads on, and pushes the
existing library up.

The same thing without the console:

```bash
NOMILY=https://nomily.example.com
TOKEN=$(curl -s -X POST $NOMILY/v1/admin/login \
  -H 'content-type: application/json' \
  -d '{"email":"you@example.com","password":"…"}' | jq -r .token)

curl -s -X POST $NOMILY/v1/admin/pairing \
  -H "authorization: Bearer $TOKEN" | jq -r .code
```

## Connect an agent

The console's **Agent** tab mints an `nmi_…` integration key and prints
ready-to-paste configs. The endpoint is always `POST /v1/mcp`, JSON-RPC, with
`Authorization: Bearer nmi_…`.

Claude Desktop:

```json
{
  "mcpServers": {
    "nomily": {
      "type": "http",
      "url": "https://nomily.example.com/v1/mcp",
      "headers": { "Authorization": "Bearer nmi_…" }
    }
  }
}
```

Keys are hashed at rest: the plaintext is shown once, and revoking one takes
effect on the next request. Scopes are `read:memory`, `write:memory`,
`full:transcripts`, `admin:gateway`.

## Share recordings with a link

Open **Recordings** in `/admin`, tick one or more clips that have audio, pick an
expiry and press **Create share link**. The row **Share** button does the same
for a single clip. The generated URL looks like
`https://nomily.example.com/s/sh_…` and opens a small player page:

- no account or app is needed — the random id in the path is the capability;
- only the clips chosen for that link are playable, and Range requests work so
  the player can seek;
- expiry options are 1 hour, 24 hours, 7 days, 30 days, a custom window
  (hours or days, up to 365 days) or never; a revoked or expired link answers 404;
- **Allow downloads** can be turned off so visitors can only stream in the
  browser; download requests (`?dl=1`) are then refused with 403;
- an optional **passcode** (4–32 characters) locks the link: visitors must
  enter it before metadata or audio is served, and the unlock grant lasts at
  most 12 hours (shorter when the link expires sooner);
- the **Sharing** tab lists every link with its clips, expiry, access mode
  (downloadable / play only, passcode) and visit count, and can revoke one
  immediately;
- the recipient page shows the note, clip titles, dates and sizes, and never
  exposes transcripts, tenant ids or other recordings.

Set `NOMILY_PUBLIC_URL` to the public origin (for example
`https://nomily.example.com`) before sharing: links are built from it. The
console mints, lists and revokes links only for owners and admins; viewers stay
read-only.

Raw endpoints, if you script them with an admin session token:

```bash
# expires_in_seconds: null = never; allow_download / passcode are optional
curl -s -X POST $NOMILY/v1/admin/shares \
  -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"clip_uids":["<uid>"],"note":"for the team","expires_in_seconds":86400,"allow_download":true,"passcode":"4829"}' | jq -r .share.url

curl -s $NOMILY/v1/admin/shares -H "authorization: Bearer $TOKEN" | jq
curl -s -X DELETE $NOMILY/v1/admin/shares/<share-id> -H "authorization: Bearer $TOKEN"
```

Public routes (no Authorization header): `GET /s/:id` (player page),
`GET /v1/shares/:id` (link metadata) and
`GET /v1/shares/:id/clips/:uid/audio` (audio stream, supports `Range`/`HEAD`).
For a passcode link, `POST /v1/shares/:id/unlock` with `{"passcode":"…"}` returns
`{"token":"…","expires_at":…}`; send it as `x-share-token` on metadata requests
or as `?k=…` on audio requests. Locked requests answer 401 with
`code: "passcode_required"`.

## Verify the deployment

```bash
NOMILY=https://nomily.example.com

curl -s $NOMILY/v1/health          # {"ok":true,…}
curl -s $NOMILY/v1/info            # capabilities, limits, service accounts
curl -s -o /dev/null -w '%{http_code}\n' $NOMILY/v1/status        # 401 without a token
curl -s -o /dev/null -w '%{http_code}\n' $NOMILY/v1/admin         # 200, the console
```

`/v1/info` is public on purpose: it is what the phone reads before pairing. It
contains no tenant data. `/v1/status` needs a device or admin token and returns
this account's quota, used bytes and counts.

Range requests are what make streaming seekable. If a proxy sits in front of the
app, keep buffering off and confirm:

```bash
curl -s -D- -o /dev/null -H 'Range: bytes=0-1' $NOMILY/v1/audio/<uid>
# expect 206 and content-range: bytes 0-1/<size>
```

## Operate

**Backup.** Audio and rows have to travel together — a row without its blob is a
broken recording. Dump the database with `pg_dump`, not by copying `pgdata`
(a running Postgres can write a torn page into the tarball):

```bash
# rows, safe while the stack is up
docker compose exec -T postgres pg_dump -U nomily nomily | gzip > rows.sql.gz

# blobs — Path A (MinIO volume) or Path B (audio volume)
docker run --rm -v nomily_objects:/ob -v "$PWD":/out alpine \
  tar czf /out/objects.tgz -C /ob .
docker run --rm -v nomily_audio:/au -v "$PWD":/out alpine \
  tar czf /out/audio.tgz -C /au .
```

For a consistent offline copy instead, `docker compose stop` first, then tar
`pgdata` and the blob volume together, then `docker compose start`.

**Upgrade.** `git pull`, then `make up-app` (Path A) or
`docker compose up -d --build` (Path B). The schema step is idempotent and runs
at every start, so an upgrade needs no manual SQL. Volumes are untouched.

**Rotate a secret.** `NOMILY_APP_SECRET` is the only one with a visible cost:
every phone has to pair again. Device tokens are stored as hashes, so a leaked
token cannot be replayed after revocation either — revoke in **设备** instead.

**Trim storage.** **录音 → 释放音频** deletes the blob and keeps the row as
`text_only`, so transcripts survive. To drop everything for one recording,
delete it on the phone with "also delete from the server" enabled.

## Troubleshooting

| Symptom | Cause |
| --- | --- |
| `EACCES: mkdir '/data/audio/uploads'` | Volume owned by root; chown to 1000 as above. |
| `502` from Caddy | The `app` profile is off — run `make up-app`, not `make up`. |
| Phone says "server is not healthy" | `NOMILY_PUBLIC_URL` does not match the certificate, or 443 is not reachable. |
| Phone cannot seek, progress jumps | A proxy is buffering `GET /v1/audio/:uid`; turn buffering off. |
| Uploads fail with 507 | Tenant quota reached. Raise `quota_bytes` or trim clips. |
| A capability shows as off on the phone | That is `/v1/info` telling the truth: no LLM key, no mail relay, etc. |
| Admin console logs you out on close | Session lives in `sessionStorage` by design. |
| Paired phone shows 401 after a redeploy | `NOMILY_APP_SECRET` changed; pair again. |

## Contract

The HTTP surface is generated, not hand-written:
[`docs/gateway-contract.openapi.yaml`](gateway-contract.openapi.yaml) and
[`docs/gateway-tools.json`](gateway-tools.json), from the app's tool catalogue.
`make contract` regenerates them and `make check` fails CI when they are stale,
so a third-party server implementation can be checked against the same contract.
