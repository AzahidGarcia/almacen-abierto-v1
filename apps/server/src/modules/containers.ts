// Contenedores de inventario (LPN anidado): crear, anidar y desanidar,
// mover el árbol completo con un escaneo, armar tarimas desde inventario
// suelto (paletizar con su patrón TI×HI), cerrar validando altura y peso,
// reabrir, desarmar, vaciar, etiquetas (con SSCC) y consultas del árbol y su
// historia.
//
// El "detalle" de un LPN son sus saldos (wms.inventory_balance con lpn_id).
// Las reglas que también aplica applyMovement están en core/lpn.ts; los
// cálculos de tarima en core/pallet.ts; tipos de contenedor y límites de
// tarima de cliente o transportista en modules/packing.ts.
import { z } from 'zod';
import { motivoBloqueo, salidaPermitida } from '../core/ambiente.js';
import { resolveSetting } from '../core/config.js';
import { conflict, invalid, missing } from '../core/errors.js';
import { applyMovement, type StockStatus } from '../core/inventory.js';
import {
  assertOwnersCompatible, insertLpn, KIND_LABEL, LPN_ALLOW_MIXED_ITEMS, lpnAncestors, lpnBalances, lpnByCode, lpnEvent, lpnSubtree,
  newLpnCode, normalizeLpnCode, STATUS_LABEL, type LpnKind, type LpnRow,
} from '../core/lpn.js';
import { checkPallet, palletPattern, planPallets, type CaseSpec } from '../core/pallet.js';
import type { Registry } from '../core/registry.js';
import type { CommandContext } from '../core/types.js';
import { renderZplSvg, validateZpl } from '../labels/zpl.js';
import type { Db } from '../db/client.js';
import { itemByCode, locationByCode, ownerByCode, warehouseByCode, warehouseForCommand } from './lookup.js';
import { settle } from '../core/settle.js';
import {
  caseSpecOf, cartonTypeById, cartonTypeByCode, PALLET_LAYER_FILL_PCT, PALLET_LIMIT_CHECK, palletSpec, resolvePalletLimits, type CartonTypeRow,
} from './packing.js';
import { m, t, textoEtiqueta } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);
const reason = z.string().trim().min(3).max(300);
const kind = z.enum(['pallet', 'box', 'tote', 'cage', 'container']);

const whScope = async (i: { warehouseCode: string }, ctx: CommandContext) => ({ warehouseId: (await warehouseForCommand(ctx, i.warehouseCode)).id });

// ---------------------------------------------------------------------
// Ayudas
// ---------------------------------------------------------------------

/** Error claro cuando el LPN ya no se puede tocar. */
function assertUsable(l: LpnRow, what: string) {
  if (l.status === 'shipped') throw conflict(t('El LPN {code} ya se embarcó: no se puede {what}.', { code: l.code, what }));
  if (l.status === 'void') throw conflict(t('El LPN {code} está anulado: no se puede {what}.', { code: l.code, what }));
}

/** Pedidos que tienen reservado algo de estos saldos (para decir por qué no se mueve). */
async function reservedFor(db: Db, balanceIds: string[]) {
  return db<{ order_number: string; qty: number }[]>`
    SELECT o.order_number, sum(a.qty - a.picked_qty)::float AS qty FROM wms.allocation a
    JOIN wms.order_line ol ON ol.id = a.order_line_id JOIN wms.outbound_order o ON o.id = ol.order_id
    WHERE a.balance_id = ANY(${balanceIds}) AND a.status = 'open' GROUP BY o.order_number ORDER BY o.order_number`;
}

async function assertNotReserved(db: Db, code: string, balances: { id: string; allocated_qty: number }[]) {
  const held = balances.filter((b) => b.allocated_qty > 0);
  if (!held.length) return;
  const orders = await reservedFor(db, held.map((b) => b.id));
  const units = held.reduce((s, b) => s + b.allocated_qty, 0);
  throw conflict(t('El LPN {code} tiene {units} unidades reservadas para pedidos{orders}: surte de él o libera la reserva antes de moverlo, desarmarlo o vaciarlo.', { code, units, orders: orders.length ? ` (${orders.map((o) => o.order_number).join(', ')})` : '' }), { orders });
}

async function locationCode(db: Db, id: string | null) {
  if (!id) return null;
  const [l] = await db<{ code: string }[]>`SELECT code FROM wms.location WHERE id = ${id}`;
  return l?.code ?? null;
}

/**
 * Anida un LPN dentro de otro. Reglas:
 *  - no dentro de sí mismo ni de algo que él mismo contiene (sería un círculo);
 *  - el de adentro debe ser de rango menor (caja < jaula < tarima < contenedor);
 *  - el de afuera debe estar activo (una tarima cerrada no recibe cajas);
 *  - los dos en la misma ubicación;
 *  - dueños y artículos según los ajustes de mezcla.
 */
async function nestInto(ctx: CommandContext, child: LpnRow, parent: LpnRow) {
  if (child.id === parent.id) throw invalid(t('Un LPN no puede ir dentro de sí mismo.'));
  assertUsable(child, t('anidar'));
  assertUsable(parent, t('meterle otro LPN'));
  const childTree = await lpnSubtree(ctx.tx, child.id);
  if (childTree.some((t) => t.id === parent.id)) throw invalid(t('{code} está dentro de {code2}: no se puede meter {code2} en {code} (sería un círculo).', { code: parent.code, code2: child.code }));
  if (child.nest_rank >= parent.nest_rank) {
    throw invalid(t('Un(a) {kind} ({code}) no va dentro de un(a) {kind2} ({code2}).', { kind: KIND_LABEL[child.kind], code: child.code, kind2: KIND_LABEL[parent.kind], code2: parent.code }));
  }
  if (parent.status === 'closed') throw conflict(t('El LPN {code} está cerrado: reábrelo para meterle {code2}.', { code: parent.code, code2: child.code }));
  const closedUp = (await lpnAncestors(ctx.tx, parent.id)).find((a) => a.status !== 'active');
  if (closedUp) throw conflict(t('{code} va dentro de {code2}, que está {status}.', { code: parent.code, code2: closedUp.code, status: STATUS_LABEL[closedUp.status] }));
  if (child.parent_lpn_id === parent.id) throw conflict(t('{code} ya está dentro de {code2}.', { code: child.code, code2: parent.code }));
  if (child.parent_lpn_id) {
    const [old] = await ctx.tx<{ code: string; status: string }[]>`SELECT code, status FROM wms.lpn WHERE id = ${child.parent_lpn_id}`;
    if (old && old.status !== 'active') throw conflict(t('{code} está dentro de {code2}, que está cerrada: reábrela para sacarlo.', { code: child.code, code2: old.code }));
  }
  // Ubicación: los dos en el mismo lugar (uno vacío y sin ubicación toma la del otro).
  if (child.location_id && parent.location_id && child.location_id !== parent.location_id) {
    throw conflict(t('{code} está en {location} y {code2} en {location2}: lleva primero uno junto al otro.', { code: child.code, location: await locationCode(ctx.tx, child.location_id), code2: parent.code, location2: await locationCode(ctx.tx, parent.location_id) }));
  }
  const loc = parent.location_id ?? child.location_id;
  // Mezclas: dueños en todo el árbol y, si el ajuste lo pide, un solo artículo por tarima.
  const childBalances = await lpnBalances(ctx.tx, childTree.map((t) => t.id));
  await assertOwnersCompatible(ctx.tx, ctx.orgId, { lpnId: parent.id, ownerIds: childBalances.map((b) => b.owner_id), warehouseId: parent.warehouse_id, code: parent.code });
  const rootId = (await lpnAncestors(ctx.tx, parent.id)).at(-1)?.id ?? parent.id;
  const parentBalances = await lpnBalances(ctx.tx, (await lpnSubtree(ctx.tx, rootId)).map((t) => t.id));
  const items = new Set([...parentBalances, ...childBalances].map((b) => b.item_id));
  if (items.size > 1) {
    const first = childBalances[0] ?? parentBalances[0]!;
    const allowed = (await resolveSetting<boolean>(ctx.tx, ctx.orgId, LPN_ALLOW_MIXED_ITEMS.key,
      { warehouseId: parent.warehouse_id, ownerId: first.owner_id, itemId: first.item_id })).value;
    if (!allowed) throw conflict(t('{code} es de un solo artículo: {code2} trae otro. Usa otra tarima.', { code: parent.code, code2: child.code }));
  }
  await ctx.tx`UPDATE wms.lpn SET location_id = ${loc} WHERE id = ANY(${[...childTree.map((t) => t.id), parent.id]})`;
  await ctx.tx`UPDATE wms.lpn SET parent_lpn_id = ${parent.id} WHERE id = ${child.id}`;
  await lpnEvent(ctx.tx, { orgId: ctx.orgId, lpnId: child.id, event: 'nest', actorId: ctx.actor.id, commandLogId: ctx.commandLogId, parentLpnId: parent.id,
    toLocationId: loc, detail: { into: parent.code, from: child.parent_lpn_id } });
}

/** Lo que mide y pesa un LPN con todo lo que trae (para cerrar y para la pantalla). */
export async function lpnMeasures(db: Db, rootId: string) {
  const tree = await lpnSubtree(db, rootId);
  const root = tree[0]!;
  const notes: string[] = [];
  const types = new Map<string, CartonTypeRow | null>();
  for (const t of tree) types.set(t.id, await cartonTypeById(db, t.carton_type_id));
  const balances = await lpnBalances(db, tree.map((t) => t.id));
  const weights = await db<{ id: string; sku: string; weight_kg: number | null }[]>`
    SELECT id, sku, weight_kg::float FROM wms.item WHERE id = ANY(${[...new Set(balances.map((b) => b.item_id))]})`;
  const w = new Map(weights.map((x) => [x.id, x]));

  // Peso: tara de cada contenedor + piezas × peso unitario.
  let weightKg: number | null = tree.reduce((s, t) => s + (types.get(t.id)?.tare_kg ?? 0), 0);
  for (const b of balances) {
    const it = w.get(b.item_id)!;
    if (it.weight_kg == null) { notes.push(t('{sku} no tiene peso unitario.', { sku: it.sku })); weightKg = null; break; }
    weightKg! += b.qty * it.weight_kg;
  }
  if (weightKg != null) weightKg = Math.round(weightKg * 100) / 100;

  // Altura (solo tarimas con tipo): se arma la tarima con sus cajas (sub-LPN) y con
  // el inventario propio convertido a cajas, y se calcula por camas.
  let heightCm: number | null = null;
  let stackProblem: string | null = null;
  const pattern: { sku: string; cases: number; ti: number | null; hi: number | null }[] = [];
  const rootType = types.get(root.id);
  if (root.kind === 'pallet' && rootType) {
    const lines: (CaseSpec & { cases: number })[] = [];
    let unknown = false;
    const own = balances.filter((b) => b.lpn_id === root.id);
    for (const itemId of new Set(own.map((b) => b.item_id))) {
      const units = own.filter((b) => b.item_id === itemId).reduce((s, b) => s + b.qty, 0);
      const { spec, missing } = await caseSpecOf(db, itemId);
      if (!spec) { notes.push(missing!); unknown = true; continue; }
      const cases = Math.ceil(units / spec.factor);
      lines.push({ ...spec, cases });
      pattern.push({ sku: spec.sku, cases, ti: spec.ti ?? null, hi: spec.hi ?? null });
    }
    for (const c of tree.filter((t) => t.depth === 1)) {
      const ct = types.get(c.id);
      if (!ct) { notes.push(t('{code} no tiene tipo de contenedor: no sé sus medidas.', { code: c.code })); unknown = true; continue; }
      const sub = await lpnMeasures(db, c.id);
      const subLines = await db<{ stack: number | null; fragile: boolean | null }[]>`
        SELECT min(u.stack_limit) AS stack, bool_or(it.fragile) AS fragile FROM wms.inventory_balance b JOIN wms.item it ON it.id = b.item_id
        LEFT JOIN wms.item_uom u ON u.item_id = b.item_id AND u.level = 'case' WHERE b.lpn_id = ${c.id} AND b.qty > 0`;
      lines.push({ sku: c.code, lengthCm: ct.length_cm, widthCm: ct.width_cm, heightCm: ct.height_cm, weightKg: sub.weightKg ?? ct.tare_kg,
        stackLimit: subLines[0]?.stack ?? null, fragile: !!subLines[0]?.fragile, thisSideUp: true, cases: 1 });
    }
    if (!unknown) {
      const fill = (await resolveSetting<number>(db, (await orgOf(db, root.id)), PALLET_LAYER_FILL_PCT.key, { warehouseId: root.warehouse_id })).value;
      // Sin límites: se quiere saber cuánto mide así como viene, no partirla.
      const plan = planPallets(lines.map((l) => ({ ...l, ti: null, hi: null })), { ...palletSpec(rootType), maxLoadHeightCm: null, maxWeightKg: null },
        { maxHeightCm: null, maxWeightKg: null, sources: [] }, { layerFillPct: fill, asBuilt: true });
      heightCm = plan.pallets.length ? Math.max(...plan.pallets.map((p) => p.heightCm)) : rootType.height_cm;
      if (plan.pallets.length > 1) {
        stackProblem = t('El contenido de {code} no se puede estibar en una sola tarima: hay cajas que no aguantan lo que llevarían encima.', { code: root.code });
        heightCm = plan.pallets.reduce((s, p) => s + p.heightCm - rootType.height_cm, rootType.height_cm);
      }
    }
  }
  return { weightKg, heightCm, notes: [...new Set(notes)], stackProblem, pattern, units: balances.reduce((s, b) => s + b.qty, 0) };
}

async function orgOf(db: Db, lpnId: string) {
  const [r] = await db<{ org_id: string }[]>`SELECT org_id FROM wms.lpn WHERE id = ${lpnId}`;
  return r!.org_id;
}

/** ZPL de la etiqueta de un LPN: tipo, código (GS1-128 si es SSCC), contenido y ubicación. */
export function lpnZpl(p: { code: string; isSscc: boolean; kind: LpnKind; warehouse: string; location: string | null; parent: string | null;
  lines: { sku: string; description: string; lot: string | null; expiry: string | null; qty: number }[]; children: number }) {
  // Quitamos caracteres de control de ZPL para que un dato no pueda inyectar comandos.
  const clean = (v: unknown) => String(v ?? '').replace(/[\^~\\]/g, ' ').slice(0, 48);
  const out = ['^XA', '^CI28', '^PW812', '^LL1218',
    `^FO40,40^A0N,40,40^FD${clean(p.warehouse)}^FS`,
    `^FO40,95^A0N,50,50^FD${clean(textoEtiqueta(() => t(KIND_LABEL[p.kind]).toUpperCase()))}${p.parent ? ` ${clean(textoEtiqueta(() => t('dentro de {parent}', { parent: p.parent })))}` : ''}^FS`,
  ];
  const y = 170;
  if (p.lines.length === 1 && !p.children) {
    const l = p.lines[0]!;
    out.push(`^FO40,${y}^A0N,44,44^FD${clean(l.sku)}^FS`, `^FO40,${y + 55}^A0N,30,30^FD${clean(l.description).slice(0, 40)}^FS`,
      `^FO40,${y + 100}^A0N,34,34^FD${clean(textoEtiqueta(() => t('Cantidad: {qty}', { qty: l.qty })))}${l.lot ? `  ${clean(textoEtiqueta(() => t('Lote: {lot}', { lot: l.lot })))}` : ''}^FS`);
    if (l.expiry) out.push(`^FO40,${y + 145}^A0N,34,34^FD${clean(textoEtiqueta(() => t('Caduca: {date}', { date: l.expiry })))}^FS`);
  } else {
    out.push(`^FO40,${y}^A0N,44,44^FD${clean(textoEtiqueta(() => t('MIXTA: {lines} articulo(s), {children} LPN adentro', { lines: p.lines.length, children: p.children })))}^FS`);
    p.lines.slice(0, 4).forEach((l, k) => out.push(`^FO40,${y + 55 + k * 38}^A0N,30,30^FD${clean(l.sku)} x ${l.qty}${l.lot ? ` L ${clean(l.lot)}` : ''}^FS`));
  }
  if (p.location) out.push(`^FO40,${y + 250}^A0N,30,30^FD${clean(textoEtiqueta(() => t('Ubicacion: {location}', { location: p.location })))}^FS`);
  out.push('^FO40,700^GB732,3,3^FS');
  out.push(p.isSscc ? `^FO40,740^BY3^BCN,220,Y,N,N,D^FD(00)${p.code}^FS` : `^FO40,740^BY3^BCN,220,Y,N,N^FD${clean(p.code)}^FS`);
  out.push('^XZ');
  return out.join('\n');
}

async function labelData(db: Db, orgId: string, warehouseId: string, lpnCodeValue: string) {
  const l = await lpnByCode(db, warehouseId, lpnCodeValue);
  const [w] = await db<{ name: string }[]>`SELECT name FROM wms.warehouse WHERE id = ${warehouseId}`;
  const [meta] = await db<{ is_sscc: boolean; parent: string | null }[]>`
    SELECT l.is_sscc, p.code AS parent FROM wms.lpn l LEFT JOIN wms.lpn p ON p.id = l.parent_lpn_id WHERE l.id = ${l.id}`;
  const lines = await db<{ sku: string; description: string; lot: string | null; expiry: string | null; qty: number }[]>`
    SELECT it.sku, it.description, lot.lot_code AS lot, lot.expiry_date::text AS expiry, sum(b.qty)::float AS qty
    FROM wms.inventory_balance b JOIN wms.item it ON it.id = b.item_id LEFT JOIN wms.lot lot ON lot.id = b.lot_id
    WHERE b.lpn_id = ${l.id} AND b.qty > 0 AND b.org_id = ${orgId} GROUP BY it.sku, it.description, lot.lot_code, lot.expiry_date ORDER BY it.sku`;
  const [kids] = await db<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.lpn WHERE parent_lpn_id = ${l.id} AND status IN ('active','closed')`;
  const zpl = lpnZpl({ code: l.code, isSscc: meta!.is_sscc, kind: l.kind, warehouse: w!.name, location: await locationCode(db, l.location_id), parent: meta!.parent, lines, children: kids!.n });
  return { lpn: l, zpl };
}

// ---------------------------------------------------------------------
// Comandos y consultas
// ---------------------------------------------------------------------

export function registerContainers(r: Registry) {
  r.command({
    name: 'lpn.create',
    description:
      m('Da de alta un LPN vacío (tarima, caja, tote, jaula o contenedor) en una ubicación, con la etiqueta escaneada o una nueva (SSCC si el almacén lo usa). Opcionalmente lo mete en otro LPN (una caja en su tarima).'),
    input: z.object({
      warehouseCode: code, locationCode: code, lpnCode: code.optional(), typeCode: code.optional(), kind: kind.optional(),
      parentLpnCode: code.optional(),
    }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseForCommand(ctx, i.warehouseCode);
      const loc = await locationByCode(ctx.tx, w.id, i.locationCode);
      const type = i.typeCode ? await cartonTypeByCode(ctx.tx, ctx.orgId, i.typeCode) : null;
      const k: LpnKind = i.kind ?? (type?.kind as LpnKind | undefined) ?? 'pallet';
      if (type && i.kind && type.kind !== i.kind) throw invalid(t('El tipo {code} es {kind}, no {kind2}.', { code: type.code, kind: KIND_LABEL[type.kind as LpnKind], kind2: KIND_LABEL[i.kind] }));
      const next = await newLpnCode(ctx.tx, ctx.orgId, w.id, i.lpnCode);
      const id = await insertLpn(ctx.tx, { orgId: ctx.orgId, warehouseId: w.id, code: next.code, isSscc: next.isSscc, kind: k, cartonTypeId: type?.id ?? null, locationId: loc.id, actorId: ctx.actor.id });
      await lpnEvent(ctx.tx, { orgId: ctx.orgId, lpnId: id, event: 'create', actorId: ctx.actor.id, commandLogId: ctx.commandLogId, toLocationId: loc.id,
        detail: { kind: k, type: type?.code ?? null } });
      if (i.parentLpnCode) {
        const child = await lpnByCode(ctx.tx, w.id, next.code, true);
        await nestInto(ctx, child, await lpnByCode(ctx.tx, w.id, i.parentLpnCode, true));
      }
      await ctx.audit('lpn.create', 'lpn', id, null, { ...i, code: next.code });
      return { lpnId: id, lpnCode: next.code, isSscc: next.isSscc, kind: k };
    },
  });

  r.command({
    name: 'lpn.nest',
    description: m('Mete un LPN dentro de otro (una caja en su tarima, una tarima en un contenedor). Revisa círculos, tamaños, ubicación, estado y mezclas.'),
    input: z.object({ warehouseCode: code, lpnCode: code, parentLpnCode: code }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseForCommand(ctx, i.warehouseCode);
      const child = await lpnByCode(ctx.tx, w.id, i.lpnCode, true);
      const parent = await lpnByCode(ctx.tx, w.id, i.parentLpnCode, true);
      await nestInto(ctx, child, parent);
      await ctx.audit('lpn.nest', 'lpn', child.id, { parent: child.parent_lpn_id }, { parent: parent.code });
      return { lpnCode: child.code, parentLpnCode: parent.code };
    },
  });

  r.command({
    name: 'lpn.unnest',
    description: m('Saca un LPN del que lo contiene (la caja se baja de la tarima). Queda suelto en la misma ubicación. El de afuera no puede estar cerrado.'),
    input: z.object({ warehouseCode: code, lpnCode: code, reason: reason.optional() }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseForCommand(ctx, i.warehouseCode);
      const child = await lpnByCode(ctx.tx, w.id, i.lpnCode, true);
      assertUsable(child, t('desanidar'));
      if (!child.parent_lpn_id) throw invalid(t('{code} no está dentro de otro LPN.', { code: child.code }));
      const [parent] = await ctx.tx<{ code: string; status: string }[]>`SELECT code, status FROM wms.lpn WHERE id = ${child.parent_lpn_id} FOR UPDATE`;
      if (parent!.status !== 'active') throw conflict(t('{code} va dentro de {code2}, que está cerrada: reábrela para sacarlo.', { code: child.code, code2: parent!.code }));
      await ctx.tx`UPDATE wms.lpn SET parent_lpn_id = NULL WHERE id = ${child.id}`;
      await lpnEvent(ctx.tx, { orgId: ctx.orgId, lpnId: child.id, event: 'unnest', actorId: ctx.actor.id, commandLogId: ctx.commandLogId,
        parentLpnId: child.parent_lpn_id, detail: { from: parent!.code, reason: i.reason ?? null } });
      await ctx.audit('lpn.unnest', 'lpn', child.id, { parent: parent!.code }, { parent: null, reason: i.reason });
      return { lpnCode: child.code, from: parent!.code };
    },
  });

  r.command({
    name: 'lpn.move',
    description:
      m('Mueve un LPN completo con todo lo que trae adentro: un escaneo mueve el árbol y queda un movimiento de inventario por cada saldo, para que el libro cuadre. No se mueve si tiene parte reservada a un pedido. Si va dentro de otro, se mueve el de afuera (o se indica sacarlo).'),
    input: z.object({ warehouseCode: code, lpnCode: code, toLocationCode: code, unnest: z.boolean().default(false), reason: reason.optional() }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseForCommand(ctx, i.warehouseCode);
      // El LPN (con candado) y la ubicación destino en una ida y vuelta; los
      // errores salen en el orden de siempre (primero los del LPN).
      const [rootR, toR] = await Promise.all([settle(lpnByCode(ctx.tx, w.id, i.lpnCode, true)), settle(locationByCode(ctx.tx, w.id, i.toLocationCode))]);
      if ('error' in rootR) throw rootR.error;
      const root = rootR.value;
      assertUsable(root, t('mover'));
      if ('error' in toR) throw toR.error;
      const to = toR.value;
      if (root.parent_lpn_id) {
        const [parent] = await ctx.tx<{ code: string; status: string }[]>`SELECT code, status FROM wms.lpn WHERE id = ${root.parent_lpn_id}`;
        if (!i.unnest) throw conflict(t('{code} va dentro de {code2}: mueve {code2} completa o saca {code} primero.', { code: root.code, code2: parent!.code }));
        if (parent!.status !== 'active') throw conflict(t('{code} va dentro de {code2}, que está cerrada: reábrela para sacarlo.', { code: root.code, code2: parent!.code }));
        await ctx.tx`UPDATE wms.lpn SET parent_lpn_id = NULL WHERE id = ${root.id}`;
        await lpnEvent(ctx.tx, { orgId: ctx.orgId, lpnId: root.id, event: 'unnest', actorId: ctx.actor.id, commandLogId: ctx.commandLogId,
          parentLpnId: root.parent_lpn_id, detail: { from: parent!.code, reason: t('para moverlo') } });
      }
      if (root.location_id === to.id) throw invalid(t('{code} ya está en {code2}.', { code: root.code, code2: to.code }));
      const tree = await lpnSubtree(ctx.tx, root.id);
      const balances = await lpnBalances(ctx.tx, tree.map((t) => t.id));
      await assertNotReserved(ctx.tx, root.code, balances);
      // Primero la ubicación de todos los nodos (en una sola instrucción) y luego el inventario.
      await ctx.tx`UPDATE wms.lpn SET location_id = ${to.id} WHERE id = ANY(${tree.map((t) => t.id)})`;
      const ids: number[] = [];
      for (const b of balances) {
        ids.push(await applyMovement(ctx, {
          type: 'move', itemId: b.item_id, ownerId: b.owner_id, lotId: b.lot_id, serial: b.serial,
          from: { locationId: b.location_id, lpnId: b.lpn_id, status: b.status as StockStatus },
          to: { locationId: to.id, lpnId: b.lpn_id, status: b.status as StockStatus },
          qty: b.qty, reference: { kind: 'lpn', id: root.id }, note: `${t('Mover LPN {code}', { code: root.code })}${i.reason ? `: ${i.reason}` : ''}`,
        }));
      }
      // Historia del LPN, auditoría y evento: tres escrituras en la misma ida y vuelta (en este orden).
      const fromCode = await locationCode(ctx.tx, root.location_id);
      await Promise.all([
        lpnEvent(ctx.tx, { orgId: ctx.orgId, lpnId: root.id, event: 'move', actorId: ctx.actor.id, commandLogId: ctx.commandLogId,
          fromLocationId: root.location_id, toLocationId: to.id, detail: { lpns: tree.length, movements: ids.length, reason: i.reason ?? null } }),
        ctx.audit('lpn.move', 'lpn', root.id, { location: fromCode }, { location: to.code, movements: ids.length }),
        ctx.emit('lpn.moved', { lpnId: root.id, lpnCode: root.code, from: root.location_id, to: to.id, movements: ids.length }),
      ]);
      return { lpnCode: root.code, toLocationCode: to.code, lpns: tree.length, movementIds: ids };
    },
  });

  r.command({
    name: 'lpn.build',
    description:
      m('Arma una tarima (o caja) con inventario suelto de una ubicación: crea el LPN o usa uno vacío, mete la cantidad y revisa el patrón TI×HI del artículo, la altura y el peso contra los límites. La cantidad va en la unidad escaneada (si escaneas la caja, son cajas).'),
    input: z.object({
      warehouseCode: code, locationCode: code, sku: code, qty: z.coerce.number().positive(), lotCode: code.optional(), ownerCode: code.optional(),
      lpnCode: code.optional(), typeCode: code.optional(), kind: kind.default('pallet'),
    }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseForCommand(ctx, i.warehouseCode);
      // Sin dueño indicado, ubicación y artículo van en la misma ida y vuelta
      // (los errores, en el orden de siempre: primero la ubicación).
      const locP = settle(locationByCode(ctx.tx, w.id, i.locationCode));
      const ownerP = i.ownerCode ? settle(ownerByCode(ctx.tx, ctx.orgId, i.ownerCode)) : null;
      const itemP = i.ownerCode ? null : settle(itemByCode(ctx.tx, ctx.orgId, i.sku));
      const locR = await locP;
      if ('error' in locR) throw locR.error;
      const loc = locR.value;
      const ownerR = ownerP ? await ownerP : null;
      if (ownerR && 'error' in ownerR) throw ownerR.error;
      const owner = ownerR && 'value' in ownerR ? ownerR.value : null;
      const itemR = itemP ? await itemP : await settle(itemByCode(ctx.tx, ctx.orgId, i.sku, owner?.id));
      if ('error' in itemR) throw itemR.error;
      const item = itemR.value;
      const units = i.qty * item.factor;
      const type = i.typeCode ? await cartonTypeByCode(ctx.tx, ctx.orgId, i.typeCode) : null;
      // El LPN: uno existente (activo) o uno nuevo.
      let lpn = i.lpnCode ? await lpnByCode(ctx.tx, w.id, i.lpnCode, true).catch(() => null) : null;
      if (!lpn) {
        const next = await newLpnCode(ctx.tx, ctx.orgId, w.id, i.lpnCode);
        const id = await insertLpn(ctx.tx, { orgId: ctx.orgId, warehouseId: w.id, code: next.code, isSscc: next.isSscc, kind: (type?.kind as LpnKind) ?? i.kind,
          cartonTypeId: type?.id ?? null, locationId: loc.id, actorId: ctx.actor.id });
        // El evento de alta y la relectura del LPN, en la misma ida y vuelta.
        [, lpn] = await Promise.all([
          lpnEvent(ctx.tx, { orgId: ctx.orgId, lpnId: id, event: 'create', actorId: ctx.actor.id, commandLogId: ctx.commandLogId, toLocationId: loc.id, detail: { by: 'build' } }),
          lpnByCode(ctx.tx, w.id, next.code, true),
        ]);
      } else if (type && !lpn.carton_type_id) {
        await ctx.tx`UPDATE wms.lpn SET carton_type_id = ${type.id} WHERE id = ${lpn.id}`;
      }
      // Inventario suelto disponible y sin reservar, primero lo que caduca antes (FEFO).
      const loose = await ctx.tx<{ id: string; owner_id: string; lot_id: string | null; free: number }[]>`
        SELECT b.id, b.owner_id, b.lot_id, (b.qty - b.allocated_qty)::float AS free FROM wms.inventory_balance b LEFT JOIN wms.lot lot ON lot.id = b.lot_id
        WHERE b.location_id = ${loc.id} AND b.item_id = ${item.id} AND b.lpn_id IS NULL AND b.serial IS NULL AND b.status = 'available'
          AND b.qty - b.allocated_qty > 0 AND (${i.lotCode ?? null}::text IS NULL OR lot.lot_code = ${i.lotCode ?? null})
        ORDER BY lot.expiry_date NULLS LAST, lot.lot_code NULLS LAST FOR UPDATE OF b`;
      const free = loose.reduce((s, b) => s + b.free, 0);
      if (free < units) throw conflict(i.lotCode ? t('En {code} hay {free} piezas sueltas libres de {sku} (lote {lot}); se pidieron {units}.', { code: loc.code, free, sku: item.sku, lot: i.lotCode, units }) : t('En {code} hay {free} piezas sueltas libres de {sku}; se pidieron {units}.', { code: loc.code, free, sku: item.sku, units }));
      let left = units;
      const ids: number[] = [];
      for (const b of loose) {
        if (left <= 0) break;
        const take = Math.min(left, b.free);
        ids.push(await applyMovement(ctx, {
          type: 'move', itemId: item.id, ownerId: b.owner_id, lotId: b.lot_id, from: { locationId: loc.id }, to: { locationId: loc.id, lpnId: lpn.id },
          qty: take, reference: { kind: 'lpn', id: lpn.id }, note: t('Armar {kind} {code}', { kind: KIND_LABEL[lpn.kind], code: lpn.code }),
        }));
        left -= take;
      }
      // Tarima armada contra su patrón y sus límites: según pallet.limit_check, se bloquea o se avisa.
      const check = await closeCheck(ctx, lpn.id, {});
      if (check.problems.length && check.mode === 'block') throw conflict(check.problems.join(' '), { problems: check.problems, measures: check.measures });
      await Promise.all([
        lpnEvent(ctx.tx, { orgId: ctx.orgId, lpnId: lpn.id, event: 'build', actorId: ctx.actor.id, commandLogId: ctx.commandLogId, toLocationId: loc.id,
          detail: { sku: item.sku, units, movements: ids.length } }),
        ctx.audit('lpn.build', 'lpn', lpn.id, null, { ...i, units, lpnCode: lpn.code }),
      ]);
      return { lpnCode: lpn.code, units, movementIds: ids, measures: check.measures, warnings: check.problems };
    },
  });

  r.command({
    name: 'lpn.close',
    description:
      m('Cierra (emplaya) un LPN: ya no se le mete ni se le saca nada, pero se mueve completo. En tarimas valida la altura (medida o calculada por camas) y el peso (de báscula o calculado) contra el tipo de tarima y los límites del almacén, el patrón TI×HI y la estiba; en cajas, el peso y el volumen. Según pallet.limit_check, bloquea o solo avisa.'),
    input: z.object({ warehouseCode: code, lpnCode: code, weightKg: z.coerce.number().positive().optional(), heightCm: z.coerce.number().positive().optional() }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseForCommand(ctx, i.warehouseCode);
      const lpn = await lpnByCode(ctx.tx, w.id, i.lpnCode, true);
      assertUsable(lpn, t('cerrar'));
      if (lpn.status === 'closed') throw conflict(t('El LPN {code} ya está cerrado.', { code: lpn.code }));
      const check = await closeCheck(ctx, lpn.id, { weightKg: i.weightKg, heightCm: i.heightCm });
      if (!check.measures.units && !check.children) throw invalid(t('El LPN {code} está vacío: no hay nada que cerrar.', { code: lpn.code }));
      if (check.problems.length && check.mode === 'block') throw conflict(check.problems.join(' '), { problems: check.problems, measures: check.measures });
      await ctx.tx`UPDATE wms.lpn SET status = 'closed', closed_at = now(), closed_by = ${ctx.actor.id}, weight_kg = ${i.weightKg ?? null}, height_cm = ${i.heightCm ?? null}
                   WHERE id = ${lpn.id}`;
      await lpnEvent(ctx.tx, { orgId: ctx.orgId, lpnId: lpn.id, event: 'close', actorId: ctx.actor.id, commandLogId: ctx.commandLogId,
        detail: { weightKg: i.weightKg ?? check.measures.weightKg, heightCm: i.heightCm ?? check.measures.heightCm, warnings: check.problems } });
      await ctx.audit('lpn.close', 'lpn', lpn.id, { status: lpn.status }, { status: 'closed', ...check.measures, warnings: check.problems });
      return { lpnCode: lpn.code, measures: check.measures, limits: check.limits, warnings: check.problems };
    },
  });

  r.command({
    name: 'lpn.reopen',
    description: m('Reabre un LPN cerrado para corregir su contenido. Un LPN embarcado o anulado no se reabre.'),
    input: z.object({ warehouseCode: code, lpnCode: code, reason }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseForCommand(ctx, i.warehouseCode);
      const lpn = await lpnByCode(ctx.tx, w.id, i.lpnCode, true);
      assertUsable(lpn, t('reabrir'));
      if (lpn.status !== 'closed') throw conflict(t('El LPN {code} no está cerrado.', { code: lpn.code }));
      await ctx.tx`UPDATE wms.lpn SET status = 'active', closed_at = NULL, closed_by = NULL WHERE id = ${lpn.id}`;
      await lpnEvent(ctx.tx, { orgId: ctx.orgId, lpnId: lpn.id, event: 'reopen', actorId: ctx.actor.id, commandLogId: ctx.commandLogId, detail: { reason: i.reason } });
      await ctx.audit('lpn.reopen', 'lpn', lpn.id, { status: 'closed' }, { status: 'active', reason: i.reason });
      return { lpnCode: lpn.code };
    },
  });

  r.command({
    name: 'lpn.dismantle',
    description:
      m('Desarma un LPN: lo que trae adentro (cajas o sub-LPN) queda suelto como LPN independiente, su inventario propio queda suelto en la misma ubicación y la etiqueta se anula. No se desarma con parte reservada a un pedido.'),
    input: z.object({ warehouseCode: code, lpnCode: code, reason }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseForCommand(ctx, i.warehouseCode);
      const lpn = await lpnByCode(ctx.tx, w.id, i.lpnCode, true);
      assertUsable(lpn, t('desarmar'));
      if (lpn.parent_lpn_id) {
        const [p] = await ctx.tx<{ code: string; status: string }[]>`SELECT code, status FROM wms.lpn WHERE id = ${lpn.parent_lpn_id}`;
        if (p!.status !== 'active') throw conflict(t('{code} va dentro de {code2}, que está cerrada: reábrela primero.', { code: lpn.code, code2: p!.code }));
      }
      const own = await lpnBalances(ctx.tx, [lpn.id]);
      await assertNotReserved(ctx.tx, lpn.code, own);
      const children = (await lpnSubtree(ctx.tx, lpn.id)).filter((t) => t.depth === 1);
      // Las cajas de adentro pasan al nivel del que se desarma (sueltas o dentro del de afuera).
      if (children.length) await ctx.tx`UPDATE wms.lpn SET parent_lpn_id = ${lpn.parent_lpn_id} WHERE id = ANY(${children.map((c) => c.id)})`;
      const ids: number[] = [];
      for (const b of own) {
        ids.push(await applyMovement(ctx, {
          type: 'move', itemId: b.item_id, ownerId: b.owner_id, lotId: b.lot_id, serial: b.serial,
          from: { locationId: b.location_id, lpnId: lpn.id, status: b.status as StockStatus }, to: { locationId: b.location_id, status: b.status as StockStatus },
          qty: b.qty, reference: { kind: 'lpn', id: lpn.id }, note: t('Desarmar {code}: {reason}', { code: lpn.code, reason: i.reason }),
        }));
      }
      await ctx.tx`UPDATE wms.lpn SET status = 'void', parent_lpn_id = NULL, void_reason = ${i.reason} WHERE id = ${lpn.id}`;
      await lpnEvent(ctx.tx, { orgId: ctx.orgId, lpnId: lpn.id, event: 'dismantle', actorId: ctx.actor.id, commandLogId: ctx.commandLogId,
        detail: { reason: i.reason, children: children.map((c) => c.code), movements: ids.length } });
      for (const c of children) {
        await lpnEvent(ctx.tx, { orgId: ctx.orgId, lpnId: c.id, event: 'unnest', actorId: ctx.actor.id, commandLogId: ctx.commandLogId, parentLpnId: lpn.id,
          detail: { from: lpn.code, reason: t('Se desarmó {code}', { code: lpn.code }) } });
      }
      await ctx.audit('lpn.dismantle', 'lpn', lpn.id, { status: lpn.status }, { status: 'void', reason: i.reason, children: children.length });
      return { lpnCode: lpn.code, released: children.map((c) => c.code), movementIds: ids };
    },
  });

  r.command({
    name: 'lpn.empty',
    description:
      m('Vacía un LPN: su inventario queda suelto (en la misma ubicación o en otra) y el contenedor queda vacío para reusarse (un tote o una jaula) o se anula su etiqueta. Si trae otros LPN adentro, desármalo primero.'),
    input: z.object({ warehouseCode: code, lpnCode: code, toLocationCode: code.optional(), retire: z.boolean().default(false), reason }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseForCommand(ctx, i.warehouseCode);
      const lpn = await lpnByCode(ctx.tx, w.id, i.lpnCode, true);
      assertUsable(lpn, t('vaciar'));
      if (lpn.status === 'closed') throw conflict(t('El LPN {code} está cerrado: reábrelo para vaciarlo.', { code: lpn.code }));
      const kids = (await lpnSubtree(ctx.tx, lpn.id)).filter((t) => t.depth === 1);
      if (kids.length) throw conflict(t('{code} trae {n} LPN adentro ({kids}): desármalo primero.', { code: lpn.code, n: kids.length, kids: kids.map((k) => k.code).join(', ') }));
      const own = await lpnBalances(ctx.tx, [lpn.id]);
      if (!own.length && !i.retire) throw invalid(t('El LPN {code} ya está vacío.', { code: lpn.code }));
      await assertNotReserved(ctx.tx, lpn.code, own);
      const dest = i.toLocationCode ? await locationByCode(ctx.tx, w.id, i.toLocationCode) : null;
      const ids: number[] = [];
      for (const b of own) {
        ids.push(await applyMovement(ctx, {
          type: 'move', itemId: b.item_id, ownerId: b.owner_id, lotId: b.lot_id, serial: b.serial,
          from: { locationId: b.location_id, lpnId: lpn.id, status: b.status as StockStatus }, to: { locationId: dest?.id ?? b.location_id, status: b.status as StockStatus },
          qty: b.qty, reference: { kind: 'lpn', id: lpn.id }, note: t('Vaciar {code}: {reason}', { code: lpn.code, reason: i.reason }),
        }));
      }
      if (i.retire) await ctx.tx`UPDATE wms.lpn SET status = 'void', parent_lpn_id = NULL, void_reason = ${i.reason} WHERE id = ${lpn.id}`;
      await lpnEvent(ctx.tx, { orgId: ctx.orgId, lpnId: lpn.id, event: i.retire ? 'void' : 'empty', actorId: ctx.actor.id, commandLogId: ctx.commandLogId,
        toLocationId: dest?.id ?? null, detail: { reason: i.reason, movements: ids.length } });
      await ctx.audit('lpn.empty', 'lpn', lpn.id, null, { ...i, movements: ids.length });
      return { lpnCode: lpn.code, movementIds: ids, retired: i.retire };
    },
  });

  r.command({
    name: 'lpn.print',
    description: m('Imprime la etiqueta de un LPN (código de barras; GS1-128 con el SSCC si aplica) en una impresora registrada.'),
    input: z.object({ warehouseCode: code, lpnCode: code, printerCode: code }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseForCommand(ctx, i.warehouseCode);
      const { lpn, zpl } = await labelData(ctx.tx, ctx.orgId, w.id, i.lpnCode);
      const [p] = await ctx.tx<{ host: string; port: number }[]>`
        SELECT host, port FROM wms.printer WHERE warehouse_id = ${w.id} AND code = ${i.printerCode} AND archived_at IS NULL`;
      if (!p) throw missing(t('No encontré la impresora "{printerCode}".', { printerCode: i.printerCode }));
      const check = validateZpl(zpl);
      if (!check.ok) throw invalid(t('La etiqueta no es válida: {errors}', { errors: check.errors.join(' ') }));
      if (!ctx.dryRun) await sendZpl(p.host, p.port, zpl);
      await lpnEvent(ctx.tx, { orgId: ctx.orgId, lpnId: lpn.id, event: 'print', actorId: ctx.actor.id, commandLogId: ctx.commandLogId, detail: { printer: i.printerCode } });
      return { printed: !ctx.dryRun, bytes: zpl.length };
    },
  });

  r.command({
    name: 'item.handling_set',
    description:
      m('Manejo físico de un artículo: frágil (va arriba, nunca abajo de algo pesado) y "envía en su propia caja" (no se mezcla con nada). La estiba, la orientación y el TI×HI van en las unidades de empaque (item.uom_set).'),
    input: z.object({ sku: code, ownerCode: code.optional(), fragile: z.boolean().optional(), shipAlone: z.boolean().optional() }),
    importable: { entity: 'item_handling', order: 42, label: m('Manejo físico de artículos') },
    async scope(i, ctx) {
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : null;
      return { ownerId: (await itemByCode(ctx.tx, ctx.orgId, i.sku, owner?.id)).owner_id };
    },
    async handler(ctx, i) {
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : null;
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku, owner?.id);
      const [before] = await ctx.tx<{ fragile: boolean; ship_alone: boolean }[]>`SELECT fragile, ship_alone FROM wms.item WHERE id = ${item.id} FOR UPDATE`;
      await ctx.tx`UPDATE wms.item SET fragile = ${i.fragile ?? before!.fragile}, ship_alone = ${i.shipAlone ?? before!.ship_alone} WHERE id = ${item.id}`;
      await ctx.audit('item.handling_set', 'item', item.id, before, i);
      return { sku: item.sku, fragile: i.fragile ?? before!.fragile, shipAlone: i.shipAlone ?? before!.ship_alone };
    },
  });

  // ---------------- Consultas ----------------
  r.query({
    name: 'view.lpn',
    description:
      m('Árbol de un LPN: de qué LPN forma parte, qué trae adentro (cada nivel con su detalle por artículo, lote, caducidad, serie, dueño y cantidad), cuánto mide y pesa, y su historia (estructura y movimientos de inventario).'),
    input: z.object({ warehouseCode: code, lpnCode: code }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      const lpn = await lpnByCode(ctx.db, w.id, i.lpnCode);
      const [head] = await ctx.db`
        SELECT l.code, l.kind, l.status, l.is_sscc, l.weight_kg::float, l.height_cm::float, l.closed_at, l.void_reason, l.created_at,
               loc.code AS location, ct.code AS type_code, ct.name AS type_name
        FROM wms.lpn l LEFT JOIN wms.location loc ON loc.id = l.location_id LEFT JOIN wms.carton_type ct ON ct.id = l.carton_type_id WHERE l.id = ${lpn.id}`;
      const path = (await lpnAncestors(ctx.db, lpn.id)).reverse().map((a) => a.code);
      const tree = await lpnSubtree(ctx.db, lpn.id);
      const detail = await ctx.db<{ lpn_id: string; sku: string; description: string; lot_code: string | null; expiry_date: string | null; serial: string | null;
        owner: string; status: string; qty: number; allocated: number; base_uom: string; case_uom: string | null; case_factor: number | null }[]>`
        SELECT b.lpn_id, it.sku, it.description, lot.lot_code, lot.expiry_date::text, b.serial, o.code AS owner, b.status, b.qty::float,
               b.allocated_qty::float AS allocated, it.base_uom, cs.uom AS case_uom, cs.factor::float AS case_factor
        FROM wms.inventory_balance b JOIN wms.item it ON it.id = b.item_id JOIN wms.owner o ON o.id = b.owner_id LEFT JOIN wms.lot lot ON lot.id = b.lot_id
        LEFT JOIN LATERAL (SELECT uom, factor FROM wms.item_uom u WHERE u.item_id = it.id AND u.level = 'case' ORDER BY factor LIMIT 1) cs ON true
        WHERE b.lpn_id = ANY(${tree.map((t) => t.id)}) AND b.qty > 0 ORDER BY it.sku, lot.expiry_date`;
      const nodes = tree.map((t) => ({
        code: t.code, kind: t.kind, status: t.status, depth: t.depth, parent: tree.find((p) => p.id === t.parent_lpn_id)?.code ?? null,
        lines: detail.filter((d) => d.lpn_id === t.id).map(({ lpn_id: _l, ...d }) => ({
          ...d, cases: d.case_factor ? Math.floor(d.qty / d.case_factor) : null, loose: d.case_factor ? d.qty % d.case_factor : null,
        })),
      }));
      const measures = await lpnMeasures(ctx.db, lpn.id);
      const ids = tree.map((t) => t.id);
      const events = await ctx.db`
        SELECT e.id, e.event, e.created_at, l.code AS lpn, fl.code AS from_location, tl.code AS to_location, p.code AS parent, e.detail, u.display_name AS by
        FROM wms.lpn_event e JOIN wms.lpn l ON l.id = e.lpn_id LEFT JOIN wms.location fl ON fl.id = e.from_location_id
        LEFT JOIN wms.location tl ON tl.id = e.to_location_id LEFT JOIN wms.lpn p ON p.id = e.parent_lpn_id LEFT JOIN wms.app_user u ON u.id = e.created_by
        WHERE e.lpn_id = ANY(${ids}) ORDER BY e.id DESC LIMIT 200`;
      const movements = await ctx.db`
        SELECT m.id, m.movement_type, m.created_at, it.sku, m.qty::float, fl.code AS from_location, tl.code AS to_location,
               fp.code AS from_lpn, tp.code AS to_lpn, m.note
        FROM wms.inventory_movement m JOIN wms.item it ON it.id = m.item_id LEFT JOIN wms.location fl ON fl.id = m.from_location_id
        LEFT JOIN wms.location tl ON tl.id = m.to_location_id LEFT JOIN wms.lpn fp ON fp.id = m.from_lpn_id LEFT JOIN wms.lpn tp ON tp.id = m.to_lpn_id
        WHERE m.org_id = ${ctx.orgId} AND (m.from_lpn_id = ANY(${ids}) OR m.to_lpn_id = ANY(${ids})) ORDER BY m.id DESC LIMIT 200`;
      return { lpn: head, path, nodes, measures, events, movements };
    },
  });

  r.query({
    name: 'view.lpns',
    description: m('Lista de LPN de un almacén: por ubicación, estado, tipo o parte del código, con cuántas piezas y LPN trae cada uno.'),
    input: z.object({
      warehouseCode: code, locationCode: code.optional(), status: z.enum(['active', 'closed', 'shipped', 'void']).optional(),
      kind: kind.optional(), q: z.string().trim().max(64).optional(), topOnly: z.boolean().default(true),
    }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      const loc = i.locationCode ? await locationByCode(ctx.db, w.id, i.locationCode) : null;
      return ctx.db`
        SELECT l.code, l.kind, l.status, loc.code AS location, p.code AS parent, l.is_sscc, ct.code AS type_code,
               (SELECT coalesce(sum(b.qty), 0)::float FROM wms.inventory_balance b WHERE b.lpn_id = l.id AND b.qty > 0) AS units,
               (SELECT count(*)::int FROM wms.lpn c WHERE c.parent_lpn_id = l.id AND c.status IN ('active','closed')) AS children,
               l.updated_at
        FROM wms.lpn l LEFT JOIN wms.location loc ON loc.id = l.location_id LEFT JOIN wms.lpn p ON p.id = l.parent_lpn_id
        LEFT JOIN wms.carton_type ct ON ct.id = l.carton_type_id
        WHERE l.org_id = ${ctx.orgId} AND l.warehouse_id = ${w.id}
          AND (${loc?.id ?? null}::uuid IS NULL OR l.location_id = ${loc?.id ?? null})
          AND (${i.status ?? null}::text IS NULL OR l.status = ${i.status ?? null})
          AND (${i.status ?? null}::text IS NOT NULL OR l.status IN ('active','closed'))
          AND (${i.kind ?? null}::text IS NULL OR l.kind = ${i.kind ?? null})
          AND (${i.q ?? null}::text IS NULL OR l.code ILIKE ${'%' + (i.q ?? '') + '%'})
          AND (NOT ${i.topOnly} OR l.parent_lpn_id IS NULL)
        ORDER BY l.updated_at DESC LIMIT 300`;
    },
  });

  r.query({
    name: 'view.lpn_label',
    description: m('Etiqueta de un LPN en ZPL y su vista previa (SVG) para imprimir desde el navegador.'),
    input: z.object({ warehouseCode: code, lpnCode: code }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      const { lpn, zpl } = await labelData(ctx.db, ctx.orgId, w.id, i.lpnCode);
      return { code: lpn.code, zpl, svg: renderZplSvg(zpl) };
    },
  });

  r.query({
    name: 'view.pallet_pattern',
    description:
      m('Patrón de tarima de un artículo sobre un tipo de tarima: cajas por cama (TI), camas (HI), piezas por tarima completa, altura y peso, recortado por la altura y el peso máximos y por lo que aguanta la caja encima.'),
    input: z.object({ sku: code, ownerCode: code.optional(), palletTypeCode: code, warehouseCode: code.optional() }),
    async handler(ctx, i) {
      const owner = i.ownerCode ? await ownerByCode(ctx.db, ctx.orgId, i.ownerCode) : null;
      const item = await itemByCode(ctx.db, ctx.orgId, i.sku, owner?.id);
      const type = await cartonTypeByCode(ctx.db, ctx.orgId, i.palletTypeCode);
      if (type.kind !== 'pallet') throw invalid(t('{code} no es un tipo de tarima.', { code: type.code }));
      const { spec, missing } = await caseSpecOf(ctx.db, item.id);
      if (!spec) throw invalid(missing!);
      const w = i.warehouseCode ? await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode) : null;
      const lim = w ? (await resolvePalletLimits(ctx.db, ctx.orgId, { palletType: type, warehouseId: w.id, ownerId: item.owner_id })).limits
        : { maxHeightCm: type.max_load_height_cm, maxWeightKg: type.max_weight_kg, sources: [t('tarima {code}', { code: type.code })] };
      const pat = palletPattern(spec, palletSpec(type), lim);
      return { sku: item.sku, caseUom: spec.uom, piecesPerCase: spec.factor, palletType: type.code, ...pat, piecesPerPallet: pat.cases * spec.factor, limits: lim };
    },
  });
}

/**
 * Revisión de un LPN para cerrarlo o al armarlo: medidas, límites del tipo
 * de contenedor y del almacén, patrón TI×HI del maestro y estiba.
 */
async function closeCheck(ctx: CommandContext, lpnId: string, measured: { weightKg?: number; heightCm?: number }) {
  const [l] = await ctx.tx<{ code: string; kind: LpnKind; warehouse_id: string; carton_type_id: string | null }[]>`
    SELECT code, kind, warehouse_id, carton_type_id FROM wms.lpn WHERE id = ${lpnId}`;
  // Tipo, medidas, dueño y cuántos trae adentro: todo junto (son lecturas independientes).
  const [type, measures, [owner], [kids]] = await Promise.all([
    cartonTypeById(ctx.tx, l!.carton_type_id),
    lpnMeasures(ctx.tx, lpnId),
    ctx.tx<{ owner_id: string }[]>`SELECT owner_id FROM wms.inventory_balance WHERE lpn_id = ${lpnId} AND qty > 0 LIMIT 1`,
    ctx.tx<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.lpn WHERE parent_lpn_id = ${lpnId} AND status IN ('active','closed')`,
  ]);
  const sctx = { warehouseId: l!.warehouse_id, ownerId: owner?.owner_id ?? null };
  // El modo de revisión y los límites de tarima también juntos.
  const [modeR, palletLimits] = await Promise.all([
    resolveSetting<string>(ctx.tx, ctx.orgId, PALLET_LIMIT_CHECK.key, sctx),
    l!.kind === 'pallet' ? resolvePalletLimits(ctx.tx, ctx.orgId, { palletType: type, warehouseId: l!.warehouse_id, ownerId: owner?.owner_id ?? null }) : null,
  ]);
  const mode = modeR.value;
  const problems: string[] = [];
  let limits = null;
  if (l!.kind === 'pallet') {
    limits = palletLimits!.limits;
    problems.push(...checkPallet({
      code: l!.code, heightCm: measured.heightCm ?? measures.heightCm, weightKg: measured.weightKg ?? measures.weightKg,
      heightSource: measured.heightCm ? t('medida') : t('calculada por camas'), weightSource: measured.weightKg ? t('báscula') : t('calculado'),
    }, limits));
    if (measures.stackProblem) problems.push(measures.stackProblem);
    // Patrón del maestro: una tarima monoproducto no debe traer más cajas que TI×HI.
    for (const p of measures.pattern) {
      if (p.ti && p.hi && p.cases > p.ti * p.hi) problems.push(t('{code} trae {cases} cajas de {sku} y su tarima completa es {ti}×{hi} = {total} cajas.', { code: l!.code, cases: p.cases, sku: p.sku, ti: p.ti, hi: p.hi, total: p.ti * p.hi }));
    }
  } else if (type) {
    const weight = measured.weightKg ?? measures.weightKg;
    if (weight != null && weight > type.max_weight_kg + 1e-9) problems.push(t('{code} pesa {weight} kg y el {kind} {code2} aguanta {max_weight_kg} kg.', { code: l!.code, weight, kind: KIND_LABEL[l!.kind], code2: type.code, max_weight_kg: type.max_weight_kg }));
  }
  return { measures, limits, problems, mode, children: kids!.n };
}

/** Manda ZPL por TCP a una impresora registrada, con tiempo límite. */
async function sendZpl(host: string, port: number, zpl: string): Promise<void> {
  // Fuera de producción no se imprime en la planta (core/ambiente.ts), salvo que se habilite.
  if (!salidaPermitida('impresoras')) throw conflict(motivoBloqueo('impresoras'));
  const { connect } = await import('node:net');
  return new Promise((resolve, reject) => {
    const socket = connect({ host, port, timeout: 5000 }, () => socket.end(zpl, () => resolve()));
    socket.on('timeout', () => { socket.destroy(); reject(conflict(t('La impresora {host}:{port} no respondió.', { host, port }))); });
    socket.on('error', () => reject(conflict(t('No pude conectar con la impresora {host}:{port}.', { host, port }))));
  });
}

export { normalizeLpnCode };
