// Trazas: un "código de rastreo" (traceId) por petición, por comando y por
// trabajo del worker, para encontrar todo lo que pasó en una acción.
//
// Cómo funciona, en simple:
//   - La API abre una traza por petición HTTP (http/app.ts) y devuelve su
//     código en el encabezado x-trace-id. La web lo muestra en los errores
//     ("Código de rastreo: …") para que soporte lo busque.
//   - El bus (core/bus.ts) marca sus pasos dentro de esa traza (validar,
//     permisos, handler, cerrar bitácora, commit) y la guarda en la base:
//     la variable de sesión wms.trace_id hace que command_log, outbox_event,
//     job y audit_log tomen el código solos (migración 240).
//   - El worker abre la traza del trabajo con el código que trae el trabajo:
//     lo que pasa después (webhooks, importaciones) queda con el mismo código.
//
// Los pasos detallados (spans) se guardan en memoria: las últimas
// TRACE_BUFFER_SIZE trazas (1000 por defecto) para la consulta view.trace.
// Para guardarlos más tiempo, define OTEL_EXPORTER_OTLP_ENDPOINT y se mandan
// a un colector OpenTelemetry (otlp.ts). Sin esa variable no sale nada.
//
// El código sigue el formato W3C Trace Context (32 caracteres hexadecimales),
// así que también se entiende con Jaeger, Tempo, Grafana o cualquier APM.
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomBytes } from 'node:crypto';
import { exportSpan } from './otlp.js';

export interface Span {
  spanId: string;
  parentSpanId: string | null;
  name: string;
  /** Hora de inicio (ms desde 1970) y duración en milisegundos. */
  start: number;
  ms: number;
  ok: boolean;
  attrs?: Record<string, string | number | boolean | null>;
}

export interface TraceContext {
  traceId: string;
  /** Span en curso (los pasos nuevos cuelgan de él). */
  spanId: string;
  spans: Span[];
}

const storage = new AsyncLocalStorage<TraceContext>();

// Tope de memoria: a lo más 1000 trazas de 100 pasos (unos pocos MB en el peor caso).
const MAX_TRACES = Number(process.env.TRACE_BUFFER_SIZE ?? 1000);
const MAX_SPANS_PER_TRACE = 100;
// Trazas recientes en memoria (Map conserva el orden de llegada: la más vieja sale primero).
const recent = new Map<string, Span[]>();

export const newTraceId = () => randomBytes(16).toString('hex');
// Id de paso: 8 caracteres al azar por proceso + un contador (16 hex en total).
// Más barato que pedir bytes al azar en cada paso, y único dentro de la traza.
const spanPrefix = randomBytes(4).toString('hex');
let spanCounter = 0;
const newSpanId = () => spanPrefix + ((spanCounter = (spanCounter + 1) >>> 0) || 1).toString(16).padStart(8, '0');

/** La traza en curso (o undefined fuera de una petición, comando o trabajo). */
export function currentTrace(): TraceContext | undefined {
  return storage.getStore();
}

export function currentTraceId(): string | undefined {
  return storage.getStore()?.traceId;
}

/** ¿El texto es un traceId válido (32 hex, no todo ceros)? */
export function isTraceId(v: unknown): v is string {
  return typeof v === 'string' && /^[0-9a-f]{32}$/.test(v) && !/^0+$/.test(v);
}

/**
 * Lee el código de rastreo que manda quien llama, si es válido:
 *   traceparent: 00-<traceId>-<spanId>-01   (estándar W3C, lo manda un APM o el gateway)
 *   x-trace-id: <traceId>                    (más simple, para scripts)
 * Un valor raro se ignora y se crea uno nuevo (nunca se confía en texto libre).
 */
export function traceIdFromHeaders(get: (name: string) => string | undefined): string | null {
  const tp = get('traceparent');
  const m = tp ? /^[0-9a-f]{2}-([0-9a-f]{32})-[0-9a-f]{16}-[0-9a-f]{2}$/.exec(tp.trim().toLowerCase()) : null;
  if (m && isTraceId(m[1])) return m[1]!;
  const x = get('x-trace-id')?.trim().toLowerCase();
  return isTraceId(x) ? x : null;
}

/**
 * Corre fn dentro de una traza. Si ya hay una en curso y no se pide otra,
 * se usa la misma (un comando dentro de una petición comparte el código).
 */
export function withTrace<T>(traceId: string | null | undefined, fn: () => T): T {
  const current = storage.getStore();
  const id = isTraceId(traceId) ? traceId : current?.traceId ?? newTraceId();
  if (current && current.traceId === id) return fn();
  const ctx: TraceContext = { traceId: id, spanId: newSpanId(), spans: [] };
  return storage.run(ctx, fn);
}

/**
 * Mide un paso: lo anota en la traza en curso con su duración y si salió bien.
 * Sin traza en curso, solo corre fn (no cuesta nada).
 */
export async function span<T>(name: string, attrs: Span['attrs'], fn: () => Promise<T>): Promise<T> {
  const t = storage.getStore();
  if (!t) return fn();
  const parent = t.spanId;
  const id = newSpanId();
  const start = Date.now();
  const t0 = performance.now();
  t.spanId = id;
  let ok = true;
  try {
    return await fn();
  } catch (err) {
    ok = false;
    throw err;
  } finally {
    t.spanId = parent;
    record(t, { spanId: id, parentSpanId: parent, name, start, ms: round(performance.now() - t0), ok, attrs });
  }
}

/** Anota un paso ya medido (cuando no conviene envolver el código en span()). */
export function recordSpan(name: string, start: number, ms: number, ok: boolean, attrs?: Span['attrs']): void {
  const t = storage.getStore();
  if (!t) return;
  record(t, { spanId: newSpanId(), parentSpanId: t.spanId, name, start, ms: round(ms), ok, attrs });
}

/**
 * Anota el paso raíz de la traza (la petición HTTP o el trabajo completo): usa
 * el spanId de la traza, del que cuelgan los demás pasos.
 */
export function recordRootSpan(name: string, start: number, ms: number, ok: boolean, attrs?: Span['attrs']): void {
  const t = storage.getStore();
  if (!t) return;
  record(t, { spanId: t.spanId, parentSpanId: null, name, start, ms: round(ms), ok, attrs });
}

function record(t: TraceContext, s: Span) {
  if (t.spans.length >= MAX_SPANS_PER_TRACE) return;
  t.spans.push(s);
  let list = recent.get(t.traceId);
  if (!list) {
    list = t.spans;
    recent.set(t.traceId, list);
    // Se tira la traza más vieja si ya hay demasiadas.
    if (recent.size > MAX_TRACES) recent.delete(recent.keys().next().value!);
  } else if (list !== t.spans && list.length < MAX_SPANS_PER_TRACE) {
    // La misma traza en otro contexto (por ejemplo el worker con el código del comando).
    list.push(s);
  }
  exportSpan(t.traceId, s);
}

/** Pasos guardados en memoria de una traza (o [] si ya no están o nunca pasaron por este proceso). */
export function spansOf(traceId: string): Span[] {
  return [...(recent.get(traceId) ?? [])].sort((a, b) => a.start - b.start);
}

const round = (ms: number) => Math.round(ms * 100) / 100;
