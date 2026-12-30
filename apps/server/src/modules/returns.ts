// Devoluciones de cliente (RMA), inspección por pieza, destrucción con
// evidencia y devolución a proveedor (RTV).
//
// Cómo fluye una devolución:
//   1. rma.create       alguien autoriza qué puede regresar el cliente (con su pedido original).
//   2. rma.receive_open se abre la recepción en la mesa de devoluciones (escaneando la RMA).
//   3. rma.receive_line se recibe pieza por pieza; queda en cuarentena hasta inspeccionar.
//   4. rma.inspect      se decide el destino de cada pieza: reacomodar, reacondicionar,
//                       devolver al proveedor, destruir (con aprobación) o cuarentena.
//   5. rma.close        al cerrar se emite "rma.closed" con el resultado por artículo.
//                       El reembolso lo hace el sistema de ventas con ese evento; el WMS no.
//
// Devolución a proveedor (RTV):
//   rtv.create → rtv.pick (desde cuarentena, dañado o retenido) → rtv.ship → evento "rtv.shipped".
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { defineSetting, resolveSetting } from '../core/config.js';
import { conflict, invalid, missing } from '../core/errors.js';
import { applyMovement, type StockStatus } from '../core/inventory.js';
import type { CommandContext } from '../core/types.js';
import { defaultOwner, ensureLot, itemByCode, locationByCode, ownerByCode, warehouseByCode } from './lookup.js';
import { createVasTask } from './vas.js';
import { stageOn } from './process-gates.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const reasonText = z.string().trim().min(3).max(300);
const qtySchema = z.coerce.number().positive();
const stockStatus = z.enum(['available', 'quarantine', 'damaged', 'hold']);

// ---------------------------------------------------------------------
// Ajustes (configurables por organización, almacén, dueño, clase o artículo)
// ---------------------------------------------------------------------

export const RETURNS_ALLOW_WITHOUT_RMA = defineSetting({
  key: 'returns.allow_without_rma',
  label: m('Recibir devoluciones sin RMA'),
  description: m('Si está activo, una devolución que llega sin autorización se recibe creando una RMA "ciega" que se revisa después. Si no, se rechaza.'),
  default: false,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'owner'],
});

export const RETURNS_REQUIRE_ORDER = defineSetting({
  key: 'returns.require_original_order',
  label: m('La RMA exige el pedido original'),
  description: m('Si está activo, toda RMA debe decir de qué pedido embarcado viene y no puede autorizar más de lo que se embarcó.'),
  default: true,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'owner'],
});

export const RETURNS_WINDOW_DAYS = defineSetting({
  key: 'returns.window_days',
  label: m('Plazo para devolver (días)'),
  description: m('Días desde el embarque en que el cliente puede devolver. Fuera de plazo, la RMA necesita aprobación de otra persona. 0 = sin límite.'),
  default: 30,
  schema: z.number().int().min(0),
  scopes: ['org', 'warehouse', 'owner'],
});

export const RETURNS_RMA_VALID_DAYS = defineSetting({
  key: 'returns.rma_valid_days',
  label: m('Vigencia de la RMA (días)'),
  description: m('Días que tiene el cliente para que la devolución llegue al almacén después de autorizarla.'),
  default: 30,
  schema: z.number().int().min(1),
  scopes: ['org', 'warehouse', 'owner'],
});

export const RETURNS_UNKNOWN_SERIAL = defineSetting({
  key: 'returns.unknown_serial_action',
  label: m('Serie que no salió de este almacén'),
  description: m('Qué hacer si llega una serie que no embarcamos (o que salió en otro pedido): rechazarla, o recibirla en cuarentena marcada para investigar.'),
  default: 'reject' as 'reject' | 'quarantine',
  schema: z.enum(['reject', 'quarantine']),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const RETURNS_INSPECTION_REQUIRED = defineSetting({
  key: 'returns.inspection_required',
  label: m('Inspeccionar devoluciones'),
  description: m('Si está activo, lo devuelto entra en cuarentena hasta inspeccionarlo. Si no, lo que llega en buen estado regresa directo a disponible (por ejemplo, una tienda que no inspecciona).'),
  default: true,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const RETURNS_RESTOCK_OPENED = defineSetting({
  key: 'returns.restock_opened',
  label: m('Reacomodar piezas abiertas'),
  description: m('Si está activo, una pieza devuelta con empaque abierto puede volver a disponible. Desactívalo para farmacia o alimentos.'),
  default: true,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

// ---------------------------------------------------------------------
// Carga de registros
// ---------------------------------------------------------------------

interface RmaRow {
  id: string;
  warehouse_id: string;
  owner_id: string;
  rma_number: string;
  order_id: string | null;
  kind: 'authorized' | 'blind';
  status: string;
  reason: string;
  valid_until: string | null;
}

async function loadRma(ctx: CommandContext, id: string, lock = true): Promise<RmaRow> {
  const rows = lock
    ? await ctx.tx<RmaRow[]>`SELECT id, warehouse_id, owner_id, rma_number, order_id, kind, status, reason, valid_until::text
                             FROM wms.rma WHERE id = ${id} AND org_id = ${ctx.orgId} FOR UPDATE`
    : await ctx.tx<RmaRow[]>`SELECT id, warehouse_id, owner_id, rma_number, order_id, kind, status, reason, valid_until::text
                             FROM wms.rma WHERE id = ${id} AND org_id = ${ctx.orgId}`;
  if (!rows[0]) throw missing(t('No encontré la RMA.'));
  return rows[0];
}

async function rmaByNumber(ctx: CommandContext, warehouseId: string, rmaNumber: string): Promise<RmaRow> {
  const rows = await ctx.tx<RmaRow[]>`
    SELECT id, warehouse_id, owner_id, rma_number, order_id, kind, status, reason, valid_until::text
    FROM wms.rma WHERE org_id = ${ctx.orgId} AND warehouse_id = ${warehouseId} AND rma_number = ${rmaNumber}`;
  if (rows.length > 1) throw invalid(t('La RMA "{rmaNumber}" existe para varios dueños: usa su id.', { rmaNumber }));
  if (!rows[0]) throw missing(t('No encontré la RMA "{rmaNumber}".', { rmaNumber }));
  return rows[0];
}

/** Una RMA cerrada, cancelada o vencida ya no recibe nada. */
function assertRmaReceivable(rma: RmaRow) {
  if (rma.status === 'closed' || rma.status === 'cancelled') {
    throw conflict(rma.status === 'closed' ? t('La RMA {number} está cerrada: ya no se puede recibir contra ella.', { number: rma.rma_number }) : t('La RMA {number} está cancelada: ya no se puede recibir contra ella.', { number: rma.rma_number }));
  }
  const today = new Date().toISOString().slice(0, 10);
  if (rma.valid_until && rma.valid_until < today) {
    throw conflict(t('La RMA {rma_number} venció el {valid_until}. Si se va a aceptar, un supervisor puede extenderla (rma.extend).', { rma_number: rma.rma_number, valid_until: rma.valid_until }));
  }
}

interface ReturnReceiptRow { id: string; warehouse_id: string; rma_id: string; location_id: string; status: string }

async function loadReturnReceipt(ctx: CommandContext, id: string, lock = true): Promise<ReturnReceiptRow> {
  const rows = lock
    ? await ctx.tx<ReturnReceiptRow[]>`SELECT id, warehouse_id, rma_id, location_id, status FROM wms.return_receipt WHERE id = ${id} AND org_id = ${ctx.orgId} FOR UPDATE`
    : await ctx.tx<ReturnReceiptRow[]>`SELECT id, warehouse_id, rma_id, location_id, status FROM wms.return_receipt WHERE id = ${id} AND org_id = ${ctx.orgId}`;
  if (!rows[0]) throw missing(t('No encontré la recepción de devolución.'));
  return rows[0];
}

interface ReceiptLineRow {
  id: string; rma_id: string; rma_line_id: string; item_id: string; lot_id: string | null; serial: string | null;
  location_id: string; stock_status: StockStatus; condition: string; flags: string[]; qty: number; inspected_qty: number;
  warehouse_id: string; owner_id: string;
}

async function loadReceiptLine(ctx: CommandContext, id: string): Promise<ReceiptLineRow> {
  const [l] = await ctx.tx<ReceiptLineRow[]>`
    SELECT rl.id, rl.rma_id, rl.rma_line_id, rl.item_id, rl.lot_id, rl.serial, rl.location_id, rl.stock_status, rl.condition, rl.flags,
           rl.qty::float, rl.inspected_qty::float, r.warehouse_id, r.owner_id
    FROM wms.return_receipt_line rl JOIN wms.rma r ON r.id = rl.rma_id
    WHERE rl.id = ${id} AND rl.org_id = ${ctx.orgId} FOR UPDATE OF rl`;
  if (!l) throw missing(t('No encontré la línea de devolución.'));
  return l;
}

// ---------------------------------------------------------------------
// Destrucción (la usan rma.inspect y disposal.create)
// ---------------------------------------------------------------------

export const evidenceSchema = z.object({
  method: z.string().trim().min(3).max(100),      // triturado, incineración, reciclaje...
  witness: z.string().trim().min(3).max(100),     // quién lo presenció
  reference: z.string().trim().min(3).max(200),   // folio del acta, foto o certificado
});

/**
 * Saca inventario del almacén por destrucción: movimiento "dispose" con
 * categoría daño y una fila inmutable con la evidencia.
 */
export async function disposeStock(ctx: CommandContext, p: {
  warehouseId: string; itemId: string; ownerId: string; lotId: string | null; serial: string | null; locationId: string;
  status: StockStatus; qty: number; evidence: z.infer<typeof evidenceSchema>; reason: string; reference?: { kind: string; id: string } | null;
}) {
  if (p.status === 'available') {
    throw invalid(t('No se destruye inventario disponible: primero cámbialo a dañado o cuarentena para que quede claro por qué sale.'));
  }
  const movementId = await applyMovement(ctx, {
    type: 'dispose', category: 'damage', itemId: p.itemId, ownerId: p.ownerId, lotId: p.lotId, serial: p.serial,
    from: { locationId: p.locationId, status: p.status }, to: null, qty: p.qty, reasonCode: 'DESTRUCCION', note: p.reason,
    reference: p.reference ?? null,
  });
  const [d] = await ctx.tx<{ id: string }[]>`
    INSERT INTO wms.disposal (org_id, warehouse_id, item_id, owner_id, lot_id, serial, location_id, stock_status, qty, method, witness,
                              evidence_ref, reason, reference_kind, reference_id, movement_id, approval_id, created_by)
    VALUES (${ctx.orgId}, ${p.warehouseId}, ${p.itemId}, ${p.ownerId}, ${p.lotId}, ${p.serial}, ${p.locationId}, ${p.status}, ${p.qty},
            ${p.evidence.method}, ${p.evidence.witness}, ${p.evidence.reference}, ${p.reason}, ${p.reference?.kind ?? null},
            ${p.reference?.id ?? null}, ${movementId}, ${ctx.approvalId ?? null}, ${ctx.actor.id})
    RETURNING id`;
  await ctx.audit('disposal.create', 'disposal', d!.id, null, { ...p, movementId });
  await ctx.emit('inventory.disposed', { disposalId: d!.id, movementId, itemId: p.itemId, qty: p.qty, reason: p.reason });
  return { disposalId: d!.id, movementId };
}

/** Tarea de acomodo para regresar a almacenaje lo que quedó disponible en la mesa de devoluciones. */
export async function createReturnPutaway(ctx: CommandContext, p: {
  warehouseId: string; itemId: string; ownerId: string; lotId: string | null; serial: string | null; fromLocationId: string; qty: number; rmaId: string | null;
}) {
  const [nueva] = await ctx.tx<{ id: string }[]>`
    INSERT INTO wms.task (org_id, warehouse_id, kind, item_id, owner_id, lot_id, from_location_id, qty, payload, reference_kind, reference_id, created_by)
    VALUES (${ctx.orgId}, ${p.warehouseId}, 'putaway', ${p.itemId}, ${p.ownerId}, ${p.lotId}, ${p.fromLocationId}, ${p.qty},
            ${ctx.tx.json({ status: 'available', serial: p.serial, reason: t('Devolución para reacomodo') })}, 'rma', ${p.rmaId}, ${ctx.actor.id})
    RETURNING id`;
  return nueva!.id;
}

/** Resultado por artículo de una RMA: lo que necesita ventas para reembolsar o reponer. */
async function rmaResult(ctx: CommandContext, rmaId: string) {
  return ctx.tx`
    SELECT l.line_no, it.sku, l.authorized_qty::float AS authorized, l.received_qty::float AS received, l.reason_code,
      coalesce((SELECT jsonb_object_agg(x.disposition, x.qty) FROM (
        SELECT i.disposition, sum(i.qty)::float AS qty FROM wms.return_inspection i JOIN wms.return_receipt_line rl ON rl.id = i.receipt_line_id
        WHERE rl.rma_line_id = l.id GROUP BY i.disposition) x), '{}'::jsonb) AS dispositions,
      (SELECT coalesce(sum(rl.qty - rl.inspected_qty), 0)::float FROM wms.return_receipt_line rl WHERE rl.rma_line_id = l.id) AS pending_inspection
    FROM wms.rma_line l JOIN wms.item it ON it.id = l.item_id WHERE l.rma_id = ${rmaId} ORDER BY l.line_no`;
}

/** Cierra la RMA si ya se recibió todo lo autorizado y no queda nada por inspeccionar. */
async function maybeAutoClose(ctx: CommandContext, rmaId: string) {
  const rma = await loadRma(ctx, rmaId);
  if (rma.kind === 'blind' || rma.status === 'closed' || rma.status === 'cancelled') return false;
  const [s] = await ctx.tx<{ missing: number; pending: number }[]>`
    SELECT (SELECT coalesce(sum(greatest(authorized_qty - received_qty, 0)), 0)::float FROM wms.rma_line WHERE rma_id = ${rmaId}) AS missing,
           (SELECT coalesce(sum(qty - inspected_qty), 0)::float FROM wms.return_receipt_line WHERE rma_id = ${rmaId}) AS pending`;
  if (s!.missing > 0 || s!.pending > 0) return false;
  await closeRma(ctx, rma, t('Completa: todo recibido e inspeccionado'));
  return true;
}

async function closeRma(ctx: CommandContext, rma: RmaRow, reason: string) {
  await ctx.tx`UPDATE wms.rma SET status = 'closed', closed_at = now(), close_reason = ${reason}, updated_by = ${ctx.actor.id} WHERE id = ${rma.id}`;
  await ctx.tx`UPDATE wms.return_receipt SET status = 'closed', closed_at = now() WHERE rma_id = ${rma.id} AND status = 'open'`;
  const lines = await rmaResult(ctx, rma.id);
  const [o] = rma.order_id ? await ctx.tx<{ order_number: string }[]>`SELECT order_number FROM wms.outbound_order WHERE id = ${rma.order_id}` : [];
  await ctx.audit('rma.close', 'rma', rma.id, null, { reason });
  // El reembolso o la reposición no son del WMS: ventas lo decide con este resultado.
  await ctx.emit('rma.closed', { rmaId: rma.id, rmaNumber: rma.rma_number, orderNumber: o?.order_number ?? null, kind: rma.kind, reason, lines });
  return lines;
}

// ---------------------------------------------------------------------
// Comandos
// ---------------------------------------------------------------------

export function registerReturns(r: Registry) {
  const rmaCreateInput = z.object({
    warehouseCode: code, rmaNumber: code.optional(), ownerCode: code.optional(), orderNumber: code.optional(), customerCode: code.optional(),
    reason: reasonText,
    lines: z.array(z.object({ sku: code, qty: qtySchema, reasonCode: z.string().trim().max(40).optional(), serial: code.optional() })).min(1).max(500),
  });

  /** Busca el pedido original y cuándo se embarcó. */
  async function originalOrder(ctx: CommandContext, i: z.infer<typeof rmaCreateInput>, warehouseId: string, ownerId: string) {
    if (!i.orderNumber) return null;
    const [o] = await ctx.tx<{ id: string; status: string; shipped_at: Date | null; customer_id: string | null }[]>`
      SELECT id, status, shipped_at, customer_id FROM wms.outbound_order
      WHERE org_id = ${ctx.orgId} AND owner_id = ${ownerId} AND warehouse_id = ${warehouseId} AND order_number = ${i.orderNumber}`;
    if (!o) throw missing(t('No encontré el pedido "{orderNumber}" en este almacén.', { orderNumber: i.orderNumber }));
    return o;
  }

  async function ownerFor(ctx: CommandContext, ownerCode?: string) {
    return ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, ownerCode) : await defaultOwner(ctx.tx, ctx.orgId);
  }

  r.command({
    name: 'rma.create',
    description: m('Autoriza una devolución de cliente (RMA) contra su pedido original: artículos, cantidades y motivo. Fuera del plazo de devolución pide aprobación.'),
    input: rmaCreateInput,
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id, ownerId: (await ownerFor(ctx, i.ownerCode)).id };
    },
    async needsApproval(i, ctx) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const owner = await ownerFor(ctx, i.ownerCode);
      const o = await originalOrder(ctx, i, w.id, owner.id);
      if (!o?.shipped_at) return null;
      const days = (await resolveSetting<number>(ctx.tx, ctx.orgId, RETURNS_WINDOW_DAYS.key, { warehouseId: w.id, ownerId: owner.id })).value;
      if (days === 0) return null;
      const age = Math.floor((Date.now() - new Date(o.shipped_at).getTime()) / 86_400_000);
      if (age <= days) return null;
      return { reason: t('Devolución fuera de plazo: el pedido {orderNumber} se embarcó hace {age} días (plazo {days})', { orderNumber: i.orderNumber, age, days }), impact: { ageDays: age, windowDays: days }, warehouseId: w.id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const owner = await ownerFor(ctx, i.ownerCode);
      const sctx = { warehouseId: w.id, ownerId: owner.id };
      const requireOrder = (await resolveSetting<boolean>(ctx.tx, ctx.orgId, RETURNS_REQUIRE_ORDER.key, sctx)).value;
      if (requireOrder && !i.orderNumber) throw invalid(t('Indica el pedido original: este almacén solo autoriza devoluciones de pedidos embarcados.'));
      const order = await originalOrder(ctx, i, w.id, owner.id);
      if (order && order.status !== 'shipped') throw conflict(t('El pedido {orderNumber} está {status}: solo se devuelve lo que ya se embarcó.', { orderNumber: i.orderNumber, status: order.status }));

      let customerId = order?.customer_id ?? null;
      if (i.customerCode) {
        const [c] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${ctx.orgId} AND kind = 'customer' AND code = ${i.customerCode}`;
        if (!c) throw missing(t('No encontré el cliente "{customerCode}".', { customerCode: i.customerCode }));
        customerId = c.id;
      }
      let number = i.rmaNumber;
      if (!number) {
        const [seq] = await ctx.tx<{ n: number }[]>`SELECT nextval('wms.rma_number_seq')::int AS n`;
        number = `RMA-${String(seq!.n).padStart(6, '0')}`;
      }
      const validDays = (await resolveSetting<number>(ctx.tx, ctx.orgId, RETURNS_RMA_VALID_DAYS.key, sctx)).value;
      const [rma] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.rma (org_id, warehouse_id, owner_id, rma_number, order_id, customer_id, kind, reason, valid_until, created_by, updated_by)
        VALUES (${ctx.orgId}, ${w.id}, ${owner.id}, ${number}, ${order?.id ?? null}, ${customerId}, 'authorized', ${i.reason},
                current_date + ${validDays}::int, ${ctx.actor.id}, ${ctx.actor.id})
        RETURNING id`;

      let n = 0;
      for (const line of i.lines) {
        n += 1;
        const item = await itemByCode(ctx.tx, ctx.orgId, line.sku, owner.id);
        const units = line.qty * item.factor;
        if (item.serial_controlled && line.serial && units !== 1) throw invalid(t('{sku}: con serie, cada línea autoriza una pieza.', { sku: item.sku }));
        let orderLineId: string | null = null;
        if (order) {
          // No se autoriza más de lo embarcado menos lo ya autorizado en otras RMA abiertas o cerradas.
          const [ol] = await ctx.tx<{ id: string; shipped: number; authorized: number }[]>`
            SELECT ol.id, ol.shipped_qty::float AS shipped,
                   (SELECT coalesce(sum(rl.authorized_qty), 0)::float FROM wms.rma_line rl JOIN wms.rma r2 ON r2.id = rl.rma_id
                    WHERE rl.order_line_id = ol.id AND r2.status <> 'cancelled') AS authorized
            FROM wms.order_line ol WHERE ol.order_id = ${order.id} AND ol.item_id = ${item.id} ORDER BY ol.line_no LIMIT 1`;
          if (!ol) throw invalid(t('{sku} no viene en el pedido {orderNumber}.', { sku: item.sku, orderNumber: i.orderNumber }));
          const left = ol.shipped - ol.authorized;
          if (units > left) throw invalid(t('Del pedido {orderNumber} solo se pueden autorizar {left} de {sku} (se embarcaron {shipped}).', { orderNumber: i.orderNumber, left, sku: item.sku, shipped: ol.shipped }));
          orderLineId = ol.id;
          if (line.serial) {
            const [s] = await ctx.tx<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.inventory_movement
              WHERE movement_type = 'ship' AND item_id = ${item.id} AND serial = ${line.serial} AND reference_kind = 'order' AND reference_id = ${order.id}`;
            if (!s?.n) throw invalid(t('La serie {serial} no salió en el pedido {orderNumber}.', { serial: line.serial, orderNumber: i.orderNumber }));
          }
        }
        await ctx.tx`INSERT INTO wms.rma_line (org_id, rma_id, line_no, item_id, order_line_id, authorized_qty, reason_code, serial)
                     VALUES (${ctx.orgId}, ${rma!.id}, ${n}, ${item.id}, ${orderLineId}, ${units}, ${line.reasonCode ?? null}, ${line.serial ?? null})`;
      }
      await ctx.audit('rma.create', 'rma', rma!.id, null, { ...i, rmaNumber: number, approvalId: ctx.approvalId ?? null });
      await ctx.emit('rma.created', { rmaId: rma!.id, rmaNumber: number, orderNumber: i.orderNumber ?? null, lines: i.lines.length });
      return { rmaId: rma!.id, rmaNumber: number };
    },
  });

  r.command({
    name: 'rma.extend',
    description: m('Extiende la vigencia de una RMA vencida o por vencer (queda en auditoría quién y por qué).'),
    input: z.object({ rmaId: z.string().uuid(), validUntil: isoDate, reason: reasonText }),
    async scope(i, ctx) {
      const rma = await loadRma(ctx, i.rmaId, false);
      return { warehouseId: rma.warehouse_id, ownerId: rma.owner_id };
    },
    async handler(ctx, i) {
      const rma = await loadRma(ctx, i.rmaId);
      if (rma.status === 'closed' || rma.status === 'cancelled') throw conflict(t('La RMA {rma_number} ya está {status}.', { rma_number: rma.rma_number, status: rma.status }));
      await ctx.tx`UPDATE wms.rma SET valid_until = ${i.validUntil}, updated_by = ${ctx.actor.id} WHERE id = ${rma.id}`;
      await ctx.audit('rma.extend', 'rma', rma.id, { validUntil: rma.valid_until }, i);
      return { rmaId: rma.id, validUntil: i.validUntil };
    },
  });

  r.command({
    name: 'rma.cancel',
    description: m('Cancela una RMA de la que todavía no se ha recibido nada.'),
    input: z.object({ rmaId: z.string().uuid(), reason: reasonText }),
    async scope(i, ctx) {
      const rma = await loadRma(ctx, i.rmaId, false);
      return { warehouseId: rma.warehouse_id, ownerId: rma.owner_id };
    },
    async handler(ctx, i) {
      const rma = await loadRma(ctx, i.rmaId);
      if (rma.status === 'closed' || rma.status === 'cancelled') throw conflict(t('La RMA {rma_number} ya está {status}.', { rma_number: rma.rma_number, status: rma.status }));
      const [rec] = await ctx.tx<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.return_receipt_line WHERE rma_id = ${rma.id}`;
      if (rec!.n > 0) throw conflict(t('Ya se recibió mercancía de esta RMA: ciérrala en lugar de cancelarla.'));
      await ctx.tx`UPDATE wms.rma SET status = 'cancelled', closed_at = now(), close_reason = ${i.reason}, updated_by = ${ctx.actor.id} WHERE id = ${rma.id}`;
      await ctx.audit('rma.cancel', 'rma', rma.id, null, i);
      await ctx.emit('rma.cancelled', { rmaId: rma.id, rmaNumber: rma.rma_number, reason: i.reason });
      return { rmaId: rma.id };
    },
  });

  r.command({
    name: 'rma.close',
    description: m('Cierra una RMA aunque falte mercancía por llegar. No se puede cerrar con piezas sin inspeccionar. Emite el resultado para reembolso.'),
    input: z.object({ rmaId: z.string().uuid(), reason: reasonText }),
    async scope(i, ctx) {
      const rma = await loadRma(ctx, i.rmaId, false);
      return { warehouseId: rma.warehouse_id, ownerId: rma.owner_id };
    },
    async handler(ctx, i) {
      const rma = await loadRma(ctx, i.rmaId);
      if (rma.status === 'closed' || rma.status === 'cancelled') throw conflict(t('La RMA {rma_number} ya está {status}.', { rma_number: rma.rma_number, status: rma.status }));
      const [p] = await ctx.tx<{ pending: number }[]>`SELECT coalesce(sum(qty - inspected_qty), 0)::float AS pending FROM wms.return_receipt_line WHERE rma_id = ${rma.id}`;
      if (p!.pending > 0) throw conflict(t('Quedan {pending} piezas sin inspeccionar en la RMA {rma_number}: inspecciónalas antes de cerrar.', { pending: p!.pending, rma_number: rma.rma_number }));
      const lines = await closeRma(ctx, rma, i.reason);
      return { rmaId: rma.id, lines };
    },
  });

  // ---------------- Recepción ----------------
  r.command({
    name: 'rma.receive_open',
    description: m('Abre la recepción de una devolución en la mesa o andén de devoluciones, escaneando la RMA. Sin RMA, solo si el almacén lo permite.'),
    input: z.object({
      warehouseCode: code, locationCode: code, rmaNumber: code.optional(),
      // Solo para devolución sin RMA:
      ownerCode: code.optional(), orderNumber: code.optional(), reason: reasonText.optional(),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const loc = await locationByCode(ctx.tx, w.id, i.locationCode);
      if (!['returns', 'receiving', 'quarantine'].includes(loc.role)) {
        throw invalid(t('{code} no es una ubicación de devoluciones, recepción o cuarentena.', { code: loc.code }));
      }
      let rma: RmaRow;
      if (i.rmaNumber) {
        rma = await rmaByNumber(ctx, w.id, i.rmaNumber);
        assertRmaReceivable(rma);
      } else {
        // Devolución sin RMA: se acepta solo si el ajuste lo permite, creando una RMA "ciega".
        const owner = await ownerFor(ctx, i.ownerCode);
        const allowed = (await resolveSetting<boolean>(ctx.tx, ctx.orgId, RETURNS_ALLOW_WITHOUT_RMA.key, { warehouseId: w.id, ownerId: owner.id })).value;
        if (!allowed) throw conflict(t('Esta devolución no tiene RMA y el almacén no recibe devoluciones sin autorización. Pide que se cree la RMA o rechaza la entrega.'));
        let orderId: string | null = null;
        if (i.orderNumber) {
          const [o] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.outbound_order WHERE org_id = ${ctx.orgId} AND owner_id = ${owner.id} AND order_number = ${i.orderNumber}`;
          orderId = o?.id ?? null;
        }
        const [seq] = await ctx.tx<{ n: number }[]>`SELECT nextval('wms.rma_number_seq')::int AS n`;
        const number = `RMA-SIN-${String(seq!.n).padStart(6, '0')}`;
        const [created] = await ctx.tx<{ id: string }[]>`
          INSERT INTO wms.rma (org_id, warehouse_id, owner_id, rma_number, order_id, kind, status, reason, created_by, updated_by)
          VALUES (${ctx.orgId}, ${w.id}, ${owner.id}, ${number}, ${orderId}, 'blind', 'receiving', ${i.reason ?? t('Llegó sin autorización')},
                  ${ctx.actor.id}, ${ctx.actor.id}) RETURNING id`;
        rma = await loadRma(ctx, created!.id);
        await ctx.audit('rma.create_blind', 'rma', rma.id, null, { ...i, rmaNumber: number });
        await ctx.emit('rma.created', { rmaId: rma.id, rmaNumber: number, blind: true });
      }
      const [rec] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.return_receipt (org_id, warehouse_id, rma_id, location_id, opened_by)
        VALUES (${ctx.orgId}, ${w.id}, ${rma.id}, ${loc.id}, ${ctx.actor.id}) RETURNING id`;
      return { returnReceiptId: rec!.id, rmaId: rma.id, rmaNumber: rma.rma_number, blind: rma.kind === 'blind' };
    },
  });

  r.command({
    name: 'rma.receive_line',
    description: m('Recibe una pieza o cantidad devuelta contra la RMA. Valida artículo, cantidad, serie y caducidad; queda en cuarentena hasta inspeccionarla.'),
    input: z.object({
      returnReceiptId: z.string().uuid(), sku: code, qty: qtySchema, lotCode: code.optional(), expiryDate: isoDate.optional(),
      serial: code.optional(), condition: z.enum(['good', 'opened', 'damaged']).default('good'), note: z.string().trim().max(300).optional(),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await loadReturnReceipt(ctx, i.returnReceiptId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const rec = await loadReturnReceipt(ctx, i.returnReceiptId);
      if (rec.status !== 'open') throw conflict(t('Esa recepción de devolución ya está cerrada.'));
      const rma = await loadRma(ctx, rec.rma_id);
      assertRmaReceivable(rma);
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku, rma.owner_id);
      const units = i.qty * item.factor;
      const sctx = { warehouseId: rma.warehouse_id, ownerId: rma.owner_id, itemId: item.id, locationId: rec.location_id };
      if (item.lot_controlled && !i.lotCode) throw invalid(t('{sku} se controla por lote: captura el lote de la pieza devuelta.', { sku: item.sku }));
      if (item.serial_controlled && !i.serial) throw invalid(t('{sku} se controla por serie: escanea la serie de la pieza devuelta.', { sku: item.sku }));
      if (item.serial_controlled && units !== 1) throw invalid(t('Con número de serie, se recibe una pieza a la vez.'));

      // 1) El artículo y la cantidad deben corresponder a la RMA.
      const lines = await ctx.tx<{ id: string; authorized_qty: number; received_qty: number; serial: string | null }[]>`
        SELECT id, authorized_qty::float, received_qty::float, serial FROM wms.rma_line
        WHERE rma_id = ${rma.id} AND item_id = ${item.id} ORDER BY line_no FOR UPDATE`;
      let lineId: string;
      if (rma.kind === 'blind') {
        // Sin RMA: lo que llega se agrega como línea para revisarlo después.
        if (lines[0]) {
          lineId = lines[0].id;
          await ctx.tx`UPDATE wms.rma_line SET authorized_qty = authorized_qty + ${units} WHERE id = ${lineId}`;
        } else {
          const [nl] = await ctx.tx<{ id: string }[]>`
            INSERT INTO wms.rma_line (org_id, rma_id, line_no, item_id, authorized_qty, reason_code)
            VALUES (${ctx.orgId}, ${rma.id}, (SELECT coalesce(max(line_no), 0) + 1 FROM wms.rma_line WHERE rma_id = ${rma.id}), ${item.id}, ${units}, 'SIN_RMA')
            RETURNING id`;
          lineId = nl!.id;
        }
      } else {
        if (!lines.length) throw invalid(t('{sku} no está autorizado en la RMA {rma_number}. Sepáralo y pide que corrijan la RMA.', { sku: item.sku, rma_number: rma.rma_number }));
        const remaining = lines.reduce((s, l) => s + l.authorized_qty - l.received_qty, 0);
        if (units > remaining) {
          throw invalid(t('La RMA {rma_number} autoriza {remaining} más de {sku} y se intentan recibir {units}. Recibe solo lo autorizado y separa el resto.', { rma_number: rma.rma_number, remaining, sku: item.sku, units }), { remaining });
        }
        // Si la RMA autorizó una serie concreta, debe ser esa.
        const bySerial = i.serial ? lines.find((l) => l.serial === i.serial) : undefined;
        if (i.serial && lines.every((l) => l.serial) && !bySerial) throw invalid(t('La serie {serial} no es la autorizada en la RMA {rma_number}.', { serial: i.serial, rma_number: rma.rma_number }));
        lineId = (bySerial ?? lines.find((l) => l.authorized_qty > l.received_qty && !l.serial) ?? lines.find((l) => l.authorized_qty > l.received_qty))!.id;
      }

      // 2) Revisiones que mandan la pieza a cuarentena o la rechazan.
      const flags: string[] = [];
      if (i.serial) {
        // La serie debe haber salido de este almacén (y en el pedido de la RMA, si lo hay) y no haber regresado ya.
        const [s] = await ctx.tx<{ shipped: number; on_order: number; back: number }[]>`
          SELECT count(*) FILTER (WHERE movement_type = 'ship')::int AS shipped,
                 count(*) FILTER (WHERE movement_type = 'ship' AND reference_kind = 'order' AND reference_id = ${rma.order_id})::int AS on_order,
                 count(*) FILTER (WHERE movement_type = 'return')::int AS back
          FROM wms.inventory_movement WHERE item_id = ${item.id} AND serial = ${i.serial} AND warehouse_id = ${rma.warehouse_id}`;
        const known = s!.shipped > s!.back && (!rma.order_id || s!.on_order > 0);
        if (!known) {
          const action = (await resolveSetting<string>(ctx.tx, ctx.orgId, RETURNS_UNKNOWN_SERIAL.key, sctx)).value;
          const why = s!.shipped === 0 ? t('La serie {serial} no salió de este almacén', { serial: i.serial })
            : s!.shipped <= s!.back ? t('La serie {serial} ya se había recibido de regreso', { serial: i.serial })
            : t('La serie {serial} salió en otro pedido', { serial: i.serial });
          if (action === 'reject') throw conflict(t('{why}. No se recibe: sepárala y repórtala.', { why }));
          flags.push('unknown_serial');
        }
      }
      const lot = i.lotCode ? await ensureLot(ctx.tx, ctx.orgId, item.id, i.lotCode, i.expiryDate) : null;
      if (lot?.expiry_date && lot.expiry_date < new Date().toISOString().slice(0, 10)) flags.push('expired');
      if (lot?.on_hold) flags.push('lot_on_hold');
      if (i.condition === 'damaged') flags.push('damaged');

      // 3) Estado de entrada: dañado, cuarentena (por inspeccionar) o disponible si no se inspecciona.
      // Inspección: la pide el ajuste y la etapa "Inspeccionar" del proceso Devoluciones
      // publicado no está apagada (ni su condición deja fuera este artículo).
      const inspect = (await resolveSetting<boolean>(ctx.tx, ctx.orgId, RETURNS_INSPECTION_REQUIRED.key, sctx)).value
        && (await stageOn(ctx, rma.warehouse_id, 'devoluciones', 'inspeccion', { itemId: item.id, ownerId: rma.owner_id }));
      const direct = !inspect && i.condition === 'good' && flags.length === 0;
      const status: StockStatus = i.condition === 'damaged' ? 'damaged' : direct ? 'available' : 'quarantine';
      const movementId = await applyMovement(ctx, {
        type: 'return', itemId: item.id, ownerId: rma.owner_id, lotId: lot?.id ?? null, serial: i.serial ?? null,
        to: { locationId: rec.location_id, status }, qty: units, reasonCode: i.condition, note: i.note ?? rma.reason,
        reference: { kind: 'rma', id: rma.id },
      });
      await ctx.tx`UPDATE wms.rma_line SET received_qty = received_qty + ${units} WHERE id = ${lineId}`;
      if (rma.status === 'open') await ctx.tx`UPDATE wms.rma SET status = 'receiving' WHERE id = ${rma.id}`;
      const [line] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.return_receipt_line (org_id, return_receipt_id, rma_id, rma_line_id, item_id, lot_id, serial, location_id, stock_status,
                                             condition, flags, qty, inspected_qty, movement_id, created_by)
        VALUES (${ctx.orgId}, ${rec.id}, ${rma.id}, ${lineId}, ${item.id}, ${lot?.id ?? null}, ${i.serial ?? null}, ${rec.location_id}, ${status},
                ${i.condition}, ${flags}, ${units}, ${direct ? units : 0}, ${movementId}, ${ctx.actor.id})
        RETURNING id`;
      let putawayTaskId: string | null = null;
      if (direct) {
        // Sin inspección: se registra la decisión "reacomodar" y se crea el acomodo.
        await ctx.tx`INSERT INTO wms.return_inspection (org_id, receipt_line_id, qty, disposition, reason, movement_id, created_by)
                     VALUES (${ctx.orgId}, ${line!.id}, ${units}, 'restock', ${t('Sin inspección (ajuste del almacén)')}, ${movementId}, ${ctx.actor.id})`;
        putawayTaskId = await createReturnPutaway(ctx, {
          warehouseId: rma.warehouse_id, itemId: item.id, ownerId: rma.owner_id, lotId: lot?.id ?? null, serial: i.serial ?? null,
          fromLocationId: rec.location_id, qty: units, rmaId: rma.id,
        });
      }
      await ctx.emit('rma.line_received', { rmaId: rma.id, rmaNumber: rma.rma_number, sku: item.sku, qty: units, condition: i.condition, flags });
      if (direct) await maybeAutoClose(ctx, rma.id);
      return { receiptLineId: line!.id, movementId, status, flags, inspectionPending: !direct, putawayTaskId };
    },
  });

  r.command({
    name: 'rma.receive_close',
    description: m('Termina la recepción de una devolución (la RMA sigue abierta si falta mercancía o inspección).'),
    input: z.object({ returnReceiptId: z.string().uuid() }),
    async scope(i, ctx) {
      return { warehouseId: (await loadReturnReceipt(ctx, i.returnReceiptId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const rec = await loadReturnReceipt(ctx, i.returnReceiptId);
      if (rec.status !== 'open') throw conflict(t('Esa recepción de devolución ya está cerrada.'));
      await ctx.tx`UPDATE wms.return_receipt SET status = 'closed', closed_at = now() WHERE id = ${rec.id}`;
      const lines = await ctx.tx`
        SELECT it.sku, rl.qty::float, rl.condition, rl.flags, rl.stock_status FROM wms.return_receipt_line rl JOIN wms.item it ON it.id = rl.item_id
        WHERE rl.return_receipt_id = ${rec.id} ORDER BY rl.created_at`;
      return { returnReceiptId: rec.id, lines };
    },
  });

  // ---------------- Inspección ----------------
  r.command({
    name: 'rma.inspect',
    description:
      m('Decide el destino de piezas devueltas: reacomodar a disponible, reacondicionar (crea trabajo de VAS), devolver al proveedor, destruir (con evidencia y aprobación de otra persona) o dejar en cuarentena.'),
    input: z.object({
      receiptLineId: z.string().uuid().optional(),
      // Para la terminal de mano: en vez del id, la RMA y lo escaneado.
      warehouseCode: code.optional(), rmaNumber: code.optional(), sku: code.optional(), lotCode: code.optional(), serial: code.optional(),
      qty: qtySchema,
      disposition: z.enum(['restock', 'recondition', 'rtv', 'destroy', 'quarantine']),
      reason: z.string().trim().max(300).optional(),
      toLocationCode: code.optional(),
      instructions: z.string().trim().max(500).optional(),
      evidence: evidenceSchema.optional(),
    }),
    async scope(i, ctx) {
      const line = await findLineToInspect(ctx, i, false);
      return { warehouseId: line.warehouse_id, ownerId: line.owner_id };
    },
    async needsApproval(i, ctx) {
      if (i.disposition !== 'destroy') return null;
      const line = await findLineToInspect(ctx, i, false);
      const [it] = await ctx.tx<{ sku: string }[]>`SELECT sku FROM wms.item WHERE id = ${line.item_id}`;
      return { reason: t('Destruir {qty} de {sku} devueltos ({reason})', { qty: i.qty, sku: it!.sku, reason: i.reason ?? t('sin motivo') }), impact: { qty: i.qty, evidence: i.evidence ?? null }, warehouseId: line.warehouse_id };
    },
    async handler(ctx, i) {
      const found = await findLineToInspect(ctx, i, true);
      const line = await loadReceiptLine(ctx, found.id);
      const pending = line.qty - line.inspected_qty;
      if (i.qty > pending) throw invalid(t('Solo quedan {pending} piezas por inspeccionar en esa línea.', { pending }));
      const rma = await loadRma(ctx, line.rma_id);
      if (rma.status === 'cancelled') throw conflict(t('La RMA {rma_number} está cancelada.', { rma_number: rma.rma_number }));
      const sctx = { warehouseId: line.warehouse_id, ownerId: line.owner_id, itemId: line.item_id };
      const here = { locationId: line.location_id, status: line.stock_status };
      const base = { itemId: line.item_id, ownerId: line.owner_id, lotId: line.lot_id, serial: line.serial, qty: i.qty, reference: { kind: 'rma', id: rma.id } };
      let movementId: number | null = null;
      let vasTaskId: string | null = null;
      let disposalId: string | null = null;
      let putawayTaskId: string | null = null;
      let toLocationId: string | null = null;

      switch (i.disposition) {
        case 'restock': {
          // Lo que no puede volver a venderse se bloquea aquí, con el motivo.
          if (line.condition === 'damaged') throw conflict(t('La pieza llegó dañada: no puede volver a disponible. Reacondiciónala, devuélvela al proveedor o destrúyela.'));
          if (line.flags.includes('expired')) throw conflict(t('El lote está vencido: no puede volver a disponible. Devuélvelo al proveedor o destrúyelo.'));
          if (line.flags.includes('unknown_serial')) throw conflict(t('Es una serie que no salió de este almacén: queda en cuarentena hasta investigarla.'));
          if (line.lot_id) {
            const [lot] = await ctx.tx<{ on_hold: boolean }[]>`SELECT on_hold FROM wms.lot WHERE id = ${line.lot_id}`;
            if (lot?.on_hold) throw conflict(t('El lote está retenido: no puede volver a disponible hasta que lo liberen.'));
          }
          if (line.condition === 'opened' && !(await resolveSetting<boolean>(ctx.tx, ctx.orgId, RETURNS_RESTOCK_OPENED.key, sctx)).value) {
            throw conflict(t('Este artículo no se reacomoda con el empaque abierto (ajuste del almacén). Reacondiciónalo o destrúyelo.'));
          }
          if (i.toLocationCode) {
            const to = await locationByCode(ctx.tx, line.warehouse_id, i.toLocationCode);
            toLocationId = to.id;
            movementId = await applyMovement(ctx, { ...base, type: 'move', from: here, to: { locationId: to.id, status: 'available' }, note: i.reason ?? t('Devolución reacomodada') });
          } else {
            movementId = await applyMovement(ctx, { ...base, type: 'status', from: here, to: { locationId: line.location_id, status: 'available' }, note: i.reason ?? t('Devolución apta') });
            putawayTaskId = await createReturnPutaway(ctx, { warehouseId: line.warehouse_id, itemId: line.item_id, ownerId: line.owner_id, lotId: line.lot_id, serial: line.serial, fromLocationId: line.location_id, qty: i.qty, rmaId: rma.id });
          }
          break;
        }
        case 'recondition': {
          // Se retiene en su lugar y se crea la tarea de reacondicionado (VAS).
          if (line.stock_status !== 'hold') {
            movementId = await applyMovement(ctx, { ...base, type: 'status', from: here, to: { locationId: line.location_id, status: 'hold' }, note: t('Por reacondicionar') });
          }
          vasTaskId = await createVasTask(ctx, {
            warehouseId: line.warehouse_id, ownerId: line.owner_id, kind: 'recondition',
            instructions: i.instructions ?? i.reason ?? t('Reacondicionar pieza devuelta'), qty: i.qty, itemId: line.item_id, lotId: line.lot_id,
            serial: line.serial, locationId: line.location_id, referenceKind: 'return_line', referenceId: line.id,
          });
          break;
        }
        case 'rtv': {
          // Queda retenida, lista para una orden de devolución al proveedor.
          if (line.stock_status !== 'hold') {
            movementId = await applyMovement(ctx, { ...base, type: 'status', from: here, to: { locationId: line.location_id, status: 'hold' }, note: i.reason ?? t('Para devolver al proveedor') });
          }
          break;
        }
        case 'quarantine': {
          if (line.stock_status !== 'quarantine') {
            movementId = await applyMovement(ctx, { ...base, type: 'status', from: here, to: { locationId: line.location_id, status: 'quarantine' }, note: i.reason ?? t('En cuarentena') });
          }
          break;
        }
        case 'destroy': {
          if (!i.evidence) throw invalid(t('Para destruir hay que dejar evidencia: método, testigo y folio de acta o foto.'));
          if (!i.reason) throw invalid(t('Indica el motivo de la destrucción.'));
          // Si llegó en buen estado se marca primero como dañada, para que el libro explique la salida.
          let status = line.stock_status;
          if (status === 'available') {
            await applyMovement(ctx, { ...base, type: 'status', from: here, to: { locationId: line.location_id, status: 'damaged' }, note: t('Para destrucción') });
            status = 'damaged';
          }
          const d = await disposeStock(ctx, {
            warehouseId: line.warehouse_id, itemId: line.item_id, ownerId: line.owner_id, lotId: line.lot_id, serial: line.serial,
            locationId: line.location_id, status, qty: i.qty, evidence: i.evidence, reason: i.reason, reference: { kind: 'rma', id: rma.id },
          });
          movementId = d.movementId;
          disposalId = d.disposalId;
          break;
        }
      }

      await ctx.tx`UPDATE wms.return_receipt_line SET inspected_qty = inspected_qty + ${i.qty} WHERE id = ${line.id}`;
      const [ins] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.return_inspection (org_id, receipt_line_id, qty, disposition, reason, to_location_id, movement_id, vas_task_id, disposal_id, approval_id, created_by)
        VALUES (${ctx.orgId}, ${line.id}, ${i.qty}, ${i.disposition}, ${i.reason ?? null}, ${toLocationId}, ${movementId}, ${vasTaskId}, ${disposalId},
                ${ctx.approvalId ?? null}, ${ctx.actor.id})
        RETURNING id`;
      await ctx.audit('rma.inspect', 'return_receipt_line', line.id, null, { ...i, inspectionId: ins!.id });
      await ctx.emit('rma.inspected', { rmaId: rma.id, rmaNumber: rma.rma_number, receiptLineId: line.id, qty: i.qty, disposition: i.disposition });
      const closed = await maybeAutoClose(ctx, rma.id);
      return { inspectionId: ins!.id, movementId, vasTaskId, disposalId, putawayTaskId, rmaClosed: closed };
    },
  });

  /** Encuentra la línea a inspeccionar por id o por RMA + artículo (+ lote/serie). */
  async function findLineToInspect(ctx: CommandContext, i: { receiptLineId?: string; warehouseCode?: string; rmaNumber?: string; sku?: string; lotCode?: string; serial?: string }, lock: boolean) {
    if (i.receiptLineId) {
      const [l] = await ctx.tx<{ id: string; warehouse_id: string; owner_id: string; item_id: string }[]>`
        SELECT rl.id, r.warehouse_id, r.owner_id, rl.item_id FROM wms.return_receipt_line rl JOIN wms.rma r ON r.id = rl.rma_id
        WHERE rl.id = ${i.receiptLineId} AND rl.org_id = ${ctx.orgId}`;
      if (!l) throw missing(t('No encontré la línea de devolución.'));
      return l;
    }
    if (!i.warehouseCode || !i.rmaNumber || !i.sku) throw invalid(t('Indica la línea de devolución, o el almacén, la RMA y el artículo.'));
    const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
    const rma = await rmaByNumber(ctx, w.id, i.rmaNumber);
    const item = await itemByCode(ctx.tx, ctx.orgId, i.sku, rma.owner_id);
    const rows = await ctx.tx<{ id: string; warehouse_id: string; owner_id: string; item_id: string }[]>`
      SELECT rl.id, ${rma.warehouse_id}::uuid AS warehouse_id, ${rma.owner_id}::uuid AS owner_id, rl.item_id
      FROM wms.return_receipt_line rl LEFT JOIN wms.lot lot ON lot.id = rl.lot_id
      WHERE rl.rma_id = ${rma.id} AND rl.item_id = ${item.id} AND rl.inspected_qty < rl.qty
        AND (${i.serial ?? null}::text IS NULL OR rl.serial = ${i.serial ?? null})
        AND (${i.lotCode ?? null}::text IS NULL OR lot.lot_code = ${i.lotCode ?? null})
      ORDER BY rl.created_at ${lock ? ctx.tx`FOR UPDATE OF rl` : ctx.tx``}`;
    if (!rows[0]) throw missing(t('No encontré piezas de {sku} pendientes de inspeccionar en la RMA {rma_number}.', { sku: item.sku, rma_number: rma.rma_number }));
    return rows[0];
  }

  // ---------------- Destrucción de inventario ----------------
  r.command({
    name: 'disposal.create',
    description: m('Destruye inventario dañado, en cuarentena o retenido. Siempre pide aprobación de otra persona y deja evidencia (método, testigo y folio).'),
    input: z.object({
      warehouseCode: code, locationCode: code, sku: code, ownerCode: code.optional(), qty: qtySchema, status: stockStatus,
      lotCode: code.optional(), serial: code.optional(), reason: reasonText, evidence: evidenceSchema,
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async needsApproval(i, ctx) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      return { reason: t('Destruir {qty} de {sku} en {locationCode}: {reason}', { qty: i.qty, sku: i.sku, locationCode: i.locationCode, reason: i.reason }), impact: { qty: i.qty, evidence: i.evidence }, warehouseId: w.id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const loc = await locationByCode(ctx.tx, w.id, i.locationCode);
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : null;
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku, owner?.id);
      const lot = i.lotCode ? await ensureLot(ctx.tx, ctx.orgId, item.id, i.lotCode) : null;
      return disposeStock(ctx, {
        warehouseId: w.id, itemId: item.id, ownerId: item.owner_id, lotId: lot?.id ?? null, serial: i.serial ?? null, locationId: loc.id,
        status: i.status, qty: i.qty * item.factor, evidence: i.evidence, reason: i.reason,
      });
    },
  });

  registerRtv(r);
  registerReturnQueries(r);
}

// ---------------------------------------------------------------------
// Devolución a proveedor (RTV)
// ---------------------------------------------------------------------

interface RtvRow { id: string; warehouse_id: string; owner_id: string; rtv_number: string; status: string; supplier_id: string }

async function loadRtv(ctx: CommandContext, id: string, lock = true): Promise<RtvRow> {
  const rows = lock
    ? await ctx.tx<RtvRow[]>`SELECT id, warehouse_id, owner_id, rtv_number, status, supplier_id FROM wms.rtv_order WHERE id = ${id} AND org_id = ${ctx.orgId} FOR UPDATE`
    : await ctx.tx<RtvRow[]>`SELECT id, warehouse_id, owner_id, rtv_number, status, supplier_id FROM wms.rtv_order WHERE id = ${id} AND org_id = ${ctx.orgId}`;
  if (!rows[0]) throw missing(t('No encontré la orden de devolución a proveedor.'));
  return rows[0];
}

/** Recalcula el estado de la RTV a partir de sus líneas. */
async function refreshRtvStatus(ctx: CommandContext, rtvId: string) {
  const [s] = await ctx.tx<{ qty: number; picked: number }[]>`
    SELECT sum(qty)::float AS qty, sum(picked_qty)::float AS picked FROM wms.rtv_line WHERE rtv_id = ${rtvId}`;
  const status = s!.picked <= 0 ? 'open' : s!.picked >= s!.qty ? 'picked' : 'picking';
  await ctx.tx`UPDATE wms.rtv_order SET status = ${status} WHERE id = ${rtvId} AND status NOT IN ('shipped','cancelled')`;
  return status;
}

function registerRtv(r: Registry) {
  r.command({
    name: 'rtv.create',
    description: m('Crea una orden de devolución a proveedor con lo que se le regresa (por defecto se toma de cuarentena, dañado o retenido).'),
    input: z.object({
      warehouseCode: code, supplierCode: code, ownerCode: code.optional(), rtvNumber: code.optional(), vendorAuth: z.string().trim().max(64).optional(),
      reason: reasonText,
      lines: z.array(z.object({
        sku: code, qty: qtySchema, lotCode: code.optional(), serial: code.optional(),
        fromStatuses: z.array(stockStatus).min(1).optional(),
      })).min(1).max(500),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : await defaultOwner(ctx.tx, ctx.orgId);
      const [sup] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${ctx.orgId} AND kind = 'supplier' AND code = ${i.supplierCode}`;
      if (!sup) throw missing(t('No encontré el proveedor "{supplierCode}".', { supplierCode: i.supplierCode }));
      let number = i.rtvNumber;
      if (!number) {
        const [seq] = await ctx.tx<{ n: number }[]>`SELECT nextval('wms.rtv_number_seq')::int AS n`;
        number = `RTV-${String(seq!.n).padStart(6, '0')}`;
      }
      const [rtv] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.rtv_order (org_id, warehouse_id, owner_id, rtv_number, supplier_id, vendor_auth, reason, created_by, updated_by)
        VALUES (${ctx.orgId}, ${w.id}, ${owner.id}, ${number}, ${sup.id}, ${i.vendorAuth ?? null}, ${i.reason}, ${ctx.actor.id}, ${ctx.actor.id})
        RETURNING id`;
      const warnings: string[] = [];
      let n = 0;
      for (const l of i.lines) {
        n += 1;
        const item = await itemByCode(ctx.tx, ctx.orgId, l.sku, owner.id);
        const units = l.qty * item.factor;
        const lot = l.lotCode ? await ensureLot(ctx.tx, ctx.orgId, item.id, l.lotCode) : null;
        const statuses = l.fromStatuses ?? ['quarantine', 'damaged', 'hold'];
        // Avisa (sin bloquear) si hoy no hay suficiente en esos estados: puede estar en camino de inspección.
        const [have] = await ctx.tx<{ q: number }[]>`
          SELECT coalesce(sum(qty - allocated_qty), 0)::float AS q FROM wms.inventory_balance
          WHERE warehouse_id = ${w.id} AND item_id = ${item.id} AND owner_id = ${owner.id} AND status = ANY(${statuses})
            AND (${lot?.id ?? null}::uuid IS NULL OR lot_id = ${lot?.id ?? null}) AND (${l.serial ?? null}::text IS NULL OR serial = ${l.serial ?? null})`;
        if (have!.q < units) warnings.push(t('{sku}: hay {q} en {statuses} y se devolverán {units}.', { sku: item.sku, q: have!.q, statuses: statuses.join('/'), units }));
        await ctx.tx`INSERT INTO wms.rtv_line (org_id, rtv_id, line_no, item_id, lot_id, serial, qty, from_statuses)
                     VALUES (${ctx.orgId}, ${rtv!.id}, ${n}, ${item.id}, ${lot?.id ?? null}, ${l.serial ?? null}, ${units}, ${statuses})`;
      }
      await ctx.audit('rtv.create', 'rtv_order', rtv!.id, null, { ...i, rtvNumber: number });
      await ctx.emit('rtv.created', { rtvId: rtv!.id, rtvNumber: number, supplierCode: i.supplierCode });
      return { rtvId: rtv!.id, rtvNumber: number, warnings };
    },
  });

  r.command({
    name: 'rtv.pick',
    description: m('Surte lo que se devuelve al proveedor desde su ubicación (cuarentena, dañado o retenido) a la mesa de embarque. Conserva su estado: nunca se mezcla con disponible.'),
    input: z.object({
      rtvId: z.string().uuid(), locationCode: code, sku: code, qty: qtySchema, lotCode: code.optional(), serial: code.optional(),
      stagingLocationCode: code,
    }),
    async scope(i, ctx) {
      return { warehouseId: (await loadRtv(ctx, i.rtvId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const rtv = await loadRtv(ctx, i.rtvId);
      if (!['open', 'picking'].includes(rtv.status)) throw conflict(t('La devolución {rtv_number} está {status}.', { rtv_number: rtv.rtv_number, status: rtv.status }));
      const from = await locationByCode(ctx.tx, rtv.warehouse_id, i.locationCode);
      const to = await locationByCode(ctx.tx, rtv.warehouse_id, i.stagingLocationCode);
      if (!['staging', 'shipping'].includes(to.role)) throw invalid(t('{code} no es una ubicación de preparación o embarque.', { code: to.code }));
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku, rtv.owner_id);
      const units = i.qty * item.factor;
      const lines = await ctx.tx<{ id: string; lot_id: string | null; serial: string | null; qty: number; picked_qty: number; from_statuses: string[] }[]>`
        SELECT id, lot_id, serial, qty::float, picked_qty::float, from_statuses FROM wms.rtv_line
        WHERE rtv_id = ${rtv.id} AND item_id = ${item.id} AND picked_qty < qty ORDER BY line_no FOR UPDATE`;
      if (!lines.length) throw invalid(t('{sku} no está pendiente en la devolución {rtv_number}.', { sku: item.sku, rtv_number: rtv.rtv_number }));
      const lot = i.lotCode ? await ensureLot(ctx.tx, ctx.orgId, item.id, i.lotCode) : null;
      const line = lines.find((l) => (!l.lot_id || l.lot_id === lot?.id) && (!l.serial || l.serial === i.serial));
      if (!line) throw invalid(t('El lote o la serie escaneados no son los de la devolución {rtv_number}.', { rtv_number: rtv.rtv_number }));
      if (units > line.qty - line.picked_qty) throw invalid(t('Solo faltan {qty} de {sku} en esta devolución.', { qty: line.qty - line.picked_qty, sku: item.sku }));
      // Toma el saldo de la ubicación en alguno de los estados permitidos para esa línea.
      const [bal] = await ctx.tx<{ status: StockStatus }[]>`
        SELECT status FROM wms.inventory_balance
        WHERE location_id = ${from.id} AND item_id = ${item.id} AND owner_id = ${rtv.owner_id} AND status = ANY(${line.from_statuses})
          AND lot_id IS NOT DISTINCT FROM ${lot?.id ?? line.lot_id} AND serial IS NOT DISTINCT FROM ${i.serial ?? line.serial}
          AND qty - allocated_qty >= ${units}
        ORDER BY array_position(${line.from_statuses}::text[], status) LIMIT 1`;
      if (!bal) throw conflict(t('En {code} no hay {units} de {sku} en {from_statuses} para devolver.', { code: from.code, units, sku: item.sku, from_statuses: line.from_statuses.join('/') }));
      const movementId = await applyMovement(ctx, {
        type: 'move', itemId: item.id, ownerId: rtv.owner_id, lotId: lot?.id ?? line.lot_id, serial: i.serial ?? line.serial,
        from: { locationId: from.id, status: bal.status }, to: { locationId: to.id, status: bal.status }, qty: units,
        reference: { kind: 'rtv', id: rtv.id }, note: t('Surtido para devolución {rtv_number}', { rtv_number: rtv.rtv_number }),
      });
      await ctx.tx`UPDATE wms.rtv_line SET picked_qty = picked_qty + ${units} WHERE id = ${line.id}`;
      await ctx.tx`INSERT INTO wms.rtv_pick (org_id, rtv_line_id, item_id, lot_id, serial, from_location_id, to_location_id, stock_status, qty, movement_id, created_by)
                   VALUES (${ctx.orgId}, ${line.id}, ${item.id}, ${lot?.id ?? line.lot_id}, ${i.serial ?? line.serial}, ${from.id}, ${to.id}, ${bal.status}, ${units}, ${movementId}, ${ctx.actor.id})`;
      const status = await refreshRtvStatus(ctx, rtv.id);
      return { movementId, status };
    },
  });

  r.command({
    name: 'rtv.unpick',
    description: m('Corrige un surtido de RTV equivocado: regresa lo que está en la mesa de embarque a una ubicación, con el mismo estado.'),
    input: z.object({ rtvId: z.string().uuid(), sku: code, qty: qtySchema, toLocationCode: code, reason: reasonText }),
    async scope(i, ctx) {
      return { warehouseId: (await loadRtv(ctx, i.rtvId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const rtv = await loadRtv(ctx, i.rtvId);
      if (rtv.status === 'shipped' || rtv.status === 'cancelled') throw conflict(t('La devolución {rtv_number} ya está {status}.', { rtv_number: rtv.rtv_number, status: rtv.status }));
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku, rtv.owner_id);
      const to = await locationByCode(ctx.tx, rtv.warehouse_id, i.toLocationCode);
      const units = await returnPicks(ctx, rtv, to.id, i.reason, item.id, i.qty * item.factor);
      await ctx.audit('rtv.unpick', 'rtv_order', rtv.id, null, i);
      return { returned: units, status: await refreshRtvStatus(ctx, rtv.id) };
    },
  });

  /** Regresa surtidos de RTV (los más recientes primero) a una ubicación. Devuelve cuántas piezas regresó. */
  async function returnPicks(ctx: CommandContext, rtv: RtvRow, toLocationId: string, reason: string, itemId: string | null, maxQty: number | null) {
    const picks = await ctx.tx<{ id: string; rtv_line_id: string; item_id: string; lot_id: string | null; serial: string | null; to_location_id: string; stock_status: StockStatus; qty: number }[]>`
      SELECT p.id, p.rtv_line_id, p.item_id, p.lot_id, p.serial, p.to_location_id, p.stock_status, p.qty::float FROM wms.rtv_pick p
      JOIN wms.rtv_line l ON l.id = p.rtv_line_id
      WHERE l.rtv_id = ${rtv.id} AND p.status = 'staged' AND (${itemId}::uuid IS NULL OR p.item_id = ${itemId})
      ORDER BY p.created_at DESC FOR UPDATE OF p`;
    const total = picks.reduce((s, p) => s + p.qty, 0);
    if (maxQty !== null && maxQty > total) throw invalid(t('Solo hay {total} surtidas de ese artículo en la mesa de embarque.', { total }));
    let left = maxQty ?? total;
    for (const p of picks) {
      if (left <= 0) break;
      const take = Math.min(left, p.qty);
      await applyMovement(ctx, {
        type: 'move', itemId: p.item_id, ownerId: rtv.owner_id, lotId: p.lot_id, serial: p.serial,
        from: { locationId: p.to_location_id, status: p.stock_status }, to: { locationId: toLocationId, status: p.stock_status },
        qty: take, reference: { kind: 'rtv', id: rtv.id }, note: t('Regreso de surtido de {rtv_number}: {reason}', { rtv_number: rtv.rtv_number, reason }),
      });
      if (take === p.qty) {
        await ctx.tx`UPDATE wms.rtv_pick SET status = 'returned' WHERE id = ${p.id}`;
      } else {
        await ctx.tx`UPDATE wms.rtv_pick SET qty = qty - ${take} WHERE id = ${p.id}`;
      }
      await ctx.tx`UPDATE wms.rtv_line SET picked_qty = picked_qty - ${take} WHERE id = ${p.rtv_line_id}`;
      left -= take;
    }
    return (maxQty ?? total) - left;
  }

  r.command({
    name: 'rtv.ship',
    description: m('Embarca la devolución al proveedor: saca del almacén lo surtido y emite "rtv.shipped" para que compras reclame la nota de crédito.'),
    input: z.object({ rtvId: z.string().uuid(), carrierCode: code.optional(), trackingNumber: z.string().trim().max(100).optional(), allowPartial: z.boolean().default(false) }),
    async scope(i, ctx) {
      return { warehouseId: (await loadRtv(ctx, i.rtvId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const rtv = await loadRtv(ctx, i.rtvId);
      if (rtv.status === 'shipped' || rtv.status === 'cancelled') throw conflict(t('La devolución {rtv_number} ya está {status}.', { rtv_number: rtv.rtv_number, status: rtv.status }));
      if (rtv.status === 'open') throw conflict(t('No hay nada surtido en la devolución {rtv_number}.', { rtv_number: rtv.rtv_number }));
      if (rtv.status === 'picking' && !i.allowPartial) throw conflict(t('La devolución {rtv_number} no está completa. Usa "embarque parcial" si el proveedor lo aceptó.', { rtv_number: rtv.rtv_number }));
      let carrierId: string | null = null;
      if (i.carrierCode) {
        const [c] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${ctx.orgId} AND kind = 'carrier' AND code = ${i.carrierCode}`;
        if (!c) throw missing(t('No encontré el transportista "{carrierCode}".', { carrierCode: i.carrierCode }));
        carrierId = c.id;
      }
      const picks = await ctx.tx<{ id: string; rtv_line_id: string; item_id: string; lot_id: string | null; serial: string | null; to_location_id: string; stock_status: StockStatus; qty: number }[]>`
        SELECT p.id, p.rtv_line_id, p.item_id, p.lot_id, p.serial, p.to_location_id, p.stock_status, p.qty::float FROM wms.rtv_pick p
        JOIN wms.rtv_line l ON l.id = p.rtv_line_id WHERE l.rtv_id = ${rtv.id} AND p.status = 'staged' FOR UPDATE OF p`;
      for (const p of picks) {
        await applyMovement(ctx, {
          type: 'rtv', itemId: p.item_id, ownerId: rtv.owner_id, lotId: p.lot_id, serial: p.serial,
          from: { locationId: p.to_location_id, status: p.stock_status }, to: null, qty: p.qty, reference: { kind: 'rtv', id: rtv.id },
        });
        await ctx.tx`UPDATE wms.rtv_pick SET status = 'shipped' WHERE id = ${p.id}`;
        await ctx.tx`UPDATE wms.rtv_line SET shipped_qty = shipped_qty + ${p.qty} WHERE id = ${p.rtv_line_id}`;
      }
      await ctx.tx`UPDATE wms.rtv_order SET status = 'shipped', shipped_at = now(), carrier_id = ${carrierId}, tracking_number = ${i.trackingNumber ?? null},
                   updated_by = ${ctx.actor.id} WHERE id = ${rtv.id}`;
      const lines = await ctx.tx`
        SELECT l.line_no, it.sku, lot.lot_code, l.serial, l.qty::float AS requested, l.shipped_qty::float AS shipped
        FROM wms.rtv_line l JOIN wms.item it ON it.id = l.item_id LEFT JOIN wms.lot lot ON lot.id = l.lot_id WHERE l.rtv_id = ${rtv.id} ORDER BY l.line_no`;
      const [sup] = await ctx.tx<{ code: string }[]>`SELECT code FROM wms.partner WHERE id = ${rtv.supplier_id}`;
      await ctx.audit('rtv.ship', 'rtv_order', rtv.id, null, i);
      await ctx.emit('rtv.shipped', { rtvId: rtv.id, rtvNumber: rtv.rtv_number, supplierCode: sup!.code, trackingNumber: i.trackingNumber ?? null, lines });
      return { rtvId: rtv.id, lines };
    },
  });

  r.command({
    name: 'rtv.cancel',
    description: m('Cancela una devolución a proveedor; si ya se surtió algo, lo regresa a la ubicación indicada con su mismo estado.'),
    input: z.object({ rtvId: z.string().uuid(), reason: reasonText, returnToLocationCode: code.optional() }),
    async scope(i, ctx) {
      return { warehouseId: (await loadRtv(ctx, i.rtvId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const rtv = await loadRtv(ctx, i.rtvId);
      if (rtv.status === 'shipped' || rtv.status === 'cancelled') throw conflict(t('La devolución {rtv_number} ya está {status}.', { rtv_number: rtv.rtv_number, status: rtv.status }));
      let returned = 0;
      if (rtv.status !== 'open') {
        if (!i.returnToLocationCode) throw invalid(t('Ya se surtió parte de esta devolución: indica a qué ubicación regresarla.'));
        const to = await locationByCode(ctx.tx, rtv.warehouse_id, i.returnToLocationCode);
        returned = await returnPicks(ctx, rtv, to.id, i.reason, null, null);
      }
      await ctx.tx`UPDATE wms.rtv_order SET status = 'cancelled', cancel_reason = ${i.reason}, updated_by = ${ctx.actor.id} WHERE id = ${rtv.id}`;
      await ctx.audit('rtv.cancel', 'rtv_order', rtv.id, null, i);
      await ctx.emit('rtv.cancelled', { rtvId: rtv.id, rtvNumber: rtv.rtv_number, reason: i.reason });
      return { rtvId: rtv.id, returned };
    },
  });
}

// ---------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------

function registerReturnQueries(r: Registry) {
  r.query({
    name: 'view.rmas',
    description: m('Devoluciones de cliente (RMA) con su avance de recepción e inspección.'),
    input: z.object({ warehouseCode: code, status: z.string().optional(), limit: z.number().int().max(2000).default(300) }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT r.id, r.rma_number, r.kind, r.status, r.reason, r.valid_until, o.order_number, ow.code AS owner_code, cu.name AS customer_name,
               (SELECT sum(authorized_qty)::float FROM wms.rma_line WHERE rma_id = r.id) AS authorized,
               (SELECT sum(received_qty)::float FROM wms.rma_line WHERE rma_id = r.id) AS received,
               (SELECT coalesce(sum(qty - inspected_qty), 0)::float FROM wms.return_receipt_line WHERE rma_id = r.id) AS pending_inspection,
               r.created_at
        FROM wms.rma r JOIN wms.warehouse w ON w.id = r.warehouse_id JOIN wms.owner ow ON ow.id = r.owner_id
        LEFT JOIN wms.outbound_order o ON o.id = r.order_id LEFT JOIN wms.partner cu ON cu.id = r.customer_id
        WHERE r.org_id = ${ctx.orgId} AND w.code = ${i.warehouseCode}
          AND (${ctx.actor.scope.allOwners} OR r.owner_id = ANY(${ctx.actor.scope.ownerIds}))
          AND (${i.status ?? null}::text IS NULL OR r.status = ${i.status ?? null})
        ORDER BY r.created_at DESC LIMIT ${i.limit}`;
    },
  });

  r.query({
    name: 'view.rma',
    description: m('Detalle de una RMA: líneas autorizadas, lo recibido, inspecciones y resultado.'),
    input: z.object({ rmaId: z.string().uuid() }),
    async handler(ctx, i) {
      const [rma] = await ctx.db`SELECT r.*, w.code AS warehouse_code, o.order_number FROM wms.rma r JOIN wms.warehouse w ON w.id = r.warehouse_id
                                 LEFT JOIN wms.outbound_order o ON o.id = r.order_id WHERE r.id = ${i.rmaId} AND r.org_id = ${ctx.orgId}`;
      if (!rma) throw missing(t('No encontré la RMA.'));
      const received = await ctx.db`
        SELECT rl.id, it.sku, lot.lot_code, lot.expiry_date, rl.serial, rl.qty::float, rl.inspected_qty::float, rl.condition, rl.flags,
               rl.stock_status, loc.code AS location, rl.created_at
        FROM wms.return_receipt_line rl JOIN wms.item it ON it.id = rl.item_id JOIN wms.location loc ON loc.id = rl.location_id
        LEFT JOIN wms.lot lot ON lot.id = rl.lot_id WHERE rl.rma_id = ${i.rmaId} ORDER BY rl.created_at`;
      const inspections = await ctx.db`
        SELECT i.id, it.sku, i.qty::float, i.disposition, i.reason, i.created_at FROM wms.return_inspection i
        JOIN wms.return_receipt_line rl ON rl.id = i.receipt_line_id JOIN wms.item it ON it.id = rl.item_id
        WHERE rl.rma_id = ${i.rmaId} ORDER BY i.created_at`;
      const lines = await ctx.db`
        SELECT l.line_no, it.sku, it.description, l.authorized_qty::float, l.received_qty::float, l.reason_code, l.serial
        FROM wms.rma_line l JOIN wms.item it ON it.id = l.item_id WHERE l.rma_id = ${i.rmaId} ORDER BY l.line_no`;
      return { ...rma, lines, received, inspections };
    },
  });

  r.query({
    name: 'view.return_pending',
    description: m('Piezas devueltas que esperan inspección, con sus banderas (vencido, dañado, serie desconocida).'),
    input: z.object({ warehouseCode: code }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT rl.id, r.rma_number, it.sku, it.description, lot.lot_code, lot.expiry_date, rl.serial, (rl.qty - rl.inspected_qty)::float AS pending,
               rl.condition, rl.flags, rl.stock_status, loc.code AS location, rl.created_at
        FROM wms.return_receipt_line rl JOIN wms.rma r ON r.id = rl.rma_id JOIN wms.warehouse w ON w.id = r.warehouse_id
        JOIN wms.item it ON it.id = rl.item_id JOIN wms.location loc ON loc.id = rl.location_id LEFT JOIN wms.lot lot ON lot.id = rl.lot_id
        WHERE rl.org_id = ${ctx.orgId} AND w.code = ${i.warehouseCode} AND rl.inspected_qty < rl.qty
          AND (${ctx.actor.scope.allOwners} OR r.owner_id = ANY(${ctx.actor.scope.ownerIds}))
        ORDER BY rl.created_at LIMIT 500`;
    },
  });

  r.query({
    name: 'view.rtvs',
    description: m('Órdenes de devolución a proveedor con su avance.'),
    input: z.object({ warehouseCode: code, status: z.string().optional() }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT t.id, t.rtv_number, t.status, t.reason, t.vendor_auth, s.code AS supplier_code, s.name AS supplier_name, t.tracking_number,
               (SELECT sum(qty)::float FROM wms.rtv_line WHERE rtv_id = t.id) AS qty,
               (SELECT sum(picked_qty)::float FROM wms.rtv_line WHERE rtv_id = t.id) AS picked,
               (SELECT sum(shipped_qty)::float FROM wms.rtv_line WHERE rtv_id = t.id) AS shipped, t.created_at, t.shipped_at
        FROM wms.rtv_order t JOIN wms.warehouse w ON w.id = t.warehouse_id JOIN wms.partner s ON s.id = t.supplier_id
        WHERE t.org_id = ${ctx.orgId} AND w.code = ${i.warehouseCode}
          AND (${ctx.actor.scope.allOwners} OR t.owner_id = ANY(${ctx.actor.scope.ownerIds}))
          AND (${i.status ?? null}::text IS NULL OR t.status = ${i.status ?? null})
        ORDER BY t.created_at DESC LIMIT 300`;
    },
  });

  r.query({
    name: 'view.disposals',
    description: m('Destrucciones de inventario con su evidencia y aprobación.'),
    input: z.object({ warehouseCode: code }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT d.id, it.sku, lot.lot_code, d.serial, d.qty::float, d.stock_status, loc.code AS location, d.method, d.witness, d.evidence_ref,
               d.reason, d.approval_id, d.created_at
        FROM wms.disposal d JOIN wms.warehouse w ON w.id = d.warehouse_id JOIN wms.item it ON it.id = d.item_id
        JOIN wms.location loc ON loc.id = d.location_id LEFT JOIN wms.lot lot ON lot.id = d.lot_id
        WHERE d.org_id = ${ctx.orgId} AND w.code = ${i.warehouseCode} ORDER BY d.created_at DESC LIMIT 300`;
    },
  });
}
