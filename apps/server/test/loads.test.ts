// Pruebas de carga de camión: planeación (paradas, asignación, capacidad),
// carga física con escaneo y todas sus excepciones, cierre con sello,
// cierre parcial con aprobación, reapertura, cancelación, embarque,
// documentos, evento para EDI 856 y permisos.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build856Load } from '../src/integrations/x12-load.js';
import type { Actor } from '../src/core/types.js';
import { basicWarehouse, createTestEnv, ledgerMatchesBalances, makeUser, query, run, type TestEnv } from './helpers.js';

let env: TestEnv;
let sup: Actor;   // supervisor que planea y cierra
let sup2: Actor;  // otro supervisor que aprueba
let op: Actor;    // montacarguista con la pistola

const setRule = (key: string, value: unknown) => run(env, env.admin, 'setting.set', { key, scopeKind: 'org', value });

/** Crea un pedido de CAJA, lo surte y lo empaca en `boxes` cajas (cerradas o no). */
async function packedOrder(num: string, opts: { qty?: number; boxes?: number; close?: boolean; weightKg?: number } = {}) {
  const qty = opts.qty ?? 2;
  const boxes = opts.boxes ?? 1;
  const o = await run(env, env.admin, 'order.create', {
    warehouseCode: 'WH1', orderNumber: num, customerCode: 'CLI1', shipTo: { name: `Tienda ${num}`, street: 'Av. Uno 1', city: 'CDMX' },
    lines: [{ sku: 'CAJA', qty }],
  });
  const wave = await run(env, env.admin, 'wave.plan', { warehouseCode: 'WH1', stagingLocationCode: 'PACK-01', orderNumbers: [num] });
  await run(env, env.admin, 'wave.release', { waveId: wave.waveId });
  const tasks = await env.sql`SELECT t.id, l.code AS loc, t.qty::float FROM wms.task t JOIN wms.location l ON l.id = t.from_location_id
                              WHERE t.group_id = ${wave.waveId} AND t.kind = 'pick'`;
  for (const t of tasks) await run(env, env.admin, 'pick.confirm', { taskId: t.id, locationCode: t.loc, sku: 'CAJA', qty: t.qty });
  const codes: string[] = [];
  for (let b = 1; b <= boxes; b++) {
    const box = await run(env, env.admin, 'pack.open', { orderId: o.id, containerCode: `${num}-C${b}` });
    await run(env, env.admin, 'pack.add', { containerId: box.containerId, sku: 'CAJA', qty: qty / boxes });
    if (opts.close !== false) await run(env, env.admin, 'pack.close', { containerId: box.containerId, weightKg: opts.weightKg });
    codes.push(`${num}-C${b}`);
  }
  return { id: o.id as string, codes };
}

async function newLoad(extra: Record<string, unknown> = {}) {
  return run(env, sup, 'load.create', {
    warehouseCode: 'WH1', carrierCode: 'FLETES', vehicleType: 'dry_van', maxWeightKg: 1000, trailerNumber: 'R-77', plates: 'ABC-123-X',
    dockLocationCode: 'SHP-01', departureFrom: '2030-01-01T08:00:00Z', departureTo: '2030-01-01T10:00:00Z',
    stops: [{ name: 'Tienda Norte' }, { name: 'Tienda Centro' }, { name: 'Tienda Sur' }], ...extra,
  });
}

const approve = async (pending: { approvalId: string }) =>
  run(env, { ...sup2, mfaVerified: true }, 'approval.decide', { approvalId: pending.approvalId, decision: 'approve' });

beforeAll(async () => {
  env = await createTestEnv();
  await basicWarehouse(env, 'WH1');
  await run(env, env.admin, 'location.create', { warehouseCode: 'WH1', zoneCode: 'SHIP', code: 'SHP-02', role: 'shipping' });
  await run(env, env.admin, 'partner.create', { kind: 'customer', code: 'CLI1', name: 'Cliente uno' });
  await run(env, env.admin, 'partner.create', { kind: 'carrier', code: 'FLETES', name: 'Fletes del Centro' });
  await run(env, env.admin, 'item.create', { sku: 'CAJA', description: 'Caja de refresco', weightKg: 10 });
  for (const loc of ['A-01-01-01', 'A-01-01-02', 'A-01-02-01', 'A-01-02-02', 'B-01-01-01', 'B-01-01-02']) {
    await run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: loc, sku: 'CAJA', delta: 50, category: 'found', reasonCode: 'INICIAL' });
  }
  sup = await makeUser(env, 'super', ['supervisor']);
  sup2 = await makeUser(env, 'super2', ['supervisor']);
  op = await makeUser(env, 'monta', ['operator']);
});
afterAll(async () => env?.close());

describe('planeación de carga', () => {
  it('crea la carga con paradas y valida ventana, andén y secuencias repetidas', async () => {
    const l = await newLoad();
    expect(l.loadNumber).toMatch(/^CAR-/);
    expect(l.stops.map((s: { sequence: number }) => s.sequence)).toEqual([1, 2, 3]);
    await expect(newLoad({ departureFrom: '2030-01-01T10:00:00Z', departureTo: '2030-01-01T08:00:00Z' })).rejects.toThrow(/termina antes/);
    await expect(newLoad({ dockLocationCode: 'A-01-01-01' })).rejects.toThrow(/no es un andén/);
    await expect(run(env, sup, 'load.stop_add', { loadId: l.loadId, sequence: 2, name: 'Repetida' })).rejects.toThrow(/Ya hay una parada 2/);
    const s4 = await run(env, sup, 'load.stop_add', { loadId: l.loadId, name: 'Tienda Oriente' });
    expect(s4.sequence).toBe(4);
  });

  it('asigna pedidos por número o por contenedor y no deja un pedido en dos cargas', async () => {
    const l = await newLoad();
    const a = await packedOrder('PL-1');
    const b = await packedOrder('PL-2');
    const out = await run(env, sup, 'load.assign', { loadId: l.loadId, stopSequence: 1, orders: [{ orderNumber: 'PL-1', palletPositions: 1 }, { containerCode: b.codes[0] }] });
    expect(out.assigned).toEqual(['PL-1', 'PL-2']);
    expect(out.totals.weightKg).toBe(40); // 2 pedidos × 2 cajas × 10 kg
    await expect(run(env, sup, 'load.assign', { loadId: l.loadId, stopSequence: 2, orders: [{ orderNumber: 'PL-1' }] })).rejects.toThrow(/ya está en esta carga/);
    const other = await newLoad();
    await expect(run(env, sup, 'load.assign', { loadId: other.loadId, stopSequence: 1, orders: [{ orderNumber: 'PL-1' }] })).rejects.toThrow(/ya está en la carga/);
    await expect(run(env, sup, 'load.assign', { loadId: l.loadId, stopSequence: 9, orders: [{ orderNumber: 'PL-1' }] })).rejects.toThrow(/parada 9/);
    // Se puede planear antes de surtir: un pedido abierto también se asigna.
    await run(env, env.admin, 'order.create', { warehouseCode: 'WH1', orderNumber: 'PL-3', lines: [{ sku: 'CAJA', qty: 1 }] });
    const plan = await run(env, sup, 'load.assign', { loadId: l.loadId, stopSequence: 2, orders: [{ orderNumber: 'PL-3' }] });
    expect(plan.totals.weightKg).toBe(50); // el pedido sin surtir se estima con el peso del artículo
    // Quitar un pedido queda con motivo.
    await run(env, sup, 'load.unassign', { loadId: l.loadId, orderNumber: 'PL-3', reason: 'Se va mañana' });
    const [lo] = await env.sql`SELECT lo.status, lo.remove_reason FROM wms.load_order lo JOIN wms.outbound_order o ON o.id = lo.order_id WHERE o.order_number = 'PL-3'`;
    expect(lo).toMatchObject({ status: 'removed', remove_reason: 'Se va mañana' });
    expect(a.id).toBeTruthy();
  });

  it('valida la capacidad de la unidad: bloquea o avisa según el ajuste', async () => {
    const l = await newLoad({ maxWeightKg: 15 });
    await packedOrder('CAP-1');
    await expect(run(env, sup, 'load.assign', { loadId: l.loadId, stopSequence: 1, orders: [{ orderNumber: 'CAP-1' }] })).rejects.toThrow(/pesa 20 kg y la caja seca aguanta 15 kg/);
    await setRule('load.capacity_rule', 'warn');
    const out = await run(env, sup, 'load.assign', { loadId: l.loadId, stopSequence: 1, orders: [{ orderNumber: 'CAP-1', palletPositions: 30 }] });
    expect(out.warnings[0]).toMatch(/pesa 20 kg/);
    await setRule('load.capacity_rule', 'block');
    // Posiciones de tarima también cuentan.
    const v = await newLoad({ maxPalletPositions: 2 });
    await packedOrder('CAP-2');
    await expect(run(env, sup, 'load.assign', { loadId: v.loadId, stopSequence: 1, orders: [{ orderNumber: 'CAP-2', palletPositions: 3 }] })).rejects.toThrow(/posiciones de tarima/);
  });

  it('no asigna pedidos cancelados ni cambia la secuencia con contenedores arriba', async () => {
    const l = await newLoad();
    await run(env, env.admin, 'order.create', { warehouseCode: 'WH1', orderNumber: 'CANC-1', lines: [{ sku: 'CAJA', qty: 1 }] });
    const [o] = await env.sql`SELECT id FROM wms.outbound_order WHERE order_number = 'CANC-1'`;
    await run(env, env.admin, 'order.cancel', { orderId: o!.id, reason: 'Cliente canceló' });
    await expect(run(env, sup, 'load.assign', { loadId: l.loadId, stopSequence: 1, orders: [{ orderNumber: 'CANC-1' }] })).rejects.toThrow(/cancelled/);
    const re = await run(env, sup, 'load.stop_resequence', { loadId: l.loadId, sequences: [3, 1, 2], reason: 'Cambio de ruta' });
    expect(re.newOrder).toEqual([3, 1, 2]);
    const stops = await env.sql`SELECT name, sequence FROM wms.load_stop WHERE load_id = ${l.loadId} ORDER BY sequence`;
    expect(stops.map((s) => s.name)).toEqual(['Tienda Sur', 'Tienda Norte', 'Tienda Centro']);
    await expect(run(env, sup, 'load.stop_resequence', { loadId: l.loadId, sequences: [1, 2], reason: 'Incompleto' })).rejects.toThrow(/todas las paradas/);
  });
});

describe('carga física con escaneo', () => {
  it('carga en orden inverso de paradas, rechaza lo que no va y cierra con sello', async () => {
    const l = await newLoad();
    const n = await packedOrder('LD-N');              // parada 1 (se entrega primero)
    const c = await packedOrder('LD-C', { qty: 4, boxes: 2 }); // parada 2
    const s = await packedOrder('LD-S');              // parada 3 (va hasta adentro)
    await run(env, sup, 'load.assign', { loadId: l.loadId, stopSequence: 1, orders: [{ orderNumber: 'LD-N' }] });
    await run(env, sup, 'load.assign', { loadId: l.loadId, stopSequence: 2, orders: [{ orderNumber: 'LD-C' }] });
    await run(env, sup, 'load.assign', { loadId: l.loadId, stopSequence: 3, orders: [{ orderNumber: 'LD-S' }] });

    // Andén equivocado.
    await expect(run(env, op, 'load.start', { warehouseCode: 'WH1', loadNumber: l.loadNumber, dockLocationCode: 'SHP-02' })).rejects.toThrow(/está en el andén SHP-01/);
    const start = await run(env, op, 'load.start', { warehouseCode: 'WH1', loadNumber: l.loadNumber, dockLocationCode: 'SHP-01' });
    expect(start).toMatchObject({ expected: 4, loaded: 0 });

    // Secuencia invertida (aviso): subir la parada 1 cuando faltan la 2 y la 3.
    const warn = await run(env, op, 'load.scan', { loadId: l.loadId, containerCode: n.codes[0] });
    expect(warn.warnings[0]).toMatch(/Secuencia invertida/);
    // Duplicado.
    await expect(run(env, op, 'load.scan', { loadId: l.loadId, containerCode: n.codes[0] })).rejects.toThrow(/ya está arriba de este camión/);
    // Se corrige bajándolo (descarga parcial auditada).
    await run(env, op, 'load.unload_container', { loadId: l.loadId, containerCode: n.codes[0], reason: 'Se subió antes de tiempo' });
    const [removed] = await env.sql`SELECT status, remove_reason, removed_by FROM wms.load_container WHERE load_id = ${l.loadId}`;
    expect(removed).toMatchObject({ status: 'removed', remove_reason: 'Se subió antes de tiempo', removed_by: op.id });
    const [audit] = await env.sql`SELECT count(*)::int AS n FROM wms.audit_log WHERE action = 'load.unload_container'`;
    expect(audit!.n).toBe(1);

    // Con la regla en bloqueo ya no se deja.
    await setRule('load.stop_sequence_rule', 'block');
    await expect(run(env, op, 'load.scan', { loadId: l.loadId, containerCode: c.codes[0] })).rejects.toThrow(/la parada 3 se entrega después/);
    // Orden correcto: 3, 2, 1.
    for (const code of [...s.codes, ...c.codes, ...n.codes]) {
      const r = await run(env, op, 'load.scan', { loadId: l.loadId, containerCode: code, dockLocationCode: 'SHP-01' });
      expect(r.warnings).toEqual([]);
    }
    await setRule('load.stop_sequence_rule', 'warn');

    // Sello: obligatorio, con formato y sin repetirse.
    await expect(run(env, sup, 'load.close', { loadId: l.loadId })).rejects.toThrow(/número de sello/);
    await expect(run(env, sup, 'load.close', { loadId: l.loadId, sealNumber: 'x!' })).rejects.toThrow(/formato/);
    const closed = await run(env, sup, 'load.close', { loadId: l.loadId, sealNumber: 'sl-100200' });
    expect(closed).toMatchObject({ status: 'closed', sealNumber: 'SL-100200', partial: false });
    const [ld] = await env.sql`SELECT status, seal_number, sealed_by, sealed_at FROM wms.load WHERE id = ${l.loadId}`;
    expect(ld).toMatchObject({ status: 'closed', seal_number: 'SL-100200', sealed_by: sup.id });
    expect(ld!.sealed_at).not.toBeNull();
    // Con la carga cerrada ya no se sube ni se baja nada.
    await expect(run(env, op, 'load.unload_container', { loadId: l.loadId, containerCode: n.codes[0], reason: 'Prueba' })).rejects.toThrow(/reabrirla/);

    // Evento de carga cerrada con detalle por parada.
    const [ev] = await env.sql`SELECT payload FROM wms.outbox_event WHERE event_type = 'load.closed' ORDER BY id DESC LIMIT 1`;
    expect(ev!.payload.stops.map((x: { sequence: number }) => x.sequence)).toEqual([1, 2, 3]);
    expect(ev!.payload.stops[1].orders[0].containers.length).toBe(2);

    // Embarque: un shipment.ship por parada; el inventario sale del almacén.
    const [before] = await env.sql`SELECT coalesce(sum(qty),0)::float AS q FROM wms.inventory_balance`;
    const shipped = await run(env, sup, 'load.ship', { loadId: l.loadId });
    expect(shipped.shipments.length).toBe(3);
    expect(shipped.lateMinutes).toBe(0);
    const [after] = await env.sql`SELECT coalesce(sum(qty),0)::float AS q FROM wms.inventory_balance`;
    expect(before!.q - after!.q).toBe(8);
    const orders = await env.sql`SELECT status FROM wms.outbound_order WHERE order_number IN ('LD-N','LD-C','LD-S')`;
    expect(orders.every((o) => o.status === 'shipped')).toBe(true);
    const [sev] = await env.sql`SELECT payload FROM wms.outbox_event WHERE event_type = 'load.shipped' ORDER BY id DESC LIMIT 1`;
    expect(sev!.payload.sealNumber).toBe('SL-100200');
    expect(sev!.payload.stops[0].orders[0].shipmentNumber).toMatch(/^EMB-/);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
    await expect(run(env, sup, 'load.ship', { loadId: l.loadId })).rejects.toThrow(/embarcada/);

    // El 856 de la carga lleva embarque, pedidos, contenedores y artículos.
    const x12 = build856Load(sev!.payload, { sender: 'ALMACEN', receiver: 'CLIENTE', control: 7, functionalId: '' });
    expect(x12).toContain('BSN*00*' + l.loadNumber);
    expect(x12).toContain('MAN*GM*LD-C-C2');
    expect(x12).toContain('TD3*TL**R-77******SL-100200');

    // Un sello no se reutiliza en otra carga.
    const other = await newLoad();
    const x = await packedOrder('LD-X');
    await run(env, sup, 'load.assign', { loadId: other.loadId, stopSequence: 1, orders: [{ orderNumber: 'LD-X' }] });
    await run(env, op, 'load.scan', { loadId: other.loadId, containerCode: x.codes[0] });
    await expect(run(env, sup, 'load.close', { loadId: other.loadId, sealNumber: 'SL-100200' })).rejects.toThrow(/ya se usó en la carga/);
  });

  it('rechaza contenedores de otra carga, sin asignar o que no están listos', async () => {
    const a = await newLoad();
    const b = await newLoad();
    const pa = await packedOrder('EX-A');
    const pb = await packedOrder('EX-B');
    const open = await packedOrder('EX-OPEN', { close: false });
    await packedOrder('EX-NONE');
    await run(env, sup, 'load.assign', { loadId: a.loadId, stopSequence: 1, orders: [{ orderNumber: 'EX-A' }, { orderNumber: 'EX-OPEN' }] });
    await run(env, sup, 'load.assign', { loadId: b.loadId, stopSequence: 1, orders: [{ orderNumber: 'EX-B' }] });
    await expect(run(env, op, 'load.scan', { loadId: a.loadId, containerCode: pb.codes[0] })).rejects.toThrow(/es de la carga .* no lo subas/);
    await expect(run(env, op, 'load.scan', { loadId: a.loadId, containerCode: 'EX-NONE-C1' })).rejects.toThrow(/no está asignado a ninguna carga/);
    await expect(run(env, op, 'load.scan', { loadId: a.loadId, containerCode: open.codes[0] })).rejects.toThrow(/sigue abierto/);
    await expect(run(env, op, 'load.scan', { loadId: a.loadId, containerCode: 'NO-EXISTE' })).rejects.toThrow(/No encontré el contenedor/);
    // Un contenedor arriba de un camión no puede subirse a otro.
    await run(env, op, 'load.scan', { loadId: a.loadId, containerCode: pa.codes[0] });
    // Un pedido surtido a medias no está listo (salvo que el ajuste lo permita).
    await run(env, env.admin, 'order.create', { warehouseCode: 'WH1', orderNumber: 'EX-HALF', lines: [{ sku: 'CAJA', qty: 2 }] });
    const wave = await run(env, env.admin, 'wave.plan', { warehouseCode: 'WH1', stagingLocationCode: 'PACK-01', orderNumbers: ['EX-HALF'] });
    await run(env, env.admin, 'wave.release', { waveId: wave.waveId });
    const [t] = await env.sql`SELECT t.id, l.code AS loc FROM wms.task t JOIN wms.location l ON l.id = t.from_location_id WHERE t.group_id = ${wave.waveId} LIMIT 1`;
    await run(env, env.admin, 'pick.confirm', { taskId: t!.id, locationCode: t!.loc, sku: 'CAJA', qty: 1 });
    const [half] = await env.sql`SELECT id FROM wms.outbound_order WHERE order_number = 'EX-HALF'`;
    const box = await run(env, env.admin, 'pack.open', { orderId: half!.id, containerCode: 'EX-HALF-C1' });
    await run(env, env.admin, 'pack.add', { containerId: box.containerId, sku: 'CAJA', qty: 1 });
    await run(env, env.admin, 'pack.close', { containerId: box.containerId });
    await run(env, sup, 'load.assign', { loadId: a.loadId, stopSequence: 2, orders: [{ orderNumber: 'EX-HALF' }] });
    await expect(run(env, op, 'load.scan', { loadId: a.loadId, containerCode: 'EX-HALF-C1' })).rejects.toThrow(/no está surtido completo/);
    await setRule('load.allow_partial_orders', true);
    await run(env, op, 'load.scan', { loadId: a.loadId, containerCode: 'EX-HALF-C1' });
    await setRule('load.allow_partial_orders', false);
  });

  it('no deja cerrar con faltantes; el cierre parcial pide aprobación y quita lo que no subió', async () => {
    const l = await newLoad();
    const p1 = await packedOrder('PC-1');
    await packedOrder('PC-2');
    const split = await packedOrder('PC-3', { qty: 2, boxes: 2 });
    await run(env, sup, 'load.assign', { loadId: l.loadId, stopSequence: 1, orders: [{ orderNumber: 'PC-1' }, { orderNumber: 'PC-2' }, { orderNumber: 'PC-3' }] });
    await expect(run(env, sup, 'load.close', { loadId: l.loadId, sealNumber: 'SL-2001' })).rejects.toThrow(/No hay ningún contenedor arriba/);
    await run(env, op, 'load.scan', { loadId: l.loadId, containerCode: p1.codes[0] });
    await run(env, op, 'load.scan', { loadId: l.loadId, containerCode: split.codes[0] });
    await expect(run(env, sup, 'load.close', { loadId: l.loadId, sealNumber: 'SL-2001' })).rejects.toThrow(/Faltan 2 contenedor/);
    // Parcial: pide aprobación; al aprobar, el pedido partido no deja cerrar.
    const pending = await env.services.bus.execute(sup, 'load.close', { loadId: l.loadId, sealNumber: 'SL-2001', partialReason: 'El camión ya no espera' });
    expect(pending.status).toBe('pending_approval');
    await expect(approve(pending as { approvalId: string })).rejects.toThrow(/no se puede embarcar partido/);
    // Se baja la caja del pedido partido y se vuelve a pedir.
    await run(env, op, 'load.unload_container', { loadId: l.loadId, containerCode: split.codes[0], reason: 'Falta su otra caja', removeOrder: true });
    const again = await env.services.bus.execute(sup, 'load.close', { loadId: l.loadId, sealNumber: 'SL-2001', partialReason: 'El camión ya no espera' });
    // La misma persona no se aprueba a sí misma.
    await expect(run(env, { ...sup, mfaVerified: true }, 'approval.decide', { approvalId: (again as { approvalId: string }).approvalId, decision: 'approve' })).rejects.toThrow(/propia solicitud/);
    const res = await approve(again as { approvalId: string });
    expect(res.status).toBe('executed');
    expect(res.result).toMatchObject({ status: 'closed', partial: true, removedOrders: ['PC-2'] });
    const [ld] = await env.sql`SELECT partial_close_reason FROM wms.load WHERE id = ${l.loadId}`;
    expect(ld!.partial_close_reason).toBe('El camión ya no espera');
    // Los pedidos que se quedaron quedan libres para otra carga.
    const next = await newLoad();
    await run(env, sup, 'load.assign', { loadId: next.loadId, stopSequence: 1, orders: [{ orderNumber: 'PC-2' }, { orderNumber: 'PC-3' }] });
  });

  it('reabre una carga cerrada con aprobación, rompe el sello y no deja reusarlo', async () => {
    const l = await newLoad();
    const p = await packedOrder('RO-1');
    await run(env, sup, 'load.assign', { loadId: l.loadId, stopSequence: 1, orders: [{ orderNumber: 'RO-1' }] });
    await run(env, op, 'load.scan', { loadId: l.loadId, containerCode: p.codes[0] });
    await run(env, sup, 'load.close', { loadId: l.loadId, sealNumber: 'SL-3001' });
    const pending = await env.services.bus.execute(sup, 'load.reopen', { loadId: l.loadId, reason: 'Falta un pedido urgente' });
    expect(pending.status).toBe('pending_approval');
    const res = await approve(pending as { approvalId: string });
    expect(res.result).toMatchObject({ status: 'loading', voidedSeal: 'SL-3001' });
    await expect(run(env, sup, 'load.close', { loadId: l.loadId, sealNumber: 'SL-3001' })).rejects.toThrow(/se rompió al reabrir/);
    const closed = await run(env, sup, 'load.close', { loadId: l.loadId, sealNumber: 'SL-3002' });
    expect(closed.status).toBe('closed');
    // Reabrir una carga que no está cerrada no pide aprobación: explica el error.
    const open = await newLoad();
    await expect(run(env, sup, 'load.reopen', { loadId: open.loadId, reason: 'Prueba' })).rejects.toThrow(/está planeada/);
  });

  it('al embarcar detecta lo que cambió después del cierre', async () => {
    const l = await newLoad();
    const p = await packedOrder('AF-1');
    await run(env, sup, 'load.assign', { loadId: l.loadId, stopSequence: 1, orders: [{ orderNumber: 'AF-1' }] });
    await run(env, op, 'load.scan', { loadId: l.loadId, containerCode: p.codes[0] });
    await run(env, sup, 'load.close', { loadId: l.loadId, sealNumber: 'SL-5001' });
    // Alguien abre otra caja para el pedido después de cerrar el camión.
    await run(env, env.admin, 'pack.open', { orderId: p.id, containerCode: 'AF-1-EXTRA' });
    await expect(run(env, sup, 'load.ship', { loadId: l.loadId })).rejects.toThrow(/Algo cambió desde el cierre: Faltan 1 contenedor/);
  });

  it('cambia andén y unidad a media carga; con unidad nueva hay que volver a escanear', async () => {
    const l = await newLoad();
    const p = await packedOrder('CV-1', { qty: 2, boxes: 2 });
    await run(env, sup, 'load.assign', { loadId: l.loadId, stopSequence: 1, orders: [{ orderNumber: 'CV-1' }] });
    await run(env, op, 'load.scan', { loadId: l.loadId, containerCode: p.codes[0] });
    await run(env, sup, 'load.change_dock', { loadId: l.loadId, dockLocationCode: 'SHP-02', reason: 'Se liberó la puerta 2' });
    await expect(run(env, op, 'load.scan', { loadId: l.loadId, containerCode: p.codes[1], dockLocationCode: 'SHP-01' })).rejects.toThrow(/otro andén/);
    await run(env, op, 'load.scan', { loadId: l.loadId, containerCode: p.codes[1], dockLocationCode: 'SHP-02' });
    // La unidad nueva es más chica: lo asignado no cabe y se bloquea.
    await expect(run(env, sup, 'load.change_vehicle', { loadId: l.loadId, vehicleType: 'van', maxWeightKg: 5, reason: 'Se descompuso la caja' })).rejects.toThrow(/camioneta aguanta 5 kg/);
    const out = await run(env, sup, 'load.change_vehicle', { loadId: l.loadId, vehicleType: 'reefer', trailerNumber: 'R-88', plates: 'XYZ-987', reason: 'Se descompuso la caja' });
    expect(out.containersToRescan).toBe(2);
    const view = await query(env, sup, 'view.load', { loadId: l.loadId });
    expect(view.progress).toEqual({ expected: 2, loaded: 0 });
    expect(view.header).toMatchObject({ vehicle_type: 'reefer', trailer_number: 'R-88', dock_code: 'SHP-02' });
  });

  it('cancela una carga con aprobación y libera pedidos y contenedores', async () => {
    const l = await newLoad();
    const p = await packedOrder('CN-1');
    await run(env, sup, 'load.assign', { loadId: l.loadId, stopSequence: 1, orders: [{ orderNumber: 'CN-1' }] });
    await run(env, op, 'load.scan', { loadId: l.loadId, containerCode: p.codes[0] });
    const pending = await env.services.bus.execute(sup, 'load.cancel', { loadId: l.loadId, reason: 'El transportista no llegó' });
    expect(pending.status).toBe('pending_approval');
    const res = await approve(pending as { approvalId: string });
    expect(res.result).toMatchObject({ status: 'cancelled', containersToUnload: ['CN-1-C1'], ordersReleased: 1 });
    // Sin nada arriba, cancelar no pide aprobación.
    const empty = await newLoad();
    const c = await run(env, sup, 'load.cancel', { loadId: empty.loadId, reason: 'Ya no se necesita' });
    expect(c.status).toBe('cancelled');
    // El pedido y su caja quedan libres (siguen en preparación, sin movimientos).
    const next = await newLoad();
    await run(env, sup, 'load.assign', { loadId: next.loadId, stopSequence: 1, orders: [{ orderNumber: 'CN-1' }] });
    await run(env, op, 'load.scan', { loadId: next.loadId, containerCode: p.codes[0] });
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });

  it('un pedido cancelado sin nada arriba se quita solo al cerrar', async () => {
    const l = await newLoad();
    const p = await packedOrder('AC-1');
    await run(env, env.admin, 'order.create', { warehouseCode: 'WH1', orderNumber: 'AC-2', lines: [{ sku: 'CAJA', qty: 1 }] });
    await run(env, sup, 'load.assign', { loadId: l.loadId, stopSequence: 1, orders: [{ orderNumber: 'AC-1' }, { orderNumber: 'AC-2' }] });
    const [o] = await env.sql`SELECT id FROM wms.outbound_order WHERE order_number = 'AC-2'`;
    await run(env, env.admin, 'order.cancel', { orderId: o!.id, reason: 'Cliente canceló' });
    await run(env, op, 'load.scan', { loadId: l.loadId, containerCode: p.codes[0] });
    const closed = await run(env, sup, 'load.close', { loadId: l.loadId, sealNumber: 'SL-4001' });
    expect(closed.removedOrders).toEqual(['AC-2']);
  });
});

describe('documentos, pantallas y permisos', () => {
  it('genera manifiesto, carta porte y lista de carga con datos escapados', async () => {
    const l = await newLoad({ stops: [{ name: 'Tienda <script>alert(1)</script>' }, { name: 'Bodega final' }] });
    const a = await packedOrder('DOC-1');
    const b = await packedOrder('DOC-2');
    await run(env, sup, 'load.assign', { loadId: l.loadId, stopSequence: 1, orders: [{ orderNumber: 'DOC-1' }] });
    await run(env, sup, 'load.assign', { loadId: l.loadId, stopSequence: 2, orders: [{ orderNumber: 'DOC-2' }] });
    await run(env, op, 'load.scan', { loadId: l.loadId, containerCode: b.codes[0] });
    const man = await query(env, op, 'view.load_documents', { loadId: l.loadId, document: 'manifest' });
    expect(man.html).toContain('&lt;script&gt;');
    expect(man.html).not.toContain('<script>');
    expect(man.html).toContain(a.codes[0]);
    expect(man.text).toContain('PENDIENTE');
    const bol = await query(env, sup, 'view.load_documents', { loadId: l.loadId, document: 'bol' });
    expect(bol.html).toContain('No es un comprobante fiscal');
    expect(bol.text).toContain('ABC-123-X');
    expect(bol.html).toContain('Destinatario');
    const list = await query(env, op, 'view.load_documents', { loadId: l.loadId, document: 'loading_list' });
    // Orden inverso: la parada 2 (última entrega) primero.
    expect(list.text.indexOf('DOC-2-C1')).toBeLessThan(list.text.indexOf('DOC-1-C1'));
    expect(list.text).toContain('PACK-01');
    const loads = await query(env, sup, 'view.loads', { warehouseCode: 'WH1' });
    expect(loads.find((x: { load_number: string }) => x.load_number === l.loadNumber)).toMatchObject({ containers_expected: 2, containers_loaded: 1, stops: 2 });
  });

  it('el operador escanea pero no planea ni cierra; el flujo RF existe', async () => {
    const l = await newLoad();
    await expect(run(env, op, 'load.create', { warehouseCode: 'WH1' })).rejects.toThrow(/permiso "load.create"/);
    await expect(run(env, op, 'load.close', { loadId: l.loadId, sealNumber: 'SL-9999' })).rejects.toThrow(/permiso "load.close"/);
    await expect(run(env, op, 'load.ship', { loadId: l.loadId })).rejects.toThrow(/permiso "load.ship"/);
    const flows = await query(env, op, 'view.rf_flows', { warehouseCode: 'WH1' });
    const flow = flows.find((f: { id: string }) => f.id === 'load');
    expect(flow).toMatchObject({ command: 'load.scan', setup: { command: 'load.start', resultField: 'loadId' } });
    // Otro almacén fuera de alcance no ve la carga.
    await run(env, env.admin, 'warehouse.create', { code: 'WH2', name: 'Otro almacén' });
    const outsider = await makeUser(env, 'fuera', ['supervisor'], { warehouseCodes: ['WH2'] });
    await expect(query(env, outsider, 'view.load', { loadId: l.loadId })).rejects.toThrow(/No encontré la carga/);
  });
});
