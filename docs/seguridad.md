# Seguridad en almacen-abierto

La seguridad no es una fase del proyecto: cada módulo la cierra con sus propios
controles y el CI no deja integrar nada a `main` con hallazgos altos o críticos.

## Modelo de amenazas

| Amenaza | Ejemplo | Control | Dónde vive |
| --- | --- | --- | --- |
| Cuenta comprometida | Un admin con contraseña filtrada intenta vaciar un almacén | Sin `DELETE` para la app, aprobación de dos personas, MFA, congelamiento por ráfaga | `001_core.sql`, `core/bus.ts`, `modules/security.ts` |
| Escalada de privilegios | Un operador llama directo un comando de supervisor | Permiso por comando y alcance por almacén/dueño en el bus; nadie da más de lo que tiene | `core/authz.ts`, `core/bus.ts` |
| Instrucción externa falsa o repetida | Alguien reenvía una orden o la fabrica | Firma HMAC por conector, idempotencia por `message_id`, llaves con permisos mínimos | `integrations/` (fase 6) |
| Inyección | SQL o scripts en importaciones o EDI | Consultas siempre parametrizadas, validación de esquema, CSP estricta | `postgres.js`, `zod`, `http/security.ts` |
| Manipulación del historial | Borrar huellas de un ajuste | Libro de movimientos inmutable, auditoría sellada en cadena | `001_core.sql`, `core/audit.ts` |
| Ransomware o pérdida del servidor | Caída del proveedor, disco cifrado | Respaldos cifrados con llave pública en almacenamiento con Object Lock, PITR, restauración probada | `scripts/respaldo-externo.sh`, `docker-compose.pitr.yml`, `docs/OPERACION.md`, trabajos `respaldo`, `respaldo-externo` y `pitr` del CI |
| Secretos expuestos | Llaves en el repo o en logs | Solo variables de entorno, escaneo con gitleaks en CI, la contraseña nunca entra en auditoría | `.env.example`, CI |
| Dependencias vulnerables | Paquete npm comprometido | Versiones exactas con lockfile, `pnpm audit` en CI, dependencias mínimas, SBOM CycloneDX | `.npmrc`, CI (trabajos `security` y `sbom`) |
| Abuso de la IA | Un prompt que intenta escribir | IA apagada por defecto, solo propone comandos, lecturas de solo lectura | `modules/ai.ts` (fase 7) |
| Fuerza bruta | Adivinar contraseñas | scrypt, bloqueo tras 5 intentos, límite por IP, mensaje genérico | `http/app.ts` |
| CSRF / clickjacking | Un sitio ajeno dispara acciones con la cookie | Cookie `SameSite=Strict` + cabecera `x-almacen-csrf`, `frame-ancestors 'none'` | `http/app.ts` |

## Si un atacante entra: qué lo frena en cada nivel de acceso

La pregunta del dueño: "muchos almacenes han sido secuestrados e incluso les
borraron información, aunque el sistema corra en servidores propios; ¿cómo se
defiende este?". La respuesta corta: por capas. Cada nivel de acceso que gana
un atacante choca con una defensa distinta, y la última (respaldos cifrados e
inborrables fuera del servidor) aguanta aunque el atacante sea root.

Columnas: **qué lo frena hoy** (con el archivo que lo prueba), **qué falta**
(dicho sin adornos) y **ola 4** (lo que se agregó en esta ronda).

| Atacante | Qué lo frena hoy | Qué falta | Ola 4 |
| --- | --- | --- | --- |
| **Con credenciales de un usuario** (operador o supervisor robado) | Permiso por comando y alcance por almacén y dueño (`core/authz.ts`, `core/bus.ts`); lo destructivo pide aprobación de otra persona; congelamiento si hace una ráfaga de acciones destructivas (`core/bus.ts` › `checkDestructiveRate`); bloqueo tras 5 contraseñas malas y límite por IP (`http/app.ts`, `http/security.ts`); nada se borra (triggers `no_delete`/`no_truncate`, `001_core.sql`) | Una sesión robada sigue viva hasta que expira o se revoca; no hay revisión de "dispositivo nuevo" | Detector de actividad anormal: muchos ajustes, archivados, cambios de permisos, exportaciones o entradas fallidas en poco tiempo dejan alerta y evento `security.anomaly` (`core/anomalias.ts`, `170_seguridad_ataques.sql`). Cada entrada fallida y cada exportación quedan en `wms.security_event` |
| **Con acceso de administrador de la app** | MFA obligatorio para `admin` (`http/app.ts` › `enforceMfa`); nadie aprueba lo que pidió; aprobar algo destructivo exige haber entrado con MFA (`modules/security.ts` › `approval.decide`); la organización nunca se queda sin administrador; auditoría encadenada con hash (`core/audit.ts`) | Un administrador puede crear un segundo usuario y aprobarse con él: eso no se impide, se **detecta** (alerta de cambios de permisos) | `security.mfa_required_roles` admite `"*"` = cualquier rol con todos los permisos, aunque no se llame `admin` (ya viene así por defecto); cambiar un MFA que ya funciona exige el código actual, para que una sesión robada no lo reemplace; alerta por cambios de permisos |
| **Con acceso a la base con la conexión de la app** (`DATABASE_URL` robada o una inyección SQL) | El rol `wms_app` no tiene `DELETE` ni `TRUNCATE` y no es dueño de nada: no puede `DROP`, `ALTER`, ni desactivar triggers; RLS por organización (`007_rls.sql`); movimientos y fallas inmutables; la auditoría solo acepta su sello una vez | Puede hacer `UPDATE` sobre tablas que la app necesita cambiar (por ejemplo saldos): no se impide, se **detecta** con `check.js` (saldos contra movimientos) y la auditoría | También se le quitan `TRIGGER`, `REFERENCES` y `CREATE` en los esquemas (`db/migrate.ts`); `check.js` y `/api/doctor` revisan superusuario, dueño de tablas, `BYPASSRLS`, `CREATEROLE`/`CREATEDB` y `CREATE` (`core/privilegios-db.ts`); prueba que lo intenta todo (`test/seguridad-ataques.test.ts`) |
| **Con el usuario dueño de la base** (`MIGRATION_DATABASE_URL` o `postgres`) | Los triggers frenan un `DELETE` por descuido; la cadena de auditoría delata filas cambiadas o borradas a mano (`verifyAudit`) | El dueño puede desactivar triggers y reescribir todo, incluso recalcular la cadena de auditoría (no lleva llave secreta). Falta anclar la cabeza de la cadena fuera del servidor | Recuperación a un punto en el tiempo (PITR): con el respaldo base y el WAL archivado se vuelve al minuto anterior al ataque (`scripts/restaurar-a-un-instante.sh`, trabajo `pitr`) |
| **Con root en el servidor** | Nada dentro del servidor resiste a root: por eso la defensa está **fuera** | — | Respaldos cifrados con la llave **pública** de age (el servidor no puede descifrarlos) y subidos a S3 con Object Lock en modo COMPLIANCE: ni con la llave de la cuenta se borran antes de la fecha (`scripts/respaldo-externo.sh`, servicio `backup-externo`, trabajo `respaldo-externo` que intenta borrar y comprueba que no puede) |
| **Ransomware que cifra el disco** | Igual que root | Detectar el cifrado en sí no es tarea de la app (lo hace un antivirus o el monitor del servidor) | Plan de respuesta paso a paso en `docs/OPERACION.md` sección 8: aislar, restaurar desde el respaldo inmutable (o a un instante con PITR) en un servidor limpio, verificar la cadena de auditoría y los saldos |
| **Empleado interno que borra o altera** | No existe el borrado: se archiva; los errores se corrigen con el movimiento inverso ligado; ajustes grandes con aprobación; todo queda en auditoría con quién y cuándo | Alguien con permiso puede hacer muchos ajustes pequeños por debajo del umbral de aprobación | El detector cuenta ajustes y archivados de toda la organización, sin importar el tamaño de cada uno, y avisa; las exportaciones masivas también |
| **Integración falsa** (alguien manda pedidos a nombre del ERP) | Llave de API por conector con permisos mínimos y ligada a su endpoint; firma HMAC comparada en tiempo constante (`security/crypto.ts` › `safeEqual`) con ventana de 5 minutos; idempotencia por `message_id`; un mapeo no puede apuntar a un comando destructivo (`modules/integrations.ts`) | La firma (v1) no cubre el identificador del mensaje: una versión 2 de firma debería incluirlo | Anti-repetición: una firma ya usada no se acepta con otro identificador (columna `signature_sha256` con índice único) |
| **Dependencia comprometida** | Lockfile con versiones exactas, `pnpm audit` en CI, semgrep, gitleaks | Firma y procedencia de la imagen Docker | SBOM CycloneDX en cada corrida del CI (artefacto `sbom-cyclonedx`): con él se responde en minutos "¿tenemos instalada la versión comprometida?" |

### Detección de actividad anormal

Corre cada minuto en el worker. Cuenta, en la ventana
`security.anomaly_window_minutes` (15 min por defecto), por organización:

| Ajuste (umbral) | Por defecto | Qué cuenta |
| --- | --- | --- |
| `security.anomaly_max_adjustments` | 40 | `inventory.adjust*`, `movement.correct`, `count.apply_variances` |
| `security.anomaly_max_archives` | 20 | Cualquier comando `*.archive` o `*_archive` |
| `security.anomaly_max_permission_changes` | 10 | Usuarios, roles, alcance, llaves de API y `setting.*` |
| `security.anomaly_max_exports` | 15 | Exportaciones de reportes (Excel/CSV) |
| `security.anomaly_max_failed_logins` | 20 | Intentos de entrada fallidos (contraseña, usuario inexistente, bloqueado, MFA malo) |

Al pasar un umbral crea una alerta en **Seguridad** (con quién hizo más de
esas acciones) y un evento `security.anomaly` en la outbox. Suscribe un
webhook a ese evento para que el aviso salga del servidor (correo, chat,
SIEM): así llega aunque el atacante controle la app. No repite la alerta
mientras haya una abierta del mismo tipo. `0` apaga una revisión. La consulta
`view.security_activity` muestra los conteos actuales contra sus umbrales.

### Respaldos que el atacante no puede borrar

Ver `docs/OPERACION.md` secciones 1.4 (respaldo externo) y 2.2 (PITR). Regla
3-2-1: tres copias, en dos medios distintos, una fuera del sitio; aquí la de
fuera además es inmutable y está cifrada con una llave que el servidor no tiene.

## Controles por capa

**Base de datos**
- Dos roles: el dueño del esquema (solo migra) y `wms_app` (la app), sin `DELETE`, `TRUNCATE`, `TRIGGER`, `REFERENCES` ni `CREATE`, y sin ser dueño de nada (no puede `DROP`, `ALTER` ni desactivar triggers).
- Triggers `no_delete` y `no_truncate` en todas las tablas: ni el dueño puede borrar sin desactivarlos a propósito.
- `inventory_movement` y `command_failure` rechazan `UPDATE`; `audit_log` solo acepta su sello una vez.
- Saldos con `CHECK (qty >= 0)` y `allocated_qty <= qty`.

**Aplicación**
- Autorización centralizada en el bus: ningún endpoint escribe por fuera.
- Regla de cuatro ojos: `approval_request` impide que quien pide apruebe.
- Congelamiento automático si un usuario hace más de `SECURITY_DESTRUCTIVE_MAX` acciones destructivas en `SECURITY_DESTRUCTIVE_WINDOW_MINUTES`.
- MFA (TOTP) obligatorio para los roles en `security.mfa_required_roles` (por defecto `admin` y `*`, que es cualquier rol con todos los permisos).
- Alertas por actividad anormal (ver arriba) además del congelamiento por ráfaga.
- Sesiones con token aleatorio guardado como hash; expiran y se revocan al cambiar contraseña.
  La duración la fija la organización (`security.session_hours`, 1 a 24 h) y la persona puede
  extender su propia sesión desde el aviso previo (accesibilidad, WCAG 2.2.1), pero nunca más
  allá de 7 días desde que entró; cada extensión queda auditada (`auth.session_extend`).

**HTTP**
- CSP estricta, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`, HSTS en producción.
- Límite de tamaño de cuerpo y de solicitudes por IP; límite especial en el login.

**CI**
- Pruebas negativas de permisos (`apps/server/test`).
- `pnpm audit --prod --audit-level high`.
- gitleaks (secretos) y semgrep (TypeScript, Node, SQL injection, secretos).
- SBOM CycloneDX (trabajo `sbom`), respaldo externo con Object Lock que intenta borrarse (`respaldo-externo`) y recuperación a un instante (`pitr`).

## Guía de endurecimiento para quien instala

1. Usa contraseñas largas y distintas en `.env` para `POSTGRES_PASSWORD` y `WMS_APP_PASSWORD`.
2. La app debe conectarse como `wms_app`. Revisa en **Seguridad → Diagnóstico de la instalación** (`GET /api/doctor`) que diga que no puede borrar.
3. Crea la organización por consola (`pnpm org:create`); deja `SETUP_TOKEN` vacío.
4. Pon la app detrás de HTTPS (Caddy, Nginx o el proxy de tu hosting) y activa `TRUST_PROXY=true` solo en ese caso.
5. Activa el respaldo externo cifrado con Object Lock (`--profile backup-externo`) y, si puedes, PITR (`docker-compose.pitr.yml`). Verifica la restauración cada mes desde otra máquina (`scripts/verificar-respaldo-externo.sh`).
6. Activa MFA para todo el personal con permisos de supervisión.
7. Revisa las alertas de seguridad cada semana y suscribe un webhook a `security.anomaly` para recibirlas fuera del servidor.
8. Si quieres que la app te avise de versiones nuevas (con parches de seguridad), define `UPDATE_CHECK_URL` con una dirección https que publique la última versión; el aviso sale en **Seguridad**. Está apagado por defecto: sin esa variable el servidor no llama a internet.
