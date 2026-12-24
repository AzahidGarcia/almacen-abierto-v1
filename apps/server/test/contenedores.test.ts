// Pruebas del bloque de contenedores: LPN anidado (tarima > caja > detalle),
// mover el árbol con un escaneo, armar, cerrar, desarmar y vaciar, unidades
// de medida reales, armado de tarimas de salida con sus límites,
// cartonización con reglas y etiquetas SSCC. Usa el catálogo de productos y
// tarimas reales de src/demo/productos-reales.ts. Cada proceso tiene su
// camino de error, no solo el feliz. Al final el libro debe cuadrar.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { systemActor } from '../src/core/authz.js';
import { gs1CheckDigit, isValidSscc, normalizeLpnCode } from '../src/core/lpn.js';
import { palletPattern, planPallets, type PalletSpec } from '../src/core/pallet.js';
import type { Actor } from '../src/core/types.js';
import { cargarProductosReales, inToCm, lbToKg, PRODUCTOS_REALES, TARIMAS_REALES } from '../src/demo/productos-reales.js';
import { gs1128Values } from '../src/labels/code128.js';
import { validateZpl } from '../src/labels/zpl.js';
import { cartonize } from '../src/modules/packing.js';
import { basicWarehouse, createTestEnv, ledgerMatchesBalances, makeUser, query, run, type TestEnv } from './helpers.js';

let env: TestEnv;
let sys: Actor;
let op: Actor;
const WH = 'WH1';

const stock = (loc: string, sku: string, qty: number, extra = {}) =>
  run(env, sys, 'inventory.adjust', { warehouseCode: WH, locationCode: loc, sku, delta: qty, category: 'found', reasonCode: 'INICIAL', ...extra });
const setting = (key: string, value: unknown, scopeKind = 'org', scopeCode?: string) =>
  run(env, env.admin, 'setting.set', { key, scopeKind, scopeCode, value });
const lpn = (name: string, input: Record<string, unknown>, actor: Actor = op) => run(env, actor, name, { warehouseCode: WH, ...input });
const view = (lpnCode: string) => query(env, env.admin, 'view.lpn', { warehouseCode: WH, lpnCode });
async function lpnRow(code: string) {
  const [r] = await env.sql<{ status: string; location: string | null; parent: string | null; kind: string }[]>`
    SELECT l.status, loc.code AS location, p.code AS parent, l.kind FROM wms.lpn l LEFT JOIN wms.location loc ON loc.id = l.location_id
    LEFT JOIN wms.lpn p ON p.id = l.parent_lpn_id WHERE l.code = ${code}`;
  return r!;
}
async function unitsIn(code: string) {
  const [r] = await env.sql<{ n: number }[]>`SELECT coalesce(sum(b.qty),0)::float AS n FROM wms.inventory_balance b JOIN wms.lpn l ON l.id = b.lpn_id WHERE l.code = ${code}`;
  return r!.n;
}

beforeAll(async () => {
  env = await createTestEnv();
  sys = systemActor(env.orgId);
  await basicWarehouse(env, WH);
  await setting('inventory.adjust_approval_threshold_units', 1000000);
  await setting('inventory.high_approval_threshold_units', 1000000);
  op = await makeUser(env, 'armador', ['operator']);
  // El catálogo real: tarimas, cajas y 18 productos con su jerarquía de empaque.
  await cargarProductosReales((n, i) => run(env, env.admin, n, i), { maxLoadHeightCm: 160 });
  await run(env, env.admin, 'item.create', { sku: 'TORN', description: 'Tornillo (prueba)', weightKg: 0.01 });
  await run(env, env.admin, 'item.create', { sku: 'MED', description: 'Medicamento (prueba)', lotControlled: true, expiryControlled: true, weightKg: 0.1 });
});
afterAll(async () => env?.close());

describe('catálogo de productos reales y unidades de medida', () => {
  it('convierte las fichas a cm y kg sin inventar datos', async () => {
    const vc = PRODUCTOS_REALES.find((p) => p.sku === 'VC-PB-8')!;
    expect(inToCm(16.125)).toBe(40.96);
    expect(lbToKg(14.858)).toBe(6.739);
    const pk = await query(env, env.admin, 'view.item_packaging', { sku: 'VC-PB-8' });
    const caja = pk.uoms.find((u: { uom: string }) => u.uom === 'CAJA');
    expect(Number(caja.length_cm)).toBe(40.96);
    expect(Number(caja.weight_kg)).toBe(6.739);
    const tar = pk.uoms.find((u: { uom: string }) => u.uom === 'TARIMA');
    // TARIMA = 24 piezas × 9 cajas por cama × 15 camas.
    expect(Number(tar.factor)).toBe(24 * 9 * 15);
    expect([tar.ti, tar.hi]).toEqual([9, 15]);
    // Lo que la fuente no publica se queda vacío y se dice.
    const aq = await query(env, env.admin, 'view.item_packaging', { sku: 'AQF-20-24' });
    expect(aq.uoms.find((u: { uom: string }) => u.uom === 'CAJA').length_cm).toBeNull();
    expect(PRODUCTOS_REALES.find((p) => p.sku === 'AQF-20-24')!.faltantes.join(' ')).toMatch(/medidas/);
    expect(vc.fuente).toMatch(/^https:\/\//);
    expect(PRODUCTOS_REALES.length).toBeGreaterThanOrEqual(15);
    expect(new Set(PRODUCTOS_REALES.map((p) => p.nicho)).size).toBeGreaterThanOrEqual(6);
  });

  it('TI×HI debe cuadrar con el factor de la tarima', async () => {
    // 328 piezas es múltiplo de la caja (41 cajas), pero no es 10 × 4 cajas.
    await expect(run(env, env.admin, 'item.uom_set', { sku: 'AC-HOT-8', uom: 'TARIMA', factor: 328, level: 'pallet', ti: 10, hi: 4 }))
      .rejects.toThrow(/no cuadra con TI×HI: 10 cajas por cama × 4 camas × 8 piezas = 320, no 328/);
    await expect(run(env, env.admin, 'item.uom_set', { sku: 'AC-HOT-8', uom: 'CAJA', factor: 8, ti: 10, hi: 4 }))
      .rejects.toThrow(/nivel tarima/);
    await expect(run(env, env.admin, 'item.uom_set', { sku: 'AC-HOT-8', uom: 'TARIMA', factor: 320, ti: 10 })).rejects.toThrow(/las dos cosas/);
  });

  it('el ajuste por código de caja multiplica por el factor (antes contaba cajas como piezas)', async () => {
    // GTIN de la caja de 24 latas de Jones Soda.
    const out = await stock('A-02-01-01', '50620221208204', 2, { lotCode: 'J1', expiryDate: '2027-09-30' });
    expect(out.units).toBe(48);
    const [b] = await env.sql<{ qty: number }[]>`SELECT sum(b.qty)::float AS qty FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id
      JOIN wms.location l ON l.id = b.location_id WHERE i.sku = 'JONES-BL-24' AND l.code = 'A-02-01-01'`;
    expect(b!.qty).toBe(48);
    // Cambio de estado por caja: una caja = 24 latas a dañado.
    await run(env, env.admin, 'inventory.change_status', { warehouseCode: WH, locationCode: 'A-02-01-01', sku: '50620221208204', lotCode: 'J1', qty: 1, from: 'available', to: 'damaged', reason: 'Caja golpeada' });
    const [d] = await env.sql<{ qty: number }[]>`SELECT coalesce(sum(b.qty),0)::float AS qty FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id
      WHERE i.sku = 'JONES-BL-24' AND b.status = 'damaged'`;
    expect(d!.qty).toBe(24);
  });

  it('patrón de tarima: del maestro recortado por peso, y calculado por medidas', async () => {
    // Van Camp's: el maestro dice 9×15, pero 135 cajas de 6.739 kg + 18.5 kg de tarima pasan los 907 kg de la GMA.
    const vc = await query(env, op, 'view.pallet_pattern', { sku: 'VC-PB-8', palletTypeCode: 'GMA-48X40', warehouseCode: WH });
    expect(vc.ti).toBe(9);
    expect(vc.hi).toBe(Math.floor((907 - 18.5) / (6.739 * 9)));
    expect(vc.notes.join(' ')).toMatch(/peso máximo/);
    expect(vc.weightKg).toBeLessThanOrEqual(907);
    // Cargador Philips: sin TI/HI en el maestro, se calcula y no pasa 160 cm.
    const ph = await query(env, op, 'view.pallet_pattern', { sku: 'PH-DLP2620', palletTypeCode: 'GMA-48X40', warehouseCode: WH });
    expect(ph.source).toBe('calculado');
    expect(ph.heightCm).toBeLessThanOrEqual(160);
    expect(ph.piecesPerPallet).toBe(ph.ti * ph.hi * 30);
    // Sin medidas de caja no hay patrón (y lo dice).
    await expect(query(env, op, 'view.pallet_pattern', { sku: 'AQF-20-24', palletTypeCode: 'GMA-48X40' })).rejects.toThrow(/no tiene medidas/);
  });

  it('cálculo puro: "este lado arriba" no se acuesta y "no estibar" deja una cama', () => {
    const gma: PalletSpec = { code: 'GMA', lengthCm: 121.9, widthCm: 101.6, deckHeightCm: 14, tareKg: 18.5, maxLoadHeightCm: 160, maxWeightKg: 907 };
    const box = { sku: 'X', lengthCm: 52, widthCm: 33.6, heightCm: 22.5, weightKg: 4.54 };
    const free = palletPattern(box, gma);
    const up = palletPattern({ ...box, thisSideUp: true }, gma);
    expect(up.ti).toBe(6); // 2 × 3 parada
    expect(free.cases).toBeGreaterThanOrEqual(up.cases);
    expect(palletPattern({ ...box, stackLimit: 0 }, gma).hi).toBe(1);
    expect(palletPattern({ ...box, thisSideUp: true, stackLimit: 2 }, gma).hi).toBe(3);
  });
});

describe('LPN anidado: tarima > cajas > detalle', () => {
  it('arma cajas, las anida en una tarima y un escaneo mueve todo el árbol', async () => {
    await stock('A-01-01-01', 'PH-DLP2620', 60);
    await stock('A-01-01-01', 'PH-DLP2407', 16);
    const pal = await lpn('lpn.create', { locationCode: 'A-01-01-01', lpnCode: 'TAR-100', typeCode: 'GMA-48X40' });
    expect(pal.kind).toBe('pallet');
    // Dos cajas master (sub-LPN) armadas con inventario suelto: la cantidad va en cajas si se escanea el GTIN de la caja.
    const c1 = await lpn('lpn.build', { locationCode: 'A-01-01-01', sku: '14895229103709', qty: 1, lpnCode: 'CJ-201', kind: 'box' });
    expect(c1.units).toBe(30);
    await lpn('lpn.build', { locationCode: 'A-01-01-01', sku: 'PH-DLP2407', qty: 16, lpnCode: 'CJ-202', kind: 'box' });
    await lpn('lpn.nest', { lpnCode: 'CJ-201', parentLpnCode: 'TAR-100' });
    await lpn('lpn.nest', { lpnCode: 'CJ-202', parentLpnCode: 'TAR-100' });
    // Mercancía suelta sobre la misma tarima (además de las cajas).
    await lpn('lpn.build', { locationCode: 'A-01-01-01', sku: 'PH-DLP2620', qty: 30, lpnCode: 'TAR-100' });

    const before = await env.sql<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.inventory_movement`;
    const mv = await lpn('lpn.move', { lpnCode: 'TAR-100', toLocationCode: 'B-01-01-01' });
    expect(mv.lpns).toBe(3);
    // Un movimiento por saldo: CJ-201, CJ-202 y lo suelto de la tarima.
    expect(mv.movementIds.length).toBe(3);
    const after = await env.sql<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.inventory_movement`;
    expect(after[0]!.n - before[0]!.n).toBe(3);
    for (const c of ['TAR-100', 'CJ-201', 'CJ-202']) expect((await lpnRow(c)).location).toBe('B-01-01-01');
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);

    const v = await view('CJ-202');
    expect(v.path).toEqual(['TAR-100']);
    const t = await view('TAR-100');
    expect(t.nodes.map((n: { code: string }) => n.code)).toEqual(['TAR-100', 'CJ-201', 'CJ-202']);
    const loose = t.nodes[0].lines[0];
    expect(loose).toMatchObject({ sku: 'PH-DLP2620', qty: 30, cases: 1, loose: 0 });
    expect(t.measures.units).toBe(76);
    expect(t.events.map((e: { event: string }) => e.event)).toEqual(expect.arrayContaining(['create', 'nest', 'move', 'build']));
    expect(t.movements.length).toBeGreaterThanOrEqual(3);
  });

  it('excepciones al anidar: sí mismo, círculo, tarima dentro de caja, otra ubicación, ya anidado', async () => {
    await expect(lpn('lpn.nest', { lpnCode: 'TAR-100', parentLpnCode: 'TAR-100' })).rejects.toThrow(/dentro de sí mismo/);
    await expect(lpn('lpn.nest', { lpnCode: 'TAR-100', parentLpnCode: 'CJ-201' })).rejects.toThrow(/sería un círculo/);
    await lpn('lpn.create', { locationCode: 'B-01-01-01', lpnCode: 'TAR-101', kind: 'pallet' });
    await lpn('lpn.create', { locationCode: 'B-01-01-01', lpnCode: 'CJ-203', kind: 'box' });
    await expect(lpn('lpn.nest', { lpnCode: 'TAR-101', parentLpnCode: 'CJ-203' })).rejects.toThrow(/tarima \(TAR-101\) no va dentro de un\(a\) caja/);
    await lpn('lpn.create', { locationCode: 'A-02-02-02', lpnCode: 'CJ-204', kind: 'box' });
    await stock('A-02-02-02', 'TORN', 5);
    await lpn('lpn.build', { locationCode: 'A-02-02-02', sku: 'TORN', qty: 5, lpnCode: 'CJ-204' });
    await expect(lpn('lpn.nest', { lpnCode: 'CJ-204', parentLpnCode: 'TAR-101' })).rejects.toThrow(/lleva primero uno junto al otro/);
    await expect(lpn('lpn.nest', { lpnCode: 'CJ-201', parentLpnCode: 'TAR-100' })).rejects.toThrow(/ya está dentro/);
    await expect(lpn('lpn.move', { lpnCode: 'CJ-201', toLocationCode: 'A-01-01-02' })).rejects.toThrow(/mueve TAR-100 completa/);
  });

  it('un LPN no queda en dos ubicaciones (al momento y como respaldo de la base)', async () => {
    // Meter mercancía de otra ubicación a una tarima que ya tiene inventario en B-01-01-01.
    await stock('A-01-02-02', 'TORN', 10);
    await expect(run(env, env.admin, 'inventory.lpn_split', { warehouseCode: WH, fromLocationCode: 'A-01-02-02', toLpnCode: 'TAR-100', sku: 'TORN', qty: 2 }))
      .rejects.toThrow(/está en B-01-01-01: no puede quedar también en A-01-02-02/);
    // Respaldo: aunque alguien escribiera directo en la base, al terminar la transacción se rechaza.
    await expect(env.owner.begin(async (tx) => {
      await tx`INSERT INTO wms.inventory_balance (org_id, warehouse_id, location_id, item_id, owner_id, lpn_id, qty)
        SELECT l.org_id, l.warehouse_id, loc.id, i.id, i.owner_id, l.id, 1 FROM wms.lpn l, wms.location loc, wms.item i
        WHERE l.code = 'TAR-100' AND loc.code = 'A-01-02-02' AND i.sku = 'TORN'`;
    })).rejects.toThrow(/quedaría en dos ubicaciones/);
  });

  it('cerrado, embarcado y anulado: no recibe mercancía; reabrir lo permite', async () => {
    await lpn('lpn.close', { lpnCode: 'CJ-204' });
    await stock('A-02-02-02', 'TORN', 3);
    await expect(lpn('lpn.build', { locationCode: 'A-02-02-02', sku: 'TORN', qty: 1, lpnCode: 'CJ-204' })).rejects.toThrow(/está cerrado: reábrelo/);
    await expect(lpn('lpn.close', { lpnCode: 'CJ-204' })).rejects.toThrow(/ya está cerrado/);
    await lpn('lpn.reopen', { lpnCode: 'CJ-204', reason: 'Faltó meter tornillos' });
    await lpn('lpn.build', { locationCode: 'A-02-02-02', sku: 'TORN', qty: 1, lpnCode: 'CJ-204' });
    expect(await unitsIn('CJ-204')).toBe(6);
    // Una tarima cerrada no recibe cajas, ni se le sacan.
    await lpn('lpn.close', { lpnCode: 'TAR-100' });
    await expect(lpn('lpn.nest', { lpnCode: 'CJ-203', parentLpnCode: 'TAR-100' })).rejects.toThrow(/TAR-100 está cerrado/);
    await expect(lpn('lpn.unnest', { lpnCode: 'CJ-201' })).rejects.toThrow(/está cerrada: reábrela/);
    // Cerrada sí se mueve completa.
    await lpn('lpn.move', { lpnCode: 'TAR-100', toLocationCode: 'B-01-01-02' });
    expect((await lpnRow('CJ-202')).location).toBe('B-01-01-02');
    await lpn('lpn.reopen', { lpnCode: 'TAR-100', reason: 'Bajar una caja' });
    await lpn('lpn.unnest', { lpnCode: 'CJ-202', reason: 'Va a otro pedido' });
    expect((await lpnRow('CJ-202')).parent).toBeNull();
  });

  it('etiqueta repetida y etiqueta ya usada no se aceptan', async () => {
    await expect(lpn('lpn.create', { locationCode: 'B-01-01-02', lpnCode: 'TAR-100' })).rejects.toThrow(/ya existe en el almacén/);
    await lpn('lpn.empty', { lpnCode: 'CJ-203', retire: true, reason: 'Caja rota' });
    expect((await lpnRow('CJ-203')).status).toBe('void');
    await expect(lpn('lpn.create', { locationCode: 'B-01-01-02', lpnCode: 'CJ-203' })).rejects.toThrow(/ya se usó \(LPN anulado\)/);
    await expect(run(env, env.admin, 'inventory.lpn_relabel', { warehouseCode: WH, lpnCode: 'CJ-203', newLpnCode: 'CJ-299', reason: 'x de prueba' })).rejects.toThrow(/anulado/);
  });

  it('mezclas: dueños nunca, lotes y artículos según el ajuste', async () => {
    // Otro dueño (3PL) con su propio catálogo.
    await run(env, env.admin, 'owner.create', { code: 'CLI-B', name: 'Cliente B' });
    await run(env, env.admin, 'item.create', { sku: 'TORN-B', description: 'Tornillo del cliente B', ownerCode: 'CLI-B', weightKg: 0.01 });
    await stock('A-01-02-01', 'TORN', 10);
    await stock('A-01-02-01', 'TORN-B', 10, { ownerCode: 'CLI-B' });
    await lpn('lpn.build', { locationCode: 'A-01-02-01', sku: 'TORN', qty: 10, lpnCode: 'TAR-300' });
    await expect(lpn('lpn.build', { locationCode: 'A-01-02-01', sku: 'TORN-B', ownerCode: 'CLI-B', qty: 10, lpnCode: 'TAR-300' }))
      .rejects.toThrow(/dos dueños/);
    // Caja del cliente B no se anida en la tarima del dueño A.
    await lpn('lpn.build', { locationCode: 'A-01-02-01', sku: 'TORN-B', ownerCode: 'CLI-B', qty: 10, lpnCode: 'CJ-301', kind: 'box' });
    await expect(lpn('lpn.nest', { lpnCode: 'CJ-301', parentLpnCode: 'TAR-300' })).rejects.toThrow(/dos dueños/);
    // Lotes: farmacia no mezcla lotes en un LPN.
    await setting('lpn.allow_mixed_lots', false, 'item', 'MED');
    await stock('A-01-02-01', 'MED', 5, { lotCode: 'L1', expiryDate: '2031-01-31' });
    await stock('A-01-02-01', 'MED', 5, { lotCode: 'L2', expiryDate: '2031-06-30' });
    await lpn('lpn.build', { locationCode: 'A-01-02-01', sku: 'MED', lotCode: 'L1', qty: 5, lpnCode: 'TOT-1', kind: 'tote' });
    await expect(lpn('lpn.build', { locationCode: 'A-01-02-01', sku: 'MED', lotCode: 'L2', qty: 5, lpnCode: 'TOT-1' })).rejects.toThrow(/no se mezclan lotes/);
    // Artículos: tarima monoproducto.
    await setting('lpn.allow_mixed_items', false, 'warehouse', WH);
    await expect(lpn('lpn.build', { locationCode: 'A-01-02-01', sku: 'MED', lotCode: 'L2', qty: 5, lpnCode: 'TAR-300' })).rejects.toThrow(/un solo artículo/);
    await setting('lpn.allow_mixed_items', true, 'warehouse', WH);
  });

  it('no se mueve, desarma ni vacía un LPN con parte reservada a un pedido', async () => {
    // Un artículo que solo existe dentro de una tarima: la reserva cae en el LPN.
    await run(env, env.admin, 'item.create', { sku: 'RESV', description: 'Artículo para reservar', weightKg: 1 });
    await stock('B-02-02-02', 'RESV', 10);
    await lpn('lpn.build', { locationCode: 'B-02-02-02', sku: 'RESV', qty: 10, lpnCode: 'TAR-RES' });
    await run(env, env.admin, 'order.create', { warehouseCode: WH, orderNumber: 'RES-1', lines: [{ sku: 'RESV', qty: 4 }] });
    await run(env, env.admin, 'order.release', { warehouseCode: WH, stagingLocationCode: 'PACK-01', orderNumbers: ['RES-1'] });
    await expect(lpn('lpn.move', { lpnCode: 'TAR-RES', toLocationCode: 'B-02-01-02' })).rejects.toThrow(/4 unidades reservadas para pedidos \(RES-1\)/);
    await expect(lpn('lpn.dismantle', { lpnCode: 'TAR-RES', reason: 'Probar reserva' })).rejects.toThrow(/reservadas/);
    await expect(lpn('lpn.empty', { lpnCode: 'TAR-RES', reason: 'Probar reserva' })).rejects.toThrow(/reservadas/);
  });

  it('desarmar suelta las cajas y el inventario propio; vaciar deja el tote listo para reusarse', async () => {
    const d = await lpn('lpn.dismantle', { lpnCode: 'TAR-100', reason: 'Se reparte a dos pedidos' });
    expect(d.released).toEqual(['CJ-201']);
    expect((await lpnRow('TAR-100')).status).toBe('void');
    expect((await lpnRow('CJ-201')).parent).toBeNull();
    expect((await lpnRow('CJ-201')).location).toBe('B-01-01-02');
    // Las 30 piezas sueltas de la tarima quedan sin LPN en la misma ubicación.
    const [b] = await env.sql<{ qty: number }[]>`SELECT coalesce(sum(b.qty),0)::float AS qty FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id
      JOIN wms.item i ON i.id = b.item_id WHERE l.code = 'B-01-01-02' AND i.sku = 'PH-DLP2620' AND b.lpn_id IS NULL`;
    expect(b!.qty).toBe(30);
    await expect(lpn('lpn.move', { lpnCode: 'TAR-100', toLocationCode: 'A-01-01-01' })).rejects.toThrow(/anulado/);
    // Vaciar un tote a otra ubicación: queda activo y vacío.
    await lpn('lpn.empty', { lpnCode: 'TOT-1', toLocationCode: 'A-01-01-02', reason: 'Tote a la mesa de empaque' });
    expect((await lpnRow('TOT-1')).status).toBe('active');
    expect(await unitsIn('TOT-1')).toBe(0);
    await expect(lpn('lpn.empty', { lpnCode: 'TOT-1', reason: 'otra vez' })).rejects.toThrow(/ya está vacío/);
    // Unir: CJ-202 se une en CJ-201 y su etiqueta se anula.
    await lpn('lpn.nest', { lpnCode: 'CJ-202', parentLpnCode: 'CJ-201' }).catch((e) => expect(String(e)).toMatch(/no va dentro/));
    await run(env, env.admin, 'inventory.lpn_merge', { warehouseCode: WH, fromLpnCode: 'CJ-202', toLpnCode: 'CJ-201' });
    expect((await lpnRow('CJ-202')).status).toBe('void');
    expect(await unitsIn('CJ-201')).toBe(46);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });
});

describe('armado y cierre de tarimas de inventario', () => {
  it('arma una tarima monoproducto con su TI×HI y la rechaza si se pasa', async () => {
    // Van Camp's: el maestro dice 9 × 15 = 135 cajas; por el peso de la GMA (907 kg) caben 14 camas = 126.
    const full = 9 * Math.floor((907 - 18.5) / (6.739 * 9));
    await stock('B-02-01-01', 'VC-PB-8', 136 * 24, { lotCode: 'VC1', expiryDate: '2028-05-01' });
    const over = lpn('lpn.build', { locationCode: 'B-02-01-01', sku: 'VC-PB-8', lotCode: 'VC1', qty: 136 * 24, lpnCode: 'VC-T1', typeCode: 'GMA-48X40' });
    await expect(over).rejects.toThrow(/pesa .* kg \(calculado\) y el máximo es 907 kg/);
    await expect(over).rejects.toThrow(/trae 136 cajas de VC-PB-8 y su tarima completa es 9×15 = 135 cajas/);
    const ok = await lpn('lpn.build', { locationCode: 'B-02-01-01', sku: 'VC-PB-8', lotCode: 'VC1', qty: full * 24, lpnCode: 'VC-T1', typeCode: 'GMA-48X40' });
    expect(ok.warnings).toEqual([]);
    expect(ok.measures.weightKg).toBeLessThanOrEqual(907);
    // Altura calculada: tarima + 14 camas de 7.94 cm.
    expect(ok.measures.heightCm).toBeCloseTo(14 + Math.floor((907 - 18.5) / (6.739 * 9)) * inToCm(3.125), 0);
    const closed = await lpn('lpn.close', { lpnCode: 'VC-T1', weightKg: 900 });
    expect(closed.limits.maxWeightKg).toBe(907);
  });

  it('cierre de tarima: altura medida fuera de límite bloquea; con el ajuste en aviso, cierra y avisa', async () => {
    await stock('B-02-01-02', 'LC-NOOD-12', 12 * 10, { lotCode: 'N1', expiryDate: '2027-03-01' });
    await lpn('lpn.build', { locationCode: 'B-02-01-02', sku: 'LC-NOOD-12', lotCode: 'N1', qty: 120, lpnCode: 'LC-T1', typeCode: 'ISO-1200X1000' });
    await expect(lpn('lpn.close', { lpnCode: 'LC-T1', heightCm: 175 })).rejects.toThrow(/mide 175 cm \(medida\) y el máximo es 160 cm/);
    await setting('pallet.limit_check', 'warn', 'warehouse', WH);
    const out = await lpn('lpn.close', { lpnCode: 'LC-T1', heightCm: 175 });
    expect(out.warnings.join(' ')).toMatch(/máximo es 160/);
    await setting('pallet.limit_check', 'block', 'warehouse', WH);
    await expect(lpn('lpn.close', { lpnCode: 'TOT-1' })).rejects.toThrow(/vacío/);
  });

  it('una tarima con cajas que no se estiban no cierra como una sola tarima', async () => {
    await run(env, env.admin, 'item.uom_set', { sku: 'PH-DLP2407', uom: 'CAJA', factor: 8, stackLimit: 0 });
    await stock('B-02-02-01', 'PH-DLP2407', 8 * 30);
    await expect(lpn('lpn.build', { locationCode: 'B-02-02-01', sku: 'PH-DLP2407', qty: 8 * 30, lpnCode: 'PH-T1', typeCode: 'GMA-48X40' }))
      .rejects.toThrow(/no se puede estibar en una sola tarima/);
    await run(env, env.admin, 'item.uom_set', { sku: 'PH-DLP2407', uom: 'CAJA', factor: 8, stackLimit: 6 });
  });
});

describe('SSCC y etiquetas', () => {
  it('dígito verificador GS1 con el ejemplo público y lectura con (00)', () => {
    expect(gs1CheckDigit('35601234500000001')).toBe(2);
    expect(isValidSscc('356012345000000012')).toBe(true);
    expect(isValidSscc('356012345000000013')).toBe(false);
    expect(normalizeLpnCode('(00)356012345000000012')).toBe('356012345000000012');
    expect(normalizeLpnCode('00356012345000000012')).toBe('356012345000000012');
    // GS1-128: inicio C (105) y FNC1 (102) antes de los datos.
    expect(gs1128Values('00356012345000000012').slice(0, 3)).toEqual([105, 102, 0]);
  });

  it('con formato SSCC genera y valida etiquetas, y la etiqueta sale en GS1-128', async () => {
    await setting('lpn.label_format', 'sscc', 'warehouse', WH);
    await expect(lpn('lpn.create', { locationCode: 'A-02-01-02' })).rejects.toThrow(/prefijo de empresa GS1/);
    await setting('lpn.sscc_company_prefix', '7501234', 'warehouse', WH);
    const a = await lpn('lpn.create', { locationCode: 'A-02-01-02', typeCode: 'MX-1200X1000-RACK' });
    expect(a.lpnCode).toMatch(/^07501234\d{10}$/);
    expect(isValidSscc(a.lpnCode)).toBe(true);
    await expect(lpn('lpn.create', { locationCode: 'A-02-01-02', lpnCode: '356012345000000013' })).rejects.toThrow(/debería ser 2/);
    await expect(lpn('lpn.create', { locationCode: 'A-02-01-02', lpnCode: 'TARIMA-X' })).rejects.toThrow(/no es un SSCC válido/);
    // La pistola lee "(00)…": se encuentra el LPN igual.
    await stock('A-02-01-02', 'DH-LEMON-116', 6, { lotCode: 'DH1', expiryDate: '2028-01-01' });
    await lpn('lpn.build', { locationCode: 'A-02-01-02', sku: 'DH-LEMON-116', lotCode: 'DH1', qty: 6, lpnCode: `(00)${a.lpnCode}` });
    const lab = await query(env, op, 'view.lpn_label', { warehouseCode: WH, lpnCode: `00${a.lpnCode}` });
    expect(lab.zpl).toContain(`^BCN,220,Y,N,N,D^FD(00)${a.lpnCode}^FS`);
    expect(lab.zpl).toContain('Caduca: 2028-01-01');
    expect(validateZpl(lab.zpl).ok).toBe(true);
    expect(lab.svg).toContain('<svg');
    // Imprimir a una impresora que no existe.
    await expect(lpn('lpn.print', { lpnCode: a.lpnCode, printerCode: 'NO' })).rejects.toThrow(/impresora/);
    await setting('lpn.label_format', 'free', 'warehouse', WH);
  });
});

describe('tarimas de salida, cajas y cartonización', () => {
  async function pickedOrder(orderNumber: string, lines: { sku: string; qty: number }[], extra = {}) {
    const o = await run(env, env.admin, 'order.create', { warehouseCode: WH, orderNumber, lines, ...extra });
    await run(env, env.admin, 'order.release', { warehouseCode: WH, stagingLocationCode: 'PACK-01', orderNumbers: [orderNumber] });
    const tasks = await env.sql<{ id: string; loc: string; sku: string; qty: number; lot_code: string | null }[]>`
      SELECT DISTINCT t.id, l.code AS loc, it.sku, (t.qty - t.done_qty)::float AS qty, lot.lot_code FROM wms.task t
      JOIN wms.location l ON l.id = t.from_location_id JOIN wms.item it ON it.id = t.item_id LEFT JOIN wms.lot lot ON lot.id = t.lot_id
      JOIN wms.allocation a ON a.pick_task_id = t.id JOIN wms.order_line ol ON ol.id = a.order_line_id
      WHERE t.kind = 'pick' AND t.status IN ('open','assigned','in_progress') AND ol.order_id = ${o.id}`;
    for (const t of tasks) await run(env, op, 'pick.confirm', { taskId: t.id, locationCode: t.loc, sku: t.sku, qty: t.qty, lotCode: t.lot_code ?? undefined });
    return o.id as string;
  }
  async function box(orderId: string, cartonTypeCode: string, sku: string, qty: number, parent?: string) {
    const b = await run(env, op, 'pack.open', { orderId, cartonTypeCode, parentContainerCode: parent });
    await run(env, op, 'pack.add', { containerId: b.containerId, sku, qty });
    return b;
  }

  it('cajas sobre tarima: camas por superficie, "no estibar", pesado abajo y cierre contra el cliente', async () => {
    await run(env, env.admin, 'partner.create', { kind: 'customer', code: 'CLI-48', name: 'Cliente 48 in' });
    await run(env, env.admin, 'partner.create', { kind: 'customer', code: 'CLI-OTRO', name: 'Otro cliente' });
    // Regla real de un fabricante: 48 in de carga sin tarima (121.9 + 14 = 135.9 cm) y 455 kg, sobre GMA.
    await run(env, env.admin, 'pallet.rule_set', { partnerKind: 'customer', partnerCode: 'CLI-48', palletTypeCode: 'GMA-48X40', maxHeightCm: 135.9, maxWeightKg: 455 });
    await stock('A-01-01-02', 'TORN', 400);
    await stock('A-01-01-02', 'PH-DLP2620', 30);
    const o = await pickedOrder('PAL-1', [{ sku: 'TORN', qty: 400 }, { sku: 'PH-DLP2620', qty: 30 }], { customerCode: 'CLI-48' });
    const pal = await run(env, op, 'pack.open', { orderId: o, kind: 'pallet', cartonTypeCode: 'EUR-1200X800' });
    // 4 cajas grandes (60×40) llenan la cama 1 de una EUR (120×80 al 90% = 8,640 cm²: caben 3); la cuarta sube.
    const b1 = await box(o, 'CJ-GR', 'TORN', 100, pal.containerCode);
    expect(b1.layer).toBe(1);
    await box(o, 'CJ-GR', 'TORN', 100, pal.containerCode);
    // El cargador Philips no se estiba en esta prueba.
    await run(env, env.admin, 'item.uom_set', { sku: 'PH-DLP2620', uom: 'CAJA', factor: 30, stackLimit: 0 });
    const ph = await box(o, 'CJ-GR', 'PH-DLP2620', 30, pal.containerCode);
    expect(ph.layer).toBe(1);
    await expect(box(o, 'CJ-GR', 'TORN', 100, pal.containerCode)).rejects.toThrow(/no se estiba \(está en la cama 1\)/);
    await run(env, env.admin, 'item.uom_set', { sku: 'PH-DLP2620', uom: 'CAJA', factor: 30, stackLimit: 4 });
    // Pesado abajo: 100 tornillos (1 kg + caja) sobre la caja del cargador (5.4 kg) está bien; al revés avisa.
    const b4 = await box(o, 'CJ-GR', 'TORN', 100, pal.containerCode);
    expect(b4.layer).toBe(2);
    // Cerrar cajas y tarima: el cliente pide GMA y la tarima es EUR.
    const kids = await env.sql<{ id: string }[]>`SELECT id FROM wms.container WHERE parent_container_id = ${pal.containerId}`;
    for (const k of kids) await run(env, op, 'pack.close', { containerId: k.id });
    await expect(run(env, op, 'pack.close', { containerId: pal.containerId })).rejects.toThrow(/El cliente CLI-48 pide tarima GMA-48X40, no EUR-1200X800/);
    await run(env, env.admin, 'pallet.rule_set', { partnerKind: 'customer', partnerCode: 'CLI-48', maxHeightCm: 135.9, maxWeightKg: 455 });
    await expect(run(env, op, 'pack.close', { containerId: pal.containerId, heightCm: 150 })).rejects.toThrow(/mide 150 cm \(medida\) y el máximo es 135.9 cm \(.*cliente CLI-48/);
    // Altura calculada: 14 cm de tarima + 2 camas de 40 cm.
    const closed = await run(env, op, 'pack.close', { containerId: pal.containerId });
    expect(closed.heightCm).toBe(94);
  });

  it('mezcla de clientes en una tarima y tarima por parada', async () => {
    await stock('A-01-01-02', 'TORN', 60);
    const a = await pickedOrder('MIX-A', [{ sku: 'TORN', qty: 20 }], { customerCode: 'CLI-48', shipTo: { name: 'Tienda 1' } });
    const b = await pickedOrder('MIX-B', [{ sku: 'TORN', qty: 20 }], { customerCode: 'CLI-48', shipTo: { name: 'Tienda 1' } });
    const c = await pickedOrder('MIX-C', [{ sku: 'TORN', qty: 20 }], { customerCode: 'CLI-OTRO', shipTo: { name: 'Tienda 1' } });
    const pal = await run(env, op, 'pack.open', { orderId: a, kind: 'pallet', cartonTypeCode: 'GMA-48X40' });
    const bb = await box(b, 'CJ-CH', 'TORN', 20);
    const cc = await box(c, 'CJ-CH', 'TORN', 20);
    await expect(run(env, op, 'pack.nest', { containerId: cc.containerId, palletCode: pal.containerCode })).rejects.toThrow(/No se mezclan clientes/);
    await expect(run(env, op, 'pack.nest', { containerId: bb.containerId, palletCode: pal.containerCode })).rejects.toThrow(/arma tarimas por pedido/);
    await setting('pallet.mix_scope', 'customer', 'warehouse', WH);
    const ok = await run(env, op, 'pack.nest', { containerId: bb.containerId, palletCode: pal.containerCode });
    expect(ok.layer).toBe(1);
    await expect(run(env, op, 'pack.nest', { containerId: cc.containerId, palletCode: pal.containerCode })).rejects.toThrow(/No se mezclan clientes/);
    await setting('pallet.mix_scope', 'order', 'warehouse', WH);
    await expect(run(env, op, 'pack.nest', { containerId: pal.containerId, palletCode: pal.containerCode })).rejects.toThrow(/tarima no va encima de otra/);
  });

  it('cierre de caja: peso máximo, va sola y temperaturas', async () => {
    await run(env, env.admin, 'item.create', { sku: 'PESADO', description: 'Pesas de 2 kg', weightKg: 2 });
    await run(env, env.admin, 'item.create', { sku: 'HELADO', description: 'Helado', weightKg: 0.5, temperatureClass: 'frozen' });
    await stock('A-01-02-02', 'PESADO', 10);
    await stock('A-01-02-02', 'TRU-CATA36', 2);
    await run(env, env.admin, 'zone.create', { warehouseCode: WH, code: 'CONG', name: 'Congelado', kind: 'cold' });
    await run(env, env.admin, 'location.create', { warehouseCode: WH, zoneCode: 'CONG', code: 'CG-01', role: 'storage', temperatureClass: 'frozen' });
    await stock('CG-01', 'HELADO', 4);
    const o = await pickedOrder('BOX-1', [{ sku: 'PESADO', qty: 6 }, { sku: 'TRU-CATA36', qty: 2 }, { sku: 'HELADO', qty: 2 }, { sku: 'TORN', qty: 1 }]);
    // 6 pesas de 2 kg = 12 kg + 0.25 de caja: la caja chica aguanta 10 kg.
    const heavy = await box(o, 'CJ-CH', 'PESADO', 6);
    await expect(run(env, op, 'pack.close', { containerId: heavy.containerId })).rejects.toThrow(/pesa 12.25 kg y la caja CJ-CH aguanta 10 kg/);
    await run(env, op, 'pack.remove', { containerId: heavy.containerId, sku: 'PESADO', qty: 2, reason: 'Pasa el peso' });
    await run(env, op, 'pack.close', { containerId: heavy.containerId });
    // El banco de mecánico va en su propia caja.
    const alone = await box(o, 'CJ-GR', 'TRU-CATA36', 1);
    await run(env, op, 'pack.add', { containerId: alone.containerId, sku: 'PESADO', qty: 1 });
    await expect(run(env, op, 'pack.close', { containerId: alone.containerId })).rejects.toThrow(/TRU-CATA36 se envía en su propia caja/);
    // Congelado con ambiente no va junto.
    const cold = await box(o, 'CJ-MD', 'HELADO', 2);
    await run(env, op, 'pack.add', { containerId: cold.containerId, sku: 'TORN', qty: 1 });
    await expect(run(env, op, 'pack.close', { containerId: cold.containerId })).rejects.toThrow(/mezcla temperaturas/);
    await setting('pack.box_capacity_check', 'warn', 'warehouse', WH);
    const warned = await run(env, op, 'pack.close', { containerId: cold.containerId });
    expect(warned.warnings.join(' ')).toMatch(/mezcla temperaturas/);
    await setting('pack.box_capacity_check', 'block', 'warehouse', WH);
  });

  it('pesado abajo: una caja pesada encima de una ligera avisa o bloquea según el ajuste', async () => {
    const o = await pickedOrder('HB-1', [{ sku: 'PESADO', qty: 2 }, { sku: 'TORN', qty: 2 }]);
    const pal = await run(env, op, 'pack.open', { orderId: o, kind: 'pallet', cartonTypeCode: 'GMA-48X40' });
    const light = await box(o, 'CJ-CH', 'TORN', 2);
    await run(env, op, 'pack.nest', { containerId: light.containerId, palletCode: pal.containerCode, layer: 1 });
    const heavy = await box(o, 'CJ-CH', 'PESADO', 2);
    const warned = await run(env, op, 'pack.nest', { containerId: heavy.containerId, palletCode: pal.containerCode, layer: 2 });
    expect(warned.warnings.join(' ')).toMatch(/lo pesado va abajo/);
    await setting('pallet.heavy_bottom', 'block', 'warehouse', WH);
    await expect(run(env, op, 'pack.nest', { containerId: heavy.containerId, palletCode: pal.containerCode, layer: 2 })).rejects.toThrow(/lo pesado va abajo/);
    // Bien acomodada (en la cama 1) no hay problema.
    const ok = await run(env, op, 'pack.nest', { containerId: heavy.containerId, palletCode: pal.containerCode, layer: 1 });
    expect(ok.warnings).toEqual([]);
    await setting('pallet.heavy_bottom', 'warn', 'warehouse', WH);
  });

  it('cartonización: incompatibles separados, va sola y orden de acomodo', () => {
    const boxes = [
      { code: 'CH', name: 'Chica', dims: [30, 20, 15], vol: 9, max_weight_kg: 10, tare_kg: 0.25 },
      { code: 'GR', name: 'Grande', dims: [60, 40, 40], vol: 96, max_weight_kg: 30, tare_kg: 0.8 },
    ];
    const out = cartonize([
      { sku: 'ACIDO', qty: 1, weight_kg: 1, attributes: {}, length_cm: 10, width_cm: 10, height_cm: 10, hazard_class: '8' },
      { sku: 'OXID', qty: 1, weight_kg: 1, attributes: {}, length_cm: 10, width_cm: 10, height_cm: 10, hazard_class: '5.1' },
      { sku: 'LATAS', qty: 6, weight_kg: 0.4, attributes: {}, length_cm: 7, width_cm: 7, height_cm: 12 },
      { sku: 'FOCO', qty: 2, weight_kg: 0.1, attributes: {}, length_cm: 6, width_cm: 6, height_cm: 11, fragile: true },
      { sku: 'BANCO', qty: 2, weight_kg: 8, attributes: {}, length_cm: 50, width_cm: 30, height_cm: 20, ship_alone: true },
    ], boxes, 0.85, [['8', '5.1']]);
    const withAcid = out.boxes.find((b) => b.contents.ACIDO);
    expect(withAcid!.contents.OXID).toBeUndefined();
    expect(out.boxes.filter((b) => b.alone).map((b) => b.contents)).toEqual([{ BANCO: 1 }, { BANCO: 1 }]);
    const mixed = out.boxes.find((b) => b.contents.FOCO)!;
    expect(mixed.loadOrder.at(-1)).toBe('FOCO');
    expect(out.warnings.join(' ')).toMatch(/no pueden ir juntos/);
  });

  it('plan de tarimas: completas por artículo y mixtas con lo pesado abajo y lo frágil arriba', async () => {
    const o = await run(env, env.admin, 'order.create', {
      warehouseCode: WH, orderNumber: 'PLAN-1', customerCode: 'CLI-OTRO',
      lines: [{ sku: 'VC-PB-8', qty: 24 * 9 * 14 + 24 * 5 }, { sku: 'DH-LEMON-116', qty: 6 * 4 }, { sku: 'AC-HOT-8', qty: 8 * 3 + 5 }],
    });
    const plan = await query(env, env.admin, 'view.pallet_plan', { orderIds: [o.id], palletTypeCode: 'GMA-48X40' });
    const mono = plan.pallets.filter((p: { mixed: boolean }) => !p.mixed);
    expect(mono[0].cases).toBe(9 * 14);
    const mixed = plan.pallets.find((p: { mixed: boolean }) => p.mixed);
    // Duncan Hines (22.6 kg por caja) en la primera cama; Andy Capp (frágil) en la última.
    expect(Object.keys(mixed.layers[0].cases)).toContain('DH-LEMON-116');
    expect(Object.keys(mixed.layers.at(-1).cases)).toContain('AC-HOT-8');
    expect(plan.loose).toEqual([{ sku: 'AC-HOT-8', units: 5 }]);
    expect(plan.warnings.join(' ')).toMatch(/Piezas sueltas/);
    for (const p of plan.pallets) expect(p.heightCm).toBeLessThanOrEqual(160);
  });

  it('plan puro: respeta el peso máximo y no estiba sobre "no estibar"', () => {
    const pal: PalletSpec = { code: 'T', lengthCm: 120, widthCm: 100, deckHeightCm: 15, tareKg: 20, maxLoadHeightCm: 200, maxWeightKg: 300 };
    const out = planPallets([
      { sku: 'PESADO', lengthCm: 40, widthCm: 30, heightCm: 20, weightKg: 25, cases: 15 },
      { sku: 'TELE', lengthCm: 60, widthCm: 40, heightCm: 50, weightKg: 10, stackLimit: 0, cases: 2 },
    ], pal, { maxHeightCm: null, maxWeightKg: null, sources: [] });
    for (const p of out.pallets) expect(p.weightKg).toBeLessThanOrEqual(300);
    for (const p of out.pallets) {
      const teleLayer = p.layers.findIndex((l) => l.cases.TELE);
      if (teleLayer >= 0) expect(teleLayer).toBe(p.layers.length - 1);
    }
  });
});

describe('cierre', () => {
  it('las tarimas reales del catálogo están en la base con su fuente', async () => {
    const types = await query(env, env.admin, 'view.carton_types', {});
    for (const t of TARIMAS_REALES) {
      const row = types.find((x: { code: string }) => x.code === t.code);
      expect(row.kind).toBe('pallet');
      expect(row.standard).toMatch(/Fuente: https:/);
    }
  });

  it('el libro de movimientos cuadra con los saldos', async () => {
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });
});
