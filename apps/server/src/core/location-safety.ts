// Normas de seguridad por ubicación: que lo pesado no quede arriba, que la
// unidad quepa físicamente y que la carga no pase lo que aguanta el equipo.
//
// Las llama destinationViolation (core/location-rules.ts) DESPUÉS de las
// reglas de capacidad y de carga del rack, así que aplican igual a recibir,
// acomodar, mover, reabastecer, importar y al sugeridor de acomodo.
//
// Normas (código de regla entre paréntesis):
//   Límites físicos, NUNCA tienen excepción:
//     - Que quepa (fit_dimensions): la unidad que entra (pieza, caja o
//       tarima, con el alto de la tarima) cabe en el alto libre, ancho y
//       fondo de la ubicación. Se puede girar sobre su base; acostar solo si
//       el artículo lo permite.
//     - Peso por altura (unit_weight_height): lo que se sube de una vez no
//       pasa lo que aguanta el montacargas a esa altura (tabla por ajuste,
//       la "capacidad residual" de la placa del equipo).
//   Normas de política, un supervisor puede autorizar una excepción con
//   motivo (core/safety-exceptions.ts):
//     - Pesados por altura (heavy_height): una pieza pesada no va arriba de
//       cierta altura desde el piso.
//     - Pesados por nivel (heavy_level): ni arriba de cierto nivel del rack.
//     - Alto de estiba (load_height): una tarima no pasa del alto máximo.
//     - Datos faltantes (safety_data_missing): si el artículo o la ubicación
//       no tienen los datos para revisar, se avisa o se bloquea (ajuste).
//
// Los conteos, correcciones y anulaciones (count, correct, void) registran lo
// que ya está físicamente ahí: estas normas no los detienen, solo avisan.
import { z } from 'zod';
import type { Db } from '../db/client.js';
import { defineSetting, resolveSetting } from './config.js';
import { memoized } from './lookup-memo.js';
import type { ItemFull, LocationFull, Violation } from './location-rules.js';
import { m, t } from '../idiomas/index.js';

// ---------------------------------------------------------------------
// Ajustes multinivel
// ---------------------------------------------------------------------

export const FIT_CHECK = defineSetting({
  key: 'location.fit_check',
  label: m('Revisar que la unidad quepa'),
  description:
    m('Si está activo, la unidad que entra (pieza, caja o tarima) debe caber en el alto libre, ancho y fondo de la ubicación. Solo se revisa cuando la ubicación tiene alguna medida y el artículo o su empaque tienen las suyas.'),
  default: true,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'zone', 'location_type', 'location', 'item_class', 'item'],
});

export const FIT_CLEARANCE_CM = defineSetting({
  key: 'location.fit_clearance_cm',
  label: m('Holgura arriba de la carga (cm)'),
  description:
    m('Espacio libre que debe quedar entre lo alto de la carga y el larguero de arriba. 0 = las medidas de la ubicación ya son libres (las que genera rack.create ya descuentan larguero y holgura).'),
  default: 0,
  schema: z.number().min(0).max(100),
  scopes: ['org', 'warehouse', 'zone', 'location_type', 'location'],
});

export const PALLET_BASE_HEIGHT_CM = defineSetting({
  key: 'location.pallet_base_height_cm',
  label: m('Alto de la tarima vacía (cm)'),
  description:
    m('Se suma al alto de la carga cuando lo que entra va sobre tarima (posiciones de tarima o tarima armada sin alto en el maestro). Si el alto de la tarima en el maestro del artículo ya la incluye, no se suma otra vez.'),
  default: 15,
  schema: z.number().min(0).max(50),
  scopes: ['org', 'warehouse', 'zone', 'location_type', 'location'],
});

export const PIECE_THIS_SIDE_UP = defineSetting({
  key: 'item.this_side_up',
  label: m('La pieza no se acuesta'),
  description: m('Si está activo, la pieza solo se gira sobre su base (este lado arriba). Las cajas usan su propia marca en el empaque y las tarimas nunca se acuestan.'),
  default: false,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'item_class', 'item'],
});

export const MAX_LOAD_HEIGHT_CM = defineSetting({
  key: 'location.max_load_height_cm',
  label: m('Alto máximo de estiba (cm)'),
  description:
    m('Una tarima (con la tarima vacía incluida) no puede medir más que esto, aunque la ubicación tenga espacio. Es una norma de estabilidad: un supervisor puede autorizar una excepción. 0 = sin límite.'),
  default: 0,
  schema: z.number().min(0).max(1000),
  scopes: ['org', 'warehouse', 'zone', 'location_type', 'location', 'item_class', 'item'],
});

export const HEAVY_MAX_LEVEL = defineSetting({
  key: 'location.heavy_max_level',
  label: m('Nivel máximo para pesados'),
  description:
    m('Un artículo pesado (ver "Peso desde el que un artículo es pesado") no se guarda arriba de este nivel del rack (1 = el de abajo). Complementa la altura máxima en cm. 0 = sin límite.'),
  default: 0,
  schema: z.number().int().min(0).max(30),
  scopes: ['org', 'warehouse', 'zone', 'location_type', 'item_class', 'item'],
});

export const MAX_UNIT_KG_BY_HEIGHT = defineSetting({
  key: 'location.max_unit_kg_by_height',
  label: m('Peso máximo por altura (equipo)'),
  description:
    m('Lo que aguanta el montacargas a cada altura (su placa de capacidad residual). Lista de tramos: hasta qué altura de la base de la ubicación (upToCm) y cuánto puede subir de una vez (maxKg). Arriba del último tramo vale el último. Vacía = sin revisar.'),
  default: [] as { upToCm: number; maxKg: number }[],
  schema: z.array(z.object({ upToCm: z.number().min(0).max(5000), maxKg: z.number().positive().max(50000) })).max(20) as never,
  scopes: ['org', 'warehouse', 'zone', 'location_type', 'location'],
});

export const SAFETY_MISSING_DATA = defineSetting({
  key: 'location.safety_missing_data',
  label: m('Si faltan datos para revisar la seguridad'),
  description:
    m('Qué hacer cuando la ubicación o el artículo no tienen los datos para revisar las normas (peso del artículo, medidas, datos de placa del rack, nivel): ignore = nada, warn = avisa en la respuesta y deja pasar, block = no deja pasar (un supervisor puede autorizar una excepción).'),
  default: 'warn' as 'ignore' | 'warn' | 'block',
  schema: z.enum(['ignore', 'warn', 'block']),
  scopes: ['org', 'warehouse', 'zone', 'location_type', 'location', 'item_class', 'item'],
});

/**
 * Ajustes que, si se configuran en cualquier nivel, hacen que el camino
 * rápido de mover (migración 280, wms.mover_rapido_hechos) se vaya al camino
 * normal. Si agregas uno aquí, agrégalo también a esa función SQL.
 */
export const SAFETY_SETTING_KEYS = [
  'location.heavy_max_floor_height_cm', HEAVY_MAX_LEVEL.key, MAX_LOAD_HEIGHT_CM.key, MAX_UNIT_KG_BY_HEIGHT.key, SAFETY_MISSING_DATA.key,
];
/**
 * ¿La organización configuró alguna norma de seguridad en cualquier nivel?
 * Si no, en una ubicación sin datos físicos (medidas, rack, altura, peso
 * máximo) ninguna norma puede aplicar y destinationViolation se la salta.
 * Es la misma pregunta que hace el camino rápido de mover en SQL.
 */
export async function orgHasSafetySettings(db: Db, orgId: string): Promise<boolean> {
  // En el ensayo de un lote se pregunta una sola vez (core/lookup-memo.ts).
  return memoized(`safety-settings:${orgId}`, async () => {
    const [r] = await db<{ any: boolean }[]>`
      SELECT EXISTS (SELECT 1 FROM wms.setting WHERE org_id = ${orgId} AND archived_at IS NULL
                     AND key = ANY(${SAFETY_SETTING_KEYS}::text[])) AS any`;
    return !!r?.any;
  });
}

// IMPORTANTE: los valores de fábrica de estos ajustes deben ser "no revisa" (0,
// lista vacía) o solo avisar donde el camino rápido ya se va al normal: el
// camino rápido solo ve si alguien los configuró, no su valor de fábrica.

// ---------------------------------------------------------------------
// Clasificación de reglas
// ---------------------------------------------------------------------

/** Normas de política: un supervisor puede autorizar una excepción con motivo. */
export const OVERRIDABLE_RULES = ['heavy_height', 'heavy_level', 'load_height', 'safety_data_missing'] as const;
export type OverridableRule = (typeof OVERRIDABLE_RULES)[number];

/** Límites físicos: nunca se exceden ni tienen excepción. */
export const PHYSICAL_RULES = [
  'capacity_units', 'capacity_weight', 'capacity_volume', 'capacity_uom',
  'rack_level_load', 'rack_bay_load', 'fit_dimensions', 'unit_weight_height',
];

export const isOverridable = (rule: string): rule is OverridableRule => (OVERRIDABLE_RULES as readonly string[]).includes(rule);

/** Texto corto de cada norma (pantallas, auditoría y mensajes). */
export const SAFETY_RULE_LABEL: Record<string, string> = {
  heavy_height: m('pesados por altura'),
  heavy_level: m('pesados por nivel'),
  load_height: m('alto máximo de estiba'),
  safety_data_missing: m('datos faltantes para revisar'),
  fit_dimensions: m('que la unidad quepa'),
  unit_weight_height: m('peso por altura del equipo'),
};

/** Movimientos que registran lo que ya está ahí: estas normas solo avisan. */
const RECORD_ONLY_TYPES = ['count', 'correct', 'void'];

// ---------------------------------------------------------------------
// Funciones puras (sin base de datos), probadas a mano en las pruebas
// ---------------------------------------------------------------------

/**
 * Número de nivel a partir del código de nivel de la ubicación:
 * '01' → 1, '3' → 3, 'A' → 1, 'B' → 2, 'N04' → 4. null si no se entiende.
 */
export function levelNumber(level: string | null | undefined): number | null {
  if (level == null) return null;
  const t = String(level).trim();
  if (/^\d+$/.test(t)) return Number(t);
  if (/^[A-Za-z]$/.test(t)) return t.toUpperCase().charCodeAt(0) - 64;
  const m = /(\d+)$/.exec(t);
  return m ? Number(m[1]) : null;
}

/** Datos del rack que usan las normas y la carga del rack. */
export interface RackInfo {
  code: string;
  aisle_code: string;
  level_load_kg: number | null;
  level_loads_kg: number[] | null;
  bay_load_kg: number | null;
  frame_load_kg: number | null;
  level_heights_cm: number[] | null;
}

export async function readRack(db: Db, rackId: string): Promise<RackInfo | null> {
  const [rack] = await db<RackInfo[]>`
    SELECT code, aisle_code, level_load_kg::float, level_loads_kg::float[], bay_load_kg::float, frame_load_kg::float,
           level_heights_cm::float[]
    FROM wms.rack WHERE id = ${rackId} AND archived_at IS NULL`;
  return rack ?? null;
}

/** Carga que aguanta un nivel: la de ese nivel en la placa o la general. */
export function levelLimitKg(rack: RackInfo, level: string | null): number | null {
  const n = levelNumber(level);
  const perLevel = n != null ? rack.level_loads_kg?.[n - 1] : undefined;
  return perLevel ?? rack.level_load_kg ?? null;
}

/**
 * Carga que aguanta la bahía: la menor entre bay_load_kg y la carga por
 * marco. Cada marco carga la mitad de cada bahía que toca; si ninguna bahía
 * pasa de lo que aguanta un marco, ningún marco se pasa.
 */
export function bayLimitKg(rack: RackInfo): { kg: number; by: 'bay' | 'frame' } | null {
  const bay = rack.bay_load_kg;
  const frame = rack.frame_load_kg;
  if (bay == null && frame == null) return null;
  if (frame != null && (bay == null || frame < bay)) return { kg: frame, by: 'frame' };
  return { kg: bay!, by: 'bay' };
}

/** Altura de la base de la ubicación desde el piso: la suya o la de su nivel en el rack. */
export function baseHeightCm(loc: Pick<LocationFull, 'floor_height_cm' | 'level'>, rack: RackInfo | null): number | null {
  if (loc.floor_height_cm != null) return Number(loc.floor_height_cm);
  const n = levelNumber(loc.level);
  const h = n != null ? rack?.level_heights_cm?.[n - 1] : undefined;
  return h ?? null;
}

/** Un empaque del artículo (item_uom) con lo que usan las normas. */
export interface PackRow {
  item_id: string;
  uom: string;
  factor: number;
  level: string | null;
  weight_kg: number | null;
  length_cm: number | null;
  width_cm: number | null;
  height_cm: number | null;
  ti?: number | null;
  hi?: number | null;
  this_side_up?: boolean | null;
}

/** Empaques de un artículo (item_uom), del más chico al más grande. */
export function itemPacks(db: Db, itemId: string): Promise<PackRow[]> {
  return db<PackRow[]>`
    SELECT item_id, uom, factor::float, level, weight_kg::float, length_cm::float, width_cm::float, height_cm::float, ti, hi, this_side_up
    FROM wms.item_uom WHERE item_id = ${itemId} ORDER BY factor`;
}

/** La unidad física que entra a la ubicación. */
export interface HandlingUnit {
  /** "pieza", "caja (CAJA)", "tarima (TARIMA)"... para el mensaje. */
  label: string;
  isPallet: boolean;
  /** Largo, ancho y alto en cm; null si no se sabe. El alto incluye la tarima si va sobre una. */
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  /** Solo se gira sobre su base (no se acuesta). */
  upright: boolean;
  /** Piezas que tiene una unidad (para el peso de lo que se sube de una vez). */
  factor: number;
}

const LEVEL_LABEL: Record<string, string> = { piece: 'pieza', inner: 'paquete', case: 'caja', pallet: 'tarima', other: 'empaque' };

/**
 * Qué unidad física entra: la más grande COMPLETA que cabe en la cantidad
 * (mover 1 tarima de 400 piezas = una tarima; mover 40 piezas con caja de 20 =
 * cajas; mover 5 piezas = piezas). Solo cuentan los empaques con medidas
 * (o una tarima con camas y alto de caja, para calcular su alto).
 *
 * palletPosition: la ubicación es posición de tarima, así que lo que entra va
 * sobre una tarima (se suma su alto; con camas por tarima, se calcula cuántas
 * camas ocupan las cajas).
 */
export function handlingUnit(
  item: Pick<ItemFull, 'length_cm' | 'width_cm' | 'height_cm'>,
  packs: PackRow[],
  qty: number,
  opts: { palletPosition: boolean; palletBaseCm: number; pieceUpright: boolean },
): HandlingUnit | null {
  const num = (x: unknown) => (x == null ? null : Number(x));
  const caseRow = packs.find((p) => (p.level === 'case' || p.level === 'inner') && p.height_cm != null);
  const palletRow = packs.find((p) => p.level === 'pallet');
  // Candidatas: la pieza (medidas del artículo) y cada empaque con algo de medida.
  const cands: HandlingUnit[] = [];
  if (item.height_cm != null || item.length_cm != null) {
    cands.push({ label: 'pieza', isPallet: false, lengthCm: num(item.length_cm), widthCm: num(item.width_cm), heightCm: num(item.height_cm), upright: opts.pieceUpright, factor: 1 });
  }
  for (const p of packs) {
    const isPallet = p.level === 'pallet';
    let h = num(p.height_cm);
    // Tarima sin alto en el maestro: camas por tarima x alto de la caja + tarima vacía.
    if (isPallet && h == null && p.hi != null && caseRow) h = Number(p.hi) * Number(caseRow.height_cm) + opts.palletBaseCm;
    if (h == null && p.length_cm == null) continue;
    cands.push({
      label: `${LEVEL_LABEL[p.level ?? 'other'] ?? 'empaque'} (${p.uom})`, isPallet,
      lengthCm: num(p.length_cm), widthCm: num(p.width_cm), heightCm: h,
      upright: isPallet || !!p.this_side_up, factor: Number(p.factor),
    });
  }
  if (!cands.length) return null;
  // La más grande completa; si ni la más chica completa cabe en la cantidad (fracciones), la más chica.
  cands.sort((a, b) => b.factor - a.factor);
  const unit = { ...(cands.find((c) => c.factor <= qty + 1e-9) ?? cands[cands.length - 1]!) };
  // En posición de tarima, lo que no es tarima va sobre una tarima.
  if (opts.palletPosition && !unit.isPallet && unit.heightCm != null) {
    let h = unit.heightCm;
    // Cajas sobre tarima con su patrón: camas que ocupan (sin pasar de las de una tarima completa).
    if (palletRow?.ti && caseRow && unit.factor === Number(caseRow.factor)) {
      const cases = Math.ceil(qty / Number(caseRow.factor) - 1e-9);
      const layers = Math.min(Math.ceil(cases / Number(palletRow.ti)), palletRow.hi ? Number(palletRow.hi) : Infinity);
      h = layers * Number(caseRow.height_cm);
    }
    unit.heightCm = h + opts.palletBaseCm;
    unit.isPallet = true;
    unit.upright = true;
    unit.label = t('{unit} sobre tarima', { unit: unit.label });
  }
  return unit;
}

/** Medidas libres de la ubicación (Infinity donde no tiene límite). */
interface Space { l: number; w: number; h: number }

/**
 * ¿Cabe la unidad en el espacio? Prueba girarla sobre su base (largo por
 * ancho) y, si se puede acostar, sus 6 posiciones. Una medida desconocida de
 * la unidad no se puede revisar: devuelve null (faltan datos).
 * El fondo de la ubicación se compara con el largo de la unidad y el frente
 * (ancho) con su ancho, en cualquier giro.
 */
export function fitsInSpace(u: HandlingUnit, s: Space): boolean | null {
  const dims = [u.lengthCm, u.widthCm, u.heightCm];
  const known = dims.every((d) => d != null);
  if (!known) {
    // Una tarima con solo su alto: se revisa el alto (no se acuesta).
    if (u.upright && u.heightCm != null && u.lengthCm == null && u.widthCm == null) return u.heightCm <= s.h + 1e-9;
    return null;
  }
  const [a, b, c] = dims as [number, number, number];
  const options: [number, number, number][] = u.upright
    ? [[a, b, c], [b, a, c]]
    : [[a, b, c], [b, a, c], [a, c, b], [c, a, b], [b, c, a], [c, b, a]];
  return options.some(([l, w, h]) => l <= s.l + 1e-9 && w <= s.w + 1e-9 && h <= s.h + 1e-9);
}

/** Tramo de la tabla de peso por altura que aplica a una altura de base. */
export function weightTier(tiers: { upToCm: number; maxKg: number }[], baseCm: number): { upToCm: number; maxKg: number } | null {
  if (!tiers.length) return null;
  const sorted = [...tiers].sort((x, y) => x.upToCm - y.upToCm);
  return sorted.find((t) => baseCm <= t.upToCm) ?? sorted[sorted.length - 1]!;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const fmtDims = (u: HandlingUnit) =>
  [u.lengthCm, u.widthCm, u.heightCm].map((d) => (d == null ? '?' : String(r1(d)))).join(' × ') + ' cm';
const fmtSpace = (loc: Pick<LocationFull, 'height_cm' | 'width_cm' | 'depth_cm'>, clearance: number) => {
  const parts: string[] = [];
  if (loc.height_cm != null) parts.push(t('alto libre {n} cm', { n: r1(Number(loc.height_cm) - clearance) }));
  if (loc.width_cm != null) parts.push(t('ancho {n} cm', { n: r1(Number(loc.width_cm)) }));
  if (loc.depth_cm != null) parts.push(t('fondo {n} cm', { n: r1(Number(loc.depth_cm)) }));
  return parts.join(', ');
};

// ---------------------------------------------------------------------
// La revisión
// ---------------------------------------------------------------------

export interface SafetyInput {
  loc: LocationFull;
  item: ItemFull;
  qty: number;
  /** Peso por pieza ya calculado (artículo o empaque entre su factor), o null. */
  pieceKg: number | null;
  /** Empaques del artículo (item_uom). */
  packs: PackRow[];
  /** Rack de la ubicación, si tiene. */
  rack: RackInfo | null;
  /** Normas que se saltan porque un supervisor autorizó una excepción. */
  skipRules?: string[];
  /** Tipo de movimiento (count, correct y void solo avisan). */
  movementType?: string;
  /** Dónde dejar los avisos (solo los movimientos reales; el sugeridor no los pide). */
  onWarning?: (message: string) => void;
}

/**
 * Revisa las normas de seguridad de la ubicación. Devuelve la primera que no
 * se cumple (primero los límites físicos, luego las normas de política, para
 * no pedir una excepción que no serviría) o null.
 */
export async function safetyViolation(db: Db, orgId: string, p: SafetyInput): Promise<Violation | null> {
  const { loc, item, rack } = p;
  const skip = new Set(p.skipRules ?? []);
  const sctx = { location: loc, locationId: loc.id, itemId: item.id };
  // Todos los ajustes de una vez (la configuración los recuerda por transacción).
  const [fitR, clearR, baseR, uprightR, maxStackR, heavyKgR, heavyHR, heavyLvR, tiersR, missingR] = await Promise.all([
    resolveSetting<boolean>(db, orgId, FIT_CHECK.key, sctx),
    resolveSetting<number>(db, orgId, FIT_CLEARANCE_CM.key, sctx),
    resolveSetting<number>(db, orgId, PALLET_BASE_HEIGHT_CM.key, sctx),
    resolveSetting<boolean>(db, orgId, PIECE_THIS_SIDE_UP.key, sctx),
    resolveSetting<number>(db, orgId, MAX_LOAD_HEIGHT_CM.key, sctx),
    resolveSetting<number>(db, orgId, 'location.heavy_item_kg', sctx),
    resolveSetting<number>(db, orgId, 'location.heavy_max_floor_height_cm', sctx),
    resolveSetting<number>(db, orgId, HEAVY_MAX_LEVEL.key, sctx),
    resolveSetting<{ upToCm: number; maxKg: number }[]>(db, orgId, MAX_UNIT_KG_BY_HEIGHT.key, sctx),
    resolveSetting<'ignore' | 'warn' | 'block'>(db, orgId, SAFETY_MISSING_DATA.key, sctx),
  ]);
  const clearance = clearR.value;
  const base = baseHeightCm(loc, rack);
  const levelN = levelNumber(loc.level);
  const heavy = p.pieceKg != null && p.pieceKg >= heavyKgR.value;
  const recordOnly = RECORD_ONLY_TYPES.includes(p.movementType ?? '');
  const gaps: string[] = [];
  const found: Violation[] = [];

  // Unidad física (solo si alguna norma la usa).
  const hasDims = loc.height_cm != null || loc.width_cm != null || loc.depth_cm != null;
  const palletPosition = loc.kind === 'pallet_single' || loc.kind === 'pallet_double';
  const unit = handlingUnit(item, p.packs, p.qty, { palletPosition, palletBaseCm: baseR.value, pieceUpright: uprightR.value });

  // 1) Que quepa (límite físico).
  if (fitR.value && hasDims && !skip.has('fit_dimensions')) {
    if (!unit) {
      gaps.push(t('{sku} no tiene medidas en el maestro (ni de pieza ni de empaque) y {code} tiene medidas: no se puede revisar que quepa.', { sku: item.sku, code: loc.code }));
    } else {
      const space: Space = {
        l: loc.depth_cm != null ? Number(loc.depth_cm) : Infinity,
        w: loc.width_cm != null ? Number(loc.width_cm) : Infinity,
        h: loc.height_cm != null ? Number(loc.height_cm) - clearance : Infinity,
      };
      const fits = fitsInSpace(unit, space);
      if (fits === null) {
        gaps.push(t('A {sku} le faltan medidas de su {label}: no se puede revisar que quepa en {code}.', { sku: item.sku, label: unit.label, code: loc.code }));
      } else if (!fits) {
        found.push({
          rule: 'fit_dimensions',
          message: unit.upright
            ? t('La {unit} de {sku} ({dims}) no cabe en {code} ({space}), ni girándola sobre su base. Si una medida está mal, corrígela en el maestro del artículo o de la ubicación.', { unit: unit.label, sku: item.sku, dims: fmtDims(unit), code: loc.code, space: fmtSpace(loc, clearance) })
            : t('La {unit} de {sku} ({dims}) no cabe en {code} ({space}), ni girándola. Si una medida está mal, corrígela en el maestro del artículo o de la ubicación.', { unit: unit.label, sku: item.sku, dims: fmtDims(unit), code: loc.code, space: fmtSpace(loc, clearance) }),
        });
      }
    }
  }

  // 2) Peso por altura del equipo (límite físico).
  const tiers = tiersR.value ?? [];
  if (tiers.length && !skip.has('unit_weight_height')) {
    if (base == null) gaps.push(t('{code} no tiene altura desde el piso ni nivel con altura en su rack: no se puede revisar el peso por altura del equipo.', { code: loc.code }));
    else if (p.pieceKg == null) gaps.push(t('{sku} no tiene peso en el maestro: no se puede revisar el peso por altura del equipo.', { sku: item.sku }));
    else {
      // Lo que se sube de una vez: una tarima completa a lo más (si el artículo tiene tarima).
      const pallet = p.packs.find((x) => x.level === 'pallet');
      const lift = pallet ? Math.min(p.qty, Number(pallet.factor)) : p.qty;
      const kg = lift * p.pieceKg;
      const tier = weightTier(tiers, base)!;
      if (kg > tier.maxKg + 1e-9) {
        found.push({
          rule: 'unit_weight_height',
          message: t('Subir {kg} kg de {sku} a {code} (base a {base} cm) pasa lo que aguanta el equipo a esa altura: {maxKg} kg hasta {upToCm} cm. Usa un nivel más bajo o divide la carga.', { kg: r1(kg), sku: item.sku, code: loc.code, base: r1(base), maxKg: tier.maxKg, upToCm: tier.upToCm }),
        });
      }
    }
  }

  // 3) Pesados por altura en cm (norma de política). Solo importa donde la
  //    base está más arriba del límite (o no se sabe a qué altura está).
  const maxH = heavyHR.value;
  if (maxH > 0 && !skip.has('heavy_height') && (base == null || base > maxH)) {
    if (p.pieceKg == null) gaps.push(t('{sku} no tiene peso en el maestro: no se puede revisar si es pesado para {code}.', { sku: item.sku, code: loc.code }));
    else if (heavy && base == null) gaps.push(t('{code} no tiene altura desde el piso: no se puede revisar la norma de pesados.', { code: loc.code }));
    else if (heavy) {
      found.push({
        rule: 'heavy_height',
        message: t('{sku} es pesado ({pieceKg} kg por pieza) y {code} está a {base} cm del piso; los pesados van a {maxH} cm o menos.', { sku: item.sku, pieceKg: r2(p.pieceKg), code: loc.code, base, maxH }),
      });
    }
  }

  // 4) Pesados por nivel (norma de política), igual pero contando niveles.
  const maxLv = heavyLvR.value;
  if (maxLv > 0 && !skip.has('heavy_level') && (levelN == null || levelN > maxLv)) {
    if (p.pieceKg == null) gaps.push(t('{sku} no tiene peso en el maestro: no se puede revisar si es pesado para {code}.', { sku: item.sku, code: loc.code }));
    else if (heavy && levelN == null) gaps.push(t('{code} no tiene un nivel que se entienda como número o letra: no se puede revisar la norma de pesados por nivel.', { code: loc.code }));
    else if (heavy) {
      found.push({
        rule: 'heavy_level',
        message: t('{sku} es pesado ({pieceKg} kg por pieza) y {code} es nivel {levelN}; los pesados van del nivel {maxLv} hacia abajo.', { sku: item.sku, pieceKg: r2(p.pieceKg), code: loc.code, levelN, maxLv }),
      });
    }
  }

  // 5) Alto máximo de estiba (norma de política): solo tarimas.
  if (maxStackR.value > 0 && unit?.isPallet && unit.heightCm != null && !skip.has('load_height')) {
    if (unit.heightCm > maxStackR.value + 1e-9) {
      found.push({
        rule: 'load_height',
        message: t('La {label} de {sku} mediría {heightCm} cm con la tarima y el alto máximo de estiba es {value} cm: arma la tarima más baja.', { label: unit.label, sku: item.sku, heightCm: r1(unit.heightCm), value: maxStackR.value }),
      });
    }
  }

  // 6) Datos de placa del rack y peso del artículo donde hay límites de peso.
  if (rack && rack.level_load_kg == null && !rack.level_loads_kg?.length && rack.bay_load_kg == null && rack.frame_load_kg == null) {
    gaps.push(t('El rack {aisle_code}-{code} no tiene la carga de la placa del fabricante (por nivel, bahía o marco): no se puede revisar su carga.', { aisle_code: rack.aisle_code, code: rack.code }));
  }
  const weightLimited = loc.max_weight_kg != null || (rack && (rack.level_load_kg != null || rack.level_loads_kg?.length || rack.bay_load_kg != null || rack.frame_load_kg != null));
  if (weightLimited && p.pieceKg == null) {
    gaps.push(t('{sku} no tiene peso en el maestro y {code} tiene límite de peso: su peso no se está contando.', { sku: item.sku, code: loc.code }));
  }

  // Conteos y correcciones registran lo que ya está ahí: solo avisan.
  if (recordOnly) {
    for (const v of found) p.onWarning?.(t('Quedó registrado, pero rompe la norma "{rule}": {message}', { rule: t(SAFETY_RULE_LABEL[v.rule] ?? v.rule), message: v.message }));
    return null;
  }
  if (found.length) {
    // Primero los límites físicos.
    return found.find((v) => PHYSICAL_RULES.includes(v.rule)) ?? found[0]!;
  }
  const uniqueGaps = [...new Set(gaps)];
  if (uniqueGaps.length && missingR.value !== 'ignore' && !skip.has('safety_data_missing')) {
    if (missingR.value === 'block') {
      return { rule: 'safety_data_missing', message: t('Faltan datos para revisar la seguridad: {uniqueGaps} Captúralos o pide a un supervisor una excepción.', { uniqueGaps: uniqueGaps.join(' ') }) };
    }
    for (const g of uniqueGaps) p.onWarning?.(t('Aviso de seguridad: {g}', { g }));
  }
  return null;
}
