# location-safety

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/location-safety.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 3 · Queries: 2

## Commands

### `rack.set_load_data`

Enters the data from a rack manufacturer's plate: load per beam pair (the same or one per level), bay load, frame load, plate brand and serial number. Rack locations without a maximum weight take their level's, split among its positions.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `rack.set_load_data` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `aisleCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `code` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `levelLoadKg` | number (> 0, ≤ 1000000) or empty (null) | no |
| `levelLoadsKg` | list of number (> 0, ≤ 1000000) (maximum 30) or empty (null) | no |
| `bayLoadKg` | number (> 0, ≤ 1000000) or empty (null) | no |
| `frameLoadKg` | number (> 0, ≤ 1000000) or empty (null) | no |
| `manufacturer` | text (up to 120 characters) or empty (null) | no |
| `plateReference` | text (up to 120 characters) or empty (null) | no |

Minimal example (required fields only):

```http
POST /api/commands/rack.set_load_data
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "aisleCode": "CODIGO-1",
    "code": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find rack …-….
- `invalid` (422): You gave the load for … levels and the rack has ….

### `safety_exception.grant`

A supervisor authorizes, with a reason, that a policy safety standard (heavy items up high by height or level, stacking height, missing data) doesn't stop moves into a location: for one item or any, for a few hours and a number of uses. Physical limits (rack load, the location's weight or volume, not fitting, equipment weight by height) have no exception.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `safety_exception.grant` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `locationCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `rule` | text (1 to 40 characters) | yes |  |
| `sku` | text (1 to 64 characters) | no |  |
| `ownerCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |  |
| `reason` | text (10 to 500 characters) | yes |  |
| `hours` | integer (≥ 1, ≤ 72) | no | `8` |
| `maxUses` | integer (≥ 1, ≤ 100) | no | `1` |

Minimal example (required fields only):

```http
POST /api/commands/safety_exception.grant
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "rule": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): "…" is a physical limit: it's never exceeded and has no exception. Use another location or, if a value is wrong, fix the master data.
- `invalid` (422): Standard "…" doesn't allow exceptions. The ones that do: ….

### `safety_exception.revoke`

Withdraws a safety exception before it expires or is used. It stays in the audit log with its reason.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `safety_exception.revoke` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `id` | text (format uuid) | yes |
| `reason` | text (5 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/safety_exception.revoke
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the exception.

## Queries (read only)

### `view.location_safety`

Checks, without moving anything, whether a quantity of an item can go into a location under all the rules (capacity, rack load and safety standards). It tells which physical unit goes in (piece, case or pallet and its dimensions), the location's height and level, the rule that rejects it (if any), whether it allows an exception and warnings about missing data.

Read only. Permission: `view.location_safety`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `locationCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |
| `sku` | text (1 to 64 characters) | yes |
| `ownerCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | no |
| `qty` | number (> 0) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.location_safety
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

### `view.safety_exceptions`

A warehouse's safety exceptions: who authorized them, why, how many times they were used and whether they're still in effect.

Read only. Permission: `view.safety_exceptions`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters, pattern `^[A-Za-z0-9._/-]+$`) | yes |  |
| `onlyLive` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/queries/view.safety_exceptions
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
