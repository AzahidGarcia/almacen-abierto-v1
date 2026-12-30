<!-- fuente: docs/manuales/ambientes.md 90e0ee4ee2a4 -->
# Environments: production, test, development and historical archive

[Español](../../manuales/ambientes.md) · **English** · [简体中文](../../zh-CN/manuales/ambientes.md) · [日本語](../../ja/manuales/ambientes.md) · [Português](../../pt-BR/manuales/ambientes.md) · [Deutsch](../../de/manuales/ambientes.md)

## At a glance

- **What it is:** environments (production, test, development and historical archive): how to tell which one you're in and how to move the configuration from one to another with a package that's exported, compared and applied.
- **Go straight to:** [3. The typical flow](#3-the-typical-flow) · [4. What travels in the package](#4-what-travels-in-the-package-and-what-doesnt) · [5. Reading the comparison report](#5-how-to-read-the-comparison-report) · [9. Commands](#9-commands) · [14. Copying production to test](#14-copying-production-to-test-anonymized) · [17. What's missing](#17-whats-missing-or-simulated-honestly)

Almost every company has more than one copy of the system. One is where the real work
happens, and the others are for testing, coding or looking up old records. This
manual explains what each one is and how to move the configuration from one to another without
breaking anything.

- **Part 1, for everyone** (no systems knowledge needed): what each
  environment is, how to tell which one you're in, the typical flow and the dos and don'ts.
- **Part 2, for technical staff**: variables, commands, file format,
  conflicts and how to resolve them, anonymized copy, historical archive and CI/CD.

---

# Part 1 · For everyone

## 1. What's an environment?

Think of a restaurant. The **service kitchen** is where the dishes that
customers pay for come out: nobody experiments there. Before putting a new dish on the
menu, the chef tries it in a **test kitchen** with the same
ingredients. And last year's order tickets are kept in a **file cabinet**
in case anyone asks.

almacen-abierto works the same way. Each environment is a complete installation (its
own server and its own database) with a different purpose:

| Environment | Color on the bar | What it's for | Who signs in | Data | Does anything go out? |
|---|---|---|---|---|---|
| **Production** | Green | Operating: receiving, picking, shipping for real | All staff | The real data | Yes: orders to the ERP, labels to the printers, orders to the devices |
| **Test** | Amber | Trying out a change (a rule, a new location, a setting) before taking it to production; training | Supervisors, administrators, trainers | Copy of production **without personal data** | No (blocked), unless someone technical deliberately enables it |
| **Development** | Purple | Coding and experimenting | Developers | Made-up or demo data | No (blocked) |
| **Historical archive** | Gray | Looking up old operations (audits, claims, previous years) | Whoever needs to look something up | A snapshot as of a date | No, and also **nothing can be entered** |

You can have more (for example, one for training): any name that isn't
one of the four is treated as **test**, which is the safest.

## 2. How do I know which one I'm in?

At the top right of the app there's a colored label with the environment's
name: **PRODUCTION** in green, **TEST** in amber, **DEVELOPMENT** in
purple or **HISTORICAL ARCHIVE** in gray. Outside production, a thin
stripe of the same color also appears along the top edge of the screen.

If you don't see any label, the server isn't saying which environment it's in: tell
whoever installed it (the `APP_ENV` variable is missing; see part 2).

> Golden rule: **before entering anything important, check the color.** If you're about to
> receive a real truck and the bar is amber, you're in test.

## 3. The typical flow

```mermaid
flowchart LR
    D["Development<br/>(coding and quick testing)"] -->|"configuration package"| P["Test<br/>(supervisors review with data close to the real thing)"]
    P -->|"configuration package<br/>compare → review → apply"| R["Production<br/>(real operations)"]
    R -->|"daily backup, anonymized"| P
    R -->|"backup as of a date, read-only"| A["Historical archive"]
```

In words:

1. Someone prepares a **configuration** change (for example, new
   locations, a "no chemicals above food" rule or a new role) in
   development or directly in test.
2. It's **tested** in test: test orders are received and picked to check
   that the rule does what was expected.
3. From test, a file with the configuration (the
   "package") is **downloaded**.
4. In production, that file is **compared**: the system says what's new,
   what changes (with before and after) and what conflicts. Nothing is saved yet.
5. A person reviews the report and, if they agree, someone technical
   **applies** it. Everything goes in at once or nothing does, and it's recorded in the audit log.
6. Every so often, test is **refreshed** with a copy of production without
   personal data, so that test looks like reality.
7. When a year closes (or whenever needed), a copy of production goes to the
   **historical archive** to be looked up separately.

### 3.1 How a change goes from test to production

```mermaid
flowchart TD
    A["In test: Administration → Environments → Download file"] --> B["In production: Administration → Environments → choose the file"]
    B --> C{"Does the report have conflicts?"}
    C -- "Yes" --> D["Read the reason for each one.<br/>Fix it in test or by hand in production"]
    D --> A
    C -- "No, or they're parts we don't want to take" --> E{"Are the changes the expected ones?"}
    E -- "No" --> F["Don't apply. Check what changed in test"]
    E -- "Yes" --> G["Someone technical runs: pnpm entorno:aplicar archivo.json"]
    G --> H["Everything in a single transaction, with permissions, audit and approvals"]
    H --> I{"Did anything require approval?"}
    I -- "Yes" --> J["Someone else approves it in Approvals"]
    I -- "No" --> K["Done. Comparing again gives 'nothing to apply'"]
    J --> K
```

## 4. What travels in the package and what doesn't?

**It travels** (configuration and master data):

- Multi-level settings (organization, warehouse, zone, location, class, family, item, owner).
- Roles and their permissions.
- Rules: item families, storage groups and their assignments,
  compatibility matrix (wet versus dry, chemicals versus food),
  custom rules (with their status: draft, in testing, active…).
- Warehouses, zones, location types and locations.
- Items with their units (each, case, pallet, TI×HI), barcodes and physical handling.
- Inventory owners.
- Wave templates.
- External devices (printers, scanners, scales…) **without their token**.
- Saved views per role.
- Custom fields (the definition, not the values).

**It doesn't travel** (it belongs to each environment):

- Inventory, movements, orders, receipts, counts, loads: **operations**
  are never copied with the package.
- Users, passwords, second factor, sessions and API keys.
- Device tokens (each environment issues a new one) and secrets of any kind.
- Personal data: customer and supplier contacts, delivery addresses, drivers.
- Each person's personal views.

Everything goes **by code** ("warehouse WH1", "location A-01-01-01", "item
LECHE-1L"), never by internal number: those numbers change from one environment to
another and codes don't.

## 5. How to read the comparison report

The report starts with a short summary and then the details:

| Word | What it means | What happens when applying? |
|---|---|---|
| **New** | It's in the file and not in this environment | It's created |
| **Changes** | It's in both, with different data. Before → after is shown | It's updated |
| **Same** | It's in both, identical | It isn't touched |
| **Only in destination** | It's in this environment and not in the file | **It isn't deleted.** It's only flagged (or archived if someone technical explicitly asks for it) |
| **Conflict** | That part can't be applied safely. The reason is given | That part **isn't applied**; the rest is |

Example report:

```text
## In short
- 12 new things that will be created.
- 3 things that already exist and change.
- 420 things that are the same (left untouched).
- 1 thing that exists only in the destination (not deleted; only flagged).
- 2 with conflicts: those parts are NOT applied. Read the reason for each one below.

## Conflicts (not applied)
- Locations · WH1/A-01-01-01: The location has 24 units in this environment: maxWeightKg isn't changed. Empty it or change it by hand.
- Items and their units · DEMO/LECHE-1L: Unit CAJA changes from 12 to 6 pieces and in this environment it already has 24 units: that change is rejected. Create another unit (for example CAJA2).

## Changes (before → after)
- Warehouses · WH1
  - name: Old name → Almacén WH1
```

## 6. Dos and don'ts

**Do:**

- Check the bar's color before entering anything.
- Try every rule or location change in test before taking it to production.
- Always compare before applying, and read the conflicts.
- Keep the configuration files with their date (or in git, see part 2): they're the history of what was taken over and when.
- Refresh test with an anonymized copy of production every so often.

**Don't:**

- Don't enter real operations in test or tests in production.
- Don't move people's data (customers, drivers, users) to test outside the anonymized copy.
- Don't enable test's outputs (messages to the ERP, plant printers) "to see what happens": a test order can reach the real ERP.
- Don't use the historical archive to enter data (it won't let you) or to operate.
- Don't apply a package if the report has changes nobody expected.

## 7. Environments screen (Administration → Environments)

Anyone with permission sees, in the **Administration** menu, the
**Environments** entry (next to Settings). There:

1. **You're in**: this server's environment and whether messages and prints go out.
2. **Download this environment's configuration**: downloads the file (package).
3. **See what would change here**: you choose a file downloaded from another environment and
   the summary appears (new, changed, same, only here, in conflict),
   the list of conflicts with their reason, the changes with before and after, and
   what's new. It's compared **and dry-run** without saving anything.

Applying deliberately isn't done from the web: it's a big change that someone
technical runs with a command (part 2), so that it happens in a single
transaction and its report is saved.

---

# Part 2 · For technical staff

## 8. Environment marker: `APP_ENV`

Each server declares its environment with an environment variable:

| Variable | Values | Effect |
|---|---|---|
| `APP_ENV` | `produccion`, `pruebas`, `desarrollo`, `archivo` (also accepts `prod`, `test`, `qa`, `staging`, `dev`, `archive`…; any other value = `pruebas`) | Label and color on the bar (`GET /api/environment`, public); outputs blocked outside production; in `archivo` the bus rejects all data entry |
| `PERMITIR_SALIDAS` | comma-separated list: `webhooks`, `impresoras`, or `todas` | Outside production, deliberately enables those outputs |

What's blocked outside production (code in `apps/server/src/core/ambiente.ts`):

- **Webhooks** (`webhook.deliver`, `modules/integrations.ts`): nothing is
  sent; the delivery is recorded as failed with the reason, with no retries.
- **Direct printing** over TCP to registered printers (`label.print`,
  `lpn.print`): the command answers with a clear conflict. Printing through the
  device gateway isn't blocked here: in an anonymized copy the devices
  are deactivated and get a new token, so the plant's gateway can't
  connect.
- In **archivo**, the bus also rejects every command except personal ones
  (`me.*`, your own views), so people can sign in and look things up.

Without `APP_ENV` the server behaves as before (no label and no blocking)
so as not to break existing installations, and `/api/doctor` (Security screen)
warns that it's missing. **Define it on every server.**

## 9. Commands

They all work against the `DATABASE_URL` database (the environment they run in):
you **export at the source** and **compare/apply at the destination**.

```bash
# At the SOURCE (for example test): generates the package
pnpm entorno:exportar -- --org MIEMPRESA --salida config/paquete.json
pnpm entorno:exportar -- --secciones ubicaciones,articulos --salida solo-maestros.json

# At the DESTINATION (for example production): compares and dry-runs, without saving anything
pnpm entorno:comparar config/paquete.json -- --reporte comparacion.md --json comparacion.json

# At the DESTINATION: compares, dry-runs, asks and applies in a single transaction
pnpm entorno:aplicar config/paquete.json -- --usuario admin --reporte aplicado.md
```

In the Docker image (without `tsx`): `docker compose exec app node dist/cli/entorno.js comparar /ruta/paquete.json`.

Options:

| Option | What for |
|---|---|
| `--org CODIGO` | Organization. If the database has only one, it isn't needed |
| `--usuario NOMBRE` | Who applies it (default `admin`). Their permissions and scope apply, and each change is recorded in the audit log under their name |
| `--secciones a,b` | Only those sections when exporting |
| `--salida`, `--reporte`, `--json` | Output files (paths relative to where you type the command) |
| `--archivar-sobrantes` | Archives whatever exists only in the destination (by default it's only flagged). It never deletes |
| `--si` | Applies without asking (CI) |
| `--falla-si-conflictos` | Exit code 2 if there are conflicts (CI) |

Also through the API (permissions `environment.export` and `environment.compare`; the
admin role has them; they show up in the Roles catalog):

- `GET /api/environment/export` downloads the package (it goes through the query
  `view.environment_export`, which respects the downloader's owner scope).
- `POST /api/environment/compare` with `{ "paquete": {...}, "archivarSobrantes": false }`
  compares **and dry-runs**. It returns `{ informe, texto }`.
- The query `view.environment_compare` compares without a dry run (read-only).

## 10. How it works inside

Code: `apps/server/src/entorno/secciones.ts` (what each section reads and which commands
it applies) and `apps/server/src/entorno/paquete.ts` (export,
compare, dry-run, apply, report).

1. **Plan.** In a read-only transaction on the destination, each
   section the package brings is read and matched by key (code). Each record
   comes out `nuevo`, `cambiado` (list of fields with before and after), `igual` or
   `solo_destino`. Each section decides which bus commands it applies and which
   parts it blocks (with a reason).
2. **Dry run.** All commands are run with `dryRun` in a
   transaction that's rolled back at the end, each record in its own savepoint.
   Whatever fails (permissions, scope, business validations, custom rules,
   references that don't exist) is noted as a conflict and removed from the plan;
   this repeats until everything passes (anything that depended on what failed drops out too).
3. **Apply.** What passed the dry run is executed with `bus.executeInTx` inside
   **a single transaction**: each command validates its input, permission and
   scope, leaves its `command_log` and its audit entry, emits its events and, if it
   asks for one, creates its approval request. If any command fails, everything
   is rolled back and the report says why.
4. **Idempotency.** Applying the same file twice changes nothing the
   second time: the comparison comes out all "same" and there are no commands to run
   (`ambientes.test.ts` tests this). Fixed idempotency keys are deliberately
   not used: if someone changed the destination by hand, it's compared again against
   what's there today.

Order: roles, owners, classes, families, location types, warehouses, zones,
locations, items, groups, group assignments, compatibility, custom
fields, settings, custom rules, wave templates, devices and views
per role. Whatever gets archived goes last and in reverse order.

## 11. File format

JSON with sorted keys (it's always written the same way: it can be versioned in git
and you can see the diff). Trimmed example:

```json
{
  "formato": "almacen-abierto/paquete-configuracion",
  "version": 1,
  "generado": "2026-12-23T20:00:00.000Z",
  "origen": { "ambiente": "pruebas", "organizacion": "MIEMPRESA" },
  "huella": "5b1c…",
  "secciones": {
    "almacenes": [{ "address": {}, "code": "WH1", "name": "Almacén WH1", "timezone": "America/Mexico_City" }],
    "ubicaciones": [{ "warehouseCode": "WH1", "code": "A-01-01-01", "zoneCode": "STO", "role": "storage", "maxWeightKg": 900, "pickSequence": 5, "...": "..." }],
    "articulos": [{ "ownerCode": "MIEMPRESA", "sku": "LECHE-1L", "baseUom": "PZA",
                    "uoms": [{ "uom": "CAJA", "factor": 12, "level": "case", "...": "..." }],
                    "barcodes": [{ "barcode": "7501055300013", "uom": "PZA" }], "...": "..." }],
    "ajustes": [{ "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "WH1", "warehouseCode": null, "value": "FEFO" }]
  }
}
```

`huella` is the sha256 of `secciones`: two files with the same fingerprint carry
exactly the same thing. A server rejects packages from a newer version
than its own and sections it doesn't know.

| Section | Key | Commands it uses |
|---|---|---|
| `roles` | code | `role.upsert` · archive: `role.archive` |
| `duenos` | code | `owner.create` · archive: `owner.archive` (requires approval) |
| `clases` | code | `item_class.create` |
| `familias` | code | `item_family.create`, `item_family.update` · archive: `item_family.archive` |
| `tipos_ubicacion` | code | `location_type.create` |
| `almacenes` | code | `warehouse.create`, `warehouse.update` · archive: `warehouse.archive` (requires approval) |
| `zonas` | warehouse/code | `zone.create` |
| `ubicaciones` | warehouse/code | `location.create`, `location.update` · archive: `location.archive` |
| `articulos` | owner/SKU | `item.create`, `item.update`, `item.uom_set`, `item.barcode_add`, `item.family_assign`, `item.handling_set` · archive: `item.archive` |
| `grupos_almacenaje` | code | `storage_group.create`, `storage_group.update` · archive: `storage_group.archive` |
| `grupos_asignaciones` | group/type/owner/code | `storage_group.assign` · archive: `storage_group.unassign` |
| `compatibilidad` | group pair/warehouse/zone | `storage_group.rule_set` · archive: `storage_group.rule_clear` |
| `campos_personalizados` | entity/code | `custom_field.define` · archive: `custom_field.archive` |
| `ajustes` | key@level:warehouse/code | `setting.set` · archive: `setting.clear` (goes back to inheriting) |
| `reglas_propias` | code | `rule.create`, `rule.update`, `rule.set_status` (turning on can require approval) |
| `plantillas_ola` | warehouse/code | `wave.template_set` |
| `equipos` | code | `device.register` (new token at the destination), `device.update` · archive: `device.archive` |
| `vistas_por_rol` | role/table/name | `view_pref.save` · archive: `view_pref.archive` |
| `disenos` | type/warehouse/key (only what's published: scanner flows, macros and command texts) | `flow.save_draft` + `flow.publish`, `macro.save_draft` + `macro.publish`, `command_text.publish` (validated against the destination's commands and rules; the warnings were already accepted at the source) · archive: `flow.rollback`, `macro.rollback`, `command_text.rollback` |

## 12. Data differences between environments

Environments are never identical. What you need to know:

- **IDs don't work across environments**; that's why everything goes by code. If a
  code is renamed (for example a renamed location), to the
  package it's a new location and the old one stays as "only in destination".
- **The default owner is named after the organization.** Use the same organization
  code in every environment (`pnpm org:create -- --org
  MIEMPRESA`); otherwise the default owner's items come out as new
  items of another owner.
- **The destination has operations and the source may not.** That's why dangerous
  changes involving inventory are blocked (section 13).
- **The destination may have extras.** Extra packaging levels or barcodes on an
  item don't count as a change (there's no command to remove them and they don't
  get in the way). Whole extra records come out as "only in destination".
- **Some commands only add or change, they don't remove.** An empty value in the
  package for a field that has a value at the destination (for example a group's
  description) doesn't count as a change in the sections marked that way
  (roles, families, warehouses, groups).
- **Different users.** Role views travel; personal ones don't. The
  operator assigned to a device doesn't travel.

## 13. Conflicts and how to resolve them

| Conflict | Why it's blocked | How to resolve it |
|---|---|---|
| "The location … has N units: … isn't changed" | Changing capacity, role, temperature or mixing with goods inside can leave them where they no longer fit or shouldn't be. Picking and putaway sequences are changed | Empty the location (move) and apply again, or change it by hand at the destination if you're sure |
| "… changes base unit … and already has movements" | Saved quantities would mean something else (24 pieces would become 24 liters) | Create a new item with another SKU and archive the old one once it's empty |
| "Unit CAJA … changes from 12 to 6 pieces and already has …" | What was counted in cases would change quantity | Create another unit (CAJA2) in test and export again |
| "Duplicate code: … already belongs to item …" | A barcode can only belong to one item | Remove the code from the other item at the destination, or fix the package |
| "Duplicate code in the file" | The same code appears twice in the package (file edited by hand) | Keep one |
| "There's no command to change …" (owner, zone, class or location type name; a location's zone or type; lot/serial/expiration control) | The system doesn't have that change as a command: it would bypass the rules | Do it by hand at the destination if it really must change, or create a new one |
| "Family … changes level" / "Rule … changes hook point" / "Device … changes warehouse, type or protocol" | They're identity changes | Create a new one with another code |
| "It fails on dry run: …" | A bus command rejected it: permission, scope, validation, custom rule, something that doesn't exist at the destination | Read the message: it's the same one you'd see on screen |
| "There's no command to archive …" | With `--archivar-sobrantes`, that section has no archiving (zones, classes, location types) | It stays; archive it by hand if needed |

Whatever requires someone else's approval (archiving an owner or a warehouse,
turning on a blocking rule) becomes a request in **Approvals** and the
report lists it under "Require approval".

## 14. Copying production to test (anonymized)

```bash
PGPASSWORD=... PRUEBAS_ADMIN_PASSWORD='una-contraseña-larga-de-pruebas' \
scripts/copiar-produccion-a-pruebas.sh backups/almacen-20261223-0300.dump almacen_pruebas_20261223 admin
```

1. It restores the daily backup (`pg_dump -Fc`, the one from `docs/OPERACION.md`) into
   a **new** database with `scripts/restaurar-respaldo.sh` (it never writes over
   an existing database; it never touches production). If the backup is the one encrypted
   with age by `respaldo-externo.sh`, decrypt it first.
2. It runs `pnpm entorno:anonimizar -- --es-una-copia --conservar-usuario admin`
   with the database owner (`MIGRATION_DATABASE_URL`). It refuses if
   `APP_ENV` is `produccion` or isn't defined. It does this:
   - **People:** users become `usuario-N` / "Usuario N" (except the one
     kept); production passwords, second factor, sessions and API keys
     become invalid. The kept user signs in with
     `PRUEBAS_ADMIN_PASSWORD` and has to turn on their second factor again.
   - **Personal data:** partner contacts emptied; only city, state,
     postal code and country remain from delivery addresses; drivers,
     license plates, witnesses and IPs anonymized.
   - **Outputs:** webhooks off, external systems archived, devices
     deactivated and with a new token (the plant's gateway no longer connects),
     printers pointed at an address that doesn't exist, pending deliveries
     canceled.
   - **History:** inside the audit log, the command log, received messages,
     events, approvals, imports and jobs, the value of personal keys is replaced
     (`shipTo`, `contact`, `username`,
     `displayName`, `email`, `phone`, `address`, `driverName`, `plates`…). The
     body of received messages is replaced entirely.
3. Start the test server with `APP_ENV=pruebas` pointing to the new
   database.

What you need to know:

- **The copy's audit chain no longer verifies** (the history was
  changed). That's expected; production's stays intact.
- Item, customer (company name) and warehouse names stay:
  they're business data, not personal data. If in your case a customer is an
  individual, their name does stay: add the key to the
  `LLAVES_PERSONALES` array or clear `wms.partner.name` in your own script.
- Custom fields with personal data (if you defined any) aren't
  cleared automatically: check them.

## 15. Historical archive

almacen-abierto **never deletes**: production keeps everything. The historical
archive is a snapshot to look up separately (for example when closing the
year), without loading production or risking changes.

```bash
# From a daily backup:
scripts/crear-archivo-historico.sh backups/almacen-20261231-0300.dump almacen_archivo_2026

# From an exact point in time (PITR, see docs/OPERACION.md):
scripts/restaurar-a-un-instante.sh base.tar wal/ '2026-12-31 23:59:00-06' /srv/archivo-2026
scripts/crear-archivo-historico.sh --solo-preparar almacen   # on that restored database

# Frozen (read-only for everyone; queried through SQL or BI, the web doesn't open sessions):
CONGELAR=1 scripts/crear-archivo-historico.sh backups/....dump almacen_archivo_2026
```

The script creates the role `wms_archivo` (only `SELECT`) for reports or a
BI tool. To look it up on the web, start a server with
`APP_ENV=archivo MIGRATE_ON_START=false WORKER=false`: the bar shows gray and
the bus rejects every data entry command.

```mermaid
flowchart LR
    P["Production<br/>(never deletes)"] -->|"daily backup or PITR to a date"| R["New restored database"]
    R -->|"crear-archivo-historico.sh"| A["Historical archive<br/>APP_ENV=archivo<br/>read-only role wms_archivo"]
    A --> W["Web: look-up only"]
    A --> B["SQL / BI with wms_archivo"]
```

## 16. Suggested CI/CD

Configuration can be treated as code: the package lives in git and every
change goes through review.

```mermaid
flowchart LR
    T["Test"] -->|"entorno:exportar (daily or by hand)"| G["PR in the configuration repo<br/>(readable JSON diff)"]
    G -->|"CI: entorno:comparar --falla-si-conflictos against production"| C["Report on the PR"]
    C -->|"a person's approval (GitHub environment with reviewers)"| A["entorno:aplicar --si in production"]
    A --> K["Save the report as an artifact"]
```

Example GitHub Actions job (in a **private** configuration repository;
credentials go in *secrets*, never in the repo):

```yaml
name: Configuración a producción
on:
  pull_request: { paths: ['config/paquete.json'] }
  push: { branches: [main], paths: ['config/paquete.json'] }
jobs:
  comparar:
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: docker run --rm -v "$PWD/config:/config" -e DATABASE_URL="${{ secrets.PROD_DATABASE_URL }}" -e APP_ENV=produccion
               ghcr.io/TU_ORG/almacen-abierto:VERSION node dist/cli/entorno.js comparar /config/paquete.json
               --usuario despliegue --reporte /config/comparacion.md --falla-si-conflictos
      - uses: actions/upload-artifact@v4
        with: { name: comparacion, path: config/comparacion.md }
  aplicar:
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    environment: produccion   # asks a reviewer for approval before running
    steps:
      - uses: actions/checkout@v4
      - run: docker run --rm -v "$PWD/config:/config" -e DATABASE_URL="${{ secrets.PROD_DATABASE_URL }}" -e APP_ENV=produccion
               ghcr.io/TU_ORG/almacen-abierto:VERSION node dist/cli/entorno.js aplicar /config/paquete.json
               --usuario despliegue --si --reporte /config/aplicado.md
```

Recommendations:

- A dedicated user for deployments (`despliegue`) with a role that has only
  the configuration permissions: that way the audit log says it was the deployment and
  not a person.
- Compare with the app's user (`wms_app`): the dry run writes inside
  a transaction that's rolled back, so it needs the same privileges as
  the app. Don't give it database owner privileges.
- If production can't be reached from CI, run the same commands from
  the production server with the file downloaded from the PR.
- The server version must be the same (or newer) at the destination as at
  the source; a package from a newer version is rejected.

## 17. What's missing or simulated (honestly)

- Not traveling yet: hazard class incompatibilities, the
  box and pallet catalog, pallet rules, labor standards, saved reports,
  RF screen variants, fixed slots and replenishment rules, racks and
  aisles with geometry, compartments, custom field values,
  suppliers/customers/carriers and integration mappings (the latter
  are deliberately different per environment). They're added as new sections
  in `entorno/secciones.ts`.
- A code rename shows up as "new + only in destination"; there's no
  rename detection.
- Each record is a command: 20,000 new locations take minutes (they're
  dry-run and applied). For large initial loads, file-based migration
  is still better (`docs/migracion.md`).
- The Environments screen has no Playwright test of its own; the server
  (export, compare, apply, conflicts, idempotency, anonymization,
  marker and output blocking, archive) is tested in
  `apps/server/test/ambientes.test.ts`.
- The copy and archive scripts (`scripts/*.sh`) don't run in CI; they use
  `restaurar-respaldo.sh`, which does have its backup job in CI.
