# Inventario

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/inventory.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 6 · Consultas: 3

## Comandos

### `inventory.adjust`

Ajusta inventario por una diferencia física real (merma, daño, hallazgo). El motivo puede venir del catálogo (que dice su categoría y si requiere aprobación). Para errores de captura usa movement.correct.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.adjust` | puede pedirla | sí (cuenta para el congelamiento por ráfagas; su aprobación exige MFA) | no | core → plugin |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `locationCode` | texto (1 a 64 caracteres) | sí |  |
| `sku` | texto (1 a 64 caracteres) | sí |  |
| `delta` | número | sí |  |
| `category` | uno de: `shrinkage`, `damage`, `found`, `human_error` | no |  |
| `reasonCode` | texto (2 a 40 caracteres) | sí |  |
| `note` | texto (hasta 500 caracteres) | no |  |
| `lotCode` | texto (1 a 64 caracteres) | no |  |
| `expiryDate` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | no |  |
| `serial` | texto (1 a 64 caracteres) | no |  |
| `ownerCode` | texto (1 a 64 caracteres) | no |  |
| `status` | uno de: `available`, `quarantine`, `damaged`, `hold`, `inspection` | no | `"available"` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/inventory.adjust
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "delta": 1,
    "reasonCode": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Una merma resta inventario: usa un número negativo.
- `invalid` (422): Un hallazgo suma inventario: usa un número positivo.

### `inventory.change_status`

Cambia el estado de inventario en su lugar (disponible, cuarentena, dañado, retenido, en inspección) con motivo. Regresar a disponible lo hace otra persona distinta a quien lo bloqueó.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.change_status` | no | no | no | core → plugin |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `locationCode` | texto (1 a 64 caracteres) | sí |
| `sku` | texto (1 a 64 caracteres) | sí |
| `qty` | número (> 0) | sí |
| `from` | uno de: `available`, `quarantine`, `damaged`, `hold`, `inspection` | sí |
| `to` | uno de: `available`, `quarantine`, `damaged`, `hold`, `inspection` | sí |
| `lotCode` | texto (1 a 64 caracteres) | no |
| `serial` | texto (1 a 64 caracteres) | no |
| `reason` | texto (al menos 3 caracteres) | sí |
| `reasonCode` | texto (2 a 40 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/inventory.change_status
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "from": "available",
    "to": "available",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): El estado de origen y destino son iguales.
- `forbidden` (403): Tú pusiste este inventario en …: lo tiene que liberar otra persona.

### `inventory.move`

Mueve inventario de una ubicación a otra dentro del mismo almacén.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.move` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `fromLocationCode` | texto (1 a 64 caracteres) | sí |  |
| `toLocationCode` | texto (1 a 64 caracteres) | sí |  |
| `sku` | texto (1 a 64 caracteres) | sí |  |
| `qty` | número (> 0) | sí |  |
| `lotCode` | texto (1 a 64 caracteres) | no |  |
| `serial` | texto (1 a 64 caracteres) | no |  |
| `ownerCode` | texto (1 a 64 caracteres) | no |  |
| `status` | uno de: `available`, `quarantine`, `damaged`, `hold`, `inspection` | no | `"available"` |
| `note` | texto (hasta 500 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/inventory.move
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "fromLocationCode": "A-01-01-1",
    "toLocationCode": "B-02-03-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Origen y destino son la misma ubicación.

### `lot.hold`

Retiene un lote (por ejemplo un retiro sanitario): deja de asignarse a pedidos. Es una retención de tipo lote.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `lot.hold` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `sku` | texto (1 a 64 caracteres) | sí |  |
| `lotCode` | texto (1 a 64 caracteres) | sí |  |
| `reason` | texto (al menos 5 caracteres) | sí |  |
| `reasonCode` | texto (2 a 40 caracteres) | no | `"RETIRO"` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/lot.hold
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "lotCode": "L2026-01",
    "reason": "Nota de ejemplo"
  }
}
```

### `lot.release`

Libera un lote retenido (todas sus retenciones activas). Lo libera otra persona distinta a quien lo retuvo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `lot.release` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `sku` | texto (1 a 64 caracteres) | sí |
| `lotCode` | texto (1 a 64 caracteres) | sí |
| `note` | texto (al menos 3 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/lot.release
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "lotCode": "L2026-01",
    "note": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el lote "…".

### `movement.correct`

Corrige un error de captura: revierte el movimiento original y, si se indica, registra el correcto. Se reporta como error humano, no como faltante. Fuera de la ventana de corrección o sobre el umbral pide aprobación.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `movement.correct` | puede pedirla | sí (cuenta para el congelamiento por ráfagas; su aprobación exige MFA) | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `movementId` | entero (> 0) | sí |
| `reason` | texto (al menos 5 caracteres) | sí |
| `replacement` | objeto | no |
| `replacement.qty` | número (> 0) | no |
| `replacement.sku` | texto (1 a 64 caracteres) | no |
| `replacement.lotCode` | texto (1 a 64 caracteres) | no |
| `replacement.expiryDate` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | no |
| `replacement.toLocationCode` | texto (1 a 64 caracteres) | no |
| `replacement.fromLocationCode` | texto (1 a 64 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/movement.correct
Content-Type: application/json

{
  "input": {
    "movementId": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Ese movimiento ya es una corrección; corrige el original.
- `conflict` (409): El movimiento … ya fue corregido.

## Consultas (solo lectura)

### `view.inventory`

Saldos de inventario con filtros.

Solo lectura. Permiso: `view.inventory`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | no |  |
| `sku` | texto | no |  |
| `locationCode` | texto | no |  |
| `lotCode` | texto | no |  |
| `status` | uno de: `available`, `quarantine`, `damaged`, `hold`, `inspection` | no |  |
| `ownerCode` | texto | no |  |
| `limit` | entero (≤ 5000) | no | `500` |
| `offset` | entero | no | `0` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.inventory
Content-Type: application/json

{
  "input": {}
}
```

### `view.lookup`

Dice qué es un código escaneado: ubicación, artículo, lote o LPN.

Solo lectura. Permiso: `view.lookup`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `code` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.lookup
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `view.movements`

Libro de movimientos, con las correcciones ligadas a su original.

Solo lectura. Permiso: `view.movements`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | no |  |
| `sku` | texto | no |  |
| `category` | texto | no |  |
| `type` | texto | no |  |
| `referenceId` | texto (formato uuid) | no |  |
| `movementId` | entero | no |  |
| `limit` | entero (≤ 2000) | no | `200` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.movements
Content-Type: application/json

{
  "input": {}
}
```
