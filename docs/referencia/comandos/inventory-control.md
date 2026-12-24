# Control de inventario: retenciones, ajustes y traspasos

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/inventory-control.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 9 · Consultas: 4

## Comandos

### `inventory.consolidation_task`

Crea una tarea de movimiento para consolidar (se confirma en RF como reabasto/movimiento escaneando el destino).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.consolidation_task` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `fromLocationCode` | texto (1 a 64 caracteres) | sí |
| `toLocationCode` | texto (1 a 64 caracteres) | sí |
| `sku` | texto (1 a 64 caracteres) | sí |
| `lotCode` | texto (1 a 64 caracteres) | no |
| `qty` | número (> 0) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/inventory.consolidation_task
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "fromLocationCode": "A-01-01-1",
    "toLocationCode": "B-02-03-1",
    "sku": "SKU-001"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Origen y destino son la misma ubicación.
- `conflict` (409): No hay … libre en ….

### `inventory.hold_place`

Retiene inventario por lote, artículo, dueño o ubicación (calidad, retiro sanitario, disputa con el cliente). Lo retenido no se asigna a pedidos ni se usa para reabastecer, incluso lo que llegue después.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.hold_place` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `kind` | uno de: `lot`, `item`, `owner`, `location` | sí |
| `warehouseCode` | texto (1 a 64 caracteres) | no |
| `sku` | texto (1 a 64 caracteres) | no |
| `lotCode` | texto (1 a 64 caracteres) | no |
| `ownerCode` | texto (1 a 64 caracteres) | no |
| `locationCode` | texto (1 a 64 caracteres) | no |
| `reasonCode` | texto (2 a 40 caracteres) | sí |
| `reason` | texto (5 a 500 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/inventory.hold_place
Content-Type: application/json

{
  "input": {
    "kind": "lot",
    "reasonCode": "Nota de ejemplo",
    "reason": "Nota de ejemplo"
  }
}
```

### `inventory.hold_release`

Libera una retención. La libera una persona distinta a quien la puso; queda en la auditoría quién y por qué.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.hold_release` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `holdId` | texto (formato uuid) | sí |
| `note` | texto (5 a 500 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/inventory.hold_release
Content-Type: application/json

{
  "input": {
    "holdId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

### `inventory.lot_update`

Corrige atributos de un lote (caducidad o fecha de fabricación mal capturadas). Queda el antes y el después en la auditoría.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.lot_update` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `sku` | texto (1 a 64 caracteres) | sí |
| `lotCode` | texto (1 a 64 caracteres) | sí |
| `ownerCode` | texto (1 a 64 caracteres) | no |
| `expiryDate` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) o vacío (null) | no |
| `manufacturedOn` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) o vacío (null) | no |
| `reason` | texto (5 a 500 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/inventory.lot_update
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "lotCode": "L2026-01",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Indica qué atributo cambias.
- `not_found` (404): No encontré el lote "…".
- `invalid` (422): … se controla por caducidad: el lote no puede quedar sin fecha.
- `invalid` (422): La fecha de fabricación no puede ser posterior a la caducidad.

### `inventory.lpn_merge`

Une dos LPN o tarimas: todo el contenido del primero pasa al segundo (en la ubicación del segundo) y la etiqueta del primero se anula. Si el primero trae cajas (sub-LPN) adentro, pasan al segundo; para eso deben estar en la misma ubicación.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.lpn_merge` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `fromLpnCode` | texto (1 a 64 caracteres) | sí |
| `toLpnCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/inventory.lpn_merge
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "fromLpnCode": "LPN000001",
    "toLpnCode": "LPN000001"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Es el mismo LPN.
- `conflict` (409): El LPN … está …: ….
- `invalid` (422): … está dentro de …: desanídalo antes de unirlos.
- `conflict` (409): El LPN … está vacío.
- `conflict` (409): El LPN … está vacío y sin ubicación: no sé dónde está. Usa dividir para pasar mercancía a un LPN nuevo.
- `conflict` (409): … trae cajas adentro y está en otra ubicación: lleva primero … junto a ….
- `invalid` (422): El LPN … no cabe dentro de … (… dentro de …).
- `conflict` (409): El LPN … tiene … unidades asignadas a pedidos: surte o libera primero.

### `inventory.lpn_relabel`

Cambia la etiqueta (código) de un LPN o tarima, por ejemplo si la etiqueta se dañó. El contenido no se mueve. Si el almacén usa SSCC, la etiqueta nueva debe ser un SSCC válido; una etiqueta ya usada no se reutiliza.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.lpn_relabel` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `lpnCode` | texto (1 a 64 caracteres) | sí |
| `newLpnCode` | texto (1 a 64 caracteres) | sí |
| `reason` | texto (3 a 500 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/inventory.lpn_relabel
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "newLpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El LPN … está …: no se re-etiqueta.

### `inventory.lpn_split`

Divide un LPN: pasa una cantidad de un artículo a otro LPN (nuevo o existente). Sin LPN de origen, arma un LPN con inventario suelto de una ubicación (paletizar). Un LPN cerrado no se divide: reábrelo primero.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.lpn_split` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `fromLpnCode` | texto (1 a 64 caracteres) | no |  |
| `fromLocationCode` | texto (1 a 64 caracteres) | no |  |
| `toLpnCode` | texto (1 a 64 caracteres) | sí |  |
| `sku` | texto (1 a 64 caracteres) | sí |  |
| `qty` | número (> 0) | sí |  |
| `lotCode` | texto (1 a 64 caracteres) | no |  |
| `toLocationCode` | texto (1 a 64 caracteres) | no |  |
| `kind` | uno de: `pallet`, `box`, `tote`, `cage`, `container` | no | `"pallet"` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/inventory.lpn_split
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "toLpnCode": "LPN000001",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Es el mismo LPN.
- `invalid` (422): Indica el LPN de origen o la ubicación del inventario suelto.
- `conflict` (409): El LPN … está …: ….
- `conflict` (409): ${i.fromLpnCode ?

### `inventory.owner_change`

Traspasa inventario de un cliente a otro (por ejemplo una venta entre clientes de un 3PL) sin moverlo físicamente. Siempre requiere aprobación de otra persona.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.owner_change` | puede pedirla | sí (cuenta para el congelamiento por ráfagas; su aprobación exige MFA) | no | core → plugin |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `locationCode` | texto (1 a 64 caracteres) | sí |  |
| `sku` | texto (1 a 64 caracteres) | sí |  |
| `qty` | número (> 0) | sí |  |
| `fromOwnerCode` | texto (1 a 64 caracteres) | sí |  |
| `toOwnerCode` | texto (1 a 64 caracteres) | sí |  |
| `lotCode` | texto (1 a 64 caracteres) | no |  |
| `status` | uno de: `available`, `quarantine`, `damaged`, `hold`, `inspection` | no | `"available"` |
| `reason` | texto (5 a 500 caracteres) | sí |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/inventory.owner_change
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "fromOwnerCode": "PROPIO",
    "toOwnerCode": "PROPIO",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `forbidden` (403): Un cambio de dueño necesita aprobación.
- `invalid` (422): El dueño de origen y destino son el mismo.
- `invalid` (422): El dueño … no tiene el artículo … en su catálogo: dalo de alta primero.
- `not_found` (404): No encontré el lote "…".

### `inventory.reason_set`

Da de alta o cambia un motivo de ajuste: su categoría (merma, daño, hallazgo, error humano), dirección y si requiere aprobación. Sin almacén vale para toda la organización; con almacén lo sustituye solo ahí.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.reason_set` | no | no | sí, paso 15: Motivos de ajuste | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `code` | texto (patrón `^[A-Z0-9_-]{2,40}$`) | sí |  |
| `name` | texto (3 a 120 caracteres) | sí |  |
| `category` | uno de: `shrinkage`, `damage`, `found`, `human_error`, `count_variance`, `operational` | sí |  |
| `direction` | uno de: `in`, `out`, `both` | no | `"both"` |
| `requiresApproval` | sí/no | no | `false` |
| `warehouseCode` | texto (1 a 64 caracteres) | no |  |
| `archived` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/inventory.reason_set
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "category": "shrinkage"
  }
}
```

## Consultas (solo lectura)

### `view.adjust_reasons`

Catálogo de motivos de ajuste (los del almacén sustituyen a los de la organización).

Solo lectura. Permiso: `view.adjust_reasons`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | no |  |
| `includeArchived` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.adjust_reasons
Content-Type: application/json

{
  "input": {}
}
```

### `view.adjustments`

Ajustes y diferencias de conteo con motivo, categoría y valor. Los ajustes revertidos por error se marcan y no cuentan en el neto.

Solo lectura. Permiso: `view.adjustments`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `days` | entero (≥ 1, ≤ 366) | no | `30` |
| `category` | texto | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.adjustments
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.consolidation`

Sugiere consolidar: el mismo artículo, lote y dueño repartido en varias ubicaciones de almacenaje con poco inventario. Propone pasar la de menos a la de más, si cabe.

Solo lectura. Permiso: `view.consolidation`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `zoneCode` | texto (1 a 64 caracteres) | no |  |
| `maxFillPct` | número (≥ 1, ≤ 100) | no | `50` |
| `limit` | entero (≤ 500) | no | `100` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.consolidation
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.holds`

Retenciones activas (o todas) con lo que retienen y quién las puso o liberó.

Solo lectura. Permiso: `view.holds`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | no |  |
| `includeReleased` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.holds
Content-Type: application/json

{
  "input": {}
}
```
