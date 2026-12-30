# Inventory

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/inventory.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 6 · Queries: 3

## Commands

### `inventory.adjust`

Adjusts inventory for a real physical difference (shrinkage, damage, found stock). The reason can come from the catalog (which gives its category and whether it requires approval). For data entry errors, use movement.correct.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.adjust` | may require it | yes (counts toward the burst freeze; its approval requires MFA) | no | core → plugin |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `locationCode` | text (1 to 64 characters) | yes |  |
| `sku` | text (1 to 64 characters) | yes |  |
| `delta` | number | yes |  |
| `category` | one of: `shrinkage`, `damage`, `found`, `human_error` | no |  |
| `reasonCode` | text (2 to 40 characters) | yes |  |
| `note` | text (up to 500 characters) | no |  |
| `lotCode` | text (1 to 64 characters) | no |  |
| `expiryDate` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | no |  |
| `serial` | text (1 to 64 characters) | no |  |
| `ownerCode` | text (1 to 64 characters) | no |  |
| `status` | one of: `available`, `quarantine`, `damaged`, `hold`, `inspection` | no | `"available"` |

Minimal example (required fields only):

```http
POST /api/commands/inventory.adjust
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "delta": 1,
    "reasonCode": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Shrinkage subtracts inventory: use a negative number.
- `invalid` (422): Found stock adds inventory: use a positive number.

### `inventory.change_status`

Changes the inventory status in place (available, quarantine, damaged, on hold, in inspection) with a reason. Returning it to available is done by a different person than the one who blocked it.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.change_status` | no | no | no | core → plugin |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `locationCode` | text (1 to 64 characters) | yes |
| `sku` | text (1 to 64 characters) | yes |
| `qty` | number (> 0) | yes |
| `from` | one of: `available`, `quarantine`, `damaged`, `hold`, `inspection` | yes |
| `to` | one of: `available`, `quarantine`, `damaged`, `hold`, `inspection` | yes |
| `lotCode` | text (1 to 64 characters) | no |
| `serial` | text (1 to 64 characters) | no |
| `reason` | text (at least 3 characters) | yes |
| `reasonCode` | text (2 to 40 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/inventory.change_status
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "from": "available",
    "to": "available",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): The source and destination statuses are the same.
- `forbidden` (403): You put this inventory in …: someone else has to release it.

### `inventory.move`

Moves inventory from one location to another within the same warehouse.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.move` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `fromLocationCode` | text (1 to 64 characters) | yes |  |
| `toLocationCode` | text (1 to 64 characters) | yes |  |
| `sku` | text (1 to 64 characters) | yes |  |
| `qty` | number (> 0) | yes |  |
| `lotCode` | text (1 to 64 characters) | no |  |
| `serial` | text (1 to 64 characters) | no |  |
| `ownerCode` | text (1 to 64 characters) | no |  |
| `status` | one of: `available`, `quarantine`, `damaged`, `hold`, `inspection` | no | `"available"` |
| `note` | text (up to 500 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/inventory.move
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "fromLocationCode": "A-01-01-1",
    "toLocationCode": "B-02-03-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Source and destination are the same location.

### `lot.hold`

Holds a lot (for example, a health recall): it stops being allocated to orders. It's a lot-type hold.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `lot.hold` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `sku` | text (1 to 64 characters) | yes |  |
| `lotCode` | text (1 to 64 characters) | yes |  |
| `reason` | text (at least 5 characters) | yes |  |
| `reasonCode` | text (2 to 40 characters) | no | `"RETIRO"` |

Minimal example (required fields only):

```http
POST /api/commands/lot.hold
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "lotCode": "L2026-01",
    "reason": "Nota de ejemplo"
  }
}
```

### `lot.release`

Releases a lot on hold (all its active holds). It's released by a different person than the one who put it on hold.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `lot.release` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `sku` | text (1 to 64 characters) | yes |
| `lotCode` | text (1 to 64 characters) | yes |
| `note` | text (at least 3 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/lot.release
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "lotCode": "L2026-01",
    "note": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find lot "…".

### `movement.correct`

Corrects a data entry error: reverses the original movement and, if given, records the correct one. It's reported as human error, not as a shortage. Outside the correction window or above the threshold it requires approval.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `movement.correct` | may require it | yes (counts toward the burst freeze; its approval requires MFA) | no | core |

| Field | Type | Required |
|---|---|---|
| `movementId` | integer (> 0) | yes |
| `reason` | text (at least 5 characters) | yes |
| `replacement` | object | no |
| `replacement.qty` | number (> 0) | no |
| `replacement.sku` | text (1 to 64 characters) | no |
| `replacement.lotCode` | text (1 to 64 characters) | no |
| `replacement.expiryDate` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | no |
| `replacement.toLocationCode` | text (1 to 64 characters) | no |
| `replacement.fromLocationCode` | text (1 to 64 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/movement.correct
Content-Type: application/json

{
  "input": {
    "movementId": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): That movement is already a correction; correct the original.
- `conflict` (409): Movement … has already been corrected.

## Queries (read only)

### `view.inventory`

Inventory balances with filters.

Read only. Permission: `view.inventory`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | no |  |
| `sku` | text | no |  |
| `locationCode` | text | no |  |
| `lotCode` | text | no |  |
| `status` | one of: `available`, `quarantine`, `damaged`, `hold`, `inspection` | no |  |
| `ownerCode` | text | no |  |
| `limit` | integer (≤ 5000) | no | `500` |
| `offset` | integer | no | `0` |

Minimal example (required fields only):

```http
POST /api/queries/view.inventory
Content-Type: application/json

{
  "input": {}
}
```

### `view.lookup`

Tells what a scanned code is: location, item, lot or LPN.

Read only. Permission: `view.lookup`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `code` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.lookup
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `view.movements`

Movement ledger, with corrections linked to their original.

Read only. Permission: `view.movements`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | no |  |
| `sku` | text | no |  |
| `category` | text | no |  |
| `type` | text | no |  |
| `referenceId` | text (format uuid) | no |  |
| `movementId` | integer | no |  |
| `limit` | integer (≤ 2000) | no | `200` |

Minimal example (required fields only):

```http
POST /api/queries/view.movements
Content-Type: application/json

{
  "input": {}
}
```
