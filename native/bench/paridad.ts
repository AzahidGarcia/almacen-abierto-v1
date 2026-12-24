// Prueba de paridad del prototipo: para los mismos datos y los mismos
// movimientos, cada variante rápida debe dejar la base IGUAL que el comando
// normal en TypeScript (saldos, libro de movimientos, bitácora, eventos y
// fallas registradas), y devolver los mismos resultados y errores.
//
//   cd apps/server && pnpm exec tsx ../../native/bench/paridad.ts
//
// Variables: TEST_ADMIN_DATABASE_URL, BENCH_DATABASE_NAME (base plantilla,
// por defecto almacen_bench_rust). Si existe el binario de Rust
// (native/rust/target/release/mover-rs) también lo prueba.
// Sale con código 1 si alguna variante no deja la base igual.
import './entorno.js';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import type { Sql } from '../../apps/server/src/db/client.js';
import { abrir, appUrl, BASE_DB, borrarBase, copiarBase, movimientos, prepararBase, type Move } from './comun.js';
import { moverBus, moverCliente, moverFuncion, type Salida } from './variantes.js';
import { RustServe } from './rust.js';

const RUST_BIN = fileURLToPath(new URL('../rust/target/release/mover-rs', import.meta.url));

console.log('Preparando base plantilla…');
const base = await prepararBase();
const L = base.locs;

// 300 movimientos normales y luego los casos que deben irse al camino normal.
const casos: (Move & { lotCode?: string })[] = [
  ...movimientos(L, 300),
  { warehouseCode: 'B1', fromLocationCode: L[5]!, toLocationCode: 'X-CAP', sku: 'S5', qty: 3 },      // cabe (3 de 5)
  { warehouseCode: 'B1', fromLocationCode: L[5]!, toLocationCode: 'X-CAP', sku: 'S5', qty: 3 },      // ya no cabe
  { warehouseCode: 'B1', fromLocationCode: L[1]!, toLocationCode: 'X-SOLO', sku: 'S1', qty: 1 },     // no mezcla artículos
  { warehouseCode: 'B1', fromLocationCode: L[2]!, toLocationCode: 'X-BLOQ', sku: 'S2', qty: 1 },     // bloqueada
  { warehouseCode: 'B1', fromLocationCode: L[0]!, toLocationCode: L[3]!, sku: 'L1', lotCode: 'LOTE1', qty: 5 }, // con lote
  { warehouseCode: 'B1', fromLocationCode: L[3]!, toLocationCode: L[4]!, sku: 'S3', qty: 999_999 }, // sin saldo
  { warehouseCode: 'B1', fromLocationCode: L[4]!, toLocationCode: L[4]!, sku: 'S4', qty: 1 },        // misma ubicación
  { warehouseCode: 'B1', fromLocationCode: L[4]!, toLocationCode: L[6]!, sku: 'NOEXISTE', qty: 1 },  // no existe
  { warehouseCode: 'B1', fromLocationCode: L[6]!, toLocationCode: L[7]!, sku: 'S6', qty: 2 },        // otra vez normal
];

type Mover = (sql: Sql, s: Awaited<ReturnType<typeof abrir>>['services'], a: Awaited<ReturnType<typeof abrir>>['actor'], m: Move) => Promise<Salida>;

/** Corre los casos uno por uno (en orden, para que los ids coincidan) y guarda lo que devolvió cada uno. */
async function correr(db: string, mover: Mover) {
  const { sql, services, actor } = await abrir(db, 4);
  const salidas: unknown[] = [];
  const motivos = new Map<string, number>();
  let rapidos = 0;
  for (const m of casos) {
    try {
      const out = await mover(sql, services, actor, m);
      if (out.rapido) rapidos++;
      if (out.motivo) motivos.set(out.motivo, (motivos.get(out.motivo) ?? 0) + 1);
      salidas.push({ ok: out.result });
    } catch (err) {
      const e = err as { code?: string; message: string; motivo?: string };
      if (e.motivo) motivos.set(e.motivo, (motivos.get(e.motivo) ?? 0) + 1);
      salidas.push({ error: e.code, message: e.message });
    }
  }
  const estado = await fotografia(sql);
  await sql.end();
  return { salidas, estado, rapidos, motivos };
}

/**
 * Estado de las tablas que toca mover, sin lo que cambia en cada corrida
 * (uuids nuevos, llaves de idempotencia y fechas). La bitácora se compara en
 * orden de ejecución y los movimientos y eventos apuntan a su posición ahí.
 */
async function fotografia(conn: Sql) {
  // Una transacción para que la organización fijada (RLS) aplique a todas las lecturas.
  return conn.begin(async (sql) => {
  await sql`SELECT set_config('wms.org_id', (SELECT org_id::text FROM wms.app_user WHERE username = 'admin'), true)`;
  const logs = await sql`SELECT id, command_name, layer, actor_kind, actor_id, proposed_by_ai, payload, status, result,
                                finished_at IS NOT NULL AS closed
                         FROM wms.command_log ORDER BY started_at, id`;
  const pos = new Map(logs.map((l, k) => [l.id as string, k]));
  // Quita los uuid propios de la corrida y cambia el id de bitácora por su posición.
  const sinId = (r: Record<string, unknown>) => {
    const rest = Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'id' && k !== 'command_log_id'));
    return { ...rest, log: r.command_log_id == null ? null : pos.get(r.command_log_id as string) };
  };
  return {
    saldos: await sql`SELECT location_id, item_id, owner_id, lot_id, serial, lpn_id, status, qty, allocated_qty
                      FROM wms.inventory_balance ORDER BY location_id, item_id, owner_id, status, lot_id NULLS FIRST`,
    movimientos: (await sql`SELECT id AS movement_id, warehouse_id, movement_type, category, item_id, owner_id, lot_id, serial,
                              from_location_id, from_lpn_id, from_status, to_location_id, to_lpn_id, to_status, qty, reason_code,
                              note, corrects_movement_id, reference_kind, reference_id, import_batch_id, source_message_id,
                              created_by, actual_weight_kg, command_log_id
                            FROM wms.inventory_movement ORDER BY id`).map((r) => sinId(r)),
    eventos: (await sql`SELECT id AS event_id, event_type, payload, command_log_id FROM wms.outbox_event ORDER BY id`).map((r) => sinId(r)),
    bitacora: logs.map((l) => sinId(l)),
    fallas: await sql`SELECT command_name, actor_kind, actor_id, payload, error_code, error_message
                      FROM wms.command_failure ORDER BY created_at, error_message`,
    auditoria: await sql`SELECT action, entity, entity_id, before, after FROM wms.audit_log ORDER BY id`,
  };
  });
}

/** Primera diferencia entre dos fotografías, para el mensaje de error. */
function diferencia(a: Record<string, unknown[]>, b: Record<string, unknown[]>): string | null {
  for (const k of Object.keys(a)) {
    const x = a[k]!; const y = b[k]!;
    if (x.length !== y.length) return `${k}: ${x.length} filas contra ${y.length}`;
    for (let i = 0; i < x.length; i++) {
      if (!isDeepStrictEqual(JSON.parse(JSON.stringify(x[i])), JSON.parse(JSON.stringify(y[i])))) {
        return `${k}[${i}]:\n  normal: ${JSON.stringify(x[i])}\n  rápido: ${JSON.stringify(y[i])}`;
      }
    }
  }
  return null;
}

const variantes: [string, Mover][] = [
  ['cliente TypeScript (2 viajes)', moverCliente],
  ['función PL/pgSQL (1 viaje)', moverFuncion],
];
let rust: RustServe | null = null;
if (existsSync(RUST_BIN)) {
  variantes.push(['cliente Rust (2 viajes)', (_sql, s, a, m) => rust!.mover(s, a, m, 'cliente')]);
  variantes.push(['Rust llamando la función (1 viaje)', (_sql, s, a, m) => rust!.mover(s, a, m, 'funcion')]);
} else {
  console.log(`Sin binario de Rust en ${RUST_BIN}: se prueban solo las variantes de Node.`);
}

await copiarBase(`${BASE_DB}_normal`);
const normal = await correr(`${BASE_DB}_normal`, (_sql, s, a, m) => moverBus(s, a, m));
let falla = false;
for (const [nombre, mover] of variantes) {
  const db = `${BASE_DB}_par`;
  await copiarBase(db);
  if (nombre.includes('Rust')) rust = new RustServe(RUST_BIN, appUrl(db));
  const r = await correr(db, mover);
  if (rust) { await rust.cerrar(); rust = null; }
  const d = diferencia({ salidas: normal.salidas }, { salidas: r.salidas }) ?? diferencia(normal.estado as never, r.estado as never);
  console.log(`${d ? 'DIFERENTE' : 'igual    '}  ${nombre}: ${r.rapidos} de ${casos.length} por el camino rápido`);
  console.log(`           al camino normal: ${[...r.motivos].map(([m, n]) => `${m.replace(/^camino normal: /, '')} (${n})`).join(', ') || 'ninguno'}`);
  if (d) { falla = true; console.log(d); }
  if (r.rapidos < 300) { falla = true; console.log('  esperaba al menos 300 movimientos por el camino rápido'); }
  await borrarBase(db);
}

// La prueba se revisa a sí misma: una copia con UN saldo cambiado debe salir diferente.
{
  const db = `${BASE_DB}_par`;
  await copiarBase(db);
  const r = await correr(db, (_sql, s, a, m) => moverBus(s, a, m));
  const saldos = [...(r.estado as unknown as { saldos: { qty: unknown }[] }).saldos];
  saldos[0] = { ...saldos[0]!, qty: Number(saldos[0]!.qty) + 1 };
  const d = diferencia(normal.estado as never, { ...(r.estado as object), saldos } as never);
  const vacia = (normal.estado as unknown as { movimientos: unknown[] }).movimientos.length < 300;
  console.log(d && !vacia ? 'ok         autoprueba: una diferencia de 1 pieza se detecta' : 'FALLA      autoprueba: la comparación no detecta cambios o no leyó datos');
  if (!d || vacia) falla = true;
  await borrarBase(db);
}
await borrarBase(`${BASE_DB}_normal`);
process.exitCode = falla ? 1 : 0;
