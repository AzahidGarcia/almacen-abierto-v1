// Búsquedas por código. Las integraciones, la importación y el escáner
// trabajan con códigos legibles (almacén "CDMX1", ubicación "A-01-02-03",
// SKU), no con UUIDs. Estas funciones traducen y validan.
import type { Db } from '../db/client.js';
import { invalid, missing } from '../core/errors.js';
import { t } from '../idiomas/index.js';

export async function warehouseByCode(db: Db, orgId: string, code: string) {
  const [w] = await db<{ id: string; code: string; timezone: string; archived_at: Date | null }[]>`
    SELECT id, code, timezone, archived_at FROM wms.warehouse WHERE org_id = ${orgId} AND code = ${code}`;
  if (!w) throw missing(t('No encontré el almacén "{code}".', { code }));
  if (w.archived_at) throw invalid(t('El almacén "{code}" está archivado.', { code }));
  return w;
}

// Almacenes ya buscados en el comando que corre. La llave es el contexto del
// comando (ctx), que es el mismo objeto en scope() y en el handler: así un
// comando de RF no consulta dos veces el mismo almacén. Al terminar el
// comando el contexto se libera y su caché con él (WeakMap).
const warehousesByCommand = new WeakMap<object, Map<string, ReturnType<typeof warehouseByCode>>>();

/** Igual que warehouseByCode, pero consulta una sola vez por comando. */
export function warehouseForCommand(ctx: { tx: Db; orgId: string }, code: string) {
  let seen = warehousesByCommand.get(ctx);
  if (!seen) warehousesByCommand.set(ctx, (seen = new Map()));
  let found = seen.get(code);
  if (!found) seen.set(code, (found = warehouseByCode(ctx.tx, ctx.orgId, code)));
  return found;
}

// Artículos ya buscados en el comando que corre (misma idea que los almacenes):
// un comando que revisa aprobación y luego ejecuta no lee dos veces el mismo SKU.
// Solo se recuerda lo que se encontró; un "no existe" se vuelve a consultar.
const itemsByCommand = new WeakMap<object, Map<string, ReturnType<typeof itemByCode>>>();

/** Igual que itemByCode, pero consulta una sola vez por comando. */
export function itemForCommand(ctx: { tx: Db; orgId: string }, code: string, ownerId?: string | null) {
  let seen = itemsByCommand.get(ctx);
  if (!seen) itemsByCommand.set(ctx, (seen = new Map()));
  const key = `${code}|${ownerId ?? ''}`;
  let found = seen.get(key);
  if (!found) {
    found = itemByCode(ctx.tx, ctx.orgId, code, ownerId);
    seen.set(key, found);
    found.catch(() => seen!.delete(key));
  }
  return found;
}

export async function zoneByCode(db: Db, warehouseId: string, code: string) {
  const [z] = await db<{ id: string; kind: string; archived_at: Date | null }[]>`
    SELECT id, kind, archived_at FROM wms.zone WHERE warehouse_id = ${warehouseId} AND code = ${code}`;
  if (!z) throw missing(t('No encontré la zona "{code}".', { code }));
  if (z.archived_at) throw invalid(t('La zona "{code}" está archivada.', { code }));
  return z;
}

export async function locationByCode(db: Db, warehouseId: string, code: string) {
  const [l] = await db<{ id: string; code: string; role: string; zone_id: string; archived_at: Date | null }[]>`
    SELECT id, code, role, zone_id, archived_at FROM wms.location WHERE warehouse_id = ${warehouseId} AND code = ${code}`;
  if (!l) throw missing(t('No encontré la ubicación "{code}".', { code }));
  if (l.archived_at) throw invalid(t('La ubicación "{code}" está archivada.', { code }));
  return l;
}

export async function ownerByCode(db: Db, orgId: string, code: string) {
  const [o] = await db<{ id: string; archived_at: Date | null }[]>`
    SELECT id, archived_at FROM wms.owner WHERE org_id = ${orgId} AND code = ${code}`;
  if (!o) throw missing(t('No encontré el dueño "{code}".', { code }));
  if (o.archived_at) throw invalid(t('El dueño "{code}" está archivado.', { code }));
  return o;
}

/** Dueño por defecto de la organización (el primero creado). */
export async function defaultOwner(db: Db, orgId: string) {
  const [o] = await db<{ id: string; code: string }[]>`
    SELECT id, code FROM wms.owner WHERE org_id = ${orgId} AND archived_at IS NULL ORDER BY created_at LIMIT 1`;
  if (!o) throw invalid(t('La organización no tiene dueños de inventario.'));
  return o;
}

export interface ItemRef {
  id: string;
  sku: string;
  owner_id: string;
  lot_controlled: boolean;
  serial_controlled: boolean;
  expiry_controlled: boolean;
  base_uom: string;
}

/**
 * Encuentra un artículo por SKU o por código de barras escaneado.
 * Si el código de barras corresponde a un empaque (caja), devuelve el factor.
 */
export async function itemByCode(db: Db, orgId: string, code: string, ownerId?: string | null): Promise<ItemRef & { factor: number }> {
  const bySku = await db<ItemRef[]>`
    SELECT id, sku, owner_id, lot_controlled, serial_controlled, expiry_controlled, base_uom FROM wms.item
    WHERE org_id = ${orgId} AND sku = ${code} AND archived_at IS NULL
      AND (${ownerId ?? null}::uuid IS NULL OR owner_id = ${ownerId ?? null})`;
  if (bySku.length > 1) throw invalid(t('El SKU "{code}" existe para varios dueños: indica el dueño.', { code }));
  if (bySku[0]) return { ...bySku[0], factor: 1 };
  const [byBarcode] = await db<(ItemRef & { uom: string | null })[]>`
    SELECT i.id, i.sku, i.owner_id, i.lot_controlled, i.serial_controlled, i.expiry_controlled, i.base_uom, b.uom
    FROM wms.item_barcode b JOIN wms.item i ON i.id = b.item_id
    WHERE b.org_id = ${orgId} AND b.barcode = ${code} AND i.archived_at IS NULL`;
  if (!byBarcode) throw missing(t('No encontré el artículo "{code}".', { code }));
  let factor = 1;
  if (byBarcode.uom && byBarcode.uom !== byBarcode.base_uom) {
    const [u] = await db<{ factor: number }[]>`SELECT factor FROM wms.item_uom WHERE item_id = ${byBarcode.id} AND uom = ${byBarcode.uom}`;
    factor = u?.factor ?? 1;
  }
  return { ...byBarcode, factor };
}

/** Busca o crea un lote del artículo. */
export async function ensureLot(db: Db, orgId: string, itemId: string, lotCode: string, expiry?: string | null) {
  const [existing] = await db<{ id: string; expiry_date: string | null; on_hold: boolean }[]>`
    SELECT id, expiry_date::text, on_hold FROM wms.lot WHERE item_id = ${itemId} AND lot_code = ${lotCode}`;
  if (existing) {
    if (expiry && existing.expiry_date && existing.expiry_date !== expiry) {
      throw invalid(t('El lote {lotCode} ya existe con caducidad {expiry_date}, distinta a {expiry}.', { lotCode, expiry_date: existing.expiry_date, expiry }));
    }
    return existing;
  }
  const [created] = await db<{ id: string; expiry_date: string | null; on_hold: boolean }[]>`
    INSERT INTO wms.lot (org_id, item_id, lot_code, expiry_date) VALUES (${orgId}, ${itemId}, ${lotCode}, ${expiry ?? null})
    RETURNING id, expiry_date::text, on_hold`;
  return created!;
}
