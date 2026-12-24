# Análisis e indicadores

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/analytics.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 0 · Consultas: 5

## Consultas (solo lectura)

### `view.anomalies`

Señala ajustes fuera de lo normal por persona y ubicación (más de 3 desviaciones del promedio).

Solo lectura. Permiso: `report.anomalies`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `days` | entero (≥ 1, ≤ 730) | no | `30` |
| `threshold` | número (≥ 1.5, ≤ 6) | no | `3` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.anomalies
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.forecast`

Pronóstico de demanda diaria por artículo (suavizamiento exponencial) y punto de reorden sugerido.

Solo lectura. Permiso: `report.forecast`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `sku` | texto | no |  |
| `historyDays` | entero (≥ 14, ≤ 730) | no | `90` |
| `horizonDays` | entero (≥ 1, ≤ 90) | no | `14` |
| `leadTimeDays` | entero (≥ 1, ≤ 120) | no | `7` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.forecast
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.kpis`

Indicadores del almacén: cumplimiento, a tiempo, exactitud de inventario, tiempo de andén a ubicación y mermas.

Solo lectura. Permiso: `report.kpis`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `days` | entero (≥ 1, ≤ 730) | no | `30` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.kpis
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.productivity`

Productividad por persona: tareas, unidades y minutos promedio por tarea.

Solo lectura. Permiso: `report.productivity`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `days` | entero (≥ 1, ≤ 730) | no | `30` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.productivity
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.slotting`

Sugiere qué artículos acercar: lo que más se surte debe quedar en las ubicaciones más cercanas.

Solo lectura. Permiso: `report.slotting`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `days` | entero (≥ 1, ≤ 730) | no | `30` |
| `maxMoves` | entero (≥ 1, ≤ 200) | no | `20` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.slotting
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
