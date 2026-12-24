# syntax=docker/dockerfile:1
# Modo terminal de la pistola (SSH; telnet opcional). Perfil "terminal" de docker compose:
#   docker compose --profile terminal up -d
# Corre con tsx (como el gateway de equipos): no hay paso de compilación.
FROM node:22-alpine
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc tsconfig.base.json ./
COPY apps/terminal/package.json apps/terminal/package.json
# Solo las dependencias de la terminal (ssh2 y tsx), sin las de desarrollo.
RUN pnpm install --frozen-lockfile --prod --filter @almacen/terminal
COPY apps/terminal/src apps/terminal/src
COPY apps/terminal/tsconfig.json apps/terminal/tsconfig.json
# El motor de pasos es el mismo archivo que usa la pistola del navegador (no una copia).
COPY apps/server/src/modules/rf-engine.ts apps/server/src/modules/rf-engine.ts
# La llave de host se guarda en un volumen (se crea sola la primera vez).
RUN mkdir -p /llaves && chown node:node /llaves
ENV TERMINAL_SSH_LLAVE_ARCHIVO=/llaves/ssh_host_ed25519_key
USER node
WORKDIR /app/apps/terminal
EXPOSE 2222
CMD ["node_modules/.bin/tsx", "src/cli.ts"]
