// Módulo de inventario: mover, ajustar, cambiar estado, retener lotes y
// CORREGIR errores humanos sin que cuenten como faltante.
//
// registerInventory (lo llama modules/index.ts) registra inventory.move,
// inventory.adjust, inventory.change_status, movement.correct, lot.hold,
// lot.release y sus consultas. Todo cambio de saldo pasa por applyMovement
// (core/inventory.ts). Otros módulos reusan resolveStock y reverseMovement.
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { ADJUST_APPROVAL_UNITS, CORRECTION_WINDOW_HOURS, resolveSetting } from '../core/config.js';
import { conflict, forbidden, invalid, missing } from '../core/errors.js';
import { applyMovement, type MovementInput, type StockStatus } from '../core/inventory.js';
import { moverRapido } from '../core/mover-rapido.js';
import type { CommandContext } from '../core/types.js';
import { ensureLot, itemByCode, locationByCode, ownerByCode, warehouseByCode, warehouseForCommand } from './lookup.js';
import { placeHold, registerInventoryControl, releaseHold } from './inventory-control.js';
import {
  approvalFor, assertApproverLevel, findReason, RELEASE_BY_OTHER_PERSON, resolveAdjustCategory, unitCost,
} from './inventory-rules.js';
import { registerTransfers } from './transfers.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);
// 'inspection' (en inspección de calidad) se agregó en la migración 070.
const status = z.enum(['available', 'quarantine', 'damaged', 'hold', 'inspection']);
const qty = z.coerce.number().positive();

/** Nombre en español de cada estado de inventario, para los mensajes. */
export const STATUS_LABEL: Record<string, string> = {
  available: m('disponible'), quarantine: m('cuarentena'), damaged: m('dañado'), hold: m('retenido'), inspection: m('en inspección'),
};

/** Unidades y valor de un ajuste para decidir si necesita aprobación. */
async function adjustApproval(ctx: CommandContext, i: { warehouseCode: string; sku: string; delta: number; reasonCode: string; ownerCode?: string }) {
  const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
  const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : null;
  const item = await itemByCode(ctx.tx, ctx.orgId, i.sku, owner?.id);
  const units = Math.abs(i.delta) * item.factor;
  const cost = await unitCost(ctx.tx, ctx.orgId, item.id, item.owner_id);
  const reason = await findReason(ctx.tx, ctx.orgId, w.id, i.reasonCode);
  return approvalFor(ctx.tx, ctx.orgId, {
    warehouseId: w.id, itemId: item.id, units, value: units * cost,
    forced: reason?.requires_approval ? t('el motivo {code} siempre requiere aprobación', { code: reason.code }) : null,
  });
}

/** Resuelve artículo, lote y dueño a partir de lo escaneado. */
export async function resolveStock(ctx: CommandContext, i: { sku: string; lotCode?: string; ownerCode?: string; expiryDate?: string }, createLot = false) {
  const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : null;
  const item = await itemByCode(ctx.tx, ctx.orgId, i.sku, owner?.id);
  let lotId: string | null = null;
  if (i.lotCode) {
    if (createLot) {
      lotId = (await ensureLot(ctx.tx, ctx.orgId, item.id, i.lotCode, i.expiryDate)).id;
    } else {
      const [lot] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.lot WHERE item_id = ${item.id} AND lot_code = ${i.lotCode}`;
      if (!lot) throw missing(t('No encontré el lote "{lotCode}" del artículo {sku}.', { lotCode: i.lotCode, sku: item.sku }));
      lotId = lot.id;
    }
  }
  return { item, lotId, ownerId: item.owner_id };
}

export interface MovementRow {
  id: number;
  warehouse_id: string;
  movement_type: string;
  category: string;
  item_id: string;
  owner_id: string;
  lot_id: string | null;
  serial: string | null;
  from_location_id: string | null;
  from_lpn_id: string | null;
  from_status: StockStatus | null;
  to_location_id: string | null;
  to_lpn_id: string | null;
  to_status: StockStatus | null;
  qty: number;
  created_by: string | null;
  created_at: Date;
  corrects_movement_id: number | null;
  reference_kind: string | null;
  reference_id: string | null;
}

export async function loadMovement(ctx: CommandContext, id: number): Promise<MovementRow> {
  const [m] = await ctx.tx<MovementRow[]>`SELECT * FROM wms.inventory_movement WHERE id = ${id} AND org_id = ${ctx.orgId}`;
  if (!m) throw missing(t('No encontré el movimiento {id}.', { id }));
  return m;
}

/** Genera el movimiento inverso de otro (de destino a origen). */
export async function reverseMovement(ctx: CommandContext, m: MovementRow, reason: string, type: 'correct' | 'void' = 'correct') {
  try {
    return await applyMovement(ctx, {
      type, category: 'human_error', itemId: m.item_id, ownerId: m.owner_id, lotId: m.lot_id, serial: m.serial,
      from: m.to_location_id ? { locationId: m.to_location_id, lpnId: m.to_lpn_id, status: m.to_status ?? 'available' } : null,
      to: m.from_location_id ? { locationId: m.from_location_id, lpnId: m.from_lpn_id, status: m.from_status ?? 'available' } : null,
      qty: m.qty, reasonCode: 'human_error', note: reason, correctsMovementId: m.id,
      reference: m.reference_kind && m.reference_id ? { kind: m.reference_kind, id: m.reference_id } : null,
      skipLotCheck: true,
    });
  } catch (err) {
    // Si ya no hay saldo para revertir, mostramos qué movimientos posteriores lo consumieron.
    if ((err as { code?: string }).code === 'conflict' && m.to_location_id) {
      const later = await ctx.tx<{ id: number; movement_type: string; qty: number; created_at: Date }[]>`
        SELECT id, movement_type, qty, created_at FROM wms.inventory_movement
        WHERE from_location_id = ${m.to_location_id} AND item_id = ${m.item_id}
          AND lot_id IS NOT DISTINCT FROM ${m.lot_id} AND id > ${m.id}
        ORDER BY id LIMIT 20`;
      throw conflict(
        t('No se puede revertir completo: parte de ese inventario ya se usó en {n} movimiento(s) posteriores. Revisa la cadena y corrige primero esos movimientos, o registra un ajuste con categoría error humano.', { n: later.length }),
        { laterMovements: later },
      );
    }
    throw err;
  }
}

export function registerInventory(r: Registry) {
  // Retenciones, motivos, cambios administrativos (inventory-control.ts) y traspasos (transfers.ts).
  registerInventoryControl(r);
  registerTransfers(r);

  r.command({
    name: 'inventory.move',
    description: m('Mueve inventario de una ubicación a otra dentro del mismo almacén.'),
    input: z.object({
      warehouseCode: code, fromLocationCode: code, toLocationCode: code, sku: code, qty,
      lotCode: code.optional(), serial: code.optional(), ownerCode: code.optional(),
      status: status.default('available'), note: z.string().max(500).optional(),
    }),
    // Es el comando más usado en piso (RF): el almacén se consulta una sola vez
    // para scope() y el handler, y origen y destino se piden juntos.
    async scope(i, ctx) {
      return { warehouseId: (await warehouseForCommand(ctx, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseForCommand(ctx, i.warehouseCode);
      // Camino rápido: el caso común en una sola llamada a la base (core/mover-rapido.ts,
      // migración 200). Si no es el caso común, no escribió nada y se sigue aquí abajo.
      const rapido = await moverRapido(ctx, w.id, i);
      if (rapido) return rapido;
      // El artículo se pide junto con las ubicaciones, pero su error (si lo hay)
      // se reporta después, en el mismo orden de siempre. El catch vacío solo
      // evita el aviso de promesa sin atender cuando falla una ubicación antes.
      const stock = resolveStock(ctx, i);
      stock.catch(() => {});
      const [from, to] = await Promise.all([
        locationByCode(ctx.tx, w.id, i.fromLocationCode),
        locationByCode(ctx.tx, w.id, i.toLocationCode),
      ]);
      if (from.id === to.id) throw invalid(t('Origen y destino son la misma ubicación.'));
      const s = await stock;
      const units = i.qty * s.item.factor;
      const id = await applyMovement(ctx, {
        type: 'move', itemId: s.item.id, ownerId: s.ownerId, lotId: s.lotId, serial: i.serial ?? null,
        from: { locationId: from.id, status: i.status as StockStatus }, to: { locationId: to.id, status: i.status as StockStatus }, qty: units, note: i.note,
      });
      return { movementId: id, qty: units };
    },
  });

  r.command({
    name: 'inventory.adjust',
    description:
      m('Ajusta inventario por una diferencia física real (merma, daño, hallazgo). El motivo puede venir del catálogo (que dice su categoría y si requiere aprobación). Para errores de captura usa movement.correct.'),
    input: z.object({
      warehouseCode: code, locationCode: code, sku: code, delta: z.coerce.number().refine((n) => n !== 0, m('No puede ser cero')),
      // Opcional si el motivo está en el catálogo: ahí ya viene la categoría.
      category: z.enum(['shrinkage', 'damage', 'found', 'human_error']).optional(),
      reasonCode: z.string().trim().min(2).max(40), note: z.string().trim().max(500).optional(),
      lotCode: code.optional(), expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      serial: code.optional(), ownerCode: code.optional(), status: status.default('available'),
    }),
    destructive: true,
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async needsApproval(i, ctx) {
      const check = await adjustApproval(ctx, i);
      if (!check.needed) return null;
      return {
        reason: t('Ajuste de {delta} unidades de {sku} en {locationCode} ({why})', { delta: i.delta, sku: i.sku, locationCode: i.locationCode, why: check.why }),
        impact: { delta: i.delta, value: check.value, level: check.high ? 2 : 1 }, warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id,
      };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const loc = await locationByCode(ctx.tx, w.id, i.locationCode);
      const { category, reason } = await resolveAdjustCategory(ctx.tx, ctx.orgId, w.id, i.reasonCode, i.delta, i.category);
      if (i.delta > 0 && category === 'shrinkage') throw invalid(t('Una merma resta inventario: usa un número negativo.'));
      if (i.delta < 0 && category === 'found') throw invalid(t('Un hallazgo suma inventario: usa un número positivo.'));
      // Nivel 2: quien aprobó debe tener el permiso de montos altos.
      if (ctx.approvalId) await assertApproverLevel(ctx, await adjustApproval(ctx, i));
      const s = await resolveStock(ctx, i, i.delta > 0);
      const ownerId = s.ownerId;
      const side = { locationId: loc.id, status: i.status as StockStatus };
      const id = await applyMovement(ctx, {
        type: 'adjust', category, itemId: s.item.id, ownerId, lotId: s.lotId, serial: i.serial ?? null,
        // Si se escaneó el código de una caja, delta viene en cajas: se convierte a piezas con el factor.
        from: i.delta < 0 ? side : null, to: i.delta > 0 ? side : null, qty: Math.abs(i.delta) * s.item.factor,
        reasonCode: reason?.code ?? i.reasonCode, note: i.note,
      });
      await ctx.audit('inventory.adjust', 'inventory_movement', String(id), null, { ...i, category, units: Math.abs(i.delta) * s.item.factor });
      return { movementId: id, category, units: Math.abs(i.delta) * s.item.factor };
    },
  });

  r.command({
    name: 'inventory.change_status',
    description:
      m('Cambia el estado de inventario en su lugar (disponible, cuarentena, dañado, retenido, en inspección) con motivo. Regresar a disponible lo hace otra persona distinta a quien lo bloqueó.'),
    input: z.object({
      warehouseCode: code, locationCode: code, sku: code, qty, from: status, to: status,
      lotCode: code.optional(), serial: code.optional(), reason: z.string().trim().min(3),
      reasonCode: z.string().trim().min(2).max(40).optional(),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      if (i.from === i.to) throw invalid(t('El estado de origen y destino son iguales.'));
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const loc = await locationByCode(ctx.tx, w.id, i.locationCode);
      const s = await resolveStock(ctx, i);
      // Liberar (de un estado bloqueado a disponible): cuatro ojos.
      if (i.to === 'available' && (await resolveSetting<boolean>(ctx.tx, ctx.orgId, RELEASE_BY_OTHER_PERSON.key, { warehouseId: w.id })).value) {
        const [last] = await ctx.tx<{ created_by: string | null }[]>`
          SELECT created_by FROM wms.inventory_movement
          WHERE to_location_id = ${loc.id} AND item_id = ${s.item.id} AND lot_id IS NOT DISTINCT FROM ${s.lotId}
            AND to_status = ${i.from} AND movement_type = 'status'
          ORDER BY id DESC LIMIT 1`;
        if (last?.created_by && last.created_by === ctx.actor.id) {
          throw forbidden(t('Tú pusiste este inventario en {from}: lo tiene que liberar otra persona.', { from: t(STATUS_LABEL[i.from]!) }));
        }
      }
      const id = await applyMovement(ctx, {
        type: 'status', itemId: s.item.id, ownerId: s.ownerId, lotId: s.lotId, serial: i.serial ?? null,
        from: { locationId: loc.id, status: i.from as StockStatus }, to: { locationId: loc.id, status: i.to as StockStatus },
        qty: i.qty * s.item.factor, note: i.reason, reasonCode: i.reasonCode ?? null,
      });
      await ctx.audit('inventory.change_status', 'inventory_movement', String(id), { status: i.from }, { status: i.to, reason: i.reason });
      return { movementId: id };
    },
  });

  r.command({
    name: 'movement.correct',
    description:
      m('Corrige un error de captura: revierte el movimiento original y, si se indica, registra el correcto. Se reporta como error humano, no como faltante. Fuera de la ventana de corrección o sobre el umbral pide aprobación.'),
    input: z.object({
      movementId: z.coerce.number().int().positive(),
      reason: z.string().trim().min(5),
      // Si viene, se registra el movimiento correcto después de revertir.
      replacement: z.object({
        qty: qty.optional(),
        sku: code.optional(),
        lotCode: code.optional(),
        expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        toLocationCode: code.optional(),
        fromLocationCode: code.optional(),
      }).optional(),
    }),
    destructive: true,
    async scope(i, ctx) {
      const m = await loadMovement(ctx, i.movementId);
      return { warehouseId: m.warehouse_id, ownerId: m.owner_id };
    },
    async needsApproval(i, ctx) {
      const m = await loadMovement(ctx, i.movementId);
      const windowHours = (await resolveSetting<number>(ctx.tx, ctx.orgId, CORRECTION_WINDOW_HOURS.key, { warehouseId: m.warehouse_id })).value;
      const threshold = (await resolveSetting<number>(ctx.tx, ctx.orgId, ADJUST_APPROVAL_UNITS.key, { warehouseId: m.warehouse_id, itemId: m.item_id })).value;
      const ageHours = (Date.now() - new Date(m.created_at).getTime()) / 3_600_000;
      const ownMovement = m.created_by === ctx.actor.id;
      if (ownMovement && ageHours <= windowHours && m.qty <= threshold) return null;
      const why = !ownMovement ? t('lo capturó otra persona') : ageHours > windowHours ? t('pasaron más de {windowHours} h', { windowHours }) : t('supera {threshold} unidades', { threshold });
      return { reason: t('Corregir el movimiento {id} ({why})', { id: m.id, why }), impact: { movementId: m.id, qty: m.qty }, warehouseId: m.warehouse_id };
    },
    async handler(ctx, i) {
      const m = await loadMovement(ctx, i.movementId);
      if (m.movement_type === 'correct' || m.movement_type === 'void') throw invalid(t('Ese movimiento ya es una corrección; corrige el original.'));
      const [already] = await ctx.tx`SELECT id FROM wms.inventory_movement WHERE corrects_movement_id = ${m.id} LIMIT 1`;
      if (already) throw conflict(t('El movimiento {id} ya fue corregido.', { id: m.id }));

      const reversalId = await reverseMovement(ctx, m, i.reason);
      let replacementId: number | null = null;
      if (i.replacement) {
        const rep = i.replacement;
        let itemId = m.item_id, lotId = m.lot_id, ownerId = m.owner_id;
        if (rep.sku || rep.lotCode) {
          const [cur] = await ctx.tx<{ sku: string }[]>`SELECT sku FROM wms.item WHERE id = ${m.item_id}`;
          const s = await resolveStock(ctx, { sku: rep.sku ?? cur!.sku, lotCode: rep.lotCode, expiryDate: rep.expiryDate }, true);
          itemId = s.item.id; ownerId = s.ownerId; lotId = s.lotId ?? (rep.sku ? null : m.lot_id);
        }
        const [wh] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.warehouse WHERE id = ${m.warehouse_id}`;
        const toLoc = rep.toLocationCode ? (await locationByCode(ctx.tx, wh!.id, rep.toLocationCode)).id : m.to_location_id;
        const fromLoc = rep.fromLocationCode ? (await locationByCode(ctx.tx, wh!.id, rep.fromLocationCode)).id : m.from_location_id;
        const mv: MovementInput = {
          type: m.movement_type as MovementInput['type'], category: 'human_error', itemId, ownerId, lotId, serial: m.serial,
          from: fromLoc ? { locationId: fromLoc, lpnId: m.from_lpn_id, status: m.from_status ?? 'available' } : null,
          to: toLoc ? { locationId: toLoc, lpnId: m.to_lpn_id, status: m.to_status ?? 'available' } : null,
          qty: rep.qty ?? m.qty, note: t('Reemplazo de {id}: {reason}', { id: m.id, reason: i.reason }), correctsMovementId: m.id,
          reference: m.reference_kind && m.reference_id ? { kind: m.reference_kind, id: m.reference_id } : null,
        };
        replacementId = await applyMovement(ctx, mv);
      }
      await ctx.audit('movement.correct', 'inventory_movement', String(m.id), { qty: m.qty }, { reversalId, replacementId, reason: i.reason });
      await ctx.emit('inventory.corrected', { movementId: m.id, reversalId, replacementId });
      return { correctedMovementId: m.id, reversalId, replacementId };
    },
  });

  r.command({
    name: 'lot.hold',
    description: m('Retiene un lote (por ejemplo un retiro sanitario): deja de asignarse a pedidos. Es una retención de tipo lote.'),
    input: z.object({ sku: code, lotCode: code, reason: z.string().trim().min(5), reasonCode: z.string().trim().min(2).max(40).default('RETIRO') }),
    async handler(ctx, i) {
      const res = await placeHold(ctx, { kind: 'lot', sku: i.sku, lotCode: i.lotCode, reason: i.reason, reasonCode: i.reasonCode });
      await ctx.emit('lot.held', { holdId: res.holdId, sku: i.sku, lotCode: i.lotCode });
      return res;
    },
  });

  r.command({
    name: 'lot.release',
    description: m('Libera un lote retenido (todas sus retenciones activas). Lo libera otra persona distinta a quien lo retuvo.'),
    input: z.object({ sku: code, lotCode: code, note: z.string().trim().min(3) }),
    async handler(ctx, i) {
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku);
      const [lot] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.lot WHERE item_id = ${item.id} AND lot_code = ${i.lotCode}`;
      if (!lot) throw missing(t('No encontré el lote "{lotCode}".', { lotCode: i.lotCode }));
      const holds = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.inventory_hold WHERE lot_id = ${lot.id} AND released_at IS NULL`;
      for (const h of holds) await releaseHold(ctx, h.id, i.note);
      // Lotes retenidos antes de que existieran las retenciones: solo se desmarcan.
      if (!holds.length) await ctx.tx`UPDATE wms.lot SET on_hold = false, hold_reason = NULL WHERE id = ${lot.id}`;
      await ctx.audit('lot.release', 'lot', lot.id, null, i);
      return { lotId: lot.id, holdsReleased: holds.length };
    },
  });

  // ---------------- Consultas ----------------
  r.query({
    name: 'view.inventory',
    description: m('Saldos de inventario con filtros.'),
    input: z.object({
      warehouseCode: code.optional(), sku: z.string().optional(), locationCode: z.string().optional(), lotCode: z.string().optional(),
      status: status.optional(), ownerCode: z.string().optional(), limit: z.number().int().max(5000).default(500), offset: z.number().int().default(0),
    }),
    async handler(ctx, i) {
      const s = ctx.actor.scope;
      return ctx.db`
        SELECT w.code AS warehouse_code, l.code AS location_code, z.code AS zone_code, it.sku, it.description, o.code AS owner_code,
               lot.lot_code, lot.expiry_date, lot.on_hold, b.serial, b.status, b.qty::float, b.allocated_qty::float,
               (b.qty - b.allocated_qty)::float AS free_qty, it.base_uom, lpn.code AS lpn_code,
               -- retenido por lote, artículo, dueño o ubicación (no se asigna aunque su estado sea disponible)
               wms.stock_on_hold(b.item_id, b.owner_id, b.lot_id, b.location_id) AS held, b.updated_at
        FROM wms.inventory_balance b LEFT JOIN wms.lpn lpn ON lpn.id = b.lpn_id
        JOIN wms.warehouse w ON w.id = b.warehouse_id JOIN wms.location l ON l.id = b.location_id
        JOIN wms.zone z ON z.id = l.zone_id JOIN wms.item it ON it.id = b.item_id JOIN wms.owner o ON o.id = b.owner_id
        LEFT JOIN wms.lot lot ON lot.id = b.lot_id
        WHERE b.org_id = ${ctx.orgId} AND b.qty > 0
          AND (${s.allWarehouses} OR b.warehouse_id = ANY(${s.warehouseIds}))
          AND (${s.allOwners} OR b.owner_id = ANY(${s.ownerIds}))
          AND (${i.warehouseCode ?? null}::text IS NULL OR w.code = ${i.warehouseCode ?? null})
          AND (${i.sku ?? null}::text IS NULL OR it.sku = ${i.sku ?? null})
          AND (${i.locationCode ?? null}::text IS NULL OR l.code = ${i.locationCode ?? null})
          AND (${i.lotCode ?? null}::text IS NULL OR lot.lot_code = ${i.lotCode ?? null})
          AND (${i.status ?? null}::text IS NULL OR b.status = ${i.status ?? null})
          AND (${i.ownerCode ?? null}::text IS NULL OR o.code = ${i.ownerCode ?? null})
        ORDER BY w.code, l.pick_sequence, l.code, it.sku LIMIT ${i.limit} OFFSET ${i.offset}`;
    },
  });

  r.query({
    name: 'view.movements',
    description: m('Libro de movimientos, con las correcciones ligadas a su original.'),
    input: z.object({
      warehouseCode: code.optional(), sku: z.string().optional(), category: z.string().optional(), type: z.string().optional(),
      referenceId: z.string().uuid().optional(), movementId: z.number().int().optional(), limit: z.number().int().max(2000).default(200),
    }),
    async handler(ctx, i) {
      const s = ctx.actor.scope;
      return ctx.db`
        SELECT m.id, m.created_at, m.movement_type, m.category, it.sku, lot.lot_code, m.serial, m.qty::float,
               fl.code AS from_location, m.from_status, tl.code AS to_location, m.to_status, m.reason_code, m.note,
               m.corrects_movement_id, m.reference_kind, m.reference_id, u.display_name AS created_by_name, w.code AS warehouse_code,
               (SELECT array_agg(c.id) FROM wms.inventory_movement c WHERE c.corrects_movement_id = m.id) AS corrected_by
        FROM wms.inventory_movement m
        JOIN wms.item it ON it.id = m.item_id JOIN wms.warehouse w ON w.id = m.warehouse_id
        LEFT JOIN wms.lot lot ON lot.id = m.lot_id
        LEFT JOIN wms.location fl ON fl.id = m.from_location_id LEFT JOIN wms.location tl ON tl.id = m.to_location_id
        LEFT JOIN wms.app_user u ON u.id = m.created_by
        WHERE m.org_id = ${ctx.orgId}
          AND (${s.allWarehouses} OR m.warehouse_id = ANY(${s.warehouseIds}))
          AND (${i.warehouseCode ?? null}::text IS NULL OR w.code = ${i.warehouseCode ?? null})
          AND (${i.sku ?? null}::text IS NULL OR it.sku = ${i.sku ?? null})
          AND (${i.category ?? null}::text IS NULL OR m.category = ${i.category ?? null})
          AND (${i.type ?? null}::text IS NULL OR m.movement_type = ${i.type ?? null})
          AND (${i.referenceId ?? null}::uuid IS NULL OR m.reference_id = ${i.referenceId ?? null})
          AND (${i.movementId ?? null}::bigint IS NULL OR m.id = ${i.movementId ?? null} OR m.corrects_movement_id = ${i.movementId ?? null})
        ORDER BY m.id DESC LIMIT ${i.limit}`;
    },
  });

  r.query({
    name: 'view.lookup',
    description: m('Dice qué es un código escaneado: ubicación, artículo, lote o LPN.'),
    input: z.object({ warehouseCode: code, code }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      const [loc] = await ctx.db`SELECT id, code, role FROM wms.location WHERE warehouse_id = ${w.id} AND code = ${i.code} AND archived_at IS NULL`;
      if (loc) {
        const stock = await ctx.db`SELECT it.sku, it.description, lot.lot_code, b.status, b.qty::float FROM wms.inventory_balance b
          JOIN wms.item it ON it.id = b.item_id LEFT JOIN wms.lot lot ON lot.id = b.lot_id WHERE b.location_id = ${loc.id} AND b.qty > 0`;
        return { type: 'location', location: loc, stock };
      }
      try {
        const item = await itemByCode(ctx.db, ctx.orgId, i.code);
        const stock = await ctx.db`SELECT l.code AS location, lot.lot_code, b.status, b.qty::float FROM wms.inventory_balance b
          JOIN wms.location l ON l.id = b.location_id LEFT JOIN wms.lot lot ON lot.id = b.lot_id
          WHERE b.item_id = ${item.id} AND b.warehouse_id = ${w.id} AND b.qty > 0 ORDER BY l.pick_sequence`;
        return { type: 'item', item, stock };
      } catch {
        // no es artículo; seguimos buscando
      }
      const [lpn] = await ctx.db`SELECT id, code FROM wms.lpn WHERE warehouse_id = ${w.id} AND code = ${i.code}`;
      if (lpn) return { type: 'lpn', lpn };
      return { type: 'unknown' };
    },
  });
}
