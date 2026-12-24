// Pruebas de punta a punta entre módulos que se construyeron por separado:
// carga de camión (loads.ts) con patio (patio.ts), y el cierre de caja con
// servicios de valor agregado pendientes (vas.ts + outbound.ts).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { basicWarehouse, createTestEnv, ledgerMatchesBalances, makeUser, run, type TestEnv } from './helpers.js';

let env: TestEnv;

beforeAll(async () => {
  env = await createTestEnv();
  await basicWarehouse(env, 'WH1');
  const a = env.admin;
  await run(env, a, 'partner.create', { kind: 'customer', code: 'CLI1', name: 'Cliente uno' });
  await run(env, a, 'partner.create', { kind: 'carrier', code: 'FLETES', name: 'Fletes del Centro' });
  await run(env, a, 'item.create', { sku: 'CAJA', description: 'Caja de refresco', weightKg: 10 });
  await run(env, a, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'CAJA', delta: 50, category: 'found', reasonCode: 'INICIAL' });
  // Patio mínimo: un área de estacionamiento y la puerta de embarque.
  await run(env, a, 'yard.area_create', { warehouseCode: 'WH1', code: 'EST', name: 'Estacionamiento', kind: 'parking' });
  await run(env, a, 'yard.slot_create', { warehouseCode: 'WH1', areaCode: 'EST', codes: ['P-01', 'P-02'] });
  await run(env, a, 'yard.door_set', { warehouseCode: 'WH1', locationCode: 'SHP-01', direction: 'outbound' });
  // Llegadas sin cita entran directo en esta prueba (no a espera).
  await run(env, a, 'setting.set', { key: 'yard.no_appointment_action', scopeKind: 'org', value: 'admit' }).catch(() => undefined);
});
afterAll(async () => env?.close());

/** Un pedido surtido y empacado en una caja cerrada. */
async function packedOrder(num: string, vas?: string) {
  const a = env.admin;
  const o = await run(env, a, 'order.create', {
    warehouseCode: 'WH1', orderNumber: num, customerCode: 'CLI1', shipTo: { name: `Tienda ${num}`, street: 'Av. Uno 1', city: 'CDMX' },
    lines: [{ sku: 'CAJA', qty: 2 }],
  });
  const wave = await run(env, a, 'wave.plan', { warehouseCode: 'WH1', stagingLocationCode: 'PACK-01', orderNumbers: [num] });
  await run(env, a, 'wave.release', { waveId: wave.waveId });
  const tasks = await env.sql`SELECT t.id, l.code AS loc, t.qty::float FROM wms.task t JOIN wms.location l ON l.id = t.from_location_id
                              WHERE t.group_id = ${wave.waveId} AND t.kind = 'pick'`;
  for (const t of tasks) await run(env, a, 'pick.confirm', { taskId: t.id, locationCode: t.loc, sku: 'CAJA', qty: t.qty });
  // Un servicio de valor agregado se pide antes de empacar (por ejemplo, etiquetar precio).
  if (vas) await run(env, a, 'vas.instruction_add', { orderId: o.id, kind: 'label', instructions: vas, qty: 2 });
  const box = await run(env, a, 'pack.open', { orderId: o.id, containerCode: `${num}-C1` });
  await run(env, a, 'pack.add', { containerId: box.containerId, sku: 'CAJA', qty: 2 });
  return { orderId: o.id as string, containerId: box.containerId as string, code: `${num}-C1` };
}

describe('carga de camión con patio', () => {
  it('el remolque registrado en caseta queda ligado a la carga, sellado al cerrar y sale por caseta', async () => {
    const a = env.admin;
    const p = await packedOrder('INT-1');
    await run(env, a, 'pack.close', { containerId: p.containerId });
    await run(env, a, 'yard.check_in', { warehouseCode: 'WH1', number: 'R-88', carrierCode: 'FLETES', loadState: 'empty', kind: 'trailer' });

    const l = await run(env, a, 'load.create', {
      warehouseCode: 'WH1', carrierCode: 'FLETES', vehicleType: 'dry_van', maxWeightKg: 1000, trailerNumber: 'R-88',
      dockLocationCode: 'SHP-01', stops: [{ name: 'Tienda única' }],
    });
    await run(env, a, 'load.assign', { loadId: l.loadId, stopSequence: 1, orders: [{ orderNumber: 'INT-1' }] });
    await run(env, a, 'load.start', { warehouseCode: 'WH1', loadNumber: l.loadNumber, dockLocationCode: 'SHP-01' });
    await run(env, a, 'load.scan', { loadId: l.loadId, containerCode: p.code });
    await run(env, a, 'load.close', { loadId: l.loadId, sealNumber: 'SL-900100' });

    const [eq] = await env.sql`SELECT id, load_status, load_state, load_reference, seal_current FROM wms.yard_equipment WHERE number = 'R-88'`;
    expect(eq).toMatchObject({ load_status: 'closed', load_state: 'loaded', load_reference: l.loadNumber, seal_current: 'SL-900100' });
    const [ld] = await env.sql`SELECT trailer_id FROM wms.load WHERE id = ${l.loadId}`;
    expect(ld!.trailer_id).toBe(eq!.id);

    // Reabrir rompe el sello también en el patio; volver a cerrar pone el nuevo.
    const pending = await env.services.bus.execute(a, 'load.reopen', { loadId: l.loadId, reason: 'Faltó revisar la documentación' });
    expect(pending.status).toBe('pending_approval');
    const sup2 = await makeUser(env, 'aprobador', ['supervisor']);
    await run(env, { ...sup2, mfaVerified: true }, 'approval.decide', { approvalId: (pending as { approvalId: string }).approvalId, decision: 'approve' });
    const [eq2] = await env.sql`SELECT load_status, seal_current FROM wms.yard_equipment WHERE number = 'R-88'`;
    expect(eq2).toMatchObject({ load_status: 'loading', seal_current: null });
    await run(env, a, 'load.close', { loadId: l.loadId, sealNumber: 'SL-900101' });
    await run(env, a, 'load.ship', { loadId: l.loadId });

    // Sale por caseta con el sello correcto.
    await expect(run(env, a, 'yard.check_out', { warehouseCode: 'WH1', number: 'R-88', carrierCode: 'FLETES', sealNumber: 'SL-000000' })).rejects.toThrow();
    await run(env, a, 'yard.check_out', { warehouseCode: 'WH1', number: 'R-88', carrierCode: 'FLETES', sealNumber: 'SL-900101' });
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });

  it('una carga sin remolque registrado en patio funciona igual (carga en vivo)', async () => {
    const a = env.admin;
    const p = await packedOrder('INT-2');
    await run(env, a, 'pack.close', { containerId: p.containerId });
    const l = await run(env, a, 'load.create', {
      warehouseCode: 'WH1', carrierCode: 'FLETES', vehicleType: 'van', maxWeightKg: 1000, trailerNumber: 'NO-ESTA', dockLocationCode: 'SHP-01',
      stops: [{ name: 'Tienda' }],
    });
    await run(env, a, 'load.assign', { loadId: l.loadId, stopSequence: 1, orders: [{ orderNumber: 'INT-2' }] });
    await run(env, a, 'load.start', { warehouseCode: 'WH1', loadNumber: l.loadNumber, dockLocationCode: 'SHP-01' });
    await run(env, a, 'load.scan', { loadId: l.loadId, containerCode: p.code });
    const closed = await run(env, a, 'load.close', { loadId: l.loadId, sealNumber: 'SL-900200' });
    expect(closed.status).toBe('closed');
  });
});

describe('servicios de valor agregado en el empaque', () => {
  it('la caja no cierra mientras el pedido tenga VAS pendiente', async () => {
    const a = env.admin;
    const p = await packedOrder('INT-3', 'Etiqueta de precio');
    await expect(run(env, a, 'pack.close', { containerId: p.containerId })).rejects.toThrow(/valor agregado sin terminar/);
  });
});
