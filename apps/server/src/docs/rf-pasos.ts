// Cuántas pantallas, escaneos y teclazos cuesta cada flujo de la pistola,
// antes de los atajos (SPEED_OFF) y con los atajos de fábrica (ui.rf_speed).
//
// Lo usan dos cosas:
//   - la prueba apps/server/test/rf-pasos.test.ts, para que los flujos no
//     crezcan sin querer;
//   - pnpm docs:generate, que escribe la tabla en el manual de usuario.
// Los casos recorren el mismo motor que usa la pistola (modules/rf-engine.ts).
import { BASE_FLOWS, RF_SPEED_DEFAULT, type RfFlow } from '../modules/ui.js';
import { SPEED_OFF, speedFor, walk, type ItemInfo, type WalkCost, type WalkScenario } from '../modules/rf-engine.js';

/** Artículo común: sin lote, sin caducidad, sin serie. */
const PLAIN: ItemInfo = { sku: 'TOR-001', factor: 1, lot: false, expiry: false, serial: false, catchWeight: false, temperature: false };
/** Artículo con lote y caducidad (alimentos, farmacia). */
const LOTTED: ItemInfo = { ...PLAIN, sku: 'LEC-001', lot: true, expiry: true };

/** Tarea típica de la cola (acomodo, surtido, reabasto, conteo). */
const TASK = { id: 't1', sku: 'TOR-001', qty: 6, from_location: 'A-01-01', to_location: 'B-02-03', lot_code: null, catch_weight: false };

export interface RfCase {
  flow: string;
  name: string;
  scenario: WalkScenario;
  /** true = es el paso previo del flujo (abrir recibo, carga…), se paga una vez. */
  setup?: boolean;
}

/** Casos por flujo: camino feliz y las excepciones más comunes. */
export const RF_CASES: RfCase[] = [
  { flow: 'receive', name: 'Abrir recibo con ASN (una vez por camión)', setup: true, scenario: { answers: { asnNumber: 'ASN-100' } } },
  { flow: 'receive', name: 'Línea sin lote, cantidad del ASN', scenario: { item: { ...PLAIN, expectedQty: 24 } } },
  { flow: 'receive', name: 'Línea con lote y caducidad', scenario: { item: LOTTED, answers: { expiryDate: '20270131' } } },
  { flow: 'receive', name: 'Etiqueta GS1-128 (artículo, lote, caducidad y cantidad)', scenario: {
    item: LOTTED, answers: { sku: 'gs1:(01)07501234567890(10)L-77(17)270131(37)24' } } },
  { flow: 'receive', name: 'Cantidad parcial (llegaron menos)', scenario: { item: { ...PLAIN, expectedQty: 24 }, answers: { qty: '20' } } },
  { flow: 'receive', name: 'Llegaron piezas dañadas', scenario: { item: PLAIN, extras: true, answers: { damagedQty: '2' } } },
  { flow: 'receive_pallet', name: 'Tarima del ASN', scenario: {} },
  { flow: 'putaway', name: 'A la ubicación sugerida', scenario: { task: TASK, chained: true } },
  { flow: 'putaway', name: 'Ubicación ocupada (pide otra y escanea)', scenario: { task: TASK, chained: true, extraTaps: 1 } },
  { flow: 'putaway', name: 'Otra ubicación que no es la sugerida', scenario: { task: TASK, chained: true, answers: { toLocationCode: 'mismatch' } } },
  { flow: 'putaway', name: 'Cantidad parcial', scenario: { task: TASK, chained: true, extras: true, answers: { qty: '4' } } },
  { flow: 'putaway_pallet', name: 'Tarima completa', scenario: {} },
  { flow: 'pick', name: '1 pieza', scenario: { task: { ...TASK, qty: 1 }, chained: true } },
  { flow: 'pick', name: '6 piezas (cantidad sugerida)', scenario: { task: TASK, chained: true } },
  { flow: 'pick', name: 'Con lote asignado', scenario: { task: { ...TASK, lot_code: 'L-77' }, chained: true } },
  { flow: 'pick', name: 'Lote distinto al asignado', scenario: { task: { ...TASK, lot_code: 'L-77' }, chained: true, answers: { lotCode: 'mismatch' } } },
  { flow: 'pick', name: 'Cantidad parcial', scenario: { task: TASK, chained: true, answers: { qty: '4' } } },
  { flow: 'pick', name: 'Faltante (botón y piezas encontradas)', scenario: { task: TASK, chained: true, exception: { after: 'locationCode', taps: 1, typed: '0' } } },
  { flow: 'pick', name: 'Primera tarea del turno (de la lista)', scenario: { task: TASK } },
  { flow: 'pick_cluster', name: 'Al contenedor del pedido', scenario: { task: { ...TASK, qty: 1, container_code: 'CAJ-1' }, chained: true } },
  { flow: 'replenish', name: 'Reabasto', scenario: { task: TASK, chained: true } },
  { flow: 'replenish', name: 'Origen sin saldo', scenario: { task: TASK, chained: true, exception: { after: null, taps: 1, typed: '2' } } },
  { flow: 'count', name: 'Línea sin lote', scenario: { task: TASK, chained: true, item: PLAIN } },
  { flow: 'count', name: 'Línea con lote', scenario: { task: TASK, chained: true, item: LOTTED } },
  { flow: 'move', name: 'Artículo sin lote', scenario: { item: PLAIN } },
  { flow: 'move', name: 'Artículo con lote', scenario: { item: LOTTED } },
  { flow: 'move', name: 'Etiqueta GS1-128 (artículo, lote y cantidad)', scenario: {
    item: LOTTED, answers: { sku: 'gs1:(01)07501234567890(10)L-77(37)12' } } },
  { flow: 'lpn_move', name: 'Tarima completa', scenario: {} },
  { flow: 'lpn_build', name: 'Agregar artículo sin lote', scenario: { item: PLAIN } },
  { flow: 'lpn_close', name: 'Cerrar sin medir', scenario: {} },
  { flow: 'load', name: 'Abrir carga (una vez por camión)', setup: true, scenario: {} },
  { flow: 'load', name: 'Subir cada caja o tarima', scenario: {} },
  { flow: 'transfer_receive', name: 'Línea sin lote', scenario: { item: PLAIN } },
  { flow: 'return_receive', name: 'Devolución en buen estado', scenario: { item: PLAIN } },
  { flow: 'return_inspect', name: 'Regresa a disponible', scenario: { item: PLAIN, answers: { disposition: 'restock' } } },
  { flow: 'return_inspect', name: 'A cuarentena', scenario: { item: PLAIN, answers: { disposition: 'quarantine' } } },
  { flow: 'inspect', name: 'Aprobada', scenario: { answers: { result: 'approved' } } },
  { flow: 'inspect', name: 'Parcial', scenario: { answers: { result: 'partial', acceptedQty: '8', rejectedQty: '2' } } },
  { flow: 'yard_move', name: 'Al destino de la tarea', scenario: { task: { id: 'y1', sku: 'REM-1', from_location: 'P-01', to_location: 'D-03' }, chained: true } },
  { flow: 'kit_stage', name: 'Componente sin lote', scenario: { item: PLAIN } },
];

export interface RfRow {
  flow: string;
  title: string;
  name: string;
  before: WalkCost;
  after: WalkCost;
}

/** Flujo (o su paso previo) como lo recorre el motor. */
function flowFor(c: RfCase): RfFlow {
  const f = BASE_FLOWS.find((x) => x.id === c.flow);
  if (!f) throw new Error(`No existe el flujo ${c.flow}`);
  if (!c.setup) return f;
  if (!f.setup) throw new Error(`El flujo ${c.flow} no tiene paso previo`);
  return { ...f, taskKind: undefined, linesField: undefined, steps: f.setup.steps };
}

/** Calcula todas las filas: antes (sin atajos) y ahora (atajos de fábrica). */
export function rfRows(): RfRow[] {
  return RF_CASES.map((c) => {
    const f = flowFor(c);
    return {
      flow: c.flow, title: f.title, name: c.name,
      before: walk(f, c.scenario, SPEED_OFF),
      after: walk(f, c.scenario, speedFor(RF_SPEED_DEFAULT, c.flow)),
    };
  });
}

/** Tabla en Markdown para el manual de usuario. */
export function buildRfTable(): string {
  const fmt = (c: WalkCost) => `${c.screens} / ${c.scans} / ${c.keys}`;
  const lines = [
    '| Flujo | Caso | Antes: pantallas / escaneos / teclazos | Ahora | Ahorro de pantallas |',
    '|---|---|---|---|---|',
  ];
  for (const r of rfRows()) {
    const saved = r.before.screens - r.after.screens;
    lines.push(`| ${r.title} | ${r.name} | ${fmt(r.before)} | ${fmt(r.after)} | ${saved > 0 ? `−${saved}` : '='} |`);
  }
  const total = rfRows().reduce((acc, r) => ({ b: acc.b + r.before.screens + r.before.keys, a: acc.a + r.after.screens + r.after.keys }), { a: 0, b: 0 });
  lines.push('');
  lines.push(`Suma de pantallas y teclazos de todos los casos: antes ${total.b}, ahora ${total.a} ` +
    `(${Math.round((1 - total.a / total.b) * 100)} % menos). Los escaneos no bajan: cada escaneo es una validación física.`);
  return `${lines.join('\n')}\n`;
}
