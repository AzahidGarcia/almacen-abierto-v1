# Containers: LPNs, boxes and pallets

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/containers.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 11 · Queries: 4

## Commands

### `item.handling_set`

Physical handling of an item: fragile (goes on top, never under something heavy) and "ships in its own box" (isn't mixed with anything). Stacking, orientation and TI×HI go in the units of measure (item.uom_set).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `item.handling_set` | no | no | yes, step 42: Physical handling of items | core |

| Field | Type | Required |
|---|---|---|
| `sku` | text (1 to 64 characters) | yes |
| `ownerCode` | text (1 to 64 characters) | no |
| `fragile` | yes/no | no |
| `shipAlone` | yes/no | no |

Minimal example (required fields only):

```http
POST /api/commands/item.handling_set
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001"
  }
}
```

### `lpn.build`

Builds a pallet (or box) from loose inventory in a location: creates the LPN or uses an empty one, adds the quantity and checks the item's TI×HI pattern, height and weight against the limits. The quantity is in the unit scanned (if you scan the case, it's cases).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `lpn.build` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `locationCode` | text (1 to 64 characters) | yes |  |
| `sku` | text (1 to 64 characters) | yes |  |
| `qty` | number (> 0) | yes |  |
| `lotCode` | text (1 to 64 characters) | no |  |
| `ownerCode` | text (1 to 64 characters) | no |  |
| `lpnCode` | text (1 to 64 characters) | no |  |
| `typeCode` | text (1 to 64 characters) | no |  |
| `kind` | one of: `pallet`, `box`, `tote`, `cage`, `container` | no | `"pallet"` |

Minimal example (required fields only):

```http
POST /api/commands/lpn.build
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

### `lpn.close`

Closes (stretch-wraps) an LPN: nothing more goes in or comes out, but it moves as a whole. For pallets it validates height (measured or calculated by layers) and weight (from the scale or calculated) against the pallet type and the warehouse limits, the TI×HI pattern and stacking; for boxes, weight and volume. Depending on pallet.limit_check, it blocks or only warns.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `lpn.close` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `lpnCode` | text (1 to 64 characters) | yes |
| `weightKg` | number (> 0) | no |
| `heightCm` | number (> 0) | no |

Minimal example (required fields only):

```http
POST /api/commands/lpn.close
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): LPN … is already closed.
- `invalid` (422): LPN … is empty: there's nothing to close.

### `lpn.create`

Sets up an empty LPN (pallet, box, tote, cage or container) in a location, with the scanned label or a new one (SSCC if the warehouse uses it). Optionally puts it inside another LPN (a box on its pallet).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `lpn.create` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `locationCode` | text (1 to 64 characters) | yes |
| `lpnCode` | text (1 to 64 characters) | no |
| `typeCode` | text (1 to 64 characters) | no |
| `kind` | one of: `pallet`, `box`, `tote`, `cage`, `container` | no |
| `parentLpnCode` | text (1 to 64 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/lpn.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Type … is …, not ….

### `lpn.dismantle`

Breaks down an LPN: what it holds (boxes or sub-LPNs) is left loose as independent LPNs, its own inventory is left loose in the same location and the label is voided. It can't be broken down with part reserved for an order.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `lpn.dismantle` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `lpnCode` | text (1 to 64 characters) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/lpn.dismantle
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): … goes inside …, which is closed: reopen it first.

### `lpn.empty`

Empties an LPN: its inventory is left loose (in the same location or another) and the container is left empty to be reused (a tote or a cage) or its label is voided. If it holds other LPNs inside, break it down first.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `lpn.empty` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `lpnCode` | text (1 to 64 characters) | yes |  |
| `toLocationCode` | text (1 to 64 characters) | no |  |
| `retire` | yes/no | no | `false` |
| `reason` | text (3 to 300 characters) | yes |  |

Minimal example (required fields only):

```http
POST /api/commands/lpn.empty
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): LPN … is closed: reopen it to empty it.
- `conflict` (409): … holds … LPN inside (…): break it down first.
- `invalid` (422): LPN … is already empty.

### `lpn.move`

Moves an entire LPN with everything inside it: one scan moves the whole tree and leaves one inventory movement per balance, so the ledger balances. It isn't moved if part of it is reserved for an order. If it's inside another one, the outer one is moved (or you're told to take it out).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `lpn.move` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `lpnCode` | text (1 to 64 characters) | yes |  |
| `toLocationCode` | text (1 to 64 characters) | yes |  |
| `unnest` | yes/no | no | `false` |
| `reason` | text (3 to 300 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/lpn.move
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "toLocationCode": "B-02-03-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): … goes inside …: move all of … or take … out first.
- `conflict` (409): … goes inside …, which is closed: reopen it to take it out.
- `invalid` (422): … is already in ….

### `lpn.nest`

Puts one LPN inside another (a carton on its pallet, a pallet in a container). Checks for loops, sizes, location, status and mixing.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `lpn.nest` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `lpnCode` | text (1 to 64 characters) | yes |
| `parentLpnCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/lpn.nest
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "parentLpnCode": "LPN000001"
  }
}
```

### `lpn.print`

Prints an LPN's label (barcode; GS1-128 with the SSCC if applicable) on a registered printer.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `lpn.print` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `lpnCode` | text (1 to 64 characters) | yes |
| `printerCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/lpn.print
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "printerCode": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find printer "…".
- `invalid` (422): The label isn't valid: …

### `lpn.reopen`

Reopens a closed LPN to correct its contents. A shipped or voided LPN isn't reopened.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `lpn.reopen` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `lpnCode` | text (1 to 64 characters) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/lpn.reopen
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): LPN … isn't closed.

### `lpn.unnest`

Takes an LPN out of the one that contains it (the carton comes off the pallet). It's left loose in the same location. The outer one can't be closed.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `lpn.unnest` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `lpnCode` | text (1 to 64 characters) | yes |
| `reason` | text (3 to 300 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/lpn.unnest
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): … isn't inside another LPN.
- `conflict` (409): … goes inside …, which is closed: reopen it to take it out.

## Queries (read only)

### `view.lpn`

An LPN's tree: which LPN it's part of, what it holds inside (each level with its detail by item, lot, expiration date, serial number, owner and quantity), its dimensions and weight, and its history (structure and inventory movements).

Read only. Permission: `view.lpn`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `lpnCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.lpn
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

### `view.lpn_label`

An LPN's label in ZPL and its preview (SVG) to print from the browser.

Read only. Permission: `view.lpn_label`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `lpnCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.lpn_label
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

### `view.lpns`

List of a warehouse's LPNs: by location, status, type or part of the code, with how many pieces and LPNs each one holds.

Read only. Permission: `view.lpns`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `locationCode` | text (1 to 64 characters) | no |  |
| `status` | one of: `active`, `closed`, `shipped`, `void` | no |  |
| `kind` | one of: `pallet`, `box`, `tote`, `cage`, `container` | no |  |
| `q` | text (up to 64 characters) | no |  |
| `topOnly` | yes/no | no | `true` |

Minimal example (required fields only):

```http
POST /api/queries/view.lpns
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.pallet_pattern`

An item's pallet pattern on a pallet type: cases per layer (TI), layers (HI), pieces per full pallet, height and weight, trimmed by the maximum height and weight and by what the case can bear on top.

Read only. Permission: `view.pallet_pattern`.

| Field | Type | Required |
|---|---|---|
| `sku` | text (1 to 64 characters) | yes |
| `ownerCode` | text (1 to 64 characters) | no |
| `palletTypeCode` | text (1 to 64 characters) | yes |
| `warehouseCode` | text (1 to 64 characters) | no |

Minimal example (required fields only):

```http
POST /api/queries/view.pallet_pattern
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "palletTypeCode": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): … isn't a pallet type.
- `conflict` (409): Printer …:… didn't respond.
- `conflict` (409): Couldn't connect to printer …:….
