// Escenario de nicho: centro de distribución farmacéutico.
//
// Cómo opera (ver docs/procesos/nichos.md, sección Farmacia):
//   - Todo lo que llega entra a CUARENTENA hasta que el responsable sanitario
//     revisa el certificado y lo libera (otra persona, no quien recibe).
//   - Red fría de 2 a 8 °C: la insulina se recibe con temperatura capturada;
//     fuera de rango se rechaza en el andén. Su cuarentena también es fría.
//   - Controlados (psicotrópicos): solo en la jaula, incluida su cuarentena.
//   - FEFO estricto: sale primero lo que caduca primero, y a las farmacias no
//     se les surte con menos de 90 días de vida (política del cliente).
//   - No se recibe un lote con menos de 180 días de vida.
//   - Un lote se puede retener de un momento a otro (retiro sanitario o, como
//     en la alerta real de Electrolit, un lote robado): deja de surtirse.
import type { Services } from '../../modules/index.js';
import type { Actor } from '../../core/types.js';
import { FARMACIA } from './productos.js';
import {
  acomodarTodo, consulta, contar, debeFallar, ejecutor, empacar, isoDias, itemInput, liberarInspecciones, montarAlmacen, montarEquipo, recibir,
  surtirOla, type DiaStats, type Equipo, type Tamano,
} from './comun.js';

export const FARMACIA_TAMANOS = {
  ci: { racks: 2, pedidos: 2, cajas: 1 },
  completo: { racks: 6, pedidos: 20, cajas: 10 },
} as const;

export interface EscenarioFarmacia extends Equipo { wh: string; tam: (typeof FARMACIA_TAMANOS)[Tamano] }

const sku = (s: string) => {
  const p = FARMACIA.productos.find((x) => x.sku === s);
  if (!p) throw new Error(`No está ${s} en el catálogo de farmacia.`);
  return p.sku;
};
const RIVOTRIL = sku('FAR-RIVOTRIL-2-30');
const HUMULIN = sku('FAR-HUMULIN-N-10ML');
const PLUMA = sku('FAR-HUMULIN-N-PEN');
const ELECTROLIT = sku('FAR-ELECTROLIT-MAR-625');
const AMOXIL = sku('FAR-AMOXIL-500-12');

export async function montarFarmacia(services: Services, admin: Actor, tamano: Tamano = 'ci', wh = 'FAR'): Promise<EscenarioFarmacia> {
  const tam = FARMACIA_TAMANOS[tamano];
  const run = ejecutor(services);
  await montarAlmacen(services, admin, wh, 'CEDIS farmacéutico (demo)');
  const eq = await montarEquipo(services, admin, wh);

  // Zonas propias. Cada zona especial lleva su propia cuarentena, porque la
  // cuarentena también tiene que ser fría o controlada.
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'CUA', name: 'Cuarentena (ambiente)', kind: 'quarantine' });
  await run(admin, 'location.create', { warehouseCode: wh, zoneCode: 'CUA', code: 'CUA-01', role: 'quarantine', kind: 'quarantine' });
  await run(admin, 'location.create', { warehouseCode: wh, zoneCode: 'CUA', code: 'CUA-02', role: 'quarantine', kind: 'quarantine' });
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'GEN', name: 'Almacén general 15 a 25 °C', kind: 'storage' });
  // Un producto por hueco (evita confundir presentaciones parecidas); se pueden mezclar lotes del mismo producto.
  await run(admin, 'location.generate', {
    warehouseCode: wh, zoneCode: 'GEN', role: 'storage', aisles: ['A', 'B'], racks: tam.racks, levels: 3, positions: 2,
    kind: 'shelf', allowMixedItems: false, allowMixedLots: true,
  });
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'RED', name: 'Red fría 2 a 8 °C', kind: 'cold' });
  await run(admin, 'location.generate', {
    warehouseCode: wh, zoneCode: 'RED', role: 'storage', aisles: ['R'], racks: 1, levels: 2, positions: 2, kind: 'shelf', temperatureClass: 'refrigerated', allowMixedItems: false,
  });
  await run(admin, 'location.create', { warehouseCode: wh, zoneCode: 'RED', code: 'R-CUA', role: 'quarantine', kind: 'quarantine', temperatureClass: 'refrigerated' });
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'CTRL', name: 'Jaula de controlados', kind: 'controlled' });
  await run(admin, 'location.generate', {
    warehouseCode: wh, zoneCode: 'CTRL', role: 'storage', aisles: ['K'], racks: 1, levels: 2, positions: 2, kind: 'shelf', controlled: true, allowMixedItems: false,
  });
  await run(admin, 'location.create', { warehouseCode: wh, zoneCode: 'CTRL', code: 'K-CUA', role: 'quarantine', kind: 'quarantine', controlled: true });

  // Clases (familias) del nicho y sus reglas.
  const ajuste = (key: string, scopeKind: string, scopeCode: string | undefined, value: unknown) =>
    run(admin, 'setting.set', { key, scopeKind, scopeCode, value });
  await run(admin, 'item_class.create', { code: `${wh}-MED`, name: 'Medicamentos' });
  // Las subclases heredan los ajustes de la clase padre (Medicamentos) salvo los propios.
  await run(admin, 'item_class.create', { code: `${wh}-REDFRIA`, name: 'Red fría (2 a 8 °C)', parentCode: `${wh}-MED` });
  await run(admin, 'item_class.create', { code: `${wh}-CTRL`, name: 'Controlados', parentCode: `${wh}-MED` });
  await run(admin, 'item_class.create', { code: `${wh}-DISP`, name: 'Dispositivos médicos' });

  await ajuste('outbound.allocation_strategy', 'warehouse', wh, 'FEFO');
  await ajuste('outbound.min_remaining_shelf_life_days', 'warehouse', wh, 90);
  await ajuste('inbound.receive_to_quarantine', 'warehouse', wh, true);
  await ajuste('inbound.min_shelf_life_days', 'warehouse', wh, 180);
  await ajuste('inbound.putaway_zone_codes', 'warehouse', wh, ['GEN', 'CUA']);
  await ajuste('inbound.putaway_zone_codes', 'item_class', `${wh}-REDFRIA`, ['RED']);
  await ajuste('inbound.putaway_zone_codes', 'item_class', `${wh}-CTRL`, ['CTRL']);
  await ajuste('inbound.temperature_range_c', 'item_class', `${wh}-REDFRIA`, { min: 2, max: 8 });
  await ajuste('inbound.temperature_out_of_range_action', 'item_class', `${wh}-REDFRIA`, 'reject');
  // Tema visual del almacén (los manuales de farmacia salen con este aspecto).
  await ajuste('ui.theme', 'warehouse', wh, TEMA_FARMACIA);

  await run(admin, 'partner.create', { kind: 'supplier', code: `${wh}-LAB`, name: 'Laboratorio proveedor (demo)' });
  for (const c of ['Farmacia Centro', 'Farmacia Norte']) {
    await run(admin, 'partner.create', { kind: 'customer', code: `${wh}-${c.replace(/\W+/g, '').toUpperCase()}`, name: `${c} (demo)` });
  }
  for (const p of FARMACIA.productos) {
    const cls = p.temperatura === 'refrigerated' ? `${wh}-REDFRIA` : p.controlado ? `${wh}-CTRL` : p.sku.includes('-JER-') ? `${wh}-DISP` : `${wh}-MED`;
    await run(admin, 'item.create', itemInput(p, { itemClassCode: cls }));
  }
  return { ...eq, wh, tam };
}

/** Un día del CEDIS farmacéutico con sus excepciones típicas. */
export async function diaFarmacia(services: Services, s: EscenarioFarmacia, dia = 1): Promise<DiaStats> {
  const run = ejecutor(services, s.supervisor);
  const q = consulta(services);
  const { wh, operador: op, supervisor: sup, calidad } = s;
  const stats: DiaStats = { mensajes: [] };
  const inc = (k: string, n = 1) => (stats[k] = (Number(stats[k]) || 0) + n);
  const cajas = s.tam.cajas;

  // 1) Aviso de llegada del laboratorio: cada producto con su lote y caducidad.
  //    Electrolit llega en dos lotes; el que caduca antes es el que luego se retiene.
  const lote = (p: string, k = 'A') => `${p.split('-')[1]!.slice(0, 4)}${dia}${k}`;
  const lineas = FARMACIA.productos.map((p) => ({
    sku: p.sku, qty: 24 * cajas, lotCode: lote(p.sku), expiryDate: isoDias(p.sku === ELECTROLIT ? 300 : 540),
    ...(p.temperatura === 'refrigerated' ? { temperatureC: 5 } : {}),
  }));
  lineas.push({ sku: ELECTROLIT, qty: 24 * cajas, lotCode: `M24J477${dia}`, expiryDate: isoDias(200) });
  const asn = `ASN-${wh}-${dia}`;
  await run(sup, 'asn.create', { warehouseCode: wh, asnNumber: asn, supplierCode: `${wh}-LAB`, lines: lineas.map(({ temperatureC: _t, ...l }) => l) });
  const rec = await recibir(services, op, sup, { wh, asnNumber: asn, lineas, cerrar: false });
  inc('lineas_recibidas', rec.lineas.length);
  inc('a_cuarentena', rec.lineas.filter((l) => l.estado === 'quarantine').length);

  // Excepción 1: una segunda entrega de insulina llega a 11 °C (cadena rota): no entra.
  stats.mensajes.push(await debeFallar(run(op, 'receipt.receive_line', {
    receiptId: rec.receiptId, sku: PLUMA, qty: 5, lotCode: `PEN${dia}B`, expiryDate: isoDias(400), temperatureC: 11,
  })));
  await run(op, 'receipt.refuse', { receiptId: rec.receiptId, sku: PLUMA, qty: 5, reason: 'temperature', note: 'Llegó a 11 °C; el registrador del camión marcó 3 h fuera de rango' });
  inc('rechazo_temperatura');
  // Excepción 2: un lote de antibiótico con 60 días de vida (mínimo 180): no entra.
  stats.mensajes.push(await debeFallar(run(op, 'receipt.receive_line', {
    receiptId: rec.receiptId, sku: AMOXIL, qty: 12, lotCode: `AMOX${dia}C`, expiryDate: isoDias(60),
  })));
  await run(op, 'receipt.refuse', { receiptId: rec.receiptId, sku: AMOXIL, qty: 12, reason: 'short_shelf_life', note: 'Caduca en 60 días' });
  inc('rechazo_vida_corta');
  await run(op, 'receipt.close', { receiptId: rec.receiptId });

  // 2) Todo va a su cuarentena (fría, controlada o ambiente) y calidad lo libera.
  inc('acomodo_cuarentena', await acomodarTodo(services, op, sup, wh));
  // Quien recibió no puede liberar: lo hace el responsable sanitario.
  inc('liberado_calidad', await liberarInspecciones(services, calidad, wh));
  inc('acomodo_liberado', await acomodarTodo(services, op, sup, wh));

  // Excepción 3: alguien intenta sacar el clonazepam de la jaula a un anaquel general.
  const enJaula = (await q<{ location_code: string; lot_code: string }[]>(op, 'view.inventory', { warehouseCode: wh, sku: RIVOTRIL }))[0]!;
  stats.mensajes.push(await debeFallar(run(op, 'inventory.move', {
    warehouseCode: wh, fromLocationCode: enJaula.location_code, toLocationCode: 'A-01-01-01', sku: RIVOTRIL, qty: 1, lotCode: enJaula.lot_code,
  })));
  inc('bloqueo_controlado');

  // Excepción 4: alerta sanitaria de un lote (como la de Electrolit M24J477, robado): se retiene.
  await run(calidad, 'lot.hold', { sku: ELECTROLIT, lotCode: `M24J477${dia}`, reason: 'Alerta sanitaria: lote reportado como robado', reasonCode: 'RETIRO' });
  inc('lote_retenido');

  // 3) Pedidos de las farmacias (FEFO; el lote retenido no se toca).
  const clientes = [`${wh}-FARMACIACENTRO`, `${wh}-FARMACIANORTE`];
  const pedidos: { num: string; id: string }[] = [];
  for (let k = 0; k < s.tam.pedidos; k++) {
    const num = `PED-${wh}-${dia}-${k + 1}`;
    const o = await run<{ id: string }>(sup, 'order.create', {
      warehouseCode: wh, orderNumber: num, customerCode: clientes[k % 2],
      lines: [{ sku: ELECTROLIT, qty: 6 }, { sku: HUMULIN, qty: 2 }, { sku: RIVOTRIL, qty: 1 }, { sku: 'FAR-TEMPRA-500-20', qty: 4 }],
    });
    pedidos.push({ num, id: o.id });
  }
  const ola = await surtirOla(services, sup, op, wh, pedidos.map((p) => p.num));
  inc('tareas_surtidas', ola.surtidas);
  // 4) Empaque en contenedor por farmacia y embarque.
  for (const p of pedidos) await empacar(services, op, p.id, `${p.num}-T1`);
  await run(sup, 'shipment.ship', { orderIds: pedidos.map((p) => p.id) });
  inc('pedidos_embarcados', pedidos.length);

  // 5) Conteo cíclico de controlados (se cuentan seguido) e insulina.
  const c = await contar(services, sup, op, wh, [RIVOTRIL, HUMULIN]);
  await run(sup, 'count.plan_close', { planId: c.planId, note: 'Conteo de controlados sin diferencias' });
  inc('ubicaciones_contadas', c.ubicaciones);
  return stats;
}

/** Tema visual de la farmacia: marca ficticia "Botica Alameda". */
export const TEMA_FARMACIA = {
  preset: 'botica', brandName: 'Botica Alameda', primary: '#0f5c4d', accent: '#c2410c', background: '#f3f7f6', surface: '#ffffff',
  text: '#10201c', nav: '#0b3d34', font: 'humanista', radius: 8, density: 'comfortable', fontScale: 1,
};
