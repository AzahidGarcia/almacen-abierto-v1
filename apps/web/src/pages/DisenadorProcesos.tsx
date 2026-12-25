// Diseñador de PROCESOS del sistema (pestaña "Procesos del sistema" de /disenador).
//
// Muestra cada proceso completo (Recepción, Acomodo, Conteo cíclico, Surtido y
// embarque, Reabasto, Devoluciones, Traspasos, Integraciones y eventos) como
// diagrama y deja agregar, mover, quitar y configurar sus pasos (etapas),
// encender o apagar disparadores y anotar quién lee cada evento.
//
// Todo lo revisa el servidor (process.validate) mientras se edita y con el
// botón "Revisar"; los problemas salen en la región "Revisión". Guardar,
// publicar y regresar pasan por process.save_draft, process.publish y
// process.rollback (modules/processes.ts).
//
// Honestidad: cada paso y disparador dice si tiene EFECTO REAL o si SOLO
// DOCUMENTA (lo calcula el servidor). La lógica sigue en el código: aquí solo
// se elige qué etapas se usan y cómo.
//
// Nombres fijos (los usan las pruebas, las capturas y los manuales; no los
// cambies sin avisar): listbox "Procesos" con una opción por proceso, región
// "Diagrama del proceso", panel "Pasos del proceso" con "Agregar paso",
// "↑ Subir", "↓ Bajar" y "Quitar"; botones "Revisar", "Guardar borrador",
// "Publicar" y "Regresar a una versión"; región de estado "Revisión".
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { ApiError, command, query, type CommandResult } from '../lib/api';
import { useSession } from '../lib/session';
import { announce } from '../lib/announce';
import { Notice, ResultNotice, StatusBadge } from '../components/ui';
import { fechaHora, m, t, tn } from '../lib/i18n';
import { Trans } from '../components/Trans';

// ---------------------------------------------------------------------
// Tipos (los mismos que regresan view.processes y process.validate)
// ---------------------------------------------------------------------

interface Conditions { clases?: string[]; propietarios?: string[]; zonas?: string[] }
interface Stage {
  id: string; nombre: string; comandos: string[]; activa?: boolean; obligatoria?: boolean; rol?: string;
  condiciones?: Conditions; aprobacion?: boolean; despuesDe?: string[]; nota?: string;
}
interface Trigger { id: string; activo: boolean; nombre?: string; etapa?: string; crea?: string }
interface ProcessEvent { evento: string; etapa?: string; consumidor?: string }
interface Definition { etapas: Stage[]; disparadores: Trigger[]; eventos: ProcessEvent[] }
interface CatalogStage {
  id: string; nombre: string; descripcion: string; comandos: string[]; obligatoria: boolean; despuesDe: string[]; rol: string;
  cableado: { donde: string; alApagar: string; ajustes: string[]; condiciones: string[] } | null;
}
interface CatalogTrigger { id: string; nombre: string; etapa: string; crea: string; nota: string | null; cableado: { alApagar: string; ajustes: string[] } | null }
interface ProcessRow {
  id: string; nombre: string; descripcion: string; origen: 'fabrica' | 'organizacion' | 'almacen';
  version: number | null; borrador: number | null; ultima: number; definicion: Definition;
  fabrica: { definicion: Definition; etapas: CatalogStage[]; disparadores: CatalogTrigger[] };
  markdown: string;
}
interface ProcessesView { procesos: ProcessRow[]; comandos: { name: string; description: string; approval: boolean }[]; eventos: string[]; roles: string[] }
interface Problem { nivel: 'error' | 'aviso'; codigo: string; mensaje: string; elemento?: string; indice?: number }
interface Effect { elemento: string; nombre: string; tipo: 'etapa' | 'disparador'; real: boolean; texto: string }
interface Validation { ok: boolean; problemas: Problem[]; mermaid: string | null; efectos: Effect[] }

const ORIGEN: Record<string, string> = { fabrica: m('de fábrica'), organizacion: m('de la organización'), almacen: m('del almacén') };

const S: Record<string, CSSProperties> = {
  list: { listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 0 },
  node: { border: '2px solid var(--border)', borderRadius: 'var(--radius)', padding: '10px 12px', background: 'var(--surface)' },
  optional: { borderStyle: 'dashed' },
  off: { background: 'var(--soft)', borderStyle: 'dotted' },
  chosen: { outline: '3px solid var(--accent)', outlineOffset: 2 },
  err: { borderColor: 'var(--err-line)', background: 'var(--err-soft)' },
  terminal: { borderRadius: 999, textAlign: 'center', background: 'var(--soft)' },
  link: { display: 'flex', justifyContent: 'center', minHeight: 20 },
  line: { width: 2, height: 18, background: 'var(--border)' },
  tags: { marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 6 },
  option: { padding: '8px 10px', borderRadius: 'var(--radius)', cursor: 'pointer' },
};

/** Avisa al lector de pantalla y regresa el texto. */
const say = (texto: string) => (announce(texto), texto);
/** "A, B" → ['A', 'B'] (vacío = sin condición). */
const listOf = (v: string) => v.split(',').map((x) => x.trim()).filter(Boolean);

// ---------------------------------------------------------------------
// Pestaña "Procesos del sistema"
// ---------------------------------------------------------------------

export function ProcessDesigner() {
  const { warehouse } = useSession();
  const [level, setLevel] = useState<'org' | 'warehouse'>('org');
  const wh = level === 'warehouse' ? warehouse ?? undefined : undefined;
  const [data, setData] = useState<ProcessesView | null>(null);
  const [selected, setSelected] = useState<string>('recepcion');
  const [error, setError] = useState<Error | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await query<ProcessesView>('view.processes', { warehouseCode: wh }));
    } catch (e) {
      setError(e as Error);
    }
  }, [wh]);
  useEffect(() => void load(), [load]);

  const row = data?.procesos.find((p) => p.id === selected) ?? null;
  return (
    <div>
      <div className="card">
        <div className="row">
          <div>
            <label htmlFor="pr-level">{t('Aplicar a')}</label>
            <select id="pr-level" value={level} onChange={(e) => setLevel(e.target.value as 'org' | 'warehouse')}>
              <option value="org">{t('Toda la organización')}</option>
              {warehouse && <option value="warehouse">{t('Solo el almacén {warehouse}', { warehouse })}</option>}
            </select>
          </div>
        </div>
        <p className="muted small">
          <Trans t="Un proceso es la cadena completa de un área: qué etapas usa, en qué orden, quién las hace y qué dispara. Cada etapa usa comandos que ya existen; la lógica no se cambia aquí. Lo marcado con <1>Efecto real</1> cambia la operación al publicar; lo marcado <2>Solo documenta</2> queda en el manual y en el diagrama." partes={[<strong />, <strong />]} />
        </p>
      </div>
      {error && <ResultNotice result={error} />}
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div className="card" style={{ flex: '1 1 220px', maxWidth: 300 }}>
          <h2 id="pr-list-title">{t('Procesos')}</h2>
          {data && <ProcessList rows={data.procesos} selected={selected} onSelect={setSelected} />}
        </div>
        <div style={{ flex: '3 1 520px', minWidth: 0 }}>
          {row && data
            ? <ProcessEditor key={`${row.id}-${wh ?? 'org'}`} row={row} view={data} warehouseCode={wh} onSaved={load} />
            : <div className="card"><p className="muted">{t('Cargando procesos…')}</p></div>}
        </div>
      </div>
    </div>
  );
}

/**
 * Lista de procesos como listbox (flechas, Inicio y Fin para moverse; la
 * selección sigue al foco). Cada opción lleva solo el nombre del proceso.
 */
function ProcessList({ rows, selected, onSelect }: { rows: ProcessRow[]; selected: string; onSelect: (id: string) => void }) {
  const idx = Math.max(0, rows.findIndex((r) => r.id === selected));
  const onKey = (e: KeyboardEvent<HTMLUListElement>) => {
    const next = e.key === 'ArrowDown' ? idx + 1 : e.key === 'ArrowUp' ? idx - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? rows.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const r = rows[Math.min(rows.length - 1, Math.max(0, next))]!;
    onSelect(r.id);
  };
  return (
    <ul role="listbox" aria-label={t('Procesos')} tabIndex={0} aria-activedescendant={`pr-opt-${selected}`} onKeyDown={onKey}
      style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 4 }}>
      {rows.map((r) => (
        <li key={r.id} id={`pr-opt-${r.id}`} role="option" aria-selected={r.id === selected} onClick={() => onSelect(r.id)}
          style={{ ...S.option, ...(r.id === selected ? { background: 'var(--accent-soft)', fontWeight: 600, outline: '2px solid var(--accent)' } : {}) }}>
          {r.nombre}
        </li>
      ))}
    </ul>
  );
}

/** Revisa en el servidor (process.validate) mientras se edita. */
function useValidation(processId: string, def: Definition, warehouseCode: string | undefined, baseVersion: number, enabled: boolean) {
  const [result, setResult] = useState<Validation | null>(null);
  const [busy, setBusy] = useState(false);
  const key = JSON.stringify(def);
  const check = useCallback(async () => {
    setBusy(true);
    try {
      const out = await command<Validation>('process.validate', { processId, definicion: JSON.parse(key), warehouseCode, baseVersion });
      if (out.status === 'done') {
        setResult(out.result);
        return out.result;
      }
    } catch (e) {
      const problems = (e instanceof ApiError ? (e.details as { problemas?: Problem[] })?.problemas : undefined)
        ?? [{ nivel: 'error' as const, codigo: 'servidor', mensaje: (e as Error).message }];
      const r = { ok: false, problemas: problems, mermaid: null, efectos: [] };
      setResult(r);
      return r;
    } finally {
      setBusy(false);
    }
    return null;
  }, [processId, key, warehouseCode, baseVersion]);
  useEffect(() => {
    // Sin permiso process.validate la pantalla es de solo lectura: no se revisa en vivo.
    if (!enabled) return;
    const espera = setTimeout(() => void check(), 500);
    return () => clearTimeout(espera);
  }, [check, enabled]);
  return { result, busy, check };
}

function ProcessEditor({ row, view, warehouseCode, onSaved }: { row: ProcessRow; view: ProcessesView; warehouseCode?: string; onSaved: () => Promise<void> }) {
  const { can } = useSession();
  const [def, setDef] = useState<Definition>(structuredClone(row.definicion));
  const [chosen, setChosen] = useState(0);
  const [newCommand, setNewCommand] = useState('');
  const [accept, setAccept] = useState(false);
  const [out, setOut] = useState<CommandResult | Error | null>(null);
  const [showVersions, setShowVersions] = useState(false);
  const canValidate = can('process.validate');
  const canEdit = can('process.edit');
  const { result, busy, check } = useValidation(row.id, def, warehouseCode, row.ultima, canValidate);
  const problems = result?.problemas ?? [];
  const errors = problems.filter((p) => p.nivel === 'error');
  const warnings = problems.filter((p) => p.nivel === 'aviso');
  const catStage = useMemo(() => new Map(row.fabrica.etapas.map((s) => [s.id, s])), [row]);
  const catTrigger = useMemo(() => new Map(row.fabrica.disparadores.map((disp) => [disp.id, disp])), [row]);
  const effectOf = (tipo: 'etapa' | 'disparador', id: string) => result?.efectos.find((e) => e.tipo === tipo && e.elemento === id);
  const stage = def.etapas[chosen];
  const mandatory = (s: Stage) => catStage.get(s.id)?.obligatoria ?? !!s.obligatoria;
  const lastDraft = row.borrador && row.borrador > (row.version ?? 0) ? row.borrador : null;
  const chosenRef = useRef<HTMLInputElement | null>(null);
  // Al publicar o regresar a otra versión cambia lo que vale: el editor muestra eso.
  // (Guardar un borrador no cambia la versión publicada, así que no borra lo que se edita.)
  const live = `${row.origen}-${row.version ?? 'fabrica'}`;
  const [shown, setShown] = useState(live);
  if (shown !== live) {
    setShown(live);
    setDef(structuredClone(row.definicion));
    setChosen(0);
  }

  const setStages = (etapas: Stage[], message?: string) => {
    setDef({ ...def, etapas });
    if (message) say(message);
  };
  const move = (to: number) => {
    if (!stage || to < 0 || to >= def.etapas.length) return;
    const list = [...def.etapas];
    const [s] = list.splice(chosen, 1);
    list.splice(to, 0, s!);
    setStages(list, t('"{nombre}" ahora es el paso {to} de {n}.', { nombre: stage.nombre, to: to + 1, n: list.length }));
    setChosen(to);
    setTimeout(() => chosenRef.current?.focus(), 0);
  };
  const add = () => {
    const comando = newCommand || view.comandos[0]?.name || '';
    let n = 1;
    while (def.etapas.some((s) => s.id === `x_paso_${n}`)) n++;
    const nuevo: Stage = { id: `x_paso_${n}`, nombre: t('Paso nuevo'), comandos: [comando], activa: true, obligatoria: false };
    const at = Math.min(def.etapas.length, chosen + 1);
    const list = [...def.etapas];
    list.splice(at, 0, nuevo);
    setStages(list, t('Se agregó "Paso nuevo" como paso {at}. Configúralo abajo.', { at: at + 1 }));
    setChosen(at);
  };
  const remove = () => {
    if (!stage) return;
    setStages(def.etapas.filter((_, i) => i !== chosen), t('Se quitó "{nombre}".', { nombre: stage.nombre }));
    setChosen(Math.max(0, chosen - 1));
  };
  const patchStage = (patch: Partial<Stage>) => setStages(def.etapas.map((s, i) => (i === chosen ? { ...s, ...patch } : s)));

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
  const review = async () => {
    const r = await check();
    if (r) say(!r.ok ? tn(r.problemas.filter((p) => p.nivel === 'error').length, 'Revisión: {n} errores.', 'Revisión: {n} errores.')
      : r.problemas.length ? tn(r.problemas.length, 'Revisión: sin errores, {n} avisos.', 'Revisión: sin errores, {n} avisos.') : t('Revisión: sin errores.'));
  };

  return (
    <div>
      <div className="card">
        <h2>{row.nombre} <span className="muted small">({row.id} · {t(ORIGEN[row.origen] ?? '')}{row.version ? ` · ${t('versión {version} publicada', { version: row.version })}` : ''}{lastDraft ? ` · ${t('borrador v{lastDraft}', { lastDraft })}` : ''})</span></h2>
        <p className="muted small">{row.descripcion}</p>
        {!canValidate && <Notice kind="warn" live={false}>{t('Solo lectura: para revisar y guardar cambios hacen falta los permisos process.validate, process.edit y process.publish (por ejemplo un rol con process.*).')}</Notice>}
      </div>

      <section aria-label={t('Diagrama del proceso')} className="card">
        <h2>{t('Diagrama')}</h2>
        <p className="muted small">{t('Las cajas punteadas son opcionales; las grises están apagadas. El contorno marca el paso elegido.')}</p>
        <ol style={S.list}>
          <li><div style={{ ...S.node, ...S.terminal }}>{t('Inicio: {nombre}', { nombre: row.nombre })}</div></li>
          {def.etapas.map((s, i) => {
            const cat = catStage.get(s.id);
            const mine = problems.filter((p) => p.elemento === s.id);
            const fx = effectOf('etapa', s.id);
            const triggers = def.disparadores.filter((disp) => (catTrigger.get(disp.id)?.etapa ?? disp.etapa) === s.id);
            const events = def.eventos.filter((e) => e.etapa === s.id);
            return [
              <li key={`l${i}`} aria-hidden="true"><div style={S.link}><span style={S.line} /></div></li>,
              <li key={`s${i}`}>
                <div style={{ ...S.node, ...(mandatory(s) ? {} : S.optional), ...(s.activa === false ? S.off : {}), ...(mine.some((p) => p.nivel === 'error') ? S.err : {}), ...(i === chosen ? S.chosen : {}) }}>
                  <strong>{i + 1}. {s.nombre}</strong>{!cat && <span className="muted small"> {t('(paso nuevo)')}</span>}
                  <div className="small"><code>{s.comandos.join(', ')}</code></div>
                  <div style={S.tags}>
                    <span className="badge">{mandatory(s) ? t('obligatoria') : t('opcional')}</span>
                    {s.activa === false && <span className="badge warn">{t('apagada')}</span>}
                    {s.rol && <span className="badge">{t('rol {rol}', { rol: s.rol })}</span>}
                    {s.condiciones && <span className="badge info">{t('con condición')}</span>}
                    {s.aprobacion && <span className="badge info">{t('con aprobación')}</span>}
                    {fx && <span className={`badge ${fx.real ? 'ok' : ''}`}>{fx.real ? t('Efecto real') : t('Solo documenta')}</span>}
                  </div>
                  {triggers.map((disp) => (
                    <div key={disp.id} className="small" style={{ marginTop: 4 }}>
                      <span aria-hidden="true">⬡ </span>{t('Dispara: {nombre}', { nombre: catTrigger.get(disp.id)?.nombre ?? disp.nombre })} {disp.activo ? '' : t('(apagado)')}
                    </div>
                  ))}
                  {events.map((e) => <div key={e.evento} className="small" style={{ marginTop: 4 }}><Trans t="Evento: <1/>" partes={[<code>{e.evento}</code>]} />{e.consumidor ? ` · ${t('lo lee {consumidor}', { consumidor: e.consumidor })}` : ''}</div>)}
                  {mine.length > 0 && (
                    <ul className="small" style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                      {mine.map((p, k) => <li key={k}>{p.nivel === 'error' ? t('Error') : t('Aviso')}: {p.mensaje}</li>)}
                    </ul>
                  )}
                </div>
              </li>,
            ];
          })}
          <li aria-hidden="true"><div style={S.link}><span style={S.line} /></div></li>
          <li><div style={{ ...S.node, ...S.terminal }}>{t('Fin')}</div></li>
        </ol>
        {result?.mermaid && (
          <details style={{ marginTop: 12 }}>
            <summary>{t('Diagrama en Mermaid (para el manual o para copiar)')}</summary>
            <pre style={{ whiteSpace: 'pre-wrap', fontSize: '.85em' }}>{result.mermaid}</pre>
          </details>
        )}
        <details style={{ marginTop: 8 }}>
          <summary>{t('Documentación de lo que vale hoy ({origen})', { origen: t(ORIGEN[row.origen] ?? '') })}</summary>
          <pre style={{ whiteSpace: 'pre-wrap', fontSize: '.85em' }}>{row.markdown}</pre>
        </details>
      </section>

      <section aria-label={t('Pasos del proceso')} className="card">
        <h2>{t('Pasos del proceso')}</h2>
        <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
          <legend className="small">{t('Elige un paso para moverlo, quitarlo o configurarlo')}</legend>
          <div style={{ display: 'grid', gap: 4 }}>
            {def.etapas.map((s, i) => (
              <label key={`${s.id}-${i}`} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input type="radio" name="pr-paso" checked={i === chosen} ref={i === chosen ? chosenRef : undefined} onChange={() => setChosen(i)} />
                {i + 1}. {s.nombre}{s.activa === false ? ` ${t('(apagada)')}` : ''}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="row" style={{ marginTop: 10, alignItems: 'flex-end' }}>
          <div>
            <label htmlFor="pr-new-cmd">{t('Comando del paso nuevo')}</label>
            <select id="pr-new-cmd" value={newCommand} onChange={(e) => setNewCommand(e.target.value)}>
              <option value="">{t('Elige un comando registrado')}</option>
              {view.comandos.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
          </div>
          <div style={{ flex: '0 0 auto', display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            <button type="button" disabled={!canEdit || !newCommand} onClick={add}>{t('Agregar paso')}</button>
            <button type="button" className="secondary" disabled={!canEdit || chosen === 0} onClick={() => move(chosen - 1)}>{t('↑ Subir')}</button>
            <button type="button" className="secondary" disabled={!canEdit || chosen >= def.etapas.length - 1} onClick={() => move(chosen + 1)}>{t('↓ Bajar')}</button>
            <button type="button" className="secondary" disabled={!canEdit || !stage} onClick={remove}>{t('Quitar')}</button>
          </div>
        </div>
        {stage && <StageForm key={`${stage.id}-${chosen}`} stage={stage} cat={catStage.get(stage.id)} view={view} effect={effectOf('etapa', stage.id)} onChange={patchStage} disabled={!canEdit} others={def.etapas.filter((_, i) => i !== chosen)} />}

        <h3>{t('Disparadores automáticos')}</h3>
        {def.disparadores.length === 0 && <p className="muted small">{t('Este proceso no tiene disparadores.')}</p>}
        {def.disparadores.map((disp, i) => {
          const cat = catTrigger.get(disp.id);
          const fx = effectOf('disparador', disp.id);
          return (
            <div key={disp.id} style={{ marginBottom: 6 }}>
              <label>
                <input type="checkbox" checked={disp.activo} disabled={!canEdit}
                  onChange={(e) => setDef({ ...def, disparadores: def.disparadores.map((x, k) => (k === i ? { ...x, activo: e.target.checked } : x)) })} />
                {' '}{cat?.nombre ?? disp.nombre}: {cat?.crea ?? disp.crea}
              </label>
              {fx && <div className="small muted">{fx.texto}</div>}
            </div>
          );
        })}

        <h3>{t('Eventos que salen')}</h3>
        <table>
          <thead><tr><th scope="col">{t('Evento')}</th><th scope="col">{t('Etapa')}</th><th scope="col">{t('Quién lo lee')}</th></tr></thead>
          <tbody>
            {def.eventos.map((e, i) => (
              <tr key={`${e.evento}-${i}`}>
                <td><code>{e.evento}</code></td>
                <td>{def.etapas.find((s) => s.id === e.etapa)?.nombre ?? ''}</td>
                <td>
                  <input aria-label={t('Quién lee {evento}', { evento: e.evento })} value={e.consumidor ?? ''} maxLength={120} disabled={!canEdit} placeholder={t('Por ejemplo: ERP por webhook')}
                    onChange={(ev) => setDef({ ...def, eventos: def.eventos.map((x, k) => (k === i ? { ...x, consumidor: ev.target.value || undefined } : x)) })} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div role="status" aria-label={t('Revisión')} className="card">
        <h2>{t('Revisión')}</h2>
        {!result && <p className="muted small">{busy ? t('Revisando…') : t('Todavía no se revisa.')}</p>}
        {result && !problems.length && <p>{t('Sin problemas: el proceso está bien armado.')}</p>}
        {result && problems.length > 0 && (
          <ul>
            {problems.map((p, k) => (
              <li key={k}><strong>{p.nivel === 'error' ? t('Error') : t('Aviso')}:</strong> {p.mensaje}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="card">
        <h2>{t('Guardar y publicar')}</h2>
        <ResultNotice result={out} />
        {warnings.length > 0 && (
          <label><input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} /> {tn(warnings.length, 'Revisé los {n} avisos y estoy de acuerdo', 'Revisé los {n} avisos y estoy de acuerdo')}</label>
        )}
        <div className="row">
          <button type="button" className="secondary" disabled={!canValidate || busy} onClick={() => void review()}>{t('Revisar')}</button>
          <button type="button" disabled={!canEdit || errors.length > 0 || busy}
            onClick={() => void run('process.save_draft', { processId: row.id, definicion: def, warehouseCode, baseVersion: row.ultima })}>
            {t('Guardar borrador')}
          </button>
          {/* Con avisos, Publicar espera a que se marque "Revisé los avisos" (el servidor lo exige igual). */}
          <button type="button" disabled={!can('process.publish') || !lastDraft || errors.length > 0 || (warnings.length > 0 && !accept) || busy}
            onClick={() => void run('process.publish', { processId: row.id, version: lastDraft, warehouseCode, aceptoAvisos: accept })}>
            {t('Publicar')}
          </button>
          <button type="button" className="secondary" aria-expanded={showVersions} onClick={() => setShowVersions(!showVersions)}>{t('Regresar a una versión')}</button>
          <button type="button" className="secondary" onClick={() => { setDef(structuredClone(row.definicion)); setChosen(0); say(t('Se descartaron los cambios sin guardar.')); }}>{t('Descartar cambios')}</button>
        </div>
        <p className="muted small">{lastDraft
          ? t('Guardar no cambia la operación. "Publicar" publica el último borrador (v{lastDraft}): desde ese momento valen sus etapas y disparadores con efecto real y su documentación se regenera.', { lastDraft })
          : t('Guardar no cambia la operación. "Publicar" publica el último borrador: desde ese momento valen sus etapas y disparadores con efecto real y su documentación se regenera.')}</p>
        {showVersions && <Versions processId={row.id} warehouseCode={warehouseCode} onDone={onSaved} />}
      </div>
    </div>
  );
}

/** Configurar el paso elegido: nombre, comandos (solo pasos nuevos), si está activo, rol, condición, aprobación y nota. */
function StageForm({ stage, cat, view, effect, onChange, disabled, others }: {
  stage: Stage; cat?: CatalogStage; view: ProcessesView; effect?: Effect; onChange: (p: Partial<Stage>) => void; disabled: boolean; others: Stage[];
}) {
  const id = (k: string) => `pr-st-${k}`;
  const mandatory = cat ? cat.obligatoria : !!stage.obligatoria;
  const cond = stage.condiciones ?? {};
  const setCond = (k: keyof Conditions, v: string) => {
    const next = { ...cond, [k]: v.trim() ? listOf(v) : undefined };
    const clean = Object.fromEntries(Object.entries(next).filter(([, x]) => x !== undefined));
    onChange({ condiciones: Object.keys(clean).length ? clean : undefined });
  };
  return (
    <fieldset style={{ marginTop: 12, border: '1px dashed var(--border)', borderRadius: 'var(--radius)', padding: 10 }}>
      <legend>{t('Configurar: {nombre}', { nombre: stage.nombre })}</legend>
      {cat && <p className="small">{cat.descripcion}</p>}
      {effect && <p className="small"><span className={`badge ${effect.real ? 'ok' : ''}`}>{effect.real ? t('Efecto real') : t('Solo documenta')}</span> {effect.texto}</p>}
      <div className="row">
        <div><label htmlFor={id('nombre')}>{t('Nombre del paso')}</label><input id={id('nombre')} value={stage.nombre} maxLength={60} disabled={disabled} onChange={(e) => onChange({ nombre: e.target.value })} /></div>
        <div>
          <label htmlFor={id('rol')}>{t('Rol que lo hace')}</label>
          <select id={id('rol')} value={stage.rol ?? ''} disabled={disabled} onChange={(e) => onChange({ rol: e.target.value || undefined })}>
            <option value="">{t('Sin indicar')}</option>
            {!view.roles.includes(stage.rol ?? '') && stage.rol && <option value={stage.rol}>{t('{rol} (no existe)', { rol: stage.rol })}</option>}
            {view.roles.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
      </div>
      {cat
        ? <p className="small"><Trans t="Comandos (fijos en una etapa de fábrica): <1/>" partes={[<code>{cat.comandos.join(', ')}</code>]} /></p>
        : (
          <div className="row">
            <div>
              <label htmlFor={id('cmds')}>{t('Comandos (separados por coma, deben existir)')}</label>
              <input id={id('cmds')} value={stage.comandos.join(', ')} disabled={disabled} onChange={(e) => onChange({ comandos: listOf(e.target.value) })} list={id('cmd-list')} />
              <datalist id={id('cmd-list')}>{view.comandos.map((c) => <option key={c.name} value={c.name} />)}</datalist>
            </div>
            <div>
              <label htmlFor={id('after')}>{t('Va después de (opcional)')}</label>
              <select id={id('after')} value={stage.despuesDe?.[0] ?? ''} disabled={disabled} onChange={(e) => onChange({ despuesDe: e.target.value ? [e.target.value] : undefined })}>
                <option value="">{t('Sin requisito')}</option>
                {others.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
              </select>
            </div>
          </div>
        )}
      <div className="row">
        <label style={{ flex: '0 0 auto' }}>
          <input type="checkbox" checked={stage.activa !== false} disabled={disabled || mandatory} onChange={(e) => onChange({ activa: e.target.checked })} />
          {' '}{mandatory ? t('Activa (obligatoria: no se apaga)') : t('Activa')}
        </label>
        {!cat && (
          <label style={{ flex: '0 0 auto' }}>
            <input type="checkbox" checked={!!stage.obligatoria} disabled={disabled} onChange={(e) => onChange({ obligatoria: e.target.checked })} /> {t('Obligatoria')}
          </label>
        )}
        <label style={{ flex: '0 0 auto' }}>
          <input type="checkbox" checked={!!stage.aprobacion} disabled={disabled} onChange={(e) => onChange({ aprobacion: e.target.checked || undefined })} /> {t('Pide aprobación de otra persona')}
        </label>
      </div>
      <p className="small muted">
        {t('Condición: el paso solo aplica a lo que cumpla todo lo que escribas (códigos separados por coma).')}{' '}
        {cat?.cableado
          ? t('Aquí el sistema sabe evaluar: {condiciones}.', { condiciones: cat.cableado.condiciones.length ? cat.cableado.condiciones.join(` ${t('y', undefined, 'une una lista')} `) : t('ninguna condición') })
          : t('En este paso la condición solo documenta.')}
      </p>
      <div className="row">
        <div><label htmlFor={id('clases')}>{t('Clases de artículo')}</label><input id={id('clases')} value={(cond.clases ?? []).join(', ')} disabled={disabled} onChange={(e) => setCond('clases', e.target.value)} /></div>
        <div><label htmlFor={id('duenos')}>{t('Propietarios (clientes)')}</label><input id={id('duenos')} value={(cond.propietarios ?? []).join(', ')} disabled={disabled} onChange={(e) => setCond('propietarios', e.target.value)} /></div>
        <div><label htmlFor={id('zonas')}>{t('Zonas')}</label><input id={id('zonas')} value={(cond.zonas ?? []).join(', ')} disabled={disabled} onChange={(e) => setCond('zonas', e.target.value)} /></div>
      </div>
      <div><label htmlFor={id('nota')}>{t('Nota para el manual')}</label><input id={id('nota')} value={stage.nota ?? ''} maxLength={300} disabled={disabled} onChange={(e) => onChange({ nota: e.target.value || undefined })} /></div>
    </fieldset>
  );
}

/** Historial y vuelta atrás (a una versión vieja o a lo de fábrica). */
function Versions({ processId, warehouseCode, onDone }: { processId: string; warehouseCode?: string; onDone: () => Promise<void> }) {
  const { can } = useSession();
  const [rows, setRows] = useState<{ version: number; status: string; nota: string | null; avisos: number; created_at: string }[]>([]);
  const [motivo, setMotivo] = useState('');
  const [out, setOut] = useState<CommandResult | Error | null>(null);
  const load = useCallback(async () => setRows(await query('view.process_versions', { processId, warehouseCode })), [processId, warehouseCode]);
  useEffect(() => void load().catch(() => undefined), [load]);
  const back = async (toVersion?: number) => {
    try {
      setOut(await command('process.rollback', { processId, warehouseCode, toVersion, motivo }));
      await load();
      await onDone();
    } catch (e) {
      setOut(e as Error);
    }
  };
  return (
    <div style={{ marginTop: 12 }}>
      <h3>{t('Versiones')}</h3>
      <ResultNotice result={out} />
      <div><label htmlFor="pr-motivo">{t('Motivo para regresar')}</label><input id="pr-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div>
      {rows.length === 0 && <p className="muted small">{t('Este proceso no tiene versiones guardadas: vale lo de fábrica.')}</p>}
      {rows.length > 0 && (
        <table>
          <thead><tr><th scope="col">{t('Versión')}</th><th scope="col">{t('Estado')}</th><th scope="col">{t('Nota')}</th><th scope="col">{t('Avisos')}</th><th scope="col">{t('Guardada')}</th><th scope="col"><span className="sr-only">{t('Acciones')}</span></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.version}>
                <td>{r.version}</td><td><StatusBadge value={r.status} /></td><td>{r.nota}</td><td>{r.avisos}</td><td>{fechaHora(r.created_at)}</td>
                <td>{r.status !== 'published' && <button type="button" className="secondary" disabled={!can('process.publish') || motivo.trim().length < 5} onClick={() => void back(r.version)}>{t('Volver a la versión {version}', { version: r.version })}</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <button type="button" className="secondary" style={{ marginTop: 8 }} disabled={!can('process.publish') || motivo.trim().length < 5 || !rows.some((r) => r.status === 'published')} onClick={() => void back()}>
        {t('Volver a lo de fábrica (o al de la organización)')}
      </button>
    </div>
  );
}
