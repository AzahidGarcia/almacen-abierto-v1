# observabilidad

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/observabilidad.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 1 · Consultas: 2

## Comandos

### `error.resolve`

Marca un grupo de errores como resuelto, con una nota. Si el error vuelve a pasar, el grupo se reabre solo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `support.resolve` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `fingerprint` | texto (patrón `^[0-9a-f]{8,64}$`) | sí |
| `note` | texto (hasta 500 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/error.resolve
Content-Type: application/json

{
  "input": {
    "fingerprint": "texto"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré ese grupo de errores.
- `invalid` (422): Ese grupo ya estaba resuelto.

## Consultas (solo lectura)

### `view.errors`

Errores recientes agrupados por huella (mismo error, mismo lugar): cuántas veces, primera y última vez, código de rastreo de ejemplo, comando o pantalla, usuario y mensaje.

Solo lectura. Permiso: `support.view`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `level` | uno de: `error`, `aviso`, `todos` | no | `"error"` |
| `source` | uno de: `servidor`, `worker`, `web`, `pistola`, `gateway` | no |  |
| `includeResolved` | sí/no | no | `false` |
| `search` | texto (hasta 100 caracteres) | no |  |
| `sinceHours` | entero (≥ 1, ≤ 2160) | no | `168` |
| `limit` | entero (≥ 1, ≤ 500) | no | `100` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.errors
Content-Type: application/json

{
  "input": {}
}
```

### `view.trace`

Todo lo de un código de rastreo: comandos, fallas, eventos, trabajos y errores, y los pasos medidos con su tiempo. Acepta el código completo o sus primeros 8 caracteres.

Solo lectura. Permiso: `support.view`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `traceId` | texto (patrón `^[0-9a-f]{8,32}$`) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.trace
Content-Type: application/json

{
  "input": {
    "traceId": "texto"
  }
}
```
