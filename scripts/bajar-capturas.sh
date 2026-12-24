#!/usr/bin/env bash
# Baja las capturas de pantalla a docs/img/ para leer los manuales sin conexión.
#
# Las capturas no viven en main: el flujo .github/workflows/capturas.yml las
# publica en la rama `capturas` (<variante>/<tamaño>/<nombre>.png). Los
# manuales las enlazan en GitHub; este script copia esa rama a docs/img/
# (que está en .gitignore, así que nunca se sube por error).
#
# Uso: pnpm capturas:bajar        (o scripts/bajar-capturas.sh)
# Variables opcionales:
#   REMOTO   remoto de git de donde bajarlas (por defecto: origin)
#   DESTINO  carpeta donde dejarlas (por defecto: docs/img)
set -euo pipefail

REMOTO="${REMOTO:-origin}"
cd "$(git rev-parse --show-toplevel)"
DESTINO="${DESTINO:-docs/img}"

echo "Bajando la rama capturas de $REMOTO…"
# Se guarda en una referencia propia para no tocar tus ramas locales
# (la rama capturas trae un solo commit, se reemplaza en cada publicación).
git fetch "$REMOTO" "+capturas:refs/remotes/$REMOTO/capturas"

# Se reemplaza la carpeta completa para que no queden capturas viejas.
rm -rf "$DESTINO"
mkdir -p "$DESTINO"
git archive "refs/remotes/$REMOTO/capturas" | tar -x -C "$DESTINO"

TOTAL=$(find "$DESTINO" -name '*.png' | wc -l | tr -d ' ')
echo "Listo: $TOTAL capturas en $DESTINO/<variante>/<tamaño>/<nombre>.png"
