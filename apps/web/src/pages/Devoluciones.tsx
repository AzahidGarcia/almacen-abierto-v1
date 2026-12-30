// Devoluciones: autorizar (RMA), inspeccionar lo que llegó y decidir su destino,
// cerrar RMA, devoluciones a proveedor (RTV) y destrucciones con evidencia.
// La recepción pieza por pieza se hace en Piso → "Recibir devolución".
import { useState } from 'react';
import { command, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { DataTable, Notice, PageHead, ResultNotice } from '../components/ui';
import { m, t } from '../lib/i18n';

const DISPOSITIONS: [string, string][] = [
  ['restock', m('Reacomodar a disponible')],
  ['recondition', m('Reacondicionar (crea trabajo VAS)')],
  ['rtv', m('Devolver al proveedor')],
  ['quarantine', m('Dejar en cuarentena')],
  ['destroy', m('Destruir (pide aprobación y evidencia)')],
];

/** Convierte "SKU, cantidad" por renglón en líneas para el comando. */
function parseLines(text: string) {
  return text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const [sku, qty] = l.split(/[,;\t]/).map((x) => x.trim());
    return { sku: sku ?? '', qty: Number(qty ?? 1) };
  });
}

export function Returns() {
  const { warehouse, can } = useSession();
  const pending = useQuery('view.return_pending', { warehouseCode: warehouse }, !!warehouse);
  const rmas = useQuery('view.rmas', { warehouseCode: warehouse }, !!warehouse);
  const rtvs = useQuery('view.rtvs', { warehouseCode: warehouse }, !!warehouse && can('view.rtvs'));
  const disposals = useQuery('view.disposals', { warehouseCode: warehouse }, !!warehouse && can('view.disposals'));
  const [result, setResult] = useState<CommandResult | Error | null>(null);

  // Autorizar RMA
  const [orderNumber, setOrderNumber] = useState('');
  const [reason, setReason] = useState('');
  const [lines, setLines] = useState('');

  // Inspección de la línea elegida
  const [sel, setSel] = useState<Record<string, unknown> | null>(null);
  const [form, setForm] = useState({ qty: '1', disposition: 'restock', reason: '', toLocationCode: '', method: '', witness: '', reference: '' });

  const reloadAll = () => Promise.all([pending.reload(), rmas.reload(), rtvs.reload(), disposals.reload()]);
  const run = async (name: string, input: unknown) => {
    try {
      const out = await command(name, input);
      setResult(out);
      await reloadAll();
      return out;
    } catch (e) {
      setResult(e as Error);
      return null;
    }
  };

  if (!warehouse) return <Notice kind="warn">{t('Elige un almacén.')}</Notice>;
  return (
    <div>
      <PageHead icon="undo" title={t('Devoluciones')}>
        {t('Autoriza devoluciones de cliente (RMA), inspecciona lo que llegó y decide su destino pieza por pieza. La recepción se hace en Piso → Recibir devolución.')}
      </PageHead>
      <ResultNotice result={result} />

      {can('rma.create') && (
        <div className="card">
          <h2>{t('Autorizar devolución (RMA)')}</h2>
          <div className="row">
            <div>
              <label htmlFor="rma-order">{t('Pedido original')}</label>
              <input id="rma-order" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} placeholder={t('PED-1001')} />
            </div>
            <div>
              <label htmlFor="rma-reason">{t('Motivo')}</label>
              <input id="rma-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('No funciona')} />
            </div>
          </div>
          <label htmlFor="rma-lines">{t('Artículos: un renglón por artículo, "SKU, cantidad"')}</label>
          <textarea id="rma-lines" rows={3} value={lines} onChange={(e) => setLines(e.target.value)} placeholder={t('CABLE, 2\nTEL, 1')} />
          <button onClick={() => run('rma.create', { warehouseCode: warehouse, orderNumber: orderNumber || undefined, reason, lines: parseLines(lines) })}>
            {t('Autorizar')}
          </button>
        </div>
      )}

      <h2>{t('Por inspeccionar')}</h2>
      {pending.error && <Notice kind="err">{pending.error.message}</Notice>}
      {pending.data && (
        <DataTable rows={pending.data} name="devoluciones-por-inspeccionar"
          columns={['rma_number', 'sku', 'description', 'lot_code', 'expiry_date', 'serial', 'pending', 'condition', 'flags', 'stock_status', 'location']}
          actions={(r) => <button className="secondary" onClick={() => { setSel(r); setForm({ ...form, qty: String(r.pending) }); }}>{t('Inspeccionar')}</button>} />
      )}
      {sel && (
        <div className="card">
          <h2>{t('Inspeccionar {sku} de {rma_number}', { sku: String(sel.sku), rma_number: String(sel.rma_number) })}</h2>
          {Array.isArray(sel.flags) && sel.flags.length > 0 && (
            <Notice kind="warn">{t('Marcas: {flags}. Una pieza dañada, vencida o con serie desconocida no puede volver a disponible.', { flags: (sel.flags as string[]).join(', ') })}</Notice>
          )}
          <div className="row">
            <div>
              <label htmlFor="ins-qty">{t('Cantidad')}</label>
              <input id="ins-qty" type="number" min={1} value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} />
            </div>
            <div>
              <label htmlFor="ins-disp">{t('Destino')}</label>
              <select id="ins-disp" value={form.disposition} onChange={(e) => setForm({ ...form, disposition: e.target.value })}>
                {DISPOSITIONS.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="ins-reason">{t('Motivo')}</label>
              <input id="ins-reason" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
            </div>
            {form.disposition === 'restock' && (
              <div>
                <label htmlFor="ins-to">{t('Ubicación destino (opcional; si no, se crea un acomodo)')}</label>
                <input id="ins-to" value={form.toLocationCode} onChange={(e) => setForm({ ...form, toLocationCode: e.target.value })} />
              </div>
            )}
          </div>
          {form.disposition === 'destroy' && (
            <div className="row">
              <div>
                <label htmlFor="ev-method">{t('Método de destrucción')}</label>
                <input id="ev-method" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} placeholder={t('Triturado')} />
              </div>
              <div>
                <label htmlFor="ev-witness">{t('Testigo')}</label>
                <input id="ev-witness" value={form.witness} onChange={(e) => setForm({ ...form, witness: e.target.value })} />
              </div>
              <div>
                <label htmlFor="ev-ref">{t('Folio de acta o foto')}</label>
                <input id="ev-ref" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
              </div>
            </div>
          )}
          <div className="row">
            <button onClick={async () => {
              const out = await run('rma.inspect', {
                receiptLineId: sel.id, qty: Number(form.qty), disposition: form.disposition, reason: form.reason || undefined,
                toLocationCode: form.toLocationCode || undefined,
                evidence: form.disposition === 'destroy' ? { method: form.method, witness: form.witness, reference: form.reference } : undefined,
              });
              if (out) setSel(null);
            }}>{t('Guardar decisión')}</button>
            <button className="secondary" onClick={() => setSel(null)}>{t('Cancelar')}</button>
          </div>
        </div>
      )}

      <h2>{t('RMA')}</h2>
      {rmas.data && (
        <DataTable rows={rmas.data} name="rma"
          columns={['rma_number', 'kind', 'status', 'order_number', 'customer_name', 'reason', 'valid_until', 'authorized', 'received', 'pending_inspection']}
          actions={(r) => ['open', 'receiving'].includes(String(r.status)) && can('rma.close') ? (
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <button className="secondary" onClick={() => {
                const why = window.prompt(t('¿Por qué se cierra? (por ejemplo: el cliente no envió el resto)'));
                if (why) void run('rma.close', { rmaId: r.id, reason: why });
              }}>{t('Cerrar', undefined, 'terminar')}</button>
              {Number(r.received ?? 0) === 0 && (
                <button className="secondary" onClick={() => {
                  const why = window.prompt(t('Motivo de la cancelación'));
                  if (why) void run('rma.cancel', { rmaId: r.id, reason: why });
                }}>{t('Cancelar')}</button>
              )}
            </div>
          ) : null} />
      )}

      {rtvs.data && (
        <>
          <h2>{t('Devoluciones a proveedor')}</h2>
          <p className="muted">{t('Se crean con rtv.create (Comandos) y se surten en piso desde cuarentena, dañado o retenido.')}</p>
          <DataTable rows={rtvs.data} name="rtv"
            columns={['rtv_number', 'status', 'supplier_name', 'vendor_auth', 'reason', 'qty', 'picked', 'shipped', 'tracking_number']}
            actions={(r) => ['picked', 'picking'].includes(String(r.status)) && can('rtv.ship') ? (
              <button onClick={() => run('rtv.ship', { rtvId: r.id, allowPartial: r.status === 'picking' })}>{t('Embarcar')}</button>
            ) : null} />
        </>
      )}

      {disposals.data && (
        <>
          <h2>{t('Destrucciones')}</h2>
          <DataTable rows={disposals.data} name="destrucciones"
            columns={['created_at', 'sku', 'lot_code', 'serial', 'qty', 'location', 'method', 'witness', 'evidence_ref', 'reason']} />
        </>
      )}
    </div>
  );
}
