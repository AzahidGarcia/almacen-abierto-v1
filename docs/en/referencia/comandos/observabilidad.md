# observabilidad

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/observabilidad.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 1 · Queries: 2

## Commands

### `error.resolve`

Marks an error group as resolved, with a note. If the error happens again, the group reopens on its own.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `support.resolve` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `fingerprint` | text (pattern `^[0-9a-f]{8,64}$`) | yes |
| `note` | text (up to 500 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/error.resolve
Content-Type: application/json

{
  "input": {
    "fingerprint": "texto"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find that error group.
- `invalid` (422): That group was already resolved.

## Queries (read only)

### `view.errors`

Recent errors grouped by fingerprint (same error, same place): how many times, first and last time, sample trace code, command or screen, user and message.

Read only. Permission: `support.view`.

| Field | Type | Required | Default |
|---|---|---|---|
| `level` | one of: `error`, `aviso`, `todos` | no | `"error"` |
| `source` | one of: `servidor`, `worker`, `web`, `pistola`, `gateway` | no |  |
| `includeResolved` | yes/no | no | `false` |
| `search` | text (up to 100 characters) | no |  |
| `sinceHours` | integer (≥ 1, ≤ 2160) | no | `168` |
| `limit` | integer (≥ 1, ≤ 500) | no | `100` |

Minimal example (required fields only):

```http
POST /api/queries/view.errors
Content-Type: application/json

{
  "input": {}
}
```

### `view.trace`

Everything for a trace code: commands, failures, events, jobs and errors, and the measured steps with their time. Accepts the full code or its first 8 characters.

Read only. Permission: `support.view`.

| Field | Type | Required |
|---|---|---|
| `traceId` | text (pattern `^[0-9a-f]{8,32}$`) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.trace
Content-Type: application/json

{
  "input": {
    "traceId": "texto"
  }
}
```
