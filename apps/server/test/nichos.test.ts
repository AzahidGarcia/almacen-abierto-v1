// Escenarios por nicho (tamaño reducido): farmacia, cadena fría, moda en
// línea y refacciones. Cada uno monta su almacén con productos reales y sus
// reglas, y corre un día de operación con las excepciones típicas del nicho
// usando solo comandos. Los mismos escenarios se cargan como demo con
// `pnpm seed:nicho <nombre>`.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { themeSchema } from '../src/modules/ui.js';
import { catalogoTarimas } from '../src/demo/nichos/comun.js';
import { CATALOGOS, codigoInterno } from '../src/demo/nichos/productos.js';
import { diaFarmacia, montarFarmacia, TEMA_FARMACIA, type EscenarioFarmacia } from '../src/demo/nichos/farmacia.js';
import { diaFrio, montarFrio, TEMA_FRIO, type EscenarioFrio } from '../src/demo/nichos/frio.js';
import { diaModa, montarModa, TEMA_MODA, type EscenarioModa } from '../src/demo/nichos/moda.js';
import { diaRefacciones, montarRefacciones, TEMA_REFACCIONES, type EscenarioRefacciones } from '../src/demo/nichos/refacciones.js';
import { NICHOS_DEMO } from '../src/demo/nichos/index.js';
import { completarPantallas } from '../src/demo/pantallas.js';
import { createTestEnv, ledgerMatchesBalances, query, run, type TestEnv } from './helpers.js';

let env: TestEnv;
beforeAll(async () => {
  env = await createTestEnv();
  await run(env, env.admin, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: [] });
  await catalogoTarimas(env.services, env.admin);
}, 60_000);
afterAll(async () => env?.close());

/** EAN-13 con prefijo 29 (uso interno GS1) y dígito verificador correcto. */
function codigoInternoValido(c: string): boolean {
  if (!/^29\d{11}$/.test(c)) return false;
  const sum = [...c.slice(0, 12)].reduce((s, d, i) => s + Number(d) * (i % 2 === 0 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === Number(c[12]);
}

/** Movimientos de un almacén por categoría. */
async function categorias(wh: string): Promise<Record<string, number>> {
  const rows = await env.sql<{ category: string; n: number }[]>`
    SELECT category, count(*)::int AS n FROM wms.inventory_movement m JOIN wms.warehouse w ON w.id = m.warehouse_id WHERE w.code = ${wh} GROUP BY category`;
  return Object.fromEntries(rows.map((r) => [r.category, r.n]));
}

describe('catálogo de productos reales', () => {
  it('cada producto cita su fuente y no repite SKU; los códigos internos son EAN-13 válidos con prefijo 29', () => {
    const skus = new Set<string>();
    let total = 0;
    for (const c of CATALOGOS) {
      for (const p of c.productos) {
        expect(p.fuente, p.sku).toMatch(/^https:\/\//);
        expect(skus.has(p.sku), p.sku).toBe(false);
        skus.add(p.sku);
        expect(codigoInternoValido(codigoInterno(p.sku)), p.sku).toBe(true);
        total += 1;
      }
    }
    expect(CATALOGOS.length).toBeGreaterThanOrEqual(8);
    expect(total).toBeGreaterThanOrEqual(80);
  });

  it('los temas de nicho pasan la validación de contraste del esquema', () => {
    for (const t of [TEMA_FARMACIA, TEMA_FRIO, TEMA_MODA, TEMA_REFACCIONES]) expect(themeSchema.safeParse(t).success, t.preset).toBe(true);
  });

  it('el registro de escenarios tiene los cuatro nichos', () => {
    expect(Object.keys(NICHOS_DEMO).sort()).toEqual(['farmacia', 'frio', 'moda', 'refacciones']);
  });
});

// ---------------------------------------------------------------------
describe('farmacia', () => {
  let s: EscenarioFarmacia;
  it('se monta con cuarentenas, red fría, jaula de controlados y sus reglas', async () => {
    s = await montarFarmacia(env.services, env.admin, 'ci');
    const theme = await query(env, s.operador, 'view.theme', { warehouseCode: 'FAR' });
    expect(theme.brandName).toBe('Botica Alameda');
    const [ins] = await env.sql`SELECT temperature_class, controlled FROM wms.item WHERE sku = 'FAR-HUMULIN-N-10ML'`;
    expect(ins!.temperature_class).toBe('refrigerated');
  }, 120_000);

  it('un día: cuarentena y liberación, rechazos en andén, controlado bloqueado, lote retenido sin surtirse', async () => {
    const st = await diaFarmacia(env.services, s);
    expect(st.a_cuarentena).toBe(st.lineas_recibidas); // todo entra a cuarentena
    expect(st.liberado_calidad).toBe(st.lineas_recibidas);
    expect(st.rechazo_temperatura).toBe(1);
    expect(st.rechazo_vida_corta).toBe(1);
    expect(st.bloqueo_controlado).toBe(1);
    expect(st.pedidos_embarcados).toBe(s.tam.pedidos);
    expect(st.mensajes.join(' ')).toMatch(/fuera del rango 2 a 8/);
    expect(st.mensajes.join(' ')).toMatch(/controlado/);
    // El lote retenido no se asignó a ningún pedido.
    const [retenido] = await env.sql`SELECT count(*)::int AS n FROM wms.allocation a JOIN wms.lot l ON l.id = a.lot_id WHERE l.lot_code = 'M24J4771'`;
    expect(retenido!.n).toBe(0);
    // La insulina nunca pisó una ubicación de ambiente.
    const [fuera] = await env.sql`SELECT count(*)::int AS n FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id
                                  JOIN wms.location l ON l.id = b.location_id
                                  WHERE i.sku LIKE 'FAR-HUMULIN%' AND l.role IN ('storage','quarantine') AND l.temperature_class <> 'refrigerated' AND b.qty > 0`;
    expect(fuera!.n).toBe(0);
    // Los rechazos quedan como discrepancias de recepción.
    const rech = await env.sql`SELECT reason_code FROM wms.receipt_discrepancy d JOIN wms.warehouse w ON w.id = d.warehouse_id WHERE w.code = 'FAR' AND d.kind = 'refused' ORDER BY reason_code`;
    expect(rech.map((r) => r.reason_code)).toEqual(['short_shelf_life', 'temperature']);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  }, 180_000);
});

// ---------------------------------------------------------------------
describe('cadena fría', () => {
  let s: EscenarioFrio;
  it('se monta con cámaras, familias y un lote de leche por vencer', async () => {
    s = await montarFrio(env.services, env.admin, 'ci');
    const locs = await query<{ temperature_class: string }[]>(env, s.supervisor, 'view.locations', { warehouseCode: 'CFR' });
    expect(locs.some((l) => l.temperature_class === 'frozen')).toBe(true);
  }, 120_000);

  it('un día: temperatura al recibir, congelado tibio retenido y rechazado, FEFO con vida mínima y merma', async () => {
    const st = await diaFrio(env.services, s);
    expect(st.retenido_temperatura).toBe(1);
    expect(st.rechazo_temperatura).toBe(1);
    expect(st.bloqueo_temperatura).toBe(1);
    expect(st.dictamen_rechazado).toBe(1);
    expect(st.merma_caducidad).toBe(1);
    expect(st.pedidos_embarcados).toBe(s.tam.pedidos);
    // La leche por vencer (3 días) no se asignó: la familia pide 5 de vida mínima.
    const [vieja] = await env.sql`SELECT count(*)::int AS n FROM wms.allocation a JOIN wms.lot l ON l.id = a.lot_id WHERE l.lot_code = 'LECHE-ANT'`;
    expect(vieja!.n).toBe(0);
    // El pollo se surtió por kilo, con decimales.
    const [pollo] = await env.sql`SELECT sum(ol.picked_qty)::float AS kg FROM wms.order_line ol JOIN wms.item i ON i.id = ol.item_id WHERE i.sku = 'FRI-BACHOCO-PECHUGA-KG'`;
    expect(pollo!.kg).toBeCloseTo(10.5 * s.tam.pedidos);
    const cats = await categorias('CFR');
    expect(cats.shrinkage).toBe(1);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  }, 180_000);

  it('completa las pantallas para las capturas (pnpm demo:pantallas): todo refrigerado, devolución a una ubicación de su temperatura', async () => {
    const hecho = await completarPantallas(env.services, { admin: env.admin, supervisor: s.supervisor, operador: s.operador, operadorUsuario: 'cfr_operador' }, 'CFR');
    expect(hecho.devoluciones).toBe('RMA-CFR-1');
    expect(hecho.aprobaciones).toBe('pending_approval');
    const W = { warehouseCode: 'CFR' };
    expect((await query(env, env.admin, 'view.yard', W)).areas.length).toBe(3);
    expect(await query(env, env.admin, 'view.loads', W)).toHaveLength(1);
    expect(await query(env, env.admin, 'view.orders', { ...W, status: 'picked' })).toHaveLength(1);
    expect((await query(env, env.admin, 'view.lpn', { ...W, lpnCode: 'TAR-CFR-001' })).nodes).toHaveLength(3);
    // Lo devuelto no pisó una ubicación de otra temperatura.
    const [dev] = await env.sql`SELECT l.temperature_class FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id
                                JOIN wms.warehouse w ON w.id = b.warehouse_id WHERE w.code = 'CFR' AND l.role = 'returns' AND b.qty > 0`;
    expect(dev!.temperature_class).toBe('frozen');
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  }, 180_000);
});

// ---------------------------------------------------------------------
describe('moda y e-commerce', () => {
  let s: EscenarioModa;
  it('se monta con la matriz de tallas y el inventario en sus huecos', async () => {
    s = await montarModa(env.services, env.admin, 'ci');
    const [n] = await env.sql`SELECT count(*)::int AS n FROM wms.item WHERE attributes->>'estilo' = '415306'`;
    expect(n!.n).toBe(11);
  }, 120_000);

  it('un día: temporada nueva, pedidos de una pieza, ubicación vacía, empaque pieza por pieza y devolución', async () => {
    const st = await diaModa(env.services, s);
    expect(st.ubicacion_vacia).toBe(1);
    expect(st.escaneo_equivocado).toBe(1);
    expect(st.pedidos_embarcados).toBe(s.tam.pedidos);
    expect(st.devolucion_reacomodada).toBe(1);
    const [abiertas] = await env.sql`SELECT count(*)::int AS n FROM wms.container c JOIN wms.warehouse w ON w.id = c.warehouse_id WHERE w.code = 'MOD' AND c.status = 'open'`;
    expect(abiertas!.n).toBe(0);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  }, 180_000);
});

// ---------------------------------------------------------------------
describe('refacciones', () => {
  let s: EscenarioRefacciones;
  it('se monta con zonas de partes chicas, llantas y acumuladores', async () => {
    s = await montarRefacciones(env.services, env.admin, 'ci');
    const tabla = await query<unknown[]>(env, s.supervisor, 'view.hazard_incompatibilities', {});
    expect(tabla.length).toBeGreaterThanOrEqual(2);
  }, 120_000);

  it('un día: acumulador bloqueado fuera de su zona, faltante al surtir, embarque parcial y cascos al fabricante', async () => {
    const st = await diaRefacciones(env.services, s);
    expect(st.bloqueo_peligroso).toBe(1);
    expect(st.faltante_surtido).toBe(1);
    expect(st.cascos_devueltos).toBe(1);
    expect(st.pedidos_embarcados).toBe(s.tam.pedidos);
    expect(st.mensajes.join(' ')).toMatch(/peligroso/);
    // Ningún acumulador quedó fuera de una ubicación apta para peligrosos.
    const [mal] = await env.sql`SELECT count(*)::int AS n FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id
                                JOIN wms.location l ON l.id = b.location_id
                                WHERE i.hazard_class = '8' AND l.role IN ('storage','pick') AND NOT l.hazmat_approved AND b.qty > 0`;
    expect(mal!.n).toBe(0);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  }, 180_000);
});

// ---------------------------------------------------------------------
describe('acomodo: un hueco que espera su tarima no se sugiere a otro artículo', () => {
  it('dos líneas recibidas seguidas en huecos de un solo artículo van a huecos distintos', async () => {
    const a = env.admin;
    await run(env, a, 'warehouse.create', { code: 'PUT', name: 'Prueba de acomodo' });
    await run(env, a, 'zone.create', { warehouseCode: 'PUT', code: 'AND', name: 'Andén', kind: 'dock' });
    await run(env, a, 'location.create', { warehouseCode: 'PUT', zoneCode: 'AND', code: 'PUT-REC', role: 'receiving' });
    await run(env, a, 'zone.create', { warehouseCode: 'PUT', code: 'STO', name: 'Huecos', kind: 'storage' });
    await run(env, a, 'location.generate', { warehouseCode: 'PUT', zoneCode: 'STO', aisles: ['H'], racks: 1, levels: 1, positions: 3, allowMixedItems: false });
    await run(env, a, 'item.create', { sku: 'PUT-A', description: 'Artículo A' });
    await run(env, a, 'item.create', { sku: 'PUT-B', description: 'Artículo B' });
    const rec = await run(env, a, 'receipt.open', { warehouseCode: 'PUT', dockLocationCode: 'PUT-REC' });
    const la = await run(env, a, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'PUT-A', qty: 5 });
    const lb = await run(env, a, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'PUT-B', qty: 5 });
    // El mismo artículo sí puede ir al hueco que ya espera lo suyo.
    const la2 = await run(env, a, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'PUT-A', qty: 3 });
    expect(la.suggestedLocation).toBe('H-01-01-01');
    expect(lb.suggestedLocation).not.toBe(la.suggestedLocation);
    expect(la2.suggestedLocation).toBe('H-01-01-01');
    for (const l of [la, lb, la2]) await run(env, a, 'putaway.confirm', { taskId: l.putawayTaskId, toLocationCode: l.suggestedLocation });
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });
});
