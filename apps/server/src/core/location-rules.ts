// Reglas de ubicación: qué puede entrar o salir de una ubicación.
//
// Todas las reglas físicas y de compatibilidad viven aquí, en un solo lugar,
// y las llama applyMovement (core/inventory.ts). Así aplican igual a recibir,
// acomodar, mover, surtir, reabastecer, contar o importar, sin que cada
// proceso tenga que acordarse de validarlas. El sugeridor de acomodo
// (core/putaway.ts) usa las mismas funciones para no sugerir algo que después
// se rechazaría.
//
// Reglas que se revisan en el DESTINO:
//   1. Compatibilidad producto-ubicación: clase de temperatura, controlados,
//      peligrosos (ubicación apta y tabla de segregación por ubicación o zona).
//   2. Slot fijo: una ubicación dedicada no acepta otros artículos.
//   3. Mezclas: artículos, lotes, caducidades y dueños (y caducidades en
//      ubicaciones de surtido, por ajuste).
//   4. Capacidad: unidades, peso, volumen y por unidad de medida (tarimas),
//      y carga por nivel y por bahía del rack.
//   5. Ubicación dividida en compartimentos: se guarda en el compartimento.
//   6. Grupos de almacenamiento: restricciones de zona/ubicación y matriz de
//      compatibilidad entre grupos (core/storage-groups.ts).
//   7. Normas de seguridad (core/location-safety.ts): que la unidad quepa,
//      peso por altura del equipo, pesados abajo (por altura y por nivel),
//      alto máximo de estiba y datos faltantes (avisar o bloquear).
//   8. Reglas propias registradas con registerDestinationRule (punto de
//      enganche para el motor de reglas del usuario).
// Si una norma de política rechaza, un supervisor puede autorizar una
// excepción (core/safety-exceptions.ts); los límites físicos no la tienen.
// Reglas de bloqueo (origen y destino): entrada, salida, ambas o congelada.
import { z } from 'zod';
import type { Db } from '../db/client.js';
import { defineSetting, resolveSetting } from './config.js';
import { conflict } from './errors.js';
import { bayLimitKg, itemPacks, levelLimitKg, orgHasSafetySettings, readRack, safetyViolation, type RackInfo } from './location-safety.js';
import { orgHasGroupRules, storageGroupViolation } from './storage-groups.js';
import { m, t } from '../idiomas/index.js';

// ---------------------------------------------------------------------
// Ajustes multinivel de este bloque
// ---------------------------------------------------------------------

export const ENFORCE_TEMPERATURE = defineSetting({
  key: 'location.enforce_temperature_class',
  label: m('Respetar clase de temperatura'),
  description: m('Si está activo, un artículo refrigerado o congelado solo se guarda en ubicaciones de su misma clase de temperatura (y uno de ambiente no va a cámara).'),
  default: true,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'zone', 'location', 'item_class', 'item'],
});

export const HAZMAT_REQUIRES_APPROVED = defineSetting({
  key: 'location.hazmat_requires_approved_location',
  label: m('Peligrosos solo en ubicaciones aptas'),
  description: m('Si está activo, un artículo con clase de riesgo solo se guarda en ubicaciones marcadas como aptas para peligrosos.'),
  default: false,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'zone', 'item_class', 'item'],
});

export const CAPACITY_REQUIRES_ITEM_DATA = defineSetting({
  key: 'location.capacity_requires_item_data',
  label: m('Exigir peso y medidas para validar capacidad'),
  description: m('Si está activo y la ubicación tiene límite de peso, volumen o tarimas, se rechaza el artículo que no tenga ese dato en el maestro. Si no, el artículo sin dato no cuenta para ese límite.'),
  default: false,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'zone', 'location', 'item_class', 'item'],
});

export const CATCH_WEIGHT_TOLERANCE = defineSetting({
  key: 'item.catch_weight_tolerance_pct',
  label: m('Tolerancia de peso variable (%)'),
  description: m('Cuánto puede variar el peso real por unidad contra el peso nominal del artículo antes de rechazar la captura.'),
  default: 10,
  schema: z.number().min(0).max(100),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const CATCH_WEIGHT_CAPTURE = defineSetting({
  key: 'item.catch_weight_capture',
  label: m('Captura de peso real'),
  description: m('Para artículos de peso variable: si el peso real es obligatorio al recibir y al surtir, o si se usa el nominal cuando no se captura.'),
  default: 'required' as 'required' | 'optional',
  schema: z.enum(['required', 'optional']),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const INBOUND_MIN_SHELF_LIFE_DAYS = defineSetting({
  key: 'inbound.min_remaining_shelf_life_days',
  label: m('Vida útil mínima al recibir (días)'),
  description: m('Días de vida que debe tener un lote al recibirlo. Si caduca antes, se rechaza la recepción.'),
  default: 0,
  schema: z.number().int().min(0).max(3650),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const ENFORCE_STORAGE_GROUPS = defineSetting({
  key: 'location.enforce_storage_groups',
  label: m('Respetar grupos de almacenamiento'),
  description: m('Si está activo, se aplican las restricciones de grupos por zona o ubicación (solo / no acepta) y la matriz de compatibilidad entre grupos (seco y húmedo, alérgenos, químicos y alimentos...).'),
  default: true,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'zone', 'location', 'item_class', 'item'],
});

export const PICK_FORBID_MIXED_EXPIRY = defineSetting({
  key: 'location.pick_forbid_mixed_expiry',
  label: m('No mezclar caducidades en surtido'),
  description: m('En ubicaciones de surtido no se juntan lotes del mismo artículo con distinta caducidad (el surtidor tomaría el que tenga a la mano y se rompe FEFO). Aplica aunque la ubicación permita mezclar caducidades.'),
  default: false,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'zone', 'location', 'item_class', 'item'],
});

export const HEAVY_ITEM_KG = defineSetting({
  key: 'location.heavy_item_kg',
  label: m('Peso desde el que un artículo es pesado (kg)'),
  description: m('Una pieza (unidad base) que pesa esto o más se considera pesada: el acomodo la manda a niveles bajos y, si se configura una altura o un nivel máximo, no se acepta más arriba.'),
  default: 23,
  schema: z.number().positive().max(5000),
  scopes: ['org', 'warehouse', 'item_class', 'item'],
});

export const HEAVY_MAX_FLOOR_HEIGHT_CM = defineSetting({
  key: 'location.heavy_max_floor_height_cm',
  label: m('Altura máxima para pesados (cm)'),
  description: m('Un artículo pesado no se guarda en ubicaciones cuya base esté más arriba de esta altura desde el piso (la de la ubicación o la de su nivel en el rack). Un supervisor puede autorizar una excepción. 0 = sin límite.'),
  default: 0,
  schema: z.number().min(0).max(5000),
  scopes: ['org', 'warehouse', 'zone', 'item_class', 'item'],
});

// ---------------------------------------------------------------------
// Tipos y textos
// ---------------------------------------------------------------------

/** Roles donde el producto se guarda (y por eso importan temperatura, peligrosos y controlados). */
export const STORAGE_ROLES = ['storage', 'pick', 'quarantine', 'returns'];

/** Movimientos que pasan aunque la ubicación esté bloqueada (no congelada). */
const LOCK_EXEMPT_TYPES = ['count', 'correct', 'void'];

export const TEMPERATURE_LABEL: Record<string, string> = { ambient: m('de ambiente'), refrigerated: m('refrigerado'), frozen: m('congelado') };
export const LOCK_REASON_LABEL: Record<string, string> = {
  damaged: m('dañada'), count: m('conteo'), maintenance: m('mantenimiento'), quality: m('calidad'), security: m('seguridad'), other: m('otro'),
};

export interface LocationFull {
  id: string;
  warehouse_id: string;
  zone_id: string;
  code: string;
  role: string;
  archived_at: Date | null;
  max_units: number | null;
  max_weight_kg: number | null;
  max_volume_m3: number | null;
  height_cm: number | null;
  width_cm: number | null;
  depth_cm: number | null;
  capacity_uom: string | null;
  capacity_uom_qty: number | null;
  allow_mixed_items: boolean;
  allow_mixed_lots: boolean;
  allow_mixed_owners: boolean;
  allow_mixed_expiry: boolean;
  temperature_class: string;
  controlled: boolean;
  hazmat_approved: boolean;
  // Jerarquía física (030) y compartimentos, rack y altura (110).
  aisle: string | null;
  bay: string | null;
  level: string | null;
  parent_location_id: string | null;
  rack_id: string | null;
  floor_height_cm: number | null;
  // Tipo de ubicación (nivel "tipo de ubicación" de la configuración multinivel).
  location_type_id: string | null;
  // Tipo físico (pallet_single, shelf, floor...): las normas de seguridad lo usan.
  kind: string;
}

export interface ItemFull {
  id: string;
  sku: string;
  owner_id: string;
  base_uom: string;
  lot_controlled: boolean;
  serial_controlled: boolean;
  archived_at: Date | null;
  weight_kg: number | null;
  length_cm: number | null;
  width_cm: number | null;
  height_cm: number | null;
  temperature_class: string;
  hazard_class: string | null;
  controlled: boolean;
  catch_weight: boolean;
}

/** Columnas que leen getLocation/putaway; se usan en varias consultas. */
export const LOCATION_COLUMNS = [
  'id', 'warehouse_id', 'zone_id', 'code', 'role', 'archived_at', 'max_units', 'max_weight_kg', 'max_volume_m3',
  'height_cm', 'width_cm', 'depth_cm', 'capacity_uom', 'capacity_uom_qty', 'allow_mixed_items', 'allow_mixed_lots',
  'allow_mixed_owners', 'allow_mixed_expiry', 'temperature_class', 'controlled', 'hazmat_approved',
  'aisle', 'bay', 'level', 'parent_location_id', 'rack_id', 'floor_height_cm', 'location_type_id', 'kind',
];

/** Capacidad de volumen de la ubicación: la explícita o alto x ancho x fondo. */
export function locationVolumeM3(loc: Pick<LocationFull, 'max_volume_m3' | 'height_cm' | 'width_cm' | 'depth_cm'>): number | null {
  if (loc.max_volume_m3 != null) return Number(loc.max_volume_m3);
  if (loc.height_cm != null && loc.width_cm != null && loc.depth_cm != null) {
    return (Number(loc.height_cm) * Number(loc.width_cm) * Number(loc.depth_cm)) / 1_000_000;
  }
  return null;
}

const round = (n: number, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

// ---------------------------------------------------------------------
// Bloqueos
// ---------------------------------------------------------------------

export interface ActiveLock { location_id: string; direction: string; reason_code: string; note: string | null }

export async function activeLocks(db: Db, locationIds: string[]): Promise<ActiveLock[]> {
  if (!locationIds.length) return [];
  return db<ActiveLock[]>`
    SELECT location_id, direction, reason_code, note FROM wms.location_lock
    WHERE location_id = ANY(${locationIds}::uuid[]) AND released_at IS NULL
    ORDER BY created_at`;
}

const lockText = (l: ActiveLock) => t('motivo: {reason}', { reason: t(LOCK_REASON_LABEL[l.reason_code] ?? l.reason_code) + (l.note ? `, ${l.note}` : '') });

/**
 * Revisa bloqueos de origen y destino. Lanza error claro si no se puede.
 * - Congelada: nada entra ni sale; solo se registran los ajustes del conteo
 *   (se congela justamente para contar sin que el inventario se mueva).
 * - Bloqueo de entrada / salida / ambos: pasan los ajustes de conteo y las
 *   correcciones de errores humanos (para poder arreglar lo que quedó mal).
 * - Un cambio de estado en la misma ubicación no es entrada ni salida física.
 */
export async function assertLocksAllow(db: Db, p: {
  type: string; from: { id: string; code: string } | null; to: { id: string; code: string } | null;
  /** Bloqueos activos de origen y destino si ya se leyeron (applyMovement los pide junto con las ubicaciones). */
  locks?: ActiveLock[];
}): Promise<void> {
  const ids = [p.from?.id, p.to?.id].filter((x): x is string => !!x);
  const locks = p.locks ?? await activeLocks(db, ids);
  if (!locks.length) return;
  const same = !!p.from && !!p.to && p.from.id === p.to.id;
  const exempt = LOCK_EXEMPT_TYPES.includes(p.type);
  for (const loc of [p.from, p.to]) {
    if (!loc) continue;
    const frozen = locks.find((l) => l.location_id === loc.id && l.direction === 'frozen');
    if (frozen && p.type !== 'count') {
      throw conflict(t('La ubicación {code} está congelada ({frozen}): no acepta movimientos hasta que se descongele.', { code: loc.code, frozen: lockText(frozen) }),
        { locationId: loc.id, lock: 'frozen' });
    }
  }
  if (same || exempt) return;
  if (p.from) {
    const l = locks.find((x) => x.location_id === p.from!.id && (x.direction === 'outbound' || x.direction === 'both'));
    if (l) throw conflict(t('La ubicación {code} está bloqueada para salidas ({l}).', { code: p.from.code, l: lockText(l) }), { locationId: p.from.id, lock: l.direction });
  }
  if (p.to) {
    const l = locks.find((x) => x.location_id === p.to!.id && (x.direction === 'inbound' || x.direction === 'both'));
    if (l) throw conflict(t('La ubicación {code} está bloqueada para entradas ({l}).', { code: p.to.code, l: lockText(l) }), { locationId: p.to.id, lock: l.direction });
  }
}

// ---------------------------------------------------------------------
// Reglas de destino
// ---------------------------------------------------------------------

export interface Violation { rule: string; message: string }

interface ContentRow {
  item_id: string;
  sku: string;
  owner_id: string;
  lot_id: string | null;
  expiry: string | null;
  qty: number;
  hazard_class: string | null;
}

interface UomRow { item_id: string; uom: string; factor: number; weight_kg: number | null; length_cm: number | null; width_cm: number | null; height_cm: number | null }

/** Peso por unidad base: el del artículo o, si falta, el de un empaque entre su factor. */
function unitWeight(item: Pick<ItemFull, 'id' | 'weight_kg'>, uoms: UomRow[]): number | null {
  if (item.weight_kg != null) return Number(item.weight_kg);
  const u = uoms.find((x) => x.item_id === item.id && x.weight_kg != null);
  return u ? Number(u.weight_kg) / Number(u.factor) : null;
}

/** Volumen por unidad base en m³: medidas del artículo o de un empaque entre su factor. */
function unitVolume(item: Pick<ItemFull, 'id' | 'length_cm' | 'width_cm' | 'height_cm'>, uoms: UomRow[]): number | null {
  if (item.length_cm != null && item.width_cm != null && item.height_cm != null) {
    return (Number(item.length_cm) * Number(item.width_cm) * Number(item.height_cm)) / 1_000_000;
  }
  const u = uoms.find((x) => x.item_id === item.id && x.length_cm != null && x.width_cm != null && x.height_cm != null);
  return u ? (Number(u.length_cm) * Number(u.width_cm) * Number(u.height_cm)) / 1_000_000 / Number(u.factor) : null;
}

// ---------------------------------------------------------------------
// Punto de enganche para reglas propias (motor de reglas del usuario)
// ---------------------------------------------------------------------

/** Lo que recibe una regla de destino. */
export interface DestinationInput { loc: LocationFull; item: ItemFull; ownerId: string; lotId: string | null; qty: number }
export type DestinationRule = (db: Db, orgId: string, p: DestinationInput) => Promise<Violation | null>;
const extraDestinationRules: DestinationRule[] = [];

/**
 * Registra una regla de destino adicional. Se evalúa al final de
 * destinationViolation, después de todas las reglas del núcleo, así que
 * aplica a todos los movimientos (applyMovement) y al sugeridor de acomodo.
 * Uso, en una sola línea desde el módulo que la define:
 *   registerDestinationRule(async (db, orgId, p) => miRegla(db, orgId, p));
 * Debe devolver { rule, message } para rechazar o null para dejar pasar.
 * Devuelve una función que la quita (útil en pruebas).
 */
export function registerDestinationRule(rule: DestinationRule): () => void {
  extraDestinationRules.push(rule);
  return () => {
    const i = extraDestinationRules.indexOf(rule);
    if (i >= 0) extraDestinationRules.splice(i, 1);
  };
}

/** Cuántas reglas de destino hay registradas (el camino rápido de mover no las corre). */
export function destinationRuleCount(): number {
  return extraDestinationRules.length;
}

/** Corre las reglas registradas; la primera que rechace gana. */
async function customDestinationRules(db: Db, orgId: string, p: DestinationInput): Promise<Violation | null> {
  for (const rule of extraDestinationRules) {
    const v = await rule(db, orgId, p);
    if (v) return v;
  }
  return null;
}

/** Opciones de destinationViolation (todas opcionales). */
export interface DestinationOptions {
  /** Normas de seguridad que se saltan por una excepción autorizada (core/safety-exceptions.ts). */
  skipRules?: string[];
  /** Tipo de movimiento: count, correct y void solo avisan en las normas de seguridad. */
  movementType?: string;
  /** Dónde dejar avisos (datos faltantes). Solo los movimientos reales lo pasan. */
  onWarning?: (message: string) => void;
  /**
   * Contar también lo que ya va en camino (tareas de acomodo, reabasto o
   * movimiento abiertas hacia la ubicación). Lo usa el sugeridor de acomodo
   * para no ofrecer dos veces el mismo hueco de peso o volumen.
   */
  inTransit?: boolean;
}

/**
 * Revisa si `qty` unidades de `item` (dueño, lote) pueden entrar a `loc`.
 * Devuelve la primera regla que no se cumple, o null si todo está bien.
 * No toma en cuenta cambios de estado en la misma ubicación (eso lo decide quien llama).
 */
export async function destinationViolation(db: Db, orgId: string, p: {
  loc: LocationFull; item: ItemFull; ownerId: string; lotId: string | null; qty: number;
} & DestinationOptions): Promise<Violation | null> {
  const { loc, item } = p;
  const storageLike = STORAGE_ROLES.includes(loc.role);
  const sctx = { locationId: loc.id, itemId: item.id };

  // 1) Compatibilidad producto-ubicación.
  if (storageLike && item.temperature_class !== loc.temperature_class) {
    if ((await resolveSetting<boolean>(db, orgId, ENFORCE_TEMPERATURE.key, sctx)).value) {
      return {
        rule: 'temperature',
        message: t('{sku} es {temperature_class} y la ubicación {code} es {temperature_class2}.', { sku: item.sku, temperature_class: t(TEMPERATURE_LABEL[item.temperature_class]!), code: loc.code, temperature_class2: t(TEMPERATURE_LABEL[loc.temperature_class]!) }),
      };
    }
  }
  if (storageLike && item.controlled && !loc.controlled) {
    return { rule: 'controlled', message: t('{sku} es un artículo controlado: solo se guarda en ubicaciones controladas y {code} no lo es.', { sku: item.sku, code: loc.code }) };
  }
  if (item.hazard_class && storageLike && !loc.hazmat_approved) {
    if ((await resolveSetting<boolean>(db, orgId, HAZMAT_REQUIRES_APPROVED.key, { zoneId: loc.zone_id, warehouseId: loc.warehouse_id, itemId: item.id })).value) {
      return { rule: 'hazmat_location', message: t('{sku} es material peligroso (clase {hazard_class}) y la ubicación {code} no está marcada como apta para peligrosos.', { sku: item.sku, hazard_class: item.hazard_class, code: loc.code }) };
    }
  }

  // Lo que leen las reglas de abajo se pide junto, en una sola ida y vuelta a
  // la base (esto corre en cada movimiento): el contenido actual de la
  // ubicación, sus compartimentos, si la organización tiene reglas de grupos
  // de almacenamiento y los slots exclusivos. Las reglas se revisan después en
  // el mismo orden de siempre.
  // También se piden aquí los empaques del artículo y el rack, que usan la
  // carga del rack y las normas de seguridad. Las normas de seguridad solo
  // pueden aplicar si la ubicación tiene algún dato físico (medidas, rack,
  // altura, peso máximo) o si la organización configuró alguna norma; si no,
  // se saltan sin consultar nada más (esto corre en cada movimiento).
  const physicalData = loc.height_cm != null || loc.width_cm != null || loc.depth_cm != null || loc.rack_id != null
    || loc.floor_height_cm != null || loc.max_weight_kg != null;
  const [stored, onTheWay, children, hasGroupRules, slots, packs, rack, safetySettings] = await Promise.all([
    db<ContentRow[]>`
      SELECT b.item_id, i.sku, b.owner_id, b.lot_id, lt.expiry_date::text AS expiry, b.qty::float AS qty, i.hazard_class
      FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id LEFT JOIN wms.lot lt ON lt.id = b.lot_id
      WHERE b.location_id = ${loc.id} AND b.qty > 0`,
    // Lo que va en camino (solo el sugeridor lo pide): cuenta como si ya estuviera.
    p.inTransit ? db<ContentRow[]>`
      SELECT t.item_id, i.sku, coalesce(t.owner_id, i.owner_id) AS owner_id, t.lot_id, lt.expiry_date::text AS expiry,
             (t.qty - t.done_qty)::float AS qty, i.hazard_class
      FROM wms.task t JOIN wms.item i ON i.id = t.item_id LEFT JOIN wms.lot lt ON lt.id = t.lot_id
      WHERE t.to_location_id = ${loc.id} AND t.status IN ('open','assigned','in_progress')
        AND t.kind IN ('putaway','replenish','move') AND t.qty > t.done_qty` : Promise.resolve([] as ContentRow[]),
    db<{ code: string }[]>`
      SELECT code FROM wms.location WHERE parent_location_id = ${loc.id} AND archived_at IS NULL ORDER BY code LIMIT 6`,
    orgHasGroupRules(db, orgId),
    db<{ item_id: string; sku: string }[]>`
      SELECT s.item_id, i.sku FROM wms.location_slot s JOIN wms.item i ON i.id = s.item_id
      WHERE s.location_id = ${loc.id} AND s.archived_at IS NULL AND s.exclusive`,
    storageLike && physicalData ? itemPacks(db, item.id) : Promise.resolve(null),
    loc.rack_id ? readRack(db, loc.rack_id) : Promise.resolve(null),
    storageLike && !physicalData ? orgHasSafetySettings(db, orgId) : Promise.resolve(false),
  ]);
  const content = [...stored, ...onTheWay];

  // Segregación de peligrosos: clases incompatibles en la misma ubicación o zona.
  if (item.hazard_class && storageLike) {
    const rules = await db<{ other: string; separation: string }[]>`
      SELECT CASE WHEN class_a = ${item.hazard_class} THEN class_b ELSE class_a END AS other, separation
      FROM wms.hazard_incompatibility
      WHERE org_id = ${orgId} AND archived_at IS NULL AND (class_a = ${item.hazard_class} OR class_b = ${item.hazard_class})`;
    for (const r of rules) {
      const here = content.find((c) => c.hazard_class === r.other);
      if (here) {
        return { rule: 'hazmat_segregation', message: t('{sku} (clase {hazard_class}) es incompatible con {sku2} (clase {other}) que ya está en {code}.', { sku: item.sku, hazard_class: item.hazard_class, sku2: here.sku, other: r.other, code: loc.code }) };
      }
      if (r.separation === 'zone') {
        const [inZone] = await db<{ sku: string; code: string }[]>`
          SELECT i.sku, l.code FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id JOIN wms.location l ON l.id = b.location_id
          WHERE l.zone_id = ${loc.zone_id} AND b.qty > 0 AND i.hazard_class = ${r.other} LIMIT 1`;
        if (inZone) {
          return { rule: 'hazmat_segregation', message: t('{sku} (clase {hazard_class}) no puede estar en la misma zona que {sku2} (clase {other}, en {code}).', { sku: item.sku, hazard_class: item.hazard_class, sku2: inZone.sku, other: r.other, code: inZone.code }) };
        }
      }
    }
  }

  // Ubicación dividida en compartimentos: lo que entra va a un compartimento.
  if (children.length) {
    return { rule: 'divided', message: t('La ubicación {code} está dividida en compartimentos: guarda en {children}.', { code: loc.code, children: children.map((c) => c.code).join(', ') }) };
  }

  // Grupos de almacenamiento: restricciones y matriz de compatibilidad.
  // Camino rápido: si la organización no tiene ninguna restricción ni regla de
  // matriz, ningún grupo puede bloquear y nos ahorramos sus consultas (esto
  // corre en cada movimiento; ver docs/cumplimiento.md, sección 9).
  if (hasGroupRules && (await resolveSetting<boolean>(db, orgId, ENFORCE_STORAGE_GROUPS.key, sctx)).value) {
    const g = await storageGroupViolation(db, orgId, { loc, itemId: item.id, sku: item.sku, storageRoles: STORAGE_ROLES });
    if (g) return g;
  }

  // 2) Slot fijo exclusivo para otro artículo.
  if (slots.length && !slots.some((s) => s.item_id === item.id)) {
    return { rule: 'slot', message: t('La ubicación {code} es slot fijo de {slots}: no acepta {sku}.', { code: loc.code, slots: slots.map((s) => s.sku).join(', '), sku: item.sku }) };
  }

  // 3) Mezclas.
  if (!loc.allow_mixed_items) {
    const other = content.find((c) => c.item_id !== item.id);
    if (other) return { rule: 'mixed_items', message: t('La ubicación {code} no admite mezclar artículos (ya tiene {sku}).', { code: loc.code, sku: other.sku }) };
  }
  if (!loc.allow_mixed_lots && content.some((c) => c.item_id === item.id && (c.lot_id ?? null) !== p.lotId)) {
    return { rule: 'mixed_lots', message: t('La ubicación {code} no admite mezclar lotes.', { code: loc.code }) };
  }
  if (!loc.allow_mixed_owners && content.some((c) => c.owner_id !== p.ownerId)) {
    return { rule: 'mixed_owners', message: t('La ubicación {code} no admite mezclar dueños: ya tiene inventario de otro dueño.', { code: loc.code }) };
  }
  // En surtido, el ajuste puede prohibir mezclar caducidades aunque la ubicación lo permita.
  const noExpiryMix = !loc.allow_mixed_expiry || (loc.role === 'pick' && content.some((c) => c.item_id === item.id)
    && (await resolveSetting<boolean>(db, orgId, PICK_FORBID_MIXED_EXPIRY.key, sctx)).value);
  if (noExpiryMix) {
    const [lot] = p.lotId ? await db<{ expiry: string | null }[]>`SELECT expiry_date::text AS expiry FROM wms.lot WHERE id = ${p.lotId}` : [];
    const expiry = lot?.expiry ?? null;
    const diff = content.find((c) => c.item_id === item.id && (c.expiry ?? null) !== expiry);
    if (diff) {
      return { rule: 'mixed_expiry', message: t('La ubicación {code} no admite mezclar caducidades: tiene {expiry} y entra {expiry2}.', { code: loc.code, expiry: diff.expiry ?? t('sin caducidad'), expiry2: expiry ?? t('sin caducidad') }) };
    }
  }

  // 4) Capacidad.
  if (loc.max_units != null) {
    const current = content.reduce((s, c) => s + c.qty, 0);
    if (current + p.qty > Number(loc.max_units)) {
      return { rule: 'capacity_units', message: t('La ubicación {code} no tiene capacidad: ocupa {current} de {max_units} unidades y entran {qty}.', { code: loc.code, current, max_units: Number(loc.max_units), qty: p.qty }) };
    }
  }
  const maxVolume = locationVolumeM3(loc);
  if (loc.max_weight_kg != null || maxVolume != null || loc.capacity_uom) {
    const itemIds = [...new Set([item.id, ...content.map((c) => c.item_id)])];
    const others = await db<ItemFull[]>`
      SELECT id, sku, weight_kg, length_cm, width_cm, height_cm, base_uom FROM wms.item WHERE id = ANY(${itemIds}::uuid[])`;
    const uoms = await db<UomRow[]>`
      SELECT item_id, uom, factor::float, weight_kg::float, length_cm::float, width_cm::float, height_cm::float
      FROM wms.item_uom WHERE item_id = ANY(${itemIds}::uuid[]) ORDER BY factor`;
    const byId = new Map(others.map((o) => [o.id, o]));
    // Cantidad total por artículo después del movimiento.
    const qtyByItem = new Map<string, number>();
    for (const c of content) qtyByItem.set(c.item_id, (qtyByItem.get(c.item_id) ?? 0) + c.qty);
    qtyByItem.set(item.id, (qtyByItem.get(item.id) ?? 0) + p.qty);
    let strict: boolean | null = null;
    const needData = async () => (strict ??= (await resolveSetting<boolean>(db, orgId, CAPACITY_REQUIRES_ITEM_DATA.key, sctx)).value);

    if (loc.max_weight_kg != null) {
      let total = 0;
      for (const [id, q] of qtyByItem) {
        const w = unitWeight(byId.get(id)!, uoms);
        if (w == null) {
          if (id === item.id && (await needData())) return { rule: 'capacity_weight', message: t('{sku} no tiene peso en el maestro y la ubicación {code} tiene límite de peso: captura el peso del artículo.', { sku: item.sku, code: loc.code }) };
          continue;
        }
        total += w * q;
      }
      if (total > Number(loc.max_weight_kg) + 1e-9) {
        return { rule: 'capacity_weight', message: t('La ubicación {code} no aguanta el peso: quedaría con {total} kg de {max_weight_kg} kg.', { code: loc.code, total: round(total, 2), max_weight_kg: Number(loc.max_weight_kg) }) };
      }
    }
    if (maxVolume != null) {
      let total = 0;
      for (const [id, q] of qtyByItem) {
        const v = unitVolume(byId.get(id)!, uoms);
        if (v == null) {
          if (id === item.id && (await needData())) return { rule: 'capacity_volume', message: t('{sku} no tiene medidas en el maestro y la ubicación {code} tiene límite de volumen: captura largo, ancho y alto.', { sku: item.sku, code: loc.code }) };
          continue;
        }
        total += v * q;
      }
      if (total > maxVolume + 1e-9) {
        return { rule: 'capacity_volume', message: t('La ubicación {code} no tiene espacio: quedaría con {total} m³ de {maxVolume} m³.', { code: loc.code, total: round(total), maxVolume: round(maxVolume) }) };
      }
    }
    if (loc.capacity_uom && loc.capacity_uom_qty != null) {
      // Cada artículo ocupa empaques completos: 1.2 tarimas ocupan 2 posiciones de tarima.
      let used = 0;
      for (const [id, q] of qtyByItem) {
        const it = byId.get(id)!;
        const factor = it.base_uom === loc.capacity_uom ? 1 : uoms.find((u) => u.item_id === id && u.uom === loc.capacity_uom)?.factor;
        if (factor == null) {
          if (id === item.id && (await needData())) return { rule: 'capacity_uom', message: t('{sku} no tiene la unidad {capacity_uom}; captura su factor para validar la capacidad de {code}.', { sku: item.sku, capacity_uom: loc.capacity_uom, code: loc.code }) };
          continue;
        }
        used += Math.ceil(q / Number(factor) - 1e-9);
      }
      if (used > Number(loc.capacity_uom_qty)) {
        return { rule: 'capacity_uom', message: t('La ubicación {code} admite {capacity_uom_qty} {capacity_uom} y quedaría con {used}.', { code: loc.code, capacity_uom_qty: Number(loc.capacity_uom_qty), capacity_uom: loc.capacity_uom, used }) };
      }
    }
  }

  // 5) Carga del rack: por nivel (par de largueros) y por bahía o marco.
  if (rack) {
    const v = await rackLoadViolation(db, orgId, { loc, item, qty: p.qty, rack, inTransit: !!p.inTransit });
    if (v) return v;
  }

  // 6) Normas de seguridad por ubicación (core/location-safety.ts): que quepa,
  //    peso por altura del equipo, pesados abajo, alto de estiba y datos faltantes.
  if (storageLike && (physicalData || safetySettings)) {
    // Sin datos físicos los empaques no se pidieron arriba: se piden ahora (caso raro).
    const itemPackRows = packs ?? await itemPacks(db, item.id);
    const v = await safetyViolation(db, orgId, {
      loc, item, qty: p.qty, pieceKg: unitWeight(item, itemPackRows), packs: itemPackRows, rack,
      skipRules: p.skipRules, movementType: p.movementType, onWarning: p.onWarning,
    });
    if (v) return v;
  }

  // 7) Reglas propias registradas (motor de reglas del usuario).
  return customDestinationRules(db, orgId, p);
}

/**
 * Carga del rack. Los largueros de un nivel aguantan su carga de placa (la de
 * ese nivel o la general) entre todas sus posiciones, y la bahía completa la
 * menor entre su carga y la de un marco. Se suma el peso de lo que ya está en
 * esas ubicaciones (y lo que va en camino, si se pide) más lo que entra. Lo
 * que no tiene peso en el maestro no cuenta (la regla de capacidad por peso y
 * el aviso de datos faltantes deciden si eso se permite). Es un límite
 * físico: no tiene excepción.
 */
async function rackLoadViolation(db: Db, _orgId: string, p: { loc: LocationFull; item: ItemFull; qty: number; rack: RackInfo; inTransit: boolean }): Promise<Violation | null> {
  const { rack } = p;
  const levelKg = levelLimitKg(rack, p.loc.level);
  const bay = bayLimitKg(rack);
  if (levelKg == null && bay == null) return null;
  const uoms = await db<UomRow[]>`
    SELECT item_id, uom, factor::float, weight_kg::float, length_cm::float, width_cm::float, height_cm::float
    FROM wms.item_uom WHERE item_id = ${p.item.id} ORDER BY factor`;
  const incoming = unitWeight(p.item, uoms);
  // Peso actual por nivel del rack (pieza x cantidad, con el peso del empaque si falta el del artículo).
  const rows = await db<{ level: string | null; kg: number }[]>`
    WITH q AS (
      SELECT b.location_id, b.item_id, b.qty FROM wms.inventory_balance b
      JOIN wms.location l ON l.id = b.location_id WHERE l.rack_id = ${p.loc.rack_id} AND b.qty > 0
      UNION ALL
      SELECT t.to_location_id, t.item_id, t.qty - t.done_qty FROM wms.task t
      JOIN wms.location l ON l.id = t.to_location_id
      WHERE ${p.inTransit} AND l.rack_id = ${p.loc.rack_id} AND t.status IN ('open','assigned','in_progress')
        AND t.kind IN ('putaway','replenish','move') AND t.qty > t.done_qty)
    SELECT l.level, coalesce(sum(q.qty * coalesce(i.weight_kg, u.kg)), 0)::float AS kg
    FROM q JOIN wms.location l ON l.id = q.location_id
    JOIN wms.item i ON i.id = q.item_id
    LEFT JOIN LATERAL (SELECT weight_kg / factor AS kg FROM wms.item_uom WHERE item_id = i.id AND weight_kg IS NOT NULL ORDER BY factor LIMIT 1) u ON true
    GROUP BY l.level`;
  const add = (incoming ?? 0) * p.qty;
  const name = `${rack.aisle_code}-${rack.code}`;
  if (levelKg != null) {
    const onLevel = rows.find((r) => r.level === p.loc.level)?.kg ?? 0;
    if (onLevel + add > Number(levelKg) + 1e-9) {
      return { rule: 'rack_level_load', message: t('El nivel {level} del rack {name} aguanta {levelKg} kg y quedaría con {round} kg.', { level: p.loc.level ?? '', name, levelKg: Number(levelKg), round: round(onLevel + add, 1) }) };
    }
  }
  if (bay != null) {
    const total = rows.reduce((s, r) => s + r.kg, 0);
    if (total + add > bay.kg + 1e-9) {
      return bay.by === 'bay'
        ? { rule: 'rack_bay_load', message: t('La bahía {name} aguanta {kg} kg y quedaría con {round} kg.', { name, kg: bay.kg, round: round(total + add, 1) }) }
        : { rule: 'rack_bay_load', message: t('Los marcos de la bahía {name} aguantan {kg} kg (placa) y la bahía quedaría con {round} kg.', { name, kg: bay.kg, round: round(total + add, 1) }) };
    }
  }
  return null;
}

/** Igual que destinationViolation pero lanza el error (lo usa applyMovement). */
export async function assertDestinationAllows(db: Db, orgId: string, p: Parameters<typeof destinationViolation>[2]): Promise<void> {
  const v = await destinationViolation(db, orgId, p);
  if (v) throw conflict(v.message, { rule: v.rule, locationId: p.loc.id });
}

// ---------------------------------------------------------------------
// Peso variable y vida útil al recibir
// ---------------------------------------------------------------------

/** Valida el peso real capturado contra el nominal y su tolerancia. */
export async function assertCatchWeight(db: Db, orgId: string, p: {
  item: ItemFull; type: string; qty: number; actualWeightKg: number | null | undefined; warehouseId: string; ownerId: string;
}): Promise<void> {
  const { item } = p;
  const sctx = { warehouseId: p.warehouseId, itemId: item.id, ownerId: p.ownerId };
  if (p.actualWeightKg == null) {
    if (item.catch_weight && (p.type === 'receive' || p.type === 'pick')) {
      const mode = (await resolveSetting<string>(db, orgId, CATCH_WEIGHT_CAPTURE.key, sctx)).value;
      if (mode === 'required') {
        throw conflict(p.type === 'receive' ? t('{sku} es de peso variable: captura el peso real de lo que recibes.', { sku: item.sku }) : t('{sku} es de peso variable: captura el peso real de lo que surtes.', { sku: item.sku }), { rule: 'catch_weight_missing' });
      }
    }
    return;
  }
  if (!(p.actualWeightKg > 0)) throw conflict(t('El peso real debe ser mayor a cero.'), { rule: 'catch_weight' });
  if (!item.catch_weight || item.weight_kg == null) return;
  const nominal = Number(item.weight_kg);
  const tol = (await resolveSetting<number>(db, orgId, CATCH_WEIGHT_TOLERANCE.key, sctx)).value;
  const perUnit = p.actualWeightKg / p.qty;
  const min = nominal * (1 - tol / 100);
  const max = nominal * (1 + tol / 100);
  if (perUnit < min - 1e-9 || perUnit > max + 1e-9) {
    throw conflict(
      t('El peso capturado ({perUnit} kg por unidad) está fuera de la tolerancia de {tol}% sobre el nominal de {nominal} kg (de {min} a {max} kg). Vuelve a pesar o revisa la cantidad.', { perUnit: round(perUnit, 3), tol, nominal, min: round(min, 3), max: round(max, 3) }),
      { rule: 'catch_weight_tolerance', perUnit, min, max },
    );
  }
}

/** Al recibir, el lote debe tener la vida útil mínima configurada. */
export async function assertInboundShelfLife(db: Db, orgId: string, p: {
  lotId: string; itemId: string; warehouseId: string; ownerId: string;
}): Promise<void> {
  const [lot] = await db<{ lot_code: string; days: number | null }[]>`
    SELECT lot_code, (expiry_date - current_date)::int AS days FROM wms.lot WHERE id = ${p.lotId}`;
  if (!lot || lot.days == null) return;
  const min = (await resolveSetting<number>(db, orgId, INBOUND_MIN_SHELF_LIFE_DAYS.key, { warehouseId: p.warehouseId, itemId: p.itemId, ownerId: p.ownerId })).value;
  if (min > 0 && lot.days < min) {
    throw conflict(t('El lote {lot_code} caduca en {days} días y para recibir se piden al menos {min}. Recházalo o pide autorización para bajar el mínimo.', { lot_code: lot.lot_code, days: lot.days, min }),
      { rule: 'inbound_shelf_life', days: lot.days, min });
  }
}
