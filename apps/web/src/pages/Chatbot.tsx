// Asistente conversacional (chatbot): panel lateral que se abre desde la barra
// de arriba en cualquier pantalla, y su configuración en Ajustes.
//
// Accesibilidad (WCAG 2.2 AA):
//   - Se abre y se cierra con un botón (aria-expanded); Escape lo cierra y el
//     foco regresa al botón. Al abrirse el foco va al campo del mensaje.
//   - La conversación es un registro vivo (role="log"): el lector de pantalla
//     lee cada respuesta nueva. Todo se usa con teclado; no hay gestos.
//   - Cada acción propuesta es una tarjeta con UN botón que dice qué ejecuta.
//
// Reglas (las aplica el servidor, aquí solo se muestran): el asistente usa
// tus permisos, nunca ejecuta nada sin que tú confirmes, en producción pide
// escribir CONFIRMAR (o la aprobación de otra persona) y todo queda en la
// bitácora. Las pruebas de escenarios nunca corren en producción.
import { useEffect, useId, useRef, useState } from 'react';
import { ApiError, command, sendRaw } from '../lib/api';
import { announce } from '../lib/announce';
import { useSession } from '../lib/session';
import { Icon } from '../components/Icon';
import { Notice } from '../components/ui';
import { m, t, tn } from '../lib/i18n';
import { Trans } from '../components/Trans';

type Intent = 'auto' | 'consulta' | 'accion' | 'guia' | 'error' | 'flujo' | 'escenarios';

// token: código de un solo uso que el servidor entrega con cada propuesta o
// plan; confirmar lo manda de vuelta (ver docs/manuales/chatbot.md, Seguridad).
interface Proposal {
  id: string; token: string; command: string; input: unknown; resumen: string; ejecutable: boolean;
  ensayo: { ok: boolean; status?: string; result?: unknown; error?: string };
  requiere: 'boton' | 'CONFIRMAR' | 'aprobacion';
}
interface PlanView {
  id: string; token: string; problemas: string[]; ambiente: { ok: boolean; motivo: string };
  escenarios: { nombre: string; pasos: { comando: string; esperado: string }[] }[];
}
interface Reply {
  sessionId: string; intent: Intent; answer: string; steps: string[]; sources: { fuente: string; titulo: string }[];
  rows: Record<string, unknown>[]; tools: { herramienta: string; nombre: string; ok: boolean; detalle?: string }[];
  proposals: Proposal[]; plan: PlanView | null; traceId: string | null;
}
interface Report {
  total: number; pasaron: number; fallaron: number; nota: string;
  escenarios: { nombre: string; paso: boolean; pasos: { n: number; comando: string; esperado: string; obtenido: string; mensaje: string; paso: boolean }[] }[];
}
export interface ChatStatus {
  enabled: boolean;
  provider: { kind: string; model: string; source: string; external: boolean } | null;
  problema: string | null;
  notice: { external: boolean; texto: string; queSale: string[] } | null;
  sendDataAuthorized: boolean; blockedByDataPolicy: boolean; allowUserChoice: boolean;
  myChoice: { provider: string | null; model: string | null } | null;
  limits: { user: number; org: number; usedUser: number; usedOrg: number };
  ambiente: string | null; productionLike: boolean; prodConfirmation: string;
  scenarios: { allowed: boolean; ok: boolean; motivo: string }; canPropose: boolean;
  tools: { viewErrors: boolean; viewTrace: boolean; flowValidate: boolean; flowSaveDraft: boolean; manuales: boolean };
}

type Entry = { kind: 'yo'; text: string } | { kind: 'bot'; reply: Reply } | { kind: 'error'; text: string };

const MODES: { value: Intent; label: string }[] = [
  { value: 'auto', label: m('Automático') },
  { value: 'consulta', label: m('Preguntar por datos') },
  { value: 'accion', label: m('Proponer una acción') },
  { value: 'guia', label: m('Guíame en un proceso') },
  { value: 'error', label: m('Rastrear un error') },
  { value: 'flujo', label: m('Diseñar un flujo') },
  { value: 'escenarios', label: m('Probar escenarios') },
];

const fmt = (v: unknown) => JSON.stringify(v, null, 2);

/** Aviso de qué datos salen del servidor con el proveedor actual. */
export function DataNotice({ status }: { status: ChatStatus }) {
  if (status.problema) return <Notice kind="warn">{status.problema}</Notice>;
  if (!status.notice) return null;
  if (!status.notice.external) return <Notice kind="ok" live={false}>{status.notice.texto}</Notice>;
  return (
    <Notice kind={status.blockedByDataPolicy ? 'err' : 'warn'} live={false}>
      <strong>{status.notice.texto}</strong>
      <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{status.notice.queSale.map((q) => <li key={q}>{q}</li>)}</ul>
      {status.blockedByDataPolicy && <p style={{ margin: '4px 0 0' }}>{t('Tu organización no lo ha autorizado (Ajustes → ai.send_data_external), así que el asistente no manda nada.')}</p>}
    </Notice>
  );
}

/** Tarjeta de confirmación: un botón por acción, con el comando, el resumen y el ensayo. */
function ProposalCard({ p }: { p: Proposal }) {
  const [text, setText] = useState('');
  const [state, setState] = useState<{ kind: 'ok' | 'err' | 'warn'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const id = useId();
  const confirm = async () => {
    setBusy(true);
    try {
      const out = await sendRaw<{ status: string; result: unknown }>('/api/chat/confirm', { proposalId: p.id, token: p.token, confirmText: p.requiere === 'CONFIRMAR' ? text : undefined });
      const msg = out.status === 'pendiente_aprobacion'
        ? t('Quedó pendiente de aprobación de otra persona (pantalla Aprobaciones).')
        : t('Listo: se ejecutó {command}.', { command: p.command });
      setState({ kind: out.status === 'pendiente_aprobacion' ? 'warn' : 'ok', text: msg });
      announce(msg);
    } catch (e) {
      setState({ kind: 'err', text: (e as Error).message });
      announce((e as Error).message, 'assertive');
    } finally {
      setBusy(false);
    }
  };
  const done = state?.kind === 'ok' || state?.kind === 'warn';
  return (
    <section className="card" aria-labelledby={`${id}-t`} style={{ margin: '8px 0' }}>
      <h3 id={`${id}-t`} style={{ margin: 0, fontSize: '1rem' }}><Trans t="Propuesta: <1/>" partes={[<code>{p.command}</code>]} /></h3>
      <p style={{ margin: '4px 0' }}>{p.resumen}</p>
      <details>
        <summary>{t('Ver la entrada exacta del comando')}</summary>
        <pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{fmt(p.input)}</pre>
      </details>
      {p.ensayo.ok
        ? <Notice kind="ok" live={false}>{p.ensayo.status === 'pending_approval' ? t('Ensayo sin guardar: pediría la aprobación de otra persona.') : t('Ensayo sin guardar: salió bien.')}</Notice>
        : <Notice kind="err" live={false}>{t('El ensayo falló: {error}', { error: p.ensayo.error })}</Notice>}
      {p.ensayo.ok && p.ensayo.result != null && (
        <details><summary>{t('Resultado del ensayo')}</summary><pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{fmt(p.ensayo.result)}</pre></details>
      )}
      {p.requiere === 'CONFIRMAR' && p.ejecutable && !done && (
        <div style={{ marginTop: 6 }}>
          <label htmlFor={`${id}-c`}>{t('Estás en producción: escribe CONFIRMAR para ejecutar')}</label>
          <input id={`${id}-c`} value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
        </div>
      )}
      {state && <Notice kind={state.kind}>{state.text}</Notice>}
      {!done && (
        <button style={{ marginTop: 6 }} disabled={!p.ejecutable || busy || (p.requiere === 'CONFIRMAR' && text.trim() !== 'CONFIRMAR')} onClick={confirm}>
          {p.requiere === 'aprobacion' ? t('Pedir aprobación para {command}', { command: p.command }) : t('Ejecutar {command}', { command: p.command })}
        </button>
      )}
    </section>
  );
}

/** Plan de escenarios: se muestra completo y se corre solo al confirmar. */
function PlanCard({ plan }: { plan: PlanView }) {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pasos = plan.escenarios.reduce((n, e) => n + e.pasos.length, 0);
  const runIt = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await sendRaw<Report>('/api/chat/scenarios/run', { planId: plan.id, token: plan.token });
      setReport(r);
      announce(t('Pruebas terminadas: {pasaron} de {total} escenarios pasaron.', { pasaron: r.pasaron, total: r.total }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="card" aria-label={t('Plan de pruebas de escenarios')} style={{ margin: '8px 0' }}>
      <h3 style={{ margin: 0, fontSize: '1rem' }}>{t('Plan:')} {tn(plan.escenarios.length, '{n} escenario(s)', '{n} escenario(s)')}, {tn(pasos, '{n} paso(s)', '{n} paso(s)')}</h3>
      <ol style={{ paddingLeft: 18 }}>
        {plan.escenarios.map((e) => <li key={e.nombre}>{e.nombre}: {e.pasos.map((p) => `${p.comando} (espera ${p.esperado})`).join(' → ')}</li>)}
      </ol>
      {plan.problemas.length > 0 && <Notice kind="err" live={false}><ul style={{ margin: 0, paddingLeft: 18 }}>{plan.problemas.map((p) => <li key={p}>{p}</li>)}</ul></Notice>}
      <Notice kind={plan.ambiente.ok ? 'ok' : 'warn'} live={false}>{plan.ambiente.motivo} {plan.ambiente.ok && t('Cada escenario se deshace al terminar: nada queda guardado.')}</Notice>
      {error && <Notice kind="err">{error}</Notice>}
      {!report && (
        <button disabled={busy || !plan.ambiente.ok || plan.problemas.length > 0} onClick={runIt}>
          {busy ? t('Corriendo…') : tn(plan.escenarios.length, 'Correr {n} escenario(s)', 'Correr {n} escenario(s)')}
        </button>
      )}
      {report && (
        <div>
          <p><strong>{t('{pasaron} de {total} pasaron.', { pasaron: report.pasaron, total: report.total })}</strong> {report.nota}</p>
          <table>
            <caption className="sr-only">{t('Resultado por escenario')}</caption>
            <thead><tr><th scope="col">{t('Escenario')}</th><th scope="col">{t('Resultado')}</th><th scope="col">{t('Detalle')}</th></tr></thead>
            <tbody>
              {report.escenarios.map((e) => (
                <tr key={e.nombre}>
                  <th scope="row">{e.nombre}</th>
                  <td><span className={`badge ${e.paso ? 'ok' : 'err'}`}>{e.paso ? t('pasó') : t('falló')}</span></td>
                  <td>{e.pasos.map((p) => `${t('{n}. {comando}: esperaba {esperado}, obtuvo {obtenido}', { n: p.n, comando: p.comando, esperado: p.esperado, obtenido: p.obtenido })}${p.mensaje ? ` (${p.mensaje})` : ''}`).join(' · ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function BotMessage({ reply }: { reply: Reply }) {
  return (
    <div>
      <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{reply.answer}</p>
      {reply.steps.length > 0 && <ol style={{ paddingLeft: 18 }}>{reply.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>}
      {reply.sources.length > 0 && <p className="muted" style={{ margin: '4px 0' }}>{t('Fuente: {sources}', { sources: reply.sources.map((s) => `${s.titulo} (${s.fuente})`).join('; ') })}</p>}
      {reply.rows.length > 0 && (
        <details><summary>{tn(reply.rows.length, 'Ver {n} registro(s) que usé', 'Ver {n} registro(s) que usé')}</summary><pre style={{ whiteSpace: 'pre-wrap', maxHeight: 240, overflow: 'auto' }}>{fmt(reply.rows.slice(0, 20))}</pre></details>
      )}
      {reply.tools.length > 0 && (
        <p className="muted" style={{ margin: '4px 0', fontSize: '.85em' }}>
          {t('Herramientas: {tools}', { tools: reply.tools.map((h) => `${h.herramienta}${h.nombre ? ` ${h.nombre}` : ''}${h.ok ? '' : ` ${t('(no disponible)')}`}`).join(' · ') })}
          {reply.traceId && <> · <Trans t="traza <1/>" partes={[<code>{reply.traceId}</code>]} /></>}
        </p>
      )}
      {reply.proposals.map((p) => <ProposalCard key={p.id} p={p} />)}
      {reply.plan && <PlanCard plan={reply.plan} />}
    </div>
  );
}

/** Proveedor personal (solo si la organización lo permite). */
function MyProvider({ status, onSaved }: { status: ChatStatus; onSaved: () => void }) {
  const [provider, setProvider] = useState(status.myChoice?.provider ?? '');
  const [model, setModel] = useState(status.myChoice?.model ?? '');
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <details style={{ margin: '6px 0' }}>
      <summary>{t('Mi proveedor de IA')}</summary>
      <label htmlFor="mi-prov">{t('Proveedor')}</label>
      <select id="mi-prov" value={provider} onChange={(e) => setProvider(e.target.value)}>
        <option value="">{t('El de mi organización')}</option>
        <option value="anthropic">Anthropic</option>
        <option value="openai-compatible">{t('Compatible con OpenAI')}</option>
        <option value="simulado">{t('Simulado')}</option>
      </select>
      <label htmlFor="mi-model">{t('Modelo (opcional)')}</label>
      <input id="mi-model" value={model} onChange={(e) => setModel(e.target.value)} />
      <button type="button" style={{ marginTop: 6 }} onClick={async () => {
        try {
          await command('me.set_ai_provider', { provider: provider || null, model: model.trim() || null });
          setMsg(t('Guardado.'));
          onSaved();
        } catch (e) {
          setMsg((e as Error).message);
        }
      }}>{t('Guardar')}</button>
      {msg && <p role="status">{msg}</p>}
    </details>
  );
}

/** El panel en sí (lo abre ChatPanelButton). */
function ChatPanel({ onClose }: { onClose: () => void }) {
  const { warehouse } = useSession();
  const [status, setStatus] = useState<ChatStatus | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [text, setText] = useState('');
  const [mode, setMode] = useState<Intent>('auto');
  const [busy, setBusy] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const logEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    input.current?.focus();
    sendRaw<ChatStatus>('/api/chat/status').then(setStatus).catch((e: Error) => setEntries([{ kind: 'error', text: e.message }]));
  }, []);
  // Con llaves a propósito: en Chrome reciente scrollIntoView regresa una promesa
  // y React la tomaría como función de limpieza (la pantalla se rompía).
  useEffect(() => { void logEnd.current?.scrollIntoView({ block: 'end' }); }, [entries]);

  const send = async () => {
    const message = text.trim();
    if (message.length < 2 || busy) return;
    setBusy(true);
    setEntries((e) => [...e, { kind: 'yo', text: message }]);
    setText('');
    try {
      const reply = await sendRaw<Reply>('/api/chat/message', { message, mode, sessionId, warehouseCode: warehouse });
      setSessionId(reply.sessionId);
      setEntries((e) => [...e, { kind: 'bot', reply }]);
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : t('No se pudo hablar con el asistente.');
      setEntries((x) => [...x, { kind: 'error', text: msg }]);
    } finally {
      setBusy(false);
      input.current?.focus();
    }
  };

  const disabled = !status?.enabled || !!status.problema || !!status.blockedByDataPolicy;
  return (
    <aside id="panel-asistente" aria-labelledby="titulo-asistente"
      style={{ position: 'fixed', top: 0, right: 0, bottom: 0, width: 'min(440px, 100vw)', background: 'var(--surface)', color: 'var(--text)',
        borderLeft: '1px solid var(--border)', boxShadow: 'var(--shadow)', zIndex: 50, display: 'flex', flexDirection: 'column' }}
      onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 'var(--space-3)', borderBottom: '1px solid var(--border)' }}>
        <Icon name="sparkles" />
        <h2 id="titulo-asistente" style={{ margin: 0, flex: 1, fontSize: '1.1rem' }}>{t('Asistente')}</h2>
        <button type="button" className="ghost" onClick={onClose} aria-label={t('Cerrar el asistente')}><Icon name="close" /></button>
      </header>
      <div style={{ padding: 'var(--space-3)', overflowY: 'auto', flex: 1 }}>
        {status && (
          <>
            {!status.enabled && <Notice kind="warn">{t('El asistente está apagado para tu organización (Ajustes → ai.enabled).')}</Notice>}
            <DataNotice status={status} />
            <p className="muted" style={{ fontSize: '.85em', margin: '4px 0' }}>
              {t('Usa tus permisos y nunca ejecuta nada sin tu confirmación.')}
              {status.provider && <> {t('Proveedor: {kind} · {model}.', { kind: status.provider.kind, model: status.provider.model })}</>}
              {' '}{t('Hoy llevas {usedUser} de {user} mensajes.', { usedUser: status.limits.usedUser, user: status.limits.user })}
              {status.productionLike && ` ${status.prodConfirmation === 'aprobacion'
                ? t('Producción: para ejecutar te pedirá la aprobación de otra persona.') : t('Producción: para ejecutar te pedirá escribir CONFIRMAR.')}`}
            </p>
          </>
        )}
        {status?.allowUserChoice && <MyProvider status={status} onSaved={() => void sendRaw<ChatStatus>('/api/chat/status').then(setStatus)} />}
        <div role="log" aria-live="polite" aria-label={t('Conversación con el asistente')}>
          {entries.map((e, i) => (
            <div key={i} style={{ margin: '10px 0' }}>
              {e.kind === 'yo' && <p style={{ margin: 0 }}><strong>{t('Tú:')}</strong> {e.text}</p>}
              {e.kind === 'error' && <Notice kind="err">{e.text}</Notice>}
              {e.kind === 'bot' && <><strong>{t('Asistente:')}</strong> <BotMessage reply={e.reply} /></>}
            </div>
          ))}
          {busy && <p className="muted">{t('Pensando…')}</p>}
        </div>
        <div ref={logEnd} />
      </div>
      <form style={{ padding: 'var(--space-3)', borderTop: '1px solid var(--border)' }} onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <label htmlFor="chat-modo">{t('Qué necesitas')}</label>
        <select id="chat-modo" value={mode} onChange={(e) => setMode(e.target.value as Intent)}>
          {MODES.filter((m) => (m.value !== 'accion' && m.value !== 'flujo') || status?.canPropose)
            .filter((m) => m.value !== 'escenarios' || status?.scenarios.allowed)
            .map((m) => <option key={m.value} value={m.value}>{t(m.label)}</option>)}
        </select>
        <label htmlFor="chat-texto" style={{ marginTop: 6, display: 'block' }}>
          {mode === 'escenarios' ? t('Mensaje (descripción o matriz CSV/JSON)') : t('Mensaje')}
        </label>
        <textarea id="chat-texto" ref={input} rows={mode === 'escenarios' ? 6 : 3} value={text} onChange={(e) => setText(e.target.value)}
          aria-describedby="chat-ayuda"
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void send(); } }}
          placeholder={mode === 'escenarios' ? 'escenario,datos,paso,comando,entrada,esperado,mensaje' : t('¿Cuánto hay de PAN? · ¿Cómo recibo una orden? · ¿Por qué falló mi último movimiento?')} />
        <p id="chat-ayuda" className="muted" style={{ fontSize: '.8em', margin: '2px 0 6px' }}>{t('Ctrl+Enter para enviar. Escape cierra el panel.')}</p>
        <button type="submit" disabled={busy || disabled || text.trim().length < 2}>{busy ? t('Pensando…') : t('Enviar')}</button>
      </form>
    </aside>
  );
}

/** Botón de la barra de arriba que abre y cierra el panel. Solo aparece con permiso ai.ask. */
export function ChatPanelButton() {
  const { can } = useSession();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  if (!can('ai.ask')) return null;
  const close = () => {
    setOpen(false);
    btn.current?.focus(); // el foco regresa a quien abrió el panel
  };
  return (
    <>
      <button ref={btn} type="button" className="ghost" aria-expanded={open} aria-controls="panel-asistente" onClick={() => (open ? close() : setOpen(true))}>
        <Icon name="sparkles" size={18} /> <span className="txt">{t('Asistente')}</span>
      </button>
      {open && <ChatPanel onClose={close} />}
    </>
  );
}

/** Configuración del asistente en Ajustes: proveedor, privacidad, límites y producción. */
export function ChatbotSettings() {
  const { can } = useSession();
  const [status, setStatus] = useState<ChatStatus | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [form, setForm] = useState({ provider: 'servidor', model: '', baseUrl: '', keyEnv: '' });
  const load = () => sendRaw<ChatStatus>('/api/chat/status').then(setStatus).catch(() => setStatus(null));
  useEffect(() => void load(), []);
  if (!can('setting.set') || !can('ai.ask')) return null;

  const set = async (key: string, value: unknown) => {
    try {
      await command('setting.set', { key, scopeKind: 'org', value });
      setMsg({ kind: 'ok', text: t('Guardado: {key}.', { key }) });
      await load();
    } catch (e) {
      setMsg({ kind: 'err', text: (e as Error).message });
    }
  };
  const saveProvider = async () => {
    await set('ai.provider', form.provider);
    await set('ai.model', form.model);
    await set('ai.base_url', form.baseUrl);
    await set('ai.api_key_env', form.keyEnv);
  };
  return (
    <section className="card" aria-labelledby="ajustes-asistente">
      <h2 id="ajustes-asistente">{t('Asistente de IA (chatbot)')}</h2>
      <p className="muted">{t('Opcional. Usa los permisos de cada persona, solo propone cambios y cada uno se confirma en pantalla. Las llaves viven en variables de entorno del servidor: aquí solo se escribe el NOMBRE de la variable.')}</p>
      {status && <DataNotice status={status} />}
      {status?.provider && <p><Trans t="Ahora: <1/> · {model} (elegido por: {source})." partes={[<strong>{status.provider.kind}</strong>]} vars={{ model: status.provider.model, source: status.provider.source }} /></p>}
      <div className="row">
        <label><input type="checkbox" checked={!!status?.enabled} onChange={(e) => void set('ai.enabled', e.target.checked)} /> {t('Encender el asistente')}</label>
        <label><input type="checkbox" checked={!!status?.sendDataAuthorized} onChange={(e) => void set('ai.send_data_external', e.target.checked)} /> {t('Autorizo mandar datos a un proveedor externo')}</label>
        <label><input type="checkbox" checked={!!status?.allowUserChoice} onChange={(e) => void set('ai.allow_user_choice', e.target.checked)} /> {t('Cada persona puede elegir su proveedor')}</label>
      </div>
      <fieldset style={{ marginTop: 8 }}>
        <legend>{t('Proveedor de la organización')}</legend>
        <div className="row">
          <div>
            <label htmlFor="ai-prov">{t('Proveedor')}</label>
            <select id="ai-prov" value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })}>
              <option value="servidor">{t('El del servidor (AI_PROVIDER)')}</option>
              <option value="anthropic">{t('Anthropic (API oficial)')}</option>
              <option value="openai-compatible">{t('Compatible con OpenAI (OpenAI, Ollama, vLLM, llama.cpp)')}</option>
              <option value="simulado">{t('Simulado (sin red, para probar)')}</option>
            </select>
          </div>
          <div><label htmlFor="ai-model">{t('Modelo (vacío = el del servidor; Anthropic: claude-opus-5-5)')}</label><input id="ai-model" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} /></div>
          <div><label htmlFor="ai-url">{t('Dirección (solo compatible con OpenAI)')}</label><input id="ai-url" value={form.baseUrl} placeholder={t('http://ollama.interno:11434/v1')} onChange={(e) => setForm({ ...form, baseUrl: e.target.value })} /></div>
          <div><label htmlFor="ai-key">{t('Variable con la llave')}</label><input id="ai-key" value={form.keyEnv} placeholder={t('AI_KEY_MI_EMPRESA')} onChange={(e) => setForm({ ...form, keyEnv: e.target.value })} /></div>
        </div>
        <button style={{ marginTop: 8 }} onClick={() => void saveProvider()}>{t('Guardar proveedor')}</button>
      </fieldset>
      <div className="row" style={{ marginTop: 8 }}>
        <div>
          <label htmlFor="ai-prod">{t('En producción, antes de ejecutar')}</label>
          <select id="ai-prod" value={status?.prodConfirmation ?? 'escribir'} onChange={(e) => void set('ai.prod_confirmation', e.target.value)}>
            <option value="escribir">{t('La persona escribe CONFIRMAR')}</option>
            <option value="aprobacion">{t('Otra persona aprueba')}</option>
          </select>
        </div>
        <div><label htmlFor="ai-lu">{t('Mensajes por persona al día')}</label><input id="ai-lu" type="number" min={0} defaultValue={status?.limits.user} key={`u${status?.limits.user}`} onBlur={(e) => void set('ai.daily_limit_user', Number(e.target.value))} /></div>
        <div><label htmlFor="ai-lo">{t('Mensajes por organización al día')}</label><input id="ai-lo" type="number" min={0} defaultValue={status?.limits.org} key={`o${status?.limits.org}`} onBlur={(e) => void set('ai.daily_limit_org', Number(e.target.value))} /></div>
      </div>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      {status && (
        <p className="muted" style={{ fontSize: '.85em' }}>
          {t('Herramientas: manuales {manuales} · errores recientes {errores} · trazas {trazas} · flujos {flujos} · escenarios: {motivo}', { manuales: status.tools.manuales ? t('sí') : t('no'), errores: status.tools.viewErrors ? 'view.errors' : t('bitácora de fallas'), trazas: status.tools.viewTrace ? t('sí') : t('no'), flujos: status.tools.flowValidate ? t('sí') : t('no disponible'), motivo: status.scenarios.motivo })}
        </p>
      )}
    </section>
  );
}
