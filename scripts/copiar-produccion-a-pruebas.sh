#!/usr/bin/env bash
# Copia producción a pruebas (o desarrollo) SIN datos personales y SIN salidas
# hacia afuera. Nunca toca la base de producción: parte de un respaldo.
#
#   1. Restaura el respaldo (pg_dump -Fc) en una base NUEVA (restaurar-respaldo.sh).
#   2. Anonimiza personas, contactos y direcciones; invalida contraseñas,
#      sesiones y llaves; desactiva equipos, webhooks e impresoras
#      (pnpm entorno:anonimizar, ver apps/server/src/entorno/anonimizar.ts).
#   3. Te recuerda arrancar el servidor de pruebas con APP_ENV=pruebas.
#
# Uso:
#   PRUEBAS_ADMIN_PASSWORD='una-contraseña-larga' \
#   scripts/copiar-produccion-a-pruebas.sh backups/almacen-20261223-0300.dump almacen_pruebas [usuario_que_se_conserva]
#
# Si ya hay una base de pruebas, elige otro nombre (por ejemplo con la fecha)
# y cambia el servidor de pruebas a la nueva: nunca se escribe sobre una base existente.
#
# Variables: las mismas de restaurar-respaldo.sh (PGHOST, PGPORT, PGUSER, PGPASSWORD,
# APP_DB_ROLE, APP_DB_PASSWORD). El paso 2 usa el dueño de la base (PGUSER).
# Si usas un respaldo cifrado (respaldo-externo.sh), descífralo antes con age.
set -euo pipefail
archivo="${1:?Indica el archivo de respaldo (.dump)}"
destino="${2:?Indica el nombre de la base NUEVA de pruebas}"
conservar="${3:-admin}"
ambiente="${APP_ENV_DESTINO:-pruebas}"
: "${PGHOST:=localhost}" "${PGPORT:=5432}" "${PGUSER:=postgres}"
export PGHOST PGPORT PGUSER

if [ "$ambiente" = "produccion" ]; then
  echo "APP_ENV_DESTINO no puede ser produccion: esto es para copias." >&2
  exit 1
fi
aqui="$(cd "$(dirname "$0")" && pwd)"

echo "1/3 Restaurando $archivo en la base nueva $destino…"
"$aqui/restaurar-respaldo.sh" "$archivo" "$destino"

echo "2/3 Anonimizando y apagando salidas…"
owner_url="postgres://${PGUSER}:${PGPASSWORD:-}@${PGHOST}:${PGPORT}/${destino}"
APP_ENV="$ambiente" MIGRATION_DATABASE_URL="$owner_url" \
  pnpm --silent entorno:anonimizar -- --es-una-copia --conservar-usuario "$conservar"

echo "3/3 Listo. Arranca el servidor de pruebas apuntando a $destino con:"
echo "    APP_ENV=$ambiente DATABASE_URL=postgres://wms_app:...@${PGHOST}:${PGPORT}/${destino}"
echo "La barra de la app se verá de otro color y no saldrán mensajes ni impresiones a la planta."
echo "Recuerda: la cadena de auditoría de esta copia ya no verifica (se limpió el historial). Es esperado."
