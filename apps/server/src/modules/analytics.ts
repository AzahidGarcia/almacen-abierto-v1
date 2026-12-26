// Indicadores, productividad, slotting y estadística clásica (pronóstico y
// valores raros). Todo es de solo lectura y se calcula en la base.
//
// registerAnalytics lo llama modules/index.ts; las fórmulas puras están en
// analytics/stats.ts.
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { forecast, mean, reorderPoint, slottingSuggestions, std, zScores } from '../analytics/stats.js';
import { warehouseByCode } from './lookup.js';
import { m } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);
const days = z.number().int().min(1).max(730).default(30);

export function registerAnalytics(r: Registry) {
  r.query({
    name: 'view.kpis',
    description: m('Indicadores del almacén: cumplimiento, a tiempo, exactitud de inventario, tiempo de andén a ubicación y mermas.'),
    permission: 'report.kpis',
    input: z.object({ warehouseCode: code, days }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      const since = ctx.db`now() - make_interval(days => ${i.days})`;
      const [orders] = await ctx.db<{ shipped: number; on_time: number; ordered: number; shipped_units: number; short_lines: number; lines: number }[]>`
        SELECT count(*)::int AS shipped,
               count(*) FILTER (WHERE o.requested_ship_date IS NULL OR o.shipped_at::date <= o.requested_ship_date)::int AS on_time,
               coalesce(sum(l.ordered),0)::float AS ordered, coalesce(sum(l.shipped),0)::float AS shipped_units,
               coalesce(sum(l.short_lines),0)::int AS short_lines, coalesce(sum(l.lines),0)::int AS lines
        FROM wms.outbound_order o
        JOIN LATERAL (SELECT sum(qty) AS ordered, sum(shipped_qty) AS shipped, count(*) FILTER (WHERE short_qty > 0) AS short_lines, count(*) AS lines
                      FROM wms.order_line WHERE order_id = o.id) l ON true
        WHERE o.warehouse_id = ${w.id} AND o.status = 'shipped' AND o.shipped_at >= ${since}`;
      const [counts] = await ctx.db<{ counted: number; abs_variance: number; locations: number; exact: number }[]>`
        SELECT coalesce(sum(cr.counted_qty),0)::float AS counted, coalesce(sum(abs(cr.variance)),0)::float AS abs_variance,
               count(*)::int AS locations, count(*) FILTER (WHERE cr.variance = 0)::int AS exact
        FROM wms.count_result cr JOIN wms.location l ON l.id = cr.location_id
        WHERE l.warehouse_id = ${w.id} AND cr.created_at >= ${since} AND cr.status <> 'recount'`;
      const [dock] = await ctx.db<{ hours: number | null }[]>`
        SELECT avg(extract(epoch FROM t.finished_at - rl.created_at) / 3600)::float AS hours
        FROM wms.receipt_line rl JOIN wms.task t ON t.id = rl.putaway_task_id
        JOIN wms.receipt r ON r.id = rl.receipt_id
        WHERE r.warehouse_id = ${w.id} AND t.status = 'done' AND rl.created_at >= ${since}`;
      const shrink = await ctx.db<{ category: string; units: number }[]>`
        SELECT category, sum(CASE WHEN to_location_id IS NULL THEN qty ELSE -qty END)::float AS units
        FROM wms.inventory_movement WHERE warehouse_id = ${w.id} AND created_at >= ${since}
          AND category IN ('shrinkage','damage','found','human_error','count_variance')
        GROUP BY category ORDER BY category`;
      const [backlog] = await ctx.db<{ open_orders: number; open_tasks: number }[]>`
        SELECT (SELECT count(*)::int FROM wms.outbound_order WHERE warehouse_id = ${w.id} AND status NOT IN ('shipped','cancelled')) AS open_orders,
               (SELECT count(*)::int FROM wms.task WHERE warehouse_id = ${w.id} AND status IN ('open','assigned','in_progress')) AS open_tasks`;
      const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : null);
      return {
        periodDays: i.days,
        ordersShipped: orders!.shipped,
        onTimePct: pct(orders!.on_time, orders!.shipped),
        fillRatePct: pct(orders!.shipped_units, orders!.ordered),
        perfectLinesPct: pct(orders!.lines - orders!.short_lines, orders!.lines),
        inventoryAccuracyPct: counts!.counted ? Math.round((1 - counts!.abs_variance / Math.max(counts!.counted, counts!.abs_variance)) * 1000) / 10 : null,
        locationsCountedExactPct: pct(counts!.exact, counts!.locations),
        dockToStockHours: dock!.hours === null ? null : Math.round(dock!.hours * 10) / 10,
        // Positivo = salió inventario; negativo = apareció. Los errores humanos se ven aparte de las mermas reales.
        adjustmentsByCategory: shrink,
        openOrders: backlog!.open_orders,
        openTasks: backlog!.open_tasks,
      };
    },
  });

  r.query({
    name: 'view.productivity',
    description: m('Productividad por persona: tareas, unidades y minutos promedio por tarea.'),
    permission: 'report.productivity',
    input: z.object({ warehouseCode: code, days }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return ctx.db`
        SELECT u.display_name AS person, t.kind, count(*)::int AS tasks, coalesce(sum(t.done_qty),0)::float AS units,
               round(avg(extract(epoch FROM t.finished_at - t.started_at) / 60)::numeric, 1)::float AS avg_minutes,
               round((count(*) / nullif(sum(extract(epoch FROM t.finished_at - t.started_at)) / 3600, 0))::numeric, 1)::float AS tasks_per_hour
        FROM wms.task t JOIN wms.app_user u ON u.id = t.assigned_to
        WHERE t.warehouse_id = ${w.id} AND t.status = 'done' AND t.finished_at >= now() - make_interval(days => ${i.days})
        GROUP BY u.display_name, t.kind ORDER BY u.display_name, t.kind`;
    },
  });

  r.query({
    name: 'view.slotting',
    description: m('Sugiere qué artículos acercar: lo que más se surte debe quedar en las ubicaciones más cercanas.'),
    permission: 'report.slotting',
    input: z.object({ warehouseCode: code, days, maxMoves: z.number().int().min(1).max(200).default(20) }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      const items = await ctx.db<{ sku: string; picks: number; location: string; sequence: number }[]>`
        SELECT it.sku, count(*)::int AS picks, l.code AS location, l.pick_sequence AS sequence
        FROM wms.inventory_movement m JOIN wms.item it ON it.id = m.item_id JOIN wms.location l ON l.id = m.from_location_id
        WHERE m.warehouse_id = ${w.id} AND m.movement_type = 'pick' AND l.role = 'pick'
          AND m.created_at >= now() - make_interval(days => ${i.days})
        GROUP BY it.sku, l.code, l.pick_sequence`;
      const locations = await ctx.db<{ code: string; sequence: number }[]>`
        SELECT code, pick_sequence AS sequence FROM wms.location WHERE warehouse_id = ${w.id} AND role = 'pick' AND archived_at IS NULL`;
      return { suggestions: slottingSuggestions([...items], [...locations], i.maxMoves), analyzedItems: items.length };
    },
  });

  r.query({
    name: 'view.forecast',
    description: m('Pronóstico de demanda diaria por artículo (suavizamiento exponencial) y punto de reorden sugerido.'),
    permission: 'report.forecast',
    input: z.object({ warehouseCode: code, sku: z.string().optional(), historyDays: z.number().int().min(14).max(730).default(90),
      horizonDays: z.number().int().min(1).max(90).default(14), leadTimeDays: z.number().int().min(1).max(120).default(7) }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      const rows = await ctx.db<{ sku: string; day: number; units: number }[]>`
        SELECT it.sku, (current_date - m.created_at::date)::int AS day, sum(m.qty)::float AS units
        FROM wms.inventory_movement m JOIN wms.item it ON it.id = m.item_id
        WHERE m.warehouse_id = ${w.id} AND m.movement_type = 'ship' AND m.created_at >= current_date - ${i.historyDays}::int
          AND (${i.sku ?? null}::text IS NULL OR it.sku = ${i.sku ?? null})
        GROUP BY it.sku, day`;
      const bySku = new Map<string, number[]>();
      for (const row of rows) {
        const series = bySku.get(row.sku) ?? Array(i.historyDays).fill(0);
        series[i.historyDays - 1 - row.day] = row.units; // el día más viejo primero
        bySku.set(row.sku, series);
      }
      return [...bySku.entries()].map(([sku, series]) => {
        const f = forecast(series, i.horizonDays);
        const avg = mean(f.values);
        return { sku, method: f.method, dailyForecast: Math.round(avg * 100) / 100, next: f.values.map((v) => Math.round(v * 10) / 10),
          ...reorderPoint(avg, f.errorStd, i.leadTimeDays), historyAvg: Math.round(mean(series) * 100) / 100 };
      }).sort((a, b) => b.dailyForecast - a.dailyForecast);
    },
  });

  r.query({
    name: 'view.anomalies',
    description: m('Señala ajustes fuera de lo normal por persona y ubicación (más de 3 desviaciones del promedio).'),
    permission: 'report.anomalies',
    input: z.object({ warehouseCode: code, days, threshold: z.number().min(1.5).max(6).default(3) }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      const byUser = await ctx.db<{ person: string; adjustments: number; units: number }[]>`
        SELECT coalesce(u.display_name, 'sistema') AS person, count(*)::int AS adjustments, sum(m.qty)::float AS units
        FROM wms.inventory_movement m LEFT JOIN wms.app_user u ON u.id = m.created_by
        WHERE m.warehouse_id = ${w.id} AND m.movement_type IN ('adjust','correct','count')
          AND m.created_at >= now() - make_interval(days => ${i.days}) GROUP BY 1`;
      const byLocation = await ctx.db<{ location: string; variances: number; units: number }[]>`
        SELECT l.code AS location, count(*)::int AS variances, sum(abs(cr.variance))::float AS units
        FROM wms.count_result cr JOIN wms.location l ON l.id = cr.location_id
        WHERE l.warehouse_id = ${w.id} AND cr.variance <> 0 AND cr.created_at >= now() - make_interval(days => ${i.days}) GROUP BY 1`;
      return {
        people: zScores([...byUser], (r) => r.units, i.threshold).map((x) => ({ ...x.item, z: Math.round(x.z * 10) / 10 })),
        locations: zScores([...byLocation], (r) => r.units, i.threshold).map((x) => ({ ...x.item, z: Math.round(x.z * 10) / 10 })),
        baseline: { peopleMeanUnits: mean(byUser.map((r) => r.units)), peopleStdUnits: std(byUser.map((r) => r.units)) },
      };
    },
  });
}
