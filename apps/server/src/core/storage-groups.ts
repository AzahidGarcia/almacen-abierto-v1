// Grupos de almacenamiento y matriz de compatibilidad.
//
// Un grupo de almacenamiento dice "qué tipo de cosa es" para efectos de dónde
// se puede guardar: seco, húmedo, refrigerado, alérgeno cacahuate, químico de
// limpieza, aerosol, batería de litio, alto valor... Un artículo puede tener
// varios grupos y los hereda de su familia y de su clase (ver la función SQL
// wms.item_storage_groups de la migración 110).
//
// Con los grupos se configuran dos cosas:
//   1. Restricciones de zona o ubicación: "este compartimento solo acepta
//      secos", "en esta zona no entran químicos".
//   2. Matriz de compatibilidad entre dos grupos, con nivel de separación:
//        location -> no en la misma ubicación (cada compartimento cuenta aparte)
//        adjacent -> tampoco en ubicaciones contiguas
//        aisle    -> no en el mismo pasillo
//        zone     -> no en la misma zona
//        below    -> el grupo A nunca encima del grupo B en la misma columna
//        none     -> permitido (anula una regla de un ámbito más general)
//      La regla puede ser de la organización, de un almacén o de una zona;
//      gana la más específica.
//
// La función principal, storageGroupViolation, la llama destinationViolation
// (core/location-rules.ts), así que aplica a todos los movimientos y al
// sugeridor de acomodo.
import type { Db } from '../db/client.js';
import { memoized } from './lookup-memo.js';
import { m, t } from '../idiomas/index.js';

export interface GroupViolation { rule: string; message: string }

/** Lo que se necesita saber de la ubicación destino. */
export interface GroupLocation {
  id: string;
  code: string;
  warehouse_id: string;
  zone_id: string;
  role: string;
  aisle: string | null;
  bay: string | null;
  level: string | null;
  parent_location_id: string | null;
  floor_height_cm: number | null;
}

export const SEPARATION_LABEL: Record<string, string> = {
  none: m('permitido'),
  location: m('no en la misma ubicación'),
  adjacent: m('ni en la misma ubicación ni en contiguas'),
  aisle: m('no en el mismo pasillo'),
  zone: m('no en la misma zona'),
  below: m('siempre abajo (nunca encima)'),
};

/** Grupos efectivos (ids) de un artículo, con herencia de familia y clase. */
export async function itemStorageGroups(db: Db, itemId: string): Promise<string[]> {
  const [row] = await db<{ groups: string[] }[]>`SELECT wms.item_storage_groups(${itemId}) AS groups`;
  return row?.groups ?? [];
}

/** Nombres de grupos para los mensajes. */
async function groupNames(db: Db, ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const rows = await db<{ id: string; name: string }[]>`SELECT id, name FROM wms.storage_group WHERE id = ANY(${ids}::uuid[])`;
  return new Map(rows.map((r) => [r.id, r.name]));
}

export interface EffectiveRule { group_a: string; group_b: string; separation: string }

/**
 * Reglas de la matriz que aplican a estos grupos en esta ubicación: por cada
 * par de grupos se queda la del ámbito más específico (zona > almacén >
 * organización). Se quitan las "none" (permitido).
 */
export async function effectiveRules(db: Db, orgId: string, groups: string[], loc: { warehouse_id: string; zone_id: string }): Promise<EffectiveRule[]> {
  if (!groups.length) return [];
  const rows = await db<EffectiveRule[]>`
    SELECT DISTINCT ON (least(r.group_a, r.group_b), greatest(r.group_a, r.group_b)) r.group_a, r.group_b, r.separation
    FROM wms.storage_group_rule r
    JOIN wms.storage_group ga ON ga.id = r.group_a AND ga.archived_at IS NULL
    JOIN wms.storage_group gb ON gb.id = r.group_b AND gb.archived_at IS NULL
    WHERE r.org_id = ${orgId} AND r.archived_at IS NULL
      AND (r.group_a = ANY(${groups}::uuid[]) OR r.group_b = ANY(${groups}::uuid[]))
      AND (r.warehouse_id IS NULL OR r.warehouse_id = ${loc.warehouse_id})
      AND (r.zone_id IS NULL OR r.zone_id = ${loc.zone_id})
    ORDER BY least(r.group_a, r.group_b), greatest(r.group_a, r.group_b),
             (r.zone_id IS NOT NULL) DESC, (r.warehouse_id IS NOT NULL) DESC`;
  return rows.filter((r) => r.separation !== 'none');
}

/**
 * Ubicaciones contiguas a una ubicación:
 *   - compartimentos hermanos, el padre y los hijos;
 *   - la misma columna del rack (mismo pasillo y bahía, arriba y abajo);
 *   - las bahías vecinas (±1) del mismo pasillo y nivel.
 * Se devuelve como condición SQL sobre el alias "l".
 */
function contiguousSql(db: Db, loc: GroupLocation) {
  return db`(
    l.id = ${loc.id}
    OR l.parent_location_id = ${loc.id}
    OR (${loc.parent_location_id}::uuid IS NOT NULL AND (l.parent_location_id = ${loc.parent_location_id} OR l.id = ${loc.parent_location_id}))
    OR (${loc.aisle}::text IS NOT NULL AND l.aisle = ${loc.aisle} AND (
          l.bay IS NOT DISTINCT FROM ${loc.bay}
          -- CASE para no convertir a número una bahía con letras
          OR (l.level IS NOT DISTINCT FROM ${loc.level} AND CASE WHEN l.bay ~ '^[0-9]+$' AND ${loc.bay ?? ''} ~ '^[0-9]+$'
              THEN abs(l.bay::int - ${loc.bay ?? '0'}::int) = 1 ELSE false END)))
  )`;
}

/** Condición SQL: "l" está más abajo que la ubicación destino (por altura o por nivel). */
function lowerThanSql(db: Db, loc: GroupLocation) {
  return db`(CASE WHEN l.floor_height_cm IS NOT NULL AND ${loc.floor_height_cm}::numeric IS NOT NULL
                  THEN l.floor_height_cm < ${loc.floor_height_cm}::numeric
                  ELSE l.level < ${loc.level} END)`;
}
function higherThanSql(db: Db, loc: GroupLocation) {
  return db`(CASE WHEN l.floor_height_cm IS NOT NULL AND ${loc.floor_height_cm}::numeric IS NOT NULL
                  THEN l.floor_height_cm > ${loc.floor_height_cm}::numeric
                  ELSE l.level > ${loc.level} END)`;
}

/** Primer saldo en el ámbito dado cuyo artículo tenga el grupo. */
async function stockWithGroup(db: Db, loc: GroupLocation, groupId: string, scope: ReturnType<typeof contiguousSql>, storageRoles: string[]) {
  const [hit] = await db<{ sku: string; code: string }[]>`
    SELECT i.sku, l.code FROM wms.inventory_balance b
    JOIN wms.location l ON l.id = b.location_id JOIN wms.item i ON i.id = b.item_id
    WHERE l.warehouse_id = ${loc.warehouse_id} AND b.qty > 0 AND l.role = ANY(${storageRoles})
      AND ${scope}
      AND ${groupId}::uuid = ANY(wms.item_storage_groups(b.item_id))
    ORDER BY (l.id = ${loc.id}) DESC, l.code LIMIT 1`;
  return hit ?? null;
}

/**
 * ¿La organización tiene alguna restricción (only/deny) o regla de matriz
 * activa? Son lo único que puede producir una violación de grupos, así que si
 * no hay ninguna se puede saltar toda la revisión. Es una consulta barata.
 */
export async function orgHasGroupRules(db: Db, orgId: string): Promise<boolean> {
  // En el ensayo de un lote se pregunta una sola vez (core/lookup-memo.ts).
  return memoized(`group-rules:${orgId}`, async () => {
    const [r] = await db<{ any: boolean }[]>`
      SELECT EXISTS (SELECT 1 FROM wms.storage_group_restriction WHERE org_id = ${orgId} AND archived_at IS NULL)
          OR EXISTS (SELECT 1 FROM wms.storage_group_rule WHERE org_id = ${orgId} AND archived_at IS NULL) AS any`;
    return !!r?.any;
  });
}

/**
 * Restricciones de zona/ubicación (only/deny) y matriz de compatibilidad.
 * Devuelve la primera regla que no se cumple o null.
 *   - Las restricciones aplican a cualquier ubicación donde se configuren.
 *   - La matriz solo aplica a ubicaciones donde el producto se guarda
 *     (storageRoles); en andén y preparación conviven cargas mixtas.
 */
export async function storageGroupViolation(db: Db, orgId: string, p: {
  loc: GroupLocation; itemId: string; sku: string; storageRoles: string[];
}): Promise<GroupViolation | null> {
  const { loc } = p;
  const groups = await itemStorageGroups(db, p.itemId);

  // 1) Restricciones de la ubicación, de su ubicación padre y de su zona.
  const restrictions = await db<{ level: number; mode: string; group_id: string; name: string }[]>`
    SELECT CASE WHEN r.target_kind = 'location' AND r.target_id = ${loc.id} THEN 3
                WHEN r.target_kind = 'location' THEN 2 ELSE 1 END AS level,
           r.mode, r.group_id, g.name
    FROM wms.storage_group_restriction r JOIN wms.storage_group g ON g.id = r.group_id AND g.archived_at IS NULL
    WHERE r.archived_at IS NULL
      AND ((r.target_kind = 'location' AND r.target_id IN (${loc.id}, ${loc.parent_location_id ?? loc.id}))
        OR (r.target_kind = 'zone' AND r.target_id = ${loc.zone_id}))`;
  const denied = restrictions.find((r) => r.mode === 'deny' && groups.includes(r.group_id));
  if (denied) {
    return { rule: 'group_denied', message: t('{sku} es del grupo "{name}" y la ubicación {code} no acepta ese grupo.', { sku: p.sku, name: denied.name, code: loc.code }) };
  }
  // Lista blanca: gana el nivel más específico que tenga una (ubicación > padre > zona).
  const onlyLevel = Math.max(0, ...restrictions.filter((r) => r.mode === 'only').map((r) => r.level));
  if (onlyLevel > 0) {
    const only = restrictions.filter((r) => r.mode === 'only' && r.level === onlyLevel);
    if (!only.some((r) => groups.includes(r.group_id))) {
      return {
        rule: 'group_only',
        message: t('La ubicación {code} solo acepta {only} y {sku} no es de ese grupo.', { code: loc.code, only: only.map((r) => `"${r.name}"`).join(' o '), sku: p.sku }),
      };
    }
  }

  // 2) Matriz de compatibilidad.
  if (!groups.length || !p.storageRoles.includes(loc.role)) return null;
  const rules = await effectiveRules(db, orgId, groups, loc);
  if (!rules.length) return null;
  const names = await groupNames(db, rules.flatMap((r) => [r.group_a, r.group_b]));
  for (const r of rules) {
    const mineA = groups.includes(r.group_a);
    const mineB = groups.includes(r.group_b);
    if (mineA && mineB) continue; // el artículo es de los dos grupos: no choca consigo mismo
    const mine = mineA ? r.group_a : r.group_b;
    const other = mineA ? r.group_b : r.group_a;
    const label = `${p.sku} (${names.get(mine)})`;
    const otherName = names.get(other);

    if (r.separation === 'below') {
      // group_a siempre abajo de group_b: nunca en la misma ubicación y,
      // en la misma columna, A debe quedar más abajo que B.
      const same = await stockWithGroup(db, loc, other, db`l.id = ${loc.id}`, p.storageRoles);
      if (same) return { rule: 'group_below', message: t('{label} no puede compartir la ubicación {code} con {sku} ({otherName}).', { label, code: loc.code, sku: same.sku, otherName }) };
      if (loc.aisle == null) continue;
      const column = db`l.aisle = ${loc.aisle} AND l.bay IS NOT DISTINCT FROM ${loc.bay}`;
      if (mineA) {
        // Soy A: no puede haber B más abajo que yo.
        const hit = await stockWithGroup(db, loc, other, db`${column} AND ${lowerThanSql(db, loc)}`, p.storageRoles);
        if (hit) return { rule: 'group_below', message: t('{label} debe ir abajo de {sku} ({otherName}), que está en {code}, más abajo que {code2}.', { label, sku: hit.sku, otherName, code: hit.code, code2: loc.code }) };
      } else {
        // Soy B: no puede haber A más arriba que yo.
        const hit = await stockWithGroup(db, loc, other, db`${column} AND ${higherThanSql(db, loc)}`, p.storageRoles);
        if (hit) return { rule: 'group_below', message: t('{label} no puede ir abajo de {sku} ({otherName}, en {code}): {otherName} siempre va abajo.', { label, sku: hit.sku, otherName, code: hit.code }) };
      }
      continue;
    }

    let scope;
    if (r.separation === 'location') scope = db`l.id = ${loc.id}`;
    else if (r.separation === 'adjacent') scope = contiguousSql(db, loc);
    else if (r.separation === 'aisle') scope = loc.aisle != null ? db`l.aisle = ${loc.aisle}` : contiguousSql(db, loc);
    else scope = db`l.zone_id = ${loc.zone_id}`;
    const hit = await stockWithGroup(db, loc, other, scope, p.storageRoles);
    if (hit) {
      const where = hit.code === loc.code ? t('que ya está en {code}', { code: loc.code }) : t('que está en {code}', { code: hit.code });
      return {
        rule: `group_${r.separation}`,
        message: t('{label} es incompatible con {sku} ({otherName}) {where}: regla "{separation}".', { label, sku: hit.sku, otherName, where, separation: t(SEPARATION_LABEL[r.separation]!) }),
      };
    }
  }
  return null;
}
