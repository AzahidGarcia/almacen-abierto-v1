// Medición del prototipo: ¿ayuda escribir "mover" en Rust?
//
//   cd apps/server && pnpm exec tsx ../../native/bench/medir.ts
//
// Compara, con los mismos datos y los mismos movimientos (los del bench del
// servidor), estas variantes:
//   bus            el comando de siempre en TypeScript
//   cliente TS     camino rápido en TypeScript, 2 viajes a la base
//   función (Node) una llamada a wms_proto.mover(), 1 viaje
//   cliente Rust   el mismo camino rápido escrito en Rust, 2 viajes
//   función (Rust) Rust llamando wms_proto.mover(), 1 viaje
// Mide viajes a la base por movimiento (con un proxy TCP que cuenta idas y
// vueltas), movimientos por segundo, mediana y p95, y CPU por movimiento del
// cliente (Node o Rust) y de los procesos de Postgres que lo atendieron.
//
// Variables: MEDIR_TOTAL (5000), MEDIR_CONCURRENCIA ("1,50"), MEDIR_REPETICIONES (3),
// MEDIR_PEDIDOS (400), MEDIR_SURTIDO (0 para no medir la asignación),
// BENCH_DATABASE_NAME (almacen_bench_rust), TEST_ADMIN_DATABASE_URL.
// Necesita el binario de Rust compilado (cd native/rust && cargo build --release);
// si no está, mide solo las variantes de Node.
import './entorno.js';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createConnection, createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSql, type Sql } from '../../apps/server/src/db/client.js';
import { createServices } from '../../apps/server/src/modules/index.js';
import { parseInput } from '../../apps/server/src/core/bus.js';
import {
  abrir, ADMIN_URL, appUrl, BASE_DB, borrarBase, copiarBase, cpuPostgres, movimientos, pct, pool, prepararBase, type Move,
} from './comun.js';
import { moverBus, moverCliente, moverFuncion, type Salida } from './variantes.js';
import { RustServe } from './rust.js';

const TOTAL = Number(process.env.MEDIR_TOTAL ?? 5000);
/** Una o varias concurrencias separadas por coma: 1 = un solo operador (latencia pura), 50 = el bench del servidor. */
const CONCS = (process.env.MEDIR_CONCURRENCIA ?? '1,50').split(',').map(Number);
const PEDIDOS = Number(process.env.MEDIR_PEDIDOS ?? 400);
const REPS = Number(process.env.MEDIR_REPETICIONES ?? 3);
const CALENTAR = 300;
const RUST_BIN = fileURLToPath(new URL('../rust/target/release/mover-rs', import.meta.url));
const hayRust = existsSync(RUST_BIN);
const DB = `${BASE_DB}_m`;

type Abierto = Awaited<ReturnType<typeof abrir>>;
type MoverNode = (a: Abierto, m: Move) => Promise<Salida>;
interface Variante { nombre: string; node?: MoverNode; rust?: 'cliente' | 'funcion' }
const variantes: Variante[] = [
  { nombre: 'bus (actual)', node: (a, m) => moverBus(a.services, a.actor, m) },
  { nombre: 'cliente TS, 2 viajes', node: (a, m) => moverCliente(a.sql, a.services, a.actor, m) },
  { nombre: 'función PL/pgSQL desde Node', node: (a, m) => moverFuncion(a.sql, a.services, a.actor, m) },
  ...(hayRust ? [
    { nombre: 'cliente Rust, 2 viajes', rust: 'cliente' as const },
    { nombre: 'función PL/pgSQL desde Rust', rust: 'funcion' as const },
  ] : []),
];

console.log(`Preparando base plantilla (${BASE_DB})…`);
const base = await prepararBase();
const lista = movimientos(base.locs, CALENTAR + TOTAL);

// ---------------------------------------------------------------------
// 1) Viajes a la base por movimiento, con un proxy TCP que cuenta cuántas
//    veces el cliente vuelve a escribir después de recibir respuesta.
// ---------------------------------------------------------------------
async function conProxy<T>(fn: (url: string, viajes: () => number) => Promise<T>): Promise<T> {
  const destino = new URL(ADMIN_URL);
  let viajes = 0;
  const server = createServer((cliente) => {
    let ultimo: 'cliente' | 'servidor' = 'servidor';
    const pg = createConnection({ host: destino.hostname, port: Number(destino.port || 5432) });
    cliente.on('data', (d) => { if (ultimo === 'servidor') viajes++; ultimo = 'cliente'; pg.write(d); });
    pg.on('data', (d) => { ultimo = 'servidor'; cliente.write(d); });
    cliente.on('close', () => pg.destroy());
    pg.on('close', () => cliente.destroy());
    cliente.on('error', () => {}); pg.on('error', () => {});
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const u = new URL(appUrl(DB));
  u.hostname = '127.0.0.1';
  u.port = String((server.address() as AddressInfo).port);
  try {
    return await fn(u.toString(), () => viajes);
  } finally {
    server.close();
  }
}

async function viajesPorMovimiento(v: Variante): Promise<number> {
  await copiarBase(DB);
  const N = 100;
  const r = await conProxy(async (url, viajes) => {
    if (v.node) {
      // Una sola conexión, y pasa por el proxy (abrir() solo sirve para leer el actor).
      const a = await abrir(DB, 1);
      await a.sql.end();
      const sql = createSql(url);
      const abierto = { sql, services: createServices(sql), actor: a.actor };
      for (const m of lista.slice(0, 10)) await v.node(abierto, m); // calienta conexión y consultas preparadas
      const antes = viajes();
      for (const m of lista.slice(10, 10 + N)) await v.node(abierto, m);
      const n = viajes() - antes;
      await sql.end();
      return n;
    }
    const a = await abrir(DB, 1);
    const rust = new RustServe(RUST_BIN, url);
    for (const m of lista.slice(0, 10)) await rust.mover(a.services, a.actor, m, v.rust!);
    const antes = viajes();
    for (const m of lista.slice(10, 10 + N)) await rust.mover(a.services, a.actor, m, v.rust!);
    const n = viajes() - antes;
    await rust.cerrar();
    await a.sql.end();
    return n;
  });
  await borrarBase(DB);
  return r / N;
}

// ---------------------------------------------------------------------
// 2) Carga: TOTAL movimientos con "conc" a la vez.
// ---------------------------------------------------------------------
interface Medida { porSegundo: number; mediana: number; p95: number; cpuCliente: number; cpuPostgres: number; normales: number; cuadra: boolean }

async function cuadra(sql: Sql): Promise<boolean> {
  return sql.begin(async (tx) => {
    await tx`SELECT set_config('wms.org_id', ${base.orgId}, true)`;
    const [r] = await tx<{ diff: number; neg: number }[]>`
      WITH ledger AS (SELECT location_id, item_id, sum(q) AS q FROM (
        SELECT to_location_id AS location_id, item_id, qty AS q FROM wms.inventory_movement WHERE to_location_id IS NOT NULL
        UNION ALL SELECT from_location_id, item_id, -qty FROM wms.inventory_movement WHERE from_location_id IS NOT NULL) x GROUP BY 1, 2),
      bal AS (SELECT location_id, item_id, sum(qty) AS q FROM wms.inventory_balance GROUP BY 1, 2)
      SELECT (SELECT count(*)::int FROM ledger l FULL JOIN bal b USING (location_id, item_id) WHERE coalesce(l.q, 0) <> coalesce(b.q, 0)) AS diff,
             (SELECT count(*)::int FROM wms.inventory_balance WHERE qty < 0) AS neg`;
    return r!.diff === 0 && r!.neg === 0;
  });
}

async function cargaNode(mover: MoverNode, conc: number): Promise<Medida> {
  const a = await abrir(DB, conc + 10);
  await pool(lista.slice(0, CALENTAR), conc, async (m) => { await mover(a, m); });
  const lat: number[] = [];
  let normales = 0;
  const pg0 = cpuPostgres(DB);
  const yo0 = process.cpuUsage();
  const t0 = performance.now();
  await pool(lista.slice(CALENTAR), conc, async (m) => {
    const t = performance.now();
    const out = await mover(a, m);
    lat.push(performance.now() - t);
    if (!out.rapido) normales++;
  });
  const seg = (performance.now() - t0) / 1000;
  const yo = process.cpuUsage(yo0);
  const pg = cpuPostgres(DB) - pg0;
  const ok = await cuadra(a.sql);
  await a.sql.end();
  return { porSegundo: TOTAL / seg, mediana: pct(lat, 0.5), p95: pct(lat, 0.95), cpuCliente: (yo.user + yo.system) / 1000 / TOTAL, cpuPostgres: pg / TOTAL, normales, cuadra: ok };
}

async function cargaRust(modo: 'cliente' | 'funcion', conc: number): Promise<Medida> {
  // La entrada va ya validada por el esquema del comando, como la deja el bus.
  const a = await abrir(DB, 2);
  const def = a.services.registry.getCommand('inventory.move')!.definition;
  const dir = mkdtempSync(join(tmpdir(), 'mover-rs-'));
  const archivo = join(dir, 'movimientos.json');
  writeFileSync(archivo, JSON.stringify(lista.map((m) => parseInput(def.input, m))));
  const out = JSON.parse(execFileSync(RUST_BIN, ['bench', appUrl(DB), modo, archivo, String(conc), String(CALENTAR), base.orgId, base.adminUserId],
    { encoding: 'utf8', maxBuffer: 1 << 24 })) as { total: number; caminoNormal: number; segundos: number; mediana: number; p95: number; cpuClienteMs: number; cpuPostgresMs: number };
  const ok = await cuadra(a.sql);
  await a.sql.end();
  return { porSegundo: out.total / out.segundos, mediana: out.mediana, p95: out.p95, cpuCliente: out.cpuClienteMs / out.total, cpuPostgres: out.cpuPostgresMs / out.total, normales: out.caminoNormal, cuadra: ok };
}

// Viajes por movimiento (una sola vez por variante; no depende de la carga).
const viajes = new Map<string, number>();
for (const v of variantes) {
  viajes.set(v.nombre, await viajesPorMovimiento(v));
  console.log(`  ${v.nombre}: ${viajes.get(v.nombre)!.toFixed(1)} viajes por movimiento`);
}

// Repeticiones intercaladas (A B C, A B C...) para que el ruido de la máquina
// (otros procesos) se reparta entre todas las variantes.
const med = (xs: number[]) => pct(xs, 0.5);
let todoCuadra = true;
for (const conc of CONCS) {
  const medidas = new Map<string, Medida[]>();
  for (let r = 0; r < REPS; r++) {
    for (const v of variantes) {
      await copiarBase(DB);
      const m = v.node ? await cargaNode(v.node, conc) : await cargaRust(v.rust!, conc);
      await borrarBase(DB);
      medidas.set(v.nombre, [...(medidas.get(v.nombre) ?? []), m]);
      todoCuadra &&= m.cuadra;
      console.log(`  ${conc} a la vez, rep ${r + 1}, ${v.nombre}: ${m.porSegundo.toFixed(0)}/s, mediana ${m.mediana.toFixed(1)} ms, CPU cliente ${m.cpuCliente.toFixed(2)} ms, Postgres ${m.cpuPostgres.toFixed(2)} ms${m.cuadra ? '' : ' NO CUADRA'}`);
    }
  }
  console.log(`\n${TOTAL.toLocaleString('es-MX')} movimientos, ${conc} a la vez, mediana de ${REPS} repeticiones. CPU en ms por movimiento.\n`);
  console.log('| Variante | Viajes por movimiento | Movimientos/s | Mediana ms | p95 ms | CPU cliente | CPU Postgres | CPU total | Al camino normal | Saldos cuadran |');
  console.log('|---|---|---|---|---|---|---|---|---|---|');
  for (const v of variantes) {
    const ms = medidas.get(v.nombre)!;
    const c = med(ms.map((m) => m.cpuCliente));
    const p = med(ms.map((m) => m.cpuPostgres));
    const normales = v.nombre.startsWith('bus') ? '—' : String(ms.reduce((s, m) => s + m.normales, 0));
    console.log(`| ${v.nombre} | ${viajes.get(v.nombre)!.toFixed(1)} | ${med(ms.map((m) => m.porSegundo)).toFixed(0)} | ${med(ms.map((m) => m.mediana)).toFixed(1)} | ${med(ms.map((m) => m.p95)).toFixed(1)} | ${c.toFixed(2)} | ${p.toFixed(2)} | ${(c + p).toFixed(2)} | ${normales} | ${ms.every((m) => m.cuadra) ? 'sí' : 'NO'} |`);
  }
  console.log('');
}

// ---------------------------------------------------------------------
// 3) Asignación de surtido (allocateOrder, modules/outbound-core.ts), sin
//    portar: ¿la limitan los viajes a la base o el CPU de Node?
//    Se mide wave.release de PEDIDOS pedidos de 5 líneas (el bench del servidor).
// ---------------------------------------------------------------------
async function prepararOla(): Promise<string> {
  await copiarBase(DB);
  const a = await abrir(DB, 4);
  const run = async (name: string, input: unknown) => {
    const out = await a.services.bus.execute(a.actor, name, input);
    if (out.status !== 'done') throw new Error(`${name} quedó ${out.status}`);
    return out.result as Record<string, unknown>;
  };
  for (let p = 0; p < PEDIDOS; p++) {
    await run('order.create', { warehouseCode: 'B1', orderNumber: `P${p}`, lines: Array.from({ length: 5 }, (_, l) => ({ sku: `S${(p * 5 + l) % 200}`, qty: 2 })) });
  }
  const wave = await run('wave.plan', { warehouseCode: 'B1', stagingLocationCode: 'PACK', orderNumbers: Array.from({ length: PEDIDOS }, (_, p) => `P${p}`), maxOrders: PEDIDOS });
  await a.sql.end();
  return wave.waveId as string;
}

if (process.env.MEDIR_SURTIDO !== '0') {
  const lineas = PEDIDOS * 5;
  // a) Tiempo y CPU, sin proxy.
  const waveId = await prepararOla();
  const a = await abrir(DB, 4);
  const pg0 = cpuPostgres(DB);
  const yo0 = process.cpuUsage();
  const t0 = performance.now();
  const out = await a.services.bus.execute(a.actor, 'wave.release', { waveId });
  const seg = (performance.now() - t0) / 1000;
  const yo = process.cpuUsage(yo0);
  const pg = cpuPostgres(DB) - pg0;
  if (out.status !== 'done') throw new Error('wave.release no terminó');
  await a.sql.end();
  await borrarBase(DB);
  // b) Viajes, con el proxy y una sola conexión.
  const wave2 = await prepararOla();
  const trips = await conProxy(async (url, viajes) => {
    const b = await abrir(DB, 1);
    await b.sql.end();
    const sql = createSql(url);
    const services = createServices(sql);
    const antes = viajes();
    await services.bus.execute(b.actor, 'wave.release', { waveId: wave2 });
    const n = viajes() - antes;
    await sql.end();
    return n;
  });
  await borrarBase(DB);
  const cpuNode = (yo.user + yo.system) / 1000;
  console.log(`Asignación (wave.release de ${PEDIDOS} pedidos, ${lineas} líneas):`);
  console.log('| Medida | Total | Por línea |\n|---|---|---|');
  console.log(`| Tiempo | ${seg.toFixed(2)} s | ${(seg * 1000 / lineas).toFixed(2)} ms |`);
  console.log(`| Viajes a la base | ${trips} | ${(trips / lineas).toFixed(1)} |`);
  console.log(`| CPU de Node | ${cpuNode.toFixed(0)} ms | ${(cpuNode / lineas).toFixed(2)} ms |`);
  console.log(`| CPU de Postgres | ${pg.toFixed(0)} ms | ${(pg / lineas).toFixed(2)} ms |`);
  console.log(`| Tiempo sin CPU (esperas de red y de la base) | ${(seg * 1000 - cpuNode - pg).toFixed(0)} ms | ${((seg * 1000 - cpuNode - pg) / lineas).toFixed(2)} ms |`);
}
process.exitCode = todoCuadra ? 0 : 1;
