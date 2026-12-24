// Métricas en formato Prometheus (texto plano), sin paquetes.
//
// Se sirven en GET /metrics (http/app.ts). Las cuenta este proceso en memoria
// (se reinician al reiniciar) más unas cuantas que se leen de la base al
// momento (cola de outbox y de trabajos). Prometheus las lee cada 15 s.
//
// Métricas principales:
//   wms_command_duration_seconds{command,result}   histograma de duración por comando
//   wms_command_errors_total{command,code}         comandos que fallaron, por código
//   wms_query_duration_seconds{query,result}       histograma de las consultas (view.*)
//   wms_http_requests_total{method,status}         peticiones HTTP por clase de respuesta
//   wms_errors_total{source,level}                 errores rastreados (servidor, web, pistola, gateway)
//   wms_outbox_pending / wms_outbox_oldest_seconds eventos sin publicar y edad del más viejo
//   wms_jobs{status}                               trabajos en cola o corriendo
//   wms_worker_runs_total{loop,result}             vueltas del worker (audit, outbox, jobs...)
//   wms_worker_last_ok_timestamp_seconds{loop}     última vuelta sin error de cada parte del worker
//
// Las etiquetas son nombres de comando, códigos de error y estados: nunca
// datos de clientes ni de personas.

// Cubetas en segundos: de 1 ms a 10 s (la meta de la pistola está en milisegundos).
const BUCKETS = [0.001, 0.0025, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10];

type Labels = Record<string, string>;
const key = (l: Labels) => JSON.stringify(Object.entries(l).sort());
const fmt = (l: Labels) => {
  const e = Object.entries(l);
  return e.length ? `{${e.map(([k, v]) => `${k}="${String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ')}"`).join(',')}}` : '';
};

class Counter {
  private values = new Map<string, { labels: Labels; value: number }>();
  constructor(readonly name: string, readonly help: string) {}
  inc(labels: Labels = {}, by = 1) {
    const k = key(labels);
    const cur = this.values.get(k);
    if (cur) cur.value += by;
    else this.values.set(k, { labels, value: by });
  }
  get(labels: Labels = {}) { return this.values.get(key(labels))?.value ?? 0; }
  render(type = 'counter'): string {
    const lines = [`# HELP ${this.name} ${this.help}`, `# TYPE ${this.name} ${type}`];
    for (const { labels, value } of this.values.values()) lines.push(`${this.name}${fmt(labels)} ${value}`);
    return lines.join('\n');
  }
}

class Gauge extends Counter {
  set(labels: Labels, value: number) {
    this.inc(labels, value - this.get(labels));
  }
  override render() { return super.render('gauge'); }
}

class Histogram {
  private series = new Map<string, { labels: Labels; counts: number[]; sum: number; count: number }>();
  constructor(readonly name: string, readonly help: string) {}
  observe(labels: Labels, seconds: number) {
    const k = key(labels);
    let s = this.series.get(k);
    if (!s) this.series.set(k, (s = { labels, counts: BUCKETS.map(() => 0), sum: 0, count: 0 }));
    for (let i = 0; i < BUCKETS.length; i++) if (seconds <= BUCKETS[i]!) s.counts[i]! += 1;
    s.sum += seconds;
    s.count += 1;
  }
  count(labels: Labels) { return this.series.get(key(labels))?.count ?? 0; }
  render(): string {
    const lines = [`# HELP ${this.name} ${this.help}`, `# TYPE ${this.name} histogram`];
    for (const s of this.series.values()) {
      BUCKETS.forEach((b, i) => lines.push(`${this.name}_bucket${fmt({ ...s.labels, le: String(b) })} ${s.counts[i]}`));
      lines.push(`${this.name}_bucket${fmt({ ...s.labels, le: '+Inf' })} ${s.count}`);
      lines.push(`${this.name}_sum${fmt(s.labels)} ${s.sum}`);
      lines.push(`${this.name}_count${fmt(s.labels)} ${s.count}`);
    }
    return lines.join('\n');
  }
}

export const metrics = {
  commandDuration: new Histogram('wms_command_duration_seconds', 'Duración de cada comando (desde validar hasta confirmar).'),
  commandErrors: new Counter('wms_command_errors_total', 'Comandos que terminaron en error, por código.'),
  queryDuration: new Histogram('wms_query_duration_seconds', 'Duración de cada consulta de solo lectura.'),
  httpRequests: new Counter('wms_http_requests_total', 'Peticiones HTTP atendidas, por método y clase de respuesta (2xx, 4xx, 5xx).'),
  errors: new Counter('wms_errors_total', 'Errores rastreados, por origen (servidor, web, pistola, gateway, worker) y nivel.'),
  workerRuns: new Counter('wms_worker_runs_total', 'Vueltas del worker por parte (audit, outbox, jobs...) y resultado.'),
  workerLastOk: new Gauge('wms_worker_last_ok_timestamp_seconds', 'Hora (segundos Unix) de la última vuelta sin error de cada parte del worker.'),
  jobsFinished: new Counter('wms_jobs_finished_total', 'Trabajos de la cola terminados, por tipo y resultado.'),
};

/** Una vuelta del worker: cuenta y anota la hora si salió bien. */
export function workerRun(loop: string, ok: boolean) {
  metrics.workerRuns.inc({ loop, result: ok ? 'ok' : 'error' });
  if (ok) metrics.workerLastOk.set({ loop }, Math.floor(Date.now() / 1000));
}

/** Texto completo para Prometheus. `extra` son las líneas que se leen de la base al momento. */
export function renderMetrics(extra: string[] = []): string {
  const parts = Object.values(metrics).map((m) => m.render());
  return `${[...parts, ...extra].join('\n')}\n`;
}

/** Ayuda para escribir una métrica tipo gauge leída al momento. */
export function gaugeLines(name: string, help: string, rows: { labels?: Labels; value: number }[]): string {
  return [`# HELP ${name} ${help}`, `# TYPE ${name} gauge`, ...rows.map((r) => `${name}${fmt(r.labels ?? {})} ${r.value}`)].join('\n');
}
