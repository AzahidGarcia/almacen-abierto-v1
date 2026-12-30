# command-designs

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/command-designs.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 7 · Queries: 3

## Commands

### `command_text.publish`

Changes a command's label, description or help as people see it in the app (text only, no HTML or links). The command's name and what it does don't change. Each change is a new version.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `command_text.publish` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `command` | text (3 to 80 characters) | yes |
| `texto` | any | yes |
| `nota` | text (up to 500 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/command_text.publish
Content-Type: application/json

{
  "input": {
    "command": "texto",
    "texto": null
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find command "…".

### `command_text.rollback`

Rolls back a command's texts: to an earlier version or, with no version, to the built-in texts.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `command_text.publish` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `command` | text (3 to 80 characters) | yes |
| `toVersion` | integer (≥ 1) | no |
| `motivo` | text (5 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/command_text.rollback
Content-Type: application/json

{
  "input": {
    "command": "texto",
    "motivo": "texto"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find version … of the texts for ….

### `macro.publish`

Publishes a version of a compound command (macro): from then on it can be run with macro.run. If there are warnings, they must be accepted. It may require approval (flows.publish_requires_approval).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `macro.publish` | may require it | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `code` | text (pattern `^[a-z][a-z0-9_]{2,40}$`) | yes |  |
| `version` | integer (≥ 1) or exactly "ultima" | yes |  |
| `warehouseCode` | text (1 to 64 characters) | no |  |
| `aceptoAvisos` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/macro.publish
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "version": 1
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find version … of macro ….
- `conflict` (409): Version … is already published.
- `invalid` (422): Review the warnings before publishing: …

### `macro.rollback`

Rolls back a compound command (macro): publishes an earlier version again or, with no version, withdraws it (it can no longer be run). It may require approval.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `macro.publish` | may require it | no | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (pattern `^[a-z][a-z0-9_]{2,40}$`) | yes |
| `warehouseCode` | text (1 to 64 characters) | no |
| `toVersion` | integer (≥ 1) | no |
| `motivo` | text (5 to 300 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/macro.rollback
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "motivo": "texto"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find version … of macro ….

### `macro.run`

Runs a published composite command (macro): calls its steps in order inside a single transaction (if one fails, nothing is left half done). Each step checks the permissions of whoever runs it. With a dry run (dryRun) nothing is saved.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `macro.run` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `code` | text (pattern `^[a-z][a-z0-9_]{2,40}$`) | yes |  |
| `warehouseCode` | text (1 to 64 characters) | no |  |
| `params` | object | no | `{}` |

Minimal example (required fields only):

```http
POST /api/commands/macro.run
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find a published macro with code ….
- `invalid` (422): The value for "…" is missing.
- `invalid` (422): "…" must be ….
- `invalid` (422): Step … (…): …

### `macro.save_draft`

Saves a composite command (macro) as a draft, in a new version. It isn't saved if it has errors.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `macro.edit` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (pattern `^[a-z][a-z0-9_]{2,40}$`) | yes |
| `definicion` | any | yes |
| `warehouseCode` | text (1 to 64 characters) | no |
| `nota` | text (up to 500 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/macro.save_draft
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "definicion": null
  }
}
```

### `macro.validate`

Reviews a compound command (macro) without saving it: that each step is an existing command that can be chained, that it gets its required data and that the types match. It tells which permissions the person running it needs.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `macro.edit` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (pattern `^[a-z][a-z0-9_]{2,40}$`) | yes |
| `definicion` | any | yes |

Minimal example (required fields only):

```http
POST /api/commands/macro.validate
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "definicion": null
  }
}
```

## Queries (read only)

### `view.command_texts`

The commands' own labels, descriptions and help (the ones the organization changed on screen), with their version.

Read only. Permission: `me.view`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.command_texts
Content-Type: application/json

{
  "input": {}
}
```

### `view.macro_versions`

Version history of a composite command (macro).

Read only. Permission: `view.flows`.

| Field | Type | Required |
|---|---|---|
| `code` | text (3 to 41 characters) | yes |
| `warehouseCode` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.macro_versions
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `view.macros`

Composite commands (macros): published version, latest draft, definition, parameters they ask for and permissions needed by whoever runs them.

Read only. Permission: `view.flows`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.macros
Content-Type: application/json

{
  "input": {}
}
```
