// Patio: mapa simple (áreas con cajones y puertas con su estado), alertas,
// movimientos pendientes, equipo dentro y las acciones diarias de la caseta
// y del supervisor. Las reglas viven en el servidor (patio.ts); aquí solo se muestra y se pide.
import { useState } from 'react';
import { command, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { DataTable, Empty, Kpi, Notice, PageHead, ResultNotice } from '../components/ui';

type Eq = { number: string; carrier: string | null; loadState: string | null; status: string | null };
type Slot = { code: string; refrigerated: boolean; reservedFor: string | null; equipment: Eq | null };
type YardMap = {
  areas: { code: string; name: string; kind: string; slots: Slot[] }[];
  doors: { code: string; direction: string; refrigerated: boolean; state: string; blockedReason: string | null; appointment: string | null; reservedFor: string | null; equipment: Eq | null }[];
  gate: Record<string, unknown>[];
};
type Alert = { kind: string; severity: 'high' | 'medium' | 'low'; message: string };

const AREA: Record<string, string> = { entry: 'Entrada', exit: 'Salida', parking: 'Estacionamiento', empty: 'Vacíos', wash: 'Lavado' };
const DOOR_STATE: Record<string, { text: string; badge: string }> = {
  free: { text: 'Libre', badge: 'ok' }, occupied: { text: 'Ocupada', badge: 'info' }, reserved: { text: 'Reservada', badge: 'warn' }, blocked: { text: 'Bloqueada', badge: 'err' },
};
const EQ_STATUS: Record<string, { text: string; badge: string }> = {
  in_yard: { text: 'En patio', badge: 'ok' }, waiting: { text: 'En espera', badge: 'warn' }, on_hold: { text: 'Retenido', badge: 'err' },
};
const DIRECTION: Record<string, string> = { inbound: 'Entrada', outbound: 'Salida', both: 'Ambas' };
const SEVERITY: Record<string, 'err' | 'warn' | 'ok'> = { high: 'err', medium: 'warn', low: 'ok' };

/** Tarjeta pequeña de un cajón o una puerta. */
function Spot({ code, sub, eq, badge }: { code: string; sub?: string; eq: Eq | null; badge?: { text: string; badge: string } }) {
  const st = eq?.status ? EQ_STATUS[eq.status] : undefined;
  return (
    <div className="kpi" style={{ padding: '8px 10px', minWidth: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
        <strong>{code}</strong>
        {badge && <span className={`badge ${badge.badge}`}>{badge.text}</span>}
      </div>
      {sub && <div className="muted small">{sub}</div>}
      {eq ? (
        <div className="small">
          {eq.number} {eq.carrier ? `· ${eq.carrier}` : ''} · {eq.loadState === 'loaded' ? 'cargado' : 'vacío'}
          {st && <> <span className={`badge ${st.badge}`}>{st.text}</span></>}
        </div>
      ) : <div className="muted small">—</div>}
    </div>
  );
}

export function Patio() {
  const { warehouse, can } = useSession();
  const on = !!warehouse;
  const map = useQuery<YardMap>('view.yard', { warehouseCode: warehouse }, on);
  const alerts = useQuery<Alert[]>('view.yard_alerts', { warehouseCode: warehouse }, on);
  const moves = useQuery('view.yard_moves', { warehouseCode: warehouse }, on);
  const inside = useQuery('view.yard_equipment', { warehouseCode: warehouse }, on);
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const [inF, setIn] = useState({ number: '', carrierCode: '', loadState: 'loaded', sealNumber: '', appointmentReference: '', plate: '', driverName: '' });
  const [mv, setMv] = useState({ number: '', to: 'auto' });
  const [outF, setOut] = useState({ number: '', sealNumber: '', leaveLoadedReason: '' });
  const [door, setDoor] = useState({ code: '', reason: '' });

  const reload = async () => Promise.all([map.reload(), alerts.reload(), moves.reload(), inside.reload()]);
  const run = async (name: string, input: Record<string, unknown>) => {
    // Los campos vacíos no se mandan: el servidor decide los valores por defecto.
    const clean = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== '' && v !== undefined));
    try {
      setResult(await command(name, { warehouseCode: warehouse, ...clean }));
    } catch (e) {
      setResult(e as Error);
    }
    await reload();
  };

  const head = <PageHead icon="yard" title="Patio">Remolques y contenedores entre la caseta y las puertas: dónde está cada uno, qué puertas están libres y qué necesita atención.</PageHead>;
  if (!warehouse) return <div>{head}<Notice kind="warn">Elige un almacén.</Notice></div>;
  const m = map.data;
  const doors = m?.doors ?? [];
  const count = (s: string) => doors.filter((d) => d.state === s).length;
  const high = (alerts.data ?? []).filter((a) => a.severity === 'high').length;

  return (
    <div>
      {head}
      <div className="kpis">
        <Kpi label="Equipo en patio" value={inside.data?.length ?? '—'} />
        <Kpi label="Puertas libres" value={`${count('free')} de ${doors.length}`} />
        <Kpi label="Movimientos pendientes" value={moves.data?.length ?? '—'} />
        <Kpi label="Alertas urgentes" value={high} />
      </div>
      <ResultNotice result={result} />
      {(map.error || alerts.error) && <Notice kind="err">{(map.error ?? alerts.error)!.message}</Notice>}

      <h2>Alertas</h2>
      {alerts.data?.length ? (
        <div className="stack">{alerts.data.map((a, i) => <Notice key={i} kind={SEVERITY[a.severity] ?? 'warn'}>{a.message}</Notice>)}</div>
      ) : <Empty icon="check">Sin alertas en el patio.</Empty>}

      <h2>Puertas</h2>
      <div className="kpis">
        {doors.map((d) => (
          <Spot key={d.code} code={d.code} eq={d.equipment} badge={DOOR_STATE[d.state]}
            sub={[DIRECTION[d.direction], d.refrigerated ? 'refrigerada' : '', d.appointment ? `cita ${d.appointment}` : '', d.reservedFor ? `va ${d.reservedFor}` : '', d.blockedReason ?? ''].filter(Boolean).join(' · ')} />
        ))}
      </div>
      {!doors.length && <Empty icon="truck">Aún no hay puertas. Dalas de alta en Comandos → yard.door_set.</Empty>}

      <h2>Áreas del patio</h2>
      {m?.areas.map((a) => (
        <details key={a.code} open>
          <summary>{a.name} ({AREA[a.kind] ?? a.kind}) · {a.slots.filter((s) => s.equipment).length} de {a.slots.length} ocupados</summary>
          <div className="kpis" style={{ marginTop: 8 }}>
            {a.slots.map((s) => (
              <Spot key={s.code} code={s.code} eq={s.equipment} sub={[s.refrigerated ? 'con corriente' : '', s.reservedFor ? `va ${s.reservedFor}` : ''].filter(Boolean).join(' · ')} />
            ))}
          </div>
        </details>
      ))}
      {!!m?.gate.length && (<><h3>En caseta, sin cajón</h3><DataTable rows={m.gate} name="caseta" /></>)}

      <div className="grid" style={{ marginTop: 16 }}>
        {can('yard.check_in') && (
          <div className="card stack">
            <h3>Entrada</h3>
            <div className="row">
              <div><label htmlFor="in-n">Número</label><input id="in-n" value={inF.number} onChange={(e) => setIn({ ...inF, number: e.target.value })} /></div>
              <div><label htmlFor="in-c">Transportista</label><input id="in-c" value={inF.carrierCode} onChange={(e) => setIn({ ...inF, carrierCode: e.target.value })} /></div>
              <div><label htmlFor="in-l">Carga</label>
                <select id="in-l" value={inF.loadState} onChange={(e) => setIn({ ...inF, loadState: e.target.value })}><option value="loaded">Cargado</option><option value="empty">Vacío</option></select></div>
              <div><label htmlFor="in-s">Sello</label><input id="in-s" value={inF.sealNumber} onChange={(e) => setIn({ ...inF, sealNumber: e.target.value })} /></div>
              <div><label htmlFor="in-a">Cita (referencia)</label><input id="in-a" value={inF.appointmentReference} onChange={(e) => setIn({ ...inF, appointmentReference: e.target.value })} /></div>
              <div><label htmlFor="in-p">Placas</label><input id="in-p" value={inF.plate} onChange={(e) => setIn({ ...inF, plate: e.target.value })} /></div>
              <div><label htmlFor="in-d">Operador</label><input id="in-d" value={inF.driverName} onChange={(e) => setIn({ ...inF, driverName: e.target.value })} /></div>
            </div>
            <button disabled={!inF.number} onClick={() => run('yard.check_in', inF)}>Registrar entrada</button>
          </div>
        )}
        {can('yard.move_request') && (
          <div className="card stack">
            <h3>Pedir movimiento</h3>
            <div className="row">
              <div><label htmlFor="mv-n">Número</label><input id="mv-n" value={mv.number} onChange={(e) => setMv({ ...mv, number: e.target.value })} /></div>
              <div><label htmlFor="mv-t">Destino (puerta, cajón o "auto")</label><input id="mv-t" value={mv.to} onChange={(e) => setMv({ ...mv, to: e.target.value })} /></div>
            </div>
            <button disabled={!mv.number || !mv.to} onClick={() => {
              // "auto" o un código de puerta van como puerta; un cajón del mapa va como cajón.
              const isSlot = m?.areas.some((a) => a.slots.some((s) => s.code === mv.to));
              void run('yard.move_request', isSlot ? { number: mv.number, toSlotCode: mv.to } : { number: mv.number, toDoorCode: mv.to });
            }}>Crear tarea para el patiero</button>
          </div>
        )}
        {can('yard.check_out') && (
          <div className="card stack">
            <h3>Salida</h3>
            <div className="row">
              <div><label htmlFor="out-n">Número</label><input id="out-n" value={outF.number} onChange={(e) => setOut({ ...outF, number: e.target.value })} /></div>
              <div><label htmlFor="out-s">Sello</label><input id="out-s" value={outF.sealNumber} onChange={(e) => setOut({ ...outF, sealNumber: e.target.value })} /></div>
              <div><label htmlFor="out-r">Motivo si sale cargado con lo que trajo</label><input id="out-r" value={outF.leaveLoadedReason} onChange={(e) => setOut({ ...outF, leaveLoadedReason: e.target.value })} /></div>
            </div>
            <button disabled={!outF.number} onClick={() => run('yard.check_out', outF)}>Registrar salida</button>
          </div>
        )}
        {can('yard.door_block') && (
          <div className="card stack">
            <h3>Bloquear o liberar puerta</h3>
            <div className="row">
              <div><label htmlFor="dr-c">Puerta</label><input id="dr-c" value={door.code} onChange={(e) => setDoor({ ...door, code: e.target.value })} /></div>
              <div><label htmlFor="dr-r">Motivo</label><input id="dr-r" value={door.reason} onChange={(e) => setDoor({ ...door, reason: e.target.value })} /></div>
            </div>
            <div className="row">
              <button className="secondary" disabled={!door.code || door.reason.length < 3} onClick={() => run('yard.door_block', { doorCode: door.code, reason: door.reason })}>Bloquear</button>
              <button className="secondary" disabled={!door.code} onClick={() => run('yard.door_unblock', { doorCode: door.code })}>Liberar</button>
            </div>
          </div>
        )}
      </div>

      <h2>Movimientos pendientes</h2>
      {moves.data && (
        <DataTable rows={moves.data} name="movimientos-patio"
          columns={['status', 'priority', 'number', 'carrier', 'from_location', 'to_location', 'assigned_name', 'note']}
          actions={(r) => can('yard.move_cancel') ? (
            <button className="secondary" onClick={() => run('yard.move_cancel', { taskId: r.id, reason: 'Cancelado desde escritorio' })}>Cancelar</button>
          ) : null} />
      )}

      <h2>Equipo dentro</h2>
      {inside.data && (
        <DataTable rows={inside.data} name="equipo-patio"
          columns={['number', 'carrier', 'kind', 'load_state', 'status', 'place', 'appointment', 'seal_current', 'load_reference', 'dwellMinutes', 'detentionMinutes', 'hold_reason']}
          actions={(r) => can('yard.release') && ['waiting', 'on_hold'].includes(String(r.status)) ? (
            <button className="secondary" onClick={() => {
              const why = window.prompt(`¿Por qué se libera ${String(r.number)}?`);
              if (why && why.trim().length >= 3) void run('yard.release', { number: r.number, carrierCode: r.carrier ?? undefined, reason: why.trim() });
            }}>Liberar</button>
          ) : null} />
      )}
    </div>
  );
}
