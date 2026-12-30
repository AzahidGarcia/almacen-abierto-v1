// Reabasto de ubicaciones de surtido.
//
//   * min/max: cuando el saldo baja del mínimo se llena hasta el máximo.
//   * urgente: la ubicación quedó vacía (o se pide desde surtido) y la tarea
//     sale con la prioridad más alta.
//   * caja completa: la cantidad se redondea a cajas completas (case_qty).
//   * sin origen: si no hay de dónde reabastecer se avisa (evento) en vez de
//     quedarse callado; si al confirmar el origen no tiene lo esperado, se
//     reporta faltante, se pide conteo del origen y se busca otro origen.
// Lo retenido, lo congelado por inventario físico y lo que está en conteo
// nunca se usa como origen.
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { ALLOCATION_STRATEGY, resolveSetting } from '../core/config.js';
import { conflict, invalid } from '../core/errors.js';
import { applyMovement } from '../core/inventory.js';
import type { CommandContext } from '../core/types.js';
import { itemByCode, locationByCode, warehouseByCode } from './lookup.js';
import { assertCanWork, loadTask } from './tasks.js';
import { triggerCount } from './counts.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);

/** Prioridades de tarea (menor = antes). */
const PRIORITY_URGENT = 5;
const PRIORITY_NORMAL = 30;

interface RuleNeed {
  rule_id: string;
  location_id: string;
  location_code: string;
  item_id: string;
  sku: string;
  owner_id: string;
  current: number;
  min_qty: number;
  max_qty: number;
  case_qty: number | null;
  pending: number;
}

/** Reglas de reabasto con su saldo actual y lo que ya está en camino. */
async function ruleNeeds(ctx: CommandContext, warehouseId: string, onlyLocationId: string | null) {
  return ctx.tx<RuleNeed[]>`
    SELECT r.id AS rule_id, r.location_id, l.code AS location_code, r.item_id, it.sku, it.owner_id,
           coalesce((SELECT sum(qty) FROM wms.inventory_balance b WHERE b.location_id = r.location_id AND b.item_id = r.item_id AND b.status = 'available'),0)::float AS current,
           r.min_qty::float, r.max_qty::float, r.case_qty::float,
           coalesce((SELECT sum(qty - done_qty) FROM wms.task t WHERE t.kind = 'replenish' AND t.to_location_id = r.location_id AND t.item_id = r.item_id
                     AND t.status IN ('open','assigned','in_progress')),0)::float AS pending
    FROM wms.replenish_rule r JOIN wms.item it ON it.id = r.item_id JOIN wms.location l ON l.id = r.location_id
    WHERE r.warehouse_id = ${warehouseId} AND r.archived_at IS NULL
      AND (${onlyLocationId}::uuid IS NULL OR r.location_id = ${onlyLocationId})
      AND (${ctx.actor.scope.allOwners} OR it.owner_id = ANY(${ctx.actor.scope.ownerIds})) -- solo artículos de sus dueños`;
}

/** Orígenes posibles para reabastecer (almacenaje, libre, sin retener, sin congelar, sin conteo pendiente). */
async function sources(ctx: CommandContext, warehouseId: string, itemId: string, targetLocationId: string, excludeLocationId: string | null) {
  const strategy = (await resolveSetting<string>(ctx.tx, ctx.orgId, ALLOCATION_STRATEGY.key, { warehouseId, itemId })).value;
  return ctx.tx<{ location_id: string; lot_id: string | null; free: number }[]>`
    SELECT b.location_id, b.lot_id, (b.qty - b.allocated_qty)::float AS free
    FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id LEFT JOIN wms.lot lot ON lot.id = b.lot_id
    WHERE b.item_id = ${itemId} AND b.warehouse_id = ${warehouseId} AND b.status = 'available' AND l.role = 'storage'
      AND b.location_id <> ${targetLocationId} AND b.location_id IS DISTINCT FROM ${excludeLocationId}::uuid
      AND b.lpn_id IS NULL AND b.qty - b.allocated_qty > 0 AND coalesce(lot.on_hold, false) = false
      AND NOT wms.stock_on_hold(b.item_id, b.owner_id, b.lot_id, b.location_id)
      AND NOT EXISTS (SELECT 1 FROM wms.task ct WHERE ct.kind = 'count' AND ct.from_location_id = b.location_id
                      AND ct.status IN ('open','assigned','in_progress'))
    ORDER BY CASE WHEN ${strategy} = 'FEFO' THEN lot.expiry_date END NULLS LAST, b.updated_at, l.pick_sequence`;
}

/** Cantidad a reabastecer: llenar al máximo, redondeando a cajas completas si la regla lo pide. */
function quantityFor(rule: RuleNeed): number {
  const need = rule.max_qty - rule.current - rule.pending;
  if (need <= 0) return 0;
  if (!rule.case_qty) return need;
  // Cajas completas: se redondea hacia arriba (lo normal es no abrir cajas en almacenaje).
  return Math.ceil(need / rule.case_qty) * rule.case_qty;
}

/** Crea tareas para una regla; devuelve cuántas creó y lo que no se pudo cubrir. */
async function replenishRule(ctx: CommandContext, warehouseId: string, rule: RuleNeed, urgent: boolean, excludeLocationId: string | null = null) {
  let need = quantityFor(rule);
  if (need <= 0) return { created: 0, missing: 0 };
  let created = 0;
  for (const s of await sources(ctx, warehouseId, rule.item_id, rule.location_id, excludeLocationId)) {
    if (need <= 0) break;
    let qty = Math.min(need, s.free);
    // Con caja completa, del origen se toman cajas completas mientras se pueda.
    if (rule.case_qty && qty >= rule.case_qty) qty = Math.floor(qty / rule.case_qty) * rule.case_qty;
    await ctx.tx`INSERT INTO wms.task (org_id, warehouse_id, kind, priority, item_id, owner_id, lot_id, from_location_id, to_location_id, qty, reference_kind, reference_id, payload, created_by)
                 VALUES (${ctx.orgId}, ${warehouseId}, 'replenish', ${urgent ? PRIORITY_URGENT : PRIORITY_NORMAL}, ${rule.item_id}, ${rule.owner_id}, ${s.lot_id},
                         ${s.location_id}, ${rule.location_id}, ${qty}, 'replenish_rule', ${rule.rule_id},
                         ${ctx.tx.json({ urgent, caseQty: rule.case_qty })}, ${ctx.actor.id})`;
    need -= qty;
    created += 1;
  }
  return { created, missing: Math.max(0, need) };
}

export function registerReplenish(r: Registry) {
  r.command({
    name: 'replenish.rule_set',
    description: m('Define mínimo, máximo y (opcional) cantidad por caja de un artículo en una ubicación de surtido.'),
    input: z.object({
      warehouseCode: code, locationCode: code, sku: code, minQty: z.coerce.number().min(0), maxQty: z.coerce.number().positive(),
      caseQty: z.coerce.number().positive().optional(),
    }),
    importable: { entity: 'replenish_rule', order: 45, label: m('Reglas de reabasto') },
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      if (i.maxQty <= i.minQty) throw invalid(t('El máximo debe ser mayor que el mínimo.'));
      if (i.caseQty && i.caseQty > i.maxQty) throw invalid(t('La caja no cabe: la cantidad por caja es mayor al máximo de la ubicación.'));
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const loc = await locationByCode(ctx.tx, w.id, i.locationCode);
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku);
      await ctx.tx`INSERT INTO wms.replenish_rule (org_id, warehouse_id, location_id, item_id, min_qty, max_qty, case_qty)
                   VALUES (${ctx.orgId}, ${w.id}, ${loc.id}, ${item.id}, ${i.minQty}, ${i.maxQty}, ${i.caseQty ?? null})
                   ON CONFLICT (location_id, item_id) DO UPDATE SET min_qty = EXCLUDED.min_qty, max_qty = EXCLUDED.max_qty,
                     case_qty = EXCLUDED.case_qty, archived_at = NULL`;
      await ctx.audit('replenish.rule_set', 'replenish_rule', null, null, i);
      return { ok: true };
    },
  });

  r.command({
    name: 'replenish.generate',
    description:
      m('Revisa las ubicaciones de surtido bajo su mínimo y crea tareas de reabasto desde almacenaje. Las que están vacías salen como urgentes. Avisa las que no tienen de dónde reabastecer.'),
    input: z.object({ warehouseCode: code }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const low = (await ruleNeeds(ctx, w.id, null)).filter((x) => x.current < x.min_qty);
      let created = 0;
      const noSource: { location: string; sku: string; missing: number }[] = [];
      for (const rule of low) {
        const res = await replenishRule(ctx, w.id, rule, rule.current === 0);
        created += res.created;
        if (res.missing > 0) noSource.push({ location: rule.location_code, sku: rule.sku, missing: res.missing });
      }
      if (noSource.length) await ctx.emit('replenish.no_source', { warehouseId: w.id, items: noSource });
      return { tasksCreated: created, locationsBelowMin: low.length, noSource };
    },
  });

  r.command({
    name: 'replenish.urgent',
    description:
      m('Reabasto urgente de una ubicación de surtido (por ejemplo quedó vacía al surtir): llena al máximo aunque no haya bajado del mínimo y la tarea sale con prioridad alta.'),
    input: z.object({ warehouseCode: code, locationCode: code, sku: code.optional() }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const loc = await locationByCode(ctx.tx, w.id, i.locationCode);
      const rules = (await ruleNeeds(ctx, w.id, loc.id)).filter((x) => !i.sku || x.sku === i.sku);
      if (!rules.length) throw invalid(i.sku ? t('La ubicación {code} no tiene regla de reabasto para {sku}.', { code: i.locationCode, sku: i.sku }) : t('La ubicación {code} no tiene regla de reabasto.', { code: i.locationCode }));
      let created = 0;
      const noSource: { location: string; sku: string; missing: number }[] = [];
      for (const rule of rules) {
        // Lo que ya está en camino se sube de prioridad en vez de duplicarse.
        await ctx.tx`UPDATE wms.task SET priority = ${PRIORITY_URGENT} WHERE kind = 'replenish' AND to_location_id = ${rule.location_id}
                     AND item_id = ${rule.item_id} AND status IN ('open','assigned','in_progress') AND priority > ${PRIORITY_URGENT}`;
        const res = await replenishRule(ctx, w.id, rule, true);
        created += res.created;
        if (res.missing > 0) noSource.push({ location: rule.location_code, sku: rule.sku, missing: res.missing });
      }
      if (noSource.length) await ctx.emit('replenish.no_source', { warehouseId: w.id, items: noSource, urgent: true });
      return { tasksCreated: created, noSource };
    },
  });

  r.command({
    name: 'replenish.confirm',
    description: m('Confirma una tarea de reabasto (o de movimiento) escaneando el destino.'),
    input: z.object({ taskId: z.string().uuid(), toLocationCode: code, qty: z.coerce.number().positive().optional() }),
    async scope(i, ctx) {
      return { warehouseId: (await loadTask(ctx, i.taskId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const taskRow = await loadTask(ctx, i.taskId);
      if (taskRow.kind !== 'replenish' && taskRow.kind !== 'move') throw invalid(t('Esa tarea no es de reabasto.'));
      assertCanWork(ctx, taskRow);
      const to = await locationByCode(ctx.tx, taskRow.warehouse_id, i.toLocationCode);
      if (to.id !== taskRow.to_location_id) throw invalid(t('Esa no es la ubicación de destino de la tarea.'));
      const pending = (taskRow.qty ?? 0) - taskRow.done_qty;
      const qty = Math.min(i.qty ?? pending, pending);
      if (qty <= 0) throw conflict(t('La tarea ya no tiene cantidad pendiente.'));
      const movementId = await applyMovement(ctx, {
        type: taskRow.kind === 'move' ? 'move' : 'replenish', itemId: taskRow.item_id!, ownerId: taskRow.owner_id!, lotId: taskRow.lot_id,
        from: { locationId: taskRow.from_location_id! }, to: { locationId: to.id }, qty, reference: { kind: 'task', id: taskRow.id },
      });
      const done = taskRow.done_qty + qty >= (taskRow.qty ?? 0);
      await ctx.tx`UPDATE wms.task SET done_qty = done_qty + ${qty}, status = ${done ? 'done' : 'in_progress'}, finished_at = ${done ? ctx.tx`now()` : null},
                   assigned_to = coalesce(assigned_to, ${ctx.actor.id}) WHERE id = ${taskRow.id}`;
      return { movementId, done };
    },
  });

  r.command({
    name: 'replenish.short',
    description:
      m('Reporta que el origen del reabasto no tiene lo esperado: mueve lo que sí hay, cierra la tarea, pide conteo del origen y busca otro origen para lo que falta.'),
    input: z.object({ taskId: z.string().uuid(), foundQty: z.coerce.number().min(0), reason: z.string().trim().min(3).max(500) }),
    async scope(i, ctx) {
      return { warehouseId: (await loadTask(ctx, i.taskId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const taskRow = await loadTask(ctx, i.taskId);
      if (taskRow.kind !== 'replenish') throw invalid(t('Esa tarea no es de reabasto.'));
      assertCanWork(ctx, taskRow);
      const pending = (taskRow.qty ?? 0) - taskRow.done_qty;
      if (i.foundQty > pending) throw invalid(t('La tarea solo pide {pending}: si hay más, confirma normal.', { pending }));
      let movementId: number | null = null;
      if (i.foundQty > 0) {
        movementId = await applyMovement(ctx, {
          type: 'replenish', itemId: taskRow.item_id!, ownerId: taskRow.owner_id!, lotId: taskRow.lot_id,
          from: { locationId: taskRow.from_location_id! }, to: { locationId: taskRow.to_location_id! }, qty: i.foundQty, reference: { kind: 'task', id: taskRow.id },
        });
      }
      const missing = pending - i.foundQty;
      await ctx.tx`UPDATE wms.task SET done_qty = done_qty + ${i.foundQty}, status = 'done', finished_at = now(),
                   assigned_to = coalesce(assigned_to, ${ctx.actor.id}), payload = payload || ${ctx.tx.json({ short: missing, shortReason: i.reason })}
                   WHERE id = ${taskRow.id}`;
      // El origen dijo tener algo que no estaba: se cuenta.
      const count = await triggerCount(ctx, { warehouseId: taskRow.warehouse_id, locationId: taskRow.from_location_id!, event: 'pick_variance', note: t('Faltante en reabasto: {reason}', { reason: i.reason }) });
      // Lo que faltó se intenta cubrir desde otro origen (sin el que falló).
      let tasksCreated = 0, stillMissing = 0;
      if (missing > 0 && taskRow.reference_kind === 'replenish_rule') {
        const [rule] = (await ruleNeeds(ctx, taskRow.warehouse_id, taskRow.to_location_id)).filter((x) => x.item_id === taskRow.item_id);
        if (rule) {
          const res = await replenishRule(ctx, taskRow.warehouse_id, rule, true, taskRow.from_location_id);
          tasksCreated = res.created;
          stillMissing = res.missing;
          if (res.missing > 0) await ctx.emit('replenish.no_source', { warehouseId: taskRow.warehouse_id, items: [{ location: rule.location_code, sku: rule.sku, missing: res.missing }] });
        }
      }
      await ctx.audit('replenish.short', 'task', taskRow.id, null, { ...i, missing });
      return { movementId, missing, countTaskId: count.taskId, tasksCreated, stillMissing };
    },
  });

  r.query({
    name: 'view.replenish_rules',
    description: m('Reglas de reabasto con saldo actual, lo pendiente en tareas y si está bajo el mínimo.'),
    input: z.object({ warehouseCode: code }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return ctx.db`
        SELECT l.code AS location_code, it.sku, r.min_qty::float, r.max_qty::float, r.case_qty::float,
               coalesce((SELECT sum(qty) FROM wms.inventory_balance b WHERE b.location_id = r.location_id AND b.item_id = r.item_id AND b.status = 'available'),0)::float AS current,
               coalesce((SELECT sum(qty - done_qty) FROM wms.task t WHERE t.kind = 'replenish' AND t.to_location_id = r.location_id AND t.item_id = r.item_id
                         AND t.status IN ('open','assigned','in_progress')),0)::float AS pending
        FROM wms.replenish_rule r JOIN wms.location l ON l.id = r.location_id JOIN wms.item it ON it.id = r.item_id
        WHERE r.warehouse_id = ${w.id} AND r.archived_at IS NULL ORDER BY l.pick_sequence, l.code`;
    },
  });
}
