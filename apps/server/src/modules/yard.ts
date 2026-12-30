// Andenes y cross-dock. (El patio completo vive en patio.ts.)
//  - Citas de andén: evita que dos camiones lleguen al mismo andén a la vez.
//  - Cross-dock: lo que se acaba de recibir y ya tiene un pedido esperando
//    pasa directo a preparación para embarcar, sin guardarse ni surtirse.
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { conflict, invalid, missing } from '../core/errors.js';
import { applyMovement } from '../core/inventory.js';
import { locationByCode, warehouseByCode } from './lookup.js';
import { loadTask } from './tasks.js';
import { refreshOrderStatus } from './outbound.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);

export function registerYard(r: Registry) {
  r.command({
    name: 'dock.schedule',
    description: m('Agenda una cita de andén. Rechaza choques de horario en el mismo andén.'),
    input: z.object({
      warehouseCode: code, dockLocationCode: code, kind: z.enum(['inbound', 'outbound']),
      startsAt: z.string().datetime({ offset: true }), minutes: z.number().int().min(10).max(24 * 60).default(60),
      carrierCode: code.optional(), reference: z.string().max(100).optional(), note: z.string().max(500).optional(),
      // Lo que se espera que llegue: la caseta lo compara al dar la entrada (yard.check_in).
      expectedEquipment: z.string().trim().min(1).max(40).optional(), expectedSeal: z.string().trim().min(1).max(40).optional(),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const dock = await locationByCode(ctx.tx, w.id, i.dockLocationCode);
      if (!['receiving', 'shipping', 'staging'].includes(dock.role)) throw invalid(t('{code} no es un andén.', { code: dock.code }));
      // Bloquea el andén para que dos citas simultáneas no se agenden a la vez.
      await ctx.tx`SELECT id FROM wms.location WHERE id = ${dock.id} FOR UPDATE`;
      const starts = new Date(i.startsAt);
      const ends = new Date(starts.getTime() + i.minutes * 60_000);
      const [clash] = await ctx.tx<{ reference: string | null; starts_at: Date }[]>`
        SELECT reference, starts_at FROM wms.dock_appointment
        WHERE dock_location_id = ${dock.id} AND status IN ('scheduled','arrived') AND starts_at < ${ends} AND ends_at > ${starts}`;
      if (clash) throw conflict(t('El andén {code} ya tiene una cita a esa hora ({reference}, {starts_at}).', { code: dock.code, reference: clash.reference ?? t('sin referencia'), starts_at: clash.starts_at.toISOString() }));
      let carrierId: string | null = null;
      if (i.carrierCode) {
        const [c] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${ctx.orgId} AND kind = 'carrier' AND code = ${i.carrierCode}`;
        if (!c) throw missing(t('No encontré el transportista "{carrierCode}".', { carrierCode: i.carrierCode }));
        carrierId = c.id;
      }
      const [a] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.dock_appointment (org_id, warehouse_id, dock_location_id, kind, carrier_id, reference, starts_at, ends_at, note, created_by,
          expected_equipment, expected_seal)
        VALUES (${ctx.orgId}, ${w.id}, ${dock.id}, ${i.kind}, ${carrierId}, ${i.reference ?? null}, ${starts}, ${ends}, ${i.note ?? null}, ${ctx.actor.id},
          ${i.expectedEquipment?.toUpperCase() ?? null}, ${i.expectedSeal ?? null})
        RETURNING id`;
      await ctx.audit('dock.schedule', 'dock_appointment', a!.id, null, i);
      return { id: a!.id, endsAt: ends.toISOString() };
    },
  });

  r.command({
    name: 'dock.update',
    description: m('Marca una cita como llegó, terminada, cancelada o no se presentó.'),
    input: z.object({ appointmentId: z.string().uuid(), status: z.enum(['arrived', 'done', 'cancelled', 'no_show']), note: z.string().max(500).optional() }),
    async scope(i, ctx) {
      const [a] = await ctx.tx<{ warehouse_id: string }[]>`SELECT warehouse_id FROM wms.dock_appointment WHERE id = ${i.appointmentId} AND org_id = ${ctx.orgId}`;
      if (!a) throw missing(t('No encontré la cita.'));
      return { warehouseId: a.warehouse_id };
    },
    async handler(ctx, i) {
      const [a] = await ctx.tx<{ status: string }[]>`SELECT status FROM wms.dock_appointment WHERE id = ${i.appointmentId} FOR UPDATE`;
      if (['done', 'cancelled', 'no_show'].includes(a!.status)) throw conflict(t('La cita ya está {status}.', { status: a!.status }));
      await ctx.tx`UPDATE wms.dock_appointment SET status = ${i.status}, note = coalesce(${i.note ?? null}, note),
                   arrived_at = CASE WHEN ${i.status} = 'arrived' THEN now() ELSE arrived_at END WHERE id = ${i.appointmentId}`;
      await ctx.audit('dock.update', 'dock_appointment', i.appointmentId, a, i);
      return { status: i.status };
    },
  });

  r.query({
    name: 'view.dock_schedule',
    description: m('Agenda de andenes de un día.'),
    input: z.object({ warehouseCode: code, date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return ctx.db`SELECT a.id, l.code AS dock, a.kind, a.reference, p.name AS carrier, a.starts_at, a.ends_at, a.status, a.arrived_at, a.note,
               a.expected_equipment, a.expected_seal
        FROM wms.dock_appointment a JOIN wms.location l ON l.id = a.dock_location_id LEFT JOIN wms.partner p ON p.id = a.carrier_id
        WHERE a.warehouse_id = ${w.id} AND a.starts_at >= ${i.date}::date AND a.starts_at < ${i.date}::date + 1 ORDER BY a.starts_at, l.code`;
    },
  });

  r.query({
    name: 'view.crossdock_opportunities',
    description: m('Mercancía recién recibida (en acomodo pendiente) que ya tiene un pedido esperando.'),
    permission: 'crossdock.direct',
    input: z.object({ warehouseCode: code }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return ctx.db`
        SELECT t.id AS task_id, it.sku, (t.qty - t.done_qty)::float AS received_pending, fl.code AS at_location,
               o.id AS order_id, o.order_number, (ol.qty - ol.allocated_qty - ol.short_qty)::float AS order_needs, o.priority
        FROM wms.task t JOIN wms.item it ON it.id = t.item_id JOIN wms.location fl ON fl.id = t.from_location_id
        JOIN wms.order_line ol ON ol.item_id = t.item_id AND ol.qty - ol.allocated_qty - ol.short_qty > 0
        JOIN wms.outbound_order o ON o.id = ol.order_id AND o.warehouse_id = t.warehouse_id AND o.owner_id = t.owner_id
             AND o.status IN ('open','partially_allocated')
        WHERE t.warehouse_id = ${w.id} AND t.kind = 'putaway' AND t.status IN ('open','assigned')
          AND coalesce(t.payload->>'status', 'available') = 'available'
        ORDER BY o.priority, o.created_at`;
    },
  });

  r.command({
    name: 'crossdock.direct',
    description: m('Pasa lo recibido directo a preparación para un pedido: queda asignado y surtido, listo para empacar o embarcar.'),
    input: z.object({ taskId: z.string().uuid(), orderId: z.string().uuid(), stagingLocationCode: code, qty: z.coerce.number().positive().optional() }),
    async scope(i, ctx) {
      return { warehouseId: (await loadTask(ctx, i.taskId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const taskRow = await loadTask(ctx, i.taskId);
      if (taskRow.kind !== 'putaway' || !['open', 'assigned'].includes(taskRow.status)) throw conflict(t('Esa tarea no es un acomodo pendiente.'));
      if ((taskRow.payload as { status?: string }).status && (taskRow.payload as { status?: string }).status !== 'available') throw conflict(t('Esa mercancía va a cuarentena o retención: no se puede mandar directo.'));
      const staging = await locationByCode(ctx.tx, taskRow.warehouse_id, i.stagingLocationCode);
      if (!['staging', 'shipping'].includes(staging.role)) throw invalid(t('{code} no es preparación ni embarque.', { code: staging.code }));
      const [line] = await ctx.tx<{ id: string; order_id: string; need: number }[]>`
        SELECT ol.id, ol.order_id, (ol.qty - ol.allocated_qty - ol.short_qty)::float AS need FROM wms.order_line ol
        JOIN wms.outbound_order o ON o.id = ol.order_id
        WHERE ol.order_id = ${i.orderId} AND o.org_id = ${ctx.orgId} AND ol.item_id = ${taskRow.item_id} AND o.owner_id = ${taskRow.owner_id}
          AND o.status IN ('open','partially_allocated') AND ol.qty - ol.allocated_qty - ol.short_qty > 0
        ORDER BY ol.line_no LIMIT 1 FOR UPDATE OF ol`;
      if (!line) throw conflict(t('Ese pedido ya no necesita este artículo.'));
      const pending = (taskRow.qty ?? 0) - taskRow.done_qty;
      const qty = Math.min(i.qty ?? pending, pending, line.need);
      if (qty <= 0) throw invalid(t('No queda cantidad por mandar.'));
      const serial = (taskRow.payload as { serial?: string | null }).serial ?? null;
      const movementId = await applyMovement(ctx, {
        type: 'move', itemId: taskRow.item_id!, ownerId: taskRow.owner_id!, lotId: taskRow.lot_id, serial,
        from: { locationId: taskRow.from_location_id! }, to: { locationId: staging.id }, qty, reference: { kind: 'order', id: line.order_id }, note: t('Cross-dock'),
      });
      const [bal] = await ctx.tx<{ id: string }[]>`
        SELECT id FROM wms.inventory_balance WHERE location_id = ${staging.id} AND item_id = ${taskRow.item_id} AND owner_id = ${taskRow.owner_id}
          AND lot_id IS NOT DISTINCT FROM ${taskRow.lot_id} AND serial IS NOT DISTINCT FROM ${serial} AND lpn_id IS NULL AND status = 'available'`;
      if (!bal) throw conflict(t('No se encontró lo movido en preparación.'));
      // Igual que en el surtido normal: lo que está en preparación ya cuenta como surtido y no se vuelve a reservar.
      await ctx.tx`INSERT INTO wms.allocation (org_id, order_line_id, balance_id, location_id, lot_id, qty, picked_qty, staged_location_id, status)
                   VALUES (${ctx.orgId}, ${line.id}, ${bal.id}, ${staging.id}, ${taskRow.lot_id}, ${qty}, ${qty}, ${staging.id}, 'picked')`;
      await ctx.tx`UPDATE wms.order_line SET allocated_qty = allocated_qty + ${qty}, picked_qty = picked_qty + ${qty} WHERE id = ${line.id}`;
      const done = taskRow.done_qty + qty >= (taskRow.qty ?? 0);
      await ctx.tx`UPDATE wms.task SET done_qty = done_qty + ${qty}, status = ${done ? 'done' : taskRow.status}, finished_at = ${done ? ctx.tx`now()` : null},
                   payload = payload || ${ctx.tx.json({ crossdock: true })} WHERE id = ${taskRow.id}`;
      await refreshOrderStatus(ctx, line.order_id);
      await ctx.audit('crossdock.direct', 'task', taskRow.id, null, { ...i, qty });
      await ctx.emit('crossdock.done', { taskId: taskRow.id, orderId: line.order_id, qty });
      return { movementId, qty, taskDone: done };
    },
  });
}
