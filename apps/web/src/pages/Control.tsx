// Control de inventario para supervisión: programa de conteo, inventario
// físico, diferencias por aprobar, exactitud (IRA), retenciones, traspasos y
// reabasto. Lo que no tiene botón aquí (crear un traspaso, cambio de dueño,
// LPN) se hace desde la página Comandos con su formulario.
import { useState } from 'react';
import { command, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { DataTable, Kpi, Notice, PageHead, ResultNotice } from '../components/ui';
import { m, t } from '../lib/i18n';

type Tab = 'conteos' | 'diferencias' | 'exactitud' | 'retenciones' | 'traspasos' | 'reabasto';
const TABS: { id: Tab; label: string }[] = [
  { id: 'conteos', label: m('Conteos') },
  { id: 'diferencias', label: m('Diferencias por aprobar') },
  { id: 'exactitud', label: m('Exactitud (IRA)') },
  { id: 'retenciones', label: m('Retenciones') },
  { id: 'traspasos', label: m('Traspasos') },
  { id: 'reabasto', label: m('Reabasto') },
];

export function Control() {
  const { warehouse } = useSession();
  const [tab, setTab] = useState<Tab>('conteos');
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  // Ejecuta un comando y muestra el resultado (hecho, pendiente de aprobación o error).
  const run = async (name: string, input: unknown, after?: () => Promise<void>) => {
    try {
      setResult(await command(name, input));
    } catch (e) {
      setResult(e as Error);
    }
    if (after) await after();
  };
  return (
    <div>
      <PageHead icon="boxes" title={t('Control de inventario')}>
        {t('Conteos cíclicos y físicos, diferencias por aprobar, exactitud, retenciones, traspasos entre almacenes y reabasto.')}
      </PageHead>
      <div className="row" role="tablist" style={{ flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
        {TABS.map((tb) => (
          <button key={tb.id} role="tab" aria-selected={tab === tb.id} className={tab === tb.id ? '' : 'secondary'}
            style={{ flex: '0 0 auto' }} onClick={() => setTab(tb.id)}>{t(tb.label)}</button>
        ))}
      </div>
      <ResultNotice result={result} />
      {!warehouse ? <Notice kind="warn">{t('Elige un almacén arriba.')}</Notice> : (
        <>
          {tab === 'conteos' && <Counts warehouse={warehouse} run={run} />}
          {tab === 'diferencias' && <Review warehouse={warehouse} run={run} />}
          {tab === 'exactitud' && <Accuracy warehouse={warehouse} />}
          {tab === 'retenciones' && <Holds warehouse={warehouse} run={run} />}
          {tab === 'traspasos' && <Transfers warehouse={warehouse} run={run} />}
          {tab === 'reabasto' && <Replenish warehouse={warehouse} run={run} />}
        </>
      )}
    </div>
  );
}

type Run = (name: string, input: unknown, after?: () => Promise<void>) => Promise<void>;

function Counts({ warehouse, run }: { warehouse: string; run: Run }) {
  const plans = useQuery('view.count_plans', { warehouseCode: warehouse, status: 'open' });
  const calendar = useQuery('view.count_calendar', { warehouseCode: warehouse });
  const [zones, setZones] = useState('');
  const reload = async () => void (await Promise.all([plans.reload(), calendar.reload()]));
  const due = (calendar.data ?? []).filter((c) => c.due).length;
  return (
    <div>
      <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
        <Kpi label={t('Planes abiertos')} value={plans.data?.length ?? '…'} />
        <Kpi label={t('Artículos que ya toca contar')} value={calendar.data ? due : '…'} hint={t('según el programa ABC')} />
      </div>
      <div className="card">
        <h2>{t('Generar')}</h2>
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          <button style={{ flex: '0 0 auto' }} onClick={() => run('count.program_generate', { warehouseCode: warehouse }, reload)}>{t('Conteos del día (programa ABC)')}</button>
          <button className="secondary" style={{ flex: '0 0 auto' }} onClick={() => run('count.scan_triggers', { warehouseCode: warehouse }, reload)}>{t('Buscar conteos por evento')}</button>
        </div>
        <label htmlFor="fz">{t('Inventario físico: zonas separadas por coma (vacío = todo el almacén)')}</label>
        <div className="row">
          <input id="fz" value={zones} onChange={(e) => setZones(e.target.value)} placeholder={t('STO, PICK')} />
          <button className="secondary" style={{ flex: '0 0 auto' }} onClick={() => {
            if (!window.confirm(t('Esto congela las ubicaciones: nadie podrá mover inventario ahí hasta cerrar. ¿Continuar?'))) return;
            const zoneCodes = zones.split(',').map((z) => z.trim()).filter(Boolean);
            void run('count.physical_start', { warehouseCode: warehouse, name: t('Inventario físico {fecha}', { fecha: new Date().toISOString().slice(0, 10) }), zoneCodes: zoneCodes.length ? zoneCodes : undefined }, reload);
          }}>{t('Iniciar inventario físico')}</button>
        </div>
      </div>
      <h2>{t('Planes abiertos')}</h2>
      {plans.error && <Notice kind="err">{plans.error.message}</Notice>}
      {plans.data && (
        <DataTable rows={plans.data} name="planes-conteo"
          columns={['name', 'kind', 'blind', 'frozen', 'tasks', 'tasks_done', 'pending_review', 'abs_variance', 'abs_value']}
          actions={(p) => (
            <div className="row" style={{ gap: 4 }}>
              <button className="secondary" onClick={() => {
                const note = window.prompt(t('Nota de cierre'));
                if (note) void run('count.plan_close', { planId: p.id, note }, reload);
              }}>{t('Cerrar', undefined, 'terminar')}</button>
              <button className="secondary" onClick={() => {
                const reason = window.prompt(t('¿Por qué se cancela? (lo ya aplicado se queda)'));
                if (reason) void run('count.plan_cancel', { planId: p.id, reason }, reload);
              }}>{t('Cancelar')}</button>
            </div>
          )} />
      )}
      <h2>{t('Calendario del programa')}</h2>
      {calendar.data && calendar.data.length === 0 && <p className="muted">{t('Sin programa: defínelo con el comando count.program_set.')}</p>}
      {calendar.data && calendar.data.length > 0 && (
        <DataTable rows={calendar.data} name="calendario-conteo" columns={['sku', 'abc', 'every_days', 'last_counted', 'next_due', 'due', 'overdue_days']} />
      )}
    </div>
  );
}

function Review({ warehouse, run }: { warehouse: string; run: Run }) {
  const rows = useQuery('view.count_review', { warehouseCode: warehouse });
  return (
    <div>
      <p className="muted">{t('Aplicar ajusta el inventario a lo contado (puede pedir aprobación por cantidad o valor). Rechazar deja el sistema como está y puede pedir otro conteo.')}</p>
      {rows.error && <Notice kind="err">{rows.error.message}</Notice>}
      {rows.data && (
        <DataTable rows={rows.data} name="diferencias"
          columns={['plan_name', 'location', 'sku', 'lot_code', 'attempt', 'system_qty', 'counted_qty', 'variance', 'variance_value', 'counted_by_name']}
          actions={(r) => (
            <div className="row" style={{ gap: 4 }}>
              <button onClick={() => {
                const note = window.prompt(t('Nota del ajuste'), t('Diferencia de conteo revisada'));
                if (note) void run('count.apply_variances', { planId: r.plan_id, resultIds: [r.id], note }, rows.reload);
              }}>{t('Aplicar')}</button>
              <button className="secondary" onClick={() => {
                const note = window.prompt(t('¿Por qué se rechaza?'));
                if (note) void run('count.reject_variances', { planId: r.plan_id, resultIds: [r.id], note, recount: window.confirm(t('¿Pedir otro conteo de la ubicación?')) }, rows.reload);
              }}>{t('Rechazar')}</button>
            </div>
          )} />
      )}
    </div>
  );
}

function Accuracy({ warehouse }: { warehouse: string }) {
  const [groupBy, setGroupBy] = useState<'zone' | 'counter' | 'warehouse'>('zone');
  const [days, setDays] = useState(30);
  const rows = useQuery('view.count_accuracy', { warehouseCode: warehouse, groupBy, days });
  return (
    <div>
      <div className="row" style={{ gap: 8 }}>
        <select value={groupBy} onChange={(e) => setGroupBy(e.target.value as typeof groupBy)} aria-label={t('Agrupar por')} style={{ maxWidth: 220 }}>
          <option value="zone">{t('Por zona')}</option>
          <option value="counter">{t('Por persona')}</option>
          <option value="warehouse">{t('Almacén')}</option>
        </select>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label={t('Periodo')} style={{ maxWidth: 180 }}>
          {[7, 30, 90, 365].map((d) => <option key={d} value={d}>{t('Últimos {d} días', { d })}</option>)}
        </select>
      </div>
      <p className="muted">{t('IRA = renglones contados exactos (dentro de la tolerancia) entre renglones contados. También exactitud en unidades y en valor.')}</p>
      {rows.error && <Notice kind="err">{rows.error.message}</Notice>}
      {rows.data && <DataTable rows={rows.data} name="exactitud" />}
    </div>
  );
}

function Holds({ warehouse, run }: { warehouse: string; run: Run }) {
  const holds = useQuery('view.holds', { warehouseCode: warehouse });
  const [kind, setKind] = useState<'lot' | 'item' | 'owner' | 'location'>('item');
  const [target, setTarget] = useState('');
  const [lot, setLot] = useState('');
  const [reason, setReason] = useState('');
  const place = () => {
    const input: Record<string, unknown> = { kind, warehouseCode: warehouse, reasonCode: 'SUPERVISION', reason };
    if (kind === 'item' || kind === 'lot') input.sku = target;
    if (kind === 'lot') input.lotCode = lot;
    if (kind === 'owner') input.ownerCode = target;
    if (kind === 'location') input.locationCode = target;
    void run('inventory.hold_place', input, holds.reload);
  };
  return (
    <div>
      <div className="card">
        <h2>{t('Retener')}</h2>
        <p className="muted">{t('Lo retenido no se asigna a pedidos ni se usa para reabastecer, incluso lo que llegue después. Lo libera otra persona.')}</p>
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} aria-label={t('Tipo de retención')} style={{ maxWidth: 180 }}>
            <option value="item">{t('Artículo')}</option>
            <option value="lot">{t('Lote')}</option>
            <option value="owner">{t('Dueño')}</option>
            <option value="location">{t('Ubicación')}</option>
          </select>
          <input aria-label={t('Código')} placeholder={kind === 'owner' ? t('Dueño') : kind === 'location' ? t('Ubicación') : 'SKU'} value={target} onChange={(e) => setTarget(e.target.value)} />
          {kind === 'lot' && <input aria-label={t('Lote')} placeholder={t('Lote')} value={lot} onChange={(e) => setLot(e.target.value)} />}
          <input aria-label={t('Motivo')} placeholder={t('Motivo')} value={reason} onChange={(e) => setReason(e.target.value)} />
          <button style={{ flex: '0 0 auto' }} disabled={!target || reason.length < 5} onClick={place}>{t('Retener')}</button>
        </div>
      </div>
      {holds.error && <Notice kind="err">{holds.error.message}</Notice>}
      {holds.data && (
        <DataTable rows={holds.data} name="retenciones"
          columns={['kind', 'sku', 'lot_code', 'owner_code', 'location_code', 'reason', 'held_qty', 'placed_by_name', 'placed_at']}
          actions={(h) => (
            <button className="secondary" onClick={() => {
              const note = window.prompt(t('¿Por qué se libera?'));
              if (note) void run('inventory.hold_release', { holdId: h.id, note }, holds.reload);
            }}>{t('Liberar', undefined, 'retención')}</button>
          )} />
      )}
    </div>
  );
}

function Transfers({ warehouse, run }: { warehouse: string; run: Run }) {
  const list = useQuery('view.transfers', { warehouseCode: warehouse });
  return (
    <div>
      <p className="muted">
        {t('Se crean con el comando inventory.transfer_create y se envían con inventory.transfer_ship (página Comandos). En destino se reciben desde RF con "Recibir traspaso". Al cerrar, lo que siga en tránsito se explica.')}
      </p>
      {list.error && <Notice kind="err">{list.error.message}</Notice>}
      {list.data && (
        <DataTable rows={list.data} name="traspasos"
          columns={['number', 'from_warehouse', 'to_warehouse', 'status', 'qty', 'shipped', 'in_transit', 'received', 'damaged', 'over', 'lost', 'returned']}
          actions={(tr) => (tr.status === 'in_transit' || tr.status === 'receiving') ? (
            <div className="row" style={{ gap: 4 }}>
              <button className="secondary" onClick={() => {
                const note = window.prompt(t('Explica el faltante (se registra como pérdida en tránsito)'));
                if (note) void run('inventory.transfer_close', { transferId: tr.id, shortResolution: 'lost_in_transit', note }, list.reload);
              }}>{t('Cerrar: perdido')}</button>
              <button className="secondary" onClick={() => {
                const loc = window.prompt(t('Ubicación del almacén origen donde regresa'));
                const note = loc && window.prompt(t('Nota'));
                if (loc && note) void run('inventory.transfer_close', { transferId: tr.id, shortResolution: 'return_to_origin', returnLocationCode: loc, note }, list.reload);
              }}>{t('Cerrar: regresa')}</button>
            </div>
          ) : tr.status === 'open' ? (
            <button className="secondary" onClick={() => {
              const reason = window.prompt(t('¿Por qué se cancela?'));
              if (reason) void run('inventory.transfer_cancel', { transferId: tr.id, reason }, list.reload);
            }}>{t('Cancelar')}</button>
          ) : null} />
      )}
    </div>
  );
}

function Replenish({ warehouse, run }: { warehouse: string; run: Run }) {
  const rules = useQuery('view.replenish_rules', { warehouseCode: warehouse });
  const suggestions = useQuery('view.consolidation', { warehouseCode: warehouse });
  return (
    <div>
      <button style={{ marginBottom: 8 }} onClick={() => run('replenish.generate', { warehouseCode: warehouse }, rules.reload)}>{t('Generar reabasto')}</button>
      {rules.error && <Notice kind="err">{rules.error.message}</Notice>}
      {rules.data && (
        <DataTable rows={rules.data} name="reabasto"
          actions={(r) => (
            <button className="secondary" onClick={() => run('replenish.urgent', { warehouseCode: warehouse, locationCode: r.location_code, sku: r.sku }, rules.reload)}>{t('Urgente')}</button>
          )} />
      )}
      <h2>{t('Consolidar ubicaciones medio vacías')}</h2>
      {suggestions.data && (
        <DataTable rows={suggestions.data} name="consolidacion"
          actions={(s) => (
            <button className="secondary" onClick={() => run('inventory.consolidation_task', {
              warehouseCode: warehouse, fromLocationCode: s.from_location, toLocationCode: s.to_location, sku: s.sku, lotCode: s.lot_code ?? undefined,
            }, suggestions.reload)}>{t('Crear tarea')}</button>
          )} />
      )}
    </div>
  );
}
