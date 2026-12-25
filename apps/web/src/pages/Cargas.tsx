// Cargas de camión: planear (unidad, capacidad, andén, paradas), asignar
// pedidos a paradas, ver el avance de carga, cerrar con sello, embarcar e
// imprimir manifiesto, carta porte y lista de carga. El escaneo de cada
// contenedor se hace en la pistola (Piso → Cargar camión).
import { useRef, useState } from 'react';
import { command, query, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { download } from '../lib/csv';
import { DataTable, Kpi, Notice, PageHead, ResultNotice, StatusBadge } from '../components/ui';
import { m, t } from '../lib/i18n';

type Row = Record<string, unknown>;
interface Container { id: string; code: string; status: string; weight_kg: number; units: number; loaded: boolean }
interface Order { order_id: string; order_number: string; status: string; load_status: string; shipment_number: string | null; containers: Container[] }
interface Stop { id: string; sequence: number; name: string; customer_name: string | null; orders: Order[] }
interface Detail {
  header: Row;
  totals: { weightKg: number; volumeM3: number; palletPositions: number; orders: number };
  stops: Stop[];
  progress: { expected: number; loaded: number };
  capacityWarnings: string[];
}
interface PrintDoc { title: string; html: string; text: string }

const VEHICLES: [string, string][] = [['dry_van', m('Caja seca')], ['reefer', m('Caja refrigerada')], ['flatbed', m('Plataforma')], ['van', m('Camioneta')]];
const toIso = (v: string) => (v ? new Date(v).toISOString() : undefined);
const num = (v: string) => (v ? Number(v) : undefined);

export function Cargas() {
  const { warehouse, can } = useSession();
  const [status, setStatus] = useState('');
  const loads = useQuery('view.loads', { warehouseCode: warehouse, status: status || undefined }, !!warehouse);
  const [selected, setSelected] = useState<string | null>(null);
  const [result, setResult] = useState<CommandResult | Error | null>(null);

  // Ejecuta un comando y recarga la lista; devuelve el resultado si terminó.
  const run = async (name: string, input: unknown) => {
    try {
      const out = await command(name, input);
      setResult(out);
      await loads.reload();
      return out;
    } catch (e) {
      setResult(e as Error);
      return null;
    }
  };

  return (
    <div>
      <PageHead icon="truck" title={t('Cargas')}>
        {t('Planea cada camión con sus paradas, revisa la capacidad, sigue el avance de carga y ciérralo con sello. El escaneo se hace en Piso → Cargar camión.')}
      </PageHead>
      {!warehouse && <Notice kind="warn">{t('Elige un almacén.')}</Notice>}
      <ResultNotice result={result} />
      {warehouse && can('load.create') && <NewLoad warehouse={warehouse} run={run} />}
      <div className="row" style={{ marginBottom: 8 }}>
        <div style={{ maxWidth: 260 }}>
          <label htmlFor="ls">{t('Estado')}</label>
          <select id="ls" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{t('Todas')}</option>
            <option value="planned">{t('Planeadas')}</option>
            <option value="loading">{t('En carga')}</option>
            <option value="closed">{t('Cerradas')}</option>
            <option value="shipped">{t('Embarcadas')}</option>
            <option value="cancelled">{t('Canceladas')}</option>
          </select>
        </div>
      </div>
      {loads.error && <Notice kind="err">{loads.error.message}</Notice>}
      {loads.data && (
        <DataTable rows={loads.data} name="cargas"
          columns={['load_number', 'status', 'carrier', 'vehicle_type', 'trailer_number', 'dock', 'departure_from', 'stops', 'orders', 'containers_loaded', 'containers_expected', 'seal_number']}
          actions={(r) => <button className="secondary" onClick={() => setSelected(String(r.id))}>{t('Ver')}</button>} />
      )}
      {selected && <LoadPanel key={selected} loadId={selected} run={run} onClose={() => setSelected(null)} />}
    </div>
  );
}

/** Formulario para planear una carga nueva. Las paradas van una por renglón, en orden de entrega. */
function NewLoad({ warehouse, run }: { warehouse: string; run: (n: string, i: unknown) => Promise<CommandResult | null> }) {
  const empty = { loadNumber: '', carrierCode: '', vehicleType: 'dry_van', maxWeightKg: '', maxVolumeM3: '', maxPalletPositions: '',
    trailerNumber: '', plates: '', driverName: '', dockLocationCode: '', departureFrom: '', departureTo: '', stops: '' };
  const [f, setF] = useState(empty);
  const field = (k: keyof typeof empty, label: string, type = 'text') => (
    <div>
      <label htmlFor={`nl-${k}`}>{label}</label>
      <input id={`nl-${k}`} type={type} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </div>
  );
  return (
    <details className="card">
      <summary><strong>{t('Planear carga nueva')}</strong></summary>
      <div className="row">
        {field('loadNumber', t('Número (vacío = automático)'))}
        {field('carrierCode', t('Transportista (código)'))}
        <div>
          <label htmlFor="nl-vt">{t('Unidad')}</label>
          <select id="nl-vt" value={f.vehicleType} onChange={(e) => setF({ ...f, vehicleType: e.target.value })}>
            {VEHICLES.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
          </select>
        </div>
        {field('maxWeightKg', t('Peso máximo (kg)'), 'number')}
        {field('maxVolumeM3', t('Volumen máximo (m³)'), 'number')}
        {field('maxPalletPositions', t('Posiciones de tarima'), 'number')}
        {field('trailerNumber', t('Remolque'))}
        {field('plates', t('Placas'))}
        {field('driverName', t('Chofer'))}
        {field('dockLocationCode', t('Andén'))}
        {field('departureFrom', t('Sale desde'), 'datetime-local')}
        {field('departureTo', t('Sale a más tardar'), 'datetime-local')}
      </div>
      <label htmlFor="nl-stops">{t('Paradas, una por renglón, en orden de entrega (la primera se entrega primero)')}</label>
      <textarea id="nl-stops" rows={3} value={f.stops} onChange={(e) => setF({ ...f, stops: e.target.value })} />
      <button onClick={async () => {
        const out = await run('load.create', {
          warehouseCode: warehouse, loadNumber: f.loadNumber || undefined, carrierCode: f.carrierCode || undefined, vehicleType: f.vehicleType,
          maxWeightKg: num(f.maxWeightKg), maxVolumeM3: num(f.maxVolumeM3), maxPalletPositions: num(f.maxPalletPositions),
          trailerNumber: f.trailerNumber || undefined, plates: f.plates || undefined, driverName: f.driverName || undefined,
          dockLocationCode: f.dockLocationCode || undefined, departureFrom: toIso(f.departureFrom), departureTo: toIso(f.departureTo),
          stops: f.stops.split('\n').map((s) => s.trim()).filter(Boolean).map((name) => ({ name })),
        });
        if (out?.status === 'done') setF(empty);
      }}>{t('Crear carga')}</button>
    </details>
  );
}

/** Detalle de una carga con sus acciones del día a día. */
function LoadPanel({ loadId, run, onClose }: { loadId: string; run: (n: string, i: unknown) => Promise<CommandResult | null>; onClose: () => void }) {
  const { can } = useSession();
  const detail = useQuery<Detail>('view.load', { loadId });
  const [doc, setDoc] = useState<PrintDoc | null>(null);
  const [f, setF] = useState({ stop: '1', orders: '', newStop: '', seal: '', partial: '', reason: '', dock: '', unload: '' });
  const frame = useRef<HTMLIFrameElement>(null);
  const act = async (name: string, input: Record<string, unknown>) => {
    await run(name, { loadId, ...input });
    await detail.reload();
  };
  const d = detail.data;
  if (detail.error) return <Notice kind="err">{detail.error.message}</Notice>;
  if (!d) return <p className="muted">{t('Cargando…')}</p>;
  const h = d.header;
  const open = ['planned', 'loading'].includes(String(h.status));
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const needReason = () => (f.reason.trim().length >= 3 ? f.reason : (window.alert(t('Escribe el motivo (mínimo 3 letras).')), null));

  // Contenedores de todas las paradas en una tabla plana, en orden de entrega.
  const rows: Row[] = d.stops.flatMap((s) => s.orders.flatMap((o) => (o.containers.length ? o.containers : [null]).map((c) => ({
    parada: `${s.sequence} · ${s.name}`, pedido: o.order_number, estado_pedido: o.status, contenedor: c?.code ?? t('(sin empacar)'),
    piezas: c?.units ?? null, peso_kg: c?.weight_kg ?? null, status: c ? (c.loaded ? 'loaded' : 'pending') : 'pending', embarque: o.shipment_number,
  }))));

  return (
    <div className="card">
      <div className="row" style={{ alignItems: 'center' }}>
        <h2 style={{ margin: 0 }}>{t('Carga {load_number}', { load_number: String(h.load_number) })} <StatusBadge value={h.status} /></h2>
        <button className="secondary" style={{ flex: '0 0 auto' }} onClick={onClose}>{t('Cerrar detalle')}</button>
      </div>
      <p className="muted">
        {t('{carrier_name} · {vehiculo} · remolque {trailer_number} · placas {plates} · andén {dock_code} · sello {seal_number}', { carrier_name: String(h.carrier_name ?? t('Sin transportista')), vehiculo: t(VEHICLES.find(([v]) => v === h.vehicle_type)?.[1] ?? ''), trailer_number: String(h.trailer_number ?? '—'), plates: String(h.plates ?? '—'), dock_code: String(h.dock_code ?? '—'), seal_number: String(h.seal_number ?? '—') })}
      </p>
      <div className="tiles">
        <Kpi label={t('Contenedores arriba')} value={`${d.progress.loaded} / ${d.progress.expected}`} />
        <Kpi label={t('Peso')} value={`${d.totals.weightKg} kg`} hint={h.max_weight_kg ? t('de {max_weight_kg} kg', { max_weight_kg: String(h.max_weight_kg) }) : t('sin límite capturado')} />
        <Kpi label={t('Posiciones de tarima')} value={d.totals.palletPositions} hint={h.max_pallet_positions ? t('de {n}', { n: String(h.max_pallet_positions) }) : undefined} />
        <Kpi label={t('Pedidos')} value={d.totals.orders} />
      </div>
      {d.capacityWarnings.map((w) => <Notice key={w} kind="warn">{w}</Notice>)}
      <DataTable rows={rows} name={`carga-${String(h.load_number)}`} />

      {open && can('load.assign') && (
        <div className="row">
          <div><label htmlFor="lp-stop">{t('Parada')}</label>
            <select id="lp-stop" value={f.stop} onChange={set('stop')}>{d.stops.map((s) => <option key={s.id} value={s.sequence}>{s.sequence} · {s.name}</option>)}</select></div>
          <div><label htmlFor="lp-orders">{t('Pedidos (separados por coma)')}</label><input id="lp-orders" value={f.orders} onChange={set('orders')} /></div>
          <button onClick={() => act('load.assign', { stopSequence: Number(f.stop),
            orders: f.orders.split(',').map((x) => x.trim()).filter(Boolean).map((orderNumber) => ({ orderNumber })) })}>{t('Asignar a la parada')}</button>
          <div><label htmlFor="lp-ns">{t('Nueva parada')}</label><input id="lp-ns" value={f.newStop} onChange={set('newStop')} /></div>
          <button className="secondary" onClick={() => act('load.stop_add', { name: f.newStop })}>{t('Agregar parada')}</button>
        </div>
      )}

      <div className="row">
        <div><label htmlFor="lp-reason">{t('Motivo (para quitar, cambiar, reabrir o cancelar)')}</label><input id="lp-reason" value={f.reason} onChange={set('reason')} /></div>
        {open && can('load.unload_container') && <>
          <div><label htmlFor="lp-un">{t('Contenedor a bajar')}</label><input id="lp-un" value={f.unload} onChange={set('unload')} /></div>
          <button className="secondary" onClick={() => { const r = needReason(); if (r) void act('load.unload_container', { containerCode: f.unload, reason: r }); }}>{t('Bajar contenedor')}</button>
        </>}
        {open && can('load.change_dock') && <>
          <div><label htmlFor="lp-dock">{t('Andén nuevo')}</label><input id="lp-dock" value={f.dock} onChange={set('dock')} /></div>
          <button className="secondary" onClick={() => { const r = needReason(); if (r) void act('load.change_dock', { dockLocationCode: f.dock, reason: r }); }}>{t('Cambiar andén')}</button>
        </>}
      </div>

      {open && can('load.close') && (
        <div className="row">
          <div><label htmlFor="lp-seal">{t('Número de sello')}</label><input id="lp-seal" value={f.seal} onChange={set('seal')} /></div>
          <div><label htmlFor="lp-partial">{t('Motivo de cierre parcial (solo si faltan contenedores)')}</label><input id="lp-partial" value={f.partial} onChange={set('partial')} /></div>
          <button onClick={() => act('load.close', { sealNumber: f.seal || undefined, partialReason: f.partial || undefined })}>{t('Cerrar carga')}</button>
        </div>
      )}

      <div className="row" style={{ marginTop: 10 }}>
        {h.status === 'closed' && can('load.ship') && <button onClick={() => act('load.ship', {})}>{t('Embarcar')}</button>}
        {h.status === 'closed' && can('load.reopen') && (
          <button className="secondary" onClick={() => { const r = needReason(); if (r) void act('load.reopen', { reason: r }); }}>{t('Reabrir (rompe el sello)')}</button>
        )}
        {['planned', 'loading', 'closed'].includes(String(h.status)) && can('load.cancel') && (
          <button className="secondary" onClick={() => { const r = needReason(); if (r && window.confirm(t('¿Cancelar la carga? Sus pedidos quedan libres para otra.'))) void act('load.cancel', { reason: r }); }}>{t('Cancelar carga')}</button>
        )}
        {([['manifest', t('Manifiesto')], ['bol', t('Carta porte / BOL')], ['loading_list', t('Lista de carga')]] as const).map(([k, label]) => (
          <button key={k} className="secondary" onClick={async () => setDoc(await query<PrintDoc>('view.load_documents', { loadId, document: k }))}>{label}</button>
        ))}
      </div>

      {doc && (
        <div style={{ marginTop: 12 }}>
          <div className="row">
            <button onClick={() => frame.current?.contentWindow?.print()}>{t('Imprimir o guardar PDF')}</button>
            <button className="secondary" onClick={() => download(`${doc.title}.txt`, doc.text, 'text/plain')}>{t('Descargar texto')}</button>
            <button className="secondary" onClick={() => setDoc(null)}>{t('Ocultar')}</button>
          </div>
          {/* Vista previa sin scripts: el documento viene escapado del servidor. */}
          <iframe ref={frame} className="paper" title={doc.title} srcDoc={doc.html} sandbox="allow-same-origin allow-modals" />
        </div>
      )}
    </div>
  );
}
