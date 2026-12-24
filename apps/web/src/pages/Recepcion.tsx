// Pantalla del supervisor de recepción: lo que está pasando en los andenes y
// lo que espera una decisión (discrepancias, inspecciones de calidad,
// documentos con faltante y acomodos por liberar). Todo lo que cambia datos
// pasa por comandos; las reglas viven en el servidor.
import { useState } from 'react';
import { command, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { useSession } from '../lib/session';
import { DataTable, Kpi, Notice, PageHead, ResultNotice } from '../components/ui';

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
  short: 'Faltante', over: 'Sobrante', not_on_asn: 'No venía en el documento', unknown_item: 'Artículo desconocido',
  damaged: 'Dañado', refused: 'Rechazado en andén', keyed_entry: 'Código tecleado (no leyó)', late_arrival: 'Llegó tarde',
  early_arrival: 'Llegó antes', no_appointment: 'Sin cita', short_shelf_life: 'Vida útil corta', temperature: 'Temperatura',
  correction: 'Corrección', putaway_overflow: 'Sin lugar / desborde', putaway_override: 'Ubicación llena', lot_mismatch: 'Lote distinto al anunciado',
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

  if (!warehouse) return <Notice kind="warn">Elige un almacén.</Notice>;
  const b = board.data;
  return (
    <div>
      <PageHead icon="receive" title="Recepción">
        Recepciones abiertas, documentos con faltante, discrepancias, inspecciones de calidad y la vista previa del acomodo antes de liberarlo.
      </PageHead>
      <ResultNotice result={result} />
      {board.error && <Notice kind="err">{board.error.message}</Notice>}
      {b && (
        <div className="kpis">
          <Kpi label="Recepciones abiertas" value={b.kpis.openReceipts} />
          <Kpi label="Documentos pendientes" value={b.kpis.pendingDocuments} hint="esperan llegar, otra entrega o cerrarse" />
          <Kpi label="Discrepancias abiertas" value={b.kpis.openDiscrepancies} />
          <Kpi label="Inspecciones pendientes" value={b.kpis.pendingInspections} />
          <Kpi label="Acomodos pendientes" value={b.kpis.putawayPending} hint={`${b.kpis.putawayHeld} por liberar · ${b.kpis.putawayWithoutLocation} sin lugar`} />
        </div>
      )}

      <h2>Recepciones abiertas</h2>
      {b && <DataTable rows={b.receipts} name="recepciones" actions={(r) => (
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <button className="secondary" onClick={() => { setChanges({}); setPreview({ label: String(r.receipt_number), input: { receiptId: String(r.id) } }); }}>Acomodo</button>
          <button onClick={() => run('receipt.close', { receiptId: r.id })}>Cerrar</button>
        </div>
      )} />}

      <h2>Documentos pendientes</h2>
      <p className="muted small">Órdenes de compra, ASN y traspasos sin recepción abierta. Si el proveedor ya no mandará lo que falta, ciérralos con faltante: queda registrado y se avisa.</p>
      {b && <DataTable rows={b.documents} name="documentos" actions={(d) => (
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <button className="secondary" onClick={() => setPreview({ label: String(d.asn_number), input: { asnId: String(d.id) } })}>Vista previa</button>
          {d.status === 'receiving' && <button className="secondary" onClick={() => {
            const reason = ask(`¿Por qué se cierra ${d.asn_number} con faltante?`, 'El proveedor no enviará lo pendiente');
            if (reason) void run('asn.close_short', { asnId: d.id, reason });
          }}>Cerrar con faltante</button>}
        </div>
      )} />}

      {preview && (
        <div className="card">
          <h2>Acomodo de {preview.label}</h2>
          <p className="muted small">A dónde iría cada cosa y por qué. Puedes cambiar el destino antes de liberar.</p>
          {prev.error && <Notice kind="err">{prev.error.message}</Notice>}
          {prev.data && <DataTable rows={prev.data.map((x) => ({ ...x, new_location: changes[String(x.task_id)] ?? '' }))} name="vista-previa"
            actions={preview.input.receiptId ? (t) => (
              <button className="secondary" onClick={() => {
                const code = ask('Ubicación destino', String(t.to_location ?? ''));
                if (code) setChanges({ ...changes, [String(t.task_id)]: code });
              }}>Cambiar destino</button>
            ) : undefined} />}
          <div className="row">
            {preview.input.receiptId && (
              <button onClick={() => run('receipt.release_putaway', {
                receiptId: preview.input.receiptId, changes: Object.entries(changes).map(([taskId, toLocationCode]) => ({ taskId, toLocationCode })),
              })}>Liberar acomodo</button>
            )}
            <button className="secondary" onClick={() => setPreview(null)}>Cerrar vista previa</button>
          </div>
        </div>
      )}

      <h2>Discrepancias e investigaciones</h2>
      {b && <DataTable rows={b.discrepancies.map((d) => ({ ...d, tipo: KIND[String(d.kind)] ?? d.kind }))} name="discrepancias"
        columns={['tipo', 'sku', 'qty', 'scanned_code', 'description', 'reason_code', 'receipt_number', 'created_at']}
        actions={(d) => d.kind === 'unknown_item' ? (
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <button className="secondary" onClick={() => {
              const sku = ask('SKU con el que ya se dio de alta');
              if (sku) void run('receipt.resolve_unknown', { investigationId: d.id, action: 'identify', sku, resolution: 'Identificado por el supervisor' });
            }}>Identificar</button>
            <button className="secondary" onClick={() => {
              const why = ask('Motivo de la devolución', 'No corresponde a ningún pedido');
              if (why) void run('receipt.resolve_unknown', { investigationId: d.id, action: 'return_to_vendor', resolution: why });
            }}>Devolver</button>
          </div>
        ) : (
          <button className="secondary" onClick={() => {
            const resolution = ask('¿Qué se hizo?', 'Revisado');
            if (resolution) void run('receipt.resolve_discrepancy', { discrepancyId: d.id, resolution });
          }}>Atendida</button>
        )} />}

      <h2>Inspecciones de calidad pendientes</h2>
      {b && <DataTable rows={b.inspections} name="inspecciones" actions={(ins) => (
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <button onClick={() => run('receipt.inspection_decide', { inspectionId: ins.id, result: 'approved' })}>Aprobar</button>
          <button className="secondary" onClick={() => {
            const note = ask(`Motivo del rechazo de ${ins.inspection_number}`);
            if (!note) return;
            const toVendor = window.confirm('¿Se devuelve al proveedor? (Cancelar = se marca como dañado)');
            void run('receipt.inspection_decide', { inspectionId: ins.id, result: 'rejected', disposition: toVendor ? 'return_to_vendor' : 'damaged', note });
          }}>Rechazar</button>
          <button className="secondary" onClick={() => {
            const accepted = Number(ask(`¿Cuántas de ${ins.qty} se aprueban?`));
            const note = accepted > 0 ? ask('Motivo de lo rechazado') : null;
            if (!note) return;
            void run('receipt.inspection_decide', { inspectionId: ins.id, result: 'partial', acceptedQty: accepted, rejectedQty: Number(ins.qty) - accepted, disposition: 'damaged', note });
          }}>Parcial</button>
        </div>
      )} />}

      <h2>Acomodo en curso</h2>
      {b && <DataTable rows={b.putaway} name="acomodo"
        columns={['status', 'sku', 'lot_code', 'pending', 'from_location', 'to_location', 'strategy', 'reason', 'held', 'stock_status', 'assigned_name']} />}
    </div>
  );
}
