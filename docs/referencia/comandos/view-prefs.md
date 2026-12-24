# Vistas personalizadas

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/view-prefs.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 2 · Consultas: 1

## Comandos

### `view_pref.archive`

Archiva una vista guardada (deja de aparecer; no se borra). Las de un rol solo las archiva administración.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `me.view_pref` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `id` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/view_pref.archive
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la vista.

### `view_pref.save`

Guarda (o actualiza) una vista de una tabla: columnas visibles y su orden, filtros, búsqueda y orden, con nombre. Con roleCode la guarda para un rol (solo administración); con isDefault queda como la que se abre al entrar.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `me.view_pref` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `id` | texto (formato uuid) | no |  |
| `viewKey` | texto (patrón `^[a-z0-9][a-z0-9_.:-]{0,79}$`) | sí |  |
| `name` | texto (1 a 60 caracteres) | sí |  |
| `config` | objeto | sí |  |
| `config.order` | lista de texto (patrón `^[\p{L}\p{N}_ .-]{1,64}$`) (máximo 80) | no | `[]` |
| `config.hidden` | lista de texto (patrón `^[\p{L}\p{N}_ .-]{1,64}$`) (máximo 80) | no | `[]` |
| `config.filters` | objeto | no | `{}` |
| `config.search` | texto (hasta 100 caracteres) | no | `""` |
| `config.sort` | objeto o vacío (null) | no | `null` |
| `isDefault` | sí/no | no | `false` |
| `roleCode` | texto (1 a 40 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/view_pref.save
Content-Type: application/json

{
  "input": {
    "viewKey": "texto",
    "name": "Nombre de ejemplo",
    "config": {}
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `forbidden` (403): Solo administración fija vistas por rol.
- `not_found` (404): No encontré el rol "…".
- `not_found` (404): No encontré la vista.
- `invalid` (422): Una vista no se puede pasar a otra tabla: guárdala como nueva.
- `invalid` (422): Esa vista es personal: guárdala como nueva para el rol.
- `conflict` (409): Ya hay una vista "…" en esta tabla. Usa otro nombre o cambia la que ya existe.
- `invalid` (422): Máximo … vistas por tabla. Archiva alguna que ya no uses.

## Consultas (solo lectura)

### `view.view_prefs`

Tus vistas guardadas de las tablas de la app (columnas, filtros, orden) y las de tus roles, con cuál se abre por defecto en cada tabla.

Solo lectura. Permiso: `me.view`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `viewKey` | texto (patrón `^[a-z0-9][a-z0-9_.:-]{0,79}$`) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.view_prefs
Content-Type: application/json

{
  "input": {}
}
```
