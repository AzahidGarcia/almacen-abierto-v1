<!-- fuente: docs/procesos/administracion.md 80acdb07acd8 -->
# No-code administration: reports, roles, custom fields and offline operation

[Español](../../procesos/administracion.md) · **English** · [简体中文](../../zh-CN/procesos/administracion.md) · [日本語](../../ja/procesos/administracion.md) · [Português](../../pt-BR/procesos/administracion.md) · [Deutsch](../../de/procesos/administracion.md)

Second-wave block. It covers what an administrator or supervisor needs to
configure without asking a developer for anything, and what happens on the
floor when the network fails. Base: branch `fase-9` (commit 28560e6). Working
branch: `ola2-admin`.

## 1. Why it matters (seen from a real implementation)

In a WMS implementation, the weeks that hurt most aren't the ones spent
configuring locations, but the "we're missing a field" ones: the drug's health
registration number, the toy's season, the manufacturer part number of a brake
pad, the order's cost center. If every new field requires a code change, the
system falls behind the operation. The same goes for reports ("I need what
expires in 30 days by aisle, in Excel, every Monday") and roles ("the night
supervisor shouldn't approve adjustments").

Commercial WMSs solve this with generic fields (several add five "free fields"
to the LPN and the pallet, for example), report editors and roles grouped by
process. Here it was designed from scratch with the same intent, without
copying anyone's screens or text.

## 2. Process catalog

### 2.1 Define a custom field
- **Who**: administration (`custom_field.define`).
- **What's configured**: entity (item, location, owner, partner, order, order
  line, ASN, receipt, LPN), stable code, label, type (text with a maximum
  length, number with a minimum and maximum, date, list of values, yes/no),
  required, help for whoever enters it, order.
- **Variants**: field required only for new records; closed list of values;
  field that's only filled in later (for example, the license plate when the
  receipt is opened).
- **Exceptions and what the system does**:
  - Someone wants to change the type of a field that already has values → it's
    refused with how many values exist; the way out is to create another field
    and archive the old one.
  - A value that records already use is removed from the list → it's refused and
    says how many.
  - A new field is marked required with thousands of existing items → it's
    accepted with a warning that it's required from then on (it doesn't block
    editing other things on old records).
  - List with repeated values (differing only in case) → it's refused.
  - A field is archived → it's no longer asked for or shown; the values are kept
    and come back if it's defined again.

### 2.2 Enter values
- **Who**: whoever creates the record (supervisors, integrations, migration);
  one-off corrections by supervisors (`custom_field.set_values`).
- **Where**: when creating and editing each entity (`customFields`), in the
  migration template (`customFields.<codigo>`, `lines.customFields.<codigo>`),
  and on their own for what has no edit screen (LPN, order line).
- **Exceptions**:
  - A required field is missing at creation → nothing is created (same
    transaction).
  - Value outside the list or range, impossible date (February 30), text that's
    too long, "maybe" in a yes/no → message with the value and what's allowed.
  - Misspelled field code → it's refused with the list of valid codes (this
    prevents data that gets lost silently).
  - Clearing a required field on edit → it's refused.
  - An owner's user tries to touch another owner's record → out of scope.
  - Value that arrives from Excel as a date serial number or "sí" → it's
    converted.

### 2.3 Build, save, share and export a report
- **Who**: supervisors build and share (`report.save`); whoever has
  `report.run` runs what's shared with their role.
- **What's configured**: source, columns (custom fields included), filters,
  grouping and totals, sort order, name, roles it's shared with; the limits
  `report.max_rows` and `report.timeout_seconds`.
- **Exceptions**:
  - Column, source or operator not on the allowlist → refused when trying it out
    and when saving (it never reaches the database).
  - Filter value with quotes, `%` or injection attempts → it goes in as a
    parameter and is searched literally.
  - Summing or averaging a text column → refused.
  - Sorting by a column that isn't in the report → it's explained.
  - Huge report → it's cut at the limit with an "add filters" warning; slow
    query → it's cut by time with the same advice.
  - User limited to one warehouse or one owner → the database and the builder
    filter; they never see other people's rows even if the shared report has no
    such filter.
  - Report not shared with my role → it doesn't appear or run.
  - Another supervisor wants to change my report → they can't; they save it as
    their own.
  - Text that looks like an Excel formula in a CSV → an apostrophe is prepended.

### 2.4 Maintain roles
- **Who**: administration (and whoever has `role.upsert`).
- **What's configured**: code, name, what it's for, permissions by process or
  one by one, per-process wildcards (`pick.*`).
- **Exceptions**:
  - The last administrator removes their own role, `*` is removed from the
    administration role, or that role is archived → the whole change is refused.
  - Archiving a role that has users → refused with the list of users.
  - Assigning an archived role → refused.
  - A non-administrator tries to give or change the administration role →
    refused.
  - A new command from a plugin → it appears on its own in the catalog with its
    description (or under "Other" if its prefix isn't a known process).

### 2.5 Item-warehouse settings
- **Case**: the same SKU is handled differently depending on the warehouse (FEFO
  at the distribution center that supplies stores, FIFO at the storeroom; a
  different minimum shelf life per channel).
- **What's configured**: any setting that already accepts item and warehouse,
  at the `item_warehouse` level.
- **Exceptions**: a setting that doesn't accept that level → refused; the
  warehouse is taken from the location when the rule only knows the location;
  removing the setting goes back to inheriting.
- **Item-owner**: in this model each item belongs to an owner
  (`item.owner_id`, unique per owner and SKU), so "item" is already
  "item-owner". No other level was added.

### 2.6 Offline picking
- **Real case**: the signal drops in metal rack aisles, refrigeration chambers or
  at the far end of the yard.
- **Flow**: while online, the terminal saves the flows and the task list; when
  offline it keeps showing them (with a notice and the time of the copy), lets
  you take and confirm tasks, and queues each command with its idempotency key;
  when the network comes back it sends the queue in order.
- **Exceptions**:
  - The server's response is lost but the server did apply it → the queue
    resends with the same key and the server returns the original result (no
    duplicate).
  - Someone else took the task while there was no network → `task_taken`; the
    terminal shows "Sync conflict" with the details; no inventory is moved.
  - Someone else already finished the task → `task_closed`, same as above.
  - A task with a queued confirmation → it's hidden from the list so it isn't
    picked twice.
  - The server refuses for another reason (balance, location) → it stays in
    Not sent as an error, never lost silently.

## 3. Public sources consulted

Used only to understand common practices; none of their text, screens or code
was copied.

1. Oracle WMS Cloud 25A, custom fields on inbound and outbound LPNs and on
   pallets (five free fields, use in rules, API and export):
   https://docs.oracle.com/en/cloud/saas/readiness/logistics/25a/wms25a/25A-wms-wn-f36617.htm
2. NetSuite, Warehouse Management permissions grouped by process (inbound,
   inventory, outbound) with manager and operator roles:
   https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/section_156520480478.html
3. Microsoft Dynamics 365, field configuration for the warehouse mobile app
   (input mode, input type):
   https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/configure-app-field-names-priorities-warehouse
4. Cleverence, offline receiving: local queue, idempotency key per transaction,
   deterministic conflict rules and data preloading:
   https://www.cleverence.com/articles/business-blogs/offline-warehouse-receiving-4837/
5. OWASP, CSV formula injection (the characters that trigger it and mitigation):
   https://community.owasp.org/attacks/CSV_Injection
6. AWS Prescriptive Guidance, row-level security (RLS) recommendations for
   multi-tenant PostgreSQL:
   https://docs.aws.amazon.com/prescriptive-guidance/latest/saas-multitenant-managed-postgresql/rls.html

## 4. Gap matrix

Status against `fase-9` (before) and against this branch (after). Tests in
`apps/server/test/administracion.test.ts` unless stated otherwise (test names
are translated here; in the code they are in Spanish).

| Process / exception | Before | After | Evidence |
|---|---|---|---|
| Define fields per entity (9 entities, 5 types) | missing | meets | `custom_field.define`; test "defines fields of each type…" |
| Required at creation (creates nothing if missing) | missing | meets | same test |
| Value outside list / range / date / yes-no / misspelled code | missing | meets | "refuses values outside the list…" |
| Partial edit, clearing optional, not clearing required, audit | partial (free-form `attributes`, not validated) | meets | "on edit only what comes in changes…" |
| Fields on location, partner, order, lines, ASN, receipt | missing | meets | "location, owner, partner, order…" |
| One-off entry (LPN) and owner isolation | missing | meets | "captures one-off values of an LPN…" (RLS `owner_isolation`) |
| Type change / removing a value in use / archiving | missing | meets | "doesn't let saved data break…" |
| Fields in the migration template and import | missing | meets | "the migration template brings one column per field…"; `/api/import/template` |
| Fields on create and edit forms | missing | meets | `components/CustomFields.tsx` in `SchemaForm`; screen `/campos` |
| Rule access to fields | missing | meets | `wms.custom_values()`, `getCustomValues()`, `getCustomValuesMany()` |
| Reports: sources, columns, filters, sort | missing (fixed KPIs only) | meets | "builds an inventory report…" |
| Reports: group and total | missing | meets | "groups and totals…" |
| Reports: allowlist / injection / literal `%` | missing | meets | "only accepts columns and operators…" |
| Reports: scope by owner and warehouse, row limit | missing | meets | "respects the scope by owner and by warehouse…" |
| Reports: save, share with a role, others' changes, archive | missing | meets | "saves, shares with a role…" |
| Export XLSX and CSV (with formula protection) | partial (CSV of tables in the browser) | meets | "exports to XLSX and to CSV over HTTP…"; `/api/reports/export` |
| Report time limit | partial (20 s overall) | meets | `report.timeout_seconds` (no automated test: see pending) |
| Roles: catalog by process with descriptions | missing | meets | "the catalog groups the permissions…" (every command appears) |
| Roles: copy, edit, users per role, archive | partial (`role.upsert` via API) | meets | "copies a role, edits it…"; screen `/roles` |
| Never leave the organization without an administrator | missing | meets | "never leaves the organization without an administrator" |
| Item-warehouse settings | missing | meets | "the same item uses FEFO in one warehouse and FIFO in another" |
| Item-owner settings | meets (the item belongs to an owner) | meets | data model `item.owner_id` |
| Offline: queue with idempotency | meets (queue) / missing (offline tasks) | meets | `lib/offline.ts`; "the same command resent with its key…" |
| Offline: copy of tasks and flows | missing | meets | `cachedQuery`, `useCachedQuery`; `apps/e2e/tests/sin-red.spec.ts` |
| Offline: visible conflict | partial (generic failure in Not sent) | meets | `reason` task_taken/task_closed; banner on RF; "if someone else took the task…" |
| e2e test cutting the network | missing | written (not run here) | `apps/e2e/tests/sin-red.spec.ts` |

## 5. Design decisions

- **Values in their own table** (`custom_field_value`) and not in `attributes`:
  only item and location have `attributes`, and core keys live there
  (`abc_class`, `fixed_location`); there's no need to alter nine tables that
  other blocks also change; each value records who and when; it's isolated by
  owner in the database. Cost: one extra read per record (in reports, one
  `LATERAL` per entity used).
- **Reports with no user SQL**: each source is a fixed `FROM` with fixed columns;
  custom fields come in with their code as a parameter. It's built with
  `unsafe` only with allowlisted text and `$n` values.
- **Building on the fly requires `report.save`**: whoever only runs reports
  can't explore full sources, only what was shared with them.
- **The last administrator** is checked after the change inside the same
  transaction: if the count drops to zero, everything is rolled back.

## 6. Pending (stated honestly)

- **The offline e2e test wasn't run here**: this machine has no browsers. It
  was written for CI (Chromium, Firefox, WebKit, phone and tablet) and it was
  confirmed that Playwright lists it; the server logic behind it is tested.
- **Required LPN fields at creation**: LPNs are created implicitly when
  receiving or transferring; a required LPN field isn't enforced there (it's
  only entered with `custom_field.set_values`). When the "lpn" block adds its
  create command, `customFields: customFieldsInput('lpn')` and
  `saveCustomFields(...)` are enough.
- **Items created on the fly in blind receiving** don't enforce required fields.
- **Fields on the RF terminal**: no step was added to enter custom fields in the
  floor flows (for example the license plate when opening a receipt).
- **Scheduled reports** (sending the Excel file every Monday by email): not done;
  it needs the email channel and the job queue.
- **The report time limit** has no automated test (forcing a slow query in CI is
  fragile).
- **Offline, the copy of tasks** is the last one seen while online; a new task
  released while there's no signal doesn't appear until reconnecting.
- **Offline shortage** (`pick.short`) still needs the network: it requests a
  count and looks for another location on the server.
