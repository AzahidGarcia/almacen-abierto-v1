// Núcleo de salidas: asignación de inventario, creación de tareas de surtido
// y las rutinas que comparten las excepciones de surtido (faltante, ubicación
// vacía, dañado, ubicación alterna, lote distinto, cancelaciones).
//
// Aquí no se registran comandos: solo funciones que usan outbound.ts,
// picking.ts y packing.ts dentro de la transacción de cada comando.
import { z } from 'zod';
import { ALLOCATION_STRATEGY, MIN_SHELF_LIFE_DAYS, PICK_FROM_STORAGE, defineSetting, resolveSetting } from '../core/config.js';
import { hasPermission } from '../core/authz.js';
import { conflict, forbidden, invalid, missing } from '../core/errors.js';
import { afterCommit } from '../core/after-commit.js';
import { applyMovement, release, reserve } from '../core/inventory.js';
import type { CommandContext } from '../core/types.js';
import type { Db } from '../db/client.js';
import type { TaskRow } from './tasks.js';
import { queueLightsForNewPicks } from './devices-core.js';
import { m, t } from '../idiomas/index.js';

export type PickMethod = 'discrete' | 'batch' | 'zone' | 'zone_pass' | 'cluster';
export const PICK_METHODS = ['discrete', 'batch', 'zone', 'zone_pass', 'cluster'] as const;
export type ShortageAction = 'ship_partial' | 'backorder' | 'cancel_line';

// ---------------------------------------------------------------------
// Ajustes de surtido y empaque (configuración multinivel).
// ---------------------------------------------------------------------

export const OVER_PICK_TOLERANCE_PCT = defineSetting({
  key: 'outbound.over_pick_tolerance_pct',
  label: m('Tolerancia de sobre-surtido (%)'),
  description: m('Cuánto se puede surtir de más sobre lo que pide la tarea. 0 = no se acepta surtir de más.'),
  default: 0,
  schema: z.number().min(0).max(100),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const OVER_PICK_EXCESS = defineSetting({
  key: 'outbound.over_pick_excess',
  label: m('Qué pasa con lo surtido de más'),
  description: m('Dentro de la tolerancia: el excedente se regresa a la ubicación, o se queda en el pedido si el cliente acepta recibir de más.'),
  default: 'return_to_location' as 'return_to_location' | 'keep_if_customer_accepts',
  schema: z.enum(['return_to_location', 'keep_if_customer_accepts']),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const SHORTAGE_ACTION = defineSetting({
  key: 'outbound.shortage_action',
  label: m('Decisión ante faltante'),
  description: m('Cuando una línea no se puede completar: embarcar parcial, dejar lo que falta pendiente (backorder) o cancelar la línea completa. El cliente puede tener su propia regla.'),
  default: 'ship_partial' as ShortageAction,
  schema: z.enum(['ship_partial', 'backorder', 'cancel_line']),
  scopes: ['org', 'warehouse', 'owner'],
});

export const ALLOW_SUBSTITUTION = defineSetting({
  key: 'outbound.allow_substitution',
  label: m('Permitir sustitutos al surtir'),
  description: m('Si está activo, el surtidor puede tomar un artículo sustituto registrado cuando falta el original. El cliente puede prohibirlo.'),
  default: false,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const ALLOW_LOT_SWAP = defineSetting({
  key: 'outbound.allow_lot_swap',
  label: m('Permitir surtir otro lote'),
  description: m('Si el surtidor escanea un lote distinto al asignado, se acepta cuando cumple la estrategia (FEFO/FIFO) y la vida útil mínima.'),
  default: true,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const PICK_BY_UOM = defineSetting({
  key: 'outbound.pick_by_uom',
  label: m('Surtir por unidad de medida'),
  description: m('Divide cada línea en tarimas y cajas completas (preferentemente de almacenaje) y piezas sueltas (de ubicaciones de surtido).'),
  default: false,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const PACK_SCAN_EACH = defineSetting({
  key: 'outbound.pack_scan_each',
  label: m('Empaque pieza por pieza'),
  description: m('Al empacar, cada escaneo cuenta una sola pieza (o un empaque completo si se escanea su código). No se teclean cantidades.'),
  default: false,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const PACK_WEIGHT_CHECK = defineSetting({
  key: 'outbound.pack_weight_check',
  label: m('Validar peso de la caja'),
  description: m('Compara el peso capturado al cerrar contra el esperado (artículos + caja): no validar, solo avisar o bloquear.'),
  default: 'block' as 'off' | 'warn' | 'block',
  schema: z.enum(['off', 'warn', 'block']),
  scopes: ['org', 'warehouse', 'owner'],
});

export const PACK_WEIGHT_TOLERANCE_PCT = defineSetting({
  key: 'outbound.pack_weight_tolerance_pct',
  label: m('Tolerancia de peso de caja (%)'),
  description: m('Diferencia aceptada entre el peso de la báscula y el peso esperado.'),
  default: 5,
  schema: z.number().min(0).max(100),
  scopes: ['org', 'warehouse', 'owner'],
});

export const CARTON_FILL_PCT = defineSetting({
  key: 'outbound.carton_fill_pct',
  label: m('Llenado máximo de caja (%)'),
  description: m('Porcentaje del volumen interior de la caja que se usa al sugerir cajas (deja holgura para acomodo y relleno).'),
  default: 85,
  schema: z.number().min(10).max(100),
  scopes: ['org', 'warehouse'],
});

// ---------------------------------------------------------------------
// Pedidos
// ---------------------------------------------------------------------

export interface OrderRow {
  id: string;
  warehouse_id: string;
  owner_id: string;
  order_number: string;
  status: string;
  wave_id: string | null;
  ship_to: Record<string, unknown>;
  carrier_id: string | null;
  customer_id: string | null;
  priority: number;
  requested_ship_date: string | null;
  backorder_of: string | null;
}

export async function loadOrder(ctx: CommandContext, id: string, lock = true): Promise<OrderRow> {
  const rows = lock
    ? await ctx.tx<OrderRow[]>`SELECT * FROM wms.outbound_order WHERE id = ${id} AND org_id = ${ctx.orgId} FOR UPDATE`
    : await ctx.tx<OrderRow[]>`SELECT * FROM wms.outbound_order WHERE id = ${id} AND org_id = ${ctx.orgId}`;
  if (!rows[0]) throw missing(t('No encontré el pedido.'));
  return rows[0];
}

/** Recalcula el estado del pedido a partir de sus líneas. */
export async function refreshOrderStatus(ctx: CommandContext, orderId: string) {
  const [s] = await ctx.tx<{ qty: number; allocated: number; picked: number; packed: number; short: number; status: string }[]>`
    SELECT sum(l.qty)::float AS qty, sum(l.allocated_qty)::float AS allocated, sum(l.picked_qty)::float AS picked,
           sum(l.packed_qty)::float AS packed, sum(l.short_qty + l.substituted_qty)::float AS short, o.status
    FROM wms.order_line l JOIN wms.outbound_order o ON o.id = l.order_id WHERE l.order_id = ${orderId} GROUP BY o.status`;
  if (!s || s.status === 'cancelled' || s.status === 'shipped') return s?.status;
  // Lo que se debe surtir: lo pedido menos lo que se dio por faltante o se cubrió con sustituto.
  const target = s.qty - s.short;
  let status = 'open';
  if (s.picked > 0 && s.picked >= target && target > 0) status = s.packed >= s.picked ? 'packed' : 'picked';
  else if (s.picked > 0) status = 'picking';
  else if (s.allocated >= target && target > 0) status = 'allocated';
  else if (s.allocated > 0) status = 'partially_allocated';
  await ctx.tx`UPDATE wms.outbound_order SET status = ${status} WHERE id = ${orderId}`;
  return status;
}

/** Política del cliente del pedido (null si no tiene). */
export async function customerPolicy(ctx: CommandContext, customerId: string | null) {
  if (!customerId) return null;
  const [p] = await ctx.tx<{ accept_over_ship_pct: number | null; shortage_action: ShortageAction | null; allow_substitution: boolean | null }[]>`
    SELECT accept_over_ship_pct::float, shortage_action, allow_substitution FROM wms.customer_outbound_policy WHERE customer_id = ${customerId}`;
  return p ?? null;
}

// ---------------------------------------------------------------------
// Asignación
// ---------------------------------------------------------------------

/**
 * Parte una cantidad en unidades completas (tarima, caja) y piezas sueltas,
 * según las unidades alternas del artículo. Ej.: 500 con TARIMA=480 y CAJA=12
 * da 480 en tarima, 12 en caja y 8 piezas.
 */
async function uomPortions(ctx: CommandContext, itemId: string, qty: number) {
  const [item] = await ctx.tx<{ base_uom: string }[]>`SELECT base_uom FROM wms.item WHERE id = ${itemId}`;
  const uoms = await ctx.tx<{ uom: string; factor: number }[]>`
    SELECT uom, factor::float FROM wms.item_uom WHERE item_id = ${itemId} AND factor > 1 ORDER BY factor DESC`;
  const out: { uom: string; factor: number; qty: number }[] = [];
  let rest = qty;
  for (const u of uoms) {
    const full = Math.floor(rest / u.factor) * u.factor;
    out.push({ uom: u.uom, factor: u.factor, qty: full });
    rest -= full;
  }
  out.push({ uom: item!.base_uom, factor: 1, qty: rest });
  return out;
}

// ---------------------------------------------------------------------
// Rotación (orden en que se toma el inventario)
// ---------------------------------------------------------------------

export const ROTATION_LABEL: Record<string, string> = {
  FIFO: m('primero en entrar (fecha de recepción)'), FEFO: m('primero en caducar'), LIFO: m('último en entrar'),
  FMFO: m('primero fabricado'), LOT: m('por código de lote'),
};

/**
 * Orden SQL de rotación sobre los alias "lot" (wms.lot) y "b" (saldo).
 *   FIFO: fecha de recepción del lote (o del saldo si no hay lote)
 *   FEFO: caducidad; LIFO: recepción descendente
 *   FMFO: fecha de fabricación; LOT: código de lote ascendente
 * La fecha de recepción desempata siempre, así dos lotes con la misma
 * caducidad salen por el que entró primero.
 */
export function rotationOrderSql(db: Db, strategy: string) {
  return db`
    CASE WHEN ${strategy} = 'FEFO' THEN lot.expiry_date END ASC NULLS LAST,
    CASE WHEN ${strategy} = 'FMFO' THEN lot.manufactured_on END ASC NULLS LAST,
    CASE WHEN ${strategy} = 'LOT' THEN lot.lot_code END ASC NULLS LAST,
    CASE WHEN ${strategy} = 'LIFO' THEN coalesce(lot.created_at, b.updated_at) END DESC,
    coalesce(lot.created_at, b.updated_at) ASC`;
}

/** Política de rotación del cliente: estrategia propia y vida útil mínima (días o % de la vida total). */
export async function customerRotation(db: Db, customerId: string | null) {
  if (!customerId) return null;
  const [r] = await db<{ min_shelf_life_days: number | null; min_shelf_life_pct: number | null; allocation_strategy: string | null }[]>`
    SELECT min_shelf_life_days, min_shelf_life_pct::float, allocation_strategy FROM wms.customer_outbound_policy WHERE customer_id = ${customerId}`;
  return r ?? null;
}

// ---------------------------------------------------------------------
// Punto de enganche para reglas propias (motor de reglas del usuario)
// ---------------------------------------------------------------------

export interface AllocationCandidate {
  id: string; location_id: string; lot_id: string | null; free: number; role: string;
  lot_code: string | null; expiry: string | null; location_code: string;
}
export interface AllocationInfo { orderId: string; lineId: string; itemId: string; warehouseId: string; ownerId: string; customerId: string | null; strategy: string; qty: number }
/** Recibe las candidatas ya en orden de rotación y devuelve la lista (reordenada o filtrada). */
export type AllocationOrderHook = (ctx: CommandContext, info: AllocationInfo, candidates: AllocationCandidate[]) => Promise<AllocationCandidate[]>;
const allocationHooks: AllocationOrderHook[] = [];

/**
 * Registra un ordenador o filtro de inventario para la asignación de pedidos.
 * Se aplica a cada línea después del orden de rotación y antes de reservar.
 * Uso, en una sola línea:
 *   registerAllocationOrder(async (ctx, info, rows) => rows.filter(...));
 * Solo puede reordenar o quitar candidatas: nunca agrega inventario retenido.
 */
export function registerAllocationOrder(hook: AllocationOrderHook): void {
  allocationHooks.push(hook);
}

async function orderCandidates(ctx: CommandContext, info: AllocationInfo, rows: AllocationCandidate[]): Promise<AllocationCandidate[]> {
  let out = rows;
  for (const h of allocationHooks) {
    const next = await h(ctx, info, out);
    const allowed = new Set(rows.map((r) => r.id));
    out = next.filter((r) => allowed.has(r.id)); // un enganche no puede inventar saldos
  }
  return out;
}

/**
 * Asigna inventario a las líneas pendientes de un pedido.
 * Respeta la rotación (FIFO/FEFO/LIFO/FMFO/LOT, del artículo o del cliente),
 * la vida útil mínima (la mayor entre el ajuste y la del cliente, en días o
 * en porcentaje de vida), los lotes retenidos y el lote pedido por el cliente.
 * Primero ubicaciones de surtido. Con "surtir por unidad de medida", las
 * tarimas y cajas completas se toman primero de almacenaje y las piezas
 * sueltas de surtido.
 */
export async function allocateOrder(ctx: CommandContext, orderId: string) {
  const order = await loadOrder(ctx, orderId);
  if (['cancelled', 'shipped'].includes(order.status)) throw conflict(t('El pedido está {status}.', { status: order.status }));
  const lines = await ctx.tx<{ id: string; item_id: string; lot_code: string | null; remaining: number }[]>`
    SELECT id, item_id, lot_code, (qty - allocated_qty - short_qty - substituted_qty)::float AS remaining
    FROM wms.order_line WHERE order_id = ${orderId} ORDER BY line_no FOR UPDATE`;
  const created: string[] = [];
  const shortLines: { lineId: string; missing: number }[] = [];
  const cust = await customerRotation(ctx.tx, order.customer_id);
  for (const line of lines) {
    if (line.remaining <= 0) continue;
    const sctx = { warehouseId: order.warehouse_id, itemId: line.item_id, ownerId: order.owner_id };
    const strategy = cust?.allocation_strategy ?? (await resolveSetting<string>(ctx.tx, ctx.orgId, ALLOCATION_STRATEGY.key, sctx)).value;
    const minLife = Math.max((await resolveSetting<number>(ctx.tx, ctx.orgId, MIN_SHELF_LIFE_DAYS.key, sctx)).value, cust?.min_shelf_life_days ?? 0);
    const minPct = cust?.min_shelf_life_pct ?? 0;
    const fromStorage = (await resolveSetting<boolean>(ctx.tx, ctx.orgId, PICK_FROM_STORAGE.key, sctx)).value;
    const byUom = (await resolveSetting<boolean>(ctx.tx, ctx.orgId, PICK_BY_UOM.key, sctx)).value;
    const roles = fromStorage ? ['pick', 'storage'] : ['pick'];
    const rows = await ctx.tx<AllocationCandidate[]>`
      SELECT b.id, b.location_id, b.lot_id, (b.qty - b.allocated_qty)::float AS free, l.role,
             lot.lot_code, lot.expiry_date::text AS expiry, l.code AS location_code
      FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id LEFT JOIN wms.lot lot ON lot.id = b.lot_id
      WHERE b.warehouse_id = ${order.warehouse_id} AND b.item_id = ${line.item_id} AND b.owner_id = ${order.owner_id}
        AND b.status = 'available' AND b.qty - b.allocated_qty > 0 AND l.role = ANY(${roles}) AND l.archived_at IS NULL
        AND coalesce(lot.on_hold, false) = false
        AND NOT wms.stock_on_hold(b.item_id, b.owner_id, b.lot_id, b.location_id) -- retenciones por lote, artículo, dueño o ubicación (070)
        -- Una ubicación con conteo pendiente (por ejemplo tras un faltante) no se usa hasta contarla.
        AND NOT EXISTS (SELECT 1 FROM wms.task ct WHERE ct.kind = 'count' AND ct.from_location_id = b.location_id
                        AND ct.status IN ('open','assigned','in_progress'))
        AND (${minLife} = 0 OR lot.expiry_date IS NULL OR lot.expiry_date >= current_date + ${minLife}::int)
        -- Vida útil mínima en % de la vida total (regla típica de cadenas: recibir con 2/3 o 3/4 de vida).
        AND (${minPct}::numeric = 0 OR lot.expiry_date IS NULL OR lot.manufactured_on IS NULL
             OR (lot.expiry_date - current_date) >= ${minPct}::numeric / 100 * (lot.expiry_date - lot.manufactured_on))
        AND (${line.lot_code}::text IS NULL OR lot.lot_code = ${line.lot_code})
      ORDER BY (l.role = 'pick') DESC, ${rotationOrderSql(ctx.tx, strategy)}, l.pick_sequence, l.code`;
    const candidates = await orderCandidates(ctx, {
      orderId, lineId: line.id, itemId: line.item_id, warehouseId: order.warehouse_id, ownerId: order.owner_id, customerId: order.customer_id, strategy,
      qty: line.remaining,
    }, rows);
    const portions = byUom ? await uomPortions(ctx, line.item_id, line.remaining) : [{ uom: null as string | null, factor: 1, qty: line.remaining }];
    const used = new Map<string, number>(); // lo ya tomado de cada saldo en esta línea
    let carry = 0; // lo que no se pudo en unidades completas baja a la siguiente unidad
    for (const p of portions) {
      let need = p.qty + carry;
      // Unidades completas: almacenaje primero (tarimas y cajas cerradas). El orden de estrategia se conserva.
      const ordered = p.factor > 1 ? [...candidates].sort((a, b) => Number(b.role === 'storage') - Number(a.role === 'storage')) : candidates;
      for (const c of ordered) {
        if (need < p.factor) break; // ya no alcanza para una unidad completa
        const free = c.free - (used.get(c.id) ?? 0);
        let take = Math.min(need, free);
        if (p.factor > 1) take = Math.floor(take / p.factor) * p.factor;
        if (take <= 0) continue;
        if (!(await reserve(ctx.tx, c.id, take))) continue; // otro proceso lo tomó: seguimos con el siguiente
        const [a] = await ctx.tx<{ id: string }[]>`
          INSERT INTO wms.allocation (org_id, order_line_id, balance_id, location_id, lot_id, qty, pick_uom, uom_factor)
          VALUES (${ctx.orgId}, ${line.id}, ${c.id}, ${c.location_id}, ${c.lot_id}, ${take}, ${p.uom}, ${p.factor}) RETURNING id`;
        created.push(a!.id);
        used.set(c.id, (used.get(c.id) ?? 0) + take);
        need -= take;
      }
      carry = need;
    }
    await ctx.tx`UPDATE wms.order_line SET allocated_qty = allocated_qty + ${line.remaining - carry} WHERE id = ${line.id}`;
    if (carry > 0) shortLines.push({ lineId: line.id, missing: carry });
  }
  const status = await refreshOrderStatus(ctx, orderId);
  return { allocationIds: created, shortLines, status };
}

// ---------------------------------------------------------------------
// Tareas de surtido
// ---------------------------------------------------------------------

/** Contenedor de carrito o de relevo (uno por pedido): lo reusa si ya existe. */
async function ensureTote(ctx: CommandContext, p: { warehouseId: string; orderId: string; cartCode: string | null; position: number | null }) {
  const [existing] = await ctx.tx<{ id: string; code: string; cart_code: string | null; cart_position: number | null }[]>`
    SELECT id, code, cart_code, cart_position FROM wms.container
    WHERE order_id = ${p.orderId} AND kind = 'tote' AND status = 'open' ORDER BY created_at LIMIT 1`;
  if (existing) return { ...existing, created: false };
  const [seq] = await ctx.tx<{ n: number }[]>`SELECT nextval('wms.container_number_seq')::int AS n`;
  const code = `TOTE-${String(seq!.n).padStart(7, '0')}`;
  const [c] = await ctx.tx<{ id: string }[]>`
    INSERT INTO wms.container (org_id, warehouse_id, order_id, code, kind, cart_code, cart_position, created_by)
    VALUES (${ctx.orgId}, ${p.warehouseId}, ${p.orderId}, ${code}, 'tote', ${p.cartCode}, ${p.position}, ${ctx.actor.id}) RETURNING id`;
  return { id: c!.id, code, cart_code: p.cartCode, cart_position: p.position, created: true };
}

/**
 * Crea tareas de surtido para asignaciones sin tarea, según el método:
 * - discreto / zona: una tarea por asignación, en orden de recorrido.
 * - por lote (batch): una por ubicación + artículo + lote + unidad, con varios pedidos.
 * - cluster: un carrito con varios pedidos, un contenedor por pedido; la
 *   tarea dice en qué contenedor (y posición del carrito) va cada pieza.
 * - zona en relevo (zone_pass): el contenedor del pedido pasa de zona en zona;
 *   una zona no puede surtir hasta que las anteriores terminen.
 */
export async function createPickTasks(ctx: CommandContext, p: {
  warehouseId: string; waveId: string | null; method: PickMethod; stagingLocationId: string; orderIds: string[]; clusterSize?: number;
}) {
  type PickAlloc = { id: string; location_id: string; lot_id: string | null; qty: number; item_id: string; owner_id: string;
    order_id: string; order_number: string; pick_sequence: number; zone_code: string; priority: number; pick_uom: string | null; uom_factor: number };
  const allocs = await ctx.tx<PickAlloc[]>`
    SELECT a.id, a.location_id, a.lot_id, a.qty::float, ol.item_id, o.owner_id, o.id AS order_id, o.order_number,
           l.pick_sequence, z.code AS zone_code, o.priority, a.pick_uom, a.uom_factor::float
    FROM wms.allocation a JOIN wms.order_line ol ON ol.id = a.order_line_id JOIN wms.outbound_order o ON o.id = ol.order_id
    JOIN wms.location l ON l.id = a.location_id JOIN wms.zone z ON z.id = l.zone_id
    WHERE o.id = ANY(${p.orderIds}) AND a.status = 'open' AND a.pick_task_id IS NULL
    ORDER BY z.code, l.pick_sequence, l.code`;
  if (!allocs.length) return 0;

  // Contenedores por pedido para cluster y relevo.
  const totes = new Map<string, { id: string; code: string; cart_code: string | null; cart_position: number | null }>();
  if (p.method === 'cluster' || p.method === 'zone_pass') {
    const orderIds = [...new Set(allocs.map((a) => a.order_id))].sort((a, b) => p.orderIds.indexOf(a) - p.orderIds.indexOf(b));
    const [wave] = p.waveId ? await ctx.tx<{ wave_number: string }[]>`SELECT wave_number FROM wms.wave WHERE id = ${p.waveId}` : [];
    const prefix = wave?.wave_number ?? 'CARRO';
    const size = p.clusterSize ?? 6;
    let placed = 0;
    for (const orderId of orderIds) {
      const cart = p.method === 'cluster' ? `${prefix}-C${Math.floor(placed / size) + 1}` : null;
      const position = p.method === 'cluster' ? (placed % size) + 1 : null;
      const tote = await ensureTote(ctx, { warehouseId: p.warehouseId, orderId, cartCode: cart, position });
      if (tote.created) placed += 1;
      totes.set(orderId, tote);
    }
    // Cluster: el recorrido es por carrito, y dentro del carrito por ubicación.
    if (p.method === 'cluster') allocs.sort((a, b) => String(totes.get(a.order_id)!.cart_code).localeCompare(String(totes.get(b.order_id)!.cart_code)));
  }
  // Relevo: orden fijo de zonas del almacén (alfabético por código).
  const zoneOrder = p.method === 'zone_pass'
    ? (await ctx.tx<{ code: string }[]>`SELECT code FROM wms.zone WHERE warehouse_id = ${p.warehouseId} ORDER BY code`).map((z) => z.code)
    : [];

  const groups = new Map<string, PickAlloc[]>();
  for (const a of allocs) {
    const k = p.method === 'batch' ? `${a.location_id}|${a.item_id}|${a.lot_id ?? ''}|${a.pick_uom ?? ''}` : a.id;
    groups.set(k, [...(groups.get(k) ?? []), a]);
  }
  const [last] = p.waveId
    ? await ctx.tx<{ n: number }[]>`SELECT coalesce(max(sequence), 0)::int AS n FROM wms.task WHERE group_id = ${p.waveId}`
    : [{ n: 0 }];
  let seq = last?.n ?? 0;
  for (const g of groups.values()) {
    seq += 1;
    const first = g[0]!;
    const qty = g.reduce((s, a) => s + a.qty, 0);
    const tote = totes.get(first.order_id);
    const payload: Record<string, unknown> = {
      method: p.method, zone: first.zone_code, uom: first.pick_uom, uomFactor: first.uom_factor,
      orders: g.map((a) => ({ allocationId: a.id, orderId: a.order_id, orderNumber: a.order_number, qty: a.qty })),
    };
    if (first.uom_factor > 1) payload.uomQty = qty / first.uom_factor; // "toma 2 CAJA"
    if (tote) {
      Object.assign(payload, { orderId: first.order_id, containerId: tote.id, containerCode: tote.code, cart: tote.cart_code, position: tote.cart_position });
      if (p.method === 'zone_pass') payload.zoneSeq = zoneOrder.indexOf(first.zone_code);
    }
    const byWave = p.method === 'batch' && p.waveId;
    const [t] = await ctx.tx<{ id: string }[]>`
      INSERT INTO wms.task (org_id, warehouse_id, kind, priority, group_id, reference_kind, reference_id, item_id, owner_id, lot_id,
                            from_location_id, to_location_id, qty, sequence, payload, created_by)
      VALUES (${ctx.orgId}, ${p.warehouseId}, 'pick', ${Math.min(...g.map((a) => a.priority))}, ${p.waveId},
              ${byWave ? 'wave' : 'order'}, ${byWave ? p.waveId : first.order_id},
              ${first.item_id}, ${first.owner_id}, ${first.lot_id}, ${first.location_id}, ${p.stagingLocationId}, ${qty}, ${seq},
              ${ctx.tx.json(payload as never)}, ${ctx.actor.id})
      RETURNING id`;
    await ctx.tx`UPDATE wms.allocation SET pick_task_id = ${t!.id} WHERE id = ANY(${g.map((a) => a.id)})`;
  }
  // Pick-to-light: prende la luz de cada ubicación que tenga módulo de luces (ajuste devices.light_module).
  await queueLightsForNewPicks(ctx, p.warehouseId);
  return groups.size;
}

/** Lo surtido de una tarea, repartido entre sus asignaciones (y líneas de pedido). */
export interface PickedShare { allocationId: string; orderLineId: string; orderId: string; take: number }

/** Aplica lo surtido a las asignaciones de la tarea y a las líneas del pedido. */
export async function distributePicked(ctx: CommandContext, taskId: string, qty: number, stagingLocationId: string) {
  const allocs = await ctx.tx<{ id: string; order_line_id: string; qty: number; picked_qty: number; order_id: string }[]>`
    SELECT a.id, a.order_line_id, a.qty::float, a.picked_qty::float, ol.order_id FROM wms.allocation a
    JOIN wms.order_line ol ON ol.id = a.order_line_id
    WHERE a.pick_task_id = ${taskId} AND a.status = 'open' ORDER BY a.created_at FOR UPDATE OF a`;
  let left = qty;
  const shares: PickedShare[] = [];
  for (const a of allocs) {
    if (left <= 0) break;
    const take = Math.min(left, a.qty - a.picked_qty);
    if (take <= 0) continue;
    const complete = a.picked_qty + take >= a.qty;
    await ctx.tx`UPDATE wms.allocation SET picked_qty = picked_qty + ${take}, staged_location_id = ${stagingLocationId},
                 status = ${complete ? 'picked' : 'open'} WHERE id = ${a.id}`;
    await ctx.tx`UPDATE wms.order_line SET picked_qty = picked_qty + ${take} WHERE id = ${a.order_line_id}`;
    shares.push({ allocationId: a.id, orderLineId: a.order_line_id, orderId: a.order_id, take });
    left -= take;
  }
  const orders = [...new Set(shares.map((s) => s.orderId))];
  for (const orderId of orders) await refreshOrderStatus(ctx, orderId);
  return { orders, shares };
}

/** Marca la ola como terminada cuando ya no tiene tareas de surtido activas. */
export async function maybeCompleteWave(ctx: CommandContext, waveId: string | null) {
  if (!waveId) return;
  // Si dos operadores confirman las últimas tareas a la vez, cada uno ve la
  // del otro abierta y la ola se quedaba "liberada" para siempre (lo encontró
  // la prueba de escala). Con 500 o más abiertas no hace falta revisar:
  // alguna seguiría abierta.
  const [open] = await ctx.tx<{ n: number }[]>`
    SELECT count(*)::int AS n FROM (SELECT 1 FROM wms.task WHERE group_id = ${waveId} AND kind = 'pick'
                                   AND status IN ('open','assigned','in_progress') LIMIT 500) x`;
  if (open!.n >= 500) return;
  const complete = (db: Db) => db`UPDATE wms.wave SET status = 'completed' WHERE id = ${waveId} AND status = 'released'
               AND NOT EXISTS (SELECT 1 FROM wms.task WHERE group_id = ${waveId} AND kind = 'pick' AND status IN ('open','assigned','in_progress'))`;
  // Ya no queda ninguna abierta: se cierra aquí mismo.
  if (open!.n === 0) {
    await complete(ctx.tx);
    return;
  }
  // Quedan pocas: se revisa otra vez DESPUÉS de confirmar (core/after-commit.ts).
  // El último operador en confirmar ya ve las tareas de los demás y cierra la
  // ola, sin que todos hagan fila por el candado de la ola en cada surtido.
  const orgId = ctx.orgId;
  const deferred = afterCommit(ctx.tx, (sql) => sql.begin(async (t) => {
    await t`SELECT set_config('wms.org_id', ${orgId}, true)`;
    await complete(t);
  }).then(() => undefined));
  if (deferred) return;
  // En ensayo o importación no hay "después": se bloquea la ola antes de revisar.
  await ctx.tx`SELECT id FROM wms.wave WHERE id = ${waveId} FOR UPDATE`;
  await complete(ctx.tx);
}

/** Método y ubicación de preparación con que se crearon las tareas de una ola (o los de la tarea). */
export async function waveSettings(ctx: CommandContext, t: TaskRow) {
  const [wave] = t.group_id
    ? await ctx.tx<{ pick_method: PickMethod; staging_location_id: string; cluster_size: number }[]>`
        SELECT pick_method, staging_location_id, cluster_size FROM wms.wave WHERE id = ${t.group_id}`
    : [];
  return {
    method: (wave?.pick_method ?? (t.payload.method as PickMethod | undefined) ?? 'discrete') as PickMethod,
    stagingLocationId: wave?.staging_location_id ?? t.to_location_id!,
    clusterSize: wave?.cluster_size ?? 6,
  };
}

// ---------------------------------------------------------------------
// Rutinas de excepción
// ---------------------------------------------------------------------

export interface Taken { allocationId: string; orderLineId: string; orderId: string; take: number; pickUom: string | null; uomFactor: number }

/**
 * Quita cantidad pendiente a una tarea de surtido: libera la reserva en su
 * ubicación, achica las asignaciones y la tarea. No toca las líneas del
 * pedido: quien llama decide si se reasigna, se mueve o queda en faltante.
 */
export async function takeFromTask(ctx: CommandContext, t: TaskRow, qty: number): Promise<Taken[]> {
  const allocs = await ctx.tx<{ id: string; balance_id: string; qty: number; picked_qty: number; order_line_id: string; order_id: string; pick_uom: string | null; uom_factor: number }[]>`
    SELECT a.id, a.balance_id, a.qty::float, a.picked_qty::float, a.order_line_id, ol.order_id, a.pick_uom, a.uom_factor::float
    FROM wms.allocation a JOIN wms.order_line ol ON ol.id = a.order_line_id
    WHERE a.pick_task_id = ${t.id} AND a.status = 'open' ORDER BY a.created_at DESC FOR UPDATE OF a`;
  let left = qty;
  const out: Taken[] = [];
  for (const a of allocs) {
    if (left <= 0) break;
    const open = a.qty - a.picked_qty;
    const take = Math.min(left, open);
    if (take <= 0) continue;
    await release(ctx.tx, a.balance_id, take);
    if (take < open) await ctx.tx`UPDATE wms.allocation SET qty = qty - ${take} WHERE id = ${a.id}`;
    else if (a.picked_qty > 0) await ctx.tx`UPDATE wms.allocation SET qty = picked_qty, status = 'picked' WHERE id = ${a.id}`;
    else await ctx.tx`UPDATE wms.allocation SET status = 'cancelled' WHERE id = ${a.id}`;
    out.push({ allocationId: a.id, orderLineId: a.order_line_id, orderId: a.order_id, take, pickUom: a.pick_uom, uomFactor: a.uom_factor });
    left -= take;
  }
  const total = qty - left;
  // Si ya no queda nada por surtir, la tarea se cierra (hecha si se surtió algo; cancelada si no).
  await ctx.tx`UPDATE wms.task SET qty = qty - ${total},
               status = CASE WHEN qty - ${total} <= done_qty THEN (CASE WHEN done_qty > 0 THEN 'done' ELSE 'cancelled' END) ELSE status END,
               finished_at = CASE WHEN qty - ${total} <= done_qty THEN now() ELSE finished_at END
               WHERE id = ${t.id}`;
  return out;
}

interface BalanceRow { id: string; location_id: string; item_id: string; owner_id: string; lot_id: string | null; status: string; free: number; role: string; code: string; archived_at: Date | null }

export async function loadBalance(ctx: CommandContext, p: { locationId: string; itemId: string; ownerId: string; lotId: string | null }): Promise<BalanceRow | null> {
  const [b] = await ctx.tx<BalanceRow[]>`
    SELECT b.id, b.location_id, b.item_id, b.owner_id, b.lot_id, b.status, (b.qty - b.allocated_qty)::float AS free, l.role, l.code, l.archived_at
    FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id
    WHERE b.location_id = ${p.locationId} AND b.item_id = ${p.itemId} AND b.owner_id = ${p.ownerId}
      AND b.lot_id IS NOT DISTINCT FROM ${p.lotId} AND b.serial IS NULL AND b.lpn_id IS NULL AND b.status = 'available'`;
  return b ?? null;
}

/**
 * Pasa parte de una tarea a otro saldo (otra ubicación u otro lote): libera
 * la reserva original, reserva el nuevo saldo y crea una tarea nueva para esa
 * parte, en la misma ola. Devuelve el id de la tarea nueva.
 */
export async function moveTaskToSource(ctx: CommandContext, row: TaskRow, b: BalanceRow, qty: number, reason: string) {
  if (b.item_id !== row.item_id || b.owner_id !== row.owner_id) throw invalid(t('Ese inventario no es del mismo artículo y dueño que la tarea.'));
  if (!['pick', 'storage'].includes(b.role) || b.archived_at) throw invalid(t('No se puede surtir de {code}: no es una ubicación de surtido ni de almacenaje.', { code: b.code }));
  const [counting] = await ctx.tx`SELECT 1 FROM wms.task WHERE kind = 'count' AND from_location_id = ${b.location_id} AND status IN ('open','assigned','in_progress')`;
  if (counting) throw conflict(t('{code} tiene un conteo pendiente: no se puede surtir de ahí hasta contarla.', { code: b.code }));
  if (b.free < qty) throw conflict(t('En {code} solo hay {free} libres de ese artículo/lote; se necesitan {qty}.', { code: b.code, free: b.free, qty }));
  const taken = await takeFromTask(ctx, row, qty);
  const total = taken.reduce((s, x) => s + x.take, 0);
  if (total <= 0) throw conflict(t('La tarea ya no tiene cantidad pendiente.'));
  if (!(await reserve(ctx.tx, b.id, total))) throw conflict(t('El inventario de {code} lo acaba de tomar otro pedido.', { code: b.code }));
  const orders: { allocationId: string; orderId: string; orderNumber?: string; qty: number }[] = [];
  const newAllocIds: string[] = [];
  for (const x of taken) {
    const [a] = await ctx.tx<{ id: string }[]>`
      INSERT INTO wms.allocation (org_id, order_line_id, balance_id, location_id, lot_id, qty, pick_uom, uom_factor)
      VALUES (${ctx.orgId}, ${x.orderLineId}, ${b.id}, ${b.location_id}, ${b.lot_id}, ${x.take}, ${x.pickUom}, ${x.uomFactor}) RETURNING id`;
    newAllocIds.push(a!.id);
    orders.push({ allocationId: a!.id, orderId: x.orderId, qty: x.take });
  }
  const payload = { ...row.payload, orders, splitFrom: row.id, splitReason: reason };
  const [nt] = await ctx.tx<{ id: string }[]>`
    INSERT INTO wms.task (org_id, warehouse_id, kind, status, priority, assigned_to, group_id, reference_kind, reference_id, item_id, owner_id, lot_id,
                          from_location_id, to_location_id, qty, sequence, payload, created_by)
    SELECT org_id, warehouse_id, 'pick', 'open', priority, ${ctx.actor.id}, group_id, reference_kind, reference_id, item_id, owner_id, ${b.lot_id},
           ${b.location_id}, to_location_id, ${total}, sequence, ${ctx.tx.json(payload as never)}, ${ctx.actor.id}
    FROM wms.task WHERE id = ${row.id} RETURNING id`;
  await ctx.tx`UPDATE wms.allocation SET pick_task_id = ${nt!.id} WHERE id = ANY(${newAllocIds})`;
  return nt!.id;
}

/** Cómo se resuelve un faltante para este pedido: regla del cliente o ajuste multinivel. */
export async function resolveShortageAction(ctx: CommandContext, order: OrderRow): Promise<ShortageAction> {
  const policy = await customerPolicy(ctx, order.customer_id);
  if (policy?.shortage_action) return policy.shortage_action;
  return (await resolveSetting<ShortageAction>(ctx.tx, ctx.orgId, SHORTAGE_ACTION.key, { warehouseId: order.warehouse_id, ownerId: order.owner_id })).value;
}

/**
 * Aplica la decisión ante faltante a una línea a la que le faltan `missing`
 * unidades que ya no se pudieron asignar:
 * - ship_partial: se embarca lo que haya; lo que falta queda como faltante.
 * - backorder: lo que falta pasa a un pedido pendiente ligado (PED-1-BO1).
 * - cancel_line: se cancela la línea completa; lo ya surtido regresa a su ubicación.
 */
export async function applyShortage(ctx: CommandContext, lineId: string, missing: number, reason: string, forced?: ShortageAction) {
  const [line] = await ctx.tx<{ id: string; order_id: string; item_id: string; qty: number; lot_code: string | null; line_no: number }[]>`
    SELECT id, order_id, item_id, qty::float, lot_code, line_no FROM wms.order_line WHERE id = ${lineId} FOR UPDATE`;
  const order = await loadOrder(ctx, line!.order_id);
  const action = forced ?? (await resolveShortageAction(ctx, order));
  let backorderNumber: string | null = null;
  if (action === 'cancel_line') {
    await cancelLine(ctx, line!.id, reason);
  } else {
    await ctx.tx`UPDATE wms.order_line SET short_qty = short_qty + ${missing}, shortage_action = ${action} WHERE id = ${line!.id}`;
    if (action === 'backorder') backorderNumber = await addToBackorder(ctx, order, line!, missing);
  }
  await ctx.audit('order.shortage', 'order_line', line!.id, null, { orderNumber: order.order_number, missing, action, reason, backorderNumber });
  await ctx.emit('order.line_short', { orderId: order.id, orderNumber: order.order_number, lineNo: line!.line_no, missing, action, backorderNumber });
  await refreshOrderStatus(ctx, order.id);
  return { action, backorderNumber };
}

/** Busca el pedido pendiente (backorder) abierto del pedido, o lo crea, y le agrega la línea. */
async function addToBackorder(ctx: CommandContext, order: OrderRow, line: { item_id: string; lot_code: string | null }, qty: number) {
  let [bo] = await ctx.tx<{ id: string; order_number: string }[]>`
    SELECT id, order_number FROM wms.outbound_order WHERE backorder_of = ${order.id} AND status = 'open' AND wave_id IS NULL ORDER BY created_at DESC LIMIT 1`;
  if (!bo) {
    const [n] = await ctx.tx<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.outbound_order WHERE backorder_of = ${order.id}`;
    const number = `${order.order_number}-BO${(n?.n ?? 0) + 1}`;
    [bo] = await ctx.tx<{ id: string; order_number: string }[]>`
      INSERT INTO wms.outbound_order (org_id, warehouse_id, owner_id, order_number, customer_id, carrier_id, ship_to, priority,
                                      requested_ship_date, backorder_of, created_by)
      VALUES (${ctx.orgId}, ${order.warehouse_id}, ${order.owner_id}, ${number}, ${order.customer_id}, ${order.carrier_id},
              ${ctx.tx.json(order.ship_to as never)}, ${order.priority}, ${order.requested_ship_date}, ${order.id}, ${ctx.actor.id})
      RETURNING id, order_number`;
  }
  const [ln] = await ctx.tx<{ n: number }[]>`SELECT coalesce(max(line_no), 0)::int + 1 AS n FROM wms.order_line WHERE order_id = ${bo!.id}`;
  await ctx.tx`INSERT INTO wms.order_line (org_id, order_id, line_no, item_id, qty, lot_code)
               VALUES (${ctx.orgId}, ${bo!.id}, ${ln!.n}, ${line.item_id}, ${qty}, ${line.lot_code})`;
  return bo!.order_number;
}

/**
 * Regresa a su ubicación lo surtido y no embarcado de una asignación: crea
 * una tarea de movimiento (preparación → ubicación original) que se confirma
 * con replenish.confirm. La asignación queda cancelada.
 */
export async function returnPickedToStock(ctx: CommandContext, allocationId: string, reason: string) {
  const [a] = await ctx.tx<{ id: string; picked_qty: number; shipped_qty: number; staged_location_id: string | null; location_id: string; lot_id: string | null;
    item_id: string; owner_id: string; warehouse_id: string; order_id: string }[]>`
    SELECT a.id, a.picked_qty::float, a.shipped_qty::float, a.staged_location_id, a.location_id, a.lot_id, ol.item_id, o.owner_id, o.warehouse_id, o.id AS order_id
    FROM wms.allocation a JOIN wms.order_line ol ON ol.id = a.order_line_id JOIN wms.outbound_order o ON o.id = ol.order_id
    WHERE a.id = ${allocationId} FOR UPDATE OF a`;
  const qty = a!.picked_qty - a!.shipped_qty;
  await ctx.tx`UPDATE wms.allocation SET status = 'cancelled' WHERE id = ${a!.id}`;
  if (qty <= 0 || !a!.staged_location_id) return null;
  const [nueva] = await ctx.tx<{ id: string }[]>`
    INSERT INTO wms.task (org_id, warehouse_id, kind, priority, item_id, owner_id, lot_id, from_location_id, to_location_id, qty,
                          payload, reference_kind, reference_id, created_by)
    VALUES (${ctx.orgId}, ${a!.warehouse_id}, 'move', 20, ${a!.item_id}, ${a!.owner_id}, ${a!.lot_id}, ${a!.staged_location_id}, ${a!.location_id}, ${qty},
            ${ctx.tx.json({ reason: t('Reacomodo: {reason}', { reason }), returnOfAllocation: a!.id })}, 'order', ${a!.order_id}, ${ctx.actor.id})
    RETURNING id`;
  return nueva!.id;
}

/** Anula líneas de caja (desempaque) sin borrarlas. */
export async function voidContainerLines(ctx: CommandContext, where: { containerId?: string; orderLineId?: string }, reason: string) {
  const rows = await ctx.tx<{ id: string; order_line_id: string; qty: number }[]>`
    UPDATE wms.container_line SET voided_at = now(), voided_by = ${ctx.actor.id}, void_reason = ${reason}
    WHERE voided_at IS NULL
      AND (${where.containerId ?? null}::uuid IS NULL OR container_id = ${where.containerId ?? null})
      AND (${where.orderLineId ?? null}::uuid IS NULL OR order_line_id = ${where.orderLineId ?? null})
    RETURNING id, order_line_id, qty::float`;
  for (const r of rows) await ctx.tx`UPDATE wms.order_line SET packed_qty = greatest(packed_qty - ${r.qty}, 0) WHERE id = ${r.order_line_id}`;
  return rows.length;
}

/** Libera lo pendiente y regresa lo surtido de las asignaciones de una línea. */
async function unwindLine(ctx: CommandContext, lineId: string, reason: string) {
  const allocs = await ctx.tx<{ id: string; balance_id: string; qty: number; picked_qty: number; shipped_qty: number; pick_task_id: string | null }[]>`
    SELECT id, balance_id, qty::float, picked_qty::float, shipped_qty::float, pick_task_id FROM wms.allocation
    WHERE order_line_id = ${lineId} AND status IN ('open','picked') FOR UPDATE`;
  let released = 0;
  const returnTasks: string[] = [];
  for (const a of allocs) {
    const open = a.qty - a.picked_qty;
    if (open > 0) {
      await release(ctx.tx, a.balance_id, open);
      released += 1;
      if (a.pick_task_id) {
        // En tareas compartidas (surtido por lote) solo se descuenta la parte de esta línea.
        await ctx.tx`UPDATE wms.task SET qty = qty - ${open},
                     status = CASE WHEN qty - ${open} <= done_qty THEN (CASE WHEN done_qty > 0 THEN 'done' ELSE 'cancelled' END) ELSE status END
                     WHERE id = ${a.pick_task_id} AND status NOT IN ('done','cancelled')`;
      }
    }
    if (a.picked_qty > a.shipped_qty) {
      const t = await returnPickedToStock(ctx, a.id, reason);
      if (t) returnTasks.push(t);
    } else {
      await ctx.tx`UPDATE wms.allocation SET status = 'cancelled' WHERE id = ${a.id}`;
    }
  }
  await voidContainerLines(ctx, { orderLineId: lineId }, reason);
  await ctx.tx`UPDATE wms.order_line SET allocated_qty = 0, picked_qty = 0, packed_qty = 0 WHERE id = ${lineId}`;
  return { released, returnTasks };
}

/** Cancela una línea completa: libera, regresa lo surtido y la deja en faltante total. */
export async function cancelLine(ctx: CommandContext, lineId: string, reason: string) {
  const out = await unwindLine(ctx, lineId, reason);
  await ctx.tx`UPDATE wms.order_line SET short_qty = qty - substituted_qty, shortage_action = 'cancel_line' WHERE id = ${lineId}`;
  return out;
}

/**
 * Desarma un pedido no embarcado: libera reservas, quita su parte de las
 * tareas abiertas, regresa lo surtido a su ubicación con tareas de reacomodo
 * y cancela sus cajas. El pedido queda listo para cancelarse o volver a planearse.
 */
export async function unwindOrder(ctx: CommandContext, orderId: string, reason: string) {
  const lines = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.order_line WHERE order_id = ${orderId} ORDER BY line_no`;
  let released = 0;
  const returnTasks: string[] = [];
  for (const l of lines) {
    const r = await unwindLine(ctx, l.id, reason);
    released += r.released;
    returnTasks.push(...r.returnTasks);
  }
  const boxes = await ctx.tx`UPDATE wms.container SET status = 'cancelled', cancel_reason = ${reason}
                             WHERE order_id = ${orderId} AND status IN ('open','closed') RETURNING id`;
  return { releasedAllocations: released, returnTasks, cancelledContainers: boxes.length };
}

const motivoFaltante = (reason: string) => t('Faltante en surtido: {reason}', { reason });

/**
 * Faltante en una tarea: quita lo que falta, opcionalmente pide conteo de la
 * ubicación, intenta asignar desde otras ubicaciones (con el mismo método de
 * la ola) y, si ya no hay, aplica la decisión ante faltante del pedido.
 */
export async function shortTask(ctx: CommandContext, t: TaskRow, missing: number, reason: string, opts: { count: boolean }) {
  const orderIds = await releaseShort(ctx, t, missing, reason);
  if (opts.count) {
    // Conteo de investigación en la ubicación: mientras esté abierto, no se asigna de ahí.
    const motivo = motivoFaltante(reason);
    await ctx.tx`INSERT INTO wms.task (org_id, warehouse_id, kind, priority, from_location_id, payload, reference_kind, reference_id, created_by)
                 VALUES (${ctx.orgId}, ${t.warehouse_id}, 'count', 10, ${t.from_location_id}, ${ctx.tx.json({ attempt: 2, blind: true, reason: motivo })},
                         'task', ${t.id}, ${ctx.actor.id})`;
  }
  return { missing, ...(await reallocateAfterShort(ctx, t, orderIds, reason)) };
}

/** Quita lo que falta de la tarea y de lo asignado en las líneas. Devuelve los pedidos tocados. */
export async function releaseShort(ctx: CommandContext, t: TaskRow, missing: number, reason: string) {
  const taken = await takeFromTask(ctx, t, missing);
  for (const x of taken) await ctx.tx`UPDATE wms.order_line SET allocated_qty = allocated_qty - ${x.take} WHERE id = ${x.orderLineId}`;
  await ctx.tx`UPDATE wms.task SET payload = payload || ${ctx.tx.json({ short: missing, shortReason: reason })} WHERE id = ${t.id}`;
  return [...new Set(taken.map((x) => x.orderId))];
}

/** Intenta asignar de nuevo (otras ubicaciones) y aplica la decisión ante faltante a lo que ya no haya. */
export async function reallocateAfterShort(ctx: CommandContext, t: TaskRow, orderIds: string[], reason: string) {
  let reallocated = 0;
  const shortages: { lineId: string; missing: number; action: ShortageAction; backorderNumber: string | null }[] = [];
  for (const orderId of orderIds) {
    const res = await allocateOrder(ctx, orderId);
    reallocated += res.allocationIds.length;
    for (const sl of res.shortLines) shortages.push({ lineId: sl.lineId, missing: sl.missing, ...(await applyShortage(ctx, sl.lineId, sl.missing, reason)) });
    await refreshOrderStatus(ctx, orderId);
  }
  if (reallocated) {
    const ws = await waveSettings(ctx, t);
    await createPickTasks(ctx, { warehouseId: t.warehouse_id, waveId: t.group_id, method: ws.method, stagingLocationId: ws.stagingLocationId, orderIds, clusterSize: ws.clusterSize });
  }
  await maybeCompleteWave(ctx, t.group_id);
  return { reallocatedAllocations: reallocated, shortages };
}

// ---------------------------------------------------------------------
// Apoyos de surtido (los usa doPick en outbound.ts)
// ---------------------------------------------------------------------

/** Lo que devuelve un surtido confirmado. */
export interface PickResult {
  movementId: number;
  done: boolean;
  remaining: number;
  orders: string[];
  task: TaskRow;
  overPick: { excess: number; action: 'kept_in_order' | 'return_to_location'; message: string } | null;
  passTo: string | null;
  putTo: { containerCode: string; cart: string | null; position: number | null } | null;
  swappedToTaskId?: string;
}

/** Sí/no que llega como booleano o como texto desde la pantalla RF ("si", "no"). */
export const yesNo = z.preprocess((v) => v === true || v === 'true' || v === 'si' || v === 'sí' || v === 'Sí' || v === 'Si', z.boolean());

/** Zona en relevo: una zona no surte hasta que las anteriores pasen el contenedor. */
export async function assertZoneTurn(ctx: CommandContext, row: TaskRow) {
  if (row.payload.method !== 'zone_pass') return;
  const [prev] = await ctx.tx<{ zone: string }[]>`
    SELECT payload->>'zone' AS zone FROM wms.task WHERE kind = 'pick' AND status IN ('open','assigned','in_progress')
      AND payload->>'orderId' = ${String(row.payload.orderId)} AND (payload->>'zoneSeq')::int < ${Number(row.payload.zoneSeq)}
    ORDER BY (payload->>'zoneSeq')::int LIMIT 1`;
  if (prev) throw conflict(t('El contenedor {containerCode} de este pedido sigue en la zona {zone}: espera a que te lo pasen.', { containerCode: String(row.payload.containerCode), zone: prev.zone }));
}

/** Mete lo surtido al contenedor del pedido (cluster / relevo): queda empacado. */
export async function packIntoTote(ctx: CommandContext, containerId: string, s: PickedShare, itemId: string, lotId: string | null, serial: string | null) {
  await ctx.tx`INSERT INTO wms.container_line (org_id, container_id, order_line_id, item_id, lot_id, serial, qty, created_by)
               VALUES (${ctx.orgId}, ${containerId}, ${s.orderLineId}, ${itemId}, ${lotId}, ${serial}, ${s.take}, ${ctx.actor.id})`;
  await ctx.tx`UPDATE wms.order_line SET packed_qty = packed_qty + ${s.take} WHERE id = ${s.orderLineId}`;
  await refreshOrderStatus(ctx, s.orderId);
}

/**
 * Lote distinto al asignado. Se permite si el ajuste lo deja, el lote no está
 * retenido, cumple la rotación (FEFO: no caduca después del asignado; FIFO:
 * no es más nuevo; FMFO: no es de fabricación posterior), la vida útil mínima
 * y el lote que pidió el cliente.
 * Fuera de rotación: con un motivo (rotationOverrideReason) y el permiso
 * pick.rotation_override, se acepta aunque no cumpla la rotación; queda en
 * la bitácora wms.rotation_override y en auditoría. La vida útil mínima, los
 * retenidos y el lote pedido por el cliente NO se pueden saltar.
 * Devuelve la tarea nueva que apunta al lote escaneado.
 */
export async function swapLot(ctx: CommandContext, row: TaskRow, loc: { id: string; code: string }, assignedCode: string, newCode: string, qty: number,
  rotationOverrideReason?: string) {
  const sctx = { warehouseId: row.warehouse_id, itemId: row.item_id, ownerId: row.owner_id };
  const allowed = (await resolveSetting<boolean>(ctx.tx, ctx.orgId, ALLOW_LOT_SWAP.key, sctx)).value;
  if (!allowed) throw invalid(t('El lote debe ser {assignedCode}.', { assignedCode }));
  type LotRow = { id: string; expiry: string | null; created_at: Date; on_hold: boolean; made: string | null };
  const [assigned] = await ctx.tx<LotRow[]>`SELECT id, expiry_date::text AS expiry, created_at, on_hold, manufactured_on::text AS made FROM wms.lot WHERE id = ${row.lot_id}`;
  const [lot] = await ctx.tx<LotRow[]>`SELECT id, expiry_date::text AS expiry, created_at, on_hold, manufactured_on::text AS made FROM wms.lot WHERE item_id = ${row.item_id} AND lot_code = ${newCode}`;
  if (!lot) throw invalid(t('El lote {newCode} no existe para este artículo. El lote asignado es {assignedCode}.', { newCode, assignedCode }));
  if (lot.on_hold) throw conflict(t('El lote {newCode} está retenido: no se puede surtir.', { newCode }));
  // Pedido de la tarea (para la rotación y la vida útil del cliente).
  const [ord] = await ctx.tx<{ customer_id: string | null; order_line_id: string; lot_code: string | null }[]>`
    SELECT o.customer_id, ol.id AS order_line_id, ol.lot_code FROM wms.allocation a JOIN wms.order_line ol ON ol.id = a.order_line_id
    JOIN wms.outbound_order o ON o.id = ol.order_id WHERE a.pick_task_id = ${row.id} AND a.status = 'open' LIMIT 1`;
  const cust = await customerRotation(ctx.tx, ord?.customer_id ?? null);
  const strategy = cust?.allocation_strategy ?? (await resolveSetting<string>(ctx.tx, ctx.orgId, ALLOCATION_STRATEGY.key, sctx)).value;
  let breaks: string | null = null;
  if (strategy === 'FEFO' && lot.expiry && assigned?.expiry && lot.expiry > assigned.expiry) {
    breaks = t('El lote {newCode} caduca el {expiry}, después que el asignado ({assignedCode}, {expiry2}). Con FEFO surte primero {assignedCode}.', { newCode, expiry: lot.expiry, assignedCode, expiry2: assigned.expiry });
  }
  if (strategy === 'FIFO' && assigned && lot.created_at > assigned.created_at) {
    breaks = t('El lote {newCode} es más nuevo que el asignado ({assignedCode}). Con FIFO surte primero {assignedCode}.', { newCode, assignedCode });
  }
  if (strategy === 'FMFO' && lot.made && assigned?.made && lot.made > assigned.made) {
    breaks = t('El lote {newCode} se fabricó el {made}, después que el asignado ({assignedCode}, {made2}). Con FMFO surte primero {assignedCode}.', { newCode, made: lot.made, assignedCode, made2: assigned.made });
  }
  if (breaks) {
    if (!rotationOverrideReason) throw invalid(t('{breaks} Si de verdad hay que surtir otro lote, un supervisor puede autorizarlo con un motivo.', { breaks }));
    if (!hasPermission(ctx.actor.permissions, 'pick.rotation_override')) {
      throw forbidden(t('Surtir fuera de rotación necesita el permiso "pick.rotation_override" (supervisión).'));
    }
  }
  const minLife = Math.max((await resolveSetting<number>(ctx.tx, ctx.orgId, MIN_SHELF_LIFE_DAYS.key, sctx)).value, cust?.min_shelf_life_days ?? 0);
  if (minLife > 0 && lot.expiry) {
    const [ok] = await ctx.tx<{ ok: boolean }[]>`SELECT ${lot.expiry}::date >= current_date + ${minLife}::int AS ok`;
    if (!ok?.ok) throw invalid(t('El lote {newCode} no cumple la vida útil mínima de {minLife} días.', { newCode, minLife }));
  }
  // Vida útil mínima del cliente en porcentaje de la vida total.
  const minPct = cust?.min_shelf_life_pct ?? 0;
  if (minPct > 0 && lot.expiry && lot.made) {
    const [ok] = await ctx.tx<{ ok: boolean }[]>`
      SELECT (${lot.expiry}::date - current_date) >= ${minPct}::numeric / 100 * (${lot.expiry}::date - ${lot.made}::date) AS ok`;
    if (!ok?.ok) throw invalid(t('El lote {newCode} no conserva el {minPct}% de su vida que pide el cliente.', { newCode, minPct }));
  }
  // Si el cliente pidió un lote específico, no se cambia.
  if (ord?.lot_code && ord.lot_code !== newCode) throw invalid(t('El cliente pidió el lote {lot_code}: no se puede surtir otro.', { lot_code: ord.lot_code }));
  const b = await loadBalance(ctx, { locationId: loc.id, itemId: row.item_id!, ownerId: row.owner_id!, lotId: lot.id });
  if (!b) throw conflict(t('No hay lote {newCode} disponible en {code}.', { newCode, code: loc.code }));
  if (breaks) {
    await ctx.tx`
      INSERT INTO wms.rotation_override (org_id, warehouse_id, item_id, order_line_id, task_id, lot_id, expected_lot_id, strategy, reason, created_by)
      VALUES (${ctx.orgId}, ${row.warehouse_id}, ${row.item_id}, ${ord?.order_line_id ?? null}, ${row.id}, ${lot.id}, ${assigned?.id ?? null},
              ${strategy}, ${rotationOverrideReason!}, ${ctx.actor.id})`;
    await ctx.audit('pick.rotation_override', 'task', row.id, { lot: assignedCode }, { lot: newCode, strategy, reason: rotationOverrideReason });
  }
  return moveTaskToSource(ctx, row, b, qty, breaks ? t('Lote {newCode} fuera de rotación: {rotationOverrideReason}', { newCode, rotationOverrideReason }) : t('Lote {newCode} en lugar de {assignedCode}', { newCode, assignedCode }));
}

/**
 * Sobre-surtido que se queda en el pedido: solo si la tarea es de un solo
 * pedido y su cliente acepta recibir de más hasta su porcentaje. El excedente
 * se toma de inventario libre (no de lo reservado para otros pedidos).
 */
export async function keepOverPick(ctx: CommandContext, row: TaskRow, src: { locationId: string; lpnId: string | null; balanceId: string | null },
  excess: number, toteId: string | null) {
  const sctx = { warehouseId: row.warehouse_id, itemId: row.item_id, ownerId: row.owner_id };
  const mode = (await resolveSetting<string>(ctx.tx, ctx.orgId, OVER_PICK_EXCESS.key, sctx)).value;
  if (mode !== 'keep_if_customer_accepts') return false;
  const lines = await ctx.tx<{ id: string; order_id: string; qty: number; over_qty: number; customer_id: string | null; balance_id: string }[]>`
    SELECT DISTINCT ON (ol.id) ol.id, ol.order_id, ol.qty::float, ol.over_qty::float, o.customer_id, a.balance_id
    FROM wms.allocation a JOIN wms.order_line ol ON ol.id = a.order_line_id JOIN wms.outbound_order o ON o.id = ol.order_id
    WHERE a.pick_task_id = ${row.id} AND a.status <> 'cancelled'`;
  if (lines.length !== 1) return false; // tarea de varios pedidos: no se sabe a quién darle el excedente
  const line = lines[0]!;
  const policy = await customerPolicy(ctx, line.customer_id);
  if (!policy?.accept_over_ship_pct) return false;
  if (((line.over_qty + excess) / line.qty) * 100 > policy.accept_over_ship_pct + 1e-9) return false;
  const [bal] = await ctx.tx<{ free: number }[]>`SELECT (qty - allocated_qty)::float AS free FROM wms.inventory_balance WHERE id = ${src.balanceId ?? line.balance_id}`;
  if ((bal?.free ?? 0) < excess) return false; // lo libre no alcanza: que se regrese
  await applyMovement(ctx, {
    type: 'pick', itemId: row.item_id!, ownerId: row.owner_id!, lotId: row.lot_id, from: { locationId: src.locationId, lpnId: src.lpnId },
    to: { locationId: row.to_location_id! }, qty: excess, reference: { kind: 'task', id: row.id }, note: t('Sobre-surtido aceptado por el cliente'),
  });
  const [a] = await ctx.tx<{ id: string }[]>`
    INSERT INTO wms.allocation (org_id, order_line_id, balance_id, location_id, lot_id, qty, picked_qty, staged_location_id, pick_task_id, status)
    VALUES (${ctx.orgId}, ${line.id}, ${src.balanceId ?? line.balance_id}, ${src.locationId}, ${row.lot_id}, ${excess}, ${excess}, ${row.to_location_id}, ${row.id}, 'picked')
    RETURNING id`;
  await ctx.tx`UPDATE wms.order_line SET over_qty = over_qty + ${excess}, allocated_qty = allocated_qty + ${excess}, picked_qty = picked_qty + ${excess}
               WHERE id = ${line.id}`;
  if (toteId) await packIntoTote(ctx, toteId, { allocationId: a!.id, orderLineId: line.id, orderId: line.order_id, take: excess }, row.item_id!, row.lot_id, null);
  await refreshOrderStatus(ctx, line.order_id);
  return true;
}

/**
 * Reabasto previo a la ola. Primero corre el reabasto normal por mínimos
 * (replenish.generate, sin cambiarlo). Luego, para cada artículo de la ola
 * cuyo slot de surtido no alcanza para la demanda, crea tareas de reabasto
 * ligadas a la ola por la diferencia (llenando hasta el máximo del slot).
 */
export async function replenishForWave(ctx: CommandContext, wave: { id: string; warehouse_id: string }, orderIds: string[]) {
  const [wh] = await ctx.tx<{ code: string }[]>`SELECT code FROM wms.warehouse WHERE id = ${wave.warehouse_id}`;
  const gen = await ctx.call<{ tasksCreated: number }>('replenish.generate', { warehouseCode: wh!.code });
  const demand = await ctx.tx<{ item_id: string; owner_id: string; qty: number }[]>`
    SELECT ol.item_id, o.owner_id, sum(ol.qty - ol.allocated_qty - ol.short_qty - ol.substituted_qty)::float AS qty
    FROM wms.order_line ol JOIN wms.outbound_order o ON o.id = ol.order_id
    WHERE o.id = ANY(${orderIds}) GROUP BY ol.item_id, o.owner_id HAVING sum(ol.qty - ol.allocated_qty - ol.short_qty - ol.substituted_qty) > 0`;
  let created = 0;
  for (const d of demand) {
    const rules = await ctx.tx<{ id: string; location_id: string; max_qty: number; current: number; free: number; pending: number }[]>`
      SELECT r.id, r.location_id, r.max_qty::float,
             coalesce((SELECT sum(qty) FROM wms.inventory_balance b WHERE b.location_id = r.location_id AND b.item_id = r.item_id AND b.status = 'available'),0)::float AS current,
             coalesce((SELECT sum(qty - allocated_qty) FROM wms.inventory_balance b WHERE b.location_id = r.location_id AND b.item_id = r.item_id AND b.status = 'available'),0)::float AS free,
             coalesce((SELECT sum(qty - done_qty) FROM wms.task t WHERE t.kind = 'replenish' AND t.to_location_id = r.location_id AND t.item_id = r.item_id
                       AND t.status IN ('open','assigned','in_progress')),0)::float AS pending
      FROM wms.replenish_rule r WHERE r.warehouse_id = ${wave.warehouse_id} AND r.item_id = ${d.item_id} AND r.archived_at IS NULL ORDER BY r.created_at`;
    let need = d.qty;
    for (const rule of rules) {
      const gap = need - rule.free - rule.pending;
      if (gap <= 0) { need = 0; break; }
      // Se trae lo que falta para la ola, o hasta el máximo del slot si es más.
      let bring = Math.max(gap, rule.max_qty - rule.current - rule.pending);
      const strategy = (await resolveSetting<string>(ctx.tx, ctx.orgId, ALLOCATION_STRATEGY.key, { warehouseId: wave.warehouse_id, itemId: d.item_id })).value;
      const sources = await ctx.tx<{ location_id: string; lot_id: string | null; free: number }[]>`
        SELECT b.location_id, b.lot_id, (b.qty - b.allocated_qty)::float AS free
        FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id LEFT JOIN wms.lot lot ON lot.id = b.lot_id
        WHERE b.item_id = ${d.item_id} AND b.warehouse_id = ${wave.warehouse_id} AND b.status = 'available' AND l.role = 'storage'
          AND b.serial IS NULL AND b.lpn_id IS NULL AND b.location_id <> ${rule.location_id} AND b.qty - b.allocated_qty > 0 AND coalesce(lot.on_hold, false) = false
          AND NOT wms.stock_on_hold(b.item_id, b.owner_id, b.lot_id, b.location_id)
        ORDER BY ${rotationOrderSql(ctx.tx, strategy)}, l.pick_sequence`;
      for (const s of sources) {
        if (bring <= 0) break;
        const qty = Math.min(bring, s.free);
        await ctx.tx`INSERT INTO wms.task (org_id, warehouse_id, kind, priority, group_id, item_id, owner_id, lot_id, from_location_id, to_location_id, qty,
                                           reference_kind, reference_id, payload, created_by)
                     VALUES (${ctx.orgId}, ${wave.warehouse_id}, 'replenish', 25, ${wave.id}, ${d.item_id}, ${d.owner_id}, ${s.lot_id}, ${s.location_id}, ${rule.location_id}, ${qty},
                             'wave', ${wave.id}, ${ctx.tx.json({ reason: t('Reabasto previo a la ola') })}, ${ctx.actor.id})`;
        bring -= qty;
        need -= qty;
        created += 1;
      }
    }
  }
  return { waveTasks: created, belowMinTasks: gen.tasksCreated };
}

/** Resumen de una ola: líneas, unidades, faltantes previstos y tareas por zona. */
export async function waveSummary(db: Db, waveId: string) {
  const [tot] = await db<{ lines: number; units: number }[]>`
    SELECT count(ol.id)::int AS lines, coalesce(sum(ol.qty), 0)::float AS units
    FROM wms.order_line ol JOIN wms.outbound_order o ON o.id = ol.order_id WHERE o.wave_id = ${waveId} AND o.status <> 'cancelled'`;
  const shortages = await db<{ order_number: string; sku: string; missing: number }[]>`
    SELECT o.order_number, it.sku, (ol.qty - ol.allocated_qty - ol.short_qty - ol.substituted_qty)::float AS missing
    FROM wms.order_line ol JOIN wms.outbound_order o ON o.id = ol.order_id JOIN wms.item it ON it.id = ol.item_id
    WHERE o.wave_id = ${waveId} AND o.status <> 'cancelled' AND ol.qty - ol.allocated_qty - ol.short_qty - ol.substituted_qty > 0
    ORDER BY o.order_number, ol.line_no`;
  const tasksByZone = await db<{ zone: string; tasks: number; units: number }[]>`
    SELECT payload->>'zone' AS zone, count(*)::int AS tasks, sum(qty)::float AS units FROM wms.task
    WHERE group_id = ${waveId} AND kind = 'pick' AND status <> 'cancelled' GROUP BY 1 ORDER BY 1`;
  return { lines: tot?.lines ?? 0, units: tot?.units ?? 0, shortages, tasksByZone };
}

// ---------------------------------------------------------------------
// Apoyos de empaque
// ---------------------------------------------------------------------

/**
 * Mete unidades de un artículo a una caja del pedido, repartidas en las
 * líneas que tienen surtido sin empacar. Rechaza lo que no es del pedido o
 * excede lo surtido (así el empaque también verifica el surtido).
 */
export async function packUnits(ctx: CommandContext, p: { containerId: string; orderId: string; item: { id: string; sku: string }; units: number; lotId: string | null; serial: string | null }) {
  const lines = await ctx.tx<{ id: string; available: number }[]>`
    SELECT id, (picked_qty - packed_qty)::float AS available FROM wms.order_line
    WHERE order_id = ${p.orderId} AND item_id = ${p.item.id} AND picked_qty > packed_qty ORDER BY line_no FOR UPDATE`;
  const total = lines.reduce((s, l) => s + l.available, 0);
  if (!lines.length) throw invalid(t('{sku} no está surtido para este pedido (o ya está todo empacado).', { sku: p.item.sku }));
  if (p.units > total) throw invalid(t('Solo hay {total} de {sku} surtidos sin empacar.', { total, sku: p.item.sku }));
  let left = p.units;
  for (const l of lines) {
    if (left <= 0) break;
    const take = Math.min(left, l.available);
    await ctx.tx`UPDATE wms.order_line SET packed_qty = packed_qty + ${take} WHERE id = ${l.id}`;
    await ctx.tx`INSERT INTO wms.container_line (org_id, container_id, order_line_id, item_id, lot_id, serial, qty, created_by)
                 VALUES (${ctx.orgId}, ${p.containerId}, ${l.id}, ${p.item.id}, ${p.lotId}, ${p.serial}, ${take}, ${ctx.actor.id})`;
    left -= take;
  }
  await refreshOrderStatus(ctx, p.orderId);
}

/** Volumen de una pieza en litros, de los atributos del artículo (volumeL, o largo×ancho×alto en cm). */
export function itemVolumeL(attributes: Record<string, unknown> | null | undefined): number | null {
  const a = attributes ?? {};
  const v = Number(a.volumeL);
  if (v > 0) return v;
  const l = Number(a.lengthCm), w = Number(a.widthCm), h = Number(a.heightCm);
  if (l > 0 && w > 0 && h > 0) return (l * w * h) / 1000;
  return null;
}

/**
 * Peso esperado de un contenedor: caja vacía + artículos + cajas encima (si
 * es tarima). Null si algún artículo no tiene peso registrado.
 */
export async function expectedWeight(ctx: CommandContext, containerId: string): Promise<number | null> {
  // Tara, contenido y cajas de adentro en una sola ida y vuelta a la base.
  const [[c], [lines], kids] = await Promise.all([
    ctx.tx<{ tare: number | null }[]>`
      SELECT ct.tare_kg::float AS tare FROM wms.container c LEFT JOIN wms.carton_type ct ON ct.id = c.carton_type_id WHERE c.id = ${containerId}`,
    ctx.tx<{ kg: number | null; missing: number }[]>`
      SELECT sum(cl.qty * it.weight_kg)::float AS kg, count(*) FILTER (WHERE it.weight_kg IS NULL)::int AS missing
      FROM wms.container_line cl JOIN wms.item it ON it.id = cl.item_id WHERE cl.container_id = ${containerId} AND cl.voided_at IS NULL`,
    ctx.tx<{ id: string; weight_kg: number | null }[]>`
      SELECT id, weight_kg::float FROM wms.container WHERE parent_container_id = ${containerId} AND status <> 'cancelled'`,
  ]);
  if ((lines?.missing ?? 0) > 0) return null;
  let total = (c?.tare ?? 0) + (lines?.kg ?? 0);
  for (const k of kids) {
    const w = k.weight_kg ?? (await expectedWeight(ctx, k.id));
    if (w == null) return null;
    total += w;
  }
  return Math.round(total * 1000) / 1000;
}
