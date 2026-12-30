// Qué pasa cuando una regla de destino rechaza un movimiento real.
//
// applyMovement (core/inventory.ts) llama settleDestinationViolation con la
// primera regla que no se cumplió. Aquí:
//   1. Si es una norma de POLÍTICA (pesados arriba, alto de estiba, datos
//      faltantes) y un supervisor autorizó una excepción vigente para esa
//      ubicación (y ese artículo, o cualquiera), se usa la excepción: se
//      cuenta un uso, queda en la auditoría y se vuelven a revisar las demás
//      reglas (la excepción salta solo esa norma).
//   2. Si no hay excepción, o es un límite físico (carga del rack, peso o
//      volumen de la ubicación, que no quepa, peso por altura del equipo), se
//      rechaza con un mensaje claro: qué norma, la ubicación que sí sirve
//      (sugerida con las mismas reglas que el acomodo) y si se puede pedir
//      una excepción o no.
//
// Las excepciones las autoriza un supervisor con safety_exception.grant
// (modules/location-safety.ts): motivo obligatorio, vencimiento y número de
// usos. El sugeridor de acomodo nunca usa excepciones.
import type { Tx } from '../db/client.js';
import { conflict } from './errors.js';
import { destinationViolation, type ItemFull, type LocationFull, type Violation } from './location-rules.js';
import { isOverridable, PHYSICAL_RULES, SAFETY_RULE_LABEL } from './location-safety.js';
import { suggestPutaway } from './putaway.js';
import type { CommandContext } from './types.js';
import { t } from '../idiomas/index.js';

interface ExceptionRow { id: string; rule: string; reason: string; used_count: number; max_uses: number; created_by: string | null }

/** Excepción vigente para la ubicación, la norma y el artículo (o cualquier artículo). */
async function liveException(tx: Tx, orgId: string, locationId: string, rule: string, itemId: string): Promise<ExceptionRow | null> {
  const [row] = await tx<ExceptionRow[]>`
    SELECT id, rule, reason, used_count, max_uses, created_by FROM wms.location_safety_exception
    WHERE org_id = ${orgId} AND location_id = ${locationId} AND rule = ${rule} AND revoked_at IS NULL
      AND expires_at > now() AND used_count < max_uses AND (item_id IS NULL OR item_id = ${itemId})
    -- primero la del artículo (más específica) y la que vence antes
    ORDER BY item_id NULLS LAST, expires_at
    LIMIT 1
    FOR UPDATE`;
  return row ?? null;
}

export interface SettleInput {
  violation: Violation;
  loc: LocationFull;
  item: ItemFull;
  ownerId: string;
  lotId: string | null;
  qty: number;
  /** Estado con el que entra (para sugerir una ubicación del rol correcto). */
  status: string | null;
  movementType: string;
  onWarning?: (message: string) => void;
}

/**
 * Resuelve un rechazo de destino en un movimiento real: usa una excepción
 * autorizada si aplica (y no queda otra regla rota) o lanza el error con la
 * alternativa sugerida. Solo regresa sin error si todas las normas rotas
 * tenían excepción.
 */
export async function settleDestinationViolation(ctx: CommandContext, p: SettleInput): Promise<void> {
  let v: Violation | null = p.violation;
  const skip: string[] = [];
  const used: ExceptionRow[] = [];
  // Cada vuelta salta una norma con excepción; a lo más una por norma de política.
  while (v && isOverridable(v.rule) && !skip.includes(v.rule)) {
    const ex = await liveException(ctx.tx, ctx.orgId, p.loc.id, v.rule, p.item.id);
    if (!ex) break;
    skip.push(v.rule);
    used.push(ex);
    v = await destinationViolation(ctx.tx, ctx.orgId, {
      loc: p.loc, item: p.item, ownerId: p.ownerId, lotId: p.lotId, qty: p.qty,
      skipRules: skip, movementType: p.movementType, onWarning: p.onWarning,
    });
  }
  if (!v) {
    // Todas las normas rotas tenían excepción: se cuenta el uso y queda auditado.
    for (const ex of used) {
      await ctx.tx`UPDATE wms.location_safety_exception
                   SET used_count = used_count + 1, updated_at = now(), updated_by = ${ctx.actor.id}
                   WHERE id = ${ex.id}`;
      await ctx.audit('safety_exception.used', 'location_safety_exception', ex.id,
        { used_count: ex.used_count },
        { used_count: ex.used_count + 1, rule: ex.rule, location: p.loc.code, sku: p.item.sku, qty: p.qty, movementType: p.movementType, command: ctx.commandName });
      p.onWarning?.(t('Se usó la excepción autorizada para "{rule}" en {code} (motivo: {reason}).', { rule: t(SAFETY_RULE_LABEL[ex.rule] ?? ex.rule), code: p.loc.code, reason: ex.reason }));
    }
    return;
  }
  const { text, alternative } = await explain(ctx, p, v);
  throw conflict(text, {
    rule: v.rule, locationId: p.loc.id, overridable: isOverridable(v.rule), physicalLimit: PHYSICAL_RULES.includes(v.rule), alternative,
  });
}

/** Mensaje del rechazo: la regla, la ubicación que sí sirve y si se puede pedir excepción. */
async function explain(ctx: CommandContext, p: SettleInput, v: Violation): Promise<{ text: string; alternative: string | null }> {
  const safety = PHYSICAL_RULES.includes(v.rule) || isOverridable(v.rule);
  if (!safety) return { text: v.message, alternative: null };
  let text = v.message;
  let alternative: string | null = null;
  try {
    // La misma búsqueda que el acomodo, sin esta ubicación. Solo lee.
    const alt = await suggestPutaway(ctx.tx, ctx.orgId, {
      warehouseId: p.loc.warehouse_id, itemId: p.item.id, lotId: p.lotId, qty: p.qty,
      status: p.status === 'quarantine' ? 'quarantine' : 'available', excludeLocationIds: [p.loc.id], ownerId: p.ownerId,
    });
    if (alt) {
      alternative = alt.locationCode;
      text += ' ' + t('Sugerencia: {locationCode} sí lo acepta.', { locationCode: alt.locationCode });
    }
  } catch {
    // Sin sugerencia: el rechazo se explica igual.
  }
  if (isOverridable(v.rule)) text += ' ' + t('Si de verdad hace falta, un supervisor puede autorizar una excepción con motivo (safety_exception.grant).');
  else text += ' ' + t('Es un límite físico: no tiene excepción.');
  return { text, alternative };
}
