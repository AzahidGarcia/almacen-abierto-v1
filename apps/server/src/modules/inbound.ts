// Entradas: documentos esperados (ASN, orden de compra, traspaso), recepción
// en andén con todas sus excepciones, cierre con faltante y correcciones.
// Calidad está en inbound-quality.ts y acomodo en inbound-putaway.ts; las
// reglas compartidas en inbound-core.ts. El proceso completo y sus
// excepciones se explican en docs/procesos/entradas.md.
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { ADJUST_APPROVAL_UNITS, CORRECTION_WINDOW_HOURS, resolveSetting } from '../core/config.js';
import { conflict, invalid, missing } from '../core/errors.js';
import { applyMovement } from '../core/inventory.js';
import { assertOwnerInScope } from '../core/owner-scope.js';
import { suggestPutaway } from '../core/putaway.js';
import type { CommandContext } from '../core/types.js';
import { customFieldsInput, saveCustomFields } from '../core/custom-fields.js';
import { defaultOwner, itemByCode, locationByCode, ownerByCode, warehouseByCode, warehouseForCommand } from './lookup.js';
import { loadMovement, reverseMovement } from './inventory.js';
import {
  APPOINTMENT_POLICY, ARRIVAL_TOLERANCE, UNKNOWN_ITEM_LOCATION, docLabel, evaluateLine, findItem, loadReceipt, receiveCore,
  recordDiscrepancy, uomFactor, type ReceiptRow, type ReceiveInput,
} from './inbound-core.js';
import { registerInboundQuality } from './inbound-quality.js';
import { registerInboundPutaway } from './inbound-putaway.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, m('Usa el formato AAAA-MM-DD'));

/** Lo que se captura al recibir una línea (RF, API o integración). */
const receiveFields = {
  sku: code, qty: z.coerce.number().positive(),
  uom: z.string().trim().min(1).max(10).optional(),
  lotCode: code.optional(), expiryDate: isoDate.optional(), serial: code.optional(), lpnCode: code.optional(),
  temperatureC: z.coerce.number().min(-80).max(80).optional(),
  // Peso real en kg de lo recibido (artículos de peso variable); lo valida applyMovement.
  actualWeightKg: z.coerce.number().positive().optional(),
  // El código no leyó y se tecleó el SKU.
  keyed: z.coerce.boolean().optional(), keyedReason: z.string().max(200).optional(),
  // Parte de lo recibido viene dañada (en la misma unidad que qty).
  damagedQty: z.coerce.number().min(0).optional(), damageReason: z.string().trim().max(60).optional(),
  note: z.string().max(500).optional(),
};

// ---------------------------------------------------------------------
// Documentos
// ---------------------------------------------------------------------

/** Busca un documento esperado por número, opcionalmente de un tipo. */
async function findDocument(ctx: CommandContext, number: string, kind: string | null, ownerCode?: string) {
  const [a] = await ctx.tx<{ id: string; owner_id: string; status: string; warehouse_id: string; doc_kind: string }[]>`
    SELECT id, owner_id, status, warehouse_id, doc_kind FROM wms.asn
    WHERE org_id = ${ctx.orgId} AND asn_number = ${number}
      AND (${kind}::text IS NULL OR doc_kind = ${kind})
      AND (${ownerCode ?? null}::text IS NULL OR owner_id = (SELECT id FROM wms.owner WHERE org_id = ${ctx.orgId} AND code = ${ownerCode ?? null}))
      AND (${ctx.actor.scope.allOwners} OR owner_id = ANY(${ctx.actor.scope.ownerIds})) -- solo documentos de sus dueños
    ORDER BY created_at DESC LIMIT 1`;
  if (!a) throw missing(kind === 'purchase_order' ? t('No encontré la orden de compra "{number}".', { number }) : kind === 'transfer' ? t('No encontré el traspaso "{number}".', { number }) : t('No encontré el documento "{number}".', { number }));
  return a;
}

/** Cita de andén para el documento (la más cercana a ahora). */
async function appointmentFor(ctx: CommandContext, warehouseId: string, reference: string) {
  const [a] = await ctx.tx<{ id: string; starts_at: Date; ends_at: Date; status: string }[]>`
    SELECT id, starts_at, ends_at, status FROM wms.dock_appointment
    WHERE warehouse_id = ${warehouseId} AND kind = 'inbound' AND reference = ${reference} AND status IN ('scheduled','arrived')
    ORDER BY abs(extract(epoch FROM starts_at - now())) LIMIT 1`;
  return a ?? null;
}

/** Diferencias por línea del documento (recibido incluye lo dañado). */
async function documentDifferences(ctx: CommandContext, asnId: string) {
  return ctx.tx<{ id: string; line_no: number; item_id: string; sku: string; expected_qty: number; received_qty: number; damaged_qty: number; refused_qty: number; difference: number }[]>`
    SELECT l.id, l.line_no, l.item_id, it.sku, l.expected_qty::float, l.received_qty::float, l.damaged_qty::float, l.refused_qty::float,
           (l.received_qty - l.expected_qty)::float AS difference
    FROM wms.asn_line l JOIN wms.item it ON it.id = l.item_id
    WHERE l.asn_id = ${asnId} AND l.received_qty <> l.expected_qty ORDER BY l.line_no`;
}

/**
 * Cierra el documento: registra cada faltante y sobrante como discrepancia y
 * avisa por evento (para compras, el proveedor o el almacén de origen).
 */
async function closeDocument(ctx: CommandContext, asnId: string, short: boolean, closeReason: string | null) {
  const [doc] = await ctx.tx<{ warehouse_id: string; asn_number: string; doc_kind: string; source_warehouse_id: string | null }[]>`
    SELECT warehouse_id, asn_number, doc_kind, source_warehouse_id FROM wms.asn WHERE id = ${asnId}`;
  const diffs = await documentDifferences(ctx, asnId);
  for (const d of diffs) {
    await recordDiscrepancy(ctx, {
      warehouseId: doc!.warehouse_id, kind: d.difference < 0 ? 'short' : 'over', asnId, asnLineId: d.id, itemId: d.item_id,
      qty: Math.abs(d.difference), expectedQty: d.expected_qty, receivedQty: d.received_qty,
      detail: { lineNo: d.line_no, refused: d.refused_qty, damaged: d.damaged_qty, closeReason },
    });
  }
  await ctx.tx`UPDATE wms.asn SET status = 'closed', closed_short = ${short}, close_reason = ${closeReason}, updated_by = ${ctx.actor.id} WHERE id = ${asnId}`;
  const differences = diffs.map(({ line_no, sku, expected_qty, received_qty, difference }) => ({ line_no, sku, expected_qty, received_qty, difference }));
  if (differences.length) {
    await ctx.emit('asn.discrepancies', { asnId, asnNumber: doc!.asn_number, docKind: doc!.doc_kind, closedShort: short, differences });
  }
  if (doc!.doc_kind === 'transfer') {
    // Enganche para el bloque de traspasos: con esto concilia lo enviado contra lo recibido.
    await ctx.emit('transfer.received', { asnId, transferNumber: doc!.asn_number, sourceWarehouseId: doc!.source_warehouse_id, differences });
  }
  return differences;
}

/** ¿Ya se recibió todo lo esperado? */
async function documentComplete(ctx: CommandContext, asnId: string) {
  const [r] = await ctx.tx<{ pending: number }[]>`SELECT count(*)::int AS pending FROM wms.asn_line WHERE asn_id = ${asnId} AND received_qty < expected_qty`;
  return (r?.pending ?? 0) === 0;
}

/** Artículo comodín "DESCONOCIDO" del dueño (se crea la primera vez). */
async function ensurePlaceholderItem(ctx: CommandContext, ownerId: string): Promise<string> {
  const [found] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.item WHERE owner_id = ${ownerId} AND sku = 'DESCONOCIDO'`;
  if (found) return found.id;
  const [created] = await ctx.tx<{ id: string }[]>`
    INSERT INTO wms.item (org_id, owner_id, sku, description, attributes, created_by)
    VALUES (${ctx.orgId}, ${ownerId}, 'DESCONOCIDO', ${t('Mercancía sin alta en el maestro (en investigación)')}, ${ctx.tx.json({ placeholder: true })}, ${ctx.actor.id})
    RETURNING id`;
  return created!.id;
}

const docLine = z.object({
  lineNo: z.coerce.number().int().positive().optional(),
  sku: code, qty: z.coerce.number().positive(), lotCode: code.optional(), expiryDate: isoDate.optional(),
  lpnCode: code.optional(),
});

/** Inserta el documento y sus líneas (ASN, orden de compra o traspaso). */
async function createDocument(ctx: CommandContext, p: {
  warehouseCode: string; number: string; kind: 'asn' | 'purchase_order' | 'transfer'; ownerCode?: string; supplierCode?: string;
  sourceWarehouseId?: string | null; expectedAt?: string; reference?: string; lines: z.infer<typeof docLine>[];
}) {
  const w = await warehouseByCode(ctx.tx, ctx.orgId, p.warehouseCode);
  const owner = p.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, p.ownerCode) : await defaultOwner(ctx.tx, ctx.orgId);
  let supplierId: string | null = null;
  if (p.supplierCode) {
    const [s] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${ctx.orgId} AND kind = 'supplier' AND code = ${p.supplierCode}`;
    if (!s) throw missing(t('No encontré el proveedor "{supplierCode}".', { supplierCode: p.supplierCode }));
    supplierId = s.id;
  }
  const [asn] = await ctx.tx<{ id: string }[]>`
    INSERT INTO wms.asn (org_id, warehouse_id, owner_id, supplier_id, asn_number, expected_at, reference, source_message_id, created_by,
                         doc_kind, source_warehouse_id)
    VALUES (${ctx.orgId}, ${w.id}, ${owner.id}, ${supplierId}, ${p.number}, ${p.expectedAt ?? null}, ${p.reference ?? null},
            ${ctx.sourceMessageId ?? null}, ${ctx.actor.id}, ${p.kind}, ${p.sourceWarehouseId ?? null})
    RETURNING id`;
  let n = 0;
  for (const line of p.lines) {
    n += 1;
    const item = await itemByCode(ctx.tx, ctx.orgId, line.sku, owner.id);
    await ctx.tx`INSERT INTO wms.asn_line (org_id, asn_id, line_no, item_id, expected_qty, lot_code, expiry_date, lpn_code)
                 VALUES (${ctx.orgId}, ${asn!.id}, ${line.lineNo ?? n}, ${item.id}, ${line.qty * item.factor}, ${line.lotCode ?? null},
                         ${line.expiryDate ?? null}, ${line.lpnCode ?? null})`;
  }
  await ctx.audit(`${p.kind}.create`, 'asn', asn!.id, null, { number: p.number, kind: p.kind, lines: p.lines.length });
  return { id: asn!.id, warehouseId: w.id, ownerId: owner.id };
}

export function registerInbound(r: Registry) {
  r.command({
    name: 'asn.create',
    description: m('Registra lo que se espera recibir: aviso de llegada (ASN) del proveedor u orden de compra sin ASN (docKind purchase_order).'),
    input: z.object({
      warehouseCode: code, asnNumber: code, docKind: z.enum(['asn', 'purchase_order']).default('asn'),
      ownerCode: code.optional(), supplierCode: code.optional(),
      expectedAt: z.string().datetime({ offset: true }).optional(), reference: z.string().max(200).optional(),
      lines: z.array(docLine).min(1).max(5000),
      customFields: customFieldsInput('asn'),
    }),
    importable: { entity: 'asn', order: 60, label: m('Avisos de llegada (ASN)') },
    async scope(i, ctx) {
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : await defaultOwner(ctx.tx, ctx.orgId);
      return { warehouseId: (await warehouseForCommand(ctx, i.warehouseCode)).id, ownerId: owner.id };
    },
    async handler(ctx, i) {
      const doc = await createDocument(ctx, { ...i, number: i.asnNumber, kind: i.docKind });
      await saveCustomFields(ctx, 'asn', doc.id, i.customFields, { creating: true });
      await ctx.emit('asn.created', { asnId: doc.id, asnNumber: i.asnNumber, docKind: i.docKind, warehouseCode: i.warehouseCode });
      return { id: doc.id, asnNumber: i.asnNumber, docKind: i.docKind, lines: i.lines.length };
    },
  });

  r.command({
    name: 'asn.expect_transfer',
    description: m('Registra un traspaso que viene de otro almacén para recibirlo aquí. Lo llama el proceso de traspasos al embarcar.'),
    input: z.object({
      warehouseCode: code, transferNumber: code, sourceWarehouseCode: code, ownerCode: code.optional(),
      expectedAt: z.string().datetime({ offset: true }).optional(), lines: z.array(docLine).min(1).max(5000),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseForCommand(ctx, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      if (i.sourceWarehouseCode === i.warehouseCode) throw invalid(t('El almacén de origen y destino del traspaso son el mismo.'));
      const src = await warehouseByCode(ctx.tx, ctx.orgId, i.sourceWarehouseCode);
      const doc = await createDocument(ctx, { ...i, number: i.transferNumber, kind: 'transfer', sourceWarehouseId: src.id });
      await ctx.emit('asn.created', { asnId: doc.id, asnNumber: i.transferNumber, docKind: 'transfer', warehouseCode: i.warehouseCode });
      return { id: doc.id, transferNumber: i.transferNumber, lines: i.lines.length };
    },
  });

  r.command({
    name: 'asn.cancel',
    description: m('Cancela un documento esperado que todavía no se empieza a recibir.'),
    input: z.object({ asnId: z.string().uuid(), reason: z.string().trim().min(3) }),
    async scope(i, ctx) {
      const [a] = await ctx.tx<{ warehouse_id: string; owner_id: string }[]>`SELECT warehouse_id, owner_id FROM wms.asn WHERE id = ${i.asnId} AND org_id = ${ctx.orgId}`;
      if (!a) throw missing(t('No encontré el ASN.'));
      return { warehouseId: a.warehouse_id, ownerId: a.owner_id };
    },
    async handler(ctx, i) {
      const [a] = await ctx.tx<{ status: string }[]>`SELECT status FROM wms.asn WHERE id = ${i.asnId} FOR UPDATE`;
      if (a!.status !== 'open') throw conflict(t('El ASN está {status}; solo se cancela si sigue abierto.', { status: a!.status }));
      await ctx.tx`UPDATE wms.asn SET status = 'cancelled', updated_by = ${ctx.actor.id} WHERE id = ${i.asnId}`;
      await ctx.audit('asn.cancel', 'asn', i.asnId, null, i);
      return { asnId: i.asnId };
    },
  });

  r.command({
    name: 'asn.close_short',
    description: m('Cierra un documento aunque falte mercancía (el proveedor ya no la mandará). Registra cada faltante y avisa por evento.'),
    input: z.object({ asnId: z.string().uuid(), reason: z.string().trim().min(5) }),
    async scope(i, ctx) {
      const [a] = await ctx.tx<{ warehouse_id: string; owner_id: string }[]>`SELECT warehouse_id, owner_id FROM wms.asn WHERE id = ${i.asnId} AND org_id = ${ctx.orgId}`;
      if (!a) throw missing(t('No encontré el documento.'));
      return { warehouseId: a.warehouse_id, ownerId: a.owner_id };
    },
    async handler(ctx, i) {
      const [a] = await ctx.tx<{ status: string; doc_kind: string }[]>`SELECT status, doc_kind FROM wms.asn WHERE id = ${i.asnId} FOR UPDATE`;
      if (a!.status === 'closed' || a!.status === 'cancelled') throw conflict(t('{doc_kind} ya está {status}.', { doc_kind: docLabel(a!.doc_kind), status: a!.status }));
      const [open] = await ctx.tx<{ receipt_number: string }[]>`SELECT receipt_number FROM wms.receipt WHERE asn_id = ${i.asnId} AND status = 'open' LIMIT 1`;
      if (open) throw conflict(t('La recepción {receipt_number} sigue abierta: ciérrala antes de cerrar el documento con faltante.', { receipt_number: open.receipt_number }));
      const differences = await closeDocument(ctx, i.asnId, true, i.reason);
      await ctx.audit('asn.close_short', 'asn', i.asnId, { status: a!.status }, { reason: i.reason, differences });
      return { asnId: i.asnId, differences };
    },
  });

  // ---------------------------------------------------------------------
  // Recepción
  // ---------------------------------------------------------------------
  const openInput = z.object({
    warehouseCode: code, dockLocationCode: code,
    // Uno de estos (o ninguno = recepción ciega).
    asnNumber: code.optional(), poNumber: code.optional(), transferNumber: code.optional(),
    ownerCode: code.optional(), note: z.string().max(500).optional(),
    customFields: customFieldsInput('receipt'),
  });
  const docRef = (i: z.infer<typeof openInput>) =>
    i.asnNumber ? { number: i.asnNumber, kind: null } : i.poNumber ? { number: i.poNumber, kind: 'purchase_order' }
      : i.transferNumber ? { number: i.transferNumber, kind: 'transfer' } : null;

  r.command({
    name: 'receipt.open',
    description: m('Abre una recepción en un andén: contra ASN, orden de compra, traspaso o ciega. Revisa la cita (tarde, antes, sin cita).'),
    input: openInput,
    async scope(i, ctx) {
      return { warehouseId: (await warehouseForCommand(ctx, i.warehouseCode)).id };
    },
    async needsApproval(i, ctx) {
      // Solo si la política lo pide: un camión sin cita necesita que alguien autorice descargarlo.
      const ref = docRef(i);
      if (!ref) return null;
      const w = await warehouseForCommand(ctx, i.warehouseCode);
      const doc = await findDocument(ctx, ref.number, ref.kind, i.ownerCode);
      const policy = (await resolveSetting<string>(ctx.tx, ctx.orgId, APPOINTMENT_POLICY.key, { warehouseId: w.id, ownerId: doc.owner_id })).value;
      if (policy !== 'approve' || (await appointmentFor(ctx, w.id, ref.number))) return null;
      return { reason: t('Descargar {number} sin cita de andén', { number: ref.number }), impact: { document: ref.number }, warehouseId: w.id };
    },
    async handler(ctx, i) {
      const w = await warehouseForCommand(ctx, i.warehouseCode);
      const dock = await locationByCode(ctx.tx, w.id, i.dockLocationCode);
      if (dock.role !== 'receiving') throw invalid(t('La ubicación {code} no es de recepción.', { code: dock.code }));
      let asnId: string | null = null;
      let ownerId: string;
      let arrival: string | null = null;
      let appointmentId: string | null = null;
      const ref = docRef(i);
      if (ref) {
        const a = await findDocument(ctx, ref.number, ref.kind, i.ownerCode);
        if (a.warehouse_id !== w.id) throw invalid(t('{doc_kind} {number} es de otro almacén.', { doc_kind: docLabel(a.doc_kind), number: ref.number }));
        if (a.status === 'closed' || a.status === 'cancelled') throw conflict(t('{doc_kind} {number} está {status}.', { doc_kind: docLabel(a.doc_kind), number: ref.number, status: a.status }));
        asnId = a.id;
        ownerId = a.owner_id;
        await ctx.tx`UPDATE wms.asn SET status = 'receiving' WHERE id = ${a.id}`;

        // Cita de andén: a tiempo, tarde, antes o sin cita.
        const policy = (await resolveSetting<string>(ctx.tx, ctx.orgId, APPOINTMENT_POLICY.key, { warehouseId: w.id, ownerId })).value;
        const appt = await appointmentFor(ctx, w.id, ref.number);
        if (appt) {
          appointmentId = appt.id;
          const tol = (await resolveSetting<number>(ctx.tx, ctx.orgId, ARRIVAL_TOLERANCE.key, { warehouseId: w.id })).value * 60_000;
          const [now] = await ctx.tx<{ t: Date }[]>`SELECT now() AS t`;
          const diff = now!.t.getTime() - new Date(appt.starts_at).getTime();
          arrival = diff > tol ? 'late' : diff < -tol ? 'early' : 'on_time';
          // La cita queda como "llegó" (la agenda de andenes vive en yard.ts).
          if (appt.status === 'scheduled') await ctx.tx`UPDATE wms.dock_appointment SET status = 'arrived', arrived_at = now() WHERE id = ${appt.id}`;
        } else if (policy !== 'none') {
          arrival = 'unscheduled';
        }
      } else {
        // Sin dueño indicado: el único dueño del usuario (inquilino de una plaza) o el de la organización.
        const onlyOwner = !ctx.actor.scope.allOwners && ctx.actor.scope.ownerIds.length === 1 ? ctx.actor.scope.ownerIds[0]! : null;
        ownerId = i.ownerCode ? (await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode)).id : onlyOwner ?? (await defaultOwner(ctx.tx, ctx.orgId)).id;
      }
      assertOwnerInScope(ctx.actor, ownerId, w.id);
      const [seq] = await ctx.tx<{ n: number }[]>`SELECT nextval('wms.receipt_number_seq')::int AS n`;
      const number = `REC-${String(seq!.n).padStart(6, '0')}`;
      const [rec] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.receipt (org_id, warehouse_id, asn_id, owner_id, receipt_number, dock_location_id, opened_by, note, appointment_id, arrival)
        VALUES (${ctx.orgId}, ${w.id}, ${asnId}, ${ownerId}, ${number}, ${dock.id}, ${ctx.actor.id}, ${i.note ?? null}, ${appointmentId}, ${arrival})
        RETURNING id`;
      if (arrival === 'late' || arrival === 'early' || arrival === 'unscheduled') {
        const kind = arrival === 'late' ? 'late_arrival' : arrival === 'early' ? 'early_arrival' : 'no_appointment';
        await recordDiscrepancy(ctx, { warehouseId: w.id, kind, receiptId: rec!.id, asnId, detail: { document: ref?.number ?? null }, open: false });
        await ctx.emit('receipt.arrival_exception', { receiptId: rec!.id, receiptNumber: number, arrival, document: ref?.number ?? null });
      }
      await saveCustomFields(ctx, 'receipt', rec!.id, i.customFields, { creating: true });
      await ctx.audit('receipt.open', 'receipt', rec!.id, null, i);
      return { receiptId: rec!.id, receiptNumber: number, arrival };
    },
  });

  /** Mismas reglas para pedir aprobación al recibir una línea. */
  async function lineApproval(ctx: CommandContext, rec: ReceiptRow, i: ReceiveInput) {
    if (rec.status !== 'open') return null; // el handler explica por qué no
    const item = await findItem(ctx, i.sku, rec.owner_id);
    const units = i.qty * (await uomFactor(ctx, item, i.uom));
    const ev = await evaluateLine(ctx, rec, item, i, units);
    if (!ev.approvals.length) return null;
    return { reason: ev.approvals.join(' · '), impact: { sku: item.sku, qty: units }, warehouseId: rec.warehouse_id };
  }

  r.command({
    name: 'receipt.receive_line',
    description:
      m('Recibe lo escaneado en el andén (por pieza, caja o tarima con LPN) y crea su tarea de acomodo. Revisa lote, caducidad, vida útil, temperatura, serie, lo dañado y lo que pide el documento; lo dudoso pide aprobación o queda retenido.'),
    input: z.object({ receiptId: z.string().uuid(), ...receiveFields }),
    async scope(i, ctx) {
      const rec = await loadReceipt(ctx, i.receiptId, false);
      return { warehouseId: rec.warehouse_id, ownerId: rec.owner_id };
    },
    async needsApproval(i, ctx) {
      return lineApproval(ctx, await loadReceipt(ctx, i.receiptId, false), i);
    },
    async handler(ctx, i) {
      const rec = await loadReceipt(ctx, i.receiptId);
      return receiveCore(ctx, rec, i);
    },
  });

  r.command({
    name: 'receipt.receive_lpn',
    description: m('Recibe de un escaneo una tarima completa (LPN/SSCC) tal como la anuncia el documento.'),
    permission: 'receipt.receive_line',
    input: z.object({ receiptId: z.string().uuid(), lpnCode: code, temperatureC: z.coerce.number().min(-80).max(80).optional() }),
    async scope(i, ctx) {
      const rec = await loadReceipt(ctx, i.receiptId, false);
      return { warehouseId: rec.warehouse_id, ownerId: rec.owner_id };
    },
    async handler(ctx, i) {
      const rec = await loadReceipt(ctx, i.receiptId);
      if (!rec.asn_id) throw invalid(t('Una recepción ciega no sabe qué trae la tarima: recibe pieza por pieza.'));
      const lines = await ctx.tx<{ sku: string; pending: number; lot_code: string | null; expiry_date: string | null; serial_controlled: boolean }[]>`
        SELECT it.sku, (l.expected_qty - l.received_qty)::float AS pending, l.lot_code, l.expiry_date::text, it.serial_controlled
        FROM wms.asn_line l JOIN wms.item it ON it.id = l.item_id
        WHERE l.asn_id = ${rec.asn_id} AND l.lpn_code = ${i.lpnCode} ORDER BY l.line_no`;
      if (!lines.length) throw missing(t('No encontré la tarima {lpnCode} en {doc_kind}. Recíbela pieza por pieza.', { lpnCode: i.lpnCode, doc_kind: docLabel(rec.doc_kind) }));
      if (lines.some((l) => l.serial_controlled)) throw invalid(t('La tarima trae artículos con serie: escanea cada serie.'));
      if (lines.every((l) => l.pending <= 0)) throw conflict(t('La tarima {lpnCode} ya se recibió.', { lpnCode: i.lpnCode }));
      const results = [];
      for (const l of lines.filter((x) => x.pending > 0)) {
        results.push(await receiveCore(ctx, rec, {
          sku: l.sku, qty: l.pending, lotCode: l.lot_code ?? undefined, expiryDate: l.expiry_date ?? undefined,
          lpnCode: i.lpnCode, temperatureC: i.temperatureC,
        }));
      }
      return { lpnCode: i.lpnCode, lines: results };
    },
  });

  r.command({
    name: 'receipt.refuse',
    description: m('Registra mercancía que se rechaza en el andén (no entra al inventario): caducada, dañada, fuera de temperatura, no pedida...'),
    permission: 'receipt.receive_line',
    input: z.object({
      receiptId: z.string().uuid(), sku: code.optional(), scannedCode: code.optional(), qty: z.coerce.number().positive(),
      uom: z.string().trim().min(1).max(10).optional(),
      reason: z.enum(['damaged', 'expired', 'short_shelf_life', 'temperature', 'not_ordered', 'wrong_item', 'other']),
      note: z.string().max(500).optional(),
    }),
    async scope(i, ctx) {
      const rec = await loadReceipt(ctx, i.receiptId, false);
      return { warehouseId: rec.warehouse_id, ownerId: rec.owner_id };
    },
    async handler(ctx, i) {
      const rec = await loadReceipt(ctx, i.receiptId);
      if (rec.status !== 'open') throw conflict(t('La recepción {receipt_number} está {status}.', { receipt_number: rec.receipt_number, status: rec.status }));
      if (!i.sku && !i.scannedCode) throw invalid(t('Indica el SKU o lo que dice la etiqueta.'));
      let itemId: string | null = null;
      let units = i.qty;
      let docLineId: string | null = null;
      if (i.sku) {
        const item = await findItem(ctx, i.sku, rec.owner_id);
        itemId = item.id;
        units = i.qty * (await uomFactor(ctx, item, i.uom));
        if (rec.asn_id) {
          const [l] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.asn_line WHERE asn_id = ${rec.asn_id} AND item_id = ${item.id}
                                                     ORDER BY (received_qty + refused_qty < expected_qty) DESC, line_no LIMIT 1`;
          if (l) {
            docLineId = l.id;
            await ctx.tx`UPDATE wms.asn_line SET refused_qty = refused_qty + ${units} WHERE id = ${l.id}`;
          }
        }
      }
      const id = await recordDiscrepancy(ctx, {
        warehouseId: rec.warehouse_id, kind: 'refused', receiptId: rec.id, asnId: rec.asn_id, asnLineId: docLineId, itemId,
        qty: units, scannedCode: i.scannedCode ?? null, reasonCode: i.reason, description: i.note ?? null,
      });
      await ctx.emit('receipt.refused', { receiptId: rec.id, discrepancyId: id, itemId, qty: units, reason: i.reason });
      return { discrepancyId: id, qty: units };
    },
  });

  r.command({
    name: 'receipt.receive_unknown',
    description: m('Recibe algo que no está dado de alta en el maestro: se deja retenido en la ubicación de pendientes y se abre una investigación.'),
    permission: 'receipt.receive_line',
    input: z.object({
      receiptId: z.string().uuid(), scannedCode: code, qty: z.coerce.number().positive(),
      description: z.string().trim().min(3).max(300), note: z.string().max(500).optional(),
    }),
    async scope(i, ctx) {
      const rec = await loadReceipt(ctx, i.receiptId, false);
      return { warehouseId: rec.warehouse_id, ownerId: rec.owner_id };
    },
    async handler(ctx, i) {
      const rec = await loadReceipt(ctx, i.receiptId);
      if (rec.status !== 'open') throw conflict(t('La recepción {receipt_number} está {status}.', { receipt_number: rec.receipt_number, status: rec.status }));
      // Un artículo comodín por dueño guarda físicamente lo desconocido mientras se investiga.
      const placeholder = await ensurePlaceholderItem(ctx, rec.owner_id);
      const pendingCode = (await resolveSetting<string>(ctx.tx, ctx.orgId, UNKNOWN_ITEM_LOCATION.key, { warehouseId: rec.warehouse_id })).value;
      const location = pendingCode ? await locationByCode(ctx.tx, rec.warehouse_id, pendingCode) : { id: rec.dock_location_id, code: null };
      const movementId = await applyMovement(ctx, {
        type: 'receive', itemId: placeholder, ownerId: rec.owner_id, to: { locationId: location.id, status: 'hold' }, qty: i.qty,
        note: t('Desconocido: {scannedCode} ({description})', { scannedCode: i.scannedCode, description: i.description }), reference: { kind: 'receipt', id: rec.id },
      });
      const [line] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.receipt_line (org_id, receipt_id, item_id, qty, stock_status, movement_id, note, created_by)
        VALUES (${ctx.orgId}, ${rec.id}, ${placeholder}, ${i.qty}, 'hold', ${movementId}, ${i.note ?? null}, ${ctx.actor.id}) RETURNING id`;
      const id = await recordDiscrepancy(ctx, {
        warehouseId: rec.warehouse_id, kind: 'unknown_item', receiptId: rec.id, asnId: rec.asn_id, receiptLineId: line!.id,
        qty: i.qty, scannedCode: i.scannedCode, description: i.description, detail: { locationId: location.id, movementId },
      });
      await ctx.emit('receipt.unknown_item', { receiptId: rec.id, discrepancyId: id, scannedCode: i.scannedCode, qty: i.qty });
      return { investigationId: id, receiptLineId: line!.id, location: location.code ?? t('andén'), status: 'hold' };
    },
  });

  r.command({
    name: 'receipt.resolve_unknown',
    description: m('Cierra la investigación de un artículo desconocido: lo identifica (ya dado de alta) y lo manda a acomodo, o lo devuelve al proveedor.'),
    input: z.object({
      investigationId: z.string().uuid(), action: z.enum(['identify', 'return_to_vendor']),
      sku: code.optional(), lotCode: code.optional(), expiryDate: isoDate.optional(), serial: code.optional(),
      resolution: z.string().trim().min(3).max(500),
    }),
    async scope(i, ctx) {
      const [d] = await ctx.tx<{ warehouse_id: string }[]>`SELECT warehouse_id FROM wms.receipt_discrepancy WHERE id = ${i.investigationId} AND org_id = ${ctx.orgId}`;
      if (!d) throw missing(t('No encontré la investigación.'));
      return { warehouseId: d.warehouse_id };
    },
    async handler(ctx, i) {
      const [d] = await ctx.tx<{ id: string; kind: string; status: string; receipt_id: string; receipt_line_id: string; qty: number; detail: { locationId: string; movementId: number } }[]>`
        SELECT id, kind, status, receipt_id, receipt_line_id, qty::float, detail FROM wms.receipt_discrepancy WHERE id = ${i.investigationId} FOR UPDATE`;
      if (d!.kind !== 'unknown_item') throw invalid(t('Esa discrepancia no es un artículo desconocido; usa receipt.resolve_discrepancy.'));
      if (d!.status !== 'open') throw conflict(t('La investigación ya está cerrada.'));
      const rec = await loadReceipt(ctx, d!.receipt_id);
      if (rec.status === 'void') throw conflict(t('La recepción fue anulada.'));
      const original = await loadMovement(ctx, d!.detail.movementId);
      const from = { locationId: d!.detail.locationId, status: 'hold' as const };
      let result: Record<string, unknown>;
      if (i.action === 'return_to_vendor') {
        const movementId = await applyMovement(ctx, {
          type: 'ship', itemId: original.item_id, ownerId: original.owner_id, from, qty: d!.qty, reasonCode: 'return_to_vendor',
          note: t('Devolución al proveedor de desconocido: {resolution}', { resolution: i.resolution }), reference: { kind: 'receipt', id: rec.id },
        });
        result = { movementId };
      } else {
        if (!i.sku) throw invalid(t('Indica el SKU con el que ya se dio de alta.'));
        // Sale el comodín y entra el artículo real en el mismo lugar, como corrección de identificación.
        await applyMovement(ctx, {
          type: 'correct', itemId: original.item_id, ownerId: original.owner_id, from, qty: d!.qty, correctsMovementId: original.id,
          note: t('Identificado como {sku}: {resolution}', { sku: i.sku, resolution: i.resolution }), reference: { kind: 'receipt', id: rec.id },
        });
        await ctx.tx`UPDATE wms.receipt_line SET voided = true, voided_at = now(), voided_by = ${ctx.actor.id},
                     void_reason = ${t('Identificado como {sku}', { sku: i.sku })} WHERE id = ${d!.receipt_line_id}`;
        result = await receiveCore(ctx, rec, { sku: i.sku, qty: d!.qty, lotCode: i.lotCode, expiryDate: i.expiryDate, serial: i.serial }, {
          locationId: d!.detail.locationId, movementType: 'correct', correctsMovementId: original.id, replacesLineId: d!.receipt_line_id,
          allowClosed: true, approved: true,
        });
      }
      const resolution = `${i.action === 'identify' ? t('Identificado como {sku}', { sku: i.sku }) : t('Devuelto al proveedor')}: ${i.resolution}`;
      await ctx.tx`UPDATE wms.receipt_discrepancy SET status = 'resolved', resolved_at = now(), resolved_by = ${ctx.actor.id}, resolution = ${resolution}
                   WHERE id = ${d!.id}`;
      await ctx.audit('receipt.resolve_unknown', 'receipt_discrepancy', d!.id, { status: 'open' }, i);
      return { investigationId: d!.id, action: i.action, ...result };
    },
  });

  r.command({
    name: 'receipt.resolve_discrepancy',
    description: m('Marca una discrepancia de recepción como atendida, con lo que se hizo (reclamo al proveedor, reetiquetado, etc.).'),
    input: z.object({ discrepancyId: z.string().uuid(), resolution: z.string().trim().min(3).max(500) }),
    async scope(i, ctx) {
      const [d] = await ctx.tx<{ warehouse_id: string }[]>`SELECT warehouse_id FROM wms.receipt_discrepancy WHERE id = ${i.discrepancyId} AND org_id = ${ctx.orgId}`;
      if (!d) throw missing(t('No encontré la discrepancia.'));
      return { warehouseId: d.warehouse_id };
    },
    async handler(ctx, i) {
      const [d] = await ctx.tx<{ kind: string; status: string }[]>`SELECT kind, status FROM wms.receipt_discrepancy WHERE id = ${i.discrepancyId} FOR UPDATE`;
      if (d!.kind === 'unknown_item') throw invalid(t('Un artículo desconocido se cierra con receipt.resolve_unknown (identificar o devolver).'));
      if (d!.status !== 'open') throw conflict(t('La discrepancia ya está atendida.'));
      await ctx.tx`UPDATE wms.receipt_discrepancy SET status = 'resolved', resolved_at = now(), resolved_by = ${ctx.actor.id}, resolution = ${i.resolution}
                   WHERE id = ${i.discrepancyId}`;
      await ctx.audit('receipt.resolve_discrepancy', 'receipt_discrepancy', i.discrepancyId, d, i);
      return { discrepancyId: i.discrepancyId };
    },
  });

  r.command({
    name: 'receipt.correct_line',
    description:
      m('Corrige una línea mal recibida (cantidad, artículo, lote, caducidad, serie): revierte lo recibido y, si se indica, recibe lo correcto. Queda como error humano y en la auditoría; nada se borra.'),
    permission: 'receipt.receive_line',
    input: z.object({
      receiptLineId: z.string().uuid(), reason: z.string().trim().min(5).max(500),
      replacement: z.object({
        sku: code.optional(), qty: z.coerce.number().positive().optional(), uom: z.string().trim().min(1).max(10).optional(),
        lotCode: code.optional(), expiryDate: isoDate.optional(), serial: code.optional(),
      }).optional(),
    }),
    destructive: true,
    async scope(i, ctx) {
      const [l] = await ctx.tx<{ warehouse_id: string; owner_id: string }[]>`
        SELECT r.warehouse_id, r.owner_id FROM wms.receipt_line rl JOIN wms.receipt r ON r.id = rl.receipt_id
        WHERE rl.id = ${i.receiptLineId} AND rl.org_id = ${ctx.orgId}`;
      if (!l) throw missing(t('No encontré la línea de recepción.'));
      return { warehouseId: l.warehouse_id, ownerId: l.owner_id };
    },
    async needsApproval(i, ctx) {
      // Igual que movement.correct: quien capturó corrige solo dentro de la ventana y bajo el umbral.
      const [l] = await ctx.tx<{ created_by: string | null; created_at: Date; qty: number; item_id: string; warehouse_id: string }[]>`
        SELECT rl.created_by, rl.created_at, rl.qty::float, rl.item_id, r.warehouse_id FROM wms.receipt_line rl JOIN wms.receipt r ON r.id = rl.receipt_id
        WHERE rl.id = ${i.receiptLineId}`;
      const windowHours = (await resolveSetting<number>(ctx.tx, ctx.orgId, CORRECTION_WINDOW_HOURS.key, { warehouseId: l!.warehouse_id })).value;
      const threshold = (await resolveSetting<number>(ctx.tx, ctx.orgId, ADJUST_APPROVAL_UNITS.key, { warehouseId: l!.warehouse_id, itemId: l!.item_id })).value;
      const ageHours = (Date.now() - new Date(l!.created_at).getTime()) / 3_600_000;
      const own = l!.created_by === ctx.actor.id;
      if (own && ageHours <= windowHours && l!.qty <= threshold) return null;
      const why = !own ? t('la capturó otra persona') : ageHours > windowHours ? t('pasaron más de {windowHours} h', { windowHours }) : t('supera {threshold} unidades', { threshold });
      return { reason: t('Corregir una línea de recepción ({why})', { why }), impact: { qty: l!.qty }, warehouseId: l!.warehouse_id };
    },
    async handler(ctx, i) {
      const [l] = await ctx.tx<{
        id: string; receipt_id: string; voided: boolean; movement_id: number; putaway_task_id: string | null; asn_line_id: string | null;
        qty: number; stock_status: string; inspection_id: string | null; sku: string; lot_code: string | null; expiry_date: string | null;
        serial: string | null; lpn_code: string | null; temperature_c: number | null;
      }[]>`
        SELECT rl.id, rl.receipt_id, rl.voided, rl.movement_id, rl.putaway_task_id, rl.asn_line_id, rl.qty::float, rl.stock_status,
               rl.inspection_id, it.sku, lot.lot_code, lot.expiry_date::text, rl.serial, lpn.code AS lpn_code, rl.temperature_c::float
        FROM wms.receipt_line rl JOIN wms.item it ON it.id = rl.item_id LEFT JOIN wms.lot lot ON lot.id = rl.lot_id
        LEFT JOIN wms.lpn lpn ON lpn.id = rl.lpn_id
        WHERE rl.id = ${i.receiptLineId} FOR UPDATE OF rl`;
      if (l!.voided) throw conflict(t('Esa línea ya fue anulada o corregida.'));
      const rec = await loadReceipt(ctx, l!.receipt_id);
      if (rec.status === 'void') throw conflict(t('La recepción está anulada.'));
      if (l!.putaway_task_id) {
        const [row] = await ctx.tx<{ status: string; done_qty: number }[]>`SELECT status, done_qty::float FROM wms.task WHERE id = ${l!.putaway_task_id} FOR UPDATE`;
        if (row && (row.status === 'done' || row.done_qty > 0)) {
          throw conflict(t('Esa línea ya se acomodó (todo o en parte). Regresa la mercancía al andén o corrige el acomodo con movement.correct antes de corregir la recepción.'));
        }
        if (row && row.status !== 'cancelled') {
          await ctx.tx`UPDATE wms.task SET status = 'cancelled', finished_at = now(), payload = payload || ${ctx.tx.json({ cancelReason: t('Línea de recepción corregida') })}
                       WHERE id = ${l!.putaway_task_id}`;
        }
      }
      if (l!.inspection_id) {
        const [insp] = await ctx.tx<{ status: string }[]>`SELECT status FROM wms.inbound_inspection WHERE id = ${l!.inspection_id} FOR UPDATE`;
        if (insp && insp.status !== 'pending') throw conflict(t('Calidad ya dictaminó esa línea; corrige con movement.correct sobre los movimientos de calidad.'));
        await ctx.tx`UPDATE wms.inbound_inspection SET status = 'cancelled', note = ${t('Línea corregida: {reason}', { reason: i.reason })} WHERE id = ${l!.inspection_id}`;
      }
      // 1) Revierte lo recibido (movimiento inverso, categoría error humano).
      const reversalId = await reverseMovement(ctx, await loadMovement(ctx, l!.movement_id), t('Corrección de recepción: {reason}', { reason: i.reason }));
      if (l!.asn_line_id) {
        await ctx.tx`UPDATE wms.asn_line SET received_qty = greatest(received_qty - ${l!.qty}, 0),
                     damaged_qty = greatest(damaged_qty - ${l!.stock_status === 'damaged' ? l!.qty : 0}, 0) WHERE id = ${l!.asn_line_id}`;
      }
      await ctx.tx`UPDATE wms.receipt_line SET voided = true, voided_at = now(), voided_by = ${ctx.actor.id}, void_reason = ${i.reason} WHERE id = ${l!.id}`;

      // 2) Recibe lo correcto, si se indicó.
      let replacement: Record<string, unknown> | null = null;
      if (i.replacement) {
        const rp = i.replacement;
        replacement = await receiveCore(ctx, rec, {
          sku: rp.sku ?? l!.sku, qty: rp.qty ?? l!.qty, uom: rp.qty ? rp.uom : undefined,
          lotCode: rp.lotCode ?? l!.lot_code ?? undefined, expiryDate: rp.expiryDate ?? l!.expiry_date ?? undefined,
          serial: rp.serial ?? l!.serial ?? undefined, lpnCode: l!.lpn_code ?? undefined, temperatureC: l!.temperature_c ?? undefined,
        }, { movementType: 'correct', category: 'human_error', correctsMovementId: l!.movement_id, replacesLineId: l!.id, allowClosed: true });
      }
      await recordDiscrepancy(ctx, {
        warehouseId: rec.warehouse_id, kind: 'correction', receiptId: rec.id, asnId: rec.asn_id, asnLineId: l!.asn_line_id,
        receiptLineId: l!.id, qty: l!.qty, reasonCode: 'human_error', description: i.reason,
        detail: { before: { sku: l!.sku, qty: l!.qty, lot: l!.lot_code }, after: i.replacement ?? null }, open: false,
      });
      await ctx.audit('receipt.correct_line', 'receipt_line', l!.id, { sku: l!.sku, qty: l!.qty, lot: l!.lot_code }, { reason: i.reason, replacement: i.replacement ?? null });
      await ctx.emit('receipt.line_corrected', { receiptId: rec.id, receiptLineId: l!.id, reversalId });
      return { receiptLineId: l!.id, reversalId, replacement };
    },
  });

  r.command({
    name: 'receipt.close',
    description:
      m('Cierra la recepción y reporta diferencias contra el documento. Si ya llegó todo, cierra el documento; si falta, el documento queda abierto para otra entrega o para cerrarlo con faltante (asn.close_short).'),
    input: z.object({ receiptId: z.string().uuid() }),
    async scope(i, ctx) {
      const rec = await loadReceipt(ctx, i.receiptId, false);
      return { warehouseId: rec.warehouse_id, ownerId: rec.owner_id };
    },
    async handler(ctx, i) {
      const rec = await loadReceipt(ctx, i.receiptId);
      if (rec.status !== 'open') throw conflict(t('La recepción ya está {status}.', { status: rec.status }));
      await ctx.tx`UPDATE wms.receipt SET status = 'closed', closed_at = now() WHERE id = ${rec.id}`;
      let differences: unknown[] = [];
      let documentStatus: string | null = null;
      if (rec.asn_id) {
        const [others] = await ctx.tx<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.receipt WHERE asn_id = ${rec.asn_id} AND status = 'open'`;
        if (!others?.n && (await documentComplete(ctx, rec.asn_id))) {
          differences = await closeDocument(ctx, rec.asn_id, false, null);
          documentStatus = 'closed';
        } else {
          differences = (await documentDifferences(ctx, rec.asn_id)).map(({ line_no, sku, expected_qty, received_qty, difference }) => ({ line_no, sku, expected_qty, received_qty, difference }));
          documentStatus = 'receiving';
        }
      }
      const lines = await ctx.tx`
        SELECT it.sku, lot.lot_code, lot.expiry_date, rl.serial, rl.qty::float, rl.stock_status
        FROM wms.receipt_line rl JOIN wms.item it ON it.id = rl.item_id LEFT JOIN wms.lot lot ON lot.id = rl.lot_id
        WHERE rl.receipt_id = ${rec.id} AND NOT rl.voided`;
      await ctx.audit('receipt.close', 'receipt', rec.id, null, { differences, documentStatus });
      await ctx.emit('receipt.closed', {
        receiptId: rec.id, receiptNumber: rec.receipt_number, asnId: rec.asn_id, asnNumber: rec.doc_number, docKind: rec.doc_kind, lines, differences, documentStatus,
      });
      return { receiptId: rec.id, differences, documentStatus };
    },
  });

  r.command({
    name: 'receipt.void',
    description: m('Anula una recepción capturada por error: revierte lo recibido (si sigue en el andén) y cancela sus acomodos. Requiere aprobación.'),
    input: z.object({ receiptId: z.string().uuid(), reason: z.string().trim().min(5) }),
    destructive: true,
    async scope(i, ctx) {
      return { warehouseId: (await loadReceipt(ctx, i.receiptId, false)).warehouse_id };
    },
    async needsApproval(i, ctx) {
      const rec = await loadReceipt(ctx, i.receiptId, false);
      return { reason: t('Anular la recepción {receipt_number}', { receipt_number: rec.receipt_number }), warehouseId: rec.warehouse_id };
    },
    async handler(ctx, i) {
      const rec = await loadReceipt(ctx, i.receiptId);
      if (rec.status === 'void') throw conflict(t('La recepción ya está anulada.'));
      const lines = await ctx.tx<{ id: string; movement_id: number; putaway_task_id: string | null; asn_line_id: string | null; qty: number; stock_status: string; inspection_id: string | null }[]>`
        SELECT id, movement_id, putaway_task_id, asn_line_id, qty::float, stock_status, inspection_id FROM wms.receipt_line
        WHERE receipt_id = ${rec.id} AND NOT voided FOR UPDATE`;
      for (const l of lines) {
        if (l.putaway_task_id) {
          const [row] = await ctx.tx<{ status: string; done_qty: number }[]>`SELECT status, done_qty::float FROM wms.task WHERE id = ${l.putaway_task_id}`;
          if (row?.status === 'done' || (row?.done_qty ?? 0) > 0) throw conflict(t('Parte de lo recibido ya se acomodó; corrige esos movimientos antes de anular.'));
          await ctx.tx`UPDATE wms.task SET status = 'cancelled', finished_at = now() WHERE id = ${l.putaway_task_id} AND status <> 'cancelled'`;
        }
        if (l.inspection_id) {
          await ctx.tx`UPDATE wms.inbound_inspection SET status = 'cancelled', note = ${t('Recepción anulada: {reason}', { reason: i.reason })} WHERE id = ${l.inspection_id} AND status = 'pending'`;
        }
        const m = await loadMovement(ctx, l.movement_id);
        await reverseMovement(ctx, m, t('Anulación de {receipt_number}: {reason}', { receipt_number: rec.receipt_number, reason: i.reason }), 'void');
        if (l.asn_line_id) {
          await ctx.tx`UPDATE wms.asn_line SET received_qty = greatest(received_qty - ${l.qty}, 0),
                       damaged_qty = greatest(damaged_qty - ${l.stock_status === 'damaged' ? l.qty : 0}, 0) WHERE id = ${l.asn_line_id}`;
        }
        await ctx.tx`UPDATE wms.receipt_line SET voided = true, voided_at = now(), voided_by = ${ctx.actor.id}, void_reason = ${i.reason} WHERE id = ${l.id}`;
      }
      // Las investigaciones y discrepancias abiertas de esta recepción se cierran.
      await ctx.tx`UPDATE wms.receipt_discrepancy SET status = 'resolved', resolved_at = now(), resolved_by = ${ctx.actor.id},
                   resolution = ${t('Recepción anulada: {reason}', { reason: i.reason })} WHERE receipt_id = ${rec.id} AND status = 'open'`;
      await ctx.tx`UPDATE wms.receipt SET status = 'void', closed_at = coalesce(closed_at, now()) WHERE id = ${rec.id}`;
      if (rec.asn_id) await ctx.tx`UPDATE wms.asn SET status = 'receiving' WHERE id = ${rec.asn_id} AND status = 'closed'`;
      await ctx.audit('receipt.void', 'receipt', rec.id, null, { ...i, lines: lines.length });
      await ctx.emit('receipt.voided', { receiptId: rec.id });
      return { receiptId: rec.id, voidedLines: lines.length };
    },
  });

  registerInboundQuality(r);
  registerInboundPutaway(r);
  registerInboundViews(r);
}

// ---------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------
function registerInboundViews(r: Registry) {
  r.query({
    name: 'view.putaway_suggestion',
    description: m('Sugiere ubicación para acomodar un artículo y explica por qué.'),
    input: z.object({ warehouseCode: code, sku: code, lotCode: z.string().optional(), qty: z.number().positive(), status: z.enum(['available', 'quarantine']).default('available') }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      const item = await itemByCode(ctx.db, ctx.orgId, i.sku);
      const [lot] = i.lotCode ? await ctx.db<{ id: string }[]>`SELECT id FROM wms.lot WHERE item_id = ${item.id} AND lot_code = ${i.lotCode}` : [];
      return suggestPutaway(ctx.db, ctx.orgId, { warehouseId: w.id, itemId: item.id, lotId: lot?.id ?? null, qty: i.qty * item.factor, status: i.status });
    },
  });

  r.query({
    name: 'view.asns',
    description: m('Documentos esperados (ASN, órdenes de compra, traspasos) con avance de recepción.'),
    input: z.object({ warehouseCode: code, status: z.string().optional() }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT a.id, a.asn_number, a.doc_kind, a.status, a.closed_short, a.expected_at, a.reference, o.code AS owner_code, p.name AS supplier_name,
               count(l.id)::int AS lines, coalesce(sum(l.expected_qty),0)::float AS expected_qty, coalesce(sum(l.received_qty),0)::float AS received_qty,
               coalesce(sum(l.refused_qty),0)::float AS refused_qty
        FROM wms.asn a JOIN wms.warehouse w ON w.id = a.warehouse_id JOIN wms.owner o ON o.id = a.owner_id
        LEFT JOIN wms.partner p ON p.id = a.supplier_id LEFT JOIN wms.asn_line l ON l.asn_id = a.id
        WHERE a.org_id = ${ctx.orgId} AND w.code = ${i.warehouseCode} AND (${i.status ?? null}::text IS NULL OR a.status = ${i.status ?? null})
        GROUP BY a.id, o.code, p.name ORDER BY a.created_at DESC LIMIT 300`;
    },
  });

  r.query({
    name: 'view.asn',
    description: m('Detalle de un documento esperado.'),
    input: z.object({ asnId: z.string().uuid() }),
    async handler(ctx, i) {
      const [a] = await ctx.db`SELECT a.*, w.code AS warehouse_code FROM wms.asn a JOIN wms.warehouse w ON w.id = a.warehouse_id WHERE a.id = ${i.asnId} AND a.org_id = ${ctx.orgId}`;
      if (!a) throw missing(t('No encontré el ASN.'));
      const lines = await ctx.db`SELECT l.line_no, it.sku, it.description, l.expected_qty::float, l.received_qty::float, l.damaged_qty::float,
                                        l.refused_qty::float, l.lot_code, l.expiry_date, l.lpn_code
                                 FROM wms.asn_line l JOIN wms.item it ON it.id = l.item_id WHERE l.asn_id = ${i.asnId} ORDER BY l.line_no`;
      return { ...a, lines };
    },
  });

  r.query({
    name: 'view.receipts',
    description: m('Recepciones del almacén.'),
    input: z.object({ warehouseCode: code, status: z.enum(['open', 'closed', 'void']).optional() }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT r.id, r.receipt_number, r.status, r.arrival, r.created_at, r.closed_at, a.asn_number, a.doc_kind, l.code AS dock, u.display_name AS opened_by_name,
               (SELECT coalesce(sum(qty),0)::float FROM wms.receipt_line rl WHERE rl.receipt_id = r.id AND NOT rl.voided) AS units
        FROM wms.receipt r JOIN wms.warehouse w ON w.id = r.warehouse_id JOIN wms.location l ON l.id = r.dock_location_id
        LEFT JOIN wms.asn a ON a.id = r.asn_id LEFT JOIN wms.app_user u ON u.id = r.opened_by
        WHERE r.org_id = ${ctx.orgId} AND w.code = ${i.warehouseCode} AND (${i.status ?? null}::text IS NULL OR r.status = ${i.status ?? null})
        ORDER BY r.created_at DESC LIMIT 300`;
    },
  });

  r.query({
    name: 'view.receipt',
    description: m('Detalle de una recepción con sus líneas, inspecciones y tareas de acomodo.'),
    input: z.object({ receiptId: z.string().uuid() }),
    async handler(ctx, i) {
      const [rec] = await ctx.db`SELECT r.*, a.asn_number, a.doc_kind, l.code AS dock FROM wms.receipt r JOIN wms.location l ON l.id = r.dock_location_id
                                 LEFT JOIN wms.asn a ON a.id = r.asn_id WHERE r.id = ${i.receiptId} AND r.org_id = ${ctx.orgId}`;
      if (!rec) throw missing(t('No encontré la recepción.'));
      const lines = await ctx.db`
        SELECT rl.id, it.sku, it.description, lot.lot_code, lot.expiry_date, rl.serial, lpn.code AS lpn, rl.qty::float, rl.stock_status,
               rl.temperature_c::float, rl.reason_code, rl.keyed, rl.voided, rl.void_reason, rl.movement_id, t.status AS putaway_status,
               tl.code AS suggested_location, ins.inspection_number, ins.status AS inspection_status, rl.created_at
        FROM wms.receipt_line rl JOIN wms.item it ON it.id = rl.item_id LEFT JOIN wms.lot lot ON lot.id = rl.lot_id
        LEFT JOIN wms.lpn lpn ON lpn.id = rl.lpn_id
        LEFT JOIN wms.task t ON t.id = rl.putaway_task_id LEFT JOIN wms.location tl ON tl.id = t.to_location_id
        LEFT JOIN wms.inbound_inspection ins ON ins.id = rl.inspection_id
        WHERE rl.receipt_id = ${i.receiptId} ORDER BY rl.created_at`;
      return { ...rec, lines };
    },
  });

  r.query({
    name: 'view.receipt_discrepancies',
    description: m('Discrepancias e investigaciones de recepción (faltantes, sobrantes, rechazos, desconocidos, dañados, llegadas).'),
    input: z.object({ warehouseCode: code, status: z.enum(['open', 'resolved', 'all']).default('open'), kind: z.string().optional() }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return ctx.db`
        SELECT d.id, d.kind, d.status, d.qty::float, d.expected_qty::float, d.received_qty::float, d.scanned_code, d.description, d.reason_code,
               it.sku, r.receipt_number, a.asn_number, d.resolution, d.created_at, u.display_name AS created_by_name
        FROM wms.receipt_discrepancy d LEFT JOIN wms.item it ON it.id = d.item_id LEFT JOIN wms.receipt r ON r.id = d.receipt_id
        LEFT JOIN wms.asn a ON a.id = d.asn_id LEFT JOIN wms.app_user u ON u.id = d.created_by
        WHERE d.warehouse_id = ${w.id} AND (${i.status} = 'all' OR d.status = ${i.status})
          AND (${i.kind ?? null}::text IS NULL OR d.kind = ${i.kind ?? null})
        ORDER BY d.created_at DESC LIMIT 500`;
    },
  });

  r.query({
    name: 'view.receiving_board',
    description: m('Tablero del supervisor de recepción: recepciones abiertas, documentos pendientes, discrepancias, inspecciones y acomodo.'),
    input: z.object({ warehouseCode: code }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      const receipts = await ctx.db`
        SELECT r.id, r.receipt_number, r.arrival, a.asn_number, a.doc_kind, l.code AS dock, r.created_at,
               (SELECT count(*)::int FROM wms.receipt_line rl WHERE rl.receipt_id = r.id AND NOT rl.voided) AS lines,
               (SELECT coalesce(sum(qty),0)::float FROM wms.receipt_line rl WHERE rl.receipt_id = r.id AND NOT rl.voided) AS units
        FROM wms.receipt r JOIN wms.location l ON l.id = r.dock_location_id LEFT JOIN wms.asn a ON a.id = r.asn_id
        WHERE r.warehouse_id = ${w.id} AND r.status = 'open' ORDER BY r.created_at`;
      // Documentos sin recepción abierta: esperan llegar, otra entrega o cerrarse con faltante.
      const documents = await ctx.db`
        SELECT a.id, a.asn_number, a.doc_kind, a.status, a.expected_at, p.name AS supplier_name,
               coalesce(sum(l.expected_qty),0)::float AS expected_qty, coalesce(sum(l.received_qty),0)::float AS received_qty,
               coalesce(sum(l.refused_qty),0)::float AS refused_qty
        FROM wms.asn a LEFT JOIN wms.asn_line l ON l.asn_id = a.id LEFT JOIN wms.partner p ON p.id = a.supplier_id
        WHERE a.warehouse_id = ${w.id} AND a.status IN ('open','receiving')
          AND NOT EXISTS (SELECT 1 FROM wms.receipt r WHERE r.asn_id = a.id AND r.status = 'open')
        GROUP BY a.id, p.name ORDER BY a.expected_at NULLS LAST, a.created_at LIMIT 200`;
      const discrepancies = await ctx.db`
        SELECT d.id, d.kind, d.qty::float, d.scanned_code, d.description, d.reason_code, it.sku, r.receipt_number, d.created_at
        FROM wms.receipt_discrepancy d LEFT JOIN wms.item it ON it.id = d.item_id LEFT JOIN wms.receipt r ON r.id = d.receipt_id
        WHERE d.warehouse_id = ${w.id} AND d.status = 'open' ORDER BY d.created_at DESC LIMIT 200`;
      const inspections = await ctx.db`
        SELECT ins.id, ins.inspection_number, it.sku, lot.lot_code, ins.qty::float, ins.sample_qty::float, ins.hold_reason, l.code AS location,
               p.name AS supplier_name, r.receipt_number, ins.created_at
        FROM wms.inbound_inspection ins JOIN wms.item it ON it.id = ins.item_id LEFT JOIN wms.lot lot ON lot.id = ins.lot_id
        JOIN wms.location l ON l.id = ins.location_id JOIN wms.receipt r ON r.id = ins.receipt_id LEFT JOIN wms.partner p ON p.id = ins.supplier_id
        WHERE ins.warehouse_id = ${w.id} AND ins.status = 'pending' ORDER BY ins.created_at LIMIT 200`;
      const putaway = await ctx.db`
        SELECT t.id, t.status, it.sku, lot.lot_code, (t.qty - t.done_qty)::float AS pending, fl.code AS from_location, tl.code AS to_location,
               t.payload->>'strategy' AS strategy, t.payload->>'reason' AS reason, coalesce((t.payload->>'held')::boolean, false) AS held,
               t.payload->>'status' AS stock_status, t.payload->>'step' AS step, u.display_name AS assigned_name, t.reference_id AS receipt_id
        FROM wms.task t JOIN wms.item it ON it.id = t.item_id LEFT JOIN wms.lot lot ON lot.id = t.lot_id
        LEFT JOIN wms.location fl ON fl.id = t.from_location_id LEFT JOIN wms.location tl ON tl.id = t.to_location_id
        LEFT JOIN wms.app_user u ON u.id = t.assigned_to
        WHERE t.warehouse_id = ${w.id} AND t.kind = 'putaway' AND t.status IN ('open','assigned','in_progress')
        ORDER BY t.created_at LIMIT 300`;
      const kpis = {
        openReceipts: receipts.length,
        pendingDocuments: documents.length,
        openDiscrepancies: discrepancies.length,
        pendingInspections: inspections.length,
        putawayPending: putaway.length,
        putawayHeld: putaway.filter((t) => t.held).length,
        putawayWithoutLocation: putaway.filter((t) => !t.to_location).length,
      };
      return { kpis, receipts, documents, discrepancies, inspections, putaway };
    },
  });
}
