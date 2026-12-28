# The build stages run on the build machine's own architecture. Their output is
# portable: better-sqlite3 ships binaries for every platform in one package.
FROM --platform=$BUILDPLATFORM node:26-alpine AS base
WORKDIR /app
RUN npm install --global pnpm@12.31.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/contract/package.json packages/contract/

FROM base AS web
RUN pnpm install --frozen-lockfile --filter "@varanda/web..."
COPY tsconfig.base.json ./
COPY packages/contract packages/contract
COPY apps/web apps/web
RUN pnpm build

FROM base AS server
RUN pnpm install --frozen-lockfile --prod --filter "@varanda/server..."
COPY packages/contract packages/contract
COPY apps/server apps/server
RUN mkdir /data

# Keep this stage free of RUN so that arm64 images build without emulation.
FROM node:26-alpine
ENV NODE_ENV=production PORT=3000 DATA_DIR=/data
WORKDIR /app
COPY --from=server /app ./
COPY --from=web /app/apps/web/dist apps/web/dist
COPY --from=server --chown=node:node /data /data
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD ["node", "-e", "fetch(`http://localhost:${process.env.PORT}/api/health`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "apps/server/src/index.ts"]
