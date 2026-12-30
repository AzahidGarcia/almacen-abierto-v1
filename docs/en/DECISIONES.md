<!-- fuente: docs/DECISIONES.md 5323116b6814 -->
# Design decisions

[Español](../DECISIONES.md) · **English** · [简体中文](../zh-CN/DECISIONES.md) · [日本語](../ja/DECISIONES.md) · [Português](../pt-BR/DECISIONES.md) · [Deutsch](../de/DECISIONES.md)

Why almacen-abierto is built the way it is and ships configured the way it does,
and which decisions are still open for the project owner. The big
architecture decisions have their ADR in [docs/adr](../adr/); here is the summary and
what doesn't warrant an ADR. General rule: **the default value is the safest
one** and whoever runs it decides whether to open it up.

## 1. Architecture

| # | Decision | Why | Where |
|---|---|---|---|
| A1 | Modular monolith on Postgres | It installs as one container and one database; transactions are local | [ADR 0001](adr/0001-monolito-modular-postgres.md) |
| A2 | Every write is a registered command | A single write path: a single security surface and full traceability | [ADR 0002](adr/0002-registro-de-comandos.md) |
| A3 | Apache-2.0 license | So anyone can use it, including companies that reject copyleft | [ADR 0003](adr/0003-licencia-apache.md) |
| A4 | Security as the core | No deletes in the database, four eyes, sealed audit log, CI that blocks | [ADR 0004](adr/0004-seguridad-como-eje.md) |
| A5 | Hono + React/Vite as a PWA | Lightweight, one language, installable without app stores and with an offline queue | [ADR 0005](adr/0005-framework-web.md) |
| A6 | Self-hosting with Docker Compose | No lock-in to a provider; moving is `pg_dump`/`pg_restore` | [ADR 0006](adr/0006-hospedaje.md) |
| A7 | Job queue and outbox in Postgres | An event exists if and only if its change exists; one piece of infrastructure | [ADR 0007](adr/0007-worker-de-trabajos-en-postgres.md) |
| A8 | One schema with RLS per organization and owner | Defense in depth without multiplying databases | [ADR 0008](adr/0008-esquema-unico-con-rls.md) |

## 2. Data model

**Inventory is a ledger, not a table you edit.** Every balance change
is an immutable movement made by `applyMovement`. Any balance can be
explained by adding up movements, and `check.js` verifies it. The cost: fixing a
mistake is another movement, not an `UPDATE`; in exchange, nobody can "fix" a
shortage without leaving a trace.

**Corrections of human error are their own category.** `movement.correct`
creates the reverse movement linked to the original with category `human_error`. That way
an entry error doesn't show up as shrinkage or as a shortage in the metrics,
which was a specific complaint from people who use commercial WMSs.

**Nothing is deleted.** It's archived, cancelled with a status or reversed. The
app's role doesn't have `DELETE` or `TRUNCATE`, and every table has triggers that
reject them. This includes migration: reverting a batch archives what it created and
returns the inventory through reverse movements.

**An LPN's contents are the balances with that LPN** (not a separate table), and a
single catalog of container types serves both inventory and packing. An
LPN is in a single location. Details in [procesos/contenedores.md](procesos/contenedores.md).

**Loading a truck doesn't move inventory**: what's packed stays in staging
until it ships; cancelling or reopening a load leaves no movements to reverse.
And an order travels complete on one load (see pending items). Details in
[procesos/carga.md](procesos/carga.md).

**Custom fields in their own table** (`custom_field_value`) and not inside
`attributes`: there's no need to alter other modules' tables, each value records
who and when, and it's isolated per owner. Details in
[procesos/administracion.md](procesos/administracion.md).

**Report builder without user SQL**: each source is a fixed `FROM` with
columns from an allowlist; the user picks columns, filters and grouping.

## 3. Customization

**What's adjustable is a multi-level setting**, not a fixed value: tolerances,
rotation, minimum shelf life, temperature, mixing. It's resolved from the most specific
(item in that warehouse) to the most general (organization), and the screen shows
where the value came from. That way a distribution center does FEFO for perishables and FIFO for everything
else without code.

**Custom rules in JSON and in code, on the same hooks.** JSON
covers the common cases without coding; code covers what needs counting or comparing. A
rule only adds restrictions: it runs after the core and never blocks
counts or corrections, because reality must always be recordable and a mistake
must always be undoable. Turning on a rule that blocks requires approval by default.

**Validated RF variants**: a company changes the order, texts and steps of a
terminal screen, but it can't remove a required piece of data or make up
fields. It's the answer to "customizations that break flows".

**`local` layer for the installer's code**: it extends commands without touching
the core, so you can upgrade without conflicts.

## 4. Default values and why

| Setting or variable | Default | Why | How to change it |
|---|---|---|---|
| `security.mfa_required_roles` | `["admin", "*"]` | A stolen administrator account is the worst case; `"*"` covers administration roles with another name | Settings; the demo turns it off for quick testing |
| `security.anomaly_*` (15-min window; 40 adjustments, 20 archived, 10 permission changes, 15 exports, 20 failed sign-ins) | on | An attacker with stolen credentials leaves that pattern; warning doesn't stop operations | Settings per organization; 0 turns each check off |
| `BACKUP_LOCK_MODE` / `BACKUP_RETENTION_DAYS` | `COMPLIANCE` / 35 | So that not even the account key can delete a backup before a month is up | `.env` of the `backup-externo` service |
| `SETUP_TOKEN` | empty | The initial organization is created from the console, without exposing anything on the web | `.env` |
| `ai.enabled` | off | Sending data to a model is the operator's decision; it also works with a local Ollama | Settings and `AI_PROVIDER` |
| `outbound.allocation_strategy` | FIFO | The most common; FEFO is set per class or warehouse where there are expiration dates | Settings |
| `outbound.shortage_action` | `ship_partial` | Sending what there is and notifying is what most customers ask for | Settings or customer policy |
| `inbound.receive_to_quarantine` | off | Only pharma and food need it for everything | Settings per warehouse or class |
| `inbound.temperature_out_of_range_action` | `reject` | When in doubt, cold goods out of range don't come in | Settings per class (`quarantine` for frozen goods) |
| `inventory.adjust_approval_threshold_units` | 50 | A large adjustment is approved by another person | Settings |
| `inventory.adjust_approval_threshold_value` | 10,000 | The same, by value | Settings |
| `rules.activation_requires_approval` | on | A rule that blocks can stop operations | Settings |
| `rules.eval_budget_ms` | 300 | A slow rule mustn't hold up the floor | Settings |
| `returns.window_days` | 30 | Past the window it requires approval, it isn't rejected: warranties and key customers are a business decision | Settings |
| `SECURITY_DESTRUCTIVE_MAX` | 30 in 10 min | A burst of destructive actions freezes the user | `.env` |
| `WEBHOOK_ALLOW_PRIVATE` | `false` | Prevents a webhook from being used to reach the internal network | `.env` |
| Hazardous goods segregation matrix | none loaded | It depends on each operation's regulations and safety data sheets; a default one could be wrong and dangerous | Storage rules |
| Closing a pallet over the limit, or an overweight box | blocks | Safety on the floor and in transport; "heavy at the bottom" only warns | Container settings |

## 5. Demo and manuals

- The demo data is made up; the products in the industry scenarios
  are real (public brand and pack size, with their source), but the barcodes
  aren't the real ones.
- Four industries have a scenario (`pnpm seed:nicho`): pharma, cold, fashion and
  spare parts; each one sets its visual theme with a fictional brand.
- The screenshots are taken by CI and stored on the `capturas` branch, never on
  `main`; the maintainer copies them in a normal commit.

## 6. Open decisions for the project owner

The work blocks left them along the way in their process documents. Each
one says where it comes from and what's proposed.

| # | Question | Proposal | Origin |
|---|---|---|---|
| D1 | When does the repository go public? | After checking trademarks (D7) and a security pass with the real screenshots | project notes |
| D2 | Apache-2.0 or AGPL-3.0? With Apache someone could offer a closed version as a service | Keep Apache-2.0 (adoption); the change is only easy before publishing | [ADR 0003](adr/0003-licencia-apache.md) |
| D3 | Should the barcode be unique per owner (shopping center, 3PL) instead of per organization? | Yes for shopping centers; it requires a migration and for lookup to use the user's scope | [procesos/escalas.md, 8](procesos/escalas.md#8-decisions-for-the-project-owner) |
| D4 | Should point-of-sale sales come in as their own consumption command (without a wave) for stores? | Yes, with an integration with the point of sale every few minutes | [procesos/escalas.md, 8](procesos/escalas.md#8-decisions-for-the-project-owner) |
| D5 | Per-owner RLS in commands too? Today it's only in queries | Keep it in code (commands need to see others' physical stock); revisit if a customer requires it | [procesos/escalas.md, 8](procesos/escalas.md#8-decisions-for-the-project-owner) |
| D6 | Real brands on products in the demo and manuals, or generic-brand product cards? | Keep real brands with their source (they're public) and fictional barcodes | [procesos/nichos.md, 11](procesos/nichos.md#11-decisions-for-the-project-owner) |
| D7 | Do the themes' fictional brands stay (Botica Alameda, Cumbre Fría, Paso Firme, El Pistón, La Cimbra, La Milpa)? | Search for them in the trademark registry (IMPI, Mexico's trademark office) before publishing | [procesos/nichos.md, 11](procesos/nichos.md#11-decisions-for-the-project-owner) |
| D8 | Order of the next industry scenarios | Grocery/mixed store, then furniture, then construction | [procesos/nichos.md, 11](procesos/nichos.md#11-decisions-for-the-project-owner) |
| D9 | Priority of the industry gaps | Lot traceability first (it touches six industries), then multi-box pieces; GS1-128 reading already exists and only lacks the weight (AI 310n) | [procesos/nichos.md, 7](procesos/nichos.md#7-whats-missing-per-industry-all-industries-prioritized) |
| D10 | Which pallet is the "Mexican standard" in the demo? | 1200×1000 mm until there's a standard or association that sets one | [procesos/contenedores.md, 10](procesos/contenedores.md#10-pending-stated-honestly-and-open-decisions) |
| D11 | Block when closing a pallet over the limit and an overweight box, and only warn for "heavy at the bottom", in every industry? | Yes as the default; each warehouse adjusts it | [procesos/contenedores.md, 10](procesos/contenedores.md#10-pending-stated-honestly-and-open-decisions) |
| D12 | Mexican logistics spec sheets instead of US brands in the container catalog? | Replace them if there are public spec sheets from retail chains or manufacturers | [procesos/contenedores.md, 10](procesos/contenedores.md#10-pending-stated-honestly-and-open-decisions) |
| D13 | Who gets the `approval.high_value` permission (high-value count differences)? Today only admin | Create an "Inventory management" role with that permission | [procesos/inventario.md, 5](procesos/inventario.md#5-pending-for-another-pass-said-honestly) |
| D14 | Merge VAS tasks and receiving investigation tasks into the general `wms.task` queue? | Yes, in a pass that extends `task.kind` with `extend_in_check` | [procesos/devoluciones-vas.md, 5](procesos/devoluciones-vas.md#5-pending-for-another-pass-stated-honestly) and [procesos/entradas.md, 8](procesos/entradas.md#8-pending-for-another-pass-said-honestly) |
| D15 | Split an order across trucks (shipping by container)? | Yes, it's the most requested loading gap; it touches `shipment.ship` | [procesos/carga.md, 4](procesos/carga.md#4-pending-for-another-pass-honestly) |
| D16 | Issue the Carta Porte (Mexico's CFDI e-invoice with the transport complement) from the WMS? | No: integrate with the invoicing system or a PAC (authorized certification provider); the WMS provides the shipping data | [procesos/carga.md, 4](procesos/carga.md#4-pending-for-another-pass-honestly) |
| D17 | Performance ratings and incentives in Labor? | Not by default: it's each company's decision and has labor-law implications | [procesos/labor.md](procesos/labor.md#pending-honestly) |
| D18 | Hosting recipes with specific providers in the README? | Yes, with real limits and the date they were checked, without recommending one (the decision belongs to whoever runs it) | README, [ADR 0006](adr/0006-hospedaje.md) |

## 7. Technical pending work worth knowing about

These aren't open decisions but identified work; each process
document has its "Pending" section with the details. The highest-impact ones:

- Forward lot traceability in one query (a recall in hours).
- Reading the weight (AI 310n) from GS1-128; lot, expiration date, serial number, quantity and SSCC are already read.
- Multi-box pieces (furniture, appliances).
- Counting balances with an LPN, serial number or statuses other than available.
- Urgent replenishment and counts triggered automatically from `pick.confirm`.
- Weight-based balance for variable-weight items.
- Continuous temperature logging for cold rooms.
- e2e tests run on a real phone with the 4,000-item store.
