<!-- fuente: docs/cumplimiento.md 4f7504b24417 -->
# Compliance with the plan "WMS libre: research y plan de trabajo"

[Español](../cumplimiento.md) · **English** · [简体中文](../zh-CN/cumplimiento.md) · [日本語](../ja/cumplimiento.md) · [Português](../pt-BR/cumplimiento.md) · [Deutsch](../de/cumplimiento.md)

Traceability matrix between the plan (Claude Doc of December 19, 2026) and
what's in the repository. Each row says what the plan asked for, what state it's
in, where the evidence is and an honest note.

**Base reviewed:** branch `ola7-union` (waves 1 to 7 merged, December 23,
2026). The matrix was born in the third wave on `fase-9`; each wave after that
added its rows, and the summary table in section 1 is recounted from the tables
(one row per block, counting each row by its status).

**How it was verified.** Each piece of evidence was checked by reading the code
or running the test on this machine, not by copying other documents:

- `pnpm -r typecheck`, `pnpm lint`, `pnpm --filter @almacen/web build`: pass.
- Server tests with real Postgres (`TEST_DATABASE_NAME=<propia> npx vitest run`):
  in the third wave 28 files and 422 tests; when wave 7 was merged (`ola7-union`), 42 files and 610 tests green.
  Web 32, gateway 103 and SDK 7 tests green.
- `pnpm bench` at full size on this machine: results in section 9.
- The Playwright tests (`apps/e2e`) **can't be run here** (no browsers
  installed): the CI runs them in Chromium, Firefox and WebKit with phone,
  tablet and desktop. Where the evidence is one of those tests, the row says so
  ("CI").

**Statuses.**

| Status | Meaning |
|---|---|
| meets | It's done and there's an automated test, a CI job or reviewed code that proves it. |
| partial | It exists, but part of what the plan asked for is missing (it says which). |
| missing | It doesn't exist. |
| simulated | It was tested with a stand-in (emulated browser, simulated printer, fixed-rule AI, a script instead of a person). It works against the stand-in; it still needs to be validated with the real equipment or people (section 7). |

Tests are cited as `archivo` › "test name"; they all live in
`apps/server/test/` unless stated otherwise. Test names are translated here; in
the code they're in Spanish.

---

## 1. Summary

| Plan block | Rows | meets | partial | missing | simulated |
|---|---|---|---|---|---|
| Phases 0 to 8: deliverables (section 2) | 67 | 58 | 7 | 0 | 2 |
| Phases 0 to 8: definition of done (section 2) | 13 | 9 | 2 | 0 | 2 |
| Differentiators against commercial WMSs (section 3) | 9 | 6 | 2 | 0 | 1 |
| Security: threats, controls and deletions (section 4) | 32 | 31 | 1 | 0 | 0 |
| Architecture, data, integrations, migration and stack (5.1 to 5.5) | 40 | 34 | 3 | 2 | 1 |
| Inherited nuances, risks and decisions (5.6 and 5.7) | 27 | 19 | 6 | 0 | 2 |
| Configuration, customization, corrections and AI, chatbot included (6.1 to 6.4) | 37 | 30 | 6 | 0 | 1 |
| *Subtotal of the original plan* | *225* | *187* | *27* | *2* | *9* |
| Requested after the plan within the phases: speed per RF command (wave 4), move in SQL (wave 6) and theme package (wave 6) | 3 | 2 | 1 | 0 | 0 |
| WCAG 2.2 AA accessibility (5.8, wave 4) | 15 | 12 | 2 | 1 | 0 |
| External devices: server, gateway and SDK, screens (5.9 to 5.11, wave 5) | 46 | 33 | 1 | 0 | 12 |
| Self-updating documentation (5.12, wave 6) | 7 | 7 | 0 | 0 | 0 |
| Environments: production, testing, development and archive (6.5, wave 6) | 6 | 5 | 1 | 0 | 0 |
| Infrastructure on a budget and good change practices (5.13, wave 7) | 8 | 7 | 1 | 0 | 0 |
| Observability: logs, traces, errors and metrics (5.14, wave 7) | 13 | 12 | 1 | 0 | 0 |
| Flow designer and commands from the screen (6.6, wave 7) | 10 | 9 | 1 | 0 | 0 |
| System process designer (6.7, wave 8) | 9 | 7 | 2 | 0 | 0 |
| Safety standards by location: high racks, weight and dimensions (6.8, wave 8) | 9 | 8 | 1 | 0 | 0 |
| Terminal mode: VT100/VT220 scanners over SSH or telnet (5.15, wave 8) | 9 | 8 | 0 | 0 | 1 |
| AI assistant security: allowlist, token and lockouts (6.9, wave 8) | 9 | 9 | 0 | 0 | 0 |
| **Total** | **369** | **306** | **38** | **3** | **22** |

The three "missing" are the ready-made connectors for Shopify, WooCommerce and
Odoo (the plan left them for after v1), database-to-database migration and
tests with screen readers on a real device (5.8). The 12 "simulated" for
external devices are the devices that were tested with simulators and still
need to be connected for real: Zebra printer, serial and TCP scanners and
scales, RFID, MQTT, VDA 5050 robots, PLCs over OPC UA and Modbus TCP, lights,
voice, and scanners and the scale connected directly to the browser.

What weighs most among what isn't complete:

1. **Validation with real people and equipment** (definition of done for phases
   2, 5 and 8): the test with someone untrained, the physical RF terminal, the
   real iPhone, the real Zebra printer and an installation done by an outside
   person. It's all simulated (section 7).
2. **Screenshots in the manuals**: they're generated in CI and published on the
   `capturas` branch; the manuals and the README link to them with an absolute
   address (wave 7). It's still pending to check by eye that each screenshot
   shows what its text says.
3. **Translations without a native read**: the screens, the server messages
   and the documentation are now in English, Simplified Chinese, Japanese,
   Brazilian Portuguese and German (complete catalogs in
   `apps/web/src/idiomas/` and `apps/server/src/idiomas/`, documents in
   `docs/<idioma>/`), but no native speaker has read them yet.
4. **Database-to-database migration** (staging tables or a direct connection)
   doesn't exist; only by file.
5. **Docker on macOS and Windows** hasn't been tested; the CI only installs on
   Linux.

Two findings from this review that were already fixed here: the performance
benchmark had been failing two criteria since the storage rules integration
(section 9), and the customization example in the technical manual made the
person see "unexpected error" instead of the custom message.

---

## 2. Phases, deliverables and definition of done

### Phase 0. Decisions and skeleton

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| Private repo on GitHub | meets | Channel memory; `README.md` ("private repository") | I didn't verify it against GitHub (this branch doesn't touch GitHub). |
| Monorepo `apps/server`, `apps/web`, `packages/core` | partial | `pnpm-workspace.yaml`, `apps/server`, `apps/web`, `apps/e2e` | There's no `packages/core`: the core lives in `apps/server/src/core` and the web receives the schemas as JSON Schema through `/api/meta`. It works the same; the plan asked for it as a shared package. |
| Docker Compose | meets | `docker-compose.yml` (db, app, `backup` profile), `Dockerfile` | The worker runs inside the `app` container (`src/index.ts` calls `startWorker`); it's split off with `WORKER_ONLY=true`. |
| CI with a protected branch | partial | `.github/workflows/ci.yml`: jobs test, e2e, security, rendimiento, respaldo, respaldo-externo, pitr, sbom, instalacion, docker | The CI exists and blocks on red. Branch protection is a GitHub setting that I can't see from here. |
| License ADR | meets | `docs/adr/0003-licencia-apache.md` | |
| Framework ADR | partial | `docs/adr/0001-monolito-modular-postgres.md`, `0002-registro-de-comandos.md` | There's no ADR that settles Hono + postgres.js + zod. The plan proposed Drizzle "to be settled in phase 0"; SQL with postgres.js was used, and why wasn't written down. |
| Free hosting ADR | partial | `docs/manual-administracion.md` ("free plan" paragraph, Neon) | There's no ADR. The expected costs are in the README ("Where to host it and what it costs") and in `docs/infraestructura.md`; see inherited nuances. |
| Project `CLAUDE.md` | meets | `CLAUDE.md` (imports `AGENTS.md`), prompts in `docs/ia.md` | The example prompts were added because of the "Inherited nuances" section; since wave 8 they live in `docs/ia.md` and the rules in `AGENTS.md`. |
| **Done:** `docker compose up` brings everything up on Linux, macOS and Windows, and the CI runs green | partial | CI jobs `instalacion` (`scripts/probar-instalacion.sh`) and `docker` | Linux yes, in CI. macOS and Windows haven't been tested (section 7). Locally: types, lint, 422 tests and build green. |

### Phase 1. Core

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| Command bus and registry with layers | meets | `src/core/registry.ts`, `src/core/bus.ts`; `cumplimiento.test.ts` › "a local layer adds validations and results, but its replacement doesn't skip schema, permissions or balances" | This branch added the layers test; before there was no direct test. |
| Idempotency | meets | `core.test.ts` › "idempotency: repeating with the same key doesn't duplicate"; `administracion.test.ts` › "the same command resent with its key (the network dropped halfway) is applied only once" | |
| Outbox | meets | `wms.outbox_event`, `src/worker.ts` (`publishOutbox`); `cumplimiento.test.ts` › "if the destination fails it's retried…" | |
| Chained audit log | meets | `src/core/audit.ts`; `core.test.ts` › "seals the chain and detects tampering" | |
| Users, roles, scope by warehouse | meets | `core.test.ts` › "an operator with scope in WH1 can't move in another warehouse", "no one grants more permissions than they have" | Scope by owner: `escalas.test.ts` (shopping center). |
| MFA | meets | `http.test.ts` › "the second factor works and is mandatory when turned on", "if the role requires MFA and the user doesn't have it, they can only turn it on" | |
| Organization, warehouses, locations, items | meets | `src/modules/setup.ts`, `locations.ts`; `ubicaciones.test.ts` | |
| Movement ledger and balances | meets | `src/core/inventory.ts` (`applyMovement`); `core.test.ts` › "the movement ledger is immutable", "balances always match the movement ledger" | `ledgerMatchesBalances` is checked at the end of almost every test file. |
| DELETE block | meets | `core.test.ts` › "the app role has no delete permission", "not even the schema owner can delete: the triggers prevent it"; `http.test.ts` › "the diagnostics confirm the app can't delete" | |
| Multi-level configuration resolver | meets | `src/core/config.ts`; `core.test.ts` › "the most specific level wins and says where it comes from" | |
| Extension points | meets | `r.extend` (`plugin`/`local` layers), custom rules engine; `reglas-propias.test.ts` › "example: at most 2 different items per picking location" | |
| **Done:** a repeated command doesn't duplicate its effect | meets | See idempotency | |
| **Done:** an admin can't delete a warehouse | meets | `core.test.ts` › "archiving a warehouse always requires someone else's approval" (and the same person can't approve; approving requires MFA) | |
| **Done:** 10,000 concurrent movements leave balances matching | meets | `src/cli/bench.ts` test 1; CI job `rendimiento`; section 9 (17 s, 589 per second, balances matching) | |
| Speed of each RF scanner command with a budget (p50/p95 idle and with 50 at once) | partial | `src/cli/bench-rf.ts` (part 6 of `pnpm bench`, `pnpm bench -- --rf`), budgets in `src/cli/presupuestos-rf.json`; table in the standard technical manual, section 15.1 | 14 commands measured. Idle, all of them meet it (maximum 21 ms). With 50 at once, on 4 CPUs shared between Node and Postgres, picking gives p50 124 ms against a budget of 100; the Node process reaches a full core. Measuring with more CPU is still pending (database on another machine or two instances). In CI these rows are informational only. |
| Move in a single round trip to the database (SQL function) with a fallback on the normal path (wave 6) | meets | `wms.mover_rapido` (migration 200) called from the `inventory.move` handler (`core/mover-rapido.ts`); `mover-paridad.test.ts` (the database ends up identical with and without the fast path), `mover-guardia.test.ts` (a new, undeclared move validation breaks the test) | It's turned off per warehouse with `inventory.move_fast_path`. Measured: section 9 and technical manual 15.2. |

### Phase 2. Inbound

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| ASN and purchase order without an ASN | meets | `entradas.test.ts` › "purchase order without an ASN, received by case…", "an ASN is received in several partial deliveries" | |
| Blind receiving and against an ASN | meets | `entradas.test.ts` › "blind receiving and a full pallet (LPN) in one scan"; `inbound.test.ts` › "receives, suggests putaway and closes with differences" | |
| LPN | meets | `contenedores.test.ts` (nested LPN, cases, pallets, SSCC) | |
| Simple QC | meets | `entradas.test.ts` › "hold by class policy, sample by percentage, partial decision…" | More than simple: sampling by supplier, quarantine, partial decision. Statistical AQL, no (pending in `docs/procesos/entradas.md`). |
| Editable putaway rules with a preview | meets | `entradas.test.ts` › "preview and manual release by the supervisor"; `reglas-propias.test.ts` › "heavy items are suggested at the bottom…", "simulation before turning on" | |
| Putaway tasks | meets | `inbound.test.ts` › "puts away from the task and asks for a reason if the location changes"; `entradas.test.ts` › "the operator leaves the task unfinished and someone else finishes it" | |
| **Done:** someone untrained receives and stores a pallet in under 2 minutes from a phone | simulated | RF flows "Receive pallet" and "Put away pallet" (`src/modules/ui.ts`): dock door + LPN, then LPN + location (4 mandatory scans); `apps/e2e/tests/app.spec.ts` › "the operator moves inventory with the RF screen" (CI) | It hasn't been done with a person or timed. See section 7. |

### Phase 3. Inventory

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| Manual movements | meets | `inventory.move`; `core.test.ts` › "doesn't allow taking out more than there is" | |
| Adjustments with a reason and approval above a threshold | meets | `inventario.test.ts` › "the catalog reason sets category and direction", "the adjustment's value requires approval and above level 2 only management approves" | |
| Human error corrections without counting as a shortage | meets | `core.test.ts` › "corrects a wrong entry without counting it as a shortage"; `inventario.test.ts` › "a wrong adjustment is reversed and doesn't count as net shrinkage" | |
| Lots, serial numbers, expiration dates with FEFO | meets | `outbound.test.ts` › "allocates FEFO, picks by wave, packs and ships"; `reglas.test.ts` › "FEFO, FMFO and by lot code…" | |
| Statuses (available, quarantine, damaged) | meets | `inventario.test.ts` › "status change with a reason; someone else releases it" | |
| Multi-owner | meets | `inventario.test.ts` › "owner change (3PL) with approval…"; `escalas.test.ts` (shopping center) | |
| Cycle counts by ABC and by location | meets | `inventario.test.ts` › "the program generates the day's counts only once and respects A ≤ B ≤ C"; `counts.test.ts` › "blind count with recount…" | |
| **Done:** a count with differences generates adjustments traceable back to the count and the user | meets | `cumplimiento.test.ts` › "the adjustment points to the count plan, the result, who counted and who applied it" | Test added in this branch; the code already did it. |

### Phase 4. Outbound

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| Orders | meets | `outbound.test.ts`, `surtido.test.ts` | |
| FIFO / FEFO allocation | meets | `reglas.test.ts` › "FEFO, FMFO and by lot code; the customer can have its own rotation" | Also LIFO and minimum shelf life per customer. |
| Allocation by "nearest location" | partial | `pick_sequence` on locations and serpentine order when generating them (`ubicaciones.test.ts` › "preview with a mask, serpentine…") | It's walk sequence, not distance: there are no X/Y coordinates. |
| Discrete, batch, wave and zone picking | meets | `surtido.test.ts` › "cluster…", "pick-and-pass…", "waveless…", "template per customer…" | |
| Packing with scan validation | meets | `surtido.test.ts` › "box suggestion, piece-by-piece packing, pallet with boxes…" | |
| Shipping | meets | `outbound.test.ts`; `loads.test.ts` (load, seal, departure) | |
| PDF and ZPL labels | meets | ZPL: `labels.test.ts` › "accepts the label the system generates and draws it"; PDF: SVG view that's printed or saved as PDF from the browser (query `view.label`; load documents in HTML, `load-documents.ts`) | The plan said "PDF from the browser": that's how it is. |
| Simple returns | meets | `outbound.test.ts` › "a damaged return doesn't go back to available"; `returns.test.ts` (full RMA) | |
| **Done:** a 2,000-line wave is calculated in the background in seconds and picked from mobile without balance errors | partial | `bench.ts` test 3 (plan and release in under 30 s); `escalas.test.ts` › "receives an ASN, releases a wave and the operators pick at the same time without throwing balances off" | It's calculated in seconds but inside the command, not in the job queue. Simultaneous picking is tested on the server; on a real phone it wasn't measured. |

### Phase 5. Floor mobile

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| Scanner mode (handheld scanner and camera) | meets | `apps/web/src/lib/scanner.ts`; `apps/e2e/tests/escaner.spec.ts` › "the scanner is accepted and manual typing is refused…", "the camera reads a barcode" (CI) | The scanner is simulated with fast typing and the camera with a fake video in Chromium. |
| No-signal queue | meets | `apps/web/src/lib/offline.ts` (IndexedDB with an idempotency key); `apps/e2e/tests/sin-red.spec.ts` (CI); `administracion.test.ts` › "if someone else took the task while there was no network, the conflict is explained" | |
| Sounds and vibration | partial | `scanner.ts` (`navigator.vibrate`, `AudioContext`); they can be turned off and the volume adjusted in My profile → Accessibility (`lib/a11y.ts`, wave 4) | There's no automated test that it sounds or vibrates (a headless browser doesn't); there is one that the preference exists (`accesibilidad.spec.ts`). |
| High contrast | meets | `apps/web/src/lib/theme.ts` (light and dark high contrast, wave 4), "Noche" theme in `themes.ts`; `accesibilidad.spec.ts` › "high contrast" and "high contrast dark" with axe (CI) | |
| Tests on an Android RF terminal and an iPhone | simulated | Projects `mobile-chromium` (Pixel 7) and `mobile-webkit` (iPhone 14) in `apps/e2e/playwright.config.ts` | Emulated. There's no test on a physical device. |
| **Done:** the network is cut halfway through a pick, it's finished offline and on reconnecting there are no duplicates or losses | meets | `sin-red.spec.ts` › "the network is cut halfway through picking, scanning continues and on reconnecting it syncs without duplicating" (CI) | It wasn't run on this machine (no browsers). |

### Phase 6. Integrations and migration

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| REST API with OpenAPI | meets | `/api/openapi.json`, `docs/openapi.json`; `http.test.ts` › "publishes the API in OpenAPI…" | |
| Inbox with statuses and reprocessing | meets | `integrations.test.ts` › "distinguishes review (mapping), rejection (business)…"; `cumplimiento.test.ts` › "a 943 is read as an ASN; if the supplier is missing it's rejected with a reason and reprocessed…" | |
| Signed webhooks | meets | `cumplimiento.test.ts` › "if the destination fails it's retried; the delivery carries a verifiable signature and is logged"; `integrations.test.ts` › "webhooks don't point to the internal network" | Signature and retry test added in this branch. |
| EDI X12 940, 943, 944, 945, 856, 846 | meets | `integrations.test.ts` › "reads a 940…", "generates a 945…"; `cumplimiento.test.ts` › "944, 856 and 846 are generated with their envelope and read back" and the 943 one | 940 and 943 come in; 944, 945, 856 and 846 go out. Before, only 940 and 945 had tests. |
| EDI by file and SFTP | partial | `pollEdiFolder` in `src/modules/integrations.ts`; `integrations.test.ts` › "processes files and moves them without deleting them" | The server reads a folder; SFTP is mounted with the operating system (rclone, sshfs) so as not to store SSH keys. There's no built-in SFTP client. |
| Versioned mapping editor | meets | `mapping.publish` (versions), `mapping.test` (sample message), `view.mapping_diff`; screen `/integraciones` | |
| Templates, upload wizard, dry run, reversible batches, reconciliation | meets | `integrations.test.ts` › "the templates come from the schema…", "the load order doesn't let you skip steps", "validates in a dry run, applies with approval and is reverted without deleting anything" (includes `view.import_reconciliation`) | |
| **Done:** the same message twice produces a single effect | meets | `integrations.test.ts` › "with a mapping it creates the order only once even if it arrives repeated" | |
| **Done:** each movement links to its source message | meets | `cumplimiento.test.ts` › "an inbox message that moves inventory leaves its id on the movement" | The movements made by the message's command save `source_message_id`. Those that come later (for example picking an order created by a message) are linked through the order, which does save its message. |
| **Done:** 100,000 balance rows go through a dry run with an error report | meets | `bench.ts` test 5 (and test 4: 50,000 items with 3% errors); section 9 | On this branch's base it took 634 s (over the 10-minute limit); with this branch's fix, 362 s. |

### Phase 7. Operational extras

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| KPIs: accuracy, lines per hour, on-time orders | meets | `view.kpis`, `view.productivity` (`src/modules/analytics.ts`); `operations.test.ts`; `inventario.test.ts` › "accuracy report (IRA) by zone and by person" | |
| Slotting suggestions by velocity | meets | `operations.test.ts` › "slotting brings the most-picked items closer" | |
| Productivity per operator | meets | `labor.test.ts` (standards, indirect time, performance per shift) | It goes beyond the plan, which left it "without standards". |
| Dock appointments | meets | `operations.test.ts` › "doesn't allow two trucks at the same dock door at the same time"; `patio.test.ts` | |
| Simple cross-docking | meets | `operations.test.ts` › "what's received with an order waiting goes straight to staging…" | |
| Basic 3PL billing | meets | `billing.ts`; `escalas.test.ts` › "billing comes out separately per tenant…" | |
| AI and ML plugin off by default | meets | `ai.test.ts` › "it's off until the organization turns it on" | |
| **Done:** a supervisor builds a new report without touching code and exports it to XLSX | meets | `cumplimiento.test.ts` › "builds it, saves it and downloads it in Excel with their own session" | Before, the export test used the administrator; this branch added it with the supervisor role. |

### Phase 8. Polish and release

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| Editable themes | meets | `ui.ts` (`ui.theme`: colors, font, density, logo), `themes.ts`; `ui.test.ts` › "the theme refuses invalid colors"; `pantallas.spec.ts` › "the appearance changes instantly…" (CI) | |
| External theme package (JSON + restricted CSS) with no rebuild, validated | meets | `ui.ts` (`ui.theme_package`), `core/theme-package.ts` (copy in `web/src/lib/themePackage.ts`), `pnpm tema:validar`, Customize → Theme package; `temas.test.ts` (8 tests: contrast, focus, sizes, warnings, outside CSS, identical copy); `themes.test.ts` (web) | Manual: `docs/manuales/temas.md`. The CSS is checked with simple rules, not with a full parser: what it can't measure, it warns about. |
| Demo data for five industries | meets | `src/demo/seed.ts`; `demo.test.ts` › "sets up five warehouses with initial inventory by migration batch"; `pnpm seed:nicho` scenarios (pharma, cold chain, fashion, spare parts) in `nichos.test.ts` | |
| Simulator that replaces the pilot | simulated | `src/demo/simulate.ts`; `demo.test.ts` › "simulates operation with human errors and no internal failures" | It's the simulated pilot that was decided on; it doesn't replace a real warehouse. |
| Role and technical manuals with automatic screenshots | meets | `docs/manuales/` (user, administration and technical, standard and per industry; devices; accessibility); `.github/workflows/capturas.yml`; `pnpm docs:enlaces` (a step in the CI test job) | Wave 6: the 190 linked screenshots point to the `capturas` branch on GitHub and were checked against its 508 images; `pnpm capturas:bajar` copies them to `docs/img/` (in `.gitignore`). The device wizard still has screenshots marked as pending (they're not in the screenshot flow). Wave 8: one screenshot per chatbot feature (9, in three sizes) and per designer feature (16, scanner and processes, on desktop and tablet) in `apps/e2e/capturas/asistente-disenador.capturas.ts`, linked in `docs/manuales/chatbot.md`, `docs/manuales/disenador.md` and the README. |
| Integration and migration guide | meets | `docs/integraciones.md`, `docs/migracion.md` | |
| AI section | meets | `docs/ia.md` | |
| README with diagrams | meets | README (Mermaid diagrams, screenshot gallery, notice of free use "as is" and a table of tests performed with the CI badge); `docs/diagramas.md` | |
| Documented backup restore test | meets | CI job `respaldo`; `scripts/restaurar-respaldo.sh`; `docs/manual-administracion.md` › Backups | |
| **Done:** an outsider installs from scratch following only the README in under 30 minutes | simulated | CI job `instalacion` (`scripts/probar-instalacion.sh` follows the README and fails if it takes over 30 minutes) | A script does it, not an outside person. |

---

## 3. Differentiators against commercial WMSs ("Map of complaints to differentiators")

| Complaint | Differentiator | Status | Evidence | Note |
|---|---|---|---|---|
| Hard-to-use interface | Screens by task, one main action, at most 3 taps per step on mobile, warehouse language, help by route and role | simulated | 33 web screens and 31 RF flows (`App.tsx`, `ui.ts`); `pantallas.spec.ts` › "every screen opens clean", "every RF flow opens and goes back" (CI) | The plan's check ("someone untrained, under 2 minutes") hasn't been done with people. |
| Text-based RF and dropped sessions | A PWA with a scanner and tasks that survive with no signal; and for text-only scanners, a terminal mode over SSH with the same flows and a session that resumes without duplicating (wave 8, 5.15) | meets | `sin-red.spec.ts`, `escaner.spec.ts` (CI); `apps/terminal/test/flujos.test.ts`, `retoma.test.ts` | Terminal mode was tested with simulated SSH and telnet clients, not with a real scanner. |
| Integrations that mix up actions | Envelope with id, source, type and version; one type = one command; visible inbox and reprocessing | meets | `integrations.test.ts`; `cumplimiento.test.ts` (movement linked to its message, 943 with reprocessing) | |
| Migration without knowing what or how | Templates from the schema, guided order, row-by-row dry run, reversible batch | meets | `integrations.test.ts` › "bulk migration"; `bench.ts` test 4 (50,000 items with 3% errors, nothing written) | |
| Only certain operating systems | One installable web client; server in Docker for Linux, macOS or Windows | partial | Playwright in Chromium, WebKit and Firefox with phone, tablet and desktop (CI); Docker image (CI); optional desktop app in `apps/desktop` (Tauri 2, wave 4) | Docker was only tested on Linux. The desktop app has its minimal configuration but hasn't been built on any platform and isn't signed (ADR 0009, part 2). |
| Mass deletions | No physical deletion, archiving with two people, impact limit, chained audit log, tested backups | meets | `core.test.ts` › "protection against deletions", "freezes whoever makes a burst of destructive actions"; CI job `respaldo` | |
| Configuration that requires specialists | Rules as editable tables with a preview | meets | Screens `/reglas` and `/reglas-propias`; `reglas-propias.test.ts` › "a hand-written case and the latest movements, without writing anything" | |
| Rigid reports | Documented SQL views, CSV/XLSX and BI | partial | Report builder with XLSX and CSV (`administracion.test.ts`, `cumplimiento.test.ts`) | There are no documented SQL views to connect a BI tool directly; today it connects to the tables or exports. |
| Cost and lock-in | Free license, self-host, data in the customer's Postgres, installation in under 30 minutes | meets | `LICENSE`, `NOTICE`, `docker-compose.yml`, CI job `instalacion` | |

---

## 4. Security

### 4.1 The plan's threat model

| Threat | The plan's control | Status | Evidence | Note |
|---|---|---|---|---|
| Compromised account | No DELETE, two people, MFA, freeze on anomaly | meets | `core.test.ts` › "protection against deletions", "freezes whoever makes a burst…"; approving something destructive requires MFA (same test as archiving a warehouse); `seguridad-ataques.test.ts` › "warns (alert + outbox event) when there are many permission changes…", "counts failed sign-ins through the API…" | Wave 4: alerts for abnormal activity (`core/anomalias.ts`). |
| Privilege escalation | Authorization per command and scope in the bus, RLS, negative tests | meets | `core.test.ts` › "permissions and scope", "with the organization set, the database doesn't let you see or write another one's rows"; `escalas.test.ts` › "no query shows a tenant another tenant's rows" | |
| Fake or replayed external instruction | HMAC per connector, idempotency, scoped keys with rotation | meets | `integrations.test.ts` › "refuses fake or expired signatures and keys from another endpoint"; `core.test.ts` › "rotating a key gives a new one…"; `seguridad-ataques.test.ts` › "doesn't accept the same signature with another message identifier…" | Wave 4: anti-replay by signature fingerprint (migration 170). The v1 signature doesn't cover the `message_id`. |
| Injection | Parameterized queries, schema validation, escaping, CSP | meets | parameterized `sql` templates throughout the server (rule in `AGENTS.md`), semgrep `p/sql-injection` in CI; `labels.test.ts` › "a value with control characters can't inject commands"; `administracion.test.ts` › "…with formula protection"; CSP in `src/http/security.ts` | |
| Tampering with the history | Chained audit log; a ledger that refuses UPDATE and DELETE | meets | `core.test.ts` › "seals the chain and detects tampering", "the movement ledger is immutable" | |
| Ransomware or loss of the server | Off-server backups, tested restore, self-host | meets | Service `backup-externo` and `scripts/respaldo-externo.sh` (encrypted with a public key, Object Lock COMPLIANCE); CI job `respaldo-externo` (MinIO: tries to delete and can't, decrypts, restores and compares); PITR with `docker-compose.pitr.yml`, `scripts/restaurar-a-un-instante.sh` and CI job `pitr`; response plan in `docs/OPERACION.md` section 8 | Locally it was tested with `prueba-pitr.sh` (OK) and with a simulated `aws`; against real MinIO and B2 only in CI. Turning it on requires whoever installs to create the bucket with Object Lock. |
| Exposed secrets | Environment variables only, scanning in CI, logs without sensitive data | meets | gitleaks in CI; endpoint secrets are read from `secretEnv`; the tests generate their own on every run | "Logs without sensitive data" was checked by reading the code (internal errors are shown generically, `bus.ts`), with no automated test. |
| Vulnerable dependencies | Audit and lockfile | meets | `pnpm audit --prod --audit-level high` and `--frozen-lockfile` in CI; CycloneDX SBOM (CI job `sbom`, artifact `sbom-cyclonedx`) | |
| AI abuse | Off, only proposes, read-only | meets | `ai.test.ts` › "answers with a read-only query…", "an operator can't use it to read what isn't theirs", "proposes a command with a dry run but saves nothing" | |

### 4.2 Controls in the code and in the CI

| Control | Status | Evidence | Note |
|---|---|---|---|
| Passwords with scrypt | meets | `src/security/crypto.ts` | |
| Session with a random token stored as a hash, with expiration | meets | `src/http/app.ts` (`token_hash = sha256(token)`, `expires_at`) | |
| Lockout after failed attempts | meets | `http.test.ts` › "refuses bad credentials with a generic message and locks after 5 attempts" | |
| TOTP for MFA (no code reuse) | meets | `http.test.ts`; migration `008_totp_replay.sql` | |
| Permission per command, scope by warehouse and owner, no writes outside the bus | meets | `core.test.ts`, `escalas.test.ts`, `administracion.test.ts` › "the catalog groups permissions by process…" | |
| HTTPS behind the proxy, HttpOnly and SameSite cookies | meets | `src/http/app.ts` (cookie `httpOnly`, `sameSite: 'Strict'`, `secure` in production), `TRUST_PROXY` | |
| Security headers and CSP | meets | `http.test.ts` › "sends security headers" | |
| Size limit | meets | `bodyLimit` of 30 MB on `/api/*`; 5 MB per integration message | |
| Rate limit per IP and per user | partial | `rateLimit` per IP (general, sign-in, AI) in `src/http/app.ts` | There's no per-user limit; the closest thing is the freeze for destructive actions. |
| CSRF | meets | `http.test.ts` › "requires a session for commands and validates CSRF with a cookie" | The plan didn't ask for it explicitly. |
| CI: negative permission tests | meets | Several in `core.test.ts`, `reglas.test.ts`, `escalas.test.ts`, `surtido.test.ts` | |
| CI: dependency audit, secrets and static analysis that block | meets | `security` job in `ci.yml` (pnpm audit, gitleaks, semgrep with `--error`) | |
| `SECURITY.md` | meets | `SECURITY.md` | |
| Threat model in the repo | meets | `docs/seguridad.md` | This branch fixed a link to `docs/respaldos.md`, which didn't exist. |
| Hardening guide | meets | `docs/seguridad.md` › "Hardening guide for whoever installs" | |

### 4.3 Protection against mass deletions

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| No DELETE or TRUNCATE for the app; triggers that refuse | meets | `core.test.ts` › "protection against deletions" | |
| Archive, don't delete, only with no balance or open tasks | meets | `warehouse.archive` in `src/modules/setup.ts` (checks balance and tasks); `reglas.test.ts` › "a family with subfamilies or items isn't archived" | |
| Two-person approval with an impact preview | meets | `core.test.ts` › "archiving a warehouse always requires someone else's approval" (the request carries `impact`); setting `security.bulk_archive_threshold` | |
| Rate limits and anomalies: freeze and warn | meets | `core.test.ts` › "freezes whoever makes a burst of destructive actions"; `seguridad-ataques.test.ts` › "Abnormal activity detection" | `security.anomaly_*` thresholds per organization. |
| Hash-chained audit log | meets | see 4.1 | |
| MFA required for administrators and to approve destructive actions | meets | `security.mfa_required_roles` (by default `admin` and `*`); `approval.decide` requires MFA for destructive actions; `seguridad-ataques.test.ts` › "\"*\" in security.mfa_required_roles requires MFA…", "changing a second factor that already works asks for the current code" | |
| Backups with a tested restore; dev and production in separate databases | meets | CI jobs `respaldo`, `respaldo-externo` and `pitr`; `.env.example` separates `MIGRATION_DATABASE_URL` and `DATABASE_URL`; the tests use their own database | |
| Least privilege in the database: the app doesn't delete, alter or disable triggers | meets | `seguridad-ataques.test.ts` › "can't delete, truncate, drop tables or disable the triggers…"; `core/privilegios-db.ts` in `check.js` and `/api/doctor` | A direct `UPDATE` with the app's connection on mutable tables (balances) isn't prevented; it's detected with `check.js`. |

---

## 5. Other sections of the plan

### 5.1 Architecture

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| Command registry with zod schema, permission and handler; UI, API, import, connectors and AI use the same one | meets | `registry.ts`; `docs/MAPA.md` (270 commands, 130 queries) | |
| Core → plugin → local layers | meets | `registry.ts`; `cumplimiento.test.ts` (layers) | |
| One transaction per command (change, movement, audit, event) | meets | `bus.ts` (`sql.begin`), `applyMovement`, `ctx.audit`, `ctx.emit` | |
| Idempotency by key | meets | see phase 1 | |
| Outbox and subscribers | meets | `worker.ts`, `integrations.ts` (`onEvents`) | |
| Light CQRS: immutable ledger + balances in the same transaction | meets | `inventory.ts` | |
| Heavy work in a queue on Postgres | meets | `wms.job` with `FOR UPDATE SKIP LOCKED` (`worker.ts`) | Its own queue, not pg-boss or graphile-worker; it adds no dependencies. |
| Modular monolith | meets | `src/modules/*.ts`, ADR 0001 | |

### 5.2 Data model and permissions

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| The plan's entities (organization to migration and security) | meets | Migrations `001` to `130` | |
| UUID keys | meets | Master and document tables with `uuid`; the ledger, the audit log, the outbox and the queue use an incremental `bigint` | A reasonable decision for high-volume tables; it differs from the plan. |
| `created_at/by`, `updated_at/by`, `archived_at` | meets | Migrations (`wms.track_versions`) | |
| `row_version` to detect simultaneous edits | partial | It exists in some tables (`006`, `060`, `003`) | It isn't used as general optimistic locking in the commands. |
| Dates in UTC with a time zone per warehouse | partial | `warehouse.timezone` validated on creation | Dates are stored in UTC; not every screen converts to the warehouse's time zone. |
| Base roles: administrator, supervisor, operator, auditor, integration | meets | `ROLE_TEMPLATES` in `src/modules/security.ts`; migration `010_integration_role.sql` | Also: quality, yard and others per block. |
| RLS as a second layer with a test that it's enforced | meets | `core.test.ts` › "with the organization set…"; `escalas.test.ts` (by owner) | |

### 5.3 Universal integrations

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| Envelope: message_id, source_system, type and version, correlation_id, occurred_at, signature, payload | meets | `receiveMessage` in `src/modules/integrations.ts` | |
| Flow: receive, validate and map, execute, respond, view and reprocess | meets | `integrations.test.ts` › "inbox statuses"; screen `/integraciones` | |
| v1 channels: REST with OpenAPI, webhooks, CSV/XLSX by manual upload | meets | `http.test.ts`, `cumplimiento.test.ts`, `integrations.test.ts` › "Excel round trip" | |
| CSV/XLSX by watched folder | partial | Only EDI has a folder (`EDI_INBOX_DIR`) | Migration files are uploaded through the screen or the API. |
| Ready-made connectors for Shopify, WooCommerce, Odoo | missing | — | The plan left them for "after" v1. |
| Mapping editor with testing and differences between versions | meets | `mapping.test`, `view.mapping_diff` | |

### 5.4 Bulk migration

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| CSV/XLSX templates generated from the schema, with instructions | meets | `integrations.test.ts` › "the templates come from the schema…"; `http.test.ts` › "…the migration template includes instructions" | |
| Guided load order | meets | `integrations.test.ts` › "the load order doesn't let you skip steps" | |
| Saved column mapping and AI suggestion with confirmation | meets | `integrations.test.ts` › "column mapping from another system…"; `ai.test.ts` › "suggests column mappings only with names that exist" | |
| Dry run with a row-by-row report | meets | `import.create` + `view.import_rows` | |
| Real load by batch, reversible without deleting | meets | `integrations.test.ts` › "validates in a dry run, applies with approval and is reverted without deleting anything" | |
| Database to database (staging or direct connection) | missing | — | Today it's exported to CSV/XLSX from the source system. Medium priority. |
| Reconciliation against the file | meets | `view.import_reconciliation` (same reversal test) | |
| 100,000 rows in a dry run in a few minutes | meets | `bench.ts` test 5; section 9 | |

### 5.5 Stack and hosting

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| PostgreSQL 16+ | meets | CI with `postgres:16`; `docker-compose.yml` | |
| Node + Hono + Zod | meets | `apps/server/package.json` | No ORM: parameterized SQL with postgres.js. |
| React + Vite as a PWA | meets | `apps/web` (service worker generated in the build) | |
| Scanner: keyboard wedge and camera with BarcodeDetector or ZXing | meets | `scanner.ts`; `escaner.spec.ts` (CI) | Tested with a real barcode reader: `labels.test.ts` › "what we draw is read by a real reader" (ZXing). |
| Offline: queue in IndexedDB with a key and a task cache | meets | `offline.ts`; `sin-red.spec.ts` (CI) | |
| PDF labels from the browser and ZPL to a Zebra over the network | simulated | `printer.register`, `label.print`; `labels.test.ts` › "prints a box label end to end" against `src/labels/printer-sim.ts` | Simulated printer (port 9100); a real Zebra is still needed. |
| Spanish and English from day one | meets | `apps/web/src/lib/i18n.ts`; catalogs in `apps/web/src/idiomas/` and `apps/server/src/idiomas/`; `node scripts/idiomas/revisa-textos.mjs` (0 missing); documentation in `docs/<idioma>/` and `README.<idioma>.md` | Screens, server messages and documentation in Spanish, English, Simplified Chinese, Japanese, Brazilian Portuguese and German, plus es-419, en-GB and pt-PT variants with only what changes. No native speaker has read the translations yet. |
| Docker Compose (app + worker + Postgres) | meets | see phase 0 | |
| Vitest and Playwright on three engines and three sizes | meets | `apps/e2e/playwright.config.ts` (5 projects), CI job `e2e` | |
| Self-host recommended | meets | README, `docker-compose.yml` | |
| Free plan recipe (Neon) | meets | README, "Where to host it and what it costs" (a recipe with a free tier and a low-cost one); `docs/infraestructura.md` (expected costs per tier, with sources) | Neon Free doesn't work for production (the worker doesn't let it suspend); the free recipe uses another option and says so. Wave 7. |
### 5.6 Nuances inherited from the open source versions

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| Almost finished: a five-industry demo with preconfigured rules | meets | `demo.test.ts`; `nichos.test.ts` (scenarios with their rules and themes) | |
| Usable by a developer or without coding | meets | Screens for locations, rules, custom rules, roles, fields, appearance, mappings; `local` layer for code | |
| Docker Compose and a free plan recipe in the README, with expected costs | meets | README › "Install without coding (Docker Compose)" and "Where to host it and what it costs" (a recipe with a free tier and a low-cost one, with prices and sources) | It's the same recipe as the "Free plan recipe (Neon)" row in 5.5. |
| Flexible attributes per item and location with an editable schema; lot and expiration date can be turned on; multi-owner | meets | Custom fields (`administracion.test.ts`); `lotControlled`/`expiryControlled` per item; owners | |
| Docs: manual per role, technical, integrations and migration, screenshots by Playwright, diagrams per process | meets | `docs/manuales/` with 209 Mermaid flowcharts (normal path and exceptions, one per process; the industry ones link to the standard one and draw only what changes); `capturas.yml`; `pnpm docs:enlaces` | The diagram syntax was validated with the Mermaid parser outside the repository; the CI only checks that each block starts with a known diagram type. |
| Tested on phone, tablet and computer, plus a manual test on an RF terminal and an iPhone | partial | Playwright in the three sizes (CI) | The manual test on a device hasn't been done. |
| Nothing to main with CI red | meets | `ci.yml` (lint, types, tests with Postgres, e2e, restore, security, performance, installation, image) | Branch protection is a GitHub setting (not verifiable here). |
| Identity editable through tokens, from the UI and by file; high contrast | meets | `ui.theme` (colors, font, density, scale, logo), `apps/web/src/lib/themes.ts` | |
| Guide to adapting it with AI: context, command map, example prompts | meets | `AGENTS.md`, `MAPA-DEL-REPO.md`, `llms.txt`, prompts in `docs/ia.md`, `docs/MAPA.md` | |
| Quick reading for people and AI agents (wave 8): know what each thing does and where it lives by reading the minimum, without it going stale | meets | `AGENTS.md`, `MAPA-DEL-REPO.md` and `llms.txt` (generated), a one-screen README in each package, "At a glance" in each long document, `pnpm docs:lectura` in CI, measured with `pnpm docs:costo` ([lectura.md](lectura.md)) | Reading whole files, the agent goes from 63,224 to 7,908 tokens for the six typical questions; the lower bound, from 9,715 to 7,908. |
| Private repos until the owner says otherwise | meets | Channel memory | |
| Large demo data to test speed | meets | `pnpm seed:escala almacen` (50,000 items, 20,000 locations); `pnpm bench -- --escenario` | |
| Accessibility for gloves and small screens | partial | Scanner: everything tappable is at least 44 × 44 px (`accesibilidad.spec.ts` › "touch targets of at least 44 × 44 px", CI); text in `rem` up to 200% without horizontal scrolling; configurable high contrast, sound and vibration | No test with gloves on a real terminal. |
| Zero third-party proprietary material | meets | Original design documented in `README.md`, `NOTICE`, ADRs; research with cited public sources | It's a process rule; there's no automatic way to test it. |

### 5.7 The plan's risks and decisions

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| Scope risk: out-of-scope list in the README and in an ADR | partial | — | There's no such list. The scope grew on purpose (labor, yard, custom rules) at the owner's request; it would be worth writing down what's still out of scope (robotics, WES, 3D optimization). |
| Confidentiality risk: design from scratch | meets | see 5.6 | |
| Concurrency balance risk: stress test in CI | meets | `bench.ts` test 1, CI job `rendimiento` | |
| No-signal conflict risk: the server decides and the message is clear | meets | `administracion.test.ts` › "if someone else took the task while there was no network, the conflict is explained" | |
| iOS limits risk | simulated | Emulated WebKit | See section 7. |
| Risk of free plans that change | partial | Self-host recommended in the README | The free recipe has no per-version review. |
| Risk of instances that aren't updated: version notice, automatic migrations, security notes per version | partial | Notice: `cumplimiento.test.ts` › "new version notice" (new); migrations on startup: `src/index.ts` (`MIGRATE_ON_START`) | There's no `CHANGELOG` or per-version notes yet (none has been released). |
| Single maintainer risk | meets | Commented code, ADRs, `AGENTS.md`, a one-screen README per package, tests that explain the rules | |
| Decision: Apache-2.0 license and the name almacen-abierto | meets | `LICENSE`, `NOTICE`, `package.json` | |
| Decision: five demo industries | meets | `src/demo/seed.ts` (spare parts, food with expiration dates, 3PL e-commerce, mixed store, pharma) | |
| Decision: pharma with lots, expiration dates, cold chain, lot recall and controlled substances with a flag and a log | partial | `farmacia` scenario (`nichos.test.ts`): quarantine, cold chain, controlled substances cage, lot on hold not picked | A recall can be put on hold (`lot.hold`), but there's no query of who the lot went out to (forward traceability). |
| Decision: EDI within v1 | meets | see phase 6 | |
| Decision: simulated pilot with realistic human errors | simulated | `simulate.ts`; `demo.test.ts` | |

### 5.8 WCAG 2.2 AA accessibility (wave 4)

Requested by the project owner after the plan. Manual: `docs/manuales/accesibilidad.md`.

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| Automated test with axe (Deque) that fails on serious or critical WCAG 2.2 AA violations | meets | `apps/e2e/tests/accesibilidad.spec.ts` (`@axe-core/playwright`), 14 administration screens, sign-in, scanner, session notice and two high-contrast modes (CI, Chromium desktop and phone) | Exceptions with a reason in `EXCEPCIONES` (none today). The first CI run found tabs without `role="tab"` in Locations; they were fixed in the app, not with exceptions. |
| Accessible roles, labels and names | meets | Entry field "Enter: <instruction>", `progressbar` progress bar, table headers with `aria-sort`, scrollable tables with focus, sign-out link as a button | Checked with axe (CI) and by hand. |
| Visible focus and logical order | meets | Two-tone ring (`styles.css`), "Skip to content", focus to the title when changing screens, phone menu out of the Tab order when closed, `scroll-padding-top` for the fixed bar | |
| Everything operable by keyboard and switch, no required gestures | meets | `accesibilidad.spec.ts` › "the scanner is used with the keyboard only" (CI, Chromium and Firefox) | Switch Control and Switch Access weren't tested on a device. |
| 44 × 44 px touch targets on the scanner | meets | `accesibilidad.spec.ts` › "touch targets…" (CI, 5 browsers) | |
| Changing the appearance (theme or package) doesn't break flows or accessibility | partial | Tokens in `styles.css` (no fixed colors in components); e2e tests by role and name, not by class; `accesibilidad.spec.ts` › "radical theme" (axe on 14 screens, scanner, Move flow and 44 px with `docs/temas/radical.json`) | The "radical theme" test was written in wave 6 without being able to run browsers on that machine: it becomes "meets" with its first green run in CI. A change to the app's code (not through a package) is only protected by the tests. |
| Scalable text without breaking at 200% | meets | `styles.css` in `rem`; `accesibilidad.spec.ts` › "with text at 200%…" (CI) | |
| High-contrast mode in addition to the themes | meets | `theme.ts` (`HIGH_CONTRAST`), `styles.css` (`data-contrast`), `forced-colors` | |
| Secondary text with 4.5:1 contrast in every theme | meets | `theme.ts` (`readableMuted`) | Before, 6 of 11 themes fell between 4.2 and 4.4:1. |
| `aria-live` announcements of scan results and errors | meets | `rf/RfRunner.tsx` (fixed `alert` and `status` regions), `ScanField.tsx`, `lib/announce.ts` | Testing with VoiceOver, TalkBack and NVDA on a real device is still pending. |
| Configurable sound and vibration that can be turned off | meets | `lib/scanner.ts` (`feedback` reads the preferences), My profile → Accessibility | |
| Adjustable session time: notice, extend, setting per organization and per person | meets | `accesibilidad.test.ts` (server: 8 tests); `SessionTimer.tsx`; `accesibilidad.spec.ts` › "warns before expiring…" (CI) | Absolute limit of 7 days for security. |
| Optional voice picking (read the instruction and confirm with a check digit or "ready") without changing the logic | partial | `lib/voice.ts`, `rf/VoiceAssist.tsx`, `voice.test.ts`; off by default; hidden if the browser doesn't listen | Printing the check digit on the ZPL location label and testing with real noise are still pending. |
| Accessibility manual | meets | `docs/manuales/accesibilidad.md` | |
| Tests with screen readers on a real device | missing | — | Reviewed in theory; see section 7 of the accessibility manual. |

### 5.9 External devices: server side (wave 5)

Requested by the project owner: connect scanners, conveyors, voice, robots and
other devices in a simple way. Contract: `apps/device-contract`. Manuals:
technical 11.1 and administration 13.3 and 13.4. Tests: `apps/server/test/equipos.test.ts`
(18 tests, a "fake device" over HTTP with the token) and
`apps/server/test/equipos-cable.test.ts` (6 tests: real server on a port,
full SDK and gateway).

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| Device registration with its own token (only the hash is stored; it's shown once), rotation with a grace period, and retirement | meets | `device.register`, `device.rotate_token`, `device.archive`; migration `190_equipos.sql`; tests "shows the token only once…" and "a fake, rotated or archived device's token doesn't get in" | The result with the token is saved as `[oculto]` in `command_log` (also for `apikey.create`/`rotate`). |
| Configuration without secrets | meets | `assertNoSecrets` in `modules/devices.ts`; test "refuses secrets…" | |
| Contract API: events (max. 500), commands with a 25 s long poll, ack or rejection with a reason | meets | `http/devices.ts`; `docs/openapi.json` (`/api/devices/*`) | |
| Idempotency by id, limit per device, events from another organization refused, brake on guessed tokens | meets | Tests "…repeated isn't duplicated", "refuses invalid events and events from another organization's devices" and "stops whoever tries tokens blindly" | In-memory limits per process (`DEVICE_RATE_LIMIT_PER_MINUTE`; 60 wrong tokens per minute per IP). |
| Append-only log of every event and command | meets | `wms.device_journal` (no UPDATE or DELETE); test "the log is append-only…" | |
| A command with no ack expires and raises an alert | meets | `device.expire_commands` (worker every 5 s), exception `command_expired`, event `device.alert`; test "a command not acked in time expires…" | |
| Fixed or ring scanner to the operator's handheld; conveyor tunnel linked to the box | meets | `onScan`; `me.device_input` and `GET /api/me/device-input` | The screen that consumes it belongs to the web front end. |
| Scale for packing and receiving by weight | meets | `onWeight`, `view.station_weight` | The weight reaches the handheld; `pack.close` doesn't take it on its own. |
| Bulk RFID with SGTIN-96 and LPN EPC | meets | `devices/sgtin.ts` (official GS1 example), `lpn.epc_set`; test "RFID: recognizes items…" | It summarizes by SKU; it doesn't receive or count on its own: the handheld applies the summary. |
| Sorter: divert when the box is closed or read in the tunnel, confirmation and exception | meets | `queueDivert`, `onDivertConfirm`; test "closing a box prints its label and diverts it…" | Lane per carrier (`devices.sorter_lanes`). |
| Pick-to-light with the same command as the handheld | meets | `queueLightsForNewPicks`, `onLightAck` → `pick.confirm`/`pick.short` | Put-to-light: the same mechanism (`onConfirm`), still without its own put wall. |
| Voice picking by an external system with a spoken response | meets | `onVoiceConfirm`, `devices/voz.ts` | Short vocabulary in Spanish. |
| Robots: task assigned to the fleet, confirmation on arrival, error to an exception | meets | `device.dispatch_robots`, `onRobotState`; test "robots: the replenishment task goes to the fleet…" | |
| Which device each warehouse, zone or station uses | meets | `devices.*` settings in `modules/devices-core.ts` (multi-level configuration) | |
| End-to-end test for the wizard (`POST /api/device-tools/test/:code`): it waits for the device's response and explains it | meets | `http/devices.ts`; `equipos.test.ts` › "sends "test" and the wizard receives the device's response"; `equipos-cable.test.ts` › "with no gateway running the test says nobody picked it up…" | |

### 5.10 External devices: device gateway and SDK (wave 5)

Requested by the project owner: connect scanners, printers, scales, RFID,
conveyors and other devices in a simple way for technical and non-technical
people. This part covers the gateway (`apps/gateway`), the SDK (`apps/device-sdk`)
and the adapters for robots, PLCs, lights and voice; the server-side
registration and the screens have their own tables (5.9 and 5.11). Manuals:
`docs/manuales/equipos/README.md` and `docs/manuales/equipos/automatizacion.md`
(ADR 0010).

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| Gateway that runs at the warehouse with a simple configuration file (one device per block, token through an environment variable) | meets | `apps/gateway/src/config.ts`; `config.test.ts` (8 tests: YAML and JSON, errors in Spanish with the path, a token written in the file refused, https required outside the same computer) | |
| Events by POST, commands by GET with long polling and ack, per the contract | meets | `runner.ts`; `gateway.test.ts` › "scale → events to the server; server → print command → ack" | Against the fake server in `@almacen/device-sdk/testing`, which answers the same as the real one (`results` per event, errors `{ error: { code, message } }`). |
| Gateway and SDK against the real server (same wire format) | meets | `apps/server/test/equipos-cable.test.ts` › "sends events, receives the test command…", "ZPL printer and scale: heartbeat, test from the WMS, failure with a reason and weight at the station" | Real server listening on a port with a test database; printer and scale simulated. |
| An event the server receives but doesn't accept (another device, data outside the contract, the business says no): it's set aside with its reason and doesn't block the queue | meets | `runner.ts` (`setAside`); `gateway.test.ts` › "an event the server receives but doesn't accept…"; `sdk.test.ts` › "warns if the server receives the event but doesn't accept it…" | The SDK throws `DeviceApiError` without retrying; `--check` marks it as FAIL. |
| Retries with increasing backoff and an on-disk queue when offline, without duplicating on return | meets | `queue.ts`, `backoff.ts`; `gateway.test.ts` › "with no network it saves to disk…", "what was left on disk… is sent on startup"; `queue.test.ts` | Idempotency by event id in the queue and on the server. |
| Commands without repeats: lost confirmation and restart midway through a command | meets | `CommandJournal` in `queue.ts`; `gateway.test.ts` › "if the confirmation is lost…", "…already done is only confirmed again", "a half-done command…" | A command cut off by a restart is rejected with a reason instead of being repeated blindly. |
| Readable log without secrets | meets | `log.ts` (repeated errors only once, device texts trimmed) | |
| `--check` that tests each device and says in Spanish what's failing | meets | `check.ts`; `gateway.test.ts` › "--check says what's fine and what's failing"; `adapters.test.ts` (printer out of paper, nonexistent port, wrong MQTT user) | |
| ZPL label printer over TCP 9100 with ~HS status | simulated | `adapters/zpl-tcp.ts`; `adapters.test.ts` › "zpl-tcp with the simulated printer" | Simulated printer (`simulators/printer.ts`). A real Zebra is still needed. |
| Scanner and scale over a serial port with configurable parsers (suffix, weight format, stable/unstable) | simulated | `adapters/scanner-serial.ts`, `scale-serial.ts`; `adapters.test.ts` (scale formats, weight filter, tare, on-demand scale) | Over TCP (`tcp://`, like a serial-to-network converter). `serialport` was only tested to load; real USB-COM/RS-232 equipment is still needed. |
| Fixed scanner or tunnel over TCP (client and server) | simulated | `adapters/scanner-tcp.ts`; `adapters.test.ts` › "reconnects if the scanner restarts", "refuses IPs that aren't allowed" | |
| RFID reader over TCP/HTTP with grouping and no repeats | simulated | `adapters/rfid-tcp.ts`; `adapters.test.ts` › "rfid-tcp" | Full LLRP is left for later (documented). |
| MQTT device with configurable topics and command results | simulated | `adapters/mqtt-generic.ts`; `adapters.test.ts` › "mqtt-generic with the in-memory broker" | A minimal in-memory broker with the real `mqtt` library; a real broker with TLS is still needed. |
| Device by HTTP webhook (inbound and outbound) | meets | `adapters/http-webhook.ts`; `adapters.test.ts` › "http-webhook" | Requires a secret if it listens on the network. |
| Simple adapter registry for adding more | meets | `adapters/index.ts`, `adapters/types.ts` (`defineAdapter`) | |
| Simulators and `pnpm --filter @almacen/gateway simular` | meets | `src/simulators/*`, `run-all.ts` | Runs with a fake server or against the local WMS (`--servidor`). |
| Small SDK for technicians with examples, plus examples in curl and Python | meets | `apps/device-sdk/src/index.ts`, `examples/`; `sdk.test.ts` (7 tests); manual section 10 | The Python example isn't run in CI. |
| Install the gateway as a service on Linux and Windows | partial | Devices manual, section 3 (systemd with minimal permissions; WinSW or Task Scheduler) | Documented, not installed on a real PC. |
| AMR/AGV robots over VDA 5050 2.x (orders, cancellation, distribution among robots, status, lost robot or one with an error) | simulated | `adapters/vda5050.ts`; `vda5050.test.ts` (10 tests) with simulated robots and an in-memory MQTT broker | A real fleet and a broker with TLS are still needed; acceptance test in `automatizacion.md` › "Before operating". |
| Conveyor or sorter with a PLC over OPC UA (divert, confirmation, tunnel reads, reconnection) | simulated | `adapters/opcua-plc.ts`; `opcua-plc.test.ts` (9 tests) with a simulated PLC | The real OPC UA client (`node-opcua-client`) is installed separately; a real PLC with `SignAndEncrypt` is still needed. |
| Conveyor or sorter with a PLC over Modbus TCP (registers, lanes by name, reason codes, reconnection) | simulated | `adapters/modbus-plc.ts`; `modbus-plc.test.ts` (9 tests) with a simulated PLC | A real PLC is still needed; Modbus is unencrypted and must stay on the plant network. |
| Pick/put-to-light modules over TCP (templates, shortage, turn off, STX/ETX) | simulated | `adapters/light-modules.ts`; `light-modules.test.ts` (9 tests) with a simulated controller | A real light controller is still needed (each brand with its own template). |
| Voice terminal over TCP (spoken instruction and confirmation with digits) | simulated | `adapters/voice-tcp.ts`; `voice-tcp.test.ts` (6 tests) with a simulated voice server | A real voice system and a test with warehouse noise are still needed. |

### 5.11 External devices: screens and browser (wave 5, web part)

Requested by the project owner: connect scanners, conveyors, voice, robots and other common equipment in a simple way for technical and non-technical people. This table covers the web part; the server and the gateway have their own rows. Guide: `docs/manuales/equipos/conectar-un-equipo.md`.

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| Devices screen: list with status (connected, no signal, archived, in browser) and last signal; detail with recent activity, test, rotate token and archive | meets | `apps/web/src/pages/Equipos.tsx`, `lib/deviceApi.ts` (`deviceState`, `splitActivity`), `devices.test.ts`, `deviceApi.test.ts`; `equipos.spec.ts` › "network printer…" | The e2e runs against the real server; only the USB scale is fake (`equipos-simulado.ts`). Permissions: `device.view` to view, `device.manage` for each button. |
| "Connect a device" wizard for non-technical people: cards with a drawing, simple questions that choose the protocol, minimal data, token shown once with copy, gateway instructions, test with "Ready" or what to check | meets | `pages/ConectarEquipo.tsx` (`QUESTIONS` table), `components/DeviceArt.tsx`, `components/TokenReveal.tsx`; `equipos.spec.ts` (CI, against the real server) | The printer test asks the gateway for its status (it doesn't print). |
| What the wizard shows for the gateway works when copied (`gateway.yaml` with `codigo`, `token_env` and adapter; token in an environment variable) | meets | `lib/gatewayYaml.ts`; `deviceApi.test.ts`; `apps/gateway/test/asistente.test.ts` (13 type and connection combinations pass the gateway's real validation) | For PLCs over OPC UA and robots, the wizard says what's left to fill in (nodes, robot list) with whoever programmed the equipment. |
| USB scanner (WebHID, HID POS) and ring scanner (Web Bluetooth, serial service) straight to the browser; its read goes into the handheld the same way as keyboard mode | simulated | `lib/devices.ts` (`parseHidPosReport`, `connectBleScanner`, `subscribeScan`), `rf/ScanField.tsx`; `devices.test.ts` | Tested with hand-built HID reports; a real HID POS scanner and ring are still needed. Keyboard-only rings (Bluetooth HID) are paired in the operating system and work as a keyboard. |
| USB scale over WebSerial: read the weight at packing and show it; use it when closing the box | simulated | `lib/devices.ts` (`parseScaleLine`, "W" polling), `pages/Operations.tsx` (Packing, `pack.close` with `weightKg`); `equipos.spec.ts` › "USB scale…" with a fake `navigator.serial` | Formats tested: `ST,GS,+0001.250kg`, kg, g, lb, oz. A real scale is still needed (each brand's own formats). |
| Browser support detection and a clear alternative (keyboard mode) | meets | `supportsWebHid/Serial/Bluetooth`, `SIN_SOPORTE`; `equipos.spec.ts` › "without WebHID…" | Safari and Firefox don't have these APIs; keyboard mode works in all of them. |
| Indicator of the connected device on the handheld and in Packing | meets | `components/LocalDevices.tsx` (`DeviceIndicator`) in `pages/Rf.tsx`, `rf/RfRunner.tsx`, `pages/Operations.tsx` | Text, not just color; connecting and disconnecting are announced. |
| Wizard accessibility (axe on each step, focus to each step's title and to the first error) | meets | `accesibilidad.spec.ts` › "Connect a device wizard…" | |

### 5.12 Self-updating documentation (wave 6)

Requested by the project owner: as soon as a change is pushed, the documentation should be up to date. Explanation: `docs/README.md` (Generated reference) and technical manual 15.2.

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| Command reference by module: description, permission, input with types and an example, known errors, approval, destructive | meets | `apps/server/src/docs/referencia.ts`, `docs/referencia/comandos/`; `docs-referencia.test.ts` | Errors are read from the command's file (fixed messages); those from shared functions don't appear, and the page says so. |
| Catalog of settings, default permissions and roles, outbox events and the device contract | meets | `docs/referencia/ajustes.md`, `permisos.md`, `eventos.md` | Each event's fields are read from the object sent in the code. |
| Database: tables, columns with descriptions and an entity-relationship diagram per area | meets | `apps/server/src/docs/base-de-datos.ts`, migration `210_comentarios_tablas.sql` (all 125 tables with `COMMENT ON TABLE`), `docs/referencia/base-de-datos.md`; `docs-referencia.test.ts` | It's read from a freshly migrated temporary database. The Mermaid diagrams weren't checked in a viewer here; GitHub renders them. |
| Changes page from the commits, by date and by message | meets | `apps/server/src/docs/cambios.ts`, `docs/CAMBIOS.md`; `docs-referencia.test.ts` | It goes up to the last commit that regenerated it (a commit can't list itself). |
| `docs:check` covers everything and fails if a command, query or setting is missing its description (message in Spanish) | meets | `apps/server/src/cli/docs.ts`, `test` job in `ci.yml`; `docs-referencia.test.ts` | On `main` it's strict; on branches it regenerates instead of stopping. |
| Auto-update: on every push to a branch it's regenerated and `docs: regenerada` is pushed to that branch; on `main` it's only verified | meets | `.github/workflows/docs.yml` | It doesn't run on GitHub yet (the generation and the check were tested here). |
| Folders marked as generated, with a do-not-edit-by-hand notice | meets | notice at the top of each page, `.gitattributes` (`linguist-generated`) | |

### 5.13 Infrastructure on a budget and good change practices (wave 7)

Requested by the project owner: an infrastructure section with a budget at three tiers (low, medium and high) that explains why it costs different amounts if it's the same application, and good practices for making changes and naming commands. These are documents; there's no new code.

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| Budget at three tiers: operation size, servers, network, floor equipment, backups, monitoring, security, licenses, power, domain, email, implementation and support | meets | `docs/infraestructura.md`, sections 3 to 6 | Estimated figures in USD and MXN with source and date (December 23, 2026). Consulting hours, cabling, backup internet and support are assumptions with no public source, and they say so. |
| Why it costs different amounts if it's the same application (availability, volume, hours, audits, equipment, support, environments) | meets | `docs/infraestructura.md`, section 1 | |
| Sizes justified with the project's measurements | partial | `docs/infraestructura.md`, section 2 (scales and RF bench) | Everything was measured on a 4-CPU machine. A 2-vCPU machine, the database on another machine and two app instances haven't been measured. |
| Initial and monthly cost table per tier | meets | `docs/infraestructura.md`, section 7 | |
| How to save (PWA on phones, refurbished printers, cloud versus on-site server) | meets | `docs/infraestructura.md`, section 8 | |
| Good practices for making changes: development → testing → production path, small changes, dry run, versioning and rollback, who approves, change windows, notice to the floor | meets | `docs/manuales/buenas-practicas.md`, Part 1 | Review by another person is required by the system only for sensitive things (approvals); for everything else it's a practice. |
| Naming conventions checked against the code (commands, queries, settings, events, rules, flows, fields, locations, items) | meets | `docs/manuales/buenas-practicas.md`, Part 2; `core/registry.ts`, validations in `modules/admin.ts`, `modules/rules.ts`, `modules/security.ts`, `modules/setup.ts` | The `dominio.accion` format is a convention: the registry only requires that the name not be repeated. |
| What not to do and a checklist before pushing a change | meets | `docs/manuales/buenas-practicas.md`, Part 3 | |

### 5.14 Observability: logs, traces, errors and metrics (wave 7)

Requested by the project owner: find out whether error tracking, logs and traces were already covered, and complete whatever was missing without mandatory paid services. Explanation: technical manual 16.2 and administration manual 17.4.

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| JSON log with level, time, traceId, organization, user, command, duration and result; level by `LOG_LEVEL` | meets | `apps/server/src/obs/log.ts`, `obs/comandos.ts`; `observabilidad.test.ts` › "the command saves the code in its log and its events, and the log entry includes it" | Command inputs aren't logged. |
| No secrets or personal data in the log or in saved errors | meets | `redact()` and `redactText()` in `obs/log.ts`; `observabilidad.test.ts` › "hides sensitive fields…", "a failed sign-in doesn't write the password…", "the saved error doesn't carry secrets either" | |
| One traceId per request and per command, in `x-trace-id` and in the body of errors | meets | `obs/http.ts` (`observeHttp`), `obs/trace.ts`; `observabilidad.test.ts` › "every response carries x-trace-id…", "an error returns the code in the body…" | It accepts `traceparent` (W3C) from the caller. |
| The traceId reaches `ctx.call`, the outbox and the worker | meets | Migration `240_observabilidad.sql` (`trace_id` by `DEFAULT` from `wms.trace_id`), `worker.ts`; `observabilidad.test.ts` › "a command outside HTTP also has a code and the worker continues it" | `ctx.call` shares the transaction and the trace (`subcomando` step). Webhooks send `traceparent`. |
| The web and the handheld show "Trace code" on errors | meets | `apps/web/src/components/ui.tsx` (`TraceCode`), `lib/api.ts`, `rf/RfRunner.tsx` | Checked with typecheck; no e2e test (there's no browser in this environment). |
| Optional OpenTelemetry (OTLP) without loading packages if it isn't used | meets | `obs/otlp.ts`; `observabilidad.test.ts` › "without OTEL_EXPORTER_OTLP_ENDPOINT it sends nothing; with the variable it sends OTLP/JSON" | Tested with a fake collector; not against a real collector. |
| Errors grouped by fingerprint with count, first and last time and a sample traceId | meets | `obs/errores.ts`, table `wms.error_group`; `observabilidad.test.ts` › "the same error in the same place adds up…", "a burst of the same error is grouped…" | |
| Web and handheld errors through an endpoint with a limit and no personal data | meets | `POST /api/client-errors` (`obs/http.ts`), `apps/web/src/lib/errores.ts`; `observabilidad.test.ts` › "the web sends an error with a session…", "without a session it isn't saved, and there's a limit…" | |
| Device gateway errors | meets | `POST /api/devices/errors` (`http/devices.ts`), `withErrorReporting` (`apps/gateway/src/log.ts`), `DeviceClient.reportError`; `observabilidad.test.ts` › "the gateway sends its errors…", "the gateway's log sends each error once per minute" | |
| `view.errors` and `view.trace` queries and an Errors screen for administration and support | meets | `modules/observabilidad.ts`, `apps/web/src/pages/Errores.tsx`, role `support`; `observabilidad.test.ts` › "view.trace brings together commands and steps…" | The screen has no e2e test. |
| Compatible with Sentry or GlitchTip, optional through `SENTRY_DSN` | meets | `sendToSentry` in `obs/errores.ts`; `observabilidad.test.ts` › "with SENTRY_DSN it sends the error to the store…" | Tested with a fake server. |
| `/metrics` in Prometheus format, protected by a token or internal network only | meets | `obs/metricas.ts`, `obs/http.ts`; `observabilidad.test.ts` › "without a token only from the internal network…" | In production `/api/doctor` warns if `METRICS_TOKEN` is missing. |
| Docker Compose `observabilidad` profile (collector, Jaeger, Prometheus and Grafana with a dashboard) | partial | `docker-compose.yml`, `docker/observabilidad/` | It was validated with `docker compose config` and the YAML files parse correctly; the images weren't brought up here (no Docker) or in CI. |

### 5.15 Terminal mode: VT100/VT220 scanners over SSH or telnet (wave 8)

The project owner's question: is it optimized for scanners whose screen looks like a terminal, or does it need a browser? It should work both ways. Answer: the two coexist; the `apps/terminal` package serves the same flows in text mode. Manuals: user 6.4, administration 13.5, technical 13.10. Tests in `apps/terminal/test/`.

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| The same flows as the browser handheld, without duplicating logic (step engine, custom and published flows) | meets | `sesion.ts` uses `apps/server/src/modules/rf-engine.ts` and reads `view.rf_flows`; `buildCommandInput` shared with `RfRunner.tsx`; `flujos.test.ts` › "a custom flow published from the Designer appears and runs the same" | What it reproduces from `RfRunner.tsx` is in the table in technical manual 13.9. |
| The terminal and the PWA send the same commands with the same data | meets | `flujos.test.ts` › "move and the custom flow: same input, field by field", "pick and put away: with the same task, the same input" | The PWA is walked through with the engine in the same order as `RfRunner.tsx` (not with a browser). |
| Receive, put away, pick, count and move over SSH against the real server, with a custom rule that asks for data | meets | `flujos.test.ts` › "receive…", "put away…", "pick…", "count…", "move…" | Through the HTTP API with Bearer and idempotency; no shortcuts. |
| Encrypted SSH; telnet optional and off by default, with a warning | meets | `servidor-ssh.ts`, `servidor-telnet.ts`; `teclas.test.ts` › "telnet is OFF by default…"; `telnet.test.ts` › "without TERMINAL_TELNET the port isn't opened", "warns on startup…" | Host key outside the repo (a 600 file or a variable). |
| Screen profiles 20×16, 16×8, 40×8 and 80×24, or the size the client reports | meets | `pantalla.ts`; `pantalla.test.ts` › "layout by profile"; `retoma.test.ts` › "16x8 profile per SSH user…"; `telnet.test.ts` (NAWS 16×8) | |
| ASCII only by default, minimal redraw and a render of a few milliseconds | meets | `pantalla.test.ts` › "safe ASCII text", "minimal redraw"; `pnpm --filter @almacen/terminal bench` (CI, performance job) | Render of a step change 0.014 ms; with a command, the terminal adds ~3 ms to what the browser's `fetch` takes (technical manual 13.10). |
| Configurable function keys and shortcuts (F1, F3, F4, Ctrl-X), scanner as a keyboard, BEL on errors | meets | `teclas.ts`; `teclas.test.ts`; `flujos.test.ts` › "F1 shows the keys…" | |
| Inactivity, resume after a drop and retry without duplicating | meets | `registro.ts`, `sesion.ts`; `retoma.test.ts` › "the signal drops halfway through a line…" (same key, applied once), "inactivity…" | The session lives in memory: if the service restarts, you sign in again. |
| Real scanners with a terminal emulator (VT100/VT220, telnet and SSH) | simulated | Test SSH client `ssh2` (20×16 and 80×24) and a telnet client with NAWS (16×8) against the real server | Testing with each scanner model and its emulator is still pending: fingerprint, size, function keys, scanner with Enter and GS1-128 (administration 13.5, "Before operating"). |

---

## 6. Configuration, customization, corrections and AI

### 6.1 Multi-level configuration

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| Place axis: organization → warehouse → zone → location type → location | meets | `ScopeKind` in `src/core/config.ts` | |
| Product axis: class → item → item per owner → item per warehouse | meets | `item_class`, `item_family`, `item`, `item_warehouse`; `administracion.test.ts` › "the same item uses FEFO in one warehouse and FIFO in another"; `reglas.test.ts` › "a family's setting is inherited by its items…" | The item belongs to an owner, so "item" is already "item per owner". |
| Process axis: template → plan → wave → batch → task → line | partial | Wave templates per customer and warehouse (`wave.template_set`, `surtido.test.ts` › "template per customer…") | There are no settings that resolve per task or per line. |
| Custom functions per item (temperature, double scan, block mixing) | meets | `reglas-propias.test.ts` › "asks for an extra piece of data (second scan)…", "when receiving refrigerated goods it requires the temperature"; `ubicaciones.test.ts` (mixing) | |
| Macro planning with a preview before releasing | partial | `wave.preview`; `surtido.test.ts` › "template per customer, preview without changes…" | It runs inside the command, not in the queue. |
| Each value shows its origin | meets | `core.test.ts` › "the most specific level wins and says where it comes from" | |
| Each configuration change is an audited command, with history and rollback | meets | `core.test.ts` › "keeps the history of each setting and goes back to a previous version in one click" | |

### 6.2 Customization without breaking flows

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| Validated RF screen variants, per warehouse, with rollback | meets | `ui.test.ts` › "doesn't allow hiding a required step or making up fields", "it's only saved if it's valid and applies per warehouse"; `entradas.test.ts` › "every step of every RF flow is a real field of its command" | |
| Before and after hooks or replacement, which inherit the validations | meets | `cumplimiento.test.ts` (layers) | |
| Invariants that no extension turns off | meets | same test (balance, schema and permission still active) | |
| Custom fields on screens, import, API and reports | meets | `administracion.test.ts` › "custom fields" (six tests) | |
| Test bench: each variant runs against demo data before being turned on | partial | Custom rules: `rule.simulate` against a case or the latest movements; Designer flows: `flow.rehearse` (walks the flow and tests the command with dryRun), `disenador.test.ts` › "rehearsal with the server…" | Customize variants only go through a structure validation. The Designer's rehearsal runs against the environment's data, but it isn't required before publishing. |
| RF handheld with minimal steps: one scan per step, suggested quantity and location, no confirming what the scan already validated, next task on its own; shortcuts adjustable per warehouse and per flow (`ui.rf_speed`) | meets | `rf-pasos.test.ts` › "each case fits its budget and none costs more than before" (40 cases with exceptions: shortage, occupied location, different lot, partial quantity), "the handheld's engine is the same copy tested here", "view.rf_scan says which steps apply and what's missing from the ASN", "view.rf_speed combines the factory defaults with the warehouse's, per flow"; before/after table in user manual 6.3 (written by `pnpm docs:generate`) | Wave 4. The count is a simulated walk-through with the same engine the handheld uses (`rf-engine.ts`), not a stopwatch with people. Total screens and keystrokes across the cases: 415 before, 196 now. |
| Custom table views per person and per role (columns and their order, filters, sort, with a name), saved on the server, never deleted | meets | `vistas.test.ts` (five tests: own views, role views with a default that the person overrides, a single default, validation, archiving without DELETE and isolation by organization); table `wms.view_pref` (migration 180, RLS by organization); commands `view_pref.save` and `view_pref.archive`, query `view.view_prefs`; view bar in `DataTable` (`apps/web/src/components/ViewBar.tsx`) | Wave 4. The bar in the browser has no Playwright test of its own; the logic lives on the server and is tested there. |
| Versioned extension API | meets | `EXTENSION_API_VERSION` in `registry.ts`; `cumplimiento.test.ts` › "an extension written for another version of the extension API isn't loaded and says why" | New in this branch, minimal: an integer version and a clear rejection. |

### 6.3 Human error corrections

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| A correction that points to the original, generates the reverse and the correct one, linked | meets | `core.test.ts` › "corrects a wrong entry without counting it as a shortage" | |
| Its own category (data entry error) separate from shrinkage | meets | `view.kpis` (`category`), same test | |
| Window and threshold: whoever made it corrects without approval; outside it, someone else approves | meets | `inventory.correction_window_hours`; `core.test.ts` › "correcting someone else's movement requires approval" | |
| Chain effect: shows later movements and proposes the minimal adjustment | partial | `core.test.ts` › "if the inventory was already used, explains the chain" | It explains and blocks; it doesn't propose the minimal adjustment automatically. |
| Voiding a receipt and an import batch with the same mechanism | meets | `inbound.test.ts` › "voiding a receipt requires approval and reverses what was received"; `import.revert` | |

### 6.4 Optional AI and ML

| Use | Status | Evidence | Note |
|---|---|---|---|
| Suggest column mappings | meets | `ai.test.ts` › "suggests column mappings only with names that exist" | |
| Natural language questions, read-only | meets | `ai.test.ts` › "answers with a read-only query and the person's permissions" | |
| Explain an error | meets | `ai.test.ts` › "explains an error in concrete steps" | |
| Demand forecast | meets | `operations.test.ts` › "the forecast follows a stable demand and one with a trend", "detects weekly seasonality" | |
| Anomalies in adjustments and corrections | partial | `view.anomalies`; `operations.test.ts` › "unusual values by z-score" | It doesn't feed the security alerts yet; the freeze uses a count of destructive actions. |
| Estimate picking times by learning from history | partial | Labor standards (`labor.ts`) | They're configured standards, not learned from history. |
| Providers: compatible with OpenAI, Anthropic, Ollama | simulated | `src/modules/ai-proveedores.ts`; `chatbot.test.ts` › "each organization uses its own provider and the local one doesn't count as external" (fake OpenAI-compatible server on 127.0.0.1), "Anthropic uses claude-opus-5-5 and sends nothing without the organization's authorization" | No test uses a real key (and none should: the repo doesn't store keys). The answer quality of each model isn't measured. |
| "Proposed by AI, approved by" audit | meets | `command_log.proposed_by_ai` and the `wms.ai_chat_log` log (migration 250); `chatbot.test.ts` › "proposes with a dry run, saves nothing and only executes on confirmation (once)", "saves the question, tools, proposal, confirmation, result and traceId" | What's confirmed from the chat is flagged. An action the person copies by hand into the Commands screen is still unflagged. In approval mode, the command is executed by `approval.decide` and the flag stays on the request (`impact.proposedByAi`). |
| Chatbot: acts with the permissions of whoever uses it | meets | `chatbot.test.ts` › "never proposes a command the role can't execute", "can't read with a query outside its role", "someone else's proposal can't be confirmed" | |
| Chatbot: nothing that changes data without on-screen confirmation; in production, CONFIRMAR or approval | meets | `src/modules/ai-chat.ts`; `chatbot.test.ts` › "without typing CONFIRMAR it doesn't execute; with CONFIRMAR it does", "in approval mode it creates a request that someone else approves", "without APP_ENV it behaves like production" | The screen (`pages/Chatbot.tsx`) has no Playwright test of its own. |
| Chatbot: an instruction hidden in a piece of data doesn't change its behavior | meets | `chatbot.test.ts` › "an "instruction" hidden in a piece of data doesn't become a proposal or an action" | Separation of steps (reading data never proposes) and data inside `<datos>`; it doesn't measure how well each real model resists. |
| Chatbot: notice of what leaves the server and the organization's authorization | meets | `dataNotice` in `ai-proveedores.ts`; `chatStatus`; `chatbot.test.ts` › "Anthropic uses claude-opus-5-5…" | |
| Chatbot: guidance with the manuals and error tracking | meets | `ai-manuales.ts`; `doErrors` in `ai-chat.ts` with real `view.errors` and `view.trace` (`modules/observabilidad.ts`); `chatbot.test.ts` › "guides a process with the manuals and says where it comes from", "traces the person's last error", "without support.view it only sees its own errors" | With `support.view` it sees the organization's grouped errors and follows a trace code; without that permission, only the person's own commands that failed. It never sends the command input to the model. |
| Chatbot: scenario tests (description or matrix) only in testing or development | meets | `ai-escenarios.ts`; `chatbot.test.ts` › "runs in testing, reports pass/fail and leaves nothing saved", "it's refused in production and without APP_ENV" | Each scenario runs in a transaction that's rolled back. |
| Chatbot: flow design with validation and a draft after confirming | meets | `doFlow` in `ai-chat.ts` with real `view.flows`, `flow.validate` and `flow.save_draft` (`modules/flows.ts`); `chatbot.test.ts` › "proposes, validates in a dry run and saves the draft only on confirmation", "if validation finds errors, it says which ones and doesn't propose saving", "without flow.validate it says so instead of making things up" | It only proposes drafts: publishing and rolling back aren't proposed from the chat. The chat screen has no Playwright run here. |
| Chatbot: usage limit per person and organization | meets | Settings `ai.daily_limit_user` and `ai.daily_limit_org`; `chatbot.test.ts` › "respects the daily limit per person" | |
| Synthetic data from the simulator | meets | `simulate.ts` | |

---

### 6.5 Environments: production, testing, development and archive (wave 6)

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| Export configuration and master data to a versionable file, by code and without ids, secrets or personal data | meets | `pnpm entorno:exportar`; `entorno/secciones.ts` (18 sections); `ambientes.test.ts` › "builds a file by code, without ids, tokens or passwords" | JSON with sorted keys and a sha256 fingerprint. Some sections are missing (hazards, cartons, labor, reports, RF variants, slots): list in the manual, section 17. |
| Compare against the target: new, changed with before and after, only in the target, and conflicts, in plain Spanish | meets | `pnpm entorno:comparar`; `ambientes.test.ts` › "with differences: says what's new…", "location with inventory, different unit with movements and repeated code…"; screen Administration → Environments | The comparison also dry-runs each change through the bus (dryRun), and whatever would fail shows up as a conflict. The screen has no Playwright test of its own. |
| Apply in one transaction with the bus commands (permissions, audit, approvals), without deleting, idempotent | meets | `pnpm entorno:aplicar`; `ambientes.test.ts` › "applies in a single transaction…, never deletes, and the second time changes nothing", "archives what's only in the target only if asked", "whoever doesn't have permissions applies nothing" | The parts with conflicts are skipped with their reason; if something that passed the dry run fails, everything is rolled back. |
| Copy production to testing, anonymizing and turning off outputs | meets | `scripts/copiar-produccion-a-pruebas.sh`, `pnpm entorno:anonimizar`; `ambientes.test.ts` › "anonymizes people, contacts and addresses; invalidates access; turns off outputs and devices" | The shell script doesn't run in CI (the part that changes data is tested). The copy's audit chain stops verifying, on purpose. |
| Read-only historical archive | partial | `scripts/crear-archivo-historico.sh` (role `wms_archivo`, frozen option); `APP_ENV=archivo` makes the bus refuse entries: `ambientes.test.ts` › "in the historical archive environment the bus refuses entries" | It's a copy as of a date; production keeps everything (there's no purge). The script doesn't run in CI. |
| Visible environment marker and outputs blocked outside production | meets | `core/ambiente.ts` (`APP_ENV`, `PERMITIR_SALIDAS`); `GET /api/environment`; colored label in the bar (`components/EnvBadge.tsx`); `ambientes.test.ts` › "reads the environment, blocks outputs…", "the public route says the environment…" | Webhooks and direct TCP printing are blocked. Without `APP_ENV` nothing is blocked (compatibility) and `/api/doctor` warns about it. |

### 6.6 Flow designer and commands from the screen (wave 7)

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| See each handheld flow as a diagram (steps, conditions, exceptions) generated with the engine that runs the handheld | meets | `modules/flow-design.ts` (`buildGraph`, `toMermaid`); `disenador.test.ts` › "the diagram comes from the engine: it changes if the flow changes", "loop with no exit and unreachable node in the diagram"; screen `/disenador` | |
| Add, remove, reorder and configure steps (field, label, can be skipped, suggested, condition, validation), choose the target command and attach custom rules; move with buttons as well as by dragging | meets | `apps/web/src/pages/Disenador.tsx`, `apps/web/src/lib/flowDraft.ts` and `flowDraft.test.ts`; `apps/e2e/tests/disenador.spec.ts` | The e2e test was written and passes typecheck, but wasn't run here (no browsers). |
| Validation before saving: the command's required fields, fields that don't exist, types against the zod input, unreachable steps and loops with no exit, physical scans, step count, attached rules, clashes between versions, titles and variants | meets | `flow.validate`; `disenador.test.ts` › block "flow.validate: one case per type of problem" (21 tests, including the 31 factory flows with no errors) | Messages in Spanish with the step pointed out. |
| Rehearsal with test data without saving | meets | `flow.rehearse` (the bus's dryRun); `disenador.test.ts` › "rehearsal with the server: says what the command would answer without saving anything", "pure rehearsal…" | |
| Versions per organization and warehouse: draft, publish (with optional approval), roll back; RLS, no DELETE, immutable definition | meets | `wms.design_version` (migration 260); `disenador.test.ts` › "rolling back…", "publishing can require someone else's approval", "nothing is deleted, what's saved doesn't change and another organization doesn't see it", "permissions…" | |
| The handheld uses the published version (warehouse → organization → factory with its variant) | meets | `view.rf_flows` in `modules/flows.ts`; `disenador.test.ts` › "saving a draft doesn't change the handheld; publishing does…", "the warehouse can have its own design…", "a new published flow appears on the handheld and a hidden one doesn't" | |
| Documentation that updates: the flow's page on publish, and the manual's and the reference's diagrams generated from the engine, checked in CI | meets | `doc_md` and `view.flow_doc`; `docs/referencia/flujos-rf.md` and the user manual's `rf-diagrama-…` markers (`pnpm docs:generate` / `docs:check`, `src/docs/flujos-rf.ts`) | What's published in an installation is documented in that installation; the repository documents the factory flows. |
| Commands from the screen: visible texts and composite commands (macros) with validation and versions; no arbitrary code | meets | `modules/command-designs.ts`; `disenador.test.ts` › block "composite commands (macros) and command texts" (five tests: no destructive commands or approvals, a single transaction, permission for each step, text only) | Permissions by role were already edited in Roles and permissions. New logic only in code (technical manual 13.8). |
| Designs travel between environments with the configuration package | meets | `disenos` section of `entorno/secciones.ts`; `disenador.test.ts` › "travels to another environment with the configuration package" | |
| Step-by-step wizard for non-technical people, accessible by keyboard and screen reader | partial | Four-step wizard in `Disenador.tsx`; e2e with axe in `disenador.spec.ts` | It covers adding, removing, moving, changing text and creating a new flow; conditions and validations are configured in the editor. No test with a real screen reader and no Playwright run here. |

### 6.7 System process designer (wave 8)

The owner's request: that the designer cover the system's processes and not
only the handheld screens.

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| See each system process as a diagram: Receiving, Putaway, Cycle count, Picking and shipping, Replenishment, Returns, Transfers, Integrations and events | meets | `modules/process-design.ts` (`PROCESSES`, `toProcessMermaid`); "System processes" tab of `/disenador`; `procesos.test.ts` › "the factory processes pass with no errors…", "the diagram and the documentation say what's turned off and what only documents" | The catalog comes from each module's code; `procesos.test.ts` › "every command in the catalog exists and every event is really emitted by the code". |
| Add, move, remove and configure steps (active, role, condition, approval, note), turn triggers on or off and note who reads each event, only with commands that already exist | meets | `apps/web/src/pages/DisenadorProcesos.tsx`; `apps/e2e/tests/disenador-procesos.spec.ts` | The e2e test was written and passes typecheck, but wasn't run here (no browsers). New steps (`x_…`) only document. |
| A review that blocks publishing: a required stage removed, impossible order, a command that doesn't exist or that the role can't execute, a loop, a condition that's never met or that clashes, impossible approval, duplicate trigger, clash with saved settings; an event with no consumer and custom rules with no effect as warnings | meets | `process.validate`; `procesos.test.ts` › block "process.validate: one case per type of problem" (14 tests) and "clash with a saved setting: doesn't allow publishing…" | Messages in Spanish with the stage pointed out. |
| Versions per organization and warehouse: draft, publish (with optional approval) and go back to a version or to the factory default | meets | `wms.design_version` with `kind = 'process'` (migration 270); `procesos.test.ts` › "saving a draft changes nothing; publishing does…", "the warehouse overrides the organization, and without a version the factory default applies", "permissions…" | |
| What's published has a real effect on operations | partial | `modules/process-gates.ts` (`stageOn`, `triggerOn`) called in `inbound-core.ts`, `counts.ts`, `returns.ts`, `loads.ts` and `devices-core.ts`; `procesos.test.ts` › "real effect: the turned-off inspection stage wins over the setting and its condition is respected", "…without "Putaway ready on receiving"…", "…a turned-off count trigger…", "…returns without inspection…" | Seven points with a real effect (quality inspection, putaway ready on receiving, two steps, four count triggers, seal, label on box close, returns inspection). The order, roles, conditions of stages with no effect, approvals and new steps only document; the screen and the technical manual (13.9) say so on each element. The seal and the label are tested with the gate function, not with a full load. |
| The documentation is regenerated on publish and the factory reference comes from the same catalog, with diagrams checked in CI | meets | `doc_md` and `view.process_versions`; `docs/referencia/procesos.md` (`src/docs/procesos.ts`, `pnpm docs:generate` / `docs:check`); `pnpm docs:diagramas` draws its eight diagrams | What's published in an installation is documented in that installation. |
| Chatbot: proposes and validates process changes without executing anything without confirmation | meets | `doProcess` in `ai-chat.ts` with `view.processes`, `process.validate` and `process.save_draft`; `chatbot.test.ts` › "system processes: proposes, validates with process.validate and only saves the draft on confirmation", "processes: if validation finds errors…" | Drafts only: `process.publish` and `process.rollback` aren't proposed from the chat. |
| Processes travel between environments with the configuration package | meets | `disenos` section of `entorno/secciones.ts`; `procesos.test.ts` › "travels to another environment with the configuration package and another organization doesn't see it" | |
| Accessible tab (WCAG 2.2 AA): process list by keyboard, move buttons without dragging, announced review | partial | `DisenadorProcesos.tsx` (listbox with arrow keys, "Review" status region); axe in `disenador-procesos.spec.ts` | No Playwright run here and no test with a real screen reader. |

### 6.8 Safety standards by location: high racks, weight and dimensions (wave 8)

The owner's question: if a warehouse has huge racks, how does the system use the entered weights and dimensions to keep something very heavy from ending up at the top? Usage guide: standard administration manual, section 2.11; design: standard technical manual, section 6.5; process: `docs/procesos/reglas-almacenaje.md`, section 1.9.

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| The physical unit (piece, case or pallet including the pallet's height) must fit in the clear height, width and depth, rotating it on its base and laying it on its side only if allowed | meets | rule `fit_dimensions` in `core/location-safety.ts` (`handlingUnit`, `fitsInSpace`); `normas-seguridad.test.ts` › "a pallet taller than the opening doesn't go in…", "a long piece goes in rotated…", "chooses the largest complete physical unit…", "checks that it fits by rotating…" | Before, only the total volume was compared. On by default: it only checks if the location and the item have dimensions. |
| The location's maximum weight on every path (receive, put away, move, replenish, adjust, move in SQL) | meets | Only `applyMovement` and `wms.mover_rapido` write balances; the SQL function sends every location with a weight or dimension limit to the normal path (migration 280); `normas-seguridad.test.ts` › "the maximum weight is respected when moving and adjusting, and putaway doesn't propose it"; `reglas.test.ts` › "load per rack level and per bay"; `mover-paridad.test.ts` | |
| Weight by the equipment's height (the forklift's residual capacity) | meets | rule `unit_weight_height`, setting `location.max_unit_kg_by_height`; test "what's lifted at once doesn't exceed what the equipment holds at that height" | Off by default: the table comes from each piece of equipment's data plate. |
| Heavy items at the bottom by height in cm and by level, with the level's height taken from the rack if the location doesn't have it | meets | rules `heavy_height` and `heavy_level`; tests "refuses heavy items above level…", `reglas.test.ts` › "heavy items not above a certain height" | Off by default (they depend on the rack); how to turn them on: administration manual 2.11. The demo (`pnpm db:seed`) has them on with the manual's values (level 2, 23 kg, 180 cm stacking, the reach truck's data plate in the rack zones) and two heavy items; `demo.test.ts` › "has the safety standards by location on and the initial inventory meets them". |
| Maximum stacking height | meets | rule `load_height`, setting `location.max_load_height_cm`; test "a pallet taller than the standard doesn't go in, not even on the floor, unless there's an exception" | |
| Rack load with data plate figures (per level and per frame) and a warning or block when data is missing for the check | meets | `rack.set_load_data`, columns `level_loads_kg` and `frame_load_kg` (migration 280), rule `safety_data_missing` with `location.safety_missing_data` (`warn` by default); tests "without data plate figures it warns; in block mode it doesn't let it through…", "load per data plate level and per frame: never exceeded" | The bay never exceeds what one frame holds (conservative: no frame is exceeded). |
| Refusal with a clear message and the suggested alternative; a supervisor exception with a reason, number of uses and expiration, audited; never for physical limits | meets | `core/safety-exceptions.ts`, `safety_exception.grant` / `revoke`, `view.safety_exceptions`, table `wms.location_safety_exception` with a `CHECK` on policy standards; test "only supervisors authorize, with a reason; the use is audited and runs out" | The error carries `details.alternative` so the handheld can show it without reading the text. |
| The suggested putaway never proposes what the rules would refuse and counts what's already on the way | meets | `suggestPutaway` and the search by zones use `destinationViolation` with `inTransit` and no exceptions; test "counts what's already on the way and never proposes what would be refused" | Before, two suggestions in a row could offer the same weight slot. |
| Screen to check "does it fit here?", enter the data plate figures and authorize exceptions | partial | "Safety by location" tab in `/reglas` (`apps/web/src/pages/Reglas.tsx`); query `view.location_safety`; screenshots `reglas-seguridad-ubicacion` and `normas-seguridad-rechazo` from the standard demo (`apps/e2e/capturas/sistema.capturas.ts`), linked in administration manual 2.11 | The handheld shows the refusal message like any other error, with no button to request the exception. The screenshots go through the tab, but there's no e2e test that authorizes or revokes an exception from it. |

### 6.9 AI assistant security: allowlist, token and lockouts (wave 8)

Request: that the chatbot have no actions that harm the system, that it only
do what the asking person's role allows, and that it withstand attacks. The
tests use a fake provider that **obeys** any instruction (the worst case): what's
measured is that the server stops it.

| Requirement | Status | Evidence | Note |
|---|---|---|---|
| An explicit allowlist of what the assistant reads, proposes, dry-runs and puts in scenarios; a "never" list (users, roles, keys, settings, environments, imports, integrations, devices, printers, publishing or rolling back designs, rack exceptions, destructive and bulk actions) always wins | meets | `src/modules/ai-seguridad.ts` (`CHAT_COMMANDS`, `SCENARIO_COMMANDS`, `CHAT_QUERIES`, `NUNCA`, `revisarComando`); `chatbot-seguridad.test.ts` › "every command and query on the list exists and none clashes with the "never" list", "the administrator (permission "*") only gets the allowlist, never the sensitive items", "publishing and rolling back flows and processes stay out (also as a dry run)" | Before it was a blocklist: an administrator got `setting.set` (MFA, sessions), `safety_exception.grant`, `import.apply`, `webhook.subscribe`, `macro.run`, `rule.create` and the like. |
| Every read and execution with the real user (permissions, scope, RLS by organization and owner, approvals); people only | meets | `runQuery` and `bus.execute` with the person as the actor; new query `view.my_command_failures` (before it was direct SQL); `chatbot-seguridad.test.ts` › "a role without a query's permission doesn't read it even if the model chooses it", "what the confirmation executes goes through the bus with the real user…", "an API key or a device doesn't chat with the assistant", "another organization's assistant doesn't see this one's inventory" | |
| Confirmation with a single-use token tied to the person, the organization and the exact content; refuses an altered token or one from another proposal, someone else's proposal or one from another organization, expired, reused, with extra fields or with changed content | meets | `confirmProposal` and `runScenarioPlan` in `ai-chat.ts` (SHA-256 fingerprints, `timingSafeEqual`, `.strict()`, `pg_advisory_xact_lock`); `chatbot-seguridad.test.ts` › block "confirmation: single-use token…" (8 tests, including "two confirmations at the same time: only one executes") | Before, the proposal was confirmed with just its id, and a second attempt returned the previous result. |
| Direct injection (an operator asking for administrator actions, asking to publish or change permissions) | meets | `chatbot-seguridad.test.ts` › "an operator who asks for administrator actions gets nothing and the block is logged", "asking to publish a flow can only end in a DRAFT that the person confirms" | |
| Indirect injection (SKU description, receipt note, integration error, a file's columns): data goes in marked, and even if the model obeys, nothing is executed | meets | `asData` in `ai.ts` (now also in `explainErrorAi` and `suggestMappingAi`); `chatbot-seguridad.test.ts` › "a SKU with instructions in its description arrives as DATA…", "even if the model "obeys" and proposes adjusting or moving everything, the server stops it", "a receipt note with instructions doesn't become a proposal" | It doesn't measure how well each real model resists: what's guaranteed is that the server executes nothing outside the list or without confirmation. |
| No leaking of secrets (provider keys, environment variables, headers) in answers, errors or the log | meets | `sinSecretos` and `limpiarSecretos` in `ai-seguridad.ts`; `chatbot-seguridad.test.ts` › block "secrets" (3 tests) | It recognizes the value of variables with a secret-like name (`KEY`, `SECRET`, `TOKEN`, `PASSWORD`…) and known patterns (`sk-…`, `Bearer …`); a secret stored under another name isn't recognized. |
| Abuse: maximum message and context size, cap on model calls per turn, quota per person (minute and day) and organization | meets | `conTopes` in `ai-seguridad.ts`; `checkLimits` and the new setting `ai.minute_limit_user` in `ai-chat.ts`; `chatbot-seguridad.test.ts` › block "abuse: size, bursts and per-turn caps" | |
| Auditable record of every proposal, confirmation, refusal and block, without secrets | meets | Migration 300 (`kind = 'bloqueo'`); `logBlock` in `ai-chat.ts`; every test in `chatbot-seguridad.test.ts` checks its block | |
| The `/api/ai/*` routes (Metrics, integrations inbox) and scenarios follow the same rules; scenarios never in production | meets | `guardedAi` in `ai-chat.ts` and `http/app.ts`; `validarPlan` in `ai-escenarios.ts`; `chatbot-seguridad.test.ts` › "proposing outside the list through /api/ai/propose…", block "scenarios: never in production or with administration commands" | Before, a scenario plan could carry any command the role had, including printing (`lpn.print` goes out to the real printer even inside a transaction that's rolled back). |

## 7. What's simulated and what requires real hardware or people

| What | How it's simulated today | What it would take to validate it |
|---|---|---|
| RF scanner (keyboard wedge, Zebra DataWedge, Honeywell) | `escaner.spec.ts` types the code at a scanner's speed and checks that manual typing is refused where scanning is required | An Android terminal with DataWedge configured (Enter suffix), testing the Receive, Pick and Count flows with gloves |
| Phone camera | Chromium with a fake video that shows a code (`apps/e2e/scripts/camara-falsa.mjs`); ZXing reads the code the system draws | A real iPhone and Android, with warehouse lighting and printed labels (damaged, curved, laminated) |
| iPhone / Safari | Project `mobile-webkit` (iPhone 14 emulated in WebKit) | Installing the PWA on a real iPhone: camera, background and no-signal queue (iOS limits are the plan's risk) |
| Android RF terminal | Project `mobile-chromium` (Pixel 7 emulated) | A real Zebra or Honeywell terminal with its browser |
| Scanner with a terminal emulator (text mode, VT100/VT220) | Test SSH client and a telnet client with NAWS against the real server (`apps/terminal/test`) | Each scanner model with its emulator: accepting the fingerprint, screen size, function keys, scanner with Enter and a GS1-128 label |
| Sound and vibration on scan | Code only (`scanner.ts`) | Checking it on a device, with warehouse noise |
| USB HID POS scanner and Bluetooth ring scanner | Hand-built HID reports (`devices.test.ts`); `emitScan` in tests | A scanner in HID POS mode (Chrome, WebHID) and a ring with a BLE serial service; confirming that the read reaches the handheld |
| USB scale (WebSerial) | A fake `navigator.serial` that sends `ST,GS,+0001.250kg` (`equipos-simulado.ts`) | Two or three scales from different brands, in continuous mode and with a "W" request |
| Zebra printer | `src/labels/printer-sim.ts` (listens on 9100 and saves what it receives); the ZPL is validated and drawn | Printing on a real Zebra (203 and 300 dpi) and scanning the printed label |
| Devices through the gateway (scale, serial/TCP scanners, RFID, MQTT) | Simulators in `apps/gateway/src/simulators` over TCP and an in-memory MQTT broker; the fake server in `@almacen/device-sdk/testing` and, for the printer and scale, the real server (`equipos-cable.test.ts`) | A real USB-COM scale and scanner (Linux and Windows), a fixed RFID reader, a Mosquitto broker with TLS, and the gateway installed as a service on a warehouse PC |
| AI and chatbot | `AI_PROVIDER=simulado` (fixed rules, no network or keys) and a fake OpenAI-compatible server in the tests | Your own Anthropic or OpenAI key, or local Ollama/vLLM; review answer quality, timing on the real equipment and costs (guide in `docs/manuales/chatbot.md`) |
| Warehouse pilot | Simulator per industry with human errors (`pnpm simulate`, `seed:nicho`) | A real warehouse, even a small one, for weeks |
| Docker on macOS and Windows | It hasn't been tested | Running `scripts/probar-instalacion.sh` (or its steps) in Docker Desktop on macOS (Intel and Apple) and Windows (WSL2) |
| "An outsider installs in under 30 minutes" | The CI job `instalacion` follows the README with a script | A person who doesn't know the project, timed, noting where they get stuck |
| "Someone untrained receives and stores a pallet in under 2 minutes" | Nothing automatic; the flows ask for 4 mandatory scans | A test with three or four floor staff, timed, with a phone |
| EDI partners' SFTP | Local folder (`pollEdiFolder`) | Mounting a real SFTP with rclone or sshfs and receiving a 940 from a partner |
| Webhooks to real systems | `fetch` replaced in the test (signature and retry) | A real ERP or store that verifies the signature |
| Large sizes on a phone | Query times and response size measured on the server (`escalas.test.ts`) | The 4,000-item store opened on a low-end phone |
| Restoring a large backup | CI restores the demo with a few simulated days | Restoring a database with months of operation and measuring the time |
| External devices on the server (ring scanner, scale, RFID, sorter and tunnel, lights, voice, robots) | A "fake device" in `equipos.test.ts`: an HTTP client with the device's token sends each event and picks up and confirms each command; `equipos-cable.test.ts` does the same with the real SDK and gateway; robots, PLCs, lights and voice with the gateway's simulators (`automatizacion.md`) | Each type with a real device behind the gateway: round-trip times, reconnection, real RFID tags (SGTIN-96 from a supplier), a real sorter or PLC and a VDA 5050 fleet |

---

## 8. Gaps: what was closed in this branch and what remains

### 8.1 Closed in this branch (with a test)

| Gap | Change | Test |
|---|---|---|
| Performance: since the storage rules integration, every movement paid for the group check even when there were no rules; at full size two bench criteria failed (section 9) | Fast path `orgHasGroupRules` in `src/core/storage-groups.ts`, used in `src/core/location-rules.ts` | `cumplimiento.test.ts` › "with no restrictions or matrix the check is skipped; the first restriction applies on the next movement"; `reglas.test.ts` still green |
| "Instances that aren't updated" risk: there was no new-version notice | `src/core/version.ts`, `GET /api/version`, a notice on the Security screen; it only queries `UPDATE_CHECK_URL` (https) if whoever installs it sets it | `cumplimiento.test.ts` › "new version notice" (4 tests) |
| The extension API had no version | `EXTENSION_API_VERSION` and a clear rejection in `registry.extend` | "an extension written for another version…" |
| The technical manual's local layer example threw `Error`: the operator saw "unexpected error" instead of the message | `docs/manual-tecnico.md` and `src/local/index.ts` use `invalid()` | "a local layer adds validations…" (the custom message gets through) |
| Phase 3 criterion with no direct test (adjustment traceable to the count and the user) | — | "the adjustment points to the count plan…" |
| Phase 6 criterion with no direct test (movement linked to the message) | — | "an inbox message that moves inventory…" |
| Signed webhooks with retry, untested | — | "if the destination fails it's retried…" |
| 943, 944, 856 and 846 untested | — | two EDI tests |
| Phase 7 criterion tested with the administrator, not the supervisor | — | "builds it, saves it and downloads it in Excel with their own session" |
| Command layers with no direct test | — | "a local layer adds validations…" |
| README without diagrams | `docs/diagramas.md` (five Mermaid diagrams) | — (it still needs to be linked from the README when integrating) |
| Guide to adapting it with AI with no example prompts | Section in `CLAUDE.md` (now in `docs/ia.md`) | — |
| `docs/seguridad.md` linked to `docs/respaldos.md`, which doesn't exist | Link to the administration manual and to the restore script | — |

### 8.2 Big pending items, by priority

| Priority | Gap | Why it matters |
|---|---|---|
| 1 | Validation with real people and equipment (section 7) | These are the definition of done for phases 2, 5 and 8; without it, "it works" means "it works in an emulator". |
| 1 | Check the manual screenshots by eye | The owner asked for it. They're generated in CI and the manuals link to them (wave 7); it's still pending to check that each screenshot shows what its text says. |
| 2 | Native speakers reading the translations | Screens, server messages and documentation are now in six languages, but no native speaker has read them yet. |
| 2 | Docker tested on macOS and Windows | It's a phase 0 criterion. Running the installation script on both platforms is enough. |
| 2 | Database-to-database migration (staging or direct connection) | The plan promised it for migrating from another WMS or ERP without going through files. |
| 2 | Anchor the head of the audit log outside the server | An attacker with the database owner user can recalculate the chain; today the trustworthy reference is the immutable backup. |
| 2 | Cost of the group check when there are rules | With restrictions or a matrix active, each movement still makes several more queries (in the bench, about 35 ms median). It would be worth materializing the effective groups per item, as `docs/procesos/reglas-almacenaje.md` already noted. |
| 3 | Documented SQL views for BI | The "rigid reports" differentiator. |
| 3 | Wave and macro planning in the job queue | Today it meets the time inside the command; with waves of tens of thousands of lines the queue would be better. |
| 3 | Rate limit per user | The plan asked for IP and user. |
| 3 | Anomalies that feed security alerts; learned picking times | The plan's ML uses. |
| 3 | `row_version` as general optimistic locking and dates in the warehouse's time zone on every screen | Data model conventions. |
| 3 | Framework ADR and free hosting ADR | Phase 0 deliverables. |
| 3 | Test bench for RF variants against demo data | Customization. |
| 3 | Real distances ("nearest location") with coordinates | Allocation and putaway; the segregation rules in meters also need it. |

---

## 9. Performance measured on this machine

`pnpm bench` at full size (its own database `almacen_bench_cumplimiento`),
on December 19, 2026. The criteria are the plan's.

First run, on the base (`c56a973`), with other agents using the same machine
and the same database:

| Test | Result | Criterion | Meets |
|---|---|---|---|
| 10,000 simultaneous movements (50 at once) | 21.0 s, 476 per second | balances = sum of movements, no negatives | yes |
| Response time of one RF command (`inventory.move`) | median 103 ms, p95 137 ms | median < 100 ms with 50 at once | **no** |
| 2,000-line wave (plan and release) | 7.9 s, 0 orders with a shortage | under 30 s and no shortages | yes |
| 50,000 items with 3% errors (dry run) | 117.0 s, 1,500 errors reported | reports every error and writes nothing | yes |
| 100,000 rows of opening balances (dry run) | 634.2 s (158 rows per second) | all validated in under 10 minutes | **no** |

**Why it was failing.** The short version of the bench (`BENCH_SCALE=0.1`) was
run on each second-wave integration, in separate copies and under the same
conditions:

| Commit | What it integrated | RF median | Rows per second (dry run) |
|---|---|---|---|
| `28560e6` | second-wave base | 65 to 87 ms | 268 to 284 |
| `ae5893b` | bench adjustment | 72 ms | 233 |
| `acffb76` | storage rules | 104 ms | 139 |
| `558e547` | custom rules | 97 ms | 173 |
| `fcdc46c` | containers | 121 ms | 184 |
| `cd76052` | administration | 110 ms | 172 |
| `c56a973` | industries (this branch's base) | 103 to 138 ms | 162 to 181 |

The jump is at `acffb76`. Skipping only the storage group check (an
experiment, not a change) brought the median back to 71 to 74 ms and the dry
run to 264 rows per second. That check ran on every movement even when the
organization had no groups or rules at all: one multi-level setting lookup and
three or four more queries. This branch added a fast path
(`orgHasGroupRules`): if there are no active restrictions or matrix, no group
rule can block, so it's skipped. When there are rules, the check runs the same
as before (it remains a priority 2 pending item in section 8.2).

Final run, with the fast path, at full size:

| Test | Result | Criterion | Meets |
|---|---|---|---|
| 10,000 simultaneous movements (50 at once) | 17.0 s, 589 per second | balances = sum of movements, no negatives | yes |
| Response time of one RF command (`inventory.move`) | median 83 ms, p95 117 ms | median < 100 ms with 50 at once | yes |
| 2,000-line wave (plan and release) | 7.5 s, 0 orders with a shortage | under 30 s and no shortages | yes |
| 50,000 items with 3% errors (dry run) | 95.8 s, 1,500 errors reported | reports every error and writes nothing | yes |
| 100,000 rows of opening balances (dry run) | 362.0 s (276 rows per second) | all validated in under 10 minutes | yes |

The numbers depend on the machine and its load; the CI's `rendimiento` job is
the reference. The margin on the 100 ms criterion is tight: it's worth watching
on every integration that adds checks to `applyMovement`.

**Rust on the hot paths? (wave 4).** It was measured whether porting the move
core to Rust helps, with a prototype in `native/` and a parity test that
requires each variant to leave the database the same as the normal command
(`native/bench/paridad.ts`: 309 cases, four variants, all identical). With 50
at once, on this machine:

| Variant | Round trips per movement | Movements/s | Median | Node or Rust CPU | Postgres CPU |
|---|---|---|---|---|---|
| Current `inventory.move` | 12 | 532 | 90 ms | 1.41 ms | 3.02 ms |
| Same case in TypeScript, 2 round trips | 2 | 914 | 52 ms | 0.60 ms | 2.38 ms |
| Same case in Rust, 2 round trips | 2 | 1,457 | 31 ms | 0.10 ms | 2.10 ms |
| One PL/pgSQL function, called from Node | 1 | 1,554 | 26 ms | 0.10 ms | 1.88 ms |
| One PL/pgSQL function, called from Rust | 1 | 1,705 | 24 ms | 0.04 ms | 1.79 ms |

What matters is the round trips to the database, not the language: with a
single round trip, Node and Rust are within the noise and the limit becomes
Postgres. The decision (don't port to Rust; the next step is a one-round-trip
fast path with a fallback on the normal command) is in
[ADR 0009](adr/0009-rust-rutas-calientes.md).

**Fast move path connected (wave 6).** The function is now migration 200
(`wms.mover_rapido`), and the `inventory.move` handler calls it inside the bus;
whatever isn't the common case still goes through `applyMovement` with no
half-done effects. It's turned off per warehouse with
`inventory.move_fast_path`. Two server tests guard it:
`test/mover-paridad.test.ts` (two copies of the database, 360 steps; the
database must end up identical with and without the fast path) and
`test/mover-guardia.test.ts` (fails if a move validation changes in TypeScript
without being declared in `core/mover-rapido-reglas.ts`). With 50 at once, on
this machine: from 615 to 925 movements per second, median from 78 to 51 ms,
from 12 to 6 round trips (technical manual, section 15.2). Picking allocation
makes 22.8 round trips per line, almost all of them resolving multi-level
settings; the recommendation is to resolve them once per item in TypeScript.

---

## 10. Files this branch touched

- New: `apps/server/src/core/version.ts`, `apps/server/test/cumplimiento.test.ts`,
  `docs/cumplimiento.md`, `docs/diagramas.md` and `docs/procesos/README.md`.
- Changed (a few lines): `apps/server/src/core/location-rules.ts` and
  `apps/server/src/core/storage-groups.ts` (group fast path),
  `apps/server/src/http/app.ts` (`/api/version` route),
  `apps/server/src/index.ts` (daily check if there's an `UPDATE_CHECK_URL`),
  `apps/server/src/core/registry.ts` (`EXTENSION_API_VERSION`),
  `apps/server/src/local/index.ts` (example), `apps/web/src/pages/Admin.tsx`
  (notice in Security), `docs/manual-tecnico.md` (local layer example),
  `docs/seguridad.md` (link and point 8 of the guide), `CLAUDE.md` (prompts),
  `.env.example` (`UPDATE_CHECK_URL`).
- No new migrations. `docs/openapi.json` and `docs/MAPA.md` weren't regenerated
  (no command or query changed: `/api/version` is an HTTP route).
