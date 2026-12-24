# Reglas de almacenaje

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/reglas.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 21 · Consultas: 10

## Comandos

### `aisle.set`

Crea o cambia un pasillo: ancho libre, largo y el equipo más grande que circula. Avisa si el ancho es menor al de referencia del equipo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `location.update` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `zoneCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |  |
| `widthM` | número (> 0) | no |  |
| `lengthM` | número (> 0) | no |  |
| `equipment` | uno de: `manual`, `pallet_jack`, `walkie_stacker`, `counterbalance`, `reach_truck`, `order_picker`, `vna_turret`, `other` | no | `"manual"` |
| `oneWay` | sí/no | no | `false` |
| `note` | texto (hasta 300 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/aisle.set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `allocation.force_lot`

Asigna a una línea de pedido un lote fuera de la rotación (por ejemplo, el cliente acepta un lote más corto o hay que sacar un lote con daño de empaque). Pide motivo y el permiso pick.rotation_override; queda en bitácora. No salta retenciones ni la vida útil mínima.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `pick.rotation_override` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `orderId` | texto (formato uuid) | sí |
| `lineNo` | entero (> 0) | sí |
| `lotCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `reason` | texto (5 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/allocation.force_lot
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lineNo": 1,
    "lotCode": "L2026-01",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El pedido está ….
- `not_found` (404): No encontré la línea … del pedido.
- `invalid` (422): El cliente pidió el lote …: no se puede asignar otro.
- `not_found` (404): No encontré el lote … del artículo.
- `conflict` (409): El lote … está retenido: no se puede asignar.
- `invalid` (422): El lote … no cumple la vida útil mínima de … días: eso no se puede saltar.
- `conflict` (409): La línea ya tiene tarea de surtido: el cambio de lote se hace al surtir, escaneando el lote con un motivo de fuera de rotación.
- `conflict` (409): Del lote … hay … disponibles y la línea necesita ….

### `customer.rotation_set`

Rotación y vida útil mínima que exige un cliente: estrategia propia (FIFO, FEFO, LIFO, FMFO, LOT), días mínimos de vida y porcentaje mínimo de vida restante (por ejemplo 75 = el producto debe llegar con 3/4 de su vida). Vacío = usa el ajuste.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `order.create` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `customerCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `allocationStrategy` | uno de: `FIFO`, `FEFO`, `LIFO`, `FMFO`, `LOT` o vacío (null) | no |
| `minShelfLifeDays` | entero (≥ 0, ≤ 3650) o vacío (null) | no |
| `minShelfLifePct` | número (≥ 0, ≤ 100) o vacío (null) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/customer.rotation_set
Content-Type: application/json

{
  "input": {
    "customerCode": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el cliente "…".

### `item_family.archive`

Archiva una familia. No se puede si tiene subfamilias activas o artículos asignados: reasígnalos primero.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `item_family.create` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `reason` | texto (5 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/item_family.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La familia "…" tiene … familias o subfamilias activas debajo: archívalas o muévelas primero.
- `conflict` (409): La familia "…" tiene … artículos: asígnalos a otra familia antes de archivarla.

### `item_family.create`

Crea un departamento, familia o subfamilia de artículos. Una familia cuelga de un departamento y una subfamilia de una familia.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `item_family.create` | no | no | sí, paso 16: Familias de artículos | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `name` | texto (1 a 120 caracteres) | sí |
| `level` | uno de: `department`, `family`, `subfamily` | sí |
| `parentCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |
| `description` | texto (hasta 500 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/item_family.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "level": "department"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Una … necesita su … (parentCode).
- `invalid` (422): "…" está archivada.
- `invalid` (422): Una … cuelga de un …, y "…" es ….
- `invalid` (422): Un departamento es el nivel más alto: no lleva padre.
- `conflict` (409): Ya existe la familia "…".

### `item_family.update`

Cambia nombre, descripción o padre de una familia (el padre debe ser del nivel inmediato superior).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `item_family.create` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `name` | texto (1 a 120 caracteres) | no |
| `parentCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |
| `description` | texto (hasta 500 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/item_family.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): La familia "…" está archivada.
- `invalid` (422): "…" está archivada.
- `invalid` (422): El padre de una … debe ser ….

### `item.family_assign`

Asigna una familia (departamento, familia o subfamilia) a uno o varios artículos. Sus reglas y grupos se heredan.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `item.family_assign` | no | no | sí, paso 42: Familia de artículos (asignación) | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `familyCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `skus` | lista de texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) (mínimo 1, máximo 5000) | sí |
| `ownerCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/item.family_assign
Content-Type: application/json

{
  "input": {
    "familyCode": "CODIGO-1",
    "skus": [
      "texto"
    ]
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): La familia "…" está archivada.

### `location.merge_compartments`

Deshace la división de una ubicación: archiva sus compartimentos (deben estar vacíos).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `location.update` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `locationCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `reason` | texto (5 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/location.merge_compartments
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): … no está dividida.
- `conflict` (409): Los compartimentos … tienen inventario: muévelo antes de unirlos.

### `location.subdivide`

Divide una ubicación en compartimentos (por ejemplo una repisa con lado seco y lado húmedo, o un hueco de piso con dos posiciones). Cada compartimento es una ubicación hija con sus medidas y los grupos que acepta. La ubicación debe estar vacía.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `location.update` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `locationCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `compartments` | lista de objetos (mínimo 2, máximo 20) | sí |  |
| `compartments[].suffix` | texto (1 a 12 caracteres, patrón `^[A-Za-z0-9]+$`) | sí |  |
| `compartments[].widthCm` | número (> 0) | no |  |
| `compartments[].heightCm` | número (> 0) | no |  |
| `compartments[].depthCm` | número (> 0) | no |  |
| `compartments[].maxWeightKg` | número (> 0) | no |  |
| `compartments[].maxUnits` | número (> 0) | no |  |
| `compartments[].onlyGroups` | lista de texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) (máximo 20) | no | `[]` |
| `compartments[].denyGroups` | lista de texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) (máximo 20) | no | `[]` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/location.subdivide
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "compartments": [
      {
        "suffix": "texto"
      }
    ]
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): … ya es un compartimento: no se vuelve a dividir.
- `conflict` (409): … ya está dividida: une sus compartimentos antes de volver a dividirla.
- `conflict` (409): … tiene inventario: muévelo antes de dividirla (el inventario debe quedar en un compartimento).
- `invalid` (422): Los sufijos de los compartimentos se repiten.
- `invalid` (422): Los compartimentos suman … cm de ancho y … mide … cm.
- `conflict` (409): Ya existe una ubicación ….

### `rack.archive`

Archiva un rack y sus ubicaciones (deben estar vacías). Por ejemplo, al desmontar una bahía.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `location.archive` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `aisleCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `reason` | texto (5 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rack.archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "aisleCode": "CODIGO-1",
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el rack …-….
- `conflict` (409): El rack tiene inventario en …: vacíalo antes de archivarlo.

### `rack.create`

Da de alta un rack (bahía) con sus medidas, niveles y carga por nivel, y opcionalmente genera sus ubicaciones (pasillo-bahía-nivel-posición) con medidas, altura desde el piso y peso máximo calculados. Si una ubicación ya existe, la liga al rack.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `location.generate` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `zoneCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `aisleCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `rackType` | uno de: `selective`, `double_deep`, `drive_in`, `push_back`, `pallet_flow`, `carton_flow`, `cantilever`, `shelving`, `mezzanine`, `mobile`, `floor_block` | no | `"selective"` |
| `heightCm` | número (> 0) | sí |  |
| `widthCm` | número (> 0) | sí |  |
| `depthCm` | número (> 0) | sí |  |
| `levels` | entero (≥ 1, ≤ 30) | sí |  |
| `positionsPerLevel` | entero (≥ 1, ≤ 50) | no | `1` |
| `levelLoadKg` | número (> 0) | no |  |
| `bayLoadKg` | número (> 0) | no |  |
| `levelLoadsKg` | lista de número (> 0) (máximo 30) | no |  |
| `frameLoadKg` | número (> 0) | no |  |
| `manufacturer` | texto (hasta 120 caracteres) | no |  |
| `plateReference` | texto (hasta 120 caracteres) | no |  |
| `levelHeightsCm` | lista de número (≥ 0) | no |  |
| `clearanceCm` | número (≥ 0, ≤ 100) | no | `15` |
| `generateLocations` | sí/no | no | `true` |
| `role` | uno de: `storage`, `pick` | no | `"storage"` |
| `kind` | uno de: `pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack` | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rack.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "zoneCode": "RACK",
    "aisleCode": "CODIGO-1",
    "code": "CODIGO-1",
    "heightCm": 1,
    "widthCm": 1,
    "depthCm": 1,
    "levels": 1
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): El rack mide … cm y la altura libre de la nave es … cm.
- `invalid` (422): Diste … alturas para … niveles.
- `invalid` (422): Las alturas de los niveles deben ir de abajo hacia arriba sin repetirse.
- `invalid` (422): El último nivel (… cm) queda a la altura del marco (… cm) o más arriba.
- `invalid` (422): Diste la carga de … niveles y el rack tiene ….
- `conflict` (409): Ya existe el rack …-….
- `conflict` (409): La ubicación … ya pertenece a otro rack.

### `storage_group.archive`

Archiva un grupo: deja de aplicar en reglas, restricciones y herencias (quedan en el historial).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `storage_group.create` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `reason` | texto (5 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/storage_group.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

### `storage_group.assign`

Pone un grupo a un artículo, clase o familia (lo heredan los de abajo), o con mode=exclude se lo quita a un nivel que lo heredaría.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `storage_group.assign` | no | no | sí, paso 43: Grupos de almacenamiento (asignación) | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `groupCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `targetKind` | uno de: `item`, `item_class`, `item_family` | sí |  |
| `targetCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `ownerCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |  |
| `mode` | uno de: `include`, `exclude` | no | `"include"` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/storage_group.assign
Content-Type: application/json

{
  "input": {
    "groupCode": "CODIGO-1",
    "targetKind": "item",
    "targetCode": "CODIGO-1"
  }
}
```

### `storage_group.create`

Crea un grupo de almacenamiento (seco, húmedo, alérgeno, químico...) con sus zonas preferidas de acomodo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `storage_group.create` | no | no | sí, paso 18: Grupos de almacenamiento | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `name` | texto (1 a 120 caracteres) | sí |  |
| `category` | uno de: `temperature`, `moisture`, `food_safety`, `allergen`, `chemical`, `hazard`, `odor`, `value`, `fragile`, `size`, `pharma`, `status`, `other` | no | `"other"` |
| `description` | texto (hasta 500 caracteres) | no |  |
| `preferredZoneCodes` | lista de texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) (máximo 20) | no | `[]` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/storage_group.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): Ya existe el grupo "…".

### `storage_group.restrict`

Restringe una zona o ubicación por grupo: only = solo acepta artículos de estos grupos (por ejemplo el lado seco de una repisa), deny = no acepta artículos de este grupo. Aplica a todo movimiento y al acomodo sugerido.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `storage_group.restrict` | no | no | sí, paso 45: Restricciones de grupos por zona o ubicación | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `zoneCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |
| `locationCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |
| `groupCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `mode` | uno de: `only`, `deny` | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/storage_group.restrict
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "groupCode": "CODIGO-1",
    "mode": "only"
  }
}
```

### `storage_group.rule_clear`

Quita una regla de compatibilidad entre dos grupos en un ámbito; vuelve a aplicar la del ámbito más general, si hay.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `storage_group.rule_set` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `groupA` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `groupB` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |
| `zoneCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |
| `reason` | texto (5 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/storage_group.rule_clear
Content-Type: application/json

{
  "input": {
    "groupA": "texto",
    "groupB": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré una regla entre … y … en ese ámbito.
- `invalid` (422): Indica una zona o una ubicación (solo una).

### `storage_group.rule_set`

Fija la compatibilidad entre dos grupos: none (permitido), location (no en la misma ubicación), adjacent (ni contiguas), aisle (no en el mismo pasillo), zone (no en la misma zona) o below (el grupo A siempre abajo del B). Puede ser de toda la organización, de un almacén o de una zona; gana la más específica.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `storage_group.rule_set` | no | no | sí, paso 44: Matriz de compatibilidad de grupos | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `groupA` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `groupB` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `separation` | uno de: `none`, `location`, `adjacent`, `aisle`, `zone`, `below` | sí |
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |
| `zoneCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |
| `note` | texto (hasta 300 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/storage_group.rule_set
Content-Type: application/json

{
  "input": {
    "groupA": "texto",
    "groupB": "texto",
    "separation": "none"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Una regla de compatibilidad es entre dos grupos distintos.

### `storage_group.unassign`

Quita la asignación (o la exclusión) de un grupo en un artículo, clase o familia; vuelve a heredar del nivel de arriba.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `storage_group.assign` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `groupCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `targetKind` | uno de: `item`, `item_class`, `item_family` | sí |
| `targetCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `ownerCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/storage_group.unassign
Content-Type: application/json

{
  "input": {
    "groupCode": "CODIGO-1",
    "targetKind": "item",
    "targetCode": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré una asignación del grupo … en ….
- `invalid` (422): Para una regla de zona indica también el almacén.

### `storage_group.unrestrict`

Quita la restricción de un grupo en una zona o ubicación.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `storage_group.restrict` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `zoneCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |
| `locationCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |
| `groupCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `reason` | texto (5 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/storage_group.unrestrict
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "groupCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré una restricción del grupo … ahí.

### `storage_group.update`

Cambia nombre, categoría, descripción o zonas preferidas de un grupo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `storage_group.create` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `name` | texto (1 a 120 caracteres) | no |
| `category` | uno de: `temperature`, `moisture`, `food_safety`, `allergen`, `chemical`, `hazard`, `odor`, `value`, `fragile`, `size`, `pharma`, `status`, `other` | no |
| `description` | texto (hasta 500 caracteres) | no |
| `preferredZoneCodes` | lista de texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) (máximo 20) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/storage_group.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `warehouse.dimensions_set`

Registra las medidas de la nave: largo, ancho, altura libre, superficie útil y resistencia del piso.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `warehouse.update` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `lengthM` | número (> 0) | no |
| `widthM` | número (> 0) | no |
| `clearHeightM` | número (> 0) | no |
| `usableAreaM2` | número (> 0) | no |
| `floorLoadKgM2` | número (> 0) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/warehouse.dimensions_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): La superficie útil (… m²) no puede ser mayor que largo por ancho (… m²).
- `conflict` (409): El rack …-… mide … cm y la altura libre quedaría en … cm.

## Consultas (solo lectura)

### `view.item_families`

Departamentos, familias y subfamilias con su padre y cuántos artículos tienen.

Solo lectura. Permiso: `view.item_families`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `includeArchived` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.item_families
Content-Type: application/json

{
  "input": {}
}
```

### `view.item_storage_profile`

Por qué un artículo se guarda donde se guarda: familia, clase, grupos efectivos (y de dónde los hereda), preferencias de acomodo y rotación.

Solo lectura. Permiso: `view.items`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `sku` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `ownerCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.item_storage_profile
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "warehouseCode": "CEDIS"
  }
}
```

### `view.rotation_overrides`

Bitácora de lotes surtidos o asignados fuera de la rotación configurada, con motivo y quién lo autorizó.

Solo lectura. Permiso: `view.rotation_overrides`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `limit` | entero (≥ 1, ≤ 500) | no | `100` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.rotation_overrides
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.storage_conflicts`

Inventario que hoy no cumple las restricciones de grupos o la matriz de compatibilidad (por ejemplo después de cambiar una regla).

Solo lectura. Permiso: `view.storage_groups`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.storage_conflicts
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.storage_group_matrix`

Matriz de compatibilidad entre grupos: la regla efectiva de cada par para un almacén o zona, y de qué ámbito sale.

Solo lectura. Permiso: `view.storage_groups`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |
| `zoneCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.storage_group_matrix
Content-Type: application/json

{
  "input": {}
}
```

### `view.storage_group_members`

A qué artículos, clases y familias está asignado (o excluido) un grupo.

Solo lectura. Permiso: `view.storage_groups`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `groupCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.storage_group_members
Content-Type: application/json

{
  "input": {
    "groupCode": "CODIGO-1"
  }
}
```

### `view.storage_group_restrictions`

Qué grupos acepta (solo) o rechaza cada zona, ubicación y compartimento del almacén.

Solo lectura. Permiso: `view.storage_groups`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.storage_group_restrictions
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.storage_groups`

Grupos de almacenamiento con su categoría, zonas preferidas y a cuántos artículos, clases y familias se asignan.

Solo lectura. Permiso: `view.storage_groups`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.storage_groups
Content-Type: application/json

{
  "input": {}
}
```

### `view.warehouse_layout`

Medidas de la nave, pasillos y racks del almacén, con cuántas ubicaciones tiene cada rack.

Solo lectura. Permiso: `view.locations`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.warehouse_layout
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.warehouse_occupancy`

Ocupación de las ubicaciones de almacenaje por posición (ocupadas contra totales) y por volumen (m³ usados contra capacidad), agrupada por zona, pasillo o rack. Las ubicaciones divididas cuentan por sus compartimentos.

Solo lectura. Permiso: `view.locations`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `by` | uno de: `zone`, `aisle`, `rack` | no | `"zone"` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.warehouse_occupancy
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
