# Default permissions and roles

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`DEFAULT_ROLES` in `apps/server/src/modules/security.ts` and the command registry) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

A permission is the name of a command or a query (`inventory.move`, `view.inventory`). A role is a list of permissions that accepts wildcards: `*` (everything) and `modulo.*` (everything that starts with `modulo.`). Besides permissions, each user has a scope (which warehouses and which owners they can touch).
The roles below are the ones a new organization comes with; they can be copied and edited from Administration → Roles (see the [administration manual](../manuales/administracion/estandar.md)).

## Default roles

| Role | Name | Commands it allows | Queries it allows | Permissions (patterns) |
|---|---|---|---|---|
| `admin` | Administration | 310 of 310 | 158 of 158 | `*` |
| `supervisor` | Supervisor | 203 of 310 | 152 of 158 | `me.*` `view.*` `asn.*` `receipt.*` `putaway.*` `inventory.*` `movement.*` `lot.*` `count.*` `order.*` `wave.*` `pick.*` `pack.*` `shipment.*` `return.*` `task.*` `approval.decide` `dock.*` `crossdock.*` `load.*` `replenish.*` `import.*` `report.*` `integration.reprocess` `billing.run` `ai.ask` `ai.propose` `yard.*` `labor.*` `rma.*` `rtv.*` `kit.*` `vas.*` `disposal.*` `lpn.*` `pallet.*` `safety_exception.*` `custom_field.set_values` `device.view` `device.resolve` |
| `operator` | Floor operations | 72 of 310 | 48 of 158 | `me.*` `view.inventory` `view.items` `view.locations` `view.tasks` `view.my_tasks` `view.receipts` `view.asns` `view.orders` `view.order` `view.label` `view.warehouses` `view.lookup` `view.packing_list` `receipt.receive_line` `receipt.open` `receipt.close` `putaway.confirm` `putaway.suggest` `inventory.move` `movement.correct` `pick.confirm` `pick.short` `pick.substitute` `pick.location_empty` `pick.damaged` `pick.from_alternate` `pick.undo` `pack.*` `count.submit` `replenish.confirm` `replenish.short` `task.claim` `task.release` `return.receive` `inventory.transfer_receipt_start` `inventory.transfer_receive` `load.start` `load.scan` `load.unload_container` `view.loads` `view.load` `view.load_documents` `labor.indirect_start` `labor.indirect_stop` `rma.receive_open` `rma.receive_line` `rma.receive_close` `rma.inspect` `view.rmas` `view.rma` `view.return_pending` `rtv.pick` `view.rtvs` `kit.stage` `kit.unstage` `kit.build` `kit.unbuild` `view.work_orders` `view.work_order` `vas.task_start` `vas.task_complete` `view.vas_tasks` `lpn.create` `lpn.nest` `lpn.unnest` `lpn.move` `lpn.build` `lpn.close` `lpn.reopen` `lpn.dismantle` `lpn.empty` `lpn.print` `view.lpn` `view.lpns` `view.lpn_label` `view.pallet_pattern` `view.station_weight` |
| `yard` | Yard (gatehouse and yard driver) | 15 of 310 | 17 of 158 | `me.*` `view.yard` `view.yard_equipment` `view.yard_moves` `view.yard_alerts` `view.yard_history` `view.dock_schedule` `yard.check_in` `yard.check_out` `yard.move_claim` `yard.move_confirm` `yard.seal_record` `yard.correct_location` `labor.indirect_start` `labor.indirect_stop` |
| `auditor` | Audit (read only) | 9 of 310 | 139 of 158 | `me.*` `view.*` `audit.verify` `report.*` `ai.ask` |
| `support` | Technical support | 8 of 310 | 14 of 158 | `me.*` `support.*` `view.audit` `view.warehouses` |
| `integration` | Integration (external systems) | 6 of 310 | 5 of 158 | `order.create` `order.cancel` `asn.create` `asn.cancel` `item.create` `view.inventory` `view.orders` `view.order` `view.asns` `view.warehouses` |

## All permissions

Role columns: `admin`, `supervisor`, `operator`, `yard`, `auditor`, `support`, `integration` ("yes" = the default role has it).

### Inbound: appointments, receiving, quality and putaway

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `asn.cancel` | command | Cancels an expected document that hasn't started receiving yet. | yes | yes |  |  |  |  | yes |
| `asn.close_short` | command | Closes a document even if goods are missing (the supplier won't send them anymore). Records each shortage and sends an event. | yes | yes |  |  |  |  |  |
| `asn.create` | command | Records what's expected to be received: the supplier's advance ship notice (ASN) or a purchase order without an ASN (docKind purchase_order). | yes | yes |  |  |  |  | yes |
| `asn.expect_transfer` | command | Records a transfer coming from another warehouse so it can be received here. The transfer process calls it when shipping. | yes | yes |  |  |  |  |  |
| `crossdock.direct` | command | Sends received goods straight to staging for an order: they're allocated and picked, ready to pack or ship. (covers: `crossdock.direct`, `view.crossdock_opportunities`) | yes | yes |  |  |  |  |  |
| `putaway.confirm` | command | Confirms the putaway by scanning the destination location. If it isn't the suggested one, it asks for a reason and validates that it works. (covers: `putaway.confirm`, `putaway.confirm_lpn`, `putaway.pause`, `putaway.report_full`) | yes | yes | yes |  |  |  |  |
| `receipt.close` | command | Closes the receipt and reports differences against the document. If everything has arrived, it closes the document; if something's missing, the document stays open for another delivery or to close it with a shortage (asn.close_short). | yes | yes | yes |  |  |  |  |
| `receipt.inspection_decide` | command | Quality decision on held goods: approved, rejected or partial. Rejected goods go to damaged or to return to supplier. | yes | yes |  |  |  |  |  |
| `receipt.open` | command | Opens a receipt at a dock door: against an ASN, purchase order, transfer, or blind. Checks the appointment (late, early, no appointment). | yes | yes | yes |  |  |  |  |
| `receipt.receive_line` | command | Corrects a line received wrong (quantity, item, lot, expiration, serial number): reverses what was received and, if given, receives the correct one. It's recorded as human error and in the audit log; nothing is deleted. (covers: `receipt.correct_line`, `receipt.receive_line`, `receipt.receive_lpn`, `receipt.receive_unknown`, `receipt.refuse`) | yes | yes | yes |  |  |  |  |
| `receipt.release_putaway` | command | The supervisor reviews the putaway preview, changes destinations if they want and releases it to be worked. | yes | yes |  |  |  |  |  |
| `receipt.resolve_discrepancy` | command | Marks a receiving discrepancy as handled, with what was done (supplier claim, relabeling, etc.). | yes | yes |  |  |  |  |  |
| `receipt.resolve_unknown` | command | Closes the investigation of an unknown item: identifies it (already set up) and sends it to putaway, or returns it to the supplier. | yes | yes |  |  |  |  |  |
| `receipt.return_to_vendor` | command | Takes out of the warehouse what quality rejected, to return it to the supplier. | yes | yes |  |  |  |  |  |
| `receipt.void` | command | Voids a receipt entered by mistake: reverses what was received (if it's still at the dock door) and cancels its putaways. Requires approval. | yes | yes |  |  |  |  |  |

### Inventory: movements, lots, holds, counts and replenishment

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `count.apply_variances` | command | Applies reviewed differences from a plan as count adjustments (all or the ones given). Requires approval by quantity or value; above level 2, someone with the approval.high_value permission approves. | yes | yes |  |  |  |  |  |
| `count.physical_start` | command | Starts a physical count of the whole warehouse or some zones: creates one task per location (including empty ones) and FREEZES those locations: no one can move inventory there until the count is closed. | yes | yes |  |  |  |  |  |
| `count.plan_cancel` | command | Cancels a count plan: cancels its open tasks, discards unapplied differences and unfreezes. What was already applied stays. | yes | yes |  |  |  |  |  |
| `count.plan_close` | command | Closes a count plan (and unfreezes if it was a physical count). Requires that no differences are left to decide; uncounted locations are canceled only if you confirm it, and they stay in the report. | yes | yes |  |  |  |  |  |
| `count.plan_create` | command | Creates a cycle count plan (by locations, zone, items or ABC class) and one task per location to count. | yes | yes |  |  |  |  |  |
| `count.program_generate` | command | Generates today's counts from the warehouse's active programs: the items whose count date has arrived according to their ABC class. If it was already generated that day, it doesn't duplicate. | yes | yes |  |  |  |  |  |
| `count.program_set` | command | Defines a warehouse's ABC cycle count program: how many days between counts for each class and the maximum number of locations per day. | yes | yes |  |  |  |  |  |
| `count.reject_variances` | command | Rejects differences (the system stays as is), for example because the goods were found somewhere else. Optionally requests another count of those locations. | yes | yes |  |  |  |  |  |
| `count.scan_triggers` | command | Looks for events that call for a count in the last few hours: locations that were emptied when picking or ended at zero, picking locations below their minimum, and one-off counts of picking shortages. Meant to run every hour. | yes | yes |  |  |  |  |  |
| `count.submit` | command | Records what was counted in a location. If the difference exceeds the tolerance (units or value), it requests a recount, done by another person. In a count with quantity shown, it returns what the system says. (covers: `count.submit`, `view.count_task`) | yes | yes | yes |  |  |  |  |
| `count.trigger` | command | Requests a count of a location triggered by an event (empty when picking, zero balance, below minimum, picking discrepancy or on demand). If a count is already open there, it isn't duplicated. | yes | yes |  |  |  |  |  |
| `inventory.adjust` | command | Adjusts inventory for a real physical difference (shrinkage, damage, found stock). The reason can come from the catalog (which gives its category and whether it requires approval). For data entry errors, use movement.correct. | yes | yes |  |  |  |  |  |
| `inventory.change_status` | command | Changes the inventory status in place (available, quarantine, damaged, on hold, in inspection) with a reason. Returning it to available is done by a different person than the one who blocked it. | yes | yes |  |  |  |  |  |
| `inventory.consolidation_task` | command | Creates a move task to consolidate (it's confirmed on RF as a replenishment/move by scanning the destination). | yes | yes |  |  |  |  |  |
| `inventory.hold_place` | command | Holds inventory by lot, item, owner or location (quality, health recall, customer dispute). Inventory on hold isn't allocated to orders or used to replenish, including any that arrives later. | yes | yes |  |  |  |  |  |
| `inventory.hold_release` | command | Releases a hold. It's released by a different person than the one who placed it; who and why are recorded in the audit log. | yes | yes |  |  |  |  |  |
| `inventory.load` | command | Loads initial inventory from a migration (only inside an import batch). | yes | yes |  |  |  |  |  |
| `inventory.location_lock` | command | Blocks locations for inbound, outbound, both, or freezes them, with a reason (damaged, count, maintenance...). | yes | yes |  |  |  |  |  |
| `inventory.location_unlock` | command | Releases location blocks with a note on why. If you give the reason, it only releases the ones with that reason. | yes | yes |  |  |  |  |  |
| `inventory.lot_update` | command | Corrects a lot's attributes (expiration or manufacturing date entered wrong). The before and after stay in the audit log. | yes | yes |  |  |  |  |  |
| `inventory.lpn_merge` | command | Merges two LPNs or pallets: all of the first one's contents go into the second (at the second one's location) and the first one's label is voided. If the first one holds cartons (sub-LPNs) inside, they move to the second; for that they must be in the same location. | yes | yes |  |  |  |  |  |
| `inventory.lpn_relabel` | command | Changes the label (code) of an LPN or pallet, for example if the label got damaged. The contents don't move. If the warehouse uses SSCC, the new label must be a valid SSCC; a label that's already been used isn't reused. | yes | yes |  |  |  |  |  |
| `inventory.lpn_split` | command | Splits an LPN: moves a quantity of an item to another LPN (new or existing). Without a source LPN, builds an LPN from loose inventory in a location (palletizing). A closed LPN isn't split: reopen it first. | yes | yes |  |  |  |  |  |
| `inventory.move` | command | Moves inventory from one location to another within the same warehouse. | yes | yes | yes |  |  |  |  |
| `inventory.owner_change` | command | Transfers inventory from one customer to another (for example, a sale between a 3PL's customers) without moving it physically. Always requires someone else's approval. | yes | yes |  |  |  |  |  |
| `inventory.publish_snapshot` | command | Publishes available inventory per item (event inventory.snapshot; in X12 it goes out as 846). | yes | yes |  |  |  |  |  |
| `inventory.reason_set` | command | Sets up or changes an adjustment reason: its category (shrinkage, damage, found stock, human error), direction and whether it requires approval. Without a warehouse it applies to the whole organization; with a warehouse it replaces it only there. | yes | yes |  |  |  |  |  |
| `inventory.transfer_cancel` | command | Cancels a transfer that hasn't been sent yet. | yes | yes |  |  |  |  |  |
| `inventory.transfer_close` | command | Closes a transfer. Whatever is still in transit gets explained: lost in transit (recorded as shrinkage) or returned to the origin. A large shortage requires approval. Overages and damage stay in the summary. | yes | yes |  |  |  |  |  |
| `inventory.transfer_create` | command | Creates a transfer order between two warehouses in the organization. | yes | yes |  |  |  |  |  |
| `inventory.transfer_receipt_start` | command | Starts receiving a transfer at the destination warehouse (RF screen: scan the transfer number). | yes | yes | yes |  |  |  |  |
| `inventory.transfer_receive` | command | Receives at the destination against the transfer: what arrives leaves in-transit and goes into the given location, in good condition or damaged. If more arrives than was sent, the excess goes in as an overage (found stock) and is explained on closing. | yes | yes | yes |  |  |  |  |
| `inventory.transfer_ship` | command | Sends a transfer's lines: the inventory leaves its location at the origin and stays in transit under the transfer number. | yes | yes |  |  |  |  |  |
| `lot.hold` | command | Holds a lot (for example, a health recall): it stops being allocated to orders. It's a lot-type hold. | yes | yes |  |  |  |  |  |
| `lot.release` | command | Releases a lot on hold (all its active holds). It's released by a different person than the one who put it on hold. | yes | yes |  |  |  |  |  |
| `lpn.build` | command | Builds a pallet (or box) from loose inventory in a location: creates the LPN or uses an empty one, adds the quantity and checks the item's TI×HI pattern, height and weight against the limits. The quantity is in the unit scanned (if you scan the case, it's cases). | yes | yes | yes |  |  |  |  |
| `lpn.close` | command | Closes (stretch-wraps) an LPN: nothing more goes in or comes out, but it moves as a whole. For pallets it validates height (measured or calculated by layers) and weight (from the scale or calculated) against the pallet type and the warehouse limits, the TI×HI pattern and stacking; for boxes, weight and volume. Depending on pallet.limit_check, it blocks or only warns. | yes | yes | yes |  |  |  |  |
| `lpn.create` | command | Sets up an empty LPN (pallet, box, tote, cage or container) in a location, with the scanned label or a new one (SSCC if the warehouse uses it). Optionally puts it inside another LPN (a box on its pallet). | yes | yes | yes |  |  |  |  |
| `lpn.dismantle` | command | Breaks down an LPN: what it holds (boxes or sub-LPNs) is left loose as independent LPNs, its own inventory is left loose in the same location and the label is voided. It can't be broken down with part reserved for an order. | yes | yes | yes |  |  |  |  |
| `lpn.empty` | command | Empties an LPN: its inventory is left loose (in the same location or another) and the container is left empty to be reused (a tote or a cage) or its label is voided. If it holds other LPNs inside, break it down first. | yes | yes | yes |  |  |  |  |
| `lpn.epc_set` | command | Writes the EPC (RFID tag) of an LPN, to recognize full pallets and boxes in an RFID read. Blank EPC = remove it. | yes | yes |  |  |  |  |  |
| `lpn.move` | command | Moves an entire LPN with everything inside it: one scan moves the whole tree and leaves one inventory movement per balance, so the ledger balances. It isn't moved if part of it is reserved for an order. If it's inside another one, the outer one is moved (or you're told to take it out). | yes | yes | yes |  |  |  |  |
| `lpn.nest` | command | Puts one LPN inside another (a carton on its pallet, a pallet in a container). Checks for loops, sizes, location, status and mixing. | yes | yes | yes |  |  |  |  |
| `lpn.print` | command | Prints an LPN's label (barcode; GS1-128 with the SSCC if applicable) on a registered printer. | yes | yes | yes |  |  |  |  |
| `lpn.reopen` | command | Reopens a closed LPN to correct its contents. A shipped or voided LPN isn't reopened. | yes | yes | yes |  |  |  |  |
| `lpn.unnest` | command | Takes an LPN out of the one that contains it (the carton comes off the pallet). It's left loose in the same location. The outer one can't be closed. | yes | yes | yes |  |  |  |  |
| `movement.correct` | command | Corrects a data entry error: reverses the original movement and, if given, records the correct one. It's reported as human error, not as a shortage. Outside the correction window or above the threshold it requires approval. | yes | yes | yes |  |  |  |  |
| `replenish.confirm` | command | Confirms a replenishment (or move) task by scanning the destination. | yes | yes | yes |  |  |  |  |
| `replenish.generate` | command | Checks pick locations below their minimum and creates replenishment tasks from storage. Empty ones go out as urgent. Warns about those with nowhere to replenish from. | yes | yes |  |  |  |  |  |
| `replenish.rule_set` | command | Defines the minimum, maximum and (optional) quantity per case of an item in a picking location. | yes | yes |  |  |  |  |  |
| `replenish.short` | command | Reports that the replenishment source doesn't have what was expected: moves what is there, closes the task, requests a count of the source and looks for another source for what's missing. | yes | yes | yes |  |  |  |  |
| `replenish.urgent` | command | Urgent replenishment of a pick location (for example, it went empty during picking): fills to the maximum even if it hasn't dropped below the minimum, and the task goes out with high priority. | yes | yes |  |  |  |  |  |

### Floor tasks

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `task.assign` | command | Assigns a task to a person. | yes | yes |  |  |  |  |  |
| `task.cancel` | command | Cancels an open task (doesn't move inventory). | yes | yes |  |  |  |  |  |
| `task.claim` | command | You take a task: it's assigned to you. (covers: `task.claim`, `task.next`) | yes | yes | yes |  |  |  |  |
| `task.release` | command | You release a task so someone else can take it. | yes | yes | yes |  |  |  |  |

### Outbound: orders, waves, picking, packing and shipping

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `label.print` | command | Prints a box's label on a registered printer. | yes |  |  |  |  |  |  |
| `order.allocate` | command | Reserves inventory for an order according to the configured strategy. | yes | yes |  |  |  |  |  |
| `order.cancel` | command | Cancels an order that hasn't shipped: releases reservations and tasks; what was already picked goes back to its location with restock tasks. | yes | yes |  |  |  |  | yes |
| `order.create` | command | Rotation and minimum shelf life a customer requires: its own strategy (FIFO, FEFO, LIFO, FMFO, LOT), minimum days of life and minimum percentage of remaining life (for example 75 = the product must arrive with 3/4 of its life). Empty = uses the setting. (covers: `customer.rotation_set`, `order.create`) | yes | yes |  |  |  |  | yes |
| `order.customer_policy_set` | command | Defines what a customer accepts: overpick percentage, shortage decision and whether it accepts substitutes. Blank = the general setting is used. | yes | yes |  |  |  |  |  |
| `order.release` | command | Continuous release without a wave: takes open orders by priority, allocates inventory and creates their picking tasks right away. | yes | yes |  |  |  |  |  |
| `order.resolve_shortage` | command | Resolves an order's lines that didn't get enough inventory: tries to allocate again and, for whatever is still short, applies the decision (ship partial, backorder or cancel the line). | yes | yes |  |  |  |  |  |
| `order.substitute_set` | command | Registers (or archives) an allowed substitute for an item, optionally only for one customer. | yes | yes |  |  |  |  |  |
| `pack.add` | command | Puts what was scanned into the carton; checks that it belongs to the order and has already been picked. With piece-by-piece packing, each scan is one piece. | yes | yes | yes |  |  |  |  |
| `pack.close` | command | Closes the box. If the weight is entered, it's compared against the expected weight (items + box) with the configured tolerance. | yes | yes | yes |  |  |  |  |
| `pack.finish` | command | Finishes packing an order with blind verification: everything picked must be scanned into closed cartons. If anything is missing or extra, it says what. | yes | yes | yes |  |  |  |  |
| `pack.move` | command | Repack: moves pieces from one carton to another of the same order (both open). | yes | yes | yes |  |  |  |  |
| `pack.nest` | command | Puts a carton on an open pallet (or leaves it loose if no pallet is given). Checks what can be combined on the pallet (order, customer and stop), which layer it goes on, that what's below can bear the stacking and that heavy items go at the bottom. | yes | yes | yes |  |  |  |  |
| `pack.open` | command | Opens a box or pallet to pack an order. A box can go on top of a pallet from the same order. | yes | yes | yes |  |  |  |  |
| `pack.remove` | command | Takes pieces out of an open carton (partial unpacking). The previous line is left voided in the history. | yes | yes | yes |  |  |  |  |
| `pack.reopen` | command | Reopens a closed carton or pallet (for example, to correct its contents). A shipped carton isn't reopened. | yes | yes | yes |  |  |  |  |
| `pack.suggest` | command | Suggests which catalog cartons to pack an order's picked goods in: by volume, dimensions and weight, without mixing temperatures or incompatible hazard classes, with what ships alone in its own carton and the packing order (heavy at the bottom, fragile on top). Changes nothing. | yes | yes | yes |  |  |  |  |
| `pack.unpack` | command | Unpacks a whole box (open or closed): its contents go back to picked but not packed, and the box is canceled. | yes | yes | yes |  |  |  |  |
| `pick.confirm` | command | Confirms what was picked by scanning location and item; moves it to the staging zone. Accepts another lot if it meets the strategy, and overpicks within tolerance. | yes | yes | yes |  |  |  |  |
| `pick.damaged` | command | Damaged item in the location: moves it to damaged status (same place, so quality can decide), releases that part and reallocates it from other inventory. | yes | yes | yes |  |  |  |  |
| `pick.from_alternate` | command | Picks from a location other than the allocated one (with a reason): moves the reservation to that location and confirms the pick. | yes | yes | yes |  |  |  |  |
| `pick.location_empty` | command | The picker arrives and the location is empty: creates a count of the location, reallocates this task and the others that pointed there from another location, and if there's none left, applies the shortage decision. | yes | yes | yes |  |  |  |  |
| `pick.rotation_override` | command | Allocates a lot outside the rotation to an order line (for example, the customer accepts a shorter-dated lot or a lot with damaged packaging has to go out). Requires a reason and the pick.rotation_override permission; it's recorded in the log. It doesn't bypass holds or the minimum shelf life. | yes | yes |  |  |  |  |  |
| `pick.short` | command | Reports a short pick: takes what's there, releases the rest, requests a count of the location, looks for another location and, if there's none left, applies the shortage decision. | yes | yes | yes |  |  |  |  |
| `pick.substitute` | command | Picks a registered substitute item when the original is short, if the owner and the customer allow it. The original is covered on the line and the substitute goes on a new linked line. | yes | yes | yes |  |  |  |  |
| `pick.undo` | command | Undoes a pick (due to a picker error): returns the quantity from staging to its location with an audited reverse movement, and the task goes back to pending. | yes | yes | yes |  |  |  |  |
| `printer.register` | command | Registers a network label printer (ZPL, port 9100). | yes |  |  |  |  |  |  |
| `shipment.ship` | command | Ships picked orders: takes the inventory out of the warehouse and sends an event (for example EDI 945). | yes | yes |  |  |  |  |  |
| `wave.cancel` | command | Cancels or breaks up a wave: releases reservations, cancels its pending tasks, returns what was already picked with restock tasks and frees the orders for another wave. | yes | yes |  |  |  |  |  |
| `wave.plan` | command | Groups open orders into a wave by criteria or a wave template. To see first what would come out, use wave.preview. | yes | yes |  |  |  |  |  |
| `wave.preview` | command | Preview of a wave before releasing it: orders, lines, units, expected shortages and tasks by zone. It simulates planning and release and undoes everything; nothing changes. | yes | yes |  |  |  |  |  |
| `wave.release` | command | Releases a wave: allocates inventory and creates the picking tasks in travel order. If the wave calls for replenishment first, it creates the replenishment tasks first and waits for them to finish. | yes | yes |  |  |  |  |  |
| `wave.template_set` | command | Creates or updates a wave template: saved criteria (owner, customer, carrier, priority, days, cutoff time), method and staging location. | yes | yes |  |  |  |  |  |

### Truck loading

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `load.assign` | command | Assigns orders to a stop on the load, by order number or by scanning one of their containers. An order travels complete on a single load. Checks the vehicle's capacity. | yes | yes |  |  |  |  |  |
| `load.cancel` | command | Cancels a load that hasn't left. Its orders and containers are freed for another load (they stay in staging). If something was already on board, it requires approval. | yes | yes |  |  |  |  |  |
| `load.change_dock` | command | Changes the load's dock door (for example, the truck moved to another door). What's already loaded stays on board. | yes | yes |  |  |  |  |  |
| `load.change_vehicle` | command | Changes the vehicle (type, capacity, trailer or license plate). If containers were already on board, they're left to be scanned again into the new vehicle. | yes | yes |  |  |  |  |  |
| `load.close` | command | Closes the load with its seal number. If containers are missing it won't close, except a partial close with a reason and someone else's approval. | yes | yes |  |  |  |  |  |
| `load.create` | command | Plans a load: carrier, vehicle with its capacity, trailer or license plate, dock door, departure window and stops. | yes | yes |  |  |  |  |  |
| `load.reopen` | command | Reopens a closed load that hasn't left yet. The seal is considered broken (it stays in the history). Requires a reason and approval. | yes | yes |  |  |  |  |  |
| `load.scan` | command | Loads a container (carton or pallet) onto the truck by scanning it. Rejects containers from another load, not ready or duplicated, and checks the stop sequence. | yes | yes | yes |  |  |  |  |
| `load.ship` | command | Ships a closed load: calls order shipping for each stop and owner, and sends the per-stop details (EDI 856). | yes | yes |  |  |  |  |  |
| `load.start` | command | Starts loading a truck on the scanner: scan the load and the dock door it's at. | yes | yes | yes |  |  |  |  |
| `load.stop_add` | command | Adds a stop (delivery) to the load. The sequence is the delivery order: 1 is delivered first. | yes | yes |  |  |  |  |  |
| `load.stop_resequence` | command | Changes the delivery order of the stops. Only before containers are loaded, because it changes what goes all the way in. | yes | yes |  |  |  |  |  |
| `load.unassign` | command | Removes an order from the load (with a reason). If it already has containers loaded on the truck, they must be unloaded first. | yes | yes |  |  |  |  |  |
| `load.unload_container` | command | Unloads a container that was already loaded (partial unload). Who, when and why are recorded. | yes | yes | yes |  |  |  |  |
| `load.update` | command | Changes the carrier, driver, departure window or notes of a load that hasn't left. | yes | yes |  |  |  |  |  |

### Yard and dock doors

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `dock.schedule` | command | Schedules a dock appointment. Rejects time conflicts at the same dock door. | yes | yes |  |  |  |  |  |
| `dock.update` | command | Marks an appointment as arrived, completed, canceled or no-show. | yes | yes |  |  |  |  |  |
| `yard.area_create` | command | Creates a yard area: entry, exit, parking, empties or washout. | yes | yes |  |  |  |  |  |
| `yard.check_in` | command | Gatehouse check-in: records the equipment, driver, license plate and seal; links it to its appointment (which becomes active) and assigns it a slot. If something doesn't add up (no appointment, off-schedule, different seal), it's left waiting or on hold depending on the settings. | yes | yes |  | yes |  |  |  |
| `yard.check_out` | command | Exit through the gatehouse. Loaded equipment only leaves with its load closed and the seal recorded (the one read must match); empty equipment leaves without a seal. It doesn't leave if it's on hold or if its appointment is still active. | yes | yes |  | yes |  |  |  |
| `yard.correct_location` | command | Corrects where a piece of equipment is when the system has it somewhere else (data entry error or unrecorded move). It's logged with a reason. | yes | yes |  | yes |  |  |  |
| `yard.door_block` | command | Blocks a door (damaged ramp, cleaning, maintenance). Cancels the moves headed to it. | yes | yes |  |  |  |  |  |
| `yard.door_set` | command | Sets up or changes a dock door: direction (inbound, outbound or both) and whether it's refrigerated. The door is an existing dock location. | yes | yes |  |  |  |  |  |
| `yard.door_unblock` | command | Releases a blocked door. | yes | yes |  |  |  |  |  |
| `yard.hold` | command | Holds equipment (inspection, documents, questionable seal): it doesn't go to a door or leave until it's released. | yes | yes |  |  |  |  |  |
| `yard.load_update` | command | Link to truck loading: the loads module reports the load number and whether it's open (loading) or closed (closed). When it closes, the equipment is marked as loaded. | yes | yes |  |  |  |  |  |
| `yard.mark_no_shows` | command | Marks as "no-show" the pending appointments whose time plus the grace period has passed (to run at the end of each shift or as a scheduled job). | yes | yes |  |  |  |  |  |
| `yard.move_cancel` | command | Cancels a pending move and releases the reserved destination. | yes | yes |  |  |  |  |  |
| `yard.move_claim` | command | The yard driver takes a move: it's assigned to them and their time starts counting. | yes | yes |  | yes |  |  |  |
| `yard.move_confirm` | command | The yard driver confirms a move by scanning the equipment, where they picked it up and where they left it. Rejects occupied or blocked doors; if the destination isn't the task's, asks for a reason. (covers: `yard.move_confirm`, `view.yard_my_moves`) | yes | yes |  | yes |  |  |  |
| `yard.move_release` | command | The yard driver releases a move so someone else can take it. | yes | yes |  |  |  |  |  |
| `yard.move_request` | command | Creates a task for the yard driver: move a piece of equipment to a door or a slot. With toDoorCode="auto" it suggests the right free door (direction, refrigerated, the one for its appointment). | yes | yes |  |  |  |  |  |
| `yard.release` | command | Releases equipment that's waiting or on hold (for example, after checking the seal) so it can go to a door. | yes | yes |  |  |  |  |  |
| `yard.seal_record` | command | Records the seal: verify = compares the one read with the one on record (if it doesn't match, holds it); apply = new seal when loading finishes; remove = cut to unload; broken = arrived broken (holds it). | yes | yes |  | yes |  |  |  |
| `yard.set_load_state` | command | Changes whether the equipment is loaded or empty (for example, when unloading is finished). | yes | yes |  |  |  |  |  |
| `yard.slot_archive` | command | Archives a yard slot. Not allowed if it has equipment or a move headed to it. | yes | yes |  |  |  |  |  |
| `yard.slot_create` | command | Creates slots in a yard area (one or several codes). A slot can't have the same name as a warehouse location. | yes | yes |  |  |  |  |  |

### Returns, VAS and kits

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `disposal.create` | command | Destroys damaged, quarantined or on-hold inventory. Always requires someone else's approval and leaves evidence (method, witness and reference number). | yes | yes |  |  |  |  |  |
| `kit.bom_set` | command | Defines a kit's bill of materials. If it already had one, that one is archived and this becomes the new version. | yes | yes |  |  |  |  |  |
| `kit.build` | command | Builds kits: consumes the bill-of-materials components from the station and produces the kit. Each consumption and each production is an immutable movement. | yes | yes | yes |  |  |  |  |
| `kit.order_cancel` | command | Cancels a kit order even if it's half done: what was built stays, and the components left at the station go back to available. | yes | yes |  |  |  |  |  |
| `kit.order_create` | command | Creates a kit (kit) or dekit (dekit) order at a station. When building, checks that there are enough components and lists the shortages. | yes | yes |  |  |  |  |  |
| `kit.stage` | command | Takes a component to the kitting station. It stays on hold (it isn't allocated to orders). It doesn't accept lots held by quality. | yes | yes | yes |  |  |  |  |
| `kit.unbuild` | command | Breaks down kits: consumes the kit from its location and produces its components as available at the station. | yes | yes | yes |  |  |  |  |
| `kit.unstage` | command | Returns a component from the station to a location, available again (corrects a wrong or leftover component). | yes | yes | yes |  |  |  |  |
| `return.receive` | command | Receives a customer return and decides where it goes: restock, quarantine or damaged. | yes | yes | yes |  |  |  |  |
| `rma.cancel` | command | Cancels an RMA for which nothing has been received yet. | yes | yes |  |  |  |  |  |
| `rma.close` | command | Closes an RMA even if goods are still to arrive. It can't be closed with uninspected pieces. Issues the result for the refund. | yes | yes |  |  |  |  |  |
| `rma.create` | command | Authorizes a customer return (RMA) against its original order: items, quantities and reason. Outside the return window it requires approval. | yes | yes |  |  |  |  |  |
| `rma.extend` | command | Extends the validity of an expired or expiring RMA (who and why are recorded in the audit log). | yes | yes |  |  |  |  |  |
| `rma.inspect` | command | Decides where returned pieces go: restock as available, recondition (creates VAS work), return to supplier, destroy (with evidence and someone else's approval) or leave in quarantine. | yes | yes | yes |  |  |  |  |
| `rma.receive_close` | command | Finishes receiving a return (the RMA stays open if goods or inspection are still missing). | yes | yes | yes |  |  |  |  |
| `rma.receive_line` | command | Receives a returned piece or quantity against the RMA. Validates item, quantity, serial number and expiration date; it stays in quarantine until inspected. | yes | yes | yes |  |  |  |  |
| `rma.receive_open` | command | Opens a return receipt at the returns table or dock door by scanning the RMA. Without an RMA, only if the warehouse allows it. | yes | yes | yes |  |  |  |  |
| `rtv.cancel` | command | Cancels a return to supplier; if something was already picked, it goes back to the given location with the same status. | yes | yes |  |  |  |  |  |
| `rtv.create` | command | Creates a return-to-supplier order with what's being returned (by default it's taken from quarantine, damaged or on hold). | yes | yes |  |  |  |  |  |
| `rtv.pick` | command | Picks what's being returned to the supplier from its location (quarantine, damaged or on hold) to the shipping table. It keeps its status: it's never mixed with available stock. | yes | yes | yes |  |  |  |  |
| `rtv.ship` | command | Ships the return to the supplier: takes what was picked out of the warehouse and emits "rtv.shipped" so purchasing can claim the credit note. | yes | yes |  |  |  |  |  |
| `rtv.unpick` | command | Corrects a wrong RTV pick: returns what's on the shipping table to a location, with the same status. | yes | yes |  |  |  |  |  |
| `vas.apply_defaults` | command | Adds to an order the value-added services its customer always requests (setting vas.order_defaults). | yes | yes |  |  |  |  |  |
| `vas.instruction_add` | command | Adds a value-added service to an order or one of its lines (labeling, relabeling, gift wrapping, light assembly). Blocks packing until it's done. | yes | yes |  |  |  |  |  |
| `vas.task_cancel` | command | Cancels a VAS task (for example, the customer no longer wants it). A reconditioning task isn't canceled: it's finished with its result. | yes | yes |  |  |  |  |  |
| `vas.task_complete` | command | Records what's finished on a VAS task. On an order, VAS can only be done on what's already picked. When refurbishing, indicate whether it's fit (restock) or not (scrap). | yes | yes | yes |  |  |  |  |
| `vas.task_start` | command | You take a VAS task: it's assigned to you and in progress. | yes | yes | yes |  |  |  |  |

### Labor (times and productivity)

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `labor.indirect_log` | command | The supervisor records a person's indirect time with a start and end (for example, a shift meeting no one clocked). It can't overlap another record for the same person. | yes | yes |  |  |  |  |  |
| `labor.indirect_start` | command | You start indirect time (meeting, cleaning, waiting...) with its reason. It stays open until you finish it. | yes | yes | yes | yes |  |  |  |
| `labor.indirect_stop` | command | You end your open indirect time. | yes | yes | yes | yes |  |  |  |
| `labor.indirect_void` | command | Voids an indirect time record entered by mistake (it isn't deleted: it's voided with a reason). | yes | yes |  |  |  |  |  |
| `labor.standard_archive` | command | Removes the current standard for a task type (its tasks are left as "no standard"). | yes | yes |  |  |  |  |  |
| `labor.standard_set` | command | Sets the standard for a task type in a warehouse: fixed seconds per task, per unit and per location visited. The previous one is kept for history. | yes | yes |  |  |  |  |  |

### Catalogs: warehouses, locations, items, owners and partners

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `hazard.incompatibility_set` | command | Removes an incompatibility between two hazard classes. (covers: `hazard.incompatibility_clear`, `hazard.incompatibility_set`) | yes |  |  |  |  |  |  |
| `item.archive` | command | Archives items with no inventory. Many at once require approval. | yes |  |  |  |  |  |  |
| `item.barcode_add` | command | Adds a barcode to an item, tied to a unit (each, case, pallet). | yes |  |  |  |  |  |  |
| `item.create` | command | Creates an item with its controls (lot, serial number, expiration), units and barcodes. | yes |  |  |  |  |  | yes |
| `item.family_assign` | command | Assigns a family (department, family or subfamily) to one or more items. Its rules and groups are inherited. | yes |  |  |  |  |  |  |
| `item.handling_set` | command | Physical handling of an item: fragile (goes on top, never under something heavy) and "ships in its own box" (isn't mixed with anything). Stacking, orientation and TI×HI go in the units of measure (item.uom_set). | yes |  |  |  |  |  |  |
| `item.uom_set` | command | Creates or changes an item packaging unit (inner, case, pallet) with its factor, dimensions, weight and barcode. For the case: how many cases it can hold on top (0 = don't stack) and "this side up". For the pallet: cases per layer (TI) and layers (HI). | yes |  |  |  |  |  |  |
| `item.update` | command | Changes an item's description, class, weight, dimensions, temperature, hazard class, controlled flag, variable weight or attributes. | yes |  |  |  |  |  |  |
| `item_class.create` | command | Creates an item class; it can hang from another class (hierarchy). | yes |  |  |  |  |  |  |
| `location.archive` | command | Archives empty locations. Many at once require approval. (covers: `location.archive`, `rack.archive`) | yes |  |  |  |  |  |  |
| `location.create` | command | Creates a location with its hierarchy (aisle, rack, level, position), physical type, dimensions, capacities and restrictions. | yes |  |  |  |  |  |  |
| `location.generate` | command | Generates locations in series by ranges (aisles x racks x levels x positions) with a configurable name mask, optional serpentine travel sequence and the same attributes for all of them. Those that already exist are skipped. (covers: `location.generate`, `rack.create`, `view.location_generate_preview`) | yes |  |  |  |  |  |  |
| `location.slot_set` | command | Removes an item's fixed slot in a location (and its replenishment rule, if it has one). (covers: `location.slot_clear`, `location.slot_set`) | yes |  |  |  |  |  |  |
| `location.update` | command | Creates or changes an aisle: clear width, length and the largest equipment that travels it. Warns if the width is less than the equipment's reference width. (covers: `aisle.set`, `location.merge_compartments`, `location.subdivide`, `location.update`) | yes |  |  |  |  |  |  |
| `location.update_many` | command | Changes the same attributes on several locations: by list of codes, by zone or by aisle. | yes |  |  |  |  |  |  |
| `location_type.create` | command | Creates a location type (for example selective rack, floor, refrigerated). | yes |  |  |  |  |  |  |
| `owner.archive` | command | Archives an owner with no inventory. Always requires approval. | yes |  |  |  |  |  |  |
| `owner.create` | command | Creates an inventory owner (a customer in a 3PL or the company itself). | yes |  |  |  |  |  |  |
| `partner.create` | command | Creates a supplier, customer or carrier. | yes |  |  |  |  |  |  |
| `warehouse.archive` | command | Archives an empty warehouse. Always requires someone else's approval. | yes |  |  |  |  |  |  |
| `warehouse.create` | command | Creates a warehouse. | yes |  |  |  |  |  |  |
| `warehouse.update` | command | Records the building's dimensions: length, width, clear height, usable area and floor load capacity. (covers: `warehouse.dimensions_set`, `warehouse.update`) | yes |  |  |  |  |  |  |
| `zone.create` | command | Creates a zone within a warehouse. | yes |  |  |  |  |  |  |

### Administration and security

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `apikey.create` | command | Creates an API key with minimum permissions. The key is shown only once. | yes |  |  |  |  |  |  |
| `apikey.revoke` | command | Revokes an API key immediately. | yes |  |  |  |  |  |  |
| `apikey.rotate` | command | Rotates an API key: creates a new one with the same permissions and keeps the old one alive for only a few hours so it can be swapped without interrupting service. | yes |  |  |  |  |  |  |
| `approval.decide` | command | Approves or rejects someone else's request. On approval, the command runs right then. | yes | yes |  |  |  |  |  |
| `audit.verify` | special | It's checked by the code in `http/app.ts`. | yes |  |  |  | yes |  |  |
| `custom_field.archive` | command | Archives a custom field: it's no longer requested or shown. Its values are kept and come back if it's defined again. | yes |  |  |  |  |  |  |
| `custom_field.define` | command | Creates or changes a custom field on an entity (item, location, order...): type, whether it's required and allowed values. | yes |  |  |  |  |  |  |
| `custom_field.set_values` | command | Enters or corrects custom fields on an existing record (for example an LPN or an order line). A blank value removes it, unless it's required. | yes | yes |  |  |  |  |  |
| `me.device_input` | query | What your devices (ring scanner, scale, RFID reader) sent to your scanner in the last few minutes, after the last id you've already seen. | yes | yes | yes | yes | yes | yes |  |
| `me.labor` | query | Your own performance by shift (each person sees only their own). | yes | yes | yes | yes | yes | yes |  |
| `me.mfa_begin` | command | Generates a TOTP secret to turn on the second factor with an authenticator app. If it was already on, it asks for the current code. | yes | yes | yes | yes | yes | yes |  |
| `me.mfa_confirm` | command | Confirms the second factor with the code from the app. | yes | yes | yes | yes | yes | yes |  |
| `me.set_accessibility` | command | Saves your accessibility preferences (contrast, font, sound, vibration, voice and session warning). It only changes how your screen looks and sounds. | yes | yes | yes | yes | yes | yes |  |
| `me.set_ai_provider` | command | Choose your AI provider and model for the assistant (only if your organization allows it). Blank = the organization's. | yes | yes | yes | yes | yes | yes |  |
| `me.set_language` | command | Saves your language to your account: it follows you to any device, web or RF gun. null = use the platform's. Not allowed if your administrator set it for you. | yes | yes | yes | yes | yes | yes |  |
| `me.view` | query | Your user, permissions and scope. (covers: `view.me`, `view.view_prefs`, `view.rf_speed`, `view.theme`, `view.rf_flows`, `view.command_texts`, `view.my_accessibility`, `view.my_command_failures`) | yes | yes | yes | yes | yes | yes |  |
| `me.view_pref` | command | Archives a saved view (it stops showing; it isn't deleted). A role's views can only be archived by administrators. (covers: `view_pref.archive`, `view_pref.save`) | yes | yes | yes | yes | yes | yes |  |
| `role.upsert` | command | Archives a role no one uses anymore. Not allowed if it still has users. (covers: `role.archive`, `role.copy`, `role.upsert`) | yes |  |  |  |  |  |  |
| `security_alert.resolve` | command | Marks a security alert as reviewed. | yes |  |  |  |  |  |  |
| `setting.clear` | command | Removes a setting from a level so it goes back to inheriting from the level above. | yes |  |  |  |  |  |  |
| `setting.set` | command | Returns a setting to the value it had before a change in the history. The rollback is audited too. (covers: `setting.revert`, `setting.set`) | yes |  |  |  |  |  |  |
| `user.archive` | command | Disables a user and closes their sessions. Requires approval. | yes |  |  |  |  |  |  |
| `user.create` | command | Creates a user with their roles and scope (warehouses and owners). | yes |  |  |  |  |  |  |
| `user.reset_password` | command | Assigns a temporary password; the user must change it when signing in. | yes |  |  |  |  |  |  |
| `user.set_language` | command | Sets one person's language (null = follow the platform's). With bloquear = true, they can no longer change it. | yes |  |  |  |  |  |  |
| `user.set_roles` | command | Replaces a user's roles. | yes |  |  |  |  |  |  |
| `user.set_scope` | command | Defines which warehouses and owners a user has access to. | yes |  |  |  |  |  |  |
| `user.unfreeze` | command | Releases a user frozen for security, after reviewing the alert. | yes |  |  |  |  |  |  |

### Integrations and migration

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `import.apply` | command | Applies an already validated batch. The inventory load is approved by someone else. | yes | yes |  |  |  |  |  |
| `import.create` | command | Saves a column mapping (template column → file column) to reuse it. Each change is a new version. (covers: `import.column_map_save`, `import.create`, `view.import_plan`, `view.import_column_maps`, `view.import_reconciliation`, `view.import_batches`, `view.import_rows`) | yes | yes |  |  |  |  |  |
| `import.revert` | command | Rolls back an applied batch without deleting anything: returns inventory, archives items or locations and cancels orders. | yes | yes |  |  |  |  |  |
| `integration.reprocess` | command | Processes a failed message again with the current mapping (for example, after correcting the mapping or setting up the item). | yes | yes |  |  |  |  |  |
| `mapping.install_x12_defaults` | command | Installs ready-made mappings for EDI 940 (outbound order) and 943 (advance ship notice). | yes |  |  |  |  |  |  |
| `mapping.publish` | command | Publishes a new version of the mapping from a message type to a command. Earlier versions are kept. (covers: `mapping.publish`, `mapping.test`) | yes |  |  |  |  |  |  |
| `webhook.deactivate` | command | Stops sending a subscription's notifications. | yes |  |  |  |  |  |  |
| `webhook.subscribe` | command | Notifies an external system when something happens (for example order.shipped). Notifications are signed. | yes |  |  |  |  |  |  |

### Reports, 3PL billing and AI

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `ai.propose` | command | Turns an assistant proposal into an approval request for someone else (production with ai.prod_confirmation = "aprobacion"). | yes | yes |  |  |  |  |  |
| `billing.rate_set` | command | Sets a rate for a 3PL customer from a given date. Previous rates don't change what's already been billed. | yes |  |  |  |  |  |  |
| `billing.run` | command | Calculates the charges for a period for a customer. It can run several times: what's already billed isn't repeated. (covers: `billing.run`, `view.billing`) | yes | yes |  |  |  |  |  |
| `report.anomalies` | query | Flags unusual adjustments by person and location (more than 3 deviations from the average). | yes | yes |  |  | yes |  |  |
| `report.archive` | command | Archives a saved report (it stops showing; it isn't deleted). | yes | yes |  |  | yes |  |  |
| `report.forecast` | query | Daily demand forecast per item (exponential smoothing) and suggested reorder point. | yes | yes |  |  | yes |  |  |
| `report.kpis` | query | Warehouse metrics: fulfillment, on time, inventory accuracy, dock-to-stock time and shrinkage. | yes | yes |  |  | yes |  |  |
| `report.labor` | query | Performance per person and shift: standard time earned versus actual time worked (%), indirect time by reason and unrecorded time. | yes | yes |  |  | yes |  |  |
| `report.productivity` | query | Productivity per person: tasks, units and average minutes per task. | yes | yes |  |  | yes |  |  |
| `report.run` | query | Report builder sources with their columns (including custom fields), filter operators and totals. (covers: `view.report_sources`, `report.run`, `view.reports`) | yes | yes |  |  | yes |  |  |
| `report.save` | command | Saves (or updates) a report builder report with a name and shares it with roles. It's validated against the allowed list before saving. | yes | yes |  |  | yes |  |  |
| `report.slotting` | query | Suggests which items to move closer: what's picked most should be in the nearest locations. | yes | yes |  |  | yes |  |  |

### Queries (read only)

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `view.abc` | query | ABC classification of items by units picked. | yes | yes |  |  | yes |  |  |
| `view.adjust_reasons` | query | Adjustment reason catalog (the warehouse's replace the organization's). | yes | yes |  |  | yes |  |  |
| `view.adjustments` | query | Adjustments and count differences with reason, category and value. Adjustments reversed by mistake are flagged and don't count toward the net. | yes | yes |  |  | yes |  |  |
| `view.ai_chat_log` | query | Assistant log: questions, tools used, proposals, confirmations, results and blocks (what the server stopped). Without the audit permission you only see your own. | yes | yes |  |  | yes |  |  |
| `view.api_keys` | query | API keys (without the secret). | yes | yes |  |  | yes |  |  |
| `view.approvals` | query | Approval requests within your scope (warehouses and owners), plus the ones you requested. | yes | yes |  |  | yes |  |  |
| `view.asn` | query | Details of an expected document. | yes | yes |  |  | yes |  |  |
| `view.asns` | query | Expected documents (ASNs, purchase orders, transfers) with receiving progress. | yes | yes | yes |  | yes |  | yes |
| `view.audit` | query | Audit log. | yes | yes |  |  | yes | yes |  |
| `view.carton_types` | query | Container type catalog: boxes, totes, cages, pallets and containers, with dimensions, weights and where they come from. | yes | yes |  |  | yes |  |  |
| `view.consolidation` | query | Suggests consolidating: the same item, lot and owner spread across several storage locations with little inventory. Proposes moving the smaller one into the larger one, if it fits. | yes | yes |  |  | yes |  |  |
| `view.count_accuracy` | query | Inventory record accuracy (IRA): accurately counted lines over counted lines, accuracy in units and in value, by warehouse, zone or person who counted. | yes | yes |  |  | yes |  |  |
| `view.count_calendar` | query | Count program calendar: each item's ABC class, last count, next date and whether it's due. | yes | yes |  |  | yes |  |  |
| `view.count_plans` | query | Count plans with their progress, differences and whether they freeze locations. | yes | yes |  |  | yes |  |  |
| `view.count_results` | query | Results of a count plan. | yes | yes |  |  | yes |  |  |
| `view.count_review` | query | Count differences awaiting approval in the warehouse, with their value. | yes | yes |  |  | yes |  |  |
| `view.custom_fields` | query | Defined custom fields, by entity, with how many records have a value. (covers: `view.custom_fields`, `view.custom_values`, `view.custom_field_check`) | yes | yes |  |  | yes |  |  |
| `view.disposals` | query | Inventory destructions with their evidence and approval. | yes | yes |  |  | yes |  |  |
| `view.dock_schedule` | query | Dock door schedule for one day. | yes | yes |  | yes | yes |  |  |
| `view.endpoints` | query | Registered external systems. | yes | yes |  |  | yes |  |  |
| `view.flows` | query | Scanner flows for the Designer: where each one comes from (built-in, organization or warehouse), its published version, whether there's a newer draft and its editable definition. (covers: `view.flows`, `view.flow_versions`, `view.flow_doc`, `view.flow_catalog`, `view.macros`, `view.macro_versions`) | yes | yes |  |  | yes |  |  |
| `view.holds` | query | Active holds (or all of them) with what they hold and who placed or released them. | yes | yes |  |  | yes |  |  |
| `view.inbox` | query | Received messages with their status, to review and reprocess. | yes | yes |  |  | yes |  |  |
| `view.inbox_message` | query | Details of a message: original body, translated input and result. | yes | yes |  |  | yes |  |  |
| `view.inspections` | query | Inbound quality inspections. | yes | yes |  |  | yes |  |  |
| `view.inventory` | query | Inventory balances with filters. | yes | yes | yes |  | yes |  | yes |
| `view.item_classes` | query | Item classes with their parent class. | yes | yes |  |  | yes |  |  |
| `view.item_families` | query | Departments, families and subfamilies with their parent and how many items they have. | yes | yes |  |  | yes |  |  |
| `view.items` | query | Item catalog. (covers: `view.items`, `view.hazard_incompatibilities`, `view.item_packaging`, `view.item_storage_profile`) | yes | yes | yes |  | yes |  |  |
| `view.kit_boms` | query | Current bills of materials for kits. | yes | yes |  |  | yes |  |  |
| `view.label` | query | A box's label in ZPL (Zebra printers) or data to print as PDF from the browser. | yes | yes | yes |  | yes |  |  |
| `view.labor_indirect` | query | Indirect time entries for a period, with reason and minutes. | yes | yes |  |  | yes |  |  |
| `view.labor_standards` | query | Current labor standards (or the previous ones too) for a warehouse. | yes | yes |  |  | yes |  |  |
| `view.load` | query | Details of a load: stops, orders, containers (loaded or pending), weight and capacity. | yes | yes | yes |  | yes |  |  |
| `view.load_documents` | query | Load documents to print: manifest, bill of lading and loading list for the forklift driver (HTML and text). | yes | yes | yes |  | yes |  |  |
| `view.loads` | query | Loads in a warehouse with their loading progress. | yes | yes | yes |  | yes |  |  |
| `view.location_safety` | query | Checks, without moving anything, whether a quantity of an item can go into a location under all the rules (capacity, rack load and safety standards). It tells which physical unit goes in (piece, case or pallet and its dimensions), the location's height and level, the rule that rejects it (if any), whether it allows an exception and warnings about missing data. | yes | yes |  |  | yes |  |  |
| `view.locations` | query | A warehouse's locations with their occupancy, attributes and blocks. (covers: `view.locations`, `view.location_tree`, `view.location_detail`, `view.location_locks`, `view.warehouse_layout`, `view.warehouse_occupancy`) | yes | yes | yes |  | yes |  |  |
| `view.lookup` | query | Tells what a scanned code is: location, item, lot or LPN. (covers: `view.lookup`, `view.rf_scan`) | yes | yes | yes |  | yes |  |  |
| `view.lpn` | query | An LPN's tree: which LPN it's part of, what it holds inside (each level with its detail by item, lot, expiration date, serial number, owner and quantity), its dimensions and weight, and its history (structure and inventory movements). | yes | yes | yes |  | yes |  |  |
| `view.lpn_label` | query | An LPN's label in ZPL and its preview (SVG) to print from the browser. | yes | yes | yes |  | yes |  |  |
| `view.lpns` | query | List of a warehouse's LPNs: by location, status, type or part of the code, with how many pieces and LPNs each one holds. | yes | yes | yes |  | yes |  |  |
| `view.mapping_diff` | query | Differences between two versions of a mapping: which fields were added, removed or changed. | yes | yes |  |  | yes |  |  |
| `view.mappings` | query | Mappings published by endpoint and message type. | yes | yes |  |  | yes |  |  |
| `view.movements` | query | Movement ledger, with corrections linked to their original. | yes | yes |  |  | yes |  |  |
| `view.my_tasks` | query | Tasks assigned to you or that you can take, in route order. | yes | yes | yes |  | yes |  |  |
| `view.order` | query | Details of an order with lines, allocations and boxes. | yes | yes | yes |  | yes |  | yes |
| `view.orders` | query | Outbound orders with their progress. | yes | yes | yes |  | yes |  | yes |
| `view.owners` | query | Inventory owners. | yes | yes |  |  | yes |  |  |
| `view.packing_list` | query | An order's packing list (for printing): boxes, pallets and their contents with lots and serial numbers. | yes | yes | yes |  | yes |  |  |
| `view.pallet_pattern` | query | An item's pallet pattern on a pallet type: cases per layer (TI), layers (HI), pieces per full pallet, height and weight, trimmed by the maximum height and weight and by what the case can bear on top. | yes | yes | yes |  | yes |  |  |
| `view.pallet_plan` | query | Proposed build of outbound pallets for one or more orders (one stop): full pallets per item with their TI×HI and mixed pallets with heavy items at the bottom and fragile items on top, checked against the limits of the pallet type, the warehouse and the customer. | yes | yes |  |  | yes |  |  |
| `view.partners` | query | Suppliers, customers and carriers. | yes | yes |  |  | yes |  |  |
| `view.processes` | query | System processes for the designer: where each one comes from (built-in, organization or warehouse), its published version, whether there's a newer draft, its editable definition, the built-in catalog (what's required, the minimum order and what has a real effect) and the documentation with its diagram. (covers: `view.processes`, `view.process_versions`) | yes | yes |  |  | yes |  |  |
| `view.putaway_preview` | query | Putaway preview: where each thing in a receipt (or in a document before receiving it) would go, and why. | yes | yes |  |  | yes |  |  |
| `view.putaway_suggestion` | query | Suggests a location to put away an item and explains why. | yes | yes |  |  | yes |  |  |
| `view.receipt` | query | Details of a receipt with its lines, inspections and putaway tasks. | yes | yes |  |  | yes |  |  |
| `view.receipt_discrepancies` | query | Receiving discrepancies and investigations (shortages, overages, refusals, unknown items, damage, arrivals). | yes | yes |  |  | yes |  |  |
| `view.receipts` | query | The warehouse's receipts. | yes | yes | yes |  | yes |  |  |
| `view.receiving_board` | query | Receiving supervisor dashboard: open receipts, pending documents, discrepancies, inspections and putaway. | yes | yes |  |  | yes |  |  |
| `view.replenish_rules` | query | Replenishment rules with current balance, what's pending in tasks and whether it's below the minimum. | yes | yes |  |  | yes |  |  |
| `view.return_pending` | query | Returned pieces awaiting inspection, with their flags (expired, damaged, unknown serial number). | yes | yes | yes |  | yes |  |  |
| `view.rma` | query | Details of an RMA: authorized lines, what was received, inspections and result. | yes | yes | yes |  | yes |  |  |
| `view.rmas` | query | Customer returns (RMA) with their receiving and inspection progress. | yes | yes | yes |  | yes |  |  |
| `view.roles` | query | Roles and permissions. (covers: `view.roles`, `view.permission_catalog`, `view.role_users`) | yes | yes |  |  | yes |  |  |
| `view.rotation_overrides` | query | Log of lots picked or allocated outside the configured rotation, with the reason and who authorized it. | yes | yes |  |  | yes |  |  |
| `view.rtvs` | query | Return-to-vendor orders with their progress. | yes | yes | yes |  | yes |  |  |
| `view.rule` | query | Details of a custom rule: current definition, versions and what it did most recently. | yes | yes |  |  | yes |  |  |
| `view.rule_catalog` | query | Rule language catalog: hook points, fields with their operators, actions and templates. The guided editor uses it. | yes | yes |  |  | yes |  |  |
| `view.rule_events` | query | Custom rules log: warnings, blocks, what a rule in test would have done, evaluation failures and captured data. | yes | yes |  |  | yes |  |  |
| `view.rules` | query | Custom rules with their status, version, scope and what they've done in the last 7 days. Includes the rules written in code (read only). | yes | yes |  |  | yes |  |  |
| `view.safety_exceptions` | query | A warehouse's safety exceptions: who authorized them, why, how many times they were used and whether they're still in effect. | yes | yes |  |  | yes |  |  |
| `view.security_activity` | query | Sensitive activity in the last few minutes against its alert thresholds (settings, archives, permissions, exports, failed sign-ins). | yes | yes |  |  | yes |  |  |
| `view.security_alerts` | query | Security alerts. | yes | yes |  |  | yes |  |  |
| `view.settings` | query | A setting's change history at a level: who, when, previous value and new value. (covers: `view.setting_history`, `view.settings`) | yes | yes |  |  | yes |  |  |
| `view.station_weight` | query | A scale's latest weight (for example, the one at the packing table or for receiving by weight), in kg, and whether it was stable. | yes | yes | yes |  | yes |  |  |
| `view.storage_groups` | query | Storage groups with their category, preferred zones and how many items, classes and families they're assigned to. (covers: `view.storage_groups`, `view.storage_group_members`, `view.storage_group_matrix`, `view.storage_group_restrictions`, `view.storage_conflicts`) | yes | yes |  |  | yes |  |  |
| `view.substitutes` | query | Allowed substitutes by item (and customer). | yes | yes |  |  | yes |  |  |
| `view.tasks` | query | A warehouse's tasks. | yes | yes | yes |  | yes |  |  |
| `view.transfer` | query | Details of a transfer by line. | yes | yes |  |  | yes |  |  |
| `view.transfers` | query | Transfers where the warehouse is the source or destination, with units sent, received and in transit. | yes | yes |  |  | yes |  |  |
| `view.users` | query | Users, roles and security status. | yes | yes |  |  | yes |  |  |
| `view.vas_tasks` | query | Value-added services (VAS) tasks with their order and progress. | yes | yes | yes |  | yes |  |  |
| `view.warehouses` | query | Warehouses in your scope. | yes | yes | yes |  | yes | yes | yes |
| `view.wave_detail` | query | Details of a wave: orders, shortages, tasks by zone and picking exceptions. | yes | yes |  |  | yes |  |  |
| `view.wave_templates` | query | A warehouse's wave templates. | yes | yes |  |  | yes |  |  |
| `view.waves` | query | Picking waves with their progress. | yes | yes |  |  | yes |  |  |
| `view.webhooks` | query | Notification subscriptions and their latest deliveries. | yes | yes |  |  | yes |  |  |
| `view.work_order` | query | Details of a kit order: components required, at the station, consumed and returned. | yes | yes | yes |  | yes |  |  |
| `view.work_orders` | query | Kit assembly and disassembly orders with their progress. | yes | yes | yes |  | yes |  |  |
| `view.yard` | query | Yard map: areas with their slots, doors with their status (free, occupied, reserved, blocked) and what's at the gatehouse. | yes | yes |  | yes | yes |  |  |
| `view.yard_alerts` | query | Yard alerts: long stays, detention running, no-show appointments, held and waiting, wrong equipment at the door, equipment at a door other than its appointment's, appointment finished with the equipment still at the door, and doors blocked by equipment. | yes | yes |  | yes | yes |  |  |
| `view.yard_equipment` | query | Equipment in the yard (or also equipment that already left) with stay, free time and detention minutes. | yes | yes |  | yes | yes |  |  |
| `view.yard_history` | query | Yard log: arrival, moves, seals, holds and departure of a piece of equipment (or of the whole yard). | yes | yes |  | yes | yes |  |  |
| `view.yard_moves` | query | Yard moves: pending (by priority) or recently completed. | yes | yes |  | yes | yes |  |  |
| `view.zones` | query | A warehouse's zones. | yes | yes |  |  | yes |  |  |

### Other (carton)

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `carton.type_set` | command | Registers or updates a container type in the catalog (carton, tote, cage, pallet or container): inner dimensions (for pallets: deck length and width and empty pallet height), maximum weight, empty weight, maximum loaded height and where the dimensions come from. | yes |  |  |  |  |  |  |

### Other (command_text)

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `command_text.publish` | command | Changes a command's label, description or help as people see it in the app (text only, no HTML or links). The command's name and what it does don't change. Each change is a new version. (covers: `command_text.publish`, `command_text.rollback`) | yes |  |  |  |  |  |  |

### Other (device)

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `device.io` | command | The device confirms (ok) or rejects (with a reason) an order. Only the POST /api/devices/commands/:id/ack route uses it. (covers: `device.command_ack`, `device.commands_take`, `device.event`, `device.say`) | yes |  |  |  |  |  |  |
| `device.manage` | command | Archives a device: its token stops working instantly and its pending orders are canceled. Nothing is deleted. (covers: `device.archive`, `device.dispatch_robots`, `device.expire_commands`, `device.register`, `device.rotate_token`, `device.test`, `device.update`) | yes |  |  |  |  |  |  |
| `device.resolve` | command | Closes a device exception (failed divert, expired order, robot error) with what was done. | yes | yes |  |  |  |  |  |
| `device.view` | query | Registered devices with their status, last signal, last weight, pending orders and open exceptions. Never shows tokens. (covers: `view.devices`, `view.device_activity`, `view.device_command`, `view.device_exceptions`) | yes | yes |  |  |  |  |  |

### Other (endpoint)

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `endpoint.archive` | command | Disables an external system: it stops accepting its messages. | yes |  |  |  |  |  |  |
| `endpoint.create` | command | Registers an external system (ERP, store, EDI partner) that sends or receives messages. | yes |  |  |  |  |  |  |

### Other (environment)

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `environment.compare` | query | Compares a configuration package against this environment: new, changed (before and after), only in destination, and conflicts. No dry run; the route POST /api/environment/compare and `pnpm entorno:comparar` also dry-run each change. | yes |  |  |  |  |  |  |
| `environment.export` | query | This environment's configuration and master data as a code-based package (no ids, tokens or personal data) to take to another environment. Sections: roles, duenos, clases, familias, tipos_ubicacion, almacenes, zonas, ubicaciones, articulos, grupos_almacenaje, grupos_asignaciones, compatibilidad, campos_personalizados, ajustes, reglas_propias, plantillas_ola, equipos, vistas_por_rol, disenos. | yes |  |  |  |  |  |  |

### Other (flow)

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `flow.edit` | command | Saves a scanner flow as a draft (new version). It isn't saved if it has errors; warnings are noted for review when publishing. | yes |  |  |  |  |  |  |
| `flow.publish` | command | Publishes a version of an RF scanner flow: from then on the scanner uses it in that warehouse (or across the whole organization) and its documentation is regenerated. If there are warnings, they must be accepted. It may require approval (setting flows.publish_requires_approval). (covers: `flow.publish`, `flow.rollback`) | yes |  |  |  |  |  |  |
| `flow.validate` | command | Dry run of a flow: walks through it with test data like the scanner would and tests the destination command without saving anything (dryRun). Tells you which screens would show and what the server would answer. (covers: `flow.rehearse`, `flow.validate`) | yes |  |  |  |  |  |  |

### Other (item_family)

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `item_family.create` | command | Archives a family. Not allowed if it has active subfamilies or assigned items: reassign them first. (covers: `item_family.archive`, `item_family.create`, `item_family.update`) | yes |  |  |  |  |  |  |

### Other (macro)

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `macro.edit` | command | Saves a composite command (macro) as a draft, in a new version. It isn't saved if it has errors. (covers: `macro.save_draft`, `macro.validate`) | yes |  |  |  |  |  |  |
| `macro.publish` | command | Publishes a version of a compound command (macro): from then on it can be run with macro.run. If there are warnings, they must be accepted. It may require approval (flows.publish_requires_approval). (covers: `macro.publish`, `macro.rollback`) | yes |  |  |  |  |  |  |
| `macro.run` | command | Runs a published composite command (macro): calls its steps in order inside a single transaction (if one fails, nothing is left half done). Each step checks the permissions of whoever runs it. With a dry run (dryRun) nothing is saved. | yes |  |  |  |  |  |  |

### Other (pallet)

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `pallet.rule_set` | command | Pallet limits a customer or carrier requires: pallet type, maximum height and weight (pallet included) and whether it accepts mixed pallets. They're checked when the pallet is closed, along with those of the pallet type and the warehouse; the strictest one wins. | yes | yes |  |  |  |  |  |

### Other (process)

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `process.edit` | command | Saves a system process as a draft (new version). It isn't saved if it has errors; warnings are noted for review when publishing. A draft doesn't change anything in operations. | yes |  |  |  |  |  |  |
| `process.publish` | command | Publishes a version of a system process in a warehouse or across the whole organization: stages and triggers with a real effect are read from then on and its documentation is regenerated. If there are warnings, they must be accepted. It may require approval (setting flows.publish_requires_approval). (covers: `process.publish`, `process.rollback`) | yes |  |  |  |  |  |  |
| `process.validate` | command | Reviews a system process (receiving, putaway, counting, picking and shipping…) before saving it: required stages, order, commands and roles, conditions, approvals, triggers, events with no consumer and conflicts with settings and custom rules. Returns problems, diagram and what has a real effect. Saves nothing. | yes |  |  |  |  |  |  |

### Other (rack)

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `rack.set_load_data` | command | Enters the data from a rack manufacturer's plate: load per beam pair (the same or one per level), bay load, frame load, plate brand and serial number. Rack locations without a maximum weight take their level's, split among its positions. | yes |  |  |  |  |  |  |

### Other (rule)

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `rule.create` | command | Creates a custom rule (it starts as a draft). It has conditions and actions from a closed catalog; it's validated when saved. (covers: `rule.create`, `rule.create_from_template`) | yes |  |  |  |  |  |  |
| `rule.revert` | command | Returns a rule to an earlier version in one step. Nothing is deleted: it saves a new version identical to the chosen one. | yes |  |  |  |  |  |  |
| `rule.set_status` | command | Changes a rule's status: in test (only reports what it would do), active, paused, archived or back to draft. Turning on a blocking rule may require someone else's approval. | yes |  |  |  |  |  |  |
| `rule.simulate` | command | Tests a rule without turning it on: against a hand-written case and/or against real data (latest movements, commands, receipts, open orders or open tasks). It tells who it would affect and what would change. It undoes everything at the end; nothing changes. | yes |  |  |  |  |  |  |
| `rule.update` | command | Changes a custom rule. Each change saves a new version; the previous one is kept so you can go back to it. If the rule is active and blocks, it may require approval. | yes |  |  |  |  |  |  |

### Other (safety_exception)

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `safety_exception.grant` | command | A supervisor authorizes, with a reason, that a policy safety standard (heavy items up high by height or level, stacking height, missing data) doesn't stop moves into a location: for one item or any, for a few hours and a number of uses. Physical limits (rack load, the location's weight or volume, not fitting, equipment weight by height) have no exception. | yes | yes |  |  |  |  |  |
| `safety_exception.revoke` | command | Withdraws a safety exception before it expires or is used. It stays in the audit log with its reason. | yes | yes |  |  |  |  |  |

### Other (storage_group)

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `storage_group.assign` | command | Assigns a group to an item, class or family (the levels below inherit it), or with mode=exclude removes it from a level that would inherit it. (covers: `storage_group.assign`, `storage_group.unassign`) | yes |  |  |  |  |  |  |
| `storage_group.create` | command | Archives a group: it stops applying in rules, restrictions and inheritance (they stay in the history). (covers: `storage_group.archive`, `storage_group.create`, `storage_group.update`) | yes |  |  |  |  |  |  |
| `storage_group.restrict` | command | Restricts a zone or location by group: only = accepts only items from these groups (for example, the dry side of a shelf), deny = doesn't accept items from this group. Applies to every movement and to suggested putaway. (covers: `storage_group.restrict`, `storage_group.unrestrict`) | yes |  |  |  |  |  |  |
| `storage_group.rule_set` | command | Removes a compatibility rule between two groups in a scope; the rule from the more general scope applies again, if there is one. (covers: `storage_group.rule_clear`, `storage_group.rule_set`) | yes |  |  |  |  |  |  |

### Other (support)

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `support.resolve` | command | Marks an error group as resolved, with a note. If the error happens again, the group reopens on its own. | yes |  |  |  |  | yes |  |
| `support.view` | query | Recent errors grouped by fingerprint (same error, same place): how many times, first and last time, sample trace code, command or screen, user and message. (covers: `view.errors`, `view.trace`) | yes |  |  |  |  | yes |  |

### Other (x)

| Permission | Type | What it allows | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `x` | special | It's checked by the code in `docs/referencia.ts`. | yes |  |  |  |  |  |  |
