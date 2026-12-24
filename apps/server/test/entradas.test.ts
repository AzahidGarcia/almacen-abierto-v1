// Entradas al nivel de un almacén real: tipos de recepción, excepciones de
// andén, calidad y acomodo con sus excepciones. Cada bloque `it` prueba un
// proceso o una excepción del catálogo en docs/procesos/entradas.md.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Actor } from '../src/core/types.js';
import { BASE_FLOWS } from '../src/modules/ui.js';
import { basicWarehouse, createTestEnv, ledgerMatchesBalances, makeUser, query, run, type TestEnv } from './helpers.js';

let env: TestEnv;
let op1: Actor;
let op2: Actor;
let sup: Actor;

const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const exec = (actor: Actor, name: string, input: unknown) => env.services.bus.execute(actor, name, input);
const setting = (key: string, scopeKind: string, value: unknown, scopeCode?: string) =>
  run(env, env.admin, 'setting.set', { key, scopeKind, scopeCode, value });
const clear = (key: string, scopeKind: string, scopeCode?: string) => run(env, env.admin, 'setting.clear', { key, scopeKind, scopeCode });
const openBlind = () => run(env, op1, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01' });
const task = async (id: string) => (await env.sql`SELECT t.*, tl.code AS to_code FROM wms.task t LEFT JOIN wms.location tl ON tl.id = t.to_location_id WHERE t.id = ${id}`)[0]!;
const events = (type: string) => env.sql`SELECT payload FROM wms.outbox_event WHERE event_type = ${type} ORDER BY id`;

beforeAll(async () => {
  env = await createTestEnv();
  const a = env.admin;
  await basicWarehouse(env, 'WH1');
  await run(env, a, 'warehouse.create', { code: 'WH2', name: 'Almacén origen' });
  // Zonas especiales con secuencia alta para no estorbar a la sugerencia normal.
  const zone = (code: string, kind: string) => run(env, a, 'zone.create', { warehouseCode: 'WH1', code, name: code, kind });
  const loc = (zoneCode: string, code: string, role: string, extra: Record<string, unknown> = {}) =>
    run(env, a, 'location.create', { warehouseCode: 'WH1', zoneCode, code, role, pickSequence: 900, ...extra });
  await zone('QC', 'quarantine'); await loc('QC', 'QC-01', 'quarantine');
  await zone('RET', 'returns'); await loc('RET', 'DEV-01', 'returns');
  await zone('PEND', 'returns'); await loc('PEND', 'PEND-01', 'returns', { pickSequence: 999 });
  await zone('PICKZ', 'pick'); await loc('PICKZ', 'P-01', 'pick');
  await zone('LLENA', 'storage'); await loc('LLENA', 'LL-01', 'storage', { maxUnits: 5, pickSequence: 950 });
  await zone('OVF', 'bulk'); await loc('OVF', 'OVF-01', 'storage', { pickSequence: 990 });
  await loc('SHIP', 'STG-01', 'staging');

  await run(env, a, 'partner.create', { kind: 'supplier', code: 'PROV1', name: 'Proveedor Uno' });
  await run(env, a, 'partner.create', { kind: 'supplier', code: 'PROV2', name: 'Proveedor Dos' });
  await run(env, a, 'item_class.create', { code: 'FRIO', name: 'Refrigerados' });
  await run(env, a, 'item_class.create', { code: 'FARMA', name: 'Farmacia' });
  await run(env, a, 'item.create', { sku: 'TOR', description: 'Tornillo', uoms: [{ uom: 'CAJA', factor: 12, barcode: '7501-CAJA' }] });
  await run(env, a, 'item.create', { sku: 'GALLETA', description: 'Galleta' });
  await run(env, a, 'item.create', { sku: 'LECHE', description: 'Leche', itemClassCode: 'FRIO', lotControlled: true, expiryControlled: true });
  await run(env, a, 'item.create', { sku: 'TV', description: 'Televisor', serialControlled: true });
  await run(env, a, 'item.create', { sku: 'MED', description: 'Medicamento', itemClassCode: 'FARMA', lotControlled: true, expiryControlled: true });
  await setting('inbound.temperature_range_c', 'item_class', { min: 0, max: 5 }, 'FRIO');
  op1 = await makeUser(env, 'op1', ['operator']);
  op2 = await makeUser(env, 'op2', ['operator']);
  sup = { ...(await makeUser(env, 'sup1', ['supervisor'])), mfaVerified: true };
});
afterAll(async () => env?.close());

describe('tipos de recepción', () => {
  it('orden de compra sin ASN, recibida por caja; se cierra sola al completarse', async () => {
    await run(env, sup, 'asn.create', { warehouseCode: 'WH1', asnNumber: 'OC-100', docKind: 'purchase_order', supplierCode: 'PROV1', lines: [{ sku: 'TOR', qty: 36 }] });
    const rec = await run(env, op1, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', poNumber: 'OC-100' });
    const byUom = await run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'TOR', qty: 2, uom: 'CAJA' });
    expect(byUom.qty).toBe(24);
    // Por código de barras de la caja: el factor sale del código.
    const byBarcode = await run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: '7501-CAJA', qty: 1 });
    expect(byBarcode.qty).toBe(12);
    await expect(run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'TOR', qty: 1, uom: 'TARIMA' })).rejects.toThrow(/no tiene la unidad TARIMA/);
    const closed = await run(env, op1, 'receipt.close', { receiptId: rec.receiptId });
    expect(closed.documentStatus).toBe('closed');
    const [doc] = await env.sql`SELECT status, doc_kind FROM wms.asn WHERE asn_number = 'OC-100'`;
    expect(doc).toMatchObject({ status: 'closed', doc_kind: 'purchase_order' });
  });

  it('un ASN se recibe en varias entregas parciales', async () => {
    await run(env, sup, 'asn.create', { warehouseCode: 'WH1', asnNumber: 'ASN-P', lines: [{ sku: 'GALLETA', qty: 100 }] });
    const r1 = await run(env, op1, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', asnNumber: 'ASN-P' });
    await run(env, op1, 'receipt.receive_line', { receiptId: r1.receiptId, sku: 'GALLETA', qty: 60 });
    expect((await run(env, op1, 'receipt.close', { receiptId: r1.receiptId })).documentStatus).toBe('receiving');
    const r2 = await run(env, op2, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', asnNumber: 'ASN-P' });
    await run(env, op2, 'receipt.receive_line', { receiptId: r2.receiptId, sku: 'GALLETA', qty: 40 });
    const c2 = await run(env, op2, 'receipt.close', { receiptId: r2.receiptId });
    expect(c2).toMatchObject({ documentStatus: 'closed', differences: [] });
  });

  it('cierre con faltante: el supervisor cierra el documento, se registra cada faltante y se avisa por evento', async () => {
    await run(env, sup, 'asn.create', { warehouseCode: 'WH1', asnNumber: 'ASN-S', supplierCode: 'PROV1', lines: [{ sku: 'GALLETA', qty: 50 }] });
    const rec = await run(env, op1, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', asnNumber: 'ASN-S' });
    await run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'GALLETA', qty: 30 });
    const [asn] = await env.sql`SELECT id FROM wms.asn WHERE asn_number = 'ASN-S'`;
    await expect(run(env, sup, 'asn.close_short', { asnId: asn!.id, reason: 'El proveedor no tiene más' })).rejects.toThrow(/sigue abierta/);
    await run(env, op1, 'receipt.close', { receiptId: rec.receiptId });
    // El operador no puede cerrar con faltante: es decisión del supervisor.
    await expect(run(env, op1, 'asn.close_short', { asnId: asn!.id, reason: 'El proveedor no tiene más' })).rejects.toThrow(/permiso/);
    const res = await run(env, sup, 'asn.close_short', { asnId: asn!.id, reason: 'El proveedor no tiene más' });
    expect(res.differences).toEqual([expect.objectContaining({ sku: 'GALLETA', expected_qty: 50, received_qty: 30, difference: -20 })]);
    const [d] = await env.sql`SELECT kind, qty::float FROM wms.receipt_discrepancy WHERE asn_id = ${asn!.id} AND kind = 'short'`;
    expect(d).toMatchObject({ kind: 'short', qty: 20 });
    const ev = await events('asn.discrepancies');
    expect(ev.at(-1)!.payload).toMatchObject({ asnNumber: 'ASN-S', closedShort: true });
  });

  it('traspaso entre almacenes: punto de enganche para el bloque de traspasos', async () => {
    await run(env, sup, 'asn.expect_transfer', { warehouseCode: 'WH1', transferNumber: 'TR-1', sourceWarehouseCode: 'WH2', lines: [{ sku: 'GALLETA', qty: 5 }] });
    const rec = await run(env, op1, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', transferNumber: 'TR-1' });
    await run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'GALLETA', qty: 4 });
    await run(env, op1, 'receipt.close', { receiptId: rec.receiptId });
    const [asn] = await env.sql`SELECT id FROM wms.asn WHERE asn_number = 'TR-1'`;
    await run(env, sup, 'asn.close_short', { asnId: asn!.id, reason: 'Llegó una pieza menos' });
    const ev = await events('transfer.received');
    expect(ev.at(-1)!.payload).toMatchObject({ transferNumber: 'TR-1', differences: [expect.objectContaining({ difference: -1 })] });
  });

  it('recepción ciega y tarima completa (LPN) de un escaneo', async () => {
    const blind = await openBlind();
    const l = await run(env, op1, 'receipt.receive_line', { receiptId: blind.receiptId, sku: 'GALLETA', qty: 3 });
    expect(l.status).toBe('available');

    await run(env, sup, 'asn.create', {
      warehouseCode: 'WH1', asnNumber: 'ASN-PAL',
      lines: [{ sku: 'TOR', qty: 24, lpnCode: 'PAL-1' }, { sku: 'GALLETA', qty: 10, lpnCode: 'PAL-1' }],
    });
    const rec = await run(env, op1, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', asnNumber: 'ASN-PAL' });
    await expect(run(env, op1, 'receipt.receive_lpn', { receiptId: rec.receiptId, lpnCode: 'PAL-9' })).rejects.toThrow(/tarima PAL-9/);
    const pal = await run(env, op1, 'receipt.receive_lpn', { receiptId: rec.receiptId, lpnCode: 'PAL-1' });
    expect(pal.lines).toHaveLength(2);
    // Lo de la misma tarima va junto.
    const [t1, t2] = [await task(pal.lines[0].putawayTaskId), await task(pal.lines[1].putawayTaskId)];
    expect(t2.to_location_id).toBe(t1.to_location_id);
    await expect(run(env, op1, 'receipt.receive_lpn', { receiptId: rec.receiptId, lpnCode: 'PAL-1' })).rejects.toThrow(/ya se recibió/);
    const done = await run(env, op1, 'putaway.confirm_lpn', { warehouseCode: 'WH1', lpnCode: 'PAL-1', toLocationCode: t1.to_code });
    expect(done.tasks).toBe(2);
    const bal = await env.sql`SELECT b.qty::float FROM wms.inventory_balance b JOIN wms.lpn ON lpn.id = b.lpn_id WHERE lpn.code = 'PAL-1' AND b.qty > 0 AND b.location_id = ${t1.to_location_id}`;
    expect(bal).toHaveLength(2);
    // La misma etiqueta no puede usarse para otra tarima mientras tenga inventario en otro lugar.
    await expect(run(env, op1, 'receipt.receive_line', { receiptId: blind.receiptId, sku: 'TOR', qty: 1, lpnCode: 'PAL-1' })).rejects.toThrow(/ya tiene inventario/);
  });
});

describe('excepciones de recepción', () => {
  it('sobre-recepción: con tolerancia se recibe y queda como sobrante; arriba, se rechaza o pide aprobación según el ajuste', async () => {
    await run(env, sup, 'asn.create', { warehouseCode: 'WH1', asnNumber: 'ASN-OVER', lines: [{ sku: 'GALLETA', qty: 10 }] });
    const rec = await run(env, op1, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', asnNumber: 'ASN-OVER' });
    expect((await exec(op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'GALLETA', qty: 12 })).status).toBe('pending_approval');
    await setting('inbound.over_receipt_action', 'warehouse', 'reject', 'WH1');
    await expect(run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'GALLETA', qty: 12 })).rejects.toThrow(/No se permite recibir de más/);
    await clear('inbound.over_receipt_action', 'warehouse', 'WH1');
    await setting('inbound.over_receipt_tolerance_pct', 'item', 50, 'GALLETA');
    await run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'GALLETA', qty: 12 });
    const closed = await run(env, op1, 'receipt.close', { receiptId: rec.receiptId });
    expect(closed.documentStatus).toBe('closed');
    const [d] = await env.sql`SELECT d.qty::float FROM wms.receipt_discrepancy d JOIN wms.asn a ON a.id = d.asn_id WHERE a.asn_number = 'ASN-OVER' AND d.kind = 'over'`;
    expect(d!.qty).toBe(2);
    await clear('inbound.over_receipt_tolerance_pct', 'item', 'GALLETA');
  });

  it('artículo que no viene en el ASN: se rechaza, se aprueba o se acepta con discrepancia según el ajuste', async () => {
    await run(env, sup, 'asn.create', { warehouseCode: 'WH1', asnNumber: 'ASN-NO', lines: [{ sku: 'TOR', qty: 5 }] });
    const rec = await run(env, op1, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', asnNumber: 'ASN-NO' });
    await expect(run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'GALLETA', qty: 1 })).rejects.toThrow(/no viene en el ASN/);
    await setting('inbound.unexpected_item_action', 'warehouse', 'approve', 'WH1');
    expect((await exec(op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'GALLETA', qty: 1 })).status).toBe('pending_approval');
    await setting('inbound.unexpected_item_action', 'warehouse', 'accept', 'WH1');
    const line = await run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'GALLETA', qty: 1 });
    const [d] = await env.sql`SELECT kind, status FROM wms.receipt_discrepancy WHERE receipt_line_id = ${line.receiptLineId}`;
    expect(d).toMatchObject({ kind: 'not_on_asn', status: 'open' });
    await clear('inbound.unexpected_item_action', 'warehouse', 'WH1');
  });

  it('artículo desconocido: queda retenido en pendientes con investigación; se identifica o se devuelve', async () => {
    await setting('inbound.unknown_item_location', 'warehouse', 'PEND-01', 'WH1');
    const rec = await openBlind();
    await expect(run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'ZZZ999', qty: 6 })).rejects.toThrow(/receive_unknown/);
    const u = await run(env, op1, 'receipt.receive_unknown', { receiptId: rec.receiptId, scannedCode: 'ZZZ999', qty: 6, description: 'Caja azul sin etiqueta' });
    expect(u).toMatchObject({ location: 'PEND-01', status: 'hold' });
    const [held] = await env.sql`SELECT b.qty::float, b.status FROM wms.inventory_balance b JOIN wms.item it ON it.id = b.item_id
                                  JOIN wms.location l ON l.id = b.location_id WHERE it.sku = 'DESCONOCIDO' AND l.code = 'PEND-01' AND b.qty > 0`;
    expect(held).toMatchObject({ qty: 6, status: 'hold' });
    // Datos maestros da de alta el artículo y el supervisor cierra la investigación.
    await run(env, env.admin, 'item.create', { sku: 'NUEVO', description: 'Artículo nuevo' });
    const res = await run(env, sup, 'receipt.resolve_unknown', { investigationId: u.investigationId, action: 'identify', sku: 'NUEVO', resolution: 'Alta nueva del proveedor' });
    expect(res).toMatchObject({ status: 'available', qty: 6 });
    expect((await task(res.putawayTaskId)).from_location_id).toBeTruthy();
    const [d] = await env.sql`SELECT status FROM wms.receipt_discrepancy WHERE id = ${u.investigationId}`;
    expect(d!.status).toBe('resolved');
    // Otro desconocido se devuelve al proveedor.
    const u2 = await run(env, op1, 'receipt.receive_unknown', { receiptId: rec.receiptId, scannedCode: 'XX', qty: 2, description: 'No es nuestro' });
    await run(env, sup, 'receipt.resolve_unknown', { investigationId: u2.investigationId, action: 'return_to_vendor', resolution: 'Se lo llevó el chofer' });
    const [left] = await env.sql`SELECT coalesce(sum(b.qty),0)::float AS q FROM wms.inventory_balance b JOIN wms.item it ON it.id = b.item_id WHERE it.sku = 'DESCONOCIDO'`;
    expect(left!.q).toBe(0);
  });

  it('código que no lee: se teclea, queda registrado; se puede prohibir por artículo', async () => {
    const rec = await openBlind();
    const l = await run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'GALLETA', qty: 1, keyed: true, keyedReason: 'Etiqueta rota' });
    expect(l.keyed).toBe(true);
    const [d] = await env.sql`SELECT kind, status FROM wms.receipt_discrepancy WHERE receipt_line_id = ${l.receiptLineId}`;
    expect(d).toMatchObject({ kind: 'keyed_entry', status: 'open' });
    await setting('inbound.allow_keyed_entry', 'item', false, 'GALLETA');
    await expect(run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'GALLETA', qty: 1, keyed: true })).rejects.toThrow(/no se permite teclear/);
    await clear('inbound.allow_keyed_entry', 'item', 'GALLETA');
  });

  it('lote o caducidad faltante, caducado y vida útil menor a la mínima', async () => {
    const rec = await openBlind();
    const base = { receiptId: rec.receiptId, sku: 'LECHE', qty: 10, temperatureC: 3 };
    await expect(run(env, op1, 'receipt.receive_line', { ...base, expiryDate: inDays(60) })).rejects.toThrow(/captura el lote/);
    await expect(run(env, op1, 'receipt.receive_line', { ...base, lotCode: 'L1' })).rejects.toThrow(/caducidad/);
    await expect(run(env, op1, 'receipt.receive_line', { ...base, lotCode: 'LV', expiryDate: inDays(-1) })).rejects.toThrow(/caducado/);
    await setting('inbound.min_shelf_life_days', 'item', 30, 'LECHE');
    await expect(run(env, op1, 'receipt.receive_line', { ...base, lotCode: 'LC', expiryDate: inDays(10) })).rejects.toThrow(/mínimo para recibir es 30/);
    await setting('inbound.short_shelf_life_action', 'item', 'approve', 'LECHE');
    expect((await exec(op1, 'receipt.receive_line', { ...base, lotCode: 'LC', expiryDate: inDays(10) })).status).toBe('pending_approval');
    await setting('inbound.short_shelf_life_action', 'item', 'quarantine', 'LECHE');
    const q = await run(env, op1, 'receipt.receive_line', { ...base, lotCode: 'LC', expiryDate: inDays(10) });
    expect(q.status).toBe('quarantine');
    const [ins] = await env.sql`SELECT hold_reason FROM wms.inbound_inspection WHERE inspection_number = ${q.inspectionNumber}`;
    expect(ins!.hold_reason).toBe('short_shelf_life');
    const ok = await run(env, op1, 'receipt.receive_line', { ...base, lotCode: 'LOK', expiryDate: inDays(90) });
    expect(ok.status).toBe('available');
    await clear('inbound.min_shelf_life_days', 'item', 'LECHE');
    await clear('inbound.short_shelf_life_action', 'item', 'LECHE');
  });

  it('lote distinto al que anuncia el ASN: se recibe y queda abierta para revisar', async () => {
    await run(env, sup, 'asn.create', { warehouseCode: 'WH1', asnNumber: 'ASN-LOTE', lines: [{ sku: 'LECHE', qty: 5, lotCode: 'A1', expiryDate: inDays(60) }] });
    const rec = await run(env, op1, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', asnNumber: 'ASN-LOTE' });
    const l = await run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'LECHE', qty: 5, lotCode: 'B7', expiryDate: inDays(50), temperatureC: 2 });
    const [d] = await env.sql`SELECT kind, status, detail FROM wms.receipt_discrepancy WHERE receipt_line_id = ${l.receiptLineId}`;
    expect(d).toMatchObject({ kind: 'lot_mismatch', status: 'open', detail: { received: 'B7', expected: ['A1'] } });
  });

  it('temperatura fuera de rango: se rechaza o entra retenida para calidad', async () => {
    const rec = await openBlind();
    const base = { receiptId: rec.receiptId, sku: 'LECHE', qty: 5, lotCode: 'LT', expiryDate: inDays(60) };
    await expect(run(env, op1, 'receipt.receive_line', base)).rejects.toThrow(/temperatura/);
    await expect(run(env, op1, 'receipt.receive_line', { ...base, temperatureC: 9 })).rejects.toThrow(/fuera del rango 0 a 5/);
    await setting('inbound.temperature_out_of_range_action', 'item_class', 'quarantine', 'FRIO');
    const q = await run(env, op1, 'receipt.receive_line', { ...base, temperatureC: 9 });
    expect(q.status).toBe('quarantine');
    expect(q.holdReasons[0]).toMatch(/9 °C/);
    await clear('inbound.temperature_out_of_range_action', 'item_class', 'FRIO');
  });

  it('serie duplicada o faltante', async () => {
    const rec = await openBlind();
    await run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'TV', qty: 1, serial: 'S-001' });
    await expect(run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'TV', qty: 1, serial: 'S-001' })).rejects.toThrow(/ya existe en el almacén/);
    await expect(run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'TV', qty: 1 })).rejects.toThrow(/serie/);
    await expect(run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'TV', qty: 2, serial: 'S-002' })).rejects.toThrow(/una pieza/);
  });

  it('mercancía dañada: se separa con su motivo, va a devoluciones y cuenta en el documento', async () => {
    await run(env, sup, 'asn.create', { warehouseCode: 'WH1', asnNumber: 'ASN-DAN', lines: [{ sku: 'TOR', qty: 10 }] });
    const rec = await run(env, op1, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', asnNumber: 'ASN-DAN' });
    await expect(run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'TOR', qty: 10, damagedQty: 3 })).rejects.toThrow(/motivo del daño/);
    const l = await run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'TOR', qty: 10, damagedQty: 3, damageReason: 'golpe' });
    expect(l).toMatchObject({ qty: 10, damagedQty: 3, status: 'available' });
    expect(l.damaged.suggestedLocation).toBe('DEV-01');
    const [line] = await env.sql`SELECT received_qty::float, damaged_qty::float FROM wms.asn_line al JOIN wms.asn a ON a.id = al.asn_id WHERE a.asn_number = 'ASN-DAN'`;
    expect(line).toMatchObject({ received_qty: 10, damaged_qty: 3 });
    const [d] = await env.sql`SELECT reason_code, qty::float FROM wms.receipt_discrepancy WHERE kind = 'damaged' AND receipt_id = ${rec.receiptId}`;
    expect(d).toMatchObject({ reason_code: 'golpe', qty: 3 });
    // Lo dañado no se puede acomodar en almacenaje normal.
    await expect(run(env, op1, 'putaway.confirm', { taskId: l.damaged.putawayTaskId, toLocationCode: 'B-01-01-01', overrideReason: 'Ahí cabe' }))
      .rejects.toThrow(/solo se acomoda en: returns, quarantine/);
  });

  it('rechazo en andén: no entra al inventario y el documento queda pendiente', async () => {
    await run(env, sup, 'asn.create', { warehouseCode: 'WH1', asnNumber: 'ASN-REF', lines: [{ sku: 'TOR', qty: 10 }] });
    const rec = await run(env, op1, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', asnNumber: 'ASN-REF' });
    const ref = await run(env, op1, 'receipt.refuse', { receiptId: rec.receiptId, sku: 'TOR', qty: 4, reason: 'damaged', note: 'Cajas mojadas' });
    expect(ref.qty).toBe(4);
    await run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'TOR', qty: 6 });
    expect((await run(env, op1, 'receipt.close', { receiptId: rec.receiptId })).documentStatus).toBe('receiving');
    const [asn] = await env.sql`SELECT id FROM wms.asn WHERE asn_number = 'ASN-REF'`;
    const detail = await query(env, sup, 'view.asn', { asnId: asn!.id });
    expect(detail.lines[0]).toMatchObject({ received_qty: 6, refused_qty: 4 });
  });

  it('llegada tarde, sin cita, o sin cita con aprobación obligatoria', async () => {
    await run(env, sup, 'asn.create', { warehouseCode: 'WH1', asnNumber: 'ASN-TARDE', lines: [{ sku: 'TOR', qty: 1 }] });
    await run(env, sup, 'asn.create', { warehouseCode: 'WH1', asnNumber: 'ASN-SINCITA', lines: [{ sku: 'TOR', qty: 1 }] });
    await run(env, sup, 'dock.schedule', {
      warehouseCode: 'WH1', dockLocationCode: 'REC-01', kind: 'inbound', reference: 'ASN-TARDE',
      startsAt: new Date(Date.now() - 2 * 3_600_000).toISOString(), minutes: 30,
    });
    const late = await run(env, op1, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', asnNumber: 'ASN-TARDE' });
    expect(late.arrival).toBe('late');
    const [appt] = await env.sql`SELECT status FROM wms.dock_appointment WHERE reference = 'ASN-TARDE'`;
    expect(appt!.status).toBe('arrived');
    const [d] = await env.sql`SELECT kind FROM wms.receipt_discrepancy WHERE receipt_id = ${late.receiptId}`;
    expect(d!.kind).toBe('late_arrival');
    await setting('inbound.appointment_policy', 'warehouse', 'approve', 'WH1');
    expect((await exec(op1, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', asnNumber: 'ASN-SINCITA' })).status).toBe('pending_approval');
    await clear('inbound.appointment_policy', 'warehouse', 'WH1');
    const none = await run(env, op1, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', asnNumber: 'ASN-SINCITA' });
    expect(none.arrival).toBe('unscheduled');
  });

  it('corregir una línea mal recibida: reversa auditada, nunca se borra', async () => {
    await run(env, sup, 'asn.create', { warehouseCode: 'WH1', asnNumber: 'ASN-COR', lines: [{ sku: 'GALLETA', qty: 8 }] });
    const rec = await run(env, op1, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', asnNumber: 'ASN-COR' });
    await setting('inbound.over_receipt_tolerance_pct', 'item', 50, 'GALLETA');
    const wrong = await run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'GALLETA', qty: 10 });
    await clear('inbound.over_receipt_tolerance_pct', 'item', 'GALLETA');
    // Otra persona necesita aprobación; quien capturó, dentro de la ventana, no.
    expect((await exec(op2, 'receipt.correct_line', { receiptLineId: wrong.receiptLineId, reason: 'Eran ocho piezas' })).status).toBe('pending_approval');
    const fixed = await run(env, op1, 'receipt.correct_line', { receiptLineId: wrong.receiptLineId, reason: 'Eran ocho piezas', replacement: { qty: 8 } });
    expect(fixed.replacement.qty).toBe(8);
    const [old] = await env.sql`SELECT voided, void_reason FROM wms.receipt_line WHERE id = ${wrong.receiptLineId}`;
    expect(old).toMatchObject({ voided: true, void_reason: 'Eran ocho piezas' });
    const [rev] = await env.sql`SELECT category FROM wms.inventory_movement WHERE id = ${fixed.reversalId}`;
    expect(rev!.category).toBe('human_error');
    const [line] = await env.sql`SELECT al.received_qty::float FROM wms.asn_line al JOIN wms.asn a ON a.id = al.asn_id WHERE a.asn_number = 'ASN-COR'`;
    expect(line!.received_qty).toBe(8);
    expect((await task(wrong.putawayTaskId)).status).toBe('cancelled');
    // Lo ya acomodado no se corrige desde la recepción.
    const t = await task(fixed.replacement.putawayTaskId);
    await run(env, op1, 'putaway.confirm', { taskId: t.id, toLocationCode: t.to_code });
    await expect(run(env, op1, 'receipt.correct_line', { receiptLineId: fixed.replacement.receiptLineId, reason: 'Otra vez mal' })).rejects.toThrow(/ya se acomodó/);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });
});

describe('calidad', () => {
  it('retención por política de la clase, muestra por porcentaje, dictamen parcial y devolución al proveedor', async () => {
    await setting('inbound.qa_inspection', 'item_class', { required: true, sampleMode: 'percent', sampleValue: 10 }, 'FARMA');
    const rec = await openBlind();
    const l = await run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'MED', qty: 50, lotCode: 'M1', expiryDate: inDays(400) });
    expect(l).toMatchObject({ status: 'quarantine', suggestedLocation: 'QC-01' });
    const [ins] = await env.sql`SELECT id, sample_qty::float, status FROM wms.inbound_inspection WHERE inspection_number = ${l.inspectionNumber}`;
    expect(ins).toMatchObject({ sample_qty: 5, status: 'pending' });
    // Lo retenido por calidad no se parte en varias ubicaciones.
    await expect(run(env, op1, 'putaway.confirm', { taskId: l.putawayTaskId, toLocationCode: 'QC-01', qty: 10 })).rejects.toThrow(/completo/);
    await run(env, op1, 'putaway.confirm', { taskId: l.putawayTaskId, toLocationCode: 'QC-01' });
    // El operador no dictamina: es de calidad/supervisión.
    await expect(run(env, op1, 'receipt.inspection_decide', { inspectionNumber: l.inspectionNumber, result: 'approved' })).rejects.toThrow(/permiso/);
    await expect(run(env, sup, 'receipt.inspection_decide', { inspectionNumber: l.inspectionNumber, result: 'partial', acceptedQty: 40, rejectedQty: 10 }))
      .rejects.toThrow(/dañado o devolver/);
    const dec = await run(env, sup, 'receipt.inspection_decide', {
      inspectionNumber: l.inspectionNumber, result: 'partial', acceptedQty: 40, rejectedQty: 10, disposition: 'return_to_vendor', note: 'Empaque abierto',
    });
    expect(dec).toMatchObject({ accepted: 40, rejected: 10 });
    expect(dec.releasedPutawayTaskId).toBeTruthy();
    const bal = await env.sql`SELECT b.status, b.qty::float FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id
                              JOIN wms.item it ON it.id = b.item_id WHERE it.sku = 'MED' AND l.code = 'QC-01' AND b.qty > 0 ORDER BY b.status`;
    expect(bal).toEqual([{ status: 'available', qty: 40 }, { status: 'hold', qty: 10 }]);
    await expect(run(env, sup, 'receipt.inspection_decide', { inspectionNumber: l.inspectionNumber, result: 'approved' })).rejects.toThrow(/ya tiene dictamen/);
    const rtv = await run(env, sup, 'receipt.return_to_vendor', { inspectionNumber: l.inspectionNumber });
    expect(rtv.qty).toBe(10);
    await expect(run(env, sup, 'receipt.return_to_vendor', { inspectionNumber: l.inspectionNumber })).rejects.toThrow(/ya se devolvió/);
    await clear('inbound.qa_inspection', 'item_class', 'FARMA');
  });

  it('muestreo por proveedor con cantidad fija; aprobado en el andén pasa directo a disponible y a acomodo', async () => {
    await setting('inbound.qa_inspection_by_supplier', 'org', [{ supplierCode: 'PROV2', required: true, sampleMode: 'fixed', sampleValue: 3 }]);
    await run(env, sup, 'asn.create', { warehouseCode: 'WH1', asnNumber: 'ASN-QA2', supplierCode: 'PROV2', lines: [{ sku: 'GALLETA', qty: 20 }] });
    const rec = await run(env, op1, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', asnNumber: 'ASN-QA2' });
    const l = await run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'GALLETA', qty: 20 });
    expect(l.status).toBe('quarantine');
    const [ins] = await env.sql`SELECT sample_qty::float FROM wms.inbound_inspection WHERE inspection_number = ${l.inspectionNumber}`;
    expect(ins!.sample_qty).toBe(3);
    const dec = await run(env, sup, 'receipt.inspection_decide', { inspectionNumber: l.inspectionNumber, result: 'approved' });
    expect((await task(l.putawayTaskId)).status).toBe('cancelled');
    const released = await task(dec.releasedPutawayTaskId);
    expect(released.payload.status).toBe('available');
    // Otro proveedor no se inspecciona.
    const other = await run(env, op1, 'receipt.receive_line', { receiptId: (await openBlind()).receiptId, sku: 'GALLETA', qty: 1 });
    expect(other.status).toBe('available');
    await clear('inbound.qa_inspection_by_supplier', 'org');
  });
});

describe('acomodo dirigido', () => {
  it('velocidad ABC: los artículos A van a su zona', async () => {
    await run(env, env.admin, 'item.create', { sku: 'RAPIDO', description: 'Alta rotación', attributes: { abc_class: 'A' } });
    await setting('inbound.putaway_abc_zones', 'warehouse', { A: ['PICKZ'] }, 'WH1');
    const l = await run(env, op1, 'receipt.receive_line', { receiptId: (await openBlind()).receiptId, sku: 'RAPIDO', qty: 5 });
    expect(l.suggestedLocation).toBe('P-01');
    expect(l.suggestionReason).toMatch(/clase A/);
    await clear('inbound.putaway_abc_zones', 'warehouse', 'WH1');
  });

  it('sin ubicación disponible: avisa y, con desborde configurado, manda ahí', async () => {
    await run(env, env.admin, 'item.create', { sku: 'GRANDE', description: 'No cabe' });
    await setting('inbound.putaway_zone_codes', 'item', ['LLENA'], 'GRANDE');
    const rec = await openBlind();
    const noLoc = await run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'GRANDE', qty: 10 });
    expect(noLoc.suggestedLocation).toBeNull();
    expect((await events('putaway.no_location')).length).toBeGreaterThan(0);
    await setting('inbound.putaway_overflow_location', 'warehouse', 'OVF-01', 'WH1');
    const ovf = await run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'GRANDE', qty: 10 });
    expect(ovf.suggestedLocation).toBe('OVF-01');
    expect((await events('putaway.overflow')).length).toBeGreaterThan(0);
    const [d] = await env.sql`SELECT count(*)::int AS n FROM wms.receipt_discrepancy WHERE kind = 'putaway_overflow' AND receipt_id = ${rec.receiptId}`;
    expect(d!.n).toBe(2);
    await clear('inbound.putaway_overflow_location', 'warehouse', 'WH1');
  });

  it('acomodo en dos pasos: zona intermedia y luego ubicación final', async () => {
    await run(env, env.admin, 'item.create', { sku: 'DOSPASOS', description: 'Va por la intermedia' });
    await setting('inbound.putaway_two_step', 'item', true, 'DOSPASOS');
    await setting('inbound.putaway_staging_location', 'item', 'STG-01', 'DOSPASOS');
    const l = await run(env, op1, 'receipt.receive_line', { receiptId: (await openBlind()).receiptId, sku: 'DOSPASOS', qty: 5 });
    expect(l.putawayStep).toBe(1);
    const t1 = await task(l.putawayTaskId);
    expect(t1.to_code).toBe('STG-01');
    const step1 = await run(env, op1, 'putaway.confirm', { taskId: t1.id, toLocationCode: 'STG-01' });
    const t2 = await task(step1.nextTaskId);
    expect(t2.to_code).toBe(l.suggestedLocation);
    expect(t2.payload.step).toBe(2);
    const step2 = await run(env, op1, 'putaway.confirm', { taskId: t2.id, toLocationCode: t2.to_code });
    expect(step2).toMatchObject({ done: true, nextTaskId: null });
  });

  it('ubicación sugerida llena: se reporta, se sugiere otra; la ubicación escaneada se valida', async () => {
    const l = await run(env, op1, 'receipt.receive_line', { receiptId: (await openBlind()).receiptId, sku: 'GALLETA', qty: 4 });
    const t = await task(l.putawayTaskId);
    const rep = await run(env, op1, 'putaway.report_full', { taskId: t.id, reason: 'full' });
    expect(rep.reported).toBe(t.to_code);
    expect(rep.newLocation).toBeTruthy();
    expect(rep.newLocation).not.toBe(t.to_code);
    // Otra ubicación sin motivo no; con motivo sí, pero no cualquier tipo de ubicación.
    await expect(run(env, op1, 'putaway.confirm', { taskId: t.id, toLocationCode: 'B-02-02-02' })).rejects.toThrow(/motivo/);
    await expect(run(env, op1, 'putaway.confirm', { taskId: t.id, toLocationCode: 'SHP-01', overrideReason: 'Más cerca' })).rejects.toThrow(/tipo shipping/);
    const ok = await run(env, op1, 'putaway.confirm', { taskId: t.id, toLocationCode: 'B-02-02-02', overrideReason: 'Montacargas en el pasillo' });
    expect(ok.done).toBe(true);
  });

  it('el operador deja la tarea a medias y otra persona la termina', async () => {
    const l = await run(env, op1, 'receipt.receive_line', { receiptId: (await openBlind()).receiptId, sku: 'GALLETA', qty: 10 });
    const t = await task(l.putawayTaskId);
    await run(env, op1, 'task.claim', { taskId: t.id });
    await run(env, op1, 'putaway.confirm', { taskId: t.id, toLocationCode: t.to_code, qty: 4 });
    await expect(run(env, op2, 'putaway.confirm', { taskId: t.id, toLocationCode: t.to_code })).rejects.toThrow(/otra persona/);
    const paused = await run(env, op1, 'putaway.pause', { taskId: t.id, reason: 'Fin de turno' });
    expect(paused.remaining).toBe(6);
    const fin = await run(env, op2, 'putaway.confirm', { taskId: t.id, toLocationCode: t.to_code });
    expect(fin).toMatchObject({ done: true, remaining: 0 });
  });

  it('vista previa y liberación manual por el supervisor', async () => {
    await run(env, sup, 'asn.create', { warehouseCode: 'WH1', asnNumber: 'ASN-PREV', lines: [{ sku: 'TOR', qty: 7 }] });
    const [asn] = await env.sql`SELECT id FROM wms.asn WHERE asn_number = 'ASN-PREV'`;
    const before = await query(env, sup, 'view.putaway_preview', { asnId: asn!.id });
    expect(before[0]).toMatchObject({ sku: 'TOR', qty: 7 });
    expect(before[0].to_location).toBeTruthy();

    await setting('inbound.putaway_release', 'warehouse', 'manual', 'WH1');
    const rec = await run(env, op1, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', asnNumber: 'ASN-PREV' });
    const l = await run(env, op1, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'TOR', qty: 7 });
    expect(l.putawayHeld).toBe(true);
    const mine = await query(env, op1, 'view.my_tasks', { warehouseCode: 'WH1', kind: 'putaway' });
    expect(mine.find((x: { id: string }) => x.id === l.putawayTaskId)).toBeUndefined();
    await expect(run(env, op1, 'putaway.confirm', { taskId: l.putawayTaskId, toLocationCode: l.suggestedLocation })).rejects.toThrow(/supervisor/);
    const preview = await query(env, sup, 'view.putaway_preview', { receiptId: rec.receiptId });
    expect(preview[0]).toMatchObject({ held: true, sku: 'TOR' });
    await expect(run(env, sup, 'receipt.release_putaway', { receiptId: rec.receiptId, changes: [{ taskId: l.putawayTaskId, toLocationCode: 'REC-01' }] }))
      .rejects.toThrow(/tipo receiving/);
    const rel = await run(env, sup, 'receipt.release_putaway', { receiptId: rec.receiptId, changes: [{ taskId: l.putawayTaskId, toLocationCode: 'B-02-01-01' }] });
    expect(rel).toMatchObject({ released: 1, changed: 1 });
    await run(env, op1, 'putaway.confirm', { taskId: l.putawayTaskId, toLocationCode: 'B-02-01-01' });
    await clear('inbound.putaway_release', 'warehouse', 'WH1');
  });
});

describe('cross-dock y tablero', () => {
  it('al recibir algo que un pedido espera, se ofrece mandarlo directo a preparación', async () => {
    await run(env, env.admin, 'item.create', { sku: 'CRUCE', description: 'Para cross-dock' });
    await run(env, env.admin, 'order.create', { warehouseCode: 'WH1', orderNumber: 'PED-X', lines: [{ sku: 'CRUCE', qty: 5 }] });
    const l = await run(env, op1, 'receipt.receive_line', { receiptId: (await openBlind()).receiptId, sku: 'CRUCE', qty: 5 });
    expect(l.crossdock).toEqual([expect.objectContaining({ order_number: 'PED-X', needs: 5 })]);
    const xd = await run(env, sup, 'crossdock.direct', { taskId: l.putawayTaskId, orderId: l.crossdock[0].order_id, stagingLocationCode: 'PACK-01' });
    expect(xd).toMatchObject({ qty: 5, taskDone: true });
  });

  it('el tablero del supervisor junta recepciones, documentos, discrepancias, inspecciones y acomodo', async () => {
    await setting('inbound.qa_inspection', 'item', { required: true, sampleMode: 'fixed', sampleValue: 1 }, 'GALLETA');
    await run(env, op1, 'receipt.receive_line', { receiptId: (await openBlind()).receiptId, sku: 'GALLETA', qty: 2 });
    await clear('inbound.qa_inspection', 'item', 'GALLETA');
    const board = await query(env, sup, 'view.receiving_board', { warehouseCode: 'WH1' });
    expect(board.kpis.openReceipts).toBeGreaterThan(0);
    expect(board.kpis.pendingDocuments).toBeGreaterThan(0); // ASN-REF espera otra entrega o cierre con faltante
    expect(board.kpis.openDiscrepancies).toBeGreaterThan(0);
    expect(board.kpis.pendingInspections).toBeGreaterThan(0);
    expect(board.putaway.length).toBeGreaterThan(0);
    await expect(query(env, op1, 'view.receiving_board', { warehouseCode: 'WH1' })).rejects.toThrow();
    const disc = await query(env, sup, 'view.receipt_discrepancies', { warehouseCode: 'WH1', kind: 'keyed_entry' });
    await run(env, sup, 'receipt.resolve_discrepancy', { discrepancyId: disc[0].id, resolution: 'Se reetiquetó y se avisó al proveedor' });
    await expect(run(env, sup, 'receipt.resolve_discrepancy', { discrepancyId: disc[0].id, resolution: 'Otra vez' })).rejects.toThrow(/ya está atendida/);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });
});

describe('pantallas RF de entradas', () => {
  it('cada paso de cada flujo RF es un campo real de su comando (no se rompen flujos)', () => {
    const { commands } = env.services.registry.describe();
    for (const flow of BASE_FLOWS) {
      for (const part of [{ command: flow.command, steps: flow.steps }, ...(flow.setup ? [flow.setup] : [])]) {
        const cmd = commands.find((c) => c.name === part.command);
        expect(cmd, `${flow.id}: no existe ${part.command}`).toBeTruthy();
        const props = Object.keys((cmd!.input as { properties?: Record<string, unknown> }).properties ?? {});
        const fields = flow.linesField && part.command === flow.command ? [] : part.steps.map((st) => st.field);
        for (const f of fields) expect(props, `${flow.id}.${f} no está en ${part.command}`).toContain(f);
      }
    }
  });

  it('el operador ve los flujos de recepción; el de inspección solo quien tiene permiso de calidad', async () => {
    const flows = await query(env, op1, 'view.rf_flows', { warehouseCode: 'WH1' });
    const ids = flows.map((f: { id: string }) => f.id);
    expect(ids).toEqual(expect.arrayContaining(['receive', 'receive_pallet', 'refuse', 'receive_unknown', 'putaway_pallet', 'inspect']));
    const inspect = flows.find((f: { id: string }) => f.id === 'inspect');
    expect(op1.permissions.includes(inspect.permission)).toBe(false);
  });
});
