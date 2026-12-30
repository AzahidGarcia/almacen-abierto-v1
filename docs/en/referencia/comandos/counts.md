# Counts

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/counts.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 11 · Queries: 7

## Commands

### `count.apply_variances`

Applies reviewed differences from a plan as count adjustments (all or the ones given). Requires approval by quantity or value; above level 2, someone with the approval.high_value permission approves.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `count.apply_variances` | may require it | yes (counts toward the burst freeze; its approval requires MFA) | no | core |

| Field | Type | Required |
|---|---|---|
| `planId` | text (format uuid) | yes |
| `note` | text (at least 3 characters) | yes |
| `resultIds` | list of text (format uuid) | no |

Minimal example (required fields only):

```http
POST /api/commands/count.apply_variances
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The plan is no longer open.
- `conflict` (409): Some differences are no longer pending review.

### `count.physical_start`

Starts a physical count of the whole warehouse or some zones: creates one task per location (including empty ones) and FREEZES those locations: no one can move inventory there until the count is closed.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `count.physical_start` | no | yes (counts toward the burst freeze; its approval requires MFA) | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `name` | text (3 to 120 characters) | yes |  |
| `zoneCodes` | list of text (1 to 64 characters) | no |  |
| `blind` | yes/no | no | `true` |
| `ignoreOpenTasks` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/count.physical_start
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "name": "Nombre de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): No locations to count.
- `conflict` (409): There's already an open physical count ("…") on some of those locations.
- `conflict` (409): There's open work in those locations (…): finish or cancel it before freezing, or confirm with ignoreOpenTasks.

### `count.plan_cancel`

Cancels a count plan: cancels its open tasks, discards unapplied differences and unfreezes. What was already applied stays.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `count.plan_cancel` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `planId` | text (format uuid) | yes |
| `reason` | text (5 to 500 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/count.plan_cancel
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The plan is no longer open.

### `count.plan_close`

Closes a count plan (and unfreezes if it was a physical count). Requires that no differences are left to decide; uncounted locations are canceled only if you confirm it, and they stay in the report.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `count.plan_close` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `planId` | text (format uuid) | yes |  |
| `note` | text (3 to 500 characters) | yes |  |
| `cancelUncounted` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/count.plan_close
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): … differences still need to be applied or rejected before closing.
- `conflict` (409): … locations still to count (for example …). Count them or confirm cancelUncounted.

### `count.plan_create`

Creates a cycle count plan (by locations, zone, items or ABC class) and one task per location to count.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `count.plan_create` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `name` | text (3 to 120 characters) | yes |  |
| `by` | one of: `locations`, `zone`, `items`, `abc` | yes |  |
| `locationCodes` | list of text (1 to 64 characters) | no |  |
| `zoneCode` | text (1 to 64 characters) | no |  |
| `skus` | list of text (1 to 64 characters) | no |  |
| `abcClass` | one of: `A`, `B`, `C` | no |  |
| `abcDays` | integer (≥ 7, ≤ 365) | no | `90` |
| `blind` | yes/no | no | `true` |
| `includeEmpty` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/count.plan_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "name": "Nombre de ejemplo",
    "by": "locations"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Specify the locations to count.
- `invalid` (422): Specify the zone.
- `invalid` (422): Specify the items to count.
- `invalid` (422): Specify the ABC class.
- `invalid` (422): No locations match the criteria.

### `count.program_generate`

Generates today's counts from the warehouse's active programs: the items whose count date has arrived according to their ABC class. If it was already generated that day, it doesn't duplicate.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `count.program_generate` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `date` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | no |

Minimal example (required fields only):

```http
POST /api/commands/count.program_generate
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): The warehouse has no active count programs: define one with count.program_set.

### `count.program_set`

Defines a warehouse's ABC cycle count program: how many days between counts for each class and the maximum number of locations per day.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `count.program_set` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `name` | text (3 to 80 characters) | yes |  |
| `aDays` | integer (≥ 1, ≤ 366) | no | `30` |
| `bDays` | integer (≥ 1, ≤ 366) | no | `90` |
| `cDays` | integer (≥ 1, ≤ 366) | no | `180` |
| `abcWindowDays` | integer (≥ 7, ≤ 365) | no | `90` |
| `maxLocationsPerDay` | integer (> 0) or empty (null) | no | `null` |
| `blind` | yes/no | no | `true` |
| `active` | yes/no | no | `true` |

Minimal example (required fields only):

```http
POST /api/commands/count.program_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "name": "Nombre de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Class A is counted more often than B, and B more than C (days A ≤ B ≤ C).

### `count.reject_variances`

Rejects differences (the system stays as is), for example because the goods were found somewhere else. Optionally requests another count of those locations.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `count.reject_variances` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `planId` | text (format uuid) | yes |  |
| `resultIds` | list of text (format uuid) (minimum 1) | yes |  |
| `note` | text (5 to 500 characters) | yes |  |
| `recount` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/count.reject_variances
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "resultIds": [
      "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
    ],
    "note": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The plan is no longer open.
- `conflict` (409): Some differences are no longer pending review.

### `count.scan_triggers`

Looks for events that call for a count in the last few hours: locations that were emptied when picking or ended at zero, picking locations below their minimum, and one-off counts of picking shortages. Meant to run every hour.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `count.scan_triggers` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `lookbackHours` | integer (≥ 1, ≤ 168) | no | `24` |

Minimal example (required fields only):

```http
POST /api/commands/count.scan_triggers
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `count.submit`

Records what was counted in a location. If the difference exceeds the tolerance (units or value), it requests a recount, done by another person. In a count with quantity shown, it returns what the system says.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `count.submit` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |
| `lines` | list of objects (maximum 500) | yes |
| `lines[].sku` | text (1 to 64 characters) | yes |
| `lines[].lotCode` | text (1 to 64 characters) | no |
| `lines[].qty` | number (≥ 0) | yes |

Minimal example (required fields only):

```http
POST /api/commands/count.submit
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): That task isn't a count.
- `forbidden` (403): You did the first count of this location: the recount is done by someone else.
- `conflict` (409): This task's plan is already closed.
- `invalid` (422): … is lot-controlled: count by lot.

### `count.trigger`

Requests a count of a location triggered by an event (empty when picking, zero balance, below minimum, picking discrepancy or on demand). If a count is already open there, it isn't duplicated.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `count.trigger` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `locationCode` | text (1 to 64 characters) | yes |  |
| `event` | one of: `empty_on_pick`, `zero_balance`, `pick_variance`, `below_min`, `manual` | no | `"manual"` |
| `note` | text (up to 500 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/count.trigger
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

## Queries (read only)

### `view.abc`

ABC classification of items by units picked.

Read only. Permission: `view.abc`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `days` | integer (≥ 7, ≤ 365) | no | `90` |

Minimal example (required fields only):

```http
POST /api/queries/view.abc
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_accuracy`

Inventory record accuracy (IRA): accurately counted lines over counted lines, accuracy in units and in value, by warehouse, zone or person who counted.

Read only. Permission: `view.count_accuracy`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `days` | integer (≥ 1, ≤ 366) | no | `30` |
| `groupBy` | one of: `warehouse`, `zone`, `counter` | no | `"zone"` |

Minimal example (required fields only):

```http
POST /api/queries/view.count_accuracy
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_calendar`

Count program calendar: each item's ABC class, last count, next date and whether it's due.

Read only. Permission: `view.count_calendar`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `programName` | text | no |
| `date` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | no |

Minimal example (required fields only):

```http
POST /api/queries/view.count_calendar
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_plans`

Count plans with their progress, differences and whether they freeze locations.

Read only. Permission: `view.count_plans`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `status` | one of: `open`, `closed`, `cancelled` | no |

Minimal example (required fields only):

```http
POST /api/queries/view.count_plans
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_results`

Results of a count plan.

Read only. Permission: `view.count_results`.

| Field | Type | Required |
|---|---|---|
| `planId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.count_results
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `view.count_review`

Count differences awaiting approval in the warehouse, with their value.

Read only. Permission: `view.count_review`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.count_review
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_task`

What to count in a count task. If the count isn't blind, also what the system says.

Read only. Permission: `count.submit`.

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.count_task
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the count task.
