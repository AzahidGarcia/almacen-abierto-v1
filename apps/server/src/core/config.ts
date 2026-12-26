// Configuración multinivel.
//
// Cada ajuste tiene un valor por defecto y puede sobrescribirse en distintos
// niveles. Al resolver, gana el nivel MÁS específico que tenga valor, en este
// orden (de más a menos específico):
//
//   artículo en ese almacén → artículo → clase del artículo (y sus clases
//   padre) → familia del artículo (subfamilia → familia → departamento) →
//   ubicación → tipo de ubicación → zona → dueño → almacén → organización →
//   valor por defecto
//
// "Artículo en ese almacén" (item_warehouse) sirve cuando el mismo artículo se
// maneja distinto en dos almacenes: por ejemplo FEFO en el CEDIS que surte a
// tiendas y FIFO en la bodega de refacciones. Como cada artículo pertenece a
// un solo dueño (item.owner_id), el nivel "artículo" ya es "artículo-dueño".
//
// El resultado siempre dice de dónde salió el valor, para que la pantalla
// pueda mostrar "FEFO, heredado de la clase Lácteos".
import { z, type ZodType } from 'zod';
import type { Db, Tx } from '../db/client.js';
import { invalid } from './errors.js';
import { m, t } from '../idiomas/index.js';

export type ScopeKind = 'org' | 'warehouse' | 'zone' | 'location_type' | 'location' | 'item_class' | 'item_family' | 'item' | 'owner' | 'item_warehouse';

export interface SettingDefinition<T = unknown> {
  key: string;
  label: string;
  description: string;
  default: T;
  schema: ZodType<T>;
  /** Niveles en los que tiene sentido configurarlo. */
  scopes: ScopeKind[];
}

const settings = new Map<string, SettingDefinition>();

export function defineSetting<T>(def: SettingDefinition<T>): SettingDefinition<T> {
  settings.set(def.key, def as SettingDefinition);
  return def;
}

export function getSettingDefinition(key: string): SettingDefinition {
  const def = settings.get(key);
  if (!def) throw invalid(t('No existe el ajuste "{key}".', { key }));
  return def;
}

/**
 * ¿Se puede fijar este ajuste en este nivel? Dos niveles se permiten sin
 * declararlos en cada ajuste:
 * - la familia de artículos (item_family) vale donde vale la clase;
 * - artículo-almacén (item_warehouse) vale si el ajuste admite artículo y almacén.
 */
export function scopeAllowed(def: SettingDefinition, kind: ScopeKind): boolean {
  if (def.scopes.includes(kind)) return true;
  if (kind === 'item_family') return def.scopes.includes('item_class');
  return kind === 'item_warehouse' && def.scopes.includes('item') && def.scopes.includes('warehouse');
}

export function listSettingDefinitions(): SettingDefinition[] {
  return [...settings.values()].sort((a, b) => a.key.localeCompare(b.key));
}

/** Lo que la configuración necesita de una ubicación que ya se leyó. */
export interface KnownLocation {
  id: string;
  zone_id: string;
  warehouse_id: string;
  location_type_id: string | null;
}

/** Contexto para resolver: lo que se sepa del lugar y del producto. */
export interface ResolveContext {
  warehouseId?: string | null;
  zoneId?: string | null;
  locationTypeId?: string | null;
  locationId?: string | null;
  /**
   * La fila de la ubicación (locationId), si quien llama ya la tiene: así no
   * se vuelve a consultar su zona, almacén y tipo. Es lo que hace
   * applyMovement en cada movimiento.
   */
  location?: KnownLocation | null;
  itemId?: string | null;
  ownerId?: string | null;
}

export interface Resolved<T = unknown> {
  value: T;
  source: { scopeKind: ScopeKind | 'default'; scopeId: string | null };
}

// ---------------------------------------------------------------------
// Memoria por transacción
// ---------------------------------------------------------------------
// Un solo comando de RF resuelve muchos ajustes (recibir una línea resuelve
// unos 20) y casi siempre del mismo artículo. Dentro de una transacción se
// recuerda lo que no cambia mientras el comando corre: los niveles del
// artículo (artículo-almacén, clases, familias y dueño) y los valores
// guardados. Se guarda la PROMESA, para que dos lecturas pedidas a la vez se
// junten en una.
//
// Los valores guardados se leen en dos partes, sin importar la llave:
//  - los "generales" (organización, almacén, zona, dueño, clase, familia,
//    tipo de ubicación): pocos, se leen una vez por transacción;
//  - los de un artículo, artículo-almacén o ubicación en particular (pueden
//    ser miles en la organización): se leen solo los del artículo o la
//    ubicación que se está resolviendo, también una vez.
// Así, los 20 ajustes de recibir una línea salen de 2 o 3 consultas en vez
// de 20. El resultado es el mismo: son exactamente las filas que podrían
// coincidir con algún nivel del contexto.
//
// Los comandos que cambian esos datos (setting.set, clase o familia de un
// artículo, artículo-almacén) llaman a forgetConfigCache(ctx.tx) después de
// escribir, para que lo que se resuelva enseguida en el mismo comando vea el
// cambio. Fuera de una transacción no se recuerda nada.
interface SettingRow { scope_kind: ScopeKind; scope_id: string | null; value: unknown }
/** Valores guardados agrupados por llave. */
type RowsByKey = Map<string, SettingRow[]>;
interface ItemLevels { iw: string | null; owner: string | null; classes: string[]; families: string[] }
const itemLevelsByTx = new WeakMap<object, Map<string, Promise<ItemLevels>>>();
const generalRowsByTx = new WeakMap<object, Map<string, Promise<RowsByKey>>>();
const specificRowsByTx = new WeakMap<object, Map<string, Promise<RowsByKey>>>();
const isTx = (db: Db) => typeof (db as Tx).savepoint === 'function';

/**
 * Niveles que pueden tener miles de filas: se leen solo los del contexto.
 * (La misma lista va escrita en generalRows, para que use el índice
 * setting_general de la migración 160.)
 */
const SPECIFIC_SCOPES: ScopeKind[] = ['item_warehouse', 'item', 'location'];

/** Olvida lo recordado en esta transacción (después de escribir ajustes, clases, familias o artículo-almacén). */
export function forgetConfigCache(db: Db): void {
  itemLevelsByTx.delete(db);
  generalRowsByTx.delete(db);
  specificRowsByTx.delete(db);
}

function groupByKey(rows: (SettingRow & { key: string })[]): RowsByKey {
  const out: RowsByKey = new Map();
  for (const r of rows) {
    const list = out.get(r.key);
    if (list) list.push(r);
    else out.set(r.key, [r]);
  }
  return out;
}

/** Devuelve lo recordado para `key` en esta transacción o lo lee con `load`. */
function remember<T>(store: WeakMap<object, Map<string, Promise<T>>>, db: Db, key: string, load: () => Promise<T>): Promise<T> {
  if (!isTx(db)) return load();
  let byKey = store.get(db);
  if (!byKey) store.set(db, (byKey = new Map()));
  let found = byKey.get(key);
  if (!found) {
    found = load();
    byKey.set(key, found);
    // Si la lectura falla no se recuerda: quien vuelva a pedirla verá su propio error.
    found.catch(() => byKey!.delete(key));
  }
  return found;
}

/** Valores guardados de los niveles generales (todas las llaves), una vez por transacción. */
function generalRows(db: Db, orgId: string) {
  return remember(generalRowsByTx, db, orgId, async () => groupByKey(await db<(SettingRow & { key: string })[]>`
    SELECT key, scope_kind, scope_id, value FROM wms.setting
    WHERE org_id = ${orgId} AND archived_at IS NULL AND scope_kind NOT IN ('item_warehouse', 'item', 'location')`));
}

/**
 * Valores guardados de artículos, artículo-almacén y ubicaciones concretos
 * (todas las llaves). Los que aún no se conocen en esta transacción se piden
 * juntos en una consulta.
 */
function specificRows(db: Tx, orgId: string, scopes: { scopeKind: ScopeKind; scopeId: string | null }[]): Promise<RowsByKey[]> {
  let byScope = specificRowsByTx.get(db);
  if (!byScope) specificRowsByTx.set(db, (byScope = new Map()));
  const keyOf = (c: { scopeKind: string; scopeId: string | null }) => `${orgId}|${c.scopeKind}|${c.scopeId}`;
  const missing = scopes.filter((c) => !byScope!.has(keyOf(c)));
  if (missing.length) {
    const reading = db<(SettingRow & { key: string })[]>`
      SELECT key, scope_kind, scope_id, value FROM wms.setting
      WHERE org_id = ${orgId} AND archived_at IS NULL
        AND scope_kind = ANY(${missing.map((c) => c.scopeKind)}) AND scope_id = ANY(${missing.map((c) => c.scopeId)}::uuid[])`.execute();
    for (const c of missing) {
      const k = keyOf(c);
      const one = reading.then((rows) => groupByKey(rows.filter((r) => r.scope_kind === c.scopeKind && r.scope_id === c.scopeId)));
      byScope.set(k, one);
      // Si la lectura falla no se recuerda (quien vuelva a pedirla verá su propio error).
      one.catch(() => { if (byScope!.get(k) === one) byScope!.delete(k); });
    }
  }
  return Promise.all(scopes.map((c) => byScope!.get(keyOf(c))!));
}

/**
 * Niveles del artículo en UNA consulta: su fila artículo-almacén, su dueño, sus
 * clases (de la propia a la raíz) y sus familias (subfamilia, familia y
 * departamento). Antes eran cuatro consultas, una tras otra.
 */
function itemLevels(db: Db, itemId: string, warehouseId: string | null | undefined) {
  return remember(itemLevelsByTx, db, `${itemId}|${warehouseId ?? ''}`, async () => {
    const [row] = await db<ItemLevels[]>`
      SELECT
        (SELECT id FROM wms.item_warehouse WHERE item_id = ${itemId} AND warehouse_id = ${warehouseId ?? null}::uuid) AS iw,
        (SELECT owner_id FROM wms.item WHERE id = ${itemId}) AS owner,
        ARRAY(
          WITH RECURSIVE chain AS (
            SELECT c.id, c.parent_id, 0 AS depth FROM wms.item i JOIN wms.item_class c ON c.id = i.item_class_id WHERE i.id = ${itemId}
            UNION ALL
            SELECT p.id, p.parent_id, chain.depth + 1 FROM wms.item_class p JOIN chain ON p.id = chain.parent_id
          ) SELECT id::text FROM chain ORDER BY depth) AS classes,
        ARRAY(
          WITH RECURSIVE chain AS (
            SELECT f.id, f.parent_id, 0 AS depth FROM wms.item i JOIN wms.item_family f ON f.id = i.item_family_id WHERE i.id = ${itemId}
            UNION ALL
            SELECT p.id, p.parent_id, chain.depth + 1 FROM wms.item_family p JOIN chain ON p.id = chain.parent_id WHERE chain.depth < 20
          ) SELECT id::text FROM chain ORDER BY depth) AS families`;
    return row!;
  });
}

/** Resuelve un ajuste para un contexto dado. */
export async function resolveSetting<T>(db: Db, orgId: string, key: string, context: ResolveContext = {}): Promise<Resolved<T>> {
  const def = getSettingDefinition(key);
  let candidates: { scopeKind: ScopeKind; scopeId: string | null }[];
  let rows: SettingRow[];
  if (isTx(db)) {
    // Los niveles del contexto y los valores generales se piden juntos (una
    // ida y vuelta); luego, si hace falta, los del artículo y la ubicación.
    const [cands, general] = await Promise.all([buildCandidates(db, context), generalRows(db, orgId)]);
    const specific = cands.filter((c) => SPECIFIC_SCOPES.includes(c.scopeKind) && c.scopeId);
    const specificByScope = specific.length ? await specificRows(db as Tx, orgId, specific) : [];
    candidates = cands;
    rows = [...(general.get(key) ?? []), ...specificByScope.flatMap((m) => m.get(key) ?? [])];
  } else {
    // Fuera de una transacción: como siempre, todas las filas de la llave.
    [candidates, rows] = await Promise.all([
      buildCandidates(db, context),
      db<SettingRow[]>`SELECT scope_kind, scope_id, value FROM wms.setting WHERE org_id = ${orgId} AND key = ${key} AND archived_at IS NULL`,
    ]);
  }
  for (const c of candidates) {
    const hit = rows.find((r) => r.scope_kind === c.scopeKind && (r.scope_id ?? null) === (c.scopeId ?? null));
    if (hit) return { value: hit.value as T, source: { scopeKind: c.scopeKind, scopeId: c.scopeId } };
  }
  return { value: def.default as T, source: { scopeKind: 'default', scopeId: null } };
}

/** Lista ordenada de niveles a revisar, del más específico al más general. */
async function buildCandidates(db: Db, ctx: ResolveContext): Promise<{ scopeKind: ScopeKind; scopeId: string | null }[]> {
  const out: { scopeKind: ScopeKind; scopeId: string | null }[] = [];
  let { warehouseId, zoneId, locationTypeId, ownerId } = ctx;
  const { itemId, locationId } = ctx;
  // La ubicación ya leída solo sirve si es la misma del contexto.
  const known = ctx.location && ctx.location.id === locationId ? ctx.location : null;

  if (itemId) {
    // Para el nivel artículo-almacén hace falta saber el almacén: sale del
    // contexto, de la ubicación o de la zona.
    if (!warehouseId && locationId) {
      const [l] = known ? [known] : await db<{ warehouse_id: string }[]>`SELECT warehouse_id FROM wms.location WHERE id = ${locationId}`;
      warehouseId = l?.warehouse_id ?? null;
    }
    if (!warehouseId && zoneId) {
      const [z] = await db<{ warehouse_id: string }[]>`SELECT warehouse_id FROM wms.zone WHERE id = ${zoneId}`;
      warehouseId = z?.warehouse_id ?? null;
    }
    // Artículo-almacén, artículo, clases (de la propia a la raíz) y familias
    // (subfamilia, familia y departamento, migración 110).
    const lv = await itemLevels(db, itemId, warehouseId);
    if (lv.iw) out.push({ scopeKind: 'item_warehouse', scopeId: lv.iw });
    out.push({ scopeKind: 'item', scopeId: itemId });
    for (const c of lv.classes) out.push({ scopeKind: 'item_class', scopeId: c });
    for (const f of lv.families) out.push({ scopeKind: 'item_family', scopeId: f });
    ownerId ??= lv.owner;
  }
  if (locationId) {
    out.push({ scopeKind: 'location', scopeId: locationId });
    const [loc] = known ? [known] : await db<{ zone_id: string; warehouse_id: string; location_type_id: string | null }[]>`
      SELECT zone_id, warehouse_id, location_type_id FROM wms.location WHERE id = ${locationId}`;
    zoneId ??= loc?.zone_id;
    warehouseId ??= loc?.warehouse_id;
    locationTypeId ??= loc?.location_type_id;
  }
  if (locationTypeId) out.push({ scopeKind: 'location_type', scopeId: locationTypeId });
  if (zoneId) {
    out.push({ scopeKind: 'zone', scopeId: zoneId });
    if (!warehouseId) {
      const [z] = await db<{ warehouse_id: string }[]>`SELECT warehouse_id FROM wms.zone WHERE id = ${zoneId}`;
      warehouseId = z?.warehouse_id;
    }
  }
  if (ownerId) out.push({ scopeKind: 'owner', scopeId: ownerId });
  if (warehouseId) out.push({ scopeKind: 'warehouse', scopeId: warehouseId });
  out.push({ scopeKind: 'org', scopeId: null });
  return out;
}

// ---------------------------------------------------------------------
// Ajustes del núcleo. Los módulos pueden definir más con defineSetting().
// ---------------------------------------------------------------------

export const ALLOCATION_STRATEGY = defineSetting({
  key: 'outbound.allocation_strategy',
  label: m('Estrategia de asignación'),
  description:
    m('Qué inventario se toma primero al asignar pedidos: el que entró primero (FIFO, por fecha de recepción del lote), el que caduca antes (FEFO), el más reciente (LIFO), el fabricado primero (FMFO) o por código de lote ascendente (LOT). El cliente puede tener su propia rotación.'),
  default: 'FIFO' as 'FIFO' | 'FEFO' | 'LIFO' | 'FMFO' | 'LOT',
  schema: z.enum(['FIFO', 'FEFO', 'LIFO', 'FMFO', 'LOT']),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const RECEIPT_OVER_TOLERANCE = defineSetting({
  key: 'inbound.over_receipt_tolerance_pct',
  label: m('Tolerancia de recepción de más (%)'),
  description: m('Cuánto se puede recibir por encima de lo esperado en el ASN antes de pedir aprobación.'),
  default: 0,
  schema: z.number().min(0).max(100),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const RECEIVE_TO_QUARANTINE = defineSetting({
  key: 'inbound.receive_to_quarantine',
  label: m('Recibir en cuarentena'),
  description: m('Si está activo, lo recibido entra con estado cuarentena hasta que control de calidad lo libere.'),
  default: false,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const REQUIRE_TEMPERATURE = defineSetting({
  key: 'inbound.require_temperature',
  label: m('Pedir temperatura al recibir'),
  description: m('Función propia del artículo o su clase: al recibir hay que capturar la temperatura (cadena de frío).'),
  default: false,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'item_class', 'item'],
});

export const MIN_SHELF_LIFE_DAYS = defineSetting({
  key: 'outbound.min_remaining_shelf_life_days',
  label: m('Vida útil mínima para surtir (días)'),
  description: m('No se asignan lotes que caduquen antes de esta cantidad de días.'),
  default: 0,
  schema: z.number().int().min(0),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const PUTAWAY_STRATEGY = defineSetting({
  key: 'inbound.putaway_strategy',
  label: m('Estrategia de acomodo'),
  description:
    m('Orden de preferencia para sugerir ubicación: ubicación fija, consolidar con el mismo lote, consolidar con el mismo artículo, primera ubicación vacía o cualquiera con capacidad.'),
  default: ['fixed_location', 'consolidate', 'empty_location'] as string[],
  schema: z.array(z.enum(['fixed_location', 'consolidate_lot', 'consolidate', 'empty_location', 'any_location'])).min(1),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item', 'zone'],
});

export const PUTAWAY_ZONE = defineSetting({
  key: 'inbound.putaway_zone_codes',
  label: m('Zonas preferidas de acomodo'),
  description: m('Códigos de zona donde se buscan ubicaciones para este artículo o clase (vacío = cualquiera de almacenaje).'),
  default: [] as string[],
  schema: z.array(z.string()),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const CORRECTION_WINDOW_HOURS = defineSetting({
  key: 'inventory.correction_window_hours',
  label: m('Ventana de corrección sin aprobación (horas)'),
  description: m('Tiempo en el que quien capturó un movimiento puede corregirlo sin que otra persona apruebe.'),
  default: 12,
  schema: z.number().min(0),
  scopes: ['org', 'warehouse'],
});

export const ADJUST_APPROVAL_UNITS = defineSetting({
  key: 'inventory.adjust_approval_threshold_units',
  label: m('Umbral de aprobación de ajustes (unidades)'),
  description: m('Ajustes o correcciones mayores a esta cantidad necesitan aprobación de otra persona.'),
  default: 50,
  schema: z.number().min(0),
  scopes: ['org', 'warehouse', 'item_class', 'item'],
});

export const BULK_ARCHIVE_THRESHOLD = defineSetting({
  key: 'security.bulk_archive_threshold',
  label: m('Archivado masivo que pide aprobación'),
  description: m('Archivar más registros que este número en una sola acción requiere aprobación de otra persona.'),
  default: 20,
  schema: z.number().int().min(1),
  scopes: ['org'],
});

export const MFA_REQUIRED_ROLES = defineSetting({
  key: 'security.mfa_required_roles',
  label: m('Roles que requieren MFA'),
  description: m('Usuarios con estos roles deben activar el segundo factor para operar. "*" = cualquier usuario con todos los permisos, se llame como se llame su rol.'),
  default: ['admin', '*'] as string[],
  schema: z.array(z.string()),
  scopes: ['org'],
});

export const COUNT_RECOUNT_TOLERANCE = defineSetting({
  key: 'count.recount_tolerance_units',
  label: m('Diferencia que pide reconteo'),
  description: m('Si un conteo difiere del sistema por más de estas unidades, se pide un segundo conteo antes de ajustar.'),
  default: 0,
  schema: z.number().min(0),
  scopes: ['org', 'warehouse', 'item_class', 'item'],
});

export const REQUIRE_PACKING = defineSetting({
  key: 'outbound.require_packing',
  label: m('Exigir empaque antes de embarcar'),
  description: m('Si está activo, un pedido solo se embarca cuando todo lo surtido quedó en cajas cerradas.'),
  default: false,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'owner'],
});

export const PICK_FROM_STORAGE = defineSetting({
  key: 'outbound.allow_pick_from_storage',
  label: m('Surtir directo de almacenaje'),
  description: m('Si está activo, cuando las ubicaciones de surtido no alcanzan se asigna desde almacenaje.'),
  default: true,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});
