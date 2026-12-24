# environment

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/environment.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 0 · Consultas: 2

## Consultas (solo lectura)

### `view.environment_compare`

Compara un paquete de configuración contra este ambiente: nuevo, cambiado (antes y después), solo en destino y conflictos. Sin ensayo; la ruta POST /api/environment/compare y `pnpm entorno:comparar` además ensayan cada cambio.

Solo lectura. Permiso: `environment.compare`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `paquete` | cualquiera | sí |  |
| `archivarSobrantes` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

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

Configuración y datos maestros de este ambiente como paquete por código (sin ids, tokens ni datos personales) para llevarla a otro ambiente. Secciones: roles, duenos, clases, familias, tipos_ubicacion, almacenes, zonas, ubicaciones, articulos, grupos_almacenaje, grupos_asignaciones, compatibilidad, campos_personalizados, ajustes, reglas_propias, plantillas_ola, equipos, vistas_por_rol, disenos.

Solo lectura. Permiso: `environment.export`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `secciones` | lista de texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.environment_export
Content-Type: application/json

{
  "input": {}
}
```
