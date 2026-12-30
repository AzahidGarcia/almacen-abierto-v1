# Custom rules

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/rules.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 6 · Queries: 4

## Commands

### `rule.create`

Creates a custom rule (it starts as a draft). It has conditions and actions from a closed catalog; it's validated when saved.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `rule.create` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `code` | text (2 to 60 characters, pattern `^[A-Za-z0-9_.-]+$`) | yes |  |
| `name` | text (1 to 120 characters) | yes |  |
| `description` | text (up to 1000 characters) | no |  |
| `hook` | one of: `location.validate`, `putaway.suggest`, `allocation.order`, `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate`, `task.assign` | yes |  |
| `priority` | integer (≥ 1, ≤ 9999) | no | `100` |
| `onError` | one of: `ignore`, `block` | no | `"ignore"` |
| `scope` | object | no |  |
| `scope.kind` | one of: `org`, `warehouse`, `owner`, `zone` | yes |  |
| `scope.code` | text (1 to 64 characters) | no |  |
| `scope.warehouseCode` | text (1 to 64 characters) | no |  |
| `definition` | any | yes |  |

Minimal example (required fields only):

```http
POST /api/commands/rule.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "hook": "location.validate",
    "definition": null
  }
}
```

### `rule.create_from_template`

Creates a custom rule from a template (for example "no chemicals above food"). It starts as a draft so you can review and simulate it.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `rule.create` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `template` | text (1 to 60 characters) | yes |
| `code` | text (2 to 60 characters, pattern `^[A-Za-z0-9_.-]+$`) | yes |
| `name` | text (1 to 120 characters) | no |
| `params` | object | no |
| `scope` | object | no |
| `scope.kind` | one of: `org`, `warehouse`, `owner`, `zone` | yes |
| `scope.code` | text (1 to 64 characters) | no |
| `scope.warehouseCode` | text (1 to 64 characters) | no |
| `priority` | integer (≥ 1, ≤ 9999) | no |

Minimal example (required fields only):

```http
POST /api/commands/rule.create_from_template
Content-Type: application/json

{
  "input": {
    "template": "texto",
    "code": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find template "…".

### `rule.revert`

Returns a rule to an earlier version in one step. Nothing is deleted: it saves a new version identical to the chosen one.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `rule.revert` | may require it | no | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (2 to 60 characters, pattern `^[A-Za-z0-9_.-]+$`) | yes |
| `version` | integer (≥ 1) | yes |
| `note` | text (up to 300 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/rule.revert
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "version": 1
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find version … of rule ….

### `rule.set_status`

Changes a rule's status: in test (only reports what it would do), active, paused, archived or back to draft. Turning on a blocking rule may require someone else's approval.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `rule.set_status` | may require it | no | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (2 to 60 characters, pattern `^[A-Za-z0-9_.-]+$`) | yes |
| `status` | one of: `draft`, `testing`, `active`, `paused`, `archived` | yes |
| `note` | text (up to 300 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/rule.set_status
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "status": "draft"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): A … rule can't change to ….

### `rule.simulate`

Tests a rule without turning it on: against a hand-written case and/or against real data (latest movements, commands, receipts, open orders or open tasks). It tells who it would affect and what would change. It undoes everything at the end; nothing changes.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `rule.simulate` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `code` | text (2 to 60 characters, pattern `^[A-Za-z0-9_.-]+$`) | no |  |
| `version` | integer (≥ 1) | no |  |
| `hook` | one of: `location.validate`, `putaway.suggest`, `allocation.order`, `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate`, `task.assign` | no |  |
| `definition` | any | no |  |
| `scope` | object | no |  |
| `scope.kind` | one of: `org`, `warehouse`, `owner`, `zone` | yes |  |
| `scope.code` | text (1 to 64 characters) | no |  |
| `scope.warehouseCode` | text (1 to 64 characters) | no |  |
| `case` | object | no |  |
| `sample` | object | no |  |
| `sample.source` | one of: `movements`, `commands`, `receipts`, `open_orders`, `tasks` | no |  |
| `sample.limit` | integer (≥ 1, ≤ 500) | no | `100` |
| `sample.warehouseCode` | text (1 to 64 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/rule.simulate
Content-Type: application/json

{
  "input": {}
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Give a hand-written case, a sample of real data, or both.
- `invalid` (422): Specify the warehouse for the sample (your scope is limited).
- `invalid` (422): The case uses field "…", which doesn't exist.

### `rule.update`

Changes a custom rule. Each change saves a new version; the previous one is kept so you can go back to it. If the rule is active and blocks, it may require approval.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `rule.update` | may require it | no | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (2 to 60 characters, pattern `^[A-Za-z0-9_.-]+$`) | yes |
| `name` | text (1 to 120 characters) | no |
| `description` | text (up to 1000 characters) | no |
| `priority` | integer (≥ 1, ≤ 9999) | no |
| `onError` | one of: `ignore`, `block` | no |
| `scope` | object | no |
| `scope.kind` | one of: `org`, `warehouse`, `owner`, `zone` | yes |
| `scope.code` | text (1 to 64 characters) | no |
| `scope.warehouseCode` | text (1 to 64 characters) | no |
| `definition` | any | no |
| `note` | text (up to 300 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/rule.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The rule is archived: set it back to draft to change it.

## Queries (read only)

### `view.rule`

Details of a custom rule: current definition, versions and what it did most recently.

Read only. Permission: `view.rule`.

| Field | Type | Required |
|---|---|---|
| `code` | text (2 to 60 characters, pattern `^[A-Za-z0-9_.-]+$`) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.rule
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find rule "…".

### `view.rule_catalog`

Rule language catalog: hook points, fields with their operators, actions and templates. The guided editor uses it.

Read only. Permission: `view.rule_catalog`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.rule_catalog
Content-Type: application/json

{
  "input": {}
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `forbidden` (403): This task is reserved for role … (custom rule).

### `view.rule_events`

Custom rules log: warnings, blocks, what a rule in test would have done, evaluation failures and captured data.

Read only. Permission: `view.rule_events`.

| Field | Type | Required | Default |
|---|---|---|---|
| `code` | text (2 to 60 characters, pattern `^[A-Za-z0-9_.-]+$`) | no |  |
| `outcome` | text (up to 40 characters) | no |  |
| `limit` | integer (≥ 1, ≤ 500) | no | `100` |

Minimal example (required fields only):

```http
POST /api/queries/view.rule_events
Content-Type: application/json

{
  "input": {}
}
```

### `view.rules`

Custom rules with their status, version, scope and what they've done in the last 7 days. Includes the rules written in code (read only).

Read only. Permission: `view.rules`.

| Field | Type | Required |
|---|---|---|
| `status` | one of: `draft`, `testing`, `active`, `paused`, `archived` | no |
| `hook` | one of: `location.validate`, `putaway.suggest`, `allocation.order`, `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate`, `task.assign` | no |

Minimal example (required fields only):

```http
POST /api/queries/view.rules
Content-Type: application/json

{
  "input": {}
}
```
