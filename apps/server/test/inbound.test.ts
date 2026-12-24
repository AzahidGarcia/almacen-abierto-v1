import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { basicWarehouse, createTestEnv, ledgerMatchesBalances, makeUser, run, type TestEnv } from './helpers.js';

let env: TestEnv;

beforeAll(async () => {
  env = await createTestEnv();
  await basicWarehouse(env, 'WH1');
  await run(env, env.admin, 'zone.create', { warehouseCode: 'WH1', code: 'QC', name: 'Cuarentena', kind: 'quarantine' });
  await run(env, env.admin, 'location.create', { warehouseCode: 'WH1', zoneCode: 'QC', code: 'QC-01', role: 'quarantine' });
  await run(env, env.admin, 'partner.create', { kind: 'supplier', code: 'PROV1', name: 'Proveedor Uno' });
  await run(env, env.admin, 'item_class.create', { code: 'FRIO', name: 'Refrigerados' });
  await run(env, env.admin, 'item.create', { sku: 'YOG-1', description: 'Yogurt', itemClassCode: 'FRIO', lotControlled: true, expiryControlled: true });
  await run(env, env.admin, 'item.create', { sku: 'CAJA-1', description: 'Caja', attributes: { fixed_location: { WH1: 'B-02-02-02' } } });
  await run(env, env.admin, 'setting.set', { key: 'inbound.require_temperature', scopeKind: 'item_class', scopeCode: 'FRIO', value: true });
});
afterAll(async () => env?.close());

describe('recepción contra ASN', () => {
  it('recibe, sugiere acomodo y cierra con diferencias', async () => {
    await run(env, env.admin, 'asn.create', {
      warehouseCode: 'WH1', asnNumber: 'ASN-1', supplierCode: 'PROV1',
      lines: [{ sku: 'YOG-1', qty: 100, lotCode: 'L1', expiryDate: '2027-06-01' }, { sku: 'CAJA-1', qty: 10 }],
    });
    const rec = await run(env, env.admin, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', asnNumber: 'ASN-1' });

    // Función propia de la clase FRIO: exige temperatura.
    await expect(run(env, env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'YOG-1', qty: 60, lotCode: 'L1', expiryDate: '2027-06-01' }))
      .rejects.toThrow(/temperatura/);
    const l1 = await run(env, env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'YOG-1', qty: 60, lotCode: 'L1', expiryDate: '2027-06-01', temperatureC: 3.5 });
    expect(l1.suggestedLocation).toBe('A-01-01-01'); // primera vacía

    // Ubicación fija del artículo por atributo.
    const l2 = await run(env, env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'CAJA-1', qty: 10 });
    expect(l2.suggestedLocation).toBe('B-02-02-02');

    // Un artículo que no viene en el ASN se rechaza con un mensaje claro.
    await run(env, env.admin, 'item.create', { sku: 'OTRO', description: 'Otro' });
    await expect(run(env, env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'OTRO', qty: 1 })).rejects.toThrow(/no viene en el ASN/);

    const closed = await run(env, env.admin, 'receipt.close', { receiptId: rec.receiptId });
    expect(closed.differences).toHaveLength(1);
    expect(closed.differences[0]).toMatchObject({ sku: 'YOG-1', expected_qty: 100, received_qty: 60, difference: -40 });
  });

  it('acomoda desde la tarea y pide motivo si cambia de ubicación', async () => {
    const tasks = await env.sql`SELECT id, qty::float FROM wms.task WHERE kind = 'putaway' AND status = 'open' ORDER BY created_at`;
    const op = await makeUser(env, 'oper1', ['operator']);
    await expect(run(env, op, 'putaway.confirm', { taskId: tasks[0]!.id, toLocationCode: 'A-02-01-01' })).rejects.toThrow(/sugerida/);
    const partial = await run(env, op, 'putaway.confirm', { taskId: tasks[0]!.id, toLocationCode: 'A-01-01-01', qty: 20 });
    expect(partial).toMatchObject({ done: false, remaining: 40 });
    const rest = await run(env, op, 'putaway.confirm', { taskId: tasks[0]!.id, toLocationCode: 'A-02-01-01', overrideReason: 'Rack lleno' });
    expect(rest.done).toBe(true);
    // Otro operador no puede trabajar una tarea que ya tomó alguien.
    const op2 = await makeUser(env, 'oper2', ['operator']);
    await run(env, op, 'task.claim', { taskId: tasks[1]!.id });
    await expect(run(env, op2, 'putaway.confirm', { taskId: tasks[1]!.id, toLocationCode: 'B-02-02-02' })).rejects.toThrow(/otra persona/);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });

  it('recibir de más por encima de la tolerancia pide aprobación', async () => {
    await run(env, env.admin, 'asn.create', { warehouseCode: 'WH1', asnNumber: 'ASN-2', lines: [{ sku: 'CAJA-1', qty: 5 }] });
    const rec = await run(env, env.admin, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', asnNumber: 'ASN-2' });
    const out = await env.services.bus.execute(env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'CAJA-1', qty: 7 });
    expect(out.status).toBe('pending_approval');
    await run(env, env.admin, 'setting.set', { key: 'inbound.over_receipt_tolerance_pct', scopeKind: 'org', value: 50 });
    const ok = await env.services.bus.execute(env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'CAJA-1', qty: 7 });
    expect(ok.status).toBe('done');
  });
});

describe('recepción ciega, cuarentena y anulación', () => {
  it('con cuarentena activa, lo recibido va a ubicación de cuarentena', async () => {
    await run(env, env.admin, 'setting.set', { key: 'inbound.receive_to_quarantine', scopeKind: 'warehouse', scopeCode: 'WH1', value: true });
    const rec = await run(env, env.admin, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01' });
    const line = await run(env, env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'CAJA-1', qty: 4 });
    expect(line.status).toBe('quarantine');
    expect(line.suggestedLocation).toBe('QC-01');
    await run(env, env.admin, 'setting.clear', { key: 'inbound.receive_to_quarantine', scopeKind: 'warehouse', scopeCode: 'WH1' });
  });

  it('anular una recepción requiere aprobación y revierte lo recibido', async () => {
    const rec = await run(env, env.admin, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01' });
    await run(env, env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'CAJA-1', qty: 9 });
    const out = await env.services.bus.execute(env.admin, 'receipt.void', { receiptId: rec.receiptId, reason: 'Se capturó en el andén equivocado' });
    expect(out.status).toBe('pending_approval');
    const sup = await makeUser(env, 'super1', ['supervisor']);
    const res = await run(env, { ...sup, mfaVerified: true }, 'approval.decide', { approvalId: (out as { approvalId: string }).approvalId, decision: 'approve' });
    expect(res.status).toBe('executed');
    const [m] = await env.sql`SELECT category, movement_type FROM wms.inventory_movement WHERE movement_type = 'void' ORDER BY id DESC LIMIT 1`;
    expect(m).toMatchObject({ category: 'human_error', movement_type: 'void' });
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });
});
