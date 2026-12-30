# System processes (generated reference)

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

These are the built-in processes: the ones that apply until an organization publishes another version with the designer ("System processes" tab). Each stage uses commands that already exist; no logic is programmed from the designer.

How to read the diagram: the boxes are stages in order (dashed are optional, gray are turned off), the hexagons are automatic triggers and the parallelograms are the events that go out to other systems.

The **Effect** column says what really changes when publishing and what only documents. With a real effect today:

- Receiving: stage "Quality inspection" (read in `modules/inbound-core.ts, qaPolicyFor`).
- Receiving: trigger "Putaway ready on receipt" (read in `modules/inbound-core.ts, createPutawayTask`).
- Putaway: stage "Take to intermediate zone (two steps)" (read in `modules/inbound-core.ts, createPutawayTask`).
- Cycle count: trigger "Empty location when picking" (read in `modules/counts.ts, triggerCount`).
- Cycle count: trigger "Zero balance" (read in `modules/counts.ts, triggerCount`).
- Cycle count: trigger "Difference when picking or replenishing" (read in `modules/counts.ts, triggerCount`).
- Cycle count: trigger "Balance below minimum" (read in `modules/counts.ts, triggerCount`).
- Picking and shipping: stage "Seal when closing the load" (read in `modules/loads.ts, load.close`).
- Picking and shipping: trigger "Label when closing the box" (read in `modules/devices-core.ts, printOnPackClose`).
- Returns: stage "Inspect" (read in `modules/returns.ts, rma.receive_line`).

See the [technical manual](../manuales/tecnico/estandar.md) (designer section) and [compliance](../cumplimiento.md).

| Process | Id | Stages | Triggers | Events |
|---|---|---|---|---|
| [Receiving](#proceso-recepcion) | `recepcion` | 8 | 2 | 7 |
| [Putaway](#proceso-acomodo) | `acomodo` | 4 | 1 | 3 |
| [Cycle count](#proceso-conteo-ciclico) | `conteo_ciclico` | 5 | 4 | 2 |
| [Picking and shipping](#proceso-surtido-embarque) | `surtido_embarque` | 9 | 2 | 7 |
| [Replenishment](#proceso-reabasto) | `reabasto` | 5 | 1 | 2 |
| [Returns](#proceso-devoluciones) | `devoluciones` | 5 | 0 | 6 |
| [Transfers](#proceso-traspasos) | `traspasos` | 4 | 1 | 3 |
| [Integrations and events](#proceso-integraciones) | `integraciones` | 5 | 1 | 4 |

<a id="proceso-recepcion"></a>

## Receiving (`recepcion`)

From the truck's appointment to closing the receipt (modules/inbound.ts, inbound-core.ts and inbound-quality.ts). Version built-in.

| # | Stage | Commands | Type | Status | Role | Condition | Effect |
|---|---|---|---|---|---|---|---|
| 1 | Dock appointment | `dock.schedule` | optional | active | supervisor |  | Documentation only: turning it off or changing its role or its condition doesn't change what the system does. |
| 2 | Advance ship notice (ASN or purchase order) | `asn.create` | optional | active | supervisor |  | Documentation only: turning it off or changing its role or its condition doesn't change what the system does. |
| 3 | Open receipt at dock door | `receipt.open` | required | active | operator |  | Always happens: it's part of the system. |
| 4 | Receive lines | `receipt.receive_line`, `receipt.receive_lpn`, `receipt.receive_unknown`, `receipt.refuse` | required | active | operator |  | Always happens: it's part of the system. |
| 5 | Label pallet (LPN) | `lpn.create`, `lpn.print` | optional | active | operator |  | Documentation only: turning it off or changing its role or its condition doesn't change what the system does. |
| 6 | Quality inspection | `receipt.inspection_decide`, `receipt.return_to_vendor` | optional | active | supervisor |  | Actual effect: active; the inbound.qa_inspection setting decides the details. |
| 7 | Close receiving | `receipt.close` | required | active | operator |  | Always happens: it's part of the system. |
| 8 | Resolve differences | `receipt.resolve_discrepancy`, `asn.close_short` | optional | active | supervisor |  | Documentation only: turning it off or changing its role or its condition doesn't change what the system does. |

| Trigger | Stage | What it creates | Status | Effect |
|---|---|---|---|---|
| Putaway ready on receipt | Receive lines | Putaway tasks ready to work as soon as goods are received | on | Actual effect: on; the inbound.putaway_release setting decides the details. |
| Offer cross-docking | Receive lines | If an order is waiting for the received goods, it offers to send them straight to staging | on | Documentation only. It's decided by the inbound.crossdock_mode setting. |

| Event | Stage | Who reads it |
|---|---|---|
| `asn.created` | Advance ship notice (ASN or purchase order) | subscribed webhooks (if any) |
| `receipt.arrival_exception` | Open receipt at dock door | subscribed webhooks (if any) |
| `receipt.discrepancy` | Receive lines | subscribed webhooks (if any) |
| `inspection.created` | Receive lines | subscribed webhooks (if any) |
| `inspection.decided` | Quality inspection | subscribed webhooks (if any) |
| `receipt.closed` | Close receiving | subscribed webhooks (if any) |
| `asn.discrepancies` | Close receiving | subscribed webhooks (if any) |

```mermaid
flowchart TD
  inicio(["Start: Receiving"])
  e0["1. Dock appointment<br/>dock.schedule<br/>optional, role supervisor"]
  e1["2. Advance ship notice (ASN or purchase order)<br/>asn.create<br/>optional, role supervisor"]
  e2["3. Open receipt at dock door<br/>receipt.open<br/>required, role operator"]
  e3["4. Receive lines<br/>receipt.receive_line, receipt.receive_lpn, receipt.receive_unknown, receipt.refuse<br/>required, role operator"]
  e4["5. Label pallet (LPN)<br/>lpn.create, lpn.print<br/>optional, role operator"]
  e5["6. Quality inspection<br/>receipt.inspection_decide, receipt.return_to_vendor<br/>optional, role supervisor"]
  e6["7. Close receiving<br/>receipt.close<br/>required, role operator"]
  e7["8. Resolve differences<br/>receipt.resolve_discrepancy, asn.close_short<br/>optional, role supervisor"]
  fin(["End"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> e5
  e5 --> e6
  e6 --> e7
  e7 --> fin
  d0{{"Putaway ready on receipt<br/>Putaway tasks ready to work as soon as goods are received"}}
  e3 -.->|triggers| d0
  d1{{"Offer cross-docking<br/>If an order is waiting for the received goods, it offers to send them straight to staging"}}
  e3 -.->|triggers| d1
  v0[/"asn.created"/]
  e1 -.->|event| v0
  v1[/"receipt.arrival_exception"/]
  e2 -.->|event| v1
  v2[/"receipt.discrepancy"/]
  e3 -.->|event| v2
  v3[/"inspection.created"/]
  e3 -.->|event| v3
  v4[/"inspection.decided"/]
  e5 -.->|event| v4
  v5[/"receipt.closed"/]
  e6 -.->|event| v5
  v6[/"asn.discrepancies"/]
  e6 -.->|event| v6
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e1,e4,e5,e7 opcional
```

<a id="proceso-acomodo"></a>

## Putaway (`acomodo`)

From the receiving zone to the storage location (modules/inbound-putaway.ts and core/putaway-rules.ts). Version built-in.

| # | Stage | Commands | Type | Status | Role | Condition | Effect |
|---|---|---|---|---|---|---|---|
| 1 | Preview and release | `receipt.release_putaway` | optional | active | supervisor |  | Documentation only: turning it off or changing its role or its condition doesn't change what the system does. |
| 2 | Take to intermediate zone (two steps) | `putaway.confirm` | optional | active | operator |  | Actual effect: active; the inbound.putaway_two_step setting decides the details. |
| 3 | Confirm at the location | `putaway.confirm`, `putaway.confirm_lpn` | required | active | operator |  | Always happens: it's part of the system. |
| 4 | Location full or pause | `putaway.report_full`, `putaway.pause` | optional | active | operator |  | Documentation only: turning it off or changing its role or its condition doesn't change what the system does. |

| Trigger | Stage | What it creates | Status | Effect |
|---|---|---|---|---|
| Task to final destination | Take to intermediate zone (two steps) | When it's dropped in the intermediate zone, the task to the final location is created | on | Documentation only. It's part of two-step putaway: it's turned off along with that stage. |

| Event | Stage | Who reads it |
|---|---|---|
| `putaway.released` | Preview and release | subscribed webhooks (if any) |
| `putaway.overflow` | Confirm at the location | subscribed webhooks (if any) |
| `putaway.no_location` | Location full or pause | subscribed webhooks (if any) |

```mermaid
flowchart TD
  inicio(["Start: Putaway"])
  e0["1. Preview and release<br/>receipt.release_putaway<br/>optional, role supervisor"]
  e1["2. Take to intermediate zone (two steps)<br/>putaway.confirm<br/>optional, role operator"]
  e2["3. Confirm at the location<br/>putaway.confirm, putaway.confirm_lpn<br/>required, role operator"]
  e3["4. Location full or pause<br/>putaway.report_full, putaway.pause<br/>optional, role operator"]
  fin(["End"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> fin
  d0{{"Task to final destination<br/>When it's dropped in the intermediate zone, the task to the final location is created"}}
  e1 -.->|triggers| d0
  v0[/"putaway.released"/]
  e0 -.->|event| v0
  v1[/"putaway.overflow"/]
  e2 -.->|event| v1
  v2[/"putaway.no_location"/]
  e3 -.->|event| v2
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e1,e3 opcional
```

<a id="proceso-conteo-ciclico"></a>

## Cycle count (`conteo_ciclico`)

Scheduled counts (ABC, by zone or item) and event-triggered counts, with difference review (modules/counts.ts). Version built-in.

| # | Stage | Commands | Type | Status | Role | Condition | Effect |
|---|---|---|---|---|---|---|---|
| 1 | Schedule counts | `count.program_set`, `count.program_generate`, `count.plan_create` | optional | active | supervisor |  | Documentation only: turning it off or changing its role or its condition doesn't change what the system does. |
| 2 | Event-based counts | `count.trigger`, `count.scan_triggers` | optional | active | supervisor |  | Documentation only: turning it off or changing its role or its condition doesn't change what the system does. |
| 3 | Count | `count.submit` | required | active | operator |  | Always happens: it's part of the system. |
| 4 | Review and apply differences | `count.apply_variances`, `count.reject_variances` | required | active | supervisor |  | Always happens: it's part of the system. |
| 5 | Close the plan | `count.plan_close` | optional | active | supervisor |  | Documentation only: turning it off or changing its role or its condition doesn't change what the system does. |

| Trigger | Stage | What it creates | Status | Effect |
|---|---|---|---|---|
| Empty location when picking | Event-based counts | Conteo de la ubicación (empty_on_pick) | on | Actual effect: on; the count.event_triggers setting decides the details. |
| Zero balance | Event-based counts | Conteo de la ubicación (zero_balance) | on | Actual effect: on; the count.event_triggers setting decides the details. |
| Difference when picking or replenishing | Event-based counts | Conteo de la ubicación (pick_variance) | on | Actual effect: on; the count.event_triggers setting decides the details. |
| Balance below minimum | Event-based counts | Conteo de la ubicación (below_min) | on | Actual effect: on; the count.event_triggers setting decides the details. |

| Event | Stage | Who reads it |
|---|---|---|
| `count.triggered` | Event-based counts | subscribed webhooks (if any) |
| `inventory.moved` | Review and apply differences | subscribed webhooks (if any) |

```mermaid
flowchart TD
  inicio(["Start: Cycle count"])
  e0["1. Schedule counts<br/>count.program_set, count.program_generate, count.plan_create<br/>optional, role supervisor"]
  e1["2. Event-based counts<br/>count.trigger, count.scan_triggers<br/>optional, role supervisor"]
  e2["3. Count<br/>count.submit<br/>required, role operator"]
  e3["4. Review and apply differences<br/>count.apply_variances, count.reject_variances<br/>required, role supervisor"]
  e4["5. Close the plan<br/>count.plan_close<br/>optional, role supervisor"]
  fin(["End"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  d0{{"Empty location when picking<br/>Conteo de la ubicación (empty_on_pick)"}}
  e1 -.->|triggers| d0
  d1{{"Zero balance<br/>Conteo de la ubicación (zero_balance)"}}
  e1 -.->|triggers| d1
  d2{{"Difference when picking or replenishing<br/>Conteo de la ubicación (pick_variance)"}}
  e1 -.->|triggers| d2
  d3{{"Balance below minimum<br/>Conteo de la ubicación (below_min)"}}
  e1 -.->|triggers| d3
  v0[/"count.triggered"/]
  e1 -.->|event| v0
  v1[/"inventory.moved"/]
  e3 -.->|event| v1
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e1,e4 opcional
```

<a id="proceso-surtido-embarque"></a>

## Picking and shipping (`surtido_embarque`)

From order to truck: allocation, wave, picking, packing, loading and shipping (modules/outbound*.ts, picking.ts, packing.ts and loads.ts). Version built-in.

| # | Stage | Commands | Type | Status | Role | Condition | Effect |
|---|---|---|---|---|---|---|---|
| 1 | Receive order | `order.create` | required | active | supervisor |  | Always happens: it's part of the system. |
| 2 | Allocate inventory | `order.allocate` | required | active | supervisor |  | Always happens: it's part of the system. |
| 3 | Plan the load | `load.create`, `load.assign` | optional | active | supervisor |  | Documentation only: turning it off or changing its role or its condition doesn't change what the system does. |
| 4 | Release (by wave or by order) | `wave.plan`, `wave.release`, `order.release` | required | active | supervisor |  | Always happens: it's part of the system. |
| 5 | Pick | `pick.confirm`, `pick.short`, `pick.location_empty`, `pick.substitute` | required | active | operator |  | Always happens: it's part of the system. |
| 6 | Pack | `pack.open`, `pack.add`, `pack.close`, `pack.finish` | optional | active | operator |  | Documentation only: turning it off or changing its role or its condition doesn't change what the system does. |
| 7 | Load the truck | `load.start`, `load.scan` | optional | active | operator |  | Documentation only: turning it off or changing its role or its condition doesn't change what the system does. |
| 8 | Seal when closing the load | `load.close` | optional | active | supervisor |  | Actual effect: active; the load.require_seal setting decides the details. |
| 9 | Ship | `shipment.ship`, `load.ship` | required | active | supervisor |  | Always happens: it's part of the system. |

| Trigger | Stage | What it creates | Status | Effect |
|---|---|---|---|---|
| Label when closing the box | Pack | Sends the carton label to the configured printer | on | Actual effect: on; the devices.print_on_pack_close setting decides the details. |
| Replenish before picking | Release (by wave or by order) | Replenishment tasks for what the wave needs | on | Documentation only. It's decided by the wave template ("replenish first" option). |

| Event | Stage | Who reads it |
|---|---|---|
| `order.created` | Receive order | subscribed webhooks (if any) |
| `wave.released` | Release (by wave or by order) | subscribed webhooks (if any) |
| `pick.short` | Pick | subscribed webhooks (if any) |
| `order.line_short` | Pick | subscribed webhooks (if any) |
| `load.closed` | Seal when closing the load | subscribed webhooks (if any) |
| `load.shipped` | Ship | subscribed webhooks (if any) |
| `order.shipped` | Ship | subscribed webhooks (if any) |

```mermaid
flowchart TD
  inicio(["Start: Picking and shipping"])
  e0["1. Receive order<br/>order.create<br/>required, role supervisor"]
  e1["2. Allocate inventory<br/>order.allocate<br/>required, role supervisor"]
  e2["3. Plan the load<br/>load.create, load.assign<br/>optional, role supervisor"]
  e3["4. Release (by wave or by order)<br/>wave.plan, wave.release, order.release<br/>required, role supervisor"]
  e4["5. Pick<br/>pick.confirm, pick.short, pick.location_empty, pick.substitute<br/>required, role operator"]
  e5["6. Pack<br/>pack.open, pack.add, pack.close, pack.finish<br/>optional, role operator"]
  e6["7. Load the truck<br/>load.start, load.scan<br/>optional, role operator"]
  e7["8. Seal when closing the load<br/>load.close<br/>optional, role supervisor"]
  e8["9. Ship<br/>shipment.ship, load.ship<br/>required, role supervisor"]
  fin(["End"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> e5
  e5 --> e6
  e6 --> e7
  e7 --> e8
  e8 --> fin
  d0{{"Label when closing the box<br/>Sends the carton label to the configured printer"}}
  e5 -.->|triggers| d0
  d1{{"Replenish before picking<br/>Replenishment tasks for what the wave needs"}}
  e3 -.->|triggers| d1
  v0[/"order.created"/]
  e0 -.->|event| v0
  v1[/"wave.released"/]
  e3 -.->|event| v1
  v2[/"pick.short"/]
  e4 -.->|event| v2
  v3[/"order.line_short"/]
  e4 -.->|event| v3
  v4[/"load.closed"/]
  e7 -.->|event| v4
  v5[/"load.shipped"/]
  e8 -.->|event| v5
  v6[/"order.shipped"/]
  e8 -.->|event| v6
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e2,e5,e6,e7 opcional
```

<a id="proceso-reabasto"></a>

## Replenishment (`reabasto`)

Fill picking locations from storage: minimum and maximum, urgent, and shortage at the source (modules/replenish.ts). Version built-in.

| # | Stage | Commands | Type | Status | Role | Condition | Effect |
|---|---|---|---|---|---|---|---|
| 1 | Min-max rules | `replenish.rule_set` | required | active | supervisor |  | Always happens: it's part of the system. |
| 2 | Generate tasks | `replenish.generate` | required | active | supervisor |  | Always happens: it's part of the system. |
| 3 | Urgent replenishment | `replenish.urgent` | optional | active | supervisor |  | Documentation only: turning it off or changing its role or its condition doesn't change what the system does. |
| 4 | Confirm replenishment | `replenish.confirm` | required | active | operator |  | Always happens: it's part of the system. |
| 5 | Shortage at the source | `replenish.short` | optional | active | operator |  | Documentation only: turning it off or changing its role or its condition doesn't change what the system does. |

| Trigger | Stage | What it creates | Status | Effect |
|---|---|---|---|---|
| Source count | Shortage at the source | Source location count | on | Documentation only. It's controlled by the "Difference when picking or replenishing" trigger in the Cycle count process. |

| Event | Stage | Who reads it |
|---|---|---|
| `replenish.no_source` | Generate tasks | subscribed webhooks (if any) |
| `count.triggered` | Shortage at the source | subscribed webhooks (if any) |

```mermaid
flowchart TD
  inicio(["Start: Replenishment"])
  e0["1. Min-max rules<br/>replenish.rule_set<br/>required, role supervisor"]
  e1["2. Generate tasks<br/>replenish.generate<br/>required, role supervisor"]
  e2["3. Urgent replenishment<br/>replenish.urgent<br/>optional, role supervisor"]
  e3["4. Confirm replenishment<br/>replenish.confirm<br/>required, role operator"]
  e4["5. Shortage at the source<br/>replenish.short<br/>optional, role operator"]
  fin(["End"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  d0{{"Source count<br/>Source location count"}}
  e4 -.->|triggers| d0
  v0[/"replenish.no_source"/]
  e1 -.->|event| v0
  v1[/"count.triggered"/]
  e4 -.->|event| v1
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e2,e4 opcional
```

<a id="proceso-devoluciones"></a>

## Returns (`devoluciones`)

Customer returns (RMA), piece-by-piece inspection, destruction and return to supplier (modules/returns.ts). Version built-in.

| # | Stage | Commands | Type | Status | Role | Condition | Effect |
|---|---|---|---|---|---|---|---|
| 1 | Authorize the return (RMA) | `rma.create` | optional | active | supervisor |  | Documentation only: turning it off or changing its role or its condition doesn't change what the system does. |
| 2 | Receive at the returns table | `rma.receive_open`, `rma.receive_line`, `rma.receive_close` | required | active | operator |  | Always happens: it's part of the system. |
| 3 | Inspect | `rma.inspect` | optional | active | operator |  | Actual effect: active; the returns.inspection_required setting decides the details. |
| 4 | Destroy or return to supplier | `disposal.create`, `rtv.create`, `rtv.pick`, `rtv.ship` | optional | active | supervisor |  | Documentation only: turning it off or changing its role or its condition doesn't change what the system does. |
| 5 | Close the return | `rma.close` | required | active | supervisor |  | Always happens: it's part of the system. |

| Event | Stage | Who reads it |
|---|---|---|
| `rma.created` | Authorize the return (RMA) | subscribed webhooks (if any) |
| `rma.line_received` | Receive at the returns table | subscribed webhooks (if any) |
| `rma.inspected` | Inspect | subscribed webhooks (if any) |
| `inventory.disposed` | Destroy or return to supplier | subscribed webhooks (if any) |
| `rtv.shipped` | Destroy or return to supplier | subscribed webhooks (if any) |
| `rma.closed` | Close the return | subscribed webhooks (if any) |

```mermaid
flowchart TD
  inicio(["Start: Returns"])
  e0["1. Authorize the return (RMA)<br/>rma.create<br/>optional, role supervisor"]
  e1["2. Receive at the returns table<br/>rma.receive_open, rma.receive_line, rma.receive_close<br/>required, role operator"]
  e2["3. Inspect<br/>rma.inspect<br/>optional, role operator"]
  e3["4. Destroy or return to supplier<br/>disposal.create, rtv.create, rtv.pick, rtv.ship<br/>optional, role supervisor"]
  e4["5. Close the return<br/>rma.close<br/>required, role supervisor"]
  fin(["End"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  v0[/"rma.created"/]
  e0 -.->|event| v0
  v1[/"rma.line_received"/]
  e1 -.->|event| v1
  v2[/"rma.inspected"/]
  e2 -.->|event| v2
  v3[/"inventory.disposed"/]
  e3 -.->|event| v3
  v4[/"rtv.shipped"/]
  e3 -.->|event| v4
  v5[/"rma.closed"/]
  e4 -.->|event| v5
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e2,e3 opcional
```

<a id="proceso-traspasos"></a>

## Transfers (`traspasos`)

Between warehouses in the same organization, with in-transit inventory visible (modules/transfers.ts). Version built-in.

| # | Stage | Commands | Type | Status | Role | Condition | Effect |
|---|---|---|---|---|---|---|---|
| 1 | Create the transfer | `inventory.transfer_create` | required | active | supervisor |  | Always happens: it's part of the system. |
| 2 | Send | `inventory.transfer_ship` | required | active | supervisor |  | Always happens: it's part of the system. |
| 3 | Receive at destination | `inventory.transfer_receipt_start`, `inventory.transfer_receive` | required | active | operator |  | Always happens: it's part of the system. |
| 4 | Close and explain differences | `inventory.transfer_close` | required | active | supervisor |  | Always happens: it's part of the system. |

| Trigger | Stage | What it creates | Status | Effect |
|---|---|---|---|---|
| Overage count | Receive at destination | Source location count when there's an overage | on | Documentation only. Always required: an overage is almost always a data-entry error at the source. |

| Event | Stage | Who reads it |
|---|---|---|
| `transfer.shipped` | Send | subscribed webhooks (if any) |
| `transfer.received` | Receive at destination | subscribed webhooks (if any) |
| `transfer.closed` | Close and explain differences | subscribed webhooks (if any) |

```mermaid
flowchart TD
  inicio(["Start: Transfers"])
  e0["1. Create the transfer<br/>inventory.transfer_create<br/>required, role supervisor"]
  e1["2. Send<br/>inventory.transfer_ship<br/>required, role supervisor"]
  e2["3. Receive at destination<br/>inventory.transfer_receipt_start, inventory.transfer_receive<br/>required, role operator"]
  e3["4. Close and explain differences<br/>inventory.transfer_close<br/>required, role supervisor"]
  fin(["End"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> fin
  d0{{"Overage count<br/>Source location count when there's an overage"}}
  e2 -.->|triggers| d0
  v0[/"transfer.shipped"/]
  e1 -.->|event| v0
  v1[/"transfer.received"/]
  e2 -.->|event| v1
  v2[/"transfer.closed"/]
  e3 -.->|event| v2
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
```

<a id="proceso-integraciones"></a>

## Integrations and events (`integraciones`)

What comes in through the inbox (each message becomes a command through its mapping) and what goes out through webhooks from the outbox (modules/integrations.ts). Version built-in.

| # | Stage | Commands | Type | Status | Role | Condition | Effect |
|---|---|---|---|---|---|---|---|
| 1 | Publish the message mapping | `mapping.publish` | required | active | admin |  | Always happens: it's part of the system. |
| 2 | Receive message in the inbox | `order.create`, `asn.create`, `item.create` | required | active | integration |  | Always happens: it's part of the system. |
| 3 | Reprocess with error | `integration.reprocess` | optional | active | supervisor |  | Documentation only: turning it off or changing its role or its condition doesn't change what the system does. |
| 4 | Subscribe webhooks | `webhook.subscribe` | optional | active | admin |  | Documentation only: turning it off or changing its role or its condition doesn't change what the system does. |
| 5 | Publish inventory snapshot | `inventory.publish_snapshot` | optional | active | supervisor |  | Documentation only: turning it off or changing its role or its condition doesn't change what the system does. |

| Trigger | Stage | What it creates | Status | Effect |
|---|---|---|---|---|
| Webhook delivery | Subscribe webhooks | Each outbox event is sent to the subscribed webhooks, with retries | on | Documentation only. Always on: it's controlled with subscriptions (webhook.subscribe and webhook.deactivate). |

| Event | Stage | Who reads it |
|---|---|---|
| `order.created` | Receive message in the inbox | subscribed webhooks (if any) |
| `asn.created` | Receive message in the inbox | subscribed webhooks (if any) |
| `item.created` | Receive message in the inbox | subscribed webhooks (if any) |
| `inventory.snapshot` | Publish inventory snapshot | subscribed webhooks (if any) |

```mermaid
flowchart TD
  inicio(["Start: Integrations and events"])
  e0["1. Publish the message mapping<br/>mapping.publish<br/>required, role admin"]
  e1["2. Receive message in the inbox<br/>order.create, asn.create, item.create<br/>required, role integration"]
  e2["3. Reprocess with error<br/>integration.reprocess<br/>optional, role supervisor"]
  e3["4. Subscribe webhooks<br/>webhook.subscribe<br/>optional, role admin"]
  e4["5. Publish inventory snapshot<br/>inventory.publish_snapshot<br/>optional, role supervisor"]
  fin(["End"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  d0{{"Webhook delivery<br/>Each outbox event is sent to the subscribed webhooks, with retries"}}
  e3 -.->|triggers| d0
  v0[/"order.created"/]
  e1 -.->|event| v0
  v1[/"asn.created"/]
  e1 -.->|event| v1
  v2[/"item.created"/]
  e1 -.->|event| v2
  v3[/"inventory.snapshot"/]
  e4 -.->|event| v3
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e2,e3,e4 opcional
```

