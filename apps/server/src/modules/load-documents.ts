// Documentos imprimibles de una carga:
//   manifest      manifiesto de carga (todo lo que va en el camión, por parada)
//   bol           carta porte / bill of lading (documento de embarque NO fiscal)
//   loading_list  lista de carga para el montacarguista, en orden inverso de paradas
//
// Cada documento sale en HTML listo para imprimir (o guardar como PDF desde
// el navegador) y en texto plano. Todo dato se escapa antes de ponerlo en el
// HTML para que un nombre o dirección no pueda inyectar código en la página.
// Salen en el idioma de quien los pide; no se guardan en la base.
import type { LoadDetail } from './loads.js';
import { locale, m, t } from '../idiomas/index.js';

type Doc = 'manifest' | 'bol' | 'loading_list';

const VEHICLE: Record<string, string> = { dry_van: m('Caja seca'), reefer: m('Caja refrigerada'), flatbed: m('Plataforma'), van: m('Camioneta') };
const STATUS: Record<string, string> = { planned: m('Planeada'), loading: m('En carga'), closed: m('Cerrada'), shipped: m('Embarcada'), cancelled: m('Cancelada') };

/** Escapa texto para HTML. */
export function esc(v: unknown): string {
  return String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
}

const fmtDate = (d: unknown) => (d ? new Date(d as string).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : '—');
const kg = (n: number) => `${Math.round(n * 100) / 100} kg`;

function address(a: Record<string, unknown> | null | undefined): string {
  if (!a) return '';
  const cityLine = [a.city, a.state, a.postalCode].filter(Boolean).join(', ');
  return [a.street, cityLine, a.country].filter(Boolean).join(' · ');
}

/** Datos de encabezado comunes, como pares etiqueta/valor. */
function headerPairs(d: LoadDetail): [string, string][] {
  const h = d.header;
  return [
    [t('Carga'), h.load_number],
    [t('Estado'), t(STATUS[h.status] ?? h.status)],
    [t('Almacén'), `${h.warehouse_code} · ${h.warehouse_name}`],
    [t('Transportista'), h.carrier_name ?? '—'],
    [t('Unidad'), t(VEHICLE[h.vehicle_type] ?? h.vehicle_type)],
    [t('Remolque'), h.trailer_number ?? '—'],
    [t('Placas'), h.plates ?? '—'],
    [t('Chofer'), h.driver_name ?? '—'],
    [t('Andén'), h.dock_code ?? '—'],
    [t('Ventana de salida'), t('{from} a {to}', { from: fmtDate(h.departure_from), to: fmtDate(h.departure_to) })],
    [t('Sello'), h.seal_number ?? t('sin sello')],
    [t('Sellado por'), h.sealed_at ? `${h.sealed_by_name ?? '—'} · ${fmtDate(h.sealed_at)}` : '—'],
  ];
}

const CSS = `
  body{font-family:system-ui,Arial,sans-serif;font-size:12px;color:#111;margin:24px}
  h1{font-size:18px;margin:0 0 4px} h2{font-size:14px;margin:18px 0 6px;border-bottom:1px solid #999}
  table{border-collapse:collapse;width:100%;margin:4px 0} th,td{border:1px solid #bbb;padding:3px 6px;text-align:left;vertical-align:top}
  th{background:#eee} td.n{text-align:right} .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:2px 16px}
  .muted{color:#555} .sign{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;margin-top:40px}
  .sign div{border-top:1px solid #111;padding-top:4px;min-height:40px} .note{border:1px solid #999;padding:6px;margin:8px 0}
  @media print{body{margin:10mm} h2{break-after:avoid} table{break-inside:auto} tr{break-inside:avoid}}`;

function page(title: string, body: string) {
  return `<!DOCTYPE html><html lang="${locale().slice(0, 2) === 'es' ? 'es' : locale()}"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>${body}</body></html>`;
}

function headerHtml(title: string, d: LoadDetail) {
  const pairs = headerPairs(d).map(([k, v]) => `<div><span class="muted">${esc(k)}:</span> ${esc(v)}</div>`).join('');
  return `<h1>${esc(title)}</h1><div class="grid">${pairs}</div>`;
}

function headerText(title: string, d: LoadDetail) {
  return [title.toUpperCase(), '='.repeat(title.length), ...headerPairs(d).map(([k, v]) => `${k}: ${v}`)].join('\n');
}

function signatures(labels: string[]) {
  return `<div class="sign">${labels.map((l) => `<div>${esc(l)}<br><span class="muted">${esc(t('Nombre, firma y fecha'))}</span></div>`).join('')}</div>`;
}

const signText = (labels: string[]) => labels.map((l) => `${l}: ______________________________  ${t('Fecha')}: __________`).join('\n');

function stopTotals(s: LoadDetail['stops'][number]) {
  const containers = s.orders.flatMap((o) => o.containers);
  return {
    containers: containers.length,
    units: containers.reduce((a, c) => a + c.units, 0),
    weight: containers.reduce((a, c) => a + c.weight_kg, 0),
  };
}

// ---------------- Manifiesto ----------------
/** Fila de encabezados de una tabla. */
const headRow = (labels: string[]) => `<table><thead><tr>${labels.map((l) => `<th>${esc(l)}</th>`).join('')}</tr></thead><tbody>`;
/** Las firmas del manifiesto son las mismas en HTML y en texto. */
const manifestSigners = () => [t('Entregó (almacén)'), t('Recibió (transportista / chofer)'), t('Verificó el sello')];

function manifest(d: LoadDetail) {
  const title = t('Manifiesto de carga {number}', { number: d.header.load_number });
  let html = headerHtml(title, d);
  const text: string[] = [headerText(title, d)];
  for (const s of d.stops) {
    const sum = stopTotals(s);
    html += `<h2>${esc(t('Parada {n}: {name}', { n: s.sequence, name: s.name }))}</h2><p class="muted">${esc(s.customer_name ?? '')} ${esc(address(s.ship_to))}</p>`;
    html += headRow([t('Contenedor', undefined, 'LPN: caja o tarima'), t('Pedido'), t('Contenido'), t('Piezas'), t('Peso'), t('Arriba')]);
    text.push('', `${t('PARADA {n}: {name}', { n: s.sequence, name: s.name })}  ${address(s.ship_to)}`);
    for (const o of s.orders) {
      for (const c of o.containers) {
        const content = c.lines.map((l) => `${l.sku} × ${l.qty}${l.lot_code ? ` (${t('lote {lot}', { lot: l.lot_code })})` : ''}`).join('; ');
        html += `<tr><td>${esc(c.code)}</td><td>${esc(o.order_number)}</td><td>${esc(content)}</td><td class="n">${c.units}</td><td class="n">${esc(kg(c.weight_kg))}</td><td>${esc(c.loaded ? t('Sí') : t('Pendiente'))}</td></tr>`;
        text.push(`  ${c.code.padEnd(14)} ${o.order_number.padEnd(14)} ${String(c.units).padStart(6)} ${t('pzas')} ${kg(c.weight_kg).padStart(12)}  ${c.loaded ? t('arriba') : t('PENDIENTE')}  ${content}`);
      }
      if (!o.containers.length) {
        html += `<tr><td>—</td><td>${esc(o.order_number)}</td><td colspan="4">${esc(t('Sin contenedores todavía'))}</td></tr>`;
        text.push(`  ${t('(sin contenedores) {order}', { order: o.order_number })}`);
      }
    }
    html += `<tr><th colspan="3">${esc(t('Total parada {n}: {containers} contenedor(es)', { n: s.sequence, containers: sum.containers }))}</th><th class="n">${sum.units}</th><th class="n">${esc(kg(sum.weight))}</th><th></th></tr></tbody></table>`;
    text.push(`  ${t('Total parada: {containers} contenedor(es), {units} pzas, {weight}', { containers: sum.containers, units: sum.units, weight: kg(sum.weight) })}`);
  }
  const totals = { orders: d.totals.orders, weight: kg(d.totals.weightKg), volume: d.totals.volumeM3, positions: d.totals.palletPositions };
  html += `<h2>${esc(t('Totales'))}</h2><p>${esc(t('Pedidos: {orders} · Peso: {weight} · Volumen: {volume} m³ · Posiciones de tarima: {positions}', totals))}</p>`;
  html += signatures(manifestSigners());
  text.push('', t('TOTALES: {orders} pedidos, {weight}, {volume} m3, {positions} posiciones', totals), '',
    signText(manifestSigners()));
  return { title, html: page(title, html), text: text.join('\n') };
}

// ---------------- Carta porte / bill of lading ----------------
function bol(d: LoadDetail) {
  const h = d.header;
  const title = t('Carta porte / Bill of lading {number}', { number: h.load_number });
  const shipper = `${h.warehouse_name} · ${address(h.warehouse_address)}`;
  let html = headerHtml(title, d);
  html += `<div class="note">${esc(t('Documento de embarque para el transportista. No es un comprobante fiscal: en México el complemento Carta Porte del CFDI se emite y timbra desde el sistema de facturación con estos datos.'))}</div>`;
  html += `<p><strong>${esc(t('Remitente'))}:</strong> ${esc(shipper)}</p>`;
  const text: string[] = [headerText(title, d), '', t('Documento de embarque, no fiscal. El complemento Carta Porte del CFDI se emite desde facturación.'), `${t('Remitente')}: ${shipper}`];
  html += headRow([t('Parada'), t('Destinatario y domicilio'), t('Pedidos'), t('Bultos'), t('Piezas'), t('Peso'), t('Descripción')]);
  for (const s of d.stops) {
    const sum = stopTotals(s);
    const skus = new Map<string, number>();
    for (const c of s.orders.flatMap((o) => o.containers)) for (const l of c.lines) skus.set(`${l.sku} ${l.description}`, (skus.get(`${l.sku} ${l.description}`) ?? 0) + l.qty);
    const desc = [...skus.entries()].slice(0, 8).map(([k, q]) => `${k} × ${q}`).join('; ') + (skus.size > 8 ? ` ${t('y {n} artículo(s) más', { n: skus.size - 8 })}` : '');
    const consignee = `${s.customer_name ?? s.name} · ${address(s.ship_to)}`;
    const orders = s.orders.map((o) => o.order_number).join(', ');
    html += `<tr><td>${s.sequence}</td><td>${esc(consignee)}</td><td>${esc(orders)}</td><td class="n">${sum.containers}</td><td class="n">${sum.units}</td><td class="n">${esc(kg(sum.weight))}</td><td>${esc(desc)}</td></tr>`;
    text.push(t('Parada {n}: {name}', { n: s.sequence, name: consignee }), `  ${t('Pedidos: {orders}', { orders })}`,
      `  ${t('Bultos: {containers}  Piezas: {units}  Peso: {weight}', { containers: sum.containers, units: sum.units, weight: kg(sum.weight) })}`, `  ${desc}`);
  }
  html += `<tr><th colspan="3">${esc(t('Total'))}</th><th class="n">${d.stops.reduce((a, s) => a + stopTotals(s).containers, 0)}</th><th class="n">${d.stops.reduce((a, s) => a + stopTotals(s).units, 0)}</th><th class="n">${esc(kg(d.totals.weightKg))}</th><th></th></tr></tbody></table>`;
  html += signatures([t('Remitente'), t('Transportista (recibe con sello intacto)'), t('Destinatario (recibido de conformidad o con excepciones)')]);
  text.push('', signText([t('Remitente'), t('Transportista (recibe con sello intacto)'), t('Destinatario')]));
  return { title, html: page(title, html), text: text.join('\n') };
}

// ---------------- Lista de carga para el montacarguista ----------------
function loadingList(d: LoadDetail) {
  const title = t('Lista de carga {number}', { number: d.header.load_number });
  // La última entrega va hasta adentro: se sube primero.
  const stops = [...d.stops].sort((a, b) => b.sequence - a.sequence);
  let html = headerHtml(title, d);
  html += `<div class="note">${esc(t('Sube en este orden: primero la última parada (va hasta adentro del camión) y al final la primera (queda junto a las puertas).'))}</div>`;
  const text: string[] = [headerText(title, d), '', t('Sube primero la última parada (hasta adentro) y al final la primera (junto a las puertas).')];
  let n = 0;
  html += headRow(['#', t('Parada'), t('Contenedor', undefined, 'LPN: caja o tarima'), t('Pedido'), t('Está en'), t('Peso'), '✓']);
  for (const s of stops) {
    for (const o of s.orders) {
      for (const c of o.containers) {
        n += 1;
        const at = o.staged_at.join(', ') || '—';
        html += `<tr><td>${n}</td><td>${s.sequence} · ${esc(s.name)}</td><td>${esc(c.code)}</td><td>${esc(o.order_number)}</td><td>${esc(at)}</td><td class="n">${esc(kg(c.weight_kg))}</td><td>${c.loaded ? '✓' : '☐'}</td></tr>`;
        text.push(`${String(n).padStart(3)}. [${c.loaded ? 'x' : ' '}] ${t('Parada {n}  {container} pedido {order} en {at}  {weight}', { n: s.sequence, container: c.code.padEnd(14), order: o.order_number.padEnd(12), at, weight: kg(c.weight_kg) })}`);
      }
    }
  }
  html += '</tbody></table>';
  return { title, html: page(title, html), text: text.join('\n') };
}

export function renderLoadDocument(doc: Doc, d: LoadDetail) {
  if (doc === 'manifest') return manifest(d);
  if (doc === 'bol') return bol(d);
  return loadingList(d);
}
