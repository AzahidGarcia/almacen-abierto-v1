// Traspasos entre almacenes de la misma organización.
//
// Flujo:
//   1. inventory.transfer_create   orden con sus líneas (artículo, lote, cantidad).
//   2. inventory.transfer_ship     sale del almacén origen a la ubicación de
//                                  TRÁNSITO del origen, en un LPN del traspaso.
//                                  El inventario sigue visible "en tránsito".
//   3. inventory.transfer_receive  destino recibe contra la orden: lo que llega
//                                  sale del tránsito y entra al destino, en buen
//                                  estado o dañado. Si llega de más, es sobrante.
//   4. inventory.transfer_close    lo que no llegó se explica: perdido en tránsito
//                                  (merma) o regresado al origen. Pide aprobación
//                                  si el faltante pasa los umbrales.
// Nada se borra: cada paso son movimientos con referencia al traspaso.
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { conflict, invalid, missing } from '../core/errors.js';
import { applyMovement } from '../core/inventory.js';
import type { CommandContext } from '../core/types.js';
import { itemByCode, locationByCode, ownerByCode, warehouseByCode } from './lookup.js';
import { approvalFor, assertApproverLevel, unitCost } from './inventory-rules.js';
import { triggerCount } from './counts.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);

interface TransferRow {
  id: string;
  number: string;
  from_warehouse_id: string;
  to_warehouse_id: string;
  status: 'open' | 'in_transit' | 'receiving' | 'closed' | 'cancelled';
  transit_location_id: string | null;
  transit_lpn_id: string | null;
}

interface TransferLine {
  id: string;
  line_no: number;
  item_id: string;
  owner_id: string;
  lot_id: string | null;
  sku: string;
  lot_code: string | null;
  qty: number;
  shipped_qty: number;
  received_qty: number;
  damaged_qty: number;
  over_qty: number;
  short_qty: number;
  returned_qty: number;
}

/** Lo que de una línea sigue físicamente en tránsito. */
const inTransit = (l: TransferLine) => l.shipped_qty - l.received_qty - l.damaged_qty - l.short_qty - l.returned_qty;

async function loadTransfer(ctx: CommandContext, id: string, lock = true): Promise<TransferRow> {
  const rows = lock
    ? await ctx.tx<TransferRow[]>`SELECT * FROM wms.transfer_order WHERE id = ${id} AND org_id = ${ctx.orgId} FOR UPDATE`
    : await ctx.tx<TransferRow[]>`SELECT * FROM wms.transfer_order WHERE id = ${id} AND org_id = ${ctx.orgId}`;
  if (!rows[0]) throw missing(t('No encontré el traspaso.'));
  return rows[0];
}

async function loadLines(ctx: CommandContext, transferId: string): Promise<TransferLine[]> {
  return ctx.tx<TransferLine[]>`
    SELECT tl.id, tl.line_no, tl.item_id, tl.owner_id, tl.lot_id, it.sku, lot.lot_code, tl.qty::float, tl.shipped_qty::float,
           tl.received_qty::float, tl.damaged_qty::float, tl.over_qty::float, tl.short_qty::float, tl.returned_qty::float
    FROM wms.transfer_line tl JOIN wms.item it ON it.id = tl.item_id LEFT JOIN wms.lot lot ON lot.id = tl.lot_id
    WHERE tl.transfer_id = ${transferId} ORDER BY tl.line_no FOR UPDATE OF tl`;
}

/** Ubicación virtual de tránsito del almacén (se crea la primera vez). */
async function transitLocation(ctx: CommandContext, warehouseId: string): Promise<string> {
  const [loc] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.location WHERE warehouse_id = ${warehouseId} AND code = 'TRANSITO'`;
  if (loc) return loc.id;
  const [zone] = await ctx.tx<{ id: string }[]>`
    INSERT INTO wms.zone (org_id, warehouse_id, code, name, kind, created_by)
    VALUES (${ctx.orgId}, ${warehouseId}, 'TRANSITO', 'En tránsito a otros almacenes', 'staging', ${ctx.actor.id})
    ON CONFLICT (warehouse_id, code) DO UPDATE SET name = EXCLUDED.name RETURNING id`;
  // Rol "virtual": no se asigna a pedidos ni se usa para reabasto.
  const [created] = await ctx.tx<{ id: string }[]>`
    INSERT INTO wms.location (org_id, warehouse_id, zone_id, code, role, created_by)
    VALUES (${ctx.orgId}, ${warehouseId}, ${zone!.id}, 'TRANSITO', 'virtual', ${ctx.actor.id}) RETURNING id`;
  await ctx.audit('transfer.transit_location', 'location', created!.id, null, { warehouseId });
  return created!.id;
}

async function transferByNumber(ctx: CommandContext, number: string) {
  const [row] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.transfer_order WHERE org_id = ${ctx.orgId} AND number = ${number}`;
  if (!row) throw missing(t('No encontré el traspaso "{number}".', { number }));
  return row.id;
}

export function registerTransfers(r: Registry) {
  r.command({
    name: 'inventory.transfer_create',
    description: m('Crea una orden de traspaso entre dos almacenes de la organización.'),
    input: z.object({
      number: z.string().trim().min(1).max(40), fromWarehouseCode: code, toWarehouseCode: code, note: z.string().trim().max(500).optional(),
      lines: z.array(z.object({ sku: code, qty: z.coerce.number().positive(), lotCode: code.optional(), ownerCode: code.optional() })).min(1).max(500),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.fromWarehouseCode)).id };
    },
    async handler(ctx, i) {
      const from = await warehouseByCode(ctx.tx, ctx.orgId, i.fromWarehouseCode);
      const to = await warehouseByCode(ctx.tx, ctx.orgId, i.toWarehouseCode);
      if (from.id === to.id) throw invalid(t('Origen y destino son el mismo almacén: usa un movimiento.'));
      const [row] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.transfer_order (org_id, number, from_warehouse_id, to_warehouse_id, note, created_by)
        VALUES (${ctx.orgId}, ${i.number}, ${from.id}, ${to.id}, ${i.note ?? null}, ${ctx.actor.id}) RETURNING id`;
      let n = 0;
      for (const l of i.lines) {
        n += 1;
        const owner = l.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, l.ownerCode) : null;
        const item = await itemByCode(ctx.tx, ctx.orgId, l.sku, owner?.id);
        let lotId: string | null = null;
        if (l.lotCode) {
          const [lot] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.lot WHERE item_id = ${item.id} AND lot_code = ${l.lotCode}`;
          if (!lot) throw missing(t('No encontré el lote "{lotCode}" de {sku}.', { lotCode: l.lotCode, sku: item.sku }));
          lotId = lot.id;
        } else if (item.lot_controlled) {
          throw invalid(t('{sku} se controla por lote: indica el lote en la línea {n}.', { sku: item.sku, n }));
        }
        await ctx.tx`INSERT INTO wms.transfer_line (org_id, transfer_id, line_no, item_id, owner_id, lot_id, qty)
                     VALUES (${ctx.orgId}, ${row!.id}, ${n}, ${item.id}, ${item.owner_id}, ${lotId}, ${l.qty * item.factor})`;
      }
      await ctx.audit('inventory.transfer_create', 'transfer_order', row!.id, null, i);
      return { transferId: row!.id, lines: n };
    },
  });

  r.command({
    name: 'inventory.transfer_ship',
    description: m('Envía líneas de un traspaso: el inventario sale de su ubicación en origen y queda en tránsito con el número del traspaso.'),
    input: z.object({
      transferId: z.string().uuid(),
      lines: z.array(z.object({ lineNo: z.number().int().positive(), fromLocationCode: code, qty: z.coerce.number().positive().optional() })).min(1),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await loadTransfer(ctx, i.transferId, false)).from_warehouse_id };
    },
    async handler(ctx, i) {
      const row = await loadTransfer(ctx, i.transferId);
      if (!['open', 'in_transit'].includes(row.status)) throw conflict(t('El traspaso está {status}: ya no se puede enviar más.', { status: row.status }));
      const lines = await loadLines(ctx, row.id);
      const transit = row.transit_location_id ?? (await transitLocation(ctx, row.from_warehouse_id));
      // Un LPN por traspaso: así lo que está en tránsito se distingue por orden.
      const lpnId = row.transit_lpn_id ?? (await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.lpn (org_id, warehouse_id, code) VALUES (${ctx.orgId}, ${row.from_warehouse_id}, ${`TR-${row.number}`})
        ON CONFLICT (warehouse_id, code) DO UPDATE SET code = EXCLUDED.code RETURNING id`)[0]!.id;
      const movements: number[] = [];
      for (const s of i.lines) {
        const line = lines.find((l) => l.line_no === s.lineNo);
        if (!line) throw missing(t('No encontré la línea {lineNo} del traspaso.', { lineNo: s.lineNo }));
        const pending = line.qty - line.shipped_qty;
        const qty = s.qty ?? pending;
        if (pending <= 0) throw conflict(t('La línea {lineNo} ({sku}) ya se envió completa.', { lineNo: s.lineNo, sku: line.sku }));
        if (qty > pending) throw invalid(t('La línea {lineNo} pide {qty} y ya se enviaron {shipped_qty}: no se pueden enviar {qty2}.', { lineNo: s.lineNo, qty: line.qty, shipped_qty: line.shipped_qty, qty2: qty }));
        const loc = await locationByCode(ctx.tx, row.from_warehouse_id, s.fromLocationCode);
        movements.push(await applyMovement(ctx, {
          type: 'move', itemId: line.item_id, ownerId: line.owner_id, lotId: line.lot_id,
          from: { locationId: loc.id }, to: { locationId: transit, lpnId }, qty,
          note: t('Traspaso {number} línea {lineNo}', { number: row.number, lineNo: s.lineNo }), reference: { kind: 'transfer', id: row.id },
        }));
        await ctx.tx`UPDATE wms.transfer_line SET shipped_qty = shipped_qty + ${qty} WHERE id = ${line.id}`;
      }
      await ctx.tx`UPDATE wms.transfer_order SET status = 'in_transit', transit_location_id = ${transit}, transit_lpn_id = ${lpnId},
                   shipped_at = coalesce(shipped_at, now()) WHERE id = ${row.id}`;
      await ctx.audit('inventory.transfer_ship', 'transfer_order', row.id, { status: row.status }, { status: 'in_transit', lines: i.lines });
      await ctx.emit('transfer.shipped', { transferId: row.id, number: row.number });
      return { movementIds: movements };
    },
  });

  r.command({
    name: 'inventory.transfer_receipt_start',
    description: m('Empieza a recibir un traspaso en el almacén destino (pantalla RF: escanea el número del traspaso).'),
    input: z.object({ transferNumber: code }),
    async scope(i, ctx) {
      return { warehouseId: (await loadTransfer(ctx, await transferByNumber(ctx, i.transferNumber), false)).to_warehouse_id };
    },
    async handler(ctx, i) {
      const transfer = await loadTransfer(ctx, await transferByNumber(ctx, i.transferNumber));
      if (transfer.status === 'open') throw conflict(t('El traspaso {number} todavía no se envía.', { number: transfer.number }));
      if (!['in_transit', 'receiving'].includes(transfer.status)) throw conflict(t('El traspaso {number} está {status}.', { number: transfer.number, status: transfer.status }));
      await ctx.tx`UPDATE wms.transfer_order SET status = 'receiving' WHERE id = ${transfer.id}`;
      return { transferId: transfer.id };
    },
  });

  r.command({
    name: 'inventory.transfer_receive',
    description:
      m('Recibe en destino contra el traspaso: lo que llega sale de tránsito y entra a la ubicación indicada, en buen estado o dañado. Si llega más de lo enviado, el excedente entra como sobrante (hallazgo) y se explica al cerrar.'),
    input: z.object({
      transferId: z.string().uuid(), sku: code, qty: z.coerce.number().positive(), toLocationCode: code,
      lotCode: code.optional(), note: z.string().trim().max(500).optional(),
      // En RF se escribe "bueno" o "dañado"; también acepta good/damaged.
      condition: z.preprocess((v) => {
        const row = String(v ?? '').trim().toLowerCase();
        if (!row || ['bueno', 'b', 'good'].includes(row)) return 'good';
        if ([t('dañado'), 'danado', 'd', 'damaged'].includes(row)) return 'damaged';
        return row;
      }, z.enum(['good', 'damaged'])).default('good'),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await loadTransfer(ctx, i.transferId, false)).to_warehouse_id };
    },
    async handler(ctx, i) {
      const row = await loadTransfer(ctx, i.transferId);
      if (!['in_transit', 'receiving'].includes(row.status)) throw conflict(t('El traspaso {number} está {status}: no se puede recibir.', { number: row.number, status: row.status }));
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku);
      const qty = i.qty * item.factor;
      const lines = (await loadLines(ctx, row.id)).filter((l) => l.item_id === item.id && (!i.lotCode || l.lot_code === i.lotCode));
      if (!lines.length) {
        throw conflict(t('{product} no viene en el traspaso {number}. Si llegó de más, recíbelo como hallazgo con inventory.adjust y explícalo al cerrar.', { product: i.lotCode ? t('{sku} lote {lot}', { sku: item.sku, lot: i.lotCode }) : item.sku, number: row.number }));
      }
      if (item.lot_controlled && !i.lotCode && new Set(lines.map((l) => l.lot_id)).size > 1) {
        throw invalid(t('{sku} viene en varios lotes: indica el lote.', { sku: item.sku }));
      }
      const dest = await locationByCode(ctx.tx, row.to_warehouse_id, i.toLocationCode);
      const status = i.condition === 'damaged' ? 'damaged' : 'available';
      let left = qty;
      const movements: number[] = [];
      // Primero contra lo que está en tránsito de cada línea.
      for (const line of lines) {
        const take = Math.min(left, inTransit(line));
        if (take <= 0) continue;
        movements.push(await applyMovement(ctx, {
          type: 'ship', itemId: line.item_id, ownerId: line.owner_id, lotId: line.lot_id,
          from: { locationId: row.transit_location_id!, lpnId: row.transit_lpn_id }, to: null, qty: take,
          note: t('Traspaso {number}: sale de tránsito', { number: row.number }), reference: { kind: 'transfer', id: row.id },
        }));
        movements.push(await applyMovement(ctx, {
          type: 'receive', itemId: line.item_id, ownerId: line.owner_id, lotId: line.lot_id,
          from: null, to: { locationId: dest.id, status }, qty: take,
          note: `${t('Traspaso {number}', { number: row.number })}${i.note ? `: ${i.note}` : ''}`, reference: { kind: 'transfer', id: row.id },
        }));
        if (status === 'damaged') await ctx.tx`UPDATE wms.transfer_line SET damaged_qty = damaged_qty + ${take} WHERE id = ${line.id}`;
        else await ctx.tx`UPDATE wms.transfer_line SET received_qty = received_qty + ${take} WHERE id = ${line.id}`;
        left -= take;
      }
      // Sobrante: llegó más de lo enviado. Entra como hallazgo y queda en la línea.
      let over = 0;
      if (left > 0) {
        const line = lines[0]!;
        over = left;
        movements.push(await applyMovement(ctx, {
          type: 'receive', category: 'found', itemId: line.item_id, ownerId: line.owner_id, lotId: line.lot_id,
          from: null, to: { locationId: dest.id, status }, qty: over, reasonCode: 'SOBRANTE_TRASPASO',
          note: t('Traspaso {number}: llegó {over} de más', { number: row.number, over }), reference: { kind: 'transfer', id: row.id },
        }));
        await ctx.tx`UPDATE wms.transfer_line SET over_qty = over_qty + ${over} WHERE id = ${line.id}`;
        // Un sobrante casi siempre es un error de captura en el origen: se pide contar de dónde salió.
        const origins = await ctx.tx<{ location_id: string }[]>`
          SELECT DISTINCT from_location_id AS location_id FROM wms.inventory_movement
          WHERE reference_kind = 'transfer' AND reference_id = ${row.id} AND item_id = ${line.item_id}
            AND to_location_id = ${row.transit_location_id} AND from_location_id IS NOT NULL`;
        for (const o of origins) {
          await triggerCount(ctx, { warehouseId: row.from_warehouse_id, locationId: o.location_id, event: 'manual', note: t('Sobrante en traspaso {number}', { number: row.number }) });
        }
      }
      await ctx.tx`UPDATE wms.transfer_order SET status = 'receiving' WHERE id = ${row.id}`;
      await ctx.audit('inventory.transfer_receive', 'transfer_order', row.id, null, { ...i, over });
      return { movementIds: movements, overQty: over, warning: over > 0 ? t('Llegaron {over} unidades más de lo enviado: explícalo al cerrar.', { over }) : null };
    },
  });

  r.command({
    name: 'inventory.transfer_close',
    description:
      m('Cierra un traspaso. Lo que siga en tránsito se explica: perdido en tránsito (se registra como merma) o regresado al origen. Un faltante grande pide aprobación. Los sobrantes y daños quedan en el resumen.'),
    input: z.object({
      transferId: z.string().uuid(),
      shortResolution: z.enum(['lost_in_transit', 'return_to_origin']).default('lost_in_transit'),
      returnLocationCode: code.optional(),
      note: z.string().trim().min(5).max(500),
    }),
    destructive: true,
    async scope(i, ctx) {
      return { warehouseId: (await loadTransfer(ctx, i.transferId, false)).to_warehouse_id };
    },
    async needsApproval(i, ctx) {
      if (i.shortResolution !== 'lost_in_transit') return null;
      const check = await lossCheck(ctx, i.transferId);
      return check.needed ? { reason: t('Faltante en tránsito del traspaso ({why})', { why: check.why }), impact: { units: check.units, value: check.value }, warehouseId: check.warehouseId } : null;
    },
    async handler(ctx, i) {
      const row = await loadTransfer(ctx, i.transferId);
      if (row.status === 'closed' || row.status === 'cancelled') throw conflict(t('El traspaso ya está {status}.', { status: row.status }));
      if (row.status === 'open') throw conflict(t('El traspaso no se ha enviado: cancélalo en lugar de cerrarlo.'));
      if (i.shortResolution === 'lost_in_transit' && ctx.approvalId) await assertApproverLevel(ctx, await lossCheck(ctx, row.id));
      const lines = await loadLines(ctx, row.id);
      const returnLoc = i.returnLocationCode ? (await locationByCode(ctx.tx, row.from_warehouse_id, i.returnLocationCode)).id : null;
      if (i.shortResolution === 'return_to_origin' && !returnLoc && lines.some((l) => inTransit(l) > 0)) {
        throw invalid(t('Indica la ubicación del almacén origen donde regresa lo que no llegó.'));
      }
      const summary = [];
      for (const line of lines) {
        const left = inTransit(line);
        if (left > 0) {
          if (i.shortResolution === 'lost_in_transit') {
            await applyMovement(ctx, {
              type: 'adjust', category: 'shrinkage', itemId: line.item_id, ownerId: line.owner_id, lotId: line.lot_id,
              from: { locationId: row.transit_location_id!, lpnId: row.transit_lpn_id }, to: null, qty: left, reasonCode: 'PERDIDA_TRANSITO',
              note: t('Traspaso {number}: {note}', { number: row.number, note: i.note }), reference: { kind: 'transfer', id: row.id },
            });
            await ctx.tx`UPDATE wms.transfer_line SET short_qty = short_qty + ${left} WHERE id = ${line.id}`;
          } else {
            await applyMovement(ctx, {
              type: 'move', itemId: line.item_id, ownerId: line.owner_id, lotId: line.lot_id,
              from: { locationId: row.transit_location_id!, lpnId: row.transit_lpn_id }, to: { locationId: returnLoc! }, qty: left,
              note: t('Traspaso {number} regresa a origen: {note}', { number: row.number, note: i.note }), reference: { kind: 'transfer', id: row.id },
            });
            await ctx.tx`UPDATE wms.transfer_line SET returned_qty = returned_qty + ${left} WHERE id = ${line.id}`;
          }
        }
        summary.push({
          lineNo: line.line_no, sku: line.sku, lotCode: line.lot_code, ordered: line.qty, shipped: line.shipped_qty,
          received: line.received_qty, damaged: line.damaged_qty, over: line.over_qty,
          lost: i.shortResolution === 'lost_in_transit' ? line.short_qty + left : line.short_qty,
          returned: i.shortResolution === 'return_to_origin' ? line.returned_qty + left : line.returned_qty,
          notShipped: line.qty - line.shipped_qty,
        });
      }
      await ctx.tx`UPDATE wms.transfer_order SET status = 'closed', closed_at = now(), close_note = ${i.note} WHERE id = ${row.id}`;
      await ctx.audit('inventory.transfer_close', 'transfer_order', row.id, { status: row.status }, { status: 'closed', summary, note: i.note });
      await ctx.emit('transfer.closed', { transferId: row.id, number: row.number });
      return { summary };
    },
  });

  r.command({
    name: 'inventory.transfer_cancel',
    description: m('Cancela un traspaso que todavía no se envía.'),
    input: z.object({ transferId: z.string().uuid(), reason: z.string().trim().min(5).max(500) }),
    async scope(i, ctx) {
      return { warehouseId: (await loadTransfer(ctx, i.transferId, false)).from_warehouse_id };
    },
    async handler(ctx, i) {
      const transfer = await loadTransfer(ctx, i.transferId);
      if (transfer.status !== 'open') throw conflict(t('Solo se cancela un traspaso que no se ha enviado; si ya salió, ciérralo explicando las diferencias.'));
      await ctx.tx`UPDATE wms.transfer_order SET status = 'cancelled', close_note = ${i.reason}, closed_at = now() WHERE id = ${transfer.id}`;
      await ctx.audit('inventory.transfer_cancel', 'transfer_order', transfer.id, { status: 'open' }, { status: 'cancelled', reason: i.reason });
      return { transferId: transfer.id };
    },
  });

  // ---------------- Consultas ----------------
  r.query({
    name: 'view.transfers',
    description: m('Traspasos donde el almacén es origen o destino, con unidades enviadas, recibidas y en tránsito.'),
    input: z.object({ warehouseCode: code.optional(), status: z.string().optional() }),
    async handler(ctx, i) {
      const w = i.warehouseCode ? await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode) : null;
      return ctx.db`
        SELECT t.id, t.number, fw.code AS from_warehouse, tw.code AS to_warehouse, t.status, t.created_at, t.shipped_at, t.closed_at,
               sum(l.qty)::float AS qty, sum(l.shipped_qty)::float AS shipped, sum(l.received_qty)::float AS received,
               sum(l.damaged_qty)::float AS damaged, sum(l.over_qty)::float AS over,
               sum(l.shipped_qty - l.received_qty - l.damaged_qty - l.short_qty - l.returned_qty)::float AS in_transit,
               sum(l.short_qty)::float AS lost, sum(l.returned_qty)::float AS returned
        FROM wms.transfer_order t JOIN wms.warehouse fw ON fw.id = t.from_warehouse_id JOIN wms.warehouse tw ON tw.id = t.to_warehouse_id
        JOIN wms.transfer_line l ON l.transfer_id = t.id
        WHERE t.org_id = ${ctx.orgId}
          AND (${w?.id ?? null}::uuid IS NULL OR t.from_warehouse_id = ${w?.id ?? null} OR t.to_warehouse_id = ${w?.id ?? null})
          AND (${i.status ?? null}::text IS NULL OR t.status = ${i.status ?? null})
        GROUP BY t.id, fw.code, tw.code ORDER BY t.created_at DESC LIMIT 500`;
    },
  });

  r.query({
    name: 'view.transfer',
    description: m('Detalle de un traspaso por línea.'),
    input: z.object({ transferId: z.string().uuid().optional(), number: z.string().optional() }),
    async handler(ctx, i) {
      const [row] = await ctx.db<{ id: string }[]>`SELECT id FROM wms.transfer_order WHERE org_id = ${ctx.orgId}
        AND (id = ${i.transferId ?? null} OR number = ${i.number ?? null})`;
      if (!row) throw missing(t('No encontré el traspaso.'));
      return ctx.db`
        SELECT l.line_no, it.sku, it.description, lot.lot_code, l.qty::float, l.shipped_qty::float, l.received_qty::float, l.damaged_qty::float,
               l.over_qty::float, l.short_qty::float, l.returned_qty::float,
               (l.shipped_qty - l.received_qty - l.damaged_qty - l.short_qty - l.returned_qty)::float AS in_transit
        FROM wms.transfer_line l JOIN wms.item it ON it.id = l.item_id LEFT JOIN wms.lot lot ON lot.id = l.lot_id
        WHERE l.transfer_id = ${row.id} ORDER BY l.line_no`;
    },
  });
}

/** Unidades y valor que se darían por perdidos al cerrar un traspaso. */
async function lossCheck(ctx: CommandContext, transferId: string) {
  const t = await loadTransfer(ctx, transferId, false);
  const lines = await ctx.tx<TransferLine[]>`
    SELECT item_id, owner_id, shipped_qty::float, received_qty::float, damaged_qty::float, short_qty::float, returned_qty::float
    FROM wms.transfer_line WHERE transfer_id = ${transferId}`;
  let units = 0, value = 0;
  for (const l of lines) {
    const left = inTransit(l);
    if (left <= 0) continue;
    units += left;
    value += left * (await unitCost(ctx.tx, ctx.orgId, l.item_id, l.owner_id));
  }
  const check = await approvalFor(ctx.tx, ctx.orgId, { warehouseId: t.to_warehouse_id, units, value });
  return { ...check, warehouseId: t.to_warehouse_id };
}
