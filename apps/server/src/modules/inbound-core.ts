// Núcleo de entradas: reglas que se revisan al recibir cada línea, registro
// de discrepancias, inspecciones de calidad y creación de tareas de acomodo.
// Lo usan inbound.ts (recepción), inbound-quality.ts (calidad) e
// inbound-putaway.ts (acomodo). Aquí no se registran comandos.
//
// Idea general de una recepción en piso:
//   1. Llega el camión (con o sin cita) y se abre una recepción en un andén,
//      contra un ASN, una orden de compra, un traspaso o "ciega".
//   2. Por cada cosa que se escanea se revisan las reglas del artículo,
//      del documento y del proveedor (evaluateLine). Lo que no se puede
//      recibir se rechaza con un mensaje claro; lo que es dudoso pide
//      aprobación o se recibe en cuarentena.
//   3. Lo recibido entra al andén con un movimiento inmutable y nace su
//      tarea de acomodo con ubicación sugerida.
//   4. Al cerrar, se compara contra el documento y se registran faltantes y
//      sobrantes como discrepancias (y se avisa por evento).
import { z } from 'zod';
import { RECEIPT_OVER_TOLERANCE, RECEIVE_TO_QUARANTINE, REQUIRE_TEMPERATURE, defineSetting, resolveSetting } from '../core/config.js';
import { AppError, conflict, invalid, missing } from '../core/errors.js';
import { applyMovement, type MovementCategory, type StockStatus } from '../core/inventory.js';
import {
  PUTAWAY_RELEASE, PUTAWAY_STAGING_LOCATION, PUTAWAY_TWO_STEP, suggestInboundLocation,
} from '../core/putaway-rules.js';
import type { CommandContext } from '../core/types.js';
import { ensureLot, itemForCommand, type ItemRef } from './lookup.js';
import { stageOn, triggerOn } from './process-gates.js';
import { m, t } from '../idiomas/index.js';

// ---------------------------------------------------------------------
// Ajustes de entradas (multinivel). Ver docs/procesos/entradas.md.
// ---------------------------------------------------------------------
const itemScopes = ['org', 'warehouse', 'owner', 'item_class', 'item'] as const;

export const OVER_RECEIPT_ACTION = defineSetting({
  key: 'inbound.over_receipt_action',
  label: m('Qué hacer al recibir de más'),
  description: m('Cuando se rebasa la tolerancia de recepción de más: approve = pide aprobación de otra persona; reject = no se recibe.'),
  default: 'approve' as 'approve' | 'reject',
  schema: z.enum(['approve', 'reject']),
  scopes: [...itemScopes],
});

export const UNEXPECTED_ITEM_ACTION = defineSetting({
  key: 'inbound.unexpected_item_action',
  label: m('Artículo que no viene en el documento'),
  description: m('reject = no se recibe; approve = se recibe con aprobación; accept = se recibe y queda como discrepancia.'),
  default: 'reject' as 'reject' | 'approve' | 'accept',
  schema: z.enum(['reject', 'approve', 'accept']),
  scopes: ['org', 'warehouse', 'owner'],
});

export const MIN_RECEIPT_SHELF_LIFE = defineSetting({
  key: 'inbound.min_shelf_life_days',
  label: m('Vida útil mínima para recibir (días)'),
  description: m('Lotes que caducan antes de estos días no se reciben como disponibles. 0 = no se revisa (lo caducado nunca se recibe).'),
  default: 0,
  schema: z.number().int().min(0),
  scopes: [...itemScopes],
});

export const SHORT_SHELF_LIFE_ACTION = defineSetting({
  key: 'inbound.short_shelf_life_action',
  label: m('Qué hacer con vida útil corta'),
  description: m('reject = no se recibe; quarantine = entra retenido para calidad; approve = se recibe con aprobación.'),
  default: 'reject' as 'reject' | 'quarantine' | 'approve',
  schema: z.enum(['reject', 'quarantine', 'approve']),
  scopes: [...itemScopes],
});

export const TEMPERATURE_RANGE = defineSetting({
  key: 'inbound.temperature_range_c',
  label: m('Rango de temperatura al recibir (°C)'),
  description: m('Temperatura aceptable al recibir, por ejemplo {"min":0,"max":5} para refrigerados. Vacío = no se revisa.'),
  default: null as { min: number; max: number } | null,
  schema: z.object({ min: z.number(), max: z.number() }).refine((r) => r.min <= r.max, m('El mínimo debe ser menor o igual al máximo')).nullable() as never,
  scopes: ['org', 'warehouse', 'item_class', 'item'],
});

export const TEMPERATURE_ACTION = defineSetting({
  key: 'inbound.temperature_out_of_range_action',
  label: m('Qué hacer con temperatura fuera de rango'),
  description: m('reject = no se recibe (se rechaza en andén); quarantine = entra retenido para que calidad dictamine.'),
  default: 'reject' as 'reject' | 'quarantine',
  schema: z.enum(['reject', 'quarantine']),
  scopes: ['org', 'warehouse', 'item_class', 'item'],
});

export const ALLOW_KEYED_ENTRY = defineSetting({
  key: 'inbound.allow_keyed_entry',
  label: m('Permitir teclear el código si no lee'),
  description: m('Si el código de barras no lee, se puede teclear el SKU. Queda registrado para reetiquetar o reclamar al proveedor.'),
  default: true,
  schema: z.boolean(),
  scopes: [...itemScopes],
});

export const APPOINTMENT_POLICY = defineSetting({
  key: 'inbound.appointment_policy',
  label: m('Llegadas sin cita'),
  description: m('none = no se revisa; warn = se recibe y queda registrado; approve = recibir sin cita necesita aprobación.'),
  default: 'warn' as 'none' | 'warn' | 'approve',
  schema: z.enum(['none', 'warn', 'approve']),
  scopes: ['org', 'warehouse', 'owner'],
});

export const ARRIVAL_TOLERANCE = defineSetting({
  key: 'inbound.arrival_tolerance_minutes',
  label: m('Tolerancia de llegada (minutos)'),
  description: m('Minutos antes o después de la cita en los que la llegada cuenta como a tiempo.'),
  default: 30,
  schema: z.number().int().min(0),
  scopes: ['org', 'warehouse'],
});

const qaPolicySchema = z.object({
  required: z.boolean(),
  sampleMode: z.enum(['percent', 'fixed']).default('percent'),
  sampleValue: z.number().min(0).default(10),
});
export type QaPolicy = z.infer<typeof qaPolicySchema>;

export const QA_INSPECTION = defineSetting<QaPolicy>({
  key: 'inbound.qa_inspection',
  label: m('Inspección de calidad al recibir'),
  description: m('Si required es true, lo recibido queda retenido (cuarentena) hasta que calidad dictamine. La muestra es un porcentaje o una cantidad fija.'),
  default: { required: false, sampleMode: 'percent', sampleValue: 10 },
  schema: qaPolicySchema as never,
  scopes: [...itemScopes],
});

export const QA_BY_SUPPLIER = defineSetting<(QaPolicy & { supplierCode: string })[]>({
  key: 'inbound.qa_inspection_by_supplier',
  label: m('Inspección de calidad por proveedor'),
  description: m('Reglas por proveedor. Gana sobre dueño, almacén y organización; pierde contra una regla puesta en el artículo o su clase.'),
  default: [],
  schema: z.array(qaPolicySchema.extend({ supplierCode: z.string().min(1) })) as never,
  scopes: ['org', 'warehouse'],
});

export const UNKNOWN_ITEM_LOCATION = defineSetting({
  key: 'inbound.unknown_item_location',
  label: m('Ubicación de pendientes (artículo desconocido)'),
  description: m('Código de la ubicación donde se deja lo que llega sin alta en el maestro. Vacío = se queda en el andén.'),
  default: '',
  schema: z.string().max(64),
  scopes: ['org', 'warehouse'],
});

export const CROSSDOCK_MODE = defineSetting({
  key: 'inbound.crossdock_mode',
  label: m('Ofrecer cross-dock al recibir'),
  description: m('suggest = al recibir algo que un pedido espera, se ofrece mandarlo directo a preparación; off = no se ofrece.'),
  default: 'suggest' as 'off' | 'suggest',
  schema: z.enum(['off', 'suggest']),
  scopes: [...itemScopes],
});

// ---------------------------------------------------------------------
// Lecturas comunes
// ---------------------------------------------------------------------
export interface ReceiptRow {
  id: string;
  warehouse_id: string;
  asn_id: string | null;
  owner_id: string;
  receipt_number: string;
  dock_location_id: string;
  status: string;
  // del documento (si hay)
  doc_kind: string | null;
  doc_number: string | null;
  supplier_id: string | null;
  supplier_code: string | null;
}

// Lecturas sin candado ya hechas en el comando (scope y aprobación leen la misma
// recepción). La lectura con candado (la del handler) siempre va a la base.
const receiptsByCommand = new WeakMap<object, Map<string, Promise<ReceiptRow>>>();

export async function loadReceipt(ctx: CommandContext, id: string, lock = true): Promise<ReceiptRow> {
  if (!lock) {
    let seen = receiptsByCommand.get(ctx);
    if (!seen) receiptsByCommand.set(ctx, (seen = new Map()));
    let found = seen.get(id);
    if (!found) {
      found = readReceipt(ctx, id, false);
      seen.set(id, found);
      found.catch(() => seen!.delete(id));
    }
    return found;
  }
  return readReceipt(ctx, id, true);
}

async function readReceipt(ctx: CommandContext, id: string, lock: boolean): Promise<ReceiptRow> {
  // Con candado: el FOR UPDATE se manda primero y la lectura en la misma ida y
  // vuelta; Postgres las corre en orden, así que la lectura ve la fila ya bloqueada.
  // (Promise.all: si el candado falla, ese es el error que se reporta.)
  const locked = lock ? ctx.tx`SELECT id FROM wms.receipt WHERE id = ${id} FOR UPDATE`.execute() : null;
  const [rows] = await Promise.all([ctx.tx<ReceiptRow[]>`
    SELECT r.id, r.warehouse_id, r.asn_id, r.owner_id, r.receipt_number, r.dock_location_id, r.status,
           a.doc_kind, a.asn_number AS doc_number, a.supplier_id, p.code AS supplier_code
    FROM wms.receipt r LEFT JOIN wms.asn a ON a.id = r.asn_id LEFT JOIN wms.partner p ON p.id = a.supplier_id
    WHERE r.id = ${id} AND r.org_id = ${ctx.orgId}`, locked]);
  if (!rows[0]) throw missing(t('No encontré la recepción.'));
  return rows[0];
}

/** Cómo se llama el documento en los mensajes. */
export function docLabel(kind: string | null): string {
  return kind === 'purchase_order' ? t('la orden de compra') : kind === 'transfer' ? t('el traspaso') : t('el ASN');
}

/** Busca el artículo; si no existe, explica qué hacer en piso. */
export async function findItem(ctx: CommandContext, code: string, ownerId: string) {
  try {
    return await itemForCommand(ctx, code, ownerId);
  } catch (err) {
    if (err instanceof AppError && err.code === 'not_found') {
      throw missing(t('No encontré el artículo "{code}". Si no está dado de alta, recíbelo como desconocido (receipt.receive_unknown); si el código de barras no leyó bien, teclea el SKU.', { code }), { scannedCode: code });
    }
    throw err;
  }
}

/** Factor de la unidad de medida indicada (PZA, CAJA, TARIMA...). */
export async function uomFactor(ctx: CommandContext, item: ItemRef & { factor: number }, uom?: string): Promise<number> {
  if (!uom || uom === item.base_uom) return uom ? 1 : item.factor;
  const [u] = await ctx.tx<{ factor: number }[]>`SELECT factor::float FROM wms.item_uom WHERE item_id = ${item.id} AND uom = ${uom}`;
  if (!u) throw invalid(t('{sku} no tiene la unidad {uom}. Unidades válidas: {base_uom} y las dadas de alta en el artículo.', { sku: item.sku, uom, base_uom: item.base_uom }));
  return u.factor;
}

// ---------------------------------------------------------------------
// Discrepancias (también sirven como cola de investigación)
// ---------------------------------------------------------------------
export type DiscrepancyKind =
  | 'short' | 'over' | 'not_on_asn' | 'unknown_item' | 'damaged' | 'refused' | 'keyed_entry'
  | 'late_arrival' | 'early_arrival' | 'no_appointment' | 'short_shelf_life' | 'temperature'
  | 'correction' | 'putaway_overflow' | 'putaway_override' | 'lot_mismatch';

export async function recordDiscrepancy(ctx: CommandContext, d: {
  warehouseId: string; kind: DiscrepancyKind; receiptId?: string | null; asnId?: string | null; asnLineId?: string | null;
  receiptLineId?: string | null; itemId?: string | null; qty?: number | null; expectedQty?: number | null; receivedQty?: number | null;
  scannedCode?: string | null; description?: string | null; reasonCode?: string | null; detail?: Record<string, unknown>;
  /** Las informativas nacen resueltas; las que alguien debe atender nacen abiertas. */
  open?: boolean;
}): Promise<string> {
  const open = d.open ?? true;
  const [row] = await ctx.tx<{ id: string }[]>`
    INSERT INTO wms.receipt_discrepancy (org_id, warehouse_id, receipt_id, asn_id, asn_line_id, receipt_line_id, item_id, kind, qty,
                                         expected_qty, received_qty, scanned_code, description, reason_code, detail, status,
                                         resolved_at, resolution, created_by)
    VALUES (${ctx.orgId}, ${d.warehouseId}, ${d.receiptId ?? null}, ${d.asnId ?? null}, ${d.asnLineId ?? null}, ${d.receiptLineId ?? null},
            ${d.itemId ?? null}, ${d.kind}, ${d.qty ?? null}, ${d.expectedQty ?? null}, ${d.receivedQty ?? null}, ${d.scannedCode ?? null},
            ${d.description ?? null}, ${d.reasonCode ?? null}, ${ctx.tx.json((d.detail ?? {}) as never)}, ${open ? 'open' : 'resolved'},
            ${open ? null : ctx.tx`now()`}, ${open ? null : t('Informativa')}, ${ctx.actor.id})
    RETURNING id`;
  await ctx.emit('receipt.discrepancy', {
    discrepancyId: row!.id, kind: d.kind, receiptId: d.receiptId ?? null, asnId: d.asnId ?? null, itemId: d.itemId ?? null, qty: d.qty ?? null,
  });
  return row!.id;
}

// ---------------------------------------------------------------------
// Calidad
// ---------------------------------------------------------------------

/**
 * Política de inspección para un artículo recibido de un proveedor.
 * Orden: regla del artículo o su clase > regla del proveedor > dueño/almacén/organización.
 */
export async function qaPolicyFor(ctx: CommandContext, rec: ReceiptRow, itemId: string): Promise<QaPolicy> {
  const policy = await qaPolicyFromSettings(ctx, rec, itemId);
  // Diseñador de procesos: si la etapa "Inspección de calidad" está apagada en el
  // proceso Recepción publicado (o su condición no se cumple), no se retiene por
  // política. La muestra se conserva por si se retiene por otra causa.
  if (policy.required && !(await stageOn(ctx, rec.warehouse_id, 'recepcion', 'inspeccion_calidad', { itemId, ownerId: rec.owner_id }))) {
    return { ...policy, required: false };
  }
  return policy;
}

async function qaPolicyFromSettings(ctx: CommandContext, rec: ReceiptRow, itemId: string): Promise<QaPolicy> {
  const sctx = { warehouseId: rec.warehouse_id, itemId, ownerId: rec.owner_id };
  const base = await resolveSetting<QaPolicy>(ctx.tx, ctx.orgId, QA_INSPECTION.key, sctx);
  if (base.source.scopeKind === 'item' || base.source.scopeKind === 'item_class') return base.value;
  if (rec.supplier_code) {
    const bySupplier = (await resolveSetting<(QaPolicy & { supplierCode: string })[]>(ctx.tx, ctx.orgId, QA_BY_SUPPLIER.key, { warehouseId: rec.warehouse_id })).value;
    const rule = bySupplier.find((r) => r.supplierCode === rec.supplier_code);
    if (rule) return rule;
  }
  return base.value;
}

/** Tamaño de muestra: porcentaje (redondeado hacia arriba, mínimo 1) o cantidad fija (sin pasar de lo recibido). */
export function sampleSize(policy: QaPolicy, qty: number): number {
  if (policy.sampleMode === 'fixed') return Math.min(policy.sampleValue, qty);
  return Math.min(qty, Math.max(1, Math.ceil((qty * policy.sampleValue) / 100)));
}

export async function createInspection(ctx: CommandContext, p: {
  rec: ReceiptRow; receiptLineId: string; itemId: string; lotId: string | null; serial: string | null; lpnId: string | null;
  locationId: string; qty: number; sampleQty: number; holdReason: string;
}) {
  const [seq] = await ctx.tx<{ n: number }[]>`SELECT nextval('wms.inspection_number_seq')::int AS n`;
  const number = `INS-${String(seq!.n).padStart(6, '0')}`;
  const [row] = await ctx.tx<{ id: string }[]>`
    INSERT INTO wms.inbound_inspection (org_id, warehouse_id, inspection_number, receipt_id, receipt_line_id, item_id, owner_id, lot_id,
                                        serial, lpn_id, supplier_id, location_id, qty, sample_qty, hold_reason, created_by)
    VALUES (${ctx.orgId}, ${p.rec.warehouse_id}, ${number}, ${p.rec.id}, ${p.receiptLineId}, ${p.itemId}, ${p.rec.owner_id}, ${p.lotId},
            ${p.serial}, ${p.lpnId}, ${p.rec.supplier_id}, ${p.locationId}, ${p.qty}, ${p.sampleQty}, ${p.holdReason}, ${ctx.actor.id})
    RETURNING id`;
  await ctx.emit('inspection.created', { inspectionId: row!.id, inspectionNumber: number, receiptId: p.rec.id, qty: p.qty, sampleQty: p.sampleQty });
  return { id: row!.id, number };
}

// ---------------------------------------------------------------------
// Acomodo
// ---------------------------------------------------------------------
export interface PutawayTaskInput {
  warehouseId: string; itemId: string; ownerId: string; lotId: string | null; fromLocationId: string; qty: number; status: StockStatus;
  receiptId: string; serial: string | null; lpnId: string | null; inspectionId?: string | null;
  /** 2 = segundo paso del acomodo en dos pasos (ya está en la zona intermedia). */
  step?: 2;
  excludeLocationIds?: string[];
}

/**
 * Crea la tarea de acomodo con su ubicación sugerida. Aplica: misma tarima
 * junta, reglas de acomodo, desborde, dos pasos y liberación manual.
 */
export async function createPutawayTask(ctx: CommandContext, p: PutawayTaskInput) {
  const sctx = { warehouseId: p.warehouseId, itemId: p.itemId, ownerId: p.ownerId };
  let suggestion: { locationId: string; locationCode: string; strategy: string; reason: string; overflow?: boolean } | null = null;

  // Lo que viene en la misma tarima (LPN) va al mismo destino.
  if (p.lpnId) {
    const [same] = await ctx.tx<{ id: string; code: string }[]>`
      SELECT l.id, l.code FROM wms.task t
      JOIN wms.location l ON l.id = coalesce((t.payload->>'finalLocationId')::uuid, t.to_location_id)
      WHERE t.org_id = ${ctx.orgId} AND t.kind = 'putaway' AND t.status IN ('open','assigned','in_progress')
        AND t.payload->>'lpnId' = ${p.lpnId} AND coalesce(t.payload->>'status','available') = ${p.status}
      ORDER BY t.created_at LIMIT 1`;
    if (same) suggestion = { locationId: same.id, locationCode: same.code, strategy: 'lpn', reason: t('Misma tarima (LPN): va junto') };
  }
  suggestion ??= await suggestInboundLocation(ctx.tx, ctx.orgId, {
    warehouseId: p.warehouseId, itemId: p.itemId, lotId: p.lotId, qty: p.qty, status: p.status, excludeLocationIds: p.excludeLocationIds,
  });

  // Acomodo en dos pasos: primero a la zona intermedia.
  let toLocationId = suggestion?.locationId ?? null;
  let step: 1 | 2 | null = p.step ?? null;
  // Dos pasos: lo pide el ajuste y la etapa "dos_pasos" del proceso Acomodo publicado no está apagada.
  if (!p.step && p.status === 'available' && (await resolveSetting<boolean>(ctx.tx, ctx.orgId, PUTAWAY_TWO_STEP.key, sctx)).value
    && (await stageOn(ctx, p.warehouseId, 'acomodo', 'dos_pasos', { itemId: p.itemId, ownerId: p.ownerId }))) {
    const code = (await resolveSetting<string>(ctx.tx, ctx.orgId, PUTAWAY_STAGING_LOCATION.key, sctx)).value;
    if (!code) throw invalid(t('El acomodo en dos pasos está activo pero falta la ubicación intermedia (inbound.putaway_staging_location).'));
    const [stg] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.location WHERE warehouse_id = ${p.warehouseId} AND code = ${code} AND archived_at IS NULL`;
    if (!stg) throw missing(t('No encontré la ubicación intermedia "{code}".', { code }));
    toLocationId = stg.id;
    step = 1;
  }

  // Detenida (la libera supervisión) si el ajuste dice "manual" o si el disparador
  // "Acomodo listo al recibir" está apagado en el proceso Recepción publicado.
  // El segundo paso del acomodo en dos pasos nunca se detiene: ya se estaba trabajando.
  const held = (await resolveSetting<string>(ctx.tx, ctx.orgId, PUTAWAY_RELEASE.key, sctx)).value === 'manual'
    || (!p.step && !(await triggerOn(ctx, p.warehouseId, 'recepcion', 'acomodo_al_recibir')));
  const payload = {
    status: p.status, serial: p.serial, lpnId: p.lpnId, inspectionId: p.inspectionId ?? null,
    strategy: suggestion?.strategy ?? null, reason: suggestion?.reason ?? t('Sin ubicación disponible: elige una y avisa al supervisor'),
    step, finalLocationId: step === 1 ? (suggestion?.locationId ?? null) : null, held,
  };
  const [putaway] = await ctx.tx<{ id: string }[]>`
    INSERT INTO wms.task (org_id, warehouse_id, kind, priority, reference_kind, reference_id, item_id, owner_id, lot_id,
                          from_location_id, to_location_id, qty, payload, created_by)
    VALUES (${ctx.orgId}, ${p.warehouseId}, 'putaway', 50, 'receipt', ${p.receiptId}, ${p.itemId}, ${p.ownerId}, ${p.lotId},
            ${p.fromLocationId}, ${toLocationId}, ${p.qty}, ${ctx.tx.json(payload as never)}, ${ctx.actor.id})
    RETURNING id`;

  if (!suggestion || suggestion.overflow) {
    // Sin lugar: se avisa para que el supervisor libere espacio o reacomode.
    await recordDiscrepancy(ctx, {
      warehouseId: p.warehouseId, kind: 'putaway_overflow', receiptId: p.receiptId, itemId: p.itemId, qty: p.qty,
      detail: { taskId: putaway!.id, overflowLocation: suggestion?.locationCode ?? null, noLocation: !suggestion },
    });
    await ctx.emit(suggestion ? 'putaway.overflow' : 'putaway.no_location', { taskId: putaway!.id, itemId: p.itemId, qty: p.qty, location: suggestion?.locationCode ?? null });
  }
  return { taskId: putaway!.id, suggestion, step, held };
}

// ---------------------------------------------------------------------
// Revisión de una línea antes de recibirla
// ---------------------------------------------------------------------
export interface ReceiveInput {
  sku: string; qty: number; uom?: string; lotCode?: string; expiryDate?: string; serial?: string; lpnCode?: string;
  temperatureC?: number; keyed?: boolean; keyedReason?: string; damagedQty?: number; damageReason?: string; note?: string;
  actualWeightKg?: number;
}

interface DocLine { id: string; expected_qty: number; received_qty: number; lot_code: string | null }

export interface LineEvaluation {
  /** Motivos que piden aprobación de otra persona. */
  approvals: string[];
  /** Motivos para recibir retenido (cuarentena) aunque no haya inspección por política. */
  hold: { kind: DiscrepancyKind; reason: string }[];
  /** Hechos que se registran como discrepancia (sin detener la recepción). */
  notes: { kind: DiscrepancyKind; detail: Record<string, unknown>; reasonCode?: string; expectedQty?: number; receivedQty?: number }[];
  docLines: DocLine[];
}

/**
 * Revisa todas las reglas de la línea. Lanza error si no se puede recibir;
 * si se puede con condiciones, las devuelve. Se usa igual para decidir si
 * pide aprobación y al recibir, así nunca se contradicen.
 */
export async function evaluateLine(ctx: CommandContext, rec: ReceiptRow, item: ItemRef, i: ReceiveInput, units: number): Promise<LineEvaluation> {
  const ev: LineEvaluation = { approvals: [], hold: [], notes: [], docLines: [] };
  const sctx = { warehouseId: rec.warehouse_id, itemId: item.id, ownerId: rec.owner_id };
  const setting = async <T>(key: string) => (await resolveSetting<T>(ctx.tx, ctx.orgId, key, sctx)).value;

  // Lote y caducidad.
  if (item.lot_controlled && !i.lotCode) throw invalid(t('{sku} se controla por lote: captura el lote.', { sku: item.sku }));
  if (item.expiry_controlled && !i.expiryDate) throw invalid(t('{sku} controla caducidad: captura la fecha de caducidad.', { sku: item.sku }));
  if (i.expiryDate) {
    const [d] = await ctx.tx<{ days: number }[]>`SELECT (${i.expiryDate}::date - current_date)::int AS days`;
    const days = d!.days;
    if (days < 0) {
      throw invalid(t('El lote {lotCode} de {sku} está caducado ({expiryDate}). No se recibe: regístralo como rechazo en andén (receipt.refuse).', { lotCode: i.lotCode ?? '', sku: item.sku, expiryDate: i.expiryDate }));
    }
    const minDays = await setting<number>(MIN_RECEIPT_SHELF_LIFE.key);
    if (minDays > 0 && days < minDays) {
      const why = t('{sku} lote {lotCode} caduca en {days} días y el mínimo para recibir es {minDays}', { sku: item.sku, lotCode: i.lotCode ?? '', days, minDays });
      const action = await setting<string>(SHORT_SHELF_LIFE_ACTION.key);
      if (action === 'reject') throw invalid(t('{why}. No se recibe: regístralo como rechazo en andén (receipt.refuse).', { why }));
      if (action === 'approve') ev.approvals.push(why);
      else ev.hold.push({ kind: 'short_shelf_life', reason: why });
      ev.notes.push({ kind: 'short_shelf_life', detail: { days, minDays, action } });
    }
  }

  // Temperatura (cadena de frío).
  if ((await setting<boolean>(REQUIRE_TEMPERATURE.key)) && i.temperatureC === undefined) {
    throw invalid(t('{sku} requiere capturar la temperatura al recibir (cadena de frío).', { sku: item.sku }));
  }
  const range = await setting<{ min: number; max: number } | null>(TEMPERATURE_RANGE.key);
  if (range && i.temperatureC === undefined) throw invalid(t('{sku} requiere capturar la temperatura (rango {min} a {max} °C).', { sku: item.sku, min: range.min, max: range.max }));
  if (range && i.temperatureC !== undefined && (i.temperatureC < range.min || i.temperatureC > range.max)) {
    const why = t('{sku} llegó a {temperatureC} °C, fuera del rango {min} a {max} °C', { sku: item.sku, temperatureC: i.temperatureC, min: range.min, max: range.max });
    if ((await setting<string>(TEMPERATURE_ACTION.key)) === 'reject') throw invalid(t('{why}. No se recibe: regístralo como rechazo en andén (receipt.refuse).', { why }));
    ev.hold.push({ kind: 'temperature', reason: why });
    ev.notes.push({ kind: 'temperature', detail: { temperatureC: i.temperatureC, range } });
  }

  // Código tecleado porque no leyó.
  if (i.keyed) {
    if (!(await setting<boolean>(ALLOW_KEYED_ENTRY.key))) throw invalid(t('Para {sku} no se permite teclear el código: hay que escanearlo o reetiquetar.', { sku: item.sku }));
    ev.notes.push({ kind: 'keyed_entry', detail: { reason: i.keyedReason ?? null }, reasonCode: 'barcode_unreadable' });
  }

  // Serie: una por pieza y nunca repetida.
  if (i.serial) {
    if (item.serial_controlled && units !== 1) throw invalid(t('Con número de serie se recibe una pieza por escaneo.'));
    const [dup] = await ctx.tx<{ code: string }[]>`
      SELECT l.code FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id
      WHERE b.item_id = ${item.id} AND b.serial = ${i.serial} AND b.qty > 0 AND b.warehouse_id = ${rec.warehouse_id} LIMIT 1`;
    if (dup) throw conflict(t('La serie {serial} de {sku} ya existe en el almacén (ubicación {code}). Revisa la etiqueta: no se puede recibir dos veces.', { serial: i.serial, sku: item.sku, code: dup.code }));
  } else if (item.serial_controlled) {
    throw invalid(t('{sku} se controla por número de serie: escanea la serie.', { sku: item.sku }));
  }

  // Contra el documento: que venga en él y que no se pase de la tolerancia.
  if (rec.asn_id) {
    ev.docLines = await ctx.tx<DocLine[]>`
      SELECT id, expected_qty::float, received_qty::float, lot_code FROM wms.asn_line
      WHERE asn_id = ${rec.asn_id} AND item_id = ${item.id} ORDER BY line_no`;
    const doc = docLabel(rec.doc_kind);
    if (!ev.docLines.length) {
      const action = await setting<string>(UNEXPECTED_ITEM_ACTION.key);
      if (action === 'reject') {
        throw invalid(t('{sku} no viene en {doc}. Recíbelo en una recepción ciega, recházalo en andén o pide que corrijan {doc}.', { sku: item.sku, doc }));
      }
      if (action === 'approve') ev.approvals.push(t('{sku} no viene en {doc}', { sku: item.sku, doc }));
      ev.notes.push({ kind: 'not_on_asn', detail: { action } });
    } else {
      // El documento anuncia lotes y llegó otro: se recibe, pero queda para revisar con el proveedor.
      if (i.lotCode && ev.docLines.every((l) => l.lot_code) && !ev.docLines.some((l) => l.lot_code === i.lotCode)) {
        ev.notes.push({ kind: 'lot_mismatch', detail: { expected: ev.docLines.map((l) => l.lot_code), received: i.lotCode } });
      }
      const expected = ev.docLines.reduce((s, l) => s + l.expected_qty, 0);
      const received = ev.docLines.reduce((s, l) => s + l.received_qty, 0);
      const tol = await setting<number>(RECEIPT_OVER_TOLERANCE.key);
      const after = received + units;
      if (after > expected * (1 + tol / 100)) {
        const why = t('Recibir {after} de {sku} cuando {doc} espera {expected} (tolerancia {tol}%)', { after, sku: item.sku, doc, expected, tol });
        if ((await setting<string>(OVER_RECEIPT_ACTION.key)) === 'reject') throw invalid(t('{why}. No se permite recibir de más.', { why }));
        ev.approvals.push(why);
      }
    }
  }
  return ev;
}

// ---------------------------------------------------------------------
// Recibir una línea (lo usan recibir, recibir tarima, corregir e identificar)
// ---------------------------------------------------------------------
export interface ReceiveOptions {
  /** Dónde entra la mercancía; por defecto el andén de la recepción. */
  locationId?: string;
  movementType?: 'receive' | 'correct';
  category?: MovementCategory;
  correctsMovementId?: number | null;
  replacesLineId?: string | null;
  /** Correcciones sobre recepciones ya cerradas. */
  allowClosed?: boolean;
  /** La corrección ya fue aprobada; las condiciones que piden aprobación se aceptan. */
  approved?: boolean;
}

export async function receiveCore(ctx: CommandContext, rec: ReceiptRow, i: ReceiveInput, opts: ReceiveOptions = {}) {
  if (rec.status !== 'open' && !(opts.allowClosed && rec.status === 'closed')) {
    throw conflict(t('La recepción {receipt_number} está {status}.', { receipt_number: rec.receipt_number, status: rec.status }));
  }
  const item = await findItem(ctx, i.sku, rec.owner_id);
  const factor = await uomFactor(ctx, item, i.uom);
  const units = i.qty * factor;
  const damagedUnits = (i.damagedQty ?? 0) * factor;
  if (damagedUnits > units) throw invalid(t('La cantidad dañada no puede ser mayor a la recibida.'));
  if (damagedUnits > 0 && !i.damageReason) throw invalid(t('Indica el motivo del daño (golpe, mojado, abierto, aplastado...).'));

  const ev = await evaluateLine(ctx, rec, item, i, units);
  if (ev.approvals.length && !ctx.approvalId && !opts.approved) {
    throw invalid(t('Esto necesita aprobación de otra persona: {approvals}.', { approvals: ev.approvals.join(' · ') }));
  }
  const sctx = { warehouseId: rec.warehouse_id, itemId: item.id, ownerId: rec.owner_id };
  const locationId = opts.locationId ?? rec.dock_location_id;

  const lot = i.lotCode ? await ensureLot(ctx.tx, ctx.orgId, item.id, i.lotCode, i.expiryDate) : null;
  let lpnId: string | null = null;
  if (i.lpnCode) {
    const [lpn] = await ctx.tx<{ id: string }[]>`
      INSERT INTO wms.lpn (org_id, warehouse_id, code) VALUES (${ctx.orgId}, ${rec.warehouse_id}, ${i.lpnCode})
      ON CONFLICT (warehouse_id, code) DO UPDATE SET code = EXCLUDED.code RETURNING id`;
    lpnId = lpn!.id;
    // Un LPN no puede estar en dos lugares: si ya tiene inventario en otra ubicación, es otra tarima.
    const [elsewhere] = await ctx.tx<{ code: string }[]>`
      SELECT l.code FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id
      WHERE b.lpn_id = ${lpnId} AND b.qty > 0 AND b.location_id <> ${locationId} LIMIT 1`;
    if (elsewhere) throw conflict(t('El LPN {lpnCode} ya tiene inventario en {code}. Usa otra etiqueta para esta tarima.', { lpnCode: i.lpnCode, code: elsewhere.code }));
  }

  // Reparte en las líneas del documento: primero la del mismo lote con pendiente.
  let docLineId: string | null = null;
  if (ev.docLines.length) {
    const ls = ev.docLines;
    const line = ls.find((l) => (!l.lot_code || l.lot_code === i.lotCode) && l.received_qty < l.expected_qty)
      ?? ls.find((l) => !l.lot_code || l.lot_code === i.lotCode) ?? ls[0]!;
    docLineId = line.id;
    await ctx.tx`UPDATE wms.asn_line SET received_qty = received_qty + ${units}, damaged_qty = damaged_qty + ${damagedUnits} WHERE id = ${line.id}`;
  }

  const qa = await qaPolicyFor(ctx, rec, item.id);
  const toQuarantine = (await resolveSetting<boolean>(ctx.tx, ctx.orgId, RECEIVE_TO_QUARANTINE.key, sctx)).value;
  const goodUnits = units - damagedUnits;
  const out: Record<string, unknown> = { qty: units, damagedQty: damagedUnits, keyed: !!i.keyed };

  /** Mete una parte al inventario, con su línea, inspección y acomodo. */
  const receivePart = async (qty: number, status: StockStatus, partLpn: string | null, reasonCode: string | null) => {
    const movementId = await applyMovement(ctx, {
      type: opts.movementType ?? 'receive', category: opts.category, itemId: item.id, ownerId: rec.owner_id, lotId: lot?.id ?? null,
      serial: i.serial ?? null, to: { locationId, lpnId: partLpn, status }, qty, reasonCode,
      note: i.note ?? null, correctsMovementId: opts.correctsMovementId ?? null, reference: { kind: 'receipt', id: rec.id },
      // Peso variable: si la línea se parte (buena y dañada), el peso se reparte en proporción.
      actualWeightKg: i.actualWeightKg != null ? (i.actualWeightKg * qty) / units : null,
    });
    const [line] = await ctx.tx<{ id: string }[]>`
      INSERT INTO wms.receipt_line (org_id, receipt_id, asn_line_id, item_id, lot_id, serial, lpn_id, qty, stock_status, temperature_c,
                                    movement_id, uom, reason_code, note, keyed, replaces_line_id, created_by)
      VALUES (${ctx.orgId}, ${rec.id}, ${docLineId}, ${item.id}, ${lot?.id ?? null}, ${i.serial ?? null}, ${partLpn}, ${qty}, ${status},
              ${i.temperatureC ?? null}, ${movementId}, ${i.uom ?? null}, ${reasonCode}, ${i.note ?? null}, ${!!i.keyed},
              ${opts.replacesLineId ?? null}, ${ctx.actor.id})
      RETURNING id`;
    let inspection: { id: string; number: string } | null = null;
    if (status === 'quarantine') {
      const holdReason = ev.hold[0]?.kind ?? (qa.required ? 'policy' : 'receive_to_quarantine');
      inspection = await createInspection(ctx, {
        rec, receiptLineId: line!.id, itemId: item.id, lotId: lot?.id ?? null, serial: i.serial ?? null, lpnId: partLpn,
        locationId, qty, sampleQty: sampleSize(qa, qty), holdReason,
      });
    }
    const task = await createPutawayTask(ctx, {
      warehouseId: rec.warehouse_id, itemId: item.id, ownerId: rec.owner_id, lotId: lot?.id ?? null, fromLocationId: locationId,
      qty, status, receiptId: rec.id, serial: i.serial ?? null, lpnId: partLpn, inspectionId: inspection?.id ?? null,
    });
    await ctx.tx`UPDATE wms.receipt_line SET putaway_task_id = ${task.taskId}, inspection_id = ${inspection?.id ?? null} WHERE id = ${line!.id}`;
    return { lineId: line!.id, movementId, task, inspection };
  };

  if (goodUnits > 0) {
    const status: StockStatus = qa.required || toQuarantine || ev.hold.length ? 'quarantine' : 'available';
    const part = await receivePart(goodUnits, status, lpnId, null);
    Object.assign(out, {
      receiptLineId: part.lineId, movementId: part.movementId, status, putawayTaskId: part.task.taskId,
      suggestedLocation: part.task.suggestion?.locationCode ?? null, suggestionReason: part.task.suggestion?.reason ?? null,
      putawayStep: part.task.step, putawayHeld: part.task.held,
      inspectionNumber: part.inspection?.number ?? null, holdReasons: ev.hold.map((h) => h.reason),
    });
    for (const n of ev.notes) {
      await recordDiscrepancy(ctx, {
        warehouseId: rec.warehouse_id, kind: n.kind, receiptId: rec.id, asnId: rec.asn_id, asnLineId: docLineId, receiptLineId: part.lineId,
        itemId: item.id, qty: goodUnits, reasonCode: n.reasonCode ?? null, detail: n.detail,
        // Lo tecleado y lo no esperado requieren seguimiento; lo demás ya quedó retenido o aprobado.
        open: n.kind === 'keyed_entry' || n.kind === 'not_on_asn' || n.kind === 'lot_mismatch',
      });
    }
    if (status === 'available') out.crossdock = await crossdockOptions(ctx, rec, item.id);
  }
  if (damagedUnits > 0) {
    // Lo dañado se separa: estado dañado, sin tarima, y va a devoluciones.
    const part = await receivePart(damagedUnits, 'damaged', null, i.damageReason ?? 'damaged');
    out.damaged = { receiptLineId: part.lineId, movementId: part.movementId, putawayTaskId: part.task.taskId, suggestedLocation: part.task.suggestion?.locationCode ?? null };
    out.receiptLineId ??= part.lineId;
    await recordDiscrepancy(ctx, {
      warehouseId: rec.warehouse_id, kind: 'damaged', receiptId: rec.id, asnId: rec.asn_id, asnLineId: docLineId, receiptLineId: part.lineId,
      itemId: item.id, qty: damagedUnits, reasonCode: i.damageReason ?? null, detail: { note: i.note ?? null },
    });
  }
  return out;
}

/** Pedidos abiertos que esperan este artículo: candidatos a cross-dock. */
export async function crossdockOptions(ctx: CommandContext, rec: ReceiptRow, itemId: string) {
  const mode = (await resolveSetting<string>(ctx.tx, ctx.orgId, CROSSDOCK_MODE.key, { warehouseId: rec.warehouse_id, itemId, ownerId: rec.owner_id })).value;
  if (mode === 'off') return [];
  return ctx.tx<{ order_id: string; order_number: string; needs: number; priority: number }[]>`
    SELECT o.id AS order_id, o.order_number, (ol.qty - ol.allocated_qty - ol.short_qty)::float AS needs, o.priority
    FROM wms.order_line ol JOIN wms.outbound_order o ON o.id = ol.order_id
    WHERE ol.item_id = ${itemId} AND o.warehouse_id = ${rec.warehouse_id} AND o.owner_id = ${rec.owner_id}
      AND o.status IN ('open','partially_allocated') AND ol.qty - ol.allocated_qty - ol.short_qty > 0
    ORDER BY o.priority, o.created_at LIMIT 10`;
}
