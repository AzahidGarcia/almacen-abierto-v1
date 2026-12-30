<!-- fuente: docs/procesos/surtido.md 68641c33087b -->
# Picking and packing

[Español](../../procesos/surtido.md) · **English** · [简体中文](../../zh-CN/procesos/surtido.md) · [日本語](../../ja/procesos/surtido.md) · [Português](../../pt-BR/procesos/surtido.md) · [Deutsch](../../de/procesos/surtido.md)

almacen-abierto's outbound block that goes from "the order is allocated" to "the box is closed and verified". It covers allocation by unit of measure, waves, picking methods, floor exceptions, the shortage decision and packing. Shipping and truck loading belong to another block, which calls `shipment.ship` without changing it.

It's written the way an implementation consultant would leave it when wrapping up the design: what processes there are, what variants and exceptions each one has, who does them, what's configured, what the system covers today and what's missing.

## 1. Roles

| Role | What they do in this block |
|---|---|
| Outbound planner or supervisor | Builds and reviews waves, decides what to release, resolves shortages, defines templates, substitutes and per-customer policies. Cancels waves. |
| Picker (floor operator) | Picks with a handheld terminal. Reports exceptions: shortage, empty location, damaged, alternate location, different lot, over-pick and substitute. Undoes their own mistakes. |
| Replenisher | Brings product from storage to the picking location before or during the wave. |
| Packer | Scans piece by piece, chooses a box, weighs, closes, builds pallets and prints the packing list and labels. |
| Quality | Decides what happens to what was marked as damaged in the location. |
| Administration | Maintains the box catalog and the settings per warehouse, owner, class or item. |

## 2. Process catalog

### 2.1 Allocation (inventory reservation)

What it does: for each line, it looks for available inventory and reserves it without moving it.

- Strategies: FIFO, FEFO or LIFO, minimum shelf life, held lots excluded and a lot requested by the customer. Picking locations come first and then, if allowed, storage locations.
- **By unit of measure.** A 500-piece line, with a 480-piece pallet and a 12-piece case, is split into 1 pallet, 1 case and 8 pieces. Full units are looked for first in storage (a full pallet or closed case) and loose pieces in the picking location. If there's no full pallet, that quantity goes to cases, and whatever doesn't fill a case goes to pieces. Each task says "take 1 TARIMA".
- Exceptions:
  - Not enough: the line is partially allocated. It's resolved with the shortage decision (2.5).
  - Location with a pending count: nothing is allocated from there until it's counted.
  - Another process took the balance at the same time: it moves on to the next candidate.

Configuration: `outbound.allocation_strategy`, `outbound.min_remaining_shelf_life_days`, `outbound.allow_pick_from_storage` and `outbound.pick_by_uom`. All of them are adjusted per organization, warehouse, owner, class or item.

### 2.2 Waves

| Process | Variants and details |
|---|---|
| Wave template | Saved per warehouse with owner, customer, carrier, maximum priority, days to ship date, cutoff time, method, staging location, orders per cart and whether it requires replenishment first. The template provides the values, and whatever is entered when planning overrides them. |
| Plan | By criteria or by template. Orders that arrived after today's cutoff, in the warehouse's local time, are left for the next wave. Orders released without a wave aren't included. |
| Preview | Before releasing, it shows orders, lines, units, expected shortages per order and item, tasks and units per zone, and carts. It simulates the full planning and release inside a savepoint and then rolls them back. The result is exact, but nothing is saved. |
| Replenishment first | If the wave requires it, it first runs min-based replenishment (`replenish.generate`, unchanged) and then creates replenishment tasks tied to the wave for every item whose slot can't cover the demand. Each task brings what's missing or fills up to the slot's maximum, whichever is greater. The wave is marked "replenishing" and isn't released until those tasks finish. The supervisor can release it without waiting. |
| Release | Allocates and creates the tasks in route order according to the method. Returns the summary: shortages and tasks per zone. |
| Track | Wave details with orders, tasks per zone, shortages and picking exceptions (shortages, over-picks, lot or location changes, substitutes). |
| Cancel or break down | Releases the reservations and cancels tasks that haven't started. What's already been picked goes back to its location with restock tasks, and boxes or containers are canceled. The orders stay open and free for another wave. A wave that's only been planned just releases its orders. |
| Without a wave (continuous) | `order.release` takes open orders by priority and date and creates their tasks immediately. It's useful for e-commerce or stores, where orders come in all day and it can be called every few minutes. |

### 2.3 Picking methods

| Method | How it works here |
|---|---|
| Discrete | One task per allocation, in route order. |
| Batch | One task per location, item, lot and unit, covering several orders. The split per order is done on confirmation. |
| By zone | Tasks sorted by zone: each zone picks its part and it's consolidated in staging. |
| Pick-and-pass (zone relay) | Each order has a container that passes from zone to zone, in zone code order. A zone can't pick until the previous ones are done ("the container is still in zone FRI"). When finished, the terminal says which zone to pass it to or that it goes to packing. |
| Cluster (pick-to-cart) | Up to N orders per cart, with one container per order and one position on the cart. Tasks are walked by cart and location. The terminal says which container each piece goes in and refuses the wrong container. What's picked is left packed in that container. |
| Full pallet or case vs piece | Through the unit-of-measure split in 2.1. |

### 2.4 Picking execution and its exceptions

Normal path: scan location, item, lot (if applicable), quantity and, in cluster or pick-and-pass, the container. The inventory is moved from the location to staging with an immutable movement and the reservation is reduced.

| Exception | What happens on the floor | What the system does | Command |
|---|---|---|---|
| Shortage (finds less) | Takes what's there | Moves what was found and releases the rest. Requests a count of the location, which is blocked for allocation. Reallocates from another location with the same wave method. If there's none left, it applies the order's shortage decision. | `pick.short` |
| Location empty on arrival | Confirms that it's empty | Same as a shortage with zero. It also reallocates the other active tasks for the same item that pointed to that location. | `pick.location_empty` |
| Over-pick | Took too many | With no tolerance it's refused. Within the tolerance, and with confirmation to avoid fat-finger errors, the excess goes back to the location (the system only moves the task's quantity and says "return 1 to P-04"). If the setting is "keep it if the customer accepts" and their percentage covers it, the excess comes out of free inventory, never from what's reserved for others, and ships with the order. Beyond the tolerance it's refused and says how much to return. | `pick.confirm` |
| Substitution | The original is missing or wrong | Only with a registered rule (item, substitute and optionally customer, with a ratio) and if the owner or item setting and the customer policy allow it. The original is marked "covered by substitute" and the substitute goes on a new linked line, picked in the same step. | `pick.substitute` |
| Damaged in the location | Finds broken pieces | Changes them to damaged status in the same location (status movement, damage category) for quality to decide. Releases that part of the task and reallocates it. | `pick.damaged` |
| Wrong location or item | Scans something else | Refused, saying what was scanned and what the task asks for. The attempt is recorded in the failure log. | `pick.confirm` |
| Lot different from the allocated one | Takes another lot | Accepted if the setting allows it, the lot exists and isn't on hold, it meets the strategy (FEFO: doesn't expire after the allocated one; FIFO: isn't newer), it meets the minimum shelf life and the customer didn't request a specific lot. The reservation moves to the scanned lot in a new task. If it doesn't qualify, it's refused with the reason. | `pick.confirm` |
| Alternate location | Takes from somewhere else with a reason | The reservation moves to the scanned location, if it has the same item, owner and lot free and isn't being counted, and it's picked in the same step. | `pick.from_alternate` |
| Undo a pick | Made a mistake and puts the piece back | Reversal movement from staging to the original location, human error category, code PICK_UNDO. The piece is reserved for the order again and the task goes back to pending. Not possible if it's already packed (unpack it first) or shipped (that's a return). Another picker can't undo someone else's task; a supervisor can. | `pick.undo` |
| Releases the task halfway | End of shift or switching tasks | What's been picked is already in staging. The task goes back to the queue with what's pending and someone else finishes it. While it's claimed, nobody else can work it. | `task.release` |
| Order canceled while being picked | The cancellation comes in | Releases what's pending (including the order's part in batch tasks). What's been picked goes back with a restock task from staging to its original location, and its boxes and containers are canceled. | `order.cancel` |

### 2.5 Order-level shortage decision

When a line can no longer be completed (while picking, or when the supervisor resolves it with `order.resolve_shortage`):

- **Ship partial** (default): what's missing stays as a shortage and the order ships with what there is.
- **Backorder**: what's missing goes to a linked pending order (`PED-1-BO1`), with the same customer, destination and priority, ready for another wave.
- **Cancel the line**: the whole line is canceled and whatever had already been picked for it goes back to its location.

It's configured with `outbound.shortage_action` per organization, warehouse or owner. The customer policy (`order.customer_policy_set`) overrides the setting, and the supervisor can force an action when resolving. Each decision leaves an audit trail and the `order.line_short` event to notify the ERP.

### 2.6 Packing

| Process | Details |
|---|---|
| Open box or pallet | With a box type from the catalog, optionally on top of a pallet for the same order. |
| Scan verification (blind packing) | Each scan is validated against what was picked: nothing that isn't on the order goes in, and no more than was picked. With `outbound.pack_scan_each`, each scan is one piece and quantities aren't typed (a case code counts the whole case). |
| Box suggestion (cartonization) | First fit decreasing by usable volume (`outbound.carton_fill_pct`), dimensions (longest side against longest side) and maximum weight including tare. It says which boxes to use and what goes in each one, what doesn't fit in any and which items have no dimensions or weight. |
| Weight validation | When closing with a weight, it's compared against items plus tare plus the boxes on top (if it's a pallet). Depending on `outbound.pack_weight_check` it isn't validated, only warns or blocks, with the tolerance in `outbound.pack_weight_tolerance_pct`. If any item's weight is missing, it isn't validated. |
| Reopen, remove, repack and unpack | `pack.reopen`, `pack.remove`, `pack.move` and `pack.unpack`. Nothing is deleted: box lines are voided with date, person and reason, and what stays goes on a new line. |
| Several boxes and pallets per order | Boxes on pallets (`pack.open` with a pallet, or `pack.nest`). The pallet's weight adds up its boxes. |
| Closing the order | `pack.finish` blindly compares what was picked against what was packed. If anything is missing or extra, or there are open boxes, it says exactly what. |
| Packing list | `view.packing_list`: header, boxes and pallets with their contents, lots and serial numbers, and totals. It's printed from the Packing screen. |

### 2.7 Block settings

| Key | What it controls | Levels |
|---|---|---|
| `outbound.pick_by_uom` | Splits into pallet, case and piece | org, warehouse, owner, class, item |
| `outbound.over_pick_tolerance_pct` | Over-pick tolerance | org, warehouse, owner, class, item |
| `outbound.over_pick_excess` | Return it, or keep it if the customer accepts | org, warehouse, owner, class, item |
| `outbound.allow_lot_swap` | Accepts another lot if it meets the strategy | org, warehouse, owner, class, item |
| `outbound.allow_substitution` | Allows substitutes | org, warehouse, owner, class, item |
| `outbound.shortage_action` | Shortage decision | org, warehouse, owner (and the customer through policy) |
| `outbound.pack_scan_each` | Piece-by-piece packing | org, warehouse, owner, class, item |
| `outbound.pack_weight_check` and `outbound.pack_weight_tolerance_pct` | Weight validation | org, warehouse, owner |
| `outbound.carton_fill_pct` | Usable box fill | org, warehouse |

Per customer (`wms.customer_outbound_policy`): accepted over-pick (%), shortage decision and whether they accept substitutes. Per item and customer: allowed substitutes (`wms.item_substitute`).

## 3. Public sources consulted

They were used only to understand the processes. No text, screens or code were copied.

1. Kardex, "An In-Depth Guide to Warehouse Picking Methods": discrete, batch, cluster, pick-and-pass, zone and wave. https://kardex.com/en-us/blog/warehouse-picking-methods
2. NetSuite, "Wave picking": grouping criteria, cutoffs, carrier schedules and replenishment before the wave. https://www.netsuite.com/portal/resource/articles/inventory-management/wave-picking.shtml
3. Wikipedia, "Waveless order fulfillment": continuous release vs waves. https://en.wikipedia.org/wiki/Waveless_order_fulfillment
4. Microsoft Learn, "Set up short picking item reallocation": automatic or manual reallocation on a shortage, automatic location count and reduced shipment. https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/tasks/set-up-short-picking-item-reallocation
5. IBM Docs, "Pick Exceptions": shortage with an alternate location and inventory not found. https://www.ibm.com/docs/SS73R8_9.4.0/com.ibm.help.wms.implement.doc/Pick_Exceptions.html
6. Oracle, cartonization documentation: containers with weight and volume capacity, choosing the smallest box that fits, minimum fill and multi-level packing (boxes on pallets). https://docs.oracle.com/cd/E26401_01/doc.122/e48828/T210618T210726.htm
7. Modern Materials Handling, "The catch in going waveless": considerations when dropping waves. https://www.mmh.com/article/the_catch_in_going_waveless

## 4. Gap matrix

Status **before**, against the base branch (`4703d90`), and **after**, in `bloque-surtido`. The tests are in `apps/server/test/surtido.test.ts`, except where noted.

| Process or exception | Before | After | Evidence |
|---|---|---|---|
| Discrete picking | done | done | `outbound.test.ts` (full cycle) |
| Batch picking | done | done | test "template per customer…" (one visit, two orders) |
| Zone picking | partial (only sorts by zone) | done | `zone` unchanged; pick-and-pass below |
| Pick-and-pass (zone relay) | missing | done | "pick-and-pass: the container passes from zone to zone…" |
| Cluster / pick-to-cart | missing | done | "cluster: several orders on one cart…" |
| By wave | partial (basic plan and release) | done | "template per customer, preview…" |
| Without a wave (continuous release by priority) | missing | done | "without a wave: continuous release by priority" |
| Full pallet or case vs piece | missing | done | "by unit of measure…" |
| Wave templates per level | missing | done | `wave.template_set`, waves test |
| Cutoff time | missing | done | template with `cutoffTime` in the waves test |
| Preview (orders, lines, units, shortages and tasks per zone) | partial (dry run of `wave.plan`: orders only) | done, without leaving changes | waves test (compares counts before and after) |
| Replenishment before the wave | missing | done | waves test (`replenishing`, task of 8, wait) |
| Cancel or break down a wave, returning everything | missing | done | waves test (`wave.cancel` and restock) |
| Shortage (short pick) | done (count and reallocation) | done, with shortage decision and the same wave method | `outbound.test.ts` and "a shortage while picking applies the customer's decision…" |
| Over-pick with tolerance and where the excess goes | missing (fixed refusal) | done | "over-pick: …" |
| Substitution (table per item and customer, rule) | missing | done | "substitution: …" |
| Empty location (count and reallocation) | partial (via shortage with 0; other tasks still pointed there) | done | "empty location: …" |
| Damaged item in the location | missing | done | "damaged item in the location…" |
| Wrong location or item | done (refusal) | done, the message says what was expected | "scanning the wrong item…" and `outbound.test.ts` |
| Lot different from the allocated one | partial (fixed refusal) | done (accepts if it meets FEFO/FIFO, shelf life and the customer's lot; otherwise refuses) | "lot different from the allocated one…" |
| Alternate location with a reason | missing | done | "picking from an alternate location with a reason" |
| Undo a pick with an audited reversal | missing (only `movement.correct`, which doesn't fix the reservation or the order) | done | "undoing a pick…" |
| Operator releases the task halfway | done (`task.release`) | done, tested | "the operator releases the task halfway…" |
| Order canceled while being picked | missing (it was refused) | done | "order canceled while being picked…" |
| Shortage decision: partial, backorder or cancel line, per owner or customer | missing | done | three "shortage decision" tests |
| Packing verified by scanning | partial (validates against what was picked) | done (piece by piece and blind close) | packing test |
| Box suggestion (cartonization) | missing | done (simple) | packing test and "cartonization: what doesn't fit…" |
| Weight validation with tolerance | missing (it was only captured) | done | packing test (refuses 9 kg against 6.5 expected) |
| Repacking and unpacking a closed box | missing | done | packing test (`pack.reopen`, `remove`, `move` and `unpack`) |
| Several pallets and boxes per order | partial (several boxes, no pallets) | done | packing test (2 boxes on 1 pallet) |
| Printable packing list | missing | done | `view.packing_list` and the Packing screen |
| Permissions (the operator doesn't change templates or policies) | — | done | "the operator can't change templates…" |
| Movement ledger balances | done | done | "the movement ledger matches the balances" |
| Waves screen | partial (plan and release in Orders) | done | `apps/web/src/pages/Olas.tsx`, route `/olas` |
| RF flows (cart, over-pick, substitution, empty, damaged, alternate and undo) | missing | done | `ui.ts`; the cluster test checks the flows and the expected container |

Test names are written in Spanish in the code; they are quoted here in English.

## 5. Pending for another pass

Said honestly, in order of impact:

1. **Restocking serialized items.** Restock tasks (from a canceled order, canceled wave or canceled line) are confirmed with `replenish.confirm`, which doesn't send the serial number. That fails for serialized items. It needs a restock confirmation command that takes the serial number, or a change to `replenish.confirm`, which belongs to another module.
2. **Shortage when releasing the wave.** If inventory isn't enough on release, the line is left partially allocated and the shortage decision is applied when the supervisor runs `order.resolve_shortage`, or automatically if the shortage comes up while picking. The template needs an option to apply it right away on release.
3. **Cluster with one visit per location.** Today there's one task per order. If two orders on the cart take the same thing from the same location, that's two consecutive tasks at that location, not one with "2 in position 1 and 3 in position 4". There's no put wall or pick-to-light either.
4. **Pick-and-pass zone route.** The order is alphabetical by zone code. A configurable zone sequence is missing.
5. **Undo from the terminal.** The RF flow only sees active tasks. A task that's already finished is undone from Commands (supervisor). A lookup by location and item is missing.
6. **3D cartonization.** It's by volume, longest side against longest side and weight, and it already puts what can't go together (temperature or incompatible hazard classes) and what ships in its own carton into separate boxes. It doesn't arrange pieces in space or assign box types per item group. Item dimensions come from the item's columns (`length_cm`, `width_cm`, `height_cm`); `item.attributes` (`lengthCm`, `widthCm`, `heightCm`) is only a fallback. If the item has `volumeL` in its attributes, that volume is used before the one from the columns.
7. **Full pallet by LPN.** The unit-of-measure split uses the location's role (storage for full units). There's no "case picking" role, and a full LPN isn't picked by scanning its code.
8. **Over-pick in batch tasks.** With several orders in the task, the excess is always returned, because there's nobody to assign it to.
9. **Substitution in batch tasks.** Substitution only works in single-order tasks.
10. **Preview.** It uses up a wave number from the sequence (a gap appears in the numbering); everything else is rolled back.
11. **Damaged.** It stays damaged in the same location. An automatic task for quality to move it to its zone is missing.
12. **Screen tests.** The `/olas` route is in `pantallas.spec.ts`, but there are no Playwright browsers in this environment: the e2e tests weren't run here.
