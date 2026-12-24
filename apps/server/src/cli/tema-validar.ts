// Revisa un paquete de tema antes de cargarlo en la app.
// Uso (desde la raíz del repositorio):
//   pnpm tema:validar docs/temas/radical.json
// Sale con código 1 si hay errores (el paquete se rechazaría). Los avisos no
// impiden usarlo, pero conviene leerlos. Reglas: docs/manuales/temas.md.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { validarPaqueteTema } from '../core/theme-package.js';

const archivos = process.argv.slice(2).filter((a) => a !== '--');
if (!archivos.length) {
  console.error('Uso: pnpm tema:validar <archivo.json> [otro.json ...]');
  process.exit(2);
}
// pnpm corre el script dentro de apps/server: las rutas se leen desde donde lo llamaste.
const desde = process.env.INIT_CWD ?? process.cwd();
let fallo = false;
for (const archivo of archivos) {
  const ruta = path.resolve(desde, archivo);
  let datos: unknown;
  try {
    datos = JSON.parse(readFileSync(ruta, 'utf8'));
  } catch (e) {
    console.log(`FALLA ${archivo}: no se pudo leer como JSON (${(e as Error).message}).`);
    fallo = true;
    continue;
  }
  const r = validarPaqueteTema(datos);
  console.log(`${r.ok ? 'OK   ' : 'FALLA'} ${archivo}${r.paquete ? ` («${r.paquete.nombre}»)` : ''}`);
  for (const e of r.errores) console.log(`  error: ${e}`);
  for (const a of r.avisos) console.log(`  aviso: ${a}`);
  if (!r.ok) fallo = true;
}
process.exit(fallo ? 1 : 0);
