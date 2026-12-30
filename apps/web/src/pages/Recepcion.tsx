// Pantalla del supervisor de recepción: lo que está pasando en los andenes y
// lo que espera una decisión (discrepancias, inspecciones de calidad,
// documentos con faltante y acomodos por liberar). Todo lo que cambia datos
// pasa por comandos; las reglas viven en el servidor.
import { useState } from 'react';
import { command, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { DataTable, Kpi, Notice, PageHead, ResultNotice } from '../components/ui';
import { m, t } from '../lib/i18n';

type Row = Record<string, unknown>;
interface Board {
  kpis: Record<string, number>;
  receipts: Row[];
  documents: Row[];
  discrepancies: Row[];
  inspections: Row[];
  putaway: Row[];
}

// Nombres claros para los tipos de discrepancia.
const KIND: Record<string, string> = {
  short: m('Faltante'), over: m('Sobrante'), not_on_asn: m('No venía en el documento'), unknown_item: m('Artículo desconocido'),
  damaged: m('Dañado'), refused: m('Rechazado en andén'), keyed_entry: m('Código tecleado (no leyó)'), late_arrival: m('Llegó tarde'),
  early_arrival: m('Llegó antes'), no_appointment: m('Sin cita'), short_shelf_life: m('Vida útil corta'), temperature: m('Temperatura'),
  correction: m('Corrección'), putaway_overflow: m('Sin lugar / desborde'), putaway_override: m('Ubicación llena'), lot_mismatch: m('Lote distinto al anunciado'),
};

export function Recepcion() {
  const { warehouse } = useSession();
  const board = useQuery<Board>('view.receiving_board', { warehouseCode: warehouse }, !!warehouse);
  const [preview, setPreview] = useState<{ label: string; input: Record<string, string> } | null>(null);
  const prev = useQuery<Row[]>('view.putaway_preview', preview?.input ?? {}, !!preview);
  const [changes, setChanges] = useState<Record<string, string>>({});
  const [result, setResult] = useState<CommandResult | Error | null>(null);

  const run = async (name: string, input: unknown) => {
    try {
      setResult(await command(name, input));
    } catch (e) {
      setResult(e as Error);
    }
    await board.reload();
    if (preview) await prev.reload();
  };
  const ask = (text: string, initial = '') => window.prompt(text, initial)?.trim() || null;

  if (!warehouse) return <Notice kind="warn">{t('Elige un almacén.')}</Notice>;
  const b = board.data;
  return (
    <div>
      <PageHead icon="receive" title={t('Recepción')}>
        {t('Recepciones abiertas, documentos con faltante, discrepancias, inspecciones de calidad y la vista previa del acomodo antes de liberarlo.')}
      </PageHead>
      <ResultNotice result={result} />
      {board.error && <Notice kind="err">{board.error.message}</Notice>}
      {b && (
        <div className="kpis">
          <Kpi label={t('Recepciones abiertas')} value={b.kpis.openReceipts} />
          <Kpi label={t('Documentos pendientes')} value={b.kpis.pendingDocuments} hint={t('esperan llegar, otra entrega o cerrarse')} />
          <Kpi label={t('Discrepancias abiertas')} value={b.kpis.openDiscrepancies} />
          <Kpi label={t('Inspecciones pendientes')} value={b.kpis.pendingInspections} />
          <Kpi label={t('Acomodos pendientes')} value={b.kpis.putawayPending} hint={t('{putawayHeld} por liberar · {putawayWithoutLocation} sin lugar', { putawayHeld: b.kpis.putawayHeld, putawayWithoutLocation: b.kpis.putawayWithoutLocation })} />
        </div>
      )}

      <h2>{t('Recepciones abiertas')}</h2>
      {b && <DataTable rows={b.receipts} name="recepciones" actions={(r) => (
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <button className="secondary" onClick={() => { setChanges({}); setPreview({ label: String(r.receipt_number), input: { receiptId: String(r.id) } }); }}>{t('Acomodo')}</button>
          <button onClick={() => run('receipt.close', { receiptId: r.id })}>{t('Cerrar', undefined, 'terminar')}</button>
        </div>
      )} />}

      <h2>{t('Documentos pendientes')}</h2>
      <p className="muted small">{t('Órdenes de compra, ASN y traspasos sin recepción abierta. Si el proveedor ya no mandará lo que falta, ciérralos con faltante: queda registrado y se avisa.')}</p>
      {b && <DataTable rows={b.documents} name="documentos" actions={(d) => (
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <button className="secondary" onClick={() => setPreview({ label: String(d.asn_number), input: { asnId: String(d.id) } })}>{t('Vista previa')}</button>
          {d.status === 'receiving' && <button className="secondary" onClick={() => {
            const reason = ask(t('¿Por qué se cierra {asn_number} con faltante?', { asn_number: String(d.asn_number) }), t('El proveedor no enviará lo pendiente'));
            if (reason) void run('asn.close_short', { asnId: d.id, reason });
          }}>{t('Cerrar con faltante')}</button>}
        </div>
      )} />}

      {preview && (
        <div className="card">
          <h2>{t('Acomodo de {label}', { label: preview.label })}</h2>
          <p className="muted small">{t('A dónde iría cada cosa y por qué. Puedes cambiar el destino antes de liberar.')}</p>
          {prev.error && <Notice kind="err">{prev.error.message}</Notice>}
          {prev.data && <DataTable rows={prev.data.map((x) => ({ ...x, new_location: changes[String(x.task_id)] ?? '' }))} name="vista-previa"
            actions={preview.input.receiptId ? (tarea) => (
              <button className="secondary" onClick={() => {
                const code = ask(t('Ubicación destino'), String(tarea.to_location ?? ''));
                if (code) setChanges({ ...changes, [String(tarea.task_id)]: code });
              }}>{t('Cambiar destino')}</button>
            ) : undefined} />}
          <div className="row">
            {preview.input.receiptId && (
              <button onClick={() => run('receipt.release_putaway', {
                receiptId: preview.input.receiptId, changes: Object.entries(changes).map(([taskId, toLocationCode]) => ({ taskId, toLocationCode })),
              })}>{t('Liberar acomodo')}</button>
            )}
            <button className="secondary" onClick={() => setPreview(null)}>{t('Cerrar vista previa')}</button>
          </div>
        </div>
      )}

      <h2>{t('Discrepancias e investigaciones')}</h2>
      {b && <DataTable rows={b.discrepancies.map((d) => ({ ...d, tipo: t(KIND[String(d.kind)] ?? String(d.kind)) }))} name="discrepancias"
        columns={['tipo', 'sku', 'qty', 'scanned_code', 'description', 'reason_code', 'receipt_number', 'created_at']}
        actions={(d) => d.kind === 'unknown_item' ? (
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <button className="secondary" onClick={() => {
              const sku = ask(t('SKU con el que ya se dio de alta'));
              if (sku) void run('receipt.resolve_unknown', { investigationId: d.id, action: 'identify', sku, resolution: 'Identificado por el supervisor' });
            }}>{t('Identificar')}</button>
            <button className="secondary" onClick={() => {
              const why = ask(t('Motivo de la devolución'), t('No corresponde a ningún pedido'));
              if (why) void run('receipt.resolve_unknown', { investigationId: d.id, action: 'return_to_vendor', resolution: why });
            }}>{t('Devolver')}</button>
          </div>
        ) : (
          <button className="secondary" onClick={() => {
            const resolution = ask(t('¿Qué se hizo?'), t('Revisado'));
            if (resolution) void run('receipt.resolve_discrepancy', { discrepancyId: d.id, resolution });
          }}>{t('Atendida')}</button>
        )} />}

      <h2>{t('Inspecciones de calidad pendientes')}</h2>
      {b && <DataTable rows={b.inspections} name="inspecciones" actions={(ins) => (
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <button onClick={() => run('receipt.inspection_decide', { inspectionId: ins.id, result: 'approved' })}>{t('Aprobar', undefined, 'inspección')}</button>
          <button className="secondary" onClick={() => {
            const note = ask(t('Motivo del rechazo de {inspection_number}', { inspection_number: String(ins.inspection_number) }));
            if (!note) return;
            const toVendor = window.confirm(t('¿Se devuelve al proveedor? (Cancelar = se marca como dañado)'));
            void run('receipt.inspection_decide', { inspectionId: ins.id, result: 'rejected', disposition: toVendor ? 'return_to_vendor' : 'damaged', note });
          }}>{t('Rechazar', undefined, 'inspección')}</button>
          <button className="secondary" onClick={() => {
            const accepted = Number(ask(t('¿Cuántas de {qty} se aprueban?', { qty: String(ins.qty) })));
            const note = accepted > 0 ? ask(t('Motivo de lo rechazado')) : null;
            if (!note) return;
            void run('receipt.inspection_decide', { inspectionId: ins.id, result: 'partial', acceptedQty: accepted, rejectedQty: Number(ins.qty) - accepted, disposition: 'damaged', note });
          }}>{t('Parcial')}</button>
        </div>
      )} />}

      <h2>{t('Acomodo en curso')}</h2>
      {b && <DataTable rows={b.putaway} name="acomodo"
        columns={['status', 'sku', 'lot_code', 'pending', 'from_location', 'to_location', 'strategy', 'reason', 'held', 'stock_status', 'assigned_name']} />}
    </div>
  );
}
