# Locations

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/locations.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 9 · Queries: 6

## Commands

### `hazard.incompatibility_clear`

Removes an incompatibility between two hazard classes.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `hazard.incompatibility_set` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `classA` | text (pattern `^[0-9A-Za-z.]{1,10}$`) | yes |
| `classB` | text (pattern `^[0-9A-Za-z.]{1,10}$`) | yes |
| `reason` | text (at least 5 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/hazard.incompatibility_clear
Content-Type: application/json

{
  "input": {
    "classA": "texto",
    "classB": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find an incompatibility between … and ….

### `hazard.incompatibility_set`

Declares two hazard classes incompatible: they can't be in the same location (or the same zone).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `hazard.incompatibility_set` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `classA` | text (pattern `^[0-9A-Za-z.]{1,10}$`) | yes |  |
| `classB` | text (pattern `^[0-9A-Za-z.]{1,10}$`) | yes |  |
| `separation` | one of: `location`, `zone` | no | `"location"` |
| `note` | text (up to 300 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/hazard.incompatibility_set
Content-Type: application/json

{
  "input": {
    "classA": "texto",
    "classB": "texto"
  }
}
```

### `item.barcode_add`

Adds a barcode to an item, tied to a unit (each, case, pallet).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `item.barcode_add` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `sku` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `ownerCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |
| `barcode` | text (1 to 64 characters) | yes |
| `uom` | text (1 to 10 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/item.barcode_add
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "barcode": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): … doesn't have unit …; create it with item.uom_set first.

### `item.uom_set`

Creates or changes an item packaging unit (inner, case, pallet) with its factor, dimensions, weight and barcode. For the case: how many cases it can hold on top (0 = don't stack) and "this side up". For the pallet: cases per layer (TI) and layers (HI).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `item.uom_set` | no | no | yes, step 41: Item packaging | core |

| Field | Type | Required |
|---|---|---|
| `sku` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `ownerCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |
| `uom` | text (1 to 10 characters) | yes |
| `factor` | number (> 0) | yes |
| `level` | one of: `piece`, `inner`, `case`, `pallet`, `other` | no |
| `lengthCm` | number (> 0) | no |
| `widthCm` | number (> 0) | no |
| `heightCm` | number (> 0) | no |
| `weightKg` | number (> 0) | no |
| `barcode` | text (1 to 64 characters) | no |
| `ti` | integer (> 0) | no |
| `hi` | integer (> 0) | no |
| `stackLimit` | integer (≥ 0) | no |
| `thisSideUp` | yes/no | no |

Minimal example (required fields only):

```http
POST /api/commands/item.uom_set
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "uom": "texto",
    "factor": 1
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): … is the base unit of …: its factor is 1.
- `invalid` (422): The pallet pattern takes both: cases per layer (TI) and layers (HI).
- `invalid` (422): TI and HI are entered on the pallet-level unit.
- `invalid` (422): … has no case-level unit: enter it before the pallet pattern.
- `invalid` (422): Pallet … doesn't match TI×HI: … cases per layer × … layers × … pieces = …, not ….

### `location.lock`

Blocks locations for inbound, outbound, both, or freezes them, with a reason (damaged, count, maintenance...).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.location_lock` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `codes` | list of text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) (minimum 1, maximum 5000) | yes |
| `direction` | one of: `inbound`, `outbound`, `both`, `frozen` | yes |
| `reason` | one of: `damaged`, `count`, `maintenance`, `quality`, `security`, `other` | yes |
| `note` | text (up to 300 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/location.lock
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "codes": [
      "texto"
    ],
    "direction": "inbound",
    "reason": "damaged"
  }
}
```

### `location.slot_clear`

Removes an item's fixed slot in a location (and its replenishment rule, if it has one).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `location.slot_set` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `locationCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `sku` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `ownerCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |  |
| `keepReplenishRule` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/location.slot_clear
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find a slot for … in ….

### `location.slot_set`

Dedicates a location to an item (fixed slot) with a minimum and maximum; if you give both, it also creates the replenishment rule.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `location.slot_set` | no | no | yes, step 46: Fixed slots | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `locationCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `sku` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `ownerCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |
| `minQty` | number (≥ 0) | no |
| `maxQty` | number (> 0) | no |
| `exclusive` | yes/no or one of: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |

Minimal example (required fields only):

```http
POST /api/commands/location.slot_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): The maximum must be greater than the minimum.
- `conflict` (409): Location … has other items (…). Move them before dedicating it.
- `conflict` (409): Location … is already a slot for …. Remove that slot first.

### `location.unlock`

Releases location blocks with a note on why. If you give the reason, it only releases the ones with that reason.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.location_unlock` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `codes` | list of text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) (minimum 1, maximum 5000) | yes |
| `reason` | one of: `damaged`, `count`, `maintenance`, `quality`, `security`, `other` | no |
| `note` | text (5 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/location.unlock
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "codes": [
      "texto"
    ],
    "note": "Nota de ejemplo"
  }
}
```

### `location.update_many`

Changes the same attributes on several locations: by list of codes, by zone or by aisle.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `location.update_many` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `codes` | list of text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) (maximum 20000) | no |
| `zoneCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |
| `aisle` | text (1 to 20 characters) | no |
| `patch` | object | yes |
| `patch.role` | one of: `storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | no |
| `patch.pickSequence` | integer | no |
| `patch.aisle` | text (1 to 20 characters) or empty (null) | no |
| `patch.bay` | text (1 to 20 characters) or empty (null) | no |
| `patch.level` | text (1 to 20 characters) or empty (null) | no |
| `patch.position` | text (1 to 20 characters) or empty (null) | no |
| `patch.kind` | one of: `pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | no |
| `patch.putawaySequence` | integer | no |
| `patch.maxUnits` | number (> 0) or empty (null) | no |
| `patch.heightCm` | number (> 0) or empty (null) | no |
| `patch.widthCm` | number (> 0) or empty (null) | no |
| `patch.depthCm` | number (> 0) or empty (null) | no |
| `patch.maxVolumeM3` | number (> 0) or empty (null) | no |
| `patch.maxWeightKg` | number (> 0) or empty (null) | no |
| `patch.capacityUom` | text (1 to 10 characters) or empty (null) | no |
| `patch.capacityUomQty` | number (> 0) or empty (null) | no |
| `patch.temperatureClass` | one of: `ambient`, `refrigerated`, `frozen` | no |
| `patch.controlled` | yes/no | no |
| `patch.hazmatApproved` | yes/no | no |
| `patch.allowMixedItems` | yes/no | no |
| `patch.allowMixedLots` | yes/no | no |
| `patch.allowMixedOwners` | yes/no | no |
| `patch.allowMixedExpiry` | yes/no | no |
| `patch.floorHeightCm` | number (≥ 0, ≤ 5000) or empty (null) | no |

Minimal example (required fields only):

```http
POST /api/commands/location.update_many
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "patch": {}
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Specify the locations: list of codes, zone or aisle.
- `invalid` (422): You didn't specify any attribute to change.
- `not_found` (404): No locations match that filter.

## Queries (read only)

### `view.hazard_incompatibilities`

Hazardous materials segregation table.

Read only. Permission: `view.items`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.hazard_incompatibilities
Content-Type: application/json

{
  "input": {}
}
```

### `view.item_packaging`

An item's packaging hierarchy: units, factors, dimensions, weight and barcodes by level.

Read only. Permission: `view.items`.

| Field | Type | Required |
|---|---|---|
| `sku` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `ownerCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |

Minimal example (required fields only):

```http
POST /api/queries/view.item_packaging
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Barcode … is already assigned to ….
- `conflict` (409): Barcode … is already assigned to … in unit ….

### `view.location_detail`

Everything about a location: attributes, occupancy by units, weight, volume and pallets, contents, blocks and slots.

Read only. Permission: `view.locations`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.location_detail
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find location "…".

### `view.location_generate_preview`

Preview of a generation by ranges: how many locations, sample codes and which ones already exist.

Read only. Permission: `location.generate`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `zoneCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `role` | one of: `storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | no | `"storage"` |
| `aisles` | list of text (pattern `^[A-Za-z0-9]+$`) (minimum 1, maximum 100) | yes |  |
| `racks` | integer (≥ 1, ≤ 200) | yes |  |
| `levels` | integer (≥ 1, ≤ 20) | yes |  |
| `positions` | integer (≥ 1, ≤ 50) | yes |  |
| `rackStart` | integer (≥ 0, ≤ 9999) | no | `1` |
| `positionStart` | integer (≥ 0, ≤ 999) | no | `1` |
| `separator` | text (up to 1 characters) | no | `"-"` |
| `mask` | text (up to 80 characters) | no |  |
| `pickPath` | one of: `same_direction`, `serpentine` | no | `"same_direction"` |
| `sequenceStart` | integer (≥ 0) | no | `1` |
| `maxUnits` | number (> 0) | no |  |
| `allowMixedItems` | yes/no | no |  |
| `allowMixedLots` | yes/no | no |  |
| `kind` | one of: `pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | no |  |
| `putawaySequence` | integer | no |  |
| `heightCm` | number (> 0) | no |  |
| `widthCm` | number (> 0) | no |  |
| `depthCm` | number (> 0) | no |  |
| `maxVolumeM3` | number (> 0) | no |  |
| `maxWeightKg` | number (> 0) | no |  |
| `capacityUom` | text (1 to 10 characters) | no |  |
| `capacityUomQty` | number (> 0) | no |  |
| `temperatureClass` | one of: `ambient`, `refrigerated`, `frozen` | no |  |
| `controlled` | yes/no or one of: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |
| `hazmatApproved` | yes/no or one of: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |
| `allowMixedOwners` | yes/no or one of: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |
| `allowMixedExpiry` | yes/no or one of: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |
| `floorHeightCm` | number (≥ 0, ≤ 5000) | no |  |

Minimal example (required fields only):

```http
POST /api/queries/view.location_generate_preview
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "zoneCode": "RACK",
    "aisles": [
      "texto"
    ],
    "racks": 1,
    "levels": 1,
    "positions": 1
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): That would be … locations; the maximum per operation is 20,000.

### `view.location_locks`

Active blocks in a warehouse with reason, who and when.

Read only. Permission: `view.locations`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.location_locks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.location_tree`

A warehouse's hierarchy: zones and aisles with how many locations they have, how many are occupied and how many are blocked.

Read only. Permission: `view.locations`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.location_tree
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
