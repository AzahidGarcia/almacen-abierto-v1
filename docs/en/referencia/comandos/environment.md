# environment

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/environment.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 0 · Queries: 2

## Queries (read only)

### `view.environment_compare`

Compares a configuration package against this environment: new, changed (before and after), only in destination, and conflicts. No dry run; the route POST /api/environment/compare and `pnpm entorno:comparar` also dry-run each change.

Read only. Permission: `environment.compare`.

| Field | Type | Required | Default |
|---|---|---|---|
| `paquete` | any | yes |  |
| `archivarSobrantes` | yes/no | no | `false` |

Minimal example (required fields only):

```http
POST /api/queries/view.environment_compare
Content-Type: application/json

{
  "input": {
    "paquete": null
  }
}
```

### `view.environment_export`

This environment's configuration and master data as a code-based package (no ids, tokens or personal data) to take to another environment. Sections: roles, duenos, clases, familias, tipos_ubicacion, almacenes, zonas, ubicaciones, articulos, grupos_almacenaje, grupos_asignaciones, compatibilidad, campos_personalizados, ajustes, reglas_propias, plantillas_ola, equipos, vistas_por_rol, disenos.

Read only. Permission: `environment.export`.

| Field | Type | Required |
|---|---|---|
| `secciones` | list of text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.environment_export
Content-Type: application/json

{
  "input": {}
}
```
