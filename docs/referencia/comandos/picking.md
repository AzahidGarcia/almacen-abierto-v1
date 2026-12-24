# Surtido

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/picking.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 12 · Consultas: 3

## Comandos

### `order.customer_policy_set`

Define lo que acepta un cliente: porcentaje de sobre-surtido, decisión ante faltante y si acepta sustitutos. Vacío = se usa el ajuste general.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `order.customer_policy_set` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `customerCode` | texto (1 a 64 caracteres) | sí |
| `acceptOverShipPct` | número (≥ 0, ≤ 100) o vacío (null) | no |
| `shortageAction` | uno de: `ship_partial`, `backorder`, `cancel_line` o vacío (null) | no |
| `allowSubstitution` | sí/no o vacío (null) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/order.customer_policy_set
Content-Type: application/json

{
  "input": {
    "customerCode": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el cliente "…".

### `order.release`

Liberación continua sin ola: toma los pedidos abiertos por prioridad, asigna inventario y crea sus tareas de surtido de inmediato.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `order.release` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `stagingLocationCode` | texto (1 a 64 caracteres) | sí |  |
| `orderNumbers` | lista de texto (1 a 64 caracteres) | no |  |
| `ownerCode` | texto (1 a 64 caracteres) | no |  |
| `maxOrders` | entero (≥ 1, ≤ 500) | no | `20` |
| `pickMethod` | uno de: `discrete`, `batch`, `zone` | no | `"discrete"` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/order.release
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "stagingLocationCode": "A-01-01-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): … no es una ubicación de preparación o embarque.
- `invalid` (422): No hay pedidos por liberar.

### `order.resolve_shortage`

Resuelve las líneas de un pedido que no alcanzaron inventario: intenta asignar otra vez y, a lo que siga faltando, aplica la decisión (embarcar parcial, backorder o cancelar la línea).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `order.resolve_shortage` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `orderId` | texto (formato uuid) | sí |  |
| `action` | uno de: `ship_partial`, `backorder`, `cancel_line` | no |  |
| `reason` | texto (3 a 200 caracteres) | no | `"Faltante de inventario"` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/order.resolve_shortage
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `order.substitute_set`

Registra (o archiva) un sustituto permitido para un artículo, opcionalmente solo para un cliente.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `order.substitute_set` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `sku` | texto (1 a 64 caracteres) | sí |  |
| `substituteSku` | texto (1 a 64 caracteres) | sí |  |
| `customerCode` | texto (1 a 64 caracteres) | no |  |
| `ratio` | número (> 0) | no | `1` |
| `priority` | entero (≥ 1, ≤ 99) | no | `1` |
| `archive` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/order.substitute_set
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "substituteSku": "SKU-001"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Un artículo no puede ser sustituto de sí mismo.
- `not_found` (404): No encontré el cliente "…".

### `pick.damaged`

Artículo dañado en la ubicación: lo pasa a estado dañado (mismo lugar, para que calidad decida), libera esa parte y la reasigna de otro inventario.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `pick.damaged` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |
| `locationCode` | texto (1 a 64 caracteres) | sí |
| `sku` | texto (1 a 64 caracteres) | sí |
| `damagedQty` | número (> 0) | sí |
| `reason` | texto (3 a 200 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/pick.damaged
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "damagedQty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Reporta el daño en la ubicación de la tarea (…).
- `invalid` (422): Ese no es el artículo de la tarea.

### `pick.from_alternate`

Surte de una ubicación distinta a la asignada (con motivo): pasa la reserva a esa ubicación y confirma el surtido.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `pick.from_alternate` | no | no | no | core → plugin |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |
| `locationCode` | texto (1 a 64 caracteres) | sí |
| `sku` | texto (1 a 64 caracteres) | sí |
| `qty` | número (> 0) | sí |
| `reason` | texto (3 a 200 caracteres) | sí |
| `containerCode` | texto (1 a 64 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/pick.from_alternate
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Esa es la ubicación asignada: usa el surtido normal.
- `invalid` (422): Ese no es el artículo de la tarea.
- `invalid` (422): Solo faltan … por surtir en esta tarea.
- `conflict` (409): No hay … disponible… en ….

### `pick.location_empty`

El surtidor llega y la ubicación está vacía: crea conteo de la ubicación, reasigna desde otra ubicación esta tarea y las demás que apuntaban ahí, y si ya no hay aplica la decisión ante faltante.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `pick.location_empty` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `taskId` | texto (formato uuid) | sí |  |
| `locationCode` | texto (1 a 64 caracteres) | sí |  |
| `reason` | texto (3 a 200 caracteres) | no | `"Ubicación vacía al surtir"` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/pick.location_empty
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Confirma vacía la ubicación de la tarea (…), no otra.

### `pick.substitute`

Surte un artículo sustituto registrado cuando falta el original, si el dueño y el cliente lo permiten. El original queda cubierto en la línea y el sustituto va en una línea nueva ligada.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `pick.substitute` | no | no | no | core → plugin |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |
| `locationCode` | texto (1 a 64 caracteres) | sí |
| `sku` | texto (1 a 64 caracteres) | sí |
| `qty` | número (> 0) | sí |
| `lotCode` | texto (1 a 64 caracteres) | no |
| `reason` | texto (3 a 200 caracteres) | sí |
| `containerCode` | texto (1 a 64 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/pick.substitute
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Ese es el artículo original: usa el surtido normal.
- `invalid` (422): Esta tarea junta varios pedidos: sustituye desde la tarea de un solo pedido.
- `invalid` (422): … no está registrado como sustituto permitido de este artículo.
- `invalid` (422): El sustituto debe ser del mismo dueño de inventario.
- `invalid` (422): Con … del sustituto cubres … y solo faltan ….
- `not_found` (404): No encontré el lote … del sustituto.
- `conflict` (409): El lote … está retenido.
- `invalid` (422): El sustituto se controla por lote: escanea el lote.
- `conflict` (409): En … no hay … libres de ….
- `conflict` (409): El inventario de … lo acaba de tomar otro pedido.

### `pick.undo`

Deshace un surtido (por error del surtidor): regresa la cantidad de preparación a su ubicación con un movimiento de reversa auditado y la tarea vuelve a quedar pendiente.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `pick.undo` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |
| `qty` | número (> 0) | sí |
| `reason` | texto (3 a 200 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/pick.undo
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Esa tarea no es de surtido.
- `forbidden` (403): Esa tarea la surtió otra persona: pide a un supervisor que la deshaga.
- `invalid` (422): Solo se han surtido … en esta tarea.
- `conflict` (409): El pedido ya se embarcó: registra una devolución.
- `conflict` (409): Esa cantidad ya está empacada: primero sácala de la caja (desempacar) y luego deshaz el surtido.
- `conflict` (409): No se pudo volver a reservar el inventario regresado.
- `conflict` (409): Solo se pueden deshacer …: lo demás ya no está en preparación.

### `wave.cancel`

Cancela o desarma una ola: libera reservas, cancela sus tareas pendientes, regresa lo ya surtido con tareas de reacomodo y deja los pedidos libres para otra ola.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `wave.cancel` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `waveId` | texto (formato uuid) | sí |
| `reason` | texto (3 a 200 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/wave.cancel
Content-Type: application/json

{
  "input": {
    "waveId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la ola.
- `conflict` (409): La ola ya está cancelada.

### `wave.preview`

Vista previa de una ola antes de liberarla: pedidos, líneas, unidades, faltantes previstos y tareas por zona. Simula la planeación y la liberación y deshace todo; no cambia nada.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `wave.preview` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `waveId` | texto (formato uuid) | no |
| `warehouseCode` | texto (1 a 64 caracteres) | no |
| `templateCode` | texto (1 a 64 caracteres) | no |
| `stagingLocationCode` | texto (1 a 64 caracteres) | no |
| `pickMethod` | uno de: `discrete`, `batch`, `zone`, `zone_pass`, `cluster` | no |
| `orderNumbers` | lista de texto (1 a 64 caracteres) | no |
| `ownerCode` | texto (1 a 64 caracteres) | no |
| `customerCode` | texto (1 a 64 caracteres) | no |
| `carrierCode` | texto (1 a 64 caracteres) | no |
| `maxOrders` | entero (≥ 1, ≤ 5000) | no |
| `maxPriority` | entero (≥ 1, ≤ 99) | no |
| `cutoffTime` | texto (patrón `^\d{2}:\d{2}$`) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/wave.preview
Content-Type: application/json

{
  "input": {}
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la ola.
- `invalid` (422): Indica la ola o el almacén.
- `conflict` (409): La ola está …: la vista previa es para olas planeadas.

### `wave.template_set`

Crea o actualiza una plantilla de ola: criterios guardados (dueño, cliente, transportista, prioridad, días, hora de corte), método y ubicación de preparación.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `wave.template_set` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `code` | texto (1 a 64 caracteres) | sí |  |
| `name` | texto (1 a 80 caracteres) | sí |  |
| `pickMethod` | uno de: `discrete`, `batch`, `zone`, `zone_pass`, `cluster` | no | `"discrete"` |
| `stagingLocationCode` | texto (1 a 64 caracteres) | sí |  |
| `ownerCode` | texto (1 a 64 caracteres) | no |  |
| `customerCode` | texto (1 a 64 caracteres) | no |  |
| `carrierCode` | texto (1 a 64 caracteres) | no |  |
| `maxOrders` | entero (≥ 1, ≤ 5000) | no | `100` |
| `maxPriority` | entero (≥ 1, ≤ 99) | no |  |
| `shipWithinDays` | entero (≥ 0, ≤ 365) | no |  |
| `cutoffTime` | texto (patrón `^\d{2}:\d{2}$`) | no |  |
| `clusterSize` | entero (≥ 1, ≤ 50) | no | `6` |
| `replenishFirst` | sí/no | no | `false` |
| `archive` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/wave.template_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "stagingLocationCode": "A-01-01-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): … no es una ubicación de preparación o embarque.
- `not_found` (404): No encontré el … "…".

## Consultas (solo lectura)

### `view.substitutes`

Sustitutos permitidos por artículo (y cliente).

Solo lectura. Permiso: `view.substitutes`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `sku` | texto (1 a 64 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.substitutes
Content-Type: application/json

{
  "input": {}
}
```

### `view.wave_detail`

Detalle de una ola: pedidos, faltantes, tareas por zona y excepciones de surtido.

Solo lectura. Permiso: `view.wave_detail`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `waveId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.wave_detail
Content-Type: application/json

{
  "input": {
    "waveId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la ola.

### `view.wave_templates`

Plantillas de ola de un almacén.

Solo lectura. Permiso: `view.wave_templates`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.wave_templates
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
