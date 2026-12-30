# Surtido y empaque

Bloque de salidas de almacen-abierto que va de "el pedido está asignado" a "la caja está cerrada y verificada". Cubre asignación por unidad de medida, olas, métodos de surtido, excepciones de piso, decisión ante faltante y empaque. El embarque y la carga de camión son de otro bloque, que llama a `shipment.ship` sin cambiarlo.

Está escrito como lo dejaría un consultor de implementación al cerrar el diseño: qué procesos hay, qué variantes y excepciones tiene cada uno, quién los hace, qué se configura, qué cumple el sistema hoy y qué falta.

## 1. Roles

| Rol | Qué hace en este bloque |
|---|---|
| Planeador o supervisor de salidas | Arma y revisa olas, decide qué liberar, resuelve faltantes, define plantillas, sustitutos y políticas por cliente. Cancela olas. |
| Surtidor (operador de piso) | Surte con terminal de mano. Reporta excepciones: faltante, ubicación vacía, dañado, ubicación alterna, otro lote, sobre-surtido y sustituto. Deshace su propio error. |
| Reabastecedor | Lleva producto de almacenaje a la ubicación de surtido antes o durante la ola. |
| Empacador | Escanea pieza por pieza, elige caja, pesa, cierra, arma tarimas e imprime la lista de empaque y las etiquetas. |
| Calidad | Decide qué pasa con lo marcado como dañado en la ubicación. |
| Administración | Mantiene el catálogo de cajas y los ajustes por almacén, dueño, clase o artículo. |

## 2. Catálogo de procesos

### 2.1 Asignación (reserva de inventario)

Qué hace: para cada línea, busca inventario disponible y lo reserva sin moverlo.

- Estrategias: FIFO, FEFO o LIFO, vida útil mínima, lotes retenidos fuera y lote pedido por el cliente. Las ubicaciones de surtido van primero y, si se permite, después las de almacenaje.
- **Por unidad de medida.** Una línea de 500 piezas, con tarima de 480 y caja de 12, se divide en 1 tarima, 1 caja y 8 piezas. Las unidades completas se buscan primero en almacenaje (tarima o caja cerrada) y las piezas sueltas en la ubicación de surtido. Si no hay una tarima completa, esa cantidad pasa a cajas, y lo que no completa una caja pasa a piezas. Cada tarea dice "toma 1 TARIMA".
- Excepciones:
  - No alcanza: la línea queda asignada en parte. Se resuelve con la decisión ante faltante (2.5).
  - Ubicación con conteo pendiente: no se asigna de ahí hasta que se cuente.
  - Otro proceso tomó el saldo al mismo tiempo: se pasa al siguiente candidato.

Configuración: `outbound.allocation_strategy`, `outbound.min_remaining_shelf_life_days`, `outbound.allow_pick_from_storage` y `outbound.pick_by_uom`. Todas se ajustan por organización, almacén, dueño, clase o artículo.

### 2.2 Olas

| Proceso | Variantes y detalle |
|---|---|
| Plantilla de ola | Se guarda por almacén con dueño, cliente, transportista, prioridad máxima, días a la fecha de embarque, hora de corte, método, ubicación de preparación, pedidos por carrito y si pide reabasto previo. La plantilla da los valores y lo que se capture al planear los sustituye. |
| Planear | Por criterios o por plantilla. Los pedidos que llegaron después del corte de hoy, en la hora del almacén, quedan para la siguiente ola. Los pedidos liberados sin ola no entran. |
| Vista previa | Antes de liberar muestra pedidos, líneas, unidades, faltantes previstos por pedido y artículo, tareas y unidades por zona, y carritos. Simula la planeación y la liberación completas dentro de un punto de guardado y luego las deshace. El resultado es exacto, pero no queda nada guardado. |
| Reabasto previo | Si la ola lo pide, primero corre el reabasto por mínimos (`replenish.generate`, sin cambios) y después crea tareas de reabasto ligadas a la ola, para cada artículo cuyo slot no alcanza la demanda. Cada tarea trae lo que falta o llena hasta el máximo del slot, lo que sea mayor. La ola queda "reabasteciendo" y no se libera hasta que esas tareas terminen. El supervisor puede liberarla sin esperar. |
| Liberar | Asigna y crea las tareas en orden de recorrido según el método. Devuelve el resumen: faltantes y tareas por zona. |
| Seguir | Detalle de la ola con pedidos, tareas por zona, faltantes y excepciones de surtido (faltantes, sobre-surtidos, cambios de lote o ubicación, sustitutos). |
| Cancelar o desarmar | Libera las reservas y cancela las tareas no empezadas. Lo ya surtido regresa a su ubicación con tareas de reacomodo y las cajas o contenedores se cancelan. Los pedidos quedan abiertos y libres para otra ola. Una ola solo planeada nada más suelta sus pedidos. |
| Sin ola (continua) | `order.release` toma los pedidos abiertos por prioridad y fecha, y crea sus tareas de inmediato. Sirve para e-commerce o tienda, donde los pedidos llegan todo el día y se puede llamar cada pocos minutos. |

### 2.3 Métodos de surtido

| Método | Cómo funciona aquí |
|---|---|
| Discreto | Una tarea por asignación, en orden de recorrido. |
| Por lote (batch) | Una tarea por ubicación, artículo, lote y unidad, con varios pedidos. La distribución por pedido se hace al confirmar. |
| Por zona | Tareas ordenadas por zona: cada zona surte su parte y se consolida en preparación. |
| Zona en relevo (pick-and-pass) | Cada pedido tiene un contenedor que pasa de zona en zona, en orden de código de zona. Una zona no puede surtir hasta que las anteriores terminen ("el contenedor sigue en la zona FRI"). Al terminar, la terminal dice a qué zona pasarlo o que va a empaque. |
| Cluster (pick-to-cart) | Hasta N pedidos por carrito, con un contenedor por pedido y una posición en el carrito. Las tareas se recorren por carrito y ubicación. La terminal dice en qué contenedor va cada pieza y rechaza el contenedor equivocado. Lo surtido queda empacado en ese contenedor. |
| Tarima o caja completa contra pieza | Por la división de unidad de medida de 2.1. |

### 2.4 Ejecución del surtido y sus excepciones

Camino normal: escanear ubicación, artículo, lote (si aplica), cantidad y, en cluster o relevo, el contenedor. El inventario se mueve de la ubicación a preparación con un movimiento inmutable y se descuenta la reserva.

| Excepción | Qué pasa en piso | Qué hace el sistema | Comando |
|---|---|---|---|
| Faltante (encuentra menos) | Toma lo que hay | Mueve lo encontrado y libera lo demás. Pide un conteo de la ubicación, que queda bloqueada para asignar. Reasigna desde otra ubicación con el mismo método de la ola. Si ya no hay, aplica la decisión ante faltante del pedido. | `pick.short` |
| Ubicación vacía al llegar | Confirma que está vacía | Igual que el faltante con cero. Además reasigna las otras tareas activas del mismo artículo que apuntaban a esa ubicación. | `pick.location_empty` |
| Sobre-surtido | Tomó de más | Sin tolerancia se rechaza. Dentro de la tolerancia, y con confirmación para evitar dedazos, el excedente se regresa a la ubicación (el sistema solo mueve lo de la tarea y dice "regresa 1 a P-04"). Si el ajuste es "se queda si el cliente acepta" y su porcentaje alcanza, el excedente sale de inventario libre, nunca de lo reservado para otros, y se embarca en el pedido. Fuera de la tolerancia se rechaza y dice cuánto regresar. | `pick.confirm` |
| Sustitución | No hay o está mal el original | Solo con una regla registrada (artículo, sustituto y opcionalmente cliente, con proporción) y si el ajuste del dueño o artículo y la política del cliente lo permiten. El original queda "cubierto por sustituto" y el sustituto va en una línea nueva ligada, que se surte en el mismo paso. | `pick.substitute` |
| Dañado en la ubicación | Encuentra piezas rotas | Las pasa a estado dañado en la misma ubicación (movimiento de estado, categoría daño) para que calidad decida. Libera esa parte de la tarea y la reasigna. | `pick.damaged` |
| Ubicación o artículo equivocado | Escanea otra cosa | Se rechaza diciendo qué escaneó y qué pide la tarea. El intento queda registrado en la bitácora de fallas. | `pick.confirm` |
| Lote distinto al asignado | Toma otro lote | Se acepta si el ajuste lo permite, el lote existe y no está retenido, cumple la estrategia (FEFO: no caduca después del asignado; FIFO: no es más nuevo), cumple la vida útil mínima y el cliente no pidió un lote específico. La reserva pasa al lote escaneado en una tarea nueva. Si no cumple, se rechaza con el motivo. | `pick.confirm` |
| Ubicación alterna | Toma de otro lugar con motivo | La reserva pasa a la ubicación escaneada, si tiene el mismo artículo, dueño y lote libres y no está en conteo, y se surte en el mismo paso. | `pick.from_alternate` |
| Deshacer un surtido | Se equivocó y regresa la pieza | Movimiento de reversa de preparación a la ubicación original, categoría error humano, código PICK_UNDO. La pieza vuelve a quedar reservada para el pedido y la tarea queda pendiente. No se puede si ya está empacada (primero se desempaca) o embarcada (es devolución). Otro surtidor no puede deshacer la tarea ajena; un supervisor sí. | `pick.undo` |
| Suelta la tarea a medias | Termina turno o se cambia | Lo surtido ya está en preparación. La tarea vuelve a la cola con lo pendiente y otro la termina. Mientras está tomada, nadie más la puede trabajar. | `task.release` |
| Pedido cancelado mientras se surte | Llega la cancelación | Libera lo pendiente (también la parte del pedido en tareas por lote). Lo surtido regresa con una tarea de reacomodo de preparación a su ubicación original, y sus cajas y contenedores se cancelan. | `order.cancel` |

### 2.5 Decisión ante faltante a nivel pedido

Cuando una línea ya no se puede completar (al surtir, o cuando el supervisor la resuelve con `order.resolve_shortage`):

- **Embarcar parcial** (por defecto): lo que falta queda como faltante y el pedido se embarca con lo que hay.
- **Backorder**: lo que falta pasa a un pedido pendiente ligado (`PED-1-BO1`), con el mismo cliente, destino y prioridad, listo para otra ola.
- **Cancelar la línea**: se cancela la línea completa y lo que ya se había surtido de ella regresa a su ubicación.

Se configura con `outbound.shortage_action` por organización, almacén o dueño. La política del cliente (`order.customer_policy_set`) manda sobre el ajuste, y el supervisor puede forzar una acción al resolver. Cada decisión deja auditoría y el evento `order.line_short` para avisar al ERP.

### 2.6 Empaque

| Proceso | Detalle |
|---|---|
| Abrir caja o tarima | Con tipo de caja del catálogo, opcionalmente encima de una tarima del mismo pedido. |
| Verificación por escaneo (empaque ciego) | Cada escaneo se valida contra lo surtido: no entra lo que no es del pedido ni más de lo surtido. Con `outbound.pack_scan_each`, cada escaneo es una pieza y no se teclean cantidades (un código de caja cuenta la caja completa). |
| Sugerencia de caja (cartonización) | Primer ajuste decreciente por volumen útil (`outbound.carton_fill_pct`), medidas (lado mayor contra lado mayor) y peso máximo con tara. Dice qué cajas usar y qué lleva cada una, qué no cabe en ninguna y qué artículos no tienen medidas o peso. |
| Validación de peso | Al cerrar con peso, se compara contra artículos más tara más cajas encima (si es tarima). Según `outbound.pack_weight_check` no se valida, solo avisa o bloquea, con la tolerancia de `outbound.pack_weight_tolerance_pct`. Si falta el peso de algún artículo, no se valida. |
| Reabrir, sacar, reempacar y desempacar | `pack.reopen`, `pack.remove`, `pack.move` y `pack.unpack`. Nada se borra: las líneas de caja se anulan con fecha, persona y motivo, y lo que se queda va en una línea nueva. |
| Varias cajas y tarimas por pedido | Cajas sobre tarimas (`pack.open` con tarima, o `pack.nest`). El peso de la tarima suma el de sus cajas. |
| Cierre del pedido | `pack.finish` compara a ciegas lo surtido contra lo empacado. Si algo falta o sobra, o hay cajas abiertas, dice exactamente qué. |
| Lista de empaque | `view.packing_list`: encabezado, cajas y tarimas con su contenido, lotes y series, y totales. Se imprime desde la pantalla de Empaque. |

### 2.7 Ajustes del bloque

| Llave | Qué controla | Niveles |
|---|---|---|
| `outbound.pick_by_uom` | Divide en tarima, caja y pieza | org, almacén, dueño, clase, artículo |
| `outbound.over_pick_tolerance_pct` | Tolerancia de sobre-surtido | org, almacén, dueño, clase, artículo |
| `outbound.over_pick_excess` | Se regresa, o se queda si el cliente acepta | org, almacén, dueño, clase, artículo |
| `outbound.allow_lot_swap` | Acepta otro lote si cumple la estrategia | org, almacén, dueño, clase, artículo |
| `outbound.allow_substitution` | Permite sustitutos | org, almacén, dueño, clase, artículo |
| `outbound.shortage_action` | Decisión ante faltante | org, almacén, dueño (y el cliente por política) |
| `outbound.pack_scan_each` | Empaque pieza por pieza | org, almacén, dueño, clase, artículo |
| `outbound.pack_weight_check` y `outbound.pack_weight_tolerance_pct` | Validación de peso | org, almacén, dueño |
| `outbound.carton_fill_pct` | Llenado útil de caja | org, almacén |

Por cliente (`wms.customer_outbound_policy`): sobre-surtido aceptado (%), decisión ante faltante y si acepta sustitutos. Por artículo y cliente: sustitutos permitidos (`wms.item_substitute`).

## 3. Fuentes públicas consultadas

Se usaron solo para entender los procesos. No se copió texto, pantallas ni código.

1. Kardex, "An In-Depth Guide to Warehouse Picking Methods": discreto, lote, cluster, pick-and-pass, por zona y por ola. https://kardex.com/en-us/blog/warehouse-picking-methods
2. NetSuite, "Wave picking": criterios de agrupación, cortes, horarios de transportista y reabasto antes de la ola. https://www.netsuite.com/portal/resource/articles/inventory-management/wave-picking.shtml
3. Wikipedia, "Waveless order fulfillment": liberación continua contra olas. https://en.wikipedia.org/wiki/Waveless_order_fulfillment
4. Microsoft Learn, "Set up short picking item reallocation": reasignación automática o manual ante faltante, conteo automático de la ubicación y reducción del embarque. https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/tasks/set-up-short-picking-item-reallocation
5. IBM Docs, "Pick Exceptions": faltante con ubicación alterna e inventario no encontrado. https://www.ibm.com/docs/SS73R8_9.4.0/com.ibm.help.wms.implement.doc/Pick_Exceptions.html
6. Oracle, documentación de cartonización: contenedores con capacidad de peso y volumen, elección de la caja más chica que cabe, llenado mínimo y empaque multinivel (cajas sobre tarimas). https://docs.oracle.com/cd/E26401_01/doc.122/e48828/T210618T210726.htm
7. Modern Materials Handling, "The catch in going waveless": consideraciones al dejar las olas. https://www.mmh.com/article/the_catch_in_going_waveless

## 4. Matriz de brechas

Estado **antes** contra la rama base (`4703d90`) y **después** en `bloque-surtido`. Las pruebas están en `apps/server/test/surtido.test.ts`, salvo donde se indica.

| Proceso o excepción | Antes | Después | Evidencia |
|---|---|---|---|
| Surtido discreto | cumple | cumple | `outbound.test.ts` (ciclo completo) |
| Surtido por lote | cumple | cumple | prueba "plantilla por cliente…" (una visita, dos pedidos) |
| Surtido por zona | parcial (solo ordena por zona) | cumple | `zone` sigue igual; relevo abajo |
| Zona en relevo (pick-and-pass) | falta | cumple | "zona en relevo: el contenedor pasa de zona en zona…" |
| Cluster / pick-to-cart | falta | cumple | "cluster: varios pedidos en un carrito…" |
| Por ola | parcial (plan y liberación básicos) | cumple | "plantilla por cliente, vista previa…" |
| Sin ola (liberación continua por prioridad) | falta | cumple | "sin ola: liberación continua por prioridad" |
| Tarima o caja completa contra pieza | falta | cumple | "por unidad de medida…" |
| Plantillas de ola por nivel | falta | cumple | `wave.template_set`, prueba de olas |
| Hora de corte | falta | cumple | plantilla con `cutoffTime` en la prueba de olas |
| Vista previa (pedidos, líneas, unidades, faltantes y tareas por zona) | parcial (ensayo de `wave.plan`: solo pedidos) | cumple, sin dejar cambios | prueba de olas (compara conteos antes y después) |
| Reabasto previo a la ola | falta | cumple | prueba de olas (`replenishing`, tarea de 8, espera) |
| Cancelar o desarmar ola devolviendo todo | falta | cumple | prueba de olas (`wave.cancel` y reacomodo) |
| Faltante (short pick) | cumple (conteo y reasignación) | cumple, con decisión ante faltante y mismo método de la ola | `outbound.test.ts` y "un faltante al surtir aplica la decisión del cliente…" |
| Sobre-surtido con tolerancia y destino del excedente | falta (rechazo fijo) | cumple | "sobre-surtido: …" |
| Sustitución (tabla por artículo y cliente, regla) | falta | cumple | "sustitución: …" |
| Ubicación vacía (conteo y reasignación) | parcial (vía faltante con 0; otras tareas quedaban apuntando ahí) | cumple | "ubicación vacía: …" |
| Artículo dañado en la ubicación | falta | cumple | "artículo dañado en la ubicación…" |
| Ubicación o artículo equivocado | cumple (rechazo) | cumple, el mensaje dice qué se esperaba | "escanear el artículo equivocado…" y `outbound.test.ts` |
| Lote distinto al asignado | parcial (rechazo fijo) | cumple (acepta si cumple FEFO/FIFO, vida útil y lote del cliente; si no, rechaza) | "lote distinto al asignado…" |
| Ubicación alterna con motivo | falta | cumple | "surtir de una ubicación alterna con motivo" |
| Deshacer surtido con reversa auditada | falta (solo `movement.correct`, que no arregla reserva ni pedido) | cumple | "deshacer un surtido…" |
| Operador suelta la tarea a medias | cumple (`task.release`) | cumple, probado | "el operador suelta la tarea a medias…" |
| Pedido cancelado mientras se surte | falta (se rechazaba) | cumple | "pedido cancelado mientras se surte…" |
| Decisión ante faltante: parcial, backorder o cancelar línea, por dueño o cliente | falta | cumple | tres pruebas de "decisión ante faltante" |
| Empaque verificado por escaneo | parcial (valida contra lo surtido) | cumple (pieza por pieza y cierre ciego) | prueba de empaque |
| Sugerencia de caja (cartonización) | falta | cumple (simple) | prueba de empaque y "cartonización: lo que no cabe…" |
| Validación de peso con tolerancia | falta (solo se capturaba) | cumple | prueba de empaque (rechaza 9 kg contra 6.5 esperados) |
| Reempaque y desempaque de caja cerrada | falta | cumple | prueba de empaque (`pack.reopen`, `remove`, `move` y `unpack`) |
| Varias tarimas y cajas por pedido | parcial (varias cajas, sin tarimas) | cumple | prueba de empaque (2 cajas sobre 1 tarima) |
| Lista de empaque imprimible | falta | cumple | `view.packing_list` y pantalla de Empaque |
| Permisos (el operador no cambia plantillas ni políticas) | — | cumple | "el operador no puede cambiar plantillas…" |
| Libro de movimientos cuadra | cumple | cumple | "el libro de movimientos cuadra con los saldos" |
| Pantalla de olas | parcial (plan y liberar en Pedidos) | cumple | `apps/web/src/pages/Olas.tsx`, ruta `/olas` |
| Flujos RF (carrito, sobre-surtido, sustitución, vacía, dañado, alterna y deshacer) | falta | cumple | `ui.ts`; la prueba de cluster revisa los flujos y el contenedor esperado |

## 5. Pendiente para otra pasada

Dicho con honestidad, en orden de impacto:

1. **Reacomodo de artículos con serie.** Las tareas de reacomodo (de pedido cancelado, ola cancelada o línea cancelada) se confirman con `replenish.confirm`, que no manda la serie. Para artículos seriados eso falla. Hace falta un comando de confirmación de reacomodo que tome la serie, o ajustar `replenish.confirm`, que es de otro módulo.
2. **Faltante al liberar la ola.** Si al liberar no alcanza el inventario, la línea queda asignada en parte y la decisión ante faltante se aplica cuando el supervisor corre `order.resolve_shortage`, o sola si el faltante sale al surtir. Falta una opción en la plantilla para aplicarla de una vez al liberar.
3. **Cluster con una visita por ubicación.** Hoy hay una tarea por pedido. Si dos pedidos del carrito llevan lo mismo de la misma ubicación, son dos tareas seguidas en esa ubicación, no una con "2 en la posición 1 y 3 en la 4". Tampoco hay put-wall ni luces.
4. **Ruta de zonas en relevo.** El orden es alfabético por código de zona. Falta una secuencia de zonas configurable.
5. **Deshacer desde la terminal.** El flujo RF solo ve tareas activas. Una tarea ya terminada se deshace desde Comandos (supervisor). Falta una búsqueda por ubicación y artículo.
6. **Cartonización 3D.** Es por volumen, lado mayor contra lado mayor y peso, y ya separa en cajas distintas lo que no puede ir junto (temperatura o clases de riesgo incompatibles) y lo que se envía en su propia caja. No acomoda piezas en el espacio ni asigna tipos de caja por grupo de artículos. Las medidas del artículo salen de sus columnas (`length_cm`, `width_cm`, `height_cm`); `item.attributes` (`lengthCm`, `widthCm`, `heightCm`) queda solo de respaldo. Si el artículo trae `volumeL` en sus atributos, ese volumen se usa antes que el de las columnas.
7. **Tarima completa por LPN.** La división por unidad de medida usa el rol de la ubicación (almacenaje para unidades completas). No hay un rol de "surtido de cajas" ni se surte un LPN completo escaneando su código.
8. **Sobre-surtido en tareas por lote.** Con varios pedidos en la tarea, el excedente siempre se regresa, porque no hay a quién asignarlo.
9. **Sustitución en tareas por lote.** Solo se sustituye en tareas de un pedido.
10. **Vista previa.** Consume un número de ola de la secuencia (aparece un hueco en la numeración); todo lo demás se deshace.
11. **Dañado.** Queda dañado en la misma ubicación. Falta una tarea automática para que calidad lo mueva a su zona.
12. **Pruebas de pantallas.** La ruta `/olas` está en `pantallas.spec.ts`, pero en este entorno no hay navegadores de Playwright: las pruebas e2e no se corrieron aquí.
