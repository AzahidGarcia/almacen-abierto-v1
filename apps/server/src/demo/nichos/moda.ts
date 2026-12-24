// Escenario de nicho: e-commerce de moda y calzado.
//
// Cómo opera (ver docs/procesos/nichos.md, sección Moda y e-commerce):
//   - Un SKU por estilo + color + talla (la "matriz"): el estilo 415306 café
//     son 11 SKU, uno por talla del 25 al 30 con medios números.
//   - Pedidos de una o dos piezas, muchos, con hora de corte.
//   - Empaque pieza por pieza (se escanea cada par; no se teclean cantidades)
//     en la caja del catálogo que toque.
//   - Devoluciones altas (24.4% en ropa en línea según NetSuite): se reciben
//     contra RMA y lo que está bien vuelve a su hueco.
//   - La temporada y el estilo viajan como atributos del artículo.
import type { Services } from '../../modules/index.js';
import type { Actor } from '../../core/types.js';
import { MODA, TALLAS_415306 } from './productos.js';
import {
  acomodarTodo, cargaMigracion, consulta, contar, debeFallar, ejecutor, itemInput, montarAlmacen, montarEquipo, recibir, surtirOla,
  type DiaStats, type Equipo, type Tamano,
} from './comun.js';

export const MODA_TAMANOS = {
  ci: { racks: 3, pedidos: 4, existencia: 6, llegada: 12 },
  completo: { racks: 10, pedidos: 200, existencia: 120, llegada: 120 },
} as const;

export interface EscenarioModa extends Equipo { wh: string; tam: (typeof MODA_TAMANOS)[Tamano] }

const BOTIN = 'MOD-FX-419409-CAF-27';
const talla = (t: string) => `MOD-FX-415306-CAF-${t}`;

export async function montarModa(services: Services, admin: Actor, tamano: Tamano = 'ci', wh = 'MOD'): Promise<EscenarioModa> {
  const tam = MODA_TAMANOS[tamano];
  const run = ejecutor(services);
  await montarAlmacen(services, admin, wh, 'Centro de e-commerce de moda (demo)');
  const eq = await montarEquipo(services, admin, wh);

  // Huecos de surtido (anaquel, un SKU por hueco para no confundir tallas) y reserva en caja.
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'PICK', name: 'Surtido pieza por pieza', kind: 'pick' });
  await run(admin, 'location.generate', {
    warehouseCode: wh, zoneCode: 'PICK', role: 'pick', aisles: ['P1', 'P2'], racks: tam.racks, levels: 4, positions: 3, kind: 'shelf',
    allowMixedItems: false, pickPath: 'serpentine',
  });
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'RES', name: 'Reserva (cajas master)', kind: 'storage' });
  await run(admin, 'location.generate', { warehouseCode: wh, zoneCode: 'RES', role: 'storage', aisles: ['R1'], racks: tam.racks, levels: 3, positions: 2, kind: 'case' });

  const ajuste = (key: string, scopeKind: string, scopeCode: string | undefined, value: unknown) =>
    run(admin, 'setting.set', { key, scopeKind, scopeCode, value });
  await run(admin, 'item_class.create', { code: `${wh}-CALZADO`, name: 'Calzado' });
  await run(admin, 'item_class.create', { code: `${wh}-ROPA`, name: 'Ropa' });
  await ajuste('outbound.require_packing', 'warehouse', wh, true);
  await ajuste('outbound.pack_scan_each', 'warehouse', wh, true);
  await ajuste('inbound.putaway_zone_codes', 'warehouse', wh, ['RES']);
  await ajuste('returns.window_days', 'warehouse', wh, 30);
  await ajuste('ui.theme', 'warehouse', wh, TEMA_MODA);
  // Catálogo de cajas de envío de la empresa (medidas interiores: política de la demo).
  await run(admin, 'carton.type_set', { code: 'ECO-ZAP', name: 'Caja de envío para un par', kind: 'box', lengthCm: 36, widthCm: 24, heightCm: 14, maxWeightKg: 5, tareKg: 0.25 });
  await run(admin, 'carton.type_set', { code: 'ECO-MED', name: 'Caja de envío mediana', kind: 'box', lengthCm: 40, widthCm: 30, heightCm: 25, maxWeightKg: 10, tareKg: 0.4 });

  for (const p of MODA.productos) {
    await run(admin, 'item.create', itemInput(p, { itemClassCode: p.sku.includes('-LEV-') ? `${wh}-ROPA` : `${wh}-CALZADO` }));
  }
  // Inventario de arranque: cada SKU en su hueco de surtido.
  const huecos = (await consulta(services)<{ code: string; role: string }[]>(admin, 'view.locations', { warehouseCode: wh }))
    .filter((l) => l.role === 'pick').map((l) => l.code).sort();
  const saldos = MODA.productos.filter((p) => p.sku !== BOTIN).map((p, k) => ({ warehouseCode: wh, locationCode: huecos[k]!, sku: p.sku, qty: tam.existencia }));
  await cargaMigracion(services, admin, eq.supervisor, 'inventory.load', saldos, `${wh}-inventario-inicial.csv`);
  await run(admin, 'partner.create', { kind: 'customer', code: `${wh}-TIENDA`, name: 'Tienda en línea (demo)' });
  return { ...eq, wh, tam };
}

export async function diaModa(services: Services, s: EscenarioModa, dia = 1): Promise<DiaStats> {
  const run = ejecutor(services, s.supervisor);
  const q = consulta(services);
  const { wh, operador: op, supervisor: sup } = s;
  const stats: DiaStats = { mensajes: [] };
  const inc = (k: string, n = 1) => (stats[k] = (Number(stats[k]) || 0) + n);

  // 1) Llega la temporada otoño-invierno: el botín nuevo y resurtido de tallas.
  const asn = `ASN-${wh}-${dia}`;
  const lineas = [{ sku: BOTIN, qty: 2 * s.tam.llegada }, ...['26', '27', '28'].map((t) => ({ sku: talla(t), qty: s.tam.llegada }))];
  await run(sup, 'asn.create', { warehouseCode: wh, asnNumber: asn, lines: lineas });
  const rec = await recibir(services, op, sup, { wh, asnNumber: asn, lineas });
  inc('lineas_recibidas', rec.lineas.length);
  inc('acomodado', await acomodarTodo(services, op, sup, wh));

  // 2) Pedidos en línea de una o dos piezas, cada uno a su cliente final.
  const pedidos: { num: string; id: string; lineas: { sku: string; qty: number }[] }[] = [];
  for (let k = 0; k < s.tam.pedidos; k++) {
    const num = `WEB-${wh}-${dia}-${String(k + 1).padStart(4, '0')}`;
    const lns = k % 2 === 0
      ? [{ sku: talla(TALLAS_415306[k % TALLAS_415306.length]!), qty: 1 }]
      : [{ sku: talla('27'), qty: 1 }, { sku: 'MOD-LEV-501-0193-3232', qty: 1 }];
    const o = await run<{ id: string }>(sup, 'order.create', {
      warehouseCode: wh, orderNumber: num, customerCode: `${wh}-TIENDA`, lines: lns,
      shipTo: { name: `Cliente ${k + 1}`, street: 'Calle de ejemplo 1', city: 'Ciudad de México' },
    });
    pedidos.push({ num, id: o.id, lineas: lns });
  }
  // Excepción 1: el surtidor llega a un hueco de la talla 27 y está vacío (el par está mal acomodado):
  // el sistema pide conteo del hueco y reasigna de otra ubicación (la reserva recién recibida).
  let vacio = false;
  const ola = await surtirOla(services, sup, op, wh, pedidos.map((p) => p.num), async (t) => {
    if (vacio || t.sku !== talla('27')) return false;
    vacio = true;
    await run(op, 'pick.location_empty', { taskId: t.id, locationCode: t.from_location });
    inc('ubicacion_vacia');
    return true;
  });
  inc('tareas_surtidas', ola.surtidas);

  // 3) Empaque pieza por pieza. Excepción 2: se escanea una talla que no es del pedido.
  for (const [k, p] of pedidos.entries()) {
    const caja = await run<{ containerId: string }>(op, 'pack.open', { orderId: p.id, containerCode: `${p.num}-C1`, cartonTypeCode: p.lineas.length > 1 ? 'ECO-MED' : 'ECO-ZAP' });
    if (k === 0) {
      stats.mensajes.push(await debeFallar(run(op, 'pack.add', { containerId: caja.containerId, sku: talla('30'), qty: 1 })));
      inc('escaneo_equivocado');
    }
    for (const l of p.lineas) for (let u = 0; u < l.qty; u++) await run(op, 'pack.add', { containerId: caja.containerId, sku: l.sku, qty: 1 });
    await run(op, 'pack.close', { containerId: caja.containerId });
    await run(op, 'pack.finish', { orderId: p.id });
  }
  for (const [k, p] of pedidos.entries()) await run(sup, 'shipment.ship', { orderIds: [p.id], trackingNumber: `GUIA${dia}${String(k).padStart(6, '0')}` });
  inc('pedidos_embarcados', pedidos.length);

  // 4) Devolución: el cliente del primer pedido pidió otra talla; el par llega bien y vuelve a su hueco.
  const dev = pedidos[0]!;
  const rma = await run<{ rmaId: string; rmaNumber: string }>(sup, 'rma.create', {
    warehouseCode: wh, orderNumber: dev.num, reason: 'Cambio de talla', lines: [{ sku: dev.lineas[0]!.sku, qty: 1, reasonCode: 'TALLA' }],
  });
  const recDev = await run<{ returnReceiptId: string }>(op, 'rma.receive_open', { warehouseCode: wh, locationCode: 'DEV-01', rmaNumber: rma.rmaNumber });
  await run(op, 'rma.receive_line', { returnReceiptId: recDev.returnReceiptId, sku: dev.lineas[0]!.sku, qty: 1, condition: 'good' });
  await run(op, 'rma.receive_close', { returnReceiptId: recDev.returnReceiptId });
  const hueco = (await q<{ location_code: string; status: string }[]>(sup, 'view.inventory', { warehouseCode: wh, sku: dev.lineas[0]!.sku }))
    .find((b) => b.status === 'available')?.location_code;
  await run(sup, 'rma.inspect', { warehouseCode: wh, rmaNumber: rma.rmaNumber, sku: dev.lineas[0]!.sku, qty: 1, disposition: 'restock', toLocationCode: hueco, reason: 'Caja y par sin uso' });
  inc('devolucion_reacomodada');

  // 5) Conteo de la corrida del estilo más vendido.
  const c = await contar(services, sup, op, wh, ['25', '25.5', '26'].map(talla));
  await run(sup, 'count.plan_close', { planId: c.planId, note: 'Conteo de tallas sin diferencias' });
  inc('ubicaciones_contadas', c.ubicaciones);
  return stats;
}

/** Tema visual: marca ficticia "Paso Firme". */
export const TEMA_MODA = {
  preset: 'pasarela', brandName: 'Paso Firme', primary: '#6d2851', accent: '#d9485f', background: '#faf6f3', surface: '#ffffff',
  text: '#24141d', nav: '#3f1430', font: 'geometrica', radius: 14, density: 'comfortable', fontScale: 1,
};
