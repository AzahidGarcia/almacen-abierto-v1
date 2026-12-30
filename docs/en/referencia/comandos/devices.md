# External devices

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/devices.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 13 · Queries: 6

## Commands

### `device.archive`

Archives a device: its token stops working instantly and its pending orders are canceled. Nothing is deleted.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `device.manage` | no | yes (counts toward the burst freeze; its approval requires MFA) | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/device.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

### `device.command_ack`

The device confirms (ok) or rejects (with a reason) an order. Only the POST /api/devices/commands/:id/ack route uses it.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `device.io` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `commandId` | text (format uuid) | yes |
| `ok` | yes/no | yes |
| `reason` | text (up to 200 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/device.command_ack
Content-Type: application/json

{
  "input": {
    "commandId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "ok": false
  }
}
```

### `device.commands_take`

The device (or its gateway) collects its pending orders; they're marked as sent. Only the GET /api/devices/commands route uses it.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `device.io` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `limit` | integer (≥ 1, ≤ 100) | no | `50` |

Minimal example (required fields only):

```http
POST /api/commands/device.commands_take
Content-Type: application/json

{
  "input": {}
}
```

### `device.dispatch_robots`

Sends the robot fleet the putaway, replenishment and move tasks that come out of a robot zone (setting devices.robot_fleet). Run by the worker.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `device.manage` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `limit` | integer (≥ 1, ≤ 500) | no | `100` |

Minimal example (required fields only):

```http
POST /api/commands/device.dispatch_robots
Content-Type: application/json

{
  "input": {}
}
```

### `device.event`

A device reports a contract event (scan, weight, RFID, divert, light, voice, robot…). Only the POST /api/devices/events route uses it.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `device.io` | no | no | no | core |

Takes no input.

Minimal example (required fields only):

```http
POST /api/commands/device.event
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "deviceCode": "CODIGO-1",
    "at": "2026-01-15T08:00:00Z",
    "type": "heartbeat"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `forbidden` (403): The event belongs to another device.

### `device.exception_resolve`

Closes a device exception (failed divert, expired order, robot error) with what was done.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `device.resolve` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `id` | text (format uuid) | yes |
| `resolution` | text (3 to 500 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/device.exception_resolve
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "resolution": "texto"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the exception.
- `conflict` (409): The exception was already closed.

### `device.expire_commands`

Marks as expired the commands no device confirmed in time and opens an exception for each one. Run by the worker every few seconds.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `device.manage` | no | no | no | core |

Takes no input.

Minimal example (required fields only):

```http
POST /api/commands/device.expire_commands
Content-Type: application/json

{
  "input": {}
}
```

### `device.register`

Registers an external device (scanner, printer, scale, RFID, conveyor, sorter, voice, lights, robots). Returns its token ONLY once.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `device.manage` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | yes |  |
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | yes |  |
| `name` | text (1 to 120 characters) | yes |  |
| `kind` | one of: `scanner`, `printer`, `scale`, `rfid_reader`, `conveyor`, `sorter`, `voice`, `light_module`, `robot_fleet`, `other` | yes |  |
| `protocol` | one of: `keyboard_wedge`, `webhid`, `webserial`, `web_bluetooth`, `serial`, `tcp`, `mqtt`, `opcua`, `modbus_tcp`, `http`, `vda5050` | yes |  |
| `config` | object | no | `{}` |
| `assignedUsername` | text (up to 80 characters) | no |  |
| `stationLocationCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | no |  |
| `gatewayCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/device.register
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "kind": "scanner",
    "protocol": "keyboard_wedge"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): There's already a device with code ….

### `device.rotate_token`

Gives the device a new token (shown only once). The previous one stops working instantly or after the grace minutes you set.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `device.manage` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | yes |  |
| `graceMinutes` | integer (≥ 0, ≤ 1440) | no | `0` |

Minimal example (required fields only):

```http
POST /api/commands/device.rotate_token
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `device.say`

Sends a spoken message to the operator through the voice system (for example, the reason for an error). Only the event route uses it.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `device.io` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `operator` | text (up to 64 characters) | yes |
| `text` | text (1 to 500 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/device.say
Content-Type: application/json

{
  "input": {
    "operator": "texto",
    "text": "texto"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Only a voice device speaks.

### `device.test`

Sends a test command to the device. The result arrives when the device confirms it (see the view.device_command query or the /api/device-tools/test route).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `device.manage` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | yes |

Minimal example (required fields only):

```http
POST /api/commands/device.test
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Device … is disabled.

### `device.update`

Changes a device's name, configuration, assigned operator, station, gateway or status (active / disabled).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `device.manage` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | yes |
| `name` | text (1 to 120 characters) | no |
| `config` | object | no |
| `status` | one of: `active`, `disabled` | no |
| `assignedUsername` | text (up to 80 characters) or empty (null) | no |
| `stationLocationCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) or empty (null) | no |
| `gatewayCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) or empty (null) | no |

Minimal example (required fields only):

```http
POST /api/commands/device.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): A device can't be its own gateway.

### `lpn.epc_set`

Writes the EPC (RFID tag) of an LPN, to recognize full pallets and boxes in an RFID read. Blank EPC = remove it.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `lpn.epc_set` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | yes |
| `lpnCode` | text (1 to 64 characters) | yes |
| `epc` | text (up to 80 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/lpn.epc_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "epc": "texto"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): The EPC must be hexadecimal (8 to 64 characters).
- `not_found` (404): Couldn't find LPN "…".

## Queries (read only)

### `me.device_input`

What your devices (ring scanner, scale, RFID reader) sent to your scanner in the last few minutes, after the last id you've already seen.

Read only. Permission: `me.device_input`.

| Field | Type | Required | Default |
|---|---|---|---|
| `afterId` | integer (≥ 0) | no | `0` |
| `limit` | integer (≥ 1, ≤ 200) | no | `50` |

Minimal example (required fields only):

```http
POST /api/queries/me.device_input
Content-Type: application/json

{
  "input": {}
}
```

### `view.device_activity`

Device log: every event received and every order (queued, sent, confirmed, expired), with its result. Most recent first.

Read only. Permission: `device.view`.

| Field | Type | Required | Default |
|---|---|---|---|
| `code` | text | no |  |
| `warehouseCode` | text | no |  |
| `beforeId` | integer (> 0) | no |  |
| `limit` | integer (≥ 1, ≤ 1000) | no | `200` |

Minimal example (required fields only):

```http
POST /api/queries/view.device_activity
Content-Type: application/json

{
  "input": {}
}
```

### `view.device_command`

Status of an order to a device (queued, sent, confirmed, failed, expired) and its reason.

Read only. Permission: `device.view`.

| Field | Type | Required |
|---|---|---|
| `id` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.device_command
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the command.

### `view.device_exceptions`

Device exceptions to handle: failed diverts on the sorter, unconfirmed orders, robots with errors.

Read only. Permission: `device.view`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text | yes |  |
| `status` | one of: `open`, `resolved`, `all` | no | `"open"` |
| `limit` | integer (≤ 1000) | no | `200` |

Minimal example (required fields only):

```http
POST /api/queries/view.device_exceptions
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.devices`

Registered devices with their status, last signal, last weight, pending orders and open exceptions. Never shows tokens.

Read only. Permission: `device.view`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text | no |  |
| `includeArchived` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/queries/view.devices
Content-Type: application/json

{
  "input": {}
}
```

### `view.station_weight`

A scale's latest weight (for example, the one at the packing table or for receiving by weight), in kg, and whether it was stable.

Read only. Permission: `view.station_weight`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text | yes |  |
| `deviceCode` | text | yes |  |
| `maxAgeSeconds` | integer (≥ 1, ≤ 3600) | no | `30` |

Minimal example (required fields only):

```http
POST /api/queries/view.station_weight
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "deviceCode": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find scale "…".
