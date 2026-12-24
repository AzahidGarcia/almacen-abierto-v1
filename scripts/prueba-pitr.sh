#!/usr/bin/env bash
# Prueba de recuperación a un punto en el tiempo (PITR), de principio a fin.
#
# Simula el peor caso: un atacante con acceso de dueño a la base borra una
# tabla y altera otra. Comprueba que con el respaldo base + el WAL archivado
# se recupera la base tal como estaba un instante antes del ataque.
#
#   1. Crea un Postgres de prueba (carpeta temporal, sin red) con archivado de WAL.
#   2. Carga datos y saca un respaldo base (pg_basebackup).
#   3. Carga más datos y anota el instante T y los conteos.
#   4. "Ataque": borra una tabla y cambia cantidades.
#   5. Restaura a T con scripts/restaurar-a-un-instante.sh y compara conteos.
#
# Uso: scripts/prueba-pitr.sh   (no necesita root ni Docker; sí los binarios
# del servidor Postgres 16 en PGBIN, por defecto /usr/lib/postgresql/16/bin).
# Lo corre el trabajo "pitr" del CI.
set -euo pipefail

PGBIN="${PGBIN:-/usr/lib/postgresql/16/bin}"
export PGBIN
aqui="$(cd "$(dirname "$0")" && pwd)"
trabajo="$(mktemp -d /tmp/pitr-XXXXXX)"
origen="$trabajo/origen"
wal="$trabajo/wal"
puerto_origen="${PITR_PUERTO_ORIGEN:-55432}"
puerto_destino="${PITR_PUERTO_DESTINO:-55433}"
mkdir -p "$wal"

limpiar() {
  "$PGBIN/pg_ctl" -D "$origen" -m immediate stop >/dev/null 2>&1 || true
  "$PGBIN/pg_ctl" -D "$trabajo/restaurada" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$trabajo"
}
trap limpiar EXIT

q() { "$PGBIN/psql" -h "$trabajo" -p "$puerto_origen" -U postgres -d almacen -v ON_ERROR_STOP=1 -qtAc "$1"; }

echo "1. Postgres de prueba con archivado de WAL"
"$PGBIN/initdb" -D "$origen" -U postgres --auth=trust >/dev/null
cat >> "$origen/postgresql.conf" <<CONF
port = $puerto_origen
listen_addresses = ''
unix_socket_directories = '$trabajo'
wal_level = replica
archive_mode = on
archive_command = 'test ! -f "$wal/%f" && cp "%p" "$wal/%f"'
CONF
"$PGBIN/pg_ctl" -D "$origen" -l "$trabajo/origen.log" -w start >/dev/null
"$PGBIN/createdb" -h "$trabajo" -p "$puerto_origen" -U postgres almacen

echo "2. Datos iniciales y respaldo base"
q "CREATE TABLE movimiento (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, sku text NOT NULL, qty numeric NOT NULL, creado timestamptz NOT NULL DEFAULT clock_timestamp())"
q "CREATE TABLE saldo (sku text PRIMARY KEY, qty numeric NOT NULL)"
q "INSERT INTO movimiento (sku, qty) SELECT 'SKU-' || (g % 50), 1 + g % 7 FROM generate_series(1, 1000) g"
"$PGBIN/pg_basebackup" -h "$trabajo" -p "$puerto_origen" -U postgres -D "$trabajo/base" -Ft -X fetch -c fast

echo "3. Más operación después del respaldo base"
q "INSERT INTO movimiento (sku, qty) SELECT 'SKU-' || (g % 50), 1 + g % 7 FROM generate_series(1, 500) g"
q "INSERT INTO saldo SELECT sku, sum(qty) FROM movimiento GROUP BY sku"
mov_antes="$(q 'SELECT count(*) FROM movimiento')"
saldo_antes="$(q 'SELECT sum(qty) FROM saldo')"
sleep 1
instante="$(q "SELECT to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS.US') || '+00'")"
sleep 1
echo "   instante T = $instante   movimientos = $mov_antes   suma de saldos = $saldo_antes"

echo "4. Ataque: se borra el libro de movimientos y se alteran saldos"
q "DROP TABLE movimiento"
q "UPDATE saldo SET qty = 0"
# El segmento que contiene el ataque; al cambiar de segmento se archiva.
ultimo="$(q 'SELECT pg_walfile_name(pg_current_wal_lsn())')"
q "SELECT pg_switch_wal()" >/dev/null
for _ in $(seq 1 60); do
  archivado="$(q "SELECT coalesce(last_archived_wal, '-') FROM pg_stat_archiver")"
  if [ "$archivado" != "-" ] && [ ! "$archivado" \< "$ultimo" ]; then break; fi
  sleep 1
done
"$PGBIN/pg_ctl" -D "$origen" -m fast stop >/dev/null
echo "   segmentos de WAL archivados: $(ls "$wal" | wc -l)"

echo "5. Restaurar a T en una carpeta nueva y comparar"
"$aqui/restaurar-a-un-instante.sh" "$trabajo/base/base.tar" "$wal" "$instante" "$trabajo/restaurada" "$puerto_destino" >/dev/null
r() { "$PGBIN/psql" -h "$trabajo/restaurada" -p "$puerto_destino" -U postgres -d almacen -tAc "$1"; }
mov_despues="$(r 'SELECT count(*) FROM movimiento')"
saldo_despues="$(r 'SELECT sum(qty) FROM saldo')"
echo "   restaurada: movimientos = $mov_despues   suma de saldos = $saldo_despues"
if [ "$mov_antes" = "$mov_despues" ] && [ "$saldo_antes" = "$saldo_despues" ]; then
  echo "OK: la base volvió exactamente al instante anterior al ataque."
else
  echo "FALLA: los conteos no coinciden." >&2
  exit 1
fi
