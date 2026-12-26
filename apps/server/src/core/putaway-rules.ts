// Reglas de acomodo de entradas, encima del motor de core/putaway.ts.
//
// core/putaway.ts ya resuelve la estrategia normal (ubicación fija,
// consolidar, primera vacía, cualquiera con capacidad, zonas preferidas).
// Aquí se agregan las reglas que un almacén real necesita alrededor:
//   1. Estado de la mercancía: lo dañado o retenido va a devoluciones o
//      cuarentena, nunca a almacenaje.
//   2. Velocidad ABC: los artículos A van a las zonas que se configuren para A
//      (normalmente las más cercanas al andén o a surtido), los B y C a otras.
//   3. Desborde: si no hay ubicación, se manda a la ubicación de desborde del
//      almacén y se avisa; si tampoco hay desborde, la tarea queda sin destino.
// Todo es ajustable por nivel con la configuración multinivel.
import { z } from 'zod';
import type { Db } from '../db/client.js';
import { defineSetting, resolveSetting } from './config.js';
import { destinationViolation, LOCATION_COLUMNS, type ItemFull, type LocationFull } from './location-rules.js';
import { abcClassOf, rankCandidates, suggestPutaway, type PutawaySuggestion } from './putaway.js';
import { m, t } from '../idiomas/index.js';

export const PUTAWAY_ABC_ZONES = defineSetting({
  key: 'inbound.putaway_abc_zones',
  label: m('Zonas de acomodo por velocidad (ABC)'),
  description:
    m('Zonas donde se busca primero según la clase ABC del artículo (por unidades surtidas en 90 días o el atributo abc_class). Ejemplo: {"A":["PICK"],"B":["STO"],"C":["ALTO"]}. Vacío = no se usa.'),
  default: {} as Record<string, string[]>,
  schema: z.object({ A: z.array(z.string()).optional(), B: z.array(z.string()).optional(), C: z.array(z.string()).optional() }).strict() as never,
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const PUTAWAY_OVERFLOW_LOCATION = defineSetting({
  key: 'inbound.putaway_overflow_location',
  label: m('Ubicación de desborde'),
  description: m('Código de la ubicación a donde va lo recibido cuando no hay lugar en almacenaje. Vacío = la tarea queda sin destino y se avisa.'),
  default: '',
  schema: z.string().max(64),
  scopes: ['org', 'warehouse'],
});

export const PUTAWAY_TWO_STEP = defineSetting({
  key: 'inbound.putaway_two_step',
  label: m('Acomodo en dos pasos'),
  description: m('Primero se lleva a una zona intermedia (por ejemplo frente al pasillo) y luego a su ubicación final.'),
  default: false,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const PUTAWAY_STAGING_LOCATION = defineSetting({
  key: 'inbound.putaway_staging_location',
  label: m('Ubicación intermedia de acomodo'),
  description: m('Código de la ubicación intermedia para el acomodo en dos pasos.'),
  default: '',
  schema: z.string().max(64),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const PUTAWAY_RELEASE = defineSetting({
  key: 'inbound.putaway_release',
  label: m('Liberación del acomodo'),
  description: m('immediate: el acomodo se puede trabajar en cuanto se recibe. manual: el supervisor revisa la vista previa y lo libera.'),
  default: 'immediate' as 'immediate' | 'manual',
  schema: z.enum(['immediate', 'manual']),
  scopes: ['org', 'warehouse', 'owner'],
});

/** A qué tipos de ubicación puede ir la mercancía según su estado. */
export function rolesForStatus(status: string): string[] {
  if (status === 'quarantine') return ['quarantine'];
  if (status === 'damaged' || status === 'hold') return ['returns', 'quarantine'];
  return ['storage', 'pick'];
}

/** La clase ABC vive en putaway.ts (la usan las preferencias ergonómicas); se reexporta aquí. */
export { abcClassOf } from './putaway.js';

type Candidate = LocationFull & { units: number; same_item: boolean };

/**
 * Busca dentro de unas zonas: primero donde ya hay del mismo artículo, luego
 * vacía, luego cualquiera. Cada candidata se revisa con las mismas reglas de
 * destino que applyMovement (capacidad, mezclas, temperatura, grupos de
 * almacenamiento, compartimentos...), así que lo sugerido siempre se puede
 * acomodar.
 */
async function searchZones(db: Db, orgId: string, p: {
  warehouseId: string; itemId: string; lotId: string | null; qty: number; status: string; roles: string[]; zones: string[]; exclude: string[];
}): Promise<{ id: string; code: string; reason: string } | null> {
  const [item] = await db<ItemFull[]>`
    SELECT id, sku, owner_id, base_uom, lot_controlled, serial_controlled, archived_at, weight_kg, length_cm, width_cm, height_cm,
           temperature_class, hazard_class, controlled, catch_weight
    FROM wms.item WHERE id = ${p.itemId}`;
  if (!item) return null;
  const rows = await db<Candidate[]>`
    SELECT ${db(LOCATION_COLUMNS.map((c) => `l.${c}`))},
           coalesce((SELECT sum(b.qty) FROM wms.inventory_balance b WHERE b.location_id = l.id), 0)::float AS units,
           EXISTS (SELECT 1 FROM wms.inventory_balance b WHERE b.location_id = l.id AND b.item_id = ${p.itemId} AND b.qty > 0) AS same_item
    FROM wms.location l JOIN wms.zone z ON z.id = l.zone_id
    WHERE l.warehouse_id = ${p.warehouseId} AND l.archived_at IS NULL AND l.role = ANY(${p.roles})
      AND (cardinality(${p.zones}::text[]) = 0 OR z.code = ANY(${p.zones}))
      AND NOT (l.id = ANY(${p.exclude}::uuid[]))
      AND NOT EXISTS (SELECT 1 FROM wms.location_lock k WHERE k.location_id = l.id AND k.released_at IS NULL
                      AND k.direction IN ('inbound','both','frozen'))
    ORDER BY l.pick_sequence, l.code LIMIT 300`;
  const ranked = await rankCandidates(db, { orgId, warehouseId: p.warehouseId, item, lotId: p.lotId, qty: p.qty, status: p.status, strategy: 'zones' }, rows);
  const ordered: [Candidate[], string][] = [
    [ranked.filter((c) => c.same_item), t('consolida con el mismo artículo')],
    [ranked.filter((c) => c.units === 0), t('primera ubicación vacía (la más cercana en el recorrido)')],
    [ranked, t('ubicación con capacidad')],
  ];
  let checks = 0;
  const seen = new Set<string>();
  for (const [list, reason] of ordered) {
    for (const c of list) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      if (checks++ >= 80) return null;
      if (!(await destinationViolation(db, orgId, { loc: c, item, ownerId: item.owner_id, lotId: p.lotId, qty: p.qty, inTransit: true }))) {
        return { id: c.id, code: c.code, reason };
      }
    }
  }
  return null;
}

/**
 * Sugerencia completa para lo recibido. Devuelve null solo si no hay ni
 * ubicación ni desborde configurado.
 */
export async function suggestInboundLocation(db: Db, orgId: string, p: {
  warehouseId: string; itemId: string; lotId: string | null; qty: number; status: string; excludeLocationIds?: string[];
}): Promise<(PutawaySuggestion & { overflow?: boolean }) | null> {
  const exclude = p.excludeLocationIds ?? [];
  const sctx = { warehouseId: p.warehouseId, itemId: p.itemId };

  // 1) Dañado o retenido: a devoluciones o cuarentena.
  if (p.status === 'damaged' || p.status === 'hold') {
    const hit = await searchZones(db, orgId, { ...p, roles: rolesForStatus(p.status), zones: [], exclude });
    if (hit) return { locationId: hit.id, locationCode: hit.code, strategy: 'status', reason: p.status === 'damaged' ? t('Mercancía dañada: {reason}', { reason: hit.reason }) : t('Mercancía retenida: {reason}', { reason: hit.reason }) };
  } else {
    // 2) Velocidad ABC (solo si hay zonas configuradas para la clase del artículo).
    if (p.status === 'available') {
      const abcZones = (await resolveSetting<Record<string, string[]>>(db, orgId, PUTAWAY_ABC_ZONES.key, sctx)).value;
      if (Object.keys(abcZones).length) {
        const abc = await abcClassOf(db, p.warehouseId, p.itemId);
        const zones = abcZones[abc] ?? [];
        if (zones.length) {
          const hit = await searchZones(db, orgId, { ...p, roles: rolesForStatus(p.status), zones, exclude });
          if (hit) return { locationId: hit.id, locationCode: hit.code, strategy: 'abc_velocity', reason: t('Artículo clase {abc}: {reason}', { abc, reason: hit.reason }) };
        }
      }
    }
    // 3) Motor normal (ubicación fija, consolidar, vacía, cualquiera, zonas preferidas).
    const normal = await suggestPutaway(db, orgId, { ...p, excludeLocationIds: exclude });
    if (normal) return normal;
  }

  // 4) Desborde.
  const overflowCode = (await resolveSetting<string>(db, orgId, PUTAWAY_OVERFLOW_LOCATION.key, { warehouseId: p.warehouseId })).value;
  if (overflowCode) {
    const [loc] = await db<{ id: string; code: string }[]>`
      SELECT id, code FROM wms.location WHERE warehouse_id = ${p.warehouseId} AND code = ${overflowCode} AND archived_at IS NULL`;
    if (loc && !exclude.includes(loc.id)) {
      return { locationId: loc.id, locationCode: loc.code, strategy: 'overflow', reason: t('Sin ubicación disponible: va a desborde'), overflow: true };
    }
  }
  return null;
}
