// Pantalla Equipos (administración): lista de equipos externos registrados
// (escáneres, impresoras, básculas, RFID, bandas, voz, luces, robots), su
// estado y última señal, y el detalle de cada uno con su actividad reciente,
// probar, rotar token y archivar. Para dar de alta uno nuevo está el
// asistente "Conectar un equipo" (ConectarEquipo.tsx).
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { announce } from '../lib/announce';
import {
  BROWSER_PROTOCOLS, deviceState, devices, doneResult, KIND_INFO, listInput, PROTOCOL_INFO, sinceText, whatToCheck,
  eventData, type Activity, type ActivityRow, type DeviceRow, type TestResult,
} from '../lib/deviceApi';
import { DataTable, Notice, PageHead } from '../components/ui';
import { TokenReveal } from '../components/TokenReveal';
import { Icon } from '../components/Icon';
import { fechaHora, m, t, tn } from '../lib/i18n';
import { Trans } from '../components/Trans';

/** Una fila de la bitácora en palabras de la tabla: cuándo, qué, cómo terminó y el detalle. */
function activityRow(r: ActivityRow) {
  const ev = eventData(r);
  return {
    id: r.id,
    hora: fechaHora(r.created_at),
    tipo: r.kind === 'ack' ? t('confirmación') : r.kind,
    estado: r.status,
    detalle: JSON.stringify(Object.keys(ev).length ? ev : r.detail ?? {}).slice(0, 200),
  };
}

const STATE_LABEL = { conectado: m('Conectado'), 'sin_señal': m('Sin señal'), archivado: m('Archivado'), en_navegador: m('En el navegador') } as const;

export function Equipos() {
  const { warehouse, can } = useSession();
  const [showArchived, setShowArchived] = useState(false);
  const list = useQuery<DeviceRow[]>('view.devices', listInput(warehouse, showArchived), !!warehouse);
  const [selected, setSelected] = useState<string | null>(null);
  // Cada 30 s se vuelve a pedir la lista para que "conectado / sin señal" esté al día.
  const [now, setNow] = useState(() => Date.now());
  const { reload } = list;
  useEffect(() => {
    const espera = window.setInterval(() => {
      setNow(Date.now());
      void reload();
    }, 30_000);
    return () => window.clearInterval(espera);
  }, [reload]);

  const states = (list.data ?? []).map((d) => deviceState(d, now));
  const rows = (list.data ?? []).map((d, i) => ({
    id: d.code,
    código: d.code,
    nombre: d.name,
    tipo: t(KIND_INFO[d.kind]?.label ?? d.kind),
    conexión: t(PROTOCOL_INFO[d.protocol]?.label ?? d.protocol),
    estado: t(STATE_LABEL[states[i]!]),
    última_señal: BROWSER_PROTOCOLS.includes(d.protocol) ? '—' : sinceText(d.last_seen_at, now),
    almacén: d.warehouse_code ?? '',
  }));
  const current = list.data?.find((d) => d.code === selected) ?? null;
  const counts = states.reduce<Record<string, number>>((acc, st) => ((acc[st] = (acc[st] ?? 0) + 1), acc), {});

  return (
    <div>
      <PageHead icon="printer" title={t('Equipos')} actions={can('device.manage') && <Link className="button" to="/equipos/conectar">{t('Conectar un equipo')}</Link>}>
        {t('Escáneres, impresoras, básculas, lectores RFID, bandas, voz, luces y robots conectados al almacén. Cada equipo tiene su token y todo lo que hace queda registrado.')}
      </PageHead>
      {!warehouse && <Notice kind="warn">{t('Elige un almacén.')}</Notice>}
      {list.error && <Notice kind="err">{list.error.message}</Notice>}
      {list.data && (
        <p className="muted">
          {t('{conectado} conectados · {sin_senal} sin señal · {en_navegador} en el navegador', { conectado: counts.conectado ?? 0, sin_senal: counts['sin_señal'] ?? 0, en_navegador: counts.en_navegador ?? 0 })}
          {showArchived ? ` · ${tn(counts.archivado ?? 0, '{n} archivados', '{n} archivados')}` : ''}
        </p>
      )}
      <label className="check">
        <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> {t('Mostrar archivados')}
      </label>
      {list.data && (
        <DataTable rows={rows} name="equipos" columns={['código', 'nombre', 'tipo', 'conexión', 'estado', 'última_señal', 'almacén']}
          actions={(r) => (
            <button type="button" className="secondary" aria-label={t('Ver {codigo}', { codigo: String(r.código) })} onClick={() => setSelected(String(r.código))}>{t('Ver')}</button>
          )} />
      )}
      {list.data && !list.data.length && (
        <p><Trans t="Aún no hay equipos. <1>Conecta el primero con el asistente</1>: te pregunta paso a paso." partes={[<Link to="/equipos/conectar" />]} /></p>
      )}
      {current && <DeviceDetail key={current.code} device={current} now={now} onChanged={() => void list.reload()} onClose={() => setSelected(null)} />}
    </div>
  );
}

/** Detalle de un equipo: datos, probar, rotar token, archivar y actividad reciente. */
function DeviceDetail({ device: d, now, onChanged, onClose }: { device: DeviceRow; now: number; onChanged: () => void; onClose: () => void }) {
  const { can } = useSession();
  const head = useRef<HTMLHeadingElement>(null);
  const [test, setTest] = useState<TestResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [activity, setActivity] = useState<Activity | null>(null);
  const state = deviceState(d, now);
  const inBrowser = BROWSER_PROTOCOLS.includes(d.protocol);

  // Al abrir el detalle, el foco va a su título (el lector dice qué equipo es).
  useEffect(() => head.current?.focus(), []);
  const loadActivity = async () => {
    try {
      setActivity(await devices.activity(d.code));
    } catch (e) {
      setError((e as Error).message);
    }
  };
  // Carga la actividad una vez al abrir (el detalle se vuelve a montar al cambiar de equipo).
  useEffect(() => void loadActivity(), []);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('No se pudo conectar con el servidor.'));
    } finally {
      setBusy(false);
    }
  };

  const probar = () => run(async () => {
    setTest(null);
    // Espera unos segundos a que el equipo (o su gateway) confirme la prueba.
    const r = await devices.test(d.code);
    if (r.status === 'pending_approval') return setInfo(r.message);
    setTest(r);
    announce(r.ok ? (r.latencyMs != null ? t('Respondió en {ms} milisegundos.', { ms: r.latencyMs }) : t('Respondió.')) : t('No respondió.'), r.ok ? 'polite' : 'assertive');
    onChanged();
    await loadActivity();
  });
  const rotar = () => {
    if (!window.confirm(t('¿Rotar el token de {code}? El token anterior deja de servir: hay que poner el nuevo en el gateway o el sistema que usa este equipo.', { code: d.code }))) return;
    void run(async () => {
      const r = doneResult(await devices.rotateToken(d.code));
      if (!r) return setInfo(t('El cambio quedó pendiente de aprobación.'));
      setToken(r.token);
      announce(t('Token nuevo generado. Cópialo ahora.'));
    });
  };
  const archivar = () => {
    const reason = window.prompt(t('¿Por qué archivas {code}? (por ejemplo: se descompuso, se vendió)', { code: d.code }));
    if (!reason?.trim()) return;
    void run(async () => {
      const r = await devices.archive(d.code, reason.trim());
      if (r.status === 'pending_approval') return setInfo(t('El archivo quedó pendiente de aprobación.'));
      setInfo(t('Equipo archivado. Su historial se conserva.'));
      onChanged();
    });
  };

  return (
    <section className="card device-detail" aria-labelledby="equipo-titulo">
      <div className="row" style={{ alignItems: 'center' }}>
        <h2 id="equipo-titulo" ref={head} tabIndex={-1} style={{ flex: '1 1 auto' }}>{d.name} ({d.code})</h2>
        <button type="button" className="secondary" style={{ flex: '0 0 auto' }} onClick={onClose}>{t('Cerrar detalle')}</button>
      </div>
      <dl className="shortcuts">
        <dt>{t('Tipo')}</dt><dd>{t(KIND_INFO[d.kind]?.label ?? d.kind)}</dd>
        <dt>{t('Conexión')}</dt><dd>{t(PROTOCOL_INFO[d.protocol]?.label ?? d.protocol)}</dd>
        <dt>{t('Estado')}</dt><dd>{t(STATE_LABEL[state])}</dd>
        <dt>{t('Última señal')}</dt><dd>{inBrowser ? t('Se conecta en cada pistola o computadora; no manda señal al servidor.') : sinceText(d.last_seen_at, now)}</dd>
        <dt>{t('Almacén')}</dt><dd>{d.warehouse_code ?? t('Todos')}</dd>
      </dl>

      {state !== 'archivado' && (
        <div className="row">
          {!inBrowser && can('device.manage') && <button type="button" disabled={busy} onClick={probar}>{t('Probar')}</button>}
          {can('device.manage') && <button type="button" className="secondary" disabled={busy} onClick={rotar}>{t('Rotar token')}</button>}
          {can('device.manage') && <button type="button" className="secondary" disabled={busy} onClick={archivar}>{t('Archivar')}</button>}
        </div>
      )}
      {inBrowser && state !== 'archivado' && (
        <p className="muted">{t('Este equipo se prueba en la pantalla donde se conecta: en la pistola (Piso → Conectar escáner o báscula) o con el asistente.')}</p>
      )}
      <div role="status">{info && <Notice kind="ok" live={false}>{info}</Notice>}</div>
      <div role="alert">{error && <Notice kind="err" live={false}>{error}</Notice>}</div>
      {test && (test.ok ? (
        <Notice kind="ok" live={false}>{test.latencyMs != null ? t('Respondió en {ms} ms.', { ms: test.latencyMs }) : t('Respondió.')} {t('El equipo está bien conectado.')}</Notice>
      ) : (
        <div className="notice err" style={{ display: 'block' }}>
          <Trans t="<1>No respondió.</1> Revisa:" partes={[<strong />]} />
          <ul>{whatToCheck(d.protocol, test.reason ?? test.message).map((x) => <li key={x}>{x}</li>)}</ul>
          <p className="small">{t('Motivo técnico: {reason}', { reason: test.reason ?? test.message })}</p>
        </div>
      ))}
      {token && <TokenReveal token={token} label={t('Token nuevo de {code}', { code: d.code })} />}

      <div className="row" style={{ alignItems: 'center', marginTop: 12 }}>
        <h3 style={{ flex: '1 1 auto' }}>{t('Actividad reciente')}</h3>
        <button type="button" className="secondary" style={{ flex: '0 0 auto' }} onClick={() => void loadActivity()}>
          <Icon name="replenish" size={18} /> {t('Actualizar')}
        </button>
      </div>
      {activity && (
        <>
          <h4>{t('Lo que mandó el equipo')}</h4>
          <DataTable rows={activity.events.map(activityRow)} name={`eventos ${d.code}`} viewKey={false} />
          <h4>{t('Lo que se le pidió')}</h4>
          <DataTable rows={activity.commands.map(activityRow)} name={`órdenes ${d.code}`} viewKey={false} />
        </>
      )}
    </section>
  );
}
