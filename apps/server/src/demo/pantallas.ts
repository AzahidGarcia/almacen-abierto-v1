// Completa un almacén de demostración para que cada pantalla tenga algo real
// que mostrar en las capturas de los manuales: una recepción a medias, una
// carga con su remolque en el patio, una RMA, un LPN con tarima armada, una
// regla propia, un reporte guardado, un campo personalizado, etc.
//
// Se corre DESPUÉS de sembrar (pnpm db:seed + pnpm simulate, o pnpm seed:nicho):
//
//   pnpm demo:pantallas -- --almacen ALI --admin admin --supervisor supervisor --operador op_ali
//
// Igual que el resto de la demo, todo pasa por comandos del sistema (nada de
// SQL que escriba). Lo que se deja abierto a propósito (la recepción, la
// carga, el plan de conteo, un ajuste por aprobar) es para que se vea en las
// pantallas; no es un error.
import type { Services } from '../modules/index.js';
import type { Actor } from '../core/types.js';
import { consulta, ejecutor } from './escalas.js';
import { catalogoTarimas } from './nichos/comun.js';

export interface Personas { admin: Actor; supervisor: Actor; operador: Actor; operadorUsuario: string }

interface Existencia {
  location_code: string; zone_code: string; sku: string; lot_code: string | null; expiry_date: string | null;
  serial: string | null; status: string; qty: number; free_qty: number; lpn_code: string | null; owner_code: string;
}
interface Articulo {
  sku: string; lot_controlled: boolean; serial_controlled: boolean; expiry_controlled: boolean;
  temperature_class: string | null; hazard_class: string | null; controlled: boolean; owner_code: string;
}
interface Ubicacion { code: string; role: string; zone_code: string; units: number; locks: string[] | null; temperature_class: string | null }
interface Tarea { id: string; from_location: string; sku: string; qty: number; done_qty: number; lot_code: string | null; group_id: string }

const enMinutos = (m: number) => new Date(Date.now() + m * 60_000).toISOString();
// Cita "de hoy" en UTC (el día que muestra Andenes): en 20 minutos, salvo que
// eso ya caiga mañana (siembra después de las 23:40 UTC); entonces a las 23:59
// de hoy. Sin esto, una siembra cerca de la medianoche dejaba vacía la pantalla.
const citaDeHoy = () => {
  const finDeHoy = new Date(new Date().toISOString().slice(0, 10) + 'T23:59:00.000Z').getTime();
  return new Date(Math.min(Date.now() + 20 * 60_000, finDeHoy)).toISOString();
};
const enDias = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);

/** Temperatura que se captura al recibir según la clase del artículo. */
function temperaturaDe(a: Articulo): number | undefined {
  if (a.temperature_class === 'refrigerated') return 4;
  if (a.temperature_class === 'frozen') return -18;
  return undefined;
}

/** Lote y caducidad para recibir algo nuevo (solo si el artículo los pide). */
function loteNuevo(a: Articulo, sufijo: string): Record<string, string> {
  if (!a.lot_controlled && !a.expiry_controlled) return {};
  return { lotCode: `DEMO-${sufijo}`, expiryDate: enDias(300) };
}

export async function completarPantallas(services: Services, p: Personas, wh: string): Promise<Record<string, string | number>> {
  // El supervisor aprueba lo del operador y el administrador lo del supervisor (nadie aprueba lo suyo).
  // Si un comando falla, el mensaje dice cuál fue para encontrarlo rápido.
  const conNombre = (run: ReturnType<typeof ejecutor>) => async <T = any>(actor: Actor, name: string, input: unknown): Promise<T> => {
    try {
      return await run<T>(actor, name, input);
    } catch (e) {
      throw new Error(`${wh} · ${name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  };
  const comoAdmin = conNombre(ejecutor(services, p.supervisor));
  const comoSup = conNombre(ejecutor(services, p.admin));
  const comoOp = conNombre(ejecutor(services, p.supervisor));
  const q = consulta(services);
  const hecho: Record<string, string | number> = {};

  // ---------- Lo que ya hay en el almacén ----------
  const [almacen] = (await q<{ code: string; name: string }[]>(p.admin, 'view.warehouses', {})).filter((w) => w.code === wh);
  if (!almacen) throw new Error(`No encontré el almacén ${wh} para este usuario.`);
  const articulos = new Map((await q<Articulo[]>(p.admin, 'view.items', { limit: 1000 })).map((a) => [a.sku, a]));
  const existencias = (await q<Existencia[]>(p.admin, 'view.inventory', { warehouseCode: wh, limit: 1000 }))
    .filter((e) => e.status === 'available' && !e.serial && !e.lpn_code && articulos.has(e.sku));
  const ubicaciones = await q<Ubicacion[]>(p.admin, 'view.locations', { warehouseCode: wh, limit: 1000 });
  const rol = (r: string) => ubicaciones.filter((u) => u.role === r);
  const zonas = await q<{ code: string; kind: string }[]>(p.admin, 'view.zones', { warehouseCode: wh });
  const zonaAndenes = zonas.find((z) => z.kind === 'dock')?.code;
  const preparacion = rol('staging')[0]?.code;
  const devoluciones = rol('returns')[0]?.code;
  // Lo devuelto va a una ubicación de devoluciones de su misma temperatura (sin temperatura cuenta como ambiente).
  const devolucionPara = (a: Articulo) =>
    rol('returns').find((u) => (u.temperature_class ?? 'ambient') === (a.temperature_class ?? 'ambient'))?.code;
  if (!zonaAndenes || !preparacion || !devoluciones) throw new Error(`${wh} necesita una zona de andenes, una ubicación de preparación y una de devoluciones.`);

  // Artículo "sencillo" para lo que se demuestra: sin serie, a temperatura ambiente
  // y que no sea controlado ni peligroso (si no hay, el que tenga más existencia).
  const almacenaje = new Set([...rol('storage'), ...rol('pick')].map((u) => u.code));
  // Una ubicación con conteo pendiente no se surte (el sistema la aparta): se evita.
  const enConteo = new Set((await q<{ from_location: string | null }[]>(p.admin, 'view.tasks', { warehouseCode: wh, kind: 'count' }))
    .map((t) => t.from_location));
  const candidatos = existencias.filter((e) => almacenaje.has(e.location_code) && !enConteo.has(e.location_code) && e.free_qty >= 6)
    .sort((a, b) => b.free_qty - a.free_qty);
  const sencillo = (e: Existencia) => {
    const a = articulos.get(e.sku)!;
    return !a.serial_controlled && !a.controlled && !a.hazard_class && (a.temperature_class ?? 'ambient') === 'ambient';
  };
  const base = candidatos.find(sencillo) ?? candidatos.find((e) => !articulos.get(e.sku)!.serial_controlled);
  if (!base) throw new Error(`${wh} no tiene existencia suelta suficiente para armar la demo de pantallas.`);
  const art = articulos.get(base.sku)!;
  const otros = [...new Set(candidatos.map((e) => e.sku))].filter((s) => s !== base.sku && !articulos.get(s)!.serial_controlled);

  // ---------- Andenes: dos puertas, una de entrada y una de salida ----------
  await comoAdmin(p.admin, 'location.create', { warehouseCode: wh, zoneCode: zonaAndenes, code: 'PTA-01', role: 'receiving', kind: 'dock' });
  await comoAdmin(p.admin, 'location.create', { warehouseCode: wh, zoneCode: zonaAndenes, code: 'PTA-02', role: 'shipping', kind: 'dock' });
  // Transportista y proveedor: se reusan si el escenario del nicho ya los dio de alta.
  const socios = new Set((await q<{ code: string }[]>(p.admin, 'view.partners', {})).map((x) => x.code));
  const transportista = `${wh}-FLETES`;
  if (!socios.has(transportista)) await comoAdmin(p.admin, 'partner.create', { kind: 'carrier', code: transportista, name: 'Fletes del Valle (demo)' });
  const proveedor = `${wh}-PROV`;
  if (!socios.has(proveedor)) await comoAdmin(p.admin, 'partner.create', { kind: 'supplier', code: proveedor, name: 'Proveedor de la demo' });

  // ---------- Recepción: un ASN que no ha llegado y otro a medio recibir ----------
  const temp = temperaturaDe(art);
  await comoSup(p.supervisor, 'asn.create', {
    warehouseCode: wh, asnNumber: `ASN-${wh}-PEND`, supplierCode: proveedor, ownerCode: art.owner_code, expectedAt: enMinutos(24 * 60),
    lines: [{ sku: art.sku, qty: 24, ...loteNuevo(art, `${wh}-P`) }],
  });
  await comoSup(p.supervisor, 'asn.create', {
    warehouseCode: wh, asnNumber: `ASN-${wh}-ANDEN`, supplierCode: proveedor, ownerCode: art.owner_code,
    lines: [{ sku: art.sku, qty: 12, ...loteNuevo(art, `${wh}-A`) }],
  });
  const recibo = await comoOp<{ receiptId: string }>(p.operador, 'receipt.open', { warehouseCode: wh, dockLocationCode: 'PTA-01', asnNumber: `ASN-${wh}-ANDEN` });
  await comoOp(p.operador, 'receipt.receive_line', {
    receiptId: recibo.receiptId, sku: art.sku, qty: 6, ...loteNuevo(art, `${wh}-A`), ...(temp === undefined ? {} : { temperatureC: temp }),
  });
  hecho.recepcion = `ASN-${wh}-ANDEN abierto con 6 de 12`;

  // ---------- Olas: una plantilla ----------
  await comoSup(p.supervisor, 'wave.template_set', {
    warehouseCode: wh, code: 'MANANA', name: 'Ola de la mañana', pickMethod: 'discrete', stagingLocationCode: preparacion, maxOrders: 20, cutoffTime: '11:00',
  });

  // ---------- Empaque: un pedido surtido que espera caja ----------
  const surtido = `PED-${wh}-EMP`;
  await comoSup(p.supervisor, 'order.create', {
    warehouseCode: wh, orderNumber: surtido, ownerCode: art.owner_code, carrierCode: transportista,
    shipTo: { name: 'Cliente mostrador', city: 'Querétaro' }, lines: [{ sku: art.sku, qty: 2 }],
  });
  const ola = await comoSup<{ waveId: string }>(p.supervisor, 'wave.plan', { warehouseCode: wh, stagingLocationCode: preparacion, orderNumbers: [surtido] });
  await comoSup(p.supervisor, 'wave.release', { waveId: ola.waveId });
  for (let vuelta = 0; vuelta < 20; vuelta++) {
    const t = (await q<Tarea[]>(p.operador, 'view.my_tasks', { warehouseCode: wh, kind: 'pick' })).find((x) => x.group_id === ola.waveId);
    if (!t) break;
    await comoOp(p.operador, 'pick.confirm', { taskId: t.id, locationCode: t.from_location, sku: t.sku, qty: t.qty - t.done_qty, lotCode: t.lot_code ?? undefined });
  }
  const [emp] = await q<{ status: string }[]>(p.supervisor, 'view.orders', { warehouseCode: wh, search: surtido });
  if (emp?.status !== 'picked') throw new Error(`${wh}: el pedido ${surtido} quedó ${emp?.status ?? 'sin crear'} y no surtido; la pantalla Empaque quedaría vacía.`);
  hecho.empaque = surtido;

  // ---------- Trabajo VAS y cargas: un pedido abierto con etiquetado ----------
  const abierto = `PED-${wh}-CARGA`;
  const pedidoCarga = await comoSup<{ id: string }>(p.supervisor, 'order.create', {
    warehouseCode: wh, orderNumber: abierto, ownerCode: art.owner_code, carrierCode: transportista,
    shipTo: { name: 'Sucursal Norte', street: 'Av. Industria 120', city: 'Monterrey' }, lines: [{ sku: art.sku, qty: 3 }],
  });
  await comoSup(p.supervisor, 'vas.instruction_add', {
    orderId: pedidoCarga.id, kind: 'label', instructions: 'Etiqueta de precio del cliente en cada pieza', qty: 3,
  });
  const carga = await comoSup<{ loadId: string; loadNumber: string }>(p.supervisor, 'load.create', {
    warehouseCode: wh, carrierCode: transportista, vehicleType: 'dry_van', maxWeightKg: 12000, trailerNumber: `${wh}-R53`, plates: 'XA-12-345',
    dockLocationCode: 'PTA-02', departureFrom: enMinutos(180), departureTo: enMinutos(300),
    stops: [{ name: 'Cliente mostrador' }, { name: 'Sucursal Norte' }],
  });
  await comoSup(p.supervisor, 'load.assign', { loadId: carga.loadId, stopSequence: 1, orders: [{ orderNumber: surtido, palletPositions: 1 }] });
  await comoSup(p.supervisor, 'load.assign', { loadId: carga.loadId, stopSequence: 2, orders: [{ orderNumber: abierto, palletPositions: 1 }] });
  hecho.cargas = carga.loadNumber;
  hecho.pedidos = `${surtido} y ${abierto}`;

  // ---------- Control: programa de conteo y un plan abierto ----------
  // Va después de surtir: un conteo abierto aparta sus ubicaciones del surtido.
  await comoSup(p.supervisor, 'count.program_set', { warehouseCode: wh, name: `Programa ABC ${wh}`, aDays: 30, bDays: 60, cDays: 90 });
  await comoSup(p.supervisor, 'count.plan_create', { warehouseCode: wh, name: `Conteo cíclico de ${art.sku}`, by: 'items', skus: [art.sku] });
  hecho.control = 'programa ABC y un plan abierto';

  // ---------- Patio: áreas, cajones, puertas, una cita y dos remolques ----------
  await comoAdmin(p.admin, 'yard.area_create', { warehouseCode: wh, code: 'ENT', name: 'Entrada', kind: 'entry' });
  await comoAdmin(p.admin, 'yard.area_create', { warehouseCode: wh, code: 'EST', name: 'Estacionamiento', kind: 'parking' });
  await comoAdmin(p.admin, 'yard.area_create', { warehouseCode: wh, code: 'VAC', name: 'Vacíos', kind: 'empty' });
  await comoAdmin(p.admin, 'yard.slot_create', { warehouseCode: wh, areaCode: 'ENT', codes: ['E-01', 'E-02'] });
  await comoAdmin(p.admin, 'yard.slot_create', { warehouseCode: wh, areaCode: 'EST', codes: ['P-01', 'P-02', 'P-03', 'P-04'] });
  await comoAdmin(p.admin, 'yard.slot_create', { warehouseCode: wh, areaCode: 'VAC', codes: ['V-01', 'V-02'] });
  await comoAdmin(p.admin, 'yard.door_set', { warehouseCode: wh, locationCode: 'PTA-01', direction: 'inbound' });
  await comoAdmin(p.admin, 'yard.door_set', { warehouseCode: wh, locationCode: 'PTA-02', direction: 'outbound' });
  // Andenes: la cita del proveedor que viene con el ASN pendiente.
  await comoSup(p.supervisor, 'dock.schedule', {
    warehouseCode: wh, dockLocationCode: 'PTA-01', kind: 'inbound', startsAt: citaDeHoy(), minutes: 60, carrierCode: transportista,
    reference: `ASN-${wh}-PEND`, expectedEquipment: 'R-1001', expectedSeal: 'S-5501',
  });
  // La pantalla Andenes muestra el día en UTC: una segunda cita mañana a mediodía (UTC) cubre
  // las corridas que cruzan la medianoche entre la siembra y las capturas.
  const manana = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  await comoSup(p.supervisor, 'dock.schedule', {
    warehouseCode: wh, dockLocationCode: 'PTA-02', kind: 'outbound', startsAt: `${manana}T18:00:00.000Z`, minutes: 90, carrierCode: transportista,
    reference: carga.loadNumber,
  });
  // Llega el remolque de la cita (entra al estacionamiento) y uno vacío sin cita (espera en la entrada).
  await comoAdmin(p.admin, 'yard.check_in', {
    warehouseCode: wh, carrierCode: transportista, number: 'R-1001', loadState: 'loaded', sealNumber: 'S-5501', driverName: 'Operador de la demo', plate: 'XB-98-765',
  });
  await comoAdmin(p.admin, 'yard.check_in', { warehouseCode: wh, carrierCode: transportista, number: 'R-2002', loadState: 'empty' });
  // El supervisor pide acercarlo a su puerta: queda como movimiento pendiente del patiero.
  await comoAdmin(p.admin, 'yard.move_request', { warehouseCode: wh, number: 'R-1001', carrierCode: transportista, toDoorCode: 'auto' });
  hecho.patio = 'R-1001 con cita y R-2002 sin cita';

  // ---------- Labor: estándares y un tiempo indirecto de hoy ----------
  await comoSup(p.supervisor, 'labor.standard_set', { warehouseCode: wh, taskKind: 'pick', fixedSeconds: 45, perUnitSeconds: 4, perLocationSeconds: 20, note: 'Estándar de la demo' });
  await comoSup(p.supervisor, 'labor.standard_set', { warehouseCode: wh, taskKind: 'putaway', fixedSeconds: 90, perUnitSeconds: 2, note: 'Estándar de la demo' });
  await comoSup(p.supervisor, 'labor.indirect_log', {
    warehouseCode: wh, username: p.operadorUsuario, reason: 'junta', startedAt: enMinutos(-50), endedAt: enMinutos(-35), note: 'Junta de seguridad del turno',
  });

  // ---------- Devoluciones: RMA de un pedido ya embarcado, recibida a inspección ----------
  const embarcados = await q<{ id: string; order_number: string; owner_code: string }[]>(p.supervisor, 'view.orders', { warehouseCode: wh, status: 'shipped' });
  let rma: string | null = null;
  for (const o of embarcados) {
    const det = await q<{ lines: { sku: string; shipped_qty: number }[] }>(p.supervisor, 'view.order', { orderId: o.id });
    const linea = det.lines.find((l) => {
      const a = articulos.get(l.sku);
      return Number(l.shipped_qty) >= 1 && a && !a.serial_controlled && devolucionPara(a);
    });
    if (!linea) continue;
    const a = articulos.get(linea.sku)!;
    const r = await comoSup<{ rmaNumber: string }>(p.supervisor, 'rma.create', {
      warehouseCode: wh, rmaNumber: `RMA-${wh}-1`, ownerCode: o.owner_code, orderNumber: o.order_number, reason: 'El cliente reporta empaque dañado', lines: [{ sku: a.sku, qty: 1, reasonCode: 'DANADO' }],
    });
    const rec = await comoOp<{ returnReceiptId: string }>(p.operador, 'rma.receive_open', { warehouseCode: wh, locationCode: devolucionPara(a)!, ownerCode: o.owner_code, rmaNumber: r.rmaNumber });
    await comoOp(p.operador, 'rma.receive_line', { returnReceiptId: rec.returnReceiptId, sku: a.sku, qty: 1, condition: 'opened', ...loteNuevo(a, `${wh}-DEV`) });
    rma = r.rmaNumber;
    break;
  }
  hecho.devoluciones = rma ?? 'sin pedidos embarcados';

  // ---------- Contenedores: tarima americana con dos cajas armadas ----------
  await catalogoTarimas(services, p.admin);
  const conLote = (e: Existencia) => (e.lot_code ? { lotCode: e.lot_code } : {});
  await comoOp(p.operador, 'lpn.create', { warehouseCode: wh, locationCode: base.location_code, lpnCode: `TAR-${wh}-001`, typeCode: 'TAR-GMA' });
  await comoOp(p.operador, 'lpn.build', { warehouseCode: wh, locationCode: base.location_code, sku: base.sku, qty: 2, ...conLote(base), lpnCode: `CJ-${wh}-001`, kind: 'box' });
  await comoOp(p.operador, 'lpn.build', { warehouseCode: wh, locationCode: base.location_code, sku: base.sku, qty: 2, ...conLote(base), lpnCode: `CJ-${wh}-002`, kind: 'box' });
  await comoOp(p.operador, 'lpn.nest', { warehouseCode: wh, lpnCode: `CJ-${wh}-001`, parentLpnCode: `TAR-${wh}-001` });
  await comoOp(p.operador, 'lpn.nest', { warehouseCode: wh, lpnCode: `CJ-${wh}-002`, parentLpnCode: `TAR-${wh}-001` });
  hecho.contenedores = `TAR-${wh}-001`;

  // ---------- Ubicaciones: una ubicación vacía en mantenimiento ----------
  const vacia = ubicaciones.find((u) => almacenaje.has(u.code) && Number(u.units) === 0 && !u.locks?.length);
  if (vacia) {
    await comoSup(p.supervisor, 'location.lock', { warehouseCode: wh, codes: [vacia.code], direction: 'both', reason: 'maintenance', note: 'Viga golpeada: revisión del proveedor del rack' });
    hecho.ubicaciones = `${vacia.code} bloqueada`;
  }

  // ---------- Aprobaciones: un ajuste grande espera a otra persona ----------
  const pendiente = await services.bus.execute(p.supervisor, 'inventory.adjust', {
    warehouseCode: wh, locationCode: base.location_code, sku: base.sku, delta: 120, category: 'found', reasonCode: 'ENCONTRADO',
    note: 'Tarima completa encontrada detrás del rack', ...conLote(base),
  });
  hecho.aprobaciones = pendiente.status;

  // ---------- Cobro 3PL: tarifas del dueño y el cobro del mes ----------
  for (const [event, rate] of [['receive_unit', 0.8], ['pick_unit', 1.2], ['ship_order', 35], ['storage_unit_day', 0.05]] as const) {
    await comoAdmin(p.admin, 'billing.rate_set', { ownerCode: art.owner_code, event, rate, currency: 'MXN', validFrom: '2020-01-01' });
  }
  const hoy = enDias(0);
  await comoAdmin(p.admin, 'billing.run', { ownerCode: art.owner_code, warehouseCode: wh, from: `${hoy.slice(0, 8)}01`, to: hoy });

  // ---------- Integraciones: el punto de entrada del ERP (firma con un secreto que vive en la variable ERP_DEMO_SECRETO; la demo no envía nada a la red) ----------
  await comoAdmin(p.admin, 'endpoint.create', { code: `${wh}-ERP`, name: 'ERP del cliente (demo)', secretEnv: 'ERP_DEMO_SECRETO' });

  // ---------- Campos personalizados del artículo ----------
  // Son de la organización: si otro almacén de la misma organización ya los definió, se reusan.
  const campos = new Set((await q<{ fields: { code: string }[] }>(p.admin, 'view.custom_fields', { entity: 'item', includeArchived: true })).fields.map((f) => f.code));
  if (!campos.has('pais_origen')) await comoAdmin(p.admin, 'custom_field.define', {
    entity: 'item', code: 'pais_origen', label: 'País de origen', dataType: 'list', options: ['México', 'Estados Unidos', 'China', 'Alemania', 'España'],
    help: 'Para la etiqueta y el pedimento de importación.',
  });
  if (!campos.has('vida_anaquel_dias')) await comoAdmin(p.admin, 'custom_field.define', {
    entity: 'item', code: 'vida_anaquel_dias', label: 'Vida de anaquel (días)', dataType: 'number', minValue: 0, maxValue: 3650,
  });
  await comoAdmin(p.admin, 'custom_field.set_values', { entity: 'item', ref: { sku: art.sku, ownerCode: art.owner_code }, values: { pais_origen: 'México' } });

  // ---------- Reporte guardado ----------
  await comoAdmin(p.admin, 'report.save', {
    name: `Existencias por caducidad (${wh})`, description: 'Lo que vence primero, para decidir qué surtir o liquidar.',
    definition: {
      source: 'inventory', columns: ['location', 'sku', 'description', 'lot', 'expiry_date', 'days_to_expiry', 'available_qty'],
      filters: [{ column: 'warehouse', op: 'eq', value: wh }], sort: [{ column: 'expiry_date', dir: 'asc' }],
    },
    sharedRoles: ['supervisor'],
  });

  // ---------- Reglas de almacenaje: familias y grupos (al final: no estorban lo de arriba) ----------
  const skus = [...new Set([base.sku, ...otros])].slice(0, 12);
  const mitad = Math.ceil(skus.length / 2);
  await comoAdmin(p.admin, 'item_family.create', { code: `${wh}-DEP`, name: `Departamento ${almacen.name}`, level: 'department' });
  await comoAdmin(p.admin, 'item_family.create', { code: `${wh}-ALTA`, name: 'Alta rotación', level: 'family', parentCode: `${wh}-DEP` });
  await comoAdmin(p.admin, 'item_family.create', { code: `${wh}-BAJA`, name: 'Baja rotación', level: 'family', parentCode: `${wh}-DEP` });
  await comoAdmin(p.admin, 'item.family_assign', { familyCode: `${wh}-ALTA`, skus: skus.slice(0, mitad) });
  if (skus.length > mitad) await comoAdmin(p.admin, 'item.family_assign', { familyCode: `${wh}-BAJA`, skus: skus.slice(mitad) });
  await comoAdmin(p.admin, 'storage_group.create', { code: `${wh}-FRAGIL`, name: 'Frágil', category: 'fragile', description: 'No va en piso ni debajo de cargas pesadas.' });
  await comoAdmin(p.admin, 'storage_group.create', { code: `${wh}-QUIM`, name: 'Químicos y limpieza', category: 'chemical', description: 'Aparte de lo que se come o se aplica en el cuerpo.' });
  await comoAdmin(p.admin, 'storage_group.assign', { groupCode: `${wh}-FRAGIL`, targetKind: 'item_family', targetCode: `${wh}-ALTA` });
  await comoAdmin(p.admin, 'storage_group.rule_set', { groupA: `${wh}-FRAGIL`, groupB: `${wh}-QUIM`, separation: 'location', warehouseCode: wh, note: 'Nunca en la misma ubicación' });

  // ---------- Reglas propias: dos plantillas, una en prueba y otra en borrador ----------
  await comoAdmin(p.admin, 'rule.create_from_template', { template: 'ajuste_mayor_supervisor', code: `${wh}-AJUSTE-SUP`, params: { units: 20 }, scope: { kind: 'warehouse', code: wh } });
  await comoAdmin(p.admin, 'rule.set_status', { code: `${wh}-AJUSTE-SUP`, status: 'testing', note: 'Una semana en prueba antes de activarla' });
  await comoAdmin(p.admin, 'rule.create_from_template', { template: 'pesado_niveles_bajos', code: `${wh}-PESADO-BAJO`, scope: { kind: 'warehouse', code: wh } });
  hecho.reglas = 'familias, grupos y dos reglas propias';
  return hecho;
}
