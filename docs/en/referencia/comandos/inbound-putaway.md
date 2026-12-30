# Putaway

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/inbound-putaway.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 5 · Queries: 1

## Commands

### `putaway.confirm`

Confirms the putaway by scanning the destination location. If it isn't the suggested one, it asks for a reason and validates that it works.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `putaway.confirm` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |
| `toLocationCode` | text (1 to 64 characters) | yes |
| `qty` | number (> 0) | no |
| `overrideReason` | text (at least 3 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/putaway.confirm
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "toLocationCode": "B-02-03-1"
  }
}
```

### `putaway.confirm_lpn`

Puts away a full pallet (LPN) with one scan: all its putaway tasks to the same location.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `putaway.confirm` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `lpnCode` | text (1 to 64 characters) | yes |
| `toLocationCode` | text (1 to 64 characters) | yes |
| `overrideReason` | text (at least 3 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/putaway.confirm_lpn
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "toLocationCode": "B-02-03-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find pallet ….
- `conflict` (409): Pallet … has no pending putaway.

### `putaway.pause`

Leaves a putaway task unfinished (end of shift, broken equipment): it's freed so someone else can finish what's left.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `putaway.confirm` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/putaway.pause
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): That task isn't a putaway.

### `putaway.report_full`

The operator reports that the suggested location is full, occupied or damaged: another one is suggested and it's recorded.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `putaway.confirm` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |
| `reason` | one of: `full`, `occupied`, `blocked`, `damaged`, `other` | yes |
| `note` | text (up to 300 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/putaway.report_full
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "full"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): That task isn't a putaway.

### `receipt.release_putaway`

The supervisor reviews the putaway preview, changes destinations if they want and releases it to be worked.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `receipt.release_putaway` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `receiptId` | text (format uuid) | yes |  |
| `changes` | list of objects (maximum 500) | no | `[]` |
| `changes[].taskId` | text (format uuid) | yes |  |
| `changes[].toLocationCode` | text (1 to 64 characters) | yes |  |

Minimal example (required fields only):

```http
POST /api/commands/receipt.release_putaway
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the receipt.
- `not_found` (404): Couldn't find that putaway task in the receipt.
- `invalid` (422): … is of type …; for these goods, these work: ….

## Queries (read only)

### `view.putaway_preview`

Putaway preview: where each thing in a receipt (or in a document before receiving it) would go, and why.

Read only. Permission: `view.putaway_preview`.

| Field | Type | Required |
|---|---|---|
| `receiptId` | text (format uuid) | no |
| `asnId` | text (format uuid) | no |

Minimal example (required fields only):

```http
POST /api/queries/view.putaway_preview
Content-Type: application/json

{
  "input": {}
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Specify the receipt or the document.
