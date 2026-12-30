// Indicadores, análisis, andenes, cobro 3PL y asistente de IA.
import { useState } from 'react';
import { command, sendRaw, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { DataTable, Kpi, Notice, ResultNotice, PageHead } from '../components/ui';
import { t } from '../lib/i18n';

type Row = Record<string, unknown>;
const today = () => new Date().toISOString().slice(0, 10);

/** Valor de un indicador con su unidad; sin dato se muestra una raya. */
function valor(value: unknown, unit = '') {
  return value === null || value === undefined ? '—' : `${String(value)}${unit}`;
}

export function Reports() {
  const { warehouse } = useSession();
  const [days, setDays] = useState(30);
  const [tab, setTab] = useState<'kpis' | 'productivity' | 'slotting' | 'forecast' | 'anomalies'>('kpis');
  const on = !!warehouse;
  const kpis = useQuery<Row>('view.kpis', { warehouseCode: warehouse, days }, on && tab === 'kpis');
  const prod = useQuery('view.productivity', { warehouseCode: warehouse, days }, on && tab === 'productivity');
  const slot = useQuery<{ suggestions: Row[] }>('view.slotting', { warehouseCode: warehouse, days }, on && tab === 'slotting');
  const fc = useQuery('view.forecast', { warehouseCode: warehouse }, on && tab === 'forecast');
  const an = useQuery<{ people: Row[]; locations: Row[] }>('view.anomalies', { warehouseCode: warehouse, days }, on && tab === 'anomalies');
  const k = kpis.data ?? {};
  return (
    <div>
      <PageHead icon="chart" title={t('Indicadores')}>{t('Exactitud, cumplimiento, productividad, slotting, pronóstico y anomalías del almacén.')}</PageHead>
      <div className="row">
        <select value={tab} onChange={(e) => setTab(e.target.value as typeof tab)} aria-label={t('Reporte')}>
          <option value="kpis">{t('Indicadores')}</option>
          <option value="productivity">{t('Productividad')}</option>
          <option value="slotting">{t('Reubicación sugerida (slotting)')}</option>
          <option value="forecast">{t('Pronóstico de demanda')}</option>
          <option value="anomalies">{t('Ajustes fuera de lo normal')}</option>
        </select>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label={t('Periodo')}>
          {[7, 30, 90, 365].map((d) => <option key={d} value={d}>{t('Últimos {d} días', { d })}</option>)}
        </select>
      </div>
      {tab === 'kpis' && (
        <>
          {/* Mismas tarjetas .kpi que el resto de la app (toman el tema del almacén).
              Se dibujan cuando llegan los datos, para no mostrar rayas mientras carga. */}
          {kpis.data && (
            <div className="kpis" style={{ marginTop: 12 }}>
              <Kpi label={t('Pedidos embarcados')} value={valor(k.ordersShipped)} />
              <Kpi label={t('A tiempo')} value={valor(k.onTimePct, '%')} />
              <Kpi label={t('Cumplimiento (fill rate)')} value={valor(k.fillRatePct, '%')} />
              <Kpi label={t('Líneas perfectas')} value={valor(k.perfectLinesPct, '%')} />
              <Kpi label={t('Exactitud de inventario')} value={valor(k.inventoryAccuracyPct, '%')} />
              <Kpi label={t('Andén a ubicación')} value={valor(k.dockToStockHours, ' h')} />
              <Kpi label={t('Pedidos abiertos')} value={valor(k.openOrders)} />
              <Kpi label={t('Tareas abiertas')} value={valor(k.openTasks)} />
            </div>
          )}
          <h2>{t('Ajustes por tipo')}</h2>
          <p className="muted">{t('Los errores de captura (human_error) se ven aparte de las mermas reales (shrinkage, damage).')}</p>
          {Array.isArray(k.adjustmentsByCategory) && <DataTable rows={k.adjustmentsByCategory as Row[]} name="ajustes" />}
        </>
      )}
      {tab === 'productivity' && prod.data && <DataTable rows={prod.data} name="productividad" />}
      {tab === 'slotting' && slot.data && <DataTable rows={slot.data.suggestions} name="slotting" />}
      {tab === 'forecast' && fc.data && <DataTable rows={fc.data} name="pronostico" columns={['sku', 'dailyForecast', 'historyAvg', 'reorderPoint', 'safetyStock', 'method']} />}
      {tab === 'anomalies' && an.data && (
        <>
          <h2>{t('Personas')}</h2><DataTable rows={an.data.people} name="personas" />
          <h2>{t('Ubicaciones')}</h2><DataTable rows={an.data.locations} name="ubicaciones" />
        </>
      )}
      {[kpis, prod, slot, fc, an].map((q, i) => q.error && <Notice key={i} kind="err">{q.error.message}</Notice>)}
    </div>
  );
}

export function Docks() {
  const { warehouse } = useSession();
  const [date, setDate] = useState(today());
  const list = useQuery('view.dock_schedule', { warehouseCode: warehouse, date }, !!warehouse);
  const [f, setF] = useState({ dockLocationCode: '', kind: 'inbound', time: '09:00', minutes: 60, reference: '' });
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const run = async (name: string, input: unknown) => {
    try {
      setResult(await command(name, input));
    } catch (e) {
      setResult(e as Error);
    }
    await list.reload();
  };
  return (
    <div>
      <PageHead icon="truck" title={t('Andenes')}>{t('Citas de carga y descarga sin choques, y oportunidades de cross-dock.')}</PageHead>
      <div className="card row">
        <div><label htmlFor="d">{t('Día')}</label><input id="d" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <div><label htmlFor="dk">{t('Andén')}</label><input id="dk" value={f.dockLocationCode} onChange={(e) => setF({ ...f, dockLocationCode: e.target.value })} /></div>
        <div><label htmlFor="k">{t('Tipo')}</label><select id="k" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="inbound">{t('Llegada')}</option><option value="outbound">{t('Salida', undefined, 'tipo de cita')}</option></select></div>
        <div><label htmlFor="t">{t('Hora')}</label><input id="t" type="time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></div>
        <div><label htmlFor="m">{t('Minutos')}</label><input id="m" type="number" value={f.minutes} onChange={(e) => setF({ ...f, minutes: Number(e.target.value) })} /></div>
        <div><label htmlFor="r">{t('Referencia')}</label><input id="r" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></div>
        <button onClick={() => run('dock.schedule', { warehouseCode: warehouse, dockLocationCode: f.dockLocationCode, kind: f.kind,
          startsAt: new Date(`${date}T${f.time}`).toISOString(), minutes: f.minutes, reference: f.reference || undefined })}>{t('Agendar')}</button>
      </div>
      <ResultNotice result={result} />
      {list.data && <DataTable rows={list.data} name="citas" actions={(a) => ['scheduled', 'arrived'].includes(String(a.status)) ? (
        <select aria-label={t('Cambiar estado')} defaultValue="" onChange={(e) => e.target.value && run('dock.update', { appointmentId: a.id, status: e.target.value })}>
          <option value="">{t('Cambiar…')}</option><option value="arrived">{t('Llegó')}</option><option value="done">{t('Terminada')}</option>
          <option value="no_show">{t('No llegó')}</option><option value="cancelled">{t('Cancelada')}</option>
        </select>
      ) : null} />}
    </div>
  );
}

export function Billing() {
  const [from, setFrom] = useState(today().slice(0, 8) + '01');
  const [to, setTo] = useState(today());
  const [owner, setOwner] = useState('');
  const { warehouse } = useSession();
  const list = useQuery('view.billing', { from, to, ownerCode: owner || undefined });
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  return (
    <div>
      <PageHead icon="receipt" title={t('Cobro 3PL')}>{t('Tarifas por cliente y cargos por actividad y almacenaje, calculados del libro de movimientos.')}</PageHead>
      <p className="muted">{t('Los cargos salen de lo que pasó en el almacén y nunca se cobran dos veces. Las tarifas se fijan en Comandos → billing.rate_set.')}</p>
      <div className="card row">
        <div><label htmlFor="o">{t('Cliente (dueño)')}</label><input id="o" value={owner} onChange={(e) => setOwner(e.target.value)} /></div>
        <div><label htmlFor="f">{t('Desde')}</label><input id="f" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div><label htmlFor="t2">{t('Hasta')}</label><input id="t2" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        <button disabled={!owner} onClick={async () => {
          try {
            setResult(await command('billing.run', { ownerCode: owner, warehouseCode: warehouse, from, to }));
          } catch (e) {
            setResult(e as Error);
          }
          await list.reload();
        }}>{t('Calcular cargos')}</button>
      </div>
      <ResultNotice result={result} />
      {list.data && <DataTable rows={list.data} name="cobro" />}
    </div>
  );
}

export function Assistant() {
  const { warehouse } = useSession();
  const [text, setText] = useState('');
  const [mode, setMode] = useState<'ask' | 'propose'>('ask');
  const [out, setOut] = useState<Row | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <PageHead icon="sparkles" title={t('Asistente')}>{t('Pregunta en lenguaje natural. Solo lee datos; si propone un cambio, lo ensaya y tú decides.')}</PageHead>
      <div className="card">
        <select value={mode} onChange={(e) => setMode(e.target.value as 'ask' | 'propose')} style={{ maxWidth: 260 }} aria-label={t('Modo')}>
          <option value="ask">{t('Preguntar')}</option>
          <option value="propose">{t('Proponer una acción')}</option>
        </select>
        <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} style={{ marginTop: 8 }}
          placeholder={mode === 'ask' ? t('¿Qué lotes caducan este mes?') : t('Mueve 10 cajas de A-01 a B-02')} aria-label={t('Pregunta')} />
        <button disabled={busy || text.trim().length < 3} style={{ marginTop: 8 }} onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            // Si la lista de almacenes aún no carga, warehouse es null: se manda sin almacén
            // (el asistente busca en todos los que la persona puede ver).
            const warehouseCode = warehouse ?? undefined;
            setOut(await sendRaw<Row>(mode === 'ask' ? '/api/ai/ask' : '/api/ai/propose', mode === 'ask' ? { question: text, warehouseCode } : { instruction: text, warehouseCode }));
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}>{busy ? t('Pensando…') : t('Enviar')}</button>
      </div>
      {error && <Notice kind="err">{error}</Notice>}
      {out && mode === 'ask' && (
        <div className="card">
          <p><strong>{String(out.answer)}</strong></p>
          <p className="muted">{t('Consulta usada: {query}', { query: String(out.query) })}</p>
          {Array.isArray(out.rows) && <DataTable rows={out.rows as Row[]} name="respuesta" />}
        </div>
      )}
      {out && mode === 'propose' && (
        <div className="card">
          <p>{String(out.explanation)}</p>
          <pre>{out.command as string} {JSON.stringify(out.input, null, 2)}</pre>
          {Boolean(out.error) && <Notice kind="err">{String(out.error)}</Notice>}
          {Boolean(out.preview) && <Notice kind="ok">{t('El ensayo salió bien. Para hacerlo de verdad, ejecútalo en Comandos.')}</Notice>}
        </div>
      )}
    </div>
  );
}
