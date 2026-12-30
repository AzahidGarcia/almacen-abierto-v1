# Outbound: orders and waves

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/outbound.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 14 · Queries: 4

## Commands

### `label.print`

Prints a box's label on a registered printer.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `label.print` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `containerId` | text (format uuid) | yes |
| `printerCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/label.print
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "printerCode": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the carton.
- `invalid` (422): The label isn't valid: …
- `not_found` (404): Couldn't find printer "…".

### `order.allocate`

Reserves inventory for an order according to the configured strategy.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `order.allocate` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `orderId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/commands/order.allocate
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `order.cancel`

Cancels an order that hasn't shipped: releases reservations and tasks; what was already picked goes back to its location with restock tasks.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `order.cancel` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `orderId` | text (format uuid) | yes |
| `reason` | text (at least 3 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/order.cancel
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The order is already ….

### `order.create`

Records an outbound order.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `order.create` | no | no | yes, step 70: Outbound orders | core |

| Field | Type | Required | Default | Description |
|---|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |  |
| `orderNumber` | text (1 to 64 characters) | yes |  |  |
| `ownerCode` | text (1 to 64 characters) | no |  |  |
| `customerCode` | text (1 to 64 characters) | no |  |  |
| `carrierCode` | text (1 to 64 characters) | no |  |  |
| `shipTo` | object | no | `{}` |  |
| `shipTo.name` | text (up to 200 characters) | no |  |  |
| `shipTo.contact` | text (up to 200 characters) | no |  |  |
| `shipTo.phone` | text (up to 200 characters) | no |  |  |
| `shipTo.street` | text (up to 200 characters) | no |  |  |
| `shipTo.city` | text (up to 200 characters) | no |  |  |
| `shipTo.state` | text (up to 200 characters) | no |  |  |
| `shipTo.postalCode` | text (up to 200 characters) | no |  |  |
| `shipTo.country` | text (up to 200 characters) | no |  |  |
| `shipTo.reference` | text (up to 200 characters) | no |  |  |
| `priority` | integer (≥ 1, ≤ 99) | no | `50` |  |
| `requestedShipDate` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | no |  |  |
| `lines` | list of objects (minimum 1, maximum 5000) | yes |  |  |
| `lines[].lineNo` | integer (> 0) | no |  |  |
| `lines[].sku` | text (1 to 64 characters) | yes |  |  |
| `lines[].qty` | number (> 0) | yes |  |  |
| `lines[].lotCode` | text (1 to 64 characters) | no |  |  |
| `lines[].customFields` | object | no |  | Campos personalizados de línea de pedido: { "codigo": valor }. Se definen en Campos personalizados. |
| `customFields` | object | no |  | Campos personalizados de pedido de salida: { "codigo": valor }. Se definen en Campos personalizados. |

Minimal example (required fields only):

```http
POST /api/commands/order.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "orderNumber": "DOC-1001",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

### `pack.add`

Puts what was scanned into the carton; checks that it belongs to the order and has already been picked. With piece-by-piece packing, each scan is one piece.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `pack.add` | no | no | no | core → plugin |

| Field | Type | Required | Default |
|---|---|---|---|
| `containerId` | text (format uuid) | yes |  |
| `sku` | text (1 to 64 characters) | yes |  |
| `qty` | number (> 0) | no | `1` |
| `lotCode` | text (1 to 64 characters) | no |  |
| `serial` | text (1 to 64 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/pack.add
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the carton.
- `conflict` (409): The box is already closed.
- `invalid` (422): Piece-by-piece packing: scan each piece, without entering a quantity.

### `pack.close`

Closes the box. If the weight is entered, it's compared against the expected weight (items + box) with the configured tolerance.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `pack.close` | no | no | no | core → plugin |

| Field | Type | Required |
|---|---|---|
| `containerId` | text (format uuid) | yes |
| `weightKg` | number (> 0) | no |
| `heightCm` | number (> 0) | no |

Minimal example (required fields only):

```http
POST /api/commands/pack.close
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the carton.
- `conflict` (409): Box … isn't open.
- `invalid` (422): The box is empty.

### `pack.open`

Opens a box or pallet to pack an order. A box can go on top of a pallet from the same order.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `pack.open` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `orderId` | text (format uuid) | yes |  |
| `containerCode` | text (1 to 64 characters) | no |  |
| `kind` | one of: `box`, `pallet` | no | `"box"` |
| `cartonTypeCode` | text (1 to 64 characters) | no |  |
| `parentContainerCode` | text (1 to 64 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/pack.open
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The order must be picked first.
- `not_found` (404): Couldn't find carton type "…".
- `invalid` (422): A pallet doesn't go on top of another.

### `pick.confirm`

Confirms what was picked by scanning location and item; moves it to the staging zone. Accepts another lot if it meets the strategy, and overpicks within tolerance.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `pick.confirm` | no | no | no | core → plugin |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |
| `locationCode` | text (1 to 64 characters) | yes |
| `sku` | text (1 to 64 characters) | yes |
| `qty` | number (> 0) | yes |
| `lotCode` | text (1 to 64 characters) | no |
| `serial` | text (1 to 64 characters) | no |
| `rotationOverrideReason` | text (5 to 300 characters) | no |
| `actualWeightKg` | number (> 0) | no |
| `containerCode` | text (1 to 64 characters) | no |
| `confirmOverPick` | yes/no | no |

Minimal example (required fields only):

```http
POST /api/commands/pick.confirm
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

### `pick.short`

Reports a short pick: takes what's there, releases the rest, requests a count of the location, looks for another location and, if there's none left, applies the shortage decision.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `pick.short` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |
| `locationCode` | text (1 to 64 characters) | yes |
| `sku` | text (1 to 64 characters) | yes |
| `foundQty` | number (≥ 0) | yes |
| `lotCode` | text (1 to 64 characters) | no |
| `reason` | text (at least 3 characters) | yes |
| `actualWeightKg` | number (> 0) | no |

Minimal example (required fields only):

```http
POST /api/commands/pick.short
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "foundQty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): That task isn't a pick.
- `invalid` (422): You scanned another location: report the shortage at the location the task gives.

### `printer.register`

Registers a network label printer (ZPL, port 9100).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `printer.register` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `code` | text (1 to 64 characters) | yes |  |
| `name` | text (at least 1 characters) | yes |  |
| `host` | text (pattern `^[A-Za-z0-9.-]+$`) | yes |  |
| `port` | integer (≥ 1, ≤ 65535) | no | `9100` |

Minimal example (required fields only):

```http
POST /api/commands/printer.register
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "host": "texto"
  }
}
```

### `return.receive`

Receives a customer return and decides where it goes: restock, quarantine or damaged.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `return.receive` | no | no | no | core → plugin |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `locationCode` | text (1 to 64 characters) | yes |
| `sku` | text (1 to 64 characters) | yes |
| `qty` | number (> 0) | yes |
| `disposition` | one of: `restock`, `quarantine`, `damaged` | yes |
| `reason` | text (at least 3 characters) | yes |
| `orderNumber` | text (1 to 64 characters) | no |
| `lotCode` | text (1 to 64 characters) | no |
| `expiryDate` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | no |
| `serial` | text (1 to 64 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/return.receive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "disposition": "restock",
    "reason": "Nota de ejemplo"
  }
}
```

### `shipment.ship`

Ships picked orders: takes the inventory out of the warehouse and sends an event (for example EDI 945).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `shipment.ship` | no | no | no | core → plugin |

| Field | Type | Required | Default |
|---|---|---|---|
| `orderIds` | list of text (format uuid) (minimum 1, maximum 500) | yes |  |
| `carrierCode` | text (1 to 64 characters) | no |  |
| `trackingNumber` | text (up to 100 characters) | no |  |
| `allowPartial` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/shipment.ship
Content-Type: application/json

{
  "input": {
    "orderIds": [
      "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
    ]
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find carrier "…".
- `invalid` (422): All orders in a shipment must be from the same warehouse.
- `conflict` (409): Order … is …: there's nothing picked to ship.
- `conflict` (409): Order … isn't complete. Use "partial shipment" if that was agreed.
- `conflict` (409): Order … has unpacked product or open boxes.

### `wave.plan`

Groups open orders into a wave by criteria or a wave template. To see first what would come out, use wave.preview.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `wave.plan` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `templateCode` | text (1 to 64 characters) | no |
| `stagingLocationCode` | text (1 to 64 characters) | no |
| `pickMethod` | one of: `discrete`, `batch`, `zone`, `zone_pass`, `cluster` | no |
| `orderNumbers` | list of text (1 to 64 characters) | no |
| `ownerCode` | text (1 to 64 characters) | no |
| `customerCode` | text (1 to 64 characters) | no |
| `carrierCode` | text (1 to 64 characters) | no |
| `shipBy` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | no |
| `maxOrders` | integer (≥ 1, ≤ 5000) | no |
| `maxPriority` | integer (≥ 1, ≤ 99) | no |
| `cutoffTime` | text (pattern `^\d{2}:\d{2}$`) | no |
| `clusterSize` | integer (≥ 1, ≤ 50) | no |
| `replenishFirst` | yes/no | no |

Minimal example (required fields only):

```http
POST /api/commands/wave.plan
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find wave template "…".
- `invalid` (422): Specify the staging location or a wave template.
- `invalid` (422): … isn't a staging or shipping location.
- `invalid` (422): No orders match those criteria.

### `wave.release`

Releases a wave: allocates inventory and creates the picking tasks in travel order. If the wave calls for replenishment first, it creates the replenishment tasks first and waits for them to finish.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `wave.release` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `waveId` | text (format uuid) | yes |  |
| `ignoreReplenishment` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/wave.release
Content-Type: application/json

{
  "input": {
    "waveId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the wave.
- `conflict` (409): The wave is ….
- `conflict` (409): The wave is waiting on … replenishment tasks. Finish them, or release without waiting for replenishment.
- `invalid` (422): That task isn't a pick.
- `invalid` (422): You scanned another location (…): go to …, which is the one the task gives.
- `invalid` (422): That isn't the task's item: you scanned … and the task asks for ….
- `conflict` (409): Container … is no longer open.
- `invalid` (422): Only … left to pick on this task.
- `invalid` (422): Only … left to pick and the overpick tolerance is …: return the excess to the location.
- `invalid` (422): You entered … and only … are left. If you really took too many, confirm the overpick.
- `invalid` (422): Scan serial number … given in the task.

## Queries (read only)

### `view.label`

A box's label in ZPL (Zebra printers) or data to print as PDF from the browser.

Read only. Permission: `view.label`.

| Field | Type | Required |
|---|---|---|
| `containerId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.label
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the carton.

### `view.order`

Details of an order with lines, allocations and boxes.

Read only. Permission: `view.order`.

| Field | Type | Required |
|---|---|---|
| `orderId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.order
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the order.

### `view.orders`

Outbound orders with their progress.

Read only. Permission: `view.orders`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `status` | text | no |  |
| `search` | text | no |  |
| `limit` | integer (≤ 2000) | no | `300` |

Minimal example (required fields only):

```http
POST /api/queries/view.orders
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.waves`

Picking waves with their progress.

Read only. Permission: `view.waves`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.waves
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
