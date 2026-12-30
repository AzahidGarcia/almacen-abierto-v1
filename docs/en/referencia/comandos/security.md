# Security: users, roles, keys and approvals

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/security.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 14 · Queries: 8

## Commands

### `apikey.create`

Creates an API key with minimum permissions. The key is shown only once.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `apikey.create` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `name` | text (1 to 80 characters) | yes |  |
| `permissions` | list of text (minimum 1) | yes |  |
| `warehouseCode` | text | no |  |
| `expiresInDays` | integer (≥ 1, ≤ 730) | no | `365` |

Minimal example (required fields only):

```http
POST /api/commands/apikey.create
Content-Type: application/json

{
  "input": {
    "name": "Nombre de ejemplo",
    "permissions": [
      "texto"
    ]
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): An API key can't have all permissions: list only the ones needed.

### `apikey.revoke`

Revokes an API key immediately.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `apikey.revoke` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `id` | text (format uuid) | yes |
| `reason` | text (at least 3 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/apikey.revoke
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find an active key with that id.

### `apikey.rotate`

Rotates an API key: creates a new one with the same permissions and keeps the old one alive for only a few hours so it can be swapped without interrupting service.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `apikey.rotate` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `id` | text (format uuid) | yes |  |
| `graceHours` | integer (≥ 0, ≤ 168) | no | `24` |
| `expiresInDays` | integer (≥ 1, ≤ 730) | no | `365` |

Minimal example (required fields only):

```http
POST /api/commands/apikey.rotate
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find an active key with that id.

### `approval.decide`

Approves or rejects someone else's request. On approval, the command runs right then.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `approval.decide` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `approvalId` | text (format uuid) | yes |
| `decision` | one of: `approve`, `reject` | yes |
| `note` | text (up to 500 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/approval.decide
Content-Type: application/json

{
  "input": {
    "approvalId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "decision": "approve"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the request.
- `conflict` (409): The request is already ….
- `forbidden` (403): You can't approve your own request: it has to be someone else.
- `forbidden` (403): Only a person can approve.
- `forbidden` (403): The request is from a warehouse outside your scope.
- `forbidden` (403): To approve a destructive action, you must have signed in with a second factor (MFA).
- `forbidden` (403): To approve, you also need the "…" permission.
- `conflict` (409): The person who made the request is no longer active; the request can't be executed.
- `forbidden` (403): The request is from someone who works with owners outside your scope.

### `me.mfa_begin`

Generates a TOTP secret to turn on the second factor with an authenticator app. If it was already on, it asks for the current code.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `me.mfa_begin` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `currentCode` | text (pattern `^\d{6}$`) | no |

Minimal example (required fields only):

```http
POST /api/commands/me.mfa_begin
Content-Type: application/json

{
  "input": {}
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `forbidden` (403): For people only.
- `forbidden` (403): You already have a second factor: to change it, enter the current code from your app.

### `me.mfa_confirm`

Confirms the second factor with the code from the app.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `me.mfa_confirm` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (pattern `^\d{6}$`) | yes |

Minimal example (required fields only):

```http
POST /api/commands/me.mfa_confirm
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): The code doesn't match. Check the time on your phone.

### `role.upsert`

Creates or changes a role with its list of permissions. It won't leave the organization without any administrator.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `role.upsert` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (pattern `^[a-z0-9_-]+$`) | yes |
| `name` | text (at least 1 characters) | yes |
| `permissions` | list of text (minimum 1) | yes |
| `description` | text (up to 500 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/role.upsert
Content-Type: application/json

{
  "input": {
    "code": "codigo-1",
    "name": "Nombre de ejemplo",
    "permissions": [
      "texto"
    ]
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `forbidden` (403): Only an administrator can create roles with all permissions.
- `forbidden` (403): Only an administrator can change an administration role.

### `security_alert.resolve`

Marks a security alert as reviewed.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `security_alert.resolve` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `id` | text (format uuid) | yes |
| `note` | text (at least 3 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/security_alert.resolve
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find an open alert with that id.

### `user.archive`

Disables a user and closes their sessions. Requires approval.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `user.archive` | may require it | yes (counts toward the burst freeze; its approval requires MFA) | no | core |

| Field | Type | Required |
|---|---|---|
| `username` | text (3 to 80 characters, pattern `^[a-z0-9._@-]+$`) | yes |
| `reason` | text (at least 5 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/user.archive
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): You can't deactivate your own user.

### `user.create`

Creates a user with their roles and scope (warehouses and owners).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `user.create` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `username` | text (3 to 80 characters, pattern `^[a-z0-9._@-]+$`) | yes |  |
| `displayName` | text (1 to 120 characters) | yes |  |
| `password` | text (10 to 200 characters) | yes |  |
| `roles` | list of text (minimum 1) | yes |  |
| `warehouseCodes` | list of text | no | `[]` |
| `allWarehouses` | yes/no | no | `false` |
| `ownerCodes` | list of text | no | `[]` |
| `allOwners` | yes/no | no | `true` |
| `mustChangePassword` | yes/no | no | `true` |

Minimal example (required fields only):

```http
POST /api/commands/user.create
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "displayName": "Nombre de ejemplo",
    "password": "texto",
    "roles": [
      "texto"
    ]
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find one of the roles given (or it's archived).
- `forbidden` (403): Only an administrator can create another administrator.

### `user.reset_password`

Assigns a temporary password; the user must change it when signing in.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `user.reset_password` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `username` | text (3 to 80 characters, pattern `^[a-z0-9._@-]+$`) | yes |
| `password` | text (10 to 200 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/user.reset_password
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "password": "texto"
  }
}
```

### `user.set_roles`

Replaces a user's roles.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `user.set_roles` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `username` | text (3 to 80 characters, pattern `^[a-z0-9._@-]+$`) | yes |
| `roles` | list of text (minimum 1) | yes |

Minimal example (required fields only):

```http
POST /api/commands/user.set_roles
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "roles": [
      "texto"
    ]
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find one of the roles given (or it's archived).
- `forbidden` (403): Only an administrator can grant the administration role.

### `user.set_scope`

Defines which warehouses and owners a user has access to.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `user.set_scope` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `username` | text (3 to 80 characters, pattern `^[a-z0-9._@-]+$`) | yes |  |
| `warehouseCodes` | list of text | no | `[]` |
| `allWarehouses` | yes/no | no | `false` |
| `ownerCodes` | list of text | no | `[]` |
| `allOwners` | yes/no | no | `true` |

Minimal example (required fields only):

```http
POST /api/commands/user.set_scope
Content-Type: application/json

{
  "input": {
    "username": "operador1"
  }
}
```

### `user.unfreeze`

Releases a user frozen for security, after reviewing the alert.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `user.unfreeze` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `username` | text (3 to 80 characters, pattern `^[a-z0-9._@-]+$`) | yes |
| `note` | text (at least 5 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/user.unfreeze
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "note": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `forbidden` (403): You can't unlock your own user: ask someone else.

## Queries (read only)

### `view.api_keys`

API keys (without the secret).

Read only. Permission: `view.api_keys`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.api_keys
Content-Type: application/json

{
  "input": {}
}
```

### `view.approvals`

Approval requests within your scope (warehouses and owners), plus the ones you requested.

Read only. Permission: `view.approvals`.

| Field | Type | Required |
|---|---|---|
| `status` | one of: `pending`, `approved`, `rejected`, `executed`, `failed` | no |

Minimal example (required fields only):

```http
POST /api/queries/view.approvals
Content-Type: application/json

{
  "input": {}
}
```

### `view.audit`

Audit log.

Read only. Permission: `view.audit`.

| Field | Type | Required | Default |
|---|---|---|---|
| `entity` | text | no |  |
| `entityId` | text | no |  |
| `limit` | integer (≤ 1000) | no | `200` |

Minimal example (required fields only):

```http
POST /api/queries/view.audit
Content-Type: application/json

{
  "input": {}
}
```

### `view.me`

Your user, permissions and scope.

Read only. Permission: `me.view`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.me
Content-Type: application/json

{
  "input": {}
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find user "…".
- `invalid` (422): Specify at least one warehouse or check all warehouses.
- `invalid` (422): Specify at least one owner or check all owners.
- `forbidden` (403): You can't grant access to warehouses outside your own scope.
- `conflict` (409): That change would leave the organization without any active administrator. First give the administration role to someone else.

### `view.roles`

Roles and permissions.

Read only. Permission: `view.roles`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.roles
Content-Type: application/json

{
  "input": {}
}
```

### `view.security_activity`

Sensitive activity in the last few minutes against its alert thresholds (settings, archives, permissions, exports, failed sign-ins).

Read only. Permission: `view.security_activity`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.security_activity
Content-Type: application/json

{
  "input": {}
}
```

### `view.security_alerts`

Security alerts.

Read only. Permission: `view.security_alerts`.

| Field | Type | Required | Default |
|---|---|---|---|
| `open` | yes/no | no | `true` |

Minimal example (required fields only):

```http
POST /api/queries/view.security_alerts
Content-Type: application/json

{
  "input": {}
}
```

### `view.users`

Users, roles and security status.

Read only. Permission: `view.users`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.users
Content-Type: application/json

{
  "input": {}
}
```
