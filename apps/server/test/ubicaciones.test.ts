// Pruebas del bloque "ubicaciones e ítems": jerarquía y generación por rangos,
// capacidades (unidades, peso, volumen, tarimas), mezclas, compatibilidad
// producto-ubicación, slots fijos, bloqueos, empaques y peso variable.
// Cada excepción de piso tiene su prueba: la regla vive en applyMovement,
// así que basta con probarla con inventory.move / adjust / recibir / surtir.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { basicWarehouse, createTestEnv, ledgerMatchesBalances, makeUser, query, run, type TestEnv } from './helpers.js';

let env: TestEnv;
const W = 'WH1';
const adj = (loc: string, sku: string, delta: number, extra = {}) =>
  run(env, env.admin, 'inventory.adjust', { warehouseCode: W, locationCode: loc, sku, delta, category: 'found', reasonCode: 'INICIAL', ...extra });
const move = (from: string, to: string, sku: string, qty: number, extra = {}) =>
  run(env, env.admin, 'inventory.move', { warehouseCode: W, fromLocationCode: from, toLocationCode: to, sku, qty, ...extra });
const loc = (code: string, zoneCode: string, extra = {}) =>
  run(env, env.admin, 'location.create', { warehouseCode: W, zoneCode, code, ...extra });
const item = (sku: string, extra = {}) => run(env, env.admin, 'item.create', { sku, description: sku, ...extra });
const setting = (key: string, value: unknown, scopeKind = 'org', scopeCode?: string) =>
  run(env, env.admin, 'setting.set', { key, scopeKind, scopeCode, warehouseCode: W, value });

beforeAll(async () => {
  env = await createTestEnv();
  await basicWarehouse(env, W);
  // Ajustes de prueba sin aprobación para poder cargar inventario libremente.
  await setting('inventory.adjust_approval_threshold_units', 100000);
  await run(env, env.admin, 'zone.create', { warehouseCode: W, code: 'NAVE2', name: 'Nave 2', kind: 'storage' });
  await run(env, env.admin, 'zone.create', { warehouseCode: W, code: 'FRIO', name: 'Cámara', kind: 'cold' });
  await run(env, env.admin, 'zone.create', { warehouseCode: W, code: 'CTRL', name: 'Controlados', kind: 'controlled' });
  await run(env, env.admin, 'zone.create', { warehouseCode: W, code: 'HAZ', name: 'Peligrosos', kind: 'storage' });
  await run(env, env.admin, 'zone.create', { warehouseCode: W, code: 'HAZ2', name: 'Peligrosos 2', kind: 'storage' });
  await run(env, env.admin, 'owner.create', { code: 'CLI-A', name: 'Cliente A' });
  await run(env, env.admin, 'owner.create', { code: 'CLI-B', name: 'Cliente B' });
});
afterAll(async () => env?.close());

describe('jerarquía y generación por rangos', () => {
  it('vista previa con máscara, serpentina y atributos comunes; luego genera y omite las que ya existen', async () => {
    const input = {
      warehouseCode: W, zoneCode: 'NAVE2', aisles: ['C', 'D'], racks: 3, levels: 2, positions: 1,
      mask: '{aisle}{bay:3}-{level:L}', pickPath: 'serpentine', sequenceStart: 1000,
      kind: 'pallet_single', maxWeightKg: 1000, capacityUom: 'TAR', capacityUomQty: 1, heightCm: 150, widthCm: 120, depthCm: 100,
    };
    const preview = await query(env, env.admin, 'view.location_generate_preview', input);
    expect(preview.total).toBe(12);
    expect(preview.toCreate).toBe(12);
    // Pasillo C de ida (001, 002, 003) y pasillo D de regreso (003, 002, 001).
    expect(preview.sample.map((p: { code: string }) => p.code)).toEqual([
      'C001-A', 'C001-B', 'C002-A', 'C002-B', 'C003-A', 'C003-B',
      'D003-A', 'D003-B', 'D002-A', 'D002-B', 'D001-A', 'D001-B',
    ]);
    // Una ubicación creada antes se omite al generar.
    await loc('C001-A', 'NAVE2');
    const res = await run(env, env.admin, 'location.generate', input);
    expect(res).toMatchObject({ created: 11, skipped: 1, first: 'C001-A', last: 'D001-B' });
    const [d3] = await env.sql`SELECT aisle, bay, level, position, pick_sequence, putaway_sequence, kind, max_weight_kg::float,
                                      capacity_uom, capacity_uom_qty::float FROM wms.location WHERE code = 'D003-A'`;
    expect(d3).toMatchObject({ aisle: 'D', bay: '03', level: '01', pick_sequence: 1006, putaway_sequence: 1006, kind: 'pallet_single', max_weight_kg: 1000, capacity_uom: 'TAR', capacity_uom_qty: 1 });
    // El árbol muestra zonas y pasillos.
    const tree = await query(env, env.admin, 'view.location_tree', { warehouseCode: W });
    expect(tree.find((t: { zone_code: string; aisle: string }) => t.zone_code === 'NAVE2' && t.aisle === 'D')).toMatchObject({ locations: 6, occupied: 0, locked: 0 });
  });

  it('rechaza máscaras que generan códigos repetidos o marcas desconocidas', async () => {
    const base = { warehouseCode: W, zoneCode: 'NAVE2', aisles: ['E'], racks: 2, levels: 1, positions: 1 };
    await expect(query(env, env.admin, 'view.location_generate_preview', { ...base, mask: '{aisle}-{level}' })).rejects.toThrow(/\{bay\}/);
    await expect(query(env, env.admin, 'view.location_generate_preview', { ...base, mask: '{aisle}-{rack}' })).rejects.toThrow(/desconocida/);
    await expect(run(env, env.admin, 'location.generate', { ...base, capacityUom: 'TAR' })).rejects.toThrow(/unidad/);
  });
});

describe('capacidad por unidades, peso, volumen y tarimas', () => {
  beforeAll(async () => {
    await item('SACO', { weightKg: 30, lengthCm: 50, widthCm: 50, heightCm: 50, uoms: [{ uom: 'TAR', factor: 10, level: 'pallet' }] });
    await item('SINDATO', { description: 'Sin peso ni medidas' });
    await loc('PESO-01', 'STO', { maxWeightKg: 100 });
    await loc('VOL-01', 'STO', { heightCm: 100, widthCm: 100, depthCm: 100 }); // 1 m³
    await loc('TAR-01', 'STO', { capacityUom: 'TAR', capacityUomQty: 2 });
    await adj('A-01-01-01', 'SACO', 200);
  });

  it('mover a ubicación llena por peso se rechaza con mensaje claro', async () => {
    await move('A-01-01-01', 'PESO-01', 'SACO', 3); // 90 kg
    await expect(move('A-01-01-01', 'PESO-01', 'SACO', 1)).rejects.toThrow('La ubicación PESO-01 no aguanta el peso: quedaría con 120 kg de 100 kg.');
  });

  it('mover a ubicación llena por volumen se rechaza', async () => {
    await move('A-01-01-01', 'VOL-01', 'SACO', 8); // 8 x 0.125 = 1 m³
    await expect(move('A-01-01-01', 'VOL-01', 'SACO', 1)).rejects.toThrow(/VOL-01 no tiene espacio: quedaría con 1.125 m³ de 1 m³/);
  });

  it('capacidad por unidad de medida: máximo 2 tarimas (una tarima incompleta ocupa su lugar)', async () => {
    await move('A-01-01-01', 'TAR-01', 'SACO', 15); // 1.5 tarimas -> ocupa 2
    await move('A-01-01-01', 'TAR-01', 'SACO', 5); // 2 tarimas exactas
    await expect(move('A-01-01-01', 'TAR-01', 'SACO', 1)).rejects.toThrow('La ubicación TAR-01 admite 2 TAR y quedaría con 3.');
  });

  it('sin peso en el maestro: no cuenta, salvo que se exija el dato', async () => {
    await adj('PESO-01', 'SINDATO', 5);
    await setting('location.capacity_requires_item_data', true);
    await expect(adj('PESO-01', 'SINDATO', 1)).rejects.toThrow(/no tiene peso en el maestro/);
    await setting('location.capacity_requires_item_data', false);
  });

  it('el acomodo sugerido salta las ubicaciones que no aguantan el peso', async () => {
    await run(env, env.admin, 'zone.create', { warehouseCode: W, code: 'PZ', name: 'Prueba acomodo', kind: 'storage' });
    await loc('PZ-01', 'PZ', { maxWeightKg: 50, pickSequence: 1 });
    await loc('PZ-02', 'PZ', { maxWeightKg: 500, pickSequence: 2 });
    await setting('inbound.putaway_zone_codes', ['PZ'], 'item', 'SACO');
    await setting('inbound.putaway_strategy', ['empty_location'], 'item', 'SACO');
    const s = await query(env, env.admin, 'view.putaway_suggestion', { warehouseCode: W, sku: 'SACO', qty: 3 });
    expect(s.locationCode).toBe('PZ-02');
  });

  it('cambiar la capacidad por debajo de lo guardado avisa pero no falla', async () => {
    const r = await run(env, env.admin, 'location.update', { warehouseCode: W, code: 'VOL-01', maxUnits: 2 });
    expect(r.warnings[0]).toMatch(/ya tiene 8 unidades/);
  });
});

describe('restricciones de mezcla', () => {
  it('mezclar dueños donde no se permite se rechaza', async () => {
    await item('GEN-A', { ownerCode: 'CLI-A' });
    await item('GEN-B', { ownerCode: 'CLI-B' });
    await loc('3PL-01', 'STO', { allowMixedOwners: false });
    await adj('3PL-01', 'GEN-A', 5, { ownerCode: 'CLI-A' });
    await expect(adj('3PL-01', 'GEN-B', 5, { ownerCode: 'CLI-B' })).rejects.toThrow('La ubicación 3PL-01 no admite mezclar dueños: ya tiene inventario de otro dueño.');
  });

  it('mezclar caducidades donde no se permite se rechaza', async () => {
    await item('LECHE', { lotControlled: true, expiryControlled: true });
    await loc('CAD-01', 'STO', { allowMixedExpiry: false });
    await adj('CAD-01', 'LECHE', 5, { lotCode: 'L1', expiryDate: '2030-01-10' });
    await adj('CAD-01', 'LECHE', 5, { lotCode: 'L2', expiryDate: '2030-01-10' }); // misma fecha: sí
    await expect(adj('CAD-01', 'LECHE', 5, { lotCode: 'L3', expiryDate: '2030-02-10' })).rejects.toThrow(/no admite mezclar caducidades/);
  });
});

describe('compatibilidad producto-ubicación', () => {
  beforeAll(async () => {
    await item('HELADO', { temperatureClass: 'frozen' });
    await loc('CONG-01', 'FRIO', { temperatureClass: 'frozen' });
    await item('FENT', { controlled: true, lotControlled: true });
    await loc('BOV-01', 'CTRL', { controlled: true });
    await item('THINNER', { hazardClass: '3' });
    await item('OXI', { hazardClass: '5.1' });
    await item('ACIDO', { hazardClass: '8' });
    await item('CLORO', { hazardClass: '5.1' });
    for (const c of ['HZ-01', 'HZ-02']) await loc(c, 'HAZ');
    await loc('HZ2-01', 'HAZ2');
  });

  it('congelado en ubicación de ambiente se rechaza; en el andén de recepción sí puede estar', async () => {
    await adj('REC-01', 'HELADO', 10); // el andén es de paso: no aplica temperatura
    await expect(move('REC-01', 'A-02-01-01', 'HELADO', 1)).rejects.toThrow('HELADO es congelado y la ubicación A-02-01-01 es de ambiente.');
    await move('REC-01', 'CONG-01', 'HELADO', 5);
    // Refrigerado en ambiente, igual.
    await item('YOGUR', { temperatureClass: 'refrigerated' });
    await expect(adj('A-02-01-01', 'YOGUR', 1)).rejects.toThrow('YOGUR es refrigerado y la ubicación A-02-01-01 es de ambiente.');
    // Ambiente en cámara de congelación tampoco.
    await expect(adj('CONG-01', 'SINDATO', 1)).rejects.toThrow(/es de ambiente y la ubicación CONG-01 es congelado/);
    // Se puede apagar la regla para un artículo (ajuste multinivel).
    await setting('location.enforce_temperature_class', false, 'item', 'HELADO');
    await move('REC-01', 'A-02-01-01', 'HELADO', 1);
    await setting('location.enforce_temperature_class', true, 'item', 'HELADO');
  });

  it('el acomodo sugerido de un congelado va a una ubicación congelada', async () => {
    const s = await query(env, env.admin, 'view.putaway_suggestion', { warehouseCode: W, sku: 'HELADO', qty: 1 });
    expect(s.locationCode).toBe('CONG-01');
  });

  it('controlado fuera de ubicación controlada se rechaza', async () => {
    await expect(adj('A-02-01-02', 'FENT', 1, { lotCode: 'F1' })).rejects.toThrow('FENT es un artículo controlado: solo se guarda en ubicaciones controladas y A-02-01-02 no lo es.');
    await adj('BOV-01', 'FENT', 1, { lotCode: 'F1' });
  });

  it('peligrosos incompatibles juntos se rechazan, en la misma ubicación o en la misma zona', async () => {
    await run(env, env.admin, 'hazard.incompatibility_set', { classA: '5.1', classB: '3', separation: 'location' });
    await run(env, env.admin, 'hazard.incompatibility_set', { classA: '8', classB: '5.1', separation: 'zone' });
    await adj('HZ-01', 'THINNER', 4);
    await expect(adj('HZ-01', 'OXI', 1)).rejects.toThrow('OXI (clase 5.1) es incompatible con THINNER (clase 3) que ya está en HZ-01.');
    await adj('HZ-02', 'OXI', 1); // otra ubicación: sí
    await expect(adj('HZ-02', 'CLORO', 1)).resolves.toBeTruthy(); // misma clase: compatibles
    // Ácido contra oxidante: separación por zona.
    await expect(adj('HZ-01', 'ACIDO', 1)).rejects.toThrow(/no puede estar en la misma zona que (OXI|CLORO) \(clase 5.1/);
    await adj('HZ2-01', 'ACIDO', 1);
    // Al declarar una regla nueva se avisa de lo que ya está junto.
    const r = await run(env, env.admin, 'hazard.incompatibility_set', { classA: '5.1', classB: '5.1', separation: 'location' });
    expect(r.currentConflicts.map((c: { location: string }) => c.location)).toContain('HZ-02');
    await run(env, env.admin, 'hazard.incompatibility_clear', { classA: '5.1', classB: '5.1', reason: 'Prueba de aviso' });
    const table = await query(env, env.admin, 'view.hazard_incompatibilities');
    expect(table).toHaveLength(2);
  });

  it('peligrosos solo en ubicaciones aptas, si se configura', async () => {
    await setting('location.hazmat_requires_approved_location', true);
    await expect(adj('A-02-02-01', 'THINNER', 1)).rejects.toThrow(/no está marcada como apta para peligrosos/);
    await run(env, env.admin, 'location.update', { warehouseCode: W, code: 'A-02-02-01', hazmatApproved: true });
    await adj('A-02-02-01', 'THINNER', 1);
    await setting('location.hazmat_requires_approved_location', false);
  });
});

describe('slot fijo', () => {
  it('una ubicación dedicada no acepta otro artículo, crea su regla de reabasto y es la sugerencia de acomodo', async () => {
    await item('SHAMPOO');
    await item('JABON');
    await run(env, env.admin, 'zone.create', { warehouseCode: W, code: 'PICK', name: 'Surtido', kind: 'pick' });
    await loc('P-01', 'PICK', { role: 'pick' });
    await loc('P-02', 'PICK', { role: 'pick' });
    const r = await run(env, env.admin, 'location.slot_set', { warehouseCode: W, locationCode: 'P-01', sku: 'SHAMPOO', minQty: 5, maxQty: 40 });
    expect(r.replenishRule).toBe(true);
    const [rule] = await env.sql`SELECT min_qty::float, max_qty::float FROM wms.replenish_rule rr JOIN wms.location l ON l.id = rr.location_id WHERE l.code = 'P-01'`;
    expect(rule).toMatchObject({ min_qty: 5, max_qty: 40 });
    await adj('P-01', 'SHAMPOO', 10);
    await expect(adj('P-01', 'JABON', 1)).rejects.toThrow('La ubicación P-01 es slot fijo de SHAMPOO: no acepta JABON.');
    // No se puede dedicar una ubicación que tiene otros artículos.
    await adj('P-02', 'JABON', 1);
    await expect(run(env, env.admin, 'location.slot_set', { warehouseCode: W, locationCode: 'P-02', sku: 'SHAMPOO' })).rejects.toThrow(/tiene otros artículos \(JABON\)/);
    // El acomodo lleva el artículo a su slot.
    const s = await query(env, env.admin, 'view.putaway_suggestion', { warehouseCode: W, sku: 'SHAMPOO', qty: 5 });
    expect(s).toMatchObject({ locationCode: 'P-01', reason: 'Ubicación fija del artículo' });
    // Y nunca sugiere el slot de otro artículo.
    const j = await query(env, env.admin, 'view.putaway_suggestion', { warehouseCode: W, sku: 'JABON', qty: 1 });
    expect(j.locationCode).not.toBe('P-01');
    // Quitar el slot archiva también la regla de reabasto.
    await run(env, env.admin, 'location.slot_clear', { warehouseCode: W, locationCode: 'P-01', sku: 'SHAMPOO' });
    const [rule2] = await env.sql`SELECT rr.archived_at FROM wms.replenish_rule rr JOIN wms.location l ON l.id = rr.location_id WHERE l.code = 'P-01'`;
    expect(rule2!.archived_at).not.toBeNull();
    await adj('P-01', 'JABON', 1);
  });
});

describe('bloqueos de ubicación', () => {
  beforeAll(async () => {
    await item('TORN');
    await adj('B-01-01-01', 'TORN', 50);
  });

  it('bloqueo de entrada y de salida con motivo; operación no puede bloquear', async () => {
    const op = await makeUser(env, 'oper-ubic', ['operator']);
    await expect(run(env, op, 'location.lock', { warehouseCode: W, codes: ['B-01-01-02'], direction: 'inbound', reason: 'damaged' })).rejects.toThrow(/permiso/);
    const sup = await makeUser(env, 'sup-ubic', ['supervisor']);
    const r = await run(env, sup, 'location.lock', { warehouseCode: W, codes: ['B-01-01-02'], direction: 'inbound', reason: 'damaged', note: 'Viga doblada' });
    expect(r).toMatchObject({ locked: 1, alreadyLocked: 0 });
    await expect(move('B-01-01-01', 'B-01-01-02', 'TORN', 1)).rejects.toThrow('La ubicación B-01-01-02 está bloqueada para entradas (motivo: dañada, Viga doblada).');
    // Bloqueo de salida en el origen.
    await run(env, sup, 'location.lock', { warehouseCode: W, codes: ['B-01-01-01'], direction: 'outbound', reason: 'quality' });
    await expect(move('B-01-01-01', 'B-01-02-01', 'TORN', 1)).rejects.toThrow(/B-01-01-01 está bloqueada para salidas \(motivo: calidad\)/);
    // El mismo bloqueo no se duplica.
    const again = await run(env, sup, 'location.lock', { warehouseCode: W, codes: ['B-01-01-01'], direction: 'outbound', reason: 'quality' });
    expect(again).toMatchObject({ locked: 0, alreadyLocked: 1 });
    // Desbloquear pide nota y queda auditado.
    await expect(run(env, sup, 'location.unlock', { warehouseCode: W, codes: ['B-01-01-01'], note: 'ok' })).rejects.toThrow();
    await run(env, sup, 'location.unlock', { warehouseCode: W, codes: ['B-01-01-01', 'B-01-01-02'], note: 'Revisado por calidad y mantenimiento' });
    const [a] = await env.sql`SELECT before, after FROM wms.audit_log WHERE action = 'location.unlock' ORDER BY id DESC LIMIT 1`;
    expect(a!.after).toMatchObject({ note: 'Revisado por calidad y mantenimiento' });
    await move('B-01-01-01', 'B-01-01-02', 'TORN', 1);
    await expect(run(env, sup, 'location.unlock', { warehouseCode: W, codes: ['B-01-01-02'], note: 'otra vez' })).rejects.toThrow(/no tienen bloqueos activos/);
  });

  it('un error humano se puede corregir aunque la ubicación quede bloqueada', async () => {
    const m = await move('B-01-01-01', 'B-01-02-02', 'TORN', 3);
    await run(env, env.admin, 'location.lock', { warehouseCode: W, codes: ['B-01-02-02'], direction: 'both', reason: 'maintenance' });
    const c = await run(env, env.admin, 'movement.correct', { movementId: m.movementId, reason: 'Se movió a la ubicación equivocada' });
    expect(c.reversalId).toBeTruthy();
    await run(env, env.admin, 'location.unlock', { warehouseCode: W, codes: ['B-01-02-02'], note: 'Mantenimiento terminado' });
  });

  it('ubicación congelada: no acepta movimientos (ni cambio de estado) pero sí el ajuste del conteo', async () => {
    await setting('count.recount_tolerance_units', 5);
    await run(env, env.admin, 'location.lock', { warehouseCode: W, codes: ['B-01-01-01'], direction: 'frozen', reason: 'count' });
    await expect(move('B-01-01-01', 'B-02-01-01', 'TORN', 1)).rejects.toThrow(/B-01-01-01 está congelada \(motivo: conteo\)/);
    await expect(run(env, env.admin, 'inventory.change_status', { warehouseCode: W, locationCode: 'B-01-01-01', sku: 'TORN', qty: 1, from: 'available', to: 'damaged', reason: 'Golpe' }))
      .rejects.toThrow(/congelada/);
    const locks = await query(env, env.admin, 'view.location_locks', { warehouseCode: W });
    expect(locks.find((l: { code: string }) => l.code === 'B-01-01-01')).toMatchObject({ direction: 'frozen', reason_code: 'count' });
    // El conteo se registra sobre la ubicación congelada.
    const plan = await run(env, env.admin, 'count.plan_create', { warehouseCode: W, name: 'Conteo congelado', by: 'locations', locationCodes: ['B-01-01-01'] });
    const [t] = await env.sql`SELECT id FROM wms.task WHERE group_id = ${plan.planId}`;
    const [bal] = await env.sql`SELECT sum(qty)::float AS q FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id WHERE l.code = 'B-01-01-01'`;
    await run(env, env.admin, 'count.submit', { taskId: t!.id, lines: [{ sku: 'TORN', qty: bal!.q - 1 }] });
    const applied = await run(env, env.admin, 'count.apply_variances', { planId: plan.planId, note: 'Conteo con ubicación congelada' });
    expect(applied.applied).toBe(1);
    await run(env, env.admin, 'location.unlock', { warehouseCode: W, codes: ['B-01-01-01'], reason: 'count', note: 'Conteo cerrado' });
    await move('B-01-01-01', 'B-02-01-01', 'TORN', 1);
  });

  it('el acomodo no sugiere ubicaciones bloqueadas para entrada', async () => {
    await run(env, env.admin, 'zone.create', { warehouseCode: W, code: 'LK', name: 'Bloqueos', kind: 'storage' });
    await loc('LK-01', 'LK', { pickSequence: 1 });
    await loc('LK-02', 'LK', { pickSequence: 2 });
    await item('BLOQ');
    await setting('inbound.putaway_zone_codes', ['LK'], 'item', 'BLOQ');
    await run(env, env.admin, 'location.lock', { warehouseCode: W, codes: ['LK-01'], direction: 'inbound', reason: 'maintenance' });
    const s = await query(env, env.admin, 'view.putaway_suggestion', { warehouseCode: W, sku: 'BLOQ', qty: 1 });
    expect(s.locationCode).toBe('LK-02');
  });
});

describe('maestro de artículo: empaques, códigos de barras y vida útil', () => {
  it('jerarquía de empaque con factores, medidas y código de barras por nivel', async () => {
    await item('REFRESCO', { weightKg: 0.6, uoms: [{ uom: 'SIX', factor: 6, level: 'inner' }] });
    await run(env, env.admin, 'item.uom_set', { sku: 'REFRESCO', uom: 'CJ', factor: 24, level: 'case', lengthCm: 40, widthCm: 27, heightCm: 25, weightKg: 15, barcode: '17501000000012' });
    // La tarima debe ser múltiplo exacto de la caja.
    await expect(run(env, env.admin, 'item.uom_set', { sku: 'REFRESCO', uom: 'TAR', factor: 1000, level: 'pallet' })).rejects.toThrow(/no es múltiplo exacto de la caja/);
    await expect(run(env, env.admin, 'item.uom_set', { sku: 'REFRESCO', uom: 'TAR', factor: 12, level: 'pallet' })).rejects.toThrow(/debe contener más unidades/);
    await run(env, env.admin, 'item.uom_set', { sku: 'REFRESCO', uom: 'TAR', factor: 960, level: 'pallet', barcode: '27501000000019' });
    // El código de barras de la caja se reconoce como 24 piezas.
    await adj('A-02-02-02', 'REFRESCO', 48);
    const r = await move('A-02-02-02', 'A-02-02-01', '17501000000012', 1);
    const [mv] = await env.sql`SELECT qty::float FROM wms.inventory_movement WHERE id = ${r.movementId}`;
    expect(mv!.qty).toBe(24);
    // Un código de barras no se repite entre artículos.
    await expect(run(env, env.admin, 'item.barcode_add', { sku: 'SACO', barcode: '17501000000012' })).rejects.toThrow('El código de barras 17501000000012 ya está asignado a REFRESCO.');
    await expect(run(env, env.admin, 'item.barcode_add', { sku: 'SACO', barcode: '999', uom: 'CJ' })).rejects.toThrow(/no tiene la unidad CJ/);
    const pack = await query(env, env.admin, 'view.item_packaging', { sku: 'REFRESCO' });
    expect(pack.uoms.map((u: { uom: string }) => u.uom)).toEqual(['SIX', 'CJ', 'TAR']);
    expect(pack.uoms[1]).toMatchObject({ level: 'case', weight_kg: 15, barcodes: ['17501000000012'] });
  });

  it('vida útil mínima al recibir', async () => {
    await item('QUESO', { lotControlled: true, expiryControlled: true });
    await setting('inbound.min_remaining_shelf_life_days', 30, 'item', 'QUESO');
    const rec = await run(env, env.admin, 'receipt.open', { warehouseCode: W, dockLocationCode: 'REC-01' });
    const soon = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
    await expect(run(env, env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'QUESO', qty: 5, lotCode: 'Q1', expiryDate: soon }))
      .rejects.toThrow(/caduca en 10 días y para recibir se piden al menos 30/);
    const later = new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10);
    await run(env, env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'QUESO', qty: 5, lotCode: 'Q2', expiryDate: later });
  });
});

describe('peso variable (catch weight)', () => {
  it('captura el peso real al recibir y rechaza lo que está fuera de tolerancia', async () => {
    await expect(item('PIERNA-X', { catchWeight: true })).rejects.toThrow(/peso nominal/);
    await item('PIERNA', { catchWeight: true, weightKg: 8 }); // nominal 8 kg por pieza, tolerancia 10% por defecto
    const rec = await run(env, env.admin, 'receipt.open', { warehouseCode: W, dockLocationCode: 'REC-01' });
    await expect(run(env, env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'PIERNA', qty: 2 }))
      .rejects.toThrow('PIERNA es de peso variable: captura el peso real de lo que recibes.');
    await expect(run(env, env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'PIERNA', qty: 2, actualWeightKg: 20 }))
      .rejects.toThrow(/El peso capturado \(10 kg por unidad\) está fuera de la tolerancia de 10% sobre el nominal de 8 kg \(de 7.2 a 8.8 kg\)/);
    const ok = await run(env, env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'PIERNA', qty: 2, actualWeightKg: 16.9 });
    const [mv] = await env.sql`SELECT actual_weight_kg::float FROM wms.inventory_movement WHERE id = ${ok.movementId}`;
    expect(mv!.actual_weight_kg).toBe(16.9);
    // La tolerancia se ajusta por artículo.
    await setting('item.catch_weight_tolerance_pct', 30, 'item', 'PIERNA');
    await run(env, env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'PIERNA', qty: 1, actualWeightKg: 10 });
    // Y la captura puede volverse opcional (usa el nominal).
    await setting('item.catch_weight_capture', 'optional', 'item', 'PIERNA');
    await run(env, env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'PIERNA', qty: 1 });
  });

  it('al surtir también se captura y valida el peso real', async () => {
    await item('QUESO-BOLA', { catchWeight: true, weightKg: 2 });
    await adj('A-02-01-02', 'QUESO-BOLA', 10);
    await run(env, env.admin, 'partner.create', { kind: 'customer', code: 'CLI-PV', name: 'Cliente peso variable' });
    await run(env, env.admin, 'order.create', { warehouseCode: W, orderNumber: 'PV-1', customerCode: 'CLI-PV', lines: [{ sku: 'QUESO-BOLA', qty: 3 }] });
    const wave = await run(env, env.admin, 'wave.plan', { warehouseCode: W, stagingLocationCode: 'PACK-01', orderNumbers: ['PV-1'] });
    await run(env, env.admin, 'wave.release', { waveId: wave.waveId });
    const [t] = await env.sql`SELECT id FROM wms.task WHERE group_id = ${wave.waveId}`;
    const pick = { taskId: t!.id, locationCode: 'A-02-01-02', sku: 'QUESO-BOLA', qty: 3 };
    await expect(run(env, env.admin, 'pick.confirm', pick)).rejects.toThrow(/captura el peso real de lo que surtes/);
    await expect(run(env, env.admin, 'pick.confirm', { ...pick, actualWeightKg: 4 })).rejects.toThrow(/fuera de la tolerancia/);
    const ok = await run(env, env.admin, 'pick.confirm', { ...pick, actualWeightKg: 6.2 });
    const [mv] = await env.sql`SELECT actual_weight_kg::float FROM wms.inventory_movement WHERE id = ${ok.movementId}`;
    expect(mv!.actual_weight_kg).toBe(6.2);
  });

  it('las pantallas RF de recibir y surtir piden el peso real como paso opcional', async () => {
    const flows = await query<{ id: string; steps: { field: string; optional?: boolean }[] }[]>(env, env.admin, 'view.rf_flows', { warehouseCode: W });
    for (const id of ['receive', 'pick']) {
      const step = flows.find((f) => f.id === id)!.steps.find((s) => s.field === 'actualWeightKg');
      expect(step?.optional).toBe(true);
    }
  });

  it('el libro de movimientos cuadra con los saldos', async () => {
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });
});
