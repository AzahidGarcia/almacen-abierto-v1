// Camino rápido de inventory.move: una sola llamada a la base para el caso común.
//
// El handler de inventory.move (modules/inventory.ts) llama moverRapido()
// antes del camino de siempre. Esta función:
//   1. Revisa en memoria (sin otro viaje a la base) lo que la función SQL no
//      puede ver: el interruptor, ensayo, lote/serie/dueño escaneado, reglas
//      de destino registradas en código y reglas propias del punto
//      "movimiento hacia una ubicación" (incluidas las reglas en TypeScript y
//      las de una simulación).
//   2. Llama wms.mover_rapido() (migración 200): revisa el caso común y, si
//      lo es, escribe saldos, movimiento y evento en un solo viaje.
//   3. Si algo se sale de lo común, devuelve null SIN haber escrito nada y el
//      handler sigue con applyMovement, en la misma transacción. Ese camino da
//      el resultado o el mensaje de error de siempre.
//
// Se apaga por almacén u organización con el ajuste inventory.move_fast_path.
//
// IMPORTANTE para quien cambie las validaciones de mover: la lista de reglas
// cubiertas está en core/mover-rapido-reglas.ts y la prueba
// test/mover-guardia.test.ts falla si cambias una validación sin revisarla.
import { z } from 'zod';
import { defineSetting, resolveSetting } from './config.js';
import { loadRules } from './custom-rules.js';
import { destinationRuleCount } from './location-rules.js';
import type { CommandContext } from './types.js';
import { m, t } from '../idiomas/index.js';

export const MOVE_FAST_PATH = defineSetting({
  key: 'inventory.move_fast_path',
  label: m('Camino rápido al mover'),
  description:
    m('Si está activo, un movimiento común (sin lote, serie, bloqueos ni reglas especiales) se registra en una sola llamada a la base, mucho más rápido en la pistola. Los casos especiales siguen por el camino normal con las mismas validaciones. Apágalo en un almacén solo si soporte lo pide para revisar un problema.'),
  default: true,
  schema: z.boolean(),
  scopes: ['org', 'warehouse'],
});

/** Lo que llega a inventory.move ya validado por zod. */
export interface MoveInput {
  warehouseCode: string;
  fromLocationCode: string;
  toLocationCode: string;
  sku: string;
  qty: number;
  lotCode?: string;
  serial?: string;
  ownerCode?: string;
  status: string;
  note?: string;
}

/**
 * Cuántos movimientos fueron por cada camino desde que arrancó el proceso (o
 * desde reiniciarConteoCaminoRapido). Lo usan la prueba de paridad y el bench
 * para mostrar cuántos casos fueron rápidos y por qué los demás no.
 */
export const conteoCaminoRapido = { rapidos: 0, normales: {} as Record<string, number> };

export function reiniciarConteoCaminoRapido(): void {
  conteoCaminoRapido.rapidos = 0;
  conteoCaminoRapido.normales = {};
}

function alCaminoNormal(motivo: string): null {
  conteoCaminoRapido.normales[motivo] = (conteoCaminoRapido.normales[motivo] ?? 0) + 1;
  return null;
}

/**
 * Motivo para no intentar el camino rápido, revisado sin otro viaje a la base,
 * o null si se puede intentar.
 */
async function motivoEnMemoria(ctx: CommandContext, warehouseId: string, i: MoveInput): Promise<string | null> {
  // En ensayo, el camino normal no escribe eventos; aquí no se distingue.
  if (ctx.dryRun) return 'ensayo';
  // El interruptor. Los ajustes generales (organización y almacén) ya los leyó
  // el bus en su primera ida y vuelta (core/config.ts los recuerda por transacción).
  if (!(await resolveSetting<boolean>(ctx.tx, ctx.orgId, MOVE_FAST_PATH.key, { warehouseId })).value) return 'apagado por configuración';
  if (i.lotCode || i.serial || i.ownerCode) return 'lote, serie o dueño escaneado';
  // Reglas de destino registradas por código (registerDestinationRule).
  if (destinationRuleCount() > 0) return 'reglas de destino en código';
  // Reglas propias del punto location.validate: de la base, en código
  // (registerCodeRule) o la candidata de una simulación. El bus ya pidió
  // esta lectura al abrir el comando (preloadRules), así que no cuesta un
  // viaje más.
  if ((await loadRules(ctx.tx, ctx.orgId, 'location.validate')).length) return 'reglas propias';
  return null;
}

/**
 * Intenta el movimiento por el camino rápido. Devuelve el resultado del
 * comando o null si hay que seguir por el camino normal (no escribió nada).
 */
export async function moverRapido(
  ctx: CommandContext, warehouseId: string, i: MoveInput,
): Promise<{ movementId: number; qty: number } | null> {
  const enMemoria = await motivoEnMemoria(ctx, warehouseId, i);
  if (enMemoria) return alCaminoNormal(enMemoria);
  const { actor } = ctx;
  // Dueños que puede tocar quien ejecuta (null = todos), como assertOwnerInScope.
  const owners = actor.scope.allOwners ? null : actor.scope.ownerIds;
  const [row] = await ctx.tx<{ out: { normal?: string; movementId?: number; qty?: number } }[]>`
    SELECT wms.mover_rapido(
      ${ctx.orgId}, ${warehouseId}, ${i.sku}, ${i.fromLocationCode}, ${i.toLocationCode},
      ${i.qty}, ${i.status}, ${i.note ?? null},
      ${ctx.commandLogId}, ${actor.id}, ${ctx.importBatchId ?? null}, ${ctx.sourceMessageId ?? null},
      ${owners}::uuid[]) AS out`;
  const out = row!.out;
  if (out.normal) return alCaminoNormal(out.normal);
  conteoCaminoRapido.rapidos++;
  return { movementId: out.movementId!, qty: out.qty! };
}
