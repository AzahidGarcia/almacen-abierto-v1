// Diseñador de flujos: pestaña "Pistola (RF)" (este archivo) y pestaña
// "Procesos del sistema" (DisenadorProcesos.tsx).
//
// Pistola: ver cada flujo de la pistola como diagrama y cambiarlo
// sin programar (agregar, quitar, reordenar y configurar pasos, elegir el
// comando que llama al final y engancharle reglas propias), con un asistente
// paso a paso para quien no es técnico.
//
// Todo lo valida el servidor (flow.validate) mientras se edita: los problemas
// se señalan en el paso del diagrama. Guardar, publicar y volver atrás pasan
// por flow.save_draft, flow.publish y flow.rollback. La pistola corre lo
// publicado con el mismo motor, así que lo que se dibuja es lo que corre.
//
// Accesible: el diagrama es una lista ordenada; cada paso se mueve con
// arrastrar o con los botones Subir y Bajar, y cada cambio se anuncia.
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ApiError, command, query, type CommandResult } from '../lib/api';
import { useSession } from '../lib/session';
import { announce } from '../lib/announce';
import { Notice, PageHead, ResultNotice, StatusBadge } from '../components/ui';
import {
  conditionChoices, insertStep, moveStep, newStepFor, problemsFor, removeStep,
  type CatalogCommand, type DesignStep, type FlowCatalog, type FlowDefinition, type FlowProblem, type FlowRow, type ValidationResult,
} from '../lib/flowDraft';
import { CommandTexts, Macros } from './DisenadorComandos';
import { ProcessDesigner } from './DisenadorProcesos';
import { useSearchParams } from 'react-router-dom';

const INPUT_LABEL: Record<string, string> = { scan: 'Escanear', number: 'Número', text: 'Texto', date: 'Fecha', choice: 'Elegir' };
const ORIGEN: Record<string, string> = { fabrica: 'de fábrica', organizacion: 'de la organización', almacen: 'del almacén' };

// Estilos del diagrama (en línea para no depender de la hoja global).
const S: Record<string, CSSProperties> = {
  list: { listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 0 },
  node: { border: '2px solid var(--border)', borderRadius: 'var(--radius)', padding: '10px 12px', background: 'var(--surface)' },
  nodeErr: { borderColor: 'var(--err-line)', background: 'var(--err-soft)' },
  nodeWarn: { borderColor: 'var(--warn-line)' },
  terminal: { borderRadius: 999, textAlign: 'center', background: 'var(--soft)' },
  command: { borderStyle: 'double', borderWidth: 4 },
  link: { display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, minHeight: 36 },
  line: { width: 2, height: 18, background: 'var(--border)' },
  branch: { marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 6 },
};

/** Avisa al lector de pantalla y regresa el texto para mostrarlo. */
const say = (t: string) => (announce(t), t);

export function Disenador() {
  // Dos pestañas: lo de la pistola (lo que ya había) y los procesos del sistema.
  // /disenador?vista=procesos abre directo la segunda (enlaces de los manuales).
  const [params, setParams] = useSearchParams();
  const vista: 'rf' | 'procesos' = params.get('vista') === 'procesos' ? 'procesos' : 'rf';
  const setVista = (v: 'rf' | 'procesos') => setParams(v === 'procesos' ? { vista: 'procesos' } : {}, { replace: true });
  const [tab, setTab] = useState<'flujos' | 'macros' | 'textos'>('flujos');
  return (
    <div>
      <PageHead icon="sliders" title="Diseñador de flujos">
        Mira cada flujo de la pistola y cada proceso del sistema como diagrama y cámbialo sin programar. Cada cambio se revisa
        antes de guardarse: si algo rompería el flujo o el proceso, se señala con el motivo.
      </PageHead>
      <div className="row" role="tablist" aria-label="Qué diseñar" style={{ marginBottom: 12 }}>
        {([['rf', 'Pistola (RF)'], ['procesos', 'Procesos del sistema']] as const).map(([k, label]) => (
          <button key={k} id={`dis-tab-${k}`} role="tab" aria-selected={vista === k} aria-controls={`dis-panel-${k}`}
            className={vista === k ? '' : 'secondary'} onClick={() => setVista(k)}>{label}</button>
        ))}
      </div>
      {vista === 'rf' && (
        <div id="dis-panel-rf" role="tabpanel" aria-labelledby="dis-tab-rf">
          <div className="row" role="tablist" aria-label="Qué diseñar en la pistola" style={{ marginBottom: 12 }}>
            {([['flujos', 'Flujos de la pistola'], ['macros', 'Comandos compuestos'], ['textos', 'Textos de comandos']] as const).map(([k, label]) => (
              <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? '' : 'secondary'} onClick={() => setTab(k)}>{label}</button>
            ))}
          </div>
          {tab === 'flujos' && <Flows />}
          {tab === 'macros' && <Macros />}
          {tab === 'textos' && <CommandTexts />}
        </div>
      )}
      {vista === 'procesos' && (
        <div id="dis-panel-procesos" role="tabpanel" aria-labelledby="dis-tab-procesos">
          <ProcessDesigner />
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------
// Flujos
// ---------------------------------------------------------------------

function Flows() {
  const { warehouse, can } = useSession();
  const [level, setLevel] = useState<'org' | 'warehouse'>('org');
  const wh = level === 'warehouse' ? warehouse ?? undefined : undefined;
  const [flows, setFlows] = useState<FlowRow[]>([]);
  const [catalog, setCatalog] = useState<FlowCatalog | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [wizard, setWizard] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const load = useCallback(async () => {
    try {
      setFlows(await query<FlowRow[]>('view.flows', { warehouseCode: wh }));
    } catch (e) {
      setError(e as Error);
    }
  }, [wh]);
  useEffect(() => void load(), [load]);
  useEffect(() => void query<FlowCatalog>('view.flow_catalog', {}).then(setCatalog).catch(setError), []);

  const row = flows.find((f) => f.id === selected) ?? null;
  return (
    <div>
      <div className="card">
        <div className="row">
          <div>
            <label htmlFor="dis-level">Aplicar a</label>
            <select id="dis-level" value={level} onChange={(e) => setLevel(e.target.value as 'org' | 'warehouse')}>
              <option value="org">Toda la organización</option>
              {warehouse && <option value="warehouse">Solo el almacén {warehouse}</option>}
            </select>
          </div>
          <div style={{ flex: '0 0 auto' }}>
            <button onClick={() => setWizard(true)} disabled={!can('flow.edit')}>Asistente paso a paso</button>
          </div>
        </div>
        <p className="muted small">
          Lo publicado para un almacén manda sobre lo de la organización, y lo de la organización sobre lo de fábrica.
          Los cambios que hiciste en Personalizar (variantes) dejan de aplicar al flujo que publiques aquí.
        </p>
      </div>
      {error && <ResultNotice result={error} />}
      {wizard && catalog && (
        <Wizard flows={flows} catalog={catalog} onCancel={() => setWizard(false)}
          onDone={(id) => { setWizard(false); setSelected(id); void load(); }} warehouseCode={wh} />
      )}
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <nav aria-label="Flujos" className="card" style={{ flex: '1 1 240px', maxWidth: 340 }}>
          <h2>Flujos</h2>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 4 }}>
            {flows.map((f) => (
              <li key={f.id}>
                <button type="button" className={f.id === selected ? '' : 'secondary'} aria-pressed={f.id === selected} style={{ width: '100%', justifyContent: 'flex-start', textAlign: 'left' }}
                  onClick={() => setSelected(f.id)}>
                  <span aria-hidden="true">{f.icon}</span> {f.title}{' '}
                  {/* Sin "muted" en el elegido: el gris no se lee sobre el fondo del botón principal. */}
                  <span className={f.id === selected ? 'small' : 'muted small'} style={{ marginLeft: 'auto' }}>
                    {ORIGEN[f.origen]}{f.version ? ` · v${f.version}` : ''}{f.borrador && f.borrador > (f.version ?? 0) ? ` · borrador v${f.borrador}` : ''}{f.oculto ? ' · oculto' : ''}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div style={{ flex: '3 1 480px', minWidth: 0 }}>
          {row && catalog
            ? <FlowEditor key={`${row.id}-${wh ?? 'org'}`} row={row} catalog={catalog} warehouseCode={wh} onSaved={load} />
            : <div className="card"><p className="muted">Elige un flujo de la lista para ver su diagrama, o usa el asistente.</p></div>}
        </div>
      </div>
    </div>
  );
}

/** Valida en el servidor mientras se edita (espera a que la persona deje de escribir). */
function useLiveValidation(flowId: string, def: FlowDefinition, warehouseCode: string | undefined, baseVersion: number, enabled: boolean) {
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [busy, setBusy] = useState(false);
  const key = JSON.stringify(def);
  useEffect(() => {
    // Sin permiso flow.validate la pantalla es de solo lectura: no se revisa en vivo.
    if (!enabled) return;
    const t = setTimeout(async () => {
      setBusy(true);
      try {
        const out = await command<ValidationResult>('flow.validate', { flowId, definicion: JSON.parse(key), warehouseCode, baseVersion });
        if (out.status === 'done') setResult(out.result);
      } catch (e) {
        const problems = (e instanceof ApiError ? (e.details as { problemas?: FlowProblem[] })?.problemas : undefined)
          ?? [{ nivel: 'error' as const, codigo: 'servidor', mensaje: (e as Error).message }];
        setResult({ ok: false, problemas: problems, mermaid: null, pasos: [] });
      } finally {
        setBusy(false);
      }
    }, 500);
    return () => clearTimeout(t);
  }, [flowId, key, warehouseCode, baseVersion, enabled]);
  return { result, busy };
}

function FlowEditor({ row, catalog, warehouseCode, onSaved }: { row: FlowRow; catalog: FlowCatalog; warehouseCode?: string; onSaved: () => Promise<void> }) {
  const { can } = useSession();
  const [def, setDef] = useState<FlowDefinition>(row.definicion);
  const [editing, setEditing] = useState<number | null>(null);
  const [out, setOut] = useState<CommandResult | Error | null>(null);
  const [accept, setAccept] = useState(false);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [view, setView] = useState<'diagrama' | 'historial' | 'ensayo' | 'documentacion'>('diagrama');
  const cardRefs = useRef<(HTMLLIElement | null)[]>([]);
  const canValidate = can('flow.validate');
  const { result, busy } = useLiveValidation(row.id, def, warehouseCode, row.ultima, canValidate);
  const problems = result?.problemas ?? [];
  const errors = problems.filter((p) => p.nivel === 'error');
  const warnings = problems.filter((p) => p.nivel === 'aviso');
  const cmd = catalog.commands.find((c) => c.name === def.command);
  const hasTask = !!row.taskKind;

  const setSteps = (steps: DesignStep[], message?: string) => {
    setDef({ ...def, steps });
    if (message) say(message);
  };
  /** Mueve un paso y deja el foco en él (para seguir moviéndolo con el teclado). */
  const move = (from: number, to: number) => {
    if (to < 0 || to >= def.steps.length) return;
    setSteps(moveStep(def.steps, from, to), `"${def.steps[from]!.label}" ahora es el paso ${to + 1} de ${def.steps.length}.`);
    setTimeout(() => cardRefs.current[to]?.focus(), 0);
  };

  const run = async (name: string, input: Record<string, unknown>) => {
    try {
      const r = await command(name, input);
      setOut(r);
      await onSaved();
      return r;
    } catch (e) {
      setOut(e as Error);
      return null;
    }
  };

  const lastDraft = row.borrador && row.borrador > (row.version ?? 0) ? row.borrador : null;

  return (
    <div>
      <div className="card">
        <h2><span aria-hidden="true">{def.icon}</span> {def.title} <span className="muted small">({row.id} · {ORIGEN[row.origen]}{row.version ? ` · versión ${row.version} publicada` : ''})</span></h2>
        <div className="row">
          <div><label htmlFor="fe-title">Nombre en la pistola</label><input id="fe-title" value={def.title} maxLength={40} onChange={(e) => setDef({ ...def, title: e.target.value })} /></div>
          <div style={{ flex: '0 1 90px' }}><label htmlFor="fe-icon">Ícono</label><input id="fe-icon" value={def.icon ?? ''} maxLength={8} onChange={(e) => setDef({ ...def, icon: e.target.value })} /></div>
          <div>
            <label htmlFor="fe-cmd">Comando que llama al final</label>
            <select id="fe-cmd" value={def.command} onChange={(e) => setDef({ ...def, command: e.target.value })}>
              {catalog.commands.filter((c) => !hasTask || c.takesTask).map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
          </div>
        </div>
        <div className="row">
          <div><label htmlFor="fe-done">Mensaje al terminar (usa {'{campo}'}; lo opcional va entre [ ])</label><input id="fe-done" value={def.done ?? ''} maxLength={160} onChange={(e) => setDef({ ...def, done: e.target.value || undefined })} /></div>
        </div>
        <div className="row">
          <label style={{ flex: '0 0 auto' }}><input type="checkbox" checked={!!def.requireScan} onChange={(e) => setDef({ ...def, requireScan: e.target.checked })} /> Obligar a escanear (no teclear)</label>
          <label style={{ flex: '0 0 auto' }}><input type="checkbox" checked={!!def.oculto} onChange={(e) => setDef({ ...def, oculto: e.target.checked })} /> Ocultar en la pistola</label>
        </div>
        <RulesPicker catalog={catalog} value={def.reglas ?? []} onChange={(reglas) => setDef({ ...def, reglas: reglas.length ? reglas : undefined })} />
        {cmd && <p className="muted small">{cmd.description}</p>}
      </div>

      {!canValidate && <Notice kind="warn">Solo lectura: para revisar y guardar cambios pide el permiso flow.validate y flow.edit (por ejemplo con un rol que tenga flow.*).</Notice>}
      {canValidate && <ProblemsPanel problems={problems} busy={busy} steps={def.steps} onGo={(i) => { setEditing(i); cardRefs.current[i]?.focus(); }}
        onMarkScan={(field, motivo) => setDef({ ...def, escaneosQuitados: [...(def.escaneosQuitados ?? []).filter((x) => x.field !== field), { field, motivo }] })} />}

      <div className="row" role="tablist" aria-label="Vista del flujo" style={{ marginBottom: 8 }}>
        {([['diagrama', 'Diagrama'], ['ensayo', 'Ensayo'], ['historial', 'Versiones'], ['documentacion', 'Documentación']] as const).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={view === k} className={view === k ? '' : 'secondary'} onClick={() => setView(k)}>{label}</button>
        ))}
      </div>

      {view === 'diagrama' && (
        <div className="card">
          <h2>Diagrama</h2>
          <p className="muted small">Arrastra un paso para moverlo, o usa Subir y Bajar. Los rombos del motor se ven como “solo si…”; las líneas punteadas como excepciones.</p>
          <ol style={S.list} aria-label={`Pasos de ${def.title}`}>
            <li><div style={{ ...S.node, ...S.terminal }}>Inicio: toca “{def.title}”{hasTask ? ' y toma la tarea (o llega sola)' : ''}</div></li>
            <Link onAdd={() => { setSteps(insertStep(def.steps, 0, newStepFor(undefined, 'nuevoCampo')), 'Paso nuevo al inicio.'); setEditing(0); }} disabled={!can('flow.edit')} where="al inicio" />
            {def.steps.map((s, i) => {
              const mine = problemsFor(problems, s, i);
              const err = mine.some((p) => p.nivel === 'error');
              const descId = `paso-${i}-problemas`;
              return [
                <li key={`s${i}`} ref={(el) => { cardRefs.current[i] = el; }} tabIndex={-1} aria-describedby={mine.length ? descId : undefined}
                  draggable onDragStart={() => setDragFrom(i)} onDragOver={(e) => e.preventDefault()}
                  onDrop={() => { if (dragFrom !== null) move(dragFrom, i); setDragFrom(null); }}>
                  <div style={{ ...S.node, ...(err ? S.nodeErr : mine.length ? S.nodeWarn : {}) }}>
                    <div className="row" style={{ alignItems: 'center' }}>
                      <div style={{ flex: '1 1 220px' }}>
                        <strong>{i + 1}. {INPUT_LABEL[s.input]}: {s.label}</strong> <span className="muted small">({s.field})</span>
                        <div style={S.branch}>
                          {s.showIf && <span className="badge info">solo si {s.showIf}</span>}
                          {s.optional && <span className="badge">se puede saltar</span>}
                          {s.extra && <span className="badge">detrás de “Más datos”</span>}
                          {s.hidden && <span className="badge">oculto</span>}
                          {s.default !== undefined && <span className="badge">sugerido: {String(s.default)}</span>}
                          {s.prefill && <span className="badge">de la tarea: {s.prefill}</span>}
                          {s.expect && hasTask && <span className="badge warn">si no coincide con {s.expect}: aviso y vuelve a escanear</span>}
                          {s.validation && <span className="badge">con validación</span>}
                        </div>
                      </div>
                      <div style={{ flex: '0 0 auto', display: 'flex', gap: 4, flexWrap: 'wrap' }} role="group" aria-label={`Acciones del paso ${i + 1}`}>
                        <button type="button" className="secondary" disabled={i === 0} aria-label={`Subir paso ${i + 1}: ${s.label}`} onClick={() => move(i, i - 1)}>↑ Subir</button>
                        <button type="button" className="secondary" disabled={i === def.steps.length - 1} aria-label={`Bajar paso ${i + 1}: ${s.label}`} onClick={() => move(i, i + 1)}>↓ Bajar</button>
                        <button type="button" className="secondary" aria-expanded={editing === i} onClick={() => setEditing(editing === i ? null : i)}>Configurar</button>
                        <button type="button" className="secondary" aria-label={`Quitar paso ${i + 1}: ${s.label}`} onClick={() => { setSteps(removeStep(def.steps, i), `Se quitó "${s.label}".`); setEditing(null); }}>Quitar</button>
                      </div>
                    </div>
                    {mine.length > 0 && (
                      <ul id={descId} className="small" style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                        {mine.map((p, k) => <li key={k}>{p.nivel === 'error' ? 'Error' : 'Aviso'}: {p.mensaje}</li>)}
                      </ul>
                    )}
                    {editing === i && <StepForm step={s} index={i} steps={def.steps} cmd={cmd} hasTask={hasTask}
                      onChange={(ns) => setSteps(def.steps.map((x, k) => (k === i ? ns : x)))} />}
                  </div>
                </li>,
                <Link key={`l${i}`} onAdd={() => { setSteps(insertStep(def.steps, i + 1, newStepFor(undefined, 'nuevoCampo')), `Paso nuevo después de "${s.label}".`); setEditing(i + 1); }}
                  disabled={!can('flow.edit')} where={`después del paso ${i + 1}`} />,
              ];
            })}
            <li><div style={{ ...S.node, ...S.command }}>Manda <code>{def.command}</code> · si el servidor rechaza: aviso rojo y se corrige</div></li>
            <li aria-hidden="true"><div style={S.link}><span style={S.line} /></div></li>
            <li><div style={{ ...S.node, ...S.terminal }}>Aviso verde: {def.done || 'Hecho.'}</div></li>
          </ol>
          {result?.mermaid && (
            <details style={{ marginTop: 12 }}>
              <summary>Diagrama en Mermaid (para el manual o para copiar)</summary>
              <pre style={{ whiteSpace: 'pre-wrap', fontSize: '.85em' }}>{result.mermaid}</pre>
            </details>
          )}
          {result && result.pasos.length > 0 && (
            <details style={{ marginTop: 8 }}>
              <summary>Pantallas, escaneos y teclazos por caso (contra el de fábrica)</summary>
              <table>
                <thead><tr><th scope="col">Caso</th><th scope="col">Antes</th><th scope="col">Ahora</th></tr></thead>
                <tbody>
                  {result.pasos.map((p) => (
                    <tr key={p.caso}><td>{p.caso}</td><td>{p.antes.screens} / {p.antes.scans} / {p.antes.keys}</td><td>{p.ahora.screens} / {p.ahora.scans} / {p.ahora.keys}</td></tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
        </div>
      )}

      {view === 'ensayo' && <Rehearsal flowId={row.id} def={def} />}
      {view === 'historial' && <Versions flowId={row.id} warehouseCode={warehouseCode} onDone={async () => { await onSaved(); }} />}
      {view === 'documentacion' && <FlowDocView flowId={row.id} warehouseCode={warehouseCode} />}

      <div className="card">
        <h2>Guardar y publicar</h2>
        <ResultNotice result={out} />
        {warnings.length > 0 && (
          <label><input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} /> Revisé los {warnings.length} avisos y estoy de acuerdo</label>
        )}
        <div className="row">
          <button disabled={!can('flow.edit') || errors.length > 0 || busy}
            onClick={() => void run('flow.save_draft', { flowId: row.id, definicion: def, warehouseCode, baseVersion: row.ultima })}>
            Guardar borrador
          </button>
          <button disabled={!can('flow.publish') || !lastDraft || errors.length > 0}
            onClick={() => void run('flow.publish', { flowId: row.id, version: lastDraft, warehouseCode, aceptoAvisos: accept })}>
            Publicar borrador {lastDraft ? `v${lastDraft}` : ''}
          </button>
          <button className="secondary" onClick={() => { setDef(row.definicion); say('Se descartaron los cambios sin guardar.'); }}>Descartar cambios</button>
        </div>
        <p className="muted small">Guardar no cambia la pistola. Al publicar, la pistola usa esta versión y su documentación se regenera.</p>
      </div>
    </div>
  );
}

/**
 * Conector entre pasos con el botón para agregar uno ahí. El nombre accesible
 * empieza con el texto visible ("Agregar paso ...") para que quien usa control
 * por voz pueda decir lo que ve (WCAG 2.5.3, regla label-content-name-mismatch).
 */
function Link({ onAdd, disabled, where }: { onAdd: () => void; disabled: boolean; where: string }) {
  return (
    <li>
      <div style={S.link}>
        <span style={S.line} aria-hidden="true" />
        <button type="button" className="ghost" disabled={disabled} onClick={onAdd} aria-label={`Agregar paso ${where}`}><span aria-hidden="true">+</span> Agregar paso</button>
        <span style={S.line} aria-hidden="true" />
      </div>
    </li>
  );
}

/** Editor de un paso: campo, etiqueta, tipo, si se puede saltar, valor sugerido, condición y validación. */
function StepForm({ step, index, steps, cmd, hasTask, onChange }: {
  step: DesignStep; index: number; steps: DesignStep[]; cmd?: CatalogCommand; hasTask: boolean; onChange: (s: DesignStep) => void;
}) {
  const id = (k: string) => `sf-${index}-${k}`;
  const set = (patch: Partial<DesignStep>) => onChange({ ...step, ...patch });
  const fields = cmd?.fields.filter((f) => !['warehouseCode', 'taskId'].includes(f.name)) ?? [];
  const num = (v: string) => (v === '' ? undefined : Number(v));
  const v = step.validation ?? {};
  const setV = (patch: Partial<NonNullable<DesignStep['validation']>>) => {
    const next = { ...v, ...patch };
    const clean = Object.fromEntries(Object.entries(next).filter(([, x]) => x !== undefined && x !== ''));
    set({ validation: Object.keys(clean).length ? clean : undefined });
  };
  return (
    <fieldset style={{ marginTop: 10, border: '1px dashed var(--border)', borderRadius: 'var(--radius)', padding: 10 }}>
      <legend>Configurar el paso {index + 1}</legend>
      <div className="row">
        <div>
          <label htmlFor={id('field')}>Campo del comando</label>
          <select id={id('field')} value={step.field} onChange={(e) => {
            const f = fields.find((x) => x.name === e.target.value);
            onChange({ ...newStepFor(f, e.target.value), label: step.label === step.field ? e.target.value : step.label });
          }}>
            {!fields.some((f) => f.name === step.field) && <option value={step.field}>{step.field} (no existe en el comando)</option>}
            {fields.map((f) => <option key={f.name} value={f.name}>{f.name}{f.required ? ' (obligatorio)' : ''}</option>)}
          </select>
        </div>
        <div><label htmlFor={id('label')}>Texto que ve la persona</label><input id={id('label')} value={step.label} maxLength={80} onChange={(e) => set({ label: e.target.value })} /></div>
        <div>
          <label htmlFor={id('input')}>Tipo</label>
          <select id={id('input')} value={step.input} onChange={(e) => set({ input: e.target.value as DesignStep['input'] })}>
            {Object.entries(INPUT_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
      </div>
      <div className="row">
        <div><label htmlFor={id('default')}>Valor sugerido</label><input id={id('default')} value={step.default === undefined ? '' : String(step.default)}
          onChange={(e) => set({ default: e.target.value === '' ? undefined : step.input === 'number' ? Number(e.target.value) : e.target.value })} /></div>
        <div>
          <label htmlFor={id('cond')}>¿Cuándo se pregunta?</label>
          <select id={id('cond')} value={step.showIf ?? ''} onChange={(e) => set({ showIf: e.target.value || undefined, ...(e.target.value ? { optional: true } : {}) })}>
            {!conditionChoices(steps, index, hasTask).some((c) => c.value === (step.showIf ?? '')) && <option value={step.showIf}>{step.showIf}</option>}
            {conditionChoices(steps, index, hasTask).map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
        {hasTask && (
          <div>
            <label htmlFor={id('task')}>Dato de la tarea</label>
            <select id={id('task')} value={step.expect ? `e:${step.expect}` : step.prefill ? `p:${step.prefill}` : ''}
              onChange={(e) => { const [k, f] = e.target.value.split(':'); set({ expect: k === 'e' ? f : undefined, prefill: k === 'p' ? f : undefined }); }}>
              <option value="">Ninguno</option>
              {['from_location', 'to_location', 'sku', 'lot_code', 'container_code'].map((f) => <option key={`e${f}`} value={`e:${f}`}>Comparar con {f}</option>)}
              {['qty', 'from_location', 'to_location', 'sku', 'lot_code'].map((f) => <option key={`p${f}`} value={`p:${f}`}>Sugerir {f}</option>)}
            </select>
          </div>
        )}
      </div>
      {step.input === 'choice' && (
        <div className="row">
          <div><label htmlFor={id('opts')}>Opciones (separadas por coma)</label><input id={id('opts')} value={(step.options ?? []).join(', ')}
            onChange={(e) => set({ options: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} /></div>
        </div>
      )}
      <div className="row">
        <label style={{ flex: '0 0 auto' }}><input type="checkbox" checked={!!step.optional} onChange={(e) => set({ optional: e.target.checked || undefined })} /> Se puede saltar</label>
        <label style={{ flex: '0 0 auto' }}><input type="checkbox" checked={!!step.extra} onChange={(e) => set({ extra: e.target.checked || undefined })} /> Detrás de “Más datos”</label>
        <label style={{ flex: '0 0 auto' }}><input type="checkbox" checked={!!step.hidden} onChange={(e) => set({ hidden: e.target.checked || undefined })} /> Oculto (usa el sugerido)</label>
        <label style={{ flex: '0 0 auto' }}><input type="checkbox" checked={!!step.confirmTwice} onChange={(e) => set({ confirmTwice: e.target.checked || undefined })} /> Capturar dos veces</label>
      </div>
      <details>
        <summary>Validación en la pistola</summary>
        <div className="row">
          <div><label htmlFor={id('pat')}>Forma (expresión regular)</label><input id={id('pat')} value={v.pattern ?? ''} maxLength={120} placeholder="^[A-Z]-\d{2}" onChange={(e) => setV({ pattern: e.target.value || undefined })} /></div>
          <div><label htmlFor={id('min')}>Mínimo</label><input id={id('min')} type="number" value={v.min ?? ''} onChange={(e) => setV({ min: num(e.target.value) })} /></div>
          <div><label htmlFor={id('max')}>Máximo</label><input id={id('max')} type="number" value={v.max ?? ''} onChange={(e) => setV({ max: num(e.target.value) })} /></div>
          <div><label htmlFor={id('len')}>Largo máximo</label><input id={id('len')} type="number" value={v.maxLength ?? ''} onChange={(e) => setV({ maxLength: num(e.target.value) })} /></div>
        </div>
        <div><label htmlFor={id('msg')}>Mensaje si no cumple</label><input id={id('msg')} value={v.message ?? ''} maxLength={120} onChange={(e) => setV({ message: e.target.value || undefined })} /></div>
      </details>
    </fieldset>
  );
}

/** Reglas propias que el flujo declara usar (el servidor revisa que existan y que su punto corresponda). */
function RulesPicker({ catalog, value, onChange }: { catalog: FlowCatalog; value: string[]; onChange: (v: string[]) => void }) {
  if (!catalog.rules.length) return <p className="muted small">No hay reglas propias para enganchar (se crean en Reglas propias).</p>;
  return (
    <fieldset style={{ border: 0, padding: 0 }}>
      <legend>Reglas propias que usa este flujo</legend>
      <div style={S.branch}>
        {catalog.rules.map((r) => (
          <label key={r.code} style={{ flex: '0 0 auto' }}>
            <input type="checkbox" checked={value.includes(r.code)} onChange={(e) => onChange(e.target.checked ? [...value, r.code] : value.filter((x) => x !== r.code))} />
            {' '}{r.code} <span className="muted small">({r.hook}, <StatusBadge value={r.status} />)</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Lista de problemas con botón para ir al paso, y la forma de marcar un escaneo físico quitado a propósito. */
function ProblemsPanel({ problems, busy, steps, onGo, onMarkScan }: {
  problems: FlowProblem[]; busy: boolean; steps: DesignStep[]; onGo: (i: number) => void; onMarkScan: (field: string, motivo: string) => void;
}) {
  const [motivo, setMotivo] = useState('');
  const errors = problems.filter((p) => p.nivel === 'error');
  const scan = errors.find((p) => p.codigo === 'escaneo_fisico');
  if (busy && !problems.length) return <p className="muted small" role="status">Revisando…</p>;
  if (!problems.length) return <Notice kind="ok">Sin problemas: el flujo está bien armado.</Notice>;
  const indexOf = (p: FlowProblem) => p.indice ?? (p.paso ? steps.findIndex((s) => s.field === p.paso) : -1);
  return (
    <div className="card">
      <h2>{errors.length ? `${errors.length} por corregir` : 'Sin errores'}{problems.length > errors.length ? ` · ${problems.length - errors.length} avisos` : ''}</h2>
      <ul style={{ margin: 0, paddingLeft: 18 }}>
        {problems.map((p, k) => {
          const i = indexOf(p);
          return (
            <li key={k} style={{ marginBottom: 4 }}>
              <span className={`badge ${p.nivel === 'error' ? 'err' : 'warn'}`}>{p.nivel}</span> {p.mensaje}
              {i >= 0 && <> <button type="button" className="ghost" onClick={() => onGo(i)}>Ir al paso {i + 1}</button></>}
            </li>
          );
        })}
      </ul>
      {scan?.paso && (
        <div className="row" style={{ marginTop: 8 }}>
          <div><label htmlFor="pp-motivo">Motivo para quitar el escaneo de “{scan.paso}” (queda en la auditoría)</label>
            <input id="pp-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div>
          <div style={{ flex: '0 0 auto' }}><button className="secondary" disabled={motivo.trim().length < 10} onClick={() => onMarkScan(scan.paso!, motivo.trim())}>Marcar como quitado a propósito</button></div>
        </div>
      )}
    </div>
  );
}

/** Ensayo: valores de prueba por paso → qué pantallas se ven y qué contestaría el servidor (sin guardar). */
function Rehearsal({ flowId, def }: { flowId: string; def: FlowDefinition }) {
  const { warehouse } = useSession();
  const [values, setValues] = useState<Record<string, string>>({});
  const [taskId, setTaskId] = useState('');
  const [setupId, setSetupId] = useState('');
  const [out, setOut] = useState<{ pantallas: { indice: number; label: string; valor: string | null; como: string }[]; servidor: { ok: boolean; mensaje: string } } | null>(null);
  const [err, setErr] = useState<Error | null>(null);
  return (
    <div className="card">
      <h2>Ensayo</h2>
      <p className="muted small">Escribe lo que capturaría la persona. Se recorre con el motor de la pistola y el comando se prueba sin guardar nada.</p>
      {!warehouse && <Notice kind="warn">Elige un almacén para ensayar.</Notice>}
      <div className="grid">
        {def.steps.map((s) => (
          <div key={s.field}><label htmlFor={`en-${s.field}`}>{s.label}</label>
            <input id={`en-${s.field}`} value={values[s.field] ?? ''} onChange={(e) => setValues({ ...values, [s.field]: e.target.value })} /></div>
        ))}
        <div><label htmlFor="en-task">Id de una tarea de prueba (si el flujo trabaja con tareas)</label><input id="en-task" value={taskId} onChange={(e) => setTaskId(e.target.value)} /></div>
        <div><label htmlFor="en-setup">Id del paso previo (por ejemplo el recibo abierto)</label><input id="en-setup" value={setupId} onChange={(e) => setSetupId(e.target.value)} /></div>
      </div>
      <button disabled={!warehouse} style={{ marginTop: 8 }} onClick={async () => {
        setErr(null);
        try {
          const clean = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== ''));
          const r = await command('flow.rehearse', { flowId, definicion: def, warehouseCode: warehouse, valores: clean, taskId: taskId || undefined, setupId: setupId || undefined });
          if (r.status === 'done') setOut(r.result);
        } catch (e) {
          setErr(e as Error);
        }
      }}>Ensayar</button>
      {err && <ResultNotice result={err} />}
      {out && (
        <div role="status">
          <ol>{out.pantallas.map((p) => <li key={p.indice}>{p.label}: {p.como === 'saltada' ? 'no se pregunta' : p.como === 'sola' ? `se contesta sola (${p.valor})` : p.valor}</li>)}</ol>
          <Notice kind={out.servidor.ok ? 'ok' : 'err'} live={false}>Servidor: {out.servidor.mensaje}</Notice>
        </div>
      )}
    </div>
  );
}

/** Historial de versiones con volver atrás. */
function Versions({ flowId, warehouseCode, onDone }: { flowId: string; warehouseCode?: string; onDone: () => Promise<void> }) {
  const { can } = useSession();
  const [rows, setRows] = useState<{ version: number; status: string; nota: string | null; avisos: number; created_at: string; published_at: string | null }[]>([]);
  const [motivo, setMotivo] = useState('');
  const [out, setOut] = useState<CommandResult | Error | null>(null);
  const load = useCallback(async () => setRows(await query('view.flow_versions', { flowId, warehouseCode })), [flowId, warehouseCode]);
  useEffect(() => void load().catch(() => undefined), [load]);
  const back = async (toVersion?: number) => {
    try {
      setOut(await command('flow.rollback', { flowId, warehouseCode, toVersion, motivo }));
      await load();
      await onDone();
    } catch (e) {
      setOut(e as Error);
    }
  };
  return (
    <div className="card">
      <h2>Versiones</h2>
      <ResultNotice result={out} />
      <div><label htmlFor="ve-motivo">Motivo para volver atrás</label><input id="ve-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div>
      <table>
        <thead><tr><th scope="col">Versión</th><th scope="col">Estado</th><th scope="col">Nota</th><th scope="col">Avisos</th><th scope="col">Guardada</th><th scope="col"><span className="sr-only">Acciones</span></th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.version}>
              <td>{r.version}</td><td><StatusBadge value={r.status} /></td><td>{r.nota}</td><td>{r.avisos}</td><td>{new Date(r.created_at).toLocaleString()}</td>
              <td>{r.status !== 'published' && <button className="secondary" disabled={!can('flow.publish') || motivo.trim().length < 5} onClick={() => void back(r.version)}>Volver a esta</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button className="secondary" style={{ marginTop: 8 }} disabled={!can('flow.publish') || motivo.trim().length < 5 || !rows.some((r) => r.status === 'published')} onClick={() => void back()}>
        Volver a lo de fábrica (o al de la organización)
      </button>
    </div>
  );
}

/** Documentación del flujo que corre hoy, generada con el mismo motor. */
function FlowDocView({ flowId, warehouseCode }: { flowId: string; warehouseCode?: string }) {
  const [doc, setDoc] = useState<{ markdown: string; origen: string; version: number | null } | null>(null);
  useEffect(() => void query<{ markdown: string; origen: string; version: number | null }>('view.flow_doc', { flowId, warehouseCode }).then(setDoc).catch(() => undefined), [flowId, warehouseCode]);
  if (!doc) return <div className="card"><p className="muted">Cargando…</p></div>;
  return (
    <div className="card">
      <h2>Documentación (lo que corre hoy: {ORIGEN[doc.origen]}{doc.version ? `, versión ${doc.version}` : ''})</h2>
      <p className="muted small">Se genera sola al publicar. Pégala en tu manual (GitHub dibuja el bloque Mermaid).</p>
      <div className="row"><button className="secondary" style={{ flex: '0 0 auto' }} onClick={() => void navigator.clipboard?.writeText(doc.markdown).then(() => say('Documentación copiada.'))}>Copiar</button></div>
      <pre style={{ whiteSpace: 'pre-wrap', fontSize: '.85em' }}>{doc.markdown}</pre>
    </div>
  );
}

// ---------------------------------------------------------------------
// Asistente paso a paso (para quien no es técnico)
// ---------------------------------------------------------------------

type WizardAction = 'agregar' | 'quitar' | 'mover' | 'texto' | 'nuevo';

function Wizard({ flows, catalog, warehouseCode, onCancel, onDone }: {
  flows: FlowRow[]; catalog: FlowCatalog; warehouseCode?: string; onCancel: () => void; onDone: (flowId: string) => void;
}) {
  const [step, setStep] = useState(1);
  const [flowId, setFlowId] = useState(flows[0]?.id ?? '');
  const [action, setAction] = useState<WizardAction>('agregar');
  const [def, setDef] = useState<FlowDefinition | null>(null);
  const [newId, setNewId] = useState('x_');
  const [field, setField] = useState('');
  const [label, setLabel] = useState('');
  const [target, setTarget] = useState(0);
  const [position, setPosition] = useState(0);
  const [check, setCheck] = useState<ValidationResult | null>(null);
  const [out, setOut] = useState<CommandResult | Error | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const row = flows.find((f) => f.id === flowId);
  const realId = action === 'nuevo' ? newId : flowId;
  const cmd = useMemo(() => catalog.commands.find((c) => c.name === (def?.command ?? row?.command)), [catalog, def, row]);
  useEffect(() => heading.current?.focus(), [step]);

  /** Aplica el cambio elegido a una copia del flujo. */
  const apply = (): FlowDefinition | null => {
    if (!row) return null;
    const base: FlowDefinition = action === 'nuevo' ? { ...row.definicion, title: label || row.title, basadoEn: row.id } : { ...row.definicion };
    const steps = base.steps;
    if (action === 'agregar') {
      const f = cmd?.fields.find((x) => x.name === field);
      return { ...base, steps: insertStep(steps, position, { ...newStepFor(f, field), label: label || field }) };
    }
    if (action === 'quitar') return { ...base, steps: removeStep(steps, target) };
    if (action === 'mover') return { ...base, steps: moveStep(steps, target, position) };
    if (action === 'texto') return { ...base, steps: steps.map((s, i) => (i === target ? { ...s, label: label || s.label } : s)) };
    return base;
  };

  const next = async () => {
    if (step === 3) {
      const d = apply();
      setDef(d);
      try {
        const r = await command<ValidationResult>('flow.validate', { flowId: realId, definicion: d, warehouseCode });
        if (r.status === 'done') setCheck(r.result);
      } catch (e) {
        setCheck({ ok: false, problemas: [{ nivel: 'error', codigo: 'servidor', mensaje: (e as Error).message }], mermaid: null, pasos: [] });
      }
    }
    setStep(step + 1);
  };

  const save = async () => {
    try {
      const r = await command('flow.save_draft', { flowId: realId, definicion: def, warehouseCode, nota: 'Hecho con el asistente' });
      setOut(r);
      onDone(realId);
    } catch (e) {
      setOut(e as Error);
    }
  };

  const steps = row?.definicion.steps ?? [];
  return (
    <section className="card" aria-labelledby="wiz-title">
      <h2 id="wiz-title" ref={heading} tabIndex={-1}>Asistente · paso {step} de 4</h2>
      <ol className="small muted" style={{ display: 'flex', gap: 12, paddingLeft: 18 }}>
        {['Elige el flujo', 'Qué quieres hacer', 'Detalles', 'Revisar y guardar'].map((t, i) => <li key={t} aria-current={step === i + 1 ? 'step' : undefined} style={{ fontWeight: step === i + 1 ? 700 : 400 }}>{t}</li>)}
      </ol>
      {step === 1 && (
        <div><label htmlFor="wz-flow">¿Qué flujo de la pistola quieres cambiar (o usar de base)?</label>
          <select id="wz-flow" value={flowId} onChange={(e) => setFlowId(e.target.value)}>
            {flows.map((f) => <option key={f.id} value={f.id}>{f.icon} {f.title}</option>)}
          </select></div>
      )}
      {step === 2 && (
        <fieldset style={{ border: 0, padding: 0 }}>
          <legend>¿Qué quieres hacer?</legend>
          {([['agregar', 'Agregar un dato que se pida'], ['quitar', 'Quitar un paso'], ['mover', 'Cambiar el orden de un paso'], ['texto', 'Cambiar el texto de un paso'], ['nuevo', 'Crear un flujo nuevo a partir de este']] as const).map(([k, l]) => (
            <label key={k} style={{ display: 'block', margin: '6px 0' }}><input type="radio" name="wz-action" checked={action === k} onChange={() => setAction(k)} /> {l}</label>
          ))}
        </fieldset>
      )}
      {step === 3 && (
        <div className="row">
          {action === 'agregar' && (
            <>
              <div><label htmlFor="wz-field">¿Qué dato?</label>
                <select id="wz-field" value={field} onChange={(e) => setField(e.target.value)}>
                  <option value="">Elige…</option>
                  {cmd?.fields.filter((f) => !steps.some((s) => s.field === f.name) && !['warehouseCode', 'taskId'].includes(f.name)).map((f) => <option key={f.name} value={f.name}>{f.name}</option>)}
                </select></div>
              <div><label htmlFor="wz-label">¿Qué texto verá la persona?</label><input id="wz-label" value={label} onChange={(e) => setLabel(e.target.value)} /></div>
              <div><label htmlFor="wz-pos">¿En qué lugar?</label>
                <select id="wz-pos" value={position} onChange={(e) => setPosition(Number(e.target.value))}>
                  {[...steps.map((s, i) => <option key={i} value={i}>Antes de “{s.label}”</option>), <option key="end" value={steps.length}>Al final</option>]}
                </select></div>
            </>
          )}
          {(action === 'quitar' || action === 'mover' || action === 'texto') && (
            <div><label htmlFor="wz-target">¿Qué paso?</label>
              <select id="wz-target" value={target} onChange={(e) => setTarget(Number(e.target.value))}>
                {steps.map((s, i) => <option key={i} value={i}>{i + 1}. {s.label}</option>)}
              </select></div>
          )}
          {action === 'mover' && (
            <div><label htmlFor="wz-to">¿A qué lugar?</label>
              <select id="wz-to" value={position} onChange={(e) => setPosition(Number(e.target.value))}>
                {steps.map((_, i) => <option key={i} value={i}>Lugar {i + 1}</option>)}
              </select></div>
          )}
          {action === 'texto' && <div><label htmlFor="wz-text">Texto nuevo</label><input id="wz-text" value={label} onChange={(e) => setLabel(e.target.value)} /></div>}
          {action === 'nuevo' && (
            <>
              <div><label htmlFor="wz-id">Id del flujo nuevo (empieza con x_)</label><input id="wz-id" value={newId} onChange={(e) => setNewId(e.target.value.toLowerCase())} /></div>
              <div><label htmlFor="wz-name">Nombre en la pistola</label><input id="wz-name" value={label} onChange={(e) => setLabel(e.target.value)} /></div>
            </>
          )}
        </div>
      )}
      {step === 4 && (
        <div>
          {check?.ok ? <Notice kind="ok">Se puede guardar. {check.problemas.length ? `Hay ${check.problemas.length} avisos que verás al publicar.` : ''}</Notice>
            : <Notice kind="err">Así no se puede guardar. Corrige lo siguiente (o vuelve atrás y elige otra cosa):</Notice>}
          <ul>{check?.problemas.map((p, i) => <li key={i}><span className={`badge ${p.nivel === 'error' ? 'err' : 'warn'}`}>{p.nivel}</span> {p.mensaje}</li>)}</ul>
          <p className="muted small">Se guarda como borrador: la pistola no cambia hasta que lo publiques desde el editor.</p>
          <ResultNotice result={out} />
        </div>
      )}
      <div className="row" style={{ marginTop: 10 }}>
        <button className="secondary" onClick={step === 1 ? onCancel : () => setStep(step - 1)}>{step === 1 ? 'Cancelar' : 'Atrás'}</button>
        {step < 4 && <button disabled={step === 3 && action === 'agregar' && !field} onClick={() => void next()}>Siguiente</button>}
        {step === 4 && <button disabled={!check?.ok} onClick={() => void save()}>Guardar borrador</button>}
      </div>
    </section>
  );
}
