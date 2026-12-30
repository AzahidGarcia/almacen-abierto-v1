# Permisos y roles por defecto

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`DEFAULT_ROLES` en `apps/server/src/modules/security.ts` y el registro de comandos) con `pnpm docs:generate`. No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

Un permiso es el nombre de un comando o de una consulta (`inventory.move`, `view.inventory`). Un rol es una lista de permisos que admite comodines: `*` (todo) y `modulo.*` (todo lo que empieza con `modulo.`). Además del permiso, cada usuario tiene un alcance (qué almacenes y qué dueños puede tocar).
Los roles de abajo son los que trae una organización nueva; se pueden copiar y editar desde Administración → Roles (ver [manual de administración](../manuales/administracion/estandar.md)).

## Roles por defecto

| Rol | Nombre | Comandos que permite | Consultas que permite | Permisos (patrones) |
|---|---|---|---|---|
| `admin` | Administración | 310 de 310 | 158 de 158 | `*` |
| `supervisor` | Supervisión | 203 de 310 | 152 de 158 | `me.*` `view.*` `asn.*` `receipt.*` `putaway.*` `inventory.*` `movement.*` `lot.*` `count.*` `order.*` `wave.*` `pick.*` `pack.*` `shipment.*` `return.*` `task.*` `approval.decide` `dock.*` `crossdock.*` `load.*` `replenish.*` `import.*` `report.*` `integration.reprocess` `billing.run` `ai.ask` `ai.propose` `yard.*` `labor.*` `rma.*` `rtv.*` `kit.*` `vas.*` `disposal.*` `lpn.*` `pallet.*` `safety_exception.*` `custom_field.set_values` `device.view` `device.resolve` |
| `operator` | Operación de piso | 72 de 310 | 48 de 158 | `me.*` `view.inventory` `view.items` `view.locations` `view.tasks` `view.my_tasks` `view.receipts` `view.asns` `view.orders` `view.order` `view.label` `view.warehouses` `view.lookup` `view.packing_list` `receipt.receive_line` `receipt.open` `receipt.close` `putaway.confirm` `putaway.suggest` `inventory.move` `movement.correct` `pick.confirm` `pick.short` `pick.substitute` `pick.location_empty` `pick.damaged` `pick.from_alternate` `pick.undo` `pack.*` `count.submit` `replenish.confirm` `replenish.short` `task.claim` `task.release` `return.receive` `inventory.transfer_receipt_start` `inventory.transfer_receive` `load.start` `load.scan` `load.unload_container` `view.loads` `view.load` `view.load_documents` `labor.indirect_start` `labor.indirect_stop` `rma.receive_open` `rma.receive_line` `rma.receive_close` `rma.inspect` `view.rmas` `view.rma` `view.return_pending` `rtv.pick` `view.rtvs` `kit.stage` `kit.unstage` `kit.build` `kit.unbuild` `view.work_orders` `view.work_order` `vas.task_start` `vas.task_complete` `view.vas_tasks` `lpn.create` `lpn.nest` `lpn.unnest` `lpn.move` `lpn.build` `lpn.close` `lpn.reopen` `lpn.dismantle` `lpn.empty` `lpn.print` `view.lpn` `view.lpns` `view.lpn_label` `view.pallet_pattern` `view.station_weight` |
| `yard` | Patio (caseta y patiero) | 15 de 310 | 17 de 158 | `me.*` `view.yard` `view.yard_equipment` `view.yard_moves` `view.yard_alerts` `view.yard_history` `view.dock_schedule` `yard.check_in` `yard.check_out` `yard.move_claim` `yard.move_confirm` `yard.seal_record` `yard.correct_location` `labor.indirect_start` `labor.indirect_stop` |
| `auditor` | Auditoría (solo lectura) | 9 de 310 | 139 de 158 | `me.*` `view.*` `audit.verify` `report.*` `ai.ask` |
| `support` | Soporte técnico | 8 de 310 | 14 de 158 | `me.*` `support.*` `view.audit` `view.warehouses` |
| `integration` | Integración (sistemas externos) | 6 de 310 | 5 de 158 | `order.create` `order.cancel` `asn.create` `asn.cancel` `item.create` `view.inventory` `view.orders` `view.order` `view.asns` `view.warehouses` |

## Todos los permisos

Columnas de roles: `admin`, `supervisor`, `operator`, `yard`, `auditor`, `support`, `integration` ("sí" = el rol por defecto lo tiene).

### Entradas: citas, recepción, calidad y acomodo

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `asn.cancel` | comando | Cancela un documento esperado que todavía no se empieza a recibir. | sí | sí |  |  |  |  | sí |
| `asn.close_short` | comando | Cierra un documento aunque falte mercancía (el proveedor ya no la mandará). Registra cada faltante y avisa por evento. | sí | sí |  |  |  |  |  |
| `asn.create` | comando | Registra lo que se espera recibir: aviso de llegada (ASN) del proveedor u orden de compra sin ASN (docKind purchase_order). | sí | sí |  |  |  |  | sí |
| `asn.expect_transfer` | comando | Registra un traspaso que viene de otro almacén para recibirlo aquí. Lo llama el proceso de traspasos al embarcar. | sí | sí |  |  |  |  |  |
| `crossdock.direct` | comando | Pasa lo recibido directo a preparación para un pedido: queda asignado y surtido, listo para empacar o embarcar. (cubre: `crossdock.direct`, `view.crossdock_opportunities`) | sí | sí |  |  |  |  |  |
| `putaway.confirm` | comando | Confirma el acomodo escaneando la ubicación destino. Si no es la sugerida, pide motivo y valida que sirva. (cubre: `putaway.confirm`, `putaway.confirm_lpn`, `putaway.pause`, `putaway.report_full`) | sí | sí | sí |  |  |  |  |
| `receipt.close` | comando | Cierra la recepción y reporta diferencias contra el documento. Si ya llegó todo, cierra el documento; si falta, el documento queda abierto para otra entrega o para cerrarlo con faltante (asn.close_short). | sí | sí | sí |  |  |  |  |
| `receipt.inspection_decide` | comando | Dictamen de calidad sobre lo retenido: aprobado, rechazado o parcial. Lo rechazado va a dañado o a devolución al proveedor. | sí | sí |  |  |  |  |  |
| `receipt.open` | comando | Abre una recepción en un andén: contra ASN, orden de compra, traspaso o ciega. Revisa la cita (tarde, antes, sin cita). | sí | sí | sí |  |  |  |  |
| `receipt.receive_line` | comando | Corrige una línea mal recibida (cantidad, artículo, lote, caducidad, serie): revierte lo recibido y, si se indica, recibe lo correcto. Queda como error humano y en la auditoría; nada se borra. (cubre: `receipt.correct_line`, `receipt.receive_line`, `receipt.receive_lpn`, `receipt.receive_unknown`, `receipt.refuse`) | sí | sí | sí |  |  |  |  |
| `receipt.release_putaway` | comando | El supervisor revisa la vista previa del acomodo, cambia destinos si quiere y lo libera para que se trabaje. | sí | sí |  |  |  |  |  |
| `receipt.resolve_discrepancy` | comando | Marca una discrepancia de recepción como atendida, con lo que se hizo (reclamo al proveedor, reetiquetado, etc.). | sí | sí |  |  |  |  |  |
| `receipt.resolve_unknown` | comando | Cierra la investigación de un artículo desconocido: lo identifica (ya dado de alta) y lo manda a acomodo, o lo devuelve al proveedor. | sí | sí |  |  |  |  |  |
| `receipt.return_to_vendor` | comando | Saca del almacén lo que calidad rechazó para devolverlo al proveedor. | sí | sí |  |  |  |  |  |
| `receipt.void` | comando | Anula una recepción capturada por error: revierte lo recibido (si sigue en el andén) y cancela sus acomodos. Requiere aprobación. | sí | sí |  |  |  |  |  |

### Inventario: movimientos, lotes, retenciones, conteos y reabasto

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `count.apply_variances` | comando | Aplica diferencias revisadas de un plan como ajustes de conteo (todas o las indicadas). Pide aprobación por cantidad o valor; arriba del nivel 2 aprueba alguien con permiso approval.high_value. | sí | sí |  |  |  |  |  |
| `count.physical_start` | comando | Inicia un inventario físico del almacén completo o de algunas zonas: crea una tarea por ubicación (incluso vacías) y CONGELA esas ubicaciones: nadie puede mover inventario ahí hasta cerrar el inventario. | sí | sí |  |  |  |  |  |
| `count.plan_cancel` | comando | Cancela un plan de conteo: cancela sus tareas abiertas, descarta las diferencias sin aplicar y descongela. Lo ya aplicado se queda. | sí | sí |  |  |  |  |  |
| `count.plan_close` | comando | Cierra un plan de conteo (y descongela si era inventario físico). Exige que no queden diferencias por decidir; las ubicaciones sin contar se cancelan solo si lo confirmas y quedan en el reporte. | sí | sí |  |  |  |  |  |
| `count.plan_create` | comando | Crea un plan de conteo cíclico (por ubicaciones, zona, artículos o clase ABC) y una tarea por ubicación a contar. | sí | sí |  |  |  |  |  |
| `count.program_generate` | comando | Genera los conteos del día de los programas activos del almacén: los artículos cuya fecha de conteo ya llegó según su clase ABC. Si ya se generó ese día, no duplica. | sí | sí |  |  |  |  |  |
| `count.program_set` | comando | Define el programa de conteo cíclico ABC de un almacén: cada cuántos días se cuenta cada clase y cuántas ubicaciones por día como máximo. | sí | sí |  |  |  |  |  |
| `count.reject_variances` | comando | Rechaza diferencias (el sistema se queda como está), por ejemplo porque se encontró la mercancía en otro lado. Opcionalmente pide otro conteo de esas ubicaciones. | sí | sí |  |  |  |  |  |
| `count.scan_triggers` | comando | Busca eventos que piden conteo en las últimas horas: ubicaciones que se vaciaron al surtir o quedaron en cero, ubicaciones de surtido bajo su mínimo y conteos sueltos de faltantes en surtido. Pensado para correr cada hora. | sí | sí |  |  |  |  |  |
| `count.submit` | comando | Registra lo contado en una ubicación. Si la diferencia supera la tolerancia (unidades o valor) pide reconteo, que hace otra persona. En conteo con cantidad a la vista regresa lo que dice el sistema. (cubre: `count.submit`, `view.count_task`) | sí | sí | sí |  |  |  |  |
| `count.trigger` | comando | Pide el conteo de una ubicación por un evento (vacía al surtir, saldo en cero, bajo mínimo, diferencia en surtido o a pedido). Si ya hay un conteo abierto ahí, no duplica. | sí | sí |  |  |  |  |  |
| `inventory.adjust` | comando | Ajusta inventario por una diferencia física real (merma, daño, hallazgo). El motivo puede venir del catálogo (que dice su categoría y si requiere aprobación). Para errores de captura usa movement.correct. | sí | sí |  |  |  |  |  |
| `inventory.change_status` | comando | Cambia el estado de inventario en su lugar (disponible, cuarentena, dañado, retenido, en inspección) con motivo. Regresar a disponible lo hace otra persona distinta a quien lo bloqueó. | sí | sí |  |  |  |  |  |
| `inventory.consolidation_task` | comando | Crea una tarea de movimiento para consolidar (se confirma en RF como reabasto/movimiento escaneando el destino). | sí | sí |  |  |  |  |  |
| `inventory.hold_place` | comando | Retiene inventario por lote, artículo, dueño o ubicación (calidad, retiro sanitario, disputa con el cliente). Lo retenido no se asigna a pedidos ni se usa para reabastecer, incluso lo que llegue después. | sí | sí |  |  |  |  |  |
| `inventory.hold_release` | comando | Libera una retención. La libera una persona distinta a quien la puso; queda en la auditoría quién y por qué. | sí | sí |  |  |  |  |  |
| `inventory.load` | comando | Carga inventario inicial de una migración (solo dentro de un lote de importación). | sí | sí |  |  |  |  |  |
| `inventory.location_lock` | comando | Bloquea ubicaciones para entradas, salidas, ambas, o las congela, con un motivo (dañada, conteo, mantenimiento...). | sí | sí |  |  |  |  |  |
| `inventory.location_unlock` | comando | Libera los bloqueos de ubicaciones dejando nota de por qué. Si indicas el motivo, solo libera los de ese motivo. | sí | sí |  |  |  |  |  |
| `inventory.lot_update` | comando | Corrige atributos de un lote (caducidad o fecha de fabricación mal capturadas). Queda el antes y el después en la auditoría. | sí | sí |  |  |  |  |  |
| `inventory.lpn_merge` | comando | Une dos LPN o tarimas: todo el contenido del primero pasa al segundo (en la ubicación del segundo) y la etiqueta del primero se anula. Si el primero trae cajas (sub-LPN) adentro, pasan al segundo; para eso deben estar en la misma ubicación. | sí | sí |  |  |  |  |  |
| `inventory.lpn_relabel` | comando | Cambia la etiqueta (código) de un LPN o tarima, por ejemplo si la etiqueta se dañó. El contenido no se mueve. Si el almacén usa SSCC, la etiqueta nueva debe ser un SSCC válido; una etiqueta ya usada no se reutiliza. | sí | sí |  |  |  |  |  |
| `inventory.lpn_split` | comando | Divide un LPN: pasa una cantidad de un artículo a otro LPN (nuevo o existente). Sin LPN de origen, arma un LPN con inventario suelto de una ubicación (paletizar). Un LPN cerrado no se divide: reábrelo primero. | sí | sí |  |  |  |  |  |
| `inventory.move` | comando | Mueve inventario de una ubicación a otra dentro del mismo almacén. | sí | sí | sí |  |  |  |  |
| `inventory.owner_change` | comando | Traspasa inventario de un cliente a otro (por ejemplo una venta entre clientes de un 3PL) sin moverlo físicamente. Siempre requiere aprobación de otra persona. | sí | sí |  |  |  |  |  |
| `inventory.publish_snapshot` | comando | Publica el inventario disponible por artículo (evento inventory.snapshot; en X12 sale como 846). | sí | sí |  |  |  |  |  |
| `inventory.reason_set` | comando | Da de alta o cambia un motivo de ajuste: su categoría (merma, daño, hallazgo, error humano), dirección y si requiere aprobación. Sin almacén vale para toda la organización; con almacén lo sustituye solo ahí. | sí | sí |  |  |  |  |  |
| `inventory.transfer_cancel` | comando | Cancela un traspaso que todavía no se envía. | sí | sí |  |  |  |  |  |
| `inventory.transfer_close` | comando | Cierra un traspaso. Lo que siga en tránsito se explica: perdido en tránsito (se registra como merma) o regresado al origen. Un faltante grande pide aprobación. Los sobrantes y daños quedan en el resumen. | sí | sí |  |  |  |  |  |
| `inventory.transfer_create` | comando | Crea una orden de traspaso entre dos almacenes de la organización. | sí | sí |  |  |  |  |  |
| `inventory.transfer_receipt_start` | comando | Empieza a recibir un traspaso en el almacén destino (pantalla RF: escanea el número del traspaso). | sí | sí | sí |  |  |  |  |
| `inventory.transfer_receive` | comando | Recibe en destino contra el traspaso: lo que llega sale de tránsito y entra a la ubicación indicada, en buen estado o dañado. Si llega más de lo enviado, el excedente entra como sobrante (hallazgo) y se explica al cerrar. | sí | sí | sí |  |  |  |  |
| `inventory.transfer_ship` | comando | Envía líneas de un traspaso: el inventario sale de su ubicación en origen y queda en tránsito con el número del traspaso. | sí | sí |  |  |  |  |  |
| `lot.hold` | comando | Retiene un lote (por ejemplo un retiro sanitario): deja de asignarse a pedidos. Es una retención de tipo lote. | sí | sí |  |  |  |  |  |
| `lot.release` | comando | Libera un lote retenido (todas sus retenciones activas). Lo libera otra persona distinta a quien lo retuvo. | sí | sí |  |  |  |  |  |
| `lpn.build` | comando | Arma una tarima (o caja) con inventario suelto de una ubicación: crea el LPN o usa uno vacío, mete la cantidad y revisa el patrón TI×HI del artículo, la altura y el peso contra los límites. La cantidad va en la unidad escaneada (si escaneas la caja, son cajas). | sí | sí | sí |  |  |  |  |
| `lpn.close` | comando | Cierra (emplaya) un LPN: ya no se le mete ni se le saca nada, pero se mueve completo. En tarimas valida la altura (medida o calculada por camas) y el peso (de báscula o calculado) contra el tipo de tarima y los límites del almacén, el patrón TI×HI y la estiba; en cajas, el peso y el volumen. Según pallet.limit_check, bloquea o solo avisa. | sí | sí | sí |  |  |  |  |
| `lpn.create` | comando | Da de alta un LPN vacío (tarima, caja, tote, jaula o contenedor) en una ubicación, con la etiqueta escaneada o una nueva (SSCC si el almacén lo usa). Opcionalmente lo mete en otro LPN (una caja en su tarima). | sí | sí | sí |  |  |  |  |
| `lpn.dismantle` | comando | Desarma un LPN: lo que trae adentro (cajas o sub-LPN) queda suelto como LPN independiente, su inventario propio queda suelto en la misma ubicación y la etiqueta se anula. No se desarma con parte reservada a un pedido. | sí | sí | sí |  |  |  |  |
| `lpn.empty` | comando | Vacía un LPN: su inventario queda suelto (en la misma ubicación o en otra) y el contenedor queda vacío para reusarse (un tote o una jaula) o se anula su etiqueta. Si trae otros LPN adentro, desármalo primero. | sí | sí | sí |  |  |  |  |
| `lpn.epc_set` | comando | Graba el EPC (etiqueta RFID) de un LPN, para reconocer tarimas y cajas completas en una lectura RFID. EPC vacío = quitarlo. | sí | sí |  |  |  |  |  |
| `lpn.move` | comando | Mueve un LPN completo con todo lo que trae adentro: un escaneo mueve el árbol y queda un movimiento de inventario por cada saldo, para que el libro cuadre. No se mueve si tiene parte reservada a un pedido. Si va dentro de otro, se mueve el de afuera (o se indica sacarlo). | sí | sí | sí |  |  |  |  |
| `lpn.nest` | comando | Mete un LPN dentro de otro (una caja en su tarima, una tarima en un contenedor). Revisa círculos, tamaños, ubicación, estado y mezclas. | sí | sí | sí |  |  |  |  |
| `lpn.print` | comando | Imprime la etiqueta de un LPN (código de barras; GS1-128 con el SSCC si aplica) en una impresora registrada. | sí | sí | sí |  |  |  |  |
| `lpn.reopen` | comando | Reabre un LPN cerrado para corregir su contenido. Un LPN embarcado o anulado no se reabre. | sí | sí | sí |  |  |  |  |
| `lpn.unnest` | comando | Saca un LPN del que lo contiene (la caja se baja de la tarima). Queda suelto en la misma ubicación. El de afuera no puede estar cerrado. | sí | sí | sí |  |  |  |  |
| `movement.correct` | comando | Corrige un error de captura: revierte el movimiento original y, si se indica, registra el correcto. Se reporta como error humano, no como faltante. Fuera de la ventana de corrección o sobre el umbral pide aprobación. | sí | sí | sí |  |  |  |  |
| `replenish.confirm` | comando | Confirma una tarea de reabasto (o de movimiento) escaneando el destino. | sí | sí | sí |  |  |  |  |
| `replenish.generate` | comando | Revisa las ubicaciones de surtido bajo su mínimo y crea tareas de reabasto desde almacenaje. Las que están vacías salen como urgentes. Avisa las que no tienen de dónde reabastecer. | sí | sí |  |  |  |  |  |
| `replenish.rule_set` | comando | Define mínimo, máximo y (opcional) cantidad por caja de un artículo en una ubicación de surtido. | sí | sí |  |  |  |  |  |
| `replenish.short` | comando | Reporta que el origen del reabasto no tiene lo esperado: mueve lo que sí hay, cierra la tarea, pide conteo del origen y busca otro origen para lo que falta. | sí | sí | sí |  |  |  |  |
| `replenish.urgent` | comando | Reabasto urgente de una ubicación de surtido (por ejemplo quedó vacía al surtir): llena al máximo aunque no haya bajado del mínimo y la tarea sale con prioridad alta. | sí | sí |  |  |  |  |  |

### Tareas de piso

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `task.assign` | comando | Asigna una tarea a una persona. | sí | sí |  |  |  |  |  |
| `task.cancel` | comando | Cancela una tarea abierta (no mueve inventario). | sí | sí |  |  |  |  |  |
| `task.claim` | comando | Tomas una tarea: queda asignada a ti. (cubre: `task.claim`, `task.next`) | sí | sí | sí |  |  |  |  |
| `task.release` | comando | Sueltas una tarea para que la tome alguien más. | sí | sí | sí |  |  |  |  |

### Salidas: pedidos, olas, surtido, empaque y embarque

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `label.print` | comando | Imprime la etiqueta de una caja en una impresora registrada. | sí |  |  |  |  |  |  |
| `order.allocate` | comando | Reserva inventario para un pedido según la estrategia configurada. | sí | sí |  |  |  |  |  |
| `order.cancel` | comando | Cancela un pedido no embarcado: libera reservas y tareas; lo ya surtido regresa a su ubicación con tareas de reacomodo. | sí | sí |  |  |  |  | sí |
| `order.create` | comando | Rotación y vida útil mínima que exige un cliente: estrategia propia (FIFO, FEFO, LIFO, FMFO, LOT), días mínimos de vida y porcentaje mínimo de vida restante (por ejemplo 75 = el producto debe llegar con 3/4 de su vida). Vacío = usa el ajuste. (cubre: `customer.rotation_set`, `order.create`) | sí | sí |  |  |  |  | sí |
| `order.customer_policy_set` | comando | Define lo que acepta un cliente: porcentaje de sobre-surtido, decisión ante faltante y si acepta sustitutos. Vacío = se usa el ajuste general. | sí | sí |  |  |  |  |  |
| `order.release` | comando | Liberación continua sin ola: toma los pedidos abiertos por prioridad, asigna inventario y crea sus tareas de surtido de inmediato. | sí | sí |  |  |  |  |  |
| `order.resolve_shortage` | comando | Resuelve las líneas de un pedido que no alcanzaron inventario: intenta asignar otra vez y, a lo que siga faltando, aplica la decisión (embarcar parcial, backorder o cancelar la línea). | sí | sí |  |  |  |  |  |
| `order.substitute_set` | comando | Registra (o archiva) un sustituto permitido para un artículo, opcionalmente solo para un cliente. | sí | sí |  |  |  |  |  |
| `pack.add` | comando | Mete a la caja lo escaneado; valida que sea del pedido y que ya esté surtido. Con empaque pieza por pieza, cada escaneo es una pieza. | sí | sí | sí |  |  |  |  |
| `pack.close` | comando | Cierra la caja. Si se captura el peso, se compara contra el esperado (artículos + caja) con la tolerancia configurada. | sí | sí | sí |  |  |  |  |
| `pack.finish` | comando | Termina el empaque de un pedido verificando a ciegas: todo lo surtido debe estar escaneado en cajas cerradas. Si algo falta o sobra, dice qué. | sí | sí | sí |  |  |  |  |
| `pack.move` | comando | Reempaque: pasa piezas de una caja a otra del mismo pedido (ambas abiertas). | sí | sí | sí |  |  |  |  |
| `pack.nest` | comando | Pone una caja sobre una tarima abierta (o la deja suelta si no se indica tarima). Revisa qué se puede juntar en la tarima (pedido, cliente y parada), en qué cama va, que lo de abajo aguante la estiba y que lo pesado vaya abajo. | sí | sí | sí |  |  |  |  |
| `pack.open` | comando | Abre una caja o tarima para empacar un pedido. Una caja puede ir encima de una tarima del mismo pedido. | sí | sí | sí |  |  |  |  |
| `pack.remove` | comando | Saca piezas de una caja abierta (desempaque parcial). La línea anterior queda anulada en el historial. | sí | sí | sí |  |  |  |  |
| `pack.reopen` | comando | Reabre una caja o tarima cerrada (por ejemplo para corregir su contenido). Una caja embarcada no se reabre. | sí | sí | sí |  |  |  |  |
| `pack.suggest` | comando | Sugiere en qué cajas del catálogo empacar lo surtido de un pedido: por volumen, medidas y peso, sin mezclar temperaturas ni clases de riesgo incompatibles, con lo que va solo en su propia caja y el orden de acomodo (pesado abajo, frágil arriba). No cambia nada. | sí | sí | sí |  |  |  |  |
| `pack.unpack` | comando | Desempaca una caja completa (abierta o cerrada): su contenido vuelve a quedar surtido sin empacar y la caja se cancela. | sí | sí | sí |  |  |  |  |
| `pick.confirm` | comando | Confirma lo surtido escaneando ubicación y artículo; lo mueve a la zona de preparación. Acepta otro lote si cumple la estrategia y sobre-surtido dentro de la tolerancia. | sí | sí | sí |  |  |  |  |
| `pick.damaged` | comando | Artículo dañado en la ubicación: lo pasa a estado dañado (mismo lugar, para que calidad decida), libera esa parte y la reasigna de otro inventario. | sí | sí | sí |  |  |  |  |
| `pick.from_alternate` | comando | Surte de una ubicación distinta a la asignada (con motivo): pasa la reserva a esa ubicación y confirma el surtido. | sí | sí | sí |  |  |  |  |
| `pick.location_empty` | comando | El surtidor llega y la ubicación está vacía: crea conteo de la ubicación, reasigna desde otra ubicación esta tarea y las demás que apuntaban ahí, y si ya no hay aplica la decisión ante faltante. | sí | sí | sí |  |  |  |  |
| `pick.rotation_override` | comando | Asigna a una línea de pedido un lote fuera de la rotación (por ejemplo, el cliente acepta un lote más corto o hay que sacar un lote con daño de empaque). Pide motivo y el permiso pick.rotation_override; queda en bitácora. No salta retenciones ni la vida útil mínima. | sí | sí |  |  |  |  |  |
| `pick.short` | comando | Reporta faltante en surtido: toma lo que hay, libera lo demás, pide conteo de la ubicación, busca otra ubicación y, si ya no hay, aplica la decisión ante faltante. | sí | sí | sí |  |  |  |  |
| `pick.substitute` | comando | Surte un artículo sustituto registrado cuando falta el original, si el dueño y el cliente lo permiten. El original queda cubierto en la línea y el sustituto va en una línea nueva ligada. | sí | sí | sí |  |  |  |  |
| `pick.undo` | comando | Deshace un surtido (por error del surtidor): regresa la cantidad de preparación a su ubicación con un movimiento de reversa auditado y la tarea vuelve a quedar pendiente. | sí | sí | sí |  |  |  |  |
| `printer.register` | comando | Registra una impresora de etiquetas en red (ZPL, puerto 9100). | sí |  |  |  |  |  |  |
| `shipment.ship` | comando | Embarca pedidos surtidos: saca el inventario del almacén y avisa por evento (por ejemplo EDI 945). | sí | sí |  |  |  |  |  |
| `wave.cancel` | comando | Cancela o desarma una ola: libera reservas, cancela sus tareas pendientes, regresa lo ya surtido con tareas de reacomodo y deja los pedidos libres para otra ola. | sí | sí |  |  |  |  |  |
| `wave.plan` | comando | Agrupa pedidos abiertos en una ola según criterios o una plantilla de ola. Para ver antes qué saldría, usa wave.preview. | sí | sí |  |  |  |  |  |
| `wave.preview` | comando | Vista previa de una ola antes de liberarla: pedidos, líneas, unidades, faltantes previstos y tareas por zona. Simula la planeación y la liberación y deshace todo; no cambia nada. | sí | sí |  |  |  |  |  |
| `wave.release` | comando | Libera una ola: asigna inventario y crea las tareas de surtido en orden de recorrido. Si la ola pide reabasto previo, primero crea las tareas de reabasto y espera a que se terminen. | sí | sí |  |  |  |  |  |
| `wave.template_set` | comando | Crea o actualiza una plantilla de ola: criterios guardados (dueño, cliente, transportista, prioridad, días, hora de corte), método y ubicación de preparación. | sí | sí |  |  |  |  |  |

### Carga de camión

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `load.assign` | comando | Asigna pedidos a una parada de la carga, por número de pedido o escaneando uno de sus contenedores. Un pedido viaja completo en una sola carga. Revisa la capacidad de la unidad. | sí | sí |  |  |  |  |  |
| `load.cancel` | comando | Cancela una carga que no ha salido. Sus pedidos y contenedores quedan libres para otra carga (siguen en preparación). Si ya había algo arriba, pide aprobación. | sí | sí |  |  |  |  |  |
| `load.change_dock` | comando | Cambia el andén de la carga (por ejemplo, el camión se movió de puerta). Lo ya cargado sigue arriba. | sí | sí |  |  |  |  |  |
| `load.change_vehicle` | comando | Cambia la unidad (tipo, capacidad, remolque o placas). Si ya había contenedores arriba, quedan para volver a escanearse en la unidad nueva. | sí | sí |  |  |  |  |  |
| `load.close` | comando | Cierra la carga con su número de sello. Si faltan contenedores no deja cerrar, salvo cierre parcial con motivo y aprobación de otra persona. | sí | sí |  |  |  |  |  |
| `load.create` | comando | Planea una carga: transportista, unidad con su capacidad, remolque o placas, andén, ventana de salida y paradas. | sí | sí |  |  |  |  |  |
| `load.reopen` | comando | Reabre una carga cerrada que todavía no sale. El sello se da por roto (queda en la historia). Requiere motivo y aprobación. | sí | sí |  |  |  |  |  |
| `load.scan` | comando | Sube un contenedor (caja o tarima) al camión escaneándolo. Rechaza contenedores de otra carga, no listos o repetidos, y revisa la secuencia de paradas. | sí | sí | sí |  |  |  |  |
| `load.ship` | comando | Embarca una carga cerrada: llama al embarque de pedidos por cada parada y dueño, y avisa con el detalle por parada (EDI 856). | sí | sí |  |  |  |  |  |
| `load.start` | comando | Empieza a cargar un camión en la pistola: escanea la carga y el andén donde está. | sí | sí | sí |  |  |  |  |
| `load.stop_add` | comando | Agrega una parada (entrega) a la carga. La secuencia es el orden de entrega: 1 se entrega primero. | sí | sí |  |  |  |  |  |
| `load.stop_resequence` | comando | Cambia el orden de entrega de las paradas. Solo antes de subir contenedores, porque cambia qué va hasta adentro. | sí | sí |  |  |  |  |  |
| `load.unassign` | comando | Quita un pedido de la carga (con motivo). Si ya tiene contenedores arriba del camión, primero hay que bajarlos. | sí | sí |  |  |  |  |  |
| `load.unload_container` | comando | Baja un contenedor que ya se había subido (descarga parcial). Queda registrado quién, cuándo y por qué. | sí | sí | sí |  |  |  |  |
| `load.update` | comando | Cambia transportista, chofer, ventana de salida o notas de una carga que no ha salido. | sí | sí |  |  |  |  |  |

### Patio y andenes

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `dock.schedule` | comando | Agenda una cita de andén. Rechaza choques de horario en el mismo andén. | sí | sí |  |  |  |  |  |
| `dock.update` | comando | Marca una cita como llegó, terminada, cancelada o no se presentó. | sí | sí |  |  |  |  |  |
| `yard.area_create` | comando | Crea un área del patio: entrada, salida, estacionamiento, vacíos o lavado. | sí | sí |  |  |  |  |  |
| `yard.check_in` | comando | Entrada por caseta: registra el equipo, operador, placas y sello; lo enlaza con su cita (que queda activa) y le asigna cajón. Si algo no cuadra (sin cita, fuera de horario, sello distinto) queda en espera o retenido según los ajustes. | sí | sí |  | sí |  |  |  |
| `yard.check_out` | comando | Salida por caseta. Un equipo cargado solo sale con su carga cerrada y el sello registrado (el leído debe coincidir); un vacío sale sin sello. No sale si está retenido o si su cita sigue activa. | sí | sí |  | sí |  |  |  |
| `yard.correct_location` | comando | Corrige dónde está un equipo cuando el sistema lo tiene en otro lado (error de captura o movimiento no registrado). Queda en bitácora con motivo. | sí | sí |  | sí |  |  |  |
| `yard.door_block` | comando | Bloquea una puerta (rampa dañada, limpieza, mantenimiento). Cancela los movimientos que iban hacia ella. | sí | sí |  |  |  |  |  |
| `yard.door_set` | comando | Da de alta o cambia una puerta de andén: dirección (entrada, salida o ambas) y si es refrigerada. La puerta es una ubicación de andén existente. | sí | sí |  |  |  |  |  |
| `yard.door_unblock` | comando | Libera una puerta bloqueada. | sí | sí |  |  |  |  |  |
| `yard.hold` | comando | Retiene un equipo (inspección, documentos, sello dudoso): no va a puerta ni sale hasta que lo liberen. | sí | sí |  |  |  |  |  |
| `yard.load_update` | comando | Enlace con la carga del camión: el módulo de cargas avisa el número de carga y si está abierta (loading) o cerrada (closed). Al cerrarse, el equipo queda cargado. | sí | sí |  |  |  |  |  |
| `yard.mark_no_shows` | comando | Marca como "no se presentó" las citas pendientes cuya hora más la tolerancia ya pasó (para correr al final de cada turno o por un trabajo programado). | sí | sí |  |  |  |  |  |
| `yard.move_cancel` | comando | Cancela un movimiento pendiente y libera el destino reservado. | sí | sí |  |  |  |  |  |
| `yard.move_claim` | comando | El patiero toma un movimiento: queda asignado a él y empieza a contar su tiempo. | sí | sí |  | sí |  |  |  |
| `yard.move_confirm` | comando | El patiero confirma un movimiento escaneando el equipo, dónde lo recogió y dónde lo dejó. Rechaza puertas ocupadas o bloqueadas; si el destino no es el de la tarea pide motivo. (cubre: `yard.move_confirm`, `view.yard_my_moves`) | sí | sí |  | sí |  |  |  |
| `yard.move_release` | comando | El patiero suelta un movimiento para que lo tome alguien más. | sí | sí |  |  |  |  |  |
| `yard.move_request` | comando | Crea una tarea para el patiero: mover un equipo a una puerta o a un cajón. Con toDoorCode="auto" sugiere la puerta libre adecuada (dirección, refrigerada, la de su cita). | sí | sí |  |  |  |  |  |
| `yard.release` | comando | Libera un equipo en espera o retenido (por ejemplo, después de revisar el sello) para que pueda ir a una puerta. | sí | sí |  |  |  |  |  |
| `yard.seal_record` | comando | Registra el sello: verify = compara el que se lee con el registrado (si no coincide, retiene); apply = sello nuevo al terminar de cargar; remove = se cortó para descargar; broken = llegó roto (retiene). | sí | sí |  | sí |  |  |  |
| `yard.set_load_state` | comando | Cambia si el equipo está cargado o vacío (por ejemplo, al terminar de descargar). | sí | sí |  |  |  |  |  |
| `yard.slot_archive` | comando | Archiva un cajón del patio. No se puede si tiene equipo o un movimiento hacia él. | sí | sí |  |  |  |  |  |
| `yard.slot_create` | comando | Crea cajones en un área del patio (uno o varios códigos). Un cajón no puede llamarse igual que una ubicación del almacén. | sí | sí |  |  |  |  |  |

### Devoluciones, VAS y kits

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `disposal.create` | comando | Destruye inventario dañado, en cuarentena o retenido. Siempre pide aprobación de otra persona y deja evidencia (método, testigo y folio). | sí | sí |  |  |  |  |  |
| `kit.bom_set` | comando | Define la lista de materiales de un kit. Si ya tenía una, se archiva y esta queda como versión nueva. | sí | sí |  |  |  |  |  |
| `kit.build` | comando | Arma kits: consume de la estación los componentes de la lista de materiales y produce el kit. Cada consumo y cada producción es un movimiento inmutable. | sí | sí | sí |  |  |  |  |
| `kit.order_cancel` | comando | Cancela una orden de armado aunque esté a medias: lo armado se queda, y los componentes que quedaron en la estación vuelven a disponible. | sí | sí |  |  |  |  |  |
| `kit.order_create` | comando | Crea una orden de armado (kit) o desarmado (dekit) en una estación. Al armar, revisa que alcancen los componentes y lista los faltantes. | sí | sí |  |  |  |  |  |
| `kit.stage` | comando | Lleva un componente a la estación de armado. Queda retenido (no se asigna a pedidos). No acepta lotes retenidos por calidad. | sí | sí | sí |  |  |  |  |
| `kit.unbuild` | comando | Desarma kits: consume el kit de su ubicación y produce sus componentes disponibles en la estación. | sí | sí | sí |  |  |  |  |
| `kit.unstage` | comando | Regresa un componente de la estación a una ubicación, disponible otra vez (corrige un componente equivocado o sobrante). | sí | sí | sí |  |  |  |  |
| `return.receive` | comando | Recibe una devolución de cliente y decide su destino: reacomodar, cuarentena o dañado. | sí | sí | sí |  |  |  |  |
| `rma.cancel` | comando | Cancela una RMA de la que todavía no se ha recibido nada. | sí | sí |  |  |  |  |  |
| `rma.close` | comando | Cierra una RMA aunque falte mercancía por llegar. No se puede cerrar con piezas sin inspeccionar. Emite el resultado para reembolso. | sí | sí |  |  |  |  |  |
| `rma.create` | comando | Autoriza una devolución de cliente (RMA) contra su pedido original: artículos, cantidades y motivo. Fuera del plazo de devolución pide aprobación. | sí | sí |  |  |  |  |  |
| `rma.extend` | comando | Extiende la vigencia de una RMA vencida o por vencer (queda en auditoría quién y por qué). | sí | sí |  |  |  |  |  |
| `rma.inspect` | comando | Decide el destino de piezas devueltas: reacomodar a disponible, reacondicionar (crea trabajo de VAS), devolver al proveedor, destruir (con evidencia y aprobación de otra persona) o dejar en cuarentena. | sí | sí | sí |  |  |  |  |
| `rma.receive_close` | comando | Termina la recepción de una devolución (la RMA sigue abierta si falta mercancía o inspección). | sí | sí | sí |  |  |  |  |
| `rma.receive_line` | comando | Recibe una pieza o cantidad devuelta contra la RMA. Valida artículo, cantidad, serie y caducidad; queda en cuarentena hasta inspeccionarla. | sí | sí | sí |  |  |  |  |
| `rma.receive_open` | comando | Abre la recepción de una devolución en la mesa o andén de devoluciones, escaneando la RMA. Sin RMA, solo si el almacén lo permite. | sí | sí | sí |  |  |  |  |
| `rtv.cancel` | comando | Cancela una devolución a proveedor; si ya se surtió algo, lo regresa a la ubicación indicada con su mismo estado. | sí | sí |  |  |  |  |  |
| `rtv.create` | comando | Crea una orden de devolución a proveedor con lo que se le regresa (por defecto se toma de cuarentena, dañado o retenido). | sí | sí |  |  |  |  |  |
| `rtv.pick` | comando | Surte lo que se devuelve al proveedor desde su ubicación (cuarentena, dañado o retenido) a la mesa de embarque. Conserva su estado: nunca se mezcla con disponible. | sí | sí | sí |  |  |  |  |
| `rtv.ship` | comando | Embarca la devolución al proveedor: saca del almacén lo surtido y emite "rtv.shipped" para que compras reclame la nota de crédito. | sí | sí |  |  |  |  |  |
| `rtv.unpick` | comando | Corrige un surtido de RTV equivocado: regresa lo que está en la mesa de embarque a una ubicación, con el mismo estado. | sí | sí |  |  |  |  |  |
| `vas.apply_defaults` | comando | Agrega a un pedido los servicios de valor agregado que su cliente pide siempre (ajuste vas.order_defaults). | sí | sí |  |  |  |  |  |
| `vas.instruction_add` | comando | Agrega un servicio de valor agregado a un pedido o a una de sus líneas (etiquetar, re-etiquetar, envolver para regalo, ensamble ligero). Bloquea el empaque hasta terminarlo. | sí | sí |  |  |  |  |  |
| `vas.task_cancel` | comando | Cancela una tarea de VAS (por ejemplo, el cliente ya no la quiere). Un reacondicionado no se cancela: se termina con su resultado. | sí | sí |  |  |  |  |  |
| `vas.task_complete` | comando | Registra lo terminado de una tarea de VAS. En un pedido solo se puede hacer VAS de lo ya surtido. Al reacondicionar, indica si queda apta (restock) o no (scrap). | sí | sí | sí |  |  |  |  |
| `vas.task_start` | comando | Tomas una tarea de VAS: queda asignada a ti y en proceso. | sí | sí | sí |  |  |  |  |

### Labor (tiempos y productividad)

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `labor.indirect_log` | comando | El supervisor registra tiempo indirecto de una persona con inicio y fin (por ejemplo, una junta de turno que nadie marcó). No puede encimarse con otro registro de la misma persona. | sí | sí |  |  |  |  |  |
| `labor.indirect_start` | comando | Empiezas tiempo indirecto (junta, limpieza, espera...) con su motivo. Queda abierto hasta que lo terminas. | sí | sí | sí | sí |  |  |  |
| `labor.indirect_stop` | comando | Terminas tu tiempo indirecto abierto. | sí | sí | sí | sí |  |  |  |
| `labor.indirect_void` | comando | Anula un registro de tiempo indirecto capturado por error (no se borra: queda anulado con motivo). | sí | sí |  |  |  |  |  |
| `labor.standard_archive` | comando | Quita el estándar vigente de un tipo de tarea (sus tareas quedan como "sin estándar"). | sí | sí |  |  |  |  |  |
| `labor.standard_set` | comando | Fija el estándar de un tipo de tarea en un almacén: segundos fijos por tarea, por unidad y por ubicación visitada. El anterior se conserva para la historia. | sí | sí |  |  |  |  |  |

### Catálogos: almacenes, ubicaciones, artículos, dueños y socios

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `hazard.incompatibility_set` | comando | Quita una incompatibilidad entre dos clases de riesgo. (cubre: `hazard.incompatibility_clear`, `hazard.incompatibility_set`) | sí |  |  |  |  |  |  |
| `item.archive` | comando | Archiva artículos sin inventario. Muchos a la vez requieren aprobación. | sí |  |  |  |  |  |  |
| `item.barcode_add` | comando | Agrega un código de barras a un artículo, ligado a una unidad (pieza, caja, tarima). | sí |  |  |  |  |  |  |
| `item.create` | comando | Crea un artículo con sus controles (lote, serie, caducidad), unidades y códigos de barras. | sí |  |  |  |  |  | sí |
| `item.family_assign` | comando | Asigna una familia (departamento, familia o subfamilia) a uno o varios artículos. Sus reglas y grupos se heredan. | sí |  |  |  |  |  |  |
| `item.handling_set` | comando | Manejo físico de un artículo: frágil (va arriba, nunca abajo de algo pesado) y "envía en su propia caja" (no se mezcla con nada). La estiba, la orientación y el TI×HI van en las unidades de empaque (item.uom_set). | sí |  |  |  |  |  |  |
| `item.uom_set` | comando | Crea o cambia una unidad de empaque del artículo (inner, caja, tarima) con su factor, medidas, peso y código de barras. En la caja: cuántas cajas aguanta encima (0 = no estibar) y "este lado arriba". En la tarima: cajas por cama (TI) y camas (HI). | sí |  |  |  |  |  |  |
| `item.update` | comando | Cambia descripción, clase, peso, medidas, temperatura, clase de riesgo, controlado, peso variable o atributos de un artículo. | sí |  |  |  |  |  |  |
| `item_class.create` | comando | Crea una clase de artículo; puede colgar de otra clase (jerarquía). | sí |  |  |  |  |  |  |
| `location.archive` | comando | Archiva ubicaciones vacías. Muchas a la vez requieren aprobación. (cubre: `location.archive`, `rack.archive`) | sí |  |  |  |  |  |  |
| `location.create` | comando | Crea una ubicación con su jerarquía (pasillo, rack, nivel, posición), tipo físico, medidas, capacidades y restricciones. | sí |  |  |  |  |  |  |
| `location.generate` | comando | Genera ubicaciones en serie por rangos (pasillos x racks x niveles x posiciones) con máscara de nombre configurable, secuencia de recorrido en serpentina opcional y los mismos atributos para todas. Las que ya existen se omiten. (cubre: `location.generate`, `rack.create`, `view.location_generate_preview`) | sí |  |  |  |  |  |  |
| `location.slot_set` | comando | Quita el slot fijo de un artículo en una ubicación (y su regla de reabasto, si la tiene). (cubre: `location.slot_clear`, `location.slot_set`) | sí |  |  |  |  |  |  |
| `location.update` | comando | Crea o cambia un pasillo: ancho libre, largo y el equipo más grande que circula. Avisa si el ancho es menor al de referencia del equipo. (cubre: `aisle.set`, `location.merge_compartments`, `location.subdivide`, `location.update`) | sí |  |  |  |  |  |  |
| `location.update_many` | comando | Cambia los mismos atributos a varias ubicaciones: por lista de códigos, por zona o por pasillo. | sí |  |  |  |  |  |  |
| `location_type.create` | comando | Crea un tipo de ubicación (por ejemplo rack selectivo, piso, refrigerado). | sí |  |  |  |  |  |  |
| `owner.archive` | comando | Archiva un dueño sin inventario. Siempre requiere aprobación. | sí |  |  |  |  |  |  |
| `owner.create` | comando | Crea un dueño de inventario (cliente en un 3PL o la propia empresa). | sí |  |  |  |  |  |  |
| `partner.create` | comando | Crea un proveedor, cliente o transportista. | sí |  |  |  |  |  |  |
| `warehouse.archive` | comando | Archiva un almacén vacío. Siempre requiere aprobación de otra persona. | sí |  |  |  |  |  |  |
| `warehouse.create` | comando | Crea un almacén. | sí |  |  |  |  |  |  |
| `warehouse.update` | comando | Registra las medidas de la nave: largo, ancho, altura libre, superficie útil y resistencia del piso. (cubre: `warehouse.dimensions_set`, `warehouse.update`) | sí |  |  |  |  |  |  |
| `zone.create` | comando | Crea una zona dentro de un almacén. | sí |  |  |  |  |  |  |

### Administración y seguridad

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `apikey.create` | comando | Crea una llave de API con permisos mínimos. La llave se muestra una sola vez. | sí |  |  |  |  |  |  |
| `apikey.revoke` | comando | Revoca una llave de API de inmediato. | sí |  |  |  |  |  |  |
| `apikey.rotate` | comando | Rota una llave de API: crea una nueva con los mismos permisos y deja la anterior viva solo unas horas para cambiarla sin cortar el servicio. | sí |  |  |  |  |  |  |
| `approval.decide` | comando | Aprueba o rechaza una solicitud de otra persona. Al aprobar, el comando se ejecuta en ese momento. | sí | sí |  |  |  |  |  |
| `audit.verify` | especial | Lo revisa el código en `http/app.ts`. | sí |  |  |  | sí |  |  |
| `custom_field.archive` | comando | Archiva un campo personalizado: deja de pedirse y de mostrarse. Sus valores se conservan y vuelve si se define otra vez. | sí |  |  |  |  |  |  |
| `custom_field.define` | comando | Crea o cambia un campo personalizado de una entidad (artículo, ubicación, pedido...): tipo, si es obligatorio y valores permitidos. | sí |  |  |  |  |  |  |
| `custom_field.set_values` | comando | Captura o corrige campos personalizados de un registro existente (por ejemplo un LPN o una línea de pedido). Un valor vacío lo quita, salvo si es obligatorio. | sí | sí |  |  |  |  |  |
| `me.device_input` | consulta | Lo que tus equipos (escáner de anillo, báscula, lector RFID) le mandaron a tu pistola en los últimos minutos, después del último id que ya viste. | sí | sí | sí | sí | sí | sí |  |
| `me.labor` | consulta | Tu propio rendimiento por turno (cada quien ve solo lo suyo). | sí | sí | sí | sí | sí | sí |  |
| `me.mfa_begin` | comando | Genera un secreto TOTP para activar el segundo factor con una app autenticadora. Si ya estaba activo, pide el código actual. | sí | sí | sí | sí | sí | sí |  |
| `me.mfa_confirm` | comando | Confirma el segundo factor con el código de la app. | sí | sí | sí | sí | sí | sí |  |
| `me.set_accessibility` | comando | Guarda tus preferencias de accesibilidad (contraste, letra, sonido, vibración, voz y aviso de sesión). Solo cambia cómo se ve y se oye tu pantalla. | sí | sí | sí | sí | sí | sí |  |
| `me.set_ai_provider` | comando | Elige tu proveedor y modelo de IA para el asistente (solo si tu organización lo permite). Vacío = el de la organización. | sí | sí | sí | sí | sí | sí |  |
| `me.set_language` | comando | Guarda tu idioma en tu cuenta: te sigue a cualquier equipo, web o pistola. null = usar el de la plataforma. No se puede si administración te lo fijó. | sí | sí | sí | sí | sí | sí |  |
| `me.view` | consulta | Tu usuario, permisos y alcance. (cubre: `view.me`, `view.view_prefs`, `view.rf_speed`, `view.theme`, `view.rf_flows`, `view.command_texts`, `view.my_accessibility`, `view.my_command_failures`) | sí | sí | sí | sí | sí | sí |  |
| `me.view_pref` | comando | Archiva una vista guardada (deja de aparecer; no se borra). Las de un rol solo las archiva administración. (cubre: `view_pref.archive`, `view_pref.save`) | sí | sí | sí | sí | sí | sí |  |
| `role.upsert` | comando | Archiva un rol que ya nadie usa. No se puede si todavía tiene usuarios. (cubre: `role.archive`, `role.copy`, `role.upsert`) | sí |  |  |  |  |  |  |
| `security_alert.resolve` | comando | Marca una alerta de seguridad como revisada. | sí |  |  |  |  |  |  |
| `setting.clear` | comando | Quita un ajuste de un nivel para que vuelva a heredar del nivel superior. | sí |  |  |  |  |  |  |
| `setting.set` | comando | Regresa un ajuste al valor que tenía antes de un cambio del historial. El regreso también queda auditado. (cubre: `setting.revert`, `setting.set`) | sí |  |  |  |  |  |  |
| `user.archive` | comando | Desactiva un usuario y cierra sus sesiones. Requiere aprobación. | sí |  |  |  |  |  |  |
| `user.create` | comando | Crea un usuario con sus roles y su alcance (almacenes y dueños). | sí |  |  |  |  |  |  |
| `user.reset_password` | comando | Asigna una contraseña temporal; el usuario debe cambiarla al entrar. | sí |  |  |  |  |  |  |
| `user.set_language` | comando | Fija el idioma de una persona (null = que siga el de la plataforma). Con bloquear = true, ella ya no lo puede cambiar. | sí |  |  |  |  |  |  |
| `user.set_roles` | comando | Reemplaza los roles de un usuario. | sí |  |  |  |  |  |  |
| `user.set_scope` | comando | Define a qué almacenes y dueños tiene acceso un usuario. | sí |  |  |  |  |  |  |
| `user.unfreeze` | comando | Libera un usuario congelado por seguridad, después de revisar la alerta. | sí |  |  |  |  |  |  |

### Integraciones y migración

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `import.apply` | comando | Aplica un lote ya validado. La carga de inventario la aprueba otra persona. | sí | sí |  |  |  |  |  |
| `import.create` | comando | Guarda un mapeo de columnas (columna de la plantilla → columna del archivo) para reusarlo. Cada cambio es una versión nueva. (cubre: `import.column_map_save`, `import.create`, `view.import_plan`, `view.import_column_maps`, `view.import_reconciliation`, `view.import_batches`, `view.import_rows`) | sí | sí |  |  |  |  |  |
| `import.revert` | comando | Revierte un lote aplicado sin borrar nada: regresa inventario, archiva artículos o ubicaciones y cancela pedidos. | sí | sí |  |  |  |  |  |
| `integration.reprocess` | comando | Vuelve a procesar un mensaje fallido con el mapeo vigente (por ejemplo después de corregir el mapeo o dar de alta el artículo). | sí | sí |  |  |  |  |  |
| `mapping.install_x12_defaults` | comando | Instala mapeos listos para EDI 940 (pedido de salida) y 943 (aviso de llegada). | sí |  |  |  |  |  |  |
| `mapping.publish` | comando | Publica una versión nueva del mapeo de un tipo de mensaje a un comando. Las versiones anteriores se conservan. (cubre: `mapping.publish`, `mapping.test`) | sí |  |  |  |  |  |  |
| `webhook.deactivate` | comando | Deja de mandar los avisos de una suscripción. | sí |  |  |  |  |  |  |
| `webhook.subscribe` | comando | Avisa a un sistema externo cuando pasa algo (por ejemplo order.shipped). Los avisos van firmados. | sí |  |  |  |  |  |  |

### Reportes, cobro 3PL e IA

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `ai.propose` | comando | Convierte una propuesta del asistente en una solicitud de aprobación para otra persona (producción con ai.prod_confirmation = "aprobacion"). | sí | sí |  |  |  |  |  |
| `billing.rate_set` | comando | Fija una tarifa para un cliente 3PL desde una fecha. Las tarifas anteriores no cambian lo ya cobrado. | sí |  |  |  |  |  |  |
| `billing.run` | comando | Calcula los cargos de un periodo para un cliente. Se puede correr varias veces: lo ya cobrado no se repite. (cubre: `billing.run`, `view.billing`) | sí | sí |  |  |  |  |  |
| `report.anomalies` | consulta | Señala ajustes fuera de lo normal por persona y ubicación (más de 3 desviaciones del promedio). | sí | sí |  |  | sí |  |  |
| `report.archive` | comando | Archiva un reporte guardado (deja de aparecer; no se borra). | sí | sí |  |  | sí |  |  |
| `report.forecast` | consulta | Pronóstico de demanda diaria por artículo (suavizamiento exponencial) y punto de reorden sugerido. | sí | sí |  |  | sí |  |  |
| `report.kpis` | consulta | Indicadores del almacén: cumplimiento, a tiempo, exactitud de inventario, tiempo de andén a ubicación y mermas. | sí | sí |  |  | sí |  |  |
| `report.labor` | consulta | Rendimiento por persona y turno: tiempo estándar ganado contra tiempo real trabajado (%), tiempo indirecto por motivo y tiempo sin registrar. | sí | sí |  |  | sí |  |  |
| `report.productivity` | consulta | Productividad por persona: tareas, unidades y minutos promedio por tarea. | sí | sí |  |  | sí |  |  |
| `report.run` | consulta | Fuentes de los reportes armables con sus columnas (incluidos los campos personalizados), operadores de filtro y totales. (cubre: `view.report_sources`, `report.run`, `view.reports`) | sí | sí |  |  | sí |  |  |
| `report.save` | comando | Guarda (o actualiza) un reporte armable con nombre y lo comparte con roles. Antes de guardar se valida contra la lista permitida. | sí | sí |  |  | sí |  |  |
| `report.slotting` | consulta | Sugiere qué artículos acercar: lo que más se surte debe quedar en las ubicaciones más cercanas. | sí | sí |  |  | sí |  |  |

### Consultas (solo lectura)

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `view.abc` | consulta | Clasificación ABC de artículos por unidades surtidas. | sí | sí |  |  | sí |  |  |
| `view.adjust_reasons` | consulta | Catálogo de motivos de ajuste (los del almacén sustituyen a los de la organización). | sí | sí |  |  | sí |  |  |
| `view.adjustments` | consulta | Ajustes y diferencias de conteo con motivo, categoría y valor. Los ajustes revertidos por error se marcan y no cuentan en el neto. | sí | sí |  |  | sí |  |  |
| `view.ai_chat_log` | consulta | Bitácora del asistente: preguntas, herramientas usadas, propuestas, confirmaciones, resultados y bloqueos (lo que el servidor frenó). Sin el permiso de auditoría solo ves lo tuyo. | sí | sí |  |  | sí |  |  |
| `view.api_keys` | consulta | Llaves de API (sin el secreto). | sí | sí |  |  | sí |  |  |
| `view.approvals` | consulta | Solicitudes de aprobación dentro de tu alcance (almacenes y dueños), más las que tú pediste. | sí | sí |  |  | sí |  |  |
| `view.asn` | consulta | Detalle de un documento esperado. | sí | sí |  |  | sí |  |  |
| `view.asns` | consulta | Documentos esperados (ASN, órdenes de compra, traspasos) con avance de recepción. | sí | sí | sí |  | sí |  | sí |
| `view.audit` | consulta | Bitácora de auditoría. | sí | sí |  |  | sí | sí |  |
| `view.carton_types` | consulta | Catálogo de tipos de contenedor: cajas, totes, jaulas, tarimas y contenedores, con medidas, pesos y de dónde salen. | sí | sí |  |  | sí |  |  |
| `view.consolidation` | consulta | Sugiere consolidar: el mismo artículo, lote y dueño repartido en varias ubicaciones de almacenaje con poco inventario. Propone pasar la de menos a la de más, si cabe. | sí | sí |  |  | sí |  |  |
| `view.count_accuracy` | consulta | Exactitud de inventario (IRA): renglones contados exactos sobre renglones contados, exactitud en unidades y en valor, por almacén, zona o persona que contó. | sí | sí |  |  | sí |  |  |
| `view.count_calendar` | consulta | Calendario del programa de conteo: clase ABC de cada artículo, último conteo, próxima fecha y si ya toca. | sí | sí |  |  | sí |  |  |
| `view.count_plans` | consulta | Planes de conteo con su avance, diferencias y si congelan ubicaciones. | sí | sí |  |  | sí |  |  |
| `view.count_results` | consulta | Resultados de un plan de conteo. | sí | sí |  |  | sí |  |  |
| `view.count_review` | consulta | Diferencias de conteo por aprobar en el almacén, con su valor. | sí | sí |  |  | sí |  |  |
| `view.custom_fields` | consulta | Campos personalizados definidos, por entidad, con cuántos registros tienen valor. (cubre: `view.custom_fields`, `view.custom_values`, `view.custom_field_check`) | sí | sí |  |  | sí |  |  |
| `view.disposals` | consulta | Destrucciones de inventario con su evidencia y aprobación. | sí | sí |  |  | sí |  |  |
| `view.dock_schedule` | consulta | Agenda de andenes de un día. | sí | sí |  | sí | sí |  |  |
| `view.endpoints` | consulta | Sistemas externos registrados. | sí | sí |  |  | sí |  |  |
| `view.flows` | consulta | Flujos de la pistola para el Diseñador: de dónde sale cada uno (fábrica, organización o almacén), su versión publicada, si hay un borrador más nuevo y su definición editable. (cubre: `view.flows`, `view.flow_versions`, `view.flow_doc`, `view.flow_catalog`, `view.macros`, `view.macro_versions`) | sí | sí |  |  | sí |  |  |
| `view.holds` | consulta | Retenciones activas (o todas) con lo que retienen y quién las puso o liberó. | sí | sí |  |  | sí |  |  |
| `view.inbox` | consulta | Mensajes recibidos con su estado, para revisar y reprocesar. | sí | sí |  |  | sí |  |  |
| `view.inbox_message` | consulta | Detalle de un mensaje: cuerpo original, entrada traducida y resultado. | sí | sí |  |  | sí |  |  |
| `view.inspections` | consulta | Inspecciones de calidad de entradas. | sí | sí |  |  | sí |  |  |
| `view.inventory` | consulta | Saldos de inventario con filtros. | sí | sí | sí |  | sí |  | sí |
| `view.item_classes` | consulta | Clases de artículo con su clase padre. | sí | sí |  |  | sí |  |  |
| `view.item_families` | consulta | Departamentos, familias y subfamilias con su padre y cuántos artículos tienen. | sí | sí |  |  | sí |  |  |
| `view.items` | consulta | Catálogo de artículos. (cubre: `view.items`, `view.hazard_incompatibilities`, `view.item_packaging`, `view.item_storage_profile`) | sí | sí | sí |  | sí |  |  |
| `view.kit_boms` | consulta | Listas de materiales vigentes de los kits. | sí | sí |  |  | sí |  |  |
| `view.label` | consulta | Etiqueta de una caja en ZPL (impresoras Zebra) o datos para imprimir en PDF desde el navegador. | sí | sí | sí |  | sí |  |  |
| `view.labor_indirect` | consulta | Registros de tiempo indirecto de un periodo, con motivo y minutos. | sí | sí |  |  | sí |  |  |
| `view.labor_standards` | consulta | Estándares de labor vigentes (o también los anteriores) de un almacén. | sí | sí |  |  | sí |  |  |
| `view.load` | consulta | Detalle de una carga: paradas, pedidos, contenedores (subidos o pendientes), peso y capacidad. | sí | sí | sí |  | sí |  |  |
| `view.load_documents` | consulta | Documentos de la carga para imprimir: manifiesto, carta porte / bill of lading y lista de carga para el montacarguista (HTML y texto). | sí | sí | sí |  | sí |  |  |
| `view.loads` | consulta | Cargas de un almacén con su avance de carga. | sí | sí | sí |  | sí |  |  |
| `view.location_safety` | consulta | Revisa, sin mover nada, si una cantidad de un artículo puede entrar a una ubicación con todas las reglas (capacidad, carga del rack y normas de seguridad). Dice qué unidad física entra (pieza, caja o tarima y sus medidas), la altura y el nivel de la ubicación, la regla que la rechaza (si hay), si admite excepción y los avisos de datos faltantes. | sí | sí |  |  | sí |  |  |
| `view.locations` | consulta | Ubicaciones de un almacén con su ocupación, atributos y bloqueos. (cubre: `view.locations`, `view.location_tree`, `view.location_detail`, `view.location_locks`, `view.warehouse_layout`, `view.warehouse_occupancy`) | sí | sí | sí |  | sí |  |  |
| `view.lookup` | consulta | Dice qué es un código escaneado: ubicación, artículo, lote o LPN. (cubre: `view.lookup`, `view.rf_scan`) | sí | sí | sí |  | sí |  |  |
| `view.lpn` | consulta | Árbol de un LPN: de qué LPN forma parte, qué trae adentro (cada nivel con su detalle por artículo, lote, caducidad, serie, dueño y cantidad), cuánto mide y pesa, y su historia (estructura y movimientos de inventario). | sí | sí | sí |  | sí |  |  |
| `view.lpn_label` | consulta | Etiqueta de un LPN en ZPL y su vista previa (SVG) para imprimir desde el navegador. | sí | sí | sí |  | sí |  |  |
| `view.lpns` | consulta | Lista de LPN de un almacén: por ubicación, estado, tipo o parte del código, con cuántas piezas y LPN trae cada uno. | sí | sí | sí |  | sí |  |  |
| `view.mapping_diff` | consulta | Diferencias entre dos versiones de un mapeo: qué campos se agregaron, quitaron o cambiaron. | sí | sí |  |  | sí |  |  |
| `view.mappings` | consulta | Mapeos publicados por endpoint y tipo de mensaje. | sí | sí |  |  | sí |  |  |
| `view.movements` | consulta | Libro de movimientos, con las correcciones ligadas a su original. | sí | sí |  |  | sí |  |  |
| `view.my_tasks` | consulta | Tareas que tienes asignadas o que puedes tomar, en orden de recorrido. | sí | sí | sí |  | sí |  |  |
| `view.order` | consulta | Detalle de un pedido con líneas, asignaciones y cajas. | sí | sí | sí |  | sí |  | sí |
| `view.orders` | consulta | Pedidos de salida con su avance. | sí | sí | sí |  | sí |  | sí |
| `view.owners` | consulta | Dueños de inventario. | sí | sí |  |  | sí |  |  |
| `view.packing_list` | consulta | Lista de empaque de un pedido (para imprimir): cajas, tarimas y su contenido con lotes y series. | sí | sí | sí |  | sí |  |  |
| `view.pallet_pattern` | consulta | Patrón de tarima de un artículo sobre un tipo de tarima: cajas por cama (TI), camas (HI), piezas por tarima completa, altura y peso, recortado por la altura y el peso máximos y por lo que aguanta la caja encima. | sí | sí | sí |  | sí |  |  |
| `view.pallet_plan` | consulta | Propuesta de armado de tarimas de salida para uno o varios pedidos (una parada): tarimas completas por artículo con su TI×HI y tarimas mixtas con lo pesado abajo y lo frágil arriba, contra los límites del tipo de tarima, del almacén y del cliente. | sí | sí |  |  | sí |  |  |
| `view.partners` | consulta | Proveedores, clientes y transportistas. | sí | sí |  |  | sí |  |  |
| `view.processes` | consulta | Procesos del sistema para el diseñador: de dónde sale cada uno (fábrica, organización o almacén), su versión publicada, si hay un borrador más nuevo, su definición editable, el catálogo de fábrica (qué es obligatorio, el orden mínimo y qué tiene efecto real) y la documentación con su diagrama. (cubre: `view.processes`, `view.process_versions`) | sí | sí |  |  | sí |  |  |
| `view.putaway_preview` | consulta | Vista previa del acomodo: a dónde iría cada cosa de una recepción (o de un documento antes de recibirlo) y por qué. | sí | sí |  |  | sí |  |  |
| `view.putaway_suggestion` | consulta | Sugiere ubicación para acomodar un artículo y explica por qué. | sí | sí |  |  | sí |  |  |
| `view.receipt` | consulta | Detalle de una recepción con sus líneas, inspecciones y tareas de acomodo. | sí | sí |  |  | sí |  |  |
| `view.receipt_discrepancies` | consulta | Discrepancias e investigaciones de recepción (faltantes, sobrantes, rechazos, desconocidos, dañados, llegadas). | sí | sí |  |  | sí |  |  |
| `view.receipts` | consulta | Recepciones del almacén. | sí | sí | sí |  | sí |  |  |
| `view.receiving_board` | consulta | Tablero del supervisor de recepción: recepciones abiertas, documentos pendientes, discrepancias, inspecciones y acomodo. | sí | sí |  |  | sí |  |  |
| `view.replenish_rules` | consulta | Reglas de reabasto con saldo actual, lo pendiente en tareas y si está bajo el mínimo. | sí | sí |  |  | sí |  |  |
| `view.return_pending` | consulta | Piezas devueltas que esperan inspección, con sus banderas (vencido, dañado, serie desconocida). | sí | sí | sí |  | sí |  |  |
| `view.rma` | consulta | Detalle de una RMA: líneas autorizadas, lo recibido, inspecciones y resultado. | sí | sí | sí |  | sí |  |  |
| `view.rmas` | consulta | Devoluciones de cliente (RMA) con su avance de recepción e inspección. | sí | sí | sí |  | sí |  |  |
| `view.roles` | consulta | Roles y permisos. (cubre: `view.roles`, `view.permission_catalog`, `view.role_users`) | sí | sí |  |  | sí |  |  |
| `view.rotation_overrides` | consulta | Bitácora de lotes surtidos o asignados fuera de la rotación configurada, con motivo y quién lo autorizó. | sí | sí |  |  | sí |  |  |
| `view.rtvs` | consulta | Órdenes de devolución a proveedor con su avance. | sí | sí | sí |  | sí |  |  |
| `view.rule` | consulta | Detalle de una regla propia: definición vigente, versiones y lo último que hizo. | sí | sí |  |  | sí |  |  |
| `view.rule_catalog` | consulta | Catálogo del lenguaje de reglas: puntos de enganche, campos con sus operadores, acciones y plantillas. Lo usa el editor guiado. | sí | sí |  |  | sí |  |  |
| `view.rule_events` | consulta | Bitácora de las reglas propias: avisos, bloqueos, lo que habría hecho una regla en prueba, fallas al evaluarse y datos capturados. | sí | sí |  |  | sí |  |  |
| `view.rules` | consulta | Reglas propias con su estado, versión, alcance y lo que han hecho en los últimos 7 días. Incluye las reglas escritas en código (solo lectura). | sí | sí |  |  | sí |  |  |
| `view.safety_exceptions` | consulta | Excepciones de seguridad de un almacén: quién las autorizó, por qué, cuántas veces se usaron y si siguen vigentes. | sí | sí |  |  | sí |  |  |
| `view.security_activity` | consulta | Actividad sensible de los últimos minutos contra sus umbrales de alerta (ajustes, archivados, permisos, exportaciones, entradas fallidas). | sí | sí |  |  | sí |  |  |
| `view.security_alerts` | consulta | Alertas de seguridad. | sí | sí |  |  | sí |  |  |
| `view.settings` | consulta | Historial de cambios de un ajuste en un nivel: quién, cuándo, valor anterior y nuevo. (cubre: `view.setting_history`, `view.settings`) | sí | sí |  |  | sí |  |  |
| `view.station_weight` | consulta | Último peso de una báscula (por ejemplo la de la mesa de empaque o de la recepción por peso), en kg, y si estaba estable. | sí | sí | sí |  | sí |  |  |
| `view.storage_groups` | consulta | Grupos de almacenamiento con su categoría, zonas preferidas y a cuántos artículos, clases y familias se asignan. (cubre: `view.storage_groups`, `view.storage_group_members`, `view.storage_group_matrix`, `view.storage_group_restrictions`, `view.storage_conflicts`) | sí | sí |  |  | sí |  |  |
| `view.substitutes` | consulta | Sustitutos permitidos por artículo (y cliente). | sí | sí |  |  | sí |  |  |
| `view.tasks` | consulta | Tareas de un almacén. | sí | sí | sí |  | sí |  |  |
| `view.transfer` | consulta | Detalle de un traspaso por línea. | sí | sí |  |  | sí |  |  |
| `view.transfers` | consulta | Traspasos donde el almacén es origen o destino, con unidades enviadas, recibidas y en tránsito. | sí | sí |  |  | sí |  |  |
| `view.users` | consulta | Usuarios, roles y estado de seguridad. | sí | sí |  |  | sí |  |  |
| `view.vas_tasks` | consulta | Tareas de servicios de valor agregado (VAS) con su pedido y avance. | sí | sí | sí |  | sí |  |  |
| `view.warehouses` | consulta | Almacenes a tu alcance. | sí | sí | sí |  | sí | sí | sí |
| `view.wave_detail` | consulta | Detalle de una ola: pedidos, faltantes, tareas por zona y excepciones de surtido. | sí | sí |  |  | sí |  |  |
| `view.wave_templates` | consulta | Plantillas de ola de un almacén. | sí | sí |  |  | sí |  |  |
| `view.waves` | consulta | Olas de surtido con avance. | sí | sí |  |  | sí |  |  |
| `view.webhooks` | consulta | Suscripciones de avisos y sus últimas entregas. | sí | sí |  |  | sí |  |  |
| `view.work_order` | consulta | Detalle de una orden de armado: componentes requeridos, en estación, consumidos y regresados. | sí | sí | sí |  | sí |  |  |
| `view.work_orders` | consulta | Órdenes de armado y desarmado de kits con su avance. | sí | sí | sí |  | sí |  |  |
| `view.yard` | consulta | Mapa del patio: áreas con sus cajones, puertas con su estado (libre, ocupada, reservada, bloqueada) y lo que está en caseta. | sí | sí |  | sí | sí |  |  |
| `view.yard_alerts` | consulta | Alertas del patio: estancia larga, detención corriendo, citas que no llegaron, retenidos y en espera, equipo equivocado en la puerta, equipo en una puerta distinta a la de su cita, cita terminada con el equipo aún en la puerta y puertas bloqueadas con equipo. | sí | sí |  | sí | sí |  |  |
| `view.yard_equipment` | consulta | Equipo en el patio (o también el que ya salió) con estancia, tiempo libre y minutos de detención. | sí | sí |  | sí | sí |  |  |
| `view.yard_history` | consulta | Bitácora del patio: llegada, movimientos, sellos, retenciones y salida de un equipo (o de todo el patio). | sí | sí |  | sí | sí |  |  |
| `view.yard_moves` | consulta | Movimientos del patio: pendientes (por prioridad) o terminados recientes. | sí | sí |  | sí | sí |  |  |
| `view.zones` | consulta | Zonas de un almacén. | sí | sí |  |  | sí |  |  |

### Otros (carton)

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `carton.type_set` | comando | Registra o actualiza un tipo de contenedor del catálogo (caja, tote, jaula, tarima o contenedor): medidas interiores (en tarimas: largo y ancho de la cubierta y alto de la tarima vacía), peso máximo, peso vacío, altura máxima cargada y de dónde salen las medidas. | sí |  |  |  |  |  |  |

### Otros (command_text)

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `command_text.publish` | comando | Cambia la etiqueta, la descripción o la ayuda que ve la gente de un comando en la app (solo texto, sin HTML ni enlaces). El nombre del comando y lo que hace no cambian. Cada cambio es una versión nueva. (cubre: `command_text.publish`, `command_text.rollback`) | sí |  |  |  |  |  |  |

### Otros (device)

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `device.io` | comando | El equipo confirma (ok) o rechaza (con motivo) una orden. Solo lo usa la ruta POST /api/devices/commands/:id/ack. (cubre: `device.command_ack`, `device.commands_take`, `device.event`, `device.say`) | sí |  |  |  |  |  |  |
| `device.manage` | comando | Archiva un equipo: su token deja de servir al instante y sus órdenes pendientes se cancelan. No se borra nada. (cubre: `device.archive`, `device.dispatch_robots`, `device.expire_commands`, `device.register`, `device.rotate_token`, `device.test`, `device.update`) | sí |  |  |  |  |  |  |
| `device.resolve` | comando | Cierra una excepción de equipo (desvío fallido, orden vencida, robot con error) con lo que se hizo. | sí | sí |  |  |  |  |  |
| `device.view` | consulta | Equipos registrados con su estado, última señal, último peso, órdenes pendientes y excepciones abiertas. Nunca muestra tokens. (cubre: `view.devices`, `view.device_activity`, `view.device_command`, `view.device_exceptions`) | sí | sí |  |  |  |  |  |

### Otros (endpoint)

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `endpoint.archive` | comando | Desactiva un sistema externo: deja de aceptar sus mensajes. | sí |  |  |  |  |  |  |
| `endpoint.create` | comando | Registra un sistema externo (ERP, tienda, socio EDI) que manda o recibe mensajes. | sí |  |  |  |  |  |  |

### Otros (environment)

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `environment.compare` | consulta | Compara un paquete de configuración contra este ambiente: nuevo, cambiado (antes y después), solo en destino y conflictos. Sin ensayo; la ruta POST /api/environment/compare y `pnpm entorno:comparar` además ensayan cada cambio. | sí |  |  |  |  |  |  |
| `environment.export` | consulta | Configuración y datos maestros de este ambiente como paquete por código (sin ids, tokens ni datos personales) para llevarla a otro ambiente. Secciones: roles, duenos, clases, familias, tipos_ubicacion, almacenes, zonas, ubicaciones, articulos, grupos_almacenaje, grupos_asignaciones, compatibilidad, campos_personalizados, ajustes, reglas_propias, plantillas_ola, equipos, vistas_por_rol, disenos. | sí |  |  |  |  |  |  |

### Otros (flow)

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `flow.edit` | comando | Guarda un flujo de la pistola como borrador (versión nueva). No se guarda si tiene errores; los avisos quedan anotados para revisarlos al publicar. | sí |  |  |  |  |  |  |
| `flow.publish` | comando | Publica una versión de un flujo de la pistola: desde ese momento la pistola la usa en ese almacén (o en toda la organización) y su documentación se regenera. Si hay avisos, hay que aceptarlos. Puede pedir aprobación (ajuste flows.publish_requires_approval). (cubre: `flow.publish`, `flow.rollback`) | sí |  |  |  |  |  |  |
| `flow.validate` | comando | Ensayo de un flujo: lo recorre con datos de prueba como la pistola y prueba el comando de destino sin guardar nada (dryRun). Dice qué pantallas se verían y qué contestaría el servidor. (cubre: `flow.rehearse`, `flow.validate`) | sí |  |  |  |  |  |  |

### Otros (item_family)

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `item_family.create` | comando | Archiva una familia. No se puede si tiene subfamilias activas o artículos asignados: reasígnalos primero. (cubre: `item_family.archive`, `item_family.create`, `item_family.update`) | sí |  |  |  |  |  |  |

### Otros (macro)

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `macro.edit` | comando | Guarda un comando compuesto (macro) como borrador, en una versión nueva. No se guarda si tiene errores. (cubre: `macro.save_draft`, `macro.validate`) | sí |  |  |  |  |  |  |
| `macro.publish` | comando | Publica una versión de un comando compuesto (macro): desde ese momento se puede correr con macro.run. Si hay avisos, hay que aceptarlos. Puede pedir aprobación (flows.publish_requires_approval). (cubre: `macro.publish`, `macro.rollback`) | sí |  |  |  |  |  |  |
| `macro.run` | comando | Corre un comando compuesto (macro) publicado: llama sus pasos en orden dentro de una sola transacción (si uno falla, no queda nada a medias). Cada paso revisa los permisos de quien la corre. Con ensayo (dryRun) no guarda nada. | sí |  |  |  |  |  |  |

### Otros (pallet)

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `pallet.rule_set` | comando | Límites de tarima que pide un cliente o un transportista: tipo de tarima, altura y peso máximos (con todo y tarima) y si acepta tarimas mixtas. Se revisan al cerrar la tarima, junto con los del tipo de tarima y del almacén; gana el más estricto. | sí | sí |  |  |  |  |  |

### Otros (process)

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `process.edit` | comando | Guarda un proceso del sistema como borrador (versión nueva). No se guarda si tiene errores; los avisos quedan anotados para revisarlos al publicar. Un borrador no cambia nada en la operación. | sí |  |  |  |  |  |  |
| `process.publish` | comando | Publica una versión de un proceso del sistema en un almacén o en toda la organización: las etapas y disparadores con efecto real se leen desde ese momento y su documentación se regenera. Si hay avisos, hay que aceptarlos. Puede pedir aprobación (ajuste flows.publish_requires_approval). (cubre: `process.publish`, `process.rollback`) | sí |  |  |  |  |  |  |
| `process.validate` | comando | Revisa un proceso del sistema (recepción, acomodo, conteo, surtido y embarque…) antes de guardarlo: etapas obligatorias, orden, comandos y roles, condiciones, aprobaciones, disparadores, eventos sin consumidor y choques con ajustes y reglas propias. Regresa problemas, diagrama y qué tiene efecto real. No guarda nada. | sí |  |  |  |  |  |  |

### Otros (rack)

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `rack.set_load_data` | comando | Captura los datos de la placa del fabricante de un rack: carga por par de largueros (la misma o una por nivel), carga de la bahía, carga por marco, marca y folio de la placa. Las ubicaciones del rack sin peso máximo toman el de su nivel entre sus posiciones. | sí |  |  |  |  |  |  |

### Otros (rule)

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `rule.create` | comando | Crea una regla propia (queda como borrador). Lleva condiciones y acciones de un catálogo cerrado; se valida al guardar. (cubre: `rule.create`, `rule.create_from_template`) | sí |  |  |  |  |  |  |
| `rule.revert` | comando | Regresa una regla a una versión anterior en un paso. No borra nada: guarda una versión nueva igual a la elegida. | sí |  |  |  |  |  |  |
| `rule.set_status` | comando | Cambia el estado de una regla: en prueba (solo avisa lo que haría), activa, pausada, archivada o de vuelta a borrador. Activar una regla que bloquea puede pedir aprobación de otra persona. | sí |  |  |  |  |  |  |
| `rule.simulate` | comando | Prueba una regla sin activarla: contra un caso escrito a mano y/o contra datos reales (últimos movimientos, comandos, recepciones, pedidos abiertos o tareas abiertas). Dice a quién afectaría y qué cambiaría. Deshace todo al final; no cambia nada. | sí |  |  |  |  |  |  |
| `rule.update` | comando | Cambia una regla propia. Cada cambio guarda una versión nueva; la anterior queda para regresar a ella. Si la regla está activa y bloquea, puede pedir aprobación. | sí |  |  |  |  |  |  |

### Otros (safety_exception)

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `safety_exception.grant` | comando | Un supervisor autoriza, con motivo, que una norma de seguridad de política (pesados arriba por altura o por nivel, alto de estiba, datos faltantes) no detenga movimientos a una ubicación: para un artículo o cualquiera, por unas horas y un número de usos. Los límites físicos (carga del rack, peso o volumen de la ubicación, que no quepa, peso por altura del equipo) no tienen excepción. | sí | sí |  |  |  |  |  |
| `safety_exception.revoke` | comando | Retira una excepción de seguridad antes de que venza o se use. Queda en la auditoría con su motivo. | sí | sí |  |  |  |  |  |

### Otros (storage_group)

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `storage_group.assign` | comando | Pone un grupo a un artículo, clase o familia (lo heredan los de abajo), o con mode=exclude se lo quita a un nivel que lo heredaría. (cubre: `storage_group.assign`, `storage_group.unassign`) | sí |  |  |  |  |  |  |
| `storage_group.create` | comando | Archiva un grupo: deja de aplicar en reglas, restricciones y herencias (quedan en el historial). (cubre: `storage_group.archive`, `storage_group.create`, `storage_group.update`) | sí |  |  |  |  |  |  |
| `storage_group.restrict` | comando | Restringe una zona o ubicación por grupo: only = solo acepta artículos de estos grupos (por ejemplo el lado seco de una repisa), deny = no acepta artículos de este grupo. Aplica a todo movimiento y al acomodo sugerido. (cubre: `storage_group.restrict`, `storage_group.unrestrict`) | sí |  |  |  |  |  |  |
| `storage_group.rule_set` | comando | Quita una regla de compatibilidad entre dos grupos en un ámbito; vuelve a aplicar la del ámbito más general, si hay. (cubre: `storage_group.rule_clear`, `storage_group.rule_set`) | sí |  |  |  |  |  |  |

### Otros (support)

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `support.resolve` | comando | Marca un grupo de errores como resuelto, con una nota. Si el error vuelve a pasar, el grupo se reabre solo. | sí |  |  |  |  | sí |  |
| `support.view` | consulta | Errores recientes agrupados por huella (mismo error, mismo lugar): cuántas veces, primera y última vez, código de rastreo de ejemplo, comando o pantalla, usuario y mensaje. (cubre: `view.errors`, `view.trace`) | sí |  |  |  |  | sí |  |

### Otros (x)

| Permiso | Tipo | Qué permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `x` | especial | Lo revisa el código en `docs/referencia.ts`. | sí |  |  |  |  |  |  |
