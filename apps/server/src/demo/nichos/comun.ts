// Piezas comunes de los escenarios por nicho (farmacia, cadena fría, moda,
// refacciones...). Cada escenario monta un almacén con sus reglas y corre un
// día de operación usando SOLO comandos del sistema, como lo haría la gente
// en piso: si algo no se puede hacer con comandos, el escenario lo delata.
import { randomBytes } from 'node:crypto';
import type { Services } from '../../modules/index.js';
import { loadUserActor } from '../../security/actors.js';
import type { Actor } from '../../core/types.js';
import { cargaMigracion, consulta, ejecutor, trabajarCola } from '../escalas.js';
import { atributosItem, codigoInterno, type ProductoReal } from './productos.js';
import { NORMAS_SEGURIDAD_DEMO } from '../niches.js';

export type Tamano = 'ci' | 'completo';
/** Cuántas veces pasó cada paso del día y los mensajes de las excepciones que el sistema detuvo. */
export interface DiaStats { mensajes: string[]; [paso: string]: number | string[] }

/** Las personas del escenario. Nadie aprueba lo suyo: el supervisor aprueba lo del operador y viceversa. */
export interface Equipo {
  admin: Actor;
  supervisor: Actor;
  operador: Actor;
  /** Responsable de calidad (o sanitario): libera cuarentenas y retenciones. */
  calidad: Actor;
  passwords: Record<string, string>;
}

export const isoDias = (dias: number) => new Date(Date.now() + dias * 86_400_000).toISOString().slice(0, 10);
const password = () => `${randomBytes(9).toString('base64url')}-Nicho1`;

export async function crearUsuario(services: Services, admin: Actor, username: string, roles: string[], wh: string, passwords: Record<string, string>): Promise<Actor> {
  const pw = password();
  const res = await ejecutor(services)<{ id: string }>(admin, 'user.create', {
    username, displayName: username, password: pw, roles, warehouseCodes: [wh], allWarehouses: false, mustChangePassword: true,
  });
  passwords[username] = pw;
  return (await loadUserActor(services.sql, res.id))!;
}

/** Supervisor, operador y responsable de calidad del almacén. */
export async function montarEquipo(services: Services, admin: Actor, wh: string): Promise<Equipo> {
  const passwords: Record<string, string> = {};
  const p = wh.toLowerCase();
  const supervisor = await crearUsuario(services, admin, `${p}_supervisor`, ['supervisor'], wh, passwords);
  const operador = await crearUsuario(services, admin, `${p}_operador`, ['operator'], wh, passwords);
  const calidad = await crearUsuario(services, admin, `${p}_calidad`, ['supervisor'], wh, passwords);
  return { admin, supervisor, operador, calidad, passwords };
}

/**
 * Lo que todo almacén tiene: andén de recepción, mesa de preparación y
 * empaque, embarque y devoluciones. Las zonas propias del nicho las agrega
 * cada escenario.
 */
export async function montarAlmacen(services: Services, admin: Actor, wh: string, nombre: string) {
  const run = ejecutor(services);
  await run(admin, 'warehouse.create', { code: wh, name: nombre });
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'AND', name: 'Andenes', kind: 'dock' });
  await run(admin, 'location.create', { warehouseCode: wh, zoneCode: 'AND', code: 'REC-01', role: 'receiving' });
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'SAL', name: 'Preparación y embarque', kind: 'staging' });
  await run(admin, 'location.create', { warehouseCode: wh, zoneCode: 'SAL', code: 'PREP-01', role: 'staging' });
  await run(admin, 'location.create', { warehouseCode: wh, zoneCode: 'SAL', code: 'EMB-01', role: 'shipping' });
  await run(admin, 'zone.create', { warehouseCode: wh, code: 'DEV', name: 'Devoluciones y rechazos', kind: 'storage' });
  await run(admin, 'location.create', { warehouseCode: wh, zoneCode: 'DEV', code: 'DEV-01', role: 'returns' });
  // Normas de seguridad por ubicación de la demo (pesados del nivel 2 hacia
  // abajo, estiba de 180 cm): de fábrica vienen apagadas. Van por almacén
  // porque cada nicho es su propia organización. Sin racks con altura, aquí no
  // se pone la placa del montacargas (ver demo/niches.ts).
  for (const [key, value] of Object.entries(NORMAS_SEGURIDAD_DEMO)) await run(admin, 'setting.set', { key, scopeKind: 'warehouse', scopeCode: wh, value });
}

/**
 * Tarimas reales del catálogo de cajas: la americana (GMA, 48 x 40 in =
 * 121.9 x 101.6 cm) y la europea (120 x 80 cm). Medidas de piso según
 * Mecalux (ver docs/procesos/nichos.md). La altura máxima de carga y el peso
 * máximo son POLÍTICA de la demo (lo que deja pasar el claro del rack y lo
 * que aguanta la tarima en carga dinámica, 900 a 1,270 kg según la misma
 * fuente): cada almacén los ajusta.
 */
export async function catalogoTarimas(services: Services, admin: Actor) {
  const run = ejecutor(services);
  const existentes = await consulta(services)<{ code: string }[]>(admin, 'view.carton_types', {});
  const tiene = new Set(existentes.map((c) => c.code));
  if (!tiene.has('TAR-GMA')) {
    await run(admin, 'carton.type_set', { code: 'TAR-GMA', name: 'Tarima americana 48 x 40 in', kind: 'pallet', lengthCm: 121.9, widthCm: 101.6, heightCm: 150, maxWeightKg: 900, tareKg: 0 });
  }
  if (!tiene.has('TAR-EUR')) {
    await run(admin, 'carton.type_set', { code: 'TAR-EUR', name: 'Tarima europea 120 x 80 cm', kind: 'pallet', lengthCm: 120, widthCm: 80, heightCm: 150, maxWeightKg: 900, tareKg: 0 });
  }
}

/** Entrada de item.create a partir de un producto real (más lo propio del nicho). */
export function itemInput(p: ProductoReal, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    sku: p.sku, description: `${p.marca} ${p.descripcion} (${p.presentacion})`.slice(0, 200), baseUom: p.unidad ?? 'PZA',
    lotControlled: !!(p.lote || p.caducidad), expiryControlled: !!p.caducidad, serialControlled: !!p.serie,
    weightKg: p.pesoKg, lengthCm: p.largoCm, widthCm: p.anchoCm, heightCm: p.altoCm,
    temperatureClass: p.temperatura ?? 'ambient', hazardClass: p.peligro, controlled: !!p.controlado,
    barcodes: [codigoInterno(p.sku)], attributes: atributosItem(p),
    ...extra,
  };
}

export interface LineaRecibida { sku: string; putawayTaskId: string; sugerida: string | null; inspeccion: string | null; estado: string }

/** Recibe en el andén línea por línea (como en la pistola) y regresa las tareas de acomodo. */
export async function recibir(services: Services, op: Actor, aprobador: Actor, p: {
  wh: string; asnNumber?: string; ownerCode?: string; note?: string; cerrar?: boolean;
  lineas: Record<string, unknown>[];
}): Promise<{ receiptId: string; lineas: LineaRecibida[] }> {
  const run = ejecutor(services, aprobador);
  const rec = await run<{ receiptId: string }>(op, 'receipt.open', {
    warehouseCode: p.wh, dockLocationCode: 'REC-01', asnNumber: p.asnNumber, ownerCode: p.ownerCode, note: p.note,
  });
  const lineas: LineaRecibida[] = [];
  for (const l of p.lineas) {
    const r = await run<{ putawayTaskId: string; suggestedLocation: string | null; inspectionNumber: string | null; status: string }>(
      op, 'receipt.receive_line', { receiptId: rec.receiptId, ...l });
    lineas.push({ sku: String(l.sku), putawayTaskId: r.putawayTaskId, sugerida: r.suggestedLocation, inspeccion: r.inspectionNumber, estado: r.status });
  }
  if (p.cerrar !== false) await run(op, 'receipt.close', { receiptId: rec.receiptId });
  return { receiptId: rec.receiptId, lineas };
}

/** Acomoda todas las tareas abiertas del almacén a su destino sugerido (lo que hace el montacarguista). */
export async function acomodarTodo(services: Services, op: Actor, aprobador: Actor, wh: string): Promise<number> {
  const run = ejecutor(services, aprobador);
  return trabajarCola<{ id: string; to_location: string | null }>(services, op, wh, 'putaway', async (t) => {
    if (!t.to_location) throw new Error(`La tarea de acomodo ${t.id} no tiene destino sugerido: revisa zonas y reglas del nicho.`);
    await run(op, 'putaway.confirm', { taskId: t.id, toLocationCode: t.to_location });
  });
}

/** Libera por calidad todas las inspecciones pendientes (dictamen aprobado). */
export async function liberarInspecciones(services: Services, calidad: Actor, wh: string, filtro: (sku: string) => boolean = () => true): Promise<number> {
  const run = ejecutor(services);
  const pend = await consulta(services)<{ id: string; sku: string }[]>(calidad, 'view.inspections', { warehouseCode: wh, status: 'pending' });
  let n = 0;
  for (const i of pend.filter((x) => filtro(x.sku))) {
    await run(calidad, 'receipt.inspection_decide', { inspectionId: i.id, result: 'approved', note: 'Certificado de análisis revisado' });
    n += 1;
  }
  return n;
}

/**
 * Planea y libera una ola con los pedidos dados y surte sus tareas. Como en
 * la pistola, después de cada tarea se vuelve a pedir la lista: una excepción
 * (ubicación vacía, faltante) puede reasignar o cerrar otras tareas.
 */
export async function surtirOla(services: Services, sup: Actor, op: Actor, wh: string, pedidos: string[], hacer?: (t: TareaSurtido) => Promise<boolean>): Promise<{ waveId: string; surtidas: number }> {
  const run = ejecutor(services, sup);
  const q = consulta(services);
  const ola = await run<{ waveId: string }>(sup, 'wave.plan', { warehouseCode: wh, stagingLocationCode: 'PREP-01', orderNumbers: pedidos, maxOrders: pedidos.length });
  await run(sup, 'wave.release', { waveId: ola.waveId });
  let surtidas = 0;
  for (let vuelta = 0; vuelta < 100_000; vuelta++) {
    const t = (await q<TareaSurtido[]>(op, 'view.my_tasks', { warehouseCode: wh, kind: 'pick' })).find((x) => x.group_id === ola.waveId);
    if (!t) break;
    // Un escenario puede tomar una tarea para provocar su excepción (faltante, ubicación vacía...).
    if (!(hacer && (await hacer(t)))) {
      await run(op, 'pick.confirm', { taskId: t.id, locationCode: t.from_location, sku: t.sku, qty: t.qty - t.done_qty, lotCode: t.lot_code ?? undefined });
    }
    surtidas += 1;
  }
  return { waveId: ola.waveId, surtidas };
}
export interface TareaSurtido { id: string; from_location: string; sku: string; qty: number; done_qty: number; lot_code: string | null; group_id: string }

/** Empaca lo surtido de un pedido en una caja (o en varias si se dan grupos) y la cierra. */
export async function empacar(services: Services, op: Actor, orderId: string, caja: string, cartonTypeCode?: string): Promise<string> {
  const run = ejecutor(services);
  const q = consulta(services);
  const o = await q<{ lines: { sku: string; picked_qty: number; packed_qty: number }[]; allocations?: unknown }>(op, 'view.order', { orderId });
  // Lo refrigerado o congelado va en su propia caja (térmica): el cierre de caja
  // rechaza mezclar temperaturas. Se agrupan las líneas por clase de temperatura.
  const porTemperatura = new Map<string, { sku: string; qty: number }[]>();
  for (const l of o.lines) {
    const pendiente = Number(l.picked_qty) - Number(l.packed_qty);
    if (pendiente <= 0) continue;
    const [it] = (await q<{ sku: string; temperature_class: string | null }[]>(op, 'view.items', { search: l.sku, limit: 20 })).filter((x) => x.sku === l.sku);
    const clase = it?.temperature_class ?? 'ambient';
    porTemperatura.set(clase, [...(porTemperatura.get(clase) ?? []), { sku: l.sku, qty: pendiente }]);
  }
  let primera = '';
  let n = 0;
  for (const lineas of porTemperatura.values()) {
    n += 1;
    const box = await run<{ containerId: string }>(op, 'pack.open', { orderId, containerCode: n === 1 ? caja : `${caja}-${n}`, cartonTypeCode });
    for (const l of lineas) await run(op, 'pack.add', { containerId: box.containerId, sku: l.sku, qty: l.qty });
    await run(op, 'pack.close', { containerId: box.containerId });
    primera ||= box.containerId;
  }
  await run(op, 'pack.finish', { orderId });
  return primera;
}

/** Conteo cíclico de algunos artículos, sin diferencias salvo las que se indiquen (sku -> piezas de menos). */
export async function contar(services: Services, sup: Actor, op: Actor, wh: string, skus: string[], faltan: Record<string, number> = {}): Promise<{ planId: string; ubicaciones: number }> {
  const run = ejecutor(services, sup);
  const q = consulta(services);
  const plan = await run<{ planId: string }>(sup, 'count.plan_create', { warehouseCode: wh, name: `Conteo cíclico ${wh}`, by: 'items', skus });
  const ubicaciones = await trabajarCola<{ id: string; from_location: string; group_id: string }>(services, op, wh, 'count', async (t) => {
    const stock = await q<{ sku: string; lot_code: string | null; serial: string | null; qty: number; status: string }[]>(op, 'view.inventory', { warehouseCode: wh, locationCode: t.from_location });
    const lines = stock.filter((b) => b.status === 'available').map((b) => {
      const menos = faltan[b.sku] ?? 0;
      if (menos) delete faltan[b.sku];
      return { sku: b.sku, lotCode: b.lot_code ?? undefined, serial: b.serial ?? undefined, qty: b.qty - menos };
    });
    await run(op, 'count.submit', { taskId: t.id, lines });
  }, (t) => t.group_id === plan.planId);
  return { planId: plan.planId, ubicaciones };
}

/** Espera que un comando falle; regresa el mensaje (para mostrar la excepción en la demo). */
export async function debeFallar(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
  throw new Error('Se esperaba que el sistema lo impidiera y lo dejó pasar.');
}

export { cargaMigracion, consulta, ejecutor, trabajarCola };
