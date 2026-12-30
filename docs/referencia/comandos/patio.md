# Patio

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/patio.ts`) con `pnpm docs:generate`. No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 20 · Consultas: 6

## Comandos

### `yard.area_create`

Crea un área del patio: entrada, salida, estacionamiento, vacíos o lavado.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `yard.area_create` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `code` | texto (1 a 64 caracteres) | sí |
| `name` | texto (1 a 80 caracteres) | sí |
| `kind` | uno de: `entry`, `exit`, `parking`, `empty`, `wash` | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/yard.area_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "kind": "entry"
  }
}
```

### `yard.check_in`

Entrada por caseta: registra el equipo, operador, placas y sello; lo enlaza con su cita (que queda activa) y le asigna cajón. Si algo no cuadra (sin cita, fuera de horario, sello distinto) queda en espera o retenido según los ajustes.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `yard.check_in` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `carrierCode` | texto (1 a 64 caracteres) | no |  |
| `number` | texto (1 a 40 caracteres) | sí |  |
| `kind` | uno de: `trailer`, `container`, `tractor`, `truck` | no | `"trailer"` |
| `loadState` | uno de: `loaded`, `empty` | sí |  |
| `refrigerated` | sí/no | no | `false` |
| `driverName` | texto (hasta 120 caracteres) | no |  |
| `plate` | texto (hasta 20 caracteres) | no |  |
| `sealNumber` | texto (1 a 40 caracteres) | no |  |
| `appointmentId` | texto (formato uuid) | no |  |
| `appointmentReference` | texto (hasta 100 caracteres) | no |  |
| `slotCode` | texto (1 a 64 caracteres) | no |  |
| `note` | texto (hasta 500 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/yard.check_in
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "loadState": "loaded"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el transportista "…".
- `conflict` (409): El equipo … ya está dentro del patio de … (…, desde …). Si salió sin registrarse, regístrale la salida primero.
- `not_found` (404): No encontré la cita en este almacén.
- `not_found` (404): No encontré una cita pendiente con referencia "…".
- `conflict` (409): La cita … …: reagenda o entra sin cita.
- `conflict` (409): … El almacén no permite la entrada en ese caso.
- `not_found` (404): No encontré el cajón "…".
- `conflict` (409): El cajón … está ocupado por ….
- `conflict` (409): El cajón … está reservado para otro movimiento.

### `yard.check_out`

Salida por caseta. Un equipo cargado solo sale con su carga cerrada y el sello registrado (el leído debe coincidir); un vacío sale sin sello. No sale si está retenido o si su cita sigue activa.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `yard.check_out` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `number` | texto (1 a 40 caracteres) | sí |
| `carrierCode` | texto (1 a 64 caracteres) | no |
| `sealNumber` | texto (1 a 40 caracteres) | no |
| `leaveLoadedReason` | texto (3 a 300 caracteres) | no |
| `driverName` | texto (hasta 120 caracteres) | no |
| `plate` | texto (hasta 20 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/yard.check_out
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El equipo … está retenido: …. Libéralo antes de que salga.
- `conflict` (409): La carga … del equipo … sigue abierta: ciérrala antes de que salga.
- `conflict` (409): El equipo … sigue cargado con lo que trajo: descárgalo o indica el motivo para que salga cargado (rechazo, devolución).
- `conflict` (409): El equipo … va cargado y no tiene sello registrado: séllalo (yard.seal_record apply).
- `invalid` (422): Escanea el sello del equipo ….
- `conflict` (409): El sello leído … no coincide con el registrado …: revisa antes de dejarlo salir.
- `conflict` (409): La cita … sigue activa: ciérrala (dock.update) antes de la salida.

### `yard.correct_location`

Corrige dónde está un equipo cuando el sistema lo tiene en otro lado (error de captura o movimiento no registrado). Queda en bitácora con motivo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `yard.correct_location` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `number` | texto (1 a 40 caracteres) | sí |
| `carrierCode` | texto (1 a 64 caracteres) | no |
| `placeCode` | texto (1 a 64 caracteres) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/yard.correct_location
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "placeCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El sistema ya tiene a … en ….
- `conflict` (409): … tiene registrado el equipo …: corrige primero ese.

### `yard.door_block`

Bloquea una puerta (rampa dañada, limpieza, mantenimiento). Cancela los movimientos que iban hacia ella.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `yard.door_block` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `doorCode` | texto (1 a 64 caracteres) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/yard.door_block
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "doorCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la puerta "…".
- `conflict` (409): La puerta … ya está bloqueada: ….

### `yard.door_set`

Da de alta o cambia una puerta de andén: dirección (entrada, salida o ambas) y si es refrigerada. La puerta es una ubicación de andén existente.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `yard.door_set` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `locationCode` | texto (1 a 64 caracteres) | sí |  |
| `direction` | uno de: `inbound`, `outbound`, `both` | no | `"both"` |
| `refrigerated` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/yard.door_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): … no es una ubicación de andén (recepción, embarque o preparación).
- `conflict` (409): Ya hay un cajón de patio llamado ….

### `yard.door_unblock`

Libera una puerta bloqueada.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `yard.door_unblock` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `doorCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/yard.door_unblock
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "doorCode": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la puerta "…".
- `conflict` (409): La puerta … no está bloqueada.

### `yard.hold`

Retiene un equipo (inspección, documentos, sello dudoso): no va a puerta ni sale hasta que lo liberen.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `yard.hold` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `number` | texto (1 a 40 caracteres) | sí |
| `carrierCode` | texto (1 a 64 caracteres) | no |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/yard.hold
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El equipo … ya está retenido: ….

### `yard.load_update`

Enlace con la carga del camión: el módulo de cargas avisa el número de carga y si está abierta (loading) o cerrada (closed). Al cerrarse, el equipo queda cargado.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `yard.load_update` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `number` | texto (1 a 40 caracteres) | sí |
| `carrierCode` | texto (1 a 64 caracteres) | no |
| `loadReference` | texto (1 a 100 caracteres) | sí |
| `status` | uno de: `loading`, `closed`, `none` | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/yard.load_update
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "loadReference": "texto",
    "status": "loading"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Un tractor no lleva carga.
- `conflict` (409): El equipo … tiene abierta la carga ….

### `yard.mark_no_shows`

Marca como "no se presentó" las citas pendientes cuya hora más la tolerancia ya pasó (para correr al final de cada turno o por un trabajo programado).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `yard.mark_no_shows` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/yard.mark_no_shows
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `yard.move_cancel`

Cancela un movimiento pendiente y libera el destino reservado.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `yard.move_cancel` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/yard.move_cancel
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El movimiento ya está cerrado.

### `yard.move_claim`

El patiero toma un movimiento: queda asignado a él y empieza a contar su tiempo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `yard.move_claim` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/yard.move_claim
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El movimiento ya está cerrado.
- `conflict` (409): Ese movimiento ya lo tomó otra persona.

### `yard.move_confirm`

El patiero confirma un movimiento escaneando el equipo, dónde lo recogió y dónde lo dejó. Rechaza puertas ocupadas o bloqueadas; si el destino no es el de la tarea pide motivo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `yard.move_confirm` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `taskId` | texto (formato uuid) | no |
| `number` | texto (1 a 40 caracteres) | sí |
| `carrierCode` | texto (1 a 64 caracteres) | no |
| `fromCode` | texto (1 a 64 caracteres) | no |
| `toCode` | texto (1 a 64 caracteres) | sí |
| `overrideReason` | texto (3 a 300 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/yard.move_confirm
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "toCode": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El equipo … no está en …: el sistema lo tiene en …. Si de verdad estaba ahí, corrige su ubicación (yard.correct_location) y vuelve a confirmar.
- `invalid` (422): Escanea dónde recogiste el equipo (el sistema lo tiene en …).
- `conflict` (409): El equipo … ya está en ….
- `conflict` (409): Esa tarea no es del equipo … o ya se cerró.
- `conflict` (409): Ese movimiento lo tiene asignado otra persona.
- `conflict` (409): Destino equivocado: la tarea indica … y escaneaste …. Llévalo a … o indica el motivo del cambio.
- `conflict` (409): No hay una tarea para mover … y el almacén no permite movimientos sin tarea.
- `conflict` (409): La puerta … está reservada para el equipo ….
- `conflict` (409): El cajón … está ocupado por ….
- `conflict` (409): El cajón … está reservado para el equipo ….

### `yard.move_release`

El patiero suelta un movimiento para que lo tome alguien más.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `yard.move_release` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `taskId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/yard.move_release
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): Ese movimiento no está tomado.
- `conflict` (409): Ese movimiento lo tiene otra persona.

### `yard.move_request`

Crea una tarea para el patiero: mover un equipo a una puerta o a un cajón. Con toDoorCode="auto" sugiere la puerta libre adecuada (dirección, refrigerada, la de su cita).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `yard.move_request` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `number` | texto (1 a 40 caracteres) | sí |  |
| `carrierCode` | texto (1 a 64 caracteres) | no |  |
| `toDoorCode` | texto (1 a 64 caracteres) | no |  |
| `toSlotCode` | texto (1 a 64 caracteres) | no |  |
| `priority` | entero (≥ 1, ≤ 99) | no | `50` |
| `note` | texto (hasta 300 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/yard.move_request
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El equipo … ya tiene un movimiento pendiente: termínalo o cancélalo.
- `conflict` (409): No hay puerta libre para … (dirección y tipo adecuados, sin bloquear ni reservar).
- `not_found` (404): No encontré la puerta "…".
- `conflict` (409): La puerta … ya está reservada para el equipo ….
- `conflict` (409): El equipo … ya está en la puerta ….
- `not_found` (404): No encontré el cajón "…".
- `conflict` (409): El cajón … está ocupado por ….
- `conflict` (409): El cajón … ya está reservado para el equipo ….
- `not_found` (404): No encontré el movimiento de patio.

### `yard.release`

Libera un equipo en espera o retenido (por ejemplo, después de revisar el sello) para que pueda ir a una puerta.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `yard.release` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `number` | texto (1 a 40 caracteres) | sí |
| `carrierCode` | texto (1 a 64 caracteres) | no |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/yard.release
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El equipo … no está en espera ni retenido.

### `yard.seal_record`

Registra el sello: verify = compara el que se lee con el registrado (si no coincide, retiene); apply = sello nuevo al terminar de cargar; remove = se cortó para descargar; broken = llegó roto (retiene).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `yard.seal_record` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `number` | texto (1 a 40 caracteres) | sí |
| `carrierCode` | texto (1 a 64 caracteres) | no |
| `action` | uno de: `verify`, `apply`, `remove`, `broken` | sí |
| `sealNumber` | texto (1 a 40 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/yard.seal_record
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "action": "verify"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Escanea el número de sello.

### `yard.set_load_state`

Cambia si el equipo está cargado o vacío (por ejemplo, al terminar de descargar).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `yard.set_load_state` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `number` | texto (1 a 40 caracteres) | sí |
| `carrierCode` | texto (1 a 64 caracteres) | no |
| `loadState` | uno de: `loaded`, `empty` | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/yard.set_load_state
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "loadState": "loaded"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Un tractor no lleva carga.

### `yard.slot_archive`

Archiva un cajón del patio. No se puede si tiene equipo o un movimiento hacia él.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `yard.slot_archive` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `slotCode` | texto (1 a 64 caracteres) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/yard.slot_archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "slotCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el cajón "…".
- `conflict` (409): El cajón … ya está archivado.
- `conflict` (409): El cajón … tiene el equipo …: muévelo antes de archivar.
- `conflict` (409): Hay un movimiento pendiente hacia el cajón ….

### `yard.slot_create`

Crea cajones en un área del patio (uno o varios códigos). Un cajón no puede llamarse igual que una ubicación del almacén.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `yard.slot_create` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `areaCode` | texto (1 a 64 caracteres) | sí |  |
| `codes` | lista de texto (1 a 64 caracteres) (mínimo 1, máximo 300) | sí |  |
| `refrigerated` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/yard.slot_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "areaCode": "CODIGO-1",
    "codes": [
      "texto"
    ]
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el área de patio "…".
- `invalid` (422): El área … está archivada.
- `invalid` (422): Hay códigos de cajón repetidos en la lista.
- `conflict` (409): Ya hay ubicaciones con esos códigos: ….

## Consultas (solo lectura)

### `view.yard`

Mapa del patio: áreas con sus cajones, puertas con su estado (libre, ocupada, reservada, bloqueada) y lo que está en caseta.

Solo lectura. Permiso: `view.yard`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.yard
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_alerts`

Alertas del patio: estancia larga, detención corriendo, citas que no llegaron, retenidos y en espera, equipo equivocado en la puerta, equipo en una puerta distinta a la de su cita, cita terminada con el equipo aún en la puerta y puertas bloqueadas con equipo.

Solo lectura. Permiso: `view.yard_alerts`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.yard_alerts
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_equipment`

Equipo en el patio (o también el que ya salió) con estancia, tiempo libre y minutos de detención.

Solo lectura. Permiso: `view.yard_equipment`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `includeDeparted` | sí/no | no | `false` |
| `days` | entero (≥ 1, ≤ 365) | no | `7` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.yard_equipment
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_history`

Bitácora del patio: llegada, movimientos, sellos, retenciones y salida de un equipo (o de todo el patio).

Solo lectura. Permiso: `view.yard_history`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `number` | texto (1 a 40 caracteres) | no |  |
| `days` | entero (≥ 1, ≤ 365) | no | `7` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.yard_history
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_moves`

Movimientos del patio: pendientes (por prioridad) o terminados recientes.

Solo lectura. Permiso: `view.yard_moves`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `status` | uno de: `active`, `done`, `cancelled` | no | `"active"` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.yard_moves
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_my_moves`

Movimientos que el patiero tiene o puede tomar, en el formato de tareas de la pantalla RF.

Solo lectura. Permiso: `yard.move_confirm`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `kind` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.yard_my_moves
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
