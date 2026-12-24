# Pantallas y pistola RF

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/ui.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 0 · Consultas: 3

## Consultas (solo lectura)

### `view.rf_scan`

Qué se sabe del artículo recién escaneado en la pistola: si maneja lote, caducidad, serie, peso variable o temperatura, y (con receiptId) cuánto falta recibir de él en el ASN. Sirve para no preguntar pasos que no aplican.

Solo lectura. Permiso: `view.lookup`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto | sí |
| `code` | texto (1 a 120 caracteres) | sí |
| `receiptId` | texto (formato uuid) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.rf_scan
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `view.rf_speed`

Atajos de velocidad de la pistola RF vigentes en tu almacén (qué pasos se saltan solos).

Solo lectura. Permiso: `me.view`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.rf_speed
Content-Type: application/json

{
  "input": {}
}
```

### `view.theme`

Tema visual vigente y, si hay, el paquete de tema (variables y CSS) en "paquete".

Solo lectura. Permiso: `me.view`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.theme
Content-Type: application/json

{
  "input": {}
}
```
