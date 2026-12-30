<!-- fuente: docs/procesos/escalas.md 3c130311c5e4 -->
# Operating scales: store, shopping center and warehouse

[Español](../../procesos/escalas.md) · **English** · [简体中文](../../zh-CN/procesos/escalas.md) · [日本語](../../ja/procesos/escalas.md) · [Português](../../pt-BR/procesos/escalas.md) · [Deutsch](../../de/procesos/escalas.md)

## At a glance

- **What it is:** what was tested to use the system in a convenience store, in a shopping center with several tenants and in a large warehouse, how it's tested and what numbers came out.
- **Go straight to:** [2. How the three cases operate](#2-how-the-three-cases-operate) · [3. How each scale was modeled](#3-how-each-scale-was-modeled-in-almacen-abierto) · [6. Actual results](#6-actual-results-on-this-machine) · [7. What's still pending](#7-whats-still-pending-said-honestly)

The project owner's question: "has it been tested to be used for a convenience
store, as well as for a shopping center and also for a warehouse?".
This document answers with what was actually tested, how it's tested now and
what numbers came out on this machine.

## 1. What had actually been tested before this work

A review done by reading `apps/server/src/demo/`, `apps/server/src/cli/bench.ts`
and `apps/server/test/` on the base branch (commit `4703d90`), without changing code.

**Five-industry demo (`src/demo/niches.ts`, `seed.ts`, `simulate.ts`).**
It sets up an organization with five warehouses (spare parts, food with
expiration dates, 3PL e-commerce, mixed store and pharmacy), all with commands. Each
warehouse is tiny: 3 to 5 items and 30 to 60 locations. The
simulator runs "days" with human errors (quantity entered wrong, putaway in
another place, picking shortage, count differences) and `test/demo.test.ts`
checks that there are no internal errors and that the ledger matches the balances.
What it proves: that the commands are enough to set up and run five types
of warehouse and that human errors are corrected without deleting. What it doesn't
prove: anything about volume, anything about concurrency, anything about isolation between
owners.

- "Mixed store" (MIX) looks like a store, but it was modeled as a warehouse
  that picks orders for "Sucursal 1" and "Sucursal 2", not as a store that
  receives from a distribution center, replenishes its sales floor and sells. There's no sale, no
  replenishment to the floor, no single user with a phone doing everything.
- The 3PL e-commerce industry has two owners (MARCA1 and MARCA2), but every
  demo user sees every owner. Nobody tested that a MARCA2 user doesn't see
  MARCA1's stock.
- There's nothing resembling a shopping center (tenants sharing a
  dock and billing per tenant).

**Performance test (`src/cli/bench.ts`, `pnpm bench`).** A single warehouse
with 1,000 locations and 200 items, a single admin user. It measures:
10,000 movements with 50 at a time (balances match, median response time), a
2,000-line wave, validating 50,000 items in a dry run (it doesn't write them) and
validating 100,000 balance rows in a dry run. What it proves: that the movement
core handles concurrency without getting out of balance and that the import validates
a lot of volume. What it doesn't prove:

- 200 items isn't a large warehouse: screen queries were never
  measured with tens of thousands of items or locations actually stored
  (the 50,000 items are validated in a dry run and aren't left in the database).
- It doesn't measure any screen (`view.*` queries), only one command.
- The 50 "operators" are the same admin; there are no tasks taken by
  different people and no collisions over the same task.
- It has no scenario parameter: there's no store and no shopping center.

**Automated tests (`apps/server/test/`, 92 cases).** They cover rules per
module with minimal data (a test warehouse with 8 locations). On
scope there are only two cases: an operator limited to WH1 doesn't move stock in another
warehouse, and isolation between organizations through RLS. No test creates a
user limited by owner (`ownerCodes`), even though `user.create` and
`user.set_scope` allow it.

**What was found by reading the code (before testing):**

- The owner scope is stored (`wms.user_scope.owner_id`) and loaded into the
  actor, but it's only checked by the commands whose `scope()` returns `ownerId`
  (ASN, receiving, orders, movement correction) and by two queries
  (`view.inventory`, `view.orders`). `inventory.move`, `inventory.adjust`,
  `inventory.change_status`, counts, replenishment and billing only check
  the warehouse. Queries such as `view.movements`, `view.lookup`, `view.items`,
  `view.tasks`, `view.asns`, `view.receipts`, `view.count_results`,
  `view.billing` and the metrics don't filter by owner.
- Conclusion: before this work, in a shopping center with tenants in the same
  warehouse, a user from one tenant could see and move another tenant's inventory.
  It worked for a single-owner warehouse or for a 3PL where all the
  staff belongs to the logistics operator, not for tenants with their own users.

Short answer to the question: before this work, **no**. A small
warehouse per industry and the movement core under concurrency had been
tested; neither the convenience store nor the shopping center had been tested, and the
large warehouse had only been tested in the core, not on screens.

## 2. How the three cases operate

A summary built from public sources (section 9) and from what you see on the floor in
WMS implementations. No text, screen or data comes from a
software vendor; the size figures are typical ranges, not from any
particular company.

### 2.1 Convenience store

A format under 500 m² (the industry definition says under
5,000 ft² and at least 500 SKUs; a typical store carries 1,500 to 4,000),
open long hours or 24/7, with a small backroom and a sales floor of
gondolas, coolers and a counter. One or two people work each shift,
with a phone or a handheld terminal.

| Process | Variants | Exceptions on the floor | Who | What's configured |
|---|---|---|---|---|
| Receiving from the distribution center | With a notice (ASN) and delivery by container or case; fixed delivery window | Short or over against the notice; damaged case; an item that wasn't expected; the driver is in a hurry and not everything gets counted | Store manager or clerk | Receiving tolerance; receive to quarantine or not |
| Direct supplier receiving (bread, milk, soft drinks, snacks) | No notice (blind receiving) with the driver's delivery note; sometimes the supplier stocks the shelf | Short or past expiration date (refused); quantity different from the delivery note; unauthorized product; the supplier wants to take back spoiled goods | Store manager (whoever receives shouldn't be the one who puts away, for control) | Require lot and expiration date by item class; minimum shelf life to accept |
| Putaway | Straight to the gondola facing (perishables) or to the backroom (cased groceries) | Doesn't fit on the facing; wrong location; left in the aisle | Clerk | Fixed location per item; preferred zones per class |
| Replenishment to the floor | By the facing's min and max; by shift walkthrough | None in the backroom (real shortage); there is some but it can't be found; too much is brought up | Clerk | Min and max per item and facing |
| Sale | Done by the point of sale; the WMS receives the shift's sales to deduct them | Selling something the system doesn't have on the floor (difference); return at the register | Cashier (outside the WMS) | Sales only come out of the floor, not the backroom |
| Counts | Daily cycle counts of a few items; by category; monthly full count | Difference; recount; counter's data entry error | Clerk counts, store manager approves | Recount tolerance; blind count |
| Expiration dates and shrinkage | Daily check of what's expiring; removal to shrinkage or return to supplier | Lot recalled by health authorities; damaged or stolen product | Store manager | FEFO; minimum days of shelf life per class |

### 2.2 Shopping center or mall

Several stores (tenants) in the same property. Trucks come in through
controlled entrances and a shared dock or maneuvering yard, with restricted delivery
windows set by property management; the stores' backrooms
are small and aren't built to hold freight. Some shopping centers
run a shared warehouse or consolidation center that receives for everyone and
distributes to the stores.

| Process | Variants | Exceptions | Who | What's configured |
|---|---|---|---|---|
| Appointment and receiving at the shared dock | Appointment by window; receiving by the center's staff on the tenant's behalf; or the tenant receives at the dock | Arrives without an appointment; arrives for a store that isn't there; two tenants' freight ends up together on the dock | Dock staff (the center's) | Docks and schedules; who can receive on whose behalf |
| Delivery to the store | The tenant picks up at the dock and puts away in their store; or the center delivers | Put away in someone else's store; left on the dock for days (storage charges) | Tenant staff | A tenant's store only accepts its own goods |
| Store operations | Same as the store: replenishment, sales, counts, shrinkage | Same as the store | Tenant staff | Same as the store, per tenant |
| Confidentiality | Each tenant sees only their own inventory, receipts and billing | A user from one store sees, moves or counts another's goods; a store manager approves another's request | Center management | Each user's scope by owner |
| Billing tenants | For receiving, for storage (days on the dock or in the shared warehouse), for movements | Cross-billing; billing twice | Management | Rates per tenant and item |

### 2.3 Warehouse or distribution center

Tens of thousands of items and locations; the initial migration comes from
files; outbound is grouped into waves (or continuous flow) and picked by
dozens of people at once from the same task queue. The rule of thumb
in the trade: picking is more than half of the operating cost and most
of a picker's time is spent walking, which is why route order and
putaway by turnover matter.

| Process | Variants | Exceptions | Who | What's configured |
|---|---|---|---|---|
| Migration | Items, locations, balances and rules by file, validated in a dry run | Rows with errors; half-finished load; rolling back | Implementation team | Load order; balance approval |
| Mass receiving | Several ASNs at several dock doors at once | Same as above, at volume | Receivers | Tolerances; dock doors |
| Waves | Discrete, batch, zone; wave per carrier or per cutoff time | A shortage in one zone stops the wave; the wave doesn't close; two people take the same task | Supervisor plans; pickers execute | Wave size; picking method |
| Concurrent picking | 20 to 100 people on the same queue | Collision over the same task; shortage; empty location | Pickers | Who can take what |
| Replenishment | By min and max after the wave | Source with no stock | Forklift drivers | Rules per facing |
| Screens | Inventory, tasks, orders, metrics at volume | Slow or huge screens | Everyone | Pagination and filters |

## 3. How each scale was modeled in almacen-abierto

Code: `apps/server/src/demo/escalas.ts`. Everything is set up and run with
commands (catalog, opening balances and replenishment rules through a migration
batch, just like in a real implementation).

- **Store** (warehouse `TDA`): `REC-01` (receiving door), `MERMA-01`,
  `CAJA-01` (exit through sales), backroom `T-…` (64 to 256 locations) and the
  sales floor as picking locations by gondola, section, level and
  facing (1,000 at full size). Each item has its fixed facing, a
  minimum and a maximum. Settings: sales only come out of the floor
  (`outbound.allow_pick_from_storage = false` on the warehouse); groceries are
  put away in the backroom by consolidating, and perishables (a class with FEFO and
  minimum shelf life) straight to their facing. Two users: store manager (supervisor)
  and clerk (operator). The shift's sales come in as an order that goes out through
  the register; that's what the point of sale would send through an integration.
- **Shopping center** (warehouse `PLZ`): shared dock (`MUE-01…`), common exit and one
  store per tenant (zone `L01…` with backroom and floor). Each tenant is
  an inventory owner (`owner`). Their store only accepts their own goods
  (`inventory.location_owner_codes` on the zone) and their goods are put away in their
  store (`inbound.putaway_zone_codes` on the owner). Users: center
  management (supervisor, all owners), dock staff (operator,
  all owners) and, per tenant, an operator and a store manager limited to
  their owner with `ownerCodes`. Rates per tenant for receiving and storage.
- **Warehouse** (warehouse `CDA`): dock doors, shipping, selective rack `S…` (16,000
  locations) and piece picking `P…` (4,000), 50,000 items, balances and
  4,000 replenishment rules loaded by migration, one supervisor and 50
  operators.

How to run it:

```
pnpm seed:escala tienda|plaza|almacen            # demo in its own organization
pnpm seed:escala tienda -- --ci --dia            # small, with one day of operation
pnpm bench -- --escenario tienda|plaza|almacen   # performance at full size
BENCH_SCALE=0.1 pnpm bench -- --escenario plaza  # short version for CI
```

## 4. What was changed in the system so the three scales work

The shopping center tests failed against the base branch (7 of the 8 shopping center
tests; during the "day" tenants ended up taking and closing other tenants'
tasks). The changes, all small and commented:

1. **Queries isolated by owner in the database**
   (`db/migrations/090_owner_rls.sql`, `core/queries.ts`). If the user doesn't
   have every owner, each query sets `wms.owner_ids` and restrictive
   read-only RLS policies filter items, balances,
   movements, tasks, ASNs, receipts, orders, count results,
   rates, charges, storage snapshots and the owner catalog. That way no
   current or future screen can forget the filter; the metrics
   (`view.kpis`) are also per tenant. Commands don't use this rule
   on purpose: they need to see other owners' physical stock (capacity and mixing in a
   shared location).
2. **Movements scoped by owner** (`core/owner-scope.ts`, called from
   `applyMovement`). Every movement checks that the owner is within the scope of
   whoever runs it, so no command (current or new) moves, adjusts, puts away,
   picks, replenishes or counts another owner's inventory. New setting
   `inventory.location_owner_codes` (organization, warehouse, zone, location):
   a tenant's store doesn't receive another tenant's inventory; empty = no
   restriction (the dock).
3. **Targeted scope fixes**: tasks (`task.claim/release/assign/cancel`
   check the task's owner), `count.submit` (only compares against the
   balance of the counter's owners and doesn't accept another owner's items; before, a
   tenant counting the dock generated "shortages" for the neighbor),
   `replenish.generate` (only rules for their owners), `receipt.open` (with no owner
   given it uses the user's only owner; checks scope) and `receipt.close`,
   `wave.plan` (only orders for their owners), `shipment.ship` (checks every
   order, not just the first), `billing.run` and `billing.rate_set` (per owner)
   and `approval.decide` (an approver limited to certain owners can't approve for
   someone who can touch other owners).
4. **Concurrency bug in waves** (`modules/outbound.ts`): if two
   operators confirmed the last two tasks at the same time, each saw the
   other's as still open and the wave stayed "released" forever. It was found by
   the warehouse test with several operators (it failed 1 out of every 3 runs).
   Now the wave is locked before checking whether it's finished.
5. **Inventory on a phone** (`apps/web/src/pages/Operations.tsx`): with 4,000
   items, the inventory screen downloaded 500 balances (164 KB). On
   narrow screens it now downloads 100; for the rest there's the search box.

## 5. Gap matrix

"Before" status against the base branch (`4703d90`); "after" with the evidence.
Tests in `apps/server/test/escalas.test.ts` (reduced size, runs in CI).

| Process or exception | Before | After | Evidence |
|---|---|---|---|
| Store: receiving from the distribution center with an ASN | done (not tested in a store) | done | `diaTienda` step 1; test "a full day…" |
| Store: direct supplier without a notice, with lot and expiration date | done (not tested in a store) | done | `diaTienda` step 2 |
| Store: perishables straight to the facing, groceries to the backroom | partial (you had to know how to combine settings) | done, configured per class | `seedTienda` (`inbound.putaway_strategy`/`putaway_zone_codes` per class) |
| Store: floor replenishment by min and max | done (not tested in a store) | done | `reabastecido > 0` in the test |
| Store: sales only come out of the floor | partial (the setting existed, untested) | done | test: no `pick` from a location that isn't on the floor |
| Store: sales from the point of sale | missing (there's no "sale" command) | partial: the shift's sales come in as an order and go out through the register | `diaTienda` step 4; see pending items |
| Store: count with a difference, recount and count adjustment | done | done | `reconteo = 1`, `count_variance = 1` |
| Store: shrinkage from expiration | done | done | `shrinkage = 1` |
| Store: data entry error corrected without a shortage | done | done | `human_error ≥ 2` |
| Store: phone screens with 4,000 items | not measured | done: all p95 < 300 ms | section 6.1 |
| Shopping center: tenant as owner with limited users | partial (it could be configured, nothing respected it) | done | test "it's set up with one owner…" |
| Shopping center: a tenant doesn't see another's goods in any query | missing | done (RLS by owner) | test "no query…" (10 queries, operator and store manager) and "through the HTTP API…" |
| Shopping center: sees only their own goods on the shared dock | missing | done | test "they share a dock…" (`view.inventory` and `view.lookup` of `MUE-01`) |
| Shopping center: doesn't move, adjust or change the status of another's goods | missing | done | test "a tenant doesn't move…" |
| Shopping center: doesn't take or confirm another's tasks | missing | done | same test (`task.claim`, `putaway.confirm`) |
| Shopping center: doesn't receive on another's behalf or close their receipt | missing | done | same test (`receipt.open`, `receipt.close`) |
| Shopping center: blind receipt with no owner is recorded under the tenant | missing (it was recorded under the default owner) | done | same test |
| Shopping center: doesn't count another's goods or create differences for them | missing | done | same test (`count.submit`) |
| Shopping center: the wave and shipment only take their own orders | missing | done | same test (`wave.plan`, `shipment.ship`) |
| Shopping center: their inventory doesn't go into another's store | missing | done (`inventory.location_owner_codes`) | same test |
| Shopping center: a store manager doesn't approve another tenant's requests | missing | done | test "a tenant's store manager doesn't approve…" |
| Shopping center: separate billing per tenant and nobody runs another's | partial (billing per owner existed; no scope) | done | test "billing comes out separately…" |
| Shopping center: 50 tenants, 20 people at once | not measured | done (p95 85 ms) | section 6.2 |
| Warehouse: migration of 50,000 items and balances | partial (only a dry run of 50,000) | done, actually written | section 6.3 |
| Warehouse: several operators on the same queue without collisions | missing (there was no "next task") | done with `task.next` (0 collisions with 50 at once) | test "receives ASNs, releases a wave…"; section 6.3 |
| Warehouse: the wave completes with concurrent picking | broken (race condition) | done | same test; `outbound.ts` `maybeCompleteWave` |
| Warehouse: screens with 50,000 items and 20,000 locations | not measured | done (p95 ≤ 240 ms) | section 6.3 |
| Warehouse: 50 operators picking at once | not measured | done after the changes in section 6.4 | sections 6.3 and 6.4 |
| Store: inventory on a phone with 4,000 items | 500 balances, 164 KB | 100 balances on a narrow screen | `apps/web/src/pages/Operations.tsx` |

Test names are written in Spanish in the code; they are quoted here in English.

## 6. Actual results on this machine

Machine: 4 cores, 15 GB of RAM, Postgres 16 on the same machine as the
app; other agents were running their tests at the same time (the load reached
33 during the first warehouse run), so the times are
conservative and vary between runs. It was run with
`pnpm bench -- --escenario tienda|plaza|almacen` on 2026-12-19, already with the
changes in section 4 and the performance ones (indexes and RLS, section 6.4).

### 6.1 Convenience store (4,000 items, 1,000 facings, 1 phone)

| Test | Result | Target | Met |
|---|---|---|---|
| Set up the store by migration (catalog, 8,000 balances, 4,000 replenishment rules) | 54 s | < 5 min | yes |
| One day with two people | 7 s, 1,266 commands: 300 lines from the distribution center, 30 from the direct supplier, 330 putaways, 250 sales picks, 220 replenishments, 121 locations counted (with recount), 1 shrinkage from expiration, 1 correction | no errors | yes |
| Commands for the day | median 3 ms, p95 28 ms, maximum 558 ms | p95 < 300 ms | yes |
| Phone screens (21 queries, 20 times each) | the slowest: movements, p95 46 ms; full inventory p95 33 ms but 164 KB | all p95 < 300 ms | yes |

### 6.2 Shopping center (50 tenants, 4,000 items, 102 users, 20 at once)

| Test | Result | Target | Met |
|---|---|---|---|
| Set up the shopping center (50 stores, rates, users, catalog, balances and rules) | 62 s | < 5 min | yes |
| A day for the 50 tenants, 20 operating at once on the shared dock | 3.7 s, 1,950 commands; median 24 ms, p95 85 ms, maximum 232 ms | p95 < 500 ms | yes |
| Isolation: 5 screens per tenant, 27,700 rows checked | 0 rows from another tenant; p95 41 ms | 0 rows from another | yes |
| Billing for the 50 tenants | 0.6 s; 0 charges with a crossed owner | each charge to its tenant | yes |

### 6.3 Warehouse (50,000 items, 20,000 locations, 50 operators)

| Test | Result | Target | Met |
|---|---|---|---|
| Set up the distribution center by migration (50,000 items, 54,000 balances, 4,000 rules, validated and applied) | 501 s (items 149 s) | < 30 min | yes |
| Receive and put away 20 ASNs of 50 lines, 20 operators at once | 3.8 s; median 32 ms, p95 66 ms | p95 < 500 ms | yes |
| Wave of 1,000 orders and 5,000 lines | plan and release 29.5 s (14.4 s on the first run, under different load); 0 shortages | < 60 s | yes |
| 50 operators pick the wave at once | 5,000 tasks in 15.8 s (317 per second), 0 collisions; median 144 ms, p95 233 ms | median < 150 ms | yes, barely |
| "My tasks" while they pick | median 58 ms, p95 121 ms | p95 < 1 s | yes |
| The wave ends up complete | completed | completed | yes |
| Screens with the warehouse full (17 queries) | the slowest: movements, p95 240 ms; full inventory p95 211 ms | p95 < 1 s | yes |

### 6.4 The first warehouse run didn't meet the targets (and what was changed)

Before the performance changes, with the same data:

| Test | First run | After |
|---|---|---|
| 50 operators pick | 16 tasks per second, 6,718 collisions, median 527 ms, p95 935 ms: **NO** | 317 per second, 0 collisions, median 144 ms |
| "My tasks" while they pick | median 1,028 ms, p95 1,967 ms: **NO** | median 58 ms, p95 121 ms |
| Screens | movements 481 ms, items 408 ms, inventory 388 ms | 240, 41 and 211 ms |

Causes found by measuring (Postgres slow statement log and an
experiment without collisions):

1. There was no way to ask for "my next task": 50 people saw the same
   list and took the same tasks. New command `task.next` (takes the
   next free one with `FOR UPDATE SKIP LOCKED`, respects the owner
   scope and returns the one you already have if you have one). It uses the
   `task.claim` permission, so the existing roles don't change.
2. The wave fix (section 4, item 4) locked the wave on every
   confirmation and made all 50 wait in line. Now it's only locked when
   fewer than 500 open tasks are left.
3. The RLS policies evaluated `wms.current_org()` on every row. Wrapping it in
   `(SELECT …)` makes it computed once per query, with the same
   meaning (`091_escala_rendimiento.sql`); a read of 63,000
   movements went from 145 ms to 20 ms. The owner policies were written that way from the start.
4. Missing indexes: open tasks per wave or plan, next task,
   barcodes per item, orders per wave and ledger per warehouse.

A finding that wasn't fixed: `view.abc` returns all 50,000 items in a
4.4 MB response (141 ms on the server). That's acceptable for the desktop analysis
screen, but it should be paginated or summarized.

### 6.5 Fixed later: approval requests (2026-12-24)

`view.approvals` showed the requests for every owner in the warehouse to a
store manager limited to one, even though they could no longer approve them. Now it shows only
what they can decide: requests from people who work with the same owners and
warehouses, plus the ones they requested. Test: `escalas.test.ts` › "a
tenant's store manager neither sees nor approves another's requests".

## 7. What's still pending (said honestly)

- **Point-of-sale sales.** There's no "sale" command that deducts
  per receipt from the facing; the shift's sales are modeled as an order that
  goes out through the register. It works and it's traceable, but a real store would want an
  integration with its point of sale that sends sales every few minutes and
  a direct consumption command (no wave or picking task). That's work for the
  outbound or integrations block.
- **The same barcode for two tenants.** `wms.item_barcode` is unique
  per organization: two stores in the shopping center selling the same soft drink can't
  register the same EAN. The scenario avoided it with different
  codes. Changing it to unique per owner is a design decision (see
  section 8).
- **The same SKU for two tenants.** It's allowed (unique per owner), but the
  commands that only take `sku` (picking, counting, movements) ask to "specify
  the owner" when there are two. With users limited to one owner, the
  SKU should be resolved within their scope. In the scenario, each tenant
  uses its own prefix.
- **Count tasks without an owner.** They're per location: a tenant sees in "my
  tasks" the counts for other stores (only the location, not the stock) and
  with `task.next` could take one. Counting it doesn't show or change anything
  of the neighbor's (the count only compares against their own), but it leaves it claimed.
  The count plan still needs to be tied to the owner or to the zone's allowed owners.
- **Child tables without an owner rule** (ASN, receipt and order lines,
  allocations, lots). They're only reached through the parent document, which is
  filtered (`view.receipt` and `view.order` for another tenant say "not
  found"). If a future query reads them directly, it will have to filter.
- **Handheld terminal.** `task.next` exists and the tests and the bench use it,
  but the RF flows in `ui.ts` still show the list and take the task;
  wiring up the "next task" button is left to the RF block.
- **Queries with optional filters.** Several queries use the pattern
  `(${x}::text IS NULL OR col = ${x})`; with prepared statements the database
  builds a generic plan that doesn't use indexes (for example, inventory by
  SKU takes ~230 ms with 50,000 items, when the lookup alone takes 2 ms).
  It meets the target, but it's the next optimization if it grows further.
- **Testing on a real device.** The phone targets were measured on the
  server (query time and response size). The screen tests
  at three sizes (`apps/e2e`) still use the small demo; they
  weren't run with the 4,000-item store on a real phone.

## 8. Decisions for the project owner

1. Should the barcode be unique per owner (shopping center, 3PL) instead of per
   organization? It needs a migration, and the barcode lookup would have to use the
   user's scope.
2. Should point-of-sale sales come in through a dedicated consumption command
   (no wave) for stores? Today they come in as an order.
3. The owner RLS policies only apply to queries; commands are
   protected in code (`applyMovement` and scopes). It was chosen this way because
   commands need to see other owners' physical stock to validate capacity and mixing.
   If you'd rather have it in commands too, those validations would have to be split into
   functions with their own permissions.

## 9. Public sources consulted

Only to understand the processes; no text, screens or code were copied.

- NACS, "What Is a Convenience Store?" (size, minimum number of SKUs, hours): https://www.convenience.org/stay-current/convenience-store-fast-facts-and-stats/what-is-a-convenience-store
- NACS, "Transforming Store Operations: From Backroom to Storefront" (receiving with few staff, expiration dates): https://www.convenience.org/stay-current/news/2026/july/17/transforming-store-operations-from-backroom-to-storefront
- "Best practices for checking in vendor deliveries at the back door" (direct supplier receiving, differences, separation of duties): https://fintech.com/blog/best-practices-for-checking-in-vendor-deliveries-at-the-back-door
- Total Retail, "The Mall Supply Chain: Why Retail's Most Visible Channel is the Most Operationally Fragile" (shared dock and entrances, delivery windows, small backrooms): https://www.mytotalretail.com/article/the-mall-supply-chain-why-retails-most-visible-channel-is-the-most-operationally-fragile
- Mobiledock, "Retail Mall Deliveries" (congestion and security at shopping center docks): https://www.mobiledock.com/blog/retail-mall-deliveries-revenue-congestion-wait-time-security-and-safety
- DC Velocity, "Smoothing the waves" (waves, wave closing, continuous flow): https://dcvelocity.com/articles/23504-smoothing-the-waves
- NetSuite, "Warehouse order picking tips" (picking methods, picking's share of cost, travel time): https://www.netsuite.com/portal/resource/articles/ecommerce/warehouse-order-picking-tips.shtml
