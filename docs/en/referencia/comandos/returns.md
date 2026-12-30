# Returns and RTV

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/returns.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 14 · Queries: 5

## Commands

### `disposal.create`

Destroys damaged, quarantined or on-hold inventory. Always requires someone else's approval and leaves evidence (method, witness and reference number).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `disposal.create` | may require it | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `locationCode` | text (1 to 64 characters) | yes |
| `sku` | text (1 to 64 characters) | yes |
| `ownerCode` | text (1 to 64 characters) | no |
| `qty` | number (> 0) | yes |
| `status` | one of: `available`, `quarantine`, `damaged`, `hold` | yes |
| `lotCode` | text (1 to 64 characters) | no |
| `serial` | text (1 to 64 characters) | no |
| `reason` | text (3 to 300 characters) | yes |
| `evidence` | object | yes |
| `evidence.method` | text (3 to 100 characters) | yes |
| `evidence.witness` | text (3 to 100 characters) | yes |
| `evidence.reference` | text (3 to 200 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/disposal.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "status": "available",
    "reason": "Nota de ejemplo",
    "evidence": {
      "method": "texto",
      "witness": "texto",
      "reference": "texto"
    }
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the return-to-vendor order.

### `rma.cancel`

Cancels an RMA for which nothing has been received yet.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `rma.cancel` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `rmaId` | text (format uuid) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/rma.cancel
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): RMA … is already ….
- `conflict` (409): Goods have already been received on this RMA: close it instead of canceling it.

### `rma.close`

Closes an RMA even if goods are still to arrive. It can't be closed with uninspected pieces. Issues the result for the refund.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `rma.close` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `rmaId` | text (format uuid) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/rma.close
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): RMA … is already ….
- `conflict` (409): … pieces in RMA … are still uninspected: inspect them before closing.

### `rma.create`

Authorizes a customer return (RMA) against its original order: items, quantities and reason. Outside the return window it requires approval.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `rma.create` | may require it | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `rmaNumber` | text (1 to 64 characters) | no |
| `ownerCode` | text (1 to 64 characters) | no |
| `orderNumber` | text (1 to 64 characters) | no |
| `customerCode` | text (1 to 64 characters) | no |
| `reason` | text (3 to 300 characters) | yes |
| `lines` | list of objects (minimum 1, maximum 500) | yes |
| `lines[].sku` | text (1 to 64 characters) | yes |
| `lines[].qty` | number (> 0) | yes |
| `lines[].reasonCode` | text (up to 40 characters) | no |
| `lines[].serial` | text (1 to 64 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/rma.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "reason": "Nota de ejemplo",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Specify the original order: this warehouse only authorizes returns of shipped orders.
- `conflict` (409): Order … is …: only what has already shipped can be returned.
- `not_found` (404): Couldn't find customer "…".
- `invalid` (422): …: with serial numbers, each line authorizes one piece.
- `invalid` (422): … isn't on order ….
- `invalid` (422): From order …, only … of … can be authorized (… were shipped).
- `invalid` (422): Serial number … didn't ship on order ….

### `rma.extend`

Extends the validity of an expired or expiring RMA (who and why are recorded in the audit log).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `rma.extend` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `rmaId` | text (format uuid) | yes |
| `validUntil` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/rma.extend
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "validUntil": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): RMA … is already ….

### `rma.inspect`

Decides where returned pieces go: restock as available, recondition (creates VAS work), return to supplier, destroy (with evidence and someone else's approval) or leave in quarantine.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `rma.inspect` | may require it | no | no | core |

| Field | Type | Required |
|---|---|---|
| `receiptLineId` | text (format uuid) | no |
| `warehouseCode` | text (1 to 64 characters) | no |
| `rmaNumber` | text (1 to 64 characters) | no |
| `sku` | text (1 to 64 characters) | no |
| `lotCode` | text (1 to 64 characters) | no |
| `serial` | text (1 to 64 characters) | no |
| `qty` | number (> 0) | yes |
| `disposition` | one of: `restock`, `recondition`, `rtv`, `destroy`, `quarantine` | yes |
| `reason` | text (up to 300 characters) | no |
| `toLocationCode` | text (1 to 64 characters) | no |
| `instructions` | text (up to 500 characters) | no |
| `evidence` | object | no |
| `evidence.method` | text (3 to 100 characters) | yes |
| `evidence.witness` | text (3 to 100 characters) | yes |
| `evidence.reference` | text (3 to 200 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/rma.inspect
Content-Type: application/json

{
  "input": {
    "qty": 1,
    "disposition": "restock"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Only … pieces left to inspect on that line.
- `conflict` (409): RMA … is canceled.
- `conflict` (409): The piece arrived damaged: it can't go back to available. Recondition it, return it to the supplier or destroy it.
- `conflict` (409): The lot is expired: it can't go back to available. Return it to the supplier or destroy it.
- `conflict` (409): It's a serial number that didn't leave this warehouse: it stays in quarantine until it's investigated.
- `conflict` (409): The lot is on hold: it can't go back to available until it's released.
- `conflict` (409): This item isn't restocked with opened packaging (warehouse setting). Recondition it or destroy it.
- `invalid` (422): Destroying requires evidence: method, witness and report number or photo.
- `invalid` (422): Specify the reason for the destruction.
- `not_found` (404): Couldn't find the return line.
- `invalid` (422): Specify the return line, or the warehouse, the RMA and the item.
- `not_found` (404): Couldn't find any pieces of … pending inspection in RMA ….

### `rma.receive_close`

Finishes receiving a return (the RMA stays open if goods or inspection are still missing).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `rma.receive_close` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `returnReceiptId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/commands/rma.receive_close
Content-Type: application/json

{
  "input": {
    "returnReceiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): That return receipt is already closed.

### `rma.receive_line`

Receives a returned piece or quantity against the RMA. Validates item, quantity, serial number and expiration date; it stays in quarantine until inspected.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `rma.receive_line` | no | no | no | core → plugin |

| Field | Type | Required | Default |
|---|---|---|---|
| `returnReceiptId` | text (format uuid) | yes |  |
| `sku` | text (1 to 64 characters) | yes |  |
| `qty` | number (> 0) | yes |  |
| `lotCode` | text (1 to 64 characters) | no |  |
| `expiryDate` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | no |  |
| `serial` | text (1 to 64 characters) | no |  |
| `condition` | one of: `good`, `opened`, `damaged` | no | `"good"` |
| `note` | text (up to 300 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/rma.receive_line
Content-Type: application/json

{
  "input": {
    "returnReceiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): That return receipt is already closed.
- `invalid` (422): … is lot-controlled: enter the lot of the returned piece.
- `invalid` (422): … is serial-controlled: scan the serial number of the returned piece.
- `invalid` (422): With serial numbers, one piece is received at a time.
- `invalid` (422): … isn't authorized on RMA …. Set it aside and ask for the RMA to be corrected.
- `invalid` (422): RMA … authorizes … more of … and you're trying to receive …. Receive only what's authorized and set the rest aside.
- `invalid` (422): Serial number … isn't the one authorized on RMA ….
- `conflict` (409): …. Not received: set it aside and report it.

### `rma.receive_open`

Opens a return receipt at the returns table or dock door by scanning the RMA. Without an RMA, only if the warehouse allows it.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `rma.receive_open` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `locationCode` | text (1 to 64 characters) | yes |
| `rmaNumber` | text (1 to 64 characters) | no |
| `ownerCode` | text (1 to 64 characters) | no |
| `orderNumber` | text (1 to 64 characters) | no |
| `reason` | text (3 to 300 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/rma.receive_open
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): … isn't a returns, receiving or quarantine location.
- `conflict` (409): This return has no RMA and the warehouse doesn't accept returns without authorization. Ask for the RMA to be created or refuse the delivery.

### `rtv.cancel`

Cancels a return to supplier; if something was already picked, it goes back to the given location with the same status.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `rtv.cancel` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `rtvId` | text (format uuid) | yes |
| `reason` | text (3 to 300 characters) | yes |
| `returnToLocationCode` | text (1 to 64 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/rtv.cancel
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Return … is already ….
- `invalid` (422): Part of this return has already been picked: specify which location to return it to.

### `rtv.create`

Creates a return-to-supplier order with what's being returned (by default it's taken from quarantine, damaged or on hold).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `rtv.create` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `supplierCode` | text (1 to 64 characters) | yes |
| `ownerCode` | text (1 to 64 characters) | no |
| `rtvNumber` | text (1 to 64 characters) | no |
| `vendorAuth` | text (up to 64 characters) | no |
| `reason` | text (3 to 300 characters) | yes |
| `lines` | list of objects (minimum 1, maximum 500) | yes |
| `lines[].sku` | text (1 to 64 characters) | yes |
| `lines[].qty` | number (> 0) | yes |
| `lines[].lotCode` | text (1 to 64 characters) | no |
| `lines[].serial` | text (1 to 64 characters) | no |
| `lines[].fromStatuses` | list of one of: `available`, `quarantine`, `damaged`, `hold` (minimum 1) | no |

Minimal example (required fields only):

```http
POST /api/commands/rtv.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "supplierCode": "CODIGO-1",
    "reason": "Nota de ejemplo",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find supplier "…".

### `rtv.pick`

Picks what's being returned to the supplier from its location (quarantine, damaged or on hold) to the shipping table. It keeps its status: it's never mixed with available stock.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `rtv.pick` | no | no | no | core → plugin |

| Field | Type | Required |
|---|---|---|
| `rtvId` | text (format uuid) | yes |
| `locationCode` | text (1 to 64 characters) | yes |
| `sku` | text (1 to 64 characters) | yes |
| `qty` | number (> 0) | yes |
| `lotCode` | text (1 to 64 characters) | no |
| `serial` | text (1 to 64 characters) | no |
| `stagingLocationCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/rtv.pick
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "stagingLocationCode": "A-01-01-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Return … is ….
- `invalid` (422): … isn't a staging or shipping location.
- `invalid` (422): … isn't pending on return ….
- `invalid` (422): The scanned lot or serial number isn't the one for return ….
- `invalid` (422): Only … of … left on this return.
- `conflict` (409): … doesn't have … of … in … to return.

### `rtv.ship`

Ships the return to the supplier: takes what was picked out of the warehouse and emits "rtv.shipped" so purchasing can claim the credit note.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `rtv.ship` | no | no | no | core → plugin |

| Field | Type | Required | Default |
|---|---|---|---|
| `rtvId` | text (format uuid) | yes |  |
| `carrierCode` | text (1 to 64 characters) | no |  |
| `trackingNumber` | text (up to 100 characters) | no |  |
| `allowPartial` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/rtv.ship
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Return … is already ….
- `conflict` (409): Nothing has been picked on return ….
- `conflict` (409): Return … isn't complete. Use "partial shipment" if the supplier accepted it.
- `not_found` (404): Couldn't find carrier "…".

### `rtv.unpick`

Corrects a wrong RTV pick: returns what's on the shipping table to a location, with the same status.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `rtv.unpick` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `rtvId` | text (format uuid) | yes |
| `sku` | text (1 to 64 characters) | yes |
| `qty` | number (> 0) | yes |
| `toLocationCode` | text (1 to 64 characters) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/rtv.unpick
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "toLocationCode": "B-02-03-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Return … is already ….
- `invalid` (422): Only … of that item are picked at the shipping table.

## Queries (read only)

### `view.disposals`

Inventory destructions with their evidence and approval.

Read only. Permission: `view.disposals`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.disposals
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.return_pending`

Returned pieces awaiting inspection, with their flags (expired, damaged, unknown serial number).

Read only. Permission: `view.return_pending`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.return_pending
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.rma`

Details of an RMA: authorized lines, what was received, inspections and result.

Read only. Permission: `view.rma`.

| Field | Type | Required |
|---|---|---|
| `rmaId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.rma
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the RMA.

### `view.rmas`

Customer returns (RMA) with their receiving and inspection progress.

Read only. Permission: `view.rmas`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `status` | text | no |  |
| `limit` | integer (≤ 2000) | no | `300` |

Minimal example (required fields only):

```http
POST /api/queries/view.rmas
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.rtvs`

Return-to-vendor orders with their progress.

Read only. Permission: `view.rtvs`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `status` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.rtvs
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
