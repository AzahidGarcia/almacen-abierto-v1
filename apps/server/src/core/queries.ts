// Ejecuta consultas (solo lectura) con revisión de permiso y alcance.
//
// runQuery valida la entrada con el esquema de la consulta, revisa permiso y
// alcance (core/authz.ts) y la corre dentro de una transacción de solo lectura
// con el aislamiento por organización y dueño (RLS). Lo llaman http/app.ts (POST /api/queries/:nombre), el asistente
// (modules/ai.ts, ai-chat.ts) y la pantalla de ambientes (http/ambientes.ts).
import type { Sql } from '../db/client.js';
import { assertPermission, assertScope } from './authz.js';
import { AppError } from './errors.js';
import { parseInput } from './bus.js';
import type { Registry } from './registry.js';
import type { Actor } from './types.js';
import { span } from '../obs/trace.js';
import { metrics } from '../obs/metricas.js';
import { log } from '../obs/log.js';
import { t } from '../idiomas/index.js';
import { traducirConsulta } from '../idiomas/respuestas.js';

export async function runQuery(sql: Sql, registry: Registry, actor: Actor, name: string, rawInput: unknown): Promise<unknown> {
  // Cada consulta se mide (métrica wms_query_duration_seconds y un paso en la
  // traza; ver src/obs/). Un nombre que no existe no crea series nuevas.
  const t0 = performance.now();
  const label = registry.getQuery(name) ? name : 'desconocida';
  let ok = false;
  try {
    const out = await span(`consulta ${name}`, { 'wms.query': name }, () => runQueryInner(sql, registry, actor, name, rawInput));
    ok = true;
    return traducirConsulta(name, out);
  } finally {
    const ms = performance.now() - t0;
    metrics.queryDuration.observe({ query: label, result: ok ? 'ok' : 'error' }, ms / 1000);
    log('debug', 'consulta', { query: name, result: ok ? 'ok' : 'error', ms: Math.round(ms * 100) / 100, orgId: actor.orgId, user: actor.id ?? undefined });
  }
}

async function runQueryInner(sql: Sql, registry: Registry, actor: Actor, name: string, rawInput: unknown): Promise<unknown> {
  const def = registry.getQuery(name);
  if (!def) throw new AppError('unknown_query', t('No existe la consulta "{name}".', { name }), 404);
  const input = parseInput(def.input, rawInput) as Record<string, unknown>;
  assertPermission(actor, def.permission ?? def.name);
  // Transacción de solo lectura: una consulta nunca puede escribir.
  return sql.begin('read only', async (tx) => {
    await tx`SET LOCAL statement_timeout = '20s'`;
    await tx`SELECT set_config('wms.org_id', ${actor.orgId}, true)`; // aislamiento por organización (007_rls.sql)
    // Aislamiento por dueño (090_owner_rls.sql): si el usuario solo ve algunos
    // dueños (inquilinos de una plaza, clientes de un 3PL), la base filtra.
    const owners = actor.scope.allOwners ? '' : (actor.scope.ownerIds.length ? actor.scope.ownerIds.join(',') : '00000000-0000-0000-0000-000000000000');
    await tx`SELECT set_config('wms.owner_ids', ${owners}, true)`;
    // Si la consulta es de un almacén, revisamos que esté en el alcance.
    if (typeof input.warehouseCode === 'string') {
      const [w] = await tx<{ id: string }[]>`SELECT id FROM wms.warehouse WHERE org_id = ${actor.orgId} AND code = ${input.warehouseCode}`;
      if (w) assertScope(actor, { warehouseId: w.id });
    }
    if (def.scope) assertScope(actor, def.scope(input));
    return def.handler({ db: tx, actor, orgId: actor.orgId }, input);
  });
}
