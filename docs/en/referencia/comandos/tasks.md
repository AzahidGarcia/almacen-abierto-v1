# Floor tasks

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/tasks.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 5 · Queries: 2

## Commands

### `task.assign`

Assigns a task to a person.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `task.assign` | no | no | no | core → plugin |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |
| `username` | text | yes |

Minimal example (required fields only):

```http
POST /api/commands/task.assign
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "username": "operador1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The task is already closed.
- `not_found` (404): Couldn't find user "…".

### `task.cancel`

Cancels an open task (doesn't move inventory).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `task.cancel` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |
| `reason` | text (at least 3 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/task.cancel
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The task is already closed.

### `task.claim`

You take a task: it's assigned to you.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `task.claim` | no | no | no | core → plugin |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/commands/task.claim
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `task.next`

Gives you your next task: the one you already have or the next free one by priority and route order, already assigned to you. Two people never get the same one (for many operators at once).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `task.claim` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text | yes |
| `kind` | one of: `putaway`, `pick`, `count`, `replenish`, `move` | no |
| `workZone` | text (up to 64 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/task.next
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `task.release`

You release a task so someone else can take it.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `task.release` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `taskId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/commands/task.release
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

## Queries (read only)

### `view.my_tasks`

Tasks assigned to you or that you can take, in route order.

Read only. Permission: `view.my_tasks`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text | yes |
| `kind` | one of: `putaway`, `pick`, `count`, `replenish`, `move` | no |

Minimal example (required fields only):

```http
POST /api/queries/view.my_tasks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.tasks`

A warehouse's tasks.

Read only. Permission: `view.tasks`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text | yes |  |
| `kind` | one of: `putaway`, `pick`, `count`, `replenish`, `move` | no |  |
| `status` | one of: `open`, `assigned`, `in_progress`, `done`, `cancelled`, `active` | no | `"active"` |
| `groupId` | text (format uuid) | no |  |
| `limit` | integer (≤ 2000) | no | `300` |

Minimal example (required fields only):

```http
POST /api/queries/view.tasks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
