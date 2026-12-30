// Control de inventario: catálogo de motivos de ajuste, retenciones,
// cambios administrativos (dueño, atributos de lote, LPN) y consolidación.
//
// Regla de siempre: nada se borra. Las retenciones se liberan (no se
// eliminan), los motivos se archivan y todo cambio de saldo es un
// movimiento que se puede explicar.
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { conflict, forbidden, invalid, missing } from '../core/errors.js';
import { applyMovement, type StockStatus } from '../core/inventory.js';
import type { CommandContext } from '../core/types.js';
import {
  assertOwnersCompatible, findLpn, insertLpn, KIND_LABEL as LPN_KIND, lpnBalances, lpnByCode, lpnById, lpnEvent, lpnSubtree, newLpnCode, normalizeLpnCode,
  STATUS_LABEL as LPN_STATUS,
} from '../core/lpn.js';
import { resolveSetting } from '../core/config.js';
import { ensureLot, itemByCode, locationByCode, ownerByCode, warehouseByCode } from './lookup.js';
import { RELEASE_BY_OTHER_PERSON, approvalFor, assertApproverLevel, unitCost } from './inventory-rules.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const status = z.enum(['available', 'quarantine', 'damaged', 'hold', 'inspection']);

const HOLD_LABEL: Record<string, string> = { lot: m('lote'), item: m('artículo'), owner: m('dueño'), location: m('ubicación') };

interface HoldRow {
  id: string;
  kind: 'lot' | 'item' | 'owner' | 'location';
  lot_id: string | null;
  warehouse_id: string | null;
  placed_by: string;
  released_at: Date | null;
}

/** Inventario que toca una retención (para avisar qué ya estaba asignado). */
async function stockUnderHold(ctx: CommandContext, holdId: string) {
  return ctx.tx<{ warehouse: string; location: string; sku: string; lot_code: string | null; qty: number; allocated: number }[]>`
    SELECT w.code AS warehouse, l.code AS location, it.sku, lot.lot_code, b.qty::float, b.allocated_qty::float AS allocated
    FROM wms.inventory_hold h
    JOIN wms.inventory_balance b ON b.org_id = h.org_id AND b.qty > 0
      AND (h.warehouse_id IS NULL OR b.warehouse_id = h.warehouse_id)
      AND ((h.kind = 'lot' AND b.lot_id = h.lot_id)
        OR (h.kind = 'item' AND b.item_id = h.item_id AND (h.owner_id IS NULL OR b.owner_id = h.owner_id))
        OR (h.kind = 'owner' AND b.owner_id = h.owner_id)
        OR (h.kind = 'location' AND b.location_id = h.location_id))
    JOIN wms.location l ON l.id = b.location_id JOIN wms.warehouse w ON w.id = b.warehouse_id
    JOIN wms.item it ON it.id = b.item_id LEFT JOIN wms.lot lot ON lot.id = b.lot_id
    WHERE h.id = ${holdId} ORDER BY w.code, l.code LIMIT 500`;
}

export interface PlaceHoldInput {
  kind: 'lot' | 'item' | 'owner' | 'location';
  warehouseCode?: string;
  sku?: string;
  lotCode?: string;
  ownerCode?: string;
  locationCode?: string;
  reasonCode: string;
  reason: string;
}

/** Pone una retención. La usan inventory.hold_place y lot.hold. */
export async function placeHold(ctx: CommandContext, i: PlaceHoldInput) {
  const w = i.warehouseCode ? await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode) : null;
  let lotId: string | null = null, itemId: string | null = null, ownerId: string | null = null, locationId: string | null = null;
  if (i.kind === 'lot' || i.kind === 'item') {
    if (!i.sku) throw invalid(t('Indica el artículo.'));
    const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : null;
    const item = await itemByCode(ctx.tx, ctx.orgId, i.sku, owner?.id);
    itemId = item.id;
    if (i.kind === 'item' && owner) ownerId = owner.id;
    if (i.kind === 'lot') {
      if (!i.lotCode) throw invalid(t('Indica el lote.'));
      const [lot] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.lot WHERE item_id = ${item.id} AND lot_code = ${i.lotCode}`;
      if (!lot) throw missing(t('No encontré el lote "{lotCode}".', { lotCode: i.lotCode }));
      lotId = lot.id;
    }
  } else if (i.kind === 'owner') {
    if (!i.ownerCode) throw invalid(t('Indica el dueño.'));
    ownerId = (await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode)).id;
  } else {
    if (!w || !i.locationCode) throw invalid(t('Indica el almacén y la ubicación.'));
    locationId = (await locationByCode(ctx.tx, w.id, i.locationCode)).id;
  }
  // No dupliques una retención igual que sigue activa.
  const [dup] = await ctx.tx<{ id: string }[]>`
    SELECT id FROM wms.inventory_hold WHERE org_id = ${ctx.orgId} AND released_at IS NULL AND kind = ${i.kind}
      AND warehouse_id IS NOT DISTINCT FROM ${w?.id ?? null} AND lot_id IS NOT DISTINCT FROM ${lotId}
      AND item_id IS NOT DISTINCT FROM ${i.kind === 'item' ? itemId : null}
      AND owner_id IS NOT DISTINCT FROM ${ownerId} AND location_id IS NOT DISTINCT FROM ${locationId}`;
  if (dup) throw conflict(t('Ya hay una retención activa igual por {kind} ({id}).', { kind: t(HOLD_LABEL[i.kind]!), id: dup.id }));
  const [hold] = await ctx.tx<{ id: string }[]>`
    INSERT INTO wms.inventory_hold (org_id, warehouse_id, kind, lot_id, item_id, owner_id, location_id, reason_code, reason, placed_by)
    VALUES (${ctx.orgId}, ${w?.id ?? null}, ${i.kind}, ${lotId}, ${i.kind === 'item' ? itemId : null}, ${ownerId}, ${locationId},
            ${i.reasonCode.toUpperCase()}, ${i.reason}, ${ctx.actor.id ?? '00000000-0000-0000-0000-000000000000'})
    RETURNING id`;
  // El lote también queda marcado para que todo lo que ya revisa lot.on_hold lo respete.
  if (lotId) await ctx.tx`UPDATE wms.lot SET on_hold = true, hold_reason = ${i.reason} WHERE id = ${lotId}`;
  await ctx.audit('inventory.hold_place', 'inventory_hold', hold!.id, null, i);
  await ctx.emit('inventory.hold_placed', { holdId: hold!.id, kind: i.kind });
  const stock = await stockUnderHold(ctx, hold!.id);
  const allocated = stock.reduce((s, b) => s + b.allocated, 0);
  return {
    holdId: hold!.id, stock,
    // Lo que ya estaba asignado antes de retener no se desasigna solo: el supervisor decide.
    warning: allocated > 0 ? t('{allocated} unidades ya estaban asignadas a pedidos antes de la retención: revisa esos pedidos.', { allocated }) : null,
  };
}

/** Libera una retención; la libera otra persona distinta a quien la puso. */
export async function releaseHold(ctx: CommandContext, holdId: string, note: string) {
  const [h] = await ctx.tx<HoldRow[]>`
    SELECT id, kind, lot_id, warehouse_id, placed_by, released_at FROM wms.inventory_hold
    WHERE id = ${holdId} AND org_id = ${ctx.orgId} FOR UPDATE`;
  if (!h) throw missing(t('No encontré la retención.'));
  if (h.released_at) throw conflict(t('Esa retención ya fue liberada.'));
  const otherPerson = (await resolveSetting<boolean>(ctx.tx, ctx.orgId, RELEASE_BY_OTHER_PERSON.key, { warehouseId: h.warehouse_id })).value;
  if (h.placed_by === ctx.actor.id && otherPerson) {
    throw forbidden(t('Tú pusiste esta retención: la tiene que liberar otra persona.'));
  }
  await ctx.tx`UPDATE wms.inventory_hold SET released_at = now(), released_by = ${ctx.actor.id}, release_note = ${note} WHERE id = ${h.id}`;
  if (h.lot_id) {
    // El lote sigue retenido si queda otra retención activa sobre él.
    const [other] = await ctx.tx`SELECT 1 FROM wms.inventory_hold WHERE lot_id = ${h.lot_id} AND released_at IS NULL LIMIT 1`;
    if (!other) await ctx.tx`UPDATE wms.lot SET on_hold = false, hold_reason = NULL WHERE id = ${h.lot_id}`;
  }
  await ctx.audit('inventory.hold_release', 'inventory_hold', h.id, { released: false }, { released: true, note });
  await ctx.emit('inventory.hold_released', { holdId: h.id, kind: h.kind });
  return { holdId: h.id };
}

export function registerInventoryControl(r: Registry) {
  // ---------------- Catálogo de motivos de ajuste ----------------
  r.command({
    name: 'inventory.reason_set',
    description:
      m('Da de alta o cambia un motivo de ajuste: su categoría (merma, daño, hallazgo, error humano), dirección y si requiere aprobación. Sin almacén vale para toda la organización; con almacén lo sustituye solo ahí.'),
    input: z.object({
      code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,40}$/, m('Usa mayúsculas, números, guion o guion bajo')),
      name: z.string().trim().min(3).max(120),
      category: z.enum(['shrinkage', 'damage', 'found', 'human_error', 'count_variance', 'operational']),
      direction: z.enum(['in', 'out', 'both']).default('both'),
      requiresApproval: z.boolean().default(false),
      warehouseCode: code.optional(),
      archived: z.boolean().default(false),
    }),
    importable: { entity: 'adjust_reason', order: 15, label: m('Motivos de ajuste') },
    async scope(i, ctx) {
      return { warehouseId: i.warehouseCode ? (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id : null };
    },
    async handler(ctx, i) {
      const w = i.warehouseCode ? await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode) : null;
      const [before] = await ctx.tx`SELECT name, category, direction, requires_approval, archived_at FROM wms.adjust_reason
        WHERE org_id = ${ctx.orgId} AND code = ${i.code} AND warehouse_id IS NOT DISTINCT FROM ${w?.id ?? null}`;
      const [row] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.adjust_reason (org_id, warehouse_id, code, name, category, direction, requires_approval, archived_at, created_by, updated_by)
        VALUES (${ctx.orgId}, ${w?.id ?? null}, ${i.code}, ${i.name}, ${i.category}, ${i.direction}, ${i.requiresApproval},
                ${i.archived ? ctx.tx`now()` : null}, ${ctx.actor.id}, ${ctx.actor.id})
        ON CONFLICT (org_id, warehouse_id, code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category,
          direction = EXCLUDED.direction, requires_approval = EXCLUDED.requires_approval, archived_at = EXCLUDED.archived_at,
          updated_by = EXCLUDED.updated_by
        RETURNING id`;
      await ctx.audit('inventory.reason_set', 'adjust_reason', row!.id, before ?? null, i);
      return { id: row!.id };
    },
  });

  r.query({
    name: 'view.adjust_reasons',
    description: m('Catálogo de motivos de ajuste (los del almacén sustituyen a los de la organización).'),
    input: z.object({ warehouseCode: code.optional(), includeArchived: z.boolean().default(false) }),
    async handler(ctx, i) {
      const w = i.warehouseCode ? await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode) : null;
      return ctx.db`
        SELECT r.id, r.code, r.name, r.category, r.direction, r.requires_approval, wh.code AS warehouse_code, r.archived_at
        FROM wms.adjust_reason r LEFT JOIN wms.warehouse wh ON wh.id = r.warehouse_id
        WHERE r.org_id = ${ctx.orgId} AND (${i.includeArchived} OR r.archived_at IS NULL)
          AND (r.warehouse_id IS NULL OR r.warehouse_id = ${w?.id ?? null})
        ORDER BY r.code, r.warehouse_id NULLS LAST`;
    },
  });

  // ---------------- Retenciones ----------------
  r.command({
    name: 'inventory.hold_place',
    description:
      m('Retiene inventario por lote, artículo, dueño o ubicación (calidad, retiro sanitario, disputa con el cliente). Lo retenido no se asigna a pedidos ni se usa para reabastecer, incluso lo que llegue después.'),
    input: z.object({
      kind: z.enum(['lot', 'item', 'owner', 'location']),
      warehouseCode: code.optional(), sku: code.optional(), lotCode: code.optional(), ownerCode: code.optional(), locationCode: code.optional(),
      reasonCode: z.string().trim().min(2).max(40), reason: z.string().trim().min(5).max(500),
    }),
    async scope(i, ctx) {
      return { warehouseId: i.warehouseCode ? (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id : null };
    },
    handler: (ctx, i) => placeHold(ctx, i),
  });

  r.command({
    name: 'inventory.hold_release',
    description: m('Libera una retención. La libera una persona distinta a quien la puso; queda en la auditoría quién y por qué.'),
    input: z.object({ holdId: z.string().uuid(), note: z.string().trim().min(5).max(500) }),
    async scope(i, ctx) {
      const [h] = await ctx.tx<{ warehouse_id: string | null }[]>`SELECT warehouse_id FROM wms.inventory_hold WHERE id = ${i.holdId} AND org_id = ${ctx.orgId}`;
      return { warehouseId: h?.warehouse_id ?? null };
    },
    handler: (ctx, i) => releaseHold(ctx, i.holdId, i.note),
  });

  r.query({
    name: 'view.holds',
    description: m('Retenciones activas (o todas) con lo que retienen y quién las puso o liberó.'),
    input: z.object({ warehouseCode: code.optional(), includeReleased: z.boolean().default(false) }),
    async handler(ctx, i) {
      const w = i.warehouseCode ? await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode) : null;
      return ctx.db`
        SELECT h.id, h.kind, wh.code AS warehouse_code, it.sku, lot.lot_code, o.code AS owner_code, l.code AS location_code,
               h.reason_code, h.reason, pu.display_name AS placed_by_name, h.placed_at,
               ru.display_name AS released_by_name, h.released_at, h.release_note,
               (SELECT coalesce(sum(b.qty),0)::float FROM wms.inventory_balance b WHERE b.org_id = h.org_id AND b.qty > 0
                  AND (h.warehouse_id IS NULL OR b.warehouse_id = h.warehouse_id)
                  AND ((h.kind = 'lot' AND b.lot_id = h.lot_id) OR (h.kind = 'item' AND b.item_id = h.item_id AND (h.owner_id IS NULL OR b.owner_id = h.owner_id))
                    OR (h.kind = 'owner' AND b.owner_id = h.owner_id) OR (h.kind = 'location' AND b.location_id = h.location_id))) AS held_qty
        FROM wms.inventory_hold h
        LEFT JOIN wms.warehouse wh ON wh.id = h.warehouse_id LEFT JOIN wms.lot lot ON lot.id = h.lot_id
        LEFT JOIN wms.item it ON it.id = coalesce(h.item_id, lot.item_id) LEFT JOIN wms.owner o ON o.id = h.owner_id
        LEFT JOIN wms.location l ON l.id = h.location_id
        LEFT JOIN wms.app_user pu ON pu.id = h.placed_by LEFT JOIN wms.app_user ru ON ru.id = h.released_by
        WHERE h.org_id = ${ctx.orgId} AND (${i.includeReleased} OR h.released_at IS NULL)
          AND (${w?.id ?? null}::uuid IS NULL OR h.warehouse_id IS NULL OR h.warehouse_id = ${w?.id ?? null})
        ORDER BY h.placed_at DESC LIMIT 500`;
    },
  });

  // ---------------- Cambio de dueño (3PL) ----------------
  r.command({
    name: 'inventory.owner_change',
    description:
      m('Traspasa inventario de un cliente a otro (por ejemplo una venta entre clientes de un 3PL) sin moverlo físicamente. Siempre requiere aprobación de otra persona.'),
    input: z.object({
      warehouseCode: code, locationCode: code, sku: code, qty: z.coerce.number().positive(),
      fromOwnerCode: code, toOwnerCode: code, lotCode: code.optional(), status: status.default('available'),
      reason: z.string().trim().min(5).max(500),
    }),
    destructive: true,
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async needsApproval(i, ctx) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const from = await ownerByCode(ctx.tx, ctx.orgId, i.fromOwnerCode);
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku, from.id);
      const check = await approvalFor(ctx.tx, ctx.orgId, {
        warehouseId: w.id, itemId: item.id, units: i.qty * item.factor, value: i.qty * item.factor * (await unitCost(ctx.tx, ctx.orgId, item.id, from.id)),
        forced: t('un cambio de dueño siempre lo aprueba otra persona'),
      });
      return { reason: t('Cambiar {qty} de {sku} de {fromOwnerCode} a {toOwnerCode} ({why})', { qty: i.qty, sku: i.sku, fromOwnerCode: i.fromOwnerCode, toOwnerCode: i.toOwnerCode, why: check.why }), impact: { qty: i.qty, value: check.value }, warehouseId: w.id };
    },
    async handler(ctx, i) {
      if (!ctx.approvalId) throw forbidden(t('Un cambio de dueño necesita aprobación.'));
      if (i.fromOwnerCode === i.toOwnerCode) throw invalid(t('El dueño de origen y destino son el mismo.'));
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const loc = await locationByCode(ctx.tx, w.id, i.locationCode);
      const from = await ownerByCode(ctx.tx, ctx.orgId, i.fromOwnerCode);
      const to = await ownerByCode(ctx.tx, ctx.orgId, i.toOwnerCode);
      const srcItem = await itemByCode(ctx.tx, ctx.orgId, i.sku, from.id);
      // Cada cliente tiene su catálogo: el artículo debe existir también en el del nuevo dueño.
      const [dstItem] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.item WHERE owner_id = ${to.id} AND sku = ${srcItem.sku} AND archived_at IS NULL`;
      if (!dstItem) throw invalid(t('El dueño {toOwnerCode} no tiene el artículo {sku} en su catálogo: dalo de alta primero.', { toOwnerCode: i.toOwnerCode, sku: srcItem.sku }));
      let srcLot: string | null = null, dstLot: string | null = null;
      if (i.lotCode) {
        const [lot] = await ctx.tx<{ id: string; expiry_date: string | null }[]>`SELECT id, expiry_date::text FROM wms.lot WHERE item_id = ${srcItem.id} AND lot_code = ${i.lotCode}`;
        if (!lot) throw missing(t('No encontré el lote "{lotCode}".', { lotCode: i.lotCode }));
        srcLot = lot.id;
        dstLot = (await ensureLot(ctx.tx, ctx.orgId, dstItem.id, i.lotCode, lot.expiry_date)).id;
      }
      // Si el monto es de nivel 2, quien aprobó debe tener ese permiso.
      const cost = await unitCost(ctx.tx, ctx.orgId, srcItem.id, from.id);
      // Si se escaneó el código de una caja, qty viene en cajas: se convierte a piezas.
      const units = i.qty * srcItem.factor;
      await assertApproverLevel(ctx, await approvalFor(ctx.tx, ctx.orgId, { warehouseId: w.id, itemId: srcItem.id, units, value: units * cost }));
      const side = { locationId: loc.id, status: i.status as StockStatus };
      const note = t('Cambio de dueño {fromOwnerCode} → {toOwnerCode}: {reason}', { fromOwnerCode: i.fromOwnerCode, toOwnerCode: i.toOwnerCode, reason: i.reason });
      const outId = await applyMovement(ctx, {
        type: 'adjust', category: 'operational', itemId: srcItem.id, ownerId: from.id, lotId: srcLot,
        from: side, to: null, qty: units, reasonCode: 'CAMBIO_DUENO', note,
      });
      const inId = await applyMovement(ctx, {
        type: 'adjust', category: 'operational', itemId: dstItem.id, ownerId: to.id, lotId: dstLot,
        from: null, to: side, qty: units, reasonCode: 'CAMBIO_DUENO', note,
      });
      await ctx.audit('inventory.owner_change', 'inventory_movement', String(outId), { owner: i.fromOwnerCode }, { owner: i.toOwnerCode, qty: i.qty, inMovementId: inId });
      await ctx.emit('inventory.owner_changed', { outMovementId: outId, inMovementId: inId, from: i.fromOwnerCode, to: i.toOwnerCode, qty: i.qty });
      return { outMovementId: outId, inMovementId: inId };
    },
  });

  // ---------------- Atributos de lote ----------------
  r.command({
    name: 'inventory.lot_update',
    description: m('Corrige atributos de un lote (caducidad o fecha de fabricación mal capturadas). Queda el antes y el después en la auditoría.'),
    input: z.object({
      sku: code, lotCode: code, ownerCode: code.optional(),
      expiryDate: isoDate.nullable().optional(), manufacturedOn: isoDate.nullable().optional(),
      reason: z.string().trim().min(5).max(500),
    }),
    async handler(ctx, i) {
      if (i.expiryDate === undefined && i.manufacturedOn === undefined) throw invalid(t('Indica qué atributo cambias.'));
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : null;
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku, owner?.id);
      const [lot] = await ctx.tx<{ id: string; expiry_date: string | null; manufactured_on: string | null }[]>`
        SELECT id, expiry_date::text, manufactured_on::text FROM wms.lot WHERE item_id = ${item.id} AND lot_code = ${i.lotCode} FOR UPDATE`;
      if (!lot) throw missing(t('No encontré el lote "{lotCode}".', { lotCode: i.lotCode }));
      if (item.expiry_controlled && i.expiryDate === null) throw invalid(t('{sku} se controla por caducidad: el lote no puede quedar sin fecha.', { sku: item.sku }));
      const expiry = i.expiryDate === undefined ? lot.expiry_date : i.expiryDate;
      const made = i.manufacturedOn === undefined ? lot.manufactured_on : i.manufacturedOn;
      if (expiry && made && made > expiry) throw invalid(t('La fecha de fabricación no puede ser posterior a la caducidad.'));
      await ctx.tx`UPDATE wms.lot SET expiry_date = ${expiry}, manufactured_on = ${made} WHERE id = ${lot.id}`;
      await ctx.audit('inventory.lot_update', 'lot', lot.id,
        { expiryDate: lot.expiry_date, manufacturedOn: lot.manufactured_on }, { expiryDate: expiry, manufacturedOn: made, reason: i.reason });
      await ctx.emit('lot.updated', { lotId: lot.id, sku: item.sku, lotCode: i.lotCode, expiryDate: expiry });
      return { lotId: lot.id, before: { expiryDate: lot.expiry_date, manufacturedOn: lot.manufactured_on }, after: { expiryDate: expiry, manufacturedOn: made } };
    },
  });

  // ---------------- LPN: re-etiquetar, unir y dividir ----------------
  // Las reglas de LPN (estado, una ubicación, mezclas, SSCC) viven en core/lpn.ts;
  // anidar, mover, cerrar y desarmar están en modules/containers.ts.
  r.command({
    name: 'inventory.lpn_relabel',
    description:
      m('Cambia la etiqueta (código) de un LPN o tarima, por ejemplo si la etiqueta se dañó. El contenido no se mueve. Si el almacén usa SSCC, la etiqueta nueva debe ser un SSCC válido; una etiqueta ya usada no se reutiliza.'),
    input: z.object({ warehouseCode: code, lpnCode: code, newLpnCode: code, reason: z.string().trim().min(3).max(500) }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const lpn = await lpnByCode(ctx.tx, w.id, i.lpnCode, true);
      if (lpn.status === 'shipped' || lpn.status === 'void') throw conflict(t('El LPN {code} está {status}: no se re-etiqueta.', { code: lpn.code, status: t(LPN_STATUS[lpn.status]!) }));
      const next = await newLpnCode(ctx.tx, ctx.orgId, w.id, i.newLpnCode);
      await ctx.tx`UPDATE wms.lpn SET code = ${next.code}, is_sscc = ${next.isSscc} WHERE id = ${lpn.id}`;
      await lpnEvent(ctx.tx, { orgId: ctx.orgId, lpnId: lpn.id, event: 'relabel', actorId: ctx.actor.id, commandLogId: ctx.commandLogId,
        detail: { from: lpn.code, to: next.code, reason: i.reason } });
      await ctx.audit('inventory.lpn_relabel', 'lpn', lpn.id, { code: lpn.code }, { code: next.code, reason: i.reason });
      return { lpnId: lpn.id, code: next.code };
    },
  });

  r.command({
    name: 'inventory.lpn_merge',
    description:
      m('Une dos LPN o tarimas: todo el contenido del primero pasa al segundo (en la ubicación del segundo) y la etiqueta del primero se anula. Si el primero trae cajas (sub-LPN) adentro, pasan al segundo; para eso deben estar en la misma ubicación.'),
    input: z.object({ warehouseCode: code, fromLpnCode: code, toLpnCode: code }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const from = await lpnByCode(ctx.tx, w.id, i.fromLpnCode, true);
      const to = await lpnByCode(ctx.tx, w.id, i.toLpnCode, true);
      if (from.id === to.id) throw invalid(t('Es el mismo LPN.'));
      for (const l of [from, to]) {
        if (l.status !== 'active') throw conflict(l.status === 'closed' ? t('El LPN {code} está {status}: reábrelo primero.', { code: l.code, status: t(LPN_STATUS[l.status]!) }) : t('El LPN {code} está {status}: no se puede unir.', { code: l.code, status: t(LPN_STATUS[l.status]!) }));
      }
      const subtree = await lpnSubtree(ctx.tx, from.id);
      if (subtree.some((t) => t.id === to.id)) throw invalid(t('{code} está dentro de {code2}: desanídalo antes de unirlos.', { code: to.code, code2: from.code }));
      const contents = await lpnContents(ctx, from.id);
      const children = subtree.filter((t) => t.depth === 1);
      if (!contents.length && !children.length) throw conflict(t('El LPN {code} está vacío.', { code: from.code }));
      const destLoc = to.location_id ?? (await lpnContents(ctx, to.id))[0]?.location_id ?? null;
      if (!destLoc) throw conflict(t('El LPN {code} está vacío y sin ubicación: no sé dónde está. Usa dividir para pasar mercancía a un LPN nuevo.', { code: to.code }));
      if (children.length && from.location_id !== destLoc) throw conflict(t('{code} trae cajas adentro y está en otra ubicación: lleva primero {code} junto a {code2}.', { code: from.code, code2: to.code }));
      for (const c of children) {
        if (c.nest_rank >= to.nest_rank) throw invalid(t('El LPN {code} no cabe dentro de {code2} ({kind} dentro de {kind2}).', { code: c.code, code2: to.code, kind: t(LPN_KIND[c.kind]!), kind2: t(LPN_KIND[to.kind]!) }));
      }
      const ids: number[] = [];
      for (const b of contents) {
        if (b.allocated_qty > 0) throw conflict(t('El LPN {code} tiene {allocated_qty} unidades asignadas a pedidos: surte o libera primero.', { code: from.code, allocated_qty: b.allocated_qty }));
        ids.push(await applyMovement(ctx, {
          type: 'move', itemId: b.item_id, ownerId: b.owner_id, lotId: b.lot_id, serial: b.serial,
          from: { locationId: b.location_id, lpnId: from.id, status: b.status }, to: { locationId: destLoc, lpnId: to.id, status: b.status },
          qty: b.qty, note: t('Unir LPN {code} en {code2}', { code: from.code, code2: to.code }), reference: { kind: 'lpn', id: to.id },
        }));
      }
      if (children.length) {
        await assertOwnersCompatible(ctx.tx, ctx.orgId, { lpnId: to.id, ownerIds: (await lpnBalances(ctx.tx, subtree.map((t) => t.id))).map((b) => b.owner_id), warehouseId: w.id, code: to.code });
        await ctx.tx`UPDATE wms.lpn SET parent_lpn_id = ${to.id} WHERE id = ANY(${children.map((c) => c.id)})`;
      }
      await ctx.tx`UPDATE wms.lpn SET status = 'void', parent_lpn_id = NULL, void_reason = ${t('Unido en {code}', { code: to.code })} WHERE id = ${from.id}`;
      for (const [l, other] of [[from, to], [to, from]] as const) {
        await lpnEvent(ctx.tx, { orgId: ctx.orgId, lpnId: l.id, event: 'merge', actorId: ctx.actor.id, commandLogId: ctx.commandLogId, toLocationId: destLoc,
          detail: { from: from.code, into: to.code, other: other.code, movements: ids.length, children: children.map((c) => c.code) } });
      }
      await ctx.audit('inventory.lpn_merge', 'lpn', to.id, { from: from.code }, { into: to.code, movements: ids });
      return { movementIds: ids, children: children.map((c) => c.code) };
    },
  });

  r.command({
    name: 'inventory.lpn_split',
    description:
      m('Divide un LPN: pasa una cantidad de un artículo a otro LPN (nuevo o existente). Sin LPN de origen, arma un LPN con inventario suelto de una ubicación (paletizar). Un LPN cerrado no se divide: reábrelo primero.'),
    input: z.object({
      warehouseCode: code, fromLpnCode: code.optional(), fromLocationCode: code.optional(), toLpnCode: code, sku: code,
      qty: z.coerce.number().positive(), lotCode: code.optional(), toLocationCode: code.optional(),
      kind: z.enum(['pallet', 'box', 'tote', 'cage', 'container']).default('pallet'),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      if (i.fromLpnCode && normalizeLpnCode(i.fromLpnCode) === normalizeLpnCode(i.toLpnCode)) throw invalid(t('Es el mismo LPN.'));
      if (!i.fromLpnCode && !i.fromLocationCode) throw invalid(t('Indica el LPN de origen o la ubicación del inventario suelto.'));
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku);
      let b: Awaited<ReturnType<typeof lpnContents>>[number] | undefined;
      let fromLpnId: string | null = null;
      if (i.fromLpnCode) {
        const src = await lpnByCode(ctx.tx, w.id, i.fromLpnCode, true);
        if (src.status !== 'active') throw conflict(src.status === 'closed' ? t('El LPN {code} está {status}: reábrelo para sacarle mercancía.', { code: src.code, status: t(LPN_STATUS[src.status]!) }) : t('El LPN {code} está {status}: ya no tiene inventario.', { code: src.code, status: t(LPN_STATUS[src.status]!) }));
        fromLpnId = src.id;
        b = (await lpnContents(ctx, fromLpnId)).find((c) => c.item_id === item.id && (!i.lotCode || c.lot_code === i.lotCode));
      } else {
        const loc = await locationByCode(ctx.tx, w.id, i.fromLocationCode!);
        [b] = await ctx.tx<Awaited<ReturnType<typeof lpnContents>>>`
          SELECT b.location_id, b.item_id, b.owner_id, b.lot_id, lot.lot_code, b.serial, b.status, b.qty::float, b.allocated_qty::float
          FROM wms.inventory_balance b LEFT JOIN wms.lot lot ON lot.id = b.lot_id
          WHERE b.location_id = ${loc.id} AND b.item_id = ${item.id} AND b.lpn_id IS NULL AND b.qty > 0
            AND (${i.lotCode ?? null}::text IS NULL OR lot.lot_code = ${i.lotCode ?? null}) ORDER BY b.qty DESC LIMIT 1`;
      }
      if (!b) throw conflict(t('{place} no tiene {product}.', { place: i.fromLpnCode ? t('El LPN {code}', { code: normalizeLpnCode(i.fromLpnCode) }) : t('La ubicación {code}', { code: i.fromLocationCode }), product: i.lotCode ? t('{sku} del lote {lot}', { sku: i.sku, lot: i.lotCode }) : i.sku }));
      const destLoc = i.toLocationCode ? (await locationByCode(ctx.tx, w.id, i.toLocationCode)).id : b.location_id;
      // El LPN destino: el que ya existe o uno nuevo con esa etiqueta.
      let to = await findLpn(ctx.tx, w.id, i.toLpnCode, true);
      if (!to) {
        const next = await newLpnCode(ctx.tx, ctx.orgId, w.id, i.toLpnCode);
        const id = await insertLpn(ctx.tx, { orgId: ctx.orgId, warehouseId: w.id, code: next.code, isSscc: next.isSscc, kind: i.kind, cartonTypeId: null, locationId: destLoc, actorId: ctx.actor.id });
        await lpnEvent(ctx.tx, { orgId: ctx.orgId, lpnId: id, event: 'create', actorId: ctx.actor.id, commandLogId: ctx.commandLogId, toLocationId: destLoc, detail: { by: 'split' } });
        to = await lpnById(ctx.tx, id);
      }
      const id = await applyMovement(ctx, {
        type: 'move', itemId: b.item_id, ownerId: b.owner_id, lotId: b.lot_id, serial: b.serial,
        from: { locationId: b.location_id, lpnId: fromLpnId, status: b.status }, to: { locationId: destLoc, lpnId: to.id, status: b.status },
        qty: i.qty * item.factor, note: i.fromLpnCode ? t('Dividir LPN {code} hacia {to}', { code: normalizeLpnCode(i.fromLpnCode), to: to.code }) : t('Dividir inventario suelto hacia {to}', { to: to.code }),
        reference: { kind: 'lpn', id: to.id },
      });
      await lpnEvent(ctx.tx, { orgId: ctx.orgId, lpnId: to.id, event: 'split', actorId: ctx.actor.id, commandLogId: ctx.commandLogId, toLocationId: destLoc,
        detail: { from: i.fromLpnCode ? normalizeLpnCode(i.fromLpnCode) : null, sku: item.sku, units: i.qty * item.factor, movementId: id } });
      await ctx.audit('inventory.lpn_split', 'lpn', to.id, null, { ...i, movementId: id });
      return { movementId: id, toLpnId: to.id, toLpnCode: to.code };
    },
  });

  // ---------------- Consolidación de ubicaciones medio vacías ----------------
  r.query({
    name: 'view.consolidation',
    description:
      m('Sugiere consolidar: el mismo artículo, lote y dueño repartido en varias ubicaciones de almacenaje con poco inventario. Propone pasar la de menos a la de más, si cabe.'),
    input: z.object({ warehouseCode: code, zoneCode: code.optional(), maxFillPct: z.number().min(1).max(100).default(50), limit: z.number().int().max(500).default(100) }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      const rows = await ctx.db<{ item_id: string; sku: string; lot_code: string | null; owner_id: string; location_code: string; qty: number; allocated: number;
        max_units: number | null; location_total: number }[]>`
        SELECT b.item_id, it.sku, lot.lot_code, b.owner_id, l.code AS location_code, b.qty::float, b.allocated_qty::float AS allocated, l.max_units::float,
               (SELECT sum(x.qty) FROM wms.inventory_balance x WHERE x.location_id = l.id)::float AS location_total
        FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id JOIN wms.zone z ON z.id = l.zone_id
        JOIN wms.item it ON it.id = b.item_id LEFT JOIN wms.lot lot ON lot.id = b.lot_id
        WHERE b.warehouse_id = ${w.id} AND b.qty > 0 AND b.status = 'available' AND b.lpn_id IS NULL AND b.serial IS NULL
          AND l.role = 'storage' AND l.archived_at IS NULL
          AND (${i.zoneCode ?? null}::text IS NULL OR z.code = ${i.zoneCode ?? null})
        ORDER BY it.sku, lot.lot_code, b.qty`;
      // Agrupa por artículo + lote + dueño.
      const groups = new Map<string, (typeof rows)[number][]>();
      for (const r of rows) {
        const k = `${r.item_id}|${r.lot_code ?? ''}|${r.owner_id}`;
        groups.set(k, [...(groups.get(k) ?? []), r]);
      }
      const out = [];
      for (const g of groups.values()) {
        if (g.length < 2) continue;
        const target = g.reduce((a, b) => (b.qty > a.qty ? b : a));
        for (const src of g) {
          if (src === target || src.allocated > 0) continue;
          const fill = src.max_units ? (src.location_total / src.max_units) * 100 : null;
          if (fill !== null && fill > i.maxFillPct) continue;
          const room = target.max_units ? target.max_units - target.location_total : Infinity;
          if (room < src.qty) continue;
          out.push({ sku: src.sku, lot_code: src.lot_code, from_location: src.location_code, to_location: target.location_code, qty: src.qty,
            from_fill_pct: fill === null ? null : Math.round(fill) });
          if (out.length >= i.limit) return out;
        }
      }
      return out;
    },
  });

  r.command({
    name: 'inventory.consolidation_task',
    description: m('Crea una tarea de movimiento para consolidar (se confirma en RF como reabasto/movimiento escaneando el destino).'),
    input: z.object({ warehouseCode: code, fromLocationCode: code, toLocationCode: code, sku: code, lotCode: code.optional(), qty: z.coerce.number().positive().optional() }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const from = await locationByCode(ctx.tx, w.id, i.fromLocationCode);
      const to = await locationByCode(ctx.tx, w.id, i.toLocationCode);
      if (from.id === to.id) throw invalid(t('Origen y destino son la misma ubicación.'));
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku);
      const [b] = await ctx.tx<{ lot_id: string | null; owner_id: string; free: number }[]>`
        SELECT b.lot_id, b.owner_id, (b.qty - b.allocated_qty)::float AS free FROM wms.inventory_balance b LEFT JOIN wms.lot lot ON lot.id = b.lot_id
        WHERE b.location_id = ${from.id} AND b.item_id = ${item.id} AND b.status = 'available' AND b.lpn_id IS NULL AND b.qty > 0
          AND (${i.lotCode ?? null}::text IS NULL OR lot.lot_code = ${i.lotCode ?? null})
        ORDER BY b.qty DESC LIMIT 1`;
      if (!b || b.free <= 0) throw conflict(t('No hay {sku} libre en {fromLocationCode}.', { sku: i.sku, fromLocationCode: i.fromLocationCode }));
      const qty = Math.min(i.qty ?? b.free, b.free);
      const [entry] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.task (org_id, warehouse_id, kind, priority, item_id, owner_id, lot_id, from_location_id, to_location_id, qty, payload, created_by)
        VALUES (${ctx.orgId}, ${w.id}, 'move', 60, ${item.id}, ${b.owner_id}, ${b.lot_id}, ${from.id}, ${to.id}, ${qty},
                ${ctx.tx.json({ reason: t('consolidación') })}, ${ctx.actor.id}) RETURNING id`;
      return { taskId: entry!.id, qty };
    },
  });

  // ---------------- Reporte de ajustes ----------------
  r.query({
    name: 'view.adjustments',
    description:
      m('Ajustes y diferencias de conteo con motivo, categoría y valor. Los ajustes revertidos por error se marcan y no cuentan en el neto.'),
    input: z.object({ warehouseCode: code, days: z.number().int().min(1).max(366).default(30), category: z.string().optional() }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      const rows = await ctx.db<{ id: number; category: string; qty: number; signed_qty: number; item_id: string; owner_id: string; corrected: boolean; is_correction: boolean }[]>`
        SELECT m.id, m.created_at, m.movement_type, m.category, m.reason_code, it.sku, lot.lot_code,
               coalesce(fl.code, tl.code) AS location_code, m.qty::float,
               (CASE WHEN m.to_location_id IS NULL THEN -m.qty ELSE m.qty END)::float AS signed_qty,
               m.item_id, m.owner_id, m.note, u.display_name AS created_by_name,
               EXISTS (SELECT 1 FROM wms.inventory_movement c WHERE c.corrects_movement_id = m.id) AS corrected,
               (m.corrects_movement_id IS NOT NULL) AS is_correction
        FROM wms.inventory_movement m JOIN wms.item it ON it.id = m.item_id LEFT JOIN wms.lot lot ON lot.id = m.lot_id
        LEFT JOIN wms.location fl ON fl.id = m.from_location_id LEFT JOIN wms.location tl ON tl.id = m.to_location_id
        LEFT JOIN wms.app_user u ON u.id = m.created_by
        WHERE m.warehouse_id = ${w.id} AND m.created_at > now() - make_interval(days => ${i.days})
          AND (m.movement_type IN ('adjust','count') OR (m.movement_type IN ('correct','void') AND m.category = 'human_error'))
          AND (m.from_location_id IS NULL OR m.to_location_id IS NULL)
          AND (${i.category ?? null}::text IS NULL OR m.category = ${i.category ?? null})
        ORDER BY m.id DESC LIMIT 2000`;
      const costs = new Map<string, number>();
      const lines = [];
      const net: Record<string, { units: number; value: number }> = {};
      for (const r of rows) {
        const k = `${r.item_id}|${r.owner_id}`;
        if (!costs.has(k)) costs.set(k, await unitCost(ctx.db, ctx.orgId, r.item_id, r.owner_id));
        const value = r.signed_qty * costs.get(k)!;
        lines.push({ ...r, value });
        // Lo que se corrigió (y sus correcciones) no es una diferencia real: no entra al neto.
        if (r.corrected || r.is_correction) continue;
        net[r.category] ??= { units: 0, value: 0 };
        net[r.category]!.units += r.signed_qty;
        net[r.category]!.value += value;
      }
      return { lines, netByCategory: net };
    },
  });
}

async function lpnContents(ctx: CommandContext, lpnId: string) {
  return ctx.tx<{ location_id: string; item_id: string; owner_id: string; lot_id: string | null; lot_code: string | null; serial: string | null;
    status: StockStatus; qty: number; allocated_qty: number }[]>`
    SELECT b.location_id, b.item_id, b.owner_id, b.lot_id, lot.lot_code, b.serial, b.status, b.qty::float, b.allocated_qty::float
    FROM wms.inventory_balance b LEFT JOIN wms.lot lot ON lot.id = b.lot_id WHERE b.lpn_id = ${lpnId} AND b.qty > 0`;
}
