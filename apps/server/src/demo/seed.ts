// Carga una organización de demostración con cinco almacenes (uno por nicho),
// usuarios por rol e inventario inicial. Se corre con: pnpm db:seed
//
// Todo pasa por los mismos comandos que usa la app (nada de SQL directo), así
// la demo también prueba que los comandos alcanzan para montar una operación.
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { chmodSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createSql, type Sql } from '../db/client.js';
import { migrate } from '../db/migrate.js';
import { createServices, type Services } from '../modules/index.js';
import { bootstrapOrganization } from '../modules/security.js';
import { loadUserActor } from '../security/actors.js';
import type { Actor } from '../core/types.js';
import { MONTACARGAS_DEMO, NICHES, NORMAS_SEGURIDAD_DEMO, type Niche } from './niches.js';

export interface SeedResult { orgId: string; admin: Actor; passwords: Record<string, string> }

const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (days: number) => new Date(Date.now() + days * 86400000);

async function exec(services: Services, actor: Actor, name: string, input: unknown) {
  const out = await services.bus.execute(actor, name, input);
  if (out.status !== 'done') throw new Error(`${name} quedó ${out.status}`);
  return out.result as Record<string, any>;  
}

export async function seedNiche(services: Services, admin: Actor, n: Niche) {
  const run = (name: string, input: unknown) => exec(services, admin, name, input);
  await run('owner.create', { code: n.ownerCode, name: n.ownerName });
  for (const o of n.extraOwners ?? []) await run('owner.create', o);
  await run('warehouse.create', { code: n.code, name: n.name });
  for (const [code, name, kind, role] of [['DOCK', 'Andenes', 'dock', 'receiving'], ['QA', 'Cuarentena', 'quarantine', 'quarantine'], ['SHIP', 'Embarque', 'staging', 'staging']] as const) {
    await run('zone.create', { warehouseCode: n.code, code, name, kind });
    await run('location.create', { warehouseCode: n.code, zoneCode: code, code: `${code}-01`, role });
  }
  await run('location.create', { warehouseCode: n.code, zoneCode: 'DOCK', code: 'DEV-01', role: 'returns' });
  for (const z of n.zones) {
    await run('zone.create', { warehouseCode: n.code, code: z.code, name: z.name, kind: z.kind });
    await run('location.generate', { warehouseCode: n.code, zoneCode: z.code, role: z.role ?? 'storage', aisles: z.aisles, racks: z.racks, levels: z.levels, positions: z.positions });
    if (z.rack) await capturarRacks(run, n.code, z);
  }
  for (const c of n.classes ?? []) {
    await run('item_class.create', { code: `${n.code}-${c.code}`, name: c.name });
    for (const [key, value] of Object.entries(c.settings ?? {})) await run('setting.set', { key, scopeKind: 'item_class', scopeCode: `${n.code}-${c.code}`, value });
  }
  for (const [key, value] of Object.entries(n.settings ?? {})) await run('setting.set', { key, scopeKind: 'warehouse', scopeCode: n.code, value });
  for (const c of n.customers) await run('partner.create', { kind: 'customer', code: `${n.code}-${c.replace(/\W+/g, '').toUpperCase().slice(0, 20)}`, name: c });
  for (const it of n.items) {
    const owner = it.sku.startsWith('ECO-GORRA') ? 'MARCA2' : n.ownerCode;
    await run('item.create', {
      sku: it.sku, description: it.description, ownerCode: owner, itemClassCode: it.cls ? `${n.code}-${it.cls}` : undefined,
      lotControlled: !!it.lot, expiryControlled: !!it.expiry, serialControlled: !!it.serial,
      barcodes: [`750${String(Math.abs(hash(it.sku))).padStart(10, '0').slice(0, 10)}`],
      uoms: it.caseQty ? [{ uom: 'CJA', factor: it.caseQty }] : [],
      weightKg: it.weightKg, lengthCm: it.dims[0], widthCm: it.dims[1], heightCm: it.dims[2],
    });
  }
  // Inventario inicial con un lote de migración (validado y aplicado, como en la vida real).
  const locs = await services.sql<{ code: string; level: string | null; zone: string }[]>`
    SELECT l.code, l.level, z.code AS zone FROM wms.location l JOIN wms.warehouse w ON w.id = l.warehouse_id JOIN wms.zone z ON z.id = l.zone_id
    WHERE w.code = ${n.code} AND l.role IN ('storage','pick') ORDER BY l.pick_sequence, l.code`;
  // Lo pesado empieza donde las normas de la demo lo permiten: en el rack (si
  // el almacén tiene) y del nivel 2 hacia abajo. El inventario inicial tiene
  // que cumplir las normas, igual que en una migración real.
  const maxLevel = Number(NORMAS_SEGURIDAD_DEMO['location.heavy_max_level']);
  const heavyKg = Number(NORMAS_SEGURIDAD_DEMO['location.heavy_item_kg']);
  const rackZones = n.zones.filter((z) => z.rack).map((z) => z.code);
  const lowLocs = locs.filter((l) => l.level != null && Number(l.level) <= maxLevel && (!rackZones.length || rackZones.includes(l.zone)));
  const inputs: Record<string, unknown>[] = [];
  n.items.forEach((it, i) => {
    const qtyPerLoc = it.initialQty ?? (it.serial ? 1 : Math.max(20, it.demand * 15));
    const copies = it.serial ? 6 : 2;
    const choices = it.weightKg >= heavyKg ? lowLocs : locs;
    for (let k = 0; k < copies; k += 1) {
      const loc = choices[(i * 3 + k) % choices.length]!.code;
      inputs.push({
        warehouseCode: n.code, locationCode: loc, sku: it.sku, qty: qtyPerLoc,
        ownerCode: it.sku.startsWith('ECO-GORRA') ? 'MARCA2' : n.ownerCode,
        ...(it.lot ? { lotCode: `L${n.code}${i}${k}`, expiryDate: iso(addDays(Math.round((it.shelfDays ?? 365) * (k === 0 ? 0.4 : 0.9)))) } : {}),
        ...(it.serial ? { serial: `${it.sku}-S${String(k + 1).padStart(4, '0')}` } : {}),
      });
    }
  });
  return inputs;
}

/**
 * Da de alta cada bahía de una zona de rack con la placa del fabricante
 * (rack.create liga las ubicaciones que ya generó location.generate y les pone
 * altura desde el piso, medidas y peso máximo) y captura la placa del
 * montacargas que trabaja la zona. Es lo que haría un administrador al
 * arrancar (manual de administración, 2.11).
 */
async function capturarRacks(run: (name: string, input: unknown) => Promise<Record<string, any>>, warehouseCode: string, z: Niche['zones'][number]) {
  const plate = z.rack!;
  for (const aisle of z.aisles) {
    // El pasillo con su ancho y el equipo que circula (un retráctil necesita unos 2.7 m).
    await run('aisle.set', { warehouseCode, code: aisle, zoneCode: z.code, widthM: 3, equipment: 'reach_truck' });
    for (let bay = 1; bay <= z.racks; bay += 1) {
      await run('rack.create', {
        warehouseCode, zoneCode: z.code, aisleCode: aisle, code: String(bay).padStart(2, '0'), rackType: 'selective',
        heightCm: plate.heightCm, widthCm: plate.widthCm, depthCm: plate.depthCm, levels: z.levels, positionsPerLevel: z.positions,
        levelLoadsKg: plate.levelLoadsKg, frameLoadKg: plate.frameLoadKg,
        manufacturer: 'Rack de la demo', plateReference: `DEMO-${warehouseCode}-${aisle}${String(bay).padStart(2, '0')}`,
        role: z.role === 'pick' ? 'pick' : 'storage',
      });
    }
  }
  await run('setting.set', { key: 'location.max_unit_kg_by_height', scopeKind: 'zone', scopeCode: z.code, warehouseCode, value: MONTACARGAS_DEMO });
}

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0;
  return h;
}

/** Corre los trabajos en segundo plano hasta vaciar la cola (validar y aplicar lotes). */
export async function drain(services: Services) {
  const { runOneJob } = await import('../worker.js');
  while (await runOneJob(services)) { /* sigue */ }
}

export async function seedDemo(sql: Sql, owner: Sql = sql): Promise<SeedResult> {
  const services = createServices(sql);
  const passwords: Record<string, string> = {};
  const pw = () => `${randomBytes(9).toString('base64url')}-Demo1`;
  passwords.admin = process.env.DEMO_ADMIN_PASSWORD ?? pw();
  const { orgId, adminUserId } = await bootstrapOrganization(owner, {
    orgCode: 'DEMO', orgName: 'Demo almacen-abierto', adminUsername: 'admin', adminPassword: passwords.admin, adminName: 'Administración',
    ownerCode: 'DEMO', ownerName: 'Demo',
  });
  const admin = (await loadUserActor(sql, adminUserId))!;
  // Normas de seguridad por ubicación: de fábrica vienen apagadas; la demo las
  // enciende para toda la organización antes de cargar nada, así el
  // inventario inicial también se revisa contra ellas.
  for (const [key, value] of Object.entries(NORMAS_SEGURIDAD_DEMO)) await exec(services, admin, 'setting.set', { key, scopeKind: 'org', value });
  const all: Record<string, unknown>[] = [];
  for (const n of NICHES) all.push(...(await seedNiche(services, admin, n)));
  // Un supervisor aprueba (nadie aprueba lo suyo) y un operador por almacén.
  passwords.supervisor = pw();
  await exec(services, admin, 'user.create', { username: 'supervisor', displayName: 'Supervisión', password: passwords.supervisor, roles: ['supervisor'], allWarehouses: true });
  const sup = (await loadUserActor(sql, (await sql<{ id: string }[]>`SELECT id FROM wms.app_user WHERE username = 'supervisor'`)[0]!.id))!;
  for (const n of NICHES) {
    passwords[`op_${n.code.toLowerCase()}`] = pw();
    await exec(services, admin, 'user.create', { username: `op_${n.code.toLowerCase()}`, displayName: `Operación ${n.code}`, password: passwords[`op_${n.code.toLowerCase()}`], roles: ['operator'], warehouseCodes: [n.code], allWarehouses: false });
  }
  passwords.auditor = pw();
  await exec(services, admin, 'user.create', { username: 'auditor', displayName: 'Auditoría', password: passwords.auditor, roles: ['auditor'], allWarehouses: true });

  const batch = await exec(services, admin, 'import.create', { command: 'inventory.load', inputs: all, fileName: 'inventario-inicial-demo.csv' });
  await drain(services);
  const apply = await services.bus.execute(admin, 'import.apply', { batchId: batch.batchId });
  if (apply.status === 'pending_approval') await exec(services, sup, 'approval.decide', { approvalId: apply.approvalId, decision: 'approve', note: 'Carga inicial de la demo' });
  await drain(services);
  // La demo no exige MFA para que se pueda probar rápido; en producción déjalo encendido.
  await exec(services, admin, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: [] });
  return { orgId, admin, passwords };
}

// pnpm db:seed
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const ownerSql = createSql(process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL);
  const sql = createSql(process.env.DATABASE_URL);
  migrate(ownerSql)
    .then(() => seedDemo(sql, ownerSql))
    .then((r) => {
      // Para automatizar (capturas de los manuales): con DEMO_SEED_OUTPUT las
      // contraseñas van a un archivo local (600, nunca se sube al repositorio)
      // y no se imprimen; sin ella se muestran una vez en pantalla.
      const archivo = process.env.DEMO_SEED_OUTPUT;
      if (archivo) {
        writeFileSync(archivo, JSON.stringify(r.passwords), { mode: 0o600 });
        chmodSync(archivo, 0o600);
        console.log(`Demo lista. Usuarios: ${Object.keys(r.passwords).join(', ')}. Contraseñas temporales en ${archivo}.`);
      } else {
        console.log('Demo lista. Usuarios y contraseñas (guárdalas; no se vuelven a mostrar):');
        for (const [u, p] of Object.entries(r.passwords)) console.log(`  ${u}: ${p}`);
      }
      console.log('Las contraseñas son temporales: se piden cambiar al entrar.');
    })
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => Promise.all([sql.end(), ownerSql.end()]));
}
