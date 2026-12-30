// Acomodo de lo recibido (putaway) y sus excepciones de piso:
//  - confirmar en la ubicación sugerida o en otra (con motivo y validación),
//  - acomodar una tarima (LPN) completa de un escaneo,
//  - avisar que la ubicación sugerida está llena u ocupada (se sugiere otra),
//  - dejar la tarea a medias para que otra persona la termine,
//  - vista previa y liberación por el supervisor,
//  - acomodo en dos pasos (zona intermedia y luego ubicación final).
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { conflict, invalid, missing } from '../core/errors.js';
import { applyMovement, type StockStatus } from '../core/inventory.js';
import { PUTAWAY_OVERFLOW_LOCATION, rolesForStatus, suggestInboundLocation } from '../core/putaway-rules.js';
import { resolveSetting } from '../core/config.js';
import type { CommandContext } from '../core/types.js';
import { createPutawayTask, recordDiscrepancy } from './inbound-core.js';
import { locationByCode, warehouseForCommand } from './lookup.js';
import { assertCanWork, loadTask, type TaskRow } from './tasks.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);

interface PutawayPayload {
  status?: StockStatus; serial?: string | null; lpnId?: string | null; inspectionId?: string | null;
  step?: 1 | 2 | null; finalLocationId?: string | null; held?: boolean; excluded?: string[];
}

/**
 * Confirma (todo o parte de) una tarea de acomodo en una ubicación. Es el
 * corazón de putaway.confirm y putaway.confirm_lpn.
 */
async function confirmTask(ctx: CommandContext, taskRow: TaskRow, to: { id: string; code: string; role: string }, qtyIn: number | undefined, overrideReason?: string) {
  if (taskRow.kind !== 'putaway') throw invalid(t('Esa tarea no es de acomodo.'));
  assertCanWork(ctx, taskRow);
  const p = taskRow.payload as PutawayPayload;
  if (p.held) throw conflict(t('Este acomodo espera que el supervisor lo libere (vista previa de recepción).'));
  const status = p.status ?? 'available';

  // ¿Es la ubicación sugerida? Si no, pide motivo y valida que el tipo de ubicación sirva.
  const suggested = taskRow.to_location_id;
  if (suggested && to.id !== suggested && !overrideReason) {
    throw invalid(t('Esa no es la ubicación sugerida. Escanea la sugerida o indica el motivo del cambio.'), { needsOverrideReason: true });
  }
  if (to.id !== suggested) {
    const overflow = (await resolveSetting<string>(ctx.tx, ctx.orgId, PUTAWAY_OVERFLOW_LOCATION.key, { warehouseId: taskRow.warehouse_id })).value;
    const roles = rolesForStatus(status);
    if (!roles.includes(to.role) && to.code !== overflow) {
      throw invalid(t('{code} es una ubicación de tipo {role}; lo que está {status} solo se acomoda en: {roles}.', { code: to.code, role: to.role, status, roles: roles.join(', ') }));
    }
  }

  const pending = (taskRow.qty ?? 0) - taskRow.done_qty;
  const qty = qtyIn ?? pending;
  if (qty > pending) throw invalid(t('Solo quedan {pending} por acomodar en esta tarea.', { pending }));
  // Lo retenido por calidad va completo a un solo lugar, para que el dictamen lo encuentre.
  if (p.inspectionId && qty < pending) throw invalid(t('Lo retenido por calidad se acomoda completo en una sola ubicación.'));
  // Si se parte una tarima, lo que se mueve ya no viaja con su LPN.
  const whole = qty === pending;
  const movementId = await applyMovement(ctx, {
    type: 'putaway', itemId: taskRow.item_id!, ownerId: taskRow.owner_id!, lotId: taskRow.lot_id, serial: p.serial ?? null,
    from: { locationId: taskRow.from_location_id!, lpnId: p.lpnId ?? null, status },
    to: { locationId: to.id, lpnId: whole ? (p.lpnId ?? null) : null, status },
    qty, note: overrideReason && to.id !== suggested ? t('Cambio de ubicación: {overrideReason}', { overrideReason }) : null,
    reference: taskRow.reference_kind && taskRow.reference_id ? { kind: taskRow.reference_kind, id: taskRow.reference_id } : null,
  });
  const done = taskRow.done_qty + qty >= (taskRow.qty ?? 0);
  await ctx.tx`UPDATE wms.task SET done_qty = done_qty + ${qty}, status = ${done ? 'done' : 'in_progress'},
               finished_at = ${done ? ctx.tx`now()` : null}, started_at = coalesce(started_at, now()),
               assigned_to = coalesce(assigned_to, ${ctx.actor.id}), updated_by = ${ctx.actor.id}
               WHERE id = ${taskRow.id}`;
  if (overrideReason && to.id !== suggested) {
    await ctx.audit('putaway.override', 'task', taskRow.id, { suggested }, { to: to.code, reason: overrideReason });
  }

  let nextTaskId: string | null = null;
  if (p.step === 1 && taskRow.reference_id && to.id === suggested) {
    // Acomodo en dos pasos: lo que llegó a la zona intermedia sigue a su ubicación final.
    // (Si el operador lo llevó directo a otra ubicación con motivo, ahí termina.)
    const next = await createPutawayTask(ctx, {
      warehouseId: taskRow.warehouse_id, itemId: taskRow.item_id!, ownerId: taskRow.owner_id!, lotId: taskRow.lot_id, fromLocationId: to.id, qty, status,
      receiptId: taskRow.reference_id, serial: p.serial ?? null, lpnId: whole ? (p.lpnId ?? null) : null, inspectionId: p.inspectionId ?? null, step: 2,
    });
    nextTaskId = next.taskId;
  } else if (done && p.inspectionId) {
    // Calidad debe saber dónde quedó lo retenido.
    await ctx.tx`UPDATE wms.inbound_inspection SET location_id = ${to.id} WHERE id = ${p.inspectionId}`;
  }
  return { movementId, done, remaining: (taskRow.qty ?? 0) - taskRow.done_qty - qty, location: to.code, nextTaskId };
}

export function registerInboundPutaway(r: Registry) {
  r.command({
    name: 'putaway.confirm',
    description: m('Confirma el acomodo escaneando la ubicación destino. Si no es la sugerida, pide motivo y valida que sirva.'),
    input: z.object({
      taskId: z.string().uuid(), toLocationCode: code, qty: z.coerce.number().positive().optional(),
      overrideReason: z.string().trim().min(3).optional(),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await loadTask(ctx, i.taskId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const t = await loadTask(ctx, i.taskId);
      const to = await locationByCode(ctx.tx, t.warehouse_id, i.toLocationCode);
      return confirmTask(ctx, t, to, i.qty, i.overrideReason);
    },
  });

  r.command({
    name: 'putaway.confirm_lpn',
    description: m('Acomoda una tarima completa (LPN) de un escaneo: todas sus tareas de acomodo a la misma ubicación.'),
    permission: 'putaway.confirm',
    input: z.object({ warehouseCode: code, lpnCode: code, toLocationCode: code, overrideReason: z.string().trim().min(3).optional() }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseForCommand(ctx, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseForCommand(ctx, i.warehouseCode);
      const [lpn] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.lpn WHERE warehouse_id = ${w.id} AND code = ${i.lpnCode}`;
      if (!lpn) throw missing(t('No encontré la tarima {lpnCode}.', { lpnCode: i.lpnCode }));
      const tasks = await ctx.tx<{ id: string }[]>`
        SELECT id FROM wms.task WHERE warehouse_id = ${w.id} AND kind = 'putaway' AND status IN ('open','assigned','in_progress')
          AND payload->>'lpnId' = ${lpn.id} ORDER BY created_at`;
      if (!tasks.length) throw conflict(t('La tarima {lpnCode} no tiene acomodo pendiente.', { lpnCode: i.lpnCode }));
      const to = await locationByCode(ctx.tx, w.id, i.toLocationCode);
      const results = [];
      for (const { id } of tasks) results.push(await confirmTask(ctx, await loadTask(ctx, id), to, undefined, i.overrideReason));
      return { lpnCode: i.lpnCode, location: to.code, tasks: results.length, results };
    },
  });

  r.command({
    name: 'putaway.report_full',
    description: m('El operador avisa que la ubicación sugerida está llena, ocupada o dañada: se sugiere otra y queda registrado.'),
    permission: 'putaway.confirm',
    input: z.object({ taskId: z.string().uuid(), reason: z.enum(['full', 'occupied', 'blocked', 'damaged', 'other']), note: z.string().max(300).optional() }),
    async scope(i, ctx) {
      return { warehouseId: (await loadTask(ctx, i.taskId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const taskRow = await loadTask(ctx, i.taskId);
      if (taskRow.kind !== 'putaway') throw invalid(t('Esa tarea no es de acomodo.'));
      assertCanWork(ctx, taskRow);
      const p = taskRow.payload as PutawayPayload;
      const [cur] = taskRow.to_location_id ? await ctx.tx<{ code: string }[]>`SELECT code FROM wms.location WHERE id = ${taskRow.to_location_id}` : [];
      const excluded = [...new Set([...(p.excluded ?? []), ...(taskRow.to_location_id ? [taskRow.to_location_id] : [])])];
      const pending = (taskRow.qty ?? 0) - taskRow.done_qty;
      const next = await suggestInboundLocation(ctx.tx, ctx.orgId, {
        warehouseId: taskRow.warehouse_id, itemId: taskRow.item_id!, lotId: taskRow.lot_id, qty: pending, status: p.status ?? 'available', excludeLocationIds: excluded,
      });
      // Si la llena era la intermedia del primer paso, se va directo a la final.
      await ctx.tx`UPDATE wms.task SET to_location_id = ${next?.locationId ?? null}, updated_by = ${ctx.actor.id},
                   payload = payload || ${ctx.tx.json({ excluded, step: p.step === 1 ? null : (p.step ?? null), strategy: next?.strategy ?? null,
                     reason: next?.reason ?? t('Sin ubicación disponible: elige una y avisa al supervisor') })}
                   WHERE id = ${taskRow.id}`;
      await recordDiscrepancy(ctx, {
        warehouseId: taskRow.warehouse_id, kind: next?.overflow || !next ? 'putaway_overflow' : 'putaway_override', receiptId: taskRow.reference_kind === 'receipt' ? taskRow.reference_id : null,
        itemId: taskRow.item_id, qty: pending, reasonCode: i.reason, description: i.note ?? null,
        detail: { taskId: taskRow.id, reported: cur?.code ?? null, next: next?.locationCode ?? null },
        // La ubicación llena se revisa (conteo o reacomodo); si no hay lugar, el supervisor debe actuar.
        open: !next || !!next.overflow || i.reason !== 'full',
      });
      if (!next) await ctx.emit('putaway.no_location', { taskId: taskRow.id, itemId: taskRow.item_id, qty: pending });
      return { taskId: taskRow.id, reported: cur?.code ?? null, newLocation: next?.locationCode ?? null, reason: next?.reason ?? null };
    },
  });

  r.command({
    name: 'putaway.pause',
    description: m('Deja una tarea de acomodo a medias (fin de turno, equipo descompuesto): queda libre para que otra persona termine lo que falta.'),
    permission: 'putaway.confirm',
    input: z.object({ taskId: z.string().uuid(), reason: z.string().trim().min(3).max(300) }),
    async scope(i, ctx) {
      return { warehouseId: (await loadTask(ctx, i.taskId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const taskRow = await loadTask(ctx, i.taskId);
      if (taskRow.kind !== 'putaway') throw invalid(t('Esa tarea no es de acomodo.'));
      assertCanWork(ctx, taskRow);
      const pauses = [...(((taskRow.payload as { pauses?: unknown[] }).pauses) ?? []), { by: ctx.actor.id, reason: i.reason, done: taskRow.done_qty }];
      await ctx.tx`UPDATE wms.task SET assigned_to = NULL, status = 'open', updated_by = ${ctx.actor.id},
                   payload = payload || ${ctx.tx.json({ pauses } as never)} WHERE id = ${taskRow.id}`;
      await ctx.audit('putaway.pause', 'task', taskRow.id, null, { reason: i.reason, done: taskRow.done_qty });
      return { taskId: taskRow.id, done: taskRow.done_qty, remaining: (taskRow.qty ?? 0) - taskRow.done_qty };
    },
  });

  r.command({
    name: 'receipt.release_putaway',
    description: m('El supervisor revisa la vista previa del acomodo, cambia destinos si quiere y lo libera para que se trabaje.'),
    input: z.object({
      receiptId: z.string().uuid(),
      changes: z.array(z.object({ taskId: z.string().uuid(), toLocationCode: code })).max(500).default([]),
    }),
    async scope(i, ctx) {
      const [rec] = await ctx.tx<{ warehouse_id: string }[]>`SELECT warehouse_id FROM wms.receipt WHERE id = ${i.receiptId} AND org_id = ${ctx.orgId}`;
      if (!rec) throw missing(t('No encontré la recepción.'));
      return { warehouseId: rec.warehouse_id };
    },
    async handler(ctx, i) {
      const tasks = await ctx.tx<{ id: string; warehouse_id: string; payload: PutawayPayload }[]>`
        SELECT id, warehouse_id, payload FROM wms.task WHERE reference_kind = 'receipt' AND reference_id = ${i.receiptId}
          AND kind = 'putaway' AND status IN ('open','assigned','in_progress') FOR UPDATE`;
      for (const c of i.changes) {
        const taskRow = tasks.find((x) => x.id === c.taskId);
        if (!taskRow) throw missing(t('No encontré esa tarea de acomodo en la recepción.'));
        const to = await locationByCode(ctx.tx, taskRow.warehouse_id, c.toLocationCode);
        const roles = rolesForStatus(taskRow.payload.status ?? 'available');
        if (!roles.includes(to.role)) throw invalid(t('{code} es de tipo {role}; para esta mercancía sirve: {roles}.', { code: to.code, role: to.role, roles: roles.join(', ') }));
        await ctx.tx`UPDATE wms.task SET to_location_id = ${to.id},
                     payload = payload || ${ctx.tx.json({ strategy: 'supervisor', reason: t('Destino elegido por el supervisor'), step: null })} WHERE id = ${taskRow.id}`;
      }
      const held = tasks.filter((t) => t.payload.held);
      for (const t of held) await ctx.tx`UPDATE wms.task SET payload = payload || ${ctx.tx.json({ held: false })} WHERE id = ${t.id}`;
      await ctx.audit('receipt.release_putaway', 'receipt', i.receiptId, null, { released: held.length, changes: i.changes });
      await ctx.emit('putaway.released', { receiptId: i.receiptId, tasks: held.length });
      return { released: held.length, changed: i.changes.length };
    },
  });

  r.query({
    name: 'view.putaway_preview',
    description: m('Vista previa del acomodo: a dónde iría cada cosa de una recepción (o de un documento antes de recibirlo) y por qué.'),
    input: z.object({ receiptId: z.string().uuid().optional(), asnId: z.string().uuid().optional() }),
    async handler(ctx, i) {
      if (i.receiptId) {
        return ctx.db`
          SELECT t.id AS task_id, t.status, it.sku, lot.lot_code, (t.qty - t.done_qty)::float AS qty, fl.code AS from_location,
                 tl.code AS to_location, finl.code AS final_location, t.payload->>'strategy' AS strategy, t.payload->>'reason' AS reason,
                 t.payload->>'status' AS stock_status, coalesce((t.payload->>'held')::boolean, false) AS held
          FROM wms.task t JOIN wms.item it ON it.id = t.item_id LEFT JOIN wms.lot lot ON lot.id = t.lot_id
          LEFT JOIN wms.location fl ON fl.id = t.from_location_id LEFT JOIN wms.location tl ON tl.id = t.to_location_id
          LEFT JOIN wms.location finl ON finl.id = (t.payload->>'finalLocationId')::uuid
          WHERE t.org_id = ${ctx.orgId} AND t.reference_kind = 'receipt' AND t.reference_id = ${i.receiptId} AND t.kind = 'putaway'
            AND t.status IN ('open','assigned','in_progress')
          ORDER BY t.created_at`;
      }
      if (!i.asnId) throw invalid(t('Indica la recepción o el documento.'));
      // Antes de recibir: simula cada línea pendiente (no reserva nada; puede cambiar al recibir).
      const lines = await ctx.db<{ warehouse_id: string; item_id: string; sku: string; pending: number; lot_code: string | null }[]>`
        SELECT a.warehouse_id, l.item_id, it.sku, (l.expected_qty - l.received_qty)::float AS pending, l.lot_code
        FROM wms.asn_line l JOIN wms.asn a ON a.id = l.asn_id JOIN wms.item it ON it.id = l.item_id
        WHERE l.asn_id = ${i.asnId} AND a.org_id = ${ctx.orgId} AND l.expected_qty > l.received_qty ORDER BY l.line_no`;
      const out = [];
      for (const l of lines) {
        const [lot] = l.lot_code ? await ctx.db<{ id: string }[]>`SELECT id FROM wms.lot WHERE item_id = ${l.item_id} AND lot_code = ${l.lot_code}` : [];
        const s = await suggestInboundLocation(ctx.db, ctx.orgId, { warehouseId: l.warehouse_id, itemId: l.item_id, lotId: lot?.id ?? null, qty: l.pending, status: 'available' });
        out.push({ sku: l.sku, lot_code: l.lot_code, qty: l.pending, to_location: s?.locationCode ?? null, strategy: s?.strategy ?? null, reason: s?.reason ?? t('Sin ubicación disponible') });
      }
      return out;
    },
  });
}
