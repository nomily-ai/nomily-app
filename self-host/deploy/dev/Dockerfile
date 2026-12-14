# Development image for the self-hosted server and for anyone working on it.
#
# The point is parity: the same Node version, the same package manager and the
# same shell tools on macOS, Windows (WSL2) and Linux. The runtime stage of
# server/Dockerfile will reuse this base in the implementation phase, so the
# image a developer runs and the image that ships stay one step apart, not two.

FROM node:22-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive \
    PNPM_HOME=/usr/local/share/pnpm \
    PATH=/usr/local/share/pnpm:$PATH

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      ca-certificates curl git jq make openssl postgresql-client \
 && rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@9 --activate

# Non-root, matching the user VS Code and Docker Desktop expect.
USER node
WORKDIR /workspace

CMD ["sleep", "infinity"]
