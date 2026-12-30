# Custom views

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/view-prefs.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 2 · Queries: 1

## Commands

### `view_pref.archive`

Archives a saved view (it stops showing; it isn't deleted). A role's views can only be archived by administrators.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `me.view_pref` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `id` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/commands/view_pref.archive
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the view.

### `view_pref.save`

Saves (or updates) a table view: visible columns and their order, filters, search and sorting, with a name. With roleCode it saves it for a role (administrators only); with isDefault it becomes the one that opens first.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `me.view_pref` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `id` | text (format uuid) | no |  |
| `viewKey` | text (pattern `^[a-z0-9][a-z0-9_.:-]{0,79}$`) | yes |  |
| `name` | text (1 to 60 characters) | yes |  |
| `config` | object | yes |  |
| `config.order` | list of text (pattern `^[\p{L}\p{N}_ .-]{1,64}$`) (maximum 80) | no | `[]` |
| `config.hidden` | list of text (pattern `^[\p{L}\p{N}_ .-]{1,64}$`) (maximum 80) | no | `[]` |
| `config.filters` | object | no | `{}` |
| `config.search` | text (up to 100 characters) | no | `""` |
| `config.sort` | object or empty (null) | no | `null` |
| `isDefault` | yes/no | no | `false` |
| `roleCode` | text (1 to 40 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/view_pref.save
Content-Type: application/json

{
  "input": {
    "viewKey": "texto",
    "name": "Nombre de ejemplo",
    "config": {}
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `forbidden` (403): Only administrators can pin views by role.
- `not_found` (404): Couldn't find role "…".
- `not_found` (404): Couldn't find the view.
- `invalid` (422): A view can't be moved to another table: save it as a new one.
- `invalid` (422): That view is personal: save it as a new one for the role.
- `conflict` (409): There's already a view "…" in this table. Use another name or change the existing one.
- `invalid` (422): Maximum … views per table. Archive one you no longer use.

## Queries (read only)

### `view.view_prefs`

Your saved views of the app's tables (columns, filters, sort) and those of your roles, with which one opens by default in each table.

Read only. Permission: `me.view`.

| Field | Type | Required |
|---|---|---|
| `viewKey` | text (pattern `^[a-z0-9][a-z0-9_.:-]{0,79}$`) | no |

Minimal example (required fields only):

```http
POST /api/queries/view.view_prefs
Content-Type: application/json

{
  "input": {}
}
```
