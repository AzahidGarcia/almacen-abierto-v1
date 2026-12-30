// Reglas compartidas del control de inventario: valor de las diferencias,
// umbrales de aprobación por nivel y catálogo de motivos de ajuste.
//
// Dos niveles de aprobación:
//   nivel 1: otra persona con permiso del comando aprueba (lo hace el bus).
//   nivel 2: además, quien aprueba necesita el permiso "approval.high_value"
//            (por ejemplo gerencia). Lo revisamos aquí, al ejecutar.
// Los umbrales son ajustes multinivel: se pueden poner por organización,
// almacén, clase de artículo o artículo.
import { z } from 'zod';
import { ADJUST_APPROVAL_UNITS, defineSetting, resolveSetting } from '../core/config.js';
import { forbidden, invalid } from '../core/errors.js';
import type { CommandContext } from '../core/types.js';
import type { Db } from '../db/client.js';
import { loadUserActor } from '../security/actors.js';
import { m, t } from '../idiomas/index.js';

export const UNIT_COST = defineSetting({
  key: 'inventory.unit_cost',
  label: m('Costo unitario para valorizar diferencias'),
  description: m('Costo (o precio) por unidad base con el que se valoran ajustes y diferencias de conteo. Se puede poner por artículo, clase o dueño.'),
  default: 0,
  schema: z.number().min(0),
  scopes: ['org', 'owner', 'item_class', 'item'],
});

export const ADJUST_APPROVAL_VALUE = defineSetting({
  key: 'inventory.adjust_approval_threshold_value',
  label: m('Umbral de aprobación de ajustes (valor)'),
  description: m('Ajustes o diferencias de conteo con valor mayor a este monto necesitan aprobación de otra persona (nivel 1).'),
  default: 10_000,
  schema: z.number().min(0),
  scopes: ['org', 'warehouse', 'item_class', 'item'],
});

export const HIGH_APPROVAL_UNITS = defineSetting({
  key: 'inventory.high_approval_threshold_units',
  label: m('Umbral de aprobación de nivel 2 (unidades)'),
  description: m('Arriba de esta cantidad, quien aprueba necesita además el permiso approval.high_value (por ejemplo gerencia).'),
  default: 500,
  schema: z.number().min(0),
  scopes: ['org', 'warehouse', 'item_class', 'item'],
});

export const HIGH_APPROVAL_VALUE = defineSetting({
  key: 'inventory.high_approval_threshold_value',
  label: m('Umbral de aprobación de nivel 2 (valor)'),
  description: m('Arriba de este monto, quien aprueba necesita además el permiso approval.high_value.'),
  default: 100_000,
  schema: z.number().min(0),
  scopes: ['org', 'warehouse', 'item_class', 'item'],
});

export const REQUIRE_REASON_CATALOG = defineSetting({
  key: 'inventory.require_reason_catalog',
  label: m('Exigir motivo del catálogo en ajustes'),
  description: m('Si está activo, un ajuste solo acepta motivos dados de alta en el catálogo (no texto libre).'),
  default: false,
  schema: z.boolean(),
  scopes: ['org', 'warehouse'],
});

export const RELEASE_BY_OTHER_PERSON = defineSetting({
  key: 'inventory.release_requires_other_person',
  label: m('Liberar retenciones: otra persona'),
  description: m('Quien pone una retención o manda inventario a cuarentena, inspección o retenido no puede liberarlo; lo libera otra persona.'),
  default: true,
  schema: z.boolean(),
  scopes: ['org', 'warehouse'],
});

/** Permiso que necesita quien aprueba algo de nivel 2. */
export const HIGH_APPROVAL_PERMISSION = 'approval.high_value';

/** Costo unitario resuelto por niveles (artículo → clase → dueño → organización). */
export async function unitCost(db: Db, orgId: string, itemId: string, ownerId?: string | null): Promise<number> {
  return Number((await resolveSetting<number>(db, orgId, UNIT_COST.key, { itemId, ownerId })).value) || 0;
}

export interface ApprovalCheck {
  needed: boolean;
  /** true cuando pasa el umbral de nivel 2. */
  high: boolean;
  units: number;
  value: number;
  why: string;
}

/**
 * Decide si una diferencia (en unidades y valor) necesita aprobación y de
 * qué nivel. `forced` obliga aprobación (por ejemplo un motivo que la exige).
 */
export async function approvalFor(
  db: Db, orgId: string,
  p: { warehouseId: string; itemId?: string | null; units: number; value: number; forced?: string | null },
): Promise<ApprovalCheck> {
  const sctx = { warehouseId: p.warehouseId, itemId: p.itemId ?? null };
  const units = Math.abs(p.units);
  const value = Math.abs(p.value);
  const unitLimit = Number((await resolveSetting<number>(db, orgId, ADJUST_APPROVAL_UNITS.key, sctx)).value);
  const valueLimit = Number((await resolveSetting<number>(db, orgId, ADJUST_APPROVAL_VALUE.key, sctx)).value);
  const highUnits = Number((await resolveSetting<number>(db, orgId, HIGH_APPROVAL_UNITS.key, sctx)).value);
  const highValue = Number((await resolveSetting<number>(db, orgId, HIGH_APPROVAL_VALUE.key, sctx)).value);
  const reasons: string[] = [];
  if (p.forced) reasons.push(p.forced);
  if (units > unitLimit) reasons.push(t('{units} unidades pasan el umbral de {unitLimit}', { units, unitLimit }));
  if (value > valueLimit) reasons.push(t('valor {value} pasa el umbral de {valueLimit}', { value: value.toFixed(2), valueLimit }));
  const high = units > highUnits || value > highValue;
  if (high) reasons.push(t('nivel 2: quien aprueba necesita el permiso {permission}', { permission: HIGH_APPROVAL_PERMISSION }));
  return { needed: reasons.length > 0, high, units, value, why: reasons.join('; ') };
}

/**
 * Al ejecutar un comando aprobado de nivel 2, revisa que quien aprobó tenga
 * el permiso de nivel 2. Si no, todo se revierte y la solicitud sigue pendiente.
 */
export async function assertApproverLevel(ctx: CommandContext, check: ApprovalCheck) {
  if (!check.high) return;
  if (!ctx.approvalId) throw forbidden(t('Esta diferencia necesita aprobación de nivel 2.'));
  const [req] = await ctx.tx<{ decided_by: string | null }[]>`SELECT decided_by FROM wms.approval_request WHERE id = ${ctx.approvalId}`;
  const approver = req?.decided_by ? await loadUserActor(ctx.tx, req.decided_by) : null;
  const ok = approver?.permissions.some((p) => p === '*' || p === HIGH_APPROVAL_PERMISSION || p === 'approval.*');
  if (!ok) {
    throw forbidden(t('Esta aprobación es de nivel 2 ({why}): la tiene que dar alguien con el permiso {permission}.', { why: check.why, permission: HIGH_APPROVAL_PERMISSION }));
  }
}

export interface AdjustReason {
  id: string;
  code: string;
  name: string;
  category: 'shrinkage' | 'damage' | 'found' | 'human_error' | 'count_variance' | 'operational';
  direction: 'in' | 'out' | 'both';
  requires_approval: boolean;
}

/** Motivo de ajuste vigente: el del almacén gana sobre el de la organización. */
export async function findReason(db: Db, orgId: string, warehouseId: string, code: string): Promise<AdjustReason | null> {
  const [r] = await db<AdjustReason[]>`
    SELECT id, code, name, category, direction, requires_approval FROM wms.adjust_reason
    WHERE org_id = ${orgId} AND code = ${code.toUpperCase()} AND archived_at IS NULL
      AND (warehouse_id = ${warehouseId} OR warehouse_id IS NULL)
    ORDER BY warehouse_id NULLS LAST LIMIT 1`;
  return r ?? null;
}

/**
 * Resuelve la categoría de un ajuste a partir del motivo y valida su dirección.
 * Si el motivo no está en el catálogo se acepta texto libre con categoría
 * explícita, salvo que el almacén exija el catálogo.
 */
export async function resolveAdjustCategory(
  db: Db, orgId: string, warehouseId: string, reasonCode: string, delta: number, category?: string,
): Promise<{ category: AdjustReason['category']; reason: AdjustReason | null }> {
  const reason = await findReason(db, orgId, warehouseId, reasonCode);
  if (!reason) {
    const required = (await resolveSetting<boolean>(db, orgId, REQUIRE_REASON_CATALOG.key, { warehouseId })).value;
    if (required) throw invalid(t('El motivo "{reasonCode}" no está en el catálogo de motivos de ajuste de este almacén.', { reasonCode }));
    if (!category) throw invalid(t('Indica la categoría del ajuste o usa un motivo del catálogo.'));
    return { category: category as AdjustReason['category'], reason: null };
  }
  if (category && category !== reason.category) {
    throw invalid(t('El motivo {code} es de categoría {category}, no {category2}.', { code: reason.code, category: reason.category, category2: category }));
  }
  if (reason.direction === 'in' && delta < 0) throw invalid(t('El motivo {code} solo suma inventario.', { code: reason.code }));
  if (reason.direction === 'out' && delta > 0) throw invalid(t('El motivo {code} solo resta inventario.', { code: reason.code }));
  return { category: reason.category, reason };
}
