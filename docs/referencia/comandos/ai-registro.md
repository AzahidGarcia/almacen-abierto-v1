# ai-registro

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/ai-registro.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 2 · Consultas: 2

## Comandos

### `chat.request_approval`

Convierte una propuesta del asistente en una solicitud de aprobación para otra persona (producción con ai.prod_confirmation = "aprobacion").

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `ai.propose` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `proposalId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/chat.request_approval
Content-Type: application/json

{
  "input": {
    "proposalId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré esa propuesta (o no es tuya).
- `invalid` (422): El ensayo de esta propuesta falló: no se puede pedir aprobación.
- `invalid` (422): La propuesta venció (dura 30 minutos). Pídela otra vez.
- `conflict` (409): Esta propuesta ya se confirmó.
- `invalid` (422): El comando … ya no existe.
- `forbidden` (403): No tienes el permiso "…".
- `conflict` (409): Ya hay una solicitud pendiente para esta propuesta.

### `me.set_ai_provider`

Elige tu proveedor y modelo de IA para el asistente (solo si tu organización lo permite). Vacío = el de la organización.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `me.set_ai_provider` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `provider` | uno de: `anthropic`, `openai-compatible`, `simulado` o vacío (null) | no | `null` |
| `model` | texto (1 a 120 caracteres) o vacío (null) | no | `null` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/me.set_ai_provider
Content-Type: application/json

{
  "input": {}
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `forbidden` (403): Solo para personas.
- `forbidden` (403): Tu organización no permite elegir proveedor de IA por persona (ai.allow_user_choice).

## Consultas (solo lectura)

### `view.ai_chat_log`

Bitácora del asistente: preguntas, herramientas usadas, propuestas, confirmaciones, resultados y bloqueos (lo que el servidor frenó). Sin el permiso de auditoría solo ves lo tuyo.

Solo lectura. Permiso: `view.ai_chat_log`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `sessionId` | texto (formato uuid) | no |  |
| `username` | texto | no |  |
| `kind` | uno de: `turno`, `propuesta`, `confirmacion`, `plan_escenarios`, `corrida_escenarios`, `bloqueo` | no |  |
| `limit` | entero (≥ 1, ≤ 500) | no | `100` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.ai_chat_log
Content-Type: application/json

{
  "input": {}
}
```

### `view.my_command_failures`

Tus propios comandos que fallaron en los últimos 7 días (sin su entrada: puede traer datos sensibles). Con traceId, solo los de ese código de rastreo.

Solo lectura. Permiso: `me.view`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `traceId` | texto (patrón `^[0-9a-f]{8,32}$`) | no |  |
| `limit` | entero (≥ 1, ≤ 50) | no | `20` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.my_command_failures
Content-Type: application/json

{
  "input": {}
}
```
