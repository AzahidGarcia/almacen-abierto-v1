# Acomodo

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/inbound-putaway.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 5 · Consultas: 1

## Comandos

### `putaway.confirm`

Confirma el acomodo escaneando la ubicación destino. Si no es la sugerida, pide motivo y valida que sirva.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `putaway.confirm` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |
| `toLocationCode` | texto (1 a 64 caracteres) | sí |
| `qty` | número (> 0) | no |
| `overrideReason` | texto (al menos 3 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/putaway.confirm
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "toLocationCode": "B-02-03-1"
  }
}
```

### `putaway.confirm_lpn`

Acomoda una tarima completa (LPN) de un escaneo: todas sus tareas de acomodo a la misma ubicación.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `putaway.confirm` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `lpnCode` | texto (1 a 64 caracteres) | sí |
| `toLocationCode` | texto (1 a 64 caracteres) | sí |
| `overrideReason` | texto (al menos 3 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/putaway.confirm_lpn
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "toLocationCode": "B-02-03-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la tarima ….
- `conflict` (409): La tarima … no tiene acomodo pendiente.

### `putaway.pause`

Deja una tarea de acomodo a medias (fin de turno, equipo descompuesto): queda libre para que otra persona termine lo que falta.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `putaway.confirm` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/putaway.pause
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Esa tarea no es de acomodo.

### `putaway.report_full`

El operador avisa que la ubicación sugerida está llena, ocupada o dañada: se sugiere otra y queda registrado.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `putaway.confirm` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |
| `reason` | uno de: `full`, `occupied`, `blocked`, `damaged`, `other` | sí |
| `note` | texto (hasta 300 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/putaway.report_full
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "full"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Esa tarea no es de acomodo.

### `receipt.release_putaway`

El supervisor revisa la vista previa del acomodo, cambia destinos si quiere y lo libera para que se trabaje.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `receipt.release_putaway` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `receiptId` | texto (formato uuid) | sí |  |
| `changes` | lista de objetos (máximo 500) | no | `[]` |
| `changes[].taskId` | texto (formato uuid) | sí |  |
| `changes[].toLocationCode` | texto (1 a 64 caracteres) | sí |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/receipt.release_putaway
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la recepción.
- `not_found` (404): No encontré esa tarea de acomodo en la recepción.
- `invalid` (422): … es de tipo …; para esta mercancía sirve: ….

## Consultas (solo lectura)

### `view.putaway_preview`

Vista previa del acomodo: a dónde iría cada cosa de una recepción (o de un documento antes de recibirlo) y por qué.

Solo lectura. Permiso: `view.putaway_preview`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `receiptId` | texto (formato uuid) | no |
| `asnId` | texto (formato uuid) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.putaway_preview
Content-Type: application/json

{
  "input": {}
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Indica la recepción o el documento.
