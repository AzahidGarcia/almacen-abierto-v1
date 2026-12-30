# Conteos

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/counts.ts`) con `pnpm docs:generate`. No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 11 · Consultas: 7

## Comandos

### `count.apply_variances`

Aplica diferencias revisadas de un plan como ajustes de conteo (todas o las indicadas). Pide aprobación por cantidad o valor; arriba del nivel 2 aprueba alguien con permiso approval.high_value.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `count.apply_variances` | puede pedirla | sí (cuenta para el congelamiento por ráfagas; su aprobación exige MFA) | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `planId` | texto (formato uuid) | sí |
| `note` | texto (al menos 3 caracteres) | sí |
| `resultIds` | lista de texto (formato uuid) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/count.apply_variances
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El plan ya no está abierto.
- `conflict` (409): Algunas diferencias ya no están pendientes de revisión.

### `count.physical_start`

Inicia un inventario físico del almacén completo o de algunas zonas: crea una tarea por ubicación (incluso vacías) y CONGELA esas ubicaciones: nadie puede mover inventario ahí hasta cerrar el inventario.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `count.physical_start` | no | sí (cuenta para el congelamiento por ráfagas; su aprobación exige MFA) | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `name` | texto (3 a 120 caracteres) | sí |  |
| `zoneCodes` | lista de texto (1 a 64 caracteres) | no |  |
| `blind` | sí/no | no | `true` |
| `ignoreOpenTasks` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/count.physical_start
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "name": "Nombre de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): No hay ubicaciones que contar.
- `conflict` (409): Ya hay un inventario físico abierto ("…") sobre algunas de esas ubicaciones.
- `conflict` (409): Hay trabajo abierto en esas ubicaciones (…): termínalo o cancélalo antes de congelar, o confirma con ignoreOpenTasks.

### `count.plan_cancel`

Cancela un plan de conteo: cancela sus tareas abiertas, descarta las diferencias sin aplicar y descongela. Lo ya aplicado se queda.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `count.plan_cancel` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `planId` | texto (formato uuid) | sí |
| `reason` | texto (5 a 500 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/count.plan_cancel
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El plan ya no está abierto.

### `count.plan_close`

Cierra un plan de conteo (y descongela si era inventario físico). Exige que no queden diferencias por decidir; las ubicaciones sin contar se cancelan solo si lo confirmas y quedan en el reporte.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `count.plan_close` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `planId` | texto (formato uuid) | sí |  |
| `note` | texto (3 a 500 caracteres) | sí |  |
| `cancelUncounted` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/count.plan_close
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): Quedan … diferencias por aplicar o rechazar antes de cerrar.
- `conflict` (409): Faltan … ubicaciones por contar (por ejemplo …). Cuéntalas o confirma cancelUncounted.

### `count.plan_create`

Crea un plan de conteo cíclico (por ubicaciones, zona, artículos o clase ABC) y una tarea por ubicación a contar.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `count.plan_create` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `name` | texto (3 a 120 caracteres) | sí |  |
| `by` | uno de: `locations`, `zone`, `items`, `abc` | sí |  |
| `locationCodes` | lista de texto (1 a 64 caracteres) | no |  |
| `zoneCode` | texto (1 a 64 caracteres) | no |  |
| `skus` | lista de texto (1 a 64 caracteres) | no |  |
| `abcClass` | uno de: `A`, `B`, `C` | no |  |
| `abcDays` | entero (≥ 7, ≤ 365) | no | `90` |
| `blind` | sí/no | no | `true` |
| `includeEmpty` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/count.plan_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "name": "Nombre de ejemplo",
    "by": "locations"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Indica las ubicaciones a contar.
- `invalid` (422): Indica la zona.
- `invalid` (422): Indica los artículos a contar.
- `invalid` (422): Indica la clase ABC.
- `invalid` (422): No hay ubicaciones que cumplan el criterio.

### `count.program_generate`

Genera los conteos del día de los programas activos del almacén: los artículos cuya fecha de conteo ya llegó según su clase ABC. Si ya se generó ese día, no duplica.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `count.program_generate` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `date` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/count.program_generate
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): El almacén no tiene programas de conteo activos: define uno con count.program_set.

### `count.program_set`

Define el programa de conteo cíclico ABC de un almacén: cada cuántos días se cuenta cada clase y cuántas ubicaciones por día como máximo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `count.program_set` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `name` | texto (3 a 80 caracteres) | sí |  |
| `aDays` | entero (≥ 1, ≤ 366) | no | `30` |
| `bDays` | entero (≥ 1, ≤ 366) | no | `90` |
| `cDays` | entero (≥ 1, ≤ 366) | no | `180` |
| `abcWindowDays` | entero (≥ 7, ≤ 365) | no | `90` |
| `maxLocationsPerDay` | entero (> 0) o vacío (null) | no | `null` |
| `blind` | sí/no | no | `true` |
| `active` | sí/no | no | `true` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/count.program_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "name": "Nombre de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): La clase A se cuenta más seguido que la B y la B más que la C (días A ≤ B ≤ C).

### `count.reject_variances`

Rechaza diferencias (el sistema se queda como está), por ejemplo porque se encontró la mercancía en otro lado. Opcionalmente pide otro conteo de esas ubicaciones.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `count.reject_variances` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `planId` | texto (formato uuid) | sí |  |
| `resultIds` | lista de texto (formato uuid) (mínimo 1) | sí |  |
| `note` | texto (5 a 500 caracteres) | sí |  |
| `recount` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/count.reject_variances
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "resultIds": [
      "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
    ],
    "note": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El plan ya no está abierto.
- `conflict` (409): Algunas diferencias ya no están pendientes de revisión.

### `count.scan_triggers`

Busca eventos que piden conteo en las últimas horas: ubicaciones que se vaciaron al surtir o quedaron en cero, ubicaciones de surtido bajo su mínimo y conteos sueltos de faltantes en surtido. Pensado para correr cada hora.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `count.scan_triggers` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `lookbackHours` | entero (≥ 1, ≤ 168) | no | `24` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/count.scan_triggers
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `count.submit`

Registra lo contado en una ubicación. Si la diferencia supera la tolerancia (unidades o valor) pide reconteo, que hace otra persona. En conteo con cantidad a la vista regresa lo que dice el sistema.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `count.submit` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |
| `lines` | lista de objetos (máximo 500) | sí |
| `lines[].sku` | texto (1 a 64 caracteres) | sí |
| `lines[].lotCode` | texto (1 a 64 caracteres) | no |
| `lines[].qty` | número (≥ 0) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/count.submit
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Esa tarea no es de conteo.
- `forbidden` (403): Tú hiciste el primer conteo de esta ubicación: el reconteo lo hace otra persona.
- `conflict` (409): El plan de esta tarea ya está cerrado.
- `invalid` (422): … se controla por lote: cuenta por lote.

### `count.trigger`

Pide el conteo de una ubicación por un evento (vacía al surtir, saldo en cero, bajo mínimo, diferencia en surtido o a pedido). Si ya hay un conteo abierto ahí, no duplica.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `count.trigger` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `locationCode` | texto (1 a 64 caracteres) | sí |  |
| `event` | uno de: `empty_on_pick`, `zero_balance`, `pick_variance`, `below_min`, `manual` | no | `"manual"` |
| `note` | texto (hasta 500 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/count.trigger
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

## Consultas (solo lectura)

### `view.abc`

Clasificación ABC de artículos por unidades surtidas.

Solo lectura. Permiso: `view.abc`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `days` | entero (≥ 7, ≤ 365) | no | `90` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.abc
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_accuracy`

Exactitud de inventario (IRA): renglones contados exactos sobre renglones contados, exactitud en unidades y en valor, por almacén, zona o persona que contó.

Solo lectura. Permiso: `view.count_accuracy`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `days` | entero (≥ 1, ≤ 366) | no | `30` |
| `groupBy` | uno de: `warehouse`, `zone`, `counter` | no | `"zone"` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.count_accuracy
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_calendar`

Calendario del programa de conteo: clase ABC de cada artículo, último conteo, próxima fecha y si ya toca.

Solo lectura. Permiso: `view.count_calendar`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `programName` | texto | no |
| `date` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.count_calendar
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_plans`

Planes de conteo con su avance, diferencias y si congelan ubicaciones.

Solo lectura. Permiso: `view.count_plans`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `status` | uno de: `open`, `closed`, `cancelled` | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.count_plans
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_results`

Resultados de un plan de conteo.

Solo lectura. Permiso: `view.count_results`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `planId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.count_results
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `view.count_review`

Diferencias de conteo por aprobar en el almacén, con su valor.

Solo lectura. Permiso: `view.count_review`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.count_review
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_task`

Qué contar en una tarea de conteo. Si el conteo no es ciego, también lo que dice el sistema.

Solo lectura. Permiso: `count.submit`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.count_task
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la tarea de conteo.
