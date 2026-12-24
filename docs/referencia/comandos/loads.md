# Carga de camión

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/loads.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 15 · Consultas: 3

## Comandos

### `load.assign`

Asigna pedidos a una parada de la carga, por número de pedido o escaneando uno de sus contenedores. Un pedido viaja completo en una sola carga. Revisa la capacidad de la unidad.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `load.assign` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `loadId` | texto (formato uuid) | sí |
| `stopSequence` | entero (> 0) | sí |
| `orders` | lista de objetos (mínimo 1, máximo 500) | sí |
| `orders[].orderNumber` | texto (1 a 64 caracteres) | no |
| `orders[].containerCode` | texto (1 a 64 caracteres) | no |
| `orders[].volumeM3` | número (≥ 0) | no |
| `orders[].palletPositions` | número (≥ 0) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/load.assign
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "stopSequence": 1,
    "orders": [
      {}
    ]
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la parada … en la carga ….
- `not_found` (404): No encontré el pedido "…" en este almacén.
- `invalid` (422): El pedido "…" existe para varios dueños: asígnalo escaneando uno de sus contenedores.
- `not_found` (404): No encontré el contenedor "…" en este almacén.
- `conflict` (409): El pedido … está …: no se puede cargar.
- `conflict` (409): El pedido … ya está en esta carga (parada …).
- `conflict` (409): El pedido … ya está en la carga … (parada …). Quítalo de ahí primero.

### `load.cancel`

Cancela una carga que no ha salido. Sus pedidos y contenedores quedan libres para otra carga (siguen en preparación). Si ya había algo arriba, pide aprobación.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `load.cancel` | puede pedirla | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `loadId` | texto (formato uuid) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/load.cancel
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `load.change_dock`

Cambia el andén de la carga (por ejemplo, el camión se movió de puerta). Lo ya cargado sigue arriba.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `load.change_dock` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `loadId` | texto (formato uuid) | sí |
| `dockLocationCode` | texto (1 a 64 caracteres) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/load.change_dock
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "dockLocationCode": "A-01-01-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): La carga ya está en el andén ….

### `load.change_vehicle`

Cambia la unidad (tipo, capacidad, remolque o placas). Si ya había contenedores arriba, quedan para volver a escanearse en la unidad nueva.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `load.change_vehicle` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `loadId` | texto (formato uuid) | sí |
| `vehicleType` | uno de: `dry_van`, `reefer`, `flatbed`, `van` | no |
| `maxWeightKg` | número (> 0) | no |
| `maxVolumeM3` | número (> 0) | no |
| `maxPalletPositions` | entero (> 0) | no |
| `trailerNumber` | texto (hasta 40 caracteres) | no |
| `plates` | texto (hasta 20 caracteres) | no |
| `trailerId` | texto (formato uuid) | no |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/load.change_vehicle
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `load.close`

Cierra la carga con su número de sello. Si faltan contenedores no deja cerrar, salvo cierre parcial con motivo y aprobación de otra persona.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `load.close` | puede pedirla | no | no | core → plugin |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `loadId` | texto (formato uuid) | sí |
| `sealNumber` | texto (hasta 40 caracteres) | no |
| `partialReason` | texto (3 a 300 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/load.close
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Captura el número de sello para cerrar la carga.
- `invalid` (422): El sello "…" no tiene el formato esperado. Revisa el número impreso en el sello.
- `conflict` (409): El sello … ya se usó en la carga …. Un sello no se reutiliza: revisa el número.
- `conflict` (409): El sello … ya se rompió al reabrir esta carga: usa un sello nuevo.
- `conflict` (409): No hay ningún contenedor arriba del camión: no hay nada que cerrar.
- `conflict` (409): No se puede cerrar: … Súbelos o, si se acordó, cierra parcial con motivo (pide aprobación).
- `conflict` (409): Un pedido no se puede embarcar partido: … Sube lo que falta o baja lo de ese pedido.

### `load.create`

Planea una carga: transportista, unidad con su capacidad, remolque o placas, andén, ventana de salida y paradas.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `load.create` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `loadNumber` | texto (1 a 64 caracteres) | no |  |
| `carrierCode` | texto (1 a 64 caracteres) | no |  |
| `vehicleType` | uno de: `dry_van`, `reefer`, `flatbed`, `van` | no | `"dry_van"` |
| `maxWeightKg` | número (> 0) | no |  |
| `maxVolumeM3` | número (> 0) | no |  |
| `maxPalletPositions` | entero (> 0) | no |  |
| `trailerNumber` | texto (hasta 40 caracteres) | no |  |
| `plates` | texto (hasta 20 caracteres) | no |  |
| `driverName` | texto (hasta 120 caracteres) | no |  |
| `dockLocationCode` | texto (1 a 64 caracteres) | no |  |
| `departureFrom` | texto (formato date-time) | no |  |
| `departureTo` | texto (formato date-time) | no |  |
| `notes` | texto (hasta 500 caracteres) | no |  |
| `stops` | lista de objetos (máximo 100) | no | `[]` |
| `stops[].sequence` | entero (> 0) | no |  |
| `stops[].name` | texto (1 a 120 caracteres) | sí |  |
| `stops[].customerCode` | texto (1 a 64 caracteres) | no |  |
| `stops[].shipTo` | objeto | no | `{}` |
| `stops[].shipTo.name` | texto (hasta 200 caracteres) | no |  |
| `stops[].shipTo.contact` | texto (hasta 200 caracteres) | no |  |
| `stops[].shipTo.phone` | texto (hasta 200 caracteres) | no |  |
| `stops[].shipTo.street` | texto (hasta 200 caracteres) | no |  |
| `stops[].shipTo.city` | texto (hasta 200 caracteres) | no |  |
| `stops[].shipTo.state` | texto (hasta 200 caracteres) | no |  |
| `stops[].shipTo.postalCode` | texto (hasta 200 caracteres) | no |  |
| `stops[].shipTo.country` | texto (hasta 200 caracteres) | no |  |
| `stops[].shipTo.reference` | texto (hasta 200 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/load.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): La ventana de salida termina antes de empezar.
- `conflict` (409): Ya existe la carga ….

### `load.reopen`

Reabre una carga cerrada que todavía no sale. El sello se da por roto (queda en la historia). Requiere motivo y aprobación.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `load.reopen` | puede pedirla | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `loadId` | texto (formato uuid) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/load.reopen
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `load.scan`

Sube un contenedor (caja o tarima) al camión escaneándolo. Rechaza contenedores de otra carga, no listos o repetidos, y revisa la secuencia de paradas.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `load.scan` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `loadId` | texto (formato uuid) | sí |
| `containerCode` | texto (1 a 64 caracteres) | sí |
| `dockLocationCode` | texto (1 a 64 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/load.scan
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "containerCode": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): Estás en el andén …, pero la carga … está en otro andén.
- `not_found` (404): No encontré el contenedor "…".
- `conflict` (409): El contenedor … ya está arriba de este camión (escaneado … UTC${up.by ?
- `conflict` (409): El contenedor … está arriba de la carga …: no es de este camión.
- `conflict` (409): El contenedor … no está asignado a ninguna carga. Pide al supervisor que asigne su pedido.
- `conflict` (409): El contenedor … es de la carga … (parada …): no lo subas a este camión.
- `conflict` (409): El contenedor … sigue abierto: ciérralo en empaque antes de subirlo.
- `conflict` (409): El contenedor … ya se embarcó.
- `conflict` (409): El contenedor … no está listo: …

### `load.ship`

Embarca una carga cerrada: llama al embarque de pedidos por cada parada y dueño, y avisa con el detalle por parada (EDI 856).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `load.ship` | no | no | no | core → plugin |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `loadId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/load.ship
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): Algo cambió desde el cierre: … Reabre la carga para revisarlo.
- `conflict` (409): La carga no tiene pedidos para embarcar.

### `load.start`

Empieza a cargar un camión en la pistola: escanea la carga y el andén donde está.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `load.start` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `loadNumber` | texto (1 a 64 caracteres) | sí |
| `dockLocationCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/load.start
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "loadNumber": "DOC-1001",
    "dockLocationCode": "A-01-01-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la carga "…" en este almacén.
- `conflict` (409): La carga … está en el andén …, no en …. Si el camión se movió, el supervisor cambia el andén.

### `load.stop_add`

Agrega una parada (entrega) a la carga. La secuencia es el orden de entrega: 1 se entrega primero.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `load.stop_add` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `loadId` | texto (formato uuid) | sí |  |
| `sequence` | entero (> 0) | no |  |
| `name` | texto (1 a 120 caracteres) | sí |  |
| `customerCode` | texto (1 a 64 caracteres) | no |  |
| `shipTo` | objeto | no | `{}` |
| `shipTo.name` | texto (hasta 200 caracteres) | no |  |
| `shipTo.contact` | texto (hasta 200 caracteres) | no |  |
| `shipTo.phone` | texto (hasta 200 caracteres) | no |  |
| `shipTo.street` | texto (hasta 200 caracteres) | no |  |
| `shipTo.city` | texto (hasta 200 caracteres) | no |  |
| `shipTo.state` | texto (hasta 200 caracteres) | no |  |
| `shipTo.postalCode` | texto (hasta 200 caracteres) | no |  |
| `shipTo.country` | texto (hasta 200 caracteres) | no |  |
| `shipTo.reference` | texto (hasta 200 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/load.stop_add
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "name": "Nombre de ejemplo"
  }
}
```

### `load.stop_resequence`

Cambia el orden de entrega de las paradas. Solo antes de subir contenedores, porque cambia qué va hasta adentro.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `load.stop_resequence` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `loadId` | texto (formato uuid) | sí |
| `sequences` | lista de entero (> 0) (mínimo 1, máximo 100) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/load.stop_resequence
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sequences": [
      1
    ],
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): Ya hay … contenedor(es) arriba del camión: cambiar la secuencia ahora dejaría entregas bloqueadas. Bájalos primero.
- `invalid` (422): Indica todas las paradas actuales (…) en el nuevo orden, sin repetir.

### `load.unassign`

Quita un pedido de la carga (con motivo). Si ya tiene contenedores arriba del camión, primero hay que bajarlos.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `load.unassign` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `loadId` | texto (formato uuid) | sí |
| `orderNumber` | texto (1 a 64 caracteres) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/load.unassign
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "orderNumber": "DOC-1001",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el pedido … en la carga ….
- `conflict` (409): El pedido … tiene contenedores arriba del camión (…): bájalos primero.

### `load.unload_container`

Baja un contenedor que ya se había subido (descarga parcial). Queda registrado quién, cuándo y por qué.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `load.unload_container` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `loadId` | texto (formato uuid) | sí |  |
| `containerCode` | texto (1 a 64 caracteres) | sí |  |
| `reason` | texto (3 a 300 caracteres) | sí |  |
| `removeOrder` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/load.unload_container
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "containerCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el contenedor … arriba de la carga ….
- `conflict` (409): El pedido todavía tiene … contenedor(es) arriba: bájalos también para quitarlo de la carga.

### `load.update`

Cambia transportista, chofer, ventana de salida o notas de una carga que no ha salido.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `load.update` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `loadId` | texto (formato uuid) | sí |
| `carrierCode` | texto (1 a 64 caracteres) | no |
| `driverName` | texto (hasta 120 caracteres) | no |
| `departureFrom` | texto (formato date-time) | no |
| `departureTo` | texto (formato date-time) | no |
| `notes` | texto (hasta 500 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/load.update
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): La ventana de salida termina antes de empezar.

## Consultas (solo lectura)

### `view.load`

Detalle de una carga: paradas, pedidos, contenedores (subidos o pendientes), peso y capacidad.

Solo lectura. Permiso: `view.load`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `loadId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.load
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la carga.

### `view.load_documents`

Documentos de la carga para imprimir: manifiesto, carta porte / bill of lading y lista de carga para el montacarguista (HTML y texto).

Solo lectura. Permiso: `view.load_documents`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `loadId` | texto (formato uuid) | sí |
| `document` | uno de: `manifest`, `bol`, `loading_list` | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.load_documents
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "document": "manifest"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la carga.

### `view.loads`

Cargas de un almacén con su avance de carga.

Solo lectura. Permiso: `view.loads`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `status` | texto | no |  |
| `limit` | entero (≥ 1, ≤ 1000) | no | `200` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.loads
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
