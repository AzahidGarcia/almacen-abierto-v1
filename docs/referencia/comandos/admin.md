# Administración: campos, roles y reportes

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/admin.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 5 · Consultas: 5

## Comandos

### `custom_field.archive`

Archiva un campo personalizado: deja de pedirse y de mostrarse. Sus valores se conservan y vuelve si se define otra vez.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `custom_field.archive` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `entity` | uno de: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | sí |
| `code` | texto (patrón `^[a-z][a-z0-9_]{0,39}$`) | sí |
| `reason` | texto (al menos 3 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/custom_field.archive
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "code": "a",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré un campo activo "…" de ….

### `custom_field.define`

Crea o cambia un campo personalizado de una entidad (artículo, ubicación, pedido...): tipo, si es obligatorio y valores permitidos.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `custom_field.define` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `entity` | uno de: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | sí |  |
| `code` | texto (patrón `^[a-z][a-z0-9_]{0,39}$`) | sí |  |
| `label` | texto (1 a 80 caracteres) | sí |  |
| `dataType` | uno de: `text`, `number`, `date`, `list`, `boolean` | sí |  |
| `required` | sí/no | no | `false` |
| `options` | lista de texto (1 a 80 caracteres) (máximo 200) | no | `[]` |
| `minValue` | número | no |  |
| `maxValue` | número | no |  |
| `maxLength` | entero (≥ 1, ≤ 2000) | no |  |
| `help` | texto (hasta 300 caracteres) | no |  |
| `sortOrder` | entero | no | `0` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/custom_field.define
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "code": "a",
    "label": "texto",
    "dataType": "text"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Un campo de tipo lista necesita sus valores permitidos (options).
- `invalid` (422): Solo los campos de tipo lista llevan valores permitidos.
- `invalid` (422): Hay valores repetidos en la lista.
- `invalid` (422): El mínimo no puede ser mayor que el máximo.
- `conflict` (409): El campo … ya tiene … valores de tipo …: no se puede cambiar a …. Crea un campo nuevo y archiva este.
- `conflict` (409): Hay … registros con …: cámbialos antes de quitar esos valores de la lista.

### `custom_field.set_values`

Captura o corrige campos personalizados de un registro existente (por ejemplo un LPN o una línea de pedido). Un valor vacío lo quita, salvo si es obligatorio.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `custom_field.set_values` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `entity` | uno de: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | sí |
| `ref` | objeto | sí |
| `ref.entityId` | texto (formato uuid) | no |
| `ref.sku` | texto | no |
| `ref.ownerCode` | texto | no |
| `ref.warehouseCode` | texto | no |
| `ref.code` | texto | no |
| `ref.kind` | uno de: `supplier`, `customer`, `carrier` | no |
| `ref.orderNumber` | texto | no |
| `ref.lineNo` | entero (> 0) | no |
| `ref.asnNumber` | texto | no |
| `ref.receiptNumber` | texto | no |
| `values` | objeto | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/custom_field.set_values
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "ref": {},
    "values": {}
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): No mandaste ningún valor.

### `role.archive`

Archiva un rol que ya nadie usa. No se puede si todavía tiene usuarios.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `role.upsert` | no | sí (cuenta para el congelamiento por ráfagas; su aprobación exige MFA) | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto | sí |
| `reason` | texto (al menos 3 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/role.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el rol "…".
- `conflict` (409): El rol ya está archivado.
- `forbidden` (403): Solo un administrador puede archivar un rol de administración.
- `conflict` (409): El rol todavía lo tienen: …. Cámbiales el rol primero.

### `role.copy`

Crea un rol nuevo copiando los permisos de otro, para ajustarlo después (por ejemplo "Supervisión de turno noche").

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `role.upsert` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `fromCode` | texto | sí |
| `code` | texto (patrón `^[a-z0-9_-]+$`) | sí |
| `name` | texto (1 a 80 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/role.copy
Content-Type: application/json

{
  "input": {
    "fromCode": "CODIGO-1",
    "code": "codigo-1",
    "name": "Nombre de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el rol "…".
- `conflict` (409): Ya existe un rol con el código ….

## Consultas (solo lectura)

### `view.custom_field_check`

Prueba un valor contra la definición de un campo sin guardar nada (para la pantalla y la plantilla de migración).

Solo lectura. Permiso: `view.custom_fields`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `entity` | uno de: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | sí |
| `code` | texto (patrón `^[a-z][a-z0-9_]{0,39}$`) | sí |
| `value` | cualquiera | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.custom_field_check
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "code": "a",
    "value": null
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el campo "…".

### `view.custom_fields`

Campos personalizados definidos, por entidad, con cuántos registros tienen valor.

Solo lectura. Permiso: `view.custom_fields`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `entity` | uno de: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | no |  |
| `includeArchived` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.custom_fields
Content-Type: application/json

{
  "input": {}
}
```

### `view.custom_values`

Valores de los campos personalizados de un registro.

Solo lectura. Permiso: `view.custom_fields`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `entity` | uno de: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | sí |
| `ref` | objeto | sí |
| `ref.entityId` | texto (formato uuid) | no |
| `ref.sku` | texto | no |
| `ref.ownerCode` | texto | no |
| `ref.warehouseCode` | texto | no |
| `ref.code` | texto | no |
| `ref.kind` | uno de: `supplier`, `customer`, `carrier` | no |
| `ref.orderNumber` | texto | no |
| `ref.lineNo` | entero (> 0) | no |
| `ref.asnNumber` | texto | no |
| `ref.receiptNumber` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.custom_values
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "ref": {}
  }
}
```

### `view.permission_catalog`

Todos los permisos (comandos y consultas) agrupados por proceso, con su descripción, para armar roles.

Solo lectura. Permiso: `view.roles`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.permission_catalog
Content-Type: application/json

{
  "input": {}
}
```

### `view.role_users`

Usuarios que tienen un rol.

Solo lectura. Permiso: `view.roles`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.role_users
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```
