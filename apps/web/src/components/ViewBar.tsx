// Vistas personalizadas de una tabla: qué columnas se ven y en qué orden,
// filtros por columna, búsqueda y orden, guardadas con nombre en el servidor.
//
// useTableView lo usa DataTable (components/ui.tsx). Da el estado vigente de
// la tabla y la barra con los botones. Al entrar se abre la vista
// predeterminada de la persona, o la de su rol, o la tabla como viene.
import { useMemo, useState, type ReactNode } from 'react';
import { ApiError, query } from '../lib/api';
import { useSession } from '../lib/session';
import { EMPTY_VIEW, archiveView, saveView, useViewPrefs, type SavedView, type ViewConfig } from '../lib/viewPrefs';
import { t } from '../lib/i18n';
import { nombreColumna } from '../lib/palabras';

/** Llave válida para guardar vistas (igual que en el servidor). */
const KEY_RE = /^[a-z0-9][a-z0-9_.:-]{0,79}$/;
export const isViewKey = (k: string | undefined | null): k is string => !!k && KEY_RE.test(k);

/** Nombre de columna legible: from_location → from location. */
const label = nombreColumna;

export interface TableView {
  /** Búsqueda general y orden (los mismos nombres que usaba DataTable). */
  filter: string;
  setFilter: (v: string) => void;
  sort: ViewConfig['sort'];
  setSort: (s: ViewConfig['sort']) => void;
  /** Columnas a mostrar, ya en el orden de la vista. */
  visible: string[];
  /** Filtros por columna (texto que debe contener). */
  colFilters: Record<string, string>;
  setColFilter: (col: string, v: string) => void;
  showFilters: boolean;
  /** Barra de vistas para poner arriba de la tabla (null si la tabla no guarda vistas). */
  bar: ReactNode;
}

export function useTableView(viewKey: string | null, baseCols: string[]): TableView {
  const { me, can } = useSession();
  const userId = me?.user?.id ?? null;
  const prefs = useViewPrefs(!!viewKey);
  // undefined = todavía no se elige: se usa la predeterminada.
  const [chosenId, setChosenId] = useState<string | null | undefined>(undefined);
  // Cambios sin guardar sobre la vista elegida.
  const [edits, setEdits] = useState<ViewConfig | null>(null);
  const [panel, setPanel] = useState<'none' | 'columns' | 'save'>('none');
  const [showFilters, setShowFilters] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [form, setForm] = useState({ name: '', isDefault: false, roleCode: '' });
  const [roles, setRoles] = useState<{ code: string; name: string }[] | null>(null);

  const views = useMemo(() => (viewKey && prefs ? prefs.views.filter((v) => v.viewKey === viewKey) : []), [prefs, viewKey]);
  const activeId = chosenId === undefined ? (viewKey ? prefs?.defaults[viewKey] ?? null : null) : chosenId;
  const active: SavedView | undefined = views.find((v) => v.id === activeId);
  const cfg: ViewConfig = edits ?? (active ? { ...EMPTY_VIEW, ...active.config } : EMPTY_VIEW);

  // Columnas en el orden guardado; las nuevas (que la vista no conocía) van al final.
  const ordered = useMemo(() => [...cfg.order.filter((c) => baseCols.includes(c)), ...baseCols.filter((c) => !cfg.order.includes(c))], [cfg.order, baseCols]);
  const visibleCols = ordered.filter((c) => !cfg.hidden.includes(c));
  const visible = visibleCols.length ? visibleCols : baseCols;

  const change = (patch: Partial<ViewConfig>) => setEdits({ ...cfg, ...patch });
  const move = (col: string, delta: -1 | 1) => {
    const list = [...ordered];
    const i = list.indexOf(col);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j]!, list[i]!];
    change({ order: list });
  };
  const toggleHidden = (col: string) => change({ hidden: cfg.hidden.includes(col) ? cfg.hidden.filter((c) => c !== col) : [...cfg.hidden, col] });

  const fail = (e: unknown) => setMsg({ kind: 'err', text: e instanceof ApiError || e instanceof Error ? e.message : t('No se pudo guardar.') });

  /** Guarda como vista nueva (personal o del rol elegido). */
  const saveNew = async () => {
    if (!viewKey || !userId) return;
    try {
      const id = await saveView(userId, {
        viewKey, name: form.name.trim(), config: { ...cfg, order: ordered }, isDefault: form.isDefault, roleCode: form.roleCode || undefined,
      });
      setChosenId(id);
      setEdits(null);
      setPanel('none');
      setMsg({ kind: 'ok', text: t('Vista "{name}" guardada.', { name: form.name.trim() }) });
    } catch (e) {
      fail(e);
    }
  };
  /** Guarda los cambios sobre la vista abierta. */
  const saveChanges = async () => {
    if (!viewKey || !userId || !active) return;
    try {
      await saveView(userId, { id: active.id, viewKey, name: active.name, config: { ...cfg, order: ordered }, isDefault: active.isDefault });
      setEdits(null);
      setMsg({ kind: 'ok', text: t('Cambios guardados en "{name}".', { name: active.name }) });
    } catch (e) {
      fail(e);
    }
  };
  /** Esta vista se abre al entrar. Una vista del rol se copia como propia (la del rol no se toca). */
  const makeDefault = async (on: boolean) => {
    if (!viewKey || !userId || !active) return;
    try {
      const own = active.scope === 'user' || active.canEdit;
      const id = await saveView(userId, own
        ? { id: active.id, viewKey, name: active.name, config: active.config, isDefault: on }
        : { viewKey, name: active.name, config: active.config, isDefault: on });
      setChosenId(id);
      setMsg({ kind: 'ok', text: on ? t('"{name}" se abrirá al entrar a esta tabla.', { name: active.name }) : t('Al entrar se abrirá la vista de tu rol o la tabla como viene.') });
    } catch (e) {
      fail(e);
    }
  };
  const archive = async () => {
    if (!userId || !active) return;
    if (!window.confirm(t('¿Archivar la vista "{name}"? Deja de aparecer; no se borra.', { name: active.name }))) return;
    try {
      await archiveView(userId, active.id);
      setChosenId(null);
      setEdits(null);
      setMsg({ kind: 'ok', text: t('Vista "{name}" archivada.', { name: active.name }) });
    } catch (e) {
      fail(e);
    }
  };
  const openSave = () => {
    setForm({ name: active && !active.canEdit ? t('{name} (mía)', { name: active.name }) : '', isDefault: false, roleCode: '' });
    setPanel(panel === 'save' ? 'none' : 'save');
    // Administración puede guardar la vista para un rol: se piden los roles una vez.
    if (can('view_pref.role_default') && roles === null) void query<{ code: string; name: string; archived_at: string | null }[]>('view.roles', {})
      .then((r) => setRoles(r.filter((x) => !x.archived_at))).catch(() => setRoles([]));
  };

  const canSave = !!userId && can('me.view_pref');
  const mine = views.filter((v) => v.scope === 'user');
  const ofRole = views.filter((v) => v.scope === 'role');
  const isMyDefault = !!active && active.isDefault && (active.scope === 'user' || active.canEdit);

  const bar = viewKey ? (
    <div className="view-bar" style={{ marginBottom: 8 }}>
      <div className="row" style={{ alignItems: 'center' }}>
        <label style={{ flex: '1 1 220px' }}>
          <span className="small muted">{t('Vista')}</span>{' '}
          <select
            value={activeId ?? ''}
            onChange={(e) => { setChosenId(e.target.value || null); setEdits(null); setMsg(null); }}
            aria-label={t('Vista de la tabla')}
          >
            <option value="">{t('Como viene')}</option>
            {mine.length > 0 && (
              <optgroup label={t('Mis vistas')}>
                {mine.map((v) => <option key={v.id} value={v.id}>{v.name}{v.isDefault ? ` ${t('(al entrar)')}` : ''}</option>)}
              </optgroup>
            )}
            {ofRole.length > 0 && (
              <optgroup label={t('Del rol')}>
                {ofRole.map((v) => <option key={v.id} value={v.id}>{v.name} · {v.roleName ?? v.roleCode}{v.isDefault ? ` ${t('(al entrar)')}` : ''}</option>)}
              </optgroup>
            )}
          </select>
          {edits && <span className="small muted"> · {t('con cambios sin guardar')}</span>}
        </label>
        <div className="actions" style={{ flex: '0 1 auto', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="secondary" aria-expanded={panel === 'columns'} onClick={() => setPanel(panel === 'columns' ? 'none' : 'columns')}>{t('Columnas')}</button>
          <button type="button" className="secondary" aria-pressed={showFilters} onClick={() => setShowFilters(!showFilters)}>{t('Filtros')}</button>
          {canSave && edits && active?.canEdit && <button type="button" onClick={() => void saveChanges()}>{t('Guardar cambios')}</button>}
          {canSave && <button type="button" className="secondary" aria-expanded={panel === 'save'} onClick={openSave}>{t('Guardar como…')}</button>}
          {canSave && active && !isMyDefault && <button type="button" className="secondary" onClick={() => void makeDefault(true)}>{t('Abrir siempre con esta')}</button>}
          {canSave && isMyDefault && <button type="button" className="secondary" onClick={() => void makeDefault(false)}>{t('Quitar como inicial')}</button>}
          {canSave && active?.canEdit && <button type="button" className="secondary" onClick={() => void archive()}>{t('Archivar')}</button>}
          {edits && <button type="button" className="secondary" onClick={() => setEdits(null)}>{t('Descartar cambios')}</button>}
        </div>
      </div>
      {msg && <p className={`notice ${msg.kind}`} role={msg.kind === 'err' ? 'alert' : 'status'}>{msg.text}</p>}
      {panel === 'columns' && (
        <fieldset className="card" style={{ padding: 12 }}>
          <legend>{t('Columnas: marca las que quieres ver y acomódalas')}</legend>
          {ordered.map((c, i) => (
            <div key={c} className="row" style={{ alignItems: 'center', flexWrap: 'nowrap' }}>
              <label style={{ flex: '1 1 auto' }}>
                <input type="checkbox" checked={!cfg.hidden.includes(c)} onChange={() => toggleHidden(c)} /> {label(c)}
              </label>
              <button type="button" className="secondary" style={{ flex: '0 0 auto' }} disabled={i === 0} onClick={() => move(c, -1)} aria-label={t('Subir {label}', { label: label(c) })}>↑</button>
              <button type="button" className="secondary" style={{ flex: '0 0 auto' }} disabled={i === ordered.length - 1} onClick={() => move(c, 1)} aria-label={t('Bajar {label}', { label: label(c) })}>↓</button>
            </div>
          ))}
        </fieldset>
      )}
      {panel === 'save' && (
        <form className="card" style={{ padding: 12 }} onSubmit={(e) => { e.preventDefault(); void saveNew(); }}>
          <div className="row">
            <label>{t('Nombre de la vista')}
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={60} required />
            </label>
            {roles && roles.length > 0 && (
              <label>{t('Para')}
                <select value={form.roleCode} onChange={(e) => setForm({ ...form, roleCode: e.target.value })}>
                  <option value="">{t('Solo yo')}</option>
                  {roles.map((r) => <option key={r.code} value={r.code}>{t('Todo el rol {name}', { name: r.name })}</option>)}
                </select>
              </label>
            )}
          </div>
          <label>
            <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} />{' '}
            {form.roleCode ? t('Que sea la que se abre para el rol (cada quien puede cambiarla para sí)') : t('Abrir siempre con esta vista')}
          </label>
          <div className="row">
            <button type="submit" disabled={!form.name.trim()}>{t('Guardar vista')}</button>
            <button type="button" className="secondary" onClick={() => setPanel('none')}>{t('Cancelar')}</button>
          </div>
        </form>
      )}
    </div>
  ) : null;

  return {
    filter: cfg.search,
    setFilter: (v) => change({ search: v }),
    sort: cfg.sort,
    setSort: (s) => change({ sort: s }),
    visible,
    colFilters: cfg.filters,
    setColFilter: (col, v) => {
      const filters = { ...cfg.filters };
      if (v) filters[col] = v;
      else delete filters[col];
      change({ filters });
    },
    showFilters: showFilters || Object.keys(cfg.filters).length > 0,
    bar,
  };
}
