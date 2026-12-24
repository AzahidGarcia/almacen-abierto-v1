import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { basicWarehouse, createTestEnv, ledgerMatchesBalances, makeUser, run, type TestEnv } from './helpers.js';

let env: TestEnv;
const adj = (loc: string, sku: string, delta: number, extra = {}) =>
  run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: loc, sku, delta, category: 'found', reasonCode: 'INICIAL', ...extra });

beforeAll(async () => {
  env = await createTestEnv();
  await basicWarehouse(env, 'WH1');
  await run(env, env.admin, 'zone.create', { warehouseCode: 'WH1', code: 'PICK', name: 'Surtido', kind: 'pick' });
  await run(env, env.admin, 'location.create', { warehouseCode: 'WH1', zoneCode: 'PICK', code: 'P-01', role: 'pick' });
  await run(env, env.admin, 'item.create', { sku: 'TOR', description: 'Tornillo' });
  await run(env, env.admin, 'item.create', { sku: 'MED', description: 'Medicamento', lotControlled: true, expiryControlled: true });
  await adj('A-01-01-01', 'TOR', 50);
  await adj('A-01-01-02', 'TOR', 30);
  await adj('A-01-02-01', 'MED', 20, { lotCode: 'M1', expiryDate: '2027-01-01' });
  await run(env, env.admin, 'setting.set', { key: 'count.recount_tolerance_units', scopeKind: 'org', value: 2 });
});
afterAll(async () => env?.close());

describe('conteos cíclicos', () => {
  it('conteo ciego con reconteo cuando la diferencia es grande', async () => {
    const plan = await run(env, env.admin, 'count.plan_create', { warehouseCode: 'WH1', name: 'Conteo pasillo A', by: 'locations', locationCodes: ['A-01-01-01', 'A-01-02-01'] });
    expect(plan.tasks).toBe(2);
    const op = await makeUser(env, 'contador', ['operator']);
    const tasks = await env.sql`SELECT id, from_location_id FROM wms.task WHERE group_id = ${plan.planId} ORDER BY sequence`;
    // Primera ubicación: diferencia de 1 (dentro de tolerancia) -> queda para revisión.
    const r1 = await run(env, op, 'count.submit', { taskId: tasks[0]!.id, lines: [{ sku: 'TOR', qty: 49 }] });
    expect(r1.recountRequested).toBe(false);
    expect(r1.results[0].system).toBeUndefined(); // ciego: no revela el sistema
    // Segunda: diferencia de 10 -> pide reconteo.
    const r2 = await run(env, op, 'count.submit', { taskId: tasks[1]!.id, lines: [{ sku: 'MED', lotCode: 'M1', qty: 10 }] });
    expect(r2.recountRequested).toBe(true);
    const [recount] = await env.sql`SELECT id FROM wms.task WHERE group_id = ${plan.planId} AND status = 'open'`;
    // El reconteo lo hace otra persona: quien contó primero no puede.
    await expect(run(env, op, 'count.submit', { taskId: recount!.id, lines: [{ sku: 'MED', lotCode: 'M1', qty: 18 }] })).rejects.toThrow(/otra persona/);
    const op2 = await makeUser(env, 'contador2', ['operator']);
    const r3 = await run(env, op2, 'count.submit', { taskId: recount!.id, lines: [{ sku: 'MED', lotCode: 'M1', qty: 18 }] });
    expect(r3.recountRequested).toBe(false);
    // Aplicar diferencias (1 + 2 = 3 unidades, bajo el umbral de aprobación).
    const applied = await run(env, env.admin, 'count.apply_variances', { planId: plan.planId, note: 'Conteo semanal' });
    expect(applied).toMatchObject({ applied: 2, planClosed: true });
    const cats = await env.sql`SELECT DISTINCT category FROM wms.inventory_movement WHERE movement_type = 'count'`;
    expect(cats.map((c) => c.category)).toEqual(['count_variance']);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });

  it('las diferencias grandes requieren aprobación', async () => {
    await run(env, env.admin, 'setting.set', { key: 'count.recount_tolerance_units', scopeKind: 'org', value: 1000 });
    const plan = await run(env, env.admin, 'count.plan_create', { warehouseCode: 'WH1', name: 'Grande', by: 'items', skus: ['TOR'] });
    const tasks = await env.sql`SELECT id FROM wms.task WHERE group_id = ${plan.planId} AND status = 'open'`;
    for (const t of tasks) await run(env, env.admin, 'count.submit', { taskId: t.id, lines: [{ sku: 'TOR', qty: 0 }] });
    const out = await env.services.bus.execute(env.admin, 'count.apply_variances', { planId: plan.planId, note: 'Faltante grande' });
    expect(out.status).toBe('pending_approval');
  });
});

describe('reabasto', () => {
  it('crea tareas cuando la ubicación de surtido baja del mínimo', async () => {
    await run(env, env.admin, 'replenish.rule_set', { warehouseCode: 'WH1', locationCode: 'P-01', sku: 'TOR', minQty: 5, maxQty: 20 });
    const gen = await run(env, env.admin, 'replenish.generate', { warehouseCode: 'WH1' });
    expect(gen.tasksCreated).toBeGreaterThan(0);
    // Volver a generar no duplica lo pendiente.
    const again = await run(env, env.admin, 'replenish.generate', { warehouseCode: 'WH1' });
    expect(again.tasksCreated).toBe(0);
    const [t] = await env.sql`SELECT id FROM wms.task WHERE kind = 'replenish' AND status = 'open' LIMIT 1`;
    const res = await run(env, env.admin, 'replenish.confirm', { taskId: t!.id, toLocationCode: 'P-01' });
    expect(res.done).toBe(true);
  });

  it('la clasificación ABC responde', async () => {
    const abc = await env.services.bus.registry.getQuery('view.abc');
    expect(abc).toBeTruthy();
  });
});
