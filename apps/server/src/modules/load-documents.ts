// Documentos imprimibles de una carga:
//   manifest      manifiesto de carga (todo lo que va en el camión, por parada)
//   bol           carta porte / bill of lading (documento de embarque NO fiscal)
//   loading_list  lista de carga para el montacarguista, en orden inverso de paradas
//
// Cada documento sale en HTML listo para imprimir (o guardar como PDF desde
// el navegador) y en texto plano. Todo dato se escapa antes de ponerlo en el
// HTML para que un nombre o dirección no pueda inyectar código en la página.
import type { LoadDetail } from './loads.js';

type Doc = 'manifest' | 'bol' | 'loading_list';

const VEHICLE: Record<string, string> = { dry_van: 'Caja seca', reefer: 'Caja refrigerada', flatbed: 'Plataforma', van: 'Camioneta' };
const STATUS: Record<string, string> = { planned: 'Planeada', loading: 'En carga', closed: 'Cerrada', shipped: 'Embarcada', cancelled: 'Cancelada' };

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
    ['Carga', h.load_number],
    ['Estado', STATUS[h.status] ?? h.status],
    ['Almacén', `${h.warehouse_code} · ${h.warehouse_name}`],
    ['Transportista', h.carrier_name ?? '—'],
    ['Unidad', VEHICLE[h.vehicle_type] ?? h.vehicle_type],
    ['Remolque', h.trailer_number ?? '—'],
    ['Placas', h.plates ?? '—'],
    ['Chofer', h.driver_name ?? '—'],
    ['Andén', h.dock_code ?? '—'],
    ['Ventana de salida', `${fmtDate(h.departure_from)} a ${fmtDate(h.departure_to)}`],
    ['Sello', h.seal_number ?? 'sin sello'],
    ['Sellado por', h.sealed_at ? `${h.sealed_by_name ?? '—'} · ${fmtDate(h.sealed_at)}` : '—'],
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
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>${body}</body></html>`;
}

function headerHtml(title: string, d: LoadDetail) {
  const pairs = headerPairs(d).map(([k, v]) => `<div><span class="muted">${esc(k)}:</span> ${esc(v)}</div>`).join('');
  return `<h1>${esc(title)}</h1><div class="grid">${pairs}</div>`;
}

function headerText(title: string, d: LoadDetail) {
  return [title.toUpperCase(), '='.repeat(title.length), ...headerPairs(d).map(([k, v]) => `${k}: ${v}`)].join('\n');
}

function signatures(labels: string[]) {
  return `<div class="sign">${labels.map((l) => `<div>${esc(l)}<br><span class="muted">Nombre, firma y fecha</span></div>`).join('')}</div>`;
}

const signText = (labels: string[]) => labels.map((l) => `${l}: ______________________________  Fecha: __________`).join('\n');

function stopTotals(s: LoadDetail['stops'][number]) {
  const containers = s.orders.flatMap((o) => o.containers);
  return {
    containers: containers.length,
    units: containers.reduce((a, c) => a + c.units, 0),
    weight: containers.reduce((a, c) => a + c.weight_kg, 0),
  };
}

// ---------------- Manifiesto ----------------
function manifest(d: LoadDetail) {
  const title = `Manifiesto de carga ${d.header.load_number}`;
  let html = headerHtml(title, d);
  const text: string[] = [headerText(title, d)];
  for (const s of d.stops) {
    const t = stopTotals(s);
    html += `<h2>Parada ${s.sequence}: ${esc(s.name)}</h2><p class="muted">${esc(s.customer_name ?? '')} ${esc(address(s.ship_to))}</p>`;
    html += '<table><thead><tr><th>Contenedor</th><th>Pedido</th><th>Contenido</th><th>Piezas</th><th>Peso</th><th>Arriba</th></tr></thead><tbody>';
    text.push('', `PARADA ${s.sequence}: ${s.name}  ${address(s.ship_to)}`);
    for (const o of s.orders) {
      for (const c of o.containers) {
        const content = c.lines.map((l) => `${l.sku} × ${l.qty}${l.lot_code ? ` (lote ${l.lot_code})` : ''}`).join('; ');
        html += `<tr><td>${esc(c.code)}</td><td>${esc(o.order_number)}</td><td>${esc(content)}</td><td class="n">${c.units}</td><td class="n">${esc(kg(c.weight_kg))}</td><td>${c.loaded ? 'Sí' : 'Pendiente'}</td></tr>`;
        text.push(`  ${c.code.padEnd(14)} ${o.order_number.padEnd(14)} ${String(c.units).padStart(6)} pzas ${kg(c.weight_kg).padStart(12)}  ${c.loaded ? 'arriba' : 'PENDIENTE'}  ${content}`);
      }
      if (!o.containers.length) {
        html += `<tr><td>—</td><td>${esc(o.order_number)}</td><td colspan="4">Sin contenedores todavía</td></tr>`;
        text.push(`  (sin contenedores) ${o.order_number}`);
      }
    }
    html += `<tr><th colspan="3">Total parada ${s.sequence}: ${t.containers} contenedor(es)</th><th class="n">${t.units}</th><th class="n">${esc(kg(t.weight))}</th><th></th></tr></tbody></table>`;
    text.push(`  Total parada: ${t.containers} contenedor(es), ${t.units} pzas, ${kg(t.weight)}`);
  }
  html += `<h2>Totales</h2><p>Pedidos: ${d.totals.orders} · Peso: ${esc(kg(d.totals.weightKg))} · Volumen: ${d.totals.volumeM3} m³ · Posiciones de tarima: ${d.totals.palletPositions}</p>`;
  html += signatures(['Entregó (almacén)', 'Recibió (transportista / chofer)', 'Verificó el sello']);
  text.push('', `TOTALES: ${d.totals.orders} pedidos, ${kg(d.totals.weightKg)}, ${d.totals.volumeM3} m3, ${d.totals.palletPositions} posiciones`, '',
    signText(['Entregó (almacén)', 'Recibió (transportista / chofer)', 'Verificó el sello']));
  return { title, html: page(title, html), text: text.join('\n') };
}

// ---------------- Carta porte / bill of lading ----------------
function bol(d: LoadDetail) {
  const h = d.header;
  const title = `Carta porte / Bill of lading ${h.load_number}`;
  const shipper = `${h.warehouse_name} · ${address(h.warehouse_address)}`;
  let html = headerHtml(title, d);
  html += `<div class="note">Documento de embarque para el transportista. No es un comprobante fiscal: en México el complemento Carta Porte del CFDI se emite y timbra desde el sistema de facturación con estos datos.</div>`;
  html += `<p><strong>Remitente:</strong> ${esc(shipper)}</p>`;
  const text: string[] = [headerText(title, d), '', 'Documento de embarque, no fiscal. El complemento Carta Porte del CFDI se emite desde facturación.', `Remitente: ${shipper}`];
  html += '<table><thead><tr><th>Parada</th><th>Destinatario y domicilio</th><th>Pedidos</th><th>Bultos</th><th>Piezas</th><th>Peso</th><th>Descripción</th></tr></thead><tbody>';
  for (const s of d.stops) {
    const t = stopTotals(s);
    const skus = new Map<string, number>();
    for (const c of s.orders.flatMap((o) => o.containers)) for (const l of c.lines) skus.set(`${l.sku} ${l.description}`, (skus.get(`${l.sku} ${l.description}`) ?? 0) + l.qty);
    const desc = [...skus.entries()].slice(0, 8).map(([k, q]) => `${k} × ${q}`).join('; ') + (skus.size > 8 ? ` y ${skus.size - 8} artículo(s) más` : '');
    const consignee = `${s.customer_name ?? s.name} · ${address(s.ship_to)}`;
    const orders = s.orders.map((o) => o.order_number).join(', ');
    html += `<tr><td>${s.sequence}</td><td>${esc(consignee)}</td><td>${esc(orders)}</td><td class="n">${t.containers}</td><td class="n">${t.units}</td><td class="n">${esc(kg(t.weight))}</td><td>${esc(desc)}</td></tr>`;
    text.push(`Parada ${s.sequence}: ${consignee}`, `  Pedidos: ${orders}`, `  Bultos: ${t.containers}  Piezas: ${t.units}  Peso: ${kg(t.weight)}`, `  ${desc}`);
  }
  html += `<tr><th colspan="3">Total</th><th class="n">${d.stops.reduce((a, s) => a + stopTotals(s).containers, 0)}</th><th class="n">${d.stops.reduce((a, s) => a + stopTotals(s).units, 0)}</th><th class="n">${esc(kg(d.totals.weightKg))}</th><th></th></tr></tbody></table>`;
  html += signatures(['Remitente', 'Transportista (recibe con sello intacto)', 'Destinatario (recibido de conformidad o con excepciones)']);
  text.push('', signText(['Remitente', 'Transportista (recibe con sello intacto)', 'Destinatario']));
  return { title, html: page(title, html), text: text.join('\n') };
}

// ---------------- Lista de carga para el montacarguista ----------------
function loadingList(d: LoadDetail) {
  const title = `Lista de carga ${d.header.load_number}`;
  // La última entrega va hasta adentro: se sube primero.
  const stops = [...d.stops].sort((a, b) => b.sequence - a.sequence);
  let html = headerHtml(title, d);
  html += `<div class="note">Sube en este orden: primero la última parada (va hasta adentro del camión) y al final la primera (queda junto a las puertas).</div>`;
  const text: string[] = [headerText(title, d), '', 'Sube primero la ultima parada (hasta adentro) y al final la primera (junto a las puertas).'];
  let n = 0;
  html += '<table><thead><tr><th>#</th><th>Parada</th><th>Contenedor</th><th>Pedido</th><th>Está en</th><th>Peso</th><th>✓</th></tr></thead><tbody>';
  for (const s of stops) {
    for (const o of s.orders) {
      for (const c of o.containers) {
        n += 1;
        const at = o.staged_at.join(', ') || '—';
        html += `<tr><td>${n}</td><td>${s.sequence} · ${esc(s.name)}</td><td>${esc(c.code)}</td><td>${esc(o.order_number)}</td><td>${esc(at)}</td><td class="n">${esc(kg(c.weight_kg))}</td><td>${c.loaded ? '✓' : '☐'}</td></tr>`;
        text.push(`${String(n).padStart(3)}. [${c.loaded ? 'x' : ' '}] Parada ${s.sequence}  ${c.code.padEnd(14)} pedido ${o.order_number.padEnd(12)} en ${at}  ${kg(c.weight_kg)}`);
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
