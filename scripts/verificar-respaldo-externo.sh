#!/usr/bin/env bash
# Verifica el último respaldo externo: que siga bloqueado (Object Lock), que
# se pueda descifrar y que se restaure sano en una base NUEVA.
#
# Córrelo desde una máquina distinta al servidor de producción (tu laptop o
# un servidor de pruebas): es la única que debe tener la llave PRIVADA de age.
#
# Uso:
#   scripts/verificar-respaldo-externo.sh [base_destino]
#
# Variables:
#   BACKUP_AGE_IDENTITY   archivo con la llave privada age (AGE-SECRET-KEY-...). Obligatoria.
#   BACKUP_S3_BUCKET, BACKUP_S3_PREFIX, BACKUP_S3_ENDPOINT, AWS_*   (como en respaldo-externo.sh;
#                         aquí basta una llave de SOLO lectura)
#   PGHOST, PGPORT, PGUSER, PGPASSWORD   Postgres donde restaurar (de pruebas)
#   APP_DB_ROLE, APP_DB_PASSWORD        rol de la app para la revisión final (check)
set -euo pipefail

: "${BACKUP_AGE_IDENTITY:?Define BACKUP_AGE_IDENTITY con la ruta de la llave privada age}"
: "${BACKUP_S3_BUCKET:?Define BACKUP_S3_BUCKET}"
: "${BACKUP_S3_PREFIX:=almacen/}"
destino="${1:-almacen_verificacion_$(date +%Y%m%d%H%M%S)}"
aqui="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

s3() {
  if [ -n "${BACKUP_S3_ENDPOINT:-}" ]; then aws --endpoint-url "$BACKUP_S3_ENDPOINT" "$@"; else aws "$@"; fi
}

# 1. El respaldo más reciente (las llaves llevan la fecha, así que el orden alfabético sirve).
llave="$(s3 s3api list-objects-v2 --bucket "$BACKUP_S3_BUCKET" --prefix "${BACKUP_S3_PREFIX}dumps/" \
  --query 'sort_by(Contents, &Key)[-1].Key' --output text)"
if [ -z "$llave" ] || [ "$llave" = "None" ]; then
  echo "FALLA: no hay respaldos en s3://$BACKUP_S3_BUCKET/${BACKUP_S3_PREFIX}dumps/" >&2
  exit 1
fi
echo "Último respaldo: $llave"

# 2. Sigue bloqueado contra borrado.
retencion="$(s3 s3api get-object-retention --bucket "$BACKUP_S3_BUCKET" --key "$llave" \
  --query 'Retention.[Mode,RetainUntilDate]' --output text 2>/dev/null || true)"
if [ -z "$retencion" ]; then
  echo "FALLA: el respaldo no tiene retención (Object Lock). Un atacante podría borrarlo." >&2
  exit 1
fi
echo "OK    Bloqueado contra borrado: $retencion"

# 3. Descargar y descifrar.
s3 s3api get-object --bucket "$BACKUP_S3_BUCKET" --key "$llave" "$tmp/respaldo.age" >/dev/null
age -d -i "$BACKUP_AGE_IDENTITY" -o "$tmp/respaldo.dump" "$tmp/respaldo.age"
echo "OK    Descifrado ($(wc -c < "$tmp/respaldo.dump") bytes)"

# 4. Restaurar en una base nueva y revisar integridad (auditoría, saldos, permisos).
"$aqui/restaurar-respaldo.sh" "$tmp/respaldo.dump" "$destino"
