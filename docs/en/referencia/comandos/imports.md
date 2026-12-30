# Bulk load (Excel and CSV)

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/imports.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 5 · Queries: 5

## Commands

### `import.apply`

Applies an already validated batch. The inventory load is approved by someone else.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `import.apply` | may require it | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `batchId` | text (format uuid) | yes |  |
| `skipInvalid` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/import.apply
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The batch is …; it must be validated first.
- `conflict` (409): There are … rows with errors. Fix them or choose to skip them.

### `import.column_map_save`

Saves a column mapping (template column → file column) to reuse it. Each change is a new version.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `import.create` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `name` | text (1 to 80 characters) | yes |  |
| `command` | text (1 to 64 characters) | yes |  |
| `mapping` | object | yes |  |
| `suggestedByAi` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/import.column_map_save
Content-Type: application/json

{
  "input": {
    "name": "Nombre de ejemplo",
    "command": "texto",
    "mapping": {}
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): "…" can't be loaded from a file.
- `invalid` (422): These columns don't exist in the … template: ….

### `import.create`

Creates a migration batch with rows already converted and sends it for dry-run validation.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `import.create` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `command` | text (1 to 64 characters) | yes |
| `inputs` | list of objects (minimum 1, maximum 100000) | yes |
| `fileName` | text (up to 200 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/import.create
Content-Type: application/json

{
  "input": {
    "command": "texto",
    "inputs": [
      {}
    ]
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): "…" can't be loaded from a file.
- `forbidden` (403): You don't have permission for "…".

### `import.revert`

Rolls back an applied batch without deleting anything: returns inventory, archives items or locations and cancels orders.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `import.revert` | may require it | yes (counts toward the burst freeze; its approval requires MFA) | no | core |

| Field | Type | Required |
|---|---|---|
| `batchId` | text (format uuid) | yes |
| `reason` | text (at least 5 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/import.revert
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The batch is …; only applied batches are reverted.
- `invalid` (422): Batches of "…" aren't reverted automatically; correct them with the normal commands.

### `inventory.load`

Loads initial inventory from a migration (only inside an import batch).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.load` | no | no | yes, step 50: Initial inventory | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `locationCode` | text (1 to 64 characters) | yes |  |
| `sku` | text (1 to 64 characters) | yes |  |
| `qty` | number (> 0) | yes |  |
| `lotCode` | text (1 to 64 characters) | no |  |
| `expiryDate` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | no |  |
| `serial` | text (1 to 64 characters) | no |  |
| `status` | one of: `available`, `quarantine`, `damaged`, `hold` | no | `"available"` |
| `ownerCode` | text (1 to 64 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/inventory.load
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `forbidden` (403): Inventory loads are only done with a migration batch, so it can be reviewed and reverted.
- `not_found` (404): Couldn't find the lot.

## Queries (read only)

### `view.import_batches`

Migration batches with their counts.

Read only. Permission: `import.create`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.import_batches
Content-Type: application/json

{
  "input": {}
}
```

### `view.import_column_maps`

Saved column mappings (the latest version of each).

Read only. Permission: `import.create`.

| Field | Type | Required |
|---|---|---|
| `command` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.import_column_maps
Content-Type: application/json

{
  "input": {}
}
```

### `view.import_plan`

Recommended load order and the columns of each template.

Read only. Permission: `import.create`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.import_plan
Content-Type: application/json

{
  "input": {}
}
```

### `view.import_reconciliation`

Reconciliation of an inventory load: what the file said against what ended up in the system, by item and location.

Read only. Permission: `import.create`.

| Field | Type | Required |
|---|---|---|
| `batchId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.import_reconciliation
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the lot.
- `invalid` (422): Reconciliation is for initial inventory batches.

### `view.import_rows`

A batch's rows, with their error if any.

Read only. Permission: `import.create`.

| Field | Type | Required | Default |
|---|---|---|---|
| `batchId` | text (format uuid) | yes |  |
| `status` | text | no |  |
| `limit` | integer (≤ 20000) | no | `1000` |

Minimal example (required fields only):

```http
POST /api/queries/view.import_rows
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```
