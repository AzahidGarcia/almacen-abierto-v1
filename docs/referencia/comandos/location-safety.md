# location-safety

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/location-safety.ts`) con `pnpm docs:generate`. No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 3 · Consultas: 2

## Comandos

### `rack.set_load_data`

Captura los datos de la placa del fabricante de un rack: carga por par de largueros (la misma o una por nivel), carga de la bahía, carga por marco, marca y folio de la placa. Las ubicaciones del rack sin peso máximo toman el de su nivel entre sus posiciones.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `rack.set_load_data` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `aisleCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `levelLoadKg` | número (> 0, ≤ 1000000) o vacío (null) | no |
| `levelLoadsKg` | lista de número (> 0, ≤ 1000000) (máximo 30) o vacío (null) | no |
| `bayLoadKg` | número (> 0, ≤ 1000000) o vacío (null) | no |
| `frameLoadKg` | número (> 0, ≤ 1000000) o vacío (null) | no |
| `manufacturer` | texto (hasta 120 caracteres) o vacío (null) | no |
| `plateReference` | texto (hasta 120 caracteres) o vacío (null) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/rack.set_load_data
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "aisleCode": "CODIGO-1",
    "code": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el rack …-….
- `invalid` (422): Diste la carga de … niveles y el rack tiene ….

### `safety_exception.grant`

Un supervisor autoriza, con motivo, que una norma de seguridad de política (pesados arriba por altura o por nivel, alto de estiba, datos faltantes) no detenga movimientos a una ubicación: para un artículo o cualquiera, por unas horas y un número de usos. Los límites físicos (carga del rack, peso o volumen de la ubicación, que no quepa, peso por altura del equipo) no tienen excepción.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `safety_exception.grant` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `locationCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `rule` | texto (1 a 40 caracteres) | sí |  |
| `sku` | texto (1 a 64 caracteres) | no |  |
| `ownerCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |  |
| `reason` | texto (10 a 500 caracteres) | sí |  |
| `hours` | entero (≥ 1, ≤ 72) | no | `8` |
| `maxUses` | entero (≥ 1, ≤ 100) | no | `1` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/safety_exception.grant
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "rule": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): "…" es un límite físico: nunca se excede y no tiene excepción. Usa otra ubicación o, si un dato está mal, corrige el maestro.
- `invalid` (422): La norma "…" no admite excepción. Las que sí: ….

### `safety_exception.revoke`

Retira una excepción de seguridad antes de que venza o se use. Queda en la auditoría con su motivo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `safety_exception.revoke` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `id` | texto (formato uuid) | sí |
| `reason` | texto (5 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/safety_exception.revoke
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la excepción.

## Consultas (solo lectura)

### `view.location_safety`

Revisa, sin mover nada, si una cantidad de un artículo puede entrar a una ubicación con todas las reglas (capacidad, carga del rack y normas de seguridad). Dice qué unidad física entra (pieza, caja o tarima y sus medidas), la altura y el nivel de la ubicación, la regla que la rechaza (si hay), si admite excepción y los avisos de datos faltantes.

Solo lectura. Permiso: `view.location_safety`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `locationCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |
| `sku` | texto (1 a 64 caracteres) | sí |
| `ownerCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | no |
| `qty` | número (> 0) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.location_safety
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

### `view.safety_exceptions`

Excepciones de seguridad de un almacén: quién las autorizó, por qué, cuántas veces se usaron y si siguen vigentes.

Solo lectura. Permiso: `view.safety_exceptions`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9._/-]+$`) | sí |  |
| `onlyLive` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.safety_exceptions
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
