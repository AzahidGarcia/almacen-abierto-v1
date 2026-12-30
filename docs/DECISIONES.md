# Decisiones de diseño

Por qué almacen-abierto está hecho como está y viene configurado como viene,
y qué decisiones siguen abiertas para el dueño del proyecto. Las decisiones de
arquitectura grandes tienen su ADR en [docs/adr](adr/); aquí va el resumen y
lo que no amerita un ADR. Regla general: **el valor por defecto es el más
seguro** y quien opera decide si lo abre.

## 1. Arquitectura

| # | Decisión | Por qué | Dónde |
|---|---|---|---|
| A1 | Monolito modular sobre Postgres | Se instala en un contenedor y una base; las transacciones son locales | [ADR 0001](adr/0001-monolito-modular-postgres.md) |
| A2 | Toda escritura es un comando registrado | Un solo camino de escritura: una sola superficie de seguridad y trazabilidad completa | [ADR 0002](adr/0002-registro-de-comandos.md) |
| A3 | Licencia Apache-2.0 | Que cualquiera lo pueda usar, incluidas empresas que rechazan copyleft | [ADR 0003](adr/0003-licencia-apache.md) |
| A4 | Seguridad como eje | Sin borrado en la base, cuatro ojos, auditoría sellada, CI que bloquea | [ADR 0004](adr/0004-seguridad-como-eje.md) |
| A5 | Hono + React/Vite como PWA | Ligero, un lenguaje, instalable sin tiendas y con cola sin red | [ADR 0005](adr/0005-framework-web.md) |
| A6 | Hospedaje propio con Docker Compose | Sin atarse a un proveedor; mover es `pg_dump`/`pg_restore` | [ADR 0006](adr/0006-hospedaje.md) |
| A7 | Cola de trabajos y outbox en Postgres | Un evento existe si y solo si su cambio existe; una pieza de infraestructura | [ADR 0007](adr/0007-worker-de-trabajos-en-postgres.md) |
| A8 | Un esquema con RLS por organización y dueño | Defensa en profundidad sin multiplicar bases | [ADR 0008](adr/0008-esquema-unico-con-rls.md) |

## 2. Modelo de datos

**El inventario es un libro, no una tabla que se edita.** Cada cambio de saldo
es un movimiento inmutable hecho por `applyMovement`. Cualquier saldo se
explica sumando movimientos y `check.js` lo comprueba. Costo: corregir un
error es otro movimiento, no un `UPDATE`; a cambio, nadie puede "arreglar" un
faltante sin dejar rastro.

**Las correcciones de error humano son su propia categoría.** `movement.correct`
crea el movimiento inverso ligado al original con categoría `human_error`. Así
un error de captura no aparece como merma ni como faltante en los indicadores,
que era una queja concreta de quienes usan WMS comerciales.

**Nada se borra.** Se archiva, se cancela con estado o se revierte. El rol de
la app no tiene `DELETE` ni `TRUNCATE` y cada tabla tiene disparadores que los
rechazan. Esto incluye la migración: revertir un lote archiva lo que creó y
regresa el inventario con movimientos inversos.

**El detalle del LPN son los saldos con ese LPN** (no una tabla aparte), y un
solo catálogo de tipos de contenedor sirve para inventario y para empaque. Un
LPN está en una sola ubicación. Detalle en [procesos/contenedores.md](procesos/contenedores.md).

**Cargar un camión no mueve inventario**: lo empacado sigue en preparación
hasta embarcar; cancelar o reabrir una carga no deja movimientos que revertir.
Y un pedido viaja completo en una carga (ver pendientes). Detalle en
[procesos/carga.md](procesos/carga.md).

**Campos personalizados en tabla propia** (`custom_field_value`) y no dentro de
`attributes`: no hay que alterar tablas de otros módulos, cada valor guarda
quién y cuándo, y se aísla por dueño. Detalle en
[procesos/administracion.md](procesos/administracion.md).

**Reportes armables sin SQL del usuario**: cada fuente es un `FROM` fijo con
columnas de una lista permitida; el usuario elige columnas, filtros y agrupación.

## 3. Personalización

**Lo ajustable es un ajuste multinivel**, no un valor fijo: tolerancias,
rotación, vida mínima, temperatura, mezclas. Se resuelve de lo más específico
(artículo en ese almacén) a lo más general (organización) y la pantalla dice
de dónde salió el valor. Así un CEDIS hace FEFO en perecederos y FIFO en lo
demás sin código.

**Reglas propias en JSON y en código, sobre los mismos enganches.** El JSON
cubre lo común sin programar; el código, lo que necesita contar o comparar. Una
regla solo agrega restricciones: corre después del núcleo y nunca bloquea
conteos ni correcciones, porque siempre debe poder registrarse la realidad y
deshacerse un error. Activar una regla que bloquea pide aprobación por defecto.

**Variantes RF validadas**: una empresa cambia orden, textos y pasos de una
pantalla de terminal, pero no puede quitar un dato obligatorio ni inventar
campos. Es la respuesta a "personalizaciones que rompen flujos".

**Capa `local` para el código de quien instala**: extiende comandos sin tocar
el núcleo, así se puede actualizar sin conflictos.

## 4. Valores por defecto y por qué

| Ajuste o variable | Por defecto | Por qué | Cómo se cambia |
|---|---|---|---|
| `security.mfa_required_roles` | `["admin", "*"]` | Una cuenta de administrador robada es el peor escenario; `"*"` cubre roles de administración con otro nombre | Ajustes; la demo lo apaga para probar rápido |
| `security.anomaly_*` (ventana 15 min; 40 ajustes, 20 archivados, 10 cambios de permisos, 15 exportaciones, 20 entradas fallidas) | encendido | Un atacante con credenciales robadas deja ese patrón; avisar no frena la operación | Ajustes por organización; 0 apaga cada revisión |
| `BACKUP_LOCK_MODE` / `BACKUP_RETENTION_DAYS` | `COMPLIANCE` / 35 | Que ni la llave de la cuenta pueda borrar un respaldo antes de un mes | `.env` del servicio `backup-externo` |
| `SETUP_TOKEN` | vacío | La organización inicial se crea por consola, sin exponer nada en la web | `.env` |
| `ai.enabled` | apagado | Mandar datos a un modelo es decisión de quien opera; además funciona con Ollama local | Ajustes y `AI_PROVIDER` |
| `outbound.allocation_strategy` | FIFO | Lo más común; FEFO se pone por clase o almacén donde hay caducidad | Ajustes |
| `outbound.shortage_action` | `ship_partial` | Mandar lo que hay y avisar es lo que pide la mayoría de clientes | Ajustes o política del cliente |
| `inbound.receive_to_quarantine` | apagado | Solo farmacia y alimentos lo necesitan para todo | Ajustes por almacén o clase |
| `inbound.temperature_out_of_range_action` | `reject` | Ante la duda, lo frío fuera de rango no entra | Ajustes por clase (`quarantine` para congelados) |
| `inventory.adjust_approval_threshold_units` | 50 | Un ajuste grande lo aprueba otra persona | Ajustes |
| `inventory.adjust_approval_threshold_value` | 10,000 | Lo mismo por valor | Ajustes |
| `rules.activation_requires_approval` | encendido | Una regla que bloquea puede parar la operación | Ajustes |
| `rules.eval_budget_ms` | 300 | Una regla lenta no debe frenar el piso | Ajustes |
| `returns.window_days` | 30 | Fuera de plazo pide aprobación, no se rechaza: garantías y clientes clave son decisión de negocio | Ajustes |
| `SECURITY_DESTRUCTIVE_MAX` | 30 en 10 min | Una ráfaga de acciones destructivas congela al usuario | `.env` |
| `WEBHOOK_ALLOW_PRIVATE` | `false` | Evita que un webhook se use para llegar a la red interna | `.env` |
| Matriz de segregación de peligrosos | ninguna cargada | Depende de la norma y hojas de seguridad de cada operación; una por defecto podría ser incorrecta y peligrosa | Reglas de almacenaje |
| Cierre de tarima fuera de límite o caja pasada de peso | bloquea | Seguridad en piso y en transporte; "pesado abajo" solo avisa | Ajustes de contenedores |

## 5. Demo y manuales

- Los datos de la demo son inventados; los productos de los escenarios de nicho
  son reales (marca y presentación públicas, con su fuente), pero los códigos
  de barras no son los reales.
- Cuatro nichos tienen escenario (`pnpm seed:nicho`): farmacia, frío, moda y
  refacciones; cada uno fija su tema visual con una marca ficticia.
- Las capturas las toma el CI y se guardan en la rama `capturas`, nunca en
  `main`; quien mantiene el proyecto las copia en un commit normal.

## 6. Decisiones abiertas para el dueño del proyecto

Las fueron dejando los bloques de trabajo en sus documentos de proceso. Cada
una dice de dónde sale y qué se propone.

| # | Pregunta | Propuesta | Origen |
|---|---|---|---|
| D1 | ¿Cuándo se hace público el repositorio? | Después de revisar marcas (D7) y de una pasada de seguridad con las capturas reales | memoria del proyecto |
| D2 | ¿Apache-2.0 o AGPL-3.0? Con Apache alguien podría ofrecer una versión cerrada como servicio | Mantener Apache-2.0 (adopción); el cambio solo es fácil antes de publicar | [ADR 0003](adr/0003-licencia-apache.md) |
| D3 | ¿El código de barras debe ser único por dueño (plaza, 3PL) y no por organización? | Sí para plazas; requiere migración y que la búsqueda use el alcance del usuario | [procesos/escalas.md, 8](procesos/escalas.md#8-decisiones-para-el-dueño-del-proyecto) |
| D4 | ¿La venta del punto de venta entra como comando propio de consumo (sin ola) para tiendas? | Sí, con integración con el punto de venta cada pocos minutos | [procesos/escalas.md, 8](procesos/escalas.md#8-decisiones-para-el-dueño-del-proyecto) |
| D5 | ¿RLS por dueño también en comandos? Hoy solo en consultas | Dejarlo en código (los comandos necesitan ver lo físico de otros); revisar si un cliente lo exige | [procesos/escalas.md, 8](procesos/escalas.md#8-decisiones-para-el-dueño-del-proyecto) |
| D6 | ¿Marcas reales en productos de la demo y manuales, o fichas con marca genérica? | Mantener marcas reales con fuente (son públicas) y códigos de barras ficticios | [procesos/nichos.md, 11](procesos/nichos.md#11-decisiones-para-el-dueño-del-proyecto) |
| D7 | ¿Se quedan las marcas ficticias de los temas (Botica Alameda, Cumbre Fría, Paso Firme, El Pistón, La Cimbra, La Milpa)? | Buscarlas en el registro de marcas (IMPI) antes de publicar | [procesos/nichos.md, 11](procesos/nichos.md#11-decisiones-para-el-dueño-del-proyecto) |
| D8 | Orden de los siguientes escenarios de nicho | Abarrotes/tienda mixta, luego muebles, luego construcción | [procesos/nichos.md, 11](procesos/nichos.md#11-decisiones-para-el-dueño-del-proyecto) |
| D9 | Prioridad de las brechas de nicho | Trazabilidad de lote primero (toca seis nichos), luego pieza de varias cajas; la lectura GS1-128 ya existe y solo le falta el peso (AI 310n) | [procesos/nichos.md, 7](procesos/nichos.md#7-qué-falta-para-este-nicho-todos-los-nichos-priorizado) |
| D10 | ¿Qué tarima es la "estándar mexicana" en la demo? | 1200×1000 mm mientras no haya una norma o asociación que la fije | [procesos/contenedores.md, 10](procesos/contenedores.md#10-pendiente-dicho-con-honestidad-y-decisiones-abiertas) |
| D11 | ¿Bloquear al cerrar tarima fuera de límite y caja pasada de peso, y solo avisar "pesado abajo", en todos los nichos? | Sí como valor por defecto; cada almacén lo ajusta | [procesos/contenedores.md, 10](procesos/contenedores.md#10-pendiente-dicho-con-honestidad-y-decisiones-abiertas) |
| D12 | ¿Fichas logísticas mexicanas en vez de marcas de EE. UU. en el catálogo de contenedores? | Sustituirlas si hay fichas públicas de autoservicio o fabricantes | [procesos/contenedores.md, 10](procesos/contenedores.md#10-pendiente-dicho-con-honestidad-y-decisiones-abiertas) |
| D13 | ¿A quién se da el permiso `approval.high_value` (diferencias de conteo de alto valor)? Hoy solo admin | Crear el rol "Gerencia de inventario" con ese permiso | [procesos/inventario.md, 5](procesos/inventario.md#5-pendiente-para-otra-pasada-dicho-con-honestidad) |
| D14 | ¿Unificar las tareas VAS y de investigación de recepción en la cola general `wms.task`? | Sí, en una pasada que amplíe `task.kind` con `extend_in_check` | [procesos/devoluciones-vas.md, 5](procesos/devoluciones-vas.md#5-pendiente-para-otra-pasada-dicho-con-honestidad) y [procesos/entradas.md, 8](procesos/entradas.md#8-pendiente-para-otra-pasada-dicho-con-honestidad) |
| D15 | ¿Partir un pedido entre camiones (embarque por contenedor)? | Sí, es la brecha de carga más pedida; toca `shipment.ship` | [procesos/carga.md, 4](procesos/carga.md#4-pendiente-para-otra-pasada-honesto) |
| D16 | ¿Emitir Carta Porte (CFDI con complemento) desde el WMS? | No: se integra con el sistema de facturación o un PAC; el WMS da los datos de embarque | [procesos/carga.md, 4](procesos/carga.md#4-pendiente-para-otra-pasada-honesto) |
| D17 | ¿Calificación de desempeño e incentivos en Labor? | No por defecto: es decisión de cada empresa y tiene implicaciones laborales | [procesos/labor.md](procesos/labor.md#pendiente-con-honestidad) |
| D18 | ¿Recetas de hospedaje con proveedores concretos en el README? | Sí, con límites reales y fecha de consulta, sin recomendar uno (la decisión es de quien opera) | README, [ADR 0006](adr/0006-hospedaje.md) |

## 7. Pendientes técnicos que vale la pena conocer

No son decisiones abiertas sino trabajo identificado; cada documento de
proceso tiene su sección "Pendiente" con el detalle. Los de mayor impacto:

- Trazabilidad de lote hacia adelante en una consulta (retiro en horas).
- Lectura del peso (AI 310n) del GS1-128; lote, caducidad, serie, cantidad y SSCC ya se leen.
- Pieza de varias cajas (muebles, electrodomésticos).
- Conteo de saldos con LPN, serie o estados distintos de disponible.
- Reabasto urgente y conteo disparados solos desde `pick.confirm`.
- Saldo en peso para artículos de peso variable.
- Registro continuo de temperatura de cámaras.
- Pruebas e2e corridas en un teléfono real con la tienda de 4,000 artículos.
