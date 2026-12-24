// Carga un escenario por nicho en su propia organización, con productos
// reales (marca y presentación públicas), reglas del nicho y un día de
// operación con sus excepciones típicas:
//
//   pnpm seed:nicho farmacia | frio | moda | refacciones
//   pnpm seed:nicho farmacia -- --completo    tamaño grande (más pedidos y ubicaciones)
//   pnpm seed:nicho todos                     los cuatro en una sola organización
//
// Todo pasa por comandos (nada de SQL que escriba). Las contraseñas se
// muestran una sola vez y se piden cambiar al entrar.
import { randomBytes } from 'node:crypto';
import { chmodSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { createSql } from '../db/client.js';
import { migrate } from '../db/migrate.js';
import { createServices } from '../modules/index.js';
import { bootstrapOrganization } from '../modules/security.js';
import { loadUserActor } from '../security/actors.js';
import { ejecutor } from '../demo/escalas.js';
import { catalogoTarimas } from '../demo/nichos/comun.js';
import { NICHOS_DEMO } from '../demo/nichos/index.js';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { completo: { type: 'boolean', default: false } } });

async function main() {
  const nombre = positionals[0] ?? '';
  const nichos = nombre === 'todos' ? Object.values(NICHOS_DEMO) : NICHOS_DEMO[nombre] ? [NICHOS_DEMO[nombre]!] : [];
  if (!nichos.length) throw new Error(`Uso: pnpm seed:nicho ${Object.keys(NICHOS_DEMO).join('|')}|todos [-- --completo]`);
  const orgCode = nombre === 'todos' ? 'NICHOS' : `NICHO-${nombre.toUpperCase()}`;
  const ownerSql = createSql(process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL);
  const sql = createSql(process.env.DATABASE_URL);
  try {
    await migrate(ownerSql, () => {});
    const [exists] = await sql`SELECT 1 FROM wms.organization WHERE code = ${orgCode}`;
    if (exists) throw new Error(`Ya existe la organización ${orgCode}: este escenario ya se cargó en esta base.`);
    const adminPassword = process.env.DEMO_ADMIN_PASSWORD ?? `${randomBytes(9).toString('base64url')}-Nicho1`;
    const adminUsername = `admin_${nombre}`;
    const { adminUserId } = await bootstrapOrganization(ownerSql, {
      orgCode, orgName: `Demo por nicho: ${nombre}`, adminUsername, adminPassword, adminName: 'Administración',
    });
    const services = createServices(sql);
    const admin = (await loadUserActor(sql, adminUserId))!;
    // La demo no exige MFA para probar rápido; en producción déjalo encendido.
    await ejecutor(services)(admin, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: [] });
    await catalogoTarimas(services, admin);
    const passwords: Record<string, string> = { [adminUsername]: adminPassword };
    for (const n of nichos) {
      console.log(`\n${n.nombre}: ${n.descripcion}`);
      const s = await n.montar(services, admin, values.completo ? 'completo' : 'ci');
      const st = await n.dia(services, s as never, 1);
      const { mensajes, ...cuentas } = st;
      console.log(`  día de operación: ${JSON.stringify(cuentas)}`);
      for (const m of mensajes) console.log(`  excepción atendida: ${m}`);
      Object.assign(passwords, s.passwords);
    }
    // Para automatizar (capturas de los manuales): con DEMO_SEED_OUTPUT las
    // contraseñas van a un archivo local que solo lee su dueño (600) y no salen
    // en la bitácora; sin ella se muestran una vez en pantalla.
    const archivo = process.env.DEMO_SEED_OUTPUT;
    if (archivo) {
      writeFileSync(archivo, JSON.stringify(passwords), { mode: 0o600 });
      chmodSync(archivo, 0o600); // por si el archivo ya existía con otros permisos
      console.log(`\nListo. Usuarios: ${Object.keys(passwords).join(', ')}. Contraseñas temporales en ${archivo}.`);
    } else {
      console.log('\nListo. Usuarios (guarda las contraseñas; no se vuelven a mostrar):');
      for (const [u, p] of Object.entries(passwords)) console.log(`  ${u}: ${p}`);
    }
  } finally {
    await sql.end();
    await ownerSql.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
