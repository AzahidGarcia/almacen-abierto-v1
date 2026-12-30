# Administration: fields, roles and reports

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/admin.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 5 · Queries: 5

## Commands

### `custom_field.archive`

Archives a custom field: it's no longer requested or shown. Its values are kept and come back if it's defined again.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `custom_field.archive` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `entity` | one of: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | yes |
| `code` | text (pattern `^[a-z][a-z0-9_]{0,39}$`) | yes |
| `reason` | text (at least 3 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/custom_field.archive
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "code": "a",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find an active field "…" for ….

### `custom_field.define`

Creates or changes a custom field on an entity (item, location, order...): type, whether it's required and allowed values.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `custom_field.define` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `entity` | one of: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | yes |  |
| `code` | text (pattern `^[a-z][a-z0-9_]{0,39}$`) | yes |  |
| `label` | text (1 to 80 characters) | yes |  |
| `dataType` | one of: `text`, `number`, `date`, `list`, `boolean` | yes |  |
| `required` | yes/no | no | `false` |
| `options` | list of text (1 to 80 characters) (maximum 200) | no | `[]` |
| `minValue` | number | no |  |
| `maxValue` | number | no |  |
| `maxLength` | integer (≥ 1, ≤ 2000) | no |  |
| `help` | text (up to 300 characters) | no |  |
| `sortOrder` | integer | no | `0` |

Minimal example (required fields only):

```http
POST /api/commands/custom_field.define
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "code": "a",
    "label": "texto",
    "dataType": "text"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): A list-type field needs its allowed values (options).
- `invalid` (422): Only list-type fields have allowed values.
- `invalid` (422): There are duplicate values in the list.
- `invalid` (422): The minimum can't be greater than the maximum.
- `conflict` (409): Field … already has … values of type …: it can't be changed to …. Create a new field and archive this one.
- `conflict` (409): There are … records with …: change them before removing those values from the list.

### `custom_field.set_values`

Enters or corrects custom fields on an existing record (for example an LPN or an order line). A blank value removes it, unless it's required.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `custom_field.set_values` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `entity` | one of: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | yes |
| `ref` | object | yes |
| `ref.entityId` | text (format uuid) | no |
| `ref.sku` | text | no |
| `ref.ownerCode` | text | no |
| `ref.warehouseCode` | text | no |
| `ref.code` | text | no |
| `ref.kind` | one of: `supplier`, `customer`, `carrier` | no |
| `ref.orderNumber` | text | no |
| `ref.lineNo` | integer (> 0) | no |
| `ref.asnNumber` | text | no |
| `ref.receiptNumber` | text | no |
| `values` | object | yes |

Minimal example (required fields only):

```http
POST /api/commands/custom_field.set_values
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "ref": {},
    "values": {}
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): You didn't send any value.

### `role.archive`

Archives a role no one uses anymore. Not allowed if it still has users.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `role.upsert` | no | yes (counts toward the burst freeze; its approval requires MFA) | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text | yes |
| `reason` | text (at least 3 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/role.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find role "…".
- `conflict` (409): The role is already archived.
- `forbidden` (403): Only an administrator can archive an administration role.
- `conflict` (409): These users still have the role: …. Change their role first.

### `role.copy`

Creates a new role by copying another's permissions, to adjust it later (for example "Night shift supervisor").

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `role.upsert` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `fromCode` | text | yes |
| `code` | text (pattern `^[a-z0-9_-]+$`) | yes |
| `name` | text (1 to 80 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/role.copy
Content-Type: application/json

{
  "input": {
    "fromCode": "CODIGO-1",
    "code": "codigo-1",
    "name": "Nombre de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find role "…".
- `conflict` (409): A role with code … already exists.

## Queries (read only)

### `view.custom_field_check`

Tests a value against a field's definition without saving anything (for the screen and the migration template).

Read only. Permission: `view.custom_fields`.

| Field | Type | Required |
|---|---|---|
| `entity` | one of: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | yes |
| `code` | text (pattern `^[a-z][a-z0-9_]{0,39}$`) | yes |
| `value` | any | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.custom_field_check
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "code": "a",
    "value": null
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find field "…".

### `view.custom_fields`

Defined custom fields, by entity, with how many records have a value.

Read only. Permission: `view.custom_fields`.

| Field | Type | Required | Default |
|---|---|---|---|
| `entity` | one of: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | no |  |
| `includeArchived` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/queries/view.custom_fields
Content-Type: application/json

{
  "input": {}
}
```

### `view.custom_values`

A record's custom field values.

Read only. Permission: `view.custom_fields`.

| Field | Type | Required |
|---|---|---|
| `entity` | one of: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | yes |
| `ref` | object | yes |
| `ref.entityId` | text (format uuid) | no |
| `ref.sku` | text | no |
| `ref.ownerCode` | text | no |
| `ref.warehouseCode` | text | no |
| `ref.code` | text | no |
| `ref.kind` | one of: `supplier`, `customer`, `carrier` | no |
| `ref.orderNumber` | text | no |
| `ref.lineNo` | integer (> 0) | no |
| `ref.asnNumber` | text | no |
| `ref.receiptNumber` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.custom_values
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "ref": {}
  }
}
```

### `view.permission_catalog`

All permissions (commands and queries) grouped by process, with their description, for building roles.

Read only. Permission: `view.roles`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.permission_catalog
Content-Type: application/json

{
  "input": {}
}
```

### `view.role_users`

Users who have a role.

Read only. Permission: `view.roles`.

| Field | Type | Required |
|---|---|---|
| `code` | text | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.role_users
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```
