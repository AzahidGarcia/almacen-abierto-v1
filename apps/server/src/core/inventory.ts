// Movimientos de inventario.
//
// Regla de oro: el saldo NUNCA se edita directo. Cada cambio es un movimiento
// inmutable (de una ubicación a otra, o de/para "fuera del almacén") y el
// saldo se actualiza en la misma transacción. Así cualquier saldo se puede
// explicar sumando sus movimientos.
import type { Tx } from '../db/client.js';
import { conflict, invalid, missing } from './errors.js';
import {
  activeLocks, assertCatchWeight, assertInboundShelfLife, assertLocksAllow, destinationViolation,
  LOCATION_COLUMNS, type ItemFull, type LocationFull,
} from './location-rules.js';
import type { CommandContext } from './types.js';
import { assertLocationAcceptsOwner, assertOwnerInScope } from './owner-scope.js';
import { applyLocationRules, preloadRules, pushWarning } from './custom-rules.js';
import { settleDestinationViolation } from './safety-exceptions.js';
import { assertLpnAccepts } from './lpn.js';
import { t } from '../idiomas/index.js';

export type MovementType =
  | 'receive' | 'putaway' | 'move' | 'pick' | 'ship' | 'adjust' | 'correct'
  | 'count' | 'status' | 'import' | 'return' | 'replenish' | 'void'
  // Kits, destrucción y devolución a proveedor (modules/vas.ts y modules/returns.ts).
  | 'kit_consume' | 'kit_produce' | 'dispose' | 'rtv';

export type MovementCategory =
  | 'operational' | 'shrinkage' | 'damage' | 'found' | 'human_error' | 'count_variance' | 'import';

export type StockStatus = 'available' | 'quarantine' | 'damaged' | 'hold';

export interface Side {
  locationId: string;
  lpnId?: string | null;
  status?: StockStatus;
}

export interface MovementInput {
  type: MovementType;
  category?: MovementCategory;
  itemId: string;
  ownerId?: string;           // por defecto el dueño del artículo
  lotId?: string | null;
  serial?: string | null;
  from?: Side | null;         // null = entra desde fuera del almacén
  to?: Side | null;           // null = sale del almacén
  qty: number;
  reasonCode?: string | null;
  note?: string | null;
  reference?: { kind: string; id: string } | null;
  correctsMovementId?: number | null;
  /** Al surtir: descuenta también lo asignado en el origen. */
  consumeAllocated?: boolean;
  /** Para movimientos que no deben exigir lote (correcciones de datos viejos). */
  skipLotCheck?: boolean;
  /** Peso real en kg de lo que se mueve (artículos de peso variable). */
  actualWeightKg?: number | null;
}

// El artículo y la ubicación se leen completos porque las reglas de
// ubicación (core/location-rules.ts) usan sus atributos físicos.
type ItemRow = ItemFull;
type LocationRow = LocationFull;

export async function getItem(tx: Tx, orgId: string, itemId: string): Promise<ItemRow> {
  const [item] = await tx<ItemRow[]>`
    SELECT id, sku, owner_id, base_uom, lot_controlled, serial_controlled, archived_at, weight_kg, length_cm, width_cm, height_cm,
           temperature_class, hazard_class, controlled, catch_weight
    FROM wms.item WHERE id = ${itemId} AND org_id = ${orgId}`;
  if (!item) throw missing(t('No encontré el artículo.'));
  return item;
}

export async function getLocation(tx: Tx, orgId: string, locationId: string): Promise<LocationRow> {
  return mustExist(await findLocation(tx, orgId, locationId));
}

/** Como getLocation, pero devuelve undefined si no existe (quien llama decide cuándo fallar). */
async function findLocation(tx: Tx, orgId: string, locationId: string): Promise<LocationRow | undefined> {
  const [loc] = await tx<LocationRow[]>`
    SELECT ${tx(LOCATION_COLUMNS)} FROM wms.location WHERE id = ${locationId} AND org_id = ${orgId}`;
  return loc;
}

function mustExist(loc: LocationRow | undefined): LocationRow {
  if (!loc) throw missing(t('No encontré la ubicación.'));
  return loc;
}

/** Registra un movimiento y actualiza los saldos. Devuelve el id del movimiento. */
export async function applyMovement(ctx: CommandContext, mv: MovementInput): Promise<number> {
  const { tx, orgId } = ctx;
  if (!(mv.qty > 0)) throw invalid(t('La cantidad debe ser mayor a cero.'));
  if (!mv.from && !mv.to) throw invalid(t('Un movimiento necesita origen o destino.'));

  // Artículo, origen, destino y bloqueos de esas ubicaciones en una sola ida y
  // vuelta a la base: las consultas se mandan juntas y Postgres las ejecuta en
  // orden. Las validaciones de abajo siguen en el mismo orden de siempre.
  const lockedIds = [mv.from?.locationId, mv.to?.locationId].filter((x): x is string => !!x);
  const [item, fromRow, toRow, locks] = await Promise.all([
    getItem(tx, orgId, mv.itemId),
    mv.from ? findLocation(tx, orgId, mv.from.locationId) : null,
    mv.to ? findLocation(tx, orgId, mv.to.locationId) : null,
    activeLocks(tx, lockedIds),
  ]);
  const ownerId = mv.ownerId ?? item.owner_id;
  const lotId = mv.lotId ?? null;
  const serial = mv.serial ?? null;

  // Reglas de control por artículo.
  if (item.lot_controlled && !lotId && !mv.skipLotCheck) throw invalid(t('Este artículo se controla por lote: indica el lote.'));
  if (item.serial_controlled) {
    if (!serial) throw invalid(t('Este artículo se controla por número de serie: indica la serie.'));
    if (mv.qty !== 1) throw invalid(t('Con número de serie, cada movimiento es de una pieza.'));
  }
  if (lotId) {
    const [lot] = await tx<{ item_id: string }[]>`SELECT item_id FROM wms.lot WHERE id = ${lotId} AND org_id = ${orgId}`;
    if (!lot || lot.item_id !== mv.itemId) throw invalid(t('El lote no corresponde al artículo.'));
  }

  let warehouseId: string | null = null;
  const fromLoc = fromRow === null ? null : mustExist(fromRow);
  const toLoc = toRow === null ? null : mustExist(toRow);
  if (toLoc?.archived_at) throw invalid(t('La ubicación {code} está archivada.', { code: toLoc.code }));
  if (fromLoc && toLoc && fromLoc.warehouse_id !== toLoc.warehouse_id) {
    throw invalid(t('Origen y destino están en almacenes distintos; usa un traspaso.'));
  }
  warehouseId = (fromLoc ?? toLoc)!.warehouse_id;
  // Alcance por dueño: nadie mueve inventario de un dueño fuera de su alcance
  // (inquilinos de una plaza, clientes de un 3PL), y el local de un dueño no
  // recibe inventario de otro. Ver core/owner-scope.ts.
  assertOwnerInScope(ctx.actor, ownerId, warehouseId);

  if (toLoc && toLoc.id !== fromLoc?.id) await assertLocationAcceptsOwner(tx, orgId, toLoc, ownerId);

  // Bloqueos de ubicación (entrada, salida, ambas o congelada), ya leídos arriba.
  await assertLocksAllow(tx, { type: mv.type, from: fromLoc, to: toLoc, locks });
  // Peso variable: el peso real capturado debe estar dentro de la tolerancia.
  await assertCatchWeight(tx, orgId, { item, type: mv.type, qty: mv.qty, actualWeightKg: mv.actualWeightKg, warehouseId, ownerId });
  // Vida útil mínima al recibir.
  if (mv.type === 'receive' && lotId) await assertInboundShelfLife(tx, orgId, { lotId, itemId: mv.itemId, warehouseId, ownerId });

  const fromStatus = mv.from ? (mv.from.status ?? 'available') : null;
  const toStatus = mv.to ? (mv.to.status ?? 'available') : null;

  // 1) Origen: bloquea la fila de saldo y descuenta.
  let takeFromBalance: Promise<unknown> | null = null;
  if (mv.from) {
    const [bal] = await tx<{ id: string; qty: number; allocated_qty: number }[]>`
      SELECT id, qty, allocated_qty FROM wms.inventory_balance
      WHERE location_id = ${mv.from.locationId} AND item_id = ${mv.itemId} AND owner_id = ${ownerId}
        AND lot_id IS NOT DISTINCT FROM ${lotId} AND serial IS NOT DISTINCT FROM ${serial}
        AND lpn_id IS NOT DISTINCT FROM ${mv.from.lpnId ?? null} AND status = ${fromStatus}
      FOR UPDATE`;
    const free = bal ? (mv.consumeAllocated ? bal.qty : bal.qty - bal.allocated_qty) : 0;
    if (!bal || free < mv.qty) {
      throw conflict(t('No hay saldo suficiente en {code}: disponible {free}, se pidieron {qty}.', { code: fromLoc!.code, free, qty: mv.qty }), {
        locationId: mv.from.locationId, available: free, requested: mv.qty,
      });
    }
    const allocDelta = mv.consumeAllocated ? Math.min(mv.qty, bal.allocated_qty) : 0;
    // El descuento se manda ya (execute) pero se espera en el paso 2, para que
    // viaje junto con las consultas del destino. Postgres lo ejecuta antes que
    // ellas, así que las reglas del destino ven el origen ya descontado, igual
    // que siempre (importa, por ejemplo, para la carga del rack).
    takeFromBalance = tx`UPDATE wms.inventory_balance
             SET qty = qty - ${mv.qty}, allocated_qty = allocated_qty - ${allocDelta}, updated_at = now()
             WHERE id = ${bal.id}`.execute();
  }

  // 2) Destino: reglas de ubicación (compatibilidad, slot, mezclas, capacidad) y suma.
  //    Un cambio de estado en la misma ubicación no cambia lo que hay físicamente.
  let addToBalance: Promise<unknown> | null = null;
  if (mv.to && toLoc) {
    if (mv.from?.locationId !== toLoc.id) {
      // Las consultas del destino y de las reglas propias se mandan junto con
      // el descuento del origen (una ida y vuelta). Los errores se revisan en
      // el orden de siempre: primero el descuento, luego el destino.
      preloadRules(tx, orgId);
      // Los avisos de las normas de seguridad (datos faltantes) van en la respuesta del comando.
      const onWarning = (m: string) => pushWarning(tx, m);
      const destination = destinationViolation(tx, orgId, { loc: toLoc, item, ownerId, lotId, qty: mv.qty, movementType: mv.type, onWarning });
      destination.catch(() => {}); // evita el aviso de promesa sin atender; el error sale en el await de abajo
      await takeFromBalance;
      const v = await destination;
      // Rechazo: usa una excepción autorizada si es norma de política, o lanza el error
      // con la ubicación que sí sirve (core/safety-exceptions.ts).
      if (v) await settleDestinationViolation(ctx, { violation: v, loc: toLoc, item, ownerId, lotId, qty: mv.qty, status: toStatus, movementType: mv.type, onWarning });
      await applyLocationRules(ctx, { type: mv.type, itemId: mv.itemId, ownerId, lotId, qty: mv.qty, toLocationId: toLoc.id, fromLocationId: fromLoc?.id ?? null, status: toStatus, warehouseId }); // reglas propias (core/custom-rules.ts)
    }
    await takeFromBalance; // cambio de estado en la misma ubicación
    // Meter mercancía a un LPN desde fuera de él: estado, una sola ubicación y mezclas (core/lpn.ts).
    // Cuando el LPN completo se mueve (mismo LPN en origen y destino) no aplica.
    if (mv.to.lpnId && mv.to.lpnId !== (mv.from?.lpnId ?? null)) {
      await assertLpnAccepts(tx, orgId, { lpnId: mv.to.lpnId, locationId: toLoc.id, locationCode: toLoc.code, itemId: mv.itemId, ownerId, lotId, warehouseId });
    }
    addToBalance = tx`
      INSERT INTO wms.inventory_balance (org_id, warehouse_id, location_id, item_id, owner_id, lot_id, serial, lpn_id, status, qty)
      VALUES (${orgId}, ${warehouseId}, ${mv.to.locationId}, ${mv.itemId}, ${ownerId}, ${lotId}, ${serial},
              ${mv.to.lpnId ?? null}, ${toStatus}, ${mv.qty})
      ON CONFLICT (location_id, item_id, owner_id, lot_id, serial, lpn_id, status)
      DO UPDATE SET qty = wms.inventory_balance.qty + EXCLUDED.qty, updated_at = now()`;
    if (item.serial_controlled && serial) {
      // Con serie hay que sumar primero y revisar antes de registrar el movimiento.
      await addToBalance;
      addToBalance = null;
      // Una serie solo puede existir una vez en todo el almacén.
      const [dup] = await tx<{ n: number }[]>`
        SELECT count(*)::int AS n FROM wms.inventory_balance
        WHERE item_id = ${mv.itemId} AND serial = ${serial} AND qty > 0 AND warehouse_id = ${warehouseId}`;
      if ((dup?.n ?? 0) > 1) throw conflict(t('La serie {serial} ya existe en el almacén.', { serial }));
    }
  }

  await takeFromBalance; // salidas sin destino
  // 3) El movimiento, inmutable (en la misma ida y vuelta que la suma al destino).
  //    La suma se creó arriba sin esperarla: una consulta de postgres.js corre
  //    hasta que se espera, y Promise.all la manda antes que el movimiento.
  const [, [row]] = await Promise.all([addToBalance, tx<{ id: number }[]>`
    INSERT INTO wms.inventory_movement (
      org_id, warehouse_id, movement_type, category, item_id, owner_id, lot_id, serial,
      from_location_id, from_lpn_id, from_status, to_location_id, to_lpn_id, to_status,
      qty, reason_code, note, corrects_movement_id, reference_kind, reference_id,
      command_log_id, import_batch_id, source_message_id, created_by, actual_weight_kg)
    VALUES (
      ${orgId}, ${warehouseId}, ${mv.type}, ${mv.category ?? 'operational'}, ${mv.itemId}, ${ownerId}, ${lotId}, ${serial},
      ${mv.from?.locationId ?? null}, ${mv.from?.lpnId ?? null}, ${fromStatus},
      ${mv.to?.locationId ?? null}, ${mv.to?.lpnId ?? null}, ${toStatus},
      ${mv.qty}, ${mv.reasonCode ?? null}, ${mv.note ?? null}, ${mv.correctsMovementId ?? null},
      ${mv.reference?.kind ?? null}, ${mv.reference?.id ?? null},
      ${ctx.commandLogId}, ${ctx.importBatchId ?? null}, ${ctx.sourceMessageId ?? null}, ${ctx.actor.id}, ${mv.actualWeightKg ?? null})
    RETURNING id`]);

  await ctx.emit('inventory.moved', {
    movementId: row!.id, type: mv.type, category: mv.category ?? 'operational', itemId: mv.itemId,
    qty: mv.qty, from: mv.from?.locationId ?? null, to: mv.to?.locationId ?? null, warehouseId,
  });
  return row!.id;
}

/**
 * Reserva saldo para un pedido sin moverlo (allocated_qty).
 * Devuelve false si ya no alcanza (otro pedido lo tomó).
 */
export async function reserve(tx: Tx, balanceId: string, qty: number): Promise<boolean> {
  const rows = await tx`
    UPDATE wms.inventory_balance SET allocated_qty = allocated_qty + ${qty}, updated_at = now()
    WHERE id = ${balanceId} AND qty - allocated_qty >= ${qty}
    RETURNING id`;
  return rows.length === 1;
}

export async function release(tx: Tx, balanceId: string, qty: number): Promise<void> {
  await tx`UPDATE wms.inventory_balance SET allocated_qty = greatest(allocated_qty - ${qty}, 0), updated_at = now()
           WHERE id = ${balanceId}`;
}
