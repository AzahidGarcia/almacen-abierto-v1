// Pruebas de salidas: asignación FEFO, olas, surtido con escaneo, faltantes,
// empaque, embarque y devoluciones. Al final el libro debe cuadrar con los saldos.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { containerZpl } from '../src/modules/outbound.js';
import { basicWarehouse, createTestEnv, ledgerMatchesBalances, makeUser, run, type TestEnv } from './helpers.js';

let env: TestEnv;
const adj = (loc: string, sku: string, delta: number, extra = {}) =>
  run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: loc, sku, delta, category: 'found', reasonCode: 'INICIAL', ...extra });

beforeAll(async () => {
  env = await createTestEnv();
  await basicWarehouse(env, 'WH1');
  await run(env, env.admin, 'partner.create', { kind: 'customer', code: 'CLI1', name: 'Cliente uno' });
  await run(env, env.admin, 'partner.create', { kind: 'carrier', code: 'PAQ', name: 'Paquetería' });
  await run(env, env.admin, 'item.create', { sku: 'LECHE', description: 'Leche 1 L', lotControlled: true, expiryControlled: true });
  await run(env, env.admin, 'item.create', { sku: 'CABLE', description: 'Cable USB' });
  // Dos lotes: el que caduca antes debe salir primero (FEFO).
  await adj('A-01-01-01', 'LECHE', 10, { lotCode: 'L-TARDE', expiryDate: '2030-06-01' });
  await adj('A-01-01-02', 'LECHE', 10, { lotCode: 'L-PRONTO', expiryDate: '2030-01-01' });
  await adj('B-01-01-01', 'CABLE', 5);
  await adj('B-01-01-02', 'CABLE', 5);
  await run(env, env.admin, 'setting.set', { key: 'outbound.allocation_strategy', scopeKind: 'org', value: 'FEFO' });
});
afterAll(async () => env?.close());

describe('ciclo completo de salida', () => {
  it('asigna FEFO, surte por ola, empaca y embarca', async () => {
    const order = await run(env, env.admin, 'order.create', {
      warehouseCode: 'WH1', orderNumber: 'PED-1', customerCode: 'CLI1', shipTo: { name: 'Tienda Centro', city: 'CDMX' },
      lines: [{ sku: 'LECHE', qty: 12 }, { sku: 'CABLE', qty: 3 }],
    });
    const wave = await run(env, env.admin, 'wave.plan', { warehouseCode: 'WH1', stagingLocationCode: 'PACK-01', orderNumbers: ['PED-1'] });
    expect(wave.orders).toBe(1);
    const rel = await run(env, env.admin, 'wave.release', { waveId: wave.waveId });
    expect(rel.ordersWithShortage).toEqual([]);
    const allocs = await env.sql`SELECT lot.lot_code, a.qty::float FROM wms.allocation a JOIN wms.lot lot ON lot.id = a.lot_id ORDER BY lot.expiry_date`;
    expect(allocs[0]).toMatchObject({ lot_code: 'L-PRONTO', qty: 10 });
    expect(allocs[1]).toMatchObject({ lot_code: 'L-TARDE', qty: 2 });

    const op = await makeUser(env, 'surtidor', ['operator']);
    const tasks = await env.sql`SELECT t.id, l.code AS loc, it.sku, t.qty::float, lot.lot_code FROM wms.task t JOIN wms.location l ON l.id = t.from_location_id
                                JOIN wms.item it ON it.id = t.item_id LEFT JOIN wms.lot lot ON lot.id = t.lot_id
                                WHERE t.group_id = ${wave.waveId} ORDER BY t.sequence`;
    expect(tasks.length).toBe(3);
    // Escanear la ubicación equivocada se rechaza.
    await expect(run(env, op, 'pick.confirm', { taskId: tasks[0]!.id, locationCode: 'B-02-02-02', sku: tasks[0]!.sku, qty: 1 })).rejects.toThrow(/otra ubicación/);
    for (const t of tasks) await run(env, op, 'pick.confirm', { taskId: t.id, locationCode: t.loc, sku: t.sku, qty: t.qty, lotCode: t.lot_code ?? undefined });
    const [o1] = await env.sql`SELECT status FROM wms.outbound_order WHERE id = ${order.id}`;
    expect(o1!.status).toBe('picked');
    const [w] = await env.sql`SELECT status FROM wms.wave WHERE id = ${wave.waveId}`;
    expect(w!.status).toBe('completed');

    const box = await run(env, op, 'pack.open', { orderId: order.id });
    await expect(run(env, op, 'pack.add', { containerId: box.containerId, sku: 'CABLE', qty: 4 })).rejects.toThrow(/Solo hay 3/);
    await run(env, op, 'pack.add', { containerId: box.containerId, sku: 'CABLE', qty: 3 });
    await run(env, op, 'pack.add', { containerId: box.containerId, sku: 'LECHE', qty: 12 });
    await run(env, op, 'pack.close', { containerId: box.containerId, weightKg: 13.5 });

    const ship = await run(env, env.admin, 'shipment.ship', { orderIds: [order.id], carrierCode: 'PAQ', trackingNumber: 'TRK1' });
    expect(ship.shipmentNumber).toMatch(/^EMB-/);
    const [left] = await env.sql`SELECT coalesce(sum(qty),0)::float AS q FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id WHERE i.sku = 'LECHE'`;
    expect(left!.q).toBe(8);
    const [ev] = await env.sql`SELECT payload FROM wms.outbox_event WHERE event_type = 'order.shipped'`;
    expect(ev!.payload.orderNumber).toBe('PED-1');
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });

  it('un faltante en surtido libera, reasigna a otra ubicación y pide conteo', async () => {
    const order = await run(env, env.admin, 'order.create', { warehouseCode: 'WH1', orderNumber: 'PED-2', lines: [{ sku: 'CABLE', qty: 4 }] });
    const res = await run(env, env.admin, 'order.allocate', { orderId: order.id });
    expect(res.shortLines).toEqual([]);
    const wave = await run(env, env.admin, 'wave.plan', { warehouseCode: 'WH1', stagingLocationCode: 'PACK-01', orderNumbers: ['PED-2'] });
    await run(env, env.admin, 'wave.release', { waveId: wave.waveId });
    const [t] = await env.sql`SELECT t.id, l.code AS loc, t.qty::float FROM wms.task t JOIN wms.location l ON l.id = t.from_location_id
                              WHERE t.group_id = ${wave.waveId} AND t.kind = 'pick' ORDER BY t.qty DESC LIMIT 1`;
    const out = await run(env, env.admin, 'pick.short', { taskId: t!.id, locationCode: t!.loc, sku: 'CABLE', foundQty: 0, reason: 'Ubicación vacía' });
    expect(out.missing).toBe(t!.qty);
    const counts = await env.sql`SELECT id FROM wms.task WHERE kind = 'count' AND reference_id = ${t!.id}`;
    expect(counts.length).toBe(1);
    const [line] = await env.sql`SELECT allocated_qty::float, short_qty::float FROM wms.order_line WHERE order_id = ${order.id}`;
    expect(line!.allocated_qty + line!.short_qty).toBe(4);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });

  it('cancelar libera las reservas', async () => {
    const order = await run(env, env.admin, 'order.create', { warehouseCode: 'WH1', orderNumber: 'PED-3', lines: [{ sku: 'LECHE', qty: 2 }] });
    await run(env, env.admin, 'order.allocate', { orderId: order.id });
    const [before] = await env.sql`SELECT sum(allocated_qty)::float AS a FROM wms.inventory_balance`;
    await run(env, env.admin, 'order.cancel', { orderId: order.id, reason: 'Cliente canceló' });
    const [after] = await env.sql`SELECT sum(allocated_qty)::float AS a FROM wms.inventory_balance`;
    expect(after!.a).toBe(before!.a - 2);
  });

  it('una devolución dañada no regresa a disponible', async () => {
    await run(env, env.admin, 'return.receive', { warehouseCode: 'WH1', locationCode: 'REC-01', sku: 'CABLE', qty: 1, disposition: 'damaged', reason: 'Llegó roto', orderNumber: 'PED-1' });
    const [b] = await env.sql`SELECT status FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id WHERE l.code = 'REC-01'`;
    expect(b!.status).toBe('damaged');
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });

  it('la etiqueta ZPL no deja inyectar comandos', () => {
    const zpl = containerZpl({ containerCode: 'CTN-1', orderNumber: 'X^XZ^XA', shipTo: { name: '~JR' }, warehouse: 'WH' });
    expect(zpl.match(/\^XA/g)?.length).toBe(1);
    expect(zpl).not.toContain('~JR');
  });
});
