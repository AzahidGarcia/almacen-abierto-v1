// Tareas de piso: una sola cola para acomodo, surtido, conteo y reabasto.
//
// Registra task.claim, task.release, task.next, task.assign y task.cancel con registerTasks,
// que llama modules/index.ts. Los procesos que crean tareas (acomodo, surtido,
// reabasto, patio, equipos) usan loadTask, taskScope y assertCanWork.
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { conflict, forbidden, missing } from '../core/errors.js';
import type { CommandContext } from '../core/types.js';
import { warehouseForCommand } from './lookup.js';
import { m, t } from '../idiomas/index.js';

export interface TaskRow {
  id: string;
  warehouse_id: string;
  kind: string;
  status: string;
  assigned_to: string | null;
  group_id: string | null;
  reference_kind: string | null;
  reference_id: string | null;
  item_id: string | null;
  owner_id: string | null;
  lot_id: string | null;
  from_location_id: string | null;
  to_location_id: string | null;
  qty: number | null;
  done_qty: number;
  payload: Record<string, unknown>;
}

export async function loadTask(ctx: CommandContext, id: string, lock = true): Promise<TaskRow> {
  const rows = lock
    ? await ctx.tx<TaskRow[]>`SELECT * FROM wms.task WHERE id = ${id} AND org_id = ${ctx.orgId} FOR UPDATE`
    : await ctx.tx<TaskRow[]>`SELECT * FROM wms.task WHERE id = ${id} AND org_id = ${ctx.orgId}`;
  if (!rows[0]) throw missing(t('No encontré la tarea.'));
  return rows[0];
}

/** Alcance de una tarea: su almacén y, si tiene, el dueño de lo que mueve. */
export function taskScope(t: TaskRow) {
  return { warehouseId: t.warehouse_id, ownerId: t.owner_id };
}

/** Una tarea abierta solo la trabaja quien la tomó (o cualquiera si nadie la tomó). */
// El detalle `reason` (task_closed / task_taken) lo usa la terminal para
// mostrar claro un conflicto al sincronizar lo que se surtió sin red.
export function assertCanWork(ctx: CommandContext, taskRow: TaskRow) {
  if (taskRow.status === 'done' || taskRow.status === 'cancelled') throw conflict(t('La tarea ya está cerrada.'), { reason: 'task_closed', taskId: taskRow.id, status: taskRow.status });
  if (taskRow.assigned_to && taskRow.assigned_to !== ctx.actor.id && !ctx.actor.permissions.includes('*') && !ctx.actor.permissions.includes('task.*')) {
    throw forbidden(t('Esa tarea la tiene asignada otra persona.'), { reason: 'task_taken', taskId: taskRow.id });
  }
}

export function registerTasks(r: Registry) {
  r.command({
    name: 'task.claim',
    description: m('Tomas una tarea: queda asignada a ti.'),
    input: z.object({ taskId: z.string().uuid() }),
    async scope(i, ctx) {
      return taskScope(await loadTask(ctx, i.taskId, false));
    },
    async handler(ctx, i) {
      const t = await loadTask(ctx, i.taskId);
      assertCanWork(ctx, t);
      // Al tomarla empieza a contar su tiempo (lo usa el cálculo de labor).
      await ctx.tx`UPDATE wms.task SET assigned_to = ${ctx.actor.id}, status = 'assigned', updated_by = ${ctx.actor.id},
                   started_at = coalesce(started_at, now()) WHERE id = ${t.id}`;
      return { taskId: t.id };
    },
  });

  r.command({
    name: 'task.release',
    description: m('Sueltas una tarea para que la tome alguien más.'),
    input: z.object({ taskId: z.string().uuid() }),
    async scope(i, ctx) {
      return taskScope(await loadTask(ctx, i.taskId, false));
    },
    async handler(ctx, i) {
      const t = await loadTask(ctx, i.taskId);
      assertCanWork(ctx, t);
      // Si no avanzó nada, el tiempo vuelve a empezar con quien la tome después.
      await ctx.tx`UPDATE wms.task SET assigned_to = NULL, status = 'open', updated_by = ${ctx.actor.id},
                   started_at = CASE WHEN done_qty = 0 THEN NULL ELSE started_at END WHERE id = ${t.id}`;
      return { taskId: t.id };
    },
  });

  r.command({
    name: 'task.next',
    description:
      m('Te da tu siguiente tarea: la que ya tienes o la siguiente libre en orden de prioridad y recorrido, ya asignada a ti. Dos personas nunca reciben la misma (para muchos operadores a la vez).'),
    permission: 'task.claim', // quien puede tomar tareas puede pedir la siguiente
    input: z.object({
      warehouseCode: z.string(), kind: z.enum(['putaway', 'pick', 'count', 'replenish', 'move']).optional(),
      // Zona de trabajo de quien pide (las reglas propias pueden mandar tareas a una zona).
      workZone: z.string().trim().max(64).optional(),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseForCommand(ctx, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseForCommand(ctx, i.warehouseCode);
      const s = ctx.actor.scope;
      // Reglas propias (task.assign): una tarea reservada a un rol solo la toma alguien con ese rol,
      // y una mandada a una zona de trabajo, quien trabaja esa zona (o quien no indica zona).
      const myRoles = (await ctx.tx<{ code: string }[]>`
        SELECT r.code FROM wms.user_role ur JOIN wms.role r ON r.id = ur.role_id WHERE ur.user_id = ${ctx.actor.id} AND ur.revoked_at IS NULL`).map((r) => r.code);
      // 1) Si ya tiene una tarea abierta, sigue con esa.
      let [id] = await ctx.tx<{ id: string }[]>`
        SELECT id FROM wms.task WHERE warehouse_id = ${w.id} AND assigned_to = ${ctx.actor.id} AND status IN ('assigned','in_progress')
          AND (${i.kind ?? null}::text IS NULL OR kind = ${i.kind ?? null})
        ORDER BY priority, group_id NULLS LAST, sequence, created_at LIMIT 1`;
      // 2) Si no, toma la siguiente libre. SKIP LOCKED: si otra persona la está
      //    tomando en este momento, se salta a la que sigue en vez de esperar.
      if (!id) {
        [id] = await ctx.tx<{ id: string }[]>`
          UPDATE wms.task SET assigned_to = ${ctx.actor.id}, status = 'assigned', updated_by = ${ctx.actor.id}
          WHERE id = (
            SELECT id FROM wms.task
            WHERE warehouse_id = ${w.id} AND status = 'open' AND assigned_to IS NULL
              AND (${i.kind ?? null}::text IS NULL OR kind = ${i.kind ?? null})
              AND (${s.allOwners} OR owner_id IS NULL OR owner_id = ANY(${s.ownerIds}))
              AND (payload->>'requiredRole' IS NULL OR payload->>'requiredRole' = ANY(${myRoles}::text[]))
              AND (${i.workZone ?? null}::text IS NULL OR payload->>'workZone' IS NULL OR payload->>'workZone' = ${i.workZone ?? null})
            ORDER BY priority, group_id NULLS LAST, sequence, created_at
            LIMIT 1 FOR UPDATE SKIP LOCKED)
          RETURNING id`;
      }
      if (!id) return { task: null };
      const [task] = await ctx.tx`
        SELECT t.id, t.kind, t.status, t.qty::float, t.done_qty::float, t.sequence, t.group_id, it.sku, it.description,
               lot.lot_code, fl.code AS from_location, tl.code AS to_location
        FROM wms.task t LEFT JOIN wms.item it ON it.id = t.item_id LEFT JOIN wms.lot lot ON lot.id = t.lot_id
        LEFT JOIN wms.location fl ON fl.id = t.from_location_id LEFT JOIN wms.location tl ON tl.id = t.to_location_id
        WHERE t.id = ${id.id}`;
      return { task };
    },
  });

  r.command({
    name: 'task.assign',
    description: m('Asigna una tarea a una persona.'),
    input: z.object({ taskId: z.string().uuid(), username: z.string() }),
    async scope(i, ctx) {
      return taskScope(await loadTask(ctx, i.taskId, false));
    },
    async handler(ctx, i) {
      const taskRow = await loadTask(ctx, i.taskId);
      if (taskRow.status === 'done' || taskRow.status === 'cancelled') throw conflict(t('La tarea ya está cerrada.'));
      const [u] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.app_user WHERE org_id = ${ctx.orgId} AND username = ${i.username.toLowerCase()} AND archived_at IS NULL`;
      if (!u) throw missing(t('No encontré el usuario "{username}".', { username: i.username }));
      await ctx.tx`UPDATE wms.task SET assigned_to = ${u.id}, status = 'assigned', updated_by = ${ctx.actor.id} WHERE id = ${taskRow.id}`;
      await ctx.audit('task.assign', 'task', taskRow.id, null, i);
      return { taskId: taskRow.id };
    },
  });

  r.command({
    name: 'task.cancel',
    description: m('Cancela una tarea abierta (no mueve inventario).'),
    input: z.object({ taskId: z.string().uuid(), reason: z.string().trim().min(3) }),
    async scope(i, ctx) {
      return taskScope(await loadTask(ctx, i.taskId, false));
    },
    async handler(ctx, i) {
      const taskRow = await loadTask(ctx, i.taskId);
      if (taskRow.status === 'done' || taskRow.status === 'cancelled') throw conflict(t('La tarea ya está cerrada.'));
      await ctx.tx`UPDATE wms.task SET status = 'cancelled', finished_at = now(), updated_by = ${ctx.actor.id},
                   payload = payload || ${ctx.tx.json({ cancelReason: i.reason })} WHERE id = ${taskRow.id}`;
      await ctx.audit('task.cancel', 'task', taskRow.id, null, i);
      return { taskId: taskRow.id };
    },
  });

  const taskSelect = (ctx: { db: import('../db/client.js').Tx }) => ctx.db`
    SELECT t.id, t.kind, t.status, t.priority, t.qty::float, t.done_qty::float, t.sequence, t.payload, t.created_at,
           t.group_id, t.reference_kind, t.reference_id, w.code AS warehouse_code,
           it.sku, it.description, lot.lot_code, lot.expiry_date, fl.code AS from_location, tl.code AS to_location,
           it.catch_weight, -- la pistola pide el peso real solo si el artículo es de peso variable
           u.display_name AS assigned_name, t.assigned_to,
           t.payload->>'containerCode' AS container_code -- surtido a carrito o relevo: contenedor del pedido
    FROM wms.task t JOIN wms.warehouse w ON w.id = t.warehouse_id
    LEFT JOIN wms.item it ON it.id = t.item_id LEFT JOIN wms.lot lot ON lot.id = t.lot_id
    LEFT JOIN wms.location fl ON fl.id = t.from_location_id LEFT JOIN wms.location tl ON tl.id = t.to_location_id
    LEFT JOIN wms.app_user u ON u.id = t.assigned_to`;

  r.query({
    name: 'view.tasks',
    description: m('Tareas de un almacén.'),
    input: z.object({
      warehouseCode: z.string(), kind: z.enum(['putaway', 'pick', 'count', 'replenish', 'move']).optional(),
      status: z.enum(['open', 'assigned', 'in_progress', 'done', 'cancelled', 'active']).default('active'),
      groupId: z.string().uuid().optional(), limit: z.number().int().max(2000).default(300),
    }),
    async handler(ctx, i) {
      return ctx.db`${taskSelect(ctx)}
        WHERE w.org_id = ${ctx.orgId} AND w.code = ${i.warehouseCode}
          AND (${i.kind ?? null}::text IS NULL OR t.kind = ${i.kind ?? null})
          AND (CASE WHEN ${i.status} = 'active' THEN t.status IN ('open','assigned','in_progress') ELSE t.status = ${i.status} END)
          AND (${i.groupId ?? null}::uuid IS NULL OR t.group_id = ${i.groupId ?? null})
        ORDER BY t.priority, t.group_id NULLS LAST, t.sequence, t.created_at LIMIT ${i.limit}`;
    },
  });

  r.query({
    name: 'view.my_tasks',
    description: m('Tareas que tienes asignadas o que puedes tomar, en orden de recorrido.'),
    input: z.object({ warehouseCode: z.string(), kind: z.enum(['putaway', 'pick', 'count', 'replenish', 'move']).optional() }),
    async handler(ctx, i) {
      return ctx.db`${taskSelect(ctx)}
        WHERE w.org_id = ${ctx.orgId} AND w.code = ${i.warehouseCode}
          AND t.status IN ('open','assigned','in_progress')
          AND (t.assigned_to IS NULL OR t.assigned_to = ${ctx.actor.id})
          AND coalesce((t.payload->>'held')::boolean, false) = false -- acomodo que espera liberación del supervisor
          AND (${i.kind ?? null}::text IS NULL OR t.kind = ${i.kind ?? null})
        ORDER BY (t.assigned_to = ${ctx.actor.id}) DESC NULLS LAST, t.priority, t.group_id NULLS LAST, t.sequence, fl.code
        LIMIT 200`;
    },
  });
}
