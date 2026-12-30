// Cargas de camión (load building, carga física, cierre con sello y salida).
//
// Flujo normal:
//   1. Planear: load.create (unidad, capacidad, andén, ventana, paradas) y
//      load.assign (pedidos a una parada). Se puede planear antes de surtir.
//   2. Cargar: load.start + load.scan en la pistola, contenedor por contenedor.
//      La última parada va hasta adentro del camión (se carga primero).
//   3. Cerrar: load.close con número de sello (o cierre parcial con motivo y
//      aprobación de otra persona).
//   4. Embarcar: load.ship llama a shipment.ship por cada parada y dueño.
//
// Excepciones con su comando: quitar un contenedor ya cargado
// (load.unload_container), quitar un pedido (load.unassign), cambiar andén o
// unidad a media carga, reabrir una carga cerrada y cancelar una carga.
//
// Importante: cargar NO mueve inventario. Lo empacado sigue en su ubicación
// de preparación hasta que load.ship lo embarca; así el libro de movimientos
// no cambia si una carga se cancela o se reabre.
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { defineSetting, resolveSetting } from '../core/config.js';
import { conflict, invalid, missing } from '../core/errors.js';
import type { CommandContext } from '../core/types.js';
import type { Db } from '../db/client.js';
import { locationByCode, warehouseForCommand } from './lookup.js';
import { renderLoadDocument } from './load-documents.js';
import { stageOn } from './process-gates.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);
const reason = z.string().trim().min(3).max(300);
const text = z.string().trim().max(200).optional();
const shipToSchema = z.object({
  name: text, contact: text, phone: text, street: text, city: text, state: text, postalCode: text, country: text, reference: text,
});
const vehicleType = z.enum(['dry_van', 'reefer', 'flatbed', 'van']);
const VEHICLE_LABEL: Record<string, string> = { dry_van: m('caja seca'), reefer: m('caja refrigerada'), flatbed: m('plataforma'), van: m('camioneta') };

// ---------------------------------------------------------------------
// Ajustes (configuración multinivel)
// ---------------------------------------------------------------------

export const LOAD_CAPACITY_RULE = defineSetting({
  key: 'load.capacity_rule',
  label: m('Capacidad de la unidad excedida'),
  description: m('Qué hacer cuando lo asignado a una carga pasa el peso, volumen o posiciones de tarima de la unidad: avisar o bloquear.'),
  default: 'block' as 'warn' | 'block',
  schema: z.enum(['warn', 'block']),
  scopes: ['org', 'warehouse'],
});

export const LOAD_SEQUENCE_RULE = defineSetting({
  key: 'load.stop_sequence_rule',
  label: m('Secuencia de paradas al cargar'),
  description: m('La última entrega va hasta adentro del camión. Si se sube algo de una parada anterior mientras faltan contenedores de una posterior: no revisar, avisar o bloquear.'),
  default: 'warn' as 'off' | 'warn' | 'block',
  schema: z.enum(['off', 'warn', 'block']),
  scopes: ['org', 'warehouse'],
});

export const LOAD_REQUIRE_SEAL = defineSetting({
  key: 'load.require_seal',
  label: m('Exigir sello al cerrar la carga'),
  description: m('Si está activo, una carga solo se cierra con número de sello (las camionetas de reparto a veces no llevan).'),
  default: true,
  schema: z.boolean(),
  scopes: ['org', 'warehouse'],
});

export const LOAD_SEAL_PATTERN = defineSetting({
  key: 'load.seal_pattern',
  label: m('Formato del número de sello'),
  description: m('Expresión regular que debe cumplir el número de sello (por defecto, de 4 a 20 letras mayúsculas, números o guiones).'),
  default: '^[A-Z0-9-]{4,20}$',
  schema: z.string().min(1).max(100).refine((p) => {
    try {
      new RegExp(p);
      return true;
    } catch {
      return false;
    }
  }, m('No es una expresión regular válida.')),
  scopes: ['org', 'warehouse'],
});

export const LOAD_ALLOW_PARTIAL_ORDERS = defineSetting({
  key: 'load.allow_partial_orders',
  label: m('Cargar pedidos surtidos a medias'),
  description: m('Si está activo, se puede subir un pedido que no se surtió completo (lo faltante se queda pendiente). Si no, el pedido debe estar surtido y empacado completo.'),
  default: false,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'owner'],
});

// ---------------------------------------------------------------------
// Lecturas de apoyo
// ---------------------------------------------------------------------

export interface LoadRow {
  id: string;
  warehouse_id: string;
  load_number: string;
  status: 'planned' | 'loading' | 'closed' | 'shipped' | 'cancelled';
  carrier_id: string | null;
  vehicle_type: string;
  max_weight_kg: number | null;
  max_volume_m3: number | null;
  max_pallet_positions: number | null;
  trailer_number: string | null;
  plates: string | null;
  dock_location_id: string | null;
  departure_to: Date | null;
  seal_number: string | null;
}

async function loadById(ctx: CommandContext, id: string, lock = true): Promise<LoadRow> {
  const rows = lock
    ? await ctx.tx<LoadRow[]>`SELECT * FROM wms.load WHERE id = ${id} AND org_id = ${ctx.orgId} FOR UPDATE`
    : await ctx.tx<LoadRow[]>`SELECT * FROM wms.load WHERE id = ${id} AND org_id = ${ctx.orgId}`;
  if (!rows[0]) throw missing(t('No encontré la carga.'));
  return rows[0];
}

/** Alcance de un comando que recibe loadId: el almacén de la carga. */
async function loadScope(ctx: CommandContext, loadId: string) {
  return { warehouseId: (await loadById(ctx, loadId, false)).warehouse_id };
}

const STATUS_TEXT: Record<string, string> = {
  planned: m('planeada'), loading: m('en carga'), closed: m('cerrada con sello'), shipped: m('embarcada'), cancelled: m('cancelada'),
};

/** Revisa que la carga esté en uno de los estados permitidos; si no, explica qué hacer. */
function assertStatus(load: LoadRow, allowed: LoadRow['status'][], action: string) {
  if (allowed.includes(load.status)) return;
  const hint = load.status === 'closed' ? ' ' + t('Para cambiarla hay que reabrirla (con motivo y aprobación).') : '';
  throw conflict(t('La carga {load_number} está {status}: no se puede {action}.{hint}', { load_number: load.load_number, status: t(STATUS_TEXT[load.status] ?? load.status), action, hint }));
}

async function setting<T>(ctx: CommandContext, key: string, load: { warehouse_id: string }, ownerId?: string | null) {
  return (await resolveSetting<T>(ctx.tx, ctx.orgId, key, { warehouseId: load.warehouse_id, ownerId: ownerId ?? null })).value;
}

async function carrierIdByCode(ctx: CommandContext, carrierCode?: string) {
  if (!carrierCode) return null;
  const [c] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${ctx.orgId} AND kind = 'carrier' AND code = ${carrierCode} AND archived_at IS NULL`;
  if (!c) throw missing(t('No encontré el transportista "{carrierCode}".', { carrierCode }));
  return c.id;
}

/** El andén de una carga debe ser una ubicación de embarque o preparación. */
async function dockByCode(ctx: CommandContext, warehouseId: string, dockCode: string) {
  const dock = await locationByCode(ctx.tx, warehouseId, dockCode);
  if (!['shipping', 'staging'].includes(dock.role)) throw invalid(t('{code} no es un andén de embarque.', { code: dock.code }));
  return dock;
}

interface OrderState {
  order_id: string;
  order_number: string;
  owner_id: string;
  status: string;
  unpacked: number;
  open_boxes: number;
  closed_boxes: number;
}

async function orderState(ctx: CommandContext, orderId: string): Promise<OrderState> {
  const [o] = await ctx.tx<OrderState[]>`
    SELECT o.id AS order_id, o.order_number, o.owner_id, o.status,
           (SELECT coalesce(sum(picked_qty - packed_qty), 0)::float FROM wms.order_line WHERE order_id = o.id) AS unpacked,
           (SELECT count(*)::int FROM wms.container WHERE order_id = o.id AND status = 'open') AS open_boxes,
           (SELECT count(*)::int FROM wms.container WHERE order_id = o.id AND status = 'closed') AS closed_boxes
    FROM wms.outbound_order o WHERE o.id = ${orderId}`;
  return o!;
}

/**
 * ¿El pedido ya se puede subir al camión? Devuelve el motivo si no, o null.
 * Listo = surtido completo (o a medias si el ajuste lo permite), todo lo
 * surtido metido en cajas y todas sus cajas cerradas.
 */
function orderProblem(o: OrderState, allowPartial: boolean): string | null {
  const n = o.order_number;
  if (o.status === 'cancelled') return t('El pedido {n} se canceló.', { n });
  if (o.status === 'shipped') return t('El pedido {n} ya se embarcó.', { n });
  if (o.status === 'picking' && !allowPartial) return t('El pedido {n} no está surtido completo.', { n });
  if (!['picked', 'packed', 'picking'].includes(o.status)) return t('El pedido {n} todavía no se surte (está {status}).', { n, status: o.status });
  if (o.unpacked > 0) return t('El pedido {n} tiene {unpacked} piezas surtidas sin empacar.', { n, unpacked: o.unpacked });
  if (o.open_boxes > 0) return t('El pedido {n} tiene {open_boxes} caja(s) abierta(s): ciérralas en empaque.', { n, open_boxes: o.open_boxes });
  if (o.closed_boxes === 0) return t('El pedido {n} no tiene cajas ni tarimas cerradas.', { n });
  return null;
}

/** Contenedores que deben ir en la carga (cajas cerradas de sus pedidos) y si ya subieron. */
interface ExpectedRow {
  load_order_id: string;
  order_id: string;
  order_number: string;
  owner_id: string;
  stop_sequence: number;
  stop_name: string;
  container_id: string | null;
  container_code: string | null;
  container_status: string | null;
  loaded: boolean;
}

async function expectedContainers(db: Db, loadId: string): Promise<ExpectedRow[]> {
  return db<ExpectedRow[]>`
    SELECT lo.id AS load_order_id, lo.order_id, o.order_number, o.owner_id, s.sequence AS stop_sequence, s.name AS stop_name,
           c.id AS container_id, c.code AS container_code, c.status AS container_status,
           EXISTS (SELECT 1 FROM wms.load_container lc WHERE lc.container_id = c.id AND lc.load_id = lo.load_id AND lc.status = 'loaded') AS loaded
    FROM wms.load_order lo JOIN wms.load_stop s ON s.id = lo.stop_id JOIN wms.outbound_order o ON o.id = lo.order_id
    LEFT JOIN wms.container c ON c.order_id = lo.order_id AND c.status IN ('open','closed')
    WHERE lo.load_id = ${loadId} AND lo.status = 'assigned'
    ORDER BY s.sequence DESC, o.order_number, c.code`;
}

// ---------------------------------------------------------------------
// Capacidad de la unidad
// ---------------------------------------------------------------------

interface Totals { weightKg: number; volumeM3: number; palletPositions: number; orders: number }

/**
 * Peso, volumen y posiciones de lo asignado. El peso sale de las cajas si
 * el pedido ya está empacado (peso capturado o, si no, artículo × cantidad);
 * si todavía no se empaca, se estima con el peso de los artículos pedidos.
 */
async function loadTotals(db: Db, loadId: string): Promise<Totals> {
  const rows = await db<{ volume_m3: number; pallet_positions: number; status: string; unpacked: number; box_weight: number | null; line_weight: number }[]>`
    SELECT lo.volume_m3::float, lo.pallet_positions::float, o.status,
           (SELECT coalesce(sum(picked_qty - packed_qty), 0)::float FROM wms.order_line WHERE order_id = o.id) AS unpacked,
           (SELECT sum(coalesce(c.weight_kg,
                     (SELECT sum(cl.qty * coalesce(it.weight_kg, 0)) FROM wms.container_line cl JOIN wms.item it ON it.id = cl.item_id WHERE cl.container_id = c.id), 0))::float
              FROM wms.container c WHERE c.order_id = o.id AND c.status IN ('open','closed')) AS box_weight,
           (SELECT coalesce(sum((l.qty - l.short_qty) * coalesce(it.weight_kg, 0)), 0)::float
              FROM wms.order_line l JOIN wms.item it ON it.id = l.item_id WHERE l.order_id = o.id) AS line_weight
    FROM wms.load_order lo JOIN wms.outbound_order o ON o.id = lo.order_id
    WHERE lo.load_id = ${loadId} AND lo.status = 'assigned'`;
  const t: Totals = { weightKg: 0, volumeM3: 0, palletPositions: 0, orders: rows.length };
  for (const r of rows) {
    const packed = r.box_weight !== null && r.unpacked === 0 && ['picked', 'packed'].includes(r.status);
    t.weightKg += packed ? r.box_weight! : r.line_weight;
    t.volumeM3 += r.volume_m3;
    t.palletPositions += r.pallet_positions;
  }
  const round = (n: number) => Math.round(n * 1000) / 1000;
  return { weightKg: round(t.weightKg), volumeM3: round(t.volumeM3), palletPositions: round(t.palletPositions), orders: t.orders };
}

function capacityProblems(load: LoadRow, entry: Totals): string[] {
  const out: string[] = [];
  // La etiqueta pasa por t() para que salga en el idioma de la persona (y no en español dentro de la frase).
  const label = VEHICLE_LABEL[load.vehicle_type];
  const unit = label ? t(label) : load.vehicle_type;
  if (load.max_weight_kg && entry.weightKg > load.max_weight_kg) out.push(t('La carga pesa {weightKg} kg y la {unit} aguanta {max_weight_kg} kg.', { weightKg: entry.weightKg, unit, max_weight_kg: load.max_weight_kg }));
  if (load.max_volume_m3 && entry.volumeM3 > load.max_volume_m3) out.push(t('La carga ocupa {volumeM3} m³ y la {unit} tiene {max_volume_m3} m³.', { volumeM3: entry.volumeM3, unit, max_volume_m3: load.max_volume_m3 }));
  if (load.max_pallet_positions && entry.palletPositions > load.max_pallet_positions) {
    out.push(t('La carga usa {palletPositions} posiciones de tarima y la {unit} tiene {max_pallet_positions}.', { palletPositions: entry.palletPositions, unit, max_pallet_positions: load.max_pallet_positions }));
  }
  return out;
}

/** Revisa la capacidad: bloquea o devuelve avisos según el ajuste load.capacity_rule. */
async function checkCapacity(ctx: CommandContext, load: LoadRow) {
  const totals = await loadTotals(ctx.tx, load.id);
  const problems = capacityProblems(load, totals);
  if (problems.length) {
    const rule = await setting<string>(ctx, LOAD_CAPACITY_RULE.key, load);
    if (rule === 'block') throw conflict(t('{problems} Quita pedidos o cambia la unidad.', { problems: problems.join(' ') }), { totals });
  }
  return { totals, warnings: problems };
}

// ---------------------------------------------------------------------
// Detalle completo (pantalla, documentos y eventos)
// ---------------------------------------------------------------------

export interface LoadDetail {
  header: Record<string, any>;
  totals: Totals;
  stops: {
    id: string; sequence: number; name: string; customer_name: string | null; ship_to: Record<string, unknown>; shipment_numbers: string[];
    orders: {
      order_id: string; order_number: string; status: string; owner_code: string; load_status: string; shipment_number: string | null;
      volume_m3: number; pallet_positions: number; staged_at: string[];
      containers: { id: string; code: string; status: string; weight_kg: number; units: number; loaded: boolean; loaded_at: Date | null;
        lines: { sku: string; description: string; qty: number; lot_code: string | null }[] }[];
    }[];
  }[];
  progress: { expected: number; loaded: number };
}

export async function loadDetail(db: Db, orgId: string, loadId: string): Promise<LoadDetail> {
  const [header] = await db<Record<string, any>[]>`
    SELECT l.id, l.load_number, l.status, l.vehicle_type, l.max_weight_kg::float, l.max_volume_m3::float, l.max_pallet_positions,
           l.trailer_number, l.plates, l.trailer_id, l.driver_name, l.departure_from, l.departure_to, l.seal_number, l.sealed_at,
           l.voided_seals, l.partial_close_reason, l.closed_at, l.shipped_at, l.cancel_reason, l.notes, l.created_at,
           w.code AS warehouse_code, w.name AS warehouse_name, w.address AS warehouse_address,
           p.code AS carrier_code, p.name AS carrier_name, d.code AS dock_code,
           su.display_name AS sealed_by_name
    FROM wms.load l JOIN wms.warehouse w ON w.id = l.warehouse_id
    LEFT JOIN wms.partner p ON p.id = l.carrier_id LEFT JOIN wms.location d ON d.id = l.dock_location_id
    LEFT JOIN wms.app_user su ON su.id = l.sealed_by
    WHERE l.id = ${loadId} AND l.org_id = ${orgId}`;
  if (!header) throw missing(t('No encontré la carga.'));
  const stops = await db<{ id: string; sequence: number; name: string; customer_name: string | null; ship_to: Record<string, unknown>; shipment_numbers: string[] }[]>`
    SELECT s.id, s.sequence, s.name, c.name AS customer_name, s.ship_to, s.shipment_numbers
    FROM wms.load_stop s LEFT JOIN wms.partner c ON c.id = s.customer_id
    WHERE s.load_id = ${loadId} AND s.archived_at IS NULL ORDER BY s.sequence`;
  // Pedidos vivos o ya embarcados (los quitados no salen en documentos).
  const orders = await db<{ stop_id: string; order_id: string; order_number: string; status: string; owner_code: string; load_status: string;
    shipment_number: string | null; volume_m3: number; pallet_positions: number; staged_at: string[] | null }[]>`
    SELECT lo.stop_id, o.id AS order_id, o.order_number, o.status, ow.code AS owner_code, lo.status AS load_status, lo.shipment_number,
           lo.volume_m3::float, lo.pallet_positions::float,
           (SELECT array_agg(DISTINCT sl.code ORDER BY sl.code) FROM wms.allocation a JOIN wms.order_line ol ON ol.id = a.order_line_id
              JOIN wms.location sl ON sl.id = a.staged_location_id WHERE ol.order_id = o.id) AS staged_at
    FROM wms.load_order lo JOIN wms.outbound_order o ON o.id = lo.order_id JOIN wms.owner ow ON ow.id = o.owner_id
    WHERE lo.load_id = ${loadId} AND lo.status IN ('assigned','shipped') ORDER BY o.order_number`;
  const orderIds = orders.map((o) => o.order_id);
  const containers = await db<{ id: string; order_id: string; code: string; status: string; weight_kg: number; units: number; loaded: boolean; loaded_at: Date | null }[]>`
    SELECT c.id, c.order_id, c.code, c.status,
           coalesce(c.weight_kg, (SELECT sum(cl.qty * coalesce(it.weight_kg, 0)) FROM wms.container_line cl JOIN wms.item it ON it.id = cl.item_id WHERE cl.container_id = c.id), 0)::float AS weight_kg,
           (SELECT coalesce(sum(qty), 0)::float FROM wms.container_line cl WHERE cl.container_id = c.id) AS units,
           lc.id IS NOT NULL AS loaded, lc.loaded_at
    FROM wms.container c
    LEFT JOIN wms.load_container lc ON lc.container_id = c.id AND lc.load_id = ${loadId} AND lc.status IN ('loaded','shipped')
    WHERE c.order_id = ANY(${orderIds}) AND (c.status IN ('open','closed') OR lc.id IS NOT NULL)
    ORDER BY c.code`;
  const lines = await db<{ container_id: string; sku: string; description: string; qty: number; lot_code: string | null }[]>`
    SELECT cl.container_id, it.sku, it.description, sum(cl.qty)::float AS qty, lot.lot_code
    FROM wms.container_line cl JOIN wms.item it ON it.id = cl.item_id LEFT JOIN wms.lot lot ON lot.id = cl.lot_id
    WHERE cl.container_id = ANY(${containers.map((c) => c.id)})
    GROUP BY cl.container_id, it.sku, it.description, lot.lot_code ORDER BY it.sku`;
  let expected = 0;
  let loaded = 0;
  const outStops = stops.map((s) => ({
    ...s,
    orders: orders.filter((o) => o.stop_id === s.id).map(({ stop_id: _stop, ...o }) => ({
      ...o,
      staged_at: o.staged_at ?? [],
      containers: containers.filter((c) => c.order_id === o.order_id).map(({ order_id: _order, ...c }) => {
        if (o.load_status === 'assigned') {
          expected += 1;
          if (c.loaded) loaded += 1;
        }
        return { ...c, lines: lines.filter((l) => l.container_id === c.id).map(({ container_id: _c, ...l }) => l) };
      }),
    })),
  }));
  return { header, totals: await loadTotals(db, loadId), stops: outStops, progress: { expected, loaded } };
}

/** Datos para el evento (EDI 856 / aviso de embarque), con detalle por parada. */
function eventPayload(d: LoadDetail) {
  const h = d.header;
  return {
    loadId: h.id, loadNumber: h.load_number, warehouseCode: h.warehouse_code, carrierCode: h.carrier_code ?? null, carrierName: h.carrier_name ?? null,
    vehicleType: h.vehicle_type, trailerNumber: h.trailer_number ?? null, plates: h.plates ?? null, sealNumber: h.seal_number ?? null,
    totals: d.totals,
    stops: d.stops.filter((s) => s.orders.length).map((s) => ({
      sequence: s.sequence, name: s.name, shipTo: s.ship_to, shipmentNumbers: s.shipment_numbers,
      orders: s.orders.map((o) => ({
        orderNumber: o.order_number, shipmentNumber: o.shipment_number,
        containers: o.containers.filter((c) => c.loaded).map((c) => ({ code: c.code, weightKg: c.weight_kg, lines: c.lines.map((l) => ({ sku: l.sku, qty: l.qty, lotCode: l.lot_code })) })),
      })),
    })),
  };
}

// ---------------------------------------------------------------------
// Cierre: qué falta para poder cerrar
// ---------------------------------------------------------------------

interface CloseCheck {
  missing: ExpectedRow[];            // contenedores que no han subido
  notReady: { order_number: string; problem: string; anyLoaded: boolean }[];
  cancelledEmpty: ExpectedRow[];     // pedidos cancelados sin nada arriba (se quitan solos)
  loadedCount: number;
}

async function closeCheck(ctx: CommandContext, load: LoadRow): Promise<CloseCheck> {
  const rows = await expectedContainers(ctx.tx, load.id);
  const byOrder = new Map<string, ExpectedRow[]>();
  for (const r of rows) byOrder.set(r.order_id, [...(byOrder.get(r.order_id) ?? []), r]);
  const out: CloseCheck = { missing: [], notReady: [], cancelledEmpty: [], loadedCount: rows.filter((r) => r.loaded).length };
  for (const [orderId, list] of byOrder) {
    const st = await orderState(ctx, orderId);
    const anyLoaded = list.some((r) => r.loaded);
    if (st.status === 'cancelled' && !anyLoaded) {
      out.cancelledEmpty.push(list[0]!);
      continue;
    }
    const allowPartial = await setting<boolean>(ctx, LOAD_ALLOW_PARTIAL_ORDERS.key, load, st.owner_id);
    const problem = orderProblem(st, allowPartial);
    if (problem) out.notReady.push({ order_number: st.order_number, problem, anyLoaded });
    for (const r of list) if (r.container_id && !r.loaded) out.missing.push(r);
  }
  return out;
}

function describeMissing(c: CloseCheck) {
  const parts: string[] = [];
  if (c.missing.length) {
    const sample = c.missing.slice(0, 5).map((m) => t('{container} (pedido {order}, parada {stop})', { container: m.container_code, order: m.order_number, stop: m.stop_sequence })).join(', ');
    parts.push(t('Faltan {n} contenedor(es) por subir: {sample}.', { n: c.missing.length, sample: sample + (c.missing.length > 5 ? '…' : '') }));
  }
  for (const n of c.notReady) parts.push(n.problem);
  return parts.join(' ');
}

// ---------------------------------------------------------------------
// Registro de comandos y consultas
// ---------------------------------------------------------------------

/**
 * Enlace con el patio (patio.ts): si el remolque de la carga está registrado
 * dentro del patio, le avisa el estado de la carga y el sello, y deja ligado
 * el remolque a la carga (trailer_id). Si el remolque no pasó por caseta (por
 * ejemplo, carga en vivo sin control de patio), no hace nada.
 */
async function syncYard(ctx: CommandContext, loadId: string, status: 'loading' | 'closed' | 'none', seal: { action: 'apply' | 'remove'; number?: string | null } | null) {
  const [l] = await ctx.tx<{ load_number: string; trailer_number: string | null; warehouse_id: string; warehouse_code: string; carrier_code: string | null }[]>`
    SELECT l.load_number, l.trailer_number, l.warehouse_id, w.code AS warehouse_code, p.code AS carrier_code
    FROM wms.load l JOIN wms.warehouse w ON w.id = l.warehouse_id LEFT JOIN wms.partner p ON p.id = l.carrier_id WHERE l.id = ${loadId}`;
  if (!l?.trailer_number) return;
  const eq = await ctx.tx<{ id: string; carrier_code: string | null }[]>`
    SELECT e.id, p.code AS carrier_code FROM wms.yard_equipment e LEFT JOIN wms.partner p ON p.id = e.carrier_id
    WHERE e.org_id = ${ctx.orgId} AND e.warehouse_id = ${l.warehouse_id} AND e.departed_at IS NULL AND upper(e.number) = upper(${l.trailer_number})`;
  // Ninguno o varios con ese número (de distintos transportistas): mejor no adivinar.
  const match = eq.length === 1 ? eq[0]! : eq.find((e) => e.carrier_code && e.carrier_code === l.carrier_code);
  if (!match) return;
  await ctx.tx`UPDATE wms.load SET trailer_id = ${match.id} WHERE id = ${loadId}`;
  const ref = { warehouseCode: l.warehouse_code, number: l.trailer_number, carrierCode: match.carrier_code ?? undefined };
  if (seal?.action === 'remove') await ctx.call('yard.seal_record', { ...ref, action: 'remove' });
  await ctx.call('yard.load_update', { ...ref, loadReference: l.load_number, status });
  if (seal?.action === 'apply' && seal.number) await ctx.call('yard.seal_record', { ...ref, action: 'apply', sealNumber: seal.number });
}

export function registerLoads(r: Registry) {
  const stopInput = z.object({
    sequence: z.coerce.number().int().positive().optional(), name: z.string().trim().min(1).max(120),
    customerCode: code.optional(), shipTo: shipToSchema.default({}),
  });
  const capacity = {
    maxWeightKg: z.coerce.number().positive().optional(),
    maxVolumeM3: z.coerce.number().positive().optional(),
    maxPalletPositions: z.coerce.number().int().positive().optional(),
  };
  const when = z.string().datetime({ offset: true });

  async function customerId(ctx: CommandContext, c?: string) {
    if (!c) return null;
    const [p] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${ctx.orgId} AND kind = 'customer' AND code = ${c} AND archived_at IS NULL`;
    if (!p) throw missing(t('No encontré el cliente "{c}".', { c }));
    return p.id;
  }

  async function insertStop(ctx: CommandContext, loadId: string, s: z.infer<typeof stopInput>) {
    const used = await ctx.tx<{ sequence: number }[]>`SELECT sequence FROM wms.load_stop WHERE load_id = ${loadId} AND archived_at IS NULL`;
    const sequence = s.sequence ?? Math.max(0, ...used.map((u) => u.sequence)) + 1;
    if (used.some((u) => u.sequence === sequence)) throw conflict(t('Ya hay una parada {sequence} en esta carga.', { sequence }));
    const [row] = await ctx.tx<{ id: string }[]>`
      INSERT INTO wms.load_stop (org_id, load_id, sequence, name, customer_id, ship_to, created_by)
      VALUES (${ctx.orgId}, ${loadId}, ${sequence}, ${s.name}, ${await customerId(ctx, s.customerCode)}, ${ctx.tx.json(s.shipTo as never)}, ${ctx.actor.id})
      RETURNING id`;
    return { id: row!.id, sequence };
  }

  // ---------------- Planeación ----------------
  r.command({
    name: 'load.create',
    description: m('Planea una carga: transportista, unidad con su capacidad, remolque o placas, andén, ventana de salida y paradas.'),
    input: z.object({
      warehouseCode: code, loadNumber: code.optional(), carrierCode: code.optional(), vehicleType: vehicleType.default('dry_van'),
      ...capacity,
      trailerNumber: z.string().trim().max(40).optional(), plates: z.string().trim().max(20).optional(),
      driverName: z.string().trim().max(120).optional(), dockLocationCode: code.optional(),
      departureFrom: when.optional(), departureTo: when.optional(), notes: z.string().trim().max(500).optional(),
      stops: z.array(stopInput).max(100).default([]),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseForCommand(ctx, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseForCommand(ctx, i.warehouseCode);
      if (i.departureFrom && i.departureTo && new Date(i.departureTo) < new Date(i.departureFrom)) {
        throw invalid(t('La ventana de salida termina antes de empezar.'));
      }
      const dock = i.dockLocationCode ? await dockByCode(ctx, w.id, i.dockLocationCode) : null;
      let number = i.loadNumber;
      if (!number) {
        const [seq] = await ctx.tx<{ n: number }[]>`SELECT nextval('wms.load_number_seq')::int AS n`;
        number = `CAR-${String(seq!.n).padStart(6, '0')}`;
      }
      const [exists] = await ctx.tx`SELECT 1 FROM wms.load WHERE org_id = ${ctx.orgId} AND load_number = ${number}`;
      if (exists) throw conflict(t('Ya existe la carga {number}.', { number }));
      const [l] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.load (org_id, warehouse_id, load_number, carrier_id, vehicle_type, max_weight_kg, max_volume_m3, max_pallet_positions,
                              trailer_number, plates, driver_name, dock_location_id, departure_from, departure_to, notes, created_by)
        VALUES (${ctx.orgId}, ${w.id}, ${number}, ${await carrierIdByCode(ctx, i.carrierCode)}, ${i.vehicleType}, ${i.maxWeightKg ?? null},
                ${i.maxVolumeM3 ?? null}, ${i.maxPalletPositions ?? null}, ${i.trailerNumber ?? null}, ${i.plates ?? null}, ${i.driverName ?? null},
                ${dock?.id ?? null}, ${i.departureFrom ?? null}, ${i.departureTo ?? null}, ${i.notes ?? null}, ${ctx.actor.id})
        RETURNING id`;
      const stops = [];
      for (const s of i.stops) stops.push(await insertStop(ctx, l!.id, s));
      await ctx.audit('load.create', 'load', l!.id, null, { ...i, loadNumber: number });
      await ctx.emit('load.planned', { loadId: l!.id, loadNumber: number });
      return { loadId: l!.id, loadNumber: number, stops };
    },
  });

  r.command({
    name: 'load.update',
    description: m('Cambia transportista, chofer, ventana de salida o notas de una carga que no ha salido.'),
    input: z.object({
      loadId: z.string().uuid(), carrierCode: code.optional(), driverName: z.string().trim().max(120).optional(),
      departureFrom: when.optional(), departureTo: when.optional(), notes: z.string().trim().max(500).optional(),
    }),
    scope: (i, ctx) => loadScope(ctx, i.loadId),
    async handler(ctx, i) {
      const load = await loadById(ctx, i.loadId);
      assertStatus(load, ['planned', 'loading'], t('cambiar'));
      const [before] = await ctx.tx<{ carrier_id: string | null; driver_name: string | null; departure_from: Date | null; departure_to: Date | null }[]>`
        SELECT carrier_id, driver_name, departure_from, departure_to FROM wms.load WHERE id = ${load.id}`;
      const from = i.departureFrom ? new Date(i.departureFrom) : before!.departure_from;
      const to = i.departureTo ? new Date(i.departureTo) : before!.departure_to;
      if (from && to && to < from) throw invalid(t('La ventana de salida termina antes de empezar.'));
      await ctx.tx`UPDATE wms.load SET carrier_id = coalesce(${await carrierIdByCode(ctx, i.carrierCode)}, carrier_id),
                   driver_name = coalesce(${i.driverName ?? null}, driver_name), departure_from = ${from}, departure_to = ${to},
                   notes = coalesce(${i.notes ?? null}, notes) WHERE id = ${load.id}`;
      await ctx.audit('load.update', 'load', load.id, before, i);
      return { loadId: load.id };
    },
  });

  r.command({
    name: 'load.stop_add',
    description: m('Agrega una parada (entrega) a la carga. La secuencia es el orden de entrega: 1 se entrega primero.'),
    input: z.object({ loadId: z.string().uuid() }).extend(stopInput.shape),
    scope: (i, ctx) => loadScope(ctx, i.loadId),
    async handler(ctx, i) {
      const load = await loadById(ctx, i.loadId);
      assertStatus(load, ['planned', 'loading'], t('agregar paradas'));
      const { loadId: _l, ...stop } = i;
      const s = await insertStop(ctx, load.id, stop);
      await ctx.audit('load.stop_add', 'load_stop', s.id, null, i);
      return s;
    },
  });

  r.command({
    name: 'load.stop_resequence',
    description: m('Cambia el orden de entrega de las paradas. Solo antes de subir contenedores, porque cambia qué va hasta adentro.'),
    input: z.object({ loadId: z.string().uuid(), sequences: z.array(z.coerce.number().int().positive()).min(1).max(100), reason }),
    scope: (i, ctx) => loadScope(ctx, i.loadId),
    async handler(ctx, i) {
      const load = await loadById(ctx, i.loadId);
      assertStatus(load, ['planned', 'loading'], t('cambiar la secuencia'));
      const [up] = await ctx.tx<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.load_container WHERE load_id = ${load.id} AND status = 'loaded'`;
      if (up!.n > 0) throw conflict(t('Ya hay {n} contenedor(es) arriba del camión: cambiar la secuencia ahora dejaría entregas bloqueadas. Bájalos primero.', { n: up!.n }));
      const stops = await ctx.tx<{ id: string; sequence: number }[]>`SELECT id, sequence FROM wms.load_stop WHERE load_id = ${load.id} AND archived_at IS NULL`;
      const sorted = [...i.sequences].sort((a, b) => a - b);
      const current = stops.map((s) => s.sequence).sort((a, b) => a - b);
      if (JSON.stringify(sorted) !== JSON.stringify(current)) {
        throw invalid(t('Indica todas las paradas actuales ({current}) en el nuevo orden, sin repetir.', { current: current.join(', ') }));
      }
      // i.sequences[k] = parada actual que pasa a ser la k+1.
      for (const [k, oldSeq] of i.sequences.entries()) {
        const stop = stops.find((s) => s.sequence === oldSeq)!;
        await ctx.tx`UPDATE wms.load_stop SET sequence = ${k + 1} WHERE id = ${stop.id}`;
      }
      await ctx.audit('load.stop_resequence', 'load', load.id, { sequences: current }, i);
      return { loadId: load.id, newOrder: i.sequences };
    },
  });

  r.command({
    name: 'load.assign',
    description: m('Asigna pedidos a una parada de la carga, por número de pedido o escaneando uno de sus contenedores. Un pedido viaja completo en una sola carga. Revisa la capacidad de la unidad.'),
    input: z.object({
      loadId: z.string().uuid(), stopSequence: z.coerce.number().int().positive(),
      orders: z.array(z.object({
        orderNumber: code.optional(), containerCode: code.optional(),
        volumeM3: z.coerce.number().min(0).optional(), palletPositions: z.coerce.number().min(0).optional(),
      }).refine((o) => !!o.orderNumber !== !!o.containerCode, m('Indica el número de pedido o el código del contenedor (uno de los dos).'))).min(1).max(500),
    }),
    scope: (i, ctx) => loadScope(ctx, i.loadId),
    async handler(ctx, i) {
      const load = await loadById(ctx, i.loadId);
      assertStatus(load, ['planned', 'loading'], t('asignar pedidos'));
      const [stop] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.load_stop WHERE load_id = ${load.id} AND sequence = ${i.stopSequence} AND archived_at IS NULL`;
      if (!stop) throw missing(t('No encontré la parada {stopSequence} en la carga {load_number}.', { stopSequence: i.stopSequence, load_number: load.load_number }));
      const assigned: string[] = [];
      for (const o of i.orders) {
        // Encuentra el pedido: por número (en el almacén de la carga) o por su contenedor.
        let rows: { id: string; order_number: string; status: string; owner_id: string }[];
        if (o.orderNumber) {
          rows = await ctx.tx`SELECT id, order_number, status, owner_id FROM wms.outbound_order
                              WHERE org_id = ${ctx.orgId} AND warehouse_id = ${load.warehouse_id} AND order_number = ${o.orderNumber} FOR UPDATE`;
          if (!rows.length) throw missing(t('No encontré el pedido "{orderNumber}" en este almacén.', { orderNumber: o.orderNumber }));
          if (rows.length > 1) throw invalid(t('El pedido "{orderNumber}" existe para varios dueños: asígnalo escaneando uno de sus contenedores.', { orderNumber: o.orderNumber }));
        } else {
          rows = await ctx.tx`SELECT o.id, o.order_number, o.status, o.owner_id FROM wms.container c JOIN wms.outbound_order o ON o.id = c.order_id
                              WHERE c.warehouse_id = ${load.warehouse_id} AND c.code = ${o.containerCode!} FOR UPDATE OF o`;
          if (!rows.length) throw missing(t('No encontré el contenedor "{containerCode}" en este almacén.', { containerCode: o.containerCode }));
        }
        const order = rows[0]!;
        if (['cancelled', 'shipped'].includes(order.status)) throw conflict(t('El pedido {order_number} está {status}: no se puede cargar.', { order_number: order.order_number, status: order.status }));
        const [other] = await ctx.tx<{ load_number: string; sequence: number; same: boolean }[]>`
          SELECT l.load_number, s.sequence, l.id = ${load.id} AS same FROM wms.load_order lo
          JOIN wms.load l ON l.id = lo.load_id JOIN wms.load_stop s ON s.id = lo.stop_id
          WHERE lo.order_id = ${order.id} AND lo.status = 'assigned'`;
        if (other?.same) throw conflict(t('El pedido {order_number} ya está en esta carga (parada {sequence}).', { order_number: order.order_number, sequence: other.sequence }));
        if (other) throw conflict(t('El pedido {order_number} ya está en la carga {load_number} (parada {sequence}). Quítalo de ahí primero.', { order_number: order.order_number, load_number: other.load_number, sequence: other.sequence }));
        await ctx.tx`INSERT INTO wms.load_order (org_id, load_id, stop_id, order_id, volume_m3, pallet_positions, created_by)
                     VALUES (${ctx.orgId}, ${load.id}, ${stop.id}, ${order.id}, ${o.volumeM3 ?? 0}, ${o.palletPositions ?? 0}, ${ctx.actor.id})`;
        assigned.push(order.order_number);
      }
      const cap = await checkCapacity(ctx, load);
      await ctx.audit('load.assign', 'load', load.id, null, { stopSequence: i.stopSequence, orders: assigned, warnings: cap.warnings });
      return { loadId: load.id, assigned, totals: cap.totals, warnings: cap.warnings };
    },
  });

  r.command({
    name: 'load.unassign',
    description: m('Quita un pedido de la carga (con motivo). Si ya tiene contenedores arriba del camión, primero hay que bajarlos.'),
    input: z.object({ loadId: z.string().uuid(), orderNumber: code, reason }),
    scope: (i, ctx) => loadScope(ctx, i.loadId),
    async handler(ctx, i) {
      const load = await loadById(ctx, i.loadId);
      assertStatus(load, ['planned', 'loading'], t('quitar pedidos'));
      const [lo] = await ctx.tx<{ id: string; order_id: string }[]>`
        SELECT lo.id, lo.order_id FROM wms.load_order lo JOIN wms.outbound_order o ON o.id = lo.order_id
        WHERE lo.load_id = ${load.id} AND lo.status = 'assigned' AND o.order_number = ${i.orderNumber} FOR UPDATE OF lo`;
      if (!lo) throw missing(t('No encontré el pedido {orderNumber} en la carga {load_number}.', { orderNumber: i.orderNumber, load_number: load.load_number }));
      const up = await ctx.tx<{ code: string }[]>`SELECT c.code FROM wms.load_container lc JOIN wms.container c ON c.id = lc.container_id
                                                   WHERE lc.load_order_id = ${lo.id} AND lc.status = 'loaded'`;
      if (up.length) throw conflict(t('El pedido {orderNumber} tiene contenedores arriba del camión ({up}): bájalos primero.', { orderNumber: i.orderNumber, up: up.map((u) => u.code).join(', ') }));
      await ctx.tx`UPDATE wms.load_order SET status = 'removed', removed_at = now(), removed_by = ${ctx.actor.id}, remove_reason = ${i.reason} WHERE id = ${lo.id}`;
      await ctx.audit('load.unassign', 'load_order', lo.id, null, i);
      return { loadId: load.id, removed: i.orderNumber };
    },
  });

  // ---------------- Carga física ----------------
  r.command({
    name: 'load.start',
    description: m('Empieza a cargar un camión en la pistola: escanea la carga y el andén donde está.'),
    input: z.object({ warehouseCode: code, loadNumber: code, dockLocationCode: code }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseForCommand(ctx, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseForCommand(ctx, i.warehouseCode);
      const [row] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.load WHERE org_id = ${ctx.orgId} AND warehouse_id = ${w.id} AND load_number = ${i.loadNumber}`;
      if (!row) throw missing(t('No encontré la carga "{loadNumber}" en este almacén.', { loadNumber: i.loadNumber }));
      const load = await loadById(ctx, row.id);
      assertStatus(load, ['planned', 'loading'], t('cargar'));
      const dock = await dockByCode(ctx, w.id, i.dockLocationCode);
      if (load.dock_location_id && load.dock_location_id !== dock.id) {
        const [planned] = await ctx.tx<{ code: string }[]>`SELECT code FROM wms.location WHERE id = ${load.dock_location_id}`;
        throw conflict(t('La carga {load_number} está en el andén {code}, no en {code2}. Si el camión se movió, el supervisor cambia el andén.', { load_number: load.load_number, code: planned!.code, code2: dock.code }));
      }
      if (!load.dock_location_id) await ctx.tx`UPDATE wms.load SET dock_location_id = ${dock.id} WHERE id = ${load.id}`;
      if (load.status === 'planned') await ctx.tx`UPDATE wms.load SET status = 'loading' WHERE id = ${load.id}`;
      const expected = await expectedContainers(ctx.tx, load.id);
      await ctx.audit('load.start', 'load', load.id, null, i);
      return {
        loadId: load.id, loadNumber: load.load_number,
        expected: expected.filter((e) => e.container_id).length, loaded: expected.filter((e) => e.loaded).length,
      };
    },
  });

  r.command({
    name: 'load.scan',
    description: m('Sube un contenedor (caja o tarima) al camión escaneándolo. Rechaza contenedores de otra carga, no listos o repetidos, y revisa la secuencia de paradas.'),
    input: z.object({ loadId: z.string().uuid(), containerCode: code, dockLocationCode: code.optional() }),
    scope: (i, ctx) => loadScope(ctx, i.loadId),
    async handler(ctx, i) {
      const load = await loadById(ctx, i.loadId);
      assertStatus(load, ['planned', 'loading'], t('subir contenedores'));
      if (i.dockLocationCode) {
        const dock = await locationByCode(ctx.tx, load.warehouse_id, i.dockLocationCode);
        if (load.dock_location_id && dock.id !== load.dock_location_id) throw conflict(t('Estás en el andén {code}, pero la carga {load_number} está en otro andén.', { code: dock.code, load_number: load.load_number }));
      }
      const [c] = await ctx.tx<{ id: string; code: string; status: string; order_id: string }[]>`
        SELECT id, code, status, order_id FROM wms.container WHERE warehouse_id = ${load.warehouse_id} AND code = ${i.containerCode} FOR UPDATE`;
      if (!c) throw missing(t('No encontré el contenedor "{containerCode}".', { containerCode: i.containerCode }));

      // Lo que hay que revisar del contenedor se pide junto (una ida y vuelta):
      // si ya está arriba de un camión, a qué carga va su pedido, cómo va el
      // pedido y la regla de secuencia. Se revisa en el mismo orden de siempre.
      const [[up], [lo], st, rule] = await Promise.all([
        // ¿Ya está arriba de algún camión?
        ctx.tx<{ load_id: string; load_number: string; loaded_at: Date; by: string | null }[]>`
          SELECT lc.load_id, l.load_number, lc.loaded_at, u.display_name AS by FROM wms.load_container lc
          JOIN wms.load l ON l.id = lc.load_id LEFT JOIN wms.app_user u ON u.id = lc.loaded_by
          WHERE lc.container_id = ${c.id} AND lc.status = 'loaded'`,
        // ¿Su pedido es de esta carga?
        ctx.tx<{ id: string; load_id: string; load_number: string; stop_id: string; sequence: number; stop_name: string }[]>`
          SELECT lo.id, lo.load_id, l.load_number, lo.stop_id, s.sequence, s.name AS stop_name FROM wms.load_order lo
          JOIN wms.load l ON l.id = lo.load_id JOIN wms.load_stop s ON s.id = lo.stop_id
          WHERE lo.order_id = ${c.order_id} AND lo.status = 'assigned'`,
        orderState(ctx, c.order_id),
        setting<string>(ctx, LOAD_SEQUENCE_RULE.key, load),
      ]);
      if (up && up.load_id === load.id) {
        throw conflict(up.by ? t('El contenedor {code} ya está arriba de este camión (escaneado {time} UTC por {by}). No lo escanees dos veces.', { code: c.code, time: up.loaded_at.toISOString().slice(11, 16), by: up.by }) : t('El contenedor {code} ya está arriba de este camión (escaneado {time} UTC). No lo escanees dos veces.', { code: c.code, time: up.loaded_at.toISOString().slice(11, 16) }));
      }
      if (up) throw conflict(t('El contenedor {code} está arriba de la carga {load_number}: no es de este camión.', { code: c.code, load_number: up.load_number }));

      if (!lo) throw conflict(t('El contenedor {code} no está asignado a ninguna carga. Pide al supervisor que asigne su pedido.', { code: c.code }));
      if (lo.load_id !== load.id) throw conflict(t('El contenedor {code} es de la carga {load_number} (parada {sequence}): no lo subas a este camión.', { code: c.code, load_number: lo.load_number, sequence: lo.sequence }));

      // ¿Está listo?
      if (c.status === 'open') throw conflict(t('El contenedor {code} sigue abierto: ciérralo en empaque antes de subirlo.', { code: c.code }));
      if (c.status === 'shipped') throw conflict(t('El contenedor {code} ya se embarcó.', { code: c.code }));
      // El ajuste de pedidos parciales y, si la regla de secuencia está activa, lo
      // que falta por subir, juntos.
      const [allowPartial, expectedBefore] = await Promise.all([
        setting<boolean>(ctx, LOAD_ALLOW_PARTIAL_ORDERS.key, load, st.owner_id),
        rule !== 'off' ? expectedContainers(ctx.tx, load.id) : null,
      ]);
      const problem = orderProblem(st, allowPartial);
      if (problem) throw conflict(t('El contenedor {code} no está listo: {problem}', { code: c.code, problem }));

      // Secuencia: lo de paradas posteriores va hasta adentro, así que se sube primero.
      const warnings: string[] = [];
      if (rule !== 'off') {
        const later = expectedBefore!.filter((e) => e.stop_sequence > lo.sequence && !e.loaded);
        if (later.length) {
          const stops = [...new Set(later.map((e) => e.stop_sequence))].sort((a, b) => b - a);
          const msg = t('Secuencia invertida: la parada {stops} se entrega después y todavía tiene {n} pendiente(s); eso va hasta adentro, súbelo primero.', { stops: stops.join(', '), n: later.length });
          if (rule === 'block') throw conflict(msg);
          warnings.push(msg);
        }
      }

      await ctx.tx`INSERT INTO wms.load_container (org_id, load_id, load_order_id, container_id, warnings, loaded_by)
                   VALUES (${ctx.orgId}, ${load.id}, ${lo.id}, ${c.id}, ${warnings}, ${ctx.actor.id})`;
      if (load.status === 'planned') await ctx.tx`UPDATE wms.load SET status = 'loading' WHERE id = ${load.id}`;
      // Cuántos van arriba y la auditoría, en la misma ida y vuelta.
      const [all] = await Promise.all([
        expectedContainers(ctx.tx, load.id),
        ctx.audit('load.scan', 'load_container', c.id, null, { loadNumber: load.load_number, container: c.code, stop: lo.sequence, warnings }),
      ]);
      const expected = all.filter((e) => e.container_id).length;
      const loaded = all.filter((e) => e.loaded).length;
      return { container: c.code, stop: lo.sequence, stopName: lo.stop_name, loaded, expected, warnings };
    },
  });

  r.command({
    name: 'load.unload_container',
    description: m('Baja un contenedor que ya se había subido (descarga parcial). Queda registrado quién, cuándo y por qué.'),
    input: z.object({ loadId: z.string().uuid(), containerCode: code, reason, removeOrder: z.boolean().default(false) }),
    scope: (i, ctx) => loadScope(ctx, i.loadId),
    async handler(ctx, i) {
      const load = await loadById(ctx, i.loadId);
      assertStatus(load, ['loading'], t('bajar contenedores'));
      const [lc] = await ctx.tx<{ id: string; load_order_id: string }[]>`
        SELECT lc.id, lc.load_order_id FROM wms.load_container lc JOIN wms.container c ON c.id = lc.container_id
        WHERE lc.load_id = ${load.id} AND lc.status = 'loaded' AND c.code = ${i.containerCode} FOR UPDATE OF lc`;
      if (!lc) throw missing(t('No encontré el contenedor {containerCode} arriba de la carga {load_number}.', { containerCode: i.containerCode, load_number: load.load_number }));
      await ctx.tx`UPDATE wms.load_container SET status = 'removed', removed_at = now(), removed_by = ${ctx.actor.id}, remove_reason = ${i.reason} WHERE id = ${lc.id}`;
      let orderRemoved = false;
      if (i.removeOrder) {
        // Quitar el pedido completo solo si no le queda nada arriba.
        const [left] = await ctx.tx<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.load_container WHERE load_order_id = ${lc.load_order_id} AND status = 'loaded'`;
        if (left!.n > 0) throw conflict(t('El pedido todavía tiene {n} contenedor(es) arriba: bájalos también para quitarlo de la carga.', { n: left!.n }));
        await ctx.tx`UPDATE wms.load_order SET status = 'removed', removed_at = now(), removed_by = ${ctx.actor.id}, remove_reason = ${i.reason} WHERE id = ${lc.load_order_id}`;
        orderRemoved = true;
      }
      await ctx.audit('load.unload_container', 'load_container', lc.id, { status: 'loaded' }, { ...i, orderRemoved });
      await ctx.emit('load.container_unloaded', { loadId: load.id, loadNumber: load.load_number, containerCode: i.containerCode, reason: i.reason });
      return { loadId: load.id, unloaded: i.containerCode, orderRemoved };
    },
  });

  r.command({
    name: 'load.change_dock',
    description: m('Cambia el andén de la carga (por ejemplo, el camión se movió de puerta). Lo ya cargado sigue arriba.'),
    input: z.object({ loadId: z.string().uuid(), dockLocationCode: code, reason }),
    scope: (i, ctx) => loadScope(ctx, i.loadId),
    async handler(ctx, i) {
      const load = await loadById(ctx, i.loadId);
      assertStatus(load, ['planned', 'loading'], t('cambiar de andén'));
      const dock = await dockByCode(ctx, load.warehouse_id, i.dockLocationCode);
      if (dock.id === load.dock_location_id) throw invalid(t('La carga ya está en el andén {code}.', { code: dock.code }));
      await ctx.tx`UPDATE wms.load SET dock_location_id = ${dock.id} WHERE id = ${load.id}`;
      await ctx.audit('load.change_dock', 'load', load.id, { dockLocationId: load.dock_location_id }, i);
      return { loadId: load.id, dock: dock.code };
    },
  });

  r.command({
    name: 'load.change_vehicle',
    description: m('Cambia la unidad (tipo, capacidad, remolque o placas). Si ya había contenedores arriba, quedan para volver a escanearse en la unidad nueva.'),
    input: z.object({
      loadId: z.string().uuid(), vehicleType: vehicleType.optional(), ...capacity,
      trailerNumber: z.string().trim().max(40).optional(), plates: z.string().trim().max(20).optional(),
      trailerId: z.string().uuid().optional(), reason,
    }),
    scope: (i, ctx) => loadScope(ctx, i.loadId),
    async handler(ctx, i) {
      const load = await loadById(ctx, i.loadId);
      assertStatus(load, ['planned', 'loading'], t('cambiar la unidad'));
      const before = { vehicleType: load.vehicle_type, maxWeightKg: load.max_weight_kg, maxVolumeM3: load.max_volume_m3,
        maxPalletPositions: load.max_pallet_positions, trailerNumber: load.trailer_number, plates: load.plates };
      await ctx.tx`UPDATE wms.load SET vehicle_type = ${i.vehicleType ?? load.vehicle_type},
                   max_weight_kg = ${i.maxWeightKg ?? load.max_weight_kg}, max_volume_m3 = ${i.maxVolumeM3 ?? load.max_volume_m3},
                   max_pallet_positions = ${i.maxPalletPositions ?? load.max_pallet_positions},
                   trailer_number = ${i.trailerNumber ?? load.trailer_number}, plates = ${i.plates ?? load.plates},
                   trailer_id = coalesce(${i.trailerId ?? null}, trailer_id) WHERE id = ${load.id}`;
      // Lo que estaba arriba de la unidad anterior se vuelve a verificar al pasarlo a la nueva.
      const reset = await ctx.tx<{ id: string }[]>`
        UPDATE wms.load_container SET status = 'removed', removed_at = now(), removed_by = ${ctx.actor.id},
               remove_reason = ${t('Cambio de unidad: {reason}', { reason: i.reason })}
        WHERE load_id = ${load.id} AND status = 'loaded' RETURNING id`;
      const cap = await checkCapacity(ctx, await loadById(ctx, load.id));
      await ctx.audit('load.change_vehicle', 'load', load.id, before, { ...i, containersToRescan: reset.length });
      return { loadId: load.id, containersToRescan: reset.length, totals: cap.totals, warnings: cap.warnings };
    },
  });

  // ---------------- Cierre, reapertura, salida y cancelación ----------------
  r.command({
    name: 'load.close',
    description: m('Cierra la carga con su número de sello. Si faltan contenedores no deja cerrar, salvo cierre parcial con motivo y aprobación de otra persona.'),
    input: z.object({ loadId: z.string().uuid(), sealNumber: z.string().trim().toUpperCase().max(40).optional(), partialReason: reason.optional() }),
    scope: (i, ctx) => loadScope(ctx, i.loadId),
    async needsApproval(i, ctx) {
      if (!i.partialReason) return null;
      const load = await loadById(ctx, i.loadId, false);
      if (!['planned', 'loading'].includes(load.status)) return null; // el handler explica el error
      const check = await closeCheck(ctx, load);
      if (!check.missing.length && !check.notReady.length) return null;
      return {
        reason: t('Cierre parcial de la carga {load_number}: {partialReason}. {check}', { load_number: load.load_number, partialReason: i.partialReason, check: describeMissing(check) }),
        impact: { missing: check.missing.length, notReady: check.notReady.length }, warehouseId: load.warehouse_id,
      };
    },
    async handler(ctx, i) {
      const load = await loadById(ctx, i.loadId);
      assertStatus(load, ['planned', 'loading'], t('cerrar'));

      // Sello: obligatorio según ajuste (salvo que la etapa "Sello al cerrar la carga"
      // esté apagada en el proceso Surtido y embarque publicado), con formato válido y sin repetirse.
      const requireSeal = (await setting<boolean>(ctx, LOAD_REQUIRE_SEAL.key, load))
        && (await stageOn(ctx, load.warehouse_id, 'surtido_embarque', 'sello'));
      if (requireSeal && !i.sealNumber) throw invalid(t('Captura el número de sello para cerrar la carga.'));
      if (i.sealNumber) {
        const pattern = await setting<string>(ctx, LOAD_SEAL_PATTERN.key, load);
        if (!new RegExp(pattern).test(i.sealNumber)) throw invalid(t('El sello "{sealNumber}" no tiene el formato esperado. Revisa el número impreso en el sello.', { sealNumber: i.sealNumber }));
        const [dup] = await ctx.tx<{ load_number: string }[]>`
          SELECT load_number FROM wms.load WHERE org_id = ${ctx.orgId} AND id <> ${load.id} AND status <> 'cancelled'
            AND (seal_number = ${i.sealNumber} OR ${i.sealNumber} = ANY(voided_seals))`;
        if (dup) throw conflict(t('El sello {sealNumber} ya se usó en la carga {load_number}. Un sello no se reutiliza: revisa el número.', { sealNumber: i.sealNumber, load_number: dup.load_number }));
        const [own] = await ctx.tx`SELECT 1 FROM wms.load WHERE id = ${load.id} AND ${i.sealNumber} = ANY(voided_seals)`;
        if (own) throw conflict(t('El sello {sealNumber} ya se rompió al reabrir esta carga: usa un sello nuevo.', { sealNumber: i.sealNumber }));
      }

      const check = await closeCheck(ctx, load);
      if (!check.loadedCount) throw conflict(t('No hay ningún contenedor arriba del camión: no hay nada que cerrar.'));
      const incomplete = check.missing.length > 0 || check.notReady.length > 0;
      if (incomplete && !i.partialReason) {
        throw conflict(t('No se puede cerrar: {check} Súbelos o, si se acordó, cierra parcial con motivo (pide aprobación).', { check: describeMissing(check) }));
      }
      const removedOrders: string[] = [];
      if (incomplete) {
        // Cierre parcial aprobado: los pedidos sin nada arriba se quitan de la carga.
        // Un pedido con unas cajas arriba y otras abajo no se puede partir: el
        // embarque saca del almacén todo lo surtido del pedido.
        const partlyLoaded = check.notReady.filter((n) => n.anyLoaded).map((n) => n.problem);
        const expected = await expectedContainers(ctx.tx, load.id);
        for (const m of check.missing) {
          if (expected.some((e) => e.order_id === m.order_id && e.loaded)) partlyLoaded.push(t('El pedido {order_number} tiene contenedores arriba y otros abajo ({container_code}).', { order_number: m.order_number, container_code: m.container_code }));
        }
        if (partlyLoaded.length) {
          throw conflict(t('Un pedido no se puede embarcar partido: {list} Sube lo que falta o baja lo de ese pedido.', { list: [...new Set(partlyLoaded)].join(' ') }));
        }
        const toRemove = new Set([...check.missing.map((m) => m.order_number), ...check.notReady.map((n) => n.order_number)]);
        for (const orderNumber of toRemove) {
          await ctx.tx`UPDATE wms.load_order lo SET status = 'removed', removed_at = now(), removed_by = ${ctx.actor.id},
                       remove_reason = ${t('Cierre parcial: {reason}', { reason: i.partialReason })}
                       FROM wms.outbound_order o WHERE o.id = lo.order_id AND lo.load_id = ${load.id} AND lo.status = 'assigned' AND o.order_number = ${orderNumber}`;
          removedOrders.push(orderNumber);
        }
      }
      // Pedidos cancelados que no tienen nada arriba: se quitan solos.
      for (const c of check.cancelledEmpty) {
        await ctx.tx`UPDATE wms.load_order SET status = 'removed', removed_at = now(), removed_by = ${ctx.actor.id},
                     remove_reason = ${t('El pedido se canceló')} WHERE id = ${c.load_order_id}`;
        removedOrders.push(c.order_number);
      }

      // Capacidad con los pesos reales de lo que subió.
      const cap = await checkCapacity(ctx, load);
      await ctx.tx`UPDATE wms.load SET status = 'closed', seal_number = ${i.sealNumber ?? null}, sealed_at = ${i.sealNumber ? ctx.tx`now()` : null},
                   sealed_by = ${i.sealNumber ? ctx.actor.id : null}, closed_at = now(), closed_by = ${ctx.actor.id},
                   partial_close_reason = ${incomplete ? i.partialReason! : null} WHERE id = ${load.id}`;
      const detail = await loadDetail(ctx.tx, ctx.orgId, load.id);
      await ctx.audit('load.close', 'load', load.id, null, { sealNumber: i.sealNumber ?? null, partialReason: i.partialReason ?? null, removedOrders, warnings: cap.warnings });
      await ctx.emit('load.closed', { ...eventPayload(detail), partial: incomplete, removedOrders });
      await syncYard(ctx, load.id, 'closed', { action: 'apply', number: i.sealNumber ?? null });
      return { loadId: load.id, status: 'closed', sealNumber: i.sealNumber ?? null, partial: incomplete, removedOrders, totals: cap.totals, warnings: cap.warnings };
    },
  });

  r.command({
    name: 'load.reopen',
    description: m('Reabre una carga cerrada que todavía no sale. El sello se da por roto (queda en la historia). Requiere motivo y aprobación.'),
    input: z.object({ loadId: z.string().uuid(), reason }),
    scope: (i, ctx) => loadScope(ctx, i.loadId),
    async needsApproval(i, ctx) {
      const load = await loadById(ctx, i.loadId, false);
      if (load.status !== 'closed') return null; // el handler explica por qué no se puede
      return { reason: load.seal_number ? t('Reabrir la carga {load} (rompe el sello {seal}): {reason}', { load: load.load_number, seal: load.seal_number, reason: i.reason }) : t('Reabrir la carga {load}: {reason}', { load: load.load_number, reason: i.reason }), warehouseId: load.warehouse_id };
    },
    async handler(ctx, i) {
      const load = await loadById(ctx, i.loadId);
      assertStatus(load, ['closed'], t('reabrir'));
      await ctx.tx`UPDATE wms.load SET status = 'loading',
                   voided_seals = CASE WHEN seal_number IS NULL THEN voided_seals ELSE voided_seals || seal_number END,
                   seal_number = NULL, sealed_at = NULL, sealed_by = NULL, closed_at = NULL, closed_by = NULL, partial_close_reason = NULL
                   WHERE id = ${load.id}`;
      await ctx.audit('load.reopen', 'load', load.id, { status: 'closed', sealNumber: load.seal_number }, i);
      await ctx.emit('load.reopened', { loadId: load.id, loadNumber: load.load_number, voidedSeal: load.seal_number, reason: i.reason });
      await syncYard(ctx, load.id, 'loading', load.seal_number ? { action: 'remove' } : null);
      return { loadId: load.id, status: 'loading', voidedSeal: load.seal_number };
    },
  });

  r.command({
    name: 'load.ship',
    description: m('Embarca una carga cerrada: llama al embarque de pedidos por cada parada y dueño, y avisa con el detalle por parada (EDI 856).'),
    input: z.object({ loadId: z.string().uuid() }),
    scope: (i, ctx) => loadScope(ctx, i.loadId),
    async handler(ctx, i) {
      const load = await loadById(ctx, i.loadId);
      assertStatus(load, ['closed'], t('embarcar'));
      // Algo pudo cambiar después del cierre (por ejemplo, otra caja empacada para un pedido de la carga).
      const check = await closeCheck(ctx, load);
      if (check.missing.length || check.notReady.length) {
        throw conflict(t('Algo cambió desde el cierre: {check} Reabre la carga para revisarlo.', { check: describeMissing(check) }));
      }
      const [carrier] = load.carrier_id ? await ctx.tx<{ code: string }[]>`SELECT code FROM wms.partner WHERE id = ${load.carrier_id}` : [];
      const groups = await ctx.tx<{ stop_id: string; sequence: number; owner_id: string; load_order_ids: string[]; order_ids: string[] }[]>`
        SELECT lo.stop_id, s.sequence, o.owner_id, array_agg(lo.id ORDER BY o.order_number) AS load_order_ids, array_agg(o.id ORDER BY o.order_number) AS order_ids
        FROM wms.load_order lo JOIN wms.load_stop s ON s.id = lo.stop_id JOIN wms.outbound_order o ON o.id = lo.order_id
        WHERE lo.load_id = ${load.id} AND lo.status = 'assigned'
        GROUP BY lo.stop_id, s.sequence, o.owner_id ORDER BY s.sequence, o.owner_id`;
      if (!groups.length) throw conflict(t('La carga no tiene pedidos para embarcar.'));
      const shipments: { stop: number; shipmentNumber: string; orders: number }[] = [];
      for (const g of groups) {
        const allowPartial = await setting<boolean>(ctx, LOAD_ALLOW_PARTIAL_ORDERS.key, load, g.owner_id);
        // Un embarque por parada y dueño: así cada cliente 3PL recibe su aviso y su cobro.
        const out = await ctx.call<{ shipmentNumber: string }>('shipment.ship', {
          orderIds: g.order_ids, carrierCode: carrier?.code, trackingNumber: load.load_number, allowPartial,
        });
        await ctx.tx`UPDATE wms.load_order SET status = 'shipped', shipment_number = ${out.shipmentNumber} WHERE id = ANY(${g.load_order_ids})`;
        await ctx.tx`UPDATE wms.load_stop SET shipment_numbers = shipment_numbers || ${[out.shipmentNumber]}::text[] WHERE id = ${g.stop_id}`;
        shipments.push({ stop: g.sequence, shipmentNumber: out.shipmentNumber, orders: g.order_ids.length });
      }
      await ctx.tx`UPDATE wms.load_container SET status = 'shipped' WHERE load_id = ${load.id} AND status = 'loaded'`;
      await ctx.tx`UPDATE wms.load SET status = 'shipped', shipped_at = now(), shipped_by = ${ctx.actor.id} WHERE id = ${load.id}`;
      const lateMinutes = load.departure_to ? Math.max(0, Math.round((Date.now() - load.departure_to.getTime()) / 60000)) : 0;
      const detail = await loadDetail(ctx.tx, ctx.orgId, load.id);
      await ctx.audit('load.ship', 'load', load.id, null, { shipments, lateMinutes });
      await ctx.emit('load.shipped', { ...eventPayload(detail), shipments, lateMinutes });
      return { loadId: load.id, status: 'shipped', shipments, lateMinutes };
    },
  });

  r.command({
    name: 'load.cancel',
    description: m('Cancela una carga que no ha salido. Sus pedidos y contenedores quedan libres para otra carga (siguen en preparación). Si ya había algo arriba, pide aprobación.'),
    input: z.object({ loadId: z.string().uuid(), reason }),
    scope: (i, ctx) => loadScope(ctx, i.loadId),
    async needsApproval(i, ctx) {
      const load = await loadById(ctx, i.loadId, false);
      const [up] = await ctx.tx<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.load_container WHERE load_id = ${load.id} AND status = 'loaded'`;
      if (!up!.n && load.status !== 'closed') return null;
      return { reason: t('Cancelar la carga {load_number} con {n} contenedor(es) arriba: {reason}', { load_number: load.load_number, n: up!.n, reason: i.reason }), impact: { loaded: up!.n }, warehouseId: load.warehouse_id };
    },
    async handler(ctx, i) {
      const load = await loadById(ctx, i.loadId);
      assertStatus(load, ['planned', 'loading', 'closed'], t('cancelar'));
      // Lista para el montacarguista: lo que hay que bajar y regresar a preparación.
      const toUnload = await ctx.tx<{ code: string }[]>`
        UPDATE wms.load_container lc SET status = 'removed', removed_at = now(), removed_by = ${ctx.actor.id}, remove_reason = ${t('Carga cancelada: {reason}', { reason: i.reason })}
        FROM wms.container c WHERE c.id = lc.container_id AND lc.load_id = ${load.id} AND lc.status = 'loaded' RETURNING c.code`;
      const orders = await ctx.tx<{ id: string }[]>`
        UPDATE wms.load_order SET status = 'removed', removed_at = now(), removed_by = ${ctx.actor.id}, remove_reason = ${t('Carga cancelada: {reason}', { reason: i.reason })}
        WHERE load_id = ${load.id} AND status = 'assigned' RETURNING id`;
      await ctx.tx`UPDATE wms.load SET status = 'cancelled', cancel_reason = ${i.reason},
                   voided_seals = CASE WHEN seal_number IS NULL THEN voided_seals ELSE voided_seals || seal_number END, seal_number = NULL
                   WHERE id = ${load.id}`;
      await ctx.audit('load.cancel', 'load', load.id, { status: load.status }, { ...i, containersToUnload: toUnload.map((t) => t.code), orders: orders.length });
      await ctx.emit('load.cancelled', { loadId: load.id, loadNumber: load.load_number, reason: i.reason });
      await syncYard(ctx, load.id, 'none', null);
      return { loadId: load.id, status: 'cancelled', containersToUnload: toUnload.map((t) => t.code), ordersReleased: orders.length };
    },
  });

  // ---------------- Consultas ----------------
  r.query({
    name: 'view.loads',
    description: m('Cargas de un almacén con su avance de carga.'),
    input: z.object({ warehouseCode: code, status: z.string().optional(), limit: z.number().int().min(1).max(1000).default(200) }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT l.id, l.load_number, l.status, p.name AS carrier, l.vehicle_type, l.trailer_number, l.plates, d.code AS dock,
               l.departure_from, l.departure_to, l.seal_number,
               (SELECT count(*)::int FROM wms.load_stop s WHERE s.load_id = l.id AND s.archived_at IS NULL) AS stops,
               (SELECT count(*)::int FROM wms.load_order lo WHERE lo.load_id = l.id AND lo.status IN ('assigned','shipped')) AS orders,
               (SELECT count(*)::int FROM wms.load_order lo JOIN wms.container c ON c.order_id = lo.order_id
                  WHERE lo.load_id = l.id AND lo.status = 'assigned' AND c.status IN ('open','closed')) AS containers_expected,
               (SELECT count(*)::int FROM wms.load_container lc WHERE lc.load_id = l.id AND lc.status IN ('loaded','shipped')) AS containers_loaded
        FROM wms.load l JOIN wms.warehouse w ON w.id = l.warehouse_id
        LEFT JOIN wms.partner p ON p.id = l.carrier_id LEFT JOIN wms.location d ON d.id = l.dock_location_id
        WHERE l.org_id = ${ctx.orgId} AND w.code = ${i.warehouseCode} AND (${i.status ?? null}::text IS NULL OR l.status = ${i.status ?? null})
        ORDER BY (l.status IN ('shipped','cancelled')), l.departure_from NULLS LAST, l.created_at DESC LIMIT ${i.limit}`;
    },
  });

  r.query({
    name: 'view.load',
    description: m('Detalle de una carga: paradas, pedidos, contenedores (subidos o pendientes), peso y capacidad.'),
    input: z.object({ loadId: z.string().uuid() }),
    async handler(ctx, i) {
      const d = await loadDetail(ctx.db, ctx.orgId, i.loadId);
      const [w] = await ctx.db<{ warehouse_id: string }[]>`SELECT warehouse_id FROM wms.load WHERE id = ${i.loadId}`;
      if (!ctx.actor.scope.allWarehouses && !ctx.actor.scope.warehouseIds.includes(w!.warehouse_id)) throw missing(t('No encontré la carga.'));
      const capacityWarnings = capacityProblems({ vehicle_type: d.header.vehicle_type, max_weight_kg: d.header.max_weight_kg,
        max_volume_m3: d.header.max_volume_m3, max_pallet_positions: d.header.max_pallet_positions } as LoadRow, d.totals);
      return { ...d, capacityWarnings };
    },
  });

  r.query({
    name: 'view.load_documents',
    description: m('Documentos de la carga para imprimir: manifiesto, carta porte / bill of lading y lista de carga para el montacarguista (HTML y texto).'),
    input: z.object({ loadId: z.string().uuid(), document: z.enum(['manifest', 'bol', 'loading_list']) }),
    async handler(ctx, i) {
      const d = await loadDetail(ctx.db, ctx.orgId, i.loadId);
      const [w] = await ctx.db<{ warehouse_id: string }[]>`SELECT warehouse_id FROM wms.load WHERE id = ${i.loadId}`;
      if (!ctx.actor.scope.allWarehouses && !ctx.actor.scope.warehouseIds.includes(w!.warehouse_id)) throw missing(t('No encontré la carga.'));
      return renderLoadDocument(i.document, d);
    },
  });
}
