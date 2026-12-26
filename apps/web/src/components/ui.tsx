// Componentes pequeños reutilizables: avisos, tabla con búsqueda y exportación.
import { useMemo, type ReactNode } from 'react';
import { ApiError, shortTrace, type CommandResult } from '../lib/api';
import { t } from '../lib/i18n';
import { cell, download, toCsv } from '../lib/csv';
import { nombreColumna, nombreEstado, nombreTabla, textoBuscable, textoCelda } from '../lib/palabras';
import { Icon } from './Icon';
import { isViewKey, useTableView } from './ViewBar';
import { Trans } from './Trans';

/**
 * Aviso de color. Por defecto es una región viva (alert/status) para que el
 * lector de pantalla lo lea. live=false cuando la pantalla ya lo anuncia por
 * su cuenta (por ejemplo la pistola, con lib/announce.ts), para no leerlo dos veces.
 */
export function Notice({ kind, children, live = true }: { kind: 'ok' | 'err' | 'warn'; children: ReactNode; live?: boolean }) {
  return (
    <div className={`notice ${kind}`} role={live ? (kind === 'err' ? 'alert' : 'status') : undefined}>
      <Icon name={kind === 'ok' ? 'check' : kind === 'err' ? 'alert' : 'info'} size={18} />
      <div>{children}</div>
    </div>
  );
}

/** Encabezado de cada página: ícono, título, para qué sirve y acciones. */
export function PageHead({ icon, title, children, actions }: { icon: string; title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="page-head">
      <span className="icon-box"><Icon name={icon} size={24} /></span>
      <div style={{ minWidth: 0, flex: '1 1 260px' }}>
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </header>
  );
}

/** Mensaje amable cuando una lista está vacía. */
export function Empty({ icon = 'boxes', children }: { icon?: string; children: ReactNode }) {
  return <div className="empty"><Icon name={icon} size={40} /><p>{children}</p></div>;
}

/** Indicador grande con etiqueta y nota opcional. */
export function Kpi({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return <div className="kpi"><div className="label">{label}</div><div className="value">{value}</div>{hint && <div className="hint">{hint}</div>}</div>;
}

// Colores de estado: palabras de estado conocidas se pintan solas en las tablas.
const STATUS_KIND: Record<string, string> = {
  done: 'ok', closed: 'ok', shipped: 'ok', executed: 'ok', approved: 'ok', applied: 'ok', available: 'ok', active: 'ok', delivered: 'ok', arrived: 'ok', ok: 'ok',
  open: 'info', released: 'info', planned: 'info', allocated: 'info', picking: 'info', received: 'info', validated: 'info', scheduled: 'info', in_progress: 'info', claimed: 'info', pending: 'warn',
  pending_approval: 'warn', quarantine: 'warn', short: 'warn', needs_review: 'warn', partial: 'warn', held: 'warn', no_show: 'warn',
  // Equipos externos (pantalla Equipos).
  conectado: 'ok', en_navegador: 'info', 'sin_señal': 'warn', archivado: '',
  failed: 'err', rejected: 'err', cancelled: 'err', damaged: 'err', voided: 'err', dead: 'err', reverted: 'err',
};
export function StatusBadge({ value }: { value: unknown }) {
  const v = String(value ?? '');
  return <span className={`badge ${STATUS_KIND[v] ?? ''}`}>{nombreEstado(v)}</span>;
}

/** Mensaje entendible para cualquier error o resultado de comando. */
export function describeResult(r: CommandResult | Error | null): { kind: 'ok' | 'err' | 'warn'; text: string; trace?: string } | null {
  if (!r) return null;
  // trace: código de rastreo del error, para que soporte lo encuentre (pantalla Errores).
  if (r instanceof ApiError) return { kind: 'err', text: r.message, trace: r.traceId };
  if (r instanceof Error) return { kind: 'err', text: t('No se pudo conectar con el servidor.') };
  if (r.status === 'queued') return { kind: 'warn', text: t('Sin señal: quedó guardado y se enviará solo al volver la red.') };
  if (r.status === 'pending_approval') return { kind: 'warn', text: `${t('Quedó pendiente de aprobación por otra persona.')} ${r.reason ?? ''}` };
  if (r.status === 'dry_run') return { kind: 'ok', text: t('Ensayo correcto: así quedaría, pero no se guardó nada.') };
  // Avisos de reglas propias que no detienen el trabajo.
  const warnings = (r.result as { ruleWarnings?: string[] } | null)?.ruleWarnings;
  if (Array.isArray(warnings) && warnings.length) return { kind: 'warn', text: t('Hecho, con avisos: {warnings}', { warnings: warnings.join(' · ') }) };
  return { kind: 'ok', text: 'Hecho.' };
}

export function ResultNotice({ result, live = true }: { result: CommandResult | Error | null; live?: boolean }) {
  const d = describeResult(result);
  return d ? <Notice kind={d.kind} live={live}>{d.text}<TraceCode traceId={d.trace} /></Notice> : null;
}

/**
 * "Código de rastreo: 4f3a9c1e" debajo de un error. Se muestran los primeros 8
 * caracteres (se dictan fácil); el código completo queda en el título y se
 * copia al tocarlo. Soporte lo busca en la pantalla Errores.
 */
export function TraceCode({ traceId }: { traceId?: string }) {
  if (!traceId) return null;
  return (
    <small className="trace-code" style={{ display: 'block', marginTop: 4, opacity: 0.85 }}>
      <Trans t="Código de rastreo: <1/>" partes={[<code title={traceId} data-testid="trace-code" style={{ userSelect: 'all', cursor: 'copy' }}
        onClick={() => void navigator.clipboard?.writeText(traceId).catch(() => undefined)}>{shortTrace(traceId)}</code>]} />
    </small>
  );
}

/**
 * Tabla genérica: columnas automáticas, búsqueda, orden y exportar a CSV.
 * Con viewKey (por defecto el `name`, si es una llave fija como "inventario")
 * cada persona puede guardar vistas: columnas visibles y su orden, filtros y
 * orden (ver ViewBar.tsx). viewKey={false} la apaga.
 */
export function DataTable({ rows, columns, actions, name = 'datos', viewKey }: {
  rows: Record<string, unknown>[];
  columns?: string[];
  actions?: (row: Record<string, unknown>) => ReactNode;
  name?: string;
  viewKey?: string | false;
}) {
  const baseCols = columns ?? Object.keys(rows[0] ?? {}).filter((c) => c !== 'id' && !c.endsWith('_id'));
  const key = viewKey === false ? null : (viewKey ?? (name !== 'datos' ? name : null));
  const view = useTableView(isViewKey(key) ? key : null, baseCols);
  const { filter, setFilter, sort, setSort, colFilters } = view;
  const cols = view.visible;
  const shown = useMemo(() => {
    const f = filter.toLowerCase();
    let out = f ? rows.filter((r) => cols.some((c) => textoBuscable(c, r[c]).toLowerCase().includes(f))) : rows;
    // Filtros por columna de la vista: la celda debe contener el texto.
    const byCol = Object.entries(colFilters).filter(([, v]) => v);
    if (byCol.length) out = out.filter((r) => byCol.every(([c, v]) => textoBuscable(c, r[c]).toLowerCase().includes(v.toLowerCase())));
    if (sort) out = [...out].sort((a, b) => (cell(a[sort.col]) > cell(b[sort.col]) ? sort.dir : -sort.dir));
    return out;
  }, [rows, filter, sort, cols, colFilters]);
  return (
    <div>
      {view.bar}
      <div className="row" style={{ marginBottom: 8 }}>
        <input placeholder={t('Buscar')} value={filter} onChange={(e) => setFilter(e.target.value)} aria-label={t('Buscar')} />
        <button className="secondary" style={{ flex: '0 0 auto' }} onClick={() => download(`${name}.csv`, toCsv(shown))} disabled={!shown.length}>
          {t('Exportar CSV')}
        </button>
      </div>
      {/* Región con foco para poder desplazar la tabla con el teclado (WCAG 2.1.1). */}
      <div className="table-wrap" tabIndex={0} role="region" aria-label={t('Tabla {name}', { name: nombreTabla(name) })}>
        <table>
          <thead>
            <tr>
              {cols.map((c) => (
                // El encabezado ordena con clic, Enter o Espacio y anuncia el orden (aria-sort).
                <th key={c} scope="col" aria-sort={sort?.col === c ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
                  <button type="button" className="sort" onClick={() => setSort({ col: c, dir: sort?.col === c ? (-sort.dir as 1 | -1) : 1 })}>
                    {nombreColumna(c)}
                  </button>
                </th>
              ))}
              {actions && <th scope="col"><span className="sr-only">{t('Acciones')}</span></th>}
            </tr>
            {view.showFilters && (
              // Filtro por columna: escribe parte del valor (se guarda con la vista).
              <tr>
                {cols.map((c) => (
                  <th key={c}>
                    <input value={colFilters[c] ?? ''} onChange={(e) => view.setColFilter(c, e.target.value)} aria-label={t('Filtrar {c}', { c: nombreColumna(c) })} placeholder={t('contiene…')} />
                  </th>
                ))}
                {actions && <th />}
              </tr>
            )}
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={(r.id as string) ?? i}>
                {cols.map((c) => (
                  <td key={c} className={typeof r[c] === 'number' ? 'num' : undefined}>
                    {c === 'status' || c === 'estado' || c.endsWith('_status') ? <StatusBadge value={r[c]} /> : textoCelda(c, r[c])}
                  </td>
                ))}
                {actions && <td>{actions(r)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <Empty>{t('Todavía no hay datos aquí.')}</Empty>}
      <p className="muted small">{t('{n} de {total}', { n: shown.length, total: rows.length })}</p>
    </div>
  );
}
