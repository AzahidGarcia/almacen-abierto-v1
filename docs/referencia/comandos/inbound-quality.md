# Calidad en entradas

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/inbound-quality.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 2 · Consultas: 1

## Comandos

### `receipt.inspection_decide`

Dictamen de calidad sobre lo retenido: aprobado, rechazado o parcial. Lo rechazado va a dañado o a devolución al proveedor.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `receipt.inspection_decide` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `inspectionId` | texto (formato uuid) | no |
| `inspectionNumber` | texto (hasta 32 caracteres) | no |
| `result` | uno de: `approved`, `rejected`, `partial` | sí |
| `acceptedQty` | número (≥ 0) | no |
| `rejectedQty` | número (≥ 0) | no |
| `disposition` | uno de: `damaged`, `return_to_vendor` | no |
| `note` | texto (hasta 500 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/receipt.inspection_decide
Content-Type: application/json

{
  "input": {
    "result": "approved"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La inspección … ya tiene dictamen (…).
- `invalid` (422): En un dictamen parcial, aprobado + rechazado debe ser … y ninguno puede ser cero.
- `invalid` (422): Indica qué se hace con lo rechazado: dañado o devolver al proveedor.
- `invalid` (422): Explica el motivo del rechazo en la nota.

### `receipt.return_to_vendor`

Saca del almacén lo que calidad rechazó para devolverlo al proveedor.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `receipt.return_to_vendor` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `inspectionId` | texto (formato uuid) | no |
| `inspectionNumber` | texto (hasta 32 caracteres) | no |
| `note` | texto (hasta 500 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/receipt.return_to_vendor
Content-Type: application/json

{
  "input": {}
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La inspección … no tiene nada para devolver al proveedor.
- `conflict` (409): Lo rechazado ya se devolvió.

## Consultas (solo lectura)

### `view.inspections`

Inspecciones de calidad de entradas.

Solo lectura. Permiso: `view.inspections`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto | sí |  |
| `status` | uno de: `pending`, `approved`, `rejected`, `partial`, `cancelled`, `all` | no | `"pending"` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.inspections
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
