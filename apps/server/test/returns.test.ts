// Devoluciones de cliente (RMA), inspección por pieza, destrucción y devolución
// a proveedor. Cada excepción de piso tiene su prueba; al final el libro de
// movimientos debe cuadrar con los saldos.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Actor } from '../src/core/types.js';
import { basicWarehouse, createTestEnv, ledgerMatchesBalances, makeUser, query, run, type TestEnv } from './helpers.js';

let env: TestEnv;
let sup: Actor;
let op: Actor;

const adj = (loc: string, sku: string, delta: number, extra = {}) =>
  run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: loc, sku, delta, category: 'found', reasonCode: 'INICIAL', ...extra });

/** Crea, surte y embarca un pedido completo (camino mínimo para tener algo que devolver). */
async function shipOrder(orderNumber: string, lines: { sku: string; qty: number }[]) {
  const order = await run(env, env.admin, 'order.create', { warehouseCode: 'WH1', orderNumber, customerCode: 'CLI1', lines });
  const wave = await run(env, env.admin, 'wave.plan', { warehouseCode: 'WH1', stagingLocationCode: 'PACK-01', orderNumbers: [orderNumber] });
  await run(env, env.admin, 'wave.release', { waveId: wave.waveId });
  const tasks = await env.sql`
    SELECT t.id, l.code AS loc, it.sku, t.qty::float, lot.lot_code,
           (SELECT b.serial FROM wms.allocation a JOIN wms.inventory_balance b ON b.id = a.balance_id WHERE a.pick_task_id = t.id LIMIT 1) AS serial
    FROM wms.task t JOIN wms.location l ON l.id = t.from_location_id JOIN wms.item it ON it.id = t.item_id LEFT JOIN wms.lot lot ON lot.id = t.lot_id
    WHERE t.group_id = ${wave.waveId} AND t.kind = 'pick' ORDER BY t.sequence`;
  for (const t of tasks) {
    await run(env, env.admin, 'pick.confirm', { taskId: t.id, locationCode: t.loc, sku: t.sku, qty: t.qty, lotCode: t.lot_code ?? undefined, serial: t.serial ?? undefined });
  }
  await run(env, env.admin, 'shipment.ship', { orderIds: [order.id] });
  return order.id as string;
}

const statusAt = async (loc: string, sku: string) =>
  env.sql`SELECT b.status, b.qty::float FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id JOIN wms.item i ON i.id = b.item_id
          WHERE l.code = ${loc} AND i.sku = ${sku} AND b.qty > 0 ORDER BY b.status`;

beforeAll(async () => {
  env = await createTestEnv();
  await basicWarehouse(env, 'WH1');
  await run(env, env.admin, 'zone.create', { warehouseCode: 'WH1', code: 'RET', name: 'Devoluciones', kind: 'returns' });
  await run(env, env.admin, 'location.create', { warehouseCode: 'WH1', zoneCode: 'RET', code: 'DEV-01', role: 'returns' });
  await run(env, env.admin, 'partner.create', { kind: 'customer', code: 'CLI1', name: 'Cliente uno' });
  await run(env, env.admin, 'partner.create', { kind: 'supplier', code: 'PROV1', name: 'Proveedor uno' });
  await run(env, env.admin, 'item.create', { sku: 'CABLE', description: 'Cable USB' });
  await run(env, env.admin, 'item.create', { sku: 'LECHE', description: 'Leche 1 L', lotControlled: true, expiryControlled: true });
  await run(env, env.admin, 'item.create', { sku: 'TEL', description: 'Teléfono', serialControlled: true });
  await adj('A-01-01-01', 'CABLE', 20);
  await adj('A-01-01-02', 'LECHE', 10, { lotCode: 'L-VENCIDO', expiryDate: '2020-01-01' });
  await adj('A-01-02-01', 'LECHE', 10, { lotCode: 'L-BUENO', expiryDate: '2099-01-01' });
  await adj('B-01-01-01', 'TEL', 1, { serial: 'SN-1' });
  await adj('B-01-01-02', 'TEL', 1, { serial: 'SN-2' });
  sup = await makeUser(env, 'supervisora', ['supervisor']);
  op = await makeUser(env, 'operador', ['operator']);
});
afterAll(async () => env?.close());

describe('autorización (RMA)', () => {
  it('se autoriza contra el pedido original y no más de lo embarcado', async () => {
    await shipOrder('PED-R1', [{ sku: 'CABLE', qty: 5 }]);
    await expect(run(env, sup, 'rma.create', { warehouseCode: 'WH1', orderNumber: 'PED-R1', reason: 'No funciona', lines: [{ sku: 'CABLE', qty: 6 }] }))
      .rejects.toThrow(/solo se pueden autorizar 5/);
    await expect(run(env, sup, 'rma.create', { warehouseCode: 'WH1', orderNumber: 'PED-R1', reason: 'No funciona', lines: [{ sku: 'LECHE', qty: 1 }] }))
      .rejects.toThrow(/no viene en el pedido/);
    await expect(run(env, sup, 'rma.create', { warehouseCode: 'WH1', reason: 'Sin pedido', lines: [{ sku: 'CABLE', qty: 1 }] }))
      .rejects.toThrow(/pedido original/);
    const rma = await run(env, sup, 'rma.create', { warehouseCode: 'WH1', rmaNumber: 'RMA-1', orderNumber: 'PED-R1', reason: 'No funciona', lines: [{ sku: 'CABLE', qty: 3 }] });
    expect(rma.rmaNumber).toBe('RMA-1');
    // Lo ya autorizado cuenta: de las 5 embarcadas solo quedan 2.
    await expect(run(env, sup, 'rma.create', { warehouseCode: 'WH1', orderNumber: 'PED-R1', reason: 'Otra', lines: [{ sku: 'CABLE', qty: 3 }] }))
      .rejects.toThrow(/solo se pueden autorizar 2/);
  });

  it('no autoriza devolver un pedido que no se ha embarcado', async () => {
    await run(env, env.admin, 'order.create', { warehouseCode: 'WH1', orderNumber: 'PED-ABIERTO', lines: [{ sku: 'CABLE', qty: 1 }] });
    await expect(run(env, sup, 'rma.create', { warehouseCode: 'WH1', orderNumber: 'PED-ABIERTO', reason: 'x x', lines: [{ sku: 'CABLE', qty: 1 }] }))
      .rejects.toThrow(/solo se devuelve lo que ya se embarcó/);
  });

  it('fuera de plazo necesita la aprobación de otra persona', async () => {
    const orderId = await shipOrder('PED-VIEJO', [{ sku: 'CABLE', qty: 2 }]);
    await env.owner`UPDATE wms.outbound_order SET shipped_at = now() - interval '90 days' WHERE id = ${orderId}`;
    const out = await env.services.bus.execute(sup, 'rma.create', { warehouseCode: 'WH1', rmaNumber: 'RMA-TARDE', orderNumber: 'PED-VIEJO', reason: 'Garantía', lines: [{ sku: 'CABLE', qty: 1 }] });
    expect(out.status).toBe('pending_approval');
    expect((out as { reason: string }).reason).toMatch(/fuera de plazo/);
    const res = await run(env, env.admin, 'approval.decide', { approvalId: (out as { approvalId: string }).approvalId, decision: 'approve' });
    expect(res.status).toBe('executed');
    const [r] = await env.sql`SELECT status FROM wms.rma WHERE rma_number = 'RMA-TARDE'`;
    expect(r!.status).toBe('open');
  });
});

describe('recepción contra la RMA', () => {
  it('recibe lo autorizado a cuarentena y rechaza artículo o cantidad que no corresponde', async () => {
    const rec = await run(env, op, 'rma.receive_open', { warehouseCode: 'WH1', locationCode: 'DEV-01', rmaNumber: 'RMA-1' });
    await expect(run(env, op, 'rma.receive_line', { returnReceiptId: rec.returnReceiptId, sku: 'LECHE', qty: 1, lotCode: 'L-BUENO' }))
      .rejects.toThrow(/no está autorizado/);
    await expect(run(env, op, 'rma.receive_line', { returnReceiptId: rec.returnReceiptId, sku: 'CABLE', qty: 4 }))
      .rejects.toThrow(/autoriza 3 más/);
    const line = await run(env, op, 'rma.receive_line', { returnReceiptId: rec.returnReceiptId, sku: 'CABLE', qty: 2 });
    expect(line).toMatchObject({ status: 'quarantine', inspectionPending: true });
    const dmg = await run(env, op, 'rma.receive_line', { returnReceiptId: rec.returnReceiptId, sku: 'CABLE', qty: 1, condition: 'damaged' });
    expect(dmg.status).toBe('damaged');
    expect(dmg.flags).toContain('damaged');
    const pend = await query(env, op, 'view.return_pending', { warehouseCode: 'WH1' });
    expect(pend.length).toBe(2);
  });

  it('sin RMA se rechaza, salvo que el almacén lo permita (RMA ciega)', async () => {
    await expect(run(env, op, 'rma.receive_open', { warehouseCode: 'WH1', locationCode: 'DEV-01' })).rejects.toThrow(/no tiene RMA/);
    await run(env, env.admin, 'setting.set', { key: 'returns.allow_without_rma', scopeKind: 'warehouse', scopeCode: 'WH1', value: true });
    const rec = await run(env, op, 'rma.receive_open', { warehouseCode: 'WH1', locationCode: 'DEV-01', reason: 'Llegó en paquetería sin papeles' });
    expect(rec.blind).toBe(true);
    const l = await run(env, op, 'rma.receive_line', { returnReceiptId: rec.returnReceiptId, sku: 'CABLE', qty: 1 });
    expect(l.status).toBe('quarantine');
    const [line] = await env.sql`SELECT authorized_qty::float, received_qty::float, reason_code FROM wms.rma_line WHERE rma_id = ${rec.rmaId}`;
    expect(line).toMatchObject({ authorized_qty: 1, received_qty: 1, reason_code: 'SIN_RMA' });
    await run(env, env.admin, 'setting.clear', { key: 'returns.allow_without_rma', scopeKind: 'warehouse', scopeCode: 'WH1' });
  });

  it('una serie que no salió de este almacén se rechaza o va a cuarentena marcada, según el ajuste', async () => {
    await shipOrder('PED-TEL', [{ sku: 'TEL', qty: 1 }]);
    const [shipped] = await env.sql`SELECT serial FROM wms.inventory_movement WHERE movement_type = 'ship' AND serial IS NOT NULL ORDER BY id DESC LIMIT 1`;
    await run(env, sup, 'rma.create', { warehouseCode: 'WH1', rmaNumber: 'RMA-TEL', orderNumber: 'PED-TEL', reason: 'Pantalla rota', lines: [{ sku: 'TEL', qty: 1 }] });
    const rec = await run(env, op, 'rma.receive_open', { warehouseCode: 'WH1', locationCode: 'DEV-01', rmaNumber: 'RMA-TEL' });
    await expect(run(env, op, 'rma.receive_line', { returnReceiptId: rec.returnReceiptId, sku: 'TEL', qty: 1, serial: 'SN-AJENA' }))
      .rejects.toThrow(/no salió de este almacén/);
    await run(env, env.admin, 'setting.set', { key: 'returns.unknown_serial_action', scopeKind: 'org', value: 'quarantine' });
    const odd = await run(env, op, 'rma.receive_line', { returnReceiptId: rec.returnReceiptId, sku: 'TEL', qty: 1, serial: 'SN-AJENA' });
    expect(odd.flags).toContain('unknown_serial');
    await run(env, env.admin, 'setting.clear', { key: 'returns.unknown_serial_action', scopeKind: 'org' });
    // Una pieza con serie desconocida no puede volver a disponible.
    await expect(run(env, sup, 'rma.inspect', { receiptLineId: odd.receiptLineId, qty: 1, disposition: 'restock' })).rejects.toThrow(/serie que no salió/);
    await run(env, sup, 'rma.inspect', { receiptLineId: odd.receiptLineId, qty: 1, disposition: 'quarantine', reason: 'Investigar origen' });
    expect(shipped!.serial).toMatch(/^SN-/);
  });

  it('un lote vencido entra marcado y no se puede reacomodar', async () => {
    await shipOrder('PED-LECHE', [{ sku: 'LECHE', qty: 4 }]);
    const [lot] = await env.sql`SELECT lot.lot_code FROM wms.inventory_movement m JOIN wms.lot lot ON lot.id = m.lot_id WHERE m.movement_type = 'ship' ORDER BY m.id DESC LIMIT 1`;
    await run(env, sup, 'rma.create', { warehouseCode: 'WH1', rmaNumber: 'RMA-LECHE', orderNumber: 'PED-LECHE', reason: 'Caducada', lines: [{ sku: 'LECHE', qty: 2 }] });
    const rec = await run(env, op, 'rma.receive_open', { warehouseCode: 'WH1', locationCode: 'DEV-01', rmaNumber: 'RMA-LECHE' });
    await expect(run(env, op, 'rma.receive_line', { returnReceiptId: rec.returnReceiptId, sku: 'LECHE', qty: 1 })).rejects.toThrow(/lote/);
    const l = await run(env, op, 'rma.receive_line', { returnReceiptId: rec.returnReceiptId, sku: 'LECHE', qty: 2, lotCode: 'L-VENCIDO' });
    expect(l.flags).toContain('expired');
    await expect(run(env, op, 'rma.inspect', { warehouseCode: 'WH1', rmaNumber: 'RMA-LECHE', sku: 'LECHE', qty: 2, disposition: 'restock' }))
      .rejects.toThrow(/vencido/);
    // Se manda a devolver al proveedor: queda retenido.
    await run(env, op, 'rma.inspect', { warehouseCode: 'WH1', rmaNumber: 'RMA-LECHE', sku: 'LECHE', qty: 2, disposition: 'rtv', reason: 'Caducado' });
    expect(await statusAt('DEV-01', 'LECHE')).toEqual([{ status: 'hold', qty: 2 }]);
    // Todo autorizado se recibió e inspeccionó: la RMA se cierra sola y avisa el resultado.
    const [r] = await env.sql`SELECT status FROM wms.rma WHERE rma_number = 'RMA-LECHE'`;
    expect(r!.status).toBe('closed');
    const [ev] = await env.sql`SELECT payload FROM wms.outbox_event WHERE event_type = 'rma.closed' ORDER BY id DESC LIMIT 1`;
    expect(ev!.payload.rmaNumber).toBe('RMA-LECHE');
    expect(ev!.payload.lines[0].dispositions).toEqual({ rtv: 2 });
    expect(lot!.lot_code).toBeTruthy();
  });

  it('una RMA cerrada o vencida no recibe más', async () => {
    await expect(run(env, op, 'rma.receive_open', { warehouseCode: 'WH1', locationCode: 'DEV-01', rmaNumber: 'RMA-LECHE' })).rejects.toThrow(/cerrada/);
    await env.owner`UPDATE wms.rma SET valid_until = current_date - 1 WHERE rma_number = 'RMA-TARDE'`;
    await expect(run(env, op, 'rma.receive_open', { warehouseCode: 'WH1', locationCode: 'DEV-01', rmaNumber: 'RMA-TARDE' })).rejects.toThrow(/venció/);
    // Un supervisor la extiende y ya se puede recibir.
    const [r] = await env.sql`SELECT id FROM wms.rma WHERE rma_number = 'RMA-TARDE'`;
    await run(env, sup, 'rma.extend', { rmaId: r!.id, validUntil: '2099-12-31', reason: 'El cliente avisó del retraso' });
    const rec = await run(env, op, 'rma.receive_open', { warehouseCode: 'WH1', locationCode: 'DEV-01', rmaNumber: 'RMA-TARDE' });
    expect(rec.rmaNumber).toBe('RMA-TARDE');
  });
});

describe('inspección y disposición por pieza', () => {
  const pendingLine = async (rma: string, condition = 'good') => {
    const [l] = await env.sql`SELECT rl.id FROM wms.return_receipt_line rl JOIN wms.rma r ON r.id = rl.rma_id
                              WHERE r.rma_number = ${rma} AND rl.condition = ${condition} AND rl.inspected_qty < rl.qty LIMIT 1`;
    return l!.id as string;
  };

  it('reacomodar regresa a disponible y crea el acomodo; una pieza dañada no se reacomoda', async () => {
    const good = await pendingLine('RMA-1');
    const out = await run(env, op, 'rma.inspect', { receiptLineId: good, qty: 1, disposition: 'restock', reason: 'Sin uso' });
    expect(out.putawayTaskId).toBeTruthy();
    await expect(run(env, op, 'rma.inspect', { receiptLineId: good, qty: 2, disposition: 'restock' })).rejects.toThrow(/Solo quedan 1/);
    const dmg = await pendingLine('RMA-1', 'damaged');
    await expect(run(env, op, 'rma.inspect', { receiptLineId: dmg, qty: 1, disposition: 'restock' })).rejects.toThrow(/dañada/);
    // El acomodo de la devolución se completa con la tarea normal de acomodo.
    await run(env, op, 'putaway.confirm', { taskId: out.putawayTaskId, toLocationCode: 'A-01-01-01' });
  });

  it('reacondicionar retiene la pieza y genera trabajo de VAS que decide su destino', async () => {
    const good = await pendingLine('RMA-1');
    const out = await run(env, op, 'rma.inspect', { receiptLineId: good, qty: 1, disposition: 'recondition', instructions: 'Cambiar empaque' });
    expect(out.vasTaskId).toBeTruthy();
    expect((await statusAt('DEV-01', 'CABLE')).find((b) => b.status === 'hold')).toMatchObject({ qty: 1 });
    await expect(run(env, op, 'vas.task_complete', { taskId: out.vasTaskId })).rejects.toThrow(/restock/);
    const done = await run(env, op, 'vas.task_complete', { taskId: out.vasTaskId, outcome: 'restock', note: 'Empaque nuevo' });
    expect(done.done).toBe(true);
    expect(done.putawayTaskId).toBeTruthy();
  });

  it('destruir pide aprobación de otra persona y deja evidencia', async () => {
    const dmg = await pendingLine('RMA-1', 'damaged');
    const input = { receiptLineId: dmg, qty: 1, disposition: 'destroy', reason: 'Roto sin reparación' };
    // Sin evidencia ni siquiera se ejecuta después de aprobar: se pide desde el principio.
    const noEvidence = await env.services.bus.execute(op, 'rma.inspect', input);
    expect(noEvidence.status).toBe('pending_approval');
    await expect(run(env, sup, 'approval.decide', { approvalId: (noEvidence as { approvalId: string }).approvalId, decision: 'approve' }))
      .rejects.toThrow(/evidencia/);
    const out = await env.services.bus.execute(op, 'rma.inspect', { ...input, evidence: { method: 'Triturado', witness: 'Laura Pérez', reference: 'ACTA-001' } });
    expect(out.status).toBe('pending_approval');
    // Quien la pidió no puede aprobarla.
    await expect(run(env, op, 'approval.decide', { approvalId: (out as { approvalId: string }).approvalId, decision: 'approve' })).rejects.toThrow();
    const res = await run(env, sup, 'approval.decide', { approvalId: (out as { approvalId: string }).approvalId, decision: 'approve' });
    expect(res.status).toBe('executed');
    const [d] = await env.sql`SELECT method, witness, evidence_ref, approval_id FROM wms.disposal ORDER BY created_at DESC LIMIT 1`;
    expect(d).toMatchObject({ method: 'Triturado', witness: 'Laura Pérez', evidence_ref: 'ACTA-001' });
    expect(d!.approval_id).toBeTruthy();
    const [m] = await env.sql`SELECT movement_type, category FROM wms.inventory_movement WHERE movement_type = 'dispose' ORDER BY id DESC LIMIT 1`;
    expect(m).toMatchObject({ movement_type: 'dispose', category: 'damage' });
    // La evidencia es inmutable.
    await expect(env.sql`UPDATE wms.disposal SET witness = 'otra persona'`).rejects.toThrow(/inmutable/);
  });

  it('no se cierra una RMA con piezas sin inspeccionar; al cerrar emite el resultado para reembolso', async () => {
    const [blind] = await env.sql`SELECT id, rma_number FROM wms.rma WHERE kind = 'blind' LIMIT 1`;
    await expect(run(env, sup, 'rma.close', { rmaId: blind!.id, reason: 'Revisada' })).rejects.toThrow(/sin inspeccionar/);
    await run(env, sup, 'rma.inspect', { warehouseCode: 'WH1', rmaNumber: blind!.rma_number, sku: 'CABLE', qty: 1, disposition: 'quarantine' });
    const closed = await run(env, sup, 'rma.close', { rmaId: blind!.id, reason: 'Revisada con el cliente' });
    expect(closed.lines[0]).toMatchObject({ sku: 'CABLE', received: 1, dispositions: { quarantine: 1 } });
    // RMA-TEL se cerró sola al inspeccionar lo recibido (aunque fuera una serie ajena, queda marcada en su línea).
    const [tel] = await env.sql`SELECT status FROM wms.rma WHERE rma_number = 'RMA-TEL'`;
    expect(tel!.status).toBe('closed');
    // RMA-TARDE nunca recibió nada: se cierra a mano y el resultado dice que no llegó.
    const [r] = await env.sql`SELECT id FROM wms.rma WHERE rma_number = 'RMA-TARDE'`;
    const res = await run(env, sup, 'rma.close', { rmaId: r!.id, reason: 'El cliente no envió la mercancía' });
    expect(res.lines[0]).toMatchObject({ sku: 'CABLE', authorized: 1, received: 0 });
    await expect(run(env, op, 'rma.receive_open', { warehouseCode: 'WH1', locationCode: 'DEV-01', rmaNumber: 'RMA-TARDE' })).rejects.toThrow(/cerrada/);
  });

  it('una tienda que no inspecciona: lo que llega bien regresa directo a disponible', async () => {
    await run(env, env.admin, 'setting.set', { key: 'returns.inspection_required', scopeKind: 'warehouse', scopeCode: 'WH1', value: false });
    const orderId = await shipOrder('PED-TIENDA', [{ sku: 'CABLE', qty: 2 }]);
    expect(orderId).toBeTruthy();
    await run(env, sup, 'rma.create', { warehouseCode: 'WH1', rmaNumber: 'RMA-TIENDA', orderNumber: 'PED-TIENDA', reason: 'Cambio de opinión', lines: [{ sku: 'CABLE', qty: 2 }] });
    const rec = await run(env, op, 'rma.receive_open', { warehouseCode: 'WH1', locationCode: 'DEV-01', rmaNumber: 'RMA-TIENDA' });
    const a = await run(env, op, 'rma.receive_line', { returnReceiptId: rec.returnReceiptId, sku: 'CABLE', qty: 1 });
    expect(a).toMatchObject({ status: 'available', inspectionPending: false });
    // Una pieza dañada sigue yendo a inspección aunque la tienda no inspeccione.
    const b = await run(env, op, 'rma.receive_line', { returnReceiptId: rec.returnReceiptId, sku: 'CABLE', qty: 1, condition: 'damaged' });
    expect(b.inspectionPending).toBe(true);
    await run(env, env.admin, 'setting.clear', { key: 'returns.inspection_required', scopeKind: 'warehouse', scopeCode: 'WH1' });
  });

  it('una RMA con mercancía recibida no se cancela', async () => {
    const [r] = await env.sql`SELECT id FROM wms.rma WHERE rma_number = 'RMA-TIENDA'`;
    await expect(run(env, sup, 'rma.cancel', { rmaId: r!.id, reason: 'Error' })).rejects.toThrow(/ciérrala/);
  });
});

describe('devolución a proveedor (RTV)', () => {
  it('surte desde retenido o dañado, no mezcla con disponible, embarca y avisa', async () => {
    const rtv = await run(env, sup, 'rtv.create', {
      warehouseCode: 'WH1', supplierCode: 'PROV1', vendorAuth: 'AUT-77', reason: 'Lote caducado',
      lines: [{ sku: 'LECHE', qty: 2, lotCode: 'L-VENCIDO' }],
    });
    expect(rtv.warnings).toEqual([]);
    // Disponible no se toma para la RTV.
    await expect(run(env, op, 'rtv.pick', { rtvId: rtv.rtvId, locationCode: 'A-01-01-02', sku: 'LECHE', qty: 2, lotCode: 'L-VENCIDO', stagingLocationCode: 'SHP-01' }))
      .rejects.toThrow(/no hay 2 de LECHE/);
    await expect(run(env, sup, 'rtv.ship', { rtvId: rtv.rtvId })).rejects.toThrow(/nada surtido/);
    await run(env, op, 'rtv.pick', { rtvId: rtv.rtvId, locationCode: 'DEV-01', sku: 'LECHE', qty: 1, lotCode: 'L-VENCIDO', stagingLocationCode: 'SHP-01' });
    await expect(run(env, sup, 'rtv.ship', { rtvId: rtv.rtvId })).rejects.toThrow(/no está completa/);
    // Error humano: surtió a la mesa equivocada; se regresa y se vuelve a surtir.
    await run(env, sup, 'rtv.unpick', { rtvId: rtv.rtvId, sku: 'LECHE', qty: 1, toLocationCode: 'DEV-01', reason: 'Mesa equivocada' });
    expect(await statusAt('DEV-01', 'LECHE')).toEqual([{ status: 'hold', qty: 2 }]);
    await run(env, op, 'rtv.pick', { rtvId: rtv.rtvId, locationCode: 'DEV-01', sku: 'LECHE', qty: 2, lotCode: 'L-VENCIDO', stagingLocationCode: 'SHP-01' });
    expect(await statusAt('SHP-01', 'LECHE')).toEqual([{ status: 'hold', qty: 2 }]);
    const shipped = await run(env, sup, 'rtv.ship', { rtvId: rtv.rtvId, trackingNumber: 'GUIA-1' });
    expect(shipped.lines[0]).toMatchObject({ sku: 'LECHE', shipped: 2 });
    const [ev] = await env.sql`SELECT payload FROM wms.outbox_event WHERE event_type = 'rtv.shipped'`;
    expect(ev!.payload).toMatchObject({ supplierCode: 'PROV1', trackingNumber: 'GUIA-1' });
    await expect(run(env, sup, 'rtv.ship', { rtvId: rtv.rtvId })).rejects.toThrow(/ya está shipped/);
  });

  it('cancelar a medias regresa lo surtido con su estado', async () => {
    await run(env, env.admin, 'inventory.change_status', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'CABLE', qty: 2, from: 'available', to: 'damaged', reason: 'Golpe en montacargas' });
    const rtv = await run(env, sup, 'rtv.create', { warehouseCode: 'WH1', supplierCode: 'PROV1', reason: 'Defecto de fábrica', lines: [{ sku: 'CABLE', qty: 5 }] });
    expect(rtv.warnings[0]).toMatch(/CABLE/);
    await run(env, op, 'rtv.pick', { rtvId: rtv.rtvId, locationCode: 'A-01-01-01', sku: 'CABLE', qty: 2, stagingLocationCode: 'SHP-01' });
    await expect(run(env, sup, 'rtv.cancel', { rtvId: rtv.rtvId, reason: 'El proveedor no aceptó' })).rejects.toThrow(/indica a qué ubicación/);
    const out = await run(env, sup, 'rtv.cancel', { rtvId: rtv.rtvId, reason: 'El proveedor no aceptó', returnToLocationCode: 'A-01-01-01' });
    expect(out.returned).toBe(2);
    expect((await statusAt('A-01-01-01', 'CABLE')).find((b) => b.status === 'damaged')).toMatchObject({ qty: 2 });
  });

  it('destruir inventario dañado fuera de devoluciones también pide aprobación y no acepta disponible', async () => {
    const ev = { method: 'Reciclaje', witness: 'Auditor externo', reference: 'CERT-99' };
    const out = await env.services.bus.execute(sup, 'disposal.create', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'CABLE', qty: 1, status: 'available', reason: 'Prueba', evidence: ev });
    expect(out.status).toBe('pending_approval');
    await expect(run(env, env.admin, 'approval.decide', { approvalId: (out as { approvalId: string }).approvalId, decision: 'approve' })).rejects.toThrow(/disponible/);
    // El operador no destruye: no tiene el permiso.
    await expect(env.services.bus.execute(op, 'disposal.create', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'CABLE', qty: 1, status: 'damaged', reason: 'x x x', evidence: ev })).rejects.toThrow(/permiso/);
    const ok = await env.services.bus.execute(sup, 'disposal.create', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'CABLE', qty: 2, status: 'damaged', reason: 'Golpe', evidence: ev });
    await run(env, env.admin, 'approval.decide', { approvalId: (ok as { approvalId: string }).approvalId, decision: 'approve' });
    const list = await query(env, sup, 'view.disposals', { warehouseCode: 'WH1' });
    expect(list.length).toBe(2);
  });

  it('el libro de movimientos cuadra con los saldos', async () => {
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
    const rmas = await query(env, sup, 'view.rmas', { warehouseCode: 'WH1' });
    expect(rmas.length).toBeGreaterThan(3);
  });
});
