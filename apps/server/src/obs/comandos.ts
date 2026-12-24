// Lo que el bus (core/bus.ts) anota de cada comando: una línea de registro,
// sus métricas y, si falló, el grupo de error. Vive aparte para que el bus
// solo tenga dos llamadas de más.
import type { Sql } from '../db/client.js';
import type { AppError } from '../core/errors.js';
import type { Registry } from '../core/registry.js';
import type { Actor } from '../core/types.js';
import { log, logEnabled } from './log.js';
import { metrics } from './metricas.js';
import { markTracked, trackError } from './errores.js';

/** Nombre para métricas: solo nombres registrados (un nombre inventado no crea series nuevas). */
const label = (registry: Registry, name: string) => (registry.getCommand(name) ? name : 'desconocido');

// Un comando que sale bien va al registro en nivel debug: escribir una línea
// por cada escaneo de cada pistola le cuesta al servidor (medido: hasta 14 %
// más lento con 50 operadores a la vez). Los lentos sí van en info, para verlos
// sin subir el nivel. Las métricas cuentan todos siempre.
const SLOW_MS = Number(process.env.LOG_SLOW_COMMAND_MS ?? 500);

/** El comando terminó (hecho, repetido por idempotencia, en ensayo o esperando aprobación). */
export function commandFinished(registry: Registry, actor: Actor, name: string, ms: number, result: string) {
  metrics.commandDuration.observe({ command: label(registry, name), result }, ms / 1000);
  const slow = ms >= SLOW_MS;
  if (!logEnabled(slow ? 'info' : 'debug')) return;
  log(slow ? 'info' : 'debug', slow ? 'comando_lento' : 'comando', {
    command: name, result, ms: Math.round(ms * 100) / 100, orgId: actor.orgId, user: actor.id ?? undefined, actorKind: actor.kind,
  });
}

/**
 * El comando falló. Los rechazos de negocio (4xx: sin saldo, sin permiso,
 * dato inválido) quedan como "aviso"; las fallas del servidor (5xx) como
 * "error", con el mensaje técnico y la pila del error original.
 */
export function commandFailed(sql: Sql, registry: Registry, actor: Actor, name: string, ms: number, appErr: AppError, original: unknown) {
  const internal = appErr.status >= 500;
  const cmd = label(registry, name);
  metrics.commandDuration.observe({ command: cmd, result: 'error' }, ms / 1000);
  metrics.commandErrors.inc({ command: cmd, code: appErr.code });
  const orig = original instanceof Error ? original : null;
  log(internal ? 'error' : 'info', 'comando', {
    command: name, result: 'error', code: appErr.code, error: internal ? orig ?? appErr : appErr.message,
    ms: Math.round(ms * 100) / 100, orgId: actor.orgId, user: actor.id ?? undefined, actorKind: actor.kind,
  });
  trackError(sql, {
    source: 'servidor', level: internal ? 'error' : 'aviso', orgId: actor.orgId, userId: actor.id,
    code: appErr.code, where: cmd,
    message: internal && orig ? orig.message : appErr.message,
    stack: internal ? orig?.stack ?? appErr.stack : null,
  });
  markTracked(appErr);
}
