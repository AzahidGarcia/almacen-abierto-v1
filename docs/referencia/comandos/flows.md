# flows

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/flows.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 5 · Consultas: 5

## Comandos

### `flow.publish`

Publica una versión de un flujo de la pistola: desde ese momento la pistola la usa en ese almacén (o en toda la organización) y su documentación se regenera. Si hay avisos, hay que aceptarlos. Puede pedir aprobación (ajuste flows.publish_requires_approval).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `flow.publish` | puede pedirla | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `flowId` | texto (2 a 60 caracteres) | sí |  |
| `version` | entero (≥ 1) o exactamente "ultima" | sí |  |
| `warehouseCode` | texto (1 a 64 caracteres) | no |  |
| `aceptoAvisos` | sí/no | no | `false` |
| `nota` | texto (hasta 500 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/flow.publish
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "version": 1
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la versión … del flujo ….
- `conflict` (409): La versión … ya está publicada.
- `invalid` (422): Hay ${avisos.length === 1 ? 'un aviso' :

### `flow.rehearse`

Ensayo de un flujo: lo recorre con datos de prueba como la pistola y prueba el comando de destino sin guardar nada (dryRun). Dice qué pantallas se verían y qué contestaría el servidor.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `flow.validate` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `flowId` | texto (2 a 60 caracteres) | sí |  |
| `definicion` | cualquiera | sí |  |
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `valores` | objeto | no | `{}` |
| `taskId` | texto (formato uuid) | no |  |
| `setupId` | texto (formato uuid) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/flow.rehearse
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "definicion": null,
    "warehouseCode": "CEDIS"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la tarea de prueba.

### `flow.rollback`

Vuelve atrás un flujo de la pistola: publica otra vez una versión anterior (como versión nueva) o, sin versión, retira la publicada y la pistola vuelve al flujo de fábrica (o al de la organización). Puede pedir aprobación.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `flow.publish` | puede pedirla | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `flowId` | texto (2 a 60 caracteres) | sí |
| `warehouseCode` | texto (1 a 64 caracteres) | no |
| `toVersion` | entero (≥ 1) | no |
| `motivo` | texto (5 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/flow.rollback
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "motivo": "texto"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la versión … del flujo ….

### `flow.save_draft`

Guarda un flujo de la pistola como borrador (versión nueva). No se guarda si tiene errores; los avisos quedan anotados para revisarlos al publicar.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `flow.edit` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `flowId` | texto (2 a 60 caracteres) | sí |
| `definicion` | cualquiera | sí |
| `warehouseCode` | texto (1 a 64 caracteres) | no |
| `baseVersion` | entero (≥ 0) | no |
| `nota` | texto (hasta 500 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/flow.save_draft
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "definicion": null
  }
}
```

### `flow.validate`

Revisa un flujo de la pistola antes de guardarlo: campos del comando, pasos que no se alcanzan, tipos, escaneos físicos, cuenta de pasos, reglas y choques. Regresa los problemas y el diagrama. No guarda nada.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `flow.validate` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `flowId` | texto (2 a 60 caracteres) | sí |
| `definicion` | cualquiera | sí |
| `warehouseCode` | texto (1 a 64 caracteres) | no |
| `baseVersion` | entero (≥ 0) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/flow.validate
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "definicion": null
  }
}
```

## Consultas (solo lectura)

### `view.flow_catalog`

Lo que el Diseñador de flujos puede usar: comandos que se pueden llamar desde la pistola con sus campos, flujos de fábrica de los que se puede partir y reglas propias con su punto de enganche.

Solo lectura. Permiso: `view.flows`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.flow_catalog
Content-Type: application/json

{
  "input": {}
}
```

### `view.flow_doc`

Documentación del flujo que corre hoy en la pistola (organización o almacén): pantallas, notas y diagrama Mermaid generado con el mismo motor.

Solo lectura. Permiso: `view.flows`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `flowId` | texto (2 a 60 caracteres) | sí |
| `warehouseCode` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.flow_doc
Content-Type: application/json

{
  "input": {
    "flowId": "texto"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el flujo ….

### `view.flow_versions`

Historial de versiones de un flujo de la pistola en un nivel (organización o almacén): estado, quién y cuándo, nota y avisos.

Solo lectura. Permiso: `view.flows`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `flowId` | texto (2 a 60 caracteres) | sí |
| `warehouseCode` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.flow_versions
Content-Type: application/json

{
  "input": {
    "flowId": "texto"
  }
}
```

### `view.flows`

Flujos de la pistola para el Diseñador: de dónde sale cada uno (fábrica, organización o almacén), su versión publicada, si hay un borrador más nuevo y su definición editable.

Solo lectura. Permiso: `view.flows`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.flows
Content-Type: application/json

{
  "input": {}
}
```

### `view.rf_flows`

Pantallas RF disponibles para ti: el diseño publicado de tu almacén o de la organización y, si no hay, el de fábrica con su variante de Personalizar.

Solo lectura. Permiso: `me.view`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.rf_flows
Content-Type: application/json

{
  "input": {}
}
```
