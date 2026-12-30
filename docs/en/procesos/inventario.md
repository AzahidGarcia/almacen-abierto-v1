<!-- fuente: docs/procesos/inventario.md 2912454442be -->
# Inventory control: counts, adjustments, statuses, holds, transfers and replenishment

[Español](../../procesos/inventario.md) · **English** · [简体中文](../../zh-CN/procesos/inventario.md) · [日本語](../../ja/procesos/inventario.md) · [Português](../../pt-BR/procesos/inventario.md) · [Deutsch](../../de/procesos/inventario.md)

This document describes the inventory control processes a real warehouse needs, how they
behave when something goes wrong on the floor and what almacen-abierto covers. It's written from
implementation experience: what matters isn't the happy path but what happens when the count doesn't add up, the
truck arrives short or someone entered something wrong.

A principle that runs through the whole block: **a human error is corrected without ending up as a shortage, and everything
is audited**. Nothing is deleted; it's reversed with a movement linked to the original, released,
closed or archived.

## 1. Process catalog

### 1.1 Full physical count (year-end or zone inventory)

- **What it is:** counting every location in a warehouse, or in some zones, with operations stopped.
- **Who:** supervisors prepare and close it; operations counts; someone else approves large differences.
- **Variants:** whole warehouse or by zones; blind (the norm) or with the quantity visible.
- **Steps:** finish or cancel open work (picking, putaway, replenishment) → freeze locations →
  count (including empty ones) → recount differences → apply or reject differences → close and unfreeze.
- **Exceptions:**
  - There's open work in the locations to be frozen → they aren't frozen without explicit confirmation.
  - Someone tries to move, receive or pick in a frozen location → the database prevents it with
    a clear message (only the physical count's own adjustments go through).
  - Two physical counts over the same locations → not allowed.
  - Locations left uncounted at close → the close is refused unless confirmed; the uncounted ones
    are listed in the audit log.
  - Differences left undecided → it doesn't close.
  - The count is postponed → it's canceled: tasks are canceled, unapplied differences are discarded and locations are unfrozen.
- **Configure:** zones, blind/visible, recount tolerances and approval thresholds (see 1.6).

### 1.2 Cycle count by ABC program

- **What it is:** counting each item at a frequency based on its class: A (fast movers) more often, C less often.
- **Who:** supervisors define the program; the system generates the day's counts; operations counts.
- **Variants:** by locations, zone, items or class; a limit of locations per day.
- **Exceptions:**
  - A badly defined program (A less frequent than B) → refused.
  - Generating twice on the same day → no duplicates.
  - More overdue than the daily capacity → the limit is taken; the rest stays overdue and comes in later.
  - Item never counted → due immediately.
- **Configure:** days per class, window for calculating ABC, maximum locations per day, blind.

### 1.3 Event-triggered count

- **Events:** empty location when picking, zero balance, balance below minimum, picking difference
  (shortage), overage on a transfer, and on supervisor request.
- **Exceptions:** there's already an open count in the location → no duplicate; the event is turned off for that
  warehouse or zone → it isn't created; standalone counts (the ones a picking shortage creates) are attached to the day's
  event plan so they can be recorded.
- **Configure:** which events are active per organization, warehouse or zone.

### 1.4 Blind count or count with the quantity visible, and recount

- Blind: whoever counts doesn't see what the system says (avoids "counting so it matches").
- With the quantity visible: faster for verifications; the result returns the system quantity and the difference.
- **Recount:** if the difference exceeds the tolerance (units or value), a blind recount is requested
  **by someone else**. If the recount still shows a difference, it's left for supervisors to decide.
- **Exceptions:** the person who counted first tries to recount → refused (configurable); a lot-controlled item
  counted without a lot → refused; a lot the system didn't know about shows up → it's recorded.

### 1.5 Inventory record accuracy (IRA)

- **IRA by lines:** accurate lines (within the % tolerance) divided by lines counted.
- **Accuracy in units and in value:** 1 − Σ|difference| / Σ system.
- By warehouse, zone or person who counted, over the chosen period. Only the final result of each
  count counts (the first attempt that triggered a recount isn't counted twice).

### 1.6 Approval of differences and adjustments by quantity and value

- **Level 1:** if the difference exceeds the threshold in units or in value (unit cost × units),
  someone else with permission for the command approves it.
- **Level 2:** above a second threshold, the approver also needs the
  `approval.high_value` permission (for example, management). If someone without that permission approves, nothing runs and the
  request stays pending.
- **Reject:** the difference is discarded (the system stays as is) with a note, optionally with a recount.
- **Configure (multi-level):** unit cost (item, class, owner), thresholds in units and value for
  both levels (organization, warehouse, class, item).

### 1.7 Inventory adjustments and their reversal

- **Reason catalog** per organization or per warehouse (the warehouse's replaces it): each reason states its
  category (shrinkage, damage, found stock, human error, count difference, operational), whether it only adds, only
  subtracts or both, and whether it always requires approval.
- **Exceptions:** an outbound reason used to add → refused; a reason outside the catalog when the
  warehouse requires it → refused; free text with no category → the category is requested.
- **Reversing a wrong adjustment:** `movement.correct` reverses the original movement (and optionally
  records the correct one). The adjustments report flags the pair and **doesn't count it in net shrinkage**, so a
  data entry error doesn't show up as a shortage.

### 1.8 Inventory statuses

- Statuses: available, quarantine, damaged, on hold, **under inspection**.
- Status change in place, with a reason, audited. Returning to available is done by **someone else**,
  not the person who blocked it (configurable).

### 1.9 Holds

- By lot, item (optionally for one owner), owner or location, in one warehouse or in all of them.
- Stock on hold **isn't allocated to orders or used as a replenishment source**, including stock that arrives after
  the hold (the rule lives in the database: `wms.stock_on_hold`).
- **Exceptions:** holding stock that was already allocated → it warns how much and where (it isn't deallocated automatically);
  duplicate hold → refused; release by the person who placed it → refused (four eyes, also in the database).
- `lot.hold` / `lot.release` are lot-type holds.

### 1.10 Transfers between warehouses

- **Flow:** transfer order → shipment from the origin to the origin's **in-transit** location (one LPN per
  transfer, visible in inventory) → receiving at the destination against the order → close with differences explained.
- **Exceptions:**
  - Receiving before shipping, or shipping more than the line → refused.
  - Less arrives: on close it's explained as **lost in transit** (shrinkage, with approval by value) or
    **returned to origin** (it goes back to a location at the origin).
  - It arrives damaged → it goes into the destination with damaged status and stays on the line.
  - More arrives → it goes in as found stock at the destination, stays on the line and **a count of the origin
    location is requested** (it's almost always a data entry error there).
  - An item that isn't on the transfer arrives → refused, with the instruction to record it as found stock.
  - Canceling a transfer that was already shipped → no; it's closed with an explanation.
- **Who:** the origin ships; the destination receives from RF ("Receive transfer"); supervisors close.

### 1.11 Administrative changes

- **Owner change (3PL):** transfers inventory from one client to another without moving it; always with approval;
  requires the item to exist in the new owner's catalog; keeps lot and expiration date.
- **Lot attributes:** corrects expiration or manufacturing date with before/after in the audit log; an item with
  expiration control can't be left without a date; the manufacturing date can't be later than the expiration date.
- **LPN:** relabel (new code, same contents), split (includes palletizing loose inventory),
  merge (not if there are allocated units).
- **Consolidation:** suggestions of half-empty storage locations with the same item, lot and
  owner, and a move task confirmed on RF.

### 1.12 Replenishment of picking locations

- **Min/max** (already existed) with two improvements: if the location is empty the task comes out **urgent**; with
  **full case** the quantity is rounded to cases.
- **Urgent on request:** `replenish.urgent` for a location (for example, when it's left empty while picking); it raises
  the priority of what was already on the way instead of duplicating it.
- **Exceptions:** no source with stock → it's reported and the `replenish.no_source` event is emitted; the source
  didn't have what was expected at confirmation (`replenish.short`) → whatever is there is moved, a count of the source is requested and
  another source is looked for; stock on hold, stock being counted and frozen stock are never a source.

## 2. Public sources consulted

Only to understand the processes; no text, screens or code were copied.

1. NetSuite, *Using inventory control software for cycle counting*: ABC frequencies, event-based counts
   (below threshold, picking shortage) and IRA formulas. https://www.netsuite.com/portal/resource/articles/inventory-management/using-inventory-control-software-for-cycle-counting.shtml
2. Infor WMS, *Using inventory holds*: holds by location and their effect on allocation.
   https://docs.infor.com/wms/2026.x/en-us/wmsolh/xgr1612893982995.html
3. Infor, *Transfer exception receipts*: shortages, overages and damaged goods when receiving a transfer.
   https://docs.infor.com/sxe/2021.x/en-us/sxolh/fcx1503926159209.html
4. SAP Help, *Stock transfer between plants in two steps*: in-transit inventory visible between goods issue and goods receipt.
   https://help.sap.com/doc/0065bd534f22b44ce10000000a174cb4/2.6/en-US/c1d5bb53707db44ce10000000a174cb4.html
5. Microsoft Learn, *Perform quarantine management*: inventory blocked for quality and its release.
   https://learn.microsoft.com/en-us/training/modules/configure-work-quality-control-dyn365-supply-chain-mgmt/6-quarantine
6. Microsoft Learn, *Replenishment overview*: min/max, wave demand, immediate and replenishment unit.
   https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/replenishment
7. AccountingTools, *Inventory count procedure*: preparation, freezing movements, count teams and reconciliation.
   https://www.accountingtools.com/articles/inventory-count-procedure

## 3. Gap matrix

Status **before**, against the base branch (commit 4703d90), and **after** this block. The tests are in
`apps/server/test/inventario.test.ts` (except where noted).

| Process / exception | Before | After | Evidence |
|---|---|---|---|
| Cycle count by location, zone, item, ABC | done | done | `count.plan_create`; counts.test |
| Blind count | done | done | counts.test |
| Count with the quantity visible | partial (only when finishing) | done (before counting and when finishing) | `view.count_task`, test "quantity visible" |
| Recount when the units tolerance is exceeded | done | done | counts.test |
| Recount by value tolerance | missing | done | `count.recount_tolerance_value` |
| Recount by **someone else** | missing | done (configurable) | counts.test, test "recount by the same person" |
| ABC program with frequencies and calendar | missing | done | `count.program_set`, `count.program_generate`, `view.count_calendar` |
| Generating twice on the same day | — | no duplicates | test "program" |
| Daily location limit | missing | done | test "program" |
| Physical count with operations stopped | missing | done | `count.physical_start`, trigger `count_freeze` |
| Move/adjust in a frozen location | missing (freezing didn't exist) | blocked in the database | test "physical count" |
| Freezing with open work | — | refused unless confirmed | test "physical count" |
| Closing with uncounted locations or pending differences | missing | refused / confirmation | `count.plan_close` |
| Cancel a count and unfreeze | missing | done | `count.plan_cancel` |
| Event count (empty when picking, zero balance, below minimum) | missing | done | `count.trigger`, `count.scan_triggers` |
| Count created by a picking shortage (no plan) | **broken**: couldn't be recorded (plan required) | done | test "standalone count" |
| Event turned off by configuration | — | done | `count.event_triggers` |
| Approval of differences by quantity | done (plan total) | done (per line or total) | `count.apply_variances` with `resultIds` |
| Approval by value | missing | done | test "adjustment value" |
| Level 2 approval (`approval.high_value`) | missing | done | level 2 tests on adjustment and count |
| Reject a difference (with recount) | missing | done | `count.reject_variances` |
| IRA by zone and person, in units and value | partial (global KPI) | done | `view.count_accuracy` |
| Reason catalog per level | missing (free text) | done | `inventory.reason_set`, `view.adjust_reasons` |
| Reason with direction and mandatory approval | missing | done | test "reason" |
| Require the catalog per warehouse | missing | done | `inventory.require_reason_catalog` |
| Reversal of a wrong adjustment without net shrinkage | partial (it was reversed, the report counted it) | done | `view.adjustments` (`netByCategory`) |
| "Under inspection" status | missing | done | migration 070, statuses test |
| Blocked status released by someone else | missing | done (configurable) | statuses test |
| Hold by lot | partial (no four eyes) | done | `lot.hold` / `lot.release` |
| Hold by item, owner, location | missing | done | `inventory.hold_place` |
| Stock on hold is never allocated (even what arrives later) | partial (lot only) | done | test "on hold by item" |
| Stock on hold isn't a replenishment source | partial (lot only) | done | `replenish.ts` |
| Warning when holding already allocated stock | missing | done | test "hold by lot" |
| Transfer: order, shipment, visible in transit | missing | done | `inventory.transfer_*`, test "transfers" |
| Transfer: shortage (loss with approval / return to origin) | missing | done | test "transfers" |
| Transfer: damaged, overage, item not on the transfer | missing | done | test "transfers" |
| Transfer: overage requests counting the origin | missing | done | test "transfers" |
| Owner change with approval | missing | done | `inventory.owner_change` |
| Audited expiration date correction | missing | done | `inventory.lot_update` |
| Relabel, split (palletize), merge LPN | missing | done | `inventory.lpn_*` |
| Consolidate half-empty locations | missing | done | `view.consolidation`, `inventory.consolidation_task` |
| Min/max replenishment | done | done | counts.test |
| Urgent replenishment (empty slot / on request) | missing | done | `replenish.urgent`, priority 5 |
| Full-case replenishment | missing | done | `case_qty` |
| Replenishment with no source | missing (silent) | done (list + event) | `noSource`, `replenish.no_source` |
| Source out of stock at confirmation | missing | done | `replenish.short` |
| Supervisor screen | missing | done | `/control` (`Control.tsx`) |
| RF: count / recount | done / partial | done (shows reason, recount and system quantity if not blind) | `RfRunner.tsx` |
| RF: receive transfer | missing | done | `transfer_receive` flow in `ui.ts` |
| RF: source out of stock in replenishment | missing | done | button in `RfRunner.tsx` |

Test names are written in Spanish in the code; they are quoted here in English.

## 4. New configuration (multi-level)

| Setting | Default | Levels |
|---|---|---|
| `inventory.unit_cost` | 0 | org, owner, class, item |
| `inventory.adjust_approval_threshold_value` | 10,000 | org, warehouse, class, item |
| `inventory.high_approval_threshold_units` / `_value` | 500 / 100,000 | org, warehouse, class, item |
| `inventory.require_reason_catalog` | no | org, warehouse |
| `inventory.release_requires_other_person` | yes | org, warehouse |
| `count.recount_by_other_person` | yes | org, warehouse, zone |
| `count.recount_tolerance_value` | 0 (off) | org, warehouse, class, item |
| `count.event_triggers` | all except manual | org, warehouse, zone |
| `count.accuracy_tolerance_pct` | 0 | org, warehouse, class, item |

## 5. Pending for another pass (said honestly)

- **Automatic real-time trigger:** event counts are created with `count.trigger` (which anyone
  can call) or with the `count.scan_triggers` sweep; it still needs to be scheduled as a periodic job
  in the queue and called from `pick.confirm` when a location is emptied (outbound.ts belongs to another block).
- **Urgent replenishment from picking:** `replenish.urgent` exists, but `pick.confirm` doesn't call it
  automatically yet when the slot is emptied. **Wave-demand** replenishment with full cases is also missing (today the
  wave uses what's there; min/max doesn't look at released demand).
- **Counting balances with serial number, LPN or statuses other than available:** `count.submit` only compares
  available stock without serial number or LPN. A physical count doesn't adjust quarantine, damaged or pallets with an LPN.
- **Freezing and allocation:** while a physical count is open and the location has already been counted, allocation
  could reserve there (a reservation isn't a movement); picking will fail until it's closed. Locations in
  frozen plans should be excluded in `allocateOrder`.
- **Holds on already allocated stock:** it warns, but there's no command to deallocate in bulk.
- **Recount by someone else in the task list:** it's validated when recording; `view.my_tasks`
  (tasks.ts) still shows the recount to the person who counted first.
- **Unit cost:** lives as the multi-level setting `inventory.unit_cost`. If the item catalog
  gains a cost field, it should be read from there first.
- **Permissions:** operations can receive transfers and report a source out of stock; palletizing and splitting LPNs
  were left to supervisors. The `approval.high_value` permission isn't in any base role except admin
  (`*`); it has to be granted to whoever needs it.
- **Label for the relabeled LPN:** changing the code doesn't print the new label.
