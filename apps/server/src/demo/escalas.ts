// Escenarios de escala: tienda de conveniencia, plaza comercial y almacén
// (centro de distribución). Sirven para tres cosas:
//   - demo:   pnpm seed:escala tienda|plaza|almacen   (src/cli/seed-escala.ts)
//   - pruebas: test/escalas.test.ts con el tamaño "ci"
//   - rendimiento: pnpm bench -- --escenario tienda|plaza|almacen
//
// Todo se monta y se opera con los mismos comandos que usa la app (nada de
// SQL que escriba), así el escenario también prueba que los comandos alcanzan.
// Los datos son inventados: no corresponden a ninguna empresa real.
import { randomBytes } from 'node:crypto';
import type { Services } from '../modules/index.js';
import { loadUserActor } from '../security/actors.js';
import { runQuery } from '../core/queries.js';
import type { Actor } from '../core/types.js';
import { drain } from './seed.js';

export type Escala = 'tienda' | 'plaza' | 'almacen';
export type Tamano = 'ci' | 'completo';

/** Cuánto de cada cosa por escala y tamaño. "completo" es lo que pide el plan. */
export const TAMANOS = {
  tienda: {
    completo: { articulos: 4000, gondolas: 20, tramos: 5, nivelesPiso: 5, frentes: 2, racksTras: 4, lineasCedis: 300, lineasProveedor: 30, lineasVenta: 250, articulosConteo: 60 },
    ci: { articulos: 40, gondolas: 1, tramos: 2, nivelesPiso: 2, frentes: 2, racksTras: 1, lineasCedis: 8, lineasProveedor: 3, lineasVenta: 8, articulosConteo: 4 },
  },
  plaza: {
    completo: { inquilinos: 50, articulosPorInquilino: 80, muelles: 4, lineasRecepcion: 10, lineasVenta: 8 },
    ci: { inquilinos: 3, articulosPorInquilino: 6, muelles: 2, lineasRecepcion: 3, lineasVenta: 3 },
  },
  almacen: {
    completo: { articulos: 50_000, pasillosSto: 20, racksSto: 20, nivelesSto: 5, posicionesSto: 8, pasillosPick: 10, racksPick: 20, nivelesPick: 4, posicionesPick: 5, operadores: 50, asns: 20, lineasAsn: 50, pedidos: 1000, lineasPedido: 5 },
    ci: { articulos: 200, pasillosSto: 2, racksSto: 4, nivelesSto: 2, posicionesSto: 5, pasillosPick: 1, racksPick: 4, nivelesPick: 2, posicionesPick: 5, operadores: 4, asns: 2, lineasAsn: 5, pedidos: 12, lineasPedido: 3 },
  },
} as const;

export type TamanoTienda = (typeof TAMANOS)['tienda']['completo'] | (typeof TAMANOS)['tienda']['ci'];
export type TamanoPlaza = (typeof TAMANOS)['plaza']['completo'] | (typeof TAMANOS)['plaza']['ci'];
export type TamanoAlmacen = (typeof TAMANOS)['almacen']['completo'] | (typeof TAMANOS)['almacen']['ci'];

// ---------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------

const pad = (n: number, w = 2) => String(n).padStart(w, '0');
const isoDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
const password = () => `${randomBytes(9).toString('base64url')}-Escala1`;

/** Corre funciones con un límite de concurrencia (varias personas a la vez). */
export async function pool<T>(items: T[], limit: number, fn: (x: T, k: number) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const k = i++;
      await fn(items[k]!, k);
    }
  }));
}

/**
 * Ejecutor de comandos con "otra persona que aprueba": si un comando queda
 * pendiente de aprobación, lo aprueba `aprobador` (nadie aprueba lo suyo).
 */
export function ejecutor(services: Services, aprobador?: Actor) {
  return async function run<T = any>(actor: Actor, name: string, input: unknown): Promise<T> {
    const out = await services.bus.execute(actor, name, input);
    if (out.status === 'pending_approval' && aprobador) {
      const d = await services.bus.execute(aprobador, 'approval.decide', { approvalId: out.approvalId, decision: 'approve', note: 'Escenario de escala' });
      if (d.status !== 'done') throw new Error(`La aprobación de ${name} quedó ${d.status}`);
      return ((d.result as { result?: unknown }).result ?? d.result) as T;
    }
    if (out.status !== 'done') throw new Error(`${name} quedó ${out.status}`);
    return out.result as T;
  };
}

/** Consulta con los permisos y el alcance de quien la pide (lo mismo que hace la API). */
export function consulta(services: Services) {
  return <T = any>(actor: Actor, name: string, input: unknown = {}) =>
    runQuery(services.sql, services.registry, actor, name, input) as Promise<T>;
}

/**
 * Trabaja la cola de tareas de un tipo como lo haría la persona en su
 * celular: pide sus tareas, hace cada una y vuelve a pedir hasta que no
 * quedan (la pantalla muestra 200 a la vez).
 */
export async function trabajarCola<T extends { id: string }>(services: Services, actor: Actor, warehouseCode: string, kind: string,
  hacer: (t: T) => Promise<void>, filtro: (t: T) => boolean = () => true): Promise<number> {
  const q = consulta(services);
  let hechas = 0;
  for (let vuelta = 0; vuelta < 1000; vuelta++) {
    const tareas = (await q<T[]>(actor, 'view.my_tasks', { warehouseCode, kind })).filter(filtro);
    if (!tareas.length) break;
    for (const t of tareas) { await hacer(t); hechas += 1; }
  }
  return hechas;
}

async function crearUsuario(services: Services, admin: Actor, u: {
  username: string; roles: string[]; warehouseCodes: string[]; ownerCodes?: string[]; passwords: Record<string, string>;
}): Promise<Actor> {
  const pw = password();
  const run = ejecutor(services);
  const res = await run<{ id: string }>(admin, 'user.create', {
    username: u.username, displayName: u.username, password: pw, roles: u.roles, warehouseCodes: u.warehouseCodes, allWarehouses: false,
    ownerCodes: u.ownerCodes ?? [], allOwners: !u.ownerCodes, mustChangePassword: true,
  });
  u.passwords[u.username] = pw;
  return (await loadUserActor(services.sql, res.id))!;
}

/** Carga de migración (validar, aprobar, aplicar), como en una implementación real. */
export async function cargaMigracion(services: Services, admin: Actor, aprobador: Actor, command: string, inputs: Record<string, unknown>[], fileName: string) {
  const run = ejecutor(services, aprobador);
  // Lotes de hasta 100,000 filas (el máximo de import.create).
  for (let k = 0; k < inputs.length; k += 100_000) {
    const b = await run<{ batchId: string }>(admin, 'import.create', { command, inputs: inputs.slice(k, k + 100_000), fileName });
    await drain(services);
    await run(admin, 'import.apply', { batchId: b.batchId });
    await drain(services);
    const [r] = await services.sql<{ status: string; failed_rows: number; invalid_rows: number }[]>`
      SELECT status, failed_rows, invalid_rows FROM wms.import_batch WHERE id = ${b.batchId}`;
    if (r!.status !== 'applied') throw new Error(`La carga ${fileName} quedó ${r!.status} (${r!.invalid_rows} inválidas, ${r!.failed_rows} fallidas).`);
  }
}

const CATEGORIAS = ['Refresco 600 ml', 'Agua 1 L', 'Papas 45 g', 'Galletas 120 g', 'Chocolate 40 g', 'Pan dulce', 'Leche 1 L', 'Yogur 220 g',
  'Café soluble 50 g', 'Jabón de tocador', 'Papel higiénico 4 rollos', 'Pila AA 2 pzas', 'Cerveza 355 ml', 'Sopa instantánea', 'Atún 140 g'];

// ---------------------------------------------------------------------
// 1. Tienda de conveniencia
// ---------------------------------------------------------------------
// Trastienda pequeña, piso de venta con góndolas, una o dos personas con
// celular. Recibe del centro de distribución (con aviso) y de proveedores
// directos (pan, leche: recepción ciega), reabastece el piso desde la
// trastienda, vende (la venta del turno llega como un pedido que sale por
// caja), cuenta seguido y saca lo caducado como merma.

export interface Tienda {
  wh: string; admin: Actor; encargado: Actor; auxiliar: Actor; skus: string[]; perecederos: Set<string>; passwords: Record<string, string>;
}

export async function seedTienda(services: Services, admin: Actor, t: TamanoTienda, wh = 'TDA'): Promise<Tienda> {
  const run = ejecutor(services);
  const passwords: Record<string, string> = {};
  await run(admin, 'warehouse.create', { code: wh, name: 'Tienda de conveniencia (demo)' });
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'REC', name: 'Puerta de recepción', kind: 'dock' });
  await run(admin, 'location.create', { warehouseCode: wh, zoneCode: 'REC', code: 'REC-01', role: 'receiving' });
  await run(admin, 'location.create', { warehouseCode: wh, zoneCode: 'REC', code: 'MERMA-01', role: 'returns' });
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'CAJA', name: 'Cajas (salida por venta)', kind: 'staging' });
  await run(admin, 'location.create', { warehouseCode: wh, zoneCode: 'CAJA', code: 'CAJA-01', role: 'shipping' });
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'TRAS', name: 'Trastienda', kind: 'storage' });
  await run(admin, 'location.generate', { warehouseCode: wh, zoneCode: 'TRAS', role: 'storage', aisles: ['T'], racks: t.racksTras, levels: 4, positions: 4 });
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'PISO', name: 'Piso de venta', kind: 'pick' });
  const gondolas = Array.from({ length: t.gondolas }, (_, g) => `G${pad(g + 1)}`);
  await run(admin, 'location.generate', { warehouseCode: wh, zoneCode: 'PISO', role: 'pick', aisles: gondolas, racks: t.tramos, levels: t.nivelesPiso, positions: t.frentes });
  // Lo que se vende sale del piso; la trastienda solo surte por reabasto.
  await run(admin, 'setting.set', { key: 'outbound.allow_pick_from_storage', scopeKind: 'warehouse', scopeCode: wh, value: false });
  // Perecederos: primero lo que caduca antes, y no se vende con menos de 1 día.
  await run(admin, 'item_class.create', { code: `${wh}-PEREC`, name: 'Perecederos de tienda' });
  await run(admin, 'setting.set', { key: 'outbound.allocation_strategy', scopeKind: 'item_class', scopeCode: `${wh}-PEREC`, value: 'FEFO' });
  await run(admin, 'setting.set', { key: 'outbound.min_remaining_shelf_life_days', scopeKind: 'item_class', scopeCode: `${wh}-PEREC`, value: 1 });
  // Acomodo: los abarrotes del CEDIS van a la trastienda (consolidando); pan y leche, directo a su frente.
  await run(admin, 'setting.set', { key: 'inbound.putaway_strategy', scopeKind: 'warehouse', scopeCode: wh, value: ['consolidate', 'empty_location'] });
  await run(admin, 'setting.set', { key: 'inbound.putaway_zone_codes', scopeKind: 'warehouse', scopeCode: wh, value: ['TRAS'] });
  await run(admin, 'setting.set', { key: 'inbound.putaway_strategy', scopeKind: 'item_class', scopeCode: `${wh}-PEREC`, value: ['fixed_location', 'consolidate'] });
  await run(admin, 'setting.set', { key: 'inbound.putaway_zone_codes', scopeKind: 'item_class', scopeCode: `${wh}-PEREC`, value: ['PISO'] });

  const piso = (await services.sql<{ code: string }[]>`
    SELECT l.code FROM wms.location l JOIN wms.warehouse w ON w.id = l.warehouse_id WHERE w.code = ${wh} AND l.role = 'pick' ORDER BY l.pick_sequence`).map((r) => r.code);
  const tras = (await services.sql<{ code: string }[]>`
    SELECT l.code FROM wms.location l JOIN wms.warehouse w ON w.id = l.warehouse_id WHERE w.code = ${wh} AND l.role = 'storage' ORDER BY l.pick_sequence`).map((r) => r.code);

  const encargado = await crearUsuario(services, admin, { username: `${wh.toLowerCase()}_encargado`, roles: ['supervisor'], warehouseCodes: [wh], passwords });
  const auxiliar = await crearUsuario(services, admin, { username: `${wh.toLowerCase()}_auxiliar`, roles: ['operator'], warehouseCodes: [wh], passwords });

  // Catálogo: cada artículo tiene su frente fijo en una góndola (fixed_location).
  const skus: string[] = [];
  const perecederos = new Set<string>();
  const items: Record<string, unknown>[] = [];
  for (let k = 0; k < t.articulos; k++) {
    const sku = `${wh}-${pad(k + 1, 5)}`;
    const perecedero = k % 7 === 6;
    skus.push(sku);
    if (perecedero) perecederos.add(sku);
    items.push({
      sku, description: `${CATEGORIAS[k % CATEGORIAS.length]} #${k + 1}`, itemClassCode: perecedero ? `${wh}-PEREC` : undefined,
      lotControlled: perecedero, expiryControlled: perecedero, barcodes: [`7501${pad(k + 1, 9)}`],
      uoms: [{ uom: 'CJA', factor: 12 }], attributes: { fixed_location: piso[k % piso.length] },
    });
  }
  await cargaMigracion(services, admin, encargado, 'item.create', items, `${wh}-articulos.csv`);
  // Inventario inicial: un frente en el piso y, para abarrotes, cajas en la trastienda.
  const saldos: Record<string, unknown>[] = [];
  skus.forEach((sku, k) => {
    const lote = perecederos.has(sku);
    saldos.push({ warehouseCode: wh, locationCode: piso[k % piso.length], sku, qty: 8, ...(lote ? { lotCode: `L${k}A`, expiryDate: isoDays(4) } : {}) });
    saldos.push({ warehouseCode: wh, locationCode: tras[k % tras.length], sku, qty: 24, ...(lote ? { lotCode: `L${k}B`, expiryDate: isoDays(9) } : {}) });
  });
  await cargaMigracion(services, admin, encargado, 'inventory.load', saldos, `${wh}-inventario-inicial.csv`);
  // Mínimo y máximo de cada frente: debajo de 6 se reabastece hasta 14.
  await cargaMigracion(services, admin, encargado, 'replenish.rule_set',
    skus.map((sku, k) => ({ warehouseCode: wh, locationCode: piso[k % piso.length], sku, minQty: 6, maxQty: 14 })), `${wh}-reabasto.csv`);
  await run(admin, 'partner.create', { kind: 'supplier', code: `${wh}-PANIF`, name: 'Panificadora (proveedor directo)' });
  return { wh, admin, encargado, auxiliar, skus, perecederos, passwords };
}

export interface DiaStats { [paso: string]: number }

/** Un día de la tienda, con las dos personas: recibir, acomodar, vender, reabastecer, contar, mermas y una corrección. */
export async function diaTienda(services: Services, s: Tienda, t: TamanoTienda, dia = 1): Promise<DiaStats> {
  const run = ejecutor(services, s.encargado);
  const q = consulta(services);
  const { wh, encargado: enc, auxiliar: aux } = s;
  const stats: DiaStats = {};
  const inc = (k: string, n = 1) => (stats[k] = (stats[k] ?? 0) + n);
  const abarrotes = s.skus.filter((x) => !s.perecederos.has(x));
  const perecederos = s.skus.filter((x) => s.perecederos.has(x));

  // 1) Entrega del centro de distribución, con aviso (ASN).
  const asn = `CEDIS-${wh}-${dia}`;
  const lineasCedis = abarrotes.slice(0, t.lineasCedis).map((sku) => ({ sku, qty: 12 }));
  await run(enc, 'asn.create', { warehouseCode: wh, asnNumber: asn, lines: lineasCedis });
  const rec = await run<{ receiptId: string }>(aux, 'receipt.open', { warehouseCode: wh, dockLocationCode: 'REC-01', asnNumber: asn });
  const putaways: { taskId: string; to: string | null }[] = [];
  for (const l of lineasCedis) {
    const r = await run<{ putawayTaskId: string; suggestedLocation: string | null }>(aux, 'receipt.receive_line', { receiptId: rec.receiptId, sku: l.sku, qty: l.qty });
    putaways.push({ taskId: r.putawayTaskId, to: r.suggestedLocation });
    inc('recibido_cedis');
  }
  await run(aux, 'receipt.close', { receiptId: rec.receiptId });

  // 2) Proveedor directo (pan y leche): recepción ciega con lote y caducidad.
  const ciega = await run<{ receiptId: string }>(aux, 'receipt.open', { warehouseCode: wh, dockLocationCode: 'REC-01', note: 'Proveedor directo' });
  for (const [k, sku] of perecederos.slice(0, t.lineasProveedor).entries()) {
    const r = await run<{ putawayTaskId: string; suggestedLocation: string | null }>(aux, 'receipt.receive_line', {
      receiptId: ciega.receiptId, sku, qty: 6, lotCode: `D${dia}-${k}`, expiryDate: isoDays(6),
    });
    putaways.push({ taskId: r.putawayTaskId, to: r.suggestedLocation });
    inc('recibido_proveedor');
  }
  await run(aux, 'receipt.close', { receiptId: ciega.receiptId });

  // 3) Acomodo: lo recibido va a su frente (o a la trastienda si no cabe).
  for (const p of putaways) {
    await run(aux, 'putaway.confirm', { taskId: p.taskId, toLocationCode: p.to ?? 'T-01-01-01', ...(p.to ? {} : { overrideReason: 'Sin sugerencia' }) });
    inc('acomodado');
  }

  // 4) Venta del turno: llega del punto de venta como un pedido que sale por caja.
  const venta = `VENTA-${wh}-${dia}`;
  const vendidos = s.skus.slice(0, t.lineasVenta);
  const pedido = await run<{ id: string }>(enc, 'order.create', { warehouseCode: wh, orderNumber: venta, lines: vendidos.map((sku) => ({ sku, qty: 3 })) });
  const ola = await run<{ waveId: string }>(enc, 'wave.plan', { warehouseCode: wh, stagingLocationCode: 'CAJA-01', orderNumbers: [venta] });
  await run(enc, 'wave.release', { waveId: ola.waveId });
  inc('surtido_venta', await trabajarCola<{ id: string; from_location: string; sku: string; qty: number; done_qty: number; lot_code: string | null }>(services, aux, wh, 'pick',
    (p) => run(aux, 'pick.confirm', { taskId: p.id, locationCode: p.from_location, sku: p.sku, qty: p.qty - p.done_qty, lotCode: p.lot_code ?? undefined })));
  await run(enc, 'shipment.ship', { orderIds: [pedido.id], allowPartial: true });

  // 5) Reabasto del piso desde la trastienda.
  const rep = await run<{ tasksCreated: number }>(enc, 'replenish.generate', { warehouseCode: wh });
  inc('reabasto_tareas', rep.tasksCreated);
  inc('reabastecido', await trabajarCola<{ id: string; to_location: string }>(services, aux, wh, 'replenish',
    (r) => run(aux, 'replenish.confirm', { taskId: r.id, toLocationCode: r.to_location })));

  // 6) Conteo cíclico de algunos artículos; en uno falta una pieza (pide reconteo).
  const contar = s.skus.slice(t.lineasVenta, t.lineasVenta + t.articulosConteo);
  const plan = await run<{ planId: string }>(enc, 'count.plan_create', { warehouseCode: wh, name: `Conteo ${wh} día ${dia}`, by: 'items', skus: contar });
  // En la primera ubicación con existencias "falta" una pieza: el sistema pide
  // reconteo (tarea nueva en la misma ubicación) y el reconteo lo confirma.
  let conFaltante: string | null = null;
  inc('ubicaciones_contadas', await trabajarCola<{ id: string; from_location: string; group_id: string }>(services, aux, wh, 'count', async (tarea) => {
    const stock = await q<{ sku: string; lot_code: string | null; qty: number; status: string }[]>(aux, 'view.inventory', { warehouseCode: wh, locationCode: tarea.from_location });
    const lines = stock.filter((b) => b.status === 'available').map((b) => ({ sku: b.sku, lotCode: b.lot_code ?? undefined, qty: b.qty }));
    // El reconteo lo hace otra persona (regla del sistema): aquí, el encargado.
    const esReconteo = conFaltante !== null && conFaltante === tarea.from_location;
    if (lines.length && (conFaltante === null || esReconteo)) {
      if (esReconteo) inc('reconteo');
      conFaltante = tarea.from_location;
      lines[0]!.qty -= 1;
    }
    await run(esReconteo ? enc : aux, 'count.submit', { taskId: tarea.id, lines });
  }, (x) => x.group_id === plan.planId));
  await run(enc, 'count.apply_variances', { planId: plan.planId, note: `Conteo del día ${dia}` });

  // 7) Caducidad: lo que vence mañana sale del piso como merma.
  const porVencer = await q<{ location_code: string; sku: string; lot_code: string; free_qty: number; expiry_date: string }[]>(enc, 'view.inventory', { warehouseCode: wh, sku: perecederos[0] });
  const lote = porVencer.filter((b) => b.lot_code && b.free_qty > 0).sort((a, b) => String(a.expiry_date).localeCompare(String(b.expiry_date)))[0];
  if (lote) {
    await run(enc, 'inventory.adjust', { warehouseCode: wh, locationCode: lote.location_code, sku: lote.sku, lotCode: lote.lot_code, delta: -1, category: 'shrinkage', reasonCode: 'CADUCO', note: 'Vence mañana' });
    inc('merma_caducidad');
  }

  // 8) Error humano: el auxiliar mueve 5 y eran 2; lo corrige sin que cuente como faltante.
  const b = (await q<{ location_code: string; sku: string; free_qty: number; lot_code: string | null }[]>(aux, 'view.inventory', { warehouseCode: wh, locationCode: 'T-01-01-01' }))
    .find((x) => !x.lot_code && x.free_qty >= 5);
  if (b) {
    const mv = await run<{ movementId: number }>(aux, 'inventory.move', { warehouseCode: wh, fromLocationCode: b.location_code, toLocationCode: 'MERMA-01', sku: b.sku, qty: 5 });
    await run(aux, 'movement.correct', { movementId: mv.movementId, reason: 'Capturé 5 y eran 2', replacement: { qty: 2 } });
    inc('correccion');
  }
  return stats;
}

// ---------------------------------------------------------------------
// 2. Plaza comercial
// ---------------------------------------------------------------------
// Un solo almacén (la plaza) con un muelle compartido. Cada inquilino es un
// dueño de inventario con su local (zona con trastienda y piso) que solo
// acepta lo suyo. El personal del muelle (de la plaza) recibe para todos; el
// personal de cada inquilino solo ve y mueve lo suyo; la plaza le cobra a cada
// inquilino por recibir y guardar.

export interface Inquilino { code: string; operador: Actor; encargado: Actor; skus: string[] }
export interface Plaza { wh: string; admin: Actor; administracion: Actor; muelle: Actor; inquilinos: Inquilino[]; passwords: Record<string, string> }

export async function seedPlaza(services: Services, admin: Actor, t: TamanoPlaza, wh = 'PLZ'): Promise<Plaza> {
  const run = ejecutor(services);
  const passwords: Record<string, string> = {};
  const p = wh.toLowerCase();
  await run(admin, 'warehouse.create', { code: wh, name: 'Plaza comercial (demo)' });
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'MUELLE', name: 'Muelle compartido', kind: 'dock' });
  for (let m = 1; m <= t.muelles; m++) await run(admin, 'location.create', { warehouseCode: wh, zoneCode: 'MUELLE', code: `MUE-${pad(m)}`, role: 'receiving' });
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'SALIDA', name: 'Salida de mercancía', kind: 'staging' });
  await run(admin, 'location.create', { warehouseCode: wh, zoneCode: 'SALIDA', code: 'SAL-01', role: 'shipping' });

  const administracion = await crearUsuario(services, admin, { username: `${p}_administracion`, roles: ['supervisor'], warehouseCodes: [wh], passwords });
  const muelle = await crearUsuario(services, admin, { username: `${p}_muelle`, roles: ['operator'], warehouseCodes: [wh], passwords });

  const inquilinos: Inquilino[] = [];
  for (let n = 1; n <= t.inquilinos; n++) {
    const code = `L${pad(n)}`;
    await run(admin, 'owner.create', { code, name: `Local ${pad(n)} (inquilino demo)` });
    await run(admin, 'zone.create', { warehouseCode: wh, code, name: `Local ${pad(n)}`, kind: 'storage' });
    await run(admin, 'location.generate', { warehouseCode: wh, zoneCode: code, role: 'storage', aisles: [`${code}T`], racks: 2, levels: 3, positions: 2 });
    await run(admin, 'location.generate', { warehouseCode: wh, zoneCode: code, role: 'pick', aisles: [`${code}P`], racks: 2, levels: 2, positions: 2 });
    // El local solo acepta inventario de su inquilino, y lo del inquilino se acomoda en su local.
    await run(admin, 'setting.set', { key: 'inventory.location_owner_codes', scopeKind: 'zone', scopeCode: code, warehouseCode: wh, value: [code] });
    await run(admin, 'setting.set', { key: 'inbound.putaway_zone_codes', scopeKind: 'owner', scopeCode: code, value: [code] });
    // Tarifas que la plaza le cobra al inquilino.
    await run(admin, 'billing.rate_set', { ownerCode: code, event: 'receive_unit', rate: 0.5, validFrom: isoDays(-30) });
    await run(admin, 'billing.rate_set', { ownerCode: code, event: 'storage_unit_day', rate: 0.02, validFrom: isoDays(-30) });
    const operador = await crearUsuario(services, admin, { username: `${p}_${code.toLowerCase()}`, roles: ['operator'], warehouseCodes: [wh], ownerCodes: [code], passwords });
    const encargado = await crearUsuario(services, admin, { username: `${p}_${code.toLowerCase()}_enc`, roles: ['supervisor'], warehouseCodes: [wh], ownerCodes: [code], passwords });
    inquilinos.push({ code, operador, encargado, skus: [] });
  }

  // Catálogo e inventario inicial por inquilino (una carga de migración para toda la plaza).
  const items: Record<string, unknown>[] = [];
  const saldos: Record<string, unknown>[] = [];
  const reglas: Record<string, unknown>[] = [];
  for (const [n, inq] of inquilinos.entries()) {
    for (let k = 0; k < t.articulosPorInquilino; k++) {
      const sku = `${inq.code}-${pad(k + 1, 4)}`;
      inq.skus.push(sku);
      const pick = `${inq.code}P-${pad((k % 2) + 1)}-${pad((Math.floor(k / 2) % 2) + 1)}-${pad((Math.floor(k / 4) % 2) + 1)}`;
      const tras = `${inq.code}T-${pad((k % 2) + 1)}-${pad((Math.floor(k / 2) % 3) + 1)}-${pad((Math.floor(k / 6) % 2) + 1)}`;
      items.push({ sku, description: `${CATEGORIAS[k % CATEGORIAS.length]} (${inq.code})`, ownerCode: inq.code, barcodes: [`7502${pad(n + 1, 3)}${pad(k + 1, 6)}`] });
      saldos.push({ warehouseCode: wh, locationCode: pick, sku, ownerCode: inq.code, qty: 6 });
      saldos.push({ warehouseCode: wh, locationCode: tras, sku, ownerCode: inq.code, qty: 20 });
      reglas.push({ warehouseCode: wh, locationCode: pick, sku, minQty: 4, maxQty: 10 });
    }
  }
  await cargaMigracion(services, admin, administracion, 'item.create', items, `${wh}-articulos.csv`);
  await cargaMigracion(services, admin, administracion, 'inventory.load', saldos, `${wh}-inventario-inicial.csv`);
  await cargaMigracion(services, admin, administracion, 'replenish.rule_set', reglas, `${wh}-reabasto.csv`);
  return { wh, admin, administracion, muelle, inquilinos, passwords };
}

/**
 * Un día de un inquilino: el muelle recibe lo suyo en el muelle compartido,
 * su personal acomoda, vende, reabastece y cuenta su local.
 * Devuelve cuántas operaciones hizo y la latencia de cada una (ms).
 */
export async function diaInquilino(services: Services, s: Plaza, inq: Inquilino, t: TamanoPlaza, dia = 1, lat?: number[]): Promise<DiaStats> {
  const base = ejecutor(services, s.administracion);
  const run = async <T = any>(a: Actor, n: string, i: unknown) => {
    const t0 = performance.now();
    try { return await base<T>(a, n, i); } finally { lat?.push(performance.now() - t0); }
  };
  const qq = consulta(services);
  const q = async <T = any>(a: Actor, n: string, i: unknown) => {
    const t0 = performance.now();
    try { return await qq<T>(a, n, i); } finally { lat?.push(performance.now() - t0); }
  };
  const stats: DiaStats = {};
  const inc = (k: string, n = 1) => (stats[k] = (stats[k] ?? 0) + n);
  const { wh } = s;
  const n = s.inquilinos.indexOf(inq);
  const dock = `MUE-${pad((n % (t.muelles)) + 1)}`;

  // 1) Recepción en el muelle compartido (la hace el personal de la plaza).
  const rec = await run<{ receiptId: string }>(s.muelle, 'receipt.open', { warehouseCode: wh, dockLocationCode: dock, ownerCode: inq.code, note: `Día ${dia}` });
  for (const sku of inq.skus.slice(0, t.lineasRecepcion)) {
    await run(s.muelle, 'receipt.receive_line', { receiptId: rec.receiptId, sku, qty: 4 });
    inc('recibido');
  }
  await run(s.muelle, 'receipt.close', { receiptId: rec.receiptId });

  // 2) El inquilino acomoda en su local lo que el muelle recibió.
  inc('acomodado', await trabajarCola<{ id: string; to_location: string }>(services, inq.operador, wh, 'putaway',
    (tk) => run(inq.operador, 'putaway.confirm', { taskId: tk.id, toLocationCode: tk.to_location })));

  // 3) Venta del día (el encargado del local la registra; el operador surte).
  const venta = `VENTA-${inq.code}-${dia}`;
  const pedido = await run<{ id: string }>(inq.encargado, 'order.create', { warehouseCode: wh, orderNumber: venta, ownerCode: inq.code, lines: inq.skus.slice(0, t.lineasVenta).map((sku) => ({ sku, qty: 2 })) });
  const ola = await run<{ waveId: string }>(inq.encargado, 'wave.plan', { warehouseCode: wh, stagingLocationCode: 'SAL-01', orderNumbers: [venta] });
  await run(inq.encargado, 'wave.release', { waveId: ola.waveId });
  inc('surtido', await trabajarCola<{ id: string; from_location: string; sku: string; qty: number; done_qty: number }>(services, inq.operador, wh, 'pick',
    (p) => run(inq.operador, 'pick.confirm', { taskId: p.id, locationCode: p.from_location, sku: p.sku, qty: p.qty - p.done_qty })));
  await run(inq.encargado, 'shipment.ship', { orderIds: [pedido.id], allowPartial: true });

  // 4) Reabasto de su piso.
  await run(inq.encargado, 'replenish.generate', { warehouseCode: wh });
  inc('reabastecido', await trabajarCola<{ id: string; to_location: string }>(services, inq.operador, wh, 'replenish',
    (r) => run(inq.operador, 'replenish.confirm', { taskId: r.id, toLocationCode: r.to_location })));

  // 5) Conteo de su piso.
  const plan = await run<{ planId: string }>(inq.encargado, 'count.plan_create', { warehouseCode: wh, name: `Conteo ${inq.code} día ${dia}`, by: 'locations', locationCodes: [`${inq.code}P-01-01-01`, `${inq.code}P-02-01-01`] });
  // Las tareas de conteo de otros locales se ven (son por ubicación, sin dueño), pero solo trabaja las de su plan.
  inc('contado', await trabajarCola<{ id: string; from_location: string; group_id: string }>(services, inq.operador, wh, 'count', async (tk) => {
    const stock = await q<{ sku: string; qty: number }[]>(inq.operador, 'view.inventory', { warehouseCode: wh, locationCode: tk.from_location });
    await run(inq.operador, 'count.submit', { taskId: tk.id, lines: stock.map((b) => ({ sku: b.sku, qty: b.qty })) });
  }, (x) => x.group_id === plan.planId));
  await run(inq.encargado, 'count.apply_variances', { planId: plan.planId, note: 'Conteo del local' });

  // 6) Lo que ve en pantalla (para medir).
  await q(inq.operador, 'view.inventory', { warehouseCode: wh });
  await q(inq.encargado, 'view.movements', { warehouseCode: wh, limit: 100 });
  return stats;
}

// ---------------------------------------------------------------------
// 3. Almacén o centro de distribución
// ---------------------------------------------------------------------
// Decenas de miles de artículos y ubicaciones, migración por archivo, olas
// grandes y muchos operadores a la vez tomando tareas de la misma cola.

export interface Almacen { wh: string; admin: Actor; supervisor: Actor; operadores: Actor[]; skus: string[]; passwords: Record<string, string> }

export async function seedAlmacen(services: Services, admin: Actor, t: TamanoAlmacen, wh = 'CDA', log: (m: string) => void = () => {}): Promise<Almacen> {
  const run = ejecutor(services);
  const passwords: Record<string, string> = {};
  const p = wh.toLowerCase();
  await run(admin, 'warehouse.create', { code: wh, name: 'Centro de distribución (demo)' });
  for (const [code, name, kind, loc, role] of [['DOCK', 'Andenes', 'dock', 'AND-01', 'receiving'], ['SHIP', 'Embarque', 'staging', 'EMB-01', 'staging']] as const) {
    await run(admin, 'zone.create', { warehouseCode: wh, code, name, kind });
    await run(admin, 'location.create', { warehouseCode: wh, zoneCode: code, code: loc, role });
  }
  await run(admin, 'location.create', { warehouseCode: wh, zoneCode: 'DOCK', code: 'AND-02', role: 'receiving' });
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'STO', name: 'Rack selectivo', kind: 'storage' });
  const letras = (n: number, desde = 0) => Array.from({ length: n }, (_, k) => `S${pad(k + 1 + desde)}`);
  await run(admin, 'location.generate', { warehouseCode: wh, zoneCode: 'STO', role: 'storage', aisles: letras(t.pasillosSto), racks: t.racksSto, levels: t.nivelesSto, positions: t.posicionesSto });
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'PICK', name: 'Surtido de piezas', kind: 'pick' });
  await run(admin, 'location.generate', { warehouseCode: wh, zoneCode: 'PICK', role: 'pick', aisles: Array.from({ length: t.pasillosPick }, (_, k) => `P${pad(k + 1)}`), racks: t.racksPick, levels: t.nivelesPick, positions: t.posicionesPick });
  log('ubicaciones listas');

  const supervisor = await crearUsuario(services, admin, { username: `${p}_supervisor`, roles: ['supervisor'], warehouseCodes: [wh], passwords });
  const operadores: Actor[] = [];
  for (let k = 1; k <= t.operadores; k++) operadores.push(await crearUsuario(services, admin, { username: `${p}_op${pad(k)}`, roles: ['operator'], warehouseCodes: [wh], passwords }));

  const sto = (await services.sql<{ code: string }[]>`
    SELECT l.code FROM wms.location l JOIN wms.warehouse w ON w.id = l.warehouse_id WHERE w.code = ${wh} AND l.role = 'storage' ORDER BY l.pick_sequence`).map((r) => r.code);
  const pick = (await services.sql<{ code: string }[]>`
    SELECT l.code FROM wms.location l JOIN wms.warehouse w ON w.id = l.warehouse_id WHERE w.code = ${wh} AND l.role = 'pick' ORDER BY l.pick_sequence`).map((r) => r.code);
  const skus = Array.from({ length: t.articulos }, (_, k) => `${wh}-${pad(k + 1, 6)}`);
  await cargaMigracion(services, admin, supervisor, 'item.create',
    skus.map((sku, k) => ({ sku, description: `${CATEGORIAS[k % CATEGORIAS.length]} cód. ${k + 1}`, barcodes: [`7503${pad(k + 1, 9)}`], uoms: [{ uom: 'CJA', factor: 6 }] })), `${wh}-articulos.csv`);
  log(`${skus.length} artículos cargados`);
  // Cada artículo en una ubicación de rack; los de más movimiento (los primeros) también en surtido.
  const saldos: Record<string, unknown>[] = skus.map((sku, k) => ({ warehouseCode: wh, locationCode: sto[k % sto.length], sku, qty: 120 }));
  const rapidos = Math.min(pick.length, skus.length);
  for (let k = 0; k < rapidos; k++) saldos.push({ warehouseCode: wh, locationCode: pick[k], sku: skus[k], qty: 30 });
  await cargaMigracion(services, admin, supervisor, 'inventory.load', saldos, `${wh}-inventario-inicial.csv`);
  await cargaMigracion(services, admin, supervisor, 'replenish.rule_set',
    skus.slice(0, rapidos).map((sku, k) => ({ warehouseCode: wh, locationCode: pick[k], sku, minQty: 10, maxQty: 40 })), `${wh}-reabasto.csv`);
  log(`${saldos.length} saldos y ${rapidos} reglas de reabasto cargados`);
  return { wh, admin, supervisor, operadores, skus, passwords };
}

/** Pedidos para una ola del almacén (los surten los artículos de más movimiento). */
export async function pedidosAlmacen(services: Services, s: Almacen, t: TamanoAlmacen, dia = 1): Promise<string[]> {
  const run = ejecutor(services, s.admin);
  const rapidos = Math.min(s.skus.length, t.pasillosPick * t.racksPick * t.nivelesPick * t.posicionesPick);
  const numeros: string[] = [];
  await pool([...Array(t.pedidos).keys()], 8, async (o) => {
    const num = `${s.wh}-P${dia}-${pad(o + 1, 5)}`;
    await run(s.supervisor, 'order.create', {
      warehouseCode: s.wh, orderNumber: num,
      lines: Array.from({ length: t.lineasPedido }, (_, l) => ({ sku: s.skus[(o * t.lineasPedido + l) % rapidos]!, qty: 1 + ((o + l) % 3) })),
    });
    numeros.push(num);
  });
  return numeros;
}

/**
 * Los operadores trabajan la cola a la vez, como con la terminal: cada uno
 * pide "mi siguiente tarea" (task.next, que nunca da la misma a dos) y la
 * confirma. Mide también "mis tareas", que es la lista que ve en pantalla.
 * Si aun así dos chocan (por ejemplo, alguien tomó la tarea a mano), se
 * cuenta como choque y sigue con otra.
 */
export async function operadoresSurten(services: Services, s: Almacen, opts: { lat?: number[]; latConsulta?: number[] } = {}) {
  const run = ejecutor(services);
  const q = consulta(services);
  let hechas = 0;
  let choques = 0;
  await Promise.all(s.operadores.map(async (op, k) => {
    for (let vuelta = 0; ; vuelta++) {
      // De vez en cuando revisa su lista en pantalla (no en cada tarea).
      if (vuelta % 10 === k % 10) {
        const t0 = performance.now();
        await q(op, 'view.my_tasks', { warehouseCode: s.wh, kind: 'pick' });
        opts.latConsulta?.push(performance.now() - t0);
      }
      const t0 = performance.now();
      const { task: tk } = await run<{ task: { id: string; from_location: string; sku: string; qty: number; done_qty: number } | null }>(op, 'task.next', { warehouseCode: s.wh, kind: 'pick' });
      if (!tk) return;
      try {
        await run(op, 'pick.confirm', { taskId: tk.id, locationCode: tk.from_location, sku: tk.sku, qty: tk.qty - tk.done_qty });
        opts.lat?.push(performance.now() - t0);
        hechas += 1;
      } catch (err) {
        const code = (err as { code?: string }).code;
        if (code === 'forbidden' || code === 'conflict') { choques += 1; continue; }
        throw err;
      }
    }
  }));
  return { hechas, choques };
}
