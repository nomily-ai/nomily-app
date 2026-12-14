#!/usr/bin/env bash
# Create .env for the nginx-behind deployment with real secrets in it.
#
#   ./bootstrap.sh                 # writes .env, prints what to edit next
#   ./bootstrap.sh --force         # overwrite an existing .env
#
# Node is not involved: the only tools used are coreutils/openssl, which the
# README already requires for `docker compose`.
set -euo pipefail
cd "$(dirname "$0")"

force=0
[ "${1:-}" = "--force" ] && force=1

if [ -f .env ] && [ "$force" -eq 0 ]; then
  echo ".env already exists; leaving it alone (use --force to regenerate)" >&2
  exit 0
fi

cp .env.example .env

# Portable in-place edit: BSD sed needs a backup suffix, GNU accepts one too.
set_key() {
  local key="$1" value="$2"
  sed -i.bak "s|^${key}=.*|${key}=${value}|" .env
}

set_key POSTGRES_PASSWORD "$(openssl rand -hex 24)"
set_key NOMILY_APP_SECRET "$(openssl rand -hex 32)"
set_key NOMILY_ADMIN_PASSWORD "$(openssl rand -base64 18 | tr -d '/+=' | cut -c1-20)"
rm -f .env.bak
chmod 600 .env

cat <<'EOF'

.env written with generated secrets (mode 600).

Still to fill in:
  NOMILY_PUBLIC_URL   the https origin the phone and agents will use
  NOMILY_ADMIN_EMAIL  the account you will sign in to /admin with
  NOMILY_DOMAIN       only for the Caddy stack in deploy/, not this one

Then:
  docker compose up -d --build
  curl -s http://127.0.0.1:8787/v1/health
  curl -s -o /dev/null -w '%{http_code}\n' https://<your-domain>/admin
EOF
