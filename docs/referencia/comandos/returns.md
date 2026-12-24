# Devoluciones y RTV

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/returns.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 14 · Consultas: 5

## Comandos

### `disposal.create`

Destruye inventario dañado, en cuarentena o retenido. Siempre pide aprobación de otra persona y deja evidencia (método, testigo y folio).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `disposal.create` | puede pedirla | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `locationCode` | texto (1 a 64 caracteres) | sí |
| `sku` | texto (1 a 64 caracteres) | sí |
| `ownerCode` | texto (1 a 64 caracteres) | no |
| `qty` | número (> 0) | sí |
| `status` | uno de: `available`, `quarantine`, `damaged`, `hold` | sí |
| `lotCode` | texto (1 a 64 caracteres) | no |
| `serial` | texto (1 a 64 caracteres) | no |
| `reason` | texto (3 a 300 caracteres) | sí |
| `evidence` | objeto | sí |
| `evidence.method` | texto (3 a 100 caracteres) | sí |
| `evidence.witness` | texto (3 a 100 caracteres) | sí |
| `evidence.reference` | texto (3 a 200 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/disposal.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "status": "available",
    "reason": "Nota de ejemplo",
    "evidence": {
      "method": "texto",
      "witness": "texto",
      "reference": "texto"
    }
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la orden de devolución a proveedor.

### `rma.cancel`

Cancela una RMA de la que todavía no se ha recibido nada.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `rma.cancel` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `rmaId` | texto (formato uuid) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rma.cancel
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La RMA … ya está ….
- `conflict` (409): Ya se recibió mercancía de esta RMA: ciérrala en lugar de cancelarla.

### `rma.close`

Cierra una RMA aunque falte mercancía por llegar. No se puede cerrar con piezas sin inspeccionar. Emite el resultado para reembolso.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `rma.close` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `rmaId` | texto (formato uuid) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rma.close
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La RMA … ya está ….
- `conflict` (409): Quedan … piezas sin inspeccionar en la RMA …: inspecciónalas antes de cerrar.

### `rma.create`

Autoriza una devolución de cliente (RMA) contra su pedido original: artículos, cantidades y motivo. Fuera del plazo de devolución pide aprobación.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `rma.create` | puede pedirla | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `rmaNumber` | texto (1 a 64 caracteres) | no |
| `ownerCode` | texto (1 a 64 caracteres) | no |
| `orderNumber` | texto (1 a 64 caracteres) | no |
| `customerCode` | texto (1 a 64 caracteres) | no |
| `reason` | texto (3 a 300 caracteres) | sí |
| `lines` | lista de objetos (mínimo 1, máximo 500) | sí |
| `lines[].sku` | texto (1 a 64 caracteres) | sí |
| `lines[].qty` | número (> 0) | sí |
| `lines[].reasonCode` | texto (hasta 40 caracteres) | no |
| `lines[].serial` | texto (1 a 64 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rma.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "reason": "Nota de ejemplo",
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

- `invalid` (422): Indica el pedido original: este almacén solo autoriza devoluciones de pedidos embarcados.
- `conflict` (409): El pedido … está …: solo se devuelve lo que ya se embarcó.
- `not_found` (404): No encontré el cliente "…".
- `invalid` (422): …: con serie, cada línea autoriza una pieza.
- `invalid` (422): … no viene en el pedido ….
- `invalid` (422): Del pedido … solo se pueden autorizar … de … (se embarcaron …).
- `invalid` (422): La serie … no salió en el pedido ….

### `rma.extend`

Extiende la vigencia de una RMA vencida o por vencer (queda en auditoría quién y por qué).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `rma.extend` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `rmaId` | texto (formato uuid) | sí |
| `validUntil` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rma.extend
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "validUntil": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La RMA … ya está ….

### `rma.inspect`

Decide el destino de piezas devueltas: reacomodar a disponible, reacondicionar (crea trabajo de VAS), devolver al proveedor, destruir (con evidencia y aprobación de otra persona) o dejar en cuarentena.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `rma.inspect` | puede pedirla | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `receiptLineId` | texto (formato uuid) | no |
| `warehouseCode` | texto (1 a 64 caracteres) | no |
| `rmaNumber` | texto (1 a 64 caracteres) | no |
| `sku` | texto (1 a 64 caracteres) | no |
| `lotCode` | texto (1 a 64 caracteres) | no |
| `serial` | texto (1 a 64 caracteres) | no |
| `qty` | número (> 0) | sí |
| `disposition` | uno de: `restock`, `recondition`, `rtv`, `destroy`, `quarantine` | sí |
| `reason` | texto (hasta 300 caracteres) | no |
| `toLocationCode` | texto (1 a 64 caracteres) | no |
| `instructions` | texto (hasta 500 caracteres) | no |
| `evidence` | objeto | no |
| `evidence.method` | texto (3 a 100 caracteres) | sí |
| `evidence.witness` | texto (3 a 100 caracteres) | sí |
| `evidence.reference` | texto (3 a 200 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rma.inspect
Content-Type: application/json

{
  "input": {
    "qty": 1,
    "disposition": "restock"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Solo quedan … piezas por inspeccionar en esa línea.
- `conflict` (409): La RMA … está cancelada.
- `conflict` (409): La pieza llegó dañada: no puede volver a disponible. Reacondiciónala, devuélvela al proveedor o destrúyela.
- `conflict` (409): El lote está vencido: no puede volver a disponible. Devuélvelo al proveedor o destrúyelo.
- `conflict` (409): Es una serie que no salió de este almacén: queda en cuarentena hasta investigarla.
- `conflict` (409): El lote está retenido: no puede volver a disponible hasta que lo liberen.
- `conflict` (409): Este artículo no se reacomoda con el empaque abierto (ajuste del almacén). Reacondiciónalo o destrúyelo.
- `invalid` (422): Para destruir hay que dejar evidencia: método, testigo y folio de acta o foto.
- `invalid` (422): Indica el motivo de la destrucción.
- `not_found` (404): No encontré la línea de devolución.
- `invalid` (422): Indica la línea de devolución, o el almacén, la RMA y el artículo.
- `not_found` (404): No encontré piezas de … pendientes de inspeccionar en la RMA ….

### `rma.receive_close`

Termina la recepción de una devolución (la RMA sigue abierta si falta mercancía o inspección).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `rma.receive_close` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `returnReceiptId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rma.receive_close
Content-Type: application/json

{
  "input": {
    "returnReceiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): Esa recepción de devolución ya está cerrada.

### `rma.receive_line`

Recibe una pieza o cantidad devuelta contra la RMA. Valida artículo, cantidad, serie y caducidad; queda en cuarentena hasta inspeccionarla.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `rma.receive_line` | no | no | no | core → plugin |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `returnReceiptId` | texto (formato uuid) | sí |  |
| `sku` | texto (1 a 64 caracteres) | sí |  |
| `qty` | número (> 0) | sí |  |
| `lotCode` | texto (1 a 64 caracteres) | no |  |
| `expiryDate` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | no |  |
| `serial` | texto (1 a 64 caracteres) | no |  |
| `condition` | uno de: `good`, `opened`, `damaged` | no | `"good"` |
| `note` | texto (hasta 300 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rma.receive_line
Content-Type: application/json

{
  "input": {
    "returnReceiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): Esa recepción de devolución ya está cerrada.
- `invalid` (422): … se controla por lote: captura el lote de la pieza devuelta.
- `invalid` (422): … se controla por serie: escanea la serie de la pieza devuelta.
- `invalid` (422): Con número de serie, se recibe una pieza a la vez.
- `invalid` (422): … no está autorizado en la RMA …. Sepáralo y pide que corrijan la RMA.
- `invalid` (422): La RMA … autoriza … más de … y se intentan recibir …. Recibe solo lo autorizado y separa el resto.
- `invalid` (422): La serie … no es la autorizada en la RMA ….
- `conflict` (409): …. No se recibe: sepárala y repórtala.

### `rma.receive_open`

Abre la recepción de una devolución en la mesa o andén de devoluciones, escaneando la RMA. Sin RMA, solo si el almacén lo permite.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `rma.receive_open` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `locationCode` | texto (1 a 64 caracteres) | sí |
| `rmaNumber` | texto (1 a 64 caracteres) | no |
| `ownerCode` | texto (1 a 64 caracteres) | no |
| `orderNumber` | texto (1 a 64 caracteres) | no |
| `reason` | texto (3 a 300 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rma.receive_open
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): … no es una ubicación de devoluciones, recepción o cuarentena.
- `conflict` (409): Esta devolución no tiene RMA y el almacén no recibe devoluciones sin autorización. Pide que se cree la RMA o rechaza la entrega.

### `rtv.cancel`

Cancela una devolución a proveedor; si ya se surtió algo, lo regresa a la ubicación indicada con su mismo estado.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `rtv.cancel` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `rtvId` | texto (formato uuid) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |
| `returnToLocationCode` | texto (1 a 64 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rtv.cancel
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La devolución … ya está ….
- `invalid` (422): Ya se surtió parte de esta devolución: indica a qué ubicación regresarla.

### `rtv.create`

Crea una orden de devolución a proveedor con lo que se le regresa (por defecto se toma de cuarentena, dañado o retenido).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `rtv.create` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `supplierCode` | texto (1 a 64 caracteres) | sí |
| `ownerCode` | texto (1 a 64 caracteres) | no |
| `rtvNumber` | texto (1 a 64 caracteres) | no |
| `vendorAuth` | texto (hasta 64 caracteres) | no |
| `reason` | texto (3 a 300 caracteres) | sí |
| `lines` | lista de objetos (mínimo 1, máximo 500) | sí |
| `lines[].sku` | texto (1 a 64 caracteres) | sí |
| `lines[].qty` | número (> 0) | sí |
| `lines[].lotCode` | texto (1 a 64 caracteres) | no |
| `lines[].serial` | texto (1 a 64 caracteres) | no |
| `lines[].fromStatuses` | lista de uno de: `available`, `quarantine`, `damaged`, `hold` (mínimo 1) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rtv.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "supplierCode": "CODIGO-1",
    "reason": "Nota de ejemplo",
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

- `not_found` (404): No encontré el proveedor "…".

### `rtv.pick`

Surte lo que se devuelve al proveedor desde su ubicación (cuarentena, dañado o retenido) a la mesa de embarque. Conserva su estado: nunca se mezcla con disponible.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `rtv.pick` | no | no | no | core → plugin |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `rtvId` | texto (formato uuid) | sí |
| `locationCode` | texto (1 a 64 caracteres) | sí |
| `sku` | texto (1 a 64 caracteres) | sí |
| `qty` | número (> 0) | sí |
| `lotCode` | texto (1 a 64 caracteres) | no |
| `serial` | texto (1 a 64 caracteres) | no |
| `stagingLocationCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rtv.pick
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "stagingLocationCode": "A-01-01-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La devolución … está ….
- `invalid` (422): … no es una ubicación de preparación o embarque.
- `invalid` (422): … no está pendiente en la devolución ….
- `invalid` (422): El lote o la serie escaneados no son los de la devolución ….
- `invalid` (422): Solo faltan … de … en esta devolución.
- `conflict` (409): En … no hay … de … en … para devolver.

### `rtv.ship`

Embarca la devolución al proveedor: saca del almacén lo surtido y emite "rtv.shipped" para que compras reclame la nota de crédito.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `rtv.ship` | no | no | no | core → plugin |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `rtvId` | texto (formato uuid) | sí |  |
| `carrierCode` | texto (1 a 64 caracteres) | no |  |
| `trackingNumber` | texto (hasta 100 caracteres) | no |  |
| `allowPartial` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rtv.ship
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La devolución … ya está ….
- `conflict` (409): No hay nada surtido en la devolución ….
- `conflict` (409): La devolución … no está completa. Usa "embarque parcial" si el proveedor lo aceptó.
- `not_found` (404): No encontré el transportista "…".

### `rtv.unpick`

Corrige un surtido de RTV equivocado: regresa lo que está en la mesa de embarque a una ubicación, con el mismo estado.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `rtv.unpick` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `rtvId` | texto (formato uuid) | sí |
| `sku` | texto (1 a 64 caracteres) | sí |
| `qty` | número (> 0) | sí |
| `toLocationCode` | texto (1 a 64 caracteres) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rtv.unpick
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "toLocationCode": "B-02-03-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La devolución … ya está ….
- `invalid` (422): Solo hay … surtidas de ese artículo en la mesa de embarque.

## Consultas (solo lectura)

### `view.disposals`

Destrucciones de inventario con su evidencia y aprobación.

Solo lectura. Permiso: `view.disposals`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.disposals
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.return_pending`

Piezas devueltas que esperan inspección, con sus banderas (vencido, dañado, serie desconocida).

Solo lectura. Permiso: `view.return_pending`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.return_pending
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.rma`

Detalle de una RMA: líneas autorizadas, lo recibido, inspecciones y resultado.

Solo lectura. Permiso: `view.rma`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `rmaId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.rma
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la RMA.

### `view.rmas`

Devoluciones de cliente (RMA) con su avance de recepción e inspección.

Solo lectura. Permiso: `view.rmas`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `status` | texto | no |  |
| `limit` | entero (≤ 2000) | no | `300` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.rmas
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.rtvs`

Órdenes de devolución a proveedor con su avance.

Solo lectura. Permiso: `view.rtvs`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `status` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.rtvs
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
