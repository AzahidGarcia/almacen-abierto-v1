# Ambientes: producción, pruebas, desarrollo y archivo histórico

## En una pantalla

- **Qué es:** ambientes (producción, pruebas, desarrollo y archivo histórico): cómo saber en cuál estás y cómo llevar la configuración de uno a otro con un paquete que se exporta, se compara y se aplica.
- **Ve directo a:** [3. El flujo típico](#3-el-flujo-típico) · [4. Qué viaja en el paquete](#4-qué-viaja-en-el-paquete-y-qué-no) · [5. Leer el reporte de comparación](#5-cómo-leer-el-reporte-de-comparación) · [9. Comandos](#9-comandos) · [14. Copiar producción a pruebas](#14-copiar-producción-a-pruebas-anonimizada) · [17. Lo que falta](#17-lo-que-falta-o-está-simulado-honesto)

Casi todas las empresas tienen más de una copia del sistema. En una se trabaja
de verdad y en las otras se prueba, se programa o se consulta lo viejo. Este
manual explica qué es cada una y cómo pasar la configuración de una a otra sin
romper nada.

- **Parte 1, para todos** (no hace falta saber de sistemas): qué es cada
  ambiente, cómo saber en cuál estás, el flujo típico y qué hacer y qué no.
- **Parte 2, para técnicos**: variables, comandos, formato del archivo,
  conflictos y cómo resolverlos, copia anonimizada, archivo histórico y CI/CD.

---

# Parte 1 · Para todos

## 1. ¿Qué es un ambiente?

Piensa en un restaurante. La **cocina de servicio** es donde salen los platos
que se cobran: ahí no se experimenta. Antes de poner un platillo nuevo en el
menú, el chef lo prueba en una **cocina de pruebas** con los mismos
ingredientes. Y las comandas del año pasado se guardan en un **archivero**
por si alguien pregunta.

Con almacen-abierto es igual. Cada ambiente es una instalación completa (su
propio servidor y su propia base de datos) con un propósito distinto:

| Ambiente | Color en la barra | Para qué sirve | Quién entra | Datos | ¿Sale algo hacia afuera? |
|---|---|---|---|---|---|
| **Producción** | Verde | Operar: recibir, surtir, embarcar de verdad | Todo el personal | Los reales | Sí: pedidos al ERP, etiquetas a las impresoras, órdenes a los equipos |
| **Pruebas** | Ámbar | Probar un cambio (una regla, una ubicación nueva, un ajuste) antes de llevarlo a producción; capacitar | Supervisión, administración, quien capacita | Copia de producción **sin datos personales** | No (bloqueado), salvo que alguien técnico lo habilite a propósito |
| **Desarrollo** | Morado | Programar y experimentar | Quien programa | Inventados o de demo | No (bloqueado) |
| **Archivo histórico** | Gris | Consultar operación vieja (auditorías, reclamos, años anteriores) | Quien consulta | Una foto fija a una fecha | No, y además **no se puede capturar nada** |

Puedes tener más (por ejemplo uno de capacitación): cualquier nombre que no
sea uno de los cuatro se trata como **pruebas**, que es lo más seguro.

## 2. ¿Cómo sé en cuál estoy?

Arriba a la derecha de la app hay una etiqueta de color con el nombre del
ambiente: **PRODUCCIÓN** en verde, **PRUEBAS** en ámbar, **DESARROLLO** en
morado o **ARCHIVO HISTÓRICO** en gris. Fuera de producción también aparece
una franja delgada del mismo color en el borde de arriba de la pantalla.

Si no ves ninguna etiqueta, el servidor no dice en qué ambiente está: avisa a
quien lo instaló (le falta la variable `APP_ENV`, ver la parte 2).

> Regla de oro: **antes de capturar algo importante, mira el color.** Si vas a
> recibir un camión real y la barra está ámbar, estás en pruebas.

## 3. El flujo típico

```mermaid
flowchart LR
    D["Desarrollo<br/>(se programa y se prueba en corto)"] -->|"paquete de configuración"| P["Pruebas<br/>(supervisión revisa con datos parecidos a los reales)"]
    P -->|"paquete de configuración<br/>comparar → revisar → aplicar"| R["Producción<br/>(operación real)"]
    R -->|"respaldo diario, anonimizado"| P
    R -->|"respaldo a una fecha, solo consulta"| A["Archivo histórico"]
```

En palabras:

1. Alguien prepara un cambio de **configuración** (por ejemplo, ubicaciones
   nuevas, una regla de "nada de químicos sobre alimentos" o un rol nuevo) en
   desarrollo o directamente en pruebas.
2. Se **prueba** en pruebas: se reciben y surten pedidos de prueba para ver
   que la regla hace lo que se esperaba.
3. Desde pruebas se **descarga** un archivo con la configuración (el
   "paquete").
4. En producción se **compara** ese archivo: el sistema dice qué es nuevo,
   qué cambia (con el antes y el después) y qué choca. Nada se guarda todavía.
5. Una persona revisa el reporte y, si está de acuerdo, alguien técnico lo
   **aplica**. Todo entra de una vez o no entra nada, y queda en la auditoría.
6. De vez en cuando se **refresca** pruebas con una copia de producción sin
   datos personales, para que pruebas se parezca a la realidad.
7. Al cerrar un año (o cuando se necesite), se saca una copia de producción al
   **archivo histórico** para consultarla aparte.

### 3.1 Cómo se lleva un cambio de pruebas a producción

```mermaid
flowchart TD
    A["En pruebas: Administración → Ambientes → Descargar archivo"] --> B["En producción: Administración → Ambientes → elegir el archivo"]
    B --> C{"¿El reporte tiene conflictos?"}
    C -- "Sí" --> D["Leer el motivo de cada uno.<br/>Arreglarlo en pruebas o a mano en producción"]
    D --> A
    C -- "No, o son partes que no queremos llevar" --> E{"¿Los cambios son los esperados?"}
    E -- "No" --> F["No aplicar. Revisar qué cambió en pruebas"]
    E -- "Sí" --> G["Alguien técnico corre: pnpm entorno:aplicar archivo.json"]
    G --> H["Todo en una sola transacción, con permisos, auditoría y aprobaciones"]
    H --> I{"¿Algo pidió aprobación?"}
    I -- "Sí" --> J["Otra persona lo aprueba en Aprobaciones"]
    I -- "No" --> K["Listo. Comparar otra vez da 'nada que aplicar'"]
    J --> K
```

## 4. ¿Qué viaja en el paquete y qué no?

**Sí viaja** (la configuración y los datos maestros):

- Ajustes multinivel (de organización, almacén, zona, ubicación, clase, familia, artículo, dueño).
- Roles y sus permisos.
- Reglas: familias de artículos, grupos de almacenamiento y sus asignaciones,
  matriz de compatibilidad (húmedo contra seco, químicos contra alimentos),
  reglas propias (con su estado: borrador, en prueba, activa…).
- Almacenes, zonas, tipos de ubicación y ubicaciones.
- Artículos con sus unidades (pieza, caja, tarima, TI×HI), códigos de barras y manejo físico.
- Dueños de inventario.
- Plantillas de ola.
- Equipos externos (impresoras, escáneres, básculas…) **sin su token**.
- Vistas guardadas por rol.
- Campos personalizados (la definición, no los valores).

**No viaja** (es propio de cada ambiente):

- Inventario, movimientos, pedidos, recepciones, conteos, cargas: la
  **operación** nunca se copia con el paquete.
- Usuarios, contraseñas, segundo factor, sesiones y llaves de API.
- Tokens de equipos (en cada ambiente se da uno nuevo) y secretos de cualquier tipo.
- Datos personales: contactos de clientes y proveedores, direcciones de entrega, choferes.
- Vistas personales de cada persona.

Todo va **por código** ("almacén WH1", "ubicación A-01-01-01", "artículo
LECHE-1L"), nunca por número interno: esos números cambian de un ambiente a
otro y los códigos no.

## 5. Cómo leer el reporte de comparación

El reporte empieza con un resumen en pocas palabras y luego el detalle:

| Palabra | Qué quiere decir | ¿Qué pasa al aplicar? |
|---|---|---|
| **Nuevo** | Está en el archivo y no en este ambiente | Se crea |
| **Cambia** | Está en los dos, con datos distintos. Se muestra el antes → después | Se actualiza |
| **Igual** | Está en los dos, igual | No se toca |
| **Solo en destino** | Está en este ambiente y no en el archivo | **No se borra.** Solo se avisa (o se archiva si alguien técnico lo pide explícitamente) |
| **Conflicto** | Esa parte no se puede aplicar sin riesgo. Se dice por qué | **No se aplica** esa parte; lo demás sí |

Ejemplo de reporte:

```text
## En pocas palabras
- 12 cosas nuevas que se van a crear.
- 3 cosas que ya existen y cambian.
- 420 cosas iguales (no se tocan).
- 1 cosa que solo existe en el destino (no se borra; solo se avisa).
- 2 con conflicto: esas partes NO se aplican. Lee abajo el motivo de cada una.

## Conflictos (no se aplican)
- Ubicaciones · WH1/A-01-01-01: La ubicación tiene 24 unidades en este ambiente: no se cambian maxWeightKg. Vacíala o cámbiala a mano.
- Artículos y sus unidades · DEMO/LECHE-1L: La unidad CAJA cambia de 12 a 6 piezas y en este ambiente ya tiene 24 unidades: se rechaza ese cambio. Crea otra unidad (por ejemplo CAJA2).

## Cambios (antes → después)
- Almacenes · WH1
  - name: Nombre viejo → Almacén WH1
```

## 6. Qué hacer y qué no

**Sí:**

- Mira el color de la barra antes de capturar.
- Prueba todo cambio de reglas o ubicaciones en pruebas antes de llevarlo a producción.
- Compara siempre antes de aplicar, y lee los conflictos.
- Guarda los archivos de configuración con fecha (o en git, ver la parte 2): son el historial de qué se llevó y cuándo.
- Refresca pruebas con una copia anonimizada de producción cada cierto tiempo.

**No:**

- No captures operación real en pruebas ni pruebas en producción.
- No pases datos de personas (clientes, choferes, usuarios) a pruebas por fuera de la copia anonimizada.
- No habilites las salidas de pruebas (mensajes al ERP, impresoras de planta) "para ver qué pasa": un pedido de prueba puede llegar al ERP real.
- No uses el archivo histórico para capturar (no deja) ni para operar.
- No apliques un paquete si el reporte tiene cambios que nadie esperaba.

## 7. Pantalla Ambientes (Administración → Ambientes)

Quien tiene permiso ve, en el menú **Administración**, la entrada
**Ambientes** (junto a Ajustes). Ahí:

1. **Estás en**: el ambiente de este servidor y si salen mensajes e impresiones hacia afuera.
2. **Descargar la configuración de este ambiente**: baja el archivo (paquete).
3. **Ver qué cambiaría aquí**: eliges un archivo bajado de otro ambiente y
   aparece el resumen (nuevos, cambian, iguales, solo aquí, con conflicto),
   la lista de conflictos con su motivo, los cambios con antes y después, y
   lo nuevo. Se compara **y se ensaya** sin guardar nada.

Aplicar no se hace desde la web a propósito: es un cambio grande que corre
alguien técnico con un comando (parte 2), para que quede en una sola
transacción y con su reporte guardado.

---

# Parte 2 · Para técnicos

## 8. Marca de ambiente: `APP_ENV`

Cada servidor declara su ambiente con una variable de entorno:

| Variable | Valores | Efecto |
|---|---|---|
| `APP_ENV` | `produccion`, `pruebas`, `desarrollo`, `archivo` (acepta también `prod`, `test`, `qa`, `staging`, `dev`, `archive`…; cualquier otro valor = `pruebas`) | Etiqueta y color en la barra (`GET /api/environment`, pública); bloqueo de salidas fuera de producción; en `archivo` el bus rechaza toda captura |
| `PERMITIR_SALIDAS` | lista separada por comas: `webhooks`, `impresoras`, o `todas` | Fuera de producción, habilita a propósito esas salidas |

Qué se bloquea fuera de producción (código en `apps/server/src/core/ambiente.ts`):

- **Webhooks** (`webhook.deliver`, `modules/integrations.ts`): no se manda
  nada; la entrega queda registrada como fallida con el motivo, sin reintentos.
- **Impresión directa** por TCP a impresoras registradas (`label.print`,
  `lpn.print`): el comando responde con un conflicto claro. La impresión por
  gateway de equipos no se bloquea aquí: en una copia anonimizada los equipos
  quedan desactivados y con token nuevo, así que el gateway de la planta no
  puede conectarse.
- En **archivo** además el bus rechaza todo comando salvo los personales
  (`me.*`, vistas propias), para que se pueda entrar y consultar.

Sin `APP_ENV` el servidor se comporta como antes (sin etiqueta ni bloqueo)
para no romper instalaciones existentes, y `/api/doctor` (pantalla Seguridad)
avisa que falta. **Defínela en todos los servidores.**

## 9. Comandos

Todos trabajan contra la base de `DATABASE_URL` (el ambiente donde corren):
se **exporta en el origen** y se **compara/aplica en el destino**.

```bash
# En el ORIGEN (por ejemplo pruebas): genera el paquete
pnpm entorno:exportar -- --org MIEMPRESA --salida config/paquete.json
pnpm entorno:exportar -- --secciones ubicaciones,articulos --salida solo-maestros.json

# En el DESTINO (por ejemplo producción): compara y ensaya, sin guardar nada
pnpm entorno:comparar config/paquete.json -- --reporte comparacion.md --json comparacion.json

# En el DESTINO: compara, ensaya, pregunta y aplica en una sola transacción
pnpm entorno:aplicar config/paquete.json -- --usuario admin --reporte aplicado.md
```

En la imagen Docker (sin `tsx`): `docker compose exec app node dist/cli/entorno.js comparar /ruta/paquete.json`.

Opciones:

| Opción | Para qué |
|---|---|
| `--org CODIGO` | Organización. Si la base tiene una sola, no hace falta |
| `--usuario NOMBRE` | Quién aplica (por defecto `admin`). Sus permisos y su alcance aplican, y cada cambio queda en la auditoría a su nombre |
| `--secciones a,b` | Solo esas secciones al exportar |
| `--salida`, `--reporte`, `--json` | Archivos de salida (rutas desde donde escribes el comando) |
| `--archivar-sobrantes` | Archiva lo que solo existe en destino (por defecto solo se avisa). Nunca borra |
| `--si` | Aplica sin preguntar (CI) |
| `--falla-si-conflictos` | Código de salida 2 si hay conflictos (CI) |

También por API (permisos `environment.export` y `environment.compare`, el
rol admin los tiene; aparecen en el catálogo de Roles):

- `GET /api/environment/export` descarga el paquete (pasa por la consulta
  `view.environment_export`, que respeta el alcance por dueño de quien descarga).
- `POST /api/environment/compare` con `{ "paquete": {...}, "archivarSobrantes": false }`
  compara **y ensaya**. Devuelve `{ informe, texto }`.
- La consulta `view.environment_compare` compara sin ensayar (solo lectura).

## 10. Cómo funciona por dentro

Código: `apps/server/src/entorno/secciones.ts` (qué se lee y qué comandos
aplica cada sección) y `apps/server/src/entorno/paquete.ts` (exportar,
comparar, ensayar, aplicar, reporte).

1. **Planear.** En una transacción de solo lectura del destino se lee cada
   sección que trae el paquete y se cruza por clave (código). Cada registro
   sale `nuevo`, `cambiado` (lista de campos con antes y después), `igual` o
   `solo_destino`. Cada sección decide qué comandos del bus aplica y qué
   partes bloquea (con motivo).
2. **Ensayar.** Se ejecutan todos los comandos con `dryRun` en una
   transacción que se deshace al final, cada registro en su propio savepoint.
   Lo que falla (permisos, alcance, validaciones de negocio, reglas propias,
   referencias que no existen) se anota como conflicto y se quita del plan;
   se repite hasta que todo pase (lo que dependía de lo que falló también cae).
3. **Aplicar.** Lo que pasó el ensayo se ejecuta con `bus.executeInTx` dentro
   de **una sola transacción**: cada comando valida su entrada, permiso y
   alcance, deja su `command_log` y su auditoría, emite sus eventos y, si lo
   pide, crea su solicitud de aprobación. Si cualquier comando falla, se
   deshace todo y el reporte dice por qué.
4. **Idempotencia.** Aplicar dos veces el mismo archivo no cambia nada la
   segunda vez: la comparación sale toda "igual" y no hay comandos que ejecutar
   (lo prueba `ambientes.test.ts`). No se usan llaves de idempotencia fijas a
   propósito: si alguien cambió el destino a mano, se vuelve a comparar contra
   lo que hay hoy.

Orden: roles, dueños, clases, familias, tipos de ubicación, almacenes, zonas,
ubicaciones, artículos, grupos, asignaciones de grupo, compatibilidad, campos
personalizados, ajustes, reglas propias, plantillas de ola, equipos y vistas
por rol. Lo que se archiva va al final y en orden inverso.

## 11. Formato del archivo

JSON con llaves ordenadas (siempre se escribe igual: se puede versionar en git
y ver el diff). Ejemplo recortado:

```json
{
  "formato": "almacen-abierto/paquete-configuracion",
  "version": 1,
  "generado": "2026-12-23T20:00:00.000Z",
  "origen": { "ambiente": "pruebas", "organizacion": "MIEMPRESA" },
  "huella": "5b1c…",
  "secciones": {
    "almacenes": [{ "address": {}, "code": "WH1", "name": "Almacén WH1", "timezone": "America/Mexico_City" }],
    "ubicaciones": [{ "warehouseCode": "WH1", "code": "A-01-01-01", "zoneCode": "STO", "role": "storage", "maxWeightKg": 900, "pickSequence": 5, "...": "..." }],
    "articulos": [{ "ownerCode": "MIEMPRESA", "sku": "LECHE-1L", "baseUom": "PZA",
                    "uoms": [{ "uom": "CAJA", "factor": 12, "level": "case", "...": "..." }],
                    "barcodes": [{ "barcode": "7501055300013", "uom": "PZA" }], "...": "..." }],
    "ajustes": [{ "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "WH1", "warehouseCode": null, "value": "FEFO" }]
  }
}
```

`huella` es el sha256 de `secciones`: dos archivos con la misma huella traen
exactamente lo mismo. Un servidor rechaza paquetes de una versión más nueva
que la suya y secciones que no conoce.

| Sección | Clave | Comandos que usa |
|---|---|---|
| `roles` | código | `role.upsert` · archivar: `role.archive` |
| `duenos` | código | `owner.create` · archivar: `owner.archive` (pide aprobación) |
| `clases` | código | `item_class.create` |
| `familias` | código | `item_family.create`, `item_family.update` · archivar: `item_family.archive` |
| `tipos_ubicacion` | código | `location_type.create` |
| `almacenes` | código | `warehouse.create`, `warehouse.update` · archivar: `warehouse.archive` (pide aprobación) |
| `zonas` | almacén/código | `zone.create` |
| `ubicaciones` | almacén/código | `location.create`, `location.update` · archivar: `location.archive` |
| `articulos` | dueño/SKU | `item.create`, `item.update`, `item.uom_set`, `item.barcode_add`, `item.family_assign`, `item.handling_set` · archivar: `item.archive` |
| `grupos_almacenaje` | código | `storage_group.create`, `storage_group.update` · archivar: `storage_group.archive` |
| `grupos_asignaciones` | grupo/tipo/dueño/código | `storage_group.assign` · archivar: `storage_group.unassign` |
| `compatibilidad` | par de grupos/almacén/zona | `storage_group.rule_set` · archivar: `storage_group.rule_clear` |
| `campos_personalizados` | entidad/código | `custom_field.define` · archivar: `custom_field.archive` |
| `ajustes` | llave@nivel:almacén/código | `setting.set` · archivar: `setting.clear` (vuelve a heredar) |
| `reglas_propias` | código | `rule.create`, `rule.update`, `rule.set_status` (activar puede pedir aprobación) |
| `plantillas_ola` | almacén/código | `wave.template_set` |
| `equipos` | código | `device.register` (token nuevo en destino), `device.update` · archivar: `device.archive` |
| `vistas_por_rol` | rol/tabla/nombre | `view_pref.save` · archivar: `view_pref.archive` |
| `disenos` | tipo/almacén/clave (solo lo publicado: flujos de la pistola, macros y textos de comandos) | `flow.save_draft` + `flow.publish`, `macro.save_draft` + `macro.publish`, `command_text.publish` (se validan contra los comandos y reglas del destino; los avisos ya se aceptaron en el origen) · archivar: `flow.rollback`, `macro.rollback`, `command_text.rollback` |

## 12. Diferencias de información entre ambientes

Los ambientes nunca son idénticos. Lo que hay que saber:

- **Los ids no sirven entre ambientes**; por eso todo va por código. Si un
  código cambia de nombre (por ejemplo una ubicación renombrada), para el
  paquete es una ubicación nueva y la vieja queda "solo en destino".
- **El dueño por defecto se llama como la organización.** Usa el mismo código
  de organización en todos los ambientes (`pnpm org:create -- --org
  MIEMPRESA`); si no, los artículos del dueño por defecto salen como nuevos
  de otro dueño.
- **El destino tiene operación y el origen quizá no.** Por eso los cambios
  peligrosos con inventario se bloquean (sección 13).
- **El destino puede tener de más.** Empaques o códigos de barras extra en un
  artículo no cuentan como cambio (no hay comando para quitarlos y no
  estorban). Registros enteros de más salen como "solo en destino".
- **Algunos comandos solo agregan o cambian, no quitan.** Un valor vacío en el
  paquete para un campo que en destino tiene valor (por ejemplo la descripción
  de un grupo) no cuenta como cambio en las secciones marcadas así
  (roles, familias, almacenes, grupos).
- **Usuarios distintos.** Las vistas por rol viajan; las personales no. El
  operador asignado a un equipo no viaja.

## 13. Conflictos y cómo resolverlos

| Conflicto | Por qué se bloquea | Cómo resolverlo |
|---|---|---|
| "La ubicación … tiene N unidades: no se cambian …" | Cambiar capacidad, rol, temperatura o mezcla con mercancía adentro puede dejarla donde ya no cabe o no debe estar. Las secuencias de surtido y acomodo sí se cambian | Vacía la ubicación (mover) y vuelve a aplicar, o cámbiala a mano en destino si estás seguro |
| "… cambia de unidad base … y ya tiene movimientos" | Las cantidades guardadas significarían otra cosa (24 piezas pasarían a ser 24 litros) | Crea un artículo nuevo con otro SKU y archiva el viejo cuando se vacíe |
| "La unidad CAJA … cambia de 12 a 6 piezas y ya tiene …" | Lo contado en cajas cambiaría de cantidad | Crea otra unidad (CAJA2) en pruebas y vuelve a exportar |
| "Código repetido: … ya es del artículo …" | Un código de barras solo puede ser de un artículo | Quita el código del otro artículo en destino, o corrige el paquete |
| "Código repetido en el archivo" | El mismo código aparece dos veces en el paquete (archivo editado a mano) | Deja uno |
| "No hay un comando para cambiar …" (nombre de dueño, zona, clase, tipo de ubicación; zona o tipo de una ubicación; control de lote/serie/caducidad) | El sistema no tiene ese cambio como comando: se haría por fuera de las reglas | Hazlo a mano en destino si de verdad debe cambiar, o crea uno nuevo |
| "La familia … cambia de nivel" / "La regla … cambia de punto de enganche" / "El equipo … cambia de almacén, tipo o protocolo" | Son cambios de identidad | Crea uno nuevo con otro código |
| "Al ensayarlo falla: …" | Un comando del bus lo rechazó: permiso, alcance, validación, regla propia, algo que no existe en destino | Lee el mensaje: es el mismo que verías en pantalla |
| "No hay un comando para archivar …" | Con `--archivar-sobrantes`, esa sección no tiene archivado (zonas, clases, tipos de ubicación) | Se queda; archívalo a mano si hace falta |

Lo que pide aprobación de otra persona (archivar un dueño o un almacén,
activar una regla que bloquea) queda como solicitud en **Aprobaciones** y el
reporte lo lista en "Piden aprobación".

## 14. Copiar producción a pruebas (anonimizada)

```bash
PGPASSWORD=... PRUEBAS_ADMIN_PASSWORD='una-contraseña-larga-de-pruebas' \
scripts/copiar-produccion-a-pruebas.sh backups/almacen-20261223-0300.dump almacen_pruebas_20261223 admin
```

1. Restaura el respaldo diario (`pg_dump -Fc`, el de `docs/OPERACION.md`) en
   una base **nueva** con `scripts/restaurar-respaldo.sh` (nunca escribe sobre
   una base existente; nunca toca producción). Si el respaldo es el cifrado
   con age de `respaldo-externo.sh`, descífralo antes.
2. Corre `pnpm entorno:anonimizar -- --es-una-copia --conservar-usuario admin`
   con el dueño de la base (`MIGRATION_DATABASE_URL`). Se niega si
   `APP_ENV` es `produccion` o no está definido. Hace:
   - **Personas:** usuarios a `usuario-N` / "Usuario N" (salvo el que se
     conserva); contraseñas, segundo factor, sesiones y llaves de API de
     producción quedan inválidas. El usuario conservado entra con
     `PRUEBAS_ADMIN_PASSWORD` y debe activar su segundo factor otra vez.
   - **Datos personales:** contactos de socios vacíos; de las direcciones de
     entrega solo quedan ciudad, estado, código postal y país; choferes,
     placas, testigos e IPs anonimizados.
   - **Salidas:** webhooks apagados, sistemas externos archivados, equipos
     desactivados y con token nuevo (el gateway de la planta ya no conecta),
     impresoras apuntando a una dirección que no existe, entregas pendientes
     canceladas.
   - **Historial:** dentro de la auditoría, la bitácora de comandos, mensajes
     recibidos, eventos, aprobaciones, importaciones y trabajos se reemplaza
     el valor de las llaves personales (`shipTo`, `contact`, `username`,
     `displayName`, `email`, `phone`, `address`, `driverName`, `plates`…). El
     cuerpo de los mensajes recibidos se reemplaza completo.
3. Arranca el servidor de pruebas con `APP_ENV=pruebas` apuntando a la base
   nueva.

Lo que hay que saber:

- **La cadena de auditoría de la copia ya no verifica** (se cambió el
  historial). Es esperado; la de producción sigue intacta.
- Los nombres de artículos, clientes (razón social) y almacenes se quedan:
  son datos del negocio, no de personas. Si en tu caso un cliente es una
  persona física, su nombre sí queda: agrega la llave al arreglo
  `LLAVES_PERSONALES` o limpia `wms.partner.name` en tu propio script.
- Los campos personalizados con datos personales (si los definiste) no se
  limpian solos: revísalos.

## 15. Archivo histórico

almacen-abierto **nunca borra**: producción conserva todo. El archivo
histórico es una foto fija para consultar aparte (por ejemplo al cerrar el
año), sin cargar producción ni arriesgar cambios.

```bash
# De un respaldo diario:
scripts/crear-archivo-historico.sh backups/almacen-20261231-0300.dump almacen_archivo_2026

# De un instante exacto (PITR, ver docs/OPERACION.md):
scripts/restaurar-a-un-instante.sh base.tar wal/ '2026-12-31 23:59:00-06' /srv/archivo-2026
scripts/crear-archivo-historico.sh --solo-preparar almacen   # sobre esa base restaurada

# Congelada (solo lectura para todos; se consulta por SQL o BI, la web no abre sesiones):
CONGELAR=1 scripts/crear-archivo-historico.sh backups/....dump almacen_archivo_2026
```

El script crea el rol `wms_archivo` (solo `SELECT`) para reportes o una
herramienta de BI. Para consultarlo en la web arranca un servidor con
`APP_ENV=archivo MIGRATE_ON_START=false WORKER=false`: la barra sale en gris y
el bus rechaza todo comando de captura.

```mermaid
flowchart LR
    P["Producción<br/>(nunca borra)"] -->|"respaldo diario o PITR a una fecha"| R["Base restaurada nueva"]
    R -->|"crear-archivo-historico.sh"| A["Archivo histórico<br/>APP_ENV=archivo<br/>rol wms_archivo de solo lectura"]
    A --> W["Web: solo consulta"]
    A --> B["SQL / BI con wms_archivo"]
```

## 16. CI/CD sugerido

La configuración se puede tratar como código: el paquete vive en git y cada
cambio pasa por revisión.

```mermaid
flowchart LR
    T["Pruebas"] -->|"entorno:exportar (diario o a mano)"| G["PR en el repo de configuración<br/>(diff legible del JSON)"]
    G -->|"CI: entorno:comparar --falla-si-conflictos contra producción"| C["Reporte en el PR"]
    C -->|"aprobación de una persona (environment de GitHub con revisores)"| A["entorno:aplicar --si en producción"]
    A --> K["Guardar el reporte como artefacto"]
```

Ejemplo de trabajo de GitHub Actions (en un repositorio **privado** de
configuración; las credenciales van en *secrets*, nunca en el repo):

```yaml
name: Configuración a producción
on:
  pull_request: { paths: ['config/paquete.json'] }
  push: { branches: [main], paths: ['config/paquete.json'] }
jobs:
  comparar:
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: docker run --rm -v "$PWD/config:/config" -e DATABASE_URL="${{ secrets.PROD_DATABASE_URL }}" -e APP_ENV=produccion
               ghcr.io/TU_ORG/almacen-abierto:VERSION node dist/cli/entorno.js comparar /config/paquete.json
               --usuario despliegue --reporte /config/comparacion.md --falla-si-conflictos
      - uses: actions/upload-artifact@v4
        with: { name: comparacion, path: config/comparacion.md }
  aplicar:
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    environment: produccion   # pide la aprobación de un revisor antes de correr
    steps:
      - uses: actions/checkout@v4
      - run: docker run --rm -v "$PWD/config:/config" -e DATABASE_URL="${{ secrets.PROD_DATABASE_URL }}" -e APP_ENV=produccion
               ghcr.io/TU_ORG/almacen-abierto:VERSION node dist/cli/entorno.js aplicar /config/paquete.json
               --usuario despliegue --si --reporte /config/aplicado.md
```

Recomendaciones:

- Un usuario propio para despliegues (`despliegue`) con un rol que tenga solo
  los permisos de configuración: así la auditoría dice que fue el despliegue y
  no una persona.
- Comparar con el usuario de la app (`wms_app`): el ensayo escribe dentro de
  una transacción que se deshace, así que necesita los mismos privilegios que
  la app. No le des privilegios de dueño de la base.
- Si producción no es alcanzable desde el CI, corre los mismos comandos desde
  el servidor de producción con el archivo descargado del PR.
- La versión del servidor debe ser la misma (o más nueva) en el destino que en
  el origen; un paquete de versión más nueva se rechaza.

## 17. Lo que falta o está simulado (honesto)

- No viajan todavía: incompatibilidades de clases de riesgo, catálogo de
  cajas y tarimas, reglas de tarima, estándares de labor, reportes guardados,
  variantes de pantallas RF, slots fijos y reglas de reabasto, racks y
  pasillos con geometría, compartimentos, valores de campos personalizados,
  proveedores/clientes/transportistas y mapeos de integración (estos últimos
  son distintos por ambiente a propósito). Se agregan como secciones nuevas
  en `entorno/secciones.ts`.
- Un renombre de código se ve como "nuevo + solo en destino"; no hay
  detección de renombres.
- Cada registro es un comando: 20 mil ubicaciones nuevas tardan minutos (se
  ensayan y se aplican). Para cargas iniciales grandes sigue siendo mejor la
  migración por archivo (`docs/migracion.md`).
- La pantalla Ambientes no tiene prueba de Playwright propia; el servidor
  (exportar, comparar, aplicar, conflictos, idempotencia, anonimización,
  marca y bloqueo de salidas, archivo) está probado en
  `apps/server/test/ambientes.test.ts`.
- Los scripts de copia y archivo (`scripts/*.sh`) no corren en CI; usan
  `restaurar-respaldo.sh`, que sí tiene su trabajo de respaldo en CI.
