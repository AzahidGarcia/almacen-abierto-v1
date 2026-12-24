// Pruebas del bloque de surtido y empaque: métodos (unidad de medida,
// cluster, relevo por zona, sin ola), excepciones de piso (sobre-surtido,
// otro lote, ubicación vacía, dañado, ubicación alterna, sustituto, deshacer,
// tarea soltada a medias, pedido cancelado mientras se surte), decisión ante
// faltante, plantillas y vista previa de ola, reabasto previo, cancelar ola y
// empaque (sugerencia de caja, peso, desempaque, reempaque, tarimas, cierre
// ciego y lista de empaque). Al final el libro debe cuadrar con los saldos.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { systemActor } from '../src/core/authz.js';
import { cartonize } from '../src/modules/packing.js';
import type { Actor } from '../src/core/types.js';
import { basicWarehouse, createTestEnv, ledgerMatchesBalances, makeUser, query, run, type TestEnv } from './helpers.js';

let env: TestEnv;
let sys: Actor;
let op: Actor;
let op2: Actor;

/** Pone inventario inicial (como sistema, para no topar el límite de acciones destructivas). */
const stock = (loc: string, sku: string, qty: number, extra = {}) =>
  run(env, sys, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: loc, sku, delta: qty, category: 'found', reasonCode: 'INICIAL', ...extra });
const setting = (key: string, value: unknown, scopeKind = 'org', scopeCode?: string) =>
  run(env, env.admin, 'setting.set', { key, scopeKind, scopeCode, value });
const order = (orderNumber: string, lines: { sku: string; qty: number }[], extra = {}) =>
  run(env, env.admin, 'order.create', { warehouseCode: 'WH1', orderNumber, lines, ...extra });
const releaseOrders = (orderNumbers: string[]) =>
  run(env, env.admin, 'order.release', { warehouseCode: 'WH1', stagingLocationCode: 'PACK-01', orderNumbers });

type TaskInfo = { id: string; loc: string; sku: string; qty: number; done_qty: number; lot_code: string | null; payload: any; status: string };
/** Tareas de surtido activas de un pedido (o de una ola), en orden. */
async function tasksOf(p: { orderId?: string; waveId?: string }): Promise<TaskInfo[]> {
  return env.sql<TaskInfo[]>`
    SELECT DISTINCT t.id, l.code AS loc, it.sku, t.qty::float, t.done_qty::float, lot.lot_code, t.payload, t.status, t.sequence
    FROM wms.task t JOIN wms.location l ON l.id = t.from_location_id JOIN wms.item it ON it.id = t.item_id LEFT JOIN wms.lot lot ON lot.id = t.lot_id
    LEFT JOIN wms.allocation a ON a.pick_task_id = t.id LEFT JOIN wms.order_line ol ON ol.id = a.order_line_id
    WHERE t.kind = 'pick' AND t.status IN ('open','assigned','in_progress')
      AND (${p.orderId ?? null}::uuid IS NULL OR ol.order_id = ${p.orderId ?? null})
      AND (${p.waveId ?? null}::uuid IS NULL OR t.group_id = ${p.waveId ?? null})
    ORDER BY t.sequence`;
}
const pick = (actor: Actor, t: TaskInfo, extra = {}) =>
  run(env, actor, 'pick.confirm', { taskId: t.id, locationCode: t.loc, sku: t.sku, qty: t.qty - t.done_qty, lotCode: t.lot_code ?? undefined, ...extra });
async function balance(loc: string, sku: string, status = 'available') {
  const [b] = await env.sql<{ qty: number; allocated: number }[]>`
    SELECT coalesce(sum(b.qty),0)::float AS qty, coalesce(sum(b.allocated_qty),0)::float AS allocated FROM wms.inventory_balance b
    JOIN wms.location l ON l.id = b.location_id JOIN wms.item i ON i.id = b.item_id WHERE l.code = ${loc} AND i.sku = ${sku} AND b.status = ${status}`;
  return b!;
}
async function line(orderId: string, lineNo = 1) {
  const [l] = await env.sql`SELECT * FROM wms.order_line WHERE order_id = ${orderId} AND line_no = ${lineNo}`;
  return l as any;
}
const orderStatus = async (id: string) => (await env.sql`SELECT status FROM wms.outbound_order WHERE id = ${id}`)[0]!.status;

beforeAll(async () => {
  env = await createTestEnv();
  sys = systemActor(env.orgId);
  await basicWarehouse(env, 'WH1');
  const a = env.admin;
  // Zona de surtido (PIC) y zona fría (FRI) con ubicaciones de surtido.
  await run(env, a, 'zone.create', { warehouseCode: 'WH1', code: 'PIC', name: 'Surtido', kind: 'pick' });
  await run(env, a, 'zone.create', { warehouseCode: 'WH1', code: 'FRI', name: 'Frío', kind: 'cold' });
  for (let n = 1; n <= 12; n++) {
    await run(env, a, 'location.create', { warehouseCode: 'WH1', zoneCode: 'PIC', code: `P-${String(n).padStart(2, '0')}`, role: 'pick', pickSequence: n });
  }
  await run(env, a, 'location.create', { warehouseCode: 'WH1', zoneCode: 'FRI', code: 'F-01', role: 'pick' });
  for (const c of ['CLI1', 'CLI2', 'CLI3', 'CLI4', 'CLI5']) await run(env, a, 'partner.create', { kind: 'customer', code: c, name: `Cliente ${c}` });
  await setting('inventory.adjust_approval_threshold_units', 100000);
  await setting('outbound.allocation_strategy', 'FEFO');
  op = await makeUser(env, 'surtidor1', ['operator']);
  op2 = await makeUser(env, 'surtidor2', ['operator']);
});
afterAll(async () => env?.close());

describe('métodos de surtido', () => {
  it('por unidad de medida: tarima y caja completas de almacenaje, piezas sueltas de surtido', async () => {
    await run(env, env.admin, 'item.create', { sku: 'PAPEL', description: 'Papel', uoms: [{ uom: 'TARIMA', factor: 40 }, { uom: 'CAJA', factor: 10 }] });
    await stock('A-01-01-01', 'PAPEL', 80);
    await stock('P-01', 'PAPEL', 15);
    await setting('outbound.pick_by_uom', true, 'item', 'PAPEL');
    const o = await order('UOM-1', [{ sku: 'PAPEL', qty: 53 }]);
    const res = await run(env, env.admin, 'order.allocate', { orderId: o.id });
    expect(res.shortLines).toEqual([]);
    const allocs = await env.sql`SELECT a.pick_uom, a.qty::float, l.code FROM wms.allocation a JOIN wms.location l ON l.id = a.location_id
                                 JOIN wms.order_line ol ON ol.id = a.order_line_id WHERE ol.order_id = ${o.id} ORDER BY a.qty DESC`;
    expect(allocs).toEqual([
      { pick_uom: 'TARIMA', qty: 40, code: 'A-01-01-01' },
      { pick_uom: 'CAJA', qty: 10, code: 'A-01-01-01' },
      { pick_uom: 'PZA', qty: 3, code: 'P-01' },
    ]);
    await releaseOrders(['UOM-1']);
    const tasks = await tasksOf({ orderId: o.id });
    expect(tasks.find((t) => t.payload.uom === 'TARIMA')!.payload.uomQty).toBe(1);
  });

  it('cluster: varios pedidos en un carrito, un contenedor por pedido, y el sistema dice en cuál va cada pieza', async () => {
    await run(env, env.admin, 'item.create', { sku: 'CL-A', description: 'Cluster A' });
    await stock('P-02', 'CL-A', 20);
    const ids = [];
    for (const n of [1, 2, 3]) ids.push((await order(`CL-${n}`, [{ sku: 'CL-A', qty: 2 }])).id);
    const wave = await run(env, env.admin, 'wave.plan', { warehouseCode: 'WH1', stagingLocationCode: 'PACK-01', pickMethod: 'cluster', clusterSize: 2, orderNumbers: ['CL-1', 'CL-2', 'CL-3'] });
    await run(env, env.admin, 'wave.release', { waveId: wave.waveId });
    const tasks = await tasksOf({ waveId: wave.waveId });
    expect(tasks.length).toBe(3);
    expect(new Set(tasks.map((t) => t.payload.cart)).size).toBe(2); // 2 carritos de máximo 2 pedidos
    expect(new Set(tasks.map((t) => t.payload.containerCode)).size).toBe(3);
    // La terminal de mano ve el contenedor esperado y tiene la pantalla de surtido a carrito.
    const mine = await query(env, op, 'view.my_tasks', { warehouseCode: 'WH1', kind: 'pick' });
    expect(mine.find((x: { id: string }) => x.id === tasks[0]!.id).container_code).toBe(tasks[0]!.payload.containerCode);
    const flows = await query(env, op, 'view.rf_flows', { warehouseCode: 'WH1' });
    expect(flows.map((f: { id: string }) => f.id)).toEqual(expect.arrayContaining(['pick_cluster', 'pick_over', 'pick_empty', 'pick_damaged', 'pick_alternate', 'pick_substitute', 'pick_undo']));
    // Poner la pieza en el contenedor de otro pedido se rechaza.
    await expect(pick(op, tasks[0]!, { containerCode: tasks[1]!.payload.containerCode })).rejects.toThrow(/va en el contenedor/);
    for (const t of tasks) {
      const out = await pick(op, t, { containerCode: t.payload.containerCode });
      expect(out.putTo.containerCode).toBe(t.payload.containerCode);
    }
    // Lo surtido al contenedor queda empacado: el pedido pasa directo a empacado.
    for (const id of ids) expect(await orderStatus(id)).toBe('packed');
    const [box] = await env.sql`SELECT id FROM wms.container WHERE order_id = ${ids[0]} AND kind = 'tote'`;
    await run(env, op, 'pack.close', { containerId: box!.id });
    await run(env, env.admin, 'shipment.ship', { orderIds: [ids[0]] });
    expect(await orderStatus(ids[0]!)).toBe('shipped');
  });

  it('zona en relevo: el contenedor pasa de zona en zona y una zona espera a la anterior', async () => {
    await run(env, env.admin, 'item.create', { sku: 'ZP-F', description: 'Congelado' });
    await run(env, env.admin, 'item.create', { sku: 'ZP-P', description: 'Seco' });
    await stock('F-01', 'ZP-F', 5);
    await stock('P-03', 'ZP-P', 5);
    const o = await order('ZP-1', [{ sku: 'ZP-F', qty: 2 }, { sku: 'ZP-P', qty: 1 }]);
    const wave = await run(env, env.admin, 'wave.plan', { warehouseCode: 'WH1', stagingLocationCode: 'PACK-01', pickMethod: 'zone_pass', orderNumbers: ['ZP-1'] });
    await run(env, env.admin, 'wave.release', { waveId: wave.waveId });
    const tasks = await tasksOf({ waveId: wave.waveId });
    const fri = tasks.find((t) => t.payload.zone === 'FRI')!;
    const pic = tasks.find((t) => t.payload.zone === 'PIC')!;
    expect(fri.payload.containerCode).toBe(pic.payload.containerCode);
    await expect(pick(op2, pic)).rejects.toThrow(/sigue en la zona FRI/);
    expect((await pick(op, fri)).passTo).toBe('PIC');
    expect((await pick(op2, pic)).passTo).toBe('empaque');
    expect(await orderStatus(o.id)).toBe('packed');
  });

  it('sin ola: liberación continua por prioridad', async () => {
    await run(env, env.admin, 'item.create', { sku: 'WL', description: 'Sin ola' });
    await stock('P-12', 'WL', 10);
    await order('WL-BAJA', [{ sku: 'WL', qty: 1 }], { priority: 90 });
    const urgent = await order('WL-URGE', [{ sku: 'WL', qty: 1 }], { priority: 1 });
    const out = await run(env, env.admin, 'order.release', { warehouseCode: 'WH1', stagingLocationCode: 'PACK-01', orderNumbers: ['WL-BAJA', 'WL-URGE'], maxOrders: 1 });
    expect(out.orderNumbers).toEqual(['WL-URGE']); // primero el más prioritario
    expect((await tasksOf({ orderId: urgent.id })).length).toBe(1);
    // Un pedido liberado sin ola ya no entra a una ola.
    await expect(run(env, env.admin, 'wave.plan', { warehouseCode: 'WH1', stagingLocationCode: 'PACK-01', orderNumbers: ['WL-URGE'] })).rejects.toThrow(/No hay pedidos/);
  });
});

describe('excepciones de surtido', () => {
  it('sobre-surtido: sin tolerancia se rechaza; dentro de la tolerancia se confirma y el excedente regresa; si el cliente acepta, se queda en el pedido', async () => {
    await run(env, env.admin, 'item.create', { sku: 'OVR', description: 'Tornillo' });
    await stock('P-04', 'OVR', 30);
    const o = await order('OVR-1', [{ sku: 'OVR', qty: 10 }]);
    await releaseOrders(['OVR-1']);
    const [t] = await tasksOf({ orderId: o.id });
    await expect(pick(op, t!, { qty: 12 })).rejects.toThrow(/Solo faltan 10/);
    await setting('outbound.over_pick_tolerance_pct', 10, 'item', 'OVR');
    await expect(pick(op, t!, { qty: 12 })).rejects.toThrow(/tolerancia de sobre-surtido es 1/);
    await expect(pick(op, t!, { qty: 11 })).rejects.toThrow(/confirma el sobre-surtido/);
    const out = await pick(op, t!, { qty: 11, confirmOverPick: 'si' });
    expect(out.overPick).toMatchObject({ excess: 1, action: 'return_to_location' });
    expect((await balance('P-04', 'OVR')).qty).toBe(20); // el excedente se queda en la ubicación

    await setting('outbound.over_pick_excess', 'keep_if_customer_accepts', 'item', 'OVR');
    await run(env, env.admin, 'order.customer_policy_set', { customerCode: 'CLI2', acceptOverShipPct: 20 });
    const o2 = await order('OVR-2', [{ sku: 'OVR', qty: 10 }], { customerCode: 'CLI2' });
    await releaseOrders(['OVR-2']);
    const [t2] = await tasksOf({ orderId: o2.id });
    const kept = await pick(op, t2!, { qty: 11, confirmOverPick: true });
    expect(kept.overPick.action).toBe('kept_in_order');
    expect(await line(o2.id)).toMatchObject({ over_qty: 1, picked_qty: 11 });
    await run(env, env.admin, 'shipment.ship', { orderIds: [o2.id] });
    expect((await line(o2.id)).shipped_qty).toBe(11);
    expect((await balance('P-04', 'OVR')).qty).toBe(9);
  });

  it('lote distinto al asignado: se acepta si cumple FEFO y se rechaza si caduca después o no está permitido', async () => {
    await run(env, env.admin, 'item.create', { sku: 'LOTX', description: 'Yogur', lotControlled: true, expiryControlled: true });
    await stock('P-05', 'LOTX', 5, { lotCode: 'L-MEDIO', expiryDate: '2031-01-01' });
    const o = await order('LOT-1', [{ sku: 'LOTX', qty: 3 }]);
    await releaseOrders(['LOT-1']);
    await stock('P-05', 'LOTX', 5, { lotCode: 'L-PRONTO', expiryDate: '2030-03-01' });
    await stock('P-05', 'LOTX', 5, { lotCode: 'L-TARDE', expiryDate: '2032-01-01' });
    const [t] = await tasksOf({ orderId: o.id });
    expect(t!.lot_code).toBe('L-MEDIO');
    await expect(pick(op, t!, { lotCode: 'L-TARDE' })).rejects.toThrow(/caduca el 2032-01-01, después/);
    await expect(pick(op, t!, { lotCode: 'L-NOEXISTE' })).rejects.toThrow(/no existe/);
    await setting('outbound.allow_lot_swap', false, 'item', 'LOTX');
    await expect(pick(op, t!, { lotCode: 'L-PRONTO' })).rejects.toThrow(/El lote debe ser L-MEDIO/);
    await setting('outbound.allow_lot_swap', true, 'item', 'LOTX');
    const out = await pick(op, t!, { lotCode: 'L-PRONTO' });
    expect(out.swappedToTaskId).toBeTruthy();
    expect(out.done).toBe(true);
    const [orig] = await env.sql`SELECT status FROM wms.task WHERE id = ${t!.id}`;
    expect(orig!.status).toBe('cancelled');
    const b = await env.sql`SELECT lot.lot_code, b.qty::float, b.allocated_qty::float FROM wms.inventory_balance b JOIN wms.lot lot ON lot.id = b.lot_id
                            JOIN wms.location l ON l.id = b.location_id WHERE l.code = 'P-05' ORDER BY lot.lot_code`;
    expect(b).toEqual([
      { lot_code: 'L-MEDIO', qty: 5, allocated_qty: 0 },
      { lot_code: 'L-PRONTO', qty: 2, allocated_qty: 0 },
      { lot_code: 'L-TARDE', qty: 5, allocated_qty: 0 },
    ]);
    expect(await orderStatus(o.id)).toBe('picked');
  });

  it('ubicación vacía: crea conteo y reasigna esta tarea y las demás que apuntaban ahí', async () => {
    await run(env, env.admin, 'item.create', { sku: 'EMP', description: 'Vacío' });
    await stock('P-06', 'EMP', 4);
    await stock('A-02-01-01', 'EMP', 4);
    const o1 = await order('EMP-1', [{ sku: 'EMP', qty: 2 }]);
    const o2 = await order('EMP-2', [{ sku: 'EMP', qty: 2 }]);
    await releaseOrders(['EMP-1', 'EMP-2']);
    const [t1] = await tasksOf({ orderId: o1.id });
    expect(t1!.loc).toBe('P-06');
    await expect(run(env, op, 'pick.location_empty', { taskId: t1!.id, locationCode: 'A-02-01-01' })).rejects.toThrow(/Confirma vacía la ubicación de la tarea/);
    const out = await run(env, op, 'pick.location_empty', { taskId: t1!.id, locationCode: 'P-06' });
    expect(out.otherTasksReallocated).toBe(1);
    const [count] = await env.sql`SELECT count(*)::int AS n FROM wms.task t JOIN wms.location l ON l.id = t.from_location_id WHERE t.kind = 'count' AND l.code = 'P-06' AND t.status = 'open'`;
    expect(count!.n).toBe(1);
    for (const o of [o1, o2]) {
      const ts = await tasksOf({ orderId: o.id });
      expect(ts.map((t) => t.loc)).toEqual(['A-02-01-01']);
    }
    expect((await balance('P-06', 'EMP')).allocated).toBe(0);
  });

  it('artículo dañado en la ubicación: queda dañado en el mismo lugar y se reasigna lo que faltó', async () => {
    await run(env, env.admin, 'item.create', { sku: 'DMG', description: 'Frágil' });
    await stock('P-07', 'DMG', 3);
    await stock('A-02-01-02', 'DMG', 5);
    const o = await order('DMG-1', [{ sku: 'DMG', qty: 3 }]);
    await releaseOrders(['DMG-1']);
    const [t] = await tasksOf({ orderId: o.id });
    const out = await run(env, op, 'pick.damaged', { taskId: t!.id, locationCode: 'P-07', sku: 'DMG', damagedQty: 2, reason: 'Caja aplastada' });
    expect(out.damaged).toBe(2);
    expect((await balance('P-07', 'DMG', 'damaged')).qty).toBe(2);
    const ts = await tasksOf({ orderId: o.id });
    expect(ts.map((x) => [x.loc, x.qty - x.done_qty]).sort()).toEqual([['A-02-01-02', 2], ['P-07', 1]]);
    for (const x of ts) await pick(op, x);
    expect(await orderStatus(o.id)).toBe('picked');
  });

  it('surtir de una ubicación alterna con motivo', async () => {
    await run(env, env.admin, 'item.create', { sku: 'ALT', description: 'Alterno' });
    await stock('P-08', 'ALT', 5);
    await stock('A-02-02-01', 'ALT', 5);
    const o = await order('ALT-1', [{ sku: 'ALT', qty: 4 }]);
    await releaseOrders(['ALT-1']);
    const [t] = await tasksOf({ orderId: o.id });
    await expect(run(env, op, 'pick.from_alternate', { taskId: t!.id, locationCode: 'P-08', sku: 'ALT', qty: 4, reason: 'Pasillo bloqueado' })).rejects.toThrow(/ubicación asignada/);
    await run(env, op, 'pick.from_alternate', { taskId: t!.id, locationCode: 'A-02-02-01', sku: 'ALT', qty: 4, reason: 'Pasillo bloqueado' });
    expect(await balance('P-08', 'ALT')).toEqual({ qty: 5, allocated: 0 });
    expect(await balance('A-02-02-01', 'ALT')).toEqual({ qty: 1, allocated: 0 });
    expect(await orderStatus(o.id)).toBe('picked');
  });

  it('sustitución: solo con regla registrada y si dueño y cliente lo permiten; queda en una línea ligada', async () => {
    await run(env, env.admin, 'item.create', { sku: 'SUB-O', description: 'Refresco lata' });
    await run(env, env.admin, 'item.create', { sku: 'SUB-S', description: 'Refresco lata edición especial' });
    await stock('P-09', 'SUB-O', 3);
    await stock('P-10', 'SUB-S', 5);
    const o = await order('SUB-1', [{ sku: 'SUB-O', qty: 3 }], { customerCode: 'CLI3' });
    await releaseOrders(['SUB-1']);
    const [t] = await tasksOf({ orderId: o.id });
    const sub = { taskId: t!.id, locationCode: 'P-10', sku: 'SUB-S', qty: 2, reason: 'Original maltratado' };
    await expect(run(env, op, 'pick.substitute', sub)).rejects.toThrow(/no permite sustitutos/);
    await setting('outbound.allow_substitution', true);
    await expect(run(env, op, 'pick.substitute', sub)).rejects.toThrow(/no está registrado/);
    await run(env, env.admin, 'order.substitute_set', { sku: 'SUB-O', substituteSku: 'SUB-S' });
    await run(env, env.admin, 'order.customer_policy_set', { customerCode: 'CLI3', allowSubstitution: false });
    await expect(run(env, op, 'pick.substitute', sub)).rejects.toThrow(/no acepta sustitutos/);
    await run(env, env.admin, 'order.customer_policy_set', { customerCode: 'CLI3', allowSubstitution: true });
    const out = await run(env, op, 'pick.substitute', sub);
    expect(out).toMatchObject({ substituteLineNo: 2, picked: 2, covers: 2 });
    expect(await line(o.id, 1)).toMatchObject({ substituted_qty: 2, allocated_qty: 1 });
    const l2 = await line(o.id, 2);
    expect(l2.substitute_for_line_id).toBe((await line(o.id, 1)).id);
    expect(l2.picked_qty).toBe(2);
    const [rest] = await tasksOf({ orderId: o.id });
    expect(rest!.qty - rest!.done_qty).toBe(1);
    await pick(op, rest!);
    expect(await orderStatus(o.id)).toBe('picked');
    expect((await balance('P-09', 'SUB-O')).allocated).toBe(0);
  });

  it('deshacer un surtido: regresa con movimiento de reversa auditado y no deja deshacer lo ya empacado', async () => {
    await run(env, env.admin, 'item.create', { sku: 'UND', description: 'Deshacer' });
    await stock('B-01-01-01', 'UND', 5);
    const o = await order('UND-1', [{ sku: 'UND', qty: 3 }]);
    await releaseOrders(['UND-1']);
    const [t] = await tasksOf({ orderId: o.id });
    await pick(op, t!);
    await expect(run(env, op2, 'pick.undo', { taskId: t!.id, qty: 2, reason: 'Tomé de más' })).rejects.toThrow(/otra persona/);
    const out = await run(env, op, 'pick.undo', { taskId: t!.id, qty: 2, reason: 'Tomé el artículo equivocado' });
    expect(out.movements.length).toBe(1);
    const [mv] = await env.sql`SELECT category, reason_code, movement_type FROM wms.inventory_movement WHERE id = ${out.movements[0]}`;
    expect(mv).toMatchObject({ category: 'human_error', reason_code: 'PICK_UNDO', movement_type: 'move' });
    expect(await balance('B-01-01-01', 'UND')).toEqual({ qty: 4, allocated: 2 }); // regresa y sigue reservado para el pedido
    expect((await line(o.id)).picked_qty).toBe(1);
    const [again] = await tasksOf({ orderId: o.id });
    expect(again!.qty - again!.done_qty).toBe(2);
    await pick(op, again!);
    const box = await run(env, op, 'pack.open', { orderId: o.id });
    await run(env, op, 'pack.add', { containerId: box.containerId, sku: 'UND', qty: 3 });
    await expect(run(env, op, 'pick.undo', { taskId: t!.id, qty: 1, reason: 'Otra vez' })).rejects.toThrow(/empacada/);
  });

  it('el operador suelta la tarea a medias y otro la termina', async () => {
    await run(env, env.admin, 'item.create', { sku: 'REL', description: 'Soltar' });
    await stock('B-01-01-02', 'REL', 4);
    const o = await order('REL-1', [{ sku: 'REL', qty: 4 }]);
    await releaseOrders(['REL-1']);
    const [t] = await tasksOf({ orderId: o.id });
    await run(env, op, 'task.claim', { taskId: t!.id });
    await pick(op, t!, { qty: 1 });
    await expect(pick(op2, t!, { qty: 3 })).rejects.toThrow(/otra persona/);
    await run(env, op, 'task.release', { taskId: t!.id });
    await pick(op2, t!, { qty: 3 });
    const [done] = await env.sql`SELECT status, done_qty::float FROM wms.task WHERE id = ${t!.id}`;
    expect(done).toMatchObject({ status: 'done', done_qty: 4 });
  });

  it('pedido cancelado mientras se surte: libera lo pendiente y lo surtido regresa con tarea de reacomodo', async () => {
    await run(env, env.admin, 'item.create', { sku: 'CAN', description: 'Cancelado' });
    await stock('B-01-02-01', 'CAN', 6);
    const o = await order('CAN-1', [{ sku: 'CAN', qty: 4 }]);
    await releaseOrders(['CAN-1']);
    const [t] = await tasksOf({ orderId: o.id });
    await pick(op, t!, { qty: 2 });
    const box = await run(env, op, 'pack.open', { orderId: o.id });
    await run(env, op, 'pack.add', { containerId: box.containerId, sku: 'CAN', qty: 1 });
    const out = await run(env, env.admin, 'order.cancel', { orderId: o.id, reason: 'El cliente canceló' });
    expect(out.returnTasks.length).toBe(1);
    expect(out.cancelledContainers).toBe(1);
    expect(await balance('B-01-02-01', 'CAN')).toEqual({ qty: 4, allocated: 0 });
    const [task] = await env.sql`SELECT status FROM wms.task WHERE id = ${t!.id}`;
    expect(task!.status).toBe('done'); // lo pendiente se quitó; lo surtido quedó hecho
    await run(env, op, 'replenish.confirm', { taskId: out.returnTasks[0], toLocationCode: 'B-01-02-01' });
    expect(await balance('B-01-02-01', 'CAN')).toEqual({ qty: 6, allocated: 0 });
    expect((await balance('PACK-01', 'CAN')).qty).toBe(0);
    await expect(run(env, env.admin, 'shipment.ship', { orderIds: [o.id] })).rejects.toThrow(/cancelled/);
  });

  it('escanear el artículo equivocado se rechaza y dice cuál pide la tarea', async () => {
    await run(env, env.admin, 'item.create', { sku: 'WRG', description: 'Correcto' });
    await stock('B-02-02-02', 'WRG', 2);
    const o = await order('WRG-1', [{ sku: 'WRG', qty: 1 }]);
    await releaseOrders(['WRG-1']);
    const [t] = await tasksOf({ orderId: o.id });
    await expect(pick(op, t!, { sku: 'CAN' })).rejects.toThrow(/escaneaste CAN y la tarea pide WRG/);
    await expect(pick(op, t!, { locationCode: 'P-01' })).rejects.toThrow(/otra ubicación \(P-01\): ve a B-02-02-02/);
  });
});

describe('decisión ante faltante', () => {
  it('embarcar parcial (por defecto), backorder por cliente y cancelar la línea', async () => {
    await run(env, env.admin, 'item.create', { sku: 'SH', description: 'Escaso' });
    await stock('B-01-02-02', 'SH', 4);
    // Embarcar parcial: lo que falta queda como faltante y el pedido se completa con lo que hay.
    const a = await order('SH-1', [{ sku: 'SH', qty: 3 }]);
    await run(env, env.admin, 'order.allocate', { orderId: a.id }); // toma 3
    const b = await order('SH-2', [{ sku: 'SH', qty: 4 }]);
    const r1 = await run(env, env.admin, 'order.resolve_shortage', { orderId: b.id }); // solo queda 1
    expect(r1.lines[0]).toMatchObject({ missing: 3, action: 'ship_partial' });
    expect(await line(b.id)).toMatchObject({ short_qty: 3, allocated_qty: 1, shortage_action: 'ship_partial' });
    expect(await orderStatus(b.id)).toBe('allocated');

    // Backorder por regla del cliente: lo que falta pasa a un pedido pendiente ligado.
    await run(env, env.admin, 'order.customer_policy_set', { customerCode: 'CLI4', shortageAction: 'backorder' });
    const c = await order('SH-3', [{ sku: 'SH', qty: 2 }], { customerCode: 'CLI4' });
    const r2 = await run(env, env.admin, 'order.resolve_shortage', { orderId: c.id });
    expect(r2.lines[0]).toMatchObject({ action: 'backorder', backorderNumber: 'SH-3-BO1' });
    const [bo] = await env.sql`SELECT o.status, o.backorder_of, l.qty::float FROM wms.outbound_order o JOIN wms.order_line l ON l.order_id = o.id WHERE o.order_number = 'SH-3-BO1'`;
    expect(bo).toMatchObject({ status: 'open', backorder_of: c.id, qty: 2 });

  });

  it('un faltante al surtir aplica la decisión del cliente (backorder) cuando ya no hay otra ubicación', async () => {
    await run(env, env.admin, 'item.create', { sku: 'SH2', description: 'Escaso 2' });
    await stock('B-02-01-02', 'SH2', 3);
    const o = await order('SH2-1', [{ sku: 'SH2', qty: 3 }], { customerCode: 'CLI4' });
    await releaseOrders(['SH2-1']);
    const [t] = await tasksOf({ orderId: o.id });
    const out = await run(env, op, 'pick.short', { taskId: t!.id, locationCode: 'B-02-01-02', sku: 'SH2', foundQty: 1, reason: 'Solo había una' });
    expect(out.shortages[0]).toMatchObject({ missing: 2, action: 'backorder', backorderNumber: 'SH2-1-BO1' });
    expect(await orderStatus(o.id)).toBe('picked'); // se embarca lo que hay; lo demás quedó pendiente aparte
    await run(env, env.admin, 'shipment.ship', { orderIds: [o.id] });
  });

  it('cancelar la línea regresa lo surtido de esa línea', async () => {
    await run(env, env.admin, 'item.create', { sku: 'SH3', description: 'Escaso 3' });
    await stock('B-02-02-01', 'SH3', 2);
    const o = await order('SH3-1', [{ sku: 'SH3', qty: 5 }]);
    await releaseOrders(['SH3-1']);
    const [t] = await tasksOf({ orderId: o.id });
    await pick(op, t!);
    const out = await run(env, env.admin, 'order.resolve_shortage', { orderId: o.id, action: 'cancel_line', reason: 'Cliente no acepta incompleto' });
    expect(out.lines[0]).toMatchObject({ missing: 3, action: 'cancel_line' });
    expect(await line(o.id)).toMatchObject({ short_qty: 5, picked_qty: 0, allocated_qty: 0 });
    const [mv] = await env.sql`SELECT id, qty::float FROM wms.task WHERE kind = 'move' AND reference_id = ${o.id}`;
    expect(mv!.qty).toBe(2);
    await run(env, op, 'replenish.confirm', { taskId: mv!.id, toLocationCode: 'B-02-02-01' });
    expect(await balance('B-02-02-01', 'SH3')).toEqual({ qty: 2, allocated: 0 });
  });
});

describe('olas', () => {
  it('plantilla por cliente, vista previa sin cambios, reabasto previo y cancelar devolviendo todo', async () => {
    await run(env, env.admin, 'item.create', { sku: 'WV1', description: 'Ola' });
    await stock('A-01-02-01', 'WV1', 20);
    await stock('P-11', 'WV1', 2);
    await run(env, env.admin, 'replenish.rule_set', { warehouseCode: 'WH1', locationCode: 'P-11', sku: 'WV1', minQty: 1, maxQty: 10 });
    await setting('outbound.allow_pick_from_storage', false, 'item', 'WV1');
    await run(env, env.admin, 'wave.template_set', {
      warehouseCode: 'WH1', code: 'CLI5-DIA', name: 'Cliente 5 del día', customerCode: 'CLI5', pickMethod: 'batch',
      stagingLocationCode: 'PACK-01', cutoffTime: '23:59', replenishFirst: true,
    });
    const p1 = await order('WV-1', [{ sku: 'WV1', qty: 4 }], { customerCode: 'CLI5' });
    const p2 = await order('WV-2', [{ sku: 'WV1', qty: 3 }], { customerCode: 'CLI5' });
    await order('WV-OTRO', [{ sku: 'WV1', qty: 1 }], { customerCode: 'CLI1' });

    // Vista previa: dice qué saldría (sin reabasto, P-11 solo tiene 2) y no deja nada creado.
    const [before] = await env.sql`SELECT (SELECT count(*) FROM wms.wave)::int AS waves, (SELECT count(*) FROM wms.allocation)::int AS allocs`;
    const pv = await run(env, env.admin, 'wave.preview', { warehouseCode: 'WH1', templateCode: 'CLI5-DIA' });
    expect(pv.orderNumbers).toEqual(['WV-1', 'WV-2']);
    expect(pv.units).toBe(7);
    expect(pv.shortages.reduce((s: number, x: { missing: number }) => s + x.missing, 0)).toBe(5);
    expect(pv.tasksByZone).toEqual([{ zone: 'PIC', tasks: 1, units: 2 }]);
    const [after] = await env.sql`SELECT (SELECT count(*) FROM wms.wave)::int AS waves, (SELECT count(*) FROM wms.allocation)::int AS allocs`;
    expect(after).toEqual(before);

    const wave = await run(env, env.admin, 'wave.plan', { warehouseCode: 'WH1', templateCode: 'CLI5-DIA' });
    expect(wave.orderNumbers).toEqual(['WV-1', 'WV-2']);
    expect(wave.pickMethod).toBe('batch');
    const r1 = await run(env, env.admin, 'wave.release', { waveId: wave.waveId });
    expect(r1.status).toBe('replenishing');
    expect(r1.replenishTasks).toBe(1);
    await expect(run(env, env.admin, 'wave.release', { waveId: wave.waveId })).rejects.toThrow(/espera 1 tareas de reabasto/);
    const [rep] = await env.sql`SELECT id, qty::float FROM wms.task WHERE kind = 'replenish' AND group_id = ${wave.waveId}`;
    expect(rep!.qty).toBe(8); // lo que falta para la ola, llenando hasta el máximo del slot
    await run(env, op, 'replenish.confirm', { taskId: rep!.id, toLocationCode: 'P-11' });
    const r2 = await run(env, env.admin, 'wave.release', { waveId: wave.waveId });
    expect(r2).toMatchObject({ status: 'released', shortages: [] });
    const tasks = await tasksOf({ waveId: wave.waveId });
    expect(tasks.map((t) => [t.loc, t.qty])).toEqual([['P-11', 7]]); // por lote: una sola visita para los dos pedidos
    await pick(op, tasks[0]!, { qty: 3 });

    // Cancelar la ola: libera, regresa lo surtido y deja los pedidos libres.
    const c = await run(env, env.admin, 'wave.cancel', { waveId: wave.waveId, reason: 'Cambio de prioridades' });
    expect(c.returnTasks.length).toBeGreaterThan(0);
    expect(await balance('P-11', 'WV1')).toEqual({ qty: 7, allocated: 0 });
    for (const p of [p1, p2]) {
      const [o] = await env.sql`SELECT status, wave_id FROM wms.outbound_order WHERE id = ${p.id}`;
      expect(o).toEqual({ status: 'open', wave_id: null });
    }
    const [w] = await env.sql`SELECT status FROM wms.wave WHERE id = ${wave.waveId}`;
    expect(w!.status).toBe('cancelled');
    for (const tid of c.returnTasks) await run(env, op, 'replenish.confirm', { taskId: tid, toLocationCode: 'P-11' });
    expect(await balance('P-11', 'WV1')).toEqual({ qty: 10, allocated: 0 });
    // Los pedidos se pueden volver a planear.
    const again = await run(env, env.admin, 'wave.plan', { warehouseCode: 'WH1', templateCode: 'CLI5-DIA' });
    expect(again.orders).toBe(2);
  });

  it('el operador no puede cambiar plantillas ni políticas de cliente', async () => {
    await expect(run(env, op, 'wave.template_set', { warehouseCode: 'WH1', code: 'X', name: 'X', stagingLocationCode: 'PACK-01' })).rejects.toThrow(/permiso/);
    await expect(run(env, op, 'order.customer_policy_set', { customerCode: 'CLI1', shortageAction: 'cancel_line' })).rejects.toThrow(/permiso/);
    await expect(run(env, op, 'wave.cancel', { waveId: '00000000-0000-0000-0000-000000000000', reason: 'prueba' })).rejects.toThrow(/permiso/);
  });
});

describe('empaque', () => {
  it('sugerencia de caja, empaque pieza por pieza, tarima con cajas, peso, desempaque, reempaque, cierre ciego y lista de empaque', async () => {
    await run(env, env.admin, 'carton.type_set', { code: 'CH', name: 'Caja chica', lengthCm: 20, widthCm: 20, heightCm: 20, maxWeightKg: 10, tareKg: 0.2 });
    await run(env, env.admin, 'carton.type_set', { code: 'GR', name: 'Caja grande', lengthCm: 40, widthCm: 40, heightCm: 40, maxWeightKg: 25, tareKg: 0.5 });
    await run(env, env.admin, 'item.create', { sku: 'PK1', description: 'Bote', weightKg: 1, attributes: { lengthCm: 10, widthCm: 10, heightCm: 10 } });
    await stock('B-02-01-01', 'PK1', 12);
    const o = await order('PK-1', [{ sku: 'PK1', qty: 12 }]);
    await releaseOrders(['PK-1']);
    for (const t of await tasksOf({ orderId: o.id })) await pick(op, t);

    const sug = await run(env, op, 'pack.suggest', { orderId: o.id });
    expect(sug.boxes).toEqual([expect.objectContaining({ cartonType: 'GR', contents: { PK1: 12 } })]);

    await setting('outbound.pack_scan_each', true, 'item', 'PK1');
    const pallet = await run(env, op, 'pack.open', { orderId: o.id, kind: 'pallet' });
    const b1 = await run(env, op, 'pack.open', { orderId: o.id, cartonTypeCode: 'GR', parentContainerCode: pallet.containerCode });
    await expect(run(env, op, 'pack.add', { containerId: b1.containerId, sku: 'PK1', qty: 2 })).rejects.toThrow(/pieza por pieza/);
    for (let n = 0; n < 6; n++) await run(env, op, 'pack.add', { containerId: b1.containerId, sku: 'PK1' });
    const b2 = await run(env, op, 'pack.open', { orderId: o.id, cartonTypeCode: 'CH' });
    for (let n = 0; n < 6; n++) await run(env, op, 'pack.add', { containerId: b2.containerId, sku: 'PK1' });
    // Nada sobra: un escaneo de más se rechaza.
    await expect(run(env, op, 'pack.add', { containerId: b2.containerId, sku: 'PK1' })).rejects.toThrow(/ya está todo empacado/);
    await expect(run(env, op, 'pack.finish', { orderId: o.id })).rejects.toThrow(/cajas abiertas/);

    // Peso fuera de tolerancia: esperado 6 kg + 0.5 de la caja.
    await expect(run(env, op, 'pack.close', { containerId: b1.containerId, weightKg: 9 })).rejects.toThrow(/no cuadra con el esperado \(6.5 kg/);
    const c1 = await run(env, op, 'pack.close', { containerId: b1.containerId, weightKg: 6.6 });
    expect(c1.expectedWeightKg).toBe(6.5);

    // Reabrir, sacar una pieza y reempacar otra desde la caja chica.
    await run(env, op, 'pack.reopen', { containerId: b1.containerId, reason: 'Revisar contenido' });
    await run(env, op, 'pack.remove', { containerId: b1.containerId, sku: 'PK1', qty: 1, reason: 'Pieza abollada' });
    await run(env, op, 'pack.move', { fromContainerId: b2.containerId, toContainerId: b1.containerId, sku: 'PK1', qty: 1, reason: 'Llenar la grande' });
    await run(env, op, 'pack.close', { containerId: b1.containerId, weightKg: 6.5 });
    // Desempacar completa la caja chica (5 piezas) y volver a empacar en otra.
    const un = await run(env, op, 'pack.unpack', { containerId: b2.containerId, reason: 'Caja rota' });
    expect(un.voidedLines).toBeGreaterThan(0);
    await expect(run(env, op, 'pack.finish', { orderId: o.id })).rejects.toThrow(/PK1: surtido 12, empacado 6/);
    const b3 = await run(env, op, 'pack.open', { orderId: o.id, cartonTypeCode: 'CH', parentContainerCode: pallet.containerCode });
    for (let n = 0; n < 6; n++) await run(env, op, 'pack.add', { containerId: b3.containerId, sku: 'PK1' });
    await run(env, op, 'pack.close', { containerId: b3.containerId, weightKg: 6.2 });
    await run(env, op, 'pack.close', { containerId: pallet.containerId });
    const fin = await run(env, op, 'pack.finish', { orderId: o.id });
    expect(fin.status).toBe('packed');

    const list = await query(env, op, 'view.packing_list', { orderId: o.id });
    expect(list.totals).toMatchObject({ boxes: 2, pallets: 1, units: 12 });
    expect(list.containers.filter((c: { on_pallet: string | null }) => c.on_pallet === pallet.containerCode).length).toBe(2);
    expect(list.containers.find((c: { code: string }) => c.code === b1.containerCode).lines[0].qty).toBe(6);
    // El historial guarda las líneas anuladas.
    const [voided] = await env.sql`SELECT count(*)::int AS n FROM wms.container_line WHERE voided_at IS NOT NULL`;
    expect(voided!.n).toBeGreaterThan(0);
    await run(env, env.admin, 'setting.set', { key: 'outbound.require_packing', scopeKind: 'org', value: true });
    await run(env, env.admin, 'shipment.ship', { orderIds: [o.id] });
    await run(env, env.admin, 'setting.set', { key: 'outbound.require_packing', scopeKind: 'org', value: false });
  });

  it('cartonización: lo que no cabe en ninguna caja va aparte y avisa de artículos sin medidas', () => {
    const boxes = [{ code: 'CH', name: 'Chica', dims: [20, 20, 20], vol: 8, max_weight_kg: 10, tare_kg: 0 }];
    const out = cartonize([
      { sku: 'LARGO', qty: 1, weight_kg: 1, attributes: { lengthCm: 50, widthCm: 5, heightCm: 5 } },
      { sku: 'SIN', qty: 2, weight_kg: null, attributes: {} },
      { sku: 'CUBO', qty: 10, weight_kg: 0.5, attributes: { volumeL: 1 } },
    ], boxes, 0.85);
    expect(out.unboxed).toEqual({ LARGO: 1 });
    expect(out.boxes.length).toBe(2); // 10 litros no caben en una caja de 6.8 útiles
    expect(out.warnings.join(' ')).toMatch(/SIN no tiene medidas/);
  });
});

describe('cierre', () => {
  it('el libro de movimientos cuadra con los saldos', async () => {
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });
});
