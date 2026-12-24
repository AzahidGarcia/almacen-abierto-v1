// Paridad del camino rápido de mover (migración 200, core/mover-rapido.ts).
//
// Idea: dos copias IDÉNTICAS de la misma base. En una el camino rápido está
// apagado (todo va por TypeScript); en la otra, encendido. Se ejecutan los
// mismos pasos, en el mismo orden, y al final las dos bases deben quedar
// iguales: saldos, libro de movimientos, bitácora, eventos, fallas y
// auditoría, además de los mismos resultados y mensajes de error.
//
// Los pasos son ~300 movimientos comunes (deben ir por el camino rápido) y un
// caso por cada motivo que manda al camino normal, con el motivo esperado.
// Es la versión de prueba del repo de native/bench/paridad.ts, con más casos.
//
// Si agregas una regla nueva a mover, agrega aquí un paso que la dispare
// (ver el encabezado de src/core/mover-rapido-reglas.ts).
import { isDeepStrictEqual } from 'node:util';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ExecuteOptions } from '../src/core/bus.js';
import { registerCodeRule, unregisterCodeRule } from '../src/core/custom-rules.js';
import { registerDestinationRule } from '../src/core/location-rules.js';
import { conteoCaminoRapido, reiniciarConteoCaminoRapido } from '../src/core/mover-rapido.js';
import { createSql } from '../src/db/client.js';
import { createServices } from '../src/modules/index.js';
import { loadUserActor } from '../src/security/actors.js';
import type { Actor } from '../src/core/types.js';
import { basicWarehouse, createTestEnv, makeUser, run, type TestEnv } from './helpers.js';

// La preparación hace más ajustes seguidos que el límite de acciones
// destructivas (core/bus.ts lo lee al cargarse): se sube solo en esta prueba.
vi.hoisted(() => { process.env.SECURITY_DESTRUCTIVE_MAX = '1000000'; });

const ADMIN_URL = process.env.TEST_ADMIN_DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/postgres';
const BASE = process.env.TEST_DATABASE_NAME ?? 'almacen_test';
const COPIA_NORMAL = `${BASE}_mov_normal`;
const COPIA_RAPIDA = `${BASE}_mov_rapido`;

function urlDe(db: string, usuario?: string, clave?: string) {
  const u = new URL(ADMIN_URL);
  if (usuario) { u.username = usuario; u.password = clave ?? ''; }
  u.pathname = `/${db}`;
  return u.toString();
}

/** Un paso: un comando con su entrada y, para los movimientos, el camino esperado con el camino rápido encendido. */
interface Paso {
  comando: string;
  input: unknown;
  quien?: 'admin' | 'acotado';
  opts?: ExecuteOptions;
  /** 'rápido', el motivo del camino normal, o 'sin handler' (repetición por idempotencia). */
  espera?: string;
  antes?: () => void;
  despues?: () => void;
}

const mover = (input: Record<string, unknown>, espera: string, extra: Partial<Paso> = {}): Paso =>
  ({ comando: 'inventory.move', input: { warehouseCode: 'B1', qty: 1, ...input }, espera, ...extra });

let locs: string[] = [];
let adminId = '';
let acotadoId = '';
let quitarReglaDestino: (() => void) | null = null;

/** Los pasos (se arman después de preparar la base, cuando ya se conocen las ubicaciones). */
function pasos(): Paso[] {
  const L = locs;
  const comunes = (n: number, desde: number): Paso[] => Array.from({ length: n }, (_, j) => {
    const k = desde + j;
    const s = k % 40;
    return mover({ fromLocationCode: L[s], toLocationCode: L[(s + 1 + (k % 7)) % L.length], sku: `S${s}` }, 'rápido');
  });
  return [
    ...comunes(150, 0),

    // Capacidad en unidades (X-CAP admite 5): cabe, ya no cabe, y queda justo en el límite.
    mover({ fromLocationCode: L[5], toLocationCode: 'X-CAP', sku: 'S5', qty: 3 }, 'rápido'),
    mover({ fromLocationCode: L[5], toLocationCode: 'X-CAP', sku: 'S5', qty: 3 }, 'capacidad en unidades'),
    mover({ fromLocationCode: L[5], toLocationCode: 'X-CAP', sku: 'S5', qty: 2 }, 'capacidad en unidades'),
    // Mezclas.
    mover({ fromLocationCode: L[1], toLocationCode: 'X-SOLO', sku: 'S1' }, 'mezcla de artículos'),
    mover({ fromLocationCode: L[0], toLocationCode: 'X-SOLO', sku: 'S0' }, 'rápido'),
    mover({ fromLocationCode: L[2], toLocationCode: 'X-LOTES', sku: 'S2' }, 'mezcla de lotes'),
    mover({ fromLocationCode: L[3], toLocationCode: 'X-DUENO', sku: 'S3' }, 'mezcla de dueños'),
    mover({ fromLocationCode: L[4], toLocationCode: 'X-CAD', sku: 'S4' }, 'mezcla de caducidades'),
    mover({ fromLocationCode: L[5], toLocationCode: 'P-01', sku: 'S5' }, 'mezcla de caducidades'),
    // Bloqueo, lote y serie, saldo, misma ubicación, artículo y ubicación inexistentes.
    mover({ fromLocationCode: L[2], toLocationCode: 'X-BLOQ', sku: 'S2' }, 'bloqueo'),
    mover({ fromLocationCode: L[0], toLocationCode: L[3], sku: 'L1', lotCode: 'LOTE1', qty: 5 }, 'lote, serie o dueño escaneado'),
    mover({ fromLocationCode: L[0], toLocationCode: L[3], sku: 'L1', qty: 5 }, 'lote o serie'),
    mover({ fromLocationCode: L[60], toLocationCode: L[61], sku: 'SER1', serial: 'SN-1' }, 'lote, serie o dueño escaneado'),
    mover({ fromLocationCode: L[3], toLocationCode: L[4], sku: 'S3', qty: 999_999 }, 'saldo'),
    mover({ fromLocationCode: L[4], toLocationCode: L[4], sku: 'S4' }, 'misma ubicación'),
    mover({ fromLocationCode: L[4], toLocationCode: L[6], sku: 'NOEXISTE' }, 'artículo no encontrado por SKU o repetido'),
    mover({ fromLocationCode: L[7], toLocationCode: L[8], sku: 'CB-S7' }, 'artículo no encontrado por SKU o repetido'), // código de barras
    mover({ fromLocationCode: L[4], toLocationCode: 'NOPE', sku: 'S4' }, 'ubicación'),
    mover({ fromLocationCode: 'NOPE', toLocationCode: L[4], sku: 'S4' }, 'ubicación'),
    // Dueño escaneado.
    mover({ fromLocationCode: L[50], toLocationCode: L[52], sku: 'O2', ownerCode: 'OW2' }, 'lote, serie o dueño escaneado'),
    // Compatibilidad producto-ubicación y límites físicos.
    mover({ fromLocationCode: 'X-FRIO', toLocationCode: L[10], sku: 'FRIO' }, 'temperatura'),
    mover({ fromLocationCode: L[9], toLocationCode: 'X-FRIO', sku: 'S9' }, 'temperatura'),
    mover({ fromLocationCode: 'X-CTRL', toLocationCode: L[11], sku: 'CTRL' }, 'peligroso o controlado'),
    mover({ fromLocationCode: L[12], toLocationCode: L[13], sku: 'HAZ' }, 'peligroso o controlado'),
    mover({ fromLocationCode: L[6], toLocationCode: 'X-ALTA', sku: 'S6' }, 'altura'),
    mover({ fromLocationCode: L[6], toLocationCode: 'X-PESO', sku: 'S6' }, 'capacidad física'),
    mover({ fromLocationCode: L[8], toLocationCode: 'X-SLOT', sku: 'S8' }, 'rápido'), // el slot es de S8
    mover({ fromLocationCode: L[9], toLocationCode: 'X-SLOT', sku: 'S9' }, 'compartimentos o slot'),
    mover({ fromLocationCode: L[10], toLocationCode: 'X-DIV', sku: 'S10' }, 'compartimentos o slot'),
    // Estado distinto de disponible y nota: siguen siendo el caso común.
    { comando: 'inventory.change_status', input: { warehouseCode: 'B1', locationCode: L[11], sku: 'S11', qty: 5, from: 'available', to: 'damaged', reason: 'Caja golpeada' } },
    mover({ fromLocationCode: L[11], toLocationCode: L[20], sku: 'S11', qty: 2, status: 'damaged' }, 'rápido'),
    mover({ fromLocationCode: L[11], toLocationCode: L[20], sku: 'S11', qty: 9, status: 'damaged' }, 'saldo'),
    mover({ fromLocationCode: L[12], toLocationCode: L[21], sku: 'S12', note: 'Reacomodo' }, 'rápido'),
    // Alcance por dueño: el usuario acotado solo ve al dueño OW2.
    mover({ fromLocationCode: L[50], toLocationCode: L[51], sku: 'O2' }, 'rápido', { quien: 'acotado' }),
    mover({ fromLocationCode: L[13], toLocationCode: L[14], sku: 'S13' }, 'alcance de dueño', { quien: 'acotado' }),
    // Ensayo e idempotencia.
    mover({ fromLocationCode: L[14], toLocationCode: L[15], sku: 'S14' }, 'ensayo', { opts: { dryRun: true } }),
    mover({ fromLocationCode: L[14], toLocationCode: L[15], sku: 'S14' }, 'rápido', { opts: { idempotencyKey: 'paridad-1' } }),
    mover({ fromLocationCode: L[14], toLocationCode: L[15], sku: 'S14' }, 'sin handler', { opts: { idempotencyKey: 'paridad-1' } }),
    // Reglas registradas en código (destino y reglas propias en TypeScript).
    mover({ fromLocationCode: L[15], toLocationCode: L[16], sku: 'S15' }, 'reglas de destino en código', {
      antes: () => { quitarReglaDestino = registerDestinationRule(async () => null); },
      despues: () => { quitarReglaDestino?.(); },
    }),
    mover({ fromLocationCode: L[16], toLocationCode: L[17], sku: 'S16' }, 'reglas propias', {
      antes: () => registerCodeRule({ code: 'paridad.nada', name: 'No hace nada', hook: 'location.validate', evaluate: () => null }),
      despues: () => unregisterCodeRule('paridad.nada'),
    }),
    // Destino archivado.
    { comando: 'location.archive', input: { warehouseCode: 'B1', codes: ['X-ARCH'], reason: 'Ya no se usa' } },
    mover({ fromLocationCode: L[17], toLocationCode: 'X-ARCH', sku: 'S17' }, 'ubicación'),
    // Interruptor: apagado solo en el almacén B2.
    { comando: 'setting.set', input: { key: 'inventory.move_fast_path', scopeKind: 'warehouse', scopeCode: 'B2', value: false } },
    mover({ warehouseCode: 'B2', fromLocationCode: 'A-01-01-01', toLocationCode: 'A-01-01-02', sku: 'S1' }, 'apagado por configuración'),
    mover({ fromLocationCode: L[18], toLocationCode: L[19], sku: 'S18' }, 'rápido'),

    ...comunes(150, 150),

    // Normas de seguridad por ubicación (migración 280): una medida sola ya cuenta
    // (que quepa), y una ubicación de rack sin placa también (avisa que falta la placa).
    mover({ fromLocationCode: L[20], toLocationCode: 'X-MEDIDA', sku: 'S20' }, 'capacidad física'),
    mover({ fromLocationCode: L[21], toLocationCode: 'R-01-02-01', sku: 'S21' }, 'capacidad física'),
    // Una norma configurada en cualquier nivel: desde aquí todo va por el camino normal.
    { comando: 'setting.set', input: { key: 'location.heavy_max_level', scopeKind: 'warehouse', scopeCode: 'B1', warehouseCode: 'B1', value: 3 } },
    mover({ fromLocationCode: L[22], toLocationCode: L[23], sku: 'S22' }, 'normas de seguridad por ubicación'),

    // Reglas de toda la organización: desde aquí todo va por el camino normal.
    { comando: 'setting.set', input: { key: 'inventory.location_owner_codes', scopeKind: 'location', scopeCode: 'X-OWN', warehouseCode: 'B1', value: ['OW2'] } },
    mover({ fromLocationCode: L[19], toLocationCode: L[30], sku: 'S19' }, 'dueños por ubicación'),
    mover({ fromLocationCode: L[19], toLocationCode: 'X-OWN', sku: 'S19' }, 'dueños por ubicación'),
    { comando: 'storage_group.create', input: { code: 'G1', name: 'Químicos', category: 'other' } },
    { comando: 'storage_group.restrict', input: { warehouseCode: 'B1', locationCode: 'X-GRP', groupCode: 'G1', mode: 'deny' } },
    ...comunes(10, 300).map((p) => ({ ...p, espera: 'grupos de almacenamiento' })),
  ];
}

/** Lo que devolvió un paso, sin lo que cambia en cada corrida (ids de bitácora). */
type Salida = { status: string; result?: unknown; replayed?: boolean } | { error?: string; message: string };

/** Corre todos los pasos en una copia y devuelve las salidas y el camino de cada movimiento. */
async function correr(db: string): Promise<{ salidas: Salida[]; caminos: (string | undefined)[] }> {
  const sql = createSql(urlDe(db, 'wms_app', 'wms_app'));
  const services = createServices(sql);
  const actores: Record<string, Actor> = {
    admin: (await loadUserActor(sql, adminId))!,
    acotado: (await loadUserActor(sql, acotadoId))!,
  };
  const salidas: Salida[] = [];
  const caminos: (string | undefined)[] = [];
  try {
    for (const p of pasos()) {
      p.antes?.();
      const antes = { rapidos: conteoCaminoRapido.rapidos, normales: { ...conteoCaminoRapido.normales } };
      try {
        const out = await services.bus.execute(actores[p.quien ?? 'admin']!, p.comando, p.input, p.opts);
        salidas.push(out.status === 'done' ? { status: out.status, result: out.result, replayed: out.replayed } : { status: out.status, result: (out as { result?: unknown }).result });
      } catch (err) {
        const e = err as { code?: string; message: string };
        salidas.push({ error: e.code, message: e.message });
      } finally {
        p.despues?.();
      }
      // ¿Por dónde se fue? Se ve en el conteo de core/mover-rapido.ts.
      let camino: string | undefined;
      if (conteoCaminoRapido.rapidos > antes.rapidos) camino = 'rápido';
      for (const [m, n] of Object.entries(conteoCaminoRapido.normales)) if (n > (antes.normales[m] ?? 0)) camino = m;
      caminos.push(p.comando === 'inventory.move' ? (camino ?? 'sin handler') : undefined);
    }
  } finally {
    await sql.end();
  }
  return { salidas, caminos };
}

/**
 * Estado de las tablas que toca mover, sin lo que cambia en cada corrida
 * (uuids nuevos, llaves de idempotencia y fechas). La bitácora se compara en
 * orden de ejecución, y movimientos y eventos apuntan a su posición en ella.
 */
async function fotografia(db: string) {
  const sql = postgres(urlDe(db), { onnotice: () => {} });
  try {
    const logs = await sql`SELECT id, command_name, layer, actor_kind, actor_id, proposed_by_ai, payload, status, result,
                                  finished_at IS NOT NULL AS closed
                           FROM wms.command_log ORDER BY started_at, id`;
    const pos = new Map(logs.map((l, k) => [l.id as string, k]));
    const sinId = (r: Record<string, unknown>) => {
      const resto = Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'id' && k !== 'command_log_id'));
      return { ...resto, log: r.command_log_id == null ? null : pos.get(r.command_log_id as string) };
    };
    return {
      saldos: [...await sql`SELECT location_id, item_id, owner_id, lot_id, serial, lpn_id, status, qty, allocated_qty
                            FROM wms.inventory_balance ORDER BY location_id, item_id, owner_id, status, lot_id NULLS FIRST`],
      movimientos: (await sql`SELECT id AS movement_id, warehouse_id, movement_type, category, item_id, owner_id, lot_id, serial,
                                from_location_id, from_lpn_id, from_status, to_location_id, to_lpn_id, to_status, qty, reason_code,
                                note, corrects_movement_id, reference_kind, reference_id, import_batch_id, source_message_id,
                                created_by, actual_weight_kg, command_log_id
                              FROM wms.inventory_movement ORDER BY id`).map((r) => sinId(r)),
      eventos: (await sql`SELECT id AS event_id, event_type, payload, command_log_id FROM wms.outbox_event ORDER BY id`).map((r) => sinId(r)),
      bitacora: logs.map((l) => sinId(l)),
      fallas: [...await sql`SELECT command_name, actor_kind, actor_id, payload, error_code, error_message
                            FROM wms.command_failure ORDER BY created_at, error_message`],
      auditoria: [...await sql`SELECT action, entity, entity_id, before, after FROM wms.audit_log ORDER BY id`],
    };
  } finally {
    await sql.end();
  }
}

/** Primera diferencia entre dos estados, para que el mensaje diga dónde. */
function diferencia(a: Record<string, unknown[]>, b: Record<string, unknown[]>): string | null {
  for (const k of Object.keys(a)) {
    const x = a[k]!;
    const y = b[k]!;
    if (x.length !== y.length) return `${k}: ${x.length} filas en el camino normal contra ${y.length} en el rápido`;
    for (let i = 0; i < x.length; i++) {
      if (!isDeepStrictEqual(JSON.parse(JSON.stringify(x[i])), JSON.parse(JSON.stringify(y[i])))) {
        return `${k}[${i}]:\n  normal: ${JSON.stringify(x[i])}\n  rápido: ${JSON.stringify(y[i])}`;
      }
    }
  }
  return null;
}

/**
 * Cambia cada uuid por "uuid-N" según el orden en que aparece. Los ids que ya
 * estaban en la base son iguales en las dos copias; los nuevos que crea un
 * comando (por ejemplo un grupo de almacenamiento) son al azar. Así se
 * comparan por posición y no por valor, y una diferencia real sigue saliendo.
 */
function normalizarUuids<T>(valor: T): T {
  const vistos = new Map<string, string>();
  const texto = JSON.stringify(valor).replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, (u) => {
    if (!vistos.has(u)) vistos.set(u, `uuid-${vistos.size}`);
    return vistos.get(u)!;
  });
  return JSON.parse(texto) as T;
}

async function admin(sqlTexto: string) {
  const a = postgres(ADMIN_URL, { onnotice: () => {} });
  try { await a.unsafe(sqlTexto); } finally { await a.end(); }
}

let normal: Awaited<ReturnType<typeof correr>>;
let rapido: Awaited<ReturnType<typeof correr>>;
let fotoNormal: Awaited<ReturnType<typeof fotografia>>;
let fotoRapida: Awaited<ReturnType<typeof fotografia>>;

beforeAll(async () => {
  // 1) Base con todo lo que necesitan los casos.
  const env: TestEnv = await createTestEnv();
  try {
    const a = env.admin;
    const r = (name: string, input: unknown) => run(env, a, name, input);
    // Umbrales altos para que los ajustes de preparación no pidan aprobación.
    for (const key of ['inventory.adjust_approval_threshold_units', 'inventory.adjust_approval_threshold_value',
      'inventory.high_approval_threshold_units', 'inventory.high_approval_threshold_value']) {
      await r('setting.set', { key, scopeKind: 'org', value: 1_000_000_000 });
    }
    await r('warehouse.create', { code: 'B1', name: 'Paridad' });
    await r('zone.create', { warehouseCode: 'B1', code: 'STO', name: 'Almacenaje', kind: 'storage' });
    await r('zone.create', { warehouseCode: 'B1', code: 'PICK', name: 'Surtido', kind: 'pick' });
    await r('location.generate', { warehouseCode: 'B1', zoneCode: 'STO', aisles: ['A', 'B'], racks: 5, levels: 2, positions: 5 });
    locs = (await env.sql<{ code: string }[]>`SELECT l.code FROM wms.location l JOIN wms.warehouse w ON w.id = l.warehouse_id
      WHERE w.code = 'B1' AND l.role = 'storage' ORDER BY l.code`).map((x) => x.code);
    const loc = (code: string, extra: Record<string, unknown> = {}) => r('location.create', { warehouseCode: 'B1', zoneCode: 'STO', code, ...extra });
    const ajuste = (locationCode: string, sku: string, delta: number, extra: Record<string, unknown> = {}) =>
      r('inventory.adjust', { warehouseCode: 'B1', locationCode, sku, delta, category: 'found', reasonCode: 'INICIAL', ...extra });

    await r('owner.create', { code: 'OW2', name: 'Otro dueño' });
    for (let s = 0; s < 40; s++) await r('item.create', { sku: `S${s}`, description: `Artículo ${s}` });
    for (let s = 0; s < 40; s++) await ajuste(locs[s]!, `S${s}`, 1000);
    await r('item.barcode_add', { sku: 'S7', barcode: 'CB-S7' });
    await r('item.create', { sku: 'L1', description: 'Con lote', lotControlled: true });
    await ajuste(locs[0]!, 'L1', 50, { lotCode: 'LOTE1' });
    await r('item.create', { sku: 'SER1', description: 'Con serie', serialControlled: true });
    await ajuste(locs[60]!, 'SER1', 1, { serial: 'SN-1' });
    await r('item.create', { sku: 'O2', description: 'De otro dueño', ownerCode: 'OW2' });
    await ajuste(locs[50]!, 'O2', 100);
    await r('item.create', { sku: 'FRIO', description: 'Refrigerado', temperatureClass: 'refrigerated' });
    await r('item.create', { sku: 'CTRL', description: 'Controlado', controlled: true });
    await r('item.create', { sku: 'HAZ', description: 'Inflamable', hazardClass: '3' });
    await ajuste(locs[12]!, 'HAZ', 10);

    await loc('X-CAP', { maxUnits: 5 });
    await loc('X-SOLO', { allowMixedItems: false });
    await ajuste('X-SOLO', 'S0', 10);
    await loc('X-BLOQ');
    await r('location.lock', { warehouseCode: 'B1', codes: ['X-BLOQ'], direction: 'inbound', reason: 'maintenance' });
    await loc('X-LOTES', { allowMixedLots: false });
    await ajuste('X-LOTES', 'S2', 5, { lotCode: 'LX' });
    await loc('X-DUENO', { allowMixedOwners: false });
    await ajuste('X-DUENO', 'O2', 10, { ownerCode: 'OW2' });
    await loc('X-CAD', { allowMixedExpiry: false });
    await ajuste('X-CAD', 'S4', 5);
    await r('location.create', { warehouseCode: 'B1', zoneCode: 'PICK', code: 'P-01', role: 'pick' });
    await ajuste('P-01', 'S5', 5);
    await loc('X-FRIO', { temperatureClass: 'refrigerated' });
    await ajuste('X-FRIO', 'FRIO', 10);
    await loc('X-CTRL', { controlled: true });
    await ajuste('X-CTRL', 'CTRL', 10);
    await loc('X-ALTA', { floorHeightCm: 300 });
    await loc('X-PESO', { maxWeightKg: 100 });
    await loc('X-SLOT');
    await r('location.slot_set', { warehouseCode: 'B1', locationCode: 'X-SLOT', sku: 'S8' });
    await loc('X-DIV');
    await r('location.subdivide', { warehouseCode: 'B1', locationCode: 'X-DIV', compartments: [{ suffix: 'A' }, { suffix: 'B' }] });
    await loc('X-ARCH');
    await loc('X-OWN');
    await loc('X-GRP');
    await loc('X-MEDIDA', { heightCm: 100 });
    await r('rack.create', { warehouseCode: 'B1', zoneCode: 'STO', aisleCode: 'R', code: '01', heightCm: 300, widthCm: 135, depthCm: 110, levels: 2, levelHeightsCm: [0, 150] });
    // Solo queda el rack (sin placa, sin altura ni medidas): el caso de "ubicación de un rack".
    await r('location.update', { warehouseCode: 'B1', code: 'R-01-02-01', floorHeightCm: null, heightCm: null, widthCm: null, depthCm: null });

    // Segundo almacén (para apagar ahí el camino rápido).
    await basicWarehouse(env, 'B2');
    await r('inventory.adjust', { warehouseCode: 'B2', locationCode: 'A-01-01-01', sku: 'S1', delta: 50, category: 'found', reasonCode: 'INICIAL' });

    // Usuario que solo puede tocar inventario del dueño OW2.
    const acotado = await makeUser(env, 'acotado', ['operator']);
    await r('user.set_scope', { username: 'acotado', allWarehouses: true, ownerCodes: ['OW2'], allOwners: false });
    adminId = a.id!;
    acotadoId = acotado.id!;
  } finally {
    await env.close();
  }

  // 2) Dos copias idénticas. En la "normal" el camino rápido queda apagado
  //    para toda la organización (directo en la tabla, para no dejar rastro
  //    en la bitácora que luego se compara).
  // Copiar una base exige que nadie esté conectado a ella.
  await admin(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${BASE}' AND pid <> pg_backend_pid()`);
  for (const db of [COPIA_NORMAL, COPIA_RAPIDA]) {
    await admin(`DROP DATABASE IF EXISTS ${db} WITH (FORCE)`);
    await admin(`CREATE DATABASE ${db} TEMPLATE ${BASE}`);
  }
  const dueno = postgres(urlDe(COPIA_NORMAL), { onnotice: () => {} });
  await dueno`INSERT INTO wms.setting (org_id, scope_kind, scope_id, key, value)
              SELECT id, 'org', NULL, 'inventory.move_fast_path', 'false'::jsonb FROM wms.organization`;
  await dueno.end();

  // 3) Los mismos pasos en cada copia.
  reiniciarConteoCaminoRapido();
  normal = await correr(COPIA_NORMAL);
  reiniciarConteoCaminoRapido();
  rapido = await correr(COPIA_RAPIDA);
  // Salidas y estado juntos, para que cada uuid tenga el mismo número en los dos.
  ({ salidas: normal.salidas, foto: fotoNormal } = normalizarUuids({ salidas: normal.salidas, foto: await fotografia(COPIA_NORMAL) }));
  ({ salidas: rapido.salidas, foto: fotoRapida } = normalizarUuids({ salidas: rapido.salidas, foto: await fotografia(COPIA_RAPIDA) }));
}, 300_000);

afterAll(async () => {
  for (const db of [COPIA_NORMAL, COPIA_RAPIDA]) await admin(`DROP DATABASE IF EXISTS ${db} WITH (FORCE)`);
});

describe('paridad del camino rápido de mover (SQL contra TypeScript)', () => {
  it('con el camino rápido apagado, nada se va por él', () => {
    expect(normal.caminos.filter((c) => c === 'rápido')).toEqual([]);
  });

  it('cada movimiento toma el camino esperado (rápido o el motivo del camino normal)', () => {
    const lista = pasos();
    const distintos = lista.flatMap((p, k) => (p.espera && rapido.caminos[k] !== p.espera
      ? [`paso ${k} (${JSON.stringify(p.input)}): esperaba "${p.espera}" y fue "${rapido.caminos[k]}"`] : []));
    expect(distintos, distintos.join('\n')).toEqual([]);
    // Casi todos los movimientos comunes deben ir por el camino rápido.
    expect(rapido.caminos.filter((c) => c === 'rápido').length).toBeGreaterThanOrEqual(300);
  });

  it('los dos caminos devuelven los mismos resultados y errores', () => {
    const d = diferencia({ salidas: normal.salidas }, { salidas: rapido.salidas });
    expect(d, d ?? '').toBeNull();
  });

  it('los dos caminos dejan la base idéntica (saldos, libro, bitácora, eventos, fallas y auditoría)', () => {
    const d = diferencia(fotoNormal as never, fotoRapida as never);
    expect(d, d ?? '').toBeNull();
    // Que la comparación no pase en falso con tablas vacías.
    expect(fotoNormal.movimientos.length).toBeGreaterThan(300);
    expect(fotoNormal.fallas.length).toBeGreaterThan(10);
  });

  it('la comparación detecta una diferencia de una pieza (autoprueba)', () => {
    const saldos = [...fotoRapida.saldos];
    saldos[0] = { ...saldos[0]!, qty: String(Number(saldos[0]!.qty) + 1) } as never;
    expect(diferencia(fotoNormal as never, { ...fotoRapida, saldos } as never)).not.toBeNull();
  });
});
