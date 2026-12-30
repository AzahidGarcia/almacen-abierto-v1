// Motor de acomodo (putaway): sugiere a qué ubicación llevar lo recibido.
//
// La estrategia es una lista ordenada que se configura por nivel
// (artículo, clase, familia, dueño, almacén...) con el ajuste inbound.putaway_strategy:
//   fixed_location  -> slot fijo del artículo (wms.location_slot) o su
//                      atributo fixed_location
//   consolidate_lot -> donde ya hay del mismo artículo Y del mismo lote
//   consolidate     -> donde ya hay del mismo artículo (y lote, si no se mezclan)
//   empty_location  -> primera ubicación vacía en las zonas preferidas
//   any_location    -> cualquier ubicación de almacenaje con capacidad
//
// Dentro de empty_location y any_location las candidatas se ordenan por
// preferencias reales de acomodo (todas ajustables):
//   1. Zonas preferidas de los grupos de almacenamiento del artículo
//      (por ejemplo "Seco" prefiere la zona SECOS).
//   2. Ergonomía: voluminosos a piso, pesados lo más abajo posible, y los de
//      clase A (los que más se surten) en la "zona de oro" (entre cintura y
//      hombros) cuando la ubicación tiene su altura desde el piso.
//   3. Llenado: primero parcialmente llenas o primero vacías (any_location).
//   4. Orden de acomodo (putaway_sequence) y de surtido (pick_sequence).
//
// Cada candidata se revisa con las MISMAS reglas que aplica applyMovement
// (core/location-rules.ts): bloqueos, temperatura, controlados, peligrosos,
// grupos y compatibilidad, compartimentos, slot fijo, mezclas, capacidad,
// carga del rack y normas de seguridad (core/location-safety.ts: que quepa,
// pesados abajo, alto de estiba, peso por altura y datos faltantes en modo
// bloquear). Lo que ya va en camino a la candidata (otros acomodos sugeridos
// y sin confirmar) cuenta como ocupado. Las excepciones de seguridad que
// autoriza un supervisor NO se usan al sugerir: se sugiere solo lo que pasa
// sin excepción. Así no se sugiere una ubicación que después se rechazaría.
// Devuelve la ubicación sugerida y el motivo, para mostrarlo en pantalla.
import { z } from 'zod';
import type { Db } from '../db/client.js';
import { PUTAWAY_STRATEGY, PUTAWAY_ZONE, defineSetting, resolveSetting } from './config.js';
import { destinationViolation, ENFORCE_TEMPERATURE, HEAVY_ITEM_KG, LOCATION_COLUMNS, STORAGE_ROLES, type ItemFull, type LocationFull } from './location-rules.js';
import { itemStorageGroups } from './storage-groups.js';
import { m, t } from '../idiomas/index.js';

export interface PutawaySuggestion {
  locationId: string;
  locationCode: string;
  strategy: string;
  reason: string;
}

export const PUTAWAY_FILL_PREFERENCE = defineSetting({
  key: 'inbound.putaway_fill_preference',
  label: m('Llenado al acomodar'),
  description:
    m('Con la estrategia "cualquiera con capacidad": sequence = en orden de recorrido; partial_first = primero las que ya tienen algo (cierra huecos y libera posiciones completas); empty_first = primero las vacías.'),
  default: 'sequence' as 'sequence' | 'partial_first' | 'empty_first',
  schema: z.enum(['sequence', 'partial_first', 'empty_first']),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const PUTAWAY_ERGONOMICS = defineSetting({
  key: 'inbound.putaway_ergonomics',
  label: m('Acomodo ergonómico'),
  description: m('Voluminosos a piso, pesados en niveles bajos y los de clase A en la zona de oro (requiere la altura desde el piso de las ubicaciones).'),
  default: true,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const GOLDEN_ZONE_CM = defineSetting({
  key: 'inbound.putaway_golden_zone_cm',
  label: m('Zona de oro (cm desde el piso)'),
  description: m('Alturas de la base de la ubicación que quedan entre cintura y hombros. Ahí se acomoda primero lo que más se surte (clase A).'),
  default: { min: 70, max: 140 } as { min: number; max: number },
  schema: z.object({ min: z.number().min(0), max: z.number().positive() }).refine((v) => v.max > v.min, m('max debe ser mayor a min')) as never,
  scopes: ['org', 'warehouse', 'zone'],
});

export const BULKY_ITEM_M3 = defineSetting({
  key: 'inbound.putaway_bulky_m3',
  label: m('Volumen desde el que una pieza es voluminosa (m³)'),
  description: m('Una pieza con este volumen o más se acomoda primero en ubicaciones de piso (bulk).'),
  default: 0.5,
  schema: z.number().positive(),
  scopes: ['org', 'warehouse', 'item_class', 'item'],
});

/** Máximo de candidatas que se revisan a detalle por estrategia (para no tardar). */
const MAX_CHECKS = 60;

// ---------------------------------------------------------------------
// Punto de enganche para reglas propias (motor de reglas del usuario)
// ---------------------------------------------------------------------

export interface PutawayContext { orgId: string; warehouseId: string; item: ItemFull; lotId: string | null; qty: number; status: string; strategy: string }
/** Recibe las candidatas en orden y devuelve la lista (reordenada o filtrada). */
export type PutawayRanker = (db: Db, ctx: PutawayContext, rows: LocationFull[]) => Promise<LocationFull[]>;
const putawayRankers: PutawayRanker[] = [];

/**
 * Registra un ordenador o filtro de candidatas de acomodo. Se aplica en cada
 * estrategia antes de revisar las reglas de destino, en el orden en que se
 * registraron. Uso, en una sola línea:
 *   registerPutawayRanker(async (db, ctx, rows) => rows.filter(...));
 * No puede saltarse las reglas de destino: solo cambia el orden o quita candidatas.
 */
export function registerPutawayRanker(ranker: PutawayRanker): void {
  putawayRankers.push(ranker);
}

/** Aplica los ordenadores registrados (lo usan este archivo y putaway-rules.ts). */
export async function rankCandidates<T extends LocationFull>(db: Db, ctx: PutawayContext, rows: T[]): Promise<T[]> {
  let out: LocationFull[] = rows;
  for (const r of putawayRankers) out = await r(db, ctx, out);
  return out as T[];
}

// ---------------------------------------------------------------------
// Datos del artículo que usan las preferencias
// ---------------------------------------------------------------------

/** Clase ABC del artículo: atributo abc_class si existe; si no, por unidades surtidas en 90 días. */
export async function abcClassOf(db: Db, warehouseId: string, itemId: string): Promise<'A' | 'B' | 'C'> {
  // Una sola consulta: el atributo y, solo si no lo tiene, la participación
  // acumulada (de más a menos surtido) hasta este artículo. Postgres no calcula
  // la subconsulta del ELSE cuando el atributo ya decide.
  // (El índice inventory_movement_pick, migración 160, la hace rápida.)
  const [row] = await db<{ abc: string | null; share: number | null }[]>`
    SELECT i.attributes->>'abc_class' AS abc,
      CASE WHEN i.attributes->>'abc_class' IN ('A','B','C') THEN NULL ELSE (
        WITH u AS (
          SELECT item_id, sum(qty) AS units FROM wms.inventory_movement
          WHERE movement_type = 'pick' AND warehouse_id = ${warehouseId} AND created_at > now() - interval '90 days'
          GROUP BY item_id
        ), r AS (
          SELECT item_id, (sum(units) OVER (ORDER BY units DESC, item_id) / nullif(sum(units) OVER (), 0))::float AS share FROM u
        ) SELECT share FROM r WHERE item_id = ${itemId}) END AS share
    FROM (SELECT ${itemId}::uuid AS id) x LEFT JOIN wms.item i ON i.id = x.id`;
  if (row?.abc === 'A' || row?.abc === 'B' || row?.abc === 'C') return row.abc;
  // 80% A, 95% B, resto C.
  if (row?.share == null) return 'C';
  return row.share <= 0.8 ? 'A' : row.share <= 0.95 ? 'B' : 'C';
}

export interface PutawayPreferences {
  groupZones: string[];   // zonas preferidas por los grupos del artículo
  heavy: boolean;         // pesado -> niveles bajos
  bulky: boolean;         // voluminoso -> piso
  golden: { min: number; max: number } | null; // clase A -> zona de oro
  fill: 'sequence' | 'partial_first' | 'empty_first';
  abc: 'A' | 'B' | 'C';
}

/** Preferencias de acomodo del artículo (se muestran también en la pantalla de reglas). */
export async function putawayPreferences(db: Db, orgId: string, warehouseId: string, item: ItemFull): Promise<PutawayPreferences> {
  const ctx = { warehouseId, itemId: item.id };
  // Lo que no depende de nada más se pide junto (una ida y vuelta a la base).
  const [groupZones, fillR, ergonomicsR] = await Promise.all([
    itemStorageGroups(db, item.id).then(async (groups) => {
      const zoneRows = groups.length
        ? await db<{ codes: string[] }[]>`SELECT preferred_zone_codes AS codes FROM wms.storage_group WHERE id = ANY(${groups}::uuid[]) AND archived_at IS NULL`
        : [];
      return [...new Set(zoneRows.flatMap((r) => r.codes))];
    }),
    resolveSetting<PutawayPreferences['fill']>(db, orgId, PUTAWAY_FILL_PREFERENCE.key, ctx),
    resolveSetting<boolean>(db, orgId, PUTAWAY_ERGONOMICS.key, ctx),
  ]);
  const fill = fillR.value;
  if (!ergonomicsR.value) return { groupZones, heavy: false, bulky: false, golden: null, fill, abc: 'C' };
  const [abc, heavyR, bulkyR] = await Promise.all([
    abcClassOf(db, warehouseId, item.id),
    resolveSetting<number>(db, orgId, HEAVY_ITEM_KG.key, ctx),
    resolveSetting<number>(db, orgId, BULKY_ITEM_M3.key, ctx),
  ]);
  const heavyKg = heavyR.value;
  const bulkyM3 = bulkyR.value;
  const weight = item.weight_kg != null ? Number(item.weight_kg) : null;
  const volume = item.length_cm != null && item.width_cm != null && item.height_cm != null
    ? (Number(item.length_cm) * Number(item.width_cm) * Number(item.height_cm)) / 1_000_000 : null;
  const golden = abc === 'A' ? (await resolveSetting<{ min: number; max: number }>(db, orgId, GOLDEN_ZONE_CM.key, ctx)).value : null;
  return { groupZones, heavy: weight != null && weight >= heavyKg, bulky: volume != null && volume >= bulkyM3, golden, fill, abc };
}

/** Texto corto de la preferencia que decidió, para la pantalla. */
function preferenceReason(prefs: PutawayPreferences, loc: LocationFull & { zone_code?: string; kind?: string }): string {
  const parts: string[] = [];
  const h = loc.floor_height_cm != null ? Number(loc.floor_height_cm) : null;
  if (prefs.groupZones.length && loc.zone_code && prefs.groupZones.includes(loc.zone_code)) parts.push(t('zona preferida de su grupo ({zone_code})', { zone_code: loc.zone_code }));
  if (prefs.bulky && loc.kind === 'floor') parts.push(t('voluminoso a piso'));
  if (prefs.heavy && h != null) parts.push(t('pesado en nivel bajo ({h} cm)', { h }));
  if (prefs.golden && h != null && h >= prefs.golden.min && h <= prefs.golden.max) parts.push(t('clase A en zona de oro'));
  return parts.length ? `: ${parts.join(', ')}` : '';
}

export async function suggestPutaway(db: Db, orgId: string, p: {
  warehouseId: string; itemId: string; lotId: string | null; qty: number; status: string; excludeLocationIds?: string[]; ownerId?: string;
}): Promise<PutawaySuggestion | null> {
  const ctx = { warehouseId: p.warehouseId, itemId: p.itemId };
  // Ajustes y artículo en una sola ida y vuelta a la base.
  const [strategiesR, zonesR, items, tempRuleR] = await Promise.all([
    resolveSetting<string[]>(db, orgId, PUTAWAY_STRATEGY.key, ctx),
    resolveSetting<string[]>(db, orgId, PUTAWAY_ZONE.key, ctx),
    db<(ItemFull & { attributes: Record<string, unknown> })[]>`
      SELECT id, sku, owner_id, base_uom, lot_controlled, serial_controlled, archived_at, weight_kg, length_cm, width_cm, height_cm,
             temperature_class, hazard_class, controlled, catch_weight, attributes
      FROM wms.item WHERE id = ${p.itemId}`,
    // Filtro rápido en SQL por temperatura (si se respeta) y controlados;
    // el resto de reglas se revisa candidata por candidata.
    resolveSetting<boolean>(db, orgId, ENFORCE_TEMPERATURE.key, ctx),
  ]);
  const strategies = strategiesR.value;
  const zones = zonesR.value;
  const exclude = p.excludeLocationIds ?? [];
  // Lo que está en cuarentena va a ubicaciones de cuarentena.
  const roles = p.status === 'quarantine' ? ['quarantine'] : ['storage', 'pick'];

  const item = items[0];
  if (!item) return null;
  const ownerId = p.ownerId ?? item.owner_id;
  const tempRule = tempRuleR.value;
  const tempClass = tempRule ? item.temperature_class : null;
  const onlyControlled = item.controlled;
  const prefs = await putawayPreferences(db, orgId, p.warehouseId, item);

  /** Primera candidata que cumple todas las reglas de destino. */
  const firstAllowed = async <T extends LocationFull>(rows: T[], strategy: string): Promise<T | null> => {
    const ranked = await rankCandidates(db, { orgId, warehouseId: p.warehouseId, item, lotId: p.lotId, qty: p.qty, status: p.status, strategy }, rows);
    let checks = 0;
    for (const loc of ranked) {
      if (exclude.includes(loc.id)) continue;
      if (checks++ >= MAX_CHECKS) break;
      // inTransit: lo que ya va en camino a la candidata (otros acomodos sugeridos) cuenta como ocupado.
      if (!(await destinationViolation(db, orgId, { loc, item, ownerId, lotId: p.lotId, qty: p.qty, inTransit: true }))) return loc;
    }
    return null;
  };

  // Condiciones comunes: ubicación viva, sin bloqueo de entrada ni congelada,
  // no dividida en compartimentos (se acomoda en el compartimento),
  // y de la temperatura correcta / controlada cuando es de almacenaje.
  const usable = db`l.archived_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM wms.location_lock k WHERE k.location_id = l.id AND k.released_at IS NULL
                    AND k.direction IN ('inbound','both','frozen'))
    AND NOT EXISTS (SELECT 1 FROM wms.location ch WHERE ch.parent_location_id = l.id AND ch.archived_at IS NULL)
    AND (${tempClass}::text IS NULL OR NOT (l.role = ANY(${STORAGE_ROLES})) OR l.temperature_class = ${tempClass})
    AND (NOT ${onlyControlled} OR NOT (l.role = ANY(${STORAGE_ROLES})) OR l.controlled)`;
  const cols = db(LOCATION_COLUMNS.map((c) => `l.${c}`));

  // Orden de preferencias (ver encabezado). Cada parte es sí/no o una altura.
  const prefOrder = db`
    (z.code = ANY(${prefs.groupZones}::text[])) DESC,
    ${prefs.bulky ? db`(l.kind = 'floor') DESC,` : db``}
    ${prefs.heavy ? db`coalesce(l.floor_height_cm, (SELECT r.level_heights_cm[CASE WHEN l.level ~ '^[0-9]{1,2}$' THEN l.level::int END]
                                                    FROM wms.rack r WHERE r.id = l.rack_id), 100000) ASC,` : db``}
    ${prefs.golden ? db`(l.floor_height_cm BETWEEN ${prefs.golden.min} AND ${prefs.golden.max}) DESC NULLS LAST,` : db``}`;

  for (const strategy of strategies) {
    if (strategy === 'fixed_location' && p.status !== 'quarantine') {
      // 1) Slots fijos del artículo en este almacén.
      const slots = await db<LocationFull[]>`
        SELECT ${cols} FROM wms.location_slot s JOIN wms.location l ON l.id = s.location_id
        WHERE s.item_id = ${p.itemId} AND s.archived_at IS NULL AND l.warehouse_id = ${p.warehouseId} AND ${usable}
        ORDER BY l.putaway_sequence, l.pick_sequence, l.code`;
      // 2) Compatibilidad: atributo fixed_location (texto o mapa { "ALMACEN": "UBICACION" }).
      const fixed = item.attributes?.fixed_location;
      const [w] = await db<{ code: string }[]>`SELECT code FROM wms.warehouse WHERE id = ${p.warehouseId}`;
      const code = typeof fixed === 'string' ? fixed : (fixed as Record<string, string> | undefined)?.[w!.code];
      const byAttr = code
        ? await db<LocationFull[]>`SELECT ${cols} FROM wms.location l WHERE l.warehouse_id = ${p.warehouseId} AND l.code = ${code} AND ${usable}`
        : [];
      const hit = await firstAllowed([...slots, ...byAttr], strategy);
      if (hit) return { locationId: hit.id, locationCode: hit.code, strategy, reason: t('Ubicación fija del artículo') };
    }
    if (strategy === 'consolidate' || strategy === 'consolidate_lot') {
      const sameLot = strategy === 'consolidate_lot';
      if (sameLot && !p.lotId) continue; // sin lote no hay con qué consolidar por lote
      const rows = await db<LocationFull[]>`
        SELECT ${cols} FROM wms.location l JOIN wms.zone z ON z.id = l.zone_id
        WHERE l.warehouse_id = ${p.warehouseId} AND ${usable} AND l.role = ANY(${roles})
          AND (cardinality(${zones}::text[]) = 0 OR z.code = ANY(${zones}))
          AND EXISTS (SELECT 1 FROM wms.inventory_balance b WHERE b.location_id = l.id AND b.item_id = ${p.itemId} AND b.qty > 0
                      AND ((${!sameLot} AND l.allow_mixed_lots) OR b.lot_id IS NOT DISTINCT FROM ${p.lotId}))
        ORDER BY l.putaway_sequence, l.pick_sequence, l.code LIMIT 50`;
      const hit = await firstAllowed(rows, strategy);
      if (hit) return { locationId: hit.id, locationCode: hit.code, strategy, reason: sameLot ? t('Consolida con el mismo lote') : t('Consolida con el mismo artículo') };
    }
    if (strategy === 'empty_location' || strategy === 'any_location') {
      const onlyEmpty = strategy === 'empty_location';
      const fill = onlyEmpty ? 'sequence' : prefs.fill;
      const hasStock = db`EXISTS (SELECT 1 FROM wms.inventory_balance b WHERE b.location_id = l.id AND b.qty > 0)`;
      const rows = await db<(LocationFull & { zone_code: string; kind: string })[]>`
        SELECT ${cols}, z.code AS zone_code FROM wms.location l JOIN wms.zone z ON z.id = l.zone_id
        WHERE l.warehouse_id = ${p.warehouseId} AND ${usable} AND l.role = ANY(${roles})
          AND (cardinality(${zones}::text[]) = 0 OR z.code = ANY(${zones}))
          AND NOT (l.id = ANY(${exclude}::uuid[]))
          AND (NOT ${onlyEmpty} OR NOT ${hasStock})
          -- una ubicación dedicada a otro artículo no es candidata
          AND NOT EXISTS (SELECT 1 FROM wms.location_slot s WHERE s.location_id = l.id AND s.archived_at IS NULL
                          AND s.exclusive AND s.item_id <> ${p.itemId})
          -- Un acomodo ya sugerido que sigue en camino cuenta como ocupación: una ubicación
          -- que no admite mezclar artículos no se sugiere para otro artículo mientras espera
          -- el suyo (si no, dos líneas recibidas seguidas chocan en el mismo hueco vacío).
          AND NOT EXISTS (SELECT 1 FROM wms.task tk WHERE tk.to_location_id = l.id AND tk.kind = 'putaway'
                          AND tk.status IN ('open','assigned','in_progress')
                          AND NOT l.allow_mixed_items AND tk.item_id IS DISTINCT FROM ${p.itemId})
        ORDER BY ${prefOrder}
          ${fill === 'partial_first' ? db`${hasStock} DESC,` : fill === 'empty_first' ? db`${hasStock} ASC,` : db``}
          l.putaway_sequence, l.pick_sequence, l.code LIMIT 200`;
      const hit = await firstAllowed(rows, strategy);
      if (hit) {
        const base = onlyEmpty ? t('Primera ubicación vacía') : fill === 'partial_first' ? t('Ubicación parcialmente llena con capacidad') : t('Ubicación con capacidad');
        return { locationId: hit.id, locationCode: hit.code, strategy, reason: base + preferenceReason(prefs, hit) };
      }
    }
  }
  return null;
}
