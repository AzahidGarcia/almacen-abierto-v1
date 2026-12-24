// Pruebas del bloque "reglas de almacenaje": familias, grupos de
// almacenamiento con herencia, compartimentos, matriz de compatibilidad
// (misma ubicación, contiguas, pasillo, zona, siempre abajo), restricciones
// por zona o ubicación, medidas de nave, pasillos y racks (con carga por
// nivel), ocupación, preferencias de acomodo (zona del grupo, pesados abajo,
// voluminosos a piso, zona de oro, llenado, mismo lote), rotación
// (FMFO, por lote, del cliente, vida útil en %), surtido fuera de rotación con
// motivo y los puntos de enganche para reglas propias.
// Las reglas viven en applyMovement, así que se prueban con inventory.adjust
// e inventory.move; el acomodo con view.putaway_suggestion.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { systemActor } from '../src/core/authz.js';
import { registerDestinationRule } from '../src/core/location-rules.js';
import { registerPutawayRanker } from '../src/core/putaway.js';
import { registerAllocationOrder } from '../src/modules/outbound-core.js';
import type { Actor } from '../src/core/types.js';
import { createTestEnv, ledgerMatchesBalances, makeUser, query, run, type TestEnv } from './helpers.js';

let env: TestEnv;
let sys: Actor;
const W = 'WR';
const adj = (loc: string, sku: string, delta: number, extra = {}) =>
  run(env, sys, 'inventory.adjust', { warehouseCode: W, locationCode: loc, sku, delta, category: delta > 0 ? 'found' : 'shrinkage', reasonCode: 'INICIAL', ...extra });
const move = (from: string, to: string, sku: string, qty: number, extra = {}) =>
  run(env, env.admin, 'inventory.move', { warehouseCode: W, fromLocationCode: from, toLocationCode: to, sku, qty, ...extra });
const loc = (code: string, zoneCode: string, extra = {}) => run(env, env.admin, 'location.create', { warehouseCode: W, zoneCode, code, ...extra });
const item = (sku: string, extra = {}) => run(env, env.admin, 'item.create', { sku, description: sku, ...extra });
const setting = (key: string, value: unknown, scopeKind = 'org', scopeCode?: string) =>
  run(env, env.admin, 'setting.set', { key, scopeKind, scopeCode, warehouseCode: W, value });
const group = (code: string, category = 'other', extra = {}) => run(env, env.admin, 'storage_group.create', { code, name: code, category, ...extra });
const assign = (groupCode: string, targetKind: string, targetCode: string, mode = 'include') =>
  run(env, env.admin, 'storage_group.assign', { groupCode, targetKind, targetCode, mode });
const rule = (groupA: string, groupB: string, separation: string, extra = {}) =>
  run(env, env.admin, 'storage_group.rule_set', { groupA, groupB, separation, ...extra });
const suggest = (sku: string, qty: number, extra = {}) => query(env, env.admin, 'view.putaway_suggestion', { warehouseCode: W, sku, qty, ...extra });

beforeAll(async () => {
  env = await createTestEnv();
  sys = systemActor(env.orgId);
  const a = env.admin;
  await run(env, a, 'warehouse.create', { code: W, name: 'Almacén de reglas' });
  for (const [code, kind] of [['DOCK', 'dock'], ['SECOS', 'storage'], ['MIX', 'storage'], ['QUIM', 'storage'], ['PISO', 'bulk'], ['RACK', 'storage'], ['PIC', 'pick']]) {
    await run(env, a, 'zone.create', { warehouseCode: W, code, name: code, kind });
  }
  await loc('REC-01', 'DOCK', { role: 'receiving' });
  await loc('STG-01', 'DOCK', { role: 'staging' });
  await setting('inventory.adjust_approval_threshold_units', 1000000);
  await run(env, a, 'partner.create', { kind: 'customer', code: 'CADENA', name: 'Cadena de autoservicio' });
  await run(env, a, 'partner.create', { kind: 'customer', code: 'TIENDITA', name: 'Tienda de barrio' });
});
afterAll(async () => env?.close());

// ---------------------------------------------------------------------
describe('familias de artículos', () => {
  it('jerarquía departamento > familia > subfamilia con validación de niveles', async () => {
    await run(env, env.admin, 'item_family.create', { code: 'ABARROTES', name: 'Abarrotes', level: 'department' });
    await run(env, env.admin, 'item_family.create', { code: 'GRANOS', name: 'Granos y semillas', level: 'family', parentCode: 'ABARROTES' });
    await run(env, env.admin, 'item_family.create', { code: 'ARROZ', name: 'Arroz', level: 'subfamily', parentCode: 'GRANOS' });
    await run(env, env.admin, 'item_family.create', { code: 'LIMPIEZA', name: 'Limpieza del hogar', level: 'department' });
    await run(env, env.admin, 'item_family.create', { code: 'CLORADOS', name: 'Blanqueadores', level: 'family', parentCode: 'LIMPIEZA' });
    await run(env, env.admin, 'item_family.create', { code: 'CARNES', name: 'Carnes y salchichonería', level: 'department' });
    // Errores de captura: nivel equivocado, departamento con padre, familia sin padre, código repetido.
    await expect(run(env, env.admin, 'item_family.create', { code: 'X1', name: 'x', level: 'subfamily', parentCode: 'ABARROTES' })).rejects.toThrow(/cuelga de un familia/);
    await expect(run(env, env.admin, 'item_family.create', { code: 'X2', name: 'x', level: 'department', parentCode: 'ABARROTES' })).rejects.toThrow(/no lleva padre/);
    await expect(run(env, env.admin, 'item_family.create', { code: 'X3', name: 'x', level: 'family' })).rejects.toThrow(/necesita su departamento/);
    await expect(run(env, env.admin, 'item_family.create', { code: 'ARROZ', name: 'x', level: 'department' })).rejects.toThrow(/Ya existe/);
    const fams = await query(env, env.admin, 'view.item_families');
    expect(fams.find((f: { code: string }) => f.code === 'ARROZ')).toMatchObject({ level: 'subfamily', parent_code: 'GRANOS' });
  });

  it('un ajuste de la familia lo heredan sus artículos, salvo que el artículo diga otra cosa', async () => {
    await item('ARROZ-1KG', { lotControlled: true, weightKg: 1, lengthCm: 20, widthCm: 12, heightCm: 6 });
    await item('ARROZ-5KG', { lotControlled: true, weightKg: 5 });
    await run(env, env.admin, 'item.family_assign', { familyCode: 'ARROZ', skus: ['ARROZ-1KG', 'ARROZ-5KG'] });
    // FEFO en el departamento: lo heredan los dos.
    await setting('outbound.allocation_strategy', 'FEFO', 'item_family', 'ABARROTES');
    await setting('outbound.allocation_strategy', 'FMFO', 'item', 'ARROZ-5KG');
    const s1 = await query(env, env.admin, 'view.settings', { warehouseCode: W, sku: 'ARROZ-1KG' });
    const s2 = await query(env, env.admin, 'view.settings', { warehouseCode: W, sku: 'ARROZ-5KG' });
    const strat = (rows: { key: string; value: unknown; source: { scopeKind: string } }[]) => rows.find((r) => r.key === 'outbound.allocation_strategy')!;
    expect(strat(s1)).toMatchObject({ value: 'FEFO', source: { scopeKind: 'item_family' } });
    expect(strat(s2)).toMatchObject({ value: 'FMFO', source: { scopeKind: 'item' } });
    // Un ajuste que no se configura por clase tampoco por familia.
    await expect(setting('inbound.putaway_overflow_location', 'X', 'item_family', 'ARROZ')).rejects.toThrow(/no se configura/);
  });

  it('no se archiva una familia con subfamilias o artículos', async () => {
    await expect(run(env, env.admin, 'item_family.archive', { code: 'GRANOS', reason: 'reorganización' })).rejects.toThrow(/familias o subfamilias activas/);
    await expect(run(env, env.admin, 'item_family.archive', { code: 'ARROZ', reason: 'reorganización' })).rejects.toThrow(/2 artículos/);
    await run(env, env.admin, 'item_family.create', { code: 'TEMPORAL', name: 'Temporada', level: 'department' });
    expect(await run(env, env.admin, 'item_family.archive', { code: 'TEMPORAL', reason: 'fin de temporada' })).toMatchObject({ archived: 1 });
    await expect(run(env, env.admin, 'item.family_assign', { familyCode: 'TEMPORAL', skus: ['ARROZ-1KG'] })).rejects.toThrow(/archivada/);
  });
});

// ---------------------------------------------------------------------
describe('grupos de almacenamiento con herencia', () => {
  beforeAll(async () => {
    await group('ALIMENTO', 'food_safety');
    await group('SECO', 'moisture', { preferredZoneCodes: ['SECOS'] });
    await group('HUMEDO', 'moisture');
    await group('QUIMICO', 'chemical', { preferredZoneCodes: ['QUIM'] });
    await group('CACAHUATE', 'allergen');
    await group('CRUDO', 'food_safety');
    await group('LISTO', 'food_safety');
    await item('JITOMATE', { description: 'Jitomate saladet a granel' });
    await item('CLORO', { description: 'Blanqueador 3.8 L', weightKg: 4 });
    await item('CACAHUATE-JAP', { description: 'Cacahuate japonés 1 kg' });
    await item('GALLETA', { description: 'Galleta de avena' });
    await item('ARROZ-PROMO', { description: 'Arroz con cacahuate de regalo' });
    await run(env, env.admin, 'item.family_assign', { familyCode: 'ABARROTES', skus: ['CACAHUATE-JAP', 'GALLETA', 'JITOMATE'] });
    await run(env, env.admin, 'item.family_assign', { familyCode: 'ARROZ', skus: ['ARROZ-PROMO'] });
    await run(env, env.admin, 'item.family_assign', { familyCode: 'CLORADOS', skus: ['CLORO'] });
    // Todo abarrotes es alimento y seco; el jitomate se quita "seco" y es húmedo.
    await assign('ALIMENTO', 'item_family', 'ABARROTES');
    await assign('SECO', 'item_family', 'ABARROTES');
    await assign('SECO', 'item', 'JITOMATE', 'exclude');
    await assign('HUMEDO', 'item', 'JITOMATE');
    await assign('QUIMICO', 'item_family', 'LIMPIEZA');
    await assign('CACAHUATE', 'item', 'CACAHUATE-JAP');
  });

  it('el perfil del artículo muestra grupos efectivos y de dónde los hereda', async () => {
    const p = await query(env, env.admin, 'view.item_storage_profile', { warehouseCode: W, sku: 'ARROZ-1KG' });
    expect(p.family).toBe('ARROZ');
    expect(p.groups.map((g: { code: string }) => g.code).sort()).toEqual(['ALIMENTO', 'SECO']);
    expect(p.sources).toEqual(expect.arrayContaining([expect.objectContaining({ group_code: 'SECO', target_kind: 'item_family', from_code: 'ABARROTES' })]));
    expect(p.rotation).toMatchObject({ value: 'FEFO', source: { scopeKind: 'item_family' } });
    const j = await query(env, env.admin, 'view.item_storage_profile', { warehouseCode: W, sku: 'JITOMATE' });
    expect(j.groups.map((g: { code: string }) => g.code).sort()).toEqual(['ALIMENTO', 'HUMEDO']);
    const groups = await query(env, env.admin, 'view.storage_groups');
    expect(groups.find((g: { code: string }) => g.code === 'SECO')).toMatchObject({ families: 1, exclusions: 1 });
    const members = await query(env, env.admin, 'view.storage_group_members', { groupCode: 'SECO' });
    expect(members).toEqual(expect.arrayContaining([expect.objectContaining({ target_kind: 'item', target_code: 'JITOMATE', mode: 'exclude' })]));
  });

  it('quitar la exclusión hace que vuelva a heredar', async () => {
    await run(env, env.admin, 'storage_group.unassign', { groupCode: 'SECO', targetKind: 'item', targetCode: 'JITOMATE' });
    let j = await query(env, env.admin, 'view.item_storage_profile', { warehouseCode: W, sku: 'JITOMATE' });
    expect(j.groups.map((g: { code: string }) => g.code)).toContain('SECO');
    await assign('SECO', 'item', 'JITOMATE', 'exclude');
    j = await query(env, env.admin, 'view.item_storage_profile', { warehouseCode: W, sku: 'JITOMATE' });
    expect(j.groups.map((g: { code: string }) => g.code)).not.toContain('SECO');
    await expect(run(env, env.admin, 'storage_group.unassign', { groupCode: 'CACAHUATE', targetKind: 'item', targetCode: 'GALLETA' })).rejects.toThrow(/asignación/);
  });
});

// ---------------------------------------------------------------------
describe('compartimentos (subdivisión de ubicaciones)', () => {
  beforeAll(async () => {
    await loc('R-01', 'MIX', { kind: 'shelf', widthCm: 120, heightCm: 40, depthCm: 50, aisle: 'M', bay: '01', level: '01' });
    await loc('R-02', 'MIX', { kind: 'shelf', widthCm: 100, aisle: 'M', bay: '02', level: '01' });
  });

  it('divide una repisa en lado seco y lado húmedo; cada lado acepta su grupo', async () => {
    const res = await run(env, env.admin, 'location.subdivide', {
      warehouseCode: W, locationCode: 'R-01',
      compartments: [{ suffix: 'S', widthCm: 60, onlyGroups: ['SECO'] }, { suffix: 'H', widthCm: 60, onlyGroups: ['HUMEDO'] }],
    });
    expect(res.compartments).toEqual(['R-01-S', 'R-01-H']);
    const [child] = await env.sql`SELECT aisle, bay, level, width_cm::float, height_cm::float, parent_location_id IS NOT NULL AS child FROM wms.location WHERE code = 'R-01-H'`;
    expect(child).toMatchObject({ aisle: 'M', bay: '01', level: '01', width_cm: 60, height_cm: 40, child: true });
    // La ubicación padre ya no recibe inventario: va a un compartimento.
    await expect(adj('R-01', 'GALLETA', 5)).rejects.toThrow(/dividida en compartimentos: guarda en R-01-H, R-01-S/);
    // Lo seco no entra al lado húmedo, y lo húmedo no entra al seco.
    await expect(adj('R-01-H', 'GALLETA', 5)).rejects.toThrow(/solo acepta "HUMEDO" y GALLETA no es de ese grupo/);
    await expect(adj('R-01-S', 'JITOMATE', 5)).rejects.toThrow(/solo acepta "SECO"/);
    await adj('R-01-S', 'GALLETA', 5);
    await adj('R-01-H', 'JITOMATE', 5);
    const r = await query(env, env.admin, 'view.storage_group_restrictions', { warehouseCode: W });
    expect(r).toEqual(expect.arrayContaining([expect.objectContaining({ target_code: 'R-01-S', parent_code: 'R-01', group_code: 'SECO', mode: 'only' })]));
  });

  it('excepciones: con inventario, compartimento de compartimento, medidas que no caben, sufijo repetido, unir con inventario', async () => {
    await adj('R-02', 'GALLETA', 1);
    await expect(run(env, env.admin, 'location.subdivide', { warehouseCode: W, locationCode: 'R-02', compartments: [{ suffix: 'A' }, { suffix: 'B' }] }))
      .rejects.toThrow(/tiene inventario/);
    await adj('R-02', 'GALLETA', -1);
    await expect(run(env, env.admin, 'location.subdivide', { warehouseCode: W, locationCode: 'R-02', compartments: [{ suffix: 'A', widthCm: 60 }, { suffix: 'B', widthCm: 60 }] }))
      .rejects.toThrow(/suman 120 cm de ancho y R-02 mide 100/);
    await expect(run(env, env.admin, 'location.subdivide', { warehouseCode: W, locationCode: 'R-02', compartments: [{ suffix: 'A' }, { suffix: 'a' }] }))
      .rejects.toThrow(/se repiten/);
    await expect(run(env, env.admin, 'location.subdivide', { warehouseCode: W, locationCode: 'R-01-S', compartments: [{ suffix: 'A' }, { suffix: 'B' }] }))
      .rejects.toThrow(/ya es un compartimento/);
    await expect(run(env, env.admin, 'location.subdivide', { warehouseCode: W, locationCode: 'R-01', compartments: [{ suffix: 'X' }, { suffix: 'Y' }] }))
      .rejects.toThrow(/ya está dividida/);
    await expect(run(env, env.admin, 'location.merge_compartments', { warehouseCode: W, locationCode: 'R-01', reason: 'cambio de acomodo' }))
      .rejects.toThrow(/R-01-S, R-01-H tienen inventario|R-01-H, R-01-S tienen inventario/);
    // Dividida y unida sin inventario: los compartimentos se archivan.
    await run(env, env.admin, 'location.subdivide', { warehouseCode: W, locationCode: 'R-02', compartments: [{ suffix: 'A' }, { suffix: 'B' }] });
    expect(await run(env, env.admin, 'location.merge_compartments', { warehouseCode: W, locationCode: 'R-02', reason: 'regresa a repisa completa' })).toMatchObject({ archived: 2 });
    await adj('R-02', 'GALLETA', 1); // ya acepta inventario otra vez
  });
});

// ---------------------------------------------------------------------
describe('matriz de compatibilidad entre grupos', () => {
  beforeAll(async () => {
    // Pasillo S en la zona SECOS: dos columnas (bahías 01 y 02) de dos niveles, y la bahía 04 lejos.
    for (const [code, bay, level, h] of [['S-01-01', '01', '01', 0], ['S-01-02', '01', '02', 150], ['S-02-01', '02', '01', 0], ['S-02-02', '02', '02', 150], ['S-04-01', '04', '01', 0]] as const) {
      await loc(code, 'SECOS', { aisle: 'S', bay, level, floorHeightCm: h });
    }
    await loc('T-01-01', 'SECOS', { aisle: 'T', bay: '01', level: '01' });
    await loc('Q-01-01', 'QUIM', { aisle: 'Q', bay: '01', level: '01' });
  });

  it('misma ubicación: seco y húmedo no se juntan, en ubicaciones distintas sí', async () => {
    await rule('SECO', 'HUMEDO', 'location', { note: 'El húmedo transmite humedad y hongos al seco' });
    await adj('S-01-01', 'GALLETA', 10);
    await expect(adj('S-01-01', 'JITOMATE', 5)).rejects.toThrow(/JITOMATE \(HUMEDO\) es incompatible con GALLETA \(SECO\) que ya está en S-01-01/);
    // También aplica al mover (todo movimiento pasa por las reglas).
    await adj('S-02-01', 'JITOMATE', 5);
    await expect(move('S-02-01', 'S-01-01', 'JITOMATE', 1)).rejects.toThrow(/incompatible/);
    // En andén y preparación conviven cargas mixtas.
    await adj('STG-01', 'GALLETA', 1);
    await adj('STG-01', 'JITOMATE', 1);
  });

  it('contiguas: químicos ni en la misma columna ni en la bahía vecina de los alimentos', async () => {
    await rule('QUIMICO', 'ALIMENTO', 'adjacent', { note: 'Derrames y olores' });
    await expect(adj('S-01-02', 'CLORO', 2)).rejects.toThrow(/CLORO \(QUIMICO\) es incompatible con GALLETA \(ALIMENTO\) que está en S-01-01/); // arriba
    await expect(adj('S-02-02', 'CLORO', 2)).rejects.toThrow(/que está en S-02-01/); // misma columna que el jitomate
    await adj('S-04-01', 'CLORO', 2); // dos bahías más allá: no es contigua
    // Un alimento tampoco entra junto al cloro (la regla es en los dos sentidos).
    await loc('S-03-01', 'SECOS', { aisle: 'S', bay: '03', level: '01' });
    await expect(adj('S-03-01', 'ARROZ-PROMO', 1)).rejects.toThrow(/ARROZ-PROMO \(ALIMENTO\) es incompatible con CLORO \(QUIMICO\) que está en S-04-01/);
  });

  it('pasillo y zona, con regla más específica que anula la general', async () => {
    await rule('QUIMICO', 'ALIMENTO', 'aisle', { warehouseCode: W });
    await expect(adj('S-03-01', 'ARROZ-PROMO', 1)).rejects.toThrow(/regla "no en el mismo pasillo"/);
    await adj('T-01-01', 'ARROZ-PROMO', 1); // otro pasillo de la misma zona
    // Al endurecer la regla a "zona", avisa lo que YA está junto y ahora la viola (el cloro en S-04-01).
    const hard = await rule('QUIMICO', 'ALIMENTO', 'zone', { warehouseCode: W });
    expect(hard.currentConflicts).toEqual(expect.arrayContaining([expect.objectContaining({ location: 'S-04-01', sku: 'CLORO', rule: 'group_zone' })]));
    await expect(adj('T-01-01', 'GALLETA', 1)).rejects.toThrow(/regla "no en la misma zona"/);
    // En la zona de químicos el almacén permite convivir (por ejemplo producto sellado de limpieza y snacks de exhibición).
    await rule('QUIMICO', 'ALIMENTO', 'none', { warehouseCode: W, zoneCode: 'QUIM' });
    await adj('Q-01-01', 'CLORO', 1);
    await adj('Q-01-01', 'GALLETA', 1);
    const m = await query(env, env.admin, 'view.storage_group_matrix', { warehouseCode: W, zoneCode: 'QUIM' });
    expect(m.rules.find((r: { group_a: string }) => r.group_a === 'QUIMICO')).toMatchObject({ separation: 'none', source: 'zone' });
    const m2 = await query(env, env.admin, 'view.storage_group_matrix', { warehouseCode: W, zoneCode: 'SECOS' });
    expect(m2.rules.find((r: { group_a: string }) => r.group_a === 'QUIMICO')).toMatchObject({ separation: 'zone', source: 'warehouse' });
    // Se regresa a la regla general (la de almacén se quita).
    await run(env, env.admin, 'storage_group.rule_clear', { groupA: 'ALIMENTO', groupB: 'QUIMICO', warehouseCode: W, reason: 'vuelve a contiguas' });
    await adj('T-01-01', 'GALLETA', 1);
    await expect(rule('SECO', 'SECO', 'zone')).rejects.toThrow(/dos grupos distintos/);
  });

  it('siempre abajo: lo crudo nunca encima de lo listo para comer en la misma columna', async () => {
    await item('CARNE-CRUDA', { description: 'Bistec de res', temperatureClass: 'ambient' });
    await item('JAMON', { description: 'Jamón de pavo rebanado' });
    await assign('CRUDO', 'item', 'CARNE-CRUDA');
    await assign('LISTO', 'item', 'JAMON');
    await rule('CRUDO', 'LISTO', 'below', { note: 'Código de alimentos: lo crudo abajo para que no gotee' });
    for (const [code, level, h] of [['C-01-01', '01', 0], ['C-01-02', '02', 100], ['C-01-03', '03', 200]] as const) {
      await loc(code, 'MIX', { aisle: 'C', bay: '01', level, floorHeightCm: h });
    }
    await adj('C-01-02', 'JAMON', 4);
    await expect(adj('C-01-03', 'CARNE-CRUDA', 2)).rejects.toThrow(/debe ir abajo de JAMON/);
    await expect(adj('C-01-02', 'CARNE-CRUDA', 2)).rejects.toThrow(/no puede compartir la ubicación C-01-02/);
    await adj('C-01-01', 'CARNE-CRUDA', 2);
    // Y lo listo no se pone abajo de lo crudo: la carne sube al nivel 2 y el jamón no puede ir al 1.
    await adj('C-01-02', 'JAMON', -4);
    await move('C-01-01', 'C-01-02', 'CARNE-CRUDA', 2);
    await expect(adj('C-01-01', 'JAMON', 1)).rejects.toThrow(/no puede ir abajo de CARNE-CRUDA \(CRUDO, en C-01-02\)/);
    await adj('C-01-03', 'JAMON', 1); // arriba sí
  });

  it('restricción por zona (no acepta) y apagar la regla por ajuste', async () => {
    await run(env, env.admin, 'storage_group.restrict', { warehouseCode: W, zoneCode: 'SECOS', groupCode: 'HUMEDO', mode: 'deny' });
    await expect(adj('T-01-01', 'JITOMATE', 1)).rejects.toThrow(/es del grupo "HUMEDO" y la ubicación T-01-01 no acepta ese grupo/);
    // Lo que ya estaba (el jitomate en S-02-01) aparece como conflicto para que lo reubiquen.
    const c = await query(env, env.admin, 'view.storage_conflicts', { warehouseCode: W });
    expect(c).toEqual(expect.arrayContaining([expect.objectContaining({ location: 'S-02-01', sku: 'JITOMATE', rule: 'group_denied' })]));
    await expect(run(env, env.admin, 'storage_group.restrict', { warehouseCode: W, zoneCode: 'SECOS', locationCode: 'T-01-01', groupCode: 'HUMEDO', mode: 'deny' }))
      .rejects.toThrow(/solo una/);
    // Un almacén que no quiere grupos los apaga por ajuste (por zona, ubicación, clase o artículo).
    await setting('location.enforce_storage_groups', false, 'item', 'JITOMATE');
    await adj('T-01-01', 'JITOMATE', 1);
    await run(env, env.admin, 'setting.clear', { key: 'location.enforce_storage_groups', scopeKind: 'item', scopeCode: 'JITOMATE' });
    await run(env, env.admin, 'storage_group.unrestrict', { warehouseCode: W, zoneCode: 'SECOS', groupCode: 'HUMEDO', reason: 'zona mixta temporal' });
  });

  it('permisos: operación no cambia la matriz ni los grupos', async () => {
    const op = await makeUser(env, 'operador-reglas', ['operator']);
    await expect(run(env, op, 'storage_group.rule_set', { groupA: 'SECO', groupB: 'HUMEDO', separation: 'none' })).rejects.toThrow(/permiso/);
    await expect(run(env, op, 'storage_group.assign', { groupCode: 'SECO', targetKind: 'item', targetCode: 'JITOMATE' })).rejects.toThrow(/permiso/);
    await expect(run(env, op, 'item_family.create', { code: 'NOP', name: 'x', level: 'department' })).rejects.toThrow(/permiso/);
  });
});

// ---------------------------------------------------------------------
describe('medidas de la nave, pasillos y racks', () => {
  it('nave: superficie útil no mayor que la del terreno', async () => {
    await expect(run(env, env.admin, 'warehouse.dimensions_set', { warehouseCode: W, lengthM: 60, widthM: 40, usableAreaM2: 3000 }))
      .rejects.toThrow(/no puede ser mayor que largo por ancho \(2400/);
    await run(env, env.admin, 'warehouse.dimensions_set', { warehouseCode: W, lengthM: 60, widthM: 40, clearHeightM: 9, usableAreaM2: 1800, floorLoadKgM2: 5000 });
  });

  it('pasillo: avisa si es más angosto que lo que pide el equipo', async () => {
    const narrow = await run(env, env.admin, 'aisle.set', { warehouseCode: W, code: 'P', zoneCode: 'RACK', widthM: 2.2, lengthM: 30, equipment: 'counterbalance' });
    expect(narrow.warnings[0]).toMatch(/2.2 m y un equipo tipo counterbalance suele necesitar 3.5 m/);
    const ok = await run(env, env.admin, 'aisle.set', { warehouseCode: W, code: 'P', zoneCode: 'RACK', widthM: 3.0, lengthM: 30, equipment: 'reach_truck' });
    expect(ok.warnings).toEqual([]);
    const long = await run(env, env.admin, 'aisle.set', { warehouseCode: W, code: 'Z', widthM: 3, lengthM: 80, equipment: 'reach_truck' });
    expect(long.warnings[0]).toMatch(/la nave 60 m/);
  });

  it('rack selectivo: genera ubicaciones con altura, medidas y peso por posición; valida contra la nave', async () => {
    // Rack típico para tarima 1.20 x 1.00: larguero de 270 cm (2 tarimas), fondo 100 cm, 3 niveles, 2,000 kg por nivel.
    const res = await run(env, env.admin, 'rack.create', {
      warehouseCode: W, zoneCode: 'RACK', aisleCode: 'P', code: '01', heightCm: 450, widthCm: 270, depthCm: 100,
      levels: 3, positionsPerLevel: 2, levelLoadKg: 2000, bayLoadKg: 5000, levelHeightsCm: [0, 150, 300],
    });
    expect(res).toMatchObject({ created: 6, linked: 0 });
    expect(res.warnings[0]).toMatch(/3 niveles de 2000 kg la bahía cargaría 6000 kg/);
    const [l2] = await env.sql`SELECT kind, floor_height_cm::float, height_cm::float, width_cm::float, max_weight_kg::float, level FROM wms.location WHERE code = 'P-01-02-01'`;
    expect(l2).toMatchObject({ kind: 'pallet_single', floor_height_cm: 150, height_cm: 135, width_cm: 135, max_weight_kg: 1000, level: '02' });
    const [l1] = await env.sql`SELECT kind FROM wms.location WHERE code = 'P-01-01-01'`;
    expect(l1!.kind).toBe('floor'); // el nivel de piso
    await expect(run(env, env.admin, 'rack.create', { warehouseCode: W, zoneCode: 'RACK', aisleCode: 'P', code: '01', heightCm: 450, widthCm: 270, depthCm: 100, levels: 3 }))
      .rejects.toThrow(/Ya existe el rack P-01/);
    await expect(run(env, env.admin, 'rack.create', { warehouseCode: W, zoneCode: 'RACK', aisleCode: 'P', code: '09', heightCm: 1000, widthCm: 270, depthCm: 100, levels: 5 }))
      .rejects.toThrow(/altura libre de la nave es 900 cm/);
    await expect(run(env, env.admin, 'rack.create', { warehouseCode: W, zoneCode: 'RACK', aisleCode: 'P', code: '09', heightCm: 400, widthCm: 270, depthCm: 100, levels: 3, levelHeightsCm: [0, 200, 150] }))
      .rejects.toThrow(/de abajo hacia arriba/);
    // Una ubicación que ya existía con ese código se liga al rack en vez de duplicarse.
    await loc('P-02-01-01', 'RACK', { aisle: 'P', bay: '02', level: '01' });
    const linked = await run(env, env.admin, 'rack.create', { warehouseCode: W, zoneCode: 'RACK', aisleCode: 'P', code: '02', heightCm: 300, widthCm: 270, depthCm: 100, levels: 2, positionsPerLevel: 1, levelLoadKg: 1000 });
    expect(linked).toMatchObject({ created: 1, linked: 1 });
    // No se puede bajar la altura libre de la nave por debajo de un rack.
    await expect(run(env, env.admin, 'warehouse.dimensions_set', { warehouseCode: W, clearHeightM: 4 })).rejects.toThrow(/El rack P-01 mide 450 cm/);
  });

  it('carga por nivel y por bahía del rack', async () => {
    await item('CEMENTO', { description: 'Cemento gris 50 kg', weightKg: 50 });
    await adj('P-01-02-01', 'CEMENTO', 20); // 1,000 kg en una posición del nivel 2
    // La posición aguanta 1,000 kg: la otra posición del mismo nivel también 1,000 kg; el nivel 2,000 kg.
    await adj('P-01-02-02', 'CEMENTO', 20);
    await expect(adj('P-01-02-02', 'CEMENTO', 1)).rejects.toThrow(/no aguanta el peso|El nivel 02 del rack P-01 aguanta 2000 kg/);
    // Por bahía: 5,000 kg en total. 2,000 en el nivel 2 + 2,000 en el nivel 1 + 1,000 arriba = 5,000; uno más ya no.
    await adj('P-01-01-01', 'CEMENTO', 20);
    await adj('P-01-01-02', 'CEMENTO', 20);
    await adj('P-01-03-01', 'CEMENTO', 20);
    await expect(adj('P-01-03-02', 'CEMENTO', 1)).rejects.toThrow(/La bahía P-01 aguanta 5000 kg y quedaría con 5050 kg/);
  });

  it('pesados no arriba de cierta altura (por ajuste)', async () => {
    await setting('location.heavy_max_floor_height_cm', 160);
    await item('LLANTA', { description: 'Llanta 22.5"', weightKg: 60 });
    await loc('P-09-03-01', 'RACK', { aisle: 'P', bay: '09', level: '03', floorHeightCm: 300 });
    await expect(adj('P-09-03-01', 'LLANTA', 1)).rejects.toThrow(/LLANTA es pesado \(60 kg por pieza\) y P-09-03-01 está a 300 cm del piso/);
    await adj('P-09-03-01', 'GALLETA', 1); // lo ligero sí
    await setting('location.heavy_max_floor_height_cm', 0);
  });

  it('ocupación por posición y por volumen; distribución física', async () => {
    const occ = await query(env, env.admin, 'view.warehouse_occupancy', { warehouseCode: W, by: 'rack' });
    const p01 = occ.rows.find((r: { grp: string }) => r.grp === 'P-01');
    expect(p01).toMatchObject({ positions: 6, occupied: 5 });
    expect(p01.positions_pct).toBeCloseTo(83.3, 1);
    expect(p01.capacity_m3).toBeGreaterThan(0);
    const byZone = await query(env, env.admin, 'view.warehouse_occupancy', { warehouseCode: W, by: 'zone' });
    // La repisa R-01 dividida cuenta por sus dos compartimentos (ocupados), no por la repisa.
    const mix = byZone.rows.find((r: { grp: string }) => r.grp === 'MIX');
    const mixCodes = await env.sql`SELECT count(*)::int AS n FROM wms.location l JOIN wms.zone z ON z.id = l.zone_id WHERE z.code = 'MIX' AND l.archived_at IS NULL AND l.code <> 'R-01'`;
    expect(mix.positions).toBe(mixCodes[0]!.n);
    // Ocupación por volumen: los compartimentos R-01-S/H no tienen volumen sin ancho de la repisa completa.
    const lay = await query(env, env.admin, 'view.warehouse_layout', { warehouseCode: W });
    expect(lay.building).toMatchObject({ gross_area_m2: 2400, usable_volume_m3: 16200 });
    const r01 = lay.racks.find((r: { code: string }) => r.code === '01');
    expect(r01.locations).toBe(6);
    expect(r01.level_heights_cm.map(Number)).toEqual([0, 150, 300]);
    expect(lay.aisles.find((a: { code: string }) => a.code === 'P')).toMatchObject({ equipment: 'reach_truck', width_m: 3 });
  });

  it('no se archiva un rack con inventario', async () => {
    await expect(run(env, env.admin, 'rack.archive', { warehouseCode: W, aisleCode: 'P', code: '01', reason: 'desmontaje' })).rejects.toThrow(/tiene inventario/);
    expect(await run(env, env.admin, 'rack.archive', { warehouseCode: W, aisleCode: 'P', code: '02', reason: 'desmontaje de bahía' })).toMatchObject({ locations: 2 });
  });
});

// ---------------------------------------------------------------------
describe('reglas de acomodo', () => {
  it('zona preferida del grupo y la matriz se respetan al sugerir', async () => {
    await run(env, env.admin, 'zone.create', { warehouseCode: W, code: 'ACO', name: 'Acomodo', kind: 'storage' });
    // Una galleta nueva (SECO por su familia) prefiere la zona SECOS; ahí sugiere la primera vacía compatible.
    await item('GALLETA-2', { description: 'Galleta de chocolate' });
    await run(env, env.admin, 'item.family_assign', { familyCode: 'ABARROTES', skus: ['GALLETA-2'] });
    const s = await suggest('GALLETA-2', 1);
    expect(s).toMatchObject({ locationCode: 'S-01-02', strategy: 'empty_location' });
    expect(s.reason).toMatch(/zona preferida de su grupo \(SECOS\)/);
    // Un desengrasante (QUIMICO por su familia) nunca se sugiere junto a alimentos.
    await item('DESENGRASANTE', { description: 'Desengrasante 1 L' });
    await run(env, env.admin, 'item.family_assign', { familyCode: 'CLORADOS', skus: ['DESENGRASANTE'] });
    const c = await suggest('DESENGRASANTE', 1);
    expect(c).toBeTruthy();
    expect(['S-01-02', 'S-02-02', 'S-03-01']).not.toContain(c.locationCode);
  });

  it('pesados abajo, voluminosos a piso y clase A en la zona de oro', async () => {
    for (const [code, h, kind] of [['E-01-01', 0, 'shelf'], ['E-01-02', 100, 'shelf'], ['E-01-03', 200, 'shelf'], ['E-PISO', 0, 'floor']] as const) {
      await loc(code, 'ACO', { aisle: 'E', bay: code === 'E-PISO' ? '09' : '01', level: code.slice(-2), floorHeightCm: h, kind, putawaySequence: 300 - h });
    }
    await setting('inbound.putaway_zone_codes', ['ACO']);
    await setting('inbound.putaway_strategy', ['any_location']);
    await item('MANCUERNA', { description: 'Mancuerna 25 kg', weightKg: 25 });
    await item('SILLON', { description: 'Sillón 3 plazas', weightKg: 20, lengthCm: 200, widthCm: 90, heightCm: 80 });
    await item('LABIAL', { description: 'Labial de alta rotación', weightKg: 0.02, attributes: { abc_class: 'A' } });
    await item('CLIP', { description: 'Clip', weightKg: 0.001, attributes: { abc_class: 'C' } });
    expect((await suggest('MANCUERNA', 1)).locationCode).toMatch(/^E-01-01$|^E-PISO$/);
    expect((await suggest('SILLON', 1))).toMatchObject({ locationCode: 'E-PISO' });
    expect((await suggest('SILLON', 1)).reason).toMatch(/voluminoso a piso/);
    const lab = await suggest('LABIAL', 1);
    expect(lab).toMatchObject({ locationCode: 'E-01-02' });
    expect(lab.reason).toMatch(/clase A en zona de oro/);
    // Sin ergonomía: el orden de acomodo (putaway_sequence) manda: la más alta primero en esta prueba.
    expect((await suggest('CLIP', 1)).locationCode).toBe('E-01-03');
    await setting('inbound.putaway_ergonomics', false, 'item', 'LABIAL');
    expect((await suggest('LABIAL', 1)).locationCode).toBe('E-01-03');
  });

  it('primero parcialmente llenas o primero vacías, según ajuste', async () => {
    await adj('E-01-01', 'CLIP', 10);
    await setting('inbound.putaway_fill_preference', 'partial_first', 'item', 'CLIP');
    const partial = await suggest('CLIP', 1);
    expect(partial).toMatchObject({ locationCode: 'E-01-01' });
    expect(partial.reason).toMatch(/parcialmente llena/);
    await setting('inbound.putaway_fill_preference', 'empty_first', 'item', 'CLIP');
    expect((await suggest('CLIP', 1)).locationCode).not.toBe('E-01-01');
  });

  it('consolidar con el mismo lote (no con otro lote del mismo artículo)', async () => {
    await setting('inbound.putaway_strategy', ['consolidate_lot', 'empty_location']);
    await adj('E-01-02', 'ARROZ-1KG', 5, { lotCode: 'A-OLD', expiryDate: '2030-01-01' });
    await adj('E-01-03', 'ARROZ-1KG', 5, { lotCode: 'A-NEW', expiryDate: '2031-01-01' });
    const s = await suggest('ARROZ-1KG', 2, { lotCode: 'A-NEW' });
    expect(s).toMatchObject({ locationCode: 'E-01-03', strategy: 'consolidate_lot' });
    await run(env, env.admin, 'setting.clear', { key: 'inbound.putaway_strategy', scopeKind: 'org' });
    await run(env, env.admin, 'setting.clear', { key: 'inbound.putaway_zone_codes', scopeKind: 'org' });
  });

  it('nunca mezclar caducidades en surtido (por ajuste)', async () => {
    await loc('PK-01', 'PIC', { role: 'pick' });
    await adj('PK-01', 'ARROZ-1KG', 3, { lotCode: 'A-OLD' });
    await adj('PK-01', 'ARROZ-1KG', 1, { lotCode: 'A-NEW' }); // permitido por defecto
    await adj('PK-01', 'ARROZ-1KG', -1, { lotCode: 'A-NEW' });
    await setting('location.pick_forbid_mixed_expiry', true, 'zone', 'PIC');
    await expect(adj('PK-01', 'ARROZ-1KG', 1, { lotCode: 'A-NEW' })).rejects.toThrow(/no admite mezclar caducidades: tiene 2030-01-01 y entra 2031-01-01/);
    await adj('PK-01', 'ARROZ-1KG', 1, { lotCode: 'A-OLD' }); // misma caducidad sí
  });
});

// ---------------------------------------------------------------------
describe('rotación', () => {
  let orderSeq = 0;
  const newOrder = (sku: string, qty: number, extra = {}) =>
    run(env, env.admin, 'order.create', { warehouseCode: W, orderNumber: `RO-${++orderSeq}`, lines: [{ sku, qty }], ...extra });
  const allocatedLots = async (orderId: string) =>
    (await env.sql<{ lot_code: string; qty: number }[]>`
      SELECT lot.lot_code, sum(a.qty)::float AS qty FROM wms.allocation a JOIN wms.order_line ol ON ol.id = a.order_line_id JOIN wms.lot lot ON lot.id = a.lot_id
      WHERE ol.order_id = ${orderId} AND a.status = 'open' GROUP BY lot.lot_code ORDER BY lot.lot_code`);

  beforeAll(async () => {
    await item('LECHE', { description: 'Leche UHT 1 L', lotControlled: true, expiryControlled: true });
    await loc('LE-01', 'SECOS', { role: 'pick' });
    await loc('LE-02', 'SECOS', { role: 'pick' });
    await loc('LE-03', 'SECOS', { role: 'pick' });
    // Tres lotes: el más viejo de fabricación no es el que caduca antes.
    await adj('LE-01', 'LECHE', 10, { lotCode: 'L-A', expiryDate: '2031-03-01' });
    await adj('LE-02', 'LECHE', 10, { lotCode: 'L-B', expiryDate: '2031-01-01' });
    await adj('LE-03', 'LECHE', 10, { lotCode: 'L-C', expiryDate: '2031-06-01' });
    // Fechas relativas a hoy para que la prueba no caduque:
    //   L-A: fabricado hace 120 días, caduca en 400 (le queda 77% de vida)
    //   L-B: fabricado hace 90 días, caduca en 300 (77%) -> el primero en caducar
    //   L-C: fabricado hace 10 días, caduca en 600 (98%)
    await env.owner`UPDATE wms.lot SET
        manufactured_on = current_date - CASE lot_code WHEN 'L-A' THEN 120 WHEN 'L-B' THEN 90 ELSE 10 END,
        expiry_date = current_date + CASE lot_code WHEN 'L-A' THEN 400 WHEN 'L-B' THEN 300 ELSE 600 END
      WHERE lot_code IN ('L-A','L-B','L-C')`;
  });

  it('FEFO, FMFO y por código de lote; el cliente puede tener su propia rotación', async () => {
    await setting('outbound.allocation_strategy', 'FEFO', 'item', 'LECHE');
    let o = await newOrder('LECHE', 5);
    await run(env, env.admin, 'order.allocate', { orderId: o.id });
    expect(await allocatedLots(o.id)).toEqual([{ lot_code: 'L-B', qty: 5 }]);
    await setting('outbound.allocation_strategy', 'FMFO', 'item', 'LECHE');
    o = await newOrder('LECHE', 5);
    await run(env, env.admin, 'order.allocate', { orderId: o.id });
    expect(await allocatedLots(o.id)).toEqual([{ lot_code: 'L-A', qty: 5 }]);
    await setting('outbound.allocation_strategy', 'LOT', 'item', 'LECHE');
    o = await newOrder('LECHE', 6);
    await run(env, env.admin, 'order.allocate', { orderId: o.id });
    expect(await allocatedLots(o.id)).toEqual([{ lot_code: 'L-A', qty: 5 }, { lot_code: 'L-B', qty: 1 }]);
    // El cliente exige FEFO aunque el artículo diga LOT.
    await run(env, env.admin, 'customer.rotation_set', { customerCode: 'CADENA', allocationStrategy: 'FEFO' });
    o = await newOrder('LECHE', 2, { customerCode: 'CADENA' });
    await run(env, env.admin, 'order.allocate', { orderId: o.id });
    expect(await allocatedLots(o.id)).toEqual([{ lot_code: 'L-B', qty: 2 }]);
  });

  it('vida útil mínima del cliente en porcentaje de la vida total', async () => {
    // Solo L-C conserva el 90% de su vida.
    await run(env, env.admin, 'customer.rotation_set', { customerCode: 'CADENA', minShelfLifePct: 90 });
    const o = await newOrder('LECHE', 2, { customerCode: 'CADENA' });
    await run(env, env.admin, 'order.allocate', { orderId: o.id });
    expect(await allocatedLots(o.id)).toEqual([{ lot_code: 'L-C', qty: 2 }]);
    // Quitar la regla del cliente (null) vuelve al ajuste.
    const r = await run(env, env.admin, 'customer.rotation_set', { customerCode: 'CADENA', minShelfLifePct: null, allocationStrategy: null });
    expect(r).toMatchObject({ allocation_strategy: null, min_shelf_life_pct: null });
  });

  it('surtir fuera de rotación: sin motivo se rechaza, operación sin permiso se rechaza, con motivo de supervisión queda en bitácora', async () => {
    await setting('outbound.allocation_strategy', 'FEFO', 'item', 'LECHE');
    const o = await newOrder('LECHE', 1, { customerCode: 'TIENDITA' });
    await run(env, env.admin, 'order.release', { warehouseCode: W, stagingLocationCode: 'STG-01', orderNumbers: [`RO-${orderSeq}`] });
    const [t] = await env.sql<{ id: string; loc: string; lot_code: string }[]>`
      SELECT t.id, l.code AS loc, lot.lot_code FROM wms.task t JOIN wms.location l ON l.id = t.from_location_id JOIN wms.lot lot ON lot.id = t.lot_id
      JOIN wms.allocation a ON a.pick_task_id = t.id JOIN wms.order_line ol ON ol.id = a.order_line_id
      WHERE ol.order_id = ${o.id} AND t.status IN ('open','assigned')`;
    expect(t!.lot_code).toBe('L-B');
    // El surtidor escanea L-C (que está en otra ubicación, pero lo tiene a la mano en LE-02? no: lo traen a la ubicación de la tarea).
    await adj('LE-02', 'LECHE', 2, { lotCode: 'L-C' });
    const op = await makeUser(env, 'surtidor-rot', ['operator']);
    const pick = (actor: Actor, extra = {}) => run(env, actor, 'pick.confirm', { taskId: t!.id, locationCode: 'LE-02', sku: 'LECHE', qty: 1, lotCode: 'L-C', ...extra });
    await expect(pick(op)).rejects.toThrow(/Con FEFO surte primero L-B. Si de verdad hay que surtir otro lote, un supervisor puede autorizarlo/);
    await expect(pick(op, { rotationOverrideReason: 'El lote L-B tiene empaque golpeado' })).rejects.toThrow(/pick.rotation_override/);
    const sup = await makeUser(env, 'supervisor-rot', ['supervisor']);
    // Ni con autorización se entrega un lote que no cumple la vida en % que pide el cliente.
    await run(env, env.admin, 'customer.rotation_set', { customerCode: 'TIENDITA', minShelfLifePct: 99 });
    await expect(pick(sup, { rotationOverrideReason: 'El lote L-B tiene empaque golpeado' })).rejects.toThrow(/no conserva el 99% de su vida/);
    await run(env, env.admin, 'customer.rotation_set', { customerCode: 'TIENDITA', minShelfLifePct: null });
    await pick(sup, { rotationOverrideReason: 'El lote L-B tiene empaque golpeado' });
    const log = await query(env, env.admin, 'view.rotation_overrides', { warehouseCode: W });
    expect(log[0]).toMatchObject({ sku: 'LECHE', lot_code: 'L-C', expected_lot: 'L-B', strategy: 'FEFO', reason: 'El lote L-B tiene empaque golpeado', actor: 'supervisor-rot' });
  });

  it('asignar un lote fuera de rotación antes de surtir (supervisión), sin saltar retenciones ni vida útil', async () => {
    const o = await newOrder('LECHE', 3);
    await run(env, env.admin, 'order.allocate', { orderId: o.id });
    expect((await allocatedLots(o.id))[0]!.lot_code).toBe('L-B');
    const r = await run(env, env.admin, 'allocation.force_lot', { orderId: o.id, lineNo: 1, lotCode: 'L-C', reason: 'Cliente acepta lote largo para promoción' });
    expect(r).toMatchObject({ lot: 'L-C', allocated: 3 });
    expect(await allocatedLots(o.id)).toEqual([{ lot_code: 'L-C', qty: 3 }]);
    // Retenido: no.
    await env.owner`UPDATE wms.lot SET on_hold = true WHERE lot_code = 'L-A'`;
    await expect(run(env, env.admin, 'allocation.force_lot', { orderId: o.id, lineNo: 1, lotCode: 'L-A', reason: 'prueba de retenido' })).rejects.toThrow(/retenido/);
    await env.owner`UPDATE wms.lot SET on_hold = false WHERE lot_code = 'L-A'`;
    // Vida útil mínima: no se salta.
    await setting('outbound.min_remaining_shelf_life_days', 3650, 'item', 'LECHE');
    await expect(run(env, env.admin, 'allocation.force_lot', { orderId: o.id, lineNo: 1, lotCode: 'L-A', reason: 'prueba de vida útil' })).rejects.toThrow(/vida útil mínima/);
    await run(env, env.admin, 'setting.clear', { key: 'outbound.min_remaining_shelf_life_days', scopeKind: 'item', scopeCode: 'LECHE' });
    // Sin permiso.
    const op = await makeUser(env, 'surtidor-rot2', ['operator']);
    await expect(run(env, op, 'allocation.force_lot', { orderId: o.id, lineNo: 1, lotCode: 'L-A', reason: 'sin permiso' })).rejects.toThrow(/permiso/);
    // No alcanza el lote (L-A ya está todo reservado para otros pedidos).
    const big = await newOrder('LECHE', 50);
    await expect(run(env, env.admin, 'allocation.force_lot', { orderId: big.id, lineNo: 1, lotCode: 'L-A', reason: 'no alcanza el lote' })).rejects.toThrow(/hay \d+ disponibles y la línea necesita 50/);
  });
});

// ---------------------------------------------------------------------
describe('puntos de enganche para reglas propias', () => {
  it('una regla de destino registrada aplica a todo movimiento', async () => {
    await item('VELADORA', { description: 'Veladora de parafina' });
    // Regla propia: las veladoras no van al pasillo S (calor de la lámpara).
    registerDestinationRule(async (_db, _org, p) =>
      p.item.sku === 'VELADORA' && p.loc.aisle === 'S' ? { rule: 'custom_candle', message: 'Las veladoras no van al pasillo S.' } : null);
    await expect(adj('S-04-01', 'VELADORA', 1)).rejects.toThrow(/Las veladoras no van al pasillo S/);
    await adj('T-01-01', 'VELADORA', 1);
  });

  it('un ordenador de acomodo registrado cambia la sugerencia (sin saltar reglas)', async () => {
    await item('INCIENSO', { description: 'Incienso' });
    registerPutawayRanker(async (_db, ctx, rows) => (ctx.item.sku === 'INCIENSO' ? rows.filter((r) => r.code === 'S-01-02') : rows));
    expect((await suggest('INCIENSO', 1)).locationCode).toBe('S-01-02');
  });

  it('un ordenador de asignación registrado cambia el lote que se toma', async () => {
    await item('YOGUR', { description: 'Yogur', lotControlled: true });
    await adj('LE-01', 'YOGUR', 5, { lotCode: 'Y-1', expiryDate: '2031-01-01' });
    await adj('LE-03', 'YOGUR', 5, { lotCode: 'Y-2', expiryDate: '2031-02-01' });
    registerAllocationOrder(async (_ctx, _info, rows) => [...rows].sort((a, b) => Number(b.lot_code === 'Y-2') - Number(a.lot_code === 'Y-2')));
    const o = await run(env, env.admin, 'order.create', { warehouseCode: W, orderNumber: 'HOOK-1', lines: [{ sku: 'YOGUR', qty: 1 }] });
    await run(env, env.admin, 'order.allocate', { orderId: o.id });
    const [a] = await env.sql`SELECT lot.lot_code FROM wms.allocation a JOIN wms.lot lot ON lot.id = a.lot_id JOIN wms.order_line ol ON ol.id = a.order_line_id WHERE ol.order_id = ${o.id}`;
    expect(a!.lot_code).toBe('Y-2');
  });

  it('el libro de movimientos cuadra con los saldos', async () => {
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });
});
