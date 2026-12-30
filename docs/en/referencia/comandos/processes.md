# processes

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/processes.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 4 · Queries: 2

## Commands

### `process.publish`

Publishes a version of a system process in a warehouse or across the whole organization: stages and triggers with a real effect are read from then on and its documentation is regenerated. If there are warnings, they must be accepted. It may require approval (setting flows.publish_requires_approval).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `process.publish` | may require it | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `processId` | text | yes |  |
| `version` | integer (≥ 1) or exactly "ultima" | yes |  |
| `warehouseCode` | text (1 to 64 characters) | no |  |
| `aceptoAvisos` | yes/no | no | `false` |
| `nota` | text (up to 500 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/process.publish
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "version": 1
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find version … of process ….
- `conflict` (409): Version … is already published.

### `process.rollback`

Rolls back a system process: publishes an earlier version again (as a new version) or, with no version, withdraws the published one and the process goes back to built-in (or the organization's). It may require approval.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `process.publish` | may require it | no | no | core |

| Field | Type | Required |
|---|---|---|
| `processId` | text | yes |
| `warehouseCode` | text (1 to 64 characters) | no |
| `toVersion` | integer (≥ 1) | no |
| `motivo` | text (5 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/process.rollback
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "motivo": "texto"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find version … of process ….

### `process.save_draft`

Saves a system process as a draft (new version). It isn't saved if it has errors; warnings are noted for review when publishing. A draft doesn't change anything in operations.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `process.edit` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `processId` | text | yes |
| `definicion` | any | yes |
| `warehouseCode` | text (1 to 64 characters) | no |
| `baseVersion` | integer (≥ 0) | no |
| `nota` | text (up to 500 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/process.save_draft
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "definicion": null
  }
}
```

### `process.validate`

Reviews a system process (receiving, putaway, counting, picking and shipping…) before saving it: required stages, order, commands and roles, conditions, approvals, triggers, events with no consumer and conflicts with settings and custom rules. Returns problems, diagram and what has a real effect. Saves nothing.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `process.validate` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `processId` | text | yes |
| `definicion` | any | yes |
| `warehouseCode` | text (1 to 64 characters) | no |
| `baseVersion` | integer (≥ 0) | no |

Minimal example (required fields only):

```http
POST /api/commands/process.validate
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "definicion": null
  }
}
```

## Queries (read only)

### `view.process_versions`

Version history of a system process at a level (organization or warehouse): status, who and when, note and warnings.

Read only. Permission: `view.processes`.

| Field | Type | Required |
|---|---|---|
| `processId` | text (2 to 60 characters) | yes |
| `warehouseCode` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.process_versions
Content-Type: application/json

{
  "input": {
    "processId": "texto"
  }
}
```

### `view.processes`

System processes for the designer: where each one comes from (built-in, organization or warehouse), its published version, whether there's a newer draft, its editable definition, the built-in catalog (what's required, the minimum order and what has a real effect) and the documentation with its diagram.

Read only. Permission: `view.processes`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.processes
Content-Type: application/json

{
  "input": {}
}
```
