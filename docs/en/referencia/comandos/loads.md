# Truck loading

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/loads.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 15 · Queries: 3

## Commands

### `load.assign`

Assigns orders to a stop on the load, by order number or by scanning one of their containers. An order travels complete on a single load. Checks the vehicle's capacity.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `load.assign` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `loadId` | text (format uuid) | yes |
| `stopSequence` | integer (> 0) | yes |
| `orders` | list of objects (minimum 1, maximum 500) | yes |
| `orders[].orderNumber` | text (1 to 64 characters) | no |
| `orders[].containerCode` | text (1 to 64 characters) | no |
| `orders[].volumeM3` | number (≥ 0) | no |
| `orders[].palletPositions` | number (≥ 0) | no |

Minimal example (required fields only):

```http
POST /api/commands/load.assign
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "stopSequence": 1,
    "orders": [
      {}
    ]
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find stop … on load ….
- `not_found` (404): Couldn't find order "…" in this warehouse.
- `invalid` (422): Order "…" exists for several owners: assign it by scanning one of its containers.
- `not_found` (404): Couldn't find container "…" in this warehouse.
- `conflict` (409): Order … is …: it can't be loaded.
- `conflict` (409): Order … is already on this load (stop …).
- `conflict` (409): Order … is already on load … (stop …). Remove it from there first.

### `load.cancel`

Cancels a load that hasn't left. Its orders and containers are freed for another load (they stay in staging). If something was already on board, it requires approval.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `load.cancel` | may require it | no | no | core |

| Field | Type | Required |
|---|---|---|
| `loadId` | text (format uuid) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/load.cancel
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `load.change_dock`

Changes the load's dock door (for example, the truck moved to another door). What's already loaded stays on board.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `load.change_dock` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `loadId` | text (format uuid) | yes |
| `dockLocationCode` | text (1 to 64 characters) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/load.change_dock
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "dockLocationCode": "A-01-01-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): The load is already at dock door ….

### `load.change_vehicle`

Changes the vehicle (type, capacity, trailer or license plate). If containers were already on board, they're left to be scanned again into the new vehicle.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `load.change_vehicle` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `loadId` | text (format uuid) | yes |
| `vehicleType` | one of: `dry_van`, `reefer`, `flatbed`, `van` | no |
| `maxWeightKg` | number (> 0) | no |
| `maxVolumeM3` | number (> 0) | no |
| `maxPalletPositions` | integer (> 0) | no |
| `trailerNumber` | text (up to 40 characters) | no |
| `plates` | text (up to 20 characters) | no |
| `trailerId` | text (format uuid) | no |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/load.change_vehicle
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `load.close`

Closes the load with its seal number. If containers are missing it won't close, except a partial close with a reason and someone else's approval.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `load.close` | may require it | no | no | core → plugin |

| Field | Type | Required |
|---|---|---|
| `loadId` | text (format uuid) | yes |
| `sealNumber` | text (up to 40 characters) | no |
| `partialReason` | text (3 to 300 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/load.close
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Enter the seal number to close the load.
- `invalid` (422): Seal "…" doesn't have the expected format. Check the number printed on the seal.
- `conflict` (409): Seal … was already used on load …. A seal isn't reused: check the number.
- `conflict` (409): Seal … was already broken when this load was reopened: use a new seal.
- `conflict` (409): No containers are loaded on the truck: there's nothing to close.
- `conflict` (409): Can't close: … Load them or, if it was agreed, close as partial with a reason (requires approval).
- `conflict` (409): An order can't ship split: … Load what's missing or unload that order's goods.

### `load.create`

Plans a load: carrier, vehicle with its capacity, trailer or license plate, dock door, departure window and stops.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `load.create` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `loadNumber` | text (1 to 64 characters) | no |  |
| `carrierCode` | text (1 to 64 characters) | no |  |
| `vehicleType` | one of: `dry_van`, `reefer`, `flatbed`, `van` | no | `"dry_van"` |
| `maxWeightKg` | number (> 0) | no |  |
| `maxVolumeM3` | number (> 0) | no |  |
| `maxPalletPositions` | integer (> 0) | no |  |
| `trailerNumber` | text (up to 40 characters) | no |  |
| `plates` | text (up to 20 characters) | no |  |
| `driverName` | text (up to 120 characters) | no |  |
| `dockLocationCode` | text (1 to 64 characters) | no |  |
| `departureFrom` | text (format date-time) | no |  |
| `departureTo` | text (format date-time) | no |  |
| `notes` | text (up to 500 characters) | no |  |
| `stops` | list of objects (maximum 100) | no | `[]` |
| `stops[].sequence` | integer (> 0) | no |  |
| `stops[].name` | text (1 to 120 characters) | yes |  |
| `stops[].customerCode` | text (1 to 64 characters) | no |  |
| `stops[].shipTo` | object | no | `{}` |
| `stops[].shipTo.name` | text (up to 200 characters) | no |  |
| `stops[].shipTo.contact` | text (up to 200 characters) | no |  |
| `stops[].shipTo.phone` | text (up to 200 characters) | no |  |
| `stops[].shipTo.street` | text (up to 200 characters) | no |  |
| `stops[].shipTo.city` | text (up to 200 characters) | no |  |
| `stops[].shipTo.state` | text (up to 200 characters) | no |  |
| `stops[].shipTo.postalCode` | text (up to 200 characters) | no |  |
| `stops[].shipTo.country` | text (up to 200 characters) | no |  |
| `stops[].shipTo.reference` | text (up to 200 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/load.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): The departure window ends before it starts.
- `conflict` (409): Load … already exists.

### `load.reopen`

Reopens a closed load that hasn't left yet. The seal is considered broken (it stays in the history). Requires a reason and approval.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `load.reopen` | may require it | no | no | core |

| Field | Type | Required |
|---|---|---|
| `loadId` | text (format uuid) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/load.reopen
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `load.scan`

Loads a container (carton or pallet) onto the truck by scanning it. Rejects containers from another load, not ready or duplicated, and checks the stop sequence.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `load.scan` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `loadId` | text (format uuid) | yes |
| `containerCode` | text (1 to 64 characters) | yes |
| `dockLocationCode` | text (1 to 64 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/load.scan
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "containerCode": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): You're at dock door …, but load … is at another dock door.
- `not_found` (404): Couldn't find container "…".
- `conflict` (409): Container … is on board load …: it doesn't belong on this truck.
- `conflict` (409): Container … isn't assigned to any load. Ask the supervisor to assign its order.
- `conflict` (409): Container … belongs to load … (stop …): don't load it on this truck.
- `conflict` (409): Container … is still open: close it at packing before loading it.
- `conflict` (409): Container … has already shipped.
- `conflict` (409): Container … isn't ready: …

### `load.ship`

Ships a closed load: calls order shipping for each stop and owner, and sends the per-stop details (EDI 856).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `load.ship` | no | no | no | core → plugin |

| Field | Type | Required |
|---|---|---|
| `loadId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/commands/load.ship
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Something changed since closing: … Reopen the load to review it.
- `conflict` (409): The load has no orders to ship.

### `load.start`

Starts loading a truck on the scanner: scan the load and the dock door it's at.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `load.start` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `loadNumber` | text (1 to 64 characters) | yes |
| `dockLocationCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/load.start
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "loadNumber": "DOC-1001",
    "dockLocationCode": "A-01-01-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find load "…" in this warehouse.
- `conflict` (409): Load … is at dock door …, not …. If the truck moved, the supervisor changes the dock door.

### `load.stop_add`

Adds a stop (delivery) to the load. The sequence is the delivery order: 1 is delivered first.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `load.stop_add` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `loadId` | text (format uuid) | yes |  |
| `sequence` | integer (> 0) | no |  |
| `name` | text (1 to 120 characters) | yes |  |
| `customerCode` | text (1 to 64 characters) | no |  |
| `shipTo` | object | no | `{}` |
| `shipTo.name` | text (up to 200 characters) | no |  |
| `shipTo.contact` | text (up to 200 characters) | no |  |
| `shipTo.phone` | text (up to 200 characters) | no |  |
| `shipTo.street` | text (up to 200 characters) | no |  |
| `shipTo.city` | text (up to 200 characters) | no |  |
| `shipTo.state` | text (up to 200 characters) | no |  |
| `shipTo.postalCode` | text (up to 200 characters) | no |  |
| `shipTo.country` | text (up to 200 characters) | no |  |
| `shipTo.reference` | text (up to 200 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/load.stop_add
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "name": "Nombre de ejemplo"
  }
}
```

### `load.stop_resequence`

Changes the delivery order of the stops. Only before containers are loaded, because it changes what goes all the way in.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `load.stop_resequence` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `loadId` | text (format uuid) | yes |
| `sequences` | list of integer (> 0) (minimum 1, maximum 100) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/load.stop_resequence
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sequences": [
      1
    ],
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): … container(s) are already loaded on the truck: changing the sequence now would leave deliveries blocked. Unload them first.
- `invalid` (422): Give all the current stops (…) in the new order, without repeats.

### `load.unassign`

Removes an order from the load (with a reason). If it already has containers loaded on the truck, they must be unloaded first.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `load.unassign` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `loadId` | text (format uuid) | yes |
| `orderNumber` | text (1 to 64 characters) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/load.unassign
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "orderNumber": "DOC-1001",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find order … on load ….
- `conflict` (409): Order … has containers on the truck (…): unload them first.

### `load.unload_container`

Unloads a container that was already loaded (partial unload). Who, when and why are recorded.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `load.unload_container` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `loadId` | text (format uuid) | yes |  |
| `containerCode` | text (1 to 64 characters) | yes |  |
| `reason` | text (3 to 300 characters) | yes |  |
| `removeOrder` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/load.unload_container
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "containerCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find container … loaded on load ….
- `conflict` (409): The order still has … container(s) on board: unload them too to remove it from the load.

### `load.update`

Changes the carrier, driver, departure window or notes of a load that hasn't left.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `load.update` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `loadId` | text (format uuid) | yes |
| `carrierCode` | text (1 to 64 characters) | no |
| `driverName` | text (up to 120 characters) | no |
| `departureFrom` | text (format date-time) | no |
| `departureTo` | text (format date-time) | no |
| `notes` | text (up to 500 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/load.update
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): The departure window ends before it starts.

## Queries (read only)

### `view.load`

Details of a load: stops, orders, containers (loaded or pending), weight and capacity.

Read only. Permission: `view.load`.

| Field | Type | Required |
|---|---|---|
| `loadId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.load
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the load.

### `view.load_documents`

Load documents to print: manifest, bill of lading and loading list for the forklift driver (HTML and text).

Read only. Permission: `view.load_documents`.

| Field | Type | Required |
|---|---|---|
| `loadId` | text (format uuid) | yes |
| `document` | one of: `manifest`, `bol`, `loading_list` | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.load_documents
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "document": "manifest"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the load.

### `view.loads`

Loads in a warehouse with their loading progress.

Read only. Permission: `view.loads`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `status` | text | no |  |
| `limit` | integer (≥ 1, ≤ 1000) | no | `200` |

Minimal example (required fields only):

```http
POST /api/queries/view.loads
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
