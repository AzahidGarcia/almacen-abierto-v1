// Reportes armables: eliges la fuente, las columnas, los filtros, si se
// agrupa y cómo se ordena; ves una vista previa, lo guardas con nombre, lo
// compartes con roles y lo bajas a Excel o CSV. Todo se valida en el
// servidor contra una lista permitida (modules/reports.ts): aquí no hay SQL.
import { useEffect, useMemo, useState } from 'react';
import { ApiError, command, query, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { DataTable, Notice, PageHead, ResultNotice } from '../components/ui';
import { locale, m, t } from '../lib/i18n';

type ColType = 'text' | 'number' | 'date' | 'datetime' | 'boolean';
interface SourceCol { key: string; label: string; type: ColType }
interface Source { key: string; label: string; description: string; columns: SourceCol[] }
interface Filter { column: string; op: string; value?: string; value2?: string }
interface Definition {
  source: string; columns: string[]; filters: Filter[]; groupBy: string[];
  aggregates: { column: string; fn: string }[]; sort: { column: string; dir: 'asc' | 'desc' }[];
}
interface Saved { id: string; name: string; description: string | null; source: string; definition: Definition; shared_roles: string[]; mine: boolean; author: string | null }
interface RunOut { columns: { key: string; label: string; type: ColType }[]; rows: Record<string, unknown>[]; truncated: boolean; limit: number }

const AGG_LABEL: Record<string, string> = { count: m('Cuántos'), sum: m('Suma'), avg: m('Promedio'), min: m('Mínimo'), max: m('Máximo') };
const empty = (source: string): Definition => ({ source, columns: [], filters: [], groupBy: [], aggregates: [], sort: [] });

/** Descarga el archivo que arma el servidor (XLSX o CSV) con la sesión actual. */
async function download(body: Record<string, unknown>, format: 'xlsx' | 'csv') {
  const res = await fetch('/api/reports/export', {
    method: 'POST', credentials: 'same-origin',
    headers: { 'content-type': 'application/json', 'x-almacen-csrf': '1', 'accept-language': locale() },
    body: JSON.stringify({ ...body, format }),
  });
  if (!res.ok) {
    const e = (await res.json().catch(() => ({}))).error ?? {};
    throw new ApiError(e.code ?? 'error', e.message ?? t('Error {status}', { status: res.status }), res.status);
  }
  const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? `reporte.${format}`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await res.blob());
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function Reportes() {
  const { can } = useSession();
  const meta = useQuery<{ sources: Source[]; operators: { op: string; label: string }[]; aggregates: string[] }>('view.report_sources', {}, can('report.run'));
  const saved = useQuery<Saved[]>('view.reports', {}, can('report.run'));
  const roles = useQuery<{ code: string; name: string; archived_at: string | null }[]>('view.roles', {}, can('view.roles'));
  const [def, setDef] = useState<Definition>(empty('inventory'));
  const [editing, setEditing] = useState<Saved | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [shared, setShared] = useState<string[]>([]);
  const [colFilter, setColFilter] = useState('');
  const [preview, setPreview] = useState<RunOut | null>(null);
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const [busy, setBusy] = useState(false);
  const designer = can('report.save');

  const source = meta.data?.sources.find((s) => s.key === def.source);
  const colLabel = useMemo(() => new Map((source?.columns ?? []).map((c) => [c.key, c.label])), [source]);
  const grouped = def.groupBy.length > 0 || def.aggregates.length > 0;
  // Columnas que existen en la salida (para ordenar).
  const outCols = grouped
    ? [...def.groupBy.map((k) => ({ key: k, label: colLabel.get(k) ?? k })), ...def.aggregates.map((a) => ({ key: `${a.fn}_${a.column}`, label: t('{calculo} de {columna}', { calculo: t(AGG_LABEL[a.fn] ?? ''), columna: colLabel.get(a.column) ?? a.column }) }))]
    : def.columns.map((k) => ({ key: k, label: colLabel.get(k) ?? k }));

  useEffect(() => setPreview(null), [def]);

  const clean = (d: Definition) => ({
    ...d,
    filters: d.filters.map((f) => ({ column: f.column, op: f.op, ...(f.value !== undefined && f.value !== '' ? { value: f.value } : {}), ...(f.value2 ? { value2: f.value2 } : {}) })),
  });

  const run = async () => {
    setBusy(true);
    setResult(null);
    try {
      setPreview(await query<RunOut>('report.run', editing && !designer ? { reportId: editing.id, limit: 200 } : { definition: clean(def), limit: 200 }));
    } catch (e) {
      setResult(e as Error);
    } finally {
      setBusy(false);
    }
  };

  const save = async (asNew: boolean) => {
    try {
      const out = await command<{ id: string }>('report.save', {
        id: asNew ? undefined : editing?.id, name, description: description || undefined, definition: clean(def), sharedRoles: shared,
      });
      setResult(out);
      await saved.reload();
      if (out.status === 'done') setEditing({ id: out.result.id, name, description, source: def.source, definition: def, shared_roles: shared, mine: true, author: null });
    } catch (e) {
      setResult(e as Error);
    }
  };

  const open = (r: Saved) => {
    setEditing(r);
    setDef({ ...empty(r.source), ...r.definition });
    setName(r.name);
    setDescription(r.description ?? '');
    setShared(r.shared_roles);
    setResult(null);
  };

  const exportFile = async (format: 'xlsx' | 'csv', reportId?: string) => {
    try {
      await download(reportId ? { reportId } : { definition: clean(def) }, format);
    } catch (e) {
      setResult(e as Error);
    }
  };

  const toggle = (list: string[], k: string) => (list.includes(k) ? list.filter((x) => x !== k) : [...list, k]);
  const head = (
    <PageHead icon="chart" title={t('Reportes armables')}>
      {t('Elige de dónde salen los datos, qué columnas, filtros y totales. Guárdalo con nombre, compártelo con un rol y bájalo a Excel.')}
    </PageHead>
  );
  if (!can('report.run')) return <div>{head}<Notice kind="warn">{t('Tu rol no tiene acceso a reportes.')}</Notice></div>;

  return (
    <div>
      {head}
      <ResultNotice result={result} />

      <div className="card">
        <h2>{t('Reportes guardados')}</h2>
        {saved.data && (
          <DataTable rows={saved.data.map((r) => ({ ...r, fuente: meta.data?.sources.find((s) => s.key === r.source)?.label ?? r.source, compartido: r.shared_roles.join(', ') }))}
            name="reportes" columns={['name', 'fuente', 'author', 'compartido']}
            actions={(r) => (
              <div className="row" style={{ flexWrap: 'nowrap' }}>
                <button className="secondary" onClick={() => open(r as unknown as Saved)}>{t('Abrir')}</button>
                <button className="secondary" onClick={() => exportFile('xlsx', String(r.id))}>{t('Excel')}</button>
                <button className="secondary" onClick={() => exportFile('csv', String(r.id))}>{t('CSV')}</button>
                {(r.mine as boolean || can('*')) && (
                  <button className="secondary" onClick={async () => {
                    const why = window.prompt(t('¿Por qué se archiva?'), t('Ya no se usa'));
                    if (!why) return;
                    try {
                      setResult(await command('report.archive', { id: r.id, reason: why }));
                      await saved.reload();
                    } catch (e) {
                      setResult(e as Error);
                    }
                  }}>{t('Archivar')}</button>
                )}
              </div>
            )} />
        )}
      </div>

      {designer && meta.data && (
        <div className="card">
          <h2>{editing ? t('Editar: {name}', { name: editing.name }) : t('Nuevo reporte')}</h2>
          <div className="row">
            <div>
              <label htmlFor="rsrc">{t('Fuente de datos')}</label>
              <select id="rsrc" value={def.source} onChange={(e) => (setDef(empty(e.target.value)), setEditing(null))}>
                {meta.data.sources.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
              {source && <small className="muted">{source.description}</small>}
            </div>
            <div><label htmlFor="rcf">{t('Buscar columna')}</label><input id="rcf" value={colFilter} onChange={(e) => setColFilter(e.target.value)} /></div>
          </div>

          <h3>{t('Columnas')} {grouped && <span className="muted small">{t('(al agrupar se muestran las columnas de agrupación y los totales)')}</span>}</h3>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            {source?.columns.filter((c) => c.label.toLowerCase().includes(colFilter.toLowerCase())).map((c) => (
              <label key={c.key} style={{ flex: '0 1 220px', fontWeight: 'normal' }}>
                <input type="checkbox" style={{ width: 'auto', minHeight: 0 }} checked={def.columns.includes(c.key)}
                  onChange={() => setDef({ ...def, columns: toggle(def.columns, c.key) })} /> {c.label}
                {c.key.startsWith('cf.') && <span className="badge info">{t('propio')}</span>}
              </label>
            ))}
          </div>

          <h3>{t('Filtros')}</h3>
          {def.filters.map((f, n) => {
            const col = source?.columns.find((c) => c.key === f.column);
            const inputType = col?.type === 'number' ? 'number' : col?.type === 'date' || col?.type === 'datetime' ? 'date' : 'text';
            const setF = (patch: Partial<Filter>) => setDef({ ...def, filters: def.filters.map((x, i) => (i === n ? { ...x, ...patch } : x)) });
            return (
              <div className="row" key={n}>
                <div><label htmlFor={`fc${n}`}>{t('Columna')}</label>
                  <select id={`fc${n}`} value={f.column} onChange={(e) => setF({ column: e.target.value })}>
                    {source?.columns.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                  </select></div>
                <div><label htmlFor={`fo${n}`}>{t('Condición')}</label>
                  <select id={`fo${n}`} value={f.op} onChange={(e) => setF({ op: e.target.value })}>
                    {meta.data!.operators.map((o) => <option key={o.op} value={o.op}>{o.label}</option>)}
                  </select></div>
                {f.op !== 'empty' && f.op !== 'not_empty' && (
                  <div><label htmlFor={`fv${n}`}>{f.op === 'in' ? t('Valores (separa con |)') : t('Valor')}</label>
                    <input id={`fv${n}`} type={f.op === 'in' ? 'text' : inputType} value={f.value ?? ''} onChange={(e) => setF({ value: e.target.value })} /></div>
                )}
                {f.op === 'between' && (
                  <div><label htmlFor={`fw${n}`}>y</label><input id={`fw${n}`} type={inputType} value={f.value2 ?? ''} onChange={(e) => setF({ value2: e.target.value })} /></div>
                )}
                <button className="secondary" style={{ flex: '0 0 auto' }} onClick={() => setDef({ ...def, filters: def.filters.filter((_, i) => i !== n) })}>{t('Quitar')}</button>
              </div>
            );
          })}
          <button className="secondary" onClick={() => setDef({ ...def, filters: [...def.filters, { column: source?.columns[0]?.key ?? '', op: 'eq', value: '' }] })}>{t('Agregar filtro')}</button>

          <h3>{t('Agrupar y totalizar (opcional)')}</h3>
          <div className="row">
            <div><label htmlFor="rgb">{t('Agrupar por')}</label>
              <select id="rgb" value="" onChange={(e) => e.target.value && setDef({ ...def, groupBy: toggle(def.groupBy, e.target.value) })}>
                <option value="">{t('Elegir…')}</option>
                {source?.columns.filter((c) => !def.groupBy.includes(c.key)).map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
              <div>{def.groupBy.map((k) => <button key={k} className="secondary small" onClick={() => setDef({ ...def, groupBy: toggle(def.groupBy, k) })}>{colLabel.get(k) ?? k} ✕</button>)}</div>
            </div>
            <div><label htmlFor="ragg">{t('Agregar total')}</label>
              <select id="ragg" value="" onChange={(e) => {
                const [fn, column] = e.target.value.split('|');
                if (fn && column) setDef({ ...def, aggregates: [...def.aggregates, { fn, column }] });
              }}>
                <option value="">{t('Elegir…')}</option>
                {source?.columns.flatMap((c) => (c.type === 'number' ? ['sum', 'avg', 'min', 'max', 'count'] : ['count']).map((fn) => (
                  <option key={`${fn}|${c.key}`} value={`${fn}|${c.key}`}>{t('{calculo} de {columna}', { calculo: t(AGG_LABEL[fn] ?? ''), columna: c.label })}</option>
                )))}
              </select>
              <div>{def.aggregates.map((a, i) => <button key={i} className="secondary small" onClick={() => setDef({ ...def, aggregates: def.aggregates.filter((_, j) => j !== i) })}>{t('{calculo} de {columna}', { calculo: t(AGG_LABEL[a.fn] ?? ''), columna: colLabel.get(a.column) ?? a.column })} ✕</button>)}</div>
            </div>
            <div><label htmlFor="rsort">{t('Ordenar por')}</label>
              <select id="rsort" value={def.sort[0]?.column ?? ''} onChange={(e) => setDef({ ...def, sort: e.target.value ? [{ column: e.target.value, dir: def.sort[0]?.dir ?? 'asc' }] : [] })}>
                <option value="">{t('Sin orden')}</option>
                {outCols.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select></div>
            <div><label htmlFor="rdir">{t('Sentido')}</label>
              <select id="rdir" value={def.sort[0]?.dir ?? 'asc'} onChange={(e) => def.sort[0] && setDef({ ...def, sort: [{ ...def.sort[0], dir: e.target.value as 'asc' | 'desc' }] })}>
                <option value="asc">{t('De menor a mayor')}</option><option value="desc">{t('De mayor a menor')}</option>
              </select></div>
          </div>

          <div className="row" style={{ marginTop: 12 }}>
            <button disabled={busy} onClick={run}>{t('Vista previa')}</button>
            <button className="secondary" disabled={busy} onClick={() => exportFile('xlsx')}>{t('Bajar Excel')}</button>
            <button className="secondary" disabled={busy} onClick={() => exportFile('csv')}>{t('Bajar CSV')}</button>
          </div>

          <h3>{t('Guardar y compartir')}</h3>
          <div className="row">
            <div><label htmlFor="rname">{t('Nombre')}</label><input id="rname" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Caducidades próximas por pasillo')} /></div>
            <div><label htmlFor="rdesc">{t('Descripción')}</label><input id="rdesc" value={description} onChange={(e) => setDescription(e.target.value)} /></div>
          </div>
          {roles.data && (
            <div className="row" style={{ alignItems: 'flex-start' }}>
              <span className="muted small" style={{ flex: '0 0 auto' }}>{t('Compartir con:')}</span>
              {roles.data.filter((r) => !r.archived_at).map((r) => (
                <label key={r.code} style={{ flex: '0 1 180px', fontWeight: 'normal' }}>
                  <input type="checkbox" style={{ width: 'auto', minHeight: 0 }} checked={shared.includes(r.code)} onChange={() => setShared(toggle(shared, r.code))} /> {r.name}
                </label>
              ))}
            </div>
          )}
          <div className="row" style={{ marginTop: 8 }}>
            <button disabled={!name} onClick={() => save(false)}>{editing ? t('Guardar cambios') : t('Guardar')}</button>
            {editing && <button className="secondary" disabled={!name} onClick={() => save(true)}>{t('Guardar como nuevo')}</button>}
            {editing && <button className="secondary" onClick={() => (setEditing(null), setDef(empty(def.source)), setName(''), setDescription(''), setShared([]))}>{t('Empezar otro')}</button>}
          </div>
        </div>
      )}

      {!designer && editing && <button onClick={run}>{t('Ver {name}', { name: editing.name })}</button>}

      {preview && (
        <div className="card">
          <h2>{t('Vista previa')}</h2>
          {preview.truncated && <Notice kind="warn">{t('Se muestran las primeras {limit} filas. El archivo de Excel trae hasta el tope configurado; agrega filtros si necesitas menos.', { limit: preview.limit })}</Notice>}
          <DataTable name="reporte" rows={preview.rows.map((r) => Object.fromEntries(preview.columns.map((c) => [c.label, r[c.key]])))} columns={preview.columns.map((c) => c.label)} />
        </div>
      )}
    </div>
  );
}
