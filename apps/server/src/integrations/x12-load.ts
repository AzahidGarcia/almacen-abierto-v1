// 856 (aviso anticipado de embarque) de una CARGA completa, con jerarquía
// embarque → parada/pedido → contenedor → artículo. Lo usa la suscripción
// X12 856 cuando el evento trae paradas (load.closed o load.shipped); el 856
// de un solo pedido sigue en x12.ts.
import { envelope, type Envelope } from './x12.js';

// Igual que en x12.ts: se quitan los separadores para que un dato no rompa el documento.
const clean = (v: unknown, max = 80) => String(v ?? '').replace(/[~*^:>\r\n]/g, ' ').slice(0, max);

export interface LoadEventPayload {
  loadNumber: string;
  carrierCode?: string | null;
  trailerNumber?: string | null;
  sealNumber?: string | null;
  totals?: { weightKg: number };
  stops: {
    sequence: number; name: string; shipTo?: Record<string, unknown>;
    orders: { orderNumber: string; shipmentNumber?: string | null; containers: { code: string; weightKg: number; lines: { sku: string; qty: number; lotCode?: string | null }[] }[] }[];
  }[];
}

export function build856Load(p: LoadEventPayload, e: Envelope): string {
  const now = e.now ?? new Date();
  const ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
  const pieces = p.stops.reduce((a, s) => a + s.orders.reduce((b, o) => b + o.containers.length, 0), 0);
  const body: string[][] = [
    ['BSN', '00', clean(p.loadNumber, 30), ymd, now.toISOString().slice(11, 16).replace(':', '')],
    ['HL', '1', '', 'S'],
    ['TD1', 'CTN', String(pieces), '', '', '', 'G', String(Math.round((p.totals?.weightKg ?? 0) * 100) / 100), 'KG'],
  ];
  if (p.carrierCode) body.push(['TD5', '', '2', clean(p.carrierCode, 20)]);
  // TD3: tipo de equipo, número de remolque y número de sello (TD309).
  if (p.trailerNumber || p.sealNumber) body.push(['TD3', 'TL', '', clean(p.trailerNumber, 10), '', '', '', '', '', clean(p.sealNumber, 15)]);
  body.push(['REF', 'BM', clean(p.loadNumber, 30)]);
  let hl = 1;
  for (const s of p.stops) {
    for (const o of s.orders) {
      hl += 1;
      const orderHl = hl;
      body.push(['HL', String(orderHl), '1', 'O'], ['PRF', clean(o.orderNumber, 22)]);
      if (o.shipmentNumber) body.push(['REF', 'SN', clean(o.shipmentNumber, 30)]);
      body.push(['REF', 'QN', String(s.sequence)]);
      body.push(['N1', 'ST', clean(s.shipTo?.name ?? s.name, 60)]);
      for (const c of o.containers) {
        hl += 1;
        const packHl = hl;
        body.push(['HL', String(packHl), String(orderHl), 'P'], ['MAN', 'GM', clean(c.code, 48)]);
        for (const l of c.lines) {
          hl += 1;
          body.push(['HL', String(hl), String(packHl), 'I'], ['LIN', '', 'VN', clean(l.sku, 48)], ['SN1', '', String(l.qty), 'EA']);
          if (l.lotCode) body.push(['REF', 'LT', clean(l.lotCode, 30)]);
        }
      }
    }
  }
  body.push(['CTT', String(hl)]);
  return envelope('856', body, { ...e, functionalId: 'SH' });
}
