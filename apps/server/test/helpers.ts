// Utilidades de prueba: crean una base limpia con migraciones, un rol de
// aplicación SIN permiso de borrar y una organización de prueba.
import postgres from 'postgres';
import { createSql, type Sql } from '../src/db/client.js';
import { migrate } from '../src/db/migrate.js';
import { createServices, type Services } from '../src/modules/index.js';
import { bootstrapOrganization } from '../src/modules/security.js';
import { loadUserActor } from '../src/security/actors.js';
import type { Actor } from '../src/core/types.js';

const ADMIN_URL = process.env.TEST_ADMIN_DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/postgres';
const DB_NAME = process.env.TEST_DATABASE_NAME ?? 'almacen_test';

function urlFor(user: string, password: string) {
  const u = new URL(ADMIN_URL);
  u.username = user;
  u.password = password;
  u.pathname = `/${DB_NAME}`;
  return u.toString();
}

export interface TestEnv {
  owner: Sql;          // dueño del esquema (como las migraciones)
  sql: Sql;            // rol de la aplicación (sin DELETE)
  services: Services;
  orgId: string;
  admin: Actor;
  close: () => Promise<void>;
}

export async function createTestEnv(): Promise<TestEnv> {
  const admin = postgres(ADMIN_URL, { onnotice: () => {} });
  await admin.unsafe(`DROP DATABASE IF EXISTS ${DB_NAME} WITH (FORCE)`);
  await admin.unsafe(`CREATE DATABASE ${DB_NAME}`);
  const [role] = await admin`SELECT 1 FROM pg_roles WHERE rolname = 'wms_app'`;
  if (!role) await admin.unsafe(`CREATE ROLE wms_app LOGIN PASSWORD 'wms_app'`);
  await admin.end();

  const owner = createSql(urlFor(new URL(ADMIN_URL).username, decodeURIComponent(new URL(ADMIN_URL).password)));
  await migrate(owner, () => {});
  const sql = createSql(urlFor('wms_app', 'wms_app'));
  const services = createServices(sql);
  const { orgId, adminUserId } = await bootstrapOrganization(owner, {
    orgCode: 'DEMO', orgName: 'Demo', adminUsername: 'admin', adminPassword: 'admin-password-123', adminName: 'Admin',
  });
  const adminActor = (await loadUserActor(sql, adminUserId))!;
  return {
    owner, sql, services, orgId, admin: adminActor,
    close: async () => {
      await sql.end();
      await owner.end();
    },
  };
}

/** Ejecuta un comando y devuelve el resultado; falla si quedó pendiente. */
export async function run<T = any>(env: TestEnv, actor: Actor, name: string, input: unknown, opts = {}): Promise<T> {
  const out = await env.services.bus.execute(actor, name, input, opts);
  if (out.status !== 'done') throw new Error(`Se esperaba done y llegó ${out.status}: ${JSON.stringify(out)}`);
  return out.result as T;
}

/** Otra organización en la misma base (para pruebas que necesitan empezar en blanco). */
export async function otherOrg(env: TestEnv, code: string): Promise<Actor> {
  const { adminUserId } = await bootstrapOrganization(env.owner, {
    orgCode: code, orgName: code, adminUsername: `admin_${code.toLowerCase()}`, adminPassword: 'admin-password-123', adminName: 'Admin',
  });
  return (await loadUserActor(env.sql, adminUserId))!;
}

/** Crea un usuario con roles y devuelve su actor. */
export async function makeUser(env: TestEnv, username: string, roles: string[], scope: { warehouseCodes?: string[]; allWarehouses?: boolean } = { allWarehouses: true }): Promise<Actor> {
  const res = await run<{ id: string }>(env, env.admin, 'user.create', {
    username, displayName: username, password: 'password-1234', roles,
    warehouseCodes: scope.warehouseCodes ?? [], allWarehouses: scope.allWarehouses ?? false, mustChangePassword: false,
  });
  return (await loadUserActor(env.sql, res.id))!;
}

/** Almacén básico de prueba: zonas, ubicaciones de recepción, embarque y racks. */
export async function basicWarehouse(env: TestEnv, code = 'WH1') {
  const a = env.admin;
  await run(env, a, 'warehouse.create', { code, name: `Almacén ${code}` });
  await run(env, a, 'zone.create', { warehouseCode: code, code: 'DOCK', name: 'Andenes', kind: 'dock' });
  await run(env, a, 'zone.create', { warehouseCode: code, code: 'STO', name: 'Almacenaje', kind: 'storage' });
  await run(env, a, 'zone.create', { warehouseCode: code, code: 'SHIP', name: 'Embarque', kind: 'staging' });
  await run(env, a, 'location.create', { warehouseCode: code, zoneCode: 'DOCK', code: 'REC-01', role: 'receiving' });
  await run(env, a, 'location.create', { warehouseCode: code, zoneCode: 'SHIP', code: 'SHP-01', role: 'shipping' });
  await run(env, a, 'location.create', { warehouseCode: code, zoneCode: 'SHIP', code: 'PACK-01', role: 'staging' });
  await run(env, a, 'location.generate', { warehouseCode: code, zoneCode: 'STO', aisles: ['A', 'B'], racks: 2, levels: 2, positions: 2 });
  return code;
}

/** Suma de movimientos por ubicación/artículo/lote/estado: debe igualar los saldos. */
export async function ledgerMatchesBalances(sql: Sql): Promise<boolean> {
  const rows = await sql`
    WITH ledger AS (
      SELECT to_location_id AS location_id, item_id, owner_id, lot_id, serial, to_lpn_id AS lpn_id, to_status AS status, qty
        FROM wms.inventory_movement WHERE to_location_id IS NOT NULL
      UNION ALL
      SELECT from_location_id, item_id, owner_id, lot_id, serial, from_lpn_id, from_status, -qty
        FROM wms.inventory_movement WHERE from_location_id IS NOT NULL
    ), sums AS (
      SELECT location_id, item_id, owner_id, lot_id, serial, lpn_id, status, sum(qty) AS qty
      FROM ledger GROUP BY 1,2,3,4,5,6,7
    )
    SELECT 1 FROM sums s FULL JOIN wms.inventory_balance b
      ON b.location_id = s.location_id AND b.item_id = s.item_id AND b.owner_id = s.owner_id
     AND b.lot_id IS NOT DISTINCT FROM s.lot_id AND b.serial IS NOT DISTINCT FROM s.serial
     AND b.lpn_id IS NOT DISTINCT FROM s.lpn_id AND b.status = s.status
    WHERE coalesce(s.qty, 0) <> coalesce(b.qty, 0)`;
  return rows.length === 0;
}

/** Ejecuta una consulta de solo lectura con los permisos del actor. */
export async function query<T = any>(env: TestEnv, actor: Actor, name: string, input: unknown = {}): Promise<T> {
  const { runQuery } = await import('../src/core/queries.js');
  return (await runQuery(env.sql, env.services.registry, actor, name, input)) as T;
}
