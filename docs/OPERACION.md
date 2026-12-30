# Operación en producción

## En una pantalla

- **Qué es:** guía para mantener una instalación en producción: respaldos, restaurar y probar que el respaldo sirve, monitoreo, actualizar, rotar llaves, recuperarse y responder a un incidente.
- **Para quién:** quien opera el servidor; revísala una vez al mes y después de cada incidente.
- **Ve directo a:** [1.4 Respaldo externo cifrado e inborrable](#14-respaldo-externo-cifrado-e-inborrable-recomendado) · [2. Restaurar](#2-restaurar-y-probar-que-el-respaldo-sirve) · [3. Monitoreo](#3-monitoreo) · [4. Actualizar](#4-actualizar) · [8. Si cifran o toman el servidor](#8-plan-de-respuesta-a-incidentes-si-cifran-o-toman-el-servidor)

Guía para quien mantiene una instalación de almacen-abierto: respaldos,
actualizaciones, monitoreo, rotación de llaves y recuperación. Revísala una vez
al mes y después de cualquier incidente. Supone la instalación de referencia
con Docker Compose del [README](../README.md#instalar-sin-programar-docker-compose);
con otro hospedaje los comandos cambian, la idea no.

Rutina corta:

| Cada | Qué | Sección |
|---|---|---|
| Día | El respaldo de anoche existe y salió del servidor (cifrado y bloqueado) | 1 |
| Semana | Alertas de actividad anormal (`security.anomaly`) | 3.2 |
| Semana | Alertas de seguridad, trabajos fallidos, mensajes de integración fallidos | 3 |
| Mes | Restaurar el último respaldo externo desde OTRA máquina (`scripts/verificar-respaldo-externo.sh`) | 2 |
| Mes | Verificar la cadena de auditoría | 3.3 |
| Cada versión nueva | Actualizar siguiendo la sección 4 | 4 |
| Cada 90 días o al salir alguien | Rotar llaves y contraseñas | 5 |

## 1. Respaldos

### 1.1 Respaldo diario con Docker Compose

`docker-compose.yml` trae un servicio `backup` en un perfil aparte. Cada 24 h
hace `pg_dump -Fc` de toda la base a `./backups/almacen-AAAAMMDD-HHMM.dump` y
quita los archivos de más de 14 días.

```bash
docker compose --profile backup up -d     # encender (queda corriendo)
ls -lh backups/                            # revisar que haya uno de hoy
```

Un solo `pg_dump` respalda todo lo que importa: datos, saldos, movimientos,
auditoría sellada, cola de trabajos y eventos pendientes. No hay archivos
fuera de la base salvo la carpeta EDI (`EDI_INBOX_DIR`), que ya es copia de lo
que mandan los socios.

### 1.2 Sacarlo del servidor

Un respaldo en el mismo disco no protege de un servidor perdido ni de
ransomware. Lo recomendado es el servicio automático de la sección 1.4
(cifrado con llave pública y bloqueado contra borrado). Si todavía no lo
tienes, al menos cópialo cifrado a otro lugar cada día:

```bash
gpg --symmetric --cipher-algo AES256 -o almacen-$(date +%F).dump.gpg backups/almacen-$(date +%Y%m%d)-*.dump
# y súbelo a un almacenamiento externo con tu herramienta (rclone, rsync, scp)
```

- Guarda la contraseña de cifrado en un gestor de contraseñas; sin ella el
  respaldo no se abre.
- Conserva al menos 7 diarios, 4 semanales y 3 mensuales.
- El respaldo trae nombres de clientes, direcciones y usuarios: nunca en un
  repositorio, un chat o una carpeta compartida sin cifrar.

### 1.3 Hospedaje con Postgres administrado

Si la base es administrada (Neon, un Postgres de tu nube), usa sus respaldos y
además un `pg_dump` propio fuera del proveedor: los planes gratuitos suelen no
tener respaldos programados o tienen ventanas de recuperación de horas.

### 1.4 Respaldo externo cifrado e inborrable (recomendado)

El respaldo de 1.1 vive en el mismo servidor: si un atacante entra como root
o un ransomware cifra el disco, se lo lleva también. El servicio
`backup-externo` resuelve eso con dos candados que el servidor no puede abrir:

1. **Cifrado con llave pública (age).** El servidor solo tiene la llave
   pública: puede cifrar, no descifrar. La llave privada la guardas tú fuera
   de línea (gestor de contraseñas, USB en una caja fuerte, papel).
2. **Object Lock en modo COMPLIANCE.** Cada archivo se sube con una fecha de
   retención; hasta esa fecha nadie lo puede borrar ni cambiar, ni con la
   llave maestra de la cuenta. Funciona con Backblaze B2, Wasabi, AWS S3 o un
   MinIO en otro edificio.

Preparar una sola vez (desde tu computadora, no desde el servidor):

```bash
age-keygen -o almacen-respaldos.key    # imprime "Public key: age1..."
# Guarda almacen-respaldos.key FUERA del servidor. Sin ella no se descifra nada.
```

En tu proveedor de almacenamiento:

- Crea un bucket **con Object Lock activado** (solo se puede al crearlo).
- Crea una llave de acceso para el servidor que **solo pueda subir**
  (en B2: capacidades `writeFiles` y `writeFileRetentions`, sin `deleteFiles`;
  en AWS: `s3:PutObject` y `s3:PutObjectRetention`, sin `s3:DeleteObject*` ni
  `s3:PutBucketObjectLockConfiguration`).
- Crea otra llave de **solo lectura** para verificar (sección 2); esa no va en el servidor.

En `.env` del servidor (ver `.env.example`): `BACKUP_AGE_RECIPIENTS` (la llave
pública `age1...`), `BACKUP_S3_BUCKET`, `BACKUP_S3_ENDPOINT`, `BACKUP_S3_REGION`,
`BACKUP_S3_ACCESS_KEY_ID`, `BACKUP_S3_SECRET_ACCESS_KEY` y
`BACKUP_RETENTION_DAYS` (35 por defecto). Luego:

```bash
docker compose --profile backup --profile backup-externo up -d
docker compose logs backup-externo     # debe decir "subido ... bloqueado hasta ..."
```

Sube un `pg_dump` cifrado cada 24 h a `dumps/`. Si el bucket no tiene Object
Lock, la subida falla a propósito: es mejor enterarse que tener un respaldo
borrable. Para recuperar a un minuto exacto agrega PITR (sección 2.2).

**Regla 3-2-1.** Tres copias de los datos (la base viva, el respaldo local de
1.1 y el externo), en dos medios distintos (el disco del servidor y el
almacenamiento de objetos), una de ellas fuera del sitio. Aquí la de fuera
además es inmutable y está cifrada, que es lo que la vuelve útil contra
ransomware: un atacante que cifra o borra el servidor no alcanza esa copia.

## 2. Restaurar (y probar que el respaldo sirve)

Un respaldo que nunca se restauró no está probado. El CI lo prueba en cada
cambio (trabajo `respaldo`); tú pruébalo cada mes con tus datos.

### 2.1 Restaurar un dump

`scripts/restaurar-respaldo.sh` restaura **siempre en una base nueva** (nunca
escribe sobre una existente) y al final corre la revisión de integridad.

Con Docker Compose:

```bash
docker compose cp backups/almacen-20261219-0300.dump db:/tmp/r.dump
docker compose exec db createdb -U postgres almacen_restaurada
docker compose exec db pg_restore -U postgres -d almacen_restaurada --exit-on-error /tmp/r.dump
docker compose exec app sh -c 'DATABASE_URL=postgres://wms_app:$WMS_APP_PASSWORD@db:5432/almacen_restaurada node dist/cli/check.js'
```

La revisión (`check.js`) debe decir `OK` en tres líneas:

1. Cadena de auditoría sin huecos ni filas alteradas.
2. Saldos contra movimientos: 0 diferencias.
3. El usuario de la app no puede borrar ni vaciar tablas.

Para **pasar a producción** la base restaurada (después de un incidente): detén
la app, cambia `DATABASE_URL` y `MIGRATION_DATABASE_URL` a la base restaurada
(o renómbrala), arranca y vuelve a correr `check.js`. Las herramientas de
Postgres deben ser de la misma versión que el servidor (16).

### 2.2 Recuperar a un punto en el tiempo (PITR)

Un dump diario te regresa a anoche. Si el ataque fue a las 14:05, con PITR
regresas a las 14:04 y solo pierdes un minuto.

Activarlo con Docker Compose (además de 1.4):

```bash
docker compose -f docker-compose.yml -f docker-compose.pitr.yml --profile backup-externo up -d
```

Con eso Postgres archiva el WAL (el registro de cada cambio) en el volumen
`wal-archive` al menos cada 5 minutos, y `backup-externo` sube cada segmento
cifrado a `wal/` y un respaldo base diario a `base/`, todo con Object Lock.
Si instalaste antes de este cambio, el archivo `docker/postgres-pitr/pg_hba.conf`
ya trae la línea de replicación que necesita `pg_basebackup`; no hay que tocar
la base.

Restaurar a un instante (en un servidor limpio, nunca encima del original):

```bash
# 1. Descarga del bucket el respaldo base más reciente ANTERIOR al instante y los WAL desde ese día.
# 2. Descífralos con tu llave privada:
age -d -i almacen-respaldos.key -o base.tar base/almacen-20261223-030000.tar.age
mkdir wal && for f in wal-cifrado/*.age; do age -d -i almacen-respaldos.key -o "wal/$(basename "$f" .age)" "$f"; done
# 3. Levanta una copia al instante (Postgres 16 instalado; corre como usuario postgres):
scripts/restaurar-a-un-instante.sh base.tar wal '2026-12-23 14:04:00-06' /srv/restaurada 55433
# 4. Revisa: psql -h /srv/restaurada -p 55433 -U postgres -d almacen
#    y corre check.js contra esa base antes de pasarla a producción.
```

El trabajo `pitr` del CI hace todo esto en cada cambio con una base de
prueba: crea datos, saca un respaldo base, simula un ataque (`DROP TABLE` y
`UPDATE` de saldos), restaura al instante anterior y compara conteos
(`scripts/prueba-pitr.sh`). Lo puedes correr igual en tu servidor de pruebas.

### 2.3 Verificar el respaldo externo cada mes

Desde una máquina que NO sea el servidor (la única que tiene la llave privada):

```bash
BACKUP_AGE_IDENTITY=almacen-respaldos.key BACKUP_S3_BUCKET=... BACKUP_S3_ENDPOINT=... \
AWS_ACCESS_KEY_ID=<llave de solo lectura> AWS_SECRET_ACCESS_KEY=... \
PGHOST=localhost PGUSER=postgres PGPASSWORD=... \
scripts/verificar-respaldo-externo.sh
```

Revisa que el último respaldo siga bloqueado, lo descifra, lo restaura en una
base nueva y corre las tres revisiones de `check.js`. El trabajo
`respaldo-externo` del CI hace lo mismo contra un MinIO con Object Lock y
además intenta borrar el respaldo con las credenciales del servidor para
comprobar que no puede.

## 3. Monitoreo

### 3.1 Salud

- `GET /api/health` responde `{ "ok": true }` si la app y la base contestan.
  La imagen ya trae `HEALTHCHECK` con esa ruta; conéctala a tu monitor externo
  (cualquier servicio que haga una petición cada minuto y avise si falla).
- `GET /api/doctor` (con permiso `view.security_alerts`) avisa si la app se
  conecta con un usuario que puede borrar, como superusuario, o si hay
  `SETUP_TOKEN` puesto. También dice qué observabilidad está encendida y, en
  producción, avisa si `/metrics` no pide `METRICS_TOKEN`.
- `GET /metrics` (formato Prometheus, con `METRICS_TOKEN`): latencia por
  comando, errores, cola de outbox y trabajos y salud del worker. Con
  `docker compose --profile observabilidad up -d` tienes Prometheus, Grafana
  con un tablero listo y Jaeger para las trazas
  ([manual técnico, 16.2](manuales/tecnico/estandar.md#162-observabilidad)).

### 3.2 Qué revisar cada semana

| Dónde | Qué buscar | Qué hacer |
|---|---|---|
| Pantalla **Errores** (`support.view`) | Fallas que se repiten (conteo, última vez), errores de la web, la pistola y el gateway de equipos | Busca el código de rastreo ([manual de administración, 17.4](manuales/administracion/estandar.md#174-buscar-un-error-con-el-código-de-rastreo)); ya arreglado, **Resolver** |
| Pantalla **Seguridad** (`view.security_alerts`) | Usuarios congelados por ráfaga de acciones destructivas, llaves revocadas, alertas `anomaly_*` (muchos ajustes, archivados, cambios de permisos, exportaciones o entradas fallidas) | Revisa qué hizo en Auditoría; si fue legítimo, `user.unfreeze` o `security_alert.resolve`; si no, sección 8 |
| Pantalla **Integraciones** (`view.inbox`) | Mensajes fallidos y su motivo | Corrige el mapeo o el dato y `integration.reprocess` |
| `view.webhooks` | Suscripciones que fallan | Revisa la URL y el certificado del destino |
| Pantalla **Sin enviar** en cada terminal | Comandos que quedaron en conflicto sin red | Que supervisión los revise; nunca se pierden en silencio |
| Pantalla **Aprobaciones** | Solicitudes viejas sin decidir | Decidir o rechazar |
| Base, tabla `wms.job` | Trabajos en `failed` | Ver `last_error`; la mayoría son webhooks a destinos caídos |
| Base, tabla `wms.outbox_event` | Eventos sin `published_at` de hace más de unos minutos | El worker está detenido o un suscriptor falla: revisa el log |

Consultas útiles (como dueño de la base, solo lectura):

```sql
SELECT kind, status, count(*) FROM wms.job GROUP BY 1, 2 ORDER BY 1, 2;
SELECT count(*) AS sin_publicar, min(created_at) AS desde FROM wms.outbox_event WHERE published_at IS NULL;
SELECT command_name, error_code, count(*) FROM wms.command_failure
  WHERE created_at > now() - interval '7 days' GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 20;
```

La última dice qué comandos fallan más y por qué: un mismo `invalid` repetido
suele ser una pantalla o una integración que manda un dato mal.

### 3.3 Auditoría

Verifica la cadena desde la pantalla **Auditoría** o con
`POST /api/audit/verify`. Si dice que una fila no coincide con su hash, alguien
cambió la base por fuera de la app: trátalo como incidente de seguridad (sección 8).

### 3.4 Logs

La app escribe una línea JSON por suceso en la salida estándar
(`docker compose logs app`): hora, nivel, mensaje, código de rastreo
(`traceId`), organización, usuario (id interno), comando, duración y
resultado. Los errores inesperados salen con su detalle en el log y con un
mensaje genérico y su **Código de rastreo** al usuario. Nunca se escriben
contraseñas, tokens, correos ni lo que la persona capturó.

Para ver todo lo de una acción que reportaron:

```bash
docker compose logs app | grep 4f3a9c1e      # el código que te dictaron (o el completo)
docker compose logs app | grep '"level":"error"'
```

En nivel `info` (el normal) quedan los rechazos, las fallas y los comandos
lentos (`comando_lento`, 500 ms o más; `LOG_SLOW_COMMAND_MS`).
`LOG_LEVEL=debug` agrega cada comando, petición y consulta (mucho volumen y
algo más lento: solo para investigar); `LOG_LEVEL=warn` deja solo avisos y errores; `LOG_FORMAT=texto`
lo hace legible en una terminal.

## 4. Actualizar

1. Lee las notas de la versión nueva (migraciones, ajustes nuevos y sus
   valores por defecto en [DECISIONES.md](DECISIONES.md)).
2. Haz un respaldo manual: `docker compose exec db pg_dump -U postgres -d almacen -Fc -f /tmp/antes.dump`
   y cópialo fuera del contenedor con `docker compose cp db:/tmp/antes.dump backups/`.
3. Trae el código y reconstruye:

   ```bash
   git pull
   docker compose up -d --build
   ```

   Al arrancar, la app aplica las migraciones nuevas (cada una en su
   transacción, con un candado para que dos instancias no migren a la vez) y
   vuelve a quitar el permiso de borrar al rol de la app.
4. Revisa: `curl -sf http://localhost:8080/api/health`,
   `docker compose exec app node dist/cli/check.js` y un recorrido corto en la
   terminal RF.
5. Si algo sale mal: las migraciones no tienen "bajada". Regresa a la versión
   anterior del código y restaura el respaldo del paso 2 en una base nueva
   (sección 2).

Si personalizaste en `apps/server/src/local/`, esos archivos no chocan con el
núcleo; corre `pnpm test` en tu rama antes de construir la imagen.

## 5. Llaves, contraseñas y secretos

Todos viven en variables de entorno (`.env` o el gestor de secretos de tu
hospedaje). Nunca en el repositorio ni en la auditoría; el CI busca secretos
con gitleaks.

### 5.1 Llaves de API de integraciones

`apikey.rotate` crea una llave nueva con los mismos permisos y deja la
anterior viva solo unas horas, para cambiarla en el ERP sin cortar el
servicio. La llave se muestra una sola vez. Si sospechas que se filtró:
`apikey.revoke` (efecto inmediato) y luego `apikey.create`.

### 5.2 Secretos de firma de endpoints

Cada endpoint dice en qué variable vive su secreto HMAC (`secretEnv`, 16+
caracteres). Para rotarlo: acuerda la hora con el socio, cambia la variable,
reinicia la app (`docker compose up -d`) y confirma que su siguiente mensaje
pasa la firma. Mientras tanto, los mensajes rechazados por firma quedan en la
bandeja con el motivo y el socio puede reenviarlos (el id evita duplicados).

### 5.3 Contraseñas de la base

```bash
docker compose exec db psql -U postgres -d almacen -c "ALTER ROLE wms_app PASSWORD 'nueva-contraseña-larga'"
# cambia WMS_APP_PASSWORD en .env y reinicia la app
docker compose up -d app
```

Para `POSTGRES_PASSWORD` igual, con `ALTER ROLE postgres`. La contraseña del
`.env` solo se usa al crear la base por primera vez; después manda la que tenga
el rol.

### 5.4 Usuarios

- Una persona que sale: `user.archive` (sus registros quedan; no puede entrar).
- Contraseña olvidada: `user.reset_password` (pide cambiarla al entrar).
  Cambiar la contraseña revoca sus sesiones.
- MFA obligatorio para admin por defecto; amplíalo a supervisión en
  `security.mfa_required_roles`.

## 6. Recuperar

| Qué pasó | Qué hacer |
|---|---|
| Un error de captura (cantidad, ubicación, lote) | `movement.correct` sobre el movimiento: crea el inverso ligado y lo cuenta como error humano, no como faltante |
| Un lote de migración salió mal | `import.revert` (con aprobación): regresa el inventario con movimientos inversos y archiva lo creado |
| Una regla propia está parando la operación | Pausarla (`rule.set_status` a `paused`); en emergencia, `rules.enabled = false` apaga todas |
| Un usuario quedó congelado | Revisa en Auditoría qué hizo; si fue legítimo, `user.unfreeze` |
| Una integración mandó datos malos | Corrige el mapeo (versión nueva) y reprocesa; lo ya aplicado se corrige con sus comandos |
| La terminal trae comandos en conflicto | Pantalla Sin enviar: el servidor dice por qué; supervisión decide |
| La auditoría no verifica o los saldos no cuadran | Incidente: congela el acceso (quita la red o detén la app), respalda la base tal cual, restaura el último respaldo bueno en una base nueva y compara con `check.js` |
| Se perdió el servidor | Servidor nuevo, misma versión del código, `.env` desde tu gestor de secretos, restaurar el último respaldo (sección 2), `check.js` |
| Cifraron el servidor (ransomware) o alguien entró como root | Sección 8 |
| Contraseña de admin perdida | Otro administrador corre `user.reset_password`. A propósito no hay puerta trasera por consola: por eso conviene tener siempre dos administradores |

Después de cualquier incidente: anota qué pasó, qué se hizo y qué cambia, y
revisa si un ajuste o una regla lo habría evitado.

## 7. Endurecimiento (una vez, al instalar)

Resumen de [docs/seguridad.md](seguridad.md):

1. Contraseñas largas y distintas para `POSTGRES_PASSWORD` y `WMS_APP_PASSWORD`.
2. La app se conecta como `wms_app`; `/api/doctor` lo confirma.
3. Organización creada por consola; `SETUP_TOKEN` vacío.
4. HTTPS con un proxy (Caddy, Nginx o el de tu hospedaje) y `TRUST_PROXY=true`
   solo en ese caso. No expongas el puerto 5432 a internet.
5. Respaldo externo cifrado con Object Lock encendido (1.4) y, si puedes, PITR (2.2).
6. MFA para todo el personal con permisos de supervisión.
7. Dos administradores como mínimo.

## 8. Plan de respuesta a incidentes: si cifran o toman el servidor

Escrito para seguirse con prisa. No negocies con el atacante antes de saber
si tus respaldos externos sirven (casi siempre sirven: por eso existen).

**1. Aislar (minutos).**
- Desconecta el servidor de la red (cable, grupo de seguridad de la nube o
  apaga la interfaz). No lo apagues todavía si puedes evitarlo: la memoria y
  los procesos son evidencia.
- Revoca desde OTRA máquina lo que el servidor podía usar: llaves de API de
  integraciones (`apikey.revoke` en la copia restaurada o en el ERP),
  la llave de subida del bucket (en el panel del proveedor), contraseñas de
  correo o VPN que vivieran en `.env`.
- Avisa a la operación: se trabaja en papel o en la terminal sin red; los
  comandos de las terminales quedan en su cola y se mandan después (pantalla
  Sin enviar).

**2. Preservar evidencia.**
- Si puedes, copia el disco tal cual (imagen) antes de tocar nada. Anota la
  hora en que se notó y lo que se vio (nota de rescate, archivos `.encrypted`).
- No restaures encima del servidor comprometido: puede seguir infectado.

**3. Restaurar en un servidor limpio.**
- Servidor nuevo, sistema recién instalado, misma versión del código
  (`git checkout <versión>`), `.env` desde tu gestor de secretos con
  contraseñas NUEVAS (las viejas se consideran robadas).
- Desde tu máquina con la llave privada, baja el último respaldo bueno del
  bucket y descífralo (sección 2.3 hace las dos cosas).
- Dump: `scripts/restaurar-respaldo.sh respaldo.dump almacen` en la base nueva.
  Con PITR: `scripts/restaurar-a-un-instante.sh` al minuto anterior al primer
  signo del ataque (sección 2.2).

**4. Verificar antes de abrir.**
- `node dist/cli/check.js` (o `pnpm --filter @almacen/server check`) debe dar
  OK en las tres líneas:
  1. cadena de auditoría (`verifyAudit`): sin huecos ni filas alteradas;
  2. saldos contra movimientos: 0 diferencias;
  3. el usuario de la app tiene permisos mínimos.
- En la pantalla **Auditoría** (o `POST /api/audit/verify`) revisa las últimas
  acciones antes del corte: ¿hay usuarios, roles o llaves creados que nadie
  reconoce? Archívalos.
- Revisa las alertas `anomaly_*` y `destructive_burst` previas al ataque: dicen
  con qué usuario entró y desde cuándo.

**5. Volver a operar.**
- Cambia las contraseñas de todos los administradores y pide MFA a todos los
  que tengan permisos de supervisión (`security.mfa_required_roles`).
- Rota los secretos de firma de integraciones (5.2) y las llaves de API (5.1);
  pide a los socios que reenvíen lo que mandaron desde la hora restaurada (el
  identificador del mensaje evita duplicados).
- Captura en el sistema lo que se hizo en papel durante el corte.

**6. Después.**
- Escribe qué pasó, cuándo se detectó, qué se perdió (minutos entre el
  instante restaurado y el ataque) y qué cambia.
- Revisa cómo entró (contraseña reutilizada, puerto expuesto, sistema sin
  parches) y ciérralo antes de volver a publicar el servidor.

La auditoría encadenada detecta cambios hechos por fuera de la app, pero un
atacante con el usuario dueño de la base podría recalcular la cadena completa.
Por eso la comparación definitiva es contra el respaldo inmutable: la cadena
restaurada del bucket es la versión que el atacante no pudo tocar.
