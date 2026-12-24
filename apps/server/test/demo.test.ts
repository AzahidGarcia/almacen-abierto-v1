// La demo de cinco nichos se monta solo con comandos y el simulador corre
// días de operación con errores humanos sin romper el libro de inventario.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import postgres from 'postgres';
import { createSql, type Sql } from '../src/db/client.js';
import { migrate } from '../src/db/migrate.js';
import { createServices } from '../src/modules/index.js';
import { seedDemo } from '../src/demo/seed.js';
import { simulate } from '../src/demo/simulate.js';
import { completarPantallas } from '../src/demo/pantallas.js';
import { consulta } from '../src/demo/escalas.js';
import { loadUserActor } from '../src/security/actors.js';
import { toAppError } from '../src/core/bus.js';
import { ledgerMatchesBalances } from './helpers.js';

const ADMIN_URL = process.env.TEST_ADMIN_DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/postgres';
// Base propia, derivada de TEST_DATABASE_NAME, para que varias copias puedan correr las pruebas a la vez.
const DB = `${process.env.TEST_DATABASE_NAME ?? 'almacen'}_demo`;
let owner: Sql;
let sql: Sql;
const url = (user: string, pass: string) => {
  const u = new URL(ADMIN_URL);
  u.username = user;
  u.password = pass;
  u.pathname = `/${DB}`;
  return u.toString();
};

beforeAll(async () => {
  const admin = postgres(ADMIN_URL, { onnotice: () => {} });
  await admin.unsafe(`DROP DATABASE IF EXISTS ${DB} WITH (FORCE)`);
  await admin.unsafe(`CREATE DATABASE ${DB}`);
  const [role] = await admin`SELECT 1 FROM pg_roles WHERE rolname = 'wms_app'`;
  if (!role) await admin.unsafe(`CREATE ROLE wms_app LOGIN PASSWORD 'wms_app'`);
  await admin.end();
  const a = new URL(ADMIN_URL);
  owner = createSql(url(a.username, decodeURIComponent(a.password)));
  await migrate(owner, () => {});
  sql = createSql(url('wms_app', 'wms_app'));
}, 60_000);
afterAll(async () => {
  await sql?.end();
  await owner?.end();
});

describe('demo y simulador', () => {
  it('monta cinco almacenes con inventario inicial por lote de migración', async () => {
    const r = await seedDemo(sql, owner);
    expect(Object.keys(r.passwords)).toEqual(expect.arrayContaining(['admin', 'supervisor', 'op_far', 'auditor']));
    const whs = await sql`SELECT code FROM wms.warehouse ORDER BY code`;
    expect(whs.map((w) => w.code)).toEqual(['ALI', 'ECO', 'FAR', 'MIX', 'REF']);
    const [b] = await sql`SELECT status, applied_rows FROM wms.import_batch`;
    expect(b!.status).toBe('applied');
    expect(await ledgerMatchesBalances(sql)).toBe(true);
  }, 120_000);

  it('simula operación con errores humanos sin fallas internas', async () => {
    const stats = await simulate(createServices(sql), { rounds: 2, seed: 7 });
    // Un error "internal" sería un defecto del sistema; los demás son validaciones que atraparon errores humanos.
    expect(stats.errorsCaught.internal ?? 0).toBe(0);
    expect(stats.ok).toBeGreaterThan(50);
    expect(Object.values(stats.humanErrors).reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
    const [shipped] = await sql`SELECT count(*)::int AS n FROM wms.outbound_order WHERE status = 'shipped'`;
    expect(shipped!.n).toBeGreaterThan(5);
    const [fixed] = await sql`SELECT count(*)::int AS n FROM wms.inventory_movement WHERE category = 'human_error'`;
    expect(fixed!.n).toBeGreaterThan(0);
    expect(await ledgerMatchesBalances(sql)).toBe(true);
    console.log(JSON.stringify(stats));
  }, 240_000);

  it('completa las pantallas de ALI para las capturas de los manuales (pnpm demo:pantallas)', async () => {
    const services = createServices(sql);
    const actor = async (username: string) => {
      const [u] = await sql<{ id: string }[]>`SELECT id FROM wms.app_user WHERE username = ${username}`;
      return (await loadUserActor(sql, u!.id))!;
    };
    const admin = await actor('admin');
    const hecho = await completarPantallas(services, { admin, supervisor: await actor('supervisor'), operador: await actor('op_ali'), operadorUsuario: 'op_ali' }, 'ALI');
    expect(hecho.aprobaciones).toBe('pending_approval'); // el ajuste grande espera a otra persona
    const q = consulta(services);
    const W = { warehouseCode: 'ALI' };
    // Lo que muestra cada pantalla nueva no queda vacío.
    const listas: [string, Record<string, unknown>][] = [
      ['view.loads', W], ['view.rmas', W], ['view.return_pending', W], ['view.vas_tasks', W], ['view.lpns', W], ['view.wave_templates', W],
      ['view.count_plans', { ...W, status: 'open' }], ['view.labor_standards', W], ['view.location_locks', W], ['view.yard_equipment', W],
      ['view.yard_moves', W], ['view.item_families', {}], ['view.storage_groups', {}], ['view.rules', {}], ['view.reports', {}],
      ['view.approvals', { status: 'pending' }], ['view.orders', { ...W, status: 'picked' }], ['view.endpoints', {}],
    ];
    for (const [nombre, entrada] of listas) expect((await q<unknown[]>(admin, nombre, entrada)).length, nombre).toBeGreaterThan(0);
    const tablero = await q<{ receipts: unknown[]; documents: unknown[]; putaway: unknown[] }>(admin, 'view.receiving_board', W);
    expect([tablero.receipts.length, tablero.documents.length, tablero.putaway.length]).toEqual([1, 1, 1]);
    expect((await q<{ fields: unknown[] }>(admin, 'view.custom_fields', { entity: 'item' })).fields).toHaveLength(2);
    // La regla en prueba no se activó sola y nada se borró: el libro sigue cuadrando.
    expect((await q<{ code: string; status: string }[]>(admin, 'view.rules', {})).map((r) => r.status).sort()).toEqual(['draft', 'testing']);
    expect(await ledgerMatchesBalances(sql)).toBe(true);
  }, 120_000);

  it('trae encendidas las normas de seguridad por ubicación y el inventario inicial las cumple', async () => {
    const services = createServices(sql);
    const [u] = await sql<{ id: string }[]>`SELECT id FROM wms.app_user WHERE username = 'op_ali'`;
    const op = (await loadUserActor(sql, u!.id))!;
    // Los valores del manual de administración (2.11), puestos con setting.set.
    const ajustes = await sql<{ key: string; scope_kind: string; value: unknown }[]>`
      SELECT key, scope_kind, value FROM wms.setting WHERE archived_at IS NULL AND key LIKE 'location.%' ORDER BY key, scope_kind`;
    const valor = (key: string, scope = 'org') => ajustes.find((a) => a.key === key && a.scope_kind === scope)?.value;
    expect(valor('location.heavy_max_level')).toBe(2);
    expect(valor('location.heavy_item_kg')).toBe(23);
    expect(valor('location.max_load_height_cm')).toBe(180);
    expect(valor('location.max_unit_kg_by_height', 'zone')).toEqual([{ upToCm: 450, maxKg: 1600 }, { upToCm: 800, maxKg: 1200 }, { upToCm: 1050, maxKg: 900 }]);
    // Los racks de rack alto tienen su placa y sus ubicaciones quedaron ligadas.
    const [racks] = await sql<{ n: number; sin_placa: number }[]>`
      SELECT count(*)::int AS n, count(*) FILTER (WHERE level_loads_kg IS NULL OR frame_load_kg IS NULL)::int AS sin_placa FROM wms.rack`;
    expect(racks!.n).toBe(10); // REF: 2 pasillos x 3 bahías; ALI: 4 bahías
    expect(racks!.sin_placa).toBe(0);
    // Lo pesado (23 kg o más por pieza) nunca quedó arriba del nivel 2.
    const arriba = await sql<{ sku: string; code: string }[]>`
      SELECT i.sku, l.code FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id JOIN wms.location l ON l.id = b.location_id
      WHERE b.qty > 0 AND i.weight_kg >= 23 AND l.level ~ '^[0-9]+$' AND l.level::int > 2`;
    expect(arriba).toEqual([]);
    // Poner un saco de 50 kg en el nivel 3 se rechaza con la ubicación sugerida, que está abajo.
    const [saco] = await sql<{ code: string; lot_code: string | null }[]>`
      SELECT l.code, lt.lot_code FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id JOIN wms.location l ON l.id = b.location_id
      LEFT JOIN wms.lot lt ON lt.id = b.lot_id WHERE i.sku = 'ALI-AZUCAR-50K' AND b.qty - b.allocated_qty >= 1 AND b.status = 'available' LIMIT 1`;
    const intento = await services.bus.execute(op, 'inventory.move', {
      warehouseCode: 'ALI', fromLocationCode: saco!.code, toLocationCode: 'S-01-03-01', sku: 'ALI-AZUCAR-50K', lotCode: saco!.lot_code ?? undefined, qty: 1,
    }).then(() => null, (e: unknown) => toAppError(e));
    expect(intento?.message).toMatch(/ALI-AZUCAR-50K es pesado \(50 kg por pieza\) y S-01-03-01 es nivel 3; los pesados van del nivel 2 hacia abajo\. Sugerencia: \S+ sí lo acepta/);
    const alt = String((intento!.details as { alternative: string }).alternative);
    const [lv] = await sql<{ level: string }[]>`SELECT l.level FROM wms.location l JOIN wms.warehouse w ON w.id = l.warehouse_id WHERE w.code = 'ALI' AND l.code = ${alt}`;
    expect(Number(lv!.level)).toBeLessThanOrEqual(2);
    // Lo ligero sí sube al nivel 3, sin avisos de datos faltantes (todo tiene peso, medidas y placa).
    const [arroz] = await sql<{ code: string; lot_code: string | null }[]>`
      SELECT l.code, lt.lot_code FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id JOIN wms.location l ON l.id = b.location_id
      LEFT JOIN wms.lot lt ON lt.id = b.lot_id WHERE i.sku = 'ALI-ARROZ-1K' AND b.qty - b.allocated_qty >= 1 AND b.status = 'available' LIMIT 1`;
    const ok = await services.bus.execute(op, 'inventory.move', {
      warehouseCode: 'ALI', fromLocationCode: arroz!.code, toLocationCode: 'S-01-03-01', sku: 'ALI-ARROZ-1K', lotCode: arroz!.lot_code ?? undefined, qty: 1,
    });
    if (ok.status !== 'done') throw new Error(`El movimiento del arroz quedó ${ok.status}`);
    expect((ok.result as { ruleWarnings?: string[] }).ruleWarnings ?? []).toEqual([]);
    expect(await ledgerMatchesBalances(sql)).toBe(true);
  }, 60_000);
});
