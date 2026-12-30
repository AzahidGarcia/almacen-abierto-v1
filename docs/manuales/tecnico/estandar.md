# Manual técnico · almacen-abierto (estándar)

## En una pantalla

- **Qué es:** cómo está armado almacen-abierto por dentro y cómo agregar cosas sin romperlo: bus de comandos, transacciones, auditoría, datos, configuración multinivel, reglas, integraciones, app web, pruebas, CI y recetas.
- **En dos líneas:** toda escritura es un comando registrado que corre `apps/server/src/core/bus.ts` en una transacción (permisos, idempotencia, aprobaciones, auditoría encadenada, outbox); el inventario solo cambia con `applyMovement()` y nada se borra.
- **Para programar con prisa:** [AGENTS.md](../../../AGENTS.md) (reglas y a qué archivo ir) y el README de cada paquete; aquí está el porqué y el detalle. Usa la ruta rápida de abajo.

Para quien instala, mantiene o adapta almacen-abierto. Explica cómo está
armado por dentro, por qué, y cómo agregar cosas sin romper lo que ya
funciona. Todo lo que aquí se cita existe en el código de este repositorio; si
algo cambia, el archivo que se nombra manda.

Este es el manual estándar. Hay tres manuales técnicos de nicho que muestran
cómo se adapta el código y la configuración a un almacén concreto:
[farmacia](farmacia.md), [cadena fría](frio.md) y [moda y e-commerce](moda.md).
Los manuales de usuario y de administración están en
[docs/manuales/usuario](../usuario/estandar.md) y [docs/manuales/administracion](../administracion/estandar.md);
el índice completo de la documentación está en [docs/README.md](../../README.md).

## Ruta rápida: ¿por dónde empiezo?

| Quiero… | Lee |
|---|---|
| Entender el sistema en diez minutos | [1. Arquitectura](#1-arquitectura-en-una-página) y [3. Bus de comandos](#3-el-bus-de-comandos) |
| Instalarlo y operarlo en producción | [README, instalar](../../../README.md#instalar-sin-programar-docker-compose) y [OPERACION.md](../../OPERACION.md) |
| Agregar un comando, una pantalla o una regla | [17. Recetas](#17-recetas-cómo-agregar-cosas) |
| Agregar un flujo RF de fábrica | [17.2 Un flujo RF](#172-un-flujo-rf) (`BASE_FLOWS` en `apps/server/src/modules/ui.ts`) |
| Correr las pruebas | [14. Pruebas](#14-pruebas) y [apps/server/README.md](../../../apps/server/README.md#pruebas) |
| Entender el modo terminal (pistolas VT100/VT220 por SSH) | [13.10 Modo terminal](#1310-modo-terminal-pistolas-vt100vt220-sin-navegador) y [apps/terminal](../../../apps/terminal/README.md) |
| Ajustar una regla sin programar | [7. Configuración multinivel](#7-configuración-multinivel) y [8. Reglas propias](#8-motor-de-reglas-propias) |
| Saber cómo se evita que algo pesado o alto quede arriba (normas de seguridad por ubicación) | [6.5 Normas de seguridad por ubicación](#65-normas-de-seguridad-por-ubicación) |
| Cambiar flujos de la pistola o encadenar comandos desde pantalla | [13.8 Diseñador de flujos](#138-diseñador-de-flujos-formato-validación-y-versiones) |
| Conectar un ERP o un socio EDI | [11. Integraciones](#11-integraciones) y [docs/integraciones.md](../../integraciones.md) |
| Conectar escáneres, impresoras, básculas, RFID, sorters, voz, luces o robots | [11.1 Equipos externos](#111-equipos-externos-escáneres-impresoras-básculas-rfid-bandas-voz-luces-y-robots) |
| Conectar impresoras, escáneres, básculas, RFID o MQTT (gateway y SDK) | [Manual de equipos](../equipos/README.md) |
| Ver qué falló, seguir un código de rastreo, logs y métricas | [16.2 Observabilidad](#162-observabilidad) |
| Saber por qué algo se hizo así | [docs/DECISIONES.md](../../DECISIONES.md) y [docs/adr](../../adr/) |
| Pedirle cambios a una IA | [19. Adaptarlo con IA](#19-adaptarlo-con-ayuda-de-una-ia) y [AGENTS.md](../../../AGENTS.md) |

---

## 1. Arquitectura en una página

almacen-abierto es un **monolito modular** en TypeScript (Node 22) sobre
**Postgres 16**. Un solo proceso sirve la API, la app web y el trabajo en
segundo plano. Postgres es la única pieza de infraestructura obligatoria: guarda
los datos, la cola de trabajos y los eventos por publicar (outbox). La decisión
y sus consecuencias están en [ADR 0001](../../adr/0001-monolito-modular-postgres.md).

```mermaid
flowchart LR
  subgraph Clientes
    RF[Pistola RF o celular<br/>PWA con cola sin red]
    WEB[Escritorio y tableta<br/>PWA]
    ERP[ERP, tienda en línea,<br/>socio EDI]
    IA[Asistente de IA<br/>opcional]
  end
  subgraph Servidor["Proceso Node 22 (apps/server)"]
    HTTP[API Hono<br/>/api/commands, /api/queries]
    BUS[Bus de comandos<br/>core/bus.ts]
    REG[Registro<br/>core/registry.ts<br/>capas core, plugin, local]
    INV[applyMovement<br/>core/inventory.ts]
    REGLAS[Reglas propias<br/>core/custom-rules.ts]
    W[Worker<br/>worker.ts]
  end
  subgraph PG["Postgres 16 (esquema wms)"]
    T[(Tablas con RLS<br/>sin DELETE)]
    MOV[(inventory_movement<br/>inmutable)]
    AUD[(audit_log<br/>sellada en cadena)]
    OB[(outbox_event)]
    JOB[(job)]
  end
  RF --> HTTP
  WEB --> HTTP
  ERP -->|bandeja con sobre y firma| HTTP
  IA -->|propone, no escribe| HTTP
  HTTP --> BUS --> REG --> INV
  REG --> REGLAS
  INV --> MOV
  BUS --> T
  BUS --> AUD
  BUS --> OB
  W --> OB
  W --> JOB
  W -->|webhooks firmados, EDI 945/856/944/846| ERP
  W -->|sella| AUD
```

Las ideas que sostienen todo lo demás:

1. **Toda escritura es un comando** con nombre (`inventory.move`,
   `receipt.receive_line`), registrado en un solo lugar y llamado por ese
   nombre desde la pantalla, la API, la migración, las integraciones y la IA.
2. **Un comando es una transacción.** El cambio, sus movimientos de
   inventario, su auditoría y sus eventos quedan juntos o no queda nada.
3. **El inventario es un libro.** El saldo nunca se edita: cambia con
   movimientos inmutables. Una corrección es otro movimiento ligado al original.
4. **Nada se borra.** El rol de la app no tiene `DELETE` ni `TRUNCATE` y cada
   tabla tiene disparadores que lo rechazan. Se archiva o se revierte.
5. **Lo que una empresa quiere ajustar es un ajuste**, no un valor fijo: se
   configura del nivel más general (organización) al más específico (artículo
   en ese almacén).
6. **Personalizar no rompe flujos.** Las capas `plugin` y `local` agregan
   validaciones o reemplazan handlers, pero no pueden apagar permisos, alcance,
   aprobación, idempotencia, auditoría ni las reglas de la base.

## 2. El monorepo

pnpm 10 con tres paquetes y documentación:

```
almacen-abierto/
├─ apps/server/                 API, bus, worker y CLI (Hono + postgres.js + zod 4)
│  ├─ src/core/                 bus, registro, permisos, configuración, inventario, auditoría, reglas
│  │   ├─ bus.ts                la única puerta para escribir
│  │   ├─ registry.ts           comandos, consultas y capas
│  │   ├─ inventory.ts          applyMovement: movimiento inmutable + saldo
│  │   ├─ location-rules.ts     reglas físicas de ubicación (temperatura, peligrosos, capacidad…)
│  │   ├─ putaway.ts            sugeridor de acomodo (+ putaway-rules.ts)
│  │   ├─ config.ts             configuración multinivel
│  │   ├─ custom-rules*.ts      motor de reglas propias, su lenguaje y plantillas
│  │   ├─ custom-fields.ts      campos personalizados por entidad
│  │   ├─ lpn.ts, pallet.ts     LPN anidados, SSCC, armado de tarimas
│  │   ├─ owner-scope.ts        alcance por dueño (3PL, plaza comercial)
│  │   └─ audit.ts              sellado y verificación de la cadena
│  ├─ src/modules/              un archivo por proceso: inbound, outbound, counts, loads, yard…
│  ├─ src/local/                personalizaciones de quien instala (capa local)
│  ├─ src/integrations/         mapeo declarativo, EDI X12, XLSX
│  ├─ src/labels/               ZPL, Code 128/GS1-128, simulador de impresora
│  ├─ src/db/migrations/        SQL en orden; nunca se edita una publicada
│  ├─ src/demo/                 demo de 5 almacenes, simulador, nichos y escalas
│  ├─ src/cli/                  create-org, check, bench, seed:*, docs
│  └─ test/                     vitest contra Postgres real
├─ apps/web/                    PWA (React 19 + Vite 6 + vite-plugin-pwa)
│  ├─ src/pages/                una página por pantalla
│  ├─ src/rf/                   motor de pantallas RF (RfRunner, ScanField)
│  ├─ src/lib/                  api, cola sin red, escáner, temas, i18n
│  └─ src/components/ui.tsx     PageHead, DataTable, Notice, Kpi…
├─ apps/e2e/                    Playwright: 5 combinaciones de navegador y pantalla + capturas
├─ apps/gateway/                gateway de equipos (adaptadores, cola en disco, --check, simuladores); ver docs/manuales/equipos
├─ apps/device-sdk/             SDK para conectar un equipo propio y servidor falso de pruebas (/testing)
├─ apps/terminal/               modo terminal: los flujos RF por SSH (telnet opcional) para pistolas VT100/VT220 (13.10)
├─ apps/desktop/                app de escritorio opcional (Tauri 2) que envuelve la PWA; no es paquete de pnpm
├─ native/                      prototipo medido de "mover" en Rust y en una función SQL (no lo usa el servidor)
├─ docker/, Dockerfile, docker-compose.yml
├─ scripts/                     probar-instalacion.sh, restaurar-respaldo.sh
└─ docs/                        manuales, procesos, ADR, MAPA.md y openapi.json generados
```

Comandos de raíz (`package.json`): `pnpm dev`, `build`, `typecheck`, `test`,
`lint`, `db:migrate`, `db:seed`, `simulate`, `org:create`, `docs:generate`,
`docs:check`, `bench`, `seed:escala`, `seed:productos`, `seed:nicho`.

Dependencias de servidor en producción: `hono`, `@hono/node-server`,
`postgres`, `zod`, `csv-parse`, `csv-stringify`, `fflate` y
`@anthropic-ai/sdk` (solo se usa si se enciende la IA con ese proveedor). Las
versiones son exactas y el lockfile se instala con `--frozen-lockfile`.

## 3. El bus de comandos

### 3.1 Qué hace con cada comando

```mermaid
flowchart TD
  A(["CommandBus.execute"]) --> B["Abre transacción y fija wms.org_id"]
  B --> C{"¿Entrada válida con zod?"}
  C -->|no| X1["400 con el campo que falla"]
  C -->|sí| D{"¿Usuario activo y con permiso?"}
  D -->|no| X2["403"]
  D -->|sí| E{"¿Llave de idempotencia ya usada?"}
  E -->|mismo comando| R1(["done con replayed: true"])
  E -->|otro comando| X3["409 conflicto"]
  E -->|nueva| F{"¿Dentro del alcance?"}
  F -->|no| X2
  F -->|sí| G{"¿Destructivo y pasa el<br/>límite de la ventana?"}
  G -->|sí| X4["Congela al usuario aparte<br/>y alerta de seguridad"]
  G -->|no| H{"¿needsApproval da razón?"}
  H -->|sí| P(["pending_approval: 202"])
  H -->|no| I["Handler con sus capas,<br/>applyMovement y reglas propias"]
  I --> J{"¿Falló?"}
  J -->|sí| X5["Rollback y command_failure<br/>en transacción aparte"]
  J -->|no| K["task.assign y avisos de reglas"]
  K --> L{"¿dryRun?"}
  L -->|sí| DR(["Rollback: dry_run"])
  L -->|no| OK(["Commit: done"])
```

`CommandBus.execute(actor, nombre, entrada, opciones)` en `core/bus.ts`, en
este orden:

1. **Abre una transacción** y fija `wms.org_id` para las reglas RLS.
2. **Valida la entrada** con el esquema zod del comando. Los mensajes salen en
   español (`z.config(z.locales.es())`) y dicen qué campo falla.
3. **Revisa a quien ejecuta**: que su usuario no esté archivado ni congelado y
   que tenga el permiso (`permission`, por defecto el nombre del comando).
4. **Registra la llave de idempotencia** en `wms.command_log`. Si ya existía
   para ese comando, devuelve el resultado original sin volver a ejecutar
   (`replayed: true`); si existía para otro comando, responde conflicto.
5. Si el comando declara **`scope`**, revisa que el almacén o dueño que toca
   estén en el alcance del usuario.
6. Si es **destructivo**, cuenta las acciones destructivas recientes del
   usuario; arriba de `SECURITY_DESTRUCTIVE_MAX` en
   `SECURITY_DESTRUCTIVE_WINDOW_MINUTES`, congela al usuario (o revoca la llave
   de API) en una transacción aparte y avisa con una alerta de seguridad.
7. Si el comando tiene **`needsApproval`** y devuelve una razón, crea
   `wms.approval_request` y se detiene con `pending_approval`.
8. **Corre el handler con sus capas** (`Registry.runLayers`).
9. Aplica las **reglas de asignación de tareas** (`task.assign`) a las tareas
   que creó el comando y junta los avisos de reglas en `ruleWarnings`.
10. **Cierra la bitácora** y confirma. Si algo falla, se deshace todo y la falla
    queda en `wms.command_failure` (fuera de la transacción, para no perderla).

Respuestas posibles:

| `status` | Cuándo | HTTP |
|---|---|---|
| `done` | Se ejecutó (o se repitió con la misma llave: `replayed: true`) | 200 |
| `dry_run` | Ensayo: se ejecutó completo y se deshizo al final | 200 |
| `pending_approval` | Necesita que otra persona lo apruebe | 202 |

### 3.2 Cómo se declara un comando

`core/registry.ts`, interfaz `CommandDefinition`:

| Campo | Para qué |
|---|---|
| `name` | `modulo.accion`. Es el permiso por defecto y la ruta `POST /api/commands/<name>` |
| `description` | Lenguaje claro. Sale en la API, el formulario de Comandos, MAPA.md y el catálogo de la IA |
| `input` | Esquema zod. Alimenta la validación, el JSON Schema, el formulario generado y las plantillas de migración |
| `permission` | Si el permiso no se llama como el comando (por ejemplo `rule.create_from_template` usa `rule.create`) |
| `scope(input, ctx)` | Devuelve `{ warehouseId, ownerId }` que toca; el bus revisa el alcance del usuario |
| `needsApproval(input, ctx)` | Devuelve `{ reason, impact, warehouseId }` o `null` |
| `destructive` | Cuenta para el congelamiento por ráfaga; aprobarlo exige haber entrado con MFA |
| `importable` | `{ entity, order, label }`: aparece en Migración con plantilla Excel/CSV y su orden de carga |
| `handler(ctx, input)` | El trabajo, con `ctx.tx`, `ctx.audit`, `ctx.emit`, `ctx.call` |

El contexto (`core/types.ts`, `CommandContext`) trae `tx` (la transacción),
`actor`, `orgId`, `commandLogId`, `dryRun`, `approvalId`, `importBatchId`,
`sourceMessageId`, `ruleData` (datos que pidió una regla propia) y tres
funciones:

- `ctx.audit(acción, entidad, id, antes, después)`: fila de auditoría.
- `ctx.emit(tipo, datos)`: evento a la outbox, en la misma transacción.
- `ctx.call(nombre, entrada)`: otro comando dentro de la misma transacción,
  con su propia validación de esquema, permiso y alcance.

Ejemplo real, `printer.register` en `modules/outbound.ts`:

```ts
r.command({
  name: 'printer.register',
  description: 'Registra una impresora de etiquetas en red (ZPL, puerto 9100).',
  input: z.object({ warehouseCode: code, code, name: z.string().min(1),
                    host: z.string().regex(/^[A-Za-z0-9.-]+$/),
                    port: z.number().int().min(1).max(65535).default(9100) }),
  async scope(i, ctx) {
    return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
  },
  async handler(ctx, i) {
    const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
    const [p] = await ctx.tx<{ id: string }[]>`INSERT INTO wms.printer (org_id, warehouse_id, code, name, host, port)
      VALUES (${ctx.orgId}, ${w.id}, ${i.code}, ${i.name}, ${i.host}, ${i.port}) RETURNING id`;
    await ctx.audit('printer.register', 'printer', p!.id, null, i);
    return { id: p!.id };
  },
});
```

Las consultas (`r.query`) son lo mismo para leer: esquema, permiso y handler
con `ctx.db`. Corren en `core/queries.ts`, que fija organización y, si el
usuario está limitado a ciertos dueños, también `wms.owner_ids` (ver 6.2).

Hoy hay **270 comandos y 130 consultas** (26 pueden pedir aprobación, 16 son
destructivos y 23 se cargan por archivo). La lista completa, con permiso y
capas, está en [docs/MAPA.md](../../MAPA.md), que se genera del registro.

### 3.3 Capas: core, plugin y local

```mermaid
flowchart LR
  A(["Comando"]) --> B["Esquema, permiso, alcance,<br/>idempotencia, aprobación"]
  B --> C["Capas antes: plugin, local"]
  C --> D{"¿Alguna capa reemplaza<br/>el handler?"}
  D -->|sí| E["Handler de la capa"]
  D -->|no| F["Handler core"]
  E --> G["Capas después"]
  F --> G
  G --> H(["Reglas de la base y de inventario<br/>se aplican igual"])
```

Un comando del núcleo se puede extender sin tocar su archivo:

```ts
r.extend('inventory.adjust', {
  layer: 'local',
  async before(ctx, input) { /* validar o completar */ },
  async after(ctx, input, result) { /* reaccionar; puede devolver un resultado ampliado */ },
  async replace(ctx, input, original) { /* sustituir el handler; puede llamar a original */ },
});
```

- Orden: los `before` de menor a mayor capa (`core` → `plugin` → `local`), el
  `replace` de la capa más alta (o el handler original), y los `after`.
- `command_log.layer` guarda la capa efectiva, así que en la bitácora se ve
  cuándo corrió una personalización.
- Ninguna capa salta lo que hace el bus antes del handler (esquema, permiso,
  alcance, idempotencia, aprobación) ni lo que hace la base (RLS, sin borrado,
  saldos no negativos). Tampoco `applyMovement`: si un `replace` mueve
  inventario, pasa por las mismas reglas.
- Las personalizaciones de quien instala van en `src/local/index.ts`
  (`loadLocalModules()`); así se actualiza el núcleo sin conflictos.

El motor de reglas propias usa este mismo mecanismo: `modules/rules.ts`
engancha las validaciones `*.validate` como extensiones de los comandos de
cada proceso (lista en `PROCESS_COMMANDS` de `core/custom-rules-schema.ts`).

## 4. Transacciones, idempotencia, ensayo y aprobaciones

### 4.1 Una transacción por comando

`sql.begin` envuelve todo. Las funciones que escriben reciben `ctx.tx`; nunca
abren otra conexión. Por eso un recibo que falla en la tercera línea no deja
las dos primeras a medias, y un evento nunca sale para algo que no se guardó.

Dos excepciones, ambas a propósito: la falla del comando
(`command_failure`) y el congelamiento por ráfaga se escriben en una
transacción aparte, para que queden aunque la principal se deshaga.

### 4.2 Idempotencia

```mermaid
flowchart LR
  A(["Pistola, integración o migración<br/>reenvía con la misma llave"]) --> B{"command_log tiene<br/>org e idempotency_key"}
  B -->|no| C["Ejecuta y guarda el resultado"]
  B -->|sí, mismo comando| D(["Devuelve el resultado original"])
  B -->|sí, otro comando| E(["409"])
```

Cada comando lleva una llave (`Idempotency-Key` en la cabecera o
`idempotencyKey` en el cuerpo; si no se manda, el bus genera una). La tabla
`command_log` tiene `UNIQUE (org_id, idempotency_key)`. Esto es lo que permite:

- que la terminal RF reintente sin duplicar cuando se pierde la respuesta (la
  cola sin red guarda la misma llave, ver 13.3);
- que una integración reenvíe un mensaje sin crear dos pedidos;
- que la migración aplique un lote dos veces sin duplicar filas.

### 4.3 Ensayo (`dryRun`)

```mermaid
flowchart LR
  A(["dryRun: true"]) --> B["Ejecuta todo: validaciones,<br/>reglas, movimientos"]
  B --> C["Lanza DryRunRollback"]
  C --> D(["Responde dry_run;<br/>no queda nada escrito"])
```

`dryRun: true` ejecuta todo (validaciones, reglas, movimientos) y lanza
`DryRunRollback` al final para deshacer. Lo usan la vista previa de olas, la
validación de la migración fila por fila, el asistente de IA al proponer y
`rule.simulate`. Una llave de ensayo nunca choca con una real (`dry:<uuid>`).

### 4.4 Aprobaciones de otra persona

```mermaid
flowchart TD
  A(["Comando"]) --> B{"¿needsApproval da razón o una<br/>regla propia pide aprobación?"}
  B -->|ninguno| Z(["Se ejecuta"])
  B -->|needsApproval| C1["approval_request y se detiene:<br/>pending_approval"]
  B -->|regla propia| C2["Rollback del intento y solicitud<br/>en otra transacción"]
  C1 --> D["approval.decide"]
  C2 --> D
  D --> E{"¿Quien decide es quien pidió?"}
  E -->|sí| X1["Rechazado: cuatro ojos"]
  E -->|no| F{"¿Destructivo sin MFA<br/>en la sesión?"}
  F -->|sí| X2["Rechazado"]
  F -->|no| G{"¿Aprueba?"}
  G -->|no| H(["Rechazada con motivo"])
  G -->|sí| I["Ejecuta con approvalId:<br/>las demás validaciones corren otra vez"]
  I --> J{"¿El estado cambió y ya no pasa?"}
  J -->|sí| X3(["Falla con el motivo actual"])
  J -->|no| Z
```

Un comando pide aprobación cuando su `needsApproval` devuelve una razón: por
ejemplo, ajustes arriba de `inventory.adjust_approval_threshold_units`,
diferencias de conteo grandes, reversión de un lote de migración o activar una
regla propia que bloquea. También una **regla propia** puede pedirla
(`require_approval`): el bus deshace la transacción y registra la solicitud en
una nueva.

- La solicitud guarda el comando, la entrada, la razón y el impacto.
- `approval.decide` aprueba o rechaza. **Quien pidió no puede aprobar** (cuatro
  ojos) y aprobar algo destructivo exige que el aprobador haya entrado con MFA.
- Al aprobar, el comando se ejecuta en ese momento con `approvalId`, de modo
  que su `needsApproval` no vuelve a detenerlo, pero todas las demás
  validaciones corren otra vez contra el estado de ese momento.

## 5. Auditoría encadenada

```mermaid
flowchart LR
  A(["Comando confirmado"]) --> B["Filas en audit_log y command_log"]
  B --> C["Worker cada 3 s: sealAudit"]
  C --> D["hash = sha256 de hash anterior<br/>más la fila en JSON ordenado"]
  D --> E["audit_chain_head"]
  E --> F["verifyAudit desde pantalla,<br/>API o pnpm check"]
  F --> G{"¿Cadena íntegra?"}
  G -->|sí| H(["OK"])
  G -->|fila alterada, hueco<br/>o filas faltantes| I(["Dice dónde se rompió"])
```

Cada comando deja filas en `wms.audit_log` (quién, qué, antes y después) y su
renglón en `command_log`. El worker sella la auditoría cada pocos segundos
(`sealAudit` en `core/audit.ts`): `hash = sha256(hash anterior + contenido de
la fila en JSON con llaves ordenadas)`. `audit_chain_head` guarda el último
número y hash.

`verifyAudit` recorre la cadena y detecta una fila alterada, un hueco en la
secuencia o filas faltantes al final. Se corre:

- desde la pantalla Auditoría o con `POST /api/audit/verify` (permiso `audit.verify`);
- con `pnpm --filter @almacen/server check` (o `node dist/cli/check.js` en la
  imagen), que además revisa que los saldos cuadren con los movimientos y que
  el usuario de la app no pueda borrar.

En la base, `audit_log` solo acepta su sello una vez; `inventory_movement` y
`command_failure` rechazan `UPDATE`.

## 6. Datos: aislamiento, sin borrados, movimientos y saldo

### 6.1 Un esquema, aislamiento por organización (RLS)

```mermaid
flowchart LR
  A(["Petición con sesión"]) --> B["Bus fija wms.org_id<br/>en la transacción"]
  B --> C["Políticas RLS org_isolation"]
  C --> D(["Solo filas de esa organización"])
  C -.->|la consulta olvidó filtrar| D
  C -.->|proceso interno sin organización:<br/>arranque o worker| E(["Ve todas"])
```

Todas las tablas viven en el esquema `wms` y tienen `org_id`. La migración
`007_rls.sql` activa Row Level Security en todas y crea `org_isolation`: solo
se ven y escriben filas de `wms.current_org()`, que el bus y las consultas fijan
en cada transacción con `set_config('wms.org_id', …, true)`. Aunque una
consulta del código olvidara filtrar, la base no devuelve filas de otra
organización. Procesos internos sin organización (arranque, worker) ven todo.
El porqué de un esquema único frente a una base por cliente está en
[ADR 0008](../../adr/0008-esquema-unico-con-rls.md).

Toda tabla nueva copia el patrón de `011_import_column_maps.sql`:

```sql
ALTER TABLE wms.mi_tabla ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.mi_tabla
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());
```

### 6.2 Aislamiento por dueño (3PL y plaza comercial)

`090_owner_rls.sql` agrega políticas **RESTRICTIVE solo de lectura** sobre las
tablas con `owner_id` (artículos, saldos, movimientos, ASN, recepciones,
pedidos, cobro…). Cuando un usuario está limitado a ciertos dueños,
`core/queries.ts` fija `wms.owner_ids` y la base filtra. Los comandos no usan
esa política porque necesitan ver lo físico de otros dueños para validar
capacidad y mezcla en una ubicación compartida; a ellos los cuida
`core/owner-scope.ts` desde `applyMovement` (nadie mueve inventario de un dueño
fuera de su alcance, y el local de un inquilino no recibe inventario de otro).

### 6.3 Nada se borra

```mermaid
flowchart LR
  A(["DELETE o TRUNCATE"]) --> B{"¿Quién lo intenta?"}
  B -->|rol de la app wms_app| C(["42501: no tiene el privilegio"])
  B -->|dueño del esquema| D["Disparadores de protect_table"]
  D --> E(["Se rechaza"])
  F(["Quitar algo"]) --> G["Archivar o revertir con<br/>un movimiento inverso"]
```

- Dos roles de base: el dueño del esquema (solo migra, `MIGRATION_DATABASE_URL`)
  y `wms_app` (la app, `DATABASE_URL`). `db/migrate.ts` le da a `wms_app`
  `SELECT, INSERT, UPDATE` y le **revoca** `DELETE, TRUNCATE` en cada arranque.
- `SELECT wms.protect_table('wms.x'::regclass)` pone los disparadores que
  rechazan `DELETE` y `TRUNCATE` incluso al dueño (habría que quitarlos a
  propósito).
- `wms.forbid_update()` como disparador `BEFORE UPDATE` vuelve inmutable una
  tabla (movimientos, versiones de reglas, mapeos de columnas).
- En el código no hay `DELETE` ni `TRUNCATE`: se archiva (`archived_at`), se
  cancela con estado o se revierte con un movimiento.

`GET /api/doctor` y `check.js` avisan si la app se conecta con un usuario que
puede borrar o como superusuario.

### 6.4 Movimientos inmutables y saldo

```mermaid
flowchart TD
  A(["applyMovement"]) --> B{"¿Cantidad y controles bien?<br/>lote, serie, mismo almacén"}
  B -->|no| X1["Error claro"]
  B -->|sí| C{"¿Dueño en alcance y<br/>ubicaciones sin bloqueo?"}
  C -->|no| X1
  C -->|sí| D["Origen: FOR UPDATE y descuenta"]
  D --> E{"¿Alcanza lo libre?"}
  E -->|no| X2["Conflicto con el disponible exacto"]
  E -->|sí| F["Destino: reglas físicas,<br/>reglas propias y LPN"]
  F --> G{"¿Pasa?"}
  G -->|no| X3["Bloqueo, aprobación o<br/>dato que falta"]
  G -->|sí| H["Suma en destino; serie única"]
  H --> I(["Movimiento inmutable y<br/>evento inventory.moved"])
```

`applyMovement(ctx, mv)` en `core/inventory.ts` es la única forma de cambiar
`wms.inventory_balance`. Recibe tipo (`receive`, `putaway`, `move`, `pick`,
`ship`, `adjust`, `correct`, `count`, `status`, `return`, `replenish`,
`kit_consume`, `kit_produce`, `dispose`, `rtv`…), categoría (`operational`,
`shrinkage`, `damage`, `found`, `human_error`, `count_variance`, `import`),
artículo, dueño, lote, serie, origen y destino (ubicación, LPN, estado) y
cantidad. En orden:

1. Cantidad mayor a cero; origen o destino.
2. Control por artículo: lote obligatorio si se controla por lote, serie de
   una pieza si se controla por serie, el lote debe ser del artículo.
3. Origen y destino en el mismo almacén (si no, es un traspaso).
4. Alcance por dueño y que la ubicación destino acepte a ese dueño.
5. Bloqueos de ubicación (entrada, salida, congelada por inventario físico).
6. Peso variable dentro de tolerancia; vida útil mínima al recibir.
7. Origen: bloquea la fila de saldo (`FOR UPDATE`) y descuenta; si no alcanza
   lo libre (`qty - allocated_qty`), conflicto con el disponible exacto.
8. Destino: reglas físicas de `core/location-rules.ts` (temperatura,
   peligrosos y segregación, controlados, mezcla de artículos y lotes,
   capacidad por unidades, volumen y peso, carga del rack), las **normas de
   seguridad** de `core/location-safety.ts` (sección 6.5), luego **reglas
   propias** (`location.validate`) y, si entra a un LPN, `core/lpn.ts`. Si una
   regla rechaza, `settleDestinationViolation` (`core/safety-exceptions.ts`)
   decide: usa una excepción autorizada o lanza el error con la ubicación
   sugerida.
9. Suma en destino (`ON CONFLICT … DO UPDATE`) y revisa que una serie exista
   una sola vez en el almacén.
10. Inserta el movimiento inmutable (con el comando, lote de migración y
    mensaje de origen que lo causaron) y emite `inventory.moved`.

El saldo se explica sumando movimientos; `check.js` lo comprueba con un
`FULL JOIN` entre lo que dice el libro y lo que dice el saldo. Las reservas de
pedidos (`allocated_qty`) usan `reserve()`/`release()` con un `UPDATE`
condicional, así dos surtidores nunca toman la misma pieza.

Una corrección de error humano es `movement.correct`: un movimiento inverso
ligado al original (`corrects_movement_id`) con categoría `human_error`. Así un
error de captura no termina como faltante en los indicadores.

### 6.5 Normas de seguridad por ubicación

Responden "¿qué evita que algo pesado o alto quede donde no debe?". Viven en
tres archivos y una migración:

| Pieza | Qué hace |
|---|---|
| `core/location-safety.ts` | Ajustes, funciones puras (`levelNumber`, `handlingUnit`, `fitsInSpace`, `weightTier`, `bayLimitKg`, `baseHeightCm`) y `safetyViolation`, que devuelve la primera norma rota: primero los límites físicos, luego las de política. |
| `core/location-rules.ts` | `destinationViolation` llama `safetyViolation` después de la capacidad y la carga del rack, solo en roles de almacenaje. `rackLoadViolation` usa la placa por nivel (`level_loads_kg`) y el menor entre bahía y marco. Opciones nuevas: `skipRules`, `movementType`, `onWarning`, `inTransit`. |
| `core/safety-exceptions.ts` | `settleDestinationViolation`: busca una excepción vigente (`FOR UPDATE`), salta esa norma y vuelve a revisar todo; si pasa, cuenta el uso y lo audita (`safety_exception.used`). Si no, arma el mensaje con `suggestPutaway` sin esa ubicación y si admite excepción. |
| `modules/location-safety.ts` | `rack.set_load_data`, `safety_exception.grant`, `safety_exception.revoke`, `view.safety_exceptions`, `view.location_safety`. |
| Migración 280 | Placa del rack (`level_loads_kg`, `frame_load_kg`, `manufacturer`, `plate_reference`), tabla `wms.location_safety_exception` (RLS, sin borrado, usos y vencimiento), índice `task_open_to_location` y camino rápido de mover actualizado. |

```mermaid
flowchart TD
  A(["applyMovement: destino"]) --> B["destinationViolation<br/>capacidad y carga del rack"]
  B --> C["safetyViolation<br/>que quepa, equipo, pesados, estiba, datos"]
  C --> D{"¿Rechazo?"}
  D -->|no| E["Reglas propias y LPN"]
  D -->|sí| F["settleDestinationViolation"]
  F --> G{"¿Norma de política con<br/>excepción vigente?"}
  G -->|sí| H["skipRules y se revisa otra vez;<br/>uso contado y auditado"]
  H --> D
  G -->|no| I["conflict 409 con rule, overridable,<br/>physicalLimit y alternative"]
```

Reglas que se respetan:

- **Límites físicos sin excepción**: `capacity_*`, `rack_level_load`,
  `rack_bay_load`, `fit_dimensions` y `unit_weight_height` (lista
  `PHYSICAL_RULES`). La tabla de excepciones tiene un `CHECK` con solo las
  cuatro normas de política (`OVERRIDABLE_RULES`), así que ni un SQL a mano
  puede autorizar un límite físico.
- **El acomodo nunca usa excepciones** y cuenta lo que va en camino
  (`inTransit`: tareas `putaway`, `replenish` y `move` abiertas hacia la
  ubicación, también en la carga del rack). Así no sugiere dos veces el mismo
  hueco de peso.
- **Conteos y correcciones** (`count`, `correct`, `void`) registran lo que ya
  está ahí: las normas nuevas solo avisan.
- **Avisos**: los datos faltantes en modo `warn` y el uso de una excepción
  salen en `ruleWarnings` de la respuesta (`pushWarning` de
  `core/custom-rules.ts`). El sugeridor no pasa `onWarning`, así no llena la
  respuesta de avisos de candidatas.
- **El error** es `conflict` con `details = { rule, locationId, overridable,
  physicalLimit, alternative }`; la pistola y la API pueden mostrar la
  alternativa sin leer el texto.
- **Camino rápido de mover** (sección 15.2): la migración 280 manda al camino
  normal toda ubicación con alguna medida, de un rack (con o sin placa) o en
  una organización que configuró cualquiera de `SAFETY_SETTING_KEYS`. Por eso
  esos ajustes deben venir de fábrica en "no revisa" (o solo avisar donde el
  camino rápido ya se va al normal); `normas-seguridad.test.ts` lo comprueba.
  Si agregas un ajuste que pueda rechazar en cualquier ubicación, agrégalo a
  `SAFETY_SETTING_KEYS` y a `wms.mover_rapido_hechos` en una migración nueva.

- **Costo**: `destinationViolation` solo corre las normas si la ubicación
  tiene algún dato físico (medidas, rack, altura, peso máximo) o si la
  organización configuró alguna norma (`orgHasSafetySettings`, una consulta
  que viaja junto con las demás de la misma ida y vuelta). Medido con
  `pnpm bench -- --rf` (`BENCH_SCALE=0.1`, misma máquina, antes y después
  seguidos): acomodar, reabastecer y mover tarima suben una consulta y quedan
  con las mismas idas y vueltas (14, 14 y 17); recibir sube dos consultas
  (39 → 41) con las mismas 25 idas y vueltas. Las latencias quedaron dentro
  del ruido de la máquina, que estaba compartida.
- **Costo con las normas encendidas** (como en la demo, `pnpm db:seed`):
  basta con configurar una norma para que mover deje el camino rápido. Medido
  igual (`BENCH_SCALE=0.1`, máquina compartida), con los tres ajustes de la
  demo puestos a mano en la organización del bench: `inventory.move` pasa de
  10 consultas y 6 idas y vueltas a 31 y 16, y con 50 a la vez de p50 37 a 49
  ms (dos corridas sin normas) a 89 ms, p95 de 55 a 62 a 120 ms; en vacío
  sigue en 3 a 5 ms. Acomodar, reabastecer y mover tarima suben 3 consultas y
  3 idas y vueltas (mover tarima, de p50 92 a 98 a 112 ms con 50 a la vez).
  Todo dentro del presupuesto salvo mover tarima, que ya rozaba los 100 ms. El
  bench del CI no siembra la demo, así que sus números no cambian.

Para agregar una norma: escríbela en `safetyViolation` con un código de regla
propio, ponla en `PHYSICAL_RULES` u `OVERRIDABLE_RULES` (si es de política,
agrégala también al `CHECK` de la tabla en una migración nueva), declara la
regla en `REGLAS_MOVER`, actualiza la huella en `FUNCIONES_VIGILADAS` y agrega
su prueba en `test/normas-seguridad.test.ts` y un paso en
`test/mover-paridad.test.ts`. Guía de uso para administración: manual de
administración estándar, sección 2.11.

## 7. Configuración multinivel

```mermaid
flowchart LR
  A(["resolveSetting key, contexto"]) --> B["Recorre del nivel más<br/>específico al más general"]
  B --> C{"¿Ese nivel tiene valor<br/>y el ajuste lo admite?"}
  C -->|no| B
  C -->|sí| D(["value y source:<br/>de qué nivel salió"])
  B -.->|ninguno| E(["Valor por defecto"])
```

`core/config.ts`. Cada ajuste se declara con `defineSetting` y se resuelve con
`resolveSetting(db, orgId, key, contexto)`. Gana el nivel **más específico**
que tenga valor:

```
artículo en ese almacén → artículo → clase del artículo (y sus clases padre)
→ familia (subfamilia → familia → departamento) → ubicación → tipo de ubicación
→ zona → dueño → almacén → organización → valor por defecto
```

El resultado trae `{ value, source: { scopeKind, scopeId } }`, para que la
pantalla diga "FEFO, heredado de la clase Lácteos". Un ajuste solo se puede
fijar en los niveles que declara en `scopes` (la familia vale donde vale la
clase, y artículo-almacén donde valen artículo y almacén). `setting.set`
valida el valor con el esquema del ajuste antes de guardarlo.

Hay 115 ajustes. Ejemplo real (`modules/inbound-core.ts`):

```ts
export const TEMPERATURE_ACTION = defineSetting({
  key: 'inbound.temperature_out_of_range_action',
  label: 'Qué hacer con temperatura fuera de rango',
  description: 'reject = no se recibe (se rechaza en andén); quarantine = entra retenido para que calidad dictamine.',
  default: 'reject' as 'reject' | 'quarantine',
  schema: z.enum(['reject', 'quarantine']),
  scopes: ['org', 'warehouse', 'item_class', 'item'],
});
```

Con eso, el frigorífico de la demo rechaza lácteos tibios y retiene
congelados tibios sin una línea de código distinta: solo dos `setting.set` a
nivel de clase (ver [manual de cadena fría](frio.md)).

## 8. Motor de reglas propias

Para lo que un almacén necesita y no es un ajuste ("nada de químicos sobre
alimentos", "el cliente X pide 60 días de vida", "los controlados los surte el
responsable sanitario"). Código en `core/custom-rules.ts`,
`core/custom-rules-schema.ts` (lenguaje) y `core/custom-rule-templates.ts`
(plantillas); comandos en `modules/rules.ts`; pantalla **Reglas propias**. El
paso a paso para usuarios está en el manual de administración; aquí, cómo
funciona.

### 8.1 Puntos de enganche

| Punto | Dónde corre | Acciones que acepta |
|---|---|---|
| `location.validate` | `applyMovement`, en el destino de cada movimiento | `block`, `require_approval`, `warn`, `require_field`, `allow` |
| `putaway.suggest` | sugeridor de acomodo (`core/putaway.ts`) | `prefer_locations`, `exclude_locations` |
| `allocation.order` | asignación de pedidos (`outbound-core.ts`) | `rotation` (FIFO, FEFO, LIFO), `min_days_left`, preferir o excluir ubicaciones |
| `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate` | extensión `before` de los comandos de cada proceso | igual que `location.validate` |
| `task.assign` | al terminar cada comando, sobre las tareas que creó | `set_priority`, `assign_role`, `assign_zone` |

### 8.2 El lenguaje

Una regla es JSON con `when` (condiciones) y `then` (acciones). Las
condiciones leen campos de un **catálogo cerrado** (`FIELDS`: artículo, lote,
ubicación destino y su contenido, niveles de arriba y abajo, pedido, tarea,
hora, persona) más prefijos dinámicos (`item.attr.*`, `location.attr.*`,
`input.*`, `data.*`). Se combinan con `all`, `any` y `not`. Ejemplo de
`test/reglas-propias.test.ts`:

```json
{
  "code": "DOBLE-ESC", "name": "Doble escaneo de cable", "hook": "adjust.validate", "onError": "block",
  "definition": {
    "when": { "field": "item.sku", "op": "eq", "value": "CABLE" },
    "then": [{ "action": "require_field", "field": "data.segundo_escaneo",
               "label": "Segundo escaneo", "mustMatch": "item.codes" }]
  }
}
```

`validateDefinition` rechaza al guardar campos que no existen, operadores que
no aplican al tipo, acciones de otro punto y reglas demasiado grandes o
profundas. No hay expresiones ni código del usuario: solo comparaciones.

### 8.3 Ciclo de vida y seguridad del motor

```mermaid
stateDiagram-v2
  [*] --> draft: rule.create
  draft --> testing: probar
  testing --> draft: corregir
  testing --> active: activar y aprobación si bloquea
  draft --> active: activar y aprobación si bloquea
  active --> paused: pausar
  paused --> active: reanudar
  active --> archived: archivar
  paused --> archived: archivar
  active --> active: rule.update o rule.revert crean versión
```

- Estados: `draft` → `testing` (solo avisa "habría bloqueado" y lo deja en la
  bitácora) → `active` → `paused` o `archived`. Cada cambio guarda una versión
  en `custom_rule_version`; `rule.revert` regresa a una anterior en un paso.
- Activar una regla que bloquea pide aprobación de otra persona si
  `rules.activation_requires_approval` está encendido (por defecto sí).
- `rule.simulate` la prueba contra un caso escrito a mano o contra los últimos
  movimientos, comandos, recepciones, pedidos o tareas, sin escribir nada.
- Prioridad explícita (1 primero; a igual prioridad, por código). `allow`
  detiene las siguientes; entre acciones gana la más severa.
- Una regla **solo agrega restricciones**: corre después de las validaciones
  del núcleo. Los conteos, las correcciones y las anulaciones
  (`UNBLOCKABLE_MOVEMENTS`) nunca se bloquean.
- Límites: 2,000 pasos por regla y `rules.eval_budget_ms` (300 ms) por punto.
  Si una regla falla, `onError` decide: `ignore` (se registra y sigue) o
  `block` (se detiene con mensaje claro, código `rule_error`).
- `rules.enabled` apaga todas en una emergencia.
- Códigos de error estables para integraciones: `rule_blocked` (409),
  `rule_needs_data` (422, con los campos que faltan; se reintenta mandando
  `ruleData`) y `rule_error`.

### 8.4 Reglas en código

Para lo que el JSON no alcanza (contar, sumar, comparar dos campos, leer otra
tabla), `registerCodeRule({ code, name, hook, priority, onError, evaluate })`.
`evaluate` recibe `{ get, orgId, hook, db }` y devuelve acciones del mismo
catálogo; pasa por las mismas protecciones. Ejemplo completo en
`src/local/ejemplo-regla.ts` (máximo dos SKU por hueco de surtido) y su prueba
"ejemplo: máximo 2 artículos distintos por ubicación de surtido". La receta
está en [17.4](#174-una-regla-en-código).

## 9. LPN y contenedores

```mermaid
flowchart TD
  A(["Mercancía entra a un LPN"]) --> B{"¿LPN cerrado, embarcado<br/>o anulado?"}
  B -->|sí| X1["Se rechaza"]
  B -->|no| C{"¿Mezcla de artículo, lote o<br/>dueño permitida?"}
  C -->|no| X2["Se rechaza con el ajuste que lo impide"]
  C -->|sí| D{"¿El LPN sigue en una sola ubicación?"}
  D -->|no| X3["Se rechaza: disparador diferido"]
  D -->|sí| E(["Saldo con ese lpn_id"])
```

`core/lpn.ts`, `core/pallet.ts`, `modules/containers.ts`, migración
`100_contenedores.sql`.

- Un **LPN** es la etiqueta de un contenedor físico: tarima, caja, tote, jaula
  o contenedor. Puede ir dentro de otro (`parent_lpn_id`, con `nest_rank` del
  tipo: caja 1 dentro de jaula 2 dentro de tarima 3 dentro de contenedor 4).
- El **detalle del LPN** (artículo, lote, serie, caducidad, dueño, cantidad) no
  es una tabla aparte: son los saldos con ese `lpn_id`. No hay dos libros que
  cuadrar.
- Un LPN está en **una sola ubicación** (disparador diferido sobre saldos y
  revisión inmediata en `applyMovement`). Cerrado, embarcado o anulado no
  recibe mercancía.
- Mezclas ajustables: `lpn.allow_mixed_items`, `lpn.allow_mixed_lots` y de
  dueños, por organización, almacén, dueño, clase o artículo.
- `wms.carton_type` es el catálogo de tipos de contenedor con medidas
  interiores, peso máximo, tara, altura máxima cargada y la norma de la que
  salen las medidas (tarima GMA 48×40 in, europea 1200×800 mm…).
- `core/pallet.ts` calcula TI×HI (cajas por cama y camas por tarima), altura y
  peso de la tarima cargada; son funciones puras probadas con medidas reales.
- Etiquetas SSCC (GS1) en ZPL, validadas por `labels/zpl.ts` antes de mandarse
  a la impresora.
- El texto fijo de la etiqueta sale en el idioma de la instalación
  (`textoEtiqueta()` en `src/idiomas/index.ts`); en chino o japonés sale en
  inglés, porque la letra `^A0` que usan todas las etiquetas no trae esos
  caracteres. Un dato escrito en chino o japonés sale en blanco o con cuadros
  en una impresora sin esa letra; la vista previa en pantalla sí se ve bien.

## 10. Eventos, outbox y worker

```mermaid
flowchart LR
  A(["Comando: ctx.emit"]) --> B[("outbox_event,<br/>en la misma transacción")]
  B --> C["Worker cada 1 s:<br/>500 con SKIP LOCKED"]
  C --> D["Suscriptores onEvents"]
  D --> E[("job: webhook.deliver…")]
  E --> F{"¿Entregó?"}
  F -->|sí| G(["Publicado"])
  F -->|no| H["Reintento con espera<br/>creciente, hasta 1 h"]
  H --> E
  A -.->|rollback| X(["El evento nunca existió"])
```

`ctx.emit` inserta en `wms.outbox_event` dentro de la transacción del comando.
El worker (`worker.ts`) corre en el mismo proceso (o aparte con
`WORKER_ONLY=true`; `WORKER=false` lo apaga en un proceso) y tiene tres ciclos:

| Ciclo | Cada | Qué hace |
|---|---|---|
| `audit` | 3 s | Sella la auditoría pendiente |
| `outbox` | 1 s | Toma hasta 500 eventos con `FOR UPDATE SKIP LOCKED`, se los da a los suscriptores (`onEvents`) y los marca publicados |
| `jobs` | 1 s | Toma un trabajo de `wms.job` con `SKIP LOCKED`, lo corre y reintenta con espera creciente (hasta 1 h) |

Más las tareas periódicas registradas con `registerPeriodic`
(`storage-snapshot` cada hora para el cobro 3PL, `edi-folder` cada minuto).
Trabajos registrados: `webhook.deliver`, `inbox.reprocess`, `import.validate`,
`import.apply`. Por qué todo esto vive en Postgres y no en Redis o un broker:
[ADR 0007](../../adr/0007-worker-de-trabajos-en-postgres.md).

Para encolar desde un comando, inserta en `wms.job` con `ctx.tx`: el trabajo
solo existe si el comando se confirma.

## 11. Integraciones

El recorrido completo de un mensaje externo (firma, repetidos, mapeo,
revisión y reproceso) está en [docs/diagramas.md, 2](../../diagramas.md#2-una-instrucción-externa).
En corto:

```mermaid
flowchart LR
  A(["Mensaje con sobre"]) --> B{"¿Firma y id?"}
  B -->|mala o repetida| X(["Se rechaza o devuelve el original"])
  B -->|bien| C{"¿Mapeo activo?"}
  C -->|no| R["Requiere revisión"]
  C -->|sí| D(["Un comando con el id como llave"])
  R -->|corregir y reprocesar| C
```

Resumen; el detalle con ejemplos de `curl` está en
[docs/integraciones.md](../../integraciones.md).

- **Bandeja con sobre**: `POST /api/integrations/<endpoint>/messages` con
  `X-Almacen-Message-Id` (único), `X-Almacen-Message-Type` con versión
  (`pedido@1`) y firma HMAC opcional con fecha. El tipo elige un **mapeo
  versionado** que traduce el JSON a un comando; sin mapeo, el mensaje queda
  fallido con el motivo. El mismo id se procesa una vez.
- **JSON**: mapeo declarativo (`integrations/mapping.ts`) con `path`, `const`,
  `map`, `default`, `required`, tipos y arreglos.
- **EDI X12** (`integrations/x12.ts`, `x12-load.ts`): entran 940 y 943; salen
  945, 856, 944 y 846 por webhook con `format: "x12"`. Carpeta SFTP montada en
  `EDI_INBOX_DIR`.
- **CSV y XLSX**: migración con plantillas generadas del esquema de cada
  comando importable (`integrations/xlsx.ts`, `modules/imports.ts`) y reportes
  armables exportables (`/api/reports/:id/export`).
- **Webhooks** firmados, solo `https`, sin red interna salvo
  `WEBHOOK_ALLOW_PRIVATE=true`, sin seguir redirecciones.
- Una integración corre con los permisos de su llave de API y no puede
  disparar comandos destructivos.

### 11.1 Equipos externos (escáneres, impresoras, básculas, RFID, bandas, voz, luces y robots)

```mermaid
sequenceDiagram
  participant E as Equipo o gateway
  participant W as WMS
  E->>W: POST /api/devices/events con token aad_
  W-->>E: results por evento: ok, duplicate, rejected o error
  E->>W: GET /api/devices/commands?wait=25
  W-->>E: órdenes pendientes: print, divert, robot_order, test
  E->>W: POST /api/devices/commands/ID/ack ok o motivo
  Note over W: sin ack a tiempo: excepción y evento device.alert
  Note over E,W: token equivocado 60 veces en un minuto: 429
```

El WMS no habla el protocolo de cada equipo: habla un **contrato** (paquete
`@almacen/device-contract`, `apps/device-contract/src/index.ts`). El gateway
(`apps/gateway`) o el propio equipo traducen entre ese contrato y HID, serie,
TCP, MQTT, OPC UA, Modbus o VDA 5050.

Esta sección es el lado del **servidor**. Instalar y configurar el gateway, el
SDK y el formato en el cable para otros lenguajes están en el
[manual de equipos](../equipos/README.md); robots, PLC, luces y voz en
[automatización](../equipos/automatizacion.md); registrar y probar desde la
pantalla, en el manual de administración (13.3 y 13.4).

- **Eventos** (equipo → WMS): `heartbeat`, `scan`, `weight`, `rfid_read`,
  `divert_confirm`, `light_ack`, `voice_confirm`, `robot_state`,
  `command_result`.
- **Órdenes** (WMS → equipo): `print`, `tare`, `divert`, `light_on`,
  `light_off`, `speak`, `robot_order`, `test`.
- Cada mensaje lleva `id` (uuid), `deviceCode` y `at` (ISO 8601). Repetir un
  `id` no duplica nada.

**Registro y token.** `device.register` (permiso `device.manage`) guarda tipo,
protocolo, configuración **sin secretos** (rechaza llaves como `password`,
`token`, `apiKey`), operador asignado, estación (ubicación) y gateway. Devuelve
el token (`aad_…`) **una sola vez**: en la base solo queda su `sha256`, y en la
bitácora de comandos el resultado se guarda como `[oculto]`
(`secretResultFields` en `core/registry.ts`; también aplica a `apikey.create`
y `apikey.rotate`). `device.rotate_token` da uno nuevo y puede dejar vivo el
anterior unos minutos (`graceMinutes`). `device.archive` corta el token al
instante y cancela sus órdenes pendientes.

**Quién ejecuta.** Cada equipo tiene un "usuario técnico": un actor de tipo
`device` (`security/actors.ts`, `deviceActorOf`) con permisos mínimos según su
tipo (`DEVICE_PERMISSIONS`: luces y voz pueden `pick.confirm` y `pick.short`;
robots, `replenish.confirm` y `putaway.confirm`) y alcance solo en su almacén.
`command_log.actor_kind = 'device'` y `actor_id = device.id`.

**Rutas** (`http/devices.ts`, autenticadas con `Authorization: Bearer aad_…`):

| Ruta | Qué hace |
|---|---|
| `POST /api/devices/events` | Lista de eventos (máx. 500). Respuesta `{ results: [{ id, status, result?, error? }] }` con `ok`, `duplicate`, `rejected` o `error` por evento. |
| `GET /api/devices/commands?wait=25` | Órdenes pendientes del equipo y de los que conecta como gateway. Espera larga hasta 25 s; contesta en cuanto se encola una. |
| `POST /api/devices/commands/:id/ack` | `{ ok, reason? }`. Repetir el ack no cambia nada; un ack de una orden vencida da 409. |
| `POST /api/device-tools/test/:code?wait=10` | (Sesión de persona) manda `test` y espera la respuesta: `{ ok, status, latencyMs, message }`. |
| `GET /api/me/device-input?after=<id>&wait=20` | (Sesión de persona) lo que su escáner de anillo, báscula o lector RFID mandó a su pistola. |

Límite **por equipo** (`DEVICE_RATE_LIMIT_PER_MINUTE`, 1200): un gateway con
muchos equipos sale de una sola IP, por eso estas rutas no usan el límite por
IP. Para que nadie pruebe tokens a ciegas, 60 tokens equivocados en un minuto
desde la misma IP dan 429 hasta que pase el minuto. Un gateway (`gatewayCode` al registrar) habla por sus equipos con **un**
token; un evento de un equipo que no es suyo (u otra organización) se rechaza
con `unknown_device`.

**Ejemplos con curl** (el token va en una variable de entorno, nunca en un
archivo del repo):

```sh
export AAD_TOKEN=aad_...   # el que mostró device.register
# Un escaneo del escáner de anillo ESC-07
curl -s -X POST http://localhost:8080/api/devices/events \
  -H "Authorization: Bearer $AAD_TOKEN" -H 'content-type: application/json' \
  -d '[{"id":"'$(uuidgen)'","deviceCode":"ESC-07","at":"'$(date -u +%FT%TZ)'","type":"scan","data":"A-01-01-01"}]'
# Recoger órdenes (espera hasta 25 s)
curl -s "http://localhost:8080/api/devices/commands?wait=25" -H "Authorization: Bearer $AAD_TOKEN"
# Confirmar una orden (o rechazarla con motivo)
curl -s -X POST http://localhost:8080/api/devices/commands/<id>/ack \
  -H "Authorization: Bearer $AAD_TOKEN" -H 'content-type: application/json' -d '{"ok":false,"reason":"sin papel"}'
```

**Cómo se une cada evento con el negocio** (`modules/devices.ts`). Cada evento
entra como el comando interno `device.event` con llave de idempotencia
`device-event:<id>`, y llama a los comandos existentes con `ctx.call`: nada de
lógica duplicada.

| Evento | Qué hace |
|---|---|
| `scan` | Escáner con operador asignado: va a la cola de su pistola (`wms.device_input`, consulta `me.device_input`). En modo túnel (`config.mode = "tunnel"` o tipo `conveyor`): busca la caja o el LPN; si la caja está cerrada pide el desvío al sorter. |
| `weight` | Último peso del equipo (`view.station_weight`); si es estable y la báscula tiene operador, va a su pistola (empaque y recepción por peso, `actualWeightKg`). |
| `rfid_read` | Cada EPC: SGTIN-96 → GTIN-14 → `item_barcode` (`devices/sgtin.ts`, con pruebas) o LPN por `lpn.epc` (`lpn.epc_set`). Resumen por SKU con series, LPN y desconocidos, a la pistola del operador. |
| `divert_confirm` | Guarda el carril en `container.sorter_lane`; si `ok: false` o la caja no existe, abre una excepción `divert_failed`. |
| `light_ack` | Toma la luz más antigua sin confirmar en esa ranura y corre su `onConfirm` (`pick.confirm`, el mismo de la pistola); con `short` o menos cantidad, `pick.short`. |
| `voice_confirm` | Entiende "listo 5", "cinco", "corto 2" (`devices/voz.ts`), revisa que la tarea sea de ese operador y llama `pick.confirm`/`pick.short`; contesta con una orden `speak`. Si falla, también lo dice por voz. |
| `robot_state` | Anota el estado en la tarea; `arrived` en el destino confirma con `replenish.confirm` o `putaway.confirm`; `error` abre una excepción `robot_error`. |
| `command_result` | Igual que el ack por HTTP. |

**Órdenes que pide el negocio** (`modules/devices-core.ts`), dentro de la
transacción del comando que las pide; con la configuración multinivel se
decide qué equipo usa cada almacén, zona o estación:

| Cuándo | Orden | Ajuste |
|---|---|---|
| `pack.close` | `print` (ZPL de la caja) | `devices.print_on_pack_close` + `devices.label_printer` (almacén, zona, ubicación/estación, dueño) |
| `label.print` con el código de un equipo impresora | `print` | — |
| `pack.close` y escaneo en túnel | `divert` con carril | `devices.sorter` (almacén, zona) y `devices.sorter_lanes` (`{ "DHL": "3", "*": "9" }`, sin carril → `EXC`) |
| Al crear tareas de surtido (`wave.release`, `order.release`) | `light_on` por ubicación | `devices.light_module` (zona o ubicación) |
| Tarea de acomodo, reabasto o movimiento que sale de una zona con robots | `robot_order` (la tarea queda asignada a la flota) | `devices.robot_fleet` (almacén, zona); lo reparte el worker con `device.dispatch_robots` cada 3 s |
| Respuesta de voz | `speak` | — |

Si la organización no tiene equipos de un tipo, los ganchos no hacen ninguna
consulta extra: los tipos de equipo activos se recuerdan 5 s en memoria
(`activeKinds`) y se olvidan al registrar, cambiar o archivar un equipo. Medido
con `pnpm bench -- --rf` (`BENCH_SCALE=0.1`): `pack.close` sigue en 21
consultas y 12 idas y vueltas, igual que antes de esta ola.

**Vencimiento y alertas.** Una orden sin ack en `devices.ack_timeout_seconds`
(120 por omisión, por almacén) la marca vencida el worker
(`device.expire_commands`, cada 5 s), abre una excepción `command_expired` y
publica el evento `device.alert` (sirve para webhooks). Una orden enviada sin
ack en 20 s se reenvía (mismo `id`).

**Tablas** (migración `190_equipos.sql`, RLS por organización, sin DELETE):
`device`, `device_presence` (última señal y peso), `device_command`,
`device_journal` (bitácora de **solo agregar**: cada evento y cada paso de cada
orden), `device_input` (cola por operador, solo agregar) y `device_exception`.
Consultas: `view.devices`, `view.device_activity`, `view.device_command`,
`view.device_exceptions`, `view.station_weight`, `me.device_input`.

**Pruebas**: `apps/server/test/equipos.test.ts` usa un "equipo de mentira" (un
cliente HTTP con el token) para cada evento y orden, y los errores: token
falso, rotado o archivado, evento repetido, evento de otra organización, orden
vencida, ack tardío y fuerza bruta de tokens.
`apps/server/test/equipos-cable.test.ts` prueba el camino completo sin
hardware: el servidor escuchando en un puerto de verdad, el SDK
(`@almacen/device-sdk`) y el gateway completo (`@almacen/gateway`) con la
impresora y la báscula simuladas, incluida la prueba del asistente
(`/api/device-tools/test`).

**Imagen de producción.** El contrato se compila a JS (`pnpm -r build`) y la
imagen lo usa con `NODE_OPTIONS=--conditions=almacen-dist` (Node no ejecuta
TypeScript dentro de `node_modules`). En desarrollo y pruebas se usa el código
fuente.

## 12. API y OpenAPI

| Ruta | Qué hace |
|---|---|
| `POST /api/commands/:nombre` | `{ input, dryRun?, idempotencyKey?, ruleData? }`; 200 `done`/`dry_run`, 202 `pending_approval` |
| `POST /api/queries/:nombre` | `{ input }`, solo lectura |
| `GET /api/meta` | Comandos, consultas y ajustes con JSON Schema y si tú puedes usarlos |
| `GET /api/openapi.json` | OpenAPI 3.1 generada del registro (también en `docs/openapi.json`) |
| `GET /api/health` | Salud (consulta `SELECT 1`) |
| `POST /api/auth/login`, `logout`, `change-password` | Sesión |
| `GET /api/setup/status`, `POST /api/setup` | Primer arranque web (solo con `SETUP_TOKEN`) |
| `POST /api/integrations/:endpoint/messages` | Bandeja de integraciones |
| `GET /api/import/template/:comando`, `POST /api/import/parse`, `GET /api/import/:lote/errors.csv` | Migración |
| `POST /api/reports/export`, `GET /api/reports/:id/export` | Reportes en XLSX o CSV |
| `POST /api/ai/ask`, `propose`, `suggest-mapping`, `explain` | Asistente (apagado por defecto) |
| `POST /api/audit/verify` | Verifica la cadena de auditoría |
| `GET /api/doctor` | Diagnóstico de seguridad de la instalación |

Autenticación: cookie de sesión (`SameSite=Strict`, con cabecera
`x-almacen-csrf: 1` en el navegador) o `Authorization: Bearer` con token de
sesión o llave de API (`aa_…`). Los roles en `security.mfa_required_roles`
(por defecto `admin`) deben tener MFA activo para usar comandos.

Errores: `{ error: { code, message, details } }`. Códigos: `invalid` (422),
`not_found` (404), `forbidden` (403), `conflict` (409), `rule_blocked` (409),
`rule_needs_data` (422), `rule_error` (409), `too_large` (413), `internal`
(500, el detalle va al log y no al cliente).

Defensas HTTP (`http/security.ts`): CSP estricta, `X-Frame-Options: DENY`,
`nosniff`, `Referrer-Policy: no-referrer`, HSTS en producción, cuerpo máximo
30 MB, `RATE_LIMIT_PER_MINUTE` por IP y `LOGIN_RATE_LIMIT` por 15 minutos.

## 13. App web (PWA)

React 19, Vite 6 y `vite-plugin-pwa` (se instala como app en Android, iOS,
Windows, macOS y Linux, y se actualiza sola). El servidor la sirve desde
`WEB_DIST`; en desarrollo Vite corre en el puerto 5173.

### 13.1 Pantallas

Una página por archivo en `apps/web/src/pages/`, ruta y entrada de menú en
`App.tsx` (la entrada se muestra solo si `can('<permiso>')`). La página
**Comandos** genera un formulario para cualquier comando a partir de su JSON
Schema (`components/SchemaForm.tsx`), así que no hace falta una pantalla a mano
para cada uno, solo para el trabajo diario.

![Comandos: formulario generado del esquema](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/comandos.png?raw=true)

### 13.2 Pantallas RF declarativas

```mermaid
flowchart TD
  A(["BASE_FLOWS en modules/ui.ts"]) --> B["Variantes ui.rf_variants<br/>validadas con validateVariant"]
  B --> C["RfRunner pinta el paso"]
  C --> D["rf-engine: isVisible, autoAnswer,<br/>nextIndex, parseGs1"]
  D --> E{"¿Siguiente paso visible?"}
  E -->|sí| C
  E -->|no| F["Manda el comando del flujo"]
  F --> G(["renderDone: qué se hizo"])
  D -.->|sin red| H["Pregunta todos los pasos"]
```

Los flujos de terminal (recibir, acomodar, surtir, contar, mover, cargar,
armar tarima…) son **datos** en `BASE_FLOWS` de `modules/ui.ts`: qué comando
llaman y qué pide cada paso (`scan`, `number`, `text`, `date`, `choice`), si
el paso es opcional, qué valor de la tarea se espera escanear o se propone,
si se repite y si exige escanear. `apps/web/src/rf/RfRunner.tsx` los pinta.

Las empresas crean **variantes** sin código (ajuste `ui.rf_variants`, por
organización o almacén): cambiar orden, textos, valores por defecto, ocultar
pasos o pedir captura doble. Para cambios más grandes (agregar o quitar pasos,
otro comando, flujos nuevos) está el Diseñador de flujos
([13.8](#138-diseñador-de-flujos-formato-validación-y-versiones)); la consulta
`view.rf_flows` (en `modules/flows.ts`) junta lo publicado ahí con estos flujos. `validateVariant` impide quitar un dato
obligatorio sin valor por defecto o inventar campos que el comando no conoce;
una variante inválida no se guarda.

**Motor de pasos compartido.** Qué pantalla sigue lo decide
`modules/rf-engine.ts`, que está **copiado tal cual** en
`apps/web/src/rf/engine.ts` (la prueba `rf-pasos.test.ts` falla si se separan;
si cambias uno, copia el otro). Son funciones puras: `isVisible` (pasos con
`showIf`, por ejemplo `item.lot`, `task.lot_code`, `result=partial`,
`changed:toLocationCode`, y pasos `extra` detrás de **Más datos**),
`autoAnswer` (una sola opción, cantidad 1 de la tarea), `nextIndex`,
`parseGs1`/`gs1Values` (etiquetas GS1-128), `renderDone` (el mensaje de qué se
hizo, plantilla `done` del flujo) y `walk`, que recorre un flujo con un caso y
cuenta pantallas, escaneos y teclazos. Los atajos que aplica cada almacén son
el ajuste `ui.rf_speed` (consulta `view.rf_speed`); lo que maneja el artículo
escaneado lo da `view.rf_scan` (con `receiptId`, también lo que falta del ASN).
Sin red, la pistola no sabe qué maneja el artículo y pregunta todos los pasos.

`src/docs/rf-pasos.ts` define los casos medidos (camino feliz y excepciones) y
arma la tabla antes/ahora; `pnpm docs:generate` la escribe en el manual de
usuario entre las marcas `<!-- rf-pasos:inicio -->` y `<!-- rf-pasos:fin -->`, y
`pnpm docs:check` (CI) falla si quedó vieja. `test/rf-pasos.test.ts` compara
cada caso contra un presupuesto: si un cambio sube un número a propósito,
actualiza el presupuesto y regenera la tabla.

| Menú RF | Paso de un movimiento |
|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-menu.png?raw=true" width="220" alt="Menú RF en celular"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-mover-paso.png?raw=true" width="220" alt="Paso de mover en celular"> |

### 13.2.1 Vistas personalizadas de las tablas

`DataTable` (`components/ui.tsx`) usa `useTableView` (`components/ViewBar.tsx`):
columnas visibles y su orden, filtros por columna, búsqueda y orden. La llave
de la tabla es `viewKey`, o el `name` si es fijo (`inventario`, `olas`…;
nombres con códigos en mayúsculas no guardan vistas). `viewKey={false}` la
apaga. Las vistas viven en `wms.view_pref` (migración 180: RLS por
organización, sin DELETE, se archivan) y se manejan con `view_pref.save`,
`view_pref.archive` y `view.view_prefs` (`modules/view-prefs.ts`, registrado
desde `registerUi`). La web pide todas las vistas de la persona una vez por
sesión (`lib/viewPrefs.ts`) y las guarda en la copia local para verlas sin red.
Una vista es personal (`user_id`) o de un rol (`role_id`, requiere
`view_pref.role_default`); al entrar se abre la inicial de la persona, luego la
de su rol, luego la tabla como viene.

### 13.3 Cola sin red

```mermaid
flowchart LR
  A(["Comando desde la PWA"]) --> B{"¿Llegó al servidor?"}
  B -->|sí| C(["Respuesta normal"])
  B -->|sin señal| D[("IndexedDB con la<br/>llave de idempotencia")]
  D --> E["Vuelve la red: reenvía"]
  E --> F{"Respuesta"}
  F -->|done o replayed| C
  F -->|conflicto| G(["Queda en Sin enviar<br/>como conflicto, no se pierde"])
```

`lib/offline.ts` (IndexedDB). Si un comando no llega por falta de señal, se
guarda con su llave de idempotencia y se reenvía al volver la red; la página
**Sin enviar** muestra la cola. Si el servidor lo rechaza porque otra persona
ya hizo lo mismo, queda como conflicto, nunca se pierde en silencio. También
guarda la última copia de las tareas y los flujos para seguir escaneando sin
señal. Lo prueba `apps/e2e/tests/sin-red.spec.ts`.

### 13.4 Escáner

```mermaid
flowchart LR
  A(["Entrada al campo"]) --> B{"¿De dónde viene?"}
  B -->|pistola: milisegundos por tecla| C["Escaneo"]
  B -->|teclado humano| D{"¿El flujo exige escanear?"}
  D -->|sí| X["Se rechaza"]
  D -->|no| C
  B -->|cámara| E{"¿Hay BarcodeDetector?"}
  E -->|sí| C
  E -->|no| F["ZXing bajo demanda"]
  F --> C
```

- **Pistola RF** (Zebra con DataWedge, Honeywell, cualquier lector en modo
  teclado): escribe el código y manda Enter. `rf/ScanField.tsx` distingue la
  pistola (milisegundos por tecla) de alguien tecleando; donde el flujo exige
  escanear, rechaza lo tecleado.
- **Cámara**: `lib/scanner.ts` usa `BarcodeDetector` del navegador (Chrome en
  Android) y, si no existe, ZXing (Safari, Firefox), cargado solo cuando hace
  falta. Lee Code 128, EAN-13/8, UPC-A, QR, Data Matrix, Code 39 e ITF.

### 13.5 Temas

El ajuste `ui.theme` (organización o almacén) define colores, tipografía,
radio y densidad; el esquema en `modules/ui.ts` exige contraste WCAG AA (4.5:1).
Los presets viven en `apps/web/src/lib/themes.ts`: grafito (por defecto),
bosque, océano, arena, noche, y los de nicho botica, glaciar, pasarela, taller,
obra y mercado. Para agregar uno: el preset en `themes.ts` y su nombre en el
`enum` de `preset` de `themeSchema`.

Capa de temas (ola 6): todos los tokens (colores, tipografía, espaciado,
radios, sombras y tamaños mínimos) están en el bloque `:root` de
`apps/web/src/styles.css` y los componentes solo usan `var(--...)`. Encima va
el **paquete de tema** (ajuste `ui.theme_package`: variables libres y CSS
acotado), que se carga sin recompilar y pasa por `validarPaqueteTema`
(`src/core/theme-package.ts`, copia exacta en `apps/web/src/lib/themePackage.ts`;
CLI `pnpm tema:validar archivo.json`). Los tamaños mínimos y el foco están
protegidos. Las pruebas e2e buscan roles y nombres, no clases. Formato,
reglas y prompt para una IA: [manual de temas](../temas.md).

### 13.6 App de escritorio (opcional)

`apps/desktop` envuelve la misma PWA con Tauri 2 para Windows, macOS y Linux:
una pantalla local pide una vez la dirección del servidor y después la ventana
carga la PWA desde ahí (interfaz, actualizaciones y sesión iguales que en el
navegador). Agrega arranque con el sistema y una sola instancia. Las páginas
del servidor no tienen acceso a funciones nativas
(`src-tauri/capabilities/default.json`). No es paquete de pnpm: se compila con
`cargo tauri build` y necesita las bibliotecas de sistema de cada plataforma
(pasos en [apps/desktop/README.md](../../../apps/desktop/README.md)). Ventajas
frente a la PWA instalada (impresoras USB, puertos serie, arranque) y costos
(firma de código, instaladores por plataforma) en el
[ADR 0009, parte 2](../../adr/0009-rust-rutas-calientes.md#parte-2-app-de-escritorio-con-tauri-2).

### 13.7 Accesibilidad

Meta WCAG 2.2 AA. Preferencias por persona en `lib/a11y.ts` (se guardan con
`me.set_accessibility` en `wms.app_user.a11y_prefs`, migración 150), anuncios
con `aria-live` en `lib/announce.ts`, voz en `lib/voice.ts` y
`rf/VoiceAssist.tsx`, aviso de sesión en `components/SessionTimer.tsx` contra
`GET /api/auth/session` y `POST /api/auth/session/extend` (límite absoluto de
7 días, auditado como `auth.session_extend`). La prueba
`apps/e2e/tests/accesibilidad.spec.ts` corre axe (`@axe-core/playwright`) y
falla con violaciones serias o críticas. Todo en
[../accesibilidad.md](../accesibilidad.md).

### 13.8 Diseñador de flujos: formato, validación y versiones

La pantalla **Diseñador de flujos** (`apps/web/src/pages/Disenador.tsx`) edita
los flujos de la pistola como diagrama. La lógica vive en el servidor:

| Archivo | Qué tiene |
|---|---|
| `modules/flow-design.ts` | Formato (`definitionSchema`), validación pura (`validateFlow`), diagrama (`buildGraph`, `toMermaid`), ensayo puro (`rehearse`) y página de documentación (`flowDoc`) |
| `modules/flows.ts` | Comandos `flow.validate`, `flow.rehearse`, `flow.save_draft`, `flow.publish`, `flow.rollback`; consultas `view.flows`, `view.flow_versions`, `view.flow_doc`, `view.flow_catalog` y `view.rf_flows` (lo que corre la pistola) |
| `modules/command-designs.ts` | Macros (`macro.*`, `view.macros`, `view.macro_versions`) y textos de comandos (`command_text.*`, `view.command_texts`) |
| `modules/design-store.ts` | Versiones en `wms.design_version` (migración 260) |
| `docs/flujos-rf.ts` | Referencia generada y diagramas del manual de usuario |

```mermaid
flowchart TD
  A(["Definición del Diseñador"]) --> B["flow.validate<br/>validateFlow + comandos del registro"]
  B --> C{"¿Errores?"}
  C -->|sí| D["Problemas con paso e índice"]
  C -->|no| E["flow.save_draft<br/>versión nueva (draft)"]
  E --> F["flow.publish<br/>revalida, retira la anterior,<br/>genera doc_md"]
  F --> G["view.rf_flows<br/>almacén → organización → fábrica + variante"]
  G --> H(["RfRunner y rf-engine<br/>(el mismo motor del diagrama)"])
  F -.-> I["flow.rollback<br/>a una versión o a fábrica"]
```

**Formato de una definición** (lo que guarda `wms.design_version.definition`):

```json
{
  "title": "Mover a cuarentena", "icon": "🧪", "command": "inventory.move", "basadoEn": "move",
  "steps": [
    { "field": "fromLocationCode", "label": "Origen", "input": "scan" },
    { "field": "sku", "label": "Artículo", "input": "scan" },
    { "field": "qty", "label": "Cantidad", "input": "number", "validation": { "min": 1, "max": 500 } },
    { "field": "toLocationCode", "label": "Destino", "input": "scan" },
    { "field": "status", "label": "Estado", "input": "choice", "options": ["quarantine"], "hidden": true, "default": "quarantine", "optional": true }
  ],
  "done": "Movidas {qty} de {sku} a cuarentena.",
  "reglas": ["CUARENTENA-ZONA"],
  "escaneosQuitados": [{ "field": "...", "motivo": "por qué se quitó este escaneo" }],
  "oculto": false
}
```

Cada paso usa las mismas propiedades que un paso de `BASE_FLOWS`
(`field`, `label`, `input`, `optional`, `options`, `optionLabels`, `expect`,
`prefill`, `default`, `hidden`, `confirmTwice`, `showIf`, `extra`, `confirm`,
`fill`) más `validation` (`pattern`, `min`, `max`, `maxLength`, `message`), que
la pistola revisa con `checkValue` de `rf-engine.ts` antes de seguir. Lo que no
se diseña viene del flujo de fábrica (`basadoEn` en flujos nuevos `x_…`): de
dónde salen las tareas (`taskKind`, `taskSource`), el paso previo (`setup`) y
si las líneas se juntan (`linesField`). El permiso del flujo es el del comando.

**Validación** (`validateFlow`, con nombre fijo `flow.validate` porque también
la usa el chatbot). Regresa `{ ok, problemas[], mermaid, grafo, pasos, flujo }`;
cada problema trae `nivel` (`error` o `aviso`), `codigo`, `mensaje`, `paso`
(campo) e `indice`:

| Código | Qué revisa |
|---|---|
| `falta_obligatorio`, `obligatorio_saltable` | Cada campo obligatorio de la entrada (JSON Schema del registro) se captura o tiene valor. Los automáticos (`warehouseCode`, `taskId`, el id del paso previo, las líneas) los pone la pistola |
| `campo_desconocido`, `campo_automatico`, `paso_repetido` | El comando conoce el campo; no se captura dos veces |
| `tipo_distinto`, `opcion_invalida`, `sugerido_invalido` | Se prueba contra el esquema **zod** del comando (`safeParse` del campo con un valor del tipo del paso, cada opción y el valor sugerido) |
| `patron_invalido`, `rango_imposible`, `rango_mas_amplio`, `largo_mas_amplio` | La validación del paso no es imposible ni más amplia que la del comando |
| `condicion_invalida`, `paso_inalcanzable`, `condicion_sin_efecto` | La condición `showIf` usa datos que existen y puede cumplirse en ese punto (un dato capturado después nunca la cumple) |
| `nodo_inalcanzable`, `ciclo_sin_salida` | Sobre el grafo de `buildGraph`: todo se alcanza desde el inicio y de todo se llega a "Salir" (`graphReach`) |
| `escaneo_fisico`, `escaneo_quitado` | Un escaneo obligatorio del flujo de fábrica no se quita, ni se vuelve opcional, oculto o con valor, sin `escaneosQuitados` con motivo (queda en la auditoría) |
| `mas_pasos` | Recorre con `walk` los casos de `docs/rf-pasos.ts` de ese flujo y avisa si suben pantallas, escaneos o teclazos (la prueba `rf-pasos.test.ts` mide solo los de fábrica; un diseño publicado no la rompe, por eso se avisa aquí) |
| `regla_desconocida`, `regla_archivada`, `regla_inactiva`, `regla_no_corresponde`, `regla_dudosa` | Las reglas enganchadas existen y su punto (`PROCESS_COMMANDS`, `location.validate` en comandos que mueven, `task.assign` con tareas) ocurre en el comando |
| `version_nueva`, `titulo_repetido`, `variante_reemplazada`, `almacen_propio` | Choques: alguien guardó otra versión (`baseVersion`), otro flujo con el mismo título en el almacén, una variante de `ui.rf_variants`, almacenes con su propio diseño |
| `comando_desconocido`, `comando_no_permitido`, `comando_sin_tarea`, `comando_sin_previo`, `comando_sin_lineas`, `flujo_desconocido`, `falta_base`, `formato` | El comando existe, no es de administración (`NOT_FROM_RF`) y recibe la tarea, el id del paso previo o las líneas |

Enganchar una regla propia no cambia cuándo corre: la regla ya se aplica en su
comando por su alcance. El flujo **declara** que depende de ella; la validación
revisa que exista y que corresponda, y el diagrama la muestra.

**Ensayo** (`flow.rehearse`): recorre la definición con `rehearse` (las mismas
funciones `isVisible` y `autoAnswer` de la pistola), arma la entrada y prueba
el comando con `bus.execute(..., { dryRun: true })` en su propia transacción,
que se deshace.

**Versiones** (`wms.design_version`, con RLS por organización, sin DELETE y un
trigger que impide cambiar la definición guardada). Cada `save_draft` inserta
una versión; `publish` la revalida contra el registro y las reglas de hoy, pide
`aceptoAvisos` si hay avisos, retira la publicada y guarda `doc_md` (la página
de `flowDoc`); `rollback` con `toVersion` copia esa definición a una versión
nueva y la publica, sin `toVersion` retira la publicada. A lo más una publicada
por diseño y nivel (índice único). `publish` y `rollback` piden aprobación si
el ajuste `flows.publish_requires_approval` está activo. `version: "ultima"`
publica el último borrador (lo usa la migración entre ambientes, sección
`disenos` de `entorno/secciones.ts`).

**Documentación que no se desfasa.** `pnpm docs:generate` escribe
`docs/referencia/flujos-rf.md` (los flujos de fábrica, que son los publicados
por defecto) y, en el manual de usuario, un diagrama por flujo entre marcas
`<!-- rf-diagrama-…:inicio -->`. Los dos salen de `buildGraph`, que pregunta al
motor de la pistola cómo se comporta cada paso; `pnpm docs:check` falla si
alguien cambia un flujo en `ui.ts` sin regenerar, y también si un flujo nuevo
de fábrica no está en `FLOW_REGIONS` (`src/docs/flujos-rf.ts`). Lo que una
organización publica en su instalación se documenta al publicar
(`view.flow_doc`).

**Macros** (`command-designs.ts`): `{ title, description, params[], steps[] }`;
cada paso `{ command, input }` donde cada valor es literal, `{ "param": "x" }` o
`{ "paso": 1, "campo": "lpnCode" }` (un paso anterior). `validateMacro` rechaza
comandos destructivos, con aprobación (dentro de `ctx.call` se saltaría) o de
administración, datos obligatorios faltantes, referencias hacia adelante y
tipos que el zod del comando no acepta. `macro.run` llama cada paso con
`ctx.call` en la misma transacción: revisa el permiso de cada comando para
quien la corre y, si uno falla, se deshace todo. No hay expresiones ni código:
solo se copian valores.

**Qué solo puede ir en código.** Lógica nueva (validar algo que no se puede
expresar con una regla propia, mover inventario de otra forma, un cálculo),
comandos nuevos, nuevos tipos de tarea, nuevos tipos de paso o de condición del
motor de la pistola, y botones de excepción nuevos de la pistola
(`RF_EXCEPTION_BUTTONS` en `flow-design.ts` describe los que hay en
`RfRunner.tsx`). Eso se hace con un comando nuevo (17.1), una extensión en la
capa `local` (3.3) o un flujo de fábrica nuevo (17.2). Desde pantalla nunca se
ejecuta código arbitrario.

**Nombres y buenas prácticas.** Comandos `modulo.accion` en inglés y en
minúsculas (`inventory.relabel_bulk`); flujos de fábrica con id corto en
inglés (`pick_cluster`); flujos diseñados `x_` en español (`x_recibir_frio`);
macros con verbo y objeto (`recibir_y_acomodar`). Un cambio por versión, con
nota; diseñar y ensayar en test o dev, publicar en un almacén piloto y llevarlo
a producción con el paquete de configuración ([manual de ambientes](../ambientes.md)).

### 13.9 Diseñador de procesos del sistema (ola 8)

La pestaña **Procesos del sistema** del diseñador (`/disenador?vista=procesos`,
`apps/web/src/pages/DisenadorProcesos.tsx`) edita los procesos completos, no
solo las pantallas de la pistola: Recepción, Acomodo, Conteo cíclico, Surtido y
embarque, Reabasto, Devoluciones, Traspasos e Integraciones y eventos. Un
proceso es una secuencia de **etapas**; cada etapa usa comandos que ya existen
en el registro. Desde la pantalla **no se programa**: la lógica sigue en cada
módulo y lo que se configura es qué etapas se usan, en qué orden permitido,
cuáles opcionales están activas, qué rol las hace, condiciones (clase de
artículo, propietario, zona), si piden aprobación, los disparadores
automáticos y quién lee cada evento.

| Archivo | Qué tiene |
|---|---|
| `modules/process-design.ts` | Catálogo de fábrica (`PROCESSES`, sacado del código real de cada módulo), formato (`processDefinitionSchema`), validación pura (`validateProcess`), qué tiene efecto real (`effectsOf`), diagrama (`toProcessMermaid`) y página (`processDoc`). `KNOWN_EVENTS` es la lista de eventos que el código emite (una prueba la compara con los `ctx.emit` reales) |
| `modules/processes.ts` | Comandos `process.validate`, `process.save_draft`, `process.publish`, `process.rollback`; consultas `view.processes` y `view.process_versions`. Arma el contexto de la validación con roles, códigos, ajustes guardados, reglas propias y webhooks |
| `modules/process-gates.ts` | El **efecto real**: `stageOn` y `triggerOn` leen la versión publicada (almacén → organización → fábrica) una vez por transacción |
| `wms.design_version` con `kind = 'process'` | Las versiones (migración 270 amplía el `CHECK` de la 260): mismas reglas que los flujos (inmutables, una publicada por nivel, sin DELETE, RLS) |
| `docs/procesos.ts` | `docs/referencia/procesos.md`, generado con `pnpm docs:generate` |

**Formato de una definición:**

```json
{
  "etapas": [
    { "id": "recibir", "nombre": "Recibir líneas", "comandos": ["receipt.receive_line", "receipt.receive_lpn", "receipt.receive_unknown", "receipt.refuse"], "activa": true, "rol": "operator" },
    { "id": "inspeccion_calidad", "nombre": "Inspección de calidad", "comandos": ["receipt.inspection_decide", "receipt.return_to_vendor"], "activa": true, "condiciones": { "clases": ["FARMA"] } },
    { "id": "x_revision_extra", "nombre": "Revisión de documentos", "comandos": ["receipt.resolve_discrepancy"], "activa": true, "obligatoria": false, "despuesDe": ["recibir"] }
  ],
  "disparadores": [{ "id": "acomodo_al_recibir", "activo": false }],
  "eventos": [{ "evento": "receipt.closed", "etapa": "cerrar", "consumidor": "ERP por webhook" }]
}
```

Las etapas y disparadores de fábrica se reconocen por su `id`; en ellos no se
cambian los comandos, si son obligatorios ni su orden mínimo (`despuesDe` del
catálogo). Las etapas y disparadores nuevos llevan id `x_…` y **solo
documentan**.

**Qué tiene efecto real y qué solo documenta.** Al publicar, estos elementos
cambian la operación porque el código del módulo pregunta a la versión
publicada (`stageOn` o `triggerOn`) antes de hacerlo. Apagado gana sobre el
ajuste; encendido, el ajuste sigue decidiendo los detalles como siempre:

| Proceso | Elemento | Se lee en | Al apagarlo |
|---|---|---|---|
| Recepción | Etapa "Inspección de calidad" (acepta condición por clase y propietario) | `inbound-core.ts`, `qaPolicyFor` | No se retiene por `inbound.qa_inspection` ni por proveedor (lo retenido por temperatura, vida útil o `receive_to_quarantine` sigue retenido) |
| Recepción | Disparador "Acomodo listo al recibir" | `inbound-core.ts`, `createPutawayTask` | Las tareas de acomodo nacen detenidas hasta `receipt.release_putaway` (como `inbound.putaway_release = manual`) |
| Acomodo | Etapa "Llevar a zona intermedia (dos pasos)" (clase y propietario) | `inbound-core.ts`, `createPutawayTask` | Va directo a la ubicación final aunque `inbound.putaway_two_step` esté activo |
| Conteo cíclico | Cuatro disparadores por evento | `counts.ts`, `triggerCount` | Ese evento no crea conteos aunque `count.event_triggers` lo incluya (los pedidos a mano sí) |
| Surtido y embarque | Etapa "Sello al cerrar la carga" | `loads.ts`, `load.close` | Se cierra sin sello aunque `load.require_seal` esté activo (un sello capturado se sigue revisando) |
| Surtido y embarque | Disparador "Etiqueta al cerrar la caja" | `devices-core.ts`, `printOnPackClose` | No se imprime aunque `devices.print_on_pack_close` esté activo |
| Devoluciones | Etapa "Inspeccionar" (clase y propietario) | `returns.ts`, `rma.receive_line` | Lo que llega bueno y sin marcas regresa directo a disponible |

Todo lo demás (orden, roles, condiciones y aprobación de etapas sin efecto
real, etapas y disparadores nuevos, consumidores de eventos) **solo
documenta**: queda en el diagrama, en `doc_md` y en el manual, y la pantalla lo
marca "Solo documenta" en cada elemento. Para que algo nuevo tenga efecto hay
que programarlo: agregar el elemento al catálogo con su `cableado` y llamar a
`stageOn`/`triggerOn` en el punto del módulo, con su prueba en
`test/procesos.test.ts`.

**Validación** (`validateProcess`; regresa `{ ok, problemas[], mermaid, efectos[] }`).
Los errores impiden guardar y publicar; los avisos se aceptan al publicar
(`aceptoAvisos`):

| Código | Nivel | Qué revisa |
|---|---|---|
| `etapa_obligatoria` | error | Una etapa obligatoria quitada o apagada |
| `orden_imposible`, `ciclo`, `etapa_repetida` | error | Lo que debe ir antes va antes (por ejemplo embarcar antes de surtir); sin ciclos entre etapas nuevas ni etapas repetidas |
| `comando_no_existe`, `etapa_desconocida`, `comandos_fijos`, `obligatoria_fija`, `orden_fijo` | error | Comandos reales del registro; las etapas de fábrica no se reescriben |
| `rol_no_existe`, `rol_sin_permiso` | error | El rol existe en la organización y tiene el permiso de cada comando de su etapa (`hasPermission`) |
| `condicion_nunca`, `condicion_choca`, `condicion_sin_efecto` | error | Códigos que existen, listas no vacías, clase y propietario con algún artículo en común; una etapa obligatoria no se condiciona; una etapa con efecto real solo acepta las condiciones que su punto del código sabe evaluar |
| `aprobacion_imposible` | error | Marcar aprobación en una etapa cuyos comandos nunca la piden |
| `disparador_duplicado`, `disparador_desconocido`, `disparador_sin_etapa`, `disparador_fijo` | error | Sin disparadores repetidos (por id o por etapa y qué crea); uno encendido necesita su etapa activa |
| `evento_desconocido`, `evento_repetido` | error | El evento existe en `KNOWN_EVENTS` |
| `evento_sin_consumidor` | aviso | Nadie lo lee: ni webhook activo suscrito ni consumidor anotado |
| `choque_ajuste` | error | Un elemento con efecto real apagado mientras un ajuste **guardado** (no el valor por defecto) lo pide en algún nivel que aplica a ese almacén; el mensaje dice en cuál |
| `condicion_limita_ajuste`, `control_apagado`, `regla_sin_efecto`, `version_nueva` | aviso | La condición deja fuera parte de lo que el ajuste pide; qué pasa al apagar un control; reglas propias activas enganchadas a comandos de una etapa apagada; otra versión guardada mientras se editaba |

Si alguien cambia un ajuste **después** de publicar, manda el proceso
publicado (apagado gana) y la próxima revisión del proceso lo marca como
`choque_ajuste`.

**Versiones, permisos y ambientes.** Igual que los flujos: `process.edit`
guarda borradores, `process.publish` publica y regresa (con aprobación si
`flows.publish_requires_approval` está activo), y solo administración los
tiene por defecto; supervisión ve (`view.processes`). Publicar emite el evento
`process.published` y guarda `doc_md`. Los procesos publicados viajan en la
sección `disenos` del paquete de configuración (`process.save_draft` +
`process.publish` con `version: "ultima"`).

**Chatbot.** Con un mensaje que dice "proceso" (por ejemplo "en el proceso de
devoluciones apaga la etapa inspeccion") el modo *flujo* usa `doProcess` de
`ai-chat.ts`: lee `view.processes` como dato, el modelo propone la definición
completa, se valida con `process.validate` en ensayo y solo se propone
`process.save_draft`, que la persona confirma. `process.publish` y
`process.rollback` nunca se proponen desde el chat (`proposableCommands` de
`ai.ts`). Las pruebas de escenarios pueden llamar `process.validate` como
cualquier comando permitido.

**Nombres fijos de la pantalla** (los usan las pruebas, las capturas y los
manuales): pestañas `Pistola (RF)` y `Procesos del sistema`; lista `Procesos`
(role `listbox`, una opción por proceso con su nombre); regiones `Diagrama del
proceso` y `Pasos del proceso` (botones `Agregar paso`, `↑ Subir`, `↓ Bajar`,
`Quitar`); botones `Revisar`, `Guardar borrador`, `Publicar` y `Regresar a una
versión`; región de estado `Revisión`. Prueba: `apps/e2e/tests/disenador-procesos.spec.ts`.

### 13.10 Modo terminal: pistolas VT100/VT220 sin navegador

Paquete `apps/terminal` (TypeScript, Node 22, corre con `tsx` como el
gateway). Sirve los flujos RF en modo texto por **SSH** (librería `ssh2` de
npm, solo JavaScript) y, si se enciende, por **telnet** (apagado de fábrica:
texto claro). Es un cliente más del servidor: entra con
`POST /api/auth/login` (que devuelve el token para clientes sin cookie), manda
`Authorization: Bearer` y usa `/api/queries/*` y `/api/commands/*` con llave
de idempotencia. No toca la base ni salta validaciones.

```mermaid
flowchart TD
  subgraph Pistola
    E["Emulador VT100/VT220<br/>teclado y escáner"]
  end
  subgraph Terminal["apps/terminal"]
    SSH["servidor-ssh.ts / servidor-telnet.ts<br/>(transporte)"] --> C["conexion.ts<br/>teclas, inactividad, BEL"]
    C --> S["sesion.ts<br/>misma lógica que RfRunner.tsx"]
    S --> M["rf-engine.ts del servidor<br/>(nextIndex, buildCommandInput…)"]
    C --> PT["pantalla.ts<br/>acomodo y redibujo mínimo"]
    S --> R["registro.ts<br/>una sesión por persona, retoma"]
    S --> A["api.ts<br/>HTTP + Bearer + idempotencia"]
  end
  E <-->|"bytes"| SSH
  A -->|"view.rf_flows, view.rf_scan,<br/>comandos"| W["Servidor del WMS"]
```

**Sin duplicar lógica.** La terminal importa el **mismo archivo**
`apps/server/src/modules/rf-engine.ts` (no una copia; la PWA usa su copia
idéntica `apps/web/src/rf/engine.ts`, revisada por `rf-pasos.test.ts`). En la
ola 8 se movió ahí lo que antes vivía dentro de `RfRunner.tsx` para armar el
comando: `buildCommandInput` (entrada del comando y datos del mensaje final),
`countLine` (línea de conteo), `doneMessage`, `choiceLabel` y `CHOICE_LABEL`.
`RfRunner.tsx` y `sesion.ts` llaman esas funciones, así que con los mismos
datos mandan la misma entrada. Los flujos vienen de `view.rf_flows`: variantes
de Personalizar y flujos publicados desde el Diseñador aplican igual. Lo que
`sesion.ts` reproduce de `RfRunner.tsx` (y hay que mantener a la par):

| En RfRunner.tsx | En sesion.ts | Notas |
|---|---|---|
| `accept`, `goFrom`, `finish`, `send` | `aceptar`, `goFrom`, `finish`, `enviar` | Mismo orden: GS1, valor esperado, `checkValue`, doble captura, `needsItemInfo` |
| `lookupItem` (1.5 s de espera) | `lookupItem` | `view.rf_scan` con caché por código y recibo |
| `take`, `release`, `afterTask` | `tomar`, `soltar`, `afterTask` | `chainNextTask` igual |
| Botones de excepción | `excepciones()` (F6) | `pick.short`, `putaway.report_full`, `putaway.pause`, `replenish.short`; son los de `RF_EXCEPTION_BUTTONS` de `flow-design.ts` |
| `ruleAsk` (dato de regla propia) | modo `regla` | Reenvía con `ruleData` |
| `ScanField`: escaneo si 4+ teclas con menos de 35 ms en promedio | `tiempos` por letra | Decide `keyed` en recepción y "solo escaneo" |

Si agregas un botón de excepción o un paso especial a la pistola del
navegador, agrégalo también en `sesion.ts` y en la prueba de paridad.

**Pantalla (`pantalla.ts`).** `acomodar(vista, ancho, alto)` reparte título
(con el avance a la derecha), cuerpo, mensaje (prioridad sobre el cuerpo),
entrada y pie en una cuadrícula; nunca escribe la última columna del último
renglón (algunas terminales recorren la pantalla). `Pantalla.dibujar` compara
contra lo ya mandado y por cada renglón que cambió manda solo el tramo
distinto (`ESC[f;cH` + texto). Solo VT100 básico: posicionar cursor y
`ESC[2J`; sin colores ni ocultar cursor. `aTexto` deja ASCII imprimible (quita
acentos, cambia símbolos) y elimina caracteres de control que vengan en los
datos (un código de barras no puede mandar secuencias de escape a la pistola).

**Teclas (`teclas.ts`).** `LectorTeclas` arma teclas de bytes que pueden
llegar partidos: Enter (`CR`, `LF`, `CRLF`, `CR NUL`), Borrar (`DEL`, `BS`),
F1–F12 en tres dialectos, flechas y Ctrl-letra. El `GS` (0x1D) de GS1-128 se
conserva como dato. `mapaDeTeclas` lee `TERMINAL_TECLAS` y rechaza teclas
repetidas o reservadas.

**Sesión y retoma.** La sesión vive en el proceso del servicio, no en la
conexión: si la conexión se cae, `registro.ts` la guarda `TERMINAL_RETOMA_MIN`
y la entrega a la siguiente conexión que entre con el mismo usuario (el token
viejo se cierra con `/api/auth/logout`). Antes de mandar un comando se guarda
`pendiente` con su llave; si la red falla (`fetch` lanza), queda en modo
`reintentar` y Enter manda la **misma llave**: el bus del servidor regresa el
resultado ya guardado sin aplicar dos veces (4.2). Si la sesión del servidor
expira a media tarea (401), al volver a entrar la misma persona sigue donde
iba; si entra otra persona, no hereda nada. Las teclas de una sesión se
atienden en fila (`cola`), también si dos conexiones la tocan un instante.

**Seguridad.** SSH: llave de host ed25519 creada la primera vez en un archivo
con permisos 600 fuera del repo (`llaves-terminal/` en `.gitignore`, volumen
en Docker) o leída de `TERMINAL_SSH_LLAVE`; huella `SHA256:` en el registro. No
se aceptan `exec`, `sftp`, subsistemas ni reenvío de puertos. `TERMINAL_SSH_CLAVE`
opcional (comparación de tiempo constante). La contraseña del WMS no se guarda
ni se muestra. Intentos fallidos: 5 por conexión y `TERMINAL_INTENTOS_MAX` por
dirección de la pistola cada 15 minutos (`limite.ts`), además del bloqueo de
cuenta del servidor. Telnet solo con `TERMINAL_TELNET=true`, con aviso en el
registro. Al apagar (`SIGTERM`) se sueltan las tareas tomadas y se cierran las
sesiones.

**Velocidad.** `pnpm --filter @almacen/terminal bench` (`apps/terminal/bench/medir.ts`;
corre también en el job de rendimiento del CI). Mide el render por perfil y el
flujo Mover completo por SSH contra el servidor real, comparado con el `fetch`
que hace la pistola del navegador. En la máquina de desarrollo (4 CPU Xeon
2.1 GHz, Node 22, 23-dic-2026, 150 vueltas):

| Medida | p50 | p95 |
|---|---|---|
| Render de un cambio de paso, 20×16 | 0.014 ms | 0.024 ms |
| Render de pantalla completa, 80×24 | 0.017 ms | — |
| Terminal: pantalla sin servidor (escanear origen) | 0.7 ms | 1.0 ms |
| Terminal: pantalla con `view.rf_scan` (artículo) | 7.7 ms | 13.1 ms |
| Navegador: `fetch` de `view.rf_scan` | 7.5 ms | 12.2 ms |
| Terminal: pantalla con `inventory.move` (destino) | 11.7 ms | 16.6 ms |
| Navegador: `fetch` de `inventory.move` | 8.9 ms | 14.7 ms |

Lo que agrega la terminal a una pantalla con comando: unos 3 ms (SSH, el
servicio y el dibujo); a una consulta, menos de 1 ms. Una vuelta completa del
flujo Mover son unos 340 bytes hacia la pistola. Dato importante: sin
`setNoDelay` en el socket SSH, TCP junta paquetes chicos y cada pantalla
tardaba ~87 ms; por eso `servidor-ssh.ts` y `servidor-telnet.ts` lo activan.

**Pruebas** (`apps/terminal/test`, vitest con Postgres real, base
`<TEST_DATABASE_NAME>_terminal`): pantalla (ASCII, perfiles, redibujo, render
bajo 1 ms), teclas y configuración (telnet apagado de fábrica), flujos por SSH
de 20×16 contra el servidor real (recibir, acomodar, surtir con regla propia
que pide dato, contar, mover y un flujo publicado desde el Diseñador con
validaciones), paridad con la pistola del navegador (misma entrada campo por
campo recorriendo el motor como `RfRunner.tsx`), retoma tras corte, reintento
con la misma llave sin duplicar, una persona por terminal, inactividad,
perfil 16×8 por usuario SSH, telnet con NAWS, ayuda por páginas en 16×8 y el límite de intentos por pistola. El paquete depende en
desarrollo de `@almacen/server` para que `pnpm -r test` corra sus pruebas
después de las del servidor (no comparten base).

**Qué no hace.** No guarda en disco la sesión: si se reinicia el servicio, la
persona vuelve a entrar y empieza la línea (lo ya mandado está en el servidor).
No trabaja sin red como la PWA (la pistola de terminal depende del servicio;
el servicio reintenta contra el WMS). Las macros no se corren desde ninguna
pistola (están fuera de la pistola por diseño, `NOT_FROM_RF`). Todo el hardware
real (pistolas, emuladores) está **probado solo con simulador**.

## 14. Pruebas

| Qué | Dónde | Cómo se corre |
|---|---|---|
| Servidor (unidad e integración contra Postgres real) | `apps/server/test/*.test.ts` | `pnpm test` (usa `TEST_ADMIN_DATABASE_URL` y `TEST_DATABASE_NAME`) |
| Punta a punta, 5 combinaciones | `apps/e2e/tests/` | `pnpm --filter @almacen/e2e e2e` ([apps/e2e/README.md](../../../apps/e2e/README.md)) |
| Rendimiento del plan | `src/cli/bench.ts` | `pnpm bench` (`BENCH_SCALE=0.1` para versión corta) |
| Velocidad de cada comando de la pistola RF | `src/cli/bench-rf.ts`, presupuestos en `src/cli/presupuestos-rf.json` | `pnpm bench -- --rf` (solo esta parte; también corre dentro de `pnpm bench`) |
| Escalas de operación | `src/cli/bench-escalas.ts` | `pnpm bench -- --escenario tienda\|plaza\|almacen` |
| Nichos (un día de operación con excepciones) | `test/nichos.test.ts` | incluido en `pnpm test` |
| Web (utilidades) | `apps/web/src/lib/*.test.ts` | `pnpm --filter @almacen/web test` |

- `test/helpers.ts` crea una base limpia, migra, crea el rol `wms_app` sin
  `DELETE` y una organización (`createTestEnv`). Trae `run`, `query`,
  `basicWarehouse`, `makeUser`, `otherOrg` y `ledgerMatchesBalances`. Una sola
  llamada a `createTestEnv` por archivo; los archivos corren en serie.
- Toda prueba que toque algo sensible lleva su prueba negativa de permisos.
- Playwright: `desktop-chromium`, `desktop-firefox`, `tablet-webkit` (iPad),
  `mobile-chromium` (Pixel 7) y `mobile-webkit` (iPhone 14), más el proyecto
  `setup` que siembra datos.
- Bench: 10,000 movimientos simultáneos con saldos cuadrados, latencia de un
  comando RF, ola de 2,000 líneas, 50,000 artículos con 3% de errores,
  100,000 saldos en ensayo y la velocidad de cada comando de la pistola (ver
  [15.1](#151-rendimiento-velocidad-de-la-pistola-rf)); sale con código 1 si
  un criterio falla.
- Escalas: tienda (4,000 artículos, p95 < 300 ms), plaza (50 inquilinos, 20 a
  la vez, p95 < 500 ms y cero filas de otro inquilino), almacén (50,000
  artículos, 20,000 ubicaciones, 50 operadores; pantallas < 1 s, ola grande
  < 60 s).

## 15. CI

`.github/workflows/ci.yml`, en cada push y PR. Nada entra a `main` en rojo.

| Trabajo | Qué revisa |
|---|---|
| `test` | `pnpm typecheck`, `pnpm lint`, documentación generada (en `main` `pnpm docs:check`; en ramas `pnpm docs:generate`, ver [15.3](#153-documentación-que-se-genera-sola)), `pnpm docs:lectura` (README por paquete, AGENTS.md, llms.txt y resúmenes, ver [docs/lectura.md](../../lectura.md)), `pnpm docs:enlaces`, `pnpm docs:diagramas`, `pnpm test`, `pnpm build` |
| `e2e` | Playwright en Chromium, WebKit y Firefox, celular, tableta y escritorio; sube el reporte si falla |
| `security` | `pnpm audit --prod --audit-level high`, gitleaks (secretos) y semgrep (TypeScript, Node, secretos, inyección SQL) |
| `rendimiento` | `pnpm bench` con los tamaños completos; la latencia de RF solo se informa (ver abajo) |
| `respaldo` | Siembra la demo, `pg_dump`, restaura con `scripts/restaurar-respaldo.sh` en una base nueva y compara conteos |
| `instalacion` | `scripts/probar-instalacion.sh`: los pasos de Docker del README, cronometrados (falla arriba de 30 min) |
| `docker` | Construye la imagen |

**Latencia de RF en el CI.** La meta del plan es una mediana menor a 100 ms al
mover inventario con 50 operadores a la vez. El servidor gratuito de GitHub es
unas 3.5 veces más lento que un servidor real, así que ahí da alrededor de
200 ms. Por eso el CI corre la prueba con `BENCH_LATENCIA_INFORMATIVA=1`: las
filas de latencia (la de mover y las de cada comando de la pistola, ver 15.1)
se miden y se publican como "NO (informativa)" si no llegan, pero no frenan el
paso a `main`. Las de corrección (saldos cuadrados, sin errores, ola, ensayos)
sí lo frenan. La meta se comprueba en un equipo
parecido al de producción (4 CPU o más) con:

```bash
pnpm bench   # sin BENCH_LATENCIA_INFORMATIVA, todas las filas cuentan
```

En diciembre de 2026, en una máquina de 4 CPU, dio una mediana de 71 a 86 ms.

**¿Rust o menos viajes a la base?** En `native/` hay un prototipo que compara
el `inventory.move` de entonces (12 idas y vueltas a la base) con el mismo caso
común escrito en Rust y con una sola llamada a una función PL/pgSQL, con una
prueba de paridad que exige que todos dejen la base igual. Resultado: lo que
pesa son los viajes, no el lenguaje; con un solo viaje, Node y Rust quedan
dentro del ruido y el límite pasa a ser el CPU de Postgres. Números y decisión
en el [ADR 0009](../../adr/0009-rust-rutas-calientes.md). La función ya está
conectada al servidor (migración 200, ver
[15.2](#152-camino-rápido-de-mover-una-llamada-a-la-base)); el prototipo se
queda como evidencia. Cómo repetir su medición en
[native/README.md](../../../native/README.md):

```bash
cd native/rust && cargo build --release && cd ../../apps/server
BENCH_DATABASE_NAME=almacen_bench_rust pnpm exec tsx ../../native/bench/paridad.ts
BENCH_DATABASE_NAME=almacen_bench_rust pnpm exec tsx ../../native/bench/medir.ts
```

`.github/workflows/capturas.yml` toma las capturas de los manuales y las deja
en la rama `capturas` (ver [18](#18-capturas-para-los-manuales)).

### 15.1 Rendimiento: velocidad de la pistola RF

En piso lo que más se nota es cuánto tarda la pistola en contestar después de
cada escaneo. `src/cli/bench-rf.ts` lo mide comando por comando, encadenando
un día de trabajo en un almacén propio (`R1`, 1,500 ubicaciones de almacenaje,
400 de surtido, 400 artículos) con **50 operadores reales** (usuarios con rol
`operator`):

abrir recepción → recibir → siguiente tarea → acomodar → mover → armar
tarima → mover tarima completa → reabastecer → surtir → abrir caja → empacar →
cerrar caja → subir al camión → contar.

De cada comando publica:

- **Consultas** e **idas y vueltas** a la base (las consultas que se mandan
  juntas sin esperar respuesta cuentan como una sola ida y vuelta). Este número
  no depende de la máquina: sirve para comparar antes y después de un cambio.
- **p50 y p95 en vacío** (un operador solo) y **con 50 a la vez**.
- **CPU de Node** durante la carga (100% = un núcleo completo).

Cómo correrlo:

```bash
pnpm --filter @almacen/server bench -- --rf                 # solo esta parte
BENCH_RF_SALIDA=rf.json pnpm --filter @almacen/server bench -- --rf   # guarda las medidas en JSON
BENCH_RF_VER=pick.confirm pnpm --filter @almacen/server bench -- --rf # imprime cada consulta de un comando, con su tiempo
```

**Presupuestos.** Están en `src/cli/presupuestos-rf.json`: por defecto p50 en
vacío ≤ 50 ms (p95 ≤ 100) y p50 con 50 a la vez ≤ 100 ms (p95 ≤ 300). Dos
comandos tienen presupuesto propio, con su porqué escrito en el archivo:
recibir una línea (calcula la sugerencia de acomodo; ≤ 250 ms con 50 a la vez)
y armar tarima (≤ 200 ms). En el CI estas filas solo informan; las de
corrección (todos los comandos terminan bien y el libro de inventario cuadra)
sí frenan.

**Medición del 23 de diciembre de 2026.** Máquina: 4 CPU (Intel Xeon a
2.1 GHz), 16 GB, Linux, Postgres 16 en el mismo equipo, Node 22; un solo
proceso de Node; otros procesos compartían la máquina. Promedio de dos
corridas a tamaño completo (40 muestras en vacío y 350 con 50 a la vez por
comando). Tiempos en milisegundos.

| Pantalla | Comando | Consultas | Idas y vueltas | Vacío p50 | Vacío p95 | 50 a la vez p50 | 50 a la vez p95 | CPU de Node | Cumple |
|---|---|---|---|---|---|---|---|---|---|
| Recibir (abrir) | `receipt.open` | 15 | 11 | 3 | 4 | 43 | 65 | 118% | sí |
| Recibir | `receipt.receive_line` | 39 | 25 | 21 | 26 | 216 | 265 | 70% | sí (presupuesto propio) |
| Siguiente tarea | `task.next` | 13 | 9 | 5 | 8 | 47 | 62 | 84% | sí |
| Acomodar | `putaway.confirm` | 26 | 14 | 6 | 8 | 69 | 91 | 111% | sí |
| Mover | `inventory.move` | 26 | 12 | 3 | 4 | 58 | 79 | 124% | sí |
| Armar tarima | `lpn.build` | 42 | 24 | 16 | 25 | 154 | 184 | 76% | sí (presupuesto propio) |
| Mover tarima completa | `lpn.move` | 32 | 17 | 6 | 9 | 84 | 109 | 98% | sí |
| Reabastecer | `replenish.confirm` | 26 | 14 | 4 | 6 | 68 | 103 | 114% | sí |
| Surtir | `pick.confirm` | 34 | 20 | 9 | 12 | 124 | 158 | 99% | **no** (p50 124 con 50 a la vez) |
| Empacar (abrir caja) | `pack.open` | 11 | 7 | 3 | 4 | 27 | 40 | 95% | sí |
| Empacar | `pack.add` | 18 | 14 | 4 | 5 | 48 | 65 | 101% | sí |
| Empacar (cerrar caja) | `pack.close` | 21 | 12 | 8 | 14 | 65 | 86 | 89% | sí |
| Cargar camión | `load.scan` | 18 | 11 | 8 | 11 | 69 | 90 | 68% | sí |
| Contar | `count.submit` | 19 | 15 | 5 | 6 | 62 | 79 | 88% | sí |

Cómo leerla:

- **En vacío todos cumplen con amplio margen** (el más lento, recibir, 21 ms).
- **Con 50 a la vez manda la CPU.** El proceso de Node llega a un núcleo
  completo (columna CPU de Node) y Postgres usa los otros tres. Por eso
  surtir queda en 124 ms. Lo siguiente a probar para 50 operadores o más es
  dar más CPU: Postgres en otro equipo, o dos instancias del servidor detrás
  del proxy (las migraciones ya tienen candado para eso). Ninguna de las dos
  se ha medido todavía.
- Las idas y vueltas importan menos en la misma máquina (cada una cuesta
  décimas de milisegundo) y mucho más con la base en otro equipo (cada una
  cuesta lo que tarde la red, de 0.5 a 2 ms en una red local).

**Qué se optimizó (diciembre de 2026)**, sin cambiar reglas ni mensajes:

| Comando | Consultas | Idas y vueltas | 50 a la vez p50 / p95 |
|---|---|---|---|
| `receipt.receive_line` | 116 → 39 | 104 → 25 | 358 / 415 → 216 / 265 |
| `pick.confirm` | 35 → 34 | 24 → 20 | 145 / 219 → 124 / 158 |
| `lpn.build` | 47 → 42 | 40 → 24 | 162 / 196 → 154 / 184 |
| `count.submit` | 29 → 19 | 26 → 15 | 77 / 97 → 62 / 79 |
| `load.scan` | 20 → 18 | 17 → 11 | 81 / 107 → 69 / 90 |
| `pack.close` | 23 → 21 | 20 → 12 | 73 / 90 → 65 / 86 |
| `lpn.move` | 33 → 32 | 21 → 17 | 87 / 107 → 84 / 109 |
| `pack.add` | 21 → 18 | 18 → 14 | 51 / 66 → 48 / 65 |

- **Configuración multinivel por transacción** (`core/config.ts`): los
  niveles de un artículo (artículo-almacén, clases, familias, dueño) salen de
  una consulta en vez de cuatro, y los valores guardados se leen por nivel y
  no por llave: los generales una vez por comando y los de cada artículo o
  ubicación una vez. Los comandos que cambian ajustes, clases, familias o
  artículo-almacén llaman a `forgetConfigCache(ctx.tx)`.
- **Lecturas independientes juntas** (`Promise.all`) en sugerencia de
  acomodo, surtido, LPN, cierre de caja, carga y peso esperado. Cuando el
  orden de los errores importa se usa `core/settle.ts`: cada lectura guarda su
  error y se lanza en el orden de siempre. Un `FOR UPDATE` siempre se manda
  primero (`.execute()`), para que las lecturas de atrás vean la fila ya
  bloqueada.
- **Una vez por comando**: almacén (`warehouseForCommand`), artículo
  (`itemForCommand`) y la recepción sin candado se leen una sola vez aunque
  los pidan el alcance, la aprobación y el handler.
- **Cierre de ola sin fila**: antes, con menos de 500 tareas abiertas, cada
  surtido bloqueaba la ola y los 50 surtidores hacían fila. Ahora se revisa
  otra vez después del commit (`core/after-commit.ts`): el último en confirmar
  ya ve las tareas de los demás y la cierra. En ensayo o importación se
  conserva el candado.
- **Reglas propias** se leen en la primera ida y vuelta del comando (bus).
- **Índices** (migración 160): surtidos recientes por almacén para la clase
  ABC del acomodo, y ajustes generales por organización.

Para medir un cambio: correr `pnpm bench -- --rf` antes y después en la misma
máquina, sin otros procesos pesados, y comparar primero las columnas de
consultas e idas y vueltas (no dependen de la máquina) y luego los tiempos.

### 15.2 Camino rápido de mover (una llamada a la base)

`inventory.move` es el comando más usado en piso. Desde la migración 200, el
caso común (sin lote, serie, bloqueos ni reglas especiales) se registra con
**una sola llamada** a la función `wms.mover_rapido()`, dentro de la misma
transacción del bus. El bus no cambia: valida la entrada, revisa permisos,
almacén y usuario, abre la bitácora con su llave de idempotencia y al final
la cierra.

```
bus (zod, permiso, almacén, bitácora)
  └─ handler de inventory.move (modules/inventory.ts)
       ├─ moverRapido() (core/mover-rapido.ts)
       │    1. revisa sin ir a la base: interruptor, ensayo, lote/serie/dueño
       │       escaneado, reglas de destino en código, reglas propias
       │    2. SELECT wms.mover_rapido(...)          ← 1 ida y vuelta
       │         ├─ caso común: escribe saldos, movimiento y evento
       │         └─ si no: {"normal": "<motivo>"} sin escribir nada
       └─ si el motivo dice "camino normal": applyMovement de siempre
```

- **Mismo resultado siempre.** Si algo se sale de lo común, la función no
  intenta imitarlo: responde el motivo y el handler sigue por `applyMovement`,
  que da el resultado o el mensaje de error de siempre. Lo más complicado
  (temperatura, peligrosos, peso, volumen, medidas, rack, grupos, reglas
  propias, normas de seguridad) va siempre por el camino normal. La migración
  280 reemplazó las funciones de la 200: una sola medida ya cuenta como
  límite físico, cualquier ubicación de rack también, y el motivo
  "normas de seguridad por ubicación" aparece cuando la organización configuró
  una (sección 6.5).
- **Interruptor:** el ajuste `inventory.move_fast_path` (organización o
  almacén, encendido por defecto). Apagado, mover hace exactamente lo de antes
  y no cuesta ninguna consulta de más. Para apagarlo en un almacén:

  ```bash
  # comando setting.set
  { "key": "inventory.move_fast_path", "scopeKind": "warehouse", "scopeCode": "CEDIS1", "value": false }
  ```
- **Pruebas que lo cuidan** (corren con toda la suite del servidor):
  - `test/mover-paridad.test.ts`: dos copias idénticas de la base, una con el
    camino rápido apagado y otra encendido, con los mismos pasos (310
    movimientos comunes y más de 50 casos especiales, uno o más por cada motivo,
    incluidos los de las normas de seguridad de la migración 280).
    Exige el mismo resultado o error en cada paso, el camino esperado y la
    base idéntica al final (saldos, libro, bitácora, eventos, fallas y
    auditoría).
  - `test/mover-guardia.test.ts`: falla si alguien cambia una validación de
    mover en TypeScript (`applyMovement`, `core/location-rules.ts`,
    `core/owner-scope.ts`, `core/custom-rules.ts`, `core/storage-groups.ts`,
    búsquedas del handler) sin revisarla para el camino rápido.

**Cómo agregar o cambiar una regla de mover** (el encabezado de
`src/core/mover-rapido-reglas.ts` lo explica con más detalle):

1. Haz el cambio en TypeScript, como siempre.
2. Corre `pnpm exec vitest run test/mover-guardia.test.ts`: te dice qué
   función cambió y su huella nueva.
3. Decide cómo la atiende el camino rápido. Lo más sencillo y siempre
   correcto es mandar ese caso al camino normal: en una migración nueva,
   reemplaza (`CREATE OR REPLACE`) `wms.mover_rapido_hechos` y
   `wms.mover_rapido_motivo` copiándolas de la migración más nueva que las
   tenga (hoy la 280) y agrega la
   condición con un motivo propio. Si la regla no puede pasar al mover (por
   ejemplo, solo aplica al recibir), basta con declararla como `no_aplica`.
4. Declárala en `REGLAS_MOVER` y copia la huella nueva en
   `FUNCIONES_VIGILADAS`.
5. Agrega un paso que la dispare en `test/mover-paridad.test.ts` y corre las
   dos pruebas.

**Medición del 23 de diciembre de 2026** (misma máquina de 4 CPU que arriba,
compartida con otros procesos; `pnpm bench` completo, primero con
`BENCH_CAMINO_RAPIDO=0` y enseguida encendido):

| Medida | Apagado (como antes) | Encendido |
|---|---|---|
| 10,000 movimientos con 50 a la vez | 615 por segundo | 925 por segundo |
| Mediana / p95 de mover con 50 a la vez | 78 / 111 ms | 51 / 77 ms |
| bench-rf: consultas / idas y vueltas | 26 / 12 | 10 / 6 |
| bench-rf con 50 a la vez p50 / p95 | 85 / 109 ms | 55 / 73 ms |
| bench-rf: CPU de Node con 50 a la vez | 121% | 73% |
| bench-rf en vacío p50 / p95 | 7 / 10 ms | 9 / 12 ms |

La fila "en vacío" sale peor por cómo mide: el pool de 60 conexiones se usa
por turno y cada una de las 45 muestras cae en una conexión donde la función
no había corrido, que paga una sola vez compilarla y planearla (5 a 9 ms). Ya
caliente, uno tras otro, mover tarda 3.5 a 4 ms contra 6 a 8 ms del camino
normal. Para comparar en tu equipo:

```bash
BENCH_CAMINO_RAPIDO=0 pnpm --filter @almacen/server bench -- --rf   # apagado
pnpm --filter @almacen/server bench -- --rf                          # encendido
```

Detalle, el porqué de cada decisión y lo que podría seguir: [ADR 0009,
actualización](../../adr/0009-rust-rutas-calientes.md#actualización-ola-6-se-conectó-la-función-sql-de-mover).

### 15.3 Documentación que se genera sola

**Qué se genera solo.** `pnpm docs:generate` (`apps/server/src/cli/docs.ts`)
escribe, desde el código, `docs/MAPA.md`, `docs/openapi.json`, la carpeta
`docs/referencia/` completa (una página por módulo con cada comando y
consulta, su entrada con tipos y ejemplo, permiso, aprobación, si es
destructivo y los errores que se ven en su código; el catálogo de ajustes;
permisos y roles por defecto; tablas y columnas con diagramas
entidad-relación por área, leídas de una base temporal recién migrada; los
eventos de la outbox y el contrato de equipos), `docs/CAMBIOS.md` (desde los
mensajes de commit, agrupados por día) y la tabla de pasos de la pistola del
manual de usuario, más `MAPA-DEL-REPO.md` y `llms.txt` en la raíz (lectura
rápida, ver [docs/lectura.md](../../lectura.md)). Todo lleva el aviso "no editar a mano" y GitHub lo marca
como generado (`.gitattributes`). En cada push a una rama que no sea `main` ni
`capturas`, el flujo `.github/workflows/docs.yml` lo regenera y, si cambió,
hace el commit `docs: regenerada` en esa misma rama (con el token del flujo,
que no dispara otros flujos, así que no hay ciclo); por eso, después de un
push, haz `git pull` antes de seguir. En `main` no se escribe nada: el
trabajo `test` corre `pnpm docs:check`, que falla si algo quedó viejo, si
sobra una página o si un comando, consulta o ajuste no tiene descripción (el
mensaje dice cuál). La descripción de cada tabla sale de su `COMMENT ON TABLE`
(migración 210); una tabla nueva lleva el suyo en su misma migración. Para
generar en tu máquina necesitas Postgres (`TEST_ADMIN_DATABASE_URL` o
`DOCS_ADMIN_DATABASE_URL`) y la historia de git; si dos ramas chocan en un
archivo generado al unirlas, no lo resuelvas a mano: corre
`pnpm docs:generate` y súbelo.

**Qué sigue siendo escrito a mano.** Los manuales (usuario, administración,
técnico, accesibilidad y equipos), las guías de `docs/procesos/`,
`integraciones.md`, `migracion.md`, los ADR, `AGENTS.md`, los README de cada paquete y los índices
explican el porqué, el paso a paso y las decisiones; eso no sale del código.
Cuando un cambio toca un flujo, actualiza su manual en el mismo commit y
usa la referencia generada (o el diff de `docs/referencia/` que trae tu
cambio) para ver qué nombres, campos, permisos o ajustes cambiaron.
`CAMBIOS.md` cambia con cada commit, así que el flujo no sube un commit solo
por él: se pone al día junto con el siguiente cambio de documentación, y
`docs:check` acepta la versión hecha antes del último commit que lo tocó
(ese commit no puede listarse a sí mismo).

## 16. Respaldo, restauración y operación

```mermaid
flowchart TD
  A(["pg_dump -Fc diario"]) --> B["respaldo-externo.sh: cifra con age<br/>y sube a S3 con Object Lock"]
  P(["WAL archivado: PITR"]) --> Q["restaurar-a-un-instante.sh"]
  B --> C["verificar-respaldo-externo.sh<br/>desde otra máquina"]
  C --> D["restaurar-respaldo.sh en una<br/>base nueva, nunca encima"]
  Q --> E
  D --> E["pnpm check: cadena, saldos<br/>y mínimo privilegio"]
  E --> F{"¿Todo OK?"}
  F -->|sí| G(["Respaldo confiable"])
  F -->|no| H(["No confíes en esa copia:<br/>OPERACION.md"])
```

Todo lo de producción (respaldos con el perfil `backup` de Docker Compose,
restaurar en una base nueva, actualizar, monitorear, rotar llaves y contraseñas
y recuperarse de un incidente) está en [docs/OPERACION.md](../../OPERACION.md).
Lo esencial para quien mantiene el código:

- `pg_dump -Fc` respalda todo: datos, cola, outbox y auditoría.
- `scripts/restaurar-respaldo.sh <archivo> <base nueva>` nunca escribe sobre
  una base existente y termina corriendo `check`.
- Las migraciones corren solas al arrancar (`MIGRATE_ON_START`, por defecto sí)
  con un candado de Postgres para que dos instancias no migren a la vez.
- Respaldo externo: `scripts/respaldo-externo.sh` (imagen `docker/backup/Dockerfile`,
  servicio `backup-externo`) cifra con la llave pública de age y sube a S3 con
  Object Lock; `scripts/verificar-respaldo-externo.sh` lo baja, descifra y
  restaura desde otra máquina. PITR: `docker-compose.pitr.yml` (archivado de
  WAL) y `scripts/restaurar-a-un-instante.sh`; `scripts/prueba-pitr.sh` es la
  prueba de punta a punta que corre el CI (trabajo `pitr`).

### 16.1 Defensa si alguien entra al servidor

```mermaid
flowchart TD
  A(["Atacante con la conexión de la app"]) --> B{"¿Qué intenta?"}
  B -->|DELETE, TRUNCATE, DROP,<br/>desactivar disparadores| C(["42501: sin privilegio"])
  B -->|muchas acciones destructivas<br/>con una cuenta robada| D(["Usuario congelado y alerta"])
  B -->|cifrar o borrar el disco| E["Respaldo fuera del servidor<br/>inmutable y cifrado"]
  E --> F(["Restaurar a un instante<br/>antes del ataque"])
  B -->|reusar una firma de integración| G(["Firma ya usada: se rechaza"])
```

El modelo de amenazas por nivel de acceso está en [docs/seguridad.md](../../seguridad.md).
Para quien mantiene el código:

- **Mínimo privilegio en la base.** `db/migrate.ts` › `grantAppRole` deja al
  rol de la app (`APP_DB_ROLE`, por defecto `wms_app`) con `SELECT, INSERT,
  UPDATE` y nada más: sin `DELETE`, `TRUNCATE`, `TRIGGER`, `REFERENCES` ni
  `CREATE` en los esquemas. Como no es dueño de ninguna tabla, no puede `DROP`,
  `ALTER` ni desactivar triggers. `core/privilegios-db.ts` lo revisa (lo usan
  `cli/check.ts` y `GET /api/doctor`) y `test/seguridad-ataques.test.ts` intenta
  cada ataque con la conexión de la app y espera el error `42501`.
- **Actividad anormal.** `core/anomalias.ts` define los umbrales (ajustes
  `security.anomaly_*`), cuenta en `wms.command_log` y en `wms.security_event`
  (migración 170: entradas fallidas y exportaciones, solo agregar) y crea
  alerta + evento `security.anomaly`. Corre cada minuto con `registerPeriodic`
  (`modules/security.ts`). Un comando nuevo que archive o cambie permisos entra
  solo si sigue la convención de nombres (`*.archive`, `user.*`, `role.*`,
  `apikey.*`, `setting.*`); si no, agrégalo a `COMMAND_PATTERNS`.
- **Integraciones.** La firma HMAC se compara con `safeEqual` (tiempo
  constante), con ventana de 5 minutos, y una firma ya usada no se acepta con
  otro `message_id` (`inbox_message.signature_sha256`, índice único).
- **MFA.** `security.mfa_required_roles` acepta `"*"` (cualquiera con todos
  los permisos); `me.mfa_begin` pide el código actual si ya hay MFA.

### 16.2 Observabilidad

Registros (logs), trazas, rastreo de errores y métricas, sin servicios
pagados obligatorios: todo funciona solo con la app y Postgres, y cada pieza
externa (colector OpenTelemetry, Prometheus, Grafana, Sentry o GlitchTip) se
enciende con una variable. El código vive en `apps/server/src/obs/`.

**Qué había antes y qué se agregó (ola 7).** Antes ya existían la bitácora de
comandos (`wms.command_log`), las fallas (`wms.command_failure`), la auditoría
encadenada (`wms.audit_log`), los eventos de seguridad (`wms.security_event`),
la bitácora de equipos (`wms.device_journal`), las entregas de webhooks
(`wms.webhook_delivery`), `GET /api/doctor` y `pnpm check`. Lo que faltaba:
los errores inesperados solo salían con `console.error` (sin formato ni
contexto), no había un código para unir la petición con su comando, sus
eventos y sus trabajos, los errores de la web, la pistola y el gateway no
llegaban al servidor, y no había métricas.

```mermaid
flowchart LR
  W(["Web o pistola"]) -->|"POST /api/commands/..."| M["observeHttp: abre la traza<br/>y responde x-trace-id"]
  M --> B["Bus: pasos medidos<br/>preparar, handler, commit"]
  B -->|"set_config wms.trace_id"| DB[("command_log, command_failure,<br/>outbox_event, job: trace_id")]
  DB --> K["Worker: el trabajo sigue<br/>la misma traza"]
  B --> L["Registro JSON<br/>(stdout)"]
  B --> E["error_group<br/>(si falló)"]
  W -->|"error del navegador<br/>POST /api/client-errors"| E
  G(["Gateway"]) -->|"POST /api/devices/errors"| E
  B --> R["Pasos en memoria<br/>(view.trace)"]
  R -.->|"si OTEL_EXPORTER_OTLP_ENDPOINT"| O(["Colector OpenTelemetry"])
  E -.->|"si SENTRY_DSN"| S(["Sentry o GlitchTip"])
  P(["Prometheus"]) -->|"GET /metrics"| X["metricas.ts"]
```

**Registro JSON (`obs/log.ts`).** Una línea JSON por suceso en la salida
estándar (errores y avisos a stderr), lista para Docker, systemd, Loki o
CloudWatch. Campos: `time`, `level`, `msg`, `traceId` y, según el suceso,
`orgId`, `user` (id interno), `command`, `ms`, `result` y `code`. Sucesos:
`comando` (uno por comando: los que salen bien en debug, los rechazados en
info, las fallas en error), `comando_lento` (info, el que tardó
`LOG_SLOW_COMMAND_MS` o más, 500 por defecto), `consulta` (debug), `peticion`
(debug si salió bien, info si fue rechazo, error si fue falla), `trabajo`,
`error_inesperado`, `worker_fallo`. Por qué los que salen bien van en debug:
una línea por cada escaneo de cada pistola le costó al servidor hasta 14 % con
50 operadores a la vez (medido con `pnpm bench --rf`); las métricas sí los
cuentan todos. Las entradas de los comandos **no** se
registran (pueden traer datos de clientes). Todo pasa por `redact()`: oculta
campos con nombre sensible (contraseña, token, cookie, correo, teléfono,
dirección, tarjeta…) y, dentro de los textos, tokens `Bearer`, llaves `aa_`,
tokens de equipo `aad_`, llaves `sk-`, correos y contraseñas en URLs.
Variables: `LOG_LEVEL` (`debug`, `info`, `warn`, `error`, `silent`; por
defecto `info`, en las pruebas `silent`) y `LOG_FORMAT` (`json` o `texto`).

**Trazas (`obs/trace.ts`).** Cada petición HTTP tiene un código de rastreo de
32 caracteres hexadecimales (formato W3C) que viaja en `AsyncLocalStorage`:

- Se devuelve en el encabezado `x-trace-id` de **toda** respuesta y en el
  cuerpo de los errores (`error.traceId`). La web lo muestra como
  "Código de rastreo: 4f3a9c1e" (los primeros 8; el completo se copia al
  tocarlo), y la pistola lo pone bajo el error sin que la voz lo lea.
- Si quien llama manda `traceparent` (W3C) o `x-trace-id` válido, se continúa
  esa traza; un valor raro se ignora.
- El bus fija `wms.trace_id` en la misma consulta que fija la organización (no
  cuesta otro viaje a la base). Las columnas `trace_id` de `command_log`,
  `command_failure`, `outbox_event` y `job` lo toman solas con su `DEFAULT`
  (migración 240), incluida la función SQL del camino rápido de mover.
- El worker corre cada trabajo dentro de la traza que trae `job.trace_id`; las
  entregas de webhooks heredan la del evento y mandan `traceparent` y
  `x-trace-id` al sistema que recibe.
- Pasos medidos (spans): la petición, `comando <nombre>`, `preparar` (validar,
  permisos, bitácora), `handler <nombre>`, `subcomando <nombre>` (`ctx.call`),
  `commit`, `después del commit`, `consulta <nombre>` y `trabajo <tipo>`. Se
  guardan en memoria las últimas `TRACE_BUFFER_SIZE` trazas (1000) para
  `view.trace`. Con `OTEL_EXPORTER_OTLP_ENDPOINT` además se mandan en lotes a
  un colector por OTLP/HTTP con JSON (`obs/otlp.ts`, sin paquetes de
  OpenTelemetry; también `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`,
  `OTEL_EXPORTER_OTLP_HEADERS` y `OTEL_SERVICE_NAME`). Si el colector no
  contesta, los lotes se tiran sin frenar a nadie.

**Rastreo de errores (`obs/errores.ts`, tabla `wms.error_group`).** Cada error
se agrupa por su huella: origen, código, lugar (comando, pantalla o equipo),
mensaje sin números, ids ni textos entre comillas, y el primer renglón de la
pila sin número de línea ni el hash de los archivos de la web. El grupo guarda
conteo, primera y última vez, los últimos 5 códigos de rastreo, el último
usuario y la versión. Niveles: `error` (fallas: 500, excepción en la web,
equipo caído, trabajo agotado) y `aviso` (rechazos de negocio de un comando:
sin saldo, sin permiso, dato inválido). Orígenes:

| Origen | Quién lo manda |
|---|---|
| `servidor` | El bus (`obs/comandos.ts`) por cada comando fallido; `app.onError` por fallas fuera de un comando; los trabajos después del commit |
| `worker` | Un trabajo en su último intento; una parte del worker que falla (a lo más uno cada 5 minutos) |
| `web`, `pistola` | `apps/web/src/lib/errores.ts`: errores no atrapados del navegador y fallas 500 de la API, por `POST /api/client-errors` (solo con sesión, `CLIENT_ERROR_RATE_PER_MINUTE` por IP, 30 por defecto, 16 KB máximo, ruta sin `?consulta`) |
| `gateway` | `apps/gateway`: cada `ERROR` del registro, por `POST /api/devices/errors` con el token del equipo (el mismo mensaje una vez por minuto, 30 por minuto) |

La escritura nunca frena al usuario: va sin esperar y una ráfaga del mismo
error se suma en una sola escritura. Mensaje y pila se limpian con
`redactText` antes de guardarse. Si un grupo resuelto vuelve a pasar, se
reabre solo. Opcional: con `SENTRY_DSN` (Sentry o GlitchTip, que es libre y
usa el mismo formato) los de nivel `error` también se mandan ahí, a lo más uno
por huella por minuto, solo con ids internos.

Consultas y comando (`modules/observabilidad.ts`; permisos `support.view` y
`support.resolve`, rol por defecto `support` "Soporte técnico"; los mensajes
técnicos no se abren a `view.*` a propósito):

- `view.errors` ({ level, source, search, includeResolved, sinceHours, limit })
  → grupos con `trace_id`, `where`, `username`, `message`, `count`,
  `first_seen_at`, `last_seen_at`. Los errores sin organización solo los ve
  quien tiene `*`.
- `view.trace` ({ traceId }, completo o sus primeros 8 caracteres) →
  `commands`, `failures`, `events`, `jobs`, `errors` y `steps` (nombre, inicio
  y duración en ms). Los pasos en memoria solo se muestran si la base confirma
  que el código es de esa organización.
- `error.resolve` ({ fingerprint, note }).

**Métricas (`obs/metricas.ts`, `GET /metrics`).** Formato de texto de
Prometheus, sin paquetes. Con `METRICS_TOKEN` exige `Authorization: Bearer`;
sin token solo contesta a la misma computadora o a una IP privada que no venga
por un proxy (`METRICS_ENABLED=false` lo apaga). En producción `GET
/api/doctor` avisa si falta el token. Métricas:

| Métrica | Qué mide |
|---|---|
| `wms_command_duration_seconds{command,result}` | Histograma por comando (1 ms a 10 s); `result` = ok, error, replayed, dry_run, pending_approval |
| `wms_command_errors_total{command,code}` | Comandos fallidos por código |
| `wms_query_duration_seconds{query,result}` | Histograma de las consultas |
| `wms_http_requests_total{method,status}` | Peticiones por clase (2xx, 4xx, 5xx) |
| `wms_errors_total{source,level}` | Errores rastreados por origen |
| `wms_outbox_pending`, `wms_outbox_oldest_seconds` | Cola de la outbox y edad del evento más viejo |
| `wms_jobs{status}`, `wms_jobs_finished_total{kind,result}` | Trabajos en cola o corriendo, y terminados |
| `wms_worker_runs_total{loop,result}`, `wms_worker_last_ok_timestamp_seconds{loop}` | Vueltas del worker y la última buena de cada parte |
| `wms_error_groups_open`, `wms_database_up` | Errores sin resolver en 24 h y si la base contesta |
| `process_resident_memory_bytes`, `process_uptime_seconds`, `nodejs_eventloop_delay_p99_seconds` | Memoria, tiempo arriba y retraso del ciclo de eventos |

Un nombre de comando o consulta que no existe se cuenta como `desconocido`
para que nadie cree series inventadas. Ninguna etiqueta lleva datos de
personas.

**Perfil `observabilidad` de Docker Compose** (apagado por defecto):
`docker compose --profile observabilidad up -d` levanta un colector
OpenTelemetry (`docker/observabilidad/otel-collector.yaml`), Jaeger para ver
las trazas, Prometheus (`prometheus.yml`, lee `app:8080/metrics`) y Grafana con
el tablero "almacen-abierto" ya cargado (comandos por minuto, latencia p95 por
comando, errores por código y por origen, outbox, trabajos, worker y retraso
del servidor). Define `OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318`
y `GRAFANA_ADMIN_PASSWORD` en `.env`. Los puertos (3000, 9090, 16686) solo
escuchan en `127.0.0.1`. Las imágenes van con versión fija; las de este perfil
no se prueban en el CI.

**Costo en la velocidad.** Un comando que sale bien no hace ningún viaje de
más a la base: el código va en la consulta que ya fijaba la organización. Se
agregan unos cuantos pasos en memoria y la suma en el histograma; la línea de
registro solo se arma en nivel debug o si el comando fue lento. Un comando que
falla hace una escritura más en `error_group`, sin esperarla. Medido con
`pnpm bench --rf` (14 comandos de la pistola, misma computadora, ola 7): las
mismas consultas y las mismas idas y vueltas que antes en los 14 comandos, y
la latencia entre 3 y 5 % arriba en las corridas más parecidas (por ejemplo
`inventory.move` en vacío 12.1 contra 10.6 a 12.1 ms, con 50 a la vez p50 67
contra 60 a 65 ms), dentro del ruido de esa máquina, que entre dos corridas
sin cambios varió hasta 15 %. Con la línea por comando en nivel info el costo
subía a 7 a 14 % con 50 a la vez: por eso va en debug.

**Para quien agrega código.** Usa `logger` de `obs/log.ts`, nunca
`console.log` en el servidor; mide un paso con `span('nombre', attrs, fn)`; un
error que debe verlo soporte va con `trackError(sql, {...})`. Las pruebas
están en `apps/server/test/observabilidad.test.ts`.

### 16.3 Asistente de IA: lista permitida, confirmación y bloqueos

El asistente (chatbot) es una puerta más al sistema, así que tiene sus
propios candados además de los del bus. Detalle para usuarios y tabla por
rol en [el manual del chatbot](../chatbot.md#seguridad-qué-puede-y-qué-no-por-rol).

- **Lista permitida, no lista de bloqueados.** `apps/server/src/modules/ai-seguridad.ts`
  declara `CHAT_COMMANDS` (cada comando con su uso: `propone`, `ensayo` o
  `interno`), `SCENARIO_COMMANDS` (solo para planes de escenarios, que se
  deshacen) y `CHAT_QUERIES`. `NUNCA` es una segunda red (prefijos como
  `user.`, `role.`, `setting.`, `import.`, `safety_exception.`, `device.`,
  `flow.publish`) que gana sobre todo. `revisarComando(services, nombre, uso)`
  también rechaza lo destructivo y lo que devuelve secretos. Un comando nuevo
  no entra al chat hasta que alguien lo agrega a la lista; la prueba
  `test/chatbot-seguridad.test.ts` revisa que la lista no choque con `NUNCA`.
- **Usuario real.** Toda lectura es `runQuery(sql, registry, actor, …)` y
  toda ejecución es `bus.execute(actor, …)` o un ensayo con `dryRun`, siempre
  con el actor de la persona (permisos, alcance, RLS por organización y
  dueño, aprobaciones). Solo actores `kind = 'user'` usan el chat.
- **Confirmación.** `saveProposal` guarda en `wms.ai_chat_log.proposal` la
  huella SHA-256 de un token aleatorio de 32 bytes (`tokenHash`), la huella
  del contenido (`contentHash` de organización, persona, comando y entrada
  con llaves ordenadas) y `expiresAt`. La pantalla recibe el token una vez.
  `confirmProposal` acepta solo `{ proposalId, token, confirmText }`
  (`.strict()`), y revisa dueño, token (`timingSafeEqual`), huella, lista
  permitida, ensayo, vencimiento y uso previo bajo
  `pg_advisory_xact_lock(hashtextextended('chat:<id>', 0))`. Los planes de
  escenarios siguen las mismas reglas (`runScenarioPlan`).
- **Datos como datos.** `asData()` envuelve lo leído en `<datos>` y escapa
  `<`; el paso que propone comandos no recibe datos de la base. También
  `explainErrorAi` y `suggestMappingAi` envuelven el error y las columnas que
  vienen de afuera.
- **Topes.** `conTopes()` limita cada turno a 4 llamadas al modelo, 100 000
  caracteres de entrada y 60 000 de respuesta. Cuotas por persona (minuto y
  día) y organización en `checkLimits`; mensaje máximo de 8000 caracteres.
  Las rutas `/api/ai/*` pasan por `guardedAi` con las mismas reglas.
- **Secretos.** `sinSecretos()` quita el valor de cualquier variable de
  entorno cuyo nombre parezca secreto (`KEY`, `SECRET`, `TOKEN`,
  `PASSWORD`…) y lo que reconoce `redactText()` de `obs/log.ts`; se aplica a
  respuestas, errores y a cada fila de la bitácora (menos `proposal`, que es
  lo que se ejecutará y se protege con su huella).
- **Bitácora.** Cada bloqueo es una fila `kind = 'bloqueo'` (migración 300)
  con `result.motivo` y `result.detalle`. Para revisar intentos:
  `view.ai_chat_log` con `{ "kind": "bloqueo" }`.

Para que el asistente pueda proponer un comando nuevo: agrégalo a
`CHAT_COMMANDS` con su uso y el motivo de por qué es seguro (un registro, se
puede revertir, la persona lo confirma), agrega un caso a
`test/chatbot-seguridad.test.ts` y la fila a la tabla del manual del chatbot.

## 17. Recetas: cómo agregar cosas

Antes de cualquier receta: código sencillo y comentado en español, nombres en
inglés, nada de `DELETE` y una prueba por comando. Si es una personalización de
tu almacén y no algo para todos, hazlo en `src/local/`. El SQL va siempre con
plantillas `` sql`…` ``.

### 17.1 Un comando

```mermaid
flowchart LR
  A(["r.command en src/modules"]) --> B["Esquema zod, scope,<br/>needsApproval, destructive"]
  B --> C["Permiso en el rol"]
  C --> D["Prueba: feliz, excepciones<br/>y permisos negativos"]
  D --> E["pnpm docs:generate"]
  E --> F{"¿CI verde?"}
  F -->|no| D
  F -->|sí| G(["Listo para unir"])
```

1. Elige el módulo (`src/modules/<proceso>.ts`) o crea uno con
   `registerX(r)` y agrégalo a `coreModules` en `modules/index.ts`.
2. Declara el comando con `r.command({...})` como en 3.2. Si mueve inventario,
   usa `applyMovement`; si lee una regla ajustable, `resolveSetting`.
3. Si es sensible, `needsApproval` y/o `destructive: true`.
4. Agrega el permiso al rol que corresponda (los roles base están en
   `modules/security.ts`; `admin` tiene `*`).
5. Prueba en `apps/server/test/<proceso>.test.ts`: el camino feliz, cada
   excepción y la prueba negativa de permisos.
6. `pnpm docs:generate` actualiza MAPA.md y openapi.json (el CI lo exige).
7. El asistente de IA **no** lo ve hasta que lo agregas a su lista permitida
   (ver [16.3](#163-asistente-de-ia-lista-permitida-confirmación-y-bloqueos)).

Ejemplo pequeño: retener todo el inventario de un lote por una alerta de
temperatura de cámara (ver el [manual de cadena fría](frio.md) para el caso
completo).

```ts
r.command({
  name: 'camera.excursion_hold',
  description: 'Retiene los lotes de una cámara por una excursión de temperatura, con motivo.',
  input: z.object({ warehouseCode: code, zoneCode: code, reason: z.string().min(5).max(300) }),
  async scope(i, ctx) {
    return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
  },
  async handler(ctx, i) {
    // Busca los lotes con saldo en la zona y los retiene con el comando del núcleo.
    const lots = await ctx.tx<{ sku: string; lot_code: string }[]>`
      SELECT DISTINCT it.sku, l.lot_code
      FROM wms.inventory_balance b JOIN wms.location loc ON loc.id = b.location_id
      JOIN wms.zone z ON z.id = loc.zone_id JOIN wms.item it ON it.id = b.item_id JOIN wms.lot l ON l.id = b.lot_id
      WHERE b.org_id = ${ctx.orgId} AND z.code = ${i.zoneCode} AND b.qty > 0`;
    for (const l of lots) await ctx.call('lot.hold', { sku: l.sku, lotCode: l.lot_code, reason: i.reason, reasonCode: 'TEMPERATURA' });
    await ctx.emit('camera.excursion', { zone: i.zoneCode, lots: lots.length });
    return { held: lots.length };
  },
});
```

(Es un ejemplo de documentación: revisa nombres de tablas y columnas en las
migraciones antes de copiarlo.)

### 17.2 Un flujo RF

```mermaid
flowchart LR
  A(["Objeto en BASE_FLOWS"]) --> B["taskKind, expect, setup y done"]
  B --> C["Casos en rf-pasos.ts y presupuesto"]
  C --> D["pnpm docs:generate:<br/>tabla del manual"]
  D --> E["Pruebas ui y e2e si es crítico"]
  E --> F(["Listo"])
  A -.->|solo cambiar uno existente| G(["Variante en Personalizar, sin código"])
```

1. Agrega un objeto a `BASE_FLOWS` en `modules/ui.ts`. El `id` es único, el
   `command` debe existir y cada `field` debe ser un campo de su entrada.
   Ejemplo: el flujo `move` real:

   ```ts
   {
     id: 'move', title: 'Mover', icon: '↔️', command: 'inventory.move', permission: 'inventory.move', repeat: true,
     steps: [
       { field: 'fromLocationCode', label: 'Escanea la ubicación origen', input: 'scan' },
       { field: 'sku', label: 'Escanea el artículo', input: 'scan' },
       { field: 'lotCode', label: 'Lote', input: 'scan', optional: true, showIf: 'item.lot' },
       { field: 'qty', label: 'Cantidad', input: 'number' },
       { field: 'toLocationCode', label: 'Escanea la ubicación destino', input: 'scan' },
     ],
     done: 'Movidas {result.qty|qty} pzas de {sku}[ lote {lotCode}] de {fromLocationCode} a {toLocationCode}.',
   },
   ```
2. Si trabaja tareas, `taskKind` (`pick`, `putaway`, `count`, `replenish`,
   `yard_move`) y `expect`/`prefill` para guiar el escaneo con la tarea; si
   abre algo antes (un recibo), `setup`.
3. Dale un mensaje `done` (qué se hizo) y marca los pasos opcionales que no
   siempre aplican con `showIf` o `extra` (solo pasos opcionales; la prueba lo
   revisa).
4. Agrega sus casos a `src/docs/rf-pasos.ts` y su presupuesto en
   `test/rf-pasos.test.ts`; corre `pnpm docs:generate` para la tabla del manual.
   Prueba en `test/ui.test.ts` que el flujo existe y que sus campos son del
   comando; y, si es crítico, un recorrido en `apps/e2e/tests/`.
5. Si solo quieres cambiar un flujo existente para tu almacén, no toques
   código: usa el **Diseñador de flujos** (13.8), una variante en
   **Personalizar** (`ui.rf_variants`) o los atajos (`ui.rf_speed`).
6. Agrega el flujo a `FLOW_REGIONS` en `src/docs/flujos-rf.ts` (y la marca
   `<!-- rf-diagrama-…:inicio -->` en su sección del manual de usuario) para que
   su diagrama se genere; `pnpm docs:check` lo exige.

### 17.3 Un ajuste

```mermaid
flowchart LR
  A(["defineSetting: key, default,<br/>schema y scopes"]) --> B["resolveSetting en el handler"]
  B --> C["Aparece en Ajustes y /api/meta"]
  C --> D{"¿Cambia el comportamiento actual?"}
  D -->|sí| E(["Anotarlo en DECISIONES.md"])
  D -->|no| F(["Listo"])
```

```ts
export const MI_AJUSTE = defineSetting({
  key: 'outbound.max_lines_per_tote',
  label: 'Líneas máximas por tote',
  description: 'Cuántas líneas caben en un tote al surtir a carrito. Vacío = sin límite.',
  default: null as number | null,
  schema: z.number().int().min(1).max(200).nullable() as never,
  scopes: ['org', 'warehouse', 'zone'],
});
// En el handler:
const max = (await resolveSetting<number | null>(ctx.tx, ctx.orgId, MI_AJUSTE.key, { warehouseId, zoneId })).value;
```

El ajuste aparece solo en **Ajustes** y en `GET /api/meta`. Elige `scopes` con
cuidado: son los niveles donde la gente podrá fijarlo. Si el valor por defecto
cambia el comportamiento actual, anótalo en [DECISIONES.md](../../DECISIONES.md).

### 17.4 Una regla en código

```mermaid
flowchart LR
  A(["src/local/mi-regla.ts con<br/>registerCodeRule"]) --> B["loadLocalModules"]
  B --> C["evaluate devuelve acciones<br/>del catálogo o null"]
  C --> D{"¿Lanza error?"}
  D -->|sí| E["onError: ignore o block"]
  D -->|no| F(["Corre después del núcleo"])
```

1. Crea `src/local/mi-regla.ts` con un `ModuleRegistrar` que llame
   `registerCodeRule` (copia `src/local/ejemplo-regla.ts`, que primero llama
   `unregisterCodeRule` para poder recargarse).
2. Agrégalo a `loadLocalModules()` en `src/local/index.ts`.
3. Lee campos con `get('item.sku')`, `get('location.contents.skus')`, etc.
   (los mismos de `view.rule_catalog`). `db` es solo para leer.
4. Devuelve acciones del catálogo (`block`, `warn`, `require_approval`,
   `require_field`, `prefer_locations`…) o `null`.
5. Pon `onError: 'ignore'` si prefieres que una falla no detenga la operación.
6. Prueba como en `test/reglas-propias.test.ts`, "regla en código".

La regla aparece en **Reglas propias** como solo lectura, con su bitácora.

### 17.5 Una migración

```mermaid
flowchart LR
  A(["NNN_nombre.sql nuevo"]) --> B["org_id, protect_table, RLS<br/>y forbid_update si no cambia"]
  B --> C["pnpm db:migrate y pruebas"]
  C --> D(["wms_app recibe permisos<br/>sin borrado"])
  A -.->|editar una ya aplicada| X(["Nunca: crea otra"])
```

1. Archivo nuevo `apps/server/src/db/migrations/NNN_nombre.sql` con el número
   siguiente (hoy la última es `300_chatbot_bloqueos.sql`). **Nunca** edites una
   migración ya aplicada: crea otra.
2. Cada tabla nueva: `org_id uuid NOT NULL REFERENCES wms.organization(id)`,
   `SELECT wms.protect_table('wms.x'::regclass);`, RLS con `org_isolation`
   (6.1) y, si guarda dueño, la política de dueño de `090_owner_rls.sql`. Si es
   un registro que no debe cambiar, `CREATE TRIGGER immutable BEFORE UPDATE …
   EXECUTE FUNCTION wms.forbid_update();`.
3. Para ampliar un `CHECK` compartido (estados, tipos de movimiento, tipos de
   tarea) usa `SELECT wms.extend_in_check('wms.tabla'::regclass, 'columna',
   ARRAY['nuevo']);` (migración 080): conserva lo que agregaron otras.
4. Corre `pnpm db:migrate` y las pruebas; `wms_app` recibe permisos sin
   borrado al terminar la migración.

```sql
-- 310_lecturas_camara.sql: lecturas de temperatura de cámaras (ejemplo)
CREATE TABLE wms.camera_reading (
  id          bigserial PRIMARY KEY,
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  zone_id     uuid NOT NULL REFERENCES wms.zone(id),
  read_at     timestamptz NOT NULL,
  celsius     numeric NOT NULL,
  sensor_code text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
SELECT wms.protect_table('wms.camera_reading'::regclass);
CREATE TRIGGER immutable BEFORE UPDATE ON wms.camera_reading FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();
ALTER TABLE wms.camera_reading ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.camera_reading
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());
CREATE INDEX camera_reading_zone_time ON wms.camera_reading (zone_id, read_at DESC);
```

### 17.6 Una pantalla

```mermaid
flowchart LR
  A(["pages/MiPantalla.tsx"]) --> B["useSession, useQuery para leer<br/>y command para escribir"]
  B --> C["PageHead, DataTable y ResultNotice"]
  C --> D["Ruta y menú con permiso en App.tsx"]
  D --> E["Ruta en RUTAS de pantallas.spec.ts"]
  E --> F(["Probada en celular, tableta<br/>y escritorio"])
```

1. `apps/web/src/pages/MiPantalla.tsx`. Usa `useSession()` (almacén elegido y
   `can(permiso)`), `useQuery(nombre, entrada, habilitado)` para leer y
   `command(nombre, entrada)` para escribir; muestra el resultado con
   `ResultNotice` (sabe pintar `done`, `pending_approval` y errores).
2. Componentes de `components/ui.tsx`: `PageHead` (icono, título y
   explicación en una línea), `DataTable` (búsqueda, orden y CSV), `Kpi`,
   `Notice`, `StatusBadge`, `Empty`.
3. En `App.tsx`: la ruta (`<Route path="/mi-pantalla" …>`) y la entrada del
   menú en el grupo que toque, con el permiso que la muestra. Agrega solo tus
   líneas.
4. Agrega la ruta y su título a `RUTAS` en `apps/e2e/tests/pantallas.spec.ts`:
   así se prueba en celular, tableta y escritorio (sin errores de JavaScript y
   sin desbordarse a lo ancho).
5. Si la usarán en piso todos los días, agrégala a la lista de capturas.

Estructura mínima (siguiendo `pages/Labor.tsx`):

```tsx
export function MiPantalla() {
  const { warehouse, can } = useSession();
  const datos = useQuery('view.mi_consulta', { warehouseCode: warehouse }, !!warehouse);
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const head = <PageHead icon="sliders" title="Mi pantalla">Qué hace, en una línea.</PageHead>;
  if (!warehouse) return <div>{head}<Notice kind="warn">Elige un almacén.</Notice></div>;
  return (
    <div>
      {head}
      <ResultNotice result={result} />
      <DataTable rows={datos.data ?? []} name="mi-pantalla" />
    </div>
  );
}
```

## 18. Capturas para los manuales

```mermaid
flowchart LR
  A(["Unión a main"]) --> B["capturas.yml: demo, días<br/>simulados y Playwright"]
  B --> C["Escritorio, tableta y celular<br/>por variante"]
  C --> D[("Rama capturas:<br/>un commit, se reemplaza")]
  D --> E(["Manuales en GitHub<br/>la enlazan"])
  D --> F["pnpm capturas:bajar"]
  F --> G(["docs/img local,<br/>en .gitignore"])
```

Las toma el flujo `.github/workflows/capturas.yml`: siembra la demo, simula
días de operación, levanta el servidor y recorre la app con
`apps/e2e/playwright.capturas.config.ts` en escritorio (1366×860), tableta
(iPad Mini) y celular (Pixel 7). Las imágenes quedan en la rama `capturas`
(un solo commit que se reemplaza en cada corrida), **nunca en `main`**. Los
manuales y el README las enlazan con la dirección completa de esa rama,
`https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/<variante>/<tamaño>/<nombre>.png?raw=true`,
para que se vean en GitHub sin copiarlas. Para leerlas sin conexión,
`pnpm capturas:bajar` (`scripts/bajar-capturas.sh`) copia la rama a
`docs/img/`, que está en `.gitignore`. `pnpm docs:enlaces`
(`apps/server/src/cli/enlaces-docs.ts`, corre en el CI) revisa que cada
captura enlazada tenga la forma correcta y, si hay copia local, que exista;
también los enlaces y anclas internos de README y docs. Convención:

```
<variante>/<tamaño>/<nombre>.png      (en la rama capturas; docs/img/ si la bajas)
  variante: estandar | farmacia | frio | moda | refacciones
  tamaño:   escritorio | tableta | celular
  nombre:   login, rf-menu, rf-recibir, rf-surtir, rf-contar, rf-mover, rf-mover-paso,
            menu-celular, apariencia y la ruta sin diagonal (inventario, tareas, pedidos…);
            chatbot-* y disenador-* (una por función, solo en estandar)
```

Las de nicho salen de `pnpm seed:nicho <nombre>`, con el tema de cada nicho.

Las del asistente (`chatbot-*`) y del diseñador (`disenador-*`) salen de
`apps/e2e/capturas/asistente-disenador.capturas.ts`, una por función (lista en
`recorrido.ts`). Como el asistente se porta distinto según el ambiente, la
configuración de Playwright levanta dos servidores más sobre la misma base,
uno con `APP_ENV=pruebas` (puerto 8093, donde las pruebas de escenarios sí
corren) y otro con `APP_ENV=produccion` (8094, donde ejecutar pide CONFIRMAR y
los escenarios se rechazan), sin migraciones ni worker. Lo que publican se
regresa a lo de fábrica al terminar.

**Capturas nuevas y el CI.** Tomar capturas cuesta unos 11 minutos de
Actions, así que el flujo de capturas solo corre al llegar a `main` (o a mano
con "Run workflow"). En el CI de cada push, `pnpm docs:enlaces` corre con
`DOCS_CAPTURAS_FALTANTES=aviso`: una captura enlazada que todavía no está en la
rama `capturas` sale como aviso, no como error. Al terminar de publicar, el
flujo de capturas corre `pnpm docs:enlaces` en modo estricto: si un manual
enlaza una imagen que no existe, ese flujo sale en rojo en `main`. Localmente,
`scripts/puerta-local.sh` también la revisa estricta (con la rama `capturas`
bajada con `git fetch`).
Cómo correrlas a mano: [apps/e2e/README.md](../../../apps/e2e/README.md).

## 19. Adaptarlo con ayuda de una IA

```mermaid
flowchart LR
  A(["Pedido a la IA"]) --> B["Darle AGENTS.md y los archivos<br/>de la tabla de abajo"]
  B --> C["La IA cambia en una rama,<br/>de preferencia en src/local"]
  C --> D{"¿El diff tiene DELETE, SQL concatenado,<br/>secretos o dependencias nuevas?"}
  D -->|sí| X["Pedir que lo quite"]
  X --> C
  D -->|no| E["typecheck, lint, test y,<br/>si tocó pantallas, build y e2e"]
  E --> F{"¿Todo verde?"}
  F -->|no| C
  F -->|sí| G(["Probar con la demo y unir"])
```

Cualquier asistente (Claude, ChatGPT, Gemini, Copilot, Cursor) puede ayudarte
si le das contexto. [AGENTS.md](../../../AGENTS.md) le explica las reglas que
no se rompen y a qué archivo ir; dáselo siempre (Claude Code lo carga solo con `CLAUDE.md`).

| Quiero cambiar… | Archivos para darle |
|---|---|
| Una regla de mi almacén sin programar | `docs/procesos/reglas-propias.md`, la salida de `view.rule_catalog` y un ejemplo de lo que quieres bloquear |
| Una regla en código | `AGENTS.md`, `src/local/ejemplo-regla.ts`, `src/core/custom-rules-schema.ts`, `test/reglas-propias.test.ts` |
| Validar algo extra en un comando | `AGENTS.md`, `src/local/index.ts`, el módulo del comando y su prueba |
| Un comando nuevo | `AGENTS.md`, `docs/MAPA.md`, el módulo más parecido y su prueba, `test/helpers.ts` |
| Un flujo RF | `src/modules/ui.ts` (`BASE_FLOWS`), `apps/web/src/rf/RfRunner.tsx` |
| Una pantalla | `apps/web/src/App.tsx`, una página parecida, `components/ui.tsx`, `apps/e2e/tests/pantallas.spec.ts` |
| Colores y marca | `apps/web/src/lib/themes.ts`, `themeSchema` en `src/modules/ui.ts` |
| Un paquete de tema (apariencia sin tocar código) | `docs/manuales/temas.md` (trae un prompt sugerido), `docs/temas/plantilla.json`; validar con `pnpm tema:validar` |
| Un mapeo de integración | `docs/integraciones.md`, un mensaje real de ejemplo y el esquema del comando destino (`GET /api/meta`) |
| Una migración | `AGENTS.md`, `011_import_column_maps.sql`, `080_vas_tipos_y_estados.sql` (para `extend_in_check`) |

Instrucciones de ejemplo para copiar:

- "Lee AGENTS.md. En la capa local (src/local/), agrega una extensión `before`
  a `inventory.adjust` que exija nota cuando el artículo sea de la clase
  CONTROLADOS. No toques el núcleo. Escribe su prueba en
  apps/server/test/local.test.ts usando createTestEnv una sola vez."
- "Lee AGENTS.md y src/local/ejemplo-regla.ts. Escribe una regla en código en
  `location.validate` que bloquee más de 3 lotes distintos del mismo artículo
  en una ubicación. Con onError 'ignore'. Agrégala a loadLocalModules y prueba
  que bloquea el cuarto lote y deja pasar conteos y correcciones."
- "Agrega a BASE_FLOWS un flujo RF 'Reetiquetar tarima' que llame
  `inventory.lpn_relabel` con pasos para escanear el LPN viejo y el nuevo. Verifica que
  los campos existen en la entrada del comando y agrega la prueba en ui.test.ts."

Antes de aceptar lo que cambió: revisa el diff (que no haya `DELETE`, SQL
concatenado, secretos ni dependencias nuevas), corre `pnpm -r typecheck`,
`pnpm lint`, `pnpm test` y, si tocó pantallas, `pnpm --filter @almacen/web
build` y las e2e. Pruébalo en una rama y con la demo (`pnpm db:seed`).

## 20. Variables de entorno

Todas en `.env.example`. Ningún secreto va en el repositorio ni en la auditoría.

| Variable | Para qué | Por defecto |
|---|---|---|
| `POSTGRES_PASSWORD`, `WMS_APP_PASSWORD` | Contraseñas que Docker Compose usa al crear la base y el rol `wms_app` | (obligatorias) |
| `MIGRATION_DATABASE_URL` | Dueño del esquema; solo migra | `DATABASE_URL` |
| `DATABASE_URL` | La app, como `wms_app` (sin borrado) | (obligatoria) |
| `DATABASE_POOL_SIZE` | Conexiones por proceso | 10 |
| `IMPORT_VALIDATE_CONCURRENCY` | Filas de un lote de migración que se ensayan a la vez (cada una usa una conexión del pool) | 4 |
| `APP_DB_ROLE` | Nombre del rol de la app al dar permisos | `wms_app` |
| `PORT`, `HOST` | Dónde escucha | 8080, 0.0.0.0 |
| `WEB_DIST` | Carpeta de la app web compilada | `../web/dist` |
| `MIGRATE_ON_START` | Migrar al arrancar | `true` |
| `WORKER`, `WORKER_ONLY` | Apagar el worker en este proceso, o correr solo el worker | `true`, `false` |
| `SETUP_TOKEN` | Permite crear la organización desde la web; vacío = solo por consola (recomendado) | vacío |
| `TRUST_PROXY` | Leer la IP real detrás de tu proxy | `false` |
| `SECURITY_DESTRUCTIVE_MAX`, `SECURITY_DESTRUCTIVE_WINDOW_MINUTES` | Congelamiento por ráfaga | 30 en 10 min |
| `RATE_LIMIT_PER_MINUTE`, `LOGIN_RATE_LIMIT` | Límites por IP | 600, 20 |
| `DEVICE_RATE_LIMIT_PER_MINUTE` | Límite de solicitudes por equipo externo (rutas `/api/devices/*`) | 1200 |
| `NODE_OPTIONS=--conditions=almacen-dist` | Ya viene en la imagen Docker: usa el contrato de equipos compilado | (en la imagen) |
| `<SECRETO>_SECRET` | Secreto HMAC de cada endpoint (nombre que tú eliges en `secretEnv`, 16+ caracteres) | — |
| `EDI_INBOX_DIR` | Carpeta SFTP de socios EDI | vacío |
| `WEBHOOK_ALLOW_PRIVATE` | Webhooks hacia la red local | `false` |
| `AI_PROVIDER`, `AI_BASE_URL`, `AI_MODEL`, `AI_API_KEY`, `ANTHROPIC_API_KEY` | Asistente opcional (`anthropic`, `openai-compatible`, `simulado`); con Anthropic el modelo por defecto es `claude-opus-5-5` | apagado |
| `AI_KEY_<NOMBRE>`, `AI_URLS_PERMITIDAS`, `AI_HOSTS_LOCALES`, `AI_RATE_LIMIT_PER_MINUTE`, `DOCS_DIR` | Chatbot: llaves por organización, direcciones permitidas, qué cuenta como red interna, tope por minuto y carpeta de manuales. Ver [el manual del chatbot](../chatbot.md#6-proveedores-cada-organización-elige-el-suyo) | vacío, vacío, vacío, 30, `docs/` del repo (`/app/docs` en Docker) |
| `ADMIN_PASSWORD` | Contraseña del primer administrador en `create-org` sin preguntar | se pide por terminal |
| `LOG_LEVEL`, `LOG_FORMAT` | Nivel y formato del registro ([16.2](#162-observabilidad)) | `info`, `json` |
| `METRICS_TOKEN`, `METRICS_ENABLED` | Token para `GET /metrics`; `false` lo apaga | vacío (solo red interna), `true` |
| `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`, `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_SERVICE_NAME` | Mandar las trazas a un colector OpenTelemetry | apagado, `almacen-abierto` |
| `LOG_SLOW_COMMAND_MS` | Desde cuántos ms un comando que salió bien va al registro en nivel info (`comando_lento`) | 500 |
| `TRACE_BUFFER_SIZE` | Trazas recientes que se guardan en memoria para `view.trace` | 1000 |
| `SENTRY_DSN` | Mandar los errores también a Sentry o GlitchTip | apagado |
| `CLIENT_ERROR_RATE_PER_MINUTE` | Errores de la web por IP por minuto | 30 |
| `GATEWAY_LOG_FORMAT` | `json` para el registro del gateway de equipos | texto |
| `TERMINAL_*` | Modo terminal (pistolas VT100/VT220): puerto SSH, perfil de pantalla, acentos, teclas, telnet apagado, llave de host. Lista completa en [administración 13.5](../administracion/estandar.md#135-modo-terminal-pistolas-con-emulador-vt100vt220-ssh-o-telnet) y [13.10](#1310-modo-terminal-pistolas-vt100vt220-sin-navegador) | ver tabla |
| `TEST_ADMIN_DATABASE_URL`, `TEST_DATABASE_NAME` | Pruebas | `postgres://postgres:postgres@localhost:5432/postgres`, `almacen_test` |

## 21. Glosario técnico

| Término | Significado aquí |
|---|---|
| Comando | Acción que escribe, con nombre, esquema, permiso y handler; corre en el bus |
| Consulta | Lectura con nombre (`view.*`, `report.*`) |
| Capa | `core`, `plugin` o `local`: quién extendió un comando |
| Llave de idempotencia | Identificador que hace que repetir un comando no duplique su efecto |
| Ensayo (`dryRun`) | Ejecutar todo y deshacerlo, para ver el resultado sin guardar |
| Movimiento | Registro inmutable de inventario de un origen a un destino |
| Saldo | Lo que hay hoy por ubicación, artículo, dueño, lote, serie, LPN y estado; suma de movimientos |
| LPN | Etiqueta de un contenedor físico (tarima, caja, tote); puede ir dentro de otro |
| SSCC | Código GS1 de 18 dígitos de una unidad logística |
| Outbox | Tabla de eventos que se escriben con el cambio y se publican después |
| RLS | Row Level Security: la base filtra filas por organización y por dueño |
| Ajuste | Valor configurable con niveles (`defineSetting`) |
| Regla propia | Regla del almacén en JSON o en código, en un punto de enganche |
| Punto de enganche | Momento del proceso donde se evalúan reglas propias |
| Variante RF | Cambio de un flujo de terminal guardado como ajuste |
| PWA | App web instalable que funciona sin red |
| ZPL | Lenguaje de las impresoras de etiquetas Zebra |
