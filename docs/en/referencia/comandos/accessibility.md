# Accessibility

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/accessibility.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 1 · Queries: 1

## Commands

### `me.set_accessibility`

Saves your accessibility preferences (contrast, font, sound, vibration, voice and session warning). It only changes how your screen looks and sounds.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `me.set_accessibility` | no | no | no | core |

| Field | Type | Required | Default |
|---|---|---|---|
| `prefs` | object | yes |  |
| `prefs.contrast` | one of: `normal`, `alto`, `alto-oscuro` | no |  |
| `prefs.textScale` | number (≥ 1, ≤ 2) | no |  |
| `prefs.reduceMotion` | yes/no | no |  |
| `prefs.sound` | yes/no | no |  |
| `prefs.soundVolume` | number (≥ 0.1, ≤ 1) | no |  |
| `prefs.vibration` | yes/no | no |  |
| `prefs.voice` | yes/no | no |  |
| `prefs.voiceConfirm` | yes/no | no |  |
| `prefs.voiceRate` | number (≥ 0.5, ≤ 2) | no |  |
| `prefs.sessionWarningMinutes` | integer (≥ 1, ≤ 120) | no |  |
| `replace` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/commands/me.set_accessibility
Content-Type: application/json

{
  "input": {
    "prefs": {}
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `forbidden` (403): For people only.

## Queries (read only)

### `view.my_accessibility`

Your accessibility preferences and your organization's session times.

Read only. Permission: `me.view`.

Takes no input.

Minimal example (required fields only):

```http
POST /api/queries/view.my_accessibility
Content-Type: application/json

{
  "input": {}
}
```
