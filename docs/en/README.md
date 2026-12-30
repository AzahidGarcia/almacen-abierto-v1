<!-- fuente: docs/README.md 60bd331e72b1 -->
# almacen-abierto documentation

[Español](../README.md) · **English** · [简体中文](../zh-CN/README.md) · [日本語](../ja/README.md) · [Português](../pt-BR/README.md) · [Deutsch](../de/README.md)

Index of everything written. If you code or you're an AI assistant, start with
[AGENTS.md](../../AGENTS.md) and [MAPA-DEL-REPO.md](../../MAPA-DEL-REPO.md): each one fits
on one screen. If you're a user looking for where to start: floor staff and
supervisors go to the **user manual**; whoever sets up warehouses, rules and
users goes to the **administration manual**; whoever installs or codes goes to the
**technical manual**. Each manual has a standard version and industry versions
that show how the same system adapts to another kind of warehouse.

## Manuals

| Manual | Who it's for | Standard | Pharma | Cold chain | Fashion and e-commerce |
|---|---|---|---|---|---|
| User | Floor staff and supervisors: every screen and every RF flow, step by step | [standard](manuales/usuario/estandar.md) | [pharma](manuales/usuario/farmacia.md) | [cold](manuales/usuario/frio.md) | [fashion](manuales/usuario/moda.md) |
| Administration | Whoever sets things up: warehouses, locations, items, settings, custom rules, roles, fields, reports | [standard](manuales/administracion/estandar.md) | [pharma](manuales/administracion/farmacia.md) | [cold](manuales/administracion/frio.md) | [fashion](manuales/administracion/moda.md) |
| Technical | Whoever installs, maintains or codes | [standard](manuales/tecnico/estandar.md) | [pharma](manuales/tecnico/farmacia.md) | [cold](manuales/tecnico/frio.md) | [fashion](manuales/tecnico/moda.md) |

**Accessibility (WCAG 2.2 AA target):** [manuales/accesibilidad.md](manuales/accesibilidad.md)
explains how to turn on high contrast, large text, sound, vibration and voice on the
RF scanner (reading instructions aloud and confirming by speaking) and the session warning; the
keyboard shortcuts; which screen readers were checked and which still need testing
on a real device; and how testing with axe works.

**Changing the look without breaking anything (themes, theme packages, asking an AI to do it):** [manuales/temas.md](manuales/temas.md)

**Equipment (printers, scanners, scales, RFID, MQTT, webhooks; gateway and SDK):** [manuales/equipos/README.md](manuales/equipos/README.md)
**Connecting scanners, printers, scales, RFID, conveyors, voice, lights or robots (no networking knowledge needed):** [manuales/equipos/conectar-un-equipo.md](manuales/equipos/conectar-un-equipo.md)
**Environments (production, testing, development, historical archive) and how to carry settings from one to another:** [manuales/ambientes.md](manuales/ambientes.md)
**Good practices for making changes without breaking operations (the path of a change, rolling back, who approves, naming commands, settings and codes, checklist):** [manuales/buenas-practicas.md](manuales/buenas-practicas.md)
**Assistant (chatbot): every feature with its screenshot, who can do what, choosing an AI provider or your own model:** [manuales/chatbot.md](manuales/chatbot.md)
**Designer for RF scanner flows and system processes, with one screenshot per feature:** [manuales/disenador.md](manuales/disenador.md)

Each industry's scenarios are seeded with `pnpm seed:nicho <farmacia|frio|moda|refacciones>`
and each manual's screenshots come from them, with their visual theme
(branch `capturas`, `<variante>/<escritorio|tableta|celular>/`; see [Where the screenshots are](#where-the-screenshots-are)). Spare parts has
a scenario, a theme (auto repair shop, El Pistón) and screenshots; its manuals are added with
the same structure.

Earlier manuals, which the new ones replace and are kept while the move
finishes: [operations](manual-operacion.md),
[administration](manual-administracion.md),
[custom rules](manual-reglas-propias.md) (step by step to create, test and
turn on custom rules, with examples per industry) and
[technical](manual-tecnico.md) (now points to the new one).

## Operate and decide

| Document | What's in it |
|---|---|
| [OPERACION.md](OPERACION.md) | Backups, restoring, upgrading, monitoring, rotating keys, recovering from incidents |
| [infraestructura.md](infraestructura.md) | Infrastructure budget in three tiers (low, medium, high): servers, network, floor equipment, backups, monitoring, security, support; upfront and monthly cost in USD and MXN with sources, and how to save |
| [DECISIONES.md](DECISIONES.md) | Why it's built and configured this way, and the open decisions for the project owner |
| [adr/](../adr/) | Architecture decision records: [0001 modular monolith](adr/0001-monolito-modular-postgres.md), [0002 command registry](adr/0002-registro-de-comandos.md), [0003 license](adr/0003-licencia-apache.md), [0004 security as the core](adr/0004-seguridad-como-eje.md), [0005 web framework](adr/0005-framework-web.md), [0006 hosting](adr/0006-hospedaje.md), [0007 worker in Postgres](adr/0007-worker-de-trabajos-en-postgres.md), [0008 single schema with RLS](adr/0008-esquema-unico-con-rls.md), [0009 Rust on hot paths and desktop app](adr/0009-rust-rutas-calientes.md), [0010 external equipment](adr/0010-equipos-externos.md) |

## Warehouse processes (research and status)

Each document describes the process the way an implementation consultant
would: variants, floor exceptions, who does it, what gets configured,
public sources, a gap matrix before and after, and what's still
pending.

| Process | Document |
|---|---|
| Locations, items, units of measure and capacity | [procesos/ubicaciones.md](procesos/ubicaciones.md) |
| Inbound: receiving, quality, quarantine and putaway | [procesos/entradas.md](procesos/entradas.md) |
| Inventory control: counts, adjustments, statuses, holds, transfers and replenishment | [procesos/inventario.md](procesos/inventario.md) |
| Picking and packing: waves, methods, shortages, cartonization | [procesos/surtido.md](procesos/surtido.md) |
| Truck loading and shipping | [procesos/carga.md](procesos/carga.md) |
| Yard and dock doors | [procesos/patio.md](procesos/patio.md) |
| Labor: standards, performance and indirect time | [procesos/labor.md](procesos/labor.md) |
| Returns, VAS, kits and 3PL billing | [procesos/devoluciones-vas.md](procesos/devoluciones-vas.md) |
| Containers: LPN, sub-LPN, boxes, pallets, SSCC | [procesos/contenedores.md](procesos/contenedores.md) |
| Storage rules: families, groups, segregation, FIFO/FEFO | [procesos/reglas-almacenaje.md](procesos/reglas-almacenaje.md) |
| Custom rules: engine, hooks and templates | [procesos/reglas-propias.md](procesos/reglas-propias.md) |
| Administration without coding: reports, roles, fields, offline | [procesos/administracion.md](procesos/administracion.md) |
| Scales: convenience store, shopping center and distribution center | [procesos/escalas.md](procesos/escalas.md) |
| Industries: 19 kinds of warehouse, real products and scenarios | [procesos/nichos.md](procesos/nichos.md) |

## Integrate, migrate and use AI

| Document | What's in it |
|---|---|
| [integraciones.md](integraciones.md) | Inbox with envelope and signature, versioned mappings, EDI X12 (940, 943, 944, 945, 856, 846), SFTP and webhooks |
| [migracion.md](migracion.md) | Load order, Excel/CSV templates, validating with a dry run, applying and reverting |
| [ia.md](ia.md) | Built-in statistics, optional assistant (off by default) and how to adapt the code with assistants |
| [../AGENTS.md](../../AGENTS.md) | Rules that aren't broken, commands and which file to go to depending on the change, for people and AI assistants (`CLAUDE.md` imports it) |
| [../MAPA-DEL-REPO.md](../../MAPA-DEL-REPO.md) | One screen: where to start depending on the task, packages and folders (generated) |
| [../llms.txt](../../llms.txt) | Index of all the documentation for AI assistants (llmstxt.org format, generated) |
| [lectura.md](lectura.md) | How the project is kept easy to read, how much it costs to read it (`pnpm docs:costo`) and what CI checks |

## Security and compliance

| Topic | Where |
|---|---|
| Threat model, controls per layer and hardening guide | [seguridad.md](seguridad.md) |
| WCAG 2.2 AA accessibility: aids, screen readers, testing with axe | [manuales/accesibilidad.md](manuales/accesibilidad.md) |
| How to report a vulnerability | [../SECURITY.md](../../SECURITY.en.md) |
| Sealed audit, no deletes, RLS | [technical manual, 5 and 6](manuales/tecnico/estandar.md#5-chained-audit) |
| Regulation per industry (NOM-251 food, COFEPRIS and controlled substances in pharma, NOM-005 and NOM-018 chemicals, NOM-012 trucking weights) | [procesos/nichos.md](procesos/nichos.md) and [procesos/carga.md](procesos/carga.md) |
| Segregating hazardous goods and food | [procesos/reglas-almacenaje.md](procesos/reglas-almacenaje.md) |

Nothing in the documentation is legal or regulatory advice: the summaries of
standards come from public sources and are cited. (The NOMs are Mexico's
official standards; COFEPRIS is Mexico's health regulator.)

## Reference generated from the code

These aren't edited by hand; CI fails if they're out of date (`pnpm docs:check`).

| File | What it is |
|---|---|
| [MAPA.md](../MAPA.md) | Every command and query in one table: what they do, permission, whether they require approval, whether they're destructive, whether they can be loaded from a file, and their layers |
| [openapi.json](../openapi.json) | The full API in OpenAPI 3.1 (also at `GET /api/openapi.json` on your installation) |
| [referencia/comandos/](../referencia/comandos/README.md) | One page per module with each command and query: description, permission, typed input and example, whether it requires approval, whether it's destructive, and the errors you can see in its code |
| [referencia/ajustes.md](../referencia/ajustes.md) | Catalog of the multi-level settings: key, allowed levels, default value and description |
| [referencia/permisos.md](../referencia/permisos.md) | Permissions and default roles, and which role has each permission |
| [referencia/base-de-datos.md](../referencia/base-de-datos.md) | Tables and columns of the migrated database, with entity-relationship diagrams (Mermaid) per area |
| [referencia/eventos.md](../referencia/eventos.md) | Outbox events that reach webhooks, and the external equipment contract |
| [CAMBIOS.md](CAMBIOS.md) | What changed, day by day, taken from the commit messages |

**What updates itself.** Everything in this table, and the table of RF scanner
steps in the user manual, comes out of the code with `pnpm docs:generate`: from
the registered commands, the settings, the default roles, the already migrated
database (with each table's description) and the commit history. Nobody
has to remember to update it: on every push to a branch, the
`.github/workflows/docs.yml` workflow regenerates it and, if it changed, pushes a
`docs: regenerada` commit to that same branch; on `main`, CI only checks and fails if
something arrived out of date. It also fails if a new command, query or setting has
no description, because its page is built from that.

**What is still written by hand.** The manuals (user, administration,
technical, accessibility, equipment), the process guides, integrations and
migration, the ADRs and this index explain the why and the step by step, and that
can't be pulled out of the code. When a change affects a flow, update the
manual in the same commit; the generated reference tells you what changed
(names, fields, permissions, settings) so that nothing slips through. Details in the
[technical manual, 15.3](manuales/tecnico/estandar.md#153-documentation-that-generates-itself).

## Performance and testing

| Topic | Where |
|---|---|
| Targets and results per scale (store with 4,000 items, shopping center with 50 tenants, distribution center with 50,000 items) | [procesos/escalas.md](procesos/escalas.md) |
| The plan's bench (10,000 simultaneous movements, a 2,000-line wave, 50,000 items with errors) | [technical manual, 14](manuales/tecnico/estandar.md#14-tests) |
| Screen tests, simulated scanner, fake camera and offline | [../apps/e2e/README.md](../../apps/e2e/README.en.md) and [the details](manuales/tecnico/pruebas-de-pantallas.md) |
| Accessibility tests with axe (WCAG 2.2 AA), keyboard, text at 200 % and 44 px on the RF scanner | [manuales/accesibilidad.md, 6](manuales/accesibilidad.md#6-how-its-tested) |
| CI and its jobs | [technical manual, 15](manuales/tecnico/estandar.md#15-ci) |

## Images

`docs/img/<variante>/<tamaño>/<pantalla>.png`, with variant `estandar`,
`farmacia`, `frio`, `moda` or `refacciones` and size `escritorio`, `tableta` or
`celular` (desktop, tablet or phone). CI takes them with made-up data; see the
[technical manual, 18](manuales/tecnico/estandar.md#18-screenshots-for-the-manuals).

### Where the screenshots are

- **They're not on `main`.** The `.github/workflows/capturas.yml` workflow publishes them
  to the repository's [`capturas`](https://github.com/AzahidGarcia/almacen-abierto-v1/tree/capturas)
  branch, as `<variante>/<tamaño>/<pantalla>.png` (about 570
  images: 5 variants × desktop, tablet and phone, plus one per feature
  of the assistant and the designer in the standard variant).
- **On GitHub they show up on their own.** The README and the manuals link them with the
  full address on that branch
  (`https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/<variante>/<tamaño>/<pantalla>.png?raw=true`),
  so they appear when you open the manual on GitHub. While the repository is
  private, only people with access to it who are signed in can see them.
- **Offline.** `pnpm capturas:bajar` (script
  [`scripts/bajar-capturas.sh`](../../scripts/bajar-capturas.sh)) copies the
  `capturas` branch to `docs/img/` so you can view them on your computer. `docs/img/` is in
  `.gitignore`: it never gets pushed to `main`.
- **If you change a screen**, when it's merged into `main` the screenshots workflow takes them
  again and replaces the branch; the links don't change because each
  image's name is fixed.
- **Automatic check.** `pnpm docs:enlaces` checks that every internal link
  in the README and docs points to a file and a heading that exist, and that every
  linked screenshot has the right form (and exists, if you downloaded the branch). It runs
  in CI, in the tests job; there it does check that it exists, because CI
  fetches every branch. A new screenshot appears when the screenshots workflow
  runs on the branch that adds it: if CI went red because of that, run it
  again once the screenshots one finishes.
