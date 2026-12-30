# 3PL billing

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/billing.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 2 · Queries: 1

## Commands

### `billing.rate_set`

Sets a rate for a 3PL customer from a given date. Previous rates don't change what's already been billed.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `billing.rate_set` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `ownerCode` | text (1 to 64 characters) | yes |  |
| `event` | one of: `receive_unit`, `putaway_unit`, `pick_unit`, `ship_order`, `pack_container`, `storage_unit_day`, `return_unit`, `receive_pallet`, `receive_case`, `pick_line`, `vas_task`, `vas_unit`, `kit_unit`, `rma_received`, `rtv_order`, `disposal_unit` | yes |  |
| `rate` | number (≥ 0) | yes |  |
| `currency` | text (pattern `^[A-Z]{3}$`) | no | `"MXN"` |
| `validFrom` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/billing.rate_set
Content-Type: application/json

{
  "input": {
    "ownerCode": "PROPIO",
    "event": "receive_unit",
    "rate": 1
  }
}
```

### `billing.run`

Calculates the charges for a period for a customer. It can run several times: what's already billed isn't repeated.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `billing.run` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `ownerCode` | text (1 to 64 characters) | yes |
| `warehouseCode` | text (1 to 64 characters) | yes |
| `from` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | yes |
| `to` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | yes |

Minimal example (required fields only):

```http
POST /api/commands/billing.run
Content-Type: application/json

{
  "input": {
    "ownerCode": "PROPIO",
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): The start date comes before the end date.

## Queries (read only)

### `view.billing`

Summary of charges by customer and concept for a period (to invoice or review).

Read only. Permission: `billing.run`.

| Field | Type | Required |
|---|---|---|
| `ownerCode` | text (1 to 64 characters) | no |
| `from` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | yes |
| `to` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.billing
Content-Type: application/json

{
  "input": {
    "from": "texto",
    "to": "texto"
  }
}
```
