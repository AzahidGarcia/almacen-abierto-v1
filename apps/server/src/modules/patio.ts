// Patio: todo lo que pasa entre la caseta y la puerta de andén.
//
//  - Configuración: áreas de patio con cajones y puertas de andén (dirección,
//    refrigerada, bloqueada).
//  - Caseta: entrada con o sin cita, revisión de sello y horario; salida solo
//    con sello y carga cerrada (o vacío).
//  - Movimientos: tareas para el patiero (cajón ↔ puerta), con puerta sugerida
//    y confirmación por escaneo.
//  - Tiempos: estancia (dwell), detención contra el tiempo libre del
//    transportista y alertas (no llegó, equipo equivocado en la puerta, etc.).
//
// El enlace con la carga del camión es por texto: el módulo de cargas avisa
// con yard.load_update (número de carga y si está abierta o cerrada) y la
// salida lo revisa. Así los dos módulos no dependen uno del otro.
import { z } from 'zod';
import { defineSetting, resolveSetting } from '../core/config.js';
import { conflict, invalid, missing } from '../core/errors.js';
import type { Registry } from '../core/registry.js';
import type { CommandContext } from '../core/types.js';
import type { Db } from '../db/client.js';
import { locationByCode, warehouseByCode } from './lookup.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);
const number = z.string().trim().min(1).max(40);
const reason = z.string().trim().min(3).max(300);

// ---------------------------------------------------------------------
// Ajustes (multinivel: organización o almacén)
// ---------------------------------------------------------------------

export const APPT_EARLY_MIN = defineSetting({
  key: 'yard.appointment_early_minutes',
  label: m('Tolerancia de llegada temprana (minutos)'),
  description: m('Cuántos minutos antes de su cita puede llegar un camión sin que cuente como fuera de horario.'),
  default: 60,
  schema: z.number().int().min(0).max(24 * 60),
  scopes: ['org', 'warehouse'],
});

export const APPT_LATE_MIN = defineSetting({
  key: 'yard.appointment_late_minutes',
  label: m('Tolerancia de llegada tarde (minutos)'),
  description: m('Cuántos minutos después de su cita puede llegar un camión. Pasado eso cuenta como tarde y, si no llegó, como no se presentó.'),
  default: 30,
  schema: z.number().int().min(0).max(24 * 60),
  scopes: ['org', 'warehouse'],
});

const action = z.enum(['allow', 'wait', 'reject']);
export const OFF_WINDOW_ACTION = defineSetting({
  key: 'yard.off_window_action',
  label: m('Llegada fuera de horario o de otro día'),
  description: m('Qué hacer si el camión llega fuera de la tolerancia de su cita: allow = entra normal, wait = entra a espera hasta que lo liberen, reject = no entra.'),
  default: 'wait' as 'allow' | 'wait' | 'reject',
  schema: action,
  scopes: ['org', 'warehouse'],
});

export const WALK_IN_ACTION = defineSetting({
  key: 'yard.walk_in_action',
  label: m('Llegada sin cita'),
  description: m('Qué hacer con un camión que llega sin cita: allow = entra normal, wait = entra a espera hasta que lo liberen, reject = no entra.'),
  default: 'wait' as 'allow' | 'wait' | 'reject',
  schema: action,
  scopes: ['org', 'warehouse'],
});

export const REQUIRE_SEAL_LOADED = defineSetting({
  key: 'yard.require_seal_when_loaded',
  label: m('Exigir sello a lo que llega cargado'),
  description: m('Si está activo, un remolque o contenedor que llega cargado y sin sello queda retenido hasta revisarlo.'),
  default: true,
  schema: z.boolean(),
  scopes: ['org', 'warehouse'],
});

export const ALLOW_UNPLANNED_MOVES = defineSetting({
  key: 'yard.allow_unplanned_moves',
  label: m('Permitir movimientos sin tarea'),
  description: m('Si está activo, el patiero puede mover un remolque aunque no haya una tarea; queda registrado igual.'),
  default: true,
  schema: z.boolean(),
  scopes: ['org', 'warehouse'],
});

export const CLOSE_APPT_ON_CHECKOUT = defineSetting({
  key: 'yard.close_appointment_on_checkout',
  label: m('Cerrar la cita al salir'),
  description: m('Si está activo, la salida cierra la cita como terminada. Si no, la cita debe cerrarse antes y la salida se rechaza.'),
  default: false,
  schema: z.boolean(),
  scopes: ['org', 'warehouse'],
});

export const DWELL_ALERT_HOURS = defineSetting({
  key: 'yard.dwell_alert_hours',
  label: m('Alerta de estancia larga (horas)'),
  description: m('Equipo que lleva más de estas horas dentro del patio aparece en alertas.'),
  default: 48,
  schema: z.number().min(0),
  scopes: ['org', 'warehouse'],
});

export const DETENTION_FREE_HOURS = defineSetting({
  key: 'yard.detention_free_hours',
  label: m('Tiempo libre antes de detención (horas)'),
  description: m('Horas que el transportista da sin cobrar; pasado eso corre la detención. Se cuenta desde la llegada o desde la cita si llegó antes.'),
  default: 2,
  schema: z.number().min(0),
  scopes: ['org', 'warehouse'],
});

export const DETENTION_BY_CARRIER = defineSetting<Record<string, number>>({
  key: 'yard.detention_free_hours_by_carrier',
  label: m('Tiempo libre por transportista (horas)'),
  description: m('Excepciones al tiempo libre por código de transportista, por ejemplo {"TRANS1": 4}.'),
  default: {},
  schema: z.record(z.string(), z.number().min(0)),
  scopes: ['org', 'warehouse'],
});

async function setting<T>(db: Db, orgId: string, key: string, warehouseId: string): Promise<T> {
  return (await resolveSetting<T>(db, orgId, key, { warehouseId })).value;
}

// ---------------------------------------------------------------------
// Búsquedas y utilidades
// ---------------------------------------------------------------------

export interface Door {
  id: string; location_id: string; code: string; direction: 'inbound' | 'outbound' | 'both';
  refrigerated: boolean; blocked_at: Date | null; blocked_reason: string | null;
}
export interface Slot { id: string; code: string; area_kind: string; refrigerated: boolean; archived_at: Date | null }
export interface Equipment {
  id: string; warehouse_id: string; kind: string; carrier_id: string | null; carrier_code: string | null; number: string;
  load_state: 'loaded' | 'empty'; refrigerated: boolean; status: string; hold_reason: string | null; appointment_id: string | null;
  seal_current: string | null; load_reference: string | null; load_status: string; slot_id: string | null; door_id: string | null;
  slot_code: string | null; door_code: string | null; arrived_at: Date;
}

async function doorByCode(db: Db, warehouseId: string, doorCode: string): Promise<Door | null> {
  const [d] = await db<Door[]>`
    SELECT d.id, d.location_id, l.code, d.direction, d.refrigerated, d.blocked_at, d.blocked_reason
    FROM wms.dock_door d JOIN wms.location l ON l.id = d.location_id
    WHERE d.warehouse_id = ${warehouseId} AND l.code = ${doorCode} AND d.archived_at IS NULL`;
  return d ?? null;
}

async function slotByCode(db: Db, warehouseId: string, slotCode: string): Promise<Slot | null> {
  const [s] = await db<Slot[]>`
    SELECT s.id, s.code, a.kind AS area_kind, s.refrigerated, s.archived_at
    FROM wms.yard_slot s JOIN wms.yard_area a ON a.id = s.area_id
    WHERE s.warehouse_id = ${warehouseId} AND s.code = ${slotCode}`;
  return s ?? null;
}

/** Un código escaneado en el patio puede ser un cajón o una puerta. */
async function placeByCode(db: Db, warehouseId: string, placeCode: string) {
  const door = await doorByCode(db, warehouseId, placeCode);
  if (door) return { kind: 'door' as const, door, slot: null, code: door.code };
  const slot = await slotByCode(db, warehouseId, placeCode);
  if (slot) {
    if (slot.archived_at) throw invalid(t('El cajón {code} está archivado.', { code: slot.code }));
    return { kind: 'slot' as const, door: null, slot, code: slot.code };
  }
  throw missing(t('No encontré el cajón o la puerta "{placeCode}" en el patio.', { placeCode }));
}

const equipmentSelect = (db: Db) => db`
  SELECT e.id, e.warehouse_id, e.kind, e.carrier_id, p.code AS carrier_code, e.number, e.load_state, e.refrigerated, e.status,
         e.hold_reason, e.appointment_id, e.seal_current, e.load_reference, e.load_status, e.slot_id, e.door_id,
         s.code AS slot_code, dl.code AS door_code, e.arrived_at
  FROM wms.yard_equipment e LEFT JOIN wms.partner p ON p.id = e.carrier_id
  LEFT JOIN wms.yard_slot s ON s.id = e.slot_id
  LEFT JOIN wms.dock_door d ON d.id = e.door_id LEFT JOIN wms.location dl ON dl.id = d.location_id`;

/** Equipo dentro del patio por número (y transportista si el número se repite). */
export async function findEquipment(ctx: CommandContext, warehouseId: string, num: string, carrierCode?: string, lock = true): Promise<Equipment> {
  const rows = await ctx.tx<Equipment[]>`${equipmentSelect(ctx.tx)}
    WHERE e.org_id = ${ctx.orgId} AND e.warehouse_id = ${warehouseId} AND e.departed_at IS NULL AND upper(e.number) = upper(${num})
      AND (${carrierCode ?? null}::text IS NULL OR p.code = ${carrierCode ?? null})`;
  if (!rows.length) throw missing(carrierCode ? t('No encontré el equipo "{number}" de {carrier} dentro del patio.', { number: num, carrier: carrierCode }) : t('No encontré el equipo "{number}" dentro del patio.', { number: num }));
  if (rows.length > 1) throw invalid(t('Hay {n} equipos con el número {number} ({carriers}): indica el transportista.', { n: rows.length, number: num, carriers: rows.map((r) => r.carrier_code ?? t('sin transportista')).join(', ') }));
  if (lock) await ctx.tx`SELECT id FROM wms.yard_equipment WHERE id = ${rows[0]!.id} FOR UPDATE`;
  return rows[0]!;
}

const placeOf = (e: { slot_code: string | null; door_code: string | null }) => e.door_code ?? e.slot_code ?? 'caseta';
/** El mismo lugar para mostrarlo: "caseta" se traduce; los códigos no. */
const lugar = (code: string) => (code === 'caseta' ? t('caseta') : code);
const label = (e: { number: string; carrier_code: string | null }) => `${e.number}${e.carrier_code ? ` (${e.carrier_code})` : ''}`;

async function logEvent(ctx: CommandContext, e: { id: string; warehouse_id: string }, kind: string, from: string | null, to: string | null, details: Record<string, unknown> = {}) {
  await ctx.tx`INSERT INTO wms.yard_event (org_id, warehouse_id, equipment_id, kind, from_place, to_place, details, created_by)
               VALUES (${ctx.orgId}, ${e.warehouse_id}, ${e.id}, ${kind}, ${from}, ${to}, ${ctx.tx.json(details as never)}, ${ctx.actor.id})`;
}

/** Fecha local (AAAA-MM-DD) en la zona horaria del almacén. */
export function localDate(d: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

/** ¿Quién ocupa una puerta o un cajón? (para mensajes claros) */
async function occupant(db: Db, where: { doorId?: string; slotId?: string }) {
  const [o] = await db<{ number: string; carrier_code: string | null }[]>`
    SELECT e.number, p.code AS carrier_code FROM wms.yard_equipment e LEFT JOIN wms.partner p ON p.id = e.carrier_id
    WHERE e.departed_at IS NULL AND (e.door_id = ${where.doorId ?? null} OR e.slot_id = ${where.slotId ?? null})`;
  return o ?? null;
}

async function reservedBy(db: Db, where: { doorId?: string; slotId?: string }) {
  const [m] = await db<{ id: string; number: string }[]>`
    SELECT m.id, e.number FROM wms.yard_move m JOIN wms.yard_equipment e ON e.id = m.equipment_id
    WHERE m.status IN ('open','assigned') AND (m.to_door_id = ${where.doorId ?? null} OR m.to_slot_id = ${where.slotId ?? null})`;
  return m ?? null;
}

/** Dirección de trabajo del equipo: según su cita; sin cita, cargado = descargar (entrada), vacío = cargar (salida). */
async function workDirection(db: Db, e: Pick<Equipment, 'appointment_id' | 'load_state'>): Promise<'inbound' | 'outbound'> {
  if (e.appointment_id) {
    const [a] = await db<{ kind: 'inbound' | 'outbound' }[]>`SELECT kind FROM wms.dock_appointment WHERE id = ${e.appointment_id}`;
    if (a) return a.kind;
  }
  return e.load_state === 'loaded' ? 'inbound' : 'outbound';
}

/**
 * Sugiere un cajón libre (ni ocupado ni reservado). Retenidos y en espera van
 * a la entrada; vacíos al área de vacíos; cargados al estacionamiento. Los
 * refrigerados prefieren cajón con corriente; los demás lo dejan libre.
 */
async function suggestSlot(db: Db, warehouseId: string, e: { status: string; load_state: string; refrigerated: boolean }) {
  const prefs = e.status !== 'in_yard' ? ['entry', 'parking', 'empty'] : e.load_state === 'empty' ? ['empty', 'parking', 'entry'] : ['parking', 'entry', 'empty'];
  const [s] = await db<{ id: string; code: string }[]>`
    SELECT s.id, s.code FROM wms.yard_slot s JOIN wms.yard_area a ON a.id = s.area_id
    WHERE s.warehouse_id = ${warehouseId} AND s.archived_at IS NULL AND a.archived_at IS NULL AND a.kind = ANY(${prefs})
      AND NOT EXISTS (SELECT 1 FROM wms.yard_equipment x WHERE x.slot_id = s.id AND x.departed_at IS NULL)
      AND NOT EXISTS (SELECT 1 FROM wms.yard_move m WHERE m.to_slot_id = s.id AND m.status IN ('open','assigned'))
    ORDER BY array_position(${prefs}::text[], a.kind), (s.refrigerated = ${e.refrigerated}) DESC, s.code LIMIT 1`;
  return s ?? null;
}

/** Sugiere una puerta libre, sin bloquear, de la dirección correcta; prefiere la de la cita. */
async function suggestDoor(db: Db, warehouseId: string, e: Pick<Equipment, 'appointment_id' | 'load_state' | 'refrigerated'>) {
  const dir = await workDirection(db, e);
  const [apptDoor] = e.appointment_id
    ? await db<{ location_id: string }[]>`SELECT dock_location_id AS location_id FROM wms.dock_appointment WHERE id = ${e.appointment_id}`
    : [];
  const [d] = await db<{ code: string }[]>`
    SELECT l.code FROM wms.dock_door d JOIN wms.location l ON l.id = d.location_id
    WHERE d.warehouse_id = ${warehouseId} AND d.archived_at IS NULL AND d.blocked_at IS NULL AND l.archived_at IS NULL
      AND d.direction IN (${dir}, 'both') AND (${!e.refrigerated} OR d.refrigerated)
      AND NOT EXISTS (SELECT 1 FROM wms.yard_equipment x WHERE x.door_id = d.id AND x.departed_at IS NULL)
      AND NOT EXISTS (SELECT 1 FROM wms.yard_move m WHERE m.to_door_id = d.id AND m.status IN ('open','assigned'))
    ORDER BY (d.location_id = ${apptDoor?.location_id ?? null}) DESC NULLS LAST, (d.direction = ${dir}) DESC, l.code LIMIT 1`;
  return d?.code ?? null;
}

/** Revisa que una puerta pueda recibir este equipo. Devuelve avisos que no impiden el movimiento. */
async function assertDoorUsable(db: Db, door: Door, e: Equipment): Promise<string[]> {
  if (door.blocked_at) throw conflict(t('La puerta {code} está bloqueada: {blocked_reason}.', { code: door.code, blocked_reason: door.blocked_reason ?? t('sin motivo') }));
  if (e.status === 'on_hold') throw conflict(t('El equipo {e} está retenido ({hold_reason}): no puede ir a una puerta hasta que lo liberen.', { e: label(e), hold_reason: e.hold_reason ?? t('sin motivo') }));
  if (e.status === 'waiting') throw conflict(t('El equipo {e} está en espera de autorización: no puede ir a una puerta hasta que lo liberen.', { e: label(e) }));
  const dir = await workDirection(db, e);
  if (door.direction !== 'both' && door.direction !== dir) {
    throw invalid(t('La puerta {code} es de {direction} y este equipo va a {work}.', { code: door.code, direction: door.direction === 'inbound' ? t('entrada', undefined, 'dirección de puerta') : t('salida'), work: dir === 'inbound' ? t('descargar') : t('cargar') }));
  }
  const occ = await occupant(db, { doorId: door.id });
  if (occ && occ.number !== e.number) throw conflict(t('La puerta {code} está ocupada por {occ}.', { code: door.code, occ: label(occ) }));
  const warnings: string[] = [];
  if (e.refrigerated && e.load_state === 'loaded' && !door.refrigerated) warnings.push(t('La puerta {code} no es refrigerada y el equipo trae carga refrigerada.', { code: door.code }));
  return warnings;
}

// ---------------------------------------------------------------------
// Comandos y consultas
// ---------------------------------------------------------------------

export function registerPatio(r: Registry) {
  const whScope = async (i: { warehouseCode: string }, ctx: CommandContext) => ({ warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id });

  // ---------------- Configuración ----------------

  r.command({
    name: 'yard.area_create',
    description: m('Crea un área del patio: entrada, salida, estacionamiento, vacíos o lavado.'),
    input: z.object({ warehouseCode: code, code, name: z.string().trim().min(1).max(80), kind: z.enum(['entry', 'exit', 'parking', 'empty', 'wash']) }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const [a] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.yard_area (org_id, warehouse_id, code, name, kind, created_by)
        VALUES (${ctx.orgId}, ${w.id}, ${i.code}, ${i.name}, ${i.kind}, ${ctx.actor.id}) RETURNING id`;
      await ctx.audit('yard.area_create', 'yard_area', a!.id, null, i);
      return { id: a!.id };
    },
  });

  r.command({
    name: 'yard.slot_create',
    description: m('Crea cajones en un área del patio (uno o varios códigos). Un cajón no puede llamarse igual que una ubicación del almacén.'),
    input: z.object({ warehouseCode: code, areaCode: code, codes: z.array(code).min(1).max(300), refrigerated: z.boolean().default(false) }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const [area] = await ctx.tx<{ id: string; archived_at: Date | null }[]>`SELECT id, archived_at FROM wms.yard_area WHERE warehouse_id = ${w.id} AND code = ${i.areaCode}`;
      if (!area) throw missing(t('No encontré el área de patio "{areaCode}".', { areaCode: i.areaCode }));
      if (area.archived_at) throw invalid(t('El área {areaCode} está archivada.', { areaCode: i.areaCode }));
      if (new Set(i.codes).size !== i.codes.length) throw invalid(t('Hay códigos de cajón repetidos en la lista.'));
      // El patiero escanea un código y debe saberse si es cajón o puerta: no pueden repetirse.
      const clash = await ctx.tx<{ code: string }[]>`SELECT code FROM wms.location WHERE warehouse_id = ${w.id} AND code = ANY(${i.codes})`;
      if (clash.length) throw conflict(t('Ya hay ubicaciones con esos códigos: {clash}.', { clash: clash.map((c) => c.code).join(', ') }));
      for (const c of i.codes) {
        await ctx.tx`INSERT INTO wms.yard_slot (org_id, warehouse_id, area_id, code, refrigerated, created_by)
                     VALUES (${ctx.orgId}, ${w.id}, ${area.id}, ${c}, ${i.refrigerated}, ${ctx.actor.id})`;
      }
      await ctx.audit('yard.slot_create', 'yard_area', area.id, null, i);
      return { created: i.codes.length };
    },
  });

  r.command({
    name: 'yard.slot_archive',
    description: m('Archiva un cajón del patio. No se puede si tiene equipo o un movimiento hacia él.'),
    input: z.object({ warehouseCode: code, slotCode: code, reason }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const s = await slotByCode(ctx.tx, w.id, i.slotCode);
      if (!s) throw missing(t('No encontré el cajón "{slotCode}".', { slotCode: i.slotCode }));
      if (s.archived_at) throw conflict(t('El cajón {code} ya está archivado.', { code: s.code }));
      const occ = await occupant(ctx.tx, { slotId: s.id });
      if (occ) throw conflict(t('El cajón {code} tiene el equipo {occ}: muévelo antes de archivar.', { code: s.code, occ: label(occ) }));
      if (await reservedBy(ctx.tx, { slotId: s.id })) throw conflict(t('Hay un movimiento pendiente hacia el cajón {code}.', { code: s.code }));
      await ctx.tx`UPDATE wms.yard_slot SET archived_at = now() WHERE id = ${s.id}`;
      await ctx.audit('yard.slot_archive', 'yard_slot', s.id, null, i);
      return { archived: s.code };
    },
  });

  r.command({
    name: 'yard.door_set',
    description: m('Da de alta o cambia una puerta de andén: dirección (entrada, salida o ambas) y si es refrigerada. La puerta es una ubicación de andén existente.'),
    input: z.object({ warehouseCode: code, locationCode: code, direction: z.enum(['inbound', 'outbound', 'both']).default('both'), refrigerated: z.boolean().default(false) }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const loc = await locationByCode(ctx.tx, w.id, i.locationCode);
      if (!['receiving', 'shipping', 'staging'].includes(loc.role)) throw invalid(t('{code} no es una ubicación de andén (recepción, embarque o preparación).', { code: loc.code }));
      if (await slotByCode(ctx.tx, w.id, loc.code)) throw conflict(t('Ya hay un cajón de patio llamado {code}.', { code: loc.code }));
      const [before] = await ctx.tx`SELECT direction, refrigerated FROM wms.dock_door WHERE location_id = ${loc.id}`;
      const [d] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.dock_door (org_id, warehouse_id, location_id, direction, refrigerated, created_by)
        VALUES (${ctx.orgId}, ${w.id}, ${loc.id}, ${i.direction}, ${i.refrigerated}, ${ctx.actor.id})
        ON CONFLICT (location_id) DO UPDATE SET direction = EXCLUDED.direction, refrigerated = EXCLUDED.refrigerated, archived_at = NULL
        RETURNING id`;
      await ctx.audit('yard.door_set', 'dock_door', d!.id, before ?? null, i);
      return { id: d!.id };
    },
  });

  r.command({
    name: 'yard.door_block',
    description: m('Bloquea una puerta (rampa dañada, limpieza, mantenimiento). Cancela los movimientos que iban hacia ella.'),
    input: z.object({ warehouseCode: code, doorCode: code, reason }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const door = await doorByCode(ctx.tx, w.id, i.doorCode);
      if (!door) throw missing(t('No encontré la puerta "{doorCode}".', { doorCode: i.doorCode }));
      if (door.blocked_at) throw conflict(t('La puerta {code} ya está bloqueada: {blocked_reason}.', { code: door.code, blocked_reason: door.blocked_reason }));
      await ctx.tx`UPDATE wms.dock_door SET blocked_at = now(), blocked_reason = ${i.reason}, blocked_by = ${ctx.actor.id} WHERE id = ${door.id}`;
      const cancelled = await ctx.tx<{ id: string }[]>`
        UPDATE wms.yard_move SET status = 'cancelled', finished_at = now(), exception = ${t('Puerta {code} bloqueada: {reason}', { code: door.code, reason: i.reason })}
        WHERE to_door_id = ${door.id} AND status IN ('open','assigned') RETURNING id`;
      const occ = await occupant(ctx.tx, { doorId: door.id });
      await ctx.audit('yard.door_block', 'dock_door', door.id, null, i);
      await ctx.emit('yard.door_blocked', { door: door.code, reason: i.reason, cancelledMoves: cancelled.length });
      return {
        blocked: door.code, cancelledMoves: cancelled.length,
        warnings: occ ? [t('La puerta tiene el equipo {occ}: sigue ahí hasta que lo muevan.', { occ: label(occ) })] : [],
      };
    },
  });

  r.command({
    name: 'yard.door_unblock',
    description: m('Libera una puerta bloqueada.'),
    input: z.object({ warehouseCode: code, doorCode: code }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const door = await doorByCode(ctx.tx, w.id, i.doorCode);
      if (!door) throw missing(t('No encontré la puerta "{doorCode}".', { doorCode: i.doorCode }));
      if (!door.blocked_at) throw conflict(t('La puerta {code} no está bloqueada.', { code: door.code }));
      await ctx.tx`UPDATE wms.dock_door SET blocked_at = NULL, blocked_reason = NULL, blocked_by = NULL WHERE id = ${door.id}`;
      await ctx.audit('yard.door_unblock', 'dock_door', door.id, { blocked_reason: door.blocked_reason }, i);
      return { unblocked: door.code };
    },
  });

  // ---------------- Caseta: entrada ----------------

  const kind = z.enum(['trailer', 'container', 'tractor', 'truck']);
  const loadState = z.enum(['loaded', 'empty']);

  r.command({
    name: 'yard.check_in',
    description: m('Entrada por caseta: registra el equipo, operador, placas y sello; lo enlaza con su cita (que queda activa) y le asigna cajón. Si algo no cuadra (sin cita, fuera de horario, sello distinto) queda en espera o retenido según los ajustes.'),
    input: z.object({
      warehouseCode: code, carrierCode: code.optional(), number, kind: kind.default('trailer'), loadState,
      refrigerated: z.boolean().default(false), driverName: z.string().trim().max(120).optional(), plate: z.string().trim().max(20).optional(),
      sealNumber: z.string().trim().min(1).max(40).optional(),
      appointmentId: z.string().uuid().optional(), appointmentReference: z.string().trim().max(100).optional(),
      slotCode: code.optional(), note: z.string().max(500).optional(),
    }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      let carrierId: string | null = null;
      if (i.carrierCode) {
        const [c] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${ctx.orgId} AND kind = 'carrier' AND code = ${i.carrierCode} AND archived_at IS NULL`;
        if (!c) throw missing(t('No encontré el transportista "{carrierCode}".', { carrierCode: i.carrierCode }));
        carrierId = c.id;
      }
      // 1. El mismo equipo no puede entrar dos veces.
      const [inside] = await ctx.tx<{ warehouse_code: string; place: string | null; arrived_at: Date }[]>`
        SELECT wh.code AS warehouse_code, coalesce(dl.code, s.code) AS place, e.arrived_at
        FROM wms.yard_equipment e JOIN wms.warehouse wh ON wh.id = e.warehouse_id
        LEFT JOIN wms.yard_slot s ON s.id = e.slot_id LEFT JOIN wms.dock_door d ON d.id = e.door_id LEFT JOIN wms.location dl ON dl.id = d.location_id
        WHERE e.org_id = ${ctx.orgId} AND e.departed_at IS NULL AND upper(e.number) = upper(${i.number})
          AND e.carrier_id IS NOT DISTINCT FROM ${carrierId}`;
      if (inside) {
        throw conflict(t('El equipo {equipment} ya está dentro del patio de {warehouse} ({place}, desde {since}). Si salió sin registrarse, regístrale la salida primero.', { equipment: i.carrierCode ? t('{number} de {carrier}', { number: i.number, carrier: i.carrierCode }) : i.number, warehouse: inside.warehouse_code, place: inside.place ?? t('en caseta'), since: inside.arrived_at.toISOString() }));
      }

      // 2. Busca la cita: por id, por referencia, o la de hoy de este transportista con este equipo.
      const today = localDate(new Date(), w.timezone);
      type Appt = { id: string; status: string; kind: string; starts_at: Date; reference: string | null; expected_equipment: string | null; expected_seal: string | null; carrier_id: string | null };
      let appt: Appt | undefined;
      if (i.appointmentId) {
        [appt] = await ctx.tx<Appt[]>`SELECT id, status, kind, starts_at, reference, expected_equipment, expected_seal, carrier_id FROM wms.dock_appointment
          WHERE id = ${i.appointmentId} AND warehouse_id = ${w.id} FOR UPDATE`;
        if (!appt) throw missing(t('No encontré la cita en este almacén.'));
      } else if (i.appointmentReference) {
        // Si hay varias con la misma referencia, la más cercana a ahora.
        [appt] = await ctx.tx<Appt[]>`SELECT id, status, kind, starts_at, reference, expected_equipment, expected_seal, carrier_id FROM wms.dock_appointment
          WHERE warehouse_id = ${w.id} AND reference = ${i.appointmentReference} AND status = 'scheduled'
          ORDER BY abs(extract(epoch FROM starts_at - now())) LIMIT 1 FOR UPDATE`;
        if (!appt) throw missing(t('No encontré una cita pendiente con referencia "{appointmentReference}".', { appointmentReference: i.appointmentReference }));
      } else {
        [appt] = await ctx.tx<Appt[]>`SELECT id, status, kind, starts_at, reference, expected_equipment, expected_seal, carrier_id FROM wms.dock_appointment
          WHERE warehouse_id = ${w.id} AND status = 'scheduled' AND upper(expected_equipment) = upper(${i.number})
            AND carrier_id IS NOT DISTINCT FROM ${carrierId}
            AND (starts_at AT TIME ZONE ${w.timezone})::date = ${today}::date
          ORDER BY abs(extract(epoch FROM starts_at - now())) LIMIT 1 FOR UPDATE`;
      }
      if (appt && appt.status !== 'scheduled') {
        const states: Record<string, string> = { arrived: t('ya está activa con otro equipo'), done: t('ya terminó'), cancelled: t('está cancelada'), no_show: t('se marcó como no presentada') };
        throw conflict(t('La cita {reference} {states}: reagenda o entra sin cita.', { reference: appt.reference ?? appt.id, states: states[appt.status] ?? appt.status }));
      }

      // 3. Revisa horario y lo esperado. Cada excepción se registra y decide el estado.
      const exceptions: string[] = [];
      let status: 'in_yard' | 'waiting' | 'on_hold' = 'in_yard';
      let holdReason: string | null = null;
      const decide = (act: 'allow' | 'wait' | 'reject', msg: string) => {
        if (act === 'reject') throw conflict(t('{msg} El almacén no permite la entrada en ese caso.', { msg }));
        exceptions.push(msg);
        if (act === 'wait' && status === 'in_yard') {
          status = 'waiting';
          holdReason = msg;
        }
      };
      if (appt) {
        const apptDay = localDate(appt.starts_at, w.timezone);
        const early = await setting<number>(ctx.tx, ctx.orgId, APPT_EARLY_MIN.key, w.id);
        const late = await setting<number>(ctx.tx, ctx.orgId, APPT_LATE_MIN.key, w.id);
        const offAct = await setting<'allow' | 'wait' | 'reject'>(ctx.tx, ctx.orgId, OFF_WINDOW_ACTION.key, w.id);
        const diffMin = Math.round((Date.now() - appt.starts_at.getTime()) / 60_000);
        if (apptDay !== today) decide(offAct, t('La cita {reference} es del {apptDay}, no de hoy ({today}).', { reference: appt.reference ?? '', apptDay, today }).replace('  ', ' '));
        else if (diffMin < -early) decide(offAct, t('Llegó {minutes} min antes de su cita (tolerancia {early} min).', { minutes: -diffMin, early }));
        else if (diffMin > late) decide(offAct, t('Llegó {diffMin} min tarde a su cita (tolerancia {late} min).', { diffMin, late }));
        if (appt.expected_equipment && appt.expected_equipment.toUpperCase() !== i.number.toUpperCase()) {
          decide('wait', t('La cita esperaba el equipo {expected_equipment} y llegó {number}.', { expected_equipment: appt.expected_equipment, number: i.number }));
        }
        if (appt.carrier_id && carrierId && appt.carrier_id !== carrierId) decide('wait', t('La cita es de otro transportista.'));
      } else {
        const walkIn = await setting<'allow' | 'wait' | 'reject'>(ctx.tx, ctx.orgId, WALK_IN_ACTION.key, w.id);
        decide(walkIn, t('Llegó sin cita.'));
      }
      // Sello: distinto al esperado o cargado sin sello = retenido (pesa más que la espera).
      if (i.kind !== 'tractor') {
        if (appt?.expected_seal && i.sealNumber !== appt.expected_seal) {
          status = 'on_hold';
          holdReason = t('Sello {sealNumber} distinto al esperado {expected_seal}.', { sealNumber: i.sealNumber ?? t('(ninguno)'), expected_seal: appt.expected_seal });
          exceptions.push(holdReason);
        } else if (i.loadState === 'loaded' && !i.sealNumber && (await setting<boolean>(ctx.tx, ctx.orgId, REQUIRE_SEAL_LOADED.key, w.id))) {
          status = 'on_hold';
          holdReason = t('Llegó cargado y sin sello.');
          exceptions.push(holdReason);
        }
      }

      // 4. Cajón: el indicado por la caseta o el sugerido.
      let slot: { id: string; code: string } | null = null;
      const warnings: string[] = [];
      if (i.slotCode) {
        const s = await slotByCode(ctx.tx, w.id, i.slotCode);
        if (!s || s.archived_at) throw missing(t('No encontré el cajón "{slotCode}".', { slotCode: i.slotCode }));
        const occ = await occupant(ctx.tx, { slotId: s.id });
        if (occ) throw conflict(t('El cajón {code} está ocupado por {occ}.', { code: s.code, occ: label(occ) }));
        if (await reservedBy(ctx.tx, { slotId: s.id })) throw conflict(t('El cajón {code} está reservado para otro movimiento.', { code: s.code }));
        slot = s;
      } else {
        slot = await suggestSlot(ctx.tx, w.id, { status, load_state: i.loadState, refrigerated: i.refrigerated });
        if (!slot) warnings.push(t('No hay cajón libre: el equipo queda en caseta hasta que se libere uno.'));
      }

      const [e] = await ctx.tx<{ id: string; warehouse_id: string }[]>`
        INSERT INTO wms.yard_equipment (org_id, warehouse_id, kind, carrier_id, number, load_state, refrigerated, status, hold_reason,
          appointment_id, driver_name, plate, seal_arrival, seal_current, slot_id, note, created_by)
        VALUES (${ctx.orgId}, ${w.id}, ${i.kind}, ${carrierId}, ${i.number.toUpperCase()}, ${i.loadState}, ${i.refrigerated}, ${status}, ${holdReason},
          ${appt?.id ?? null}, ${i.driverName ?? null}, ${i.plate ?? null}, ${i.sealNumber ?? null}, ${i.sealNumber ?? null}, ${slot?.id ?? null},
          ${i.note ?? null}, ${ctx.actor.id})
        RETURNING id, warehouse_id`;
      // La cita queda activa: el camión ya está aquí.
      if (appt) await ctx.tx`UPDATE wms.dock_appointment SET status = 'arrived', arrived_at = now() WHERE id = ${appt.id}`;
      await logEvent(ctx, e!, 'check_in', 'caseta', slot?.code ?? 'caseta', { status, exceptions, seal: i.sealNumber ?? null, appointmentId: appt?.id ?? null });
      await ctx.audit('yard.check_in', 'yard_equipment', e!.id, null, i);
      await ctx.emit('yard.checked_in', { equipmentId: e!.id, number: i.number, status });
      if (exceptions.length) await ctx.emit('yard.exception', { equipmentId: e!.id, number: i.number, exceptions });
      return { id: e!.id, status, holdReason, slot: slot?.code ?? null, appointmentId: appt?.id ?? null, exceptions, warnings };
    },
  });

  r.command({
    name: 'yard.release',
    description: m('Libera un equipo en espera o retenido (por ejemplo, después de revisar el sello) para que pueda ir a una puerta.'),
    input: z.object({ warehouseCode: code, number, carrierCode: code.optional(), reason }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const e = await findEquipment(ctx, w.id, i.number, i.carrierCode);
      if (e.status === 'in_yard') throw conflict(t('El equipo {e} no está en espera ni retenido.', { e: label(e) }));
      await ctx.tx`UPDATE wms.yard_equipment SET status = 'in_yard', hold_reason = NULL WHERE id = ${e.id}`;
      await logEvent(ctx, e, 'release', null, null, { was: e.status, holdReason: e.hold_reason, reason: i.reason });
      await ctx.audit('yard.release', 'yard_equipment', e.id, { status: e.status, hold_reason: e.hold_reason }, i);
      return { number: e.number, status: 'in_yard' };
    },
  });

  r.command({
    name: 'yard.hold',
    description: m('Retiene un equipo (inspección, documentos, sello dudoso): no va a puerta ni sale hasta que lo liberen.'),
    input: z.object({ warehouseCode: code, number, carrierCode: code.optional(), reason }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const e = await findEquipment(ctx, w.id, i.number, i.carrierCode);
      if (e.status === 'on_hold') throw conflict(t('El equipo {e} ya está retenido: {hold_reason}.', { e: label(e), hold_reason: e.hold_reason }));
      await ctx.tx`UPDATE wms.yard_equipment SET status = 'on_hold', hold_reason = ${i.reason} WHERE id = ${e.id}`;
      await logEvent(ctx, e, 'hold', null, null, { reason: i.reason });
      await ctx.audit('yard.hold', 'yard_equipment', e.id, { status: e.status }, i);
      await ctx.emit('yard.exception', { equipmentId: e.id, number: e.number, exceptions: [i.reason] });
      return { number: e.number, status: 'on_hold' };
    },
  });

  r.command({
    name: 'yard.seal_record',
    description: m('Registra el sello: verify = compara el que se lee con el registrado (si no coincide, retiene); apply = sello nuevo al terminar de cargar; remove = se cortó para descargar; broken = llegó roto (retiene).'),
    input: z.object({ warehouseCode: code, number, carrierCode: code.optional(), action: z.enum(['verify', 'apply', 'remove', 'broken']), sealNumber: z.string().trim().min(1).max(40).optional() }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const e = await findEquipment(ctx, w.id, i.number, i.carrierCode);
      if ((i.action === 'verify' || i.action === 'apply') && !i.sealNumber) throw invalid(t('Escanea el número de sello.'));
      let result: { status: string; match?: boolean } = { status: e.status };
      if (i.action === 'verify') {
        const match = !!e.seal_current && e.seal_current === i.sealNumber;
        if (!match) {
          const why = t('Sello leído {sealNumber} distinto al registrado {seal_current}.', { sealNumber: i.sealNumber, seal_current: e.seal_current ?? t('(ninguno)') });
          await ctx.tx`UPDATE wms.yard_equipment SET status = 'on_hold', hold_reason = ${why} WHERE id = ${e.id}`;
          await ctx.emit('yard.exception', { equipmentId: e.id, number: e.number, exceptions: [why] });
          result = { status: 'on_hold', match };
        } else result = { status: e.status, match };
      } else if (i.action === 'apply') {
        await ctx.tx`UPDATE wms.yard_equipment SET seal_current = ${i.sealNumber!} WHERE id = ${e.id}`;
      } else if (i.action === 'remove') {
        await ctx.tx`UPDATE wms.yard_equipment SET seal_current = NULL WHERE id = ${e.id}`;
      } else {
        const why = t('Sello {seal_current} roto o dañado.', { seal_current: e.seal_current ?? '' }).replace('  ', ' ');
        await ctx.tx`UPDATE wms.yard_equipment SET status = 'on_hold', hold_reason = ${why} WHERE id = ${e.id}`;
        await ctx.emit('yard.exception', { equipmentId: e.id, number: e.number, exceptions: [why] });
        result = { status: 'on_hold' };
      }
      await logEvent(ctx, e, `seal_${i.action}`, null, null, { seal: i.sealNumber ?? null, previous: e.seal_current });
      await ctx.audit('yard.seal_record', 'yard_equipment', e.id, { seal_current: e.seal_current }, i);
      return { number: e.number, ...result };
    },
  });

  r.command({
    name: 'yard.set_load_state',
    description: m('Cambia si el equipo está cargado o vacío (por ejemplo, al terminar de descargar).'),
    input: z.object({ warehouseCode: code, number, carrierCode: code.optional(), loadState }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const e = await findEquipment(ctx, w.id, i.number, i.carrierCode);
      if (e.kind === 'tractor') throw invalid(t('Un tractor no lleva carga.'));
      await ctx.tx`UPDATE wms.yard_equipment SET load_state = ${i.loadState} WHERE id = ${e.id}`;
      await logEvent(ctx, e, 'load_state', null, null, { from: e.load_state, to: i.loadState });
      await ctx.audit('yard.set_load_state', 'yard_equipment', e.id, { load_state: e.load_state }, i);
      return { number: e.number, loadState: i.loadState };
    },
  });

  r.command({
    name: 'yard.load_update',
    description: m('Enlace con la carga del camión: el módulo de cargas avisa el número de carga y si está abierta (loading) o cerrada (closed). Al cerrarse, el equipo queda cargado.'),
    input: z.object({ warehouseCode: code, number, carrierCode: code.optional(), loadReference: z.string().trim().min(1).max(100), status: z.enum(['loading', 'closed', 'none']) }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const e = await findEquipment(ctx, w.id, i.number, i.carrierCode);
      if (e.kind === 'tractor') throw invalid(t('Un tractor no lleva carga.'));
      if (e.load_reference && e.load_reference !== i.loadReference && e.load_status === 'loading') {
        throw conflict(t('El equipo {e} tiene abierta la carga {load_reference}.', { e: label(e), load_reference: e.load_reference }));
      }
      const newState = i.status === 'closed' ? 'loaded' : e.load_state;
      await ctx.tx`UPDATE wms.yard_equipment SET load_reference = ${i.status === 'none' ? null : i.loadReference}, load_status = ${i.status},
                   load_state = ${newState} WHERE id = ${e.id}`;
      await logEvent(ctx, e, 'load_update', null, null, { loadReference: i.loadReference, status: i.status });
      await ctx.audit('yard.load_update', 'yard_equipment', e.id, { load_reference: e.load_reference, load_status: e.load_status }, i);
      return { number: e.number, loadStatus: i.status, loadState: newState };
    },
  });

  // ---------------- Movimientos del patiero ----------------

  r.command({
    name: 'yard.move_request',
    description: m('Crea una tarea para el patiero: mover un equipo a una puerta o a un cajón. Con toDoorCode="auto" sugiere la puerta libre adecuada (dirección, refrigerada, la de su cita).'),
    input: z.object({
      warehouseCode: code, number, carrierCode: code.optional(), toDoorCode: code.optional(), toSlotCode: code.optional(),
      priority: z.number().int().min(1).max(99).default(50), note: z.string().max(300).optional(),
    }).refine((x) => !!x.toDoorCode !== !!x.toSlotCode, m('Indica una puerta o un cajón destino (solo uno).')),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const e = await findEquipment(ctx, w.id, i.number, i.carrierCode);
      const [open] = await ctx.tx`SELECT id FROM wms.yard_move WHERE equipment_id = ${e.id} AND status IN ('open','assigned')`;
      if (open) throw conflict(t('El equipo {e} ya tiene un movimiento pendiente: termínalo o cancélalo.', { e: label(e) }));
      let warnings: string[] = [];
      let toDoorId: string | null = null;
      let toSlotId: string | null = null;
      let toCode: string;
      if (i.toDoorCode) {
        const doorCode = i.toDoorCode === 'auto' ? await suggestDoor(ctx.tx, w.id, e) : i.toDoorCode;
        if (!doorCode) throw conflict(t('No hay puerta libre para {e} (dirección y tipo adecuados, sin bloquear ni reservar).', { e: label(e) }));
        const door = await doorByCode(ctx.tx, w.id, doorCode);
        if (!door) throw missing(t('No encontré la puerta "{doorCode}".', { doorCode }));
        warnings = await assertDoorUsable(ctx.tx, door, e);
        const res = await reservedBy(ctx.tx, { doorId: door.id });
        if (res) throw conflict(t('La puerta {code} ya está reservada para el equipo {number}.', { code: door.code, number: res.number }));
        if (e.door_id === door.id) throw conflict(t('El equipo {e} ya está en la puerta {code}.', { e: label(e), code: door.code }));
        toDoorId = door.id;
        toCode = door.code;
      } else {
        const s = await slotByCode(ctx.tx, w.id, i.toSlotCode!);
        if (!s || s.archived_at) throw missing(t('No encontré el cajón "{toSlotCode}".', { toSlotCode: i.toSlotCode }));
        const occ = await occupant(ctx.tx, { slotId: s.id });
        if (occ) throw conflict(t('El cajón {code} está ocupado por {occ}.', { code: s.code, occ: label(occ) }));
        const res = await reservedBy(ctx.tx, { slotId: s.id });
        if (res) throw conflict(t('El cajón {code} ya está reservado para el equipo {number}.', { code: s.code, number: res.number }));
        toSlotId = s.id;
        toCode = s.code;
      }
      const [m] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.yard_move (org_id, warehouse_id, equipment_id, from_slot_id, from_door_id, to_slot_id, to_door_id, priority, note, created_by)
        VALUES (${ctx.orgId}, ${w.id}, ${e.id}, ${e.slot_id}, ${e.door_id}, ${toSlotId}, ${toDoorId}, ${i.priority}, ${i.note ?? null}, ${ctx.actor.id})
        RETURNING id`;
      await ctx.audit('yard.move_request', 'yard_move', m!.id, null, i);
      await ctx.emit('yard.move_requested', { moveId: m!.id, number: e.number, from: placeOf(e), to: toCode });
      return { moveId: m!.id, from: placeOf(e), to: toCode, warnings };
    },
  });

  const loadMove = async (ctx: CommandContext, id: string, lock = true) => {
    const [m] = lock
      ? await ctx.tx<{ id: string; warehouse_id: string; equipment_id: string; status: string; assigned_to: string | null; to_slot_id: string | null; to_door_id: string | null; started_at: Date | null }[]>`
          SELECT id, warehouse_id, equipment_id, status, assigned_to, to_slot_id, to_door_id, started_at FROM wms.yard_move WHERE id = ${id} AND org_id = ${ctx.orgId} FOR UPDATE`
      : await ctx.tx<{ id: string; warehouse_id: string; equipment_id: string; status: string; assigned_to: string | null; to_slot_id: string | null; to_door_id: string | null; started_at: Date | null }[]>`
          SELECT id, warehouse_id, equipment_id, status, assigned_to, to_slot_id, to_door_id, started_at FROM wms.yard_move WHERE id = ${id} AND org_id = ${ctx.orgId}`;
    if (!m) throw missing(t('No encontré el movimiento de patio.'));
    return m;
  };
  const moveScope = async (i: { taskId: string }, ctx: CommandContext) => ({ warehouseId: (await loadMove(ctx, i.taskId, false)).warehouse_id });

  r.command({
    name: 'yard.move_claim',
    description: m('El patiero toma un movimiento: queda asignado a él y empieza a contar su tiempo.'),
    input: z.object({ taskId: z.string().uuid() }),
    scope: moveScope,
    async handler(ctx, i) {
      const m = await loadMove(ctx, i.taskId);
      if (m.status !== 'open' && m.status !== 'assigned') throw conflict(t('El movimiento ya está cerrado.'));
      if (m.assigned_to && m.assigned_to !== ctx.actor.id) throw conflict(t('Ese movimiento ya lo tomó otra persona.'));
      await ctx.tx`UPDATE wms.yard_move SET status = 'assigned', assigned_to = ${ctx.actor.id}, started_at = coalesce(started_at, now()) WHERE id = ${m.id}`;
      return { taskId: m.id };
    },
  });

  r.command({
    name: 'yard.move_release',
    description: m('El patiero suelta un movimiento para que lo tome alguien más.'),
    input: z.object({ taskId: z.string().uuid() }),
    scope: moveScope,
    async handler(ctx, i) {
      const m = await loadMove(ctx, i.taskId);
      if (m.status !== 'assigned') throw conflict(t('Ese movimiento no está tomado.'));
      if (m.assigned_to !== ctx.actor.id && !ctx.actor.permissions.includes('*') && !ctx.actor.permissions.includes('yard.*')) throw conflict(t('Ese movimiento lo tiene otra persona.'));
      await ctx.tx`UPDATE wms.yard_move SET status = 'open', assigned_to = NULL, started_at = NULL WHERE id = ${m.id}`;
      return { taskId: m.id };
    },
  });

  r.command({
    name: 'yard.move_cancel',
    description: m('Cancela un movimiento pendiente y libera el destino reservado.'),
    input: z.object({ taskId: z.string().uuid(), reason }),
    scope: moveScope,
    async handler(ctx, i) {
      const m = await loadMove(ctx, i.taskId);
      if (m.status !== 'open' && m.status !== 'assigned') throw conflict(t('El movimiento ya está cerrado.'));
      await ctx.tx`UPDATE wms.yard_move SET status = 'cancelled', finished_at = now(), exception = ${i.reason} WHERE id = ${m.id}`;
      await ctx.audit('yard.move_cancel', 'yard_move', m.id, null, i);
      return { taskId: m.id, status: 'cancelled' };
    },
  });

  r.command({
    name: 'yard.move_confirm',
    description: m('El patiero confirma un movimiento escaneando el equipo, dónde lo recogió y dónde lo dejó. Rechaza puertas ocupadas o bloqueadas; si el destino no es el de la tarea pide motivo.'),
    input: z.object({
      warehouseCode: code, taskId: z.string().uuid().optional(), number, carrierCode: code.optional(),
      fromCode: code.optional(), toCode: code, overrideReason: z.string().trim().min(3).max(300).optional(),
    }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const e = await findEquipment(ctx, w.id, i.number, i.carrierCode);
      const where = placeOf(e);
      // El equipo debe estar donde el patiero dice que lo recogió.
      if (i.fromCode && i.fromCode !== where && !(where === 'caseta' && i.fromCode.toLowerCase() === 'caseta')) {
        throw conflict(t('El equipo {e} no está en {fromCode}: el sistema lo tiene en {where}. Si de verdad estaba ahí, corrige su ubicación (yard.correct_location) y vuelve a confirmar.', { e: label(e), fromCode: i.fromCode, where: lugar(where) }));
      }
      if (!i.fromCode && where !== 'caseta') throw invalid(t('Escanea dónde recogiste el equipo (el sistema lo tiene en {where}).', { where: lugar(where) }));
      const dest = await placeByCode(ctx.tx, w.id, i.toCode);
      if (dest.code === where) throw conflict(t('El equipo {e} ya está en {where}.', { e: label(e), where: lugar(where) }));

      // Tarea: la indicada o la pendiente del equipo.
      const [m] = await ctx.tx<{ id: string; to_slot_id: string | null; to_door_id: string | null; to_code: string; started_at: Date | null; assigned_to: string | null }[]>`
        SELECT m.id, m.to_slot_id, m.to_door_id, coalesce(dl.code, s.code) AS to_code, m.started_at, m.assigned_to
        FROM wms.yard_move m LEFT JOIN wms.yard_slot s ON s.id = m.to_slot_id
        LEFT JOIN wms.dock_door d ON d.id = m.to_door_id LEFT JOIN wms.location dl ON dl.id = d.location_id
        WHERE m.equipment_id = ${e.id} AND m.status IN ('open','assigned') FOR UPDATE OF m`;
      if (i.taskId && (!m || m.id !== i.taskId)) throw conflict(t('Esa tarea no es del equipo {e} o ya se cerró.', { e: label(e) }));
      if (m?.assigned_to && m.assigned_to !== ctx.actor.id && !ctx.actor.permissions.includes('*') && !ctx.actor.permissions.includes('yard.*')) {
        throw conflict(t('Ese movimiento lo tiene asignado otra persona.'));
      }
      let exception: string | null = null;
      if (m && m.to_code !== dest.code) {
        // Puerta o cajón equivocado: solo con motivo, y el destino real debe estar libre.
        if (!i.overrideReason) throw conflict(t('Destino equivocado: la tarea indica {to_code} y escaneaste {code}. Llévalo a {to_code} o indica el motivo del cambio.', { to_code: m.to_code, code: dest.code }));
        exception = t('Dejado en {code} en lugar de {to_code}: {overrideReason}', { code: dest.code, to_code: m.to_code, overrideReason: i.overrideReason });
      }
      if (!m && !(await setting<boolean>(ctx.tx, ctx.orgId, ALLOW_UNPLANNED_MOVES.key, w.id))) {
        throw conflict(t('No hay una tarea para mover {e} y el almacén no permite movimientos sin tarea.', { e: label(e) }));
      }

      // Validaciones del destino real.
      const warnings: string[] = [];
      if (dest.kind === 'door') {
        warnings.push(...(await assertDoorUsable(ctx.tx, dest.door, e)));
        const res = await reservedBy(ctx.tx, { doorId: dest.door.id });
        if (res && res.id !== m?.id) throw conflict(t('La puerta {code} está reservada para el equipo {number}.', { code: dest.code, number: res.number }));
        // ¿La puerta tiene una cita activa de otro equipo? Se permite, pero queda como excepción.
        const [active] = await ctx.tx<{ id: string; reference: string | null }[]>`
          SELECT a.id, a.reference FROM wms.dock_appointment a
          WHERE a.dock_location_id = ${dest.door.location_id} AND a.status = 'arrived' AND a.id IS DISTINCT FROM ${e.appointment_id}`;
        if (active) {
          const msg = t('Equipo equivocado en la puerta {code}: la cita activa {reference} no es de {e}.', { code: dest.code, reference: active.reference ?? active.id, e: label(e) });
          warnings.push(msg);
          await ctx.emit('yard.exception', { equipmentId: e.id, number: e.number, exceptions: [msg] });
        }
      } else {
        const occ = await occupant(ctx.tx, { slotId: dest.slot.id });
        if (occ) throw conflict(t('El cajón {code} está ocupado por {occ}.', { code: dest.code, occ: label(occ) }));
        const res = await reservedBy(ctx.tx, { slotId: dest.slot.id });
        if (res && res.id !== m?.id) throw conflict(t('El cajón {code} está reservado para el equipo {number}.', { code: dest.code, number: res.number }));
      }

      const slotId = dest.kind === 'slot' ? dest.slot.id : null;
      const doorId = dest.kind === 'door' ? dest.door.id : null;
      await ctx.tx`UPDATE wms.yard_equipment SET slot_id = ${slotId}, door_id = ${doorId} WHERE id = ${e.id}`;
      let moveId: string;
      if (m) {
        await ctx.tx`UPDATE wms.yard_move SET status = 'done', finished_at = now(), started_at = coalesce(started_at, now()),
                     assigned_to = coalesce(assigned_to, ${ctx.actor.id}), final_slot_id = ${slotId}, final_door_id = ${doorId}, exception = ${exception}
                     WHERE id = ${m.id}`;
        moveId = m.id;
      } else {
        // Movimiento sin tarea: queda registrado igual (cuenta para labor y bitácora).
        const [n] = await ctx.tx<{ id: string }[]>`
          INSERT INTO wms.yard_move (org_id, warehouse_id, equipment_id, from_slot_id, from_door_id, to_slot_id, to_door_id, status,
            assigned_to, started_at, finished_at, final_slot_id, final_door_id, note, created_by)
          VALUES (${ctx.orgId}, ${w.id}, ${e.id}, ${e.slot_id}, ${e.door_id}, ${slotId}, ${doorId}, 'done',
            ${ctx.actor.id}, now(), now(), ${slotId}, ${doorId}, ${t('Movimiento sin tarea')}, ${ctx.actor.id}) RETURNING id`;
        moveId = n!.id;
      }
      await logEvent(ctx, e, 'move', where, dest.code, { moveId, exception, warnings });
      if (exception) await ctx.emit('yard.exception', { equipmentId: e.id, number: e.number, exceptions: [exception] });
      await ctx.emit('yard.moved', { equipmentId: e.id, number: e.number, from: where, to: dest.code });
      return { moveId, number: e.number, from: where, to: dest.code, exception, warnings };
    },
  });

  r.command({
    name: 'yard.correct_location',
    description: m('Corrige dónde está un equipo cuando el sistema lo tiene en otro lado (error de captura o movimiento no registrado). Queda en bitácora con motivo.'),
    input: z.object({ warehouseCode: code, number, carrierCode: code.optional(), placeCode: code, reason }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const e = await findEquipment(ctx, w.id, i.number, i.carrierCode);
      const where = placeOf(e);
      const dest = await placeByCode(ctx.tx, w.id, i.placeCode);
      if (dest.code === where) throw conflict(t('El sistema ya tiene a {e} en {where}.', { e: label(e), where: lugar(where) }));
      const occ = await occupant(ctx.tx, dest.kind === 'door' ? { doorId: dest.door.id } : { slotId: dest.slot.id });
      if (occ) throw conflict(t('{code} tiene registrado el equipo {occ}: corrige primero ese.', { code: dest.code, occ: label(occ) }));
      await ctx.tx`UPDATE wms.yard_equipment SET slot_id = ${dest.kind === 'slot' ? dest.slot.id : null}, door_id = ${dest.kind === 'door' ? dest.door.id : null} WHERE id = ${e.id}`;
      await logEvent(ctx, e, 'location_corrected', where, dest.code, { reason: i.reason });
      await ctx.audit('yard.correct_location', 'yard_equipment', e.id, { place: where }, i);
      return { number: e.number, from: where, to: dest.code };
    },
  });

  // ---------------- Caseta: salida ----------------

  r.command({
    name: 'yard.check_out',
    description: m('Salida por caseta. Un equipo cargado solo sale con su carga cerrada y el sello registrado (el leído debe coincidir); un vacío sale sin sello. No sale si está retenido o si su cita sigue activa.'),
    input: z.object({
      warehouseCode: code, number, carrierCode: code.optional(), sealNumber: z.string().trim().min(1).max(40).optional(),
      leaveLoadedReason: z.string().trim().min(3).max(300).optional(), driverName: z.string().trim().max(120).optional(), plate: z.string().trim().max(20).optional(),
    }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const e = await findEquipment(ctx, w.id, i.number, i.carrierCode);
      if (e.status === 'on_hold') throw conflict(t('El equipo {e} está retenido: {hold_reason}. Libéralo antes de que salga.', { e: label(e), hold_reason: e.hold_reason ?? t('sin motivo') }));
      if (e.kind !== 'tractor' && e.load_state === 'loaded') {
        if (e.load_status === 'loading') throw conflict(t('La carga {load_reference} del equipo {e} sigue abierta: ciérrala antes de que salga.', { load_reference: e.load_reference, e: label(e) }));
        if (e.load_status === 'none' && !i.leaveLoadedReason) {
          throw conflict(t('El equipo {e} sigue cargado con lo que trajo: descárgalo o indica el motivo para que salga cargado (rechazo, devolución).', { e: label(e) }));
        }
        if (e.load_status === 'closed' && !e.seal_current) throw conflict(t('El equipo {e} va cargado y no tiene sello registrado: séllalo (yard.seal_record apply).', { e: label(e) }));
        if (e.seal_current) {
          if (!i.sealNumber) throw invalid(t('Escanea el sello del equipo {e}.', { e: label(e) }));
          if (i.sealNumber !== e.seal_current) throw conflict(t('El sello leído {sealNumber} no coincide con el registrado {seal_current}: revisa antes de dejarlo salir.', { sealNumber: i.sealNumber, seal_current: e.seal_current }));
        }
      }
      // La cita debe estar cerrada (o cerrarse aquí, según el ajuste).
      let appointmentClosed = false;
      if (e.appointment_id) {
        const [a] = await ctx.tx<{ status: string; reference: string | null }[]>`SELECT status, reference FROM wms.dock_appointment WHERE id = ${e.appointment_id} FOR UPDATE`;
        if (a?.status === 'arrived') {
          if (!(await setting<boolean>(ctx.tx, ctx.orgId, CLOSE_APPT_ON_CHECKOUT.key, w.id))) {
            throw conflict(t('La cita {reference} sigue activa: ciérrala (dock.update) antes de la salida.', { reference: a.reference ?? e.appointment_id }));
          }
          await ctx.tx`UPDATE wms.dock_appointment SET status = 'done' WHERE id = ${e.appointment_id}`;
          appointmentClosed = true;
        }
      }
      // Lo que estaba pendiente para este equipo ya no aplica.
      const cancelled = await ctx.tx`UPDATE wms.yard_move SET status = 'cancelled', finished_at = now(), exception = ${t('El equipo salió')}
                                     WHERE equipment_id = ${e.id} AND status IN ('open','assigned') RETURNING id`;
      await ctx.tx`UPDATE wms.yard_equipment SET status = 'departed', departed_at = now(), slot_id = NULL, door_id = NULL,
                   seal_departure = ${i.sealNumber ?? null}, driver_name = coalesce(${i.driverName ?? null}, driver_name), plate = coalesce(${i.plate ?? null}, plate),
                   note = CASE WHEN ${i.leaveLoadedReason ?? null}::text IS NULL THEN note ELSE concat_ws(' · ', note, ${t('Sale cargado: {reason}', { reason: i.leaveLoadedReason })}::text) END
                   WHERE id = ${e.id}`;
      const dwellMin = Math.round((Date.now() - e.arrived_at.getTime()) / 60_000);
      await logEvent(ctx, e, 'check_out', placeOf(e), 'salida', { seal: i.sealNumber ?? null, dwellMin, leaveLoadedReason: i.leaveLoadedReason ?? null, cancelledMoves: cancelled.length });
      await ctx.audit('yard.check_out', 'yard_equipment', e.id, { status: e.status, place: placeOf(e) }, i);
      await ctx.emit('yard.checked_out', { equipmentId: e.id, number: e.number, dwellMin });
      return { number: e.number, dwellMinutes: dwellMin, appointmentClosed, cancelledMoves: cancelled.length };
    },
  });

  r.command({
    name: 'yard.mark_no_shows',
    description: m('Marca como "no se presentó" las citas pendientes cuya hora más la tolerancia ya pasó (para correr al final de cada turno o por un trabajo programado).'),
    input: z.object({ warehouseCode: code }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const late = await setting<number>(ctx.tx, ctx.orgId, APPT_LATE_MIN.key, w.id);
      const rows = await ctx.tx<{ id: string; reference: string | null }[]>`
        UPDATE wms.dock_appointment SET status = 'no_show', note = concat_ws(' · ', note, ${t('No se presentó')}::text)
        WHERE warehouse_id = ${w.id} AND status = 'scheduled' AND starts_at + make_interval(mins => ${late}) < now()
        RETURNING id, reference`;
      for (const a of rows) await ctx.emit('yard.no_show', { appointmentId: a.id, reference: a.reference });
      await ctx.audit('yard.mark_no_shows', 'dock_appointment', null, null, { warehouseCode: i.warehouseCode, count: rows.length });
      return { marked: rows.length, references: rows.map((r) => r.reference ?? r.id) };
    },
  });

  // ---------------- Consultas ----------------

  r.query({
    name: 'view.yard',
    description: m('Mapa del patio: áreas con sus cajones, puertas con su estado (libre, ocupada, reservada, bloqueada) y lo que está en caseta.'),
    input: z.object({ warehouseCode: code }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      const slots = await ctx.db<{ area_code: string; area_name: string; area_kind: string; code: string; refrigerated: boolean;
        number: string | null; carrier: string | null; load_state: string | null; status: string | null; arrived_at: Date | null; reserved_for: string | null }[]>`
        SELECT a.code AS area_code, a.name AS area_name, a.kind AS area_kind, s.code, s.refrigerated,
               e.number, p.code AS carrier, e.load_state, e.status, e.arrived_at, re.number AS reserved_for
        FROM wms.yard_area a JOIN wms.yard_slot s ON s.area_id = a.id AND s.archived_at IS NULL
        LEFT JOIN wms.yard_equipment e ON e.slot_id = s.id AND e.departed_at IS NULL LEFT JOIN wms.partner p ON p.id = e.carrier_id
        LEFT JOIN wms.yard_move m ON m.to_slot_id = s.id AND m.status IN ('open','assigned') LEFT JOIN wms.yard_equipment re ON re.id = m.equipment_id
        WHERE a.warehouse_id = ${w.id} AND a.archived_at IS NULL ORDER BY a.code, s.code`;
      const areas: { code: string; name: string; kind: string; slots: unknown[] }[] = [];
      for (const s of slots) {
        let a = areas.find((x) => x.code === s.area_code);
        if (!a) areas.push((a = { code: s.area_code, name: s.area_name, kind: s.area_kind, slots: [] }));
        a.slots.push({ code: s.code, refrigerated: s.refrigerated, reservedFor: s.reserved_for,
          equipment: s.number ? { number: s.number, carrier: s.carrier, loadState: s.load_state, status: s.status, arrivedAt: s.arrived_at } : null });
      }
      const doors = await ctx.db<{ code: string; direction: string; refrigerated: boolean; blocked_reason: string | null; blocked: boolean;
        number: string | null; carrier: string | null; load_state: string | null; status: string | null; reserved_for: string | null; appointment: string | null }[]>`
        SELECT l.code, d.direction, d.refrigerated, d.blocked_reason, d.blocked_at IS NOT NULL AS blocked,
               e.number, p.code AS carrier, e.load_state, e.status, re.number AS reserved_for,
               (SELECT coalesce(a.reference, a.id::text) FROM wms.dock_appointment a WHERE a.dock_location_id = d.location_id AND a.status = 'arrived' LIMIT 1) AS appointment
        FROM wms.dock_door d JOIN wms.location l ON l.id = d.location_id
        LEFT JOIN wms.yard_equipment e ON e.door_id = d.id AND e.departed_at IS NULL LEFT JOIN wms.partner p ON p.id = e.carrier_id
        LEFT JOIN wms.yard_move m ON m.to_door_id = d.id AND m.status IN ('open','assigned') LEFT JOIN wms.yard_equipment re ON re.id = m.equipment_id
        WHERE d.warehouse_id = ${w.id} AND d.archived_at IS NULL ORDER BY l.code`;
      const gate = await ctx.db`
        SELECT e.number, p.code AS carrier, e.load_state, e.status, e.hold_reason, e.arrived_at
        FROM wms.yard_equipment e LEFT JOIN wms.partner p ON p.id = e.carrier_id
        WHERE e.warehouse_id = ${w.id} AND e.departed_at IS NULL AND e.slot_id IS NULL AND e.door_id IS NULL ORDER BY e.arrived_at`;
      return {
        areas,
        doors: doors.map((d) => ({
          code: d.code, direction: d.direction, refrigerated: d.refrigerated, appointment: d.appointment, reservedFor: d.reserved_for,
          // Estado de la puerta: bloqueada pesa más que ocupada; reservada = un movimiento va hacia ella.
          state: d.blocked ? 'blocked' : d.number ? 'occupied' : d.reserved_for ? 'reserved' : 'free',
          blockedReason: d.blocked_reason,
          equipment: d.number ? { number: d.number, carrier: d.carrier, loadState: d.load_state, status: d.status } : null,
        })),
        gate,
      };
    },
  });

  /** Minutos de estancia y de detención de cada equipo (dentro o ya salido). */
  async function equipmentWithTimes(db: Db, orgId: string, warehouseId: string, where: { inside: boolean; days: number }) {
    const free = await setting<number>(db, orgId, DETENTION_FREE_HOURS.key, warehouseId);
    const byCarrier = await setting<Record<string, number>>(db, orgId, DETENTION_BY_CARRIER.key, warehouseId);
    const rows = await db<{ id: string; number: string; kind: string; carrier: string | null; load_state: string; refrigerated: boolean; status: string;
      hold_reason: string | null; place: string | null; arrived_at: Date; departed_at: Date | null; appt_start: Date | null; appointment: string | null;
      seal_current: string | null; load_reference: string | null; load_status: string; driver_name: string | null; plate: string | null }[]>`
      SELECT e.id, e.number, e.kind, p.code AS carrier, e.load_state, e.refrigerated, e.status, e.hold_reason,
             coalesce(dl.code, s.code) AS place, e.arrived_at, e.departed_at, a.starts_at AS appt_start, coalesce(a.reference, a.id::text) AS appointment,
             e.seal_current, e.load_reference, e.load_status, e.driver_name, e.plate
      FROM wms.yard_equipment e LEFT JOIN wms.partner p ON p.id = e.carrier_id
      LEFT JOIN wms.yard_slot s ON s.id = e.slot_id LEFT JOIN wms.dock_door d ON d.id = e.door_id LEFT JOIN wms.location dl ON dl.id = d.location_id
      LEFT JOIN wms.dock_appointment a ON a.id = e.appointment_id
      WHERE e.warehouse_id = ${warehouseId}
        AND (CASE WHEN ${where.inside} THEN e.departed_at IS NULL ELSE e.arrived_at >= now() - make_interval(days => ${where.days}) END)
      ORDER BY e.arrived_at`;
    const now = Date.now();
    return rows.map((r) => {
      const end = r.departed_at?.getTime() ?? now;
      // La detención corre desde la llegada, o desde la cita si llegó antes de tiempo.
      const start = r.appt_start && r.appt_start.getTime() > r.arrived_at.getTime() ? r.appt_start.getTime() : r.arrived_at.getTime();
      const freeHours = (r.carrier && byCarrier[r.carrier] !== undefined) ? byCarrier[r.carrier]! : free;
      const dwellMinutes = Math.round((end - r.arrived_at.getTime()) / 60_000);
      const detentionMinutes = Math.max(0, Math.round((end - start) / 60_000 - freeHours * 60));
      return { ...r, dwellMinutes, freeHours, detentionMinutes };
    });
  }

  r.query({
    name: 'view.yard_equipment',
    description: m('Equipo en el patio (o también el que ya salió) con estancia, tiempo libre y minutos de detención.'),
    input: z.object({ warehouseCode: code, includeDeparted: z.boolean().default(false), days: z.number().int().min(1).max(365).default(7) }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return equipmentWithTimes(ctx.db, ctx.orgId, w.id, { inside: !i.includeDeparted, days: i.days });
    },
  });

  const moveSelect = (db: Db) => db`
    SELECT m.id, m.status, m.priority, e.number, pc.code AS carrier, e.load_state,
           coalesce(fdl.code, fs.code, 'caseta') AS from_location, coalesce(tdl.code, ts.code) AS to_location,
           u.display_name AS assigned_name, m.assigned_to, m.started_at, m.finished_at, m.exception, m.note, m.created_at
    FROM wms.yard_move m JOIN wms.yard_equipment e ON e.id = m.equipment_id LEFT JOIN wms.partner pc ON pc.id = e.carrier_id
    LEFT JOIN wms.yard_slot fs ON fs.id = e.slot_id LEFT JOIN wms.dock_door fd ON fd.id = e.door_id LEFT JOIN wms.location fdl ON fdl.id = fd.location_id
    LEFT JOIN wms.yard_slot ts ON ts.id = coalesce(m.final_slot_id, m.to_slot_id) LEFT JOIN wms.dock_door td ON td.id = coalesce(m.final_door_id, m.to_door_id)
    LEFT JOIN wms.location tdl ON tdl.id = td.location_id LEFT JOIN wms.app_user u ON u.id = m.assigned_to`;

  r.query({
    name: 'view.yard_moves',
    description: m('Movimientos del patio: pendientes (por prioridad) o terminados recientes.'),
    input: z.object({ warehouseCode: code, status: z.enum(['active', 'done', 'cancelled']).default('active') }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return ctx.db`${moveSelect(ctx.db)}
        WHERE m.warehouse_id = ${w.id}
          AND (CASE WHEN ${i.status} = 'active' THEN m.status IN ('open','assigned') ELSE m.status = ${i.status} END)
        ORDER BY m.priority, m.created_at DESC LIMIT 300`;
    },
  });

  r.query({
    name: 'view.yard_my_moves',
    description: m('Movimientos que el patiero tiene o puede tomar, en el formato de tareas de la pantalla RF.'),
    permission: 'yard.move_confirm',
    input: z.object({ warehouseCode: code, kind: z.string().optional() }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      // "sku" y "description" se reusan para que la pantalla RF muestre el equipo.
      return ctx.db`SELECT x.*, x.number AS sku, concat_ws(' · ', x.carrier, CASE x.load_state WHEN 'loaded' THEN ${t('cargado')}::text ELSE ${t('vacío')}::text END) AS description
        FROM (${moveSelect(ctx.db)} WHERE m.warehouse_id = ${w.id} AND m.status IN ('open','assigned')
          AND (m.assigned_to IS NULL OR m.assigned_to = ${ctx.actor.id})) x
        ORDER BY (x.assigned_to = ${ctx.actor.id}) DESC NULLS LAST, x.priority, x.created_at`;
    },
  });

  r.query({
    name: 'view.yard_history',
    description: m('Bitácora del patio: llegada, movimientos, sellos, retenciones y salida de un equipo (o de todo el patio).'),
    input: z.object({ warehouseCode: code, number: number.optional(), days: z.number().int().min(1).max(365).default(7) }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return ctx.db`
        SELECT ev.created_at, e.number, p.code AS carrier, ev.kind, ev.from_place, ev.to_place, ev.details, u.display_name AS by
        FROM wms.yard_event ev JOIN wms.yard_equipment e ON e.id = ev.equipment_id LEFT JOIN wms.partner p ON p.id = e.carrier_id
        LEFT JOIN wms.app_user u ON u.id = ev.created_by
        WHERE ev.warehouse_id = ${w.id} AND ev.created_at >= now() - make_interval(days => ${i.days})
          AND (${i.number ?? null}::text IS NULL OR upper(e.number) = upper(${i.number ?? null}))
        ORDER BY ev.created_at DESC, ev.id DESC LIMIT 500`;
    },
  });

  r.query({
    name: 'view.yard_alerts',
    description: m('Alertas del patio: estancia larga, detención corriendo, citas que no llegaron, retenidos y en espera, equipo equivocado en la puerta, equipo en una puerta distinta a la de su cita, cita terminada con el equipo aún en la puerta y puertas bloqueadas con equipo.'),
    input: z.object({ warehouseCode: code }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      const alerts: { kind: string; severity: 'high' | 'medium' | 'low'; message: string; number?: string; reference?: string }[] = [];
      const dwellLimit = await setting<number>(ctx.db, ctx.orgId, DWELL_ALERT_HOURS.key, w.id);
      for (const e of await equipmentWithTimes(ctx.db, ctx.orgId, w.id, { inside: true, days: 1 })) {
        const who = `${e.number}${e.carrier ? ` (${e.carrier})` : ''}`;
        if (e.dwellMinutes > dwellLimit * 60) {
          alerts.push({ kind: 'dwell', severity: 'medium', number: e.number, message: t('{who} lleva {round} h en el patio (límite {dwellLimit} h).', { who, round: Math.round(e.dwellMinutes / 60), dwellLimit }) });
        }
        if (e.detentionMinutes > 0) {
          alerts.push({ kind: 'detention', severity: 'high', number: e.number, message: t('{who} pasó su tiempo libre de {freeHours} h: {detentionMinutes} min de detención.', { who, freeHours: e.freeHours, detentionMinutes: e.detentionMinutes }) });
        }
        if (e.status === 'on_hold') alerts.push({ kind: 'on_hold', severity: 'high', number: e.number, message: t('{who} retenido: {hold_reason}.', { who, hold_reason: e.hold_reason ?? t('sin motivo') }) });
        if (e.status === 'waiting') alerts.push({ kind: 'waiting', severity: 'medium', number: e.number, message: t('{who} en espera: {hold_reason}.', { who, hold_reason: e.hold_reason ?? t('sin motivo') }) });
        if (!e.place) alerts.push({ kind: 'no_slot', severity: 'low', number: e.number, message: t('{who} sigue en caseta, sin cajón.', { who }) });
      }
      const late = await setting<number>(ctx.db, ctx.orgId, APPT_LATE_MIN.key, w.id);
      const noShows = await ctx.db<{ reference: string | null; id: string; starts_at: Date; dock: string }[]>`
        SELECT a.reference, a.id, a.starts_at, l.code AS dock FROM wms.dock_appointment a JOIN wms.location l ON l.id = a.dock_location_id
        WHERE a.warehouse_id = ${w.id} AND (a.status = 'no_show' AND a.starts_at > now() - interval '1 day'
           OR a.status = 'scheduled' AND a.starts_at + make_interval(mins => ${late}) < now() AND a.starts_at > now() - interval '7 days')
        ORDER BY a.starts_at`;
      for (const a of noShows) {
        alerts.push({ kind: 'no_show', severity: 'medium', reference: a.reference ?? a.id, message: t('La cita {reference} ({dock}, {starts_at}) no llegó.', { reference: a.reference ?? a.id, dock: a.dock, starts_at: a.starts_at.toISOString() }) });
      }
      // Excepciones de cita: equipo en la puerta que no es el de la cita activa, o cita ya terminada con su equipo aún en la puerta.
      const doors = await ctx.db<{ door: string; number: string; carrier: string | null; own_status: string | null; own_ref: string | null; own_door: boolean; active_ref: string | null }[]>`
        SELECT l.code AS door, e.number, p.code AS carrier, oa.status AS own_status, coalesce(oa.reference, oa.id::text) AS own_ref,
               (oa.dock_location_id = d.location_id) AS own_door,
               (SELECT coalesce(a.reference, a.id::text) FROM wms.dock_appointment a WHERE a.dock_location_id = d.location_id AND a.status = 'arrived'
                  AND a.id IS DISTINCT FROM e.appointment_id LIMIT 1) AS active_ref
        FROM wms.yard_equipment e JOIN wms.dock_door d ON d.id = e.door_id JOIN wms.location l ON l.id = d.location_id
        LEFT JOIN wms.partner p ON p.id = e.carrier_id LEFT JOIN wms.dock_appointment oa ON oa.id = e.appointment_id
        WHERE e.warehouse_id = ${w.id} AND e.departed_at IS NULL`;
      for (const d of doors) {
        const who = `${d.number}${d.carrier ? ` (${d.carrier})` : ''}`;
        if (d.active_ref) alerts.push({ kind: 'wrong_equipment_at_door', severity: 'high', number: d.number, reference: d.active_ref, message: t('Equipo equivocado en la puerta {door}: está {who} y la cita activa es {active_ref}.', { door: d.door, who, active_ref: d.active_ref }) });
        if (d.own_status === 'arrived' && d.own_door === false) alerts.push({ kind: 'appointment_door_mismatch', severity: 'medium', number: d.number, reference: d.own_ref ?? undefined, message: t('{who} está en la puerta {door}, pero su cita {own_ref} es en otra puerta.', { who, door: d.door, own_ref: d.own_ref }) });
        if (d.own_status === 'done') alerts.push({ kind: 'appointment_done_at_door', severity: 'medium', number: d.number, reference: d.own_ref ?? undefined, message: t('La cita {own_ref} ya terminó y {who} sigue en la puerta {door}.', { own_ref: d.own_ref, who, door: d.door }) });
      }
      const blocked = await ctx.db<{ door: string; number: string; reason: string | null }[]>`
        SELECT l.code AS door, e.number, d.blocked_reason AS reason FROM wms.dock_door d JOIN wms.location l ON l.id = d.location_id
        JOIN wms.yard_equipment e ON e.door_id = d.id AND e.departed_at IS NULL WHERE d.warehouse_id = ${w.id} AND d.blocked_at IS NOT NULL`;
      for (const b of blocked) alerts.push({ kind: 'blocked_door_occupied', severity: 'medium', number: b.number, message: t('La puerta {door} está bloqueada ({reason}) con {number} dentro.', { door: b.door, reason: b.reason, number: b.number }) });
      const order = { high: 0, medium: 1, low: 2 };
      return alerts.sort((a, b) => order[a.severity] - order[b.severity]);
    },
  });
}
