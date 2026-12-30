# Traspasos

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/transfers.ts`) con `pnpm docs:generate`. No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 6 · Consultas: 2

## Comandos

### `inventory.transfer_cancel`

Cancela un traspaso que todavía no se envía.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.transfer_cancel` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `transferId` | texto (formato uuid) | sí |
| `reason` | texto (5 a 500 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/inventory.transfer_cancel
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): Solo se cancela un traspaso que no se ha enviado; si ya salió, ciérralo explicando las diferencias.

### `inventory.transfer_close`

Cierra un traspaso. Lo que siga en tránsito se explica: perdido en tránsito (se registra como merma) o regresado al origen. Un faltante grande pide aprobación. Los sobrantes y daños quedan en el resumen.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.transfer_close` | puede pedirla | sí (cuenta para el congelamiento por ráfagas; su aprobación exige MFA) | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `transferId` | texto (formato uuid) | sí |  |
| `shortResolution` | uno de: `lost_in_transit`, `return_to_origin` | no | `"lost_in_transit"` |
| `returnLocationCode` | texto (1 a 64 caracteres) | no |  |
| `note` | texto (5 a 500 caracteres) | sí |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/inventory.transfer_close
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El traspaso ya está ….
- `conflict` (409): El traspaso no se ha enviado: cancélalo en lugar de cerrarlo.
- `invalid` (422): Indica la ubicación del almacén origen donde regresa lo que no llegó.

### `inventory.transfer_create`

Crea una orden de traspaso entre dos almacenes de la organización.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.transfer_create` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `number` | texto (1 a 40 caracteres) | sí |
| `fromWarehouseCode` | texto (1 a 64 caracteres) | sí |
| `toWarehouseCode` | texto (1 a 64 caracteres) | sí |
| `note` | texto (hasta 500 caracteres) | no |
| `lines` | lista de objetos (mínimo 1, máximo 500) | sí |
| `lines[].sku` | texto (1 a 64 caracteres) | sí |
| `lines[].qty` | número (> 0) | sí |
| `lines[].lotCode` | texto (1 a 64 caracteres) | no |
| `lines[].ownerCode` | texto (1 a 64 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/inventory.transfer_create
Content-Type: application/json

{
  "input": {
    "number": "texto",
    "fromWarehouseCode": "CODIGO-1",
    "toWarehouseCode": "CODIGO-1",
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

- `invalid` (422): Origen y destino son el mismo almacén: usa un movimiento.
- `not_found` (404): No encontré el lote "…" de ….
- `invalid` (422): … se controla por lote: indica el lote en la línea ….

### `inventory.transfer_receipt_start`

Empieza a recibir un traspaso en el almacén destino (pantalla RF: escanea el número del traspaso).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.transfer_receipt_start` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `transferNumber` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/inventory.transfer_receipt_start
Content-Type: application/json

{
  "input": {
    "transferNumber": "texto"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El traspaso … todavía no se envía.
- `conflict` (409): El traspaso … está ….

### `inventory.transfer_receive`

Recibe en destino contra el traspaso: lo que llega sale de tránsito y entra a la ubicación indicada, en buen estado o dañado. Si llega más de lo enviado, el excedente entra como sobrante (hallazgo) y se explica al cerrar.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.transfer_receive` | no | no | no | core → plugin |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `transferId` | texto (formato uuid) | sí |
| `sku` | texto (1 a 64 caracteres) | sí |
| `qty` | número (> 0) | sí |
| `toLocationCode` | texto (1 a 64 caracteres) | sí |
| `lotCode` | texto (1 a 64 caracteres) | no |
| `note` | texto (hasta 500 caracteres) | no |
| `condition` | uno de: `good`, `damaged` | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/inventory.transfer_receive
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "toLocationCode": "B-02-03-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El traspaso … está …: no se puede recibir.
- `conflict` (409): … no viene en el traspaso …. Si llegó de más, recíbelo como hallazgo con inventory.adjust y explícalo al cerrar.
- `invalid` (422): … viene en varios lotes: indica el lote.

### `inventory.transfer_ship`

Envía líneas de un traspaso: el inventario sale de su ubicación en origen y queda en tránsito con el número del traspaso.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.transfer_ship` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `transferId` | texto (formato uuid) | sí |
| `lines` | lista de objetos (mínimo 1) | sí |
| `lines[].lineNo` | entero (> 0) | sí |
| `lines[].fromLocationCode` | texto (1 a 64 caracteres) | sí |
| `lines[].qty` | número (> 0) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/inventory.transfer_ship
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lines": [
      {
        "lineNo": 1,
        "fromLocationCode": "A-01-01-1"
      }
    ]
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El traspaso está …: ya no se puede enviar más.
- `not_found` (404): No encontré la línea … del traspaso.
- `conflict` (409): La línea … (…) ya se envió completa.
- `invalid` (422): La línea … pide … y ya se enviaron …: no se pueden enviar ….

## Consultas (solo lectura)

### `view.transfer`

Detalle de un traspaso por línea.

Solo lectura. Permiso: `view.transfer`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `transferId` | texto (formato uuid) | no |
| `number` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.transfer
Content-Type: application/json

{
  "input": {}
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el traspaso.

### `view.transfers`

Traspasos donde el almacén es origen o destino, con unidades enviadas, recibidas y en tránsito.

Solo lectura. Permiso: `view.transfers`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | no |
| `status` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.transfers
Content-Type: application/json

{
  "input": {}
}
```
