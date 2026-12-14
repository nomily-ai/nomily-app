# Self-hosted Nomily

An optional second entry point to the same memory layer the phone already
serves on the local network. The phone keeps working exactly as before; this
stack is for what a phone cannot do:

- recordings live on a machine that is always on, so an agent can read the audio
  and transcribe it with its own subscription instead of spending the phone's
  BYOK credit;
- the memory layer is reachable from any network, not only the same Wi-Fi;
- webhooks, scheduled jobs and a REST API have a place to run.

The phone becomes the bridge: it receives from the recorder, decrypts, and
uploads. The service is the store and the read side.

**Start from [docs/self-hosting.md](../docs/self-hosting.md)** for the end-to-end
path (capabilities, pairing, agents, backup, troubleshooting). This file covers
only the stack itself.

## What Docker buys here

One image, one Compose file, three hosts. `node --version`, the package manager,
`openssl`, the Postgres client and the line endings are fixed by the image, so a
bug reproduced on a Mac reproduces on Windows and in CI. Nothing about the setup
depends on how the host machine was configured.

## Quick start

```bash
cd deploy
make init     # creates .env and generates every secret
make up       # Postgres + object store + Caddy
make ps
```

`NOMILY_DOMAIN` in `.env` is the address agents and the phone will use. Set it to
your own domain and Caddy obtains a certificate automatically; leave it empty and
the stack serves plain HTTP on port 80 for a local test.

> `make up` starts the backing services only. `make up-app` builds
> `server/Dockerfile` and starts the gateway as well. The gateway implementation
> lives in `server/` and its contract in `docs/gateway-contract.md`.

## Ports and volumes

| Service | Port | Volume | Purpose |
| --- | --- | --- | --- |
| `edge` (Caddy) | 80, 443 | `caddy_data`, `caddy_config` | TLS termination, reverse proxy |
| `app` (Nomily) | internal only | — | the API, `/admin`, MCP endpoint |
| `postgres` | internal only | `pgdata` | accounts, devices, mirror rows, bookkeeping |
| `objects` (MinIO) | internal only (console 9001) | `objects` | audio blobs |

Nothing but the edge proxy is published to the host. Postgres and the object
store are reachable on the Compose network only.

## Settings that matter

`.env.example` carries them all with comments; the ones people change:

| Key | Effect |
| --- | --- |
| `NOMILY_DOMAIN`, `NOMILY_PUBLIC_URL` | The address Caddy certifies and the phone types. They must agree. |
| `NOMILY_ADMIN_EMAIL`, `NOMILY_ADMIN_PASSWORD` | Seeds the first `/admin` owner account. Only read while no account exists — afterwards change the address and password in the console. |
| `NOMILY_APP_SECRET` | Signs device tokens. Rotating it unpairs every phone. |
| `NOMILY_TENANT_QUOTA` | Per-tenant audio cap (default 3 GiB). Copied into the tenant row on creation — see [docs/self-hosting.md](../docs/self-hosting.md) to change it later. |
| `RETENTION_DAYS` | Server-side trash retention. |
| `NOMILY_LLM_*`, `NOMILY_MAIL_*` | Optional server-side model and mail relay. Empty means the capability reports itself as off in `/v1/info`. |

## Layout

```
deploy/
  docker-compose.yaml   the stack; the app sits behind the `app` profile
  Caddyfile             TLS and reverse proxy
  .env.example          every setting, with what it does
  Makefile              init / up / logs / config / contract
  dev/Dockerfile        the development image, same base as the runtime
.devcontainer/          VS Code / Codespaces entry point for server work
docs/gateway-contract.md the contract the server has to implement
```

## Contract first

The service is a second implementation of the gateway the phone already exposes,
so the contract is the source of truth, not the code:

```bash
make contract   # regenerate from the tool catalogues
make check      # fail when the generated files are stale (CI)
```

`docs/gateway-tools.json` lists every tool with its scopes and input schema;
`docs/gateway-contract.openapi.yaml` describes the HTTP surface. Both are
generated from `assets/mcp/*.json` and `lib/memory/gateway/tool_router.dart`, so
they cannot drift from the app.

## One-click deploy from GitHub

The `Deploy self-hosted server` workflow (`.github/workflows/deploy.yml`) gives a
single button in the Actions tab. It builds the runtime image on GitHub,
publishes it to this repository's container registry, then SSHes into the host
to pull and restart the stack.

Set these repository secrets first:

| Secret | Meaning |
| --- | --- |
| `SSH_HOST` | Hostname or IP of the machine running the stack |
| `SSH_USER` | SSH user with Docker permission |
| `SSH_KEY` | Private key matching that user's authorized key |
| `SSH_PORT` | Optional; defaults to 22 |
| `DEPLOY_DIR` | Absolute path to the `deploy` directory on the host |

The host needs `make init` run once so `.env` already holds its secrets; the
workflow never transmits them. To deploy a specific ref, type it into the
workflow's `ref` input (branch, tag or commit) before running.

## Before exposing this to the internet

- Set a real domain and keep automatic HTTPS on; never serve the memory layer
  over plain HTTP from a public address.
- `make init` generates independent secrets for Postgres, the object store, the
  app signing key and the admin account. Do not reuse one for two purposes.
- Rotating `NOMILY_APP_SECRET` invalidates every device token: all phones have to
  pair again.
- Take a backup of the rows and the audio together; a database row without its
  blob is a broken recording. `pg_dump` for the rows, then the volume — the
  commands are in [docs/self-hosting.md](../docs/self-hosting.md#operate).
