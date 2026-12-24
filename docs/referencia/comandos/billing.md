# Cobro 3PL

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/billing.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 2 · Consultas: 1

## Comandos

### `billing.rate_set`

Fija una tarifa para un cliente 3PL desde una fecha. Las tarifas anteriores no cambian lo ya cobrado.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `billing.rate_set` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `ownerCode` | texto (1 a 64 caracteres) | sí |  |
| `event` | uno de: `receive_unit`, `putaway_unit`, `pick_unit`, `ship_order`, `pack_container`, `storage_unit_day`, `return_unit`, `receive_pallet`, `receive_case`, `pick_line`, `vas_task`, `vas_unit`, `kit_unit`, `rma_received`, `rtv_order`, `disposal_unit` | sí |  |
| `rate` | número (≥ 0) | sí |  |
| `currency` | texto (patrón `^[A-Z]{3}$`) | no | `"MXN"` |
| `validFrom` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/billing.rate_set
Content-Type: application/json

{
  "input": {
    "ownerCode": "PROPIO",
    "event": "receive_unit",
    "rate": 1
  }
}
```

### `billing.run`

Calcula los cargos de un periodo para un cliente. Se puede correr varias veces: lo ya cobrado no se repite.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `billing.run` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `ownerCode` | texto (1 a 64 caracteres) | sí |
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `from` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | sí |
| `to` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/billing.run
Content-Type: application/json

{
  "input": {
    "ownerCode": "PROPIO",
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): La fecha inicial va antes que la final.

## Consultas (solo lectura)

### `view.billing`

Resumen de cargos por cliente y concepto en un periodo (para facturar o revisar).

Solo lectura. Permiso: `billing.run`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `ownerCode` | texto (1 a 64 caracteres) | no |
| `from` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | sí |
| `to` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.billing
Content-Type: application/json

{
  "input": {
    "from": "texto",
    "to": "texto"
  }
}
```
