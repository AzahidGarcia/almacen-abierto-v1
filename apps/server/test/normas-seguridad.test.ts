// Pruebas de las normas de seguridad por ubicación (core/location-safety.ts,
// core/safety-exceptions.ts, modules/location-safety.ts, migración 280).
//
// La pregunta que responden: en un almacén con racks altos, ¿cómo evita el
// sistema que algo muy pesado o muy alto quede donde no debe?
//   - que la unidad (pieza, caja o tarima con su tarima) quepa, girándola;
//   - peso máximo de la ubicación en todos los caminos (mover, ajustar, acomodo);
//   - peso por altura del equipo (capacidad residual del montacargas);
//   - pesados abajo por nivel, con excepción autorizada por un supervisor y auditada;
//   - alto máximo de estiba;
//   - datos de placa del rack (por nivel y por marco) y aviso o bloqueo si faltan;
//   - el acomodo sugerido nunca propone lo que se rechazaría y cuenta lo que va en camino.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { systemActor } from '../src/core/authz.js';
import {
  bayLimitKg, fitsInSpace, handlingUnit, levelNumber, SAFETY_SETTING_KEYS, weightTier, type HandlingUnit, type PackRow, type RackInfo,
} from '../src/core/location-safety.js';
import { getSettingDefinition } from '../src/core/config.js';
import type { Actor } from '../src/core/types.js';
import { createTestEnv, ledgerMatchesBalances, makeUser, query, run, type TestEnv } from './helpers.js';

let env: TestEnv;
let sys: Actor;
let supervisor: Actor;
let operador: Actor;
const W = 'WS';

const adj = (loc: string, sku: string, delta: number) =>
  run(env, sys, 'inventory.adjust', { warehouseCode: W, locationCode: loc, sku, delta, category: 'found', reasonCode: 'INICIAL' });
const move = (to: string, sku: string, qty: number, who?: Actor, from = 'REC-01') =>
  run(env, who ?? env.admin, 'inventory.move', { warehouseCode: W, fromLocationCode: from, toLocationCode: to, sku, qty });
const loc = (code: string, zoneCode: string, extra = {}) => run(env, env.admin, 'location.create', { warehouseCode: W, zoneCode, code, ...extra });
const item = (sku: string, extra = {}) => run(env, env.admin, 'item.create', { sku, description: sku, ...extra });
const setting = (key: string, value: unknown, scopeKind = 'warehouse', scopeCode?: string) =>
  run(env, env.admin, 'setting.set', { key, scopeKind, scopeCode: scopeCode ?? (scopeKind === 'warehouse' ? W : undefined), warehouseCode: W, value });
const suggest = (sku: string, qty: number) => query(env, env.admin, 'view.putaway_suggestion', { warehouseCode: W, sku, qty });
/** El error que lanza un comando (para revisar mensaje y detalles). */
async function rechazo(p: Promise<unknown>): Promise<{ message: string; details: Record<string, unknown> }> {
  try {
    await p;
  } catch (err) {
    return err as { message: string; details: Record<string, unknown> };
  }
  throw new Error('Se esperaba un rechazo y el comando pasó.');
}

beforeAll(async () => {
  env = await createTestEnv();
  sys = systemActor(env.orgId);
  const a = env.admin;
  await run(env, a, 'warehouse.create', { code: W, name: 'Almacén de racks altos' });
  for (const [code, kind] of [['DOCK', 'dock'], ['RACK', 'storage'], ['PISO', 'bulk'], ['ESTANTE', 'storage']]) {
    await run(env, a, 'zone.create', { warehouseCode: W, code, name: code, kind });
  }
  await loc('REC-01', 'DOCK', { role: 'receiving' });
  await setting('inventory.adjust_approval_threshold_units', 1000000, 'org');
  // Rack selectivo de 4 niveles (bases a 0, 150, 300 y 450 cm), 2 tarimas por nivel,
  // 2,000 kg por par de largueros y 6,000 kg por bahía: cada posición aguanta 1,000 kg,
  // con alto libre de 135 cm (150 menos 15 de larguero y holgura) y 150 cm el de arriba.
  await run(env, a, 'rack.create', {
    warehouseCode: W, zoneCode: 'RACK', aisleCode: 'P', code: '01', heightCm: 600, widthCm: 270, depthCm: 110,
    levels: 4, positionsPerLevel: 2, levelLoadKg: 2000, bayLoadKg: 6000, levelHeightsCm: [0, 150, 300, 450],
  });
  await loc('PISO-01', 'PISO', { kind: 'floor' });
  await loc('PISO-02', 'PISO', { kind: 'floor' });
  await loc('E-01', 'ESTANTE', { kind: 'shelf', heightCm: 130, widthCm: 125, depthCm: 45 });
  await loc('E-02', 'ESTANTE', { kind: 'shelf', heightCm: 130, widthCm: 125, depthCm: 45 });
  supervisor = await makeUser(env, 'supervisora', ['supervisor']);
  operador = await makeUser(env, 'operador', ['operator']);
  // Artículos de ejemplo.
  await item('TALL', { weightKg: 10, uoms: [{ uom: 'TARIMA', factor: 40, level: 'pallet', lengthCm: 120, widthCm: 100, heightCm: 160 }] });
  await item('LARGO', { weightKg: 2, lengthCm: 130, widthCm: 50, heightCm: 50 });
  await item('PLANO', { weightKg: 3, lengthCm: 120, widthCm: 120, heightCm: 40 });
  await item('CEMENTO', { description: 'Cemento 50 kg', weightKg: 50, uoms: [{ uom: 'TARIMA', factor: 18, level: 'pallet' }] });
  await item('MANCUERNA', { weightKg: 25 });
  for (const [sku, n] of [['TALL', 80], ['LARGO', 5], ['PLANO', 5], ['CEMENTO', 100], ['MANCUERNA', 10]] as const) await adj('REC-01', sku, n);
});
afterAll(async () => env?.close());

// ---------------------------------------------------------------------
describe('funciones puras de las normas', () => {
  it('el camino rápido de mover conoce cada ajuste de seguridad y sus valores de fábrica no revisan nada', () => {
    const sql = readFileSync(new URL('../src/db/migrations/280_normas_seguridad_ubicacion.sql', import.meta.url), 'utf8');
    for (const key of SAFETY_SETTING_KEYS) {
      expect(sql, `falta ${key} en wms.mover_rapido_hechos`).toContain(`'${key}'`);
      // El camino rápido solo ve si alguien lo configuró: de fábrica no debe revisar nada (salvo solo avisar).
      const def = getSettingDefinition(key).default;
      expect([0, 'warn'].includes(def as never) || (Array.isArray(def) && def.length === 0), `${key} = ${JSON.stringify(def)}`).toBe(true);
    }
  });

  it('entiende el nivel de la ubicación, el tramo de peso por altura y el límite de bahía o marco', () => {
    expect([levelNumber('01'), levelNumber('3'), levelNumber('A'), levelNumber('c'), levelNumber('N04'), levelNumber('X-'), levelNumber(null)])
      .toEqual([1, 3, 1, 3, 4, null, null]);
    const tiers = [{ upToCm: 600, maxKg: 800 }, { upToCm: 200, maxKg: 1000 }];
    expect(weightTier(tiers, 0)).toEqual({ upToCm: 200, maxKg: 1000 });
    expect(weightTier(tiers, 450)).toEqual({ upToCm: 600, maxKg: 800 });
    expect(weightTier(tiers, 900)).toEqual({ upToCm: 600, maxKg: 800 }); // arriba del último tramo vale el último
    expect(weightTier([], 100)).toBeNull();
    const rack = (b: number | null, f: number | null) => ({ bay_load_kg: b, frame_load_kg: f }) as RackInfo;
    expect(bayLimitKg(rack(6000, 2500))).toEqual({ kg: 2500, by: 'frame' });
    expect(bayLimitKg(rack(2000, 2500))).toEqual({ kg: 2000, by: 'bay' });
    expect(bayLimitKg(rack(null, null))).toBeNull();
  });

  it('elige la unidad física completa más grande y calcula camas sobre tarima', () => {
    const packs: PackRow[] = [
      { item_id: 'x', uom: 'CAJA', factor: 12, level: 'case', weight_kg: 6, length_cm: 40, width_cm: 30, height_cm: 25, this_side_up: true },
      { item_id: 'x', uom: 'TARIMA', factor: 480, level: 'pallet', weight_kg: null, length_cm: null, width_cm: null, height_cm: null, ti: 8, hi: 5 },
    ];
    const pieza = { length_cm: 10, width_cm: 10, height_cm: 20 };
    const opts = { palletPosition: false, palletBaseCm: 15, pieceUpright: false };
    // 5 piezas: la pieza. 24: cajas. 480: tarima con alto calculado (5 camas x 25 + 15).
    expect(handlingUnit(pieza, packs, 5, opts)).toMatchObject({ label: 'pieza', heightCm: 20, upright: false });
    expect(handlingUnit(pieza, packs, 24, opts)).toMatchObject({ label: 'caja (CAJA)', heightCm: 25, upright: true });
    expect(handlingUnit(pieza, packs, 480, opts)).toMatchObject({ isPallet: true, heightCm: 140, lengthCm: null, upright: true });
    // En posición de tarima, 30 cajas (360 piezas) ocupan 4 camas (8 por cama): 4 x 25 + 15.
    expect(handlingUnit(pieza, packs, 360, { ...opts, palletPosition: true })).toMatchObject({ isPallet: true, heightCm: 115 });
    // Sin medidas de nada: no se sabe.
    expect(handlingUnit({ length_cm: null, width_cm: null, height_cm: null }, [], 1, opts)).toBeNull();
  });

  it('revisa que quepa girando sobre su base o acostando si se permite', () => {
    const u = (l: number, w: number, h: number, upright = false): HandlingUnit => ({ label: 'pieza', isPallet: false, lengthCm: l, widthCm: w, heightCm: h, upright, factor: 1 });
    const hueco = { l: 45, w: 125, h: 130 };
    expect(fitsInSpace(u(120, 120, 40), hueco)).toBe(true);        // acostada: 40 de fondo, 120 de frente, 120 de alto
    expect(fitsInSpace(u(120, 120, 40, true), hueco)).toBe(false); // este lado arriba: no cabe
    expect(fitsInSpace(u(40, 120, 100, true), hueco)).toBe(true);  // girada sobre su base
    expect(fitsInSpace(u(50, 50, 140), { l: 110, w: 145, h: 135 })).toBe(true); // acostada a lo ancho
    expect(fitsInSpace(u(140, 140, 140), { l: 110, w: 135, h: 135 })).toBe(false);
    // Tarima con solo su alto: se revisa el alto.
    const tarima: HandlingUnit = { label: 'tarima', isPallet: true, lengthCm: null, widthCm: null, heightCm: 140, upright: true, factor: 1 };
    expect(fitsInSpace(tarima, { l: 110, w: 135, h: 135 })).toBe(false);
    expect(fitsInSpace(tarima, { l: 110, w: 135, h: 150 })).toBe(true);
    expect(fitsInSpace({ ...tarima, isPallet: false, upright: false }, { l: 1, w: 1, h: 1 })).toBeNull();
  });
});

// ---------------------------------------------------------------------
describe('que la unidad quepa (límite físico)', () => {
  it('una tarima más alta que el hueco no entra; el mensaje sugiere dónde sí y dice que no hay excepción', async () => {
    const e = await rechazo(move('P-01-02-01', 'TALL', 40));
    expect(e.message).toMatch(/La tarima \(TARIMA\) de TALL \(120 × 100 × 160 cm\) no cabe en P-01-02-01 \(alto libre 135 cm, ancho 135 cm, fondo 110 cm\)/);
    expect(e.message).toMatch(/Sugerencia: PISO-0[12] sí lo acepta/);
    expect(e.message).toMatch(/límite físico: no tiene excepción/);
    expect(e.details).toMatchObject({ rule: 'fit_dimensions', overridable: false, physicalLimit: true });
    // Tampoco con excepción: no se puede autorizar un límite físico.
    await expect(run(env, supervisor, 'safety_exception.grant', {
      warehouseCode: W, locationCode: 'P-01-02-01', rule: 'fit_dimensions', reason: 'Lo necesito arriba ya mismo',
    })).rejects.toThrow(/límite físico: nunca se excede/);
    // Donde lo sugiere, sí entra.
    await move(String(e.details.alternative), 'TALL', 40);
  });

  it('una pieza larga entra girada sobre su base; una plana solo acostada si el artículo lo permite', async () => {
    // LARGO 130 x 50 x 50 en posición de tarima (fondo 110): girada queda 50 de fondo y 130 de frente.
    await move('P-01-02-02', 'LARGO', 1);
    // PLANO 120 x 120 x 40 en un estante de 45 de fondo: solo cabe acostada.
    await move('E-01', 'PLANO', 1);
    await setting('item.this_side_up', true, 'item', 'PLANO');
    await expect(move('E-02', 'PLANO', 1)).rejects.toThrow(/no cabe en E-02 .* ni girándola sobre su base/);
    await setting('item.this_side_up', false, 'item', 'PLANO');
  });
});

// ---------------------------------------------------------------------
describe('peso máximo de la ubicación y peso por altura del equipo', () => {
  it('el peso máximo se respeta al mover y al ajustar, y el acomodo no lo propone', async () => {
    // 21 x 50 kg = 1,050 kg y cada posición aguanta 1,000 kg.
    await expect(move('P-01-03-01', 'CEMENTO', 21)).rejects.toThrow(/no aguanta el peso.*límite físico/);
    await expect(adj('P-01-03-01', 'CEMENTO', 21)).rejects.toThrow(/no aguanta el peso/);
    const s = await suggest('CEMENTO', 21);
    if (s) {
      expect(s.locationCode).not.toMatch(/^P-01-/);
      await move(s.locationCode, 'CEMENTO', 21);
      await move('REC-01', 'CEMENTO', 21, env.admin, s.locationCode); // de regreso, para las pruebas que siguen
    }
  });

  it('lo que se sube de una vez no pasa lo que aguanta el equipo a esa altura', async () => {
    await setting('location.max_unit_kg_by_height', [{ upToCm: 200, maxKg: 1000 }, { upToCm: 600, maxKg: 800 }]);
    // Una tarima de cemento (18 x 50 = 900 kg) a 450 cm: el equipo sube 800 kg a esa altura.
    const e = await rechazo(move('P-01-04-01', 'CEMENTO', 18));
    expect(e.message).toMatch(/Subir 900 kg de CEMENTO a P-01-04-01 \(base a 450 cm\) pasa lo que aguanta el equipo a esa altura: 800 kg hasta 600 cm/);
    expect(e.details).toMatchObject({ rule: 'unit_weight_height', overridable: false });
    // A 150 cm sí (1,000 kg).
    const ok = await move('P-01-02-01', 'CEMENTO', 18);
    expect(ok.movementId).toBeTruthy();
    await setting('location.max_unit_kg_by_height', []);
  });
});

// ---------------------------------------------------------------------
describe('pesados abajo por nivel, con excepción del supervisor', () => {
  it('rechaza el pesado arriba del nivel, con sugerencia y la opción de pedir excepción', async () => {
    await setting('location.heavy_max_level', 2);
    const e = await rechazo(move('P-01-03-02', 'MANCUERNA', 1, operador));
    expect(e.message).toMatch(/MANCUERNA es pesado \(25 kg por pieza\) y P-01-03-02 es nivel 3; los pesados van del nivel 2 hacia abajo/);
    expect(e.message).toMatch(/Sugerencia: \S+ sí lo acepta/);
    expect(e.message).toMatch(/un supervisor puede autorizar una excepción con motivo/);
    expect(e.details).toMatchObject({ rule: 'heavy_level', overridable: true, physicalLimit: false });
    // La sugerencia sí lo acepta (nunca un nivel arriba del 2).
    const alt = String(e.details.alternative);
    const [lv] = await env.sql<{ level: string | null }[]>`SELECT level FROM wms.location WHERE code = ${alt}`;
    if (lv!.level) expect(levelNumber(lv!.level)!).toBeLessThanOrEqual(2);
  });

  it('solo supervisión autoriza, con motivo; el uso queda auditado y se acaba', async () => {
    const pedir = (who: Actor, extra = {}) => run(env, who, 'safety_exception.grant', {
      warehouseCode: W, locationCode: 'P-01-03-02', rule: 'heavy_level', sku: 'MANCUERNA',
      reason: 'Se sube con montacargas y canastilla certificada', ...extra,
    });
    await expect(pedir(operador)).rejects.toThrow(/permiso/);
    await expect(pedir(supervisor, { reason: 'ok' })).rejects.toThrow(/motivo/);
    await expect(pedir(supervisor, { rule: 'rack_level_load' })).rejects.toThrow(/límite físico/);
    await expect(pedir(supervisor, { rule: 'cualquier_cosa' })).rejects.toThrow(/no admite excepción/);
    const ex = await pedir(supervisor);
    expect(ex).toMatchObject({ location: 'P-01-03-02', rule: 'heavy_level', sku: 'MANCUERNA', maxUses: 1 });

    // Con la excepción el operador sí puede, y la respuesta lo dice.
    const res = await move('P-01-03-02', 'MANCUERNA', 1, operador);
    expect(res.ruleWarnings.join(' ')).toMatch(/Se usó la excepción autorizada para "pesados por nivel" en P-01-03-02/);
    const audit = await env.sql<{ action: string; after: Record<string, unknown> }[]>`
      SELECT action, after FROM wms.audit_log WHERE entity = 'location_safety_exception' AND entity_id = ${ex.id} ORDER BY id`;
    expect(audit.map((x) => x.action)).toEqual(['safety_exception.grant', 'safety_exception.used']);
    expect(audit[1]!.after).toMatchObject({ rule: 'heavy_level', location: 'P-01-03-02', sku: 'MANCUERNA', used_count: 1 });
    const list = await query(env, supervisor, 'view.safety_exceptions', { warehouseCode: W });
    expect(list.find((x: { id: string }) => x.id === ex.id)).toMatchObject({ used_count: 1, max_uses: 1, live: false, granted_by: 'supervisora' });

    // Se usó una vez: la siguiente se rechaza otra vez.
    await expect(move('P-01-03-02', 'MANCUERNA', 1, operador)).rejects.toThrow(/es nivel 3/);
    // Una excepción retirada no sirve.
    const otra = await pedir(supervisor, { maxUses: 5 });
    await run(env, supervisor, 'safety_exception.revoke', { id: otra.id, reason: 'Ya no hay canastilla' });
    await expect(move('P-01-03-02', 'MANCUERNA', 1, operador)).rejects.toThrow(/es nivel 3/);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });

  it('la consulta "¿por qué no entra aquí?" explica sin mover nada', async () => {
    const r = await query(env, env.admin, 'view.location_safety', { warehouseCode: W, locationCode: 'P-01-03-01', sku: 'MANCUERNA', qty: 1 });
    expect(r).toMatchObject({ ok: false, rule: 'heavy_level', overridable: true, physicalLimit: false, level: 3, baseHeightCm: 300, rack: 'P-01' });
    const ok = await query(env, env.admin, 'view.location_safety', { warehouseCode: W, locationCode: 'P-01-01-01', sku: 'MANCUERNA', qty: 1 });
    expect(ok).toMatchObject({ ok: true, level: 1 });
  });
});

// ---------------------------------------------------------------------
describe('alto máximo de estiba', () => {
  it('una tarima más alta que la norma no entra ni en piso, salvo con excepción', async () => {
    await setting('location.max_load_height_cm', 150, 'item', 'TALL');
    const e = await rechazo(move('PISO-02', 'TALL', 40));
    expect(e.message).toMatch(/mediría 160 cm con la tarima y el alto máximo de estiba es 150 cm/);
    expect(e.details).toMatchObject({ rule: 'load_height', overridable: true });
    await run(env, supervisor, 'safety_exception.grant', {
      warehouseCode: W, locationCode: 'PISO-02', rule: 'load_height', reason: 'Tarima emplayada doble, revisada por seguridad',
    });
    await move('PISO-02', 'TALL', 40);
    await setting('location.max_load_height_cm', 0, 'item', 'TALL');
  });
});

// ---------------------------------------------------------------------
describe('placa del fabricante del rack', () => {
  it('sin datos de placa avisa; en modo bloquear no deja pasar; con la placa ya revisa', async () => {
    const res = await run(env, env.admin, 'rack.create', {
      warehouseCode: W, zoneCode: 'RACK', aisleCode: 'Q', code: '01', heightCm: 450, widthCm: 135, depthCm: 110, levels: 3, levelHeightsCm: [0, 150, 300],
    });
    expect(res.warnings.join(' ')).toMatch(/no tiene la carga de la placa del fabricante/);
    const ok = await move('Q-01-02-01', 'MANCUERNA', 1);
    expect(ok.ruleWarnings.join(' ')).toMatch(/El rack Q-01 no tiene la carga de la placa del fabricante/);
    await setting('location.safety_missing_data', 'block', 'location', 'Q-01-02-01');
    const e = await rechazo(move('Q-01-02-01', 'MANCUERNA', 1));
    expect(e.message).toMatch(/Faltan datos para revisar la seguridad: .*El rack Q-01 no tiene la carga/);
    expect(e.details).toMatchObject({ rule: 'safety_data_missing', overridable: true });

    const placa = await run(env, env.admin, 'rack.set_load_data', {
      warehouseCode: W, aisleCode: 'Q', code: '01', levelLoadsKg: [1000, 500, 300], frameLoadKg: 1200, bayLoadKg: 2000,
      manufacturer: 'Fabricante de ejemplo', plateReference: 'PL-123',
    });
    expect(placa).toMatchObject({ locationsWithMaxWeight: 3, frame_load_kg: 1200 });
    const [pos] = await env.sql<{ max_weight_kg: number }[]>`SELECT max_weight_kg::float FROM wms.location WHERE code = 'Q-01-02-01'`;
    expect(pos!.max_weight_kg).toBe(500);
    // Con placa y con un artículo que tiene peso y medidas ya no falta nada (MANCUERNA no tiene medidas).
    const ya = await move('Q-01-02-01', 'LARGO', 1);
    expect(ya.ruleWarnings).toBeUndefined();
    const audit = await env.sql`SELECT before, after FROM wms.audit_log WHERE action = 'rack.set_load_data'`;
    expect(audit[0]!.after).toMatchObject({ plate_reference: 'PL-123', level_loads_kg: [1000, 500, 300] });
    await setting('location.safety_missing_data', 'warn', 'location', 'Q-01-02-01');
  });

  it('carga por nivel de la placa y por marco: nunca se exceden', async () => {
    // El nivel 3 de P-01 aguanta solo 700 kg según la placa (las posiciones siguen en 1,000).
    await run(env, env.admin, 'rack.set_load_data', { warehouseCode: W, aisleCode: 'P', code: '01', levelLoadsKg: [2000, 2000, 700], frameLoadKg: 2500 });
    const e = await rechazo(move('P-01-03-01', 'CEMENTO', 15)); // 750 kg
    expect(e.message).toMatch(/El nivel 03 del rack P-01 aguanta 700 kg/);
    expect(e.details).toMatchObject({ rule: 'rack_level_load', overridable: false });
    await expect(run(env, supervisor, 'safety_exception.grant', {
      warehouseCode: W, locationCode: 'P-01-03-01', rule: 'rack_level_load', reason: 'Necesitamos el espacio hoy',
    })).rejects.toThrow(/límite físico/);
    // Marco: la bahía no pasa de 2,500 kg (hoy tiene ~930 kg).
    await move('P-01-01-01', 'CEMENTO', 20); // 1,000 kg en el piso del rack
    await expect(move('P-01-01-02', 'CEMENTO', 12)).rejects.toThrow(/Los marcos de la bahía P-01 aguantan 2500 kg \(placa\)/);
  });
});

// ---------------------------------------------------------------------
describe('acomodo sugerido', () => {
  it('cuenta lo que ya va en camino y nunca propone lo que se rechazaría', async () => {
    await run(env, env.admin, 'zone.create', { warehouseCode: W, code: 'ACO', name: 'Acomodo', kind: 'storage' });
    await loc('A-1', 'ACO', { kind: 'shelf', maxWeightKg: 600, putawaySequence: 1 });
    await loc('A-2', 'ACO', { kind: 'shelf', maxWeightKg: 600, putawaySequence: 2 });
    await item('BLOQUE', { weightKg: 20, lengthCm: 30, widthCm: 30, heightCm: 30 });
    await setting('inbound.putaway_zone_codes', ['ACO'], 'item', 'BLOQUE');
    const first = await suggest('BLOQUE', 25); // 500 kg
    expect(first.locationCode).toBe('A-1');
    // Un acomodo ya sugerido (tarea abierta) hacia A-1 con 500 kg: A-1 ya no tiene peso para otros 500.
    const [ids] = await env.owner<{ w: string; i: string; o: string; l: string }[]>`
      SELECT w.id AS w, i.id AS i, i.owner_id AS o, l.id AS l FROM wms.warehouse w, wms.item i, wms.location l
      WHERE w.code = ${W} AND i.sku = 'BLOQUE' AND l.code = 'A-1' AND l.warehouse_id = w.id`;
    await env.owner`INSERT INTO wms.task (org_id, warehouse_id, kind, status, item_id, owner_id, to_location_id, qty)
                    VALUES (${env.orgId}, ${ids!.w}, 'putaway', 'open', ${ids!.i}, ${ids!.o}, ${ids!.l}, 25)`;
    const second = await suggest('BLOQUE', 25);
    expect(second.locationCode).toBe('A-2');
    // 800 kg no caben en ningún lado: no sugiere nada antes que algo que se rechazaría.
    expect(await suggest('BLOQUE', 40)).toBeNull();
    // Pesado con la norma de nivel activa: lo sugerido siempre se puede acomodar.
    const m = await suggest('MANCUERNA', 1);
    expect(m).toBeTruthy();
    await move(m.locationCode, 'MANCUERNA', 1);
  });
});
