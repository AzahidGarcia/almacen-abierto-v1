# Transfers

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/transfers.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 6 · Queries: 2

## Commands

### `inventory.transfer_cancel`

Cancels a transfer that hasn't been sent yet.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.transfer_cancel` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `transferId` | text (format uuid) | yes |
| `reason` | text (5 to 500 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/inventory.transfer_cancel
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Only a transfer that hasn't been sent can be canceled; if it already left, close it and explain the differences.

### `inventory.transfer_close`

Closes a transfer. Whatever is still in transit gets explained: lost in transit (recorded as shrinkage) or returned to the origin. A large shortage requires approval. Overages and damage stay in the summary.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.transfer_close` | may require it | yes (counts toward the burst freeze; its approval requires MFA) | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `transferId` | text (format uuid) | yes |  |
| `shortResolution` | one of: `lost_in_transit`, `return_to_origin` | no | `"lost_in_transit"` |
| `returnLocationCode` | text (1 to 64 characters) | no |  |
| `note` | text (5 to 500 characters) | yes |  |

Minimal example (required fields only):

```http
POST /api/commands/inventory.transfer_close
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The transfer is already ….
- `conflict` (409): The transfer hasn't been sent: cancel it instead of closing it.
- `invalid` (422): Specify the location in the source warehouse where what didn't arrive goes back.

### `inventory.transfer_create`

Creates a transfer order between two warehouses in the organization.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.transfer_create` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `number` | text (1 to 40 characters) | yes |
| `fromWarehouseCode` | text (1 to 64 characters) | yes |
| `toWarehouseCode` | text (1 to 64 characters) | yes |
| `note` | text (up to 500 characters) | no |
| `lines` | list of objects (minimum 1, maximum 500) | yes |
| `lines[].sku` | text (1 to 64 characters) | yes |
| `lines[].qty` | number (> 0) | yes |
| `lines[].lotCode` | text (1 to 64 characters) | no |
| `lines[].ownerCode` | text (1 to 64 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/inventory.transfer_create
Content-Type: application/json

{
  "input": {
    "number": "texto",
    "fromWarehouseCode": "CODIGO-1",
    "toWarehouseCode": "CODIGO-1",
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

- `invalid` (422): Source and destination are the same warehouse: use a move.
- `not_found` (404): Couldn't find lot "…" of ….
- `invalid` (422): … is lot-controlled: specify the lot on line ….

### `inventory.transfer_receipt_start`

Starts receiving a transfer at the destination warehouse (RF screen: scan the transfer number).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.transfer_receipt_start` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `transferNumber` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/inventory.transfer_receipt_start
Content-Type: application/json

{
  "input": {
    "transferNumber": "texto"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Transfer … hasn't been sent yet.
- `conflict` (409): Transfer … is ….

### `inventory.transfer_receive`

Receives at the destination against the transfer: what arrives leaves in-transit and goes into the given location, in good condition or damaged. If more arrives than was sent, the excess goes in as an overage (found stock) and is explained on closing.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.transfer_receive` | no | no | no | core → plugin |

| Field | Type | Required |
|---|---|---|
| `transferId` | text (format uuid) | yes |
| `sku` | text (1 to 64 characters) | yes |
| `qty` | number (> 0) | yes |
| `toLocationCode` | text (1 to 64 characters) | yes |
| `lotCode` | text (1 to 64 characters) | no |
| `note` | text (up to 500 characters) | no |
| `condition` | one of: `good`, `damaged` | no |

Minimal example (required fields only):

```http
POST /api/commands/inventory.transfer_receive
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "toLocationCode": "B-02-03-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Transfer … is …: it can't be received.
- `conflict` (409): … isn't on transfer …. If it arrived as extra, receive it as found stock with inventory.adjust and explain it on closing.
- `invalid` (422): … comes in several lots: specify the lot.

### `inventory.transfer_ship`

Sends a transfer's lines: the inventory leaves its location at the origin and stays in transit under the transfer number.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.transfer_ship` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `transferId` | text (format uuid) | yes |
| `lines` | list of objects (minimum 1) | yes |
| `lines[].lineNo` | integer (> 0) | yes |
| `lines[].fromLocationCode` | text (1 to 64 characters) | yes |
| `lines[].qty` | number (> 0) | no |

Minimal example (required fields only):

```http
POST /api/commands/inventory.transfer_ship
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lines": [
      {
        "lineNo": 1,
        "fromLocationCode": "A-01-01-1"
      }
    ]
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The transfer is …: nothing more can be sent.
- `not_found` (404): Couldn't find line … of the transfer.
- `conflict` (409): Line … (…) has already been sent in full.
- `invalid` (422): Line … asks for … and … have already been sent: … can't be sent.

## Queries (read only)

### `view.transfer`

Details of a transfer by line.

Read only. Permission: `view.transfer`.

| Field | Type | Required |
|---|---|---|
| `transferId` | text (format uuid) | no |
| `number` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.transfer
Content-Type: application/json

{
  "input": {}
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the transfer.

### `view.transfers`

Transfers where the warehouse is the source or destination, with units sent, received and in transit.

Read only. Permission: `view.transfers`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | no |
| `status` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.transfers
Content-Type: application/json

{
  "input": {}
}
```
