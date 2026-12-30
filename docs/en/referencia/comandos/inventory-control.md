# Inventory control: holds, adjustments and transfers

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/inventory-control.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 9 · Queries: 4

## Commands

### `inventory.consolidation_task`

Creates a move task to consolidate (it's confirmed on RF as a replenishment/move by scanning the destination).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.consolidation_task` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `fromLocationCode` | text (1 to 64 characters) | yes |
| `toLocationCode` | text (1 to 64 characters) | yes |
| `sku` | text (1 to 64 characters) | yes |
| `lotCode` | text (1 to 64 characters) | no |
| `qty` | number (> 0) | no |

Minimal example (required fields only):

```http
POST /api/commands/inventory.consolidation_task
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "fromLocationCode": "A-01-01-1",
    "toLocationCode": "B-02-03-1",
    "sku": "SKU-001"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Source and destination are the same location.
- `conflict` (409): No free … in ….

### `inventory.hold_place`

Holds inventory by lot, item, owner or location (quality, health recall, customer dispute). Inventory on hold isn't allocated to orders or used to replenish, including any that arrives later.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.hold_place` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `kind` | one of: `lot`, `item`, `owner`, `location` | yes |
| `warehouseCode` | text (1 to 64 characters) | no |
| `sku` | text (1 to 64 characters) | no |
| `lotCode` | text (1 to 64 characters) | no |
| `ownerCode` | text (1 to 64 characters) | no |
| `locationCode` | text (1 to 64 characters) | no |
| `reasonCode` | text (2 to 40 characters) | yes |
| `reason` | text (5 to 500 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/inventory.hold_place
Content-Type: application/json

{
  "input": {
    "kind": "lot",
    "reasonCode": "Nota de ejemplo",
    "reason": "Nota de ejemplo"
  }
}
```

### `inventory.hold_release`

Releases a hold. It's released by a different person than the one who placed it; who and why are recorded in the audit log.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.hold_release` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `holdId` | text (format uuid) | yes |
| `note` | text (5 to 500 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/inventory.hold_release
Content-Type: application/json

{
  "input": {
    "holdId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

### `inventory.lot_update`

Corrects a lot's attributes (expiration or manufacturing date entered wrong). The before and after stay in the audit log.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.lot_update` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `sku` | text (1 to 64 characters) | yes |
| `lotCode` | text (1 to 64 characters) | yes |
| `ownerCode` | text (1 to 64 characters) | no |
| `expiryDate` | text (pattern `^\d{4}-\d{2}-\d{2}$`) or empty (null) | no |
| `manufacturedOn` | text (pattern `^\d{4}-\d{2}-\d{2}$`) or empty (null) | no |
| `reason` | text (5 to 500 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/inventory.lot_update
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "lotCode": "L2026-01",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Specify which attribute you're changing.
- `not_found` (404): Couldn't find lot "…".
- `invalid` (422): … tracks expiration dates: the lot can't be left without a date.
- `invalid` (422): The manufacturing date can't be later than the expiration date.

### `inventory.lpn_merge`

Merges two LPNs or pallets: all of the first one's contents go into the second (at the second one's location) and the first one's label is voided. If the first one holds cartons (sub-LPNs) inside, they move to the second; for that they must be in the same location.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.lpn_merge` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `fromLpnCode` | text (1 to 64 characters) | yes |
| `toLpnCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/inventory.lpn_merge
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "fromLpnCode": "LPN000001",
    "toLpnCode": "LPN000001"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): It's the same LPN.
- `invalid` (422): … is inside …: unnest it before merging them.
- `conflict` (409): LPN … is empty.
- `conflict` (409): LPN … is empty and has no location: I don't know where it is. Use split to move goods to a new LPN.
- `conflict` (409): … holds cartons inside and is in another location: bring … next to … first.
- `invalid` (422): LPN … doesn't fit inside … (… inside …).
- `conflict` (409): LPN … has … units allocated to orders: pick or release them first.

### `inventory.lpn_relabel`

Changes the label (code) of an LPN or pallet, for example if the label got damaged. The contents don't move. If the warehouse uses SSCC, the new label must be a valid SSCC; a label that's already been used isn't reused.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.lpn_relabel` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `lpnCode` | text (1 to 64 characters) | yes |
| `newLpnCode` | text (1 to 64 characters) | yes |
| `reason` | text (3 to 500 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/inventory.lpn_relabel
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "newLpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): LPN … is …: it can't be relabeled.

### `inventory.lpn_split`

Splits an LPN: moves a quantity of an item to another LPN (new or existing). Without a source LPN, builds an LPN from loose inventory in a location (palletizing). A closed LPN isn't split: reopen it first.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.lpn_split` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `fromLpnCode` | text (1 to 64 characters) | no |  |
| `fromLocationCode` | text (1 to 64 characters) | no |  |
| `toLpnCode` | text (1 to 64 characters) | yes |  |
| `sku` | text (1 to 64 characters) | yes |  |
| `qty` | number (> 0) | yes |  |
| `lotCode` | text (1 to 64 characters) | no |  |
| `toLocationCode` | text (1 to 64 characters) | no |  |
| `kind` | one of: `pallet`, `box`, `tote`, `cage`, `container` | no | `"pallet"` |

Minimal example (required fields only):

```http
POST /api/commands/inventory.lpn_split
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "toLpnCode": "LPN000001",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): It's the same LPN.
- `invalid` (422): Specify the source LPN or the location of the loose inventory.
- `conflict` (409): … doesn't have ….

### `inventory.owner_change`

Transfers inventory from one customer to another (for example, a sale between a 3PL's customers) without moving it physically. Always requires someone else's approval.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.owner_change` | may require it | yes (counts toward the burst freeze; its approval requires MFA) | no | core → plugin |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `locationCode` | text (1 to 64 characters) | yes |  |
| `sku` | text (1 to 64 characters) | yes |  |
| `qty` | number (> 0) | yes |  |
| `fromOwnerCode` | text (1 to 64 characters) | yes |  |
| `toOwnerCode` | text (1 to 64 characters) | yes |  |
| `lotCode` | text (1 to 64 characters) | no |  |
| `status` | one of: `available`, `quarantine`, `damaged`, `hold`, `inspection` | no | `"available"` |
| `reason` | text (5 to 500 characters) | yes |  |

Minimal example (required fields only):

```http
POST /api/commands/inventory.owner_change
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "fromOwnerCode": "PROPIO",
    "toOwnerCode": "PROPIO",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `forbidden` (403): A change of owner needs approval.
- `invalid` (422): The source and destination owners are the same.
- `invalid` (422): Owner … doesn't have item … in their catalog: set it up first.
- `not_found` (404): Couldn't find lot "…".

### `inventory.reason_set`

Sets up or changes an adjustment reason: its category (shrinkage, damage, found stock, human error), direction and whether it requires approval. Without a warehouse it applies to the whole organization; with a warehouse it replaces it only there.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.reason_set` | no | no | yes, step 15: Adjustment reasons | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `code` | text (pattern `^[A-Z0-9_-]{2,40}$`) | yes |  |
| `name` | text (3 to 120 characters) | yes |  |
| `category` | one of: `shrinkage`, `damage`, `found`, `human_error`, `count_variance`, `operational` | yes |  |
| `direction` | one of: `in`, `out`, `both` | no | `"both"` |
| `requiresApproval` | yes/no | no | `false` |
| `warehouseCode` | text (1 to 64 characters) | no |  |
| `archived` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/inventory.reason_set
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "category": "shrinkage"
  }
}
```

## Queries (read only)

### `view.adjust_reasons`

Adjustment reason catalog (the warehouse's replace the organization's).

Read only. Permission: `view.adjust_reasons`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | no |  |
| `includeArchived` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/queries/view.adjust_reasons
Content-Type: application/json

{
  "input": {}
}
```

### `view.adjustments`

Adjustments and count differences with reason, category and value. Adjustments reversed by mistake are flagged and don't count toward the net.

Read only. Permission: `view.adjustments`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `days` | integer (≥ 1, ≤ 366) | no | `30` |
| `category` | text | no |  |

Minimal example (required fields only):

```http
POST /api/queries/view.adjustments
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.consolidation`

Suggests consolidating: the same item, lot and owner spread across several storage locations with little inventory. Proposes moving the smaller one into the larger one, if it fits.

Read only. Permission: `view.consolidation`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `zoneCode` | text (1 to 64 characters) | no |  |
| `maxFillPct` | number (≥ 1, ≤ 100) | no | `50` |
| `limit` | integer (≤ 500) | no | `100` |

Minimal example (required fields only):

```http
POST /api/queries/view.consolidation
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.holds`

Active holds (or all of them) with what they hold and who placed or released them.

Read only. Permission: `view.holds`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | no |  |
| `includeReleased` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/queries/view.holds
Content-Type: application/json

{
  "input": {}
}
```
