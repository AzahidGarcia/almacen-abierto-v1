# Tareas de piso

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/tasks.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 5 · Consultas: 2

## Comandos

### `task.assign`

Asigna una tarea a una persona.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `task.assign` | no | no | no | core → plugin |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |
| `username` | texto | sí |

Ejemplo mínimo (solo los campos obligatorios):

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

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La tarea ya está cerrada.
- `not_found` (404): No encontré el usuario "…".

### `task.cancel`

Cancela una tarea abierta (no mueve inventario).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `task.cancel` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |
| `reason` | texto (al menos 3 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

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

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La tarea ya está cerrada.

### `task.claim`

Tomas una tarea: queda asignada a ti.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `task.claim` | no | no | no | core → plugin |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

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

Te da tu siguiente tarea: la que ya tienes o la siguiente libre en orden de prioridad y recorrido, ya asignada a ti. Dos personas nunca reciben la misma (para muchos operadores a la vez).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `task.claim` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto | sí |
| `kind` | uno de: `putaway`, `pick`, `count`, `replenish`, `move` | no |
| `workZone` | texto (hasta 64 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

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

Sueltas una tarea para que la tome alguien más.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `task.release` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/task.release
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

## Consultas (solo lectura)

### `view.my_tasks`

Tareas que tienes asignadas o que puedes tomar, en orden de recorrido.

Solo lectura. Permiso: `view.my_tasks`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto | sí |
| `kind` | uno de: `putaway`, `pick`, `count`, `replenish`, `move` | no |

Ejemplo mínimo (solo los campos obligatorios):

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

Tareas de un almacén.

Solo lectura. Permiso: `view.tasks`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto | sí |  |
| `kind` | uno de: `putaway`, `pick`, `count`, `replenish`, `move` | no |  |
| `status` | uno de: `open`, `assigned`, `in_progress`, `done`, `cancelled`, `active` | no | `"active"` |
| `groupId` | texto (formato uuid) | no |  |
| `limit` | entero (≤ 2000) | no | `300` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.tasks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
