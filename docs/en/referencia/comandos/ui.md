# Screens and RF scanner

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/ui.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 0 · Queries: 3

## Queries (read only)

### `view.rf_scan`

What's known about the item just scanned on the RF scanner: whether it uses lot, expiration date, serial number, variable weight or temperature, and (with receiptId) how much of it is still to be received on the ASN. It's used to avoid asking for steps that don't apply.

Read only. Permission: `view.lookup`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text | yes |
| `code` | text (1 to 120 characters) | yes |
| `receiptId` | text (format uuid) | no |

Minimal example (required fields only):

```http
POST /api/queries/view.rf_scan
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `view.rf_speed`

RF scanner speed shortcuts in effect at your warehouse (which steps are skipped automatically).

Read only. Permission: `me.view`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.rf_speed
Content-Type: application/json

{
  "input": {}
}
```

### `view.theme`

Current visual theme and, if there is one, the theme package (variables and CSS) in "paquete".

Read only. Permission: `me.view`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.theme
Content-Type: application/json

{
  "input": {}
}
```
