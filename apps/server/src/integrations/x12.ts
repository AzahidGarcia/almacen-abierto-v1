// EDI ANSI X12: lector y generador para los documentos que usa un almacén.
//
// Entrada:  940 (orden de embarque del cliente)  → pedido de salida
//           943 (aviso de transferencia/embarque) → ASN
// Salida:   944 (aviso de recibo), 945 (aviso de embarque),
//           856 (ASN hacia el cliente), 846 (inventario disponible)
//
// El lector es estricto: si los conteos de control (SE, GE, IEA) no cuadran,
// se rechaza el archivo completo. Es mejor detener un archivo dudoso que
// procesar la mitad o confundir un pedido con otro.
import { invalid } from '../core/errors.js';
import { t } from '../idiomas/index.js';

export interface X12Transaction {
  type: string;          // ST01, ej. 940
  control: string;       // ST02
  segments: string[][];  // sin ST/SE
}
export interface X12Interchange {
  sender: string;
  receiver: string;
  control: string;       // ISA13
  functionalId: string;  // GS01
  groupControl: string;  // GS06
  version: string;       // GS08
  transactions: X12Transaction[];
  separators: { element: string; component: string; segment: string };
}

export function parseX12(text: string): X12Interchange {
  const raw = text.replace(/^\uFEFF/, '').trimStart();
  if (!raw.startsWith('ISA') || raw.length < 106) throw invalid(t('No parece un archivo X12: debe empezar con ISA.'));
  const element = raw[3]!;
  const component = raw[104]!;
  const segment = raw[105]!;
  const segs = raw.split(segment).map((s) => s.replace(/^[\r\n]+|[\r\n]+$/g, '')).filter(Boolean).map((s) => s.split(element));
  const isa = segs[0]!;
  const iea = segs[segs.length - 1]!;
  if (iea[0] !== 'IEA') throw invalid(t('Falta el cierre IEA: el archivo llegó incompleto.'));
  if (iea[2]?.trim() !== isa[13]?.trim()) throw invalid(t('El número de control del ISA no coincide con el del IEA.'));

  const out: X12Interchange = {
    sender: (isa[6] ?? '').trim(), receiver: (isa[8] ?? '').trim(), control: (isa[13] ?? '').trim(),
    functionalId: '', groupControl: '', version: '', transactions: [], separators: { element, component, segment },
  };
  let groups = 0;
  let current: { tx: X12Transaction; count: number } | null = null;
  let txInGroup = 0;
  for (const s of segs.slice(1, -1)) {
    const id = s[0];
    if (id === 'GS') {
      groups += 1;
      txInGroup = 0;
      out.functionalId = s[1] ?? '';
      out.groupControl = s[6] ?? '';
      out.version = s[8] ?? '';
    } else if (id === 'GE') {
      if (Number(s[1]) !== txInGroup) throw invalid(t('El GE dice {s} transacciones y hay {txInGroup}.', { s: s[1], txInGroup }));
      if (s[2] !== out.groupControl) throw invalid(t('El control del GS no coincide con el del GE.'));
    } else if (id === 'ST') {
      current = { tx: { type: s[1] ?? '', control: s[2] ?? '', segments: [] }, count: 1 };
    } else if (id === 'SE') {
      if (!current) throw invalid(t('Hay un SE sin su ST.'));
      current.count += 1;
      if (Number(s[1]) !== current.count) throw invalid(t('La transacción {control} dice {s} segmentos y tiene {count}.', { control: current.tx.control, s: s[1], count: current.count }));
      if (s[2] !== current.tx.control) throw invalid(t('El control del ST no coincide con el del SE.'));
      out.transactions.push(current.tx);
      txInGroup += 1;
      current = null;
    } else if (current) {
      current.tx.segments.push(s);
      current.count += 1;
    }
  }
  if (current) throw invalid(t('Una transacción quedó sin cerrar (falta SE).'));
  if (Number(iea[1]) !== groups) throw invalid(t('El IEA dice {iea} grupos y hay {groups}.', { iea: iea[1], groups }));
  return out;
}

const find = (segs: string[][], id: string, q?: string) => segs.find((s) => s[0] === id && (q === undefined || s[1] === q));
const date8 = (d?: string) => (d && /^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : undefined);

/** Toma el código de producto de un W01/W04/W07: prefiere el del proveedor (VN), luego comprador (BP) o UPC. */
function productFrom(seg: string[], start: number) {
  const ids: Record<string, string> = {};
  for (let i = start; i + 1 < seg.length; i += 2) if (seg[i] && seg[i + 1]) ids[seg[i]!] = seg[i + 1]!;
  return { sku: ids.VN ?? ids.SK ?? ids.BP ?? ids.UP ?? ids.UK, ids };
}

function party(segs: string[][], code: string) {
  const i = segs.findIndex((s) => s[0] === 'N1' && s[1] === code);
  if (i < 0) return undefined;
  const n1 = segs[i]!;
  const n3 = segs[i + 1]?.[0] === 'N3' ? segs[i + 1] : undefined;
  const n4 = segs.slice(i + 1, i + 4).find((s) => s[0] === 'N4');
  return { name: n1[2], code: n1[4], street: n3?.[1], city: n4?.[1], state: n4?.[2], postalCode: n4?.[3], country: n4?.[4] };
}

/** 940 → forma canónica de pedido. */
export function canonical940(tx: X12Transaction) {
  const w05 = find(tx.segments, 'W05');
  if (!w05?.[2]) throw invalid(t('El 940 no trae número de pedido (W05-02).'));
  const lines = tx.segments.filter((s) => s[0] === 'W01').map((s, i) => {
    const p = productFrom(s, 4);
    if (!p.sku) throw invalid(t('La línea {i} del 940 no trae código de producto.', { i: i + 1 }));
    return { lineNo: i + 1, sku: p.sku, qty: Number(s[1]), uom: s[2] };
  });
  if (!lines.length) throw invalid(t('El 940 no trae líneas (W01).'));
  return {
    orderNumber: w05[2], purchaseOrder: w05[3], warehouseCode: party(tx.segments, 'WH')?.code,
    shipTo: party(tx.segments, 'ST') ?? {}, requestedShipDate: date8(find(tx.segments, 'G62', '10')?.[2]),
    carrierCode: find(tx.segments, 'W66')?.[10], lines,
  };
}

/** 943 → forma canónica de ASN. */
export function canonical943(tx: X12Transaction) {
  const w06 = find(tx.segments, 'W06');
  const asnNumber = w06?.[4] || w06?.[2];
  if (!asnNumber) throw invalid(t('El 943 no trae identificador de embarque (W06).'));
  const lines = tx.segments.filter((s) => s[0] === 'W04').map((s, i) => {
    const p = productFrom(s, 4);
    if (!p.sku) throw invalid(t('La línea {i} del 943 no trae código de producto.', { i: i + 1 }));
    return { lineNo: i + 1, sku: p.sku, qty: Number(s[1]), uom: s[2], lotCode: p.ids.LT };
  });
  if (!lines.length) throw invalid(t('El 943 no trae líneas (W04).'));
  return {
    asnNumber, supplier: party(tx.segments, 'SF'), warehouseCode: party(tx.segments, 'WH')?.code,
    expectedDate: date8(find(tx.segments, 'G62', '17')?.[2]), lines,
  };
}

// ------------------------------- Generación -------------------------------

const clean = (v: unknown, max = 80) => String(v ?? '').replace(/[~*^:>\r\n]/g, ' ').slice(0, max);
const pad = (v: string, n: number) => v.padEnd(n, ' ').slice(0, n);

export interface Envelope {
  sender: string; receiver: string; control: number; functionalId: string; now?: Date; test?: boolean;
}

/** Envuelve segmentos de una transacción con ISA/GS/ST…SE/GE/IEA. */
export function envelope(set: string, body: string[][], e: Envelope): string {
  const now = e.now ?? new Date();
  const yymmdd = now.toISOString().slice(2, 10).replace(/-/g, '');
  const ccyymmdd = now.toISOString().slice(0, 10).replace(/-/g, '');
  const hhmm = now.toISOString().slice(11, 16).replace(':', '');
  const ctl = String(e.control).padStart(9, '0');
  const st = String(e.control % 10000).padStart(4, '0');
  const segs: string[][] = [
    ['ISA', '00', pad('', 10), '00', pad('', 10), 'ZZ', pad(clean(e.sender, 15), 15), 'ZZ', pad(clean(e.receiver, 15), 15),
      yymmdd, hhmm, 'U', '00401', ctl, '0', e.test ? 'T' : 'P', '>'],
    ['GS', e.functionalId, clean(e.sender, 15), clean(e.receiver, 15), ccyymmdd, hhmm, String(e.control), 'X', '004010'],
    ['ST', set, st],
    ...body,
  ];
  const seCount = body.length + 2;
  segs.push(['SE', String(seCount), st], ['GE', '1', String(e.control)], ['IEA', '1', ctl]);
  return segs.map((s) => s.join('*')).join('~\n') + '~\n';
}

const ymd = (d: Date | string = new Date()) => new Date(d).toISOString().slice(0, 10).replace(/-/g, '');

/** 945: aviso de embarque de un pedido. */
export function build945(p: {
  orderNumber: string; shipmentNumber: string; trackingNumber?: string | null; shipTo?: Record<string, unknown>;
  lines: { line_no: number; sku: string; ordered: number; shipped: number; lots?: string[] | null }[];
}, e: Envelope) {
  const complete = p.lines.every((l) => l.shipped >= l.ordered);
  const body: string[][] = [['W06', 'N', clean(p.orderNumber, 22), ymd(e.now), clean(p.shipmentNumber, 30)]];
  if (p.shipTo?.name) body.push(['N1', 'ST', clean(p.shipTo.name, 60)]);
  if (p.trackingNumber) body.push(['N9', 'BM', clean(p.trackingNumber, 30)]);
  p.lines.forEach((l, i) => {
    body.push(['LX', String(i + 1)]);
    body.push(['W12', l.shipped >= l.ordered ? 'CC' : 'CP', String(l.ordered), String(l.shipped), String(l.ordered - l.shipped), 'EA', '', 'VN', clean(l.sku, 48)]);
    for (const lot of l.lots ?? []) if (lot) body.push(['N9', 'LT', clean(lot, 30)]);
  });
  body.push(['W03', String(p.lines.reduce((s, l) => s + l.shipped, 0))]);
  return { x12: envelope('945', body, { ...e, functionalId: 'SW' }), complete };
}

/** 856: aviso anticipado de embarque hacia el cliente. */
export function build856(p: {
  orderNumber: string; shipmentNumber: string; trackingNumber?: string | null;
  lines: { sku: string; shipped: number }[];
}, e: Envelope) {
  const now = e.now ?? new Date();
  const body: string[][] = [
    ['BSN', '00', clean(p.shipmentNumber, 30), ymd(now), now.toISOString().slice(11, 15).replace(':', '')],
    ['HL', '1', '', 'S'],
  ];
  if (p.trackingNumber) body.push(['REF', 'CN', clean(p.trackingNumber, 30)]);
  body.push(['HL', '2', '1', 'O'], ['PRF', clean(p.orderNumber, 22)]);
  p.lines.forEach((l, i) => {
    body.push(['HL', String(3 + i), '2', 'I'], ['LIN', '', 'VN', clean(l.sku, 48)], ['SN1', '', String(l.shipped), 'EA']);
  });
  body.push(['CTT', String(p.lines.length + 2)]);
  return envelope('856', body, { ...e, functionalId: 'SH' });
}

/** 944: aviso de recibo en almacén. */
export function build944(p: {
  receiptNumber: string; asnNumber?: string | null; lines: { sku: string; qty: number; lotCode?: string | null }[];
}, e: Envelope) {
  const body: string[][] = [['W17', 'F', ymd(e.now), clean(p.receiptNumber, 30), clean(p.asnNumber ?? '', 30)]];
  p.lines.forEach((l, i) => {
    body.push(['LX', String(i + 1)]);
    const w07 = ['W07', String(l.qty), 'EA', '', 'VN', clean(l.sku, 48)];
    if (l.lotCode) w07.push('LT', clean(l.lotCode, 30));
    body.push(w07);
  });
  body.push(['W14', String(p.lines.reduce((s, l) => s + l.qty, 0))]);
  return envelope('944', body, { ...e, functionalId: 'RE' });
}

/** 846: inventario disponible por artículo. */
export function build846(p: { reference: string; items: { sku: string; available: number }[] }, e: Envelope) {
  const body: string[][] = [['BIA', '00', 'MM', clean(p.reference, 30), ymd(e.now)]];
  for (const it of p.items) body.push(['LIN', '', 'VN', clean(it.sku, 48)], ['QTY', '33', String(it.available), 'EA']);
  body.push(['CTT', String(p.items.length)]);
  return envelope('846', body, { ...e, functionalId: 'IB' });
}
