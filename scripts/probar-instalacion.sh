#!/usr/bin/env bash
# Sigue los pasos de "Instalar sin programar (Docker Compose)" del README, como lo haría alguien
# que llega por primera vez, y mide cuánto tarda. Lo corre el CI; también
# sirve para probar una máquina nueva. Falla si tarda más de 30 minutos o si
# algún paso no funciona.
set -euo pipefail
inicio=$(date +%s)
paso() { echo; echo "== $1 ($(( $(date +%s) - inicio )) s)"; }

paso "1. Copiar .env.example a .env y cambiar las contraseñas"
cp .env.example .env
pg=$(openssl rand -hex 16); app=$(openssl rand -hex 16)
sed -i "s/cambia-esta-contraseña-larga/$pg/g; s/cambia-esta-otra-contraseña-larga/$app/g" .env

paso "2. docker compose up -d"
docker compose up -d --build

paso "3. Esperar a que la app responda"
for i in $(seq 1 120); do curl -sf http://localhost:8080/api/health >/dev/null && break; sleep 2; done
curl -sf http://localhost:8080/api/health

paso "4. Crear la organización y el administrador"
admin_pw="$(openssl rand -hex 12)Aa1"
docker compose exec -T -e ADMIN_PASSWORD="$admin_pw" app node dist/cli/create-org.js --org DEMO --name "Mi almacén"

paso "5. Entrar como administrador"
codigo=$(curl -s -o /tmp/login.json -w '%{http_code}' -H 'content-type: application/json' -H 'x-almacen-csrf: 1' \
  -d "{\"username\":\"admin\",\"password\":\"$admin_pw\"}" http://localhost:8080/api/auth/login)
cat /tmp/login.json; echo
# 200 = entró; 401 con mfaRequired = la contraseña es correcta y pide activar el segundo factor (lo normal para admin).
[ "$codigo" = "200" ] || grep -q 'mfa' /tmp/login.json

paso "6. La app no puede borrar (revisión de integridad)"
docker compose exec -T app node dist/cli/check.js

total=$(( $(date +%s) - inicio ))
echo; echo "Instalación completa en $total segundos."
docker compose down -v
[ "$total" -lt 1800 ]
