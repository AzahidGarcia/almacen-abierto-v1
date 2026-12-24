// Crea la organización y el primer administrador desde la consola.
// Es la forma recomendada de instalar: no expone nada en la web.
//
//   pnpm org:create -- --org MIEMPRESA --name "Mi Empresa" --admin admin --admin-name "Ana Admin"
//
// La contraseña se pide por la terminal (o por la variable ADMIN_PASSWORD).
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { createSql } from '../db/client.js';
import { migrate } from '../db/migrate.js';
import { bootstrapOrganization } from '../modules/security.js';

const { values } = parseArgs({
  options: {
    org: { type: 'string' }, name: { type: 'string' }, admin: { type: 'string', default: 'admin' },
    'admin-name': { type: 'string', default: 'Administración' },
  },
});

async function main() {
  if (!values.org || !values.name) throw new Error('Uso: --org CODIGO --name "Nombre" [--admin usuario] [--admin-name "Nombre"]');
  let password = process.env.ADMIN_PASSWORD;
  if (!password) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    password = await rl.question('Contraseña del administrador (mínimo 10 caracteres): ');
    rl.close();
  }
  const sql = createSql(process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL);
  await migrate(sql, () => {});
  const out = await bootstrapOrganization(sql, {
    orgCode: values.org, orgName: values.name, adminUsername: values.admin!, adminPassword: password, adminName: values['admin-name']!,
  });
  await sql.end();
  console.log(`Organización creada (${out.orgId}). Entra con el usuario "${values.admin}".`);
  console.log('Al entrar, activa el segundo factor (MFA): el rol admin lo exige por defecto.');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
