// Labor: vista del supervisor (rendimiento por persona y turno, estándares y
// tiempo indirecto) y, para cualquiera con permiso, marcar su propio tiempo indirecto.
// El cálculo vive en el servidor (labor.ts); aquí solo se muestra.
import { useState } from 'react';
import { command, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { DataTable, Kpi, Notice, PageHead, ResultNotice } from '../components/ui';
import { t } from '../lib/i18n';
import { nombreValor } from '../lib/palabras';

type Perf = {
  username: string; person: string; shiftDate: string; shift: string; tasks: number; units: number;
  earnedMinutes: number; directMinutes: number; indirectMinutes: number; unaccountedMinutes: number; performancePct: number | null;
  indirectByReason: Record<string, number>; tasksWithoutStandard: number; tasksWithoutTime: number; estimatedTasks: number;
};

const today = () => new Date().toISOString().slice(0, 10);
const REASONS = ['junta', 'limpieza', 'espera', 'capacitacion', 'mantenimiento', 'descanso', 'otro'];

export function Labor() {
  const { warehouse, can } = useSession();
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const isSup = can('report.labor');
  const on = !!warehouse && isSup;
  const perf = useQuery<Perf[]>('view.labor_performance', { warehouseCode: warehouse, from, to }, on);
  const standards = useQuery('view.labor_standards', { warehouseCode: warehouse }, on);
  const indirect = useQuery('view.labor_indirect', { warehouseCode: warehouse, from, to }, on);
  // Quien no supervisa ve solo su propio rendimiento.
  const mine = useQuery<Perf[]>('view.my_labor', { warehouseCode: warehouse, from, to }, !!warehouse && !isSup && can('me.labor'));
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const [std, setStd] = useState({ taskKind: 'pick', fixedSeconds: 60, perUnitSeconds: 0, perLocationSeconds: 0 });
  const [reason, setReason] = useState('junta');

  const run = async (name: string, input: Record<string, unknown>) => {
    try {
      setResult(await command(name, input));
    } catch (e) {
      setResult(e as Error);
    }
    if (on) await Promise.all([perf.reload(), standards.reload(), indirect.reload()]);
  };

  const head = (
    <PageHead icon="stopwatch" title={t('Labor')}>
      {t('Rendimiento = tiempo estándar ganado entre tiempo real de las tareas. El tiempo indirecto (juntas, limpieza, espera) se registra con motivo y se ve aparte.')}
    </PageHead>
  );
  if (!warehouse) return <div>{head}<Notice kind="warn">{t('Elige un almacén.')}</Notice></div>;
  const rows = perf.data ?? [];
  const sum = (k: keyof Perf) => Math.round(rows.reduce((a, r) => a + Number(r[k] ?? 0), 0));
  const earned = rows.reduce((a, r) => a + r.earnedMinutes, 0);
  const direct = rows.reduce((a, r) => a + r.directMinutes, 0);

  return (
    <div>
      {head}
      <ResultNotice result={result} />

      {can('labor.indirect_start') && (
        <div className="card row">
          <div><label htmlFor="ir">{t('Mi tiempo indirecto')}</label>
            <select id="ir" value={reason} onChange={(e) => setReason(e.target.value)}>{REASONS.map((r) => <option key={r} value={r}>{nombreValor(r)}</option>)}</select></div>
          <button onClick={() => run('labor.indirect_start', { warehouseCode: warehouse, reason })}>{t('Empezar')}</button>
          <button className="secondary" onClick={() => run('labor.indirect_stop', {})}>{t('Terminar')}</button>
        </div>
      )}

      {!isSup && mine.data && (
        <>
          <h2>{t('Mi rendimiento de hoy')}</h2>
          <DataTable rows={mine.data} name="mi-rendimiento" columns={['shiftDate', 'shift', 'tasks', 'units', 'earnedMinutes', 'directMinutes', 'performancePct', 'indirectMinutes']} />
        </>
      )}

      {isSup && (
        <>
          <div className="row" style={{ marginTop: 12 }}>
            <div><label htmlFor="lf">{t('Desde')}</label><input id="lf" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
            <div><label htmlFor="lt">{t('Hasta')}</label><input id="lt" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          </div>
          {perf.error && <Notice kind="err">{perf.error.message}</Notice>}
          <div className="kpis" style={{ marginTop: 12 }}>
            <Kpi label={t('Rendimiento del periodo')} value={direct ? `${Math.round((earned / direct) * 100)} %` : '—'} hint={t('Aproximado: incluye tareas sin estándar')} />
            <Kpi label={t('Tareas')} value={sum('tasks')} />
            <Kpi label={t('Minutos indirectos')} value={sum('indirectMinutes')} />
            <Kpi label={t('Minutos sin registrar')} value={sum('unaccountedMinutes')} />
          </div>
          <h2>{t('Por persona y turno')}</h2>
          <DataTable name="rendimiento"
            rows={rows.map((r) => ({ ...r, indirectByReason: Object.entries(r.indirectByReason).map(([k, v]) => t('{motivo} {minutos} min', { motivo: k, minutos: v })).join(', ') }))}
            columns={['person', 'shiftDate', 'shift', 'tasks', 'units', 'earnedMinutes', 'directMinutes', 'performancePct', 'indirectMinutes', 'indirectByReason',
              'unaccountedMinutes', 'tasksWithoutStandard', 'estimatedTasks', 'tasksWithoutTime']} />
          <p className="muted small">
            {t('"Sin estándar": tareas de un tipo sin estándar definido (no suman al porcentaje). "Estimadas": tareas confirmadas sin tomarlas antes; su tiempo se cuenta desde la actividad anterior con tope.')}
          </p>

          <h2>{t('Estándares')}</h2>
          {can('labor.standard_set') && (
            <div className="card row">
              <div><label htmlFor="sk">{t('Tipo de tarea')}</label><input id="sk" value={std.taskKind} onChange={(e) => setStd({ ...std, taskKind: e.target.value })} /></div>
              <div><label htmlFor="sf">{t('Segundos fijos')}</label><input id="sf" type="number" value={std.fixedSeconds} onChange={(e) => setStd({ ...std, fixedSeconds: Number(e.target.value) })} /></div>
              <div><label htmlFor="su">{t('Por unidad')}</label><input id="su" type="number" value={std.perUnitSeconds} onChange={(e) => setStd({ ...std, perUnitSeconds: Number(e.target.value) })} /></div>
              <div><label htmlFor="sl">{t('Por ubicación')}</label><input id="sl" type="number" value={std.perLocationSeconds} onChange={(e) => setStd({ ...std, perLocationSeconds: Number(e.target.value) })} /></div>
              <button onClick={() => run('labor.standard_set', { warehouseCode: warehouse, ...std })}>{t('Guardar estándar')}</button>
            </div>
          )}
          {standards.data && <DataTable rows={standards.data} name="estandares" />}

          <h2>{t('Tiempo indirecto')}</h2>
          {indirect.data && (
            <DataTable rows={indirect.data} name="indirecto" columns={['person', 'reason', 'started_at', 'ended_at', 'minutes', 'note']}
              actions={(r) => can('labor.indirect_void') ? (
                <button className="secondary" onClick={() => {
                  const why = window.prompt(t('¿Por qué se anula este registro?'));
                  if (why && why.trim().length >= 3) void run('labor.indirect_void', { id: r.id, reason: why.trim() });
                }}>{t('Anular')}</button>
              ) : null} />
          )}
        </>
      )}
    </div>
  );
}
