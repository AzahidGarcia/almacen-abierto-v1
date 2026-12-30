# Packing and shipping

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/packing.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 9 · Queries: 3

## Commands

### `carton.type_set`

Registers or updates a container type in the catalog (carton, tote, cage, pallet or container): inner dimensions (for pallets: deck length and width and empty pallet height), maximum weight, empty weight, maximum loaded height and where the dimensions come from.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `carton.type_set` | no | no | yes, step 15: Carton and pallet types | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `code` | text (1 to 64 characters) | yes |  |
| `name` | text (1 to 80 characters) | yes |  |
| `kind` | one of: `box`, `pallet`, `tote`, `cage`, `container` | no | `"box"` |
| `lengthCm` | number (> 0) | yes |  |
| `widthCm` | number (> 0) | yes |  |
| `heightCm` | number (> 0) | yes |  |
| `maxWeightKg` | number (> 0) | yes |  |
| `tareKg` | number (≥ 0) | no | `0` |
| `maxLoadHeightCm` | number (> 0) | no |  |
| `overhangCm` | number (≥ 0) | no | `0` |
| `nestRank` | integer (≥ 1, ≤ 9) | no |  |
| `standard` | text (up to 600 characters) | no |  |
| `archive` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/carton.type_set
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "lengthCm": 1,
    "widthCm": 1,
    "heightCm": 1,
    "maxWeightKg": 1
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): The maximum loaded height (… cm) must be greater than the empty pallet (… cm).

### `pack.finish`

Finishes packing an order with blind verification: everything picked must be scanned into closed cartons. If anything is missing or extra, it says what.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `pack.finish` | no | no | no | core → plugin |

| Field | Type | Required |
|---|---|---|
| `orderId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/commands/pack.finish
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Packing doesn't match what was picked. ….

### `pack.move`

Repack: moves pieces from one carton to another of the same order (both open).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `pack.move` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `fromContainerId` | text (format uuid) | yes |
| `toContainerId` | text (format uuid) | yes |
| `sku` | text (1 to 64 characters) | yes |
| `qty` | number (> 0) | yes |
| `reason` | text (3 to 200 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/pack.move
Content-Type: application/json

{
  "input": {
    "fromContainerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "toContainerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Repacking is only between cartons of the same order.
- `conflict` (409): Box … isn't open.

### `pack.nest`

Puts a carton on an open pallet (or leaves it loose if no pallet is given). Checks what can be combined on the pallet (order, customer and stop), which layer it goes on, that what's below can bear the stacking and that heavy items go at the bottom.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `pack.nest` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `containerId` | text (format uuid) | yes |  |
| `palletCode` | text (1 to 64 characters) or empty (null) | no | `null` |
| `layer` | integer (> 0) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/pack.nest
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): A pallet doesn't go on top of another.
- `conflict` (409): Box … is ….
- `conflict` (409): Box … is on pallet …, which is closed: reopen it to remove the box.

### `pack.remove`

Takes pieces out of an open carton (partial unpacking). The previous line is left voided in the history.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `pack.remove` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `containerId` | text (format uuid) | yes |
| `sku` | text (1 to 64 characters) | yes |
| `qty` | number (> 0) | yes |
| `reason` | text (3 to 200 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/pack.remove
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

### `pack.reopen`

Reopens a closed carton or pallet (for example, to correct its contents). A shipped carton isn't reopened.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `pack.reopen` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `containerId` | text (format uuid) | yes |
| `reason` | text (3 to 200 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/pack.reopen
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Box … is …: only a closed box can be reopened.

### `pack.suggest`

Suggests which catalog cartons to pack an order's picked goods in: by volume, dimensions and weight, without mixing temperatures or incompatible hazard classes, with what ships alone in its own carton and the packing order (heavy at the bottom, fragile on top). Changes nothing.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `pack.suggest` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `orderId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/commands/pack.suggest
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Nothing picked on this order is waiting to be packed.
- `invalid` (422): There are no carton types in the catalog: register them first.

### `pack.unpack`

Unpacks a whole box (open or closed): its contents go back to picked but not packed, and the box is canceled.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `pack.unpack` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `containerId` | text (format uuid) | yes |
| `reason` | text (3 to 200 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/pack.unpack
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Box … is ….

### `pallet.rule_set`

Pallet limits a customer or carrier requires: pallet type, maximum height and weight (pallet included) and whether it accepts mixed pallets. They're checked when the pallet is closed, along with those of the pallet type and the warehouse; the strictest one wins.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `pallet.rule_set` | no | no | yes, step 18: Pallet rules by customer or carrier | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `partnerKind` | one of: `customer`, `carrier` | yes |  |
| `partnerCode` | text (1 to 64 characters) | yes |  |
| `palletTypeCode` | text (1 to 64 characters) | no |  |
| `maxHeightCm` | number (> 0) | no |  |
| `maxWeightKg` | number (> 0) | no |  |
| `allowMixedItems` | yes/no | no | `true` |
| `note` | text (up to 300 characters) | no |  |
| `archive` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/pallet.rule_set
Content-Type: application/json

{
  "input": {
    "partnerKind": "customer",
    "partnerCode": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): … isn't a pallet type.

## Queries (read only)

### `view.carton_types`

Container type catalog: boxes, totes, cages, pallets and containers, with dimensions, weights and where they come from.

Read only. Permission: `view.carton_types`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.carton_types
Content-Type: application/json

{
  "input": {}
}
```

### `view.packing_list`

An order's packing list (for printing): boxes, pallets and their contents with lots and serial numbers.

Read only. Permission: `view.packing_list`.

| Field | Type | Required |
|---|---|---|
| `orderId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.packing_list
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `view.pallet_plan`

Proposed build of outbound pallets for one or more orders (one stop): full pallets per item with their TI×HI and mixed pallets with heavy items at the bottom and fragile items on top, checked against the limits of the pallet type, the warehouse and the customer.

Read only. Permission: `view.pallet_plan`.

| Field | Type | Required |
|---|---|---|
| `orderIds` | list of text (format uuid) (minimum 1, maximum 200) | yes |
| `palletTypeCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.pallet_plan
Content-Type: application/json

{
  "input": {
    "orderIds": [
      "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
    ],
    "palletTypeCode": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find one of the orders.
- `invalid` (422): The orders are from different warehouses.
- `invalid` (422): … isn't a pallet type.
