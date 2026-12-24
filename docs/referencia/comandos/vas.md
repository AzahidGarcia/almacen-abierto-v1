# Kits y servicios de valor agregado

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/vas.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 12 · Consultas: 4

## Comandos

### `kit.bom_set`

Define la lista de materiales de un kit. Si ya tenía una, se archiva y esta queda como versión nueva.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `kit.bom_set` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `kitSku` | texto (1 a 64 caracteres) | sí |
| `ownerCode` | texto (1 a 64 caracteres) | no |
| `note` | texto (hasta 300 caracteres) | no |
| `components` | lista de objetos (mínimo 1, máximo 200) | sí |
| `components[].sku` | texto (1 a 64 caracteres) | sí |
| `components[].qty` | número (> 0) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/kit.bom_set
Content-Type: application/json

{
  "input": {
    "kitSku": "SKU-001",
    "components": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Un kit controlado por serie no está soportado todavía: quita la serie al kit o captura las series de sus componentes.
- `invalid` (422): Un kit no puede llevarse a sí mismo como componente.
- `invalid` (422): … aparece dos veces: junta las cantidades en una sola línea.
- `invalid` (422): … lleva serie: su cantidad por kit debe ser entera.
- `invalid` (422): Ese kit ya es componente de uno de sus componentes: se formaría un ciclo.

### `kit.build`

Arma kits: consume de la estación los componentes de la lista de materiales y produce el kit. Cada consumo y cada producción es un movimiento inmutable.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `kit.build` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `workOrderId` | texto (formato uuid) | no |
| `warehouseCode` | texto (1 a 64 caracteres) | no |
| `woNumber` | texto (1 a 64 caracteres) | no |
| `qty` | número (> 0) | sí |
| `kitLotCode` | texto (1 a 64 caracteres) | no |
| `kitExpiryDate` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/kit.build
Content-Type: application/json

{
  "input": {
    "qty": 1
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Esta es una orden de desarmado: usa kit.unbuild.
- `invalid` (422): Los kits se arman en piezas enteras.
- `invalid` (422): La orden … es de … kits y ya se armaron ….
- `invalid` (422): El kit … se controla por lote: captura el lote del kit.
- `conflict` (409): No se puede armar: ….

### `kit.order_cancel`

Cancela una orden de armado aunque esté a medias: lo armado se queda, y los componentes que quedaron en la estación vuelven a disponible.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `kit.order_cancel` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `workOrderId` | texto (formato uuid) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |
| `returnToLocationCode` | texto (1 a 64 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/kit.order_cancel
Content-Type: application/json

{
  "input": {
    "workOrderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `kit.order_create`

Crea una orden de armado (kit) o desarmado (dekit) en una estación. Al armar, revisa que alcancen los componentes y lista los faltantes.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `kit.order_create` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `kitSku` | texto (1 a 64 caracteres) | sí |  |
| `ownerCode` | texto (1 a 64 caracteres) | no |  |
| `qty` | número (> 0) | sí |  |
| `stationLocationCode` | texto (1 a 64 caracteres) | sí |  |
| `kind` | uno de: `kit`, `dekit` | no | `"kit"` |
| `woNumber` | texto (1 a 64 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/kit.order_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "kitSku": "SKU-001",
    "qty": 1,
    "stationLocationCode": "A-01-01-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Los kits se arman o desarman en piezas enteras.
- `invalid` (422): … no tiene lista de materiales: defínela con kit.bom_set.
- `conflict` (409): Faltan componentes para armar … de …: ….

### `kit.stage`

Lleva un componente a la estación de armado. Queda retenido (no se asigna a pedidos). No acepta lotes retenidos por calidad.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `kit.stage` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `workOrderId` | texto (formato uuid) | no |
| `warehouseCode` | texto (1 a 64 caracteres) | no |
| `woNumber` | texto (1 a 64 caracteres) | no |
| `fromLocationCode` | texto (1 a 64 caracteres) | sí |
| `sku` | texto (1 a 64 caracteres) | sí |
| `qty` | número (> 0) | sí |
| `lotCode` | texto (1 a 64 caracteres) | no |
| `serial` | texto (1 a 64 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/kit.stage
Content-Type: application/json

{
  "input": {
    "fromLocationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): En un desarmado no se llevan componentes: se desarma el kit con kit.unbuild.
- `invalid` (422): … no es componente de la orden ….
- `invalid` (422): De … solo faltan … en la estación para esta orden.
- `conflict` (409): El lote … de … está retenido: no se puede usar en un kit. Toma otro lote.

### `kit.unbuild`

Desarma kits: consume el kit de su ubicación y produce sus componentes disponibles en la estación.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `kit.unbuild` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `workOrderId` | texto (formato uuid) | no |  |
| `warehouseCode` | texto (1 a 64 caracteres) | no |  |
| `woNumber` | texto (1 a 64 caracteres) | no |  |
| `fromLocationCode` | texto (1 a 64 caracteres) | sí |  |
| `qty` | número (> 0) | sí |  |
| `kitLotCode` | texto (1 a 64 caracteres) | no |  |
| `componentLots` | lista de objetos | no | `[]` |
| `componentLots[].sku` | texto (1 a 64 caracteres) | sí |  |
| `componentLots[].lotCode` | texto (1 a 64 caracteres) | sí |  |
| `componentLots[].expiryDate` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/kit.unbuild
Content-Type: application/json

{
  "input": {
    "fromLocationCode": "A-01-01-1",
    "qty": 1
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Esta es una orden de armado: usa kit.build.
- `invalid` (422): Los kits se desarman en piezas enteras.
- `invalid` (422): La orden … es de … kits y ya se desarmaron ….
- `invalid` (422): … se controla por lote: indica el lote del componente.

### `kit.unstage`

Regresa un componente de la estación a una ubicación, disponible otra vez (corrige un componente equivocado o sobrante).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `kit.unstage` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `workOrderId` | texto (formato uuid) | sí |
| `sku` | texto (1 a 64 caracteres) | sí |
| `qty` | número (> 0) | sí |
| `toLocationCode` | texto (1 a 64 caracteres) | sí |
| `lotCode` | texto (1 a 64 caracteres) | no |
| `serial` | texto (1 a 64 caracteres) | no |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/kit.unstage
Content-Type: application/json

{
  "input": {
    "workOrderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "toLocationCode": "B-02-03-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): … no es componente de la orden ….
- `invalid` (422): En la estación solo hay … de … de esta orden.

### `vas.apply_defaults`

Agrega a un pedido los servicios de valor agregado que su cliente pide siempre (ajuste vas.order_defaults).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `vas.apply_defaults` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `orderId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/vas.apply_defaults
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el pedido.
- `not_found` (404): No encontré la tarea de VAS.

### `vas.instruction_add`

Agrega un servicio de valor agregado a un pedido o a una de sus líneas (etiquetar, re-etiquetar, envolver para regalo, ensamble ligero). Bloquea el empaque hasta terminarlo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `vas.instruction_add` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `orderId` | texto (formato uuid) | sí |
| `lineNo` | entero (> 0) | no |
| `kind` | uno de: `label`, `relabel`, `gift_wrap`, `light_assembly`, `recondition`, `other` | sí |
| `instructions` | texto (3 a 500 caracteres) | sí |
| `qty` | número (> 0) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/vas.instruction_add
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "kind": "label",
    "instructions": "texto"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el pedido.
- `conflict` (409): El pedido … ya está …: no se le puede agregar VAS.
- `not_found` (404): No encontré la línea … del pedido ….
- `invalid` (422): La línea … es de … piezas.

### `vas.task_cancel`

Cancela una tarea de VAS (por ejemplo, el cliente ya no la quiere). Un reacondicionado no se cancela: se termina con su resultado.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `vas.task_cancel` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/vas.task_cancel
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La tarea de VAS ya está cerrada.
- `conflict` (409): Un reacondicionado no se cancela: termínalo como restock o scrap para que la pieza no quede retenida sin dueño.

### `vas.task_complete`

Registra lo terminado de una tarea de VAS. En un pedido solo se puede hacer VAS de lo ya surtido. Al reacondicionar, indica si queda apta (restock) o no (scrap).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `vas.task_complete` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |
| `qty` | número (> 0) | no |
| `note` | texto (hasta 300 caracteres) | no |
| `outcome` | uno de: `restock`, `scrap` | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/vas.task_complete
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La tarea de VAS ya está cerrada.
- `invalid` (422): Solo faltan … en esta tarea de VAS.
- `conflict` (409): Solo hay … piezas surtidas para este servicio: termina el surtido antes del VAS.
- `invalid` (422): Indica cómo quedó la pieza: restock (apta) o scrap (no sirve).

### `vas.task_start`

Tomas una tarea de VAS: queda asignada a ti y en proceso.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `vas.task_start` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/vas.task_start
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La tarea de VAS ya está cerrada.
- `conflict` (409): Esa tarea de VAS la tiene otra persona.

## Consultas (solo lectura)

### `view.kit_boms`

Listas de materiales vigentes de los kits.

Solo lectura. Permiso: `view.kit_boms`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.kit_boms
Content-Type: application/json

{
  "input": {}
}
```

### `view.vas_tasks`

Tareas de servicios de valor agregado (VAS) con su pedido y avance.

Solo lectura. Permiso: `view.vas_tasks`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `status` | uno de: `active`, `open`, `in_progress`, `done`, `cancelled` | no | `"active"` |
| `orderId` | texto (formato uuid) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.vas_tasks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.work_order`

Detalle de una orden de armado: componentes requeridos, en estación, consumidos y regresados.

Solo lectura. Permiso: `view.work_order`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `workOrderId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.work_order
Content-Type: application/json

{
  "input": {
    "workOrderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la orden de trabajo.

### `view.work_orders`

Órdenes de armado y desarmado de kits con su avance.

Solo lectura. Permiso: `view.work_orders`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `status` | uno de: `active`, `open`, `in_progress`, `done`, `cancelled` | no | `"active"` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.work_orders
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
