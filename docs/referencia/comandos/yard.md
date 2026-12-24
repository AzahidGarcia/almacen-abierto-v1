# Andenes y citas

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/yard.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 3 · Consultas: 2

## Comandos

### `crossdock.direct`

Pasa lo recibido directo a preparación para un pedido: queda asignado y surtido, listo para empacar o embarcar.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `crossdock.direct` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |
| `orderId` | texto (formato uuid) | sí |
| `stagingLocationCode` | texto (1 a 64 caracteres) | sí |
| `qty` | número (> 0) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/crossdock.direct
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "stagingLocationCode": "A-01-01-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): Esa tarea no es un acomodo pendiente.
- `conflict` (409): Esa mercancía va a cuarentena o retención: no se puede mandar directo.
- `invalid` (422): … no es preparación ni embarque.
- `conflict` (409): Ese pedido ya no necesita este artículo.
- `invalid` (422): No queda cantidad por mandar.
- `conflict` (409): No se encontró lo movido en preparación.

### `dock.schedule`

Agenda una cita de andén. Rechaza choques de horario en el mismo andén.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `dock.schedule` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `dockLocationCode` | texto (1 a 64 caracteres) | sí |  |
| `kind` | uno de: `inbound`, `outbound` | sí |  |
| `startsAt` | texto (formato date-time) | sí |  |
| `minutes` | entero (≥ 10, ≤ 1440) | no | `60` |
| `carrierCode` | texto (1 a 64 caracteres) | no |  |
| `reference` | texto (hasta 100 caracteres) | no |  |
| `note` | texto (hasta 500 caracteres) | no |  |
| `expectedEquipment` | texto (1 a 40 caracteres) | no |  |
| `expectedSeal` | texto (1 a 40 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/dock.schedule
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "dockLocationCode": "A-01-01-1",
    "kind": "inbound",
    "startsAt": "2026-01-15T08:00:00Z"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): … no es un andén.
- `conflict` (409): El andén … ya tiene una cita a esa hora (…, …).
- `not_found` (404): No encontré el transportista "…".

### `dock.update`

Marca una cita como llegó, terminada, cancelada o no se presentó.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `dock.update` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `appointmentId` | texto (formato uuid) | sí |
| `status` | uno de: `arrived`, `done`, `cancelled`, `no_show` | sí |
| `note` | texto (hasta 500 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/dock.update
Content-Type: application/json

{
  "input": {
    "appointmentId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "status": "arrived"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la cita.
- `conflict` (409): La cita ya está ….

## Consultas (solo lectura)

### `view.crossdock_opportunities`

Mercancía recién recibida (en acomodo pendiente) que ya tiene un pedido esperando.

Solo lectura. Permiso: `crossdock.direct`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.crossdock_opportunities
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.dock_schedule`

Agenda de andenes de un día.

Solo lectura. Permiso: `view.dock_schedule`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `date` | texto (patrón `^\d{4}-\d{2}-\d{2}$`) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.dock_schedule
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "date": "texto"
  }
}
```
