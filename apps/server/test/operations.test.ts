// Fase 7: indicadores, estadística, citas de andén, cross-dock y cobro 3PL.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { forecast, reorderPoint, slottingSuggestions, zScores } from '../src/analytics/stats.js';
import { takeStorageSnapshots } from '../src/modules/billing.js';
import { basicWarehouse, createTestEnv, ledgerMatchesBalances, query, run, type TestEnv } from './helpers.js';

let env: TestEnv;
beforeAll(async () => {
  env = await createTestEnv();
  await basicWarehouse(env, 'WH1');
  await run(env, env.admin, 'item.create', { sku: 'JUGO', description: 'Jugo' });
});
afterAll(async () => env?.close());

describe('estadística clásica', () => {
  it('el pronóstico sigue una demanda estable y con tendencia', () => {
    expect(forecast(Array(30).fill(10), 7).values.every((v) => Math.abs(v - 10) < 0.5)).toBe(true);
    const rising = Array.from({ length: 40 }, (_, i) => 10 + i);
    expect(forecast(rising, 1).values[0]!).toBeGreaterThan(45);
  });
  it('detecta la estacionalidad semanal', () => {
    const week = [5, 5, 5, 5, 20, 2, 2];
    const f = forecast(Array.from({ length: 56 }, (_, i) => week[i % 7]!), 7);
    expect(f.method).toMatch(/estacionalidad/);
    expect(Math.max(...f.values)).toBeGreaterThan(15);
  });
  it('punto de reorden con inventario de seguridad', () => {
    expect(reorderPoint(10, 2, 4)).toEqual({ reorderPoint: 47, safetyStock: 7 });
  });
  it('valores raros por z-score', () => {
    const rows = [...Array(20).fill(5), 60].map((u, i) => ({ who: `p${i}`, u }));
    expect(zScores(rows, (r) => r.u).map((r) => r.item.who)).toEqual(['p20']);
  });
  it('slotting acerca lo que más se surte', () => {
    const s = slottingSuggestions(
      [{ sku: 'A', picks: 100, location: 'P-09', sequence: 9 }, { sku: 'B', picks: 2, location: 'P-01', sequence: 1 }],
      [{ code: 'P-01', sequence: 1 }, { code: 'P-09', sequence: 9 }],
    );
    expect(s[0]).toMatchObject({ sku: 'A', from: 'P-09', to: 'P-01' });
  });
});

describe('citas de andén', () => {
  it('no deja dos camiones en el mismo andén a la misma hora', async () => {
    await run(env, env.admin, 'dock.schedule', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', kind: 'inbound', startsAt: '2027-03-01T10:00:00-06:00', minutes: 60, reference: 'ASN-1' });
    await expect(run(env, env.admin, 'dock.schedule', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', kind: 'inbound', startsAt: '2027-03-01T10:30:00-06:00' }))
      .rejects.toThrow(/ya tiene una cita/);
    await run(env, env.admin, 'dock.schedule', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', kind: 'inbound', startsAt: '2027-03-01T11:00:00-06:00' });
    const day = await query(env, env.admin, 'view.dock_schedule', { warehouseCode: 'WH1', date: '2027-03-01' });
    expect(day).toHaveLength(2);
  });
});

describe('cross-dock y cobro 3PL', () => {
  it('lo recibido con pedido esperando va directo a preparación y se cobra una sola vez', async () => {
    const order = await run(env, env.admin, 'order.create', { warehouseCode: 'WH1', orderNumber: 'XD-1', lines: [{ sku: 'JUGO', qty: 6 }] });
    const rec = await run(env, env.admin, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01' });
    await run(env, env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'JUGO', qty: 10 });
    const ops = await query(env, env.admin, 'view.crossdock_opportunities', { warehouseCode: 'WH1' });
    expect(ops[0]).toMatchObject({ sku: 'JUGO', order_number: 'XD-1', order_needs: 6 });
    const out = await run(env, env.admin, 'crossdock.direct', { taskId: ops[0].task_id, orderId: order.id, stagingLocationCode: 'SHP-01' });
    expect(out).toMatchObject({ qty: 6, taskDone: false });
    const [o] = await env.sql`SELECT status FROM wms.outbound_order WHERE id = ${order.id}`;
    expect(o!.status).toBe('picked');
    await run(env, env.admin, 'shipment.ship', { orderIds: [order.id] });
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);

    await run(env, env.admin, 'billing.rate_set', { ownerCode: 'DEMO', event: 'receive_unit', rate: 0.5, validFrom: '2020-01-01' });
    await run(env, env.admin, 'billing.rate_set', { ownerCode: 'DEMO', event: 'ship_order', rate: 25, validFrom: '2020-01-01' });
    await run(env, env.admin, 'billing.rate_set', { ownerCode: 'DEMO', event: 'storage_unit_day', rate: 0.1, validFrom: '2020-01-01' });
    const today = new Date().toISOString().slice(0, 10);
    await takeStorageSnapshots(env.services, today);
    const first = await run(env, env.admin, 'billing.run', { ownerCode: 'DEMO', warehouseCode: 'WH1', from: '2020-01-01', to: today });
    expect(first.newCharges).toMatchObject({ receive_unit: 5, ship_order: 25, storage_unit_day: 0.4 });
    const again = await run(env, env.admin, 'billing.run', { ownerCode: 'DEMO', warehouseCode: 'WH1', from: '2020-01-01', to: today });
    expect(again.newTotal).toBe(0);
    const kpis = await query(env, env.admin, 'view.kpis', { warehouseCode: 'WH1', days: 30 });
    expect(kpis).toMatchObject({ ordersShipped: 1, fillRatePct: 100 });
  });
});
