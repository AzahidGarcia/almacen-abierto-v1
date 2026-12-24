# Reglas propias: research, brechas y estado

Bloque: motor de reglas propias. El dueño del proyecto pidió que, además de
las reglas predefinidas, el sistema "se adapte y sea flexible para reglas
propias", explicado en los manuales. Su queja de origen con los WMS
comerciales: las personalizaciones de pantallas y comandos rompían los flujos.
Por eso el diseño busca reglas **poderosas pero incapaces de romper el
sistema**: lenguaje declarativo de catálogo cerrado, simulación obligada por
el ciclo de vida, versiones con regreso en un paso y protecciones que una
regla no puede apagar.

Rama: `ola2-motor`. Pruebas: `apps/server/test/reglas-propias.test.ts` (28).
Motor: `apps/server/src/core/custom-rules.ts`; lenguaje y catálogo:
`core/custom-rules-schema.ts`; plantillas: `core/custom-rule-templates.ts`;
comandos: `modules/rules.ts`; pantalla: `apps/web/src/pages/Reglas.tsx`;
manual: `docs/manual-reglas-propias.md`.

Este documento no repite el research de ubicaciones, entradas o surtido; se
apoya en él (reglas de núcleo de `location-rules.ts`, acomodo de
`putaway.ts`/`putaway-rules.ts`, asignación de `outbound-core.ts`).

---

## 1. Catálogo de procesos

### 1.1 Definir una regla propia

**Qué es.** Una política del almacén que el sistema no trae y que combina
datos: de producto (clase y sus padres, familia, grupos, atributos propios,
temperatura, riesgo, controlado, peso), de lote (caducidad, días restantes),
de ubicación (zona, uso, tipo físico, pasillo, nivel, contenido, lo que hay
arriba y abajo en el mismo rack), del dueño, del cliente, del pedido, de la
cantidad, de la hora y del día, y de quién ejecuta.

**Quién.** Jefe de almacén o de calidad la pide; administración del sistema
(o el implementador) la configura; supervisión la consulta.

**Variantes que se ven en piso** (agrupadas por el punto del flujo donde
deben morder, porque una regla en el lugar equivocado o no se cumple o
estorba):
- *Segregación y compatibilidad al guardar*: químicos nunca arriba de
  alimentos ni junto a ellos (norma sanitaria de almacenamiento de tóxicos);
  húmedos y secos separados; alérgenos separados; frágil fuera del piso;
  dueños que no comparten hueco; máximo de SKUs distintos en una cara de
  surtido.
- *Acomodo dirigido*: pesado abajo (ergonomía), rápido cerca del andén,
  excluir niveles altos para cierto artículo, preferir una zona para un dueño.
- *Rotación y asignación*: FEFO con vida mínima a la entrega para cierto
  cliente (requisito contractual de cadenas: el lote debe llegar con N días),
  preferir surtido sobre reserva, excluir una zona.
- *Validaciones de proceso*: temperatura obligatoria al recibir refrigerados,
  doble verificación de controlados al surtir, ajustes grandes o fuera de
  horario con aprobación, dato obligatorio al empacar para un cliente.
- *Asignación de tareas*: prioridad para un cliente urgente, tareas de
  controlados solo para un rol, tareas mandadas a una zona de trabajo.

**Qué se configura.** Punto de enganche, condiciones (todas / cualquiera /
negación, anidables), acciones de un catálogo cerrado por punto, alcance
(organización, almacén, dueño, zona), prioridad y comportamiento si la regla
falla (ignorar o detener).

**Excepciones.**
- Campo inexistente, mal escrito o que no existe en ese punto; operador que
  no aplica al tipo; valor con forma equivocada (fecha, lista, número);
  acción de otro punto; mensaje con un campo inexistente: se rechaza al
  guardar con la lista de problemas en español.
- Regla enorme o con anidación profunda (por error o abuso): límites de 16
  KB, 6 niveles, 60 condiciones y 10 acciones.
- Intento de meter código o expresiones regulares (`regex`, funciones):
  no existen en el lenguaje; el esquema estricto lo rechaza.
- Alcance fuera del propio (alguien de un solo almacén queriendo una regla de
  toda la organización): se rechaza.

### 1.2 Probar y simular antes de activar

**Qué es.** Saber a quién afectaría la regla antes de que muerda en piso.

**Quién.** Quien la configura y quien la aprueba.

**Variantes.** Caso escrito a mano (valores de campos); muestra real según
el punto: últimos movimientos hacia ubicaciones, últimos comandos del proceso,
recepciones recientes (sugerencia de acomodo con y sin la regla), pedidos
abiertos (asignación con y sin la regla) y tareas abiertas (prioridad, rol o
zona que les pondría). Además el estado *en prueba*: la regla corre en la
operación real pero solo avisa lo que habría hecho y lo deja en su bitácora.

**Excepciones.**
- La simulación no debe escribir nada aunque la asignación reserve
  inventario: todo corre dentro de un *savepoint* que se deshace (igual que
  `wave.preview`); probado contando asignaciones y eventos antes y después.
- Datos de muestra con el contenido *actual* de las ubicaciones (no el
  histórico): se dice en la nota del resultado.
- Una regla en prueba que bloquearía no detiene el trabajo: solo avisa.

### 1.3 Activar, pausar, archivar

**Qué es.** Ciclo de vida: borrador → en prueba → activa → pausada →
archivada (y de archivada a borrador).

**Quién.** Administración; la activación de una regla que bloquea, pide
aprobación o pide datos la aprueba otra persona (ajustable con
`rules.activation_requires_approval`).

**Excepciones.**
- Transición inválida (archivada → activa): se rechaza con mensaje.
- Quien activa no puede aprobar su propia solicitud.
- Emergencia: `rules.enabled = false` apaga todas las reglas propias de la
  organización sin tocar cada una.

### 1.4 Operar con reglas en piso

**Qué es.** Lo que ve la persona cuando una regla aplica.

**Variantes y excepciones.**
- *Bloqueo*: mensaje claro con el código de la regla ("… (regla SEG-QUIM)");
  código de error estable `rule_blocked` para integraciones.
- *Aviso*: el trabajo sigue; el resultado del comando trae `ruleWarnings` y la
  pantalla lo muestra como aviso.
- *Pedir dato* (`rule_needs_data`): la terminal RF pide el dato y reenvía;
  por API se reenvía con `ruleData`. Dato que no coincide (segundo escaneo
  equivocado): se bloquea pidiendo volver a escanear.
- *Pedir aprobación* (`rule_needs_approval`): se crea la solicitud del comando
  completo en Aprobaciones; al aprobarla se ejecuta como se pidió (con los
  datos extra). En ensayo (*dry run*) no se crea solicitud: se avisa.
- *Conteos, correcciones y anulaciones*: ninguna regla propia los bloquea
  (registrar la realidad y deshacer errores humanos siempre debe poder
  hacerse).
- *Sugerencia de acomodo sin lugar* porque las reglas excluyeron todo: no se
  sugiere una ubicación que rompa la regla; aplica el desborde del núcleo.

### 1.5 Cambiar una regla y regresar a una versión

**Qué es.** Cada cambio guarda una versión nueva inmutable con nota y autor;
"volver a esta" crea una versión nueva igual a la elegida.

**Excepciones.** Editar una regla activa que bloquea pide la misma aprobación
que activarla; las versiones no se pueden editar ni borrar (lo impide la
base).

### 1.6 Una regla que falla

**Qué es.** Error al evaluar (regla en código con un error, tiempo agotado,
acción inválida devuelta por código).

**Excepciones.** Se registra en la bitácora de la regla con el motivo; según
su ajuste se ignora (el trabajo sigue) o se detiene con "no se pudo evaluar…
pide que la revisen". Tiempo máximo por punto: `rules.eval_budget_ms`.

### 1.7 Reglas en código (programadores)

**Qué es.** Para lo que el lenguaje no alcanza (contar, sumar, comparar
campos). Se registran en la capa local con `registerCodeRule` y usan los
mismos puntos, acciones y protecciones. Ejemplo real: máximo dos SKUs
distintos por ubicación de surtido (`src/local/ejemplo-regla.ts`).

---

## 2. Fuentes públicas consultadas

Solo para entender procesos y riesgos; nada se copió.

1. Oracle Warehouse Management, *Rules Engine* (guía pública de implementación): tipos de regla (acomodo, surtido, tipo de tarea, etiqueta), restricciones, criterios de orden, estrategias, peso o prioridad y la recomendación de probar con volúmenes reales. https://docs.oracle.com/cd/E26401_01/doc.122/e48828/T210618T210921.htm
2. Washington Administrative Code 246-215-07200 (código alimentario): los materiales tóxicos se separan de los alimentos y **no se guardan arriba** de ellos. Base de la plantilla "químicos sobre alimentos". https://lawfilesext.leg.wa.gov/law/WAC/WAC%20246%20%20TITLE/WAC%20246%20-215%20%20CHAPTER/WAC%20246%20-215%20-07200.htm
3. Racklify, *How to check minimum remaining shelf life at retail delivery*: vida mínima a la entrega como requisito del comprador (ejemplo "90 días al recibir") y selección de lotes con margen. Base de "cliente con FEFO y días mínimos". https://racklify.com/encyclopedia/how-to-check-minimum-remaining-shelf-life-at-retail-delivery/
4. Minnesota Board of Pharmacy, guía de escaneo de código de barras al surtir y reabastecer medicamentos (escaneo en dos o más puntos, doble verificación independiente para alto riesgo). Base de "controlados con doble escaneo". https://mn.gov/boards/assets/Guidance%20Concerning%20the%20Use%20of%20Medication%20Bar%20Code%20Scanning%20During%20Stocking%20of%20Automated%20Drug%20Distribution%20Systems%20in%20Hospitals_tcm21-308316.pdf
5. *A JSON DSL doesn't make your rules no-code* (DEV Community): un lenguaje de reglas en JSON necesita esquema, validación de campos contra un catálogo, evaluador de operadores cerrados (nunca `eval`), versiones, permisos y regreso probado. Guió la validación al guardar. https://dev.to/snehasishkonger/a-json-dsl-doesnt-make-your-rules-no-code-it-just-moves-the-code-into-json-1fb5
6. json-logic-engine (GitHub): referencia de reglas lógicas en JSON con operadores cerrados; se tomó la idea, no el formato. https://github.com/json-logic/json-logic-engine
7. SCMR, *Can AI help simplify put-away rule configuration in WMS?*: la configuración de reglas de acomodo es de lo más costoso de una implementación. https://www.scmr.com/article/can-ai-help-simplify-put-away-rule-configuration-in-wms/Artificial_Intelligence

---

## 3. Matriz de brechas

Estado "antes" contra la rama base (`fase-9`, 28560e6). Evidencia: prueba en
`test/reglas-propias.test.ts` salvo que se indique.

| Proceso / excepción | Antes | Después | Evidencia |
|---|---|---|---|
| Reglas sin programar (JSON de catálogo cerrado) | falta | cumple | `rule.create`; "rechaza campos que no existen…" |
| Validación al guardar con mensajes en español | falta | cumple | "el comando rule.create explica los problemas…" |
| Sin código ni regex de usuario; límites de tamaño y anidación | falta | cumple | "rechaza código, expresiones y reglas demasiado grandes" |
| Punto: movimiento hacia ubicación (bloquear / advertir / aprobar / dato) | falta | cumple | "bloquea químico arriba de alimentos…", "prioridad y conflictos" |
| Contenido de la ubicación y niveles de arriba/abajo como condición | falta | cumple | `location.contents.*`, `location.below/above.classes` |
| Clases padre cuentan (ALIM-SEC dentro de ALIM) | falta | cumple | "húmedos y secos no comparten ubicación" |
| Punto: sugerencia de acomodo (preferir / excluir) | falta (solo ajustes de zona y ABC) | cumple | "lo pesado se sugiere abajo…" |
| El acomodo evita lo que una regla de movimiento bloquearía | falta | cumple | misma prueba (NO-ESA) |
| Sin lugar por reglas: no sugiere algo que rompa la regla | falta | cumple | misma prueba (`toBeNull`) |
| Punto: orden de asignación (rotación, días mínimos, preferir/excluir) por cliente | parcial (ajuste por dueño/artículo, no por cliente) | cumple | "cliente con FEFO y 60 días mínimos" |
| Punto: validaciones al recibir | falta | cumple | "al recibir refrigerado exige la temperatura" |
| Punto: validaciones al ajustar (aprobación) | parcial (umbral fijo del núcleo) | cumple | "la regla propia pide aprobación aunque el núcleo no la pida" |
| Punto: surtir (doble escaneo), empacar (dato al cerrar caja), embarcar (bloqueo por cliente) | falta | cumple | "doble escaneo al surtir, dato al cerrar caja y bloqueo al embarcar" |
| Pedir dato extra / segundo escaneo; dato que no coincide | falta | cumple | "pide un dato extra (segundo escaneo)…", "la API responde qué dato falta" |
| Aprobación pedida por una regla y ejecución al aprobar | falta | cumple | "la regla propia pide aprobación…" |
| Punto: asignación de tareas (prioridad, rol, zona) | falta | cumple | "cambia la prioridad y reserva para un rol" |
| task.next / task.claim respetan rol reservado | falta | cumple | misma prueba |
| Simulación con caso a mano | falta | cumple | "un caso escrito a mano y los últimos movimientos" |
| Simulación contra datos reales (movimientos, comandos, recepciones, pedidos, tareas) sin escribir | falta | cumple | misma prueba y "cliente con FEFO…" (cuenta asignaciones) |
| Estado en prueba (solo avisa y registra) | falta | cumple | "en prueba solo advierte…" |
| Versiones inmutables y regreso en un paso | falta | cumple | "cada cambio es una versión…" |
| Activar regla que bloquea pide aprobación (ajustable) | falta | cumple | "activar una regla que bloquea pide aprobación…" |
| Transiciones inválidas | falta | cumple | "archivada no puede pasar a activa" |
| Prioridad explícita, "permitir" como excepción, gana lo más severo | falta | cumple | "la de menor número va primero…" |
| Regla que falla: ignorar o detener | falta | cumple | "una regla de código que falla…" |
| Tiempo máximo de evaluación | falta | cumple | "respeta el tiempo máximo de evaluación" |
| Acciones inválidas devueltas por código se rechazan | falta | cumple | "lo que devuelve una regla de código pasa por el catálogo" |
| Conteos y correcciones nunca bloqueados | n/a | cumple | `movement.correct` en la prueba de segregación |
| Aislamiento por organización y alcance de quien crea | parcial (núcleo) | cumple | "permisos, alcance y aislamiento por organización" |
| Alcance por almacén (y dueño, zona) | falta | cumple | "una regla con alcance de almacén no toca otro almacén" |
| Interruptor general | falta | cumple | "el interruptor general apaga todas las reglas" |
| Nada se borra (reglas, versiones, bitácora) | n/a | cumple | `protect_table` + triggers; prueba de DELETE/UPDATE |
| Reglas en TypeScript en la capa local, con ejemplo y prueba | parcial (solo `extend` de comandos) | cumple | "ejemplo: máximo 2 artículos distintos…" |
| Plantillas comunes | falta | cumple (11) | "todas las plantillas producen reglas válidas" |
| Pantalla: lista, editor guiado, JSON avanzado, simulación, historial, activar/pausar | falta | cumple | `apps/web/src/pages/Reglas.tsx`, ruta `/reglas` |
| RF: pedir el dato de la regla y reenviar | falta | cumple (sin prueba e2e) | `apps/web/src/rf/RfRunner.tsx` |
| Manual con ejemplos por nicho | falta | cumple (texto; capturas pendientes) | `docs/manual-reglas-propias.md` |

---

## 4. Diseño, en corto

- **Lenguaje.** `{ when?, then[] }`; hojas `{ field, op, value }`; grupos
  `all` / `any` / `not`. Campos de un catálogo con tipo y puntos donde
  existen; dinámicos solo con prefijo conocido y nombre simple
  (`item.attr.x`, `location.attr.x`, `input.x`, `data.x`). Operadores
  cerrados; la evaluación es una comparación, nunca código.
- **Hechos perezosos.** Cada campo se consulta solo si una regla lo usa, una
  vez por evaluación. Las reglas vivas se leen una vez por transacción.
- **Combinación.** Prioridad ascendente; severidad bloquear > aprobar > dato
  > advertir; `allow` corta las siguientes; en prueba solo avisa.
- **Simulación.** `AsyncLocalStorage` agrega o quita la regla candidata solo
  dentro de la llamada (para acomodo y asignación) y un savepoint deshace
  todo; la bitácora no se escribe en simulación ni en transacciones de solo
  lectura.
- **Aprobaciones.** Una regla que pide aprobación lanza `RuleApprovalNeeded`;
  el bus crea la solicitud en una transacción nueva y `approval.decide`
  ejecuta con `approvalId` (la regla lo deja pasar) y los `ruleData`.

### Líneas agregadas en archivos compartidos (para la integración)

- `core/inventory.ts` (`applyMovement`), después de `assertDestinationAllows`:
  `await applyLocationRules(ctx, { type, itemId, ownerId, lotId, qty, toLocationId, fromLocationId, status, warehouseId });` + su import.
- `core/putaway.ts` (`suggestPutaway`, primera línea de `firstAllowed`):
  `rows = await rankPutawayCandidates(db, orgId, { warehouseId, itemId, ownerId, lotId, qty, status }, rows);` + import.
- `core/putaway-rules.ts` (`searchZones`): `const list = [...rows];` pasó a
  `const list = await rankPutawayCandidates(db, null, { warehouseId, itemId, lotId, qty }, [...rows]);` + import.
- `modules/outbound-core.ts` (`allocateOrder`), antes de `const portions = …`:
  `candidates.splice(0, candidates.length, ...(await applyAllocationRules(ctx, { orderId, warehouseId, ownerId, itemId, qty }, candidates)));` + import.
- `core/bus.ts`: `ExecuteOptions.ruleData`; `ctx.ruleData`; tras `runLayers`,
  `applyTaskAssignRules(ctx)` y `ruleWarnings` en el resultado; en `execute`,
  `RuleApprovalNeeded` → `requestRuleApproval` (nuevo método privado).
- `core/types.ts`: `CommandContext.ruleData?`.
- `http/app.ts`: el cuerpo de `/api/commands/:name` acepta `ruleData`
  (limpiado con `sanitizeRuleData`).
- `modules/security.ts` (`approval.decide`): lee `impact` y pasa
  `ruleData` al ejecutar lo aprobado.
- `modules/tasks.ts` (`task.next`): entrada opcional `workZone` y filtro por
  `payload.requiredRole` / `payload.workZone`.
- `modules/index.ts`: `registerRules` al final de `coreModules`.
- Web: `App.tsx` (ruta `/reglas` y entrada de menú), `lib/api.ts`
  (`ruleData`), `components/ui.tsx` (`ruleWarnings` como aviso),
  `rf/RfRunner.tsx` (pantalla del dato pedido), e2e `pantallas.spec.ts`.
- Migración `120_reglas_propias.sql` (tablas `custom_rule`,
  `custom_rule_version`, `custom_rule_event`; índice `task_created`).

---

## 5. Pendiente para otra pasada (con honestidad)

- **Familias y grupos.** El bloque "reglas" de esta ola los está modelando;
  aquí `item.family` e `item.groups` leen los atributos `family`/`groups` del
  artículo. Al integrar, conviene que lean las tablas que ese bloque cree (un
  cambio en `Facts.get`).
- **Capturas del manual** por nicho: el texto y los JSON están; faltan las
  imágenes (generarlas con `apps/e2e` cuando la demo traiga reglas de ejemplo).
  No se corrió Playwright aquí (no hay navegadores instalados y la base y el
  puerto de e2e son compartidos).
- **Hechos históricos en la simulación**: se usa el contenido actual de las
  ubicaciones, no el de la fecha del movimiento.
- **Más campos**: dimensiones de la ubicación libres, peso total por nivel,
  ventana de cita del andén, transportista en recepción, LPN y tipo de
  contenedor. Se agregan en el catálogo y en `Facts.get`.
- **Editor guiado** de un solo nivel ("todas" o "cualquiera"); lo anidado se
  escribe en modo avanzado.
- **Ganchos por proceso**: las validaciones de empaque y embarque usan el
  gancho genérico (entrada del comando); falta exponer campos propios del
  contenedor (peso cerrado, tipo de caja) y de la carga (placas, sello).
- **Rol de la tarea al asignar**: `task.assign` revisa el rol; `task.next` lo
  filtra; falta reflejar la reserva en las pantallas de Tareas y Labor.
- **Bitácora**: los eventos de una operación bloqueada se deshacen con ella
  (queda el registro de falla del comando con el mensaje y el código de la
  regla); si se quiere contar bloqueos por regla, hace falta escribirlos
  fuera de la transacción.
