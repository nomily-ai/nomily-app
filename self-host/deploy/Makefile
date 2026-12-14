# Nomily self-hosted stack: one entry point for macOS, Windows (WSL2) and Linux.
# Keep recipes verbatim; the Compose file is the environment contract.

SHELL := /bin/bash
COMPOSE := docker compose
SECRET_KEYS := POSTGRES_PASSWORD MINIO_ROOT_PASSWORD NOMILY_APP_SECRET NOMILY_ADMIN_PASSWORD

.PHONY: init up up-app down logs ps config check contract reset

## init: create .env with generated secrets (idempotent, never overwrites)
init:
	@if [ ! -f .env ]; then cp .env.example .env && echo "created .env"; fi
	@set -e; for key in $(SECRET_KEYS); do \
		if ! grep -q "^$$key=..*" .env; then \
			secret=$$(openssl rand -hex 24); \
			if grep -q "^$$key=" .env; then \
				sed -i.bak "s|^$$key=.*|$$key=$$secret|" .env; \
			else \
				printf '%s=%s\n' "$$key" "$$secret" >> .env; \
			fi; \
			echo "generated $$key"; \
		fi; \
	done; rm -f .env.bak
	@echo "secrets ready in .env"

## up: start the backing services (Postgres, object store, edge proxy)
up: init
	$(COMPOSE) up -d

## up-app: also build and start the Nomily server (needs server/Dockerfile)
up-app: init
	$(COMPOSE) --profile app up -d --build

## down: stop everything, keep the volumes
down:
	$(COMPOSE) down

## logs: follow all logs
logs:
	$(COMPOSE) logs -f --tail=100

## ps: what is running
ps:
	$(COMPOSE) ps

## config: render the resolved Compose file (catches env mistakes early)
config:
	$(COMPOSE) config --quiet && echo "compose config ok"

## contract: regenerate the gateway contract from the tool catalogues
contract:
	cd .. && node tools/contract/build.mjs

## check: fail when the generated contract is stale (CI)
check:
	cd .. && node tools/contract/build.mjs --check

## reset: destroy volumes, then start clean
reset:
	$(COMPOSE) down -v
