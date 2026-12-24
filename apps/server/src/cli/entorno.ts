// Mover configuración entre ambientes (pruebas, desarrollo, producción...).
//
//   pnpm entorno:exportar -- --org MIEMPRESA --salida config/paquete.json
//   pnpm entorno:comparar config/paquete.json -- --reporte comparacion.md
//   pnpm entorno:aplicar  config/paquete.json -- --usuario admin
//
// Cada comando trabaja contra la base de DATABASE_URL (el ambiente donde
// corre). Exportar en el origen y comparar/aplicar en el destino.
//
// Opciones:
//   --org CODIGO            organización (si la base tiene solo una, no hace falta)
//   --usuario NOMBRE        quién aplica: sus permisos y su nombre quedan en la auditoría (por defecto admin)
//   --secciones a,b         solo esas secciones al exportar (ver docs/manuales/ambientes.md)
//   --salida ARCHIVO        dónde guardar el paquete (exportar); sin esto, a la pantalla
//   --reporte ARCHIVO       guarda el reporte en Markdown además de mostrarlo
//   --json ARCHIVO          guarda el reporte completo en JSON (para CI)
//   --archivar-sobrantes    archiva lo que solo existe en el destino (por defecto solo se avisa)
//   --si                    aplica sin preguntar (para CI); sin esto pregunta antes
//   --falla-si-conflictos   termina con código 2 si hay conflictos (para CI)
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { createSql, type Sql } from '../db/client.js';
import { createServices } from '../modules/index.js';
import { loadUserActor } from '../security/actors.js';
import { aplicar, comparar, exportar, informeEnTexto, leerPaquete, type Informe } from '../entorno/paquete.js';
import { AMBIENTES, appEnv } from '../core/ambiente.js';

// pnpm pasa el "--" tal cual; se quita para que las opciones se lean bien en cualquier orden.
const { values, positionals } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  allowPositionals: true,
  options: {
    org: { type: 'string' }, usuario: { type: 'string', default: 'admin' }, secciones: { type: 'string' },
    salida: { type: 'string' }, reporte: { type: 'string' }, json: { type: 'string' },
    'archivar-sobrantes': { type: 'boolean', default: false }, si: { type: 'boolean', default: false },
    'falla-si-conflictos': { type: 'boolean', default: false },
  },
});

/** id de la organización por código; si no se da y solo hay una, esa. */
async function orgId(sql: Sql): Promise<string> {
  const orgs = await sql<{ id: string; code: string }[]>`SELECT id, code FROM wms.organization ORDER BY code`;
  if (values.org) {
    const o = orgs.find((x) => x.code === values.org);
    if (!o) throw new Error(`No existe la organización ${values.org}. Hay: ${orgs.map((x) => x.code).join(', ') || 'ninguna'}.`);
    return o.id;
  }
  if (orgs.length !== 1) throw new Error(`Indica la organización con --org (hay ${orgs.length}: ${orgs.map((x) => x.code).join(', ')}).`);
  return orgs[0]!.id;
}

/** pnpm corre el script dentro de apps/server: las rutas se toman desde donde se escribió el comando. */
const ruta = (p: string) => resolve(process.env.INIT_CWD ?? process.cwd(), p);

function guardarReporte(inf: Informe) {
  const texto = informeEnTexto(inf);
  console.log(texto);
  if (values.reporte) writeFileSync(ruta(values.reporte), `${texto}\n`);
  if (values.json) writeFileSync(ruta(values.json), `${JSON.stringify(inf, null, 2)}\n`);
}

async function main() {
  const accion = positionals[0];
  const sql = createSql(process.env.DATABASE_URL);
  try {
    const org = await orgId(sql);
    if (accion === 'exportar') {
      const p = await exportar(sql, org, { secciones: values.secciones?.split(',').map((s) => s.trim()).filter(Boolean) });
      const texto = `${JSON.stringify(p, null, 2)}\n`;
      if (values.salida) {
        writeFileSync(ruta(values.salida), texto);
        const cuenta = Object.entries(p.secciones).map(([k, v]) => `${k}: ${v.length}`).join(', ');
        console.error(`Paquete guardado en ${values.salida} (${cuenta}).`);
      } else process.stdout.write(texto);
      return;
    }
    if (accion !== 'comparar' && accion !== 'aplicar') throw new Error('Uso: entorno exportar | comparar ARCHIVO | aplicar ARCHIVO (ver docs/manuales/ambientes.md)');
    const archivo = positionals[1];
    if (!archivo) throw new Error(`Indica el archivo: pnpm entorno:${accion} ruta/al/paquete.json`);
    const paquete = leerPaquete(JSON.parse(readFileSync(ruta(archivo), 'utf8')));
    const [u] = await sql<{ id: string }[]>`SELECT id FROM wms.app_user WHERE org_id = ${org} AND username = ${values.usuario!} AND archived_at IS NULL`;
    const actor = u ? await loadUserActor(sql, u.id) : null;
    if (!actor) throw new Error(`No existe el usuario ${values.usuario} en esta organización. Usa --usuario con alguien que tenga los permisos.`);
    const services = createServices(sql);
    const amb = appEnv();
    console.error(`Destino: ${amb ? AMBIENTES[amb].label : 'ambiente sin marca (define APP_ENV)'}. Quien aplica: ${actor.displayName}.`);

    // Siempre se compara y se ensaya primero (dryRun): no se guarda nada.
    const informe = await comparar(services, actor, paquete, { archivarSobrantes: values['archivar-sobrantes'] });
    if (accion === 'comparar' || !informe.resumen.comandos) {
      guardarReporte(informe);
      if (accion === 'aplicar') console.error('No hay nada que aplicar: el destino ya está igual.');
      if (values['falla-si-conflictos'] && informe.resumen.conflictos) process.exitCode = 2;
      return;
    }
    console.log(informeEnTexto(informe));
    if (!values.si) {
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      const resp = await rl.question(`\n¿Aplicar ${informe.resumen.comandos} comandos en ${amb ? AMBIENTES[amb].label : 'este ambiente'}? Escribe "si" para continuar: `);
      rl.close();
      if (resp.trim().toLowerCase() !== 'si' && resp.trim().toLowerCase() !== 'sí') {
        console.error('No se aplicó nada.');
        return;
      }
    }
    const final = await aplicar(services, actor, paquete, { archivarSobrantes: values['archivar-sobrantes'] });
    guardarReporte(final);
    if (final.error) process.exitCode = 1;
    else if (values['falla-si-conflictos'] && final.resumen.conflictos) process.exitCode = 2;
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
