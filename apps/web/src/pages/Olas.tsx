// Olas de surtido para el supervisor: plantillas guardadas, vista previa
// antes de liberar (pedidos, faltantes previstos y tareas por zona),
// liberación (con reabasto previo si la plantilla lo pide), detalle con
// excepciones de surtido, cancelación devolviendo todo y liberación continua
// sin ola. Todo pasa por comandos del servidor: aquí no hay reglas de negocio.
import { useState } from 'react';
import { ApiError, command, query, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { DataTable, Kpi, Notice, PageHead, ResultNotice } from '../components/ui';
import { m, t, tn } from '../lib/i18n';

const METHODS: [string, string][] = [
  ['discrete', m('Por pedido')], ['batch', m('Por lote (varios pedidos juntos)')], ['zone', m('Por zona')],
  ['zone_pass', m('Zona en relevo (el contenedor pasa de zona en zona)')], ['cluster', m('Carrito (cluster, un contenedor por pedido)')],
];

interface Preview {
  orders: number; lines: number; units: number; tasks: number; carts?: number; orderNumbers: string[];
  shortages: Record<string, unknown>[]; tasksByZone: Record<string, unknown>[];
}

export function Olas() {
  const { warehouse, can } = useSession();
  const templates = useQuery('view.wave_templates', { warehouseCode: warehouse }, !!warehouse);
  const waves = useQuery('view.waves', { warehouseCode: warehouse }, !!warehouse);
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  // Criterios de la ola: con plantilla o a mano.
  const [tpl, setTpl] = useState('');
  const [staging, setStaging] = useState('');
  const [method, setMethod] = useState('discrete');
  const [customer, setCustomer] = useState('');
  const [cutoff, setCutoff] = useState('');
  const [maxOrders, setMaxOrders] = useState('100');
  // Nueva plantilla.
  const [nt, setNt] = useState({ code: '', name: '', staging: '', method: 'discrete', customer: '', cutoff: '', replenishFirst: false, clusterSize: '6' });

  const criteria = () => ({
    warehouseCode: warehouse, templateCode: tpl || undefined, stagingLocationCode: staging || undefined,
    pickMethod: tpl ? undefined : method, customerCode: customer || undefined, cutoffTime: cutoff || undefined,
    maxOrders: maxOrders ? Number(maxOrders) : undefined,
  });

  const run = async <T,>(name: string, input: unknown): Promise<T | null> => {
    try {
      const out = await command<T>(name, input);
      setResult(out);
      await Promise.all([waves.reload(), templates.reload()]);
      return out.status === 'done' ? out.result : null;
    } catch (e) {
      setResult(e as Error);
      return null;
    }
  };

  const showDetail = async (waveId: string) => {
    try {
      setDetail(await query('view.wave_detail', { waveId }));
    } catch (e) {
      setResult(e as Error);
    }
  };

  if (!warehouse) return <Notice kind="warn">{t('Elige un almacén.')}</Notice>;
  return (
    <div>
      <PageHead icon="orders" title={t('Olas')}>
        {t('Agrupa pedidos para surtir: revisa antes qué saldría (faltantes y trabajo por zona), libera, sigue el avance y, si hace falta, desarma la ola devolviendo todo.')}
      </PageHead>
      <ResultNotice result={result} />

      <div className="card">
        <h2>{t('Planear una ola')}</h2>
        <div className="row">
          <div>
            <label htmlFor="ol-tpl">{t('Plantilla')}</label>
            <select id="ol-tpl" value={tpl} onChange={(e) => setTpl(e.target.value)}>
              <option value="">{t('Sin plantilla (criterios a mano)')}</option>
              {templates.data?.filter((x) => !x.archived_at).map((x) => <option key={String(x.code)} value={String(x.code)}>{String(x.code)} · {String(x.name)}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="ol-stg">{t('Ubicación de preparación')}</label>
            <input id="ol-stg" value={staging} onChange={(e) => setStaging(e.target.value)} placeholder={tpl ? t('La de la plantilla') : 'PACK-01'} />
          </div>
          {!tpl && (
            <div>
              <label htmlFor="ol-mth">{t('Método')}</label>
              <select id="ol-mth" value={method} onChange={(e) => setMethod(e.target.value)}>
                {METHODS.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
              </select>
            </div>
          )}
        </div>
        <div className="row">
          <div>
            <label htmlFor="ol-cli">{t('Cliente')}</label>
            <input id="ol-cli" value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder={t('Todos')} />
          </div>
          <div>
            <label htmlFor="ol-cut">{t('Hora de corte')}</label>
            <input id="ol-cut" type="time" value={cutoff} onChange={(e) => setCutoff(e.target.value)} />
          </div>
          <div>
            <label htmlFor="ol-max">{t('Máximo de pedidos')}</label>
            <input id="ol-max" type="number" min={1} value={maxOrders} onChange={(e) => setMaxOrders(e.target.value)} />
          </div>
        </div>
        <div className="row">
          <button className="secondary" onClick={async () => setPreview(await run<Preview>('wave.preview', criteria()))}>{t('Vista previa')}</button>
          <button onClick={async () => { await run('wave.plan', criteria()); setPreview(null); }}>{t('Planear ola')}</button>
        </div>
      </div>

      {preview && <PreviewCard p={preview} onClose={() => setPreview(null)} />}

      <h2>{t('Olas')}</h2>
      {waves.data && (
        <DataTable rows={waves.data} name="olas" actions={(r) => (
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            {r.status === 'planned' && <button className="secondary" onClick={async () => setPreview(await run<Preview>('wave.preview', { waveId: r.id }))}>{t('Vista previa')}</button>}
            {['planned', 'replenishing'].includes(String(r.status)) && <button onClick={() => run('wave.release', { waveId: r.id })}>{t('Liberar', undefined, 'ola')}</button>}
            {r.status === 'replenishing' && (
              <button className="secondary" onClick={() => run('wave.release', { waveId: r.id, ignoreReplenishment: true })}>{t('Liberar sin esperar reabasto')}</button>
            )}
            <button className="secondary" onClick={() => showDetail(String(r.id))}>{t('Detalle')}</button>
            {!['cancelled', 'completed'].includes(String(r.status)) && can('wave.cancel') && (
              <button className="secondary" onClick={() => {
                const reason = window.prompt(t('¿Por qué se cancela la ola? Lo surtido regresará a su ubicación con tareas de reacomodo.'));
                if (reason) void run('wave.cancel', { waveId: r.id, reason });
              }}>{t('Cancelar')}</button>
            )}
          </div>
        )} />
      )}

      {detail && (
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2>{t('Ola {wave_number}', { wave_number: String((detail.wave as Record<string, unknown>).wave_number) })}</h2>
            <button className="secondary" style={{ flex: '0 0 auto' }} onClick={() => setDetail(null)}>{t('Cerrar')}</button>
          </div>
          <div className="kpis">
            <Kpi label={t('Pedidos')} value={(detail.orders as unknown[]).length} />
            <Kpi label={t('Líneas')} value={String(detail.lines)} />
            <Kpi label={t('Unidades')} value={String(detail.units)} />
            <Kpi label={t('Excepciones')} value={(detail.exceptions as unknown[]).length} />
          </div>
          <h3>{t('Tareas por zona')}</h3>
          <DataTable rows={detail.tasksByZone as Record<string, unknown>[]} name="tareas-por-zona" />
          <h3>{t('Faltantes')}</h3>
          <DataTable rows={detail.shortages as Record<string, unknown>[]} name="faltantes" />
          <h3>{t('Excepciones de surtido')}</h3>
          <DataTable rows={detail.exceptions as Record<string, unknown>[]} name="excepciones" />
          <h3>{t('Pedidos')}</h3>
          <DataTable rows={detail.orders as Record<string, unknown>[]} name="pedidos-de-la-ola" />
        </div>
      )}

      <div className="card">
        <h2>{t('Liberación continua (sin ola)')}</h2>
        <p className="muted">{t('Toma los pedidos abiertos por prioridad y crea sus tareas de inmediato. Útil en e-commerce o en tienda, donde los pedidos llegan todo el día.')}</p>
        <div className="row">
          <button onClick={() => {
            if (!staging) return setResult(new ApiError('invalid', t('Indica la ubicación de preparación arriba.'), 422));
            void run('order.release', { warehouseCode: warehouse, stagingLocationCode: staging, maxOrders: Number(maxOrders) || 20 });
          }}>{t('Liberar siguientes pedidos')}</button>
        </div>
      </div>

      {can('wave.template_set') && (
        <div className="card">
          <h2>{t('Plantillas de ola')}</h2>
          {templates.data && <DataTable rows={templates.data} name="plantillas-de-ola" />}
          <h3>{t('Nueva plantilla (o actualizar por código)')}</h3>
          <div className="row">
            <div><label htmlFor="nt-code">{t('Código')}</label><input id="nt-code" value={nt.code} onChange={(e) => setNt({ ...nt, code: e.target.value })} /></div>
            <div><label htmlFor="nt-name">{t('Nombre')}</label><input id="nt-name" value={nt.name} onChange={(e) => setNt({ ...nt, name: e.target.value })} /></div>
            <div><label htmlFor="nt-stg">{t('Preparación')}</label><input id="nt-stg" value={nt.staging} onChange={(e) => setNt({ ...nt, staging: e.target.value })} placeholder={t('PACK-01')} /></div>
          </div>
          <div className="row">
            <div>
              <label htmlFor="nt-mth">{t('Método')}</label>
              <select id="nt-mth" value={nt.method} onChange={(e) => setNt({ ...nt, method: e.target.value })}>
                {METHODS.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
              </select>
            </div>
            <div><label htmlFor="nt-cli">{t('Cliente')}</label><input id="nt-cli" value={nt.customer} onChange={(e) => setNt({ ...nt, customer: e.target.value })} placeholder={t('Todos')} /></div>
            <div><label htmlFor="nt-cut">{t('Hora de corte')}</label><input id="nt-cut" type="time" value={nt.cutoff} onChange={(e) => setNt({ ...nt, cutoff: e.target.value })} /></div>
            <div><label htmlFor="nt-cs">{t('Pedidos por carrito')}</label><input id="nt-cs" type="number" min={1} max={50} value={nt.clusterSize} onChange={(e) => setNt({ ...nt, clusterSize: e.target.value })} /></div>
          </div>
          <label className="row" style={{ alignItems: 'center', gap: 8 }}>
            <input type="checkbox" style={{ flex: '0 0 auto', width: 'auto' }} checked={nt.replenishFirst} onChange={(e) => setNt({ ...nt, replenishFirst: e.target.checked })} />
            {t('Reabastecer las ubicaciones de surtido antes de liberar')}
          </label>
          <button onClick={() => run('wave.template_set', {
            warehouseCode: warehouse, code: nt.code, name: nt.name || nt.code, stagingLocationCode: nt.staging, pickMethod: nt.method,
            customerCode: nt.customer || undefined, cutoffTime: nt.cutoff || undefined, replenishFirst: nt.replenishFirst, clusterSize: Number(nt.clusterSize) || 6,
          })}>{t('Guardar plantilla')}</button>
        </div>
      )}
    </div>
  );
}

/** Lo que saldría si se libera la ola: nada de esto quedó guardado. */
function PreviewCard({ p, onClose }: { p: Preview; onClose: () => void }) {
  const missing = p.shortages.reduce((s, x) => s + Number(x.missing ?? 0), 0);
  return (
    <div className="card">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2>{t('Vista previa')}</h2>
        <button className="secondary" style={{ flex: '0 0 auto' }} onClick={onClose}>{t('Cerrar')}</button>
      </div>
      <p className="muted">{t('Así quedaría la ola si se libera ahora. No se guardó nada.')}</p>
      <div className="kpis">
        <Kpi label={t('Pedidos')} value={p.orders} />
        <Kpi label={t('Líneas')} value={p.lines} />
        <Kpi label={t('Unidades')} value={p.units} />
        <Kpi label={t('Tareas')} value={p.tasks} hint={p.carts ? tn(p.carts, '{n} carritos', '{n} carritos') : undefined} />
        <Kpi label={t('Faltante previsto')} value={missing} hint={missing ? t('unidades sin inventario') : t('todo alcanza')} />
      </div>
      {missing > 0 && <Notice kind="warn">{t('Hay faltantes previstos: revisa el reabasto o la decisión ante faltante antes de liberar.')}</Notice>}
      <h3>{t('Tareas por zona')}</h3>
      <DataTable rows={p.tasksByZone} name="vista-previa-zonas" />
      {p.shortages.length > 0 && (<><h3>{t('Faltantes previstos')}</h3><DataTable rows={p.shortages} name="vista-previa-faltantes" /></>)}
      <p className="muted small">{t('Pedidos: {orderNumbers}', { orderNumbers: p.orderNumbers.join(', ') })}</p>
    </div>
  );
}
