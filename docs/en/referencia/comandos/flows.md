# flows

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/flows.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 5 · Queries: 5

## Commands

### `flow.publish`

Publishes a version of an RF scanner flow: from then on the scanner uses it in that warehouse (or across the whole organization) and its documentation is regenerated. If there are warnings, they must be accepted. It may require approval (setting flows.publish_requires_approval).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `flow.publish` | may require it | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `flowId` | text (2 to 60 characters) | yes |  |
| `version` | integer (≥ 1) or exactly "ultima" | yes |  |
| `warehouseCode` | text (1 to 64 characters) | no |  |
| `aceptoAvisos` | yes/no | no | `false` |
| `nota` | text (up to 500 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/flow.publish
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "version": 1
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find version … of flow ….
- `conflict` (409): Version … is already published.

### `flow.rehearse`

Dry run of a flow: walks through it with test data like the scanner would and tests the destination command without saving anything (dryRun). Tells you which screens would show and what the server would answer.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `flow.validate` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `flowId` | text (2 to 60 characters) | yes |  |
| `definicion` | any | yes |  |
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `valores` | object | no | `{}` |
| `taskId` | text (format uuid) | no |  |
| `setupId` | text (format uuid) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/flow.rehearse
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "definicion": null,
    "warehouseCode": "CEDIS"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the test task.

### `flow.rollback`

Rolls back an RF scanner flow: publishes an earlier version again (as a new version) or, with no version, withdraws the published one and the scanner goes back to the built-in flow (or the organization's). It may require approval.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `flow.publish` | may require it | no | no | core |

| Field | Type | Required |
|---|---|---|
| `flowId` | text (2 to 60 characters) | yes |
| `warehouseCode` | text (1 to 64 characters) | no |
| `toVersion` | integer (≥ 1) | no |
| `motivo` | text (5 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/flow.rollback
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "motivo": "texto"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find version … of flow ….

### `flow.save_draft`

Saves a scanner flow as a draft (new version). It isn't saved if it has errors; warnings are noted for review when publishing.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `flow.edit` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `flowId` | text (2 to 60 characters) | yes |
| `definicion` | any | yes |
| `warehouseCode` | text (1 to 64 characters) | no |
| `baseVersion` | integer (≥ 0) | no |
| `nota` | text (up to 500 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/flow.save_draft
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "definicion": null
  }
}
```

### `flow.validate`

Reviews an RF scanner flow before saving it: command fields, unreachable steps, types, physical scans, step count, rules and conflicts. Returns the problems and the diagram. Saves nothing.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `flow.validate` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `flowId` | text (2 to 60 characters) | yes |
| `definicion` | any | yes |
| `warehouseCode` | text (1 to 64 characters) | no |
| `baseVersion` | integer (≥ 0) | no |

Minimal example (required fields only):

```http
POST /api/commands/flow.validate
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "definicion": null
  }
}
```

## Queries (read only)

### `view.flow_catalog`

What the Flow designer can use: commands that can be called from the scanner with their fields, built-in flows to start from and custom rules with their hook point.

Read only. Permission: `view.flows`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.flow_catalog
Content-Type: application/json

{
  "input": {}
}
```

### `view.flow_doc`

Documentation of the flow running on the scanner today (organization or warehouse): screens, notes and a Mermaid diagram generated with the same engine.

Read only. Permission: `view.flows`.

| Field | Type | Required |
|---|---|---|
| `flowId` | text (2 to 60 characters) | yes |
| `warehouseCode` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.flow_doc
Content-Type: application/json

{
  "input": {
    "flowId": "texto"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find flow ….

### `view.flow_versions`

Version history of a scanner flow at a level (organization or warehouse): status, who and when, note and warnings.

Read only. Permission: `view.flows`.

| Field | Type | Required |
|---|---|---|
| `flowId` | text (2 to 60 characters) | yes |
| `warehouseCode` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.flow_versions
Content-Type: application/json

{
  "input": {
    "flowId": "texto"
  }
}
```

### `view.flows`

Scanner flows for the Designer: where each one comes from (built-in, organization or warehouse), its published version, whether there's a newer draft and its editable definition.

Read only. Permission: `view.flows`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.flows
Content-Type: application/json

{
  "input": {}
}
```

### `view.rf_flows`

RF screens available to you: the published design for your warehouse or the organization and, if there isn't one, the built-in one with its Customize variant.

Read only. Permission: `me.view`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.rf_flows
Content-Type: application/json

{
  "input": {}
}
```
