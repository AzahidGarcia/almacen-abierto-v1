// Pruebas del bloque de control de inventario: motivos de ajuste, aprobación
// por valor en dos niveles, estados y retenciones con cuatro ojos, inventario
// físico congelado, programa ABC, conteos por evento, exactitud (IRA),
// traspasos entre almacenes, cambios administrativos y reabasto con excepciones.
// Cada proceso tiene su camino de error, no solo el feliz.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Actor } from '../src/core/types.js';
import { basicWarehouse, createTestEnv, ledgerMatchesBalances, makeUser, query, run, type TestEnv } from './helpers.js';

let env: TestEnv;
let sup: Actor;    // supervisión
let sup2: Actor;   // otra persona de supervisión
let boss: Actor;   // gerencia: puede aprobar nivel 2 (rol admin)
let op: Actor;
let op2: Actor;

const adj = (loc: string, sku: string, delta: number, extra: Record<string, unknown> = {}, wh = 'WH1') =>
  run(env, env.admin, 'inventory.adjust', { warehouseCode: wh, locationCode: loc, sku, delta, category: 'found', reasonCode: 'INICIAL', ...extra });

const qtyAt = async (loc: string, sku: string, status = 'available') => {
  const [r] = await env.sql<{ qty: number }[]>`SELECT coalesce(sum(b.qty),0)::float AS qty FROM wms.inventory_balance b
    JOIN wms.location l ON l.id = b.location_id JOIN wms.item it ON it.id = b.item_id
    WHERE l.code = ${loc} AND it.sku = ${sku} AND b.status = ${status}`;
  return r!.qty;
};

const approve = (actor: Actor, approvalId: string) =>
  run(env, { ...actor, mfaVerified: true }, 'approval.decide', { approvalId, decision: 'approve' });

beforeAll(async () => {
  env = await createTestEnv();
  await basicWarehouse(env, 'WH1');
  await basicWarehouse(env, 'WH2');
  const a = env.admin;
  await run(env, a, 'zone.create', { warehouseCode: 'WH1', code: 'PICK', name: 'Surtido', kind: 'pick' });
  await run(env, a, 'location.create', { warehouseCode: 'WH1', zoneCode: 'PICK', code: 'P-01', role: 'pick' });
  await run(env, a, 'location.create', { warehouseCode: 'WH1', zoneCode: 'PICK', code: 'P-02', role: 'pick' });
  await run(env, a, 'zone.create', { warehouseCode: 'WH1', code: 'FIS', name: 'Zona de inventario físico', kind: 'storage' });
  await run(env, a, 'location.create', { warehouseCode: 'WH1', zoneCode: 'FIS', code: 'F-01', role: 'storage' });
  await run(env, a, 'location.create', { warehouseCode: 'WH1', zoneCode: 'FIS', code: 'F-02', role: 'storage' });
  await run(env, a, 'location.create', { warehouseCode: 'WH1', zoneCode: 'STO', code: 'C-01', role: 'storage', maxUnits: 100 });
  await run(env, a, 'location.create', { warehouseCode: 'WH1', zoneCode: 'STO', code: 'C-02', role: 'storage', maxUnits: 100 });
  await run(env, a, 'partner.create', { kind: 'customer', code: 'CLI1', name: 'Cliente uno' });
  await run(env, a, 'item.create', { sku: 'TOR', description: 'Tornillo' });
  await run(env, a, 'item.create', { sku: 'FOCO', description: 'Foco LED' });
  await run(env, a, 'item.create', { sku: 'MED', description: 'Medicamento', lotControlled: true, expiryControlled: true });
  await run(env, a, 'item.create', { sku: 'CAJA', description: 'Caja de cartón' });
  sup = await makeUser(env, 'sup-a', ['supervisor']);
  sup2 = await makeUser(env, 'sup-b', ['supervisor']);
  boss = await makeUser(env, 'gerente', ['admin']);
  op = await makeUser(env, 'op-a', ['operator']);
  op2 = await makeUser(env, 'op-b', ['operator']);
  await adj('A-01-01-01', 'TOR', 50);
  await adj('A-01-01-02', 'FOCO', 20);
  await adj('A-01-02-01', 'MED', 30, { lotCode: 'M1', expiryDate: '2030-01-01' });
});
afterAll(async () => env?.close());

describe('motivos de ajuste y aprobación por valor', () => {
  it('el motivo del catálogo define categoría y dirección', async () => {
    await run(env, env.admin, 'inventory.reason_set', { code: 'ROBO', name: 'Robo o extravío', category: 'shrinkage', direction: 'out' });
    const res = await run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'TOR', delta: -2, reasonCode: 'ROBO' });
    expect(res.category).toBe('shrinkage');
    // Un motivo de salida no puede sumar.
    await expect(run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'TOR', delta: 2, reasonCode: 'ROBO' }))
      .rejects.toThrow(/solo resta/);
    // Sin catálogo hay que decir la categoría.
    await expect(run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'TOR', delta: 1, reasonCode: 'LIBRE' }))
      .rejects.toThrow(/categoría/);
  });

  it('un motivo puede exigir aprobación y el almacén puede exigir el catálogo', async () => {
    await run(env, env.admin, 'inventory.reason_set', { code: 'DONATIVO', name: 'Donación', category: 'operational', direction: 'out', requiresApproval: true });
    const out = await env.services.bus.execute(sup, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'TOR', delta: -1, reasonCode: 'DONATIVO' });
    expect(out.status).toBe('pending_approval');
    await run(env, env.admin, 'setting.set', { key: 'inventory.require_reason_catalog', scopeKind: 'warehouse', scopeCode: 'WH1', value: true });
    await expect(run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'TOR', delta: 1, category: 'found', reasonCode: 'INVENTADO' }))
      .rejects.toThrow(/no está en el catálogo/);
    await run(env, env.admin, 'setting.set', { key: 'inventory.require_reason_catalog', scopeKind: 'warehouse', scopeCode: 'WH1', value: false });
  });

  it('el valor del ajuste pide aprobación y arriba del nivel 2 solo aprueba gerencia', async () => {
    await run(env, env.admin, 'setting.set', { key: 'inventory.unit_cost', scopeKind: 'item', scopeCode: 'FOCO', value: 2000 });
    // 10 focos x 2000 = 20,000: pasa el umbral de valor (10,000) aunque son pocas unidades.
    const out = await env.services.bus.execute(sup, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'A-01-01-02', sku: 'FOCO', delta: -10, category: 'damage', reasonCode: 'ROTOS' });
    expect(out.status).toBe('pending_approval');
    const p1 = out as unknown as { approvalId: string; impact: { level: number } };
    expect(p1.impact.level).toBe(1);
    await approve(sup2, p1.approvalId);
    expect(await qtyAt('A-01-01-02', 'FOCO')).toBe(10);

    // 6 x 20,000 = 120,000: nivel 2. Otra supervisión no alcanza; gerencia sí.
    await run(env, env.admin, 'setting.set', { key: 'inventory.unit_cost', scopeKind: 'item', scopeCode: 'FOCO', value: 20000 });
    const big = await env.services.bus.execute(sup, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'A-01-01-02', sku: 'FOCO', delta: -6, category: 'shrinkage', reasonCode: 'MERMA' });
    const p2 = big as unknown as { approvalId: string; impact: { level: number } };
    expect(p2.impact.level).toBe(2);
    await expect(approve(sup2, p2.approvalId)).rejects.toThrow(/nivel 2/);
    const [still] = await env.sql`SELECT status FROM wms.approval_request WHERE id = ${p2.approvalId}`;
    expect(still!.status).toBe('pending');
    await approve(boss, p2.approvalId);
    expect(await qtyAt('A-01-01-02', 'FOCO')).toBe(4);
    await run(env, env.admin, 'setting.set', { key: 'inventory.unit_cost', scopeKind: 'item', scopeCode: 'FOCO', value: 10 });
  });

  it('un ajuste mal hecho se revierte y no cuenta como merma neta', async () => {
    const wrong = await run(env, sup, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'TOR', delta: -5, reasonCode: 'ROBO' });
    await run(env, sup, 'movement.correct', { movementId: wrong.movementId, reason: 'No era robo: estaba en otra ubicación' });
    const rep = await query(env, env.admin, 'view.adjustments', { warehouseCode: 'WH1' });
    const line = rep.lines.find((l: { id: number }) => l.id === wrong.movementId);
    expect(line.corrected).toBe(true);
    // Solo el ROBO de 2 del primer caso cuenta como merma real (y los 6 focos de nivel 2).
    expect(rep.netByCategory.shrinkage.units).toBe(-8);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });
});

describe('estados y retenciones', () => {
  it('cambio de estado con motivo; liberar lo hace otra persona', async () => {
    await run(env, sup, 'inventory.change_status', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'TOR', qty: 5, from: 'available', to: 'inspection', reason: 'Revisión de calidad' });
    expect(await qtyAt('A-01-01-01', 'TOR', 'inspection')).toBe(5);
    await expect(run(env, sup, 'inventory.change_status', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'TOR', qty: 5, from: 'inspection', to: 'available', reason: 'Liberado' }))
      .rejects.toThrow(/otra persona/);
    await run(env, sup2, 'inventory.change_status', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'TOR', qty: 5, from: 'inspection', to: 'available', reason: 'Liberado por calidad' });
    expect(await qtyAt('A-01-01-01', 'TOR', 'inspection')).toBe(0);
  });

  it('lo retenido por artículo no se asigna, ni lo que llega después; libera otra persona', async () => {
    const hold = await run(env, sup, 'inventory.hold_place', { kind: 'item', warehouseCode: 'WH1', sku: 'TOR', reasonCode: 'CALIDAD', reason: 'Reclamo de cliente por rosca' });
    expect(hold.stock.length).toBeGreaterThan(0);
    await adj('A-02-01-01', 'TOR', 7); // llega más después de la retención
    const order = await run(env, env.admin, 'order.create', { warehouseCode: 'WH1', orderNumber: 'R-1', customerCode: 'CLI1', lines: [{ sku: 'TOR', qty: 3 }] });
    const alloc = await run(env, env.admin, 'order.allocate', { orderId: order.id });
    expect(alloc.allocationIds).toEqual([]);
    expect(alloc.shortLines.length).toBe(1);
    // Quien retuvo no libera.
    await expect(run(env, sup, 'inventory.hold_release', { holdId: hold.holdId, note: 'Ya quedó revisado' })).rejects.toThrow(/otra persona/);
    await run(env, sup2, 'inventory.hold_release', { holdId: hold.holdId, note: 'Calidad liberó el artículo' });
    const again = await run(env, env.admin, 'order.allocate', { orderId: order.id });
    expect(again.allocationIds.length).toBeGreaterThan(0);
    const holds = await query(env, env.admin, 'view.holds', { warehouseCode: 'WH1', includeReleased: true });
    expect(holds.find((h: { id: string }) => h.id === hold.holdId).released_by_name).toBe('sup-b');
  });

  it('retención por ubicación y por lote (lot.hold) con aviso de lo ya asignado', async () => {
    const h = await run(env, sup, 'inventory.hold_place', { kind: 'location', warehouseCode: 'WH1', locationCode: 'A-01-02-01', reasonCode: 'DANO', reason: 'Rack golpeado, no usar' });
    const order = await run(env, env.admin, 'order.create', { warehouseCode: 'WH1', orderNumber: 'R-2', customerCode: 'CLI1', lines: [{ sku: 'MED', qty: 2 }] });
    expect((await run(env, env.admin, 'order.allocate', { orderId: order.id })).allocationIds).toEqual([]);
    await run(env, sup2, 'inventory.hold_release', { holdId: h.holdId, note: 'Rack reparado' });
    expect((await run(env, env.admin, 'order.allocate', { orderId: order.id })).allocationIds.length).toBe(1);
    // Retener el lote ya asignado avisa; no desasigna solo.
    const lot = await run(env, sup, 'lot.hold', { sku: 'MED', lotCode: 'M1', reason: 'Retiro sanitario del fabricante' });
    expect(lot.warning).toMatch(/ya estaban asignadas/);
    await expect(run(env, sup, 'lot.release', { sku: 'MED', lotCode: 'M1', note: 'Fin del retiro' })).rejects.toThrow(/otra persona/);
    const rel = await run(env, sup2, 'lot.release', { sku: 'MED', lotCode: 'M1', note: 'Fin del retiro' });
    expect(rel.holdsReleased).toBe(1);
    const [l] = await env.sql`SELECT on_hold FROM wms.lot WHERE lot_code = 'M1'`;
    expect(l!.on_hold).toBe(false);
  });
});

describe('inventario físico con ubicaciones congeladas', () => {
  it('no congela con trabajo abierto, congela, cuenta, aplica y descongela', async () => {
    await run(env, env.admin, 'setting.set', { key: 'count.recount_tolerance_units', scopeKind: 'org', value: 5 });
    await adj('F-01', 'CAJA', 10);
    await adj('F-02', 'CAJA', 4);
    // Trabajo abierto en la zona: consolidar F-02 en F-01.
    const task = await run(env, sup, 'inventory.consolidation_task', { warehouseCode: 'WH1', fromLocationCode: 'F-02', toLocationCode: 'F-01', sku: 'CAJA' });
    await expect(run(env, sup, 'count.physical_start', { warehouseCode: 'WH1', name: 'Físico FIS', zoneCodes: ['FIS'] })).rejects.toThrow(/trabajo abierto/);
    await run(env, sup, 'task.cancel', { taskId: task.taskId, reason: 'Se hará después del inventario' });
    const phys = await run(env, sup, 'count.physical_start', { warehouseCode: 'WH1', name: 'Físico FIS', zoneCodes: ['FIS'] });
    expect(phys).toMatchObject({ locations: 2, frozen: true });
    // Nada se mueve en ubicaciones congeladas.
    await expect(run(env, env.admin, 'inventory.move', { warehouseCode: 'WH1', fromLocationCode: 'F-01', toLocationCode: 'B-01-01-01', sku: 'CAJA', qty: 1 }))
      .rejects.toThrow(/congelada/);
    await expect(adj('F-02', 'CAJA', 1)).rejects.toThrow(/congelada/);
    // Un segundo físico sobre lo mismo no se permite.
    await expect(run(env, sup, 'count.physical_start', { warehouseCode: 'WH1', name: 'Otro', zoneCodes: ['FIS'] })).rejects.toThrow(/Ya hay un inventario físico/);
    const tasks = await env.sql`SELECT t.id, l.code FROM wms.task t JOIN wms.location l ON l.id = t.from_location_id WHERE t.group_id = ${phys.planId} ORDER BY l.code`;
    await run(env, op, 'count.submit', { taskId: tasks[0]!.id, lines: [{ sku: 'CAJA', qty: 10 }] });
    // Cerrar con ubicaciones sin contar pide confirmación.
    await expect(run(env, sup, 'count.plan_close', { planId: phys.planId, note: 'Fin' })).rejects.toThrow(/Faltan 1 ubicaciones/);
    await run(env, op2, 'count.submit', { taskId: tasks[1]!.id, lines: [{ sku: 'CAJA', qty: 4 }, { sku: 'TOR', qty: 1 }] }); // hallazgo de 1 TOR
    // Con diferencias pendientes no se cierra.
    await expect(run(env, sup, 'count.plan_close', { planId: phys.planId, note: 'Fin' })).rejects.toThrow(/diferencias por aplicar/);
    // El ajuste del propio plan sí pasa aunque esté congelado.
    await run(env, sup, 'count.apply_variances', { planId: phys.planId, note: 'Inventario físico' });
    expect(await qtyAt('F-02', 'TOR')).toBe(1);
    const closed = await run(env, sup, 'count.plan_close', { planId: phys.planId, note: 'Inventario físico terminado' });
    expect(closed.unfrozen).toBe(true);
    await run(env, env.admin, 'inventory.move', { warehouseCode: 'WH1', fromLocationCode: 'F-02', toLocationCode: 'F-01', sku: 'TOR', qty: 1 });
    await run(env, env.admin, 'setting.set', { key: 'count.recount_tolerance_units', scopeKind: 'org', value: 0 });
  });

  it('cancelar un físico descongela sin aplicar', async () => {
    const phys = await run(env, sup, 'count.physical_start', { warehouseCode: 'WH1', name: 'Físico cancelado', zoneCodes: ['FIS'] });
    const res = await run(env, sup, 'count.plan_cancel', { planId: phys.planId, reason: 'Se pospone por temporada alta' });
    expect(res.tasksCancelled).toBe(2);
    await run(env, env.admin, 'inventory.move', { warehouseCode: 'WH1', fromLocationCode: 'F-01', toLocationCode: 'F-02', sku: 'TOR', qty: 1 });
  });
});

describe('conteo cíclico: programa ABC, eventos, ciego o visible, aprobación y exactitud', () => {
  it('el programa genera los conteos del día una sola vez y respeta A ≤ B ≤ C', async () => {
    await expect(run(env, sup, 'count.program_set', { warehouseCode: 'WH1', name: 'ABC', aDays: 90, bDays: 30, cDays: 180 })).rejects.toThrow(/A ≤ B ≤ C/);
    await run(env, sup, 'count.program_set', { warehouseCode: 'WH1', name: 'ABC', aDays: 7, bDays: 30, cDays: 90, maxLocationsPerDay: 3 });
    const cal = await query(env, env.admin, 'view.count_calendar', { warehouseCode: 'WH1' });
    expect(cal.length).toBeGreaterThan(0);
    const gen = await run(env, sup, 'count.program_generate', { warehouseCode: 'WH1', date: '2027-06-01' });
    expect(gen.programs[0].tasks).toBe(3); // límite diario
    const again = await run(env, sup, 'count.program_generate', { warehouseCode: 'WH1', date: '2027-06-01' });
    expect(again.programs[0].alreadyGenerated).toBe(true);
  });

  it('conteo con cantidad a la vista muestra el sistema; ciego no', async () => {
    const plan = await run(env, sup, 'count.plan_create', { warehouseCode: 'WH1', name: 'Visible', by: 'locations', locationCodes: ['A-01-01-02'], blind: false });
    const [t] = await env.sql`SELECT id FROM wms.task WHERE group_id = ${plan.planId}`;
    const view = await query(env, op, 'view.count_task', { taskId: t!.id });
    expect(view.blind).toBe(false);
    expect(view.expected[0]).toMatchObject({ sku: 'FOCO', qty: 4 });
    const res = await run(env, op, 'count.submit', { taskId: t!.id, lines: [{ sku: 'FOCO', qty: 4 }] });
    expect(res.results[0]).toMatchObject({ system: 4, variance: 0 });
  });

  it('diferencia de nivel 2 en conteo: solo gerencia aprueba; también se puede rechazar con reconteo', async () => {
    await run(env, env.admin, 'setting.set', { key: 'inventory.unit_cost', scopeKind: 'item', scopeCode: 'MED', value: 5000 });
    await run(env, env.admin, 'setting.set', { key: 'count.recount_tolerance_units', scopeKind: 'org', value: 100 });
    const plan = await run(env, sup, 'count.plan_create', { warehouseCode: 'WH1', name: 'Medicamento', by: 'items', skus: ['MED'] });
    const [t] = await env.sql`SELECT id FROM wms.task WHERE group_id = ${plan.planId}`;
    await run(env, op, 'count.submit', { taskId: t!.id, lines: [{ sku: 'MED', lotCode: 'M1', qty: 0 }] }); // faltan 30 x 5000 = 150,000
    const review = await query(env, sup, 'view.count_review', { warehouseCode: 'WH1' });
    const row = review.find((x: { plan_id: string }) => x.plan_id === plan.planId);
    expect(row.variance_value).toBe(-150000);
    const out = await env.services.bus.execute(sup, 'count.apply_variances', { planId: plan.planId, note: 'Faltante' });
    expect((out as unknown as { impact: { level: number } }).impact.level).toBe(2);
    await expect(approve(sup2, (out as { approvalId: string }).approvalId)).rejects.toThrow(/nivel 2/);
    // Supervisión decide rechazar y pedir reconteo (apareció en otro rack).
    const rej = await run(env, sup2, 'count.reject_variances', { planId: plan.planId, resultIds: [row.id], note: 'Estaba en el rack de al lado', recount: true });
    expect(rej.recountTasks).toBe(1);
    expect(await qtyAt('A-01-02-01', 'MED')).toBe(30);
    await run(env, env.admin, 'setting.set', { key: 'count.recount_tolerance_units', scopeKind: 'org', value: 0 });
  });

  it('conteo por evento: manual sin duplicar, ubicación vacía al mover y evento apagado', async () => {
    const first = await run(env, sup, 'count.trigger', { warehouseCode: 'WH1', locationCode: 'B-02-01-01', event: 'manual', note: 'Cliente reporta faltante' });
    expect(first.created).toBe(true);
    const dup = await run(env, sup, 'count.trigger', { warehouseCode: 'WH1', locationCode: 'B-02-01-01' });
    expect(dup).toMatchObject({ created: false, reason: 'already_open' });
    // Se vacía una ubicación: el barrido pide contarla.
    await adj('B-02-02-01', 'TOR', 3);
    await run(env, env.admin, 'inventory.move', { warehouseCode: 'WH1', fromLocationCode: 'B-02-02-01', toLocationCode: 'B-02-02-02', sku: 'TOR', qty: 3 });
    const scan = await run(env, sup, 'count.scan_triggers', { warehouseCode: 'WH1' });
    expect(scan.created).toContainEqual({ location: 'B-02-02-01', event: 'zero_balance' });
    // Con el evento apagado no se crea.
    await run(env, env.admin, 'setting.set', { key: 'count.event_triggers', scopeKind: 'warehouse', scopeCode: 'WH1', value: ['pick_variance'] });
    const off = await run(env, sup, 'count.trigger', { warehouseCode: 'WH1', locationCode: 'B-01-02-02', event: 'zero_balance' });
    expect(off).toMatchObject({ created: false, reason: 'disabled' });
    await run(env, env.admin, 'setting.clear', { key: 'count.event_triggers', scopeKind: 'warehouse', scopeCode: 'WH1' });
  });

  it('un conteo suelto (como el de un faltante en surtido) se puede registrar', async () => {
    // Así lo crea pick.short: sin plan.
    const [loc] = await env.sql`SELECT id, warehouse_id FROM wms.location WHERE code = 'A-01-01-02' AND warehouse_id = (SELECT id FROM wms.warehouse WHERE code = 'WH1')`;
    const [t] = await env.owner`INSERT INTO wms.task (org_id, warehouse_id, kind, priority, from_location_id, payload)
      VALUES (${env.orgId}, ${loc!.warehouse_id}, 'count', 10, ${loc!.id}, ${env.owner.json({ attempt: 2, blind: true, reason: 'Faltante en surtido' })}) RETURNING id`;
    const res = await run(env, op, 'count.submit', { taskId: t!.id, lines: [{ sku: 'FOCO', qty: 4 }] });
    expect(res.results[0].status).toBe('matched');
    const [task] = await env.sql`SELECT p.kind FROM wms.task t JOIN wms.count_plan p ON p.id = t.group_id WHERE t.id = ${t!.id}`;
    expect(task!.kind).toBe('event');
  });

  it('el reconteo por la misma persona se puede permitir por ajuste', async () => {
    await run(env, env.admin, 'setting.set', { key: 'count.recount_by_other_person', scopeKind: 'org', value: false });
    const plan = await run(env, sup, 'count.plan_create', { warehouseCode: 'WH1', name: 'Reconteo propio', by: 'locations', locationCodes: ['A-01-01-02'] });
    const [t] = await env.sql`SELECT id FROM wms.task WHERE group_id = ${plan.planId}`;
    expect((await run(env, op, 'count.submit', { taskId: t!.id, lines: [{ sku: 'FOCO', qty: 9 }] })).recountRequested).toBe(true);
    const [rc] = await env.sql`SELECT id FROM wms.task WHERE group_id = ${plan.planId} AND status = 'open'`;
    await run(env, op, 'count.submit', { taskId: rc!.id, lines: [{ sku: 'FOCO', qty: 4 }] });
    await run(env, env.admin, 'setting.set', { key: 'count.recount_by_other_person', scopeKind: 'org', value: true });
  });

  it('reporte de exactitud (IRA) por zona y por persona', async () => {
    const byZone = await query(env, sup, 'view.count_accuracy', { warehouseCode: 'WH1', groupBy: 'zone' });
    expect(byZone.length).toBeGreaterThan(0);
    for (const g of byZone) {
      expect(g.iraPct).toBeGreaterThanOrEqual(0);
      expect(g.iraPct).toBeLessThanOrEqual(100);
    }
    const byCounter = await query(env, sup, 'view.count_accuracy', { warehouseCode: 'WH1', groupBy: 'counter' });
    expect(byCounter.map((g: { group: string }) => g.group)).toContain('op-a');
  });
});

describe('traspasos entre almacenes', () => {
  it('envío, tránsito visible, recepción con dañado y sobrante, y cierre con pérdida aprobada', async () => {
    await adj('B-01-01-01', 'CAJA', 40);
    const tr = await run(env, sup, 'inventory.transfer_create', {
      number: 'TR-100', fromWarehouseCode: 'WH1', toWarehouseCode: 'WH2', lines: [{ sku: 'CAJA', qty: 30 }, { sku: 'MED', qty: 5, lotCode: 'M1' }],
    });
    // Recibir antes de enviar no se puede.
    await expect(run(env, sup, 'inventory.transfer_receipt_start', { transferNumber: 'TR-100' })).rejects.toThrow(/todavía no se envía/);
    await run(env, sup, 'inventory.transfer_ship', { transferId: tr.transferId, lines: [{ lineNo: 1, fromLocationCode: 'B-01-01-01', qty: 30 }, { lineNo: 2, fromLocationCode: 'A-01-02-01' }] });
    await expect(run(env, sup, 'inventory.transfer_ship', { transferId: tr.transferId, lines: [{ lineNo: 1, fromLocationCode: 'B-01-01-01', qty: 1 }] }))
      .rejects.toThrow(/ya se envió completa/);
    // En tránsito: visible en el almacén origen con el LPN del traspaso.
    const inv = await query(env, env.admin, 'view.inventory', { warehouseCode: 'WH1', locationCode: 'TRANSITO' });
    expect(inv.find((r: { sku: string }) => r.sku === 'CAJA')).toMatchObject({ qty: 30, lpn_code: 'TR-TR-100' });
    const list = await query(env, env.admin, 'view.transfers', { warehouseCode: 'WH2' });
    expect(list[0]).toMatchObject({ number: 'TR-100', in_transit: 35, status: 'in_transit' });

    // Recepción en destino (operador desde RF).
    const start = await run(env, op, 'inventory.transfer_receipt_start', { transferNumber: 'TR-100' });
    await run(env, op, 'inventory.transfer_receive', { transferId: start.transferId, sku: 'CAJA', qty: 25, toLocationCode: 'REC-01' });
    await run(env, op, 'inventory.transfer_receive', { transferId: start.transferId, sku: 'CAJA', qty: 2, toLocationCode: 'REC-01', condition: 'damaged' });
    const over = await run(env, op, 'inventory.transfer_receive', { transferId: start.transferId, sku: 'MED', lotCode: 'M1', qty: 6, toLocationCode: 'REC-01' });
    expect(over.overQty).toBe(1);
    // El sobrante pide contar la ubicación de origen (probable error de captura allá).
    const [cnt] = await env.sql`SELECT t.payload->>'reason' AS reason FROM wms.task t JOIN wms.location l ON l.id = t.from_location_id
      WHERE t.kind = 'count' AND l.code = 'A-01-02-01' AND t.status = 'open' AND t.warehouse_id = (SELECT id FROM wms.warehouse WHERE code = 'WH1')`;
    expect(cnt).toBeTruthy();
    await expect(run(env, op, 'inventory.transfer_receive', { transferId: start.transferId, sku: 'TOR', qty: 1, toLocationCode: 'REC-01' }))
      .rejects.toThrow(/no viene en el traspaso/);
    expect(await qtyAt('REC-01', 'CAJA', 'damaged')).toBe(2);

    // Faltan 3 cajas: perderlas en tránsito vale más que el umbral -> aprobación.
    await run(env, env.admin, 'setting.set', { key: 'inventory.unit_cost', scopeKind: 'item', scopeCode: 'CAJA', value: 5000 });
    const close = await env.services.bus.execute(sup, 'inventory.transfer_close', { transferId: tr.transferId, note: 'Transportista reconoce faltante' });
    expect(close.status).toBe('pending_approval');
    const res = await approve(sup2, (close as { approvalId: string }).approvalId);
    const summary = res.result.summary;
    expect(summary[0]).toMatchObject({ sku: 'CAJA', shipped: 30, received: 25, damaged: 2, lost: 3 });
    expect(summary[1]).toMatchObject({ sku: 'MED', over: 1 });
    const [lost] = await env.sql`SELECT category FROM wms.inventory_movement WHERE reason_code = 'PERDIDA_TRANSITO'`;
    expect(lost!.category).toBe('shrinkage');
    expect(await qtyAt('TRANSITO', 'CAJA')).toBe(0);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
    await run(env, env.admin, 'setting.set', { key: 'inventory.unit_cost', scopeKind: 'item', scopeCode: 'CAJA', value: 1 });
  });

  it('lo que no llegó puede regresar a origen; cancelar solo antes de enviar', async () => {
    const tr = await run(env, sup, 'inventory.transfer_create', { number: 'TR-101', fromWarehouseCode: 'WH1', toWarehouseCode: 'WH2', lines: [{ sku: 'CAJA', qty: 5 }] });
    await run(env, sup, 'inventory.transfer_ship', { transferId: tr.transferId, lines: [{ lineNo: 1, fromLocationCode: 'B-01-01-01' }] });
    await expect(run(env, sup, 'inventory.transfer_cancel', { transferId: tr.transferId, reason: 'Ya no se necesita' })).rejects.toThrow(/no se ha enviado/);
    await expect(run(env, sup, 'inventory.transfer_close', { transferId: tr.transferId, shortResolution: 'return_to_origin', note: 'Camión regresó' }))
      .rejects.toThrow(/ubicación del almacén origen/);
    const res = await run(env, sup, 'inventory.transfer_close', { transferId: tr.transferId, shortResolution: 'return_to_origin', returnLocationCode: 'B-01-01-01', note: 'Camión regresó' });
    expect(res.summary[0]).toMatchObject({ returned: 5, lost: 0 });
    expect(await qtyAt('B-01-01-01', 'CAJA')).toBe(10);
    const tr2 = await run(env, sup, 'inventory.transfer_create', { number: 'TR-102', fromWarehouseCode: 'WH1', toWarehouseCode: 'WH2', lines: [{ sku: 'CAJA', qty: 1 }] });
    await run(env, sup, 'inventory.transfer_cancel', { transferId: tr2.transferId, reason: 'Se capturó por error' });
  });
});

describe('cambios administrativos', () => {
  it('cambio de dueño (3PL) con aprobación y catálogo del nuevo dueño', async () => {
    await run(env, env.admin, 'owner.create', { code: 'CLIB', name: 'Cliente B' });
    const input = { warehouseCode: 'WH1', locationCode: 'A-01-01-02', sku: 'FOCO', qty: 2, fromOwnerCode: 'DEMO', toOwnerCode: 'CLIB', reason: 'Venta entre clientes' };
    const out = await env.services.bus.execute(sup, 'inventory.owner_change', input);
    expect(out.status).toBe('pending_approval');
    // El nuevo dueño no tiene el artículo: falla al aprobar y la solicitud sigue pendiente.
    await expect(approve(sup2, (out as { approvalId: string }).approvalId)).rejects.toThrow(/no tiene el artículo/);
    await run(env, env.admin, 'item.create', { sku: 'FOCO', description: 'Foco LED', ownerCode: 'CLIB' });
    await approve(sup2, (out as { approvalId: string }).approvalId);
    const rows = await env.sql`SELECT o.code, b.qty::float FROM wms.inventory_balance b JOIN wms.owner o ON o.id = b.owner_id
      JOIN wms.location l ON l.id = b.location_id WHERE l.code = 'A-01-01-02' AND b.qty > 0 ORDER BY o.code`;
    expect(rows).toEqual([{ code: 'CLIB', qty: 2 }, { code: 'DEMO', qty: 2 }]);
  });

  it('corrige la caducidad de un lote con antes y después en auditoría', async () => {
    await expect(run(env, sup, 'inventory.lot_update', { sku: 'MED', lotCode: 'M1', expiryDate: null, reason: 'Se borró' })).rejects.toThrow(/no puede quedar sin fecha/);
    const res = await run(env, sup, 'inventory.lot_update', { sku: 'MED', lotCode: 'M1', expiryDate: '2029-06-30', reason: 'Se capturó mal la caducidad' });
    expect(res.before.expiryDate).toBe('2030-01-01');
    expect(res.after.expiryDate).toBe('2029-06-30');
    const [a] = await env.sql`SELECT before, after FROM wms.audit_log WHERE action = 'inventory.lot_update' ORDER BY id DESC LIMIT 1`;
    expect((a!.before as { expiryDate: string }).expiryDate).toBe('2030-01-01');
  });

  it('dividir, unir y re-etiquetar LPN', async () => {
    // Paletizar: inventario suelto de C-01 a la tarima PAL-1.
    await adj('C-01', 'CAJA', 20);
    await run(env, sup, 'inventory.lpn_split', { warehouseCode: 'WH1', fromLocationCode: 'C-01', toLpnCode: 'PAL-1', sku: 'CAJA', qty: 20 });
    await run(env, sup, 'inventory.lpn_split', { warehouseCode: 'WH1', fromLpnCode: 'PAL-1', toLpnCode: 'PAL-2', sku: 'CAJA', qty: 8 });
    await expect(run(env, sup, 'inventory.lpn_split', { warehouseCode: 'WH1', fromLpnCode: 'PAL-1', toLpnCode: 'PAL-2', sku: 'TOR', qty: 1 })).rejects.toThrow(/no tiene TOR/);
    await run(env, sup, 'inventory.lpn_merge', { warehouseCode: 'WH1', fromLpnCode: 'PAL-2', toLpnCode: 'PAL-1' });
    await expect(run(env, sup, 'inventory.lpn_relabel', { warehouseCode: 'WH1', lpnCode: 'PAL-1', newLpnCode: 'PAL-2', reason: 'Etiqueta rota' })).rejects.toThrow(/ya se usó/); // PAL-2 se anuló al unirse: una etiqueta no se reutiliza
    await run(env, sup, 'inventory.lpn_relabel', { warehouseCode: 'WH1', lpnCode: 'PAL-1', newLpnCode: 'PAL-9', reason: 'Etiqueta rota' });
    const inv = await query(env, env.admin, 'view.inventory', { warehouseCode: 'WH1', locationCode: 'C-01' });
    expect(inv.find((r: { lpn_code: string | null }) => r.lpn_code === 'PAL-9').qty).toBe(20);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });

  it('sugiere consolidar ubicaciones medio vacías y crea la tarea', async () => {
    await adj('C-02', 'TOR', 10);
    await adj('B-02-01-02', 'TOR', 30);
    const sug = await query(env, sup, 'view.consolidation', { warehouseCode: 'WH1' });
    const s = sug.find((x: { from_location: string }) => x.from_location === 'C-02');
    expect(s).toMatchObject({ sku: 'TOR', qty: 10, from_fill_pct: 10 });
    const task = await run(env, sup, 'inventory.consolidation_task', { warehouseCode: 'WH1', fromLocationCode: s.from_location, toLocationCode: s.to_location, sku: 'TOR' });
    const done = await run(env, op, 'replenish.confirm', { taskId: task.taskId, toLocationCode: s.to_location });
    expect(done.done).toBe(true);
    expect(await qtyAt('C-02', 'TOR')).toBe(0);
  });
});

describe('reabasto con excepciones', () => {
  it('urgente al quedar vacío, por caja completa, sin origen y faltante en el origen', async () => {
    await adj('B-01-02-01', 'CAJA', 50);
    await adj('B-01-02-02', 'CAJA', 50);
    await run(env, sup, 'replenish.rule_set', { warehouseCode: 'WH1', locationCode: 'P-01', sku: 'CAJA', minQty: 5, maxQty: 25, caseQty: 12 });
    const gen = await run(env, sup, 'replenish.generate', { warehouseCode: 'WH1' });
    expect(gen.tasksCreated).toBeGreaterThan(0);
    const tasks = await env.sql`SELECT id, qty::float, priority FROM wms.task t WHERE kind = 'replenish' AND status = 'open'
      AND to_location_id = (SELECT id FROM wms.location WHERE code = 'P-01')`;
    // 25 se redondea a 3 cajas de 12 = 36, y sale urgente porque estaba vacía.
    expect(tasks.reduce((s, t) => s + t.qty, 0)).toBe(36);
    expect(tasks.every((t) => t.priority === 5)).toBe(true);
    // El origen no tenía lo que decía: se toma lo que hay, se cuenta el origen y se busca otro origen.
    const t = tasks[0]!;
    const short = await run(env, op, 'replenish.short', { taskId: t.id, foundQty: 0, reason: 'Hueco vacío' });
    expect(short.countTaskId).toBeTruthy();
    expect(short.missing).toBe(t.qty);
    // Sin origen: un artículo sin existencias en almacenaje.
    await run(env, env.admin, 'item.create', { sku: 'VELA', description: 'Vela aromática' });
    await run(env, sup, 'replenish.rule_set', { warehouseCode: 'WH1', locationCode: 'P-02', sku: 'VELA', minQty: 1, maxQty: 5 });
    const none = await run(env, sup, 'replenish.generate', { warehouseCode: 'WH1' });
    expect(none.noSource).toContainEqual({ location: 'P-02', sku: 'VELA', missing: 5 });
    const [ev] = await env.sql`SELECT payload FROM wms.outbox_event WHERE event_type = 'replenish.no_source' ORDER BY id DESC LIMIT 1`;
    expect(ev).toBeTruthy();
    // Urgente a pedido para una ubicación con regla.
    const urg = await run(env, sup, 'replenish.urgent', { warehouseCode: 'WH1', locationCode: 'P-02' });
    expect(urg.noSource.length).toBe(1);
    await expect(run(env, sup, 'replenish.urgent', { warehouseCode: 'WH1', locationCode: 'C-01' })).rejects.toThrow(/no tiene regla/);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });
});
