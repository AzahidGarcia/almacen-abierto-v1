// Diseñador de PROCESOS del sistema: catálogo de fábrica, formato, validación,
// diagrama y documentación.
//
// Un flujo de la pistola (flow-design.ts) son las pantallas de UN comando. Un
// proceso es la cadena completa de un área del almacén (recepción, acomodo,
// conteo, surtido y embarque…): qué etapas tiene, en qué orden, cuáles son
// obligatorias u opcionales, quién las hace, bajo qué condiciones, qué
// disparadores automáticos tiene y qué eventos manda a otros sistemas.
//
// Regla de oro: aquí NO se programa. Cada etapa usa comandos que ya existen en
// el registro (core/registry.ts) y la lógica sigue en el código de cada módulo.
// Lo que se configura es la forma del proceso. Una parte tiene efecto real
// (ver "cableado" en el catálogo) y el resto solo documenta; la pantalla y el
// manual lo dicen en cada elemento para no aparentar lo que no hace.
//
// Todo aquí es lógica pura (sin base de datos): modules/processes.ts arma el
// contexto con lo que hay en la base (roles, códigos, ajustes, reglas,
// webhooks) y guarda y publica las versiones en wms.design_version
// (kind = 'process').
//
// Formato de una definición (lo que se guarda):
//   {
//     etapas: [{ id, nombre, comandos, activa, obligatoria?, rol?, condiciones?, aprobacion?, despuesDe?, nota? }],
//     disparadores: [{ id, activo, nombre?, etapa?, crea? }],
//     eventos: [{ evento, etapa?, consumidor? }],
//   }
// Las etapas y disparadores de fábrica se reconocen por su id; los nuevos
// empiezan con x_ y solo documentan.
import { z } from 'zod';
import type { CommandInfo, RuleInfo } from './flow-design.js';
import { m, t, tn } from '../idiomas/index.js';

// ---------------------------------------------------------------------
// Catálogo de fábrica (sale del comportamiento real del código)
// ---------------------------------------------------------------------

/** Por qué se puede condicionar una etapa. */
export type ConditionKind = 'clases' | 'propietarios' | 'zonas';
const CONDITION_LABEL: Record<ConditionKind, string> = { clases: m('clases'), propietarios: m('propietarios'), zonas: m('zonas') };

/**
 * Efecto real de un elemento: el código del módulo pregunta a la versión
 * publicada del proceso antes de hacerlo (modules/processes.ts, stageOn y
 * triggerOn). Si el elemento está apagado, no se hace aunque el ajuste lo pida.
 * Si está encendido, el ajuste sigue decidiendo los detalles (como hoy).
 */
export interface Wiring {
  /** Dónde se lee en el código (para el manual técnico). */
  donde: string;
  /** Qué pasa al apagarlo, en palabras simples. */
  alApagar: string;
  /** Ajustes que lo encienden: si alguien los fijó "encendido" y el elemento está apagado, es un choque. */
  ajustes: { key: string; enciende: (valor: unknown) => boolean }[];
  /** Condiciones que el código sí sabe evaluar en ese punto (vacío = la etapa no acepta condiciones). */
  condiciones: ConditionKind[];
}

export interface StageCatalog {
  id: string;
  nombre: string;
  descripcion: string;
  /** Comandos registrados que forman la etapa. */
  comandos: string[];
  obligatoria: boolean;
  /** Etapas que, si están en el proceso, deben ir antes de esta. */
  despuesDe: string[];
  /** Rol que la hace por defecto (de security.ts, DEFAULT_ROLES). */
  rol: string;
  cableado?: Wiring;
}

export interface TriggerCatalog {
  id: string;
  nombre: string;
  /** Etapa en la que ocurre. */
  etapa: string;
  /** Qué crea o hace. */
  crea: string;
  cableado?: Omit<Wiring, 'condiciones'>;
  /** Para los que solo documentan: por qué no se apagan desde aquí. */
  nota?: string;
}

export interface ProcessCatalog {
  id: string;
  nombre: string;
  descripcion: string;
  etapas: StageCatalog[];
  disparadores: TriggerCatalog[];
  /** Eventos de la outbox que manda el proceso y en qué etapa. */
  eventos: { evento: string; etapa: string }[];
}

const on = (v: unknown) => v === true;

export const PROCESSES: ProcessCatalog[] = [
  {
    id: 'recepcion',
    nombre: m('Recepción'),
    descripcion: m('Desde la cita del camión hasta cerrar la recepción (modules/inbound.ts, inbound-core.ts e inbound-quality.ts).'),
    etapas: [
      { id: 'cita_anden', nombre: m('Cita de andén'), descripcion: m('Se agenda la llegada en un andén. Sin cita, el ajuste inbound.appointment_policy decide si solo se registra o si pide aprobación.'), comandos: ['dock.schedule'], obligatoria: false, despuesDe: [], rol: 'supervisor' },
      { id: 'documento', nombre: m('Aviso de llegada (ASN u orden de compra)'), descripcion: m('Lo que se espera recibir. Sin documento se recibe a ciegas.'), comandos: ['asn.create'], obligatoria: false, despuesDe: [], rol: 'supervisor' },
      { id: 'abrir', nombre: m('Abrir recepción en andén'), descripcion: m('Se abre el recibo en la puerta (con o sin documento) y se revisa la cita.'), comandos: ['receipt.open'], obligatoria: true, despuesDe: ['cita_anden', 'documento'], rol: 'operator' },
      { id: 'recibir', nombre: m('Recibir líneas'), descripcion: m('Se recibe por línea o por tarima, con lote, caducidad, temperatura y excepciones (de más, dañado, desconocido, rechazo).'), comandos: ['receipt.receive_line', 'receipt.receive_lpn', 'receipt.receive_unknown', 'receipt.refuse'], obligatoria: true, despuesDe: ['abrir'], rol: 'operator' },
      { id: 'etiquetar_lpn', nombre: m('Etiquetar tarima (LPN)'), descripcion: m('Se arma e imprime la etiqueta de la tarima para moverla completa.'), comandos: ['lpn.create', 'lpn.print'], obligatoria: false, despuesDe: ['abrir'], rol: 'operator' },
      {
        id: 'inspeccion_calidad', nombre: m('Inspección de calidad'), descripcion: m('Lo que la política pide inspeccionar entra retenido (cuarentena) y calidad dictamina; lo rechazado puede devolverse al proveedor.'),
        comandos: ['receipt.inspection_decide', 'receipt.return_to_vendor'], obligatoria: false, despuesDe: ['recibir'], rol: 'supervisor',
        cableado: {
          donde: 'modules/inbound-core.ts, qaPolicyFor',
          alApagar: m('Lo recibido ya no queda retenido por la política de inspección (inbound.qa_inspection y por proveedor). Lo que se retiene por otra causa (temperatura, vida útil, recibir siempre en cuarentena) sigue retenido.'),
          ajustes: [
            { key: 'inbound.qa_inspection', enciende: (v) => !!(v as { required?: boolean } | null)?.required },
            { key: 'inbound.qa_inspection_by_supplier', enciende: (v) => Array.isArray(v) && v.some((r) => (r as { required?: boolean }).required) },
          ],
          condiciones: ['clases', 'propietarios'],
        },
      },
      { id: 'cerrar', nombre: m('Cerrar recepción'), descripcion: m('Se cierra el recibo; el documento queda completo o con diferencias.'), comandos: ['receipt.close'], obligatoria: true, despuesDe: ['recibir'], rol: 'operator' },
      { id: 'diferencias', nombre: m('Resolver diferencias'), descripcion: m('Supervisión explica faltantes, sobrantes y lo tecleado, o cierra el documento con faltante.'), comandos: ['receipt.resolve_discrepancy', 'asn.close_short'], obligatoria: false, despuesDe: ['recibir'], rol: 'supervisor' },
    ],
    disparadores: [
      {
        id: 'acomodo_al_recibir', nombre: m('Acomodo listo al recibir'), etapa: 'recibir', crea: m('Tareas de acomodo listas para trabajar en cuanto se recibe'),
        cableado: {
          donde: 'modules/inbound-core.ts, createPutawayTask',
          alApagar: m('Las tareas de acomodo se crean detenidas: supervisión revisa la vista previa y las libera (receipt.release_putaway), igual que con inbound.putaway_release = manual.'),
          ajustes: [{ key: 'inbound.putaway_release', enciende: (v) => v === 'immediate' }],
        },
      },
      { id: 'ofrecer_crossdock', nombre: m('Ofrecer cross-dock'), etapa: 'recibir', crea: m('Si un pedido espera lo recibido, se ofrece mandarlo directo a preparación'), nota: m('Lo decide el ajuste inbound.crossdock_mode.') },
    ],
    eventos: [
      { evento: 'asn.created', etapa: 'documento' },
      { evento: 'receipt.arrival_exception', etapa: 'abrir' },
      { evento: 'receipt.discrepancy', etapa: 'recibir' },
      { evento: 'inspection.created', etapa: 'recibir' },
      { evento: 'inspection.decided', etapa: 'inspeccion_calidad' },
      { evento: 'receipt.closed', etapa: 'cerrar' },
      { evento: 'asn.discrepancies', etapa: 'cerrar' },
    ],
  },
  {
    id: 'acomodo',
    nombre: m('Acomodo'),
    descripcion: m('De la zona de recibo a la ubicación de almacenaje (modules/inbound-putaway.ts y core/putaway-rules.ts).'),
    etapas: [
      { id: 'vista_previa', nombre: m('Vista previa y liberación'), descripcion: m('Supervisión revisa los destinos sugeridos, los cambia si quiere y libera las tareas detenidas.'), comandos: ['receipt.release_putaway'], obligatoria: false, despuesDe: [], rol: 'supervisor' },
      {
        id: 'dos_pasos', nombre: m('Llevar a zona intermedia (dos pasos)'), descripcion: m('Primero a una zona intermedia (por ejemplo frente al pasillo) y luego a su ubicación final.'),
        comandos: ['putaway.confirm'], obligatoria: false, despuesDe: ['vista_previa'], rol: 'operator',
        cableado: {
          donde: 'modules/inbound-core.ts, createPutawayTask',
          alApagar: m('El acomodo va directo a la ubicación final aunque inbound.putaway_two_step esté activo.'),
          ajustes: [{ key: 'inbound.putaway_two_step', enciende: on }],
          condiciones: ['clases', 'propietarios'],
        },
      },
      { id: 'confirmar', nombre: m('Confirmar en la ubicación'), descripcion: m('Se escanea la ubicación sugerida (u otra con motivo) o la tarima completa.'), comandos: ['putaway.confirm', 'putaway.confirm_lpn'], obligatoria: true, despuesDe: ['vista_previa', 'dos_pasos'], rol: 'operator' },
      { id: 'excepciones', nombre: m('Ubicación llena o pausa'), descripcion: m('Si la ubicación está llena se sugiere otra; la tarea puede dejarse a medias para que otra persona la termine.'), comandos: ['putaway.report_full', 'putaway.pause'], obligatoria: false, despuesDe: [], rol: 'operator' },
    ],
    disparadores: [
      { id: 'segundo_paso', nombre: m('Tarea al destino final'), etapa: 'dos_pasos', crea: m('Al dejarlo en la zona intermedia se crea la tarea a la ubicación final'), nota: m('Es parte del acomodo en dos pasos: se apaga junto con esa etapa.') },
    ],
    eventos: [
      { evento: 'putaway.released', etapa: 'vista_previa' },
      { evento: 'putaway.overflow', etapa: 'confirmar' },
      { evento: 'putaway.no_location', etapa: 'excepciones' },
    ],
  },
  {
    id: 'conteo_ciclico',
    nombre: m('Conteo cíclico'),
    descripcion: m('Conteos programados (ABC, por zona o artículo) y disparados por eventos, con revisión de diferencias (modules/counts.ts).'),
    etapas: [
      { id: 'programar', nombre: m('Programar conteos'), descripcion: m('Programa ABC con calendario o planes por ubicación, zona, artículo o clase.'), comandos: ['count.program_set', 'count.program_generate', 'count.plan_create'], obligatoria: false, despuesDe: [], rol: 'supervisor' },
      { id: 'por_evento', nombre: m('Conteos por evento'), descripcion: m('Una ubicación se cuenta cuando pasa algo raro (vacía al surtir, saldo en cero, bajo mínimo, diferencia al surtir) o a pedido de supervisión.'), comandos: ['count.trigger', 'count.scan_triggers'], obligatoria: false, despuesDe: [], rol: 'supervisor' },
      { id: 'contar', nombre: m('Contar'), descripcion: m('Se cuenta a ciegas o con cantidad a la vista; las diferencias grandes piden reconteo.'), comandos: ['count.submit'], obligatoria: true, despuesDe: ['programar', 'por_evento'], rol: 'operator' },
      { id: 'revisar', nombre: m('Revisar y aplicar diferencias'), descripcion: m('Supervisión aplica o rechaza las diferencias; por cantidad o valor puede pedir aprobación.'), comandos: ['count.apply_variances', 'count.reject_variances'], obligatoria: true, despuesDe: ['contar'], rol: 'supervisor' },
      { id: 'cerrar_plan', nombre: m('Cerrar el plan'), descripcion: m('El plan se cierra solo al terminar; se puede cerrar a mano.'), comandos: ['count.plan_close'], obligatoria: false, despuesDe: ['revisar'], rol: 'supervisor' },
    ],
    disparadores: [
      ...([
        ['evento_ubicacion_vacia', m('Ubicación vacía al surtir'), 'empty_on_pick'],
        ['evento_saldo_cero', m('Saldo en cero'), 'zero_balance'],
        ['evento_diferencia_surtido', m('Diferencia al surtir o reabastecer'), 'pick_variance'],
        ['evento_bajo_minimo', m('Saldo bajo el mínimo'), 'below_min'],
      ] as const).map(([id, nombre, evento]): TriggerCatalog => ({
        id, nombre, etapa: 'por_evento', crea: t('Conteo de la ubicación ({evento})', { evento }),
        cableado: {
          donde: 'modules/counts.ts, triggerCount',
          alApagar: t('Ese evento ya no crea conteos aunque count.event_triggers lo incluya. Los conteos que pide supervisión a mano siguen funcionando.'),
          ajustes: [{ key: 'count.event_triggers', enciende: (v) => Array.isArray(v) && v.includes(evento) }],
        },
      })),
    ],
    eventos: [
      { evento: 'count.triggered', etapa: 'por_evento' },
      { evento: 'inventory.moved', etapa: 'revisar' },
    ],
  },
  {
    id: 'surtido_embarque',
    nombre: m('Surtido y embarque'),
    descripcion: m('Del pedido al camión: asignación, ola, surtido, empaque, carga y embarque (modules/outbound*.ts, picking.ts, packing.ts y loads.ts).'),
    etapas: [
      { id: 'pedido', nombre: m('Recibir pedido'), descripcion: m('El pedido llega por pantalla, archivo o integración.'), comandos: ['order.create'], obligatoria: true, despuesDe: [], rol: 'supervisor' },
      { id: 'asignar', nombre: m('Asignar inventario'), descripcion: m('Se reserva inventario con la rotación del ajuste (FIFO, FEFO, LIFO) y las reglas propias.'), comandos: ['order.allocate'], obligatoria: true, despuesDe: ['pedido'], rol: 'supervisor' },
      { id: 'planear_carga', nombre: m('Planear la carga'), descripcion: m('Unidad, andén, ventana y paradas. Se puede planear antes de surtir.'), comandos: ['load.create', 'load.assign'], obligatoria: false, despuesDe: ['pedido'], rol: 'supervisor' },
      { id: 'liberar', nombre: m('Liberar (por ola o por pedido)'), descripcion: m('Se planean y liberan olas (o pedidos sueltos) y salen las tareas de surtido.'), comandos: ['wave.plan', 'wave.release', 'order.release'], obligatoria: true, despuesDe: ['asignar'], rol: 'supervisor' },
      { id: 'surtir', nombre: m('Surtir'), descripcion: m('Se surte en piso con sus excepciones (faltante, ubicación vacía, sustituto).'), comandos: ['pick.confirm', 'pick.short', 'pick.location_empty', 'pick.substitute'], obligatoria: true, despuesDe: ['liberar'], rol: 'operator' },
      { id: 'empacar', nombre: m('Empacar'), descripcion: m('Cajas y tarimas de salida; outbound.require_packing decide si es obligatorio para embarcar.'), comandos: ['pack.open', 'pack.add', 'pack.close', 'pack.finish'], obligatoria: false, despuesDe: ['surtir'], rol: 'operator' },
      { id: 'cargar', nombre: m('Cargar el camión'), descripcion: m('Contenedor por contenedor en la pistola; cargar no mueve inventario.'), comandos: ['load.start', 'load.scan'], obligatoria: false, despuesDe: ['surtir', 'empacar', 'planear_carga'], rol: 'operator' },
      {
        id: 'sello', nombre: m('Sello al cerrar la carga'), descripcion: m('La carga se cierra con número de sello (formato y que no se repita).'), comandos: ['load.close'], obligatoria: false, despuesDe: ['cargar'], rol: 'supervisor',
        cableado: {
          donde: 'modules/loads.ts, load.close',
          alApagar: m('La carga se puede cerrar sin número de sello aunque load.require_seal esté activo. Si se captura un sello, se sigue revisando su formato y que no se repita.'),
          ajustes: [{ key: 'load.require_seal', enciende: on }],
          condiciones: [],
        },
      },
      { id: 'embarcar', nombre: m('Embarcar'), descripcion: m('Sale el inventario y se avisa al sistema de ventas.'), comandos: ['shipment.ship', 'load.ship'], obligatoria: true, despuesDe: ['surtir', 'empacar', 'cargar', 'sello'], rol: 'supervisor' },
    ],
    disparadores: [
      {
        id: 'etiqueta_al_cerrar_caja', nombre: m('Etiqueta al cerrar la caja'), etapa: 'empacar', crea: m('Manda la etiqueta de la caja a la impresora configurada'),
        cableado: {
          donde: 'modules/devices-core.ts, printOnPackClose',
          alApagar: m('Al cerrar una caja ya no se manda su etiqueta a la impresora aunque devices.print_on_pack_close esté activo.'),
          ajustes: [{ key: 'devices.print_on_pack_close', enciende: on }],
        },
      },
      { id: 'reabasto_antes_de_surtir', nombre: m('Reabasto antes de surtir'), etapa: 'liberar', crea: m('Tareas de reabasto para lo que la ola necesita'), nota: m('Lo decide la plantilla de ola (opción "reabastecer primero").') },
    ],
    eventos: [
      { evento: 'order.created', etapa: 'pedido' },
      { evento: 'wave.released', etapa: 'liberar' },
      { evento: 'pick.short', etapa: 'surtir' },
      { evento: 'order.line_short', etapa: 'surtir' },
      { evento: 'load.closed', etapa: 'sello' },
      { evento: 'load.shipped', etapa: 'embarcar' },
      { evento: 'order.shipped', etapa: 'embarcar' },
    ],
  },
  {
    id: 'reabasto',
    nombre: m('Reabasto'),
    descripcion: m('Llenar las ubicaciones de surtido desde almacenaje: mínimo y máximo, urgente y faltante en el origen (modules/replenish.ts).'),
    etapas: [
      { id: 'reglas', nombre: m('Reglas de mínimo y máximo'), descripcion: m('Por ubicación de surtido y artículo, con redondeo a caja completa.'), comandos: ['replenish.rule_set'], obligatoria: true, despuesDe: [], rol: 'supervisor' },
      { id: 'generar', nombre: m('Generar tareas'), descripcion: m('Lo que bajó del mínimo se llena hasta el máximo; sin origen, se avisa.'), comandos: ['replenish.generate'], obligatoria: true, despuesDe: ['reglas'], rol: 'supervisor' },
      { id: 'urgente', nombre: m('Reabasto urgente'), descripcion: m('La ubicación quedó vacía o surtido lo pide: la tarea sale con la prioridad más alta.'), comandos: ['replenish.urgent'], obligatoria: false, despuesDe: ['reglas'], rol: 'supervisor' },
      { id: 'confirmar', nombre: m('Confirmar reabasto'), descripcion: m('Se lleva del origen a la ubicación de surtido.'), comandos: ['replenish.confirm'], obligatoria: true, despuesDe: ['generar', 'urgente'], rol: 'operator' },
      { id: 'faltante', nombre: m('Faltante en el origen'), descripcion: m('Si el origen no tiene lo esperado se reporta, se pide conteo y se busca otro origen.'), comandos: ['replenish.short'], obligatoria: false, despuesDe: ['generar'], rol: 'operator' },
    ],
    disparadores: [
      { id: 'conteo_del_origen', nombre: m('Conteo del origen'), etapa: 'faltante', crea: m('Conteo de la ubicación de origen'), nota: m('Lo controla el disparador "Diferencia al surtir o reabastecer" del proceso Conteo cíclico.') },
    ],
    eventos: [
      { evento: 'replenish.no_source', etapa: 'generar' },
      { evento: 'count.triggered', etapa: 'faltante' },
    ],
  },
  {
    id: 'devoluciones',
    nombre: m('Devoluciones'),
    descripcion: m('Devoluciones de cliente (RMA), inspección pieza por pieza, destrucción y devolución a proveedor (modules/returns.ts).'),
    etapas: [
      { id: 'autorizar', nombre: m('Autorizar la devolución (RMA)'), descripcion: m('Qué puede regresar el cliente, con su pedido original. returns.allow_without_rma decide si se recibe sin RMA.'), comandos: ['rma.create'], obligatoria: false, despuesDe: [], rol: 'supervisor' },
      { id: 'recibir', nombre: m('Recibir en la mesa de devoluciones'), descripcion: m('Se abre la recepción escaneando la RMA y se recibe pieza por pieza con su condición.'), comandos: ['rma.receive_open', 'rma.receive_line', 'rma.receive_close'], obligatoria: true, despuesDe: ['autorizar'], rol: 'operator' },
      {
        id: 'inspeccion', nombre: m('Inspeccionar'), descripcion: m('Lo devuelto queda en cuarentena hasta decidir su destino: reacomodar, reacondicionar, devolver al proveedor, destruir o cuarentena.'),
        comandos: ['rma.inspect'], obligatoria: false, despuesDe: ['recibir'], rol: 'operator',
        cableado: {
          donde: 'modules/returns.ts, rma.receive_line',
          alApagar: m('Lo que llega en buen estado y sin marcas (caducado, lote retenido, serie desconocida) regresa directo a disponible. Lo dañado o con marcas sigue en cuarentena.'),
          ajustes: [{ key: 'returns.inspection_required', enciende: on }],
          condiciones: ['clases', 'propietarios'],
        },
      },
      { id: 'destino', nombre: m('Destruir o devolver al proveedor'), descripcion: m('Destrucción con evidencia y aprobación, o devolución a proveedor (RTV).'), comandos: ['disposal.create', 'rtv.create', 'rtv.pick', 'rtv.ship'], obligatoria: false, despuesDe: ['recibir', 'inspeccion'], rol: 'supervisor' },
      { id: 'cerrar', nombre: m('Cerrar la devolución'), descripcion: m('Al cerrar se manda el resultado por artículo; el reembolso lo hace el sistema de ventas.'), comandos: ['rma.close'], obligatoria: true, despuesDe: ['recibir', 'inspeccion'], rol: 'supervisor' },
    ],
    disparadores: [],
    eventos: [
      { evento: 'rma.created', etapa: 'autorizar' },
      { evento: 'rma.line_received', etapa: 'recibir' },
      { evento: 'rma.inspected', etapa: 'inspeccion' },
      { evento: 'inventory.disposed', etapa: 'destino' },
      { evento: 'rtv.shipped', etapa: 'destino' },
      { evento: 'rma.closed', etapa: 'cerrar' },
    ],
  },
  {
    id: 'traspasos',
    nombre: m('Traspasos'),
    descripcion: m('Entre almacenes de la misma organización, con inventario en tránsito visible (modules/transfers.ts).'),
    etapas: [
      { id: 'crear', nombre: m('Crear el traspaso'), descripcion: m('Orden con sus líneas (artículo, lote y cantidad).'), comandos: ['inventory.transfer_create'], obligatoria: true, despuesDe: [], rol: 'supervisor' },
      { id: 'enviar', nombre: m('Enviar'), descripcion: m('Sale del origen a su ubicación de tránsito en una tarima del traspaso.'), comandos: ['inventory.transfer_ship'], obligatoria: true, despuesDe: ['crear'], rol: 'supervisor' },
      { id: 'recibir', nombre: m('Recibir en el destino'), descripcion: m('Lo que llega sale del tránsito y entra al destino, en buen estado o dañado.'), comandos: ['inventory.transfer_receipt_start', 'inventory.transfer_receive'], obligatoria: true, despuesDe: ['enviar'], rol: 'operator' },
      { id: 'cerrar', nombre: m('Cerrar y explicar diferencias'), descripcion: m('Lo que no llegó se explica como merma o regreso al origen; pide aprobación si pasa los umbrales.'), comandos: ['inventory.transfer_close'], obligatoria: true, despuesDe: ['recibir'], rol: 'supervisor' },
    ],
    disparadores: [
      { id: 'conteo_por_sobrante', nombre: m('Conteo por sobrante'), etapa: 'recibir', crea: m('Conteo de la ubicación de origen cuando llega de más'), nota: m('Siempre se pide: un sobrante casi siempre es un error de captura en el origen.') },
    ],
    eventos: [
      { evento: 'transfer.shipped', etapa: 'enviar' },
      { evento: 'transfer.received', etapa: 'recibir' },
      { evento: 'transfer.closed', etapa: 'cerrar' },
    ],
  },
  {
    id: 'integraciones',
    nombre: m('Integraciones y eventos'),
    descripcion: m('Lo que entra por la bandeja (cada mensaje se vuelve un comando por su mapeo) y lo que sale por webhooks desde la outbox (modules/integrations.ts).'),
    etapas: [
      { id: 'mapeo', nombre: m('Publicar el mapeo de mensajes'), descripcion: m('Cada tipo de mensaje (por ejemplo pedido@1) va a exactamente un comando; sin mapeo el mensaje queda fallido.'), comandos: ['mapping.publish'], obligatoria: true, despuesDe: [], rol: 'admin' },
      { id: 'recibir_mensaje', nombre: m('Recibir mensaje en la bandeja'), descripcion: m('Con sobre, firma e idempotencia; se ejecuta con los permisos de la llave que lo mandó.'), comandos: ['order.create', 'asn.create', 'item.create'], obligatoria: true, despuesDe: ['mapeo'], rol: 'integration' },
      { id: 'reprocesar', nombre: m('Reprocesar con error'), descripcion: m('Se corrige el mapeo o el dato y se vuelve a procesar el mensaje.'), comandos: ['integration.reprocess'], obligatoria: false, despuesDe: ['recibir_mensaje'], rol: 'supervisor' },
      { id: 'suscribir', nombre: m('Suscribir webhooks'), descripcion: m('Qué eventos salen, a qué URL y en qué formato (JSON o X12).'), comandos: ['webhook.subscribe'], obligatoria: false, despuesDe: [], rol: 'admin' },
      { id: 'foto_inventario', nombre: m('Publicar foto de inventario'), descripcion: m('Saldos por almacén y dueño para el ERP.'), comandos: ['inventory.publish_snapshot'], obligatoria: false, despuesDe: [], rol: 'supervisor' },
    ],
    disparadores: [
      { id: 'salida_outbox', nombre: m('Entrega a webhooks'), etapa: 'suscribir', crea: m('Cada evento de la outbox se manda a los webhooks suscritos, con reintentos'), nota: m('Siempre activo: se controla con las suscripciones (webhook.subscribe y webhook.deactivate).') },
    ],
    eventos: [
      { evento: 'order.created', etapa: 'recibir_mensaje' },
      { evento: 'asn.created', etapa: 'recibir_mensaje' },
      { evento: 'item.created', etapa: 'recibir_mensaje' },
      { evento: 'inventory.snapshot', etapa: 'foto_inventario' },
    ],
  },
];

export const PROCESS_IDS = PROCESSES.map((p) => p.id);
export const processById = (id: string) => PROCESSES.find((p) => p.id === id);

/**
 * Eventos que el sistema emite (outbox). Una prueba compara esta lista con
 * los ctx.emit() del código (test/procesos.test.ts) para que no se desfase.
 */
export const KNOWN_EVENTS = [
  'approval.executed', 'approval.rejected', 'approval.requested', 'asn.created', 'asn.discrepancies', 'count.physical_closed',
  'count.physical_started', 'count.triggered', 'crossdock.done', 'device.alert', 'flow.published', 'inbound.returned_to_vendor',
  'inspection.created', 'inspection.decided', 'inventory.corrected', 'inventory.damaged', 'inventory.disposed', 'inventory.hold_placed',
  'inventory.hold_released', 'inventory.moved', 'inventory.owner_changed', 'inventory.snapshot', 'item.created', 'kit.built',
  'kit.order_cancelled', 'kit.order_created', 'kit.unbuilt', 'load.cancelled', 'load.closed', 'load.container_unloaded', 'load.planned',
  'load.reopened', 'load.shipped', 'location.locked', 'location.unlocked', 'lot.held', 'lot.updated', 'lpn.moved', 'order.cancelled',
  'order.created', 'order.line_short', 'order.shipped', 'pick.short', 'pick.substituted', 'process.published', 'putaway.no_location',
  'putaway.overflow', 'putaway.released', 'receipt.arrival_exception', 'receipt.closed', 'receipt.discrepancy', 'receipt.line_corrected',
  'receipt.refused', 'receipt.unknown_item', 'receipt.voided', 'replenish.no_source', 'return.received', 'rma.cancelled', 'rma.closed',
  'rma.created', 'rma.inspected', 'rma.line_received', 'rtv.cancelled', 'rtv.created', 'rtv.shipped', 'rule.status_changed', 'safety_exception.granted',
  'security.anomaly', 'transfer.closed', 'transfer.received', 'transfer.shipped', 'vas.task_created', 'vas.task_progress',
  'warehouse.archived', 'wave.cancelled', 'wave.released', 'yard.checked_in', 'yard.checked_out', 'yard.door_blocked', 'yard.exception',
  'yard.move_requested', 'yard.moved', 'yard.no_show',
];

// ---------------------------------------------------------------------
// Formato de una definición
// ---------------------------------------------------------------------

/** Etapas y disparadores nuevos: x_ y letras minúsculas, números o guion bajo. */
export const CUSTOM_ID = /^x_[a-z0-9_]{2,40}$/;
const elementId = z.string().regex(/^[a-z][a-z0-9_]{1,42}$/, m('El id lleva letras minúsculas, números o guion bajo (los nuevos empiezan con x_).'));
const code = z.string().trim().min(1).max(64);

export const conditionsSchema = z.object({
  clases: z.array(code).max(30).optional(),
  propietarios: z.array(code).max(30).optional(),
  zonas: z.array(code).max(30).optional(),
}).strict();
export type ProcessConditions = z.infer<typeof conditionsSchema>;

export const stageSchema = z.object({
  id: elementId,
  nombre: z.string().trim().min(1).max(60),
  comandos: z.array(z.string().min(3).max(80)).min(1).max(10),
  activa: z.boolean().default(true),
  /** Solo etapas nuevas: si es obligatoria. Las de fábrica la traen del catálogo. */
  obligatoria: z.boolean().optional(),
  /** Rol que la hace (código de rol). Se revisa que pueda ejecutar sus comandos. */
  rol: z.string().trim().min(1).max(40).optional(),
  condiciones: conditionsSchema.optional(),
  /** Marca que la etapa pide aprobación de otra persona (la deciden los ajustes del comando). */
  aprobacion: z.boolean().optional(),
  /** Solo etapas nuevas: qué etapas deben ir antes. */
  despuesDe: z.array(elementId).max(10).optional(),
  nota: z.string().trim().max(300).optional(),
}).strict();
export type ProcessStage = z.infer<typeof stageSchema>;

export const triggerSchema = z.object({
  id: elementId,
  activo: z.boolean(),
  /** Solo disparadores nuevos (x_…): nombre, etapa y qué crea. */
  nombre: z.string().trim().min(1).max(60).optional(),
  etapa: elementId.optional(),
  crea: z.string().trim().min(3).max(160).optional(),
}).strict();
export type ProcessTrigger = z.infer<typeof triggerSchema>;

export const eventSchema = z.object({
  evento: z.string().regex(/^[a-z_]+\.[a-z_]+$/, m('Un evento se escribe como area.accion (por ejemplo receipt.closed).')),
  etapa: elementId.optional(),
  /** Quién lo lee (por ejemplo "ERP por webhook"). Sin consumidor y sin webhook suscrito, se avisa. */
  consumidor: z.string().trim().min(2).max(120).optional(),
}).strict();

export const processDefinitionSchema = z.object({
  etapas: z.array(stageSchema).min(1).max(25),
  disparadores: z.array(triggerSchema).max(20).default([]),
  eventos: z.array(eventSchema).max(30).default([]),
}).strict();
export type ProcessDefinition = z.infer<typeof processDefinitionSchema>;

/** Definición de fábrica de un proceso (todo activo: los ajustes deciden los detalles, como hoy). */
export function factoryDefinition(p: ProcessCatalog): ProcessDefinition {
  return {
    etapas: p.etapas.map((s) => ({ id: s.id, nombre: s.nombre, comandos: [...s.comandos], activa: true, rol: s.rol })),
    disparadores: p.disparadores.map((t) => ({ id: t.id, activo: true })),
    eventos: p.eventos.map((e) => ({ evento: e.evento, etapa: e.etapa })),
  };
}

// ---------------------------------------------------------------------
// Validación
// ---------------------------------------------------------------------

/** Un problema encontrado. "error" impide guardar o publicar; "aviso" hay que aceptarlo al publicar. */
export interface ProcessProblem {
  nivel: 'error' | 'aviso';
  /** Tipo de problema (fijo, para pruebas, para la pantalla y para el chatbot). */
  codigo: string;
  mensaje: string;
  /** Etapa o disparador señalado, si aplica. */
  elemento?: string;
  indice?: number;
}

/** Lo que la validación necesita saber del sistema (lo arma modules/processes.ts). */
export interface ProcessValidationContext {
  command: (name: string) => CommandInfo | undefined;
  /** Roles de la organización con sus permisos. */
  roles: { code: string; permissions: string[] }[];
  hasPermission: (permissions: string[], name: string) => boolean;
  /** Códigos que existen (en mayúsculas o como estén guardados). */
  codigos: { clases: Set<string>; propietarios: Set<string>; zonas: Set<string> };
  /** Etapas con clases y propietarios a la vez que no tienen ningún artículo en común. */
  combinacionesVacias?: Set<string>;
  /** Por elemento cableado (etapa o disparador): niveles donde un ajuste lo enciende explícitamente. */
  encendidoPorAjuste?: Record<string, string[]>;
  rules: RuleInfo[];
  processCommands: Record<string, string[]>;
  /** Eventos con un webhook activo suscrito ('*' = todos). */
  webhookEvents?: Set<string>;
  baseVersion?: number | null;
  latestVersion?: number | null;
}

export interface ProcessValidation {
  ok: boolean;
  problemas: ProcessProblem[];
  /** La definición ya leída (null si el formato no es válido). */
  definicion: ProcessDefinition | null;
  mermaid: string | null;
  /** Qué tiene efecto real y qué solo documenta, elemento por elemento. */
  efectos: ProcessEffect[];
}

export interface ProcessEffect {
  elemento: string;
  nombre: string;
  tipo: 'etapa' | 'disparador';
  real: boolean;
  texto: string;
}

/** Ajusta el texto de un id para los mensajes. */
const q = (s: string) => `«${t(s)}»`;

export function validateProcess(processId: string, raw: unknown, vctx: ProcessValidationContext): ProcessValidation {
  const proc = processById(processId);
  const problems: ProcessProblem[] = [];
  const err = (codigo: string, mensaje: string, extra: Partial<ProcessProblem> = {}) => problems.push({ nivel: 'error', codigo, mensaje, ...extra });
  const warn = (codigo: string, mensaje: string, extra: Partial<ProcessProblem> = {}) => problems.push({ nivel: 'aviso', codigo, mensaje, ...extra });
  if (!proc) {
    err('proceso_desconocido', t('No existe el proceso "{processId}". Los procesos son: {list}.', { processId, list: PROCESSES.map((p) => t(p.nombre)).join(', ') }));
    return { ok: false, problemas: problems, definicion: null, mermaid: null, efectos: [] };
  }

  // 1. Formato.
  const parsed = processDefinitionSchema.safeParse(raw);
  if (!parsed.success) {
    for (const i of parsed.error.issues) err('formato', `${i.path.join('.') || t('definición')}: ${i.message}`);
    return { ok: false, problemas: problems, definicion: null, mermaid: null, efectos: [] };
  }
  const def = parsed.data;
  const catStage = new Map(proc.etapas.map((s) => [s.id, s]));
  const catTrigger = new Map(proc.disparadores.map((t) => [t.id, t]));
  const pos = new Map<string, number>();

  // 2. Etapas: que existan, sin repetirse, con comandos reales.
  def.etapas.forEach((s, i) => {
    const cat = catStage.get(s.id);
    if (pos.has(s.id)) err('etapa_repetida', t('La etapa {nombre} aparece dos veces: el proceso regresaría a una etapa ya hecha. Quita una.', { nombre: q(s.nombre) }), { elemento: s.id, indice: i });
    else pos.set(s.id, i);
    if (!cat && !CUSTOM_ID.test(s.id)) {
      err('etapa_desconocida', t('{id} no es una etapa de {nombre}. Una etapa nueva lleva un id que empieza con x_ (por ejemplo x_revision_extra).', { id: q(s.id), nombre: t(proc.nombre) }), { elemento: s.id, indice: i });
      return;
    }
    if (cat) {
      const same = cat.comandos.length === s.comandos.length && cat.comandos.every((c) => s.comandos.includes(c));
      if (!same) err('comandos_fijos', t('Los comandos de la etapa de fábrica {nombre} no se cambian desde aquí (son {comandos}). Para otra cosa agrega una etapa nueva.', { nombre: q(cat.nombre), comandos: cat.comandos.join(', ') }), { elemento: s.id, indice: i });
      if (s.obligatoria !== undefined && s.obligatoria !== cat.obligatoria) err('obligatoria_fija', t('Si {nombre} es obligatoria lo decide el sistema, no el diseño.', { nombre: q(cat.nombre) }), { elemento: s.id, indice: i });
      if (s.despuesDe && s.despuesDe.join() !== cat.despuesDe.join()) err('orden_fijo', t('El orden mínimo de {nombre} lo marca el sistema; no se cambia desde aquí.', { nombre: q(cat.nombre) }), { elemento: s.id, indice: i });
    }
    for (const c of s.comandos) {
      if (!vctx.command(c)) err('comando_no_existe', t('La etapa {nombre} usa el comando "{c}", que no existe en este sistema. Desde aquí no se inventan comandos: elige uno del registro.', { nombre: q(s.nombre), c }), { elemento: s.id, indice: i });
    }
  });

  // 3. Etapas obligatorias: presentes y activas.
  for (const cat of proc.etapas.filter((s) => s.obligatoria)) {
    const s = def.etapas.find((x) => x.id === cat.id);
    if (!s) err('etapa_obligatoria', t('Falta la etapa obligatoria {nombre}: sin ella {nombre2} no funciona.', { nombre: q(cat.nombre), nombre2: proc.nombre }), { elemento: cat.id });
    else if (s.activa === false) err('etapa_obligatoria', t('La etapa {nombre} es obligatoria y no se puede apagar.', { nombre: q(cat.nombre) }), { elemento: cat.id, indice: pos.get(cat.id) });
  }

  // 4. Orden: lo que debe ir antes va antes, y sin ciclos entre etapas nuevas.
  const before = (s: ProcessStage) => catStage.get(s.id)?.despuesDe ?? s.despuesDe ?? [];
  const cyclic = findCycle(def.etapas.map((s) => ({ id: s.id, antes: before(s) })));
  if (cyclic.length) err('ciclo', t('Hay un ciclo: {cyclic}. Cada etapa pide que la otra vaya antes, así nunca empezaría.', { cyclic: cyclic.map((id) => q(def.etapas.find((s) => s.id === id)?.nombre ?? id)).join(' → ') }), { elemento: cyclic[0] });
  def.etapas.forEach((s, i) => {
    for (const d of before(s)) {
      if (cyclic.includes(s.id) && cyclic.includes(d)) continue; // ya se dijo arriba
      const known = catStage.has(d) || def.etapas.some((x) => x.id === d);
      if (!known) {
        err('etapa_desconocida', t('La etapa {nombre} dice ir después de "{d}", que no está en el proceso.', { nombre: q(s.nombre), d }), { elemento: s.id, indice: i });
        continue;
      }
      const j = pos.get(d);
      if (j !== undefined && j > i) {
        const other = def.etapas[j]!;
        err('orden_imposible', t('{nombre} no puede ir antes de {nombre2}: necesita lo que esa etapa deja hecho. Súbela o baja la otra.', { nombre: q(s.nombre), nombre2: q(other.nombre) }), { elemento: s.id, indice: i });
      }
    }
  });

  // 5. Roles: que existan y puedan ejecutar los comandos de su etapa.
  def.etapas.forEach((s, i) => {
    if (!s.rol) return;
    const role = vctx.roles.find((r) => r.code === s.rol);
    if (!role) {
      err('rol_no_existe', t('La etapa {nombre} la hace el rol "{rol}", que no existe en tu organización.', { nombre: q(s.nombre), rol: s.rol }), { elemento: s.id, indice: i });
      return;
    }
    const missing = s.comandos.filter((c) => vctx.command(c) && !vctx.hasPermission(role.permissions, vctx.command(c)!.permission));
    if (missing.length) {
      err('rol_sin_permiso', t('El rol "{rol}" no puede ejecutar {missing} y la etapa {nombre} lo necesita. Dale el permiso al rol o elige otro.', { rol: s.rol, missing: missing.join(', '), nombre: q(s.nombre) }), { elemento: s.id, indice: i });
    }
  });

  // 6. Condiciones: que se puedan cumplir, que no choquen y que el código las sepa evaluar.
  def.etapas.forEach((s, i) => {
    const c = s.condiciones;
    if (!c) return;
    const cat = catStage.get(s.id);
    const mandatory = cat ? cat.obligatoria : !!s.obligatoria;
    const kinds = (Object.keys(c) as ConditionKind[]).filter((k) => c[k] !== undefined);
    if (mandatory && kinds.length) {
      err('condicion_choca', t('{nombre} es obligatoria y no puede depender de una condición: para lo demás quedaría sin hacerse.', { nombre: q(s.nombre) }), { elemento: s.id, indice: i });
    }
    for (const k of kinds) {
      const list = c[k]!;
      if (!list.length) {
        err('condicion_nunca', t('La condición por {k} de {nombre} está vacía: nunca se cumpliría. Quítala o agrega un código.', { k: t(CONDITION_LABEL[k]), nombre: q(s.nombre) }), { elemento: s.id, indice: i });
        continue;
      }
      const unknown = list.filter((v) => !vctx.codigos[k].has(v));
      if (unknown.length) {
        err('condicion_nunca', t('La condición de {nombre} usa {k} que no existen: {unknown}. Nunca se cumpliría.', { nombre: q(s.nombre), k: t(CONDITION_LABEL[k]), unknown: unknown.join(', ') }), { elemento: s.id, indice: i });
      }
    }
    if (vctx.combinacionesVacias?.has(s.id)) {
      err('condicion_nunca', t('En {nombre} ningún artículo es a la vez de esas clases y de esos propietarios: la condición nunca se cumpliría.', { nombre: q(s.nombre) }), { elemento: s.id, indice: i });
    }
    if (cat?.cableado) {
      const unsupported = kinds.filter((k) => !cat.cableado!.condiciones.includes(k));
      if (unsupported.length) {
        const allowed = cat.cableado.condiciones;
        err('condicion_sin_efecto', allowed.length
          ? t('{nombre} no puede condicionarse por {unsupported}: en ese punto el sistema solo sabe la {allowed}. Quítala para no aparentar algo que no pasa.', { nombre: q(s.nombre), unsupported: unsupported.map((k) => t(CONDITION_LABEL[k])).join(` ${t('ni')} `), allowed: allowed.map((k) => t(CONDITION_LABEL[k])).join(` ${t('y')} `) })
          : t('{nombre} no puede condicionarse por {unsupported}: el sistema no la evalúa por condición. Quítala para no aparentar algo que no pasa.', { nombre: q(s.nombre), unsupported: unsupported.map((k) => t(CONDITION_LABEL[k])).join(` ${t('ni')} `) }), { elemento: s.id, indice: i });
      }
    }
  });

  // 7. Aprobaciones: solo si algún comando de la etapa puede pedirla.
  def.etapas.forEach((s, i) => {
    if (!s.aprobacion) return;
    if (!s.comandos.some((c) => vctx.command(c)?.approval)) {
      err('aprobacion_imposible', t('Ningún comando de {nombre} pide aprobación de otra persona, así que marcarla aquí no pasaría. Quita la marca.', { nombre: q(s.nombre) }), { elemento: s.id, indice: i });
    }
  });

  // 8. Disparadores.
  const seenTrigger = new Set<string>();
  const seenWhat = new Map<string, string>();
  def.disparadores.forEach((row, i) => {
    const cat = catTrigger.get(row.id);
    if (seenTrigger.has(row.id)) err('disparador_duplicado', t('El disparador "{id}" está dos veces: se dispararía doble.', { id: row.id }), { elemento: row.id, indice: i });
    seenTrigger.add(row.id);
    if (!cat && !CUSTOM_ID.test(row.id)) {
      err('disparador_desconocido', t('"{id}" no es un disparador de {nombre}. Uno nuevo empieza con x_ y lleva nombre, etapa y qué crea.', { id: row.id, nombre: t(proc.nombre) }), { elemento: row.id, indice: i });
      return;
    }
    if (cat && ((row.etapa && row.etapa !== cat.etapa) || (row.crea && row.crea !== cat.crea))) {
      err('disparador_fijo', t('Cuándo ocurre y qué crea {nombre} lo marca el sistema; solo se enciende o se apaga.', { nombre: q(cat.nombre) }), { elemento: row.id, indice: i });
    }
    if (!cat && (!row.nombre || !row.etapa || !row.crea)) {
      err('formato', t('El disparador nuevo "{id}" necesita nombre, etapa y qué crea.', { id: row.id }), { elemento: row.id, indice: i });
      return;
    }
    const etapa = cat?.etapa ?? row.etapa!;
    const crea = (cat?.crea ?? row.crea!).trim().toLowerCase();
    const whatKey = `${etapa}|${crea}`;
    if (seenWhat.has(whatKey) && seenWhat.get(whatKey) !== row.id) {
      err('disparador_duplicado', t('{nombre} hace lo mismo en la misma etapa que "{id}": quedaría duplicado.', { nombre: q(cat?.nombre ?? row.nombre!), id: seenWhat.get(whatKey) }), { elemento: row.id, indice: i });
    }
    seenWhat.set(whatKey, row.id);
    const stage = def.etapas.find((s) => s.id === etapa);
    if (row.activo && (!stage || stage.activa === false)) {
      err('disparador_sin_etapa', stage
        ? t('{nombre} está encendido pero su etapa {etapa} está apagada: nunca ocurriría. Apágalo o activa la etapa.', { nombre: q(cat?.nombre ?? row.nombre!), etapa: q(stage.nombre) })
        : t('{nombre} está encendido pero su etapa {etapa} no está en el proceso: nunca ocurriría. Apágalo o activa la etapa.', { nombre: q(cat?.nombre ?? row.nombre!), etapa: q(catStage.get(etapa)?.nombre ?? etapa) }), { elemento: row.id, indice: i });
    }
  });

  // 9. Eventos: que el sistema los emita y que alguien los lea.
  const seenEvent = new Set<string>();
  const noReader: string[] = [];
  def.eventos.forEach((e, i) => {
    if (!KNOWN_EVENTS.includes(e.evento)) err('evento_desconocido', t('El sistema no emite el evento "{evento}". Revisa la lista en docs/referencia/eventos.md.', { evento: e.evento }), { indice: i });
    if (seenEvent.has(`${e.evento}|${e.etapa ?? ''}`)) err('evento_repetido', t('El evento "{evento}" está dos veces en la misma etapa.', { evento: e.evento }), { indice: i });
    seenEvent.add(`${e.evento}|${e.etapa ?? ''}`);
    if (e.etapa && !def.etapas.some((s) => s.id === e.etapa)) err('etapa_desconocida', t('El evento "{evento}" dice salir de la etapa "{etapa}", que no está en el proceso.', { evento: e.evento, etapa: e.etapa }), { indice: i });
    const hooked = vctx.webhookEvents?.has('*') || vctx.webhookEvents?.has(e.evento);
    if (!e.consumidor && !hooked) noReader.push(e.evento);
  });
  if (noReader.length) {
    warn('evento_sin_consumidor', tn(noReader.length, 'Nadie lee el evento {list}: no hay webhook suscrito ni consumidor anotado. Se guardan en la bitácora de eventos, pero ningún sistema se entera. Suscribe un webhook o anota quién lo consume.', 'Nadie lee los eventos {list}: no hay webhook suscrito ni consumidor anotado. Se guardan en la bitácora de eventos, pero ningún sistema se entera. Suscribe un webhook o anota quién lo consume.', { list: [...new Set(noReader)].join(', ') }));
  }

  // 10. Choques con ajustes y reglas propias, y avisos de controles que se apagan.
  const off = (id: string) => {
    const s = def.etapas.find((x) => x.id === id);
    return !s || s.activa === false;
  };
  for (const cat of proc.etapas.filter((s) => s.cableado)) {
    const levels = vctx.encendidoPorAjuste?.[`${proc.id}.${cat.id}`] ?? [];
    const s = def.etapas.find((x) => x.id === cat.id);
    if (off(cat.id)) {
      if (levels.length) {
        err('choque_ajuste', t('{nombre} está apagada, pero el ajuste {ajustes} la pide en: {levels}. Quita ese ajuste primero o deja la etapa activa, para que no digan cosas distintas.', { nombre: q(cat.nombre), ajustes: cat.cableado!.ajustes.map((a) => a.key).join(' o '), levels: levels.join(', ') }), { elemento: cat.id });
      }
      warn('control_apagado', t('Al apagar {nombre}: {alApagar}', { nombre: q(cat.nombre), alApagar: cat.cableado!.alApagar }), { elemento: cat.id });
    } else if (s?.condiciones && levels.length) {
      warn('condicion_limita_ajuste', t('La condición de {nombre} limita al ajuste {ajustes} (puesto en {levels}): fuera de la condición no se hará aunque el ajuste lo pida.', { nombre: q(cat.nombre), ajustes: cat.cableado!.ajustes.map((a) => a.key).join(' o '), levels: levels.join(', ') }), { elemento: cat.id });
    }
  }
  for (const cat of proc.disparadores.filter((t) => t.cableado)) {
    const row = def.disparadores.find((x) => x.id === cat.id);
    if (row?.activo) continue;
    const levels = vctx.encendidoPorAjuste?.[`${proc.id}.${cat.id}`] ?? [];
    if (levels.length) {
      err('choque_ajuste', t('{nombre} está apagado, pero el ajuste {ajustes} lo enciende en: {levels}. Quita ese ajuste primero o deja el disparador encendido.', { nombre: q(cat.nombre), ajustes: cat.cableado!.ajustes.map((a) => a.key).join(' o '), levels: levels.join(', ') }), { elemento: cat.id });
    }
    warn('control_apagado', t('Al apagar {nombre}: {alApagar}', { nombre: q(cat.nombre), alApagar: cat.cableado!.alApagar }), { elemento: cat.id });
  }
  // Reglas propias activas que se enganchan a comandos de una etapa apagada.
  for (const s of def.etapas.filter((x) => x.activa === false)) {
    for (const rule of vctx.rules.filter((r) => r.status === 'active')) {
      const hooked = vctx.processCommands[rule.hook] ?? [];
      if (s.comandos.some((c) => hooked.includes(c))) {
        warn('regla_sin_efecto', t('La regla propia {code} ({name}) se engancha a comandos de {nombre}, que está apagada: si de verdad no se usan, la regla no se aplicará.', { code: rule.code, name: rule.name, nombre: q(s.nombre) }), { elemento: s.id });
      }
    }
  }

  // 11. Alguien guardó otra versión mientras se editaba.
  if (vctx.baseVersion != null && vctx.latestVersion && vctx.baseVersion < vctx.latestVersion) {
    warn('version_nueva', t('Alguien guardó la versión {latestVersion} después de la {baseVersion} en la que empezaste. Revisa que no borres su cambio.', { latestVersion: vctx.latestVersion, baseVersion: vctx.baseVersion }));
  }

  const efectos = effectsOf(proc, def);
  return { ok: !problems.some((p) => p.nivel === 'error'), problemas: problems, definicion: def, mermaid: toProcessMermaid(proc, def), efectos };
}

/** Busca un ciclo en "esta etapa va después de esas". Regresa los ids del ciclo (vacío si no hay). */
function findCycle(nodes: { id: string; antes: string[] }[]): string[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const state = new Map<string, 'visiting' | 'done'>();
  const stack: string[] = [];
  const visit = (id: string): string[] => {
    if (state.get(id) === 'done') return [];
    if (state.get(id) === 'visiting') return stack.slice(stack.indexOf(id));
    state.set(id, 'visiting');
    stack.push(id);
    for (const d of byId.get(id)?.antes ?? []) {
      if (!byId.has(d)) continue;
      const c = visit(d);
      if (c.length) return c;
    }
    stack.pop();
    state.set(id, 'done');
    return [];
  };
  for (const n of nodes) {
    const c = visit(n.id);
    if (c.length) return c;
  }
  return [];
}

/** Qué tiene efecto real y qué solo documenta (lo muestra la pantalla junto a cada elemento). */
export function effectsOf(proc: ProcessCatalog, def: ProcessDefinition): ProcessEffect[] {
  const out: ProcessEffect[] = [];
  for (const s of def.etapas) {
    const cat = proc.etapas.find((x) => x.id === s.id);
    if (cat?.cableado) {
      out.push({ elemento: s.id, nombre: t(s.nombre), tipo: 'etapa', real: true, texto: s.activa === false ? t('Efecto real: {effect}', { effect: t(cat.cableado.alApagar) })
        : s.condiciones ? t('Efecto real: activa, el ajuste {setting} decide los detalles (solo donde se cumple la condición).', { setting: cat.cableado.ajustes[0]!.key })
          : t('Efecto real: activa, el ajuste {setting} decide los detalles.', { setting: cat.cableado.ajustes[0]!.key }) });
    } else {
      out.push({ elemento: s.id, nombre: t(s.nombre), tipo: 'etapa', real: false, texto: cat?.obligatoria ? t('Siempre ocurre: es parte del sistema.') : t('Solo documenta: apagarla, cambiar su rol o su condición no cambia lo que hace el sistema.') });
    }
  }
  for (const row of def.disparadores) {
    const cat = proc.disparadores.find((x) => x.id === row.id);
    out.push(cat?.cableado
      ? { elemento: row.id, nombre: t(cat.nombre), tipo: 'disparador', real: true, texto: row.activo ? t('Efecto real: encendido, el ajuste {setting} decide los detalles.', { setting: cat.cableado.ajustes[0]!.key }) : t('Efecto real: {effect}', { effect: t(cat.cableado.alApagar) }) }
      : { elemento: row.id, nombre: t(cat?.nombre ?? row.nombre ?? row.id), tipo: 'disparador', real: false, texto: t('Solo documenta. {nota}', { nota: cat?.nota ? t(cat.nota) : t('Un disparador nuevo no se ejecuta solo: describe lo que se hace.') }) });
  }
  return out;
}

// ---------------------------------------------------------------------
// Diagrama (Mermaid) y documentación
// ---------------------------------------------------------------------

/** Texto seguro dentro de una etiqueta de Mermaid (sin comillas, barras ni signos que la rompan). */
function label(s: string): string {
  return s.replace(/["`|<>{}[\]#;]/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Diagrama del proceso: etapas en orden (punteadas las opcionales, grises las
 * apagadas), disparadores como hexágonos y eventos como paralelogramos.
 */
export function toProcessMermaid(proc: ProcessCatalog, def: ProcessDefinition): string {
  const lines = ['flowchart TD', `  inicio(["${label(t('Inicio: {nombre}', { nombre: t(proc.nombre) }))}"])`];
  const idOf = new Map(def.etapas.map((s, i) => [s.id, `e${i}`]));
  def.etapas.forEach((s, i) => {
    const cat = proc.etapas.find((x) => x.id === s.id);
    const mandatory = cat ? cat.obligatoria : !!s.obligatoria;
    const tags = [mandatory ? t('obligatoria') : t('opcional'), s.activa === false ? t('apagada') : '', s.rol ? t('rol {rol}', { rol: s.rol }) : '', s.condiciones ? t('con condición') : '', s.aprobacion ? t('con aprobación') : '']
      .filter(Boolean).join(', ');
    lines.push(`  e${i}["${i + 1}. ${label(t(s.nombre))}<br/>${label(s.comandos.join(', '))}<br/>${label(tags)}"]`);
  });
  lines.push(`  fin(["${label(t('Fin'))}"])`);
  // Cadena: inicio → etapas en orden → fin. A una etapa apagada se llega con línea punteada.
  let prev = 'inicio';
  def.etapas.forEach((s, i) => {
    lines.push(s.activa === false ? `  ${prev} -.->|${label(t('apagada'))}| e${i}` : `  ${prev} --> e${i}`);
    prev = `e${i}`;
  });
  lines.push(`  ${prev} --> fin`);
  def.disparadores.forEach((trigger, i) => {
    const cat = proc.disparadores.find((x) => x.id === trigger.id);
    const from = idOf.get(cat?.etapa ?? trigger.etapa ?? '');
    if (!from) return;
    lines.push(`  d${i}{{"${label(t(cat?.nombre ?? trigger.nombre ?? trigger.id))}${trigger.activo ? '' : ` (${label(t('apagado'))})`}<br/>${label(t(cat?.crea ?? trigger.crea ?? ''))}"}}`);
    lines.push(trigger.activo ? `  ${from} -.->|${label(t('dispara'))}| d${i}` : `  ${from} -.- d${i}`);
  });
  def.eventos.forEach((e, i) => {
    const from = idOf.get(e.etapa ?? '');
    if (!from) return;
    lines.push(`  v${i}[/"${label(e.evento)}"/]`);
    lines.push(`  ${from} -.->|${label(t('evento'))}| v${i}`);
  });
  const optional = def.etapas.map((s, i) => ({ s, i })).filter(({ s }) => {
    const cat = proc.etapas.find((x) => x.id === s.id);
    return !(cat ? cat.obligatoria : s.obligatoria) && s.activa !== false;
  });
  const offIdx = def.etapas.map((s, i) => ({ s, i })).filter(({ s }) => s.activa === false);
  lines.push('  classDef opcional stroke-dasharray: 5 5');
  lines.push('  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4');
  if (optional.length) lines.push(`  class ${optional.map(({ i }) => `e${i}`).join(',')} opcional`);
  if (offIdx.length) lines.push(`  class ${offIdx.map(({ i }) => `e${i}`).join(',')} apagada`);
  return lines.join('\n');
}

/** Documentación de un proceso en Markdown (tabla de etapas, disparadores, eventos y diagrama). */
export function processDoc(proc: ProcessCatalog, def: ProcessDefinition, heading = '##', origen = t('de fábrica')): string {
  const fx = effectsOf(proc, def);
  const cell = (s: string) => s.replace(/\|/g, '/').replace(/\n/g, ' ');
  const cond = (c?: ProcessConditions) => {
    if (!c) return '';
    return (Object.keys(c) as ConditionKind[]).filter((k) => c[k]).map((k) => `${t(CONDITION_LABEL[k])}: ${c[k]!.join(', ')}`).join('; ');
  };
  const lines = [
    `${heading} ${t(proc.nombre)} (\`${proc.id}\`)`,
    '',
    t('{descripcion} Versión {origen}.', { descripcion: t(proc.descripcion), origen }),
    '',
    t('| # | Etapa | Comandos | Tipo | Estado | Rol | Condición | Efecto |'),
    '|---|---|---|---|---|---|---|---|',
    ...def.etapas.map((s, i) => {
      const cat = proc.etapas.find((x) => x.id === s.id);
      const mandatory = cat ? cat.obligatoria : !!s.obligatoria;
      const e = fx.find((x) => x.tipo === 'etapa' && x.elemento === s.id)!;
      return `| ${i + 1} | ${cell(t(s.nombre))}${cat ? '' : ` (${t('nueva')})`} | ${s.comandos.map((c) => `\`${c}\``).join(', ')} | ${mandatory ? t('obligatoria') : t('opcional')} | ${s.activa === false ? t('apagada') : t('activa')}${s.aprobacion ? `, ${t('con aprobación')}` : ''} | ${s.rol ?? ''} | ${cell(cond(s.condiciones))} | ${cell(e.texto)} |`;
    }),
    '',
  ];
  if (def.disparadores.length) {
    lines.push(t('| Disparador | Etapa | Qué crea | Estado | Efecto |'), '|---|---|---|---|---|');
    for (const trigger of def.disparadores) {
      const cat = proc.disparadores.find((x) => x.id === trigger.id);
      const e = fx.find((x) => x.tipo === 'disparador' && x.elemento === trigger.id)!;
      const etapa = t(def.etapas.find((s) => s.id === (cat?.etapa ?? trigger.etapa))?.nombre ?? cat?.etapa ?? trigger.etapa ?? '');
      lines.push(`| ${cell(t(cat?.nombre ?? trigger.nombre ?? trigger.id))} | ${cell(etapa)} | ${cell(t(cat?.crea ?? trigger.crea ?? ''))} | ${trigger.activo ? t('encendido') : t('apagado')} | ${cell(e.texto)} |`);
    }
    lines.push('');
  }
  if (def.eventos.length) {
    lines.push(t('| Evento | Etapa | Quién lo lee |'), '|---|---|---|');
    for (const e of def.eventos) {
      lines.push(`| \`${e.evento}\` | ${cell(t(def.etapas.find((s) => s.id === e.etapa)?.nombre ?? ''))} | ${cell(e.consumidor ?? t('webhooks suscritos (si hay)'))} |`);
    }
    lines.push('');
  }
  lines.push('```mermaid', toProcessMermaid(proc, def), '```', '');
  return lines.join('\n');
}
