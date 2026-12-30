<!-- fuente: docs/procesos/devoluciones-vas.md d00f342acdf8 -->
# Returns, value-added services (VAS), kits and 3PL billing

[Español](../../procesos/devoluciones-vas.md) · **English** · [简体中文](../../zh-CN/procesos/devoluciones-vas.md) · [日本語](../../ja/procesos/devoluciones-vas.md) · [Português](../../pt-BR/procesos/devoluciones-vas.md) · [Deutsch](../../de/procesos/devoluciones-vas.md)

The "vas" block of almacen-abierto. This document describes the processes as
they play out on the floor, with their exceptions, who does them and what's
configured; then, what the system had before this work, what it has now and
what's missing.

Written from scratch based on implementation experience and the public sources
listed at the end. No text, screens or code from any vendor were copied.

---

## 1. Process catalog

### 1.1 Customer return (RMA)

A return has three moments that almost always happen on different days and are
done by different people: someone **authorizes**, someone **receives** and
someone **inspects and decides**. A WMS that lumps all three into a single entry
(as it was before) forces whoever opens the box to decide the piece's financial
fate, and leaves no trace of what was authorized versus what arrived.

| Step | Role | What happens | Command |
|---|---|---|---|
| Authorize | Customer service or supervisor | The RMA is created with the original order, items, quantities, reason and validity period. No more than what was shipped can be authorized (minus what's already authorized on other RMAs). An authorized serial number must have gone out on that order. | `rma.create` |
| Extend | Supervisor | If the customer is running late, the validity period is extended with a reason (it's recorded in the audit log). | `rma.extend` |
| Receive | Returns operator (RF) | Scans the table and the RMA, then each piece: item, quantity, lot, expiration date, serial number and the condition it arrived in (good condition, open, damaged). It goes into quarantine until inspected. | `rma.receive_open`, `rma.receive_line`, `rma.receive_close` |
| Inspect and decide | Quality inspector (RF or desktop) | By piece or quantity: restock as available, recondition (creates VAS work), return to supplier, destroy or leave in quarantine. | `rma.inspect` |
| Close | Automatic or supervisor | It closes on its own when everything authorized has arrived and been inspected; by hand if the customer didn't send everything. It doesn't close with uninspected pieces. Emits `rma.closed` with the result per item. | `rma.close`, `rma.cancel` |
| Refund | Outside the WMS | Sales or the ERP refunds, replaces or rejects based on the `rma.closed` event. The WMS doesn't handle customer money. | event |

**Variants**

- *With inspection* (pharma, electronics, 3PL): everything goes into quarantine.
- *Without inspection* (convenience store, basic apparel): what arrives in good
  condition goes straight back to available and the putaway is created; what's
  damaged, expired or has an unknown serial number still goes to inspection
  even if the store doesn't inspect.
- *Without an RMA* (parcels that arrive with no paperwork): refused or, if the
  warehouse allows it, a "blind" RMA is created that doesn't close on its own and
  that a supervisor reviews.
- *Without an original order* (over-the-counter returns, consignment): only if
  the setting allows it.

**Floor exceptions and what the system does**

Test names are translated here; in the code they are in Spanish.

| Exception | Behavior | Test |
|---|---|---|
| Arrives without an RMA | Refused with a clear message; with `returns.allow_without_rma` a blind RMA is created with a `SIN_RMA` line. | `returns.test.ts` › without an RMA it's refused… |
| Item that isn't on the RMA | Refused: "set it aside and ask for the RMA to be corrected". | › receives what's authorized… |
| Quantity greater than authorized | Refused, saying how many are left to receive. | › receives what's authorized… |
| Authorizing more than was shipped or an item that wasn't on the order | Refused when the RMA is created. | › it's authorized against the original order… |
| Order not shipped | The return isn't authorized. | › doesn't authorize returning an order that hasn't shipped |
| Outside the return window | The RMA requires someone else's approval (it isn't refused: warranties and key customers are business decisions). | › outside the window it needs the approval… |
| Expired RMA (the goods arrived late) | Receiving is refused; a supervisor extends it with `rma.extend`. | › a closed or expired RMA takes no more |
| Closed or canceled RMA | Receiving is refused. | › a closed or expired RMA… |
| Serial number that didn't leave from this warehouse, that left on another order or that had already come back | Refused, or with `returns.unknown_serial_action = quarantine` it comes in flagged and can't go back to available. | › a serial number that didn't leave from this warehouse… |
| Expired lot | Comes in flagged `expired`; it can't be restocked; it's sent to the supplier or to destruction. | › an expired lot comes in flagged… |
| Lot on hold (recall) | Comes in flagged; it can't be restocked while the hold remains. | (rule in `rma.inspect`) |
| Damaged piece | Comes in as `damaged`; it isn't restocked; it's reconditioned, returned or destroyed. | › restocking returns it to available… a damaged piece doesn't |
| Opened packaging | Restocked or not depending on `returns.restock_opened` (turn it off for pharma and food). | (rule in `rma.inspect`) |
| Inspecting more than is pending | Refused. | › restocking… Only 1 left |
| Closing with uninspected pieces | Refused. | › an RMA with uninspected pieces doesn't close… |
| Canceling an RMA with goods received | Refused: it's closed, not canceled. | › an RMA with goods received isn't canceled |
| Data entry error at receiving or inspection | Corrected with `movement.correct` (reverse movement, human error category). Nothing is deleted. | (existing command) |

### 1.2 Destruction (scrap)

Taking inventory out through destruction is an accounting loss and, in pharma
and food, a regulated act. That's why: **always** someone else's approval,
**always** evidence (method, witness and record number, photo or the destruction
company's certificate), and never from "available" (it's first marked damaged,
so the ledger explains why it left).

| Step | Role | Command |
|---|---|---|
| Destroy a returned piece | Inspector requests, supervisor approves | `rma.inspect` with `disposition: destroy` |
| Destroy damaged, quarantined or held inventory from any source | Supervisor requests, someone else approves | `disposal.create` |
| Look up | Audit | `view.disposals` |

Tested exceptions: without evidence it isn't executed even if approved; the
requester doesn't approve; from available it's refused; the operator doesn't
have the permission; the evidence row is immutable (`returns.test.ts` ›
destroy…).

### 1.3 Return to supplier (RTV)

| Step | Role | What happens | Command |
|---|---|---|---|
| Create | Purchasing or supervisor | Supplier, the supplier's authorization number, reason and lines. Warns (doesn't block) if there isn't enough in quarantine/damaged/hold today. | `rtv.create` |
| Pick | Operator | From quarantine, damaged or hold locations to the shipping table. **Keeps the status**: it never becomes available or mixes with sellable stock. | `rtv.pick` |
| Correct the pick | Supervisor | Returns what was picked to a location with the same status. | `rtv.unpick` |
| Ship | Shipping | It leaves the warehouse (`rtv` movement) and emits `rtv.shipped` so purchasing can claim the credit note. | `rtv.ship` |
| Cancel | Supervisor | If it was already picked, it requires where to return it to. | `rtv.cancel` |

Tested exceptions (`returns.test.ts` › return to supplier): picking from
available is refused; shipping with nothing picked; partial shipping without
authorization; pick correction; shipping an already shipped RTV again; canceling
halfway returns with the same status.

### 1.4 Kits: building and breaking down

| Step | Role | What happens | Command |
|---|---|---|---|
| Bill of materials | Product engineering or 3PL | Components and quantity per kit. Each change creates a version; orders already created keep theirs. Refuses a kit that contains itself, repeated components and cycles. | `kit.bom_set` |
| Kit or dekit order | Supervisor | Kit, quantity and station. When building, it checks availability (not counting lots on hold) and lists shortages. | `kit.order_create` |
| Stage components | Operator (RF) | From their location to the station; there they're **held** so no order takes them. Refuses lots on hold, components that don't belong and too many. | `kit.stage` |
| Correct | Operator | Returns components from the station to available. | `kit.unstage` |
| Build | Operator (RF) | First checks that there's enough of everything (it doesn't consume halfway); then one `kit_consume` movement per component/lot and one `kit_produce` for the kit. | `kit.build` |
| Break down | Operator | Consumes the kit and produces the components (asks for the lot of those that are lot-controlled). | `kit.unbuild` |
| Cancel halfway | Supervisor | What was built stays; what was left at the station goes back to available. | `kit.order_cancel` |

Tested exceptions (`vas.test.ts` › kit building): shortage on creation (with a
list), lot on hold when staging, a component that doesn't belong, too many,
shortage at the station when building (without consuming anything), a lot put on
hold after being staged at the station, halfway cancellation, a finished order
accepts no more, breaking down without a lot.

### 1.5 VAS on orders

Labeling, relabeling, gift wrapping, light assembly. It happens **between
picking and packing**. The typical risk is that the order gets packed and ships
without the service the customer paid for.

| Step | Role | Command |
|---|---|---|
| Add an instruction to an order or a line | Customer service / supervisor | `vas.instruction_add` |
| Services the customer always asks for | Configuration per owner (`vas.order_defaults`) | `vas.apply_defaults` (and automatically on box close) |
| Do the work | VAS operator | `vas.task_start`, `vas.task_complete` |
| Cancel (the customer removed it) | Supervisor | `vas.task_cancel` |
| Recondition returns | VAS operator; decides restock (fit) or scrap (damaged) | `vas.task_complete` with `outcome` |

Tested exceptions (`vas.test.ts` › VAS on orders): VAS for what hasn't been
picked is refused; the box doesn't close with VAS pending (it says which one and
its progress); the customer's default VAS are added on their own and block;
canceling requires supervisor permission; no VAS is added to an order that's
packed or shipped; a reconditioning task isn't canceled (it's finished with its
result so the piece doesn't stay held).

### 1.6 Per-event 3PL billing

In addition to what already existed (unit received, put away, picked, order
shipped, carton packed, unit-day of storage, unit returned):

| Concept | How it's counted |
|---|---|
| `receive_pallet` | Each pallet (LPN) received. |
| `receive_case` | Units received ÷ the factor of the item's smallest case (rounded up). If the item has no case, it doesn't apply. |
| `pick_line` | Each order line picked, from shipped orders. |
| `vas_task` / `vas_unit` | Each finished VAS task / each piece processed. |
| `kit_unit` | Each kit built (breaking down doesn't count as building). |
| `rma_received` | Each RMA with goods received (return handling). |
| `rtv_order` | Each return to supplier shipped. |
| `disposal_unit` | Each piece destroyed. |

Rates per owner with effective dates (`billing.rate_set`); the same activity is
never billed twice. Test: `vas.test.ts` › per-event 3PL billing.

---

## 2. Configuration (multi-level)

| Setting | Default | Levels | What for |
|---|---|---|---|
| `returns.allow_without_rma` | no | org, warehouse, owner | Receive without authorization as a blind RMA. |
| `returns.require_original_order` | yes | org, warehouse, owner | Require a shipped order on the RMA. |
| `returns.window_days` | 30 (0 = no limit) | org, warehouse, owner | Outside the window it requires approval. |
| `returns.rma_valid_days` | 30 | org, warehouse, owner | How long the RMA stays valid for the goods to arrive. |
| `returns.unknown_serial_action` | reject | org … item | Unknown serial number: refuse or flagged quarantine. |
| `returns.inspection_required` | yes | org … item | A store that doesn't inspect. |
| `returns.restock_opened` | yes | org … item | Pharma/food: don't restock opened items. |
| `kit.allow_create_with_shortage` | no | org, warehouse, owner | Create kit orders with shortages (warns). |
| `vas.order_defaults` | empty | org, warehouse, owner | VAS the customer asks for on all their orders. |

New permissions: supervisors have `rma.*`, `rtv.*`, `kit.*`, `vas.*`,
`disposal.*`; operations has receiving and inspecting returns, picking RTVs,
staging/returning components, building and breaking down kits, and working VAS
tasks. Destruction, creating RMAs/RTVs/orders and canceling belong to
supervisors.

## 3. Public sources consulted

1. Microsoft Learn, customer returns process (authorization, reasons, disposition, arrival, quarantine): https://learn.microsoft.com/en-us/training/modules/configure-manage-order-cash-dyn365-supply-chain-mgmt/7-customer-returns
2. Infios, WMS returns processing glossary: https://www.infios.com/en/knowledge-center/glossary/wms-returns-processing
3. Infios, value-added services glossary: https://www.infios.com/en/knowledge-center/glossary/wms-value-added-services
4. Red Stag Fulfillment, return to vendor (RTV) process: https://redstagfulfillment.com/return-to-vendor/
5. Oracle WMS Cloud, kitting process configuration (assembly station, work orders): https://docs.oracle.com/en/cloud/saas/warehouse-management/25d/owmol/configure-kitting-process.html
6. Racklify, 3PL billing concepts (receiving by pallet/case, picking by line, kitting, storage): https://racklify.com/encyclopedia/what-is-3pl-pricing-fee-types-how-theyre-calculated-and-common-line-items/

They were used only to cross-check the catalog of processes and exceptions; the
design, names and text are our own.

## 4. Gap matrix

"Before" status against the base branch (`4703d90`); "after" against this
branch.

| Process / exception | Before | After | Evidence |
|---|---|---|---|
| Return authorization (RMA) | Missing | Meets | `rma.create`; test "it's authorized against the original order" |
| Validate against the original order and shipped quantity | Missing (the order number was optional and not validated) | Meets | same |
| Return outside the window | Missing | Meets (approval) | test "outside the window…" |
| Receiving against an RMA | Partial (`return.receive` without an RMA, one line per command) | Meets | `rma.receive_open/line/close`; RF flow "Receive return" |
| Return without an RMA (allow/refuse) | Missing (always accepted) | Meets | test "without an RMA it's refused…" |
| Item or quantity that doesn't match | Missing | Meets | test "receives what's authorized…" |
| Serial number that didn't leave from this warehouse | Missing | Meets (refusal or quarantine) | test "a serial number that didn't leave…" |
| Expired lot | Missing | Meets | test "an expired lot…" |
| Damaged piece | Partial (damaged status) | Meets (isn't restocked) | test "restocking… a damaged piece doesn't" |
| Closed / expired RMA | Missing | Meets | test "a closed or expired RMA…" |
| Inspection with disposition per piece | Missing (decided at receiving) | Meets | `rma.inspect`; Returns screen; RF flow "Inspect return" |
| Restock | Partial | Meets | test "restocking returns it to available…" |
| Recondition (creates VAS) | Missing | Meets | test "reconditioning holds the piece…" |
| Destroy with approval and evidence | Missing | Meets | `disposal.create`, `rma.inspect`; destruction tests |
| Quarantine | Partial | Meets | `rma.inspect` |
| Result event for the refund | Partial (`return.received` per piece) | Meets (`rma.closed` per item and disposition) | tests "an expired lot…" and "an RMA… doesn't close…" |
| Return to supplier (RTV) | Missing | Meets | `rtv.*`; RTV tests |
| RTV picking without mixing with available | Missing | Meets | test "picks from hold or damaged…" |
| RTV pick correction / halfway cancellation | Missing | Meets | RTV tests |
| Versioned bill of materials | Missing | Meets | `kit.bom_set`; test "bill of materials" |
| Kit order with shortages | Missing | Meets | test "lists the missing components…" |
| Immutable consumption and production | Missing | Meets | test "builds: consumes components…" |
| Component in a lot on hold | Missing | Meets | tests "stages components…" and "a lot put on hold afterwards…" |
| Cancel halfway returning components | Missing | Meets | test "canceling halfway…" |
| Breaking down (dekit) | Missing | Meets | test "breaks down a kit…" |
| VAS instructions on orders | Missing | Meets | `vas.instruction_add`; VAS work screen |
| VAS blocks packing | Missing | Meets with the hook connected (see §5) | test "blocks closing the box…" |
| Customer's default VAS | Missing | Meets | test "the VAS the customer always asks for…" |
| Billing per pallet, case, line, VAS, kit, RMA, RTV, destruction | Missing | Meets | test "bills pallets and cases received…" |
| Billing per unit returned, storage | Meets | Meets | (existing) |
| Supervisor screens | Missing | Meets | `/devoluciones`, `/trabajo-vas` (added to `pantallas.spec.ts`) |
| RF flows | Missing | Meets | `return_receive`, `return_inspect`, `kit_stage`, `kit_build`; test "every step of the new flows exists…" |

## 5. Pending for another pass (stated honestly)

1. **Connect the packing block in `pack.close`.** `outbound.ts` belongs to
   another block. Today the block works by registering `vasPackCloseGuard` as a
   layer (the tests do this). To make it permanent: at the start of the
   `pack.close` handler, `await assertVasDoneForContainer(ctx, i.containerId)`,
   or in `modules/index.ts`, after registering `vas`,
   `r.extend('pack.close', vasPackCloseGuard)`. Use only one of the two.
2. **Default VAS are applied late.** They're added with `vas.apply_defaults` or
   when trying to close the box. Ideally it would be when the order is created or
   when the wave is released (a hook in `order.create`/`wave.release`, from
   another block).
3. **VAS tasks live in their own table** (`wms.vas_task`), not in the general
   `wms.task` queue. It works and blocks, but they don't appear in "Tasks" or in
   the per-person productivity metric. Unifying them requires extending
   `task.kind` and `view.tasks` (from another block).
4. **Kits:** components aren't reserved when the order is created (only
   availability is checked); no picking tasks to the station are generated
   (they're staged with `kit.stage`); two orders at the same station share a
   component's held balance; serial-controlled kits aren't supported; the kit's
   lot and expiration date are entered by hand (the right thing would be to
   inherit the earliest expiration date of its components); there's no
   component→kit lot genealogy.
5. **Returns:** there's no reason catalog (free text), no A/B/C grading, no
   "return to customer" disposition (rejected warranty), and no replacement
   order generation (left to the ERP via the event). Destruction can't be
   requested from RF (it needs evidence). An RTV isn't built on its own from what
   was inspected as "rtv"; it's created with `rtv.create`. The earlier command
   `return.receive` still exists (it belongs to another block): it would be
   worth replacing it with the RMA flow or keeping it only as a "quick return".
6. **Billing:** `receive_case` is an approximation (the packaging it was scanned
   with isn't saved); there are no monthly minimums, per-VAS-type rates or manual
   charges.
7. **E2E:** Playwright wasn't run locally (it uses a fixed port and database
   shared by the other blocks running at the same time); the new routes are
   already in `pantallas.spec.ts`.
