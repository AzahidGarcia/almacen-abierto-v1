// Empaque: catálogo de tipos de contenedor (cajas, totes, jaulas, tarimas),
// cartonización con reglas (no mezclar incompatibles, frágil arriba, pesado
// abajo, "envía en su propia caja"), desempaque y reempaque sin borrar nada,
// armado de tarimas de salida (camas, estiba, altura y peso contra los
// límites del tipo de tarima, del cliente y del transportista), cierre del
// pedido verificado (empaque ciego) y lista de empaque.
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { defineSetting, resolveSetting } from '../core/config.js';
import { conflict, invalid, missing } from '../core/errors.js';
import { checkPallet, combineLimits, planPallets, type CaseSpec, type Limits, type PalletSpec } from '../core/pallet.js';
import type { CommandContext } from '../core/types.js';
import type { Db, Tx } from '../db/client.js';
import { itemByCode } from './lookup.js';
import { CARTON_FILL_PCT, expectedWeight, loadOrder, packUnits, refreshOrderStatus, voidContainerLines } from './outbound-core.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);
const reason = z.string().trim().min(3).max(200);

interface ContainerRow {
  id: string; code: string; order_id: string; status: string; kind: string; warehouse_id: string; parent_container_id: string | null;
  carton_type_id: string | null; layer: number | null;
}

async function loadContainer(ctx: CommandContext, id: string): Promise<ContainerRow> {
  const [c] = await ctx.tx<ContainerRow[]>`
    SELECT id, code, order_id, status, kind, warehouse_id, parent_container_id, carton_type_id, layer
    FROM wms.container WHERE id = ${id} AND org_id = ${ctx.orgId} FOR UPDATE`;
  if (!c) throw missing(t('No encontré la caja.'));
  return c;
}

const containerScope = async (i: { containerId: string }, ctx: CommandContext) => {
  const [c] = await ctx.tx<{ warehouse_id: string }[]>`SELECT warehouse_id FROM wms.container WHERE id = ${i.containerId} AND org_id = ${ctx.orgId}`;
  if (!c) throw missing(t('No encontré la caja.'));
  return { warehouseId: c.warehouse_id };
};

/** Saca unidades de un artículo de una caja abierta: anula las líneas y deja el resto en líneas nuevas. */
async function removeFromContainer(ctx: CommandContext, c: ContainerRow, itemId: string, sku: string, units: number, why: string) {
  if (c.status !== 'open') throw conflict(c.status === 'closed' ? t('La caja {code} está cerrada: reábrela primero.', { code: c.code }) : t('La caja {code} está {status}.', { code: c.code, status: c.status }));
  const lines = await ctx.tx<{ id: string; order_line_id: string; lot_id: string | null; serial: string | null; qty: number }[]>`
    SELECT id, order_line_id, lot_id, serial, qty::float FROM wms.container_line
    WHERE container_id = ${c.id} AND item_id = ${itemId} AND voided_at IS NULL ORDER BY created_at DESC FOR UPDATE`;
  const total = lines.reduce((s, l) => s + l.qty, 0);
  if (total < units) throw invalid(t('En la caja {code} solo hay {total} de {sku}.', { code: c.code, total, sku }));
  let left = units;
  const removed: { orderLineId: string; lotId: string | null; serial: string | null; qty: number }[] = [];
  for (const l of lines) {
    if (left <= 0) break;
    const take = Math.min(left, l.qty);
    await ctx.tx`UPDATE wms.container_line SET voided_at = now(), voided_by = ${ctx.actor.id}, void_reason = ${why} WHERE id = ${l.id}`;
    if (l.qty > take) {
      // Lo que se queda en la caja va en una línea nueva: la anterior queda en el historial.
      await ctx.tx`INSERT INTO wms.container_line (org_id, container_id, order_line_id, item_id, lot_id, serial, qty, created_by)
                   VALUES (${ctx.orgId}, ${c.id}, ${l.order_line_id}, ${itemId}, ${l.lot_id}, ${l.serial}, ${l.qty - take}, ${ctx.actor.id})`;
    }
    await ctx.tx`UPDATE wms.order_line SET packed_qty = packed_qty - ${take} WHERE id = ${l.order_line_id}`;
    removed.push({ orderLineId: l.order_line_id, lotId: l.lot_id, serial: l.serial, qty: take });
    left -= take;
  }
  await refreshOrderStatus(ctx, c.order_id);
  return removed;
}

/** Lista de empaque de un pedido: cajas, tarimas y su contenido. */
export async function packingList(db: Db, orgId: string, orderId: string) {
  const [order] = await db`
    SELECT o.id, o.order_number, o.status, o.ship_to, o.requested_ship_date, cu.name AS customer_name, ca.name AS carrier_name,
           w.name AS warehouse_name, w.code AS warehouse_code
    FROM wms.outbound_order o JOIN wms.warehouse w ON w.id = o.warehouse_id
    LEFT JOIN wms.partner cu ON cu.id = o.customer_id LEFT JOIN wms.partner ca ON ca.id = o.carrier_id
    WHERE o.id = ${orderId} AND o.org_id = ${orgId}`;
  if (!order) throw missing(t('No encontré el pedido.'));
  const containers = await db<{ id: string; code: string; kind: string; status: string; weight_kg: number | null; expected_weight_kg: number | null;
    carton_type: string | null; on_pallet: string | null; layer: number | null }[]>`
    SELECT c.id, c.code, c.kind, c.status, c.weight_kg::float, c.expected_weight_kg::float, ct.name AS carton_type, pc.code AS on_pallet, c.layer
    FROM wms.container c LEFT JOIN wms.carton_type ct ON ct.id = c.carton_type_id LEFT JOIN wms.container pc ON pc.id = c.parent_container_id
    WHERE c.order_id = ${orderId} AND c.status <> 'cancelled' ORDER BY c.kind DESC, c.created_at`;
  const lines = await db<{ container_id: string; sku: string; description: string; lot_code: string | null; serial: string | null; qty: number; line_no: number }[]>`
    SELECT cl.container_id, it.sku, it.description, lot.lot_code, cl.serial, sum(cl.qty)::float AS qty, ol.line_no
    FROM wms.container_line cl JOIN wms.item it ON it.id = cl.item_id JOIN wms.order_line ol ON ol.id = cl.order_line_id
    LEFT JOIN wms.lot lot ON lot.id = cl.lot_id JOIN wms.container c ON c.id = cl.container_id
    WHERE c.order_id = ${orderId} AND cl.voided_at IS NULL AND c.status <> 'cancelled'
    GROUP BY cl.container_id, it.sku, it.description, lot.lot_code, cl.serial, ol.line_no ORDER BY ol.line_no, it.sku`;
  const pending = await db`
    SELECT ol.line_no, it.sku, it.description, ol.qty::float AS ordered, ol.picked_qty::float AS picked, ol.packed_qty::float AS packed,
           ol.short_qty::float AS short, ol.substituted_qty::float AS substituted
    FROM wms.order_line ol JOIN wms.item it ON it.id = ol.item_id WHERE ol.order_id = ${orderId} ORDER BY ol.line_no`;
  return {
    order,
    containers: containers.map((c) => ({ ...c, lines: lines.filter((l) => l.container_id === c.id) })),
    lines: pending,
    totals: {
      boxes: containers.filter((c) => c.kind !== 'pallet').length, pallets: containers.filter((c) => c.kind === 'pallet').length,
      units: lines.reduce((s, l) => s + l.qty, 0),
      weightKg: containers.filter((c) => !c.on_pallet).reduce((s, c) => s + (c.weight_kg ?? c.expected_weight_kg ?? 0), 0),
    },
  };
}

// ---------------------------------------------------------------------
// Ajustes de armado de tarimas y de cierre de cajas
// ---------------------------------------------------------------------

export const PALLET_MAX_HEIGHT_CM = defineSetting({
  key: 'pallet.max_height_cm',
  label: m('Altura máxima de tarima (cm)'),
  description: m('Altura máxima de una tarima cargada, con todo y la tarima. Se suma a los límites del tipo de tarima y del cliente o transportista: gana el más estricto. Vacío = sin límite propio.'),
  default: null as number | null,
  schema: z.number().positive().nullable(),
  scopes: ['org', 'warehouse', 'owner'],
});

export const PALLET_MAX_WEIGHT_KG = defineSetting({
  key: 'pallet.max_weight_kg',
  label: m('Peso máximo de tarima (kg)'),
  description: m('Peso máximo de una tarima cargada, con todo y la tarima. Vacío = sin límite propio.'),
  default: null as number | null,
  schema: z.number().positive().nullable(),
  scopes: ['org', 'warehouse', 'owner'],
});

export const PALLET_LIMIT_CHECK = defineSetting({
  key: 'pallet.limit_check',
  label: m('Tarima fuera de altura o peso'),
  description: m('Qué hacer al cerrar una tarima que pasa la altura o el peso máximo: solo avisar o no dejar cerrarla.'),
  default: 'block' as 'warn' | 'block',
  schema: z.enum(['warn', 'block']),
  scopes: ['org', 'warehouse', 'owner'],
});

export const PALLET_MIX_SCOPE = defineSetting({
  key: 'pallet.mix_scope',
  label: m('Qué puede ir junto en una tarima de salida'),
  description: m('order: solo cajas del mismo pedido; customer: pedidos del mismo cliente y la misma dirección (tarima por parada); any: cualquier pedido del almacén.'),
  default: 'order' as 'order' | 'customer' | 'any',
  schema: z.enum(['order', 'customer', 'any']),
  scopes: ['org', 'warehouse', 'owner'],
});

export const PALLET_HEAVY_BOTTOM = defineSetting({
  key: 'pallet.heavy_bottom',
  label: m('Pesado abajo, frágil arriba'),
  description: m('Al poner una caja en una cama más alta: avisar o bloquear si pesa más que una caja de abajo o si abajo hay algo frágil.'),
  default: 'warn' as 'off' | 'warn' | 'block',
  schema: z.enum(['off', 'warn', 'block']),
  scopes: ['org', 'warehouse', 'owner'],
});

export const PALLET_LAYER_FILL_PCT = defineSetting({
  key: 'pallet.layer_fill_pct',
  label: m('Llenado de cama (%)'),
  description: m('Qué porcentaje de la superficie de la tarima se cuenta como usable por cama, porque cajas de distintas medidas no embonan perfecto.'),
  default: 90,
  schema: z.number().min(50).max(100),
  scopes: ['org', 'warehouse'],
});

export const PACK_BOX_CAPACITY_CHECK = defineSetting({
  key: 'pack.box_capacity_check',
  label: m('Revisar la caja al cerrarla'),
  description: m('Al cerrar una caja: peso contra el máximo del tipo de caja, volumen contra su interior, artículos que deben ir solos e incompatibles (temperatura y clase de riesgo). No revisar, avisar o bloquear.'),
  default: 'block' as 'off' | 'warn' | 'block',
  schema: z.enum(['off', 'warn', 'block']),
  scopes: ['org', 'warehouse', 'owner'],
});

// ---------------------------------------------------------------------
// Tipos de contenedor y límites de tarima
// ---------------------------------------------------------------------

export interface CartonTypeRow {
  id: string; code: string; name: string; kind: string; length_cm: number; width_cm: number; height_cm: number;
  max_weight_kg: number; tare_kg: number; max_load_height_cm: number | null; overhang_cm: number; nest_rank: number | null; standard: string | null;
}

export async function cartonTypeByCode(db: Db, orgId: string, typeCode: string): Promise<CartonTypeRow> {
  const [entry] = await db<CartonTypeRow[]>`
    SELECT id, code, name, kind, length_cm::float, width_cm::float, height_cm::float, max_weight_kg::float, tare_kg::float,
           max_load_height_cm::float, overhang_cm::float, nest_rank, standard
    FROM wms.carton_type WHERE org_id = ${orgId} AND code = ${typeCode} AND archived_at IS NULL`;
  if (!entry) throw missing(t('No encontré el tipo de contenedor "{typeCode}".', { typeCode }));
  return entry;
}

export async function cartonTypeById(db: Db, id: string | null): Promise<CartonTypeRow | null> {
  if (!id) return null;
  const [t] = await db<CartonTypeRow[]>`
    SELECT id, code, name, kind, length_cm::float, width_cm::float, height_cm::float, max_weight_kg::float, tare_kg::float,
           max_load_height_cm::float, overhang_cm::float, nest_rank, standard
    FROM wms.carton_type WHERE id = ${id}`;
  return t ?? null;
}

/** Una tarima del catálogo como la entienden los cálculos de core/pallet.ts. */
export function palletSpec(t: CartonTypeRow): PalletSpec {
  return {
    code: t.code, lengthCm: t.length_cm, widthCm: t.width_cm, deckHeightCm: t.height_cm, tareKg: t.tare_kg,
    maxLoadHeightCm: t.max_load_height_cm, maxWeightKg: t.max_weight_kg, overhangCm: t.overhang_cm,
  };
}

/**
 * Límites de una tarima: los del tipo de tarima, los del almacén o dueño
 * (ajustes) y los que pide cada cliente o transportista (wms.pallet_rule).
 * Gana el más estricto. También dice si algún cliente exige otro tipo de
 * tarima o no acepta tarimas mixtas.
 */
export async function resolvePalletLimits(tx: Db, orgId: string, p: {
  palletType: CartonTypeRow | null; warehouseId: string; ownerId?: string | null; partnerIds?: (string | null | undefined)[];
}) {
  const sctx = { warehouseId: p.warehouseId, ownerId: p.ownerId ?? null };
  const parts: { maxHeightCm?: number | null; maxWeightKg?: number | null; source: string }[] = [];
  if (p.palletType) parts.push({ maxHeightCm: p.palletType.max_load_height_cm, maxWeightKg: p.palletType.max_weight_kg, source: t('tarima {code}', { code: p.palletType.code }) });
  parts.push({
    maxHeightCm: (await resolveSetting<number | null>(tx, orgId, PALLET_MAX_HEIGHT_CM.key, sctx)).value,
    maxWeightKg: (await resolveSetting<number | null>(tx, orgId, PALLET_MAX_WEIGHT_KG.key, sctx)).value,
    source: t('ajuste del almacén'),
  });
  const ids = (p.partnerIds ?? []).filter((x): x is string => !!x);
  const rules = ids.length ? await tx<{ partner_code: string; partner_name: string; kind: string; type_code: string | null; type_id: string | null;
    max_height_cm: number | null; max_weight_kg: number | null; allow_mixed_items: boolean }[]>`
    SELECT pa.code AS partner_code, pa.name AS partner_name, pa.kind, ct.code AS type_code, r.carton_type_id AS type_id,
           r.max_height_cm::float, r.max_weight_kg::float, r.allow_mixed_items
    FROM wms.pallet_rule r JOIN wms.partner pa ON pa.id = r.partner_id LEFT JOIN wms.carton_type ct ON ct.id = r.carton_type_id
    WHERE r.org_id = ${orgId} AND r.partner_id = ANY(${ids}) AND r.archived_at IS NULL` : [];
  const problems: string[] = [];
  for (const r of rules) {
    // Frases completas para transportista y cliente: así cada idioma las arma a su modo.
    const carrier = r.kind === 'carrier';
    const who = carrier ? t('transportista {partner}', { partner: r.partner_code }) : t('cliente {partner}', { partner: r.partner_code });
    parts.push({ maxHeightCm: r.max_height_cm, maxWeightKg: r.max_weight_kg, source: who });
    if (r.type_id && p.palletType && r.type_id !== p.palletType.id) {
      const vars = { partner: r.partner_code, type_code: r.type_code, code: p.palletType.code };
      problems.push(carrier
        ? t('El transportista {partner} pide tarima {type_code}, no {code}.', vars)
        : t('El cliente {partner} pide tarima {type_code}, no {code}.', vars));
    }
  }
  return {
    limits: combineLimits(parts) as Limits,
    allowMixedItems: rules.every((r) => r.allow_mixed_items),
    rules,
    problems,
  };
}

// ---------------------------------------------------------------------
// Cajas sobre tarimas de salida: camas, estiba y mezcla de clientes
// ---------------------------------------------------------------------

interface BoxFacts { id: string; code: string; layer: number | null; weightKg: number | null; stackLimit: number | null; fragile: boolean; footprint: number | null; heightCm: number | null }

/** Peso, estiba, fragilidad y base de una caja de salida (de su tipo de caja y de lo que trae). */
async function boxFacts(tx: Tx, containerId: string): Promise<BoxFacts> {
  const [b] = await tx<{ id: string; code: string; layer: number | null; weight_kg: number | null; expected_weight_kg: number | null;
    length_cm: number | null; width_cm: number | null; height_cm: number | null; stack_limit: number | null; fragile: boolean | null }[]>`
    SELECT c.id, c.code, c.layer, c.weight_kg::float, c.expected_weight_kg::float, ct.length_cm::float, ct.width_cm::float, ct.height_cm::float,
           (SELECT min(u.stack_limit) FROM wms.container_line cl JOIN wms.item_uom u ON u.item_id = cl.item_id AND u.level = 'case'
             WHERE cl.container_id = c.id AND cl.voided_at IS NULL) AS stack_limit,
           (SELECT bool_or(it.fragile) FROM wms.container_line cl JOIN wms.item it ON it.id = cl.item_id
             WHERE cl.container_id = c.id AND cl.voided_at IS NULL) AS fragile
    FROM wms.container c LEFT JOIN wms.carton_type ct ON ct.id = c.carton_type_id WHERE c.id = ${containerId}`;
  let weight = b!.weight_kg ?? b!.expected_weight_kg;
  if (weight == null) {
    const [w] = await tx<{ kg: number | null }[]>`
      SELECT (coalesce(ct.tare_kg, 0) + coalesce((SELECT sum(cl.qty * it.weight_kg) FROM wms.container_line cl JOIN wms.item it ON it.id = cl.item_id
              WHERE cl.container_id = c.id AND cl.voided_at IS NULL), 0))::float AS kg
      FROM wms.container c LEFT JOIN wms.carton_type ct ON ct.id = c.carton_type_id WHERE c.id = ${containerId}`;
    weight = w?.kg ?? null;
  }
  const dims = [b!.length_cm, b!.width_cm].every((x) => x != null) ? b!.length_cm! * b!.width_cm! : null;
  return { id: b!.id, code: b!.code, layer: b!.layer, weightKg: weight, stackLimit: b!.stack_limit, fragile: !!b!.fragile, footprint: dims, heightCm: b!.height_cm };
}

/**
 * Pone una caja (o tote) sobre una tarima de salida. Revisa:
 *  - que la tarima sea tarima, esté abierta y sea del mismo almacén;
 *  - qué se puede mezclar (pallet.mix_scope): mismo pedido, mismo cliente y
 *    dirección (por parada) o cualquiera; nunca dos clientes salvo "any";
 *  - en qué cama va (por superficie usada de la cama de arriba) y que lo de
 *    abajo aguante: una caja "no estibar" no lleva nada encima, y una que
 *    aguanta N cajas no lleva más de N camas encima;
 *  - pesado abajo y frágil arriba (pallet.heavy_bottom).
 * Devuelve la cama asignada y los avisos.
 */
export async function placeOnPallet(ctx: CommandContext, boxId: string, palletCode: string, layerOverride?: number | null) {
  const [box] = await ctx.tx<{ id: string; code: string; kind: string; warehouse_id: string; order_id: string; customer_id: string | null; ship_to: unknown; owner_id: string; order_number: string; customer_code: string | null }[]>`
    SELECT c.id, c.code, c.kind, c.warehouse_id, c.order_id, o.customer_id, o.ship_to, o.owner_id, o.order_number, cu.code AS customer_code
    FROM wms.container c JOIN wms.outbound_order o ON o.id = c.order_id LEFT JOIN wms.partner cu ON cu.id = o.customer_id WHERE c.id = ${boxId}`;
  const [pal] = await ctx.tx<{ id: string; code: string; kind: string; status: string; order_id: string; customer_id: string | null; ship_to: unknown;
    order_number: string; customer_code: string | null; carton_type_id: string | null }[]>`
    SELECT c.id, c.code, c.kind, c.status, c.order_id, o.customer_id, o.ship_to, o.order_number, cu.code AS customer_code, c.carton_type_id
    FROM wms.container c JOIN wms.outbound_order o ON o.id = c.order_id LEFT JOIN wms.partner cu ON cu.id = o.customer_id
    WHERE c.warehouse_id = ${box!.warehouse_id} AND c.code = ${palletCode} FOR UPDATE OF c`;
  if (!pal) throw missing(t('No encontré la tarima "{palletCode}".', { palletCode }));
  if (pal.kind !== 'pallet') throw invalid(t('{palletCode} no es una tarima.', { palletCode }));
  if (box!.kind === 'pallet') throw invalid(t('Una tarima no va encima de otra.'));
  if (pal.status !== 'open') throw conflict(pal.status === 'closed' ? t('La tarima {code} ya está cerrada: reábrela.', { code: palletCode }) : t('La tarima {code} ya está {status}.', { code: palletCode, status: pal.status }));

  // ¿Qué se puede juntar?
  const sctx = { warehouseId: box!.warehouse_id, ownerId: box!.owner_id };
  const mix = (await resolveSetting<string>(ctx.tx, ctx.orgId, PALLET_MIX_SCOPE.key, sctx)).value;
  if (pal.order_id !== box!.order_id) {
    if (mix !== 'any' && (pal.customer_id ?? null) !== (box!.customer_id ?? null)) {
      throw conflict(t('No se mezclan clientes en una tarima: {palletCode} es de {customer_code} (pedido {order_number}) y la caja {code} es de {customer_code2} (pedido {order_number2}).', { palletCode, customer_code: pal.customer_code ?? t('sin cliente'), order_number: pal.order_number, code: box!.code, customer_code2: box!.customer_code ?? t('sin cliente'), order_number2: box!.order_number }));
    }
    if (mix === 'order') throw invalid(t('{palletCode} es de otro pedido ({order_number}); este almacén arma tarimas por pedido (pallet.mix_scope).', { palletCode, order_number: pal.order_number }));
    if (mix === 'customer' && JSON.stringify(pal.ship_to ?? {}) !== JSON.stringify(box!.ship_to ?? {})) {
      throw conflict(t('La caja {code} va a otra dirección que la tarima {palletCode}: una tarima por parada.', { code: box!.code, palletCode }));
    }
  }

  // Cama: por superficie de la tarima contra la base de las cajas de la cama de arriba.
  const palType = await cartonTypeById(ctx.tx, pal.carton_type_id);
  const me = await boxFacts(ctx.tx, box!.id);
  const kids = await ctx.tx<{ id: string }[]>`
    SELECT id FROM wms.container WHERE parent_container_id = ${pal.id} AND status <> 'cancelled' AND id <> ${box!.id}`;
  const others = await Promise.all(kids.map((k) => boxFacts(ctx.tx, k.id)));
  const top = Math.max(0, ...others.map((o) => o.layer ?? 1));
  let layer = layerOverride ?? null;
  if (layer == null) {
    layer = Math.max(1, top);
    if (palType && me.footprint != null && top > 0) {
      const fill = (await resolveSetting<number>(ctx.tx, ctx.orgId, PALLET_LAYER_FILL_PCT.key, { warehouseId: box!.warehouse_id })).value / 100;
      const area = (palType.length_cm + 2 * palType.overhang_cm) * (palType.width_cm + 2 * palType.overhang_cm);
      const used = others.filter((o) => (o.layer ?? 1) === top).reduce((s, o) => s + (o.footprint ?? 0), 0);
      if (used + me.footprint > area * fill + 1e-9) layer = top + 1;
    }
  }

  // Estiba: lo de abajo debe aguantar las camas que lleva encima.
  for (const o of others) {
    const below = o.layer ?? 1;
    if (below >= layer) continue;
    const above = layer - below;
    if (o.stackLimit != null && above > o.stackLimit) {
      throw conflict(o.stackLimit === 0
        ? t('La caja {code} no se estiba (está en la cama {below}): no se le puede poner {code2} encima.', { code: o.code, below, code2: me.code })
        : t('La caja {code} aguanta {stackLimit} caja(s) encima y {code2} quedaría a {above} camas sobre ella.', { code: o.code, stackLimit: o.stackLimit, code2: me.code, above }));
    }
  }
  // Pesado abajo, frágil arriba.
  const warnings: string[] = [];
  const rule = (await resolveSetting<string>(ctx.tx, ctx.orgId, PALLET_HEAVY_BOTTOM.key, sctx)).value;
  if (rule !== 'off') {
    const lower = others.filter((o) => (o.layer ?? 1) < layer!);
    const lighter = me.weightKg != null ? lower.find((o) => o.weightKg != null && o.weightKg < me.weightKg!) : undefined;
    const fragile = lower.find((o) => o.fragile);
    const msg = fragile
      ? t('La caja {code} trae artículos frágiles y quedaría abajo de {code2}: lo frágil va arriba.', { code: fragile.code, code2: me.code })
      : lighter ? t('La caja {code} ({weightKg} kg) va encima de {code2} ({weightKg2} kg): lo pesado va abajo.', { code: me.code, weightKg: me.weightKg, code2: lighter.code, weightKg2: lighter.weightKg }) : null;
    if (msg && rule === 'block') throw conflict(msg);
    if (msg) warnings.push(msg);
  }
  await ctx.tx`UPDATE wms.container SET parent_container_id = ${pal.id}, layer = ${layer} WHERE id = ${box!.id}`;
  return { palletId: pal.id, layer, warnings };
}

// ---------------------------------------------------------------------
// Revisión al cerrar una caja o una tarima de salida
// ---------------------------------------------------------------------

/**
 * Se llama desde pack.close. Para una caja: peso contra el máximo del tipo
 * de caja, volumen contra su interior, artículos que van solos e
 * incompatibles. Para una tarima: altura (medida o calculada por camas) y
 * peso contra los límites del tipo, del almacén, del cliente y del
 * transportista, el tipo de tarima que pide el cliente y si acepta mixtas.
 * Según el ajuste, bloquea (error) o devuelve avisos.
 */
export async function checkContainerOnClose(ctx: CommandContext, containerId: string, measured: { weightKg?: number | null; heightCm?: number | null }) {
  const [c] = await ctx.tx<{ id: string; code: string; kind: string; warehouse_id: string; owner_id: string; customer_id: string | null; carrier_id: string | null; carton_type_id: string | null }[]>`
    SELECT c.id, c.code, c.kind, c.warehouse_id, o.owner_id, o.customer_id, o.carrier_id, c.carton_type_id
    FROM wms.container c JOIN wms.outbound_order o ON o.id = c.order_id WHERE c.id = ${containerId}`;
  const sctx = { warehouseId: c!.warehouse_id, ownerId: c!.owner_id };
  const type = await cartonTypeById(ctx.tx, c!.carton_type_id);
  const problems: string[] = [];
  let heightCm: number | null = measured.heightCm ?? null;
  let mode: string;

  if (c!.kind === 'pallet') {
    mode = (await resolveSetting<string>(ctx.tx, ctx.orgId, PALLET_LIMIT_CHECK.key, sctx)).value;
    // Clientes y transportistas de todo lo que va encima (puede haber varios pedidos por parada).
    const parties = await ctx.tx<{ customer_id: string | null; carrier_id: string | null }[]>`
      SELECT DISTINCT o.customer_id, o.carrier_id FROM wms.container k JOIN wms.outbound_order o ON o.id = k.order_id
      WHERE k.parent_container_id = ${c!.id} AND k.status <> 'cancelled'`;
    const partnerIds = [c!.customer_id, c!.carrier_id, ...parties.flatMap((x) => [x.customer_id, x.carrier_id])];
    const lim = await resolvePalletLimits(ctx.tx, ctx.orgId, { palletType: type, warehouseId: c!.warehouse_id, ownerId: c!.owner_id, partnerIds: [...new Set(partnerIds)] });
    problems.push(...lim.problems);
    if (!lim.allowMixedItems) {
      const [n] = await ctx.tx<{ n: number }[]>`
        SELECT count(DISTINCT cl.item_id)::int AS n FROM wms.container k JOIN wms.container_line cl ON cl.container_id = k.id
        WHERE (k.parent_container_id = ${c!.id} OR k.id = ${c!.id}) AND k.status <> 'cancelled' AND cl.voided_at IS NULL`;
      if ((n?.n ?? 0) > 1) problems.push(t('El cliente no acepta tarimas mixtas y {code} trae {n} artículos distintos.', { code: c!.code, n: n!.n }));
    }
    // Altura calculada: tarima vacía + la caja más alta de cada cama.
    let heightSource = 'medida';
    if (heightCm == null && type) {
      const layers = await ctx.tx<{ layer: number; h: number | null; missing: number }[]>`
        SELECT coalesce(k.layer, 1) AS layer, max(ct.height_cm)::float AS h, count(*) FILTER (WHERE ct.height_cm IS NULL)::int AS missing
        FROM wms.container k LEFT JOIN wms.carton_type ct ON ct.id = k.carton_type_id
        WHERE k.parent_container_id = ${c!.id} AND k.status <> 'cancelled' GROUP BY 1`;
      if (layers.every((l) => l.missing === 0 && l.h != null)) {
        heightCm = type.height_cm + layers.reduce((s, l) => s + l.h!, 0);
        heightSource = t('calculada por camas');
      }
    }
    const weight = measured.weightKg ?? (await expectedWeight(ctx, c!.id));
    problems.push(...checkPallet({ code: c!.code, heightCm, weightKg: weight, heightSource, weightSource: measured.weightKg ? t('báscula') : t('calculado') }, lim.limits));
  } else {
    mode = (await resolveSetting<string>(ctx.tx, ctx.orgId, PACK_BOX_CAPACITY_CHECK.key, sctx)).value;
    if (mode === 'off') return { warnings: [], heightCm };
    const lines = await ctx.tx<{ sku: string; qty: number; weight_kg: number | null; vol_l: number | null; ship_alone: boolean; temperature_class: string; hazard_class: string | null }[]>`
      SELECT it.sku, sum(cl.qty)::float AS qty, it.weight_kg::float,
             coalesce(nullif(it.attributes->>'volumeL','')::float, it.length_cm * it.width_cm * it.height_cm / 1000,
                      (nullif(it.attributes->>'lengthCm','')::float * nullif(it.attributes->>'widthCm','')::float * nullif(it.attributes->>'heightCm','')::float) / 1000)::float AS vol_l,
             it.ship_alone, it.temperature_class, it.hazard_class
      FROM wms.container_line cl JOIN wms.item it ON it.id = cl.item_id
      WHERE cl.container_id = ${c!.id} AND cl.voided_at IS NULL GROUP BY it.id`;
    if (type) {
      const weight = measured.weightKg ?? (await expectedWeight(ctx, c!.id));
      if (weight != null && weight > type.max_weight_kg + 1e-9) problems.push(t('La caja {code} pesa {weight} kg y la caja {code2} aguanta {max_weight_kg} kg.', { code: c!.code, weight, code2: type.code, max_weight_kg: type.max_weight_kg }));
      const vol = lines.reduce((s, l) => s + (l.vol_l ?? 0) * l.qty, 0);
      const cap = (type.length_cm * type.width_cm * type.height_cm) / 1000;
      if (vol > cap + 1e-9) problems.push(t('Lo que trae la caja {code} ocupa {round} L y la caja {code2} mide {round2} L por dentro.', { code: c!.code, round: Math.round(vol * 100) / 100, code2: type.code, round2: Math.round(cap * 100) / 100 }));
    }
    const alone = lines.find((l) => l.ship_alone);
    if (alone && (lines.length > 1 || alone.qty > 1)) problems.push(t('{sku} se envía en su propia caja (una pieza por caja, sin mezclar).', { sku: alone.sku }));
    const temps = [...new Set(lines.map((l) => l.temperature_class))];
    if (temps.length > 1) problems.push(t('La caja {code} mezcla temperaturas ({temps}): sepáralas.', { code: c!.code, temps: temps.join(', ') }));
    const hz = [...new Set(lines.map((l) => l.hazard_class).filter((x): x is string => !!x))];
    if (hz.length > 1) {
      const [bad] = await ctx.tx<{ class_a: string; class_b: string }[]>`
        SELECT class_a, class_b FROM wms.hazard_incompatibility WHERE org_id = ${ctx.orgId} AND archived_at IS NULL
          AND class_a = ANY(${hz}) AND class_b = ANY(${hz}) LIMIT 1`;
      if (bad) problems.push(t('La caja {code} junta clases de riesgo incompatibles ({class_a} y {class_b}).', { code: c!.code, class_a: bad.class_a, class_b: bad.class_b }));
    }
  }
  if (problems.length && mode === 'block') throw conflict(problems.join(' '), { problems });
  return { warnings: problems, heightCm };
}

// ---------------------------------------------------------------------
// Datos de empaque de un artículo para los cálculos de tarima
// ---------------------------------------------------------------------

/**
 * La caja del artículo como la usa core/pallet.ts: medidas y peso de la
 * unidad de nivel caja, TI y HI de la unidad de nivel tarima, estiba y
 * orientación. Null (con el motivo) si al maestro le faltan datos.
 */
export async function caseSpecOf(db: Db, itemId: string): Promise<{ spec: (CaseSpec & { factor: number; uom: string }) | null; missing: string | null }> {
  const [r] = await db<{ sku: string; fragile: boolean; uom: string | null; factor: number | null; length_cm: number | null; width_cm: number | null; height_cm: number | null;
    weight_kg: number | null; stack_limit: number | null; this_side_up: boolean | null; ti: number | null; hi: number | null; unit_weight: number | null }[]>`
    SELECT it.sku, it.fragile, cs.uom, cs.factor::float, cs.length_cm::float, cs.width_cm::float, cs.height_cm::float, cs.weight_kg::float,
           cs.stack_limit, cs.this_side_up, pl.ti, pl.hi, it.weight_kg::float AS unit_weight
    FROM wms.item it
    LEFT JOIN LATERAL (SELECT * FROM wms.item_uom u WHERE u.item_id = it.id AND u.level = 'case' ORDER BY u.factor LIMIT 1) cs ON true
    LEFT JOIN LATERAL (SELECT * FROM wms.item_uom u WHERE u.item_id = it.id AND u.level = 'pallet' ORDER BY u.factor LIMIT 1) pl ON true
    WHERE it.id = ${itemId}`;
  if (!r) throw missing(t('No encontré el artículo.'));
  if (!r.uom) return { spec: null, missing: t('{sku} no tiene unidad de nivel caja en su jerarquía de empaque.', { sku: r.sku }) };
  if (r.length_cm == null || r.width_cm == null || r.height_cm == null) return { spec: null, missing: t('La caja {uom} de {sku} no tiene medidas.', { uom: r.uom, sku: r.sku }) };
  const weight = r.weight_kg ?? (r.unit_weight != null ? r.unit_weight * r.factor! : null);
  if (weight == null) return { spec: null, missing: t('La caja {uom} de {sku} no tiene peso.', { uom: r.uom, sku: r.sku }) };
  return {
    spec: {
      sku: r.sku, uom: r.uom, factor: r.factor!, lengthCm: r.length_cm, widthCm: r.width_cm, heightCm: r.height_cm, weightKg: weight,
      ti: r.ti, hi: r.hi, stackLimit: r.stack_limit, thisSideUp: !!r.this_side_up, fragile: r.fragile,
    },
    missing: null,
  };
}

export function registerPacking(r: Registry) {
  r.command({
    name: 'carton.type_set',
    description:
      m('Registra o actualiza un tipo de contenedor del catálogo (caja, tote, jaula, tarima o contenedor): medidas interiores (en tarimas: largo y ancho de la cubierta y alto de la tarima vacía), peso máximo, peso vacío, altura máxima cargada y de dónde salen las medidas.'),
    input: z.object({
      code, name: z.string().trim().min(1).max(80), kind: z.enum(['box', 'pallet', 'tote', 'cage', 'container']).default('box'),
      lengthCm: z.coerce.number().positive(), widthCm: z.coerce.number().positive(), heightCm: z.coerce.number().positive(),
      maxWeightKg: z.coerce.number().positive(), tareKg: z.coerce.number().min(0).default(0),
      maxLoadHeightCm: z.coerce.number().positive().optional(), overhangCm: z.coerce.number().min(0).default(0),
      nestRank: z.coerce.number().int().min(1).max(9).optional(), standard: z.string().trim().max(600).optional(),
      archive: z.boolean().default(false),
    }),
    importable: { entity: 'carton_type', order: 15, label: m('Tipos de caja y tarima') },
    async handler(ctx, i) {
      if (i.kind === 'pallet' && i.maxLoadHeightCm != null && i.maxLoadHeightCm <= i.heightCm) {
        throw invalid(t('La altura máxima cargada ({maxLoadHeightCm} cm) debe ser mayor que la tarima vacía ({heightCm} cm).', { maxLoadHeightCm: i.maxLoadHeightCm, heightCm: i.heightCm }));
      }
      const [row] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.carton_type (org_id, code, name, kind, length_cm, width_cm, height_cm, max_weight_kg, tare_kg, max_load_height_cm,
                                     overhang_cm, nest_rank, standard, archived_at, created_by)
        VALUES (${ctx.orgId}, ${i.code}, ${i.name}, ${i.kind}, ${i.lengthCm}, ${i.widthCm}, ${i.heightCm}, ${i.maxWeightKg}, ${i.tareKg},
                ${i.maxLoadHeightCm ?? null}, ${i.overhangCm}, ${i.nestRank ?? null}, ${i.standard ?? null},
                ${i.archive ? ctx.tx`now()` : null}, ${ctx.actor.id})
        ON CONFLICT (org_id, code) DO UPDATE SET name = EXCLUDED.name, kind = EXCLUDED.kind, length_cm = EXCLUDED.length_cm, width_cm = EXCLUDED.width_cm,
          height_cm = EXCLUDED.height_cm, max_weight_kg = EXCLUDED.max_weight_kg, tare_kg = EXCLUDED.tare_kg,
          max_load_height_cm = EXCLUDED.max_load_height_cm, overhang_cm = EXCLUDED.overhang_cm, nest_rank = EXCLUDED.nest_rank,
          standard = EXCLUDED.standard, archived_at = EXCLUDED.archived_at
        RETURNING id`;
      await ctx.audit('carton.type_set', 'carton_type', row!.id, null, i);
      return { id: row!.id };
    },
  });

  r.command({
    name: 'pallet.rule_set',
    description:
      m('Límites de tarima que pide un cliente o un transportista: tipo de tarima, altura y peso máximos (con todo y tarima) y si acepta tarimas mixtas. Se revisan al cerrar la tarima, junto con los del tipo de tarima y del almacén; gana el más estricto.'),
    input: z.object({
      partnerKind: z.enum(['customer', 'carrier']), partnerCode: code, palletTypeCode: code.optional(),
      maxHeightCm: z.coerce.number().positive().optional(), maxWeightKg: z.coerce.number().positive().optional(),
      allowMixedItems: z.boolean().default(true), note: z.string().trim().max(300).optional(), archive: z.boolean().default(false),
    }),
    importable: { entity: 'pallet_rule', order: 18, label: m('Reglas de tarima por cliente o transportista') },
    async handler(ctx, i) {
      const [pa] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${ctx.orgId} AND kind = ${i.partnerKind} AND code = ${i.partnerCode}`;
      if (!pa) throw missing(i.partnerKind === 'carrier' ? t('No encontré el transportista "{code}".', { code: i.partnerCode }) : t('No encontré el cliente "{code}".', { code: i.partnerCode }));
      const type = i.palletTypeCode ? await cartonTypeByCode(ctx.tx, ctx.orgId, i.palletTypeCode) : null;
      if (type && type.kind !== 'pallet') throw invalid(t('{code} no es un tipo de tarima.', { code: type.code }));
      const [before] = await ctx.tx`SELECT * FROM wms.pallet_rule WHERE partner_id = ${pa.id} AND archived_at IS NULL FOR UPDATE`;
      if (before) await ctx.tx`UPDATE wms.pallet_rule SET archived_at = now() WHERE id = ${before.id as string}`;
      let id: string | null = null;
      if (!i.archive) {
        const [row] = await ctx.tx<{ id: string }[]>`
          INSERT INTO wms.pallet_rule (org_id, partner_id, carton_type_id, max_height_cm, max_weight_kg, allow_mixed_items, note, created_by)
          VALUES (${ctx.orgId}, ${pa.id}, ${type?.id ?? null}, ${i.maxHeightCm ?? null}, ${i.maxWeightKg ?? null}, ${i.allowMixedItems}, ${i.note ?? null}, ${ctx.actor.id})
          RETURNING id`;
        id = row!.id;
      }
      await ctx.audit('pallet.rule_set', 'pallet_rule', id ?? (before?.id as string), before ?? null, i);
      return { id, archived: i.archive };
    },
  });

  r.command({
    name: 'pack.suggest',
    description:
      m('Sugiere en qué cajas del catálogo empacar lo surtido de un pedido: por volumen, medidas y peso, sin mezclar temperaturas ni clases de riesgo incompatibles, con lo que va solo en su propia caja y el orden de acomodo (pesado abajo, frágil arriba). No cambia nada.'),
    input: z.object({ orderId: z.string().uuid() }),
    async scope(i, ctx) {
      const o = await loadOrder(ctx, i.orderId, false);
      return { warehouseId: o.warehouse_id, ownerId: o.owner_id };
    },
    async handler(ctx, i) {
      const o = await loadOrder(ctx, i.orderId, false);
      const fill = (await resolveSetting<number>(ctx.tx, ctx.orgId, CARTON_FILL_PCT.key, { warehouseId: o.warehouse_id })).value / 100;
      const items = await ctx.tx<CartonItem[]>`
        SELECT it.sku, sum(ol.picked_qty - ol.packed_qty)::float AS qty, it.weight_kg::float, it.attributes,
               it.length_cm::float, it.width_cm::float, it.height_cm::float, it.fragile, it.ship_alone, it.temperature_class, it.hazard_class
        FROM wms.order_line ol JOIN wms.item it ON it.id = ol.item_id WHERE ol.order_id = ${o.id} AND ol.picked_qty > ol.packed_qty
        GROUP BY it.id ORDER BY it.sku`;
      if (!items.length) throw invalid(t('No hay nada surtido pendiente de empacar en este pedido.'));
      const boxes = await ctx.tx<CartonBox[]>`
        SELECT code, name, ARRAY[length_cm, width_cm, height_cm]::float[] AS dims, (length_cm * width_cm * height_cm / 1000)::float AS vol,
               max_weight_kg::float, tare_kg::float
        FROM wms.carton_type WHERE org_id = ${ctx.orgId} AND kind = 'box' AND archived_at IS NULL ORDER BY length_cm * width_cm * height_cm`;
      if (!boxes.length) throw invalid(t('No hay tipos de caja en el catálogo: regístralos primero.'));
      const incompatible = await ctx.tx<{ class_a: string; class_b: string }[]>`
        SELECT class_a, class_b FROM wms.hazard_incompatibility WHERE org_id = ${ctx.orgId} AND archived_at IS NULL`;
      return cartonize(items, boxes, fill, incompatible.map((x) => [x.class_a, x.class_b] as [string, string]));
    },
  });

  r.command({
    name: 'pack.remove',
    description: m('Saca piezas de una caja abierta (desempaque parcial). La línea anterior queda anulada en el historial.'),
    input: z.object({ containerId: z.string().uuid(), sku: code, qty: z.coerce.number().positive(), reason }),
    scope: containerScope,
    async handler(ctx, i) {
      const c = await loadContainer(ctx, i.containerId);
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku);
      const removed = await removeFromContainer(ctx, c, item.id, item.sku, i.qty * item.factor, i.reason);
      await ctx.audit('pack.remove', 'container', c.id, null, { ...i, removed });
      return { removed: removed.reduce((s, x) => s + x.qty, 0) };
    },
  });

  r.command({
    name: 'pack.move',
    description: m('Reempaque: pasa piezas de una caja a otra del mismo pedido (ambas abiertas).'),
    input: z.object({ fromContainerId: z.string().uuid(), toContainerId: z.string().uuid(), sku: code, qty: z.coerce.number().positive(), reason }),
    scope: (i, ctx) => containerScope({ containerId: i.fromContainerId }, ctx),
    async handler(ctx, i) {
      const from = await loadContainer(ctx, i.fromContainerId);
      const to = await loadContainer(ctx, i.toContainerId);
      if (from.order_id !== to.order_id) throw invalid(t('Solo se reempaca entre cajas del mismo pedido.'));
      if (to.status !== 'open') throw conflict(t('La caja {code} no está abierta.', { code: to.code }));
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku);
      const removed = await removeFromContainer(ctx, from, item.id, item.sku, i.qty * item.factor, t('Reempaque a {code}: {reason}', { code: to.code, reason: i.reason }));
      for (const x of removed) {
        await packUnits(ctx, { containerId: to.id, orderId: to.order_id, item, units: x.qty, lotId: x.lotId, serial: x.serial });
      }
      await ctx.audit('pack.move', 'container', from.id, null, { ...i, to: to.code });
      return { moved: i.qty * item.factor };
    },
  });

  r.command({
    name: 'pack.reopen',
    description: m('Reabre una caja o tarima cerrada (por ejemplo para corregir su contenido). Una caja embarcada no se reabre.'),
    input: z.object({ containerId: z.string().uuid(), reason }),
    scope: containerScope,
    async handler(ctx, i) {
      const c = await loadContainer(ctx, i.containerId);
      if (c.status !== 'closed') throw conflict(t('La caja {code} está {status}: solo se reabre una caja cerrada.', { code: c.code, status: c.status }));
      await ctx.tx`UPDATE wms.container SET status = 'open', weight_kg = NULL, height_cm = NULL WHERE id = ${c.id}`;
      await ctx.audit('pack.reopen', 'container', c.id, { status: 'closed' }, { status: 'open', reason: i.reason });
      await refreshOrderStatus(ctx, c.order_id);
      return { containerId: c.id };
    },
  });

  r.command({
    name: 'pack.unpack',
    description: m('Desempaca una caja completa (abierta o cerrada): su contenido vuelve a quedar surtido sin empacar y la caja se cancela.'),
    input: z.object({ containerId: z.string().uuid(), reason }),
    scope: containerScope,
    async handler(ctx, i) {
      const c = await loadContainer(ctx, i.containerId);
      if (!['open', 'closed'].includes(c.status)) throw conflict(t('La caja {code} está {status}.', { code: c.code, status: c.status }));
      const lines = await voidContainerLines(ctx, { containerId: c.id }, t('Desempaque: {reason}', { reason: i.reason }));
      // Si es tarima, las cajas encima se quedan sueltas (no se desempacan).
      await ctx.tx`UPDATE wms.container SET parent_container_id = NULL, layer = NULL WHERE parent_container_id = ${c.id}`;
      await ctx.tx`UPDATE wms.container SET status = 'cancelled', cancel_reason = ${i.reason} WHERE id = ${c.id}`;
      await refreshOrderStatus(ctx, c.order_id);
      await ctx.audit('pack.unpack', 'container', c.id, null, { ...i, lines });
      return { voidedLines: lines };
    },
  });

  r.command({
    name: 'pack.nest',
    description:
      m('Pone una caja sobre una tarima abierta (o la deja suelta si no se indica tarima). Revisa qué se puede juntar en la tarima (pedido, cliente y parada), en qué cama va, que lo de abajo aguante la estiba y que lo pesado vaya abajo.'),
    input: z.object({ containerId: z.string().uuid(), palletCode: code.nullable().default(null), layer: z.coerce.number().int().positive().optional() }),
    scope: containerScope,
    async handler(ctx, i) {
      const c = await loadContainer(ctx, i.containerId);
      if (c.kind === 'pallet') throw invalid(t('Una tarima no va encima de otra.'));
      if (['shipped', 'cancelled'].includes(c.status)) throw conflict(t('La caja {code} está {status}.', { code: c.code, status: c.status }));
      if (c.parent_container_id) {
        const [old] = await ctx.tx<{ code: string; status: string }[]>`SELECT code, status FROM wms.container WHERE id = ${c.parent_container_id}`;
        if (old && old.status !== 'open') throw conflict(t('La caja {code} va en la tarima {code2}, que está cerrada: reábrela para quitarla.', { code: c.code, code2: old.code }));
      }
      if (!i.palletCode) {
        await ctx.tx`UPDATE wms.container SET parent_container_id = NULL, layer = NULL WHERE id = ${c.id}`;
        return { containerId: c.id, palletCode: null, layer: null, warnings: [] };
      }
      const placed = await placeOnPallet(ctx, c.id, i.palletCode, i.layer ?? null);
      await ctx.audit('pack.nest', 'container', c.id, { parent: c.parent_container_id, layer: c.layer }, { pallet: i.palletCode, layer: placed.layer });
      return { containerId: c.id, palletCode: i.palletCode, layer: placed.layer, warnings: placed.warnings };
    },
  });

  r.command({
    name: 'pack.finish',
    description: m('Termina el empaque de un pedido verificando a ciegas: todo lo surtido debe estar escaneado en cajas cerradas. Si algo falta o sobra, dice qué.'),
    input: z.object({ orderId: z.string().uuid() }),
    async scope(i, ctx) {
      const o = await loadOrder(ctx, i.orderId, false);
      return { warehouseId: o.warehouse_id, ownerId: o.owner_id };
    },
    async handler(ctx, i) {
      const o = await loadOrder(ctx, i.orderId);
      const diffs = await ctx.tx<{ sku: string; picked: number; packed: number }[]>`
        SELECT it.sku, sum(ol.picked_qty)::float AS picked, sum(ol.packed_qty)::float AS packed
        FROM wms.order_line ol JOIN wms.item it ON it.id = ol.item_id WHERE ol.order_id = ${o.id}
        GROUP BY it.sku HAVING sum(ol.picked_qty) <> sum(ol.packed_qty) ORDER BY it.sku`;
      const open = await ctx.tx<{ code: string }[]>`SELECT code FROM wms.container WHERE order_id = ${o.id} AND status = 'open' ORDER BY code`;
      if (diffs.length || open.length) {
        const parts = diffs.map((d) => t('{sku}: surtido {picked}, empacado {packed}', d));
        if (open.length) parts.push(t('cajas abiertas: {list}', { list: open.map((c) => c.code).join(', ') }));
        throw conflict(t('El empaque no cuadra con lo surtido. {parts}.', { parts: parts.join('; ') }), { differences: diffs, openContainers: open.map((c) => c.code) });
      }
      const status = await refreshOrderStatus(ctx, o.id);
      await ctx.audit('pack.finish', 'outbound_order', o.id, null, { status });
      return { orderId: o.id, status };
    },
  });

  r.query({
    name: 'view.packing_list',
    description: m('Lista de empaque de un pedido (para imprimir): cajas, tarimas y su contenido con lotes y series.'),
    input: z.object({ orderId: z.string().uuid() }),
    async handler(ctx, i) {
      return packingList(ctx.db, ctx.orgId, i.orderId);
    },
  });

  r.query({
    name: 'view.carton_types',
    description: m('Catálogo de tipos de contenedor: cajas, totes, jaulas, tarimas y contenedores, con medidas, pesos y de dónde salen.'),
    input: z.object({}),
    async handler(ctx) {
      return ctx.db`SELECT code, name, kind, length_cm::float, width_cm::float, height_cm::float, max_weight_kg::float, tare_kg::float,
                           max_load_height_cm::float, overhang_cm::float, nest_rank, standard, archived_at
                    FROM wms.carton_type WHERE org_id = ${ctx.orgId} ORDER BY archived_at NULLS FIRST, kind, length_cm * width_cm * height_cm`;
    },
  });

  r.query({
    name: 'view.pallet_plan',
    description:
      m('Propuesta de armado de tarimas de salida para uno o varios pedidos (una parada): tarimas completas por artículo con su TI×HI y tarimas mixtas con lo pesado abajo y lo frágil arriba, contra los límites del tipo de tarima, del almacén y del cliente.'),
    input: z.object({ orderIds: z.array(z.string().uuid()).min(1).max(200), palletTypeCode: code }),
    async handler(ctx, i) {
      const orders = await ctx.db<{ id: string; order_number: string; warehouse_id: string; owner_id: string; customer_id: string | null; carrier_id: string | null }[]>`
        SELECT id, order_number, warehouse_id, owner_id, customer_id, carrier_id FROM wms.outbound_order WHERE org_id = ${ctx.orgId} AND id = ANY(${i.orderIds})`;
      if (orders.length !== i.orderIds.length) throw missing(t('No encontré alguno de los pedidos.'));
      if (new Set(orders.map((o) => o.warehouse_id)).size > 1) throw invalid(t('Los pedidos son de almacenes distintos.'));
      const customers = new Set(orders.map((o) => o.customer_id ?? ''));
      const type = await cartonTypeByCode(ctx.db, ctx.orgId, i.palletTypeCode);
      if (type.kind !== 'pallet') throw invalid(t('{code} no es un tipo de tarima.', { code: type.code }));
      const lim = await resolvePalletLimits(ctx.db, ctx.orgId, {
        palletType: type, warehouseId: orders[0]!.warehouse_id, ownerId: orders[0]!.owner_id,
        partnerIds: [...new Set(orders.flatMap((o) => [o.customer_id, o.carrier_id]))],
      });
      const lines = await ctx.db<{ item_id: string; sku: string; units: number }[]>`
        SELECT ol.item_id, it.sku, sum(ol.qty - ol.short_qty - ol.substituted_qty)::float AS units
        FROM wms.order_line ol JOIN wms.item it ON it.id = ol.item_id WHERE ol.order_id = ANY(${i.orderIds}) GROUP BY ol.item_id, it.sku ORDER BY it.sku`;
      const warnings: string[] = [...lim.problems];
      if (customers.size > 1) warnings.push(t('Los pedidos son de clientes distintos: cada cliente lleva sus propias tarimas.'));
      const cases: (CaseSpec & { cases: number })[] = [];
      const loose: { sku: string; units: number }[] = [];
      for (const l of lines) {
        const { spec, missing } = await caseSpecOf(ctx.db, l.item_id);
        if (!spec) { warnings.push(missing!); loose.push({ sku: l.sku, units: l.units }); continue; }
        const full = Math.floor(l.units / spec.factor);
        if (full > 0) cases.push({ ...spec, cases: full });
        const rest = l.units - full * spec.factor;
        if (rest > 0) loose.push({ sku: l.sku, units: rest });
      }
      const fill = (await resolveSetting<number>(ctx.db, ctx.orgId, PALLET_LAYER_FILL_PCT.key, { warehouseId: orders[0]!.warehouse_id })).value;
      const plan = planPallets(cases, palletSpec(type), lim.limits, { layerFillPct: fill, allowMixed: lim.allowMixedItems });
      if (loose.length) warnings.push(t('Piezas sueltas (no completan caja): {loose}. Van en cajas de empaque (pack.suggest).', { loose: loose.map((x) => `${x.sku} ${x.units}`).join(', ') }));
      return { palletType: type.code, limits: lim.limits, pallets: plan.pallets, loose, warnings: [...warnings, ...plan.warnings] };
    },
  });
}

// ---------------------------------------------------------------------
// Cartonización
// ---------------------------------------------------------------------

export interface CartonItem {
  sku: string; qty: number; weight_kg: number | null; attributes: Record<string, unknown>;
  length_cm?: number | null; width_cm?: number | null; height_cm?: number | null;
  fragile?: boolean; ship_alone?: boolean; temperature_class?: string; hazard_class?: string | null;
}
export interface CartonBox { code: string; name: string; dims: number[]; vol: number; max_weight_kg: number; tare_kg: number }

/**
 * Cartonización con reglas:
 *  1. Se separan los artículos en grupos que pueden ir juntos: misma
 *     temperatura y sin clases de riesgo incompatibles. Lo que "se envía en
 *     su propia caja" va una pieza por caja.
 *  2. Cada grupo se llena por primer ajuste decreciente: de la pieza más
 *     voluminosa a la menor; para cada caja nueva, la más chica donde cabe
 *     todo lo que queda; si no hay, la más grande donde cabe al menos la
 *     pieza más grande. Revisa que cada pieza quepa por medidas (lado mayor
 *     contra lado mayor) y que no pase el peso máximo.
 *  3. En cada caja se da el orden de acomodo: pesado abajo, frágil arriba.
 * Las medidas salen de las columnas del artículo o, si no, de sus atributos.
 */
export function cartonize(items: CartonItem[], boxes: CartonBox[], fill: number, incompatible: [string, string][] = []) {
  const warnings: string[] = [];
  type Unit = { sku: string; vol: number; kg: number; dims: number[]; fragile: boolean };
  type Group = { temp: string; hazards: Set<string>; units: Unit[]; alone: boolean };
  const clash = (a: string, b: string) => incompatible.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  const groups: Group[] = [];
  for (const it of items) {
    const a = it.attributes ?? {};
    const dims = [Number(it.length_cm ?? a.lengthCm) || 0, Number(it.width_cm ?? a.widthCm) || 0, Number(it.height_cm ?? a.heightCm) || 0].sort((x, y) => y - x);
    const vol = Number(a.volumeL) > 0 ? Number(a.volumeL) : dims.every((d) => d > 0) ? (dims[0]! * dims[1]! * dims[2]!) / 1000 : null;
    if (vol == null) warnings.push(t('{sku} no tiene medidas: se cuenta sin volumen.', { sku: it.sku }));
    if (it.weight_kg == null) warnings.push(t('{sku} no tiene peso: se cuenta sin peso.', { sku: it.sku }));
    const temp = it.temperature_class ?? 'ambient';
    const hz = it.hazard_class ?? null;
    const unit = (): Unit => ({ sku: it.sku, vol: vol ?? 0, kg: it.weight_kg ?? 0, dims, fragile: !!it.fragile });
    if (it.ship_alone) {
      for (let n = 0; n < it.qty; n++) groups.push({ temp, hazards: new Set(hz ? [hz] : []), units: [unit()], alone: true });
      continue;
    }
    let g = groups.find((x) => !x.alone && x.temp === temp && (!hz || [...x.hazards].every((h) => !clash(h, hz))));
    if (!g) { g = { temp, hazards: new Set(), units: [], alone: false }; groups.push(g); }
    if (hz) g.hazards.add(hz);
    for (let n = 0; n < it.qty; n++) g.units.push(unit());
  }
  if (groups.filter((g) => !g.alone).length > 1) warnings.push(t('Hay artículos que no pueden ir juntos (temperatura o clase de riesgo): van en cajas separadas.'));

  const fits = (u: Unit, b: CartonBox) => {
    const bd = [...b.dims].sort((x, y) => y - x);
    return u.dims.every((d, k) => d <= bd[k]!) && u.kg + b.tare_kg <= b.max_weight_kg;
  };
  const out: { cartonType: string; name: string; contents: Record<string, number>; volumeL: number; weightKg: number; fillPct: number; loadOrder: string[]; alone?: boolean }[] = [];
  const unboxed: Record<string, number> = {};
  for (const g of groups) {
    let rest = [...g.units].sort((a, b) => b.vol - a.vol);
    while (rest.length) {
      const vol = rest.reduce((s, u) => s + u.vol, 0);
      const kg = rest.reduce((s, u) => s + u.kg, 0);
      let box = boxes.find((b) => b.vol * fill >= vol && b.max_weight_kg >= kg + b.tare_kg && rest.every((u) => fits(u, b)));
      if (!box) box = [...boxes].reverse().find((b) => fits(rest[0]!, b));
      if (!box) {
        // La pieza no cabe en ninguna caja: va en su propio empaque.
        unboxed[rest[0]!.sku] = (unboxed[rest[0]!.sku] ?? 0) + 1;
        rest = rest.slice(1);
        continue;
      }
      const inBox: Unit[] = [];
      const left: Unit[] = [];
      let usedVol = 0;
      let usedKg = box.tare_kg;
      for (const u of rest) {
        if (fits(u, box) && usedVol + u.vol <= box.vol * fill + 1e-9 && usedKg + u.kg <= box.max_weight_kg + 1e-9) {
          inBox.push(u);
          usedVol += u.vol;
          usedKg += u.kg;
        } else left.push(u);
      }
      if (!inBox.length) {
        // Por volumen útil no entra ni una: se pone sola en la caja más grande que la admite.
        const first = rest[0]!;
        inBox.push(first);
        left.splice(left.indexOf(first), 1);
        usedVol = first.vol;
        usedKg = box.tare_kg + first.kg;
      }
      const contents: Record<string, number> = {};
      for (const u of inBox) contents[u.sku] = (contents[u.sku] ?? 0) + 1;
      // Orden de acomodo: primero lo pesado (abajo), al final lo frágil (arriba).
      const order = [...new Set([...inBox].sort((a, b) => Number(a.fragile) - Number(b.fragile) || b.kg - a.kg).map((u) => u.sku))];
      out.push({ cartonType: box.code, name: box.name, contents, volumeL: Math.round(usedVol * 100) / 100, weightKg: Math.round(usedKg * 1000) / 1000,
        fillPct: Math.round((usedVol / box.vol) * 100), loadOrder: order, ...(g.alone ? { alone: true } : {}) });
      rest = left;
    }
  }
  return { boxes: out, unboxed, warnings: [...new Set(warnings)] };
}
