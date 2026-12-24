#!/usr/bin/env bash
# Restaura un respaldo (pg_dump -Fc) en una base NUEVA y revisa que quedó sana.
# Nunca toca la base de origen: si algo sale mal, la original sigue intacta.
#
# Uso:
#   scripts/restaurar-respaldo.sh backups/almacen-20261219-0300.dump almacen_restaurada
#
# Variables (con valores por defecto para una instalación local):
#   PGHOST=localhost PGPORT=5432 PGUSER=postgres PGPASSWORD=...   (dueño de la base)
#   APP_DB_ROLE=wms_app APP_DB_PASSWORD=...                       (para la revisión final)
#
# Con Docker Compose:
#   docker compose cp backups/archivo.dump db:/tmp/r.dump
#   docker compose exec db createdb -U postgres almacen_restaurada
#   docker compose exec db pg_restore -U postgres -d almacen_restaurada --exit-on-error /tmp/r.dump
#   docker compose exec app sh -c 'DATABASE_URL=postgres://wms_app:$WMS_APP_PASSWORD@db:5432/almacen_restaurada node dist/cli/check.js'
set -euo pipefail
archivo="${1:?Indica el archivo de respaldo}"
destino="${2:-almacen_restaurada}"
: "${PGHOST:=localhost}" "${PGPORT:=5432}" "${PGUSER:=postgres}"
export PGHOST PGPORT PGUSER

if psql -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$destino'" | grep -q 1; then
  echo "La base $destino ya existe. Elige otro nombre: la restauración nunca escribe sobre una base existente." >&2
  exit 1
fi
createdb "$destino"
pg_restore -d "$destino" --exit-on-error "$archivo"
echo "Restaurado en $destino. Revisando integridad…"
app_url="postgres://${APP_DB_ROLE:-wms_app}:${APP_DB_PASSWORD:-wms_app}@${PGHOST}:${PGPORT}/${destino}"
DATABASE_URL="$app_url" pnpm --silent --filter @almacen/server check
