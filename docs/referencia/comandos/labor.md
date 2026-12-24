# Labor

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/labor.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 6 · Consultas: 4

## Comandos

### `labor.indirect_log`

El supervisor registra tiempo indirecto de una persona con inicio y fin (por ejemplo, una junta de turno que nadie marcó). No puede encimarse con otro registro de la misma persona.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `labor.indirect_log` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `username` | texto (al menos 1 caracteres) | sí |
| `reason` | texto (1 a 40 caracteres) | sí |
| `startedAt` | texto (formato date-time) | sí |
| `endedAt` | texto (formato date-time) | sí |
| `note` | texto (hasta 300 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/labor.indirect_log
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "username": "operador1",
    "reason": "Nota de ejemplo",
    "startedAt": "2026-01-15T08:00:00Z",
    "endedAt": "2026-01-15T08:00:00Z"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): El fin debe ser después del inicio.
- `invalid` (422): No se registra tiempo en el futuro.
- `not_found` (404): No encontré el usuario "…".
- `conflict` (409): Se encima con otro tiempo indirecto de … (…).

### `labor.indirect_start`

Empiezas tiempo indirecto (junta, limpieza, espera...) con su motivo. Queda abierto hasta que lo terminas.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `labor.indirect_start` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `reason` | texto (1 a 40 caracteres) | sí |
| `note` | texto (hasta 300 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/labor.indirect_start
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): El tiempo indirecto lo registra una persona.
- `conflict` (409): Ya tienes tiempo indirecto abierto (… desde …): termínalo primero.

### `labor.indirect_stop`

Terminas tu tiempo indirecto abierto.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `labor.indirect_stop` | no | no | no | core |

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/labor.indirect_stop
Content-Type: application/json

{
  "input": {}
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): No tienes tiempo indirecto abierto.

### `labor.indirect_void`

Anula un registro de tiempo indirecto capturado por error (no se borra: queda anulado con motivo).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `labor.indirect_void` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `id` | texto (formato uuid) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/labor.indirect_void
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el registro de tiempo indirecto.
- `conflict` (409): Ese registro ya está anulado.

### `labor.standard_archive`

Quita el estándar vigente de un tipo de tarea (sus tareas quedan como "sin estándar").

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `labor.standard_archive` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `taskKind` | texto (patrón `^[a-z_]{2,40}$`) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/labor.standard_archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "taskKind": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré un estándar vigente para "…".
- `invalid` (422): El motivo "…" no existe. Usa uno de: ….

### `labor.standard_set`

Fija el estándar de un tipo de tarea en un almacén: segundos fijos por tarea, por unidad y por ubicación visitada. El anterior se conserva para la historia.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `labor.standard_set` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `taskKind` | texto (patrón `^[a-z_]{2,40}$`) | sí |  |
| `fixedSeconds` | número (≥ 0, ≤ 36000) | sí |  |
| `perUnitSeconds` | número (≥ 0, ≤ 3600) | no | `0` |
| `perLocationSeconds` | número (≥ 0, ≤ 3600) | no | `0` |
| `note` | texto (hasta 300 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/labor.standard_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "taskKind": "texto",
    "fixedSeconds": 1
  }
}
```

## Consultas (solo lectura)

### `view.labor_indirect`

Registros de tiempo indirecto de un periodo, con motivo y minutos.

Solo lectura. Permiso: `view.labor_indirect`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `from` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | sí |  |
| `to` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | sí |  |
| `includeVoided` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.labor_indirect
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

### `view.labor_performance`

Rendimiento por persona y turno: tiempo estándar ganado contra tiempo real trabajado (%), tiempo indirecto por motivo y tiempo sin registrar.

Solo lectura. Permiso: `report.labor`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `from` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | sí |
| `to` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | sí |
| `username` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.labor_performance
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

### `view.labor_standards`

Estándares de labor vigentes (o también los anteriores) de un almacén.

Solo lectura. Permiso: `view.labor_standards`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `includeHistory` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.labor_standards
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.my_labor`

Tu propio rendimiento por turno (cada quien ve solo lo suyo).

Solo lectura. Permiso: `me.labor`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `from` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | sí |
| `to` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.my_labor
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Esta consulta es para personas, no para llaves de API.
- `invalid` (422): La fecha final debe ser igual o posterior a la inicial.
