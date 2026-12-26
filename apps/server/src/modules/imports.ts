// Migración masiva desde CSV o Excel.
//
// El problema típico: "¿qué mando primero y en qué formato?". Aquí:
//  1. view.import_plan dice el orden de carga (almacenes → zonas → ubicaciones
//     → artículos → inventario → pedidos) y las columnas de cada plantilla.
//  2. Las plantillas se generan del mismo esquema que valida los comandos:
//     no hay forma de que la plantilla diga una cosa y el sistema pida otra.
//  3. Cada archivo es un lote: primero se VALIDA fila por fila en ensayo (no
//     guarda nada) y se muestran los errores con número de fila.
//  4. Al aplicar, cada fila corre como su comando normal, con su llave de
//     idempotencia (reintentar no duplica) y queda ligada al lote.
//  5. Un lote aplicado se puede REVERTIR (con aprobación de otra persona):
//     el inventario cargado se regresa con movimientos inversos, los artículos
//     y ubicaciones se archivan y los pedidos se cancelan. Nada se borra.
import { z } from 'zod';
import type { JsonSchema } from '../integrations/schema-types.js';
import { toJsonSchema, type Registry } from '../core/registry.js';
import { AppError, conflict, forbidden, invalid, missing } from '../core/errors.js';
import { hasPermission } from '../core/authz.js';
import { toAppError } from '../core/bus.js';
import { applyMovement } from '../core/inventory.js';
import { memoized, withLookupMemo } from '../core/lookup-memo.js';
import type { Actor, CommandContext } from '../core/types.js';
import { loadApiKeyActor } from '../security/actors.js';
import { registerJob } from '../worker.js';
import type { Services } from './index.js';
import { reverseMovement, type MovementRow } from './inventory.js';
import { defaultOwner, ensureLot, itemByCode, locationByCode, ownerByCode, warehouseByCode } from './lookup.js';
import { excelSerialToIso } from '../integrations/xlsx.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);
const MAX_ROWS = 100_000; // el plan pide ensayar 100,000 filas de saldos en un solo lote
// Ensayo de un lote: cuántas filas se revisan a la vez (cada una en su propia
// transacción y conexión; nunca más de la mitad del pool) y cada cuántas filas
// se guarda el resultado.
const VALIDATE_CONCURRENCY = Math.max(1, Number(process.env.IMPORT_VALIDATE_CONCURRENCY ?? 4));
const SAVE_CHUNK = 500;

// ----------------------- Filas de archivo → entradas -----------------------

function typeOf(s: JsonSchema | undefined): string {
  if (!s) return 'string';
  if (s.enum) return 'string';
  if (Array.isArray(s.type)) return s.type.find((t) => t !== 'null') ?? 'string';
  if (!s.type && s.anyOf) return typeOf(s.anyOf.find((a) => a.type !== 'null'));
  return s.type ?? 'string';
}

function convert(s: JsonSchema | undefined, raw: string, column: string): unknown {
  const v = raw.trim();
  switch (typeOf(s)) {
    case 'number':
    case 'integer': {
      const n = Number(v.replace(/,/g, ''));
      if (!Number.isFinite(n)) throw invalid(t('La columna "{column}" debe ser número y trae "{v}".', { column, v }));
      return n;
    }
    case 'boolean':
      return ['si', t('sí'), 'true', '1', 'yes', 'x'].includes(v.toLowerCase());
    case 'array':
      return v.split(/[|;]/).map((x) => x.trim()).filter(Boolean);
    case 'object':
      try {
        return JSON.parse(v);
      } catch {
        throw invalid(t('La columna "{column}" debe ser JSON.', { column }));
      }
    default:
      return s?.pattern?.includes('\\d{4}') ? excelSerialToIso(v) : v;
  }
}

// Campos personalizados en las plantillas: en vez de una columna JSON, una
// columna por campo definido: customFields.<codigo> (encabezado del documento)
// o lines.customFields.<codigo> (cada línea). Las define la organización, así
// que se agregan al pedir la plantilla (ver customTemplateColumns).
const CUSTOM_COL = /^(?:([A-Za-z]+)\.)?customFields\.([a-z][a-z0-9_]{0,39})$/;
type CustomMeta = JsonSchema & { 'x-custom-fields'?: string };

/** Qué entidades de campos personalizados acepta un comando: en el encabezado y en sus líneas. */
export function customFieldTargets(schema: JsonSchema): { prefix: string; entity: string }[] {
  const out: { prefix: string; entity: string }[] = [];
  for (const [k, s] of Object.entries(schema.properties ?? {})) {
    const ent = (s as CustomMeta)['x-custom-fields'];
    if (ent) out.push({ prefix: 'customFields', entity: ent });
    const sub = (s.items?.properties?.customFields as CustomMeta | undefined)?.['x-custom-fields'];
    if (typeOf(s) === 'array' && sub) out.push({ prefix: `${k}.customFields`, entity: sub });
  }
  return out;
}

/** ¿La columna es de un campo personalizado que el comando acepta? */
export function isCustomColumn(schema: JsonSchema, col: string): boolean {
  const m = CUSTOM_COL.exec(col);
  return !!m && customFieldTargets(schema).some((t) => t.prefix === (m[1] ? `${m[1]}.customFields` : 'customFields'));
}

/** Columnas de campos personalizados para la plantilla, con tipo y ejemplo para la hoja de instrucciones. */
export async function customTemplateColumns(
  schema: JsonSchema,
  loadDefs: (entity: string) => Promise<{ code: string; label: string; required: boolean; data_type: string; options: string[] }[]>,
): Promise<{ name: string; required: boolean; type: string; example: string; description: string }[]> {
  const out = [];
  for (const target of customFieldTargets(schema)) {
    for (const d of await loadDefs(target.entity)) {
      const type = d.data_type === 'list' ? t('uno de: {list}', { list: d.options.join(', ') }) : { text: t('texto'), number: t('número'), date: t('fecha AAAA-MM-DD'), boolean: t('sí / no') }[d.data_type] ?? t('texto');
      const example = d.data_type === 'list' ? (d.options[0] ?? '') : d.data_type === 'number' ? '10' : d.data_type === 'date' ? '2027-03-31' : d.data_type === 'boolean' ? t('sí') : 'ABC-1';
      out.push({ name: `${target.prefix}.${d.code}`, required: d.required, type, example, description: t('Campo personalizado: {label}', { label: d.label }) });
    }
  }
  return out;
}

/** Columnas de la plantilla de un comando (las obligatorias primero). */
export function templateColumns(schema: JsonSchema): { name: string; required: boolean; description?: string }[] {
  const req = new Set(schema.required ?? []);
  const out: { name: string; required: boolean; description?: string }[] = [];
  for (const [k, s] of Object.entries(schema.properties ?? {})) {
    const t = typeOf(s);
    if ((s as CustomMeta)['x-custom-fields']) continue; // van como customFields.<codigo>
    const isRequired = req.has(k) && s.default === undefined;
    if (t === 'array' && typeOf(s.items) === 'object' && s.items?.properties) {
      const subReq = new Set(s.items.required ?? []);
      for (const [sk, ss] of Object.entries(s.items.properties)) {
        if ((ss as CustomMeta)['x-custom-fields']) continue;
        out.push({ name: `${k}.${sk}`, required: isRequired && subReq.has(sk) && ss.default === undefined, description: ss.description });
      }
      continue;
    }
    if (t === 'object' && s.properties) {
      for (const sk of Object.keys(s.properties)) out.push({ name: `${k}.${sk}`, required: false });
    } else out.push({ name: k, required: isRequired, description: s.description });
  }
  return out.sort((a, b) => Number(b.required) - Number(a.required));
}

/** Columnas con tipo y ejemplo, para la hoja de instrucciones de la plantilla. */
export function templateDetails(schema: JsonSchema): { name: string; required: boolean; type: string; example: string; description: string }[] {
  const props = schema.properties ?? {};
  const find = (name: string): JsonSchema | undefined => {
    const [top, sub] = name.split('.') as [string, string | undefined];
    const t = props[top];
    return sub ? (t?.items?.properties?.[sub] ?? t?.properties?.[sub]) : t;
  };
  return templateColumns(schema).map((c) => {
    const s = find(c.name);
    const isDate = !s?.enum && !!s?.pattern?.includes('\\d{4}');
    const isNumber = typeOf(s) === 'number' || typeOf(s) === 'integer';
    const type = s?.enum ? t('uno de: {list}', { list: s.enum.join(', ') }) : isDate ? t('fecha AAAA-MM-DD') : isNumber ? t('número') : typeOf(s) === 'boolean' ? t('sí / no') : typeOf(s) === 'array' ? t('lista separada por |') : t('texto');
    const example = s?.enum ? String(s.enum[0]) : isDate ? '2027-03-31' : isNumber ? '10' : typeOf(s) === 'boolean' ? t('sí') : /sku/i.test(c.name) ? 'TOR-14' : /location|ubic/i.test(c.name) ? 'A-01-02-03' : /warehouse/i.test(c.name) ? 'CDMX' : 'ABC-1';
    return { ...c, type, example, description: c.description ?? '' };
  });
}

/** Cambia los encabezados de un archivo a los de la plantilla usando un mapeo de columnas guardado. */
export function applyColumnMap(table: string[][], map: Record<string, string>): string[][] {
  if (!table[0]) return table;
  const reverse = new Map(Object.entries(map).map(([plantilla, archivo]) => [archivo.trim(), plantilla]));
  // Las columnas del archivo que el mapeo no menciona se descartan (por ejemplo, notas internas).
  const header = table[0].map((h) => reverse.get(h.trim()) ?? '');
  return [header, ...table.slice(1)];
}

/**
 * Convierte filas (encabezado + datos) a entradas del comando. Si el comando
 * tiene una lista (por ejemplo lines), las filas con los mismos datos de
 * encabezado se juntan en un solo pedido o ASN.
 */
export function rowsToInputs(schema: JsonSchema, table: string[][]): { inputs: Record<string, unknown>[]; rowMap: number[][] } {
  const [header, ...rows] = table;
  if (!header?.length) throw invalid(t('El archivo no trae encabezados.'));
  const cols = header.map((h) => h.trim());
  const known = new Set(templateColumns(schema).map((c) => c.name));
  const isCustom = (c: string) => isCustomColumn(schema, c);
  const unknown = cols.filter((c) => c && !known.has(c) && !isCustom(c));
  if (unknown.length) throw invalid(t('Columnas que no conozco: {unknown}. Descarga la plantilla para ver las válidas.', { unknown: unknown.join(', ') }));
  if (rows.length > MAX_ROWS) throw invalid(t('El archivo trae {n} filas; el máximo por lote es {max}. Divídelo.', { n: rows.length, max: MAX_ROWS }));
  const props = schema.properties ?? {};
  const arrayField = Object.entries(props).find(([, s]) => typeOf(s) === 'array' && typeOf(s.items) === 'object')?.[0];
  const groups = new Map<string, { input: Record<string, unknown>; rows: number[] }>();
  rows.forEach((row, idx) => {
    if (row.every((c) => !String(c ?? '').trim())) return; // fila vacía
    const rowNo = idx + 2; // número de fila como lo ve la persona en Excel
    const head: Record<string, unknown> = {};
    const line: Record<string, unknown> = {};
    cols.forEach((col, i) => {
      const raw = String(row[i] ?? '');
      if (!raw.trim() || !col) return;
      const [top, sub] = col.split('.') as [string, string | undefined];
      // Campo personalizado: el texto se manda tal cual; lo convierte y valida
      // el comando según el tipo del campo (core/custom-fields.ts).
      const cf = isCustom(col) ? CUSTOM_COL.exec(col) : null;
      if (cf) {
        const target = cf[1] ? line : head;
        ((target.customFields ??= {}) as Record<string, unknown>)[cf[2]!] = raw.trim();
        return;
      }
      try {
        if (sub && top === arrayField) line[sub] = convert(props[top]?.items?.properties?.[sub], raw, col);
        else if (sub) ((head[top] ??= {}) as Record<string, unknown>)[sub] = convert(props[top]?.properties?.[sub], raw, col);
        else head[top] = convert(props[top], raw, col);
      } catch (err) {
        throw invalid(t('Fila {rowNo}: {message}', { rowNo, message: (err as Error).message }));
      }
    });
    const key = arrayField ? JSON.stringify(head) : String(rowNo);
    const g = groups.get(key) ?? { input: { ...head }, rows: [] };
    if (arrayField && Object.keys(line).length) ((g.input[arrayField] ??= []) as unknown[]).push(line);
    g.rows.push(rowNo);
    groups.set(key, g);
  });
  const list = [...groups.values()];
  return { inputs: list.map((g) => g.input), rowMap: list.map((g) => g.rows) };
}

// ------------------------------- Ensayo -------------------------------

/** Guarda el resultado del ensayo de varias filas con una sola consulta (error null = válida). */
async function saveRowResults(sql: Services['sql'], rows: { id: number; error: string | null }[]) {
  if (!rows.length) return;
  await sql`
    UPDATE wms.import_row r
    SET status = CASE WHEN v.error IS NULL THEN 'valid' ELSE 'invalid' END, error = v.error
    FROM unnest(${rows.map((x) => x.id)}::bigint[], ${rows.map((x) => x.error)}::text[]) AS v(id, error)
    WHERE r.id = v.id`;
}

/** ¿El error fue un choque con otra transacción (deadlock o serialización)? Esos se reintentan. */
function isConcurrencyError(err: AppError): boolean {
  const pgCode = (err.details as { pgCode?: string } | undefined)?.pgCode;
  return pgCode === '40P01' || pgCode === '40001';
}

// ------------------------------- Actor -------------------------------

async function batchActor(services: Services, batch: { actor_kind: string; actor_id: string | null }): Promise<Actor> {
  const { loadUserActor } = await import('../security/actors.js');
  const actor = batch.actor_kind === 'user' && batch.actor_id ? await loadUserActor(services.sql, batch.actor_id) : null;
  if (!actor) throw new Error(t('Quien creó el lote ya no está activo.'));
  return actor;
}
void loadApiKeyActor;

// --------------------------- Orden de carga ---------------------------
// El asistente no deja avanzar si falta un paso: no se pueden cargar
// ubicaciones sin almacén, inventario sin artículos, pedidos sin inventario...
const PREREQUISITES: Record<string, { entity: string; table: string; label: string; step: string }[]> = {
  zone: [{ entity: 'warehouse', table: 'warehouse', label: 'almacenes', step: m('Almacenes') }],
  location: [{ entity: 'warehouse', table: 'warehouse', label: 'almacenes', step: m('Almacenes') }, { entity: 'zone', table: 'zone', label: 'zonas', step: m('Zonas') }],
  item: [{ entity: 'warehouse', table: 'warehouse', label: 'almacenes', step: m('Almacenes') }],
  replenish_rule: [{ entity: 'location', table: 'location', label: 'ubicaciones', step: m('Ubicaciones') }, { entity: 'item', table: 'item', label: m('artículos'), step: m('Artículos') }],
  inventory: [{ entity: 'location', table: 'location', label: 'ubicaciones', step: m('Ubicaciones') }, { entity: 'item', table: 'item', label: m('artículos'), step: m('Artículos') }],
  asn: [{ entity: 'item', table: 'item', label: m('artículos'), step: m('Artículos') }],
  order: [{ entity: 'item', table: 'item', label: m('artículos'), step: m('Artículos') }, { entity: 'inventory', table: 'inventory_balance', label: 'inventario', step: m('Inventario inicial') }],
};

async function assertLoadOrder(ctx: CommandContext, entity: string) {
  for (const p of PREREQUISITES[entity] ?? []) {
    // Nombre de tabla de una lista fija (nunca de la entrada del usuario).
    const [row] = await ctx.tx.unsafe<{ n: number }[]>(`SELECT count(*)::int AS n FROM wms.${p.table} WHERE org_id = $1`, [ctx.orgId]);
    if (!row?.n) throw conflict(t('Antes de esto carga {label} (paso "{step}"). El orden de carga evita que falten datos a medio camino.', { label: p.label, step: p.step }));
  }
}

// ------------------------------- Módulo -------------------------------

export function registerImports(r: Registry, getServices: () => Services) {
  // Carga de inventario inicial: solo existe dentro de un lote de migración.
  r.command({
    name: 'inventory.load',
    description: m('Carga inventario inicial de una migración (solo dentro de un lote de importación).'),
    importable: { entity: 'inventory', order: 50, label: m('Inventario inicial') },
    // Solo mete inventario: no cambia almacenes, ubicaciones, artículos ni reglas,
    // así que el ensayo del lote puede recordar esas búsquedas entre filas.
    memoLookups: true,
    input: z.object({
      warehouseCode: code, locationCode: code, sku: code, qty: z.coerce.number().positive(),
      lotCode: code.optional(), expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), serial: code.optional(),
      status: z.enum(['available', 'quarantine', 'damaged', 'hold']).default('available'), ownerCode: code.optional(),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await memoized(`wh:${i.warehouseCode}`, () => warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode))).id };
    },
    async handler(ctx, i) {
      if (!ctx.importBatchId) throw forbidden(t('La carga de inventario solo se hace con un lote de migración, para que se pueda revisar y revertir.'));
      // memoized: en el ensayo del lote cada búsqueda se hace una vez (core/lookup-memo.ts).
      const w = await memoized(`wh:${i.warehouseCode}`, () => warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode));
      const loc = await memoized(`loc:${w.id}:${i.locationCode}`, () => locationByCode(ctx.tx, w.id, i.locationCode));
      const owner = i.ownerCode ? await memoized(`owner:${i.ownerCode}`, () => ownerByCode(ctx.tx, ctx.orgId, i.ownerCode!)) : null;
      const item = await memoized(`item:${owner?.id ?? ''}:${i.sku}`, () => itemByCode(ctx.tx, ctx.orgId, i.sku, owner?.id));
      const lot = i.lotCode ? await ensureLot(ctx.tx, ctx.orgId, item.id, i.lotCode, i.expiryDate) : null;
      const movementId = await applyMovement(ctx, {
        type: 'import', category: 'import', itemId: item.id, ownerId: owner?.id ?? item.owner_id, lotId: lot?.id ?? null,
        serial: i.serial ?? null, to: { locationId: loc.id, status: i.status }, qty: i.qty * item.factor, reasonCode: 'MIGRACION',
      });
      return { movementId };
    },
  });

  const loadBatch = async (ctx: CommandContext, id: string) => {
    const [b] = await ctx.tx<{ id: string; status: string; command_name: string; invalid_rows: number; valid_rows: number; actor_id: string | null }[]>`
      SELECT * FROM wms.import_batch WHERE id = ${id} AND org_id = ${ctx.orgId} FOR UPDATE`;
    if (!b) throw missing(t('No encontré el lote.'));
    return b;
  };

  r.command({
    name: 'import.create',
    description: m('Crea un lote de migración con filas ya convertidas y lo manda a validar en ensayo.'),
    input: z.object({ command: code, inputs: z.array(z.record(z.string(), z.unknown())).min(1).max(MAX_ROWS), fileName: z.string().max(200).optional() }),
    async handler(ctx, i) {
      const cmd = r.getCommand(i.command);
      if (!cmd?.definition.importable) throw invalid(t('"{command}" no se puede cargar por archivo.', { command: i.command }));
      if (!hasPermission(ctx.actor.permissions, cmd.definition.permission ?? cmd.definition.name)) throw forbidden(t('No tienes permiso para "{command}".', { command: i.command }));
      await assertLoadOrder(ctx, cmd.definition.importable.entity);
      const [b] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.import_batch (org_id, command_name, file_name, total_rows, actor_kind, actor_id)
        VALUES (${ctx.orgId}, ${i.command}, ${i.fileName ?? null}, ${i.inputs.length}, ${ctx.actor.kind}, ${ctx.actor.id}) RETURNING id`;
      const rows = i.inputs.map((input, n) => ({ org_id: ctx.orgId, batch_id: b!.id, row_no: n + 1, input: ctx.tx.json(input as never) }));
      for (let k = 0; k < rows.length; k += 1000) await ctx.tx`INSERT INTO wms.import_row ${ctx.tx(rows.slice(k, k + 1000))}`;
      await ctx.tx`INSERT INTO wms.job (org_id, kind, payload, max_attempts) VALUES (${ctx.orgId}, 'import.validate', ${ctx.tx.json({ batchId: b!.id })}, 1)`;
      await ctx.audit('import.create', 'import_batch', b!.id, null, { command: i.command, rows: i.inputs.length, fileName: i.fileName });
      return { batchId: b!.id, rows: i.inputs.length };
    },
  });

  registerJob('import.validate', async (services, payload) => {
    const { sql, bus } = services;
    const [batch] = await sql<{ id: string; command_name: string; actor_kind: string; actor_id: string | null }[]>`SELECT * FROM wms.import_batch WHERE id = ${payload.batchId as string}`;
    if (!batch) return null;
    const actor = await batchActor(services, batch);
    const rows = await sql<{ id: number; input: unknown }[]>`SELECT id, input FROM wms.import_row WHERE batch_id = ${batch.id} ORDER BY row_no`;

    // Ensayo de una fila: corre el comando completo y revierte. La carga de
    // inventario necesita el lote. Devuelve el mensaje de error (null si pasó)
    // y si vale la pena repetirla por haber chocado con otro ensayo.
    const tryRow = async (input: unknown): Promise<{ error: string | null; retry: boolean }> => {
      try {
        await bus.execute(actor, batch.command_name, input, { dryRun: true, importBatchId: batch.id });
        return { error: null, retry: false };
      } catch (err) {
        const appErr = toAppError(err);
        return { error: appErr.message, retry: isConcurrencyError(appErr) };
      }
    };

    // Las filas se revisan por tandas. Dentro de una tanda van varias a la vez:
    // cada ensayo es su propia transacción que se revierte, así que ninguna
    // fila ve lo que hizo otra y el resultado es el mismo que revisándolas una
    // por una. Lo único que cambia es que dos ensayos pueden esperarse por un
    // candado; si eso termina en un choque (deadlock), la fila se repite sola.
    // Al cerrar cada tanda se guarda su resultado con una sola consulta.
    const results: { error: string | null; retry: boolean }[] = new Array(rows.length);
    // A lo más la mitad del pool, para dejar conexiones a la app y a lo que un
    // comando abra aparte de su transacción.
    const workers = Math.max(1, Math.min(VALIDATE_CONCURRENCY, Math.floor(Number(sql.options.max) / 2)));
    const validateAll = async () => {
      for (let start = 0; start < rows.length; start += SAVE_CHUNK) {
        const end = Math.min(rows.length, start + SAVE_CHUNK);
        let next = start;
        const worker = async () => {
          while (next < end) {
            const k = next++;
            results[k] = await tryRow(rows[k]!.input);
          }
        };
        await Promise.all(Array.from({ length: Math.min(workers, end - start) }, worker));
        for (let k = start; k < end; k++) {
          if (results[k]!.retry) results[k] = await tryRow(rows[k]!.input);
        }
        await saveRowResults(sql, rows.slice(start, end).map((x, k) => ({ id: x.id, error: results[start + k]!.error })));
      }
    };
    // Comandos que lo permiten recuerdan sus búsquedas entre filas (core/lookup-memo.ts).
    if (r.getCommand(batch.command_name)?.definition.memoLookups) await withLookupMemo(validateAll);
    else await validateAll();

    const bad = results.filter((x) => x.error !== null).length;
    const valid = rows.length - bad;
    await sql`UPDATE wms.import_batch SET status = 'validated', valid_rows = ${valid}, invalid_rows = ${bad} WHERE id = ${batch.id}`;
    return { valid, invalid: bad };
  });

  r.command({
    name: 'import.apply',
    description: m('Aplica un lote ya validado. La carga de inventario la aprueba otra persona.'),
    input: z.object({ batchId: z.string().uuid(), skipInvalid: z.boolean().default(false) }),
    async needsApproval(i, ctx) {
      const [b] = await ctx.tx<{ command_name: string; valid_rows: number }[]>`SELECT command_name, valid_rows FROM wms.import_batch WHERE id = ${i.batchId}`;
      return b?.command_name === 'inventory.load' ? { reason: t('Carga de inventario inicial: {valid_rows} filas.', { valid_rows: b.valid_rows }), impact: { rows: b.valid_rows } } : null;
    },
    async handler(ctx, i) {
      const b = await loadBatch(ctx, i.batchId);
      if (b.status !== 'validated') throw conflict(t('El lote está {status}; primero debe quedar validado.', { status: b.status }));
      if (b.invalid_rows > 0 && !i.skipInvalid) throw conflict(t('Hay {invalid_rows} filas con error. Corrígelas o indica que se omitan.', { invalid_rows: b.invalid_rows }));
      await ctx.tx`UPDATE wms.import_batch SET status = 'applying' WHERE id = ${b.id}`;
      await ctx.tx`INSERT INTO wms.job (org_id, kind, payload, max_attempts) VALUES (${ctx.orgId}, 'import.apply', ${ctx.tx.json({ batchId: b.id })}, 3)`;
      await ctx.audit('import.apply', 'import_batch', b.id, null, { skipInvalid: i.skipInvalid });
      return { queued: true };
    },
  });

  registerJob('import.apply', async (services, payload) => {
    const { sql, bus } = services;
    const [batch] = await sql<{ id: string; command_name: string; actor_kind: string; actor_id: string | null }[]>`SELECT * FROM wms.import_batch WHERE id = ${payload.batchId as string}`;
    if (!batch) return null;
    const actor = await batchActor(services, batch);
    let applied = 0;
    let failed = 0;
    for (const row of await sql<{ id: number; row_no: number; input: unknown }[]>`
      SELECT id, row_no, input FROM wms.import_row WHERE batch_id = ${batch.id} AND status IN ('valid','failed') ORDER BY row_no`) {
      try {
        const out = await bus.execute(actor, batch.command_name, row.input, { idempotencyKey: `import:${batch.id}:${row.row_no}`, importBatchId: batch.id });
        if (out.status !== 'done') throw new Error(t('La fila quedó pendiente de aprobación.'));
        await sql`UPDATE wms.import_row SET status = 'applied', error = NULL, result = ${sql.json((out.result ?? null) as never)}, command_log_id = ${out.commandLogId} WHERE id = ${row.id}`;
        applied += 1;
      } catch (err) {
        await sql`UPDATE wms.import_row SET status = 'failed', error = ${err instanceof Error ? toAppError(err).message : String(err)} WHERE id = ${row.id}`;
        failed += 1;
      }
    }
    await sql`UPDATE wms.import_batch SET status = ${failed ? 'partially_applied' : 'applied'}, applied_rows = applied_rows + ${applied}, failed_rows = ${failed} WHERE id = ${batch.id}`;
    return { applied, failed };
  });

  r.command({
    name: 'import.revert',
    description: m('Revierte un lote aplicado sin borrar nada: regresa inventario, archiva artículos o ubicaciones y cancela pedidos.'),
    destructive: true,
    input: z.object({ batchId: z.string().uuid(), reason: z.string().trim().min(5) }),
    needsApproval: async (i) => ({ reason: t('Revertir el lote {batchId}: {reason}', { batchId: i.batchId, reason: i.reason }) }),
    async handler(ctx, i) {
      const b = await loadBatch(ctx, i.batchId);
      if (!['applied', 'partially_applied'].includes(b.status)) throw conflict(t('El lote está {status}; solo se revierten lotes aplicados.', { status: b.status }));
      const rows = await ctx.tx<{ id: number; input: Record<string, string>; result: Record<string, string> | null }[]>`
        SELECT id, input, result FROM wms.import_row WHERE batch_id = ${b.id} AND status = 'applied' ORDER BY row_no DESC`;
      const reason = t('Reversión del lote: {reason}', { reason: i.reason });
      switch (b.command_name) {
        case 'inventory.load': {
          const moves = await ctx.tx<MovementRow[]>`
            SELECT m.* FROM wms.inventory_movement m WHERE m.import_batch_id = ${b.id} AND m.org_id = ${ctx.orgId}
              AND NOT EXISTS (SELECT 1 FROM wms.inventory_movement c WHERE c.corrects_movement_id = m.id) ORDER BY m.id DESC`;
          for (const m of moves) await reverseMovement(ctx, m, reason);
          break;
        }
        case 'item.create': {
          const skus = rows.map((r) => r.input.sku).filter(Boolean);
          if (skus.length) await ctx.call('item.archive', { skus, reason });
          break;
        }
        case 'location.create': {
          const byWh = new Map<string, string[]>();
          for (const r of rows) byWh.set(r.input.warehouseCode!, [...(byWh.get(r.input.warehouseCode!) ?? []), r.input.code!]);
          for (const [warehouseCode, codes] of byWh) await ctx.call('location.archive', { warehouseCode, codes, reason });
          break;
        }
        case 'order.create':
          for (const r of rows) if (r.result?.id) await ctx.call('order.cancel', { orderId: r.result.id, reason });
          break;
        case 'asn.create':
          for (const r of rows) if (r.result?.id ?? r.result?.asnId) await ctx.call('asn.cancel', { asnId: r.result.id ?? r.result.asnId, reason });
          break;
        default:
          throw invalid(t('Los lotes de "{command_name}" no se revierten automáticamente; corrige con los comandos normales.', { command_name: b.command_name }));
      }
      await ctx.tx`UPDATE wms.import_row SET status = 'reverted' WHERE batch_id = ${b.id} AND status = 'applied'`;
      await ctx.tx`UPDATE wms.import_batch SET status = 'reverted', note = ${reason} WHERE id = ${b.id}`;
      await ctx.audit('import.revert', 'import_batch', b.id, null, i);
      return { reverted: rows.length };
    },
  });

  r.query({
    name: 'view.import_plan',
    description: m('Orden recomendado de carga y columnas de cada plantilla.'),
    permission: 'import.create',
    input: z.object({}),
    async handler(ctx) {
      return r.describe().commands
        .filter((c) => c.importable && hasPermission(ctx.actor.permissions, c.permission))
        .sort((a, b) => a.importable!.order - b.importable!.order)
        .map((c, n) => ({
          step: n + 1, command: c.name, label: c.importable!.label, columns: templateColumns(c.input as JsonSchema),
          requires: (PREREQUISITES[c.importable!.entity] ?? []).map((p) => p.step),
        }));
    },
  });

  r.command({
    name: 'import.column_map_save',
    description: m('Guarda un mapeo de columnas (columna de la plantilla → columna del archivo) para reusarlo. Cada cambio es una versión nueva.'),
    permission: 'import.create',
    input: z.object({ name: z.string().trim().min(1).max(80), command: code, mapping: z.record(z.string(), z.string().max(200)), suggestedByAi: z.boolean().default(false) }),
    async handler(ctx, i) {
      const cmd = r.getCommand(i.command);
      if (!cmd?.definition.importable) throw invalid(t('"{command}" no se puede cargar por archivo.', { command: i.command }));
      const valid = new Set(templateColumns(toJsonSchema(cmd.definition.input) as JsonSchema).map((c) => c.name));
      const schema = toJsonSchema(cmd.definition.input) as JsonSchema;
      const bad = Object.keys(i.mapping).filter((k) => !valid.has(k) && !isCustomColumn(schema, k));
      if (bad.length) throw invalid(t('Estas columnas no existen en la plantilla de {command}: {bad}.', { command: i.command, bad: bad.join(', ') }));
      const [prev] = await ctx.tx<{ v: number }[]>`SELECT coalesce(max(version), 0)::int AS v FROM wms.import_column_map WHERE org_id = ${ctx.orgId} AND name = ${i.name}`;
      const version = (prev?.v ?? 0) + 1;
      const [m] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.import_column_map (org_id, name, command_name, version, mapping, suggested_by_ai, created_by)
        VALUES (${ctx.orgId}, ${i.name}, ${i.command}, ${version}, ${ctx.tx.json(i.mapping)}, ${i.suggestedByAi}, ${ctx.actor.id}) RETURNING id`;
      await ctx.audit('import.column_map_save', 'import_column_map', m!.id, null, { ...i, version });
      return { id: m!.id, version };
    },
  });

  r.query({
    name: 'view.import_column_maps',
    description: m('Mapeos de columnas guardados (la última versión de cada uno).'),
    permission: 'import.create',
    input: z.object({ command: z.string().optional() }),
    async handler(ctx, i) {
      return ctx.db`SELECT DISTINCT ON (name) id, name, command_name, version, mapping, suggested_by_ai, created_at
        FROM wms.import_column_map WHERE org_id = ${ctx.orgId} AND (${i.command ?? null}::text IS NULL OR command_name = ${i.command ?? null})
        ORDER BY name, version DESC`;
    },
  });

  r.query({
    name: 'view.import_reconciliation',
    description: m('Conciliación de una carga de inventario: lo que decía el archivo contra lo que quedó en el sistema, por artículo y ubicación.'),
    permission: 'import.create',
    input: z.object({ batchId: z.string().uuid() }),
    async handler(ctx, i) {
      const [b] = await ctx.db<{ command_name: string; status: string }[]>`SELECT command_name, status FROM wms.import_batch WHERE id = ${i.batchId} AND org_id = ${ctx.orgId}`;
      if (!b) throw missing(t('No encontré el lote.'));
      if (b.command_name !== 'inventory.load') throw invalid(t('La conciliación es para lotes de inventario inicial.'));
      const rows = await ctx.db<{ warehouse_code: string; location_code: string; sku: string; file_qty: number; loaded_qty: number; system_qty: number }[]>`
        WITH archivo AS (
          SELECT r.input->>'warehouseCode' AS warehouse_code, r.input->>'locationCode' AS location_code, r.input->>'sku' AS sku,
                 sum((r.input->>'qty')::numeric) AS file_qty
          FROM wms.import_row r WHERE r.batch_id = ${i.batchId} AND r.status <> 'invalid' GROUP BY 1, 2, 3
        ), cargado AS (
          SELECT w.code AS warehouse_code, l.code AS location_code, it.sku, sum(m.qty) AS loaded_qty
          FROM wms.inventory_movement m JOIN wms.location l ON l.id = m.to_location_id JOIN wms.warehouse w ON w.id = l.warehouse_id
          JOIN wms.item it ON it.id = m.item_id
          WHERE m.import_batch_id = ${i.batchId} AND NOT EXISTS (SELECT 1 FROM wms.inventory_movement c WHERE c.corrects_movement_id = m.id)
          GROUP BY 1, 2, 3
        )
        SELECT a.warehouse_code, a.location_code, a.sku, a.file_qty::float, coalesce(c.loaded_qty, 0)::float AS loaded_qty,
          coalesce((SELECT sum(bal.qty) FROM wms.inventory_balance bal JOIN wms.location l ON l.id = bal.location_id
                    JOIN wms.warehouse w ON w.id = l.warehouse_id JOIN wms.item it ON it.id = bal.item_id
                    WHERE w.org_id = ${ctx.orgId} AND w.code = a.warehouse_code AND l.code = a.location_code AND it.sku = a.sku), 0)::float AS system_qty
        FROM archivo a LEFT JOIN cargado c USING (warehouse_code, location_code, sku)
        ORDER BY a.warehouse_code, a.location_code, a.sku`;
      const differences = rows.filter((r) => Math.abs(r.file_qty - r.loaded_qty) > 1e-9);
      return {
        status: b.status,
        lines: rows.length,
        fileUnits: rows.reduce((t, r) => t + r.file_qty, 0),
        loadedUnits: rows.reduce((t, r) => t + r.loaded_qty, 0),
        matches: differences.length === 0,
        differences,
        rows,
        note: t('system_qty es el saldo actual; puede diferir de lo cargado si ya hubo operación después de la migración.'),
      };
    },
  });

  r.query({
    name: 'view.import_batches',
    description: m('Lotes de migración con sus conteos.'),
    permission: 'import.create',
    input: z.object({}),
    async handler(ctx) {
      return ctx.db`SELECT id, command_name, file_name, status, total_rows, valid_rows, invalid_rows, applied_rows, failed_rows, created_at, note
        FROM wms.import_batch WHERE org_id = ${ctx.orgId} ORDER BY created_at DESC LIMIT 200`;
    },
  });

  r.query({
    name: 'view.import_rows',
    description: m('Filas de un lote, con su error si lo hay.'),
    permission: 'import.create',
    input: z.object({ batchId: z.string().uuid(), status: z.string().optional(), limit: z.number().int().max(20000).default(1000) }),
    async handler(ctx, i) {
      return ctx.db`SELECT row_no, status, error, input, result FROM wms.import_row
        WHERE batch_id = ${i.batchId} AND org_id = ${ctx.orgId} AND (${i.status ?? null}::text IS NULL OR status = ${i.status ?? null})
        ORDER BY row_no LIMIT ${i.limit}`;
    },
  });

  void getServices;
  void defaultOwner;
}

export { toJsonSchema };
