// Completa un almacén ya sembrado para que todas las pantallas tengan datos
// (lo usan las capturas de los manuales). Ver src/demo/pantallas.ts.
//
//   pnpm demo:pantallas -- --almacen ALI --admin admin --supervisor supervisor --operador op_ali
//
// Se corre una sola vez por almacén: los códigos que crea (PTA-01, TAR-ALI-001...)
// no se repiten, así que una segunda corrida se detiene en el primero.
import { parseArgs } from 'node:util';
import { createSql } from '../db/client.js';
import { createServices } from '../modules/index.js';
import { loadUserActor } from '../security/actors.js';
import { completarPantallas } from '../demo/pantallas.js';

// pnpm pasa el "--" tal cual: se quita para que no corte las opciones.
const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: { almacen: { type: 'string' }, admin: { type: 'string' }, supervisor: { type: 'string' }, operador: { type: 'string' } },
});

async function main() {
  const { almacen, admin, supervisor, operador } = values;
  if (!almacen || !admin || !supervisor || !operador) {
    throw new Error('Uso: pnpm demo:pantallas -- --almacen ALI --admin admin --supervisor supervisor --operador op_ali');
  }
  const sql = createSql(process.env.DATABASE_URL);
  try {
    // Busca a cada persona por su usuario (los crea la siembra de la demo o del nicho).
    const actor = async (username: string) => {
      const [u] = await sql<{ id: string }[]>`SELECT id FROM wms.app_user WHERE username = ${username}`;
      if (!u) throw new Error(`No existe el usuario ${username}: corre primero la siembra de la demo.`);
      return (await loadUserActor(sql, u.id))!;
    };
    const hecho = await completarPantallas(createServices(sql), {
      admin: await actor(admin), supervisor: await actor(supervisor), operador: await actor(operador), operadorUsuario: operador,
    }, almacen);
    console.log(`Pantallas de ${almacen} listas: ${JSON.stringify(hecho)}`);
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
