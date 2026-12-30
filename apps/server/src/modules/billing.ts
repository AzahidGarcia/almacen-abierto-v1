// Cobro 3PL: cuánto le toca pagar a cada cliente (dueño del inventario) por
// recibir, guardar, surtir y embarcar. Los cargos salen de lo que pasó en el
// almacén (movimientos, pedidos, cajas y fotos diarias de inventario), se
// guardan inmutables y nunca se cobra dos veces la misma actividad.
import { randomUUID } from 'node:crypto';
import type { PendingQuery, Row } from 'postgres';
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { invalid } from '../core/errors.js';
import { registerPeriodic } from '../worker.js';
import type { Services } from './index.js';
import { ownerByCode, warehouseByCode } from './lookup.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
// Conceptos de cobro. Los de la segunda línea son por evento (tarima, caja, línea, tarea):
//   receive_pallet  cada tarima (LPN) recibida
//   receive_case    cajas recibidas: unidades ÷ factor de la caja más chica del artículo (si no tiene caja, no aplica)
//   pick_line       cada línea de pedido surtida (de pedidos embarcados)
//   vas_task        cada tarea de VAS terminada;  vas_unit  cada pieza de VAS terminada
//   kit_unit        cada kit armado;  rma_received  cada RMA con mercancía recibida
//   rtv_order       cada devolución a proveedor embarcada;  disposal_unit  cada pieza destruida
const EVENTS = ['receive_unit', 'putaway_unit', 'pick_unit', 'ship_order', 'pack_container', 'storage_unit_day', 'return_unit',
  'receive_pallet', 'receive_case', 'pick_line', 'vas_task', 'vas_unit', 'kit_unit', 'rma_received', 'rtv_order', 'disposal_unit'] as const;

/** Guarda la foto de inventario de ayer si falta (corre en segundo plano). */
export async function takeStorageSnapshots(services: Services, date?: string) {
  const res = await services.sql`
    INSERT INTO wms.storage_snapshot (org_id, snapshot_date, warehouse_id, owner_id, units, locations)
    SELECT b.org_id, coalesce(${date ?? null}::date, current_date - 1), b.warehouse_id, b.owner_id, sum(b.qty), count(DISTINCT b.location_id)
    FROM wms.inventory_balance b WHERE b.qty > 0 GROUP BY b.org_id, b.warehouse_id, b.owner_id
    ON CONFLICT DO NOTHING RETURNING owner_id`;
  return res.length;
}

export function registerBilling(r: Registry) {
  registerPeriodic('storage-snapshot', 60 * 60_000, (s) => takeStorageSnapshots(s));

  r.command({
    name: 'billing.rate_set',
    description: m('Fija una tarifa para un cliente 3PL desde una fecha. Las tarifas anteriores no cambian lo ya cobrado.'),
    input: z.object({ ownerCode: code, event: z.enum(EVENTS), rate: z.number().min(0), currency: z.string().regex(/^[A-Z]{3}$/).default('MXN'), validFrom: isoDate.optional() }),
    async scope(i, ctx) {
      return { ownerId: (await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode)).id };
    },
    async handler(ctx, i) {
      const owner = await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode);
      const [rate] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.billing_rate (org_id, owner_id, event, rate, currency, valid_from, created_by)
        VALUES (${ctx.orgId}, ${owner.id}, ${i.event}, ${i.rate}, ${i.currency}, ${i.validFrom ?? ctx.tx`current_date`}, ${ctx.actor.id}) RETURNING id`;
      await ctx.audit('billing.rate_set', 'billing_rate', rate!.id, null, i);
      return { id: rate!.id };
    },
  });

  r.command({
    name: 'billing.run',
    description: m('Calcula los cargos de un periodo para un cliente. Se puede correr varias veces: lo ya cobrado no se repite.'),
    input: z.object({ ownerCode: code, warehouseCode: code, from: isoDate, to: isoDate }),
    async scope(i, ctx) {
      // El cobro es por dueño: nadie corre el cobro de un cliente fuera de su alcance.
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id, ownerId: (await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode)).id };
    },
    async handler(ctx, i) {
      if (i.from > i.to) throw invalid(t('La fecha inicial va antes que la final.'));
      const owner = await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode);
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const runId = randomUUID();
      // Tarifa vigente en la fecha de la actividad (la más reciente que ya aplicaba).
      type Frag = PendingQuery<Row[]>;
      const rate = (event: string, dateExpr: Frag) => ctx.tx`
        (SELECT br.rate FROM wms.billing_rate br WHERE br.owner_id = ${owner.id} AND br.event = ${event} AND br.valid_from <= ${dateExpr} ORDER BY br.valid_from DESC, br.created_at DESC LIMIT 1)`;
      const currency = ctx.tx`(SELECT br.currency FROM wms.billing_rate br WHERE br.owner_id = ${owner.id} ORDER BY br.valid_from DESC LIMIT 1)`;
      const insert = (event: string, sourceKind: string, select: Frag) => ctx.tx`
        INSERT INTO wms.billing_charge (org_id, owner_id, warehouse_id, event, source_kind, source_id, activity_date, qty, rate, amount, currency, run_id)
        SELECT ${ctx.orgId}, ${owner.id}, ${w.id}, ${event}, ${sourceKind}, s.source_id, s.d, s.qty, s.rate, round(s.qty * s.rate, 2), coalesce(${currency}, 'MXN'), ${runId}
        FROM (${select}) s WHERE s.rate IS NOT NULL
        ON CONFLICT (owner_id, event, source_kind, source_id) DO NOTHING RETURNING amount`;
      const byMovement = (event: string, types: string[]) => insert(event, 'movement', ctx.tx`
        SELECT m.id::text AS source_id, m.created_at::date AS d, m.qty AS qty, ${rate(event, ctx.tx`m.created_at::date`)} AS rate
        FROM wms.inventory_movement m WHERE m.owner_id = ${owner.id} AND m.warehouse_id = ${w.id} AND m.movement_type = ANY(${types})
          AND m.category = 'operational' AND m.created_at::date BETWEEN ${i.from}::date AND ${i.to}::date`);
      const results: Record<string, number> = {};
      const add = (event: string, rows: readonly Row[]) => {
        results[event] = (results[event] ?? 0) + rows.reduce((s, r) => s + Number(r.amount), 0);
      };
      add('receive_unit', await byMovement('receive_unit', ['receive']));
      add('putaway_unit', await byMovement('putaway_unit', ['putaway']));
      add('pick_unit', await byMovement('pick_unit', ['pick']));
      add('return_unit', await byMovement('return_unit', ['return']));
      add('ship_order', await insert('ship_order', 'order', ctx.tx`
        SELECT o.id::text AS source_id, o.shipped_at::date AS d, 1 AS qty, ${rate('ship_order', ctx.tx`o.shipped_at::date`)} AS rate
        FROM wms.outbound_order o WHERE o.owner_id = ${owner.id} AND o.warehouse_id = ${w.id} AND o.status = 'shipped'
          AND o.shipped_at::date BETWEEN ${i.from}::date AND ${i.to}::date`));
      add('pack_container', await insert('pack_container', 'container', ctx.tx`
        SELECT c.id::text AS source_id, c.created_at::date AS d, 1 AS qty, ${rate('pack_container', ctx.tx`c.created_at::date`)} AS rate
        FROM wms.container c JOIN wms.outbound_order o ON o.id = c.order_id
        WHERE o.owner_id = ${owner.id} AND c.warehouse_id = ${w.id} AND c.status IN ('closed','shipped')
          AND c.created_at::date BETWEEN ${i.from}::date AND ${i.to}::date`));
      add('storage_unit_day', await insert('storage_unit_day', 'snapshot', ctx.tx`
        SELECT (ss.snapshot_date::text || ':' || ss.warehouse_id::text) AS source_id, ss.snapshot_date AS d, ss.units AS qty,
               ${rate('storage_unit_day', ctx.tx`ss.snapshot_date`)} AS rate
        FROM wms.storage_snapshot ss WHERE ss.owner_id = ${owner.id} AND ss.warehouse_id = ${w.id}
          AND ss.snapshot_date BETWEEN ${i.from}::date AND ${i.to}::date`));
      // ---- Cargos por evento ----
      add('receive_pallet', await insert('receive_pallet', 'lpn', ctx.tx`
        SELECT m.to_lpn_id::text AS source_id, min(m.created_at)::date AS d, 1 AS qty, ${rate('receive_pallet', ctx.tx`min(m.created_at)::date`)} AS rate
        FROM wms.inventory_movement m WHERE m.owner_id = ${owner.id} AND m.warehouse_id = ${w.id} AND m.movement_type = 'receive'
          AND m.category = 'operational' AND m.to_lpn_id IS NOT NULL AND m.created_at::date BETWEEN ${i.from}::date AND ${i.to}::date
        GROUP BY m.to_lpn_id`));
      add('receive_case', await insert('receive_case', 'movement', ctx.tx`
        SELECT m.id::text AS source_id, m.created_at::date AS d, ceil(m.qty / u.factor) AS qty, ${rate('receive_case', ctx.tx`m.created_at::date`)} AS rate
        FROM wms.inventory_movement m
        JOIN LATERAL (SELECT min(factor) AS factor FROM wms.item_uom WHERE item_id = m.item_id AND factor > 1) u ON u.factor IS NOT NULL
        WHERE m.owner_id = ${owner.id} AND m.warehouse_id = ${w.id} AND m.movement_type = 'receive' AND m.category = 'operational'
          AND m.created_at::date BETWEEN ${i.from}::date AND ${i.to}::date`));
      add('pick_line', await insert('pick_line', 'order_line', ctx.tx`
        SELECT l.id::text AS source_id, o.shipped_at::date AS d, 1 AS qty, ${rate('pick_line', ctx.tx`o.shipped_at::date`)} AS rate
        FROM wms.order_line l JOIN wms.outbound_order o ON o.id = l.order_id
        WHERE o.owner_id = ${owner.id} AND o.warehouse_id = ${w.id} AND o.status = 'shipped' AND l.picked_qty > 0
          AND o.shipped_at::date BETWEEN ${i.from}::date AND ${i.to}::date`));
      const vasDone = (event: string, qtyExpr: Frag) => insert(event, 'vas_task', ctx.tx`
        SELECT t.id::text AS source_id, t.finished_at::date AS d, ${qtyExpr} AS qty, ${rate(event, ctx.tx`t.finished_at::date`)} AS rate
        FROM wms.vas_task t WHERE t.owner_id = ${owner.id} AND t.warehouse_id = ${w.id} AND t.status = 'done'
          AND t.finished_at::date BETWEEN ${i.from}::date AND ${i.to}::date`);
      add('vas_task', await vasDone('vas_task', ctx.tx`1`));
      add('vas_unit', await vasDone('vas_unit', ctx.tx`t.done_qty`));
      add('kit_unit', await insert('kit_unit', 'movement', ctx.tx`
        SELECT m.id::text AS source_id, m.created_at::date AS d, m.qty AS qty, ${rate('kit_unit', ctx.tx`m.created_at::date`)} AS rate
        FROM wms.inventory_movement m JOIN wms.work_order wo ON wo.id = m.reference_id AND m.reference_kind = 'work_order'
        WHERE m.owner_id = ${owner.id} AND m.warehouse_id = ${w.id} AND m.movement_type = 'kit_produce' AND wo.kind = 'kit'
          AND m.created_at::date BETWEEN ${i.from}::date AND ${i.to}::date`));
      add('rma_received', await insert('rma_received', 'rma', ctx.tx`
        SELECT r.id::text AS source_id, min(rl.created_at)::date AS d, 1 AS qty, ${rate('rma_received', ctx.tx`min(rl.created_at)::date`)} AS rate
        FROM wms.rma r JOIN wms.return_receipt_line rl ON rl.rma_id = r.id
        WHERE r.owner_id = ${owner.id} AND r.warehouse_id = ${w.id}
        GROUP BY r.id HAVING min(rl.created_at)::date BETWEEN ${i.from}::date AND ${i.to}::date`));
      add('rtv_order', await insert('rtv_order', 'rtv', ctx.tx`
        SELECT t.id::text AS source_id, t.shipped_at::date AS d, 1 AS qty, ${rate('rtv_order', ctx.tx`t.shipped_at::date`)} AS rate
        FROM wms.rtv_order t WHERE t.owner_id = ${owner.id} AND t.warehouse_id = ${w.id} AND t.status = 'shipped'
          AND t.shipped_at::date BETWEEN ${i.from}::date AND ${i.to}::date`));
      add('disposal_unit', await insert('disposal_unit', 'disposal', ctx.tx`
        SELECT d.id::text AS source_id, d.created_at::date AS d, d.qty AS qty, ${rate('disposal_unit', ctx.tx`d.created_at::date`)} AS rate
        FROM wms.disposal d WHERE d.owner_id = ${owner.id} AND d.warehouse_id = ${w.id}
          AND d.created_at::date BETWEEN ${i.from}::date AND ${i.to}::date`));
      const total = Object.values(results).reduce((a, b) => a + b, 0);
      await ctx.audit('billing.run', 'billing_run', runId, null, { ...i, total });
      return { runId, newCharges: results, newTotal: Math.round(total * 100) / 100 };
    },
  });

  r.query({
    name: 'view.billing',
    description: m('Resumen de cargos por cliente y concepto en un periodo (para facturar o revisar).'),
    permission: 'billing.run',
    input: z.object({ ownerCode: code.optional(), from: isoDate, to: isoDate }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT o.code AS owner, c.event, c.currency, count(*)::int AS charges, sum(c.qty)::float AS qty, sum(c.amount)::float AS amount
        FROM wms.billing_charge c JOIN wms.owner o ON o.id = c.owner_id
        WHERE c.org_id = ${ctx.orgId} AND c.activity_date BETWEEN ${i.from}::date AND ${i.to}::date
          AND (${i.ownerCode ?? null}::text IS NULL OR o.code = ${i.ownerCode ?? null})
        GROUP BY o.code, c.event, c.currency ORDER BY o.code, c.event`;
    },
  });
}
