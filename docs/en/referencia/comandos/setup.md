# Base configuration: warehouses, items and settings

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/setup.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 19 · Queries: 9

## Commands

### `item_class.create`

Creates an item class; it can hang from another class (hierarchy).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `item_class.create` | no | no | yes, step 17: Item classes | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `name` | text (1 to 200 characters) | yes |
| `parentCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |

Minimal example (required fields only):

```http
POST /api/commands/item_class.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find class "…".

### `item.archive`

Archives items with no inventory. Many at once require approval.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `item.archive` | may require it | yes (counts toward the burst freeze; its approval requires MFA) | no | core |

| Field | Type | Required |
|---|---|---|
| `skus` | list of text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) (minimum 1, maximum 20000) | yes |
| `ownerCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |
| `reason` | text (at least 5 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/item.archive
Content-Type: application/json

{
  "input": {
    "skus": [
      "texto"
    ],
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): There are items with inventory: ….
- `invalid` (422): Specify the level code.
- `invalid` (422): For item-warehouse, also specify the warehouse.
- `not_found` (404): Couldn't find class "…".
- `not_found` (404): Couldn't find family "…".
- `not_found` (404): Couldn't find location type "…".
- `invalid` (422): For a zone or location, also specify the warehouse.

### `item.create`

Creates an item with its controls (lot, serial number, expiration), units and barcodes.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `item.create` | no | no | yes, step 40: Items | core |

| Field | Type | Required | Default | Description |
|---|---|---|---|---|
| `sku` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |  |
| `description` | text (1 to 200 characters) | yes |  |  |
| `ownerCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |  |  |
| `itemClassCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |  |  |
| `baseUom` | text (1 to 10 characters) | no | `"PZA"` |  |
| `lotControlled` | yes/no or one of: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |  |
| `serialControlled` | yes/no or one of: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |  |
| `expiryControlled` | yes/no or one of: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |  |
| `weightKg` | number (> 0) | no |  |  |
| `lengthCm` | number (> 0) | no |  |  |
| `widthCm` | number (> 0) | no |  |  |
| `heightCm` | number (> 0) | no |  |  |
| `temperatureClass` | one of: `ambient`, `refrigerated`, `frozen` | no | `"ambient"` |  |
| `hazardClass` | text (pattern `^[0-9A-Za-z.]{1,10}$`) | no |  |  |
| `controlled` | yes/no or one of: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |  |
| `catchWeight` | yes/no or one of: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |  |
| `barcodes` | list of text or text | no |  |  |
| `uoms` | list of objects | no | `[]` |  |
| `uoms[].uom` | text (at least 1 characters) | yes |  |  |
| `uoms[].factor` | number (> 0) | yes |  |  |
| `uoms[].barcode` | text | no |  |  |
| `uoms[].level` | one of: `piece`, `inner`, `case`, `pallet`, `other` | no |  |  |
| `uoms[].lengthCm` | number (> 0) | no |  |  |
| `uoms[].widthCm` | number (> 0) | no |  |  |
| `uoms[].heightCm` | number (> 0) | no |  |  |
| `uoms[].weightKg` | number (> 0) | no |  |  |
| `attributes` | object | no | `{}` |  |
| `customFields` | object | no |  | Campos personalizados de artículo: { "codigo": valor }. Se definen en Campos personalizados. |

Minimal example (required fields only):

```http
POST /api/commands/item.create
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "description": "texto"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): To track expiration dates, the item must also be lot-controlled.
- `invalid` (422): A variable-weight item needs its nominal weight per unit (weightKg).
- `not_found` (404): Couldn't find class "…".

### `item.update`

Changes an item's description, class, weight, dimensions, temperature, hazard class, controlled flag, variable weight or attributes.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `item.update` | no | no | no | core |

| Field | Type | Required | Description |
|---|---|---|---|
| `sku` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `ownerCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |  |
| `description` | text (1 to 200 characters) | no |  |
| `itemClassCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) or empty (null) | no |  |
| `weightKg` | number (> 0) or empty (null) | no |  |
| `lengthCm` | number (> 0) or empty (null) | no |  |
| `widthCm` | number (> 0) or empty (null) | no |  |
| `heightCm` | number (> 0) or empty (null) | no |  |
| `temperatureClass` | one of: `ambient`, `refrigerated`, `frozen` | no |  |
| `hazardClass` | text (pattern `^[0-9A-Za-z.]{1,10}$`) or empty (null) | no |  |
| `controlled` | yes/no | no |  |
| `catchWeight` | yes/no | no |  |
| `attributes` | object | no |  |
| `customFields` | object | no | Campos personalizados de artículo: { "codigo": valor }. Se definen en Campos personalizados. |

Minimal example (required fields only):

```http
POST /api/commands/item.update
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): A variable-weight item needs its nominal weight per unit (weightKg).
- `not_found` (404): Couldn't find class "…".

### `location_type.create`

Creates a location type (for example selective rack, floor, refrigerated).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `location_type.create` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `name` | text (1 to 200 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/location_type.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

### `location.archive`

Archives empty locations. Many at once require approval.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `location.archive` | may require it | yes (counts toward the burst freeze; its approval requires MFA) | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `codes` | list of text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) (minimum 1, maximum 20000) | yes |
| `reason` | text (at least 5 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/location.archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "codes": [
      "texto"
    ],
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): There are locations with inventory: ….

### `location.create`

Creates a location with its hierarchy (aisle, rack, level, position), physical type, dimensions, capacities and restrictions.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `location.create` | no | no | yes, step 30: Locations | core |

| Field | Type | Required | Default | Description |
|---|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |  |
| `zoneCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |  |
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |  |
| `role` | one of: `storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | no | `"storage"` |  |
| `locationTypeCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |  |  |
| `pickSequence` | integer | no | `0` |  |
| `maxUnits` | number (> 0) | no |  |  |
| `allowMixedItems` | yes/no | no | `true` |  |
| `allowMixedLots` | yes/no | no | `true` |  |
| `aisle` | text (1 to 20 characters) | no |  |  |
| `bay` | text (1 to 20 characters) | no |  |  |
| `level` | text (1 to 20 characters) | no |  |  |
| `position` | text (1 to 20 characters) | no |  |  |
| `kind` | one of: `pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | no |  |  |
| `putawaySequence` | integer | no |  |  |
| `heightCm` | number (> 0) | no |  |  |
| `widthCm` | number (> 0) | no |  |  |
| `depthCm` | number (> 0) | no |  |  |
| `maxVolumeM3` | number (> 0) | no |  |  |
| `maxWeightKg` | number (> 0) | no |  |  |
| `capacityUom` | text (1 to 10 characters) | no |  |  |
| `capacityUomQty` | number (> 0) | no |  |  |
| `temperatureClass` | one of: `ambient`, `refrigerated`, `frozen` | no |  |  |
| `controlled` | yes/no or one of: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |  |
| `hazmatApproved` | yes/no or one of: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |  |
| `allowMixedOwners` | yes/no or one of: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |  |
| `allowMixedExpiry` | yes/no or one of: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |  |
| `floorHeightCm` | number (≥ 0, ≤ 5000) | no |  |  |
| `attributes` | object | no | `{}` |  |
| `customFields` | object | no |  | Campos personalizados de ubicación: { "codigo": valor }. Se definen en Campos personalizados. |

Minimal example (required fields only):

```http
POST /api/commands/location.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "zoneCode": "RACK",
    "code": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find location type "…".

### `location.generate`

Generates locations in series by ranges (aisles x racks x levels x positions) with a configurable name mask, optional serpentine travel sequence and the same attributes for all of them. Those that already exist are skipped.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `location.generate` | no | no | no | core |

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
POST /api/commands/location.generate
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

### `location.update`

Changes a location's attributes: role, sequences, hierarchy, physical type, dimensions, capacities, temperature and mixing.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `location.update` | no | no | no | core |

| Field | Type | Required | Description |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `role` | one of: `storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | no |  |
| `pickSequence` | integer | no |  |
| `aisle` | text (1 to 20 characters) or empty (null) | no |  |
| `bay` | text (1 to 20 characters) or empty (null) | no |  |
| `level` | text (1 to 20 characters) or empty (null) | no |  |
| `position` | text (1 to 20 characters) or empty (null) | no |  |
| `kind` | one of: `pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | no |  |
| `putawaySequence` | integer | no |  |
| `maxUnits` | number (> 0) or empty (null) | no |  |
| `heightCm` | number (> 0) or empty (null) | no |  |
| `widthCm` | number (> 0) or empty (null) | no |  |
| `depthCm` | number (> 0) or empty (null) | no |  |
| `maxVolumeM3` | number (> 0) or empty (null) | no |  |
| `maxWeightKg` | number (> 0) or empty (null) | no |  |
| `capacityUom` | text (1 to 10 characters) or empty (null) | no |  |
| `capacityUomQty` | number (> 0) or empty (null) | no |  |
| `temperatureClass` | one of: `ambient`, `refrigerated`, `frozen` | no |  |
| `controlled` | yes/no | no |  |
| `hazmatApproved` | yes/no | no |  |
| `allowMixedItems` | yes/no | no |  |
| `allowMixedLots` | yes/no | no |  |
| `allowMixedOwners` | yes/no | no |  |
| `allowMixedExpiry` | yes/no | no |  |
| `floorHeightCm` | number (≥ 0, ≤ 5000) or empty (null) | no |  |
| `customFields` | object | no | Campos personalizados de ubicación: { "codigo": valor }. Se definen en Campos personalizados. |

Minimal example (required fields only):

```http
POST /api/commands/location.update
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `owner.archive`

Archives an owner with no inventory. Always requires approval.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `owner.archive` | may require it | yes (counts toward the burst freeze; its approval requires MFA) | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `reason` | text (at least 5 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/owner.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The owner still has … units in inventory.

### `owner.create`

Creates an inventory owner (a customer in a 3PL or the company itself).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `owner.create` | no | no | yes, step 15: Inventory owners | core |

| Field | Type | Required | Description |
|---|---|---|---|
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `name` | text (1 to 200 characters) | yes |  |
| `customFields` | object | no | Campos personalizados de dueño de inventario: { "codigo": valor }. Se definen en Campos personalizados. |

Minimal example (required fields only):

```http
POST /api/commands/owner.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

### `partner.create`

Creates a supplier, customer or carrier.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `partner.create` | no | no | yes, step 16: Suppliers, customers and carriers | core |

| Field | Type | Required | Default | Description |
|---|---|---|---|---|
| `kind` | one of: `supplier`, `customer`, `carrier` | yes |  |  |
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |  |
| `name` | text (1 to 200 characters) | yes |  |  |
| `contact` | object | no | `{}` |  |
| `customFields` | object | no |  | Campos personalizados de proveedor, cliente o transportista: { "codigo": valor }. Se definen en Campos personalizados. |

Minimal example (required fields only):

```http
POST /api/commands/partner.create
Content-Type: application/json

{
  "input": {
    "kind": "supplier",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

### `setting.clear`

Removes a setting from a level so it goes back to inheriting from the level above.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `setting.clear` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `key` | text | yes |
| `scopeKind` | one of: `org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | yes |
| `scopeCode` | text | no |
| `warehouseCode` | text | no |

Minimal example (required fields only):

```http
POST /api/commands/setting.clear
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org"
  }
}
```

### `setting.revert`

Returns a setting to the value it had before a change in the history. The rollback is audited too.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `setting.set` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `key` | text | yes |
| `scopeKind` | one of: `org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | yes |
| `scopeCode` | text | no |
| `warehouseCode` | text | no |
| `auditId` | integer (> 0) | yes |

Minimal example (required fields only):

```http
POST /api/commands/setting.revert
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org",
    "auditId": 1
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find that change in this setting's history.

### `setting.set`

Sets a setting at a level (organization, warehouse, zone, location, class, item or owner).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `setting.set` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `key` | text | yes |
| `scopeKind` | one of: `org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | yes |
| `scopeCode` | text | no |
| `warehouseCode` | text | no |
| `value` | any | yes |

Minimal example (required fields only):

```http
POST /api/commands/setting.set
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org",
    "value": null
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): "…" isn't configured at the … level.
- `invalid` (422): Invalid value for "…": …

### `warehouse.archive`

Archives an empty warehouse. Always requires someone else's approval.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `warehouse.archive` | may require it | yes (counts toward the burst freeze; its approval requires MFA) | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `reason` | text (at least 5 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/warehouse.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The warehouse still has … units. Empty it before archiving it.
- `conflict` (409): The warehouse has … open tasks.

### `warehouse.create`

Creates a warehouse.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `warehouse.create` | no | no | yes, step 10: Warehouses | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `name` | text (1 to 200 characters) | yes |  |
| `timezone` | text | no | `"America/Mexico_City"` |
| `address` | object | no | `{}` |

Minimal example (required fields only):

```http
POST /api/commands/warehouse.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Unknown time zone: …

### `warehouse.update`

Changes a warehouse's name, time zone or address.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `warehouse.update` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `name` | text (1 to 200 characters) | no |
| `timezone` | text | no |
| `address` | object | no |

Minimal example (required fields only):

```http
POST /api/commands/warehouse.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `zone.create`

Creates a zone within a warehouse.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `zone.create` | no | no | yes, step 20: Zones | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `name` | text (1 to 200 characters) | yes |  |
| `kind` | one of: `storage`, `pick`, `bulk`, `dock`, `staging`, `returns`, `quarantine`, `cold`, `controlled` | no | `"storage"` |

Minimal example (required fields only):

```http
POST /api/commands/zone.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

## Queries (read only)

### `view.item_classes`

Item classes with their parent class.

Read only. Permission: `view.item_classes`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.item_classes
Content-Type: application/json

{
  "input": {}
}
```

### `view.items`

Item catalog.

Read only. Permission: `view.items`.

| Field | Type | Required | Default |
|---|---|---|---|
| `search` | text | no |  |
| `ownerCode` | text | no |  |
| `limit` | integer (≤ 1000) | no | `200` |
| `offset` | integer | no | `0` |

Minimal example (required fields only):

```http
POST /api/queries/view.items
Content-Type: application/json

{
  "input": {}
}
```

### `view.locations`

A warehouse's locations with their occupancy, attributes and blocks.

Read only. Permission: `view.locations`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `zoneCode` | text | no |  |
| `aisle` | text | no |  |
| `search` | text | no |  |
| `limit` | integer (≤ 1000) | no | `200` |
| `offset` | integer | no | `0` |

Minimal example (required fields only):

```http
POST /api/queries/view.locations
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.owners`

Inventory owners.

Read only. Permission: `view.owners`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.owners
Content-Type: application/json

{
  "input": {}
}
```

### `view.partners`

Suppliers, customers and carriers.

Read only. Permission: `view.partners`.

| Field | Type | Required |
|---|---|---|
| `kind` | one of: `supplier`, `customer`, `carrier` | no |

Minimal example (required fields only):

```http
POST /api/queries/view.partners
Content-Type: application/json

{
  "input": {}
}
```

### `view.setting_history`

A setting's change history at a level: who, when, previous value and new value.

Read only. Permission: `view.settings`.

| Field | Type | Required |
|---|---|---|
| `key` | text | yes |
| `scopeKind` | one of: `org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | yes |
| `scopeCode` | text | no |
| `warehouseCode` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.setting_history
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org"
  }
}
```

### `view.settings`

Lists the available settings with their resolved value for a context and which level it comes from.

Read only. Permission: `view.settings`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text | no |
| `sku` | text | no |
| `locationCode` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.settings
Content-Type: application/json

{
  "input": {}
}
```

### `view.warehouses`

Warehouses in your scope.

Read only. Permission: `view.warehouses`.

| Field | Type | Required | Default |
|---|---|---|---|
| `includeArchived` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/queries/view.warehouses
Content-Type: application/json

{
  "input": {}
}
```

### `view.zones`

A warehouse's zones.

Read only. Permission: `view.zones`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.zones
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
