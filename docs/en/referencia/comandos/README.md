# Command and query reference

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (command registry, `apps/server/src/modules`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

One page per module (the file that registers each command). Every write is a command in `POST /api/commands/{nombre}` and every read a query in `POST /api/queries/{nombre}`.
Errors common to all: `400` invalid input (the message says which field), `401` no session, `403` no permission or outside your scope, `409` conflict with the current state. Sending `Idempotency-Key` avoids duplicating a retry, and `dryRun: true` does a dry run without saving.
Summary in a table: [MAPA.md](../../../MAPA.md). Full API: [openapi.json](../../../openapi.json).

| Module | File | Commands | Queries |
|---|---|---|---|
| [Accessibility](accessibility.md) | `modules/accessibility.ts` | 1 | 1 |
| [Administration: fields, roles and reports](admin.md) | `modules/admin.ts` | 5 | 5 |
| [ai-registro](ai-registro.md) | `modules/ai-registro.ts` | 2 | 2 |
| [Analysis and metrics](analytics.md) | `modules/analytics.ts` | 0 | 5 |
| [3PL billing](billing.md) | `modules/billing.ts` | 2 | 1 |
| [command-designs](command-designs.md) | `modules/command-designs.ts` | 7 | 3 |
| [Containers: LPNs, boxes and pallets](containers.md) | `modules/containers.ts` | 11 | 4 |
| [Counts](counts.md) | `modules/counts.ts` | 11 | 7 |
| [External devices](devices.md) | `modules/devices.ts` | 13 | 6 |
| [environment](environment.md) | `modules/environment.ts` | 0 | 2 |
| [flows](flows.md) | `modules/flows.ts` | 5 | 5 |
| [idioma](idioma.md) | `modules/idioma.ts` | 2 | 0 |
| [Bulk load (Excel and CSV)](imports.md) | `modules/imports.ts` | 5 | 5 |
| [Inbound: notices and receiving](inbound.md) | `modules/inbound.ts` | 14 | 7 |
| [Putaway](inbound-putaway.md) | `modules/inbound-putaway.ts` | 5 | 1 |
| [Inbound quality](inbound-quality.md) | `modules/inbound-quality.ts` | 2 | 1 |
| [Integrations, EDI and webhooks](integrations.md) | `modules/integrations.ts` | 8 | 7 |
| [Inventory](inventory.md) | `modules/inventory.ts` | 6 | 3 |
| [Inventory control: holds, adjustments and transfers](inventory-control.md) | `modules/inventory-control.ts` | 9 | 4 |
| [Labor](labor.md) | `modules/labor.ts` | 6 | 4 |
| [Truck loading](loads.md) | `modules/loads.ts` | 15 | 3 |
| [location-safety](location-safety.md) | `modules/location-safety.ts` | 3 | 2 |
| [Locations](locations.md) | `modules/locations.ts` | 9 | 6 |
| [observabilidad](observabilidad.md) | `modules/observabilidad.ts` | 1 | 2 |
| [Outbound: orders and waves](outbound.md) | `modules/outbound.ts` | 14 | 4 |
| [Packing and shipping](packing.md) | `modules/packing.ts` | 9 | 3 |
| [Yard](patio.md) | `modules/patio.ts` | 20 | 6 |
| [Picking](picking.md) | `modules/picking.ts` | 12 | 3 |
| [processes](processes.md) | `modules/processes.ts` | 4 | 2 |
| [Storage rules](reglas.md) | `modules/reglas.ts` | 21 | 10 |
| [Replenishment](replenish.md) | `modules/replenish.ts` | 5 | 1 |
| [Saved reports](reports.md) | `modules/reports.ts` | 2 | 3 |
| [Returns and RTV](returns.md) | `modules/returns.ts` | 14 | 5 |
| [Custom rules](rules.md) | `modules/rules.ts` | 6 | 4 |
| [Security: users, roles, keys and approvals](security.md) | `modules/security.ts` | 14 | 8 |
| [Base configuration: warehouses, items and settings](setup.md) | `modules/setup.ts` | 19 | 9 |
| [Floor tasks](tasks.md) | `modules/tasks.ts` | 5 | 2 |
| [Transfers](transfers.md) | `modules/transfers.ts` | 6 | 2 |
| [Screens and RF scanner](ui.md) | `modules/ui.ts` | 0 | 3 |
| [Kits and value-added services](vas.md) | `modules/vas.ts` | 12 | 4 |
| [Custom views](view-prefs.md) | `modules/view-prefs.ts` | 2 | 1 |
| [Dock doors and appointments](yard.md) | `modules/yard.ts` | 3 | 2 |
