# Buenas prácticas para meter cambios sin romper la operación

## En una pantalla

- **Qué es:** cómo meter un cambio (ajuste, regla, flujo, comando) sin romper la operación: camino desarrollo → pruebas → producción, ensayo, versiones y vuelta atrás, quién aprueba, ventanas de cambio y cómo nombrar comandos, ajustes y códigos.
- **Ve directo a:** [1. La regla de oro](#1-la-regla-de-oro) · [2. El camino de un cambio](#2-el-camino-de-un-cambio-desarrollo--pruebas--producción) · [5. Versión y vuelta atrás](#5-versión-y-vuelta-atrás) · [9. Resumen](#9-resumen) · [15. Lista de verificación](#15-lista-de-verificación-antes-de-subir-un-cambio)

almacen-abierto está hecho para adaptarse: ajustes por almacén, reglas
propias, pantallas RF con variantes, campos personalizados, comandos propios
en la capa local. Todo eso es poder, y el poder mal usado para un almacén a
media mañana. Este manual dice cómo meter un cambio de forma que, si sale mal,
se note en pruebas y no en piso, y cómo nombrar las cosas para que dentro de
un año alguien más entienda qué hizo cada una.

- **Parte 1, para todos:** el camino de un cambio, ensayo, vuelta atrás,
  quién aprueba, cuándo se cambia y cómo se avisa al piso.
- **Parte 2, convenciones de nombres:** las que de verdad sigue el código
  (comandos, consultas, ajustes, eventos, reglas, flujos, códigos de
  ubicaciones y artículos, campos personalizados).
- **Parte 3, qué no hacer** y la **lista de verificación** antes de subir un
  cambio.

Relacionados: [ambientes](ambientes.md) (cómo llevar la configuración de un
ambiente a otro), [apariencia y temas](temas.md), el
[manual de administración](administracion/estandar.md) y las
[recetas del manual técnico](tecnico/estandar.md#17-recetas-cómo-agregar-cosas).

---

# Parte 1 · Para todos

## 1. La regla de oro

> **Nada se cambia por primera vez en producción.** Todo cambio se prueba en
> otro ambiente, se ensaya contra datos parecidos a los reales, tiene una
> forma conocida de regresar y alguien distinto de quien lo hizo lo revisa.

Un cambio que parece pequeño (un ajuste de tolerancia, un paso oculto en la
pistola) se multiplica por cada operador y cada escaneo del día. Por eso el
sistema ya trae candados: cada cambio de configuración es un comando auditado,
con historial y regreso; las reglas propias se simulan antes de activarse; las
variantes de pantalla se validan antes de guardarse. Este manual explica cómo
usarlos en orden.

## 2. El camino de un cambio: desarrollo → pruebas → producción

El orden es el del [manual de ambientes](ambientes.md#3-el-flujo-típico):
**desarrollo** (donde se programa o se arma el cambio con datos de demo),
**pruebas** (donde supervisión lo revisa con una copia anonimizada de
producción) y **producción** (operación real). Un cambio de pura
configuración (un ajuste, una regla, una variante de pantalla) puede nacer
directo en pruebas; uno de código siempre empieza en desarrollo.

```mermaid
flowchart LR
    I(["Idea o problema<br/>en piso"]) --> D["Desarrollo<br/>se arma el cambio"]
    D --> E["Ensayo (dryRun)<br/>y pruebas automáticas"]
    E --> P["Pruebas<br/>supervisión lo usa con<br/>datos parecidos a los reales"]
    P --> R{"¿Alguien distinto<br/>lo aprobó?"}
    R -- "no" --> D
    R -- "sí" --> V["Ventana de cambio<br/>y aviso al piso"]
    V --> X["Producción<br/>comparar → aplicar"]
    X --> O{"¿Primer turno<br/>sin problemas?"}
    O -- "sí" --> F(["Cerrar el cambio"])
    O -- "no" --> B["Regresar<br/>(sección 5)"]
    B --> D
```

En palabras:

1. **Escribe qué quieres lograr y cómo vas a saber que funcionó.** "Que nadie
   acomode químicos arriba de alimentos; se nota porque la pistola lo
   bloquea con un mensaje claro."
2. **Ármalo en desarrollo o en pruebas**, nunca en producción.
3. **Ensaya y prueba** (sección 4).
4. **Pide revisión** a alguien distinto (sección 6).
5. **Llévalo a producción** en la ventana acordada (sección 7) con el paquete
   de configuración: comparar, revisar el reporte, aplicar
   ([ambientes, 3.1](ambientes.md#31-cómo-se-lleva-un-cambio-de-pruebas-a-producción)).
6. **Avisa al piso** antes y acompaña el primer turno (sección 8).
7. **Si algo falla, regresa** primero y averigua después (sección 5).

## 3. Cambios pequeños, uno a la vez

- **Un cambio, un propósito.** No mezcles "subir la tolerancia de
  sobre-recepción" con "ocultar el paso de lote": si algo sale mal no sabrás
  cuál fue.
- **Del nivel más chico al más grande.** La configuración es multinivel
  (organización, almacén, zona, tipo de ubicación, ubicación; clase, familia,
  artículo). Prueba el cambio en un almacén o una zona antes de ponerlo para
  toda la organización.
- **Regla propia nueva: primero en "solo avisar".** Una regla que avisa
  (`warn`) no detiene a nadie; cuando veas en su bitácora que avisa lo que
  debe y nada más, cámbiala a bloquear (`block`).
- **Pocas cosas por paquete.** Un paquete de configuración con tres cambios se
  revisa en minutos; uno con trescientos no lo revisa nadie de verdad.

## 4. Siempre con ensayo y con prueba

**Ensayo (`dryRun`).** Cualquier comando se puede correr "en seco": hace todo
(valida, aplica reglas, mueve inventario dentro de la transacción) y al final
lo deshace. Lo que ves es exactamente lo que pasaría, sin dejar nada escrito
([manual técnico, 4.3](tecnico/estandar.md#43-ensayo-dryrun)). Úsalo así:

| Qué cambias | Cómo ensayarlo |
|---|---|
| Un ajuste | Corre en ensayo los comandos que lo usan (por ejemplo una recepción con sobre-recepción) en pruebas |
| Una regla propia | **Simular** en la pantalla Reglas propias (`rule.simulate`) contra un caso armado o contra los últimos movimientos ([administración, 9.4](administracion/estandar.md#94-simular)) |
| Una variante de pantalla RF | **Validar** antes de **Guardar** ([administración, 12.2](administracion/estandar.md#122-pantallas-rf-sin-romper-el-flujo)) y recorrer el flujo en pruebas con una pistola o un celular |
| Un paquete de configuración | `pnpm entorno:comparar`: ensaya cada cambio contra el destino y lo que fallaría sale como conflicto ([ambientes, 9](ambientes.md#9-comandos)) |
| Una carga masiva | La importación valida fila por fila en ensayo antes de aplicar ([migración](../migracion.md)) |
| Código (comando, extensión, regla en código) | Pruebas automáticas del servidor y CI en verde ([manual técnico, 14](tecnico/estandar.md#14-pruebas)) |
| Apariencia (tema) | `pnpm tema:validar` y revisar en pruebas ([temas](temas.md)) |

**Prueba con casos reales, incluidas las excepciones.** No basta con el
camino feliz: prueba el faltante, la ubicación llena, el lote equivocado, la
cantidad parcial, el usuario sin permiso. Si el cambio toca la pistola, hazlo
con la pistola real del almacén, no solo en la computadora.

## 5. Versión y vuelta atrás

Antes de cambiar algo, ten claro cómo se regresa. El sistema ya guarda la
historia de casi todo; esta es la forma de regresar cada cosa:

| Qué cambiaste | Cómo se regresa | Dónde se explica |
|---|---|---|
| Un ajuste | `setting.revert` con el número del cambio (vuelve el valor anterior o vuelve a heredar) | [administración, 7.4](administracion/estandar.md#74-historial-y-regreso-a-un-valor-anterior) |
| Una regla propia | Pausarla (`rule.set_status`) o regresarla a su versión anterior (`rule.revert`) | [administración, 9.6](administracion/estandar.md#96-activar-cambiar-regresar-pausar) |
| Una variante de pantalla RF | Es el ajuste `ui.rf_variants`: se regresa con `setting.revert` como cualquier ajuste | [administración, 12.2](administracion/estandar.md#122-pantallas-rf-sin-romper-el-flujo) |
| Una carga masiva | `import.revert` del lote | [migración](../migracion.md) |
| Un movimiento capturado mal | `movement.correct` (corrección ligada al original, no cuenta como merma) | [manual técnico, 6.4](tecnico/estandar.md#64-movimientos-inmutables-y-saldo) |
| Un paquete de configuración | Aplicar el paquete anterior (guárdalos con fecha o en git) | [ambientes, 16](ambientes.md#16-cicd-sugerido) |
| Una vista guardada de tabla | Archivarla (`view_pref.archive`) | [manual técnico, 13.2.1](tecnico/estandar.md#1321-vistas-personalizadas-de-las-tablas) |
| Código o versión del sistema | Volver a la imagen o al commit anterior y reiniciar; las migraciones nunca se editan, así que una versión vieja no "desmigra": por eso cada migración debe ser compatible hacia atrás | [manual técnico, 17.5](tecnico/estandar.md#175-una-migración) y [OPERACION.md, 4](../OPERACION.md#4-actualizar) |

Si tu versión trae el **diseñador de flujos**, cada flujo publicado tiene sus
versiones (`view.flow_versions`) y se regresa con `flow.rollback`; antes de
publicar, `flow.validate` dice si el cambio choca o deja el flujo incompleto.

```mermaid
flowchart TD
    A(["Algo salió mal<br/>después de un cambio"]) --> B["1. Detener el daño:<br/>pausar la regla o regresar el ajuste"]
    B --> C["2. Avisar al piso y a quien aprobó"]
    C --> D["3. Revisar auditoría y bitácora<br/>(qué pasó, desde cuándo, a quién)"]
    D --> E{"¿Hubo movimientos<br/>equivocados?"}
    E -- "sí" --> F["Corregir con movement.correct<br/>(nunca borrar)"]
    E -- "no" --> G["4. Reproducirlo en pruebas"]
    F --> G
    G --> H(["5. Arreglar y volver<br/>a empezar el camino"])
```

Primero se regresa y después se investiga. Un almacén detenido cuesta más que
una hora sin el cambio nuevo.

## 6. Quién aprueba

Quien hace un cambio no debe ser quien lo aprueba. El sistema ya lo exige en
lo sensible (nadie aprueba lo que pidió; la activación de reglas puede pedir
aprobación con `rules.activation_requires_approval`), y conviene hacerlo
costumbre en todo lo demás:

| Tipo de cambio | Quién lo propone | Quién lo aprueba | Quién lo aplica en producción |
|---|---|---|---|
| Ajuste de un almacén o una zona | Supervisión del almacén | Jefatura del almacén | Administración |
| Ajuste de toda la organización | Administración | Jefatura de operaciones | Administración |
| Regla propia nueva o que bloquea | Supervisión o administración | Jefatura de operaciones (y calidad si toca lotes, caducidad o controlados) | Administración |
| Variante de pantalla RF | Supervisión | Jefatura del almacén, después de probarla con operadores | Administración |
| Roles, permisos, MFA | Administración | Otra persona de administración o dirección | Administración |
| Código, extensiones, migraciones | Quien programa | Otra persona que programe (revisión del cambio) y operaciones para el efecto en piso | Técnico, con el CI en verde |

Los nombres de los puestos son ejemplos: lo importante es que siempre haya
dos personas y que quede escrito quién aprobó.

## 7. Ventanas de cambio

- **Cambia cuando el almacén está tranquilo:** fuera de turno o en la hora de
  menos carga. Nunca en el pico (salida de embarques, cierre de mes, inventario
  físico, temporada alta).
- **Congela cambios** en temporada alta y durante un inventario físico; solo
  entran arreglos urgentes, con la misma revisión.
- **Deja tiempo para regresar** dentro de la ventana: si la ventana es de una
  hora, el cambio debe estar aplicado y revisado en 30 minutos.
- **24/7:** si no hay hora muerta, aplica por almacén o por zona, de uno en
  uno, empezando por el de menos volumen.
- **Respaldo justo antes.** En cambios grandes (una versión nueva, una
  migración, un paquete grande), confirma que el último respaldo externo
  existe y se puede leer ([OPERACION.md, 2.3](../OPERACION.md#23-verificar-el-respaldo-externo-cada-mes)).

## 8. Comunicar al piso

Un cambio que el operador no esperaba se siente como una falla aunque esté
bien hecho.

- **Antes:** un aviso corto, en palabras del piso: qué cambia, desde cuándo,
  qué va a ver distinto en la pistola y qué hacer si algo raro pasa. "A partir
  del lunes, si escaneas un químico para acomodarlo arriba de alimentos, la
  pistola te va a decir que no y te sugiere otra ubicación."
- **En el arranque del turno:** cinco minutos con el equipo, con la pistola en
  la mano.
- **El primer turno:** alguien que conozca el cambio en piso, atento a dudas.
- **Después:** pregunta al piso cómo les fue y revisa la bitácora de la regla
  o los mensajes de error del día.
- **Un canal para reportar:** que todos sepan a quién decirle "esto no me deja
  trabajar", y que esa persona pueda regresar el cambio.

---

# Parte 2 · Convenciones de nombres

Un buen nombre evita choques con lo que traiga una versión nueva del sistema,
deja agrupar permisos y hace que la auditoría se lea sola. Estas son las
convenciones que **ya sigue el código** (revisadas en `core/registry.ts`,
`modules/` y sus validaciones); donde el sistema valida el formato, se dice.

## 9. Resumen

| Qué | Forma | Ejemplos (del código, salvo los marcados) | ¿Lo valida el sistema? |
|---|---|---|---|
| Comando | `dominio.accion`, inglés, minúsculas, guion bajo | `inventory.move`, `receipt.receive_line`, `lpn.build`, `pick.confirm` | Nombre único (el registro no deja repetir); el formato es convención |
| Comando de la capa local o de un plugin | `<prefijo>_<dominio>.<accion>` | `acme_camera.excursion_hold` (ejemplo) | Convención |
| Consulta | `view.<cosa>` | `view.items`, `view.load`, `view.setting_history` | Convención |
| Ajuste | `dominio.nombre` | `inbound.over_receipt_tolerance_pct`, `outbound.allocation_strategy`, `ui.rf_variants` | Llave única; el formato es convención |
| Evento de la outbox | `dominio.hecho` (participio) | `inventory.moved`, `asn.created`, `approval.requested` | Convención |
| Permiso | El nombre del comando; comodín por dominio | `inventory.move`, `inventory.*` | Sí, por nombre |
| Rol | minúsculas, números, guion y guion bajo | `operator`, `admin` | Sí: `^[a-z0-9_-]+$` |
| Regla propia | Código corto en mayúsculas con guion | `ALIM-SEC`, `AJ-GRANDE` | Sí: 2 a 60 de letras, números, punto, guion o guion bajo |
| Flujo RF | `snake_case` en inglés | `move`, `pick_cluster`, `receive_pallet` | Único; una variante solo puede apuntar a un flujo que existe |
| Campo personalizado | `snake_case` que empieza con letra | `alta_cofepris`, `centro_costos`, `controlado_receta` | Sí: `^[a-z][a-z0-9_]{0,39}$` |
| Vista guardada de tabla | Nombre en español; la llave de la tabla la pone la pantalla | "Por caducar esta semana" (ejemplo) | Nombre de 1 a 60 caracteres |
| Ubicación | Partes de ancho fijo separadas por guion | `A-01-01-01` | Sí: letras, números, `. _ / -`, hasta 64 |
| Artículo (SKU) | Prefijo de familia y nombre corto | `REF-BALATA-D`, `REF-FILTRO-AC` | Sí: letras, números, `. _ / -`, hasta 64; único por dueño |
| Migración | `NNN_nombre.sql` con número siguiente | `190_equipos.sql`, `200_mover_rapido.sql` | Se aplican en orden |

## 10. Comandos

```mermaid
flowchart LR
    A(["Necesito que el sistema<br/>haga algo nuevo"]) --> B{"¿Ya existe un comando<br/>que casi lo hace?"}
    B -- "sí" --> C["Extiéndelo en la capa local:<br/>r.extend('inventory.adjust', …)<br/>(no copies el comando)"]
    B -- "no" --> D["Comando nuevo:<br/>dominio.accion"]
    D --> E{"¿Va en el núcleo<br/>o es tuyo?"}
    E -- "núcleo (contribución)" --> F["Dominio existente<br/>inventory, receipt, pick…"]
    E -- "tuyo" --> G["Prefijo propio:<br/>acme_camera.excursion_hold"]
```

- **`dominio` es un sustantivo en singular** del proceso: `inventory`,
  `receipt`, `putaway`, `pick`, `pack`, `load`, `lpn`, `location`, `item`,
  `rule`, `setting`, `device`. Si dos palabras, con guion bajo:
  `item_family`, `storage_group`, `custom_field`.
- **`accion` es un verbo**, a veces con complemento: `create`, `update`,
  `archive`, `move`, `confirm`, `close`, `reopen`, `cancel`, `release`,
  `receive_line`, `report_full`. Los verbos que se repiten en el código y
  conviene reusar:
  - `create`, `update`, `archive` (**nunca** `delete`: el sistema no borra,
    archiva).
  - `*_set` y `*_clear` para fijar y quitar una configuración
    (`billing.rate_set`, `replenish.rule_set`, `setting.clear`).
  - `open` y `close` (y `reopen`) para lo que tiene un ciclo: recepciones,
    cajas, cargas, LPN.
  - `confirm` para el paso de piso que se termina (`pick.confirm`,
    `putaway.confirm`).
  - `revert` para regresar una versión (`setting.revert`, `rule.revert`,
    `import.revert`) y `correct` para corregir capturas (`movement.correct`).
- **En inglés y en minúsculas**, como todos los existentes. Los textos que ve
  la gente (la `description`, los mensajes de error, los títulos de la
  pistola) van en español.
- **El dominio decide dónde aparece el permiso.** La pantalla de roles agrupa
  los permisos por la parte antes del punto (`PROCESS_GROUPS` en
  `modules/admin.ts`): `inventory.*` cae en Inventario, `pick.*` en Salidas.
  Un dominio que no está en esa lista aparece como "Otros (dominio)". Si
  contribuyes un dominio nuevo al núcleo, agrégalo a la lista.
- **Capa local o plugin: con prefijo propio.** Un comando tuyo usa como
  dominio `<prefijo>_<dominio>`, donde el prefijo es corto y es tuyo (el de tu
  empresa o tu plugin): `acme_camera.excursion_hold`,
  `acme_quality.release_lot`. Así nunca choca con un comando que el núcleo
  agregue después (el registro se niega a arrancar si dos comandos se llaman
  igual) y en la pantalla de roles se ve como "Otros (acme_camera)", que dice
  de quién es. Un plugin que es un módulo completo puede usar su propio
  nombre como dominio, como hace `ai.*`.
- **No copies un comando para cambiarlo:** extiéndelo con `before`, `after` o
  `replace` en `src/local/index.ts`. Las validaciones del núcleo (esquema,
  permisos, saldos, auditoría) siguen activas y en la bitácora se ve que
  corrió tu capa ([manual técnico, 3.3](tecnico/estandar.md#33-capas-core-plugin-y-local)).
- **Toda descripción en lenguaje claro.** `pnpm docs:check` falla si un
  comando, consulta o ajuste no tiene descripción, porque de ahí sale su
  página de referencia.

## 11. Consultas, ajustes y eventos

**Consultas: `view.<cosa>`.** En plural cuando regresa una lista
(`view.items`, `view.loads`, `view.devices`) y en singular cuando regresa uno
(`view.load`, `view.lpn`, `view.asn`). Una consulta nunca cambia datos; si
necesitas cambiar algo, es un comando. Tus consultas locales:
`view.acme_<cosa>`.

**Ajustes: `dominio.nombre`.** El dominio es el proceso (`inbound`,
`outbound`, `inventory`, `count`, `yard`, `load`, `devices`, `security`,
`ui`), y el nombre dice qué controla. Patrones que ya usa el código:

| Patrón | Para qué | Ejemplos reales |
|---|---|---|
| Sufijo de unidad | Que el número diga en qué está | `_pct` (`inbound.over_receipt_tolerance_pct`), `_days`, `_hours`, `_minutes`, `_seconds`, `_kg`, `_cm`, `_units`, `_value` |
| `allow_`, `require_`, `enforce_` | Sí o no | `outbound.allow_substitution`, `load.require_seal`, `location.enforce_storage_groups` |
| `_action` | Qué hacer ante una excepción | `inbound.over_receipt_action`, `outbound.shortage_action` |
| `_strategy`, `_rule`, `_policy` | Cómo elegir | `outbound.allocation_strategy`, `load.capacity_rule`, `inbound.appointment_policy` |

Elige con cuidado en qué niveles se puede fijar (`scopes`): una vez que la
gente lo fija en un nivel, quitarlo después obliga a mover sus valores. Tus
ajustes locales: `acme_<dominio>.nombre`.

**Eventos de la outbox: `dominio.hecho`**, con el verbo en participio
(`inventory.moved`, `asn.created`, `count.triggered`). Un evento cuenta algo
que ya pasó; los sistemas de afuera (webhooks) dependen de su nombre y sus
campos, así que **no se renombran**: si cambia el significado, se crea uno
nuevo y se anuncia ([eventos](../referencia/eventos.md)).

## 12. Reglas propias, flujos, variantes y campos

- **Reglas propias:** código corto en mayúsculas que diga el proceso y la
  intención (`ALIM-SEC` y `AJ-GRANDE` salen de las pruebas; `REC-TEMP-FRIO`
  sería uno para recibir refrigerados); el nombre largo y la
  descripción en español dicen el porqué. El código no se reutiliza para otra
  regla: si la intención cambia, es otra regla.
- **Flujos RF:** `id` en `snake_case` y en inglés, como los existentes
  (`move`, `pick_cluster`, `receive_pallet`); el título que ve el operador,
  en español. Para adaptar un flujo de tu almacén no crees otro: haz una
  **variante** (`ui.rf_variants`) que apunte al `id` del flujo; el sistema
  rechaza la que oculta un dato obligatorio sin valor o inventa un campo.
  Pon en el título de la variante qué la distingue ("Surtir (solo escaneo)").
- **Flujos del diseñador** (si tu versión lo trae): el `flowId` sigue la misma
  forma que los flujos RF; guarda borradores con un nombre que diga el
  cambio y publica solo lo que pasó `flow.validate`.
- **Campos personalizados:** el código en `snake_case`, en el idioma del
  almacén, que empiece con letra (`alta_cofepris`, `centro_costos`);
  la etiqueta en español natural. El código es el que usan la importación, la
  API y los reportes: no lo cambies después; si ya no sirve, archívalo
  (`custom_field.archive`) y crea otro.
- **Vistas guardadas de tablas:** el nombre que ve la gente en español
  ("Por caducar esta semana"); la de rol debe decirlo ("Supervisión: por
  caducar").
- **Roles:** código corto en minúsculas (por ejemplo `supervisor_frio`) y
  nombre en español.

## 13. Códigos de ubicaciones y artículos

Los códigos son lo que se escanea y lo que queda en la auditoría: son para
siempre.

**Ubicaciones.**

- Partes de **ancho fijo con ceros a la izquierda**, de lo grande a lo chico,
  separadas por guion: zona o pasillo, rack, nivel, posición (`A-01-01-01`).
  Con ancho fijo se ordenan bien y la serpentina de la generación por rangos
  sale en orden ([administración, 2.5](administracion/estandar.md#25-ubicaciones-por-rangos-máscara-y-serpentina)).
- Sin espacios ni acentos; el sistema acepta letras, números, punto, guion
  bajo, diagonal y guion, hasta 64 caracteres. Mayúsculas siempre, para que
  la etiqueta y lo que se captura a mano coincidan.
- El código no lleva significado que pueda cambiar (el dueño, el tipo de
  producto, la temperatura): eso son atributos de la ubicación, que se
  cambian sin tocar el código.
- Imprime la etiqueta con el mismo código que está en el sistema.

**Artículos.**

- El SKU es único por dueño y no se puede cambiar después de crearlo. Un
  prefijo corto de familia ayuda a leer (`REF-BALATA-D`), pero no metas en el
  SKU datos que cambian (proveedor, precio, ubicación).
- Los códigos de barras del proveedor no son el SKU: dales de alta como
  códigos de barras del artículo (`item.barcode_add`), por unidad de medida.
- La **unidad base** (la más chica que se cuenta, por ejemplo `PZA`) se decide
  al crear el artículo y no se cambia; las cajas y tarimas son unidades
  adicionales con su factor ([administración, 3.3](administracion/estandar.md#33-empaques-pieza-inner-caja-y-tarima-con-ti--hi)).

---

# Parte 3 · Qué no hacer y lista de verificación

## 14. Qué no hacer

| No hagas esto | Por qué | Qué hacer en su lugar |
|---|---|---|
| **Renombrar un código con historial** (ubicación, SKU, regla, campo, evento) | Rompe la relación con etiquetas impresas, integraciones, reportes viejos y la auditoría. El sistema no deja cambiar el código de una ubicación ni el SKU de un artículo | Crea el nuevo, mueve el inventario con comandos (`inventory.move`), archiva el viejo |
| **Reutilizar un código** archivado para otra cosa | La historia del viejo y la del nuevo se mezclan en reportes y auditorías. El sistema lo impide: el código sigue reservado aunque esté archivado | Usa un código nuevo |
| **Cambiar la unidad base con inventario** | Todos los saldos y movimientos están en esa unidad; cambiarla cambiaría el significado de cada número. El sistema no lo permite y la comparación de ambientes lo marca como conflicto | Artículo nuevo con la unidad correcta y traspaso del inventario |
| **Cambiar directo en producción** "porque es rápido" | No hay ensayo, ni revisión, ni forma clara de regresar | El camino de la sección 2, aunque sea corto |
| **Editar una migración ya aplicada** | Las bases que ya la corrieron no la vuelven a correr; quedan distintas | Una migración nueva |
| **Escribir directo en la base** (`UPDATE`, `DELETE`) | Se salta permisos, reglas, saldos y auditoría; el usuario de la app ni siquiera tiene `DELETE` | Un comando (o uno nuevo en la capa local) |
| **Copiar un comando del núcleo** para cambiarle una línea | Al actualizar, tu copia se queda vieja y deja de recibir arreglos | `r.extend` en la capa local |
| **Usar `replace` cuando basta `before` o `after`** | Un reemplazo carga con toda la lógica del original | Valida en `before`, reacciona en `after` |
| **Encender las salidas en pruebas** para "ver qué pasa" | Un pedido de prueba puede llegar al ERP real o a una impresora de planta | Simuladores y webhooks de prueba |
| **Activar una regla que bloquea sin simularla** | Puede detener todo el surtido en minutos | Simular, luego avisar (`warn`), luego bloquear |
| **Meter muchos cambios juntos** | Si algo falla no se sabe cuál fue | Uno a la vez |
| **Secretos en el repositorio o en un paquete de configuración** | Quedan para siempre en el historial | Variables de entorno; el paquete ya los excluye |

## 15. Lista de verificación antes de subir un cambio

Cópiala en la solicitud de cambio y marca cada punto.

**Para todos:**

- [ ] Está escrito qué cambia, por qué y cómo sabremos que funcionó.
- [ ] Es un solo cambio (o pocos, relacionados).
- [ ] Se armó en desarrollo o en pruebas, no en producción.
- [ ] Se ensayó (simular, validar o `dryRun`) y se probó con casos de
      excepción, con la pistola real si toca el piso.
- [ ] Sé exactamente cómo se regresa (sección 5) y lo probé en pruebas.
- [ ] Lo revisó y aprobó alguien distinto de quien lo hizo.
- [ ] Hay ventana de cambio acordada, fuera del pico, con tiempo para regresar.
- [ ] El piso sabe qué va a ver distinto y a quién avisar.
- [ ] Los nombres nuevos siguen la Parte 2 y no reusan códigos viejos.
- [ ] Miré el color de la barra antes de aplicar: es el ambiente correcto.

**Además, si es código:**

- [ ] Comando nuevo con nombre `dominio.accion` (con prefijo propio si es de
      la capa local), descripción en español, permiso y prueba negativa de
      permisos.
- [ ] Si mueve inventario, pasa por `applyMovement`; si lee una regla
      ajustable, por `resolveSetting`.
- [ ] Migración nueva (no editada), compatible con la versión anterior del
      código.
- [ ] `pnpm -r typecheck`, `pnpm lint` y las pruebas del servidor en verde.
- [ ] `pnpm docs:generate` corrido si cambió un comando, una consulta o un
      ajuste; `pnpm docs:check` y `pnpm docs:enlaces` en verde.
- [ ] El manual que corresponde (usuario, administración o técnico) dice lo
      nuevo, en el mismo cambio.
- [ ] CI en verde antes de unir a `main`.

```mermaid
flowchart TD
    A(["Cambio listo"]) --> B{"¿Lista para todos<br/>completa?"}
    B -- "no" --> X(["Todavía no se sube"])
    B -- "sí" --> C{"¿Incluye código?"}
    C -- "no" --> E["Paquete de configuración:<br/>comparar → revisar → aplicar"]
    C -- "sí" --> D{"¿Lista de código<br/>completa y CI verde?"}
    D -- "no" --> X
    D -- "sí" --> F["Unir a main y desplegar<br/>en la ventana"]
    E --> G(["Primer turno acompañado"])
    F --> G
```
