# Scanner flows (generated reference)

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

These are the built-in flows: the ones the scanner runs until another design is published with the Flow designer. Each diagram comes from the same engine the scanner uses (`apps/server/src/modules/rf-engine.ts`), so what's drawn is what runs.

How to read the diagram: the boxes are screens, the diamonds are conditions (the step is only shown if it's met), the double boxes are the command that's sent and the dashed lines are exceptions (doesn't match, the server rejects, buttons such as "Report shortage") or repetitions (next line or task). The shortcuts are the built-in ones (setting `ui.rf_speed`).

When an organization publishes its own design, its documentation is generated on publish: see `view.flow_doc` or the "Documentation" button in the Designer. See the [administration manual](../manuales/administracion/estandar.md) and the [technical manual](../manuales/tecnico/estandar.md).

| Flow | Id | Command | Screens |
|---|---|---|---|
| 📥 [Receive](#flujo-receive) | `receive` | `receipt.receive_line` | 11 |
| 🧱 [Receive pallet](#flujo-receive-pallet) | `receive_pallet` | `receipt.receive_lpn` | 2 |
| ⛔ [Refuse at dock](#flujo-refuse) | `refuse` | `receipt.refuse` | 4 |
| ❓ [Unknown item](#flujo-receive-unknown) | `receive_unknown` | `receipt.receive_unknown` | 3 |
| 🏗️ [Put away pallet](#flujo-putaway-pallet) | `putaway_pallet` | `putaway.confirm_lpn` | 3 |
| 🔬 [Inspect](#flujo-inspect) | `inspect` | `receipt.inspection_decide` | 6 |
| 📦 [Put away](#flujo-putaway) | `putaway` | `putaway.confirm` | 3 |
| 🛒 [Pick](#flujo-pick) | `pick` | `pick.confirm` | 5 |
| 🛒 [Pick to cart](#flujo-pick-cluster) | `pick_cluster` | `pick.confirm` | 5 |
| ➕ [Picked too many](#flujo-pick-over) | `pick_over` | `pick.confirm` | 5 |
| 🕳️ [Empty location](#flujo-pick-empty) | `pick_empty` | `pick.location_empty` | 2 |
| 💥 [Damaged item](#flujo-pick-damaged) | `pick_damaged` | `pick.damaged` | 4 |
| ↪️ [Pick from another location](#flujo-pick-alternate) | `pick_alternate` | `pick.from_alternate` | 4 |
| 🔄 [Substitute item](#flujo-pick-substitute) | `pick_substitute` | `pick.substitute` | 5 |
| ↩️ [Undo pick](#flujo-pick-undo) | `pick_undo` | `pick.undo` | 2 |
| 🔁 [Replenish](#flujo-replenish) | `replenish` | `replenish.confirm` | 1 |
| 🔢 [Count](#flujo-count) | `count` | `count.submit` | 3 |
| 🚚 [Receive transfer](#flujo-transfer-receive) | `transfer_receive` | `inventory.transfer_receive` | 5 |
| 🚚 [Load truck](#flujo-load) | `load` | `load.scan` | 1 |
| 🧱 [Build pallet](#flujo-lpn-build) | `lpn_build` | `lpn.build` | 6 |
| 📦 [Case to pallet](#flujo-lpn-nest) | `lpn_nest` | `lpn.nest` | 2 |
| 🚜 [Move full pallet](#flujo-lpn-move) | `lpn_move` | `lpn.move` | 2 |
| 🔒 [Close pallet](#flujo-lpn-close) | `lpn_close` | `lpn.close` | 3 |
| 🪓 [Break down pallet](#flujo-lpn-dismantle) | `lpn_dismantle` | `lpn.dismantle` | 2 |
| ↔️ [Move](#flujo-move) | `move` | `inventory.move` | 5 |
| 🚛 [Gatehouse](#flujo-yard-check-in) | `yard_check_in` | `yard.check_in` | 8 |
| 🚚 [Move trailer](#flujo-yard-move) | `yard_move` | `yard.move_confirm` | 4 |
| ↩️ [Receive return](#flujo-return-receive) | `return_receive` | `rma.receive_line` | 7 |
| 🔍 [Inspect return](#flujo-return-inspect) | `return_inspect` | `rma.inspect` | 8 |
| 🧩 [Stage components](#flujo-kit-stage) | `kit_stage` | `kit.stage` | 5 |
| 🎁 [Build kit](#flujo-kit-build) | `kit_build` | `kit.build` | 3 |

<a id="flujo-receive"></a>

## 📥 Receive (`receive`)

Command it calls at the end: `receipt.receive_line` · permission `receipt.receive_line` · repeats without leaving.

Prior step (once): Scan the dock door → Advance ship notice (ASN), if any → Purchase order, if there's no ASN and open with `receipt.open`.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the item | `sku` | Scan | — |
| 2 | Quantity | `qty` | Enter number | suggests the item's value; suggested: 1 |
| 3 | Unit (PZA, CAJA…) if not each | `uom` | Type | can be skipped; behind "More details" |
| 4 | Lot | `lotCode` | Scan | only if the item is lot-controlled; can be skipped; suggests the item's value |
| 5 | Expiration date | `expiryDate` | Enter date | only if the item tracks expiration dates; can be skipped; suggests the item's value |
| 6 | Serial number | `serial` | Scan | only if the item is serial-controlled; can be skipped |
| 7 | Pallet label (LPN) | `lpnCode` | Scan | can be skipped; behind "More details" |
| 8 | Temperature °C | `temperatureC` | Enter number | only if the item requires temperature; can be skipped |
| 9 | Actual weight (kg), if variable-weight | `actualWeightKg` | Enter number | only if the item is variable-weight; can be skipped |
| 10 | How many are damaged | `damagedQty` | Enter number | can be skipped; behind "More details" |
| 11 | Damage reason | `damageReason` | Choose | only if damagedQty is greater than zero; can be skipped |

When finished it says: *Received {qty} of {sku}[ lot {lotCode}][ on pallet {lpnCode}][ ({damagedQty} damaged)].*

```mermaid
flowchart TD
  inicio(["Tap Recibir"])
  previo0["Scan the dock door"]
  previo1["Advance ship notice (ASN), if any (can be skipped)"]
  previo2["Purchase order, if there's no ASN (can be skipped)"]
  previo_cmd[["Opens with receipt.open (once)"]]
  p0["Scan: Scan the item"]
  p1["Enter number: Quantity · suggests the item's value · suggested: 1"]
  d2{"Tapped 'More details'?"}
  p2["Type: Unit (PZA, CAJA…) if not each · can be skipped · behind 'More details'"]
  d3{"¿the item is lot-controlled?"}
  p3["Scan: Lot · can be skipped · suggests the item's value"]
  d4{"¿the item tracks expiration dates?"}
  p4["Enter date: Expiration date · can be skipped · suggests the item's value"]
  d5{"¿the item is serial-controlled?"}
  p5["Scan: Serial number · can be skipped"]
  d6{"Tapped 'More details'?"}
  p6["Scan: Pallet label (LPN) · can be skipped · behind 'More details'"]
  d7{"¿the item requires temperature?"}
  p7["Enter number: Temperature °C · can be skipped"]
  d8{"¿the item is variable-weight?"}
  p8["Enter number: Actual weight (kg), if variable-weight · can be skipped"]
  d9{"Tapped 'More details'?"}
  p9["Enter number: How many are damaged · can be skipped · behind 'More details'"]
  d10{"¿damagedQty is greater than zero?"}
  p10["Choose: Damage reason · can be skipped"]
  comando[["Sends receipt.receive_line"]]
  fin(["Green notice: Received «qty» of «sku» lot «lotCode» on pallet «lpnCode» («damagedQty» damaged)."])
  salida(["Exit to menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"yes"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"yes"| p4
  p4 --> d5
  d4 -->|"no"| d5
  d5 -->|"yes"| p5
  p5 --> d6
  d5 -->|"no"| d6
  d6 -->|"yes"| p6
  p6 --> d7
  d6 -->|"no"| d7
  d7 -->|"yes"| p7
  p7 --> d8
  d7 -->|"no"| d8
  d8 -->|"yes"| p8
  p8 --> d9
  d8 -->|"no"| d9
  d9 -->|"yes"| p9
  p9 --> d10
  d9 -->|"no"| d10
  d10 -->|"yes"| p10
  p10 --> comando
  d10 -->|"no"| comando
  comando -.->|"the server rejects: red warning and fix"| p10
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

<a id="flujo-receive-pallet"></a>

## 🧱 Receive pallet (`receive_pallet`)

Command it calls at the end: `receipt.receive_lpn` · permission `receipt.receive_line` · repeats without leaving.

Prior step (once): Scan the dock door → Advance ship notice (ASN), if any → Purchase order, if there's no ASN and open with `receipt.open`.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the pallet label (LPN) | `lpnCode` | Scan | — |
| 2 | Temperature °C | `temperatureC` | Enter number | can be skipped |

When finished it says: *Pallet {lpnCode} received.*

```mermaid
flowchart TD
  inicio(["Tap Recibir tarima"])
  previo0["Scan the dock door"]
  previo1["Advance ship notice (ASN), if any (can be skipped)"]
  previo2["Purchase order, if there's no ASN (can be skipped)"]
  previo_cmd[["Opens with receipt.open (once)"]]
  p0["Scan: Scan the pallet label (LPN)"]
  p1["Enter number: Temperature °C · can be skipped"]
  comando[["Sends receipt.receive_lpn"]]
  fin(["Green notice: Pallet «lpnCode» received."])
  salida(["Exit to menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"the server rejects: red warning and fix"| p1
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

<a id="flujo-refuse"></a>

## ⛔ Refuse at dock (`refuse`)

Command it calls at the end: `receipt.refuse` · permission `receipt.receive_line` · repeats without leaving.

Prior step (once): Scan the dock door → Advance ship notice (ASN), if any → Purchase order, if there's no ASN and open with `receipt.open`.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the item | `sku` | Scan | — |
| 2 | Quantity refused | `qty` | Enter number | — |
| 3 | Reason | `reason` | Choose | — |
| 4 | Note | `note` | Type | can be skipped; behind "More details" |

When finished it says: *Refused {qty} of {sku} ({reason}).*

```mermaid
flowchart TD
  inicio(["Tap Rechazar en andén"])
  previo0["Scan the dock door"]
  previo1["Advance ship notice (ASN), if any (can be skipped)"]
  previo2["Purchase order, if there's no ASN (can be skipped)"]
  previo_cmd[["Opens with receipt.open (once)"]]
  p0["Scan: Scan the item"]
  p1["Enter number: Quantity refused"]
  p2["Choose: Reason"]
  d3{"Tapped 'More details'?"}
  p3["Type: Note · can be skipped · behind 'More details'"]
  comando[["Sends receipt.refuse"]]
  fin(["Green notice: Refused «qty» of «sku» («reason»)."])
  salida(["Exit to menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> p2
  p2 --> d3
  d3 -->|"yes"| p3
  p3 --> comando
  d3 -->|"no"| comando
  comando -.->|"the server rejects: red warning and fix"| p3
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

<a id="flujo-receive-unknown"></a>

## ❓ Unknown item (`receive_unknown`)

Command it calls at the end: `receipt.receive_unknown` · permission `receipt.receive_line` · repeats without leaving.

Prior step (once): Scan the dock door → Advance ship notice (ASN), if any → Purchase order, if there's no ASN and open with `receipt.open`.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan or type what the label says | `scannedCode` | Scan | — |
| 2 | Quantity | `qty` | Enter number | — |
| 3 | Describe the goods (color, brand, packaging) | `description` | Type | — |

When finished it says: *Recorded {qty} of "{scannedCode}" as an unknown item.*

```mermaid
flowchart TD
  inicio(["Tap Artículo desconocido"])
  previo0["Scan the dock door"]
  previo1["Advance ship notice (ASN), if any (can be skipped)"]
  previo2["Purchase order, if there's no ASN (can be skipped)"]
  previo_cmd[["Opens with receipt.open (once)"]]
  p0["Scan: Scan or type what the label says"]
  p1["Enter number: Quantity"]
  p2["Type: Describe the goods (color, brand, packaging)"]
  comando[["Sends receipt.receive_unknown"]]
  fin(["Green notice: Recorded «qty» of '«scannedCode»' as an unknown item."])
  salida(["Exit to menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"the server rejects: red warning and fix"| p2
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

<a id="flujo-putaway-pallet"></a>

## 🏗️ Put away pallet (`putaway_pallet`)

Command it calls at the end: `putaway.confirm_lpn` · permission `putaway.confirm` · repeats without leaving.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the pallet (LPN) | `lpnCode` | Scan | — |
| 2 | Scan the destination location | `toLocationCode` | Scan | — |
| 3 | Reason if it's not the suggested one | `overrideReason` | Type | can be skipped |

When finished it says: *Pallet {lpnCode} put away at {toLocationCode}.*

```mermaid
flowchart TD
  inicio(["Tap Acomodar tarima"])
  p0["Scan: Scan the pallet (LPN)"]
  p1["Scan: Scan the destination location"]
  p2["Type: Reason if it's not the suggested one · can be skipped"]
  comando[["Sends putaway.confirm_lpn"]]
  fin(["Green notice: Pallet «lpnCode» put away at «toLocationCode»."])
  salida(["Exit to menu"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"the server rejects: red warning and fix"| p2
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

<a id="flujo-inspect"></a>

## 🔬 Inspect (`inspect`)

Command it calls at the end: `receipt.inspection_decide` · permission `receipt.inspection_decide` · repeats without leaving.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the inspection (INS-…) | `inspectionNumber` | Scan | — |
| 2 | Decision | `result` | Choose | — |
| 3 | Quantity approved (if partial) | `acceptedQty` | Enter number | only if result is partial; can be skipped |
| 4 | Quantity rejected (if partial) | `rejectedQty` | Enter number | only if result is partial; can be skipped |
| 5 | Rejected goods go to | `disposition` | Choose | only if result is rejected or partial; can be skipped |
| 6 | Reason / note | `note` | Type | can be skipped; behind "More details" |

When finished it says: *Inspection {inspectionNumber}: {result}.*

```mermaid
flowchart TD
  inicio(["Tap Inspeccionar"])
  p0["Scan: Scan the inspection (INS-…)"]
  p1["Choose: Decision"]
  d2{"¿result is partial?"}
  p2["Enter number: Quantity approved (if partial) · can be skipped"]
  d3{"¿result is partial?"}
  p3["Enter number: Quantity rejected (if partial) · can be skipped"]
  d4{"¿result is rejected or partial?"}
  p4["Choose: Rejected goods go to · can be skipped"]
  d5{"Tapped 'More details'?"}
  p5["Type: Reason / note · can be skipped · behind 'More details'"]
  comando[["Sends receipt.inspection_decide"]]
  fin(["Green notice: Inspection «inspectionNumber»: «result»."])
  salida(["Exit to menu"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"yes"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"yes"| p4
  p4 --> d5
  d4 -->|"no"| d5
  d5 -->|"yes"| p5
  p5 --> comando
  d5 -->|"no"| comando
  comando -.->|"the server rejects: red warning and fix"| p5
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

<a id="flujo-putaway"></a>

## 📦 Put away (`putaway`)

Command it calls at the end: `putaway.confirm` · permission `putaway.confirm` · works with putaway tasks.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the destination location | `toLocationCode` | Scan | — |
| 2 | Quantity | `qty` | Enter number | can be skipped; the task's value is accepted without asking |
| 3 | Reason if it's not the suggested one | `overrideReason` | Type | only if toLocationCode isn't what the task asked for; can be skipped |

When finished it says: *Put away {qty|task.qty} of {task.sku} in {toLocationCode}.*

```mermaid
flowchart TD
  inicio(["Tap Acomodar"])
  tarea["Take the task from the list (or it arrives on its own when the previous one ends)"]
  p0["Scan: Scan the destination location"]
  p1["Enter number: Quantity · can be skipped · the task's value is accepted without asking"]
  d2{"¿toLocationCode isn't what the task asked for?"}
  p2["Type: Reason if it's not the suggested one · can be skipped"]
  comando[["Sends putaway.confirm"]]
  fin(["Green notice: Put away «qty or task.qty» of «task.sku» in «toLocationCode»."])
  salida(["Exit to menu"])
  x0>"Location full (putaway.report_full)"]
  x1>"Leave unfinished (putaway.pause)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"doesn't match: warning and scan again"| p0
  p0 --> p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 --> comando
  d2 -->|"no"| comando
  comando -.->|"the server rejects: red warning and fix"| p2
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
  p0 -.->|"button"| x0
  x0 -.-> salida
  p0 -.->|"button"| x1
  x1 -.-> salida
```

<a id="flujo-pick"></a>

## 🛒 Pick (`pick`)

Command it calls at the end: `pick.confirm` · permission `pick.confirm` · works with pick tasks.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the location | `locationCode` | Scan | — |
| 2 | Scan the item | `sku` | Scan | — |
| 3 | Lot | `lotCode` | Scan | only if the task has lot code; can be skipped |
| 4 | Quantity | `qty` | Enter number | if the task asks for 1, it isn't asked |
| 5 | Actual weight (kg), if variable-weight | `actualWeightKg` | Enter number | only if the task has catch weight; can be skipped |

When finished it says: *Picked {qty} of {sku} from {locationCode}.*

```mermaid
flowchart TD
  inicio(["Tap Surtir"])
  tarea["Take the task from the list (or it arrives on its own when the previous one ends)"]
  p0["Scan: Scan the location"]
  p1["Scan: Scan the item"]
  d2{"¿the task has lot code?"}
  p2["Scan: Lot · can be skipped"]
  p3["Enter number: Quantity · if the task asks for 1, it isn't asked"]
  d4{"¿the task has catch weight?"}
  p4["Enter number: Actual weight (kg), if variable-weight · can be skipped"]
  comando[["Sends pick.confirm"]]
  fin(["Green notice: Picked «qty» of «sku» from «locationCode»."])
  salida(["Exit to menu"])
  x0>"Report shortage (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"doesn't match: warning and scan again"| p0
  p0 --> p1
  p1 -.->|"doesn't match: warning and scan again"| p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 -.->|"doesn't match: warning and scan again"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> d4
  d4 -->|"yes"| p4
  p4 --> comando
  d4 -->|"no"| comando
  comando -.->|"the server rejects: red warning and fix"| p4
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
  p0 -.->|"button"| x0
  x0 -.-> salida
```

<a id="flujo-pick-cluster"></a>

## 🛒 Pick to cart (`pick_cluster`)

Command it calls at the end: `pick.confirm` · permission `pick.confirm` · works with pick tasks.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the location | `locationCode` | Scan | — |
| 2 | Scan the item | `sku` | Scan | — |
| 3 | Lot | `lotCode` | Scan | only if the task has lot code; can be skipped |
| 4 | Quantity | `qty` | Enter number | if the task asks for 1, it isn't asked |
| 5 | Scan the order's container | `containerCode` | Scan | — |

When finished it says: *Picked {qty} of {sku} from {locationCode} into container {containerCode}.*

```mermaid
flowchart TD
  inicio(["Tap Surtir a carrito"])
  tarea["Take the task from the list (or it arrives on its own when the previous one ends)"]
  p0["Scan: Scan the location"]
  p1["Scan: Scan the item"]
  d2{"¿the task has lot code?"}
  p2["Scan: Lot · can be skipped"]
  p3["Enter number: Quantity · if the task asks for 1, it isn't asked"]
  p4["Scan: Scan the order's container"]
  comando[["Sends pick.confirm"]]
  fin(["Green notice: Picked «qty» of «sku» from «locationCode» into container «containerCode»."])
  salida(["Exit to menu"])
  x0>"Report shortage (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"doesn't match: warning and scan again"| p0
  p0 --> p1
  p1 -.->|"doesn't match: warning and scan again"| p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 -.->|"doesn't match: warning and scan again"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 -.->|"doesn't match: warning and scan again"| p4
  p4 --> comando
  comando -.->|"the server rejects: red warning and fix"| p4
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
  p0 -.->|"button"| x0
  x0 -.-> salida
```

<a id="flujo-pick-over"></a>

## ➕ Picked too many (`pick_over`)

Command it calls at the end: `pick.confirm` · permission `pick.confirm` · works with pick tasks.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the location | `locationCode` | Scan | — |
| 2 | Scan the item | `sku` | Scan | — |
| 3 | Lot | `lotCode` | Scan | only if the task has lot code; can be skipped |
| 4 | Quantity you took | `qty` | Enter number | entered twice |
| 5 | Do you confirm that you took too many? | `confirmOverPick` | Choose | — |

When finished it says: *Picked {qty} of {sku} from {locationCode} (overpick, confirmed).*

```mermaid
flowchart TD
  inicio(["Tap Surtí de más"])
  tarea["Take the task from the list (or it arrives on its own when the previous one ends)"]
  p0["Scan: Scan the location"]
  p1["Scan: Scan the item"]
  d2{"¿the task has lot code?"}
  p2["Scan: Lot · can be skipped"]
  p3["Enter number: Quantity you took · entered twice"]
  p4["Choose: Do you confirm that you took too many?"]
  comando[["Sends pick.confirm"]]
  fin(["Green notice: Picked «qty» of «sku» from «locationCode» (overpick, confirmed)."])
  salida(["Exit to menu"])
  x0>"Report shortage (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"doesn't match: warning and scan again"| p0
  p0 --> p1
  p1 -.->|"doesn't match: warning and scan again"| p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 -.->|"doesn't match: warning and scan again"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"the server rejects: red warning and fix"| p4
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
  p0 -.->|"button"| x0
  x0 -.-> salida
```

<a id="flujo-pick-empty"></a>

## 🕳️ Empty location (`pick_empty`)

Command it calls at the end: `pick.location_empty` · permission `pick.location_empty` · works with pick tasks.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the empty location | `locationCode` | Scan | — |
| 2 | Comment | `reason` | Type | can be skipped; behind "More details" |

When finished it says: *Location {locationCode} reported empty.*

```mermaid
flowchart TD
  inicio(["Tap Ubicación vacía"])
  tarea["Take the task from the list (or it arrives on its own when the previous one ends)"]
  p0["Scan: Scan the empty location"]
  d1{"Tapped 'More details'?"}
  p1["Type: Comment · can be skipped · behind 'More details'"]
  comando[["Sends pick.location_empty"]]
  fin(["Green notice: Location «locationCode» reported empty."])
  salida(["Exit to menu"])
  x0>"Report shortage (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"doesn't match: warning and scan again"| p0
  p0 --> d1
  d1 -->|"yes"| p1
  p1 --> comando
  d1 -->|"no"| comando
  comando -.->|"the server rejects: red warning and fix"| p1
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
  p0 -.->|"button"| x0
  x0 -.-> salida
```

<a id="flujo-pick-damaged"></a>

## 💥 Damaged item (`pick_damaged`)

Command it calls at the end: `pick.damaged` · permission `pick.damaged` · works with pick tasks.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the location | `locationCode` | Scan | — |
| 2 | Scan the damaged item | `sku` | Scan | — |
| 3 | Damaged pieces | `damagedQty` | Enter number | — |
| 4 | What the damage is | `reason` | Type | — |

When finished it says: *Reported {damagedQty} of {sku} damaged at {locationCode}.*

```mermaid
flowchart TD
  inicio(["Tap Artículo dañado"])
  tarea["Take the task from the list (or it arrives on its own when the previous one ends)"]
  p0["Scan: Scan the location"]
  p1["Scan: Scan the damaged item"]
  p2["Enter number: Damaged pieces"]
  p3["Type: What the damage is"]
  comando[["Sends pick.damaged"]]
  fin(["Green notice: Reported «damagedQty» of «sku» damaged at «locationCode»."])
  salida(["Exit to menu"])
  x0>"Report shortage (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"doesn't match: warning and scan again"| p0
  p0 --> p1
  p1 -.->|"doesn't match: warning and scan again"| p1
  p1 --> p2
  p2 --> p3
  p3 --> comando
  comando -.->|"the server rejects: red warning and fix"| p3
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
  p0 -.->|"button"| x0
  x0 -.-> salida
```

<a id="flujo-pick-alternate"></a>

## ↪️ Pick from another location (`pick_alternate`)

Command it calls at the end: `pick.from_alternate` · permission `pick.from_alternate` · works with pick tasks.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the location you're taking from | `locationCode` | Scan | — |
| 2 | Scan the item | `sku` | Scan | — |
| 3 | Quantity | `qty` | Enter number | if the task asks for 1, it isn't asked |
| 4 | Reason | `reason` | Type | — |

When finished it says: *Picked {qty} of {sku} from {locationCode} (alternate location).*

```mermaid
flowchart TD
  inicio(["Tap Surtir de otra ubicación"])
  tarea["Take the task from the list (or it arrives on its own when the previous one ends)"]
  p0["Scan: Scan the location you're taking from"]
  p1["Scan: Scan the item"]
  p2["Enter number: Quantity · if the task asks for 1, it isn't asked"]
  p3["Type: Reason"]
  comando[["Sends pick.from_alternate"]]
  fin(["Green notice: Picked «qty» of «sku» from «locationCode» (alternate location)."])
  salida(["Exit to menu"])
  x0>"Report shortage (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 -.->|"doesn't match: warning and scan again"| p1
  p1 --> p2
  p2 --> p3
  p3 --> comando
  comando -.->|"the server rejects: red warning and fix"| p3
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
  p0 -.->|"button"| x0
  x0 -.-> salida
```

<a id="flujo-pick-substitute"></a>

## 🔄 Substitute item (`pick_substitute`)

Command it calls at the end: `pick.substitute` · permission `pick.substitute` · works with pick tasks.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the substitute's location | `locationCode` | Scan | — |
| 2 | Scan the substitute | `sku` | Scan | — |
| 3 | Lot | `lotCode` | Scan | only if the item is lot-controlled; can be skipped |
| 4 | Substitute quantity | `qty` | Enter number | — |
| 5 | Reason | `reason` | Type | — |

When finished it says: *Substituted: {qty} of {sku} from {locationCode}.*

```mermaid
flowchart TD
  inicio(["Tap Sustituir artículo"])
  tarea["Take the task from the list (or it arrives on its own when the previous one ends)"]
  p0["Scan: Scan the substitute's location"]
  p1["Scan: Scan the substitute"]
  d2{"¿the item is lot-controlled?"}
  p2["Scan: Lot · can be skipped"]
  p3["Enter number: Substitute quantity"]
  p4["Type: Reason"]
  comando[["Sends pick.substitute"]]
  fin(["Green notice: Substituted: «qty» of «sku» from «locationCode»."])
  salida(["Exit to menu"])
  x0>"Report shortage (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"the server rejects: red warning and fix"| p4
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
  p0 -.->|"button"| x0
  x0 -.-> salida
```

<a id="flujo-pick-undo"></a>

## ↩️ Undo pick (`pick_undo`)

Command it calls at the end: `pick.undo` · permission `pick.undo` · works with pick tasks.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Quantity you're returning to the location | `qty` | Enter number | entered twice |
| 2 | What happened | `reason` | Type | — |

When finished it says: *Returned {qty} of {task.sku} to {task.from_location}.*

```mermaid
flowchart TD
  inicio(["Tap Deshacer surtido"])
  tarea["Take the task from the list (or it arrives on its own when the previous one ends)"]
  p0["Enter number: Quantity you're returning to the location · entered twice"]
  p1["Type: What happened"]
  comando[["Sends pick.undo"]]
  fin(["Green notice: Returned «qty» of «task.sku» to «task.from_location»."])
  salida(["Exit to menu"])
  x0>"Report shortage (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"the server rejects: red warning and fix"| p1
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
  p0 -.->|"button"| x0
  x0 -.-> salida
```

<a id="flujo-replenish"></a>

## 🔁 Replenish (`replenish`)

Command it calls at the end: `replenish.confirm` · permission `replenish.confirm` · works with replenish tasks.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the picking location | `toLocationCode` | Scan | — |

When finished it says: *Replenished {task.sku} at {toLocationCode}[: {result.qty|task.qty} pcs].*

```mermaid
flowchart TD
  inicio(["Tap Reabastecer"])
  tarea["Take the task from the list (or it arrives on its own when the previous one ends)"]
  p0["Scan: Scan the picking location"]
  comando[["Sends replenish.confirm"]]
  fin(["Green notice: Replenished «task.sku» at «toLocationCode»: «result.qty or task.qty» pcs."])
  salida(["Exit to menu"])
  x0>"Source out of stock (replenish.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"doesn't match: warning and scan again"| p0
  p0 --> comando
  comando -.->|"the server rejects: red warning and fix"| p0
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
  p0 -.->|"button"| x0
  x0 -.-> salida
```

<a id="flujo-count"></a>

## 🔢 Count (`count`)

Command it calls at the end: `count.submit` · permission `count.submit` · works with count tasks.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the item | `sku` | Scan | — |
| 2 | Lot | `lotCode` | Scan | only if the item is lot-controlled; can be skipped |
| 3 | Quantity counted | `qty` | Enter number | — |

When finished it says: *Count of {task.from_location|task.to_location} sent: {lineCount} lines.*

```mermaid
flowchart TD
  inicio(["Tap Contar"])
  tarea["Take the task from the list (or it arrives on its own when the previous one ends)"]
  p0["Scan: Scan the item"]
  d1{"¿the item is lot-controlled?"}
  p1["Scan: Lot · can be skipped"]
  p2["Enter number: Quantity counted"]
  comando[["Finish: sends count.submit with all the lines"]]
  fin(["Green notice: Count of «task.from_location or task.to_location» sent: «lineCount» lines."])
  salida(["Exit to menu"])
  inicio --> tarea
  tarea --> p0
  p0 --> d1
  d1 -->|"yes"| p1
  p1 --> p2
  d1 -->|"no"| p2
  p2 -.->|"another line"| p0
  p2 -->|"Finish"| comando
  comando -.->|"the server rejects: red warning and fix"| p2
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
```

<a id="flujo-transfer-receive"></a>

## 🚚 Receive transfer (`transfer_receive`)

Command it calls at the end: `inventory.transfer_receive` · permission `inventory.transfer_receive` · repeats without leaving.

Prior step (once): Scan the transfer number and open with `inventory.transfer_receipt_start`.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the item | `sku` | Scan | — |
| 2 | Lot | `lotCode` | Scan | only if the item is lot-controlled; can be skipped |
| 3 | Quantity | `qty` | Enter number | suggested: 1 |
| 4 | Scan where you're leaving it | `toLocationCode` | Scan | — |
| 5 | Condition: good or damaged | `condition` | Type | can be skipped; behind "More details"; suggested: bueno |

When finished it says: *Received {qty} of {sku}[ lot {lotCode}] from the transfer at {toLocationCode}.*

```mermaid
flowchart TD
  inicio(["Tap Recibir traspaso"])
  previo0["Scan the transfer number"]
  previo_cmd[["Opens with inventory.transfer_receipt_start (once)"]]
  p0["Scan: Scan the item"]
  d1{"¿the item is lot-controlled?"}
  p1["Scan: Lot · can be skipped"]
  p2["Enter number: Quantity · suggested: 1"]
  p3["Scan: Scan where you're leaving it"]
  d4{"Tapped 'More details'?"}
  p4["Type: Condition: good or damaged · can be skipped · behind 'More details' · suggested: bueno"]
  comando[["Sends inventory.transfer_receive"]]
  fin(["Green notice: Received «qty» of «sku» lot «lotCode» from the transfer at «toLocationCode»."])
  salida(["Exit to menu"])
  inicio --> previo0
  previo0 --> previo_cmd
  previo_cmd --> p0
  p0 --> d1
  d1 -->|"yes"| p1
  p1 --> p2
  d1 -->|"no"| p2
  p2 --> p3
  p3 --> d4
  d4 -->|"yes"| p4
  p4 --> comando
  d4 -->|"no"| comando
  comando -.->|"the server rejects: red warning and fix"| p4
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

<a id="flujo-load"></a>

## 🚚 Load truck (`load`)

Command it calls at the end: `load.scan` · permission `load.scan` · repeats without leaving.

Prior step (once): Scan the load → Scan the dock door and open with `load.start`.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the box or pallet you're loading | `containerCode` | Scan | — |

When finished it says: *{containerCode} loaded onto the load.*

```mermaid
flowchart TD
  inicio(["Tap Cargar camión"])
  previo0["Scan the load"]
  previo1["Scan the dock door"]
  previo_cmd[["Opens with load.start (once)"]]
  p0["Scan: Scan the box or pallet you're loading"]
  comando[["Sends load.scan"]]
  fin(["Green notice: «containerCode» loaded onto the load."])
  salida(["Exit to menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo_cmd
  previo_cmd --> p0
  p0 --> comando
  comando -.->|"the server rejects: red warning and fix"| p0
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

<a id="flujo-lpn-build"></a>

## 🧱 Build pallet (`lpn_build`)

Command it calls at the end: `lpn.build` · permission `lpn.build` · repeats without leaving.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the location where you're building | `locationCode` | Scan | — |
| 2 | Scan the pallet label (blank = new) | `lpnCode` | Scan | can be skipped |
| 3 | Pallet type (GMA-48X40, EUR-1200X800…) | `typeCode` | Type | can be skipped; behind "More details" |
| 4 | Scan the item or its case | `sku` | Scan | — |
| 5 | Lot | `lotCode` | Scan | only if the item is lot-controlled; can be skipped |
| 6 | Quantity (in the unit you scanned) | `qty` | Enter number | entered twice |

When finished it says: *Added {qty} of {sku} to pallet {lpnCode|result.lpnCode|result.code}.*

```mermaid
flowchart TD
  inicio(["Tap Armar tarima"])
  p0["Scan: Scan the location where you're building"]
  p1["Scan: Scan the pallet label (blank = new) · can be skipped"]
  d2{"Tapped 'More details'?"}
  p2["Type: Pallet type (GMA-48X40, EUR-1200X800…) · can be skipped · behind 'More details'"]
  p3["Scan: Scan the item or its case"]
  d4{"¿the item is lot-controlled?"}
  p4["Scan: Lot · can be skipped"]
  p5["Enter number: Quantity (in the unit you scanned) · entered twice"]
  comando[["Sends lpn.build"]]
  fin(["Green notice: Added «qty» of «sku» to pallet «lpnCode or result.lpnCode or result.code»."])
  salida(["Exit to menu"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> d4
  d4 -->|"yes"| p4
  p4 --> p5
  d4 -->|"no"| p5
  p5 --> comando
  comando -.->|"the server rejects: red warning and fix"| p5
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

<a id="flujo-lpn-nest"></a>

## 📦 Case to pallet (`lpn_nest`)

Command it calls at the end: `lpn.nest` · permission `lpn.nest` · repeats without leaving.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the pallet | `parentLpnCode` | Scan | — |
| 2 | Scan the case you're adding | `lpnCode` | Scan | — |

When finished it says: *Box {lpnCode} added to pallet {parentLpnCode}.*

```mermaid
flowchart TD
  inicio(["Tap Caja a tarima"])
  p0["Scan: Scan the pallet"]
  p1["Scan: Scan the case you're adding"]
  comando[["Sends lpn.nest"]]
  fin(["Green notice: Box «lpnCode» added to pallet «parentLpnCode»."])
  salida(["Exit to menu"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"the server rejects: red warning and fix"| p1
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

<a id="flujo-lpn-move"></a>

## 🚜 Move full pallet (`lpn_move`)

Command it calls at the end: `lpn.move` · permission `lpn.move` · repeats without leaving.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the pallet (LPN) | `lpnCode` | Scan | — |
| 2 | Scan the destination location | `toLocationCode` | Scan | — |

When finished it says: *Pallet {lpnCode} moved to {toLocationCode}.*

```mermaid
flowchart TD
  inicio(["Tap Mover tarima completa"])
  p0["Scan: Scan the pallet (LPN)"]
  p1["Scan: Scan the destination location"]
  comando[["Sends lpn.move"]]
  fin(["Green notice: Pallet «lpnCode» moved to «toLocationCode»."])
  salida(["Exit to menu"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"the server rejects: red warning and fix"| p1
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

<a id="flujo-lpn-close"></a>

## 🔒 Close pallet (`lpn_close`)

Command it calls at the end: `lpn.close` · permission `lpn.close` · repeats without leaving.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the pallet | `lpnCode` | Scan | — |
| 2 | Measured height (cm), if you measured it | `heightCm` | Enter number | can be skipped; behind "More details" |
| 3 | Scale weight (kg), if you weighed it | `weightKg` | Enter number | can be skipped; behind "More details" |

When finished it says: *Pallet {lpnCode} closed.*

```mermaid
flowchart TD
  inicio(["Tap Cerrar tarima"])
  p0["Scan: Scan the pallet"]
  d1{"Tapped 'More details'?"}
  p1["Enter number: Measured height (cm), if you measured it · can be skipped · behind 'More details'"]
  d2{"Tapped 'More details'?"}
  p2["Enter number: Scale weight (kg), if you weighed it · can be skipped · behind 'More details'"]
  comando[["Sends lpn.close"]]
  fin(["Green notice: Pallet «lpnCode» closed."])
  salida(["Exit to menu"])
  inicio --> p0
  p0 --> d1
  d1 -->|"yes"| p1
  p1 --> d2
  d1 -->|"no"| d2
  d2 -->|"yes"| p2
  p2 --> comando
  d2 -->|"no"| comando
  comando -.->|"the server rejects: red warning and fix"| p2
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

<a id="flujo-lpn-dismantle"></a>

## 🪓 Break down pallet (`lpn_dismantle`)

Command it calls at the end: `lpn.dismantle` · permission `lpn.dismantle` · repeats without leaving.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the pallet you're breaking down | `lpnCode` | Scan | — |
| 2 | Reason | `reason` | Type | — |

When finished it says: *Pallet {lpnCode} broken down.*

```mermaid
flowchart TD
  inicio(["Tap Desarmar tarima"])
  p0["Scan: Scan the pallet you're breaking down"]
  p1["Type: Reason"]
  comando[["Sends lpn.dismantle"]]
  fin(["Green notice: Pallet «lpnCode» broken down."])
  salida(["Exit to menu"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"the server rejects: red warning and fix"| p1
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

<a id="flujo-move"></a>

## ↔️ Move (`move`)

Command it calls at the end: `inventory.move` · permission `inventory.move` · repeats without leaving.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the source location | `fromLocationCode` | Scan | — |
| 2 | Scan the item | `sku` | Scan | — |
| 3 | Lot | `lotCode` | Scan | only if the item is lot-controlled; can be skipped |
| 4 | Quantity | `qty` | Enter number | — |
| 5 | Scan the destination location | `toLocationCode` | Scan | — |

When finished it says: *Moved {result.qty|qty} pcs of {sku}[ lot {lotCode}] from {fromLocationCode} to {toLocationCode}.*

```mermaid
flowchart TD
  inicio(["Tap Mover"])
  p0["Scan: Scan the source location"]
  p1["Scan: Scan the item"]
  d2{"¿the item is lot-controlled?"}
  p2["Scan: Lot · can be skipped"]
  p3["Enter number: Quantity"]
  p4["Scan: Scan the destination location"]
  comando[["Sends inventory.move"]]
  fin(["Green notice: Moved «result.qty or qty» pcs of «sku» lot «lotCode» from «fromLocationCode» to «toLocationCode»."])
  salida(["Exit to menu"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"the server rejects: red warning and fix"| p4
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

<a id="flujo-yard-check-in"></a>

## 🚛 Gatehouse (`yard_check_in`)

Command it calls at the end: `yard.check_in` · permission `yard.check_in` · repeats without leaving.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan or type the trailer number | `number` | Scan | — |
| 2 | Carrier | `carrierCode` | Scan | can be skipped |
| 3 | Is it loaded or empty? | `loadState` | Choose | — |
| 4 | Scan the seal | `sealNumber` | Scan | can be skipped |
| 5 | Appointment reference (ASN or shipment), if any | `appointmentReference` | Scan | can be skipped |
| 6 | License plate | `plate` | Type | can be skipped |
| 7 | Driver's name | `driverName` | Type | can be skipped |
| 8 | Equipment type | `kind` | Choose | suggested: trailer |

When finished it says: *Check-in recorded: {number} ({loadState}).*

```mermaid
flowchart TD
  inicio(["Tap Caseta"])
  p0["Scan: Scan or type the trailer number"]
  p1["Scan: Carrier · can be skipped"]
  p2["Choose: Is it loaded or empty?"]
  p3["Scan: Scan the seal · can be skipped"]
  p4["Scan: Appointment reference (ASN or shipment), if any · can be skipped"]
  p5["Type: License plate · can be skipped"]
  p6["Type: Driver's name · can be skipped"]
  p7["Choose: Equipment type · suggested: trailer"]
  comando[["Sends yard.check_in"]]
  fin(["Green notice: Check-in recorded: «number» («loadState»)."])
  salida(["Exit to menu"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> p3
  p3 --> p4
  p4 --> p5
  p5 --> p6
  p6 --> p7
  p7 --> comando
  comando -.->|"the server rejects: red warning and fix"| p7
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

<a id="flujo-yard-move"></a>

## 🚚 Move trailer (`yard_move`)

Command it calls at the end: `yard.move_confirm` · permission `yard.move_confirm` · works with yard_move tasks.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the trailer | `number` | Scan | — |
| 2 | Scan where it is (slot or door) | `fromCode` | Scan | — |
| 3 | Scan where you left it | `toCode` | Scan | — |
| 4 | Reason if it's not the task's destination | `overrideReason` | Type | only if toCode isn't what the task asked for; can be skipped |

When finished it says: *Trailer {number} moved to {toCode}.*

```mermaid
flowchart TD
  inicio(["Tap Mover remolque"])
  tarea["Take the task from the list (or it arrives on its own when the previous one ends)"]
  p0["Scan: Scan the trailer"]
  p1["Scan: Scan where it is (slot or door)"]
  p2["Scan: Scan where you left it"]
  d3{"¿toCode isn't what the task asked for?"}
  p3["Type: Reason if it's not the task's destination · can be skipped"]
  comando[["Sends yard.move_confirm"]]
  fin(["Green notice: Trailer «number» moved to «toCode»."])
  salida(["Exit to menu"])
  inicio --> tarea
  tarea --> p0
  p0 -.->|"doesn't match: warning and scan again"| p0
  p0 --> p1
  p1 -.->|"doesn't match: warning and scan again"| p1
  p1 --> p2
  p2 -.->|"doesn't match: warning and scan again"| p2
  p2 --> d3
  d3 -->|"yes"| p3
  p3 --> comando
  d3 -->|"no"| comando
  comando -.->|"the server rejects: red warning and fix"| p3
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
```

<a id="flujo-return-receive"></a>

## ↩️ Receive return (`return_receive`)

Command it calls at the end: `rma.receive_line` · permission `rma.receive_line` · repeats without leaving.

Prior step (once): Scan the returns table → Scan the RMA and open with `rma.receive_open`.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the item | `sku` | Scan | — |
| 2 | Quantity | `qty` | Enter number | suggested: 1 |
| 3 | Lot | `lotCode` | Scan | only if the item is lot-controlled; can be skipped |
| 4 | Expiration date | `expiryDate` | Enter date | only if the item tracks expiration dates; can be skipped |
| 5 | Serial number | `serial` | Scan | only if the item is serial-controlled; can be skipped |
| 6 | What condition is it in? | `condition` | Choose | suggested: good |
| 7 | Note | `note` | Type | can be skipped; behind "More details" |

When finished it says: *Received {qty} of {sku} on the return ({condition}).*

```mermaid
flowchart TD
  inicio(["Tap Recibir devolución"])
  previo0["Scan the returns table"]
  previo1["Scan the RMA (can be skipped)"]
  previo_cmd[["Opens with rma.receive_open (once)"]]
  p0["Scan: Scan the item"]
  p1["Enter number: Quantity · suggested: 1"]
  d2{"¿the item is lot-controlled?"}
  p2["Scan: Lot · can be skipped"]
  d3{"¿the item tracks expiration dates?"}
  p3["Enter date: Expiration date · can be skipped"]
  d4{"¿the item is serial-controlled?"}
  p4["Scan: Serial number · can be skipped"]
  p5["Choose: What condition is it in? · suggested: good"]
  d6{"Tapped 'More details'?"}
  p6["Type: Note · can be skipped · behind 'More details'"]
  comando[["Sends rma.receive_line"]]
  fin(["Green notice: Received «qty» of «sku» on the return («condition»)."])
  salida(["Exit to menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"yes"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"yes"| p4
  p4 --> p5
  d4 -->|"no"| p5
  p5 --> d6
  d6 -->|"yes"| p6
  p6 --> comando
  d6 -->|"no"| comando
  comando -.->|"the server rejects: red warning and fix"| p6
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

<a id="flujo-return-inspect"></a>

## 🔍 Inspect return (`return_inspect`)

Command it calls at the end: `rma.inspect` · permission `rma.inspect` · repeats without leaving.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the RMA | `rmaNumber` | Scan | — |
| 2 | Scan the item | `sku` | Scan | — |
| 3 | Lot | `lotCode` | Scan | only if the item is lot-controlled; can be skipped |
| 4 | Serial number | `serial` | Scan | only if the item is serial-controlled; can be skipped |
| 5 | Quantity | `qty` | Enter number | suggested: 1 |
| 6 | Destination | `disposition` | Choose | — |
| 7 | Destination location (if it goes back to available) | `toLocationCode` | Scan | only if disposition is restock; can be skipped |
| 8 | Reason | `reason` | Type | can be skipped; behind "More details" |

When finished it says: *Return {rmaNumber}: {qty} of {sku} to {disposition}.*

```mermaid
flowchart TD
  inicio(["Tap Inspeccionar devolución"])
  p0["Scan: Scan the RMA"]
  p1["Scan: Scan the item"]
  d2{"¿the item is lot-controlled?"}
  p2["Scan: Lot · can be skipped"]
  d3{"¿the item is serial-controlled?"}
  p3["Scan: Serial number · can be skipped"]
  p4["Enter number: Quantity · suggested: 1"]
  p5["Choose: Destination"]
  d6{"¿disposition is restock?"}
  p6["Scan: Destination location (if it goes back to available) · can be skipped"]
  d7{"Tapped 'More details'?"}
  p7["Type: Reason · can be skipped · behind 'More details'"]
  comando[["Sends rma.inspect"]]
  fin(["Green notice: Return «rmaNumber»: «qty» of «sku» to «disposition»."])
  salida(["Exit to menu"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"yes"| p3
  p3 --> p4
  d3 -->|"no"| p4
  p4 --> p5
  p5 --> d6
  d6 -->|"yes"| p6
  p6 --> d7
  d6 -->|"no"| d7
  d7 -->|"yes"| p7
  p7 --> comando
  d7 -->|"no"| comando
  comando -.->|"the server rejects: red warning and fix"| p7
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

<a id="flujo-kit-stage"></a>

## 🧩 Stage components (`kit_stage`)

Command it calls at the end: `kit.stage` · permission `kit.stage` · repeats without leaving.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the kit order | `woNumber` | Scan | — |
| 2 | Scan the source location | `fromLocationCode` | Scan | — |
| 3 | Scan the component | `sku` | Scan | — |
| 4 | Lot | `lotCode` | Scan | only if the item is lot-controlled; can be skipped |
| 5 | Quantity | `qty` | Enter number | — |

When finished it says: *Took {qty} of {sku} to order {woNumber}.*

```mermaid
flowchart TD
  inicio(["Tap Llevar componentes"])
  p0["Scan: Scan the kit order"]
  p1["Scan: Scan the source location"]
  p2["Scan: Scan the component"]
  d3{"¿the item is lot-controlled?"}
  p3["Scan: Lot · can be skipped"]
  p4["Enter number: Quantity"]
  comando[["Sends kit.stage"]]
  fin(["Green notice: Took «qty» of «sku» to order «woNumber»."])
  salida(["Exit to menu"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> d3
  d3 -->|"yes"| p3
  p3 --> p4
  d3 -->|"no"| p4
  p4 --> comando
  comando -.->|"the server rejects: red warning and fix"| p4
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

<a id="flujo-kit-build"></a>

## 🎁 Build kit (`kit_build`)

Command it calls at the end: `kit.build` · permission `kit.build` · repeats without leaving.

| # | Screen | Field | Type | Notes |
|---|---|---|---|---|
| 1 | Scan the kit order | `woNumber` | Scan | — |
| 2 | Kits built | `qty` | Enter number | suggested: 1 |
| 3 | Kit lot | `kitLotCode` | Scan | can be skipped |

When finished it says: *Built {qty} kits from order {woNumber}.*

```mermaid
flowchart TD
  inicio(["Tap Armar kit"])
  p0["Scan: Scan the kit order"]
  p1["Enter number: Kits built · suggested: 1"]
  p2["Scan: Kit lot · can be skipped"]
  comando[["Sends kit.build"]]
  fin(["Green notice: Built «qty» kits from order «woNumber»."])
  salida(["Exit to menu"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"the server rejects: red warning and fix"| p2
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

