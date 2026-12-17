# syntax=docker/dockerfile:1.27.0

FROM oven/bun:1.4.5-alpine@sha256:da816670775f4c2b4e990b6b1847cf5540dcdc721a42033dd331ce7a88ba6a3b AS build-base

ENV HUSKY=0
ENV TURBO_TELEMETRY_DISABLED=1

WORKDIR /usr/src/app

FROM build-base AS pruner

ARG PACKAGE

COPY . .

RUN test -n "${PACKAGE}" && \
    bunx turbo@2.11.8 prune "${PACKAGE}" --docker --out-dir=/pruned

FROM build-base AS builder

ARG PACKAGE

COPY --from=pruner /pruned/json/ .
COPY --from=pruner /usr/src/app/patches ./patches

RUN --mount=type=cache,id=bun,target=/root/.bun/install/cache,sharing=locked \
    bun install --frozen-lockfile

COPY --from=pruner /pruned/full/ .

RUN bunx turbo run build --filter="${PACKAGE}"

FROM build-base AS production

ARG APP_DIR

COPY --from=pruner /pruned/json/ .
COPY --from=pruner /usr/src/app/patches ./patches

RUN --mount=type=cache,id=bun,target=/root/.bun/install/cache,sharing=locked \
    bun install --frozen-lockfile --production

COPY --from=pruner /pruned/full/ .
COPY --from=builder "/usr/src/app/${APP_DIR}/dist" "/usr/src/app/${APP_DIR}/dist"

RUN --mount=type=bind,source=docker/prune-production-dependencies.sh,target=/usr/local/bin/prune-production-dependencies \
    sh /usr/local/bin/prune-production-dependencies "${APP_DIR}" dist/src/main.js && \
    mkdir /dependencies && \
    mv node_modules /dependencies/node_modules

FROM oven/bun:1.4.5-alpine@sha256:da816670775f4c2b4e990b6b1847cf5540dcdc721a42033dd331ce7a88ba6a3b AS runtime

WORKDIR /usr/src/app

# Dependencies come first, in a layer of their own, so a commit that changes
# only application code reuses it in the registry and on every node.
COPY --from=production --chown=bun:bun /dependencies/node_modules ./node_modules
COPY --from=production --chown=bun:bun /usr/src/app ./

# The commit argument keeps the package upgrade from ever coming from cache.
ARG GITHUB_SHA
ARG INSTALL_FONTS=0

RUN apk upgrade --no-cache && \
    apk add --no-cache dumb-init && \
    case "${INSTALL_FONTS}" in \
      0) ;; \
      1) apk add --no-cache fontconfig ttf-dejavu ;; \
      *) echo "INSTALL_FONTS must be 0 or 1" >&2; exit 1 ;; \
    esac

ENV NODE_ENV=production
ENV COMMIT_SHA=${GITHUB_SHA}

ARG APP_DIR

WORKDIR "/usr/src/app/${APP_DIR}"

USER bun
EXPOSE 4000
ENTRYPOINT ["dumb-init", "--"]
CMD ["bun", "dist/src/main.js"]
