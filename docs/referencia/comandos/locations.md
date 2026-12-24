# Ubicaciones

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/locations.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 9 · Consultas: 6

## Comandos

### `hazard.incompatibility_clear`

Quita una incompatibilidad entre dos clases de riesgo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `hazard.incompatibility_set` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `classA` | texto (patrón `^[0-9A-Za-z.]{1,10}$`) | sí |
| `classB` | texto (patrón `^[0-9A-Za-z.]{1,10}$`) | sí |
| `reason` | texto (al menos 5 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/hazard.incompatibility_clear
Content-Type: application/json

{
  "input": {
    "classA": "texto",
    "classB": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré una incompatibilidad entre … y ….

### `hazard.incompatibility_set`

Declara dos clases de riesgo incompatibles: no pueden quedar en la misma ubicación (o en la misma zona).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `hazard.incompatibility_set` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `classA` | texto (patrón `^[0-9A-Za-z.]{1,10}$`) | sí |  |
| `classB` | texto (patrón `^[0-9A-Za-z.]{1,10}$`) | sí |  |
| `separation` | uno de: `location`, `zone` | no | `"location"` |
| `note` | texto (hasta 300 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/hazard.incompatibility_set
Content-Type: application/json

{
  "input": {
    "classA": "texto",
    "classB": "texto"
  }
}
```

### `item.barcode_add`

Agrega un código de barras a un artículo, ligado a una unidad (pieza, caja, tarima).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `item.barcode_add` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `sku` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `ownerCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |
| `barcode` | texto (1 a 64 caracteres) | sí |
| `uom` | texto (1 a 10 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/item.barcode_add
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "barcode": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): … no tiene la unidad …; créala con item.uom_set primero.

### `item.uom_set`

Crea o cambia una unidad de empaque del artículo (inner, caja, tarima) con su factor, medidas, peso y código de barras. En la caja: cuántas cajas aguanta encima (0 = no estibar) y "este lado arriba". En la tarima: cajas por cama (TI) y camas (HI).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `item.uom_set` | no | no | sí, paso 41: Empaques de artículo | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `sku` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `ownerCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |
| `uom` | texto (1 a 10 caracteres) | sí |
| `factor` | número (> 0) | sí |
| `level` | uno de: `piece`, `inner`, `case`, `pallet`, `other` | no |
| `lengthCm` | número (> 0) | no |
| `widthCm` | número (> 0) | no |
| `heightCm` | número (> 0) | no |
| `weightKg` | número (> 0) | no |
| `barcode` | texto (1 a 64 caracteres) | no |
| `ti` | entero (> 0) | no |
| `hi` | entero (> 0) | no |
| `stackLimit` | entero (≥ 0) | no |
| `thisSideUp` | sí/no | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/item.uom_set
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "uom": "texto",
    "factor": 1
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): … es la unidad base de …: su factor es 1.
- `invalid` (422): El patrón de tarima lleva las dos cosas: cajas por cama (TI) y camas (HI).
- `invalid` (422): TI y HI se capturan en la unidad de nivel tarima.
- `invalid` (422): … no tiene unidad de nivel caja: captúrala antes del patrón de tarima.
- `invalid` (422): La tarima … no cuadra con TI×HI: … cajas por cama × … camas × … piezas = …, no ….

### `location.lock`

Bloquea ubicaciones para entradas, salidas, ambas, o las congela, con un motivo (dañada, conteo, mantenimiento...).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.location_lock` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `codes` | lista de texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) (mínimo 1, máximo 5000) | sí |
| `direction` | uno de: `inbound`, `outbound`, `both`, `frozen` | sí |
| `reason` | uno de: `damaged`, `count`, `maintenance`, `quality`, `security`, `other` | sí |
| `note` | texto (hasta 300 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/location.lock
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "codes": [
      "texto"
    ],
    "direction": "inbound",
    "reason": "damaged"
  }
}
```

### `location.slot_clear`

Quita el slot fijo de un artículo en una ubicación (y su regla de reabasto, si la tiene).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `location.slot_set` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `locationCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `sku` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `ownerCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |  |
| `keepReplenishRule` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/location.slot_clear
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré un slot de … en ….

### `location.slot_set`

Dedica una ubicación a un artículo (slot fijo) con mínimo y máximo; si das los dos, también crea la regla de reabasto.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `location.slot_set` | no | no | sí, paso 46: Slots fijos | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `locationCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `sku` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `ownerCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |
| `minQty` | número (≥ 0) | no |
| `maxQty` | número (> 0) | no |
| `exclusive` | sí/no o uno de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/location.slot_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): El máximo debe ser mayor que el mínimo.
- `conflict` (409): La ubicación … tiene otros artículos (…). Muévelos antes de dedicarla.
- `conflict` (409): La ubicación … ya es slot de …. Quita ese slot primero.

### `location.unlock`

Libera los bloqueos de ubicaciones dejando nota de por qué. Si indicas el motivo, solo libera los de ese motivo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.location_unlock` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `codes` | lista de texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) (mínimo 1, máximo 5000) | sí |
| `reason` | uno de: `damaged`, `count`, `maintenance`, `quality`, `security`, `other` | no |
| `note` | texto (5 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/location.unlock
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "codes": [
      "texto"
    ],
    "note": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): Esas ubicaciones no tienen bloqueos activos

### `location.update_many`

Cambia los mismos atributos a varias ubicaciones: por lista de códigos, por zona o por pasillo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `location.update_many` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `codes` | lista de texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) (máximo 20000) | no |
| `zoneCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |
| `aisle` | texto (1 a 20 caracteres) | no |
| `patch` | objeto | sí |
| `patch.role` | uno de: `storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | no |
| `patch.pickSequence` | entero | no |
| `patch.aisle` | texto (1 a 20 caracteres) o vacío (null) | no |
| `patch.bay` | texto (1 a 20 caracteres) o vacío (null) | no |
| `patch.level` | texto (1 a 20 caracteres) o vacío (null) | no |
| `patch.position` | texto (1 a 20 caracteres) o vacío (null) | no |
| `patch.kind` | uno de: `pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | no |
| `patch.putawaySequence` | entero | no |
| `patch.maxUnits` | número (> 0) o vacío (null) | no |
| `patch.heightCm` | número (> 0) o vacío (null) | no |
| `patch.widthCm` | número (> 0) o vacío (null) | no |
| `patch.depthCm` | número (> 0) o vacío (null) | no |
| `patch.maxVolumeM3` | número (> 0) o vacío (null) | no |
| `patch.maxWeightKg` | número (> 0) o vacío (null) | no |
| `patch.capacityUom` | texto (1 a 10 caracteres) o vacío (null) | no |
| `patch.capacityUomQty` | número (> 0) o vacío (null) | no |
| `patch.temperatureClass` | uno de: `ambient`, `refrigerated`, `frozen` | no |
| `patch.controlled` | sí/no | no |
| `patch.hazmatApproved` | sí/no | no |
| `patch.allowMixedItems` | sí/no | no |
| `patch.allowMixedLots` | sí/no | no |
| `patch.allowMixedOwners` | sí/no | no |
| `patch.allowMixedExpiry` | sí/no | no |
| `patch.floorHeightCm` | número (≥ 0, ≤ 5000) o vacío (null) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/location.update_many
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "patch": {}
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Indica las ubicaciones: lista de códigos, zona o pasillo.
- `invalid` (422): No indicaste ningún atributo para cambiar.
- `not_found` (404): No encontré ubicaciones con ese filtro.

## Consultas (solo lectura)

### `view.hazard_incompatibilities`

Tabla de segregación de materiales peligrosos.

Solo lectura. Permiso: `view.items`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.hazard_incompatibilities
Content-Type: application/json

{
  "input": {}
}
```

### `view.item_packaging`

Jerarquía de empaque de un artículo: unidades, factores, medidas, peso y códigos de barras por nivel.

Solo lectura. Permiso: `view.items`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `sku` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `ownerCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.item_packaging
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El código de barras … ya está asignado a ….
- `conflict` (409): El código de barras … ya está asignado a … en la unidad ….

### `view.location_detail`

Todo de una ubicación: atributos, ocupación por unidades, peso, volumen y tarimas, contenido, bloqueos y slots.

Solo lectura. Permiso: `view.locations`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.location_detail
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la ubicación "…".

### `view.location_generate_preview`

Vista previa de una generación por rangos: cuántas ubicaciones, ejemplos de código y cuáles ya existen.

Solo lectura. Permiso: `location.generate`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `zoneCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `role` | uno de: `storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | no | `"storage"` |
| `aisles` | lista de texto (patrón `^[A-Za-z0-9]+$`) (mínimo 1, máximo 100) | sí |  |
| `racks` | entero (≥ 1, ≤ 200) | sí |  |
| `levels` | entero (≥ 1, ≤ 20) | sí |  |
| `positions` | entero (≥ 1, ≤ 50) | sí |  |
| `rackStart` | entero (≥ 0, ≤ 9999) | no | `1` |
| `positionStart` | entero (≥ 0, ≤ 999) | no | `1` |
| `separator` | texto (hasta 1 caracteres) | no | `"-"` |
| `mask` | texto (hasta 80 caracteres) | no |  |
| `pickPath` | uno de: `same_direction`, `serpentine` | no | `"same_direction"` |
| `sequenceStart` | entero (≥ 0) | no | `1` |
| `maxUnits` | número (> 0) | no |  |
| `allowMixedItems` | sí/no | no |  |
| `allowMixedLots` | sí/no | no |  |
| `kind` | uno de: `pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | no |  |
| `putawaySequence` | entero | no |  |
| `heightCm` | número (> 0) | no |  |
| `widthCm` | número (> 0) | no |  |
| `depthCm` | número (> 0) | no |  |
| `maxVolumeM3` | número (> 0) | no |  |
| `maxWeightKg` | número (> 0) | no |  |
| `capacityUom` | texto (1 a 10 caracteres) | no |  |
| `capacityUomQty` | número (> 0) | no |  |
| `temperatureClass` | uno de: `ambient`, `refrigerated`, `frozen` | no |  |
| `controlled` | sí/no o uno de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |
| `hazmatApproved` | sí/no o uno de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |
| `allowMixedOwners` | sí/no o uno de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |
| `allowMixedExpiry` | sí/no o uno de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |
| `floorHeightCm` | número (≥ 0, ≤ 5000) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.location_generate_preview
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "zoneCode": "RACK",
    "aisles": [
      "texto"
    ],
    "racks": 1,
    "levels": 1,
    "positions": 1
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Serían … ubicaciones; el máximo por operación es 20,000.

### `view.location_locks`

Bloqueos activos de un almacén con motivo, quién y cuándo.

Solo lectura. Permiso: `view.locations`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.location_locks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.location_tree`

Jerarquía de un almacén: zonas y pasillos con cuántas ubicaciones tienen, cuántas ocupadas y cuántas bloqueadas.

Solo lectura. Permiso: `view.locations`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.location_tree
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
