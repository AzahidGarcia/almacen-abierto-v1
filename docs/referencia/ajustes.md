# Catálogo de ajustes (configuración multinivel)

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`defineSetting(...)` en `apps/server/src`) con `pnpm docs:generate`. No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

Ajustes: 153. Cada uno tiene un valor por defecto y se puede cambiar en los niveles que admite. Al resolver gana el nivel más específico que tenga valor, en este orden: artículo en el almacén → artículo → clase → familia → ubicación → tipo de ubicación → zona → dueño → almacén → organización → valor por defecto. Se cambian con el comando `setting.set` (pantalla Configuración) y cada cambio queda en la auditoría.
Cómo se usa: [manual de administración](../manuales/administracion/estandar.md); cómo se agrega uno: [manual técnico, 17.3](../manuales/tecnico/estandar.md#173-un-ajuste).

## ai

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `ai.allow_user_choice` | Cada persona puede elegir su proveedor de IA | sí/no | `false` | organización | Si está encendido, cada persona puede elegir proveedor y modelo en el panel del asistente. |
| `ai.api_key_env` | Variable de entorno con la llave del proveedor | texto | `""` | organización | Solo el NOMBRE de la variable (por ejemplo AI_KEY_MI_EMPRESA), nunca la llave. Vacío = ANTHROPIC_API_KEY o AI_API_KEY. |
| `ai.base_url` | Dirección del proveedor compatible con OpenAI | texto (hasta 300 caracteres) | `""` | organización | Por ejemplo http://ollama.interno:11434/v1. Debe estar en AI_URLS_PERMITIDAS del servidor. Vacío = AI_BASE_URL. |
| `ai.daily_limit_org` | Mensajes al asistente por organización al día | entero (≥ 0, ≤ 10000000) | `2000` | organización | Tope de toda la organización en 24 horas. |
| `ai.daily_limit_user` | Mensajes al asistente por persona al día | entero (≥ 0, ≤ 100000) | `200` | organización | Cuántos mensajes puede mandar cada persona en 24 horas. Cuida el costo del proveedor. |
| `ai.enabled` | Asistente de IA | sí/no | `false` | organización | Permite preguntas en lenguaje natural y propuestas de comandos. Requiere configurar el proveedor en el servidor. |
| `ai.minute_limit_user` | Mensajes al asistente por persona por minuto | entero (≥ 1, ≤ 1000) | `20` | organización | Tope de ráfaga: cuántos mensajes (y bloqueos) puede mandar cada persona en 60 segundos. |
| `ai.model` | Modelo del asistente | texto (hasta 120 caracteres) | `""` | organización | Nombre del modelo. Vacío = el del servidor (con Anthropic: claude-opus-5-5). |
| `ai.prod_confirmation` | Confirmación extra del asistente en producción | uno de: `escribir`, `aprobacion` | `"escribir"` | organización | "escribir": la persona escribe CONFIRMAR antes de ejecutar. "aprobacion": se crea una solicitud que otra persona aprueba. |
| `ai.provider` | Proveedor del asistente de IA | uno de: `servidor`, `anthropic`, `openai-compatible`, `simulado` | `"servidor"` | organización | "servidor" usa el que configuró quien instala (AI_PROVIDER). También: anthropic, openai-compatible (OpenAI, Ollama, vLLM, llama.cpp) o simulado. |
| `ai.send_data_external` | Autorizo mandar datos a un proveedor externo de IA | sí/no | `false` | organización | Si el proveedor está fuera de tu servidor o tu red, el asistente solo funciona con esto encendido. Con un modelo local (Ollama en tu red) no hace falta. |

## count

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `count.accuracy_tolerance_pct` | Tolerancia para exactitud (IRA, %) | número (≥ 0, ≤ 100) | `0` | artículo en el almacén, artículo, clase, familia, almacén, organización | Un renglón contado cuenta como exacto si su diferencia no pasa este porcentaje de lo que decía el sistema. |
| `count.event_triggers` | Eventos que disparan conteo | lista de uno de: `empty_on_pick`, `zero_balance`, `pick_variance`, `below_min`, `manual` | `["empty_on_pick","zero_balance","pick_variance","below_min"]` | zona, almacén, organización | Qué eventos crean un conteo de la ubicación: vacía al surtir, saldo en cero, bajo mínimo o diferencia en surtido. |
| `count.recount_by_other_person` | Reconteo por otra persona | sí/no | `true` | zona, almacén, organización | Si está activo, el reconteo de una diferencia lo hace una persona distinta a quien contó primero. |
| `count.recount_tolerance_units` | Diferencia que pide reconteo | número (≥ 0) | `0` | artículo en el almacén, artículo, clase, familia, almacén, organización | Si un conteo difiere del sistema por más de estas unidades, se pide un segundo conteo antes de ajustar. |
| `count.recount_tolerance_value` | Diferencia en valor que pide reconteo | número (≥ 0) | `0` | artículo en el almacén, artículo, clase, familia, almacén, organización | Si la diferencia vale más que este monto, se pide reconteo aunque esté dentro de la tolerancia en unidades (0 = no se usa). |

## devices

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `devices.ack_timeout_seconds` | Tiempo para que un equipo confirme una orden (segundos) | entero (≥ 5, ≤ 86400) | `120` | almacén, organización | Si el equipo no confirma (ack) una orden en este tiempo, la orden se marca vencida y se abre una excepción para revisarlo. |
| `devices.label_printer` | Impresora de etiquetas (código del equipo) | texto (hasta 64 caracteres, patrón `^$\|^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | `""` | ubicación, zona, dueño, almacén, organización | Equipo tipo impresora que imprime las etiquetas de caja. Vacío = ninguna. Se puede fijar por almacén, zona, estación (ubicación) o dueño. |
| `devices.light_module` | Módulo de luces (pick-to-light) | texto (hasta 64 caracteres, patrón `^$\|^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | `""` | ubicación, zona, almacén, organización | Equipo de luces que se prende en la ubicación al liberar el surtido. Se fija por zona o por ubicación (estación). Vacío = sin luces. |
| `devices.print_on_pack_close` | Imprimir la etiqueta al cerrar la caja | sí/no | `false` | dueño, almacén, organización | Al cerrar una caja de empaque se manda su etiqueta a la impresora configurada en devices.label_printer. |
| `devices.robot_fleet` | Flota de robots (código del equipo) | texto (hasta 64 caracteres, patrón `^$\|^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | `""` | zona, almacén, organización | Las tareas de reabasto y de movimiento que salen de esta zona se mandan a la flota de robots en lugar de a una persona. Vacío = sin robots. |
| `devices.sorter` | Sorter de salida (código del equipo) | texto (hasta 64 caracteres, patrón `^$\|^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | `""` | zona, almacén, organización | Al cerrar una caja o leerla en el túnel de la banda, se le pide a este sorter que la desvíe a su carril. Vacío = sin sorter. |
| `devices.sorter_lanes` | Carriles del sorter por transportista | objeto | `{}` | almacén, organización | Carril de cada transportista (su código) en el sorter, por ejemplo {"DHL": "3", "*": "9"}. "*" es el carril para los demás; sin carril la caja va al carril de excepciones "EXC". |

## flows

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `flows.publish_requires_approval` | Publicar flujos y macros pide aprobación | sí/no | `false` | organización | Si está activo, publicar o volver atrás un flujo de la pistola o un comando compuesto necesita que otra persona lo apruebe. |

## inbound

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `inbound.allow_keyed_entry` | Permitir teclear el código si no lee | sí/no | `true` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Si el código de barras no lee, se puede teclear el SKU. Queda registrado para reetiquetar o reclamar al proveedor. |
| `inbound.appointment_policy` | Llegadas sin cita | uno de: `none`, `warn`, `approve` | `"warn"` | dueño, almacén, organización | none = no se revisa; warn = se recibe y queda registrado; approve = recibir sin cita necesita aprobación. |
| `inbound.arrival_tolerance_minutes` | Tolerancia de llegada (minutos) | entero (≥ 0) | `30` | almacén, organización | Minutos antes o después de la cita en los que la llegada cuenta como a tiempo. |
| `inbound.crossdock_mode` | Ofrecer cross-dock al recibir | uno de: `off`, `suggest` | `"suggest"` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | suggest = al recibir algo que un pedido espera, se ofrece mandarlo directo a preparación; off = no se ofrece. |
| `inbound.min_remaining_shelf_life_days` | Vida útil mínima al recibir (días) | entero (≥ 0, ≤ 3650) | `0` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Días de vida que debe tener un lote al recibirlo. Si caduca antes, se rechaza la recepción. |
| `inbound.min_shelf_life_days` | Vida útil mínima para recibir (días) | entero (≥ 0) | `0` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Lotes que caducan antes de estos días no se reciben como disponibles. 0 = no se revisa (lo caducado nunca se recibe). |
| `inbound.over_receipt_action` | Qué hacer al recibir de más | uno de: `approve`, `reject` | `"approve"` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Cuando se rebasa la tolerancia de recepción de más: approve = pide aprobación de otra persona; reject = no se recibe. |
| `inbound.over_receipt_tolerance_pct` | Tolerancia de recepción de más (%) | número (≥ 0, ≤ 100) | `0` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Cuánto se puede recibir por encima de lo esperado en el ASN antes de pedir aprobación. |
| `inbound.putaway_abc_zones` | Zonas de acomodo por velocidad (ABC) | objeto | `{}` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Zonas donde se busca primero según la clase ABC del artículo (por unidades surtidas en 90 días o el atributo abc_class). Ejemplo: {"A":["PICK"],"B":["STO"],"C":["ALTO"]}. Vacío = no se usa. |
| `inbound.putaway_bulky_m3` | Volumen desde el que una pieza es voluminosa (m³) | número (> 0) | `0.5` | artículo en el almacén, artículo, clase, familia, almacén, organización | Una pieza con este volumen o más se acomoda primero en ubicaciones de piso (bulk). |
| `inbound.putaway_ergonomics` | Acomodo ergonómico | sí/no | `true` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Voluminosos a piso, pesados en niveles bajos y los de clase A en la zona de oro (requiere la altura desde el piso de las ubicaciones). |
| `inbound.putaway_fill_preference` | Llenado al acomodar | uno de: `sequence`, `partial_first`, `empty_first` | `"sequence"` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Con la estrategia "cualquiera con capacidad": sequence = en orden de recorrido; partial_first = primero las que ya tienen algo (cierra huecos y libera posiciones completas); empty_first = primero las vacías. |
| `inbound.putaway_golden_zone_cm` | Zona de oro (cm desde el piso) | objeto | `{"min":70,"max":140}` | zona, almacén, organización | Alturas de la base de la ubicación que quedan entre cintura y hombros. Ahí se acomoda primero lo que más se surte (clase A). |
| `inbound.putaway_overflow_location` | Ubicación de desborde | texto (hasta 64 caracteres) | `""` | almacén, organización | Código de la ubicación a donde va lo recibido cuando no hay lugar en almacenaje. Vacío = la tarea queda sin destino y se avisa. |
| `inbound.putaway_release` | Liberación del acomodo | uno de: `immediate`, `manual` | `"immediate"` | dueño, almacén, organización | immediate: el acomodo se puede trabajar en cuanto se recibe. manual: el supervisor revisa la vista previa y lo libera. |
| `inbound.putaway_staging_location` | Ubicación intermedia de acomodo | texto (hasta 64 caracteres) | `""` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Código de la ubicación intermedia para el acomodo en dos pasos. |
| `inbound.putaway_strategy` | Estrategia de acomodo | lista de uno de: `fixed_location`, `consolidate_lot`, `consolidate`, `empty_location`, `any_location` (mínimo 1) | `["fixed_location","consolidate","empty_location"]` | artículo en el almacén, artículo, clase, familia, zona, dueño, almacén, organización | Orden de preferencia para sugerir ubicación: ubicación fija, consolidar con el mismo lote, consolidar con el mismo artículo, primera ubicación vacía o cualquiera con capacidad. |
| `inbound.putaway_two_step` | Acomodo en dos pasos | sí/no | `false` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Primero se lleva a una zona intermedia (por ejemplo frente al pasillo) y luego a su ubicación final. |
| `inbound.putaway_zone_codes` | Zonas preferidas de acomodo | lista de texto | `[]` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Códigos de zona donde se buscan ubicaciones para este artículo o clase (vacío = cualquiera de almacenaje). |
| `inbound.qa_inspection` | Inspección de calidad al recibir | objeto | `{"required":false,"sampleMode":"percent","sampleValue":10}` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Si required es true, lo recibido queda retenido (cuarentena) hasta que calidad dictamine. La muestra es un porcentaje o una cantidad fija. |
| `inbound.qa_inspection_by_supplier` | Inspección de calidad por proveedor | lista de objetos | `[]` | almacén, organización | Reglas por proveedor. Gana sobre dueño, almacén y organización; pierde contra una regla puesta en el artículo o su clase. |
| `inbound.receive_to_quarantine` | Recibir en cuarentena | sí/no | `false` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Si está activo, lo recibido entra con estado cuarentena hasta que control de calidad lo libere. |
| `inbound.require_temperature` | Pedir temperatura al recibir | sí/no | `false` | artículo en el almacén, artículo, clase, familia, almacén, organización | Función propia del artículo o su clase: al recibir hay que capturar la temperatura (cadena de frío). |
| `inbound.short_shelf_life_action` | Qué hacer con vida útil corta | uno de: `reject`, `quarantine`, `approve` | `"reject"` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | reject = no se recibe; quarantine = entra retenido para calidad; approve = se recibe con aprobación. |
| `inbound.temperature_out_of_range_action` | Qué hacer con temperatura fuera de rango | uno de: `reject`, `quarantine` | `"reject"` | artículo en el almacén, artículo, clase, familia, almacén, organización | reject = no se recibe (se rechaza en andén); quarantine = entra retenido para que calidad dictamine. |
| `inbound.temperature_range_c` | Rango de temperatura al recibir (°C) | objeto o vacío (null) | `null` | artículo en el almacén, artículo, clase, familia, almacén, organización | Temperatura aceptable al recibir, por ejemplo {"min":0,"max":5} para refrigerados. Vacío = no se revisa. |
| `inbound.unexpected_item_action` | Artículo que no viene en el documento | uno de: `reject`, `approve`, `accept` | `"reject"` | dueño, almacén, organización | reject = no se recibe; approve = se recibe con aprobación; accept = se recibe y queda como discrepancia. |
| `inbound.unknown_item_location` | Ubicación de pendientes (artículo desconocido) | texto (hasta 64 caracteres) | `""` | almacén, organización | Código de la ubicación donde se deja lo que llega sin alta en el maestro. Vacío = se queda en el andén. |

## inventory

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `inventory.adjust_approval_threshold_units` | Umbral de aprobación de ajustes (unidades) | número (≥ 0) | `50` | artículo en el almacén, artículo, clase, familia, almacén, organización | Ajustes o correcciones mayores a esta cantidad necesitan aprobación de otra persona. |
| `inventory.adjust_approval_threshold_value` | Umbral de aprobación de ajustes (valor) | número (≥ 0) | `10000` | artículo en el almacén, artículo, clase, familia, almacén, organización | Ajustes o diferencias de conteo con valor mayor a este monto necesitan aprobación de otra persona (nivel 1). |
| `inventory.correction_window_hours` | Ventana de corrección sin aprobación (horas) | número (≥ 0) | `12` | almacén, organización | Tiempo en el que quien capturó un movimiento puede corregirlo sin que otra persona apruebe. |
| `inventory.high_approval_threshold_units` | Umbral de aprobación de nivel 2 (unidades) | número (≥ 0) | `500` | artículo en el almacén, artículo, clase, familia, almacén, organización | Arriba de esta cantidad, quien aprueba necesita además el permiso approval.high_value (por ejemplo gerencia). |
| `inventory.high_approval_threshold_value` | Umbral de aprobación de nivel 2 (valor) | número (≥ 0) | `100000` | artículo en el almacén, artículo, clase, familia, almacén, organización | Arriba de este monto, quien aprueba necesita además el permiso approval.high_value. |
| `inventory.location_owner_codes` | Dueños que pueden guardar en la ubicación | lista de texto | `[]` | ubicación, zona, almacén, organización | Códigos de dueño cuyo inventario puede entrar a esta zona o ubicación (por ejemplo, el local de un inquilino). Vacío = cualquier dueño (por ejemplo, el muelle compartido). |
| `inventory.move_fast_path` | Camino rápido al mover | sí/no | `true` | almacén, organización | Si está activo, un movimiento común (sin lote, serie, bloqueos ni reglas especiales) se registra en una sola llamada a la base, mucho más rápido en la pistola. Los casos especiales siguen por el camino normal con las mismas validaciones. Apágalo en un almacén solo si soporte lo pide para revisar un problema. |
| `inventory.release_requires_other_person` | Liberar retenciones: otra persona | sí/no | `true` | almacén, organización | Quien pone una retención o manda inventario a cuarentena, inspección o retenido no puede liberarlo; lo libera otra persona. |
| `inventory.require_reason_catalog` | Exigir motivo del catálogo en ajustes | sí/no | `false` | almacén, organización | Si está activo, un ajuste solo acepta motivos dados de alta en el catálogo (no texto libre). |
| `inventory.unit_cost` | Costo unitario para valorizar diferencias | número (≥ 0) | `0` | artículo, clase, familia, dueño, organización | Costo (o precio) por unidad base con el que se valoran ajustes y diferencias de conteo. Se puede poner por artículo, clase o dueño. |

## item

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `item.catch_weight_capture` | Captura de peso real | uno de: `required`, `optional` | `"required"` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Para artículos de peso variable: si el peso real es obligatorio al recibir y al surtir, o si se usa el nominal cuando no se captura. |
| `item.catch_weight_tolerance_pct` | Tolerancia de peso variable (%) | número (≥ 0, ≤ 100) | `10` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Cuánto puede variar el peso real por unidad contra el peso nominal del artículo antes de rechazar la captura. |
| `item.this_side_up` | La pieza no se acuesta | sí/no | `false` | artículo en el almacén, artículo, clase, familia, almacén, organización | Si está activo, la pieza solo se gira sobre su base (este lado arriba). Las cajas usan su propia marca en el empaque y las tarimas nunca se acuestan. |

## kit

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `kit.allow_create_with_shortage` | Crear órdenes de armado con faltantes | sí/no | `false` | dueño, almacén, organización | Si está activo, una orden de armado se crea aunque hoy no alcancen los componentes (se avisa). Si no, se rechaza con la lista de faltantes. |

## labor

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `labor.indirect_reasons` | Motivos de tiempo indirecto | lista de texto (1 a 40 caracteres) (mínimo 1, máximo 40) | `["junta","limpieza","espera","capacitacion","mantenimiento","descanso","otro"]` | almacén, organización | Motivos válidos para registrar tiempo que no es de tareas. |
| `labor.max_gap_minutes` | Tope para estimar tiempo de tareas sin inicio (minutos) | número (≥ 1, ≤ 240) | `30` | almacén, organización | Si una tarea se confirmó sin tomarla antes, su tiempo se estima desde la actividad anterior, hasta este tope. |
| `labor.shifts` | Turnos | lista de objetos (mínimo 1, máximo 10) | `[{"code":"T1","start":"06:00","end":"14:00"},{"code":"T2","start":"14:00","end"…` | almacén, organización | Turnos del almacén con hora de inicio y fin (hora local). Un turno puede cruzar la medianoche (22:00 a 06:00). |

## load

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `load.allow_partial_orders` | Cargar pedidos surtidos a medias | sí/no | `false` | dueño, almacén, organización | Si está activo, se puede subir un pedido que no se surtió completo (lo faltante se queda pendiente). Si no, el pedido debe estar surtido y empacado completo. |
| `load.capacity_rule` | Capacidad de la unidad excedida | uno de: `warn`, `block` | `"block"` | almacén, organización | Qué hacer cuando lo asignado a una carga pasa el peso, volumen o posiciones de tarima de la unidad: avisar o bloquear. |
| `load.require_seal` | Exigir sello al cerrar la carga | sí/no | `true` | almacén, organización | Si está activo, una carga solo se cierra con número de sello (las camionetas de reparto a veces no llevan). |
| `load.seal_pattern` | Formato del número de sello | texto (1 a 100 caracteres) | `"^[A-Z0-9-]{4,20}$"` | almacén, organización | Expresión regular que debe cumplir el número de sello (por defecto, de 4 a 20 letras mayúsculas, números o guiones). |
| `load.stop_sequence_rule` | Secuencia de paradas al cargar | uno de: `off`, `warn`, `block` | `"warn"` | almacén, organización | La última entrega va hasta adentro del camión. Si se sube algo de una parada anterior mientras faltan contenedores de una posterior: no revisar, avisar o bloquear. |

## location

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `location.capacity_requires_item_data` | Exigir peso y medidas para validar capacidad | sí/no | `false` | artículo en el almacén, artículo, clase, familia, ubicación, zona, almacén, organización | Si está activo y la ubicación tiene límite de peso, volumen o tarimas, se rechaza el artículo que no tenga ese dato en el maestro. Si no, el artículo sin dato no cuenta para ese límite. |
| `location.enforce_storage_groups` | Respetar grupos de almacenamiento | sí/no | `true` | artículo en el almacén, artículo, clase, familia, ubicación, zona, almacén, organización | Si está activo, se aplican las restricciones de grupos por zona o ubicación (solo / no acepta) y la matriz de compatibilidad entre grupos (seco y húmedo, alérgenos, químicos y alimentos...). |
| `location.enforce_temperature_class` | Respetar clase de temperatura | sí/no | `true` | artículo en el almacén, artículo, clase, familia, ubicación, zona, almacén, organización | Si está activo, un artículo refrigerado o congelado solo se guarda en ubicaciones de su misma clase de temperatura (y uno de ambiente no va a cámara). |
| `location.fit_check` | Revisar que la unidad quepa | sí/no | `true` | artículo en el almacén, artículo, clase, familia, ubicación, tipo de ubicación, zona, almacén, organización | Si está activo, la unidad que entra (pieza, caja o tarima) debe caber en el alto libre, ancho y fondo de la ubicación. Solo se revisa cuando la ubicación tiene alguna medida y el artículo o su empaque tienen las suyas. |
| `location.fit_clearance_cm` | Holgura arriba de la carga (cm) | número (≥ 0, ≤ 100) | `0` | ubicación, tipo de ubicación, zona, almacén, organización | Espacio libre que debe quedar entre lo alto de la carga y el larguero de arriba. 0 = las medidas de la ubicación ya son libres (las que genera rack.create ya descuentan larguero y holgura). |
| `location.hazmat_requires_approved_location` | Peligrosos solo en ubicaciones aptas | sí/no | `false` | artículo en el almacén, artículo, clase, familia, zona, almacén, organización | Si está activo, un artículo con clase de riesgo solo se guarda en ubicaciones marcadas como aptas para peligrosos. |
| `location.heavy_item_kg` | Peso desde el que un artículo es pesado (kg) | número (> 0, ≤ 5000) | `23` | artículo en el almacén, artículo, clase, familia, almacén, organización | Una pieza (unidad base) que pesa esto o más se considera pesada: el acomodo la manda a niveles bajos y, si se configura una altura o un nivel máximo, no se acepta más arriba. |
| `location.heavy_max_floor_height_cm` | Altura máxima para pesados (cm) | número (≥ 0, ≤ 5000) | `0` | artículo en el almacén, artículo, clase, familia, zona, almacén, organización | Un artículo pesado no se guarda en ubicaciones cuya base esté más arriba de esta altura desde el piso (la de la ubicación o la de su nivel en el rack). Un supervisor puede autorizar una excepción. 0 = sin límite. |
| `location.heavy_max_level` | Nivel máximo para pesados | entero (≥ 0, ≤ 30) | `0` | artículo en el almacén, artículo, clase, familia, tipo de ubicación, zona, almacén, organización | Un artículo pesado (ver "Peso desde el que un artículo es pesado") no se guarda arriba de este nivel del rack (1 = el de abajo). Complementa la altura máxima en cm. 0 = sin límite. |
| `location.max_load_height_cm` | Alto máximo de estiba (cm) | número (≥ 0, ≤ 1000) | `0` | artículo en el almacén, artículo, clase, familia, ubicación, tipo de ubicación, zona, almacén, organización | Una tarima (con la tarima vacía incluida) no puede medir más que esto, aunque la ubicación tenga espacio. Es una norma de estabilidad: un supervisor puede autorizar una excepción. 0 = sin límite. |
| `location.max_unit_kg_by_height` | Peso máximo por altura (equipo) | lista de objetos (máximo 20) | `[]` | ubicación, tipo de ubicación, zona, almacén, organización | Lo que aguanta el montacargas a cada altura (su placa de capacidad residual). Lista de tramos: hasta qué altura de la base de la ubicación (upToCm) y cuánto puede subir de una vez (maxKg). Arriba del último tramo vale el último. Vacía = sin revisar. |
| `location.pallet_base_height_cm` | Alto de la tarima vacía (cm) | número (≥ 0, ≤ 50) | `15` | ubicación, tipo de ubicación, zona, almacén, organización | Se suma al alto de la carga cuando lo que entra va sobre tarima (posiciones de tarima o tarima armada sin alto en el maestro). Si el alto de la tarima en el maestro del artículo ya la incluye, no se suma otra vez. |
| `location.pick_forbid_mixed_expiry` | No mezclar caducidades en surtido | sí/no | `false` | artículo en el almacén, artículo, clase, familia, ubicación, zona, almacén, organización | En ubicaciones de surtido no se juntan lotes del mismo artículo con distinta caducidad (el surtidor tomaría el que tenga a la mano y se rompe FEFO). Aplica aunque la ubicación permita mezclar caducidades. |
| `location.safety_missing_data` | Si faltan datos para revisar la seguridad | uno de: `ignore`, `warn`, `block` | `"warn"` | artículo en el almacén, artículo, clase, familia, ubicación, tipo de ubicación, zona, almacén, organización | Qué hacer cuando la ubicación o el artículo no tienen los datos para revisar las normas (peso del artículo, medidas, datos de placa del rack, nivel): ignore = nada, warn = avisa en la respuesta y deja pasar, block = no deja pasar (un supervisor puede autorizar una excepción). |

## lpn

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `lpn.allow_mixed_items` | LPN con varios artículos | sí/no | `true` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Permite que un mismo LPN (tarima o caja) traiga artículos distintos. Apágalo para exigir tarimas monoproducto. |
| `lpn.allow_mixed_lots` | LPN con varios lotes del mismo artículo | sí/no | `true` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Permite que un LPN traiga dos lotes del mismo artículo. Farmacia y alimentos suelen apagarlo para no confundir caducidades. |
| `lpn.allow_mixed_owners` | LPN con mercancía de varios dueños | sí/no | `false` | almacén, organización | Permite que una tarima (con todo lo que trae adentro) tenga inventario de dos dueños. En un 3PL casi nunca se permite. |
| `lpn.label_format` | Formato de etiqueta de LPN | uno de: `free`, `sscc` | `"free"` | almacén, organización | free: el código que se escanee o el consecutivo interno; sscc: SSCC de GS1 de 18 dígitos con dígito verificador (pide el prefijo de empresa GS1). |
| `lpn.sscc_company_prefix` | Prefijo de empresa GS1 (para SSCC) | texto (patrón `^(\d{6,12})?$`) | `""` | almacén, organización | El prefijo que GS1 le asignó a la empresa (de 6 a 12 dígitos). Sin él no se pueden generar SSCC. |
| `lpn.sscc_extension_digit` | Dígito de extensión del SSCC | entero (≥ 0, ≤ 9) | `0` | almacén, organización | Primer dígito del SSCC (0 a 9). Lo elige la empresa; sirve, por ejemplo, para distinguir el almacén que generó la etiqueta. |

## outbound

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `outbound.allocation_strategy` | Estrategia de asignación | uno de: `FIFO`, `FEFO`, `LIFO`, `FMFO`, `LOT` | `"FIFO"` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Qué inventario se toma primero al asignar pedidos: el que entró primero (FIFO, por fecha de recepción del lote), el que caduca antes (FEFO), el más reciente (LIFO), el fabricado primero (FMFO) o por código de lote ascendente (LOT). El cliente puede tener su propia rotación. |
| `outbound.allow_lot_swap` | Permitir surtir otro lote | sí/no | `true` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Si el surtidor escanea un lote distinto al asignado, se acepta cuando cumple la estrategia (FEFO/FIFO) y la vida útil mínima. |
| `outbound.allow_pick_from_storage` | Surtir directo de almacenaje | sí/no | `true` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Si está activo, cuando las ubicaciones de surtido no alcanzan se asigna desde almacenaje. |
| `outbound.allow_substitution` | Permitir sustitutos al surtir | sí/no | `false` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Si está activo, el surtidor puede tomar un artículo sustituto registrado cuando falta el original. El cliente puede prohibirlo. |
| `outbound.carton_fill_pct` | Llenado máximo de caja (%) | número (≥ 10, ≤ 100) | `85` | almacén, organización | Porcentaje del volumen interior de la caja que se usa al sugerir cajas (deja holgura para acomodo y relleno). |
| `outbound.min_remaining_shelf_life_days` | Vida útil mínima para surtir (días) | entero (≥ 0) | `0` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | No se asignan lotes que caduquen antes de esta cantidad de días. |
| `outbound.over_pick_excess` | Qué pasa con lo surtido de más | uno de: `return_to_location`, `keep_if_customer_accepts` | `"return_to_location"` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Dentro de la tolerancia: el excedente se regresa a la ubicación, o se queda en el pedido si el cliente acepta recibir de más. |
| `outbound.over_pick_tolerance_pct` | Tolerancia de sobre-surtido (%) | número (≥ 0, ≤ 100) | `0` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Cuánto se puede surtir de más sobre lo que pide la tarea. 0 = no se acepta surtir de más. |
| `outbound.pack_scan_each` | Empaque pieza por pieza | sí/no | `false` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Al empacar, cada escaneo cuenta una sola pieza (o un empaque completo si se escanea su código). No se teclean cantidades. |
| `outbound.pack_weight_check` | Validar peso de la caja | uno de: `off`, `warn`, `block` | `"block"` | dueño, almacén, organización | Compara el peso capturado al cerrar contra el esperado (artículos + caja): no validar, solo avisar o bloquear. |
| `outbound.pack_weight_tolerance_pct` | Tolerancia de peso de caja (%) | número (≥ 0, ≤ 100) | `5` | dueño, almacén, organización | Diferencia aceptada entre el peso de la báscula y el peso esperado. |
| `outbound.pick_by_uom` | Surtir por unidad de medida | sí/no | `false` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Divide cada línea en tarimas y cajas completas (preferentemente de almacenaje) y piezas sueltas (de ubicaciones de surtido). |
| `outbound.require_packing` | Exigir empaque antes de embarcar | sí/no | `false` | dueño, almacén, organización | Si está activo, un pedido solo se embarca cuando todo lo surtido quedó en cajas cerradas. |
| `outbound.shortage_action` | Decisión ante faltante | uno de: `ship_partial`, `backorder`, `cancel_line` | `"ship_partial"` | dueño, almacén, organización | Cuando una línea no se puede completar: embarcar parcial, dejar lo que falta pendiente (backorder) o cancelar la línea completa. El cliente puede tener su propia regla. |

## pack

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `pack.box_capacity_check` | Revisar la caja al cerrarla | uno de: `off`, `warn`, `block` | `"block"` | dueño, almacén, organización | Al cerrar una caja: peso contra el máximo del tipo de caja, volumen contra su interior, artículos que deben ir solos e incompatibles (temperatura y clase de riesgo). No revisar, avisar o bloquear. |

## pallet

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `pallet.heavy_bottom` | Pesado abajo, frágil arriba | uno de: `off`, `warn`, `block` | `"warn"` | dueño, almacén, organización | Al poner una caja en una cama más alta: avisar o bloquear si pesa más que una caja de abajo o si abajo hay algo frágil. |
| `pallet.layer_fill_pct` | Llenado de cama (%) | número (≥ 50, ≤ 100) | `90` | almacén, organización | Qué porcentaje de la superficie de la tarima se cuenta como usable por cama, porque cajas de distintas medidas no embonan perfecto. |
| `pallet.limit_check` | Tarima fuera de altura o peso | uno de: `warn`, `block` | `"block"` | dueño, almacén, organización | Qué hacer al cerrar una tarima que pasa la altura o el peso máximo: solo avisar o no dejar cerrarla. |
| `pallet.max_height_cm` | Altura máxima de tarima (cm) | número (> 0) o vacío (null) | `null` | dueño, almacén, organización | Altura máxima de una tarima cargada, con todo y la tarima. Se suma a los límites del tipo de tarima y del cliente o transportista: gana el más estricto. Vacío = sin límite propio. |
| `pallet.max_weight_kg` | Peso máximo de tarima (kg) | número (> 0) o vacío (null) | `null` | dueño, almacén, organización | Peso máximo de una tarima cargada, con todo y la tarima. Vacío = sin límite propio. |
| `pallet.mix_scope` | Qué puede ir junto en una tarima de salida | uno de: `order`, `customer`, `any` | `"order"` | dueño, almacén, organización | order: solo cajas del mismo pedido; customer: pedidos del mismo cliente y la misma dirección (tarima por parada); any: cualquier pedido del almacén. |

## report

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `report.max_rows` | Máximo de filas por reporte | entero (≥ 100, ≤ 200000) | `50000` | organización | Tope de filas que devuelve o exporta un reporte armable. Protege a la base de consultas enormes. |
| `report.timeout_seconds` | Tiempo máximo de un reporte (segundos) | entero (≥ 1, ≤ 20) | `15` | organización | Si la consulta tarda más, se corta con un aviso para que se filtre más. |

## returns

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `returns.allow_without_rma` | Recibir devoluciones sin RMA | sí/no | `false` | dueño, almacén, organización | Si está activo, una devolución que llega sin autorización se recibe creando una RMA "ciega" que se revisa después. Si no, se rechaza. |
| `returns.inspection_required` | Inspeccionar devoluciones | sí/no | `true` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Si está activo, lo devuelto entra en cuarentena hasta inspeccionarlo. Si no, lo que llega en buen estado regresa directo a disponible (por ejemplo, una tienda que no inspecciona). |
| `returns.require_original_order` | La RMA exige el pedido original | sí/no | `true` | dueño, almacén, organización | Si está activo, toda RMA debe decir de qué pedido embarcado viene y no puede autorizar más de lo que se embarcó. |
| `returns.restock_opened` | Reacomodar piezas abiertas | sí/no | `true` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Si está activo, una pieza devuelta con empaque abierto puede volver a disponible. Desactívalo para farmacia o alimentos. |
| `returns.rma_valid_days` | Vigencia de la RMA (días) | entero (≥ 1) | `30` | dueño, almacén, organización | Días que tiene el cliente para que la devolución llegue al almacén después de autorizarla. |
| `returns.unknown_serial_action` | Serie que no salió de este almacén | uno de: `reject`, `quarantine` | `"reject"` | artículo en el almacén, artículo, clase, familia, dueño, almacén, organización | Qué hacer si llega una serie que no embarcamos (o que salió en otro pedido): rechazarla, o recibirla en cuarentena marcada para investigar. |
| `returns.window_days` | Plazo para devolver (días) | entero (≥ 0) | `30` | dueño, almacén, organización | Días desde el embarque en que el cliente puede devolver. Fuera de plazo, la RMA necesita aprobación de otra persona. 0 = sin límite. |

## rules

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `rules.activation_requires_approval` | Activar reglas que bloquean pide aprobación | sí/no | `true` | organización | Si está activo, activar (o cambiar estando activa) una regla que bloquea, pide aprobación o pide un dato necesita que otra persona lo apruebe. |
| `rules.enabled` | Reglas propias encendidas | sí/no | `true` | organización | Interruptor general: si se apaga, ninguna regla propia (JSON o código) se evalúa en la organización. Sirve para una emergencia. |
| `rules.eval_budget_ms` | Tiempo máximo de evaluación de reglas (ms) | entero (≥ 10, ≤ 5000) | `300` | organización | Tiempo máximo que pueden tardar las reglas propias en un punto de enganche. Lo que se pase se trata como una regla que falló. |

## security

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `security.anomaly_max_adjustments` | Alerta: ajustes de inventario en la ventana | entero (≥ 0) | `40` | organización | Más ajustes, correcciones o aplicaciones de diferencias de conteo que este número en la ventana generan una alerta (0 = no revisar). |
| `security.anomaly_max_archives` | Alerta: archivados en la ventana | entero (≥ 0) | `20` | organización | Más acciones de archivar (almacenes, artículos, ubicaciones, usuarios...) que este número en la ventana generan una alerta (0 = no revisar). |
| `security.anomaly_max_exports` | Alerta: exportaciones en la ventana | entero (≥ 0) | `15` | organización | Más exportaciones de reportes (Excel o CSV) que este número en la ventana generan una alerta (0 = no revisar). |
| `security.anomaly_max_failed_logins` | Alerta: entradas fallidas en la ventana | entero (≥ 0) | `20` | organización | Más intentos de inicio de sesión fallidos que este número en la ventana generan una alerta (0 = no revisar). |
| `security.anomaly_max_permission_changes` | Alerta: cambios de permisos en la ventana | entero (≥ 0) | `10` | organización | Más cambios de usuarios, roles, alcance, llaves de API o ajustes de seguridad que este número en la ventana generan una alerta (0 = no revisar). |
| `security.anomaly_window_minutes` | Ventana para detectar actividad anormal (minutos) | entero (≥ 1, ≤ 1440) | `15` | organización | Periodo en el que se cuentan ajustes, archivados, cambios de permisos, exportaciones e intentos de entrada fallidos. |
| `security.bulk_archive_threshold` | Archivado masivo que pide aprobación | entero (≥ 1) | `20` | organización | Archivar más registros que este número en una sola acción requiere aprobación de otra persona. |
| `security.mfa_required_roles` | Roles que requieren MFA | lista de texto | `["admin","*"]` | organización | Usuarios con estos roles deben activar el segundo factor para operar. "*" = cualquier usuario con todos los permisos, se llame como se llame su rol. |
| `security.session_hours` | Duración de la sesión (horas) | entero (≥ 1, ≤ 24) | `12` | organización | Cuántas horas dura una sesión desde que la persona entra o la extiende. Antes de que expire, la pantalla avisa y ofrece seguir conectado con un solo botón (WCAG 2.2.1). Si no se configura, se usa la variable SESSION_HOURS del servidor (12 por defecto). |
| `security.session_warning_minutes` | Aviso antes de que expire la sesión (minutos) | entero (≥ 1, ≤ 120) | `5` | organización | Cuántos minutos antes de que termine la sesión aparece el aviso para extenderla. Cada persona puede pedir más tiempo de aviso en Mi perfil → Accesibilidad (por ejemplo si usa lector de pantalla o switch). |

## ui

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `ui.language` | Idioma por defecto de la plataforma | uno de: `es-MX`, `es-419`, `en`, `en-GB`, `zh-CN`, `ja`, `pt-BR`, `pt-PT`, `de` o vacío (null) | `null` | organización | Idioma de las pantallas para quien no ha elegido uno en su perfil: es-MX, es-419, en, en-GB, zh-CN, ja, pt-BR, pt-PT o de. null = el de la instalación (VITE_IDIOMA en la web, TERMINAL_IDIOMA en las pistolas). Cada persona puede elegir el suyo, salvo que administración se lo haya fijado. |
| `ui.rf_speed` | Atajos de la pistola RF | objeto | `{"skipIrrelevant":true,"extrasOnDemand":true,"gs1":true,"qtyOneAuto":true,"skip…` | almacén, organización | Qué pasos se saltan solos en la pistola: lote, caducidad, serie, peso y temperatura solo si el artículo los maneja (skipIrrelevant); datos de excepción detrás de "Más datos" (extrasOnDemand); etiquetas GS1-128 que llenan varios datos de un escaneo (gs1); cantidad 1 de la tarea sin preguntar (qtyOneAuto); cantidad de la tarea sin pantalla (skipPrefilledQty); elecciones de una sola opción (autoSingleChoice); tomar sola la siguiente tarea (chainNextTask). Se puede cambiar por flujo en "flows". |
| `ui.rf_variants` | Variantes de pantallas RF | lista de objetos (máximo 50) | `[]` | almacén, organización | Cambia orden, textos, valores por defecto y pasos visibles de las pantallas RF sin romper el flujo. |
| `ui.theme` | Tema visual | objeto | `{"preset":"grafito","brandName":"almacen-abierto","primary":"#1f3a4d","accent":…` | almacén, organización | Colores, nombre, tamaño de letra y densidad de la app. |
| `ui.theme_package` | Paquete de tema | cualquiera | `null` | almacén, organización | Variables y CSS de apariencia que se cargan sin recompilar (formato en docs/manuales/temas.md). Para quitarlo usa setting.clear. |

## vas

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `vas.order_defaults` | VAS de cada pedido | lista de objetos (máximo 20) | `[]` | dueño, almacén, organización | Servicios que se agregan a todos los pedidos del cliente (por ejemplo, etiquetar con precio). Se aplican con vas.apply_defaults o al cerrar el empaque. |

## yard

| Llave | Nombre | Tipo | Por defecto | Niveles permitidos | Descripción |
|---|---|---|---|---|---|
| `yard.allow_unplanned_moves` | Permitir movimientos sin tarea | sí/no | `true` | almacén, organización | Si está activo, el patiero puede mover un remolque aunque no haya una tarea; queda registrado igual. |
| `yard.appointment_early_minutes` | Tolerancia de llegada temprana (minutos) | entero (≥ 0, ≤ 1440) | `60` | almacén, organización | Cuántos minutos antes de su cita puede llegar un camión sin que cuente como fuera de horario. |
| `yard.appointment_late_minutes` | Tolerancia de llegada tarde (minutos) | entero (≥ 0, ≤ 1440) | `30` | almacén, organización | Cuántos minutos después de su cita puede llegar un camión. Pasado eso cuenta como tarde y, si no llegó, como no se presentó. |
| `yard.close_appointment_on_checkout` | Cerrar la cita al salir | sí/no | `false` | almacén, organización | Si está activo, la salida cierra la cita como terminada. Si no, la cita debe cerrarse antes y la salida se rechaza. |
| `yard.detention_free_hours` | Tiempo libre antes de detención (horas) | número (≥ 0) | `2` | almacén, organización | Horas que el transportista da sin cobrar; pasado eso corre la detención. Se cuenta desde la llegada o desde la cita si llegó antes. |
| `yard.detention_free_hours_by_carrier` | Tiempo libre por transportista (horas) | objeto | `{}` | almacén, organización | Excepciones al tiempo libre por código de transportista, por ejemplo {"TRANS1": 4}. |
| `yard.dwell_alert_hours` | Alerta de estancia larga (horas) | número (≥ 0) | `48` | almacén, organización | Equipo que lleva más de estas horas dentro del patio aparece en alertas. |
| `yard.off_window_action` | Llegada fuera de horario o de otro día | uno de: `allow`, `wait`, `reject` | `"wait"` | almacén, organización | Qué hacer si el camión llega fuera de la tolerancia de su cita: allow = entra normal, wait = entra a espera hasta que lo liberen, reject = no entra. |
| `yard.require_seal_when_loaded` | Exigir sello a lo que llega cargado | sí/no | `true` | almacén, organización | Si está activo, un remolque o contenedor que llega cargado y sin sello queda retenido hasta revisarlo. |
| `yard.walk_in_action` | Llegada sin cita | uno de: `allow`, `wait`, `reject` | `"wait"` | almacén, organización | Qué hacer con un camión que llega sin cita: allow = entra normal, wait = entra a espera hasta que lo liberen, reject = no entra. |
