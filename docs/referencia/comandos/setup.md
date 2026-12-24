# Configuración base: almacenes, artículos y ajustes

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/setup.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 19 · Consultas: 9

## Comandos

### `item_class.create`

Crea una clase de artículo; puede colgar de otra clase (jerarquía).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `item_class.create` | no | no | sí, paso 17: Clases de artículo | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `name` | texto (1 a 200 caracteres) | sí |
| `parentCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/item_class.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la clase "…".

### `item.archive`

Archiva artículos sin inventario. Muchos a la vez requieren aprobación.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `item.archive` | puede pedirla | sí (cuenta para el congelamiento por ráfagas; su aprobación exige MFA) | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `skus` | lista de texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) (mínimo 1, máximo 20000) | sí |
| `ownerCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |
| `reason` | texto (al menos 5 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/item.archive
Content-Type: application/json

{
  "input": {
    "skus": [
      "texto"
    ],
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): Hay artículos con inventario: ….
- `invalid` (422): Indica el código del nivel.
- `invalid` (422): Para artículo-almacén indica también el almacén.
- `not_found` (404): No encontré la clase "…".
- `not_found` (404): No encontré la familia "…".
- `not_found` (404): No encontré el tipo de ubicación "…".
- `invalid` (422): Para zona o ubicación indica también el almacén.

### `item.create`

Crea un artículo con sus controles (lote, serie, caducidad), unidades y códigos de barras.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `item.create` | no | no | sí, paso 40: Artículos | core |

| Campo | Tipo | Obligatorio | Por defecto | Descripción |
|---|---|---|---|---|
| `sku` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |  |
| `description` | texto (1 a 200 caracteres) | sí |  |  |
| `ownerCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |  |  |
| `itemClassCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |  |  |
| `baseUom` | texto (1 a 10 caracteres) | no | `"PZA"` |  |
| `lotControlled` | sí/no o uno de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |  |
| `serialControlled` | sí/no o uno de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |  |
| `expiryControlled` | sí/no o uno de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |  |
| `weightKg` | número (> 0) | no |  |  |
| `lengthCm` | número (> 0) | no |  |  |
| `widthCm` | número (> 0) | no |  |  |
| `heightCm` | número (> 0) | no |  |  |
| `temperatureClass` | uno de: `ambient`, `refrigerated`, `frozen` | no | `"ambient"` |  |
| `hazardClass` | texto (patrón `^[0-9A-Za-z.]{1,10}$`) | no |  |  |
| `controlled` | sí/no o uno de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |  |
| `catchWeight` | sí/no o uno de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |  |
| `barcodes` | lista de texto o texto | no |  |  |
| `uoms` | lista de objetos | no | `[]` |  |
| `uoms[].uom` | texto (al menos 1 caracteres) | sí |  |  |
| `uoms[].factor` | número (> 0) | sí |  |  |
| `uoms[].barcode` | texto | no |  |  |
| `uoms[].level` | uno de: `piece`, `inner`, `case`, `pallet`, `other` | no |  |  |
| `uoms[].lengthCm` | número (> 0) | no |  |  |
| `uoms[].widthCm` | número (> 0) | no |  |  |
| `uoms[].heightCm` | número (> 0) | no |  |  |
| `uoms[].weightKg` | número (> 0) | no |  |  |
| `attributes` | objeto | no | `{}` |  |
| `customFields` | objeto | no |  | Campos personalizados de artículo: { "codigo": valor }. Se definen en Campos personalizados. |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/item.create
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "description": "texto"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Para controlar caducidad, el artículo también debe controlarse por lote.
- `invalid` (422): Un artículo de peso variable necesita su peso nominal por unidad (weightKg).
- `not_found` (404): No encontré la clase "…".

### `item.update`

Cambia descripción, clase, peso, medidas, temperatura, clase de riesgo, controlado, peso variable o atributos de un artículo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `item.update` | no | no | no | core |

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `sku` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `ownerCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |  |
| `description` | texto (1 a 200 caracteres) | no |  |
| `itemClassCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) o vacío (null) | no |  |
| `weightKg` | número (> 0) o vacío (null) | no |  |
| `lengthCm` | número (> 0) o vacío (null) | no |  |
| `widthCm` | número (> 0) o vacío (null) | no |  |
| `heightCm` | número (> 0) o vacío (null) | no |  |
| `temperatureClass` | uno de: `ambient`, `refrigerated`, `frozen` | no |  |
| `hazardClass` | texto (patrón `^[0-9A-Za-z.]{1,10}$`) o vacío (null) | no |  |
| `controlled` | sí/no | no |  |
| `catchWeight` | sí/no | no |  |
| `attributes` | objeto | no |  |
| `customFields` | objeto | no | Campos personalizados de artículo: { "codigo": valor }. Se definen en Campos personalizados. |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/item.update
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Un artículo de peso variable necesita su peso nominal por unidad (weightKg).
- `not_found` (404): No encontré la clase "…".

### `location_type.create`

Crea un tipo de ubicación (por ejemplo rack selectivo, piso, refrigerado).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `location_type.create` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `name` | texto (1 a 200 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/location_type.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

### `location.archive`

Archiva ubicaciones vacías. Muchas a la vez requieren aprobación.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `location.archive` | puede pedirla | sí (cuenta para el congelamiento por ráfagas; su aprobación exige MFA) | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `codes` | lista de texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) (mínimo 1, máximo 20000) | sí |
| `reason` | texto (al menos 5 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/location.archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "codes": [
      "texto"
    ],
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): Hay ubicaciones con inventario: ….

### `location.create`

Crea una ubicación con su jerarquía (pasillo, rack, nivel, posición), tipo físico, medidas, capacidades y restricciones.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `location.create` | no | no | sí, paso 30: Ubicaciones | core |

| Campo | Tipo | Obligatorio | Por defecto | Descripción |
|---|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |  |
| `zoneCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |  |
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |  |
| `role` | uno de: `storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | no | `"storage"` |  |
| `locationTypeCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |  |  |
| `pickSequence` | entero | no | `0` |  |
| `maxUnits` | número (> 0) | no |  |  |
| `allowMixedItems` | sí/no | no | `true` |  |
| `allowMixedLots` | sí/no | no | `true` |  |
| `aisle` | texto (1 a 20 caracteres) | no |  |  |
| `bay` | texto (1 a 20 caracteres) | no |  |  |
| `level` | texto (1 a 20 caracteres) | no |  |  |
| `position` | texto (1 a 20 caracteres) | no |  |  |
| `kind` | uno de: `pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | no |  |  |
| `putawaySequence` | entero | no |  |  |
| `heightCm` | número (> 0) | no |  |  |
| `widthCm` | número (> 0) | no |  |  |
| `depthCm` | número (> 0) | no |  |  |
| `maxVolumeM3` | número (> 0) | no |  |  |
| `maxWeightKg` | número (> 0) | no |  |  |
| `capacityUom` | texto (1 a 10 caracteres) | no |  |  |
| `capacityUomQty` | número (> 0) | no |  |  |
| `temperatureClass` | uno de: `ambient`, `refrigerated`, `frozen` | no |  |  |
| `controlled` | sí/no o uno de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |  |
| `hazmatApproved` | sí/no o uno de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |  |
| `allowMixedOwners` | sí/no o uno de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |  |
| `allowMixedExpiry` | sí/no o uno de: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | no |  |  |
| `floorHeightCm` | número (≥ 0, ≤ 5000) | no |  |  |
| `attributes` | objeto | no | `{}` |  |
| `customFields` | objeto | no |  | Campos personalizados de ubicación: { "codigo": valor }. Se definen en Campos personalizados. |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/location.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "zoneCode": "RACK",
    "code": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el tipo de ubicación "…".

### `location.generate`

Genera ubicaciones en serie por rangos (pasillos x racks x niveles x posiciones) con máscara de nombre configurable, secuencia de recorrido en serpentina opcional y los mismos atributos para todas. Las que ya existen se omiten.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `location.generate` | no | no | no | core |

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
POST /api/commands/location.generate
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

### `location.update`

Cambia atributos de una ubicación: rol, secuencias, jerarquía, tipo físico, medidas, capacidades, temperatura y mezclas.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `location.update` | no | no | no | core |

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `role` | uno de: `storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | no |  |
| `pickSequence` | entero | no |  |
| `aisle` | texto (1 a 20 caracteres) o vacío (null) | no |  |
| `bay` | texto (1 a 20 caracteres) o vacío (null) | no |  |
| `level` | texto (1 a 20 caracteres) o vacío (null) | no |  |
| `position` | texto (1 a 20 caracteres) o vacío (null) | no |  |
| `kind` | uno de: `pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | no |  |
| `putawaySequence` | entero | no |  |
| `maxUnits` | número (> 0) o vacío (null) | no |  |
| `heightCm` | número (> 0) o vacío (null) | no |  |
| `widthCm` | número (> 0) o vacío (null) | no |  |
| `depthCm` | número (> 0) o vacío (null) | no |  |
| `maxVolumeM3` | número (> 0) o vacío (null) | no |  |
| `maxWeightKg` | número (> 0) o vacío (null) | no |  |
| `capacityUom` | texto (1 a 10 caracteres) o vacío (null) | no |  |
| `capacityUomQty` | número (> 0) o vacío (null) | no |  |
| `temperatureClass` | uno de: `ambient`, `refrigerated`, `frozen` | no |  |
| `controlled` | sí/no | no |  |
| `hazmatApproved` | sí/no | no |  |
| `allowMixedItems` | sí/no | no |  |
| `allowMixedLots` | sí/no | no |  |
| `allowMixedOwners` | sí/no | no |  |
| `allowMixedExpiry` | sí/no | no |  |
| `floorHeightCm` | número (≥ 0, ≤ 5000) o vacío (null) | no |  |
| `customFields` | objeto | no | Campos personalizados de ubicación: { "codigo": valor }. Se definen en Campos personalizados. |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/location.update
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `owner.archive`

Archiva un dueño sin inventario. Siempre requiere aprobación.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `owner.archive` | puede pedirla | sí (cuenta para el congelamiento por ráfagas; su aprobación exige MFA) | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `reason` | texto (al menos 5 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/owner.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El dueño todavía tiene … unidades en inventario.

### `owner.create`

Crea un dueño de inventario (cliente en un 3PL o la propia empresa).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `owner.create` | no | no | sí, paso 15: Dueños de inventario | core |

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `name` | texto (1 a 200 caracteres) | sí |  |
| `customFields` | objeto | no | Campos personalizados de dueño de inventario: { "codigo": valor }. Se definen en Campos personalizados. |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/owner.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

### `partner.create`

Crea un proveedor, cliente o transportista.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `partner.create` | no | no | sí, paso 16: Proveedores, clientes y transportistas | core |

| Campo | Tipo | Obligatorio | Por defecto | Descripción |
|---|---|---|---|---|
| `kind` | uno de: `supplier`, `customer`, `carrier` | sí |  |  |
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |  |
| `name` | texto (1 a 200 caracteres) | sí |  |  |
| `contact` | objeto | no | `{}` |  |
| `customFields` | objeto | no |  | Campos personalizados de proveedor, cliente o transportista: { "codigo": valor }. Se definen en Campos personalizados. |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/partner.create
Content-Type: application/json

{
  "input": {
    "kind": "supplier",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

### `setting.clear`

Quita un ajuste de un nivel para que vuelva a heredar del nivel superior.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `setting.clear` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `key` | texto | sí |
| `scopeKind` | uno de: `org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | sí |
| `scopeCode` | texto | no |
| `warehouseCode` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/setting.clear
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org"
  }
}
```

### `setting.revert`

Regresa un ajuste al valor que tenía antes de un cambio del historial. El regreso también queda auditado.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `setting.set` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `key` | texto | sí |
| `scopeKind` | uno de: `org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | sí |
| `scopeCode` | texto | no |
| `warehouseCode` | texto | no |
| `auditId` | entero (> 0) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/setting.revert
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org",
    "auditId": 1
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré ese cambio en el historial de este ajuste.

### `setting.set`

Fija un ajuste en un nivel (organización, almacén, zona, ubicación, clase, artículo o dueño).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `setting.set` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `key` | texto | sí |
| `scopeKind` | uno de: `org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | sí |
| `scopeCode` | texto | no |
| `warehouseCode` | texto | no |
| `value` | cualquiera | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/setting.set
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org",
    "value": null
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): "…" no se configura a nivel ….
- `invalid` (422): Valor inválido para "…": …

### `warehouse.archive`

Archiva un almacén vacío. Siempre requiere aprobación de otra persona.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `warehouse.archive` | puede pedirla | sí (cuenta para el congelamiento por ráfagas; su aprobación exige MFA) | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `reason` | texto (al menos 5 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/warehouse.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El almacén todavía tiene … unidades. Vacíalo antes de archivarlo.
- `conflict` (409): El almacén tiene … tareas abiertas.

### `warehouse.create`

Crea un almacén.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `warehouse.create` | no | no | sí, paso 10: Almacenes | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `name` | texto (1 a 200 caracteres) | sí |  |
| `timezone` | texto | no | `"America/Mexico_City"` |
| `address` | objeto | no | `{}` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/warehouse.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Zona horaria desconocida: …

### `warehouse.update`

Cambia nombre, zona horaria o dirección de un almacén.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `warehouse.update` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `name` | texto (1 a 200 caracteres) | no |
| `timezone` | texto | no |
| `address` | objeto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/warehouse.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `zone.create`

Crea una zona dentro de un almacén.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `zone.create` | no | no | sí, paso 20: Zonas | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `name` | texto (1 a 200 caracteres) | sí |  |
| `kind` | uno de: `storage`, `pick`, `bulk`, `dock`, `staging`, `returns`, `quarantine`, `cold`, `controlled` | no | `"storage"` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/zone.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

## Consultas (solo lectura)

### `view.item_classes`

Clases de artículo con su clase padre.

Solo lectura. Permiso: `view.item_classes`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.item_classes
Content-Type: application/json

{
  "input": {}
}
```

### `view.items`

Catálogo de artículos.

Solo lectura. Permiso: `view.items`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `search` | texto | no |  |
| `ownerCode` | texto | no |  |
| `limit` | entero (≤ 1000) | no | `200` |
| `offset` | entero | no | `0` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.items
Content-Type: application/json

{
  "input": {}
}
```

### `view.locations`

Ubicaciones de un almacén con su ocupación, atributos y bloqueos.

Solo lectura. Permiso: `view.locations`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `zoneCode` | texto | no |  |
| `aisle` | texto | no |  |
| `search` | texto | no |  |
| `limit` | entero (≤ 1000) | no | `200` |
| `offset` | entero | no | `0` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.locations
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.owners`

Dueños de inventario.

Solo lectura. Permiso: `view.owners`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.owners
Content-Type: application/json

{
  "input": {}
}
```

### `view.partners`

Proveedores, clientes y transportistas.

Solo lectura. Permiso: `view.partners`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `kind` | uno de: `supplier`, `customer`, `carrier` | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.partners
Content-Type: application/json

{
  "input": {}
}
```

### `view.setting_history`

Historial de cambios de un ajuste en un nivel: quién, cuándo, valor anterior y nuevo.

Solo lectura. Permiso: `view.settings`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `key` | texto | sí |
| `scopeKind` | uno de: `org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | sí |
| `scopeCode` | texto | no |
| `warehouseCode` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.setting_history
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org"
  }
}
```

### `view.settings`

Lista los ajustes disponibles con su valor resuelto para un contexto y de qué nivel sale.

Solo lectura. Permiso: `view.settings`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto | no |
| `sku` | texto | no |
| `locationCode` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.settings
Content-Type: application/json

{
  "input": {}
}
```

### `view.warehouses`

Almacenes a tu alcance.

Solo lectura. Permiso: `view.warehouses`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `includeArchived` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.warehouses
Content-Type: application/json

{
  "input": {}
}
```

### `view.zones`

Zonas de un almacén.

Solo lectura. Permiso: `view.zones`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.zones
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
