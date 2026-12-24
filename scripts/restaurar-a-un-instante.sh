#!/usr/bin/env bash
# Recuperación a un punto en el tiempo (PITR).
#
# Levanta un Postgres NUEVO a partir de un respaldo base (pg_basebackup) y
# del archivo de WAL, y lo deja exactamente como estaba la base en el instante
# indicado. Sirve para deshacer un ataque o un error grave: por ejemplo,
# alguien con la contraseña del dueño de la base borró o cifró datos a las
# 14:05; restauras a las 14:04 en un servidor aparte, revisas y cambias la app.
#
# Nunca toca la base original ni su carpeta de datos.
#
# Uso:
#   scripts/restaurar-a-un-instante.sh BASE WAL_DIR INSTANTE DESTINO [PUERTO]
#
#   BASE      base.tar (o .tar.gz) que dejó pg_basebackup -Ft, o una carpeta ya extraída
#   WAL_DIR   carpeta con los segmentos de WAL archivados (ya descifrados)
#   INSTANTE  '2026-12-23 14:04:00-06' (con zona horaria) o 'latest' (todo lo archivado)
#   DESTINO   carpeta nueva donde quedará la base restaurada (no debe existir)
#   PUERTO    puerto para el Postgres restaurado (por defecto 55433)
#
# Variables: PGBIN (por defecto /usr/lib/postgresql/16/bin). Las herramientas
# deben ser de la misma versión mayor que el servidor que generó el respaldo.
#
# Al terminar, el Postgres restaurado queda ENCENDIDO y escuchando solo en
# el socket local de DESTINO (sin red). Revísalo con:
#   psql -h DESTINO -p PUERTO -U postgres -d almacen
# y apágalo con: pg_ctl -D DESTINO stop
set -euo pipefail

base="${1:?Indica el respaldo base (base.tar o carpeta)}"
wal_dir="${2:?Indica la carpeta de WAL archivado}"
instante="${3:?Indica el instante, por ejemplo '2026-12-23 14:04:00-06', o latest}"
destino="${4:?Indica la carpeta destino (nueva)}"
puerto="${5:-55433}"
PGBIN="${PGBIN:-/usr/lib/postgresql/16/bin}"

if [ -e "$destino" ]; then
  echo "La carpeta $destino ya existe. La restauración siempre va a una carpeta nueva." >&2
  exit 1
fi
wal_dir="$(cd "$wal_dir" && pwd)"
mkdir -p "$destino"
chmod 700 "$destino"
destino="$(cd "$destino" && pwd)"

# 1. Copiar el respaldo base.
if [ -d "$base" ]; then
  cp -a "$base"/. "$destino"/
else
  tar -xf "$base" -C "$destino"
fi
# Si el respaldo trae su propio WAL (pg_basebackup -X fetch con -Ft lo deja en pg_wal.tar), se extrae.
if [ -f "$destino/pg_wal.tar" ]; then
  tar -xf "$destino/pg_wal.tar" -C "$destino/pg_wal" && rm -f "$destino/pg_wal.tar"
fi

# 2. Configurar la recuperación: de dónde sale el WAL y hasta cuándo.
{
  echo ""
  echo "# --- Agregado por restaurar-a-un-instante.sh ---"
  echo "port = $puerto"
  echo "listen_addresses = ''"                       # sin red: solo el socket local
  echo "unix_socket_directories = '$destino'"
  echo "archive_mode = off"                          # la copia no archiva encima del archivo original
  echo "restore_command = 'cp \"$wal_dir/%f\" \"%p\"'"
  if [ "$instante" != "latest" ]; then
    echo "recovery_target_time = '$instante'"
    echo "recovery_target_inclusive = false"
  fi
  echo "recovery_target_action = 'promote'"
} >> "$destino/postgresql.auto.conf"
touch "$destino/recovery.signal"
rm -f "$destino/postmaster.pid" "$destino/standby.signal"

# 3. Arrancar y esperar a que termine de aplicar el WAL.
"$PGBIN/pg_ctl" -D "$destino" -l "$destino/restauracion.log" -w -t 300 start
for _ in $(seq 1 300); do
  if [ "$("$PGBIN/psql" -h "$destino" -p "$puerto" -U postgres -d postgres -tAc 'SELECT pg_is_in_recovery()' 2>/dev/null)" = "f" ]; then
    echo "Restaurado en $destino (puerto $puerto) al instante: $instante"
    exit 0
  fi
  sleep 1
done
echo "La recuperación no terminó en 5 minutos. Revisa $destino/restauracion.log" >&2
exit 1
