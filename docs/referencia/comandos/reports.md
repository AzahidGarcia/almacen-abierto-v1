# Reportes guardados

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/reports.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 2 · Consultas: 3

## Comandos

### `report.archive`

Archiva un reporte guardado (deja de aparecer; no se borra).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `report.archive` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `id` | texto (formato uuid) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/report.archive
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el reporte.
- `forbidden` (403): Solo quien creó el reporte o un administrador lo archiva.

### `report.save`

Guarda (o actualiza) un reporte armable con nombre y lo comparte con roles. Antes de guardar se valida contra la lista permitida.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `report.save` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `id` | texto (formato uuid) | no |  |
| `name` | texto (1 a 80 caracteres) | sí |  |
| `description` | texto (hasta 300 caracteres) | no |  |
| `definition` | objeto | sí |  |
| `definition.source` | texto (hasta 40 caracteres) | sí |  |
| `definition.columns` | lista de texto (hasta 80 caracteres) (máximo 40) | no | `[]` |
| `definition.filters` | lista de objetos (máximo 20) | no | `[]` |
| `definition.filters[].column` | texto (hasta 80 caracteres) | sí |  |
| `definition.filters[].op` | uno de: `eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `contains`, `starts`, `in`, `between`, `empty`, `not_empty` | sí |  |
| `definition.filters[].value` | texto o número o sí/no o lista de texto o número (máximo 200) | no |  |
| `definition.filters[].value2` | texto o número | no |  |
| `definition.groupBy` | lista de texto (hasta 80 caracteres) (máximo 10) | no | `[]` |
| `definition.aggregates` | lista de objetos (máximo 10) | no | `[]` |
| `definition.aggregates[].column` | texto (hasta 80 caracteres) | sí |  |
| `definition.aggregates[].fn` | uno de: `count`, `sum`, `avg`, `min`, `max` | sí |  |
| `definition.sort` | lista de objetos (máximo 5) | no | `[]` |
| `definition.sort[].column` | texto (hasta 80 caracteres) | sí |  |
| `definition.sort[].dir` | uno de: `asc`, `desc` | no | `"asc"` |
| `definition.limit` | entero (≥ 1, ≤ 200000) | no |  |
| `sharedRoles` | lista de texto (máximo 30) | no | `[]` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/report.save
Content-Type: application/json

{
  "input": {
    "name": "Nombre de ejemplo",
    "definition": {
      "source": "texto"
    }
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré los roles ….
- `not_found` (404): No encontré el reporte.
- `forbidden` (403): Solo quien creó el reporte lo puede cambiar. Guárdalo con otro nombre para tener tu versión.

## Consultas (solo lectura)

### `report.run`

Corre un reporte armable (guardado o al vuelo) y devuelve sus filas. Solo lectura, con límite de filas y de tiempo.

Solo lectura. Permiso: `report.run`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `reportId` | texto (formato uuid) | no |  |
| `definition` | objeto | no |  |
| `definition.source` | texto (hasta 40 caracteres) | sí |  |
| `definition.columns` | lista de texto (hasta 80 caracteres) (máximo 40) | no | `[]` |
| `definition.filters` | lista de objetos (máximo 20) | no | `[]` |
| `definition.filters[].column` | texto (hasta 80 caracteres) | sí |  |
| `definition.filters[].op` | uno de: `eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `contains`, `starts`, `in`, `between`, `empty`, `not_empty` | sí |  |
| `definition.filters[].value` | texto o número o sí/no o lista de texto o número (máximo 200) | no |  |
| `definition.filters[].value2` | texto o número | no |  |
| `definition.groupBy` | lista de texto (hasta 80 caracteres) (máximo 10) | no | `[]` |
| `definition.aggregates` | lista de objetos (máximo 10) | no | `[]` |
| `definition.aggregates[].column` | texto (hasta 80 caracteres) | sí |  |
| `definition.aggregates[].fn` | uno de: `count`, `sum`, `avg`, `min`, `max` | sí |  |
| `definition.sort` | lista de objetos (máximo 5) | no | `[]` |
| `definition.sort[].column` | texto (hasta 80 caracteres) | sí |  |
| `definition.sort[].dir` | uno de: `asc`, `desc` | no | `"asc"` |
| `definition.limit` | entero (≥ 1, ≤ 200000) | no |  |
| `limit` | entero (≥ 1, ≤ 200000) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/report.run
Content-Type: application/json

{
  "input": {}
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `forbidden` (403): Para armar un reporte nuevo necesitas el permiso "report.save". Puedes correr los que te compartieron.
- `invalid` (422): Indica reportId o definition.

### `view.report_sources`

Fuentes de los reportes armables con sus columnas (incluidos los campos personalizados), operadores de filtro y totales.

Solo lectura. Permiso: `report.run`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.report_sources
Content-Type: application/json

{
  "input": {}
}
```

### `view.reports`

Reportes guardados que puedes usar: los tuyos y los compartidos con tus roles.

Solo lectura. Permiso: `report.run`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.reports
Content-Type: application/json

{
  "input": {}
}
```
