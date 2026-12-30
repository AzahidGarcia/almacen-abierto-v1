# Labor

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/labor.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 6 · Queries: 4

## Commands

### `labor.indirect_log`

The supervisor records a person's indirect time with a start and end (for example, a shift meeting no one clocked). It can't overlap another record for the same person.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `labor.indirect_log` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `username` | text (at least 1 characters) | yes |
| `reason` | text (1 to 40 characters) | yes |
| `startedAt` | text (format date-time) | yes |
| `endedAt` | text (format date-time) | yes |
| `note` | text (up to 300 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/labor.indirect_log
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "username": "operador1",
    "reason": "Nota de ejemplo",
    "startedAt": "2026-01-15T08:00:00Z",
    "endedAt": "2026-01-15T08:00:00Z"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): The end must be after the start.
- `invalid` (422): Time can't be logged in the future.
- `not_found` (404): Couldn't find user "…".
- `conflict` (409): It overlaps with another indirect time entry of … (…).

### `labor.indirect_start`

You start indirect time (meeting, cleaning, waiting...) with its reason. It stays open until you finish it.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `labor.indirect_start` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `reason` | text (1 to 40 characters) | yes |
| `note` | text (up to 300 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/labor.indirect_start
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Indirect time is recorded by a person.
- `conflict` (409): You already have open indirect time (… since …): end it first.

### `labor.indirect_stop`

You end your open indirect time.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `labor.indirect_stop` | no | no | no | core |

Takes no input.

Minimal example (required fields only):

```http
POST /api/commands/labor.indirect_stop
Content-Type: application/json

{
  "input": {}
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): You don't have any open indirect time.

### `labor.indirect_void`

Voids an indirect time record entered by mistake (it isn't deleted: it's voided with a reason).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `labor.indirect_void` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `id` | text (format uuid) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/labor.indirect_void
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the indirect time entry.
- `conflict` (409): That record is already voided.

### `labor.standard_archive`

Removes the current standard for a task type (its tasks are left as "no standard").

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `labor.standard_archive` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `taskKind` | text (pattern `^[a-z_]{2,40}$`) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/labor.standard_archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "taskKind": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find a current standard for "…".
- `invalid` (422): Reason "…" doesn't exist. Use one of: ….

### `labor.standard_set`

Sets the standard for a task type in a warehouse: fixed seconds per task, per unit and per location visited. The previous one is kept for history.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `labor.standard_set` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `taskKind` | text (pattern `^[a-z_]{2,40}$`) | yes |  |
| `fixedSeconds` | number (≥ 0, ≤ 36000) | yes |  |
| `perUnitSeconds` | number (≥ 0, ≤ 3600) | no | `0` |
| `perLocationSeconds` | number (≥ 0, ≤ 3600) | no | `0` |
| `note` | text (up to 300 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/labor.standard_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "taskKind": "texto",
    "fixedSeconds": 1
  }
}
```

## Queries (read only)

### `view.labor_indirect`

Indirect time entries for a period, with reason and minutes.

Read only. Permission: `view.labor_indirect`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `from` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | yes |  |
| `to` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | yes |  |
| `includeVoided` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/queries/view.labor_indirect
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

### `view.labor_performance`

Performance per person and shift: standard time earned versus actual time worked (%), indirect time by reason and unrecorded time.

Read only. Permission: `report.labor`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `from` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | yes |
| `to` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | yes |
| `username` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.labor_performance
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

### `view.labor_standards`

Current labor standards (or the previous ones too) for a warehouse.

Read only. Permission: `view.labor_standards`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `includeHistory` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/queries/view.labor_standards
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.my_labor`

Your own performance by shift (each person sees only their own).

Read only. Permission: `me.labor`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `from` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | yes |
| `to` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.my_labor
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): This query is for people, not for API keys.
- `invalid` (422): The end date must be the same as or later than the start date.
