# Saved reports

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/reports.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 2 · Queries: 3

## Commands

### `report.archive`

Archives a saved report (it stops showing; it isn't deleted).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `report.archive` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `id` | text (format uuid) | yes |
| `reason` | text (3 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/report.archive
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the report.
- `forbidden` (403): Only the person who created the report or an administrator can archive it.

### `report.save`

Saves (or updates) a report builder report with a name and shares it with roles. It's validated against the allowed list before saving.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `report.save` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `id` | text (format uuid) | no |  |
| `name` | text (1 to 80 characters) | yes |  |
| `description` | text (up to 300 characters) | no |  |
| `definition` | object | yes |  |
| `definition.source` | text (up to 40 characters) | yes |  |
| `definition.columns` | list of text (up to 80 characters) (maximum 40) | no | `[]` |
| `definition.filters` | list of objects (maximum 20) | no | `[]` |
| `definition.filters[].column` | text (up to 80 characters) | yes |  |
| `definition.filters[].op` | one of: `eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `contains`, `starts`, `in`, `between`, `empty`, `not_empty` | yes |  |
| `definition.filters[].value` | text or number or yes/no or list of text or number (maximum 200) | no |  |
| `definition.filters[].value2` | text or number | no |  |
| `definition.groupBy` | list of text (up to 80 characters) (maximum 10) | no | `[]` |
| `definition.aggregates` | list of objects (maximum 10) | no | `[]` |
| `definition.aggregates[].column` | text (up to 80 characters) | yes |  |
| `definition.aggregates[].fn` | one of: `count`, `sum`, `avg`, `min`, `max` | yes |  |
| `definition.sort` | list of objects (maximum 5) | no | `[]` |
| `definition.sort[].column` | text (up to 80 characters) | yes |  |
| `definition.sort[].dir` | one of: `asc`, `desc` | no | `"asc"` |
| `definition.limit` | integer (≥ 1, ≤ 200000) | no |  |
| `sharedRoles` | list of text (maximum 30) | no | `[]` |

Minimal example (required fields only):

```http
POST /api/commands/report.save
Content-Type: application/json

{
  "input": {
    "name": "Nombre de ejemplo",
    "definition": {
      "source": "texto"
    }
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find roles ….
- `not_found` (404): Couldn't find the report.
- `forbidden` (403): Only the person who created the report can change it. Save it under another name to have your own version.

## Queries (read only)

### `report.run`

Runs a report builder report (saved or on the fly) and returns its rows. Read only, with row and time limits.

Read only. Permission: `report.run`.

| Field | Type | Required | Default |
|---|---|---|---|
| `reportId` | text (format uuid) | no |  |
| `definition` | object | no |  |
| `definition.source` | text (up to 40 characters) | yes |  |
| `definition.columns` | list of text (up to 80 characters) (maximum 40) | no | `[]` |
| `definition.filters` | list of objects (maximum 20) | no | `[]` |
| `definition.filters[].column` | text (up to 80 characters) | yes |  |
| `definition.filters[].op` | one of: `eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `contains`, `starts`, `in`, `between`, `empty`, `not_empty` | yes |  |
| `definition.filters[].value` | text or number or yes/no or list of text or number (maximum 200) | no |  |
| `definition.filters[].value2` | text or number | no |  |
| `definition.groupBy` | list of text (up to 80 characters) (maximum 10) | no | `[]` |
| `definition.aggregates` | list of objects (maximum 10) | no | `[]` |
| `definition.aggregates[].column` | text (up to 80 characters) | yes |  |
| `definition.aggregates[].fn` | one of: `count`, `sum`, `avg`, `min`, `max` | yes |  |
| `definition.sort` | list of objects (maximum 5) | no | `[]` |
| `definition.sort[].column` | text (up to 80 characters) | yes |  |
| `definition.sort[].dir` | one of: `asc`, `desc` | no | `"asc"` |
| `definition.limit` | integer (≥ 1, ≤ 200000) | no |  |
| `limit` | integer (≥ 1, ≤ 200000) | no |  |

Minimal example (required fields only):

```http
POST /api/queries/report.run
Content-Type: application/json

{
  "input": {}
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `forbidden` (403): To build a new report you need the "report.save" permission. You can run the ones shared with you.
- `invalid` (422): Specify reportId or definition.

### `view.report_sources`

Report builder sources with their columns (including custom fields), filter operators and totals.

Read only. Permission: `report.run`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.report_sources
Content-Type: application/json

{
  "input": {}
}
```

### `view.reports`

Saved reports you can use: yours and those shared with your roles.

Read only. Permission: `report.run`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.reports
Content-Type: application/json

{
  "input": {}
}
```
