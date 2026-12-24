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

/** Una fila de la bitácora en palabras de la tabla: cuándo, qué, cómo terminó y el detalle. */
function activityRow(r: ActivityRow) {
  const ev = eventData(r);
  return {
    id: r.id,
    hora: new Date(r.created_at).toLocaleString(),
    tipo: r.kind === 'ack' ? 'confirmación' : r.kind,
    estado: r.status,
    detalle: JSON.stringify(Object.keys(ev).length ? ev : r.detail ?? {}).slice(0, 200),
  };
}

const STATE_LABEL = { conectado: 'Conectado', 'sin_señal': 'Sin señal', archivado: 'Archivado', en_navegador: 'En el navegador' } as const;

export function Equipos() {
  const { warehouse, can } = useSession();
  const [showArchived, setShowArchived] = useState(false);
  const list = useQuery<DeviceRow[]>('view.devices', listInput(warehouse, showArchived), !!warehouse);
  const [selected, setSelected] = useState<string | null>(null);
  // Cada 30 s se vuelve a pedir la lista para que "conectado / sin señal" esté al día.
  const [now, setNow] = useState(() => Date.now());
  const { reload } = list;
  useEffect(() => {
    const t = window.setInterval(() => {
      setNow(Date.now());
      void reload();
    }, 30_000);
    return () => window.clearInterval(t);
  }, [reload]);

  const states = (list.data ?? []).map((d) => deviceState(d, now));
  const rows = (list.data ?? []).map((d, i) => ({
    id: d.code,
    código: d.code,
    nombre: d.name,
    tipo: KIND_INFO[d.kind]?.label ?? d.kind,
    conexión: PROTOCOL_INFO[d.protocol]?.label ?? d.protocol,
    estado: STATE_LABEL[states[i]!],
    última_señal: BROWSER_PROTOCOLS.includes(d.protocol) ? '—' : sinceText(d.last_seen_at, now),
    almacén: d.warehouse_code ?? '',
  }));
  const current = list.data?.find((d) => d.code === selected) ?? null;
  const counts = states.reduce<Record<string, number>>((acc, st) => ((acc[st] = (acc[st] ?? 0) + 1), acc), {});

  return (
    <div>
      <PageHead icon="printer" title="Equipos" actions={can('device.manage') && <Link className="button" to="/equipos/conectar">Conectar un equipo</Link>}>
        Escáneres, impresoras, básculas, lectores RFID, bandas, voz, luces y robots conectados al almacén. Cada equipo tiene su token y todo lo que hace queda registrado.
      </PageHead>
      {!warehouse && <Notice kind="warn">Elige un almacén.</Notice>}
      {list.error && <Notice kind="err">{list.error.message}</Notice>}
      {list.data && (
        <p className="muted">
          {counts.conectado ?? 0} conectados · {counts['sin_señal'] ?? 0} sin señal · {counts.en_navegador ?? 0} en el navegador
          {showArchived ? ` · ${counts.archivado ?? 0} archivados` : ''}
        </p>
      )}
      <label className="check">
        <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Mostrar archivados
      </label>
      {list.data && (
        <DataTable rows={rows} name="equipos" columns={['código', 'nombre', 'tipo', 'conexión', 'estado', 'última_señal', 'almacén']}
          actions={(r) => (
            <button type="button" className="secondary" aria-label={`Ver ${String(r.código)}`} onClick={() => setSelected(String(r.código))}>Ver</button>
          )} />
      )}
      {list.data && !list.data.length && (
        <p>Aún no hay equipos. <Link to="/equipos/conectar">Conecta el primero con el asistente</Link>: te pregunta paso a paso.</p>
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
      setError(e instanceof ApiError ? e.message : 'No se pudo conectar con el servidor.');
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
    announce(r.ok ? `Respondió${r.latencyMs != null ? ` en ${r.latencyMs} milisegundos` : ''}.` : 'No respondió.', r.ok ? 'polite' : 'assertive');
    onChanged();
    await loadActivity();
  });
  const rotar = () => {
    if (!window.confirm(`¿Rotar el token de ${d.code}? El token anterior deja de servir: hay que poner el nuevo en el gateway o el sistema que usa este equipo.`)) return;
    void run(async () => {
      const r = doneResult(await devices.rotateToken(d.code));
      if (!r) return setInfo('El cambio quedó pendiente de aprobación.');
      setToken(r.token);
      announce('Token nuevo generado. Cópialo ahora.');
    });
  };
  const archivar = () => {
    const reason = window.prompt(`¿Por qué archivas ${d.code}? (por ejemplo: se descompuso, se vendió)`);
    if (!reason?.trim()) return;
    void run(async () => {
      const r = await devices.archive(d.code, reason.trim());
      if (r.status === 'pending_approval') return setInfo('El archivo quedó pendiente de aprobación.');
      setInfo('Equipo archivado. Su historial se conserva.');
      onChanged();
    });
  };

  return (
    <section className="card device-detail" aria-labelledby="equipo-titulo">
      <div className="row" style={{ alignItems: 'center' }}>
        <h2 id="equipo-titulo" ref={head} tabIndex={-1} style={{ flex: '1 1 auto' }}>{d.name} ({d.code})</h2>
        <button type="button" className="secondary" style={{ flex: '0 0 auto' }} onClick={onClose}>Cerrar detalle</button>
      </div>
      <dl className="shortcuts">
        <dt>Tipo</dt><dd>{KIND_INFO[d.kind]?.label ?? d.kind}</dd>
        <dt>Conexión</dt><dd>{PROTOCOL_INFO[d.protocol]?.label ?? d.protocol}</dd>
        <dt>Estado</dt><dd>{STATE_LABEL[state]}</dd>
        <dt>Última señal</dt><dd>{inBrowser ? 'Se conecta en cada pistola o computadora; no manda señal al servidor.' : sinceText(d.last_seen_at, now)}</dd>
        <dt>Almacén</dt><dd>{d.warehouse_code ?? 'Todos'}</dd>
      </dl>

      {state !== 'archivado' && (
        <div className="row">
          {!inBrowser && can('device.manage') && <button type="button" disabled={busy} onClick={probar}>Probar</button>}
          {can('device.manage') && <button type="button" className="secondary" disabled={busy} onClick={rotar}>Rotar token</button>}
          {can('device.manage') && <button type="button" className="secondary" disabled={busy} onClick={archivar}>Archivar</button>}
        </div>
      )}
      {inBrowser && state !== 'archivado' && (
        <p className="muted">Este equipo se prueba en la pantalla donde se conecta: en la pistola (Piso → Conectar escáner o báscula) o con el asistente.</p>
      )}
      <div role="status">{info && <Notice kind="ok" live={false}>{info}</Notice>}</div>
      <div role="alert">{error && <Notice kind="err" live={false}>{error}</Notice>}</div>
      {test && (test.ok ? (
        <Notice kind="ok" live={false}>Respondió{test.latencyMs != null ? ` en ${test.latencyMs} ms` : ''}. El equipo está bien conectado.</Notice>
      ) : (
        <div className="notice err" style={{ display: 'block' }}>
          <strong>No respondió.</strong> Revisa:
          <ul>{whatToCheck(d.protocol, test.reason ?? test.message).map((x) => <li key={x}>{x}</li>)}</ul>
          <p className="small">Motivo técnico: {test.reason ?? test.message}</p>
        </div>
      ))}
      {token && <TokenReveal token={token} label={`Token nuevo de ${d.code}`} />}

      <div className="row" style={{ alignItems: 'center', marginTop: 12 }}>
        <h3 style={{ flex: '1 1 auto' }}>Actividad reciente</h3>
        <button type="button" className="secondary" style={{ flex: '0 0 auto' }} onClick={() => void loadActivity()}>
          <Icon name="replenish" size={18} /> Actualizar
        </button>
      </div>
      {activity && (
        <>
          <h4>Lo que mandó el equipo</h4>
          <DataTable rows={activity.events.map(activityRow)} name={`eventos ${d.code}`} viewKey={false} />
          <h4>Lo que se le pidió</h4>
          <DataTable rows={activity.commands.map(activityRow)} name={`órdenes ${d.code}`} viewKey={false} />
        </>
      )}
    </section>
  );
}
