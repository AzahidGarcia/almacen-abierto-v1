// Las variantes de "mover" que compara el prototipo, todas desde Node:
//
//   (a) bus        el comando de siempre: bus.execute('inventory.move'). ~12 viajes.
//   (a2) cliente   la misma lógica del camino rápido que el binario de Rust,
//                  escrita en TypeScript: 2 viajes a la base. Sirve de control
//                  para separar "menos viajes" de "otro lenguaje".
//   (c) funcion    una sola llamada a wms_proto.mover() (PL/pgSQL): 1 viaje.
//
// (a2) y (c) solo atienden el caso común. Si algo se sale de lo común, o
// falla cualquier cosa, se deshace y se ejecuta (a), que da el resultado o
// el mensaje de error de siempre. Así el estado final es el mismo.
import { randomUUID } from 'node:crypto';
import type { Sql } from '../../apps/server/src/db/client.js';
import type { Services } from '../../apps/server/src/modules/index.js';
import type { Actor } from '../../apps/server/src/core/types.js';
import { assertPermission } from '../../apps/server/src/core/authz.js';
import { parseInput } from '../../apps/server/src/core/bus.js';
import type { Move } from './comun.js';

export interface Salida { result: unknown; rapido: boolean; motivo?: string }

/** (a) El comando normal. */
export async function moverBus(services: Services, actor: Actor, input: Move): Promise<Salida> {
  const out = await services.bus.execute(actor, 'inventory.move', input);
  if (out.status !== 'done') throw new Error(`inventory.move quedó ${out.status}`);
  return { result: out.result, rapido: false };
}

/**
 * Lo que el bus revisa en memoria antes de ir a la base: entrada válida,
 * permiso y que nadie haya extendido el comando (capas local o plugin).
 * Devuelve la entrada validada o null si hay que usar el camino normal.
 */
export function revisarEnMemoria(services: Services, actor: Actor, raw: Move): Record<string, unknown> | null {
  const entry = services.registry.getCommand('inventory.move')!;
  if (entry.extensions.length) return null;
  const input = parseInput(entry.definition.input, raw) as Record<string, unknown>;
  assertPermission(actor, 'inventory.move');
  if (input.lotCode || input.serial || input.ownerCode) return null;
  return input;
}

/** Alcance del actor como arreglos para SQL: null = todo. */
export function alcance(actor: Actor) {
  return {
    warehouses: actor.scope.allWarehouses ? null : actor.scope.warehouseIds,
    owners: actor.scope.allOwners ? null : actor.scope.ownerIds,
  };
}

/** Hechos que devuelve wms_proto.hechos_mover(). */
export interface Hechos {
  warehouse_id: string | null; warehouse_archived: boolean | null;
  item_count: number; item_id: string | null; owner_id: string | null; lot_controlled: boolean | null; serial_controlled: boolean | null;
  hazard_class: string | null; item_controlled: boolean | null; item_temperature: string | null;
  from_id: string | null; from_archived: boolean | null;
  to_id: string | null; to_archived: boolean | null; to_role: string | null; to_temperature: string | null; to_floor_height: boolean | null;
  to_max_units: number | null; to_physical_limits: boolean | null; to_rack_loaded: boolean;
  to_mixed_items: boolean | null; to_mixed_lots: boolean | null; to_mixed_owners: boolean | null; to_mixed_expiry: boolean | null;
  active_locks: number; to_divided: boolean; to_slot_conflict: boolean;
  to_content_qty: number; to_other_items: boolean; to_other_owners: boolean; to_same_item: boolean; to_same_item_lots: boolean;
  org_rules: boolean; org_group_rules: boolean; org_owner_codes: boolean;
}

/**
 * Motivo para usar el camino normal, o null si el caso es simple.
 * Es la misma lista que wms_proto.motivo_camino_normal() y que el Rust.
 */
export function motivoCaminoNormal(h: Hechos, qty: number, scope: { warehouses: string[] | null; owners: string[] | null }): string | null {
  const storageLike = ['storage', 'pick', 'quarantine', 'returns'].includes(h.to_role ?? '');
  if (!h.warehouse_id || h.warehouse_archived) return 'almacén';
  if (scope.warehouses && !scope.warehouses.includes(h.warehouse_id)) return 'alcance de almacén';
  if (h.item_count !== 1) return 'artículo no encontrado por SKU o repetido';
  if (h.lot_controlled || h.serial_controlled) return 'lote o serie';
  if (h.hazard_class || h.item_controlled) return 'peligroso o controlado';
  if (scope.owners && !scope.owners.includes(h.owner_id!)) return 'alcance de dueño';
  if (!h.from_id || !h.to_id || h.from_archived || h.to_archived) return 'ubicación';
  if (h.from_id === h.to_id) return 'misma ubicación';
  if (h.active_locks > 0) return 'bloqueo';
  if (storageLike && h.item_temperature !== h.to_temperature) return 'temperatura';
  if (storageLike && h.to_floor_height) return 'altura';
  if (h.to_physical_limits || h.to_rack_loaded) return 'capacidad física';
  if (h.to_divided || h.to_slot_conflict) return 'compartimentos o slot';
  if (!h.to_mixed_items && h.to_other_items) return 'mezcla de artículos';
  if (!h.to_mixed_lots && h.to_same_item_lots) return 'mezcla de lotes';
  if (!h.to_mixed_owners && h.to_other_owners) return 'mezcla de dueños';
  if ((!h.to_mixed_expiry || h.to_role === 'pick') && h.to_same_item) return 'mezcla de caducidades';
  if (h.to_max_units != null && h.to_content_qty + qty > h.to_max_units) return 'capacidad en unidades';
  if (h.org_rules || h.org_group_rules || h.org_owner_codes) return 'reglas de la organización';
  return null;
}

/**
 * Ejecuta el comando normal y anota por qué se usó (también en el error, si
 * el comando falla), para que la prueba de paridad pueda mostrarlo.
 */
export async function caminoNormal(services: Services, actor: Actor, raw: Move, motivo?: string): Promise<Salida> {
  try {
    return { ...(await moverBus(services, actor, raw)), motivo };
  } catch (err) {
    if (err && typeof err === 'object') Object.assign(err, { motivo });
    throw err;
  }
}

/** Error interno: el caso no es simple y se usa el camino normal. */
class CaminoNormal extends Error {}

/**
 * (a2) Camino rápido en TypeScript, 2 viajes:
 *   viaje 1: BEGIN, organización, usuario, bitácora, hechos y saldo de origen (FOR UPDATE)
 *   viaje 2: escrituras y COMMIT
 */
export async function moverCliente(sql: Sql, services: Services, actor: Actor, raw: Move): Promise<Salida> {
  const input = revisarEnMemoria(services, actor, raw);
  if (!input) return caminoNormal(services, actor, raw, 'entrada');
  const qty = input.qty as number;
  const status = input.status as string;
  const c = await sql.reserve();
  try {
    // Viaje 1: todo se manda junto (execute) y se espera al final.
    const q = [
      c`BEGIN`.execute(),
      c`SELECT set_config('wms.org_id', ${actor.orgId}, true)`.execute(),
      c<{ frozen_at: Date | null; archived_at: Date | null }[]>`SELECT frozen_at, archived_at FROM wms.app_user WHERE id = ${actor.id}`.execute(),
      c<{ id: string }[]>`
        INSERT INTO wms.command_log (org_id, command_name, layer, idempotency_key, actor_kind, actor_id, proposed_by_ai, payload)
        VALUES (${actor.orgId}, 'inventory.move', 'core', ${randomUUID()}, ${actor.kind}, ${actor.id}, false, ${c.json(input as never)})
        ON CONFLICT (org_id, idempotency_key) DO NOTHING RETURNING id`.execute(),
      c<Hechos[]>`SELECT * FROM wms_proto.hechos_mover(${actor.orgId}, ${input.warehouseCode as string}, ${input.sku as string},
                    ${input.fromLocationCode as string}, ${input.toLocationCode as string})`.execute(),
      c<{ id: string; qty: number; allocated_qty: number }[]>`
        SELECT b.id, b.qty::float8 AS qty, b.allocated_qty::float8 AS allocated_qty
        FROM wms.inventory_balance b
        JOIN wms.item i ON i.id = b.item_id AND i.owner_id = b.owner_id
        JOIN wms.location l ON l.id = b.location_id
        JOIN wms.warehouse w ON w.id = l.warehouse_id
        WHERE w.org_id = ${actor.orgId} AND w.code = ${input.warehouseCode as string} AND l.code = ${input.fromLocationCode as string}
          AND i.org_id = ${actor.orgId} AND i.sku = ${input.sku as string} AND i.archived_at IS NULL
          AND b.lot_id IS NULL AND b.serial IS NULL AND b.lpn_id IS NULL AND b.status = ${status}
        FOR UPDATE OF b`.execute(),
    ];
    const [, , user, log, hechos, bal] = (await Promise.all(q)) as unknown as [
      unknown, unknown, { frozen_at: Date | null; archived_at: Date | null }[], { id: string }[], Hechos[], { id: string; qty: number; allocated_qty: number }[]];
    const u = user[0];
    if (actor.kind === 'user' && (!u || u.frozen_at || u.archived_at)) throw new CaminoNormal('usuario');
    if (!log[0]) throw new CaminoNormal('llave repetida');
    const why = motivoCaminoNormal(hechos[0]!, qty, alcance(actor));
    if (why) throw new CaminoNormal(why);
    const b = bal[0];
    if (!b || bal.length > 1 || b.qty - b.allocated_qty < qty) throw new CaminoNormal('saldo');
    const h = hechos[0]!;
    const logId = log[0].id;

    // Viaje 2: escrituras en el orden de applyMovement y del bus, y COMMIT.
    const w = [
      c`UPDATE wms.inventory_balance SET qty = qty - (${qty}::float8)::numeric, allocated_qty = allocated_qty - 0, updated_at = now()
        WHERE id = ${b.id}`.execute(),
      c`INSERT INTO wms.inventory_balance (org_id, warehouse_id, location_id, item_id, owner_id, lot_id, serial, lpn_id, status, qty)
        VALUES (${actor.orgId}, ${h.warehouse_id}, ${h.to_id}, ${h.item_id}, ${h.owner_id}, NULL, NULL, NULL, ${status}, (${qty}::float8)::numeric)
        ON CONFLICT (location_id, item_id, owner_id, lot_id, serial, lpn_id, status)
        DO UPDATE SET qty = wms.inventory_balance.qty + EXCLUDED.qty, updated_at = now()`.execute(),
      c<{ id: number }[]>`
        INSERT INTO wms.inventory_movement (org_id, warehouse_id, movement_type, category, item_id, owner_id, lot_id, serial,
          from_location_id, from_lpn_id, from_status, to_location_id, to_lpn_id, to_status, qty, reason_code, note, command_log_id, created_by)
        VALUES (${actor.orgId}, ${h.warehouse_id}, 'move', 'operational', ${h.item_id}, ${h.owner_id}, NULL, NULL,
          ${h.from_id}, NULL, ${status}, ${h.to_id}, NULL, ${status}, (${qty}::float8)::numeric, NULL, ${(input.note as string) ?? null}, ${logId}, ${actor.id})
        RETURNING id`.execute(),
      // currval: el id del movimiento recién creado en esta misma conexión.
      c`INSERT INTO wms.outbox_event (org_id, event_type, payload, command_log_id)
        VALUES (${actor.orgId}, 'inventory.moved', jsonb_build_object(
          'movementId', currval(pg_get_serial_sequence('wms.inventory_movement', 'id')), 'type', 'move', 'category', 'operational',
          'itemId', ${h.item_id}::uuid, 'qty', ${qty}::float8, 'from', ${h.from_id}::uuid, 'to', ${h.to_id}::uuid,
          'warehouseId', ${h.warehouse_id}::uuid), ${logId})`.execute(),
      c`UPDATE wms.command_log SET status = 'done', finished_at = now(),
          result = jsonb_build_object('movementId', currval(pg_get_serial_sequence('wms.inventory_movement', 'id')), 'qty', ${qty}::float8)
        WHERE id = ${logId}`.execute(),
      c`COMMIT`.execute(),
    ];
    const [, , mv] = (await Promise.all(w)) as unknown as [unknown, unknown, { id: number }[]];
    return { result: { movementId: mv[0]!.id, qty }, rapido: true };
  } catch (err) {
    await c`ROLLBACK`.catch(() => {});
    const motivo = err instanceof CaminoNormal ? err.message : `error: ${(err as Error).message}`;
    return caminoNormal(services, actor, raw, motivo);
  } finally {
    c.release();
  }
}

/** (c) Una sola llamada a la función PL/pgSQL. */
export async function moverFuncion(sql: Sql, services: Services, actor: Actor, raw: Move): Promise<Salida> {
  const input = revisarEnMemoria(services, actor, raw);
  if (!input) return caminoNormal(services, actor, raw, 'entrada');
  const s = alcance(actor);
  try {
    const [r] = await sql<{ out: { result: unknown } }[]>`
      SELECT wms_proto.mover(${actor.orgId}, ${actor.kind}, ${actor.id}, ${randomUUID()}, ${sql.json(input as never)},
                             ${s.warehouses}::uuid[], ${s.owners}::uuid[]) AS out`;
    return { result: r!.out.result, rapido: true };
  } catch (err) {
    const e = err as { code?: string; message: string };
    const motivo = e.code === 'P0F01' ? e.message : `error: ${e.message}`;
    return caminoNormal(services, actor, raw, motivo);
  }
}
