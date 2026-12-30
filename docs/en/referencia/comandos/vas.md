# Kits and value-added services

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/vas.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 12 · Queries: 4

## Commands

### `kit.bom_set`

Defines a kit's bill of materials. If it already had one, that one is archived and this becomes the new version.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `kit.bom_set` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `kitSku` | text (1 to 64 characters) | yes |
| `ownerCode` | text (1 to 64 characters) | no |
| `note` | text (up to 300 characters) | no |
| `components` | list of objects (minimum 1, maximum 200) | yes |
| `components[].sku` | text (1 to 64 characters) | yes |
| `components[].qty` | number (> 0) | yes |

Minimal example (required fields only):

```http
POST /api/commands/kit.bom_set
Content-Type: application/json

{
  "input": {
    "kitSku": "SKU-001",
    "components": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): A serial-controlled kit isn't supported yet: remove the serial number from the kit or capture the serial numbers of its components.
- `invalid` (422): A kit can't include itself as a component.
- `invalid` (422): … appears twice: combine the quantities on a single line.
- `invalid` (422): … has serial numbers: its quantity per kit must be a whole number.
- `invalid` (422): That kit is already a component of one of its components: it would form a loop.

### `kit.build`

Builds kits: consumes the bill-of-materials components from the station and produces the kit. Each consumption and each production is an immutable movement.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `kit.build` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `workOrderId` | text (format uuid) | no |
| `warehouseCode` | text (1 to 64 characters) | no |
| `woNumber` | text (1 to 64 characters) | no |
| `qty` | number (> 0) | yes |
| `kitLotCode` | text (1 to 64 characters) | no |
| `kitExpiryDate` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | no |

Minimal example (required fields only):

```http
POST /api/commands/kit.build
Content-Type: application/json

{
  "input": {
    "qty": 1
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): This is a dekit order: use kit.unbuild.
- `invalid` (422): Kits are built in whole pieces.
- `invalid` (422): Order … is for … kits and … have already been built.
- `invalid` (422): Kit … is lot-controlled: enter the kit's lot.
- `conflict` (409): Can't build: ….

### `kit.order_cancel`

Cancels a kit order even if it's half done: what was built stays, and the components left at the station go back to available.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `kit.order_cancel` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `workOrderId` | text (format uuid) | yes |
| `reason` | text (3 to 300 characters) | yes |
| `returnToLocationCode` | text (1 to 64 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/kit.order_cancel
Content-Type: application/json

{
  "input": {
    "workOrderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `kit.order_create`

Creates a kit (kit) or dekit (dekit) order at a station. When building, checks that there are enough components and lists the shortages.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `kit.order_create` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `kitSku` | text (1 to 64 characters) | yes |  |
| `ownerCode` | text (1 to 64 characters) | no |  |
| `qty` | number (> 0) | yes |  |
| `stationLocationCode` | text (1 to 64 characters) | yes |  |
| `kind` | one of: `kit`, `dekit` | no | `"kit"` |
| `woNumber` | text (1 to 64 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/kit.order_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "kitSku": "SKU-001",
    "qty": 1,
    "stationLocationCode": "A-01-01-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Kits are built or broken down in whole pieces.
- `invalid` (422): … has no bill of materials: define it with kit.bom_set.
- `conflict` (409): Components are missing to build … of …: ….

### `kit.stage`

Takes a component to the kitting station. It stays on hold (it isn't allocated to orders). It doesn't accept lots held by quality.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `kit.stage` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `workOrderId` | text (format uuid) | no |
| `warehouseCode` | text (1 to 64 characters) | no |
| `woNumber` | text (1 to 64 characters) | no |
| `fromLocationCode` | text (1 to 64 characters) | yes |
| `sku` | text (1 to 64 characters) | yes |
| `qty` | number (> 0) | yes |
| `lotCode` | text (1 to 64 characters) | no |
| `serial` | text (1 to 64 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/kit.stage
Content-Type: application/json

{
  "input": {
    "fromLocationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Components aren't staged for a dekit: the kit is broken down with kit.unbuild.
- `invalid` (422): … isn't a component of order ….
- `invalid` (422): Only … of … are still needed at the station for this order.
- `conflict` (409): Lot … of … is on hold: it can't be used in a kit. Take another lot.

### `kit.unbuild`

Breaks down kits: consumes the kit from its location and produces its components as available at the station.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `kit.unbuild` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `workOrderId` | text (format uuid) | no |  |
| `warehouseCode` | text (1 to 64 characters) | no |  |
| `woNumber` | text (1 to 64 characters) | no |  |
| `fromLocationCode` | text (1 to 64 characters) | yes |  |
| `qty` | number (> 0) | yes |  |
| `kitLotCode` | text (1 to 64 characters) | no |  |
| `componentLots` | list of objects | no | `[]` |
| `componentLots[].sku` | text (1 to 64 characters) | yes |  |
| `componentLots[].lotCode` | text (1 to 64 characters) | yes |  |
| `componentLots[].expiryDate` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/kit.unbuild
Content-Type: application/json

{
  "input": {
    "fromLocationCode": "A-01-01-1",
    "qty": 1
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): This is a kit order: use kit.build.
- `invalid` (422): Kits are broken down in whole pieces.
- `invalid` (422): Order … is for … kits and … have already been broken down.
- `invalid` (422): … is lot-controlled: specify the component's lot.

### `kit.unstage`

Returns a component from the station to a location, available again (corrects a wrong or leftover component).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `kit.unstage` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `workOrderId` | text (format uuid) | yes |
| `sku` | text (1 to 64 characters) | yes |
| `qty` | number (> 0) | yes |
| `toLocationCode` | text (1 to 64 characters) | yes |
| `lotCode` | text (1 to 64 characters) | no |
| `serial` | text (1 to 64 characters) | no |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/kit.unstage
Content-Type: application/json

{
  "input": {
    "workOrderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "toLocationCode": "B-02-03-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): … isn't a component of order ….
- `invalid` (422): The station only has … of … for this order.

### `vas.apply_defaults`

Adds to an order the value-added services its customer always requests (setting vas.order_defaults).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `vas.apply_defaults` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `orderId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/commands/vas.apply_defaults
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the order.
- `not_found` (404): Couldn't find the VAS task.

### `vas.instruction_add`

Adds a value-added service to an order or one of its lines (labeling, relabeling, gift wrapping, light assembly). Blocks packing until it's done.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `vas.instruction_add` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `orderId` | text (format uuid) | yes |
| `lineNo` | integer (> 0) | no |
| `kind` | one of: `label`, `relabel`, `gift_wrap`, `light_assembly`, `recondition`, `other` | yes |
| `instructions` | text (3 to 500 characters) | yes |
| `qty` | number (> 0) | no |

Minimal example (required fields only):

```http
POST /api/commands/vas.instruction_add
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "kind": "label",
    "instructions": "texto"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the order.
- `conflict` (409): Order … is already …: VAS can't be added to it.
- `not_found` (404): Couldn't find line … of order ….
- `invalid` (422): Line … is for … pieces.

### `vas.task_cancel`

Cancels a VAS task (for example, the customer no longer wants it). A reconditioning task isn't canceled: it's finished with its result.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `vas.task_cancel` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/vas.task_cancel
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The VAS task is already closed.
- `conflict` (409): A refurbishment isn't canceled: finish it as restock or scrap so the piece isn't left on hold with no owner.

### `vas.task_complete`

Records what's finished on a VAS task. On an order, VAS can only be done on what's already picked. When refurbishing, indicate whether it's fit (restock) or not (scrap).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `vas.task_complete` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |
| `qty` | number (> 0) | no |
| `note` | text (up to 300 characters) | no |
| `outcome` | one of: `restock`, `scrap` | no |

Minimal example (required fields only):

```http
POST /api/commands/vas.task_complete
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The VAS task is already closed.
- `invalid` (422): Only … left on this VAS task.
- `conflict` (409): Only … pieces are picked for this service: finish picking before the VAS.
- `invalid` (422): Specify how the piece ended up: restock (fit) or scrap (unusable).

### `vas.task_start`

You take a VAS task: it's assigned to you and in progress.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `vas.task_start` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/commands/vas.task_start
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The VAS task is already closed.
- `conflict` (409): Someone else has that VAS task.

## Queries (read only)

### `view.kit_boms`

Current bills of materials for kits.

Read only. Permission: `view.kit_boms`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.kit_boms
Content-Type: application/json

{
  "input": {}
}
```

### `view.vas_tasks`

Value-added services (VAS) tasks with their order and progress.

Read only. Permission: `view.vas_tasks`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `status` | one of: `active`, `open`, `in_progress`, `done`, `cancelled` | no | `"active"` |
| `orderId` | text (format uuid) | no |  |

Minimal example (required fields only):

```http
POST /api/queries/view.vas_tasks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.work_order`

Details of a kit order: components required, at the station, consumed and returned.

Read only. Permission: `view.work_order`.

| Field | Type | Required |
|---|---|---|
| `workOrderId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.work_order
Content-Type: application/json

{
  "input": {
    "workOrderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the work order.

### `view.work_orders`

Kit assembly and disassembly orders with their progress.

Read only. Permission: `view.work_orders`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `status` | one of: `active`, `open`, `in_progress`, `done`, `cancelled` | no | `"active"` |

Minimal example (required fields only):

```http
POST /api/queries/view.work_orders
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
