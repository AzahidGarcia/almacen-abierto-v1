# Integrations, EDI and webhooks

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/integrations.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 8 · Queries: 7

## Commands

### `endpoint.archive`

Disables an external system: it stops accepting its messages.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `endpoint.archive` | may require it | yes (counts toward the burst freeze; its approval requires MFA) | no | core |

| Field | Type | Required |
|---|---|---|
| `code` | text (1 to 64 characters) | yes |
| `reason` | text (at least 3 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/endpoint.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find endpoint "…".
- `not_found` (404): Couldn't find command "…".
- `forbidden` (403): "…" is destructive and can't be triggered from an integration.

### `endpoint.create`

Registers an external system (ERP, store, EDI partner) that sends or receives messages.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `endpoint.create` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `code` | text (1 to 64 characters) | yes |  |
| `name` | text (1 to 120 characters) | yes |  |
| `secretEnv` | text (pattern `^[A-Z][A-Z0-9_]{2,63}$`) | no |  |
| `requireSignature` | yes/no | no | `true` |
| `apiKeyName` | text | no |  |
| `x12SenderId` | text (up to 15 characters) | no |  |
| `x12ReceiverId` | text (up to 15 characters) | no |  |

Minimal example (required fields only):

```http
POST /api/commands/endpoint.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): If you require a signature, specify the environment variable where the secret lives (secretEnv).
- `not_found` (404): Couldn't find API key "…".

### `integration.reprocess`

Processes a failed message again with the current mapping (for example, after correcting the mapping or setting up the item).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `integration.reprocess` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `inboxId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/commands/integration.reprocess
Content-Type: application/json

{
  "input": {
    "inboxId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the message.
- `conflict` (409): The message is …; only rejected or under-review messages are reprocessed.

### `inventory.publish_snapshot`

Publishes available inventory per item (event inventory.snapshot; in X12 it goes out as 846).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `inventory.publish_snapshot` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `ownerCode` | text (1 to 64 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/inventory.publish_snapshot
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `mapping.install_x12_defaults`

Installs ready-made mappings for EDI 940 (outbound order) and 943 (advance ship notice).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `mapping.install_x12_defaults` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `endpointCode` | text (1 to 64 characters) | yes |
| `warehouseCode` | text (1 to 64 characters) | yes |
| `ownerCode` | text (1 to 64 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/mapping.install_x12_defaults
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "warehouseCode": "CEDIS"
  }
}
```

### `mapping.publish`

Publishes a new version of the mapping from a message type to a command. Earlier versions are kept.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `mapping.publish` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `endpointCode` | text (1 to 64 characters) | yes |  |
| `messageType` | text (pattern `^[a-z0-9_.-]+@[0-9]+$`) | yes |  |
| `targetCommand` | text (1 to 64 characters) | yes |  |
| `mapping` | object | yes |  |
| `mapping.fields` | object | no | `{}` |
| `mapping.arrays` | object | no | `{}` |

Minimal example (required fields only):

```http
POST /api/commands/mapping.publish
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "messageType": "texto",
    "targetCommand": "texto",
    "mapping": {}
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find endpoint "…".

### `webhook.deactivate`

Stops sending a subscription's notifications.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `webhook.deactivate` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `id` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/commands/webhook.deactivate
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the subscription.

### `webhook.subscribe`

Notifies an external system when something happens (for example order.shipped). Notifications are signed.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `webhook.subscribe` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `endpointCode` | text (1 to 64 characters) | yes |  |
| `url` | text (format uri) | yes |  |
| `eventTypes` | list of text (at least 1 characters) (minimum 1, maximum 30) | yes |  |
| `format` | one of: `json`, `x12` | no | `"json"` |
| `x12Set` | one of: `846`, `856`, `944`, `945` | no |  |

Minimal example (required fields only):

```http
POST /api/commands/webhook.subscribe
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "url": "https://ejemplo.com/aviso",
    "eventTypes": [
      "texto"
    ]
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): For X12, specify which document to send (944, 945, 856 or 846).
- `not_found` (404): Couldn't find endpoint "…".
- `invalid` (422): The endpoint needs a secret (secretEnv) to sign the notifications.

## Queries (read only)

### `mapping.test`

Tests a mapping against a sample message and shows the input the command would receive. Saves nothing.

Read only. Permission: `mapping.publish`.

| Field | Type | Required | Default |
|---|---|---|---|
| `messageType` | text | yes |  |
| `mapping` | object | yes |  |
| `mapping.fields` | object | no | `{}` |
| `mapping.arrays` | object | no | `{}` |
| `sample` | text (up to 5242880 characters) | yes |  |
| `contentType` | text | no | `"application/json"` |

Minimal example (required fields only):

```http
POST /api/queries/mapping.test
Content-Type: application/json

{
  "input": {
    "messageType": "texto",
    "mapping": {},
    "sample": "texto"
  }
}
```

### `view.endpoints`

Registered external systems.

Read only. Permission: `view.endpoints`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.endpoints
Content-Type: application/json

{
  "input": {}
}
```

### `view.inbox`

Received messages with their status, to review and reprocess.

Read only. Permission: `view.inbox`.

| Field | Type | Required | Default |
|---|---|---|---|
| `status` | one of: `received`, `validated`, `executed`, `rejected`, `needs_review`, `pending_approval` | no |  |
| `limit` | integer (≤ 1000) | no | `200` |

Minimal example (required fields only):

```http
POST /api/queries/view.inbox
Content-Type: application/json

{
  "input": {}
}
```

### `view.inbox_message`

Details of a message: original body, translated input and result.

Read only. Permission: `view.inbox_message`.

| Field | Type | Required |
|---|---|---|
| `id` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.inbox_message
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the message.

### `view.mapping_diff`

Differences between two versions of a mapping: which fields were added, removed or changed.

Read only. Permission: `view.mapping_diff`.

| Field | Type | Required |
|---|---|---|
| `endpointCode` | text | yes |
| `messageType` | text | yes |
| `from` | integer (> 0) | yes |
| `to` | integer (> 0) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.mapping_diff
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "messageType": "texto",
    "from": 1,
    "to": 1
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find one of the two mapping versions.

### `view.mappings`

Mappings published by endpoint and message type.

Read only. Permission: `view.mappings`.

| Field | Type | Required |
|---|---|---|
| `endpointCode` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.mappings
Content-Type: application/json

{
  "input": {}
}
```

### `view.webhooks`

Notification subscriptions and their latest deliveries.

Read only. Permission: `view.webhooks`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.webhooks
Content-Type: application/json

{
  "input": {}
}
```
