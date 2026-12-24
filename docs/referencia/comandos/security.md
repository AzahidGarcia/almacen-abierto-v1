# Seguridad: usuarios, roles, llaves y aprobaciones

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/security.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 14 · Consultas: 8

## Comandos

### `apikey.create`

Crea una llave de API con permisos mínimos. La llave se muestra una sola vez.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `apikey.create` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `name` | texto (1 a 80 caracteres) | sí |  |
| `permissions` | lista de texto (mínimo 1) | sí |  |
| `warehouseCode` | texto | no |  |
| `expiresInDays` | entero (≥ 1, ≤ 730) | no | `365` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/apikey.create
Content-Type: application/json

{
  "input": {
    "name": "Nombre de ejemplo",
    "permissions": [
      "texto"
    ]
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Una llave de API no puede tener todos los permisos: lista solo los necesarios.

### `apikey.revoke`

Revoca una llave de API de inmediato.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `apikey.revoke` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `id` | texto (formato uuid) | sí |
| `reason` | texto (al menos 3 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/apikey.revoke
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré una llave activa con ese id.

### `apikey.rotate`

Rota una llave de API: crea una nueva con los mismos permisos y deja la anterior viva solo unas horas para cambiarla sin cortar el servicio.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `apikey.rotate` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `id` | texto (formato uuid) | sí |  |
| `graceHours` | entero (≥ 0, ≤ 168) | no | `24` |
| `expiresInDays` | entero (≥ 1, ≤ 730) | no | `365` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/apikey.rotate
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré una llave activa con ese id.

### `approval.decide`

Aprueba o rechaza una solicitud de otra persona. Al aprobar, el comando se ejecuta en ese momento.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `approval.decide` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `approvalId` | texto (formato uuid) | sí |
| `decision` | uno de: `approve`, `reject` | sí |
| `note` | texto (hasta 500 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/approval.decide
Content-Type: application/json

{
  "input": {
    "approvalId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "decision": "approve"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la solicitud.
- `conflict` (409): La solicitud ya está ….
- `forbidden` (403): No puedes aprobar tu propia solicitud: tiene que ser otra persona.
- `forbidden` (403): Solo una persona puede aprobar.
- `forbidden` (403): La solicitud es de un almacén fuera de tu alcance.
- `forbidden` (403): Para aprobar una acción destructiva necesitas haber entrado con segundo factor (MFA).
- `forbidden` (403): Para aprobar necesitas también el permiso "…".
- `conflict` (409): Quien hizo la solicitud ya no está activo; la solicitud no puede ejecutarse.
- `forbidden` (403): La solicitud es de alguien que trabaja con dueños fuera de tu alcance.

### `me.mfa_begin`

Genera un secreto TOTP para activar el segundo factor con una app autenticadora. Si ya estaba activo, pide el código actual.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `me.mfa_begin` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `currentCode` | texto (patrón `^\d{6}$`) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/me.mfa_begin
Content-Type: application/json

{
  "input": {}
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `forbidden` (403): Solo para personas.
- `forbidden` (403): Ya tienes segundo factor: para cambiarlo escribe el código actual de tu app.

### `me.mfa_confirm`

Confirma el segundo factor con el código de la app.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `me.mfa_confirm` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (patrón `^\d{6}$`) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/me.mfa_confirm
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): El código no coincide. Revisa la hora de tu teléfono.

### `role.upsert`

Crea o cambia un rol con su lista de permisos. No deja a la organización sin ningún administrador.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `role.upsert` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (patrón `^[a-z0-9_-]+$`) | sí |
| `name` | texto (al menos 1 caracteres) | sí |
| `permissions` | lista de texto (mínimo 1) | sí |
| `description` | texto (hasta 500 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/role.upsert
Content-Type: application/json

{
  "input": {
    "code": "codigo-1",
    "name": "Nombre de ejemplo",
    "permissions": [
      "texto"
    ]
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `forbidden` (403): Solo un administrador puede crear roles con todos los permisos.
- `forbidden` (403): Solo un administrador puede cambiar un rol de administración.

### `security_alert.resolve`

Marca una alerta de seguridad como revisada.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `security_alert.resolve` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `id` | texto (formato uuid) | sí |
| `note` | texto (al menos 3 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/security_alert.resolve
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré una alerta abierta con ese id.

### `user.archive`

Desactiva un usuario y cierra sus sesiones. Requiere aprobación.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `user.archive` | puede pedirla | sí (cuenta para el congelamiento por ráfagas; su aprobación exige MFA) | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `username` | texto (3 a 80 caracteres, patrón `^[a-z0-9._@-]+$`) | sí |
| `reason` | texto (al menos 5 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/user.archive
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): No puedes desactivar tu propio usuario.

### `user.create`

Crea un usuario con sus roles y su alcance (almacenes y dueños).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `user.create` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `username` | texto (3 a 80 caracteres, patrón `^[a-z0-9._@-]+$`) | sí |  |
| `displayName` | texto (1 a 120 caracteres) | sí |  |
| `password` | texto (10 a 200 caracteres) | sí |  |
| `roles` | lista de texto (mínimo 1) | sí |  |
| `warehouseCodes` | lista de texto | no | `[]` |
| `allWarehouses` | sí/no | no | `false` |
| `ownerCodes` | lista de texto | no | `[]` |
| `allOwners` | sí/no | no | `true` |
| `mustChangePassword` | sí/no | no | `true` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/user.create
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "displayName": "Nombre de ejemplo",
    "password": "texto",
    "roles": [
      "texto"
    ]
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré alguno de los roles indicados (o está archivado).
- `forbidden` (403): Solo un administrador puede crear otro administrador.

### `user.reset_password`

Asigna una contraseña temporal; el usuario debe cambiarla al entrar.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `user.reset_password` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `username` | texto (3 a 80 caracteres, patrón `^[a-z0-9._@-]+$`) | sí |
| `password` | texto (10 a 200 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/user.reset_password
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "password": "texto"
  }
}
```

### `user.set_roles`

Reemplaza los roles de un usuario.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `user.set_roles` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `username` | texto (3 a 80 caracteres, patrón `^[a-z0-9._@-]+$`) | sí |
| `roles` | lista de texto (mínimo 1) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/user.set_roles
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "roles": [
      "texto"
    ]
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré alguno de los roles indicados (o está archivado).
- `forbidden` (403): Solo un administrador puede dar el rol de administración.

### `user.set_scope`

Define a qué almacenes y dueños tiene acceso un usuario.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `user.set_scope` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `username` | texto (3 a 80 caracteres, patrón `^[a-z0-9._@-]+$`) | sí |  |
| `warehouseCodes` | lista de texto | no | `[]` |
| `allWarehouses` | sí/no | no | `false` |
| `ownerCodes` | lista de texto | no | `[]` |
| `allOwners` | sí/no | no | `true` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/user.set_scope
Content-Type: application/json

{
  "input": {
    "username": "operador1"
  }
}
```

### `user.unfreeze`

Libera un usuario congelado por seguridad, después de revisar la alerta.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `user.unfreeze` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `username` | texto (3 a 80 caracteres, patrón `^[a-z0-9._@-]+$`) | sí |
| `note` | texto (al menos 5 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/user.unfreeze
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "note": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `forbidden` (403): No puedes liberar tu propio usuario: pide a otra persona.

## Consultas (solo lectura)

### `view.api_keys`

Llaves de API (sin el secreto).

Solo lectura. Permiso: `view.api_keys`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.api_keys
Content-Type: application/json

{
  "input": {}
}
```

### `view.approvals`

Solicitudes de aprobación dentro de tu alcance (almacenes y dueños), más las que tú pediste.

Solo lectura. Permiso: `view.approvals`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `status` | uno de: `pending`, `approved`, `rejected`, `executed`, `failed` | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.approvals
Content-Type: application/json

{
  "input": {}
}
```

### `view.audit`

Bitácora de auditoría.

Solo lectura. Permiso: `view.audit`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `entity` | texto | no |  |
| `entityId` | texto | no |  |
| `limit` | entero (≤ 1000) | no | `200` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.audit
Content-Type: application/json

{
  "input": {}
}
```

### `view.me`

Tu usuario, permisos y alcance.

Solo lectura. Permiso: `me.view`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.me
Content-Type: application/json

{
  "input": {}
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el usuario "…".
- `invalid` (422): Indica al menos un almacén o marca todos los almacenes.
- `invalid` (422): Indica al menos un dueño o marca todos los dueños.
- `forbidden` (403): No puedes dar acceso a almacenes fuera de tu propio alcance.
- `conflict` (409): Ese cambio dejaría a la organización sin ningún administrador activo. Primero da el rol de administración a otra persona.

### `view.roles`

Roles y permisos.

Solo lectura. Permiso: `view.roles`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.roles
Content-Type: application/json

{
  "input": {}
}
```

### `view.security_activity`

Actividad sensible de los últimos minutos contra sus umbrales de alerta (ajustes, archivados, permisos, exportaciones, entradas fallidas).

Solo lectura. Permiso: `view.security_activity`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.security_activity
Content-Type: application/json

{
  "input": {}
}
```

### `view.security_alerts`

Alertas de seguridad.

Solo lectura. Permiso: `view.security_alerts`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `open` | sí/no | no | `true` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.security_alerts
Content-Type: application/json

{
  "input": {}
}
```

### `view.users`

Usuarios, roles y estado de seguridad.

Solo lectura. Permiso: `view.users`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.users
Content-Type: application/json

{
  "input": {}
}
```
