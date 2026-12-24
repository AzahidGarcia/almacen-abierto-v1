# Patio y andenes (yard management)

Bloque: patio, andenes y labor · Rama: `bloque-patio` · Código: `apps/server/src/modules/patio.ts`, `yard.ts` · Pruebas: `apps/server/test/patio.test.ts`

## Por qué importa

En casi todas las implementaciones el patio es la zona ciega: el WMS sabe qué hay dentro del almacén, pero el remolque que espera afuera vive en una libreta de la caseta. Los costos que no se ven son reales: detención que cobra el transportista, puertas ocupadas por remolques que ya se descargaron, choferes esperando porque nadie sabe dónde quedó el remolque, y producto refrigerado en un cajón sin corriente. Un patio bien llevado responde cuatro preguntas en cualquier momento: qué equipo está dentro, dónde está, cuánto tiempo lleva y qué le falta para salir.

## Roles

| Rol | Qué hace | En almacen-abierto |
|---|---|---|
| Caseta (guardia) | Registra entrada y salida, lee sello, placas y operador, valida la cita | rol `yard`: `yard.check_in`, `yard.check_out`, `yard.seal_record` |
| Patiero (spotter, jockey) | Mueve remolques entre cajones y puertas con tractor de patio | rol `yard`: `yard.move_claim`, `yard.move_confirm`, `yard.correct_location` |
| Supervisor de patio / tráfico | Agenda citas, decide puertas, libera retenidos, bloquea puertas, vigila detención | rol `supervisor`: `yard.*`, `dock.*` |
| Recibo / embarque | Descarga y carga en la puerta; avisa cuando el remolque queda vacío o la carga se cierra | `yard.set_load_state`, `yard.load_update` (lo llama el módulo de cargas) |

## Catálogo de procesos

### 1. Configuración del patio
- **Áreas**: entrada/espera, salida, estacionamiento de cargados, vacíos, lavado. Cada área tiene cajones con código propio.
- **Cajones**: un equipo por cajón; algunos con toma de corriente para la unidad de refrigeración (reefer).
- **Puertas de andén**: son ubicaciones de andén del almacén con atributos de patio: dirección (entrada, salida, ambas), refrigerada, bloqueada con motivo.
- Variantes: patios sin cajones (solo puertas), patio compartido entre almacenes (pendiente), puertas que cambian de dirección por turno (se ajusta con `yard.door_set`).
- Excepciones: código de cajón que choca con una ubicación (el escaneo sería ambiguo), archivar un cajón con equipo o reservado, bloquear una puerta con movimientos en camino o con equipo dentro.
- Configura: áreas, cajones, puertas, todos los ajustes `yard.*`.

### 2. Citas de andén
- Cita por puerta y hora, sin choques; transportista, referencia (ASN o embarque), equipo y sello esperados.
- Estados: agendada → llegó (activa) → terminada; o cancelada / no se presentó.
- Excepciones: choque de horario, no llegó (no-show), llegó con otro equipo, cita terminada con el equipo aún en la puerta, equipo en una puerta distinta a la de su cita, equipo equivocado en la puerta de una cita activa.

### 3. Entrada por caseta (check-in)
- Con cita: se busca por id, por referencia o automáticamente por transportista + equipo del día; la cita queda activa.
- Sin cita (walk-in): según ajuste entra normal, entra a espera o no entra.
- Se registra: tipo de equipo (remolque, contenedor, tractor, camión), transportista y número, cargado o vacío, refrigerado, operador, placas, sello de llegada.
- Se asigna cajón: el que indique la caseta o el sugerido (retenidos y en espera a entrada; vacíos a vacíos; cargados a estacionamiento; refrigerados a cajón con corriente).
- Excepciones:
  - Equipo ya dentro del patio (mismo transportista y número): se rechaza y se dice dónde está y desde cuándo.
  - Cita de otro día, temprano o tarde fuera de la tolerancia: permitir, espera o rechazo según ajuste.
  - Cita cancelada, ya usada o marcada como no presentada: no sirve para entrar.
  - Equipo distinto al de la cita o de otro transportista: queda en espera.
  - Sello distinto al esperado: retenido. Cargado sin sello: retenido (ajustable).
  - Sin cajón libre: queda en caseta y aparece en alertas.

### 4. Movimientos de patio
- Tarea para el patiero: de cajón a puerta, de puerta a cajón o entre cajones. El destino queda reservado mientras la tarea está abierta.
- Puerta sugerida: libre, sin bloquear, sin reservar, de la dirección correcta (según la cita; sin cita, cargado = descargar, vacío = cargar), refrigerada si el equipo trae carga refrigerada, y de preferencia la puerta de su cita.
- El patiero toma la tarea (empieza su tiempo) y confirma escaneando equipo, origen y destino.
- Movimientos sin tarea permitidos o no según ajuste; quedan registrados igual.
- Excepciones:
  - Puerta ocupada, reservada para otro equipo o bloqueada.
  - Puerta de otra dirección (entrada vs salida).
  - Equipo retenido o en espera: no va a puerta (sí puede moverse entre cajones).
  - El equipo no está donde dice el sistema: se rechaza con su ubicación registrada; se corrige con `yard.correct_location` y motivo (no se borra nada).
  - Puerta o cajón equivocado: sin motivo se rechaza; con motivo queda como excepción y el destino real se valida igual.
  - Tarea tomada por otra persona.
  - Bloqueo de puerta con movimientos en camino: se cancelan con motivo.

### 5. Sellos
- Verificar (comparar el leído con el registrado; si no coincide, retiene), aplicar sello nuevo al cerrar la carga, retirar al descargar, reportar sello roto (retiene).
- Excepciones: sello distinto, roto, ausente al salir cargado.

### 6. Salida por caseta (check-out)
- Vacío: sale sin sello.
- Cargado: solo con su carga cerrada, sello registrado y el sello leído igual al registrado.
- Cargado con lo mismo que trajo (rechazo o devolución sin descargar): pide motivo.
- La cita debe estar cerrada, o se cierra al salir si el ajuste lo permite.
- Las tareas pendientes del equipo se cancelan al salir; libera cajón o puerta.
- Excepciones: retenido, sin sello, sello distinto, carga abierta, cita activa.

### 7. Tiempos y alertas
- Estancia (dwell): desde la llegada hasta ahora o hasta la salida.
- Detención: tiempo libre del transportista (general o por transportista); corre desde la llegada, o desde la hora de la cita si llegó antes.
- Alertas: estancia larga, detención corriendo, cita que no llegó, retenidos, en espera, sin cajón, equipo equivocado en la puerta, equipo en puerta distinta a la de su cita, cita terminada con equipo en la puerta, puerta bloqueada con equipo dentro.
- Marcado de no-show en lote (`yard.mark_no_shows`) para correr al final del turno o por trabajo programado.

## Ajustes (multinivel: organización → almacén)

| Ajuste | Por defecto | Para qué |
|---|---|---|
| `yard.appointment_early_minutes` | 60 | Tolerancia de llegada temprana |
| `yard.appointment_late_minutes` | 30 | Tolerancia de llegada tarde y umbral de no-show |
| `yard.off_window_action` | wait | Fuera de horario u otro día: allow / wait / reject |
| `yard.walk_in_action` | wait | Sin cita: allow / wait / reject |
| `yard.require_seal_when_loaded` | true | Cargado sin sello queda retenido |
| `yard.allow_unplanned_moves` | true | Movimientos sin tarea |
| `yard.close_appointment_on_checkout` | false | La salida cierra la cita o la exige cerrada |
| `yard.dwell_alert_hours` | 48 | Alerta de estancia larga |
| `yard.detention_free_hours` | 2 | Tiempo libre antes de detención |
| `yard.detention_free_hours_by_carrier` | {} | Tiempo libre por código de transportista |

## Enlace con la carga del camión

El módulo de cargas (otro bloque) no depende de este ni al revés. El contrato es por número de remolque y texto:

- `yard.load_update { warehouseCode, number, carrierCode?, loadReference, status: loading | closed | none }`.
- Al cerrar (`closed`) el equipo queda cargado; la salida exige sello registrado y que el leído coincida.
- Mientras esté `loading`, la salida se rechaza por carga abierta.

Al integrar, el cierre de carga debería llamar `ctx.call('yard.load_update', ...)` dentro de su transacción.

## Fuentes públicas consultadas

1. Oracle E-Business Suite, Yard Management (conceptos: áreas, spots, equipo por SCAC + número, gate in/out, moves, sellos, detención, excepciones): https://docs.oracle.com/cd/E26401_01/doc.122/e53453/T632044T632632.htm
2. Infor Yard Management, Gate management (datos que se capturan en caseta, asignación de destino, tarea dirigida al chofer): https://docs.infor.com/yms/2021.x/en-us/ymsug/bci1586444674849.html
3. Inbound Logistics, "YMS Update: Turning Yards Into Strategic Ground" (visibilidad, dwell, detención, programación de puertas, tareas del jockey): https://www.inboundlogistics.com/articles/yms-update-turning-yards-into-strategic-ground/
4. FarEye, "What is detention time in trucking" (tiempo libre típico de 1 a 2 horas, causas): https://fareye.com/resources/blogs/what-is-detention-trucking-time
5. DHL, "Demurrage, detention and storage charges" (diferencia demora/detención y tiempo libre en contenedores): https://www.dhl.com/gb-en/home/global-forwarding/freight-forwarding-education-center/demurrage-detention-and-storage-charges.html

Se usaron solo para entender los procesos. El diseño, los nombres y el código son propios.

## Matriz de brechas

Base: commit `4703d90` (punto de partida de la rama `bloque-patio`), donde `yard.ts` tenía solo `dock.schedule`, `dock.update`, `view.dock_schedule` y cross-dock.

| Proceso / excepción | Antes | Después | Evidencia |
|---|---|---|---|
| Áreas de patio (entrada, salida, estacionamiento, vacíos, lavado) | falta | cumple | `yard.area_create`; prueba "crea áreas, cajones y puertas…" |
| Cajones con código, refrigerados | falta | cumple | `yard.slot_create`; misma prueba |
| Código de cajón que choca con ubicación / repetido | falta | cumple | misma prueba (`Ya hay ubicaciones`, `repetidos`) |
| Archivar cajón ocupado / reservado | falta | cumple | `yard.slot_archive`; prueba "un cajón con equipo no se archiva" |
| Puertas con dirección y refrigeradas | parcial (andén = ubicación) | cumple | `yard.door_set`; prueba de configuración |
| Puerta bloqueada / liberada | falta | cumple | `yard.door_block`, `yard.door_unblock`; pruebas "bloquear una puerta…" |
| Bloqueo cancela movimientos en camino | falta | cumple | prueba "bloquear una puerta cancela lo que iba hacia ella" |
| Cita con equipo y sello esperados | parcial (sin esperado) | cumple | `dock.schedule` + migración 060 |
| Entrada con cita, cita queda activa | parcial (manual con dock.update) | cumple | `yard.check_in`; prueba "con cita a tiempo" |
| Equipo ya dentro del patio | falta | cumple | índice único + prueba "el mismo equipo no entra dos veces" |
| Mismo número de otro transportista | falta | cumple | misma prueba |
| Sin cita: permitir / espera / rechazo | falta | cumple | prueba "sin cita: según el ajuste…" |
| Cita tarde / temprano / otro día con tolerancia | falta | cumple | prueba "cita tarde, temprano o de otro día…" |
| Cita cancelada o ya usada | falta | cumple | prueba "una cita ya usada, cancelada…" |
| Equipo distinto al de la cita | falta | cumple | prueba "llega un equipo distinto al de la cita" |
| Sello distinto al esperado / cargado sin sello | falta | cumple | prueba "sello distinto al esperado…" |
| Refrigerado a cajón con corriente | falta | cumple | prueba "refrigerado prefiere cajón con corriente" |
| Sin cajón libre | falta | cumple (queda en caseta + alerta `no_slot`) | `view.yard_alerts`; cubierto por código, sin prueba dedicada |
| Tarea del patiero con puerta sugerida y reserva | falta | cumple | `yard.move_request` auto; prueba "sugiere la puerta de la cita…" |
| Tomar tarea / tarea de otro | falta | cumple | `yard.move_claim`; misma prueba |
| Puerta ocupada / bloqueada / de otra dirección | falta | cumple | prueba "puerta ocupada, bloqueada o de otra dirección" |
| Retenido o en espera no va a puerta | falta | cumple | misma prueba |
| Equipo que no está donde dice + corrección | falta | cumple | prueba "equipo que no está donde dice…" |
| Puerta equivocada (con y sin motivo) | falta | cumple | prueba "puerta equivocada…" |
| Movimiento sin tarea (permitido o no) | falta | cumple | prueba "movimiento sin tarea…" |
| Equipo equivocado en la puerta de una cita activa | falta | cumple | misma prueba (alerta `wrong_equipment_at_door`) |
| Equipo en puerta distinta a la de su cita | falta | cumple | misma prueba (alerta `appointment_door_mismatch`) |
| Sellos: verificar, aplicar, retirar, roto | falta | cumple (roto sin prueba dedicada) | `yard.seal_record`; pruebas de salida |
| Cambio cargado/vacío | falta | cumple | `yard.set_load_state` |
| Enlace con carga por número de remolque | falta | cumple (contrato por texto) | `yard.load_update`; prueba "carga de salida…" |
| Salida retenido | falta | cumple | prueba "retenido no sale…" |
| Salida cargado con lo que trajo | falta | cumple | misma prueba |
| Salida con cita activa / cierre automático | falta | cumple | pruebas de salida |
| Salida con carga abierta / sin sello / sello distinto | falta | cumple | prueba "carga de salida…" |
| Cita terminada con equipo en la puerta | falta | cumple | prueba "retenido no sale…" (alerta) |
| Estancia y detención por transportista | falta | cumple | `view.yard_equipment`; prueba "estancia larga y detención…" |
| No-show: alerta y marcado | parcial (manual) | cumple | `yard.mark_no_shows`; prueba "cita que no llegó…" |
| Bitácora inmutable del patio | falta | cumple | prueba "la bitácora del patio no se puede borrar…" |
| Aislamiento por organización | n/a | cumple | prueba "otra organización no ve el patio" |
| Permisos: caseta vs supervisor vs operador | falta | cumple | prueba "un patiero no puede cambiar la configuración" |
| Pantalla de patio (mapa, alertas, acciones) | falta | cumple | `apps/web/src/pages/Patio.tsx`, ruta `/patio`, e2e `pantallas.spec.ts` |
| RF Caseta y Mover remolque | falta | cumple | `ui.ts` (`yard_check_in`, `yard_move`); prueba "pantallas RF del patio" |

## Pendiente (con honestidad)

- **Tractor y remolque en tándem / drop and hook**: hoy cada unidad se registra por separado; no hay enlace "este tractor trajo este remolque" ni salida "bobtail" del tractor ligada a la entrada.
- **Inspección de entrada** (checklist de unidad: llantas, piso, olor, temperatura del reefer) con fotos: no existe; solo se puede retener con motivo.
- **Lavado**: el área existe, pero no hay tarea de lavado ni estado "lavado/pendiente de lavar" del equipo.
- **Cobro de detención**: se calcula, pero no genera cargo en el módulo de cobro 3PL ni factura al transportista.
- **Mapa gráfico** con coordenadas: la pantalla es una lista por área y puerta, como se pidió.
- **Patio compartido entre almacenes** y traspasos entre patios.
- **Importación masiva** de áreas, cajones y puertas: se dejó fuera para no chocar con el orden de carga de la migración; hoy se dan de alta por comando (el de cajones acepta una lista).
- **Reservar puertas por cita con horario** (la cita valida choques; la sugerencia de puerta no mira las citas futuras de esa puerta, solo si está libre ahora).
- **Integración real con el módulo de cargas**: falta que el cierre de carga llame `yard.load_update`.
- **Datos de demo** del patio en `demo/seed.ts`.
