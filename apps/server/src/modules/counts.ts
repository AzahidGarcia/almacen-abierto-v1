// Conteos de inventario:
//   * cíclicos por ubicación, zona, artículo o clase ABC (count.plan_create)
//   * programa ABC con calendario que genera los conteos del día
//   * inventario físico total o por zona con las ubicaciones congeladas
//   * conteos disparados por evento (ubicación vacía al surtir, saldo en cero,
//     bajo mínimo, faltante en surtido)
//   * ciego o con cantidad a la vista, reconteo por otra persona, aprobación
//     de diferencias por cantidad y valor en dos niveles, y exactitud (IRA).
// El reabasto vive en replenish.ts y se registra desde aquí.
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { COUNT_RECOUNT_TOLERANCE, defineSetting, resolveSetting } from '../core/config.js';
import { conflict, forbidden, invalid, missing } from '../core/errors.js';
import { applyMovement } from '../core/inventory.js';
import type { CommandContext } from '../core/types.js';
import type { Db } from '../db/client.js';
import { itemByCode, locationByCode, warehouseByCode, zoneByCode } from './lookup.js';
import { assertCanWork, loadTask } from './tasks.js';
import { approvalFor, assertApproverLevel, unitCost } from './inventory-rules.js';
import { registerReplenish } from './replenish.js';
import { assertOwnerInScope } from '../core/owner-scope.js';
import { triggerOn } from './process-gates.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

// ---------------------------------------------------------------------
// Ajustes multinivel del conteo
// ---------------------------------------------------------------------
export const RECOUNT_BY_OTHER = defineSetting({
  key: 'count.recount_by_other_person',
  label: m('Reconteo por otra persona'),
  description: m('Si está activo, el reconteo de una diferencia lo hace una persona distinta a quien contó primero.'),
  default: true,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'zone'],
});

export const RECOUNT_VALUE = defineSetting({
  key: 'count.recount_tolerance_value',
  label: m('Diferencia en valor que pide reconteo'),
  description: m('Si la diferencia vale más que este monto, se pide reconteo aunque esté dentro de la tolerancia en unidades (0 = no se usa).'),
  default: 0,
  schema: z.number().min(0),
  scopes: ['org', 'warehouse', 'item_class', 'item'],
});

export const EVENT_TRIGGERS = defineSetting({
  key: 'count.event_triggers',
  label: m('Eventos que disparan conteo'),
  description: m('Qué eventos crean un conteo de la ubicación: vacía al surtir, saldo en cero, bajo mínimo o diferencia en surtido.'),
  default: ['empty_on_pick', 'zero_balance', 'pick_variance', 'below_min'] as string[],
  schema: z.array(z.enum(['empty_on_pick', 'zero_balance', 'pick_variance', 'below_min', 'manual'])),
  scopes: ['org', 'warehouse', 'zone'],
});

export const ACCURACY_TOLERANCE_PCT = defineSetting({
  key: 'count.accuracy_tolerance_pct',
  label: m('Tolerancia para exactitud (IRA, %)'),
  description: m('Un renglón contado cuenta como exacto si su diferencia no pasa este porcentaje de lo que decía el sistema.'),
  default: 0,
  schema: z.number().min(0).max(100),
  scopes: ['org', 'warehouse', 'item_class', 'item'],
});

const EVENT_LABEL: Record<string, string> = {
  empty_on_pick: m('Ubicación vacía al surtir'), zero_balance: m('Saldo en cero'), below_min: m('Saldo bajo el mínimo'),
  pick_variance: m('Diferencia en surtido'), manual: m('Pedido de supervisión'),
};

/** Clasificación ABC por unidades surtidas: A = 80% del volumen, B = 15%, C = resto. */
export async function abcClassification(db: Db, warehouseId: string, days: number) {
  const rows = await db<{ item_id: string; sku: string; units: number }[]>`
    SELECT it.id AS item_id, it.sku, coalesce(sum(m.qty),0)::float AS units
    FROM wms.item it
    LEFT JOIN wms.inventory_movement m ON m.item_id = it.id AND m.movement_type = 'pick' AND m.warehouse_id = ${warehouseId}
      AND m.created_at > now() - make_interval(days => ${days})
    WHERE it.archived_at IS NULL
      AND EXISTS (SELECT 1 FROM wms.inventory_balance b WHERE b.item_id = it.id AND b.warehouse_id = ${warehouseId} AND b.qty > 0)
    GROUP BY it.id ORDER BY units DESC, it.sku`;
  const total = rows.reduce((s, r) => s + r.units, 0) || 1;
  let acc = 0;
  return rows.map((r) => {
    acc += r.units;
    const share = acc / total;
    return { ...r, abc: (r.units === 0 ? 'C' : share <= 0.8 ? 'A' : share <= 0.95 ? 'B' : 'C') as 'A' | 'B' | 'C' };
  });
}

interface PlanRow {
  id: string;
  warehouse_id: string;
  name: string;
  kind: string;
  blind: boolean;
  status: 'open' | 'closed' | 'cancelled';
  freeze: boolean;
}

async function loadPlan(ctx: CommandContext, id: string, lock = true): Promise<PlanRow> {
  const rows = lock
    ? await ctx.tx<PlanRow[]>`SELECT id, warehouse_id, name, kind, blind, status, frozen AS freeze FROM wms.count_plan WHERE id = ${id} AND org_id = ${ctx.orgId} FOR UPDATE`
    : await ctx.tx<PlanRow[]>`SELECT id, warehouse_id, name, kind, blind, status, frozen AS freeze FROM wms.count_plan WHERE id = ${id} AND org_id = ${ctx.orgId}`;
  if (!rows[0]) throw missing(t('No encontré el plan de conteo.'));
  return rows[0];
}

/** Crea el plan y una tarea de conteo por ubicación (y registra las ubicaciones del plan). */
async function createPlan(ctx: CommandContext, p: {
  warehouseId: string; name: string; kind: string; blind: boolean; freeze?: boolean; programId?: string | null;
  criteria: unknown; locationIds: string[]; priority?: number; payload?: Record<string, unknown>;
}) {
  const [plan] = await ctx.tx<{ id: string }[]>`
    INSERT INTO wms.count_plan (org_id, warehouse_id, name, kind, blind, frozen, program_id, criteria, created_by)
    VALUES (${ctx.orgId}, ${p.warehouseId}, ${p.name}, ${p.kind}, ${p.blind}, ${p.freeze ?? false}, ${p.programId ?? null},
            ${ctx.tx.json(p.criteria as never)}, ${ctx.actor.id}) RETURNING id`;
  await addCountTasks(ctx, plan!.id, p.warehouseId, p.locationIds, p.blind, p.priority ?? 50, p.payload ?? {});
  return plan!.id;
}

/** Agrega tareas de conteo a un plan; no duplica una ubicación que ya tiene conteo abierto en el plan. */
async function addCountTasks(ctx: CommandContext, planId: string, warehouseId: string, locationIds: string[], blind: boolean,
  priority: number, payload: Record<string, unknown>) {
  let seq = 0;
  const created: string[] = [];
  for (const locationId of locationIds) {
    seq += 1;
    await ctx.tx`INSERT INTO wms.count_plan_location (org_id, plan_id, location_id) VALUES (${ctx.orgId}, ${planId}, ${locationId})
                 ON CONFLICT (plan_id, location_id) DO NOTHING`;
    const [open] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.task WHERE kind = 'count' AND from_location_id = ${locationId}
      AND group_id = ${planId} AND status IN ('open','assigned','in_progress') LIMIT 1`;
    if (open) continue;
    const [t] = await ctx.tx<{ id: string }[]>`
      INSERT INTO wms.task (org_id, warehouse_id, kind, priority, group_id, reference_kind, reference_id, from_location_id, sequence, payload, created_by)
      VALUES (${ctx.orgId}, ${warehouseId}, 'count', ${priority}, ${planId}, 'count_plan', ${planId}, ${locationId}, ${seq},
              ${ctx.tx.json({ attempt: 1, blind, ...payload })}, ${ctx.actor.id}) RETURNING id`;
    created.push(t!.id);
  }
  return created;
}

/** Evento → id del disparador en el proceso Conteo cíclico (modules/process-design.ts). */
const EVENT_TRIGGER_IDS: Record<string, string> = {
  empty_on_pick: 'evento_ubicacion_vacia', zero_balance: 'evento_saldo_cero', pick_variance: 'evento_diferencia_surtido', below_min: 'evento_bajo_minimo',
};

/** Plan del día para conteos disparados por eventos (uno por almacén y día). */
async function eventPlan(ctx: CommandContext, warehouseId: string): Promise<string> {
  const [open] = await ctx.tx<{ id: string }[]>`
    SELECT id FROM wms.count_plan WHERE warehouse_id = ${warehouseId} AND kind = 'event' AND status = 'open'
      AND created_at::date = current_date ORDER BY created_at LIMIT 1`;
  if (open) return open.id;
  return createPlan(ctx, {
    warehouseId, name: t('Conteos por evento {date}', { date: new Date().toISOString().slice(0, 10) }), kind: 'event', blind: true,
    criteria: { kind: 'event' }, locationIds: [],
  });
}

/** Crea (o reusa) el conteo de una ubicación por un evento. */
export async function triggerCount(ctx: CommandContext, p: { warehouseId: string; locationId: string; event: string; note?: string | null }) {
  const [loc] = await ctx.tx<{ zone_id: string }[]>`SELECT zone_id FROM wms.location WHERE id = ${p.locationId}`;
  const enabled = (await resolveSetting<string[]>(ctx.tx, ctx.orgId, EVENT_TRIGGERS.key, { warehouseId: p.warehouseId, zoneId: loc?.zone_id })).value;
  if (p.event !== 'manual' && !enabled.includes(p.event)) return { created: false, reason: 'disabled' as const, taskId: null };
  // Diseñador de procesos: el disparador de este evento apagado en el proceso
  // Conteo cíclico publicado gana sobre el ajuste. Lo pedido a mano siempre pasa.
  const trigger = EVENT_TRIGGER_IDS[p.event];
  if (trigger && !(await triggerOn(ctx, p.warehouseId, 'conteo_ciclico', trigger))) return { created: false, reason: 'disabled' as const, taskId: null };
  // Si ya hay un conteo abierto en la ubicación, no se duplica.
  const [existing] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.task WHERE kind = 'count' AND from_location_id = ${p.locationId}
    AND status IN ('open','assigned','in_progress') LIMIT 1`;
  if (existing) return { created: false, reason: 'already_open' as const, taskId: existing.id };
  const planId = await eventPlan(ctx, p.warehouseId);
  const [taskId] = await addCountTasks(ctx, planId, p.warehouseId, [p.locationId], true, 10,
    { event: p.event, reason: `${t(EVENT_LABEL[p.event] ?? p.event)}${p.note ? `: ${p.note}` : ''}` });
  await ctx.emit('count.triggered', { taskId, event: p.event, locationId: p.locationId });
  return { created: true, reason: null, taskId: taskId ?? null };
}

/** Unidades, valor y nivel de aprobación de un conjunto de diferencias. */
async function varianceCheck(ctx: CommandContext, warehouseId: string, rows: { item_id: string; variance: number; unit_cost: number }[]) {
  const units = rows.reduce((s, r) => s + Math.abs(r.variance), 0);
  const value = rows.reduce((s, r) => s + Math.abs(r.variance) * r.unit_cost, 0);
  // Con un solo artículo se usan sus umbrales propios; con varios, los del almacén.
  const items = new Set(rows.map((r) => r.item_id));
  return approvalFor(ctx.tx, ctx.orgId, { warehouseId, itemId: items.size === 1 ? [...items][0] : null, units, value });
}

async function pendingResults(ctx: CommandContext, planId: string, resultIds?: string[]) {
  return ctx.tx<{ id: string; location_id: string; item_id: string; owner_id: string; lot_id: string | null; variance: number; unit_cost: number }[]>`
    SELECT id, location_id, item_id, owner_id, lot_id, variance::float, unit_cost::float FROM wms.count_result
    WHERE plan_id = ${planId} AND status = 'pending_review'
      AND (${resultIds ?? null}::uuid[] IS NULL OR id = ANY(${resultIds ?? null}::uuid[]))`;
}

/** Cierra el plan si ya no tiene tareas abiertas ni diferencias por decidir (salvo inventario físico). */
async function maybeClosePlan(ctx: CommandContext, plan: PlanRow) {
  if (plan.freeze) return false; // el inventario físico se cierra a mano para descongelar
  const [left] = await ctx.tx<{ tasks: number; pending: number }[]>`
    SELECT (SELECT count(*)::int FROM wms.task WHERE group_id = ${plan.id} AND kind = 'count' AND status IN ('open','assigned','in_progress')) AS tasks,
           (SELECT count(*)::int FROM wms.count_result WHERE plan_id = ${plan.id} AND status = 'pending_review') AS pending`;
  if (left!.tasks > 0 || left!.pending > 0) return false;
  await ctx.tx`UPDATE wms.count_plan SET status = 'closed', closed_at = now(), closed_by = ${ctx.actor.id} WHERE id = ${plan.id}`;
  return true;
}

/** Ubicaciones que hoy tienen alguno de estos artículos, en orden de recorrido. */
async function locationsHolding(db: Db, warehouseId: string, itemIds: string[]): Promise<string[]> {
  if (!itemIds.length) return [];
  const rows = await db<{ id: string }[]>`
    SELECT DISTINCT l.id, l.pick_sequence, l.code FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id
    WHERE b.warehouse_id = ${warehouseId} AND b.item_id = ANY(${itemIds}) AND b.qty > 0 AND l.role <> 'virtual'
    ORDER BY l.pick_sequence, l.code`;
  return rows.map((x) => x.id);
}

/** Calendario del programa: cuándo se contó cada artículo y cuándo le toca. */
async function calendar(db: Db, warehouseId: string, programId: string, date: string) {
  const [p] = await db<{ a_days: number; b_days: number; c_days: number; abc_window_days: number }[]>`
    SELECT a_days, b_days, c_days, abc_window_days FROM wms.count_program WHERE id = ${programId}`;
  const abc = await abcClassification(db, warehouseId, p!.abc_window_days);
  const last = await db<{ item_id: string; last: string }[]>`
    SELECT c.item_id, max(c.created_at)::date::text AS last FROM wms.count_result c JOIN wms.location l ON l.id = c.location_id
    WHERE l.warehouse_id = ${warehouseId} AND c.status <> 'recount' GROUP BY c.item_id`;
  const lastBy = new Map(last.map((l) => [l.item_id, l.last]));
  const day = 86_400_000;
  const today = Date.parse(`${date}T00:00:00Z`);
  return abc.map((a) => {
    const every = a.abc === 'A' ? p!.a_days : a.abc === 'B' ? p!.b_days : p!.c_days;
    const lastCounted = lastBy.get(a.item_id) ?? null;
    // Lo que nunca se ha contado toca de inmediato.
    const next = lastCounted ? new Date(Date.parse(`${lastCounted}T00:00:00Z`) + every * day).toISOString().slice(0, 10) : date;
    const nextMs = Date.parse(`${next}T00:00:00Z`);
    return {
      item_id: a.item_id, sku: a.sku, abc: a.abc, every_days: every, last_counted: lastCounted, next_due: next,
      due: nextMs <= today, overdue_days: Math.max(0, Math.round((today - nextMs) / day)),
    };
  }).sort((x, y) => y.overdue_days - x.overdue_days || x.abc.localeCompare(y.abc));
}

export function registerCounts(r: Registry) {
  registerReplenish(r);

  r.command({
    name: 'count.plan_create',
    description: m('Crea un plan de conteo cíclico (por ubicaciones, zona, artículos o clase ABC) y una tarea por ubicación a contar.'),
    input: z.object({
      warehouseCode: code, name: z.string().trim().min(3).max(120),
      by: z.enum(['locations', 'zone', 'items', 'abc']),
      locationCodes: z.array(code).optional(), zoneCode: code.optional(), skus: z.array(code).optional(),
      abcClass: z.enum(['A', 'B', 'C']).optional(), abcDays: z.number().int().min(7).max(365).default(90),
      blind: z.boolean().default(true), includeEmpty: z.boolean().default(false),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      let locationIds: string[] = [];
      if (i.by === 'locations') {
        if (!i.locationCodes?.length) throw invalid(t('Indica las ubicaciones a contar.'));
        locationIds = await Promise.all(i.locationCodes.map(async (c) => (await locationByCode(ctx.tx, w.id, c)).id));
      } else if (i.by === 'zone') {
        if (!i.zoneCode) throw invalid(t('Indica la zona.'));
        const zn = await zoneByCode(ctx.tx, w.id, i.zoneCode);
        const rows = await ctx.tx<{ id: string }[]>`
          SELECT l.id FROM wms.location l WHERE l.zone_id = ${zn.id} AND l.archived_at IS NULL
            AND (${i.includeEmpty} OR EXISTS (SELECT 1 FROM wms.inventory_balance b WHERE b.location_id = l.id AND b.qty > 0))
          ORDER BY l.pick_sequence, l.code`;
        locationIds = rows.map((x) => x.id);
      } else {
        let itemIds: string[];
        if (i.by === 'items') {
          if (!i.skus?.length) throw invalid(t('Indica los artículos a contar.'));
          itemIds = await Promise.all(i.skus.map(async (s) => (await itemByCode(ctx.tx, ctx.orgId, s)).id));
        } else {
          if (!i.abcClass) throw invalid(t('Indica la clase ABC.'));
          itemIds = (await abcClassification(ctx.tx, w.id, i.abcDays)).filter((x) => x.abc === i.abcClass).map((x) => x.item_id);
        }
        locationIds = await locationsHolding(ctx.tx, w.id, itemIds);
      }
      if (!locationIds.length) throw invalid(t('No hay ubicaciones que cumplan el criterio.'));
      const planId = await createPlan(ctx, { warehouseId: w.id, name: i.name, kind: i.by, blind: i.blind, criteria: i, locationIds });
      await ctx.audit('count.plan_create', 'count_plan', planId, null, { ...i, tasks: locationIds.length });
      return { planId, tasks: locationIds.length };
    },
  });

  // ---------------- Inventario físico (operación detenida) ----------------
  r.command({
    name: 'count.physical_start',
    description:
      m('Inicia un inventario físico del almacén completo o de algunas zonas: crea una tarea por ubicación (incluso vacías) y CONGELA esas ubicaciones: nadie puede mover inventario ahí hasta cerrar el inventario.'),
    input: z.object({
      warehouseCode: code, name: z.string().trim().min(3).max(120), zoneCodes: z.array(code).optional(),
      blind: z.boolean().default(true),
      // Por defecto no se congela si hay trabajo abierto en esas ubicaciones (surtido, acomodo, reabasto).
      ignoreOpenTasks: z.boolean().default(false),
    }),
    destructive: true,
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const zoneIds = i.zoneCodes?.length ? await Promise.all(i.zoneCodes.map(async (z) => (await zoneByCode(ctx.tx, w.id, z)).id)) : null;
      const locs = await ctx.tx<{ id: string }[]>`
        SELECT l.id FROM wms.location l WHERE l.warehouse_id = ${w.id} AND l.archived_at IS NULL AND l.role <> 'virtual'
          AND (${zoneIds}::uuid[] IS NULL OR l.zone_id = ANY(${zoneIds}::uuid[]))
        ORDER BY l.pick_sequence, l.code`;
      if (!locs.length) throw invalid(t('No hay ubicaciones que contar.'));
      const ids = locs.map((l) => l.id);
      // Una ubicación no puede estar en dos inventarios físicos abiertos.
      const [overlap] = await ctx.tx<{ name: string }[]>`
        SELECT p.name FROM wms.count_plan_location fl JOIN wms.count_plan p ON p.id = fl.plan_id
        WHERE p.status = 'open' AND p.frozen AND fl.location_id = ANY(${ids}) LIMIT 1`;
      if (overlap) throw conflict(t('Ya hay un inventario físico abierto ("{name}") sobre algunas de esas ubicaciones.', { name: overlap.name }));
      // Trabajo pendiente que tocaría ubicaciones congeladas.
      const busy = await ctx.tx<{ kind: string; n: number }[]>`
        SELECT kind, count(*)::int AS n FROM wms.task
        WHERE warehouse_id = ${w.id} AND kind <> 'count' AND status IN ('open','assigned','in_progress')
          AND (from_location_id = ANY(${ids}) OR to_location_id = ANY(${ids})) GROUP BY kind`;
      if (busy.length && !i.ignoreOpenTasks) {
        throw conflict(t('Hay trabajo abierto en esas ubicaciones ({busy}): termínalo o cancélalo antes de congelar, o confirma con ignoreOpenTasks.', { busy: busy.map((b) => t('{n} de {kind}', { n: b.n, kind: b.kind }, 'tareas por tipo')).join(', ') }), { openTasks: busy });
      }
      const planId = await createPlan(ctx, {
        warehouseId: w.id, name: i.name, kind: 'physical', blind: i.blind, freeze: true, criteria: i, locationIds: ids,
      });
      await ctx.audit('count.physical_start', 'count_plan', planId, null, { ...i, locations: ids.length });
      await ctx.emit('count.physical_started', { planId, warehouseId: w.id, locations: ids.length });
      return { planId, locations: ids.length, frozen: true, openTasksIgnored: busy };
    },
  });

  r.command({
    name: 'count.plan_close',
    description:
      m('Cierra un plan de conteo (y descongela si era inventario físico). Exige que no queden diferencias por decidir; las ubicaciones sin contar se cancelan solo si lo confirmas y quedan en el reporte.'),
    input: z.object({ planId: z.string().uuid(), note: z.string().trim().min(3).max(500), cancelUncounted: z.boolean().default(false) }),
    async scope(i, ctx) {
      return { warehouseId: (await loadPlan(ctx, i.planId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const plan = await loadPlan(ctx, i.planId);
      if (plan.status !== 'open') throw conflict(plan.status === 'closed' ? t('El plan ya está cerrado.') : t('El plan ya está cancelado.'));
      const [pending] = await ctx.tx<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.count_result WHERE plan_id = ${plan.id} AND status = 'pending_review'`;
      if (pending!.n > 0) throw conflict(t('Quedan {n} diferencias por aplicar o rechazar antes de cerrar.', { n: pending!.n }));
      const open = await ctx.tx<{ id: string; code: string }[]>`
        SELECT t.id, l.code FROM wms.task t JOIN wms.location l ON l.id = t.from_location_id
        WHERE t.group_id = ${plan.id} AND t.kind = 'count' AND t.status IN ('open','assigned','in_progress') ORDER BY l.code`;
      if (open.length && !i.cancelUncounted) {
        throw conflict(t('Faltan {n} ubicaciones por contar (por ejemplo {open}). Cuéntalas o confirma cancelUncounted.', { n: open.length, open: open.slice(0, 5).map((o) => o.code).join(', ') }), { uncounted: open.map((o) => o.code) });
      }
      const motivoCierre = t('Cierre del plan: {note}', { note: i.note });
      for (const t of open) {
        await ctx.tx`UPDATE wms.task SET status = 'cancelled', finished_at = now(), payload = payload || ${ctx.tx.json({ cancelReason: motivoCierre })} WHERE id = ${t.id}`;
      }
      await ctx.tx`UPDATE wms.count_plan SET status = 'closed', closed_at = now(), closed_by = ${ctx.actor.id}, close_note = ${i.note} WHERE id = ${plan.id}`;
      await ctx.audit('count.plan_close', 'count_plan', plan.id, { status: 'open' }, { status: 'closed', note: i.note, uncounted: open.map((o) => o.code) });
      if (plan.freeze) await ctx.emit('count.physical_closed', { planId: plan.id });
      return { planId: plan.id, unfrozen: plan.freeze, uncounted: open.map((o) => o.code) };
    },
  });

  r.command({
    name: 'count.plan_cancel',
    description: m('Cancela un plan de conteo: cancela sus tareas abiertas, descarta las diferencias sin aplicar y descongela. Lo ya aplicado se queda.'),
    input: z.object({ planId: z.string().uuid(), reason: z.string().trim().min(5).max(500) }),
    async scope(i, ctx) {
      return { warehouseId: (await loadPlan(ctx, i.planId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const plan = await loadPlan(ctx, i.planId);
      if (plan.status !== 'open') throw conflict(t('El plan ya no está abierto.'));
      const tasks = await ctx.tx`UPDATE wms.task SET status = 'cancelled', finished_at = now(), payload = payload || ${ctx.tx.json({ cancelReason: i.reason })}
                                 WHERE group_id = ${plan.id} AND kind = 'count' AND status IN ('open','assigned','in_progress') RETURNING id`;
      const results = await ctx.tx`UPDATE wms.count_result SET status = 'dismissed', decided_by = ${ctx.actor.id}, decision_note = ${i.reason}
                                   WHERE plan_id = ${plan.id} AND status = 'pending_review' RETURNING id`;
      await ctx.tx`UPDATE wms.count_plan SET status = 'cancelled', closed_at = now(), closed_by = ${ctx.actor.id}, close_note = ${i.reason} WHERE id = ${plan.id}`;
      await ctx.audit('count.plan_cancel', 'count_plan', plan.id, { status: 'open' }, { status: 'cancelled', reason: i.reason });
      return { tasksCancelled: tasks.length, variancesDiscarded: results.length };
    },
  });

  // ---------------- Contar ----------------
  r.command({
    name: 'count.submit',
    description:
      m('Registra lo contado en una ubicación. Si la diferencia supera la tolerancia (unidades o valor) pide reconteo, que hace otra persona. En conteo con cantidad a la vista regresa lo que dice el sistema.'),
    input: z.object({
      taskId: z.string().uuid(),
      lines: z.array(z.object({ sku: code, lotCode: code.optional(), qty: z.coerce.number().min(0) })).max(500),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await loadTask(ctx, i.taskId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const taskRow = await loadTask(ctx, i.taskId);
      if (taskRow.kind !== 'count') throw invalid(t('Esa tarea no es de conteo.'));
      assertCanWork(ctx, taskRow);
      const payload = taskRow.payload as { attempt?: number; blind?: boolean; firstCounter?: string };
      const attempt = Number(payload.attempt ?? 1);
      const locationId = taskRow.from_location_id!;
      const [loc] = await ctx.tx<{ zone_id: string }[]>`SELECT zone_id FROM wms.location WHERE id = ${locationId}`;

      // Reconteo: lo hace otra persona (si el almacén lo pide).
      if (attempt > 1 && payload.firstCounter && payload.firstCounter === ctx.actor.id) {
        const other = (await resolveSetting<boolean>(ctx.tx, ctx.orgId, RECOUNT_BY_OTHER.key, { warehouseId: taskRow.warehouse_id, zoneId: loc!.zone_id })).value;
        if (other) throw forbidden(t('Tú hiciste el primer conteo de esta ubicación: el reconteo lo hace otra persona.'));
      }
      // Conteos sueltos (por ejemplo los que crea un faltante en surtido) se cuelgan del plan de eventos del día.
      let planId = taskRow.group_id;
      if (!planId) {
        planId = await eventPlan(ctx, taskRow.warehouse_id);
        await ctx.tx`UPDATE wms.task SET group_id = ${planId} WHERE id = ${taskRow.id}`;
        await ctx.tx`INSERT INTO wms.count_plan_location (org_id, plan_id, location_id) VALUES (${ctx.orgId}, ${planId}, ${locationId})
                     ON CONFLICT (plan_id, location_id) DO NOTHING`;
      }
      const plan = await loadPlan(ctx, planId, false);
      if (plan.status !== 'open') throw conflict(t('El plan de esta tarea ya está cerrado.'));

      // Lo contado, agrupado por artículo+lote.
      const counted = new Map<string, { itemId: string; ownerId: string; lotId: string | null; qty: number; sku: string }>();
      for (const line of i.lines) {
        const item = await itemByCode(ctx.tx, ctx.orgId, line.sku);
        assertOwnerInScope(ctx.actor, item.owner_id); // nadie cuenta inventario de otro dueño
        let lotId: string | null = null;
        if (line.lotCode) {
          const [lot] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.lot WHERE item_id = ${item.id} AND lot_code = ${line.lotCode}`;
          lotId = lot?.id ?? (await ctx.tx<{ id: string }[]>`INSERT INTO wms.lot (org_id, item_id, lot_code) VALUES (${ctx.orgId}, ${item.id}, ${line.lotCode}) RETURNING id`)[0]!.id;
        } else if (item.lot_controlled) {
          throw invalid(t('{sku} se controla por lote: cuenta por lote.', { sku: item.sku }));
        }
        const k = `${item.id}|${lotId ?? ''}`;
        const prev = counted.get(k);
        counted.set(k, { itemId: item.id, ownerId: item.owner_id, lotId, sku: item.sku, qty: (prev?.qty ?? 0) + line.qty * item.factor });
      }
      // Lo que dice el sistema (solo disponible; lo asignado también está físicamente ahí).
      const system = await ctx.tx<{ item_id: string; owner_id: string; lot_id: string | null; qty: number; sku: string }[]>`
        SELECT b.item_id, b.owner_id, b.lot_id, sum(b.qty)::float AS qty, it.sku FROM wms.inventory_balance b JOIN wms.item it ON it.id = b.item_id
        WHERE b.location_id = ${locationId} AND b.status = 'available' AND b.serial IS NULL AND b.lpn_id IS NULL
          AND (${ctx.actor.scope.allOwners} OR b.owner_id = ANY(${ctx.actor.scope.ownerIds})) -- solo lo de sus dueños
        GROUP BY b.item_id, b.owner_id, b.lot_id, it.sku`;
      for (const s of system) {
        const k = `${s.item_id}|${s.lot_id ?? ''}`;
        if (!counted.has(k)) counted.set(k, { itemId: s.item_id, ownerId: s.owner_id, lotId: s.lot_id, sku: s.sku, qty: 0 });
      }

      let needsRecount = false;
      const results = [];
      for (const c of counted.values()) {
        const sys = system.find((s) => s.item_id === c.itemId && (s.lot_id ?? null) === c.lotId)?.qty ?? 0;
        const variance = c.qty - sys;
        const sctx = { warehouseId: taskRow.warehouse_id, itemId: c.itemId };
        const tol = (await resolveSetting<number>(ctx.tx, ctx.orgId, COUNT_RECOUNT_TOLERANCE.key, sctx)).value;
        const tolValue = (await resolveSetting<number>(ctx.tx, ctx.orgId, RECOUNT_VALUE.key, sctx)).value;
        const cost = await unitCost(ctx.tx, ctx.orgId, c.itemId, c.ownerId);
        const tooBig = Math.abs(variance) > tol || (tolValue > 0 && Math.abs(variance) * cost > tolValue);
        const status = variance === 0 ? 'matched' : tooBig && attempt === 1 ? 'recount' : 'pending_review';
        if (status === 'recount') needsRecount = true;
        await ctx.tx`INSERT INTO wms.count_result (org_id, plan_id, task_id, location_id, item_id, owner_id, lot_id, attempt, system_qty, counted_qty, variance, status, counted_by, unit_cost)
                     VALUES (${ctx.orgId}, ${planId}, ${taskRow.id}, ${locationId}, ${c.itemId}, ${c.ownerId}, ${c.lotId}, ${attempt}, ${sys}, ${c.qty}, ${variance}, ${status}, ${ctx.actor.id}, ${cost})`;
        // Ciego: no se revela lo que dice el sistema a quien cuenta.
        const blind = payload.blind ?? plan.blind;
        results.push({ sku: c.sku, counted: c.qty, status, ...(!blind ? { system: sys, variance } : {}) });
      }
      // Si hay reconteo, las diferencias de este intento quedan como historia y se crea otra tarea.
      if (needsRecount) {
        await ctx.tx`UPDATE wms.count_result SET status = 'dismissed' WHERE task_id = ${taskRow.id} AND status = 'pending_review'`;
        await ctx.tx`INSERT INTO wms.task (org_id, warehouse_id, kind, group_id, reference_kind, reference_id, from_location_id, sequence, priority, payload, created_by)
                     VALUES (${ctx.orgId}, ${taskRow.warehouse_id}, 'count', ${planId}, 'count_plan', ${planId}, ${locationId}, 0, 20,
                             ${ctx.tx.json({ attempt: attempt + 1, blind: true, recountOf: taskRow.id, firstCounter: ctx.actor.id })}, ${ctx.actor.id})`;
      }
      await ctx.tx`UPDATE wms.task SET status = 'done', done_qty = 1, finished_at = now(), assigned_to = coalesce(assigned_to, ${ctx.actor.id}) WHERE id = ${taskRow.id}`;
      return { taskId: taskRow.id, recountRequested: needsRecount, results };
    },
  });

  // ---------------- Decidir diferencias ----------------
  r.command({
    name: 'count.apply_variances',
    description:
      m('Aplica diferencias revisadas de un plan como ajustes de conteo (todas o las indicadas). Pide aprobación por cantidad o valor; arriba del nivel 2 aprueba alguien con permiso approval.high_value.'),
    input: z.object({ planId: z.string().uuid(), note: z.string().trim().min(3), resultIds: z.array(z.string().uuid()).optional() }),
    destructive: true,
    async scope(i, ctx) {
      return { warehouseId: (await loadPlan(ctx, i.planId, false)).warehouse_id };
    },
    async needsApproval(i, ctx) {
      const plan = await loadPlan(ctx, i.planId, false);
      const rows = await pendingResults(ctx, plan.id, i.resultIds);
      const check = await varianceCheck(ctx, plan.warehouse_id, rows);
      if (!check.needed) return null;
      return { reason: t('Aplicar diferencias de conteo por {units} unidades ({why})', { units: check.units, why: check.why }), impact: { units: check.units, value: check.value, level: check.high ? 2 : 1 }, warehouseId: plan.warehouse_id };
    },
    async handler(ctx, i) {
      const plan = await loadPlan(ctx, i.planId);
      if (plan.status !== 'open') throw conflict(t('El plan ya no está abierto.'));
      const pending = await pendingResults(ctx, plan.id, i.resultIds);
      if (i.resultIds && pending.length !== i.resultIds.length) throw conflict(t('Algunas diferencias ya no están pendientes de revisión.'));
      if (ctx.approvalId) await assertApproverLevel(ctx, await varianceCheck(ctx, plan.warehouse_id, pending));
      let applied = 0;
      for (const p of pending) {
        const side = { locationId: p.location_id, status: 'available' as const };
        const movementId = await applyMovement(ctx, {
          type: 'count', category: 'count_variance', itemId: p.item_id, ownerId: p.owner_id, lotId: p.lot_id,
          from: p.variance < 0 ? side : null, to: p.variance > 0 ? side : null, qty: Math.abs(p.variance),
          reasonCode: 'CONTEO', note: i.note, reference: { kind: 'count_plan', id: plan.id }, skipLotCheck: true,
        });
        await ctx.tx`UPDATE wms.count_result SET status = 'applied', movement_id = ${movementId}, decided_by = ${ctx.actor.id}, decision_note = ${i.note} WHERE id = ${p.id}`;
        applied += 1;
      }
      const planClosed = await maybeClosePlan(ctx, plan);
      await ctx.audit('count.apply_variances', 'count_plan', plan.id, null, { applied, note: i.note, resultIds: i.resultIds ?? null });
      return { applied, planClosed };
    },
  });

  r.command({
    name: 'count.reject_variances',
    description:
      m('Rechaza diferencias (el sistema se queda como está), por ejemplo porque se encontró la mercancía en otro lado. Opcionalmente pide otro conteo de esas ubicaciones.'),
    input: z.object({ planId: z.string().uuid(), resultIds: z.array(z.string().uuid()).min(1), note: z.string().trim().min(5).max(500), recount: z.boolean().default(false) }),
    async scope(i, ctx) {
      return { warehouseId: (await loadPlan(ctx, i.planId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const plan = await loadPlan(ctx, i.planId);
      if (plan.status !== 'open') throw conflict(t('El plan ya no está abierto.'));
      const rows = await pendingResults(ctx, plan.id, i.resultIds);
      if (rows.length !== i.resultIds.length) throw conflict(t('Algunas diferencias ya no están pendientes de revisión.'));
      await ctx.tx`UPDATE wms.count_result SET status = 'rejected', decided_by = ${ctx.actor.id}, decision_note = ${i.note} WHERE id = ANY(${i.resultIds})`;
      let recountTasks: string[] = [];
      if (i.recount) {
        const locs = [...new Set(rows.map((r) => r.location_id))];
        recountTasks = await addCountTasks(ctx, plan.id, plan.warehouse_id, locs, true, 20, { attempt: 2, reason: t('Reconteo pedido al rechazar: {note}', { note: i.note }) });
      }
      const planClosed = await maybeClosePlan(ctx, plan);
      await ctx.audit('count.reject_variances', 'count_plan', plan.id, null, i);
      return { rejected: rows.length, recountTasks: recountTasks.length, planClosed };
    },
  });

  // ---------------- Programa ABC y calendario ----------------
  r.command({
    name: 'count.program_set',
    description: m('Define el programa de conteo cíclico ABC de un almacén: cada cuántos días se cuenta cada clase y cuántas ubicaciones por día como máximo.'),
    input: z.object({
      warehouseCode: code, name: z.string().trim().min(3).max(80),
      aDays: z.number().int().min(1).max(366).default(30), bDays: z.number().int().min(1).max(366).default(90),
      cDays: z.number().int().min(1).max(366).default(180), abcWindowDays: z.number().int().min(7).max(365).default(90),
      maxLocationsPerDay: z.number().int().positive().nullable().default(null), blind: z.boolean().default(true), active: z.boolean().default(true),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      if (!(i.aDays <= i.bDays && i.bDays <= i.cDays)) throw invalid(t('La clase A se cuenta más seguido que la B y la B más que la C (días A ≤ B ≤ C).'));
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const [p] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.count_program (org_id, warehouse_id, name, a_days, b_days, c_days, abc_window_days, max_locations_per_day, blind, active, created_by)
        VALUES (${ctx.orgId}, ${w.id}, ${i.name}, ${i.aDays}, ${i.bDays}, ${i.cDays}, ${i.abcWindowDays}, ${i.maxLocationsPerDay}, ${i.blind}, ${i.active}, ${ctx.actor.id})
        ON CONFLICT (warehouse_id, name) DO UPDATE SET a_days = EXCLUDED.a_days, b_days = EXCLUDED.b_days, c_days = EXCLUDED.c_days,
          abc_window_days = EXCLUDED.abc_window_days, max_locations_per_day = EXCLUDED.max_locations_per_day, blind = EXCLUDED.blind, active = EXCLUDED.active
        RETURNING id`;
      await ctx.audit('count.program_set', 'count_program', p!.id, null, i);
      return { programId: p!.id };
    },
  });

  r.command({
    name: 'count.program_generate',
    description:
      m('Genera los conteos del día de los programas activos del almacén: los artículos cuya fecha de conteo ya llegó según su clase ABC. Si ya se generó ese día, no duplica.'),
    input: z.object({ warehouseCode: code, date: isoDate.optional() }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const date = i.date ?? new Date().toISOString().slice(0, 10);
      const programs = await ctx.tx<{ id: string; name: string; blind: boolean; max_locations_per_day: number | null }[]>`
        SELECT id, name, blind, max_locations_per_day FROM wms.count_program WHERE warehouse_id = ${w.id} AND active ORDER BY name`;
      if (!programs.length) throw invalid(t('El almacén no tiene programas de conteo activos: define uno con count.program_set.'));
      const out = [];
      for (const p of programs) {
        const [done] = await ctx.tx<{ plan_id: string | null }[]>`SELECT plan_id FROM wms.count_program_run WHERE program_id = ${p.id} AND run_date = ${date}`;
        if (done) {
          out.push({ program: p.name, alreadyGenerated: true, planId: done.plan_id, tasks: 0, itemsDue: 0 });
          continue;
        }
        const due = (await calendar(ctx.tx, w.id, p.id, date)).filter((c) => c.due);
        let locationIds = await locationsHolding(ctx.tx, w.id, due.map((d) => d.item_id));
        // Límite diario: lo que no cabe hoy sigue vencido y entra mañana.
        if (p.max_locations_per_day) locationIds = locationIds.slice(0, p.max_locations_per_day);
        const planId = locationIds.length
          ? await createPlan(ctx, { warehouseId: w.id, name: `${p.name} ${date}`, kind: 'program', blind: p.blind, programId: p.id,
            criteria: { program: p.name, date, items: due.length }, locationIds })
          : null;
        await ctx.tx`INSERT INTO wms.count_program_run (org_id, program_id, run_date, plan_id) VALUES (${ctx.orgId}, ${p.id}, ${date}, ${planId})`;
        out.push({ program: p.name, alreadyGenerated: false, planId, tasks: locationIds.length, itemsDue: due.length });
      }
      return { date, programs: out };
    },
  });

  r.query({
    name: 'view.count_calendar',
    description: m('Calendario del programa de conteo: clase ABC de cada artículo, último conteo, próxima fecha y si ya toca.'),
    input: z.object({ warehouseCode: code, programName: z.string().optional(), date: isoDate.optional() }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      const [p] = await ctx.db<{ id: string }[]>`SELECT id FROM wms.count_program WHERE warehouse_id = ${w.id}
        AND (${i.programName ?? null}::text IS NULL OR name = ${i.programName ?? null}) ORDER BY created_at LIMIT 1`;
      if (!p) return [];
      return calendar(ctx.db, w.id, p.id, i.date ?? new Date().toISOString().slice(0, 10));
    },
  });

  // ---------------- Conteos por evento ----------------
  r.command({
    name: 'count.trigger',
    description:
      m('Pide el conteo de una ubicación por un evento (vacía al surtir, saldo en cero, bajo mínimo, diferencia en surtido o a pedido). Si ya hay un conteo abierto ahí, no duplica.'),
    input: z.object({
      warehouseCode: code, locationCode: code,
      event: z.enum(['empty_on_pick', 'zero_balance', 'pick_variance', 'below_min', 'manual']).default('manual'),
      note: z.string().trim().max(500).optional(),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const loc = await locationByCode(ctx.tx, w.id, i.locationCode);
      return triggerCount(ctx, { warehouseId: w.id, locationId: loc.id, event: i.event, note: i.note });
    },
  });

  r.command({
    name: 'count.scan_triggers',
    description:
      m('Busca eventos que piden conteo en las últimas horas: ubicaciones que se vaciaron al surtir o quedaron en cero, ubicaciones de surtido bajo su mínimo y conteos sueltos de faltantes en surtido. Pensado para correr cada hora.'),
    input: z.object({ warehouseCode: code, lookbackHours: z.number().int().min(1).max(168).default(24) }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const created: { location: string; event: string }[] = [];
      // Ubicaciones que quedaron en cero tras un movimiento reciente y que no se han contado desde entonces.
      const emptied = await ctx.tx<{ id: string; code: string; last_type: string }[]>`
        SELECT l.id, l.code,
               (SELECT m.movement_type FROM wms.inventory_movement m WHERE m.from_location_id = l.id ORDER BY m.id DESC LIMIT 1) AS last_type
        FROM wms.location l
        WHERE l.warehouse_id = ${w.id} AND l.role IN ('pick','storage') AND l.archived_at IS NULL
          AND EXISTS (SELECT 1 FROM wms.inventory_movement m WHERE m.from_location_id = l.id
                        AND m.created_at > now() - make_interval(hours => ${i.lookbackHours}))
          AND NOT EXISTS (SELECT 1 FROM wms.inventory_balance b WHERE b.location_id = l.id AND b.qty > 0)
          AND NOT EXISTS (SELECT 1 FROM wms.count_result c WHERE c.location_id = l.id
                        AND c.created_at > (SELECT max(m.created_at) FROM wms.inventory_movement m WHERE m.from_location_id = l.id))`;
      for (const e of emptied) {
        const event = e.last_type === 'pick' ? 'empty_on_pick' : 'zero_balance';
        const res = await triggerCount(ctx, { warehouseId: w.id, locationId: e.id, event });
        if (res.created) created.push({ location: e.code, event });
      }
      // Surtido bajo su mínimo (pero con algo): se verifica el saldo antes de confiar en el reabasto.
      const low = await ctx.tx<{ id: string; code: string }[]>`
        SELECT DISTINCT l.id, l.code FROM wms.replenish_rule r JOIN wms.location l ON l.id = r.location_id
        WHERE r.warehouse_id = ${w.id} AND r.archived_at IS NULL
          AND coalesce((SELECT sum(qty) FROM wms.inventory_balance b WHERE b.location_id = r.location_id AND b.item_id = r.item_id AND b.status = 'available'),0) < r.min_qty
          AND coalesce((SELECT sum(qty) FROM wms.inventory_balance b WHERE b.location_id = r.location_id AND b.item_id = r.item_id),0) > 0`;
      for (const l of low) {
        const res = await triggerCount(ctx, { warehouseId: w.id, locationId: l.id, event: 'below_min' });
        if (res.created) created.push({ location: l.code, event: 'below_min' });
      }
      // Conteos sueltos creados por faltantes en surtido: se cuelgan del plan de eventos.
      const orphans = await ctx.tx<{ id: string; from_location_id: string }[]>`
        SELECT id, from_location_id FROM wms.task WHERE warehouse_id = ${w.id} AND kind = 'count' AND group_id IS NULL
          AND status IN ('open','assigned','in_progress')`;
      if (orphans.length) {
        const planId = await eventPlan(ctx, w.id);
        for (const o of orphans) {
          await ctx.tx`UPDATE wms.task SET group_id = ${planId}, payload = payload || ${ctx.tx.json({ event: 'pick_variance' })} WHERE id = ${o.id}`;
          await ctx.tx`INSERT INTO wms.count_plan_location (org_id, plan_id, location_id) VALUES (${ctx.orgId}, ${planId}, ${o.from_location_id})
                       ON CONFLICT (plan_id, location_id) DO NOTHING`;
        }
      }
      return { created, pickVarianceAttached: orphans.length };
    },
  });

  // ---------------- Consultas ----------------
  r.query({
    name: 'view.count_plans',
    description: m('Planes de conteo con su avance, diferencias y si congelan ubicaciones.'),
    input: z.object({ warehouseCode: code, status: z.enum(['open', 'closed', 'cancelled']).optional() }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT p.id, p.name, p.kind, p.blind, p.frozen, p.status, p.created_at, p.closed_at,
          (SELECT count(*)::int FROM wms.task t WHERE t.group_id = p.id AND t.kind = 'count') AS tasks,
          (SELECT count(*)::int FROM wms.task t WHERE t.group_id = p.id AND t.kind = 'count' AND t.status = 'done') AS tasks_done,
          (SELECT count(*)::int FROM wms.count_result c WHERE c.plan_id = p.id AND c.status = 'pending_review') AS pending_review,
          (SELECT coalesce(sum(abs(variance)),0)::float FROM wms.count_result c WHERE c.plan_id = p.id AND c.status IN ('pending_review','applied')) AS abs_variance,
          (SELECT coalesce(sum(abs(variance) * unit_cost),0)::float FROM wms.count_result c WHERE c.plan_id = p.id AND c.status IN ('pending_review','applied')) AS abs_value
        FROM wms.count_plan p JOIN wms.warehouse w ON w.id = p.warehouse_id
        WHERE p.org_id = ${ctx.orgId} AND w.code = ${i.warehouseCode}
          AND (${i.status ?? null}::text IS NULL OR p.status = ${i.status ?? null})
        ORDER BY p.created_at DESC LIMIT 200`;
    },
  });

  r.query({
    name: 'view.count_results',
    description: m('Resultados de un plan de conteo.'),
    input: z.object({ planId: z.string().uuid() }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT c.id, l.code AS location, it.sku, it.description, lot.lot_code, c.attempt, c.system_qty::float, c.counted_qty::float,
               c.variance::float, (c.variance * c.unit_cost)::float AS variance_value, c.status, u.display_name AS counted_by_name,
               d.display_name AS decided_by_name, c.decision_note, c.created_at
        FROM wms.count_result c JOIN wms.location l ON l.id = c.location_id JOIN wms.item it ON it.id = c.item_id
        LEFT JOIN wms.lot lot ON lot.id = c.lot_id LEFT JOIN wms.app_user u ON u.id = c.counted_by LEFT JOIN wms.app_user d ON d.id = c.decided_by
        WHERE c.plan_id = ${i.planId} AND c.org_id = ${ctx.orgId} ORDER BY l.code, it.sku, c.attempt`;
    },
  });

  r.query({
    name: 'view.count_review',
    description: m('Diferencias de conteo por aprobar en el almacén, con su valor.'),
    input: z.object({ warehouseCode: code }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return ctx.db`
        SELECT c.id, c.plan_id, p.name AS plan_name, l.code AS location, it.sku, it.description, lot.lot_code, c.attempt,
               c.system_qty::float, c.counted_qty::float, c.variance::float, (c.variance * c.unit_cost)::float AS variance_value,
               u.display_name AS counted_by_name, c.created_at
        FROM wms.count_result c JOIN wms.count_plan p ON p.id = c.plan_id JOIN wms.location l ON l.id = c.location_id
        JOIN wms.item it ON it.id = c.item_id LEFT JOIN wms.lot lot ON lot.id = c.lot_id LEFT JOIN wms.app_user u ON u.id = c.counted_by
        WHERE p.warehouse_id = ${w.id} AND c.status = 'pending_review' AND p.status = 'open'
        ORDER BY abs(c.variance * c.unit_cost) DESC, abs(c.variance) DESC LIMIT 500`;
    },
  });

  r.query({
    name: 'view.count_task',
    description: m('Qué contar en una tarea de conteo. Si el conteo no es ciego, también lo que dice el sistema.'),
    permission: 'count.submit',
    input: z.object({ taskId: z.string().uuid() }),
    async handler(ctx, i) {
      const [taskRow] = await ctx.db<{ id: string; from_location_id: string; payload: { blind?: boolean; attempt?: number; reason?: string }; blind: boolean | null; code: string }[]>`
        SELECT t.id, t.from_location_id, t.payload, p.blind, l.code FROM wms.task t LEFT JOIN wms.count_plan p ON p.id = t.group_id
        JOIN wms.location l ON l.id = t.from_location_id WHERE t.id = ${i.taskId} AND t.org_id = ${ctx.orgId} AND t.kind = 'count'`;
      if (!taskRow) throw missing(t('No encontré la tarea de conteo.'));
      const blind = taskRow.payload.blind ?? taskRow.blind ?? true;
      const expected = blind ? null : await ctx.db`
        SELECT it.sku, it.description, lot.lot_code, sum(b.qty)::float AS qty FROM wms.inventory_balance b JOIN wms.item it ON it.id = b.item_id
        LEFT JOIN wms.lot lot ON lot.id = b.lot_id WHERE b.location_id = ${taskRow.from_location_id} AND b.qty > 0 AND b.status = 'available'
        GROUP BY it.sku, it.description, lot.lot_code ORDER BY it.sku`;
      return { taskId: taskRow.id, location: taskRow.code, blind, attempt: taskRow.payload.attempt ?? 1, reason: taskRow.payload.reason ?? null, expected };
    },
  });

  r.query({
    name: 'view.count_accuracy',
    description:
      m('Exactitud de inventario (IRA): renglones contados exactos sobre renglones contados, exactitud en unidades y en valor, por almacén, zona o persona que contó.'),
    input: z.object({ warehouseCode: code, days: z.number().int().min(1).max(366).default(30), groupBy: z.enum(['warehouse', 'zone', 'counter']).default('zone') }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      // Solo el resultado final de cada conteo: el intento que pidió reconteo no cuenta dos veces.
      const rows = await ctx.db<{ grp: string; item_id: string; system_qty: number; variance: number; unit_cost: number }[]>`
        SELECT CASE ${i.groupBy}::text WHEN 'zone' THEN z.code WHEN 'counter' THEN coalesce(u.display_name, ${t('sin nombre')}::text) ELSE ${w.code}::text END AS grp,
               c.item_id, c.system_qty::float, c.variance::float, c.unit_cost::float
        FROM wms.count_result c JOIN wms.location l ON l.id = c.location_id JOIN wms.zone z ON z.id = l.zone_id
        LEFT JOIN wms.app_user u ON u.id = c.counted_by
        WHERE l.warehouse_id = ${w.id} AND c.created_at > now() - make_interval(days => ${i.days})
          AND c.status IN ('matched','pending_review','applied','rejected')`;
      const tolCache = new Map<string, number>();
      const groups = new Map<string, { lines: number; hits: number; systemUnits: number; absUnits: number; systemValue: number; absValue: number }>();
      for (const r of rows) {
        if (!tolCache.has(r.item_id)) {
          tolCache.set(r.item_id, Number((await resolveSetting<number>(ctx.db, ctx.orgId, ACCURACY_TOLERANCE_PCT.key, { warehouseId: w.id, itemId: r.item_id })).value));
        }
        const tolPct = tolCache.get(r.item_id)!;
        const g = groups.get(r.grp) ?? { lines: 0, hits: 0, systemUnits: 0, absUnits: 0, systemValue: 0, absValue: 0 };
        g.lines += 1;
        if (Math.abs(r.variance) <= (r.system_qty * tolPct) / 100) g.hits += 1;
        g.systemUnits += r.system_qty;
        g.absUnits += Math.abs(r.variance);
        g.systemValue += r.system_qty * r.unit_cost;
        g.absValue += Math.abs(r.variance) * r.unit_cost;
        groups.set(r.grp, g);
      }
      const pct = (n: number) => Math.round(n * 1000) / 10;
      return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([group, g]) => ({
        group, lines: g.lines, exactLines: g.hits,
        iraPct: pct(g.hits / g.lines),
        unitAccuracyPct: g.systemUnits || g.absUnits ? pct(Math.max(0, 1 - g.absUnits / Math.max(g.systemUnits, g.absUnits))) : null,
        valueAccuracyPct: g.systemValue || g.absValue ? pct(Math.max(0, 1 - g.absValue / Math.max(g.systemValue, g.absValue))) : null,
        absVarianceUnits: g.absUnits, absVarianceValue: Math.round(g.absValue * 100) / 100,
      }));
    },
  });

  r.query({
    name: 'view.abc',
    description: m('Clasificación ABC de artículos por unidades surtidas.'),
    input: z.object({ warehouseCode: code, days: z.number().int().min(7).max(365).default(90) }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return abcClassification(ctx.db, w.id, i.days);
    },
  });
}
