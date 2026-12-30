# Storage rules

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/reglas.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 21 · Queries: 10

## Commands

### `aisle.set`

Creates or changes an aisle: clear width, length and the largest equipment that travels it. Warns if the width is less than the equipment's reference width.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `location.update` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `zoneCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |  |
| `widthM` | number (> 0) | no |  |
| `lengthM` | number (> 0) | no |  |
| `equipment` | one of: `manual`, `pallet_jack`, `walkie_stacker`, `counterbalance`, `reach_truck`, `order_picker`, `vna_turret`, `other` | no | `"manual"` |
| `oneWay` | yes/no | no | `false` |
| `note` | text (up to 300 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/aisle.set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `allocation.force_lot`

Allocates a lot outside the rotation to an order line (for example, the customer accepts a shorter-dated lot or a lot with damaged packaging has to go out). Requires a reason and the pick.rotation_override permission; it's recorded in the log. It doesn't bypass holds or the minimum shelf life.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `pick.rotation_override` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `orderId` | text (format uuid) | yes |
| `lineNo` | integer (> 0) | yes |
| `lotCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `reason` | text (5 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/allocation.force_lot
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lineNo": 1,
    "lotCode": "L2026-01",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The order is ….
- `not_found` (404): Couldn't find line … of the order.
- `invalid` (422): The customer requested lot …: another one can't be allocated.
- `not_found` (404): Couldn't find lot … of the item.
- `conflict` (409): Lot … is on hold: it can't be allocated.
- `invalid` (422): Lot … doesn't meet the minimum shelf life of … days: that can't be skipped.
- `conflict` (409): The line already has a picking task: the lot change is done when picking, by scanning the lot with an out-of-rotation reason.
- `conflict` (409): Lot … has … available and the line needs ….

### `customer.rotation_set`

Rotation and minimum shelf life a customer requires: its own strategy (FIFO, FEFO, LIFO, FMFO, LOT), minimum days of life and minimum percentage of remaining life (for example 75 = the product must arrive with 3/4 of its life). Empty = uses the setting.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `order.create` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `customerCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `allocationStrategy` | one of: `FIFO`, `FEFO`, `LIFO`, `FMFO`, `LOT` or empty (null) | no |
| `minShelfLifeDays` | integer (≥ 0, ≤ 3650) or empty (null) | no |
| `minShelfLifePct` | number (≥ 0, ≤ 100) or empty (null) | no |

Minimal example (required fields only):

```http
POST /api/commands/customer.rotation_set
Content-Type: application/json

{
  "input": {
    "customerCode": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find customer "…".

### `item_family.archive`

Archives a family. Not allowed if it has active subfamilies or assigned items: reassign them first.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `item_family.create` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `reason` | text (5 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/item_family.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Family "…" has … active families or subfamilies under it: archive or move them first.
- `conflict` (409): Family "…" has … items: assign them to another family before archiving it.

### `item_family.create`

Creates an item department, family or subfamily. A family hangs from a department and a subfamily from a family.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `item_family.create` | no | no | yes, step 16: Item families | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `name` | text (1 to 120 characters) | yes |
| `level` | one of: `department`, `family`, `subfamily` | yes |
| `parentCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |
| `description` | text (up to 500 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/item_family.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "level": "department"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): A … needs its … (parentCode).
- `invalid` (422): "…" is archived.
- `invalid` (422): A … hangs from a …, and "…" is a ….
- `invalid` (422): A department is the top level: it has no parent.
- `conflict` (409): Family "…" already exists.

### `item_family.update`

Changes a family's name, description or parent (the parent must be from the level immediately above).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `item_family.create` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `name` | text (1 to 120 characters) | no |
| `parentCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |
| `description` | text (up to 500 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/item_family.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Family "…" is archived.
- `invalid` (422): "…" is archived.

### `item.family_assign`

Assigns a family (department, family or subfamily) to one or more items. Its rules and groups are inherited.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `item.family_assign` | no | no | yes, step 42: Item family (assignment) | core |

| Field | Type | Required |
|---|---|---|
| `familyCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `skus` | list of text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) (minimum 1, maximum 5000) | yes |
| `ownerCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |

Minimal example (required fields only):

```http
POST /api/commands/item.family_assign
Content-Type: application/json

{
  "input": {
    "familyCode": "CODIGO-1",
    "skus": [
      "texto"
    ]
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Family "…" is archived.

### `location.merge_compartments`

Undoes the split of a location: archives its compartments (they must be empty).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `location.update` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `locationCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `reason` | text (5 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/location.merge_compartments
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): … isn't divided.
- `conflict` (409): Compartments … have inventory: move it before merging them.

### `location.subdivide`

Splits a location into compartments (for example a shelf with a dry side and a wet side, or a floor space with two positions). Each compartment is a child location with its own dimensions and the groups it accepts. The location must be empty.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `location.update` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `locationCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `compartments` | list of objects (minimum 2, maximum 20) | yes |  |
| `compartments[].suffix` | text (1 to 12 characters, pattern `^[A-Za-z0-9]+$`) | yes |  |
| `compartments[].widthCm` | number (> 0) | no |  |
| `compartments[].heightCm` | number (> 0) | no |  |
| `compartments[].depthCm` | number (> 0) | no |  |
| `compartments[].maxWeightKg` | number (> 0) | no |  |
| `compartments[].maxUnits` | number (> 0) | no |  |
| `compartments[].onlyGroups` | list of text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) (maximum 20) | no | `[]` |
| `compartments[].denyGroups` | list of text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) (maximum 20) | no | `[]` |

Minimal example (required fields only):

```http
POST /api/commands/location.subdivide
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "compartments": [
      {
        "suffix": "texto"
      }
    ]
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): … is already a compartment: it isn't divided again.
- `conflict` (409): … is already divided: merge its compartments before dividing it again.
- `conflict` (409): … has inventory: move it before dividing the location (the inventory must end up in one compartment).
- `invalid` (422): The compartment suffixes are repeated.
- `invalid` (422): The compartments add up to … cm wide and … is … cm.
- `conflict` (409): A location … already exists.

### `rack.archive`

Archives a rack and its locations (they must be empty). For example, when taking down a bay.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `location.archive` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `aisleCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `reason` | text (5 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/rack.archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "aisleCode": "CODIGO-1",
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find rack …-….
- `conflict` (409): The rack has inventory in …: empty it before archiving it.

### `rack.create`

Sets up a rack (bay) with its dimensions, levels and load per level, and optionally generates its locations (aisle-bay-level-position) with calculated dimensions, height from the floor and maximum weight. If a location already exists, it links it to the rack.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `location.generate` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `zoneCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `aisleCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `rackType` | one of: `selective`, `double_deep`, `drive_in`, `push_back`, `pallet_flow`, `carton_flow`, `cantilever`, `shelving`, `mezzanine`, `mobile`, `floor_block` | no | `"selective"` |
| `heightCm` | number (> 0) | yes |  |
| `widthCm` | number (> 0) | yes |  |
| `depthCm` | number (> 0) | yes |  |
| `levels` | integer (≥ 1, ≤ 30) | yes |  |
| `positionsPerLevel` | integer (≥ 1, ≤ 50) | no | `1` |
| `levelLoadKg` | number (> 0) | no |  |
| `bayLoadKg` | number (> 0) | no |  |
| `levelLoadsKg` | list of number (> 0) (maximum 30) | no |  |
| `frameLoadKg` | number (> 0) | no |  |
| `manufacturer` | text (up to 120 characters) | no |  |
| `plateReference` | text (up to 120 characters) | no |  |
| `levelHeightsCm` | list of number (≥ 0) | no |  |
| `clearanceCm` | number (≥ 0, ≤ 100) | no | `15` |
| `generateLocations` | yes/no | no | `true` |
| `role` | one of: `storage`, `pick` | no | `"storage"` |
| `kind` | one of: `pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack` | no |  |

Minimal example (required fields only):

```http
POST /api/commands/rack.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "zoneCode": "RACK",
    "aisleCode": "CODIGO-1",
    "code": "CODIGO-1",
    "heightCm": 1,
    "widthCm": 1,
    "depthCm": 1,
    "levels": 1
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): The rack is … cm tall and the building's clear height is … cm.
- `invalid` (422): You gave … heights for … levels.
- `invalid` (422): Level heights must go from bottom to top without repeats.
- `invalid` (422): The top level (… cm) is at the frame's height (… cm) or higher.
- `invalid` (422): You gave the load for … levels and the rack has ….
- `conflict` (409): Rack …-… already exists.
- `conflict` (409): Location … already belongs to another rack.

### `storage_group.archive`

Archives a group: it stops applying in rules, restrictions and inheritance (they stay in the history).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `storage_group.create` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `reason` | text (5 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/storage_group.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

### `storage_group.assign`

Assigns a group to an item, class or family (the levels below inherit it), or with mode=exclude removes it from a level that would inherit it.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `storage_group.assign` | no | no | yes, step 43: Storage groups (assignment) | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `groupCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `targetKind` | one of: `item`, `item_class`, `item_family` | yes |  |
| `targetCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `ownerCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |  |
| `mode` | one of: `include`, `exclude` | no | `"include"` |

Minimal example (required fields only):

```http
POST /api/commands/storage_group.assign
Content-Type: application/json

{
  "input": {
    "groupCode": "CODIGO-1",
    "targetKind": "item",
    "targetCode": "CODIGO-1"
  }
}
```

### `storage_group.create`

Creates a storage group (dry, wet, allergen, chemical...) with its preferred putaway zones.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `storage_group.create` | no | no | yes, step 18: Storage groups | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `name` | text (1 to 120 characters) | yes |  |
| `category` | one of: `temperature`, `moisture`, `food_safety`, `allergen`, `chemical`, `hazard`, `odor`, `value`, `fragile`, `size`, `pharma`, `status`, `other` | no | `"other"` |
| `description` | text (up to 500 characters) | no |  |
| `preferredZoneCodes` | list of text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) (maximum 20) | no | `[]` |

Minimal example (required fields only):

```http
POST /api/commands/storage_group.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Group "…" already exists.

### `storage_group.restrict`

Restricts a zone or location by group: only = accepts only items from these groups (for example, the dry side of a shelf), deny = doesn't accept items from this group. Applies to every movement and to suggested putaway.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `storage_group.restrict` | no | no | yes, step 45: Group restrictions by zone or location | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `zoneCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |
| `locationCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |
| `groupCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `mode` | one of: `only`, `deny` | yes |

Minimal example (required fields only):

```http
POST /api/commands/storage_group.restrict
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "groupCode": "CODIGO-1",
    "mode": "only"
  }
}
```

### `storage_group.rule_clear`

Removes a compatibility rule between two groups in a scope; the rule from the more general scope applies again, if there is one.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `storage_group.rule_set` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `groupA` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `groupB` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |
| `zoneCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |
| `reason` | text (5 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/storage_group.rule_clear
Content-Type: application/json

{
  "input": {
    "groupA": "texto",
    "groupB": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find a rule between … and … in that scope.
- `invalid` (422): Specify a zone or a location (only one).

### `storage_group.rule_set`

Sets the compatibility between two groups: none (allowed), location (not in the same location), adjacent (not next to each other either), aisle (not in the same aisle), zone (not in the same zone) or below (group A always below B). It can apply to the whole organization, a warehouse or a zone; the most specific wins.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `storage_group.rule_set` | no | no | yes, step 44: Group compatibility matrix | core |

| Field | Type | Required |
|---|---|---|
| `groupA` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `groupB` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `separation` | one of: `none`, `location`, `adjacent`, `aisle`, `zone`, `below` | yes |
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |
| `zoneCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |
| `note` | text (up to 300 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/storage_group.rule_set
Content-Type: application/json

{
  "input": {
    "groupA": "texto",
    "groupB": "texto",
    "separation": "none"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): A compatibility rule is between two different groups.

### `storage_group.unassign`

Removes the assignment (or exclusion) of a group on an item, class or family; it goes back to inheriting from the level above.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `storage_group.assign` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `groupCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `targetKind` | one of: `item`, `item_class`, `item_family` | yes |
| `targetCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `ownerCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |

Minimal example (required fields only):

```http
POST /api/commands/storage_group.unassign
Content-Type: application/json

{
  "input": {
    "groupCode": "CODIGO-1",
    "targetKind": "item",
    "targetCode": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find an assignment of group … on ….
- `invalid` (422): For a zone rule, also specify the warehouse.

### `storage_group.unrestrict`

Removes a group's restriction in a zone or location.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `storage_group.restrict` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `zoneCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |
| `locationCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |
| `groupCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `reason` | text (5 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/storage_group.unrestrict
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "groupCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find a restriction for group … there.

### `storage_group.update`

Changes a group's name, category, description or preferred zones.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `storage_group.create` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `name` | text (1 to 120 characters) | no |
| `category` | one of: `temperature`, `moisture`, `food_safety`, `allergen`, `chemical`, `hazard`, `odor`, `value`, `fragile`, `size`, `pharma`, `status`, `other` | no |
| `description` | text (up to 500 characters) | no |
| `preferredZoneCodes` | list of text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) (maximum 20) | no |

Minimal example (required fields only):

```http
POST /api/commands/storage_group.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `warehouse.dimensions_set`

Records the building's dimensions: length, width, clear height, usable area and floor load capacity.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `warehouse.update` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `lengthM` | number (> 0) | no |
| `widthM` | number (> 0) | no |
| `clearHeightM` | number (> 0) | no |
| `usableAreaM2` | number (> 0) | no |
| `floorLoadKgM2` | number (> 0) | no |

Minimal example (required fields only):

```http
POST /api/commands/warehouse.dimensions_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): The usable area (… m²) can't be greater than length times width (… m²).
- `conflict` (409): Rack …-… is … cm tall and the clear height would be … cm.

## Queries (read only)

### `view.item_families`

Departments, families and subfamilies with their parent and how many items they have.

Read only. Permission: `view.item_families`.

| Field | Type | Required | Default |
|---|---|---|---|
| `includeArchived` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/queries/view.item_families
Content-Type: application/json

{
  "input": {}
}
```

### `view.item_storage_profile`

Why an item is stored where it is: family, class, effective groups (and where it inherits them from), putaway preferences and rotation.

Read only. Permission: `view.items`.

| Field | Type | Required |
|---|---|---|
| `sku` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `ownerCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.item_storage_profile
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "warehouseCode": "CEDIS"
  }
}
```

### `view.rotation_overrides`

Log of lots picked or allocated outside the configured rotation, with the reason and who authorized it.

Read only. Permission: `view.rotation_overrides`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `limit` | integer (≥ 1, ≤ 500) | no | `100` |

Minimal example (required fields only):

```http
POST /api/queries/view.rotation_overrides
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.storage_conflicts`

Inventory that doesn't currently meet the group restrictions or the compatibility matrix (for example after changing a rule).

Read only. Permission: `view.storage_groups`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.storage_conflicts
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.storage_group_matrix`

Compatibility matrix between groups: the effective rule for each pair in a warehouse or zone, and which scope it comes from.

Read only. Permission: `view.storage_groups`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |
| `zoneCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |

Minimal example (required fields only):

```http
POST /api/queries/view.storage_group_matrix
Content-Type: application/json

{
  "input": {}
}
```

### `view.storage_group_members`

Which items, classes and families a group is assigned to (or excluded from).

Read only. Permission: `view.storage_groups`.

| Field | Type | Required |
|---|---|---|
| `groupCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.storage_group_members
Content-Type: application/json

{
  "input": {
    "groupCode": "CODIGO-1"
  }
}
```

### `view.storage_group_restrictions`

Which groups each zone, location and compartment of the warehouse accepts (only) or rejects.

Read only. Permission: `view.storage_groups`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.storage_group_restrictions
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.storage_groups`

Storage groups with their category, preferred zones and how many items, classes and families they're assigned to.

Read only. Permission: `view.storage_groups`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.storage_groups
Content-Type: application/json

{
  "input": {}
}
```

### `view.warehouse_layout`

Dimensions of the warehouse building, aisles and racks, with how many locations each rack has.

Read only. Permission: `view.locations`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.warehouse_layout
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.warehouse_occupancy`

Occupancy of storage locations by position (occupied versus total) and by volume (m³ used versus capacity), grouped by zone, aisle or rack. Divided locations count by their compartments.

Read only. Permission: `view.locations`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `by` | one of: `zone`, `aisle`, `rack` | no | `"zone"` |

Minimal example (required fields only):

```http
POST /api/queries/view.warehouse_occupancy
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
