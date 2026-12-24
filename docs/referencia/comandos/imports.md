# Carga masiva (Excel y CSV)

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/imports.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 5 · Consultas: 5

## Comandos

### `import.apply`

Aplica un lote ya validado. La carga de inventario la aprueba otra persona.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `import.apply` | puede pedirla | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `batchId` | texto (formato uuid) | sí |  |
| `skipInvalid` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/import.apply
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El lote está …; primero debe quedar validado.
- `conflict` (409): Hay … filas con error. Corrígelas o indica que se omitan.

### `import.column_map_save`

Guarda un mapeo de columnas (columna de la plantilla → columna del archivo) para reusarlo. Cada cambio es una versión nueva.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `import.create` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `name` | texto (1 a 80 caracteres) | sí |  |
| `command` | texto (1 a 64 caracteres) | sí |  |
| `mapping` | objeto | sí |  |
| `suggestedByAi` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/import.column_map_save
Content-Type: application/json

{
  "input": {
    "name": "Nombre de ejemplo",
    "command": "texto",
    "mapping": {}
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): "…" no se puede cargar por archivo.
- `invalid` (422): Estas columnas no existen en la plantilla de …: ….

### `import.create`

Crea un lote de migración con filas ya convertidas y lo manda a validar en ensayo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `import.create` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `command` | texto (1 a 64 caracteres) | sí |
| `inputs` | lista de objetos (mínimo 1, máximo 100000) | sí |
| `fileName` | texto (hasta 200 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/import.create
Content-Type: application/json

{
  "input": {
    "command": "texto",
    "inputs": [
      {}
    ]
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): "…" no se puede cargar por archivo.
- `forbidden` (403): No tienes permiso para "…".

### `import.revert`

Revierte un lote aplicado sin borrar nada: regresa inventario, archiva artículos o ubicaciones y cancela pedidos.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `import.revert` | puede pedirla | sí (cuenta para el congelamiento por ráfagas; su aprobación exige MFA) | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `batchId` | texto (formato uuid) | sí |
| `reason` | texto (al menos 5 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/import.revert
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El lote está …; solo se revierten lotes aplicados.
- `invalid` (422): Los lotes de "…" no se revierten automáticamente; corrige con los comandos normales.

### `inventory.load`

Carga inventario inicial de una migración (solo dentro de un lote de importación).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.load` | no | no | sí, paso 50: Inventario inicial | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `locationCode` | texto (1 a 64 caracteres) | sí |  |
| `sku` | texto (1 a 64 caracteres) | sí |  |
| `qty` | número (> 0) | sí |  |
| `lotCode` | texto (1 a 64 caracteres) | no |  |
| `expiryDate` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | no |  |
| `serial` | texto (1 a 64 caracteres) | no |  |
| `status` | uno de: `available`, `quarantine`, `damaged`, `hold` | no | `"available"` |
| `ownerCode` | texto (1 a 64 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/inventory.load
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `forbidden` (403): La carga de inventario solo se hace con un lote de migración, para que se pueda revisar y revertir.
- `not_found` (404): No encontré el lote.

## Consultas (solo lectura)

### `view.import_batches`

Lotes de migración con sus conteos.

Solo lectura. Permiso: `import.create`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.import_batches
Content-Type: application/json

{
  "input": {}
}
```

### `view.import_column_maps`

Mapeos de columnas guardados (la última versión de cada uno).

Solo lectura. Permiso: `import.create`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `command` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.import_column_maps
Content-Type: application/json

{
  "input": {}
}
```

### `view.import_plan`

Orden recomendado de carga y columnas de cada plantilla.

Solo lectura. Permiso: `import.create`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.import_plan
Content-Type: application/json

{
  "input": {}
}
```

### `view.import_reconciliation`

Conciliación de una carga de inventario: lo que decía el archivo contra lo que quedó en el sistema, por artículo y ubicación.

Solo lectura. Permiso: `import.create`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `batchId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.import_reconciliation
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el lote.
- `invalid` (422): La conciliación es para lotes de inventario inicial.

### `view.import_rows`

Filas de un lote, con su error si lo hay.

Solo lectura. Permiso: `import.create`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `batchId` | texto (formato uuid) | sí |  |
| `status` | texto | no |  |
| `limit` | entero (≤ 20000) | no | `1000` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.import_rows
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```
