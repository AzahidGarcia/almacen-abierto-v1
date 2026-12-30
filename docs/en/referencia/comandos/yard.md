# Dock doors and appointments

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/yard.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 3 · Queries: 2

## Commands

### `crossdock.direct`

Sends received goods straight to staging for an order: they're allocated and picked, ready to pack or ship.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `crossdock.direct` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |
| `orderId` | text (format uuid) | yes |
| `stagingLocationCode` | text (1 to 64 characters) | yes |
| `qty` | number (> 0) | no |

Minimal example (required fields only):

```http
POST /api/commands/crossdock.direct
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "stagingLocationCode": "A-01-01-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): That task isn't a pending putaway.
- `conflict` (409): Those goods go to quarantine or hold: they can't be sent directly.
- `invalid` (422): … isn't a staging or shipping location.
- `conflict` (409): That order no longer needs this item.
- `invalid` (422): There's no quantity left to send.
- `conflict` (409): Couldn't find what was moved in staging.

### `dock.schedule`

Schedules a dock appointment. Rejects time conflicts at the same dock door.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `dock.schedule` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `dockLocationCode` | text (1 to 64 characters) | yes |  |
| `kind` | one of: `inbound`, `outbound` | yes |  |
| `startsAt` | text (format date-time) | yes |  |
| `minutes` | integer (≥ 10, ≤ 1440) | no | `60` |
| `carrierCode` | text (1 to 64 characters) | no |  |
| `reference` | text (up to 100 characters) | no |  |
| `note` | text (up to 500 characters) | no |  |
| `expectedEquipment` | text (1 to 40 characters) | no |  |
| `expectedSeal` | text (1 to 40 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/dock.schedule
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "dockLocationCode": "A-01-01-1",
    "kind": "inbound",
    "startsAt": "2026-01-15T08:00:00Z"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): … isn't a dock door.
- `conflict` (409): Dock door … already has an appointment at that time (…, …).
- `not_found` (404): Couldn't find carrier "…".

### `dock.update`

Marks an appointment as arrived, completed, canceled or no-show.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `dock.update` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `appointmentId` | text (format uuid) | yes |
| `status` | one of: `arrived`, `done`, `cancelled`, `no_show` | yes |
| `note` | text (up to 500 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/dock.update
Content-Type: application/json

{
  "input": {
    "appointmentId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "status": "arrived"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the appointment.
- `conflict` (409): The appointment is already ….

## Queries (read only)

### `view.crossdock_opportunities`

Just-received goods (pending putaway) that already have an order waiting.

Read only. Permission: `crossdock.direct`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.crossdock_opportunities
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.dock_schedule`

Dock door schedule for one day.

Read only. Permission: `view.dock_schedule`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `date` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.dock_schedule
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "date": "texto"
  }
}
```
