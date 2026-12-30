# Entradas: recepción, calidad y acomodo

Documento de proceso del bloque de entradas de almacen-abierto. Está escrito
como lo dejaría un consultor de implementación después de levantar el proceso
en piso: qué pasa en un andén real, qué sale mal, quién lo resuelve y qué se
configura. Al final está la matriz de brechas contra el código y lo que queda
pendiente.

Todo el diseño es propio. Las fuentes públicas de la sección 6 se usaron solo
para contrastar el catálogo de procesos y excepciones.

---

## 1. Roles

| Rol | Qué hace en entradas | Permisos típicos en almacen-abierto |
|---|---|---|
| Recibidor / operador de andén | Abre la recepción, escanea, captura lote, caducidad, serie, temperatura y daños; rechaza en andén; recibe lo desconocido | `receipt.receive_line`, `receipt.open`, `receipt.close` (rol `operator`) |
| Montacarguista / acomodador | Lleva lo recibido a su ubicación; avisa si está llena; deja a medias | `putaway.confirm` (rol `operator`) |
| Supervisor de recepción | Cierra con faltante, aprueba excepciones, resuelve discrepancias e investigaciones, revisa y libera el acomodo | `asn.*`, `receipt.*`, `approval.decide` (rol `supervisor`) |
| Calidad (QA) | Dictamina lo retenido: aprueba, rechaza o parcial; manda a devolución | `receipt.inspection_decide`, `receipt.return_to_vendor` (hoy dentro de `receipt.*`; se puede dar a un rol propio de calidad) |
| Compras / datos maestros | Crea órdenes de compra y artículos; atiende faltantes y artículos desconocidos | `asn.create`, `item.create` |
| Sistemas externos (ERP, EDI) | Mandan ASN, órdenes de compra y traspasos | rol `integration` (`asn.create`) |

Regla de cuatro ojos: lo que rebasa una política (recibir de más, artículo no
esperado, vida útil corta, descargar sin cita, corregir lo de otra persona) lo
aprueba alguien distinto de quien lo pidió.

---

## 2. Catálogo de procesos y variantes

### 2.1 Documentos esperados

| Proceso | Variante | Cómo se hace | Comando |
|---|---|---|---|
| Aviso de llegada (ASN) | Del proveedor, por EDI/API/importación; con líneas por lote y caducidad, y opcionalmente con la etiqueta de cada tarima (LPN/SSCC) | Se registra lo que viene | `asn.create` (`docKind: asn`) |
| Orden de compra sin ASN | Proveedor que no manda aviso (común en tiendas, refacciones, proveedores pequeños) | Se recibe contra la OC | `asn.create` (`docKind: purchase_order`) y `receipt.open` con `poNumber` |
| Traspaso entre almacenes | El almacén origen embarca y el destino recibe | Enganche: el bloque de traspasos llama `asn.expect_transfer`; al cerrar se emite `transfer.received` con las diferencias | `asn.expect_transfer`, `receipt.open` con `transferNumber` |
| Recepción ciega | Sin documento (tiendas de conveniencia, entregas directas, devoluciones de ruta) | Se abre la recepción sin número | `receipt.open` sin documento |
| Cancelación | El documento ya no llegará | Solo si no se empezó a recibir | `asn.cancel` |

### 2.2 Recepción en andén

1. **Llegada del camión.** Se busca la cita del documento. Resultado: a tiempo,
   tarde, antes o sin cita. La cita queda como "llegó". Si la política lo pide,
   descargar sin cita necesita aprobación.
2. **Apertura** en un andén (ubicación de tipo recepción).
3. **Captura por línea:** por pieza, por caja (unidad de medida o código de
   barras de la caja) o por tarima completa (un escaneo de la etiqueta LPN
   recibe todas las líneas que el ASN anuncia para esa tarima).
4. **Revisión automática** de cada línea (ver excepciones).
5. **Entrada al inventario** en el andén con un movimiento inmutable y nace la
   tarea de acomodo con su ubicación sugerida y el motivo.
6. **Cierre de la recepción.** Si ya llegó todo, el documento se cierra. Si
   falta, el documento queda "en recepción" para otra entrega (recepciones
   parciales en varias visitas) o para que el supervisor lo cierre con faltante.
7. **Cierre del documento.** Cada faltante y sobrante queda registrado como
   discrepancia y se avisa por evento (`asn.discrepancies`) a compras, al
   proveedor o al almacén de origen.

### 2.3 Calidad

- **Retención por inspección (QA hold):** lo recibido entra en estado
  cuarentena y nace una inspección (`INS-000001`). La política se configura por
  artículo, clase, dueño, almacén u organización, y por proveedor.
- **Muestreo:** porcentaje (redondeado hacia arriba, mínimo 1) o cantidad fija.
- **Dictamen:** aprobado (todo a disponible y a acomodo), rechazado (todo a
  dañado o a retenido para devolver) o parcial (una parte y otra).
- **Devolución al proveedor:** saca del almacén lo rechazado con un movimiento
  de salida con motivo `return_to_vendor`.
- **Retenciones por excepción:** temperatura fuera de rango o vida útil corta,
  cuando el almacén así lo configura, también crean inspección con su motivo.

### 2.4 Acomodo dirigido

Orden en que se busca la ubicación:

1. **Por estado:** dañado o retenido va a devoluciones o cuarentena; cuarentena
   va a cuarentena. Nunca a almacenaje.
2. **Misma tarima junta:** lo que viene en el mismo LPN va al mismo destino.
3. **Velocidad ABC:** zonas por clase A, B o C (atributo `abc_class` o
   unidades surtidas en 90 días).
4. **Estrategia normal** (ya existía): ubicación fija del artículo, consolidar
   con el mismo artículo/lote, primera vacía en el orden de recorrido (la más
   cercana), cualquiera con capacidad; con zonas preferidas por artículo o clase.
5. **Desborde:** si no hay lugar, a la ubicación de desborde del almacén, y se
   avisa. Si tampoco hay desborde, la tarea queda sin destino y se avisa.

Variantes: acomodo en un paso; en dos pasos (zona intermedia y luego final);
acomodo de tarima completa con un escaneo; liberación inmediata o manual
(el supervisor revisa la vista previa, cambia destinos y libera).

### 2.5 Cross-dock en recepción

Al recibir algo disponible que un pedido abierto espera, la respuesta trae los
pedidos candidatos (`crossdock`). El supervisor u operador lo manda directo a
preparación con `crossdock.direct` (bloque de patio). Se puede apagar por nivel.

---

## 3. Excepciones (lo que sale mal en piso) y cómo se atienden

| # | Excepción | Qué hace el sistema | Quién la resuelve | Ajuste |
|---|---|---|---|---|
| E1 | Recibir de más | Dentro de la tolerancia se recibe; al cerrar queda "sobrante". Arriba de la tolerancia: pide aprobación o se rechaza | Supervisor aprueba | `inbound.over_receipt_tolerance_pct`, `inbound.over_receipt_action` |
| E2 | Recibir de menos | El documento queda en recepción; el supervisor lo cierra con faltante; cada faltante queda registrado y se emite `asn.discrepancies` | Supervisor, compras | — |
| E3 | Artículo que no viene en el documento | Se rechaza (por defecto), pide aprobación o se acepta con discrepancia abierta | Supervisor | `inbound.unexpected_item_action` |
| E4 | Artículo desconocido (sin alta) | `receipt.receive_unknown`: queda retenido en la ubicación de pendientes con un artículo comodín `DESCONOCIDO` y se abre una investigación. Se cierra identificándolo (reclasifica al artículo real y crea su acomodo) o devolviéndolo | Supervisor, datos maestros | `inbound.unknown_item_location` |
| E5 | Código de barras que no lee | Se teclea el SKU (`keyed`); queda discrepancia abierta para reetiquetar o reclamar. Se puede prohibir por artículo. En RF se marca solo cuando el SKU no se escaneó | Recibidor, supervisor | `inbound.allow_keyed_entry` |
| E6 | Falta lote o caducidad | No se recibe hasta capturarlos | Recibidor | Controles del artículo |
| E7 | Producto caducado | No se recibe; se registra como rechazo en andén | Recibidor | — |
| E8 | Vida útil menor a la mínima | Se rechaza, se retiene para calidad o pide aprobación | Supervisor/calidad | `inbound.min_shelf_life_days`, `inbound.short_shelf_life_action` |
| E9 | Lote distinto al anunciado | Se recibe y queda discrepancia abierta para revisar con el proveedor | Supervisor | — |
| E10 | Serie duplicada, faltante o más de una pieza por serie | No se recibe, con mensaje que dice dónde está la serie repetida | Recibidor | Control por serie del artículo |
| E11 | Mercancía dañada | Se separa la cantidad dañada con motivo, entra en estado dañado, va a devoluciones y cuenta en el documento (recibido y dañado) | Recibidor, supervisor | — |
| E12 | Temperatura faltante o fuera de rango | Sin temperatura no se recibe; fuera de rango se rechaza o se retiene para calidad | Recibidor, calidad | `inbound.require_temperature`, `inbound.temperature_range_c`, `inbound.temperature_out_of_range_action` |
| E13 | Rechazo en andén | `receipt.refuse`: no entra al inventario, queda discrepancia con motivo y cuenta como rechazado en el documento | Recibidor | — |
| E14 | Llegada tarde, antes o sin cita | Se registra y se emite `receipt.arrival_exception`; sin cita puede pedir aprobación | Supervisor | `inbound.appointment_policy`, `inbound.arrival_tolerance_minutes` |
| E15 | Línea mal recibida (cantidad, artículo, lote, caducidad, serie) | `receipt.correct_line`: reversa con movimiento de error humano, la línea queda anulada con motivo y se recibe la correcta; el documento se ajusta. Fuera de ventana o de otra persona pide aprobación. Lo ya acomodado no se corrige desde aquí | Recibidor / supervisor | `inventory.correction_window_hours`, `inventory.adjust_approval_threshold_units` |
| E16 | Recepción completa capturada por error | `receipt.void` (ya existía) con aprobación; ahora también cancela inspecciones y cierra investigaciones | Supervisor | — |
| E17 | Tarima con etiqueta repetida | Un LPN con inventario en otro lugar no se puede reutilizar | Recibidor | — |
| E18 | Ubicación sugerida llena u ocupada | `putaway.report_full` sugiere otra y lo registra; el operador también puede escanear otra con motivo, y el sistema valida que el tipo de ubicación sirva para ese estado | Acomodador | — |
| E19 | Sin ubicación disponible | Va a desborde y avisa (`putaway.overflow`); sin desborde, tarea sin destino y aviso (`putaway.no_location`) | Supervisor | `inbound.putaway_overflow_location` |
| E20 | Operador deja la tarea a medias | `putaway.pause` con motivo: lo hecho se queda, lo que falta queda libre para otra persona | Acomodador | — |
| E21 | Acomodo de algo retenido partido en dos lugares | Se impide: lo retenido va completo a una ubicación para que calidad lo encuentre | Acomodador | — |
| E22 | Dictamen con el acomodo a medias | Se impide hasta terminar el acomodo | Calidad | — |

---

## 4. Configuración (multinivel)

Todos se ajustan con `setting.set` en el nivel que aplique (artículo, clase,
dueño, almacén u organización) y se ven en Ajustes.

| Ajuste | Default | Para qué |
|---|---|---|
| `inbound.over_receipt_tolerance_pct` | 0 | Tolerancia de recibir de más |
| `inbound.over_receipt_action` | approve | Arriba de la tolerancia: aprobar o rechazar |
| `inbound.unexpected_item_action` | reject | Artículo que no viene en el documento |
| `inbound.min_shelf_life_days` | 0 | Vida útil mínima para recibir |
| `inbound.short_shelf_life_action` | reject | Rechazar, retener o aprobar |
| `inbound.require_temperature` | false | Pedir temperatura |
| `inbound.temperature_range_c` | (vacío) | Rango aceptable |
| `inbound.temperature_out_of_range_action` | reject | Rechazar o retener |
| `inbound.allow_keyed_entry` | true | Permitir teclear si no lee |
| `inbound.appointment_policy` | warn | Llegadas sin cita |
| `inbound.arrival_tolerance_minutes` | 30 | Ventana de "a tiempo" |
| `inbound.receive_to_quarantine` | false | Todo entra retenido (ya existía; ahora crea inspección) |
| `inbound.qa_inspection` | no requerida | Inspección por artículo, clase, dueño, almacén |
| `inbound.qa_inspection_by_supplier` | [] | Inspección y muestra por proveedor |
| `inbound.unknown_item_location` | (andén) | Dónde se deja lo desconocido |
| `inbound.crossdock_mode` | suggest | Ofrecer cross-dock |
| `inbound.putaway_strategy`, `inbound.putaway_zone_codes` | — | Estrategia normal (ya existían) |
| `inbound.putaway_abc_zones` | {} | Zonas por velocidad |
| `inbound.putaway_overflow_location` | (vacío) | Desborde |
| `inbound.putaway_two_step`, `inbound.putaway_staging_location` | false | Acomodo en dos pasos |
| `inbound.putaway_release` | immediate | Liberación manual por supervisor |

### Cómo queda para cada tipo de operación

- **Tienda de conveniencia / centro comercial (recibo en tienda):** casi todo
  llega sin ASN. Recepción ciega u orden de compra; `appointment_policy: none`;
  `putaway_release: immediate`; acomodo directo a anaquel con ubicación fija;
  rango de temperatura en lácteos y congelados; vida útil mínima por clase.
- **Almacén de distribución:** ASN por EDI con LPN por tarima; citas con
  `appointment_policy: warn` o `approve`; tolerancia por clase; acomodo por
  ABC, dos pasos en naves grandes, desborde configurado.
- **3PL:** todo lo anterior por dueño (cliente). Inspección por proveedor,
  liberación manual del acomodo en clientes sensibles.
- **Farmacia / alimentos:** inspección obligatoria por clase con muestra en
  porcentaje, vida útil mínima con retención, rango de temperatura con
  retención para calidad, devolución al proveedor.

Pruebas de que estos escenarios funcionan: `apps/server/test/entradas.test.ts`
(29 casos) y el simulador de demo de los cinco nichos (`test/demo.test.ts`).

---

## 5. Eventos que se emiten

`asn.created`, `receipt.arrival_exception`, `receipt.discrepancy` (cada
registro), `receipt.refused`, `receipt.unknown_item`, `receipt.line_corrected`,
`receipt.closed` (ahora con `documentStatus`), `asn.discrepancies`,
`transfer.received`, `inspection.created`, `inspection.decided`,
`inbound.returned_to_vendor`, `putaway.overflow`, `putaway.no_location`,
`putaway.released`.

---

## 6. Fuentes públicas consultadas

Solo para contrastar el catálogo; no se copió texto ni pantallas.

1. Hopstack, *Warehouse Receiving Process: Steps, Best Practices & Optimization Guide* — tipos de recepción y excepciones de andén (OS&D, códigos, series, temperatura). https://www.hopstack.io/blog/improve-the-warehouse-receiving-process
2. SPS Commerce, *HEAR Framework: How Warehouse Receiving Actually Works* — dependencia del ASN y errores de documento. https://www.spscommerce.com/community/articles/hear-framework-how-warehouse-receiving-actually-works
3. Racklify, *Warehouse Putaway: Choose Locations, Confirm Moves and Handle Exceptions* — acomodo dirigido, fijo y flexible; ubicación llena, desborde, etiqueta que no lee. https://racklify.com/encyclopedia/warehouse-putaway-choose-locations-confirm-moves-and-handle-exceptions/
4. Extensiv, *Understanding Directed Putaway Logic* — orden de reglas, mezcla de artículos/lotes, qué pasa sin ubicación. https://help.extensiv.com/en_US/3pl-warehouse-manager-inventory-management/understanding-directed-putaway-logic
5. Microsoft Learn, *Quality acceptance sampling* — muestra por cantidad o porcentaje, órdenes de calidad. https://learn.microsoft.com/en-us/dynamics365/supply-chain/inventory/quality-acceptance-sampling
6. iFactory, *Incoming Inspection Process with AI Sampling and Skip Lots* — planes de muestreo, reglas por proveedor, dictámenes y devolución. https://ifactoryapp.com/quality-control-management/incoming-inspection-process-ai-sampling-skip-lots
7. Racklify, *How to Check Minimum Remaining Shelf Life at Retail Delivery* — vida útil mínima a la recepción. https://racklify.com/encyclopedia/how-to-check-minimum-remaining-shelf-life-at-retail-delivery/
8. Gobierno de Victoria (Australia), *Receiving food deliveries* — temperatura de recepción y rechazo de entregas inseguras. https://dofoodsafely.health.vic.gov.au/index.php/en/component/topics/section/receiving-food-deliveries

---

## 7. Matriz de brechas

Estado **antes** = rama base (`inbound.ts` original). Estado **después** = esta
rama. Evidencia: prueba en `apps/server/test/entradas.test.ts` (salvo que diga
otra cosa), comando o pantalla.

| Proceso / excepción | Antes | Después | Evidencia |
|---|---|---|---|
| Recepción contra ASN | Cumple | Cumple | `inbound.test.ts` "recibe, sugiere acomodo..." |
| Recepción contra orden de compra sin ASN | Falta | Cumple | "orden de compra sin ASN, recibida por caja" |
| Recepción ciega | Cumple | Cumple | "recepción ciega y tarima completa" |
| Recepción de traspaso (enganche) | Falta | Cumple (enganche) | "traspaso entre almacenes"; `asn.expect_transfer`, evento `transfer.received` |
| Por pieza / caja (unidad de medida explícita) | Parcial (solo por código de caja) | Cumple | "orden de compra sin ASN..." (uom CAJA y código de caja; unidad inexistente rechazada) |
| Tarima completa con LPN de un escaneo | Falta | Cumple | `receipt.receive_lpn`; "recepción ciega y tarima completa" |
| Recepciones parciales en varias visitas | Falta (el ASN se cerraba al cerrar la primera) | Cumple | "un ASN se recibe en varias entregas parciales" |
| E1 Sobre-recepción con tolerancia y aprobación | Cumple (solo aprobar) | Cumple (aprobar o rechazar; sobrante registrado) | "sobre-recepción..." |
| E2 Sub-recepción y cierre con faltante + aviso | Parcial (diferencias en el evento, sin registro ni cierre controlado) | Cumple | "cierre con faltante..."; `asn.close_short` |
| E3 Artículo no en el ASN | Parcial (solo rechazo) | Cumple | "artículo que no viene en el ASN..." |
| E4 Artículo desconocido + investigación | Falta | Cumple | "artículo desconocido..."; `receipt.receive_unknown`, `receipt.resolve_unknown` |
| E5 Código que no lee | Falta | Cumple | "código que no lee..."; RF marca lo tecleado |
| E6 Lote o caducidad faltante | Cumple | Cumple | "lote o caducidad faltante..." |
| E7 Caducado | Falta | Cumple | ídem |
| E8 Vida útil menor a la mínima | Falta | Cumple (rechazar, retener o aprobar) | ídem |
| E9 Lote distinto al anunciado | Falta | Cumple | "lote distinto al que anuncia el ASN" |
| E10 Serie duplicada | Parcial (error genérico tras mover) | Cumple | "serie duplicada o faltante" |
| E11 Dañado con motivo | Falta | Cumple | "mercancía dañada..." |
| E12 Temperatura fuera de rango | Parcial (solo exigir captura) | Cumple | "temperatura fuera de rango..." |
| E13 Rechazo en andén | Falta | Cumple | "rechazo en andén..."; `receipt.refuse` |
| E14 Llegada tarde o sin cita | Falta | Cumple | "llegada tarde, sin cita..." |
| E15 Corrección de línea con reversa auditada | Parcial (solo anular todo o `movement.correct` sin ajustar documento ni línea) | Cumple | "corregir una línea mal recibida..." |
| E16 Anular recepción | Cumple | Cumple (más limpieza de inspecciones e investigaciones) | `inbound.test.ts` "anular una recepción..." |
| E17 LPN repetido | Falta | Cumple | "recepción ciega y tarima completa" |
| Retención por inspección (QA hold) | Parcial (cuarentena sin registro de inspección) | Cumple | "retención por política de la clase..." |
| Muestreo por artículo o clase (porcentaje) | Falta | Cumple | ídem |
| Muestreo por proveedor (cantidad fija) | Falta | Cumple | "muestreo por proveedor..." |
| Dictamen aprobado / rechazado / parcial | Falta (cambio de estado manual) | Cumple | ídem |
| Liberación, paso a dañado, devolución al proveedor | Parcial (`inventory.change_status` manual) | Cumple | ídem; `receipt.return_to_vendor` |
| Reglas de acomodo editables por nivel | Parcial (fija, consolidar, vacía, zonas) | Cumple | `core/putaway-rules.ts` |
| Zona preferente por clase | Cumple | Cumple | `inbound.putaway_zone_codes` (existente) |
| Ubicación vacía más cercana | Parcial (orden de recorrido) | Parcial (igual: orden de recorrido, sin coordenadas) | `core/putaway.ts` |
| Por velocidad ABC | Falta | Cumple | "velocidad ABC..." |
| Por estado (dañado a devoluciones) | Falta | Cumple | "mercancía dañada..." (sugiere DEV-01 y rechaza almacenaje) |
| Vista previa antes de liberar | Parcial (sugerencia por artículo) | Cumple | "vista previa y liberación manual..."; pantalla Recepción |
| Acomodo en dos pasos | Falta | Cumple | "acomodo en dos pasos..." |
| Acomodo de LPN completo | Falta | Cumple | `putaway.confirm_lpn`; "recepción ciega y tarima completa" |
| E18 Ubicación sugerida llena / otra ubicación validada | Parcial (motivo libre, sin validar tipo) | Cumple | "ubicación sugerida llena..." |
| E19 Sin ubicación: desborde y aviso | Parcial (tarea sin destino, sin aviso) | Cumple | "sin ubicación disponible..." |
| E20 Tarea a medias | Parcial (`task.release` sin motivo) | Cumple | "el operador deja la tarea a medias..." |
| Cross-dock ofrecido al recibir | Parcial (solo consulta aparte) | Cumple | "al recibir algo que un pedido espera..." |
| Pantalla de supervisor | Falta | Cumple | `apps/web/src/pages/Recepcion.tsx`, ruta `/recepcion`; "el tablero del supervisor..." |
| Flujos RF (recibir, tarima, rechazo, desconocido, acomodo de tarima, inspección) | Parcial (recibir y acomodar) | Cumple | `modules/ui.ts`; "cada paso de cada flujo RF es un campo real..." |

---

## 8. Pendiente para otra pasada (dicho con honestidad)

- **Peso variable (catch weight)**: el peso real ya se captura al recibir
  (`actualWeightKg` en `receipt.receive_line`) y se valida contra el peso
  nominal con su tolerancia. Falta leerlo de la etiqueta GS1-128 (AI 310n).
- **Capacidad con el peso real**: la sugerencia ya valida peso y volumen del
  destino (`core/location-rules.ts`, desde `core/putaway.ts`), pero con el peso
  y las medidas del maestro: un artículo de peso variable cuenta con su peso
  nominal, no con el que se capturó.
- **"Más cercana" real** por distancia o coordenadas: hoy es el orden de
  recorrido (`pick_sequence`).
- **Muestreo estadístico** (tablas AQL, niveles de inspección, saltar lotes
  según historial del proveedor): hoy es porcentaje o cantidad fija.
- **Fotos y evidencias** de daño o de lo desconocido: no hay adjuntos.
- **Indicadores de proveedor** (cumplimiento de ASN, faltantes, daños, cobros
  al proveedor): los datos ya quedan en `receipt_discrepancy`; falta el reporte.
- **Etiquetado** de LPN al recibir (imprimir la etiqueta de la tarima armada
  en andén) e **intercalado de tareas** (acomodar y surtir en el mismo viaje).
- **Cross-dock automático** sin confirmación, y cross-dock de lo que viene en
  tarima: `crossdock.direct` (yard.ts) mueve sin LPN, así que hoy falla con
  mercancía recibida con LPN. Lo debe ajustar el bloque de patio.
- **Corrección de línea cuyo reemplazo necesita aprobación** (por ejemplo,
  pasa de la tolerancia): hoy se rechaza con un mensaje claro; falta pedir una
  sola aprobación que cubra ambas cosas.
- **Política de citas en recepciones ciegas:** hoy solo se revisa cuando hay
  documento.
- **El simulador de demo** libera la cuarentena con `inventory.change_status`,
  así que deja inspecciones pendientes en la demo. Conviene cambiarlo a
  `receipt.inspection_decide` (archivo del simulador, fuera de este bloque).
- **Tareas de investigación:** viven en `receipt_discrepancy` (con estado y
  responsable), no en la cola `wms.task`, para no tocar el `CHECK` de tipos de
  tarea que también usan otros bloques. Si se unifica la cola, se migra.
