<!-- fuente: docs/procesos/entradas.md 11d0ae567a04 -->
# Inbound: receiving, quality and putaway

[Español](../../procesos/entradas.md) · **English** · [简体中文](../../zh-CN/procesos/entradas.md) · [日本語](../../ja/procesos/entradas.md) · [Português](../../pt-BR/procesos/entradas.md) · [Deutsch](../../de/procesos/entradas.md)

Process document for almacen-abierto's inbound block. It's written
the way an implementation consultant would leave it after mapping the process
on the floor: what happens at a real dock door, what goes wrong, who fixes it and what gets
configured. At the end there's the gap matrix against the code and what's still
pending.

The whole design is our own. The public sources in section 6 were used only
to check the catalog of processes and exceptions.

---

## 1. Roles

| Role | What they do in inbound | Typical permissions in almacen-abierto |
|---|---|---|
| Receiver / dock operator | Opens the receipt, scans, enters lot, expiration date, serial number, temperature and damage; refuses at the dock; receives unknown items | `receipt.receive_line`, `receipt.open`, `receipt.close` (`operator` role) |
| Forklift driver / putaway operator | Takes what was received to its location; reports if it's full; leaves it unfinished | `putaway.confirm` (`operator` role) |
| Receiving supervisor | Closes with a shortage, approves exceptions, resolves discrepancies and investigations, reviews and releases putaway | `asn.*`, `receipt.*`, `approval.decide` (`supervisor` role) |
| Quality (QA) | Rules on held goods: approves, rejects or partial; sends to return | `receipt.inspection_decide`, `receipt.return_to_vendor` (today inside `receipt.*`; can be given to a dedicated quality role) |
| Purchasing / master data | Creates purchase orders and items; handles shortages and unknown items | `asn.create`, `item.create` |
| External systems (ERP, EDI) | Send ASNs, purchase orders and transfers | `integration` role (`asn.create`) |

Four-eyes rule: anything that goes beyond a policy (over-receiving, an unexpected
item, short shelf life, unloading without an appointment, correcting someone else's work) is
approved by someone other than the person who requested it.

---

## 2. Process catalog and variants

### 2.1 Expected documents

| Process | Variant | How it's done | Command |
|---|---|---|---|
| Advance ship notice (ASN) | From the supplier, via EDI/API/import; with lines by lot and expiration date, and optionally with each pallet's label (LPN/SSCC) | What's coming is recorded | `asn.create` (`docKind: asn`) |
| Purchase order without an ASN | A supplier that doesn't send a notice (common in stores, spare parts, small suppliers) | It's received against the PO | `asn.create` (`docKind: purchase_order`) and `receipt.open` with `poNumber` |
| Transfer between warehouses | The origin warehouse ships and the destination receives | Hook: the transfers block calls `asn.expect_transfer`; on close `transfer.received` is emitted with the differences | `asn.expect_transfer`, `receipt.open` with `transferNumber` |
| Blind receiving | No document (convenience stores, direct deliveries, route returns) | The receipt is opened without a number | `receipt.open` without a document |
| Cancellation | The document won't arrive anymore | Only if receiving hasn't started | `asn.cancel` |

### 2.2 Receiving at the dock

1. **Truck arrival.** The document's appointment is looked up. Result: on time,
   late, early or no appointment. The appointment is marked "arrived". If the policy requires it,
   unloading without an appointment needs approval.
2. **Opening** at a dock door (a receiving-type location).
3. **Entry per line:** by piece, by case (unit of measure or the case
   barcode) or by full pallet (one scan of the LPN label
   receives every line the ASN announces for that pallet).
4. **Automatic check** of each line (see exceptions).
5. **Into inventory** at the dock with an immutable movement, and the
   putaway task is created with its suggested location and the reason.
6. **Closing the receipt.** If everything has arrived, the document is closed. If
   something is missing, the document stays "in receiving" for another delivery (partial
   receipts over several visits) or for the supervisor to close it with a shortage.
7. **Closing the document.** Each shortage and overage is recorded as a
   discrepancy and notified by event (`asn.discrepancies`) to purchasing, to the
   supplier or to the origin warehouse.

### 2.3 Quality

- **Inspection hold (QA hold):** what's received goes into quarantine
  status and an inspection is created (`INS-000001`). The policy is configured per
  item, class, owner, warehouse or organization, and per supplier.
- **Sampling:** a percentage (rounded up, minimum 1) or a fixed quantity.
- **Decision:** approved (everything to available and to putaway), rejected (everything to
  damaged or to on hold for return) or partial (some of each).
- **Return to supplier:** takes the rejected goods out of the warehouse with an outbound
  movement with reason `return_to_vendor`.
- **Holds by exception:** temperature out of range or short shelf life,
  when the warehouse is configured that way, also create an inspection with their reason.

### 2.4 Directed putaway

Order in which the location is looked for:

1. **By status:** damaged or on hold goes to returns or quarantine; quarantine
   goes to quarantine. Never to storage.
2. **Same pallet together:** whatever comes on the same LPN goes to the same destination.
3. **ABC velocity:** zones per class A, B or C (`abc_class` attribute or
   units picked in 90 days).
4. **Normal strategy** (already existed): the item's fixed location, consolidate
   with the same item/lot, the first empty one in route order (the
   closest), any with capacity; with preferred zones per item or class.
5. **Overflow:** if there's no room, to the warehouse's overflow location, with a
   warning. If there's no overflow either, the task is left without a destination and a warning is raised.

Variants: one-step putaway; two-step (intermediate zone and then final);
full-pallet putaway with one scan; immediate or manual release
(the supervisor reviews the preview, changes destinations and releases).

### 2.5 Cross-docking at receiving

When something available that an open order is waiting for is received, the response includes the
candidate orders (`crossdock`). The supervisor or operator sends it straight to
staging with `crossdock.direct` (yard block). It can be turned off per level.

---

## 3. Exceptions (what goes wrong on the floor) and how they're handled

| # | Exception | What the system does | Who resolves it | Setting |
|---|---|---|---|---|
| E1 | Over-receiving | Within the tolerance it's received; on close it's recorded as an "overage". Above the tolerance: requires approval or is refused | Supervisor approves | `inbound.over_receipt_tolerance_pct`, `inbound.over_receipt_action` |
| E2 | Under-receiving | The document stays in receiving; the supervisor closes it with a shortage; each shortage is recorded and `asn.discrepancies` is emitted | Supervisor, purchasing | — |
| E3 | Item not on the document | Refused (by default), requires approval or is accepted with an open discrepancy | Supervisor | `inbound.unexpected_item_action` |
| E4 | Unknown item (not set up) | `receipt.receive_unknown`: it's held in the pending location with a placeholder item `DESCONOCIDO` and an investigation is opened. It's closed by identifying it (reclassifies it to the real item and creates its putaway) or by returning it | Supervisor, master data | `inbound.unknown_item_location` |
| E5 | Barcode that won't scan | The SKU is typed in (`keyed`); an open discrepancy is left for relabeling or a claim. It can be prohibited per item. On RF it's flagged automatically when the SKU wasn't scanned | Receiver, supervisor | `inbound.allow_keyed_entry` |
| E6 | Missing lot or expiration date | Not received until they're entered | Receiver | The item's controls |
| E7 | Expired product | Not received; recorded as a refusal at the dock | Receiver | — |
| E8 | Shelf life below the minimum | Refused, held for quality or requires approval | Supervisor/quality | `inbound.min_shelf_life_days`, `inbound.short_shelf_life_action` |
| E9 | Lot different from the one announced | Received, with an open discrepancy to review with the supplier | Supervisor | — |
| E10 | Duplicate serial number, missing, or more than one piece per serial number | Not received, with a message saying where the repeated serial number is | Receiver | The item's serial number control |
| E11 | Damaged goods | The damaged quantity is separated with a reason, goes in with damaged status, goes to returns and counts on the document (received and damaged) | Receiver, supervisor | — |
| E12 | Temperature missing or out of range | Without a temperature it isn't received; out of range it's refused or held for quality | Receiver, quality | `inbound.require_temperature`, `inbound.temperature_range_c`, `inbound.temperature_out_of_range_action` |
| E13 | Refusal at the dock | `receipt.refuse`: it doesn't go into inventory, a discrepancy is left with a reason and it counts as refused on the document | Receiver | — |
| E14 | Late arrival, early, or no appointment | It's recorded and `receipt.arrival_exception` is emitted; without an appointment it can require approval | Supervisor | `inbound.appointment_policy`, `inbound.arrival_tolerance_minutes` |
| E15 | Line received wrong (quantity, item, lot, expiration date, serial number) | `receipt.correct_line`: reversal with a human error movement, the line is voided with a reason and the correct one is received; the document is adjusted. Outside the window or someone else's requires approval. What's already been put away isn't corrected from here | Receiver / supervisor | `inventory.correction_window_hours`, `inventory.adjust_approval_threshold_units` |
| E16 | A whole receipt entered by mistake | `receipt.void` (already existed) with approval; now it also cancels inspections and closes investigations | Supervisor | — |
| E17 | Pallet with a repeated label | An LPN with inventory somewhere else can't be reused | Receiver | — |
| E18 | Suggested location full or occupied | `putaway.report_full` suggests another and records it; the operator can also scan a different one with a reason, and the system checks that the location type is valid for that status | Putaway operator | — |
| E19 | No location available | Goes to overflow and warns (`putaway.overflow`); with no overflow, the task has no destination and there's a warning (`putaway.no_location`) | Supervisor | `inbound.putaway_overflow_location` |
| E20 | Operator leaves the task unfinished | `putaway.pause` with a reason: what's done stays done, what's left becomes free for someone else | Putaway operator | — |
| E21 | Putaway of held goods split into two places | Prevented: held goods go to one location in full so quality can find them | Putaway operator | — |
| E22 | Decision while putaway is unfinished | Prevented until the putaway is finished | Quality | — |

---

## 4. Configuration (multi-level)

All of them are adjusted with `setting.set` at the level that applies (item, class,
owner, warehouse or organization) and are shown in Settings.

| Setting | Default | What it's for |
|---|---|---|
| `inbound.over_receipt_tolerance_pct` | 0 | Over-receiving tolerance |
| `inbound.over_receipt_action` | approve | Above the tolerance: approve or reject |
| `inbound.unexpected_item_action` | reject | Item not on the document |
| `inbound.min_shelf_life_days` | 0 | Minimum shelf life to receive |
| `inbound.short_shelf_life_action` | reject | Reject, hold or approve |
| `inbound.require_temperature` | false | Ask for temperature |
| `inbound.temperature_range_c` | (empty) | Acceptable range |
| `inbound.temperature_out_of_range_action` | reject | Reject or hold |
| `inbound.allow_keyed_entry` | true | Allow typing if it won't scan |
| `inbound.appointment_policy` | warn | Arrivals without an appointment |
| `inbound.arrival_tolerance_minutes` | 30 | "On time" window |
| `inbound.receive_to_quarantine` | false | Everything goes in on hold (already existed; now it creates an inspection) |
| `inbound.qa_inspection` | not required | Inspection per item, class, owner, warehouse |
| `inbound.qa_inspection_by_supplier` | [] | Inspection and sample per supplier |
| `inbound.unknown_item_location` | (dock) | Where unknown items are left |
| `inbound.crossdock_mode` | suggest | Offer cross-docking |
| `inbound.putaway_strategy`, `inbound.putaway_zone_codes` | — | Normal strategy (already existed) |
| `inbound.putaway_abc_zones` | {} | Zones by velocity |
| `inbound.putaway_overflow_location` | (empty) | Overflow |
| `inbound.putaway_two_step`, `inbound.putaway_staging_location` | false | Two-step putaway |
| `inbound.putaway_release` | immediate | Manual release by supervisor |

### How it ends up for each type of operation

- **Convenience store / shopping center (in-store receiving):** almost everything
  arrives without an ASN. Blind receiving or a purchase order; `appointment_policy: none`;
  `putaway_release: immediate`; putaway straight to the shelf with a fixed location;
  temperature range for dairy and frozen goods; minimum shelf life per class.
- **Distribution warehouse:** ASN via EDI with an LPN per pallet; appointments with
  `appointment_policy: warn` or `approve`; tolerance per class; putaway by
  ABC, two steps in large buildings, overflow configured.
- **3PL:** all of the above per owner (client). Inspection per supplier,
  manual putaway release for sensitive clients.
- **Pharmacy / food:** mandatory inspection per class with a percentage
  sample, minimum shelf life with a hold, temperature range with a
  hold for quality, return to supplier.

Proof that these scenarios work: `apps/server/test/entradas.test.ts`
(29 cases) and the demo simulator for the five industries (`test/demo.test.ts`).

---

## 5. Events emitted

`asn.created`, `receipt.arrival_exception`, `receipt.discrepancy` (each
record), `receipt.refused`, `receipt.unknown_item`, `receipt.line_corrected`,
`receipt.closed` (now with `documentStatus`), `asn.discrepancies`,
`transfer.received`, `inspection.created`, `inspection.decided`,
`inbound.returned_to_vendor`, `putaway.overflow`, `putaway.no_location`,
`putaway.released`.

---

## 6. Public sources consulted

Only to check the catalog; no text or screens were copied.

1. Hopstack, *Warehouse Receiving Process: Steps, Best Practices & Optimization Guide* — receiving types and dock exceptions (OS&D, codes, serial numbers, temperature). https://www.hopstack.io/blog/improve-the-warehouse-receiving-process
2. SPS Commerce, *HEAR Framework: How Warehouse Receiving Actually Works* — dependence on the ASN and document errors. https://www.spscommerce.com/community/articles/hear-framework-how-warehouse-receiving-actually-works
3. Racklify, *Warehouse Putaway: Choose Locations, Confirm Moves and Handle Exceptions* — directed, fixed and flexible putaway; full location, overflow, label that won't scan. https://racklify.com/encyclopedia/warehouse-putaway-choose-locations-confirm-moves-and-handle-exceptions/
4. Extensiv, *Understanding Directed Putaway Logic* — rule order, mixing items/lots, what happens with no location. https://help.extensiv.com/en_US/3pl-warehouse-manager-inventory-management/understanding-directed-putaway-logic
5. Microsoft Learn, *Quality acceptance sampling* — sample by quantity or percentage, quality orders. https://learn.microsoft.com/en-us/dynamics365/supply-chain/inventory/quality-acceptance-sampling
6. iFactory, *Incoming Inspection Process with AI Sampling and Skip Lots* — sampling plans, rules per supplier, decisions and returns. https://ifactoryapp.com/quality-control-management/incoming-inspection-process-ai-sampling-skip-lots
7. Racklify, *How to Check Minimum Remaining Shelf Life at Retail Delivery* — minimum shelf life on receipt. https://racklify.com/encyclopedia/how-to-check-minimum-remaining-shelf-life-at-retail-delivery/
8. Government of Victoria (Australia), *Receiving food deliveries* — receiving temperature and refusing unsafe deliveries. https://dofoodsafely.health.vic.gov.au/index.php/en/component/topics/section/receiving-food-deliveries

---

## 7. Gap matrix

**Before** status = base branch (original `inbound.ts`). **After** status = this
branch. Evidence: a test in `apps/server/test/entradas.test.ts` (unless stated
otherwise), a command or a screen.

| Process / exception | Before | After | Evidence |
|---|---|---|---|
| Receiving against an ASN | Done | Done | `inbound.test.ts` "receives, suggests putaway..." |
| Receiving against a purchase order without an ASN | Missing | Done | "purchase order without an ASN, received by case" |
| Blind receiving | Done | Done | "blind receiving and full pallet" |
| Transfer receiving (hook) | Missing | Done (hook) | "transfer between warehouses"; `asn.expect_transfer`, event `transfer.received` |
| By piece / case (explicit unit of measure) | Partial (case code only) | Done | "purchase order without an ASN..." (uom CAJA and case code; nonexistent unit refused) |
| Full pallet with an LPN in one scan | Missing | Done | `receipt.receive_lpn`; "blind receiving and full pallet" |
| Partial receipts over several visits | Missing (the ASN closed when the first one closed) | Done | "an ASN is received in several partial deliveries" |
| E1 Over-receiving with tolerance and approval | Done (approve only) | Done (approve or reject; overage recorded) | "over-receiving..." |
| E2 Under-receiving and close with shortage + notice | Partial (differences in the event, no record or controlled close) | Done | "close with shortage..."; `asn.close_short` |
| E3 Item not on the ASN | Partial (refusal only) | Done | "item that isn't on the ASN..." |
| E4 Unknown item + investigation | Missing | Done | "unknown item..."; `receipt.receive_unknown`, `receipt.resolve_unknown` |
| E5 Code that won't scan | Missing | Done | "code that won't scan..."; RF flags what was typed |
| E6 Missing lot or expiration date | Done | Done | "missing lot or expiration date..." |
| E7 Expired | Missing | Done | same |
| E8 Shelf life below the minimum | Missing | Done (reject, hold or approve) | same |
| E9 Lot different from the one announced | Missing | Done | "lot different from the one the ASN announces" |
| E10 Duplicate serial number | Partial (generic error after moving) | Done | "duplicate or missing serial number" |
| E11 Damaged with a reason | Missing | Done | "damaged goods..." |
| E12 Temperature out of range | Partial (only requiring entry) | Done | "temperature out of range..." |
| E13 Refusal at the dock | Missing | Done | "refusal at the dock..."; `receipt.refuse` |
| E14 Late arrival or no appointment | Missing | Done | "late arrival, no appointment..." |
| E15 Line correction with an audited reversal | Partial (only voiding everything, or `movement.correct` without adjusting the document or the line) | Done | "correcting a line received wrong..." |
| E16 Void a receipt | Done | Done (plus cleanup of inspections and investigations) | `inbound.test.ts` "voiding a receipt..." |
| E17 Repeated LPN | Missing | Done | "blind receiving and full pallet" |
| Inspection hold (QA hold) | Partial (quarantine with no inspection record) | Done | "hold by class policy..." |
| Sampling per item or class (percentage) | Missing | Done | same |
| Sampling per supplier (fixed quantity) | Missing | Done | "sampling per supplier..." |
| Approved / rejected / partial decision | Missing (manual status change) | Done | same |
| Release, move to damaged, return to supplier | Partial (manual `inventory.change_status`) | Done | same; `receipt.return_to_vendor` |
| Putaway rules editable per level | Partial (fixed, consolidate, empty, zones) | Done | `core/putaway-rules.ts` |
| Preferred zone per class | Done | Done | `inbound.putaway_zone_codes` (existing) |
| Closest empty location | Partial (route order) | Partial (same: route order, no coordinates) | `core/putaway.ts` |
| By ABC velocity | Missing | Done | "ABC velocity..." |
| By status (damaged to returns) | Missing | Done | "damaged goods..." (suggests DEV-01 and refuses storage) |
| Preview before releasing | Partial (suggestion per item) | Done | "preview and manual release..."; Receiving screen |
| Two-step putaway | Missing | Done | "two-step putaway..." |
| Full LPN putaway | Missing | Done | `putaway.confirm_lpn`; "blind receiving and full pallet" |
| E18 Suggested location full / other location validated | Partial (free-text reason, type not validated) | Done | "suggested location full..." |
| E19 No location: overflow and warning | Partial (task with no destination, no warning) | Done | "no location available..." |
| E20 Unfinished task | Partial (`task.release` with no reason) | Done | "the operator leaves the task unfinished..." |
| Cross-docking offered on receiving | Partial (separate query only) | Done | "when receiving something an order is waiting for..." |
| Supervisor screen | Missing | Done | `apps/web/src/pages/Recepcion.tsx`, route `/recepcion`; "the supervisor's board..." |
| RF flows (receive, pallet, refusal, unknown, pallet putaway, inspection) | Partial (receive and put away) | Done | `modules/ui.ts`; "every step of every RF flow is a real field..." |

Test names are written in Spanish in the code; they are quoted here in English.

---

## 8. Pending for another pass (said honestly)

- **Variable weight (catch weight)**: the actual weight is already captured on
  receiving (`actualWeightKg` in `receipt.receive_line`) and checked against the
  nominal weight and its tolerance. Reading it from the GS1-128 label (AI 310n)
  is still missing.
- **Capacity with the actual weight**: the suggestion already checks the
  destination's weight and volume (`core/location-rules.ts`, called from
  `core/putaway.ts`), but with the weight and dimensions from the item master: a
  variable-weight item counts with its nominal weight, not the captured one.
- **A real "closest"** by distance or coordinates: today it's the route
  order (`pick_sequence`).
- **Statistical sampling** (AQL tables, inspection levels, skip lots
  based on supplier history): today it's a percentage or a fixed quantity.
- **Photos and evidence** of damage or of unknown items: there are no attachments.
- **Supplier metrics** (ASN compliance, shortages, damage, chargebacks
  to the supplier): the data is already stored in `receipt_discrepancy`; the report is missing.
- **Labeling** LPNs on receiving (printing the label for the pallet built
  at the dock) and **task interleaving** (putaway and picking on the same trip).
- **Automatic cross-docking** without confirmation, and cross-docking of goods that come on
  pallets: `crossdock.direct` (yard.ts) moves without an LPN, so today it fails with
  goods received with an LPN. The yard block has to fix it.
- **Line correction whose replacement needs approval** (for example, it
  goes over the tolerance): today it's refused with a clear message; what's missing is asking for a
  single approval that covers both things.
- **Appointment policy for blind receipts:** today it's only checked when there's a
  document.
- **The demo simulator** releases quarantine with `inventory.change_status`,
  so it leaves pending inspections in the demo. It should be changed to
  `receipt.inspection_decide` (the simulator's file, outside this block).
- **Investigation tasks:** they live in `receipt_discrepancy` (with a status and an
  owner), not in the `wms.task` queue, so as not to touch the task type `CHECK`
  that other blocks also use. If the queue is unified, they'll be migrated.
