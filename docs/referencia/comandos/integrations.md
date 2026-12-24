# Integraciones, EDI y webhooks

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/integrations.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 8 · Consultas: 7

## Comandos

### `endpoint.archive`

Desactiva un sistema externo: deja de aceptar sus mensajes.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `endpoint.archive` | puede pedirla | sí (cuenta para el congelamiento por ráfagas; su aprobación exige MFA) | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (1 a 64 caracteres) | sí |
| `reason` | texto (al menos 3 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/endpoint.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el endpoint "…".
- `not_found` (404): No encontré el comando "…".
- `forbidden` (403): "…" es destructivo y no se puede disparar desde una integración.

### `endpoint.create`

Registra un sistema externo (ERP, tienda, socio EDI) que manda o recibe mensajes.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `endpoint.create` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `code` | texto (1 a 64 caracteres) | sí |  |
| `name` | texto (1 a 120 caracteres) | sí |  |
| `secretEnv` | texto (patrón `^[A-Z][A-Z0-9_]{2,63}$`) | no |  |
| `requireSignature` | sí/no | no | `true` |
| `apiKeyName` | texto | no |  |
| `x12SenderId` | texto (hasta 15 caracteres) | no |  |
| `x12ReceiverId` | texto (hasta 15 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/endpoint.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Si pides firma, indica la variable de entorno donde vive el secreto (secretEnv).
- `not_found` (404): No encontré la llave de API "…".

### `integration.reprocess`

Vuelve a procesar un mensaje fallido con el mapeo vigente (por ejemplo después de corregir el mapeo o dar de alta el artículo).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `integration.reprocess` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `inboxId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/integration.reprocess
Content-Type: application/json

{
  "input": {
    "inboxId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el mensaje.
- `conflict` (409): El mensaje está …; solo se reprocesan los rechazados o en revisión.

### `inventory.publish_snapshot`

Publica el inventario disponible por artículo (evento inventory.snapshot; en X12 sale como 846).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `inventory.publish_snapshot` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `ownerCode` | texto (1 a 64 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/inventory.publish_snapshot
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `mapping.install_x12_defaults`

Instala mapeos listos para EDI 940 (pedido de salida) y 943 (aviso de llegada).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `mapping.install_x12_defaults` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `endpointCode` | texto (1 a 64 caracteres) | sí |
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `ownerCode` | texto (1 a 64 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/mapping.install_x12_defaults
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "warehouseCode": "CEDIS"
  }
}
```

### `mapping.publish`

Publica una versión nueva del mapeo de un tipo de mensaje a un comando. Las versiones anteriores se conservan.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `mapping.publish` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `endpointCode` | texto (1 a 64 caracteres) | sí |  |
| `messageType` | texto (patrón `^[a-z0-9_.-]+@[0-9]+$`) | sí |  |
| `targetCommand` | texto (1 a 64 caracteres) | sí |  |
| `mapping` | objeto | sí |  |
| `mapping.fields` | objeto | no | `{}` |
| `mapping.arrays` | objeto | no | `{}` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/mapping.publish
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "messageType": "texto",
    "targetCommand": "texto",
    "mapping": {}
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el endpoint "…".

### `webhook.deactivate`

Deja de mandar los avisos de una suscripción.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `webhook.deactivate` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `id` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/webhook.deactivate
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la suscripción.

### `webhook.subscribe`

Avisa a un sistema externo cuando pasa algo (por ejemplo order.shipped). Los avisos van firmados.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `webhook.subscribe` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `endpointCode` | texto (1 a 64 caracteres) | sí |  |
| `url` | texto (formato uri) | sí |  |
| `eventTypes` | lista de texto (al menos 1 caracteres) (mínimo 1, máximo 30) | sí |  |
| `format` | uno de: `json`, `x12` | no | `"json"` |
| `x12Set` | uno de: `846`, `856`, `944`, `945` | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/webhook.subscribe
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "url": "https://ejemplo.com/aviso",
    "eventTypes": [
      "texto"
    ]
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Para X12 indica qué documento mandar (944, 945, 856 u 846).
- `not_found` (404): No encontré el endpoint "…".
- `invalid` (422): El endpoint necesita un secreto (secretEnv) para firmar los avisos.

## Consultas (solo lectura)

### `mapping.test`

Prueba un mapeo contra un mensaje de ejemplo y muestra la entrada que recibiría el comando. No guarda nada.

Solo lectura. Permiso: `mapping.publish`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `messageType` | texto | sí |  |
| `mapping` | objeto | sí |  |
| `mapping.fields` | objeto | no | `{}` |
| `mapping.arrays` | objeto | no | `{}` |
| `sample` | texto (hasta 5242880 caracteres) | sí |  |
| `contentType` | texto | no | `"application/json"` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/mapping.test
Content-Type: application/json

{
  "input": {
    "messageType": "texto",
    "mapping": {},
    "sample": "texto"
  }
}
```

### `view.endpoints`

Sistemas externos registrados.

Solo lectura. Permiso: `view.endpoints`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.endpoints
Content-Type: application/json

{
  "input": {}
}
```

### `view.inbox`

Mensajes recibidos con su estado, para revisar y reprocesar.

Solo lectura. Permiso: `view.inbox`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `status` | uno de: `received`, `validated`, `executed`, `rejected`, `needs_review`, `pending_approval` | no |  |
| `limit` | entero (≤ 1000) | no | `200` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.inbox
Content-Type: application/json

{
  "input": {}
}
```

### `view.inbox_message`

Detalle de un mensaje: cuerpo original, entrada traducida y resultado.

Solo lectura. Permiso: `view.inbox_message`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `id` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.inbox_message
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el mensaje.

### `view.mapping_diff`

Diferencias entre dos versiones de un mapeo: qué campos se agregaron, quitaron o cambiaron.

Solo lectura. Permiso: `view.mapping_diff`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `endpointCode` | texto | sí |
| `messageType` | texto | sí |
| `from` | entero (> 0) | sí |
| `to` | entero (> 0) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.mapping_diff
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "messageType": "texto",
    "from": 1,
    "to": 1
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré alguna de las dos versiones del mapeo.

### `view.mappings`

Mapeos publicados por endpoint y tipo de mensaje.

Solo lectura. Permiso: `view.mappings`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `endpointCode` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.mappings
Content-Type: application/json

{
  "input": {}
}
```

### `view.webhooks`

Suscripciones de avisos y sus últimas entregas.

Solo lectura. Permiso: `view.webhooks`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.webhooks
Content-Type: application/json

{
  "input": {}
}
```
