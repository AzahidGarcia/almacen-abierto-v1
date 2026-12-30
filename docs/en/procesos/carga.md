<!-- fuente: docs/procesos/carga.md f3d0c08f64ef -->
# Truck loading and shipping

[Español](../../procesos/carga.md) · **English** · [简体中文](../../zh-CN/procesos/carga.md) · [日本語](../../ja/procesos/carga.md) · [Português](../../pt-BR/procesos/carga.md) · [Deutsch](../../de/procesos/carga.md)

Block: load planning (load building), physical loading by scanning, closing with a seal, departure, documents and ship notice.

This document is written from the experience of implementing WMSs on the floor: what people do at the dock door, what goes wrong and what the system has to say when it happens. The public sources at the end were used only to cross-check the process; no text, screen or code comes from a vendor.

## 1. Where it lives in the system

- Module `apps/server/src/modules/loads.ts` (`load.*` commands and the queries `view.loads`, `view.load`, `view.load_documents`).
- Printable documents in `apps/server/src/modules/load-documents.ts`.
- Full-load 856 in `apps/server/src/integrations/x12-load.ts`, hooked into the existing X12 856 subscriptions.
- Migration `050_loads.sql`: tables `load`, `load_stop`, `load_order`, `load_container`.
- Screen `apps/web/src/pages/Cargas.tsx` (menu Operations → Loads) and the RF flow "Load truck" in `ui.ts`.
- Tests: `apps/server/test/loads.test.ts`.

Important design decision: **loading doesn't move inventory**. What's packed stays in its staging location until `load.ship` calls `shipment.ship`, which is what takes the inventory out. That way, canceling or reopening a load leaves no movements to reverse, and the ledger still balances.

Second decision: **an order travels complete on a single load and at a single stop**. Assignment is by order (even when it's requested by scanning one of its boxes) because `shipment.ship` ships everything picked for the order; splitting an order between two trucks would leave the inventory wrong. See pending.

## 2. Process catalog

### 2.1 Load planning (load building)

Who: transportation planner or shipping supervisor.

What's entered:
- Load number (automatic `CAR-000001` or the one from the transportation system).
- Carrier, driver.
- Vehicle type: dry van, reefer, flatbed or van, with its weight capacity (kg), volume (m³) and pallet positions. If a limit isn't entered, it isn't checked.
- Trailer number and license plate as text. A free `trailer_id` field is left to link to yard control later.
- Dock door (shipping or staging location).
- Departure window (earliest / latest).
- Stops with their delivery sequence (1 is delivered first). Stops can be added and reordered.

Variants:
- Delivery route with several stops (convenience store, pharmacy, spare parts).
- Full load to a single destination (a customer's distribution center, 3PL).
- Last-mile van with no seal (the seal becomes optional through a setting).
- Planning before picking: open orders are assigned and the weight is estimated from the items' weight; once they're packed, the actual weight of the boxes counts.

Assignment: orders to a stop, by number or by scanning one of their containers. On assignment, weight, volume and positions are recalculated and compared with the vehicle.

Configurable (multi-level, `setting.set`):
- `load.capacity_rule`: `block` (default) or `warn` when the vehicle is exceeded.
- `load.allow_partial_orders`: whether a partially picked order can be loaded (per warehouse or per owner).

Planning exceptions:
| Exception | What the system does |
|---|---|
| Departure window reversed | Refuses: "The departure window ends before it starts." |
| Dock door that isn't for shipping | Refuses. |
| Stop with a repeated sequence | Refuses. |
| Order already on this load or another | Refuses and says which load and stop it's on. |
| Order canceled or already shipped | Refuses. |
| Order with the same number at two owners (3PL) | Asks for it to be assigned by scanning a box. |
| Exceeds weight, volume or positions | Blocks or warns depending on `load.capacity_rule`, with the exact figure ("it weighs 20 kg and the dry van holds 15 kg"). |
| Route change (stop order) | `load.stop_resequence` with a reason; only if nothing is on the truck. |
| Removing an order | `load.unassign` with a reason; if it has boxes on board, they have to be unloaded first. |

### 2.2 Physical loading (scanning)

Who: forklift driver or loader with the scanner; the supervisor handles exceptions.

RF flow "Load truck": scan the load, scan the dock door and then each box or pallet that goes on. The printed loading list says in what order to load and where each container is.

Golden rule: the last delivery goes all the way inside the truck (it's loaded first); the first delivery stays next to the doors.

Floor exceptions:
| Exception | What the system does |
|---|---|
| Wrong dock door at the start | Refuses and says which dock door the load is at. |
| Different dock door when scanning | Refuses. |
| Container from another load | Refuses: "it belongs to load X (stop N): don't load it on this truck." |
| Container on board another truck | Refuses and names the load. |
| Container with no load assigned | Refuses and asks the supervisor to assign its order. |
| Container that doesn't exist | Refuses. |
| Open box, order not fully packed, partially picked or canceled order | Refuses with the specific reason. Partial is only allowed with `load.allow_partial_orders`. |
| Duplicate scan | Refuses and says at what time and who loaded it. |
| Reversed sequence | Depending on `load.stop_sequence_rule`: `off`, `warn` (default; the warning is saved on the scan) or `block`. |
| Something was loaded by mistake | `load.unload_container` with a reason (partial unload); who, when and why are recorded. With `removeOrder` it also takes the order off the load. |
| The truck changes doors | `load.change_dock` with a reason; what's loaded stays on board. |
| The vehicle changes mid-load (breakdown) | `load.change_vehicle` with a reason; it checks capacity against the new vehicle and leaves everything that was on board to be scanned again as it's moved over. |

Every refusal goes into the failure log (`command_failure`) with who attempted it.

### 2.3 Closing with a seal

Who: shipping supervisor (checks and applies the seal with a witness).

- `load.close` checks that all the containers of the assigned orders are on board and that each order is ready.
- The seal is required depending on `load.require_seal`, must match `load.seal_pattern` (a regular expression, by default `^[A-Z0-9-]{4,20}$`), is saved in uppercase with who and when, and can't be repeated on another load or reuse a broken one.
- On close it emits `load.closed` with the detail per stop.

Closing exceptions:
| Exception | What the system does |
|---|---|
| Nothing on board | Refuses. |
| Containers are missing or an order isn't ready | Refuses and lists what's missing. |
| Agreed partial close | With `partialReason` it requires someone else's approval; once approved, it takes the orders that weren't loaded off the load. |
| Order with some boxes on board and others not, on a partial close | Refuses (a split order isn't shipped). |
| Order canceled after being assigned, with nothing on board | It's removed on its own at close. |
| Seal not entered, invalid format, repeated or previously broken | Refuses with the reason. |
| Actual weight exceeds the vehicle | Blocks or warns depending on `load.capacity_rule`. |

### 2.4 Reopening, canceling and departure

- `load.reopen`: only closed loads that haven't left; a reason and someone else's approval. The seal is recorded as broken in the history (`voided_seals`).
- `load.cancel`: with a reason; if something was already on board or it was closed, it requires approval. It frees the orders for another load and returns the list of containers to unload and take back to staging (the inventory never moved).
- `load.ship`: only closed loads. It checks that nothing has changed since closing (for example, a new box for an order on the load) and calls `shipment.ship` with `ctx.call` once per stop and owner (each 3PL customer gets its own shipment, notice and billing). It saves the shipment numbers per stop, marks everything as shipped, calculates the minutes late against the window and emits `load.shipped`.

### 2.5 Documents

`view.load_documents` returns HTML to print (or save as PDF from the browser) and plain text:
- Load manifest: header (vehicle, trailer, license plate, driver, dock door, window, seal and who sealed it), containers per stop with contents, pieces, weight and whether it's on board; totals and blank signature lines.
- Bill of lading (BOL; the *carta porte* in Mexico): shipper, consignee and address per stop, orders, packages, pieces, weight, description, signatures of shipper, carrier and consignee. It carries the note that it isn't a tax document.
- Loading list for the forklift driver: in reverse stop order, with each container's staging location and a box to check off.

Every value is escaped before it goes into the HTML; the on-screen preview is shown in an iframe with no scripts.

### 2.6 Events and EDI

- `load.planned`, `load.container_unloaded`, `load.closed`, `load.reopened`, `load.shipped`, `load.cancelled`.
- `load.closed` and `load.shipped` carry the detail per stop: orders, shipment number, containers with weight and items with lot.
- An X12 856 subscription that receives these events sends an 856 for the full load (shipment → order → container → item hierarchy, with TD1 for packages and weight, TD5 for the carrier, TD3 with trailer and seal). The `order.shipped` events for each order still go out as before (945 or 856 per order).

### 2.7 Permissions

- Supervisors: `load.*`.
- Floor operations: `load.start`, `load.scan`, `load.unload_container` (always with a reason) and the load and document queries.
- Migration 050 adds these permissions to the base roles of organizations that already existed.

## 3. Gap matrix

Before status: against the base branch (`4703d90`). After status: this branch. (Test names are translated here; in the code they are in Spanish.)

| Process or exception | Before | After | Evidence |
|---|---|---|---|
| Create a load with carrier, vehicle, capacity, trailer/license plate, dock door, window and stops | missing | meets | `load.create`; test "creates the load with stops…" |
| Trailer linkable to the yard | missing | partial | Text + `trailer_id` with no key; the yard block makes the link |
| Add and reorder stops | missing | meets | `load.stop_add`, `load.stop_resequence`; planning tests |
| Assign orders by number or by container | missing | meets | `load.assign`; test "assigns orders by number or by container…" |
| Plan before picking (estimated weight) | missing | meets | Same test (PL-3) |
| Order on two loads | missing | meets | Unique index + message; same test |
| Weight, volume and position capacity (warning or block) | missing | meets | `load.capacity_rule`; test "validates capacity…" |
| Remove an order with a reason | missing | meets | `load.unassign`; assignment test |
| Canceled order on assignment | missing | meets | Test "doesn't assign canceled orders…" |
| Physical load scanning with progress | missing | meets | `load.start`, `load.scan`; test "loads in reverse order…" |
| Wrong dock door | missing | meets | Same test and "changes dock door and vehicle…" |
| Container from another load / unassigned / nonexistent | missing | meets | Test "refuses containers from another load…" |
| Container not ready (open, unpacked, partial) | missing | meets | Same test |
| Duplicate | missing | meets | Test "loads in reverse order…" |
| Reversed stop sequence (warning or block) | missing | meets | `load.stop_sequence_rule`; same test |
| Audited partial unload | missing | meets | `load.unload_container`; same test (audit and row with reason) |
| Containers missing at close | missing | meets | Test "doesn't allow closing with shortages…" |
| Partial close with a reason and someone else's approval | missing | meets | Same test (pending approval, self-approval refused) |
| Split order on a partial close | missing | meets (blocks) | Same test |
| Dock door change mid-load | missing | meets | `load.change_dock`; test "changes dock door and vehicle…" |
| Vehicle change mid-load | missing | meets | `load.change_vehicle`; same test |
| Required seal, format, who and when | missing | meets | `load.close`; test "loads in reverse order…" |
| Repeated or reused seal | missing | meets | Closing and reopening tests |
| Reopen a closed load with a reason and approval | missing | meets | `load.reopen`; test "reopens a closed load…" |
| Cancel a load and free containers | missing | meets | `load.cancel`; test "cancels a load…" |
| Order canceled after assignment | missing | meets | Test "a canceled order with nothing on board…" |
| Shipping by calling `shipment.ship` per stop and owner | partial (shipping by orders only, no load) | meets | `load.ship`; test "loads in reverse order…" (ledger balances) |
| Changes after closing detected at shipping | missing | meets | `load.ship` checks again; test "on shipping detects what changed…" |
| Delay against the departure window | missing | partial | `lateMinutes` in the result and the event; there's no alert |
| Manifest, bill of lading (BOL), loading list in reverse order | missing | meets | `view.load_documents`; test "generates manifest…" (includes HTML escaping) |
| Load closed and shipped events with detail per stop | missing | meets | `load.closed`, `load.shipped`; tests |
| EDI 856 for the load | partial (856 per order) | meets | `build856Load`; test with the real event |
| Loads screen | missing | meets | `Cargas.tsx`, route `/cargas`, in `pantallas.spec.ts` |
| RF flow Load truck | missing | meets | `ui.ts`; test "the operator scans…" |
| Permissions by role | missing | meets | Same test (operator doesn't create, close or ship) |
| Warehouse scope in queries | missing | meets | Same test (user from another warehouse) |

## 4. Pending for another pass (honestly)

1. **Order split between trucks.** `shipment.ship` ships everything picked for the order; that's why an order can't be split across loads, nor can only the boxes that were loaded be shipped. It needs per-container shipping in `outbound.ts` (owner: picking block).
2. **Actual volume and positions.** Today they're estimates entered by the planner. Packing needs to record the container type (box or pallet) and dimensions when closing the box (picking/packing block); with that, capacity would be calculated on its own.
3. **Seal per stop** (several seals on one truck with deliveries opened en route) and a seal inventory log (log of seals issued, used and broken).
4. **Yard:** link `trailer_id` to the trailers table, check-in and check-out at the gatehouse, and relate the load to its dock appointment (`dock_appointment`). The yard block does this; the field is in place here.
5. **Refrigerated vehicle:** record the trailer's pre-cooling temperature before loading and block if it's out of range.
6. **Weight distribution per axle and load map** (nose, center, doors). Today only the stop order is controlled.
7. **Scale and evidence:** scale weight at departure, photos of the sealed vehicle.
8. **Tax Carta Porte (CFDI with the complement, Mexico's e-invoice for goods in transit):** it isn't issued or stamped; the document is a shipping document. Integration with invoicing or a PAC (authorized certification provider) is out of scope.
9. **Late load alert** against the departure window (today it's only reported at shipping).
10. **End-to-end delivery of the load 856:** the document is tested by building it from the real event; webhook delivery uses the same path the integrations block already tests, but there's no specific test.
11. **Offline scanning:** the scanner queues `load.scan` if there's no network (general RF engine behavior). If the scan is refused on sync, the warning arrives late; for loading it would be better to require a connection.
12. **Screen tests (Playwright)** weren't run on this machine (there are no browsers installed and the port is shared); the `/cargas` route was added to the list so the integration runs them.

## 5. Public sources consulted

1. Supply Chain 24/7, "Plan trailer loading before warehouse picking" (loading by stops in reverse order, staging per stop, checking shortages before the truck is half full): https://www.supplychain247.com/article/plan-trailer-loading-before-warehouse-picking/loading_dock
2. CTPAT seal procedures guide (who applies the seal, witness, recording on the bill of lading, the "view, verify, twist, tug" check, broken seals and seal inventory control): https://www.cummins.com/sites/default/files/2024-07/CTPAT-Job-Aid-Seal-Security-Procedures-October-2021.pdf
3. Canada Border Services Agency, use of cargo seals (ISO 17712, recording on the manifest, discrepancies and seal log): https://cbsa-asfc.gc.ca/services/security-securite/business-affaires/ttp-pndc/pip-pep/seals-scelles-eng.html
4. NMFTA, "Everything you need to know about a bill of lading" (BOL fields and functions): https://nmfta.org/everything-you-need-to-know-about-a-bill-of-lading/
5. Public RF guide for a commercial WMS, shipping chapter (open trailer, load, unload, close with missing-container warnings, seal per destination): https://docs.oracle.com/cd/E12456_01/rwms/pdf/141/html/rf_ug/ch9_shipping.htm
6. BBVA México, "Carta Porte 3.1: qué es, quién debe emitirla y cómo cumplir" (the CFDI complement; goods, vehicle, license plate and driver data): https://www.bbva.com/es/mx/empresas/carta-porte-3-1-que-es-quien-debe-emitirla-y-como-cumplir-con-sus-requisitos/
7. NOM-012-SCT-2-2017, Mexico's maximum weights and dimensions standard for road freight (why the vehicle's capacity should block by default): https://platiica.economia.gob.mx/normalizacion/nom-012-sct-2-2017/
