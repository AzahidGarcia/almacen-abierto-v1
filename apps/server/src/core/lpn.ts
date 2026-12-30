// LPN (license plate number): la etiqueta de un contenedor físico.
//
// Un LPN puede ser una tarima, una caja, un tote, una jaula o un contenedor,
// y puede ir dentro de otro (cajas dentro de una tarima). Lo que trae cada
// LPN (su "detalle": artículo, lote, serie, caducidad, dueño y cantidad) son
// los saldos de wms.inventory_balance con su lpn_id; no hay un segundo libro.
//
// Aquí viven las reglas que comparten applyMovement (core/inventory.ts), los
// comandos de contenedores (modules/containers.ts) y las utilidades de LPN
// del bloque de inventario (modules/inventory-control.ts):
//   - un LPN cerrado, embarcado o anulado no recibe mercancía,
//   - un LPN está en una sola ubicación,
//   - mezclas de artículos, lotes y dueños dentro de un LPN (ajustables),
//   - el formato SSCC de GS1 para las etiquetas.
import { z } from 'zod';
import type { Db, Tx } from '../db/client.js';
import { defineSetting, resolveSetting } from './config.js';
import { conflict, invalid, missing } from './errors.js';
import { m, t } from '../idiomas/index.js';

// ---------------------------------------------------------------------
// Ajustes (configuración multinivel)
// ---------------------------------------------------------------------

export const LPN_ALLOW_MIXED_ITEMS = defineSetting({
  key: 'lpn.allow_mixed_items',
  label: m('LPN con varios artículos'),
  description: m('Permite que un mismo LPN (tarima o caja) traiga artículos distintos. Apágalo para exigir tarimas monoproducto.'),
  default: true,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const LPN_ALLOW_MIXED_LOTS = defineSetting({
  key: 'lpn.allow_mixed_lots',
  label: m('LPN con varios lotes del mismo artículo'),
  description: m('Permite que un LPN traiga dos lotes del mismo artículo. Farmacia y alimentos suelen apagarlo para no confundir caducidades.'),
  default: true,
  schema: z.boolean(),
  scopes: ['org', 'warehouse', 'owner', 'item_class', 'item'],
});

export const LPN_ALLOW_MIXED_OWNERS = defineSetting({
  key: 'lpn.allow_mixed_owners',
  label: m('LPN con mercancía de varios dueños'),
  description: m('Permite que una tarima (con todo lo que trae adentro) tenga inventario de dos dueños. En un 3PL casi nunca se permite.'),
  default: false,
  schema: z.boolean(),
  scopes: ['org', 'warehouse'],
});

export const LPN_LABEL_FORMAT = defineSetting({
  key: 'lpn.label_format',
  label: m('Formato de etiqueta de LPN'),
  description: m('free: el código que se escanee o el consecutivo interno; sscc: SSCC de GS1 de 18 dígitos con dígito verificador (pide el prefijo de empresa GS1).'),
  default: 'free' as 'free' | 'sscc',
  schema: z.enum(['free', 'sscc']),
  scopes: ['org', 'warehouse'],
});

export const LPN_SSCC_PREFIX = defineSetting({
  key: 'lpn.sscc_company_prefix',
  label: m('Prefijo de empresa GS1 (para SSCC)'),
  description: m('El prefijo que GS1 le asignó a la empresa (de 6 a 12 dígitos). Sin él no se pueden generar SSCC.'),
  default: '',
  schema: z.string().regex(/^(\d{6,12})?$/, m('El prefijo GS1 son de 6 a 12 dígitos.')),
  scopes: ['org', 'warehouse'],
});

export const LPN_SSCC_EXTENSION = defineSetting({
  key: 'lpn.sscc_extension_digit',
  label: m('Dígito de extensión del SSCC'),
  description: m('Primer dígito del SSCC (0 a 9). Lo elige la empresa; sirve, por ejemplo, para distinguir el almacén que generó la etiqueta.'),
  default: 0,
  schema: z.number().int().min(0).max(9),
  scopes: ['org', 'warehouse'],
});

// ---------------------------------------------------------------------
// SSCC (GS1): extensión + prefijo de empresa + referencia serial + verificador
// ---------------------------------------------------------------------

/**
 * Dígito verificador GS1 (módulo 10): de derecha a izquierda se multiplica
 * por 3, 1, 3, 1…, se suma y el verificador es lo que falta para la decena.
 * Ejemplo público: 35601234500000001 → 2.
 */
export function gs1CheckDigit(body: string): number {
  if (!/^\d+$/.test(body)) throw invalid(t('Un código GS1 solo lleva dígitos.'));
  let sum = 0;
  for (let k = 0; k < body.length; k++) {
    const digit = Number(body[body.length - 1 - k]);
    sum += digit * (k % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10;
}

/** ¿Es un SSCC válido (18 dígitos con su verificador)? */
export function isValidSscc(code: string): boolean {
  return /^\d{18}$/.test(code) && gs1CheckDigit(code.slice(0, 17)) === Number(code[17]);
}

/**
 * Lo que manda la pistola al leer una etiqueta GS1-128 de tarima puede traer
 * el identificador de aplicación (00) al principio: "(00)3560…" o "003560…"
 * (20 dígitos). Se lo quitamos para quedarnos con los 18 del SSCC.
 */
export function normalizeLpnCode(code: string): string {
  const c = code.trim();
  const m = /^\(00\)(\d{18})$/.exec(c) ?? /^00(\d{18})$/.exec(c);
  return m ? m[1]! : c;
}

/** Arma un SSCC con el prefijo de la empresa y un consecutivo de la base. */
export async function nextSscc(tx: Tx, orgId: string, warehouseId: string): Promise<string> {
  const prefix = (await resolveSetting<string>(tx, orgId, LPN_SSCC_PREFIX.key, { warehouseId })).value;
  if (!prefix) throw invalid(t('Para generar etiquetas SSCC configura el prefijo de empresa GS1 (lpn.sscc_company_prefix).'));
  const ext = (await resolveSetting<number>(tx, orgId, LPN_SSCC_EXTENSION.key, { warehouseId })).value;
  const serialDigits = 16 - prefix.length;
  const [seq] = await tx<{ n: string }[]>`SELECT nextval('wms.sscc_serial_seq')::text AS n`;
  const serial = seq!.n.padStart(serialDigits, '0');
  if (serial.length > serialDigits) throw conflict(t('Se agotó la numeración de SSCC para este prefijo.'));
  const body = `${ext}${prefix}${serial}`;
  return `${body}${gs1CheckDigit(body)}`;
}

// ---------------------------------------------------------------------
// Lectura de LPN
// ---------------------------------------------------------------------

export type LpnKind = 'pallet' | 'box' | 'tote' | 'cage' | 'container';
export type LpnStatus = 'active' | 'closed' | 'shipped' | 'void';

/** Rango para anidar cuando el tipo de contenedor no dice otro. */
export const KIND_RANK: Record<LpnKind, number> = { box: 1, tote: 1, cage: 2, pallet: 3, container: 4 };
export const KIND_LABEL: Record<LpnKind, string> = { box: 'caja', tote: 'tote', cage: 'jaula', pallet: 'tarima', container: 'contenedor' };
export const STATUS_LABEL: Record<LpnStatus, string> = { active: 'activo', closed: 'cerrado', shipped: 'embarcado', void: 'anulado' };

export interface LpnRow {
  id: string;
  code: string;
  warehouse_id: string;
  parent_lpn_id: string | null;
  carton_type_id: string | null;
  kind: LpnKind;
  status: LpnStatus;
  location_id: string | null;
  nest_rank: number;          // del tipo de contenedor o, si no tiene, de su clase
}

const LPN_SELECT = (db: Db) => db`
  l.id, l.code, l.warehouse_id, l.parent_lpn_id, l.carton_type_id, l.kind, l.status, l.location_id,
  coalesce(ct.nest_rank, CASE l.kind WHEN 'box' THEN 1 WHEN 'tote' THEN 1 WHEN 'cage' THEN 2 WHEN 'pallet' THEN 3 ELSE 4 END) AS nest_rank`;

/** Busca un LPN por su código (acepta lo que manda la pistola con el (00) del SSCC). */
export async function findLpn(db: Db, warehouseId: string, code: string, lock = false): Promise<LpnRow | null> {
  const c = normalizeLpnCode(code);
  const [row] = lock
    ? await db<LpnRow[]>`SELECT ${LPN_SELECT(db)} FROM wms.lpn l LEFT JOIN wms.carton_type ct ON ct.id = l.carton_type_id
                          WHERE l.warehouse_id = ${warehouseId} AND l.code = ${c} FOR UPDATE OF l`
    : await db<LpnRow[]>`SELECT ${LPN_SELECT(db)} FROM wms.lpn l LEFT JOIN wms.carton_type ct ON ct.id = l.carton_type_id
                          WHERE l.warehouse_id = ${warehouseId} AND l.code = ${c}`;
  return row ?? null;
}

export async function lpnByCode(db: Db, warehouseId: string, code: string, lock = false): Promise<LpnRow> {
  const row = await findLpn(db, warehouseId, code, lock);
  if (!row) throw missing(t('No encontré el LPN "{code}".', { code: normalizeLpnCode(code) }));
  return row;
}

export async function lpnById(db: Db, id: string): Promise<LpnRow> {
  const [row] = await db<LpnRow[]>`SELECT ${LPN_SELECT(db)} FROM wms.lpn l LEFT JOIN wms.carton_type ct ON ct.id = l.carton_type_id WHERE l.id = ${id}`;
  if (!row) throw missing(t('No encontré el LPN.'));
  return row;
}

/** El LPN y todos los que trae adentro (a cualquier profundidad), con su nivel. */
export async function lpnSubtree(db: Db, rootId: string): Promise<(LpnRow & { depth: number })[]> {
  return db<(LpnRow & { depth: number })[]>`
    WITH RECURSIVE t AS (
      SELECT id, 0 AS depth FROM wms.lpn WHERE id = ${rootId}
      UNION ALL
      SELECT c.id, t.depth + 1 FROM wms.lpn c JOIN t ON c.parent_lpn_id = t.id
      WHERE c.status IN ('active','closed') AND t.depth < 20
    )
    SELECT ${LPN_SELECT(db)}, t.depth FROM t JOIN wms.lpn l ON l.id = t.id LEFT JOIN wms.carton_type ct ON ct.id = l.carton_type_id
    ORDER BY t.depth, l.code`;
}

/** Los LPN que contienen a este, del más cercano al de hasta afuera. */
export async function lpnAncestors(db: Db, lpnId: string): Promise<{ id: string; code: string; status: LpnStatus }[]> {
  return db<{ id: string; code: string; status: LpnStatus }[]>`
    WITH RECURSIVE up AS (
      SELECT p.id, p.code, p.status, p.parent_lpn_id, 1 AS n FROM wms.lpn c JOIN wms.lpn p ON p.id = c.parent_lpn_id WHERE c.id = ${lpnId}
      UNION ALL
      SELECT p.id, p.code, p.status, p.parent_lpn_id, up.n + 1 FROM up JOIN wms.lpn p ON p.id = up.parent_lpn_id WHERE up.n < 20
    )
    SELECT id, code, status FROM up ORDER BY n`;
}

/** Saldo (detalle) de un grupo de LPN. */
export async function lpnBalances(db: Db, lpnIds: string[]) {
  return db<{ id: string; lpn_id: string; location_id: string; item_id: string; owner_id: string; lot_id: string | null; serial: string | null;
    status: 'available' | 'quarantine' | 'damaged' | 'hold'; qty: number; allocated_qty: number }[]>`
    SELECT id, lpn_id, location_id, item_id, owner_id, lot_id, serial, status, qty::float, allocated_qty::float
    FROM wms.inventory_balance WHERE lpn_id = ANY(${lpnIds}) AND qty > 0 ORDER BY lpn_id, item_id`;
}

/** Registra un evento en la historia del LPN. */
export async function lpnEvent(tx: Tx, p: {
  orgId: string; lpnId: string; event: string; actorId: string | null; commandLogId?: string | null;
  fromLocationId?: string | null; toLocationId?: string | null; parentLpnId?: string | null; detail?: Record<string, unknown>;
}) {
  await tx`INSERT INTO wms.lpn_event (org_id, lpn_id, event, from_location_id, to_location_id, parent_lpn_id, detail, command_log_id, created_by)
           VALUES (${p.orgId}, ${p.lpnId}, ${p.event}, ${p.fromLocationId ?? null}, ${p.toLocationId ?? null}, ${p.parentLpnId ?? null},
                   ${tx.json((p.detail ?? {}) as never)}, ${p.commandLogId ?? null}, ${p.actorId})`;
}

// ---------------------------------------------------------------------
// Regla que aplica applyMovement al meter mercancía a un LPN
// ---------------------------------------------------------------------

/**
 * Se llama cuando un movimiento mete mercancía a un LPN desde FUERA de él
 * (no cuando el LPN completo se mueve con todo y su etiqueta). Revisa:
 *  1. que el LPN no esté cerrado, embarcado ni anulado;
 *  2. que no tenga inventario (propio o de lo que trae adentro) en otra ubicación;
 *  3. las mezclas permitidas de artículos, lotes y dueños.
 * Si el LPN estaba vacío y sin nada adentro, se le pone la ubicación destino.
 */
export async function assertLpnAccepts(tx: Tx, orgId: string, p: {
  lpnId: string; locationId: string; locationCode: string; itemId: string; ownerId: string; lotId: string | null; warehouseId: string;
}) {
  // Todas las lecturas van juntas (una ida y vuelta a la base). El candado del
  // LPN se pide primero, así que las demás ya ven el LPN bloqueado. Los errores
  // se revisan después, en el mismo orden de siempre.
  const sctx = { warehouseId: p.warehouseId, ownerId: p.ownerId, itemId: p.itemId };
  // execute() manda el candado YA, antes que las lecturas de abajo.
  const locked = tx<{ code: string; status: LpnStatus; location_id: string | null; parent_lpn_id: string | null; loc_code: string | null }[]>`
    SELECT l.code, l.status, l.location_id, l.parent_lpn_id, loc.code AS loc_code
    FROM wms.lpn l LEFT JOIN wms.location loc ON loc.id = l.location_id WHERE l.id = ${p.lpnId} FOR UPDATE OF l`.execute();
  const [[lpn], ancestors, tree, [elsewhere], own, mixedItems, mixedLots, mixedOwners] = await Promise.all([
    locked,
    lpnAncestors(tx, p.lpnId),
    lpnSubtree(tx, p.lpnId),
    // ¿Tiene algo (él o lo que trae adentro, el mismo árbol que lpnSubtree) en otro lugar?
    tx<{ code: string }[]>`
      WITH RECURSIVE t AS (
        SELECT id, 0 AS depth FROM wms.lpn WHERE id = ${p.lpnId}
        UNION ALL
        SELECT c.id, t.depth + 1 FROM wms.lpn c JOIN t ON c.parent_lpn_id = t.id
        WHERE c.status IN ('active','closed') AND t.depth < 20
      )
      SELECT loc.code FROM wms.inventory_balance b JOIN wms.location loc ON loc.id = b.location_id
      WHERE b.lpn_id IN (SELECT id FROM t) AND b.qty > 0 AND b.location_id <> ${p.locationId} LIMIT 1`,
    // Lo que ya trae (para las mezclas).
    tx<{ item_id: string; owner_id: string; lot_id: string | null; sku: string; lot_code: string | null }[]>`
      SELECT b.item_id, b.owner_id, b.lot_id, it.sku, lot.lot_code FROM wms.inventory_balance b JOIN wms.item it ON it.id = b.item_id
      LEFT JOIN wms.lot lot ON lot.id = b.lot_id WHERE b.lpn_id = ${p.lpnId} AND b.qty > 0`,
    resolveSetting<boolean>(tx, orgId, LPN_ALLOW_MIXED_ITEMS.key, sctx),
    resolveSetting<boolean>(tx, orgId, LPN_ALLOW_MIXED_LOTS.key, sctx),
    resolveSetting<boolean>(tx, orgId, LPN_ALLOW_MIXED_OWNERS.key, { warehouseId: p.warehouseId }),
  ]);
  if (!lpn) throw missing(t('No encontré el LPN.'));
  if (lpn.status === 'closed') throw conflict(t('El LPN {code} está cerrado: reábrelo para meterle mercancía.', { code: lpn.code }));
  if (lpn.status === 'shipped') throw conflict(t('El LPN {code} ya se embarcó: usa otra etiqueta.', { code: lpn.code }));
  if (lpn.status === 'void') throw conflict(t('El LPN {code} está anulado: usa otra etiqueta.', { code: lpn.code }));
  // Si está dentro de otro LPN, el de afuera tampoco debe estar cerrado.
  if (lpn.parent_lpn_id) {
    const closedParent = ancestors.find((a) => a.status !== 'active');
    if (closedParent) throw conflict(t('El LPN {code} va dentro de {code2}, que está {status}: reábrelo primero.', { code: lpn.code, code2: closedParent.code, status: STATUS_LABEL[closedParent.status] }));
  }

  // ¿Tiene algo (él o lo que trae adentro) en otro lugar?
  if (elsewhere) {
    throw conflict(t('El LPN {code} está en {code2}: no puede quedar también en {locationCode}. Lleva el LPN completo o usa otra etiqueta.', { code: lpn.code, code2: elsewhere.code, locationCode: p.locationCode }));
  }
  const hasChildrenElsewhere = tree.some((t) => t.depth > 0 && t.location_id && t.location_id !== p.locationId);
  if (hasChildrenElsewhere || (lpn.location_id && lpn.location_id !== p.locationId && (tree.length > 1 || lpn.parent_lpn_id))) {
    throw conflict(t('El LPN {code} está en {loc_code}: muévelo completo antes de meterle mercancía en {locationCode}.', { code: lpn.code, loc_code: lpn.loc_code ?? t('otra ubicación'), locationCode: p.locationCode }));
  }
  if (lpn.location_id !== p.locationId) await tx`UPDATE wms.lpn SET location_id = ${p.locationId} WHERE id = ${p.lpnId}`;

  // Mezclas.
  const otherItem = own.find((b) => b.item_id !== p.itemId);
  if (otherItem && !mixedItems.value) {
    throw conflict(t('El LPN {code} es de un solo artículo (ya trae {sku}): usa otra tarima o caja.', { code: lpn.code, sku: otherItem.sku }));
  }
  const otherLot = own.find((b) => b.item_id === p.itemId && (b.lot_id ?? null) !== p.lotId);
  if (otherLot && !mixedLots.value) {
    throw conflict(t('El LPN {code} ya trae {sku} del lote {lot_code}: no se mezclan lotes en un LPN.', { code: lpn.code, sku: otherLot.sku, lot_code: otherLot.lot_code ?? t('sin lote') }));
  }
  await assertOwnersCompatible(tx, orgId, { lpnId: p.lpnId, ownerIds: [p.ownerId], warehouseId: p.warehouseId, code: lpn.code },
    { allowMixed: mixedOwners.value, ancestors, selfTreeIds: tree.map((t) => t.id) });
}

/**
 * Revisa que el árbol completo al que pertenece un LPN (desde la tarima de
 * hasta afuera) no termine con dos dueños, si el ajuste no lo permite.
 */
export async function assertOwnersCompatible(tx: Tx, orgId: string, p: { lpnId: string; ownerIds: string[]; warehouseId: string; code: string },
  // Lo que quien llama ya leyó (assertLpnAccepts), para no volver a consultarlo.
  known: { allowMixed?: boolean; ancestors?: { id: string }[]; selfTreeIds?: string[] } = {}) {
  if (known.allowMixed ?? (await resolveSetting<boolean>(tx, orgId, LPN_ALLOW_MIXED_OWNERS.key, { warehouseId: p.warehouseId })).value) return;
  const up = known.ancestors ?? await lpnAncestors(tx, p.lpnId);
  const rootId = up.length ? up[up.length - 1]!.id : p.lpnId;
  const ids = rootId === p.lpnId && known.selfTreeIds ? known.selfTreeIds : (await lpnSubtree(tx, rootId)).map((t) => t.id);
  const owners = await tx<{ owner_id: string; code: string }[]>`
    SELECT DISTINCT b.owner_id, o.code FROM wms.inventory_balance b JOIN wms.owner o ON o.id = b.owner_id
    WHERE b.lpn_id = ANY(${ids}) AND b.qty > 0`;
  const all = new Set([...owners.map((o) => o.owner_id), ...p.ownerIds]);
  if (all.size > 1) {
    const [names] = await tx<{ list: string }[]>`SELECT string_agg(code, ', ' ORDER BY code) AS list FROM wms.owner WHERE id = ANY(${[...all]})`;
    throw conflict(t('No se mezcla mercancía de dos dueños en una tarima ({list}). Usa otro LPN.', { list: names?.list }));
  }
}

// ---------------------------------------------------------------------
// Alta de LPN
// ---------------------------------------------------------------------

/**
 * Decide el código de un LPN nuevo: el que se escaneó (validado como SSCC si
 * el almacén usa ese formato) o uno generado (SSCC o consecutivo "LPN-…").
 * Rechaza etiquetas repetidas, incluidas las de LPN embarcados o anulados:
 * una etiqueta no se reutiliza.
 */
export async function newLpnCode(tx: Tx, orgId: string, warehouseId: string, scanned?: string | null): Promise<{ code: string; isSscc: boolean }> {
  const format = (await resolveSetting<string>(tx, orgId, LPN_LABEL_FORMAT.key, { warehouseId })).value;
  let code: string;
  if (scanned) {
    code = normalizeLpnCode(scanned);
    if (format === 'sscc' && !isValidSscc(code)) {
      const hint = /^\d{18}$/.test(code) ? ' ' + t('(el dígito verificador debería ser {gs1CheckDigit})', { gs1CheckDigit: gs1CheckDigit(code.slice(0, 17)) }) : ' ' + t('(son 18 dígitos)');
      throw invalid(t('La etiqueta {code} no es un SSCC válido{hint}.', { code, hint }));
    }
  } else if (format === 'sscc') {
    code = await nextSscc(tx, orgId, warehouseId);
  } else {
    const [seq] = await tx<{ n: string }[]>`SELECT nextval('wms.sscc_serial_seq')::text AS n`;
    code = `LPN-${seq!.n.padStart(8, '0')}`;
  }
  const [dup] = await tx<{ status: LpnStatus }[]>`SELECT status FROM wms.lpn WHERE warehouse_id = ${warehouseId} AND code = ${code}`;
  if (dup) {
    throw conflict(dup.status === 'active' || dup.status === 'closed'
      ? t('La etiqueta {code} ya existe en el almacén: es otro LPN. Usa una etiqueta nueva.', { code })
      : t('La etiqueta {code} ya se usó (LPN {status}): una etiqueta no se reutiliza.', { code, status: STATUS_LABEL[dup.status] }));
  }
  return { code, isSscc: isValidSscc(code) };
}

/** Crea el registro del LPN (vacío) en una ubicación. */
export async function insertLpn(tx: Tx, p: {
  orgId: string; warehouseId: string; code: string; isSscc: boolean; kind: LpnKind; cartonTypeId: string | null; locationId: string | null; actorId: string | null;
}): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    INSERT INTO wms.lpn (org_id, warehouse_id, code, kind, carton_type_id, location_id, is_sscc, created_by)
    VALUES (${p.orgId}, ${p.warehouseId}, ${p.code}, ${p.kind}, ${p.cartonTypeId}, ${p.locationId}, ${p.isSscc}, ${p.actorId})
    RETURNING id`;
  return row!.id;
}
