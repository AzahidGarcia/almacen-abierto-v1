<!-- fuente: docs/manuales/buenas-practicas.md f0c74d0c4e71 -->
# Best practices for making changes without breaking operations

[Español](../../manuales/buenas-practicas.md) · **English** · [简体中文](../../zh-CN/manuales/buenas-practicas.md) · [日本語](../../ja/manuales/buenas-practicas.md) · [Português](../../pt-BR/manuales/buenas-practicas.md) · [Deutsch](../../de/manuales/buenas-practicas.md)

## At a glance

- **What it is:** how to make a change (setting, rule, flow, command) without breaking operations: the development → test → production path, dry runs, versions and rollback, who approves, change windows and how to name commands, settings and codes.
- **Go straight to:** [1. The golden rule](#1-the-golden-rule) · [2. The path of a change](#2-the-path-of-a-change-development--test--production) · [5. Versions and rollback](#5-versions-and-rollback) · [9. Summary](#9-summary) · [15. Checklist](#15-checklist-before-shipping-a-change)

almacen-abierto is built to adapt: per-warehouse settings, custom
rules, RF screens with variants, custom fields, your own commands
in the local layer. All of that is power, and power misused stops a warehouse in
the middle of the morning. This manual explains how to make a change so that, if it goes wrong,
it shows up in test and not on the floor, and how to name things so that a
year from now someone else understands what each one did.

- **Part 1, for everyone:** the path of a change, dry runs, rollback,
  who approves, when to change and how to let the floor know.
- **Part 2, naming conventions:** the ones the code actually follows
  (commands, queries, settings, events, rules, flows, location and
  item codes, custom fields).
- **Part 3, what not to do** and the **checklist** before shipping a
  change.

Related: [environments](ambientes.md) (how to move the configuration from one
environment to another), [appearance and themes](temas.md), the
[administration manual](administracion/estandar.md) and the
[technical manual recipes](tecnico/estandar.md#17-recipes-how-to-add-things).

---

# Part 1 · For everyone

## 1. The golden rule

> **Nothing is changed for the first time in production.** Every change is tested in
> another environment, dry-run against data close to the real thing, has a
> known way back, and is reviewed by someone other than whoever made it.

A change that looks small (a tolerance setting, a hidden step on the
scanner) gets multiplied by every operator and every scan of the day. That's why the
system already comes with safeguards: every configuration change is an audited command,
with history and rollback; custom rules are simulated before they're turned on;
screen variants are validated before they're saved. This manual explains how to
use them in order.

## 2. The path of a change: development → test → production

The order is the one in the [environments manual](ambientes.md#3-the-typical-flow):
**development** (where the change is coded or put together with demo data),
**test** (where supervisors review it with an anonymized copy of
production) and **production** (real operations). A pure
configuration change (a setting, a rule, a screen variant) can start
directly in test; a code change always starts in development.

```mermaid
flowchart LR
    I(["Idea or problem<br/>on the floor"]) --> D["Development<br/>the change is put together"]
    D --> E["Dry run (dryRun)<br/>and automated tests"]
    E --> P["Test<br/>supervisors use it with<br/>data close to the real thing"]
    P --> R{"Did someone else<br/>approve it?"}
    R -- "no" --> D
    R -- "yes" --> V["Change window<br/>and notice to the floor"]
    V --> X["Production<br/>compare → apply"]
    X --> O{"First shift<br/>without problems?"}
    O -- "yes" --> F(["Close the change"])
    O -- "no" --> B["Roll back<br/>(section 5)"]
    B --> D
```

In words:

1. **Write down what you want to achieve and how you'll know it worked.** "Nobody
   puts chemicals away above food; you can tell because the scanner
   blocks it with a clear message."
2. **Put it together in development or in test**, never in production.
3. **Dry-run and test it** (section 4).
4. **Ask someone else for a review** (section 6).
5. **Take it to production** in the agreed window (section 7) with the configuration
   package: compare, review the report, apply
   ([environments, 3.1](ambientes.md#31-how-a-change-goes-from-test-to-production)).
6. **Tell the floor** beforehand and be there for the first shift (section 8).
7. **If something fails, roll back** first and investigate later (section 5).

## 3. Small changes, one at a time

- **One change, one purpose.** Don't mix "raise the over-receipt
  tolerance" with "hide the lot step": if something goes wrong you won't know
  which one it was.
- **From the smallest level to the largest.** Configuration is multi-level
  (organization, warehouse, zone, location type, location; class, family,
  item). Try the change in one warehouse or zone before setting it for
  the whole organization.
- **New custom rule: start with "only warn".** A rule that warns
  (`warn`) doesn't stop anyone; once its log shows it warns about what it
  should and nothing else, switch it to block (`block`).
- **Few things per package.** A configuration package with three changes is
  reviewed in minutes; nobody truly reviews one with three hundred.

## 4. Always with a dry run and a test

**Dry run (`dryRun`).** Any command can be run "dry": it does everything
(validates, applies rules, moves inventory inside the transaction) and at the end
it rolls it back. What you see is exactly what would happen, without leaving anything written
([technical manual, 4.3](tecnico/estandar.md#43-dry-run-dryrun)). Use it like this:

| What you're changing | How to dry-run it |
|---|---|
| A setting | Dry-run the commands that use it (for example a receipt with over-receipt) in test |
| A custom rule | **Simulate** on the Custom rules screen (`rule.simulate`) against a built case or against the latest movements ([administration, 9.4](administracion/estandar.md#94-simulate)) |
| An RF screen variant | **Validate** before **Save** ([administration, 12.2](administracion/estandar.md#122-rf-screens-without-breaking-the-flow)) and walk through the flow in test with a scanner or a phone |
| A configuration package | `pnpm entorno:comparar`: dry-runs each change against the destination, and whatever would fail comes out as a conflict ([environments, 9](ambientes.md#9-commands)) |
| A bulk load | The import validates row by row in a dry run before applying ([migration](../migracion.md)) |
| Code (command, extension, rule in code) | Server automated tests and CI green ([technical manual, 14](tecnico/estandar.md#14-tests)) |
| Appearance (theme) | `pnpm tema:validar` and review in test ([themes](temas.md)) |

**Test with real cases, including the exceptions.** The happy path
isn't enough: test the shortage, the full location, the wrong lot, the
partial quantity, the user without permission. If the change touches the scanner, do it
with the warehouse's real scanner, not just on the computer.

## 5. Versions and rollback

Before changing something, be clear on how to go back. The system already keeps the
history of almost everything; this is how each thing is rolled back:

| What you changed | How to roll it back | Where it's explained |
|---|---|---|
| A setting | `setting.revert` with the change number (the previous value comes back or it goes back to inheriting) | [administration, 7.4](administracion/estandar.md#74-history-and-going-back-to-a-previous-value) |
| A custom rule | Pause it (`rule.set_status`) or revert it to its previous version (`rule.revert`) | [administration, 9.6](administracion/estandar.md#96-turn-on-change-go-back-pause) |
| An RF screen variant | It's the `ui.rf_variants` setting: it's rolled back with `setting.revert` like any setting | [administration, 12.2](administracion/estandar.md#122-rf-screens-without-breaking-the-flow) |
| A bulk load | `import.revert` of the batch | [migration](../migracion.md) |
| A movement entered wrong | `movement.correct` (a correction linked to the original; it doesn't count as shrinkage) | [technical manual, 6.4](tecnico/estandar.md#64-immutable-movements-and-balance) |
| A configuration package | Apply the previous package (keep them dated or in git) | [environments, 16](ambientes.md#16-suggested-cicd) |
| A saved table view | Archive it (`view_pref.archive`) | [technical manual, 13.2.1](tecnico/estandar.md#1321-custom-table-views) |
| Code or system version | Go back to the previous image or commit and restart; migrations are never edited, so an old version doesn't "un-migrate": that's why every migration must be backward compatible | [technical manual, 17.5](tecnico/estandar.md#175-a-migration) and [OPERACION.md, 4](../OPERACION.md#4-upgrade) |

If your version comes with the **flow designer**, each published flow has its own
versions (`view.flow_versions`) and is rolled back with `flow.rollback`; before
publishing, `flow.validate` tells you whether the change conflicts or leaves the flow incomplete.

```mermaid
flowchart TD
    A(["Something went wrong<br/>after a change"]) --> B["1. Stop the damage:<br/>pause the rule or revert the setting"]
    B --> C["2. Tell the floor and whoever approved it"]
    C --> D["3. Check the audit log and the rule log<br/>(what happened, since when, to whom)"]
    D --> E{"Were there<br/>wrong movements?"}
    E -- "yes" --> F["Correct with movement.correct<br/>(never delete)"]
    E -- "no" --> G["4. Reproduce it in test"]
    F --> G
    G --> H(["5. Fix it and start<br/>the path again"])
```

Roll back first and investigate afterwards. A stopped warehouse costs more than
an hour without the new change.

## 6. Who approves

Whoever makes a change shouldn't be the one who approves it. The system already requires it in
sensitive areas (nobody approves what they requested; turning on rules can require
approval with `rules.activation_requires_approval`), and it's worth making it a
habit everywhere else:

| Type of change | Who proposes it | Who approves it | Who applies it in production |
|---|---|---|---|
| Setting for a warehouse or a zone | Warehouse supervisor | Warehouse manager | Administration |
| Organization-wide setting | Administration | Operations manager | Administration |
| New or blocking custom rule | Supervisor or administration | Operations manager (and quality if it involves lots, expiration dates or controlled substances) | Administration |
| RF screen variant | Supervisor | Warehouse manager, after testing it with operators | Administration |
| Roles, permissions, MFA | Administration | Another person from administration or management | Administration |
| Code, extensions, migrations | The developer | Another developer (change review) and operations for the effect on the floor | Technical staff, with CI green |

The job titles are examples: what matters is that there are always
two people and that who approved it is written down.

## 7. Change windows

- **Change when the warehouse is quiet:** between shifts or in the
  lowest-load hour. Never at peak (shipping cutoff, month-end close, physical
  count, high season).
- **Freeze changes** in high season and during a physical count; only
  urgent fixes go in, with the same review.
- **Leave time to roll back** within the window: if the window is one
  hour, the change must be applied and reviewed within 30 minutes.
- **24/7:** if there's no dead hour, apply per warehouse or per zone, one
  at a time, starting with the lowest-volume one.
- **Backup right before.** For big changes (a new version, a
  migration, a large package), confirm that the latest external backup
  exists and can be read ([OPERACION.md, 2.3](../OPERACION.md#23-verifying-the-off-site-backup-every-month)).

## 8. Communicating with the floor

A change the operator didn't expect feels like a failure even if it's
done right.

- **Before:** a short notice, in the floor's words: what changes, starting when,
  what they'll see differently on the scanner and what to do if something odd happens. "Starting
  Monday, if you scan a chemical to put it away above food, the
  scanner will say no and suggest another location."
- **At the start of the shift:** five minutes with the team, scanner in
  hand.
- **The first shift:** someone who knows the change on the floor, ready for questions.
- **Afterwards:** ask the floor how it went and check the rule's log
  or the day's error messages.
- **A channel to report:** everyone should know who to tell "this won't let me
  work", and that person should be able to roll back the change.

---

# Part 2 · Naming conventions

A good name avoids clashes with whatever a new system version brings,
lets you group permissions and makes the audit log read itself. These are the
conventions the **code already follows** (checked in `core/registry.ts`,
`modules/` and their validations); where the system validates the format, it says so.

## 9. Summary

| What | Form | Examples (from the code, except those marked) | Does the system validate it? |
|---|---|---|---|
| Command | `dominio.accion`, English, lowercase, underscore | `inventory.move`, `receipt.receive_line`, `lpn.build`, `pick.confirm` | Unique name (the registry won't allow duplicates); the format is a convention |
| Local layer or plugin command | `<prefijo>_<dominio>.<accion>` | `acme_camera.excursion_hold` (example) | Convention |
| Query | `view.<cosa>` | `view.items`, `view.load`, `view.setting_history` | Convention |
| Setting | `dominio.nombre` | `inbound.over_receipt_tolerance_pct`, `outbound.allocation_strategy`, `ui.rf_variants` | Unique key; the format is a convention |
| Outbox event | `dominio.hecho` (past participle) | `inventory.moved`, `asn.created`, `approval.requested` | Convention |
| Permission | The command's name; wildcard per domain | `inventory.move`, `inventory.*` | Yes, by name |
| Role | lowercase, numbers, hyphen and underscore | `operator`, `admin` | Yes: `^[a-z0-9_-]+$` |
| Custom rule | Short uppercase code with hyphens | `ALIM-SEC`, `AJ-GRANDE` | Yes: 2 to 60 letters, numbers, period, hyphen or underscore |
| RF flow | `snake_case` in English | `move`, `pick_cluster`, `receive_pallet` | Unique; a variant can only point to a flow that exists |
| Custom field | `snake_case` starting with a letter | `alta_cofepris`, `centro_costos`, `controlado_receta` | Yes: `^[a-z][a-z0-9_]{0,39}$` |
| Saved table view | Name in Spanish; the screen sets the table key | "Por caducar esta semana" (example) | Name of 1 to 60 characters |
| Location | Fixed-width parts separated by hyphens | `A-01-01-01` | Yes: letters, numbers, `. _ / -`, up to 64 |
| Item (SKU) | Family prefix and short name | `REF-BALATA-D`, `REF-FILTRO-AC` | Yes: letters, numbers, `. _ / -`, up to 64; unique per owner |
| Migration | `NNN_nombre.sql` with the next number | `190_equipos.sql`, `200_mover_rapido.sql` | Applied in order |

## 10. Commands

```mermaid
flowchart LR
    A(["I need the system<br/>to do something new"]) --> B{"Is there already a command<br/>that almost does it?"}
    B -- "yes" --> C["Extend it in the local layer:<br/>r.extend('inventory.adjust', …)<br/>(don't copy the command)"]
    B -- "no" --> D["New command:<br/>dominio.accion"]
    D --> E{"Does it go in the core<br/>or is it yours?"}
    E -- "core (contribution)" --> F["Existing domain<br/>inventory, receipt, pick…"]
    E -- "yours" --> G["Your own prefix:<br/>acme_camera.excursion_hold"]
```

- **`dominio` is a singular noun** for the process: `inventory`,
  `receipt`, `putaway`, `pick`, `pack`, `load`, `lpn`, `location`, `item`,
  `rule`, `setting`, `device`. If it's two words, use an underscore:
  `item_family`, `storage_group`, `custom_field`.
- **`accion` is a verb**, sometimes with a complement: `create`, `update`,
  `archive`, `move`, `confirm`, `close`, `reopen`, `cancel`, `release`,
  `receive_line`, `report_full`. The verbs that repeat in the code and
  are worth reusing:
  - `create`, `update`, `archive` (**never** `delete`: the system doesn't delete,
    it archives).
  - `*_set` and `*_clear` to set and remove a configuration
    (`billing.rate_set`, `replenish.rule_set`, `setting.clear`).
  - `open` and `close` (and `reopen`) for things with a life cycle: receipts,
    boxes, loads, LPNs.
  - `confirm` for the floor step that gets finished (`pick.confirm`,
    `putaway.confirm`).
  - `revert` to go back to a version (`setting.revert`, `rule.revert`,
    `import.revert`) and `correct` to correct entries (`movement.correct`).
- **In English and lowercase**, like all the existing ones. The text people
  see (the `description`, error messages, scanner
  titles) is written in Spanish.
- **The domain decides where the permission appears.** The roles screen groups
  permissions by the part before the period (`PROCESS_GROUPS` in
  `modules/admin.ts`): `inventory.*` falls under Inventory, `pick.*` under Outbound.
  A domain that isn't on that list appears as "Other (domain)". If you
  contribute a new domain to the core, add it to the list.
- **Local layer or plugin: with your own prefix.** A command of yours uses
  `<prefijo>_<dominio>` as its domain, where the prefix is short and yours (your
  company's or your plugin's): `acme_camera.excursion_hold`,
  `acme_quality.release_lot`. That way it never clashes with a command the core
  adds later (the registry refuses to start if two commands have the same
  name), and on the roles screen it shows as "Other (acme_camera)", which says
  whose it is. A plugin that's a complete module can use its own
  name as the domain, as `ai.*` does.
- **Don't copy a command to change it:** extend it with `before`, `after` or
  `replace` in `src/local/index.ts`. The core's validations (schema,
  permissions, balances, audit) stay active and the log shows that
  your layer ran ([technical manual, 3.3](tecnico/estandar.md#33-layers-core-plugin-and-local)).
- **Every description in plain language.** `pnpm docs:check` fails if a
  command, query or setting has no description, because its
  reference page comes from it.

## 11. Queries, settings and events

**Queries: `view.<cosa>`.** Plural when it returns a list
(`view.items`, `view.loads`, `view.devices`) and singular when it returns one
(`view.load`, `view.lpn`, `view.asn`). A query never changes data; if
you need to change something, it's a command. Your local queries:
`view.acme_<cosa>`.

**Settings: `dominio.nombre`.** The domain is the process (`inbound`,
`outbound`, `inventory`, `count`, `yard`, `load`, `devices`, `security`,
`ui`), and the name says what it controls. Patterns the code already uses:

| Pattern | What for | Real examples |
|---|---|---|
| Unit suffix | So the number says what it's in | `_pct` (`inbound.over_receipt_tolerance_pct`), `_days`, `_hours`, `_minutes`, `_seconds`, `_kg`, `_cm`, `_units`, `_value` |
| `allow_`, `require_`, `enforce_` | Yes or no | `outbound.allow_substitution`, `load.require_seal`, `location.enforce_storage_groups` |
| `_action` | What to do on an exception | `inbound.over_receipt_action`, `outbound.shortage_action` |
| `_strategy`, `_rule`, `_policy` | How to choose | `outbound.allocation_strategy`, `load.capacity_rule`, `inbound.appointment_policy` |

Choose carefully which levels it can be set at (`scopes`): once
people set it at a level, removing that level later means moving their values. Your
local settings: `acme_<dominio>.nombre`.

**Outbox events: `dominio.hecho`**, with the verb as a past participle
(`inventory.moved`, `asn.created`, `count.triggered`). An event reports something
that already happened; outside systems (webhooks) depend on its name and its
fields, so they **aren't renamed**: if the meaning changes, a new one is created and
announced ([events](../../referencia/eventos.md)).

## 12. Custom rules, flows, variants and fields

- **Custom rules:** a short uppercase code that says the process and the
  intent (`ALIM-SEC` and `AJ-GRANDE` come from the tests; `REC-TEMP-FRIO`
  would be one for receiving refrigerated goods); the long name and the
  description in Spanish say why. The code isn't reused for another
  rule: if the intent changes, it's another rule.
- **RF flows:** `id` in `snake_case` and in English, like the existing ones
  (`move`, `pick_cluster`, `receive_pallet`); the title the operator sees,
  in Spanish. To adapt a flow for your warehouse, don't create another one: make a
  **variant** (`ui.rf_variants`) that points to the flow's `id`; the system
  rejects one that hides a required piece of data without a value or invents a field.
  Put what sets the variant apart in its title ("Surtir (solo escaneo)").
- **Designer flows** (if your version has it): the `flowId` follows the same
  form as RF flows; save drafts with a name that says what the
  change is and publish only what passed `flow.validate`.
- **Custom fields:** the code in `snake_case`, in the warehouse's
  language, starting with a letter (`alta_cofepris`, `centro_costos`);
  the label in natural Spanish. The code is what the import, the
  API and reports use: don't change it later; if it's no longer useful, archive it
  (`custom_field.archive`) and create another one.
- **Saved table views:** the name people see, in Spanish
  ("Por caducar esta semana"); a role's view should say so ("Supervisión: por
  caducar").
- **Roles:** a short lowercase code (for example `supervisor_frio`) and
  a name in Spanish.

## 13. Location and item codes

Codes are what gets scanned and what stays in the audit log: they're
forever.

**Locations.**

- **Fixed-width parts with leading zeros**, from largest to smallest,
  separated by hyphens: zone or aisle, rack, level, position (`A-01-01-01`).
  With a fixed width they sort correctly and the serpentine pattern of range generation
  comes out in order ([administration, 2.5](administracion/estandar.md#25-locations-by-ranges-mask-and-serpentine)).
- No spaces or accents; the system accepts letters, numbers, period, underscore,
  slash and hyphen, up to 64 characters. Always uppercase, so that
  the label and what's typed by hand match.
- The code carries no meaning that could change (the owner, the product
  type, the temperature): those are location attributes, which are
  changed without touching the code.
- Print the label with the same code that's in the system.

**Items.**

- The SKU is unique per owner and can't be changed after it's created. A
  short family prefix helps readability (`REF-BALATA-D`), but don't put
  data that changes into the SKU (supplier, price, location).
- Supplier barcodes aren't the SKU: register them as the
  item's barcodes (`item.barcode_add`), per unit of measure.
- The **base unit** (the smallest one that's counted, for example `PZA`) is decided
  when the item is created and isn't changed; cases and pallets are additional
  units with their factor ([administration, 3.3](administracion/estandar.md#33-packaging-piece-inner-case-and-pallet-with-ti--hi)).

---

# Part 3 · What not to do and checklist

## 14. What not to do

| Don't do this | Why | What to do instead |
|---|---|---|
| **Rename a code with history** (location, SKU, rule, field, event) | It breaks the link with printed labels, integrations, old reports and the audit log. The system won't let you change a location's code or an item's SKU | Create the new one, move the inventory with commands (`inventory.move`), archive the old one |
| **Reuse an archived code** for something else | The history of the old one and the new one gets mixed in reports and audits. The system prevents it: the code stays reserved even when archived | Use a new code |
| **Change the base unit with inventory on hand** | All balances and movements are in that unit; changing it would change the meaning of every number. The system doesn't allow it and the environment comparison marks it as a conflict | New item with the right unit and a transfer of the inventory |
| **Change directly in production** "because it's quick" | There's no dry run, no review and no clear way back | The path in section 2, even if it's a short one |
| **Edit a migration that's already applied** | Databases that already ran it don't run it again; they end up different | A new migration |
| **Write directly to the database** (`UPDATE`, `DELETE`) | It skips permissions, rules, balances and audit; the app's user doesn't even have `DELETE` | A command (or a new one in the local layer) |
| **Copy a core command** to change one line | When you update, your copy gets stale and stops receiving fixes | `r.extend` in the local layer |
| **Use `replace` when `before` or `after` is enough** | A replacement carries all of the original's logic | Validate in `before`, react in `after` |
| **Turn on outputs in test** to "see what happens" | A test order can reach the real ERP or a plant printer | Simulators and test webhooks |
| **Turn on a blocking rule without simulating it** | It can stop all picking within minutes | Simulate, then warn (`warn`), then block |
| **Push many changes together** | If something fails, you won't know which one it was | One at a time |
| **Secrets in the repository or in a configuration package** | They stay in the history forever | Environment variables; the package already excludes them |

## 15. Checklist before shipping a change

Copy it into the change request and check off each item.

**For everyone:**

- [ ] It's written down what changes, why and how we'll know it worked.
- [ ] It's a single change (or a few related ones).
- [ ] It was put together in development or in test, not in production.
- [ ] It was dry-run (simulate, validate or `dryRun`) and tested with exception
      cases, with the real scanner if it touches the floor.
- [ ] I know exactly how to roll it back (section 5) and I tested that in test.
- [ ] Someone other than whoever made it reviewed and approved it.
- [ ] There's an agreed change window, off-peak, with time to roll back.
- [ ] The floor knows what they'll see differently and who to tell.
- [ ] New names follow Part 2 and don't reuse old codes.
- [ ] I checked the bar's color before applying: it's the right environment.

**Also, if it's code:**

- [ ] New command named `dominio.accion` (with your own prefix if it's from
      the local layer), description in Spanish, permission and a negative permissions
      test.
- [ ] If it moves inventory, it goes through `applyMovement`; if it reads an adjustable
      rule, through `resolveSetting`.
- [ ] New migration (not edited), compatible with the previous version of the
      code.
- [ ] `pnpm -r typecheck`, `pnpm lint` and the server tests green.
- [ ] `pnpm docs:generate` run if a command, query or setting
      changed; `pnpm docs:check` and `pnpm docs:enlaces` green.
- [ ] The relevant manual (user, administration or technical) covers what's
      new, in the same change.
- [ ] CI green before merging into `main`.

```mermaid
flowchart TD
    A(["Change ready"]) --> B{"Is the list for everyone<br/>complete?"}
    B -- "no" --> X(["Not shipping yet"])
    B -- "yes" --> C{"Does it include code?"}
    C -- "no" --> E["Configuration package:<br/>compare → review → apply"]
    C -- "yes" --> D{"Is the code list<br/>complete and CI green?"}
    D -- "no" --> X
    D -- "yes" --> F["Merge into main and deploy<br/>in the window"]
    E --> G(["First shift accompanied"])
    F --> G
```
