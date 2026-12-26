// Secciones del paquete de configuración entre ambientes.
//
// Cada sección sabe cuatro cosas de un tipo de dato maestro (almacenes,
// ubicaciones, artículos, roles...):
//   1. leer:     cómo sacarlo de una base, TODO por código y nunca por id
//                (los ids cambian de un ambiente a otro; los códigos no).
//   2. crear:    qué comandos del bus lo crean en otro ambiente.
//   3. cambiar:  qué comandos aplican un cambio, y qué partes NO se pueden
//                aplicar (con su motivo en español sencillo).
//   4. archivar: qué comando lo archiva si solo existe en el destino y quien
//                aplica lo pide explícitamente. Nunca se borra nada.
//
// Todo cambio pasa por los comandos del bus: así quedan los permisos, la
// auditoría, las aprobaciones y las reglas de negocio, igual que si alguien
// lo hiciera en pantalla.
//
// Lo que NO viaja: usuarios, contraseñas, tokens, llaves de API, secretos,
// datos personales (contactos y direcciones de clientes) ni operación
// (inventario, pedidos, recepciones). Eso es propio de cada ambiente.
import type { Tx } from '../db/client.js';
import { m, t } from '../idiomas/index.js';

/** Un registro del paquete: solo códigos y valores, sin ids. */
export type Registro = Record<string, unknown>;

/** Un comando del bus a ejecutar, con una frase de qué hace. */
export interface Op {
  command: string;
  input: Record<string, unknown>;
  que: string;
}

/** Lo que se va a hacer con un registro y lo que no se puede hacer (con motivo). */
export interface Plan {
  ops: Op[];
  bloqueado: string[];
}

export interface Cambio {
  campo: string;
  antes: unknown;
  despues: unknown;
}

/** Acceso a la base del ambiente destino (ya con la organización fijada). */
export interface Lectura {
  db: Tx;
  orgId: string;
}

export interface Seccion {
  /** Nombre en el archivo (sin acentos, estable). */
  nombre: string;
  /** Cómo se llama para una persona. */
  titulo: string;
  clave(r: Registro): string;
  leer(l: Lectura): Promise<Registro[]>;
  crear(r: Registro, l: Lectura): Promise<Plan>;
  cambiar(nuevo: Registro, actual: Registro, cambios: Cambio[], l: Lectura): Promise<Plan>;
  archivar?(actual: Registro, l: Lectura): Promise<Op[]>;
  /** Compara a mano (por ejemplo, listas donde el destino puede tener de más). */
  comparar?(nuevo: Registro, actual: Registro): Cambio[];
  /** Si true, un valor vacío en el paquete no cuenta como cambio (el comando no sabe "quitar"). */
  ignorarVacios?: boolean;
}

// ---------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------

/** Número o null (postgres regresa los numeric como texto). */
const num = (v: unknown) => (v == null ? null : Number(v));

/** Igualdad profunda de valores JSON (el orden de llaves no importa). */
export function iguales(a: unknown, b: unknown): boolean {
  return estable(a) === estable(b);
}

/** JSON con llaves ordenadas: la misma cosa siempre se escribe igual. */
export function estable(v: unknown): string {
  return JSON.stringify(ordenar(v));
}

export function ordenar(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(ordenar);
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(v as Record<string, unknown>).sort()) out[k] = ordenar((v as Record<string, unknown>)[k]);
    return out;
  }
  return v;
}

/** Comparación de siempre: campo por campo de lo que trae el paquete. */
export function compararCampos(nuevo: Registro, actual: Registro, ignorarVacios = false): Cambio[] {
  const out: Cambio[] = [];
  for (const campo of Object.keys(nuevo)) {
    const despues = nuevo[campo];
    if (ignorarVacios && (despues == null || despues === '')) continue;
    const antes = actual[campo] ?? null;
    if (!iguales(despues ?? null, antes)) out.push({ campo, antes, despues });
  }
  return out;
}

/** Quita los null para mandar a un comando (null = "no lo mandes"). */
function sinVacios(r: Registro, quitar: string[] = []): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(r)) if (v !== null && v !== undefined && !quitar.includes(k)) out[k] = v;
  return out;
}

const motivoArchivo = m('Archivado al aplicar un paquete de configuración: solo existía en este ambiente.');
const sinComando = (que: string) => t('No hay un comando para cambiar {que}: si de verdad debe cambiar, hazlo a mano en este ambiente.', { que });

/** Cuántas unidades hay en una ubicación (para no cambiar a ciegas una ubicación con inventario). */
async function unidadesEnUbicacion(l: Lectura, warehouseCode: string, code: string): Promise<number> {
  const [r] = await l.db<{ n: number }[]>`
    SELECT coalesce(sum(b.qty), 0)::float AS n FROM wms.inventory_balance b
    JOIN wms.location lo ON lo.id = b.location_id JOIN wms.warehouse w ON w.id = lo.warehouse_id
    WHERE w.org_id = ${l.orgId} AND w.code = ${warehouseCode} AND lo.code = ${code}`;
  return r?.n ?? 0;
}

/** Inventario y movimientos de un artículo (para no cambiar su unidad a ciegas). */
async function usoDeArticulo(l: Lectura, ownerCode: string, sku: string) {
  const [r] = await l.db<{ unidades: number; movimientos: number }[]>`
    SELECT
      (SELECT coalesce(sum(b.qty), 0)::float FROM wms.inventory_balance b WHERE b.item_id = it.id) AS unidades,
      (SELECT count(*)::int FROM (SELECT 1 FROM wms.inventory_movement m WHERE m.item_id = it.id LIMIT 1) x) AS movimientos
    FROM wms.item it JOIN wms.owner o ON o.id = it.owner_id
    WHERE it.org_id = ${l.orgId} AND o.code = ${ownerCode} AND it.sku = ${sku}`;
  return { unidades: r?.unidades ?? 0, movimientos: r?.movimientos ?? 0 };
}

// ---------------------------------------------------------------------
// Las secciones, en el orden en que se aplican (lo de arriba se necesita abajo)
// ---------------------------------------------------------------------

const roles: Seccion = {
  nombre: 'roles',
  titulo: m('Roles y permisos'),
  clave: (r) => String(r.code),
  async leer({ db, orgId }) {
    const rows = await db<{ code: string; name: string; description: string | null; permissions: string[] }[]>`
      SELECT code, name, description, permissions FROM wms.role WHERE org_id = ${orgId} AND archived_at IS NULL ORDER BY code`;
    return rows.map((r) => ({ code: r.code, name: r.name, description: r.description, permissions: [...r.permissions].sort() }));
  },
  async crear(r) {
    return { ops: [{ command: 'role.upsert', input: sinVacios(r), que: t('Crear el rol {code}', { code: r.code }) }], bloqueado: [] };
  },
  async cambiar(r) {
    return { ops: [{ command: 'role.upsert', input: sinVacios(r), que: t('Actualizar el rol {code}', { code: r.code }) }], bloqueado: [] };
  },
  async archivar(a) {
    return [{ command: 'role.archive', input: { code: a.code, reason: motivoArchivo }, que: t('Archivar el rol {code}', { code: a.code }) }];
  },
  ignorarVacios: true,
};

const duenos: Seccion = {
  nombre: 'duenos',
  titulo: m('Dueños de inventario'),
  clave: (r) => String(r.code),
  async leer({ db, orgId }) {
    return db`SELECT code, name FROM wms.owner WHERE org_id = ${orgId} AND archived_at IS NULL ORDER BY code`;
  },
  async crear(r) {
    return { ops: [{ command: 'owner.create', input: { code: r.code, name: r.name }, que: t('Crear el dueño {code}', { code: r.code }) }], bloqueado: [] };
  },
  async cambiar(r) {
    return { ops: [], bloqueado: [sinComando(t('el nombre del dueño {code}', { code: r.code }))] };
  },
  async archivar(a) {
    return [{ command: 'owner.archive', input: { code: a.code, reason: motivoArchivo }, que: t('Archivar el dueño {code} (pide aprobación)', { code: a.code }) }];
  },
};

const clases: Seccion = {
  nombre: 'clases',
  titulo: m('Clases de artículo'),
  clave: (r) => String(r.code),
  async leer({ db, orgId }) {
    // Primero las de arriba de la jerarquía, para que al crear exista el padre.
    return db`
      WITH RECURSIVE t AS (
        SELECT id, code, name, NULL::text AS "parentCode", 0 AS depth FROM wms.item_class WHERE org_id = ${orgId} AND parent_id IS NULL
        UNION ALL
        SELECT c.id, c.code, c.name, t.code, t.depth + 1 FROM wms.item_class c JOIN t ON c.parent_id = t.id
      )
      SELECT code, name, "parentCode" FROM t ORDER BY depth, code`;
  },
  async crear(r) {
    return { ops: [{ command: 'item_class.create', input: sinVacios(r), que: t('Crear la clase {code}', { code: r.code }) }], bloqueado: [] };
  },
  async cambiar(r) {
    return { ops: [], bloqueado: [sinComando(t('la clase {code}', { code: r.code }))] };
  },
};

const NIVEL_FAMILIA: Record<string, number> = { department: 0, family: 1, subfamily: 2 };

const familias: Seccion = {
  nombre: 'familias',
  titulo: m('Familias de artículos'),
  clave: (r) => String(r.code),
  async leer({ db, orgId }) {
    const rows = await db<{ code: string; level: string; name: string; description: string | null; parentCode: string | null }[]>`
      SELECT f.code, f.level, f.name, f.description, p.code AS "parentCode"
      FROM wms.item_family f LEFT JOIN wms.item_family p ON p.id = f.parent_id
      WHERE f.org_id = ${orgId} AND f.archived_at IS NULL`;
    return rows.sort((a, b) => (NIVEL_FAMILIA[a.level]! - NIVEL_FAMILIA[b.level]!) || a.code.localeCompare(b.code));
  },
  async crear(r) {
    return { ops: [{ command: 'item_family.create', input: sinVacios(r), que: t('Crear la familia {code}', { code: r.code }) }], bloqueado: [] };
  },
  async cambiar(r, a, cambios) {
    if (cambios.some((c) => c.campo === 'level')) {
      return { ops: [], bloqueado: [t('La familia {code} cambia de nivel ({level} a {level2}): crea una familia nueva y reasigna sus artículos.', { code: r.code, level: a.level, level2: r.level })] };
    }
    return { ops: [{ command: 'item_family.update', input: sinVacios(r, ['level']), que: t('Actualizar la familia {code}', { code: r.code }) }], bloqueado: [] };
  },
  async archivar(a) {
    return [{ command: 'item_family.archive', input: { code: a.code, reason: motivoArchivo }, que: t('Archivar la familia {code}', { code: a.code }) }];
  },
  ignorarVacios: true,
};

const tiposUbicacion: Seccion = {
  nombre: 'tipos_ubicacion',
  titulo: m('Tipos de ubicación'),
  clave: (r) => String(r.code),
  async leer({ db, orgId }) {
    return db`SELECT code, name FROM wms.location_type WHERE org_id = ${orgId} ORDER BY code`;
  },
  async crear(r) {
    return { ops: [{ command: 'location_type.create', input: { code: r.code, name: r.name }, que: t('Crear el tipo de ubicación {code}', { code: r.code }) }], bloqueado: [] };
  },
  async cambiar(r) {
    return { ops: [], bloqueado: [sinComando(t('el nombre del tipo de ubicación {code}', { code: r.code }))] };
  },
};

const almacenes: Seccion = {
  nombre: 'almacenes',
  titulo: m('Almacenes'),
  clave: (r) => String(r.code),
  async leer({ db, orgId }) {
    return db`SELECT code, name, timezone, address FROM wms.warehouse WHERE org_id = ${orgId} AND archived_at IS NULL ORDER BY code`;
  },
  async crear(r) {
    return { ops: [{ command: 'warehouse.create', input: sinVacios(r), que: t('Crear el almacén {code}', { code: r.code }) }], bloqueado: [] };
  },
  async cambiar(r) {
    return { ops: [{ command: 'warehouse.update', input: sinVacios(r), que: t('Actualizar el almacén {code}', { code: r.code }) }], bloqueado: [] };
  },
  async archivar(a) {
    return [{ command: 'warehouse.archive', input: { code: a.code, reason: motivoArchivo }, que: t('Archivar el almacén {code} (pide aprobación)', { code: a.code }) }];
  },
  ignorarVacios: true,
};

const zonas: Seccion = {
  nombre: 'zonas',
  titulo: m('Zonas'),
  clave: (r) => `${r.warehouseCode}/${r.code}`,
  async leer({ db, orgId }) {
    return db`
      SELECT w.code AS "warehouseCode", z.code, z.name, z.kind FROM wms.zone z JOIN wms.warehouse w ON w.id = z.warehouse_id
      WHERE z.org_id = ${orgId} AND z.archived_at IS NULL AND w.archived_at IS NULL ORDER BY w.code, z.code`;
  },
  async crear(r) {
    return { ops: [{ command: 'zone.create', input: r, que: t('Crear la zona {warehouseCode}/{code}', { warehouseCode: r.warehouseCode, code: r.code }) }], bloqueado: [] };
  },
  async cambiar(r) {
    return { ops: [], bloqueado: [sinComando(t('el nombre o tipo de la zona {warehouseCode}/{code}', { warehouseCode: r.warehouseCode, code: r.code }))] };
  },
};

/** Cambios de ubicación que no afectan lo que ya está guardado ahí. */
const CAMPOS_SEGUROS_CON_INVENTARIO = ['pickSequence', 'putawaySequence'];

const ubicaciones: Seccion = {
  nombre: 'ubicaciones',
  titulo: m('Ubicaciones'),
  clave: (r) => `${r.warehouseCode}/${r.code}`,
  async leer({ db, orgId }) {
    // Los compartimentos (ubicaciones hijas) se crean con location.subdivide y no viajan aquí.
    const rows = await db`
      SELECT w.code AS "warehouseCode", l.code, z.code AS "zoneCode", l.role, t.code AS "locationTypeCode",
             l.pick_sequence AS "pickSequence", l.putaway_sequence AS "putawaySequence", l.max_units AS "maxUnits",
             l.allow_mixed_items AS "allowMixedItems", l.allow_mixed_lots AS "allowMixedLots",
             l.aisle, l.bay, l.level, l.position, l.kind,
             l.height_cm AS "heightCm", l.width_cm AS "widthCm", l.depth_cm AS "depthCm", l.max_volume_m3 AS "maxVolumeM3",
             l.max_weight_kg AS "maxWeightKg", l.capacity_uom AS "capacityUom", l.capacity_uom_qty AS "capacityUomQty",
             l.temperature_class AS "temperatureClass", l.controlled, l.hazmat_approved AS "hazmatApproved",
             l.allow_mixed_owners AS "allowMixedOwners", l.allow_mixed_expiry AS "allowMixedExpiry", l.floor_height_cm AS "floorHeightCm"
      FROM wms.location l JOIN wms.warehouse w ON w.id = l.warehouse_id JOIN wms.zone z ON z.id = l.zone_id
      LEFT JOIN wms.location_type t ON t.id = l.location_type_id
      WHERE l.org_id = ${orgId} AND l.archived_at IS NULL AND w.archived_at IS NULL AND l.parent_location_id IS NULL
      ORDER BY w.code, l.code`;
    for (const r of rows) {
      for (const k of ['maxUnits', 'heightCm', 'widthCm', 'depthCm', 'maxVolumeM3', 'maxWeightKg', 'capacityUomQty', 'floorHeightCm']) r[k] = num(r[k]);
    }
    return rows;
  },
  async crear(r) {
    return { ops: [{ command: 'location.create', input: sinVacios(r), que: t('Crear la ubicación {warehouseCode}/{code}', { warehouseCode: r.warehouseCode, code: r.code }) }], bloqueado: [] };
  },
  async cambiar(r, a, cambios, l) {
    const bloqueado: string[] = [];
    let campos = cambios.map((c) => c.campo);
    for (const c of ['zoneCode', 'locationTypeCode']) {
      if (campos.includes(c)) bloqueado.push(sinComando(c === 'zoneCode' ? t('la zona de la ubicación {warehouseCode}/{code}', { warehouseCode: r.warehouseCode, code: r.code }) : t('la clase de tipo de la ubicación {warehouseCode}/{code}', { warehouseCode: r.warehouseCode, code: r.code })));
    }
    campos = campos.filter((c) => c !== 'zoneCode' && c !== 'locationTypeCode');
    // Con inventario solo se cambian las secuencias; lo demás podría dejar mercancía donde ya no cabe.
    const riesgosos = campos.filter((c) => !CAMPOS_SEGUROS_CON_INVENTARIO.includes(c));
    if (riesgosos.length) {
      const unidades = await unidadesEnUbicacion(l, String(r.warehouseCode), String(r.code));
      if (unidades > 0) {
        bloqueado.push(t('La ubicación {warehouseCode}/{code} tiene {unidades} unidades en este ambiente: no se cambian {riesgosos}. Vacíala o cámbiala a mano.', { warehouseCode: r.warehouseCode, code: r.code, unidades, riesgosos: riesgosos.join(', ') }));
        campos = campos.filter((c) => CAMPOS_SEGUROS_CON_INVENTARIO.includes(c));
      }
    }
    if (!campos.length) return { ops: [], bloqueado };
    const input: Record<string, unknown> = { warehouseCode: r.warehouseCode, code: r.code };
    for (const c of campos) input[c] = r[c] ?? null;
    return { ops: [{ command: 'location.update', input, que: t('Actualizar la ubicación {warehouseCode}/{code} ({campos})', { warehouseCode: r.warehouseCode, code: r.code, campos: campos.join(', ') }) }], bloqueado };
  },
  async archivar(a) {
    return [{ command: 'location.archive', input: { warehouseCode: a.warehouseCode, codes: [a.code], reason: motivoArchivo }, que: t('Archivar la ubicación {warehouseCode}/{code}', { warehouseCode: a.warehouseCode, code: a.code }) }];
  },
};

interface Empaque { uom: string; factor: number; level: string | null; lengthCm: number | null; widthCm: number | null; heightCm: number | null; weightKg: number | null; ti: number | null; hi: number | null; stackLimit: number | null; thisSideUp: boolean }
interface CodigoBarras { barcode: string; uom: string }

/** Campos del artículo que cambia item.update. */
const CAMPOS_ITEM_UPDATE = ['description', 'itemClassCode', 'weightKg', 'lengthCm', 'widthCm', 'heightCm', 'temperatureClass', 'hazardClass', 'controlled', 'catchWeight', 'attributes'];

/** ¿Este código de barras ya es de OTRO artículo en el destino? Devuelve el SKU dueño o null. */
async function codigoDeOtro(l: Lectura, barcode: string, ownerCode: string, sku: string): Promise<string | null> {
  const [r] = await l.db<{ sku: string; owner: string }[]>`
    SELECT it.sku, o.code AS owner FROM wms.item_barcode b JOIN wms.item it ON it.id = b.item_id JOIN wms.owner o ON o.id = it.owner_id
    WHERE b.org_id = ${l.orgId} AND b.barcode = ${barcode}`;
  if (!r || (r.sku === sku && r.owner === ownerCode)) return null;
  return `${r.owner}/${r.sku}`;
}

const articulos: Seccion = {
  nombre: 'articulos',
  titulo: m('Artículos y sus unidades'),
  clave: (r) => `${r.ownerCode}/${r.sku}`,
  async leer({ db, orgId }) {
    const rows = await db`
      SELECT o.code AS "ownerCode", it.sku, it.description, c.code AS "itemClassCode", f.code AS "familyCode", it.base_uom AS "baseUom",
             it.lot_controlled AS "lotControlled", it.serial_controlled AS "serialControlled", it.expiry_controlled AS "expiryControlled",
             it.weight_kg AS "weightKg", it.length_cm AS "lengthCm", it.width_cm AS "widthCm", it.height_cm AS "heightCm",
             it.temperature_class AS "temperatureClass", it.hazard_class AS "hazardClass", it.controlled, it.catch_weight AS "catchWeight",
             it.fragile, it.ship_alone AS "shipAlone", it.attributes,
             coalesce((SELECT json_agg(json_build_object('uom', u.uom, 'factor', u.factor::float, 'level', u.level,
                        'lengthCm', u.length_cm::float, 'widthCm', u.width_cm::float, 'heightCm', u.height_cm::float, 'weightKg', u.weight_kg::float,
                        'ti', u.ti, 'hi', u.hi, 'stackLimit', u.stack_limit, 'thisSideUp', u.this_side_up) ORDER BY u.factor, u.uom)
                       FROM wms.item_uom u WHERE u.item_id = it.id), '[]') AS uoms,
             coalesce((SELECT json_agg(json_build_object('barcode', b.barcode, 'uom', b.uom) ORDER BY b.barcode)
                       FROM wms.item_barcode b WHERE b.item_id = it.id), '[]') AS barcodes
      FROM wms.item it JOIN wms.owner o ON o.id = it.owner_id
      LEFT JOIN wms.item_class c ON c.id = it.item_class_id LEFT JOIN wms.item_family f ON f.id = it.item_family_id
      WHERE it.org_id = ${orgId} AND it.archived_at IS NULL ORDER BY o.code, it.sku`;
    for (const r of rows) for (const k of ['weightKg', 'lengthCm', 'widthCm', 'heightCm']) r[k] = num(r[k]);
    return rows;
  },
  // El destino puede tener empaques o códigos de barras de más: no cuentan como cambio
  // (no hay comando para quitarlos y no estorban). Solo cuenta lo que falta o es distinto.
  comparar(n, a) {
    const cambios = compararCampos({ ...n, uoms: undefined, barcodes: undefined }, a).filter((c) => c.campo !== 'uoms' && c.campo !== 'barcodes');
    const actuales = new Map((a.uoms as Empaque[]).map((u) => [u.uom, u]));
    const distintos = (n.uoms as Empaque[]).filter((u) => {
      const cur = actuales.get(u.uom);
      return !cur || empaqueDistinto(u, cur);
    });
    if (distintos.length) cambios.push({ campo: 'uoms', antes: distintos.map((u) => actuales.get(u.uom) ?? null), despues: distintos });
    const codigos = new Set((a.barcodes as CodigoBarras[]).map((b) => `${b.barcode}|${b.uom}`));
    const faltan = (n.barcodes as CodigoBarras[]).filter((b) => !codigos.has(`${b.barcode}|${b.uom}`));
    if (faltan.length) cambios.push({ campo: 'barcodes', antes: null, despues: faltan });
    return cambios;
  },
  async crear(r, l) {
    const nombre = `${r.ownerCode}/${r.sku}`;
    const ref = { sku: r.sku, ownerCode: r.ownerCode };
    const bloqueado: string[] = [];
    // item.create crea el artículo con sus unidades; lo demás va con sus propios comandos.
    const input = sinVacios(r, ['familyCode', 'fragile', 'shipAlone', 'barcodes', 'uoms']);
    input.uoms = (r.uoms as Empaque[]).map((u) => sinVacios(u as unknown as Registro, ['ti', 'hi', 'stackLimit', 'thisSideUp']));
    const ops: Op[] = [{ command: 'item.create', input, que: t('Crear el artículo {nombre}', { nombre }) }];
    if (r.familyCode) ops.push({ command: 'item.family_assign', input: { familyCode: r.familyCode, skus: [r.sku], ownerCode: r.ownerCode }, que: t('Poner la familia {familyCode} a {nombre}', { familyCode: r.familyCode, nombre }) });
    if (r.fragile || r.shipAlone) ops.push({ command: 'item.handling_set', input: { ...ref, fragile: r.fragile, shipAlone: r.shipAlone }, que: t('Manejo físico de {nombre}', { nombre }) });
    // El patrón de tarima (TI×HI) y la estiba se fijan después, cuando ya existen todas las unidades.
    for (const u of r.uoms as Empaque[]) if (u.ti != null || u.stackLimit != null || u.thisSideUp) ops.push(opEmpaque(r, u));
    for (const b of r.barcodes as CodigoBarras[]) {
      const otro = await codigoDeOtro(l, b.barcode, String(r.ownerCode), String(r.sku));
      if (otro) bloqueado.push(t('Código repetido: {barcode} ya es del artículo {otro} en este ambiente; no se agrega a {nombre}.', { barcode: b.barcode, otro, nombre }));
      else ops.push({ command: 'item.barcode_add', input: { ...ref, barcode: b.barcode, uom: b.uom }, que: t('Agregar el código {barcode} a {nombre}', { barcode: b.barcode, nombre }) });
    }
    return { ops, bloqueado };
  },
  async cambiar(r, a, cambios, l) {
    const ops: Op[] = [];
    const bloqueado: string[] = [];
    const campos = cambios.map((c) => c.campo);
    const ref = { sku: r.sku, ownerCode: r.ownerCode };
    const nombre = `${r.ownerCode}/${r.sku}`;
    const uso = await usoDeArticulo(l, String(r.ownerCode), String(r.sku));
    if (campos.includes('baseUom')) {
      bloqueado.push(uso.movimientos
        ? uso.unidades
              ? t('El artículo {nombre} cambia de unidad base ({from} a {to}) y en este ambiente ya tiene movimientos y {units} unidades: cambiarla haría que las cantidades guardadas signifiquen otra cosa. Crea un artículo nuevo.', { nombre, from: a.baseUom, to: r.baseUom, units: uso.unidades })
              : t('El artículo {nombre} cambia de unidad base ({from} a {to}) y en este ambiente ya tiene movimientos: cambiarla haría que las cantidades guardadas signifiquen otra cosa. Crea un artículo nuevo.', { nombre, from: a.baseUom, to: r.baseUom })
        : sinComando(t('la unidad base del artículo {nombre}', { nombre })));
    }
    for (const c of ['lotControlled', 'serialControlled', 'expiryControlled']) {
      if (campos.includes(c)) bloqueado.push(sinComando(t('el control de lote, serie o caducidad del artículo {nombre}', { nombre })));
    }
    const upd = campos.filter((c) => CAMPOS_ITEM_UPDATE.includes(c));
    if (upd.length) {
      const input: Record<string, unknown> = { ...ref };
      for (const c of upd) input[c] = r[c] ?? null;
      // description y temperatureClass no aceptan vacío: si vienen vacíos no se mandan.
      for (const c of ['description', 'temperatureClass', 'controlled', 'catchWeight', 'attributes']) if (input[c] === null) delete input[c];
      ops.push({ command: 'item.update', input, que: t('Actualizar el artículo {nombre} ({upd})', { nombre, upd: upd.join(', ') }) });
    }
    if (campos.includes('familyCode')) {
      if (r.familyCode) ops.push({ command: 'item.family_assign', input: { familyCode: r.familyCode, skus: [r.sku], ownerCode: r.ownerCode }, que: t('Poner la familia {familyCode} a {nombre}', { familyCode: r.familyCode, nombre }) });
      else if (a.familyCode) bloqueado.push(sinComando(t('quitar la familia del artículo {nombre}', { nombre })));
    }
    if ((campos.includes('fragile') || campos.includes('shipAlone')) && (r.fragile !== a.fragile || r.shipAlone !== a.shipAlone)) {
      ops.push({ command: 'item.handling_set', input: { ...ref, fragile: r.fragile, shipAlone: r.shipAlone }, que: t('Manejo físico de {nombre}', { nombre }) });
    }
    if (campos.includes('uoms')) {
      const actuales = new Map((a.uoms as Empaque[]).map((u) => [u.uom, u]));
      for (const u of r.uoms as Empaque[]) {
        const cur = actuales.get(u.uom);
        if (cur && !empaqueDistinto(u, cur)) continue;
        // Cambiar cuántas piezas trae una caja con inventario cambiaría lo que ya está contado.
        if (cur && cur.factor !== u.factor && (uso.unidades > 0 || uso.movimientos > 0)) {
          bloqueado.push(t('La unidad {uom} de {nombre} cambia de {from} a {to} piezas y en este ambiente ya tiene {use}: se rechaza ese cambio. Crea otra unidad (por ejemplo {uom}2).', { uom: u.uom, nombre, from: cur.factor, to: u.factor, use: uso.unidades ? t('{n} unidades', { n: uso.unidades }) : t('movimientos') }));
          continue;
        }
        ops.push(opEmpaque(r, u));
      }
    }
    if (campos.includes('barcodes')) {
      const tiene = new Set((a.barcodes as CodigoBarras[]).map((b) => b.barcode));
      for (const b of r.barcodes as CodigoBarras[]) {
        if (tiene.has(b.barcode)) continue;
        const otro = await codigoDeOtro(l, b.barcode, String(r.ownerCode), String(r.sku));
        if (otro) {
          bloqueado.push(t('Código repetido: {barcode} ya es del artículo {otro} en este ambiente; no se agrega a {nombre}.', { barcode: b.barcode, otro, nombre }));
          continue;
        }
        ops.push({ command: 'item.barcode_add', input: { ...ref, barcode: b.barcode, uom: b.uom }, que: t('Agregar el código {barcode} a {nombre}', { barcode: b.barcode, nombre }) });
      }
    }
    return { ops, bloqueado };
  },
  async archivar(a) {
    return [{ command: 'item.archive', input: { skus: [a.sku], ownerCode: a.ownerCode, reason: motivoArchivo }, que: t('Archivar el artículo {ownerCode}/{sku}', { ownerCode: a.ownerCode, sku: a.sku }) }];
  },
};

/** ¿Algún dato con valor del paquete es distinto al del destino? (un vacío en el paquete no cuenta) */
function empaqueDistinto(u: Empaque, cur: Empaque): boolean {
  return Object.entries(u).some(([k, v]) => v != null && !iguales(v, (cur as unknown as Record<string, unknown>)[k] ?? null));
}

function opEmpaque(r: Registro, u: Empaque): Op {
  return { command: 'item.uom_set', input: { sku: r.sku, ownerCode: r.ownerCode, ...sinVacios(u as unknown as Registro) }, que: t('Unidad {uom} de {ownerCode}/{sku}', { uom: u.uom, ownerCode: r.ownerCode, sku: r.sku }) };
}

const gruposAlmacenaje: Seccion = {
  nombre: 'grupos_almacenaje',
  titulo: m('Grupos de almacenamiento'),
  clave: (r) => String(r.code),
  async leer({ db, orgId }) {
    return db`SELECT code, name, category, description, preferred_zone_codes AS "preferredZoneCodes"
              FROM wms.storage_group WHERE org_id = ${orgId} AND archived_at IS NULL ORDER BY code`;
  },
  async crear(r) {
    return { ops: [{ command: 'storage_group.create', input: sinVacios(r), que: t('Crear el grupo {code}', { code: r.code }) }], bloqueado: [] };
  },
  async cambiar(r) {
    return { ops: [{ command: 'storage_group.update', input: sinVacios(r), que: t('Actualizar el grupo {code}', { code: r.code }) }], bloqueado: [] };
  },
  async archivar(a) {
    return [{ command: 'storage_group.archive', input: { code: a.code, reason: motivoArchivo }, que: t('Archivar el grupo {code}', { code: a.code }) }];
  },
  ignorarVacios: true,
};

const miembrosGrupo: Seccion = {
  nombre: 'grupos_asignaciones',
  titulo: m('Grupos asignados a artículos, clases y familias'),
  clave: (r) => `${r.groupCode}/${r.targetKind}/${r.ownerCode ?? ''}/${r.targetCode}`,
  async leer({ db, orgId }) {
    return db`
      SELECT g.code AS "groupCode", m.target_kind AS "targetKind",
             coalesce(it.sku, c.code, f.code) AS "targetCode", o.code AS "ownerCode", m.mode
      FROM wms.storage_group_member m JOIN wms.storage_group g ON g.id = m.group_id
      LEFT JOIN wms.item it ON m.target_kind = 'item' AND it.id = m.target_id LEFT JOIN wms.owner o ON o.id = it.owner_id
      LEFT JOIN wms.item_class c ON m.target_kind = 'item_class' AND c.id = m.target_id
      LEFT JOIN wms.item_family f ON m.target_kind = 'item_family' AND f.id = m.target_id
      WHERE m.org_id = ${orgId} AND m.archived_at IS NULL AND g.archived_at IS NULL
      ORDER BY g.code, m.target_kind, 3`;
  },
  async crear(r) {
    return { ops: [{ command: 'storage_group.assign', input: sinVacios(r), que: t('Asignar el grupo {groupCode} a {targetCode}', { groupCode: r.groupCode, targetCode: r.targetCode }) }], bloqueado: [] };
  },
  async cambiar(r) {
    return { ops: [{ command: 'storage_group.assign', input: sinVacios(r), que: t('Cambiar la asignación del grupo {groupCode} en {targetCode}', { groupCode: r.groupCode, targetCode: r.targetCode }) }], bloqueado: [] };
  },
  async archivar(a) {
    const { mode: _mode, ...input } = a;
    return [{ command: 'storage_group.unassign', input: sinVacios(input), que: t('Quitar el grupo {groupCode} de {targetCode}', { groupCode: a.groupCode, targetCode: a.targetCode }) }];
  },
};

const compatibilidad: Seccion = {
  nombre: 'compatibilidad',
  titulo: m('Matriz de compatibilidad de grupos'),
  // La regla A-B es la misma que B-A (salvo "abajo de", que guarda el orden en el registro).
  clave: (r) => `${[r.groupA, r.groupB].sort().join('|')}/${r.warehouseCode ?? ''}/${r.zoneCode ?? ''}`,
  async leer({ db, orgId }) {
    return db`
      SELECT a.code AS "groupA", b.code AS "groupB", r.separation, w.code AS "warehouseCode", z.code AS "zoneCode", r.note
      FROM wms.storage_group_rule r JOIN wms.storage_group a ON a.id = r.group_a JOIN wms.storage_group b ON b.id = r.group_b
      LEFT JOIN wms.warehouse w ON w.id = r.warehouse_id LEFT JOIN wms.zone z ON z.id = r.zone_id
      WHERE r.org_id = ${orgId} AND r.archived_at IS NULL ORDER BY a.code, b.code, w.code NULLS FIRST, z.code NULLS FIRST`;
  },
  async crear(r) {
    return { ops: [{ command: 'storage_group.rule_set', input: sinVacios(r), que: t('Compatibilidad {groupA} con {groupB}: {separation}', { groupA: r.groupA, groupB: r.groupB, separation: r.separation }) }], bloqueado: [] };
  },
  async cambiar(r, _a, _c, l) {
    return compatibilidad.crear(r, l);
  },
  async archivar(a) {
    return [{ command: 'storage_group.rule_clear', input: sinVacios({ groupA: a.groupA, groupB: a.groupB, warehouseCode: a.warehouseCode, zoneCode: a.zoneCode, reason: motivoArchivo }), que: t('Quitar la compatibilidad {groupA} con {groupB}', { groupA: a.groupA, groupB: a.groupB }) }];
  },
};

const camposPersonalizados: Seccion = {
  nombre: 'campos_personalizados',
  titulo: m('Campos personalizados'),
  clave: (r) => `${r.entity}/${r.code}`,
  async leer({ db, orgId }) {
    const rows = await db`
      SELECT entity, code, label, data_type AS "dataType", required, options, min_value AS "minValue", max_value AS "maxValue",
             max_length AS "maxLength", help, sort_order AS "sortOrder"
      FROM wms.custom_field WHERE org_id = ${orgId} AND archived_at IS NULL ORDER BY entity, code`;
    for (const r of rows) {
      r.minValue = num(r.minValue);
      r.maxValue = num(r.maxValue);
    }
    return rows;
  },
  async crear(r) {
    return { ops: [{ command: 'custom_field.define', input: sinVacios(r), que: t('Campo {code} de {entity}', { code: r.code, entity: r.entity }) }], bloqueado: [] };
  },
  async cambiar(r, _a, _c, l) {
    return camposPersonalizados.crear(r, l);
  },
  async archivar(a) {
    return [{ command: 'custom_field.archive', input: { entity: a.entity, code: a.code, reason: motivoArchivo }, que: t('Archivar el campo {code} de {entity}', { code: a.code, entity: a.entity }) }];
  },
};

const ajustes: Seccion = {
  nombre: 'ajustes',
  titulo: m('Ajustes multinivel'),
  clave: (r) => `${r.key}@${r.scopeKind}:${r.warehouseCode ?? ''}/${r.scopeCode ?? ''}`,
  async leer({ db, orgId }) {
    // El nivel se guarda por id; aquí se traduce a códigos.
    return db`
      SELECT s.key, s.scope_kind AS "scopeKind",
        CASE s.scope_kind
          WHEN 'warehouse' THEN (SELECT code FROM wms.warehouse WHERE id = s.scope_id)
          WHEN 'zone' THEN (SELECT code FROM wms.zone WHERE id = s.scope_id)
          WHEN 'location' THEN (SELECT code FROM wms.location WHERE id = s.scope_id)
          WHEN 'location_type' THEN (SELECT code FROM wms.location_type WHERE id = s.scope_id)
          WHEN 'item_class' THEN (SELECT code FROM wms.item_class WHERE id = s.scope_id)
          WHEN 'item_family' THEN (SELECT code FROM wms.item_family WHERE id = s.scope_id)
          WHEN 'item' THEN (SELECT sku FROM wms.item WHERE id = s.scope_id)
          WHEN 'owner' THEN (SELECT code FROM wms.owner WHERE id = s.scope_id)
          WHEN 'item_warehouse' THEN (SELECT it.sku FROM wms.item_warehouse iw JOIN wms.item it ON it.id = iw.item_id WHERE iw.id = s.scope_id)
        END AS "scopeCode",
        CASE s.scope_kind
          WHEN 'zone' THEN (SELECT w.code FROM wms.zone z JOIN wms.warehouse w ON w.id = z.warehouse_id WHERE z.id = s.scope_id)
          WHEN 'location' THEN (SELECT w.code FROM wms.location l JOIN wms.warehouse w ON w.id = l.warehouse_id WHERE l.id = s.scope_id)
          WHEN 'item_warehouse' THEN (SELECT w.code FROM wms.item_warehouse iw JOIN wms.warehouse w ON w.id = iw.warehouse_id WHERE iw.id = s.scope_id)
        END AS "warehouseCode",
        s.value
      FROM wms.setting s WHERE s.org_id = ${orgId} AND s.archived_at IS NULL
      ORDER BY s.key, s.scope_kind, 3 NULLS FIRST, 4 NULLS FIRST`;
  },
  async crear(r) {
    const nivel = r.scopeKind === 'org' ? t('organización') : `${r.scopeKind} ${r.warehouseCode ? `${r.warehouseCode}/` : ''}${r.scopeCode ?? ''}`;
    return { ops: [{ command: 'setting.set', input: { ...sinVacios(r, ['value']), value: r.value }, que: t('Ajuste {key} en {nivel}', { key: r.key, nivel }) }], bloqueado: [] };
  },
  async cambiar(r, _a, _c, l) {
    return ajustes.crear(r, l);
  },
  async archivar(a) {
    const { value: _value, ...input } = a;
    return [{ command: 'setting.clear', input: sinVacios(input), que: t('Quitar el ajuste {key} (vuelve a heredar)', { key: a.key }) }];
  },
};

/** Cambios de estado de una regla propia que permite el sistema, para llegar del actual al deseado. */
function pasosDeEstado(desde: string, hasta: string): string[] {
  if (desde === hasta) return [];
  if (hasta === 'paused') return desde === 'active' || desde === 'testing' ? ['paused'] : ['active', 'paused'];
  return [hasta];
}

const reglasPropias: Seccion = {
  nombre: 'reglas_propias',
  titulo: m('Reglas propias'),
  clave: (r) => String(r.code),
  async leer({ db, orgId }) {
    const rows = await db<{ code: string; name: string; description: string; hook: string; priority: number; onError: string; scopeKind: string; scopeCode: string | null; definition: unknown; status: string }[]>`
      SELECT code, name, description, hook, priority, on_error AS "onError", scope_kind AS "scopeKind", scope_code AS "scopeCode", definition, status
      FROM wms.custom_rule WHERE org_id = ${orgId} AND status <> 'archived' ORDER BY code`;
    return rows.map(({ scopeKind, scopeCode, ...r }) => {
      // En zona el código se guarda como ALMACEN/ZONA.
      const [a, b] = (scopeCode ?? '').split('/');
      const scope = scopeKind === 'org' ? { kind: 'org' } : scopeKind === 'zone' ? { kind: 'zone', warehouseCode: a, code: b } : { kind: scopeKind, code: scopeCode };
      return { ...r, scope };
    });
  },
  async crear(r) {
    const { status, ...input } = r;
    const ops: Op[] = [{ command: 'rule.create', input, que: t('Crear la regla {code} (como borrador)', { code: r.code }) }];
    for (const s of pasosDeEstado('draft', String(status))) ops.push({ command: 'rule.set_status', input: { code: r.code, status: s }, que: t('Pasar la regla {code} a {s}', { code: r.code, s }) });
    return { ops, bloqueado: [] };
  },
  async cambiar(r, a, cambios) {
    const campos = cambios.map((c) => c.campo);
    if (campos.includes('hook')) return { ops: [], bloqueado: [t('La regla {code} cambia de punto de enganche: crea una regla nueva con otro código.', { code: r.code })] };
    const ops: Op[] = [];
    const upd = campos.filter((c) => c !== 'status');
    if (upd.length) {
      const input: Record<string, unknown> = { code: r.code };
      for (const c of upd) input[c] = r[c];
      ops.push({ command: 'rule.update', input, que: t('Actualizar la regla {code} ({upd})', { code: r.code, upd: upd.join(', ') }) });
    }
    for (const s of pasosDeEstado(String(a.status), String(r.status))) ops.push({ command: 'rule.set_status', input: { code: r.code, status: s }, que: t('Pasar la regla {code} a {s}', { code: r.code, s }) });
    return { ops, bloqueado: [] };
  },
  async archivar(a) {
    return [{ command: 'rule.set_status', input: { code: a.code, status: 'archived', note: motivoArchivo }, que: t('Archivar la regla {code}', { code: a.code }) }];
  },
};

const plantillasOla: Seccion = {
  nombre: 'plantillas_ola',
  titulo: m('Plantillas de ola'),
  clave: (r) => `${r.warehouseCode}/${r.code}`,
  async leer({ db, orgId }) {
    const rows = await db`
      SELECT w.code AS "warehouseCode", t.code, t.name, t.pick_method AS "pickMethod", l.code AS "stagingLocationCode",
             o.code AS "ownerCode", cu.code AS "customerCode", ca.code AS "carrierCode", t.max_orders AS "maxOrders",
             t.max_priority AS "maxPriority", t.ship_within_days AS "shipWithinDays", to_char(t.cutoff_time, 'HH24:MI') AS "cutoffTime",
             t.cluster_size AS "clusterSize", t.replenish_first AS "replenishFirst"
      FROM wms.wave_template t JOIN wms.warehouse w ON w.id = t.warehouse_id JOIN wms.location l ON l.id = t.staging_location_id
      LEFT JOIN wms.owner o ON o.id = t.owner_id LEFT JOIN wms.partner cu ON cu.id = t.customer_id LEFT JOIN wms.partner ca ON ca.id = t.carrier_id
      WHERE t.org_id = ${orgId} AND t.archived_at IS NULL ORDER BY w.code, t.code`;
    return rows;
  },
  async crear(r) {
    return { ops: [{ command: 'wave.template_set', input: sinVacios(r), que: t('Plantilla de ola {warehouseCode}/{code}', { warehouseCode: r.warehouseCode, code: r.code }) }], bloqueado: [] };
  },
  async cambiar(r, _a, _c, l) {
    return plantillasOla.crear(r, l);
  },
  async archivar(a) {
    return [{ command: 'wave.template_set', input: { ...sinVacios(a), archive: true }, que: t('Archivar la plantilla de ola {warehouseCode}/{code}', { warehouseCode: a.warehouseCode, code: a.code }) }];
  },
};

const equipos: Seccion = {
  nombre: 'equipos',
  titulo: m('Equipos externos (sin tokens)'),
  clave: (r) => String(r.code),
  async leer({ db, orgId }) {
    // El token NUNCA viaja: en el destino se genera uno nuevo. Tampoco el operador asignado (es una persona).
    const rows = await db<Registro[]>`
      SELECT w.code AS "warehouseCode", d.code, d.name, d.kind, d.protocol, d.config, d.status,
             l.code AS "stationLocationCode", g.code AS "gatewayCode"
      FROM wms.device d JOIN wms.warehouse w ON w.id = d.warehouse_id
      LEFT JOIN wms.location l ON l.id = d.station_location_id LEFT JOIN wms.device g ON g.id = d.gateway_id
      WHERE d.org_id = ${orgId} AND d.archived_at IS NULL`;
    // Primero los que no cuelgan de un gateway (el gateway debe existir antes que sus equipos).
    return rows.sort((a, b) => Number(!!a.gatewayCode) - Number(!!b.gatewayCode) || String(a.code).localeCompare(String(b.code)));
  },
  async crear(r) {
    const { status, ...input } = r;
    const ops: Op[] = [{ command: 'device.register', input: sinVacios(input), que: t('Registrar el equipo {code} (se genera un token nuevo en este ambiente)', { code: r.code }) }];
    if (status !== 'active') ops.push({ command: 'device.update', input: { code: r.code, status }, que: t('Dejar el equipo {code} {status}', { code: r.code, status }) });
    return { ops, bloqueado: [] };
  },
  async cambiar(r, _a, cambios) {
    const campos = cambios.map((c) => c.campo);
    const fijos = campos.filter((c) => ['warehouseCode', 'kind', 'protocol'].includes(c));
    const bloqueado = fijos.length ? [t('El equipo {code} cambia de {fijos}: archívalo y registra uno nuevo.', { code: r.code, fijos: fijos.join(', ') })] : [];
    const upd = campos.filter((c) => !fijos.includes(c));
    if (!upd.length) return { ops: [], bloqueado };
    const input: Record<string, unknown> = { code: r.code };
    for (const c of upd) input[c] = r[c] ?? null;
    return { ops: [{ command: 'device.update', input, que: t('Actualizar el equipo {code} ({upd})', { code: r.code, upd: upd.join(', ') }) }], bloqueado };
  },
  async archivar(a) {
    return [{ command: 'device.archive', input: { code: a.code, reason: motivoArchivo }, que: t('Archivar el equipo {code}', { code: a.code }) }];
  },
};

/** id de una vista por rol en el destino (las vistas se cambian por id). */
async function idDeVista(l: Lectura, r: Registro): Promise<string | null> {
  const [v] = await l.db<{ id: string }[]>`
    SELECT v.id FROM wms.view_pref v JOIN wms.role ro ON ro.id = v.role_id
    WHERE v.org_id = ${l.orgId} AND v.archived_at IS NULL AND ro.code = ${String(r.roleCode)} AND v.view_key = ${String(r.viewKey)}
      AND lower(v.name) = lower(${String(r.name)})`;
  return v?.id ?? null;
}

const vistasPorRol: Seccion = {
  nombre: 'vistas_por_rol',
  titulo: m('Vistas guardadas por rol'),
  clave: (r) => `${r.roleCode}/${r.viewKey}/${String(r.name).toLowerCase()}`,
  async leer({ db, orgId }) {
    // Solo las de un rol: las personales son de cada persona y no viajan.
    return db`
      SELECT ro.code AS "roleCode", v.view_key AS "viewKey", v.name, v.is_default AS "isDefault", v.config
      FROM wms.view_pref v JOIN wms.role ro ON ro.id = v.role_id
      WHERE v.org_id = ${orgId} AND v.archived_at IS NULL AND v.role_id IS NOT NULL ORDER BY ro.code, v.view_key, lower(v.name)`;
  },
  async crear(r) {
    return { ops: [{ command: 'view_pref.save', input: r, que: t('Vista "{name}" del rol {roleCode}', { name: r.name, roleCode: r.roleCode }) }], bloqueado: [] };
  },
  async cambiar(r, _a, _c, l) {
    const id = await idDeVista(l, r);
    return { ops: [{ command: 'view_pref.save', input: id ? { ...r, id } : r, que: t('Actualizar la vista "{name}" del rol {roleCode}', { name: r.name, roleCode: r.roleCode }) }], bloqueado: [] };
  },
  async archivar(a, l) {
    const id = await idDeVista(l, a);
    return id ? [{ command: 'view_pref.archive', input: { id }, que: t('Archivar la vista "{name}" del rol {roleCode}', { name: a.name, roleCode: a.roleCode }) }] : [];
  },
};

/**
 * Diseños publicados desde pantalla: flujos de la pistola, comandos compuestos
 * (macros), textos de comandos y procesos del sistema (modules/flows.ts,
 * command-designs.ts y processes.ts). Viaja
 * solo lo publicado; en el destino se guarda como versión nueva, se valida
 * contra los comandos y reglas de ese ambiente y se publica. Los avisos ya se
 * aceptaron en el origen. Va al final: puede usar reglas propias y almacenes.
 */
const disenos: Seccion = {
  nombre: 'disenos',
  titulo: m('Diseños publicados (flujos de la pistola, macros, textos de comandos y procesos del sistema)'),
  clave: (r) => `${r.kind}/${r.warehouseCode ?? '*'}/${r.key}`,
  async leer({ db, orgId }) {
    return db<Registro[]>`
      SELECT d.kind, d.key, w.code AS "warehouseCode", d.definition
      FROM wms.design_version d LEFT JOIN wms.warehouse w ON w.id = d.warehouse_id
      WHERE d.org_id = ${orgId} AND d.status = 'published' ORDER BY d.kind, w.code NULLS FIRST, d.key`;
  },
  async crear(r) {
    const wh = r.warehouseCode ? { warehouseCode: r.warehouseCode } : {};
    const donde = r.warehouseCode ? t('en {warehouseCode}', { warehouseCode: r.warehouseCode }) : t('en toda la organización');
    if (r.kind === 'flow') {
      return { ops: [
        { command: 'flow.save_draft', input: { flowId: r.key, definicion: r.definition, ...wh, nota: t('Traído de otro ambiente') }, que: t('Guardar el flujo {key} {donde}', { key: r.key, donde }) },
        { command: 'flow.publish', input: { flowId: r.key, version: 'ultima', ...wh, aceptoAvisos: true }, que: t('Publicar el flujo {key} {donde}', { key: r.key, donde }) },
      ], bloqueado: [] };
    }
    if (r.kind === 'macro') {
      return { ops: [
        { command: 'macro.save_draft', input: { code: r.key, definicion: r.definition, ...wh, nota: t('Traída de otro ambiente') }, que: t('Guardar la macro {key}', { key: r.key }) },
        { command: 'macro.publish', input: { code: r.key, version: 'ultima', ...wh, aceptoAvisos: true }, que: t('Publicar la macro {key}', { key: r.key }) },
      ], bloqueado: [] };
    }
    if (r.kind === 'process') {
      return { ops: [
        { command: 'process.save_draft', input: { processId: r.key, definicion: r.definition, ...wh, nota: t('Traído de otro ambiente') }, que: t('Guardar el proceso {key} {donde}', { key: r.key, donde }) },
        { command: 'process.publish', input: { processId: r.key, version: 'ultima', ...wh, aceptoAvisos: true }, que: t('Publicar el proceso {key} {donde}', { key: r.key, donde }) },
      ], bloqueado: [] };
    }
    return { ops: [{ command: 'command_text.publish', input: { command: r.key, texto: r.definition }, que: t('Textos del comando {key}', { key: r.key }) }], bloqueado: [] };
  },
  async cambiar(r, _a, _c, l) {
    return disenos.crear(r, l);
  },
  async archivar(a) {
    const wh = a.warehouseCode ? { warehouseCode: a.warehouseCode } : {};
    if (a.kind === 'flow') return [{ command: 'flow.rollback', input: { flowId: a.key, ...wh, motivo: motivoArchivo }, que: t('Regresar el flujo {key} a lo de fábrica', { key: a.key }) }];
    if (a.kind === 'macro') return [{ command: 'macro.rollback', input: { code: a.key, ...wh, motivo: motivoArchivo }, que: t('Retirar la macro {key}', { key: a.key }) }];
    if (a.kind === 'process') return [{ command: 'process.rollback', input: { processId: a.key, ...wh, motivo: motivoArchivo }, que: t('Regresar el proceso {key} a lo de fábrica', { key: a.key }) }];
    return [{ command: 'command_text.rollback', input: { command: a.key, motivo: motivoArchivo }, que: t('Textos de fábrica para {key}', { key: a.key }) }];
  },
};

/** Todas las secciones, en el orden en que se aplican. */
export const SECCIONES: Seccion[] = [
  roles, duenos, clases, familias, tiposUbicacion, almacenes, zonas, ubicaciones, articulos,
  gruposAlmacenaje, miembrosGrupo, compatibilidad, camposPersonalizados, ajustes, reglasPropias, plantillasOla, equipos, vistasPorRol, disenos,
];

export const SECCION_POR_NOMBRE = new Map(SECCIONES.map((s) => [s.nombre, s]));
