# Equipos externos

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/devices.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 13 · Consultas: 6

## Comandos

### `device.archive`

Archiva un equipo: su token deja de servir al instante y sus órdenes pendientes se cancelan. No se borra nada.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `device.manage` | no | sí (cuenta para el congelamiento por ráfagas; su aprobación exige MFA) | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/device.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

### `device.command_ack`

El equipo confirma (ok) o rechaza (con motivo) una orden. Solo lo usa la ruta POST /api/devices/commands/:id/ack.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `device.io` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `commandId` | texto (formato uuid) | sí |
| `ok` | sí/no | sí |
| `reason` | texto (hasta 200 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/device.command_ack
Content-Type: application/json

{
  "input": {
    "commandId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "ok": false
  }
}
```

### `device.commands_take`

El equipo (o su gateway) recoge sus órdenes pendientes; quedan como enviadas. Solo lo usa la ruta GET /api/devices/commands.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `device.io` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `limit` | entero (≥ 1, ≤ 100) | no | `50` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/device.commands_take
Content-Type: application/json

{
  "input": {}
}
```

### `device.dispatch_robots`

Manda a la flota de robots las tareas de acomodo, reabasto y movimiento que salen de una zona con robots (ajuste devices.robot_fleet). Lo corre el worker.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `device.manage` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `limit` | entero (≥ 1, ≤ 500) | no | `100` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/device.dispatch_robots
Content-Type: application/json

{
  "input": {}
}
```

### `device.event`

Un equipo reporta un evento del contrato (escaneo, peso, RFID, desvío, luz, voz, robot…). Solo lo usa la ruta POST /api/devices/events.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `device.io` | no | no | no | core |

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/device.event
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "deviceCode": "CODIGO-1",
    "at": "2026-01-15T08:00:00Z",
    "type": "heartbeat"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `forbidden` (403): El evento es de otro equipo.

### `device.exception_resolve`

Cierra una excepción de equipo (desvío fallido, orden vencida, robot con error) con lo que se hizo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `device.resolve` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `id` | texto (formato uuid) | sí |
| `resolution` | texto (3 a 500 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/device.exception_resolve
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "resolution": "texto"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la excepción.
- `conflict` (409): La excepción ya estaba cerrada.

### `device.expire_commands`

Marca vencidas las órdenes que ningún equipo confirmó a tiempo y abre una excepción por cada una. Lo corre el worker cada pocos segundos.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `device.manage` | no | no | no | core |

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/device.expire_commands
Content-Type: application/json

{
  "input": {}
}
```

### `device.register`

Registra un equipo externo (escáner, impresora, báscula, RFID, banda, sorter, voz, luces, robots). Devuelve su token UNA sola vez.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `device.manage` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | sí |  |
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | sí |  |
| `name` | texto (1 a 120 caracteres) | sí |  |
| `kind` | uno de: `scanner`, `printer`, `scale`, `rfid_reader`, `conveyor`, `sorter`, `voice`, `light_module`, `robot_fleet`, `other` | sí |  |
| `protocol` | uno de: `keyboard_wedge`, `webhid`, `webserial`, `web_bluetooth`, `serial`, `tcp`, `mqtt`, `opcua`, `modbus_tcp`, `http`, `vda5050` | sí |  |
| `config` | objeto | no | `{}` |
| `assignedUsername` | texto (hasta 80 caracteres) | no |  |
| `stationLocationCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | no |  |
| `gatewayCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/device.register
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "kind": "scanner",
    "protocol": "keyboard_wedge"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): Ya hay un equipo con el código ….

### `device.rotate_token`

Da un token nuevo al equipo (se muestra una sola vez). El anterior deja de servir al instante o después de los minutos de gracia que indiques.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `device.manage` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | sí |  |
| `graceMinutes` | entero (≥ 0, ≤ 1440) | no | `0` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/device.rotate_token
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `device.say`

Manda un mensaje hablado al operador por el sistema de voz (por ejemplo el motivo de un error). Solo lo usa la ruta de eventos.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `device.io` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `operator` | texto (hasta 64 caracteres) | sí |
| `text` | texto (1 a 500 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/device.say
Content-Type: application/json

{
  "input": {
    "operator": "texto",
    "text": "texto"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Solo un equipo de voz habla.

### `device.test`

Manda una orden de prueba al equipo. El resultado llega cuando el equipo la confirma (ver la consulta view.device_command o la ruta /api/device-tools/test).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `device.manage` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/device.test
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): El equipo … está desactivado.

### `device.update`

Cambia nombre, configuración, operador asignado, estación, gateway o estado (activo / desactivado) de un equipo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `device.manage` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | sí |
| `name` | texto (1 a 120 caracteres) | no |
| `config` | objeto | no |
| `status` | uno de: `active`, `disabled` | no |
| `assignedUsername` | texto (hasta 80 caracteres) o vacío (null) | no |
| `stationLocationCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) o vacío (null) | no |
| `gatewayCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) o vacío (null) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/device.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Un equipo no puede ser su propio gateway.

### `lpn.epc_set`

Graba el EPC (etiqueta RFID) de un LPN, para reconocer tarimas y cajas completas en una lectura RFID. EPC vacío = quitarlo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `lpn.epc_set` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres, patrón `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | sí |
| `lpnCode` | texto (1 a 64 caracteres) | sí |
| `epc` | texto (hasta 80 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/lpn.epc_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "epc": "texto"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): El EPC debe ser hexadecimal (de 8 a 64 caracteres).
- `not_found` (404): No encontré el LPN "…".

## Consultas (solo lectura)

### `me.device_input`

Lo que tus equipos (escáner de anillo, báscula, lector RFID) le mandaron a tu pistola en los últimos minutos, después del último id que ya viste.

Solo lectura. Permiso: `me.device_input`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `afterId` | entero (≥ 0) | no | `0` |
| `limit` | entero (≥ 1, ≤ 200) | no | `50` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/me.device_input
Content-Type: application/json

{
  "input": {}
}
```

### `view.device_activity`

Bitácora de equipos: cada evento recibido y cada orden (en cola, enviada, confirmada, vencida), con su resultado. La más reciente primero.

Solo lectura. Permiso: `device.view`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `code` | texto | no |  |
| `warehouseCode` | texto | no |  |
| `beforeId` | entero (> 0) | no |  |
| `limit` | entero (≥ 1, ≤ 1000) | no | `200` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.device_activity
Content-Type: application/json

{
  "input": {}
}
```

### `view.device_command`

Estado de una orden a un equipo (en cola, enviada, confirmada, fallida, vencida) y su motivo.

Solo lectura. Permiso: `device.view`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `id` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.device_command
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la orden.

### `view.device_exceptions`

Excepciones de equipos para atender: desvíos fallidos en el sorter, órdenes sin confirmar, robots con error.

Solo lectura. Permiso: `device.view`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto | sí |  |
| `status` | uno de: `open`, `resolved`, `all` | no | `"open"` |
| `limit` | entero (≤ 1000) | no | `200` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.device_exceptions
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.devices`

Equipos registrados con su estado, última señal, último peso, órdenes pendientes y excepciones abiertas. Nunca muestra tokens.

Solo lectura. Permiso: `device.view`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto | no |  |
| `includeArchived` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.devices
Content-Type: application/json

{
  "input": {}
}
```

### `view.station_weight`

Último peso de una báscula (por ejemplo la de la mesa de empaque o de la recepción por peso), en kg, y si estaba estable.

Solo lectura. Permiso: `view.station_weight`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto | sí |  |
| `deviceCode` | texto | sí |  |
| `maxAgeSeconds` | entero (≥ 1, ≤ 3600) | no | `30` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.station_weight
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "deviceCode": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la báscula "…".
