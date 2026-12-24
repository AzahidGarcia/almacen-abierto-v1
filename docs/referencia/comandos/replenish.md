# Reabasto

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/replenish.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 5 · Consultas: 1

## Comandos

### `replenish.confirm`

Confirma una tarea de reabasto (o de movimiento) escaneando el destino.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `replenish.confirm` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |
| `toLocationCode` | texto (1 a 64 caracteres) | sí |
| `qty` | número (> 0) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/replenish.confirm
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "toLocationCode": "B-02-03-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Esa tarea no es de reabasto.
- `invalid` (422): Esa no es la ubicación de destino de la tarea.
- `conflict` (409): La tarea ya no tiene cantidad pendiente.

### `replenish.generate`

Revisa las ubicaciones de surtido bajo su mínimo y crea tareas de reabasto desde almacenaje. Las que están vacías salen como urgentes. Avisa las que no tienen de dónde reabastecer.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `replenish.generate` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/replenish.generate
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `replenish.rule_set`

Define mínimo, máximo y (opcional) cantidad por caja de un artículo en una ubicación de surtido.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `replenish.rule_set` | no | no | sí, paso 45: Reglas de reabasto | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `locationCode` | texto (1 a 64 caracteres) | sí |
| `sku` | texto (1 a 64 caracteres) | sí |
| `minQty` | número (≥ 0) | sí |
| `maxQty` | número (> 0) | sí |
| `caseQty` | número (> 0) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/replenish.rule_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "minQty": 1,
    "maxQty": 1
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): El máximo debe ser mayor que el mínimo.
- `invalid` (422): La caja no cabe: la cantidad por caja es mayor al máximo de la ubicación.

### `replenish.short`

Reporta que el origen del reabasto no tiene lo esperado: mueve lo que sí hay, cierra la tarea, pide conteo del origen y busca otro origen para lo que falta.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `replenish.short` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |
| `foundQty` | número (≥ 0) | sí |
| `reason` | texto (3 a 500 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/replenish.short
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "foundQty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Esa tarea no es de reabasto.
- `invalid` (422): La tarea solo pide …: si hay más, confirma normal.

### `replenish.urgent`

Reabasto urgente de una ubicación de surtido (por ejemplo quedó vacía al surtir): llena al máximo aunque no haya bajado del mínimo y la tarea sale con prioridad alta.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `replenish.urgent` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `locationCode` | texto (1 a 64 caracteres) | sí |
| `sku` | texto (1 a 64 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/replenish.urgent
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): La ubicación … no tiene regla de reabasto${i.sku ?

## Consultas (solo lectura)

### `view.replenish_rules`

Reglas de reabasto con saldo actual, lo pendiente en tareas y si está bajo el mínimo.

Solo lectura. Permiso: `view.replenish_rules`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.replenish_rules
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
