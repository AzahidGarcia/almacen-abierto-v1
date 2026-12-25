// Pantalla "Errores" (administración y soporte): errores agrupados y búsqueda
// por código de rastreo.
//
// Flujo de soporte:
//   1. La persona ve un error con "Código de rastreo: 4f3a9c1e" y lo dicta o lo copia.
//   2. Soporte lo escribe arriba (o abre /errores?rastreo=4f3a9c1e) y ve qué
//      comando fue, quién, cuánto tardó cada paso, qué eventos y trabajos
//      salieron y el error técnico.
//   3. En la tabla de abajo ve si ese error se repite (conteo, primera y
//      última vez) y, cuando quede arreglado, lo marca como resuelto.
//
// Datos: consultas view.errors y view.trace, comando error.resolve
// (apps/server/src/modules/observabilidad.ts). Manual: administración, "Buscar un error".
import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { command, query, shortTrace, type ApiError } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { DataTable, Empty, Notice, PageHead, ResultNotice } from '../components/ui';
import { m, t } from '../lib/i18n';
import { Trans } from '../components/Trans';

type Level = 'error' | 'aviso' | 'todos';

interface TraceResult {
  traceId: string | null;
  found: boolean;
  ambiguous: boolean;
  matches: string[];
  message: string | null;
  commands?: Record<string, unknown>[];
  failures?: Record<string, unknown>[];
  events?: Record<string, unknown>[];
  jobs?: Record<string, unknown>[];
  errors?: Record<string, unknown>[];
  steps?: { name: string; offsetMs: number; ms: number; ok: boolean; spanId: string; parentSpanId: string | null }[];
  stepsNote?: string | null;
}

const SOURCES: [string, string][] = [['', m('Todos los orígenes')], ['servidor', m('Servidor')], ['worker', m('Worker')], ['web', m('Web')], ['pistola', m('Pistola')], ['gateway', m('Gateway de equipos')]];

export function Errores() {
  const [params, setParams] = useSearchParams();
  const [level, setLevel] = useState<Level>('error');
  const [source, setSource] = useState('');
  const [search, setSearch] = useState('');
  const [code, setCode] = useState(params.get('rastreo') ?? '');
  const [trace, setTrace] = useState<TraceResult | null>(null);
  const [traceErr, setTraceErr] = useState<Error | null>(null);
  const [resolveResult, setResolveResult] = useState<Awaited<ReturnType<typeof command>> | Error | null>(null);
  const list = useQuery<Record<string, unknown>[]>('view.errors', { level, source: source || undefined, search: search || undefined, limit: 200 });

  const lookup = async (raw: string) => {
    const traceId = raw.trim().toLowerCase();
    setTrace(null);
    setTraceErr(null);
    if (!traceId) return;
    setParams({ rastreo: traceId }, { replace: true });
    try {
      setTrace(await query<TraceResult>('view.trace', { traceId }));
    } catch (e) {
      setTraceErr(e as ApiError);
    }
  };
  // Abrir /errores?rastreo=... busca solo (enlace desde un ticket o del asistente).
  useEffect(() => {
    const initial = params.get('rastreo');
    if (initial) void lookup(initial);
  }, []);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void lookup(code);
  };

  const resolve = async (fp: string) => {
    const note = window.prompt(t('Nota para quien lo vea después (qué se hizo):')) ?? undefined;
    try {
      setResolveResult(await command('error.resolve', { fingerprint: fp, note: note || undefined }));
      await list.reload();
    } catch (e) {
      setResolveResult(e as Error);
    }
  };

  return (
    <div>
      <PageHead icon="alert" title={t('Errores')}>
        {t('Lo que falló, agrupado: el mismo error en el mismo lugar es un solo renglón con cuántas veces pasó. Busca el código de rastreo que te dio la persona para ver exactamente qué pasó en su acción.')}
      </PageHead>

      <form onSubmit={onSubmit} className="card" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end' }} aria-label={t('Buscar por código de rastreo')}>
        <label style={{ flex: '1 1 260px' }}>
          {t('Código de rastreo')}
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder={t('Por ejemplo 4f3a9c1e (mínimo 8 caracteres)')}
            autoComplete="off" spellCheck={false} pattern="[0-9a-fA-F]{8,32}" title={t('De 8 a 32 letras y números (0-9, a-f)')} />
        </label>
        <button type="submit">{t('Buscar')}</button>
      </form>

      {traceErr && <ResultNotice result={traceErr} />}
      {trace && <TraceView trace={trace} onPick={(id) => { setCode(id); void lookup(id); }} />}

      <h2>{t('Errores agrupados')}</h2>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
        <label>
          {t('Nivel')}{' '}
          <select value={level} onChange={(e) => setLevel(e.target.value as Level)}>
            <option value="error">{t('Fallas (error)')}</option>
            <option value="aviso">{t('Rechazos de negocio (aviso)')}</option>
            <option value="todos">{t('Todos')}</option>
          </select>
        </label>
        <label>
          {t('Origen')}{' '}
          <select value={source} onChange={(e) => setSource(e.target.value)}>
            {SOURCES.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
          </select>
        </label>
        <label>
          {t('Buscar')}{' '}
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('mensaje, comando o pantalla')} />
        </label>
      </div>
      <ResultNotice result={resolveResult} />
      {list.error && <ResultNotice result={list.error} />}
      {list.data && !list.data.length && <Empty icon="check">{t('Sin errores con estos filtros en los últimos 7 días.')}</Empty>}
      {list.data && list.data.length > 0 && (
        <DataTable
          name="errores"
          rows={list.data.map((r) => ({ ...r, rastreo: shortTrace(r.trace_id as string | undefined), usuario: r.username ?? (r.instance_level ? t('(instalación)') : '') }))}
          columns={['last_seen_at', 'level', 'source', 'where', 'code', 'message', 'count', 'first_seen_at', 'usuario', 'rastreo']}
          actions={(r) => (
            <span style={{ display: 'flex', gap: 4 }}>
              {!!r.trace_id && <button type="button" className="ghost" onClick={() => { setCode(String(r.trace_id)); void lookup(String(r.trace_id)); }}>{t('Ver rastreo')}</button>}
              <button type="button" className="ghost" onClick={() => void resolve(String(r.fingerprint))}>{t('Resolver')}</button>
            </span>
          )}
        />
      )}
    </div>
  );
}

/** Lo que pasó con un código de rastreo. */
function TraceView({ trace, onPick }: { trace: TraceResult; onPick: (id: string) => void }) {
  if (trace.ambiguous) {
    return (
      <Notice kind="warn">
        {trace.message}{' '}
        {trace.matches.map((m) => <button key={m} type="button" className="ghost" onClick={() => onPick(m)}><code>{m}</code></button>)}
      </Notice>
    );
  }
  if (!trace.found) return <Notice kind="warn">{trace.message ?? t('No encontré nada con ese código.')}</Notice>;
  const steps = trace.steps ?? [];
  const total = Math.max(1, ...steps.map((s) => s.offsetMs + s.ms));
  return (
    <section className="card" aria-label={t('Detalle del código de rastreo')}>
      <h2 style={{ marginTop: 0 }}><Trans t="Código <1/>" partes={[<code>{trace.traceId}</code>]} /></h2>
      {!!trace.failures?.length && (
        <>
          <h3>{t('Fallas')}</h3>
          <DataTable name="rastreo-fallas" viewKey={false} rows={trace.failures} columns={['created_at', 'command', 'code', 'message', 'username']} />
        </>
      )}
      {!!trace.errors?.length && (
        <>
          <h3>{t('Error técnico')}</h3>
          <DataTable name="rastreo-errores" viewKey={false} rows={trace.errors} columns={['last_seen_at', 'source', 'where', 'code', 'message', 'count']} />
        </>
      )}
      {!!trace.commands?.length && (
        <>
          <h3>{t('Comandos')}</h3>
          <DataTable name="rastreo-comandos" viewKey={false} rows={trace.commands} columns={['started_at', 'command', 'status', 'username', 'ms', 'layer']} />
        </>
      )}
      <h3>{t('Pasos y tiempos')}</h3>
      {steps.length ? (
        // Tabla (no solo barras) para que el lector de pantalla también lea los tiempos.
        <table>
          <thead><tr><th scope="col">{t('Paso')}</th><th scope="col">{t('Empieza (ms)')}</th><th scope="col">{t('Dura (ms)')}</th><th scope="col">{t('Resultado')}</th><th scope="col" aria-hidden>{t('Línea de tiempo')}</th></tr></thead>
          <tbody>
            {steps.map((s) => (
              <tr key={s.spanId}>
                <td>{s.name}</td>
                <td>{s.offsetMs.toFixed(1)}</td>
                <td>{s.ms.toFixed(1)}</td>
                <td>{s.ok ? t('bien') : t('falló')}</td>
                <td aria-hidden style={{ minWidth: 160 }}>
                  <div style={{ position: 'relative', height: 10, background: 'var(--line, #ddd)', borderRadius: 4 }}>
                    <div style={{ position: 'absolute', left: `${(s.offsetMs / total) * 100}%`, width: `${Math.max(1, (s.ms / total) * 100)}%`, height: '100%',
                      background: s.ok ? 'var(--accent, #2563eb)' : 'var(--danger, #dc2626)', borderRadius: 4 }} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="muted">{trace.stepsNote}</p>}
      {!!trace.events?.length && (
        <>
          <h3>{t('Eventos publicados')}</h3>
          <DataTable name="rastreo-eventos" viewKey={false} rows={trace.events} columns={['created_at', 'event_type', 'published_at']} />
        </>
      )}
      {!!trace.jobs?.length && (
        <>
          <h3>{t('Trabajos en segundo plano')}</h3>
          <DataTable name="rastreo-trabajos" viewKey={false} rows={trace.jobs} columns={['created_at', 'kind', 'status', 'attempts', 'last_error', 'finished_at']} />
        </>
      )}
    </section>
  );
}
