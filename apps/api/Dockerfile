# syntax=docker/dockerfile:1
# Production image for the Meridian API. Build from the repository root:
#   docker build -f apps/api/Dockerfile -t meridian-api .
# Debian slim (glibc) rather than Alpine, so argon2's prebuilt native binary loads without a compiler.
ARG NODE_IMAGE=node:22.23-bookworm-slim

FROM ${NODE_IMAGE} AS build
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /repo

# Manifests first, so dependency layers are reused when only source code changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/config/package.json packages/config/
COPY packages/contract/package.json packages/contract/
COPY apps/api/package.json apps/api/
# --ignore-scripts skips the repo's own "prepare" (git hooks and generate), which needs the full
# repository; generation runs explicitly below. Native modules here ship prebuilt binaries.
RUN pnpm install --frozen-lockfile --ignore-scripts --filter @meridian/api...

COPY packages/config packages/config
COPY packages/contract packages/contract
COPY apps/api apps/api
# Generated code is not committed: contract types and the Prisma client are built here.
RUN pnpm --filter @meridian/contract generate \
  && pnpm --filter @meridian/api generate \
  && pnpm --filter @meridian/api build
# A self-contained copy of the API with production dependencies only.
RUN pnpm --filter @meridian/api deploy --prod --ignore-scripts /out \
  && cp -r apps/api/dist /out/dist

FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /out ./
USER node
# Hosts such as Render set PORT; 4000 is the local default.
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT ?? 4000}/healthz`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "--enable-source-maps", "dist/server.js"]
