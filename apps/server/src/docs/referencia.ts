// Referencia generada desde el código (carpeta docs/referencia/):
//  - comandos/<módulo>.md: cada comando y consulta con su entrada, permiso,
//    aprobación, si es destructivo y los errores que se ven en su código;
//  - ajustes.md: el catálogo de la configuración multinivel;
//  - permisos.md: permisos y roles por defecto;
//  - eventos.md: eventos de la outbox (webhooks) y el contrato de equipos.
// La base de datos (base-de-datos.ts) y los cambios (cambios.ts) van aparte.
//
// Todo es texto armado con funciones sencillas: si cambia un comando, un
// ajuste o un rol, `pnpm docs:generate` reescribe estas páginas y el CI
// (`pnpm docs:check`) falla si alguien olvidó hacerlo.
//
// Los textos pasan por t(): docs:generate arma también docs/<idioma>/referencia/
// con el catálogo del servidor de ese idioma (ver cli/docs.ts). Cada párrafo es
// una sola frase del catálogo, en un renglón.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { DEVICE_KINDS, DEVICE_PROTOCOLS, DeviceCommand, DeviceEvent } from '@almacen/device-contract';
import type { Registry } from '../core/registry.js';
import { hasPermission } from '../core/authz.js';
import { scopeAllowed, type ScopeKind, type SettingDefinition } from '../core/config.js';
import { PROCESS_GROUPS } from '../modules/admin.js';
import { DEFAULT_ROLES } from '../modules/security.js';
import { IDIOMA_BASE, idiomaActual, m, t } from '../idiomas/index.js';

type Described = ReturnType<Registry['describe']>;
type Entry = (Described['commands'][number] | Described['queries'][number]) & { kind: 'comando' | 'consulta' };
type Schema = Record<string, any>;

// ---------------------------------------------------------------------
// Utilidades de Markdown
// ---------------------------------------------------------------------

/** Aviso que llevan todas las páginas generadas (arriba de todo). */
export function aviso(fuente: string): string {
  return [
    `<!-- ${t('GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día.')} -->`,
    '',
    `> ${t('**Generado desde el código** ({fuente}) con `pnpm docs:generate`. No lo edites a mano: se reescribe solo y el CI falla si queda viejo.', { fuente })}`,
    // En otro idioma se dice de dónde sale la traducción y qué pasa con lo que falta.
    ...(idiomaActual() === IDIOMA_BASE ? [] : ['>', `> ${t('Traducido con el catálogo del servidor (`apps/server/src/idiomas/`). Lo que aún no tiene traducción sale en español.')}`]),
    '',
  ].join('\n');
}

/** Encabezado corto (flujos y procesos): el comentario de siempre y, en otro idioma, la nota de la traducción. */
export function avisoCorto(): string[] {
  const nota = idiomaActual() === IDIOMA_BASE ? [] : [`> ${t('Traducido con el catálogo del servidor (`apps/server/src/idiomas/`). Lo que aún no tiene traducción sale en español.')}`, ''];
  return [`<!-- ${t('GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día.')} -->`, '', ...nota];
}

/** Texto seguro dentro de una celda de tabla: sin saltos de línea ni barras sueltas. */
export function cell(text: unknown): string {
  return String(text ?? '').replace(/\r?\n/g, ' ').replace(/\|/g, '\\|').trim();
}

/** Valor corto en código para una celda (por ejemplo un valor por defecto). */
function codeCell(value: unknown, max = 80): string {
  let text = JSON.stringify(value);
  if (text === undefined) return '';
  if (text.length > max) text = `${text.slice(0, max - 1)}…`;
  return `\`${cell(text).replace(/`/g, "'")}\``;
}

// ---------------------------------------------------------------------
// Validación: cada comando, consulta y ajuste necesita descripción
// ---------------------------------------------------------------------

/**
 * Lista lo que falta describir. Una descripción cuenta si tiene al menos 10
 * letras y no es solo el nombre repetido. Los mensajes van en español porque
 * los lee quien agregó el comando o el ajuste.
 */
export function validateDescriptions(meta: Described, settings: SettingDefinition[]): string[] {
  const problems: string[] = [];
  const weak = (name: string, text: string | undefined) => {
    const t = (text ?? '').trim();
    return t.length < 10 || t.toLowerCase() === name.toLowerCase();
  };
  for (const c of meta.commands) {
    if (weak(c.name, c.description)) problems.push(`El comando "${c.name}" no tiene descripción (o es muy corta). Escribe en "description" qué hace, en lenguaje claro.`);
  }
  for (const q of meta.queries) {
    if (weak(q.name, q.description)) problems.push(`La consulta "${q.name}" no tiene descripción (o es muy corta). Escribe en "description" qué devuelve.`);
  }
  for (const s of settings) {
    if (weak(s.key, s.description)) problems.push(`El ajuste "${s.key}" no tiene descripción (o es muy corta). Escribe en "description" para qué sirve y qué pasa con cada valor.`);
    if (!s.label?.trim()) problems.push(`El ajuste "${s.key}" no tiene nombre visible ("label").`);
  }
  return problems;
}

// ---------------------------------------------------------------------
// Esquemas de entrada: tabla de campos y ejemplo
// ---------------------------------------------------------------------

/** Tipo legible de un esquema JSON, con sus límites (por ejemplo "texto, 1 a 64 caracteres"). */
export function typeLabel(s: Schema): string {
  if (!s || typeof s !== 'object') return t('cualquiera', undefined, 'tipo de dato');
  if ('const' in s) return t('exactamente {value}', { value: JSON.stringify(s.const) });
  if (Array.isArray(s.enum)) return t('uno de: {values}', { values: s.enum.map((v: unknown) => `\`${String(v)}\``).join(', ') });
  const o = ` ${t('o', undefined, 'entre dos tipos de dato')} `;
  const alt = s.anyOf ?? s.oneOf;
  if (Array.isArray(alt)) return alt.map((a: Schema) => typeLabel(a)).filter((x, i, all) => all.indexOf(x) === i).join(o);
  const names: Record<string, string> = {
    string: t('texto', undefined, 'tipo de dato'), number: t('número', undefined, 'tipo de dato'), integer: t('entero', undefined, 'tipo de dato'),
    boolean: t('sí/no', undefined, 'tipo de dato'), array: t('lista', undefined, 'tipo de dato'), object: t('objeto', undefined, 'tipo de dato'),
    null: t('vacío (null)', undefined, 'tipo de dato'),
  };
  const any = t('cualquiera', undefined, 'tipo de dato');
  const type = Array.isArray(s.type) ? s.type.map((x: string) => names[x] ?? x).join(o) : names[s.type] ?? any;
  const extra: string[] = [];
  if (s.format) extra.push(t('formato {format}', { format: s.format }));
  if (s.minLength !== undefined && s.maxLength !== undefined) extra.push(t('{min} a {max} caracteres', { min: s.minLength, max: s.maxLength }));
  else if (s.maxLength !== undefined) extra.push(t('hasta {max} caracteres', { max: s.maxLength }));
  else if (s.minLength !== undefined) extra.push(t('al menos {min} caracteres', { min: s.minLength }));
  // Los límites "sin límite" de zod (el entero más grande de JavaScript) no se muestran.
  const big = Number.MAX_SAFE_INTEGER;
  if (s.minimum !== undefined && s.minimum !== -big) extra.push(`≥ ${s.minimum}`);
  if (s.exclusiveMinimum !== undefined) extra.push(`> ${s.exclusiveMinimum}`);
  if (s.maximum !== undefined && s.maximum !== big) extra.push(`≤ ${s.maximum}`);
  if (s.exclusiveMaximum !== undefined) extra.push(`< ${s.exclusiveMaximum}`);
  if (s.minItems !== undefined) extra.push(t('mínimo {n}', { n: s.minItems }));
  if (s.maxItems !== undefined) extra.push(t('máximo {n}', { n: s.maxItems }));
  if (s.pattern && !s.format) extra.push(t('patrón {pattern}', { pattern: `\`${s.pattern}\`` })); // con formato (uuid, fecha) el patrón sobra
  if (s.type === 'array' && s.items) {
    const inner = s.items.type === 'object' ? t('objetos', undefined, 'tipo de dato') : typeLabel(s.items);
    return `${t('lista de {inner}', { inner })}${extra.length ? ` (${extra.join(', ')})` : ''}`;
  }
  return extra.length ? `${type} (${extra.join(', ')})` : type;
}

interface FieldRow { path: string; type: string; required: boolean; description: string; def?: unknown }

/** Aplana las propiedades de un objeto: `lineas[].sku`, `destino.zona`... (hasta 4 niveles). */
export function fieldRows(s: Schema, prefix = '', depth = 0): FieldRow[] {
  const rows: FieldRow[] = [];
  const props: Record<string, Schema> = s?.properties ?? {};
  const required = new Set<string>(s?.required ?? []);
  for (const [key, prop] of Object.entries(props)) {
    const p = `${prefix}${key}`;
    rows.push({ path: p, type: typeLabel(prop), required: required.has(key), description: prop.description ?? '', def: prop.default });
    if (depth >= 3) continue;
    if (prop.type === 'object' && prop.properties) rows.push(...fieldRows(prop, `${p}.`, depth + 1));
    if (prop.type === 'array' && prop.items?.type === 'object') rows.push(...fieldRows(prop.items, `${p}[].`, depth + 1));
  }
  return rows;
}

/** Valores de ejemplo según el nombre del campo, para que el ejemplo se parezca a un almacén. */
const HINTS: [RegExp, string][] = [
  [/^warehouseCode$/i, 'CEDIS'],
  [/^to.*location(Code)?$/i, 'B-02-03-1'],
  [/location(Code)?$/i, 'A-01-01-1'],
  [/^sku$|Sku$/, 'SKU-001'],
  [/^lotCode$|lot$/i, 'L2026-01'],
  [/serial/i, 'SN-0001'],
  [/ownerCode$/i, 'PROPIO'],
  [/lpn(Code)?$/i, 'LPN000001'],
  [/zoneCode$/i, 'RACK'],
  [/(order|asn|receipt|load|rma|rtv)Number$/i, 'DOC-1001'],
  [/username$/i, 'operador1'],
  [/note|reason|comment/i, 'Nota de ejemplo'],
  [/name$/i, 'Nombre de ejemplo'],
  [/code$/i, 'CODIGO-1'],
];

/** Un ejemplo mínimo que cumple el esquema (solo los campos obligatorios). */
export function exampleFor(s: Schema, key = '', depth = 0): unknown {
  if (!s || typeof s !== 'object' || depth > 5) return null;
  if (s.default !== undefined) return s.default;
  if ('const' in s) return s.const;
  if (Array.isArray(s.enum)) return s.enum[0];
  const alt = s.anyOf ?? s.oneOf;
  if (Array.isArray(alt)) return exampleFor(alt.find((a: Schema) => a.type !== 'null') ?? alt[0], key, depth + 1);
  const type = Array.isArray(s.type) ? s.type.find((t: string) => t !== 'null') : s.type;
  switch (type) {
    case 'string': return exampleString(s, key);
    case 'number':
    case 'integer': {
      if (s.minimum !== undefined) return Math.max(s.minimum, Math.min(1, s.maximum ?? 1));
      if (s.exclusiveMinimum !== undefined) return s.exclusiveMinimum + 1;
      return 1;
    }
    case 'boolean': return false;
    case 'array': return [exampleFor(s.items ?? {}, key, depth + 1)];
    case 'object': {
      const out: Record<string, unknown> = {};
      for (const k of s.required ?? []) out[k] = exampleFor(s.properties?.[k] ?? {}, k, depth + 1);
      return out;
    }
    default: return null;
  }
}

function exampleString(s: Schema, key: string): string {
  const byFormat: Record<string, string> = {
    'date-time': '2026-01-15T08:00:00Z', date: '2026-01-15', time: '08:00:00', uuid: '1b4e28ba-2fa1-41d2-883f-0016d3cca427',
    email: 'persona@ejemplo.com', uri: 'https://ejemplo.com/aviso', url: 'https://ejemplo.com/aviso',
  };
  if (s.format && byFormat[s.format]) return byFormat[s.format]!;
  const hint = HINTS.find(([re]) => re.test(key))?.[1] ?? 'texto';
  // Si el campo tiene patrón, se prueba con candidatos hasta que alguno lo cumpla.
  const candidates = [hint, hint.toLowerCase(), 'codigo-1', 'CODIGO_1', 'a', '1', 'A1'];
  let pick = hint;
  if (s.pattern) {
    try {
      const re = new RegExp(s.pattern as string);
      pick = candidates.find((c) => re.test(c)) ?? hint;
    } catch { /* patrón que JavaScript no entiende: se deja la pista */ }
  }
  if (s.maxLength !== undefined && pick.length > s.maxLength) pick = pick.slice(0, s.maxLength);
  return pick;
}

// ---------------------------------------------------------------------
// Errores conocidos: se leen del archivo que registró el comando
// ---------------------------------------------------------------------

export interface KnownError { code: string; message: string }

/**
 * Busca en el código del comando (desde su `name: '...'` hasta el siguiente
 * comando del mismo archivo) los errores que lanza con mensaje fijo:
 * invalid(...), conflict(...), notFound(...), forbidden(...) y new AppError(...).
 * Lo que va entre ${...} se muestra como "…". No ve los errores de funciones
 * de ayuda en otros archivos: por eso la página dice "puede haber otros".
 */
export function extractErrors(source: string, name: string, namesInFile: string[]): KnownError[] {
  const start = source.indexOf(`name: '${name}'`);
  if (start === -1) return [];
  let end = source.length;
  for (const other of namesInFile) {
    if (other === name) continue;
    const at = source.indexOf(`name: '${other}'`);
    if (at > start && at < end) end = at;
  }
  const body = source.slice(start, end);
  const found: KnownError[] = [];
  // El mensaje se traduce (t) al idioma de la página que se está armando; lo
  // que cambia en cada caso, ${...} o {variable}, se muestra como "…".
  const add = (code: string, raw: string) => {
    const key = raw.replace(/\\(['`"])/g, '$1').replace(/\s+/g, ' ').trim();
    const message = t(key).replace(/\$\{[^}]*\}|\{\w+\}/g, '…');
    if (message && !found.some((f) => f.code === code && f.message === message)) found.push({ code, message });
  };
  // invalid('…'), invalid(t('…')), missing(t('No encontré …')) y el antiguo notFound('el recibo').
  const helper = /\b(invalid|conflict|notFound|missing|forbidden)\(\s*(?:t\(\s*)?(['`])((?:\\.|(?!\2)[^\\])*?)\2/g;
  for (const m of body.matchAll(helper)) {
    const fn = m[1]!;
    if (fn === 'notFound') add('not_found', `No encontré ${m[3]}.`);
    else add(fn === 'missing' ? 'not_found' : fn, m[3]!);
  }
  for (const m of body.matchAll(/new AppError\(\s*'([a-z_]+)',\s*(?:t\(\s*)?(['`])((?:\\.|(?!\2)[^\\])*?)\2/g)) add(m[1]!, m[3]!);
  return found;
}

const ERROR_STATUS: Record<string, string> = { invalid: '422', conflict: '409', not_found: '404', forbidden: '403' };

// ---------------------------------------------------------------------
// Páginas de comandos por módulo
// ---------------------------------------------------------------------

/** Nombre visible de cada archivo de módulos (se traduce al armar la página); si falta, se usa el nombre del archivo. */
const MODULE_TITLES: Record<string, string> = {
  accessibility: m('Accesibilidad'), admin: m('Administración: campos, roles y reportes'), analytics: m('Análisis e indicadores'),
  billing: m('Cobro 3PL'), containers: m('Contenedores: LPN, cajas y tarimas'), counts: m('Conteos'), devices: m('Equipos externos'),
  imports: m('Carga masiva (Excel y CSV)'), inbound: m('Entradas: avisos y recepción'), 'inbound-putaway': m('Acomodo'),
  'inbound-quality': m('Calidad en entradas'), integrations: m('Integraciones, EDI y webhooks'), inventory: m('Inventario'),
  'inventory-control': m('Control de inventario: retenciones, ajustes y traspasos'), labor: m('Labor'), loads: m('Carga de camión'),
  locations: m('Ubicaciones'), outbound: m('Salidas: pedidos y olas'), packing: m('Empaque y embarque'), patio: m('Patio'),
  picking: m('Surtido'), reglas: m('Reglas de almacenaje'), replenish: m('Reabasto'), reports: m('Reportes guardados'),
  returns: m('Devoluciones y RTV'), rules: m('Reglas propias'), security: m('Seguridad: usuarios, roles, llaves y aprobaciones'),
  setup: m('Configuración base: almacenes, artículos y ajustes'), tasks: m('Tareas de piso'), transfers: m('Traspasos'),
  ui: m('Pantallas y pistola RF'), vas: m('Kits y servicios de valor agregado'), 'view-prefs': m('Vistas personalizadas'),
  yard: m('Andenes y citas'), ai: m('Asistente de IA'),
};

/** Archivo de página para un archivo fuente: "modules/inbound-putaway.ts" → "inbound-putaway". */
export function pageSlug(source: string): string {
  if (!source) return 'otros';
  return path.basename(source).replace(/\.[jt]s$/, '');
}

function entriesBySource(meta: Described, sourceOf: (name: string) => string) {
  const groups = new Map<string, { source: string; entries: Entry[] }>();
  const all: Entry[] = [
    ...meta.commands.map((c) => ({ ...c, kind: 'comando' as const })),
    ...meta.queries.slice().sort((a, b) => a.name.localeCompare(b.name)).map((q) => ({ ...q, kind: 'consulta' as const })),
  ];
  for (const e of all) {
    const source = sourceOf(e.name);
    const slug = pageSlug(source);
    const g = groups.get(slug) ?? { source, entries: [] };
    g.entries.push(e);
    groups.set(slug, g);
  }
  return [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

function entrySection(e: Entry, errors: KnownError[]): string[] {
  const out: string[] = [`### \`${e.name}\``, '', t(e.description), ''];
  const no = t('no', undefined, 'respuesta');
  if (e.kind === 'comando') {
    const c = e as Described['commands'][number] & { kind: 'comando' };
    out.push(
      `| ${[t('Permiso'), t('Aprobación de otra persona'), t('Destructivo'), t('Carga por archivo'), t('Capas')].join(' | ')} |`,
      '|---|---|---|---|---|',
      `| \`${c.permission}\` | ${c.approval ? t('puede pedirla') : no} | ${c.destructive ? t('sí (cuenta para el congelamiento por ráfagas; su aprobación exige MFA)') : no} | ${c.importable ? t('sí, paso {order}: {label}', { order: c.importable.order, label: cell(t(c.importable.label)) }) : no} | ${c.layers.join(' → ')} |`,
      '',
    );
  } else {
    out.push(t('Solo lectura. Permiso: {permission}.', { permission: `\`${e.permission}\`` }), '');
  }
  const rows = fieldRows(e.input as Schema);
  if (rows.length) {
    // Las columnas "Por defecto" y "Descripción" solo aparecen si algún campo las usa.
    const withDefault = rows.some((r) => r.def !== undefined);
    const withDescription = rows.some((r) => r.description);
    const head = [t('Campo'), t('Tipo'), t('Obligatorio'), ...(withDefault ? [t('Por defecto')] : []), ...(withDescription ? [t('Descripción')] : [])];
    out.push(`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`);
    for (const r of rows) {
      const cols = [`\`${r.path}\``, cell(r.type), r.required ? t('sí', undefined, 'respuesta') : no];
      if (withDefault) cols.push(r.def === undefined ? '' : codeCell(r.def));
      if (withDescription) cols.push(cell(r.description ? t(r.description) : ''));
      out.push(`| ${cols.join(' | ')} |`);
    }
    out.push('');
  } else {
    out.push(t('No lleva datos de entrada.'), '');
  }
  const route = e.kind === 'comando' ? `/api/commands/${e.name}` : `/api/queries/${e.name}`;
  out.push(
    t('Ejemplo mínimo (solo los campos obligatorios):'),
    '',
    '```http',
    `POST ${route}`,
    'Content-Type: application/json',
    '',
    JSON.stringify({ input: exampleFor(e.input as Schema) }, null, 2),
    '```',
    '',
  );
  if (errors.length) {
    out.push(t('Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):'), '');
    for (const er of errors) out.push(`- \`${er.code}\` (${ERROR_STATUS[er.code] ?? '400'}): ${er.message}`);
    out.push('');
  }
  return out;
}

/**
 * Una página por archivo que registra comandos o consultas, más un índice
 * (README.md). Devuelve [nombre de archivo, contenido].
 */
export function buildCommandPages(meta: Described, sourceOf: (name: string) => string, srcRoot: string): [string, string][] {
  const pages: [string, string][] = [];
  const index: string[] = [
    `# ${t('Referencia de comandos y consultas')}`,
    '',
    aviso(t('registro de comandos, {path}', { path: '`apps/server/src/modules`' })),
    // {nombre} aquí es parte de la ruta, no una variable: va dentro del código.
    t('Una página por módulo (el archivo que registra cada comando). Toda escritura es un comando en {commands} y toda lectura una consulta en {queries}.', {
      commands: '`POST /api/commands/{nombre}`', queries: '`POST /api/queries/{nombre}`',
    }),
    t('Errores comunes a todos: `400` entrada inválida (el mensaje dice qué campo), `401` sin sesión, `403` sin permiso o fuera de tu alcance, `409` conflicto con el estado actual. Mandar `Idempotency-Key` evita duplicar un reintento y `dryRun: true` ensaya sin guardar.'),
    t('Resumen en una tabla: [MAPA.md](../../MAPA.md). API completa: [openapi.json](../../openapi.json).'),
    '',
    `| ${[t('Módulo'), t('Archivo'), t('Comandos'), t('Consultas')].join(' | ')} |`,
    '|---|---|---|---|',
  ];
  for (const [slug, { source, entries }] of entriesBySource(meta, sourceOf)) {
    const title = MODULE_TITLES[slug] ? t(MODULE_TITLES[slug]) : slug;
    const commands = entries.filter((e) => e.kind === 'comando');
    const queries = entries.filter((e) => e.kind === 'consulta');
    index.push(`| [${cell(title)}](${slug}.md) | \`${source || t('desconocido')}\` | ${commands.length} | ${queries.length} |`);
    let text = '';
    try { text = source ? readFileSync(path.join(srcRoot, source), 'utf8') : ''; } catch { text = ''; }
    const names = entries.map((e) => e.name);
    const lines: string[] = [
      `# ${title}`,
      '',
      aviso(`\`apps/server/src/${source || '?'}\``),
      t('[Índice de la referencia](README.md) · Comandos: {commands} · Consultas: {queries}', { commands: commands.length, queries: queries.length }),
      '',
    ];
    if (commands.length) {
      lines.push(`## ${t('Comandos')}`, '');
      for (const e of commands) lines.push(...entrySection(e, extractErrors(text, e.name, names)));
    }
    if (queries.length) {
      lines.push(`## ${t('Consultas (solo lectura)')}`, '');
      for (const e of queries) lines.push(...entrySection(e, extractErrors(text, e.name, names)));
    }
    pages.push([`${slug}.md`, `${lines.join('\n').trimEnd()}\n`]);
  }
  index.push('');
  pages.push(['README.md', index.join('\n')]);
  return pages;
}

// ---------------------------------------------------------------------
// Ajustes de la configuración multinivel
// ---------------------------------------------------------------------

/** Niveles en orden de prioridad (el primero gana), con su nombre en español. */
const SCOPE_LABELS: [ScopeKind, string][] = [
  ['item_warehouse', m('artículo en el almacén', 'nivel de ajuste')], ['item', m('artículo', 'nivel de ajuste')], ['item_class', m('clase', 'nivel de ajuste')],
  ['item_family', m('familia', 'nivel de ajuste')], ['location', m('ubicación', 'nivel de ajuste')], ['location_type', m('tipo de ubicación', 'nivel de ajuste')],
  ['zone', m('zona', 'nivel de ajuste')], ['owner', m('dueño', 'nivel de ajuste')], ['warehouse', m('almacén', 'nivel de ajuste')], ['org', m('organización', 'nivel de ajuste')],
];

export function buildSettings(settings: SettingDefinition[]): string {
  const groups = new Map<string, SettingDefinition[]>();
  for (const s of settings) {
    const g = s.key.split('.')[0] ?? s.key;
    groups.set(g, [...(groups.get(g) ?? []), s]);
  }
  const nivel = (label: string) => t(label, undefined, 'nivel de ajuste');
  const lines: string[] = [
    `# ${t('Catálogo de ajustes (configuración multinivel)')}`,
    '',
    aviso(t('{fn} en {path}', { fn: '`defineSetting(...)`', path: '`apps/server/src`' })),
    t('Ajustes: {n}. Cada uno tiene un valor por defecto y se puede cambiar en los niveles que admite. Al resolver gana el nivel más específico que tenga valor, en este orden: {order} → valor por defecto. Se cambian con el comando `setting.set` (pantalla Configuración) y cada cambio queda en la auditoría.', {
      n: settings.length, order: SCOPE_LABELS.map(([, label]) => nivel(label)).join(' → '),
    }),
    t('Cómo se usa: [manual de administración](../manuales/administracion/estandar.md); cómo se agrega uno: [manual técnico, 17.3](../manuales/tecnico/estandar.md#173-un-ajuste).'),
    '',
  ];
  for (const [group, list] of [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    lines.push(`## ${group}`, '', `| ${[t('Llave'), t('Nombre'), t('Tipo'), t('Por defecto'), t('Niveles permitidos'), t('Descripción')].join(' | ')} |`, '|---|---|---|---|---|---|');
    for (const s of list) {
      const levels = SCOPE_LABELS.filter(([k]) => scopeAllowed(s, k)).map(([, label]) => nivel(label)).join(', ');
      let type = '';
      try { type = typeLabel(z.toJSONSchema(s.schema, { io: 'input', unrepresentable: 'any' }) as Schema); } catch { type = ''; }
      lines.push(`| \`${s.key}\` | ${cell(t(s.label))} | ${cell(type)} | ${codeCell(s.default)} | ${levels} | ${cell(t(s.description))} |`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

// ---------------------------------------------------------------------
// Permisos y roles por defecto
// ---------------------------------------------------------------------

/**
 * Permisos que el código revisa con hasPermission(..., 'x') sin que sean un
 * comando (por ejemplo audit.verify). Se leen de los archivos fuente.
 */
export function extraPermissions(files: { file: string; text: string }[]): Map<string, string[]> {
  const found = new Map<string, string[]>();
  for (const { file, text } of files) {
    for (const m of text.matchAll(/hasPermission\([^,]+,\s*'([a-z_.*]+)'\)/g)) {
      const list = found.get(m[1]!) ?? [];
      if (!list.includes(file)) list.push(file);
      found.set(m[1]!, list);
    }
  }
  return found;
}

export function buildPermissions(meta: Described, extra: Map<string, string[]>): string {
  // Un permiso puede cubrir varios comandos (setting.set y setting.revert usan el mismo).
  const byPermission = new Map<string, { kind: string; names: string[]; description: string }>();
  const add = (permission: string, kind: string, name: string, description: string) => {
    const e = byPermission.get(permission);
    if (e) e.names.push(name);
    else byPermission.set(permission, { kind, names: [name], description });
  };
  for (const c of meta.commands) add(c.permission, t('comando', undefined, 'tipo de permiso'), c.name, t(c.description));
  for (const q of meta.queries) add(q.permission, t('consulta', undefined, 'tipo de permiso'), q.name, t(q.description));
  for (const [p, files] of extra) {
    if (!byPermission.has(p)) byPermission.set(p, { kind: t('especial', undefined, 'tipo de permiso'), names: [], description: t('Lo revisa el código en {files}.', { files: files.map((f) => `\`${f}\``).join(', ') }) });
  }

  const roleCodes = DEFAULT_ROLES.map((r) => r.code);
  const lines: string[] = [
    `# ${t('Permisos y roles por defecto')}`,
    '',
    aviso(t('{roles} en {path} y el registro de comandos', { roles: '`DEFAULT_ROLES`', path: '`apps/server/src/modules/security.ts`' })),
    t('Un permiso es el nombre de un comando o de una consulta (`inventory.move`, `view.inventory`). Un rol es una lista de permisos que admite comodines: `*` (todo) y `modulo.*` (todo lo que empieza con `modulo.`). Además del permiso, cada usuario tiene un alcance (qué almacenes y qué dueños puede tocar).'),
    t('Los roles de abajo son los que trae una organización nueva; se pueden copiar y editar desde Administración → Roles (ver [manual de administración](../manuales/administracion/estandar.md)).'),
    '',
    `## ${t('Roles por defecto')}`,
    '',
    `| ${[t('Rol'), t('Nombre'), t('Comandos que permite'), t('Consultas que permite'), t('Permisos (patrones)')].join(' | ')} |`,
    '|---|---|---|---|---|',
  ];
  for (const r of DEFAULT_ROLES) {
    const nc = meta.commands.filter((c) => hasPermission(r.permissions, c.permission)).length;
    const nq = meta.queries.filter((q) => hasPermission(r.permissions, q.permission)).length;
    const de = (n: number, total: number) => t('{n} de {total}', { n, total });
    lines.push(`| \`${r.code}\` | ${cell(t(r.name))} | ${de(nc, meta.commands.length)} | ${de(nq, meta.queries.length)} | ${r.permissions.map((p) => `\`${p}\``).join(' ')} |`);
  }
  const si = t('sí', undefined, 'respuesta');
  lines.push('', `## ${t('Todos los permisos')}`, '', t('Columnas de roles: {roles} ("{yes}" = el rol por defecto lo tiene).', { roles: roleCodes.map((c) => `\`${c}\``).join(', '), yes: si }), '');

  // Se agrupan como en la pantalla de roles (PROCESS_GROUPS de modules/admin.ts).
  const groupOf = (perm: string) => {
    const prefix = perm.split('.')[0] ?? perm;
    const g = PROCESS_GROUPS.find((x) => x.prefixes.includes(prefix));
    return g ? t(g.label) : t('Otros ({prefix})', { prefix });
  };
  const groups = new Map<string, string[]>();
  for (const p of [...byPermission.keys()].sort()) groups.set(groupOf(p), [...(groups.get(groupOf(p)) ?? []), p]);
  const order = (label: string) => {
    const i = PROCESS_GROUPS.findIndex((g) => t(g.label) === label);
    return i === -1 ? 99 : i;
  };
  for (const [label, perms] of [...groups.entries()].sort((a, b) => order(a[0]) - order(b[0]) || a[0].localeCompare(b[0]))) {
    lines.push(`### ${label}`, '', `| ${t('Permiso')} | ${t('Tipo')} | ${t('Qué permite')} | ${roleCodes.join(' | ')} |`, `|---|---|---|${roleCodes.map(() => '---').join('|')}|`);
    for (const p of perms) {
      const e = byPermission.get(p)!;
      const covers = e.names.length > 1 ? ` (${t('cubre: {names}', { names: e.names.map((n) => `\`${n}\``).join(', ') })})` : '';
      const flags = DEFAULT_ROLES.map((r) => (hasPermission(r.permissions, p) ? si : '')).join(' | ');
      lines.push(`| \`${p}\` | ${e.kind} | ${cell(e.description)}${covers} | ${flags} |`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

// ---------------------------------------------------------------------
// Eventos de la outbox y contrato de equipos
// ---------------------------------------------------------------------

export interface EmitSite { event: string; file: string; command: string | null; fields: string[] | null }

/** Todos los .ts de una carpeta (recursivo), con su ruta relativa a esa carpeta. */
export function listSourceFiles(dir: string, base = dir): { file: string; text: string }[] {
  const out: { file: string; text: string }[] = [];
  for (const d of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, d.name);
    if (d.isDirectory()) out.push(...listSourceFiles(full, base));
    else if (d.name.endsWith('.ts')) out.push({ file: path.relative(base, full).replace(/\\/g, '/'), text: readFileSync(full, 'utf8') });
  }
  return out;
}

/** Índice donde cierra la llave, corchete o paréntesis que abre en `open` (ignora textos entre comillas). */
function matchingClose(text: string, open: number): number {
  let depth = 0;
  let quote: string | null = null;
  for (let i = open; i < text.length; i++) {
    const ch = text[i]!;
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') quote = ch;
    else if ('{[('.includes(ch)) depth++;
    else if ('}])'.includes(ch) && --depth === 0) return i;
  }
  return -1;
}

/** Llaves de primer nivel de un objeto literal `{ a, b: 1, ...c }` → ['a', 'b', '...c']. */
export function literalKeys(objectText: string): string[] {
  const inner = objectText.slice(1, -1);
  const keys: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let current = '';
  const flush = () => {
    const t = current.trim();
    current = '';
    if (!t) return;
    if (t.startsWith('...')) { keys.push(t.match(/^\.\.\.[\w$.]+/)?.[0] ?? '...'); return; }
    const m = /^(?:([A-Za-z_$][\w$]*)|'([^']*)')\s*(?::|$|\()/.exec(t);
    if (m) keys.push(m[1] ?? m[2]!);
  };
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i]!;
    if (quote) {
      current += ch;
      if (ch === '\\') { current += inner[i + 1] ?? ''; i++; } else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') quote = ch;
    if ('{[('.includes(ch)) depth++;
    if ('}])'.includes(ch)) depth--;
    if (ch === ',' && depth === 0) flush();
    else current += ch;
  }
  flush();
  return keys;
}

/**
 * Encuentra en el código cada lugar que manda un evento a la outbox:
 * ctx.emit('tipo', {...}) y los INSERT directos a wms.outbox_event.
 * Para cada uno dice el archivo, el comando donde está (si se sabe) y los
 * campos del payload cuando es un objeto escrito ahí mismo.
 */
export function scanEmits(files: { file: string; text: string }[], registeredNames: Set<string>): EmitSite[] {
  const sites: EmitSite[] = [];
  for (const { file, text } of files) {
    if (file.startsWith('docs/')) continue;
    // Posición de cada comando registrado en este archivo, para saber en cuál cae cada emit.
    const marks = [...text.matchAll(/name: '([a-z_.]+)'/g)].filter((m) => registeredNames.has(m[1]!)).map((m) => ({ at: m.index!, name: m[1]! }));
    const commandAt = (pos: number) => marks.filter((m) => m.at < pos).at(-1)?.name ?? null;
    for (const m of text.matchAll(/\.emit\(/g)) {
      const open = m.index! + m[0].length - 1;
      const close = matchingClose(text, open);
      if (close === -1) continue;
      const args = text.slice(open + 1, close);
      // Primer argumento: hasta la primera coma fuera de paréntesis.
      const comma = args.search(/,\s*[{A-Za-z_$]/);
      const first = comma === -1 ? args : args.slice(0, comma);
      const events = [...first.matchAll(/'([a-z_]+\.[a-z_.]+)'/g)].map((x) => x[1]!);
      if (!events.length) continue;
      const rest = comma === -1 ? '' : args.slice(comma + 1).trimStart();
      let fields: string[] | null = null;
      if (rest.startsWith('{')) {
        const end = matchingClose(rest, 0);
        if (end !== -1) fields = literalKeys(rest.slice(0, end + 1));
      }
      for (const event of events) sites.push({ event, file, command: commandAt(m.index!), fields });
    }
    // INSERT directo (eventos que no salen de un comando, por ejemplo alertas de seguridad).
    for (const m of text.matchAll(/INSERT INTO wms\.outbox_event \(org_id, event_type, payload[^)]*\)\s*VALUES \([^,]+,\s*'([a-z_]+\.[a-z_.]+)',\s*\$\{[\w.]+\.json\((\{[^}]*\})?/g)) {
      sites.push({ event: m[1]!, file, command: null, fields: m[2] ? literalKeys(m[2]) : null });
    }
  }
  return sites;
}

/** Filas de campos de una variante del contrato de equipos (sin los comunes id, deviceCode, at, type). */
function contractRows(variant: Schema): string {
  const common = new Set(['id', 'deviceCode', 'at', 'type']);
  const rows = fieldRows(variant).filter((r) => !common.has(r.path));
  if (!rows.length) return t('(solo los campos comunes)');
  return rows.map((r) => `\`${r.path}\`${r.required ? '' : ` ${t('(opcional)')}`}: ${cell(r.type)}`).join('; ');
}

export function buildEvents(sites: EmitSite[], x12Sets: string[]): string {
  const byEvent = new Map<string, EmitSite[]>();
  for (const s of sites) byEvent.set(s.event, [...(byEvent.get(s.event) ?? []), s]);
  const lines: string[] = [
    `# ${t('Eventos (outbox y webhooks) y contrato de equipos')}`,
    '',
    aviso(t('llamadas a {emit} en {path} y {contract}', { emit: '`ctx.emit(...)`', path: '`apps/server/src`', contract: '`@almacen/device-contract`' })),
    `## ${t('Eventos de negocio')}`,
    '',
    t('Cada evento se escribe en `wms.outbox_event` dentro de la misma transacción que el cambio (si el comando falla, el evento no existe). El worker los entrega a los webhooks suscritos y reintenta si el destino falla. Suscríbete a tipos concretos o a `*` (comando `webhook.subscribe`).'),
    '',
    t('Sobre JSON que recibe tu webhook:'),
    '',
    '```json',
    `{ "id": "1234", "type": "order.shipped", "occurredAt": "2026-01-15T08:00:00.000Z", "data": { "...": "${t('campos del evento')}" } }`,
    '```',
    '',
    t('Encabezados: `x-almacen-event-id`, `x-almacen-event-type`, `x-almacen-timestamp` y `x-almacen-signature` (`sha256=` HMAC del secreto del endpoint sobre `timestamp + "." + cuerpo`).'),
    t('También se pueden mandar como documento EDI X12: {sets} (ver [integraciones.md](../integraciones.md)).', { sets: x12Sets.map((s) => `\`${s}\``).join(', ') }),
    '',
    t('Eventos: {n}. "Campos" son los del objeto `data` tal como se ven en el código; un campo `...algo` significa que se agregan los campos de ese objeto.', { n: byEvent.size }),
    '',
    `| ${t('Evento')} | ${t('Lo manda')} | ${t('Campos de `data`')} |`,
    '|---|---|---|',
  ];
  for (const [event, list] of [...byEvent.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const who = [...new Set(list.map((s) => (s.command ? `\`${s.command}\`` : `\`${s.file}\``)))].join(', ');
    const fieldSets = list.map((s) => s.fields);
    const fields = fieldSets.some((f) => f === null) && fieldSets.every((f) => f === null)
      ? t('(objeto armado en el código)')
      : [...new Set(fieldSets.flatMap((f) => f ?? []))].map((f) => `\`${f}\``).join(', ');
    lines.push(`| \`${event}\` | ${who} | ${fields} |`);
  }

  const asJson = (schema: z.ZodType, io: 'input' | 'output') => z.toJSONSchema(schema, { io, unrepresentable: 'any' }) as Schema;
  const variants = (s: Schema): Schema[] => s.oneOf ?? s.anyOf ?? [];
  lines.push(
    '',
    `## ${t('Contrato de equipos ({package})', { package: '`@almacen/device-contract`' })}`,
    '',
    t('Lo que hablan el WMS y los equipos externos (escáneres, impresoras, básculas, RFID, bandas, voz, luces y robots), directo o a través del gateway. Guía para conectar uno: [manuales/equipos/conectar-un-equipo.md](../manuales/equipos/conectar-un-equipo.md).'),
    '',
    t('Rutas (autenticadas con el token del equipo, `Authorization: Bearer aad_...`):'),
    '',
    `- \`POST /api/devices/events\`: ${t('lista de eventos (máximo 500 por llamada).')}`,
    `- \`GET /api/devices/commands?wait=25\`: ${t('órdenes pendientes (espera hasta 25 s si no hay).')}`,
    `- \`POST /api/devices/commands/{id}/ack\`: ${t('confirma (`ok: true`) o rechaza con motivo (`ok: false`).')}`,
    '',
    t('Todos los mensajes llevan `id` (uuid único; repetirlo no duplica nada), `deviceCode` (código del equipo en el WMS), `at` (fecha ISO 8601) y `type`.'),
    '',
    t('Tipos de equipo: {kinds}.', { kinds: DEVICE_KINDS.map((k) => `\`${k}\``).join(', ') }),
    '',
    t('Protocolos: {protocols}.', { protocols: DEVICE_PROTOCOLS.map((k) => `\`${k}\``).join(', ') }),
    '',
    `### ${t('Eventos del equipo hacia el WMS')}`,
    '',
    `| \`type\` | ${t('Campos')} |`,
    '|---|---|',
  );
  for (const v of variants(asJson(DeviceEvent, 'input'))) lines.push(`| \`${v.properties?.type?.const}\` | ${contractRows(v)} |`);
  lines.push('', `### ${t('Órdenes del WMS hacia el equipo')}`, '', `| \`type\` | ${t('Campos')} |`, '|---|---|');
  for (const v of variants(asJson(DeviceCommand, 'output'))) lines.push(`| \`${v.properties?.type?.const}\` | ${contractRows(v)} |`);
  lines.push('');
  return lines.join('\n');
}

/** Juegos X12 que sabe mandar un webhook (los `case '945':` de renderDelivery). */
export function webhookX12Sets(integrationsSource: string): string[] {
  const start = integrationsSource.indexOf('async function renderDelivery');
  if (start === -1) return [];
  const body = integrationsSource.slice(start, integrationsSource.indexOf('\n}\n', start));
  return [...body.matchAll(/case '(\d{3})'/g)].map((m) => m[1]!);
}
