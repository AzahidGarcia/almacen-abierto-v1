// Carga un escenario de escala como demo, en su propia organización:
//
//   pnpm seed:escala tienda            tienda de conveniencia (4,000 artículos, dos personas)
//   pnpm seed:escala plaza             plaza comercial (50 inquilinos con muelle compartido)
//   pnpm seed:escala almacen           centro de distribución (50,000 artículos, 20,000 ubicaciones, 50 operadores)
//   pnpm seed:escala tienda -- --ci    versión chica (la de las pruebas)
//   pnpm seed:escala tienda -- --dia   además corre un día de operación
//
// Todo pasa por comandos (nada de SQL que escriba). Las contraseñas se
// muestran una sola vez y se piden cambiar al entrar.
import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';
import { createSql } from '../db/client.js';
import { migrate } from '../db/migrate.js';
import { createServices } from '../modules/index.js';
import { bootstrapOrganization } from '../modules/security.js';
import { loadUserActor } from '../security/actors.js';
import { TAMANOS, diaInquilino, diaTienda, operadoresSurten, pedidosAlmacen, seedAlmacen, seedPlaza, seedTienda, ejecutor, type Escala } from '../demo/escalas.js';

const ORGS: Record<Escala, { code: string; name: string }> = {
  tienda: { code: 'TIENDA', name: 'Demo: tienda de conveniencia' },
  plaza: { code: 'PLAZA', name: 'Demo: plaza comercial' },
  almacen: { code: 'CEDIS', name: 'Demo: centro de distribución' },
};

const { values, positionals } = parseArgs({ allowPositionals: true, options: { ci: { type: 'boolean', default: false }, dia: { type: 'boolean', default: false } } });

async function main() {
  const escala = positionals[0] as Escala;
  if (!ORGS[escala]) throw new Error('Uso: pnpm seed:escala tienda|plaza|almacen [-- --ci] [-- --dia]');
  const tam = values.ci ? 'ci' : 'completo';
  const ownerSql = createSql(process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL);
  const sql = createSql(process.env.DATABASE_URL);
  try {
    await migrate(ownerSql, () => {});
    const [exists] = await sql`SELECT 1 FROM wms.organization WHERE code = ${ORGS[escala].code}`;
    if (exists) throw new Error(`Ya existe la organización ${ORGS[escala].code}: este escenario ya se cargó en esta base.`);
    const adminPassword = process.env.DEMO_ADMIN_PASSWORD ?? `${randomBytes(9).toString('base64url')}-Escala1`;
    const adminUsername = `admin_${escala}`;
    const { adminUserId } = await bootstrapOrganization(ownerSql, {
      orgCode: ORGS[escala].code, orgName: ORGS[escala].name, adminUsername, adminPassword, adminName: 'Administración',
    });
    const services = createServices(sql);
    const admin = (await loadUserActor(sql, adminUserId))!;
    // La demo no exige MFA para probar rápido; en producción déjalo encendido.
    await ejecutor(services)(admin, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: [] });
    const t0 = performance.now();
    const log = (m: string) => console.log(`  ${((performance.now() - t0) / 1000).toFixed(1)} s  ${m}`);
    let passwords: Record<string, string>;
    console.log(`Cargando ${escala} (${tam})…`);
    if (escala === 'tienda') {
      const s = await seedTienda(services, admin, TAMANOS.tienda[tam]);
      log('tienda montada');
      if (values.dia) log(`día de operación: ${JSON.stringify(await diaTienda(services, s, TAMANOS.tienda[tam]))}`);
      passwords = s.passwords;
    } else if (escala === 'plaza') {
      const s = await seedPlaza(services, admin, TAMANOS.plaza[tam]);
      log(`plaza montada con ${s.inquilinos.length} inquilinos`);
      if (values.dia) {
        await Promise.all(s.inquilinos.map((inq) => diaInquilino(services, s, inq, TAMANOS.plaza[tam])));
        log('día de operación de todos los inquilinos');
      }
      passwords = s.passwords;
    } else {
      const s = await seedAlmacen(services, admin, TAMANOS.almacen[tam], 'CDA', log);
      if (values.dia) {
        const run = ejecutor(services, s.admin);
        const pedidos = await pedidosAlmacen(services, s, TAMANOS.almacen[tam]);
        const ola = await run<{ waveId: string }>(s.supervisor, 'wave.plan', { warehouseCode: s.wh, stagingLocationCode: 'EMB-01', orderNumbers: pedidos, maxOrders: 5000 });
        await run(s.supervisor, 'wave.release', { waveId: ola.waveId });
        log(`ola surtida: ${JSON.stringify(await operadoresSurten(services, s))}`);
      }
      passwords = s.passwords;
    }
    console.log(`\nListo. Usuarios (guarda las contraseñas; no se vuelven a mostrar):\n  ${adminUsername}: ${adminPassword}`);
    const nombres = Object.keys(passwords);
    for (const u of nombres.slice(0, 12)) console.log(`  ${u}: ${passwords[u]}`);
    if (nombres.length > 12) console.log(`  …y ${nombres.length - 12} usuarios más (pídele a ${adminUsername} que les asigne contraseña).`);
  } finally {
    await sql.end();
    await ownerSql.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
