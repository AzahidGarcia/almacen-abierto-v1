// Calidad en la recepción: lo que entra retenido (cuarentena) espera el
// dictamen de calidad. El inspector revisa la muestra que indica la política
// (por artículo, clase o proveedor) y decide:
//   aprobado  -> todo pasa a disponible y se manda a acomodar
//   rechazado -> todo pasa a dañado o a retenido para devolver al proveedor
//   parcial   -> una parte aprobada y otra rechazada
// La devolución al proveedor saca del almacén lo rechazado.
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { conflict, invalid, missing } from '../core/errors.js';
import { applyMovement, type StockStatus } from '../core/inventory.js';
import type { CommandContext } from '../core/types.js';
import { createPutawayTask } from './inbound-core.js';
import { warehouseByCode } from './lookup.js';
import { m, t } from '../idiomas/index.js';

interface InspectionRow {
  id: string; warehouse_id: string; inspection_number: string; receipt_id: string; item_id: string; owner_id: string;
  lot_id: string | null; serial: string | null; lpn_id: string | null; location_id: string; qty: number; status: string;
  rejected_qty: number | null; returned_qty: number; disposition: string | null;
}

async function loadInspection(ctx: CommandContext, p: { inspectionId?: string; inspectionNumber?: string }, lock = true) {
  if (!p.inspectionId && !p.inspectionNumber) throw invalid(t('Indica la inspección (id o número INS-...).'));
  const rows = await ctx.tx<InspectionRow[]>`
    SELECT id, warehouse_id, inspection_number, receipt_id, item_id, owner_id, lot_id, serial, lpn_id, location_id, qty::float, status,
           rejected_qty::float, returned_qty::float, disposition
    FROM wms.inbound_inspection
    WHERE org_id = ${ctx.orgId} AND (id = ${p.inspectionId ?? null}::uuid OR inspection_number = ${p.inspectionNumber ?? null})`;
  if (!rows[0]) throw missing(t('No encontré la inspección.'));
  if (lock) await ctx.tx`SELECT id FROM wms.inbound_inspection WHERE id = ${rows[0].id} FOR UPDATE`;
  return rows[0];
}

/**
 * Dónde está físicamente lo retenido. Si tiene un acomodo pendiente sin
 * empezar, se cancela (después del dictamen nace otro con el estado nuevo).
 * Si el acomodo va a la mitad, no se puede dictaminar todavía.
 */
async function takeHeldStock(ctx: CommandContext, insp: InspectionRow): Promise<string> {
  const tasks = await ctx.tx<{ id: string; done_qty: number; from_location_id: string }[]>`
    SELECT id, done_qty::float, from_location_id FROM wms.task
    WHERE org_id = ${ctx.orgId} AND kind = 'putaway' AND status IN ('open','assigned','in_progress') AND payload->>'inspectionId' = ${insp.id}
    FOR UPDATE`;
  if (tasks.some((t) => t.done_qty > 0)) {
    throw conflict(t('El acomodo de {inspection_number} va a la mitad: termínalo antes de dictaminar o devolver.', { inspection_number: insp.inspection_number }));
  }
  const motivo = t('Dictamen de calidad {number}', { number: insp.inspection_number });
  for (const t of tasks) {
    await ctx.tx`UPDATE wms.task SET status = 'cancelled', finished_at = now(),
                 payload = payload || ${ctx.tx.json({ cancelReason: motivo })} WHERE id = ${t.id}`;
  }
  return tasks[0]?.from_location_id ?? insp.location_id;
}

/** ¿La mercancía ya está en una ubicación adecuada para su estado? */
async function locationRole(ctx: CommandContext, locationId: string) {
  const [l] = await ctx.tx<{ role: string }[]>`SELECT role FROM wms.location WHERE id = ${locationId}`;
  return l!.role;
}

export function registerInboundQuality(r: Registry) {
  r.command({
    name: 'receipt.inspection_decide',
    description: m('Dictamen de calidad sobre lo retenido: aprobado, rechazado o parcial. Lo rechazado va a dañado o a devolución al proveedor.'),
    input: z.object({
      inspectionId: z.string().uuid().optional(), inspectionNumber: z.string().trim().max(32).optional(),
      result: z.enum(['approved', 'rejected', 'partial']),
      acceptedQty: z.coerce.number().min(0).optional(), rejectedQty: z.coerce.number().min(0).optional(),
      disposition: z.enum(['damaged', 'return_to_vendor']).optional(),
      note: z.string().trim().max(500).optional(),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await loadInspection(ctx, i, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const insp = await loadInspection(ctx, i);
      if (insp.status !== 'pending') throw conflict(t('La inspección {inspection_number} ya tiene dictamen ({status}).', { inspection_number: insp.inspection_number, status: insp.status }));
      let accepted = 0;
      let rejected = 0;
      if (i.result === 'approved') accepted = insp.qty;
      else if (i.result === 'rejected') rejected = insp.qty;
      else {
        accepted = i.acceptedQty ?? 0;
        rejected = i.rejectedQty ?? insp.qty - accepted;
        if (accepted <= 0 || rejected <= 0 || accepted + rejected !== insp.qty) {
          throw invalid(t('En un dictamen parcial, aprobado + rechazado debe ser {qty} y ninguno puede ser cero.', { qty: insp.qty }));
        }
      }
      if (rejected > 0 && !i.disposition) throw invalid(t('Indica qué se hace con lo rechazado: dañado o devolver al proveedor.'));
      if (rejected > 0 && !i.note) throw invalid(t('Explica el motivo del rechazo en la nota.'));

      const locationId = await takeHeldStock(ctx, insp);
      const role = await locationRole(ctx, locationId);
      const [rec] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.receipt WHERE id = ${insp.receipt_id}`;
      const from = { locationId, lpnId: insp.lpn_id, status: 'quarantine' as const };
      const reference = { kind: 'inspection', id: insp.id };
      const out: Record<string, unknown> = { inspectionNumber: insp.inspection_number, accepted, rejected };

      if (accepted > 0) {
        await applyMovement(ctx, {
          type: 'status', itemId: insp.item_id, ownerId: insp.owner_id, lotId: insp.lot_id, serial: insp.serial,
          from, to: { ...from, status: 'available' }, qty: accepted, note: t('Liberado por calidad ({inspection_number})', { inspection_number: insp.inspection_number }), reference,
        });
        // Lo liberado se manda a su ubicación de almacenaje.
        const task = await createPutawayTask(ctx, {
          warehouseId: insp.warehouse_id, itemId: insp.item_id, ownerId: insp.owner_id, lotId: insp.lot_id, fromLocationId: locationId,
          qty: accepted, status: 'available', receiptId: rec!.id, serial: insp.serial, lpnId: insp.lpn_id,
        });
        out.releasedPutawayTaskId = task.taskId;
        out.releasedTo = task.suggestion?.locationCode ?? null;
      }
      if (rejected > 0) {
        const status: StockStatus = i.disposition === 'damaged' ? 'damaged' : 'hold';
        await applyMovement(ctx, {
          type: 'status', category: i.disposition === 'damaged' ? 'damage' : 'operational', itemId: insp.item_id, ownerId: insp.owner_id,
          lotId: insp.lot_id, serial: insp.serial, from, to: { ...from, status }, qty: rejected, reasonCode: i.disposition,
          note: t('Rechazado por calidad ({inspection_number}): {note}', { inspection_number: insp.inspection_number, note: i.note }), reference,
        });
        // Si sigue en el andén, se lleva a devoluciones/cuarentena; si ya está en cuarentena, se queda.
        if (!['returns', 'quarantine'].includes(role)) {
          const task = await createPutawayTask(ctx, {
            warehouseId: insp.warehouse_id, itemId: insp.item_id, ownerId: insp.owner_id, lotId: insp.lot_id, fromLocationId: locationId,
            qty: rejected, status, receiptId: rec!.id, serial: insp.serial, lpnId: insp.lpn_id, inspectionId: insp.id,
          });
          out.rejectedPutawayTaskId = task.taskId;
        }
      }
      await ctx.tx`UPDATE wms.inbound_inspection SET status = ${i.result}, accepted_qty = ${accepted}, rejected_qty = ${rejected},
                   disposition = ${rejected > 0 ? i.disposition! : null}, note = ${i.note ?? null}, location_id = ${locationId},
                   decided_by = ${ctx.actor.id}, decided_at = now() WHERE id = ${insp.id}`;
      await ctx.audit('receipt.inspection_decide', 'inbound_inspection', insp.id, { status: 'pending' }, { ...i, accepted, rejected });
      await ctx.emit('inspection.decided', { inspectionId: insp.id, inspectionNumber: insp.inspection_number, result: i.result, accepted, rejected, disposition: i.disposition ?? null });
      return out;
    },
  });

  r.command({
    name: 'receipt.return_to_vendor',
    description: m('Saca del almacén lo que calidad rechazó para devolverlo al proveedor.'),
    input: z.object({ inspectionId: z.string().uuid().optional(), inspectionNumber: z.string().trim().max(32).optional(), note: z.string().max(500).optional() }),
    async scope(i, ctx) {
      return { warehouseId: (await loadInspection(ctx, i, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const insp = await loadInspection(ctx, i);
      if (insp.disposition !== 'return_to_vendor') throw conflict(t('La inspección {inspection_number} no tiene nada para devolver al proveedor.', { inspection_number: insp.inspection_number }));
      const pending = (insp.rejected_qty ?? 0) - insp.returned_qty;
      if (pending <= 0) throw conflict(t('Lo rechazado ya se devolvió.'));
      const locationId = await takeHeldStock(ctx, insp);
      const movementId = await applyMovement(ctx, {
        type: 'ship', itemId: insp.item_id, ownerId: insp.owner_id, lotId: insp.lot_id, serial: insp.serial,
        from: { locationId, lpnId: insp.lpn_id, status: 'hold' }, qty: pending, reasonCode: 'return_to_vendor',
        note: `${t('Devolución al proveedor ({inspection_number})', { inspection_number: insp.inspection_number })}${i.note ? `: ${i.note}` : ''}`, reference: { kind: 'inspection', id: insp.id },
      });
      await ctx.tx`UPDATE wms.inbound_inspection SET returned_qty = returned_qty + ${pending} WHERE id = ${insp.id}`;
      await ctx.audit('receipt.return_to_vendor', 'inbound_inspection', insp.id, null, { qty: pending, note: i.note ?? null });
      await ctx.emit('inbound.returned_to_vendor', { inspectionId: insp.id, inspectionNumber: insp.inspection_number, qty: pending, movementId });
      return { movementId, qty: pending };
    },
  });

  r.query({
    name: 'view.inspections',
    description: m('Inspecciones de calidad de entradas.'),
    input: z.object({ warehouseCode: z.string(), status: z.enum(['pending', 'approved', 'rejected', 'partial', 'cancelled', 'all']).default('pending') }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return ctx.db`
        SELECT ins.id, ins.inspection_number, ins.status, it.sku, it.description, lot.lot_code, lot.expiry_date, ins.serial, ins.qty::float,
               ins.sample_qty::float, ins.hold_reason, ins.accepted_qty::float, ins.rejected_qty::float, ins.disposition, ins.returned_qty::float,
               l.code AS location, p.name AS supplier_name, r.receipt_number, ins.note, ins.created_at, ins.decided_at
        FROM wms.inbound_inspection ins JOIN wms.item it ON it.id = ins.item_id LEFT JOIN wms.lot lot ON lot.id = ins.lot_id
        JOIN wms.location l ON l.id = ins.location_id JOIN wms.receipt r ON r.id = ins.receipt_id LEFT JOIN wms.partner p ON p.id = ins.supplier_id
        WHERE ins.warehouse_id = ${w.id} AND (${i.status} = 'all' OR ins.status = ${i.status})
        ORDER BY ins.created_at DESC LIMIT 500`;
    },
  });
}
