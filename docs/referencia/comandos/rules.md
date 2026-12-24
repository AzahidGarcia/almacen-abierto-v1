# Reglas propias

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/rules.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 6 · Consultas: 4

## Comandos

### `rule.create`

Crea una regla propia (queda como borrador). Lleva condiciones y acciones de un catálogo cerrado; se valida al guardar.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `rule.create` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `code` | texto (2 a 60 caracteres, patrón `^[A-Za-z0-9_.-]+$`) | sí |  |
| `name` | texto (1 a 120 caracteres) | sí |  |
| `description` | texto (hasta 1000 caracteres) | no |  |
| `hook` | uno de: `location.validate`, `putaway.suggest`, `allocation.order`, `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate`, `task.assign` | sí |  |
| `priority` | entero (≥ 1, ≤ 9999) | no | `100` |
| `onError` | uno de: `ignore`, `block` | no | `"ignore"` |
| `scope` | objeto | no |  |
| `scope.kind` | uno de: `org`, `warehouse`, `owner`, `zone` | sí |  |
| `scope.code` | texto (1 a 64 caracteres) | no |  |
| `scope.warehouseCode` | texto (1 a 64 caracteres) | no |  |
| `definition` | cualquiera | sí |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rule.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "hook": "location.validate",
    "definition": null
  }
}
```

### `rule.create_from_template`

Crea una regla propia desde una plantilla (por ejemplo "nada de químicos sobre alimentos"). Queda como borrador para revisarla y simularla.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `rule.create` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `template` | texto (1 a 60 caracteres) | sí |
| `code` | texto (2 a 60 caracteres, patrón `^[A-Za-z0-9_.-]+$`) | sí |
| `name` | texto (1 a 120 caracteres) | no |
| `params` | objeto | no |
| `scope` | objeto | no |
| `scope.kind` | uno de: `org`, `warehouse`, `owner`, `zone` | sí |
| `scope.code` | texto (1 a 64 caracteres) | no |
| `scope.warehouseCode` | texto (1 a 64 caracteres) | no |
| `priority` | entero (≥ 1, ≤ 9999) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rule.create_from_template
Content-Type: application/json

{
  "input": {
    "template": "texto",
    "code": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la plantilla "…".

### `rule.revert`

Regresa una regla a una versión anterior en un paso. No borra nada: guarda una versión nueva igual a la elegida.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `rule.revert` | puede pedirla | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (2 a 60 caracteres, patrón `^[A-Za-z0-9_.-]+$`) | sí |
| `version` | entero (≥ 1) | sí |
| `note` | texto (hasta 300 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rule.revert
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "version": 1
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la versión … de la regla ….

### `rule.set_status`

Cambia el estado de una regla: en prueba (solo avisa lo que haría), activa, pausada, archivada o de vuelta a borrador. Activar una regla que bloquea puede pedir aprobación de otra persona.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `rule.set_status` | puede pedirla | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (2 a 60 caracteres, patrón `^[A-Za-z0-9_.-]+$`) | sí |
| `status` | uno de: `draft`, `testing`, `active`, `paused`, `archived` | sí |
| `note` | texto (hasta 300 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rule.set_status
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "status": "draft"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): Una regla … no puede pasar a ….

### `rule.simulate`

Prueba una regla sin activarla: contra un caso escrito a mano y/o contra datos reales (últimos movimientos, comandos, recepciones, pedidos abiertos o tareas abiertas). Dice a quién afectaría y qué cambiaría. Deshace todo al final; no cambia nada.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `rule.simulate` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `code` | texto (2 a 60 caracteres, patrón `^[A-Za-z0-9_.-]+$`) | no |  |
| `version` | entero (≥ 1) | no |  |
| `hook` | uno de: `location.validate`, `putaway.suggest`, `allocation.order`, `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate`, `task.assign` | no |  |
| `definition` | cualquiera | no |  |
| `scope` | objeto | no |  |
| `scope.kind` | uno de: `org`, `warehouse`, `owner`, `zone` | sí |  |
| `scope.code` | texto (1 a 64 caracteres) | no |  |
| `scope.warehouseCode` | texto (1 a 64 caracteres) | no |  |
| `case` | objeto | no |  |
| `sample` | objeto | no |  |
| `sample.source` | uno de: `movements`, `commands`, `receipts`, `open_orders`, `tasks` | no |  |
| `sample.limit` | entero (≥ 1, ≤ 500) | no | `100` |
| `sample.warehouseCode` | texto (1 a 64 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rule.simulate
Content-Type: application/json

{
  "input": {}
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Indica un caso escrito a mano, una muestra de datos reales o ambos.
- `invalid` (422): Indica el almacén de la muestra (tu alcance es limitado).
- `invalid` (422): El caso usa el campo "…", que no existe.

### `rule.update`

Cambia una regla propia. Cada cambio guarda una versión nueva; la anterior queda para regresar a ella. Si la regla está activa y bloquea, puede pedir aprobación.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `rule.update` | puede pedirla | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (2 a 60 caracteres, patrón `^[A-Za-z0-9_.-]+$`) | sí |
| `name` | texto (1 a 120 caracteres) | no |
| `description` | texto (hasta 1000 caracteres) | no |
| `priority` | entero (≥ 1, ≤ 9999) | no |
| `onError` | uno de: `ignore`, `block` | no |
| `scope` | objeto | no |
| `scope.kind` | uno de: `org`, `warehouse`, `owner`, `zone` | sí |
| `scope.code` | texto (1 a 64 caracteres) | no |
| `scope.warehouseCode` | texto (1 a 64 caracteres) | no |
| `definition` | cualquiera | no |
| `note` | texto (hasta 300 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rule.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La regla está archivada: regrésala a borrador para cambiarla.

## Consultas (solo lectura)

### `view.rule`

Detalle de una regla propia: definición vigente, versiones y lo último que hizo.

Solo lectura. Permiso: `view.rule`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (2 a 60 caracteres, patrón `^[A-Za-z0-9_.-]+$`) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.rule
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la regla "…".

### `view.rule_catalog`

Catálogo del lenguaje de reglas: puntos de enganche, campos con sus operadores, acciones y plantillas. Lo usa el editor guiado.

Solo lectura. Permiso: `view.rule_catalog`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.rule_catalog
Content-Type: application/json

{
  "input": {}
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `forbidden` (403): Esta tarea está reservada para el rol … (regla propia).

### `view.rule_events`

Bitácora de las reglas propias: avisos, bloqueos, lo que habría hecho una regla en prueba, fallas al evaluarse y datos capturados.

Solo lectura. Permiso: `view.rule_events`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `code` | texto (2 a 60 caracteres, patrón `^[A-Za-z0-9_.-]+$`) | no |  |
| `outcome` | texto (hasta 40 caracteres) | no |  |
| `limit` | entero (≥ 1, ≤ 500) | no | `100` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.rule_events
Content-Type: application/json

{
  "input": {}
}
```

### `view.rules`

Reglas propias con su estado, versión, alcance y lo que han hecho en los últimos 7 días. Incluye las reglas escritas en código (solo lectura).

Solo lectura. Permiso: `view.rules`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `status` | uno de: `draft`, `testing`, `active`, `paused`, `archived` | no |
| `hook` | uno de: `location.validate`, `putaway.suggest`, `allocation.order`, `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate`, `task.assign` | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.rules
Content-Type: application/json

{
  "input": {}
}
```
