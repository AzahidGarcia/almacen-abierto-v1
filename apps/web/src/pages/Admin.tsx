// Pantallas de administración: aprobaciones, ajustes, auditoría, seguridad,
// comandos genéricos y la cola de lo que no se ha enviado.
import { ChatbotSettings } from './Chatbot';
import { useEffect, useState } from 'react';
import { command, query, sendRaw, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { discard, listQueue, onQueueChange, syncQueue, type QueuedCommand } from '../lib/offline';
import { useSession } from '../lib/session';
import { t } from '../lib/i18n';
import { DataTable, Notice, ResultNotice, PageHead } from '../components/ui';
import { SchemaForm } from '../components/SchemaForm';

export function Approvals() {
  const { me } = useSession();
  const list = useQuery('view.approvals', { status: 'pending' });
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const decide = async (id: unknown, decision: 'approve' | 'reject') => {
    const note = window.prompt(decision === 'approve' ? 'Nota (opcional)' : '¿Por qué se rechaza?') ?? undefined;
    try {
      setResult(await command('approval.decide', { approvalId: id, decision, note: note || undefined }));
    } catch (e) {
      setResult(e as Error);
    }
    await list.reload();
  };
  return (
    <div>
      <PageHead icon="approvals" title={t('approvals')}>Acciones grandes o sensibles que otra persona pidió. Revisa el impacto antes de aprobar: nadie puede aprobar lo suyo.</PageHead>
      <p className="muted">Lo que puede borrar, archivar o mover mucho inventario necesita que otra persona lo apruebe. Nadie aprueba lo suyo.</p>
      <ResultNotice result={result} />
      {list.data && (
        <DataTable rows={list.data} name="aprobaciones" columns={['command_name', 'reason', 'requested_by_name', 'requested_at', 'impact', 'payload']}
          actions={(r) => r.requested_by === me?.user?.id ? <span className="muted">Tuya</span> : (
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <button onClick={() => decide(r.id, 'approve')}>Aprobar</button>
              <button className="danger" onClick={() => decide(r.id, 'reject')}>Rechazar</button>
            </div>
          )} />
      )}
    </div>
  );
}

/** Ajustes con el valor vigente y de qué nivel sale (artículo, zona, almacén...). */
export function Settings() {
  const { warehouse } = useSession();
  const [sku, setSku] = useState('');
  const [loc, setLoc] = useState('');
  const list = useQuery('view.settings', { warehouseCode: warehouse ?? undefined, sku: sku || undefined, locationCode: loc || undefined });
  const [edit, setEdit] = useState<{ key: string; scopes: string[] } | null>(null);
  const [scope, setScope] = useState('org');
  const [scopeCode, setScopeCode] = useState('');
  const [value, setValue] = useState('');
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const save = async (dryRun: boolean) => {
    try {
      setResult(await command('setting.set', { key: edit!.key, scopeKind: scope, scopeCode: scopeCode || undefined, warehouseCode: warehouse, value: JSON.parse(value) }, { dryRun }));
      if (!dryRun) await list.reload();
    } catch (e) {
      setResult(e instanceof SyntaxError ? new Error('El valor debe ser JSON: un número, "texto", true/false, [lista] u {objeto}.') : (e as Error));
    }
  };
  return (
    <div>
      <PageHead icon="sliders" title={t('settings')}>Reglas del almacén por nivel, de la organización al artículo. Cada valor dice de qué nivel salió.</PageHead>
      <p className="muted">Gana el nivel más específico: artículo en este almacén → artículo → clase → ubicación → tipo de ubicación → zona → dueño → almacén → organización.</p>
      <div className="row card">
        <div><label htmlFor="ssku">Ver para el artículo</label><input id="ssku" value={sku} onChange={(e) => setSku(e.target.value)} /></div>
        <div><label htmlFor="sloc">y la ubicación</label><input id="sloc" value={loc} onChange={(e) => setLoc(e.target.value)} /></div>
      </div>
      {edit && (
        <div className="card">
          <h2>{edit.key}</h2>
          <div className="row">
            <div>
              <label htmlFor="sc">Nivel</label>
              <select id="sc" value={scope} onChange={(e) => setScope(e.target.value)}>
                {edit.scopes.map((s) => <option key={s}>{s}</option>)}
                {/* Artículo en este almacén: se permite donde el ajuste admite artículo y almacén. */}
                {edit.scopes.includes('item') && edit.scopes.includes('warehouse') && <option value="item_warehouse">item_warehouse (artículo en {warehouse ?? 'el almacén'})</option>}
              </select>
            </div>
            <div><label htmlFor="scc">{scope === 'item_warehouse' || scope === 'item' ? 'SKU' : 'Código del nivel (si no es organización)'}</label><input id="scc" value={scopeCode} onChange={(e) => setScopeCode(e.target.value)} /></div>
          </div>
          <label htmlFor="sv">Valor (JSON)</label>
          <textarea id="sv" rows={4} value={value} onChange={(e) => setValue(e.target.value)} />
          <ResultNotice result={result} />
          <div className="row" style={{ marginTop: 8 }}>
            <button className="secondary" onClick={() => save(true)}>{t('preview')}</button>
            <button onClick={() => save(false)}>{t('save')}</button>
            <button className="secondary" onClick={() => setEdit(null)}>{t('cancel')}</button>
          </div>
        </div>
      )}
      {list.data && (
        <DataTable rows={list.data.map((s) => ({ ...s, origen: `${(s.source as { scopeKind: string }).scopeKind}` }))} name="ajustes"
          columns={['key', 'label', 'value', 'origen', 'description']}
          actions={(r) => <button className="secondary" onClick={() => {
            setEdit({ key: String(r.key), scopes: r.scopes as string[] });
            setValue(JSON.stringify(r.value, null, 2));
            setScope((r.scopes as string[])[0] ?? 'org');
            setResult(null);
          }}>Cambiar</button>} />
      )}
      {/* Asistente de IA: proveedor, privacidad, límites y confirmación en producción. */}
      <ChatbotSettings />
    </div>
  );
}

export function Audit() {
  const list = useQuery('view.audit', { limit: 300 });
  const [verify, setVerify] = useState<unknown>(null);
  return (
    <div>
      <PageHead icon="fingerprint" title={t('audit')}>Quién hizo qué y cuándo. Cada registro está encadenado al anterior: si alguien altera el historial, la verificación lo detecta.</PageHead>
      <p className="muted">Cada registro queda sellado en una cadena: si alguien altera uno en la base, la verificación lo detecta.</p>
      <button onClick={async () => setVerify(await sendRaw('/api/audit/verify', {}).catch((e) => ({ error: e.message })))}>Verificar la cadena</button>
      {verify !== null && <pre>{JSON.stringify(verify, null, 2)}</pre>}
      {list.data && <DataTable rows={list.data} name="auditoria" columns={['occurred_at', 'actor_name', 'action', 'entity', 'entity_id', 'before', 'after', 'seal_seq']} />}
    </div>
  );
}

/** Lo que responde /api/version (ver apps/server/src/core/version.ts). */
interface VersionInfo {
  current: string;
  checkEnabled: boolean;
  updateAvailable: boolean;
  latest: { version: string; notes: string | null; url: string | null; security: boolean } | null;
  error: string | null;
}

/** Versión instalada y aviso cuando hay una nueva (si quien instala activó UPDATE_CHECK_URL). */
function VersionNotice() {
  const [v, setV] = useState<VersionInfo | null>(null);
  useEffect(() => {
    sendRaw<VersionInfo>('/api/version').then(setV).catch(() => setV(null));
  }, []);
  if (!v) return null;
  if (v.updateAvailable && v.latest) {
    return (
      <Notice kind="warn">
        Hay una versión nueva: {v.latest.version} (tienes la {v.current}).
        {v.latest.security && ' Incluye correcciones de seguridad: actualiza pronto.'}
        {' '}Para actualizar: respalda la base, baja la versión nueva y reinicia; las migraciones se aplican solas al arrancar.
        {v.latest.url && <> <a href={v.latest.url} target="_blank" rel="noreferrer noopener">Notas de la versión</a></>}
      </Notice>
    );
  }
  return (
    <p className="muted">
      Versión instalada: {v.current}.{' '}
      {v.checkEnabled ? (v.error ? `No se pudo revisar si hay una nueva: ${v.error}` : 'Estás en la más reciente.') : 'El aviso de versión nueva está apagado (define UPDATE_CHECK_URL en el servidor para activarlo).'}
    </p>
  );
}

export function Security() {
  const alerts = useQuery('view.security_alerts', { open: true });
  const [doctor, setDoctor] = useState<unknown>(null);
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  return (
    <div>
      <PageHead icon="lock" title={t('security')}>Alertas de actividad inusual, sesiones congeladas y llaves de API.</PageHead>
      <VersionNotice />
      <button className="secondary" onClick={async () => setDoctor(await sendRaw('/api/doctor').catch((e) => ({ error: e.message })))}>Diagnóstico de la instalación</button>
      {doctor !== null && <pre>{JSON.stringify(doctor, null, 2)}</pre>}
      <h2>Alertas abiertas</h2>
      <ResultNotice result={result} />
      {alerts.data && (
        <DataTable rows={alerts.data} name="alertas" columns={['created_at', 'kind', 'username', 'detail']} actions={(r) => (
          <button className="secondary" onClick={async () => {
            const note = window.prompt('¿Qué se revisó y qué se hizo?');
            if (!note) return;
            try {
              setResult(await command('security_alert.resolve', { id: r.id, note }));
            } catch (e) {
              setResult(e as Error);
            }
            await alerts.reload();
          }}>Resolver</button>
        )} />
      )}
    </div>
  );
}

/** Cualquier comando permitido, con formulario generado de su esquema y ensayo. */
export function Commands() {
  const { meta } = useSession();
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [out, setOut] = useState<CommandResult | Error | null>(null);
  const [busy, setBusy] = useState(false);
  // Textos propios de la organización (Diseñador → Textos de comandos): reemplazan la descripción visible.
  const [texts, setTexts] = useState<Record<string, { etiqueta?: string; descripcion?: string; ayuda?: string }>>({});
  useEffect(() => {
    void query<{ command: string; etiqueta?: string; descripcion?: string; ayuda?: string }[]>('view.command_texts', {})
      .then((rows) => setTexts(Object.fromEntries(rows.map((r) => [r.command, r])))).catch(() => undefined);
  }, []);
  const describe = (c: { name: string; description: string }) => texts[c.name]?.descripcion ?? c.description;
  const cmds = (meta?.commands ?? []).filter((c) => c.allowed && (c.name + describe(c) + (texts[c.name]?.etiqueta ?? '')).toLowerCase().includes(filter.toLowerCase()));
  const cmd = meta?.commands.find((c) => c.name === selected);
  return (
    <div>
      <PageHead icon="terminal" title={t('commands')}>Todo lo que el sistema sabe hacer, con un formulario por comando. Usa Ensayar para ver el resultado sin guardar nada.</PageHead>
      <div className="row">
        <div style={{ flex: '1 1 260px' }}>
          <input placeholder={t('search')} value={filter} onChange={(e) => setFilter(e.target.value)} aria-label={t('search')} />
          {/* La lista se desplaza: la región recibe foco para moverla con el teclado,
              y cada comando es un botón para elegirlo sin mouse (WCAG 2.1.1). */}
          <div className="table-wrap" style={{ marginTop: 8 }} tabIndex={0} role="region" aria-label="Lista de comandos">
            <table><tbody>
              {cmds.map((c) => (
                <tr key={c.name} onClick={() => (setSelected(c.name), setOut(null))} className={c.name === selected ? 'selected' : undefined} style={{ cursor: 'pointer' }}>
                  <td>
                    <button type="button" className="ghost" aria-pressed={c.name === selected} style={{ padding: '4px 0', justifyContent: 'flex-start' }}
                      onClick={() => (setSelected(c.name), setOut(null))}><strong>{texts[c.name]?.etiqueta ?? c.name}</strong></button>
                    {texts[c.name]?.etiqueta && <span className="muted small"> ({c.name})</span>}
                    {' '}{c.destructive && <span className="badge">aprobación</span>}<div className="muted">{describe(c)}</div>
                  </td>
                </tr>
              ))}
            </tbody></table>
          </div>
        </div>
        <div style={{ flex: '2 1 400px' }}>
          {cmd && (
            <div className="card">
              <h2>{texts[cmd.name]?.etiqueta ?? cmd.name}</h2>
              <p className="muted">{describe(cmd)} · {cmd.name} · capas: {cmd.layers.join(' → ')}</p>
              {texts[cmd.name]?.ayuda && <p>{texts[cmd.name]!.ayuda}</p>}
              <SchemaForm key={cmd.name} schema={cmd.input} busy={busy} onSubmit={async (input, dryRun) => {
                setBusy(true);
                try {
                  setOut(await command(cmd.name, input, { dryRun }));
                } catch (e) {
                  setOut(e as Error);
                } finally {
                  setBusy(false);
                }
              }} />
              <ResultNotice result={out} />
              {out && !(out instanceof Error) && 'result' in out && <pre>{JSON.stringify(out.result, null, 2)}</pre>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function Pending() {
  const [items, setItems] = useState<QueuedCommand[]>([]);
  const load = () => void listQueue().then(setItems);
  useEffect(() => {
    load();
    return onQueueChange(load);
  }, []);
  return (
    <div>
      <PageHead icon="cloud" title={t('pending')}>Lo que capturaste sin señal. Se envía solo al reconectar y nunca se duplica.</PageHead>
      <p className="muted">Movimientos capturados sin señal en este dispositivo. Se mandan solos al volver la red.</p>
      <button onClick={() => void syncQueue()}>Reintentar ahora</button>
      {!items.length && <Notice kind="ok">Todo enviado.</Notice>}
      {items.map((c) => (
        <div className="card" key={c.key}>
          <strong>{c.name}</strong> <span className="muted">{new Date(c.createdAt).toLocaleString()}</span>
          <pre>{JSON.stringify(c.input, null, 2)}</pre>
          {c.status === 'failed' && (
            <>
              {c.conflict
                ? <Notice kind="err">Conflicto: otra persona ya tomó o terminó lo mismo mientras no había red ({c.error}). No se aplicó y el inventario no se duplicó; revisa con tu supervisor.</Notice>
                : <Notice kind="err">El servidor lo rechazó: {c.error}. Revísalo y captúralo de nuevo si hace falta.</Notice>}
              <button className="secondary" onClick={() => discard(c.key)}>Quitar de la lista</button>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
