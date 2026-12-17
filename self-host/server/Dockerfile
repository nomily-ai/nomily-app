# Runtime image for the self-hosted Nomily gateway.
# Build context is the repository root (see deploy/docker-compose.yaml), so the
# `server/` sources and `docs/gateway-tools.json` are both reachable from here.

FROM node:22-bookworm-slim AS build
WORKDIR /build/server
COPY server/package.json server/package-lock.json ./
RUN npm ci
COPY server/tsconfig.json ./
COPY server/src ./src
RUN npm run build

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
# loadRegistry() resolves ../../docs/gateway-tools.json from dist/index.js, so
# dist must sit one level below the server root and docs must be its sibling.
WORKDIR /srv/nomily/server
RUN mkdir -p /srv/nomily/docs /data/audio && chown -R node:node /srv/nomily /data/audio
COPY --from=build --chown=node:node /build/server/node_modules ./node_modules
COPY --from=build --chown=node:node /build/server/dist ./dist
COPY --chown=node:node docs/gateway-tools.json /srv/nomily/docs/gateway-tools.json
# Served at /admin; read once at boot via ../admin/index.html from dist/http.js.
COPY --chown=node:node server/admin ./admin
# Recipient-facing share page, read once at boot via ../share/index.html.
COPY --chown=node:node server/share ./share
USER node
EXPOSE 8080
CMD ["node", "dist/index.js"]
