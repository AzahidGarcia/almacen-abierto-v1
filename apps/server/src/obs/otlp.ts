// Exportar trazas a OpenTelemetry (opcional y apagado por defecto).
//
// Si defines OTEL_EXPORTER_OTLP_ENDPOINT (por ejemplo http://otel-collector:4318),
// cada paso medido (span) se manda en lotes al colector por OTLP/HTTP con JSON,
// el formato estándar de OpenTelemetry. Lo entienden el OpenTelemetry
// Collector, Jaeger, Grafana Tempo, SigNoz, Uptrace, Honeycomb, Datadog y
// otros. Sin la variable no se arma ni se manda nada.
//
// No usa los paquetes de OpenTelemetry: el formato es un JSON sencillo y así
// la instalación no carga dependencias que la mayoría no usa.
//
// Variables (las mismas del estándar de OpenTelemetry):
//   OTEL_EXPORTER_OTLP_ENDPOINT         base del colector; se agrega /v1/traces
//   OTEL_EXPORTER_OTLP_TRACES_ENDPOINT  URL completa (si la quieres distinta)
//   OTEL_EXPORTER_OTLP_HEADERS          encabezados extra: "api-key=abc,x-otro=1"
//   OTEL_SERVICE_NAME                   nombre del servicio (almacen-abierto)
//
// Si el colector no contesta, los lotes se tiran (nunca frenan al almacén) y
// se avisa una vez por minuto en el registro.
import type { Span } from './trace.js';

const BATCH_MAX = 256;
const FLUSH_MS = 2000;
// Tope de pasos esperando si el colector está caído (para no llenar la memoria).
const QUEUE_MAX = 5000;

const queue: { traceId: string; span: Span }[] = [];
let timer: NodeJS.Timeout | null = null;
let lastWarn = 0;

function tracesUrl(): string | null {
  const full = process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT;
  if (full) return full;
  const base = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
  return base ? `${base.replace(/\/+$/, '')}/v1/traces` : null;
}

/** ¿Está activa la exportación? */
export function otlpEnabled(): boolean {
  return !!tracesUrl();
}

/** Lo llama trace.ts por cada paso medido. Sin la variable no hace nada. */
export function exportSpan(traceId: string, span: Span): void {
  if (!otlpEnabled()) return;
  if (queue.length >= QUEUE_MAX) return;
  queue.push({ traceId, span });
  if (queue.length >= BATCH_MAX) void flushOtlp();
  else if (!timer) {
    timer = setTimeout(() => void flushOtlp(), FLUSH_MS);
    timer.unref();
  }
}

function headers(): Record<string, string> {
  const out: Record<string, string> = { 'content-type': 'application/json' };
  for (const pair of (process.env.OTEL_EXPORTER_OTLP_HEADERS ?? '').split(',')) {
    const i = pair.indexOf('=');
    if (i > 0) out[pair.slice(0, i).trim().toLowerCase()] = decodeURIComponent(pair.slice(i + 1).trim());
  }
  return out;
}

/** Valor de atributo en el formato de OTLP. */
function attrValue(v: string | number | boolean | null) {
  if (typeof v === 'number') return Number.isInteger(v) ? { intValue: String(v) } : { doubleValue: v };
  if (typeof v === 'boolean') return { boolValue: v };
  return { stringValue: v == null ? '' : String(v) };
}

/** Arma el cuerpo OTLP/JSON de un lote (separado para poder probarlo). */
export function otlpBody(batch: { traceId: string; span: Span }[]) {
  const ms = (t: number) => `${BigInt(Math.round(t * 1000)) * 1000n}`; // milisegundos → nanosegundos (texto)
  return {
    resourceSpans: [{
      resource: { attributes: [
        { key: 'service.name', value: { stringValue: process.env.OTEL_SERVICE_NAME ?? 'almacen-abierto' } },
        { key: 'deployment.environment', value: { stringValue: process.env.APP_ENV ?? '' } },
      ] },
      scopeSpans: [{
        scope: { name: 'almacen-abierto' },
        spans: batch.map(({ traceId, span }) => ({
          traceId,
          spanId: span.spanId,
          ...(span.parentSpanId ? { parentSpanId: span.parentSpanId } : {}),
          name: span.name,
          kind: span.parentSpanId ? 1 : 2, // 1 = interno, 2 = servidor (la petición)
          startTimeUnixNano: ms(span.start),
          endTimeUnixNano: ms(span.start + span.ms),
          attributes: Object.entries(span.attrs ?? {}).map(([key, v]) => ({ key, value: attrValue(v) })),
          status: { code: span.ok ? 1 : 2 }, // 1 = bien, 2 = error
        })),
      }],
    }],
  };
}

/** Manda lo pendiente. Lo llama el temporizador; las pruebas lo llaman directo. */
export async function flushOtlp(fetchFn: typeof fetch = fetch): Promise<number> {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  const url = tracesUrl();
  if (!url || !queue.length) return 0;
  const batch = queue.splice(0, BATCH_MAX);
  try {
    const res = await fetchFn(url, { method: 'POST', headers: headers(), body: JSON.stringify(otlpBody(batch)), signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`el colector contestó ${res.status}`);
  } catch (err) {
    if (Date.now() - lastWarn > 60_000) {
      lastWarn = Date.now();
      // Import diferido para no crear un ciclo log.ts ↔ trace.ts ↔ otlp.ts al cargar.
      const { logger } = await import('./log.js');
      logger.warn('otlp_sin_colector', { url: url.replace(/\/\/[^@/]*@/, '//'), error: (err as Error).message });
    }
  }
  if (queue.length) void flushOtlp(fetchFn);
  return batch.length;
}
