# Analysis and metrics

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/analytics.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 0 · Queries: 5

## Queries (read only)

### `view.anomalies`

Flags unusual adjustments by person and location (more than 3 deviations from the average).

Read only. Permission: `report.anomalies`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `days` | integer (≥ 1, ≤ 730) | no | `30` |
| `threshold` | number (≥ 1.5, ≤ 6) | no | `3` |

Minimal example (required fields only):

```http
POST /api/queries/view.anomalies
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.forecast`

Daily demand forecast per item (exponential smoothing) and suggested reorder point.

Read only. Permission: `report.forecast`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `sku` | text | no |  |
| `historyDays` | integer (≥ 14, ≤ 730) | no | `90` |
| `horizonDays` | integer (≥ 1, ≤ 90) | no | `14` |
| `leadTimeDays` | integer (≥ 1, ≤ 120) | no | `7` |

Minimal example (required fields only):

```http
POST /api/queries/view.forecast
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.kpis`

Warehouse metrics: fulfillment, on time, inventory accuracy, dock-to-stock time and shrinkage.

Read only. Permission: `report.kpis`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `days` | integer (≥ 1, ≤ 730) | no | `30` |

Minimal example (required fields only):

```http
POST /api/queries/view.kpis
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.productivity`

Productivity per person: tasks, units and average minutes per task.

Read only. Permission: `report.productivity`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `days` | integer (≥ 1, ≤ 730) | no | `30` |

Minimal example (required fields only):

```http
POST /api/queries/view.productivity
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.slotting`

Suggests which items to move closer: what's picked most should be in the nearest locations.

Read only. Permission: `report.slotting`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `days` | integer (≥ 1, ≤ 730) | no | `30` |
| `maxMoves` | integer (≥ 1, ≤ 200) | no | `20` |

Minimal example (required fields only):

```http
POST /api/queries/view.slotting
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
