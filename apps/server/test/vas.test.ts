// Kits (armado, desarmado y cancelación a medias), VAS en pedidos que bloquea el
// empaque, y cobro 3PL por evento. Incluye las excepciones de piso.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Actor } from '../src/core/types.js';
import { pendingVasForOrder } from '../src/modules/vas.js';
import { BASE_FLOWS } from '../src/modules/ui.js';
import { toJsonSchema } from '../src/core/registry.js';
import { basicWarehouse, createTestEnv, ledgerMatchesBalances, makeUser, query, run, type TestEnv } from './helpers.js';

let env: TestEnv;
let sup: Actor;
let op: Actor;
const today = new Date().toISOString().slice(0, 10);

const adj = (loc: string, sku: string, delta: number, extra = {}) =>
  run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: loc, sku, delta, category: 'found', reasonCode: 'INICIAL', ...extra });

const balances = (loc: string, sku: string) =>
  env.sql`SELECT b.status, b.qty::float FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id JOIN wms.item i ON i.id = b.item_id
          WHERE l.code = ${loc} AND i.sku = ${sku} AND b.qty > 0 ORDER BY b.status`;

beforeAll(async () => {
  env = await createTestEnv();
  await basicWarehouse(env, 'WH1');
  await run(env, env.admin, 'location.create', { warehouseCode: 'WH1', zoneCode: 'SHIP', code: 'KIT-01', role: 'staging' });
  await run(env, env.admin, 'item.create', { sku: 'KIT', description: 'Kit de regalo' });
  await run(env, env.admin, 'item.create', { sku: 'TAZA', description: 'Taza' });
  await run(env, env.admin, 'item.create', { sku: 'CAFE', description: 'Café 250 g', lotControlled: true, expiryControlled: true });
  await run(env, env.admin, 'item.create', { sku: 'CAJA-REGALO', description: 'Caja de regalo', uoms: [{ uom: 'CJA', factor: 12 }] });
  await adj('A-01-01-01', 'TAZA', 10);
  await adj('A-01-01-02', 'CAFE', 4, { lotCode: 'C-RETENIDO', expiryDate: '2099-01-01' });
  await adj('A-01-02-01', 'CAFE', 10, { lotCode: 'C-BUENO', expiryDate: '2099-06-01' });
  await adj('A-01-02-02', 'CAJA-REGALO', 10);
  await run(env, env.admin, 'lot.hold', { sku: 'CAFE', lotCode: 'C-RETENIDO', reason: 'Retiro del proveedor' });
  sup = await makeUser(env, 'supervisor', ['supervisor']);
  op = await makeUser(env, 'armador', ['operator']);
  // El bloqueo de empaque ya viene conectado en pack.close (outbound.ts).
});
afterAll(async () => env?.close());

describe('lista de materiales', () => {
  it('rechaza kits que se contienen a sí mismos o componentes repetidos, y versiona cada cambio', async () => {
    await expect(run(env, sup, 'kit.bom_set', { kitSku: 'KIT', components: [{ sku: 'KIT', qty: 1 }] })).rejects.toThrow(/a sí mismo/);
    await expect(run(env, sup, 'kit.bom_set', { kitSku: 'KIT', components: [{ sku: 'TAZA', qty: 1 }, { sku: 'TAZA', qty: 1 }] })).rejects.toThrow(/dos veces/);
    const v1 = await run(env, sup, 'kit.bom_set', { kitSku: 'KIT', components: [{ sku: 'TAZA', qty: 1 }] });
    const v2 = await run(env, sup, 'kit.bom_set', { kitSku: 'KIT', components: [{ sku: 'TAZA', qty: 1 }, { sku: 'CAFE', qty: 2 }, { sku: 'CAJA-REGALO', qty: 1 }] });
    expect([v1.version, v2.version]).toEqual([1, 2]);
    const boms = await query(env, sup, 'view.kit_boms');
    expect(boms).toHaveLength(1);
    expect(boms[0].version).toBe(2);
    // Un componente no puede contener al kit (ciclo).
    await expect(run(env, sup, 'kit.bom_set', { kitSku: 'TAZA', components: [{ sku: 'KIT', qty: 1 }] })).rejects.toThrow(/ciclo/);
  });
});

describe('armado de kits', () => {
  let woId: string;

  it('lista los componentes faltantes al crear la orden (sin contar lotes retenidos)', async () => {
    // Café disponible sin retenidos: 10 → alcanzan 5 kits; 6 piden 12.
    const err = await run(env, sup, 'kit.order_create', { warehouseCode: 'WH1', kitSku: 'KIT', qty: 6, stationLocationCode: 'KIT-01' }).catch((e) => e);
    expect(err.message).toMatch(/Faltan componentes.*CAFE \(se necesitan 12, hay 10\)/);
    const wo = await run(env, sup, 'kit.order_create', { warehouseCode: 'WH1', kitSku: 'KIT', qty: 3, stationLocationCode: 'KIT-01' });
    expect(wo.shortages).toEqual([]);
    woId = wo.workOrderId;
  });

  it('lleva componentes a la estación: rechaza lo que no es de la orden, lotes retenidos y de más', async () => {
    await expect(run(env, op, 'kit.stage', { workOrderId: woId, fromLocationCode: 'A-01-01-01', sku: 'CAJA-REGALO', qty: 4 })).rejects.toThrow(/solo faltan 3/);
    await expect(run(env, op, 'kit.stage', { workOrderId: woId, fromLocationCode: 'A-01-01-02', sku: 'CAFE', qty: 2, lotCode: 'C-RETENIDO' })).rejects.toThrow(/retenido/);
    await run(env, env.admin, 'item.create', { sku: 'OTRO', description: 'Otro' });
    await expect(run(env, op, 'kit.stage', { workOrderId: woId, fromLocationCode: 'A-01-01-01', sku: 'OTRO', qty: 1 })).rejects.toThrow(/no es componente/);
    await run(env, op, 'kit.stage', { workOrderId: woId, fromLocationCode: 'A-01-01-01', sku: 'TAZA', qty: 3 });
    await run(env, op, 'kit.stage', { workOrderId: woId, fromLocationCode: 'A-01-02-01', sku: 'CAFE', qty: 6, lotCode: 'C-BUENO' });
    // Error humano: llevó 3 cajas de regalo de más... se corrige regresándolas.
    await run(env, op, 'kit.stage', { workOrderId: woId, fromLocationCode: 'A-01-02-02', sku: 'CAJA-REGALO', qty: 3 });
    await run(env, op, 'kit.unstage', { workOrderId: woId, sku: 'CAJA-REGALO', qty: 1, toLocationCode: 'A-01-02-02', reason: 'Se contó mal' });
    // Lo que está en la estación queda retenido: un pedido no lo puede asignar.
    expect(await balances('KIT-01', 'TAZA')).toEqual([{ status: 'hold', qty: 3 }]);
  });

  it('no arma si falta algún componente en la estación y no consume a medias', async () => {
    const err = await run(env, op, 'kit.build', { workOrderId: woId, qty: 3 }).catch((e) => e);
    expect(err.message).toMatch(/CAJA-REGALO: se necesitan 3 y en la estación hay 2/);
    expect(await balances('KIT-01', 'TAZA')).toEqual([{ status: 'hold', qty: 3 }]);
  });

  it('arma: consume componentes y produce el kit con movimientos inmutables', async () => {
    const out = await run(env, op, 'kit.build', { workOrderId: woId, qty: 1 });
    expect(out).toMatchObject({ built: 1, planned: 3 });
    const mv = await env.sql`SELECT movement_type, i.sku, qty::float FROM wms.inventory_movement m JOIN wms.item i ON i.id = m.item_id
                             WHERE reference_kind = 'work_order' AND movement_type IN ('kit_consume','kit_produce') ORDER BY m.id`;
    expect(mv.map((m) => `${m.movement_type}:${m.sku}:${m.qty}`)).toEqual([
      'kit_consume:CAFE:2', 'kit_consume:CAJA-REGALO:1', 'kit_consume:TAZA:1', 'kit_produce:KIT:1',
    ]);
    expect(await balances('KIT-01', 'KIT')).toEqual([{ status: 'available', qty: 1 }]);
  });

  it('un lote que se retiene después de llevarlo a la estación ya no se usa', async () => {
    await run(env, env.admin, 'lot.hold', { sku: 'CAFE', lotCode: 'C-BUENO', reason: 'Queja de cliente' });
    const err = await run(env, op, 'kit.build', { workOrderId: woId, qty: 1 }).catch((e) => e);
    expect(err.message).toMatch(/lote retenido/);
    await run(env, sup, 'lot.release', { sku: 'CAFE', lotCode: 'C-BUENO', note: 'Sin problema' });
  });

  it('cancelar a medias: lo armado se queda y los componentes vuelven a disponible', async () => {
    const out = await run(env, sup, 'kit.order_cancel', { workOrderId: woId, reason: 'Cambio de campaña', returnToLocationCode: 'A-01-01-01' });
    expect(out.built).toBe(1);
    const taza = out.returned.find((r: { qty: number }) => r.qty === 2);
    expect(taza).toBeTruthy();
    expect(await balances('KIT-01', 'TAZA')).toEqual([]);
    expect(await balances('KIT-01', 'KIT')).toEqual([{ status: 'available', qty: 1 }]);
    const [cafe] = await env.sql`SELECT b.status, b.qty::float FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id
                                 JOIN wms.lot lot ON lot.id = b.lot_id WHERE l.code = 'A-01-01-01' AND lot.lot_code = 'C-BUENO'`;
    expect(cafe).toMatchObject({ status: 'available', qty: 4 });
    await expect(run(env, op, 'kit.build', { workOrderId: woId, qty: 1 })).rejects.toThrow(/cancelada/);
  });

  it('desarma un kit en sus componentes (pide el lote de los que lo controlan)', async () => {
    const wo = await run(env, sup, 'kit.order_create', { warehouseCode: 'WH1', kitSku: 'KIT', qty: 1, stationLocationCode: 'KIT-01', kind: 'dekit' });
    await expect(run(env, op, 'kit.stage', { workOrderId: wo.workOrderId, fromLocationCode: 'A-01-01-01', sku: 'TAZA', qty: 1 })).rejects.toThrow(/desarmado/);
    await expect(run(env, op, 'kit.unbuild', { workOrderId: wo.workOrderId, fromLocationCode: 'KIT-01', qty: 1 })).rejects.toThrow(/CAFE se controla por lote/);
    const out = await run(env, op, 'kit.unbuild', { workOrderId: wo.workOrderId, fromLocationCode: 'KIT-01', qty: 1, componentLots: [{ sku: 'CAFE', lotCode: 'C-BUENO' }] });
    expect(out.done).toBe(1);
    expect(await balances('KIT-01', 'KIT')).toEqual([]);
    expect(await balances('KIT-01', 'CAFE')).toEqual([{ status: 'available', qty: 2 }]);
    const detail = await query(env, sup, 'view.work_order', { workOrderId: wo.workOrderId });
    expect(detail.status).toBe('done');
  });

  it('una orden completa se cierra sola', async () => {
    const wo = await run(env, sup, 'kit.order_create', { warehouseCode: 'WH1', kitSku: 'KIT', qty: 1, stationLocationCode: 'KIT-01' });
    await run(env, op, 'kit.stage', { workOrderId: wo.workOrderId, fromLocationCode: 'A-01-01-01', sku: 'TAZA', qty: 1 });
    await run(env, op, 'kit.stage', { workOrderId: wo.workOrderId, fromLocationCode: 'A-01-02-01', sku: 'CAFE', qty: 2, lotCode: 'C-BUENO' });
    await run(env, op, 'kit.stage', { workOrderId: wo.workOrderId, fromLocationCode: 'A-01-02-02', sku: 'CAJA-REGALO', qty: 1 });
    await run(env, op, 'kit.build', { workOrderId: wo.workOrderId, qty: 1 });
    const [w] = await env.sql`SELECT status FROM wms.work_order WHERE id = ${wo.workOrderId}`;
    expect(w!.status).toBe('done');
    await expect(run(env, op, 'kit.build', { workOrderId: wo.workOrderId, qty: 1 })).rejects.toThrow(/terminada/);
  });
});

describe('VAS en pedidos', () => {
  let orderId: string;

  it('las instrucciones crean tareas y no se puede hacer VAS de lo que no se ha surtido', async () => {
    const o = await run(env, env.admin, 'order.create', { warehouseCode: 'WH1', orderNumber: 'PED-VAS', lines: [{ sku: 'TAZA', qty: 2 }] });
    orderId = o.id;
    const label = await run(env, sup, 'vas.instruction_add', { orderId, lineNo: 1, kind: 'relabel', instructions: 'Etiqueta de precio del cliente' });
    await run(env, sup, 'vas.instruction_add', { orderId, kind: 'gift_wrap', instructions: 'Envolver todo el pedido' });
    await expect(run(env, sup, 'vas.instruction_add', { orderId, lineNo: 9, kind: 'label', instructions: 'xxx' })).rejects.toThrow(/línea 9/);
    expect(await pendingVasForOrder(env.sql, orderId)).toHaveLength(2);
    await expect(run(env, op, 'vas.task_complete', { taskId: label.taskId })).rejects.toThrow(/termina el surtido/);
  });

  it('bloquea el cierre de la caja hasta terminar el VAS', async () => {
    const wave = await run(env, env.admin, 'wave.plan', { warehouseCode: 'WH1', stagingLocationCode: 'PACK-01', orderNumbers: ['PED-VAS'] });
    await run(env, env.admin, 'wave.release', { waveId: wave.waveId });
    const [t] = await env.sql`SELECT t.id, l.code AS loc, t.qty::float FROM wms.task t JOIN wms.location l ON l.id = t.from_location_id WHERE t.group_id = ${wave.waveId}`;
    await run(env, op, 'pick.confirm', { taskId: t!.id, locationCode: t!.loc, sku: 'TAZA', qty: t!.qty });
    const box = await run(env, op, 'pack.open', { orderId });
    await run(env, op, 'pack.add', { containerId: box.containerId, sku: 'TAZA', qty: 2 });
    await expect(run(env, op, 'pack.close', { containerId: box.containerId })).rejects.toThrow(/servicios de valor agregado sin terminar: relabel \(0\/2\), gift_wrap \(0\/1\)/);
    const tasks = await query(env, op, 'view.vas_tasks', { warehouseCode: 'WH1', orderId });
    for (const task of tasks) {
      await run(env, op, 'vas.task_start', { taskId: task.id });
      await run(env, op, 'vas.task_complete', { taskId: task.id });
    }
    await run(env, op, 'pack.close', { containerId: box.containerId });
    const [c] = await env.sql`SELECT status FROM wms.container WHERE id = ${box.containerId}`;
    expect(c!.status).toBe('closed');
  });

  it('el VAS que el cliente pide siempre se agrega solo y también bloquea', async () => {
    await run(env, env.admin, 'setting.set', { key: 'vas.order_defaults', scopeKind: 'owner', scopeCode: 'DEMO', value: [{ kind: 'label', instructions: 'Etiqueta con código del cliente', perLine: true }] });
    const o = await run(env, env.admin, 'order.create', { warehouseCode: 'WH1', orderNumber: 'PED-VAS2', lines: [{ sku: 'TAZA', qty: 1 }] });
    const wave = await run(env, env.admin, 'wave.plan', { warehouseCode: 'WH1', stagingLocationCode: 'PACK-01', orderNumbers: ['PED-VAS2'] });
    await run(env, env.admin, 'wave.release', { waveId: wave.waveId });
    const [t] = await env.sql`SELECT t.id, l.code AS loc FROM wms.task t JOIN wms.location l ON l.id = t.from_location_id WHERE t.group_id = ${wave.waveId}`;
    await run(env, op, 'pick.confirm', { taskId: t!.id, locationCode: t!.loc, sku: 'TAZA', qty: 1 });
    const box = await run(env, op, 'pack.open', { orderId: o.id });
    await run(env, op, 'pack.add', { containerId: box.containerId, sku: 'TAZA', qty: 1 });
    await expect(run(env, op, 'pack.close', { containerId: box.containerId })).rejects.toThrow(/label \(0\/1\)/);
    // El rechazo revierte la transacción; aplicar los defaults a mano deja la tarea visible.
    expect((await run(env, sup, 'vas.apply_defaults', { orderId: o.id })).created).toBe(1);
    expect((await run(env, sup, 'vas.apply_defaults', { orderId: o.id })).created).toBe(0);
    const [task] = await pendingVasForOrder(env.sql, o.id);
    // El cliente lo canceló: se cancela la tarea con motivo y ya se puede cerrar.
    await expect(run(env, op, 'vas.task_cancel', { taskId: task!.id, reason: 'x x x' })).rejects.toThrow(/permiso/);
    await run(env, sup, 'vas.task_cancel', { taskId: task!.id, reason: 'El cliente lo quitó' });
    await run(env, op, 'pack.close', { containerId: box.containerId });
    await run(env, env.admin, 'setting.clear', { key: 'vas.order_defaults', scopeKind: 'owner', scopeCode: 'DEMO' });
  });

  it('no se agrega VAS a un pedido ya empacado', async () => {
    await run(env, env.admin, 'shipment.ship', { orderIds: [orderId] });
    await expect(run(env, sup, 'vas.instruction_add', { orderId, kind: 'label', instructions: 'Tarde' })).rejects.toThrow(/shipped/);
  });
});

describe('pantallas RF de devoluciones y kits', () => {
  it('cada paso de los flujos nuevos existe en su comando y el operador los ve', async () => {
    for (const id of ['return_receive', 'return_inspect', 'kit_stage', 'kit_build']) {
      const flow = BASE_FLOWS.find((f) => f.id === id)!;
      const props = (toJsonSchema(env.services.registry.getCommand(flow.command)!.definition.input) as { properties: Record<string, unknown> }).properties;
      for (const step of flow.steps) expect(Object.keys(props), `${id}.${step.field}`).toContain(step.field);
      if (flow.setup) {
        const sp = (toJsonSchema(env.services.registry.getCommand(flow.setup.command)!.definition.input) as { properties: Record<string, unknown> }).properties;
        for (const step of flow.setup.steps) expect(Object.keys(sp)).toContain(step.field);
      }
    }
    const flows = await query(env, op, 'view.rf_flows', { warehouseCode: 'WH1' });
    expect(flows.map((f: { id: string }) => f.id)).toEqual(expect.arrayContaining(['return_receive', 'return_inspect', 'kit_stage', 'kit_build']));
  });

  it('en RF la orden de armado se identifica por su número escaneado', async () => {
    const wo = await run(env, sup, 'kit.order_create', { warehouseCode: 'WH1', kitSku: 'KIT', qty: 1, stationLocationCode: 'KIT-01', woNumber: 'ARM-RF' });
    expect(wo.woNumber).toBe('ARM-RF');
    await run(env, op, 'kit.stage', { warehouseCode: 'WH1', woNumber: 'ARM-RF', fromLocationCode: 'A-01-01-01', sku: 'TAZA', qty: 1 });
    await expect(run(env, op, 'kit.stage', { warehouseCode: 'WH1', woNumber: 'NO-EXISTE', fromLocationCode: 'A-01-01-01', sku: 'TAZA', qty: 1 })).rejects.toThrow(/NO-EXISTE/);
    await run(env, sup, 'kit.order_cancel', { workOrderId: wo.workOrderId, reason: 'Prueba de RF', returnToLocationCode: 'A-01-01-01' });
  });
});

describe('cobro 3PL por evento', () => {
  it('cobra tarimas y cajas recibidas, líneas surtidas, VAS y kits, sin repetir', async () => {
    const rec = await run(env, env.admin, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01' });
    await run(env, env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'CAJA-REGALO', qty: 24, lpnCode: 'TAR-1' });
    await run(env, env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'TAZA', qty: 5, lpnCode: 'TAR-1' });
    const rates: [string, number][] = [['receive_pallet', 100], ['receive_case', 3], ['pick_line', 2], ['vas_task', 5], ['vas_unit', 1], ['kit_unit', 10]];
    for (const [event, rate] of rates) await run(env, env.admin, 'billing.rate_set', { ownerCode: 'DEMO', event, rate, validFrom: '2020-01-01' });
    const out = await run(env, env.admin, 'billing.run', { ownerCode: 'DEMO', warehouseCode: 'WH1', from: '2020-01-01', to: today });
    // 1 tarima; 24 cajas-regalo ÷ 12 = 2 cajas (la taza no tiene caja); 1 línea surtida embarcada;
    // 2 tareas de VAS terminadas (2 + 1 piezas); 2 kits armados (el desarmado no cuenta).
    expect(out.newCharges).toMatchObject({ receive_pallet: 100, receive_case: 6, pick_line: 2, vas_task: 10, vas_unit: 3, kit_unit: 20 });
    const again = await run(env, env.admin, 'billing.run', { ownerCode: 'DEMO', warehouseCode: 'WH1', from: '2020-01-01', to: today });
    expect(again.newTotal).toBe(0);
  });

  it('el libro de movimientos cuadra con los saldos', async () => {
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });
});
