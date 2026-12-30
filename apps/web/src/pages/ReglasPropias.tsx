// Reglas propias del almacén: lista, editor guiado (formularios, sin JSON),
// plantillas, simulación con resultados, historial de versiones y activar o
// pausar. El JSON se ve y se edita en "modo avanzado". Todo lo valida el
// servidor (rule.create, rule.update, rule.simulate...); aquí solo se arma.
import { useEffect, useMemo, useState } from 'react';
import { command, query, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { DataTable, Kpi, Notice, PageHead, ResultNotice, StatusBadge } from '../components/ui';
import { m, t } from '../lib/i18n';
import { Trans } from '../components/Trans';

// ---------- Tipos del catálogo (view.rule_catalog) ----------
interface Hook { name: string; label: string; description: string; kind: string; commands: string[]; actions: string[] }
interface Field { key: string; label: string; type: string; hooks: string[]; ops: string[] }
interface Dynamic { prefix: string; label: string; hooks: string[]; ops: string[] }
interface TemplateParam { key: string; label: string; type: 'string' | 'number' | 'list'; default: string | number | string[] }
interface Template { id: string; name: string; description: string; niche: string; hook: string; params: TemplateParam[] }
interface Catalog {
  hooks: Hook[]; fields: Field[]; dynamic: Dynamic[]; ops: Record<string, string>; actions: Record<string, string>;
  templates: Template[]; statuses: Record<string, string>;
}

// ---------- Editor guiado ----------
// El editor arma condiciones en un solo nivel ("todas" o "cualquiera"). Lo más
// complejo (grupos anidados) se escribe en modo avanzado.
interface Cond { field: string; op: string; value: string; value2: string }
interface Act { action: string; message: string; field: string; label: string; mustMatch: string; value: string; zones: string; levels: string; kinds: string; aisles: string; codes: string }
interface Draft {
  code: string; name: string; description: string; hook: string; priority: string; onError: 'ignore' | 'block';
  scopeKind: string; scopeCode: string; scopeWarehouse: string; match: 'all' | 'any'; conds: Cond[]; acts: Act[];
}

const emptyAct = (action = 'block'): Act => ({ action, message: '', field: 'data.', label: '', mustMatch: '', value: '', zones: '', levels: '', kinds: '', aisles: '', codes: '' });
const emptyDraft = (hook = 'location.validate'): Draft => ({
  code: '', name: '', description: '', hook, priority: '100', onError: 'ignore', scopeKind: 'org', scopeCode: '', scopeWarehouse: '',
  match: 'all', conds: [{ field: 'item.sku', op: 'eq', value: '', value2: '' }], acts: [emptyAct()],
});

const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);
const NO_VALUE = ['exists', 'not_exists', 'empty', 'not_empty'];
const LIST_VALUE = ['in', 'not_in', 'intersects', 'not_intersects'];

/** Convierte el texto del formulario al tipo del campo. */
function typed(type: string, v: string): string | number | boolean {
  if (type === 'number') return Number(v);
  if (type === 'boolean') return v === 'true';
  if (type === 'any') {
    if (v === 'true' || v === 'false') return v === 'true';
    if (v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  }
  return v;
}

/** Del formulario a la definición JSON que guarda el servidor. */
function toDefinition(d: Draft, fieldType: (k: string) => string) {
  const leaves = d.conds.filter((c) => c.field).map((c) => {
    const type = fieldType(c.field);
    if (NO_VALUE.includes(c.op)) return { field: c.field, op: c.op };
    if (LIST_VALUE.includes(c.op)) return { field: c.field, op: c.op, value: list(c.value).map((x) => (type === 'number' ? Number(x) : x)) };
    if (c.op === 'between') return { field: c.field, op: c.op, value: [typed(type, c.value), typed(type, c.value2)] };
    return { field: c.field, op: c.op, value: typed(type, c.value) };
  });
  const when = leaves.length === 0 ? undefined : leaves.length === 1 ? leaves[0] : { [d.match]: leaves };
  const then = d.acts.map((a) => {
    switch (a.action) {
      case 'block': case 'require_approval': case 'warn': return { action: a.action, message: a.message };
      case 'require_field': return { action: a.action, field: a.field, label: a.label, ...(a.mustMatch ? { mustMatch: a.mustMatch } : {}) };
      case 'exclude_locations': case 'prefer_locations': {
        const where: Record<string, string[]> = {};
        for (const k of ['zones', 'levels', 'kinds', 'aisles', 'codes'] as const) if (list(a[k]).length) where[k] = list(a[k]);
        return { action: a.action, where };
      }
      case 'rotation': case 'assign_role': case 'assign_zone': return { action: a.action, value: a.value };
      case 'min_days_left': case 'set_priority': return { action: a.action, value: Number(a.value) };
      default: return { action: a.action };
    }
  });
  return when ? { when, then } : { then };
}

/** De la definición al formulario (si cabe en un solo nivel); si no, null y se usa el modo avanzado. */
function fromDefinition(def: { when?: unknown; then: Record<string, unknown>[] }): Pick<Draft, 'match' | 'conds' | 'acts'> | null {
  const leafOf = (n: Record<string, unknown>): Cond | null => {
    if (!('field' in n)) return null;
    const v = n.value;
    if (Array.isArray(v)) return { field: String(n.field), op: String(n.op), value: n.op === 'between' ? String(v[0]) : v.join(', '), value2: n.op === 'between' ? String(v[1]) : '' };
    return { field: String(n.field), op: String(n.op), value: v === undefined ? '' : String(v), value2: '' };
  };
  let match: 'all' | 'any' = 'all';
  let conds: Cond[] = [];
  const w = def.when as Record<string, unknown> | undefined;
  if (w) {
    if ('all' in w || 'any' in w) {
      match = 'all' in w ? 'all' : 'any';
      const items = (w[match] as Record<string, unknown>[]).map(leafOf);
      if (items.some((x) => !x)) return null;
      conds = items as Cond[];
    } else {
      const one = leafOf(w);
      if (!one) return null;
      conds = [one];
    }
  }
  const acts = def.then.map((a) => {
    const where = (a.where ?? {}) as Record<string, string[]>;
    return {
      ...emptyAct(String(a.action)), message: String(a.message ?? ''), field: String(a.field ?? 'data.'), label: String(a.label ?? ''),
      mustMatch: String(a.mustMatch ?? ''), value: a.value === undefined ? '' : String(a.value),
      zones: (where.zones ?? []).join(', '), levels: (where.levels ?? []).join(', '), kinds: (where.kinds ?? []).join(', '),
      aisles: (where.aisles ?? []).join(', '), codes: (where.codes ?? []).join(', '),
    };
  });
  return { match, conds, acts };
}

const OUTCOME_LABEL: Record<string, string> = {
  pass: m('Pasa'), warn: m('Advierte'), block: m('Bloquea'), require_approval: m('Pide aprobación'), require_field: m('Pide dato'), error: m('Falla'),
  applies: m('Aplica'), no_match: m('No aplica'), changed: m('Cambia'), same: m('Igual'), more_shortage: m('Más faltante'),
};

export function ReglasPropias() {
  const { can } = useSession();
  const catalog = useQuery<Catalog>('view.rule_catalog', {});
  const rules = useQuery('view.rules', {});
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editing, setEditing] = useState<string | null>(null); // código de la regla que se edita (null = nueva)
  const [advanced, setAdvanced] = useState(false);
  const [json, setJson] = useState('');
  const [note, setNote] = useState('');
  const [tpl, setTpl] = useState<{ t: Template; code: string; params: Record<string, string> } | null>(null);
  const [sim, setSim] = useState<{ code?: string; caseText: string; limit: string; out: Record<string, any> | null } | null>(null);
  const [history, setHistory] = useState<Record<string, any> | null>(null);
  const cat = catalog.data;

  const fieldType = (key: string) => cat?.fields.find((f) => f.key === key)?.type ?? 'any';
  const fieldsFor = (hook: string) => cat?.fields.filter((f) => f.hooks.includes(hook)) ?? [];
  const opsFor = (key: string) => cat?.fields.find((f) => f.key === key)?.ops ?? cat?.dynamic.find((d) => key.startsWith(d.prefix))?.ops ?? [];
  const hookOf = (name: string) => cat?.hooks.find((h) => h.name === name);
  const definition = useMemo(() => {
    if (!draft) return null;
    if (advanced) { try { return JSON.parse(json); } catch { return null; } }
    return toDefinition(draft, fieldType);
  }, [draft, advanced, json, cat]);

  // Al pasar a modo avanzado, el JSON parte de lo que dice el formulario.
  useEffect(() => { if (advanced && draft && !json) setJson(JSON.stringify(toDefinition(draft, fieldType), null, 2)); }, [advanced]);

  const run = async <T,>(name: string, input: unknown): Promise<T | null> => {
    try {
      const out = await command<T>(name, input);
      setResult(out);
      await rules.reload();
      return out.status === 'done' ? out.result : null;
    } catch (e) {
      setResult(e as Error);
      return null;
    }
  };

  const scopeInput = (d: Draft) => (d.scopeKind === 'org' ? undefined
    : { kind: d.scopeKind, code: d.scopeCode, ...(d.scopeKind === 'zone' ? { warehouseCode: d.scopeWarehouse } : {}) });

  const save = async () => {
    if (!draft) return;
    if (!definition) { setResult(new Error(t('El JSON no es válido.'))); return; }
    const common = { name: draft.name, description: draft.description || undefined, priority: Number(draft.priority) || 100, onError: draft.onError, scope: scopeInput(draft), definition };
    const out = editing
      ? await run('rule.update', { code: editing, ...common, note: note || undefined })
      : await run('rule.create', { code: draft.code, hook: draft.hook, ...common });
    if (out) { setDraft(null); setEditing(null); setJson(''); setAdvanced(false); }
  };

  const edit = async (code: string) => {
    try {
      const d = await query<Record<string, any>>('view.rule', { code });
      const r = d.rule;
      const form = fromDefinition(r.definition);
      const base: Draft = {
        ...emptyDraft(r.hook), code: r.code, name: r.name, description: r.description ?? '', priority: String(r.priority), onError: r.on_error,
        scopeKind: r.scope_kind, scopeCode: r.scope_kind === 'zone' ? String(r.scope_code ?? '').split('/')[1] ?? '' : r.scope_code ?? '',
        scopeWarehouse: r.scope_kind === 'zone' ? String(r.scope_code ?? '').split('/')[0] ?? '' : '',
      };
      setDraft(form ? { ...base, ...form } : base);
      setAdvanced(!form);
      setJson(form ? '' : JSON.stringify(r.definition, null, 2));
      setEditing(code);
      setNote('');
    } catch (e) {
      setResult(e as Error);
    }
  };

  const simulate = async () => {
    if (!sim) return;
    // El caso se escribe como "campo = valor", una línea por campo. Listas separadas por coma.
    const caseValues: Record<string, unknown> = {};
    for (const line of sim.caseText.split('\n')) {
      const i = line.indexOf('=');
      if (i < 1) continue;
      const key = line.slice(0, i).trim();
      const raw = line.slice(i + 1).trim();
      caseValues[key] = fieldType(key) === 'list' ? list(raw) : typed(fieldType(key), raw);
    }
    const base = sim.code ? { code: sim.code } : { hook: draft?.hook, definition, scope: draft ? scopeInput(draft) : undefined };
    const out = await run<Record<string, any>>('rule.simulate', {
      ...base, ...(Object.keys(caseValues).length ? { case: caseValues } : {}), sample: { limit: Number(sim.limit) || 100 },
    });
    if (out) setSim({ ...sim, out });
  };

  const showHistory = async (code: string) => {
    try { setHistory(await query('view.rule', { code })); } catch (e) { setResult(e as Error); }
  };

  const active = rules.data?.filter((r) => r.status === 'active').length ?? 0;
  const testing = rules.data?.filter((r) => r.status === 'testing').length ?? 0;
  const errors = rules.data?.reduce((s, r) => s + Number(r.errors_7d ?? 0), 0) ?? 0;
  const hook = draft ? hookOf(draft.hook) : undefined;

  return (
    <div>
      <PageHead icon="sliders" title={t('Reglas propias')} actions={can('rule.create') ? (
        <>
          <button onClick={() => { setDraft(emptyDraft()); setEditing(null); setAdvanced(false); setJson(''); setSim(null); }}>{t('Nueva regla')}</button>
        </>
      ) : undefined}>
        {t('Agrega reglas de tu almacén sin programar: qué no puede ir a dónde, cómo acomodar, qué lote sale primero, qué pedir al recibir, surtir, empacar, embarcar o ajustar, y a quién van las tareas. Prueba antes de activar: una regla en prueba solo avisa.')}
      </PageHead>
      <ResultNotice result={result} />
      {catalog.error && <Notice kind="err">{catalog.error.message}</Notice>}

      <div className="grid">
        <Kpi label={t('Activas')} value={active} />
        <Kpi label={t('En prueba')} value={testing} hint={t('Solo avisan lo que harían')} />
        <Kpi label={t('Fallas (7 días)')} value={errors} hint={errors ? t('Revisa el historial de la regla') : t('Sin fallas')} />
      </div>

      {/* ---------- Plantillas ---------- */}
      {cat && can('rule.create') && (
        <div className="card">
          <h2>{t('Plantillas listas para usar')}</h2>
          <div className="row">
            <div>
              <label htmlFor="rg-tpl">{t('Plantilla')}</label>
              <select id="rg-tpl" value={tpl?.t.id ?? ''} onChange={(e) => {
                const plantilla = cat.templates.find((x) => x.id === e.target.value);
                setTpl(plantilla ? { t: plantilla, code: plantilla.id.toUpperCase().replace(/_/g, '-').slice(0, 40), params: Object.fromEntries(plantilla.params.map((p) => [p.key, Array.isArray(p.default) ? p.default.join(', ') : String(p.default)])) } : null);
              }}>
                <option value="">{t('Elige una plantilla…')}</option>
                {cat.templates.map((plantilla) => <option key={plantilla.id} value={plantilla.id}>{plantilla.name} ({plantilla.niche})</option>)}
              </select>
            </div>
          </div>
          {tpl && (
            <>
              <p className="muted">{tpl.t.description} <em>{t('Punto: {label}.', { label: hookOf(tpl.t.hook)?.label })}</em></p>
              <div className="row">
                <div>
                  <label htmlFor="rg-tpl-code">{t('Código de la regla')}</label>
                  <input id="rg-tpl-code" value={tpl.code} onChange={(e) => setTpl({ ...tpl, code: e.target.value })} />
                </div>
                {tpl.t.params.map((p) => (
                  <div key={p.key}>
                    <label htmlFor={`rg-p-${p.key}`}>{p.label}{p.type === 'list' ? ` ${t('(separa con comas)')}` : ''}</label>
                    <input id={`rg-p-${p.key}`} value={tpl.params[p.key] ?? ''} onChange={(e) => setTpl({ ...tpl, params: { ...tpl.params, [p.key]: e.target.value } })} />
                  </div>
                ))}
              </div>
              <button onClick={async () => {
                const params = Object.fromEntries(tpl.t.params.map((p) => [p.key, p.type === 'number' ? Number(tpl.params[p.key]) : p.type === 'list' ? list(tpl.params[p.key] ?? '') : tpl.params[p.key]]));
                if (await run('rule.create_from_template', { template: tpl.t.id, code: tpl.code, params })) setTpl(null);
              }}>{t('Crear como borrador')}</button>
            </>
          )}
        </div>
      )}

      {/* ---------- Editor guiado ---------- */}
      {draft && cat && (
        <div className="card">
          <h2>{editing ? t('Editar {editing}', { editing }) : t('Nueva regla')}</h2>
          <div className="row">
            {!editing && (
              <div>
                <label htmlFor="rg-code">{t('Código')}</label>
                <input id="rg-code" value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value })} placeholder={t('NO-QUIM-ALIM')} />
              </div>
            )}
            <div>
              <label htmlFor="rg-name">{t('Nombre')}</label>
              <input id="rg-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder={t('Nada de químicos sobre alimentos')} />
            </div>
            <div>
              <label htmlFor="rg-hook">{t('Cuándo se revisa')}</label>
              <select id="rg-hook" value={draft.hook} disabled={!!editing} onChange={(e) => setDraft({ ...emptyDraft(e.target.value), code: draft.code, name: draft.name, acts: [emptyAct(hookOf(e.target.value)?.actions[0])] })}>
                {cat.hooks.map((h) => <option key={h.name} value={h.name}>{h.label}</option>)}
              </select>
            </div>
          </div>
          {hook && <p className="muted small">{hook.description}{hook.commands.length ? ` ${t('Comandos: {commands}.', { commands: hook.commands.join(', ') })}` : ''}</p>}
          <div className="row">
            <div>
              <label htmlFor="rg-scope">{t('Aplica a')}</label>
              <select id="rg-scope" value={draft.scopeKind} onChange={(e) => setDraft({ ...draft, scopeKind: e.target.value })}>
                <option value="org">{t('Toda la organización')}</option>
                <option value="warehouse">{t('Un almacén')}</option>
                <option value="owner">{t('Un dueño (cliente 3PL o inquilino)')}</option>
                {hook?.kind !== 'putaway' && hook?.kind !== 'allocation' && <option value="zone">{t('Una zona')}</option>}
              </select>
            </div>
            {draft.scopeKind === 'zone' && (
              <div>
                <label htmlFor="rg-scope-wh">{t('Almacén de la zona')}</label>
                <input id="rg-scope-wh" value={draft.scopeWarehouse} onChange={(e) => setDraft({ ...draft, scopeWarehouse: e.target.value })} />
              </div>
            )}
            {draft.scopeKind !== 'org' && (
              <div>
                <label htmlFor="rg-scope-code">{t('Código')}</label>
                <input id="rg-scope-code" value={draft.scopeCode} onChange={(e) => setDraft({ ...draft, scopeCode: e.target.value })} />
              </div>
            )}
            <div>
              <label htmlFor="rg-prio">{t('Prioridad (1 se revisa primero)')}</label>
              <input id="rg-prio" type="number" min={1} max={9999} value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value })} />
            </div>
            <div>
              <label htmlFor="rg-err">{t('Si la regla falla al revisarse')}</label>
              <select id="rg-err" value={draft.onError} onChange={(e) => setDraft({ ...draft, onError: e.target.value as 'ignore' | 'block' })}>
                <option value="ignore">{t('Ignorarla y seguir (queda registrado)')}</option>
                <option value="block">{t('Detener por seguridad')}</option>
              </select>
            </div>
          </div>

          <label className="small"><input type="checkbox" checked={advanced} onChange={(e) => { setAdvanced(e.target.checked); if (!e.target.checked) setJson(''); }} /> {t('Modo avanzado (JSON)')}</label>

          {advanced ? (
            <div>
              <label htmlFor="rg-json">{t('Definición (JSON). Grupos anidados: { "all": [...] }, { "any": [...] }, { "not": {...} }')}</label>
              <textarea id="rg-json" rows={14} value={json} onChange={(e) => setJson(e.target.value)} />
              {!definition && <Notice kind="warn">{t('El JSON todavía no es válido.')}</Notice>}
            </div>
          ) : (
            <>
              <h3>{t('Si…')}</h3>
              <div className="row">
                <div>
                  <label htmlFor="rg-match">{t('Se cumplen')}</label>
                  <select id="rg-match" value={draft.match} onChange={(e) => setDraft({ ...draft, match: e.target.value as 'all' | 'any' })}>
                    <option value="all">{t('Todas las condiciones')}</option>
                    <option value="any">{t('Cualquiera de las condiciones')}</option>
                  </select>
                </div>
              </div>
              {draft.conds.map((c, i) => {
                const setC = (patch: Partial<Cond>) => setDraft({ ...draft, conds: draft.conds.map((x, k) => (k === i ? { ...x, ...patch } : x)) });
                const known = fieldsFor(draft.hook).some((f) => f.key === c.field);
                const type = fieldType(c.field);
                return (
                  <div className="row" key={i}>
                    <div>
                      <label htmlFor={`rg-f-${i}`}>{t('Campo')}</label>
                      <select id={`rg-f-${i}`} value={known ? c.field : '__custom'} onChange={(e) => {
                        const f = e.target.value === '__custom' ? 'item.attr.' : e.target.value;
                        setC({ field: f, op: (opsFor(f)[0] ?? 'eq'), value: '', value2: '' });
                      }}>
                        {fieldsFor(draft.hook).map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
                        <option value="__custom">{t('Atributo propio o dato del comando…')}</option>
                      </select>
                      {!known && (
                        <input aria-label={t('Campo propio')} value={c.field} onChange={(e) => setC({ field: e.target.value })}
                          placeholder={`${cat.dynamic.filter((d) => d.hooks.includes(draft.hook)).map((d) => `${d.prefix}nombre`).join(' · ')}`} />
                      )}
                    </div>
                    <div>
                      <label htmlFor={`rg-op-${i}`}>{t('Operador', undefined, 'comparación')}</label>
                      <select id={`rg-op-${i}`} value={c.op} onChange={(e) => setC({ op: e.target.value })}>
                        {opsFor(c.field).map((o) => <option key={o} value={o}>{cat.ops[o]}</option>)}
                      </select>
                    </div>
                    {!NO_VALUE.includes(c.op) && (
                      <div>
                        <label htmlFor={`rg-v-${i}`}>{LIST_VALUE.includes(c.op) ? t('Valores (separa con comas)') : c.op === 'between' ? t('Desde') : t('Valor')}</label>
                        {type === 'boolean' ? (
                          <select id={`rg-v-${i}`} value={c.value} onChange={(e) => setC({ value: e.target.value })}>
                            <option value="">{t('Elige…')}</option><option value="true">{t('Sí')}</option><option value="false">{t('No')}</option>
                          </select>
                        ) : (
                          <input id={`rg-v-${i}`} type={type === 'date' ? 'date' : type === 'number' ? 'number' : 'text'} value={c.value} onChange={(e) => setC({ value: e.target.value })} />
                        )}
                      </div>
                    )}
                    {c.op === 'between' && (
                      <div>
                        <label htmlFor={`rg-v2-${i}`}>{t('Hasta')}</label>
                        <input id={`rg-v2-${i}`} type={type === 'date' ? 'date' : 'number'} value={c.value2} onChange={(e) => setC({ value2: e.target.value })} />
                      </div>
                    )}
                    <button className="secondary" style={{ flex: '0 0 auto', alignSelf: 'end' }} onClick={() => setDraft({ ...draft, conds: draft.conds.filter((_, k) => k !== i) })}>{t('Quitar')}</button>
                  </div>
                );
              })}
              <button className="secondary" onClick={() => setDraft({ ...draft, conds: [...draft.conds, { field: fieldsFor(draft.hook)[0]?.key ?? 'item.sku', op: 'eq', value: '', value2: '' }] })}>{t('Agregar condición')}</button>
              <p className="muted small">{t('Sin condiciones, la regla aplica siempre.')}</p>

              <h3>{t('Entonces…')}</h3>
              {draft.acts.map((a, i) => {
                const setA = (patch: Partial<Act>) => setDraft({ ...draft, acts: draft.acts.map((x, k) => (k === i ? { ...x, ...patch } : x)) });
                return (
                  <div className="row" key={i}>
                    <div>
                      <label htmlFor={`rg-a-${i}`}>{t('Acción')}</label>
                      <select id={`rg-a-${i}`} value={a.action} onChange={(e) => setA({ action: e.target.value })}>
                        {(hook?.actions ?? []).map((x) => <option key={x} value={x}>{cat.actions[x]}</option>)}
                      </select>
                    </div>
                    {['block', 'require_approval', 'warn'].includes(a.action) && (
                      <div style={{ flex: '2 1 300px' }}>
                        <label htmlFor={`rg-m-${i}`}>{t('Mensaje (puedes usar {item.sku}, {location.code}…)')}</label>
                        <input id={`rg-m-${i}`} value={a.message} onChange={(e) => setA({ message: e.target.value })} />
                      </div>
                    )}
                    {a.action === 'require_field' && (
                      <>
                        <div><label htmlFor={`rg-rf-${i}`}>{t('Dato (data.nombre o input.nombre)')}</label><input id={`rg-rf-${i}`} value={a.field} onChange={(e) => setA({ field: e.target.value })} /></div>
                        <div><label htmlFor={`rg-rl-${i}`}>{t('Qué se le pide a la persona')}</label><input id={`rg-rl-${i}`} value={a.label} onChange={(e) => setA({ label: e.target.value })} /></div>
                        <div><label htmlFor={`rg-rm-${i}`}>{t('Debe coincidir con (opcional)')}</label><input id={`rg-rm-${i}`} value={a.mustMatch} onChange={(e) => setA({ mustMatch: e.target.value })} placeholder={t('item.codes')} /></div>
                      </>
                    )}
                    {['exclude_locations', 'prefer_locations'].includes(a.action) && (['zones', 'levels', 'kinds', 'aisles', 'codes'] as const).map((k) => (
                      <div key={k}>
                        <label htmlFor={`rg-${k}-${i}`}>{{ zones: t('Zonas'), levels: t('Niveles'), kinds: t('Tipos físicos'), aisles: t('Pasillos'), codes: t('Ubicaciones') }[k]}</label>
                        <input id={`rg-${k}-${i}`} value={a[k]} onChange={(e) => setA({ [k]: e.target.value } as Partial<Act>)} placeholder={t('separa con comas')} />
                      </div>
                    ))}
                    {a.action === 'rotation' && (
                      <div><label htmlFor={`rg-rot-${i}`}>{t('Rotación')}</label>
                        <select id={`rg-rot-${i}`} value={a.value} onChange={(e) => setA({ value: e.target.value })}>
                          <option value="">{t('Elige…')}</option><option value="FEFO">{t('FEFO (caduca primero)')}</option><option value="FIFO">{t('FIFO (entró primero)')}</option><option value="LIFO">{t('LIFO (entró al último)')}</option>
                        </select>
                      </div>
                    )}
                    {['min_days_left', 'set_priority', 'assign_role', 'assign_zone'].includes(a.action) && (
                      <div><label htmlFor={`rg-val-${i}`}>{{ min_days_left: t('Días'), set_priority: t('Prioridad (1 urgente)'), assign_role: t('Rol'), assign_zone: t('Zona de trabajo') }[a.action]}</label>
                        <input id={`rg-val-${i}`} type={['min_days_left', 'set_priority'].includes(a.action) ? 'number' : 'text'} value={a.value} onChange={(e) => setA({ value: e.target.value })} />
                      </div>
                    )}
                    <button className="secondary" style={{ flex: '0 0 auto', alignSelf: 'end' }} disabled={draft.acts.length === 1} onClick={() => setDraft({ ...draft, acts: draft.acts.filter((_, k) => k !== i) })}>{t('Quitar')}</button>
                  </div>
                );
              })}
              <button className="secondary" onClick={() => setDraft({ ...draft, acts: [...draft.acts, emptyAct(hook?.actions[0])] })}>{t('Agregar acción')}</button>
              <details>
                <summary className="small">{t('Ver JSON')}</summary>
                <pre className="small">{JSON.stringify(definition, null, 2)}</pre>
              </details>
            </>
          )}
          {editing && (
            <div className="row">
              <div><label htmlFor="rg-note">{t('Nota del cambio (queda en el historial)')}</label><input id="rg-note" value={note} onChange={(e) => setNote(e.target.value)} /></div>
            </div>
          )}
          <div className="row" style={{ marginTop: 8 }}>
            <button onClick={() => void save()}>{editing ? t('Guardar versión nueva') : t('Guardar como borrador')}</button>
            <button className="secondary" onClick={() => setSim({ caseText: '', limit: '100', out: null })}>{t('Simular sin guardar')}</button>
            <button className="secondary" onClick={() => { setDraft(null); setEditing(null); }}>{t('Cerrar')}</button>
          </div>
        </div>
      )}

      {/* ---------- Simulación ---------- */}
      {sim && (
        <div className="card">
          <h2>{t('Simular {code}', { code: sim.code ?? (draft?.name || t('la regla del editor')) })}</h2>
          <p className="muted small">{t('Se prueba contra datos reales (últimos movimientos o comandos, recepciones, pedidos abiertos o tareas abiertas, según el punto) y, si escribes un caso, contra ese caso. No se guarda nada.')}</p>
          <div className="row">
            <div style={{ flex: '2 1 320px' }}>
              <label htmlFor="rg-case">{t('Caso a mano (opcional): una línea por campo, "campo = valor"')}</label>
              <textarea id="rg-case" rows={4} value={sim.caseText} onChange={(e) => setSim({ ...sim, caseText: e.target.value })}
                placeholder={t('item.classes = QUIM\nlocation.below.classes = ALIM\nlocation.code = A-01-02-01')} />
            </div>
            <div>
              <label htmlFor="rg-lim">{t('Cuántos registros reales revisar')}</label>
              <input id="rg-lim" type="number" min={1} max={500} value={sim.limit} onChange={(e) => setSim({ ...sim, limit: e.target.value })} />
            </div>
          </div>
          <div className="row">
            <button onClick={() => void simulate()}>{t('Simular')}</button>
            <button className="secondary" onClick={() => setSim(null)}>{t('Cerrar')}</button>
          </div>
          {sim.out?.case && (
            <Notice kind={['block', 'require_approval', 'require_field', 'error'].includes(sim.out.case.outcome) ? 'warn' : 'ok'}>
              <Trans t="Caso: <1/>{message}{actions}" partes={[<strong>{t(OUTCOME_LABEL[sim.out.case.outcome] ?? sim.out.case.outcome)}</strong>]} vars={{ message: sim.out.case.message ? ` — ${sim.out.case.message}` : '', actions: sim.out.case.actions?.length ? ` — ${sim.out.case.actions.map((a: { action: string }) => cat?.actions[a.action] ?? a.action).join(', ')}` : '' }} />
            </Notice>
          )}
          {sim.out?.sample && (
            <>
              <p className="muted small">{sim.out.sample.note}</p>
              <div className="grid">
                <Kpi label={t('Revisados')} value={sim.out.sample.evaluated} />
                <Kpi label={t('Afectados')} value={sim.out.sample.affected} />
                <Kpi label={t('Por resultado')} value={Object.entries(sim.out.sample.byOutcome as Record<string, number>).map(([k, v]) => `${t(OUTCOME_LABEL[k] ?? k)}: ${v}`).join(' · ') || '—'} />
              </div>
              {sim.out.sample.byItem.length > 0 && <p className="small">{t('Artículos más afectados: {byItem}', { byItem: sim.out.sample.byItem.map((x: { key: string; count: number }) => `${x.key} (${x.count})`).join(', ') })}</p>}
              {sim.out.sample.byLocation.length > 0 && <p className="small">{t('Ubicaciones más afectadas: {byLocation}', { byLocation: sim.out.sample.byLocation.map((x: { key: string; count: number }) => `${x.key} (${x.count})`).join(', ') })}</p>}
              <DataTable name="simulacion" rows={sim.out.sample.rows} columns={['ref', 'at', 'item', 'location', 'outcome', 'message']} />
            </>
          )}
        </div>
      )}

      {/* ---------- Lista ---------- */}
      <h2>{t('Reglas')}</h2>
      {rules.data && (
        <DataTable name="reglas" rows={rules.data} columns={['code', 'name', 'hook', 'status', 'priority', 'scope_kind', 'scope_code', 'version', 'events_7d', 'errors_7d', 'source']}
          actions={(r) => r.source === 'code' ? <span className="muted small">{t('En código')}</span> : (
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              {can('rule.update') && r.status !== 'archived' && <button className="secondary" onClick={() => void edit(String(r.code))}>{t('Editar')}</button>}
              {can('rule.simulate') && <button className="secondary" onClick={() => setSim({ code: String(r.code), caseText: '', limit: '100', out: null })}>{t('Simular')}</button>}
              <button className="secondary" onClick={() => void showHistory(String(r.code))}>{t('Historial')}</button>
              {can('rule.set_status') && ['draft', 'paused'].includes(String(r.status)) && <button className="secondary" onClick={() => void run('rule.set_status', { code: r.code, status: 'testing' })}>{t('Probar')}</button>}
              {can('rule.set_status') && ['draft', 'testing', 'paused'].includes(String(r.status)) && <button onClick={() => void run('rule.set_status', { code: r.code, status: 'active' })}>{t('Activar')}</button>}
              {can('rule.set_status') && ['active', 'testing'].includes(String(r.status)) && <button className="secondary" onClick={() => void run('rule.set_status', { code: r.code, status: 'paused' })}>{t('Pausar')}</button>}
              {can('rule.set_status') && r.status !== 'archived' && <button className="secondary" onClick={() => void run('rule.set_status', { code: r.code, status: 'archived' })}>{t('Archivar')}</button>}
              {can('rule.set_status') && r.status === 'archived' && <button className="secondary" onClick={() => void run('rule.set_status', { code: r.code, status: 'draft' })}>{t('A borrador')}</button>}
            </div>
          )} />
      )}

      {/* ---------- Historial ---------- */}
      {history && (
        <div className="card">
          <h2>{t('Historial de {code}', { code: history.rule.code })} <StatusBadge value={history.rule.status} /></h2>
          <h3>{t('Versiones')}</h3>
          <DataTable name="versiones" rows={history.versions} columns={['version', 'name', 'priority', 'note', 'reverted_from', 'created_by_name', 'created_at']}
            actions={(v) => v.version !== history.rule.version && can('rule.revert') ? (
              <button className="secondary" onClick={async () => { if (await run('rule.revert', { code: history.rule.code, version: v.version })) await showHistory(history.rule.code); }}>{t('Volver a esta')}</button>
            ) : <span className="muted small">{v.version === history.rule.version ? t('Vigente') : ''}</span>} />
          <h3>{t('Lo que ha hecho')}</h3>
          <DataTable name="eventos" rows={history.events} columns={['created_at', 'rule_version', 'outcome', 'message', 'command_name']} />
          <button className="secondary" onClick={() => setHistory(null)}>{t('Cerrar')}</button>
        </div>
      )}
    </div>
  );
}
