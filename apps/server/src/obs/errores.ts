// Rastreo de errores: cada error se agrupa por su "huella" (mismo error en el
// mismo lugar) en la tabla wms.error_group, con cuántas veces pasó, la
// primera y la última vez y los últimos códigos de rastreo. Así soporte ve
// "este error pasó 340 veces hoy en pick.confirm" en vez de 340 renglones.
//
// Orígenes: el servidor (comandos y API), el worker, la web y la pistola (los
// mandan por POST /api/client-errors) y el gateway de equipos (POST
// /api/devices/errors). La pantalla "Errores" y la consulta view.errors los leen.
//
// Niveles:
//   error  algo falló que no debía (error 500, excepción en la web, equipo caído).
//   aviso  el sistema rechazó algo a propósito (sin saldo, sin permiso, dato
//          inválido). Sirve para ver qué rechazo se repite y capacitar o ajustar.
//
// Opcional: si defines SENTRY_DSN (Sentry o GlitchTip, que es libre y usa el
// mismo formato), los errores de nivel "error" también se mandan ahí, a lo
// más uno por huella por minuto. Sin la variable no sale nada.
//
// Escribir un error NUNCA hace fallar ni frena lo que el usuario hacía: se
// manda sin esperar (trackError) y si la base no contesta solo se anota en el
// registro. Si el mismo error llega en ráfaga, se juntan y se suman en una
// sola escritura.
import { createHash } from 'node:crypto';
import type { Sql } from '../db/client.js';
import { logger, redactText } from './log.js';
import { metrics } from './metricas.js';
import { currentTraceId, isTraceId } from './trace.js';

export type ErrorSource = 'servidor' | 'worker' | 'web' | 'pistola' | 'gateway';
export type ErrorLevel = 'error' | 'aviso';

export interface ErrorReport {
  source: ErrorSource;
  level: ErrorLevel;
  orgId: string | null;
  userId?: string | null;
  /** Código estable: internal, invalid, forbidden, TypeError... */
  code: string;
  message: string;
  /** Dónde pasó: nombre del comando, ruta de la pantalla, adaptador del equipo. */
  where: string;
  stack?: string | null;
  traceId?: string | null;
  /** Versión de la app que lo reportó (la web manda la suya). */
  release?: string | null;
}

const clip = (s: string | null | undefined, max: number) => (s ? (s.length > max ? `${s.slice(0, max)}…` : s) : null);

/**
 * Mensaje sin las partes que cambian cada vez (números, ids, textos entre
 * comillas), para que "No hay saldo de SKU 123" y "No hay saldo de SKU 456"
 * caigan en el mismo grupo.
 */
export function normalizeMessage(message: string): string {
  return message
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<id>')
    .replace(/"[^"]*"|'[^']*'|“[^”]*”/g, '<texto>')
    .replace(/\b[0-9a-f]{12,}\b/gi, '<hex>')
    .replace(/\d+([.,]\d+)?/g, '<n>')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
}

/**
 * Primer renglón útil de la pila, sin número de línea ni columna ni el sufijo
 * con hash de los archivos compilados de la web (index-a1b2c3d4.js → index.js):
 * así una versión nueva no parte un mismo error en dos grupos.
 */
export function topFrame(stack: string | null | undefined): string {
  if (!stack) return '';
  const line = stack.split('\n').map((l) => l.trim()).find((l) => l.startsWith('at ') || /@/.test(l)) ?? '';
  return line
    .replace(/\?[^:)\s]*/g, '')
    .replace(/:\d+(:\d+)?/g, '')
    .replace(/-[A-Za-z0-9_]{6,}\.(m?js)/g, '.$1')
    .replace(/https?:\/\/[^/\s)]+/g, '')
    .slice(0, 200);
}

/** Huella: mismo origen, código, lugar, mensaje (normalizado) y primer renglón de la pila. */
export function fingerprint(r: Pick<ErrorReport, 'source' | 'code' | 'where' | 'message' | 'stack'>): string {
  const base = [r.source, r.code, r.where, normalizeMessage(r.message), topFrame(r.stack)].join('|');
  return createHash('sha256').update(base).digest('hex').slice(0, 20);
}

// Errores que ya se anotaron (por ejemplo en el bus), para que el manejador
// de errores de la API no los cuente dos veces.
const tracked = new WeakSet<object>();
export const markTracked = (err: unknown) => { if (err && typeof err === 'object') tracked.add(err); };
export const wasTracked = (err: unknown) => !!err && typeof err === 'object' && tracked.has(err);

// Escrituras en curso, juntadas por organización + huella.
const pendingByKey = new Map<string, { report: ErrorReport; count: number; traceIds: string[] }>();
const inFlight = new Set<Promise<void>>();

/**
 * Anota un error sin esperar. Devuelve la huella. Limpia el mensaje y la pila
 * de secretos y datos personales antes de guardarlos.
 */
export function trackError(sql: Sql, raw: ErrorReport): string {
  const report: ErrorReport = {
    ...raw,
    code: clip(raw.code, 80) ?? 'error',
    where: clip(raw.where, 200) ?? '',
    message: redactText(clip(raw.message, 1000) ?? ''),
    stack: raw.stack ? redactText(clip(raw.stack, 4000)!) : null,
    traceId: isTraceId(raw.traceId) ? raw.traceId : currentTraceId() ?? null,
    release: clip(raw.release, 40),
  };
  const fp = fingerprint(report);
  metrics.errors.inc({ source: report.source, level: report.level });
  const k = `${report.orgId ?? '-'}:${fp}`;
  const pending = pendingByKey.get(k);
  if (pending) {
    // Ya hay una escritura de este mismo error esperando: solo se suma.
    pending.count += 1;
    pending.report = report;
    if (report.traceId) pending.traceIds = [report.traceId, ...pending.traceIds].slice(0, 5);
    return fp;
  }
  pendingByKey.set(k, { report, count: 1, traceIds: report.traceId ? [report.traceId] : [] });
  const p = (async () => {
    // Un respiro para juntar los que llegan en la misma ráfaga.
    await new Promise((r) => setImmediate(r));
    const item = pendingByKey.get(k)!;
    pendingByKey.delete(k);
    await saveGroup(sql, fp, item.report, item.count, item.traceIds);
    if (item.report.level === 'error') sendToSentry(fp, item.report);
  })().catch((err) => logger.warn('error_no_guardado', { error: (err as Error).message, fingerprint: fp }))
    .finally(() => inFlight.delete(p));
  inFlight.add(p);
  return fp;
}

/** Espera a que se guarden los errores pendientes (pruebas y apagado ordenado). */
export async function flushErrorTracking(): Promise<void> {
  while (inFlight.size) await Promise.all([...inFlight]);
}

async function saveGroup(sql: Sql, fp: string, r: ErrorReport, count: number, traceIds: string[]) {
  // Upsert: el grupo nace con el primer error y luego solo suma. Si estaba
  // marcado como resuelto y vuelve a pasar, se reabre (resolved_at = NULL).
  await sql`
    INSERT INTO wms.error_group (org_id, fingerprint, source, level, code, where_at, message, stack, count,
                                 last_trace_id, trace_ids, last_user_id, release)
    VALUES (${r.orgId}, ${fp}, ${r.source}, ${r.level}, ${r.code}, ${r.where}, ${r.message}, ${r.stack ?? null}, ${count},
            ${r.traceId ?? null}, ${traceIds}::text[], ${r.userId ?? null}, ${r.release ?? null})
    ON CONFLICT (org_id, fingerprint) DO UPDATE SET
      count = wms.error_group.count + EXCLUDED.count,
      last_seen_at = now(),
      message = EXCLUDED.message,
      stack = coalesce(EXCLUDED.stack, wms.error_group.stack),
      last_trace_id = coalesce(EXCLUDED.last_trace_id, wms.error_group.last_trace_id),
      trace_ids = (EXCLUDED.trace_ids || wms.error_group.trace_ids)[1:5],
      last_user_id = coalesce(EXCLUDED.last_user_id, wms.error_group.last_user_id),
      release = coalesce(EXCLUDED.release, wms.error_group.release),
      resolved_at = NULL,
      resolved_by = NULL`;
}

// ---------------------------------------------------------------------
// Sentry / GlitchTip (opcional)
// ---------------------------------------------------------------------

const lastSent = new Map<string, number>();

/** Partes del DSN: https://<llave>@<servidor>/<proyecto>. null si no hay o está mal escrito. */
export function parseDsn(dsn: string | undefined): { storeUrl: string; key: string } | null {
  if (!dsn) return null;
  try {
    const u = new URL(dsn);
    const project = u.pathname.replace(/^\/+|\/+$/g, '');
    if (!u.username || !project) return null;
    return { storeUrl: `${u.protocol}//${u.host}/api/${project}/store/`, key: u.username };
  } catch {
    return null;
  }
}

/** Evento en el formato "store" de Sentry (también lo acepta GlitchTip). */
export function sentryEvent(fp: string, r: ErrorReport) {
  return {
    event_id: createHash('sha256').update(`${fp}:${Date.now()}:${Math.random()}`).digest('hex').slice(0, 32),
    timestamp: new Date().toISOString(),
    platform: r.source === 'web' || r.source === 'pistola' ? 'javascript' : 'node',
    level: 'error',
    logger: r.source,
    environment: process.env.APP_ENV ?? 'sin-ambiente',
    release: r.release ?? undefined,
    fingerprint: [fp],
    transaction: r.where,
    message: { formatted: r.message },
    exception: { values: [{ type: r.code, value: r.message }] },
    // Solo ids internos: ni nombres ni correos.
    tags: { source: r.source, code: r.code, trace_id: r.traceId ?? '', org_id: r.orgId ?? '' },
    extra: { stack: r.stack ?? undefined },
  };
}

function sendToSentry(fp: string, r: ErrorReport, fetchFn: typeof fetch = fetch) {
  const dsn = parseDsn(process.env.SENTRY_DSN);
  if (!dsn) return;
  const now = Date.now();
  if ((lastSent.get(fp) ?? 0) > now - 60_000) return;
  lastSent.set(fp, now);
  if (lastSent.size > 5000) lastSent.clear();
  void fetchFn(dsn.storeUrl, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-sentry-auth': `Sentry sentry_version=7, sentry_key=${dsn.key}, sentry_client=almacen-abierto/0.1`,
    },
    body: JSON.stringify(sentryEvent(fp, r)),
    signal: AbortSignal.timeout(5000),
  }).catch((err) => logger.warn('sentry_sin_respuesta', { error: (err as Error).message }));
}
