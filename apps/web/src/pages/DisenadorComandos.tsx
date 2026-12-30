// Comandos desde pantalla (Diseñador → Comandos compuestos y Textos de comandos).
//
// Una macro encadena comandos que ya existen: cada dato es fijo, un parámetro
// que se pide al correrla o algo que regresó un paso anterior. No hay
// fórmulas ni código: el servidor (macro.validate) revisa cada paso y no
// deja meter comandos que borran, piden aprobación o son de administración.
// Los textos cambian solo lo que se lee (etiqueta, descripción y ayuda).
import { useCallback, useEffect, useState } from 'react';
import { command, query, type CommandResult } from '../lib/api';
import { useSession } from '../lib/session';
import { Notice, ResultNotice } from '../components/ui';
import type { CatalogCommand, FlowCatalog, FlowProblem } from '../lib/flowDraft';
import { t } from '../lib/i18n';

type Source = 'fijo' | 'param' | 'paso';
interface MacroInput { field: string; source: Source; value: string; paso: number; campo: string }
interface MacroStepDraft { command: string; inputs: MacroInput[] }
interface MacroParam { name: string; label: string; type: 'string' | 'number' | 'boolean'; required: boolean }
interface MacroDraft { code: string; title: string; description: string; params: MacroParam[]; steps: MacroStepDraft[] }
interface MacroRow { code: string; publicada: number | null; borrador: number | null; permisos: string[]; definicion: { title: string; description: string; params: MacroParam[]; steps: { command: string; input: Record<string, unknown> }[] } }

const emptyDraft = (): MacroDraft => ({ code: '', title: '', description: '', params: [], steps: [{ command: '', inputs: [] }] });

/** Del formulario a la definición que valida el servidor. */
function toDefinition(d: MacroDraft) {
  return {
    title: d.title, description: d.description, params: d.params,
    steps: d.steps.map((s) => ({
      command: s.command,
      input: Object.fromEntries(s.inputs.filter((x) => x.field).map((x) => [x.field,
        x.source === 'param' ? { param: x.value } : x.source === 'paso' ? { paso: x.paso, campo: x.campo }
          : x.value === 'true' || x.value === 'false' ? x.value === 'true' : x.value.trim() !== '' && Number.isFinite(Number(x.value)) ? Number(x.value) : x.value])),
    })),
  };
}

/** De una definición guardada al formulario. */
function fromDefinition(code: string, def: MacroRow['definicion']): MacroDraft {
  return {
    code, title: def.title, description: def.description, params: def.params,
    steps: def.steps.map((s) => ({
      command: s.command,
      inputs: Object.entries(s.input).map(([field, v]) => {
        if (v && typeof v === 'object' && 'param' in v) return { field, source: 'param' as const, value: String((v as { param: string }).param), paso: 1, campo: '' };
        if (v && typeof v === 'object' && 'paso' in v) { const r = v as { paso: number; campo: string }; return { field, source: 'paso' as const, value: '', paso: r.paso, campo: r.campo }; }
        return { field, source: 'fijo' as const, value: String(v), paso: 1, campo: '' };
      }),
    })),
  };
}

export function Macros() {
  const { can, warehouse } = useSession();
  const [catalog, setCatalog] = useState<CatalogCommand[]>([]);
  const [rows, setRows] = useState<MacroRow[]>([]);
  const [draft, setDraft] = useState<MacroDraft>(emptyDraft());
  const [problems, setProblems] = useState<FlowProblem[] | null>(null);
  const [permisos, setPermisos] = useState<string[]>([]);
  const [params, setParams] = useState<Record<string, string>>({});
  const [out, setOut] = useState<CommandResult | Error | null>(null);
  const load = useCallback(async () => setRows(await query<MacroRow[]>('view.macros', {})), []);
  useEffect(() => {
    void load().catch(() => undefined);
    // Solo comandos que se pueden encadenar: sin aprobación ni borrado.
    void query<FlowCatalog>('view.flow_catalog', {}).then((c) => setCatalog(c.commands.filter((x) => !x.approval && !x.destructive))).catch(() => undefined);
  }, [load]);

  const setStep = (i: number, s: MacroStepDraft) => setDraft({ ...draft, steps: draft.steps.map((x, k) => (k === i ? s : x)) });
  const exec = async (name: string, input: Record<string, unknown>, dryRun = false) => {
    try {
      const r = await command<{ ok?: boolean; problemas?: FlowProblem[]; permisos?: string[] }>(name, input, { dryRun });
      setOut(r);
      if (r.status === 'done' && r.result?.problemas) { setProblems(r.result.problemas); setPermisos(r.result.permisos ?? []); }
      await load();
    } catch (e) {
      setOut(e as Error);
      const details = (e as { details?: { problemas?: FlowProblem[] } }).details;
      if (details?.problemas) setProblems(details.problemas);
    }
  };
  const row = rows.find((r) => r.code === draft.code);
  const typedParams = () => Object.fromEntries(draft.params.map((p) => [p.name, p.type === 'number' ? Number(params[p.name]) : p.type === 'boolean' ? params[p.name] === 'true' : params[p.name] ?? '']));

  return (
    <div>
      <div className="card">
        <h2>{t('Comandos compuestos (macros)')}</h2>
        <p className="muted small">
          {t('Encadena comandos que ya existen, en orden y en una sola operación: si un paso falla, no queda nada a medias. No hay fórmulas ni código; para lógica nueva hace falta programar (ver el manual técnico).')}
        </p>
        <div className="row">
          <div><label htmlFor="mc-open">{t('Abrir una macro')}</label>
            <select id="mc-open" value={row ? draft.code : ''} onChange={(e) => { const r = rows.find((x) => x.code === e.target.value); setDraft(r ? fromDefinition(r.code, r.definicion) : emptyDraft()); setProblems(null); }}>
              <option value="">{t('Nueva…')}</option>
              {rows.map((r) => <option key={r.code} value={r.code}>{r.code}{r.publicada ? ` ${t('(v{publicada} publicada)', { publicada: r.publicada })}` : ` ${t('(borrador)')}`}</option>)}
            </select></div>
          <div><label htmlFor="mc-code">{t('Código')}</label><input id="mc-code" value={draft.code} placeholder={t('recibir_y_acomodar')} onChange={(e) => setDraft({ ...draft, code: e.target.value.toLowerCase() })} /></div>
          <div><label htmlFor="mc-title">{t('Nombre')}</label><input id="mc-title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></div>
        </div>
        <div><label htmlFor="mc-desc">{t('Para qué sirve')}</label><input id="mc-desc" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></div>
      </div>

      <div className="card">
        <h2>{t('Datos que pide al correr')}</h2>
        {draft.params.map((p, i) => (
          <div className="row" key={i}>
            <div><label htmlFor={`mp-n${i}`}>{t('Nombre')}</label><input id={`mp-n${i}`} value={p.name} onChange={(e) => setDraft({ ...draft, params: draft.params.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)) })} /></div>
            <div><label htmlFor={`mp-l${i}`}>{t('Texto')}</label><input id={`mp-l${i}`} value={p.label} onChange={(e) => setDraft({ ...draft, params: draft.params.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)) })} /></div>
            <div><label htmlFor={`mp-t${i}`}>{t('Tipo')}</label>
              <select id={`mp-t${i}`} value={p.type} onChange={(e) => setDraft({ ...draft, params: draft.params.map((x, k) => (k === i ? { ...x, type: e.target.value as MacroParam['type'] } : x)) })}>
                <option value="string">{t('Texto')}</option><option value="number">{t('Número', undefined, 'tipo de dato')}</option><option value="boolean">{t('Sí o no')}</option>
              </select></div>
            <div style={{ flex: '0 0 auto' }}><button className="secondary" aria-label={t('Quitar el dato {label}', { label: p.label || i + 1 })} onClick={() => setDraft({ ...draft, params: draft.params.filter((_, k) => k !== i) })}>{t('Quitar')}</button></div>
          </div>
        ))}
        <button className="secondary" onClick={() => setDraft({ ...draft, params: [...draft.params, { name: '', label: '', type: 'string', required: true }] })}>{t('Agregar dato')}</button>
      </div>

      <ol style={{ listStyle: 'none', padding: 0 }} aria-label={t('Pasos de la macro')}>
        {draft.steps.map((s, i) => {
          const cmd = catalog.find((c) => c.name === s.command);
          const mine = (problems ?? []).filter((p) => p.indice === i);
          return (
            <li key={i} className="card" style={mine.some((p) => p.nivel === 'error') ? { borderColor: 'var(--err-line)' } : undefined}>
              <h3>{t('Paso {i}', { i: i + 1 })}</h3>
              <div className="row">
                <div><label htmlFor={`ms-c${i}`}>{t('Comando')}</label>
                  <select id={`ms-c${i}`} value={s.command} onChange={(e) => {
                    const c = catalog.find((x) => x.name === e.target.value);
                    setStep(i, { command: e.target.value, inputs: (c?.fields ?? []).filter((f) => f.required).map((f) => ({ field: f.name, source: 'fijo', value: '', paso: 1, campo: '' })) });
                  }}>
                    <option value="">{t('Elige…')}</option>
                    {catalog.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                  </select></div>
                <div style={{ flex: '0 0 auto' }}><button className="secondary" aria-label={t('Quitar el paso {i}', { i: i + 1 })} onClick={() => setDraft({ ...draft, steps: draft.steps.filter((_, k) => k !== i) })}>{t('Quitar paso')}</button></div>
              </div>
              {cmd && <p className="muted small">{cmd.description}</p>}
              {s.inputs.map((x, k) => {
                const setX = (patch: Partial<MacroInput>) => setStep(i, { ...s, inputs: s.inputs.map((y, j) => (j === k ? { ...y, ...patch } : y)) });
                return (
                  <div className="row" key={k}>
                    <div><label htmlFor={`mi-f${i}-${k}`}>{t('Campo')}</label>
                      <select id={`mi-f${i}-${k}`} value={x.field} onChange={(e) => setX({ field: e.target.value })}>
                        <option value="">{t('Elige…')}</option>
                        {cmd?.fields.map((f) => <option key={f.name} value={f.name}>{f.name}{f.required ? ` ${t('(obligatorio)')}` : ''}</option>)}
                      </select></div>
                    <div><label htmlFor={`mi-s${i}-${k}`}>{t('De dónde sale')}</label>
                      <select id={`mi-s${i}-${k}`} value={x.source} onChange={(e) => setX({ source: e.target.value as Source })}>
                        <option value="fijo">{t('Valor fijo')}</option><option value="param">{t('Dato que se pide al correr')}</option>
                        {i > 0 && <option value="paso">{t('Lo que regresó un paso anterior')}</option>}
                      </select></div>
                    {x.source === 'fijo' && <div><label htmlFor={`mi-v${i}-${k}`}>{t('Valor')}</label><input id={`mi-v${i}-${k}`} value={x.value} onChange={(e) => setX({ value: e.target.value })} /></div>}
                    {x.source === 'param' && <div><label htmlFor={`mi-p${i}-${k}`}>{t('Dato')}</label>
                      <select id={`mi-p${i}-${k}`} value={x.value} onChange={(e) => setX({ value: e.target.value })}>
                        <option value="">{t('Elige…')}</option>{draft.params.map((p) => <option key={p.name} value={p.name}>{p.label || p.name}</option>)}
                      </select></div>}
                    {x.source === 'paso' && <>
                      <div><label htmlFor={`mi-n${i}-${k}`}>{t('Paso')}</label><input id={`mi-n${i}-${k}`} type="number" min={1} max={i} value={x.paso} onChange={(e) => setX({ paso: Number(e.target.value) })} /></div>
                      <div><label htmlFor={`mi-c${i}-${k}`}>{t('Campo del resultado')}</label><input id={`mi-c${i}-${k}`} value={x.campo} placeholder={t('lpnCode')} onChange={(e) => setX({ campo: e.target.value })} /></div>
                    </>}
                    <div style={{ flex: '0 0 auto' }}><button className="secondary" aria-label={t('Quitar el campo {field}', { field: x.field || k + 1 })} onClick={() => setStep(i, { ...s, inputs: s.inputs.filter((_, j) => j !== k) })}>{t('Quitar')}</button></div>
                  </div>
                );
              })}
              <button className="secondary" disabled={!cmd} onClick={() => setStep(i, { ...s, inputs: [...s.inputs, { field: '', source: 'fijo', value: '', paso: 1, campo: '' }] })}>{t('Agregar campo')}</button>
              {mine.length > 0 && <ul className="small">{mine.map((p, k) => <li key={k}>{p.nivel === 'error' ? t('Error') : t('Aviso')}: {p.mensaje}</li>)}</ul>}
            </li>
          );
        })}
      </ol>
      <button className="secondary" disabled={draft.steps.length >= 10} onClick={() => setDraft({ ...draft, steps: [...draft.steps, { command: '', inputs: [] }] })}>{t('Agregar paso')}</button>

      <div className="card" style={{ marginTop: 12 }}>
        <h2>{t('Revisar, guardar y correr')}</h2>
        <ResultNotice result={out} />
        {problems && (problems.length
          ? <ul>{problems.filter((p) => p.indice === undefined).map((p, i) => <li key={i}><span className={`badge ${p.nivel === 'error' ? 'err' : 'warn'}`}>{p.nivel}</span> {p.mensaje}</li>)}</ul>
          : <Notice kind="ok">{t('Sin problemas.')}</Notice>)}
        {permisos.length > 0 && <p className="muted small">{t('Quien la corra necesita: {permisos}.', { permisos: permisos.join(', ') })}</p>}
        <div className="row">
          <button className="secondary" disabled={!can('macro.edit')} onClick={() => void exec('macro.validate', { code: draft.code, definicion: toDefinition(draft) })}>{t('Revisar')}</button>
          <button disabled={!can('macro.edit')} onClick={() => void exec('macro.save_draft', { code: draft.code, definicion: toDefinition(draft) })}>{t('Guardar borrador')}</button>
          <button disabled={!can('macro.publish') || !row?.borrador} onClick={() => void exec('macro.publish', { code: draft.code, version: row!.borrador, aceptoAvisos: true })}>
            {row?.borrador ? t('Publicar {version}', { version: `v${row.borrador}` }) : t('Publicar')}
          </button>
        </div>
        {row?.publicada && (
          <>
            <h3>{t('Correr')}</h3>
            <div className="grid">
              {draft.params.map((p) => <div key={p.name}><label htmlFor={`mr-${p.name}`}>{p.label || p.name}</label><input id={`mr-${p.name}`} value={params[p.name] ?? ''} onChange={(e) => setParams({ ...params, [p.name]: e.target.value })} /></div>)}
            </div>
            <div className="row">
              <button className="secondary" disabled={!can('macro.run')} onClick={() => void exec('macro.run', { code: draft.code, warehouseCode: warehouse ?? undefined, params: typedParams() }, true)}>{t('Ensayar (no guarda)')}</button>
              <button disabled={!can('macro.run')} onClick={() => void exec('macro.run', { code: draft.code, warehouseCode: warehouse ?? undefined, params: typedParams() })}>{t('Correr')}</button>
              <button className="secondary" disabled={!can('macro.publish')} onClick={() => void exec('macro.rollback', { code: draft.code, motivo: 'Retirada desde el Diseñador' })}>{t('Retirar')}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function CommandTexts() {
  const { meta, can } = useSession();
  const [texts, setTexts] = useState<{ command: string; version: number; etiqueta?: string; descripcion?: string; ayuda?: string }[]>([]);
  const [selected, setSelected] = useState('');
  const [form, setForm] = useState({ etiqueta: '', descripcion: '', ayuda: '' });
  const [out, setOut] = useState<CommandResult | Error | null>(null);
  const load = useCallback(async () => setTexts(await query('view.command_texts', {})), []);
  useEffect(() => void load().catch(() => undefined), [load]);
  const current = texts.find((x) => x.command === selected);
  const original = meta?.commands.find((c) => c.name === selected);
  useEffect(() => setForm({ etiqueta: current?.etiqueta ?? '', descripcion: current?.descripcion ?? '', ayuda: current?.ayuda ?? '' }), [selected, current]);
  const run = async (name: string, input: Record<string, unknown>) => {
    try {
      setOut(await command(name, input));
      await load();
    } catch (e) {
      setOut(e as Error);
    }
  };
  return (
    <div className="card">
      <h2>{t('Textos de comandos')}</h2>
      <p className="muted small">
        {t('Cambia cómo se llama y cómo se explica un comando en la app (solo texto, sin HTML ni enlaces). Lo que hace el comando no cambia. Los permisos de cada comando por rol se cambian en Roles y permisos.')}
      </p>
      <div className="row">
        <div><label htmlFor="ct-cmd">{t('Comando')}</label>
          <select id="ct-cmd" value={selected} onChange={(e) => setSelected(e.target.value)}>
            <option value="">{t('Elige…')}</option>
            {(meta?.commands ?? []).map((c) => <option key={c.name} value={c.name}>{c.name}{texts.some((x) => x.command === c.name) ? ` ${t('(con textos propios)')}` : ''}</option>)}
          </select></div>
      </div>
      {original && <p className="muted small">{t('De fábrica: {description}', { description: original.description })}</p>}
      {selected && (
        <>
          <div className="row">
            <div><label htmlFor="ct-label">{t('Etiqueta', undefined, 'campo')}</label><input id="ct-label" maxLength={60} value={form.etiqueta} onChange={(e) => setForm({ ...form, etiqueta: e.target.value })} /></div>
          </div>
          <div><label htmlFor="ct-desc">{t('Descripción')}</label><input id="ct-desc" maxLength={300} value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} /></div>
          <div><label htmlFor="ct-help">{t('Ayuda')}</label><textarea id="ct-help" maxLength={500} rows={3} value={form.ayuda} onChange={(e) => setForm({ ...form, ayuda: e.target.value })} /></div>
          <ResultNotice result={out} />
          <div className="row" style={{ marginTop: 8 }}>
            <button disabled={!can('command_text.publish')} onClick={() => void run('command_text.publish', {
              command: selected, texto: Object.fromEntries(Object.entries(form).filter(([, v]) => v.trim() !== '')),
            })}>{t('Publicar textos')}</button>
            {current && <button className="secondary" disabled={!can('command_text.publish')} onClick={() => void run('command_text.rollback', { command: selected, motivo: 'Volver a los textos de fábrica' })}>{t('Volver a los de fábrica')}</button>}
          </div>
        </>
      )}
    </div>
  );
}
