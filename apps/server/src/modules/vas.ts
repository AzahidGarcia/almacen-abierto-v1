// Kits y servicios de valor agregado (VAS).
//
// Kits (armado y desarmado):
//   kit.bom_set        lista de materiales del kit (cada cambio es una versión nueva).
//   kit.order_create   orden de trabajo: armar (kit) o desarmar (dekit) N kits en una estación.
//   kit.stage          llevar componentes a la estación; quedan "retenidos" para que ningún pedido los tome.
//   kit.unstage        regresar componentes de la estación (corrige un error o sobrante).
//   kit.build          consume componentes y produce el kit (dos movimientos inmutables por pieza).
//   kit.unbuild        desarma: consume el kit y produce sus componentes.
//   kit.order_cancel   cancela a medias: regresa lo que quedó en la estación sin consumir.
//
// VAS en pedidos (etiquetar, re-etiquetar, envolver para regalo, ensamble ligero):
//   vas.instruction_add crea la tarea ligada al pedido o a una línea.
//   vas.task_start / vas.task_complete / vas.task_cancel.
//   Mientras un pedido tenga tareas de VAS abiertas, su empaque no se puede cerrar
//   (ver assertVasDoneForContainer y vasPackCloseGuard al final de este archivo).
import { z } from 'zod';
import type { CommandExtension, Registry } from '../core/registry.js';
import { defineSetting, resolveSetting } from '../core/config.js';
import { conflict, invalid, missing } from '../core/errors.js';
import { applyMovement, type StockStatus } from '../core/inventory.js';
import type { CommandContext } from '../core/types.js';
import type { Db } from '../db/client.js';
import { defaultOwner, ensureLot, itemByCode, locationByCode, ownerByCode, warehouseByCode } from './lookup.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const reasonText = z.string().trim().min(3).max(300);
const qtySchema = z.coerce.number().positive();
export const VAS_KINDS = ['label', 'relabel', 'gift_wrap', 'light_assembly', 'recondition', 'other'] as const;
export type VasKind = (typeof VAS_KINDS)[number];

// ---------------------------------------------------------------------
// Ajustes
// ---------------------------------------------------------------------

export const KIT_ALLOW_SHORTAGE = defineSetting({
  key: 'kit.allow_create_with_shortage',
  label: m('Crear órdenes de armado con faltantes'),
  description: m('Si está activo, una orden de armado se crea aunque hoy no alcancen los componentes (se avisa). Si no, se rechaza con la lista de faltantes.'),
  default: false,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'owner'],
});

const defaultInstruction = z.object({
  kind: z.enum(VAS_KINDS),
  instructions: z.string().trim().min(3).max(500),
  // true = una tarea por línea del pedido (por pieza); false = una tarea por pedido.
  perLine: z.boolean().default(true),
});

export const VAS_ORDER_DEFAULTS = defineSetting<z.infer<typeof defaultInstruction>[]>({
  key: 'vas.order_defaults',
  label: m('VAS de cada pedido'),
  description: m('Servicios que se agregan a todos los pedidos del cliente (por ejemplo, etiquetar con precio). Se aplican con vas.apply_defaults o al cerrar el empaque.'),
  default: [],
  schema: z.array(defaultInstruction).max(20) as never,
  scopes: ['org', 'warehouse', 'owner'],
});

// ---------------------------------------------------------------------
// Tareas de VAS (también las usa returns.ts para reacondicionar)
// ---------------------------------------------------------------------

export async function createVasTask(ctx: CommandContext, p: {
  warehouseId: string; ownerId: string; kind: VasKind; instructions: string; qty: number;
  orderId?: string | null; orderLineId?: string | null; itemId?: string | null; lotId?: string | null; serial?: string | null;
  locationId?: string | null; referenceKind?: string | null; referenceId?: string | null;
}): Promise<string> {
  const [t] = await ctx.tx<{ id: string }[]>`
    INSERT INTO wms.vas_task (org_id, warehouse_id, owner_id, kind, instructions, order_id, order_line_id, reference_kind, reference_id,
                              item_id, lot_id, serial, location_id, qty, created_by, updated_by)
    VALUES (${ctx.orgId}, ${p.warehouseId}, ${p.ownerId}, ${p.kind}, ${p.instructions}, ${p.orderId ?? null}, ${p.orderLineId ?? null},
            ${p.referenceKind ?? null}, ${p.referenceId ?? null}, ${p.itemId ?? null}, ${p.lotId ?? null}, ${p.serial ?? null},
            ${p.locationId ?? null}, ${p.qty}, ${ctx.actor.id}, ${ctx.actor.id})
    RETURNING id`;
  await ctx.emit('vas.task_created', { taskId: t!.id, kind: p.kind, orderId: p.orderId ?? null, qty: p.qty });
  return t!.id;
}

/** Tareas de VAS abiertas de un pedido. Vacío = el pedido se puede empacar. */
export async function pendingVasForOrder(db: Db, orderId: string) {
  return db<{ id: string; kind: string; instructions: string; qty: number; done_qty: number; status: string }[]>`
    SELECT id, kind, instructions, qty::float, done_qty::float, status FROM wms.vas_task
    WHERE order_id = ${orderId} AND status IN ('open','in_progress') ORDER BY created_at`;
}

/** Agrega al pedido las instrucciones por defecto de su cliente (si no se habían agregado). */
export async function applyVasDefaults(ctx: CommandContext, orderId: string) {
  const [o] = await ctx.tx<{ id: string; warehouse_id: string; owner_id: string; status: string }[]>`
    SELECT id, warehouse_id, owner_id, status FROM wms.outbound_order WHERE id = ${orderId} AND org_id = ${ctx.orgId}`;
  if (!o) throw missing(t('No encontré el pedido.'));
  const defaults = (await resolveSetting<z.infer<typeof defaultInstruction>[]>(ctx.tx, ctx.orgId, VAS_ORDER_DEFAULTS.key,
    { warehouseId: o.warehouse_id, ownerId: o.owner_id })).value;
  let created = 0;
  for (const d of defaults) {
    // Si ya existe una tarea de ese tipo con la misma instrucción (aunque esté terminada), no se repite.
    const [exists] = await ctx.tx<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.vas_task
      WHERE order_id = ${o.id} AND kind = ${d.kind} AND instructions = ${d.instructions}`;
    if (exists!.n > 0) continue;
    if (d.perLine) {
      const lines = await ctx.tx<{ id: string; item_id: string; qty: number }[]>`
        SELECT id, item_id, (qty - short_qty)::float AS qty FROM wms.order_line WHERE order_id = ${o.id} AND qty > short_qty ORDER BY line_no`;
      for (const l of lines) {
        await createVasTask(ctx, { warehouseId: o.warehouse_id, ownerId: o.owner_id, kind: d.kind, instructions: d.instructions, qty: l.qty, orderId: o.id, orderLineId: l.id, itemId: l.item_id });
        created += 1;
      }
    } else {
      await createVasTask(ctx, { warehouseId: o.warehouse_id, ownerId: o.owner_id, kind: d.kind, instructions: d.instructions, qty: 1, orderId: o.id });
      created += 1;
    }
  }
  return created;
}

/**
 * Bloqueo de empaque: lanza error si el pedido tiene VAS sin terminar.
 * Primero agrega los VAS por defecto del cliente, para que no se escapen.
 */
export async function assertVasDoneForOrder(ctx: CommandContext, orderId: string) {
  await applyVasDefaults(ctx, orderId);
  const pending = await pendingVasForOrder(ctx.tx, orderId);
  if (pending.length) {
    const list = pending.map((t) => `${t.kind} (${t.done_qty}/${t.qty})`).join(', ');
    throw conflict(t('El pedido tiene servicios de valor agregado sin terminar: {list}. Termínalos antes de cerrar la caja.', { list }), { pendingVas: pending });
  }
}

/** Igual que assertVasDoneForOrder, a partir de la caja que se quiere cerrar. */
export async function assertVasDoneForContainer(ctx: CommandContext, containerId: string) {
  const [c] = await ctx.tx<{ order_id: string }[]>`SELECT order_id FROM wms.container WHERE id = ${containerId} AND org_id = ${ctx.orgId}`;
  if (!c) throw missing(t('No encontré la caja.'));
  await assertVasDoneForOrder(ctx, c.order_id);
}

/**
 * Gancho alterno para conectar el bloqueo a otro cierre de caja (por ejemplo
 * en una personalización local). El núcleo ya llama assertVasDoneForContainer
 * al inicio de pack.close (outbound.ts); no conectes los dos a la vez.
 */
export const vasPackCloseGuard: CommandExtension<{ containerId: string }> = {
  layer: 'plugin',
  async before(ctx, input) {
    await assertVasDoneForContainer(ctx, input.containerId);
  },
};

// ---------------------------------------------------------------------
// Kits: carga de registros
// ---------------------------------------------------------------------

interface WorkOrderRow {
  id: string; warehouse_id: string; owner_id: string; wo_number: string; kind: 'kit' | 'dekit'; kit_item_id: string; bom_id: string;
  station_location_id: string; qty_planned: number; qty_done: number; status: string;
}

async function loadWorkOrder(ctx: CommandContext, id: string, lock = true): Promise<WorkOrderRow> {
  const rows = lock
    ? await ctx.tx<WorkOrderRow[]>`SELECT id, warehouse_id, owner_id, wo_number, kind, kit_item_id, bom_id, station_location_id,
                                   qty_planned::float, qty_done::float, status FROM wms.work_order WHERE id = ${id} AND org_id = ${ctx.orgId} FOR UPDATE`
    : await ctx.tx<WorkOrderRow[]>`SELECT id, warehouse_id, owner_id, wo_number, kind, kit_item_id, bom_id, station_location_id,
                                   qty_planned::float, qty_done::float, status FROM wms.work_order WHERE id = ${id} AND org_id = ${ctx.orgId}`;
  if (!rows[0]) throw missing(t('No encontré la orden de trabajo.'));
  return rows[0];
}

function assertWorkable(wo: WorkOrderRow) {
  if (wo.status === 'done' || wo.status === 'cancelled') throw conflict(wo.status === 'done' ? t('La orden {number} ya está terminada.', { number: wo.wo_number }) : t('La orden {number} ya está cancelada.', { number: wo.wo_number }));
}

/** Para la terminal de mano: la orden se identifica por su número (se escanea de la hoja de trabajo). */
const woRef = { workOrderId: z.string().uuid().optional(), warehouseCode: code.optional(), woNumber: code.optional() };

async function resolveWorkOrderId(ctx: CommandContext, i: { workOrderId?: string; warehouseCode?: string; woNumber?: string }) {
  if (i.workOrderId) return i.workOrderId;
  if (!i.warehouseCode || !i.woNumber) throw invalid(t('Indica la orden de trabajo (su id, o el almacén y su número).'));
  const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
  const [wo] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.work_order WHERE org_id = ${ctx.orgId} AND warehouse_id = ${w.id} AND wo_number = ${i.woNumber}`;
  if (!wo) throw missing(t('No encontré la orden de trabajo "{woNumber}".', { woNumber: i.woNumber }));
  return wo.id;
}

/** Saldo retenido en la estación por artículo, de los lotes que no están retenidos por calidad. */
async function stationStock(ctx: CommandContext, wo: WorkOrderRow, itemId: string, status: StockStatus) {
  return ctx.tx<{ lot_id: string | null; serial: string | null; qty: number; lot_on_hold: boolean; lot_code: string | null }[]>`
    SELECT b.lot_id, b.serial, (b.qty - b.allocated_qty)::float AS qty, coalesce(lot.on_hold, false) AS lot_on_hold, lot.lot_code
    FROM wms.inventory_balance b LEFT JOIN wms.lot lot ON lot.id = b.lot_id
    WHERE b.location_id = ${wo.station_location_id} AND b.item_id = ${itemId} AND b.owner_id = ${wo.owner_id} AND b.status = ${status}
      AND b.qty - b.allocated_qty > 0 AND b.lpn_id IS NULL
    ORDER BY lot.expiry_date NULLS LAST, lot.created_at NULLS LAST, b.serial NULLS LAST`;
}

async function refreshWorkOrder(ctx: CommandContext, woId: string) {
  await ctx.tx`UPDATE wms.work_order SET
      status = CASE WHEN qty_done >= qty_planned THEN 'done' ELSE 'in_progress' END,
      finished_at = CASE WHEN qty_done >= qty_planned THEN now() ELSE NULL END
    WHERE id = ${woId} AND status IN ('open','in_progress')`;
}

// ---------------------------------------------------------------------
// Comandos
// ---------------------------------------------------------------------

export function registerVas(r: Registry) {
  // ---------------- Lista de materiales ----------------
  r.command({
    name: 'kit.bom_set',
    description: m('Define la lista de materiales de un kit. Si ya tenía una, se archiva y esta queda como versión nueva.'),
    input: z.object({
      kitSku: code, ownerCode: code.optional(), note: z.string().trim().max(300).optional(),
      components: z.array(z.object({ sku: code, qty: qtySchema })).min(1).max(200),
    }),
    async scope(i, ctx) {
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : await defaultOwner(ctx.tx, ctx.orgId);
      return { ownerId: owner.id };
    },
    async handler(ctx, i) {
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : await defaultOwner(ctx.tx, ctx.orgId);
      const kit = await itemByCode(ctx.tx, ctx.orgId, i.kitSku, owner.id);
      if (kit.serial_controlled) throw invalid(t('Un kit controlado por serie no está soportado todavía: quita la serie al kit o captura las series de sus componentes.'));
      const seen = new Set<string>();
      const comps: { id: string; qty: number; sku: string }[] = [];
      for (const c of i.components) {
        const item = await itemByCode(ctx.tx, ctx.orgId, c.sku, owner.id);
        if (item.id === kit.id) throw invalid(t('Un kit no puede llevarse a sí mismo como componente.'));
        if (seen.has(item.id)) throw invalid(t('{sku} aparece dos veces: junta las cantidades en una sola línea.', { sku: item.sku }));
        if (item.serial_controlled && !Number.isInteger(c.qty)) throw invalid(t('{sku} lleva serie: su cantidad por kit debe ser entera.', { sku: item.sku }));
        seen.add(item.id);
        comps.push({ id: item.id, qty: c.qty, sku: item.sku });
      }
      // ¿El kit es componente de alguno de sus propios componentes? (ciclo)
      const [cycle] = await ctx.tx<{ n: number }[]>`
        SELECT count(*)::int AS n FROM wms.kit_bom b JOIN wms.kit_bom_line l ON l.bom_id = b.id
        WHERE b.archived_at IS NULL AND b.kit_item_id = ANY(${comps.map((c) => c.id)}) AND l.component_item_id = ${kit.id}`;
      if (cycle!.n > 0) throw invalid(t('Ese kit ya es componente de uno de sus componentes: se formaría un ciclo.'));
      const [prev] = await ctx.tx<{ id: string; version: number }[]>`
        SELECT id, version FROM wms.kit_bom WHERE kit_item_id = ${kit.id} AND archived_at IS NULL FOR UPDATE`;
      if (prev) await ctx.tx`UPDATE wms.kit_bom SET archived_at = now() WHERE id = ${prev.id}`;
      const [maxV] = await ctx.tx<{ v: number }[]>`SELECT coalesce(max(version), 0)::int AS v FROM wms.kit_bom WHERE kit_item_id = ${kit.id}`;
      const [bom] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.kit_bom (org_id, owner_id, kit_item_id, version, note, created_by)
        VALUES (${ctx.orgId}, ${owner.id}, ${kit.id}, ${maxV!.v + 1}, ${i.note ?? null}, ${ctx.actor.id}) RETURNING id`;
      for (const c of comps) {
        await ctx.tx`INSERT INTO wms.kit_bom_line (org_id, bom_id, component_item_id, qty_per) VALUES (${ctx.orgId}, ${bom!.id}, ${c.id}, ${c.qty})`;
      }
      await ctx.audit('kit.bom_set', 'kit_bom', bom!.id, prev ? { version: prev.version } : null, { ...i, version: maxV!.v + 1 });
      return { bomId: bom!.id, version: maxV!.v + 1 };
    },
  });

  // ---------------- Órdenes de trabajo ----------------
  r.command({
    name: 'kit.order_create',
    description: m('Crea una orden de armado (kit) o desarmado (dekit) en una estación. Al armar, revisa que alcancen los componentes y lista los faltantes.'),
    input: z.object({
      warehouseCode: code, kitSku: code, ownerCode: code.optional(), qty: qtySchema, stationLocationCode: code,
      kind: z.enum(['kit', 'dekit']).default('kit'), woNumber: code.optional(),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : await defaultOwner(ctx.tx, ctx.orgId);
      const kit = await itemByCode(ctx.tx, ctx.orgId, i.kitSku, owner.id);
      const station = await locationByCode(ctx.tx, w.id, i.stationLocationCode);
      if (!Number.isInteger(i.qty)) throw invalid(t('Los kits se arman o desarman en piezas enteras.'));
      const [bom] = await ctx.tx<{ id: string; version: number }[]>`SELECT id, version FROM wms.kit_bom WHERE kit_item_id = ${kit.id} AND archived_at IS NULL`;
      if (!bom) throw invalid(t('{sku} no tiene lista de materiales: defínela con kit.bom_set.', { sku: kit.sku }));
      const comps = await ctx.tx<{ item_id: string; qty_per: number; sku: string }[]>`
        SELECT l.component_item_id AS item_id, l.qty_per::float, it.sku FROM wms.kit_bom_line l JOIN wms.item it ON it.id = l.component_item_id
        WHERE l.bom_id = ${bom.id} ORDER BY it.sku`;

      // Faltantes: compara lo requerido contra lo disponible y libre (sin lotes retenidos).
      const shortages: { sku: string; required: number; available: number }[] = [];
      if (i.kind === 'kit') {
        for (const c of comps) {
          const [a] = await ctx.tx<{ q: number }[]>`
            SELECT coalesce(sum(b.qty - b.allocated_qty), 0)::float AS q FROM wms.inventory_balance b LEFT JOIN wms.lot lot ON lot.id = b.lot_id
            WHERE b.warehouse_id = ${w.id} AND b.item_id = ${c.item_id} AND b.owner_id = ${owner.id} AND b.status = 'available'
              AND coalesce(lot.on_hold, false) = false`;
          const required = c.qty_per * i.qty;
          if (a!.q < required) shortages.push({ sku: c.sku, required, available: a!.q });
        }
        if (shortages.length) {
          const allow = (await resolveSetting<boolean>(ctx.tx, ctx.orgId, KIT_ALLOW_SHORTAGE.key, { warehouseId: w.id, ownerId: owner.id })).value;
          if (!allow) {
            const list = shortages.map((s) => t('{sku} (se necesitan {required}, hay {available})', s)).join(', ');
            throw conflict(t('Faltan componentes para armar {qty} de {sku}: {list}.', { qty: i.qty, sku: kit.sku, list }), { shortages });
          }
        }
      }
      let number = i.woNumber;
      if (!number) {
        const [seq] = await ctx.tx<{ n: number }[]>`SELECT nextval('wms.work_order_number_seq')::int AS n`;
        number = `${i.kind === 'kit' ? 'ARM' : 'DES'}-${String(seq!.n).padStart(6, '0')}`;
      }
      const [wo] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.work_order (org_id, warehouse_id, owner_id, wo_number, kind, kit_item_id, bom_id, station_location_id, qty_planned, created_by, updated_by)
        VALUES (${ctx.orgId}, ${w.id}, ${owner.id}, ${number}, ${i.kind}, ${kit.id}, ${bom.id}, ${station.id}, ${i.qty}, ${ctx.actor.id}, ${ctx.actor.id})
        RETURNING id`;
      for (const c of comps) {
        await ctx.tx`INSERT INTO wms.work_order_component (org_id, work_order_id, item_id, qty_per, required_qty)
                     VALUES (${ctx.orgId}, ${wo!.id}, ${c.item_id}, ${c.qty_per}, ${c.qty_per * i.qty})`;
      }
      await ctx.audit('kit.order_create', 'work_order', wo!.id, null, { ...i, woNumber: number, bomVersion: bom.version, shortages });
      await ctx.emit('kit.order_created', { workOrderId: wo!.id, woNumber: number, kind: i.kind, kitSku: kit.sku, qty: i.qty });
      return { workOrderId: wo!.id, woNumber: number, bomVersion: bom.version, shortages };
    },
  });

  r.command({
    name: 'kit.stage',
    description: m('Lleva un componente a la estación de armado. Queda retenido (no se asigna a pedidos). No acepta lotes retenidos por calidad.'),
    input: z.object({ ...woRef, fromLocationCode: code, sku: code, qty: qtySchema, lotCode: code.optional(), serial: code.optional() }),
    async scope(i, ctx) {
      return { warehouseId: (await loadWorkOrder(ctx, await resolveWorkOrderId(ctx, i), false)).warehouse_id };
    },
    async handler(ctx, i) {
      const wo = await loadWorkOrder(ctx, await resolveWorkOrderId(ctx, i));
      assertWorkable(wo);
      if (wo.kind !== 'kit') throw invalid(t('En un desarmado no se llevan componentes: se desarma el kit con kit.unbuild.'));
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku, wo.owner_id);
      const [comp] = await ctx.tx<{ id: string; required_qty: number; staged_qty: number; consumed_qty: number; returned_qty: number }[]>`
        SELECT id, required_qty::float, staged_qty::float, consumed_qty::float, returned_qty::float FROM wms.work_order_component
        WHERE work_order_id = ${wo.id} AND item_id = ${item.id} FOR UPDATE`;
      if (!comp) throw invalid(t('{sku} no es componente de la orden {wo_number}.', { sku: item.sku, wo_number: wo.wo_number }));
      const units = i.qty * item.factor;
      // Lo que falta llevar = requerido para lo que no se ha armado − lo que ya está en la estación.
      const atStation = comp.staged_qty - comp.consumed_qty - comp.returned_qty;
      const stillNeeded = comp.required_qty - comp.consumed_qty - atStation;
      if (units > stillNeeded) throw invalid(t('De {sku} solo faltan {stillNeeded} en la estación para esta orden.', { sku: item.sku, stillNeeded: Math.max(stillNeeded, 0) }));
      const lot = i.lotCode ? await ensureLot(ctx.tx, ctx.orgId, item.id, i.lotCode) : null;
      if (lot?.on_hold) throw conflict(t('El lote {lotCode} de {sku} está retenido: no se puede usar en un kit. Toma otro lote.', { lotCode: i.lotCode, sku: item.sku }));
      const from = await locationByCode(ctx.tx, wo.warehouse_id, i.fromLocationCode);
      const movementId = await applyMovement(ctx, {
        type: 'move', itemId: item.id, ownerId: wo.owner_id, lotId: lot?.id ?? null, serial: i.serial ?? null,
        from: { locationId: from.id }, to: { locationId: wo.station_location_id, status: 'hold' }, qty: units,
        reference: { kind: 'work_order', id: wo.id }, note: t('Componente para {wo_number}', { wo_number: wo.wo_number }),
      });
      await ctx.tx`UPDATE wms.work_order_component SET staged_qty = staged_qty + ${units} WHERE id = ${comp.id}`;
      await ctx.tx`UPDATE wms.work_order SET status = 'in_progress' WHERE id = ${wo.id} AND status = 'open'`;
      return { movementId, atStation: atStation + units };
    },
  });

  r.command({
    name: 'kit.unstage',
    description: m('Regresa un componente de la estación a una ubicación, disponible otra vez (corrige un componente equivocado o sobrante).'),
    input: z.object({ workOrderId: z.string().uuid(), sku: code, qty: qtySchema, toLocationCode: code, lotCode: code.optional(), serial: code.optional(), reason: reasonText }),
    async scope(i, ctx) {
      return { warehouseId: (await loadWorkOrder(ctx, i.workOrderId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const wo = await loadWorkOrder(ctx, i.workOrderId);
      assertWorkable(wo);
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku, wo.owner_id);
      const units = i.qty * item.factor;
      const [comp] = await ctx.tx<{ id: string; staged_qty: number; consumed_qty: number; returned_qty: number }[]>`
        SELECT id, staged_qty::float, consumed_qty::float, returned_qty::float FROM wms.work_order_component
        WHERE work_order_id = ${wo.id} AND item_id = ${item.id} FOR UPDATE`;
      if (!comp) throw invalid(t('{sku} no es componente de la orden {wo_number}.', { sku: item.sku, wo_number: wo.wo_number }));
      const atStation = comp.staged_qty - comp.consumed_qty - comp.returned_qty;
      if (units > atStation) throw invalid(t('En la estación solo hay {atStation} de {sku} de esta orden.', { atStation, sku: item.sku }));
      const lot = i.lotCode ? await ensureLot(ctx.tx, ctx.orgId, item.id, i.lotCode) : null;
      const to = await locationByCode(ctx.tx, wo.warehouse_id, i.toLocationCode);
      const movementId = await applyMovement(ctx, {
        type: 'move', itemId: item.id, ownerId: wo.owner_id, lotId: lot?.id ?? null, serial: i.serial ?? null,
        from: { locationId: wo.station_location_id, status: 'hold' }, to: { locationId: to.id, status: 'available' }, qty: units,
        reference: { kind: 'work_order', id: wo.id }, note: t('Regreso de componente de {wo_number}: {reason}', { wo_number: wo.wo_number, reason: i.reason }),
      });
      await ctx.tx`UPDATE wms.work_order_component SET returned_qty = returned_qty + ${units} WHERE id = ${comp.id}`;
      return { movementId };
    },
  });

  r.command({
    name: 'kit.build',
    description: m('Arma kits: consume de la estación los componentes de la lista de materiales y produce el kit. Cada consumo y cada producción es un movimiento inmutable.'),
    input: z.object({ ...woRef, qty: qtySchema, kitLotCode: code.optional(), kitExpiryDate: isoDate.optional() }),
    async scope(i, ctx) {
      return { warehouseId: (await loadWorkOrder(ctx, await resolveWorkOrderId(ctx, i), false)).warehouse_id };
    },
    async handler(ctx, i) {
      const wo = await loadWorkOrder(ctx, await resolveWorkOrderId(ctx, i));
      assertWorkable(wo);
      if (wo.kind !== 'kit') throw invalid(t('Esta es una orden de desarmado: usa kit.unbuild.'));
      if (!Number.isInteger(i.qty)) throw invalid(t('Los kits se arman en piezas enteras.'));
      if (wo.qty_done + i.qty > wo.qty_planned) throw invalid(t('La orden {wo_number} es de {qty_planned} kits y ya se armaron {qty_done}.', { wo_number: wo.wo_number, qty_planned: wo.qty_planned, qty_done: wo.qty_done }));
      const kit = await ctx.tx<{ sku: string; lot_controlled: boolean }[]>`SELECT sku, lot_controlled FROM wms.item WHERE id = ${wo.kit_item_id}`;
      if (kit[0]!.lot_controlled && !i.kitLotCode) throw invalid(t('El kit {sku} se controla por lote: captura el lote del kit.', { sku: kit[0]!.sku }));
      const comps = await ctx.tx<{ id: string; item_id: string; qty_per: number; sku: string }[]>`
        SELECT c.id, c.item_id, c.qty_per::float, it.sku FROM wms.work_order_component c JOIN wms.item it ON it.id = c.item_id
        WHERE c.work_order_id = ${wo.id} ORDER BY it.sku FOR UPDATE OF c`;

      // Primero revisamos que alcance todo (así no se consume a medias).
      const plan: { comp: (typeof comps)[number]; takes: { lot_id: string | null; serial: string | null; qty: number }[] }[] = [];
      const problems: string[] = [];
      for (const c of comps) {
        const need = c.qty_per * i.qty;
        const stock = await stationStock(ctx, wo, c.item_id, 'hold');
        const usable = stock.filter((s) => !s.lot_on_hold);
        const held = stock.filter((s) => s.lot_on_hold).reduce((t, s) => t + s.qty, 0);
        const have = usable.reduce((t, s) => t + s.qty, 0);
        if (have < need) {
          problems.push(held > 0 ? t('{sku}: se necesitan {need} y en la estación hay {have} (más {held} de un lote retenido que no se puede usar)', { sku: c.sku, need, have, held }) : t('{sku}: se necesitan {need} y en la estación hay {have}', { sku: c.sku, need, have }));
          continue;
        }
        let left = need;
        const takes: { lot_id: string | null; serial: string | null; qty: number }[] = [];
        for (const s of usable) {
          if (left <= 0) break;
          const take = Math.min(left, s.qty);
          takes.push({ lot_id: s.lot_id, serial: s.serial, qty: take });
          left -= take;
        }
        plan.push({ comp: c, takes });
      }
      if (problems.length) throw conflict(t('No se puede armar: {problems}.', { problems: problems.join('; ') }), { problems });

      // Consumo de componentes.
      for (const p of plan) {
        for (const taskRow of p.takes) {
          await applyMovement(ctx, {
            type: 'kit_consume', itemId: p.comp.item_id, ownerId: wo.owner_id, lotId: taskRow.lot_id, serial: taskRow.serial,
            from: { locationId: wo.station_location_id, status: 'hold' }, to: null, qty: taskRow.qty,
            reference: { kind: 'work_order', id: wo.id }, note: t('Armado {wo_number}', { wo_number: wo.wo_number }),
          });
        }
        await ctx.tx`UPDATE wms.work_order_component SET consumed_qty = consumed_qty + ${p.comp.qty_per * i.qty} WHERE id = ${p.comp.id}`;
      }
      // Producción del kit, disponible en la estación (de ahí se acomoda).
      const kitLot = i.kitLotCode ? await ensureLot(ctx.tx, ctx.orgId, wo.kit_item_id, i.kitLotCode, i.kitExpiryDate) : null;
      const movementId = await applyMovement(ctx, {
        type: 'kit_produce', itemId: wo.kit_item_id, ownerId: wo.owner_id, lotId: kitLot?.id ?? null,
        to: { locationId: wo.station_location_id, status: 'available' }, qty: i.qty,
        reference: { kind: 'work_order', id: wo.id }, note: t('Armado {wo_number}', { wo_number: wo.wo_number }),
      });
      await ctx.tx`UPDATE wms.work_order SET qty_done = qty_done + ${i.qty}, updated_by = ${ctx.actor.id} WHERE id = ${wo.id}`;
      await refreshWorkOrder(ctx, wo.id);
      await ctx.emit('kit.built', { workOrderId: wo.id, woNumber: wo.wo_number, kitSku: kit[0]!.sku, qty: i.qty, movementId });
      return { movementId, built: wo.qty_done + i.qty, planned: wo.qty_planned };
    },
  });

  r.command({
    name: 'kit.unbuild',
    description: m('Desarma kits: consume el kit de su ubicación y produce sus componentes disponibles en la estación.'),
    input: z.object({
      ...woRef, fromLocationCode: code, qty: qtySchema, kitLotCode: code.optional(),
      // Lote de cada componente que se controla por lote (no se puede adivinar).
      componentLots: z.array(z.object({ sku: code, lotCode: code, expiryDate: isoDate.optional() })).default([]),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await loadWorkOrder(ctx, await resolveWorkOrderId(ctx, i), false)).warehouse_id };
    },
    async handler(ctx, i) {
      const wo = await loadWorkOrder(ctx, await resolveWorkOrderId(ctx, i));
      assertWorkable(wo);
      if (wo.kind !== 'dekit') throw invalid(t('Esta es una orden de armado: usa kit.build.'));
      if (!Number.isInteger(i.qty)) throw invalid(t('Los kits se desarman en piezas enteras.'));
      if (wo.qty_done + i.qty > wo.qty_planned) throw invalid(t('La orden {wo_number} es de {qty_planned} kits y ya se desarmaron {qty_done}.', { wo_number: wo.wo_number, qty_planned: wo.qty_planned, qty_done: wo.qty_done }));
      const from = await locationByCode(ctx.tx, wo.warehouse_id, i.fromLocationCode);
      const kitLot = i.kitLotCode ? await ensureLot(ctx.tx, ctx.orgId, wo.kit_item_id, i.kitLotCode) : null;
      const comps = await ctx.tx<{ id: string; item_id: string; qty_per: number; sku: string; lot_controlled: boolean }[]>`
        SELECT c.id, c.item_id, c.qty_per::float, it.sku, it.lot_controlled FROM wms.work_order_component c JOIN wms.item it ON it.id = c.item_id
        WHERE c.work_order_id = ${wo.id} ORDER BY it.sku FOR UPDATE OF c`;
      for (const c of comps) {
        if (c.lot_controlled && !i.componentLots.some((l) => l.sku === c.sku)) throw invalid(t('{sku} se controla por lote: indica el lote del componente.', { sku: c.sku }));
      }
      const movementId = await applyMovement(ctx, {
        type: 'kit_consume', itemId: wo.kit_item_id, ownerId: wo.owner_id, lotId: kitLot?.id ?? null,
        from: { locationId: from.id }, to: null, qty: i.qty, reference: { kind: 'work_order', id: wo.id }, note: t('Desarmado {wo_number}', { wo_number: wo.wo_number }),
      });
      for (const c of comps) {
        const cl = i.componentLots.find((l) => l.sku === c.sku);
        const lot = cl ? await ensureLot(ctx.tx, ctx.orgId, c.item_id, cl.lotCode, cl.expiryDate) : null;
        await applyMovement(ctx, {
          type: 'kit_produce', itemId: c.item_id, ownerId: wo.owner_id, lotId: lot?.id ?? null,
          to: { locationId: wo.station_location_id, status: 'available' }, qty: c.qty_per * i.qty,
          reference: { kind: 'work_order', id: wo.id }, note: t('Desarmado {wo_number}', { wo_number: wo.wo_number }),
        });
        await ctx.tx`UPDATE wms.work_order_component SET consumed_qty = consumed_qty + ${c.qty_per * i.qty} WHERE id = ${c.id}`;
      }
      await ctx.tx`UPDATE wms.work_order SET qty_done = qty_done + ${i.qty}, updated_by = ${ctx.actor.id} WHERE id = ${wo.id}`;
      await refreshWorkOrder(ctx, wo.id);
      await ctx.emit('kit.unbuilt', { workOrderId: wo.id, woNumber: wo.wo_number, qty: i.qty, movementId });
      return { movementId, done: wo.qty_done + i.qty, planned: wo.qty_planned };
    },
  });

  r.command({
    name: 'kit.order_cancel',
    description: m('Cancela una orden de armado aunque esté a medias: lo armado se queda, y los componentes que quedaron en la estación vuelven a disponible.'),
    input: z.object({ workOrderId: z.string().uuid(), reason: reasonText, returnToLocationCode: code.optional() }),
    async scope(i, ctx) {
      return { warehouseId: (await loadWorkOrder(ctx, i.workOrderId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const wo = await loadWorkOrder(ctx, i.workOrderId);
      assertWorkable(wo);
      const toId = i.returnToLocationCode ? (await locationByCode(ctx.tx, wo.warehouse_id, i.returnToLocationCode)).id : wo.station_location_id;
      const comps = await ctx.tx<{ id: string; item_id: string; staged_qty: number; consumed_qty: number; returned_qty: number }[]>`
        SELECT id, item_id, staged_qty::float, consumed_qty::float, returned_qty::float FROM wms.work_order_component
        WHERE work_order_id = ${wo.id} FOR UPDATE`;
      const returned: { itemId: string; qty: number }[] = [];
      for (const c of comps) {
        let left = c.staged_qty - c.consumed_qty - c.returned_qty;
        if (left <= 0) continue;
        // Regresa por lote/serie lo que haya en la estación retenido para esta orden.
        for (const s of await stationStock(ctx, wo, c.item_id, 'hold')) {
          if (left <= 0) break;
          const take = Math.min(left, s.qty);
          await applyMovement(ctx, {
            type: toId === wo.station_location_id ? 'status' : 'move', itemId: c.item_id, ownerId: wo.owner_id, lotId: s.lot_id, serial: s.serial,
            from: { locationId: wo.station_location_id, status: 'hold' }, to: { locationId: toId, status: 'available' }, qty: take,
            reference: { kind: 'work_order', id: wo.id }, note: t('Cancelación de {wo_number}: {reason}', { wo_number: wo.wo_number, reason: i.reason }),
          });
          left -= take;
        }
        const qty = c.staged_qty - c.consumed_qty - c.returned_qty - left;
        await ctx.tx`UPDATE wms.work_order_component SET returned_qty = returned_qty + ${qty} WHERE id = ${c.id}`;
        returned.push({ itemId: c.item_id, qty });
      }
      await ctx.tx`UPDATE wms.work_order SET status = 'cancelled', cancel_reason = ${i.reason}, finished_at = now(), updated_by = ${ctx.actor.id} WHERE id = ${wo.id}`;
      await ctx.audit('kit.order_cancel', 'work_order', wo.id, null, { ...i, returned, built: wo.qty_done });
      await ctx.emit('kit.order_cancelled', { workOrderId: wo.id, woNumber: wo.wo_number, built: wo.qty_done, returned });
      return { workOrderId: wo.id, built: wo.qty_done, returned };
    },
  });

  // ---------------- VAS en pedidos ----------------
  r.command({
    name: 'vas.instruction_add',
    description: m('Agrega un servicio de valor agregado a un pedido o a una de sus líneas (etiquetar, re-etiquetar, envolver para regalo, ensamble ligero). Bloquea el empaque hasta terminarlo.'),
    input: z.object({
      orderId: z.string().uuid(), lineNo: z.coerce.number().int().positive().optional(),
      kind: z.enum(VAS_KINDS).refine((k) => k !== 'recondition', m('El reacondicionado sale de la inspección de devoluciones.')),
      instructions: z.string().trim().min(3).max(500), qty: qtySchema.optional(),
    }),
    async scope(i, ctx) {
      const [o] = await ctx.tx<{ warehouse_id: string; owner_id: string }[]>`SELECT warehouse_id, owner_id FROM wms.outbound_order WHERE id = ${i.orderId} AND org_id = ${ctx.orgId}`;
      if (!o) throw missing(t('No encontré el pedido.'));
      return { warehouseId: o.warehouse_id, ownerId: o.owner_id };
    },
    async handler(ctx, i) {
      const [o] = await ctx.tx<{ id: string; warehouse_id: string; owner_id: string; status: string; order_number: string }[]>`
        SELECT id, warehouse_id, owner_id, status, order_number FROM wms.outbound_order WHERE id = ${i.orderId} FOR UPDATE`;
      if (['shipped', 'cancelled', 'packed'].includes(o!.status)) throw conflict(t('El pedido {order_number} ya está {status}: no se le puede agregar VAS.', { order_number: o!.order_number, status: o!.status }));
      let line: { id: string; item_id: string; qty: number } | undefined;
      if (i.lineNo) {
        [line] = await ctx.tx<{ id: string; item_id: string; qty: number }[]>`
          SELECT id, item_id, (qty - short_qty)::float AS qty FROM wms.order_line WHERE order_id = ${o!.id} AND line_no = ${i.lineNo}`;
        if (!line) throw missing(t('No encontré la línea {lineNo} del pedido {order_number}.', { lineNo: i.lineNo, order_number: o!.order_number }));
        if (i.qty && i.qty > line.qty) throw invalid(t('La línea {lineNo} es de {qty} piezas.', { lineNo: i.lineNo, qty: line.qty }));
      }
      const taskId = await createVasTask(ctx, {
        warehouseId: o!.warehouse_id, ownerId: o!.owner_id, kind: i.kind, instructions: i.instructions,
        qty: i.qty ?? line?.qty ?? 1, orderId: o!.id, orderLineId: line?.id ?? null, itemId: line?.item_id ?? null,
      });
      await ctx.audit('vas.instruction_add', 'vas_task', taskId, null, i);
      return { taskId };
    },
  });

  r.command({
    name: 'vas.apply_defaults',
    description: m('Agrega a un pedido los servicios de valor agregado que su cliente pide siempre (ajuste vas.order_defaults).'),
    input: z.object({ orderId: z.string().uuid() }),
    async scope(i, ctx) {
      const [o] = await ctx.tx<{ warehouse_id: string; owner_id: string }[]>`SELECT warehouse_id, owner_id FROM wms.outbound_order WHERE id = ${i.orderId} AND org_id = ${ctx.orgId}`;
      if (!o) throw missing(t('No encontré el pedido.'));
      return { warehouseId: o.warehouse_id, ownerId: o.owner_id };
    },
    async handler(ctx, i) {
      return { created: await applyVasDefaults(ctx, i.orderId) };
    },
  });

  async function loadVasTask(ctx: CommandContext, id: string, lock = true) {
    const rows = await ctx.tx<{
      id: string; warehouse_id: string; owner_id: string; kind: VasKind; status: string; qty: number; done_qty: number; order_id: string | null;
      order_line_id: string | null; item_id: string | null; lot_id: string | null; serial: string | null; location_id: string | null;
      reference_kind: string | null; reference_id: string | null; assigned_to: string | null;
    }[]>`SELECT id, warehouse_id, owner_id, kind, status, qty::float, done_qty::float, order_id, order_line_id, item_id, lot_id, serial,
                location_id, reference_kind, reference_id, assigned_to
         FROM wms.vas_task WHERE id = ${id} AND org_id = ${ctx.orgId} ${lock ? ctx.tx`FOR UPDATE` : ctx.tx``}`;
    if (!rows[0]) throw missing(t('No encontré la tarea de VAS.'));
    return rows[0];
  }

  r.command({
    name: 'vas.task_start',
    description: m('Tomas una tarea de VAS: queda asignada a ti y en proceso.'),
    input: z.object({ taskId: z.string().uuid() }),
    async scope(i, ctx) {
      return { warehouseId: (await loadVasTask(ctx, i.taskId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const task = await loadVasTask(ctx, i.taskId);
      if (task.status === 'done' || task.status === 'cancelled') throw conflict(t('La tarea de VAS ya está cerrada.'));
      if (task.assigned_to && task.assigned_to !== ctx.actor.id) throw conflict(t('Esa tarea de VAS la tiene otra persona.'));
      await ctx.tx`UPDATE wms.vas_task SET status = 'in_progress', assigned_to = ${ctx.actor.id}, started_at = coalesce(started_at, now()),
                   updated_by = ${ctx.actor.id} WHERE id = ${task.id}`;
      return { taskId: task.id };
    },
  });

  r.command({
    name: 'vas.task_complete',
    description: m('Registra lo terminado de una tarea de VAS. En un pedido solo se puede hacer VAS de lo ya surtido. Al reacondicionar, indica si queda apta (restock) o no (scrap).'),
    input: z.object({
      taskId: z.string().uuid(), qty: qtySchema.optional(), note: z.string().trim().max(300).optional(),
      outcome: z.enum(['restock', 'scrap']).optional(),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await loadVasTask(ctx, i.taskId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const taskRow = await loadVasTask(ctx, i.taskId);
      if (taskRow.status === 'done' || taskRow.status === 'cancelled') throw conflict(t('La tarea de VAS ya está cerrada.'));
      const qty = i.qty ?? taskRow.qty - taskRow.done_qty;
      if (qty > taskRow.qty - taskRow.done_qty) throw invalid(t('Solo faltan {qty} en esta tarea de VAS.', { qty: taskRow.qty - taskRow.done_qty }));

      // VAS de pedido: no se trabaja sobre lo que todavía no se surte.
      if (taskRow.order_id) {
        const [p] = taskRow.order_line_id
          ? await ctx.tx<{ picked: number }[]>`SELECT picked_qty::float AS picked FROM wms.order_line WHERE id = ${taskRow.order_line_id}`
          : await ctx.tx<{ picked: number }[]>`SELECT coalesce(sum(picked_qty), 0)::float AS picked FROM wms.order_line WHERE order_id = ${taskRow.order_id}`;
        const ready = taskRow.order_line_id ? p!.picked : p!.picked > 0 ? taskRow.qty : 0;
        if (taskRow.done_qty + qty > ready) {
          throw conflict(t('Solo hay {ready} piezas surtidas para este servicio: termina el surtido antes del VAS.', { ready }));
        }
      }

      let movementId: number | null = null;
      let putawayTaskId: string | null = null;
      if (taskRow.kind === 'recondition') {
        // Reacondicionado: la pieza estaba retenida; sale apta (disponible) o como dañada para destruir o devolver.
        if (!i.outcome) throw invalid(t('Indica cómo quedó la pieza: restock (apta) o scrap (no sirve).'));
        const status: StockStatus = i.outcome === 'restock' ? 'available' : 'damaged';
        movementId = await applyMovement(ctx, {
          type: 'status', itemId: taskRow.item_id!, ownerId: taskRow.owner_id, lotId: taskRow.lot_id, serial: taskRow.serial,
          from: { locationId: taskRow.location_id!, status: 'hold' }, to: { locationId: taskRow.location_id!, status }, qty,
          note: `${t('Reacondicionado: {outcome}', { outcome: i.outcome })}${i.note ? ` (${i.note})` : ''}`, reference: { kind: 'vas_task', id: taskRow.id },
        });
        if (i.outcome === 'restock') {
          const [tk] = await ctx.tx<{ id: string }[]>`
            INSERT INTO wms.task (org_id, warehouse_id, kind, item_id, owner_id, lot_id, from_location_id, qty, payload, reference_kind, reference_id, created_by)
            VALUES (${ctx.orgId}, ${taskRow.warehouse_id}, 'putaway', ${taskRow.item_id}, ${taskRow.owner_id}, ${taskRow.lot_id}, ${taskRow.location_id}, ${qty},
                    ${ctx.tx.json({ status: 'available', serial: taskRow.serial, reason: t('Reacondicionado apto') })}, 'vas_task', ${taskRow.id}, ${ctx.actor.id})
            RETURNING id`;
          putawayTaskId = tk!.id;
        }
      }
      const done = taskRow.done_qty + qty >= taskRow.qty;
      await ctx.tx`UPDATE wms.vas_task SET done_qty = done_qty + ${qty}, status = ${done ? 'done' : 'in_progress'},
                   started_at = coalesce(started_at, now()), finished_at = ${done ? ctx.tx`now()` : null},
                   assigned_to = coalesce(assigned_to, ${ctx.actor.id}), outcome = coalesce(${i.outcome ?? null}, outcome),
                   note = coalesce(${i.note ?? null}, note), updated_by = ${ctx.actor.id} WHERE id = ${taskRow.id}`;
      await ctx.emit('vas.task_progress', { taskId: taskRow.id, kind: taskRow.kind, qty, done, orderId: taskRow.order_id });
      return { taskId: taskRow.id, done, remaining: taskRow.qty - taskRow.done_qty - qty, movementId, putawayTaskId };
    },
  });

  r.command({
    name: 'vas.task_cancel',
    description: m('Cancela una tarea de VAS (por ejemplo, el cliente ya no la quiere). Un reacondicionado no se cancela: se termina con su resultado.'),
    input: z.object({ taskId: z.string().uuid(), reason: reasonText }),
    async scope(i, ctx) {
      return { warehouseId: (await loadVasTask(ctx, i.taskId, false)).warehouse_id };
    },
    async handler(ctx, i) {
      const task = await loadVasTask(ctx, i.taskId);
      if (task.status === 'done' || task.status === 'cancelled') throw conflict(t('La tarea de VAS ya está cerrada.'));
      if (task.kind === 'recondition') throw conflict(t('Un reacondicionado no se cancela: termínalo como restock o scrap para que la pieza no quede retenida sin dueño.'));
      await ctx.tx`UPDATE wms.vas_task SET status = 'cancelled', finished_at = now(), note = ${i.reason}, updated_by = ${ctx.actor.id} WHERE id = ${task.id}`;
      await ctx.audit('vas.task_cancel', 'vas_task', task.id, null, i);
      return { taskId: task.id };
    },
  });

  // ---------------- Consultas ----------------
  r.query({
    name: 'view.vas_tasks',
    description: m('Tareas de servicios de valor agregado (VAS) con su pedido y avance.'),
    input: z.object({ warehouseCode: code, status: z.enum(['active', 'open', 'in_progress', 'done', 'cancelled']).default('active'), orderId: z.string().uuid().optional() }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT t.id, t.kind, t.status, t.instructions, o.order_number, ol.line_no, it.sku, lot.lot_code, t.serial, loc.code AS location,
               t.qty::float, t.done_qty::float, t.outcome, u.display_name AS assigned_name, t.created_at,
               (CASE WHEN t.order_line_id IS NOT NULL THEN ol.picked_qty::float END) AS picked
        FROM wms.vas_task t JOIN wms.warehouse w ON w.id = t.warehouse_id
        LEFT JOIN wms.outbound_order o ON o.id = t.order_id LEFT JOIN wms.order_line ol ON ol.id = t.order_line_id
        LEFT JOIN wms.item it ON it.id = t.item_id LEFT JOIN wms.lot lot ON lot.id = t.lot_id LEFT JOIN wms.location loc ON loc.id = t.location_id
        LEFT JOIN wms.app_user u ON u.id = t.assigned_to
        WHERE t.org_id = ${ctx.orgId} AND w.code = ${i.warehouseCode}
          AND (${ctx.actor.scope.allOwners} OR t.owner_id = ANY(${ctx.actor.scope.ownerIds}))
          AND (CASE WHEN ${i.status} = 'active' THEN t.status IN ('open','in_progress') ELSE t.status = ${i.status} END)
          AND (${i.orderId ?? null}::uuid IS NULL OR t.order_id = ${i.orderId ?? null})
        ORDER BY t.created_at LIMIT 500`;
    },
  });

  r.query({
    name: 'view.kit_boms',
    description: m('Listas de materiales vigentes de los kits.'),
    input: z.object({}),
    async handler(ctx) {
      return ctx.db`
        SELECT b.id, k.sku AS kit_sku, k.description, b.version, b.created_at,
               (SELECT string_agg(c.sku || ' x' || l.qty_per::float, ', ' ORDER BY c.sku) FROM wms.kit_bom_line l JOIN wms.item c ON c.id = l.component_item_id WHERE l.bom_id = b.id) AS components
        FROM wms.kit_bom b JOIN wms.item k ON k.id = b.kit_item_id
        WHERE b.org_id = ${ctx.orgId} AND b.archived_at IS NULL ORDER BY k.sku`;
    },
  });

  r.query({
    name: 'view.work_orders',
    description: m('Órdenes de armado y desarmado de kits con su avance.'),
    input: z.object({ warehouseCode: code, status: z.enum(['active', 'open', 'in_progress', 'done', 'cancelled']).default('active') }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT wo.id, wo.wo_number, wo.kind, wo.status, k.sku AS kit_sku, wo.qty_planned::float, wo.qty_done::float, loc.code AS station, b.version AS bom_version, wo.created_at
        FROM wms.work_order wo JOIN wms.warehouse w ON w.id = wo.warehouse_id JOIN wms.item k ON k.id = wo.kit_item_id
        JOIN wms.location loc ON loc.id = wo.station_location_id JOIN wms.kit_bom b ON b.id = wo.bom_id
        WHERE wo.org_id = ${ctx.orgId} AND w.code = ${i.warehouseCode}
          AND (${ctx.actor.scope.allOwners} OR wo.owner_id = ANY(${ctx.actor.scope.ownerIds}))
          AND (CASE WHEN ${i.status} = 'active' THEN wo.status IN ('open','in_progress') ELSE wo.status = ${i.status} END)
        ORDER BY wo.created_at DESC LIMIT 300`;
    },
  });

  r.query({
    name: 'view.work_order',
    description: m('Detalle de una orden de armado: componentes requeridos, en estación, consumidos y regresados.'),
    input: z.object({ workOrderId: z.string().uuid() }),
    async handler(ctx, i) {
      const [wo] = await ctx.db`SELECT wo.*, k.sku AS kit_sku, loc.code AS station FROM wms.work_order wo JOIN wms.item k ON k.id = wo.kit_item_id
                                JOIN wms.location loc ON loc.id = wo.station_location_id WHERE wo.id = ${i.workOrderId} AND wo.org_id = ${ctx.orgId}`;
      if (!wo) throw missing(t('No encontré la orden de trabajo.'));
      const components = await ctx.db`
        SELECT it.sku, it.description, c.qty_per::float, c.required_qty::float, c.staged_qty::float, c.consumed_qty::float, c.returned_qty::float,
               (c.staged_qty - c.consumed_qty - c.returned_qty)::float AS at_station
        FROM wms.work_order_component c JOIN wms.item it ON it.id = c.item_id WHERE c.work_order_id = ${i.workOrderId} ORDER BY it.sku`;
      return { ...wo, components };
    },
  });
}
