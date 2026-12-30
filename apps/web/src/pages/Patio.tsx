// Patio: mapa simple (áreas con cajones y puertas con su estado), alertas,
// movimientos pendientes, equipo dentro y las acciones diarias de la caseta
// y del supervisor. Las reglas viven en el servidor (patio.ts); aquí solo se muestra y se pide.
import { useState } from 'react';
import { command, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { DataTable, Empty, Kpi, Notice, PageHead, ResultNotice } from '../components/ui';
import { m, t } from '../lib/i18n';

type Eq = { number: string; carrier: string | null; loadState: string | null; status: string | null };
type Slot = { code: string; refrigerated: boolean; reservedFor: string | null; equipment: Eq | null };
type YardMap = {
  areas: { code: string; name: string; kind: string; slots: Slot[] }[];
  doors: { code: string; direction: string; refrigerated: boolean; state: string; blockedReason: string | null; appointment: string | null; reservedFor: string | null; equipment: Eq | null }[];
  gate: Record<string, unknown>[];
};
type Alert = { kind: string; severity: 'high' | 'medium' | 'low'; message: string };

// Cada mapa lleva un solo contexto ("Salida" es un área aquí y un sentido de puerta abajo): se pinta con ese mismo contexto.
const AREA: Record<string, string> = { entry: m('Entrada', 'área de patio'), exit: m('Salida', 'área de patio'), parking: m('Estacionamiento', 'área de patio'), empty: m('Vacíos', 'área de patio'), wash: m('Lavado', 'área de patio') };
const DOOR_STATE: Record<string, { text: string; badge: string }> = {
  free: { text: m('Libre'), badge: 'ok' }, occupied: { text: m('Ocupada'), badge: 'info' }, reserved: { text: m('Reservada'), badge: 'warn' }, blocked: { text: m('Bloqueada'), badge: 'err' },
};
const EQ_STATUS: Record<string, { text: string; badge: string }> = {
  in_yard: { text: m('En patio'), badge: 'ok' }, waiting: { text: m('En espera'), badge: 'warn' }, on_hold: { text: m('Retenido'), badge: 'err' },
};
const DIRECTION: Record<string, string> = { inbound: m('Entrada', 'sentido de puerta'), outbound: m('Salida', 'sentido de puerta'), both: m('Ambas', 'sentido de puerta') };
/** Nombre del área o del sentido en el idioma de la pantalla; si el dato no se conoce, sale tal cual. */
const nombreArea = (kind: string) => { const a = AREA[kind]; return a ? t(a, undefined, 'área de patio') : kind; };
const nombreSentido = (dir: string) => { const s = DIRECTION[dir]; return s ? t(s, undefined, 'sentido de puerta') : ''; };
const SEVERITY: Record<string, 'err' | 'warn' | 'ok'> = { high: 'err', medium: 'warn', low: 'ok' };

/** Tarjeta pequeña de un cajón o una puerta. */
function Spot({ code, sub, eq, badge }: { code: string; sub?: string; eq: Eq | null; badge?: { text: string; badge: string } }) {
  const st = eq?.status ? EQ_STATUS[eq.status] : undefined;
  return (
    <div className="kpi" style={{ padding: '8px 10px', minWidth: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
        <strong>{code}</strong>
        {badge && <span className={`badge ${badge.badge}`}>{t(badge.text)}</span>}
      </div>
      {sub && <div className="muted small">{sub}</div>}
      {eq ? (
        <div className="small">
          {eq.number} {eq.carrier ? `· ${eq.carrier}` : ''} · {eq.loadState === 'loaded' ? t('cargado') : t('vacío')}
          {st && <> <span className={`badge ${st.badge}`}>{t(st.text)}</span></>}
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

  const head = <PageHead icon="yard" title={t('Patio')}>{t('Remolques y contenedores entre la caseta y las puertas: dónde está cada uno, qué puertas están libres y qué necesita atención.')}</PageHead>;
  if (!warehouse) return <div>{head}<Notice kind="warn">{t('Elige un almacén.')}</Notice></div>;
  const m = map.data;
  const doors = m?.doors ?? [];
  const count = (s: string) => doors.filter((d) => d.state === s).length;
  const high = (alerts.data ?? []).filter((a) => a.severity === 'high').length;

  return (
    <div>
      {head}
      <div className="kpis">
        <Kpi label={t('Equipo en patio')} value={inside.data?.length ?? '—'} />
        <Kpi label={t('Puertas libres')} value={`${count('free')} de ${doors.length}`} />
        <Kpi label={t('Movimientos pendientes')} value={moves.data?.length ?? '—'} />
        <Kpi label={t('Alertas urgentes')} value={high} />
      </div>
      <ResultNotice result={result} />
      {(map.error || alerts.error) && <Notice kind="err">{(map.error ?? alerts.error)!.message}</Notice>}

      <h2>{t('Alertas')}</h2>
      {alerts.data?.length ? (
        <div className="stack">{alerts.data.map((a, i) => <Notice key={i} kind={SEVERITY[a.severity] ?? 'warn'}>{a.message}</Notice>)}</div>
      ) : <Empty icon="check">{t('Sin alertas en el patio.')}</Empty>}

      <h2>{t('Puertas')}</h2>
      <div className="kpis">
        {doors.map((d) => (
          <Spot key={d.code} code={d.code} eq={d.equipment} badge={DOOR_STATE[d.state]}
            sub={[nombreSentido(d.direction), d.refrigerated ? t('refrigerada') : '', d.appointment ? t('cita {appointment}', { appointment: d.appointment }) : '', d.reservedFor ? t('va {reservedFor}', { reservedFor: d.reservedFor }) : '', d.blockedReason ?? ''].filter(Boolean).join(' · ')} />
        ))}
      </div>
      {!doors.length && <Empty icon="truck">{t('Aún no hay puertas. Dalas de alta en Comandos → yard.door_set.')}</Empty>}

      <h2>{t('Áreas del patio')}</h2>
      {m?.areas.map((a) => (
        <details key={a.code} open>
          <summary>{t('{name} ({area}) · {n} de {total} ocupados', { name: a.name, area: nombreArea(a.kind), n: a.slots.filter((s) => s.equipment).length, total: a.slots.length })}</summary>
          <div className="kpis" style={{ marginTop: 8 }}>
            {a.slots.map((s) => (
              <Spot key={s.code} code={s.code} eq={s.equipment} sub={[s.refrigerated ? t('con corriente') : '', s.reservedFor ? t('va {reservedFor}', { reservedFor: s.reservedFor }) : ''].filter(Boolean).join(' · ')} />
            ))}
          </div>
        </details>
      ))}
      {!!m?.gate.length && (<><h3>{t('En caseta, sin cajón')}</h3><DataTable rows={m.gate} name="caseta" /></>)}

      <div className="grid" style={{ marginTop: 16 }}>
        {can('yard.check_in') && (
          <div className="card stack">
            <h3>{t('Entrada')}</h3>
            <div className="row">
              <div><label htmlFor="in-n">{t('Número', undefined, 'patio')}</label><input id="in-n" value={inF.number} onChange={(e) => setIn({ ...inF, number: e.target.value })} /></div>
              <div><label htmlFor="in-c">{t('Transportista')}</label><input id="in-c" value={inF.carrierCode} onChange={(e) => setIn({ ...inF, carrierCode: e.target.value })} /></div>
              <div><label htmlFor="in-l">{t('Carga')}</label>
                <select id="in-l" value={inF.loadState} onChange={(e) => setIn({ ...inF, loadState: e.target.value })}><option value="loaded">{t('Cargado')}</option><option value="empty">{t('Vacío')}</option></select></div>
              <div><label htmlFor="in-s">{t('Sello')}</label><input id="in-s" value={inF.sealNumber} onChange={(e) => setIn({ ...inF, sealNumber: e.target.value })} /></div>
              <div><label htmlFor="in-a">{t('Cita (referencia)')}</label><input id="in-a" value={inF.appointmentReference} onChange={(e) => setIn({ ...inF, appointmentReference: e.target.value })} /></div>
              <div><label htmlFor="in-p">{t('Placas')}</label><input id="in-p" value={inF.plate} onChange={(e) => setIn({ ...inF, plate: e.target.value })} /></div>
              <div><label htmlFor="in-d">{t('Operador', undefined, 'chofer')}</label><input id="in-d" value={inF.driverName} onChange={(e) => setIn({ ...inF, driverName: e.target.value })} /></div>
            </div>
            <button disabled={!inF.number} onClick={() => run('yard.check_in', inF)}>{t('Registrar entrada')}</button>
          </div>
        )}
        {can('yard.move_request') && (
          <div className="card stack">
            <h3>{t('Pedir movimiento')}</h3>
            <div className="row">
              <div><label htmlFor="mv-n">{t('Número', undefined, 'patio')}</label><input id="mv-n" value={mv.number} onChange={(e) => setMv({ ...mv, number: e.target.value })} /></div>
              <div><label htmlFor="mv-t">{t('Destino (puerta, cajón o "auto")')}</label><input id="mv-t" value={mv.to} onChange={(e) => setMv({ ...mv, to: e.target.value })} /></div>
            </div>
            <button disabled={!mv.number || !mv.to} onClick={() => {
              // "auto" o un código de puerta van como puerta; un cajón del mapa va como cajón.
              const isSlot = m?.areas.some((a) => a.slots.some((s) => s.code === mv.to));
              void run('yard.move_request', isSlot ? { number: mv.number, toSlotCode: mv.to } : { number: mv.number, toDoorCode: mv.to });
            }}>{t('Crear tarea para el patiero')}</button>
          </div>
        )}
        {can('yard.check_out') && (
          <div className="card stack">
            <h3>{t('Salida', undefined, 'patio')}</h3>
            <div className="row">
              <div><label htmlFor="out-n">{t('Número', undefined, 'patio')}</label><input id="out-n" value={outF.number} onChange={(e) => setOut({ ...outF, number: e.target.value })} /></div>
              <div><label htmlFor="out-s">{t('Sello')}</label><input id="out-s" value={outF.sealNumber} onChange={(e) => setOut({ ...outF, sealNumber: e.target.value })} /></div>
              <div><label htmlFor="out-r">{t('Motivo si sale cargado con lo que trajo')}</label><input id="out-r" value={outF.leaveLoadedReason} onChange={(e) => setOut({ ...outF, leaveLoadedReason: e.target.value })} /></div>
            </div>
            <button disabled={!outF.number} onClick={() => run('yard.check_out', outF)}>{t('Registrar salida')}</button>
          </div>
        )}
        {can('yard.door_block') && (
          <div className="card stack">
            <h3>{t('Bloquear o liberar puerta')}</h3>
            <div className="row">
              <div><label htmlFor="dr-c">{t('Puerta')}</label><input id="dr-c" value={door.code} onChange={(e) => setDoor({ ...door, code: e.target.value })} /></div>
              <div><label htmlFor="dr-r">{t('Motivo')}</label><input id="dr-r" value={door.reason} onChange={(e) => setDoor({ ...door, reason: e.target.value })} /></div>
            </div>
            <div className="row">
              <button className="secondary" disabled={!door.code || door.reason.length < 3} onClick={() => run('yard.door_block', { doorCode: door.code, reason: door.reason })}>{t('Bloquear', undefined, 'puerta')}</button>
              <button className="secondary" disabled={!door.code} onClick={() => run('yard.door_unblock', { doorCode: door.code })}>{t('Liberar', undefined, 'puerta')}</button>
            </div>
          </div>
        )}
      </div>

      <h2>{t('Movimientos pendientes')}</h2>
      {moves.data && (
        <DataTable rows={moves.data} name="movimientos-patio"
          columns={['status', 'priority', 'number', 'carrier', 'from_location', 'to_location', 'assigned_name', 'note']}
          actions={(r) => can('yard.move_cancel') ? (
            <button className="secondary" onClick={() => run('yard.move_cancel', { taskId: r.id, reason: 'Cancelado desde escritorio' })}>{t('Cancelar')}</button>
          ) : null} />
      )}

      <h2>{t('Equipo dentro')}</h2>
      {inside.data && (
        <DataTable rows={inside.data} name="equipo-patio"
          columns={['number', 'carrier', 'kind', 'load_state', 'status', 'place', 'appointment', 'seal_current', 'load_reference', 'dwellMinutes', 'detentionMinutes', 'hold_reason']}
          actions={(r) => can('yard.release') && ['waiting', 'on_hold'].includes(String(r.status)) ? (
            <button className="secondary" onClick={() => {
              const why = window.prompt(t('¿Por qué se libera {number}?', { number: String(r.number) }));
              if (why && why.trim().length >= 3) void run('yard.release', { number: r.number, carrierCode: r.carrier ?? undefined, reason: why.trim() });
            }}>{t('Liberar', undefined, 'remolque')}</button>
          ) : null} />
      )}
    </div>
  );
}
