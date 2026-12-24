# Salidas: pedidos y olas

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/outbound.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 14 · Consultas: 4

## Comandos

### `label.print`

Imprime la etiqueta de una caja en una impresora registrada.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `label.print` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `containerId` | texto (formato uuid) | sí |
| `printerCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/label.print
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "printerCode": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la caja.
- `invalid` (422): La etiqueta no es válida: …
- `not_found` (404): No encontré la impresora "…".

### `order.allocate`

Reserva inventario para un pedido según la estrategia configurada.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `order.allocate` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `orderId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/order.allocate
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `order.cancel`

Cancela un pedido no embarcado: libera reservas y tareas; lo ya surtido regresa a su ubicación con tareas de reacomodo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `order.cancel` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `orderId` | texto (formato uuid) | sí |
| `reason` | texto (al menos 3 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/order.cancel
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El pedido ya está ….

### `order.create`

Registra un pedido de salida.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `order.create` | no | no | sí, paso 70: Pedidos de salida | core |

| Campo | Tipo | Obligatorio | Por defecto | Descripción |
|---|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |  |
| `orderNumber` | texto (1 a 64 caracteres) | sí |  |  |
| `ownerCode` | texto (1 a 64 caracteres) | no |  |  |
| `customerCode` | texto (1 a 64 caracteres) | no |  |  |
| `carrierCode` | texto (1 a 64 caracteres) | no |  |  |
| `shipTo` | objeto | no | `{}` |  |
| `shipTo.name` | texto (hasta 200 caracteres) | no |  |  |
| `shipTo.contact` | texto (hasta 200 caracteres) | no |  |  |
| `shipTo.phone` | texto (hasta 200 caracteres) | no |  |  |
| `shipTo.street` | texto (hasta 200 caracteres) | no |  |  |
| `shipTo.city` | texto (hasta 200 caracteres) | no |  |  |
| `shipTo.state` | texto (hasta 200 caracteres) | no |  |  |
| `shipTo.postalCode` | texto (hasta 200 caracteres) | no |  |  |
| `shipTo.country` | texto (hasta 200 caracteres) | no |  |  |
| `shipTo.reference` | texto (hasta 200 caracteres) | no |  |  |
| `priority` | entero (≥ 1, ≤ 99) | no | `50` |  |
| `requestedShipDate` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | no |  |  |
| `lines` | lista de objetos (mínimo 1, máximo 5000) | sí |  |  |
| `lines[].lineNo` | entero (> 0) | no |  |  |
| `lines[].sku` | texto (1 a 64 caracteres) | sí |  |  |
| `lines[].qty` | número (> 0) | sí |  |  |
| `lines[].lotCode` | texto (1 a 64 caracteres) | no |  |  |
| `lines[].customFields` | objeto | no |  | Campos personalizados de línea de pedido: { "codigo": valor }. Se definen en Campos personalizados. |
| `customFields` | objeto | no |  | Campos personalizados de pedido de salida: { "codigo": valor }. Se definen en Campos personalizados. |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/order.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "orderNumber": "DOC-1001",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el … "…".

### `pack.add`

Mete a la caja lo escaneado; valida que sea del pedido y que ya esté surtido. Con empaque pieza por pieza, cada escaneo es una pieza.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `pack.add` | no | no | no | core → plugin |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `containerId` | texto (formato uuid) | sí |  |
| `sku` | texto (1 a 64 caracteres) | sí |  |
| `qty` | número (> 0) | no | `1` |
| `lotCode` | texto (1 a 64 caracteres) | no |  |
| `serial` | texto (1 a 64 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/pack.add
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la caja.
- `conflict` (409): La caja ya está cerrada.
- `invalid` (422): Empaque pieza por pieza: escanea cada pieza, sin capturar cantidad.

### `pack.close`

Cierra la caja. Si se captura el peso, se compara contra el esperado (artículos + caja) con la tolerancia configurada.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `pack.close` | no | no | no | core → plugin |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `containerId` | texto (formato uuid) | sí |
| `weightKg` | número (> 0) | no |
| `heightCm` | número (> 0) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/pack.close
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la caja.
- `conflict` (409): La caja … no está abierta.
- `invalid` (422): La caja está vacía.

### `pack.open`

Abre una caja o tarima para empacar un pedido. Una caja puede ir encima de una tarima del mismo pedido.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `pack.open` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `orderId` | texto (formato uuid) | sí |  |
| `containerCode` | texto (1 a 64 caracteres) | no |  |
| `kind` | uno de: `box`, `pallet` | no | `"box"` |
| `cartonTypeCode` | texto (1 a 64 caracteres) | no |  |
| `parentContainerCode` | texto (1 a 64 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/pack.open
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): Primero hay que surtir el pedido.
- `not_found` (404): No encontré el tipo de caja "…".
- `invalid` (422): Una tarima no va encima de otra.

### `pick.confirm`

Confirma lo surtido escaneando ubicación y artículo; lo mueve a la zona de preparación. Acepta otro lote si cumple la estrategia y sobre-surtido dentro de la tolerancia.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `pick.confirm` | no | no | no | core → plugin |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |
| `locationCode` | texto (1 a 64 caracteres) | sí |
| `sku` | texto (1 a 64 caracteres) | sí |
| `qty` | número (> 0) | sí |
| `lotCode` | texto (1 a 64 caracteres) | no |
| `serial` | texto (1 a 64 caracteres) | no |
| `rotationOverrideReason` | texto (5 a 300 caracteres) | no |
| `actualWeightKg` | número (> 0) | no |
| `containerCode` | texto (1 a 64 caracteres) | no |
| `confirmOverPick` | sí/no | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/pick.confirm
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

### `pick.short`

Reporta faltante en surtido: toma lo que hay, libera lo demás, pide conteo de la ubicación, busca otra ubicación y, si ya no hay, aplica la decisión ante faltante.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `pick.short` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |
| `locationCode` | texto (1 a 64 caracteres) | sí |
| `sku` | texto (1 a 64 caracteres) | sí |
| `foundQty` | número (≥ 0) | sí |
| `lotCode` | texto (1 a 64 caracteres) | no |
| `reason` | texto (al menos 3 caracteres) | sí |
| `actualWeightKg` | número (> 0) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/pick.short
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "foundQty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Esa tarea no es de surtido.
- `invalid` (422): Escaneaste otra ubicación: reporta el faltante en la ubicación que indica la tarea.

### `printer.register`

Registra una impresora de etiquetas en red (ZPL, puerto 9100).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `printer.register` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `code` | texto (1 a 64 caracteres) | sí |  |
| `name` | texto (al menos 1 caracteres) | sí |  |
| `host` | texto (patrón `^[A-Za-z0-9.-]+$`) | sí |  |
| `port` | entero (≥ 1, ≤ 65535) | no | `9100` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/printer.register
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "host": "texto"
  }
}
```

### `return.receive`

Recibe una devolución de cliente y decide su destino: reacomodar, cuarentena o dañado.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `return.receive` | no | no | no | core → plugin |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `locationCode` | texto (1 a 64 caracteres) | sí |
| `sku` | texto (1 a 64 caracteres) | sí |
| `qty` | número (> 0) | sí |
| `disposition` | uno de: `restock`, `quarantine`, `damaged` | sí |
| `reason` | texto (al menos 3 caracteres) | sí |
| `orderNumber` | texto (1 a 64 caracteres) | no |
| `lotCode` | texto (1 a 64 caracteres) | no |
| `expiryDate` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | no |
| `serial` | texto (1 a 64 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/return.receive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "disposition": "restock",
    "reason": "Nota de ejemplo"
  }
}
```

### `shipment.ship`

Embarca pedidos surtidos: saca el inventario del almacén y avisa por evento (por ejemplo EDI 945).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `shipment.ship` | no | no | no | core → plugin |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `orderIds` | lista de texto (formato uuid) (mínimo 1, máximo 500) | sí |  |
| `carrierCode` | texto (1 a 64 caracteres) | no |  |
| `trackingNumber` | texto (hasta 100 caracteres) | no |  |
| `allowPartial` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/shipment.ship
Content-Type: application/json

{
  "input": {
    "orderIds": [
      "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
    ]
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el transportista "…".
- `invalid` (422): Todos los pedidos de un embarque deben ser del mismo almacén.
- `conflict` (409): El pedido … está …: no hay nada surtido para embarcar.
- `conflict` (409): El pedido … no está completo. Usa "embarque parcial" si así lo acordaron.
- `conflict` (409): El pedido … tiene producto sin empacar o cajas abiertas.

### `wave.plan`

Agrupa pedidos abiertos en una ola según criterios o una plantilla de ola. Para ver antes qué saldría, usa wave.preview.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `wave.plan` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `templateCode` | texto (1 a 64 caracteres) | no |
| `stagingLocationCode` | texto (1 a 64 caracteres) | no |
| `pickMethod` | uno de: `discrete`, `batch`, `zone`, `zone_pass`, `cluster` | no |
| `orderNumbers` | lista de texto (1 a 64 caracteres) | no |
| `ownerCode` | texto (1 a 64 caracteres) | no |
| `customerCode` | texto (1 a 64 caracteres) | no |
| `carrierCode` | texto (1 a 64 caracteres) | no |
| `shipBy` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | no |
| `maxOrders` | entero (≥ 1, ≤ 5000) | no |
| `maxPriority` | entero (≥ 1, ≤ 99) | no |
| `cutoffTime` | texto (patrón `^\d{2}:\d{2}$`) | no |
| `clusterSize` | entero (≥ 1, ≤ 50) | no |
| `replenishFirst` | sí/no | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/wave.plan
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la plantilla de ola "…".
- `invalid` (422): Indica la ubicación de preparación o una plantilla de ola.
- `invalid` (422): … no es una ubicación de preparación o embarque.
- `invalid` (422): No hay pedidos que cumplan esos criterios.

### `wave.release`

Libera una ola: asigna inventario y crea las tareas de surtido en orden de recorrido. Si la ola pide reabasto previo, primero crea las tareas de reabasto y espera a que se terminen.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `wave.release` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `waveId` | texto (formato uuid) | sí |  |
| `ignoreReplenishment` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/wave.release
Content-Type: application/json

{
  "input": {
    "waveId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la ola.
- `conflict` (409): La ola está ….
- `conflict` (409): La ola espera … tareas de reabasto. Termínalas, o libera sin esperar el reabasto.
- `invalid` (422): Esa tarea no es de surtido.
- `invalid` (422): Escaneaste otra ubicación (…): ve a …, que es la que indica la tarea.
- `invalid` (422): Ese no es el artículo de la tarea: escaneaste … y la tarea pide ….
- `invalid` (422): Esa pieza va en el contenedor …${tote.position ?
- `conflict` (409): El contenedor … ya no está abierto.
- `invalid` (422): Solo faltan … por surtir en esta tarea.
- `invalid` (422): Solo faltan … por surtir y la tolerancia de sobre-surtido es …: regresa el excedente a la ubicación.
- `invalid` (422): Capturaste … y solo faltan …. Si de verdad tomaste de más, confirma el sobre-surtido.
- `invalid` (422): Escanea la serie … indicada en la tarea.

## Consultas (solo lectura)

### `view.label`

Etiqueta de una caja en ZPL (impresoras Zebra) o datos para imprimir en PDF desde el navegador.

Solo lectura. Permiso: `view.label`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `containerId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.label
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la caja.

### `view.order`

Detalle de un pedido con líneas, asignaciones y cajas.

Solo lectura. Permiso: `view.order`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `orderId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.order
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el pedido.

### `view.orders`

Pedidos de salida con su avance.

Solo lectura. Permiso: `view.orders`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `status` | texto | no |  |
| `search` | texto | no |  |
| `limit` | entero (≤ 2000) | no | `300` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.orders
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.waves`

Olas de surtido con avance.

Solo lectura. Permiso: `view.waves`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.waves
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
