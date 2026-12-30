# ai-registro

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/ai-registro.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 2 · Queries: 2

## Commands

### `chat.request_approval`

Turns an assistant proposal into an approval request for someone else (production with ai.prod_confirmation = "aprobacion").

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `ai.propose` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `proposalId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/commands/chat.request_approval
Content-Type: application/json

{
  "input": {
    "proposalId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find that proposal (or it isn't yours).
- `invalid` (422): The dry run for this proposal failed: approval can't be requested.
- `invalid` (422): The proposal expired (it lasts 30 minutes). Ask for it again.
- `conflict` (409): This proposal has already been confirmed.
- `invalid` (422): Command … no longer exists.
- `forbidden` (403): You don't have the "…" permission.
- `conflict` (409): There's already a pending request for this proposal.

### `me.set_ai_provider`

Choose your AI provider and model for the assistant (only if your organization allows it). Blank = the organization's.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `me.set_ai_provider` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `provider` | one of: `anthropic`, `openai-compatible`, `simulado` or empty (null) | no | `null` |
| `model` | text (1 to 120 characters) or empty (null) | no | `null` |

Minimal example (required fields only):

```http
POST /api/commands/me.set_ai_provider
Content-Type: application/json

{
  "input": {}
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `forbidden` (403): For people only.
- `forbidden` (403): Your organization doesn't allow choosing an AI provider per person (ai.allow_user_choice).

## Queries (read only)

### `view.ai_chat_log`

Assistant log: questions, tools used, proposals, confirmations, results and blocks (what the server stopped). Without the audit permission you only see your own.

Read only. Permission: `view.ai_chat_log`.

| Field | Type | Required | Default |
|---|---|---|---|
| `sessionId` | text (format uuid) | no |  |
| `username` | text | no |  |
| `kind` | one of: `turno`, `propuesta`, `confirmacion`, `plan_escenarios`, `corrida_escenarios`, `bloqueo` | no |  |
| `limit` | integer (≥ 1, ≤ 500) | no | `100` |

Minimal example (required fields only):

```http
POST /api/queries/view.ai_chat_log
Content-Type: application/json

{
  "input": {}
}
```

### `view.my_command_failures`

Your own commands that failed in the last 7 days (without their input: it may contain sensitive data). With traceId, only those for that trace code.

Read only. Permission: `me.view`.

| Field | Type | Required | Default |
|---|---|---|---|
| `traceId` | text (pattern `^[0-9a-f]{8,32}$`) | no |  |
| `limit` | integer (≥ 1, ≤ 50) | no | `20` |

Minimal example (required fields only):

```http
POST /api/queries/view.my_command_failures
Content-Type: application/json

{
  "input": {}
}
```
