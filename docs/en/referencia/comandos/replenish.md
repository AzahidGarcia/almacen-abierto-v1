# Replenishment

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/replenish.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 5 · Queries: 1

## Commands

### `replenish.confirm`

Confirms a replenishment (or move) task by scanning the destination.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `replenish.confirm` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |
| `toLocationCode` | text (1 to 64 characters) | yes |
| `qty` | number (> 0) | no |

Minimal example (required fields only):

```http
POST /api/commands/replenish.confirm
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "toLocationCode": "B-02-03-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): That task isn't a replenishment.
- `invalid` (422): That isn't the task's destination location.
- `conflict` (409): The task no longer has a pending quantity.

### `replenish.generate`

Checks pick locations below their minimum and creates replenishment tasks from storage. Empty ones go out as urgent. Warns about those with nowhere to replenish from.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `replenish.generate` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/replenish.generate
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `replenish.rule_set`

Defines the minimum, maximum and (optional) quantity per case of an item in a picking location.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `replenish.rule_set` | no | no | yes, step 45: Replenishment rules | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `locationCode` | text (1 to 64 characters) | yes |
| `sku` | text (1 to 64 characters) | yes |
| `minQty` | number (≥ 0) | yes |
| `maxQty` | number (> 0) | yes |
| `caseQty` | number (> 0) | no |

Minimal example (required fields only):

```http
POST /api/commands/replenish.rule_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "minQty": 1,
    "maxQty": 1
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): The maximum must be greater than the minimum.
- `invalid` (422): The case doesn't fit: the quantity per case is more than the location's maximum.

### `replenish.short`

Reports that the replenishment source doesn't have what was expected: moves what is there, closes the task, requests a count of the source and looks for another source for what's missing.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `replenish.short` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |
| `foundQty` | number (≥ 0) | yes |
| `reason` | text (3 to 500 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/replenish.short
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "foundQty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): That task isn't a replenishment.
- `invalid` (422): The task only asks for …: if there's more, confirm normally.

### `replenish.urgent`

Urgent replenishment of a pick location (for example, it went empty during picking): fills to the maximum even if it hasn't dropped below the minimum, and the task goes out with high priority.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `replenish.urgent` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `locationCode` | text (1 to 64 characters) | yes |
| `sku` | text (1 to 64 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/replenish.urgent
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

## Queries (read only)

### `view.replenish_rules`

Replenishment rules with current balance, what's pending in tasks and whether it's below the minimum.

Read only. Permission: `view.replenish_rules`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.replenish_rules
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
