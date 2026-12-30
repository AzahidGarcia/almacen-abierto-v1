# Inbound quality

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/inbound-quality.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 2 · Queries: 1

## Commands

### `receipt.inspection_decide`

Quality decision on held goods: approved, rejected or partial. Rejected goods go to damaged or to return to supplier.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `receipt.inspection_decide` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `inspectionId` | text (format uuid) | no |
| `inspectionNumber` | text (up to 32 characters) | no |
| `result` | one of: `approved`, `rejected`, `partial` | yes |
| `acceptedQty` | number (≥ 0) | no |
| `rejectedQty` | number (≥ 0) | no |
| `disposition` | one of: `damaged`, `return_to_vendor` | no |
| `note` | text (up to 500 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/receipt.inspection_decide
Content-Type: application/json

{
  "input": {
    "result": "approved"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Inspection … already has a decision (…).
- `invalid` (422): In a partial decision, approved + rejected must equal … and neither can be zero.
- `invalid` (422): Specify what's done with the rejected goods: damaged or return to supplier.
- `invalid` (422): Explain the reason for the rejection in the note.

### `receipt.return_to_vendor`

Takes out of the warehouse what quality rejected, to return it to the supplier.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `receipt.return_to_vendor` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `inspectionId` | text (format uuid) | no |
| `inspectionNumber` | text (up to 32 characters) | no |
| `note` | text (up to 500 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/receipt.return_to_vendor
Content-Type: application/json

{
  "input": {}
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Inspection … has nothing to return to the supplier.
- `conflict` (409): The rejected goods have already been returned.

## Queries (read only)

### `view.inspections`

Inbound quality inspections.

Read only. Permission: `view.inspections`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text | yes |  |
| `status` | one of: `pending`, `approved`, `rejected`, `partial`, `cancelled`, `all` | no | `"pending"` |

Minimal example (required fields only):

```http
POST /api/queries/view.inspections
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
