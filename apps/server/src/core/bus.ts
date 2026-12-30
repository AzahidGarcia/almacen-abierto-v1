// Bus de comandos: la ÚNICA puerta para escribir en almacen-abierto.
//
// Para cada comando hace, en este orden:
//   1. Valida la entrada con su esquema.
//   2. Revisa que quien ejecuta no esté congelado, tenga el permiso y el alcance.
//   3. Abre una transacción y registra la llave de idempotencia: si el mismo
//      comando ya se ejecutó con esa llave, devuelve el resultado original.
//   4. Si el comando necesita aprobación de otra persona, crea la solicitud
//      y se detiene ahí.
//   5. Ejecuta el handler con sus capas (core, plugin, local).
//   6. Cierra la bitácora y confirma la transacción: el cambio, los
//      movimientos, la auditoría y los eventos quedan juntos o no queda nada.
import { randomUUID } from 'node:crypto';
import { z, ZodError } from 'zod';

// Mensajes de validación en español; en otro idioma los da mensajesZod (src/idiomas/).
z.config(z.locales.es());
import type { Sql, Tx } from '../db/client.js';
import { assertPermission, assertScope } from './authz.js';
import { AppError, DryRunRollback, conflict, forbidden, fromDatabaseError, invalid } from './errors.js';
import type { Registry } from './registry.js';
import type { Actor, CommandContext } from './types.js';
import { applyTaskAssignRules, preloadRules, RuleApprovalNeeded, takeRuleWarnings } from './custom-rules.js';
import { openAfterCommit, runAfterCommit } from './after-commit.js';
import { appEnv } from './ambiente.js';
// Observabilidad (ola 7): código de rastreo, registro, métricas y errores (src/obs/).
import { currentTraceId, recordSpan, span, withTrace } from '../obs/trace.js';
import { commandFailed, commandFinished } from '../obs/comandos.js';
import { logger } from '../obs/log.js';
import { guardandoEnEspanol, mensajesZod, t } from '../idiomas/index.js';
import { traducirMotivos } from '../idiomas/respuestas.js';

export interface ExecuteOptions {
  /** Repetir con la misma llave devuelve el resultado original sin re-ejecutar. */
  idempotencyKey?: string;
  /** Ejecuta todo y revierte al final: sirve para vistas previas y ensayos. */
  dryRun?: boolean;
  sourceMessageId?: string;
  importBatchId?: string;
  /** Solo lo usa approval.decide al ejecutar una solicitud aprobada. */
  approvalId?: string;
  /** Datos extra que pide una regla propia (por ejemplo { "segundo_escaneo": "7501..." }). */
  ruleData?: Record<string, unknown>;
}

export type ExecuteResult<T = unknown> =
  | { status: 'done'; result: T; commandLogId: string; replayed: boolean }
  | { status: 'dry_run'; result: T }
  /** En ensayo (dryRun) approvalId llega vacío: la solicitud no se guardó. */
  | { status: 'pending_approval'; approvalId: string; reason: string; impact: Record<string, unknown> };

// Límite de acciones destructivas (archivar, ajustar, corregir) por usuario.
// Si alguien las hace en ráfaga, se congela su cuenta y se avisa a los admins.
const DESTRUCTIVE_WINDOW_MINUTES = Number(process.env.SECURITY_DESTRUCTIVE_WINDOW_MINUTES ?? 10);
const DESTRUCTIVE_MAX = Number(process.env.SECURITY_DESTRUCTIVE_MAX ?? 30);

export class CommandBus {
  constructor(
    private readonly sql: Sql,
    readonly registry: Registry,
  ) {}

  /**
   * Ejecuta un comando en su propia transacción. Corre dentro de una traza
   * (src/obs/trace.ts): la de la petición HTTP o el trabajo, o una nueva.
   */
  async execute<T = unknown>(actor: Actor, name: string, rawInput: unknown, opts: ExecuteOptions = {}): Promise<ExecuteResult<T>> {
    // Todo lo que el comando guarda va en español; la respuesta sale en el idioma de la petición (src/idiomas/).
    const out = await guardandoEnEspanol(() => withTrace(null, () => span(`comando ${name}`, { 'wms.command': name, 'wms.dry_run': !!opts.dryRun }, () => this.executeTraced<T>(actor, name, rawInput, opts))));
    // Una repetición (misma llave) regresa lo que se guardó en español: se traducen sus avisos.
    return out.status === 'done' && out.replayed ? { ...out, result: traducirMotivos(out.result) as T } : out;
  }

  private async executeTraced<T>(actor: Actor, name: string, rawInput: unknown, opts: ExecuteOptions): Promise<ExecuteResult<T>> {
    const idempotencyKey = opts.dryRun ? `dry:${randomUUID()}` : (opts.idempotencyKey ?? randomUUID());
    const t0 = performance.now();
    try {
      // Trabajo que el comando dejó para después del commit (core/after-commit.ts).
      let committed: Tx | null = null;
      let handlerDone = 0;
      const out = (await this.sql.begin(async (tx) => {
        if (!opts.dryRun) openAfterCommit((committed = tx));
        const res = await this.executeInTx(tx, actor, name, rawInput, { ...opts, idempotencyKey });
        // Un ensayo nunca deja nada guardado: ni el resultado ni la solicitud de
        // aprobación que el comando pediría (antes solo se deshacía si salía "done").
        if (opts.dryRun) throw new DryRunRollback(res);
        handlerDone = performance.now();
        return res;
      })) as ExecuteResult<T>;
      const commitMs = performance.now() - handlerDone;
      recordSpan('commit', Date.now() - commitMs, commitMs, true);
      if (committed) await span('después del commit', undefined, () => runAfterCommit(committed!, this.sql));
      commandFinished(this.registry, actor, name, performance.now() - t0, out.status === 'done' && out.replayed ? 'replayed' : out.status === 'done' ? 'ok' : out.status);
      return out;
    } catch (err) {
      if (err instanceof DryRunRollback) {
        commandFinished(this.registry, actor, name, performance.now() - t0, 'dry_run');
        const res = err.result as ExecuteResult<T>;
        // Pediría aprobación: se dice por qué, pero la solicitud se deshizo con
        // el ensayo, así que no tiene id (approvalId vacío).
        if (res.status === 'pending_approval') return { ...res, approvalId: '' };
        return { status: 'dry_run', result: (res as { result: T }).result };
      }
      // Una regla propia pidió aprobación: se crea la solicitud del comando completo.
      if (err instanceof RuleApprovalNeeded && !opts.dryRun) {
        const pending = (await this.requestRuleApproval(actor, name, rawInput, err, opts)) as ExecuteResult<T>;
        commandFinished(this.registry, actor, name, performance.now() - t0, 'pending_approval');
        return pending;
      }
      const appErr = toAppError(err);
      if (!opts.dryRun) await this.recordFailure(actor, name, rawInput, idempotencyKey, appErr);
      commandFailed(this.sql, this.registry, actor, name, performance.now() - t0, appErr, err);
      throw appErr;
    }
  }

  /**
   * Ejecuta dentro de una transacción ya abierta. Lo usan la importación
   * (un savepoint por fila) y approval.decide.
   */
  executeInTx(tx: Tx, actor: Actor, name: string, rawInput: unknown, opts: ExecuteOptions & { idempotencyKey: string }): Promise<ExecuteResult> {
    return guardandoEnEspanol(() => this.runInTx(tx, actor, name, rawInput, opts));
  }

  private async runInTx(tx: Tx, actor: Actor, name: string, rawInput: unknown, opts: ExecuteOptions & { idempotencyKey: string }): Promise<ExecuteResult> {
    const tPrep = performance.now();
    const entry = this.registry.getCommand(name);
    if (!entry) throw new AppError('unknown_command', t('No existe el comando "{name}".', { name }), 404);
    const def = entry.definition;
    // Ambiente de archivo histórico (APP_ENV=archivo): solo consulta. Se permite
    // lo personal (me.*: preferencias, segundo factor) para poder entrar y leer.
    if (appEnv() === 'archivo' && !name.startsWith('me.') && def.permission !== 'me.view_pref') {
      throw forbidden(t('Este es el ambiente de archivo histórico: solo sirve para consultar. Captura en producción.'));
    }
    const input = parseInput(def.input, rawInput);
    // Tres consultas en una sola ida y vuelta a la base: fijar la organización
    // (aislamiento por organización, migración 007_rls.sql), revisar que el
    // usuario no esté congelado y registrar el comando con su llave de
    // idempotencia. Postgres las ejecuta en el orden en que llegan.
    // Una consulta de postgres.js se manda hasta que alguien la espera; el
    // execute() la manda YA, para fijar ese orden.
    // Si el usuario está congelado o no tiene permiso, el error deshace la
    // transacción completa y el registro del comando no queda.
    // wms.trace_id: código de rastreo; command_log, outbox_event y job lo toman
    // solos con su DEFAULT (migración 240). Va en la misma consulta: no cuesta otro viaje.
    const orgSet = tx`SELECT set_config('wms.org_id', ${actor.orgId}, true), set_config('wms.trace_id', ${currentTraceId() ?? ''}, true)`.execute();
    const userState = this.userState(tx, actor);
    // Idempotencia: insertamos la llave; si ya existía, devolvemos lo anterior.
    const logInsert = tx<{ id: string }[]>`
      INSERT INTO wms.command_log (org_id, command_name, layer, idempotency_key, actor_kind, actor_id,
                                   proposed_by_ai, approval_id, source_message_id, import_batch_id, payload)
      VALUES (${actor.orgId}, ${name}, ${this.registry.effectiveLayer(name)}, ${opts.idempotencyKey}, ${actor.kind},
              ${actor.id}, ${!!actor.proposedByAi}, ${opts.approvalId ?? null}, ${opts.sourceMessageId ?? null},
              ${opts.importBatchId ?? null}, ${tx.json(input as never)})
      ON CONFLICT (org_id, idempotency_key) DO NOTHING
      RETURNING id`.execute();
    // Las reglas propias de la organización se leen en esta misma ida y vuelta
    // (todos los comandos las consultan al menos al final, en applyTaskAssignRules).
    preloadRules(tx, actor.orgId);
    await orgSet;
    assertNotFrozen(userState && (await userState)[0]);
    assertPermission(actor, def.permission ?? def.name);
    const [inserted] = await logInsert;
    if (!inserted) {
      const [prev] = await tx<{ id: string; command_name: string; status: string; result: unknown }[]>`
        SELECT id, command_name, status, result FROM wms.command_log
        WHERE org_id = ${actor.orgId} AND idempotency_key = ${opts.idempotencyKey}`;
      if (!prev || prev.command_name !== name) {
        throw conflict(t('Esa llave de idempotencia ya se usó para otro comando.'));
      }
      return { status: 'done', result: prev.result, commandLogId: prev.id, replayed: true };
    }

    const ctx = this.makeContext(tx, actor, name, inserted.id, opts);

    if (def.scope) assertScope(actor, await def.scope(input, ctx));

    if (def.destructive) await this.checkDestructiveRate(tx, actor, name);

    if (def.needsApproval && !opts.approvalId) {
      const need = await def.needsApproval(input, ctx);
      if (need) {
        // La solicitud queda registrada; el comando no se ejecuta todavía.
        const [req] = await tx<{ id: string }[]>`
          INSERT INTO wms.approval_request (org_id, warehouse_id, command_name, payload, reason, impact, requested_by)
          VALUES (${actor.orgId}, ${need.warehouseId ?? null}, ${name}, ${tx.json(input as never)}, ${need.reason},
                  ${tx.json((need.impact ?? {}) as never)}, ${actor.id ?? '00000000-0000-0000-0000-000000000000'})
          RETURNING id`;
        await ctx.audit('approval.requested', 'approval_request', req!.id, null, { command: name, reason: need.reason, impact: need.impact });
        await ctx.emit('approval.requested', { approvalId: req!.id, command: name, reason: need.reason });
        const pending = { status: 'pending_approval' as const, approvalId: req!.id, reason: need.reason, impact: need.impact ?? {} };
        await this.closeLog(tx, inserted.id, pending);
        return pending;
      }
    }

    // Paso "preparar": validar, permisos, alcance y abrir la bitácora.
    recordSpan('preparar', Date.now() - (performance.now() - tPrep), performance.now() - tPrep, true);
    let result = await span(`handler ${name}`, { 'wms.command': name, 'wms.layer': this.registry.effectiveLayer(name) }, () => this.registry.runLayers(entry, ctx, input));
    // Reglas propias: prioridad, rol o zona de las tareas que creó este comando,
    // y los avisos que dejaron las reglas (sin detener el trabajo).
    await applyTaskAssignRules(ctx);
    const warnings = takeRuleWarnings(tx);
    if (warnings.length && result && typeof result === 'object' && !Array.isArray(result)) result = { ...result, ruleWarnings: warnings };
    // En ensayo todo se revierte: cerrar la bitácora sería una escritura de más.
    if (!opts.dryRun) await this.closeLog(tx, inserted.id, hideSecrets(result ?? null, def.secretResultFields));
    return { status: 'done', result, commandLogId: inserted.id, replayed: false };
  }

  private makeContext(tx: Tx, actor: Actor, name: string, commandLogId: string, opts: ExecuteOptions): CommandContext {
    const bus = this; // eslint-disable-line @typescript-eslint/no-this-alias -- el contexto llama de vuelta al bus
    const ctx: CommandContext = {
      tx,
      actor,
      orgId: actor.orgId,
      commandName: name,
      commandLogId,
      approvalId: opts.approvalId,
      importBatchId: opts.importBatchId,
      sourceMessageId: opts.sourceMessageId,
      dryRun: !!opts.dryRun,
      ruleData: opts.ruleData,
      // En ensayo (dryRun) los eventos y la auditoría no se escriben: la
      // transacción se revierte al final y nadie los leería.
      async emit(eventType, payload) {
        if (opts.dryRun) return;
        await tx`INSERT INTO wms.outbox_event (org_id, event_type, payload, command_log_id)
                 VALUES (${actor.orgId}, ${eventType}, ${tx.json(payload as never)}, ${commandLogId})`;
      },
      async audit(action, entity, entityId, before, after) {
        if (opts.dryRun) return;
        await tx`INSERT INTO wms.audit_log (org_id, actor_kind, actor_id, command_log_id, action, entity, entity_id, before, after)
                 VALUES (${actor.orgId}, ${actor.kind}, ${actor.id}, ${commandLogId}, ${action}, ${entity}, ${entityId},
                         ${before == null ? null : tx.json(before as never)}, ${after == null ? null : tx.json(after as never)})`;
      },
      // Comando anidado: misma transacción, mismas reglas de permiso y alcance.
      async call(subName, subInput) {
        const sub = bus.registry.getCommand(subName);
        if (!sub) throw new AppError('unknown_command', t('No existe el comando "{subName}".', { subName }), 404);
        const parsed = parseInput(sub.definition.input, subInput);
        assertPermission(actor, sub.definition.permission ?? sub.definition.name);
        const subCtx = { ...ctx, commandName: subName };
        if (sub.definition.scope) assertScope(actor, await sub.definition.scope(parsed, subCtx));
        return (await span(`subcomando ${subName}`, { 'wms.command': subName }, () => bus.registry.runLayers(sub, subCtx, parsed))) as never;
      },
    };
    return ctx;
  }

  /**
   * Una regla propia pidió aprobación de otra persona. La transacción del
   * comando ya se deshizo; aquí se registra la solicitud en una nueva. Al
   * aprobarse, approval.decide ejecuta el comando con la aprobación y la
   * regla lo deja pasar.
   */
  private async requestRuleApproval(actor: Actor, name: string, rawInput: unknown, err: RuleApprovalNeeded, opts: ExecuteOptions): Promise<ExecuteResult> {
    const d = (err.details ?? {}) as { rule?: string; hook?: string; warehouseId?: string | null };
    return this.sql.begin(async (tx) => {
      await tx`SELECT set_config('wms.org_id', ${actor.orgId}, true)`;
      const entry = this.registry.getCommand(name)!;
      const input = parseInput(entry.definition.input, rawInput);
      const impact = { rule: d.rule ?? null, hook: d.hook ?? null, ruleData: opts.ruleData ?? null };
      const [req] = await tx<{ id: string }[]>`
        INSERT INTO wms.approval_request (org_id, warehouse_id, command_name, payload, reason, impact, requested_by)
        VALUES (${actor.orgId}, ${d.warehouseId ?? null}, ${name}, ${tx.json(input as never)}, ${err.message},
                ${tx.json(impact as never)}, ${actor.id ?? '00000000-0000-0000-0000-000000000000'})
        RETURNING id`;
      await tx`INSERT INTO wms.audit_log (org_id, actor_kind, actor_id, action, entity, entity_id, after)
               VALUES (${actor.orgId}, ${actor.kind}, ${actor.id}, 'approval.requested', 'approval_request', ${req!.id},
                       ${tx.json({ command: name, reason: err.message, rule: d.rule ?? null } as never)})`;
      await tx`INSERT INTO wms.outbox_event (org_id, event_type, payload)
               VALUES (${actor.orgId}, 'approval.requested', ${tx.json({ approvalId: req!.id, command: name, reason: err.message } as never)})`;
      return { status: 'pending_approval' as const, approvalId: req!.id, reason: err.message, impact };
    }) as Promise<ExecuteResult>;
  }

  private async closeLog(tx: Tx, id: string, result: unknown) {
    await tx`UPDATE wms.command_log SET status = 'done', result = ${tx.json((result ?? null) as never)}, finished_at = now()
             WHERE id = ${id}`;
  }

  /** Lee si el usuario está congelado o archivado (la consulta se manda ya). null si quien ejecuta no es un usuario. */
  private userState(tx: Tx, actor: Actor) {
    if (actor.kind !== 'user' || !actor.id) return null;
    return tx<UserState[]>`SELECT frozen_at, archived_at FROM wms.app_user WHERE id = ${actor.id}`.execute();
  }

  /** Congela al usuario si hace demasiadas acciones destructivas en poco tiempo. */
  private async checkDestructiveRate(tx: Tx, actor: Actor, name: string) {
    if (actor.kind === 'system' || !actor.id) return;
    const destructive = this.registry.commandNames().filter((n) => this.registry.getCommand(n)!.definition.destructive);
    const [row] = await tx<{ n: number }[]>`
      SELECT count(*)::int AS n FROM wms.command_log
      WHERE org_id = ${actor.orgId} AND actor_id = ${actor.id} AND command_name = ANY(${destructive})
        AND started_at > now() - make_interval(mins => ${DESTRUCTIVE_WINDOW_MINUTES})`;
    if ((row?.n ?? 0) > DESTRUCTIVE_MAX) {
      // Congelamos en una transacción aparte para que quede aunque esta falle.
      await this.sql.begin(async (t2) => {
        if (actor.kind === 'user') {
          await t2`UPDATE wms.app_user SET frozen_at = now(), frozen_reason = ${t('Ráfaga de acciones destructivas ({name})', { name })}
                   WHERE id = ${actor.id} AND frozen_at IS NULL`;
        } else if (actor.kind === 'api_key') {
          await t2`UPDATE wms.api_key SET revoked_at = now() WHERE id = ${actor.id} AND revoked_at IS NULL`;
        }
        await t2`INSERT INTO wms.security_alert (org_id, kind, user_id, detail)
                 VALUES (${actor.orgId}, 'destructive_burst', ${actor.id},
                         ${t2.json({ command: name, count: row?.n ?? 0, windowMinutes: DESTRUCTIVE_WINDOW_MINUTES })})`;
      });
      throw forbidden(t('Demasiadas acciones destructivas seguidas: tu acceso quedó congelado y se avisó a los administradores.'));
    }
  }

  private async recordFailure(actor: Actor, name: string, payload: unknown, key: string, err: AppError) {
    try {
      await this.sql`INSERT INTO wms.command_failure (org_id, command_name, idempotency_key, actor_kind, actor_id, payload, error_code, error_message, trace_id)
        VALUES (${actor.orgId}, ${name}, ${key}, ${actor.kind}, ${actor.id}, ${this.sql.json((payload ?? null) as never)},
                ${err.code}, ${err.message}, ${currentTraceId() ?? null})`;
    } catch {
      // Registrar la falla nunca debe ocultar el error original.
    }
  }
}

interface UserState { frozen_at: Date | null; archived_at: Date | null }

/**
 * Un usuario congelado o archivado no ejecuta nada. Recibe la fila que leyó
 * userState: null = no es un usuario (llave de API o sistema), undefined = no existe.
 */
function assertNotFrozen(u: UserState | null | undefined) {
  if (u === null) return;
  if (!u || u.archived_at) throw forbidden(t('Tu usuario no está activo.'));
  if (u.frozen_at) throw forbidden(t('Tu usuario está congelado por seguridad. Pide a un administrador que lo revise.'));
}

/** Copia del resultado sin los campos secretos (ver secretResultFields en core/registry.ts). */
export function hideSecrets(result: unknown, fields: string[] | undefined): unknown {
  if (!fields?.length || !result || typeof result !== 'object' || Array.isArray(result)) return result;
  const copy: Record<string, unknown> = { ...(result as Record<string, unknown>) };
  for (const f of fields) if (f in copy) copy[f] = '[oculto]';
  return copy;
}

export function parseInput<T>(schema: { parse: (x: unknown) => T; safeParse?: unknown }, raw: unknown): T {
  try {
    return schema.parse(raw ?? {});
  } catch (err) {
    if (err instanceof ZodError) {
      const mensajes = mensajesZod(schema, raw ?? {}, err.issues);
      const issues = err.issues.map((i, k) => ({ field: i.path.join('.'), message: mensajes[k]! }));
      const first = issues[0];
      throw invalid(first ? t('Dato inválido en "{field}": {message}', { field: first.field || t('entrada', undefined, 'datos del comando'), message: first.message }) : t('Entrada inválida.'), { issues });
    }
    throw err;
  }
}

export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  const db = fromDatabaseError(err);
  if (db) return db;
  // Error inesperado: va al registro con su pila (sin secretos, ver obs/log.ts).
  logger.error('error_inesperado', { error: err });
  return new AppError('internal', t('Ocurrió un error inesperado. Quedó registrado para revisarlo.'), 500);
}
