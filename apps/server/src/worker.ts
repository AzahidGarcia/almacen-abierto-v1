// Trabajo en segundo plano: sellar la auditoría, publicar eventos de la
// outbox (webhooks) y correr trabajos de la cola. Corre en el mismo proceso
// del servidor por simplicidad; se puede separar con WORKER_ONLY=true.
import type { Services } from './modules/index.js';
import { sealAudit } from './core/audit.js';
// Observabilidad (ola 7): cada trabajo corre con el código de rastreo de quien
// lo encoló, y cada vuelta cuenta en las métricas (src/obs/).
import { logger } from './obs/log.js';
import { metrics, workerRun } from './obs/metricas.js';
import { trackError } from './obs/errores.js';
import { recordRootSpan, withTrace } from './obs/trace.js';
import { t } from './idiomas/index.js';

export type JobHandler = (services: Services, payload: Record<string, unknown>, job: { id: number; org_id: string | null; trace_id?: string | null }) => Promise<unknown>;

const jobHandlers = new Map<string, JobHandler>();
const eventSubscribers: ((services: Services, events: OutboxEvent[]) => Promise<void>)[] = [];

export interface OutboxEvent {
  id: number;
  org_id: string;
  event_type: string;
  payload: Record<string, unknown>;
  created_at: Date;
  /** Código de rastreo del comando que generó el evento (migración 240). */
  trace_id?: string | null;
}

/** Registra un tipo de trabajo de la cola. */
export function registerJob(kind: string, handler: JobHandler) {
  jobHandlers.set(kind, handler);
}

const periodic: { name: string; everyMs: number; fn: (services: Services) => Promise<unknown> }[] = [];
/** Tarea que corre cada cierto tiempo (por ejemplo revisar la carpeta de EDI). */
export function registerPeriodic(name: string, everyMs: number, fn: (services: Services) => Promise<unknown>) {
  periodic.push({ name, everyMs, fn });
}

/** Registra un suscriptor de eventos (por ejemplo webhooks). */
export function onEvents(fn: (services: Services, events: OutboxEvent[]) => Promise<void>) {
  eventSubscribers.push(fn);
}

/** Toma un trabajo pendiente con SKIP LOCKED para que varios workers no choquen. */
export async function runOneJob(services: Services): Promise<boolean> {
  const { sql } = services;
  const [job] = await sql<{ id: number; org_id: string | null; kind: string; payload: Record<string, unknown>; attempts: number; max_attempts: number; trace_id: string | null }[]>`
    UPDATE wms.job SET status = 'running', locked_at = now(), attempts = attempts + 1
    WHERE id = (SELECT id FROM wms.job WHERE status = 'queued' AND run_at <= now() ORDER BY run_at, id
                FOR UPDATE SKIP LOCKED LIMIT 1)
    RETURNING id, org_id, kind, payload, attempts, max_attempts, trace_id`;
  if (!job) return false;
  // El trabajo sigue la traza de quien lo encoló (o abre una nueva).
  await withTrace(job.trace_id, () => runJob(services, job));
  return true;
}

async function runJob(services: Services, job: { id: number; org_id: string | null; kind: string; payload: Record<string, unknown>; attempts: number; max_attempts: number; trace_id: string | null }) {
  const { sql } = services;
  const handler = jobHandlers.get(job.kind);
  const start = Date.now();
  const t0 = performance.now();
  let ok = false;
  try {
    if (!handler) throw new Error(t('No hay handler para el trabajo {kind}', { kind: job.kind })); // se guarda en last_error (español) y se traduce al leer
    const result = await handler(services, job.payload, job);
    await sql`UPDATE wms.job SET status = 'done', finished_at = now(), result = ${sql.json((result ?? null) as never)} WHERE id = ${job.id}`;
    ok = true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const retry = job.attempts < job.max_attempts;
    await sql`UPDATE wms.job SET status = ${retry ? 'queued' : 'failed'}, last_error = ${msg},
              run_at = now() + make_interval(secs => ${Math.min(2 ** job.attempts * 5, 3600)}) WHERE id = ${job.id}`;
    logger.warn('trabajo_fallido', { job: job.id, kind: job.kind, attempt: job.attempts, retry, error: err, orgId: job.org_id });
    // Solo el último intento cuenta como error rastreado (los reintentos son normales).
    if (!retry) trackError(sql, { source: 'worker', level: 'error', orgId: job.org_id, code: 'job_failed', where: `trabajo ${job.kind}`, message: msg, stack: err instanceof Error ? err.stack : null });
  } finally {
    const ms = performance.now() - t0;
    metrics.jobsFinished.inc({ kind: job.kind, result: ok ? 'ok' : 'error' });
    recordRootSpan(`trabajo ${job.kind}`, start, ms, ok, { 'wms.job_id': job.id, 'wms.attempt': job.attempts });
    logger.info('trabajo', { job: job.id, kind: job.kind, result: ok ? 'ok' : 'error', ms: Math.round(ms * 10) / 10, orgId: job.org_id });
  }
}

/** Publica eventos pendientes a los suscriptores y los marca publicados. */
export async function publishOutbox(services: Services): Promise<number> {
  const { sql } = services;
  return sql.begin(async (tx) => {
    const events = await tx<OutboxEvent[]>`
      SELECT id, org_id, event_type, payload, created_at, trace_id FROM wms.outbox_event
      WHERE published_at IS NULL ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 500`;
    if (!events.length) return 0;
    for (const sub of eventSubscribers) await sub(services, events);
    await tx`UPDATE wms.outbox_event SET published_at = now() WHERE id = ANY(${events.map((e) => e.id)})`;
    return events.length;
  });
}

export function startWorker(services: Services) {
  let stopped = false;
  // Para no llenar la tabla de errores si la base se cae: un error por parte del worker cada 5 minutos.
  const lastTracked = new Map<string, number>();
  const loop = async (name: string, fn: () => Promise<unknown>, idleMs: number) => {
    while (!stopped) {
      try {
        const worked = await fn();
        workerRun(name, true);
        if (!worked) await sleep(idleMs);
      } catch (err) {
        workerRun(name, false);
        logger.error('worker_fallo', { loop: name, error: err });
        if ((lastTracked.get(name) ?? 0) < Date.now() - 300_000) {
          lastTracked.set(name, Date.now());
          trackError(services.sql, { source: 'worker', level: 'error', orgId: null, code: 'worker_loop', where: `worker ${name}`,
            message: err instanceof Error ? err.message : String(err), stack: err instanceof Error ? err.stack : null });
        }
        await sleep(idleMs * 5);
      }
    }
  };
  void loop('audit', () => sealAudit(services.sql), 3000);
  void loop('outbox', () => publishOutbox(services), 1000);
  void loop('jobs', () => runOneJob(services), 1000);
  for (const p of periodic) void loop(p.name, async () => (await p.fn(services), false), p.everyMs);
  return () => {
    stopped = true;
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms).unref?.());
