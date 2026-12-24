// Escenario de nicho: distribuidora de refacciones automotrices.
//
// Cómo opera (ver docs/procesos/nichos.md, sección Refacciones):
//   - Muchas partes chicas en anaquel (bujías, filtros, balatas), llantas en
//     su rack y acumuladores en una zona apta para corrosivos (clase 8).
//   - El acumulador nunca se acomoda en un anaquel común: la ubicación tiene
//     que estar marcada como apta para peligrosos.
//   - FIFO por fecha de fabricación (el lote): un acumulador viejo pierde
//     carga y una llanta envejece aunque no se use.
//   - Los talleres regresan el casco (acumulador usado) y el distribuidor
//     lo junta para devolverlo al fabricante (núcleo o "core").
//   - Un faltante al surtir no detiene el pedido: se embarca lo que hay.
import type { Services } from '../../modules/index.js';
import type { Actor } from '../../core/types.js';
import { REFACCIONES } from './productos.js';
import {
  acomodarTodo, consulta, contar, debeFallar, ejecutor, isoDias, itemInput, montarAlmacen, montarEquipo, recibir, surtirOla,
  type DiaStats, type Equipo, type Tamano,
} from './comun.js';

export const REFACCIONES_TAMANOS = {
  ci: { racks: 2, pedidos: 3, factor: 1 },
  completo: { racks: 12, pedidos: 60, factor: 15 },
} as const;

export interface EscenarioRefacciones extends Equipo { wh: string; tam: (typeof REFACCIONES_TAMANOS)[Tamano] }

const ACUM = 'REF-LTH-24F-710';
const BUJIA = 'REF-NGK-BKR6E11';
const BALATA = 'REF-NIS-410602581R';
const LLANTA = 'REF-MICH-2055516-P4';
const CASCO = 'REF-CASCO-ACUM';

export async function montarRefacciones(services: Services, admin: Actor, tamano: Tamano = 'ci', wh = 'REF'): Promise<EscenarioRefacciones> {
  const tam = REFACCIONES_TAMANOS[tamano];
  const run = ejecutor(services);
  await montarAlmacen(services, admin, wh, 'Distribuidora de refacciones (demo)');
  const eq = await montarEquipo(services, admin, wh);

  await run(admin, 'zone.create', { warehouseCode: wh, code: 'CHI', name: 'Partes chicas (anaquel)', kind: 'pick' });
  await run(admin, 'location.generate', {
    warehouseCode: wh, zoneCode: 'CHI', role: 'pick', aisles: ['A'], racks: tam.racks, levels: 4, positions: 4, kind: 'shelf', allowMixedItems: false,
  });
  // Rack de llantas: cada posición guarda hasta 8 llantas (política de la demo).
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'LLA', name: 'Rack de llantas', kind: 'storage' });
  await run(admin, 'location.generate', {
    warehouseCode: wh, zoneCode: 'LLA', role: 'storage', aisles: ['L'], racks: tam.racks, levels: 2, positions: 2, kind: 'shelf', maxUnits: 8, allowMixedItems: false,
  });
  // Acumuladores: anaquel reforzado apto para corrosivos, 300 kg por entrepaño (política de la demo).
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'BAT', name: 'Acumuladores (clase 8)', kind: 'storage' });
  await run(admin, 'location.generate', {
    warehouseCode: wh, zoneCode: 'BAT', role: 'storage', aisles: ['B'], racks: 1, levels: 2, positions: 2, kind: 'shelf', hazmatApproved: true, maxWeightKg: 300,
  });
  await run(admin, 'location.create', { warehouseCode: wh, zoneCode: 'BAT', code: 'CASCOS-01', role: 'storage', kind: 'floor', hazmatApproved: true });

  const ajuste = (key: string, scopeKind: string, scopeCode: string | undefined, value: unknown) =>
    run(admin, 'setting.set', { key, scopeKind, scopeCode, value });
  await run(admin, 'item_class.create', { code: `${wh}-CHICAS`, name: 'Partes chicas' });
  await run(admin, 'item_class.create', { code: `${wh}-LLANTAS`, name: 'Llantas' });
  await run(admin, 'item_class.create', { code: `${wh}-ACUM`, name: 'Acumuladores' });
  await run(admin, 'item_class.create', { code: `${wh}-CASCOS`, name: 'Cascos por regresar al fabricante' });
  await ajuste('outbound.allocation_strategy', 'warehouse', wh, 'FIFO');
  await ajuste('location.hazmat_requires_approved_location', 'warehouse', wh, true);
  await ajuste('inbound.putaway_zone_codes', 'item_class', `${wh}-CHICAS`, ['CHI']);
  await ajuste('inbound.putaway_zone_codes', 'item_class', `${wh}-LLANTAS`, ['LLA']);
  await ajuste('inbound.putaway_zone_codes', 'item_class', `${wh}-ACUM`, ['BAT']);
  await ajuste('inbound.putaway_zone_codes', 'item_class', `${wh}-CASCOS`, ['BAT']);
  await ajuste('ui.theme', 'warehouse', wh, TEMA_REFACCIONES);
  // Tabla de segregación lista para cuando entren aditivos inflamables (3) y aerosoles (2.1).
  await run(admin, 'hazard.incompatibility_set', { classA: '8', classB: '3', separation: 'location', note: 'Corrosivos lejos de inflamables' });
  await run(admin, 'hazard.incompatibility_set', { classA: '8', classB: '2.1', separation: 'location', note: 'Corrosivos lejos de aerosoles inflamables' });

  await run(admin, 'partner.create', { kind: 'supplier', code: `${wh}-LTH`, name: 'Fabricante de acumuladores (demo)' });
  await run(admin, 'partner.create', { kind: 'supplier', code: `${wh}-MAYOREO`, name: 'Mayorista de refacciones (demo)' });
  for (const c of ['Taller Norte', 'Taller Sur', 'Flotilla Centro']) {
    await run(admin, 'partner.create', { kind: 'customer', code: `${wh}-${c.replace(/\W+/g, '').toUpperCase()}`, name: `${c} (demo)` });
  }
  for (const p of REFACCIONES.productos) {
    if (p.sku === 'REF-NGK-BPR6E02') continue; // empaque sin confirmar (ver la nota del catálogo)
    const cls = p.peligro === '8' ? `${wh}-ACUM` : p.sku.includes('MICH') ? `${wh}-LLANTAS` : `${wh}-CHICAS`;
    await run(admin, 'item.create', itemInput(p, { itemClassCode: cls, lotControlled: true }));
  }
  // El casco no es un producto de catálogo: es el acumulador usado que regresa el taller.
  await run(admin, 'item.create', {
    sku: CASCO, description: 'Casco de acumulador usado (núcleo por regresar)', itemClassCode: `${wh}-CASCOS`, hazardClass: '8', weightKg: 16, attributes: { nota: 'Peso de referencia de la demo' },
  });
  return { ...eq, wh, tam };
}

export async function diaRefacciones(services: Services, s: EscenarioRefacciones, dia = 1): Promise<DiaStats> {
  const run = ejecutor(services, s.supervisor);
  const q = consulta(services);
  const { wh, operador: op, supervisor: sup } = s;
  const stats: DiaStats = { mensajes: [] };
  const inc = (k: string, n = 1) => (stats[k] = (Number(stats[k]) || 0) + n);

  // 1) Recepción del mayorista: el lote es la fecha de fabricación (semana/año en la llanta).
  const asn = `ASN-${wh}-${dia}`;
  const productos = REFACCIONES.productos.filter((p) => p.sku !== 'REF-NGK-BPR6E02');
  const lineas = productos.map((p) => ({
    sku: p.sku, qty: p.peligro ? 4 : p.sku === LLANTA ? 8 : 20 * s.tam.factor, lotCode: p.sku === LLANTA ? `DOT${dia}26` : `F${isoDias(-30).replaceAll('-', '')}`,
  }));
  await run(sup, 'asn.create', { warehouseCode: wh, asnNumber: asn, supplierCode: `${wh}-MAYOREO`, lines: lineas });
  await recibir(services, op, sup, { wh, asnNumber: asn, lineas });
  inc('lineas_recibidas', lineas.length);

  // Excepción 1: el acumulador al anaquel de partes chicas (no es apto para corrosivos).
  const tarea = (await q<{ id: string; sku: string }[]>(op, 'view.my_tasks', { warehouseCode: wh, kind: 'putaway' })).find((t) => t.sku === ACUM)!;
  stats.mensajes.push(await debeFallar(run(op, 'putaway.confirm', { taskId: tarea.id, toLocationCode: 'A-01-01-01', overrideReason: 'No hay lugar en baterías' })));
  inc('bloqueo_peligroso');
  inc('acomodado', await acomodarTodo(services, op, sup, wh));

  // 2) Pedidos de talleres.
  const clientes = [`${wh}-TALLERNORTE`, `${wh}-TALLERSUR`, `${wh}-FLOTILLACENTRO`];
  const pedidos: { num: string; id: string }[] = [];
  for (let k = 0; k < s.tam.pedidos; k++) {
    const num = `PED-${wh}-${dia}-${k + 1}`;
    const o = await run<{ id: string }>(sup, 'order.create', {
      warehouseCode: wh, orderNumber: num, customerCode: clientes[k % clientes.length],
      lines: [{ sku: BUJIA, qty: 4 }, { sku: BALATA, qty: 1 }, ...(k === 0 ? [{ sku: ACUM, qty: 1 }, { sku: LLANTA, qty: 2 }] : [])],
    });
    pedidos.push({ num, id: o.id });
  }
  // Excepción 2: el surtidor no encuentra las balatas en su hueco (se reporta faltante, se pide conteo y se embarca lo que hay).
  let corto = false;
  const ola = await surtirOla(services, sup, op, wh, pedidos.map((p) => p.num), async (t) => {
    if (corto || t.sku !== BALATA) return false;
    corto = true;
    await run(op, 'pick.short', { taskId: t.id, locationCode: t.from_location, sku: t.sku, foundQty: 0, reason: 'No están en el hueco' });
    inc('faltante_surtido');
    return true;
  });
  inc('tareas_surtidas', ola.surtidas);
  await run(sup, 'shipment.ship', { orderIds: pedidos.map((p) => p.id), allowPartial: true });
  inc('pedidos_embarcados', pedidos.length);

  // 3) El taller que compró el acumulador regresa el casco del viejo: recepción ciega a la zona de cascos.
  const rec = await recibir(services, op, sup, { wh, note: 'Cascos de talleres', lineas: [{ sku: CASCO, qty: 1 }] });
  inc('cascos_recibidos', rec.lineas.length);
  inc('acomodado', await acomodarTodo(services, op, sup, wh));
  // Y se devuelven al fabricante para su nota de crédito.
  const rtv = await run<{ rtvId: string }>(sup, 'rtv.create', {
    warehouseCode: wh, supplierCode: `${wh}-LTH`, reason: 'Devolución de cascos (núcleos) para crédito', lines: [{ sku: CASCO, qty: 1, fromStatuses: ['available'] }],
  });
  const enPiso = (await q<{ location_code: string }[]>(sup, 'view.inventory', { warehouseCode: wh, sku: CASCO }))[0]!;
  await run(op, 'rtv.pick', { rtvId: rtv.rtvId, locationCode: enPiso.location_code, sku: CASCO, qty: 1, stagingLocationCode: 'EMB-01' });
  await run(sup, 'rtv.ship', { rtvId: rtv.rtvId });
  inc('cascos_devueltos');

  // 4) Conteo de llantas y acumuladores (alto valor).
  const c = await contar(services, sup, op, wh, [LLANTA, ACUM]);
  await run(sup, 'count.plan_close', { planId: c.planId, note: 'Conteo de alto valor sin diferencias' });
  inc('ubicaciones_contadas', c.ubicaciones);
  return stats;
}

/** Tema visual: marca ficticia "El Pistón". */
export const TEMA_REFACCIONES = {
  preset: 'taller', brandName: 'El Pistón', primary: '#334155', accent: '#ca8a04', background: '#f1f2f4', surface: '#ffffff',
  text: '#111827', nav: '#1f2937', font: 'condensada', radius: 4, density: 'compact', fontScale: 1,
};
