// Labor: estándares por tipo de tarea, rendimiento por persona y turno con
// tiempos simulados, tiempo indirecto con motivo y la vista del supervisor.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { shiftOf, standardSeconds } from '../src/modules/labor.js';
import { basicWarehouse, createTestEnv, makeUser, query, run, type TestEnv } from './helpers.js';
import type { Actor } from '../src/core/types.js';

let env: TestEnv;
let op1: Actor;
let op2: Actor;
let sup: Actor;
const W = 'WH1'; // America/Mexico_City (UTC-6, sin horario de verano)

/** Inserta una tarea terminada con tiempos simulados (como si la hubiera hecho la persona). */
async function doneTask(user: Actor, kind: string, finished: string, opts: { started?: string; qty: number; from?: string; to?: string }) {
  const loc = async (c?: string) => (c ? (await env.owner<{ id: string }[]>`SELECT id FROM wms.location WHERE code = ${c}`)[0]!.id : null);
  const [w] = await env.owner<{ id: string }[]>`SELECT id FROM wms.warehouse WHERE code = ${W} AND org_id = ${env.orgId}`;
  await env.owner`INSERT INTO wms.task (org_id, warehouse_id, kind, status, assigned_to, from_location_id, to_location_id, qty, done_qty, started_at, finished_at)
    VALUES (${env.orgId}, ${w!.id}, ${kind}, 'done', ${user.id}, ${await loc(opts.from)}, ${await loc(opts.to)}, ${opts.qty}, ${opts.qty},
            ${opts.started ?? null}, ${finished})`;
}

beforeAll(async () => {
  env = await createTestEnv();
  await basicWarehouse(env, W);
  op1 = await makeUser(env, 'op1', ['operator']);
  op2 = await makeUser(env, 'op2', ['operator']);
  sup = await makeUser(env, 'sup1', ['supervisor']);
  await run(env, env.admin, 'item.create', { sku: 'CAJA', description: 'Caja' });
});
afterAll(async () => env?.close());

describe('cálculos puros', () => {
  it('tiempo estándar = fijo + unidades × por unidad + ubicaciones × por ubicación', () => {
    expect(standardSeconds({ fixed: 60, perUnit: 30, perLocation: 30 }, 10, 2)).toBe(420);
  });
  it('un turno que cruza la medianoche cuenta en el día en que empezó', () => {
    const shifts = [{ code: 'T1', start: '06:00', end: '14:00' }, { code: 'T3', start: '22:00', end: '06:00' }];
    expect(shiftOf(new Date('2026-11-11T09:00:00Z'), 'America/Mexico_City', shifts)).toEqual({ shiftDate: '2026-11-10', shift: 'T3' }); // 03:00 local
    expect(shiftOf(new Date('2026-11-11T05:00:00Z'), 'America/Mexico_City', shifts)).toEqual({ shiftDate: '2026-11-10', shift: 'T3' }); // 23:00 local
    expect(shiftOf(new Date('2026-11-10T14:00:00Z'), 'America/Mexico_City', shifts)).toEqual({ shiftDate: '2026-11-10', shift: 'T1' }); // 08:00 local
    expect(shiftOf(new Date('2026-11-10T21:00:00Z'), 'America/Mexico_City', shifts)).toEqual({ shiftDate: '2026-11-10', shift: 'sin turno' }); // 15:00 local
  });
});

describe('estándares de labor', () => {
  it('un cambio de estándar conserva el anterior para la historia', async () => {
    await run(env, sup, 'labor.standard_set', { warehouseCode: W, taskKind: 'pick', fixedSeconds: 60, perUnitSeconds: 30, perLocationSeconds: 30 });
    const second = await run(env, sup, 'labor.standard_set', { warehouseCode: W, taskKind: 'pick', fixedSeconds: 30, perUnitSeconds: 20, perLocationSeconds: 30, note: 'Nuevo carrito' });
    expect(second.replaced).toBeTruthy();
    await run(env, sup, 'labor.standard_set', { warehouseCode: W, taskKind: 'putaway', fixedSeconds: 60, perUnitSeconds: 6, perLocationSeconds: 30 });
    const active = await query(env, sup, 'view.labor_standards', { warehouseCode: W });
    expect(active.map((s: { task_kind: string }) => s.task_kind)).toEqual(['pick', 'putaway']);
    expect(active[0]).toMatchObject({ fixed_seconds: 30, per_unit_seconds: 20 });
    const all = await query(env, sup, 'view.labor_standards', { warehouseCode: W, includeHistory: true });
    expect(all).toHaveLength(3);
    // Simulamos fechas: el primer estándar valió hasta las 14:30 UTC del 10 de noviembre y el nuevo desde ahí.
    await env.owner`UPDATE wms.labor_standard SET valid_from = '2026-11-01T00:00:00Z', archived_at = '2026-11-10T14:30:00Z' WHERE task_kind = 'pick' AND note IS NULL`;
    await env.owner`UPDATE wms.labor_standard SET valid_from = '2026-11-10T14:30:00Z' WHERE task_kind = 'pick' AND note = 'Nuevo carrito'`;
    await env.owner`UPDATE wms.labor_standard SET valid_from = '2026-11-01T00:00:00Z' WHERE task_kind = 'putaway'`;
  });

  it('valida el tipo de tarea y los permisos', async () => {
    await expect(run(env, sup, 'labor.standard_set', { warehouseCode: W, taskKind: 'Pick Rápido', fixedSeconds: 1 })).rejects.toThrow(/minúsculas/);
    await expect(run(env, op1, 'labor.standard_set', { warehouseCode: W, taskKind: 'pick', fixedSeconds: 1 })).rejects.toThrow(/permiso/);
    await expect(run(env, sup, 'labor.standard_archive', { warehouseCode: W, taskKind: 'count', reason: 'no hay' })).rejects.toThrow(/estándar vigente/);
  });
});

describe('tiempo indirecto', () => {
  it('se abre y se cierra con motivo válido; uno a la vez', async () => {
    await expect(run(env, op1, 'labor.indirect_start', { warehouseCode: W, reason: 'cafe' })).rejects.toThrow(/no existe.*junta/);
    await run(env, op1, 'labor.indirect_start', { warehouseCode: W, reason: 'limpieza' });
    await expect(run(env, op1, 'labor.indirect_start', { warehouseCode: W, reason: 'junta' })).rejects.toThrow(/Ya tienes tiempo indirecto abierto/);
    const stop = await run(env, op1, 'labor.indirect_stop', {});
    expect(stop.reason).toBe('limpieza');
    await expect(run(env, op1, 'labor.indirect_stop', {})).rejects.toThrow(/No tienes tiempo indirecto abierto/);
  });

  it('el supervisor registra tiempo pasado sin encimarse; un error se anula con motivo', async () => {
    await run(env, sup, 'labor.indirect_log', { warehouseCode: W, username: 'op1', reason: 'junta', startedAt: '2026-11-10T14:30:00Z', endedAt: '2026-11-10T14:45:00Z' });
    await expect(run(env, sup, 'labor.indirect_log', { warehouseCode: W, username: 'op1', reason: 'espera', startedAt: '2026-11-10T14:40:00Z', endedAt: '2026-11-10T14:50:00Z' }))
      .rejects.toThrow(/Se encima/);
    await expect(run(env, sup, 'labor.indirect_log', { warehouseCode: W, username: 'op1', reason: 'espera', startedAt: '2026-11-10T14:50:00Z', endedAt: '2026-11-10T14:40:00Z' }))
      .rejects.toThrow(/después del inicio/);
    await expect(run(env, op1, 'labor.indirect_log', { warehouseCode: W, username: 'op1', reason: 'junta', startedAt: '2026-11-10T10:00:00Z', endedAt: '2026-11-10T10:10:00Z' }))
      .rejects.toThrow(/permiso/);
    // Capturado a la persona equivocada: se anula (no se borra) y queda fuera de los cálculos.
    const wrong = await run(env, sup, 'labor.indirect_log', { warehouseCode: W, username: 'op2', reason: 'espera', startedAt: '2026-11-10T15:00:00Z', endedAt: '2026-11-10T16:00:00Z' });
    await run(env, sup, 'labor.indirect_void', { id: wrong.id, reason: 'Era de op1, no de op2' });
    await expect(run(env, sup, 'labor.indirect_void', { id: wrong.id, reason: 'otra vez' })).rejects.toThrow(/ya está anulado/);
    const list = await query(env, sup, 'view.labor_indirect', { warehouseCode: W, from: '2026-11-10', to: '2026-11-10' });
    expect(list.map((x: { username: string; reason: string; minutes: number }) => [x.username, x.reason, x.minutes])).toEqual([['op1', 'junta', 15]]);
    const withVoided = await query(env, sup, 'view.labor_indirect', { warehouseCode: W, from: '2026-11-10', to: '2026-11-10', includeVoided: true });
    expect(withVoided).toHaveLength(2);
  });
});

describe('rendimiento por persona y turno (tiempos simulados)', () => {
  beforeAll(async () => {
    // op1, turno T1 del 10 de noviembre (08:00 a 09:00 hora local).
    await doneTask(op1, 'pick', '2026-11-10T14:10:00Z', { started: '2026-11-10T14:00:00Z', qty: 10, from: 'A-01-01-01', to: 'PACK-01' });
    await doneTask(op1, 'putaway', '2026-11-10T14:13:00Z', { started: '2026-11-10T14:10:00Z', qty: 5, from: 'REC-01', to: 'A-01-01-02' });
    // Conteo confirmado sin tomarlo (sin inicio) y sin estándar.
    await doneTask(op1, 'count', '2026-11-10T14:20:00Z', { qty: 1, from: 'A-01-02-01' });
    // Junta 14:30-14:45 (registrada arriba). Después, un surtido sin inicio: se estima desde el fin de la junta.
    await doneTask(op1, 'pick', '2026-11-10T15:00:00Z', { qty: 2, from: 'A-01-01-01', to: 'PACK-01' });
    // op2, turno nocturno T3 que empieza el 10 y termina el 11.
    await doneTask(op2, 'pick', '2026-11-11T05:00:00Z', { started: '2026-11-11T04:50:00Z', qty: 1, from: 'A-01-01-01', to: 'PACK-01' });
    await doneTask(op2, 'pick', '2026-11-11T09:00:00Z', { started: '2026-11-11T08:50:00Z', qty: 1, from: 'A-01-01-01', to: 'PACK-01' });
  });

  it('calcula ganado contra real, indirecto por motivo y tiempo sin registrar', async () => {
    const rows = await query(env, sup, 'view.labor_performance', { warehouseCode: W, from: '2026-11-10', to: '2026-11-10' });
    const r1 = rows.find((r: { username: string }) => r.username === 'op1');
    // pick 1 (estándar anterior): 60 + 10×30 + 2×30 = 420 s; real 600 s
    // putaway: 60 + 5×6 + 2×30 = 150 s; real 180 s
    // conteo: sin estándar; real estimado 7 min desde el acomodo anterior
    // pick 2 (estándar nuevo): 30 + 2×20 + 2×30 = 130 s; real estimado 15 min desde el fin de la junta
    expect(r1).toMatchObject({
      shiftDate: '2026-11-10', shift: 'T1', tasks: 4, units: 18,
      earnedMinutes: 11.7, directMinutes: 35, indirectMinutes: 15, indirectByReason: { junta: 15 },
      unaccountedMinutes: 10, // de 14:20 a 14:30 nadie registró nada
      performancePct: 41.7, // 700 s ganados / 1680 s reales de las tareas con estándar
      tasksWithoutStandard: 1, tasksWithoutTime: 0, estimatedTasks: 2,
    });
    expect(r1.byKind.find((k: { kind: string }) => k.kind === 'pick')).toMatchObject({ tasks: 2, earnedMinutes: 9.2, directMinutes: 25, performancePct: 36.7 });
    expect(r1.byKind.find((k: { kind: string }) => k.kind === 'putaway')).toMatchObject({ performancePct: 83.3 });

    const r2 = rows.find((r: { username: string }) => r.username === 'op2');
    expect(r2).toMatchObject({ shift: 'T3', shiftDate: '2026-11-10', tasks: 2, directMinutes: 20, indirectMinutes: 0 });
    // El turno nocturno no aparece en el día siguiente.
    const next = await query(env, sup, 'view.labor_performance', { warehouseCode: W, from: '2026-11-11', to: '2026-11-11' });
    expect(next.find((r: { username: string }) => r.username === 'op2')).toBeUndefined();
    // Filtro por persona.
    const only = await query(env, sup, 'view.labor_performance', { warehouseCode: W, from: '2026-11-10', to: '2026-11-10', username: 'op2' });
    expect(only.map((r: { username: string }) => r.username)).toEqual(['op2']);
  });

  it('una tarea sin inicio ni actividad anterior queda "sin tiempo" y no infla el porcentaje', async () => {
    await doneTask(op2, 'putaway', '2026-11-12T14:00:00Z', { qty: 3, from: 'REC-01', to: 'A-01-01-02' });
    const rows = await query(env, sup, 'view.labor_performance', { warehouseCode: W, from: '2026-11-12', to: '2026-11-12' });
    expect(rows[0]).toMatchObject({ username: 'op2', tasks: 1, tasksWithoutTime: 1, directMinutes: 0, performancePct: null, earnedMinutes: 2.3 });
  });

  it('los turnos se configuran por almacén', async () => {
    await run(env, env.admin, 'setting.set', { key: 'labor.shifts', scopeKind: 'warehouse', scopeCode: W, value: [{ code: 'DIA', start: '07:00', end: '19:00' }] });
    const rows = await query(env, sup, 'view.labor_performance', { warehouseCode: W, from: '2026-11-10', to: '2026-11-10', username: 'op1' });
    expect(rows[0].shift).toBe('DIA');
    await expect(run(env, env.admin, 'setting.set', { key: 'labor.shifts', scopeKind: 'warehouse', scopeCode: W, value: [{ code: 'X', start: '25:00', end: '19:00' }] }))
      .rejects.toThrow(/HH:MM/);
    await run(env, env.admin, 'setting.clear', { key: 'labor.shifts', scopeKind: 'warehouse', scopeCode: W });
  });

  it('el operador no ve el rendimiento de los demás, solo el suyo', async () => {
    await expect(query(env, op1, 'view.labor_performance', { warehouseCode: W, from: '2026-11-10', to: '2026-11-10' })).rejects.toThrow(/permiso/);
    const mine = await query(env, op1, 'view.my_labor', { warehouseCode: W, from: '2026-11-10', to: '2026-11-10' });
    expect(mine.map((r: { username: string }) => r.username)).toEqual(['op1']);
    // Aunque intente pedir los de otra persona, el campo no existe en su consulta.
    const tried = await query(env, op1, 'view.my_labor', { warehouseCode: W, from: '2026-11-10', to: '2026-11-10', username: 'op2' });
    expect(tried.every((r: { username: string }) => r.username === 'op1')).toBe(true);
    await expect(query(env, sup, 'view.labor_performance', { warehouseCode: W, from: '2026-11-11', to: '2026-11-10' })).rejects.toThrow(/posterior/);
  });
});

describe('tiempo real desde que se toma la tarea', () => {
  it('tomar una tarea marca el inicio; soltarla sin avanzar lo borra', async () => {
    const rec = await run(env, env.admin, 'receipt.open', { warehouseCode: W, dockLocationCode: 'REC-01' });
    await run(env, env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'CAJA', qty: 4 });
    const [t] = await query(env, op1, 'view.my_tasks', { warehouseCode: W, kind: 'putaway' });
    await run(env, op1, 'task.claim', { taskId: t.id });
    let [row] = await env.owner<{ started_at: Date | null }[]>`SELECT started_at FROM wms.task WHERE id = ${t.id}`;
    expect(row!.started_at).not.toBeNull();
    await run(env, op1, 'task.release', { taskId: t.id });
    [row] = await env.owner<{ started_at: Date | null }[]>`SELECT started_at FROM wms.task WHERE id = ${t.id}`;
    expect(row!.started_at).toBeNull();
    await run(env, op2, 'task.claim', { taskId: t.id });
    // Simulamos que tardó 4 minutos.
    await env.owner`UPDATE wms.task SET started_at = now() - interval '4 minutes' WHERE id = ${t.id}`;
    await run(env, op2, 'putaway.confirm', { taskId: t.id, toLocationCode: t.to_location });
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());
    const day = shiftOf(new Date(), 'America/Mexico_City', [{ code: 'T1', start: '06:00', end: '14:00' }, { code: 'T2', start: '14:00', end: '22:00' }, { code: 'T3', start: '22:00', end: '06:00' }]).shiftDate;
    const rows = await query(env, sup, 'view.labor_performance', { warehouseCode: W, from: day < today ? day : today, to: today, username: 'op2' });
    const putaway = rows.flatMap((r: { byKind: { kind: string; directMinutes: number }[] }) => r.byKind).find((k: { kind: string }) => k.kind === 'putaway');
    expect(putaway.directMinutes).toBeCloseTo(4, 0);
  });
});
