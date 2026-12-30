# Yard

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/patio.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 20 · Queries: 6

## Commands

### `yard.area_create`

Creates a yard area: entry, exit, parking, empties or washout.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `yard.area_create` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `code` | text (1 to 64 characters) | yes |
| `name` | text (1 to 80 characters) | yes |
| `kind` | one of: `entry`, `exit`, `parking`, `empty`, `wash` | yes |

Minimal example (required fields only):

```http
POST /api/commands/yard.area_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "kind": "entry"
  }
}
```

### `yard.check_in`

Gatehouse check-in: records the equipment, driver, license plate and seal; links it to its appointment (which becomes active) and assigns it a slot. If something doesn't add up (no appointment, off-schedule, different seal), it's left waiting or on hold depending on the settings.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `yard.check_in` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `carrierCode` | text (1 to 64 characters) | no |  |
| `number` | text (1 to 40 characters) | yes |  |
| `kind` | one of: `trailer`, `container`, `tractor`, `truck` | no | `"trailer"` |
| `loadState` | one of: `loaded`, `empty` | yes |  |
| `refrigerated` | yes/no | no | `false` |
| `driverName` | text (up to 120 characters) | no |  |
| `plate` | text (up to 20 characters) | no |  |
| `sealNumber` | text (1 to 40 characters) | no |  |
| `appointmentId` | text (format uuid) | no |  |
| `appointmentReference` | text (up to 100 characters) | no |  |
| `slotCode` | text (1 to 64 characters) | no |  |
| `note` | text (up to 500 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/yard.check_in
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "loadState": "loaded"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find carrier "…".
- `conflict` (409): Equipment … is already in the … yard (…, since …). If it left without being checked out, record its departure first.
- `not_found` (404): Couldn't find the appointment in this warehouse.
- `not_found` (404): Couldn't find a pending appointment with reference "…".
- `conflict` (409): Appointment … …: reschedule or check in without an appointment.
- `conflict` (409): … The warehouse doesn't allow entry in that case.
- `not_found` (404): Couldn't find slot "…".
- `conflict` (409): Slot … is occupied by ….
- `conflict` (409): Slot … is reserved for another move.

### `yard.check_out`

Exit through the gatehouse. Loaded equipment only leaves with its load closed and the seal recorded (the one read must match); empty equipment leaves without a seal. It doesn't leave if it's on hold or if its appointment is still active.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `yard.check_out` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `number` | text (1 to 40 characters) | yes |
| `carrierCode` | text (1 to 64 characters) | no |
| `sealNumber` | text (1 to 40 characters) | no |
| `leaveLoadedReason` | text (3 to 300 characters) | no |
| `driverName` | text (up to 120 characters) | no |
| `plate` | text (up to 20 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/yard.check_out
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Equipment … is on hold: …. Release it before it leaves.
- `conflict` (409): Load … on equipment … is still open: close it before it leaves.
- `conflict` (409): Equipment … is still loaded with what it brought: unload it or give the reason for leaving loaded (refusal, return).
- `conflict` (409): Equipment … is loaded and has no seal recorded: seal it (yard.seal_record apply).
- `invalid` (422): Scan the seal on equipment ….
- `conflict` (409): The seal read, …, doesn't match the recorded one, …: check it before letting it leave.
- `conflict` (409): Appointment … is still active: close it (dock.update) before the departure.

### `yard.correct_location`

Corrects where a piece of equipment is when the system has it somewhere else (data entry error or unrecorded move). It's logged with a reason.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `yard.correct_location` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `number` | text (1 to 40 characters) | yes |
| `carrierCode` | text (1 to 64 characters) | no |
| `placeCode` | text (1 to 64 characters) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/yard.correct_location
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "placeCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The system already has … at ….
- `conflict` (409): … has equipment … on record: correct that one first.

### `yard.door_block`

Blocks a door (damaged ramp, cleaning, maintenance). Cancels the moves headed to it.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `yard.door_block` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `doorCode` | text (1 to 64 characters) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/yard.door_block
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "doorCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find door "…".
- `conflict` (409): Door … is already blocked: ….

### `yard.door_set`

Sets up or changes a dock door: direction (inbound, outbound or both) and whether it's refrigerated. The door is an existing dock location.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `yard.door_set` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `locationCode` | text (1 to 64 characters) | yes |  |
| `direction` | one of: `inbound`, `outbound`, `both` | no | `"both"` |
| `refrigerated` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/yard.door_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): … isn't a dock location (receiving, shipping or staging).
- `conflict` (409): There's already a yard slot named ….

### `yard.door_unblock`

Releases a blocked door.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `yard.door_unblock` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `doorCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/yard.door_unblock
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "doorCode": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find door "…".
- `conflict` (409): Door … isn't blocked.

### `yard.hold`

Holds equipment (inspection, documents, questionable seal): it doesn't go to a door or leave until it's released.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `yard.hold` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `number` | text (1 to 40 characters) | yes |
| `carrierCode` | text (1 to 64 characters) | no |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/yard.hold
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Equipment … is already on hold: ….

### `yard.load_update`

Link to truck loading: the loads module reports the load number and whether it's open (loading) or closed (closed). When it closes, the equipment is marked as loaded.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `yard.load_update` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `number` | text (1 to 40 characters) | yes |
| `carrierCode` | text (1 to 64 characters) | no |
| `loadReference` | text (1 to 100 characters) | yes |
| `status` | one of: `loading`, `closed`, `none` | yes |

Minimal example (required fields only):

```http
POST /api/commands/yard.load_update
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "loadReference": "texto",
    "status": "loading"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): A tractor doesn't carry a load.
- `conflict` (409): Equipment … has load … open.

### `yard.mark_no_shows`

Marks as "no-show" the pending appointments whose time plus the grace period has passed (to run at the end of each shift or as a scheduled job).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `yard.mark_no_shows` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/yard.mark_no_shows
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `yard.move_cancel`

Cancels a pending move and releases the reserved destination.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `yard.move_cancel` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/yard.move_cancel
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The move is already closed.

### `yard.move_claim`

The yard driver takes a move: it's assigned to them and their time starts counting.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `yard.move_claim` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/commands/yard.move_claim
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The move is already closed.
- `conflict` (409): Someone else already took that move.

### `yard.move_confirm`

The yard driver confirms a move by scanning the equipment, where they picked it up and where they left it. Rejects occupied or blocked doors; if the destination isn't the task's, asks for a reason.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `yard.move_confirm` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `taskId` | text (format uuid) | no |
| `number` | text (1 to 40 characters) | yes |
| `carrierCode` | text (1 to 64 characters) | no |
| `fromCode` | text (1 to 64 characters) | no |
| `toCode` | text (1 to 64 characters) | yes |
| `overrideReason` | text (3 to 300 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/yard.move_confirm
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "toCode": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Equipment … isn't at …: the system has it at …. If it really was there, correct its location (yard.correct_location) and confirm again.
- `invalid` (422): Scan where you picked up the equipment (the system has it at …).
- `conflict` (409): Equipment … is already at ….
- `conflict` (409): That task isn't for equipment … or it's already closed.
- `conflict` (409): That move is assigned to someone else.
- `conflict` (409): Wrong destination: the task says … and you scanned …. Take it to … or give the reason for the change.
- `conflict` (409): There's no task to move … and the warehouse doesn't allow moves without a task.
- `conflict` (409): Door … is reserved for equipment ….
- `conflict` (409): Slot … is occupied by ….
- `conflict` (409): Slot … is reserved for equipment ….

### `yard.move_release`

The yard driver releases a move so someone else can take it.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `yard.move_release` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/commands/yard.move_release
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): That move hasn't been taken.
- `conflict` (409): Someone else has that move.

### `yard.move_request`

Creates a task for the yard driver: move a piece of equipment to a door or a slot. With toDoorCode="auto" it suggests the right free door (direction, refrigerated, the one for its appointment).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `yard.move_request` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `number` | text (1 to 40 characters) | yes |  |
| `carrierCode` | text (1 to 64 characters) | no |  |
| `toDoorCode` | text (1 to 64 characters) | no |  |
| `toSlotCode` | text (1 to 64 characters) | no |  |
| `priority` | integer (≥ 1, ≤ 99) | no | `50` |
| `note` | text (up to 300 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/yard.move_request
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Equipment … already has a pending move: finish it or cancel it.
- `conflict` (409): No free door for … (right direction and type, not blocked or reserved).
- `not_found` (404): Couldn't find door "…".
- `conflict` (409): Door … is already reserved for equipment ….
- `conflict` (409): Equipment … is already at door ….
- `not_found` (404): Couldn't find slot "…".
- `conflict` (409): Slot … is occupied by ….
- `conflict` (409): Slot … is already reserved for equipment ….
- `not_found` (404): Couldn't find the yard move.

### `yard.release`

Releases equipment that's waiting or on hold (for example, after checking the seal) so it can go to a door.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `yard.release` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `number` | text (1 to 40 characters) | yes |
| `carrierCode` | text (1 to 64 characters) | no |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/yard.release
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Equipment … isn't waiting or on hold.

### `yard.seal_record`

Records the seal: verify = compares the one read with the one on record (if it doesn't match, holds it); apply = new seal when loading finishes; remove = cut to unload; broken = arrived broken (holds it).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `yard.seal_record` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `number` | text (1 to 40 characters) | yes |
| `carrierCode` | text (1 to 64 characters) | no |
| `action` | one of: `verify`, `apply`, `remove`, `broken` | yes |
| `sealNumber` | text (1 to 40 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/yard.seal_record
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "action": "verify"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Scan the seal number.

### `yard.set_load_state`

Changes whether the equipment is loaded or empty (for example, when unloading is finished).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `yard.set_load_state` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `number` | text (1 to 40 characters) | yes |
| `carrierCode` | text (1 to 64 characters) | no |
| `loadState` | one of: `loaded`, `empty` | yes |

Minimal example (required fields only):

```http
POST /api/commands/yard.set_load_state
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "loadState": "loaded"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): A tractor doesn't carry a load.

### `yard.slot_archive`

Archives a yard slot. Not allowed if it has equipment or a move headed to it.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `yard.slot_archive` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `slotCode` | text (1 to 64 characters) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/yard.slot_archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "slotCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find slot "…".
- `conflict` (409): Slot … is already archived.
- `conflict` (409): Slot … has equipment …: move it before archiving.
- `conflict` (409): There's a pending move to slot ….

### `yard.slot_create`

Creates slots in a yard area (one or several codes). A slot can't have the same name as a warehouse location.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `yard.slot_create` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `areaCode` | text (1 to 64 characters) | yes |  |
| `codes` | list of text (1 to 64 characters) (minimum 1, maximum 300) | yes |  |
| `refrigerated` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/yard.slot_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "areaCode": "CODIGO-1",
    "codes": [
      "texto"
    ]
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find yard area "…".
- `invalid` (422): Area … is archived.
- `invalid` (422): There are duplicate slot codes in the list.
- `conflict` (409): There are already locations with those codes: ….

## Queries (read only)

### `view.yard`

Yard map: areas with their slots, doors with their status (free, occupied, reserved, blocked) and what's at the gatehouse.

Read only. Permission: `view.yard`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.yard
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_alerts`

Yard alerts: long stays, detention running, no-show appointments, held and waiting, wrong equipment at the door, equipment at a door other than its appointment's, appointment finished with the equipment still at the door, and doors blocked by equipment.

Read only. Permission: `view.yard_alerts`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.yard_alerts
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_equipment`

Equipment in the yard (or also equipment that already left) with stay, free time and detention minutes.

Read only. Permission: `view.yard_equipment`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `includeDeparted` | yes/no | no | `false` |
| `days` | integer (≥ 1, ≤ 365) | no | `7` |

Minimal example (required fields only):

```http
POST /api/queries/view.yard_equipment
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_history`

Yard log: arrival, moves, seals, holds and departure of a piece of equipment (or of the whole yard).

Read only. Permission: `view.yard_history`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `number` | text (1 to 40 characters) | no |  |
| `days` | integer (≥ 1, ≤ 365) | no | `7` |

Minimal example (required fields only):

```http
POST /api/queries/view.yard_history
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_moves`

Yard moves: pending (by priority) or recently completed.

Read only. Permission: `view.yard_moves`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `status` | one of: `active`, `done`, `cancelled` | no | `"active"` |

Minimal example (required fields only):

```http
POST /api/queries/view.yard_moves
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_my_moves`

Moves the yard driver has or can take, in the RF screen's task format.

Read only. Permission: `yard.move_confirm`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `kind` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.yard_my_moves
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
