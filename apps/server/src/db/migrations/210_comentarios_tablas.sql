-- Descripción de cada tabla (COMMENT ON TABLE).
--
-- La referencia de la base (docs/referencia/base-de-datos.md) se genera
-- leyendo la base ya migrada; estas descripciones son las que aparecen ahí y
-- en cualquier herramienta que lea el catálogo de Postgres (psql \dt+,
-- DBeaver, pgAdmin). Solo cambia metadatos: no toca datos ni permisos.
-- Para una tabla nueva, agrega su COMMENT ON TABLE en la misma migración.

-- ---------- Organización, almacén y ubicaciones ----------
COMMENT ON TABLE wms.organization IS 'Cada empresa que usa la instalación. Todas las tablas llevan org_id y la seguridad por filas (RLS) separa una de otra.';
COMMENT ON TABLE wms.warehouse IS 'Almacenes o CEDIS de la organización.';
COMMENT ON TABLE wms.zone IS 'Zonas de un almacén (recepción, rack, piso, embarque, frío...).';
COMMENT ON TABLE wms.location_type IS 'Tipos de ubicación con su capacidad y medidas (rack selectivo, piso, entrepaño...).';
COMMENT ON TABLE wms.location IS 'Ubicaciones físicas donde vive el inventario, con su zona, tipo, orden de recorrido y estado.';
COMMENT ON TABLE wms.location_lock IS 'Bloqueos de una ubicación (conteo, daño, mantenimiento) con quién, cuándo y por qué.';
COMMENT ON TABLE wms.location_slot IS 'Slot fijo: ubicación dedicada a un artículo, con mínimo y máximo para reabasto.';
COMMENT ON TABLE wms.aisle IS 'Pasillos del almacén, con sus medidas, para reglas de segregación y el plano.';
COMMENT ON TABLE wms.rack IS 'Racks (estructuras) de un pasillo, para reglas de segregación por columna y nivel.';
COMMENT ON TABLE wms.dock_door IS 'Puertas de andén del almacén.';
COMMENT ON TABLE wms.printer IS 'Impresoras de etiquetas registradas por almacén.';

-- ---------- Dueños, socios y artículos ----------
COMMENT ON TABLE wms.owner IS 'Dueños del inventario (el propio almacén o los clientes de un 3PL o de una plaza comercial).';
COMMENT ON TABLE wms.partner IS 'Socios de negocio: proveedores, clientes y transportistas.';
COMMENT ON TABLE wms.item_class IS 'Clases de artículo (jerarquía), un nivel de la configuración multinivel.';
COMMENT ON TABLE wms.item_family IS 'Familias de artículo (departamento, familia, subfamilia), otro nivel de la configuración multinivel.';
COMMENT ON TABLE wms.item IS 'Catálogo de artículos (SKU) de cada dueño, con su control de lote, serie y caducidad.';
COMMENT ON TABLE wms.item_uom IS 'Unidades de medida de un artículo (pieza, caja, tarima) y su factor de conversión.';
COMMENT ON TABLE wms.item_barcode IS 'Códigos de barras de un artículo y la unidad que representa cada uno.';
COMMENT ON TABLE wms.item_warehouse IS 'Perfil del artículo en un almacén: nivel de ajuste artículo-almacén.';
COMMENT ON TABLE wms.item_substitute IS 'Artículos que pueden sustituir a otro al surtir, si el cliente lo acepta.';
COMMENT ON TABLE wms.hazard_incompatibility IS 'Pares de clases de peligro que no pueden guardarse juntas.';
COMMENT ON TABLE wms.storage_group IS 'Grupos de almacenaje (por ejemplo inflamables o alimentos) para segregar inventario.';
COMMENT ON TABLE wms.storage_group_member IS 'Qué artículos, clases o familias pertenecen a cada grupo de almacenaje.';
COMMENT ON TABLE wms.storage_group_rule IS 'Reglas entre dos grupos: no en la misma ubicación, pasillo o zona, o uno nunca encima del otro.';
COMMENT ON TABLE wms.storage_group_restriction IS 'Qué grupos acepta (lista blanca) o rechaza (lista negra) una zona o ubicación.';

-- ---------- Configuración, campos y reportes ----------
COMMENT ON TABLE wms.setting IS 'Valores de la configuración multinivel: llave, nivel (organización, almacén, zona, artículo...) y valor.';
COMMENT ON TABLE wms.custom_field IS 'Campos personalizados definidos por la organización para una entidad (artículo, ubicación, pedido...).';
COMMENT ON TABLE wms.custom_field_value IS 'Valores capturados de los campos personalizados.';
COMMENT ON TABLE wms.custom_rule IS 'Reglas propias (sin programar) enganchadas a un punto de un comando.';
COMMENT ON TABLE wms.custom_rule_version IS 'Versiones publicadas de cada regla propia; nunca se editan, se publica otra.';
COMMENT ON TABLE wms.custom_rule_event IS 'Bitácora de cada vez que una regla propia actuó (bloqueó, avisó, pidió aprobación...).';
COMMENT ON TABLE wms.report_def IS 'Reportes guardados por la organización, sin SQL a mano.';
COMMENT ON TABLE wms.view_pref IS 'Vistas personalizadas de las tablas de la app (columnas, filtros, orden) por usuario o por rol.';
COMMENT ON TABLE wms.pallet_rule IS 'Límites de tarima que pide un cliente o un transportista (peso, altura, camas).';
COMMENT ON TABLE wms.carton_type IS 'Tipos de caja de empaque con medidas y peso máximo (cartonización).';
COMMENT ON TABLE wms.adjust_reason IS 'Motivos de ajuste de inventario y si exigen nota o aprobación.';

-- ---------- Inventario ----------
COMMENT ON TABLE wms.lot IS 'Lotes de un artículo con caducidad y estado.';
COMMENT ON TABLE wms.lpn IS 'Contenedores con matrícula (LPN): tarimas, cajas y contenedores anidados.';
COMMENT ON TABLE wms.lpn_event IS 'Historia de cada LPN (armar, anidar, mover, cerrar, desarmar). Es bitácora: no se edita.';
COMMENT ON TABLE wms.inventory_balance IS 'Saldo actual por ubicación, artículo, lote, serie, LPN, dueño y estado. Solo lo cambia applyMovement.';
COMMENT ON TABLE wms.inventory_movement IS 'Movimientos de inventario inmutables: la fuente de verdad de la que sale el saldo.';
COMMENT ON TABLE wms.inventory_hold IS 'Retenciones de inventario (por lote, artículo o ubicación) con motivo y quién las liberó.';
COMMENT ON TABLE wms.rotation_override IS 'Cada vez que se surtió o asignó un lote fuera de la rotación (FIFO/FEFO). Es bitácora.';
COMMENT ON TABLE wms.transfer_order IS 'Traspasos entre almacenes de la organización.';
COMMENT ON TABLE wms.transfer_line IS 'Líneas de un traspaso: artículo, cantidad enviada y recibida.';
COMMENT ON TABLE wms.storage_snapshot IS 'Unidades guardadas por dueño y almacén al cierre de cada día (base del cobro de almacenaje).';

-- ---------- Tareas ----------
COMMENT ON TABLE wms.task IS 'Tareas de piso (acomodo, surtido, reabasto, conteo, movimiento) con su estado y quién las tomó.';

-- ---------- Entradas ----------
COMMENT ON TABLE wms.asn IS 'Avisos de llegada (ASN) de proveedores o de otros almacenes.';
COMMENT ON TABLE wms.asn_line IS 'Líneas esperadas de un aviso de llegada.';
COMMENT ON TABLE wms.receipt IS 'Recepciones: lo que realmente llegó, con o sin aviso.';
COMMENT ON TABLE wms.receipt_line IS 'Cada captura de recepción: artículo, cantidad, lote, LPN y ubicación de recibo.';
COMMENT ON TABLE wms.receipt_discrepancy IS 'Diferencias de una recepción contra su aviso (faltante, sobrante, artículo no esperado, daño).';
COMMENT ON TABLE wms.inbound_inspection IS 'Inspecciones de calidad de lo recibido y su decisión.';
COMMENT ON TABLE wms.dock_appointment IS 'Citas de andén para descargar o cargar.';

-- ---------- Conteos y reabasto ----------
COMMENT ON TABLE wms.count_plan IS 'Planes de conteo (cíclico, por evento o físico) con su alcance y si es a ciegas.';
COMMENT ON TABLE wms.count_plan_location IS 'Ubicaciones que cubre un plan de conteo.';
COMMENT ON TABLE wms.count_result IS 'Resultados capturados de cada conteo y su diferencia contra el saldo.';
COMMENT ON TABLE wms.count_program IS 'Programas de conteo cíclico (ABC, por zona) que generan planes solos.';
COMMENT ON TABLE wms.count_program_run IS 'Una corrida por programa y día: generar dos veces el mismo día no duplica.';
COMMENT ON TABLE wms.replenish_rule IS 'Reglas de reabasto de ubicaciones de surtido (mínimo, máximo y de dónde se surte).';

-- ---------- Salidas ----------
COMMENT ON TABLE wms.outbound_order IS 'Pedidos de salida (clientes, tiendas, e-commerce).';
COMMENT ON TABLE wms.order_line IS 'Líneas de un pedido: artículo, cantidad pedida, asignada, surtida y embarcada.';
COMMENT ON TABLE wms.wave IS 'Olas de surtido que agrupan pedidos.';
COMMENT ON TABLE wms.wave_template IS 'Plantillas para armar olas con los mismos criterios.';
COMMENT ON TABLE wms.allocation IS 'Reserva concreta: de qué saldo sale cada línea del pedido.';
COMMENT ON TABLE wms.customer_outbound_policy IS 'Lo que acepta cada cliente (sustitutos, faltantes, vida útil mínima); vacío = se usa el ajuste multinivel.';
COMMENT ON TABLE wms.container IS 'Contenedor de empaque (caja o tarima) con su peso, medidas y estado.';
COMMENT ON TABLE wms.container_line IS 'Contenido de cada contenedor de empaque.';
COMMENT ON TABLE wms.shipment IS 'Embarques: lo que salió, con guía y transportista.';

-- ---------- Carga y patio ----------
COMMENT ON TABLE wms.load IS 'Cargas de camión con sus paradas y su estado (planeada, cargando, cerrada, embarcada).';
COMMENT ON TABLE wms.load_stop IS 'Paradas de una carga en orden de entrega.';
COMMENT ON TABLE wms.load_order IS 'Pedidos asignados a cada parada de una carga.';
COMMENT ON TABLE wms.load_container IS 'Cada contenedor subido al camión; si se baja queda con estado removed, quién y por qué.';
COMMENT ON TABLE wms.yard_area IS 'Áreas del patio (estacionamiento de remolques, espera).';
COMMENT ON TABLE wms.yard_slot IS 'Cajones del patio donde se estaciona un remolque.';
COMMENT ON TABLE wms.yard_equipment IS 'Remolques, cajas y tractos que están o estuvieron en el patio.';
COMMENT ON TABLE wms.yard_move IS 'Movimientos de remolques pedidos al patiero (cajón, andén) y su confirmación.';
COMMENT ON TABLE wms.yard_event IS 'Bitácora del patio: entradas, salidas, sellos y movimientos. No se edita.';

-- ---------- Labor ----------
COMMENT ON TABLE wms.labor_standard IS 'Estándares de tiempo por tipo de tarea y almacén (solo uno vigente a la vez).';
COMMENT ON TABLE wms.labor_indirect IS 'Tiempo indirecto registrado por cada persona (juntas, limpieza, capacitación).';

-- ---------- Devoluciones, kits y VAS ----------
COMMENT ON TABLE wms.rma IS 'Autorizaciones de devolución de clientes (RMA).';
COMMENT ON TABLE wms.rma_line IS 'Líneas autorizadas de una devolución.';
COMMENT ON TABLE wms.return_receipt IS 'Recepciones de devoluciones.';
COMMENT ON TABLE wms.return_receipt_line IS 'Lo recibido en una devolución, línea por línea.';
COMMENT ON TABLE wms.return_inspection IS 'Inspección de lo devuelto y su destino (reacomodar, reparar, destruir, regresar al proveedor).';
COMMENT ON TABLE wms.disposal IS 'Destrucciones de inventario con su evidencia y aprobación.';
COMMENT ON TABLE wms.rtv_order IS 'Devoluciones al proveedor (RTV).';
COMMENT ON TABLE wms.rtv_line IS 'Líneas de una devolución al proveedor.';
COMMENT ON TABLE wms.rtv_pick IS 'Cada surtido de RTV: de dónde salió y a qué mesa de embarque fue.';
COMMENT ON TABLE wms.kit_bom IS 'Listas de materiales de kits (qué componentes lleva cada kit).';
COMMENT ON TABLE wms.kit_bom_line IS 'Componentes de una lista de materiales de kit.';
COMMENT ON TABLE wms.work_order IS 'Órdenes de trabajo para armar o desarmar kits.';
COMMENT ON TABLE wms.work_order_component IS 'Componentes apartados y consumidos por una orden de trabajo.';
COMMENT ON TABLE wms.vas_task IS 'Servicios de valor agregado (etiquetar, reempacar, armar exhibidor) y su avance.';

-- ---------- Cobro 3PL ----------
COMMENT ON TABLE wms.billing_rate IS 'Tarifas de cobro 3PL por dueño (almacenaje, entradas, salidas, servicios).';
COMMENT ON TABLE wms.billing_charge IS 'Cargos calculados por cada corrida de cobro.';

-- ---------- Usuarios y seguridad ----------
COMMENT ON TABLE wms.app_user IS 'Usuarios que entran a la app, con contraseña cifrada (hash) y MFA opcional.';
COMMENT ON TABLE wms.role IS 'Roles con su lista de permisos (nombres de comandos y consultas, con comodines).';
COMMENT ON TABLE wms.user_role IS 'Roles asignados a cada usuario.';
COMMENT ON TABLE wms.user_scope IS 'Alcance de cada usuario: qué almacenes y qué dueños puede ver y tocar.';
COMMENT ON TABLE wms.session IS 'Sesiones abiertas de la app (se guarda el hash del token, no el token).';
COMMENT ON TABLE wms.api_key IS 'Llaves de API para sistemas externos (se guarda el hash, nunca la llave).';
COMMENT ON TABLE wms.approval_request IS 'Solicitudes de aprobación de una segunda persona y su decisión.';
COMMENT ON TABLE wms.security_alert IS 'Alertas de seguridad (ráfagas de acciones destructivas, anomalías) y quién las atendió.';
COMMENT ON TABLE wms.security_event IS 'Eventos de seguridad que no pasan por el bus: entradas fallidas y exportaciones de reportes.';

-- ---------- Bitácoras del núcleo ----------
COMMENT ON TABLE wms.command_log IS 'Cada comando ejecutado: quién, entrada, resultado y llave de idempotencia.';
COMMENT ON TABLE wms.command_failure IS 'Comandos que fallaron; se guardan aparte para no bloquear reintentos.';
COMMENT ON TABLE wms.audit_log IS 'Auditoría encadenada con hash: cada cambio con antes y después. No se edita ni se borra.';
COMMENT ON TABLE wms.audit_chain_head IS 'Último eslabón de la cadena de auditoría (una sola fila), para sellar el siguiente.';
COMMENT ON TABLE wms.outbox_event IS 'Eventos escritos en la misma transacción que el cambio; el worker los entrega a webhooks.';
COMMENT ON TABLE wms.job IS 'Cola de trabajos en segundo plano dentro de Postgres (FOR UPDATE SKIP LOCKED).';

-- ---------- Integraciones y migración ----------
COMMENT ON TABLE wms.integration_endpoint IS 'Sistemas externos conectados (ERP, e-commerce, socios EDI) con su firma y llave.';
COMMENT ON TABLE wms.mapping_profile IS 'Mapeos versionados de un tipo de mensaje externo a un comando.';
COMMENT ON TABLE wms.inbox_message IS 'Bandeja de entrada: cada mensaje recibido de un sistema externo y en qué terminó.';
COMMENT ON TABLE wms.webhook_subscription IS 'Suscripciones de webhooks: qué eventos se mandan, a qué URL y en qué formato (JSON o X12).';
COMMENT ON TABLE wms.webhook_delivery IS 'Cada intento de entrega de un webhook y su respuesta.';
COMMENT ON TABLE wms.import_batch IS 'Lotes de carga masiva (Excel/CSV): ensayo, aplicación y reversa.';
COMMENT ON TABLE wms.import_row IS 'Filas de un lote de carga con su resultado.';
COMMENT ON TABLE wms.import_column_map IS 'Mapeos de columnas guardados para repetir una carga con el mismo archivo.';

-- ---------- Equipos externos ----------
COMMENT ON TABLE wms.device IS 'Equipos externos registrados (escáneres, impresoras, básculas, RFID, bandas, voz, luces, robots) con el hash de su token.';
COMMENT ON TABLE wms.device_presence IS 'Última señal de vida de cada equipo y su última lectura de peso.';
COMMENT ON TABLE wms.device_command IS 'Órdenes del WMS para un equipo (imprimir, desviar, prender luz...) y su confirmación.';
COMMENT ON TABLE wms.device_journal IS 'Bitácora de lo que entra y sale de cada equipo (eventos, órdenes, confirmaciones).';
COMMENT ON TABLE wms.device_input IS 'Lecturas de un equipo para la pistola de un usuario (escaneo, peso, RFID).';
COMMENT ON TABLE wms.device_exception IS 'Excepciones de equipos que una persona debe atender.';
