// Pruebas de volumen y rendimiento por escala de operación. Las llama
// src/cli/bench.ts con --escenario tienda|plaza|almacen (ver ese archivo).
//
// Cada escenario monta sus datos SOLO con comandos (src/demo/escalas.ts),
// corre su operación y mide contra metas concretas:
//   tienda:  un celular, 4,000 artículos: cada pantalla y cada comando < 300 ms (p95).
//   plaza:   50 inquilinos, 20 personas a la vez: comandos y pantallas < 500 ms (p95),
//            cero filas de otro inquilino en sus pantallas y cobro separado.
//   almacén: 50,000 artículos, 20,000 ubicaciones, 50 operadores a la vez:
//            pantallas < 1 s (p95), surtido < 150 ms de mediana, ola grande < 60 s.
import type { Sql } from '../db/client.js';
import type { Services } from '../modules/index.js';
import { takeStorageSnapshots } from '../modules/billing.js';
import type { Actor } from '../core/types.js';
import {
  TAMANOS, consulta, diaInquilino, diaTienda, ejecutor, operadoresSurten, pedidosAlmacen, pool, seedAlmacen, seedPlaza, seedTienda,
  type Escala, type Tamano,
} from '../demo/escalas.js';

export interface Resultado { prueba: string; medida: string; criterio: string; ok: boolean }

const pct = (arr: number[], p: number) => (arr.length ? [...arr].sort((a, b) => a - b)[Math.min(arr.length - 1, Math.floor(arr.length * p))]! : 0);
const ms = (x: number) => `${x.toFixed(0)} ms`;
const seg = (t0: number) => (performance.now() - t0) / 1000;

/** Mide una pantalla (consulta) varias veces seguidas, como un usuario que entra y sale. */
async function medirPantallas(services: Services, pantallas: [string, Actor, Record<string, unknown>][], veces: number, meta: number, detalles: string[]) {
  const q = consulta(services);
  let peor = { nombre: '', p95: 0 };
  detalles.push('| Pantalla (consulta) | Filas | Tamaño | Mediana | p95 | Meta |', '|---|---|---|---|---|---|');
  for (const [name, actor, input] of pantallas) {
    const lat: number[] = [];
    let filas = 0;
    let bytes = 0;
    for (let k = 0; k < veces; k++) {
      const t0 = performance.now();
      const r = await q(actor, name, input);
      lat.push(performance.now() - t0);
      filas = Array.isArray(r) ? r.length : 1;
      bytes = JSON.stringify(r).length;
    }
    const p95 = pct(lat, 0.95);
    if (p95 > peor.p95) peor = { nombre: `${name} ${JSON.stringify(input)}`, p95 };
    detalles.push(`| ${name} ${JSON.stringify(input)} | ${filas} | ${(bytes / 1024).toFixed(0)} KB | ${ms(pct(lat, 0.5))} | ${ms(p95)} | ${p95 < meta ? 'sí' : '**NO**'} |`);
  }
  return peor;
}

/** Envuelve el bus para medir la latencia de cada comando. */
function medirComandos(services: Services, lat: number[]): Services {
  const bus = services.bus;
  const execute = bus.execute.bind(bus);
  const medido = Object.create(bus) as typeof bus;
  medido.execute = (async (...args: Parameters<typeof execute>) => {
    const t0 = performance.now();
    try { return await execute(...args); } finally { lat.push(performance.now() - t0); }
  }) as typeof bus.execute;
  return { ...services, bus: medido };
}

export async function benchEscenario(escala: Escala, tam: Tamano, base: Services, sql: Sql, admin: Actor): Promise<{ resultados: Resultado[]; detalles: string[] }> {
  const resultados: Resultado[] = [];
  const detalles: string[] = [];
  const latCmd: number[] = [];
  const services = medirComandos(base, latCmd);

  if (escala === 'tienda') {
    const t = TAMANOS.tienda[tam];
    let t0 = performance.now();
    const s = await seedTienda(services, admin, t);
    resultados.push({ prueba: `Montar la tienda (${t.articulos.toLocaleString('es-MX')} artículos por migración, ${t.gondolas * t.tramos * t.nivelesPiso * t.frentes} frentes)`, medida: `${seg(t0).toFixed(1)} s`, criterio: 'menos de 5 minutos', ok: seg(t0) < 300 });
    latCmd.length = 0;
    t0 = performance.now();
    const st = await diaTienda(services, s, t);
    const dia = seg(t0);
    resultados.push({ prueba: 'Un día de operación con dos personas', medida: `${dia.toFixed(1)} s, ${latCmd.length} comandos: ${JSON.stringify(st)}`, criterio: 'termina sin errores', ok: true });
    resultados.push({ prueba: 'Comandos del día (un celular)', medida: `mediana ${ms(pct(latCmd, 0.5))}, p95 ${ms(pct(latCmd, 0.95))}, máx ${ms(Math.max(...latCmd))}`, criterio: 'p95 < 300 ms', ok: pct(latCmd, 0.95) < 300 });
    const aux = s.auxiliar, enc = s.encargado, wh = s.wh;
    const peor = await medirPantallas(services, [
      ['view.my_tasks', aux, { warehouseCode: wh }], ['view.inventory', aux, { warehouseCode: wh }], ['view.inventory', aux, { warehouseCode: wh, sku: s.skus[123 % s.skus.length] }],
      ['view.inventory', aux, { warehouseCode: wh, locationCode: 'T-01-01-01' }], ['view.lookup', aux, { warehouseCode: wh, code: `7501${String((123 % s.skus.length) + 1).padStart(9, '0')}` }],
      ['view.lookup', aux, { warehouseCode: wh, code: 'G01-01-01-01' }], ['view.items', aux, { search: 'Refresco' }], ['view.items', aux, {}],
      ['view.locations', aux, { warehouseCode: wh }], ['view.receipts', aux, { warehouseCode: wh }], ['view.asns', aux, { warehouseCode: wh }],
      ['view.orders', aux, { warehouseCode: wh }], ['view.rf_flows', aux, {}], ['view.warehouses', aux, {}], ['view.me', aux, {}],
      ['view.tasks', enc, { warehouseCode: wh }], ['view.movements', enc, { warehouseCode: wh }], ['view.count_plans', enc, { warehouseCode: wh }],
      ['view.kpis', enc, { warehouseCode: wh }], ['view.waves', enc, { warehouseCode: wh }], ['view.abc', enc, { warehouseCode: wh }],
    ], 20, 300, detalles);
    resultados.push({ prueba: `Pantallas del celular con ${t.articulos.toLocaleString('es-MX')} artículos (20 veces cada una)`, medida: `la más lenta: ${peor.nombre}, p95 ${ms(peor.p95)}`, criterio: 'todas p95 < 300 ms', ok: peor.p95 < 300 });
  }

  if (escala === 'plaza') {
    const t = TAMANOS.plaza[tam];
    let t0 = performance.now();
    const s = await seedPlaza(services, admin, t);
    resultados.push({ prueba: `Montar la plaza (${t.inquilinos} inquilinos, ${(t.inquilinos * t.articulosPorInquilino).toLocaleString('es-MX')} artículos, ${t.inquilinos * 2 + 2} usuarios)`, medida: `${seg(t0).toFixed(1)} s`, criterio: 'menos de 5 minutos', ok: seg(t0) < 300 });
    // Día de todos los inquilinos, 20 personas operando a la vez.
    const lat: number[] = [];
    latCmd.length = 0;
    t0 = performance.now();
    await pool(s.inquilinos, 20, async (inq) => { await diaInquilino(services, s, inq, t, 1, lat); });
    resultados.push({ prueba: `Día de ${t.inquilinos} inquilinos, 20 a la vez (muelle compartido)`, medida: `${seg(t0).toFixed(1)} s, ${latCmd.length} comandos; mediana ${ms(pct(lat, 0.5))}, p95 ${ms(pct(lat, 0.95))}, máx ${ms(Math.max(...lat))}`, criterio: 'p95 < 500 ms', ok: pct(lat, 0.95) < 500 });
    // Aislamiento a escala: cada inquilino ve solo lo suyo en sus pantallas.
    const q = consulta(services);
    let fugas = 0;
    let filas = 0;
    const latQ: number[] = [];
    await pool(s.inquilinos, 20, async (inq) => {
      for (const [actor, name, input] of [
        [inq.operador, 'view.inventory', { warehouseCode: s.wh, limit: 5000 }], [inq.encargado, 'view.movements', { warehouseCode: s.wh, limit: 2000 }],
        [inq.operador, 'view.items', { limit: 1000 }], [inq.encargado, 'view.tasks', { warehouseCode: s.wh, status: 'done', limit: 2000 }],
        [inq.operador, 'view.lookup', { warehouseCode: s.wh, code: 'MUE-01' }],
      ] as [Actor, string, Record<string, unknown>][]) {
        const t1 = performance.now();
        const r = await q<unknown>(actor, name, input);
        latQ.push(performance.now() - t1);
        const rows = (Array.isArray(r) ? r : ((r as { stock?: unknown[] }).stock ?? [])) as { sku?: string | null }[];
        filas += rows.length;
        fugas += rows.filter((x) => x.sku && !x.sku.startsWith(`${inq.code}-`)).length;
      }
    });
    resultados.push({ prueba: `Aislamiento: pantallas de los ${t.inquilinos} inquilinos (${filas.toLocaleString('es-MX')} filas revisadas)`, medida: `${fugas} filas de otro inquilino; p95 ${ms(pct(latQ, 0.95))}`, criterio: '0 filas de otro y p95 < 500 ms', ok: fugas === 0 && pct(latQ, 0.95) < 500 });
    // Cobro: una corrida por inquilino.
    const hoy = new Date().toISOString().slice(0, 10);
    await takeStorageSnapshots(base, hoy);
    t0 = performance.now();
    const run = ejecutor(services);
    let total = 0;
    for (const inq of s.inquilinos) total += (await run<{ newTotal: number }>({ ...s.administracion }, 'billing.run', { ownerCode: inq.code, warehouseCode: s.wh, from: hoy, to: hoy })).newTotal;
    const [mal] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM wms.billing_charge c JOIN wms.inventory_movement m ON c.source_kind = 'movement' AND m.id::text = c.source_id
      WHERE m.owner_id <> c.owner_id`;
    resultados.push({ prueba: `Cobro por inquilino (${t.inquilinos} corridas)`, medida: `${seg(t0).toFixed(1)} s, total ${total.toFixed(2)} MXN, ${mal!.n} cargos con dueño cruzado`, criterio: 'cada cargo a su inquilino', ok: mal!.n === 0 });
  }

  if (escala === 'almacen') {
    const t = TAMANOS.almacen[tam];
    let t0 = performance.now();
    const pasos: string[] = [];
    const s = await seedAlmacen(services, admin, t, 'CDA', (m) => pasos.push(`${seg(t0).toFixed(0)} s ${m}`));
    const ubic = t.pasillosSto * t.racksSto * t.nivelesSto * t.posicionesSto + t.pasillosPick * t.racksPick * t.nivelesPick * t.posicionesPick;
    resultados.push({ prueba: `Montar el CEDIS por migración (${t.articulos.toLocaleString('es-MX')} artículos, ${ubic.toLocaleString('es-MX')} ubicaciones, ${t.operadores} operadores)`, medida: `${seg(t0).toFixed(0)} s (${pasos.join('; ')})`, criterio: 'menos de 30 minutos', ok: seg(t0) < 1800 });
    const run = ejecutor(services, s.admin);
    const desde = Math.floor(t.articulos / 2); // artículos de rack (no de surtido) para las entradas
    // Entradas: los operadores reciben y acomodan varios ASN a la vez.
    for (let a = 0; a < t.asns; a++) {
      await run(s.supervisor, 'asn.create', { warehouseCode: s.wh, asnNumber: `B-ASN-${a}`, lines: s.skus.slice(desde + a * t.lineasAsn, desde + (a + 1) * t.lineasAsn).map((sku) => ({ sku, qty: 24 })) });
    }
    latCmd.length = 0;
    t0 = performance.now();
    await pool([...Array(t.asns).keys()], t.asns, async (a) => {
      const op = s.operadores[a % s.operadores.length]!;
      const rec = await run<{ receiptId: string }>(op, 'receipt.open', { warehouseCode: s.wh, dockLocationCode: a % 2 ? 'AND-02' : 'AND-01', asnNumber: `B-ASN-${a}` });
      for (const sku of s.skus.slice(desde + a * t.lineasAsn, desde + (a + 1) * t.lineasAsn)) {
        const l = await run<{ putawayTaskId: string; suggestedLocation: string }>(op, 'receipt.receive_line', { receiptId: rec.receiptId, sku, qty: 24 });
        await run(op, 'putaway.confirm', { taskId: l.putawayTaskId, toLocationCode: l.suggestedLocation });
      }
      await run(op, 'receipt.close', { receiptId: rec.receiptId });
    });
    resultados.push({ prueba: `Recibir y acomodar ${t.asns} ASN de ${t.lineasAsn} líneas, ${t.asns} operadores a la vez`, medida: `${seg(t0).toFixed(1)} s; mediana ${ms(pct(latCmd, 0.5))}, p95 ${ms(pct(latCmd, 0.95))}`, criterio: 'p95 < 500 ms', ok: pct(latCmd, 0.95) < 500 });
    // Ola grande.
    t0 = performance.now();
    const pedidos = await pedidosAlmacen(services, s, t);
    const crear = seg(t0);
    t0 = performance.now();
    const ola = await run<{ waveId: string }>(s.supervisor, 'wave.plan', { warehouseCode: s.wh, stagingLocationCode: 'EMB-01', orderNumbers: pedidos, maxOrders: 5000 });
    const rel = await run<{ tasks: number; ordersWithShortage: unknown[] }>(s.supervisor, 'wave.release', { waveId: ola.waveId });
    const olaSeg = seg(t0);
    resultados.push({ prueba: `Ola de ${t.pedidos.toLocaleString('es-MX')} pedidos y ${(t.pedidos * t.lineasPedido).toLocaleString('es-MX')} líneas`, medida: `pedidos creados en ${crear.toFixed(1)} s; planear y liberar ${olaSeg.toFixed(1)} s, ${rel.tasks} tareas, ${rel.ordersWithShortage.length} con faltante`, criterio: 'planear y liberar < 60 s, sin faltantes', ok: olaSeg < 60 && rel.ordersWithShortage.length === 0 });
    // Los operadores surten a la vez.
    const lat: number[] = [];
    const latConsulta: number[] = [];
    t0 = performance.now();
    const surtido = await operadoresSurten(services, s, { lat, latConsulta });
    const sSurtido = seg(t0);
    resultados.push({ prueba: `${t.operadores} operadores surten la ola a la vez (siguiente tarea + confirmar)`, medida: `${surtido.hechas} tareas en ${sSurtido.toFixed(1)} s (${Math.round(surtido.hechas / sSurtido)} por segundo), ${surtido.choques} choques por la misma tarea; mediana ${ms(pct(lat, 0.5))}, p95 ${ms(pct(lat, 0.95))}`, criterio: 'mediana < 150 ms', ok: pct(lat, 0.5) < 150 });
    resultados.push({ prueba: `Pantalla "mis tareas" mientras ${t.operadores} operadores surten`, medida: `mediana ${ms(pct(latConsulta, 0.5))}, p95 ${ms(pct(latConsulta, 0.95))}`, criterio: 'p95 < 1 s', ok: pct(latConsulta, 0.95) < 1000 });
    const [w] = await sql<{ status: string }[]>`SELECT status FROM wms.wave WHERE id = ${ola.waveId}`;
    resultados.push({ prueba: 'La ola quedó completa', medida: w!.status, criterio: 'completed', ok: w!.status === 'completed' });
    // Pantallas de escritorio y celular con el almacén lleno.
    const sup = s.supervisor, op = s.operadores[0]!, wh = s.wh;
    const k = Math.floor(t.articulos * 0.63);
    const [ej] = await sql<{ code: string }[]>`SELECT l.code FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id
      JOIN wms.item i ON i.id = b.item_id WHERE i.sku = ${s.skus[k]!} AND b.qty > 0 LIMIT 1`;
    const loc = ej!.code;
    const ean = `7503${String(k + 1).padStart(9, '0')}`;
    const peor = await medirPantallas(services, [
      ['view.inventory', sup, { warehouseCode: wh }], ['view.inventory', op, { warehouseCode: wh, sku: s.skus[k] }],
      ['view.inventory', op, { warehouseCode: wh, locationCode: loc }], ['view.lookup', op, { warehouseCode: wh, code: ean }],
      ['view.lookup', op, { warehouseCode: wh, code: loc }], ['view.items', sup, { search: 'Leche' }], ['view.items', sup, {}],
      ['view.locations', sup, { warehouseCode: wh, zoneCode: 'STO' }], ['view.my_tasks', op, { warehouseCode: wh }], ['view.tasks', sup, { warehouseCode: wh }],
      ['view.orders', sup, { warehouseCode: wh }], ['view.waves', sup, { warehouseCode: wh }], ['view.movements', sup, { warehouseCode: wh }],
      ['view.receipts', sup, { warehouseCode: wh }], ['view.kpis', sup, { warehouseCode: wh }], ['view.abc', sup, { warehouseCode: wh }],
      ['view.slotting', sup, { warehouseCode: wh }],
    ], 5, 1000, detalles);
    resultados.push({ prueba: `Pantallas con ${t.articulos.toLocaleString('es-MX')} artículos y ${ubic.toLocaleString('es-MX')} ubicaciones (5 veces cada una)`, medida: `la más lenta: ${peor.nombre}, p95 ${ms(peor.p95)}`, criterio: 'todas p95 < 1 s', ok: peor.p95 < 1000 });
    t0 = performance.now();
    const rep = await run<{ tasksCreated: number; locationsBelowMin: number }>(s.supervisor, 'replenish.generate', { warehouseCode: wh });
    resultados.push({ prueba: 'Reabasto después de la ola', medida: `${rep.locationsBelowMin} frentes bajo mínimo, ${rep.tasksCreated} tareas en ${seg(t0).toFixed(1)} s`, criterio: 'menos de 30 s', ok: seg(t0) < 30 });
  }
  return { resultados, detalles };
}
