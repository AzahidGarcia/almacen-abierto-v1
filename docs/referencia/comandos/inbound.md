# Entradas: avisos y recepción

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/inbound.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 14 · Consultas: 7

## Comandos

### `asn.cancel`

Cancela un documento esperado que todavía no se empieza a recibir.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `asn.cancel` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `asnId` | texto (formato uuid) | sí |
| `reason` | texto (al menos 3 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/asn.cancel
Content-Type: application/json

{
  "input": {
    "asnId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el ASN.
- `conflict` (409): El ASN está …; solo se cancela si sigue abierto.

### `asn.close_short`

Cierra un documento aunque falte mercancía (el proveedor ya no la mandará). Registra cada faltante y avisa por evento.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `asn.close_short` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `asnId` | texto (formato uuid) | sí |
| `reason` | texto (al menos 5 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/asn.close_short
Content-Type: application/json

{
  "input": {
    "asnId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el documento.
- `conflict` (409): … ya está ….
- `conflict` (409): La recepción … sigue abierta: ciérrala antes de cerrar el documento con faltante.

### `asn.create`

Registra lo que se espera recibir: aviso de llegada (ASN) del proveedor u orden de compra sin ASN (docKind purchase_order).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `asn.create` | no | no | sí, paso 60: Avisos de llegada (ASN) | core |

| Campo | Tipo | Obligatorio | Por defecto | Descripción |
|---|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |  |
| `asnNumber` | texto (1 a 64 caracteres) | sí |  |  |
| `docKind` | uno de: `asn`, `purchase_order` | no | `"asn"` |  |
| `ownerCode` | texto (1 a 64 caracteres) | no |  |  |
| `supplierCode` | texto (1 a 64 caracteres) | no |  |  |
| `expectedAt` | texto (formato date-time) | no |  |  |
| `reference` | texto (hasta 200 caracteres) | no |  |  |
| `lines` | lista de objetos (mínimo 1, máximo 5000) | sí |  |  |
| `lines[].lineNo` | entero (> 0) | no |  |  |
| `lines[].sku` | texto (1 a 64 caracteres) | sí |  |  |
| `lines[].qty` | número (> 0) | sí |  |  |
| `lines[].lotCode` | texto (1 a 64 caracteres) | no |  |  |
| `lines[].expiryDate` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | no |  |  |
| `lines[].lpnCode` | texto (1 a 64 caracteres) | no |  |  |
| `customFields` | objeto | no |  | Campos personalizados de aviso de llegada (asn) u orden de compra: { "codigo": valor }. Se definen en Campos personalizados. |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/asn.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "asnNumber": "DOC-1001",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

### `asn.expect_transfer`

Registra un traspaso que viene de otro almacén para recibirlo aquí. Lo llama el proceso de traspasos al embarcar.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `asn.expect_transfer` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `transferNumber` | texto (1 a 64 caracteres) | sí |
| `sourceWarehouseCode` | texto (1 a 64 caracteres) | sí |
| `ownerCode` | texto (1 a 64 caracteres) | no |
| `expectedAt` | texto (formato date-time) | no |
| `lines` | lista de objetos (mínimo 1, máximo 5000) | sí |
| `lines[].lineNo` | entero (> 0) | no |
| `lines[].sku` | texto (1 a 64 caracteres) | sí |
| `lines[].qty` | número (> 0) | sí |
| `lines[].lotCode` | texto (1 a 64 caracteres) | no |
| `lines[].expiryDate` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | no |
| `lines[].lpnCode` | texto (1 a 64 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/asn.expect_transfer
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "transferNumber": "texto",
    "sourceWarehouseCode": "CODIGO-1",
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

- `invalid` (422): El almacén de origen y destino del traspaso son el mismo.

### `receipt.close`

Cierra la recepción y reporta diferencias contra el documento. Si ya llegó todo, cierra el documento; si falta, el documento queda abierto para otra entrega o para cerrarlo con faltante (asn.close_short).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `receipt.close` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `receiptId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/receipt.close
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La recepción ya está ….

### `receipt.correct_line`

Corrige una línea mal recibida (cantidad, artículo, lote, caducidad, serie): revierte lo recibido y, si se indica, recibe lo correcto. Queda como error humano y en la auditoría; nada se borra.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `receipt.receive_line` | puede pedirla | sí (cuenta para el congelamiento por ráfagas; su aprobación exige MFA) | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `receiptLineId` | texto (formato uuid) | sí |
| `reason` | texto (5 a 500 caracteres) | sí |
| `replacement` | objeto | no |
| `replacement.sku` | texto (1 a 64 caracteres) | no |
| `replacement.qty` | número (> 0) | no |
| `replacement.uom` | texto (1 a 10 caracteres) | no |
| `replacement.lotCode` | texto (1 a 64 caracteres) | no |
| `replacement.expiryDate` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | no |
| `replacement.serial` | texto (1 a 64 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/receipt.correct_line
Content-Type: application/json

{
  "input": {
    "receiptLineId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la línea de recepción.
- `conflict` (409): Esa línea ya fue anulada o corregida.
- `conflict` (409): La recepción está anulada.
- `conflict` (409): Esa línea ya se acomodó (todo o en parte). Regresa la mercancía al andén o corrige el acomodo con movement.correct antes de corregir la recepción.
- `conflict` (409): Calidad ya dictaminó esa línea; corrige con movement.correct sobre los movimientos de calidad.

### `receipt.open`

Abre una recepción en un andén: contra ASN, orden de compra, traspaso o ciega. Revisa la cita (tarde, antes, sin cita).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `receipt.open` | puede pedirla | no | no | core |

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `dockLocationCode` | texto (1 a 64 caracteres) | sí |  |
| `asnNumber` | texto (1 a 64 caracteres) | no |  |
| `poNumber` | texto (1 a 64 caracteres) | no |  |
| `transferNumber` | texto (1 a 64 caracteres) | no |  |
| `ownerCode` | texto (1 a 64 caracteres) | no |  |
| `note` | texto (hasta 500 caracteres) | no |  |
| `customFields` | objeto | no | Campos personalizados de recepción: { "codigo": valor }. Se definen en Campos personalizados. |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/receipt.open
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "dockLocationCode": "A-01-01-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): La ubicación … no es de recepción.
- `invalid` (422): … … es de otro almacén.
- `conflict` (409): … … está ….

### `receipt.receive_line`

Recibe lo escaneado en el andén (por pieza, caja o tarima con LPN) y crea su tarea de acomodo. Revisa lote, caducidad, vida útil, temperatura, serie, lo dañado y lo que pide el documento; lo dudoso pide aprobación o queda retenido.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `receipt.receive_line` | puede pedirla | no | no | core → plugin |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `receiptId` | texto (formato uuid) | sí |
| `sku` | texto (1 a 64 caracteres) | sí |
| `qty` | número (> 0) | sí |
| `uom` | texto (1 a 10 caracteres) | no |
| `lotCode` | texto (1 a 64 caracteres) | no |
| `expiryDate` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | no |
| `serial` | texto (1 a 64 caracteres) | no |
| `lpnCode` | texto (1 a 64 caracteres) | no |
| `temperatureC` | número (≥ -80, ≤ 80) | no |
| `actualWeightKg` | número (> 0) | no |
| `keyed` | sí/no | no |
| `keyedReason` | texto (hasta 200 caracteres) | no |
| `damagedQty` | número (≥ 0) | no |
| `damageReason` | texto (hasta 60 caracteres) | no |
| `note` | texto (hasta 500 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/receipt.receive_line
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

### `receipt.receive_lpn`

Recibe de un escaneo una tarima completa (LPN/SSCC) tal como la anuncia el documento.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `receipt.receive_line` | no | no | no | core → plugin |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `receiptId` | texto (formato uuid) | sí |
| `lpnCode` | texto (1 a 64 caracteres) | sí |
| `temperatureC` | número (≥ -80, ≤ 80) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/receipt.receive_lpn
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lpnCode": "LPN000001"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Una recepción ciega no sabe qué trae la tarima: recibe pieza por pieza.
- `not_found` (404): No encontré la tarima … en …. Recíbela pieza por pieza.
- `invalid` (422): La tarima trae artículos con serie: escanea cada serie.
- `conflict` (409): La tarima … ya se recibió.

### `receipt.receive_unknown`

Recibe algo que no está dado de alta en el maestro: se deja retenido en la ubicación de pendientes y se abre una investigación.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `receipt.receive_line` | no | no | no | core → plugin |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `receiptId` | texto (formato uuid) | sí |
| `scannedCode` | texto (1 a 64 caracteres) | sí |
| `qty` | número (> 0) | sí |
| `description` | texto (3 a 300 caracteres) | sí |
| `note` | texto (hasta 500 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/receipt.receive_unknown
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "scannedCode": "CODIGO-1",
    "qty": 1,
    "description": "texto"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La recepción … está ….

### `receipt.refuse`

Registra mercancía que se rechaza en el andén (no entra al inventario): caducada, dañada, fuera de temperatura, no pedida...

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `receipt.receive_line` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `receiptId` | texto (formato uuid) | sí |
| `sku` | texto (1 a 64 caracteres) | no |
| `scannedCode` | texto (1 a 64 caracteres) | no |
| `qty` | número (> 0) | sí |
| `uom` | texto (1 a 10 caracteres) | no |
| `reason` | uno de: `damaged`, `expired`, `short_shelf_life`, `temperature`, `not_ordered`, `wrong_item`, `other` | sí |
| `note` | texto (hasta 500 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/receipt.refuse
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "qty": 1,
    "reason": "damaged"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La recepción … está ….
- `invalid` (422): Indica el SKU o lo que dice la etiqueta.

### `receipt.resolve_discrepancy`

Marca una discrepancia de recepción como atendida, con lo que se hizo (reclamo al proveedor, reetiquetado, etc.).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `receipt.resolve_discrepancy` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `discrepancyId` | texto (formato uuid) | sí |
| `resolution` | texto (3 a 500 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/receipt.resolve_discrepancy
Content-Type: application/json

{
  "input": {
    "discrepancyId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "resolution": "texto"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la discrepancia.
- `invalid` (422): Un artículo desconocido se cierra con receipt.resolve_unknown (identificar o devolver).
- `conflict` (409): La discrepancia ya está atendida.

### `receipt.resolve_unknown`

Cierra la investigación de un artículo desconocido: lo identifica (ya dado de alta) y lo manda a acomodo, o lo devuelve al proveedor.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `receipt.resolve_unknown` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `investigationId` | texto (formato uuid) | sí |
| `action` | uno de: `identify`, `return_to_vendor` | sí |
| `sku` | texto (1 a 64 caracteres) | no |
| `lotCode` | texto (1 a 64 caracteres) | no |
| `expiryDate` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | no |
| `serial` | texto (1 a 64 caracteres) | no |
| `resolution` | texto (3 a 500 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/receipt.resolve_unknown
Content-Type: application/json

{
  "input": {
    "investigationId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "action": "identify",
    "resolution": "texto"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la investigación.
- `invalid` (422): Esa discrepancia no es un artículo desconocido; usa receipt.resolve_discrepancy.
- `conflict` (409): La investigación ya está cerrada.
- `conflict` (409): La recepción fue anulada.
- `invalid` (422): Indica el SKU con el que ya se dio de alta.

### `receipt.void`

Anula una recepción capturada por error: revierte lo recibido (si sigue en el andén) y cancela sus acomodos. Requiere aprobación.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `receipt.void` | puede pedirla | sí (cuenta para el congelamiento por ráfagas; su aprobación exige MFA) | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `receiptId` | texto (formato uuid) | sí |
| `reason` | texto (al menos 5 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/receipt.void
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La recepción ya está anulada.
- `conflict` (409): Parte de lo recibido ya se acomodó; corrige esos movimientos antes de anular.

## Consultas (solo lectura)

### `view.asn`

Detalle de un documento esperado.

Solo lectura. Permiso: `view.asn`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `asnId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.asn
Content-Type: application/json

{
  "input": {
    "asnId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el ASN.

### `view.asns`

Documentos esperados (ASN, órdenes de compra, traspasos) con avance de recepción.

Solo lectura. Permiso: `view.asns`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `status` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.asns
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.putaway_suggestion`

Sugiere ubicación para acomodar un artículo y explica por qué.

Solo lectura. Permiso: `view.putaway_suggestion`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `sku` | texto (1 a 64 caracteres) | sí |  |
| `lotCode` | texto | no |  |
| `qty` | número (> 0) | sí |  |
| `status` | uno de: `available`, `quarantine` | no | `"available"` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.putaway_suggestion
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

### `view.receipt`

Detalle de una recepción con sus líneas, inspecciones y tareas de acomodo.

Solo lectura. Permiso: `view.receipt`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `receiptId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.receipt
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la recepción.

### `view.receipt_discrepancies`

Discrepancias e investigaciones de recepción (faltantes, sobrantes, rechazos, desconocidos, dañados, llegadas).

Solo lectura. Permiso: `view.receipt_discrepancies`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `status` | uno de: `open`, `resolved`, `all` | no | `"open"` |
| `kind` | texto | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.receipt_discrepancies
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.receipts`

Recepciones del almacén.

Solo lectura. Permiso: `view.receipts`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `status` | uno de: `open`, `closed`, `void` | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.receipts
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.receiving_board`

Tablero del supervisor de recepción: recepciones abiertas, documentos pendientes, discrepancias, inspecciones y acomodo.

Solo lectura. Permiso: `view.receiving_board`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.receiving_board
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
