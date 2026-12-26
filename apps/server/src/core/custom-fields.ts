// Campos personalizados por entidad.
//
// Cada almacén necesita datos propios que el núcleo no trae: el número de
// registro sanitario de un medicamento, la temporada de una prenda, el
// número de parte del fabricante de una refacción, el centro de costos de un
// pedido o la placa del sello en un ASN. Aquí se definen sin programar:
//
//   custom_field.define  → código, etiqueta, tipo (texto, número, fecha,
//                          lista, sí/no), obligatorio, valores permitidos.
//   Los comandos de alta y edición (item.create, location.update,
//   order.create...) aceptan `customFields: { codigo: valor }` y los validan
//   aquí, dentro de la misma transacción.
//
// Los valores viven en wms.custom_field_value (ver la migración 130 para el
// porqué). Para leerlos desde reglas o reportes usa getCustomValues() o la
// función SQL wms.custom_values(entidad, id).
import { z } from 'zod';
import type { Db, Tx } from '../db/client.js';
import { invalid, missing } from './errors.js';
import type { CommandContext } from './types.js';
import { m, minuscula, t } from '../idiomas/index.js';

/** Entidades que aceptan campos personalizados, con su nombre para personas. */
export const CUSTOM_ENTITIES = {
  item: m('Artículo'),
  location: m('Ubicación'),
  owner: m('Dueño de inventario'),
  partner: m('Proveedor, cliente o transportista'),
  order: m('Pedido de salida'),
  order_line: m('Línea de pedido'),
  asn: m('Aviso de llegada (ASN) u orden de compra'),
  receipt: m('Recepción'),
  lpn: m('LPN (tarima o caja con etiqueta)'),
} as const;
export type CustomEntity = keyof typeof CUSTOM_ENTITIES;
export const customEntitySchema = z.enum(Object.keys(CUSTOM_ENTITIES) as [CustomEntity, ...CustomEntity[]]);

export const CUSTOM_TYPES = ['text', 'number', 'date', 'list', 'boolean'] as const;
export type CustomType = (typeof CUSTOM_TYPES)[number];

export interface CustomFieldDef {
  id: string;
  entity: CustomEntity;
  code: string;
  label: string;
  data_type: CustomType;
  required: boolean;
  options: string[];
  min_value: number | null;
  max_value: number | null;
  max_length: number | null;
}

/**
 * Entrada `customFields` para los comandos de alta y edición. El metadato
 * x-custom-fields le dice a la pantalla genérica qué entidad es, para pintar
 * un campo por cada definición en vez de pedir JSON.
 */
export function customFieldsInput(entity: CustomEntity) {
  return z.record(z.string(), z.unknown()).optional()
    .describe(t('Campos personalizados de {entity}: { "codigo": valor }. Se definen en Campos personalizados.', { entity: minuscula(CUSTOM_ENTITIES[entity]) }))
    .meta({ 'x-custom-fields': entity });
}

/** Definiciones vigentes (no archivadas) de una entidad. */
export async function loadFieldDefs(db: Db | Tx, orgId: string, entity: CustomEntity): Promise<CustomFieldDef[]> {
  return db<CustomFieldDef[]>`
    SELECT id, entity, code, label, data_type, required, options, min_value::float, max_value::float, max_length
    FROM wms.custom_field WHERE org_id = ${orgId} AND entity = ${entity} AND archived_at IS NULL
    ORDER BY sort_order, code`;
}

const TRUE_WORDS = ['true', 'si', m('sí'), 'yes', '1', 'x'];
const FALSE_WORDS = ['false', 'no', '0'];

/**
 * Convierte y valida un valor según el tipo del campo. Acepta lo que llega de
 * un formulario o de un archivo de Excel (texto) además del tipo nativo.
 * Devuelve null cuando el valor viene vacío (quitar el valor).
 */
export function coerceCustomValue(def: Pick<CustomFieldDef, 'code' | 'label' | 'data_type' | 'options' | 'min_value' | 'max_value' | 'max_length'>, raw: unknown): unknown {
  if (raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '')) return null;
  const name = `"${def.label}" (${def.code})`;
  switch (def.data_type) {
    case 'text': {
      if (typeof raw !== 'string' && typeof raw !== 'number') throw invalid(t('{name} debe ser texto.', { name }));
      const s = String(raw).trim();
      const max = def.max_length ?? 500;
      if (s.length > max) throw invalid(t('{name} admite hasta {max} caracteres y trae {n}.', { name, max, n: s.length }));
      return s;
    }
    case 'number': {
      const n = typeof raw === 'number' ? raw : Number(String(raw).replace(/,/g, '').trim());
      if (!Number.isFinite(n)) throw invalid(t('{name} debe ser un número y trae "{raw}".', { name, raw: String(raw) }));
      if (def.min_value != null && n < def.min_value) throw invalid(t('{name} debe ser al menos {min_value}; trae {n}.', { name, min_value: def.min_value, n }));
      if (def.max_value != null && n > def.max_value) throw invalid(t('{name} debe ser como máximo {max_value}; trae {n}.', { name, max_value: def.max_value, n }));
      return n;
    }
    case 'date': {
      let s = String(raw).trim();
      // Excel guarda fechas como número de días desde 1899-12-30.
      if (/^\d{4,5}$/.test(s)) s = new Date(Date.UTC(1899, 11, 30) + Number(s) * 86400000).toISOString().slice(0, 10);
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
      const d = m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : null;
      if (!m || !d || d.toISOString().slice(0, 10) !== s) throw invalid(t('{name} debe ser una fecha AAAA-MM-DD y trae "{raw}".', { name, raw: String(raw) }));
      return s;
    }
    case 'list': {
      const s = String(raw).trim();
      // Se acepta sin importar mayúsculas, pero se guarda como está en la lista.
      const hit = def.options.find((o) => o.toLowerCase() === s.toLowerCase());
      if (!hit) throw invalid(t('{name} no acepta "{s}". Valores permitidos: {options}.', { name, s, options: def.options.join(', ') }));
      return hit;
    }
    case 'boolean': {
      if (typeof raw === 'boolean') return raw;
      const s = String(raw).trim().toLowerCase();
      if (TRUE_WORDS.includes(s)) return true;
      if (FALSE_WORDS.includes(s)) return false;
      throw invalid(t('{name} debe ser sí o no y trae "{raw}".', { name, raw: String(raw) }));
    }
  }
}

/** Dueño del registro (si la entidad tiene dueño): sirve para aislar por dueño. */
async function ownerOf(db: Tx, entity: CustomEntity, id: string): Promise<string | null> {
  switch (entity) {
    case 'item': return (await db<{ o: string }[]>`SELECT owner_id AS o FROM wms.item WHERE id = ${id}`)[0]?.o ?? null;
    case 'owner': return id;
    case 'order': return (await db<{ o: string }[]>`SELECT owner_id AS o FROM wms.outbound_order WHERE id = ${id}`)[0]?.o ?? null;
    case 'order_line': return (await db<{ o: string }[]>`SELECT o.owner_id AS o FROM wms.order_line l JOIN wms.outbound_order o ON o.id = l.order_id WHERE l.id = ${id}`)[0]?.o ?? null;
    case 'asn': return (await db<{ o: string }[]>`SELECT owner_id AS o FROM wms.asn WHERE id = ${id}`)[0]?.o ?? null;
    case 'receipt': return (await db<{ o: string }[]>`SELECT owner_id AS o FROM wms.receipt WHERE id = ${id}`)[0]?.o ?? null;
    default: return null; // ubicación, socio y LPN no tienen dueño propio
  }
}

/**
 * Valida y guarda los campos personalizados de un registro.
 *  - creating=true: revisa que vengan todos los obligatorios.
 *  - En edición solo se tocan los campos que vienen; un obligatorio no se puede vaciar.
 *  - Un código que no existe se rechaza (evita errores de dedo que se pierden).
 */
export async function saveCustomFields(
  ctx: CommandContext, entity: CustomEntity, entityId: string, values: Record<string, unknown> | undefined,
  opts: { creating: boolean },
): Promise<Record<string, unknown>> {
  const defs = await loadFieldDefs(ctx.tx, ctx.orgId, entity);
  const given = values ?? {};
  const byCode = new Map(defs.map((d) => [d.code, d]));
  const unknown = Object.keys(given).filter((k) => !byCode.has(k));
  if (unknown.length) {
    const valid = defs.map((d) => d.code).join(', ') || t('ninguno definido');
    throw invalid(t('{entity}: no existe el campo {unknown}. Campos válidos: {valid}.', { entity: t(CUSTOM_ENTITIES[entity]), unknown: unknown.join(', '), valid }));
  }
  const clean: Record<string, unknown> = {};
  for (const def of defs) {
    const provided = Object.prototype.hasOwnProperty.call(given, def.code);
    const value = provided ? coerceCustomValue(def, given[def.code]) : null;
    if (def.required && value === null && (opts.creating || provided)) {
      throw invalid(t('Falta el campo obligatorio "{label}" ({code}) de {entity}.', { label: def.label, code: def.code, entity: minuscula(CUSTOM_ENTITIES[entity]) }));
    }
    if (provided) clean[def.code] = value;
  }
  if (!Object.keys(clean).length) return {};
  const ownerId = await ownerOf(ctx.tx, entity, entityId);
  for (const [codeKey, value] of Object.entries(clean)) {
    const def = byCode.get(codeKey)!;
    await ctx.tx`
      INSERT INTO wms.custom_field_value (org_id, field_id, entity, entity_id, owner_id, value, created_by, updated_by)
      VALUES (${ctx.orgId}, ${def.id}, ${entity}, ${entityId}, ${ownerId},
              -- envuelto en {v: ...} para que un valor vacío quede como JSON null y no como NULL de SQL
              (${ctx.tx.json({ v: value } as never)}::jsonb -> 'v'), ${ctx.actor.id}, ${ctx.actor.id})
      ON CONFLICT (field_id, entity_id) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by`;
  }
  await ctx.audit('custom_field.values', entity, entityId, null, clean);
  return clean;
}

/**
 * Valores de un registro como { codigo: valor }. Es el acceso para el motor
 * de reglas: por ejemplo, una regla de acomodo puede leer
 * `(await getCustomValues(db, orgId, 'item', itemId)).temporada === 'Navidad'`.
 */
export async function getCustomValues(db: Db | Tx, orgId: string, entity: CustomEntity, entityId: string): Promise<Record<string, unknown>> {
  const [row] = await db<{ v: Record<string, unknown> }[]>`
    SELECT coalesce(jsonb_object_agg(f.code, v.value) FILTER (WHERE v.value <> 'null'::jsonb), '{}'::jsonb) AS v
    FROM wms.custom_field_value v JOIN wms.custom_field f ON f.id = v.field_id
    WHERE v.org_id = ${orgId} AND v.entity = ${entity} AND v.entity_id = ${entityId} AND f.archived_at IS NULL`;
  return row?.v ?? {};
}

/** Lo mismo para muchos registros a la vez (para reglas que evalúan listas). */
export async function getCustomValuesMany(db: Db | Tx, orgId: string, entity: CustomEntity, ids: string[]): Promise<Map<string, Record<string, unknown>>> {
  const out = new Map<string, Record<string, unknown>>();
  if (!ids.length) return out;
  const rows = await db<{ entity_id: string; v: Record<string, unknown> }[]>`
    SELECT v.entity_id, jsonb_object_agg(f.code, v.value) AS v
    FROM wms.custom_field_value v JOIN wms.custom_field f ON f.id = v.field_id
    WHERE v.org_id = ${orgId} AND v.entity = ${entity} AND v.entity_id = ANY(${ids}::uuid[])
      AND f.archived_at IS NULL AND v.value <> 'null'::jsonb
    GROUP BY v.entity_id`;
  for (const r of rows) out.set(r.entity_id, r.v);
  return out;
}

// ---------------------------------------------------------------------
// Encontrar el registro por sus códigos (para custom_field.set_values y la
// pantalla): así nadie necesita conocer los uuid.
// ---------------------------------------------------------------------
export const entityRefSchema = z.object({
  entityId: z.string().uuid().optional(),
  sku: z.string().optional(), ownerCode: z.string().optional(), warehouseCode: z.string().optional(),
  code: z.string().optional(), kind: z.enum(['supplier', 'customer', 'carrier']).optional(),
  orderNumber: z.string().optional(), lineNo: z.coerce.number().int().positive().optional(),
  asnNumber: z.string().optional(), receiptNumber: z.string().optional(),
});
export type EntityRef = z.infer<typeof entityRefSchema>;

export interface EntityTarget { id: string; warehouseId: string | null; ownerId: string | null; label: string }

/** Encuentra el registro de la entidad por id o por sus códigos de negocio. */
export async function resolveEntity(db: Tx, orgId: string, entity: CustomEntity, ref: EntityRef): Promise<EntityTarget> {
  const need = (v: unknown, what: string) => {
    if (v === undefined || v === '') throw invalid(t('Para {entity} indica {what} (o su entityId).', { entity: minuscula(CUSTOM_ENTITIES[entity]), what }));
  };
  type Row = { id: string; warehouse_id: string | null; owner_id: string | null; label: string };
  let rows: Row[] = [];
  const id = ref.entityId ?? null;
  switch (entity) {
    case 'item':
      if (!id) need(ref.sku, t('el SKU'));
      rows = await db<Row[]>`SELECT i.id, NULL::uuid AS warehouse_id, i.owner_id, i.sku AS label FROM wms.item i JOIN wms.owner o ON o.id = i.owner_id
        WHERE i.org_id = ${orgId} AND (${id}::uuid IS NULL OR i.id = ${id}) AND (${ref.sku ?? null}::text IS NULL OR i.sku = ${ref.sku ?? null})
          AND (${ref.ownerCode ?? null}::text IS NULL OR o.code = ${ref.ownerCode ?? null}) LIMIT 2`;
      break;
    case 'location':
      if (!id) { need(ref.warehouseCode, t('el almacén')); need(ref.code, t('el código de ubicación')); }
      rows = await db<Row[]>`SELECT l.id, l.warehouse_id, NULL::uuid AS owner_id, l.code AS label FROM wms.location l JOIN wms.warehouse w ON w.id = l.warehouse_id
        WHERE l.org_id = ${orgId} AND (${id}::uuid IS NULL OR l.id = ${id}) AND (${ref.warehouseCode ?? null}::text IS NULL OR w.code = ${ref.warehouseCode ?? null})
          AND (${ref.code ?? null}::text IS NULL OR l.code = ${ref.code ?? null}) LIMIT 2`;
      break;
    case 'owner':
      if (!id) need(ref.code, t('el código del dueño'));
      rows = await db<Row[]>`SELECT id, NULL::uuid AS warehouse_id, id AS owner_id, code AS label FROM wms.owner
        WHERE org_id = ${orgId} AND (${id}::uuid IS NULL OR id = ${id}) AND (${ref.code ?? null}::text IS NULL OR code = ${ref.code ?? null}) LIMIT 2`;
      break;
    case 'partner':
      if (!id) { need(ref.kind, t('el tipo (supplier, customer o carrier)')); need(ref.code, t('el código')); }
      rows = await db<Row[]>`SELECT id, NULL::uuid AS warehouse_id, NULL::uuid AS owner_id, code AS label FROM wms.partner
        WHERE org_id = ${orgId} AND (${id}::uuid IS NULL OR id = ${id}) AND (${ref.kind ?? null}::text IS NULL OR kind = ${ref.kind ?? null})
          AND (${ref.code ?? null}::text IS NULL OR code = ${ref.code ?? null}) LIMIT 2`;
      break;
    case 'order':
    case 'order_line':
      if (!id) need(ref.orderNumber, t('el número de pedido'));
      if (!id && entity === 'order_line') need(ref.lineNo, t('el número de línea'));
      rows = entity === 'order'
        ? await db<Row[]>`SELECT o.id, o.warehouse_id, o.owner_id, o.order_number AS label FROM wms.outbound_order o JOIN wms.owner ow ON ow.id = o.owner_id
            WHERE o.org_id = ${orgId} AND (${id}::uuid IS NULL OR o.id = ${id}) AND (${ref.orderNumber ?? null}::text IS NULL OR o.order_number = ${ref.orderNumber ?? null})
              AND (${ref.ownerCode ?? null}::text IS NULL OR ow.code = ${ref.ownerCode ?? null}) LIMIT 2`
        : await db<Row[]>`SELECT l.id, o.warehouse_id, o.owner_id, o.order_number || '/' || l.line_no AS label
            FROM wms.order_line l JOIN wms.outbound_order o ON o.id = l.order_id JOIN wms.owner ow ON ow.id = o.owner_id
            WHERE l.org_id = ${orgId} AND (${id}::uuid IS NULL OR l.id = ${id}) AND (${ref.orderNumber ?? null}::text IS NULL OR o.order_number = ${ref.orderNumber ?? null})
              AND (${ref.lineNo ?? null}::int IS NULL OR l.line_no = ${ref.lineNo ?? null})
              AND (${ref.ownerCode ?? null}::text IS NULL OR ow.code = ${ref.ownerCode ?? null}) LIMIT 2`;
      break;
    case 'asn':
      if (!id) need(ref.asnNumber, t('el número de ASN u orden de compra'));
      rows = await db<Row[]>`SELECT a.id, a.warehouse_id, a.owner_id, a.asn_number AS label FROM wms.asn a JOIN wms.owner ow ON ow.id = a.owner_id
        WHERE a.org_id = ${orgId} AND (${id}::uuid IS NULL OR a.id = ${id}) AND (${ref.asnNumber ?? null}::text IS NULL OR a.asn_number = ${ref.asnNumber ?? null})
          AND (${ref.ownerCode ?? null}::text IS NULL OR ow.code = ${ref.ownerCode ?? null}) LIMIT 2`;
      break;
    case 'receipt':
      if (!id) need(ref.receiptNumber, t('el número de recepción'));
      rows = await db<Row[]>`SELECT id, warehouse_id, owner_id, receipt_number AS label FROM wms.receipt
        WHERE org_id = ${orgId} AND (${id}::uuid IS NULL OR id = ${id}) AND (${ref.receiptNumber ?? null}::text IS NULL OR receipt_number = ${ref.receiptNumber ?? null}) LIMIT 2`;
      break;
    case 'lpn':
      if (!id) { need(ref.warehouseCode, t('el almacén')); need(ref.code, t('el código del LPN')); }
      rows = await db<Row[]>`SELECT p.id, p.warehouse_id, NULL::uuid AS owner_id, p.code AS label FROM wms.lpn p JOIN wms.warehouse w ON w.id = p.warehouse_id
        WHERE p.org_id = ${orgId} AND (${id}::uuid IS NULL OR p.id = ${id}) AND (${ref.warehouseCode ?? null}::text IS NULL OR w.code = ${ref.warehouseCode ?? null})
          AND (${ref.code ?? null}::text IS NULL OR p.code = ${ref.code ?? null}) LIMIT 2`;
      break;
  }
  if (!rows.length) throw missing(t('No encontré ese registro de {entity}.', { entity: minuscula(CUSTOM_ENTITIES[entity]) }));
  if (rows.length > 1) throw invalid(t('Hay más de un registro de {entity} con esos datos: indica también el dueño (ownerCode).', { entity: minuscula(CUSTOM_ENTITIES[entity]) }));
  const r = rows[0]!;
  return { id: r.id, warehouseId: r.warehouse_id, ownerId: r.owner_id, label: r.label };
}
