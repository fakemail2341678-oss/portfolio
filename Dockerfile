# syntax=docker/dockerfile:1.7
#
# The app as one container, for a VPS running Coolify (docs/guides/deployment.md, "Coolify";
# decision 0344). Two stages: the builder installs everything and runs `vite build`, which writes
# Nitro's node-server output to .output/ with the server's dependencies traced into it; the
# runtime stage carries only .output, the migrations and two small scripts.
#
# The container runs the pending migrations, then starts the server on $PORT (3000).
# VITE_ variables are baked into the browser bundle, so they are build arguments: in Coolify,
# tick "Build Variable" on each. Every other variable is read when the container starts.

# Both base images are pinned by digest (decision 0421): a tag can be moved to other bytes, a digest
# cannot. Dependabot's docker ecosystem opens a pull request when the tag's digest changes. The tags
# are written out, not built from an ARG, because Dependabot cannot resolve one in a FROM line.
FROM node:24-bookworm-slim@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f AS builder
WORKDIR /app
# DEPLOY_TARGET: the build refuses VITE_DEV_ROUTES (decision 0344).
# BUILD_HEAP_MB: a full build of every layer needs more than Node's default heap.
ARG BUILD_HEAP_MB=6144
ENV PNPM_HOME=/pnpm \
	PATH=/pnpm:$PATH \
	CI=true \
	DEPLOY_TARGET=docker \
	NODE_OPTIONS=--max-old-space-size=${BUILD_HEAP_MB}
RUN corepack enable

# Dependencies first, so a change to the source reuses this layer.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY scripts/install-hooks.mjs scripts/install-hooks.mjs
# The packages pnpm-workspace.yaml patches (patchedDependencies): the install applies them.
COPY patches patches
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
	pnpm config set store-dir /pnpm/store && pnpm install --frozen-lockfile

ARG VITE_APP_TITLE
ARG VITE_SITE_URL
ARG VITE_X_HANDLE
ARG VITE_SENTRY_DSN
ARG VITE_POSTHOG_KEY
ARG VITE_POSTHOG_HOST
ARG VITE_MONETAG_TAG_URL
ARG VITE_MONETAG_ZONE
ENV VITE_APP_TITLE=$VITE_APP_TITLE \
	VITE_SITE_URL=$VITE_SITE_URL \
	VITE_X_HANDLE=$VITE_X_HANDLE \
	VITE_SENTRY_DSN=$VITE_SENTRY_DSN \
	VITE_POSTHOG_KEY=$VITE_POSTHOG_KEY \
	VITE_POSTHOG_HOST=$VITE_POSTHOG_HOST \
	VITE_MONETAG_TAG_URL=$VITE_MONETAG_TAG_URL \
	VITE_MONETAG_ZONE=$VITE_MONETAG_ZONE

COPY . .
# Then the migration runner, bundled with drizzle-orm and pg (scripts/docker/bundle-migrate.ts).
RUN pnpm build \
	&& node scripts/docker/bundle-migrate.ts

# The runtime is Alpine (decision 0369): about 18 MB smaller compressed than bookworm-slim. The
# server's traced dependencies are JavaScript only (`pg` without `pg-native`), so musl is safe; a
# new dependency with a native addon must ship a musl build. Alpine keeps a shell (Coolify's
# scheduled tasks run `sh -c`) and BusyBox wget (Coolify's own HTTP healthcheck runs curl or wget):
# a distroless image has neither.
# learn:start runtime
FROM node:24-alpine@sha256:c20202e30389495313c0525dea9595a486ff2b09dda6bdf40bf95706e2498a54 AS runtime
WORKDIR /app
ENV NODE_ENV=production \
	DEPLOY_TARGET=docker \
	HOST=0.0.0.0 \
	PORT=3000 \
	MIGRATIONS_DIR=/app/drizzle

COPY --from=builder --chown=node:node /app/.output ./.output
COPY --from=builder --chown=node:node /app/drizzle ./drizzle
COPY --chown=node:node scripts/docker/cron.mjs ./cron.mjs

# The server needs node alone: the base image's npm, npx and corepack go, and with them the
# packages npm bundles (its tar failed the image scan, decision 0501).
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
	/usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack

USER node
EXPOSE 3000

# /api/health answers 503 while the database is down (decision 0124).
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
	CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"

# SKIP_MIGRATIONS=true starts the server without migrating (when migrations run elsewhere).
CMD ["sh", "-c", "if [ \"$SKIP_MIGRATIONS\" != \"true\" ]; then node .output/migrate.mjs || exit 1; fi; exec node .output/server/index.mjs"]
# learn:end runtime
