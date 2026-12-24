# Carga de camión y embarque

Bloque: planeación de carga (load building), carga física por escaneo, cierre con sello, salida, documentos y aviso de embarque.

Este documento está escrito desde la experiencia de implementación de WMS en piso: qué hace la gente en el andén, qué sale mal y qué tiene que decir el sistema cuando pasa. Las fuentes públicas del final se usaron solo para contrastar el proceso; ningún texto, pantalla ni código viene de un proveedor.

## 1. Dónde vive en el sistema

- Módulo `apps/server/src/modules/loads.ts` (comandos `load.*` y consultas `view.loads`, `view.load`, `view.load_documents`).
- Documentos imprimibles en `apps/server/src/modules/load-documents.ts`.
- 856 de carga completa en `apps/server/src/integrations/x12-load.ts`, conectado a las suscripciones X12 856 existentes.
- Migración `050_loads.sql`: tablas `load`, `load_stop`, `load_order`, `load_container`.
- Pantalla `apps/web/src/pages/Cargas.tsx` (menú Operación → Cargas) y flujo RF "Cargar camión" en `ui.ts`.
- Pruebas: `apps/server/test/loads.test.ts`.

Decisión de diseño importante: **cargar no mueve inventario**. Lo empacado sigue en su ubicación de preparación hasta que `load.ship` llama a `shipment.ship`, que es quien saca el inventario. Así, cancelar o reabrir una carga no deja movimientos que revertir y el libro sigue cuadrando.

Segunda decisión: **un pedido viaja completo en una sola carga y en una sola parada**. La asignación es por pedido (aunque se pida escaneando una de sus cajas) porque `shipment.ship` embarca todo lo surtido del pedido; partir un pedido entre dos camiones dejaría el inventario mal. Ver pendientes.

## 2. Catálogo de procesos

### 2.1 Planeación de la carga (load building)

Quién: planeador de transporte o supervisor de embarques.

Qué se captura:
- Número de carga (automático `CAR-000001` o el del sistema de transporte).
- Transportista, chofer.
- Tipo de unidad: caja seca, caja refrigerada, plataforma o camioneta, con su capacidad de peso (kg), volumen (m³) y posiciones de tarima. Si no se captura un límite, no se revisa.
- Número de remolque y placas como texto. Queda un campo `trailer_id` libre para enlazar después con el control de patio.
- Andén (ubicación de embarque o preparación).
- Ventana de salida (desde / a más tardar).
- Paradas con su secuencia de entrega (1 se entrega primero). Se pueden agregar paradas y cambiar el orden.

Variantes:
- Ruta de reparto con varias paradas (tienda de conveniencia, farmacia, refacciones).
- Carga completa a un solo destino (centro de distribución de un cliente, 3PL).
- Camioneta de última milla sin sello (el sello se vuelve opcional por ajuste).
- Planear antes de surtir: se asignan pedidos abiertos y el peso se estima con el peso de los artículos; cuando se empacan, cuenta el peso real de las cajas.

Asignación: pedidos a una parada, por número o escaneando uno de sus contenedores. Al asignar se recalcula peso, volumen y posiciones y se compara con la unidad.

Configurable (multinivel, `setting.set`):
- `load.capacity_rule`: `block` (por defecto) o `warn` cuando se excede la unidad.
- `load.allow_partial_orders`: si se puede subir un pedido surtido a medias (por almacén o por dueño).

Excepciones de planeación:
| Excepción | Qué hace el sistema |
|---|---|
| Ventana de salida invertida | Rechaza: "La ventana de salida termina antes de empezar." |
| Andén que no es de embarque | Rechaza. |
| Parada con secuencia repetida | Rechaza. |
| Pedido ya en esta carga o en otra | Rechaza y dice en qué carga y parada está. |
| Pedido cancelado o ya embarcado | Rechaza. |
| Pedido con el mismo número en dos dueños (3PL) | Pide asignarlo escaneando una caja. |
| Excede peso, volumen o posiciones | Bloquea o avisa según `load.capacity_rule`, con el dato exacto ("pesa 20 kg y la caja seca aguanta 15 kg"). |
| Cambio de ruta (orden de paradas) | `load.stop_resequence` con motivo; solo si no hay nada arriba del camión. |
| Quitar un pedido | `load.unassign` con motivo; si tiene cajas arriba, primero hay que bajarlas. |

### 2.2 Carga física (escaneo)

Quién: montacarguista o cargador con la pistola; el supervisor atiende excepciones.

Flujo RF "Cargar camión": escanea la carga, escanea el andén y luego cada caja o tarima que sube. La lista de carga impresa le dice en qué orden subir y dónde está cada contenedor.

Regla de oro: la última entrega va hasta adentro del camión (se sube primero); la primera entrega queda junto a las puertas.

Excepciones de piso:
| Excepción | Qué hace el sistema |
|---|---|
| Andén equivocado al iniciar | Rechaza y dice en qué andén está la carga. |
| Andén distinto al escanear | Rechaza. |
| Contenedor de otra carga | Rechaza: "es de la carga X (parada N): no lo subas a este camión." |
| Contenedor arriba de otro camión | Rechaza y nombra la carga. |
| Contenedor sin carga asignada | Rechaza y pide que el supervisor asigne su pedido. |
| Contenedor que no existe | Rechaza. |
| Caja abierta, pedido sin empacar completo, pedido surtido a medias o cancelado | Rechaza con el motivo concreto. A medias se permite solo con `load.allow_partial_orders`. |
| Escaneo duplicado | Rechaza y dice a qué hora y quién lo subió. |
| Secuencia invertida | Según `load.stop_sequence_rule`: `off`, `warn` (por defecto, el aviso queda guardado en el escaneo) o `block`. |
| Se subió algo por error | `load.unload_container` con motivo (descarga parcial); queda quién, cuándo y por qué. Con `removeOrder` también saca el pedido de la carga. |
| El camión cambia de puerta | `load.change_dock` con motivo; lo cargado sigue arriba. |
| Cambia la unidad a media carga (descompostura) | `load.change_vehicle` con motivo; revisa capacidad contra la unidad nueva y deja todo lo que estaba arriba para volver a escanearse al pasarlo. |

Cada rechazo queda en la bitácora de fallas (`command_failure`) con quién lo intentó.

### 2.3 Cierre con sello

Quién: supervisor de embarques (verifica y coloca el sello con un testigo).

- `load.close` revisa que todos los contenedores de los pedidos asignados estén arriba y que cada pedido esté listo.
- El sello es obligatorio según `load.require_seal`, debe cumplir `load.seal_pattern` (expresión regular, por defecto `^[A-Z0-9-]{4,20}$`), se guarda en mayúsculas con quién y cuándo, y no se puede repetir en otra carga ni reutilizar uno roto.
- Al cerrar emite `load.closed` con el detalle por parada.

Excepciones de cierre:
| Excepción | Qué hace el sistema |
|---|---|
| Nada arriba | Rechaza. |
| Faltan contenedores o un pedido no está listo | Rechaza y lista lo que falta. |
| Cierre parcial acordado | Con `partialReason` pide aprobación de otra persona; al aprobarse quita de la carga los pedidos que no subieron. |
| Pedido con unas cajas arriba y otras abajo en cierre parcial | Rechaza (no se embarca un pedido partido). |
| Pedido cancelado después de asignarse, sin nada arriba | Se quita solo al cerrar. |
| Sello sin capturar, con formato inválido, repetido o roto antes | Rechaza con el motivo. |
| Peso real excede la unidad | Bloquea o avisa según `load.capacity_rule`. |

### 2.4 Reapertura, cancelación y salida

- `load.reopen`: solo cargas cerradas que no han salido; motivo y aprobación de otra persona. El sello queda como roto en la historia (`voided_seals`).
- `load.cancel`: con motivo; si ya había algo arriba o estaba cerrada, pide aprobación. Libera los pedidos para otra carga y devuelve la lista de contenedores a bajar y regresar a preparación (el inventario nunca se movió).
- `load.ship`: solo cargas cerradas. Revisa que nada haya cambiado desde el cierre (por ejemplo, una caja nueva para un pedido de la carga) y llama a `shipment.ship` con `ctx.call` una vez por parada y dueño (cada cliente 3PL recibe su embarque, su aviso y su cobro). Guarda los números de embarque por parada, marca todo como embarcado, calcula minutos de retraso contra la ventana y emite `load.shipped`.

### 2.5 Documentos

`view.load_documents` devuelve HTML para imprimir (o guardar como PDF desde el navegador) y texto plano:
- Manifiesto de carga: encabezado (unidad, remolque, placas, chofer, andén, ventana, sello y quién selló), contenedores por parada con contenido, piezas, peso y si ya subió; totales y firmas en blanco.
- Carta porte / bill of lading: remitente, destinatario y domicilio por parada, pedidos, bultos, piezas, peso, descripción, firmas de remitente, transportista y destinatario. Lleva la nota de que no es comprobante fiscal.
- Lista de carga para el montacarguista: en orden inverso de paradas, con la ubicación de preparación de cada contenedor y casilla para marcar.

Todo dato se escapa antes de ponerlo en el HTML; la vista previa en la pantalla se muestra en un iframe sin scripts.

### 2.6 Eventos y EDI

- `load.planned`, `load.container_unloaded`, `load.closed`, `load.reopened`, `load.shipped`, `load.cancelled`.
- `load.closed` y `load.shipped` traen el detalle por parada: pedidos, número de embarque, contenedores con peso y artículos con lote.
- Una suscripción X12 856 que reciba estos eventos manda un 856 de la carga completa (jerarquía embarque → pedido → contenedor → artículo, con TD1 de bultos y peso, TD5 del transportista, TD3 con remolque y sello). Los eventos `order.shipped` de cada pedido siguen saliendo como antes (945 o 856 por pedido).

### 2.7 Permisos

- Supervisión: `load.*`.
- Operación de piso: `load.start`, `load.scan`, `load.unload_container` (siempre con motivo) y las consultas de cargas y documentos.
- La migración 050 agrega estos permisos a los roles base de organizaciones que ya existían.

## 3. Matriz de brechas

Estado antes: contra la rama base (`4703d90`). Estado después: esta rama.

| Proceso o excepción | Antes | Después | Evidencia |
|---|---|---|---|
| Crear carga con transportista, unidad, capacidad, remolque/placas, andén, ventana y paradas | falta | cumple | `load.create`; prueba "crea la carga con paradas…" |
| Remolque enlazable al patio | falta | parcial | Texto + `trailer_id` sin llave; el enlace lo hace el bloque de patio |
| Agregar y reordenar paradas | falta | cumple | `load.stop_add`, `load.stop_resequence`; pruebas de planeación |
| Asignar pedidos por número o por contenedor | falta | cumple | `load.assign`; prueba "asigna pedidos por número o por contenedor…" |
| Planear antes de surtir (peso estimado) | falta | cumple | Misma prueba (PL-3) |
| Pedido en dos cargas | falta | cumple | Índice único + mensaje; misma prueba |
| Capacidad de peso, volumen y posiciones (aviso o bloqueo) | falta | cumple | `load.capacity_rule`; prueba "valida la capacidad…" |
| Quitar pedido con motivo | falta | cumple | `load.unassign`; prueba de asignación |
| Pedido cancelado al asignar | falta | cumple | Prueba "no asigna pedidos cancelados…" |
| Escaneo de carga física con avance | falta | cumple | `load.start`, `load.scan`; prueba "carga en orden inverso…" |
| Andén equivocado | falta | cumple | Misma prueba y "cambia andén y unidad…" |
| Contenedor de otra carga / sin asignar / inexistente | falta | cumple | Prueba "rechaza contenedores de otra carga…" |
| Contenedor no listo (abierto, sin empacar, a medias) | falta | cumple | Misma prueba |
| Duplicado | falta | cumple | Prueba "carga en orden inverso…" |
| Secuencia de paradas invertida (aviso o bloqueo) | falta | cumple | `load.stop_sequence_rule`; misma prueba |
| Descarga parcial auditada | falta | cumple | `load.unload_container`; misma prueba (auditoría y fila con motivo) |
| Faltan contenedores al cerrar | falta | cumple | Prueba "no deja cerrar con faltantes…" |
| Cierre parcial con motivo y aprobación de otra persona | falta | cumple | Misma prueba (pendiente de aprobación, autoaprobación rechazada) |
| Pedido partido en cierre parcial | falta | cumple (bloquea) | Misma prueba |
| Cambio de andén a media carga | falta | cumple | `load.change_dock`; prueba "cambia andén y unidad…" |
| Cambio de unidad a media carga | falta | cumple | `load.change_vehicle`; misma prueba |
| Sello obligatorio, formato, quién y cuándo | falta | cumple | `load.close`; prueba "carga en orden inverso…" |
| Sello repetido o reutilizado | falta | cumple | Pruebas de cierre y de reapertura |
| Reabrir carga cerrada con motivo y aprobación | falta | cumple | `load.reopen`; prueba "reabre una carga cerrada…" |
| Cancelar carga y liberar contenedores | falta | cumple | `load.cancel`; prueba "cancela una carga…" |
| Pedido cancelado después de asignar | falta | cumple | Prueba "un pedido cancelado sin nada arriba…" |
| Embarque llamando a `shipment.ship` por parada y dueño | parcial (solo embarque por pedidos, sin carga) | cumple | `load.ship`; prueba "carga en orden inverso…" (libro cuadra) |
| Cambios después del cierre detectados al embarcar | falta | cumple | `load.ship` revisa de nuevo; prueba "al embarcar detecta lo que cambió…" |
| Retraso contra la ventana de salida | falta | parcial | `lateMinutes` en el resultado y el evento; no hay alerta |
| Manifiesto, carta porte / BOL, lista de carga en orden inverso | falta | cumple | `view.load_documents`; prueba "genera manifiesto…" (incluye escape de HTML) |
| Evento de carga cerrada y embarcada con detalle por parada | falta | cumple | `load.closed`, `load.shipped`; pruebas |
| EDI 856 de la carga | parcial (856 por pedido) | cumple | `build856Load`; prueba con el evento real |
| Pantalla de cargas | falta | cumple | `Cargas.tsx`, ruta `/cargas`, en `pantallas.spec.ts` |
| Flujo RF Cargar camión | falta | cumple | `ui.ts`; prueba "el operador escanea…" |
| Permisos por rol | falta | cumple | Misma prueba (operador no crea, no cierra, no embarca) |
| Alcance por almacén en consultas | falta | cumple | Misma prueba (usuario de otro almacén) |

## 4. Pendiente para otra pasada (honesto)

1. **Pedido partido entre camiones.** `shipment.ship` embarca todo lo surtido del pedido; por eso un pedido no se puede dividir entre cargas ni embarcar solo las cajas que subieron. Hace falta un embarque por contenedor en `outbound.ts` (dueño: bloque de surtido).
2. **Volumen y posiciones reales.** Hoy son estimados que captura quien planea. Falta que empaque registre tipo de contenedor (caja o tarima) y medidas al cerrar la caja (bloque de surtido/empaque); con eso la capacidad se calcularía sola.
3. **Sello por parada** (varios sellos en un camión con entregas que se abren en ruta) y registro del inventario de sellos (bitácora de sellos entregados, usados y rotos).
4. **Patio:** enlazar `trailer_id` con la tabla de remolques, llegada y salida por caseta, y relacionar la carga con su cita de andén (`dock_appointment`). Lo hace el bloque de patio; aquí queda el campo.
5. **Unidad refrigerada:** capturar temperatura de preenfriado de la caja antes de cargar y bloquear si no está en rango.
6. **Distribución de peso por eje y mapa de carga** (nariz, centro, puertas). Hoy solo se controla el orden por parada.
7. **Báscula y evidencia:** peso de báscula a la salida, fotos de la unidad sellada.
8. **Carta Porte fiscal (CFDI con complemento):** no se emite ni se timbra; el documento es de embarque. La integración con facturación o un PAC queda fuera.
9. **Alerta de carga retrasada** contra la ventana de salida (hoy solo se reporta al embarcar).
10. **Entrega del 856 de carga de punta a punta:** el documento se prueba armándolo con el evento real; la entrega por webhook usa el mismo camino que ya prueba el bloque de integraciones, pero no hay prueba específica.
11. **Escaneo sin conexión:** la pistola encola `load.scan` si no hay red (comportamiento general del motor RF). Si al sincronizar el escaneo se rechaza, el aviso llega tarde; para carga convendría exigir conexión.
12. **Pruebas de pantallas (Playwright)** no se corrieron en esta máquina (no hay navegadores instalados y el puerto es compartido); la ruta `/cargas` quedó agregada a la lista para que la integración las corra.

## 5. Fuentes públicas consultadas

1. Supply Chain 24/7, "Plan trailer loading before warehouse picking" (carga por paradas en orden inverso, preparación por parada, revisar faltantes antes de medio camión): https://www.supplychain247.com/article/plan-trailer-loading-before-warehouse-picking/loading_dock
2. Guía de procedimientos de sellos CTPAT (quién coloca el sello, testigo, registro en el bill of lading, verificación "ver, verificar, girar, jalar", sellos rotos y control de inventario de sellos): https://www.cummins.com/sites/default/files/2024-07/CTPAT-Job-Aid-Seal-Security-Procedures-October-2021.pdf
3. Agencia de Servicios Fronterizos de Canadá, uso de sellos de carga (ISO 17712, registro en manifiesto, discrepancias y bitácora de sellos): https://cbsa-asfc.gc.ca/services/security-securite/business-affaires/ttp-pndc/pip-pep/seals-scelles-eng.html
4. NMFTA, "Everything you need to know about a bill of lading" (campos y funciones del BOL): https://nmfta.org/everything-you-need-to-know-about-a-bill-of-lading/
5. Guía pública de RF de un WMS comercial, capítulo de embarque (abrir remolque, cargar, descargar, cerrar con advertencias de contenedores faltantes, sello por destino): https://docs.oracle.com/cd/E12456_01/rwms/pdf/141/html/rf_ug/ch9_shipping.htm
6. BBVA México, "Carta Porte 3.1: qué es, quién debe emitirla y cómo cumplir" (complemento del CFDI, datos de mercancía, vehículo, placas y operador): https://www.bbva.com/es/mx/empresas/carta-porte-3-1-que-es-quien-debe-emitirla-y-como-cumplir-con-sus-requisitos/
7. NOM-012-SCT-2-2017, pesos y dimensiones máximas del autotransporte (por qué la capacidad de la unidad debe bloquear por defecto): https://platiica.economia.gob.mx/normalizacion/nom-012-sct-2-2017/
