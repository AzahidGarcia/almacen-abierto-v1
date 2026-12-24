// Escenario de nicho: frigorífico de alimentos refrigerados y congelados.
//
// Cómo opera (ver docs/procesos/nichos.md, sección Cadena fría):
//   - Dos cámaras: refrigeración (0 a 4 °C) y congelación (-18 °C o menos).
//     Un congelado nunca se acomoda en refrigeración ni al revés.
//   - Al recibir se mide la temperatura de cada línea. Lácteos y pollo
//     fresco arriba de 4 °C se rechazan en el andén (criterio de rechazo de
//     la NOM-251-SSA1-2009). Un congelado tibio NO se rechaza en automático:
//     entra retenido a la cuarentena de congelación y calidad dictamina.
//   - FEFO por clase, con vida mínima para el cliente distinta por familia.
//   - Un lote por ubicación (tarima) para que FEFO sea exacto.
//   - El pollo fresco se maneja por kilo (cantidades con decimales).
//   - Lo que caduca sale como merma con motivo.
import type { Services } from '../../modules/index.js';
import type { Actor } from '../../core/types.js';
import { FRIO } from './productos.js';
import {
  acomodarTodo, cargaMigracion, consulta, contar, debeFallar, ejecutor, isoDias, itemInput, montarAlmacen, montarEquipo, recibir, surtirOla,
  type DiaStats, type Equipo, type Tamano,
} from './comun.js';

export const FRIO_TAMANOS = {
  ci: { racks: 2, pedidos: 2, tarimas: 1 },
  completo: { racks: 8, pedidos: 30, tarimas: 8 },
} as const;

export interface EscenarioFrio extends Equipo { wh: string; tam: (typeof FRIO_TAMANOS)[Tamano] }

const LECHE = 'FRI-LALA-ENTERA-1L';
const YOGUR = 'FRI-YOPLAIT-NAT-1KG';
const NUGGETS = 'FRI-BACHOCO-NUGGETS-500';
const PECHUGA = 'FRI-BACHOCO-PECHUGA-KG';
const VEGETALES = 'FRI-LAHUERTA-COMB-500';

export async function montarFrio(services: Services, admin: Actor, tamano: Tamano = 'ci', wh = 'CFR'): Promise<EscenarioFrio> {
  const tam = FRIO_TAMANOS[tamano];
  const run = ejecutor(services);
  await montarAlmacen(services, admin, wh, 'Frigorífico de alimentos (demo)');
  const eq = await montarEquipo(services, admin, wh);

  // Cámaras. Posiciones de tarima con un solo artículo y un solo lote.
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'REF', name: 'Cámara de refrigeración 0 a 4 °C', kind: 'cold' });
  await run(admin, 'location.generate', {
    warehouseCode: wh, zoneCode: 'REF', role: 'storage', aisles: ['F1', 'F2'], racks: tam.racks, levels: 2, positions: 2,
    kind: 'pallet_single', temperatureClass: 'refrigerated', allowMixedItems: false, allowMixedLots: false,
  });
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'CON', name: 'Cámara de congelación -18 °C', kind: 'cold' });
  await run(admin, 'location.generate', {
    warehouseCode: wh, zoneCode: 'CON', role: 'storage', aisles: ['C1'], racks: tam.racks, levels: 2, positions: 2,
    kind: 'pallet_single', temperatureClass: 'frozen', allowMixedItems: false, allowMixedLots: false,
  });
  await run(admin, 'location.create', { warehouseCode: wh, zoneCode: 'CON', code: 'C-CUA', role: 'quarantine', kind: 'quarantine', temperatureClass: 'frozen' });
  await run(admin, 'location.create', { warehouseCode: wh, zoneCode: 'CON', code: 'C-MERMA', role: 'returns', kind: 'returns', temperatureClass: 'frozen' });

  // Familias y sus reglas: cada una decide su rango, su acción y su vida mínima.
  const ajuste = (key: string, scopeKind: string, scopeCode: string | undefined, value: unknown) =>
    run(admin, 'setting.set', { key, scopeKind, scopeCode, value });
  await run(admin, 'item_class.create', { code: `${wh}-REFRIG`, name: 'Refrigerados' });
  await run(admin, 'item_class.create', { code: `${wh}-LACTEO`, name: 'Lácteos', parentCode: `${wh}-REFRIG` });
  await run(admin, 'item_class.create', { code: `${wh}-CARNE`, name: 'Cárnicos frescos', parentCode: `${wh}-REFRIG` });
  await run(admin, 'item_class.create', { code: `${wh}-CONG`, name: 'Congelados' });
  await ajuste('outbound.allocation_strategy', 'warehouse', wh, 'FEFO');
  await ajuste('inbound.putaway_strategy', 'warehouse', wh, ['empty_location']);
  await ajuste('inbound.putaway_zone_codes', 'item_class', `${wh}-REFRIG`, ['REF']);
  await ajuste('inbound.putaway_zone_codes', 'item_class', `${wh}-CONG`, ['CON']);
  await ajuste('inbound.temperature_range_c', 'item_class', `${wh}-REFRIG`, { min: 0, max: 4 });
  await ajuste('inbound.temperature_out_of_range_action', 'item_class', `${wh}-REFRIG`, 'reject');
  await ajuste('inbound.temperature_range_c', 'item_class', `${wh}-CONG`, { min: -30, max: -15 });
  await ajuste('inbound.temperature_out_of_range_action', 'item_class', `${wh}-CONG`, 'quarantine');
  await ajuste('outbound.min_remaining_shelf_life_days', 'item_class', `${wh}-LACTEO`, 5);
  await ajuste('outbound.min_remaining_shelf_life_days', 'item_class', `${wh}-CARNE`, 3);
  await ajuste('outbound.min_remaining_shelf_life_days', 'item_class', `${wh}-CONG`, 30);
  await ajuste('ui.theme', 'warehouse', wh, TEMA_FRIO);

  await run(admin, 'partner.create', { kind: 'supplier', code: `${wh}-PROV`, name: 'Proveedor de lácteos y cárnicos (demo)' });
  for (const c of ['Tienda Lomas', 'Cocina Industrial Sur']) {
    await run(admin, 'partner.create', { kind: 'customer', code: `${wh}-${c.replace(/\W+/g, '').toUpperCase()}`, name: `${c} (demo)` });
  }
  for (const p of FRIO.productos) {
    const cls = p.temperatura === 'frozen' ? `${wh}-CONG` : p.sku.includes('BACHOCO') ? `${wh}-CARNE` : `${wh}-LACTEO`;
    await run(admin, 'item.create', itemInput(p, { itemClassCode: cls }));
  }
  // Inventario de arranque (migración): un lote de leche que vence en 3 días.
  await cargaMigracion(services, admin, eq.supervisor, 'inventory.load',
    [{ warehouseCode: wh, locationCode: 'F1-01-01-01', sku: LECHE, qty: 48, lotCode: 'LECHE-ANT', expiryDate: isoDias(3) }], `${wh}-inventario-inicial.csv`);
  return { ...eq, wh, tam };
}

export async function diaFrio(services: Services, s: EscenarioFrio, dia = 1): Promise<DiaStats> {
  const run = ejecutor(services, s.supervisor);
  const q = consulta(services);
  const { wh, operador: op, supervisor: sup, calidad } = s;
  const stats: DiaStats = { mensajes: [] };
  const inc = (k: string, n = 1) => (stats[k] = (Number(stats[k]) || 0) + n);
  const t = s.tam.tarimas;

  // 1) Recepción con temperatura por línea.
  const asn = `ASN-${wh}-${dia}`;
  const lineas = FRIO.productos.filter((p) => !p.sku.includes('FUD')).map((p, k) => ({
    sku: p.sku, qty: p.unidad === 'KG' ? 85.4 * t : 120 * t, lotCode: `L${dia}-${k}`, expiryDate: isoDias(p.temperatura === 'frozen' ? 180 : 14),
    temperatureC: p.temperatura === 'frozen' ? -20 : 3,
  }));
  await run(sup, 'asn.create', { warehouseCode: wh, asnNumber: asn, supplierCode: `${wh}-PROV`, lines: lineas.map(({ temperatureC: _t, ...l }) => l) });
  // Los nuggets llegan a -12 °C (posible descongelamiento): se reciben retenidos.
  const tibios = lineas.find((l) => l.sku === NUGGETS)!;
  tibios.temperatureC = -12;
  const rec = await recibir(services, op, sup, { wh, asnNumber: asn, lineas, cerrar: false });
  inc('lineas_recibidas', rec.lineas.length);
  inc('retenido_temperatura', rec.lineas.filter((l) => l.estado === 'quarantine').length);

  // Excepción 1: un segundo camión trae yogur a 9 °C: se rechaza en el andén.
  stats.mensajes.push(await debeFallar(run(op, 'receipt.receive_line', {
    receiptId: rec.receiptId, sku: YOGUR, qty: 40, lotCode: `L${dia}-Y2`, expiryDate: isoDias(14), temperatureC: 9,
  })));
  await run(op, 'receipt.refuse', { receiptId: rec.receiptId, sku: YOGUR, qty: 40, reason: 'temperature', note: 'Llegó a 9 °C' });
  inc('rechazo_temperatura');
  await run(op, 'receipt.close', { receiptId: rec.receiptId });

  // Excepción 2: el montacarguista quiere dejar un congelado en la cámara de refrigeración.
  const tareas = await q<{ id: string; sku: string; to_location: string }[]>(op, 'view.my_tasks', { warehouseCode: wh, kind: 'putaway' });
  const veg = tareas.find((x) => x.sku === VEGETALES)!;
  stats.mensajes.push(await debeFallar(run(op, 'putaway.confirm', { taskId: veg.id, toLocationCode: 'F2-01-01-01', overrideReason: 'Más cerca del andén' })));
  inc('bloqueo_temperatura');
  inc('acomodado', await acomodarTodo(services, op, sup, wh));

  // 2) Calidad revisa los nuggets tibios: los da por perdidos (pasan a dañado para destruir).
  const insp = (await q<{ id: string; sku: string }[]>(calidad, 'view.inspections', { warehouseCode: wh, status: 'pending' })).find((i) => i.sku === NUGGETS)!;
  await run(calidad, 'receipt.inspection_decide', { inspectionId: insp.id, result: 'rejected', disposition: 'damaged', note: 'Muestra con cristales de hielo: hubo descongelamiento' });
  inc('dictamen_rechazado');
  inc('acomodado', await acomodarTodo(services, op, sup, wh));

  // 3) Pedidos de clientes: leche, yogur, pollo por kilo y vegetales.
  const clientes = [`${wh}-TIENDALOMAS`, `${wh}-COCINAINDUSTRIALSUR`];
  const pedidos: { num: string; id: string }[] = [];
  for (let k = 0; k < s.tam.pedidos; k++) {
    const num = `PED-${wh}-${dia}-${k + 1}`;
    const o = await run<{ id: string }>(sup, 'order.create', {
      warehouseCode: wh, orderNumber: num, customerCode: clientes[k % 2],
      lines: [{ sku: LECHE, qty: 24 }, { sku: YOGUR, qty: 6 }, { sku: PECHUGA, qty: 10.5 }, { sku: VEGETALES, qty: 10 }],
    });
    pedidos.push({ num, id: o.id });
  }
  inc('tareas_surtidas', (await surtirOla(services, sup, op, wh, pedidos.map((p) => p.num))).surtidas);
  await run(sup, 'shipment.ship', { orderIds: pedidos.map((p) => p.id) });
  inc('pedidos_embarcados', pedidos.length);

  // 4) La leche que vence en 3 días no se surtió (vida mínima 5): sale como merma.
  const vieja = (await q<{ location_code: string; qty: number }[]>(sup, 'view.inventory', { warehouseCode: wh, sku: LECHE }))
    .find((b) => b.location_code === 'F1-01-01-01');
  if (vieja) {
    await run(sup, 'inventory.adjust', {
      warehouseCode: wh, locationCode: vieja.location_code, sku: LECHE, lotCode: 'LECHE-ANT', delta: -vieja.qty,
      category: 'shrinkage', reasonCode: 'CADUCIDAD', note: 'Vence en 3 días; el cliente pide 5 de vida mínima',
    });
    inc('merma_caducidad');
  }

  // 5) Conteo cíclico de la cámara de congelación.
  const c = await contar(services, sup, op, wh, [VEGETALES]);
  await run(sup, 'count.plan_close', { planId: c.planId, note: 'Conteo de congelados sin diferencias' });
  inc('ubicaciones_contadas', c.ubicaciones);
  return stats;
}

/** Tema visual del frigorífico: marca ficticia "Cumbre Fría". */
export const TEMA_FRIO = {
  preset: 'glaciar', brandName: 'Cumbre Fría', primary: '#155e8a', accent: '#0e7490', background: '#eef5fa', surface: '#ffffff',
  text: '#0c1d2b', nav: '#0b2a40', font: 'geometrica', radius: 12, density: 'comfortable', fontScale: 1,
};
