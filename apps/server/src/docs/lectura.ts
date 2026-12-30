// Lectura rápida del proyecto: lo que una persona nueva o un asistente de IA
// lee primero para saber qué vive dónde sin recorrer todo el repositorio.
//
// Genera (con "pnpm docs:generate", nunca a mano):
//   MAPA-DEL-REPO.md   mapa de una pantalla: por dónde empezar, paquetes y carpetas
//   llms.txt           índice de la documentación en formato llmstxt.org
// Y revisa (con "pnpm docs:lectura", lo corre el CI en cada rama):
//   que cada paquete de apps/ tenga un README de una pantalla, que AGENTS.md
//   y CLAUDE.md existan y nombren rutas que existen, que cada documento largo
//   tenga su resumen al inicio y que los dos archivos generados estén al día.
//
// Lo llaman src/cli/docs.ts (generar y revisar) y src/cli/lectura-docs.ts.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

/** Un README de paquete no debe pasar de esto (una pantalla). */
export const MAX_LINEAS_README = 80;
/** AGENTS.md lo lee todo agente en cada tarea: corto. */
export const MAX_LINEAS_AGENTS = 90;
/** Un documento con más líneas que esto necesita su resumen al inicio. */
export const LINEAS_DOC_LARGO = 300;
/** El resumen debe aparecer antes de esta línea. */
export const LINEA_MAX_RESUMEN = 60;
/** Secciones que todo README de paquete trae, en este orden de lectura. */
export const SECCIONES_README = ['Cómo correrlo', 'Archivos de entrada', 'Pruebas', 'Leer más'];
/** Títulos que cuentan como resumen de un documento largo. */
const TITULO_RESUMEN = /^#{2,3}\s+(\d+\.\s+)?(En una pantalla|Resumen)\b/;

// Qué vive en cada carpeta de apps/server/src. Si aparece una carpeta nueva,
// el generador pide su línea aquí (así el mapa no se queda viejo).
const CARPETAS_SERVIDOR: Record<string, string> = {
  'core/': 'El núcleo: bus de comandos (`bus.ts`), registro (`registry.ts`), permisos, configuración multinivel (`config.ts`), inventario y movimientos (`inventory.ts`), reglas y normas de seguridad de ubicación (`location-rules.ts`, `location-safety.ts`), auditoría.',
  'modules/': 'Un archivo por área (entradas, surtido, conteos, diseñador, chatbot…); cada uno registra sus comandos y consultas. Se arman en `modules/index.ts`.',
  'local/': 'Personalizaciones de quien instala (capa `local`): ganchos antes y después de un comando sin tocar el núcleo.',
  'http/': 'API HTTP (Hono): `POST /api/commands/:nombre`, `POST /api/queries/:nombre`, equipos, chatbot y seguridad (CSP).',
  'db/': 'Conexión, migrador y `migrations/` (SQL numerado; nunca se edita uno publicado).',
  'cli/': 'Scripts de `pnpm`: generar y revisar docs, bench, semillas, ambientes, costo de lectura.',
  'docs/': 'Generadores de la documentación (MAPA, openapi, referencia, flujos RF, procesos, este mapa y llms.txt).',
  'demo/': 'Semillas de la demo y de los nichos (`pnpm db:seed`, `pnpm seed:nicho`) y el simulador.',
  'integrations/': 'Mapeo declarativo JSON → comando, EDI X12 y lectura de Excel.',
  'devices/': 'Apoyo de equipos externos: espera larga de órdenes, EPC RFID (SGTIN-96) y voz.',
  'entorno/': 'Paquete de configuración entre ambientes (exportar, comparar, aplicar) y anonimizar copias.',
  'obs/': 'Observabilidad: logs JSON, código de rastreo, métricas y envío OTLP.',
  'security/': 'Actores (personas, llaves de API, equipos) y criptografía (scrypt, TOTP, HMAC).',
  'labels/': 'Etiquetas: ZPL, Code 128 y simulador de impresora.',
  'analytics/': 'Estadística clásica: pronóstico de demanda y valores raros.',
  'idiomas/': 'Traductor del servidor: idioma de cada petición, catálogos `<idioma>.json` y traducción al responder de lo que se guardó en español.',
};

// Carpetas de docs/ y qué hay en cada una (mismo trato que arriba).
const CARPETAS_DOCS: Record<string, string> = {
  'manuales/': 'Manuales de usuario, administración y técnico (estándar y por nicho), más chatbot, diseñador, ambientes, temas, equipos y buenas prácticas.',
  'procesos/': 'Research de cada proceso de almacén: variantes, excepciones, fuentes y matriz de brechas.',
  'referencia/': 'GENERADA: comandos, ajustes, permisos, eventos, base de datos, flujos RF y procesos.',
  'adr/': 'Decisiones de arquitectura con su porqué.',
  'temas/': 'Paquetes de tema de ejemplo (JSON) para cambiar la apariencia.',
};

/**
 * Idiomas con carpeta propia en docs/ (docs/en/manuales/…, docs/ja/referencia/…).
 * Son los mismos de scripts/idiomas/lib.mjs (IDIOMAS). Una traducción copia la
 * forma del original, así que no se le aplican las reglas de lectura en español
 * (resumen "## En una pantalla"); sus enlaces, tablas y diagramas sí se revisan.
 */
export const IDIOMAS_DOCS = ['en', 'zh-CN', 'ja', 'pt-BR', 'de'] as const;
/** Nombre de cada idioma en español, para el mapa. */
const NOMBRE_IDIOMA: Record<(typeof IDIOMAS_DOCS)[number], string> = {
  en: 'inglés', 'zh-CN': 'chino simplificado', ja: 'japonés', 'pt-BR': 'portugués de Brasil', de: 'alemán',
};
for (const i of IDIOMAS_DOCS) {
  CARPETAS_DOCS[`${i}/`] = `Traducción al ${NOMBRE_IDIOMA[i]} (\`${i}\`): los manuales ya traducidos y la referencia generada desde el catálogo del servidor en ese idioma.`;
}

/**
 * Enlaces de una página generada en español (docs/referencia/…) para su copia
 * en otro idioma (docs/<idioma>/referencia/…): lo de la referencia se queda en
 * la referencia de ese idioma; lo demás va a la traducción si ya existe y el
 * enlace no lleva ancla (los títulos traducidos tienen otras anclas); si no,
 * al original en español.
 */
export function enlacesParaIdioma(texto: string, original: string, idioma: string, raiz: string): string {
  const destino = original.replace(/^docs\//, `docs/${idioma}/`);
  const desde = path.posix.dirname(destino);
  return texto.replace(/\]\(([^)\s#]*)(#[^)\s]*)?\)/g, (todo, ruta: string, ancla = '') => {
    if (!ruta || /^[a-z]+:/i.test(ruta)) return todo; // ancla en la misma página o enlace externo
    const objetivo = path.posix.normalize(path.posix.join(path.posix.dirname(original), ruta));
    const traducido = objetivo.startsWith('docs/') ? objetivo.replace(/^docs\//, `docs/${idioma}/`) : null;
    const usar = objetivo.startsWith('docs/referencia/') || (traducido && !ancla && existsSync(path.join(raiz, traducido))) ? traducido! : objetivo;
    return `](${path.posix.relative(desde, usar)}${ancla})`;
  });
}

/** ¿El archivo (relativo a la raíz) es una traducción? docs/<idioma>/… o README.<idioma>.md */
export function esTraduccion(rel: string): boolean {
  const r = rel.split(path.sep).join('/');
  return IDIOMAS_DOCS.some((i) => r.startsWith(`docs/${i}/`) || r === `README.${i}.md`);
}

// "Por dónde empezar": pregunta frecuente → archivo. Las rutas se revisan con docs:enlaces.
const RUTAS_RAPIDAS: [string, string][] = [
  ['Usar el sistema en piso o supervisar', '[manual de usuario](docs/manuales/usuario/estandar.md)'],
  ['Configurar almacenes, reglas y usuarios', '[manual de administración](docs/manuales/administracion/estandar.md)'],
  ['Instalarlo', '[README, instalar](README.md#instalar-sin-programar-docker-compose) y [OPERACION.md](docs/OPERACION.md)'],
  ['Programar o pedirle un cambio a una IA', '[AGENTS.md](AGENTS.md) (reglas, comandos y a qué archivo ir)'],
  ['Saber cómo corre un comando', '`apps/server/src/core/bus.ts` y [manual técnico 3](docs/manuales/tecnico/estandar.md#3-el-bus-de-comandos)'],
  ['Saber dónde se valida una ubicación', '`apps/server/src/core/location-rules.ts` y `apps/server/src/core/location-safety.ts`'],
  ['Agregar un flujo RF', '`BASE_FLOWS` en `apps/server/src/modules/ui.ts` y [manual técnico 17.2](docs/manuales/tecnico/estandar.md#172-un-flujo-rf)'],
  ['Conectar un equipo', '[conectar un equipo](docs/manuales/equipos/conectar-un-equipo.md) (sin ser técnico) o [apps/gateway](apps/gateway/README.md)'],
  ['Correr las pruebas', '[apps/server/README.md](apps/server/README.md#pruebas) y [AGENTS.md](AGENTS.md#comandos)'],
  ['Entender el modo terminal (pistolas VT100/VT220)', '[apps/terminal/README.md](apps/terminal/README.md)'],
  ['Saber cuánto cuesta leer esto', '[docs/lectura.md](docs/lectura.md) (`pnpm docs:costo`)'],
];

/** Un paquete de apps/ (o native/) con lo que dice su README. */
export interface Paquete { carpeta: string; titulo: string; descripcion: string; nombre?: string; prueba?: string }

const leer = (f: string) => readFileSync(f, 'utf8');

/** Título (# ...) y primer párrafo de un Markdown, en una línea. */
export function tituloYParrafo(texto: string): { titulo: string; parrafo: string } {
  const lineas = texto.split('\n');
  const i = lineas.findIndex((l) => /^# /.test(l));
  const titulo = i === -1 ? '' : lineas[i]!.slice(2).trim();
  let parrafo = '';
  let enCodigo = false;
  for (let k = i + 1; k < lineas.length; k++) {
    const l = lineas[k]!.trim();
    if (l.startsWith('```')) enCodigo = !enCodigo;
    if (enCodigo || l.startsWith('```')) continue;
    // Se salta lo que no es prosa: títulos, tablas, citas, comentarios, imágenes y listas.
    if (!l) { if (parrafo) break; continue; }
    if (/^(#|\||>|<!--|!\[|<img|<a |[-*] |\d+\. |---)/.test(l)) { if (parrafo) break; continue; }
    parrafo += (parrafo ? ' ' : '') + l;
  }
  return { titulo, parrafo };
}

/**
 * Una línea que describe un documento: el "Qué es:" de su resumen si lo tiene;
 * si no, su título (los títulos de docs/ ya dicen qué trae cada uno). Con
 * `usarParrafo` se toma la primera frase del primer párrafo (README de paquetes).
 */
export function descripcionDe(texto: string, usarParrafo = false): string {
  const quees = /^- \*\*Qué es:\*\*\s*(.+)$/m.exec(texto);
  const { titulo, parrafo } = tituloYParrafo(texto);
  let d = quees ? quees[1]! : usarParrafo ? parrafo : titulo;
  d = d.charAt(0).toUpperCase() + d.slice(1);
  d = d.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*/g, '').trim();
  // Primera frase, sin cortar a media palabra.
  const punto = d.search(/[.?!](\s|$)/);
  if (punto > 0) d = d.slice(0, punto + 1);
  if (d.length > 260) d = `${d.slice(0, 257).replace(/\s+\S*$/, '')}…`;
  return d;
}

/** Paquetes: cada carpeta de apps/ y native/, con título y descripción de su README. */
export function paquetes(raiz: string): Paquete[] {
  const carpetas = [
    ...readdirSync(path.join(raiz, 'apps')).filter((d) => statSync(path.join(raiz, 'apps', d)).isDirectory()).sort().map((d) => `apps/${d}`),
    ...(existsSync(path.join(raiz, 'native')) ? ['native'] : []),
  ];
  return carpetas.map((carpeta) => {
    const readme = path.join(raiz, carpeta, 'README.md');
    const { titulo, parrafo } = existsSync(readme) ? tituloYParrafo(leer(readme)) : { titulo: '', parrafo: '' };
    const pj = path.join(raiz, carpeta, 'package.json');
    const pkg = existsSync(pj) ? (JSON.parse(leer(pj)) as { name?: string; scripts?: Record<string, string> }) : {};
    const prueba = pkg.scripts?.test ? `pnpm --filter ${pkg.name} test` : pkg.scripts?.e2e ? `pnpm --filter ${pkg.name} e2e` : undefined;
    return { carpeta, titulo, descripcion: parrafo, nombre: pkg.name, prueba };
  });
}

/** Subcarpetas directas (con barra al final). */
function subcarpetas(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((d) => statSync(path.join(dir, d)).isDirectory()).sort().map((d) => `${d}/`);
}

/** Problemas que impiden armar el mapa (carpeta sin descripción, paquete sin README). */
export function problemasDelMapa(raiz: string): string[] {
  const p: string[] = [];
  for (const d of subcarpetas(path.join(raiz, 'apps/server/src'))) {
    if (!CARPETAS_SERVIDOR[d]) p.push(`apps/server/src/${d} no tiene su línea en CARPETAS_SERVIDOR (apps/server/src/docs/lectura.ts).`);
  }
  for (const d of subcarpetas(path.join(raiz, 'docs'))) {
    if (d !== 'img/' && !CARPETAS_DOCS[d]) p.push(`docs/${d} no tiene su línea en CARPETAS_DOCS (apps/server/src/docs/lectura.ts).`);
  }
  for (const pq of paquetes(raiz)) if (!pq.descripcion) p.push(`${pq.carpeta} no tiene README.md con título y un párrafo que diga qué hace.`);
  return p;
}

/** MAPA-DEL-REPO.md: una pantalla con qué vive dónde. */
export function buildMapaRepo(raiz: string): string {
  const fila = (cols: string[]) => `| ${cols.join(' | ')} |`;
  const servidor = subcarpetas(path.join(raiz, 'apps/server/src')).filter((d) => CARPETAS_SERVIDOR[d]);
  const docs = subcarpetas(path.join(raiz, 'docs')).filter((d) => CARPETAS_DOCS[d]);
  return [
    '# Mapa del repositorio',
    '',
    '<!-- GENERADO con "pnpm docs:generate" (apps/server/src/docs/lectura.ts) desde los README de cada paquete. No lo edites a mano. -->',
    '',
    'Una pantalla para saber qué vive dónde. Reglas y comandos para programar: [AGENTS.md](AGENTS.md).',
    'Índice de toda la documentación: [llms.txt](llms.txt) (para IA) y [docs/README.md](docs/README.md) (para personas).',
    '',
    '## Por dónde empezar',
    '',
    '| Quiero… | Empieza en |',
    '|---|---|',
    ...RUTAS_RAPIDAS.map(([q, d]) => fila([q, d])),
    '',
    '## Paquetes',
    '',
    '| Carpeta | Qué hace | Pruebas |',
    '|---|---|---|',
    ...paquetes(raiz).map((p) => fila([`[${p.carpeta}](${p.carpeta}/README.md)`, descripcionDe(`# x\n\n${p.descripcion}`, true), p.prueba ? `\`${p.prueba}\`` : '—'])),
    '',
    '## Dentro de apps/server/src',
    '',
    '| Carpeta | Qué vive ahí |',
    '|---|---|',
    '| `index.ts`, `worker.ts` | Arranque: migra, levanta la API y la web; el worker sella auditoría, publica eventos y corre trabajos. |',
    ...servidor.map((d) => fila([`\`${d}\``, CARPETAS_SERVIDOR[d]!])),
    '',
    '## Documentación (docs/)',
    '',
    '| Carpeta | Qué hay |',
    '|---|---|',
    ...docs.map((d) => fila([`\`docs/${d}\``, CARPETAS_DOCS[d]!])),
    '',
    'Generado y que no se edita a mano: `docs/MAPA.md` (todos los comandos), `docs/openapi.json`, `docs/referencia/`,',
    '`docs/CAMBIOS.md`, este mapa y `llms.txt`. Se rehacen con `pnpm docs:generate`.',
    '',
  ].join('\n');
}

/**
 * Todos los .md de docs/ (relativos a la raíz), sin capturas, sin páginas por
 * módulo de la referencia y sin traducciones (llms.txt y los resúmenes son del
 * original en español; las traducciones se listan por carpeta).
 */
function documentos(raiz: string): string[] {
  const lista: string[] = [];
  const recorrer = (dir: string) => {
    for (const n of readdirSync(path.join(raiz, dir)).sort()) {
      const rel = `${dir}/${n}`;
      if (statSync(path.join(raiz, rel)).isDirectory()) {
        if (rel !== 'docs/img' && rel !== 'docs/referencia/comandos' && !esTraduccion(`${rel}/`)) recorrer(rel);
      } else if (n.endsWith('.md')) lista.push(rel);
    }
  };
  recorrer('docs');
  return lista;
}

/** Sección de llms.txt a la que va cada documento ('' = no se lista). */
function seccionDe(f: string): string {
  if (f === 'docs/README.md') return '';
  if (/\/(farmacia|frio|moda|refacciones)\.md$/.test(f)) return 'Optional';
  if (/^docs\/manual-[a-z-]+\.md$/.test(f) || f === 'docs/CAMBIOS.md') return 'Optional';
  if (f.startsWith('docs/adr/')) return 'Optional';
  if (f.startsWith('docs/manuales/')) return 'Manuales';
  if (f.startsWith('docs/procesos/')) return 'Procesos de almacén';
  if (f.startsWith('docs/referencia/') || f === 'docs/MAPA.md') return 'Referencia generada';
  return 'Operación, seguridad y estado';
}

/** llms.txt: índice de la documentación para asistentes de IA (formato llmstxt.org). */
export function buildLlmsTxt(raiz: string): string {
  const linea = (f: string, desc: string) => `- [${f}](${f}): ${desc}`;
  const docDe = (f: string) => descripcionDe(leer(path.join(raiz, f)));
  const secciones = new Map<string, string[]>();
  for (const f of documentos(raiz)) {
    const s = seccionDe(f);
    if (!s) continue;
    const lista = secciones.get(s) ?? [];
    lista.push(linea(f, docDe(f)));
    secciones.set(s, lista);
  }
  // Las páginas por módulo de la referencia se listan juntas, no una por una.
  secciones.get('Referencia generada')?.push(linea('docs/referencia/comandos/README.md', 'Una página por módulo con cada comando y consulta: entrada, permiso, aprobación y errores.'));
  // Las traducciones van por carpeta: el índice de cada documento es el del original.
  const traducciones = IDIOMAS_DOCS.filter((i) => existsSync(path.join(raiz, 'docs', i)));
  if (traducciones.length) {
    const opcional = secciones.get('Optional') ?? [];
    for (const i of traducciones) opcional.push(linea(`docs/${i}/`, `Traducción al ${NOMBRE_IDIOMA[i]}: mismos archivos y rutas que en docs/, con lo ya traducido.`));
    secciones.set('Optional', opcional);
  }
  const orden = ['Manuales', 'Procesos de almacén', 'Operación, seguridad y estado', 'Referencia generada', 'Optional'];
  return [
    '# almacen-abierto',
    '',
    '> WMS libre (Apache-2.0) para recibir, guardar, contar, surtir y embarcar desde cualquier dispositivo. Monorepo pnpm con Node 22: servidor Hono + Postgres, app web React (PWA), modo terminal por SSH para pistolas VT100/VT220 y gateway de equipos.',
    '',
    'Toda escritura es un comando registrado que corre el bus en una sola transacción (permisos, auditoría encadenada, outbox, idempotencia, aprobaciones). El inventario solo cambia con movimientos inmutables y nada se borra. Antes de cambiar código lee AGENTS.md. Este archivo se genera con `pnpm docs:generate`; no lo edites a mano.',
    '',
    '## Empieza aquí',
    '',
    linea('AGENTS.md', 'Reglas que no se rompen, comandos clave y a qué archivo ir para cada tipo de cambio.'),
    linea('MAPA-DEL-REPO.md', 'Una pantalla: por dónde empezar según la tarea, paquetes y carpetas del servidor.'),
    linea('README.md', 'Qué es, para quién, instalación con Docker Compose, requisitos y seguridad.'),
    linea('docs/README.md', 'Índice de toda la documentación para personas.'),
    '',
    '## Paquetes',
    '',
    ...paquetes(raiz).map((p) => linea(`${p.carpeta}/README.md`, descripcionDe(`# x\n\n${p.descripcion}`, true))),
    '',
    ...orden.flatMap((s) => (secciones.get(s)?.length ? [`## ${s}`, '', ...secciones.get(s)!, ''] : [])),
  ].join('\n');
}

/** Rutas escritas entre comillas invertidas que deben existir (desde la raíz o junto al archivo). */
function rutasNombradas(texto: string): string[] {
  const rutas: string[] = [];
  for (const m of texto.matchAll(/`([^`\s<>*]+)`/g)) {
    const r = m[1]!.replace(/[.,;:]+$/, '').replace(/#.*$/, '');
    if (r.includes('/dist/') || r.includes('node_modules')) continue; // se generan al compilar
    // Solo lo que parece ruta del repositorio: con carpeta y que empiece en una carpeta conocida.
    if (/^(apps|docs|scripts|native|docker|\.github)\//.test(r) || /^(src|test|examples|bench|tests|ui|src-tauri)\//.test(r)) rutas.push(r);
  }
  return rutas;
}

/** Todo lo que revisa "pnpm docs:lectura". Regresa la lista de problemas (vacía = en orden). */
export function problemasDeLectura(raiz: string): string[] {
  const p: string[] = [...problemasDelMapa(raiz)];
  const existe = (f: string) => existsSync(path.join(raiz, f));

  // 1. Un README de una pantalla por paquete, con las secciones de siempre.
  for (const pq of paquetes(raiz).filter((x) => x.carpeta.startsWith('apps/'))) {
    const f = `${pq.carpeta}/README.md`;
    if (!existe(f)) continue; // ya lo reportó problemasDelMapa
    const texto = leer(path.join(raiz, f));
    const n = texto.trimEnd().split('\n').length;
    if (n > MAX_LINEAS_README) p.push(`${f} tiene ${n} líneas; un README de paquete es de una pantalla (máximo ${MAX_LINEAS_README}). Mueve el detalle a docs/ y enlázalo.`);
    for (const s of SECCIONES_README) {
      if (!new RegExp(`^## ${s}\\b`, 'm').test(texto)) p.push(`${f} no tiene la sección "## ${s}".`);
    }
    for (const r of rutasNombradas(texto)) {
      if (!existe(r) && !existe(`${pq.carpeta}/${r}`)) p.push(`${f} nombra \`${r}\`, que no existe.`);
    }
  }

  // 2. AGENTS.md corto y CLAUDE.md que lo importa; las rutas que nombran existen.
  if (!existe('AGENTS.md')) p.push('Falta AGENTS.md en la raíz.');
  else {
    const texto = leer(path.join(raiz, 'AGENTS.md'));
    const n = texto.trimEnd().split('\n').length;
    if (n > MAX_LINEAS_AGENTS) p.push(`AGENTS.md tiene ${n} líneas; todo agente lo lee en cada tarea (máximo ${MAX_LINEAS_AGENTS}).`);
    for (const r of rutasNombradas(texto)) if (!existe(r)) p.push(`AGENTS.md nombra \`${r}\`, que no existe.`);
  }
  if (!existe('CLAUDE.md')) p.push('Falta CLAUDE.md en la raíz.');
  else {
    const texto = leer(path.join(raiz, 'CLAUDE.md'));
    if (!/^@AGENTS\.md\s*$/m.test(texto)) p.push('CLAUDE.md debe importar AGENTS.md con una línea "@AGENTS.md".');
    for (const r of rutasNombradas(texto)) if (!existe(r)) p.push(`CLAUDE.md nombra \`${r}\`, que no existe.`);
  }

  // 3. Los dos archivos generados existen, están al día y sus enlaces llevan a algo.
  for (const [f, hacer] of [['MAPA-DEL-REPO.md', buildMapaRepo], ['llms.txt', buildLlmsTxt]] as const) {
    if (!existe(f)) { p.push(`Falta ${f}. Corre "pnpm docs:generate".`); continue; }
    const texto = leer(path.join(raiz, f));
    if (texto !== hacer(raiz)) p.push(`${f} está desactualizado. Corre "pnpm docs:generate" y súbelo.`);
    for (const m of texto.matchAll(/\]\(([^)#\s]+)(#[^)]*)?\)/g)) {
      if (!/^[a-z]+:/i.test(m[1]!) && !existe(m[1]!)) p.push(`${f} enlaza ${m[1]}, que no existe.`);
    }
  }

  // 4. Documentos largos con su resumen al inicio.
  for (const f of ['README.md', ...documentos(raiz)]) {
    if (/^docs\/(referencia\/|MAPA\.md$|CAMBIOS\.md$)/.test(f)) continue; // generados
    const lineas = leer(path.join(raiz, f)).split('\n');
    if (lineas.length <= LINEAS_DOC_LARGO) continue;
    if (!lineas.slice(0, LINEA_MAX_RESUMEN).some((l) => TITULO_RESUMEN.test(l))) {
      p.push(`${f} tiene ${lineas.length} líneas y no trae "## En una pantalla" (o "## Resumen") en sus primeras ${LINEA_MAX_RESUMEN} líneas.`);
    }
  }
  return p;
}
