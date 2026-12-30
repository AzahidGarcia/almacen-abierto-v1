// Pantallas de escritorio para la operación: inventario, tareas, pedidos y empaque.
import { useState } from 'react';
import { command, query, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { t } from '../lib/i18n';
import { DataTable, Notice, ResultNotice, PageHead } from '../components/ui';
import { ScanField } from '../rf/ScanField';
import { formatKg, useLocalDevices } from '../lib/devices';
import { ConnectLocalDevices, DeviceIndicator } from '../components/LocalDevices';
import { Trans } from '../components/Trans';
import { nombreValor } from '../lib/palabras';

export function Inventory() {
  const { warehouse } = useSession();
  const [code, setCode] = useState('');
  // En celular se cargan 100 saldos, no 500: con miles de artículos (tienda de
  // conveniencia) la lista completa pesaba ~160 KB. Para lo demás, el buscador.
  const [chico] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 700px)').matches);
  const inv = useQuery('view.inventory', { warehouseCode: warehouse, limit: chico ? 100 : 500 }, !!warehouse);
  const [lookup, setLookup] = useState<unknown>(null);
  return (
    <div>
      <PageHead icon="boxes" title={t('Inventario')}>{t('Saldos por ubicación, artículo, lote y estado. Cada saldo se explica con movimientos que no se pueden borrar.')}</PageHead>
      <div className="card">
        <label htmlFor="lk">{t('¿Qué es este código? (ubicación, artículo o LPN)')}</label>
        <div className="row">
          <input id="lk" value={code} onChange={(e) => setCode(e.target.value)} />
          <button style={{ flex: '0 0 auto' }} onClick={async () => setLookup(await query('view.lookup', { warehouseCode: warehouse, code }))}>{t('Buscar')}</button>
        </div>
        {lookup !== null && <pre>{JSON.stringify(lookup, null, 2)}</pre>}
      </div>
      {inv.error && <Notice kind="err">{inv.error.message}</Notice>}
      {inv.data && <DataTable rows={inv.data} name="inventario" />}
    </div>
  );
}

export function Tasks() {
  const { warehouse } = useSession();
  const [kind, setKind] = useState('');
  const tasks = useQuery('view.tasks', { warehouseCode: warehouse, kind: kind || undefined }, !!warehouse);
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  return (
    <div>
      <PageHead icon="tasks" title={t('Tareas')}>{t('Trabajo de piso pendiente: acomodo, surtido, conteo, reabasto y movimientos.')}</PageHead>
      <select value={kind} onChange={(e) => setKind(e.target.value)} style={{ maxWidth: 240 }} aria-label={t('Tipo de tarea')}>
        <option value="">{t('Todas')}</option>
        {['putaway', 'pick', 'count', 'replenish', 'move'].map((k) => <option key={k} value={k}>{nombreValor(k)}</option>)}
      </select>
      <ResultNotice result={result} />
      {tasks.data && (
        <DataTable rows={tasks.data} name="tareas"
          columns={['kind', 'status', 'priority', 'from_location', 'to_location', 'sku', 'lot_code', 'qty', 'done_qty', 'assigned_name']}
          actions={(r) => (
            <button className="secondary" onClick={async () => {
              try {
                setResult(await command('task.cancel', { taskId: r.id, reason: 'Cancelada desde escritorio' }));
                await tasks.reload();
              } catch (e) {
                setResult(e as Error);
              }
            }}>{t('Cancelar')}</button>
          )} />
      )}
    </div>
  );
}

export function Orders() {
  const { warehouse } = useSession();
  const orders = useQuery('view.orders', { warehouseCode: warehouse }, !!warehouse);
  const waves = useQuery('view.waves', { warehouseCode: warehouse }, !!warehouse);
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const [staging, setStaging] = useState('');
  const [method, setMethod] = useState('discrete');
  const run = async (name: string, input: unknown) => {
    try {
      setResult(await command(name, input));
    } catch (e) {
      setResult(e as Error);
    }
    await Promise.all([orders.reload(), waves.reload()]);
  };
  return (
    <div>
      <PageHead icon="orders" title={t('Pedidos')}>{t('Pedidos de salida, asignación de inventario y olas de surtido.')}</PageHead>
      <ResultNotice result={result} />
      <div className="card">
        <h2>{t('Planear ola')}</h2>
        <div className="row">
          <div>
            <label htmlFor="stg">{t('Ubicación de preparación')}</label>
            <input id="stg" value={staging} onChange={(e) => setStaging(e.target.value)} placeholder={t('PACK-01')} />
          </div>
          <div>
            <label htmlFor="mth">{t('Método')}</label>
            <select id="mth" value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="discrete">{t('Por pedido')}</option>
              <option value="batch">{t('Por lote (varios pedidos juntos)')}</option>
              <option value="zone">{t('Por zona')}</option>
            </select>
          </div>
          <button onClick={() => run('wave.plan', { warehouseCode: warehouse, stagingLocationCode: staging, pickMethod: method })}>{t('Planear con pedidos abiertos')}</button>
        </div>
      </div>
      <h2>{t('Olas')}</h2>
      {waves.data && (
        <DataTable rows={waves.data} name="olas" actions={(r) =>
          r.status === 'planned' ? <button onClick={() => run('wave.release', { waveId: r.id })}>{t('Liberar', undefined, 'ola')}</button> : null} />
      )}
      <h2>{t('Pedidos')}</h2>
      {orders.data && (
        <DataTable rows={orders.data} name="pedidos" actions={(r) => (
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            {['open', 'partially_allocated'].includes(String(r.status)) && <button className="secondary" onClick={() => run('order.allocate', { orderId: r.id })}>{t('Asignar', undefined, 'inventario')}</button>}
            {['picked', 'packed'].includes(String(r.status)) && <button onClick={() => run('shipment.ship', { orderIds: [r.id] })}>{t('Embarcar')}</button>}
          </div>
        )} />
      )}
    </div>
  );
}

/** Empaque guiado por escaneo: elige pedido, abre caja, escanea, cierra e imprime. */
export function Pack() {
  const { warehouse } = useSession();
  const orders = useQuery('view.orders', { warehouseCode: warehouse, status: 'picked' }, !!warehouse);
  const [order, setOrder] = useState<Record<string, unknown> | null>(null);
  const [box, setBox] = useState<{ containerId: string; containerCode: string } | null>(null);
  const [sku, setSku] = useState<string | null>(null);
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const [zpl, setZpl] = useState<string | null>(null);
  const [printer, setPrinter] = useState('');
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [list, setList] = useState<PackingList | null>(null);
  // Peso de la caja: lo escribe la persona o lo toma de la báscula conectada.
  const [weight, setWeight] = useState('');
  const [weightWarn, setWeightWarn] = useState<string | null>(null);
  const { scale } = useLocalDevices();
  const scaleKg = scale?.grams != null && scale.grams > 0 ? scale.grams / 1000 : null;
  const act = async <T,>(name: string, input: unknown): Promise<T | null> => {
    try {
      const out = await command<T>(name, input);
      setResult(out);
      return out.status === 'done' ? out.result : null;
    } catch (e) {
      setResult(e as Error);
      return null;
    }
  };
  return (
    <div className="rf">
      <PageHead icon="pack" title={t('Empaque')}>{t('Empaque por escaneo: cada pieza se valida contra el pedido antes de cerrar la caja.')}</PageHead>
      <ResultNotice result={result} />
      {/* Aviso del servidor si el peso no cuadra con el esperado (no detiene, solo avisa). */}
      {weightWarn && <Notice kind="warn">{weightWarn}</Notice>}
      <DeviceIndicator />
      {!order ? (
        orders.data?.length ? orders.data.map((o) => (
          <button key={String(o.id)} className="task-item" onClick={() => setOrder(o)}>
            <strong>{String(o.order_number)}</strong> <span className="muted">{String(o.customer_name ?? '')} · {t('{qty} pzas', { qty: String(o.picked) })}</span>
          </button>
        )) : <p className="muted">{t('No hay pedidos surtidos por empacar.')}</p>
      ) : !box ? (
        <>
          <p><Trans t="Pedido <1/>" partes={[<strong>{String(order.order_number)}</strong>]} /></p>
          <button onClick={async () => setBox(await act('pack.open', { orderId: order.id }))}>{t('Abrir caja')}</button>
          <button className="secondary" onClick={async () => setBox(await act('pack.open', { orderId: order.id, kind: 'pallet' }))}>{t('Abrir tarima')}</button>
          <button className="secondary" onClick={async () => setSuggestion(await act('pack.suggest', { orderId: order.id }))}>{t('Sugerir cajas')}</button>
          <button className="secondary" onClick={async () => setList(await query('view.packing_list', { orderId: order.id }))}>{t('Lista de empaque')}</button>
          <button className="secondary" onClick={async () => {
            // Cierre ciego: todo lo surtido debe estar escaneado en cajas cerradas; si no, dice qué falta.
            if (await act('pack.finish', { orderId: order.id })) { setOrder(null); void orders.reload(); }
          }}>{t('Terminar pedido')}</button>
          <button className="secondary" onClick={() => { setOrder(null); setSuggestion(null); setList(null); }}>{t('Atrás')}</button>
          {suggestion && <SuggestionCard s={suggestion} />}
          {list && <PackingListView data={list} />}
        </>
      ) : (
        <>
          <p><Trans t="Caja <1/>" partes={[<strong>{box.containerCode}</strong>]} /></p>
          <div className="prompt">{sku ? t('Cantidad de {sku}', { sku }) : t('Escanea el artículo')}</div>
          <ScanField type={sku ? 'number' : 'scan'} initial={sku ? '1' : ''} key={sku ?? 'sku'} onValue={async (v) => {
            if (!sku) return setSku(v);
            await act('pack.add', { containerId: box.containerId, sku, qty: Number(v) });
            setSku(null);
          }} />
          <div className="card">
            <label htmlFor="peso-caja">{t('Peso de la caja (kg)')}</label>
            <input id="peso-caja" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)}
              placeholder={scaleKg != null ? t('Báscula: {scaleKg}', { scaleKg: (scaleKg).toFixed(3) }) : t('Opcional')} aria-describedby="peso-ayuda" />
            <p className="muted small" id="peso-ayuda">
              {scale
                ? scale.stable ? t('La báscula marca {formatKg}. Si dejas el campo vacío, se usa ese peso al cerrar.', { formatKg: formatKg(scale.grams) }) : t('La báscula todavía se mueve: espera a que se quede quieta.')
                : t('Si conectas una báscula, el peso se toma solo. También puedes escribirlo.')}
            </p>
            {scale && scaleKg != null && scale.stable && (
              <button type="button" className="secondary" onClick={() => setWeight(scaleKg.toFixed(3))}>{t('Usar peso de la báscula')}</button>
            )}
          </div>
          <button onClick={async () => {
            // Peso: lo escrito, o la báscula si está estable. El servidor lo compara contra el esperado (artículos + caja). Sin peso, se cierra igual.
            const typed = Number(weight.replace(',', '.'));
            const weightKg = weight.trim() && typed > 0 ? typed : scale?.stable && scaleKg != null ? scaleKg : undefined;
            const closed = await act<{ warning?: string | null }>('pack.close', { containerId: box.containerId, weightKg });
            setWeightWarn(closed?.warning ?? null);
            if (closed) {
              setWeight('');
              const label = await query<{ zpl: string }>('view.label', { containerId: box.containerId });
              setZpl(label.zpl);
            }
          }}>{t('Cerrar caja')}</button>
          {zpl && (
            <div className="card">
              <p className="muted">{t('Etiqueta lista. Imprime en una impresora registrada o descarga el ZPL.')}</p>
              <input placeholder={t('Código de impresora')} aria-label={t('Código de impresora')} value={printer} onChange={(e) => setPrinter(e.target.value)} />
              <button onClick={() => act('label.print', { containerId: box.containerId, printerCode: printer })}>{t('Imprimir')}</button>
              <button className="secondary" onClick={() => { setBox(null); setZpl(null); }}>{t('Otra caja')}</button>
              <button className="secondary" onClick={() => { setBox(null); setZpl(null); }}>{t('Volver al pedido')}</button>
            </div>
          )}
        </>
      )}
      {!warehouse && <Notice kind="warn">{t('Elige un almacén.')}</Notice>}
      <ConnectLocalDevices />
    </div>
  );
}

interface Suggestion { boxes: { cartonType: string; name: string; contents: Record<string, number>; weightKg: number; fillPct: number }[]; unboxed: Record<string, number>; warnings: string[] }

/** Cajas sugeridas por volumen, medidas y peso (no cambia nada). */
function SuggestionCard({ s }: { s: Suggestion }) {
  return (
    <div className="card">
      <h2>{t('Cajas sugeridas')}</h2>
      {s.boxes.map((b, n) => (
        <p key={n}><Trans t="<1/> ({cartonType}) · {entries} · {weightKg} kg · {fillPct}% lleno" partes={[<strong>{b.name}</strong>]} vars={{ cartonType: b.cartonType, entries: Object.entries(b.contents).map(([k, v]) => `${v} ${k}`).join(', '), weightKg: b.weightKg, fillPct: b.fillPct }} /></p>
      ))}
      {Object.keys(s.unboxed).length > 0 && <Notice kind="warn">{t('No caben en ninguna caja: {entries}.', { entries: Object.entries(s.unboxed).map(([k, v]) => `${v} ${k}`).join(', ') })}</Notice>}
      {s.warnings.map((w) => <p key={w} className="muted small">{w}</p>)}
    </div>
  );
}

interface PackingList {
  order: Record<string, unknown> & { ship_to?: Record<string, unknown> };
  containers: (Record<string, unknown> & { lines: Record<string, unknown>[] })[];
  totals: { boxes: number; pallets: number; units: number; weightKg: number };
}

/** Lista de empaque para imprimir (o guardar como PDF desde el navegador). */
function PackingListView({ data }: { data: PackingList }) {
  const o = data.order;
  return (
    <div className="card packing-list">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2>{t('Lista de empaque · {order_number}', { order_number: String(o.order_number) })}</h2>
        <button className="secondary" style={{ flex: '0 0 auto' }} onClick={() => window.print()}>{t('Imprimir')}</button>
      </div>
      <p>{String(o.warehouse_name)} → {String(o.customer_name ?? o.ship_to?.name ?? '')} {String(o.ship_to?.city ?? '')} · {String(o.carrier_name ?? '')}</p>
      <p className="muted">{t('{boxes} cajas · {pallets} tarimas · {units} piezas · {weightKg} kg', { boxes: data.totals.boxes, pallets: data.totals.pallets, units: data.totals.units, weightKg: data.totals.weightKg })}</p>
      {data.containers.map((c) => (
        <div key={String(c.id)}>
          <h3>{c.kind === 'pallet' ? t('Tarima') : t('Caja')} {String(c.code)} {c.on_pallet ? t('(en {on_pallet})', { on_pallet: String(c.on_pallet) }) : ''} {c.weight_kg ? `· ${String(c.weight_kg)} kg` : ''}</h3>
          {c.lines.length > 0 && <DataTable rows={c.lines} columns={['sku', 'description', 'lot_code', 'serial', 'qty']} name={`caja-${String(c.code)}`} />}
        </div>
      ))}
    </div>
  );
}
