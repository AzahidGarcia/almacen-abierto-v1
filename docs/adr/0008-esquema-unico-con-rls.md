# ADR 0008: Un solo esquema con RLS por organización y por dueño

Fecha: 2026-12-19 · Estado: aceptada

## Contexto
Una instalación puede tener varias organizaciones (demos, empresas de un
grupo, un proveedor que hospeda a varios clientes) y, dentro de una
organización, varios dueños de inventario que comparten almacén: los clientes
de un 3PL o los inquilinos de una plaza comercial con muelle común.

Opciones consideradas:
- Una base por organización: aislamiento fuerte, pero migraciones, respaldos y
  conexiones multiplicados.
- Un esquema por organización: lo mismo a menor escala, y consultas que cruzan
  esquemas.
- Un esquema con `org_id` en cada tabla y filtrado solo en el código: simple,
  pero un `WHERE` olvidado filtra datos de otra empresa.

## Decisión
- **Un esquema `wms`**, `org_id` en cada tabla y **Row Level Security** en
  todas (`007_rls.sql`, política `org_isolation`). El bus fija
  `wms.org_id` en cada transacción; la base devuelve solo filas de esa
  organización aunque el código olvide filtrar.
- **Por dueño**, políticas RESTRICTIVE de solo lectura (`090_owner_rls.sql`)
  activas cuando el usuario está limitado a ciertos dueños (`wms.owner_ids`).
- Los comandos no filtran por dueño en la base, porque deben ver lo físico de
  otros dueños para validar capacidad y mezcla en una ubicación compartida; el
  alcance por dueño se revisa en código (`core/owner-scope.ts`, desde
  `applyMovement`).
- Toda tabla nueva copia el patrón de `011_import_column_maps.sql`.

## Consecuencias
- Defensa en profundidad: código y base filtran.
- Una sola migración, un solo respaldo y un solo pool de conexiones.
- Las tablas hijas (líneas de pedido, asignaciones) sin `owner_id` se alcanzan
  solo por su documento padre, que sí está filtrado; una consulta futura que las
  lea directo debe filtrar (anotado en docs/procesos/escalas.md).
- Separar en comandos también por dueño queda como decisión pendiente
  (docs/DECISIONES.md).
