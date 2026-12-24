// Velocidad de cada comando de la pistola RF.
//
// En un almacén lo que más se nota es cuánto tarda la pistola en contestar
// después de cada escaneo. Aquí se mide, comando por comando, el tiempo de
// respuesta del servidor (desde que llega el comando hasta que contesta):
//
//   * "en vacío": un solo operador trabajando (lo mínimo que tarda);
//   * "50 a la vez": 50 operadores, cada uno con su usuario, al mismo tiempo.
//
// De cada uno sale la mediana (p50) y el percentil 95 (p95), y además cuántas
// consultas hace a la base y cuántas idas y vueltas son (las consultas que se
// mandan juntas cuentan como una sola ida y vuelta). Los presupuestos de
// tiempo están en src/cli/presupuestos-rf.json.
//
// Los comandos se encadenan como en un día real: abrir recepción, recibir,
// pedir la siguiente tarea, acomodar, mover, armar y mover tarima,
// reabastecer, surtir, empacar, subir al camión y contar. Cada paso prepara
// (sin medir) lo que necesita el siguiente.
//
// Lo usa src/cli/bench.ts (pnpm bench, o solo esta parte con pnpm bench -- --rf).
import { readFileSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import type postgres from 'postgres';
import type { Actor } from '../core/types.js';
import { createSql, type Sql } from '../db/client.js';
import { createServices, type Services } from '../modules/index.js';
import { loadUserActor } from '../security/actors.js';

export interface FilaBench { prueba: string; medida: string; criterio: string; ok: boolean; informativa?: boolean }

interface Presupuesto { vacioP50: number; vacioP95: number; cargaP50: number; cargaP95: number }

/** Un comando de la pistola y cómo armar su entrada para la unidad de trabajo k. */
interface Paso {
  comando: string;
  pantalla: string;
  /** Prepara lo que el comando necesita (no se mide). */
  preparar?: () => Promise<void>;
  /** Entrada del comando para la unidad k (no se mide). */
  entrada: (k: number, op: Actor) => unknown;
  /** Después de cada comando (no se mide): guardar lo que sirve al siguiente paso. */
  despues?: (k: number, op: Actor, resultado: Record<string, unknown>) => Promise<void> | void;
}

/** Resultado medido de un comando. */
export interface MedidaRf {
  comando: string; pantalla: string; consultas: number; idas: number;
  vacio: { p50: number; p95: number; n: number }; carga: { p50: number; p95: number; n: number };
  presupuesto: Presupuesto; cumple: boolean;
  /** CPU del proceso de Node durante la carga (100 = un núcleo completo). */
  nodeCpu: number;
}

const OPERADORES = 50;
const ALMACEN = 'R1';

/** Percentil p (0 a 1) de una lista de tiempos. */
const pct = (arr: number[], p: number) => (arr.length ? [...arr].sort((a, b) => a - b)[Math.min(arr.length - 1, Math.floor(arr.length * p))]! : 0);
const ms = (x: number) => x.toFixed(0);

/** Lee los presupuestos: los de cada comando sobre los de por defecto. */
function leerPresupuestos(): (comando: string) => Presupuesto {
  const archivo = JSON.parse(readFileSync(new URL('./presupuestos-rf.json', import.meta.url), 'utf8')) as {
    porDefecto: Presupuesto; comandos: Record<string, Partial<Presupuesto>>;
  };
  return (comando) => ({ ...archivo.porDefecto, ...(archivo.comandos[comando] ?? {}) });
}

export async function benchRf(opts: {
  services: Services; sql: Sql; admin: Actor; url: string; escala: number; informativa: boolean;
}): Promise<{ resultados: FilaBench[]; detalles: string[] }> {
  const { services, sql, admin, escala, informativa } = opts;
  const presupuestoDe = leerPresupuestos();

  // Cuántas unidades de trabajo corre cada comando.
  // Para contar consultas (sin tomar tiempo). La primera solo prepara las
  // consultas en esa conexión (postgres.js describe cada consulta nueva una
  // vez por conexión, y eso cuesta una ida y vuelta extra) y no se cuenta.
  const CONTAR = 4;
  const CALENTAR = 5;                                     // primeras corridas, se descartan
  const VACIO = escala >= 1 ? 40 : 15;                    // un operador solo
  // 50 a la vez; la primera ronda (50) solo calienta las conexiones.
  const CARGA = OPERADORES + Math.max(100, Math.round(300 * Math.min(escala, 1)));
  const INICIO_CARGA = CONTAR + CALENTAR + VACIO;
  const N = INICIO_CARGA + CARGA;
  /** Qué operador hace la unidad k: el 0 hasta antes de la carga; luego se reparten en orden. */
  const trabajador = (k: number) => (k < INICIO_CARGA ? 0 : (k - INICIO_CARGA) % OPERADORES);

  // Una segunda conexión que cuenta consultas e idas y vueltas. postgres.js
  // junta en un solo envío las consultas que se piden sin esperar respuesta;
  // por eso, la primera consulta que se pide DESPUÉS de recibir datos de la
  // base empieza una ida y vuelta nueva. (Mientras se cuenta, solo esa
  // conexión trabaja, así que cualquier dato recibido es su respuesta.)
  let consultas = 0;
  let idas = 0;
  let enRafaga = false;
  const emitOriginal = net.Socket.prototype.emit;
  net.Socket.prototype.emit = function (this: net.Socket, event: string | symbol, ...args: unknown[]) {
    if (event === 'data') enRafaga = false;
    return emitOriginal.apply(this, [event, ...args] as Parameters<typeof emitOriginal>);
  } as typeof emitOriginal;
  // Con BENCH_RF_VER=<comando> se imprime cada consulta de ese comando (para optimizar).
  let ver = false;
  let t0Ver = 0;
  const debug: postgres.Options<Record<string, never>>['debug'] = (_c, query) => {
    consultas += 1;
    if (ver) {
      if (consultas === 1) t0Ver = performance.now();
      const t = (performance.now() - t0Ver).toFixed(1).padStart(6);
      console.log(`${t} ms ${enRafaga ? '   +' : `${String(idas + 1).padStart(3)}.`} ${query.replace(/\s+/g, ' ').slice(0, 150)}`);
    }
    if (!enRafaga) {
      idas += 1;
      enRafaga = true;
    }
  };
  const sqlConteo = createSql(opts.url, { debug, max: 2 });
  const servConteo = createServices(sqlConteo);

  const run = async (actor: Actor, name: string, input: unknown, s: Services = services) => {
    const out = await s.bus.execute(actor, name, input);
    if (out.status !== 'done') throw new Error(`${name} quedó ${out.status}`);
    return out.result as Record<string, unknown>;
  };

  // ---------------------------------------------------------------------
  // Almacén R1 y 50 operadores
  // ---------------------------------------------------------------------
  console.log('RF: preparando almacén y operadores…');
  // Abre de una vez todas las conexiones que usarán los 50 operadores.
  await Promise.all(Array.from({ length: OPERADORES + 5 }, () => sql`SELECT 1`));
  await run(admin, 'warehouse.create', { code: ALMACEN, name: 'Pistolas RF' });
  for (const [code, kind] of [['DOCK', 'dock'], ['STO', 'storage'], ['PIK', 'pick'], ['SHIP', 'staging']] as const) {
    await run(admin, 'zone.create', { warehouseCode: ALMACEN, code, name: code, kind });
  }
  const pad = (x: number, n = 2) => String(x).padStart(n, '0');
  for (let d = 1; d <= 10; d++) await run(admin, 'location.create', { warehouseCode: ALMACEN, zoneCode: 'DOCK', code: `REC-${pad(d)}`, role: 'receiving' });
  await run(admin, 'location.create', { warehouseCode: ALMACEN, zoneCode: 'SHIP', code: 'PACK-R', role: 'staging' });
  for (let d = 1; d <= OPERADORES; d++) await run(admin, 'location.create', { warehouseCode: ALMACEN, zoneCode: 'SHIP', code: `SHP-${pad(d)}`, role: 'shipping' });
  await run(admin, 'location.generate', { warehouseCode: ALMACEN, zoneCode: 'STO', aisles: ['A', 'B', 'C', 'D', 'E', 'F'], racks: 10, levels: 5, positions: 5 }); // 1,500
  await run(admin, 'location.generate', { warehouseCode: ALMACEN, zoneCode: 'PIK', role: 'pick', aisles: ['P', 'Q'], racks: 20, levels: 5, positions: 2 }); // 400
  const [wh] = await sql<{ id: string }[]>`SELECT id FROM wms.warehouse WHERE code = ${ALMACEN}`;
  const locs = (await sql<{ code: string }[]>`SELECT code FROM wms.location WHERE warehouse_id = ${wh!.id} AND role = 'storage' ORDER BY code`).map((r) => r.code);
  const picks = (await sql<{ code: string }[]>`SELECT code FROM wms.location WHERE warehouse_id = ${wh!.id} AND role = 'pick' ORDER BY code`).map((r) => r.code);
  // Un artículo distinto por unidad de trabajo, para que dos unidades no se
  // estorben (por ejemplo, dos reabastos que toman del mismo origen).
  const SKUS = 400;
  if (N > SKUS || picks.length < N || locs.length < 1300) throw new Error('RF: faltan artículos o ubicaciones para el tamaño de la prueba.');
  // Ubicaciones de almacenaje: 0-399 existencia inicial, 400-799 destino de Mover,
  // 800-1199 destino de Mover tarima, 1200-1299 acomodo sin sugerencia.
  const sku = (k: number) => `R${pad(k % SKUS, 3)}`;
  const s = (k: number) => k % SKUS;
  for (let x = 0; x < SKUS; x++) await run(admin, 'item.create', { sku: sku(x), description: `Artículo RF ${x}`, weightKg: 1 });
  // Existencia inicial: cada artículo en su ubicación de almacenaje.
  for (let x = 0; x < SKUS; x++) {
    await run(admin, 'inventory.adjust', { warehouseCode: ALMACEN, locationCode: locs[x], sku: sku(x), delta: 10_000, category: 'found', reasonCode: 'BENCH' });
  }
  await run(admin, 'partner.create', { kind: 'customer', code: 'CLI-R', name: 'Cliente RF' });
  await run(admin, 'partner.create', { kind: 'carrier', code: 'FLE-R', name: 'Fletes RF' });
  const ops: Actor[] = [];
  for (let o = 1; o <= OPERADORES; o++) {
    const u = await run(admin, 'user.create', {
      username: `rf${pad(o)}`, displayName: `Operador RF ${o}`, password: 'bench-password-123', roles: ['operator'],
      allWarehouses: true, mustChangePassword: false,
    });
    ops.push((await loadUserActor(sql, u.id as string))!);
  }

  // ---------------------------------------------------------------------
  // Los comandos, en el orden de un día
  // ---------------------------------------------------------------------
  const recepciones: string[] = [];
  const lpns: string[] = [];
  const pedidos: string[] = [];
  const cajas: string[] = [];
  const cargas: string[] = [];
  let tareas: { id: string; desde: string; hacia: string | null; sku: string; qty: number }[] = [];
  const tareasDe = async (kind: string, extra: postgres.PendingQuery<postgres.Row[]> | null = null) =>
    sql<{ id: string; desde: string; hacia: string | null; sku: string; qty: number }[]>`
      SELECT t.id, fl.code AS desde, tl.code AS hacia, it.sku, (t.qty - t.done_qty)::float AS qty
      FROM wms.task t LEFT JOIN wms.location fl ON fl.id = t.from_location_id LEFT JOIN wms.location tl ON tl.id = t.to_location_id
      LEFT JOIN wms.item it ON it.id = t.item_id
      WHERE t.warehouse_id = ${wh!.id} AND t.kind = ${kind} AND t.status IN ('open','assigned','in_progress') ${extra ?? sql``}
      ORDER BY t.created_at, t.id`;
  const tarea = (k: number) => {
    const t = tareas[k];
    if (!t) throw new Error(`RF: no hay tarea para la unidad ${k} (solo ${tareas.length}).`);
    return t;
  };

  const pasos: Paso[] = [
    {
      comando: 'receipt.open', pantalla: 'Recibir (abrir)',
      entrada: (k) => ({ warehouseCode: ALMACEN, dockLocationCode: `REC-${pad((k % 10) + 1)}` }),
      despues: (_k, _op, r) => { recepciones.push(r.receiptId as string); },
    },
    {
      // Cada operador recibe en su propia recepción.
      comando: 'receipt.receive_line', pantalla: 'Recibir',
      entrada: (k) => ({ receiptId: recepciones[trabajador(k)], sku: sku(k), qty: 2 }),
    },
    {
      // La pistola pide su siguiente tarea; aquí se suelta enseguida para que la cola no se acabe.
      comando: 'task.next', pantalla: 'Siguiente tarea',
      entrada: () => ({ warehouseCode: ALMACEN, kind: 'putaway' }),
      despues: async (_k, op, r) => {
        const t = r.task as { id: string } | null;
        if (t) await run(op, 'task.release', { taskId: t.id });
      },
    },
    {
      comando: 'putaway.confirm', pantalla: 'Acomodar',
      preparar: async () => { tareas = await tareasDe('putaway'); },
      entrada: (k) => {
        const t = tarea(k);
        return t.hacia ? { taskId: t.id, toLocationCode: t.hacia } : { taskId: t.id, toLocationCode: locs[1200 + (k % 100)], overrideReason: 'Sin sugerencia' };
      },
    },
    {
      comando: 'inventory.move', pantalla: 'Mover',
      entrada: (k) => ({ warehouseCode: ALMACEN, fromLocationCode: locs[s(k)], toLocationCode: locs[400 + s(k)], sku: sku(k), qty: 1 }),
    },
    {
      comando: 'lpn.build', pantalla: 'Armar tarima',
      entrada: (k) => ({ warehouseCode: ALMACEN, locationCode: locs[s(k)], sku: sku(k), qty: 1 }),
      despues: (k, _op, r) => { lpns[k] = r.lpnCode as string; },
    },
    {
      comando: 'lpn.move', pantalla: 'Mover tarima completa',
      entrada: (k) => ({ warehouseCode: ALMACEN, lpnCode: lpns[k], toLocationCode: locs[800 + s(k)] }),
    },
    {
      comando: 'replenish.confirm', pantalla: 'Reabastecer',
      preparar: async () => {
        for (let k = 0; k < N; k++) await run(admin, 'replenish.rule_set', { warehouseCode: ALMACEN, locationCode: picks[k], sku: sku(k), minQty: 5, maxQty: 20 });
        await run(admin, 'replenish.generate', { warehouseCode: ALMACEN });
        tareas = await tareasDe('replenish');
      },
      entrada: (k) => ({ taskId: tarea(k).id, toLocationCode: tarea(k).hacia }),
    },
    {
      comando: 'pick.confirm', pantalla: 'Surtir',
      preparar: async () => {
        for (let k = 0; k < N; k++) {
          const o = await run(admin, 'order.create', {
            warehouseCode: ALMACEN, orderNumber: `RP-${k}`, customerCode: 'CLI-R', shipTo: { name: `Tienda ${k}`, street: 'Av. Uno 1', city: 'CDMX' },
            lines: [{ sku: sku(k), qty: 2 }],
          });
          pedidos.push(o.id as string);
        }
        const wave = await run(admin, 'wave.plan', {
          warehouseCode: ALMACEN, stagingLocationCode: 'PACK-R', pickMethod: 'discrete', maxOrders: N,
          orderNumbers: Array.from({ length: N }, (_, k) => `RP-${k}`),
        });
        await run(admin, 'wave.release', { waveId: wave.waveId });
        tareas = await tareasDe('pick', sql`AND t.group_id = ${wave.waveId as string}`);
      },
      entrada: (k) => { const t = tarea(k); return { taskId: t.id, locationCode: t.desde, sku: t.sku, qty: t.qty }; },
    },
    {
      comando: 'pack.open', pantalla: 'Empacar (abrir caja)',
      preparar: async () => {
        // Si alguna línea quedó en dos tareas, se termina de surtir aquí (sin medir).
        for (const t of await tareasDe('pick')) await run(admin, 'pick.confirm', { taskId: t.id, locationCode: t.desde, sku: t.sku, qty: t.qty });
      },
      entrada: (k) => ({ orderId: pedidos[k], containerCode: `RC-${k}` }),
      despues: (k, _op, r) => { cajas[k] = r.containerId as string; },
    },
    {
      comando: 'pack.add', pantalla: 'Empacar',
      entrada: (k) => ({ containerId: cajas[k], sku: sku(k), qty: 2 }),
    },
    {
      comando: 'pack.close', pantalla: 'Empacar (cerrar caja)',
      entrada: (k) => ({ containerId: cajas[k] }),
    },
    {
      // Un camión por operador (cada uno en su andén); la unidad k sube al camión k mod 50.
      comando: 'load.scan', pantalla: 'Cargar camión',
      preparar: async () => {
        for (let c = 0; c < OPERADORES; c++) {
          const l = await run(admin, 'load.create', {
            warehouseCode: ALMACEN, carrierCode: 'FLE-R', maxWeightKg: 100_000, dockLocationCode: `SHP-${pad(c + 1)}`, stops: [{ name: 'Ruta' }],
          });
          const orders = Array.from({ length: N }, (_, k) => k).filter((k) => k % OPERADORES === c).map((k) => ({ orderNumber: `RP-${k}` }));
          await run(admin, 'load.assign', { loadId: l.loadId, stopSequence: 1, orders });
          await run(admin, 'load.start', { warehouseCode: ALMACEN, loadNumber: l.loadNumber, dockLocationCode: `SHP-${pad(c + 1)}` });
          cargas.push(l.loadId as string);
        }
      },
      entrada: (k) => ({ loadId: cargas[k % OPERADORES], containerCode: `RC-${k}` }),
    },
    {
      // Conteo ciego de una ubicación: se captura lo que hay (sale de los saldos).
      comando: 'count.submit', pantalla: 'Contar',
      preparar: async () => {
        await run(admin, 'count.plan_create', { warehouseCode: ALMACEN, name: 'Conteo RF', by: 'locations', locationCodes: locs.slice(0, N) });
        tareas = await tareasDe('count');
      },
      entrada: async (k) => {
        const t = tarea(k);
        const lines = await sql<{ sku: string; qty: number }[]>`
          SELECT it.sku, sum(b.qty)::float AS qty FROM wms.inventory_balance b JOIN wms.item it ON it.id = b.item_id
          JOIN wms.location l ON l.id = b.location_id
          WHERE l.warehouse_id = ${wh!.id} AND l.code = ${t.desde} AND b.qty > 0 GROUP BY it.sku ORDER BY it.sku`;
        return { taskId: t.id, lines };
      },
    },
  ];

  // ---------------------------------------------------------------------
  // Correr cada comando: contar consultas, calentar, en vacío y 50 a la vez
  // ---------------------------------------------------------------------
  const medidas: MedidaRf[] = [];
  const errores: string[] = [];
  let ejecuciones = 0;
  for (const p of pasos) {
    console.log(`RF: ${p.comando}…`);
    if (p.preparar) await p.preparar();
    /** Corre la unidad k; devuelve los milisegundos que tardó el comando. */
    const unidad = async (k: number, op: Actor, s: Services = services): Promise<number | null> => {
      const input = await p.entrada(k, op);
      ejecuciones += 1;
      try {
        const t0 = performance.now();
        const r = await run(op, p.comando, input, s);
        const t = performance.now() - t0;
        if (p.despues) await p.despues(k, op, r);
        return t;
      } catch (err) {
        if (errores.length < 20) errores.push(`${p.comando} (unidad ${k}): ${(err as Error).message}`);
        return null;
      }
    };
    // 1) Consultas e idas y vueltas (con la conexión que cuenta).
    let sumaConsultas = 0;
    let sumaIdas = 0;
    for (let k = 0; k < CONTAR; k++) {
      consultas = 0;
      idas = 0;
      ver = k === 1 && (process.env.BENCH_RF_VER ?? '').split(',').includes(p.comando);
      if (ver) console.log(`--- ${p.comando}`);
      await unidad(k, ops[0]!, servConteo);
      ver = false;
      if (k === 0) continue; // la primera solo prepara
      sumaConsultas += consultas;
      sumaIdas += idas;
    }
    // 2) Calentar y 3) en vacío: un operador, uno tras otro.
    const vacio: number[] = [];
    for (let k = CONTAR; k < INICIO_CARGA; k++) {
      const t = await unidad(k, ops[0]!);
      if (t != null && k >= CONTAR + CALENTAR) vacio.push(t);
    }
    // 4) 50 a la vez: el operador w hace las unidades w, w+50, w+100… La
    //    primera de cada operador calienta su conexión y no se cuenta.
    const carga: number[] = [];
    const cpu0 = process.cpuUsage();
    const reloj0 = performance.now();
    await Promise.all(ops.map(async (op, w) => {
      for (let k = INICIO_CARGA + w; k < N; k += OPERADORES) {
        const t = await unidad(k, op);
        if (t != null && k >= INICIO_CARGA + OPERADORES) carga.push(t);
      }
    }));
    // Qué tanto del tiempo estuvo ocupado el proceso de Node (100% = un núcleo completo).
    const cpu = process.cpuUsage(cpu0);
    const nodeCpu = Math.round(((cpu.user + cpu.system) / 1000 / (performance.now() - reloj0)) * 100);
    const presupuesto = presupuestoDe(p.comando);
    const m: MedidaRf = {
      comando: p.comando, pantalla: p.pantalla,
      consultas: Math.round(sumaConsultas / (CONTAR - 1)), idas: Math.round(sumaIdas / (CONTAR - 1)),
      vacio: { p50: pct(vacio, 0.5), p95: pct(vacio, 0.95), n: vacio.length },
      carga: { p50: pct(carga, 0.5), p95: pct(carga, 0.95), n: carga.length },
      presupuesto, cumple: false, nodeCpu,
    };
    m.cumple = m.vacio.n > 0 && m.carga.n > 0 && m.vacio.p50 <= presupuesto.vacioP50 && m.vacio.p95 <= presupuesto.vacioP95
      && m.carga.p50 <= presupuesto.cargaP50 && m.carga.p95 <= presupuesto.cargaP95;
    medidas.push(m);
  }
  await sqlConteo.end();
  net.Socket.prototype.emit = emitOriginal;

  // ---------------------------------------------------------------------
  // Corrección: sin errores y con el libro cuadrado (estas filas sí bloquean)
  // ---------------------------------------------------------------------
  const [diff] = await sql<{ n: number }[]>`
    WITH ledger AS (SELECT location_id, item_id, sum(q) AS q FROM (
      SELECT to_location_id AS location_id, item_id, qty AS q FROM wms.inventory_movement WHERE to_location_id IS NOT NULL
      UNION ALL SELECT from_location_id, item_id, -qty FROM wms.inventory_movement WHERE from_location_id IS NOT NULL) x GROUP BY 1, 2),
    bal AS (SELECT location_id, item_id, sum(qty) AS q FROM wms.inventory_balance GROUP BY 1, 2)
    SELECT count(*)::int AS n FROM ledger l FULL JOIN bal b USING (location_id, item_id) WHERE coalesce(l.q, 0) <> coalesce(b.q, 0)`;
  const [neg] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.inventory_balance WHERE qty < 0`;

  const resultados: FilaBench[] = [];
  resultados.push({
    prueba: `Comandos de la pistola RF (${pasos.length} comandos, ${ejecuciones.toLocaleString('es-MX')} ejecuciones)`,
    medida: errores.length ? `${errores.length} con error: ${errores[0]}` : 'todos terminaron bien',
    criterio: 'sin errores', ok: errores.length === 0,
  });
  resultados.push({
    prueba: 'Libro de inventario después de los comandos RF', medida: `${diff!.n} diferencias, ${neg!.n} saldos negativos`,
    criterio: 'saldos = suma de movimientos, sin negativos', ok: diff!.n === 0 && neg!.n === 0,
  });
  for (const m of medidas) {
    resultados.push({
      prueba: `RF ${m.pantalla} (${m.comando})`,
      medida: `vacío p50 ${ms(m.vacio.p50)} / p95 ${ms(m.vacio.p95)} ms; 50 a la vez p50 ${ms(m.carga.p50)} / p95 ${ms(m.carga.p95)} ms`,
      criterio: `vacío p50 ≤ ${m.presupuesto.vacioP50}, p95 ≤ ${m.presupuesto.vacioP95}; 50 a la vez p50 ≤ ${m.presupuesto.cargaP50}, p95 ≤ ${m.presupuesto.cargaP95}`,
      ok: m.cumple, informativa: informativa,
    });
  }

  // Tabla para el manual técnico (y archivo JSON si se pide, para comparar antes y después).
  const cpu = os.cpus();
  const maquina = `${cpu.length} CPU (${cpu[0]?.model.trim() ?? 'desconocido'}), ${Math.round(os.totalmem() / 2 ** 30)} GB, ${os.platform()} ${os.release()}`;
  const detalles = [
    `Latencia por comando de la pistola RF, ${new Date().toISOString().slice(0, 10)}, ${maquina}.`,
    `Muestras por comando: ${VACIO} en vacío y ${CARGA - OPERADORES} con ${OPERADORES} operadores a la vez (más ${CALENTAR} y ${OPERADORES} de calentamiento). Tiempos en ms.`,
    '',
    '| Pantalla | Comando | Consultas | Idas y vueltas | Vacío p50 | Vacío p95 | 50 a la vez p50 | 50 a la vez p95 | CPU de Node | Cumple |',
    '|---|---|---|---|---|---|---|---|---|---|',
    ...medidas.map((m) => `| ${m.pantalla} | ${m.comando} | ${m.consultas} | ${m.idas} | ${ms(m.vacio.p50)} | ${ms(m.vacio.p95)} | ${ms(m.carga.p50)} | ${ms(m.carga.p95)} | ${m.nodeCpu}% | ${m.cumple ? 'sí' : 'no'} |`),
  ];
  if (errores.length) detalles.push('', 'Errores (primeros 20):', ...errores.map((e) => `- ${e}`));
  if (process.env.BENCH_RF_SALIDA) writeFileSync(process.env.BENCH_RF_SALIDA, JSON.stringify({ fecha: new Date().toISOString(), maquina, medidas }, null, 2));
  return { resultados, detalles };
}
