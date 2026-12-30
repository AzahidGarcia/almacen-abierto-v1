<!-- fuente: docs/manuales/tecnico/estandar.md b8394679bb68 -->
# Technical manual · almacen-abierto (standard)

[Español](../../../manuales/tecnico/estandar.md) · **English** · [简体中文](../../../zh-CN/manuales/tecnico/estandar.md) · [日本語](../../../ja/manuales/tecnico/estandar.md) · [Português](../../../pt-BR/manuales/tecnico/estandar.md) · [Deutsch](../../../de/manuales/tecnico/estandar.md)

> The screenshots in this manual show the app in Spanish. If something reads oddly, open an issue with your correction.

## At a glance

- **What it is:** how almacen-abierto is built on the inside and how to add things without breaking it: command bus, transactions, audit, data, multi-level settings, rules, integrations, web app, tests, CI and recipes.
- **In two lines:** every write is a registered command that `apps/server/src/core/bus.ts` runs in a transaction (permissions, idempotency, approvals, chained audit, outbox); inventory only changes through `applyMovement()` and nothing is deleted.
- **If you're coding in a hurry:** [AGENTS.md](../../../../AGENTS.md) (rules and which file to go to) and each package's README; this manual has the why and the detail. Use the quick route below.

For whoever installs, maintains or adapts almacen-abierto. It explains how
it's built on the inside, why, and how to add things without breaking what
already works. Everything cited here exists in this repository's code; if
something changes, the file it names is the source of truth.

This is the standard manual. There are three industry technical manuals that show
how the code and settings are adapted to a specific warehouse:
[pharma](farmacia.md), [cold chain](frio.md) and [fashion and e-commerce](moda.md).
The user and administration manuals are in
[docs/manuales/usuario](../usuario/estandar.md) and [docs/manuales/administracion](../administracion/estandar.md);
the full documentation index is in [docs/README.md](../../../README.md).

## Quick route: where do I start?

| I want to… | Read |
|---|---|
| Understand the system in ten minutes | [1. Architecture](#1-architecture-on-one-page) and [3. Command bus](#3-the-command-bus) |
| Install it and run it in production | [README, install](../../../../README.en.md#install-without-coding-docker-compose) and [OPERACION.md](../../../OPERACION.md) |
| Add a command, a screen or a rule | [17. Recipes](#17-recipes-how-to-add-things) |
| Add a built-in RF flow | [17.2 An RF flow](#172-an-rf-flow) (`BASE_FLOWS` in `apps/server/src/modules/ui.ts`) |
| Run the tests | [14. Tests](#14-tests) and [apps/server/README.md](../../../../apps/server/README.md#pruebas) |
| Understand terminal mode (VT100/VT220 scanners over SSH) | [13.10 Terminal mode](#1310-terminal-mode-vt100vt220-scanners-without-a-browser) and [apps/terminal](../../../../apps/terminal/README.md) |
| Tune a rule without coding | [7. Multi-level settings](#7-multi-level-settings) and [8. Custom rules](#8-custom-rules-engine) |
| Know how the system keeps something heavy or tall from ending up high (safety standards per location) | [6.5 Safety standards per location](#65-safety-standards-per-location) |
| Change scanner flows or chain commands from a screen | [13.8 Flow designer](#138-flow-designer-format-validation-and-versions) |
| Connect an ERP or an EDI partner | [11. Integrations](#11-integrations) and [docs/integraciones.md](../../../integraciones.md) |
| Connect scanners, printers, scales, RFID, sorters, voice, lights or robots | [11.1 External equipment](#111-external-equipment-scanners-printers-scales-rfid-conveyors-voice-lights-and-robots) |
| Connect printers, scanners, scales, RFID or MQTT (gateway and SDK) | [Equipment manual](../../../manuales/equipos/README.md) |
| See what failed, follow a trace code, logs and metrics | [16.2 Observability](#162-observability) |
| Know why something was done this way | [docs/DECISIONES.md](../../../DECISIONES.md) and [docs/adr](../../../adr/) |
| Ask an AI for changes | [19. Adapting it with AI](#19-adapting-it-with-help-from-an-ai) and [AGENTS.md](../../../../AGENTS.md) |

---

## 1. Architecture on one page

almacen-abierto is a **modular monolith** in TypeScript (Node 22) on
**Postgres 16**. A single process serves the API, the web app and the background
work. Postgres is the only required piece of infrastructure: it stores
the data, the job queue and the events waiting to be published (outbox). The decision
and its consequences are in [ADR 0001](../../../adr/0001-monolito-modular-postgres.md).

```mermaid
flowchart LR
  subgraph Clientes
    RF[RF scanner or phone<br/>PWA with offline queue]
    WEB[Desktop and tablet<br/>PWA]
    ERP[ERP, online store,<br/>EDI partner]
    IA[AI assistant<br/>optional]
  end
  subgraph Servidor["Node 22 process (apps/server)"]
    HTTP[Hono API<br/>/api/commands, /api/queries]
    BUS[Command bus<br/>core/bus.ts]
    REG[Registry<br/>core/registry.ts<br/>core, plugin, local layers]
    INV[applyMovement<br/>core/inventory.ts]
    REGLAS[Custom rules<br/>core/custom-rules.ts]
    W[Worker<br/>worker.ts]
  end
  subgraph PG["Postgres 16 (wms schema)"]
    T[(Tables with RLS<br/>no DELETE)]
    MOV[(inventory_movement<br/>immutable)]
    AUD[(audit_log<br/>hash-chained)]
    OB[(outbox_event)]
    JOB[(job)]
  end
  RF --> HTTP
  WEB --> HTTP
  ERP -->|inbox with envelope and signature| HTTP
  IA -->|proposes, doesn't write| HTTP
  HTTP --> BUS --> REG --> INV
  REG --> REGLAS
  INV --> MOV
  BUS --> T
  BUS --> AUD
  BUS --> OB
  W --> OB
  W --> JOB
  W -->|signed webhooks, EDI 945/856/944/846| ERP
  W -->|seals| AUD
```

The ideas that hold up everything else:

1. **Every write is a named command** (`inventory.move`,
   `receipt.receive_line`), registered in one place and called by that
   name from the screen, the API, the migration, the integrations and the AI.
2. **A command is a transaction.** The change, its inventory
   movements, its audit and its events are saved together or nothing is saved.
3. **Inventory is a ledger.** The balance is never edited: it changes through
   immutable movements. A correction is another movement linked to the original.
4. **Nothing is deleted.** The app's role has no `DELETE` or `TRUNCATE`, and every
   table has triggers that reject them. Things are archived or reversed.
5. **What a company wants to tune is a setting**, not a hard-coded value: it's
   configured from the most general level (organization) to the most specific (item
   in that warehouse).
6. **Customizing doesn't break flows.** The `plugin` and `local` layers add
   validations or replace handlers, but they can't turn off permissions, scope,
   approval, idempotency, audit or the database rules.

## 2. The monorepo

pnpm 10 with three packages and documentation:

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

Root commands (`package.json`): `pnpm dev`, `build`, `typecheck`, `test`,
`lint`, `db:migrate`, `db:seed`, `simulate`, `org:create`, `docs:generate`,
`docs:check`, `bench`, `seed:escala`, `seed:productos`, `seed:nicho`.

Server dependencies in production: `hono`, `@hono/node-server`,
`postgres`, `zod`, `csv-parse`, `csv-stringify`, `fflate` and
`@anthropic-ai/sdk` (only used if AI is turned on with that provider). The
versions are pinned and the lockfile is installed with `--frozen-lockfile`.

## 3. The command bus

### 3.1 What it does with each command

```mermaid
flowchart TD
  A(["CommandBus.execute"]) --> B["Opens a transaction and sets wms.org_id"]
  B --> C{"Valid input per zod?"}
  C -->|no| X1["400 with the failing field"]
  C -->|yes| D{"Active user with permission?"}
  D -->|no| X2["403"]
  D -->|yes| E{"Idempotency key already used?"}
  E -->|same command| R1(["done with replayed: true"])
  E -->|other command| X3["409 conflict"]
  E -->|new| F{"Within scope?"}
  F -->|no| X2
  F -->|yes| G{"Destructive and over the<br/>window's limit?"}
  G -->|yes| X4["Freezes the user separately<br/>and raises a security alert"]
  G -->|no| H{"Does needsApproval give a reason?"}
  H -->|yes| P(["pending_approval: 202"])
  H -->|no| I["Handler with its layers,<br/>applyMovement and custom rules"]
  I --> J{"Did it fail?"}
  J -->|yes| X5["Rollback and command_failure<br/>in a separate transaction"]
  J -->|no| K["task.assign and rule warnings"]
  K --> L{"dryRun?"}
  L -->|yes| DR(["Rollback: dry_run"])
  L -->|no| OK(["Commit: done"])
```

`CommandBus.execute(actor, nombre, entrada, opciones)` in `core/bus.ts`, in
this order:

1. **Opens a transaction** and sets `wms.org_id` for the RLS rules.
2. **Validates the input** with the command's zod schema. The messages come out in
   Spanish (`z.config(z.locales.es())`) and say which field fails.
3. **Checks who's running it**: that their user isn't archived or frozen and
   that they have the permission (`permission`, by default the command's name).
4. **Records the idempotency key** in `wms.command_log`. If it already existed
   for that command, it returns the original result without running it again
   (`replayed: true`); if it existed for another command, it responds with a conflict.
5. If the command declares **`scope`**, it checks that the warehouse or owner it touches
   are within the user's scope.
6. If it's **destructive**, it counts the user's recent destructive
   actions; above `SECURITY_DESTRUCTIVE_MAX` within
   `SECURITY_DESTRUCTIVE_WINDOW_MINUTES`, it freezes the user (or revokes the API
   key) in a separate transaction and raises a security alert.
7. If the command has **`needsApproval`** and it returns a reason, it creates
   `wms.approval_request` and stops with `pending_approval`.
8. **Runs the handler with its layers** (`Registry.runLayers`).
9. Applies the **task assignment rules** (`task.assign`) to the tasks
   the command created and collects the rule warnings in `ruleWarnings`.
10. **Closes the log entry** and commits. If something fails, everything is rolled back and the failure
    is saved in `wms.command_failure` (outside the transaction, so it isn't lost).

Possible responses:

| `status` | When | HTTP |
|---|---|---|
| `done` | It ran (or was repeated with the same key: `replayed: true`) | 200 |
| `dry_run` | Dry run: it ran in full and was rolled back at the end | 200 |
| `pending_approval` | It needs another person to approve it | 202 |

### 3.2 How a command is declared

`core/registry.ts`, interface `CommandDefinition`:

| Field | What it's for |
|---|---|
| `name` | `modulo.accion`. It's the default permission and the route `POST /api/commands/<name>` |
| `description` | Plain language. It shows up in the API, the Commands form, MAPA.md and the AI's catalog |
| `input` | zod schema. It feeds validation, the JSON Schema, the generated form and the migration templates |
| `permission` | If the permission isn't named like the command (for example `rule.create_from_template` uses `rule.create`) |
| `scope(input, ctx)` | Returns the `{ warehouseId, ownerId }` it touches; the bus checks the user's scope |
| `needsApproval(input, ctx)` | Returns `{ reason, impact, warehouseId }` or `null` |
| `destructive` | Counts toward the burst freeze; approving it requires having signed in with MFA |
| `importable` | `{ entity, order, label }`: it appears in Migration with an Excel/CSV template and its load order |
| `handler(ctx, input)` | The work, with `ctx.tx`, `ctx.audit`, `ctx.emit`, `ctx.call` |

The context (`core/types.ts`, `CommandContext`) carries `tx` (the transaction),
`actor`, `orgId`, `commandLogId`, `dryRun`, `approvalId`, `importBatchId`,
`sourceMessageId`, `ruleData` (data a custom rule asked for) and three
functions:

- `ctx.audit(acción, entidad, id, antes, después)`: an audit row.
- `ctx.emit(tipo, datos)`: an event to the outbox, in the same transaction.
- `ctx.call(nombre, entrada)`: another command inside the same transaction,
  with its own schema, permission and scope validation.

Real example, `printer.register` in `modules/outbound.ts`:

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

Queries (`r.query`) are the same thing for reading: schema, permission and a handler
with `ctx.db`. They run in `core/queries.ts`, which sets the organization and, if the
user is limited to certain owners, also `wms.owner_ids` (see 6.2).

Today there are **270 commands and 130 queries** (26 can require approval, 16 are
destructive and 23 are loaded from a file). The full list, with permission and
layers, is in [docs/MAPA.md](../../../MAPA.md), which is generated from the registry.

### 3.3 Layers: core, plugin and local

```mermaid
flowchart LR
  A(["Command"]) --> B["Schema, permission, scope,<br/>idempotency, approval"]
  B --> C["Before layers: plugin, local"]
  C --> D{"Does a layer replace<br/>the handler?"}
  D -->|yes| E["The layer's handler"]
  D -->|no| F["Core handler"]
  E --> G["After layers"]
  F --> G
  G --> H(["Database and inventory rules<br/>apply all the same"])
```

A core command can be extended without touching its file:

```ts
r.extend('inventory.adjust', {
  layer: 'local',
  async before(ctx, input) { /* validar o completar */ },
  async after(ctx, input, result) { /* reaccionar; puede devolver un resultado ampliado */ },
  async replace(ctx, input, original) { /* sustituir el handler; puede llamar a original */ },
});
```

- Order: the `before` hooks from lowest to highest layer (`core` → `plugin` → `local`), the
  `replace` from the highest layer (or the original handler), and then the `after` hooks.
- `command_log.layer` stores the effective layer, so the log shows
  when a customization ran.
- No layer skips what the bus does before the handler (schema, permission,
  scope, idempotency, approval) or what the database does (RLS, no deletes,
  non-negative balances). Nor `applyMovement`: if a `replace` moves
  inventory, it goes through the same rules.
- The installer's customizations go in `src/local/index.ts`
  (`loadLocalModules()`); that way the core can be updated without conflicts.

The custom rules engine uses this same mechanism: `modules/rules.ts`
hooks the `*.validate` checks in as extensions of each process's
commands (list in `PROCESS_COMMANDS` of `core/custom-rules-schema.ts`).

## 4. Transactions, idempotency, dry run and approvals

### 4.1 One transaction per command

`sql.begin` wraps everything. Functions that write receive `ctx.tx`; they never
open another connection. That's why a receipt that fails on the third line doesn't leave
the first two half done, and an event never goes out for something that wasn't saved.

Two exceptions, both on purpose: the command failure
(`command_failure`) and the burst freeze are written in a separate
transaction, so they stay even if the main one is rolled back.

### 4.2 Idempotency

```mermaid
flowchart LR
  A(["Scanner, integration or migration<br/>resends with the same key"]) --> B{"command_log has the<br/>org and idempotency_key"}
  B -->|no| C["Runs and saves the result"]
  B -->|yes, same command| D(["Returns the original result"])
  B -->|yes, other command| E(["409"])
```

Every command carries a key (`Idempotency-Key` in the header or
`idempotencyKey` in the body; if none is sent, the bus generates one). The
`command_log` table has `UNIQUE (org_id, idempotency_key)`. This is what lets:

- the RF terminal retry without duplicating when the response is lost (the
  offline queue keeps the same key, see 13.3);
- an integration resend a message without creating two orders;
- the migration apply a batch twice without duplicating rows.

### 4.3 Dry run (`dryRun`)

```mermaid
flowchart LR
  A(["dryRun: true"]) --> B["Runs everything: validations,<br/>rules, movements"]
  B --> C["Throws DryRunRollback"]
  C --> D(["Responds dry_run;<br/>nothing stays written"])
```

`dryRun: true` runs everything (validations, rules, movements) and throws
`DryRunRollback` at the end to roll back. It's used by the wave preview, the
row-by-row migration validation, the AI assistant when it proposes, and
`rule.simulate`. A dry-run key never collides with a real one (`dry:<uuid>`).

### 4.4 Approvals by another person

```mermaid
flowchart TD
  A(["Command"]) --> B{"Does needsApproval give a reason or<br/>does a custom rule require approval?"}
  B -->|neither| Z(["It runs"])
  B -->|needsApproval| C1["approval_request and it stops:<br/>pending_approval"]
  B -->|custom rule| C2["Attempt rolled back and request<br/>in another transaction"]
  C1 --> D["approval.decide"]
  C2 --> D
  D --> E{"Is the decider the requester?"}
  E -->|yes| X1["Rejected: four-eyes"]
  E -->|no| F{"Destructive without MFA<br/>in the session?"}
  F -->|yes| X2["Rejected"]
  F -->|no| G{"Approves?"}
  G -->|no| H(["Rejected with a reason"])
  G -->|yes| I["Runs with approvalId:<br/>the other validations run again"]
  I --> J{"Did the state change so it no longer passes?"}
  J -->|yes| X3(["Fails with the current reason"])
  J -->|no| Z
```

A command requires approval when its `needsApproval` returns a reason: for
example, adjustments above `inventory.adjust_approval_threshold_units`,
large count differences, reversing a migration batch or turning on a
blocking custom rule. A **custom rule** can also require it
(`require_approval`): the bus rolls back the transaction and records the request in
a new one.

- The request stores the command, the input, the reason and the impact.
- `approval.decide` approves or rejects. **The requester can't approve** (four-eyes)
  and approving something destructive requires the approver to have signed in with MFA.
- On approval, the command runs at that moment with `approvalId`, so
  its `needsApproval` doesn't stop it again, but all the other
  validations run again against the state at that moment.

## 5. Chained audit

```mermaid
flowchart LR
  A(["Committed command"]) --> B["Rows in audit_log and command_log"]
  B --> C["Worker every 3 s: sealAudit"]
  C --> D["hash = sha256 of the previous hash<br/>plus the row as sorted JSON"]
  D --> E["audit_chain_head"]
  E --> F["verifyAudit from a screen,<br/>the API or pnpm check"]
  F --> G{"Chain intact?"}
  G -->|yes| H(["OK"])
  G -->|altered row, gap<br/>or missing rows| I(["Says where it broke"])
```

Every command leaves rows in `wms.audit_log` (who, what, before and after) and its
row in `command_log`. The worker seals the audit every few seconds
(`sealAudit` in `core/audit.ts`): `hash = sha256(hash anterior + contenido de
la fila en JSON con llaves ordenadas)` (the previous hash plus the row's content as JSON with sorted keys). `audit_chain_head` stores the last
number and hash.

`verifyAudit` walks the chain and detects an altered row, a gap in the
sequence or missing rows at the end. It runs:

- from the Audit screen or with `POST /api/audit/verify` (permission `audit.verify`);
- with `pnpm --filter @almacen/server check` (or `node dist/cli/check.js` in the
  image), which also checks that balances match the movements and that
  the app's user can't delete.

In the database, `audit_log` accepts its seal only once; `inventory_movement` and
`command_failure` reject `UPDATE`.

## 6. Data: isolation, no deletes, movements and balance

### 6.1 One schema, isolation per organization (RLS)

```mermaid
flowchart LR
  A(["Request with a session"]) --> B["Bus sets wms.org_id<br/>in the transaction"]
  B --> C["RLS org_isolation policies"]
  C --> D(["Only that organization's rows"])
  C -.->|the query forgot to filter| D
  C -.->|internal process with no organization:<br/>startup or worker| E(["Sees all"])
```

All tables live in the `wms` schema and have `org_id`. Migration
`007_rls.sql` turns on Row Level Security on all of them and creates `org_isolation`: only
rows of `wms.current_org()` can be seen and written, which the bus and the queries set
in each transaction with `set_config('wms.org_id', …, true)`. Even if a
query in the code forgot to filter, the database doesn't return rows from another
organization. Internal processes with no organization (startup, worker) see everything.
The why of a single schema versus one database per client is in
[ADR 0008](../../../adr/0008-esquema-unico-con-rls.md).

Every new table copies the pattern from `011_import_column_maps.sql`:

```sql
ALTER TABLE wms.mi_tabla ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.mi_tabla
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());
```

### 6.2 Isolation per owner (3PL and shopping center)

`090_owner_rls.sql` adds **RESTRICTIVE read-only** policies on the
tables with `owner_id` (items, balances, movements, ASNs, receipts,
orders, billing…). When a user is limited to certain owners,
`core/queries.ts` sets `wms.owner_ids` and the database filters. Commands don't use
that policy because they need to see other owners' physical stock to validate
capacity and mixing in a shared location; they're guarded by
`core/owner-scope.ts` from `applyMovement` (no one moves an owner's inventory
outside their scope, and a tenant's store doesn't receive another tenant's inventory).

### 6.3 Nothing is deleted

```mermaid
flowchart LR
  A(["DELETE or TRUNCATE"]) --> B{"Who's trying?"}
  B -->|app role wms_app| C(["42501: it lacks the privilege"])
  B -->|schema owner| D["protect_table triggers"]
  D --> E(["Rejected"])
  F(["Remove something"]) --> G["Archive or reverse with<br/>an opposite movement"]
```

- Two database roles: the schema owner (only migrates, `MIGRATION_DATABASE_URL`)
  and `wms_app` (the app, `DATABASE_URL`). `db/migrate.ts` grants `wms_app`
  `SELECT, INSERT, UPDATE` and **revokes** `DELETE, TRUNCATE` on every startup.
- `SELECT wms.protect_table('wms.x'::regclass)` sets the triggers that
  reject `DELETE` and `TRUNCATE` even for the owner (they'd have to be removed on
  purpose).
- `wms.forbid_update()` as a `BEFORE UPDATE` trigger makes a
  table immutable (movements, rule versions, column mappings).
- There's no `DELETE` or `TRUNCATE` in the code: things are archived (`archived_at`),
  canceled with a status or reversed with a movement.

`GET /api/doctor` and `check.js` warn if the app connects with a user that
can delete or as a superuser.

### 6.4 Immutable movements and balance

```mermaid
flowchart TD
  A(["applyMovement"]) --> B{"Quantity and controls OK?<br/>lot, serial, same warehouse"}
  B -->|no| X1["Clear error"]
  B -->|yes| C{"Owner in scope and<br/>locations not locked?"}
  C -->|no| X1
  C -->|yes| D["Source: FOR UPDATE and subtract"]
  D --> E{"Is the free stock enough?"}
  E -->|no| X2["Conflict with the exact available qty"]
  E -->|yes| F["Destination: physical rules,<br/>custom rules and LPN"]
  F --> G{"Passes?"}
  G -->|no| X3["Block, approval or<br/>missing data"]
  G -->|yes| H["Add at destination; unique serial"]
  H --> I(["Immutable movement and<br/>inventory.moved event"])
```

`applyMovement(ctx, mv)` in `core/inventory.ts` is the only way to change
`wms.inventory_balance`. It receives a type (`receive`, `putaway`, `move`, `pick`,
`ship`, `adjust`, `correct`, `count`, `status`, `return`, `replenish`,
`kit_consume`, `kit_produce`, `dispose`, `rtv`…), a category (`operational`,
`shrinkage`, `damage`, `found`, `human_error`, `count_variance`, `import`),
item, owner, lot, serial, source and destination (location, LPN, status) and
quantity. In order:

1. Quantity greater than zero; a source or a destination.
2. Per-item control: lot required if the item is lot-controlled, a serial for
   a single piece if it's serial-controlled, and the lot must belong to the item.
3. Source and destination in the same warehouse (otherwise it's a transfer).
4. Owner scope, and that the destination location accepts that owner.
5. Location locks (inbound, outbound, frozen by a physical count).
6. Variable weight within tolerance; minimum shelf life on receiving.
7. Source: locks the balance row (`FOR UPDATE`) and subtracts; if the
   free stock (`qty - allocated_qty`) isn't enough, a conflict with the exact available quantity.
8. Destination: physical rules from `core/location-rules.ts` (temperature,
   hazmat and segregation, controlled substances, mixing items and lots,
   capacity by units, volume and weight, rack load), the **safety
   standards** from `core/location-safety.ts` (section 6.5), then **custom
   rules** (`location.validate`) and, if it goes into an LPN, `core/lpn.ts`. If a
   rule rejects it, `settleDestinationViolation` (`core/safety-exceptions.ts`)
   decides: it uses an authorized exception or throws the error with the suggested
   location.
9. Adds at the destination (`ON CONFLICT … DO UPDATE`) and checks that a serial exists
   only once in the warehouse.
10. Inserts the immutable movement (with the command, migration batch and
    source message that caused it) and emits `inventory.moved`.

The balance is explained by adding up movements; `check.js` verifies it with a
`FULL JOIN` between what the ledger says and what the balance says. Order
reservations (`allocated_qty`) use `reserve()`/`release()` with a conditional
`UPDATE`, so two pickers never take the same piece.

A human-error correction is `movement.correct`: an opposite movement
linked to the original (`corrects_movement_id`) with the `human_error` category. That way a
data-entry mistake doesn't end up as a shortage in the metrics.

### 6.5 Safety standards per location

They answer "what keeps something heavy or tall from ending up where it shouldn't?". They live in
three files and a migration:

| Piece | What it does |
|---|---|
| `core/location-safety.ts` | Settings, pure functions (`levelNumber`, `handlingUnit`, `fitsInSpace`, `weightTier`, `bayLimitKg`, `baseHeightCm`) and `safetyViolation`, which returns the first broken standard: physical limits first, then the policy ones. |
| `core/location-rules.ts` | `destinationViolation` calls `safetyViolation` after capacity and rack load, only in storage roles. `rackLoadViolation` uses the per-level plate (`level_loads_kg`) and the lower of bay and frame. New options: `skipRules`, `movementType`, `onWarning`, `inTransit`. |
| `core/safety-exceptions.ts` | `settleDestinationViolation`: looks for a current exception (`FOR UPDATE`), skips that standard and checks everything again; if it passes, it counts the use and audits it (`safety_exception.used`). If not, it builds the message with `suggestPutaway` without that location and whether it allows an exception. |
| `modules/location-safety.ts` | `rack.set_load_data`, `safety_exception.grant`, `safety_exception.revoke`, `view.safety_exceptions`, `view.location_safety`. |
| Migration 280 | Rack plate (`level_loads_kg`, `frame_load_kg`, `manufacturer`, `plate_reference`), table `wms.location_safety_exception` (RLS, no deletes, uses and expiration), index `task_open_to_location` and the updated fast move path. |

```mermaid
flowchart TD
  A(["applyMovement: destination"]) --> B["destinationViolation<br/>capacity and rack load"]
  B --> C["safetyViolation<br/>fit, equipment, heavy items, stacking, data"]
  C --> D{"Rejected?"}
  D -->|no| E["Custom rules and LPN"]
  D -->|yes| F["settleDestinationViolation"]
  F --> G{"Policy standard with a<br/>current exception?"}
  G -->|yes| H["skipRules and it's checked again;<br/>use counted and audited"]
  H --> D
  G -->|no| I["conflict 409 with rule, overridable,<br/>physicalLimit and alternative"]
```

Rules that are enforced:

- **Physical limits with no exception**: `capacity_*`, `rack_level_load`,
  `rack_bay_load`, `fit_dimensions` and `unit_weight_height` (list
  `PHYSICAL_RULES`). The exceptions table has a `CHECK` with only the
  four policy standards (`OVERRIDABLE_RULES`), so not even hand-written SQL
  can authorize a physical limit.
- **Putaway never uses exceptions** and counts what's on its way
  (`inTransit`: open `putaway`, `replenish` and `move` tasks heading to the
  location, also in the rack load). That way it doesn't suggest the same
  weight gap twice.
- **Counts and corrections** (`count`, `correct`, `void`) record what's already
  there: the new standards only warn.
- **Warnings**: missing data in `warn` mode and the use of an exception
  come out in the response's `ruleWarnings` (`pushWarning` from
  `core/custom-rules.ts`). The suggester doesn't pass `onWarning`, so it doesn't fill the
  response with warnings about candidates.
- **The error** is `conflict` with `details = { rule, locationId, overridable,
  physicalLimit, alternative }`; the scanner and the API can show the
  alternative without reading the text.
- **Fast move path** (section 15.2): migration 280 sends to the
  normal path every location with any measurement, every location in a rack (with or without a plate) and every location in
  an organization that configured any of the `SAFETY_SETTING_KEYS`. That's why
  those settings must ship as "doesn't check" (or only warn where the
  fast path already falls back to the normal one); `normas-seguridad.test.ts` verifies it.
  If you add a setting that could reject at any location, add it to
  `SAFETY_SETTING_KEYS` and to `wms.mover_rapido_hechos` in a new migration.

- **Cost**: `destinationViolation` only runs the standards if the location
  has some physical data (measurements, rack, height, maximum weight) or if the
  organization configured some standard (`orgHasSafetySettings`, a query
  that travels along with the others in the same round trip). Measured with
  `pnpm bench -- --rf` (`BENCH_SCALE=0.1`, same machine, before and after
  back to back): put away, replenish and move pallet go up one query and stay
  at the same round trips (14, 14 and 17); receive goes up two queries
  (39 → 41) with the same 25 round trips. Latencies stayed within
  the noise of the machine, which was shared.
- **Cost with the standards turned on** (as in the demo, `pnpm db:seed`):
  configuring one standard is enough for move to leave the fast path. Measured
  the same way (`BENCH_SCALE=0.1`, shared machine), with the demo's three settings
  set by hand in the bench organization: `inventory.move` goes from
  10 queries and 6 round trips to 31 and 16, and with 50 at once from p50 37 to 49
  ms (two runs without standards) to 89 ms, p95 from 55 to 62 to 120 ms; unloaded
  it stays at 3 to 5 ms. Put away, replenish and move pallet go up 3 queries and
  3 round trips (move pallet, from p50 92 to 98 to 112 ms with 50 at once).
  Everything is within budget except move pallet, which was already close to 100 ms. The
  CI bench doesn't seed the demo, so its numbers don't change.

To add a standard: write it in `safetyViolation` with its own rule
code, put it in `PHYSICAL_RULES` or `OVERRIDABLE_RULES` (if it's a policy one,
also add it to the table's `CHECK` in a new migration), declare the
rule in `REGLAS_MOVER`, update the fingerprint in `FUNCIONES_VIGILADAS` and add
its test in `test/normas-seguridad.test.ts` and a step in
`test/mover-paridad.test.ts`. Usage guide for administrators: standard administration
manual, section 2.11.

## 7. Multi-level settings

```mermaid
flowchart LR
  A(["resolveSetting key, context"]) --> B["Walks from the most<br/>specific level to the most general"]
  B --> C{"Does that level have a value<br/>and does the setting allow it?"}
  C -->|no| B
  C -->|yes| D(["value and source:<br/>which level it came from"])
  B -.->|none| E(["Default value"])
```

`core/config.ts`. Each setting is declared with `defineSetting` and resolved with
`resolveSetting(db, orgId, key, contexto)`. The **most specific** level
that has a value wins:

```
artículo en ese almacén → artículo → clase del artículo (y sus clases padre)
→ familia (subfamilia → familia → departamento) → ubicación → tipo de ubicación
→ zona → dueño → almacén → organización → valor por defecto
```

(That is: item in that warehouse → item → item class (and its parent classes)
→ family (subfamily → family → department) → location → location type
→ zone → owner → warehouse → organization → default value.)

The result carries `{ value, source: { scopeKind, scopeId } }`, so the
screen can say "FEFO, inherited from the Dairy class". A setting can only be
set at the levels it declares in `scopes` (family is valid wherever
class is, and item-warehouse wherever item and warehouse are). `setting.set`
validates the value with the setting's schema before saving it.

There are 115 settings. Real example (`modules/inbound-core.ts`):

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

With that, the demo's cold storage rejects warm dairy and holds warm
frozen goods without a single different line of code: just two `setting.set` at
the class level (see the [cold chain manual](frio.md)).

## 8. Custom rules engine

For what a warehouse needs that isn't a setting ("no chemicals above
food", "customer X requires 60 days of shelf life", "controlled substances are picked by the
responsible person"). Code in `core/custom-rules.ts`,
`core/custom-rules-schema.ts` (language) and `core/custom-rule-templates.ts`
(templates); commands in `modules/rules.ts`; screen **Custom rules**. The
step-by-step for users is in the administration manual; here, how it
works.

### 8.1 Hook points

| Point | Where it runs | Actions it accepts |
|---|---|---|
| `location.validate` | `applyMovement`, at the destination of each movement | `block`, `require_approval`, `warn`, `require_field`, `allow` |
| `putaway.suggest` | putaway suggester (`core/putaway.ts`) | `prefer_locations`, `exclude_locations` |
| `allocation.order` | order allocation (`outbound-core.ts`) | `rotation` (FIFO, FEFO, LIFO), `min_days_left`, prefer or exclude locations |
| `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate` | `before` extension of each process's commands | same as `location.validate` |
| `task.assign` | when each command finishes, on the tasks it created | `set_priority`, `assign_role`, `assign_zone` |

### 8.2 The language

A rule is JSON with `when` (conditions) and `then` (actions). The
conditions read fields from a **closed catalog** (`FIELDS`: item, lot,
destination location and its contents, the levels above and below, order, task,
time, person) plus dynamic prefixes (`item.attr.*`, `location.attr.*`,
`input.*`, `data.*`). They're combined with `all`, `any` and `not`. Example from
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

`validateDefinition` rejects at save time fields that don't exist, operators that
don't apply to the type, actions from another point and rules that are too large or
too deep. There are no expressions or user code: only comparisons.

### 8.3 Lifecycle and safety of the engine

```mermaid
stateDiagram-v2
  [*] --> draft: rule.create
  draft --> testing: test
  testing --> draft: fix
  testing --> active: turn on, approval if it blocks
  draft --> active: turn on, approval if it blocks
  active --> paused: pause
  paused --> active: resume
  active --> archived: archive
  paused --> archived: archive
  active --> active: rule.update or rule.revert create a version
```

- States: `draft` → `testing` (only warns "would have blocked" and records it in the
  log) → `active` → `paused` or `archived`. Every change saves a version
  in `custom_rule_version`; `rule.revert` goes back to an earlier one in one step.
- Turning on a blocking rule requires another person's approval if
  `rules.activation_requires_approval` is on (it is by default).
- `rule.simulate` tests it against a hand-written case or against the latest
  movements, commands, receipts, orders or tasks, without writing anything.
- Explicit priority (1 first; at equal priority, by code). `allow`
  stops the ones after it; among actions, the most severe wins.
- A rule **only adds restrictions**: it runs after the core
  validations. Counts, corrections and voids
  (`UNBLOCKABLE_MOVEMENTS`) are never blocked.
- Limits: 2,000 steps per rule and `rules.eval_budget_ms` (300 ms) per point.
  If a rule fails, `onError` decides: `ignore` (it's logged and continues) or
  `block` (it stops with a clear message, code `rule_error`).
- `rules.enabled` turns them all off in an emergency.
- Stable error codes for integrations: `rule_blocked` (409),
  `rule_needs_data` (422, with the missing fields; retry by sending
  `ruleData`) and `rule_error`.

### 8.4 Rules in code

For what JSON can't do (counting, adding, comparing two fields, reading another
table), `registerCodeRule({ code, name, hook, priority, onError, evaluate })`.
`evaluate` receives `{ get, orgId, hook, db }` and returns actions from the same
catalog; it goes through the same safeguards. Full example in
`src/local/ejemplo-regla.ts` (at most two SKUs per pick slot) and its test
"ejemplo: máximo 2 artículos distintos por ubicación de surtido". The recipe
is in [17.4](#174-a-rule-in-code).

## 9. LPNs and containers

```mermaid
flowchart TD
  A(["Goods go into an LPN"]) --> B{"LPN closed, shipped<br/>or voided?"}
  B -->|yes| X1["Rejected"]
  B -->|no| C{"Is mixing item, lot or<br/>owner allowed?"}
  C -->|no| X2["Rejected with the setting that prevents it"]
  C -->|yes| D{"Is the LPN still in a single location?"}
  D -->|no| X3["Rejected: deferred trigger"]
  D -->|yes| E(["Balance with that lpn_id"])
```

`core/lpn.ts`, `core/pallet.ts`, `modules/containers.ts`, migration
`100_contenedores.sql`.

- An **LPN** is the label of a physical container: pallet, case, tote, cage
  or shipping container. It can go inside another one (`parent_lpn_id`, with the type's
  `nest_rank`: case 1 inside cage 2 inside pallet 3 inside container 4).
- The **LPN detail** (item, lot, serial, expiration, owner, quantity) isn't
  a separate table: it's the balances with that `lpn_id`. There aren't two ledgers to
  reconcile.
- An LPN is in **a single location** (deferred trigger on balances and an
  immediate check in `applyMovement`). Closed, shipped or voided, it doesn't
  receive goods.
- Configurable mixing: `lpn.allow_mixed_items`, `lpn.allow_mixed_lots` and of
  owners, per organization, warehouse, owner, class or item.
- `wms.carton_type` is the catalog of container types with inside
  dimensions, maximum weight, tare, maximum loaded height and the standard the
  dimensions come from (GMA pallet 48×40 in, European 1200×800 mm…).
- `core/pallet.ts` calculates TI×HI (cases per layer and layers per pallet), height and
  weight of the loaded pallet; they're pure functions tested with real dimensions.
- SSCC (GS1) labels in ZPL, validated by `labels/zpl.ts` before being sent
  to the printer.
- The label's fixed text comes out in the installation's language
  (`textoEtiqueta()` in `src/idiomas/index.ts`); in Chinese or Japanese it comes out in
  English, because the `^A0` font that all labels use doesn't include those
  characters. Data written in Chinese or Japanese comes out blank or as boxes
  on a printer without that font; the on-screen preview does look right.

## 10. Events, outbox and worker

```mermaid
flowchart LR
  A(["Command: ctx.emit"]) --> B[("outbox_event,<br/>in the same transaction")]
  B --> C["Worker every 1 s:<br/>500 with SKIP LOCKED"]
  C --> D["onEvents subscribers"]
  D --> E[("job: webhook.deliver…")]
  E --> F{"Delivered?"}
  F -->|yes| G(["Published"])
  F -->|no| H["Retry with increasing<br/>backoff, up to 1 h"]
  H --> E
  A -.->|rollback| X(["The event never existed"])
```

`ctx.emit` inserts into `wms.outbox_event` inside the command's transaction.
The worker (`worker.ts`) runs in the same process (or separately with
`WORKER_ONLY=true`; `WORKER=false` turns it off in a process) and has three loops:

| Loop | Every | What it does |
|---|---|---|
| `audit` | 3 s | Seals the pending audit |
| `outbox` | 1 s | Takes up to 500 events with `FOR UPDATE SKIP LOCKED`, hands them to the subscribers (`onEvents`) and marks them published |
| `jobs` | 1 s | Takes a job from `wms.job` with `SKIP LOCKED`, runs it and retries with increasing backoff (up to 1 h) |

Plus the periodic tasks registered with `registerPeriodic`
(`storage-snapshot` every hour for 3PL billing, `edi-folder` every minute).
Registered jobs: `webhook.deliver`, `inbox.reprocess`, `import.validate`,
`import.apply`. Why all this lives in Postgres and not in Redis or a broker:
[ADR 0007](../../../adr/0007-worker-de-trabajos-en-postgres.md).

To enqueue from a command, insert into `wms.job` with `ctx.tx`: the job
only exists if the command commits.

## 11. Integrations

The full journey of an external message (signature, duplicates, mapping,
review and reprocessing) is in [docs/diagramas.md, 2](../../../diagramas.md#2-una-instrucción-externa).
In short:

```mermaid
flowchart LR
  A(["Message with envelope"]) --> B{"Signature and id?"}
  B -->|bad or repeated| X(["Rejected or returns the original"])
  B -->|good| C{"Active mapping?"}
  C -->|no| R["Requires review"]
  C -->|yes| D(["A command with the id as its key"])
  R -->|fix and reprocess| C
```

Summary; the detail with `curl` examples is in
[docs/integraciones.md](../../../integraciones.md).

- **Inbox with envelope**: `POST /api/integrations/<endpoint>/messages` with
  `X-Almacen-Message-Id` (unique), `X-Almacen-Message-Type` with a version
  (`pedido@1`) and an optional HMAC signature with a date. The type picks a **versioned
  mapping** that translates the JSON into a command; with no mapping, the message is marked
  failed with the reason. The same id is processed once.
- **JSON**: declarative mapping (`integrations/mapping.ts`) with `path`, `const`,
  `map`, `default`, `required`, types and arrays.
- **EDI X12** (`integrations/x12.ts`, `x12-load.ts`): 940 and 943 come in; 945, 856, 944 and 846
  go out by webhook with `format: "x12"`. SFTP folder mounted at
  `EDI_INBOX_DIR`.
- **CSV and XLSX**: migration with templates generated from the schema of each
  importable command (`integrations/xlsx.ts`, `modules/imports.ts`) and exportable
  report builder reports (`/api/reports/:id/export`).
- **Webhooks**: signed, `https` only, no internal network unless
  `WEBHOOK_ALLOW_PRIVATE=true`, without following redirects.
- An integration runs with its API key's permissions and can't
  trigger destructive commands.

### 11.1 External equipment (scanners, printers, scales, RFID, conveyors, voice, lights and robots)

```mermaid
sequenceDiagram
  participant E as Device or gateway
  participant W as WMS
  E->>W: POST /api/devices/events with an aad_ token
  W-->>E: results per event: ok, duplicate, rejected or error
  E->>W: GET /api/devices/commands?wait=25
  W-->>E: pending commands: print, divert, robot_order, test
  E->>W: POST /api/devices/commands/ID/ack ok or reason
  Note over W: no ack in time: exception and device.alert event
  Note over E,W: wrong token 60 times in a minute: 429
```

The WMS doesn't speak each device's protocol: it speaks a **contract** (package
`@almacen/device-contract`, `apps/device-contract/src/index.ts`). The gateway
(`apps/gateway`) or the device itself translates between that contract and HID, serial,
TCP, MQTT, OPC UA, Modbus or VDA 5050.

This section is the **server** side. Installing and configuring the gateway, the
SDK and the wire format for other languages are in the
[equipment manual](../../../manuales/equipos/README.md); robots, PLCs, lights and voice in
[automation](../../../manuales/equipos/automatizacion.md); registering and testing from the
screen, in the administration manual (13.3 and 13.4).

- **Events** (device → WMS): `heartbeat`, `scan`, `weight`, `rfid_read`,
  `divert_confirm`, `light_ack`, `voice_confirm`, `robot_state`,
  `command_result`.
- **Commands** (WMS → device): `print`, `tare`, `divert`, `light_on`,
  `light_off`, `speak`, `robot_order`, `test`.
- Every message carries `id` (uuid), `deviceCode` and `at` (ISO 8601). Repeating an
  `id` doesn't duplicate anything.

**Registration and token.** `device.register` (permission `device.manage`) stores the type,
protocol, configuration **without secrets** (it rejects keys like `password`,
`token`, `apiKey`), assigned operator, station (location) and gateway. It returns
the token (`aad_…`) **only once**: the database keeps only its `sha256`, and in the
command log the result is stored as `[oculto]` (hidden)
(`secretResultFields` in `core/registry.ts`; it also applies to `apikey.create`
and `apikey.rotate`). `device.rotate_token` issues a new one and can keep the
previous one alive for a few minutes (`graceMinutes`). `device.archive` cuts off the token
instantly and cancels its pending commands.

**Who runs it.** Each device has a "technical user": an actor of type
`device` (`security/actors.ts`, `deviceActorOf`) with minimal permissions according to its
type (`DEVICE_PERMISSIONS`: lights and voice can `pick.confirm` and `pick.short`;
robots, `replenish.confirm` and `putaway.confirm`) and scope only in its own warehouse.
`command_log.actor_kind = 'device'` and `actor_id = device.id`.

**Routes** (`http/devices.ts`, authenticated with `Authorization: Bearer aad_…`):

| Route | What it does |
|---|---|
| `POST /api/devices/events` | List of events (max. 500). Response `{ results: [{ id, status, result?, error? }] }` with `ok`, `duplicate`, `rejected` or `error` per event. |
| `GET /api/devices/commands?wait=25` | Pending commands for the device and for the ones it connects as a gateway. Long poll up to 25 s; it answers as soon as one is enqueued. |
| `POST /api/devices/commands/:id/ack` | `{ ok, reason? }`. Repeating the ack changes nothing; an ack for an expired command gives 409. |
| `POST /api/device-tools/test/:code?wait=10` | (Person's session) sends `test` and waits for the answer: `{ ok, status, latencyMs, message }`. |
| `GET /api/me/device-input?after=<id>&wait=20` | (Person's session) what their ring scanner, scale or RFID reader sent to their scanner screen. |

Limit **per device** (`DEVICE_RATE_LIMIT_PER_MINUTE`, 1200): a gateway with
many devices comes from a single IP, which is why these routes don't use the per-IP
limit. So no one can guess tokens blindly, 60 wrong tokens in a minute
from the same IP give 429 until the minute is over. A gateway (`gatewayCode` at registration) speaks for its devices with **one**
token; an event from a device that isn't its own (or from another organization) is rejected
with `unknown_device`.

**Examples with curl** (the token goes in an environment variable, never in a
file in the repo):

```sh
export AAD_TOKEN=aad_...   # the one device.register showed
# One scan from ring scanner ESC-07
curl -s -X POST http://localhost:8080/api/devices/events \
  -H "Authorization: Bearer $AAD_TOKEN" -H 'content-type: application/json' \
  -d '[{"id":"'$(uuidgen)'","deviceCode":"ESC-07","at":"'$(date -u +%FT%TZ)'","type":"scan","data":"A-01-01-01"}]'
# Fetch commands (waits up to 25 s)
curl -s "http://localhost:8080/api/devices/commands?wait=25" -H "Authorization: Bearer $AAD_TOKEN"
# Confirm a command (or reject it with a reason)
curl -s -X POST http://localhost:8080/api/devices/commands/<id>/ack \
  -H "Authorization: Bearer $AAD_TOKEN" -H 'content-type: application/json' -d '{"ok":false,"reason":"sin papel"}'
```

**How each event ties into the business** (`modules/devices.ts`). Each event
comes in as the internal command `device.event` with the idempotency key
`device-event:<id>`, and it calls the existing commands with `ctx.call`: no
duplicated logic.

| Event | What it does |
|---|---|
| `scan` | Scanner with an assigned operator: it goes to their scanner screen's queue (`wms.device_input`, query `me.device_input`). In tunnel mode (`config.mode = "tunnel"` or type `conveyor`): it looks up the box or the LPN; if the box is closed, it asks the sorter for the divert. |
| `weight` | The device's latest weight (`view.station_weight`); if it's stable and the scale has an operator, it goes to their scanner screen (packing and receiving by weight, `actualWeightKg`). |
| `rfid_read` | Each EPC: SGTIN-96 → GTIN-14 → `item_barcode` (`devices/sgtin.ts`, with tests) or LPN by `lpn.epc` (`lpn.epc_set`). Summary per SKU with serials, LPNs and unknowns, to the operator's scanner screen. |
| `divert_confirm` | Saves the lane in `container.sorter_lane`; if `ok: false` or the box doesn't exist, it opens a `divert_failed` exception. |
| `light_ack` | Takes the oldest unconfirmed light in that slot and runs its `onConfirm` (`pick.confirm`, the same one the scanner uses); with `short` or a lower quantity, `pick.short`. |
| `voice_confirm` | Understands "listo 5", "cinco", "corto 2" (Spanish for "done 5", "five", "short 2"; `devices/voz.ts`), checks that the task belongs to that operator and calls `pick.confirm`/`pick.short`; it answers with a `speak` command. If it fails, it says so by voice too. |
| `robot_state` | Records the state on the task; `arrived` at the destination confirms with `replenish.confirm` or `putaway.confirm`; `error` opens a `robot_error` exception. |
| `command_result` | Same as the ack over HTTP. |

**Commands the business requests** (`modules/devices-core.ts`), inside the
transaction of the command that requests them; the multi-level settings
decide which device each warehouse, zone or station uses:

| When | Command | Setting |
|---|---|---|
| `pack.close` | `print` (the box's ZPL) | `devices.print_on_pack_close` + `devices.label_printer` (warehouse, zone, location/station, owner) |
| `label.print` with the code of a printer device | `print` | — |
| `pack.close` and a tunnel scan | `divert` with a lane | `devices.sorter` (warehouse, zone) and `devices.sorter_lanes` (`{ "DHL": "3", "*": "9" }`, no lane → `EXC`) |
| When pick tasks are created (`wave.release`, `order.release`) | `light_on` per location | `devices.light_module` (zone or location) |
| A putaway, replenishment or move task leaving a zone with robots | `robot_order` (the task is assigned to the fleet) | `devices.robot_fleet` (warehouse, zone); the worker dispatches it with `device.dispatch_robots` every 3 s |
| Voice answer | `speak` | — |

If the organization has no devices of a type, the hooks run no extra
query: the active device types are cached in memory for 5 s
(`activeKinds`) and forgotten when a device is registered, changed or archived. Measured
with `pnpm bench -- --rf` (`BENCH_SCALE=0.1`): `pack.close` stays at 21
queries and 12 round trips, the same as before this wave.

**Expiration and alerts.** A command with no ack within `devices.ack_timeout_seconds`
(120 by default, per warehouse) is marked expired by the worker
(`device.expire_commands`, every 5 s), which opens a `command_expired` exception and
publishes the `device.alert` event (useful for webhooks). A command sent with no
ack in 20 s is resent (same `id`).

**Tables** (migration `190_equipos.sql`, RLS per organization, no DELETE):
`device`, `device_presence` (latest signal and weight), `device_command`,
`device_journal` (**append-only** log: every event and every step of every
command), `device_input` (queue per operator, append-only) and `device_exception`.
Queries: `view.devices`, `view.device_activity`, `view.device_command`,
`view.device_exceptions`, `view.station_weight`, `me.device_input`.

**Tests**: `apps/server/test/equipos.test.ts` uses a "fake device" (an
HTTP client with the token) for each event and command, and the errors: fake,
rotated or archived token, repeated event, event from another organization, expired
command, late ack and token brute force.
`apps/server/test/equipos-cable.test.ts` tests the full path without
hardware: the server listening on a real port, the SDK
(`@almacen/device-sdk`) and the full gateway (`@almacen/gateway`) with the
simulated printer and scale, including the assistant's test
(`/api/device-tools/test`).

**Production image.** The contract is compiled to JS (`pnpm -r build`) and the
image uses it with `NODE_OPTIONS=--conditions=almacen-dist` (Node doesn't run
TypeScript inside `node_modules`). In development and tests the source code
is used.

## 12. API and OpenAPI

| Route | What it does |
|---|---|
| `POST /api/commands/:nombre` | `{ input, dryRun?, idempotencyKey?, ruleData? }`; 200 `done`/`dry_run`, 202 `pending_approval` |
| `POST /api/queries/:nombre` | `{ input }`, read-only |
| `GET /api/meta` | Commands, queries and settings with JSON Schema and whether you can use them |
| `GET /api/openapi.json` | OpenAPI 3.1 generated from the registry (also in `docs/openapi.json`) |
| `GET /api/health` | Health (runs `SELECT 1`) |
| `POST /api/auth/login`, `logout`, `change-password` | Session |
| `GET /api/setup/status`, `POST /api/setup` | First web startup (only with `SETUP_TOKEN`) |
| `POST /api/integrations/:endpoint/messages` | Integrations inbox |
| `GET /api/import/template/:comando`, `POST /api/import/parse`, `GET /api/import/:lote/errors.csv` | Migration |
| `POST /api/reports/export`, `GET /api/reports/:id/export` | Reports in XLSX or CSV |
| `POST /api/ai/ask`, `propose`, `suggest-mapping`, `explain` | Assistant (off by default) |
| `POST /api/audit/verify` | Verifies the audit chain |
| `GET /api/doctor` | Security diagnosis of the installation |

Authentication: session cookie (`SameSite=Strict`, with the
`x-almacen-csrf: 1` header in the browser) or `Authorization: Bearer` with a session
token or an API key (`aa_…`). The roles in `security.mfa_required_roles`
(by default `admin`) must have MFA turned on to use commands.

Errors: `{ error: { code, message, details } }`. Codes: `invalid` (422),
`not_found` (404), `forbidden` (403), `conflict` (409), `rule_blocked` (409),
`rule_needs_data` (422), `rule_error` (409), `too_large` (413), `internal`
(500, the detail goes to the log and not to the client).

HTTP defenses (`http/security.ts`): strict CSP, `X-Frame-Options: DENY`,
`nosniff`, `Referrer-Policy: no-referrer`, HSTS in production, maximum body
30 MB, `RATE_LIMIT_PER_MINUTE` per IP and `LOGIN_RATE_LIMIT` per 15 minutes.

## 13. Web app (PWA)

React 19, Vite 6 and `vite-plugin-pwa` (it installs as an app on Android, iOS,
Windows, macOS and Linux, and updates itself). The server serves it from
`WEB_DIST`; in development Vite runs on port 5173.

### 13.1 Screens

One page per file in `apps/web/src/pages/`, route and menu entry in
`App.tsx` (the entry only shows if `can('<permiso>')`). The
**Commands** page generates a form for any command from its JSON
Schema (`components/SchemaForm.tsx`), so a hand-built screen isn't needed
for each one, only for daily work.

![Commands: form generated from the schema](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/comandos.png?raw=true)

### 13.2 Declarative RF screens

```mermaid
flowchart TD
  A(["BASE_FLOWS in modules/ui.ts"]) --> B["ui.rf_variants variants<br/>validated with validateVariant"]
  B --> C["RfRunner draws the step"]
  C --> D["rf-engine: isVisible, autoAnswer,<br/>nextIndex, parseGs1"]
  D --> E{"Next step visible?"}
  E -->|yes| C
  E -->|no| F["Sends the flow's command"]
  F --> G(["renderDone: what was done"])
  D -.->|offline| H["Asks every step"]
```

The terminal flows (receive, put away, pick, count, move, load,
build pallet…) are **data** in `BASE_FLOWS` of `modules/ui.ts`: which command
they call and what each step asks for (`scan`, `number`, `text`, `date`, `choice`), whether
the step is optional, which value from the task is expected to be scanned or proposed,
whether it repeats and whether it requires scanning. `apps/web/src/rf/RfRunner.tsx` draws them.

Companies create **variants** without code (setting `ui.rf_variants`, per
organization or warehouse): change the order, texts, default values, hide
steps or require double entry. For bigger changes (adding or removing steps,
a different command, new flows) there's the Flow designer
([13.8](#138-flow-designer-format-validation-and-versions)); the query
`view.rf_flows` (in `modules/flows.ts`) merges what's published there with these flows. `validateVariant` prevents removing a required
field that has no default value, or inventing fields the command doesn't know;
an invalid variant isn't saved.

**Shared step engine.** Which screen comes next is decided by
`modules/rf-engine.ts`, which is **copied as-is** into
`apps/web/src/rf/engine.ts` (the test `rf-pasos.test.ts` fails if they drift apart;
if you change one, copy it to the other). They're pure functions: `isVisible` (steps with
`showIf`, for example `item.lot`, `task.lot_code`, `result=partial`,
`changed:toLocationCode`, and `extra` steps behind **More details**),
`autoAnswer` (a single option, quantity 1 from the task), `nextIndex`,
`parseGs1`/`gs1Values` (GS1-128 labels), `renderDone` (the message saying what was
done, the flow's `done` template) and `walk`, which walks a flow with a case and
counts screens, scans and keystrokes. The shortcuts each warehouse applies are
the `ui.rf_speed` setting (query `view.rf_speed`); what the scanned item
tracks comes from `view.rf_scan` (with `receiptId`, also what's missing from the ASN).
Offline, the scanner doesn't know what the item tracks and asks every step.

`src/docs/rf-pasos.ts` defines the measured cases (happy path and exceptions) and
builds the before/now table; `pnpm docs:generate` writes it into the user
manual between the markers `<!-- rf-pasos:inicio -->` and `<!-- rf-pasos:fin -->`, and
`pnpm docs:check` (CI) fails if it's out of date. `test/rf-pasos.test.ts` compares
each case against a budget: if a change raises a number on purpose,
update the budget and regenerate the table.

| RF menu | A step of a move |
|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-menu.png?raw=true" width="220" alt="RF menu on a phone"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-mover-paso.png?raw=true" width="220" alt="Move step on a phone"> |

### 13.2.1 Custom table views

`DataTable` (`components/ui.tsx`) uses `useTableView` (`components/ViewBar.tsx`):
visible columns and their order, per-column filters, search and sorting. The table's
key is `viewKey`, or the `name` if it's fixed (`inventario`, `olas`…;
names with uppercase codes don't save views). `viewKey={false}` turns it
off. Views live in `wms.view_pref` (migration 180: RLS per
organization, no DELETE, they're archived) and are handled with `view_pref.save`,
`view_pref.archive` and `view.view_prefs` (`modules/view-prefs.ts`, registered
from `registerUi`). The web app requests all of the person's views once per
session (`lib/viewPrefs.ts`) and keeps them in the local copy to see them offline.
A view is personal (`user_id`) or a role's (`role_id`, requires
`view_pref.role_default`); on opening, the person's default view opens, then
their role's, then the table as it comes.

### 13.3 Offline queue

```mermaid
flowchart LR
  A(["Command from the PWA"]) --> B{"Did it reach the server?"}
  B -->|yes| C(["Normal response"])
  B -->|no signal| D[("IndexedDB with the<br/>idempotency key")]
  D --> E["Back online: resends"]
  E --> F{"Response"}
  F -->|done or replayed| C
  F -->|conflict| G(["Stays in Not sent<br/>as a conflict, not lost"])
```

`lib/offline.ts` (IndexedDB). If a command doesn't get through for lack of signal, it's
saved with its idempotency key and resent when the network comes back; the
**Not sent** page shows the queue. If the server rejects it because another person
already did the same thing, it stays as a conflict; it's never lost silently. It also
keeps the latest copy of the tasks and flows so you can keep scanning without
signal. It's tested by `apps/e2e/tests/sin-red.spec.ts`.

### 13.4 Scanner

```mermaid
flowchart LR
  A(["Input to the field"]) --> B{"Where does it come from?"}
  B -->|scanner: milliseconds per key| C["Scan"]
  B -->|human keyboard| D{"Does the flow require scanning?"}
  D -->|yes| X["Rejected"]
  D -->|no| C
  B -->|camera| E{"Is BarcodeDetector available?"}
  E -->|yes| C
  E -->|no| F["ZXing on demand"]
  F --> C
```

- **RF scanner** (Zebra with DataWedge, Honeywell, any reader in keyboard
  mode): types the code and sends Enter. `rf/ScanField.tsx` tells the
  scanner (milliseconds per key) apart from someone typing; where the flow requires
  scanning, it rejects what was typed.
- **Camera**: `lib/scanner.ts` uses the browser's `BarcodeDetector` (Chrome on
  Android) and, if it doesn't exist, ZXing (Safari, Firefox), loaded only when
  needed. It reads Code 128, EAN-13/8, UPC-A, QR, Data Matrix, Code 39 and ITF.

### 13.5 Themes

The `ui.theme` setting (organization or warehouse) defines colors, typeface,
corner radius and density; the schema in `modules/ui.ts` requires WCAG AA contrast (4.5:1).
The presets live in `apps/web/src/lib/themes.ts`: grafito (Graphite, the default),
bosque (Forest), océano (Ocean), arena (Sand), noche (Night), and the industry ones botica (Drugstore), glaciar (Glacier), pasarela (Runway), taller (Workshop),
obra (Construction) and mercado (Market). To add one: the preset in `themes.ts` and its name in the
`enum` of `preset` in `themeSchema`.

Theme layer (wave 6): all the tokens (colors, typography, spacing,
radii, shadows and minimum sizes) are in the `:root` block of
`apps/web/src/styles.css`, and the components only use `var(--...)`. On top goes
the **theme package** (setting `ui.theme_package`: free variables and
limited CSS), which loads without recompiling and goes through `validarPaqueteTema`
(`src/core/theme-package.ts`, an exact copy in `apps/web/src/lib/themePackage.ts`;
CLI `pnpm tema:validar archivo.json`). Minimum sizes and focus are
protected. The e2e tests look for roles and names, not classes. Format,
rules and a prompt for an AI: [themes manual](../../../manuales/temas.md).

### 13.6 Desktop app (optional)

`apps/desktop` wraps the same PWA with Tauri 2 for Windows, macOS and Linux:
a local screen asks once for the server's address and then the window
loads the PWA from there (interface, updates and session the same as in the
browser). It adds start with the system and a single instance. Pages
from the server have no access to native functions
(`src-tauri/capabilities/default.json`). It's not a pnpm package: it's built with
`cargo tauri build` and needs each platform's system libraries
(steps in [apps/desktop/README.md](../../../../apps/desktop/README.md)). Advantages
over the installed PWA (USB printers, serial ports, startup) and costs
(code signing, per-platform installers) in
[ADR 0009, part 2](../../../adr/0009-rust-rutas-calientes.md#parte-2-app-de-escritorio-con-tauri-2).

### 13.7 Accessibility

Target: WCAG 2.2 AA. Per-person preferences in `lib/a11y.ts` (saved with
`me.set_accessibility` in `wms.app_user.a11y_prefs`, migration 150), announcements
with `aria-live` in `lib/announce.ts`, voice in `lib/voice.ts` and
`rf/VoiceAssist.tsx`, session warning in `components/SessionTimer.tsx` against
`GET /api/auth/session` and `POST /api/auth/session/extend` (absolute limit of
7 days, audited as `auth.session_extend`). The test
`apps/e2e/tests/accesibilidad.spec.ts` runs axe (`@axe-core/playwright`) and
fails on serious or critical violations. All of it in
[../accesibilidad.md](../../../manuales/accesibilidad.md).

### 13.8 Flow designer: format, validation and versions

The **Flow designer** screen (`apps/web/src/pages/Disenador.tsx`) edits
the scanner flows as a diagram. The logic lives on the server:

| File | What it has |
|---|---|
| `modules/flow-design.ts` | Format (`definitionSchema`), pure validation (`validateFlow`), diagram (`buildGraph`, `toMermaid`), pure dry run (`rehearse`) and documentation page (`flowDoc`) |
| `modules/flows.ts` | Commands `flow.validate`, `flow.rehearse`, `flow.save_draft`, `flow.publish`, `flow.rollback`; queries `view.flows`, `view.flow_versions`, `view.flow_doc`, `view.flow_catalog` and `view.rf_flows` (what the scanner runs) |
| `modules/command-designs.ts` | Macros (`macro.*`, `view.macros`, `view.macro_versions`) and command texts (`command_text.*`, `view.command_texts`) |
| `modules/design-store.ts` | Versions in `wms.design_version` (migration 260) |
| `docs/flujos-rf.ts` | Generated reference and the user manual's diagrams |

```mermaid
flowchart TD
  A(["Designer definition"]) --> B["flow.validate<br/>validateFlow + registry commands"]
  B --> C{"Errors?"}
  C -->|yes| D["Problems with step and index"]
  C -->|no| E["flow.save_draft<br/>new version (draft)"]
  E --> F["flow.publish<br/>revalidates, retires the previous one,<br/>generates doc_md"]
  F --> G["view.rf_flows<br/>warehouse → organization → built-in + variant"]
  G --> H(["RfRunner and rf-engine<br/>(the same engine as the diagram)"])
  F -.-> I["flow.rollback<br/>to a version or to built-in"]
```

**Format of a definition** (what `wms.design_version.definition` stores):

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

Each step uses the same properties as a `BASE_FLOWS` step
(`field`, `label`, `input`, `optional`, `options`, `optionLabels`, `expect`,
`prefill`, `default`, `hidden`, `confirmTwice`, `showIf`, `extra`, `confirm`,
`fill`) plus `validation` (`pattern`, `min`, `max`, `maxLength`, `message`), which
the scanner checks with `checkValue` from `rf-engine.ts` before moving on. What isn't
designed comes from the built-in flow (`basadoEn` in new `x_…` flows): where
the tasks come from (`taskKind`, `taskSource`), the previous step (`setup`) and
whether the lines are grouped (`linesField`). The flow's permission is the command's.

**Validation** (`validateFlow`, with the fixed name `flow.validate` because the
chatbot uses it too). It returns `{ ok, problemas[], mermaid, grafo, pasos, flujo }`;
each problem carries `nivel` (`error` or `aviso`, i.e. warning), `codigo`, `mensaje`, `paso`
(field) and `indice`:

| Code | What it checks |
|---|---|
| `falta_obligatorio`, `obligatorio_saltable` | Every required input field (the registry's JSON Schema) is entered or has a value. The automatic ones (`warehouseCode`, `taskId`, the previous step's id, the lines) are filled in by the scanner |
| `campo_desconocido`, `campo_automatico`, `paso_repetido` | The command knows the field; it isn't entered twice |
| `tipo_distinto`, `opcion_invalida`, `sugerido_invalido` | Tested against the command's **zod** schema (`safeParse` of the field with a value of the step's type, each option and the suggested value) |
| `patron_invalido`, `rango_imposible`, `rango_mas_amplio`, `largo_mas_amplio` | The step's validation isn't impossible or broader than the command's |
| `condicion_invalida`, `paso_inalcanzable`, `condicion_sin_efecto` | The `showIf` condition uses data that exists and can be met at that point (data entered later never meets it) |
| `nodo_inalcanzable`, `ciclo_sin_salida` | On the `buildGraph` graph: everything is reachable from the start and everything can reach "Salir" (Exit) (`graphReach`) |
| `escaneo_fisico`, `escaneo_quitado` | A required scan from the built-in flow isn't removed, or made optional, hidden or prefilled, without `escaneosQuitados` with a reason (it stays in the audit) |
| `mas_pasos` | Walks with `walk` the cases in `docs/rf-pasos.ts` for that flow and warns if screens, scans or keystrokes go up (the test `rf-pasos.test.ts` only measures the built-in ones; a published design doesn't break it, which is why it warns here) |
| `regla_desconocida`, `regla_archivada`, `regla_inactiva`, `regla_no_corresponde`, `regla_dudosa` | The hooked rules exist and their point (`PROCESS_COMMANDS`, `location.validate` in commands that move stock, `task.assign` with tasks) happens in the command |
| `version_nueva`, `titulo_repetido`, `variante_reemplazada`, `almacen_propio` | Clashes: someone saved another version (`baseVersion`), another flow with the same title in the warehouse, a `ui.rf_variants` variant, warehouses with their own design |
| `comando_desconocido`, `comando_no_permitido`, `comando_sin_tarea`, `comando_sin_previo`, `comando_sin_lineas`, `flujo_desconocido`, `falta_base`, `formato` | The command exists, isn't an administration one (`NOT_FROM_RF`) and receives the task, the previous step's id or the lines |

Hooking a custom rule doesn't change when it runs: the rule already applies in its
command by its scope. The flow **declares** that it depends on it; validation
checks that it exists and that it fits, and the diagram shows it.

**Dry run** (`flow.rehearse`): walks the definition with `rehearse` (the same
`isVisible` and `autoAnswer` functions as the scanner), builds the input and tests
the command with `bus.execute(..., { dryRun: true })` in its own transaction,
which is rolled back.

**Versions** (`wms.design_version`, with RLS per organization, no DELETE and a
trigger that prevents changing the saved definition). Each `save_draft` inserts
a version; `publish` revalidates it against today's registry and rules, asks for
`aceptoAvisos` if there are warnings, retires the published one and saves `doc_md` (the
`flowDoc` page); `rollback` with `toVersion` copies that definition into a new
version and publishes it, and without `toVersion` it retires the published one. At most one published
per design and level (unique index). `publish` and `rollback` require approval if
the `flows.publish_requires_approval` setting is on. `version: "ultima"`
publishes the latest draft (used by the migration between environments, section
`disenos` of `entorno/secciones.ts`).

**Documentation that doesn't drift.** `pnpm docs:generate` writes
`docs/referencia/flujos-rf.md` (the built-in flows, which are the ones published
by default) and, in the user manual, one diagram per flow between the markers
`<!-- rf-diagrama-…:inicio -->`. Both come from `buildGraph`, which asks the
scanner's engine how each step behaves; `pnpm docs:check` fails if
someone changes a flow in `ui.ts` without regenerating, and also if a new built-in
flow isn't in `FLOW_REGIONS` (`src/docs/flujos-rf.ts`). What an
organization publishes in its installation is documented on publishing
(`view.flow_doc`).

**Macros** (`command-designs.ts`): `{ title, description, params[], steps[] }`;
each step is `{ command, input }`, where each value is a literal, `{ "param": "x" }` or
`{ "paso": 1, "campo": "lpnCode" }` (an earlier step). `validateMacro` rejects
destructive commands, ones with approval (inside `ctx.call` it would be skipped) or
administration ones, missing required data, forward references and
types that the command's zod doesn't accept. `macro.run` calls each step with
`ctx.call` in the same transaction: it checks each command's permission for
whoever runs it and, if one fails, everything is rolled back. There are no expressions or code:
values are only copied.

**What can only go in code.** New logic (validating something that can't be
expressed with a custom rule, moving inventory another way, a calculation),
new commands, new task types, new step or condition types in the
scanner's engine, and new exception buttons on the scanner
(`RF_EXCEPTION_BUTTONS` in `flow-design.ts` describes the ones in
`RfRunner.tsx`). That's done with a new command (17.1), an extension in the
`local` layer (3.3) or a new built-in flow (17.2). Arbitrary code is never run
from a screen.

**Names and good practices.** Commands `modulo.accion` in English and
lowercase (`inventory.relabel_bulk`); built-in flows with a short id in
English (`pick_cluster`); designed `x_` flows in Spanish (`x_recibir_frio`);
macros with a verb and an object (`recibir_y_acomodar`). One change per version, with
a note; design and dry-run in test or dev, publish in a pilot warehouse and take it
to production with the configuration package ([environments manual](../../../manuales/ambientes.md)).

### 13.9 System process designer (wave 8)

The designer's **System processes** tab (`/disenador?vista=procesos`,
`apps/web/src/pages/DisenadorProcesos.tsx`) edits the complete processes, not
just the scanner screens: Receiving, Putaway, Cycle count, Picking and
shipping, Replenishment, Returns, Transfers, and Integrations and events. A
process is a sequence of **stages**; each stage uses commands that already exist
in the registry. **No programming** happens on the screen: the logic stays in each
module, and what's configured is which stages are used, in which allowed order,
which optional ones are on, which role does them, conditions (item
class, owner, zone), whether they require approval, the automatic
triggers and who reads each event.

| File | What it has |
|---|---|
| `modules/process-design.ts` | Built-in catalog (`PROCESSES`, taken from each module's real code), format (`processDefinitionSchema`), pure validation (`validateProcess`), what has a real effect (`effectsOf`), diagram (`toProcessMermaid`) and page (`processDoc`). `KNOWN_EVENTS` is the list of events the code emits (a test compares it with the real `ctx.emit` calls) |
| `modules/processes.ts` | Commands `process.validate`, `process.save_draft`, `process.publish`, `process.rollback`; queries `view.processes` and `view.process_versions`. It builds the validation context with roles, codes, saved settings, custom rules and webhooks |
| `modules/process-gates.ts` | The **real effect**: `stageOn` and `triggerOn` read the published version (warehouse → organization → built-in) once per transaction |
| `wms.design_version` with `kind = 'process'` | The versions (migration 270 widens the `CHECK` from 260): same rules as flows (immutable, one published per level, no DELETE, RLS) |
| `docs/procesos.ts` | `docs/referencia/procesos.md`, generated with `pnpm docs:generate` |

**Format of a definition:**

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

Built-in stages and triggers are recognized by their `id`; in them you can't
change the commands, whether they're required, or their minimum order (the catalog's
`despuesDe`). New stages and triggers have an `x_…` id and **only
document**.

**What has a real effect and what only documents.** On publishing, these elements
change operations because the module's code asks the published
version (`stageOn` or `triggerOn`) before doing it. Off wins over the
setting; on, the setting keeps deciding the details as always:

| Process | Element | Read in | When turned off |
|---|---|---|---|
| Receiving | Stage "Quality inspection" (accepts a condition by class and owner) | `inbound-core.ts`, `qaPolicyFor` | Nothing is held because of `inbound.qa_inspection` or the supplier (what's held for temperature, shelf life or `receive_to_quarantine` stays held) |
| Receiving | Trigger "Putaway ready on receiving" | `inbound-core.ts`, `createPutawayTask` | Putaway tasks are created on hold until `receipt.release_putaway` (like `inbound.putaway_release = manual`) |
| Putaway | Stage "Take to an intermediate zone (two steps)" (class and owner) | `inbound-core.ts`, `createPutawayTask` | It goes straight to the final location even if `inbound.putaway_two_step` is on |
| Cycle count | Four event triggers | `counts.ts`, `triggerCount` | That event doesn't create counts even if `count.event_triggers` includes it (manual requests still do) |
| Picking and shipping | Stage "Seal when closing the load" | `loads.ts`, `load.close` | It closes without a seal even if `load.require_seal` is on (a seal that was entered is still checked) |
| Picking and shipping | Trigger "Label when closing the box" | `devices-core.ts`, `printOnPackClose` | Nothing prints even if `devices.print_on_pack_close` is on |
| Returns | Stage "Inspect" (class and owner) | `returns.ts`, `rma.receive_line` | What arrives in good condition and unmarked goes straight back to available |

Everything else (order, roles, conditions and approval of stages with no real
effect, new stages and triggers, event consumers) **only
documents**: it stays in the diagram, in `doc_md` and in the manual, and the screen
marks it "Documents only" on each element. For something new to have an effect, it
has to be programmed: add the element to the catalog with its `cableado` (wiring) and call
`stageOn`/`triggerOn` at that point in the module, with its test in
`test/procesos.test.ts`.

**Validation** (`validateProcess`; returns `{ ok, problemas[], mermaid, efectos[] }`).
Errors prevent saving and publishing; warnings are accepted on publishing
(`aceptoAvisos`):

| Code | Level | What it checks |
|---|---|---|
| `etapa_obligatoria` | error | A required stage removed or turned off |
| `orden_imposible`, `ciclo`, `etapa_repetida` | error | What must come first comes first (for example shipping before picking); no cycles between new stages and no repeated stages |
| `comando_no_existe`, `etapa_desconocida`, `comandos_fijos`, `obligatoria_fija`, `orden_fijo` | error | Real commands from the registry; built-in stages aren't rewritten |
| `rol_no_existe`, `rol_sin_permiso` | error | The role exists in the organization and has the permission for each command in its stage (`hasPermission`) |
| `condicion_nunca`, `condicion_choca`, `condicion_sin_efecto` | error | Codes that exist, non-empty lists, a class and an owner with some item in common; a required stage can't be conditional; a stage with a real effect only accepts the conditions its point in the code knows how to evaluate |
| `aprobacion_imposible` | error | Marking approval on a stage whose commands never require it |
| `disparador_duplicado`, `disparador_desconocido`, `disparador_sin_etapa`, `disparador_fijo` | error | No repeated triggers (by id, or by stage and what it creates); one that's on needs its stage active |
| `evento_desconocido`, `evento_repetido` | error | The event exists in `KNOWN_EVENTS` |
| `evento_sin_consumidor` | warning | No one reads it: no active subscribed webhook and no noted consumer |
| `choque_ajuste` | error | An element with a real effect turned off while a **saved** setting (not the default value) asks for it at some level that applies to that warehouse; the message says which one |
| `condicion_limita_ajuste`, `control_apagado`, `regla_sin_efecto`, `version_nueva` | warning | The condition leaves out part of what the setting asks for; what happens when a control is turned off; active custom rules hooked to commands in a stage that's off; another version saved while editing |

If someone changes a setting **after** publishing, the published process
rules (off wins) and the next review of the process flags it as
`choque_ajuste`.

**Versions, permissions and environments.** Same as flows: `process.edit`
saves drafts, `process.publish` publishes and rolls back (with approval if
`flows.publish_requires_approval` is on), and only administrators have them
by default; supervisors can view (`view.processes`). Publishing emits the
`process.published` event and saves `doc_md`. Published processes travel in the
`disenos` section of the configuration package (`process.save_draft` +
`process.publish` with `version: "ultima"`).

**Chatbot.** With a message that says "proceso" (for example "en el proceso de
devoluciones apaga la etapa inspeccion", i.e. "in the returns process, turn off the inspection stage"), the *flow* mode uses `doProcess` from
`ai-chat.ts`: it reads `view.processes` as data, the model proposes the complete
definition, it's validated with `process.validate` as a dry run and only
`process.save_draft` is proposed, which the person confirms. `process.publish` and
`process.rollback` are never proposed from the chat (`proposableCommands` in
`ai.ts`). Scenario tests can call `process.validate` like
any allowed command.

**Fixed names on the screen** (the tests, screenshots and
manuals use them; these are the Spanish labels): tabs `Pistola (RF)` (Scanner (RF)) and `Procesos del sistema` (System processes); list `Procesos` (Processes)
(role `listbox`, one option per process with its name); regions `Diagrama del
proceso` (Process diagram) and `Pasos del proceso` (Process steps) (buttons `Agregar paso`, `↑ Subir`, `↓ Bajar`,
`Quitar`: Add step, Move up, Move down, Remove); buttons `Revisar`, `Guardar borrador`, `Publicar` and `Regresar a una
versión` (Check, Save draft, Publish, Return to a version); status region `Revisión` (Review). Test: `apps/e2e/tests/disenador-procesos.spec.ts`.

### 13.10 Terminal mode: VT100/VT220 scanners without a browser

Package `apps/terminal` (TypeScript, Node 22, runs with `tsx` like the
gateway). It serves the RF flows in text mode over **SSH** (the `ssh2` npm
library, JavaScript only) and, if turned on, over **telnet** (off by default:
plain text). It's just another client of the server: it signs in with
`POST /api/auth/login` (which returns the token for clients without a cookie), sends
`Authorization: Bearer` and uses `/api/queries/*` and `/api/commands/*` with an
idempotency key. It doesn't touch the database or skip validations.

```mermaid
flowchart TD
  subgraph Pistola
    E["VT100/VT220 emulator<br/>keyboard and scanner"]
  end
  subgraph Terminal["apps/terminal"]
    SSH["servidor-ssh.ts / servidor-telnet.ts<br/>(transport)"] --> C["conexion.ts<br/>keys, inactivity, BEL"]
    C --> S["sesion.ts<br/>same logic as RfRunner.tsx"]
    S --> M["the server's rf-engine.ts<br/>(nextIndex, buildCommandInput…)"]
    C --> PT["pantalla.ts<br/>layout and minimal redraw"]
    S --> R["registro.ts<br/>one session per person, resumes"]
    S --> A["api.ts<br/>HTTP + Bearer + idempotency"]
  end
  E <-->|"bytes"| SSH
  A -->|"view.rf_flows, view.rf_scan,<br/>commands"| W["WMS server"]
```

**No duplicated logic.** The terminal imports the **same file**
`apps/server/src/modules/rf-engine.ts` (not a copy; the PWA uses its identical
copy `apps/web/src/rf/engine.ts`, checked by `rf-pasos.test.ts`). In
wave 8, what used to live inside `RfRunner.tsx` to build the
command was moved there: `buildCommandInput` (the command's input and the final message's data),
`countLine` (count line), `doneMessage`, `choiceLabel` and `CHOICE_LABEL`.
`RfRunner.tsx` and `sesion.ts` call those functions, so with the same
data they send the same input. The flows come from `view.rf_flows`: variants
from Customize and flows published from the Designer apply the same way. What
`sesion.ts` reproduces from `RfRunner.tsx` (and has to be kept in step):

| In RfRunner.tsx | In sesion.ts | Notes |
|---|---|---|
| `accept`, `goFrom`, `finish`, `send` | `aceptar`, `goFrom`, `finish`, `enviar` | Same order: GS1, expected value, `checkValue`, double entry, `needsItemInfo` |
| `lookupItem` (1.5 s wait) | `lookupItem` | `view.rf_scan` with a cache per code and receipt |
| `take`, `release`, `afterTask` | `tomar`, `soltar`, `afterTask` | `chainNextTask` the same |
| Exception buttons | `excepciones()` (F6) | `pick.short`, `putaway.report_full`, `putaway.pause`, `replenish.short`; they're the ones in `RF_EXCEPTION_BUTTONS` of `flow-design.ts` |
| `ruleAsk` (custom rule data) | `regla` mode | Resends with `ruleData` |
| `ScanField`: a scan if 4+ keys with under 35 ms on average | `tiempos` per character | Decides `keyed` in receiving and "scan only" |

If you add an exception button or a special step to the browser
scanner, add it to `sesion.ts` and to the parity test too.

**Screen (`pantalla.ts`).** `acomodar(vista, ancho, alto)` lays out the title
(with progress on the right), body, message (takes priority over the body),
input and footer on a grid; it never writes the last column of the last
row (some terminals scroll the screen). `Pantalla.dibujar` compares
against what was already sent and, for each row that changed, sends only the
different stretch (`ESC[f;cH` + text). Basic VT100 only: cursor positioning and
`ESC[2J`; no colors or cursor hiding. `aTexto` leaves printable ASCII (removes
accents, swaps symbols) and strips control characters that come in the
data (a barcode can't send escape sequences to the scanner).

**Keys (`teclas.ts`).** `LectorTeclas` assembles keys from bytes that may
arrive split: Enter (`CR`, `LF`, `CRLF`, `CR NUL`), Delete (`DEL`, `BS`),
F1–F12 in three dialects, arrows and Ctrl-letter. The GS1-128 `GS` (0x1D) is
kept as data. `mapaDeTeclas` reads `TERMINAL_TECLAS` and rejects repeated or
reserved keys.

**Session and resuming.** The session lives in the service's process, not in the
connection: if the connection drops, `registro.ts` keeps it for `TERMINAL_RETOMA_MIN`
and hands it to the next connection that signs in with the same user (the old
token is closed with `/api/auth/logout`). Before sending a command, it saves
`pendiente` with its key; if the network fails (`fetch` throws), it goes into
`reintentar` (retry) mode and Enter sends the **same key**: the server's bus returns the
result it already saved without applying it twice (4.2). If the server session
expires mid-task (401), when the same person signs in again they continue where
they were; if another person signs in, they inherit nothing. A session's keys are
handled in line (`cola`), even if two connections touch it for an instant.

**Security.** SSH: ed25519 host key created the first time in a file
with 600 permissions outside the repo (`llaves-terminal/` in `.gitignore`, a volume
in Docker) or read from `TERMINAL_SSH_LLAVE`; `SHA256:` fingerprint in the log. No
`exec`, `sftp`, subsystems or port forwarding are accepted. `TERMINAL_SSH_CLAVE`
is optional (constant-time comparison). The WMS password is neither stored
nor shown. Failed attempts: 5 per connection and `TERMINAL_INTENTOS_MAX` per
scanner address every 15 minutes (`limite.ts`), on top of the server's account
lockout. Telnet only with `TERMINAL_TELNET=true`, with a warning in the
log. On shutdown (`SIGTERM`), the taken tasks are released and the
sessions are closed.

**Speed.** `pnpm --filter @almacen/terminal bench` (`apps/terminal/bench/medir.ts`;
it also runs in the CI performance job). It measures rendering per profile and the
full Move flow over SSH against the real server, compared with the `fetch`
the browser scanner does. On the development machine (4 CPU Xeon
2.1 GHz, Node 22, Dec 23, 2026, 150 rounds):

| Measurement | p50 | p95 |
|---|---|---|
| Render of a step change, 20×16 | 0.014 ms | 0.024 ms |
| Full-screen render, 80×24 | 0.017 ms | — |
| Terminal: screen without the server (scan source) | 0.7 ms | 1.0 ms |
| Terminal: screen with `view.rf_scan` (item) | 7.7 ms | 13.1 ms |
| Browser: `fetch` of `view.rf_scan` | 7.5 ms | 12.2 ms |
| Terminal: screen with `inventory.move` (destination) | 11.7 ms | 16.6 ms |
| Browser: `fetch` of `inventory.move` | 8.9 ms | 14.7 ms |

What the terminal adds to a screen with a command: about 3 ms (SSH, the
service and drawing); to a query, under 1 ms. A full round of the
Move flow is about 340 bytes toward the scanner. Important: without
`setNoDelay` on the SSH socket, TCP batches small packets and each screen
took ~87 ms; that's why `servidor-ssh.ts` and `servidor-telnet.ts` turn it on.

**Tests** (`apps/terminal/test`, vitest with real Postgres, database
`<TEST_DATABASE_NAME>_terminal`): screen (ASCII, profiles, redraw, render
under 1 ms), keys and configuration (telnet off by default), 20×16 flows over SSH
against the real server (receive, put away, pick with a custom rule
that asks for data, count, move, and a flow published from the Designer with
validations), parity with the browser scanner (same input field by
field walking the engine like `RfRunner.tsx`), resuming after a cut, retrying
with the same key without duplicating, one person per terminal, inactivity,
16×8 profile per SSH user, telnet with NAWS, paged help at 16×8 and the attempts limit per scanner. In
development the package depends on `@almacen/server` so that `pnpm -r test` runs its tests
after the server's (they don't share a database).

**What it doesn't do.** It doesn't save the session to disk: if the service restarts, the
person signs in again and starts the line over (what was already sent is on the server).
It doesn't work offline like the PWA (the terminal scanner depends on the service;
the service retries against the WMS). Macros aren't run from any
scanner (they're kept off the scanner by design, `NOT_FROM_RF`). All the real
hardware (scanners, emulators) is **tested with a simulator only**.

## 14. Tests

| What | Where | How to run it |
|---|---|---|
| Server (unit and integration against real Postgres) | `apps/server/test/*.test.ts` | `pnpm test` (uses `TEST_ADMIN_DATABASE_URL` and `TEST_DATABASE_NAME`) |
| End to end, 5 combinations | `apps/e2e/tests/` | `pnpm --filter @almacen/e2e e2e` ([apps/e2e/README.md](../../../../apps/e2e/README.md)) |
| The plan's performance | `src/cli/bench.ts` | `pnpm bench` (`BENCH_SCALE=0.1` for a short version) |
| Speed of each RF scanner command | `src/cli/bench-rf.ts`, budgets in `src/cli/presupuestos-rf.json` | `pnpm bench -- --rf` (only this part; it also runs inside `pnpm bench`) |
| Operating scales | `src/cli/bench-escalas.ts` | `pnpm bench -- --escenario tienda\|plaza\|almacen` |
| Industries (one day of operation with exceptions) | `test/nichos.test.ts` | included in `pnpm test` |
| Web (utilities) | `apps/web/src/lib/*.test.ts` | `pnpm --filter @almacen/web test` |

- `test/helpers.ts` creates a clean database, migrates, creates the `wms_app` role without
  `DELETE` and an organization (`createTestEnv`). It provides `run`, `query`,
  `basicWarehouse`, `makeUser`, `otherOrg` and `ledgerMatchesBalances`. Only one
  call to `createTestEnv` per file; the files run serially.
- Every test that touches something sensitive comes with its negative permissions test.
- Playwright: `desktop-chromium`, `desktop-firefox`, `tablet-webkit` (iPad),
  `mobile-chromium` (Pixel 7) and `mobile-webkit` (iPhone 14), plus the
  `setup` project that seeds data.
- Bench: 10,000 simultaneous movements with matching balances, latency of an
  RF command, a 2,000-line wave, 50,000 items with 3% errors,
  100,000 balances in a dry run and the speed of each scanner command (see
  [15.1](#151-performance-rf-scanner-speed)); it exits with code 1 if
  a criterion fails.
- Scales: store (4,000 items, p95 < 300 ms), shopping center (50 tenants, 20
  at once, p95 < 500 ms and zero rows from another tenant), warehouse (50,000
  items, 20,000 locations, 50 operators; screens < 1 s, large wave
  < 60 s).

## 15. CI

`.github/workflows/ci.yml`, on every push and PR. Nothing goes into `main` while red.

| Job | What it checks |
|---|---|
| `test` | `pnpm typecheck`, `pnpm lint`, generated documentation (on `main` `pnpm docs:check`; on branches `pnpm docs:generate`, see [15.3](#153-documentation-that-generates-itself)), `pnpm docs:lectura` (README per package, AGENTS.md, llms.txt and summaries, see [docs/lectura.md](../../../lectura.md)), `pnpm docs:enlaces`, `pnpm docs:diagramas`, `pnpm test`, `pnpm build` |
| `e2e` | Playwright on Chromium, WebKit and Firefox, phone, tablet and desktop; uploads the report if it fails |
| `security` | `pnpm audit --prod --audit-level high`, gitleaks (secrets) and semgrep (TypeScript, Node, secrets, SQL injection) |
| `rendimiento` | `pnpm bench` with the full sizes; RF latency is only reported (see below) |
| `respaldo` | Seeds the demo, `pg_dump`, restores with `scripts/restaurar-respaldo.sh` into a new database and compares counts |
| `instalacion` | `scripts/probar-instalacion.sh`: the README's Docker steps, timed (fails above 30 min) |
| `docker` | Builds the image |

**RF latency in CI.** The plan's target is a median under 100 ms when
moving inventory with 50 operators at once. GitHub's free runner is
about 3.5 times slower than a real server, so there it gives around
200 ms. That's why CI runs the test with `BENCH_LATENCIA_INFORMATIVA=1`: the
latency rows (the move one and the ones for each scanner command, see 15.1)
are measured and published as "NO (informativa)" (informational) if they miss, but they don't block
going into `main`. The correctness ones (matching balances, no errors, wave, dry runs)
do block it. The target is verified on hardware
similar to production (4 CPUs or more) with:

```bash
pnpm bench   # without BENCH_LATENCIA_INFORMATIVA, every row counts
```

In December 2026, on a 4-CPU machine, it gave a median of 71 to 86 ms.

**Rust or fewer trips to the database?** In `native/` there's a prototype that compares
the `inventory.move` of the time (12 round trips to the database) with the same common
case written in Rust and with a single call to a PL/pgSQL function, with a
parity test that requires all of them to leave the database the same. Result: what
weighs is the trips, not the language; with a single trip, Node and Rust are
within the noise and the limit becomes Postgres's CPU. Numbers and decision
in [ADR 0009](../../../adr/0009-rust-rutas-calientes.md). The function is now
wired into the server (migration 200, see
[15.2](#152-fast-move-path-one-call-to-the-database)); the prototype
stays as evidence. How to repeat its measurement in
[native/README.md](../../../../native/README.md):

```bash
cd native/rust && cargo build --release && cd ../../apps/server
BENCH_DATABASE_NAME=almacen_bench_rust pnpm exec tsx ../../native/bench/paridad.ts
BENCH_DATABASE_NAME=almacen_bench_rust pnpm exec tsx ../../native/bench/medir.ts
```

`.github/workflows/capturas.yml` takes the manuals' screenshots and leaves them
on the `capturas` branch (see [18](#18-screenshots-for-the-manuals)).

### 15.1 Performance: RF scanner speed

On the floor, what's most noticeable is how long the scanner takes to respond after
each scan. `src/cli/bench-rf.ts` measures it command by command, chaining
a day of work in its own warehouse (`R1`, 1,500 storage locations,
400 picking locations, 400 items) with **50 real operators** (users with the
`operator` role):

open receipt → receive → next task → put away → move → build
pallet → move full pallet → replenish → pick → open box → pack →
close box → load onto the truck → count.

For each command it publishes:

- **Queries** and **round trips** to the database (queries sent
  together without waiting for a response count as a single round trip). This number
  doesn't depend on the machine: it's for comparing before and after a change.
- **p50 and p95 unloaded** (a single operator) and **with 50 at once**.
- **Node CPU** during the load (100% = one full core).

How to run it:

```bash
pnpm --filter @almacen/server bench -- --rf                 # only this part
BENCH_RF_SALIDA=rf.json pnpm --filter @almacen/server bench -- --rf   # saves the measurements as JSON
BENCH_RF_VER=pick.confirm pnpm --filter @almacen/server bench -- --rf # prints each query of a command, with its time
```

**Budgets.** They're in `src/cli/presupuestos-rf.json`: by default unloaded p50
≤ 50 ms (p95 ≤ 100) and p50 with 50 at once ≤ 100 ms (p95 ≤ 300). Two
commands have their own budget, with the reason written in the file:
receiving a line (it calculates the putaway suggestion; ≤ 250 ms with 50 at once)
and building a pallet (≤ 200 ms). In CI these rows only report; the
correctness ones (all commands finish fine and the inventory ledger matches)
do block.

**Measurement of December 23, 2026.** Machine: 4 CPUs (Intel Xeon at
2.1 GHz), 16 GB, Linux, Postgres 16 on the same host, Node 22; a single
Node process; other processes were sharing the machine. Average of two
full-size runs (40 unloaded samples and 350 with 50 at once per
command). Times in milliseconds.

| Screen | Command | Queries | Round trips | Unloaded p50 | Unloaded p95 | 50 at once p50 | 50 at once p95 | Node CPU | Meets it |
|---|---|---|---|---|---|---|---|---|---|
| Receive (open) | `receipt.open` | 15 | 11 | 3 | 4 | 43 | 65 | 118% | yes |
| Receive | `receipt.receive_line` | 39 | 25 | 21 | 26 | 216 | 265 | 70% | yes (own budget) |
| Next task | `task.next` | 13 | 9 | 5 | 8 | 47 | 62 | 84% | yes |
| Put away | `putaway.confirm` | 26 | 14 | 6 | 8 | 69 | 91 | 111% | yes |
| Move | `inventory.move` | 26 | 12 | 3 | 4 | 58 | 79 | 124% | yes |
| Build pallet | `lpn.build` | 42 | 24 | 16 | 25 | 154 | 184 | 76% | yes (own budget) |
| Move full pallet | `lpn.move` | 32 | 17 | 6 | 9 | 84 | 109 | 98% | yes |
| Replenish | `replenish.confirm` | 26 | 14 | 4 | 6 | 68 | 103 | 114% | yes |
| Pick | `pick.confirm` | 34 | 20 | 9 | 12 | 124 | 158 | 99% | **no** (p50 124 with 50 at once) |
| Pack (open box) | `pack.open` | 11 | 7 | 3 | 4 | 27 | 40 | 95% | yes |
| Pack | `pack.add` | 18 | 14 | 4 | 5 | 48 | 65 | 101% | yes |
| Pack (close box) | `pack.close` | 21 | 12 | 8 | 14 | 65 | 86 | 89% | yes |
| Load truck | `load.scan` | 18 | 11 | 8 | 11 | 69 | 90 | 68% | yes |
| Count | `count.submit` | 19 | 15 | 5 | 6 | 62 | 79 | 88% | yes |

How to read it:

- **Unloaded, they all meet it with a wide margin** (the slowest, receive, 21 ms).
- **With 50 at once, CPU is what rules.** The Node process reaches one full
  core (Node CPU column) and Postgres uses the other three. That's why
  pick ends up at 124 ms. The next thing to try for 50 operators or more is
  giving it more CPU: Postgres on another host, or two server instances behind
  the proxy (the migrations already have a lock for that). Neither of the two
  has been measured yet.
- Round trips matter less on the same machine (each one costs
  tenths of a millisecond) and much more with the database on another host (each one
  costs whatever the network takes, 0.5 to 2 ms on a local network).

**What was optimized (December 2026)**, without changing rules or messages:

| Command | Queries | Round trips | 50 at once p50 / p95 |
|---|---|---|---|
| `receipt.receive_line` | 116 → 39 | 104 → 25 | 358 / 415 → 216 / 265 |
| `pick.confirm` | 35 → 34 | 24 → 20 | 145 / 219 → 124 / 158 |
| `lpn.build` | 47 → 42 | 40 → 24 | 162 / 196 → 154 / 184 |
| `count.submit` | 29 → 19 | 26 → 15 | 77 / 97 → 62 / 79 |
| `load.scan` | 20 → 18 | 17 → 11 | 81 / 107 → 69 / 90 |
| `pack.close` | 23 → 21 | 20 → 12 | 73 / 90 → 65 / 86 |
| `lpn.move` | 33 → 32 | 21 → 17 | 87 / 107 → 84 / 109 |
| `pack.add` | 21 → 18 | 18 → 14 | 51 / 66 → 48 / 65 |

- **Multi-level settings per transaction** (`core/config.ts`): an item's
  levels (item-warehouse, classes, families, owner) come from
  one query instead of four, and saved values are read per level and
  not per key: the general ones once per command and those of each item or
  location once. Commands that change settings, classes, families or
  item-warehouse call `forgetConfigCache(ctx.tx)`.
- **Independent reads together** (`Promise.all`) in the putaway
  suggestion, picking, LPN, box close, loading and expected weight. When the
  order of the errors matters, `core/settle.ts` is used: each read keeps its
  error and it's thrown in the usual order. A `FOR UPDATE` is always sent
  first (`.execute()`), so the reads behind it see the row already
  locked.
- **Once per command**: the warehouse (`warehouseForCommand`), the item
  (`itemForCommand`) and the receipt without a lock are read only once even if
  the scope, the approval and the handler ask for them.
- **Wave close without a queue**: before, with fewer than 500 open tasks, each
  pick locked the wave and the 50 pickers queued up. Now it's checked
  again after the commit (`core/after-commit.ts`): the last one to commit
  already sees the others' tasks and closes it. In a dry run or an import the
  lock is kept.
- **Custom rules** are read in the command's first round trip (bus).
- **Indexes** (migration 160): recent picks per warehouse for putaway's ABC
  class, and general settings per organization.

To measure a change: run `pnpm bench -- --rf` before and after on the same
machine, with no other heavy processes, and compare the queries and
round-trip columns first (they don't depend on the machine) and then the times.

### 15.2 Fast move path (one call to the database)

`inventory.move` is the most-used command on the floor. Since migration 200, the
common case (no lot, serial, locks or special rules) is recorded with
**a single call** to the `wms.mover_rapido()` function, inside the same
transaction as the bus. The bus doesn't change: it validates the input, checks permissions,
warehouse and user, opens the log entry with its idempotency key and at the end
closes it.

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

(In English: the bus (zod, permission, warehouse, log) calls the inventory.move
handler; moverRapido() first checks without going to the database (switch, dry run,
scanned lot/serial/owner, destination rules in code, custom rules), then makes
one round trip to wms.mover_rapido(...), which either writes balances, movement
and event for the common case or returns the reason as "normal" without
writing anything; if the reason says "normal path", the usual applyMovement runs.)

- **Always the same result.** If something falls outside the common case, the function doesn't
  try to imitate it: it returns the reason and the handler continues through `applyMovement`,
  which gives the usual result or error message. The most complicated cases
  (temperature, hazmat, weight, volume, dimensions, rack, groups, custom
  rules, safety standards) always go through the normal path. Migration
  280 replaced the functions from 200: a single measurement now counts as a
  physical limit, so does any rack location, and the reason
  "safety standards per location" appears when the organization configured
  one (section 6.5).
- **Switch:** the `inventory.move_fast_path` setting (organization or
  warehouse, on by default). Off, move does exactly what it did before
  and costs no extra query. To turn it off in a warehouse:

  ```bash
  # setting.set command
  { "key": "inventory.move_fast_path", "scopeKind": "warehouse", "scopeCode": "CEDIS1", "value": false }
  ```
- **Tests that guard it** (they run with the full server suite):
  - `test/mover-paridad.test.ts`: two identical copies of the database, one with the
    fast path off and the other on, with the same steps (310
    common movements and more than 50 special cases, one or more per reason,
    including the safety standards from migration 280).
    It requires the same result or error at each step, the expected path and an
    identical database at the end (balances, ledger, log, events, failures and
    audit).
  - `test/mover-guardia.test.ts`: fails if someone changes a move
    validation in TypeScript (`applyMovement`, `core/location-rules.ts`,
    `core/owner-scope.ts`, `core/custom-rules.ts`, `core/storage-groups.ts`,
    the handler's lookups) without reviewing it for the fast path.

**How to add or change a move rule** (the header of
`src/core/mover-rapido-reglas.ts` explains it in more detail):

1. Make the change in TypeScript, as usual.
2. Run `pnpm exec vitest run test/mover-guardia.test.ts`: it tells you which
   function changed and its new fingerprint.
3. Decide how the fast path handles it. The simplest and always
   correct option is to send that case to the normal path: in a new migration,
   replace (`CREATE OR REPLACE`) `wms.mover_rapido_hechos` and
   `wms.mover_rapido_motivo`, copying them from the newest migration that
   has them (today, 280), and add the
   condition with its own reason. If the rule can't come into play on a move (for
   example, it only applies on receiving), declaring it as `no_aplica` is enough.
4. Declare it in `REGLAS_MOVER` and copy the new fingerprint into
   `FUNCIONES_VIGILADAS`.
5. Add a step that triggers it in `test/mover-paridad.test.ts` and run both
   tests.

**Measurement of December 23, 2026** (same 4-CPU machine as above,
shared with other processes; full `pnpm bench`, first with
`BENCH_CAMINO_RAPIDO=0` and right after with it on):

| Measurement | Off (as before) | On |
|---|---|---|
| 10,000 movements with 50 at once | 615 per second | 925 per second |
| Median / p95 of move with 50 at once | 78 / 111 ms | 51 / 77 ms |
| bench-rf: queries / round trips | 26 / 12 | 10 / 6 |
| bench-rf with 50 at once p50 / p95 | 85 / 109 ms | 55 / 73 ms |
| bench-rf: Node CPU with 50 at once | 121% | 73% |
| bench-rf unloaded p50 / p95 | 7 / 10 ms | 9 / 12 ms |

The "unloaded" row looks worse because of how it measures: the pool of 60 connections is used
in turns, and each of the 45 samples lands on a connection where the function
hadn't run yet, which pays once to compile and plan it (5 to 9 ms). Once
warm, one after another, move takes 3.5 to 4 ms versus 6 to 8 ms on the normal
path. To compare on your own machine:

```bash
BENCH_CAMINO_RAPIDO=0 pnpm --filter @almacen/server bench -- --rf   # off
pnpm --filter @almacen/server bench -- --rf                          # on
```

Detail, the reasoning behind each decision and what could come next: [ADR 0009,
update](../../../adr/0009-rust-rutas-calientes.md#actualización-ola-6-se-conectó-la-función-sql-de-mover).

### 15.3 Documentation that generates itself

**What's generated automatically.** `pnpm docs:generate` (`apps/server/src/cli/docs.ts`)
writes, from the code, `docs/MAPA.md`, `docs/openapi.json`, the whole
`docs/referencia/` folder (one page per module with each command and
query, its input with types and an example, permission, approval, whether it's
destructive and the errors seen in its code; the settings catalog;
default permissions and roles; tables and columns with
entity-relationship diagrams per area, read from a freshly migrated temporary database; the
outbox events and the device contract), `docs/CAMBIOS.md` (from the
commit messages, grouped by day) and the user manual's scanner steps
table, plus `MAPA-DEL-REPO.md` and `llms.txt` at the root (quick
reading, see [docs/lectura.md](../../../lectura.md)). All of it carries the "don't edit by hand" notice and GitHub marks it
as generated (`.gitattributes`). On every push to a branch other than `main` or
`capturas`, the `.github/workflows/docs.yml` workflow regenerates it and, if it changed,
makes the commit `docs: regenerada` on that same branch (with the workflow's token,
which doesn't trigger other workflows, so there's no loop); that's why, after a
push, you should `git pull` before continuing. Nothing is written on `main`: the
`test` job runs `pnpm docs:check`, which fails if something is out of date, if
there's an extra page or if a command, query or setting has no description (the
message says which). Each table's description comes from its `COMMENT ON TABLE`
(migration 210); a new table brings its own in the same migration. To
generate on your machine you need Postgres (`TEST_ADMIN_DATABASE_URL` or
`DOCS_ADMIN_DATABASE_URL`) and the git history; if two branches clash on a
generated file when merging, don't resolve it by hand: run
`pnpm docs:generate` and push it.

**What's still written by hand.** The manuals (user, administration,
technical, accessibility and equipment), the guides in `docs/procesos/`,
`integraciones.md`, `migracion.md`, the ADRs, `AGENTS.md`, each package's README and the indexes
explain the why, the step by step and the decisions; that doesn't come from the code.
When a change touches a flow, update its manual in the same commit and
use the generated reference (or the `docs/referencia/` diff your change
brings) to see which names, fields, permissions or settings changed.
`CAMBIOS.md` changes with every commit, so the workflow doesn't push a commit just
for it: it's brought up to date together with the next documentation change, and
`docs:check` accepts the version made before the last commit that touched it
(that commit can't list itself).

## 16. Backup, restore and operations

```mermaid
flowchart TD
  A(["Daily pg_dump -Fc"]) --> B["respaldo-externo.sh: encrypts with age<br/>and uploads to S3 with Object Lock"]
  P(["Archived WAL: PITR"]) --> Q["restaurar-a-un-instante.sh"]
  B --> C["verificar-respaldo-externo.sh<br/>from another machine"]
  C --> D["restaurar-respaldo.sh into a<br/>new database, never on top"]
  Q --> E
  D --> E["pnpm check: chain, balances<br/>and least privilege"]
  E --> F{"All OK?"}
  F -->|yes| G(["Trustworthy backup"])
  F -->|no| H(["Don't trust that copy:<br/>OPERACION.md"])
```

Everything about production (backups with Docker Compose's `backup` profile,
restoring into a new database, updating, monitoring, rotating keys and passwords
and recovering from an incident) is in [docs/OPERACION.md](../../../OPERACION.md).
The essentials for whoever maintains the code:

- `pg_dump -Fc` backs up everything: data, queue, outbox and audit.
- `scripts/restaurar-respaldo.sh <archivo> <base nueva>` never writes over
  an existing database and ends by running `check`.
- Migrations run by themselves on startup (`MIGRATE_ON_START`, on by default)
  with a Postgres lock so two instances don't migrate at the same time.
- Off-site backup: `scripts/respaldo-externo.sh` (image `docker/backup/Dockerfile`,
  service `backup-externo`) encrypts with the age public key and uploads to S3 with
  Object Lock; `scripts/verificar-respaldo-externo.sh` downloads it, decrypts it and
  restores it from another machine. PITR: `docker-compose.pitr.yml` (WAL
  archiving) and `scripts/restaurar-a-un-instante.sh`; `scripts/prueba-pitr.sh` is the
  end-to-end test that CI runs (job `pitr`).

### 16.1 Defense if someone gets into the server

```mermaid
flowchart TD
  A(["Attacker with the app's connection"]) --> B{"What are they trying?"}
  B -->|DELETE, TRUNCATE, DROP,<br/>disabling triggers| C(["42501: no privilege"])
  B -->|many destructive actions<br/>with a stolen account| D(["User frozen and alert"])
  B -->|encrypting or wiping the disk| E["Off-server backup,<br/>immutable and encrypted"]
  E --> F(["Restore to a point in time<br/>before the attack"])
  B -->|reusing an integration signature| G(["Signature already used: rejected"])
```

The threat model by access level is in [docs/seguridad.md](../../../seguridad.md).
For whoever maintains the code:

- **Least privilege in the database.** `db/migrate.ts` › `grantAppRole` leaves the
  app's role (`APP_DB_ROLE`, by default `wms_app`) with `SELECT, INSERT,
  UPDATE` and nothing else: no `DELETE`, `TRUNCATE`, `TRIGGER`, `REFERENCES` or
  `CREATE` on the schemas. Since it doesn't own any table, it can't `DROP`,
  `ALTER` or disable triggers. `core/privilegios-db.ts` checks it (used by
  `cli/check.ts` and `GET /api/doctor`), and `test/seguridad-ataques.test.ts` tries
  each attack with the app's connection and expects error `42501`.
- **Abnormal activity.** `core/anomalias.ts` defines the thresholds (settings
  `security.anomaly_*`), counts in `wms.command_log` and in `wms.security_event`
  (migration 170: failed sign-ins and exports, append-only) and creates an
  alert + a `security.anomaly` event. It runs every minute with `registerPeriodic`
  (`modules/security.ts`). A new command that archives or changes permissions is covered
  automatically if it follows the naming convention (`*.archive`, `user.*`, `role.*`,
  `apikey.*`, `setting.*`); if not, add it to `COMMAND_PATTERNS`.
- **Integrations.** The HMAC signature is compared with `safeEqual` (constant
  time), with a 5-minute window, and an already-used signature isn't accepted with
  another `message_id` (`inbox_message.signature_sha256`, unique index).
- **MFA.** `security.mfa_required_roles` accepts `"*"` (anyone with all
  permissions); `me.mfa_begin` asks for the current code if MFA is already set up.

### 16.2 Observability

Logs, traces, error tracking and metrics, with no required paid
services: everything works with just the app and Postgres, and each external
piece (OpenTelemetry collector, Prometheus, Grafana, Sentry or GlitchTip) is
turned on with a variable. The code lives in `apps/server/src/obs/`.

**What was there before and what was added (wave 7).** The command log
(`wms.command_log`), failures (`wms.command_failure`), the chained
audit (`wms.audit_log`), security events (`wms.security_event`),
the device log (`wms.device_journal`), webhook deliveries
(`wms.webhook_delivery`), `GET /api/doctor` and `pnpm check` already existed. What was missing:
unexpected errors only came out through `console.error` (no format or
context), there was no code to link a request with its command, its
events and its jobs, errors from the web app, the scanner and the gateway didn't
reach the server, and there were no metrics.

```mermaid
flowchart LR
  W(["Web or scanner"]) -->|"POST /api/commands/..."| M["observeHttp: opens the trace<br/>and responds x-trace-id"]
  M --> B["Bus: measured steps<br/>prepare, handler, commit"]
  B -->|"set_config wms.trace_id"| DB[("command_log, command_failure,<br/>outbox_event, job: trace_id")]
  DB --> K["Worker: the job follows<br/>the same trace"]
  B --> L["JSON log<br/>(stdout)"]
  B --> E["error_group<br/>(if it failed)"]
  W -->|"browser error<br/>POST /api/client-errors"| E
  G(["Gateway"]) -->|"POST /api/devices/errors"| E
  B --> R["Steps in memory<br/>(view.trace)"]
  R -.->|"if OTEL_EXPORTER_OTLP_ENDPOINT"| O(["OpenTelemetry collector"])
  E -.->|"if SENTRY_DSN"| S(["Sentry or GlitchTip"])
  P(["Prometheus"]) -->|"GET /metrics"| X["metricas.ts"]
```

**JSON log (`obs/log.ts`).** One JSON line per event on standard
output (errors and warnings to stderr), ready for Docker, systemd, Loki or
CloudWatch. Fields: `time`, `level`, `msg`, `traceId` and, depending on the event,
`orgId`, `user` (internal id), `command`, `ms`, `result` and `code`. Events:
`comando` (one per command: successful ones at debug, rejected ones at
info, failures at error), `comando_lento` (info, the one that took
`LOG_SLOW_COMMAND_MS` or more, 500 by default), `consulta` (debug), `peticion`
(debug if it went fine, info if it was a rejection, error if it was a failure), `trabajo`,
`error_inesperado`, `worker_fallo`. Why the successful ones go at debug:
one line per scan from every scanner cost the server up to 14% with
50 operators at once (measured with `pnpm bench --rf`); the metrics do count
them all. Command inputs are **not**
logged (they may carry customer data). Everything goes through `redact()`: it hides
fields with a sensitive name (password, token, cookie, email, phone,
address, card…) and, inside text, `Bearer` tokens, `aa_` keys,
`aad_` device tokens, `sk-` keys, emails and passwords in URLs.
Variables: `LOG_LEVEL` (`debug`, `info`, `warn`, `error`, `silent`; by
default `info`, in the tests `silent`) and `LOG_FORMAT` (`json` or `texto`).

**Traces (`obs/trace.ts`).** Each HTTP request has a trace code of
32 hexadecimal characters (W3C format) that travels in `AsyncLocalStorage`:

- It's returned in the `x-trace-id` header of **every** response and in the
  body of errors (`error.traceId`). The web app shows it as
  "Trace code: 4f3a9c1e" (the first 8; the full one is copied on
  tapping it), and the scanner puts it under the error without the voice reading it.
- If the caller sends a valid `traceparent` (W3C) or `x-trace-id`, that trace
  is continued; an odd value is ignored.
- The bus sets `wms.trace_id` in the same query that sets the organization (it
  doesn't cost another trip to the database). The `trace_id` columns of `command_log`,
  `command_failure`, `outbox_event` and `job` pick it up by themselves through their `DEFAULT`
  (migration 240), including the fast move path's SQL function.
- The worker runs each job inside the trace that `job.trace_id` carries; webhook
  deliveries inherit the event's and send `traceparent` and
  `x-trace-id` to the receiving system.
- Measured steps (spans): the request, `comando <nombre>`, `preparar` (validate,
  permissions, log), `handler <nombre>`, `subcomando <nombre>` (`ctx.call`),
  `commit`, `después del commit`, `consulta <nombre>` and `trabajo <tipo>`. The
  last `TRACE_BUFFER_SIZE` traces (1000) are kept in memory for
  `view.trace`. With `OTEL_EXPORTER_OTLP_ENDPOINT` they're also sent in batches to
  a collector over OTLP/HTTP with JSON (`obs/otlp.ts`, without OpenTelemetry
  packages; also `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`,
  `OTEL_EXPORTER_OTLP_HEADERS` and `OTEL_SERVICE_NAME`). If the collector doesn't
  answer, the batches are dropped without slowing anyone down.

**Error tracking (`obs/errores.ts`, table `wms.error_group`).** Each error
is grouped by its fingerprint: source, code, place (command, screen or device),
message without numbers, ids or quoted text, and the first line of the
stack without the line number or the web app's file hashes. The group stores
the count, first and last time, the last 5 trace codes, the last
user and the version. Levels: `error` (failures: 500, exception in the web app,
device down, job out of retries) and `aviso` (warning: a command's business rejections:
out of stock, no permission, invalid data). Sources:

| Source | Who sends it |
|---|---|
| `servidor` | The bus (`obs/comandos.ts`) for each failed command; `app.onError` for failures outside a command; jobs after the commit |
| `worker` | A job on its last attempt; a part of the worker that fails (at most one every 5 minutes) |
| `web`, `pistola` | `apps/web/src/lib/errores.ts`: uncaught browser errors and API 500 failures, through `POST /api/client-errors` (session only, `CLIENT_ERROR_RATE_PER_MINUTE` per IP, 30 by default, 16 KB max, path without `?consulta`) |
| `gateway` | `apps/gateway`: each `ERROR` in its log, through `POST /api/devices/errors` with the device token (the same message once per minute, 30 per minute) |

Writing never slows the user down: it's fire-and-forget, and a burst of the same
error is summed into a single write. Message and stack are cleaned with
`redactText` before being saved. If a resolved group happens again, it
reopens by itself. Optional: with `SENTRY_DSN` (Sentry or GlitchTip, which is free and
uses the same format) the `error`-level ones are also sent there, at most one
per fingerprint per minute, with internal ids only.

Queries and command (`modules/observabilidad.ts`; permissions `support.view` and
`support.resolve`, default role `support` "Technical support"; the technical
messages aren't opened to `view.*` on purpose):

- `view.errors` ({ level, source, search, includeResolved, sinceHours, limit })
  → groups with `trace_id`, `where`, `username`, `message`, `count`,
  `first_seen_at`, `last_seen_at`. Errors without an organization are only visible to
  whoever has `*`.
- `view.trace` ({ traceId }, full or its first 8 characters) →
  `commands`, `failures`, `events`, `jobs`, `errors` and `steps` (name, start
  and duration in ms). The in-memory steps are only shown if the database confirms
  that the code belongs to that organization.
- `error.resolve` ({ fingerprint, note }).

**Metrics (`obs/metricas.ts`, `GET /metrics`).** Prometheus text
format, without packages. With `METRICS_TOKEN` it requires `Authorization: Bearer`;
without a token it only answers the same computer or a private IP that doesn't come
through a proxy (`METRICS_ENABLED=false` turns it off). In production `GET
/api/doctor` warns if the token is missing. Metrics:

| Metric | What it measures |
|---|---|
| `wms_command_duration_seconds{command,result}` | Histogram per command (1 ms to 10 s); `result` = ok, error, replayed, dry_run, pending_approval |
| `wms_command_errors_total{command,code}` | Failed commands per code |
| `wms_query_duration_seconds{query,result}` | Histogram of the queries |
| `wms_http_requests_total{method,status}` | Requests per class (2xx, 4xx, 5xx) |
| `wms_errors_total{source,level}` | Tracked errors per source |
| `wms_outbox_pending`, `wms_outbox_oldest_seconds` | Outbox queue and age of the oldest event |
| `wms_jobs{status}`, `wms_jobs_finished_total{kind,result}` | Jobs queued or running, and finished |
| `wms_worker_runs_total{loop,result}`, `wms_worker_last_ok_timestamp_seconds{loop}` | Worker rounds and the last good one for each part |
| `wms_error_groups_open`, `wms_database_up` | Unresolved errors in 24 h and whether the database answers |
| `process_resident_memory_bytes`, `process_uptime_seconds`, `nodejs_eventloop_delay_p99_seconds` | Memory, uptime and event loop delay |

A command or query name that doesn't exist is counted as `desconocido` (unknown)
so no one can create made-up series. No label carries data about
people.

**Docker Compose `observabilidad` profile** (off by default):
`docker compose --profile observabilidad up -d` starts an OpenTelemetry
collector (`docker/observabilidad/otel-collector.yaml`), Jaeger to view
the traces, Prometheus (`prometheus.yml`, reads `app:8080/metrics`) and Grafana with
the "almacen-abierto" dashboard already loaded (commands per minute, p95 latency per
command, errors by code and by source, outbox, jobs, worker and server
delay). Set `OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318`
and `GRAFANA_ADMIN_PASSWORD` in `.env`. The ports (3000, 9090, 16686) only
listen on `127.0.0.1`. The images are pinned to a version; the ones in this profile
aren't tested in CI.

**Cost in speed.** A successful command makes no extra trip
to the database: the code goes in the query that already set the organization. A
few in-memory steps and the histogram sum are added; the log
line is only built at debug level or if the command was slow. A command that
fails makes one more write to `error_group`, without waiting for it. Measured with
`pnpm bench --rf` (14 scanner commands, same computer, wave 7): the
same queries and the same round trips as before in all 14 commands, and
latency 3 to 5% higher in the most similar runs (for example
`inventory.move` unloaded 12.1 versus 10.6 to 12.1 ms, with 50 at once p50 67
versus 60 to 65 ms), within the noise of that machine, which varied up to 15% between two
runs with no changes. With the per-command line at info level, the cost
went up to 7 to 14% with 50 at once: that's why it's at debug.

**For whoever adds code.** Use `logger` from `obs/log.ts`, never
`console.log` on the server; measure a step with `span('nombre', attrs, fn)`; an
error support should see goes through `trackError(sql, {...})`. The tests
are in `apps/server/test/observabilidad.test.ts`.

### 16.3 AI assistant: allowlist, confirmation and blocks

The assistant (chatbot) is one more door into the system, so it has its
own locks on top of the bus's. Detail for users and a table per
role in [the chatbot manual](../../../manuales/chatbot.md#seguridad-qué-puede-y-qué-no-por-rol).

- **An allowlist, not a blocklist.** `apps/server/src/modules/ai-seguridad.ts`
  declares `CHAT_COMMANDS` (each command with its use: `propone` (proposes), `ensayo` (dry run) or
  `interno` (internal)), `SCENARIO_COMMANDS` (only for scenario plans, which are
  rolled back) and `CHAT_QUERIES`. `NUNCA` (never) is a second net (prefixes like
  `user.`, `role.`, `setting.`, `import.`, `safety_exception.`, `device.`,
  `flow.publish`) that wins over everything. `revisarComando(services, nombre, uso)`
  also rejects anything destructive or that returns secrets. A new command
  doesn't get into the chat until someone adds it to the list; the test
  `test/chatbot-seguridad.test.ts` checks that the list doesn't clash with `NUNCA`.
- **Real user.** Every read is `runQuery(sql, registry, actor, …)` and
  every execution is `bus.execute(actor, …)` or a dry run with `dryRun`, always
  with the person's actor (permissions, scope, RLS per organization and
  owner, approvals). Only `kind = 'user'` actors use the chat.
- **Confirmation.** `saveProposal` stores in `wms.ai_chat_log.proposal` the
  SHA-256 hash of a random 32-byte token (`tokenHash`), the hash
  of the content (`contentHash` of organization, person, command and input
  with sorted keys) and `expiresAt`. The screen receives the token once.
  `confirmProposal` accepts only `{ proposalId, token, confirmText }`
  (`.strict()`), and checks owner, token (`timingSafeEqual`), hash, allowlist,
  dry run, expiration and previous use under
  `pg_advisory_xact_lock(hashtextextended('chat:<id>', 0))`. Scenario plans
  follow the same rules (`runScenarioPlan`).
- **Data as data.** `asData()` wraps what was read in `<datos>` and escapes
  `<`; the step that proposes commands doesn't receive data from the database. Also,
  `explainErrorAi` and `suggestMappingAi` wrap the error and the columns that
  come from outside.
- **Caps.** `conTopes()` limits each turn to 4 calls to the model, 100,000
  input characters and 60,000 of response. Quotas per person (minute and
  day) and organization in `checkLimits`; maximum message of 8000 characters.
  The `/api/ai/*` routes go through `guardedAi` with the same rules.
- **Secrets.** `sinSecretos()` removes the value of any environment
  variable whose name looks secret (`KEY`, `SECRET`, `TOKEN`,
  `PASSWORD`…) and whatever `redactText()` from `obs/log.ts` recognizes; it's applied to
  responses, errors and every row of the log (except `proposal`, which is
  what will be run and is protected by its hash).
- **Log.** Each block is a row with `kind = 'bloqueo'` (migration 300)
  with `result.motivo` and `result.detalle`. To review attempts:
  `view.ai_chat_log` with `{ "kind": "bloqueo" }`.

For the assistant to be able to propose a new command: add it to
`CHAT_COMMANDS` with its use and the reason it's safe (one record, it can
be reverted, the person confirms it), add a case to
`test/chatbot-seguridad.test.ts` and the row to the chatbot manual's table.

## 17. Recipes: how to add things

<!-- revisa-idiomas: el original dice `sql\` y `, nada de ` porque sus backticks quedan mal cerrados -->
Before any recipe: simple code commented in Spanish, names in
English, SQL always written with sql tagged templates, no DELETE, and one test
per command. If it's a customization for your warehouse and not something for everyone,
do it in `src/local/`.

### 17.1 A command

```mermaid
flowchart LR
  A(["r.command in src/modules"]) --> B["zod schema, scope,<br/>needsApproval, destructive"]
  B --> C["Permission on the role"]
  C --> D["Test: happy path, exceptions<br/>and negative permissions"]
  D --> E["pnpm docs:generate"]
  E --> F{"CI green?"}
  F -->|no| D
  F -->|yes| G(["Ready to merge"])
```

1. Pick the module (`src/modules/<proceso>.ts`) or create one with
   `registerX(r)` and add it to `coreModules` in `modules/index.ts`.
2. Declare the command with `r.command({...})` as in 3.2. If it moves inventory,
   use `applyMovement`; if it reads a tunable rule, `resolveSetting`.
3. If it's sensitive, `needsApproval` and/or `destructive: true`.
4. Add the permission to the appropriate role (the base roles are in
   `modules/security.ts`; `admin` has `*`).
5. Test in `apps/server/test/<proceso>.test.ts`: the happy path, each
   exception and the negative permissions test.
6. `pnpm docs:generate` updates MAPA.md and openapi.json (CI requires it).
7. The AI assistant does **not** see it until you add it to its allowlist
   (see [16.3](#163-ai-assistant-allowlist-confirmation-and-blocks)).

Small example: hold all the inventory of a lot because of a chamber
temperature alert (see the [cold chain manual](frio.md) for the full
case).

```ts
r.command({
  name: 'camera.excursion_hold',
  description: 'Retiene los lotes de una cámara por una excursión de temperatura, con motivo.',
  input: z.object({ warehouseCode: code, zoneCode: code, reason: z.string().min(5).max(300) }),
  async scope(i, ctx) {
    return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
  },
  async handler(ctx, i) {
    // Finds the lots with a balance in the zone and holds them with the core command.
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

(It's a documentation example: check table and column names in the
migrations before copying it.)

### 17.2 An RF flow

```mermaid
flowchart LR
  A(["Object in BASE_FLOWS"]) --> B["taskKind, expect, setup and done"]
  B --> C["Cases in rf-pasos.ts and budget"]
  C --> D["pnpm docs:generate:<br/>the manual's table"]
  D --> E["ui and e2e tests if it's critical"]
  E --> F(["Done"])
  A -.->|only changing an existing one| G(["Variant in Customize, no code"])
```

1. Add an object to `BASE_FLOWS` in `modules/ui.ts`. The `id` is unique, the
   `command` must exist and each `field` must be a field of its input.
   Example: the real `move` flow:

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
2. If it works on tasks, `taskKind` (`pick`, `putaway`, `count`, `replenish`,
   `yard_move`) and `expect`/`prefill` to guide the scan with the task; if
   it opens something first (a receipt), `setup`.
3. Give it a `done` message (what was done) and mark the optional steps that don't
   always apply with `showIf` or `extra` (optional steps only; the test
   checks it).
4. Add its cases to `src/docs/rf-pasos.ts` and its budget in
   `test/rf-pasos.test.ts`; run `pnpm docs:generate` for the manual's table.
   Test in `test/ui.test.ts` that the flow exists and that its fields belong to the
   command; and, if it's critical, a walkthrough in `apps/e2e/tests/`.
5. If you only want to change an existing flow for your warehouse, don't touch
   code: use the **Flow designer** (13.8), a variant in
   **Customize** (`ui.rf_variants`) or the shortcuts (`ui.rf_speed`).
6. Add the flow to `FLOW_REGIONS` in `src/docs/flujos-rf.ts` (and the
   `<!-- rf-diagrama-…:inicio -->` marker in its section of the user manual) so that
   its diagram gets generated; `pnpm docs:check` requires it.

### 17.3 A setting

```mermaid
flowchart LR
  A(["defineSetting: key, default,<br/>schema and scopes"]) --> B["resolveSetting in the handler"]
  B --> C["Shows up in Settings and /api/meta"]
  C --> D{"Does it change the current behavior?"}
  D -->|yes| E(["Note it in DECISIONES.md"])
  D -->|no| F(["Done"])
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
// In the handler:
const max = (await resolveSetting<number | null>(ctx.tx, ctx.orgId, MI_AJUSTE.key, { warehouseId, zoneId })).value;
```

The setting shows up by itself in **Settings** and in `GET /api/meta`. Choose `scopes`
carefully: they're the levels where people will be able to set it. If the default value
changes the current behavior, note it in [DECISIONES.md](../../../DECISIONES.md).

### 17.4 A rule in code

```mermaid
flowchart LR
  A(["src/local/mi-regla.ts with<br/>registerCodeRule"]) --> B["loadLocalModules"]
  B --> C["evaluate returns actions<br/>from the catalog or null"]
  C --> D{"Does it throw?"}
  D -->|yes| E["onError: ignore or block"]
  D -->|no| F(["Runs after the core"])
```

1. Create `src/local/mi-regla.ts` with a `ModuleRegistrar` that calls
   `registerCodeRule` (copy `src/local/ejemplo-regla.ts`, which first calls
   `unregisterCodeRule` so it can be reloaded).
2. Add it to `loadLocalModules()` in `src/local/index.ts`.
3. Read fields with `get('item.sku')`, `get('location.contents.skus')`, etc.
   (the same ones as `view.rule_catalog`). `db` is read-only.
4. Return actions from the catalog (`block`, `warn`, `require_approval`,
   `require_field`, `prefer_locations`…) or `null`.
5. Set `onError: 'ignore'` if you'd rather a failure not stop the operation.
6. Test it as in `test/reglas-propias.test.ts`, "regla en código".

The rule shows up in **Custom rules** as read-only, with its log.

### 17.5 A migration

```mermaid
flowchart LR
  A(["New NNN_nombre.sql"]) --> B["org_id, protect_table, RLS<br/>and forbid_update if it doesn't change"]
  B --> C["pnpm db:migrate and tests"]
  C --> D(["wms_app gets permissions<br/>without delete"])
  A -.->|edit one already applied| X(["Never: create another"])
```

1. New file `apps/server/src/db/migrations/NNN_nombre.sql` with the next
   number (today the latest is `130_administracion.sql`). **Never** edit a
   migration that's already been applied: create another one.
2. Every new table: `org_id uuid NOT NULL REFERENCES wms.organization(id)`,
   `SELECT wms.protect_table('wms.x'::regclass);`, RLS with `org_isolation`
   (6.1) and, if it stores an owner, the owner policy from `090_owner_rls.sql`. If it's
   a record that must not change, `CREATE TRIGGER immutable BEFORE UPDATE …
   EXECUTE FUNCTION wms.forbid_update();`.
3. To widen a shared `CHECK` (statuses, movement types, task
   types) use `SELECT wms.extend_in_check('wms.tabla'::regclass, 'columna',
   ARRAY['nuevo']);` (migration 080): it keeps what others added.
4. Run `pnpm db:migrate` and the tests; `wms_app` gets permissions without
   delete when the migration finishes.

```sql
-- 140_lecturas_camara.sql: chamber temperature readings (example)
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

### 17.6 A screen

```mermaid
flowchart LR
  A(["pages/MiPantalla.tsx"]) --> B["useSession, useQuery to read<br/>and command to write"]
  B --> C["PageHead, DataTable and ResultNotice"]
  C --> D["Route and menu with permission in App.tsx"]
  D --> E["Route in RUTAS of pantallas.spec.ts"]
  E --> F(["Tested on phone, tablet<br/>and desktop"])
```

1. `apps/web/src/pages/MiPantalla.tsx`. Use `useSession()` (selected warehouse and
   `can(permiso)`), `useQuery(nombre, entrada, habilitado)` to read and
   `command(nombre, entrada)` to write; show the result with
   `ResultNotice` (it knows how to draw `done`, `pending_approval` and errors).
2. Components from `components/ui.tsx`: `PageHead` (icon, title and a
   one-line explanation), `DataTable` (search, sorting and CSV), `Kpi`,
   `Notice`, `StatusBadge`, `Empty`.
3. In `App.tsx`: the route (`<Route path="/mi-pantalla" …>`) and the menu
   entry in the appropriate group, with the permission that shows it. Add only your
   lines.
4. Add the route and its title to `RUTAS` in `apps/e2e/tests/pantallas.spec.ts`:
   that way it's tested on phone, tablet and desktop (no JavaScript errors and
   no horizontal overflow).
5. If it'll be used on the floor every day, add it to the screenshots list.

Minimal structure (following `pages/Labor.tsx`):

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

## 18. Screenshots for the manuals

```mermaid
flowchart LR
  A(["Merge to main"]) --> B["capturas.yml: demo, simulated<br/>days and Playwright"]
  B --> C["Desktop, tablet and phone<br/>per variant"]
  C --> D[("capturas branch:<br/>one commit, replaced")]
  D --> E(["Manuals on GitHub<br/>link to it"])
  D --> F["pnpm capturas:bajar"]
  F --> G(["Local docs/img,<br/>in .gitignore"])
```

They're taken by the `.github/workflows/capturas.yml` workflow: it seeds the demo, simulates
days of operation, starts the server and walks the app with
`apps/e2e/playwright.capturas.config.ts` on desktop (1366×860), tablet
(iPad Mini) and phone (Pixel 7). The images stay on the `capturas` branch
(a single commit that's replaced on every run), **never on `main`**. The
manuals and the README link them with that branch's full address,
`https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/<variante>/<tamaño>/<nombre>.png?raw=true`,
so they show on GitHub without copying them. To read them offline,
`pnpm capturas:bajar` (`scripts/bajar-capturas.sh`) copies the branch to
`docs/img/`, which is in `.gitignore`. `pnpm docs:enlaces`
(`apps/server/src/cli/enlaces-docs.ts`, runs in CI) checks that each
linked screenshot has the right form and, if there's a local copy, that it exists;
also the internal links and anchors in the README and docs. Convention:

```
<variante>/<tamaño>/<nombre>.png      (en la rama capturas; docs/img/ si la bajas)
  variante: estandar | farmacia | frio | moda | refacciones
  tamaño:   escritorio | tableta | celular
  nombre:   login, rf-menu, rf-recibir, rf-surtir, rf-contar, rf-mover, rf-mover-paso,
            menu-celular, apariencia y la ruta sin diagonal (inventario, tareas, pedidos…);
            chatbot-* y disenador-* (una por función, solo en estandar)
```

(In English: variante is one of the five manuals, tamaño (size) is
desktop, tablet or phone, and nombre (name) is the screen: the ones listed, the route
without the slash, and chatbot-* and disenador-*, one per feature, in the standard variant only.
On the capturas branch, or in docs/img/ if you download them.)

The industry ones come from `pnpm seed:nicho <nombre>`, with each industry's theme.

The assistant's (`chatbot-*`) and the designer's (`disenador-*`) come from
`apps/e2e/capturas/asistente-disenador.capturas.ts`, one per feature (list in
`recorrido.ts`). Since the assistant behaves differently depending on the environment, the
Playwright configuration starts two more servers on the same database,
one with `APP_ENV=pruebas` (port 8093, where scenario tests do
run) and another with `APP_ENV=produccion` (8094, where running requires CONFIRMAR (confirm) and
scenarios are rejected), with no migrations or worker. What they publish is
reset to the built-in versions at the end.

**New screenshots and CI.** Taking screenshots costs about 11 minutes of
Actions, so the screenshots workflow only runs on reaching `main` (or by hand
with "Run workflow"). In each push's CI, `pnpm docs:enlaces` runs with
`DOCS_CAPTURAS_FALTANTES=aviso`: a linked screenshot that isn't on the
`capturas` branch yet comes out as a warning, not an error. After publishing, the
screenshots workflow runs `pnpm docs:enlaces` in strict mode: if a manual
links an image that doesn't exist, that workflow goes red on `main`. Locally,
`scripts/puerta-local.sh` also checks it strictly (with the `capturas` branch
fetched with `git fetch`).
How to run them by hand: [apps/e2e/README.md](../../../../apps/e2e/README.md).

## 19. Adapting it with help from an AI

```mermaid
flowchart LR
  A(["Request to the AI"]) --> B["Give it AGENTS.md and the files<br/>from the table below"]
  B --> C["The AI makes changes on a branch,<br/>preferably in src/local"]
  C --> D{"Does the diff have DELETE, concatenated SQL,<br/>secrets or new dependencies?"}
  D -->|yes| X["Ask it to remove them"]
  X --> C
  D -->|no| E["typecheck, lint, test and,<br/>if it touched screens, build and e2e"]
  E --> F{"All green?"}
  F -->|no| C
  F -->|yes| G(["Try it with the demo and merge"])
```

Any assistant (Claude, ChatGPT, Gemini, Copilot, Cursor) can help you
if you give it context. [AGENTS.md](../../../../AGENTS.md) explains the rules that
can't be broken and which file to go to; always give it this file (Claude Code loads it by itself through `CLAUDE.md`).

| I want to change… | Files to give it |
|---|---|
| A rule for my warehouse without coding | `docs/procesos/reglas-propias.md`, the output of `view.rule_catalog` and an example of what you want to block |
| A rule in code | `AGENTS.md`, `src/local/ejemplo-regla.ts`, `src/core/custom-rules-schema.ts`, `test/reglas-propias.test.ts` |
| Validate something extra in a command | `AGENTS.md`, `src/local/index.ts`, the command's module and its test |
| A new command | `AGENTS.md`, `docs/MAPA.md`, the most similar module and its test, `test/helpers.ts` |
| An RF flow | `src/modules/ui.ts` (`BASE_FLOWS`), `apps/web/src/rf/RfRunner.tsx` |
| A screen | `apps/web/src/App.tsx`, a similar page, `components/ui.tsx`, `apps/e2e/tests/pantallas.spec.ts` |
| Colors and brand | `apps/web/src/lib/themes.ts`, `themeSchema` in `src/modules/ui.ts` |
| A theme package (appearance without touching code) | `docs/manuales/temas.md` (includes a suggested prompt), `docs/temas/plantilla.json`; validate with `pnpm tema:validar` |
| An integration mapping | `docs/integraciones.md`, a real example message and the target command's schema (`GET /api/meta`) |
| A migration | `AGENTS.md`, `011_import_column_maps.sql`, `080_vas_tipos_y_estados.sql` (for `extend_in_check`) |

Example instructions to copy:

- "Read AGENTS.md. In the local layer (src/local/), add a `before` extension
  to `inventory.adjust` that requires a note when the item belongs to the
  CONTROLADOS class. Don't touch the core. Write its test in
  apps/server/test/local.test.ts using createTestEnv only once."
- "Read AGENTS.md and src/local/ejemplo-regla.ts. Write a rule in code at
  `location.validate` that blocks more than 3 different lots of the same item
  in one location. With onError 'ignore'. Add it to loadLocalModules and test
  that it blocks the fourth lot and lets counts and corrections through."
- "Add to BASE_FLOWS an RF flow 'Reetiquetar tarima' (Relabel pallet) that calls
  `inventory.lpn_relabel` with steps to scan the old LPN and the new one. Check that
  the fields exist in the command's input and add the test in ui.test.ts."

Before accepting what changed: review the diff (no `DELETE`, concatenated
SQL, secrets or new dependencies), run `pnpm -r typecheck`,
`pnpm lint`, `pnpm test` and, if it touched screens, `pnpm --filter @almacen/web
build` and the e2e tests. Try it on a branch and with the demo (`pnpm db:seed`).

## 20. Environment variables

All in `.env.example`. No secret goes in the repository or in the audit.

| Variable | What it's for | Default |
|---|---|---|
| `POSTGRES_PASSWORD`, `WMS_APP_PASSWORD` | Passwords Docker Compose uses when creating the database and the `wms_app` role | (required) |
| `MIGRATION_DATABASE_URL` | Schema owner; only migrates | `DATABASE_URL` |
| `DATABASE_URL` | The app, as `wms_app` (no delete) | (required) |
| `DATABASE_POOL_SIZE` | Connections per process | 10 |
| `IMPORT_VALIDATE_CONCURRENCY` | Rows of a migration batch that are dry-run at once (each one uses a pool connection) | 4 |
| `APP_DB_ROLE` | Name of the app's role when granting permissions | `wms_app` |
| `PORT`, `HOST` | Where it listens | 8080, 0.0.0.0 |
| `WEB_DIST` | Folder of the built web app | `../web/dist` |
| `MIGRATE_ON_START` | Migrate on startup | `true` |
| `WORKER`, `WORKER_ONLY` | Turn off the worker in this process, or run only the worker | `true`, `false` |
| `SETUP_TOKEN` | Allows creating the organization from the web; empty = console only (recommended) | empty |
| `TRUST_PROXY` | Read the real IP behind your proxy | `false` |
| `SECURITY_DESTRUCTIVE_MAX`, `SECURITY_DESTRUCTIVE_WINDOW_MINUTES` | Burst freeze | 30 in 10 min |
| `RATE_LIMIT_PER_MINUTE`, `LOGIN_RATE_LIMIT` | Per-IP limits | 600, 20 |
| `DEVICE_RATE_LIMIT_PER_MINUTE` | Request limit per external device (`/api/devices/*` routes) | 1200 |
| `NODE_OPTIONS=--conditions=almacen-dist` | Already set in the Docker image: uses the compiled device contract | (in the image) |
| `<SECRETO>_SECRET` | HMAC secret for each endpoint (a name you choose in `secretEnv`, 16+ characters) | — |
| `EDI_INBOX_DIR` | SFTP folder for EDI partners | empty |
| `WEBHOOK_ALLOW_PRIVATE` | Webhooks to the local network | `false` |
| `AI_PROVIDER`, `AI_BASE_URL`, `AI_MODEL`, `AI_API_KEY`, `ANTHROPIC_API_KEY` | Optional assistant (`anthropic`, `openai-compatible`, `simulado`); with Anthropic the default model is `claude-opus-5-5` | off |
| `AI_KEY_<NOMBRE>`, `AI_URLS_PERMITIDAS`, `AI_HOSTS_LOCALES`, `AI_RATE_LIMIT_PER_MINUTE`, `DOCS_DIR` | Chatbot: keys per organization, allowed addresses, what counts as an internal network, cap per minute and manuals folder. See [the chatbot manual](../../../manuales/chatbot.md#6-proveedores-cada-organización-elige-el-suyo) | empty, empty, empty, 30, the repo's `docs/` (`/app/docs` in Docker) |
| `ADMIN_PASSWORD` | Password of the first administrator in `create-org` without prompting | asked in the terminal |
| `LOG_LEVEL`, `LOG_FORMAT` | Log level and format ([16.2](#162-observability)) | `info`, `json` |
| `METRICS_TOKEN`, `METRICS_ENABLED` | Token for `GET /metrics`; `false` turns it off | empty (internal network only), `true` |
| `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`, `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_SERVICE_NAME` | Send traces to an OpenTelemetry collector | off, `almacen-abierto` |
| `LOG_SLOW_COMMAND_MS` | From how many ms a successful command goes to the log at info level (`comando_lento`) | 500 |
| `TRACE_BUFFER_SIZE` | Recent traces kept in memory for `view.trace` | 1000 |
| `SENTRY_DSN` | Also send errors to Sentry or GlitchTip | off |
| `CLIENT_ERROR_RATE_PER_MINUTE` | Web errors per IP per minute | 30 |
| `GATEWAY_LOG_FORMAT` | `json` for the device gateway's log | text |
| `TERMINAL_*` | Terminal mode (VT100/VT220 scanners): SSH port, screen profile, accents, keys, telnet off, host key. Full list in [administration 13.5](../administracion/estandar.md#135-terminal-mode-scanners-with-a-vt100vt220-emulator-ssh-or-telnet) and [13.10](#1310-terminal-mode-vt100vt220-scanners-without-a-browser) | see table |
| `TEST_ADMIN_DATABASE_URL`, `TEST_DATABASE_NAME` | Tests | `postgres://postgres:postgres@localhost:5432/postgres`, `almacen_test` |

## 21. Technical glossary

| Term | What it means here |
|---|---|
| Command | An action that writes, with a name, schema, permission and handler; it runs on the bus |
| Query | A named read (`view.*`, `report.*`) |
| Layer | `core`, `plugin` or `local`: who extended a command |
| Idempotency key | An identifier that makes repeating a command not duplicate its effect |
| Dry run (`dryRun`) | Run everything and roll it back, to see the result without saving |
| Movement | An immutable inventory record from a source to a destination |
| Balance | What there is today per location, item, owner, lot, serial, LPN and status; the sum of movements |
| LPN | Label of a physical container (pallet, case, tote); it can go inside another one |
| SSCC | 18-digit GS1 code of a logistics unit |
| Outbox | Table of events written together with the change and published afterwards |
| RLS | Row Level Security: the database filters rows by organization and by owner |
| Setting | A configurable value with levels (`defineSetting`) |
| Custom rule | A warehouse rule in JSON or in code, at a hook point |
| Hook point | The moment in a process where custom rules are evaluated |
| RF variant | A change to a terminal flow saved as a setting |
| PWA | An installable web app that works offline |
| ZPL | The language of Zebra label printers |
