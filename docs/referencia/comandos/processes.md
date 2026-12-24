# processes

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/processes.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 4 · Consultas: 2

## Comandos

### `process.publish`

Publica una versión de un proceso del sistema en un almacén o en toda la organización: las etapas y disparadores con efecto real se leen desde ese momento y su documentación se regenera. Si hay avisos, hay que aceptarlos. Puede pedir aprobación (ajuste flows.publish_requires_approval).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `process.publish` | puede pedirla | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `processId` | texto | sí |  |
| `version` | entero (≥ 1) o exactamente "ultima" | sí |  |
| `warehouseCode` | texto (1 a 64 caracteres) | no |  |
| `aceptoAvisos` | sí/no | no | `false` |
| `nota` | texto (hasta 500 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/process.publish
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "version": 1
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la versión … del proceso ….
- `conflict` (409): La versión … ya está publicada.
- `invalid` (422): Hay ${avisos.length === 1 ? 'un aviso' :

### `process.rollback`

Vuelve atrás un proceso del sistema: publica otra vez una versión anterior (como versión nueva) o, sin versión, retira la publicada y el proceso vuelve a lo de fábrica (o al de la organización). Puede pedir aprobación.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `process.publish` | puede pedirla | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `processId` | texto | sí |
| `warehouseCode` | texto (1 a 64 caracteres) | no |
| `toVersion` | entero (≥ 1) | no |
| `motivo` | texto (5 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/process.rollback
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "motivo": "texto"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la versión … del proceso ….

### `process.save_draft`

Guarda un proceso del sistema como borrador (versión nueva). No se guarda si tiene errores; los avisos quedan anotados para revisarlos al publicar. Un borrador no cambia nada en la operación.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `process.edit` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `processId` | texto | sí |
| `definicion` | cualquiera | sí |
| `warehouseCode` | texto (1 a 64 caracteres) | no |
| `baseVersion` | entero (≥ 0) | no |
| `nota` | texto (hasta 500 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/process.save_draft
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "definicion": null
  }
}
```

### `process.validate`

Revisa un proceso del sistema (recepción, acomodo, conteo, surtido y embarque…) antes de guardarlo: etapas obligatorias, orden, comandos y roles, condiciones, aprobaciones, disparadores, eventos sin consumidor y choques con ajustes y reglas propias. Regresa problemas, diagrama y qué tiene efecto real. No guarda nada.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `process.validate` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `processId` | texto | sí |
| `definicion` | cualquiera | sí |
| `warehouseCode` | texto (1 a 64 caracteres) | no |
| `baseVersion` | entero (≥ 0) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/process.validate
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "definicion": null
  }
}
```

## Consultas (solo lectura)

### `view.process_versions`

Historial de versiones de un proceso del sistema en un nivel (organización o almacén): estado, quién y cuándo, nota y avisos.

Solo lectura. Permiso: `view.processes`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `processId` | texto (2 a 60 caracteres) | sí |
| `warehouseCode` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.process_versions
Content-Type: application/json

{
  "input": {
    "processId": "texto"
  }
}
```

### `view.processes`

Procesos del sistema para el diseñador: de dónde sale cada uno (fábrica, organización o almacén), su versión publicada, si hay un borrador más nuevo, su definición editable, el catálogo de fábrica (qué es obligatorio, el orden mínimo y qué tiene efecto real) y la documentación con su diagrama.

Solo lectura. Permiso: `view.processes`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.processes
Content-Type: application/json

{
  "input": {}
}
```
