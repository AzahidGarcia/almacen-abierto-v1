# Mapa de comandos y consultas

Generado del registro de comandos con `pnpm docs:generate`. No lo edites a mano: el CI revisa que esté al día.

Cada escritura del sistema (pantallas, API, migración, integraciones, IA) pasa por uno de estos comandos.
Para personalizar uno sin tocar el núcleo, extiéndelo en la capa `local` (ver docs/manual-tecnico.md).

Comandos: 310 · Consultas: 158

## Comandos

| Comando | Qué hace | Permiso | Aprobación | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|---|---|
| `aisle.set` | Crea o cambia un pasillo: ancho libre, largo y el equipo más grande que circula. Avisa si el ancho es menor al de referencia del equipo. | `location.update` |  |  |  | core |
| `allocation.force_lot` | Asigna a una línea de pedido un lote fuera de la rotación (por ejemplo, el cliente acepta un lote más corto o hay que sacar un lote con daño de empaque). Pide motivo y el permiso pick.rotation_override; queda en bitácora. No salta retenciones ni la vida útil mínima. | `pick.rotation_override` |  |  |  | core |
| `apikey.create` | Crea una llave de API con permisos mínimos. La llave se muestra una sola vez. | `apikey.create` |  |  |  | core |
| `apikey.revoke` | Revoca una llave de API de inmediato. | `apikey.revoke` |  |  |  | core |
| `apikey.rotate` | Rota una llave de API: crea una nueva con los mismos permisos y deja la anterior viva solo unas horas para cambiarla sin cortar el servicio. | `apikey.rotate` |  |  |  | core |
| `approval.decide` | Aprueba o rechaza una solicitud de otra persona. Al aprobar, el comando se ejecuta en ese momento. | `approval.decide` |  |  |  | core |
| `asn.cancel` | Cancela un documento esperado que todavía no se empieza a recibir. | `asn.cancel` |  |  |  | core |
| `asn.close_short` | Cierra un documento aunque falte mercancía (el proveedor ya no la mandará). Registra cada faltante y avisa por evento. | `asn.close_short` |  |  |  | core |
| `asn.create` | Registra lo que se espera recibir: aviso de llegada (ASN) del proveedor u orden de compra sin ASN (docKind purchase_order). | `asn.create` |  |  | paso 60: Avisos de llegada (ASN) | core |
| `asn.expect_transfer` | Registra un traspaso que viene de otro almacén para recibirlo aquí. Lo llama el proceso de traspasos al embarcar. | `asn.expect_transfer` |  |  |  | core |
| `billing.rate_set` | Fija una tarifa para un cliente 3PL desde una fecha. Las tarifas anteriores no cambian lo ya cobrado. | `billing.rate_set` |  |  |  | core |
| `billing.run` | Calcula los cargos de un periodo para un cliente. Se puede correr varias veces: lo ya cobrado no se repite. | `billing.run` |  |  |  | core |
| `carton.type_set` | Registra o actualiza un tipo de contenedor del catálogo (caja, tote, jaula, tarima o contenedor): medidas interiores (en tarimas: largo y ancho de la cubierta y alto de la tarima vacía), peso máximo, peso vacío, altura máxima cargada y de dónde salen las medidas. | `carton.type_set` |  |  | paso 15: Tipos de caja y tarima | core |
| `chat.request_approval` | Convierte una propuesta del asistente en una solicitud de aprobación para otra persona (producción con ai.prod_confirmation = "aprobacion"). | `ai.propose` |  |  |  | core |
| `command_text.publish` | Cambia la etiqueta, la descripción o la ayuda que ve la gente de un comando en la app (solo texto, sin HTML ni enlaces). El nombre del comando y lo que hace no cambian. Cada cambio es una versión nueva. | `command_text.publish` |  |  |  | core |
| `command_text.rollback` | Vuelve atrás los textos de un comando: a una versión anterior o, sin versión, a los textos de fábrica. | `command_text.publish` |  |  |  | core |
| `count.apply_variances` | Aplica diferencias revisadas de un plan como ajustes de conteo (todas o las indicadas). Pide aprobación por cantidad o valor; arriba del nivel 2 aprueba alguien con permiso approval.high_value. | `count.apply_variances` | sí | sí |  | core |
| `count.physical_start` | Inicia un inventario físico del almacén completo o de algunas zonas: crea una tarea por ubicación (incluso vacías) y CONGELA esas ubicaciones: nadie puede mover inventario ahí hasta cerrar el inventario. | `count.physical_start` |  | sí |  | core |
| `count.plan_cancel` | Cancela un plan de conteo: cancela sus tareas abiertas, descarta las diferencias sin aplicar y descongela. Lo ya aplicado se queda. | `count.plan_cancel` |  |  |  | core |
| `count.plan_close` | Cierra un plan de conteo (y descongela si era inventario físico). Exige que no queden diferencias por decidir; las ubicaciones sin contar se cancelan solo si lo confirmas y quedan en el reporte. | `count.plan_close` |  |  |  | core |
| `count.plan_create` | Crea un plan de conteo cíclico (por ubicaciones, zona, artículos o clase ABC) y una tarea por ubicación a contar. | `count.plan_create` |  |  |  | core |
| `count.program_generate` | Genera los conteos del día de los programas activos del almacén: los artículos cuya fecha de conteo ya llegó según su clase ABC. Si ya se generó ese día, no duplica. | `count.program_generate` |  |  |  | core |
| `count.program_set` | Define el programa de conteo cíclico ABC de un almacén: cada cuántos días se cuenta cada clase y cuántas ubicaciones por día como máximo. | `count.program_set` |  |  |  | core |
| `count.reject_variances` | Rechaza diferencias (el sistema se queda como está), por ejemplo porque se encontró la mercancía en otro lado. Opcionalmente pide otro conteo de esas ubicaciones. | `count.reject_variances` |  |  |  | core |
| `count.scan_triggers` | Busca eventos que piden conteo en las últimas horas: ubicaciones que se vaciaron al surtir o quedaron en cero, ubicaciones de surtido bajo su mínimo y conteos sueltos de faltantes en surtido. Pensado para correr cada hora. | `count.scan_triggers` |  |  |  | core |
| `count.submit` | Registra lo contado en una ubicación. Si la diferencia supera la tolerancia (unidades o valor) pide reconteo, que hace otra persona. En conteo con cantidad a la vista regresa lo que dice el sistema. | `count.submit` |  |  |  | core |
| `count.trigger` | Pide el conteo de una ubicación por un evento (vacía al surtir, saldo en cero, bajo mínimo, diferencia en surtido o a pedido). Si ya hay un conteo abierto ahí, no duplica. | `count.trigger` |  |  |  | core |
| `crossdock.direct` | Pasa lo recibido directo a preparación para un pedido: queda asignado y surtido, listo para empacar o embarcar. | `crossdock.direct` |  |  |  | core |
| `custom_field.archive` | Archiva un campo personalizado: deja de pedirse y de mostrarse. Sus valores se conservan y vuelve si se define otra vez. | `custom_field.archive` |  |  |  | core |
| `custom_field.define` | Crea o cambia un campo personalizado de una entidad (artículo, ubicación, pedido...): tipo, si es obligatorio y valores permitidos. | `custom_field.define` |  |  |  | core |
| `custom_field.set_values` | Captura o corrige campos personalizados de un registro existente (por ejemplo un LPN o una línea de pedido). Un valor vacío lo quita, salvo si es obligatorio. | `custom_field.set_values` |  |  |  | core |
| `customer.rotation_set` | Rotación y vida útil mínima que exige un cliente: estrategia propia (FIFO, FEFO, LIFO, FMFO, LOT), días mínimos de vida y porcentaje mínimo de vida restante (por ejemplo 75 = el producto debe llegar con 3/4 de su vida). Vacío = usa el ajuste. | `order.create` |  |  |  | core |
| `device.archive` | Archiva un equipo: su token deja de servir al instante y sus órdenes pendientes se cancelan. No se borra nada. | `device.manage` |  | sí |  | core |
| `device.command_ack` | El equipo confirma (ok) o rechaza (con motivo) una orden. Solo lo usa la ruta POST /api/devices/commands/:id/ack. | `device.io` |  |  |  | core |
| `device.commands_take` | El equipo (o su gateway) recoge sus órdenes pendientes; quedan como enviadas. Solo lo usa la ruta GET /api/devices/commands. | `device.io` |  |  |  | core |
| `device.dispatch_robots` | Manda a la flota de robots las tareas de acomodo, reabasto y movimiento que salen de una zona con robots (ajuste devices.robot_fleet). Lo corre el worker. | `device.manage` |  |  |  | core |
| `device.event` | Un equipo reporta un evento del contrato (escaneo, peso, RFID, desvío, luz, voz, robot…). Solo lo usa la ruta POST /api/devices/events. | `device.io` |  |  |  | core |
| `device.exception_resolve` | Cierra una excepción de equipo (desvío fallido, orden vencida, robot con error) con lo que se hizo. | `device.resolve` |  |  |  | core |
| `device.expire_commands` | Marca vencidas las órdenes que ningún equipo confirmó a tiempo y abre una excepción por cada una. Lo corre el worker cada pocos segundos. | `device.manage` |  |  |  | core |
| `device.register` | Registra un equipo externo (escáner, impresora, báscula, RFID, banda, sorter, voz, luces, robots). Devuelve su token UNA sola vez. | `device.manage` |  |  |  | core |
| `device.rotate_token` | Da un token nuevo al equipo (se muestra una sola vez). El anterior deja de servir al instante o después de los minutos de gracia que indiques. | `device.manage` |  |  |  | core |
| `device.say` | Manda un mensaje hablado al operador por el sistema de voz (por ejemplo el motivo de un error). Solo lo usa la ruta de eventos. | `device.io` |  |  |  | core |
| `device.test` | Manda una orden de prueba al equipo. El resultado llega cuando el equipo la confirma (ver la consulta view.device_command o la ruta /api/device-tools/test). | `device.manage` |  |  |  | core |
| `device.update` | Cambia nombre, configuración, operador asignado, estación, gateway o estado (activo / desactivado) de un equipo. | `device.manage` |  |  |  | core |
| `disposal.create` | Destruye inventario dañado, en cuarentena o retenido. Siempre pide aprobación de otra persona y deja evidencia (método, testigo y folio). | `disposal.create` | sí |  |  | core |
| `dock.schedule` | Agenda una cita de andén. Rechaza choques de horario en el mismo andén. | `dock.schedule` |  |  |  | core |
| `dock.update` | Marca una cita como llegó, terminada, cancelada o no se presentó. | `dock.update` |  |  |  | core |
| `endpoint.archive` | Desactiva un sistema externo: deja de aceptar sus mensajes. | `endpoint.archive` | sí | sí |  | core |
| `endpoint.create` | Registra un sistema externo (ERP, tienda, socio EDI) que manda o recibe mensajes. | `endpoint.create` |  |  |  | core |
| `error.resolve` | Marca un grupo de errores como resuelto, con una nota. Si el error vuelve a pasar, el grupo se reabre solo. | `support.resolve` |  |  |  | core |
| `flow.publish` | Publica una versión de un flujo de la pistola: desde ese momento la pistola la usa en ese almacén (o en toda la organización) y su documentación se regenera. Si hay avisos, hay que aceptarlos. Puede pedir aprobación (ajuste flows.publish_requires_approval). | `flow.publish` | sí |  |  | core |
| `flow.rehearse` | Ensayo de un flujo: lo recorre con datos de prueba como la pistola y prueba el comando de destino sin guardar nada (dryRun). Dice qué pantallas se verían y qué contestaría el servidor. | `flow.validate` |  |  |  | core |
| `flow.rollback` | Vuelve atrás un flujo de la pistola: publica otra vez una versión anterior (como versión nueva) o, sin versión, retira la publicada y la pistola vuelve al flujo de fábrica (o al de la organización). Puede pedir aprobación. | `flow.publish` | sí |  |  | core |
| `flow.save_draft` | Guarda un flujo de la pistola como borrador (versión nueva). No se guarda si tiene errores; los avisos quedan anotados para revisarlos al publicar. | `flow.edit` |  |  |  | core |
| `flow.validate` | Revisa un flujo de la pistola antes de guardarlo: campos del comando, pasos que no se alcanzan, tipos, escaneos físicos, cuenta de pasos, reglas y choques. Regresa los problemas y el diagrama. No guarda nada. | `flow.validate` |  |  |  | core |
| `hazard.incompatibility_clear` | Quita una incompatibilidad entre dos clases de riesgo. | `hazard.incompatibility_set` |  |  |  | core |
| `hazard.incompatibility_set` | Declara dos clases de riesgo incompatibles: no pueden quedar en la misma ubicación (o en la misma zona). | `hazard.incompatibility_set` |  |  |  | core |
| `import.apply` | Aplica un lote ya validado. La carga de inventario la aprueba otra persona. | `import.apply` | sí |  |  | core |
| `import.column_map_save` | Guarda un mapeo de columnas (columna de la plantilla → columna del archivo) para reusarlo. Cada cambio es una versión nueva. | `import.create` |  |  |  | core |
| `import.create` | Crea un lote de migración con filas ya convertidas y lo manda a validar en ensayo. | `import.create` |  |  |  | core |
| `import.revert` | Revierte un lote aplicado sin borrar nada: regresa inventario, archiva artículos o ubicaciones y cancela pedidos. | `import.revert` | sí | sí |  | core |
| `integration.reprocess` | Vuelve a procesar un mensaje fallido con el mapeo vigente (por ejemplo después de corregir el mapeo o dar de alta el artículo). | `integration.reprocess` |  |  |  | core |
| `inventory.adjust` | Ajusta inventario por una diferencia física real (merma, daño, hallazgo). El motivo puede venir del catálogo (que dice su categoría y si requiere aprobación). Para errores de captura usa movement.correct. | `inventory.adjust` | sí | sí |  | core → plugin |
| `inventory.change_status` | Cambia el estado de inventario en su lugar (disponible, cuarentena, dañado, retenido, en inspección) con motivo. Regresar a disponible lo hace otra persona distinta a quien lo bloqueó. | `inventory.change_status` |  |  |  | core → plugin |
| `inventory.consolidation_task` | Crea una tarea de movimiento para consolidar (se confirma en RF como reabasto/movimiento escaneando el destino). | `inventory.consolidation_task` |  |  |  | core |
| `inventory.hold_place` | Retiene inventario por lote, artículo, dueño o ubicación (calidad, retiro sanitario, disputa con el cliente). Lo retenido no se asigna a pedidos ni se usa para reabastecer, incluso lo que llegue después. | `inventory.hold_place` |  |  |  | core |
| `inventory.hold_release` | Libera una retención. La libera una persona distinta a quien la puso; queda en la auditoría quién y por qué. | `inventory.hold_release` |  |  |  | core |
| `inventory.load` | Carga inventario inicial de una migración (solo dentro de un lote de importación). | `inventory.load` |  |  | paso 50: Inventario inicial | core |
| `inventory.lot_update` | Corrige atributos de un lote (caducidad o fecha de fabricación mal capturadas). Queda el antes y el después en la auditoría. | `inventory.lot_update` |  |  |  | core |
| `inventory.lpn_merge` | Une dos LPN o tarimas: todo el contenido del primero pasa al segundo (en la ubicación del segundo) y la etiqueta del primero se anula. Si el primero trae cajas (sub-LPN) adentro, pasan al segundo; para eso deben estar en la misma ubicación. | `inventory.lpn_merge` |  |  |  | core |
| `inventory.lpn_relabel` | Cambia la etiqueta (código) de un LPN o tarima, por ejemplo si la etiqueta se dañó. El contenido no se mueve. Si el almacén usa SSCC, la etiqueta nueva debe ser un SSCC válido; una etiqueta ya usada no se reutiliza. | `inventory.lpn_relabel` |  |  |  | core |
| `inventory.lpn_split` | Divide un LPN: pasa una cantidad de un artículo a otro LPN (nuevo o existente). Sin LPN de origen, arma un LPN con inventario suelto de una ubicación (paletizar). Un LPN cerrado no se divide: reábrelo primero. | `inventory.lpn_split` |  |  |  | core |
| `inventory.move` | Mueve inventario de una ubicación a otra dentro del mismo almacén. | `inventory.move` |  |  |  | core |
| `inventory.owner_change` | Traspasa inventario de un cliente a otro (por ejemplo una venta entre clientes de un 3PL) sin moverlo físicamente. Siempre requiere aprobación de otra persona. | `inventory.owner_change` | sí | sí |  | core → plugin |
| `inventory.publish_snapshot` | Publica el inventario disponible por artículo (evento inventory.snapshot; en X12 sale como 846). | `inventory.publish_snapshot` |  |  |  | core |
| `inventory.reason_set` | Da de alta o cambia un motivo de ajuste: su categoría (merma, daño, hallazgo, error humano), dirección y si requiere aprobación. Sin almacén vale para toda la organización; con almacén lo sustituye solo ahí. | `inventory.reason_set` |  |  | paso 15: Motivos de ajuste | core |
| `inventory.transfer_cancel` | Cancela un traspaso que todavía no se envía. | `inventory.transfer_cancel` |  |  |  | core |
| `inventory.transfer_close` | Cierra un traspaso. Lo que siga en tránsito se explica: perdido en tránsito (se registra como merma) o regresado al origen. Un faltante grande pide aprobación. Los sobrantes y daños quedan en el resumen. | `inventory.transfer_close` | sí | sí |  | core |
| `inventory.transfer_create` | Crea una orden de traspaso entre dos almacenes de la organización. | `inventory.transfer_create` |  |  |  | core |
| `inventory.transfer_receipt_start` | Empieza a recibir un traspaso en el almacén destino (pantalla RF: escanea el número del traspaso). | `inventory.transfer_receipt_start` |  |  |  | core |
| `inventory.transfer_receive` | Recibe en destino contra el traspaso: lo que llega sale de tránsito y entra a la ubicación indicada, en buen estado o dañado. Si llega más de lo enviado, el excedente entra como sobrante (hallazgo) y se explica al cerrar. | `inventory.transfer_receive` |  |  |  | core → plugin |
| `inventory.transfer_ship` | Envía líneas de un traspaso: el inventario sale de su ubicación en origen y queda en tránsito con el número del traspaso. | `inventory.transfer_ship` |  |  |  | core |
| `item_class.create` | Crea una clase de artículo; puede colgar de otra clase (jerarquía). | `item_class.create` |  |  | paso 17: Clases de artículo | core |
| `item_family.archive` | Archiva una familia. No se puede si tiene subfamilias activas o artículos asignados: reasígnalos primero. | `item_family.create` |  |  |  | core |
| `item_family.create` | Crea un departamento, familia o subfamilia de artículos. Una familia cuelga de un departamento y una subfamilia de una familia. | `item_family.create` |  |  | paso 16: Familias de artículos | core |
| `item_family.update` | Cambia nombre, descripción o padre de una familia (el padre debe ser del nivel inmediato superior). | `item_family.create` |  |  |  | core |
| `item.archive` | Archiva artículos sin inventario. Muchos a la vez requieren aprobación. | `item.archive` | sí | sí |  | core |
| `item.barcode_add` | Agrega un código de barras a un artículo, ligado a una unidad (pieza, caja, tarima). | `item.barcode_add` |  |  |  | core |
| `item.create` | Crea un artículo con sus controles (lote, serie, caducidad), unidades y códigos de barras. | `item.create` |  |  | paso 40: Artículos | core |
| `item.family_assign` | Asigna una familia (departamento, familia o subfamilia) a uno o varios artículos. Sus reglas y grupos se heredan. | `item.family_assign` |  |  | paso 42: Familia de artículos (asignación) | core |
| `item.handling_set` | Manejo físico de un artículo: frágil (va arriba, nunca abajo de algo pesado) y "envía en su propia caja" (no se mezcla con nada). La estiba, la orientación y el TI×HI van en las unidades de empaque (item.uom_set). | `item.handling_set` |  |  | paso 42: Manejo físico de artículos | core |
| `item.uom_set` | Crea o cambia una unidad de empaque del artículo (inner, caja, tarima) con su factor, medidas, peso y código de barras. En la caja: cuántas cajas aguanta encima (0 = no estibar) y "este lado arriba". En la tarima: cajas por cama (TI) y camas (HI). | `item.uom_set` |  |  | paso 41: Empaques de artículo | core |
| `item.update` | Cambia descripción, clase, peso, medidas, temperatura, clase de riesgo, controlado, peso variable o atributos de un artículo. | `item.update` |  |  |  | core |
| `kit.bom_set` | Define la lista de materiales de un kit. Si ya tenía una, se archiva y esta queda como versión nueva. | `kit.bom_set` |  |  |  | core |
| `kit.build` | Arma kits: consume de la estación los componentes de la lista de materiales y produce el kit. Cada consumo y cada producción es un movimiento inmutable. | `kit.build` |  |  |  | core |
| `kit.order_cancel` | Cancela una orden de armado aunque esté a medias: lo armado se queda, y los componentes que quedaron en la estación vuelven a disponible. | `kit.order_cancel` |  |  |  | core |
| `kit.order_create` | Crea una orden de armado (kit) o desarmado (dekit) en una estación. Al armar, revisa que alcancen los componentes y lista los faltantes. | `kit.order_create` |  |  |  | core |
| `kit.stage` | Lleva un componente a la estación de armado. Queda retenido (no se asigna a pedidos). No acepta lotes retenidos por calidad. | `kit.stage` |  |  |  | core |
| `kit.unbuild` | Desarma kits: consume el kit de su ubicación y produce sus componentes disponibles en la estación. | `kit.unbuild` |  |  |  | core |
| `kit.unstage` | Regresa un componente de la estación a una ubicación, disponible otra vez (corrige un componente equivocado o sobrante). | `kit.unstage` |  |  |  | core |
| `label.print` | Imprime la etiqueta de una caja en una impresora registrada. | `label.print` |  |  |  | core |
| `labor.indirect_log` | El supervisor registra tiempo indirecto de una persona con inicio y fin (por ejemplo, una junta de turno que nadie marcó). No puede encimarse con otro registro de la misma persona. | `labor.indirect_log` |  |  |  | core |
| `labor.indirect_start` | Empiezas tiempo indirecto (junta, limpieza, espera...) con su motivo. Queda abierto hasta que lo terminas. | `labor.indirect_start` |  |  |  | core |
| `labor.indirect_stop` | Terminas tu tiempo indirecto abierto. | `labor.indirect_stop` |  |  |  | core |
| `labor.indirect_void` | Anula un registro de tiempo indirecto capturado por error (no se borra: queda anulado con motivo). | `labor.indirect_void` |  |  |  | core |
| `labor.standard_archive` | Quita el estándar vigente de un tipo de tarea (sus tareas quedan como "sin estándar"). | `labor.standard_archive` |  |  |  | core |
| `labor.standard_set` | Fija el estándar de un tipo de tarea en un almacén: segundos fijos por tarea, por unidad y por ubicación visitada. El anterior se conserva para la historia. | `labor.standard_set` |  |  |  | core |
| `load.assign` | Asigna pedidos a una parada de la carga, por número de pedido o escaneando uno de sus contenedores. Un pedido viaja completo en una sola carga. Revisa la capacidad de la unidad. | `load.assign` |  |  |  | core |
| `load.cancel` | Cancela una carga que no ha salido. Sus pedidos y contenedores quedan libres para otra carga (siguen en preparación). Si ya había algo arriba, pide aprobación. | `load.cancel` | sí |  |  | core |
| `load.change_dock` | Cambia el andén de la carga (por ejemplo, el camión se movió de puerta). Lo ya cargado sigue arriba. | `load.change_dock` |  |  |  | core |
| `load.change_vehicle` | Cambia la unidad (tipo, capacidad, remolque o placas). Si ya había contenedores arriba, quedan para volver a escanearse en la unidad nueva. | `load.change_vehicle` |  |  |  | core |
| `load.close` | Cierra la carga con su número de sello. Si faltan contenedores no deja cerrar, salvo cierre parcial con motivo y aprobación de otra persona. | `load.close` | sí |  |  | core → plugin |
| `load.create` | Planea una carga: transportista, unidad con su capacidad, remolque o placas, andén, ventana de salida y paradas. | `load.create` |  |  |  | core |
| `load.reopen` | Reabre una carga cerrada que todavía no sale. El sello se da por roto (queda en la historia). Requiere motivo y aprobación. | `load.reopen` | sí |  |  | core |
| `load.scan` | Sube un contenedor (caja o tarima) al camión escaneándolo. Rechaza contenedores de otra carga, no listos o repetidos, y revisa la secuencia de paradas. | `load.scan` |  |  |  | core |
| `load.ship` | Embarca una carga cerrada: llama al embarque de pedidos por cada parada y dueño, y avisa con el detalle por parada (EDI 856). | `load.ship` |  |  |  | core → plugin |
| `load.start` | Empieza a cargar un camión en la pistola: escanea la carga y el andén donde está. | `load.start` |  |  |  | core |
| `load.stop_add` | Agrega una parada (entrega) a la carga. La secuencia es el orden de entrega: 1 se entrega primero. | `load.stop_add` |  |  |  | core |
| `load.stop_resequence` | Cambia el orden de entrega de las paradas. Solo antes de subir contenedores, porque cambia qué va hasta adentro. | `load.stop_resequence` |  |  |  | core |
| `load.unassign` | Quita un pedido de la carga (con motivo). Si ya tiene contenedores arriba del camión, primero hay que bajarlos. | `load.unassign` |  |  |  | core |
| `load.unload_container` | Baja un contenedor que ya se había subido (descarga parcial). Queda registrado quién, cuándo y por qué. | `load.unload_container` |  |  |  | core |
| `load.update` | Cambia transportista, chofer, ventana de salida o notas de una carga que no ha salido. | `load.update` |  |  |  | core |
| `location_type.create` | Crea un tipo de ubicación (por ejemplo rack selectivo, piso, refrigerado). | `location_type.create` |  |  |  | core |
| `location.archive` | Archiva ubicaciones vacías. Muchas a la vez requieren aprobación. | `location.archive` | sí | sí |  | core |
| `location.create` | Crea una ubicación con su jerarquía (pasillo, rack, nivel, posición), tipo físico, medidas, capacidades y restricciones. | `location.create` |  |  | paso 30: Ubicaciones | core |
| `location.generate` | Genera ubicaciones en serie por rangos (pasillos x racks x niveles x posiciones) con máscara de nombre configurable, secuencia de recorrido en serpentina opcional y los mismos atributos para todas. Las que ya existen se omiten. | `location.generate` |  |  |  | core |
| `location.lock` | Bloquea ubicaciones para entradas, salidas, ambas, o las congela, con un motivo (dañada, conteo, mantenimiento...). | `inventory.location_lock` |  |  |  | core |
| `location.merge_compartments` | Deshace la división de una ubicación: archiva sus compartimentos (deben estar vacíos). | `location.update` |  |  |  | core |
| `location.slot_clear` | Quita el slot fijo de un artículo en una ubicación (y su regla de reabasto, si la tiene). | `location.slot_set` |  |  |  | core |
| `location.slot_set` | Dedica una ubicación a un artículo (slot fijo) con mínimo y máximo; si das los dos, también crea la regla de reabasto. | `location.slot_set` |  |  | paso 46: Slots fijos | core |
| `location.subdivide` | Divide una ubicación en compartimentos (por ejemplo una repisa con lado seco y lado húmedo, o un hueco de piso con dos posiciones). Cada compartimento es una ubicación hija con sus medidas y los grupos que acepta. La ubicación debe estar vacía. | `location.update` |  |  |  | core |
| `location.unlock` | Libera los bloqueos de ubicaciones dejando nota de por qué. Si indicas el motivo, solo libera los de ese motivo. | `inventory.location_unlock` |  |  |  | core |
| `location.update` | Cambia atributos de una ubicación: rol, secuencias, jerarquía, tipo físico, medidas, capacidades, temperatura y mezclas. | `location.update` |  |  |  | core |
| `location.update_many` | Cambia los mismos atributos a varias ubicaciones: por lista de códigos, por zona o por pasillo. | `location.update_many` |  |  |  | core |
| `lot.hold` | Retiene un lote (por ejemplo un retiro sanitario): deja de asignarse a pedidos. Es una retención de tipo lote. | `lot.hold` |  |  |  | core |
| `lot.release` | Libera un lote retenido (todas sus retenciones activas). Lo libera otra persona distinta a quien lo retuvo. | `lot.release` |  |  |  | core |
| `lpn.build` | Arma una tarima (o caja) con inventario suelto de una ubicación: crea el LPN o usa uno vacío, mete la cantidad y revisa el patrón TI×HI del artículo, la altura y el peso contra los límites. La cantidad va en la unidad escaneada (si escaneas la caja, son cajas). | `lpn.build` |  |  |  | core |
| `lpn.close` | Cierra (emplaya) un LPN: ya no se le mete ni se le saca nada, pero se mueve completo. En tarimas valida la altura (medida o calculada por camas) y el peso (de báscula o calculado) contra el tipo de tarima y los límites del almacén, el patrón TI×HI y la estiba; en cajas, el peso y el volumen. Según pallet.limit_check, bloquea o solo avisa. | `lpn.close` |  |  |  | core |
| `lpn.create` | Da de alta un LPN vacío (tarima, caja, tote, jaula o contenedor) en una ubicación, con la etiqueta escaneada o una nueva (SSCC si el almacén lo usa). Opcionalmente lo mete en otro LPN (una caja en su tarima). | `lpn.create` |  |  |  | core |
| `lpn.dismantle` | Desarma un LPN: lo que trae adentro (cajas o sub-LPN) queda suelto como LPN independiente, su inventario propio queda suelto en la misma ubicación y la etiqueta se anula. No se desarma con parte reservada a un pedido. | `lpn.dismantle` |  |  |  | core |
| `lpn.empty` | Vacía un LPN: su inventario queda suelto (en la misma ubicación o en otra) y el contenedor queda vacío para reusarse (un tote o una jaula) o se anula su etiqueta. Si trae otros LPN adentro, desármalo primero. | `lpn.empty` |  |  |  | core |
| `lpn.epc_set` | Graba el EPC (etiqueta RFID) de un LPN, para reconocer tarimas y cajas completas en una lectura RFID. EPC vacío = quitarlo. | `lpn.epc_set` |  |  |  | core |
| `lpn.move` | Mueve un LPN completo con todo lo que trae adentro: un escaneo mueve el árbol y queda un movimiento de inventario por cada saldo, para que el libro cuadre. No se mueve si tiene parte reservada a un pedido. Si va dentro de otro, se mueve el de afuera (o se indica sacarlo). | `lpn.move` |  |  |  | core |
| `lpn.nest` | Mete un LPN dentro de otro (una caja en su tarima, una tarima en un contenedor). Revisa círculos, tamaños, ubicación, estado y mezclas. | `lpn.nest` |  |  |  | core |
| `lpn.print` | Imprime la etiqueta de un LPN (código de barras; GS1-128 con el SSCC si aplica) en una impresora registrada. | `lpn.print` |  |  |  | core |
| `lpn.reopen` | Reabre un LPN cerrado para corregir su contenido. Un LPN embarcado o anulado no se reabre. | `lpn.reopen` |  |  |  | core |
| `lpn.unnest` | Saca un LPN del que lo contiene (la caja se baja de la tarima). Queda suelto en la misma ubicación. El de afuera no puede estar cerrado. | `lpn.unnest` |  |  |  | core |
| `macro.publish` | Publica una versión de un comando compuesto (macro): desde ese momento se puede correr con macro.run. Si hay avisos, hay que aceptarlos. Puede pedir aprobación (flows.publish_requires_approval). | `macro.publish` | sí |  |  | core |
| `macro.rollback` | Vuelve atrás un comando compuesto (macro): publica otra vez una versión anterior o, sin versión, la retira (deja de poderse correr). Puede pedir aprobación. | `macro.publish` | sí |  |  | core |
| `macro.run` | Corre un comando compuesto (macro) publicado: llama sus pasos en orden dentro de una sola transacción (si uno falla, no queda nada a medias). Cada paso revisa los permisos de quien la corre. Con ensayo (dryRun) no guarda nada. | `macro.run` |  |  |  | core |
| `macro.save_draft` | Guarda un comando compuesto (macro) como borrador, en una versión nueva. No se guarda si tiene errores. | `macro.edit` |  |  |  | core |
| `macro.validate` | Revisa un comando compuesto (macro) sin guardarlo: que cada paso sea un comando existente que se puede encadenar, que reciba sus datos obligatorios y que los tipos coincidan. Dice qué permisos necesita quien la corra. | `macro.edit` |  |  |  | core |
| `mapping.install_x12_defaults` | Instala mapeos listos para EDI 940 (pedido de salida) y 943 (aviso de llegada). | `mapping.install_x12_defaults` |  |  |  | core |
| `mapping.publish` | Publica una versión nueva del mapeo de un tipo de mensaje a un comando. Las versiones anteriores se conservan. | `mapping.publish` |  |  |  | core |
| `me.mfa_begin` | Genera un secreto TOTP para activar el segundo factor con una app autenticadora. Si ya estaba activo, pide el código actual. | `me.mfa_begin` |  |  |  | core |
| `me.mfa_confirm` | Confirma el segundo factor con el código de la app. | `me.mfa_confirm` |  |  |  | core |
| `me.set_accessibility` | Guarda tus preferencias de accesibilidad (contraste, letra, sonido, vibración, voz y aviso de sesión). Solo cambia cómo se ve y se oye tu pantalla. | `me.set_accessibility` |  |  |  | core |
| `me.set_ai_provider` | Elige tu proveedor y modelo de IA para el asistente (solo si tu organización lo permite). Vacío = el de la organización. | `me.set_ai_provider` |  |  |  | core |
| `me.set_language` | Guarda tu idioma en tu cuenta: te sigue a cualquier equipo, web o pistola. null = usar el de la plataforma. No se puede si administración te lo fijó. | `me.set_language` |  |  |  | core |
| `movement.correct` | Corrige un error de captura: revierte el movimiento original y, si se indica, registra el correcto. Se reporta como error humano, no como faltante. Fuera de la ventana de corrección o sobre el umbral pide aprobación. | `movement.correct` | sí | sí |  | core |
| `order.allocate` | Reserva inventario para un pedido según la estrategia configurada. | `order.allocate` |  |  |  | core |
| `order.cancel` | Cancela un pedido no embarcado: libera reservas y tareas; lo ya surtido regresa a su ubicación con tareas de reacomodo. | `order.cancel` |  |  |  | core |
| `order.create` | Registra un pedido de salida. | `order.create` |  |  | paso 70: Pedidos de salida | core |
| `order.customer_policy_set` | Define lo que acepta un cliente: porcentaje de sobre-surtido, decisión ante faltante y si acepta sustitutos. Vacío = se usa el ajuste general. | `order.customer_policy_set` |  |  |  | core |
| `order.release` | Liberación continua sin ola: toma los pedidos abiertos por prioridad, asigna inventario y crea sus tareas de surtido de inmediato. | `order.release` |  |  |  | core |
| `order.resolve_shortage` | Resuelve las líneas de un pedido que no alcanzaron inventario: intenta asignar otra vez y, a lo que siga faltando, aplica la decisión (embarcar parcial, backorder o cancelar la línea). | `order.resolve_shortage` |  |  |  | core |
| `order.substitute_set` | Registra (o archiva) un sustituto permitido para un artículo, opcionalmente solo para un cliente. | `order.substitute_set` |  |  |  | core |
| `owner.archive` | Archiva un dueño sin inventario. Siempre requiere aprobación. | `owner.archive` | sí | sí |  | core |
| `owner.create` | Crea un dueño de inventario (cliente en un 3PL o la propia empresa). | `owner.create` |  |  | paso 15: Dueños de inventario | core |
| `pack.add` | Mete a la caja lo escaneado; valida que sea del pedido y que ya esté surtido. Con empaque pieza por pieza, cada escaneo es una pieza. | `pack.add` |  |  |  | core → plugin |
| `pack.close` | Cierra la caja. Si se captura el peso, se compara contra el esperado (artículos + caja) con la tolerancia configurada. | `pack.close` |  |  |  | core → plugin |
| `pack.finish` | Termina el empaque de un pedido verificando a ciegas: todo lo surtido debe estar escaneado en cajas cerradas. Si algo falta o sobra, dice qué. | `pack.finish` |  |  |  | core → plugin |
| `pack.move` | Reempaque: pasa piezas de una caja a otra del mismo pedido (ambas abiertas). | `pack.move` |  |  |  | core |
| `pack.nest` | Pone una caja sobre una tarima abierta (o la deja suelta si no se indica tarima). Revisa qué se puede juntar en la tarima (pedido, cliente y parada), en qué cama va, que lo de abajo aguante la estiba y que lo pesado vaya abajo. | `pack.nest` |  |  |  | core |
| `pack.open` | Abre una caja o tarima para empacar un pedido. Una caja puede ir encima de una tarima del mismo pedido. | `pack.open` |  |  |  | core |
| `pack.remove` | Saca piezas de una caja abierta (desempaque parcial). La línea anterior queda anulada en el historial. | `pack.remove` |  |  |  | core |
| `pack.reopen` | Reabre una caja o tarima cerrada (por ejemplo para corregir su contenido). Una caja embarcada no se reabre. | `pack.reopen` |  |  |  | core |
| `pack.suggest` | Sugiere en qué cajas del catálogo empacar lo surtido de un pedido: por volumen, medidas y peso, sin mezclar temperaturas ni clases de riesgo incompatibles, con lo que va solo en su propia caja y el orden de acomodo (pesado abajo, frágil arriba). No cambia nada. | `pack.suggest` |  |  |  | core |
| `pack.unpack` | Desempaca una caja completa (abierta o cerrada): su contenido vuelve a quedar surtido sin empacar y la caja se cancela. | `pack.unpack` |  |  |  | core |
| `pallet.rule_set` | Límites de tarima que pide un cliente o un transportista: tipo de tarima, altura y peso máximos (con todo y tarima) y si acepta tarimas mixtas. Se revisan al cerrar la tarima, junto con los del tipo de tarima y del almacén; gana el más estricto. | `pallet.rule_set` |  |  | paso 18: Reglas de tarima por cliente o transportista | core |
| `partner.create` | Crea un proveedor, cliente o transportista. | `partner.create` |  |  | paso 16: Proveedores, clientes y transportistas | core |
| `pick.confirm` | Confirma lo surtido escaneando ubicación y artículo; lo mueve a la zona de preparación. Acepta otro lote si cumple la estrategia y sobre-surtido dentro de la tolerancia. | `pick.confirm` |  |  |  | core → plugin |
| `pick.damaged` | Artículo dañado en la ubicación: lo pasa a estado dañado (mismo lugar, para que calidad decida), libera esa parte y la reasigna de otro inventario. | `pick.damaged` |  |  |  | core |
| `pick.from_alternate` | Surte de una ubicación distinta a la asignada (con motivo): pasa la reserva a esa ubicación y confirma el surtido. | `pick.from_alternate` |  |  |  | core → plugin |
| `pick.location_empty` | El surtidor llega y la ubicación está vacía: crea conteo de la ubicación, reasigna desde otra ubicación esta tarea y las demás que apuntaban ahí, y si ya no hay aplica la decisión ante faltante. | `pick.location_empty` |  |  |  | core |
| `pick.short` | Reporta faltante en surtido: toma lo que hay, libera lo demás, pide conteo de la ubicación, busca otra ubicación y, si ya no hay, aplica la decisión ante faltante. | `pick.short` |  |  |  | core |
| `pick.substitute` | Surte un artículo sustituto registrado cuando falta el original, si el dueño y el cliente lo permiten. El original queda cubierto en la línea y el sustituto va en una línea nueva ligada. | `pick.substitute` |  |  |  | core → plugin |
| `pick.undo` | Deshace un surtido (por error del surtidor): regresa la cantidad de preparación a su ubicación con un movimiento de reversa auditado y la tarea vuelve a quedar pendiente. | `pick.undo` |  |  |  | core |
| `printer.register` | Registra una impresora de etiquetas en red (ZPL, puerto 9100). | `printer.register` |  |  |  | core |
| `process.publish` | Publica una versión de un proceso del sistema en un almacén o en toda la organización: las etapas y disparadores con efecto real se leen desde ese momento y su documentación se regenera. Si hay avisos, hay que aceptarlos. Puede pedir aprobación (ajuste flows.publish_requires_approval). | `process.publish` | sí |  |  | core |
| `process.rollback` | Vuelve atrás un proceso del sistema: publica otra vez una versión anterior (como versión nueva) o, sin versión, retira la publicada y el proceso vuelve a lo de fábrica (o al de la organización). Puede pedir aprobación. | `process.publish` | sí |  |  | core |
| `process.save_draft` | Guarda un proceso del sistema como borrador (versión nueva). No se guarda si tiene errores; los avisos quedan anotados para revisarlos al publicar. Un borrador no cambia nada en la operación. | `process.edit` |  |  |  | core |
| `process.validate` | Revisa un proceso del sistema (recepción, acomodo, conteo, surtido y embarque…) antes de guardarlo: etapas obligatorias, orden, comandos y roles, condiciones, aprobaciones, disparadores, eventos sin consumidor y choques con ajustes y reglas propias. Regresa problemas, diagrama y qué tiene efecto real. No guarda nada. | `process.validate` |  |  |  | core |
| `putaway.confirm` | Confirma el acomodo escaneando la ubicación destino. Si no es la sugerida, pide motivo y valida que sirva. | `putaway.confirm` |  |  |  | core |
| `putaway.confirm_lpn` | Acomoda una tarima completa (LPN) de un escaneo: todas sus tareas de acomodo a la misma ubicación. | `putaway.confirm` |  |  |  | core |
| `putaway.pause` | Deja una tarea de acomodo a medias (fin de turno, equipo descompuesto): queda libre para que otra persona termine lo que falta. | `putaway.confirm` |  |  |  | core |
| `putaway.report_full` | El operador avisa que la ubicación sugerida está llena, ocupada o dañada: se sugiere otra y queda registrado. | `putaway.confirm` |  |  |  | core |
| `rack.archive` | Archiva un rack y sus ubicaciones (deben estar vacías). Por ejemplo, al desmontar una bahía. | `location.archive` |  |  |  | core |
| `rack.create` | Da de alta un rack (bahía) con sus medidas, niveles y carga por nivel, y opcionalmente genera sus ubicaciones (pasillo-bahía-nivel-posición) con medidas, altura desde el piso y peso máximo calculados. Si una ubicación ya existe, la liga al rack. | `location.generate` |  |  |  | core |
| `rack.set_load_data` | Captura los datos de la placa del fabricante de un rack: carga por par de largueros (la misma o una por nivel), carga de la bahía, carga por marco, marca y folio de la placa. Las ubicaciones del rack sin peso máximo toman el de su nivel entre sus posiciones. | `rack.set_load_data` |  |  |  | core |
| `receipt.close` | Cierra la recepción y reporta diferencias contra el documento. Si ya llegó todo, cierra el documento; si falta, el documento queda abierto para otra entrega o para cerrarlo con faltante (asn.close_short). | `receipt.close` |  |  |  | core |
| `receipt.correct_line` | Corrige una línea mal recibida (cantidad, artículo, lote, caducidad, serie): revierte lo recibido y, si se indica, recibe lo correcto. Queda como error humano y en la auditoría; nada se borra. | `receipt.receive_line` | sí | sí |  | core |
| `receipt.inspection_decide` | Dictamen de calidad sobre lo retenido: aprobado, rechazado o parcial. Lo rechazado va a dañado o a devolución al proveedor. | `receipt.inspection_decide` |  |  |  | core |
| `receipt.open` | Abre una recepción en un andén: contra ASN, orden de compra, traspaso o ciega. Revisa la cita (tarde, antes, sin cita). | `receipt.open` | sí |  |  | core |
| `receipt.receive_line` | Recibe lo escaneado en el andén (por pieza, caja o tarima con LPN) y crea su tarea de acomodo. Revisa lote, caducidad, vida útil, temperatura, serie, lo dañado y lo que pide el documento; lo dudoso pide aprobación o queda retenido. | `receipt.receive_line` | sí |  |  | core → plugin |
| `receipt.receive_lpn` | Recibe de un escaneo una tarima completa (LPN/SSCC) tal como la anuncia el documento. | `receipt.receive_line` |  |  |  | core → plugin |
| `receipt.receive_unknown` | Recibe algo que no está dado de alta en el maestro: se deja retenido en la ubicación de pendientes y se abre una investigación. | `receipt.receive_line` |  |  |  | core → plugin |
| `receipt.refuse` | Registra mercancía que se rechaza en el andén (no entra al inventario): caducada, dañada, fuera de temperatura, no pedida... | `receipt.receive_line` |  |  |  | core |
| `receipt.release_putaway` | El supervisor revisa la vista previa del acomodo, cambia destinos si quiere y lo libera para que se trabaje. | `receipt.release_putaway` |  |  |  | core |
| `receipt.resolve_discrepancy` | Marca una discrepancia de recepción como atendida, con lo que se hizo (reclamo al proveedor, reetiquetado, etc.). | `receipt.resolve_discrepancy` |  |  |  | core |
| `receipt.resolve_unknown` | Cierra la investigación de un artículo desconocido: lo identifica (ya dado de alta) y lo manda a acomodo, o lo devuelve al proveedor. | `receipt.resolve_unknown` |  |  |  | core |
| `receipt.return_to_vendor` | Saca del almacén lo que calidad rechazó para devolverlo al proveedor. | `receipt.return_to_vendor` |  |  |  | core |
| `receipt.void` | Anula una recepción capturada por error: revierte lo recibido (si sigue en el andén) y cancela sus acomodos. Requiere aprobación. | `receipt.void` | sí | sí |  | core |
| `replenish.confirm` | Confirma una tarea de reabasto (o de movimiento) escaneando el destino. | `replenish.confirm` |  |  |  | core |
| `replenish.generate` | Revisa las ubicaciones de surtido bajo su mínimo y crea tareas de reabasto desde almacenaje. Las que están vacías salen como urgentes. Avisa las que no tienen de dónde reabastecer. | `replenish.generate` |  |  |  | core |
| `replenish.rule_set` | Define mínimo, máximo y (opcional) cantidad por caja de un artículo en una ubicación de surtido. | `replenish.rule_set` |  |  | paso 45: Reglas de reabasto | core |
| `replenish.short` | Reporta que el origen del reabasto no tiene lo esperado: mueve lo que sí hay, cierra la tarea, pide conteo del origen y busca otro origen para lo que falta. | `replenish.short` |  |  |  | core |
| `replenish.urgent` | Reabasto urgente de una ubicación de surtido (por ejemplo quedó vacía al surtir): llena al máximo aunque no haya bajado del mínimo y la tarea sale con prioridad alta. | `replenish.urgent` |  |  |  | core |
| `report.archive` | Archiva un reporte guardado (deja de aparecer; no se borra). | `report.archive` |  |  |  | core |
| `report.save` | Guarda (o actualiza) un reporte armable con nombre y lo comparte con roles. Antes de guardar se valida contra la lista permitida. | `report.save` |  |  |  | core |
| `return.receive` | Recibe una devolución de cliente y decide su destino: reacomodar, cuarentena o dañado. | `return.receive` |  |  |  | core → plugin |
| `rma.cancel` | Cancela una RMA de la que todavía no se ha recibido nada. | `rma.cancel` |  |  |  | core |
| `rma.close` | Cierra una RMA aunque falte mercancía por llegar. No se puede cerrar con piezas sin inspeccionar. Emite el resultado para reembolso. | `rma.close` |  |  |  | core |
| `rma.create` | Autoriza una devolución de cliente (RMA) contra su pedido original: artículos, cantidades y motivo. Fuera del plazo de devolución pide aprobación. | `rma.create` | sí |  |  | core |
| `rma.extend` | Extiende la vigencia de una RMA vencida o por vencer (queda en auditoría quién y por qué). | `rma.extend` |  |  |  | core |
| `rma.inspect` | Decide el destino de piezas devueltas: reacomodar a disponible, reacondicionar (crea trabajo de VAS), devolver al proveedor, destruir (con evidencia y aprobación de otra persona) o dejar en cuarentena. | `rma.inspect` | sí |  |  | core |
| `rma.receive_close` | Termina la recepción de una devolución (la RMA sigue abierta si falta mercancía o inspección). | `rma.receive_close` |  |  |  | core |
| `rma.receive_line` | Recibe una pieza o cantidad devuelta contra la RMA. Valida artículo, cantidad, serie y caducidad; queda en cuarentena hasta inspeccionarla. | `rma.receive_line` |  |  |  | core → plugin |
| `rma.receive_open` | Abre la recepción de una devolución en la mesa o andén de devoluciones, escaneando la RMA. Sin RMA, solo si el almacén lo permite. | `rma.receive_open` |  |  |  | core |
| `role.archive` | Archiva un rol que ya nadie usa. No se puede si todavía tiene usuarios. | `role.upsert` |  | sí |  | core |
| `role.copy` | Crea un rol nuevo copiando los permisos de otro, para ajustarlo después (por ejemplo "Supervisión de turno noche"). | `role.upsert` |  |  |  | core |
| `role.upsert` | Crea o cambia un rol con su lista de permisos. No deja a la organización sin ningún administrador. | `role.upsert` |  |  |  | core |
| `rtv.cancel` | Cancela una devolución a proveedor; si ya se surtió algo, lo regresa a la ubicación indicada con su mismo estado. | `rtv.cancel` |  |  |  | core |
| `rtv.create` | Crea una orden de devolución a proveedor con lo que se le regresa (por defecto se toma de cuarentena, dañado o retenido). | `rtv.create` |  |  |  | core |
| `rtv.pick` | Surte lo que se devuelve al proveedor desde su ubicación (cuarentena, dañado o retenido) a la mesa de embarque. Conserva su estado: nunca se mezcla con disponible. | `rtv.pick` |  |  |  | core → plugin |
| `rtv.ship` | Embarca la devolución al proveedor: saca del almacén lo surtido y emite "rtv.shipped" para que compras reclame la nota de crédito. | `rtv.ship` |  |  |  | core → plugin |
| `rtv.unpick` | Corrige un surtido de RTV equivocado: regresa lo que está en la mesa de embarque a una ubicación, con el mismo estado. | `rtv.unpick` |  |  |  | core |
| `rule.create` | Crea una regla propia (queda como borrador). Lleva condiciones y acciones de un catálogo cerrado; se valida al guardar. | `rule.create` |  |  |  | core |
| `rule.create_from_template` | Crea una regla propia desde una plantilla (por ejemplo "nada de químicos sobre alimentos"). Queda como borrador para revisarla y simularla. | `rule.create` |  |  |  | core |
| `rule.revert` | Regresa una regla a una versión anterior en un paso. No borra nada: guarda una versión nueva igual a la elegida. | `rule.revert` | sí |  |  | core |
| `rule.set_status` | Cambia el estado de una regla: en prueba (solo avisa lo que haría), activa, pausada, archivada o de vuelta a borrador. Activar una regla que bloquea puede pedir aprobación de otra persona. | `rule.set_status` | sí |  |  | core |
| `rule.simulate` | Prueba una regla sin activarla: contra un caso escrito a mano y/o contra datos reales (últimos movimientos, comandos, recepciones, pedidos abiertos o tareas abiertas). Dice a quién afectaría y qué cambiaría. Deshace todo al final; no cambia nada. | `rule.simulate` |  |  |  | core |
| `rule.update` | Cambia una regla propia. Cada cambio guarda una versión nueva; la anterior queda para regresar a ella. Si la regla está activa y bloquea, puede pedir aprobación. | `rule.update` | sí |  |  | core |
| `safety_exception.grant` | Un supervisor autoriza, con motivo, que una norma de seguridad de política (pesados arriba por altura o por nivel, alto de estiba, datos faltantes) no detenga movimientos a una ubicación: para un artículo o cualquiera, por unas horas y un número de usos. Los límites físicos (carga del rack, peso o volumen de la ubicación, que no quepa, peso por altura del equipo) no tienen excepción. | `safety_exception.grant` |  |  |  | core |
| `safety_exception.revoke` | Retira una excepción de seguridad antes de que venza o se use. Queda en la auditoría con su motivo. | `safety_exception.revoke` |  |  |  | core |
| `security_alert.resolve` | Marca una alerta de seguridad como revisada. | `security_alert.resolve` |  |  |  | core |
| `setting.clear` | Quita un ajuste de un nivel para que vuelva a heredar del nivel superior. | `setting.clear` |  |  |  | core |
| `setting.revert` | Regresa un ajuste al valor que tenía antes de un cambio del historial. El regreso también queda auditado. | `setting.set` |  |  |  | core |
| `setting.set` | Fija un ajuste en un nivel (organización, almacén, zona, ubicación, clase, artículo o dueño). | `setting.set` |  |  |  | core |
| `shipment.ship` | Embarca pedidos surtidos: saca el inventario del almacén y avisa por evento (por ejemplo EDI 945). | `shipment.ship` |  |  |  | core → plugin |
| `storage_group.archive` | Archiva un grupo: deja de aplicar en reglas, restricciones y herencias (quedan en el historial). | `storage_group.create` |  |  |  | core |
| `storage_group.assign` | Pone un grupo a un artículo, clase o familia (lo heredan los de abajo), o con mode=exclude se lo quita a un nivel que lo heredaría. | `storage_group.assign` |  |  | paso 43: Grupos de almacenamiento (asignación) | core |
| `storage_group.create` | Crea un grupo de almacenamiento (seco, húmedo, alérgeno, químico...) con sus zonas preferidas de acomodo. | `storage_group.create` |  |  | paso 18: Grupos de almacenamiento | core |
| `storage_group.restrict` | Restringe una zona o ubicación por grupo: only = solo acepta artículos de estos grupos (por ejemplo el lado seco de una repisa), deny = no acepta artículos de este grupo. Aplica a todo movimiento y al acomodo sugerido. | `storage_group.restrict` |  |  | paso 45: Restricciones de grupos por zona o ubicación | core |
| `storage_group.rule_clear` | Quita una regla de compatibilidad entre dos grupos en un ámbito; vuelve a aplicar la del ámbito más general, si hay. | `storage_group.rule_set` |  |  |  | core |
| `storage_group.rule_set` | Fija la compatibilidad entre dos grupos: none (permitido), location (no en la misma ubicación), adjacent (ni contiguas), aisle (no en el mismo pasillo), zone (no en la misma zona) o below (el grupo A siempre abajo del B). Puede ser de toda la organización, de un almacén o de una zona; gana la más específica. | `storage_group.rule_set` |  |  | paso 44: Matriz de compatibilidad de grupos | core |
| `storage_group.unassign` | Quita la asignación (o la exclusión) de un grupo en un artículo, clase o familia; vuelve a heredar del nivel de arriba. | `storage_group.assign` |  |  |  | core |
| `storage_group.unrestrict` | Quita la restricción de un grupo en una zona o ubicación. | `storage_group.restrict` |  |  |  | core |
| `storage_group.update` | Cambia nombre, categoría, descripción o zonas preferidas de un grupo. | `storage_group.create` |  |  |  | core |
| `task.assign` | Asigna una tarea a una persona. | `task.assign` |  |  |  | core → plugin |
| `task.cancel` | Cancela una tarea abierta (no mueve inventario). | `task.cancel` |  |  |  | core |
| `task.claim` | Tomas una tarea: queda asignada a ti. | `task.claim` |  |  |  | core → plugin |
| `task.next` | Te da tu siguiente tarea: la que ya tienes o la siguiente libre en orden de prioridad y recorrido, ya asignada a ti. Dos personas nunca reciben la misma (para muchos operadores a la vez). | `task.claim` |  |  |  | core |
| `task.release` | Sueltas una tarea para que la tome alguien más. | `task.release` |  |  |  | core |
| `user.archive` | Desactiva un usuario y cierra sus sesiones. Requiere aprobación. | `user.archive` | sí | sí |  | core |
| `user.create` | Crea un usuario con sus roles y su alcance (almacenes y dueños). | `user.create` |  |  |  | core |
| `user.reset_password` | Asigna una contraseña temporal; el usuario debe cambiarla al entrar. | `user.reset_password` |  |  |  | core |
| `user.set_language` | Fija el idioma de una persona (null = que siga el de la plataforma). Con bloquear = true, ella ya no lo puede cambiar. | `user.set_language` |  |  |  | core |
| `user.set_roles` | Reemplaza los roles de un usuario. | `user.set_roles` |  |  |  | core |
| `user.set_scope` | Define a qué almacenes y dueños tiene acceso un usuario. | `user.set_scope` |  |  |  | core |
| `user.unfreeze` | Libera un usuario congelado por seguridad, después de revisar la alerta. | `user.unfreeze` |  |  |  | core |
| `vas.apply_defaults` | Agrega a un pedido los servicios de valor agregado que su cliente pide siempre (ajuste vas.order_defaults). | `vas.apply_defaults` |  |  |  | core |
| `vas.instruction_add` | Agrega un servicio de valor agregado a un pedido o a una de sus líneas (etiquetar, re-etiquetar, envolver para regalo, ensamble ligero). Bloquea el empaque hasta terminarlo. | `vas.instruction_add` |  |  |  | core |
| `vas.task_cancel` | Cancela una tarea de VAS (por ejemplo, el cliente ya no la quiere). Un reacondicionado no se cancela: se termina con su resultado. | `vas.task_cancel` |  |  |  | core |
| `vas.task_complete` | Registra lo terminado de una tarea de VAS. En un pedido solo se puede hacer VAS de lo ya surtido. Al reacondicionar, indica si queda apta (restock) o no (scrap). | `vas.task_complete` |  |  |  | core |
| `vas.task_start` | Tomas una tarea de VAS: queda asignada a ti y en proceso. | `vas.task_start` |  |  |  | core |
| `view_pref.archive` | Archiva una vista guardada (deja de aparecer; no se borra). Las de un rol solo las archiva administración. | `me.view_pref` |  |  |  | core |
| `view_pref.save` | Guarda (o actualiza) una vista de una tabla: columnas visibles y su orden, filtros, búsqueda y orden, con nombre. Con roleCode la guarda para un rol (solo administración); con isDefault queda como la que se abre al entrar. | `me.view_pref` |  |  |  | core |
| `warehouse.archive` | Archiva un almacén vacío. Siempre requiere aprobación de otra persona. | `warehouse.archive` | sí | sí |  | core |
| `warehouse.create` | Crea un almacén. | `warehouse.create` |  |  | paso 10: Almacenes | core |
| `warehouse.dimensions_set` | Registra las medidas de la nave: largo, ancho, altura libre, superficie útil y resistencia del piso. | `warehouse.update` |  |  |  | core |
| `warehouse.update` | Cambia nombre, zona horaria o dirección de un almacén. | `warehouse.update` |  |  |  | core |
| `wave.cancel` | Cancela o desarma una ola: libera reservas, cancela sus tareas pendientes, regresa lo ya surtido con tareas de reacomodo y deja los pedidos libres para otra ola. | `wave.cancel` |  |  |  | core |
| `wave.plan` | Agrupa pedidos abiertos en una ola según criterios o una plantilla de ola. Para ver antes qué saldría, usa wave.preview. | `wave.plan` |  |  |  | core |
| `wave.preview` | Vista previa de una ola antes de liberarla: pedidos, líneas, unidades, faltantes previstos y tareas por zona. Simula la planeación y la liberación y deshace todo; no cambia nada. | `wave.preview` |  |  |  | core |
| `wave.release` | Libera una ola: asigna inventario y crea las tareas de surtido en orden de recorrido. Si la ola pide reabasto previo, primero crea las tareas de reabasto y espera a que se terminen. | `wave.release` |  |  |  | core |
| `wave.template_set` | Crea o actualiza una plantilla de ola: criterios guardados (dueño, cliente, transportista, prioridad, días, hora de corte), método y ubicación de preparación. | `wave.template_set` |  |  |  | core |
| `webhook.deactivate` | Deja de mandar los avisos de una suscripción. | `webhook.deactivate` |  |  |  | core |
| `webhook.subscribe` | Avisa a un sistema externo cuando pasa algo (por ejemplo order.shipped). Los avisos van firmados. | `webhook.subscribe` |  |  |  | core |
| `yard.area_create` | Crea un área del patio: entrada, salida, estacionamiento, vacíos o lavado. | `yard.area_create` |  |  |  | core |
| `yard.check_in` | Entrada por caseta: registra el equipo, operador, placas y sello; lo enlaza con su cita (que queda activa) y le asigna cajón. Si algo no cuadra (sin cita, fuera de horario, sello distinto) queda en espera o retenido según los ajustes. | `yard.check_in` |  |  |  | core |
| `yard.check_out` | Salida por caseta. Un equipo cargado solo sale con su carga cerrada y el sello registrado (el leído debe coincidir); un vacío sale sin sello. No sale si está retenido o si su cita sigue activa. | `yard.check_out` |  |  |  | core |
| `yard.correct_location` | Corrige dónde está un equipo cuando el sistema lo tiene en otro lado (error de captura o movimiento no registrado). Queda en bitácora con motivo. | `yard.correct_location` |  |  |  | core |
| `yard.door_block` | Bloquea una puerta (rampa dañada, limpieza, mantenimiento). Cancela los movimientos que iban hacia ella. | `yard.door_block` |  |  |  | core |
| `yard.door_set` | Da de alta o cambia una puerta de andén: dirección (entrada, salida o ambas) y si es refrigerada. La puerta es una ubicación de andén existente. | `yard.door_set` |  |  |  | core |
| `yard.door_unblock` | Libera una puerta bloqueada. | `yard.door_unblock` |  |  |  | core |
| `yard.hold` | Retiene un equipo (inspección, documentos, sello dudoso): no va a puerta ni sale hasta que lo liberen. | `yard.hold` |  |  |  | core |
| `yard.load_update` | Enlace con la carga del camión: el módulo de cargas avisa el número de carga y si está abierta (loading) o cerrada (closed). Al cerrarse, el equipo queda cargado. | `yard.load_update` |  |  |  | core |
| `yard.mark_no_shows` | Marca como "no se presentó" las citas pendientes cuya hora más la tolerancia ya pasó (para correr al final de cada turno o por un trabajo programado). | `yard.mark_no_shows` |  |  |  | core |
| `yard.move_cancel` | Cancela un movimiento pendiente y libera el destino reservado. | `yard.move_cancel` |  |  |  | core |
| `yard.move_claim` | El patiero toma un movimiento: queda asignado a él y empieza a contar su tiempo. | `yard.move_claim` |  |  |  | core |
| `yard.move_confirm` | El patiero confirma un movimiento escaneando el equipo, dónde lo recogió y dónde lo dejó. Rechaza puertas ocupadas o bloqueadas; si el destino no es el de la tarea pide motivo. | `yard.move_confirm` |  |  |  | core |
| `yard.move_release` | El patiero suelta un movimiento para que lo tome alguien más. | `yard.move_release` |  |  |  | core |
| `yard.move_request` | Crea una tarea para el patiero: mover un equipo a una puerta o a un cajón. Con toDoorCode="auto" sugiere la puerta libre adecuada (dirección, refrigerada, la de su cita). | `yard.move_request` |  |  |  | core |
| `yard.release` | Libera un equipo en espera o retenido (por ejemplo, después de revisar el sello) para que pueda ir a una puerta. | `yard.release` |  |  |  | core |
| `yard.seal_record` | Registra el sello: verify = compara el que se lee con el registrado (si no coincide, retiene); apply = sello nuevo al terminar de cargar; remove = se cortó para descargar; broken = llegó roto (retiene). | `yard.seal_record` |  |  |  | core |
| `yard.set_load_state` | Cambia si el equipo está cargado o vacío (por ejemplo, al terminar de descargar). | `yard.set_load_state` |  |  |  | core |
| `yard.slot_archive` | Archiva un cajón del patio. No se puede si tiene equipo o un movimiento hacia él. | `yard.slot_archive` |  |  |  | core |
| `yard.slot_create` | Crea cajones en un área del patio (uno o varios códigos). Un cajón no puede llamarse igual que una ubicación del almacén. | `yard.slot_create` |  |  |  | core |
| `zone.create` | Crea una zona dentro de un almacén. | `zone.create` |  |  | paso 20: Zonas | core |

## Consultas (solo lectura)

| Consulta | Qué devuelve | Permiso |
|---|---|---|
| `mapping.test` | Prueba un mapeo contra un mensaje de ejemplo y muestra la entrada que recibiría el comando. No guarda nada. | `mapping.publish` |
| `me.device_input` | Lo que tus equipos (escáner de anillo, báscula, lector RFID) le mandaron a tu pistola en los últimos minutos, después del último id que ya viste. | `me.device_input` |
| `report.run` | Corre un reporte armable (guardado o al vuelo) y devuelve sus filas. Solo lectura, con límite de filas y de tiempo. | `report.run` |
| `view.abc` | Clasificación ABC de artículos por unidades surtidas. | `view.abc` |
| `view.adjust_reasons` | Catálogo de motivos de ajuste (los del almacén sustituyen a los de la organización). | `view.adjust_reasons` |
| `view.adjustments` | Ajustes y diferencias de conteo con motivo, categoría y valor. Los ajustes revertidos por error se marcan y no cuentan en el neto. | `view.adjustments` |
| `view.ai_chat_log` | Bitácora del asistente: preguntas, herramientas usadas, propuestas, confirmaciones, resultados y bloqueos (lo que el servidor frenó). Sin el permiso de auditoría solo ves lo tuyo. | `view.ai_chat_log` |
| `view.anomalies` | Señala ajustes fuera de lo normal por persona y ubicación (más de 3 desviaciones del promedio). | `report.anomalies` |
| `view.api_keys` | Llaves de API (sin el secreto). | `view.api_keys` |
| `view.approvals` | Solicitudes de aprobación dentro de tu alcance (almacenes y dueños), más las que tú pediste. | `view.approvals` |
| `view.asn` | Detalle de un documento esperado. | `view.asn` |
| `view.asns` | Documentos esperados (ASN, órdenes de compra, traspasos) con avance de recepción. | `view.asns` |
| `view.audit` | Bitácora de auditoría. | `view.audit` |
| `view.billing` | Resumen de cargos por cliente y concepto en un periodo (para facturar o revisar). | `billing.run` |
| `view.carton_types` | Catálogo de tipos de contenedor: cajas, totes, jaulas, tarimas y contenedores, con medidas, pesos y de dónde salen. | `view.carton_types` |
| `view.command_texts` | Etiquetas, descripciones y ayudas propias de los comandos (las que cambió la organización desde pantalla), con su versión. | `me.view` |
| `view.consolidation` | Sugiere consolidar: el mismo artículo, lote y dueño repartido en varias ubicaciones de almacenaje con poco inventario. Propone pasar la de menos a la de más, si cabe. | `view.consolidation` |
| `view.count_accuracy` | Exactitud de inventario (IRA): renglones contados exactos sobre renglones contados, exactitud en unidades y en valor, por almacén, zona o persona que contó. | `view.count_accuracy` |
| `view.count_calendar` | Calendario del programa de conteo: clase ABC de cada artículo, último conteo, próxima fecha y si ya toca. | `view.count_calendar` |
| `view.count_plans` | Planes de conteo con su avance, diferencias y si congelan ubicaciones. | `view.count_plans` |
| `view.count_results` | Resultados de un plan de conteo. | `view.count_results` |
| `view.count_review` | Diferencias de conteo por aprobar en el almacén, con su valor. | `view.count_review` |
| `view.count_task` | Qué contar en una tarea de conteo. Si el conteo no es ciego, también lo que dice el sistema. | `count.submit` |
| `view.crossdock_opportunities` | Mercancía recién recibida (en acomodo pendiente) que ya tiene un pedido esperando. | `crossdock.direct` |
| `view.custom_field_check` | Prueba un valor contra la definición de un campo sin guardar nada (para la pantalla y la plantilla de migración). | `view.custom_fields` |
| `view.custom_fields` | Campos personalizados definidos, por entidad, con cuántos registros tienen valor. | `view.custom_fields` |
| `view.custom_values` | Valores de los campos personalizados de un registro. | `view.custom_fields` |
| `view.device_activity` | Bitácora de equipos: cada evento recibido y cada orden (en cola, enviada, confirmada, vencida), con su resultado. La más reciente primero. | `device.view` |
| `view.device_command` | Estado de una orden a un equipo (en cola, enviada, confirmada, fallida, vencida) y su motivo. | `device.view` |
| `view.device_exceptions` | Excepciones de equipos para atender: desvíos fallidos en el sorter, órdenes sin confirmar, robots con error. | `device.view` |
| `view.devices` | Equipos registrados con su estado, última señal, último peso, órdenes pendientes y excepciones abiertas. Nunca muestra tokens. | `device.view` |
| `view.disposals` | Destrucciones de inventario con su evidencia y aprobación. | `view.disposals` |
| `view.dock_schedule` | Agenda de andenes de un día. | `view.dock_schedule` |
| `view.endpoints` | Sistemas externos registrados. | `view.endpoints` |
| `view.environment_compare` | Compara un paquete de configuración contra este ambiente: nuevo, cambiado (antes y después), solo en destino y conflictos. Sin ensayo; la ruta POST /api/environment/compare y `pnpm entorno:comparar` además ensayan cada cambio. | `environment.compare` |
| `view.environment_export` | Configuración y datos maestros de este ambiente como paquete por código (sin ids, tokens ni datos personales) para llevarla a otro ambiente. Secciones: roles, duenos, clases, familias, tipos_ubicacion, almacenes, zonas, ubicaciones, articulos, grupos_almacenaje, grupos_asignaciones, compatibilidad, campos_personalizados, ajustes, reglas_propias, plantillas_ola, equipos, vistas_por_rol, disenos. | `environment.export` |
| `view.errors` | Errores recientes agrupados por huella (mismo error, mismo lugar): cuántas veces, primera y última vez, código de rastreo de ejemplo, comando o pantalla, usuario y mensaje. | `support.view` |
| `view.flow_catalog` | Lo que el Diseñador de flujos puede usar: comandos que se pueden llamar desde la pistola con sus campos, flujos de fábrica de los que se puede partir y reglas propias con su punto de enganche. | `view.flows` |
| `view.flow_doc` | Documentación del flujo que corre hoy en la pistola (organización o almacén): pantallas, notas y diagrama Mermaid generado con el mismo motor. | `view.flows` |
| `view.flow_versions` | Historial de versiones de un flujo de la pistola en un nivel (organización o almacén): estado, quién y cuándo, nota y avisos. | `view.flows` |
| `view.flows` | Flujos de la pistola para el Diseñador: de dónde sale cada uno (fábrica, organización o almacén), su versión publicada, si hay un borrador más nuevo y su definición editable. | `view.flows` |
| `view.forecast` | Pronóstico de demanda diaria por artículo (suavizamiento exponencial) y punto de reorden sugerido. | `report.forecast` |
| `view.hazard_incompatibilities` | Tabla de segregación de materiales peligrosos. | `view.items` |
| `view.holds` | Retenciones activas (o todas) con lo que retienen y quién las puso o liberó. | `view.holds` |
| `view.import_batches` | Lotes de migración con sus conteos. | `import.create` |
| `view.import_column_maps` | Mapeos de columnas guardados (la última versión de cada uno). | `import.create` |
| `view.import_plan` | Orden recomendado de carga y columnas de cada plantilla. | `import.create` |
| `view.import_reconciliation` | Conciliación de una carga de inventario: lo que decía el archivo contra lo que quedó en el sistema, por artículo y ubicación. | `import.create` |
| `view.import_rows` | Filas de un lote, con su error si lo hay. | `import.create` |
| `view.inbox` | Mensajes recibidos con su estado, para revisar y reprocesar. | `view.inbox` |
| `view.inbox_message` | Detalle de un mensaje: cuerpo original, entrada traducida y resultado. | `view.inbox_message` |
| `view.inspections` | Inspecciones de calidad de entradas. | `view.inspections` |
| `view.inventory` | Saldos de inventario con filtros. | `view.inventory` |
| `view.item_classes` | Clases de artículo con su clase padre. | `view.item_classes` |
| `view.item_families` | Departamentos, familias y subfamilias con su padre y cuántos artículos tienen. | `view.item_families` |
| `view.item_packaging` | Jerarquía de empaque de un artículo: unidades, factores, medidas, peso y códigos de barras por nivel. | `view.items` |
| `view.item_storage_profile` | Por qué un artículo se guarda donde se guarda: familia, clase, grupos efectivos (y de dónde los hereda), preferencias de acomodo y rotación. | `view.items` |
| `view.items` | Catálogo de artículos. | `view.items` |
| `view.kit_boms` | Listas de materiales vigentes de los kits. | `view.kit_boms` |
| `view.kpis` | Indicadores del almacén: cumplimiento, a tiempo, exactitud de inventario, tiempo de andén a ubicación y mermas. | `report.kpis` |
| `view.label` | Etiqueta de una caja en ZPL (impresoras Zebra) o datos para imprimir en PDF desde el navegador. | `view.label` |
| `view.labor_indirect` | Registros de tiempo indirecto de un periodo, con motivo y minutos. | `view.labor_indirect` |
| `view.labor_performance` | Rendimiento por persona y turno: tiempo estándar ganado contra tiempo real trabajado (%), tiempo indirecto por motivo y tiempo sin registrar. | `report.labor` |
| `view.labor_standards` | Estándares de labor vigentes (o también los anteriores) de un almacén. | `view.labor_standards` |
| `view.load` | Detalle de una carga: paradas, pedidos, contenedores (subidos o pendientes), peso y capacidad. | `view.load` |
| `view.load_documents` | Documentos de la carga para imprimir: manifiesto, carta porte / bill of lading y lista de carga para el montacarguista (HTML y texto). | `view.load_documents` |
| `view.loads` | Cargas de un almacén con su avance de carga. | `view.loads` |
| `view.location_detail` | Todo de una ubicación: atributos, ocupación por unidades, peso, volumen y tarimas, contenido, bloqueos y slots. | `view.locations` |
| `view.location_generate_preview` | Vista previa de una generación por rangos: cuántas ubicaciones, ejemplos de código y cuáles ya existen. | `location.generate` |
| `view.location_locks` | Bloqueos activos de un almacén con motivo, quién y cuándo. | `view.locations` |
| `view.location_safety` | Revisa, sin mover nada, si una cantidad de un artículo puede entrar a una ubicación con todas las reglas (capacidad, carga del rack y normas de seguridad). Dice qué unidad física entra (pieza, caja o tarima y sus medidas), la altura y el nivel de la ubicación, la regla que la rechaza (si hay), si admite excepción y los avisos de datos faltantes. | `view.location_safety` |
| `view.location_tree` | Jerarquía de un almacén: zonas y pasillos con cuántas ubicaciones tienen, cuántas ocupadas y cuántas bloqueadas. | `view.locations` |
| `view.locations` | Ubicaciones de un almacén con su ocupación, atributos y bloqueos. | `view.locations` |
| `view.lookup` | Dice qué es un código escaneado: ubicación, artículo, lote o LPN. | `view.lookup` |
| `view.lpn` | Árbol de un LPN: de qué LPN forma parte, qué trae adentro (cada nivel con su detalle por artículo, lote, caducidad, serie, dueño y cantidad), cuánto mide y pesa, y su historia (estructura y movimientos de inventario). | `view.lpn` |
| `view.lpn_label` | Etiqueta de un LPN en ZPL y su vista previa (SVG) para imprimir desde el navegador. | `view.lpn_label` |
| `view.lpns` | Lista de LPN de un almacén: por ubicación, estado, tipo o parte del código, con cuántas piezas y LPN trae cada uno. | `view.lpns` |
| `view.macro_versions` | Historial de versiones de un comando compuesto (macro). | `view.flows` |
| `view.macros` | Comandos compuestos (macros): versión publicada, último borrador, definición, parámetros que piden y permisos que necesita quien los corre. | `view.flows` |
| `view.mapping_diff` | Diferencias entre dos versiones de un mapeo: qué campos se agregaron, quitaron o cambiaron. | `view.mapping_diff` |
| `view.mappings` | Mapeos publicados por endpoint y tipo de mensaje. | `view.mappings` |
| `view.me` | Tu usuario, permisos y alcance. | `me.view` |
| `view.movements` | Libro de movimientos, con las correcciones ligadas a su original. | `view.movements` |
| `view.my_accessibility` | Tus preferencias de accesibilidad y los tiempos de sesión de tu organización. | `me.view` |
| `view.my_command_failures` | Tus propios comandos que fallaron en los últimos 7 días (sin su entrada: puede traer datos sensibles). Con traceId, solo los de ese código de rastreo. | `me.view` |
| `view.my_labor` | Tu propio rendimiento por turno (cada quien ve solo lo suyo). | `me.labor` |
| `view.my_tasks` | Tareas que tienes asignadas o que puedes tomar, en orden de recorrido. | `view.my_tasks` |
| `view.order` | Detalle de un pedido con líneas, asignaciones y cajas. | `view.order` |
| `view.orders` | Pedidos de salida con su avance. | `view.orders` |
| `view.owners` | Dueños de inventario. | `view.owners` |
| `view.packing_list` | Lista de empaque de un pedido (para imprimir): cajas, tarimas y su contenido con lotes y series. | `view.packing_list` |
| `view.pallet_pattern` | Patrón de tarima de un artículo sobre un tipo de tarima: cajas por cama (TI), camas (HI), piezas por tarima completa, altura y peso, recortado por la altura y el peso máximos y por lo que aguanta la caja encima. | `view.pallet_pattern` |
| `view.pallet_plan` | Propuesta de armado de tarimas de salida para uno o varios pedidos (una parada): tarimas completas por artículo con su TI×HI y tarimas mixtas con lo pesado abajo y lo frágil arriba, contra los límites del tipo de tarima, del almacén y del cliente. | `view.pallet_plan` |
| `view.partners` | Proveedores, clientes y transportistas. | `view.partners` |
| `view.permission_catalog` | Todos los permisos (comandos y consultas) agrupados por proceso, con su descripción, para armar roles. | `view.roles` |
| `view.process_versions` | Historial de versiones de un proceso del sistema en un nivel (organización o almacén): estado, quién y cuándo, nota y avisos. | `view.processes` |
| `view.processes` | Procesos del sistema para el diseñador: de dónde sale cada uno (fábrica, organización o almacén), su versión publicada, si hay un borrador más nuevo, su definición editable, el catálogo de fábrica (qué es obligatorio, el orden mínimo y qué tiene efecto real) y la documentación con su diagrama. | `view.processes` |
| `view.productivity` | Productividad por persona: tareas, unidades y minutos promedio por tarea. | `report.productivity` |
| `view.putaway_preview` | Vista previa del acomodo: a dónde iría cada cosa de una recepción (o de un documento antes de recibirlo) y por qué. | `view.putaway_preview` |
| `view.putaway_suggestion` | Sugiere ubicación para acomodar un artículo y explica por qué. | `view.putaway_suggestion` |
| `view.receipt` | Detalle de una recepción con sus líneas, inspecciones y tareas de acomodo. | `view.receipt` |
| `view.receipt_discrepancies` | Discrepancias e investigaciones de recepción (faltantes, sobrantes, rechazos, desconocidos, dañados, llegadas). | `view.receipt_discrepancies` |
| `view.receipts` | Recepciones del almacén. | `view.receipts` |
| `view.receiving_board` | Tablero del supervisor de recepción: recepciones abiertas, documentos pendientes, discrepancias, inspecciones y acomodo. | `view.receiving_board` |
| `view.replenish_rules` | Reglas de reabasto con saldo actual, lo pendiente en tareas y si está bajo el mínimo. | `view.replenish_rules` |
| `view.report_sources` | Fuentes de los reportes armables con sus columnas (incluidos los campos personalizados), operadores de filtro y totales. | `report.run` |
| `view.reports` | Reportes guardados que puedes usar: los tuyos y los compartidos con tus roles. | `report.run` |
| `view.return_pending` | Piezas devueltas que esperan inspección, con sus banderas (vencido, dañado, serie desconocida). | `view.return_pending` |
| `view.rf_flows` | Pantallas RF disponibles para ti: el diseño publicado de tu almacén o de la organización y, si no hay, el de fábrica con su variante de Personalizar. | `me.view` |
| `view.rf_scan` | Qué se sabe del artículo recién escaneado en la pistola: si maneja lote, caducidad, serie, peso variable o temperatura, y (con receiptId) cuánto falta recibir de él en el ASN. Sirve para no preguntar pasos que no aplican. | `view.lookup` |
| `view.rf_speed` | Atajos de velocidad de la pistola RF vigentes en tu almacén (qué pasos se saltan solos). | `me.view` |
| `view.rma` | Detalle de una RMA: líneas autorizadas, lo recibido, inspecciones y resultado. | `view.rma` |
| `view.rmas` | Devoluciones de cliente (RMA) con su avance de recepción e inspección. | `view.rmas` |
| `view.role_users` | Usuarios que tienen un rol. | `view.roles` |
| `view.roles` | Roles y permisos. | `view.roles` |
| `view.rotation_overrides` | Bitácora de lotes surtidos o asignados fuera de la rotación configurada, con motivo y quién lo autorizó. | `view.rotation_overrides` |
| `view.rtvs` | Órdenes de devolución a proveedor con su avance. | `view.rtvs` |
| `view.rule` | Detalle de una regla propia: definición vigente, versiones y lo último que hizo. | `view.rule` |
| `view.rule_catalog` | Catálogo del lenguaje de reglas: puntos de enganche, campos con sus operadores, acciones y plantillas. Lo usa el editor guiado. | `view.rule_catalog` |
| `view.rule_events` | Bitácora de las reglas propias: avisos, bloqueos, lo que habría hecho una regla en prueba, fallas al evaluarse y datos capturados. | `view.rule_events` |
| `view.rules` | Reglas propias con su estado, versión, alcance y lo que han hecho en los últimos 7 días. Incluye las reglas escritas en código (solo lectura). | `view.rules` |
| `view.safety_exceptions` | Excepciones de seguridad de un almacén: quién las autorizó, por qué, cuántas veces se usaron y si siguen vigentes. | `view.safety_exceptions` |
| `view.security_activity` | Actividad sensible de los últimos minutos contra sus umbrales de alerta (ajustes, archivados, permisos, exportaciones, entradas fallidas). | `view.security_activity` |
| `view.security_alerts` | Alertas de seguridad. | `view.security_alerts` |
| `view.setting_history` | Historial de cambios de un ajuste en un nivel: quién, cuándo, valor anterior y nuevo. | `view.settings` |
| `view.settings` | Lista los ajustes disponibles con su valor resuelto para un contexto y de qué nivel sale. | `view.settings` |
| `view.slotting` | Sugiere qué artículos acercar: lo que más se surte debe quedar en las ubicaciones más cercanas. | `report.slotting` |
| `view.station_weight` | Último peso de una báscula (por ejemplo la de la mesa de empaque o de la recepción por peso), en kg, y si estaba estable. | `view.station_weight` |
| `view.storage_conflicts` | Inventario que hoy no cumple las restricciones de grupos o la matriz de compatibilidad (por ejemplo después de cambiar una regla). | `view.storage_groups` |
| `view.storage_group_matrix` | Matriz de compatibilidad entre grupos: la regla efectiva de cada par para un almacén o zona, y de qué ámbito sale. | `view.storage_groups` |
| `view.storage_group_members` | A qué artículos, clases y familias está asignado (o excluido) un grupo. | `view.storage_groups` |
| `view.storage_group_restrictions` | Qué grupos acepta (solo) o rechaza cada zona, ubicación y compartimento del almacén. | `view.storage_groups` |
| `view.storage_groups` | Grupos de almacenamiento con su categoría, zonas preferidas y a cuántos artículos, clases y familias se asignan. | `view.storage_groups` |
| `view.substitutes` | Sustitutos permitidos por artículo (y cliente). | `view.substitutes` |
| `view.tasks` | Tareas de un almacén. | `view.tasks` |
| `view.theme` | Tema visual vigente y, si hay, el paquete de tema (variables y CSS) en "paquete". | `me.view` |
| `view.trace` | Todo lo de un código de rastreo: comandos, fallas, eventos, trabajos y errores, y los pasos medidos con su tiempo. Acepta el código completo o sus primeros 8 caracteres. | `support.view` |
| `view.transfer` | Detalle de un traspaso por línea. | `view.transfer` |
| `view.transfers` | Traspasos donde el almacén es origen o destino, con unidades enviadas, recibidas y en tránsito. | `view.transfers` |
| `view.users` | Usuarios, roles y estado de seguridad. | `view.users` |
| `view.vas_tasks` | Tareas de servicios de valor agregado (VAS) con su pedido y avance. | `view.vas_tasks` |
| `view.view_prefs` | Tus vistas guardadas de las tablas de la app (columnas, filtros, orden) y las de tus roles, con cuál se abre por defecto en cada tabla. | `me.view` |
| `view.warehouse_layout` | Medidas de la nave, pasillos y racks del almacén, con cuántas ubicaciones tiene cada rack. | `view.locations` |
| `view.warehouse_occupancy` | Ocupación de las ubicaciones de almacenaje por posición (ocupadas contra totales) y por volumen (m³ usados contra capacidad), agrupada por zona, pasillo o rack. Las ubicaciones divididas cuentan por sus compartimentos. | `view.locations` |
| `view.warehouses` | Almacenes a tu alcance. | `view.warehouses` |
| `view.wave_detail` | Detalle de una ola: pedidos, faltantes, tareas por zona y excepciones de surtido. | `view.wave_detail` |
| `view.wave_templates` | Plantillas de ola de un almacén. | `view.wave_templates` |
| `view.waves` | Olas de surtido con avance. | `view.waves` |
| `view.webhooks` | Suscripciones de avisos y sus últimas entregas. | `view.webhooks` |
| `view.work_order` | Detalle de una orden de armado: componentes requeridos, en estación, consumidos y regresados. | `view.work_order` |
| `view.work_orders` | Órdenes de armado y desarmado de kits con su avance. | `view.work_orders` |
| `view.yard` | Mapa del patio: áreas con sus cajones, puertas con su estado (libre, ocupada, reservada, bloqueada) y lo que está en caseta. | `view.yard` |
| `view.yard_alerts` | Alertas del patio: estancia larga, detención corriendo, citas que no llegaron, retenidos y en espera, equipo equivocado en la puerta, equipo en una puerta distinta a la de su cita, cita terminada con el equipo aún en la puerta y puertas bloqueadas con equipo. | `view.yard_alerts` |
| `view.yard_equipment` | Equipo en el patio (o también el que ya salió) con estancia, tiempo libre y minutos de detención. | `view.yard_equipment` |
| `view.yard_history` | Bitácora del patio: llegada, movimientos, sellos, retenciones y salida de un equipo (o de todo el patio). | `view.yard_history` |
| `view.yard_moves` | Movimientos del patio: pendientes (por prioridad) o terminados recientes. | `view.yard_moves` |
| `view.yard_my_moves` | Movimientos que el patiero tiene o puede tomar, en el formato de tareas de la pantalla RF. | `yard.move_confirm` |
| `view.zones` | Zonas de un almacén. | `view.zones` |
