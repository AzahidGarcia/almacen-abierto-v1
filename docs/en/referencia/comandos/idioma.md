# idioma

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/idioma.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 2 · Queries: 0

## Commands

### `me.set_language`

Saves your language to your account: it follows you to any device, web or RF gun. null = use the platform's. Not allowed if your administrator set it for you.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `me.set_language` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `idioma` | one of: `es-MX`, `es-419`, `en`, `en-GB`, `zh-CN`, `ja`, `pt-BR`, `pt-PT`, `de` or empty (null) | yes |

Minimal example (required fields only):

```http
POST /api/commands/me.set_language
Content-Type: application/json

{
  "input": {
    "idioma": "es-MX"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `forbidden` (403): For people only.
- `forbidden` (403): Your administrator set your language: ask them to change it.

### `user.set_language`

Sets one person's language (null = follow the platform's). With bloquear = true, they can no longer change it.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `user.set_language` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `username` | text (at least 1 characters) | yes |  |
| `idioma` | one of: `es-MX`, `es-419`, `en`, `en-GB`, `zh-CN`, `ja`, `pt-BR`, `pt-PT`, `de` or empty (null) | yes |  |
| `bloquear` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/user.set_language
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "idioma": "es-MX"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find user "…".
