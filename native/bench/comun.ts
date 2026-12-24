// Piezas comunes de la medición y de la prueba de paridad del prototipo.
//
// Se corre con tsx desde apps/server (para que encuentre sus dependencias):
//   cd apps/server && pnpm exec tsx ../../native/bench/medir.ts
//
// Nada de esto se usa en el servidor: crea bases desechables propias.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createSql, type Sql } from '../../apps/server/src/db/client.js';
import { migrate } from '../../apps/server/src/db/migrate.js';
import { createServices, type Services } from '../../apps/server/src/modules/index.js';
import { bootstrapOrganization } from '../../apps/server/src/modules/security.js';
import { loadUserActor } from '../../apps/server/src/security/actors.js';
import type { Actor } from '../../apps/server/src/core/types.js';

export const ADMIN_URL = process.env.TEST_ADMIN_DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/postgres';
/** Base plantilla: se prepara una vez y cada corrida trabaja en una copia idéntica. */
export const BASE_DB = process.env.BENCH_DATABASE_NAME ?? 'almacen_bench_rust';

export const SKUS = 200;
export const PROTO_SQL = readFileSync(fileURLToPath(new URL('../sql/mover_rapido.sql', import.meta.url)), 'utf8');

/** URL de una base con el usuario indicado. */
export function dbUrl(db: string, user?: string, pass?: string) {
  const u = new URL(ADMIN_URL);
  if (user) { u.username = user; u.password = pass ?? ''; }
  u.pathname = `/${db}`;
  return u.toString();
}

/** URL de la aplicación (rol wms_app, con RLS), como la usa el servidor. */
export const appUrl = (db: string) => dbUrl(db, 'wms_app', 'wms_app');

export interface Base { orgId: string; adminUserId: string; locs: string[] }

/**
 * Crea la base plantilla: el mismo almacén del bench del servidor
 * (1,000 ubicaciones, 200 artículos con 100,000 piezas cada uno) más el
 * esquema wms_proto del prototipo.
 */
export async function prepararBase(): Promise<Base> {
  const admin = createSql(ADMIN_URL);
  await admin.unsafe(`DROP DATABASE IF EXISTS ${BASE_DB} WITH (FORCE)`);
  await admin.unsafe(`CREATE DATABASE ${BASE_DB}`);
  const [role] = await admin`SELECT 1 FROM pg_roles WHERE rolname = 'wms_app'`;
  if (!role) await admin.unsafe(`CREATE ROLE wms_app LOGIN PASSWORD 'wms_app'`);
  await admin.end();

  const owner = createSql(dbUrl(BASE_DB));
  await migrate(owner, () => {});
  await owner.unsafe(PROTO_SQL);
  await owner.unsafe('GRANT USAGE ON SCHEMA wms_proto TO wms_app; GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA wms_proto TO wms_app');
  const { adminUserId, orgId } = await bootstrapOrganization(owner, {
    orgCode: 'BENCH', orgName: 'Rendimiento', adminUsername: 'admin', adminPassword: 'bench-password-123', adminName: 'Admin',
  }) as { adminUserId: string; orgId: string };
  const sql = createSql(appUrl(BASE_DB));
  const services = createServices(sql);
  const actor = (await loadUserActor(sql, adminUserId))!;
  const run = async (name: string, input: unknown) => {
    const out = await services.bus.execute(actor, name, input);
    if (out.status !== 'done') throw new Error(`${name} quedó ${out.status}`);
    return out.result;
  };
  for (const key of ['inventory.adjust_approval_threshold_units', 'inventory.adjust_approval_threshold_value',
    'inventory.high_approval_threshold_units', 'inventory.high_approval_threshold_value']) {
    await run('setting.set', { key, scopeKind: 'org', value: 1_000_000_000 });
  }
  await run('warehouse.create', { code: 'B1', name: 'Bench' });
  await run('zone.create', { warehouseCode: 'B1', code: 'STO', name: 'Almacenaje', kind: 'storage' });
  await run('zone.create', { warehouseCode: 'B1', code: 'SHIP', name: 'Embarque', kind: 'staging' });
  await run('location.create', { warehouseCode: 'B1', zoneCode: 'SHIP', code: 'PACK', role: 'staging' });
  await run('location.generate', { warehouseCode: 'B1', zoneCode: 'STO', aisles: ['A', 'B', 'C', 'D'], racks: 10, levels: 5, positions: 5 });
  const locs = (await sql<{ code: string }[]>`SELECT code FROM wms.location WHERE role = 'storage' ORDER BY code`).map((r) => r.code);
  for (let s = 0; s < SKUS; s++) await run('item.create', { sku: `S${s}`, description: `Artículo ${s}` });
  for (let s = 0; s < SKUS; s++) {
    await run('inventory.adjust', { warehouseCode: 'B1', locationCode: locs[s % locs.length], sku: `S${s}`, delta: 100_000, category: 'found', reasonCode: 'BENCH' });
  }
  // Casos fuera de lo común para la prueba de paridad (la medición no los toca):
  // una ubicación con capacidad de 5 piezas, una que no mezcla artículos (ya
  // tiene S0), una bloqueada para entradas y un artículo con lote.
  await run('location.create', { warehouseCode: 'B1', zoneCode: 'STO', code: 'X-CAP', maxUnits: 5 });
  await run('location.create', { warehouseCode: 'B1', zoneCode: 'STO', code: 'X-SOLO', allowMixedItems: false });
  await run('location.create', { warehouseCode: 'B1', zoneCode: 'STO', code: 'X-BLOQ' });
  await run('inventory.adjust', { warehouseCode: 'B1', locationCode: 'X-SOLO', sku: 'S0', delta: 10, category: 'found', reasonCode: 'BENCH' });
  await run('location.lock', { warehouseCode: 'B1', codes: ['X-BLOQ'], direction: 'inbound', reason: 'maintenance' });
  await run('item.create', { sku: 'L1', description: 'Con lote', lotControlled: true });
  await run('inventory.adjust', { warehouseCode: 'B1', locationCode: locs[0], sku: 'L1', lotCode: 'LOTE1', delta: 50, category: 'found', reasonCode: 'BENCH' });
  await sql.end();
  await owner.end();
  return { orgId, adminUserId, locs };
}

/** Copia idéntica de la plantilla (mismos ids y mismas secuencias). */
export async function copiarBase(nombre: string) {
  const admin = createSql(ADMIN_URL);
  await admin.unsafe(`DROP DATABASE IF EXISTS ${nombre} WITH (FORCE)`);
  await admin.unsafe(`CREATE DATABASE ${nombre} TEMPLATE ${BASE_DB}`);
  await admin.end();
}

export async function borrarBase(nombre: string) {
  const admin = createSql(ADMIN_URL);
  await admin.unsafe(`DROP DATABASE IF EXISTS ${nombre} WITH (FORCE)`);
  await admin.end();
}

/** Servicios del servidor (bus, registro) sobre una base, como en producción. */
export async function abrir(db: string, poolSize = 60): Promise<{ sql: Sql; services: Services; actor: Actor }> {
  process.env.DATABASE_POOL_SIZE = String(poolSize);
  const sql = createSql(appUrl(db));
  const services = createServices(sql);
  const [u] = await sql<{ id: string }[]>`SELECT id FROM wms.app_user WHERE username = 'admin'`;
  const actor = (await loadUserActor(sql, u!.id))!;
  return { sql, services, actor };
}

export interface Move { warehouseCode: string; fromLocationCode: string; toLocationCode: string; sku: string; qty: number }

/** La misma mezcla de movimientos que usa apps/server/src/cli/bench.ts. */
export function movimientos(locs: string[], total: number): Move[] {
  return Array.from({ length: total }, (_, k) => {
    const s = k % SKUS;
    return {
      warehouseCode: 'B1', fromLocationCode: locs[s % locs.length]!, toLocationCode: locs[(s + 1 + (k % 7)) % locs.length]!,
      sku: `S${s}`, qty: 1,
    };
  });
}

/**
 * CPU (ms) que han usado los procesos de Postgres que atienden una base.
 * Postgres pone el nombre de la base en el título de cada proceso, así que
 * se suman solo los de esa base (otros agentes usan el mismo servidor).
 * No cuenta procesos compartidos como el escritor de WAL.
 */
export function cpuPostgres(db: string): number {
  const tick = 1000 / 100; // Linux usa 100 ticks por segundo (CLK_TCK)
  let total = 0;
  for (const pid of readdirSync('/proc')) {
    if (!/^\d+$/.test(pid)) continue;
    try {
      const cmd = readFileSync(`/proc/${pid}/cmdline`, 'utf8');
      if (!cmd.startsWith('postgres: ') || !cmd.split(' ').includes(db)) continue;
      const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
      const f = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
      total += (Number(f[11]) + Number(f[12])) * tick; // utime + stime
    } catch { /* el proceso terminó mientras se leía */ }
  }
  return total;
}

/** Percentil sobre una lista de números. */
export const pct = (arr: number[], p: number) => [...arr].sort((a, b) => a - b)[Math.min(arr.length - 1, Math.floor(arr.length * p))]!;

/** Corre funciones con un límite de concurrencia. */
export async function pool<T>(items: T[], limit: number, fn: (x: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: limit }, async () => { while (i < items.length) await fn(items[i++]!); }));
}
