// Observabilidad en la API HTTP: código de rastreo por petición, registro,
// métricas, errores que mandan la web y la pistola, y GET /metrics.
//
// http/app.ts solo llama observeHttp() (el primer middleware) y
// registerObservabilityRoutes(); todo lo demás vive aquí.
import type { Context, Hono, MiddlewareHandler } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { z } from 'zod';
import type { Services } from '../modules/index.js';
import type { Actor } from '../core/types.js';
import { parseInput } from '../core/bus.js';
import { clientIp, rateLimit } from '../http/security.js';
import { safeEqual, sha256 } from '../security/crypto.js';
import { log } from './log.js';
import { gaugeLines, metrics, renderMetrics } from './metricas.js';
import { trackError } from './errores.js';
import { currentTraceId, recordRootSpan, traceIdFromHeaders, withTrace } from './trace.js';

/** Quita de una ruta lo que cambia (ids, números) para que el registro agrupe bien. */
export function pathLabel(path: string): string {
  return path
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ':id')
    .replace(/\/\d+(?=\/|$)/g, '/:n')
    .slice(0, 120);
}

/**
 * Primer middleware de la API: abre la traza de la petición (o continúa la que
 * mande quien llama en traceparent / x-trace-id), devuelve su código en el
 * encabezado x-trace-id, mide la duración y escribe una línea de registro.
 */
export function observeHttp(): MiddlewareHandler {
  return (c, next) =>
    withTrace(traceIdFromHeaders((n) => c.req.header(n)), async () => {
      const traceId = currentTraceId()!;
      const start = Date.now();
      const t0 = performance.now();
      c.header('x-trace-id', traceId);
      await next();
      const ms = performance.now() - t0;
      const status = c.res.status;
      if (!c.res.headers.has('x-trace-id')) c.header('x-trace-id', traceId);
      const statusClass = `${Math.floor(status / 100)}xx`;
      metrics.httpRequests.inc({ method: c.req.method, status: statusClass });
      const path = pathLabel(c.req.path);
      recordRootSpan(`${c.req.method} ${path}`, start, ms, status < 500, { 'http.method': c.req.method, 'http.route': path, 'http.status_code': status });
      const actor = (c.get('actor' as never) as Actor | null | undefined) ?? null;
      // Las peticiones que salen bien van en nivel debug (son muchísimas); los
      // rechazos en info y las fallas del servidor en error.
      log(status >= 500 ? 'error' : status >= 400 ? 'info' : 'debug', 'peticion', {
        method: c.req.method, path, status, ms: Math.round(ms * 10) / 10, orgId: actor?.orgId, user: actor?.id ?? undefined,
      });
    });
}

// ---------------------------------------------------------------------
// GET /metrics
// ---------------------------------------------------------------------

// Retraso del ciclo de eventos de Node: si sube, todo se siente lento.
const loopDelay = monitorEventLoopDelay({ resolution: 20 });
loopDelay.enable();

const PRIVATE_IP = /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|f[cd][0-9a-f]{2}:|fe80:|::ffff:(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.))/i;

/**
 * ¿Puede leer las métricas? Con METRICS_TOKEN, solo con ese token
 * (Authorization: Bearer ...). Sin token, solo desde la red interna (la misma
 * computadora o una IP privada) y sin pasar por un proxy: un proxy público
 * haría que todo pareciera venir de la red interna.
 */
export function metricsAllowed(c: Context): boolean {
  const token = process.env.METRICS_TOKEN;
  if (token) {
    const auth = c.req.header('authorization') ?? '';
    return auth.startsWith('Bearer ') && safeEqual(sha256(auth.slice(7).trim()), sha256(token));
  }
  if (c.req.header('x-forwarded-for') || c.req.header('forwarded')) return false;
  const env = c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined;
  return PRIVATE_IP.test(env?.incoming?.socket?.remoteAddress ?? '');
}

/** Métricas que se leen de la base al momento (con consultas que usan índices parciales). */
async function databaseGauges(services: Services): Promise<string[]> {
  const { sql } = services;
  try {
    const [outbox] = await sql<{ n: number; age: number }[]>`
      SELECT count(*)::int AS n, coalesce(extract(epoch FROM now() - min(created_at)), 0)::float8 AS age
      FROM wms.outbox_event WHERE published_at IS NULL`;
    const [queued] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.job WHERE status = 'queued'`;
    const [running] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.job WHERE status = 'running'`;
    const [errs] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM wms.error_group
      WHERE level = 'error' AND resolved_at IS NULL AND last_seen_at > now() - interval '1 day'`;
    return [
      gaugeLines('wms_database_up', '1 si la base contesta.', [{ value: 1 }]),
      gaugeLines('wms_outbox_pending', 'Eventos de la outbox sin publicar.', [{ value: outbox?.n ?? 0 }]),
      gaugeLines('wms_outbox_oldest_seconds', 'Edad en segundos del evento sin publicar más viejo (si crece, el worker no avanza).', [{ value: outbox?.age ?? 0 }]),
      gaugeLines('wms_jobs', 'Trabajos de la cola por estado.', [{ labels: { status: 'queued' }, value: queued?.n ?? 0 }, { labels: { status: 'running' }, value: running?.n ?? 0 }]),
      gaugeLines('wms_error_groups_open', 'Grupos de error (nivel error) sin resolver vistos en las últimas 24 horas.', [{ value: errs?.n ?? 0 }]),
    ];
  } catch {
    return [gaugeLines('wms_database_up', '1 si la base contesta.', [{ value: 0 }])];
  }
}

function processGauges(): string[] {
  return [
    gaugeLines('process_resident_memory_bytes', 'Memoria usada por el proceso.', [{ value: process.memoryUsage().rss }]),
    gaugeLines('process_uptime_seconds', 'Segundos desde que arrancó el proceso.', [{ value: Math.round(process.uptime()) }]),
    gaugeLines('nodejs_eventloop_delay_p99_seconds', 'Retraso p99 del ciclo de eventos de Node (si sube, el servidor está saturado).', [{ value: loopDelay.percentile(99) / 1e9 }]),
  ];
}

// ---------------------------------------------------------------------
// Errores que manda la web o la pistola
// ---------------------------------------------------------------------

/** Ruta sin consulta ni fragmento (ahí pueden ir datos de la búsqueda o tokens). */
const cleanRoute = (s: string | undefined) => (s ?? '').split(/[?#]/)[0]!.slice(0, 200);

export const clientErrorInput = z.object({
  source: z.enum(['web', 'pistola']).default('web'),
  /** Tipo de error de JavaScript (TypeError, ChunkLoadError...) o "api". */
  kind: z.string().max(80).default('Error'),
  message: z.string().min(1).max(1000),
  stack: z.string().max(4000).optional(),
  /** Pantalla donde pasó, por ejemplo /rf o /pedidos (sin ?consulta). */
  route: z.string().max(400).optional(),
  /** Código de rastreo de la petición que falló, si el error vino de la API. */
  traceId: z.string().max(64).optional(),
  release: z.string().max(40).optional(),
});

/** GET /metrics y POST /api/client-errors. */
export function registerObservabilityRoutes(app: Hono<any>, services: Services) {
  const { sql } = services;

  app.get('/metrics', async (c) => {
    if (process.env.METRICS_ENABLED === 'false') return c.text('No encontrado', 404);
    if (!metricsAllowed(c)) return c.text('Sin permiso: usa METRICS_TOKEN o llama desde la red interna.', 403);
    const body = renderMetrics([...processGauges(), ...(await databaseGauges(services))]);
    return c.text(body, 200, { 'content-type': 'text/plain; version=0.0.4; charset=utf-8', 'cache-control': 'no-store' });
  });

  // Límite propio: una pantalla rota en un ciclo no debe llenar la base.
  const limit = rateLimit({ windowMs: 60_000, max: Number(process.env.CLIENT_ERROR_RATE_PER_MINUTE ?? 30), key: (c) => `cerr:${clientIp(c)}` });
  app.post('/api/client-errors', limit, bodyLimit({ maxSize: 16 * 1024, onError: (c) => c.json({ error: { code: 'too_large', message: 'El reporte es demasiado grande.' } }, 413) }), async (c) => {
    const input = parseInput(clientErrorInput, await c.req.json().catch(() => ({})));
    const actor = (c.get('actor' as never) as Actor | null) ?? null;
    const report = {
      source: input.source, level: 'error' as const, code: input.kind, message: input.message, stack: input.stack ?? null,
      where: cleanRoute(input.route), traceId: input.traceId ?? null, release: input.release ?? null,
    };
    // Sin sesión (por ejemplo la pantalla de entrada) solo se anota en el
    // registro: así nadie de fuera puede llenar la tabla de errores.
    if (!actor) {
      log('warn', 'error_cliente_sin_sesion', { source: report.source, code: report.code, where: report.where, message: report.message });
      return c.json({ ok: true, stored: false }, 202);
    }
    const fp = trackError(sql, { ...report, orgId: actor.orgId, userId: actor.id });
    log('warn', 'error_cliente', { source: report.source, code: report.code, where: report.where, fingerprint: fp, orgId: actor.orgId, user: actor.id, clientTraceId: report.traceId });
    return c.json({ ok: true, stored: true, fingerprint: fp }, 202);
  });
}
