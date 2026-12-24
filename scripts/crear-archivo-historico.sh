#!/usr/bin/env bash
# Crea un ambiente de ARCHIVO HISTÓRICO: una copia de solo lectura para
# consultar operación vieja (auditorías, reclamos, años anteriores) sin
# cargar la base de producción ni arriesgar cambios.
#
# almacen-abierto nunca borra, así que producción conserva todo; el archivo
# es una foto fija a una fecha que se consulta aparte. Dos formas de sacarla:
#   a) De un respaldo diario (pg_dump -Fc):         este script.
#   b) De un instante exacto con PITR:              scripts/restaurar-a-un-instante.sh
#      y luego este script con --solo-congelar sobre esa base.
#
# Uso:
#   scripts/crear-archivo-historico.sh backups/almacen-20261231-0300.dump almacen_archivo_2026
#   scripts/crear-archivo-historico.sh --solo-preparar almacen_restaurada_pitr
#   CONGELAR=1 scripts/crear-archivo-historico.sh backups/....dump almacen_archivo_2026
#
# Crea el rol de consulta wms_archivo (solo SELECT) para reportes o una
# herramienta de BI. Para consultarla en la web, arranca un servidor con
# APP_ENV=archivo apuntando a esa base: la barra sale en gris y el bus rechaza
# todo comando de captura (solo se puede entrar y consultar).
# Con CONGELAR=1 la base queda además en solo lectura para todos
# (default_transaction_read_only): lo más seguro, pero entonces la web no
# puede abrir sesiones y se consulta solo con SQL o BI.
set -euo pipefail
: "${PGHOST:=localhost}" "${PGPORT:=5432}" "${PGUSER:=postgres}"
export PGHOST PGPORT PGUSER
aqui="$(cd "$(dirname "$0")" && pwd)"

if [ "${1:-}" = "--solo-preparar" ]; then
  destino="${2:?Indica la base ya restaurada}"
else
  archivo="${1:?Indica el archivo de respaldo (.dump)}"
  destino="${2:?Indica el nombre de la base NUEVA de archivo}"
  echo "Restaurando $archivo en $destino…"
  "$aqui/restaurar-respaldo.sh" "$archivo" "$destino"
fi

echo "Preparando $destino para consulta…"
psql -v ON_ERROR_STOP=1 -d "$destino" <<SQL
DO \$\$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'wms_archivo') THEN
    CREATE ROLE wms_archivo LOGIN NOINHERIT;  -- define su contraseña aparte: ALTER ROLE wms_archivo PASSWORD '...'
  END IF;
END \$\$;
GRANT CONNECT ON DATABASE "$destino" TO wms_archivo;
GRANT USAGE ON SCHEMA wms TO wms_archivo;
GRANT SELECT ON ALL TABLES IN SCHEMA wms TO wms_archivo;
SQL
if [ "${CONGELAR:-0}" = "1" ]; then
  psql -v ON_ERROR_STOP=1 -d "$destino" -c "ALTER DATABASE \"$destino\" SET default_transaction_read_only = on"
  echo "Listo: $destino quedó CONGELADA (solo lectura para todos). Consúltala con el rol wms_archivo por SQL o BI."
  echo "Para quitar el candado: ALTER DATABASE \"$destino\" SET default_transaction_read_only = off;"
else
  echo "Listo. Para consultarla en la web (solo consulta, sin captura):"
  echo "    APP_ENV=archivo MIGRATE_ON_START=false WORKER=false DATABASE_URL=postgres://wms_app:...@${PGHOST}:${PGPORT}/${destino}"
fi
