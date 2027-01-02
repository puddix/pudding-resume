# syntax=docker/dockerfile:1

FROM golang:1.26-trixie AS backend-builder

WORKDIR /src/backend

COPY backend/go.mod backend/go.sum ./
ARG GOPROXY=https://proxy.golang.org,direct
RUN --mount=type=cache,target=/go/pkg/mod go mod download -x

COPY backend/ ./
RUN --mount=type=cache,target=/go/pkg/mod \
    CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/pudding-resume .

FROM node:24-bookworm-slim AS frontend-builder

WORKDIR /src/frontend
RUN corepack enable

COPY frontend/package.json frontend/pnpm-lock.yaml frontend/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY frontend/ ./
ARG VITE_FONT_BASE_URL=https://cdn.jsdelivr.net/gh/puddix/pudding-resume-fonts@v1.1.0
RUN pnpm build

FROM debian:trixie-slim AS backend

# Debian Chromium is used for headless PDF/PNG export. It follows the base
# image architecture and avoids requiring a host browser or X server.
RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        ca-certificates chromium curl fonts-liberation fonts-noto-cjk tzdata \
    && chromium --version \
    && rm -rf /var/lib/apt/lists/*

RUN useradd --uid 10001 --user-group --create-home --home-dir /app app \
    && install -d -o app -g app /app/uploads /app/fonts

WORKDIR /app
COPY --from=backend-builder /out/pudding-resume /usr/local/bin/pudding-resume

ENV APP_ENV=production \
    GIN_MODE=release \
    SERVER_PORT=8080 \
    CHROMIUM_PATH=/usr/bin/chromium \
    HOME=/tmp \
    XDG_CONFIG_HOME=/tmp/.config \
    XDG_CACHE_HOME=/tmp/.cache \
    UPLOAD_DIR=/app/uploads \
    FONTS_DIR=/app/fonts

USER app:app
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 CMD curl -fsS http://127.0.0.1:8080/api/health || exit 1
ENTRYPOINT ["/usr/local/bin/pudding-resume"]

FROM nginx:1.30-alpine AS frontend
COPY deployment/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=frontend-builder /src/frontend/dist/ /usr/share/nginx/html/
EXPOSE 80
HEALTHCHECK --interval=15s --timeout=5s --start-period=5s --retries=3 CMD wget -q --spider http://127.0.0.1/ || exit 1
