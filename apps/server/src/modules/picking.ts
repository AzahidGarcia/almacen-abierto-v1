// Surtido al nivel de piso real: excepciones (sustituto, ubicación vacía,
// dañado, ubicación alterna, deshacer), liberación sin ola, decisión ante
// faltante, plantillas de ola, vista previa y cancelación de olas.
//
// Cada excepción termina en un estado explicable: nada se borra, el
// inventario se mueve con movimientos y las reservas se liberan o se pasan
// a otra ubicación.
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { resolveSetting } from '../core/config.js';
import { conflict, forbidden, invalid, missing, notFound } from '../core/errors.js';
import { applyMovement, reserve } from '../core/inventory.js';
import type { CommandContext } from '../core/types.js';
import { itemByCode, locationByCode, ownerByCode, warehouseByCode } from './lookup.js';
import { assertCanWork, loadTask, type TaskRow } from './tasks.js';
import {
  ALLOW_SUBSTITUTION, PICK_METHODS, type PickResult, type ShortageAction, allocateOrder, applyShortage, createPickTasks, customerPolicy,
  loadBalance, loadOrder, maybeCompleteWave, moveTaskToSource, reallocateAfterShort, refreshOrderStatus, releaseShort, shortTask,
  takeFromTask, unwindOrder, waveSummary,
} from './outbound-core.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);
const reason = z.string().trim().min(3).max(200);

type DoPick = (ctx: CommandContext, i: { taskId: string; locationCode: string; sku: string; qty: number; lotCode?: string; serial?: string;
  containerCode?: string; confirmOverPick: boolean }) => Promise<PickResult>;

/** Tarea de surtido que se puede trabajar, con la ubicación escaneada validada. */
async function pickTaskAt(ctx: CommandContext, taskId: string, locationCode: string) {
  const taskRow = await loadTask(ctx, taskId);
  if (taskRow.kind !== 'pick') throw invalid(t('Esa tarea no es de surtido.'));
  assertCanWork(ctx, taskRow);
  const loc = await locationByCode(ctx.tx, taskRow.warehouse_id, locationCode);
  return { t: taskRow, loc };
}

async function taskLocationCode(ctx: CommandContext, t: TaskRow) {
  const [l] = await ctx.tx<{ code: string }[]>`SELECT code FROM wms.location WHERE id = ${t.from_location_id}`;
  return l?.code ?? '';
}

export function registerPicking(r: Registry, doPick: DoPick) {
  const taskScope = async (i: { taskId: string }, ctx: CommandContext) => ({ warehouseId: (await loadTask(ctx, i.taskId, false)).warehouse_id });

  // ---------------- Excepciones de surtido ----------------

  r.command({
    name: 'pick.location_empty',
    description: m('El surtidor llega y la ubicación está vacía: crea conteo de la ubicación, reasigna desde otra ubicación esta tarea y las demás que apuntaban ahí, y si ya no hay aplica la decisión ante faltante.'),
    input: z.object({ taskId: z.string().uuid(), locationCode: code, reason: reason.default(m('Ubicación vacía al surtir')) }),
    scope: taskScope,
    async handler(ctx, i) {
      const { t: taskRow, loc } = await pickTaskAt(ctx, i.taskId, i.locationCode);
      if (loc.id !== taskRow.from_location_id) throw invalid(t('Confirma vacía la ubicación de la tarea ({ctx}), no otra.', { ctx: await taskLocationCode(ctx, taskRow) }));
      const missing = (taskRow.qty ?? 0) - taskRow.done_qty;
      const out = await shortTask(ctx, taskRow, missing, i.reason, { count: true });
      // Las otras tareas activas del mismo artículo en esa ubicación tampoco se podrán surtir: se reasignan.
      const others = await ctx.tx<TaskRow[]>`
        SELECT * FROM wms.task WHERE kind = 'pick' AND from_location_id = ${loc.id} AND item_id = ${taskRow.item_id} AND id <> ${taskRow.id}
          AND status IN ('open','assigned','in_progress') AND qty > done_qty FOR UPDATE`;
      let otherTasks = 0;
      for (const o of others) {
        const orderIds = await releaseShort(ctx, o, (o.qty ?? 0) - o.done_qty, i.reason);
        await reallocateAfterShort(ctx, o, orderIds, i.reason);
        otherTasks += 1;
      }
      await ctx.audit('pick.location_empty', 'task', taskRow.id, null, { ...i, ...out, otherTasks });
      await ctx.emit('pick.short', { taskId: taskRow.id, missing, reason: 'location_empty' });
      return { ...out, otherTasksReallocated: otherTasks };
    },
  });

  r.command({
    name: 'pick.damaged',
    description: m('Artículo dañado en la ubicación: lo pasa a estado dañado (mismo lugar, para que calidad decida), libera esa parte y la reasigna de otro inventario.'),
    input: z.object({ taskId: z.string().uuid(), locationCode: code, sku: code, damagedQty: z.coerce.number().positive(), reason }),
    scope: taskScope,
    async handler(ctx, i) {
      const { t: taskRow, loc } = await pickTaskAt(ctx, i.taskId, i.locationCode);
      if (loc.id !== taskRow.from_location_id) throw invalid(t('Reporta el daño en la ubicación de la tarea ({ctx}).', { ctx: await taskLocationCode(ctx, taskRow) }));
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku);
      if (item.id !== taskRow.item_id) throw invalid(t('Ese no es el artículo de la tarea.'));
      const units = i.damagedQty * item.factor;
      const pending = (taskRow.qty ?? 0) - taskRow.done_qty;
      // 1) Libera de la tarea lo dañado (hasta lo pendiente) para poder cambiarle el estado.
      const orderIds = await releaseShort(ctx, taskRow, Math.min(units, pending), t('Dañado: {reason}', { reason: i.reason }));
      // 2) Cambia el estado del inventario: sigue en la ubicación, pero dañado (no se asigna).
      const movementId = await applyMovement(ctx, {
        type: 'status', category: 'damage', itemId: taskRow.item_id!, ownerId: taskRow.owner_id!, lotId: taskRow.lot_id,
        from: { locationId: loc.id, status: 'available' }, to: { locationId: loc.id, status: 'damaged' },
        qty: units, reasonCode: 'DAMAGED_AT_PICK', note: i.reason, reference: { kind: 'task', id: taskRow.id },
      });
      // 3) Reasigna lo que faltó para los pedidos (de esta u otra ubicación).
      const out = await reallocateAfterShort(ctx, taskRow, orderIds, t('Dañado: {reason}', { reason: i.reason }));
      await ctx.audit('pick.damaged', 'task', taskRow.id, null, { ...i, movementId, ...out });
      await ctx.emit('inventory.damaged', { taskId: taskRow.id, locationId: loc.id, itemId: taskRow.item_id, qty: units });
      return { movementId, damaged: units, ...out };
    },
  });

  r.command({
    name: 'pick.from_alternate',
    description: m('Surte de una ubicación distinta a la asignada (con motivo): pasa la reserva a esa ubicación y confirma el surtido.'),
    input: z.object({ taskId: z.string().uuid(), locationCode: code, sku: code, qty: z.coerce.number().positive(), reason, containerCode: code.optional() }),
    scope: taskScope,
    async handler(ctx, i) {
      const { t: taskRow, loc } = await pickTaskAt(ctx, i.taskId, i.locationCode);
      if (loc.id === taskRow.from_location_id) throw invalid(t('Esa es la ubicación asignada: usa el surtido normal.'));
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku);
      if (item.id !== taskRow.item_id) throw invalid(t('Ese no es el artículo de la tarea.'));
      const units = i.qty * item.factor;
      const pending = (taskRow.qty ?? 0) - taskRow.done_qty;
      if (units > pending) throw invalid(t('Solo faltan {pending} por surtir en esta tarea.', { pending }));
      // Mismo lote que el asignado (para otro lote, usa el surtido normal escaneando el lote).
      const b = await loadBalance(ctx, { locationId: loc.id, itemId: taskRow.item_id!, ownerId: taskRow.owner_id!, lotId: taskRow.lot_id });
      if (!b || b.status !== 'available') throw conflict(taskRow.lot_id ? t('No hay {sku} disponible de ese lote en {code}.', { sku: item.sku, code: loc.code }) : t('No hay {sku} disponible en {code}.', { sku: item.sku, code: loc.code }));
      const newTaskId = await moveTaskToSource(ctx, taskRow, b, units, t('Ubicación alterna: {reason}', { reason: i.reason }));
      const lot = taskRow.lot_id ? (await ctx.tx<{ lot_code: string }[]>`SELECT lot_code FROM wms.lot WHERE id = ${taskRow.lot_id}`)[0]?.lot_code : undefined;
      const out = await doPick(ctx, { taskId: newTaskId, locationCode: loc.code, sku: item.sku, qty: units, lotCode: lot, containerCode: i.containerCode, confirmOverPick: false });
      await ctx.audit('pick.from_alternate', 'task', taskRow.id, null, { ...i, newTaskId });
      await maybeCompleteWave(ctx, taskRow.group_id);
      return { taskId: newTaskId, movementId: out.movementId, putTo: out.putTo };
    },
  });

  r.command({
    name: 'pick.substitute',
    description: m('Surte un artículo sustituto registrado cuando falta el original, si el dueño y el cliente lo permiten. El original queda cubierto en la línea y el sustituto va en una línea nueva ligada.'),
    input: z.object({
      taskId: z.string().uuid(), locationCode: code, sku: code, qty: z.coerce.number().positive(), lotCode: code.optional(), reason,
      containerCode: code.optional(),
    }),
    scope: taskScope,
    async handler(ctx, i) {
      const { t: taskRow, loc } = await pickTaskAt(ctx, i.taskId, i.locationCode);
      const sub = await itemByCode(ctx.tx, ctx.orgId, i.sku);
      if (sub.id === taskRow.item_id) throw invalid(t('Ese es el artículo original: usa el surtido normal.'));
      // La sustitución es por línea de pedido: la tarea debe ser de una sola línea.
      const lines = await ctx.tx<{ id: string; order_id: string }[]>`
        SELECT DISTINCT a.order_line_id AS id, ol.order_id FROM wms.allocation a JOIN wms.order_line ol ON ol.id = a.order_line_id
        WHERE a.pick_task_id = ${taskRow.id} AND a.status = 'open'`;
      if (lines.length !== 1) throw invalid(t('Esta tarea junta varios pedidos: sustituye desde la tarea de un solo pedido.'));
      const order = await loadOrder(ctx, lines[0]!.order_id);
      const policy = await customerPolicy(ctx, order.customer_id);
      const allowed = policy?.allow_substitution ?? (await resolveSetting<boolean>(ctx.tx, ctx.orgId, ALLOW_SUBSTITUTION.key,
        { warehouseId: taskRow.warehouse_id, itemId: taskRow.item_id, ownerId: taskRow.owner_id })).value;
      if (!allowed) throw forbidden(policy?.allow_substitution === false ? t('El cliente de este pedido no acepta sustitutos.') : t('Este artículo no permite sustitutos.'));
      const [rule] = await ctx.tx<{ ratio: number }[]>`
        SELECT ratio::float FROM wms.item_substitute
        WHERE item_id = ${taskRow.item_id} AND substitute_item_id = ${sub.id} AND archived_at IS NULL
          AND (customer_id IS NULL OR customer_id = ${order.customer_id})
        ORDER BY customer_id NULLS LAST, priority LIMIT 1`;
      if (!rule) throw invalid(t('{sku} no está registrado como sustituto permitido de este artículo.', { sku: sub.sku }));
      if (sub.owner_id !== order.owner_id) throw invalid(t('El sustituto debe ser del mismo dueño de inventario.'));
      const subUnits = i.qty * sub.factor;
      const covers = subUnits / rule.ratio; // unidades del original que cubre
      const pending = (taskRow.qty ?? 0) - taskRow.done_qty;
      if (covers > pending + 1e-9) throw invalid(t('Con {subUnits} del sustituto cubres {covers} y solo faltan {pending}.', { subUnits, covers, pending }));
      // Saldo del sustituto en la ubicación escaneada.
      let lotId: string | null = null;
      if (i.lotCode) {
        const [lot] = await ctx.tx<{ id: string; on_hold: boolean }[]>`SELECT id, on_hold FROM wms.lot WHERE item_id = ${sub.id} AND lot_code = ${i.lotCode}`;
        if (!lot) throw missing(t('No encontré el lote {lotCode} del sustituto.', { lotCode: i.lotCode }));
        if (lot.on_hold) throw conflict(t('El lote {lotCode} está retenido.', { lotCode: i.lotCode }));
        lotId = lot.id;
      } else if (sub.lot_controlled) throw invalid(t('El sustituto se controla por lote: escanea el lote.'));
      const b = await loadBalance(ctx, { locationId: loc.id, itemId: sub.id, ownerId: order.owner_id, lotId });
      if (!b || b.free < subUnits) throw conflict(t('En {code} no hay {subUnits} libres de {sku}.', { code: loc.code, subUnits, sku: sub.sku }));
      // 1) El original deja de surtirse por esa cantidad: se libera y queda "cubierto por sustituto".
      const lineId = lines[0]!.id;
      await ctx.tx`SELECT id FROM wms.order_line WHERE id = ${lineId} FOR UPDATE`;
      const taken = (await takeFromTask(ctx, taskRow, covers)).reduce((s, x) => s + x.take, 0);
      await ctx.tx`UPDATE wms.order_line SET allocated_qty = allocated_qty - ${taken}, substituted_qty = substituted_qty + ${taken} WHERE id = ${lineId}`;
      // 2) Línea nueva con el sustituto, ligada a la original, ya reservada en la ubicación escaneada.
      const [ln] = await ctx.tx<{ n: number }[]>`SELECT coalesce(max(line_no), 0)::int + 1 AS n FROM wms.order_line WHERE order_id = ${order.id}`;
      const [newLine] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.order_line (org_id, order_id, line_no, item_id, qty, allocated_qty, substitute_for_line_id)
        VALUES (${ctx.orgId}, ${order.id}, ${ln!.n}, ${sub.id}, ${subUnits}, ${subUnits}, ${lineId}) RETURNING id`;
      if (!(await reserve(ctx.tx, b.id, subUnits))) throw conflict(t('El inventario de {code} lo acaba de tomar otro pedido.', { code: loc.code }));
      const [a] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.allocation (org_id, order_line_id, balance_id, location_id, lot_id, qty) VALUES (${ctx.orgId}, ${newLine!.id}, ${b.id}, ${loc.id}, ${lotId}, ${subUnits}) RETURNING id`;
      // 3) Tarea para el sustituto (misma ola y mismo contenedor) y se surte en este mismo paso.
      const payload = { ...taskRow.payload, orders: [{ allocationId: a!.id, orderId: order.id, orderNumber: order.order_number, qty: subUnits }], substituteFor: taskRow.id, substituteReason: i.reason };
      const [nt] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.task (org_id, warehouse_id, kind, priority, assigned_to, group_id, reference_kind, reference_id, item_id, owner_id, lot_id,
                              from_location_id, to_location_id, qty, sequence, payload, created_by)
        VALUES (${ctx.orgId}, ${taskRow.warehouse_id}, 'pick', ${0}, ${ctx.actor.id}, ${taskRow.group_id}, 'order', ${order.id}, ${sub.id}, ${order.owner_id}, ${lotId},
                ${loc.id}, ${taskRow.to_location_id}, ${subUnits}, ${0}, ${ctx.tx.json(payload as never)}, ${ctx.actor.id}) RETURNING id`;
      await ctx.tx`UPDATE wms.allocation SET pick_task_id = ${nt!.id} WHERE id = ${a!.id}`;
      const out = await doPick(ctx, { taskId: nt!.id, locationCode: loc.code, sku: sub.sku, qty: subUnits, lotCode: i.lotCode, containerCode: i.containerCode, confirmOverPick: false });
      await refreshOrderStatus(ctx, order.id);
      await maybeCompleteWave(ctx, taskRow.group_id);
      await ctx.audit('pick.substitute', 'order_line', lineId, null, { ...i, covers, substituteLineNo: ln!.n });
      await ctx.emit('pick.substituted', { orderId: order.id, orderNumber: order.order_number, lineId, substituteSku: sub.sku, qty: subUnits, covers });
      return { substituteLineNo: ln!.n, picked: subUnits, covers, taskId: nt!.id, putTo: out.putTo };
    },
  });

  r.command({
    name: 'pick.undo',
    description: m('Deshace un surtido (por error del surtidor): regresa la cantidad de preparación a su ubicación con un movimiento de reversa auditado y la tarea vuelve a quedar pendiente.'),
    input: z.object({ taskId: z.string().uuid(), qty: z.coerce.number().positive(), reason }),
    scope: taskScope,
    async handler(ctx, i) {
      const taskRow = await loadTask(ctx, i.taskId);
      if (taskRow.kind !== 'pick') throw invalid(t('Esa tarea no es de surtido.'));
      const isSupervisor = ctx.actor.permissions.includes('*') || ctx.actor.permissions.includes('task.*');
      if (taskRow.assigned_to && taskRow.assigned_to !== ctx.actor.id && !isSupervisor) throw forbidden(t('Esa tarea la surtió otra persona: pide a un supervisor que la deshaga.'));
      if (taskRow.done_qty < i.qty) throw invalid(t('Solo se han surtido {done_qty} en esta tarea.', { done_qty: taskRow.done_qty }));
      const allocs = await ctx.tx<{ id: string; balance_id: string; picked_qty: number; shipped_qty: number; staged_location_id: string; order_line_id: string; order_id: string;
        location_id: string; lot_id: string | null; serial: string | null; lpn_id: string | null; line_picked: number; line_packed: number; order_status: string }[]>`
        SELECT a.id, a.balance_id, a.picked_qty::float, a.shipped_qty::float, a.staged_location_id, a.order_line_id, ol.order_id,
               b.location_id, b.lot_id, b.serial, b.lpn_id, ol.picked_qty::float AS line_picked, ol.packed_qty::float AS line_packed, o.status AS order_status
        FROM wms.allocation a JOIN wms.order_line ol ON ol.id = a.order_line_id JOIN wms.outbound_order o ON o.id = ol.order_id
        JOIN wms.inventory_balance b ON b.id = a.balance_id
        WHERE a.pick_task_id = ${taskRow.id} AND a.status IN ('open','picked') AND a.picked_qty > a.shipped_qty
        ORDER BY a.created_at DESC FOR UPDATE OF a`;
      let left = i.qty;
      const movements: number[] = [];
      const orders = new Set<string>();
      for (const a of allocs) {
        if (left <= 0) break;
        const take = Math.min(left, a.picked_qty - a.shipped_qty);
        if (a.order_status === 'shipped') throw conflict(t('El pedido ya se embarcó: registra una devolución.'));
        if (a.line_picked - a.line_packed < take) throw conflict(t('Esa cantidad ya está empacada: primero sácala de la caja (desempacar) y luego deshaz el surtido.'));
        // Movimiento de reversa: de preparación a la ubicación original, marcado como error humano.
        movements.push(await applyMovement(ctx, {
          type: 'move', category: 'human_error', itemId: taskRow.item_id!, ownerId: taskRow.owner_id!, lotId: a.lot_id, serial: a.serial,
          from: { locationId: a.staged_location_id }, to: { locationId: a.location_id, lpnId: a.lpn_id }, qty: take,
          reasonCode: 'PICK_UNDO', note: i.reason, reference: { kind: 'task', id: taskRow.id },
        }));
        // Lo regresado vuelve a quedar reservado para el mismo pedido.
        if (!(await reserve(ctx.tx, a.balance_id, take))) throw conflict(t('No se pudo volver a reservar el inventario regresado.'));
        await ctx.tx`UPDATE wms.allocation SET picked_qty = picked_qty - ${take}, status = 'open' WHERE id = ${a.id}`;
        await ctx.tx`UPDATE wms.order_line SET picked_qty = picked_qty - ${take} WHERE id = ${a.order_line_id}`;
        orders.add(a.order_id);
        left -= take;
      }
      if (left > 0) throw conflict(t('Solo se pueden deshacer {qty}: lo demás ya no está en preparación.', { qty: i.qty - left }));
      await ctx.tx`UPDATE wms.task SET done_qty = done_qty - ${i.qty}, status = CASE WHEN done_qty - ${i.qty} > 0 THEN 'in_progress' ELSE 'assigned' END,
                   finished_at = NULL, assigned_to = coalesce(assigned_to, ${ctx.actor.id}) WHERE id = ${taskRow.id}`;
      if (taskRow.group_id) await ctx.tx`UPDATE wms.wave SET status = 'released' WHERE id = ${taskRow.group_id} AND status = 'completed'`;
      for (const o of orders) await refreshOrderStatus(ctx, o);
      await ctx.audit('pick.undo', 'task', taskRow.id, null, { ...i, movements });
      return { movements, taskId: taskRow.id };
    },
  });

  // ---------------- Liberación y faltantes a nivel pedido ----------------

  r.command({
    name: 'order.release',
    description: m('Liberación continua sin ola: toma los pedidos abiertos por prioridad, asigna inventario y crea sus tareas de surtido de inmediato.'),
    input: z.object({
      warehouseCode: code, stagingLocationCode: code, orderNumbers: z.array(code).optional(), ownerCode: code.optional(),
      maxOrders: z.number().int().min(1).max(500).default(20), pickMethod: z.enum(['discrete', 'batch', 'zone']).default('discrete'),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const staging = await locationByCode(ctx.tx, w.id, i.stagingLocationCode);
      if (!['staging', 'shipping'].includes(staging.role)) throw invalid(t('{code} no es una ubicación de preparación o embarque.', { code: staging.code }));
      const ownerId = i.ownerCode ? (await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode)).id : null;
      const orders = await ctx.tx<{ id: string; order_number: string }[]>`
        SELECT id, order_number FROM wms.outbound_order
        WHERE warehouse_id = ${w.id} AND wave_id IS NULL AND status IN ('open','partially_allocated','allocated')
          AND (${i.orderNumbers ?? null}::text[] IS NULL OR order_number = ANY(${i.orderNumbers ?? null}::text[]))
          AND (${ownerId}::uuid IS NULL OR owner_id = ${ownerId})
        ORDER BY priority, requested_ship_date NULLS LAST, created_at LIMIT ${i.maxOrders} FOR UPDATE`;
      if (!orders.length) throw invalid(t('No hay pedidos por liberar.'));
      const short: { orderNumber: string; lines: number }[] = [];
      for (const o of orders) {
        const res = await allocateOrder(ctx, o.id);
        if (res.shortLines.length) short.push({ orderNumber: o.order_number, lines: res.shortLines.length });
        await ctx.tx`UPDATE wms.outbound_order SET released_at = coalesce(released_at, now()) WHERE id = ${o.id}`;
      }
      const tasks = await createPickTasks(ctx, { warehouseId: w.id, waveId: null, method: i.pickMethod, stagingLocationId: staging.id, orderIds: orders.map((o) => o.id) });
      await ctx.audit('order.release', 'warehouse', w.id, null, { orders: orders.length, tasks });
      return { orders: orders.length, orderNumbers: orders.map((o) => o.order_number), tasks, ordersWithShortage: short };
    },
  });

  r.command({
    name: 'order.resolve_shortage',
    description: m('Resuelve las líneas de un pedido que no alcanzaron inventario: intenta asignar otra vez y, a lo que siga faltando, aplica la decisión (embarcar parcial, backorder o cancelar la línea).'),
    input: z.object({ orderId: z.string().uuid(), action: z.enum(['ship_partial', 'backorder', 'cancel_line']).optional(), reason: reason.default(m('Faltante de inventario')) }),
    async scope(i, ctx) {
      const o = await loadOrder(ctx, i.orderId, false);
      return { warehouseId: o.warehouse_id, ownerId: o.owner_id };
    },
    async handler(ctx, i) {
      const res = await allocateOrder(ctx, i.orderId);
      const lines: { lineId: string; missing: number; action: ShortageAction; backorderNumber: string | null }[] = [];
      for (const sl of res.shortLines) lines.push({ lineId: sl.lineId, missing: sl.missing, ...(await applyShortage(ctx, sl.lineId, sl.missing, i.reason, i.action)) });
      // Lo que sí se asignó necesita tareas: con el método de su ola, o discreto si va sin ola.
      const o = await loadOrder(ctx, i.orderId, false);
      if (res.allocationIds.length) {
        const [wave] = o.wave_id ? await ctx.tx<{ pick_method: 'discrete'; staging_location_id: string; cluster_size: number; status: string }[]>`
          SELECT pick_method, staging_location_id, cluster_size, status FROM wms.wave WHERE id = ${o.wave_id}` : [];
        const [prev] = await ctx.tx<{ to_location_id: string }[]>`SELECT to_location_id FROM wms.task WHERE kind = 'pick' AND reference_id = ${o.id} LIMIT 1`;
        const stagingId = wave?.staging_location_id ?? prev?.to_location_id;
        if (stagingId && (!wave || wave.status !== 'planned')) {
          await createPickTasks(ctx, { warehouseId: o.warehouse_id, waveId: o.wave_id, method: wave?.pick_method ?? 'discrete', stagingLocationId: stagingId, orderIds: [o.id], clusterSize: wave?.cluster_size });
        }
      }
      return { reallocated: res.allocationIds.length, lines, status: await refreshOrderStatus(ctx, i.orderId) };
    },
  });

  // ---------------- Reglas: sustitutos y política por cliente ----------------

  r.command({
    name: 'order.substitute_set',
    description: m('Registra (o archiva) un sustituto permitido para un artículo, opcionalmente solo para un cliente.'),
    input: z.object({
      sku: code, substituteSku: code, customerCode: code.optional(), ratio: z.coerce.number().positive().default(1),
      priority: z.coerce.number().int().min(1).max(99).default(1), archive: z.boolean().default(false),
    }),
    async handler(ctx, i) {
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku);
      const sub = await itemByCode(ctx.tx, ctx.orgId, i.substituteSku);
      if (item.id === sub.id) throw invalid(t('Un artículo no puede ser sustituto de sí mismo.'));
      let customerId: string | null = null;
      if (i.customerCode) {
        const [c] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${ctx.orgId} AND kind = 'customer' AND code = ${i.customerCode}`;
        if (!c) throw missing(t('No encontré el cliente "{customerCode}".', { customerCode: i.customerCode }));
        customerId = c.id;
      }
      const [row] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.item_substitute (org_id, item_id, substitute_item_id, customer_id, ratio, priority, archived_at, created_by)
        VALUES (${ctx.orgId}, ${item.id}, ${sub.id}, ${customerId}, ${i.ratio}, ${i.priority}, ${i.archive ? ctx.tx`now()` : null}, ${ctx.actor.id})
        ON CONFLICT (item_id, substitute_item_id, customer_id) DO UPDATE
          SET ratio = EXCLUDED.ratio, priority = EXCLUDED.priority, archived_at = EXCLUDED.archived_at
        RETURNING id`;
      await ctx.audit('order.substitute_set', 'item_substitute', row!.id, null, i);
      return { id: row!.id };
    },
  });

  r.command({
    name: 'order.customer_policy_set',
    description: m('Define lo que acepta un cliente: porcentaje de sobre-surtido, decisión ante faltante y si acepta sustitutos. Vacío = se usa el ajuste general.'),
    input: z.object({
      customerCode: code, acceptOverShipPct: z.coerce.number().min(0).max(100).nullable().optional(),
      shortageAction: z.enum(['ship_partial', 'backorder', 'cancel_line']).nullable().optional(), allowSubstitution: z.boolean().nullable().optional(),
    }),
    async handler(ctx, i) {
      const [c] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${ctx.orgId} AND kind = 'customer' AND code = ${i.customerCode}`;
      if (!c) throw missing(t('No encontré el cliente "{customerCode}".', { customerCode: i.customerCode }));
      const [before] = await ctx.tx`SELECT accept_over_ship_pct, shortage_action, allow_substitution FROM wms.customer_outbound_policy WHERE customer_id = ${c.id}`;
      await ctx.tx`
        INSERT INTO wms.customer_outbound_policy (org_id, customer_id, accept_over_ship_pct, shortage_action, allow_substitution, created_by)
        VALUES (${ctx.orgId}, ${c.id}, ${i.acceptOverShipPct ?? null}, ${i.shortageAction ?? null}, ${i.allowSubstitution ?? null}, ${ctx.actor.id})
        ON CONFLICT (customer_id) DO UPDATE SET accept_over_ship_pct = EXCLUDED.accept_over_ship_pct,
          shortage_action = EXCLUDED.shortage_action, allow_substitution = EXCLUDED.allow_substitution`;
      await ctx.audit('order.customer_policy_set', 'partner', c.id, before ?? null, i);
      return { ok: true };
    },
  });

  // ---------------- Olas: plantillas, vista previa y cancelación ----------------

  r.command({
    name: 'wave.template_set',
    description: m('Crea o actualiza una plantilla de ola: criterios guardados (dueño, cliente, transportista, prioridad, días, hora de corte), método y ubicación de preparación.'),
    input: z.object({
      warehouseCode: code, code, name: z.string().trim().min(1).max(80), pickMethod: z.enum(PICK_METHODS).default('discrete'),
      stagingLocationCode: code, ownerCode: code.optional(), customerCode: code.optional(), carrierCode: code.optional(),
      maxOrders: z.coerce.number().int().min(1).max(5000).default(100), maxPriority: z.coerce.number().int().min(1).max(99).optional(),
      shipWithinDays: z.coerce.number().int().min(0).max(365).optional(),
      cutoffTime: z.string().regex(/^\d{2}:\d{2}$/, m('Usa la hora como HH:MM')).optional(),
      clusterSize: z.coerce.number().int().min(1).max(50).default(6), replenishFirst: z.boolean().default(false), archive: z.boolean().default(false),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const staging = await locationByCode(ctx.tx, w.id, i.stagingLocationCode);
      if (!['staging', 'shipping'].includes(staging.role)) throw invalid(t('{code} no es una ubicación de preparación o embarque.', { code: staging.code }));
      const partner = async (kind: string, c?: string) => {
        if (!c) return null;
        const [p] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${ctx.orgId} AND kind = ${kind} AND code = ${c}`;
        if (!p) throw missing(kind === 'customer' ? t('No encontré el cliente "{code}".', { code: c }) : t('No encontré el transportista "{code}".', { code: c }));
        return p.id;
      };
      const ownerId = i.ownerCode ? (await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode)).id : null;
      const [row] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.wave_template (org_id, warehouse_id, code, name, owner_id, customer_id, carrier_id, pick_method, staging_location_id,
                                       max_orders, max_priority, ship_within_days, cutoff_time, cluster_size, replenish_first, archived_at, created_by)
        VALUES (${ctx.orgId}, ${w.id}, ${i.code}, ${i.name}, ${ownerId}, ${await partner('customer', i.customerCode)}, ${await partner('carrier', i.carrierCode)},
                ${i.pickMethod}, ${staging.id}, ${i.maxOrders}, ${i.maxPriority ?? null}, ${i.shipWithinDays ?? null}, ${i.cutoffTime ?? null},
                ${i.clusterSize}, ${i.replenishFirst}, ${i.archive ? ctx.tx`now()` : null}, ${ctx.actor.id})
        ON CONFLICT (warehouse_id, code) DO UPDATE SET name = EXCLUDED.name, owner_id = EXCLUDED.owner_id, customer_id = EXCLUDED.customer_id,
          carrier_id = EXCLUDED.carrier_id, pick_method = EXCLUDED.pick_method, staging_location_id = EXCLUDED.staging_location_id,
          max_orders = EXCLUDED.max_orders, max_priority = EXCLUDED.max_priority, ship_within_days = EXCLUDED.ship_within_days,
          cutoff_time = EXCLUDED.cutoff_time, cluster_size = EXCLUDED.cluster_size, replenish_first = EXCLUDED.replenish_first,
          archived_at = EXCLUDED.archived_at, updated_by = ${ctx.actor.id}
        RETURNING id`;
      await ctx.audit('wave.template_set', 'wave_template', row!.id, null, i);
      return { id: row!.id };
    },
  });

  r.command({
    name: 'wave.preview',
    description: m('Vista previa de una ola antes de liberarla: pedidos, líneas, unidades, faltantes previstos y tareas por zona. Simula la planeación y la liberación y deshace todo; no cambia nada.'),
    input: z.object({
      waveId: z.string().uuid().optional(), warehouseCode: code.optional(), templateCode: code.optional(), stagingLocationCode: code.optional(),
      pickMethod: z.enum(PICK_METHODS).optional(), orderNumbers: z.array(code).optional(), ownerCode: code.optional(), customerCode: code.optional(),
      carrierCode: code.optional(), maxOrders: z.number().int().min(1).max(5000).optional(), maxPriority: z.number().int().min(1).max(99).optional(),
      cutoffTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    }),
    async scope(i, ctx) {
      if (i.waveId) {
        const [w] = await ctx.tx<{ warehouse_id: string }[]>`SELECT warehouse_id FROM wms.wave WHERE id = ${i.waveId} AND org_id = ${ctx.orgId}`;
        if (!w) throw missing(t('No encontré la ola.'));
        return { warehouseId: w.warehouse_id };
      }
      if (!i.warehouseCode) throw invalid(t('Indica la ola o el almacén.'));
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      // Todo lo que se hace aquí se deshace al final con el savepoint.
      await ctx.tx`SAVEPOINT wave_preview`;
      try {
        let waveId = i.waveId;
        if (!waveId) {
          const { waveId: _skip, ...planInput } = i;
          waveId = (await ctx.call<{ waveId: string }>('wave.plan', planInput)).waveId;
        }
        const [wave] = await ctx.tx<{ status: string; wave_number: string; pick_method: string }[]>`SELECT status, wave_number, pick_method FROM wms.wave WHERE id = ${waveId}`;
        if (wave?.status !== 'planned') throw conflict(t('La ola está {status}: la vista previa es para olas planeadas.', { status: wave?.status }));
        const orders = await ctx.tx<{ order_number: string; priority: number }[]>`
          SELECT order_number, priority FROM wms.outbound_order WHERE wave_id = ${waveId} AND status <> 'cancelled' ORDER BY priority, order_number`;
        const rel = await ctx.call<{ tasks: number }>('wave.release', { waveId, ignoreReplenishment: true });
        const summary = await waveSummary(ctx.tx, waveId);
        const [ppl] = await ctx.tx<{ n: number }[]>`SELECT count(DISTINCT payload->>'cart')::int AS n FROM wms.task WHERE group_id = ${waveId} AND payload ? 'cart'`;
        return {
          preview: true, existingWave: !!i.waveId, pickMethod: wave.pick_method, orders: orders.length, orderNumbers: orders.map((o) => o.order_number),
          tasks: rel.tasks, carts: ppl?.n ?? 0, ...summary,
        };
      } finally {
        await ctx.tx`ROLLBACK TO SAVEPOINT wave_preview`;
      }
    },
  });

  r.command({
    name: 'wave.cancel',
    description: m('Cancela o desarma una ola: libera reservas, cancela sus tareas pendientes, regresa lo ya surtido con tareas de reacomodo y deja los pedidos libres para otra ola.'),
    input: z.object({ waveId: z.string().uuid(), reason }),
    async scope(i, ctx) {
      const [w] = await ctx.tx<{ warehouse_id: string }[]>`SELECT warehouse_id FROM wms.wave WHERE id = ${i.waveId} AND org_id = ${ctx.orgId}`;
      if (!w) throw missing(t('No encontré la ola.'));
      return { warehouseId: w.warehouse_id };
    },
    async handler(ctx, i) {
      const [wave] = await ctx.tx<{ id: string; status: string; wave_number: string }[]>`SELECT id, status, wave_number FROM wms.wave WHERE id = ${i.waveId} FOR UPDATE`;
      if (wave!.status === 'cancelled') throw conflict(t('La ola ya está cancelada.'));
      const orders = await ctx.tx<{ id: string }[]>`
        SELECT id FROM wms.outbound_order WHERE wave_id = ${wave!.id} AND status NOT IN ('shipped','cancelled') FOR UPDATE`;
      let released = 0;
      const returnTasks: string[] = [];
      for (const o of orders) {
        // Una ola solo planeada no reservó nada: basta con soltar los pedidos.
        if (wave!.status !== 'planned') {
          const out = await unwindOrder(ctx, o.id, t('Ola {wave_number} cancelada: {reason}', { wave_number: wave!.wave_number, reason: i.reason }));
          released += out.releasedAllocations;
          returnTasks.push(...out.returnTasks);
        }
        await ctx.tx`UPDATE wms.outbound_order SET wave_id = NULL WHERE id = ${o.id}`;
        await refreshOrderStatus(ctx, o.id);
      }
      const cancelled = await ctx.tx`
        UPDATE wms.task SET status = 'cancelled', finished_at = now(), payload = payload || ${ctx.tx.json({ cancelReason: i.reason })}
        WHERE group_id = ${wave!.id} AND kind IN ('pick','replenish') AND status IN ('open','assigned','in_progress') AND done_qty = 0 RETURNING id`;
      await ctx.tx`UPDATE wms.wave SET status = 'cancelled', cancel_reason = ${i.reason} WHERE id = ${wave!.id}`;
      await ctx.audit('wave.cancel', 'wave', wave!.id, null, { ...i, orders: orders.length, released, returnTasks: returnTasks.length });
      await ctx.emit('wave.cancelled', { waveId: wave!.id, waveNumber: wave!.wave_number });
      return { orders: orders.length, releasedAllocations: released, returnTasks, cancelledTasks: cancelled.length };
    },
  });

  // ---------------- Consultas ----------------

  r.query({
    name: 'view.wave_templates',
    description: m('Plantillas de ola de un almacén.'),
    input: z.object({ warehouseCode: code }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT t.code, t.name, t.pick_method, l.code AS staging, ow.code AS owner_code, cu.code AS customer_code, ca.code AS carrier_code,
               t.max_orders, t.max_priority, t.ship_within_days, to_char(t.cutoff_time, 'HH24:MI') AS cutoff, t.cluster_size, t.replenish_first, t.archived_at
        FROM wms.wave_template t JOIN wms.warehouse w ON w.id = t.warehouse_id JOIN wms.location l ON l.id = t.staging_location_id
        LEFT JOIN wms.owner ow ON ow.id = t.owner_id LEFT JOIN wms.partner cu ON cu.id = t.customer_id LEFT JOIN wms.partner ca ON ca.id = t.carrier_id
        WHERE t.org_id = ${ctx.orgId} AND w.code = ${i.warehouseCode} ORDER BY t.archived_at NULLS FIRST, t.code`;
    },
  });

  r.query({
    name: 'view.wave_detail',
    description: m('Detalle de una ola: pedidos, faltantes, tareas por zona y excepciones de surtido.'),
    input: z.object({ waveId: z.string().uuid() }),
    async handler(ctx, i) {
      const [wave] = await ctx.db`SELECT wv.*, l.code AS staging FROM wms.wave wv JOIN wms.location l ON l.id = wv.staging_location_id
                                  WHERE wv.id = ${i.waveId} AND wv.org_id = ${ctx.orgId}`;
      if (!wave) throw missing(t('No encontré la ola.'));
      const orders = await ctx.db`SELECT o.id, o.order_number, o.status, o.priority FROM wms.outbound_order o WHERE o.wave_id = ${i.waveId} ORDER BY o.priority, o.order_number`;
      const exceptions = await ctx.db`
        SELECT t.id, it.sku, fl.code AS location, t.payload->>'shortReason' AS short_reason, (t.payload->>'short')::float AS short,
               t.payload->'overPick' AS over_pick, t.payload->>'splitReason' AS split_reason, t.payload->>'substituteReason' AS substitute_reason
        FROM wms.task t LEFT JOIN wms.item it ON it.id = t.item_id LEFT JOIN wms.location fl ON fl.id = t.from_location_id
        WHERE t.group_id = ${i.waveId} AND (t.payload ? 'short' OR t.payload ? 'overPick' OR t.payload ? 'splitReason' OR t.payload ? 'substituteReason')
        ORDER BY t.created_at`;
      return { wave, orders, exceptions, ...(await waveSummary(ctx.db, i.waveId)) };
    },
  });

  r.query({
    name: 'view.substitutes',
    description: m('Sustitutos permitidos por artículo (y cliente).'),
    input: z.object({ sku: code.optional() }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT it.sku, sb.sku AS substitute_sku, cu.code AS customer_code, s.ratio::float, s.priority, s.archived_at
        FROM wms.item_substitute s JOIN wms.item it ON it.id = s.item_id JOIN wms.item sb ON sb.id = s.substitute_item_id
        LEFT JOIN wms.partner cu ON cu.id = s.customer_id
        WHERE s.org_id = ${ctx.orgId} AND (${i.sku ?? null}::text IS NULL OR it.sku = ${i.sku ?? null}) ORDER BY it.sku, s.priority`;
    },
  });
}
