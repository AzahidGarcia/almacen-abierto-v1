// Pruebas de rendimiento del plan, con números que se pueden repetir.
//
//   pnpm --filter @almacen/server bench            (tamaños completos del plan)
//   BENCH_SCALE=0.1 pnpm --filter @almacen/server bench   (versión corta para el CI)
//
// Usa una base desechable (BENCH_DATABASE_NAME, por defecto almacen_bench) que
// se crea desde cero. Mide:
//  1. 10,000 movimientos simultáneos: los saldos deben cuadrar con el libro.
//  2. Tiempo de respuesta de un comando de RF (mediana y percentil 95).
//  3. Una ola de 2,000 líneas: cuánto tarda en planearse y liberarse.
//  4. 50,000 artículos con 3% de errores: reporte de errores antes de escribir.
//  5. 100,000 filas de saldos iniciales validadas en ensayo.
//  6. Cada comando de la pistola RF (recibir, acomodar, surtir, empacar,
//     cargar, contar, mover…): p50 y p95 en vacío y con 50 operadores a la
//     vez, con su presupuesto en src/cli/presupuestos-rf.json (src/cli/bench-rf.ts).
// Sale con código 1 si algún criterio no se cumple.
//
// Solo la parte 6 (más rápido para medir antes y después de optimizar):
//   pnpm bench -- --rf
// Con BENCH_RF_SALIDA=archivo.json guarda las medidas de la parte 6.
// Con BENCH_CAMINO_RAPIDO=0 apaga el camino rápido de mover (para comparar).
//
// Escenarios por escala de operación (src/cli/bench-escalas.ts):
//   pnpm bench -- --escenario tienda     tienda de conveniencia, un celular
//   pnpm bench -- --escenario plaza      plaza comercial, 50 inquilinos, 20 a la vez
//   pnpm bench -- --escenario almacen    CEDIS, 50,000 artículos, 50 operadores
// Con BENCH_SCALE menor a 1 usan el tamaño reducido de las pruebas.
// Los ajustes de preparación cuentan como acciones destructivas: el script de
// package.json sube SECURITY_DESTRUCTIVE_MAX solo para esta corrida.
import { parseArgs } from 'node:util';
import postgres from 'postgres';
import { createSql } from '../db/client.js';
import { migrate } from '../db/migrate.js';
import { createServices } from '../modules/index.js';
import { bootstrapOrganization } from '../modules/security.js';
import { loadUserActor } from '../security/actors.js';
import { runOneJob } from '../worker.js';
import { benchEscenario } from './bench-escalas.js';
import { benchRf } from './bench-rf.js';
import type { Escala } from '../demo/escalas.js';

const SCALE = Number(process.env.BENCH_SCALE ?? 1);
const { values: args } = parseArgs({ options: { escenario: { type: 'string' }, rf: { type: 'boolean' } }, strict: false });
const SOLO_RF = args.rf === true;
const ESCENARIO = (args.escenario ?? process.env.BENCH_ESCENARIO) as Escala | undefined;
if (ESCENARIO && !['tienda', 'plaza', 'almacen'].includes(ESCENARIO)) throw new Error('--escenario debe ser tienda, plaza o almacen');
const n = (x: number) => Math.max(10, Math.round(x * SCALE));
const ADMIN_URL = process.env.TEST_ADMIN_DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/postgres';
const DB = process.env.BENCH_DATABASE_NAME ?? 'almacen_bench';

const results: { prueba: string; medida: string; criterio: string; ok: boolean; informativa?: boolean }[] = [];
// Con BENCH_LATENCIA_INFORMATIVA=1 las filas de latencia de RF se miden y se publican,
// pero no hace fallar la corrida. Se usa en el CI porque el servidor gratuito de
// GitHub es mucho más lento que un servidor real; la meta de 100 ms se mide en un
// equipo como el de producción (ver docs/manuales/tecnico/estandar.md, Rendimiento).
const LATENCIA_INFORMATIVA = process.env.BENCH_LATENCIA_INFORMATIVA === '1';
const seconds = (t0: number) => (performance.now() - t0) / 1000;
const pct = (arr: number[], p: number) => [...arr].sort((a, b) => a - b)[Math.min(arr.length - 1, Math.floor(arr.length * p))]!;

/** Corre funciones con un límite de concurrencia. */
async function pool<T>(items: T[], limit: number, fn: (x: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: limit }, async () => { while (i < items.length) await fn(items[i++]!); }));
}

const admin = postgres(ADMIN_URL, { onnotice: () => {} });
await admin.unsafe(`DROP DATABASE IF EXISTS ${DB} WITH (FORCE)`);
await admin.unsafe(`CREATE DATABASE ${DB}`);
const [role] = await admin`SELECT 1 FROM pg_roles WHERE rolname = 'wms_app'`;
if (!role) await admin.unsafe(`CREATE ROLE wms_app LOGIN PASSWORD 'wms_app'`);
await admin.end();
const url = (user: string, pass: string) => { const u = new URL(ADMIN_URL); u.username = user; u.password = pass; u.pathname = `/${DB}`; return u.toString(); };
const owner = createSql(url(new URL(ADMIN_URL).username, decodeURIComponent(new URL(ADMIN_URL).password)));
await migrate(owner, () => {});
process.env.DATABASE_POOL_SIZE ??= '60'; // 50 comandos a la vez
const appUrl = url('wms_app', 'wms_app');
const sql = createSql(appUrl);
const services = createServices(sql);
const { adminUserId } = await bootstrapOrganization(owner, { orgCode: 'BENCH', orgName: 'Rendimiento', adminUsername: 'admin', adminPassword: 'bench-password-123', adminName: 'Admin' });
const actor = (await loadUserActor(sql, adminUserId))!;
const run = async (name: string, input: unknown) => {
  const out = await services.bus.execute(actor, name, input);
  if (out.status !== 'done') throw new Error(`${name} quedó ${out.status}`);
  return out.result as Record<string, unknown>;
};
const drain = async () => { while (await runOneJob(services)) { /* trabajos pendientes */ } };
// Umbrales altos para que los ajustes de prueba no pidan aprobación.
await run('setting.set', { key: 'inventory.adjust_approval_threshold_units', scopeKind: 'org', value: 1_000_000 });
// La carga inicial del bench son ajustes enormes: se suben también los umbrales por valor y de nivel 2.
for (const key of ['inventory.adjust_approval_threshold_value', 'inventory.high_approval_threshold_units', 'inventory.high_approval_threshold_value']) {
  await run('setting.set', { key, scopeKind: 'org', value: 1_000_000_000 });
}

// Con BENCH_CAMINO_RAPIDO=0 se apaga el camino rápido de inventory.move
// (migración 200) para comparar antes y después en la misma máquina.
if (process.env.BENCH_CAMINO_RAPIDO === '0') await run('setting.set', { key: 'inventory.move_fast_path', scopeKind: 'org', value: false });

let detalles: string[] = [];
if (ESCENARIO) {
  // Un escenario por escala; el núcleo (abajo) es la prueba original.
  const tam = SCALE < 1 ? 'ci' : 'completo';
  console.log(`Escenario ${ESCENARIO} (${tam}). Preparando…`);
  const out = await benchEscenario(ESCENARIO, tam, services, sql, actor);
  results.push(...out.resultados);
  detalles = out.detalles;
} else if (!SOLO_RF) {
  console.log(`Escala ${SCALE}. Preparando almacén…`);
  await run('warehouse.create', { code: 'B1', name: 'Bench' });
  await run('zone.create', { warehouseCode: 'B1', code: 'STO', name: 'Almacenaje', kind: 'storage' });
  await run('zone.create', { warehouseCode: 'B1', code: 'SHIP', name: 'Embarque', kind: 'staging' });
  await run('location.create', { warehouseCode: 'B1', zoneCode: 'SHIP', code: 'PACK', role: 'staging' });
  await run('location.generate', { warehouseCode: 'B1', zoneCode: 'STO', aisles: ['A', 'B', 'C', 'D'], racks: 10, levels: 5, positions: 5 }); // 1,000 ubicaciones
  const locs = (await sql<{ code: string }[]>`SELECT code FROM wms.location WHERE role = 'storage' ORDER BY code`).map((r) => r.code);
  const SKUS = 200;
  for (let s = 0; s < SKUS; s++) await run('item.create', { sku: `S${s}`, description: `Artículo ${s}` });
  for (let s = 0; s < SKUS; s++) await run('inventory.adjust', { warehouseCode: 'B1', locationCode: locs[s % locs.length], sku: `S${s}`, delta: 100_000, category: 'found', reasonCode: 'BENCH' });

  // 1 y 2: movimientos simultáneos y latencia.
  {
    const total = n(10_000);
    const lat: number[] = [];
    const t0 = performance.now();
    await pool([...Array(total).keys()], 50, async (k) => {
      const s = k % SKUS;
      const from = locs[s % locs.length]!;
      const to = locs[(s + 1 + (k % 7)) % locs.length]!;
      const t = performance.now();
      await run('inventory.move', { warehouseCode: 'B1', fromLocationCode: from, toLocationCode: to, sku: `S${s}`, qty: 1 });
      lat.push(performance.now() - t);
    });
    const secs = seconds(t0);
    const [diff] = await sql<{ n: number }[]>`
      WITH ledger AS (SELECT location_id, item_id, sum(q) AS q FROM (
        SELECT to_location_id AS location_id, item_id, qty AS q FROM wms.inventory_movement WHERE to_location_id IS NOT NULL
        UNION ALL SELECT from_location_id, item_id, -qty FROM wms.inventory_movement WHERE from_location_id IS NOT NULL) x GROUP BY 1, 2),
      bal AS (SELECT location_id, item_id, sum(qty) AS q FROM wms.inventory_balance GROUP BY 1, 2)
      SELECT count(*)::int AS n FROM ledger l FULL JOIN bal b USING (location_id, item_id) WHERE coalesce(l.q, 0) <> coalesce(b.q, 0)`;
    const [neg] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.inventory_balance WHERE qty < 0`;
    results.push({ prueba: `${total.toLocaleString('es-MX')} movimientos simultáneos (50 a la vez)`, medida: `${secs.toFixed(1)} s, ${Math.round(total / secs)} por segundo`, criterio: 'saldos = suma de movimientos, sin negativos', ok: diff!.n === 0 && neg!.n === 0 });
    results.push({ prueba: 'Respuesta de un comando de RF (inventory.move)', medida: `mediana ${pct(lat, 0.5).toFixed(0)} ms, p95 ${pct(lat, 0.95).toFixed(0)} ms`, criterio: 'mediana < 100 ms con 50 a la vez', ok: pct(lat, 0.5) < 100, informativa: LATENCIA_INFORMATIVA });
  }

  // 3: ola de 2,000 líneas (400 pedidos de 5 líneas).
  {
    const pedidos = n(400);
    for (let p = 0; p < pedidos; p++) {
      await run('order.create', { warehouseCode: 'B1', orderNumber: `P${p}`, lines: Array.from({ length: 5 }, (_, l) => ({ sku: `S${(p * 5 + l) % SKUS}`, qty: 2 })) });
    }
    const t0 = performance.now();
    const wave = await run('wave.plan', { warehouseCode: 'B1', stagingLocationCode: 'PACK', orderNumbers: Array.from({ length: pedidos }, (_, p) => `P${p}`), maxOrders: pedidos });
    const rel = await run('wave.release', { waveId: wave.waveId });
    const secs = seconds(t0);
    const shortages = (rel.ordersWithShortage as unknown[]).length;
    results.push({ prueba: `Ola de ${(pedidos * 5).toLocaleString('es-MX')} líneas (planear y liberar)`, medida: `${secs.toFixed(1)} s, ${shortages} pedidos con faltante`, criterio: 'menos de 30 s y sin faltantes', ok: secs < 30 && shortages === 0 });
  }

  // 4: 50,000 artículos con 3% de errores, validados en ensayo.
  {
    const total = n(50_000);
    const inputs = Array.from({ length: total }, (_, k) => (k % 100 < 3 ? { sku: `N${k}`, description: '' } : { sku: `N${k}`, description: `Nuevo ${k}` }));
    const t0 = performance.now();
    const b = await run('import.create', { command: 'item.create', fileName: 'articulos.csv', inputs });
    await drain();
    const secs = seconds(t0);
    const [r] = await sql<{ valid_rows: number; invalid_rows: number }[]>`SELECT valid_rows, invalid_rows FROM wms.import_batch WHERE id = ${b.batchId as string}`;
    const [written] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.item WHERE sku LIKE 'N%'`;
    const expected = inputs.filter((x) => !x.description).length;
    results.push({ prueba: `${total.toLocaleString('es-MX')} artículos con 3% de errores (ensayo)`, medida: `${secs.toFixed(1)} s, ${r!.invalid_rows} errores reportados`, criterio: 'reporta cada error y no escribe nada', ok: r!.invalid_rows === expected && written!.n === 0 });
  }

  // 5: 100,000 filas de saldos iniciales en ensayo.
  {
    const total = n(100_000);
    const inputs = Array.from({ length: total }, (_, k) => ({ warehouseCode: 'B1', locationCode: locs[k % locs.length]!, sku: `S${k % SKUS}`, qty: 1 + (k % 9) }));
    const t0 = performance.now();
    const b = await run('import.create', { command: 'inventory.load', fileName: 'saldos.csv', inputs });
    await drain();
    const secs = seconds(t0);
    const [r] = await sql<{ valid_rows: number }[]>`SELECT valid_rows FROM wms.import_batch WHERE id = ${b.batchId as string}`;
    results.push({ prueba: `${total.toLocaleString('es-MX')} filas de saldos iniciales (ensayo)`, medida: `${secs.toFixed(1)} s (${Math.round(total / secs)} filas por segundo)`, criterio: 'todas validadas en menos de 10 minutos', ok: r!.valid_rows === total && secs < 600 });
  }
}

// 6: cada comando de la pistola RF (en su propio almacén, R1).
if (!ESCENARIO) {
  const rf = await benchRf({ services, sql, admin: actor, url: appUrl, escala: SCALE, informativa: LATENCIA_INFORMATIVA });
  results.push(...rf.resultados);
  detalles = rf.detalles;
}

console.log('\n| Prueba | Resultado | Criterio | Cumple |\n|---|---|---|---|');
for (const x of results) console.log(`| ${x.prueba} | ${x.medida} | ${x.criterio} | ${x.ok ? 'sí' : x.informativa ? 'NO (informativa)' : 'NO'} |`);
if (detalles.length) console.log(`\n${detalles.join('\n')}`);
await sql.end();
await owner.end();
// Las filas informativas no cuentan para el resultado de la corrida.
process.exitCode = results.every((x) => x.ok || x.informativa) ? 0 : 1;
