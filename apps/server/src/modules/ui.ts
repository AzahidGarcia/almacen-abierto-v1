// Pantallas declarativas y tema visual.
//
// Las pantallas RF (pistola o celular) se describen como datos: qué comando
// llaman y qué pide cada paso. Una empresa puede crear VARIANTES (cambiar el
// orden, los textos, poner valores por defecto, ocultar pasos opcionales,
// obligar a escanear) sin escribir código. La regla que evita romper flujos:
// una variante no puede quitar un dato obligatorio ni inventar campos que el
// comando no conoce. Si una variante no pasa la validación, no se guarda.
import { z } from 'zod';
import { contrast, readableOn } from '../core/color.js';
import { validarPaqueteTema, type PaqueteTema } from '../core/theme-package.js';
import { REQUIRE_TEMPERATURE, defineSetting, resolveSetting } from '../core/config.js';
import type { Registry } from '../core/registry.js';
import { itemByCode, warehouseByCode } from './lookup.js';
import { SPEED_DEFAULT, type EngineStep, type SpeedSetting } from './rf-engine.js';
import { TEMPERATURE_RANGE } from './inbound-core.js';
import { registerViewPrefs } from './view-prefs.js';
import { m, t } from '../idiomas/index.js';

export type StepInput = 'scan' | 'number' | 'text' | 'date' | 'choice';
type TaskField = 'from_location' | 'to_location' | 'sku' | 'qty' | 'lot_code' | 'description' | 'container_code';

/**
 * Un paso de pantalla RF. Además de lo que pide, dice cuándo se puede saltar
 * (showIf, extra) y de dónde sale su valor sugerido (prefill, fill, default).
 * Las reglas para saltar viven en rf-engine.ts, igual en servidor y pistola.
 */
export interface RfStep extends EngineStep {
  field: string;              // campo de la entrada del comando
  label: string;
  input: StepInput;
  optional?: boolean;
  options?: string[];
  /** Texto a mostrar por cada opción (por ejemplo loaded → Cargado). */
  optionLabels?: Record<string, string>;
  expect?: TaskField;         // valor que se espera escanear (se muestra como guía)
  prefill?: TaskField;        // valor que se propone tomado de la tarea
  default?: string | number;
  hidden?: boolean;
  confirmTwice?: boolean;     // pide capturar dos veces (por ejemplo cantidades grandes)
}

export interface RfFlow {
  id: string;
  title: string;
  icon: string;
  command: string;
  permission: string;
  taskKind?: 'putaway' | 'pick' | 'count' | 'replenish' | 'yard_move';
  /**
   * De dónde salen las tareas cuando no son de la cola general (wms.task):
   * la consulta que las lista y los comandos para tomarlas y soltarlas.
   * Por ejemplo, los movimientos del patiero.
   */
  taskSource?: { query: string; claim: string; release: string };
  /** Paso previo que abre algo (por ejemplo un recibo) y pasa su id al comando. */
  setup?: { command: string; steps: RfStep[]; resultField: string; inputField: string; done?: string };
  steps: RfStep[];
  /** Para conteos: los pasos se repiten como líneas de un arreglo. */
  linesField?: string;
  /** Al terminar, vuelve al primer paso sin salir (recibir varias cosas seguidas). */
  repeat?: boolean;
  requireScan?: boolean;
  /**
   * Lo que dice la pistola al terminar, en vez de solo "Hecho.". Usa {campo}
   * de lo capturado, {task.campo} de la tarea y {result.campo} de lo que
   * regresó el servidor; [ ... ] es opcional. Ver renderDone en rf-engine.ts.
   */
  done?: string;
}

/** Paso previo de los flujos de recepción: abre la recepción en el andén. */
const RECEIPT_SETUP: NonNullable<RfFlow['setup']> = {
  command: 'receipt.open', resultField: 'receiptId', inputField: 'receiptId',
  done: m('Recibo abierto en {dockLocationCode}[ con el ASN {asnNumber}][ con la OC {poNumber}].'),
  steps: [
    { field: 'dockLocationCode', label: m('Escanea el andén'), input: 'scan' },
    { field: 'asnNumber', label: m('Aviso de llegada (ASN), si hay'), input: 'scan', optional: true },
    { field: 'poNumber', label: m('Orden de compra, si no hay ASN'), input: 'scan', optional: true, showIf: '!asnNumber' },
  ],
};

/** Flujos del núcleo. Las variantes se aplican encima de estos. */
export const BASE_FLOWS: RfFlow[] = [
  {
    id: 'receive', title: m('Recibir'), icon: '📥', command: 'receipt.receive_line', permission: 'receipt.receive_line', repeat: true,
    setup: RECEIPT_SETUP,
    done: m('Recibidas {qty} de {sku}[ lote {lotCode}][ en la tarima {lpnCode}][ ({damagedQty} dañadas)].'),
    // Lote, caducidad, serie, temperatura y peso solo aparecen si el artículo los maneja;
    // la cantidad se propone con lo que falta del ASN. Daño, unidad y tarima van en "Más datos".
    steps: [
      { field: 'sku', label: m('Escanea el artículo'), input: 'scan' },
      { field: 'qty', label: m('Cantidad'), input: 'number', default: 1, fill: 'item.expectedQty' },
      { field: 'uom', label: m('Unidad (PZA, CAJA…) si no es pieza'), input: 'text', optional: true, extra: true },
      { field: 'lotCode', label: m('Lote'), input: 'scan', optional: true, showIf: 'item.lot', fill: 'item.lotCode' },
      { field: 'expiryDate', label: m('Caducidad'), input: 'date', optional: true, showIf: 'item.expiry', fill: 'item.expiryDate' },
      { field: 'serial', label: m('Serie'), input: 'scan', optional: true, showIf: 'item.serial' },
      { field: 'lpnCode', label: m('Etiqueta de tarima (LPN)'), input: 'scan', optional: true, extra: true },
      { field: 'temperatureC', label: m('Temperatura °C'), input: 'number', optional: true, showIf: 'item.temperature' },
      { field: 'actualWeightKg', label: m('Peso real (kg), si es de peso variable'), input: 'number', optional: true, showIf: 'item.catchWeight' },
      { field: 'damagedQty', label: m('Cuántas vienen dañadas'), input: 'number', optional: true, extra: true },
      { field: 'damageReason', label: m('Motivo del daño'), input: 'choice', options: ['golpe', 'mojado', 'abierto', 'aplastado', 'otro'], optional: true, showIf: 'damagedQty>0' },
    ],
  },
  // ---- Entradas: excepciones de andén, tarima completa y calidad ----
  {
    id: 'receive_pallet', title: m('Recibir tarima'), icon: '🧱', command: 'receipt.receive_lpn', permission: 'receipt.receive_line', repeat: true,
    setup: RECEIPT_SETUP,
    steps: [
      { field: 'lpnCode', label: m('Escanea la etiqueta de la tarima (LPN)'), input: 'scan' },
      { field: 'temperatureC', label: m('Temperatura °C'), input: 'number', optional: true },
    ],
    done: m('Tarima {lpnCode} recibida.'),
  },
  {
    id: 'refuse', title: m('Rechazar en andén'), icon: '⛔', command: 'receipt.refuse', permission: 'receipt.receive_line', repeat: true,
    setup: RECEIPT_SETUP,
    steps: [
      { field: 'sku', label: m('Escanea el artículo'), input: 'scan' },
      { field: 'qty', label: m('Cantidad rechazada'), input: 'number' },
      { field: 'reason', label: m('Motivo'), input: 'choice', options: ['damaged', 'expired', 'short_shelf_life', 'temperature', 'not_ordered', 'wrong_item', 'other'],
        optionLabels: { damaged: m('Dañado'), expired: m('Caducado'), short_shelf_life: m('Vida corta'), temperature: m('Temperatura'), not_ordered: m('No pedido'), wrong_item: m('Artículo equivocado'), other: m('Otro') } },
      { field: 'note', label: m('Nota'), input: 'text', optional: true, extra: true },
    ],
    done: m('Rechazadas {qty} de {sku} ({reason}).'),
  },
  {
    id: 'receive_unknown', title: m('Artículo desconocido'), icon: '❓', command: 'receipt.receive_unknown', permission: 'receipt.receive_line', repeat: true,
    setup: RECEIPT_SETUP,
    steps: [
      { field: 'scannedCode', label: m('Escanea o escribe lo que dice la etiqueta'), input: 'scan' },
      { field: 'qty', label: m('Cantidad'), input: 'number' },
      { field: 'description', label: m('Describe la mercancía (color, marca, empaque)'), input: 'text' },
    ],
    done: m('Registradas {qty} de "{scannedCode}" como artículo desconocido.'),
  },
  {
    id: 'putaway_pallet', title: m('Acomodar tarima'), icon: '🏗️', command: 'putaway.confirm_lpn', permission: 'putaway.confirm', repeat: true,
    steps: [
      { field: 'lpnCode', label: m('Escanea la tarima (LPN)'), input: 'scan' },
      { field: 'toLocationCode', label: m('Escanea la ubicación destino'), input: 'scan' },
      { field: 'overrideReason', label: m('Motivo si no es la sugerida'), input: 'text', optional: true },
    ],
    done: m('Tarima {lpnCode} acomodada en {toLocationCode}.'),
  },
  {
    id: 'inspect', title: m('Inspeccionar'), icon: '🔬', command: 'receipt.inspection_decide', permission: 'receipt.inspection_decide', repeat: true,
    steps: [
      { field: 'inspectionNumber', label: m('Escanea la inspección (INS-…)'), input: 'scan' },
      { field: 'result', label: m('Dictamen'), input: 'choice', options: ['approved', 'rejected', 'partial'],
        optionLabels: { approved: m('Aprobada'), rejected: m('Rechazada'), partial: m('Parcial') } },
      { field: 'acceptedQty', label: m('Cantidad aprobada (si es parcial)'), input: 'number', optional: true, showIf: 'result=partial' },
      { field: 'rejectedQty', label: m('Cantidad rechazada (si es parcial)'), input: 'number', optional: true, showIf: 'result=partial' },
      { field: 'disposition', label: m('Lo rechazado va a'), input: 'choice', options: ['damaged', 'return_to_vendor'], optional: true,
        optionLabels: { damaged: m('Dañado'), return_to_vendor: m('Devolver a proveedor') }, showIf: 'result=rejected|partial' },
      { field: 'note', label: m('Motivo / nota'), input: 'text', optional: true, extra: true },
    ],
    done: m('Inspección {inspectionNumber}: {result}.'),
  },
  {
    id: 'putaway', title: m('Acomodar'), icon: '📦', command: 'putaway.confirm', permission: 'putaway.confirm', taskKind: 'putaway',
    steps: [
      { field: 'toLocationCode', label: m('Escanea la ubicación destino'), input: 'scan', expect: 'to_location' },
      { field: 'qty', label: m('Cantidad'), input: 'number', prefill: 'qty', optional: true },
      { field: 'overrideReason', label: m('Motivo si no es la sugerida'), input: 'text', optional: true, showIf: 'changed:toLocationCode' },
    ],
    done: m('Acomodadas {qty|task.qty} de {task.sku} en {toLocationCode}.'),
  },
  {
    id: 'pick', title: m('Surtir'), icon: '🛒', command: 'pick.confirm', permission: 'pick.confirm', taskKind: 'pick',
    steps: [
      { field: 'locationCode', label: m('Escanea la ubicación'), input: 'scan', expect: 'from_location' },
      { field: 'sku', label: m('Escanea el artículo'), input: 'scan', expect: 'sku' },
      { field: 'lotCode', label: m('Lote'), input: 'scan', expect: 'lot_code', optional: true, showIf: 'task.lot_code' },
      { field: 'qty', label: m('Cantidad'), input: 'number', prefill: 'qty' },
      { field: 'actualWeightKg', label: m('Peso real (kg), si es de peso variable'), input: 'number', optional: true, showIf: 'task.catch_weight' },
    ],
    done: m('Surtidas {qty} de {sku} de {locationCode}.'),
  },
  // Surtido con carrito (cluster) o relevo por zona: la pieza va al contenedor del pedido.
  {
    id: 'pick_cluster', title: m('Surtir a carrito'), icon: '🛒', command: 'pick.confirm', permission: 'pick.confirm', taskKind: 'pick',
    steps: [
      { field: 'locationCode', label: m('Escanea la ubicación'), input: 'scan', expect: 'from_location' },
      { field: 'sku', label: m('Escanea el artículo'), input: 'scan', expect: 'sku' },
      { field: 'lotCode', label: m('Lote'), input: 'scan', expect: 'lot_code', optional: true, showIf: 'task.lot_code' },
      { field: 'qty', label: m('Cantidad'), input: 'number', prefill: 'qty' },
      { field: 'containerCode', label: m('Escanea el contenedor del pedido'), input: 'scan', expect: 'container_code' },
    ],
    done: m('Surtidas {qty} de {sku} de {locationCode} al contenedor {containerCode}.'),
  },
  // Excepciones de surtido. Todas trabajan sobre la tarea que el surtidor tiene en la mano.
  {
    id: 'pick_over', title: m('Surtí de más'), icon: '➕', command: 'pick.confirm', permission: 'pick.confirm', taskKind: 'pick',
    steps: [
      { field: 'locationCode', label: m('Escanea la ubicación'), input: 'scan', expect: 'from_location' },
      { field: 'sku', label: m('Escanea el artículo'), input: 'scan', expect: 'sku' },
      { field: 'lotCode', label: m('Lote'), input: 'scan', expect: 'lot_code', optional: true, showIf: 'task.lot_code' },
      { field: 'qty', label: m('Cantidad que tomaste'), input: 'number', confirmTwice: true },
      // Confirmación deliberada: no se contesta sola aunque tenga una sola opción.
      { field: 'confirmOverPick', label: m('¿Confirmas que tomaste de más?'), input: 'choice', options: ['si'], optionLabels: { si: m('Sí') }, confirm: true },
    ],
    done: m('Surtidas {qty} de {sku} de {locationCode} (de más, confirmado).'),
  },
  {
    id: 'pick_empty', title: m('Ubicación vacía'), icon: '🕳️', command: 'pick.location_empty', permission: 'pick.location_empty', taskKind: 'pick',
    steps: [
      { field: 'locationCode', label: m('Escanea la ubicación vacía'), input: 'scan', expect: 'from_location' },
      { field: 'reason', label: m('Comentario'), input: 'text', optional: true, extra: true },
    ],
    done: m('Ubicación {locationCode} reportada vacía.'),
  },
  {
    id: 'pick_damaged', title: m('Artículo dañado'), icon: '💥', command: 'pick.damaged', permission: 'pick.damaged', taskKind: 'pick',
    steps: [
      { field: 'locationCode', label: m('Escanea la ubicación'), input: 'scan', expect: 'from_location' },
      { field: 'sku', label: m('Escanea el artículo dañado'), input: 'scan', expect: 'sku' },
      { field: 'damagedQty', label: m('Piezas dañadas'), input: 'number' },
      { field: 'reason', label: m('Qué daño tiene'), input: 'text' },
    ],
    done: m('Reportadas {damagedQty} de {sku} dañadas en {locationCode}.'),
  },
  {
    id: 'pick_alternate', title: m('Surtir de otra ubicación'), icon: '↪️', command: 'pick.from_alternate', permission: 'pick.from_alternate', taskKind: 'pick',
    steps: [
      { field: 'locationCode', label: m('Escanea la ubicación de donde tomas'), input: 'scan' },
      { field: 'sku', label: m('Escanea el artículo'), input: 'scan', expect: 'sku' },
      { field: 'qty', label: m('Cantidad'), input: 'number', prefill: 'qty' },
      { field: 'reason', label: m('Motivo'), input: 'text' },
    ],
    done: m('Surtidas {qty} de {sku} desde {locationCode} (ubicación alterna).'),
  },
  {
    id: 'pick_substitute', title: m('Sustituir artículo'), icon: '🔄', command: 'pick.substitute', permission: 'pick.substitute', taskKind: 'pick',
    steps: [
      { field: 'locationCode', label: m('Escanea la ubicación del sustituto'), input: 'scan' },
      { field: 'sku', label: m('Escanea el sustituto'), input: 'scan' },
      { field: 'lotCode', label: m('Lote'), input: 'scan', optional: true, showIf: 'item.lot' },
      { field: 'qty', label: m('Cantidad del sustituto'), input: 'number' },
      { field: 'reason', label: m('Motivo'), input: 'text' },
    ],
    done: m('Sustituido: {qty} de {sku} desde {locationCode}.'),
  },
  {
    id: 'pick_undo', title: m('Deshacer surtido'), icon: '↩️', command: 'pick.undo', permission: 'pick.undo', taskKind: 'pick',
    steps: [
      { field: 'qty', label: m('Cantidad que regresas a la ubicación'), input: 'number', confirmTwice: true },
      { field: 'reason', label: m('Qué pasó'), input: 'text' },
    ],
    done: m('Regresadas {qty} de {task.sku} a {task.from_location}.'),
  },
  {
    id: 'replenish', title: m('Reabastecer'), icon: '🔁', command: 'replenish.confirm', permission: 'replenish.confirm', taskKind: 'replenish',
    steps: [{ field: 'toLocationCode', label: m('Escanea la ubicación de surtido'), input: 'scan', expect: 'to_location' }],
    done: m('Reabastecido {task.sku} en {toLocationCode}[: {result.qty|task.qty} pzas].'),
  },
  {
    id: 'count', title: m('Contar'), icon: '🔢', command: 'count.submit', permission: 'count.submit', taskKind: 'count', linesField: 'lines',
    steps: [
      { field: 'sku', label: m('Escanea el artículo'), input: 'scan' },
      { field: 'lotCode', label: m('Lote'), input: 'scan', optional: true, showIf: 'item.lot' },
      { field: 'qty', label: m('Cantidad contada'), input: 'number' },
    ],
    done: m('Conteo de {task.from_location|task.to_location} enviado: {lineCount} líneas.'),
  },
  {
    // Recibir en destino un traspaso entre almacenes: escanea el traspaso y luego cada artículo.
    id: 'transfer_receive', title: m('Recibir traspaso'), icon: '🚚', command: 'inventory.transfer_receive',
    permission: 'inventory.transfer_receive', repeat: true,
    setup: {
      command: 'inventory.transfer_receipt_start', resultField: 'transferId', inputField: 'transferId',
      steps: [{ field: 'transferNumber', label: m('Escanea el número del traspaso'), input: 'scan' }],
      done: m('Traspaso {transferNumber} listo para recibir.'),
    },
    done: m('Recibidas {qty} de {sku}[ lote {lotCode}] del traspaso en {toLocationCode}.'),
    steps: [
      { field: 'sku', label: m('Escanea el artículo'), input: 'scan' },
      { field: 'lotCode', label: m('Lote'), input: 'scan', optional: true, showIf: 'item.lot' },
      { field: 'qty', label: m('Cantidad'), input: 'number', default: 1 },
      { field: 'toLocationCode', label: m('Escanea dónde lo dejas'), input: 'scan' },
      { field: 'condition', label: m('Estado: bueno o dañado'), input: 'text', optional: true, default: 'bueno', extra: true },
    ],
  },
  {
    // Carga de camión: se escanea la carga y el andén, y luego cada contenedor que sube.
    id: 'load', title: m('Cargar camión'), icon: '🚚', command: 'load.scan', permission: 'load.scan', repeat: true,
    setup: {
      command: 'load.start', resultField: 'loadId', inputField: 'loadId',
      steps: [
        { field: 'loadNumber', label: m('Escanea la carga'), input: 'scan' },
        { field: 'dockLocationCode', label: m('Escanea el andén'), input: 'scan' },
      ],
      done: m('Carga {loadNumber} en el andén {dockLocationCode}.'),
    },
    steps: [{ field: 'containerCode', label: m('Escanea la caja o tarima que subes'), input: 'scan' }],
    done: m('Subido {containerCode} a la carga.'),
  },
  // ---- Contenedores: armar, anidar, mover, cerrar y desarmar tarimas (modules/containers.ts) ----
  {
    id: 'lpn_build', title: m('Armar tarima'), icon: '🧱', command: 'lpn.build', permission: 'lpn.build', repeat: true,
    steps: [
      { field: 'locationCode', label: m('Escanea la ubicación donde armas'), input: 'scan' },
      { field: 'lpnCode', label: m('Escanea la etiqueta de la tarima (vacío = nueva)'), input: 'scan', optional: true },
      { field: 'typeCode', label: m('Tipo de tarima (GMA-48X40, EUR-1200X800…)'), input: 'text', optional: true, extra: true },
      { field: 'sku', label: m('Escanea el artículo o su caja'), input: 'scan' },
      { field: 'lotCode', label: m('Lote'), input: 'scan', optional: true, showIf: 'item.lot' },
      { field: 'qty', label: m('Cantidad (en la unidad escaneada)'), input: 'number', confirmTwice: true },
    ],
    done: m('Agregadas {qty} de {sku} a la tarima {lpnCode|result.lpnCode|result.code}.'),
  },
  {
    id: 'lpn_nest', title: m('Caja a tarima'), icon: '📦', command: 'lpn.nest', permission: 'lpn.nest', repeat: true,
    steps: [
      { field: 'parentLpnCode', label: m('Escanea la tarima'), input: 'scan' },
      { field: 'lpnCode', label: m('Escanea la caja que subes'), input: 'scan' },
    ],
    done: m('Caja {lpnCode} subida a la tarima {parentLpnCode}.'),
  },
  {
    id: 'lpn_move', title: m('Mover tarima completa'), icon: '🚜', command: 'lpn.move', permission: 'lpn.move', repeat: true,
    steps: [
      { field: 'lpnCode', label: m('Escanea la tarima (LPN)'), input: 'scan' },
      { field: 'toLocationCode', label: m('Escanea la ubicación destino'), input: 'scan' },
    ],
    done: m('Tarima {lpnCode} movida a {toLocationCode}.'),
  },
  {
    id: 'lpn_close', title: m('Cerrar tarima'), icon: '🔒', command: 'lpn.close', permission: 'lpn.close', repeat: true,
    steps: [
      { field: 'lpnCode', label: m('Escanea la tarima'), input: 'scan' },
      { field: 'heightCm', label: m('Altura medida (cm), si la mediste'), input: 'number', optional: true, extra: true },
      { field: 'weightKg', label: m('Peso de báscula (kg), si la pesaste'), input: 'number', optional: true, extra: true },
    ],
    done: m('Tarima {lpnCode} cerrada.'),
  },
  {
    id: 'lpn_dismantle', title: m('Desarmar tarima'), icon: '🪓', command: 'lpn.dismantle', permission: 'lpn.dismantle', repeat: true,
    steps: [
      { field: 'lpnCode', label: m('Escanea la tarima que desarmas'), input: 'scan' },
      { field: 'reason', label: m('Motivo'), input: 'text' },
    ],
    done: m('Tarima {lpnCode} desarmada.'),
  },
  {
    id: 'move', title: m('Mover'), icon: '↔️', command: 'inventory.move', permission: 'inventory.move', repeat: true,
    steps: [
      { field: 'fromLocationCode', label: m('Escanea la ubicación origen'), input: 'scan' },
      { field: 'sku', label: m('Escanea el artículo'), input: 'scan' },
      { field: 'lotCode', label: m('Lote'), input: 'scan', optional: true, showIf: 'item.lot' },
      { field: 'qty', label: m('Cantidad'), input: 'number' },
      { field: 'toLocationCode', label: m('Escanea la ubicación destino'), input: 'scan' },
    ],
    done: m('Movidas {result.qty|qty} pzas de {sku}[ lote {lotCode}] de {fromLocationCode} a {toLocationCode}.'),
  },
  {
    // Caseta: entrada de remolques, contenedores y tractores (patio.ts).
    id: 'yard_check_in', title: m('Caseta'), icon: '🚛', command: 'yard.check_in', permission: 'yard.check_in', repeat: true,
    steps: [
      { field: 'number', label: m('Escanea o escribe el número del remolque'), input: 'scan' },
      { field: 'carrierCode', label: m('Transportista'), input: 'scan', optional: true },
      { field: 'loadState', label: m('¿Viene cargado o vacío?'), input: 'choice', options: ['loaded', 'empty'], optionLabels: { loaded: m('Cargado'), empty: m('Vacío') } },
      { field: 'sealNumber', label: m('Escanea el sello'), input: 'scan', optional: true },
      { field: 'appointmentReference', label: m('Referencia de la cita (ASN o embarque), si hay'), input: 'scan', optional: true },
      { field: 'plate', label: m('Placas'), input: 'text', optional: true },
      { field: 'driverName', label: m('Nombre del operador'), input: 'text', optional: true },
      { field: 'kind', label: m('Tipo de equipo'), input: 'choice', options: ['trailer', 'container', 'tractor', 'truck'], default: 'trailer',
        optionLabels: { trailer: m('Remolque'), container: m('Contenedor'), tractor: m('Tractor'), truck: m('Camión') } },
    ],
    done: m('Entrada registrada: {number} ({loadState}).'),
  },
  {
    // Patiero: mueve el equipo que indica la tarea y confirma escaneando.
    id: 'yard_move', title: m('Mover remolque'), icon: '🚚', command: 'yard.move_confirm', permission: 'yard.move_confirm', taskKind: 'yard_move',
    taskSource: { query: 'view.yard_my_moves', claim: 'yard.move_claim', release: 'yard.move_release' },
    steps: [
      { field: 'number', label: m('Escanea el remolque'), input: 'scan', expect: 'sku' },
      { field: 'fromCode', label: m('Escanea dónde está (cajón o puerta)'), input: 'scan', expect: 'from_location' },
      { field: 'toCode', label: m('Escanea dónde lo dejaste'), input: 'scan', expect: 'to_location' },
      { field: 'overrideReason', label: m('Motivo si no es el destino de la tarea'), input: 'text', optional: true, showIf: 'changed:toCode' },
    ],
    done: m('Remolque {number} movido a {toCode}.'),
  },
  // ---- Devoluciones y kits (modules/returns.ts y modules/vas.ts) ----
  {
    id: 'return_receive', title: m('Recibir devolución'), icon: '↩️', command: 'rma.receive_line', permission: 'rma.receive_line', repeat: true,
    setup: {
      command: 'rma.receive_open', resultField: 'returnReceiptId', inputField: 'returnReceiptId',
      steps: [
        { field: 'locationCode', label: m('Escanea la mesa de devoluciones'), input: 'scan' },
        { field: 'rmaNumber', label: m('Escanea la RMA'), input: 'scan', optional: true },
      ],
      done: m('Recepción de devolución abierta en {locationCode}[ (RMA {rmaNumber})].'),
    },
    done: m('Recibidas {qty} de {sku} en la devolución ({condition}).'),
    steps: [
      { field: 'sku', label: m('Escanea el artículo'), input: 'scan' },
      { field: 'qty', label: m('Cantidad'), input: 'number', default: 1 },
      { field: 'lotCode', label: m('Lote'), input: 'scan', optional: true, showIf: 'item.lot' },
      { field: 'expiryDate', label: m('Caducidad'), input: 'date', optional: true, showIf: 'item.expiry' },
      { field: 'serial', label: m('Serie'), input: 'scan', optional: true, showIf: 'item.serial' },
      { field: 'condition', label: m('¿Cómo llegó?'), input: 'choice', options: ['good', 'opened', 'damaged'], default: 'good' },
      { field: 'note', label: m('Nota'), input: 'text', optional: true, extra: true },
    ],
  },
  {
    id: 'return_inspect', title: m('Inspeccionar devolución'), icon: '🔍', command: 'rma.inspect', permission: 'rma.inspect', repeat: true,
    steps: [
      { field: 'rmaNumber', label: m('Escanea la RMA'), input: 'scan' },
      { field: 'sku', label: m('Escanea el artículo'), input: 'scan' },
      { field: 'lotCode', label: m('Lote'), input: 'scan', optional: true, showIf: 'item.lot' },
      { field: 'serial', label: m('Serie'), input: 'scan', optional: true, showIf: 'item.serial' },
      { field: 'qty', label: m('Cantidad'), input: 'number', default: 1 },
      // Destruir pide evidencia y aprobación: se hace desde la pantalla Devoluciones.
      { field: 'disposition', label: m('Destino'), input: 'choice', options: ['restock', 'recondition', 'rtv', 'quarantine'] },
      { field: 'toLocationCode', label: m('Ubicación destino (si regresa a disponible)'), input: 'scan', optional: true, showIf: 'disposition=restock' },
      { field: 'reason', label: m('Motivo'), input: 'text', optional: true, extra: true },
    ],
    done: m('Devolución {rmaNumber}: {qty} de {sku} a {disposition}.'),
  },
  {
    id: 'kit_stage', title: m('Llevar componentes'), icon: '🧩', command: 'kit.stage', permission: 'kit.stage', repeat: true,
    steps: [
      { field: 'woNumber', label: m('Escanea la orden de armado'), input: 'scan' },
      { field: 'fromLocationCode', label: m('Escanea la ubicación origen'), input: 'scan' },
      { field: 'sku', label: m('Escanea el componente'), input: 'scan' },
      { field: 'lotCode', label: m('Lote'), input: 'scan', optional: true, showIf: 'item.lot' },
      { field: 'qty', label: m('Cantidad'), input: 'number' },
    ],
    done: m('Llevadas {qty} de {sku} a la orden {woNumber}.'),
  },
  {
    id: 'kit_build', title: m('Armar kit'), icon: '🎁', command: 'kit.build', permission: 'kit.build', repeat: true,
    steps: [
      { field: 'woNumber', label: m('Escanea la orden de armado'), input: 'scan' },
      { field: 'qty', label: m('Kits armados'), input: 'number', default: 1 },
      { field: 'kitLotCode', label: m('Lote del kit'), input: 'scan', optional: true },
    ],
    done: m('Armados {qty} kits de la orden {woNumber}.'),
  },
];

const stepOverride = z.object({
  field: z.string().min(1).max(64),
  label: z.string().min(1).max(80).optional(),
  hidden: z.boolean().optional(),
  default: z.union([z.string().max(100), z.number()]).optional(),
  confirmTwice: z.boolean().optional(),
  /** true: el paso pasa detrás de "Más datos"; false: se pregunta siempre. */
  extra: z.boolean().optional(),
});

const variantSchema = z.object({
  flow: z.string(),
  title: z.string().min(1).max(40).optional(),
  requireScan: z.boolean().optional(),
  /** Mensaje propio al terminar (ver renderDone en rf-engine.ts). */
  done: z.string().min(1).max(160).optional(),
  /** Orden y cambios de los pasos; los pasos no listados quedan al final en su orden original. */
  steps: z.array(stepOverride).max(30).default([]),
});
export type RfVariant = z.infer<typeof variantSchema>;

/** Revisa que una variante no rompa el flujo. Regresa los errores en texto claro. */
export function validateVariant(v: RfVariant): string[] {
  const base = BASE_FLOWS.find((f) => f.id === v.flow);
  if (!base) return [t('No existe el flujo "{flow}".', { flow: v.flow })];
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const s of v.steps) {
    const original = base.steps.find((b) => b.field === s.field);
    if (!original) {
      errors.push(t('El paso "{field}" no existe en el flujo {title}: una variante no puede inventar campos.', { field: s.field, title: base.title }));
      continue;
    }
    if (seen.has(s.field)) errors.push(t('El paso "{field}" aparece dos veces.', { field: s.field }));
    seen.add(s.field);
    const hasDefault = s.default !== undefined || original.default !== undefined || original.prefill !== undefined;
    if (s.hidden && !original.optional && !hasDefault) {
      errors.push(t('"{label}" es obligatorio: solo se puede ocultar si tiene un valor por defecto.', { label: original.label }));
    }
    if (s.extra && !original.optional && !hasDefault) {
      errors.push(t('"{label}" es obligatorio: no puede ir detrás de "Más datos".', { label: original.label }));
    }
    if (s.default !== undefined && original.input === 'number' && typeof s.default !== 'number') {
      errors.push(t('El valor por defecto de "{label}" debe ser un número.', { label: original.label }));
    }
  }
  return errors;
}

/** Aplica una variante a su flujo base (ya validada). */
export function applyVariant(base: RfFlow, v?: RfVariant): RfFlow {
  if (!v) return base;
  const listed = v.steps.map((o) => {
    const b = base.steps.find((s) => s.field === o.field)!;
    return { ...b, ...Object.fromEntries(Object.entries(o).filter(([, val]) => val !== undefined)) } as RfStep;
  });
  const rest = base.steps.filter((s) => !v.steps.some((o) => o.field === s.field));
  return { ...base, title: v.title ?? base.title, requireScan: v.requireScan ?? base.requireScan, done: v.done ?? base.done, steps: [...listed, ...rest] };
}

export const RF_VARIANTS = defineSetting<RfVariant[]>({
  key: 'ui.rf_variants',
  label: m('Variantes de pantallas RF'),
  description: m('Cambia orden, textos, valores por defecto y pasos visibles de las pantallas RF sin romper el flujo.'),
  default: [],
  schema: z.array(variantSchema).max(50).superRefine((list, ctx) => {
    for (const v of list) for (const e of validateVariant(v)) ctx.addIssue({ code: 'custom', message: e });
  }) as never,
  scopes: ['org', 'warehouse'],
});

// ---------------------------------------------------------------------
// Atajos de velocidad de la pistola. Cada almacén decide qué pasos se saltan
// solos; los valores y su efecto están en rf-engine.ts (SPEED_DEFAULT).
// ---------------------------------------------------------------------
const speedFields = z.object({
  skipIrrelevant: z.boolean().optional(),
  extrasOnDemand: z.boolean().optional(),
  gs1: z.boolean().optional(),
  qtyOneAuto: z.boolean().optional(),
  skipPrefilledQty: z.boolean().optional(),
  autoSingleChoice: z.boolean().optional(),
  chainNextTask: z.boolean().optional(),
}).strict();

const speedSchema = speedFields.extend({
  /** Cambios por flujo, por ejemplo { "pick": { "qtyOneAuto": false } }. */
  flows: z.record(z.string(), speedFields).optional(),
}).strict().superRefine((v, ctx) => {
  for (const id of Object.keys(v.flows ?? {})) {
    if (!BASE_FLOWS.some((f) => f.id === id)) ctx.addIssue({ code: 'custom', message: t('No existe el flujo "{id}".', { id }) });
  }
});

/**
 * Valor por defecto: los atajos recomendados y, en Acomodar, la cantidad de
 * la tarea se acepta sin pantalla (la cantidad parcial va en "Más datos").
 */
export const RF_SPEED_DEFAULT: SpeedSetting = { ...SPEED_DEFAULT, flows: { putaway: { skipPrefilledQty: true } } };

export const RF_SPEED = defineSetting<SpeedSetting>({
  key: 'ui.rf_speed',
  label: m('Atajos de la pistola RF'),
  description:
    m('Qué pasos se saltan solos en la pistola: lote, caducidad, serie, peso y temperatura solo si el artículo los maneja (skipIrrelevant); datos de excepción detrás de "Más datos" (extrasOnDemand); etiquetas GS1-128 que llenan varios datos de un escaneo (gs1); cantidad 1 de la tarea sin preguntar (qtyOneAuto); cantidad de la tarea sin pantalla (skipPrefilledQty); elecciones de una sola opción (autoSingleChoice); tomar sola la siguiente tarea (chainNextTask). Se puede cambiar por flujo en "flows".'),
  default: RF_SPEED_DEFAULT,
  schema: speedSchema as never,
  scopes: ['org', 'warehouse'],
});

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, m('Usa un color tipo #1f4e5f'));

/**
 * Tema visual. Todo es editable sin programar desde Personalizar → Apariencia.
 * Los valores por defecto son el tema "Grafito". Los presets viven en
 * apps/web/src/lib/themes.ts; aquí solo se valida lo que se guarda.
 */
export const themeSchema = z.object({
  preset: z.enum(['grafito', 'bosque', 'oceano', 'arena', 'noche', 'botica', 'glaciar', 'pasarela', 'taller', 'obra', 'mercado', 'personalizado']).default('grafito'),
  brandName: z.string().trim().max(40).default('almacen-abierto'),
  primary: hex.default('#1f3a4d'),
  accent: hex.default('#e07a2e'),
  background: hex.default('#f3f4f1'),
  surface: hex.default('#ffffff'),
  text: hex.default('#17202a'),
  nav: hex.default('#14232e'),
  font: z.enum(['sistema', 'humanista', 'geometrica', 'condensada', 'serif']).default('sistema'),
  radius: z.number().int().min(0).max(24).default(10),
  density: z.enum(['comfortable', 'compact']).default('comfortable'),
  fontScale: z.number().min(0.85).max(1.6).default(1),
  // Logo opcional como imagen pequeña incrustada. Solo PNG, JPEG o WebP
  // (no SVG, que puede llevar código) y como máximo ~150 KB.
  logo: z.string().max(200_000, m('El logo debe pesar menos de 150 KB.'))
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/, m('El logo debe ser PNG, JPEG o WebP.'))
    .optional(),
}).superRefine((row, ctx) => {
  // Rechaza combinaciones que dejarían texto ilegible (WCAG AA: 4.5:1).
  const checks: [string, string, string][] = [
    [row.text, row.background, t('el texto sobre el fondo')],
    [row.text, row.surface, t('el texto sobre las tarjetas')],
    [readableOn(row.primary), row.primary, t('los botones del color principal')],
    [readableOn(row.nav), row.nav, t('el menú')],
  ];
  for (const [fg, bg, what] of checks) {
    const ratio = contrast(fg, bg);
    if (ratio < 4.5) ctx.addIssue({ code: 'custom', message: t('Contraste insuficiente en {what}: {ratio}:1 (mínimo 4.5:1).', { what, ratio: ratio.toFixed(1) }) });
  }
});
export type Theme = z.infer<typeof themeSchema>;

export const UI_THEME = defineSetting<Theme>({
  key: 'ui.theme',
  label: m('Tema visual'),
  description: m('Colores, nombre, tamaño de letra y densidad de la app.'),
  default: themeSchema.parse({}),
  schema: themeSchema as never,
  scopes: ['org', 'warehouse'],
});

/**
 * Paquete de tema (variables y CSS acotado) que se carga sin recompilar la app.
 * Los colores y la letra van en ui.theme; aquí solo lo que el editor no tiene.
 * Se valida con el mismo código que `pnpm tema:validar` (core/theme-package.ts):
 * si rompe la accesibilidad (contraste, foco, tamaños de la pistola, avisos), no se guarda.
 * Manual: docs/manuales/temas.md.
 */
const themePackageSchema = z.unknown().transform((valor, ctx) => {
  // Al guardar todavía no se sabe con qué tema se verá (hay tema por almacén): se mide
  // solo lo que trae el paquete. view.theme lo vuelve a medir con el tema vigente.
  const r = validarPaqueteTema(valor, { permitirTema: false, medirConBase: false });
  if (!r.ok) {
    // setting.set muestra el primer mensaje: se juntan todos para que se vean de una vez.
    ctx.addIssue({ code: 'custom', message: r.errores.join(' · ') });
    return z.NEVER;
  }
  return r.paquete!;
});

export const UI_THEME_PACKAGE = defineSetting<PaqueteTema | null>({
  key: 'ui.theme_package',
  label: m('Paquete de tema'),
  description: m('Variables y CSS de apariencia que se cargan sin recompilar (formato en docs/manuales/temas.md). Para quitarlo usa setting.clear.'),
  default: null,
  schema: themePackageSchema as never,
  scopes: ['org', 'warehouse'],
});

export function registerUi(r: Registry) {
  // Vistas guardadas de las tablas de la app web (columnas, filtros, orden por persona y por rol).
  registerViewPrefs(r);

  // view.rf_flows (lo que corre la pistola) vive en flows.ts: ahí se juntan los diseños
  // publicados del Diseñador de flujos con estos flujos de fábrica y sus variantes.

  r.query({
    name: 'view.rf_speed',
    description: m('Atajos de velocidad de la pistola RF vigentes en tu almacén (qué pasos se saltan solos).'),
    permission: 'me.view',
    input: z.object({ warehouseCode: z.string().optional() }),
    async handler(ctx, i) {
      const warehouseId = i.warehouseCode ? (await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode)).id : null;
      const stored = (await resolveSetting<SpeedSetting>(ctx.db, ctx.orgId, RF_SPEED.key, { warehouseId })).value;
      // Lo guardado se suma a lo de fábrica; los cambios por flujo se combinan flujo por flujo.
      const flows: Record<string, object> = { ...(RF_SPEED_DEFAULT.flows ?? {}) };
      for (const [id, v] of Object.entries(stored.flows ?? {})) flows[id] = { ...(flows[id] ?? {}), ...v };
      return { ...RF_SPEED_DEFAULT, ...stored, flows };
    },
  });

  r.query({
    name: 'view.rf_scan',
    description:
      m('Qué se sabe del artículo recién escaneado en la pistola: si maneja lote, caducidad, serie, peso variable o temperatura, y (con receiptId) cuánto falta recibir de él en el ASN. Sirve para no preguntar pasos que no aplican.'),
    permission: 'view.lookup',
    input: z.object({ warehouseCode: z.string(), code: z.string().min(1).max(120), receiptId: z.string().uuid().optional() }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      // Un GTIN-14 que empieza con 0 suele estar dado de alta como EAN-13.
      let item;
      for (const code of [i.code, /^0\d{13}$/.test(i.code) ? i.code.slice(1) : null]) {
        if (!code) continue;
        try {
          item = await itemByCode(ctx.db, ctx.orgId, code);
          break;
        } catch {
          // no es ese código; se prueba el siguiente
        }
      }
      if (!item) return { kind: 'unknown' as const };
      const [extra] = await ctx.db<{ catch_weight: boolean; temperature_class: string }[]>`
        SELECT catch_weight, temperature_class FROM wms.item WHERE id = ${item.id}`;
      const sctx = { warehouseId: w.id, itemId: item.id, ownerId: item.owner_id };
      const needsTemp = (await resolveSetting<boolean>(ctx.db, ctx.orgId, REQUIRE_TEMPERATURE.key, sctx)).value
        || (await resolveSetting<unknown>(ctx.db, ctx.orgId, TEMPERATURE_RANGE.key, sctx)).value != null
        || (extra?.temperature_class ?? 'ambient') !== 'ambient';
      // Lo que falta recibir de este artículo en el ASN del recibo (y su lote, si el ASN lo trae).
      let expected: { qty: number | null; lot_code: string | null; expiry_date: string | null } | undefined;
      if (i.receiptId) {
        [expected] = await ctx.db<{ qty: number | null; lot_code: string | null; expiry_date: string | null }[]>`
          SELECT sum(greatest(l.expected_qty - l.received_qty, 0))::float AS qty,
                 min(l.lot_code) AS lot_code, min(l.expiry_date)::text AS expiry_date
          FROM wms.receipt r JOIN wms.asn_line l ON l.asn_id = r.asn_id
          WHERE r.id = ${i.receiptId} AND r.org_id = ${ctx.orgId} AND l.item_id = ${item.id}`;
      }
      // Cantidad esperada en la unidad escaneada (si se escaneó una caja de 12 y faltan 24, son 2).
      const expectedQty = expected?.qty ? Math.floor(expected.qty / (item.factor || 1)) || null : null;
      return {
        kind: 'item' as const, sku: item.sku, factor: item.factor,
        lot: item.lot_controlled, expiry: item.expiry_controlled, serial: item.serial_controlled,
        catchWeight: extra?.catch_weight ?? false, temperature: needsTemp,
        expectedQty, lotCode: expected?.lot_code ?? null, expiryDate: expected?.expiry_date ?? null,
      };
    },
  });

  r.query({
    name: 'view.theme',
    description: m('Tema visual vigente y, si hay, el paquete de tema (variables y CSS) en "paquete".'),
    permission: 'me.view',
    input: z.object({ warehouseCode: z.string().optional() }),
    async handler(ctx, i) {
      const warehouseId = i.warehouseCode ? (await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode)).id : null;
      const stored = (await resolveSetting<Partial<Theme>>(ctx.db, ctx.orgId, UI_THEME.key, { warehouseId })).value;
      // Un tema guardado con una versión anterior se completa con los valores por defecto.
      const parsed = themeSchema.safeParse(stored);
      const theme = parsed.success ? parsed.data : themeSchema.parse({});
      // El paquete se vuelve a revisar contra los colores vigentes: si las reglas cambiaron
      // o ya no se lee bien con este tema, no se manda (la app se ve con el tema sin paquete).
      const pkg = (await resolveSetting<PaqueteTema | null>(ctx.db, ctx.orgId, UI_THEME_PACKAGE.key, { warehouseId })).value;
      const check = pkg ? validarPaqueteTema(pkg, { base: theme, permitirTema: false }) : null;
      return { ...theme, paquete: check?.ok ? check.paquete! : null };
    },
  });
}
