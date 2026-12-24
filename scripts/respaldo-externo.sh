#!/bin/sh
# Respaldo cifrado e INBORRABLE fuera del servidor.
#
# Idea: aunque un atacante tome el servidor completo (root, contraseñas de la
# base, este mismo script), no puede leer ni borrar los respaldos ya enviados:
#   - Se cifran con la LLAVE PÚBLICA de age (BACKUP_AGE_RECIPIENTS). La llave
#     privada no vive en el servidor: la guarda el dueño fuera de línea.
#   - Se suben a un almacenamiento S3 compatible con Object Lock (Backblaze B2,
#     MinIO, Wasabi, AWS S3...) con retención en modo COMPLIANCE: nadie, ni
#     con la llave de la cuenta, puede borrarlos ni cambiarlos antes de la fecha.
#   - La llave de acceso del servidor solo debe tener permiso de SUBIR
#     (PutObject, PutObjectRetention). Sin permiso de borrar.
#
# Qué sube (cada uno con su retención):
#   dumps/almacen-AAAAMMDD-HHMMSS.dump.age    pg_dump -Fc (restauración simple)
#   base/almacen-AAAAMMDD-HHMMSS.tar.age      pg_basebackup -Ft (para PITR)   si BACKUP_BASEBACKUP=1
#   wal/<segmento>.age                         WAL archivado (para PITR)       con --wal
#
# Uso:
#   scripts/respaldo-externo.sh            # un respaldo completo (dump y, si aplica, base)
#   scripts/respaldo-externo.sh --wal      # sube los segmentos de WAL nuevos
#   scripts/respaldo-externo.sh --ciclo    # se queda corriendo: WAL cada 5 min y completo cada 24 h
#
# Variables (todas por entorno; nada en el repositorio):
#   BACKUP_AGE_RECIPIENTS   llaves públicas age (age1...), separadas por espacio. Obligatoria.
#   BACKUP_S3_BUCKET        bucket con Object Lock activado. Obligatoria.
#   BACKUP_S3_PREFIX        prefijo dentro del bucket (por defecto almacen/)
#   BACKUP_S3_ENDPOINT      URL del servicio si no es AWS (B2, MinIO, Wasabi)
#   AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_DEFAULT_REGION   credenciales de SOLO subida
#   BACKUP_RETENTION_DAYS   días que el respaldo no se puede borrar (por defecto 35)
#   BACKUP_LOCK_MODE        COMPLIANCE (por defecto) o GOVERNANCE
#   BACKUP_BASEBACKUP       1 para subir también el respaldo base de PITR
#   WAL_ARCHIVE_DIR         carpeta donde Postgres archiva el WAL (por defecto /wal-archive)
#   PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE (por defecto almacen)
#
# Requiere: pg_dump/pg_basebackup 16, age, aws (CLI v2), openssl.
set -eu

: "${BACKUP_AGE_RECIPIENTS:?Define BACKUP_AGE_RECIPIENTS con la llave pública age (age1...)}"
: "${BACKUP_S3_BUCKET:?Define BACKUP_S3_BUCKET (bucket con Object Lock)}"
: "${BACKUP_S3_PREFIX:=almacen/}"
: "${BACKUP_RETENTION_DAYS:=35}"
: "${BACKUP_LOCK_MODE:=COMPLIANCE}"
: "${BACKUP_BASEBACKUP:=0}"
: "${WAL_ARCHIVE_DIR:=/wal-archive}"
: "${PGDATABASE:=almacen}"
export PGDATABASE

tmp="${TMPDIR:-/tmp}/respaldo-externo.$$"
mkdir -p "$tmp"
chmod 700 "$tmp"
trap 'rm -rf "$tmp"' EXIT INT TERM

log() { echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) $*"; }

# aws con el endpoint propio si hay uno (B2, MinIO...).
s3() {
  if [ -n "${BACKUP_S3_ENDPOINT:-}" ]; then aws --endpoint-url "$BACKUP_S3_ENDPOINT" "$@"; else aws "$@"; fi
}

# Cifra la entrada estándar para todas las llaves públicas indicadas.
cifrar() {
  args=""
  for r in $BACKUP_AGE_RECIPIENTS; do args="$args -r $r"; done
  # shellcheck disable=SC2086
  age $args
}

# Sube un archivo con retención (Object Lock). Si el bucket no tiene Object
# Lock, el servicio rechaza la subida: preferimos fallar a subir algo borrable.
subir() {
  archivo="$1"; llave="$2"
  hasta="$(date -u -d "@$(( $(date +%s) + BACKUP_RETENTION_DAYS * 86400 ))" +%Y-%m-%dT%H:%M:%SZ)"
  md5="$(openssl dgst -md5 -binary "$archivo" | openssl base64)"
  s3 s3api put-object --bucket "$BACKUP_S3_BUCKET" --key "$llave" --body "$archivo" \
    --content-md5 "$md5" --object-lock-mode "$BACKUP_LOCK_MODE" --object-lock-retain-until-date "$hasta" >/dev/null
  log "subido $llave ($(wc -c < "$archivo") bytes, bloqueado hasta $hasta)"
}

respaldo_completo() {
  sello="$(date -u +%Y%m%d-%H%M%S)"
  # El respaldo nunca queda en claro en disco: pg_dump -> age -> archivo cifrado.
  pg_dump -Fc | cifrar > "$tmp/dump.age"
  subir "$tmp/dump.age" "${BACKUP_S3_PREFIX}dumps/${PGDATABASE}-${sello}.dump.age"
  rm -f "$tmp/dump.age"
  if [ "$BACKUP_BASEBACKUP" = "1" ]; then
    # Respaldo físico para PITR. Necesita permiso de replicación (ver docs/OPERACION.md).
    pg_basebackup -D - -Ft -X fetch -c fast | cifrar > "$tmp/base.age"
    subir "$tmp/base.age" "${BACKUP_S3_PREFIX}base/${PGDATABASE}-${sello}.tar.age"
    rm -f "$tmp/base.age"
  fi
}

# Sube los segmentos de WAL que aún no se subieron. Lleva la cuenta en un
# archivo de estado junto al WAL; si se pierde, se vuelven a intentar y el
# servicio rechaza o versiona los repetidos (no se pierde nada).
subir_wal() {
  [ -d "$WAL_ARCHIVE_DIR" ] || { log "sin carpeta de WAL ($WAL_ARCHIVE_DIR): nada que subir"; return 0; }
  estado="$WAL_ARCHIVE_DIR/.subidos"
  touch "$estado"
  for f in "$WAL_ARCHIVE_DIR"/*; do
    [ -f "$f" ] || continue
    n="$(basename "$f")"
    case "$n" in .*) continue ;; esac
    grep -qx "$n" "$estado" && continue
    cifrar < "$f" > "$tmp/wal.age"
    subir "$tmp/wal.age" "${BACKUP_S3_PREFIX}wal/${n}.age"
    echo "$n" >> "$estado"
  done
  rm -f "$tmp/wal.age"
}

case "${1:-}" in
  --wal) subir_wal ;;
  --ciclo)
    ultimo=0
    while true; do
      ahora="$(date +%s)"
      if [ $(( ahora - ultimo )) -ge 86400 ]; then
        respaldo_completo || log "FALLA del respaldo completo"
        ultimo="$ahora"
      fi
      subir_wal || log "FALLA al subir WAL"
      sleep 300
    done
    ;;
  *) respaldo_completo ;;
esac
