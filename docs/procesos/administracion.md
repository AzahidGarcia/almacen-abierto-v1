# Administración sin programar: reportes, roles, campos propios y operación sin red

Bloque de la segunda ola. Cubre lo que un administrador o supervisor necesita
configurar sin pedirle nada a un programador, y lo que pasa en piso cuando la
red falla. Base: rama `fase-9` (commit 28560e6). Rama de trabajo: `ola2-admin`.

## 1. Por qué importa (visto desde una implementación real)

En una implementación de WMS, las semanas que más duelen no son las de
configurar ubicaciones, sino las de "nos falta un dato": el número de registro
sanitario del medicamento, la temporada del juguete, el número de parte del
fabricante de una balata, el centro de costos del pedido. Si cada dato nuevo
exige un cambio de código, el sistema se queda atrás de la operación. Lo mismo
con reportes ("necesito lo que caduca en 30 días por pasillo, en Excel, cada
lunes") y con roles ("el supervisor de noche no debe aprobar ajustes").

Los WMS comerciales resuelven esto con campos genéricos (varios agregan cinco
"campos libres" a LPN y tarima, por ejemplo), editores de reportes y roles
agrupados por proceso. Aquí se diseñó desde cero con la misma intención, sin
copiar pantallas ni textos de nadie.

## 2. Catálogo de procesos

### 2.1 Definir un campo personalizado
- **Quién**: administración (`custom_field.define`).
- **Qué se configura**: entidad (artículo, ubicación, dueño, socio, pedido,
  línea de pedido, ASN, recepción, LPN), código estable, etiqueta, tipo (texto
  con largo máximo, número con mínimo y máximo, fecha, lista de valores, sí/no),
  obligatorio, ayuda para quien captura, orden.
- **Variantes**: campo obligatorio solo para lo nuevo; lista cerrada de valores;
  campo que solo se llena después (por ejemplo, las placas al abrir la recepción).
- **Excepciones y qué hace el sistema**:
  - Se quiere cambiar el tipo de un campo que ya tiene valores → se rechaza con
    cuántos valores hay; la salida es crear otro campo y archivar el viejo.
  - Se quita de la lista un valor que ya usan registros → se rechaza y dice cuántos.
  - Se marca obligatorio un campo nuevo con miles de artículos existentes → se
    acepta y avisa que se exige desde ese momento (no bloquea editar lo viejo
    en otras cosas).
  - Lista con valores repetidos (por mayúsculas) → se rechaza.
  - Se archiva un campo → deja de pedirse y mostrarse; los valores se conservan
    y vuelven si se define otra vez.

### 2.2 Capturar valores
- **Quién**: quien da de alta (supervisión, integraciones, migración);
  corrección suelta por supervisión (`custom_field.set_values`).
- **Dónde**: en el alta y la edición de cada entidad (`customFields`), en la
  plantilla de migración (`customFields.<codigo>`, `lines.customFields.<codigo>`),
  y suelto para lo que no tiene pantalla de edición (LPN, línea de pedido).
- **Excepciones**:
  - Falta un obligatorio en el alta → no se crea nada (misma transacción).
  - Valor fuera de lista o de rango, fecha imposible (30 de febrero), texto
    demasiado largo, "quizá" en un sí/no → mensaje con el valor y lo permitido.
  - Código de campo mal escrito → se rechaza con la lista de códigos válidos
    (evita datos que se pierden en silencio).
  - Vaciar un obligatorio en edición → se rechaza.
  - Usuario de un dueño intenta tocar un registro de otro dueño → fuera de alcance.
  - Valor que llega de Excel como número de serie de fecha o "sí" → se convierte.

### 2.3 Armar, guardar, compartir y exportar un reporte
- **Quién**: supervisión arma y comparte (`report.save`); quien tenga
  `report.run` corre lo compartido con su rol.
- **Qué se configura**: fuente, columnas (incluidos campos personalizados),
  filtros, agrupación y totales, orden, nombre, roles con los que se comparte;
  topes `report.max_rows` y `report.timeout_seconds`.
- **Excepciones**:
  - Columna, fuente u operador que no está en la lista permitida → se rechaza
    al ensayar y al guardar (nunca llega a la base).
  - Valor de filtro con comillas, `%` o intentos de inyección → va como
    parámetro y se busca literal.
  - Sumar o promediar una columna de texto → se rechaza.
  - Ordenar por una columna que no está en el reporte → se explica.
  - Reporte enorme → se corta en el tope y se avisa "agrega filtros"; consulta
    lenta → se corta por tiempo con el mismo consejo.
  - Usuario limitado a un almacén o a un dueño → la base y el armador filtran;
    nunca ve filas ajenas aunque el reporte compartido no tenga ese filtro.
  - Reporte no compartido con mi rol → no aparece ni corre.
  - Otro supervisor quiere cambiar mi reporte → no puede; lo guarda como suyo.
  - Texto que parece fórmula de Excel en un CSV → se antepone apóstrofo.

### 2.4 Mantener roles
- **Quién**: administración (y quien tenga `role.upsert`).
- **Qué se configura**: código, nombre, para qué sirve, permisos por proceso o
  uno por uno, comodines por proceso (`pick.*`).
- **Excepciones**:
  - El último administrador se quita el rol, se le quita `*` al rol de
    administración o se archiva → se rechaza todo el cambio.
  - Archivar un rol con usuarios → se rechaza con la lista de usuarios.
  - Asignar un rol archivado → se rechaza.
  - Un no administrador intenta dar o cambiar el rol de administración → se rechaza.
  - Un comando nuevo de un plugin → aparece solo en el catálogo con su
    descripción (o en "Otros" si su prefijo no es de un proceso conocido).

### 2.5 Ajustes por artículo-almacén
- **Caso**: el mismo SKU se maneja distinto según el almacén (FEFO en el CEDIS
  que surte tiendas, FIFO en la bodega; vida útil mínima distinta por canal).
- **Qué se configura**: cualquier ajuste que ya admite artículo y almacén, en
  el nivel `item_warehouse`.
- **Excepciones**: ajuste que no admite ese nivel → se rechaza; el almacén sale
  de la ubicación cuando la regla solo conoce la ubicación; quitar el ajuste
  vuelve a heredar.
- **Artículo-dueño**: en este modelo cada artículo pertenece a un dueño
  (`item.owner_id`, único por dueño y SKU), así que "artículo" ya es
  "artículo-dueño". No se agregó otro nivel.

### 2.6 Surtido sin red
- **Caso real**: la señal se pierde en pasillos de rack metálico, cámaras de
  refrigeración o al fondo del patio.
- **Flujo**: con red la terminal guarda los flujos y la lista de tareas; sin red
  sigue mostrándolas (con aviso y hora de la copia), deja tomar y confirmar, y
  encola cada comando con su llave de idempotencia; al volver la red manda la
  cola en orden.
- **Excepciones**:
  - La respuesta del servidor se pierde pero el servidor sí aplicó → la cola
    reenvía con la misma llave y el servidor devuelve el resultado original
    (no duplica).
  - Otra persona tomó la tarea mientras no había red → `task_taken`; la
    terminal muestra "Conflicto al sincronizar" con el detalle; no se mueve
    inventario.
  - Otra persona ya terminó la tarea → `task_closed`, igual que arriba.
  - Una tarea con confirmación en cola → se oculta de la lista para no surtirla
    dos veces.
  - El servidor rechaza por otra razón (saldo, ubicación) → queda en "Sin enviar"
    como error, nunca se pierde en silencio.

## 3. Fuentes públicas consultadas

Usadas solo para entender prácticas comunes; nada de su texto, pantallas ni
código se copió.

1. Oracle WMS Cloud 25A, campos personalizados en LPN de entrada y salida y
   tarima (cinco campos libres, uso en reglas, API y exportación):
   https://docs.oracle.com/en/cloud/saas/readiness/logistics/25a/wms25a/25A-wms-wn-f36617.htm
2. NetSuite, permisos de Warehouse Management agrupados por proceso (entradas,
   inventario, salidas) con roles de gerente y operador:
   https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/section_156520480478.html
3. Microsoft Dynamics 365, configuración de campos de la app móvil de almacén
   (modo de captura, tipo de entrada):
   https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/configure-app-field-names-priorities-warehouse
4. Cleverence, recepción sin red: cola local, llave de idempotencia por
   transacción, reglas deterministas de conflicto y precarga de datos:
   https://www.cleverence.com/articles/business-blogs/offline-warehouse-receiving-4837/
5. OWASP, inyección de fórmulas en CSV (caracteres que la disparan y mitigación):
   https://community.owasp.org/attacks/CSV_Injection
6. AWS Prescriptive Guidance, recomendaciones de seguridad por filas (RLS) en
   PostgreSQL multi-inquilino:
   https://docs.aws.amazon.com/prescriptive-guidance/latest/saas-multitenant-managed-postgresql/rls.html

## 4. Matriz de brechas

Estado contra `fase-9` (antes) y contra esta rama (después). Pruebas en
`apps/server/test/administracion.test.ts` salvo que se diga otra cosa.

| Proceso / excepción | Antes | Después | Evidencia |
|---|---|---|---|
| Definir campos por entidad (9 entidades, 5 tipos) | falta | cumple | `custom_field.define`; prueba "define campos de cada tipo…" |
| Obligatorio en alta (no crea nada si falta) | falta | cumple | misma prueba |
| Valor fuera de lista / rango / fecha / sí-no / código mal escrito | falta | cumple | "rechaza valores fuera de la lista…" |
| Edición parcial, vaciar opcional, no vaciar obligatorio, auditoría | parcial (`attributes` libre, sin validar) | cumple | "en edición solo cambia lo que viene…" |
| Campos en ubicación, socio, pedido, líneas, ASN, recepción | falta | cumple | "ubicación, dueño, socio, pedido…" |
| Captura suelta (LPN) y aislamiento por dueño | falta | cumple | "captura valores sueltos de un LPN…" (RLS `owner_isolation`) |
| Cambio de tipo / quitar valor en uso / archivar | falta | cumple | "no deja romper datos guardados…" |
| Campos en plantilla de migración e importación | falta | cumple | "la plantilla de migración trae una columna por campo…"; `/api/import/template` |
| Campos en formularios de alta y edición | falta | cumple | `components/CustomFields.tsx` en `SchemaForm`; pantalla `/campos` |
| Acceso de reglas a campos | falta | cumple | `wms.custom_values()`, `getCustomValues()`, `getCustomValuesMany()` |
| Reportes: fuentes, columnas, filtros, orden | falta (solo KPIs fijos) | cumple | "arma un reporte de inventario…" |
| Reportes: agrupar y totalizar | falta | cumple | "agrupa y totaliza…" |
| Reportes: lista permitida / inyección / `%` literal | falta | cumple | "solo acepta columnas y operadores…" |
| Reportes: alcance por dueño y almacén, tope de filas | falta | cumple | "respeta el alcance por dueño y por almacén…" |
| Reportes: guardar, compartir con rol, cambios ajenos, archivar | falta | cumple | "guarda, comparte con un rol…" |
| Exportar XLSX y CSV (con protección de fórmulas) | parcial (CSV de tablas en el navegador) | cumple | "exporta a XLSX y a CSV por HTTP…"; `/api/reports/export` |
| Límite de tiempo de reporte | parcial (20 s general) | cumple | `report.timeout_seconds` (sin prueba automática: ver pendientes) |
| Roles: catálogo por proceso con descripción | falta | cumple | "el catálogo agrupa los permisos…" (todo comando aparece) |
| Roles: copiar, editar, usuarios por rol, archivar | parcial (`role.upsert` por API) | cumple | "copia un rol, lo edita…"; pantalla `/roles` |
| No dejar la organización sin administrador | falta | cumple | "nunca deja a la organización sin administrador" |
| Ajustes artículo-almacén | falta | cumple | "el mismo artículo usa FEFO en un almacén y FIFO en otro" |
| Ajustes artículo-dueño | cumple (el artículo es de un dueño) | cumple | modelo de datos `item.owner_id` |
| Sin red: cola con idempotencia | cumple (cola) / falta (tareas sin red) | cumple | `lib/offline.ts`; "el mismo comando reenviado con su llave…" |
| Sin red: copia de tareas y flujos | falta | cumple | `cachedQuery`, `useCachedQuery`; `apps/e2e/tests/sin-red.spec.ts` |
| Sin red: conflicto visible | parcial (fallido genérico en "Sin enviar") | cumple | `reason` task_taken/task_closed; banner en RF; "si otra persona tomó la tarea…" |
| Prueba e2e cortando la red | falta | escrita (no corrida aquí) | `apps/e2e/tests/sin-red.spec.ts` |

## 5. Decisiones de diseño

- **Valores en tabla propia** (`custom_field_value`) y no en `attributes`:
  solo artículo y ubicación tienen `attributes` y ahí viven llaves del núcleo
  (`abc_class`, `fixed_location`); no hay que alterar nueve tablas que otros
  bloques también cambian; cada valor guarda quién y cuándo; se aísla por dueño
  en la base. Costo: una lectura extra por registro (en reportes, un `LATERAL`
  por entidad usada).
- **Reportes sin SQL del usuario**: cada fuente es un `FROM` fijo con columnas
  fijas; los campos personalizados entran con su código como parámetro. Se
  arma con `unsafe` solo con texto de la lista permitida y valores `$n`.
- **Armar al vuelo pide `report.save`**: quien solo corre reportes no puede
  explorar fuentes completas, solo lo que le compartieron.
- **El último administrador** se revisa después del cambio dentro de la misma
  transacción: si queda en cero, se revierte todo.

## 6. Pendiente (dicho con honestidad)

- **La prueba e2e sin red no se corrió aquí**: esta máquina no tiene
  navegadores. Se escribió para CI (Chromium, Firefox, WebKit, celular y
  tableta) y se validó que Playwright la lista; la lógica de servidor que la
  respalda sí está probada.
- **LPN obligatorio en alta**: los LPN se crean implícitamente al recibir o
  traspasar; un campo obligatorio de LPN no se exige ahí (solo se captura con
  `custom_field.set_values`). Cuando el bloque "lpn" agregue su comando de alta,
  basta con `customFields: customFieldsInput('lpn')` y `saveCustomFields(...)`.
- **Artículos creados al vuelo en recepción ciega** no exigen campos obligatorios.
- **Campos en la terminal RF**: no se agregó un paso para capturar campos
  personalizados en los flujos de piso (por ejemplo placas al abrir recepción).
- **Reportes programados** (enviar el Excel cada lunes por correo): no se hizo;
  requiere el canal de correo y la cola de trabajos.
- **El tope de tiempo del reporte** no tiene prueba automática (forzar una
  consulta lenta en CI es frágil).
- **Sin red, la copia de tareas** es la última vista con red; una tarea nueva
  liberada mientras no hay señal no aparece hasta reconectar.
- **Faltante sin red** (`pick.short`) sigue necesitando red: pide un conteo y
  busca otra ubicación en el servidor.
