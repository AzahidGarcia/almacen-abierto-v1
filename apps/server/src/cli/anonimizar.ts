// Anonimiza una copia de producción ya restaurada (ver entorno/anonimizar.ts).
//
//   APP_ENV=pruebas MIGRATION_DATABASE_URL=postgres://postgres:...@host/almacen_pruebas \
//   PRUEBAS_ADMIN_PASSWORD='otra-contraseña-larga' \
//   pnpm entorno:anonimizar -- --es-una-copia --conservar-usuario admin
//
// Se niega a correr si APP_ENV es produccion o no está definido, y si no se
// confirma con --es-una-copia. Lo normal es llamarlo desde
// scripts/copiar-produccion-a-pruebas.sh.
import { parseArgs } from 'node:util';
import { createSql } from '../db/client.js';
import { anonimizar } from '../entorno/anonimizar.js';
import { appEnv } from '../core/ambiente.js';

// pnpm pasa el "--" tal cual; se quita para que las opciones se lean bien.
const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    'es-una-copia': { type: 'boolean', default: false },
    'conservar-usuario': { type: 'string' },
    'sin-historial': { type: 'boolean', default: false },
  },
});

async function main() {
  const amb = appEnv();
  if (amb === null || amb === 'produccion') {
    throw new Error('Por seguridad esto no corre en producción ni sin APP_ENV. Define APP_ENV=pruebas (o desarrollo) apuntando a la COPIA.');
  }
  if (!values['es-una-copia']) throw new Error('Confirma que la base es una copia con --es-una-copia. Esto cambia datos sin vuelta atrás.');
  const url = process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
  const sql = createSql(url);
  try {
    const [db] = await sql<{ name: string }[]>`SELECT current_database() AS name`;
    console.error(`Anonimizando la base ${db!.name} (ambiente ${amb})…`);
    const n = await anonimizar(sql, {
      conservarUsuario: values['conservar-usuario'],
      passwordConservado: process.env.PRUEBAS_ADMIN_PASSWORD,
      historial: !values['sin-historial'],
    });
    for (const [k, v] of Object.entries(n)) console.log(`${k}: ${v}`);
    console.log('\nListo. Equipos desactivados, webhooks apagados y accesos de producción invalidados.');
    if (values['conservar-usuario'] && !process.env.PRUEBAS_ADMIN_PASSWORD) {
      console.log(`Ojo: ${values['conservar-usuario']} quedó sin contraseña válida. Define PRUEBAS_ADMIN_PASSWORD y vuelve a correrlo.`);
    }
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
