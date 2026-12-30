// Trabajo VAS: tareas de servicios de valor agregado (etiquetar, envolver,
// reacondicionar) y órdenes de armado o desarmado de kits.
// Llevar componentes y armar también se puede hacer en Piso (RF).
import { useState } from 'react';
import { command, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { DataTable, Notice, PageHead, ResultNotice } from '../components/ui';
import { m, t } from '../lib/i18n';

const KINDS: [string, string][] = [
  ['label', m('Etiquetar')], ['relabel', 'Re-etiquetar'], ['gift_wrap', m('Envolver para regalo')], ['light_assembly', m('Ensamble ligero')], ['other', m('Otro')],
];

export function VasWork() {
  const { warehouse, can } = useSession();
  const tasks = useQuery('view.vas_tasks', { warehouseCode: warehouse }, !!warehouse);
  const orders = useQuery('view.orders', { warehouseCode: warehouse }, !!warehouse && can('vas.instruction_add'));
  const workOrders = useQuery('view.work_orders', { warehouseCode: warehouse }, !!warehouse);
  const boms = useQuery('view.kit_boms', {}, can('view.kit_boms'));
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const [vas, setVas] = useState({ orderId: '', lineNo: '', kind: 'label', instructions: '' });
  const [wo, setWo] = useState({ kitSku: '', qty: '1', station: '', kind: 'kit' });

  const run = async (name: string, input: unknown) => {
    try {
      setResult(await command(name, input));
    } catch (e) {
      setResult(e as Error);
    }
    await Promise.all([tasks.reload(), workOrders.reload(), orders.reload()]);
  };

  if (!warehouse) return <Notice kind="warn">{t('Elige un almacén.')}</Notice>;
  // Solo pedidos que aún no se empacan pueden recibir VAS.
  const openOrders = (orders.data ?? []).filter((o) => !['packed', 'shipped', 'cancelled'].includes(String(o.status)));
  return (
    <div>
      <PageHead icon="gift" title={t('Trabajo VAS')}>
        {t('Servicios de valor agregado y armado de kits. Un pedido con VAS pendiente no se puede cerrar en empaque hasta terminarlo.')}
      </PageHead>
      <ResultNotice result={result} />

      <h2>{t('Tareas de VAS')}</h2>
      {tasks.error && <Notice kind="err">{tasks.error.message}</Notice>}
      {tasks.data && (
        <DataTable rows={tasks.data} name="tareas-vas"
          columns={['kind', 'status', 'order_number', 'line_no', 'sku', 'lot_code', 'serial', 'location', 'instructions', 'qty', 'done_qty', 'picked', 'assigned_name']}
          actions={(r) => (
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              {r.status === 'open' && <button className="secondary" onClick={() => run('vas.task_start', { taskId: r.id })}>{t('Iniciar')}</button>}
              {r.kind === 'recondition' ? (
                <>
                  <button onClick={() => run('vas.task_complete', { taskId: r.id, outcome: 'restock' })}>{t('Quedó apta')}</button>
                  <button className="secondary" onClick={() => run('vas.task_complete', { taskId: r.id, outcome: 'scrap' })}>{t('No sirve')}</button>
                </>
              ) : (
                <button onClick={() => run('vas.task_complete', { taskId: r.id })}>{t('Terminar')}</button>
              )}
              {r.kind !== 'recondition' && can('vas.task_cancel') && (
                <button className="secondary" onClick={() => {
                  const why = window.prompt(t('Motivo de la cancelación'));
                  if (why) void run('vas.task_cancel', { taskId: r.id, reason: why });
                }}>{t('Cancelar')}</button>
              )}
            </div>
          )} />
      )}

      {can('vas.instruction_add') && (
        <div className="card">
          <h2>{t('Agregar VAS a un pedido')}</h2>
          <div className="row">
            <div>
              <label htmlFor="vas-order">{t('Pedido')}</label>
              <select id="vas-order" value={vas.orderId} onChange={(e) => setVas({ ...vas, orderId: e.target.value })}>
                <option value="">{t('Elige…')}</option>
                {openOrders.map((o) => <option key={String(o.id)} value={String(o.id)}>{String(o.order_number)}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="vas-line">{t('Línea (vacío = todo el pedido)')}</label>
              <input id="vas-line" type="number" min={1} value={vas.lineNo} onChange={(e) => setVas({ ...vas, lineNo: e.target.value })} />
            </div>
            <div>
              <label htmlFor="vas-kind">{t('Servicio')}</label>
              <select id="vas-kind" value={vas.kind} onChange={(e) => setVas({ ...vas, kind: e.target.value })}>
                {KINDS.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
              </select>
            </div>
          </div>
          <label htmlFor="vas-ins">{t('Instrucciones')}</label>
          <input id="vas-ins" value={vas.instructions} onChange={(e) => setVas({ ...vas, instructions: e.target.value })} placeholder={t('Etiqueta de precio en la base')} />
          <button disabled={!vas.orderId} onClick={() => run('vas.instruction_add', {
            orderId: vas.orderId, lineNo: vas.lineNo ? Number(vas.lineNo) : undefined, kind: vas.kind, instructions: vas.instructions,
          })}>{t('Agregar')}</button>
        </div>
      )}

      <h2>{t('Órdenes de armado y desarmado')}</h2>
      {can('kit.order_create') && (
        <div className="card">
          <div className="row">
            <div>
              <label htmlFor="wo-kit">{t('Kit (SKU)')}</label>
              <input id="wo-kit" value={wo.kitSku} onChange={(e) => setWo({ ...wo, kitSku: e.target.value })} />
            </div>
            <div>
              <label htmlFor="wo-qty">{t('Cantidad')}</label>
              <input id="wo-qty" type="number" min={1} value={wo.qty} onChange={(e) => setWo({ ...wo, qty: e.target.value })} />
            </div>
            <div>
              <label htmlFor="wo-station">{t('Estación')}</label>
              <input id="wo-station" value={wo.station} onChange={(e) => setWo({ ...wo, station: e.target.value })} placeholder={t('KIT-01')} />
            </div>
            <div>
              <label htmlFor="wo-kind">{t('Tipo')}</label>
              <select id="wo-kind" value={wo.kind} onChange={(e) => setWo({ ...wo, kind: e.target.value })}>
                <option value="kit">{t('Armar')}</option>
                <option value="dekit">{t('Desarmar', undefined, 'kit')}</option>
              </select>
            </div>
          </div>
          <button onClick={() => run('kit.order_create', { warehouseCode: warehouse, kitSku: wo.kitSku, qty: Number(wo.qty), stationLocationCode: wo.station, kind: wo.kind })}>
            {t('Crear orden')}
          </button>
        </div>
      )}
      {workOrders.data && (
        <DataTable rows={workOrders.data} name="ordenes-armado"
          columns={['wo_number', 'kind', 'status', 'kit_sku', 'qty_planned', 'qty_done', 'station', 'bom_version']}
          actions={(r) => (
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              {r.kind === 'kit' && can('kit.build') && <button onClick={() => run('kit.build', { workOrderId: r.id, qty: 1 })}>{t('Armar 1')}</button>}
              {can('kit.order_cancel') && (
                <button className="secondary" onClick={() => {
                  const why = window.prompt(t('Motivo de la cancelación (los componentes sin usar vuelven a disponible)'));
                  if (why) void run('kit.order_cancel', { workOrderId: r.id, reason: why });
                }}>{t('Cancelar')}</button>
              )}
            </div>
          )} />
      )}

      {boms.data && (
        <>
          <h2>{t('Listas de materiales')}</h2>
          <p className="muted">{t('Se definen con kit.bom_set (Comandos). Cada cambio crea una versión nueva.')}</p>
          <DataTable rows={boms.data} name="listas-de-materiales" columns={['kit_sku', 'description', 'version', 'components']} />
        </>
      )}
    </div>
  );
}
