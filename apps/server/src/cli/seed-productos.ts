// Carga el catálogo de productos y tarimas reales (src/demo/productos-reales.ts)
// en su propia organización de demo, y muestra el patrón de tarima de cada
// producto que tiene medidas de caja:
//
//   pnpm seed:productos
//
// Todo pasa por comandos (nada de SQL que escriba). La contraseña del
// administrador se muestra una sola vez y se pide cambiar al entrar.
import { randomBytes } from 'node:crypto';
import { createSql } from '../db/client.js';
import { migrate } from '../db/migrate.js';
import { createServices } from '../modules/index.js';
import { bootstrapOrganization } from '../modules/security.js';
import { loadUserActor } from '../security/actors.js';
import { consulta, ejecutor } from '../demo/escalas.js';
import { cargarProductosReales, PRODUCTOS_REALES, REGLA_CLIENTE_EJEMPLO } from '../demo/productos-reales.js';

const ORG = { code: 'PRODUCTOS', name: 'Demo: productos y tarimas reales' };

async function main() {
  const ownerSql = createSql(process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL);
  const sql = createSql(process.env.DATABASE_URL);
  try {
    await migrate(ownerSql, () => {});
    const [exists] = await sql`SELECT 1 FROM wms.organization WHERE code = ${ORG.code}`;
    if (exists) throw new Error(`Ya existe la organización ${ORG.code}: el catálogo ya se cargó en esta base.`);
    const adminPassword = process.env.DEMO_ADMIN_PASSWORD ?? `${randomBytes(9).toString('base64url')}-Prod1`;
    const { adminUserId } = await bootstrapOrganization(ownerSql, {
      orgCode: ORG.code, orgName: ORG.name, adminUsername: 'admin_productos', adminPassword, adminName: 'Administración',
    });
    const services = createServices(sql);
    const admin = (await loadUserActor(sql, adminUserId))!;
    const run = ejecutor(services);
    const ask = consulta(services);
    await run(admin, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: [] });
    await run(admin, 'warehouse.create', { code: 'CEDIS', name: 'CEDIS de demo' });
    // Altura máxima de tarima cargada en el almacén: 1.60 m con todo y tarima (ejemplo).
    const out = await cargarProductosReales((n, i) => run(admin, n, i), { maxLoadHeightCm: 160 });
    // Cliente con la regla de tarima publicada por un fabricante (48 in sin tarima, 455 kg).
    await run(admin, 'partner.create', { kind: 'customer', code: 'CLI-48IN', name: 'Cliente con tarima de 48 in' });
    await run(admin, 'pallet.rule_set', {
      partnerKind: 'customer', partnerCode: 'CLI-48IN', palletTypeCode: 'GMA-48X40',
      maxHeightCm: Math.round((REGLA_CLIENTE_EJEMPLO.maxLoadHeightExcludingPalletIn * 2.54 + 14) * 10) / 10, maxWeightKg: REGLA_CLIENTE_EJEMPLO.maxWeightKg,
      note: `Ejemplo real: ${REGLA_CLIENTE_EJEMPLO.fuente}`,
    });
    console.log(`Organización ${ORG.code}: ${out.productos.length} productos, ${out.tarimas.length} tipos de tarima, ${out.cajas.length} cajas.`);
    console.log('\nPatrón sobre tarima GMA 48×40 (altura máxima 160 cm):');
    for (const p of PRODUCTOS_REALES) {
      try {
        const pat = await ask<{ ti: number; hi: number; piecesPerPallet: number; heightCm: number; weightKg: number; source: string }>(admin, 'view.pallet_pattern',
          { sku: p.sku, palletTypeCode: 'GMA-48X40', warehouseCode: 'CEDIS' });
        console.log(`  ${p.sku.padEnd(14)} TI ${String(pat.ti).padStart(2)} × HI ${String(pat.hi).padStart(2)} = ${String(pat.piecesPerPallet).padStart(6)} piezas, ` +
          `${pat.heightCm} cm, ${pat.weightKg} kg (${pat.source})`);
      } catch (e) {
        console.log(`  ${p.sku.padEnd(14)} sin patrón: ${(e as Error).message}`);
      }
    }
    console.log('\nDatos que las fuentes no publican (no se inventaron):');
    for (const f of out.faltantes) console.log(`  ${f.sku}: ${f.faltan.join(', ')}`);
    console.log(`\nUsuario: admin_productos  Contraseña temporal: ${adminPassword}`);
  } finally {
    await sql.end();
    await ownerSql.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
