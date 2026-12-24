// Pantallas, escaneos y teclazos de la pistola: que no crezcan sin querer.
//
// Recorre cada caso de src/docs/rf-pasos.ts con el mismo motor que usa la
// pistola (rf-engine.ts) y compara contra un presupuesto. Si cambias un flujo
// a propósito y sube un número, actualiza PRESUPUESTO y corre
// "pnpm docs:generate" para que la tabla del manual quede igual.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RF_CASES, rfRows } from '../src/docs/rf-pasos.js';
import { BASE_FLOWS } from '../src/modules/ui.js';
import {
  SPEED_DEFAULT, SPEED_OFF, conditionHolds, nextIndex, parseGs1, renderDone, speedFor, type LineState,
} from '../src/modules/rf-engine.js';
import { basicWarehouse, createTestEnv, makeUser, query, run, type TestEnv } from './helpers.js';

const here = path.dirname(fileURLToPath(import.meta.url));

/** [pantallas, escaneos, teclazos] con los atajos de fábrica. */
const PRESUPUESTO: Record<string, [number, number, number]> = {
  'receive · Abrir recibo con ASN (una vez por camión)': [2, 2, 0],
  'receive · Línea sin lote, cantidad del ASN': [2, 1, 1],
  'receive · Línea con lote y caducidad': [4, 2, 10],
  'receive · Etiqueta GS1-128 (artículo, lote, caducidad y cantidad)': [1, 1, 0],
  'receive · Cantidad parcial (llegaron menos)': [2, 1, 3],
  'receive · Llegaron piezas dañadas': [6, 1, 7],
  'receive_pallet · Tarima del ASN': [2, 1, 1],
  'putaway · A la ubicación sugerida': [1, 1, 0],
  'putaway · Ubicación ocupada (pide otra y escanea)': [1, 1, 1],
  'putaway · Otra ubicación que no es la sugerida': [2, 2, 5],
  'putaway · Cantidad parcial': [2, 1, 3],
  'putaway_pallet · Tarima completa': [3, 2, 1],
  'pick · 1 pieza': [2, 2, 0],
  'pick · 6 piezas (cantidad sugerida)': [3, 2, 1],
  'pick · Con lote asignado': [4, 3, 1],
  'pick · Lote distinto al asignado': [4, 4, 1],
  'pick · Cantidad parcial': [3, 2, 2],
  'pick · Faltante (botón y piezas encontradas)': [1, 1, 3],
  'pick · Primera tarea del turno (de la lista)': [4, 2, 2],
  'pick_cluster · Al contenedor del pedido': [3, 3, 0],
  'replenish · Reabasto': [1, 1, 0],
  'replenish · Origen sin saldo': [1, 0, 3],
  'count · Línea sin lote': [2, 1, 4],
  'count · Línea con lote': [3, 2, 4],
  'move · Artículo sin lote': [4, 3, 3],
  'move · Artículo con lote': [5, 4, 3],
  'move · Etiqueta GS1-128 (artículo, lote y cantidad)': [3, 3, 0],
  'lpn_move · Tarima completa': [2, 2, 0],
  'lpn_build · Agregar artículo sin lote': [5, 2, 7],
  'lpn_close · Cerrar sin medir': [1, 1, 0],
  'load · Abrir carga (una vez por camión)': [2, 2, 0],
  'load · Subir cada caja o tarima': [1, 1, 0],
  'transfer_receive · Línea sin lote': [3, 2, 1],
  'return_receive · Devolución en buen estado': [3, 1, 2],
  'return_inspect · Regresa a disponible': [5, 3, 2],
  'return_inspect · A cuarentena': [4, 2, 2],
  'inspect · Aprobada': [2, 1, 1],
  'inspect · Parcial': [5, 1, 6],
  'yard_move · Al destino de la tarea': [3, 3, 0],
  'kit_stage · Componente sin lote': [4, 3, 3],
};

describe('pasos por flujo de la pistola', () => {
  it('el motor de la pistola es la misma copia que se prueba aquí', () => {
    const server = readFileSync(path.join(here, '../src/modules/rf-engine.ts'), 'utf8');
    const web = readFileSync(path.join(here, '../../web/src/rf/engine.ts'), 'utf8');
    expect(web, 'apps/web/src/rf/engine.ts debe ser copia exacta de apps/server/src/modules/rf-engine.ts').toBe(server);
  });

  it('cada caso cabe en su presupuesto y ninguno cuesta más que antes', () => {
    const rows = rfRows();
    expect(rows.map((r) => `${r.flow} · ${r.name}`).sort()).toEqual(Object.keys(PRESUPUESTO).sort());
    for (const r of rows) {
      const key = `${r.flow} · ${r.name}`;
      const [screens, scans, keys] = PRESUPUESTO[key]!;
      expect({ key, screens: r.after.screens, scans: r.after.scans, keys: r.after.keys }).toEqual({ key, screens, scans, keys });
      expect(r.after.screens, `${key}: más pantallas que antes`).toBeLessThanOrEqual(r.before.screens);
      expect(r.after.keys, `${key}: más teclazos que antes`).toBeLessThanOrEqual(r.before.keys);
    }
  });

  it('cada flujo del núcleo tiene al menos un caso medido y un mensaje al terminar', () => {
    for (const f of BASE_FLOWS) {
      expect(f.done, `el flujo ${f.id} no dice qué se hizo`).toBeTruthy();
      if (f.setup) expect(f.setup.done, `el paso previo de ${f.id} no dice qué se hizo`).toBeTruthy();
    }
    const measured = new Set(RF_CASES.map((c) => c.flow));
    for (const id of ['receive', 'putaway', 'pick', 'count', 'move', 'lpn_move', 'load', 'replenish', 'return_receive', 'return_inspect']) {
      expect(measured.has(id), `falta medir ${id}`).toBe(true);
    }
  });

  it('los mensajes y condiciones solo usan campos que existen', () => {
    const taskFields = ['sku', 'qty', 'from_location', 'to_location', 'lot_code', 'container_code', 'description', 'catch_weight'];
    for (const f of BASE_FLOWS) {
      const fields = new Set([...f.steps, ...(f.setup?.steps ?? [])].map((s) => s.field));
      fields.add('lineCount');
      for (const tpl of [f.done, f.setup?.done].filter(Boolean) as string[]) {
        for (const [, names] of tpl.matchAll(/\{([^}]+)\}/g)) {
          for (const n of names!.split('|')) {
            const ok = n.startsWith('result.') || (n.startsWith('task.') && taskFields.includes(n.slice(5))) || fields.has(n);
            expect(ok, `${f.id}: {${n}} no existe`).toBe(true);
          }
        }
      }
      for (const s of [...f.steps, ...(f.setup?.steps ?? [])]) {
        if (!s.showIf) continue;
        const m = /^(?:item\.(\w+)|task\.(\w+)|changed:(\w+)|!(\w+)|(\w+)>0|(\w+)=.+|(\w+))$/.exec(s.showIf);
        expect(m, `${f.id}.${s.field}: condición "${s.showIf}" mal escrita`).toBeTruthy();
        const [, item, task, ...own] = m!;
        if (item) expect(['lot', 'expiry', 'serial', 'catchWeight', 'temperature']).toContain(item);
        if (task) expect(taskFields).toContain(task);
        const ownField = own.find(Boolean);
        if (ownField) expect(fields.has(ownField), `${f.id}.${s.field}: ${ownField} no existe`).toBe(true);
        // Una condición solo puede esconder pasos opcionales: los obligatorios siempre se piden.
        expect(s.optional, `${f.id}.${s.field}: solo un paso opcional puede tener condición`).toBe(true);
      }
      for (const s of f.steps) if (s.extra) expect(s.optional, `${f.id}.${s.field}: "Más datos" solo para pasos opcionales`).toBe(true);
    }
  });
});

describe('motor de pasos', () => {
  const pick = BASE_FLOWS.find((f) => f.id === 'pick')!;
  const st = (over: Partial<LineState>): LineState => ({ values: {}, task: null, item: null, extras: false, speed: SPEED_DEFAULT, ...over });

  it('sin saber el artículo (sin red) pregunta todo', () => {
    const recv = BASE_FLOWS.find((f) => f.id === 'receive')!;
    const lot = recv.steps.find((s) => s.field === 'lotCode')!;
    expect(conditionHolds(lot.showIf!, st({ item: null }), recv.steps)).toBe(true);
  });

  it('la cantidad 1 de la tarea no se pregunta, pero con "Más datos" sí', () => {
    const task = { sku: 'A', qty: 1, from_location: 'X', lot_code: null, catch_weight: false };
    const after = nextIndex(pick.steps, st({ task, values: { locationCode: 'X', sku: 'A' } }), 1);
    expect(after.index).toBeNull();
    expect(after.values.qty).toBe('1');
    const withExtras = nextIndex(pick.steps, st({ task, extras: true, values: { locationCode: 'X', sku: 'A' } }), 1);
    expect(pick.steps[withExtras.index!]!.field).toBe('qty');
  });

  it('los atajos se ajustan por flujo', () => {
    expect(speedFor({ qtyOneAuto: false, flows: { pick: { qtyOneAuto: true } } }, 'pick').qtyOneAuto).toBe(true);
    expect(speedFor({ qtyOneAuto: false }, 'move').qtyOneAuto).toBe(false);
    expect(speedFor(null, 'move')).toEqual(SPEED_DEFAULT);
    expect(SPEED_OFF.chainNextTask).toBe(false);
  });

  it('lee etiquetas GS1-128 con paréntesis y en crudo', () => {
    expect(parseGs1('(01)07501234567890(10)L-77(17)270131(37)24')).toEqual({ gtin: '07501234567890', lot: 'L-77', expiry: '2027-01-31', qty: '24' });
    // En crudo: el lote es de largo variable y termina con el separador GS.
    expect(parseGs1(']C10107501234567890172702001011A\u001d3712')).toEqual({ gtin: '07501234567890', expiry: '2027-02-28', lot: '11A', qty: '12' });
    expect(parseGs1('(00)375012345000000018')).toEqual({ sscc: '375012345000000018' });
    // Códigos normales no se confunden con GS1.
    expect(parseGs1('A-01-01')).toBeNull();
    expect(parseGs1('7501234567890')).toBeNull();
    expect(parseGs1('TOR-001')).toBeNull();
  });

  it('el mensaje al terminar dice qué se hizo', () => {
    const move = BASE_FLOWS.find((f) => f.id === 'move')!;
    expect(renderDone(move.done!, { 'result.qty': 12, sku: 'TOR-001', fromLocationCode: 'A-01-01', toLocationCode: 'B-02-03' }))
      .toBe('Movidas 12 pzas de TOR-001 de A-01-01 a B-02-03.');
    expect(renderDone(move.done!, { qty: '3', sku: 'TOR-001', lotCode: 'L1', fromLocationCode: 'A', toLocationCode: 'B' }))
      .toBe('Movidas 3 pzas de TOR-001 lote L1 de A a B.');
    // Si falta un dato obligatorio del mensaje, no se inventa: la pantalla dice "Hecho.".
    expect(renderDone(move.done!, { sku: 'TOR-001' })).toBeNull();
  });
});

describe('consultas de la pistola', () => {
  let env: TestEnv;
  beforeAll(async () => {
    env = await createTestEnv();
    await basicWarehouse(env, 'WH1');
    await run(env, env.admin, 'item.create', { sku: 'TOR-001', description: 'Tornillo', barcodes: ['7501234567890'] });
    await run(env, env.admin, 'item.create', { sku: 'LEC-001', description: 'Leche', lotControlled: true, expiryControlled: true });
    await run(env, env.admin, 'asn.create', {
      warehouseCode: 'WH1', asnNumber: 'ASN-RF', lines: [{ sku: 'LEC-001', qty: 24, lotCode: 'L-9', expiryDate: '2027-06-01' }],
    });
  });
  afterAll(async () => env?.close());

  it('view.rf_scan dice qué pasos aplican y lo que falta del ASN', async () => {
    const op = await makeUser(env, 'rf_op', ['operator']);
    const rec = await run(env, op, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', asnNumber: 'ASN-RF' });
    const lec = await query(env, op, 'view.rf_scan', { warehouseCode: 'WH1', code: 'LEC-001', receiptId: rec.receiptId });
    expect(lec).toMatchObject({ kind: 'item', sku: 'LEC-001', lot: true, expiry: true, serial: false, expectedQty: 24, lotCode: 'L-9', expiryDate: '2027-06-01' });
    // El GTIN-14 de una etiqueta GS1 encuentra el EAN-13 dado de alta.
    const tor = await query(env, op, 'view.rf_scan', { warehouseCode: 'WH1', code: '07501234567890' });
    expect(tor).toMatchObject({ kind: 'item', sku: 'TOR-001', lot: false, factor: 1 });
    expect(await query(env, op, 'view.rf_scan', { warehouseCode: 'WH1', code: 'NO-EXISTE' })).toEqual({ kind: 'unknown' });
  });

  it('view.rf_speed combina lo de fábrica con lo del almacén, por flujo', async () => {
    const base = await query(env, env.admin, 'view.rf_speed', { warehouseCode: 'WH1' });
    expect(base).toMatchObject({ chainNextTask: true, flows: { putaway: { skipPrefilledQty: true } } });
    await expect(run(env, env.admin, 'setting.set', { key: 'ui.rf_speed', scopeKind: 'warehouse', scopeCode: 'WH1', value: { flows: { inventado: {} } } }))
      .rejects.toThrow(/No existe el flujo/);
    await run(env, env.admin, 'setting.set', {
      key: 'ui.rf_speed', scopeKind: 'warehouse', scopeCode: 'WH1', value: { chainNextTask: false, flows: { pick: { qtyOneAuto: false } } },
    });
    const wh = await query(env, env.admin, 'view.rf_speed', { warehouseCode: 'WH1' });
    expect(wh).toMatchObject({ chainNextTask: false, flows: { putaway: { skipPrefilledQty: true }, pick: { qtyOneAuto: false } } });
  });

  it('una variante no puede mandar un dato obligatorio a "Más datos"', async () => {
    await expect(run(env, env.admin, 'setting.set', {
      key: 'ui.rf_variants', scopeKind: 'org', value: [{ flow: 'move', steps: [{ field: 'toLocationCode', extra: true }] }],
    })).rejects.toThrow(/Más datos/);
    await run(env, env.admin, 'setting.set', {
      key: 'ui.rf_variants', scopeKind: 'org', value: [{ flow: 'move', done: 'Listo: {sku} a {toLocationCode}.', steps: [{ field: 'lotCode', extra: true }] }],
    });
    const flows = await query(env, env.admin, 'view.rf_flows', {});
    const move = flows.find((f: { id: string }) => f.id === 'move');
    expect(move.done).toBe('Listo: {sku} a {toLocationCode}.');
    expect(move.steps.find((s: { field: string }) => s.field === 'lotCode').extra).toBe(true);
  });
});
