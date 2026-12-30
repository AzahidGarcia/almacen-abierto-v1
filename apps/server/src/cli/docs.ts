// pnpm docs:generate  → reescribe toda la documentación que sale del código
// pnpm docs:check     → falla si algo quedó viejo o si falta una descripción (lo corre el CI)
//
// Qué se genera (nunca se edita a mano):
//   docs/openapi.json, docs/MAPA.md               API y mapa de comandos
//   docs/referencia/comandos/*.md                 una página por módulo
//   docs/referencia/ajustes.md                    catálogo de la configuración multinivel
//   docs/referencia/permisos.md                   permisos y roles por defecto
//   docs/referencia/eventos.md                    eventos de la outbox y contrato de equipos
//   docs/referencia/base-de-datos.md              tablas, columnas y diagramas (necesita Postgres)
//   docs/CAMBIOS.md                               cambios desde los mensajes de commit (necesita git)
//   docs/referencia/flujos-rf.md                  flujos de la pistola con su diagrama (mismo motor que la pistola)
//   docs/referencia/procesos.md                   procesos del sistema de fábrica con su diagrama (diseñador de procesos)
//   MAPA-DEL-REPO.md y llms.txt (en la raíz)      mapa de una pantalla e índice para IA (docs/lectura.ts)
//   tabla de pasos RF y diagramas de cada flujo dentro del manual de usuario (entre marcas)
//   docs/<idioma>/referencia/                     la misma referencia en cada idioma (ver abajo)
//
// Referencia por idioma (docs/en/referencia/, docs/ja/referencia/…): se arma
// con las mismas funciones dentro de conIdioma(), así que sale del catálogo del
// servidor de ese idioma (apps/server/src/idiomas/<idioma>.json). Decisión: si
// ese catálogo está VACÍO no se genera (y si había una, se quita), porque una
// carpeta "en" con todo en español aparentaría una traducción que no existe y
// duplicaría páginas sin aportar nada. Con el catálogo a medias sí se genera:
// lo que falta sale en español, igual que en la app, y cada página lo avisa
// arriba. Los enlaces a otros documentos apuntan a su traducción si ya existe
// (sin ancla) o al original en español (docs/lectura.ts, enlacesParaIdioma).
// Las descripciones de tablas y columnas (comentarios de la base) no se traducen.
//
// La base de datos: se crea una base temporal, se migra, se lee el catálogo y
// se borra. Usa DOCS_ADMIN_DATABASE_URL o TEST_ADMIN_DATABASE_URL (por
// defecto postgres://postgres:postgres@localhost:5432/postgres).
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';
import { createServices } from '../modules/index.js';
import { listSettingDefinitions } from '../core/config.js';
import { buildMapa, buildOpenApi } from '../docs/generate.js';
import { buildRfTable } from '../docs/rf-pasos.js';
import { FLOW_REGIONS, buildFlowRegion, buildFlowsReference, checkFlowRegions } from '../docs/flujos-rf.js';
import { buildProcessesReference } from '../docs/procesos.js';
import { IDIOMAS_DOCS, buildLlmsTxt, buildMapaRepo, enlacesParaIdioma, problemasDelMapa } from '../docs/lectura.js';
import {
  buildCommandPages, buildEvents, buildPermissions, buildSettings, extraPermissions, listSourceFiles, scanEmits,
  validateDescriptions, webhookX12Sets,
} from '../docs/referencia.js';
import { buildDatabase, readCatalog, tableAreas, type Table } from '../docs/base-de-datos.js';
import { IDIOMA_BASE, conIdioma, idiomaActual, t, type Idioma } from '../idiomas/index.js';
import { catalogosDe } from '../idiomas/nucleo.js';
import { buildCambios, commitsUpTo, historyAvailable, revBeforeLastChange } from '../docs/cambios.js';
import { createSql } from '../db/client.js';
import { migrate } from '../db/migrate.js';

const check = process.argv.includes('--check');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const serverSrc = path.join(root, 'apps/server/src');
const rel = (f: string) => path.relative(root, f);

// Para describir el registro no hace falta base de datos.
const services = createServices(null as never);
const meta = services.registry.describe();
const settings = listSettingDefinitions();

/**
 * Reemplaza en un archivo escrito a mano solo el trozo entre dos marcas
 * <!-- nombre:inicio --> y <!-- nombre:fin -->. El resto del manual no se toca.
 */
function withRegion(file: string, name: string, body: string, current?: string): string {
  const text = current ?? readFileSync(file, 'utf8');
  const start = `<!-- ${name}:inicio -->`;
  const end = `<!-- ${name}:fin -->`;
  const a = text.indexOf(start);
  const b = text.indexOf(end);
  if (a === -1 || b === -1 || b < a) throw new Error(`Faltan las marcas ${start} y ${end} en ${rel(file)}.`);
  return `${text.slice(0, a + start.length)}\n${body}${text.slice(b)}`;
}

/** Base temporal migrada: lee el catálogo (tablas y áreas) y la borra al terminar. */
async function databaseCatalog(): Promise<{ tables: Table[]; areas: Map<string, string> }> {
  const adminUrl = process.env.DOCS_ADMIN_DATABASE_URL ?? process.env.TEST_ADMIN_DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/postgres';
  // Nombre propio por proceso para no chocar con otra generación al mismo tiempo.
  const name = process.env.DOCS_DATABASE_NAME ?? `almacen_docs_${process.pid}`;
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error('DOCS_DATABASE_NAME inválido');
  const admin = postgres(adminUrl, { onnotice: () => {}, max: 1 });
  try {
    await admin.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await admin.unsafe(`CREATE DATABASE ${name}`);
  } catch (err) {
    await admin.end();
    throw new Error(`No pude crear la base temporal para documentar las tablas (${(err as Error).message}). ` +
      'Levanta Postgres (por ejemplo "docker compose up -d db") o indica DOCS_ADMIN_DATABASE_URL.');
  }
  const url = new URL(adminUrl);
  url.pathname = `/${name}`;
  const sql = createSql(url.toString(), { max: 1 });
  try {
    await migrate(sql, () => {});
    return { tables: await readCatalog(sql), areas: tableAreas(path.join(serverSrc, 'db/migrations')) };
  } finally {
    await sql.end();
    await admin.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await admin.end();
  }
}

/** Índice de la carpeta docs/referencia (en el idioma en curso). */
function referenciaIndex(): string {
  return [
    `# ${t('Referencia generada')}`,
    '',
    `<!-- ${t('GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día.')} -->`,
    '',
    `> ${t('**Toda esta carpeta se genera desde el código** con `pnpm docs:generate`. No edites nada aquí a mano: en las ramas se reescribe sola en cada push (flujo `.github/workflows/docs.yml`) y en `main` el CI falla si quedó vieja.')}`,
    ...(idiomaActual() === IDIOMA_BASE ? [] : ['>', `> ${t('Traducido con el catálogo del servidor (`apps/server/src/idiomas/`). Lo que aún no tiene traducción sale en español.')}`]),
    '',
    `| ${t('Página')} | ${t('Qué trae')} |`,
    '|---|---|',
    `| [comandos/](comandos/README.md) | ${t('Los {commands} comandos y {queries} consultas, una página por módulo: entrada con tipos y ejemplo, permiso, aprobación, si es destructivo y errores conocidos', { commands: meta.commands.length, queries: meta.queries.length })} |`,
    `| [ajustes.md](ajustes.md) | ${t('Los {n} ajustes de la configuración multinivel: llave, niveles permitidos, valor por defecto y descripción', { n: settings.length })} |`,
    `| [permisos.md](permisos.md) | ${t('Permisos y roles por defecto, con qué rol tiene cada permiso')} |`,
    `| [base-de-datos.md](base-de-datos.md) | ${t('Tablas y columnas de la base migrada, con diagramas entidad-relación por área')} |`,
    `| [eventos.md](eventos.md) | ${t('Eventos de la outbox que llegan a los webhooks y el contrato de equipos externos')} |`,
    `| [flujos-rf.md](flujos-rf.md) | ${t('Flujos de fábrica de la pistola: pantallas, condiciones y diagrama generado con el mismo motor que corre la pistola')} |`,
    `| [procesos.md](procesos.md) | ${t('Procesos del sistema de fábrica (recepción, acomodo, conteo, surtido y embarque…): etapas, disparadores, eventos, qué tiene efecto real y diagrama')} |`,
    '',
    t('También generados, fuera de esta carpeta: [../MAPA.md](../MAPA.md), [../openapi.json](../openapi.json), [../CAMBIOS.md](../CAMBIOS.md) y la tabla de pasos de la pistola del [manual de usuario](../manuales/usuario/estandar.md).'),
    '',
  ].join('\n');
}

/**
 * Todas las páginas de docs/referencia, en el idioma en curso (se llama dentro
 * de conIdioma para cada traducción). Devuelve [ruta relativa a la raíz, contenido].
 */
function referencia(sourceFiles: { file: string; text: string }[], db: { tables: Table[]; areas: Map<string, string> }): [string, string][] {
  const out: [string, string][] = [];
  for (const [name, content] of buildCommandPages(meta, (n) => services.registry.sourceOf(n), serverSrc)) out.push([`docs/referencia/comandos/${name}`, content]);
  out.push(['docs/referencia/ajustes.md', buildSettings(settings)]);
  out.push(['docs/referencia/permisos.md', buildPermissions(meta, extraPermissions(sourceFiles))]);
  const registered = new Set([...meta.commands.map((c) => c.name), ...meta.queries.map((q) => q.name)]);
  const integrations = sourceFiles.find((f) => f.file === 'modules/integrations.ts')?.text ?? '';
  out.push(['docs/referencia/eventos.md', buildEvents(scanEmits(sourceFiles, registered), webhookX12Sets(integrations))]);
  out.push(['docs/referencia/base-de-datos.md', buildDatabase(db.tables, db.areas)]);
  out.push(['docs/referencia/flujos-rf.md', buildFlowsReference()]);
  out.push(['docs/referencia/procesos.md', buildProcessesReference()]);
  out.push(['docs/referencia/README.md', referenciaIndex()]);
  return out;
}

/** ¿El catálogo del servidor en ese idioma trae al menos una traducción? (ver la decisión arriba) */
const catalogoConTextos = (idioma: Idioma): boolean =>
  catalogosDe(idioma).some((c) => Object.values(c).some((v) => (typeof v === 'string' ? v !== '' : Object.values(v).some((x) => x !== ''))));

/** Archivos dentro de una carpeta (recursivo); vacío si no existe. */
function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));
}

async function main() {
  // 1. Antes de generar nada: cada comando, consulta y ajuste debe tener descripción.
  const problems = [...validateDescriptions(meta, settings), ...checkFlowRegions(), ...problemasDelMapa(root)];
  if (problems.length) {
    console.error('Falta documentar lo siguiente (la referencia se arma con estas descripciones):');
    for (const p of problems) console.error(`  - ${p}`);
    process.exitCode = 1;
    return;
  }

  const sourceFiles = listSourceFiles(serverSrc);
  const files: [string, string][] = [];
  const add = (relative: string, content: string) => files.push([path.join(root, relative), content]);

  // 2. Lo que ya existía: API, mapa y la tabla de pasos de la pistola (calculada con el mismo motor).
  add('docs/openapi.json', `${JSON.stringify(buildOpenApi(meta), null, 2)}\n`);
  add('docs/MAPA.md', buildMapa(meta));
  const userManual = path.join(root, 'docs/manuales/usuario/estandar.md');
  // Tabla de pasos y diagrama de cada flujo (mismo motor que la pistola), cada uno entre sus marcas.
  let manualText = withRegion(userManual, 'rf-pasos', buildRfTable());
  for (const [region, ids] of Object.entries(FLOW_REGIONS)) manualText = withRegion(userManual, region, buildFlowRegion(ids), manualText);
  files.push([userManual, manualText]);

  // 3. Referencia (carpeta docs/referencia, toda generada), en español y en cada idioma con catálogo.
  const db = await databaseCatalog();
  for (const [f, content] of referencia(sourceFiles, db)) add(f, content);
  const idiomas = IDIOMAS_DOCS.filter((i) => catalogoConTextos(i));
  for (const idioma of idiomas) {
    for (const [f, content] of conIdioma(idioma, () => referencia(sourceFiles, db))) {
      add(f.replace(/^docs\//, `docs/${idioma}/`), enlacesParaIdioma(content, f, idioma, root));
    }
  }

  // Lectura rápida (raíz): mapa de una pantalla e índice para IA, desde los README de cada paquete.
  add('MAPA-DEL-REPO.md', buildMapaRepo(root));
  add('llms.txt', buildLlmsTxt(root));

  // 4. Cambios desde los commits. Sin historia (copia superficial) no se toca.
  const cambiosFile = path.join(root, 'docs/CAMBIOS.md');
  const history = historyAvailable(root);
  let cambiosAccepted: string[] = [];
  if (history.ok) {
    const fresh = buildCambios(commitsUpTo(root, 'HEAD'));
    files.push([cambiosFile, fresh]);
    // En la revisión también vale la versión hecha antes del último commit que cambió el archivo
    // (ese commit no puede listarse a sí mismo; ver docs/cambios.ts).
    const before = revBeforeLastChange(root, 'docs/CAMBIOS.md');
    cambiosAccepted = [fresh, ...(before.found ? [buildCambios(commitsUpTo(root, before.rev))] : [])];
  } else {
    console.warn(`Aviso: no se revisa ni se reescribe docs/CAMBIOS.md porque ${history.reason}.`);
  }

  // 5. Archivos de docs/referencia (y de cada docs/<idioma>/referencia) que ya no corresponden a nada:
  // un módulo que se quitó, o la referencia de un idioma cuyo catálogo quedó vacío.
  const generated = new Set(files.map(([f]) => f));
  const leftovers = [path.join(root, 'docs/referencia'), ...IDIOMAS_DOCS.map((i) => path.join(root, 'docs', i, 'referencia'))]
    .flatMap((d) => walk(d)).filter((f) => !generated.has(f));

  if (check) {
    const stale = files.filter(([f, c]) => {
      let current: string;
      try { current = readFileSync(f, 'utf8'); } catch { return true; }
      return f === cambiosFile ? !cambiosAccepted.includes(current) : current !== c;
    });
    for (const [f] of stale) console.error(`Desactualizado: ${rel(f)}. Corre "pnpm docs:generate" y súbelo.`);
    for (const f of leftovers) console.error(`Sobra: ${rel(f)} ya no corresponde a ningún módulo. Corre "pnpm docs:generate" (lo quita) y súbelo.`);
    if (stale.length || leftovers.length) process.exitCode = 1;
    else console.log(`Documentación generada al día (${files.length} archivos).`);
  } else {
    for (const [f, c] of files) {
      mkdirSync(path.dirname(f), { recursive: true });
      writeFileSync(f, c);
    }
    for (const f of leftovers) rmSync(f);
    // La referencia de un idioma que quedó sin archivos se quita completa (carpetas vacías incluidas).
    for (const i of IDIOMAS_DOCS) {
      const dir = path.join(root, 'docs', i, 'referencia');
      if (existsSync(dir) && !walk(dir).length) rmSync(dir, { recursive: true });
    }
    console.log(`Listo: ${files.length} archivos de documentación generada${leftovers.length ? ` (se quitaron ${leftovers.length} que sobraban)` : ''}.`);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
