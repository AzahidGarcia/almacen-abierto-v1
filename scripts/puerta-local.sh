#!/usr/bin/env bash
# Puerta local: lo que el CI revisa, corrido en tu máquina.
#
# Se usa mientras los workflows de GitHub Actions están apagados (por ejemplo,
# para no pasar del límite de minutos del mes): nada sube a main sin que este
# script termine en verde, y el mensaje del commit lo dice.
#
# Necesita Postgres local (TEST_ADMIN_DATABASE_URL o postgres/postgres en
# localhost:5432). Las pruebas e2e y las capturas (Playwright con navegadores)
# no corren aquí: se corren en el CI cuando los workflows vuelvan a prenderse.
#
# Uso: scripts/puerta-local.sh
set -euo pipefail
cd "$(dirname "$0")/.."

paso() { echo; echo "==> $1"; }

paso "Tipos";            pnpm -r typecheck
paso "Lint";             pnpm lint
paso "Documentación al día";          pnpm docs:check
paso "Lectura (AGENTS, mapa, README)"; pnpm docs:lectura
paso "Diagramas, tablas y bloques";   pnpm docs:diagramas
paso "Enlaces y capturas";            pnpm docs:enlaces
paso "Pruebas (servidor, web, terminal y demás paquetes)"
TEST_DATABASE_NAME="${TEST_DATABASE_NAME:-wms_test_puerta}" pnpm test
paso "Build";            pnpm build

echo
echo "Puerta local en verde."
