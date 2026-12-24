#!/bin/sh
# Crea el rol con el que corre la aplicación. Las migraciones le dan permisos
# de leer, insertar y actualizar, pero NUNCA de borrar (ver src/db/migrate.ts).
set -e
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<SQL
DO \$\$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'wms_app') THEN
    CREATE ROLE wms_app LOGIN PASSWORD '${WMS_APP_PASSWORD}';
  END IF;
END \$\$;
GRANT CONNECT ON DATABASE "$POSTGRES_DB" TO wms_app;
SQL
