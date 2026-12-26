# syntax=docker/dockerfile:1
# Imagen única: API + app web + worker. Corre como usuario sin privilegios.

FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc tsconfig.base.json ./
COPY apps/server/package.json apps/server/package.json
COPY apps/web/package.json apps/web/package.json
# Contrato de equipos externos (lo usa el servidor; se compila a JS en pnpm -r build).
COPY apps/device-contract/package.json apps/device-contract/package.json
RUN pnpm install --frozen-lockfile
COPY apps apps
# Idioma con el que abre la app web quien todavía no elige uno (opcional): --build-arg VITE_IDIOMA=en
ARG VITE_IDIOMA=es-MX
RUN VITE_IDIOMA=$VITE_IDIOMA pnpm -r build
RUN pnpm --filter @almacen/server deploy --prod --legacy /out/server

FROM node:22-alpine AS runtime
ENV NODE_ENV=production PORT=8080 WEB_DIST=/app/web
# Los paquetes del monorepo se usan ya compilados (su export "almacen-dist"), no su código TypeScript.
ENV NODE_OPTIONS=--conditions=almacen-dist
WORKDIR /app/server
COPY --from=build /out/server ./
COPY --from=build /app/apps/web/dist /app/web
# Manuales y referencia para la guía paso a paso del asistente (modules/ai-manuales.ts).
COPY docs/manuales /app/docs/manuales
COPY docs/referencia /app/docs/referencia
ENV DOCS_DIR=/app/docs
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://localhost:8080/api/health || exit 1
CMD ["node", "dist/index.js"]
