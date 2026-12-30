# Picking

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/picking.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 12 · Queries: 3

## Commands

### `order.customer_policy_set`

Defines what a customer accepts: overpick percentage, shortage decision and whether it accepts substitutes. Blank = the general setting is used.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `order.customer_policy_set` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `customerCode` | text (1 to 64 characters) | yes |
| `acceptOverShipPct` | number (≥ 0, ≤ 100) or empty (null) | no |
| `shortageAction` | one of: `ship_partial`, `backorder`, `cancel_line` or empty (null) | no |
| `allowSubstitution` | yes/no or empty (null) | no |

Minimal example (required fields only):

```http
POST /api/commands/order.customer_policy_set
Content-Type: application/json

{
  "input": {
    "customerCode": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find customer "…".

### `order.release`

Continuous release without a wave: takes open orders by priority, allocates inventory and creates their picking tasks right away.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `order.release` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `stagingLocationCode` | text (1 to 64 characters) | yes |  |
| `orderNumbers` | list of text (1 to 64 characters) | no |  |
| `ownerCode` | text (1 to 64 characters) | no |  |
| `maxOrders` | integer (≥ 1, ≤ 500) | no | `20` |
| `pickMethod` | one of: `discrete`, `batch`, `zone` | no | `"discrete"` |

Minimal example (required fields only):

```http
POST /api/commands/order.release
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "stagingLocationCode": "A-01-01-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): … isn't a staging or shipping location.
- `invalid` (422): No orders to release.

### `order.resolve_shortage`

Resolves an order's lines that didn't get enough inventory: tries to allocate again and, for whatever is still short, applies the decision (ship partial, backorder or cancel the line).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `order.resolve_shortage` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `orderId` | text (format uuid) | yes |  |
| `action` | one of: `ship_partial`, `backorder`, `cancel_line` | no |  |
| `reason` | text (3 to 200 characters) | no | `"Faltante de inventario"` |

Minimal example (required fields only):

```http
POST /api/commands/order.resolve_shortage
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `order.substitute_set`

Registers (or archives) an allowed substitute for an item, optionally only for one customer.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `order.substitute_set` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `sku` | text (1 to 64 characters) | yes |  |
| `substituteSku` | text (1 to 64 characters) | yes |  |
| `customerCode` | text (1 to 64 characters) | no |  |
| `ratio` | number (> 0) | no | `1` |
| `priority` | integer (≥ 1, ≤ 99) | no | `1` |
| `archive` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/order.substitute_set
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "substituteSku": "SKU-001"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): An item can't be a substitute for itself.
- `not_found` (404): Couldn't find customer "…".

### `pick.damaged`

Damaged item in the location: moves it to damaged status (same place, so quality can decide), releases that part and reallocates it from other inventory.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `pick.damaged` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |
| `locationCode` | text (1 to 64 characters) | yes |
| `sku` | text (1 to 64 characters) | yes |
| `damagedQty` | number (> 0) | yes |
| `reason` | text (3 to 200 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/pick.damaged
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "damagedQty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Reports the damage at the task's location (…).
- `invalid` (422): That isn't the task's item.

### `pick.from_alternate`

Picks from a location other than the allocated one (with a reason): moves the reservation to that location and confirms the pick.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `pick.from_alternate` | no | no | no | core → plugin |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |
| `locationCode` | text (1 to 64 characters) | yes |
| `sku` | text (1 to 64 characters) | yes |
| `qty` | number (> 0) | yes |
| `reason` | text (3 to 200 characters) | yes |
| `containerCode` | text (1 to 64 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/pick.from_alternate
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): That's the allocated location: use the normal pick.
- `invalid` (422): That isn't the task's item.
- `invalid` (422): Only … left to pick on this task.

### `pick.location_empty`

The picker arrives and the location is empty: creates a count of the location, reallocates this task and the others that pointed there from another location, and if there's none left, applies the shortage decision.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `pick.location_empty` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `taskId` | text (format uuid) | yes |  |
| `locationCode` | text (1 to 64 characters) | yes |  |
| `reason` | text (3 to 200 characters) | no | `"Ubicación vacía al surtir"` |

Minimal example (required fields only):

```http
POST /api/commands/pick.location_empty
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Confirm the task's location (…) as empty, not another one.

### `pick.substitute`

Picks a registered substitute item when the original is short, if the owner and the customer allow it. The original is covered on the line and the substitute goes on a new linked line.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `pick.substitute` | no | no | no | core → plugin |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |
| `locationCode` | text (1 to 64 characters) | yes |
| `sku` | text (1 to 64 characters) | yes |
| `qty` | number (> 0) | yes |
| `lotCode` | text (1 to 64 characters) | no |
| `reason` | text (3 to 200 characters) | yes |
| `containerCode` | text (1 to 64 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/pick.substitute
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): That's the original item: use the normal pick.
- `invalid` (422): This task combines several orders: substitute from a single-order task.
- `invalid` (422): … isn't registered as an allowed substitute for this item.
- `invalid` (422): The substitute must belong to the same inventory owner.
- `invalid` (422): With … of the substitute you cover … and only … are left.
- `not_found` (404): Couldn't find lot … of the substitute.
- `conflict` (409): Lot … is on hold.
- `invalid` (422): The substitute is lot-controlled: scan the lot.
- `conflict` (409): … doesn't have … of … free.
- `conflict` (409): Another order just took the inventory in ….

### `pick.undo`

Undoes a pick (due to a picker error): returns the quantity from staging to its location with an audited reverse movement, and the task goes back to pending.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `pick.undo` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |
| `qty` | number (> 0) | yes |
| `reason` | text (3 to 200 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/pick.undo
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): That task isn't a pick.
- `forbidden` (403): Someone else picked that task: ask a supervisor to undo it.
- `invalid` (422): Only … have been picked on this task.
- `conflict` (409): The order has already shipped: record a return.
- `conflict` (409): That quantity is already packed: first take it out of the box (unpack) and then undo the pick.
- `conflict` (409): Couldn't re-reserve the returned inventory.
- `conflict` (409): Only … can be undone: the rest is no longer in staging.

### `wave.cancel`

Cancels or breaks up a wave: releases reservations, cancels its pending tasks, returns what was already picked with restock tasks and frees the orders for another wave.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `wave.cancel` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `waveId` | text (format uuid) | yes |
| `reason` | text (3 to 200 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/wave.cancel
Content-Type: application/json

{
  "input": {
    "waveId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the wave.
- `conflict` (409): The wave is already canceled.

### `wave.preview`

Preview of a wave before releasing it: orders, lines, units, expected shortages and tasks by zone. It simulates planning and release and undoes everything; nothing changes.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `wave.preview` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `waveId` | text (format uuid) | no |
| `warehouseCode` | text (1 to 64 characters) | no |
| `templateCode` | text (1 to 64 characters) | no |
| `stagingLocationCode` | text (1 to 64 characters) | no |
| `pickMethod` | one of: `discrete`, `batch`, `zone`, `zone_pass`, `cluster` | no |
| `orderNumbers` | list of text (1 to 64 characters) | no |
| `ownerCode` | text (1 to 64 characters) | no |
| `customerCode` | text (1 to 64 characters) | no |
| `carrierCode` | text (1 to 64 characters) | no |
| `maxOrders` | integer (≥ 1, ≤ 5000) | no |
| `maxPriority` | integer (≥ 1, ≤ 99) | no |
| `cutoffTime` | text (pattern `^\d{2}:\d{2}$`) | no |

Minimal example (required fields only):

```http
POST /api/commands/wave.preview
Content-Type: application/json

{
  "input": {}
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the wave.
- `invalid` (422): Specify the wave or the warehouse.
- `conflict` (409): The wave is …: the preview is for planned waves.

### `wave.template_set`

Creates or updates a wave template: saved criteria (owner, customer, carrier, priority, days, cutoff time), method and staging location.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `wave.template_set` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `code` | text (1 to 64 characters) | yes |  |
| `name` | text (1 to 80 characters) | yes |  |
| `pickMethod` | one of: `discrete`, `batch`, `zone`, `zone_pass`, `cluster` | no | `"discrete"` |
| `stagingLocationCode` | text (1 to 64 characters) | yes |  |
| `ownerCode` | text (1 to 64 characters) | no |  |
| `customerCode` | text (1 to 64 characters) | no |  |
| `carrierCode` | text (1 to 64 characters) | no |  |
| `maxOrders` | integer (≥ 1, ≤ 5000) | no | `100` |
| `maxPriority` | integer (≥ 1, ≤ 99) | no |  |
| `shipWithinDays` | integer (≥ 0, ≤ 365) | no |  |
| `cutoffTime` | text (pattern `^\d{2}:\d{2}$`) | no |  |
| `clusterSize` | integer (≥ 1, ≤ 50) | no | `6` |
| `replenishFirst` | yes/no | no | `false` |
| `archive` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/wave.template_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "stagingLocationCode": "A-01-01-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): … isn't a staging or shipping location.

## Queries (read only)

### `view.substitutes`

Allowed substitutes by item (and customer).

Read only. Permission: `view.substitutes`.

| Field | Type | Required |
|---|---|---|
| `sku` | text (1 to 64 characters) | no |

Minimal example (required fields only):

```http
POST /api/queries/view.substitutes
Content-Type: application/json

{
  "input": {}
}
```

### `view.wave_detail`

Details of a wave: orders, shortages, tasks by zone and picking exceptions.

Read only. Permission: `view.wave_detail`.

| Field | Type | Required |
|---|---|---|
| `waveId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.wave_detail
Content-Type: application/json

{
  "input": {
    "waveId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the wave.

### `view.wave_templates`

A warehouse's wave templates.

Read only. Permission: `view.wave_templates`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.wave_templates
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
