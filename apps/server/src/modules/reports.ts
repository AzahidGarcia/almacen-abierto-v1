// Reportes armables: el usuario elige una fuente (inventario, movimientos,
// pedidos, tareas, recepciones, conteos, cobro...), columnas, filtros,
// agrupación y orden; lo guarda con nombre, lo comparte con roles y lo
// exporta a Excel (XLSX) o CSV.
//
// Seguridad (lo más importante de este archivo):
//  - El usuario NUNCA escribe SQL. Cada columna, operador y fuente sale de
//    una lista fija de este archivo; si algo no está en la lista, se rechaza.
//  - Los valores de los filtros van SIEMPRE como parámetros ($1, $2...).
//  - Los campos personalizados se leen con su código como parámetro.
//  - La consulta corre como cualquier consulta (core/queries.ts): transacción
//    de solo lectura, aislamiento por organización y por dueño en la base
//    (RLS), y además aquí se filtra por los almacenes y dueños del usuario.
//  - Límite de filas (ajuste report.max_rows) y de tiempo (statement_timeout).
import { z } from 'zod';
import type { Tx } from '../db/client.js';
import type { Registry } from '../core/registry.js';
import { defineSetting, resolveSetting } from '../core/config.js';
import { conflict, forbidden, invalid, missing } from '../core/errors.js';
import { hasPermission } from '../core/authz.js';
import { CUSTOM_ENTITIES, loadFieldDefs, type CustomEntity, type CustomType } from '../core/custom-fields.js';
import type { Actor } from '../core/types.js';
import { m, minuscula, t } from '../idiomas/index.js';

export const REPORT_MAX_ROWS = defineSetting({
  key: 'report.max_rows',
  label: m('Máximo de filas por reporte'),
  description: m('Tope de filas que devuelve o exporta un reporte armable. Protege a la base de consultas enormes.'),
  default: 50_000,
  schema: z.number().int().min(100).max(200_000),
  scopes: ['org'],
});

export const REPORT_TIMEOUT_SECONDS = defineSetting({
  key: 'report.timeout_seconds',
  label: m('Tiempo máximo de un reporte (segundos)'),
  description: m('Si la consulta tarda más, se corta con un aviso para que se filtre más.'),
  default: 15,
  schema: z.number().int().min(1).max(20),
  scopes: ['org'],
});

type ColType = 'text' | 'number' | 'date' | 'datetime' | 'boolean';
interface Column { label: string; expr: string; type: ColType }
interface Source {
  label: string;
  description: string;
  /** FROM con sus JOIN. Texto fijo: nunca lleva datos del usuario. */
  from: string;
  orgCol: string;
  warehouseCol: string | null;
  ownerCol: string | null;
  /** true si ownerCol puede ser null (tareas de conteo sin dueño). */
  ownerNullable?: boolean;
  /** Entidades con campos personalizados que la fuente puede mostrar, y la expresión de su id. */
  custom: Partial<Record<CustomEntity, string>>;
  columns: Record<string, Column>;
}

// Columnas que se repiten en varias fuentes.
const whCols = { warehouse: { label: m('Almacén'), expr: 'w.code', type: 'text' } } satisfies Record<string, Column>;
const itemCols = {
  sku: { label: 'SKU', expr: 'it.sku', type: 'text' },
  description: { label: m('Descripción'), expr: 'it.description', type: 'text' },
  item_class: { label: m('Clase de artículo'), expr: 'ic.code', type: 'text' },
  base_uom: { label: m('Unidad base'), expr: 'it.base_uom', type: 'text' },
} satisfies Record<string, Column>;

/** Lista permitida de fuentes. Para agregar una, copia el patrón. */
export const REPORT_SOURCES: Record<string, Source> = {
  inventory: {
    label: m('Inventario (saldos)'),
    description: m('Lo que hay ahora, por ubicación, artículo, lote, LPN y estado.'),
    from: `wms.inventory_balance b
      JOIN wms.warehouse w ON w.id = b.warehouse_id JOIN wms.location l ON l.id = b.location_id JOIN wms.zone z ON z.id = l.zone_id
      JOIN wms.item it ON it.id = b.item_id LEFT JOIN wms.item_class ic ON ic.id = it.item_class_id JOIN wms.owner o ON o.id = b.owner_id
      LEFT JOIN wms.lot lot ON lot.id = b.lot_id LEFT JOIN wms.lpn lpn ON lpn.id = b.lpn_id`,
    orgCol: 'b.org_id', warehouseCol: 'b.warehouse_id', ownerCol: 'b.owner_id',
    custom: { item: 'it.id', location: 'l.id', owner: 'o.id', lpn: 'b.lpn_id' },
    columns: {
      ...whCols,
      zone: { label: m('Zona'), expr: 'z.code', type: 'text' },
      location: { label: m('Ubicación'), expr: 'l.code', type: 'text' },
      location_role: { label: m('Uso de la ubicación'), expr: 'l.role', type: 'text' },
      owner: { label: m('Dueño'), expr: 'o.code', type: 'text' },
      ...itemCols,
      lot: { label: m('Lote'), expr: 'lot.lot_code', type: 'text' },
      expiry_date: { label: m('Caducidad'), expr: 'lot.expiry_date', type: 'date' },
      days_to_expiry: { label: m('Días para caducar'), expr: '(lot.expiry_date - current_date)', type: 'number' },
      serial: { label: m('Serie'), expr: 'b.serial', type: 'text' },
      lpn: { label: 'LPN', expr: 'lpn.code', type: 'text' },
      status: { label: m('Estado'), expr: 'b.status', type: 'text' },
      qty: { label: m('Cantidad'), expr: 'b.qty', type: 'number' },
      allocated_qty: { label: m('Asignado'), expr: 'b.allocated_qty', type: 'number' },
      available_qty: { label: m('Disponible'), expr: '(b.qty - b.allocated_qty)', type: 'number' },
      updated_at: { label: m('Último cambio'), expr: 'b.updated_at', type: 'datetime' },
    },
  },
  movements: {
    label: m('Movimientos de inventario'),
    description: m('El libro de movimientos: entradas, acomodos, surtidos, ajustes, correcciones. Inmutable.'),
    from: `wms.inventory_movement m
      JOIN wms.warehouse w ON w.id = m.warehouse_id JOIN wms.item it ON it.id = m.item_id LEFT JOIN wms.item_class ic ON ic.id = it.item_class_id
      JOIN wms.owner o ON o.id = m.owner_id LEFT JOIN wms.lot lot ON lot.id = m.lot_id
      LEFT JOIN wms.location fl ON fl.id = m.from_location_id LEFT JOIN wms.location tl ON tl.id = m.to_location_id
      LEFT JOIN wms.app_user u ON u.id = m.created_by`,
    orgCol: 'm.org_id', warehouseCol: 'm.warehouse_id', ownerCol: 'm.owner_id',
    custom: { item: 'it.id', owner: 'o.id' },
    columns: {
      id: { label: m('Folio'), expr: 'm.id', type: 'number' },
      created_at: { label: m('Fecha y hora'), expr: 'm.created_at', type: 'datetime' },
      day: { label: m('Día'), expr: '(m.created_at AT TIME ZONE w.timezone)::date', type: 'date' },
      ...whCols,
      movement_type: { label: m('Tipo'), expr: 'm.movement_type', type: 'text' },
      category: { label: m('Categoría'), expr: 'm.category', type: 'text' },
      reason_code: { label: m('Motivo'), expr: 'm.reason_code', type: 'text' },
      owner: { label: m('Dueño'), expr: 'o.code', type: 'text' },
      ...itemCols,
      lot: { label: m('Lote'), expr: 'lot.lot_code', type: 'text' },
      serial: { label: m('Serie'), expr: 'm.serial', type: 'text' },
      from_location: { label: m('Desde'), expr: 'fl.code', type: 'text' },
      to_location: { label: m('Hacia'), expr: 'tl.code', type: 'text' },
      from_status: { label: m('Estado origen'), expr: 'm.from_status', type: 'text' },
      to_status: { label: m('Estado destino'), expr: 'm.to_status', type: 'text' },
      qty: { label: m('Cantidad'), expr: 'm.qty', type: 'number' },
      is_correction: { label: m('Es corrección'), expr: '(m.corrects_movement_id IS NOT NULL)', type: 'boolean' },
      user: { label: m('Usuario'), expr: 'u.username', type: 'text' },
    },
  },
  orders: {
    label: m('Pedidos de salida'),
    description: m('Un renglón por pedido con sus totales de unidades.'),
    from: `wms.outbound_order ord
      JOIN wms.warehouse w ON w.id = ord.warehouse_id JOIN wms.owner o ON o.id = ord.owner_id
      LEFT JOIN wms.partner cu ON cu.id = ord.customer_id LEFT JOIN wms.partner ca ON ca.id = ord.carrier_id
      LEFT JOIN LATERAL (SELECT count(*) AS lines, sum(qty) AS qty, sum(picked_qty) AS picked, sum(shipped_qty) AS shipped, sum(short_qty) AS short
                         FROM wms.order_line ol WHERE ol.order_id = ord.id) tot ON true`,
    orgCol: 'ord.org_id', warehouseCol: 'ord.warehouse_id', ownerCol: 'ord.owner_id',
    custom: { order: 'ord.id', owner: 'o.id', partner: 'ord.customer_id' },
    columns: {
      ...whCols,
      order_number: { label: m('Pedido'), expr: 'ord.order_number', type: 'text' },
      status: { label: m('Estado'), expr: 'ord.status', type: 'text' },
      owner: { label: m('Dueño'), expr: 'o.code', type: 'text' },
      customer: { label: m('Cliente'), expr: 'cu.code', type: 'text' },
      customer_name: { label: m('Nombre del cliente'), expr: 'cu.name', type: 'text' },
      carrier: { label: m('Transportista'), expr: 'ca.code', type: 'text' },
      priority: { label: m('Prioridad'), expr: 'ord.priority', type: 'number' },
      requested_ship_date: { label: m('Fecha pedida de embarque'), expr: 'ord.requested_ship_date', type: 'date' },
      created_at: { label: m('Creado'), expr: 'ord.created_at', type: 'datetime' },
      shipped_at: { label: m('Embarcado'), expr: 'ord.shipped_at', type: 'datetime' },
      lines: { label: m('Líneas'), expr: 'tot.lines', type: 'number' },
      qty: { label: m('Unidades pedidas'), expr: 'tot.qty', type: 'number' },
      picked_qty: { label: m('Unidades surtidas'), expr: 'tot.picked', type: 'number' },
      shipped_qty: { label: m('Unidades embarcadas'), expr: 'tot.shipped', type: 'number' },
      short_qty: { label: m('Unidades faltantes'), expr: 'tot.short', type: 'number' },
      fill_rate_pct: { label: m('Cumplimiento %'), expr: "round(100 * coalesce(tot.shipped, 0) / nullif(tot.qty, 0), 1)", type: 'number' },
    },
  },
  order_lines: {
    label: m('Líneas de pedido'),
    description: m('Un renglón por línea: pedido, artículo, cantidades pedidas, asignadas, surtidas, empacadas, embarcadas y faltantes.'),
    from: `wms.order_line ln JOIN wms.outbound_order ord ON ord.id = ln.order_id
      JOIN wms.warehouse w ON w.id = ord.warehouse_id JOIN wms.owner o ON o.id = ord.owner_id
      JOIN wms.item it ON it.id = ln.item_id LEFT JOIN wms.item_class ic ON ic.id = it.item_class_id
      LEFT JOIN wms.partner cu ON cu.id = ord.customer_id`,
    orgCol: 'ln.org_id', warehouseCol: 'ord.warehouse_id', ownerCol: 'ord.owner_id',
    custom: { order_line: 'ln.id', order: 'ord.id', item: 'it.id' },
    columns: {
      ...whCols,
      order_number: { label: m('Pedido'), expr: 'ord.order_number', type: 'text' },
      order_status: { label: m('Estado del pedido'), expr: 'ord.status', type: 'text' },
      line_no: { label: m('Línea'), expr: 'ln.line_no', type: 'number' },
      owner: { label: m('Dueño'), expr: 'o.code', type: 'text' },
      customer: { label: m('Cliente'), expr: 'cu.code', type: 'text' },
      ...itemCols,
      lot_requested: { label: m('Lote pedido'), expr: 'ln.lot_code', type: 'text' },
      qty: { label: m('Pedido'), expr: 'ln.qty', type: 'number' },
      allocated_qty: { label: m('Asignado'), expr: 'ln.allocated_qty', type: 'number' },
      picked_qty: { label: m('Surtido'), expr: 'ln.picked_qty', type: 'number' },
      packed_qty: { label: m('Empacado'), expr: 'ln.packed_qty', type: 'number' },
      shipped_qty: { label: m('Embarcado'), expr: 'ln.shipped_qty', type: 'number' },
      short_qty: { label: m('Faltante'), expr: 'ln.short_qty', type: 'number' },
      requested_ship_date: { label: m('Fecha pedida de embarque'), expr: 'ord.requested_ship_date', type: 'date' },
    },
  },
  tasks: {
    label: m('Tareas de piso'),
    description: m('Acomodo, surtido, conteo, reabasto y movimientos: quién, cuándo, cuánto y cuánto tardó.'),
    from: `wms.task t JOIN wms.warehouse w ON w.id = t.warehouse_id
      LEFT JOIN wms.item it ON it.id = t.item_id LEFT JOIN wms.item_class ic ON ic.id = it.item_class_id
      LEFT JOIN wms.owner o ON o.id = t.owner_id LEFT JOIN wms.lot lot ON lot.id = t.lot_id
      LEFT JOIN wms.location fl ON fl.id = t.from_location_id LEFT JOIN wms.location tl ON tl.id = t.to_location_id
      LEFT JOIN wms.app_user u ON u.id = t.assigned_to`,
    orgCol: 't.org_id', warehouseCol: 't.warehouse_id', ownerCol: 't.owner_id', ownerNullable: true,
    custom: { item: 'it.id' },
    columns: {
      ...whCols,
      kind: { label: m('Tipo'), expr: 't.kind', type: 'text' },
      status: { label: m('Estado'), expr: 't.status', type: 'text' },
      priority: { label: m('Prioridad'), expr: 't.priority', type: 'number' },
      user: { label: m('Asignada a'), expr: 'u.username', type: 'text' },
      owner: { label: m('Dueño'), expr: 'o.code', type: 'text' },
      ...itemCols,
      lot: { label: m('Lote'), expr: 'lot.lot_code', type: 'text' },
      from_location: { label: m('Desde'), expr: 'fl.code', type: 'text' },
      to_location: { label: m('Hacia'), expr: 'tl.code', type: 'text' },
      qty: { label: m('Cantidad'), expr: 't.qty', type: 'number' },
      done_qty: { label: m('Hecho'), expr: 't.done_qty', type: 'number' },
      created_at: { label: m('Creada'), expr: 't.created_at', type: 'datetime' },
      started_at: { label: m('Iniciada'), expr: 't.started_at', type: 'datetime' },
      finished_at: { label: m('Terminada'), expr: 't.finished_at', type: 'datetime' },
      day: { label: m('Día'), expr: '(t.created_at AT TIME ZONE w.timezone)::date', type: 'date' },
      minutes: { label: m('Minutos'), expr: 'round(extract(epoch FROM (t.finished_at - t.started_at)) / 60.0, 1)', type: 'number' },
    },
  },
  receipts: {
    label: m('Recepciones'),
    description: m('Lo recibido línea por línea: recibo, documento, artículo, lote, estado y temperatura.'),
    from: `wms.receipt_line rl JOIN wms.receipt r ON r.id = rl.receipt_id
      JOIN wms.warehouse w ON w.id = r.warehouse_id JOIN wms.owner o ON o.id = r.owner_id
      JOIN wms.item it ON it.id = rl.item_id LEFT JOIN wms.item_class ic ON ic.id = it.item_class_id
      LEFT JOIN wms.lot lot ON lot.id = rl.lot_id LEFT JOIN wms.asn a ON a.id = r.asn_id
      LEFT JOIN wms.partner sp ON sp.id = a.supplier_id LEFT JOIN wms.lpn lpn ON lpn.id = rl.lpn_id`,
    orgCol: 'rl.org_id', warehouseCol: 'r.warehouse_id', ownerCol: 'r.owner_id',
    custom: { receipt: 'r.id', asn: 'a.id', item: 'it.id', lpn: 'rl.lpn_id' },
    columns: {
      ...whCols,
      receipt_number: { label: m('Recibo'), expr: 'r.receipt_number', type: 'text' },
      receipt_status: { label: m('Estado del recibo'), expr: 'r.status', type: 'text' },
      document: { label: m('ASN / OC'), expr: 'a.asn_number', type: 'text' },
      supplier: { label: m('Proveedor'), expr: 'sp.code', type: 'text' },
      owner: { label: m('Dueño'), expr: 'o.code', type: 'text' },
      ...itemCols,
      lot: { label: m('Lote'), expr: 'lot.lot_code', type: 'text' },
      expiry_date: { label: m('Caducidad'), expr: 'lot.expiry_date', type: 'date' },
      lpn: { label: 'LPN', expr: 'lpn.code', type: 'text' },
      qty: { label: m('Cantidad'), expr: 'rl.qty', type: 'number' },
      stock_status: { label: m('Estado del inventario'), expr: 'rl.stock_status', type: 'text' },
      temperature_c: { label: m('Temperatura °C'), expr: 'rl.temperature_c', type: 'number' },
      voided: { label: m('Anulada'), expr: 'rl.voided', type: 'boolean' },
      created_at: { label: m('Recibido'), expr: 'rl.created_at', type: 'datetime' },
      day: { label: m('Día'), expr: '(rl.created_at AT TIME ZONE w.timezone)::date', type: 'date' },
    },
  },
  counts: {
    label: m('Conteos'),
    description: m('Resultados de conteos cíclicos: lo que decía el sistema, lo contado, la diferencia y su valor.'),
    from: `wms.count_result cr JOIN wms.count_plan cp ON cp.id = cr.plan_id
      JOIN wms.warehouse w ON w.id = cp.warehouse_id JOIN wms.location l ON l.id = cr.location_id
      JOIN wms.item it ON it.id = cr.item_id LEFT JOIN wms.item_class ic ON ic.id = it.item_class_id
      JOIN wms.owner o ON o.id = cr.owner_id LEFT JOIN wms.lot lot ON lot.id = cr.lot_id
      LEFT JOIN wms.app_user u ON u.id = cr.counted_by`,
    orgCol: 'cr.org_id', warehouseCol: 'cp.warehouse_id', ownerCol: 'cr.owner_id',
    custom: { item: 'it.id', location: 'l.id' },
    columns: {
      ...whCols,
      plan: { label: m('Plan de conteo'), expr: 'cp.name', type: 'text' },
      location: { label: m('Ubicación'), expr: 'l.code', type: 'text' },
      owner: { label: m('Dueño'), expr: 'o.code', type: 'text' },
      ...itemCols,
      lot: { label: m('Lote'), expr: 'lot.lot_code', type: 'text' },
      attempt: { label: m('Intento'), expr: 'cr.attempt', type: 'number' },
      system_qty: { label: m('Sistema'), expr: 'cr.system_qty', type: 'number' },
      counted_qty: { label: m('Contado'), expr: 'cr.counted_qty', type: 'number' },
      variance: { label: m('Diferencia'), expr: 'cr.variance', type: 'number' },
      variance_value: { label: m('Valor de la diferencia'), expr: '(cr.variance * cr.unit_cost)', type: 'number' },
      status: { label: m('Estado'), expr: 'cr.status', type: 'text' },
      user: { label: m('Contó'), expr: 'u.username', type: 'text' },
      created_at: { label: m('Fecha'), expr: 'cr.created_at', type: 'datetime' },
    },
  },
  billing: {
    label: m('Cobro 3PL'),
    description: m('Cargos calculados por dueño, concepto y día.'),
    from: `wms.billing_charge bc JOIN wms.warehouse w ON w.id = bc.warehouse_id JOIN wms.owner o ON o.id = bc.owner_id`,
    orgCol: 'bc.org_id', warehouseCol: 'bc.warehouse_id', ownerCol: 'bc.owner_id',
    custom: { owner: 'o.id' },
    columns: {
      ...whCols,
      owner: { label: m('Dueño'), expr: 'o.code', type: 'text' },
      owner_name: { label: m('Nombre del dueño'), expr: 'o.name', type: 'text' },
      event: { label: m('Concepto'), expr: 'bc.event', type: 'text' },
      source_kind: { label: m('Origen'), expr: 'bc.source_kind', type: 'text' },
      activity_date: { label: m('Día'), expr: 'bc.activity_date', type: 'date' },
      qty: { label: m('Cantidad'), expr: 'bc.qty', type: 'number' },
      rate: { label: m('Tarifa'), expr: 'bc.rate', type: 'number' },
      amount: { label: m('Importe'), expr: 'bc.amount', type: 'number' },
      currency: { label: m('Moneda'), expr: 'bc.currency', type: 'text' },
    },
  },
};

export const FILTER_OPS = ['eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'contains', 'starts', 'in', 'between', 'empty', 'not_empty'] as const;
export const AGG_FNS = ['count', 'sum', 'avg', 'min', 'max'] as const;
const OP_LABEL: Record<(typeof FILTER_OPS)[number], string> = {
  eq: m('es igual a'), ne: m('es distinto de'), gt: m('mayor que'), gte: m('mayor o igual que'), lt: m('menor que'), lte: m('menor o igual que'),
  contains: m('contiene'), starts: m('empieza con'), in: m('es uno de'), between: m('entre'), empty: m('está vacío'), not_empty: m('tiene valor'),
};

const columnKey = z.string().max(80);
export const reportDefinition = z.object({
  source: z.string().max(40),
  columns: z.array(columnKey).max(40).default([]),
  filters: z.array(z.object({
    column: columnKey, op: z.enum(FILTER_OPS),
    value: z.union([z.string(), z.number(), z.boolean(), z.array(z.union([z.string(), z.number()])).max(200)]).optional(),
    value2: z.union([z.string(), z.number()]).optional(),
  })).max(20).default([]),
  groupBy: z.array(columnKey).max(10).default([]),
  aggregates: z.array(z.object({ column: columnKey, fn: z.enum(AGG_FNS) })).max(10).default([]),
  sort: z.array(z.object({ column: columnKey, dir: z.enum(['asc', 'desc']).default('asc') })).max(5).default([]),
  limit: z.number().int().min(1).max(200_000).optional(),
});
export type ReportDefinition = z.infer<typeof reportDefinition>;

interface ResolvedColumn { key: string; label: string; expr: string; type: ColType; lateral?: CustomEntity }

/** Columnas de una fuente, incluidas las de campos personalizados de la organización. */
async function sourceColumns(db: Tx, orgId: string, sourceKey: string): Promise<{ source: Source; cols: Map<string, ResolvedColumn>; customParams: string[] }> {
  const source = REPORT_SOURCES[sourceKey];
  if (!source) throw invalid(t('No existe la fuente "{sourceKey}". Fuentes: {list}.', { sourceKey, list: Object.keys(REPORT_SOURCES).join(', ') }));
  const cols = new Map<string, ResolvedColumn>();
  for (const [key, c] of Object.entries(source.columns)) cols.set(key, { key, ...c });
  // Campos personalizados: cf.<entidad>.<codigo>. El código va como parámetro;
  // aquí solo guardamos su posición en customParams.
  const customParams: string[] = [];
  for (const entity of Object.keys(source.custom) as CustomEntity[]) {
    for (const def of await loadFieldDefs(db, orgId, entity)) {
      customParams.push(def.code);
      const p = `$__cf${customParams.length - 1}`; // se reemplaza por $n al armar la consulta
      const cast = castFor(def.data_type);
      cols.set(`cf.${entity}.${def.code}`, {
        key: `cf.${entity}.${def.code}`, label: `${def.label} (${minuscula(CUSTOM_ENTITIES[entity])})`,
        expr: `(cf_${entity}.v ->> ${p})${cast}`, type: typeFor(def.data_type), lateral: entity,
      });
    }
  }
  return { source, cols, customParams };
}

function castFor(t: CustomType): string {
  return t === 'number' ? '::numeric' : t === 'date' ? '::date' : t === 'boolean' ? '::boolean' : '';
}
function typeFor(t: CustomType): ColType {
  return t === 'number' ? 'number' : t === 'date' ? 'date' : t === 'boolean' ? 'boolean' : 'text';
}

/** Convierte el valor de un filtro al tipo de la columna (o explica qué está mal). */
function filterValue(col: ResolvedColumn, v: unknown): string | number | boolean {
  if (v === undefined || v === null || v === '') throw invalid(t('El filtro de "{label}" necesita un valor.', { label: col.label }));
  switch (col.type) {
    case 'number': {
      const n = Number(v);
      if (!Number.isFinite(n)) throw invalid(t('El filtro de "{label}" debe ser número.', { label: col.label }));
      return n;
    }
    case 'date':
    case 'datetime': {
      const s = String(v);
      if (!/^\d{4}-\d{2}-\d{2}([T ][\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/.test(s)) throw invalid(t('El filtro de "{label}" debe ser fecha AAAA-MM-DD.', { label: col.label }));
      return s;
    }
    case 'boolean':
      return v === true || ['true', 'si', t('sí'), '1'].includes(String(v).toLowerCase());
    default:
      return String(v).slice(0, 200);
  }
}

export interface BuiltReport {
  text: string;
  params: (string | number | boolean)[];
  columns: { key: string; label: string; type: ColType }[];
}

/**
 * Arma el SELECT a partir de la definición. Todo nombre de columna se busca
 * en la lista permitida y todo valor va como parámetro.
 */
export async function buildReportQuery(db: Tx, actor: Actor, def: ReportDefinition, limit: number): Promise<BuiltReport> {
  const { source, cols, customParams } = await sourceColumns(db, actor.orgId, def.source);
  const params: (string | number | boolean)[] = [];
  const p = (v: string | number | boolean) => `$${params.push(v)}`;
  const usedLaterals = new Set<CustomEntity>();
  const get = (key: string, where: string): ResolvedColumn => {
    const c = cols.get(key);
    if (!c) throw invalid(t('La columna "{key}" no existe en {label} ({where}).', { key, label: source.label, where }));
    if (c.lateral) usedLaterals.add(c.lateral);
    return c;
  };

  // 1) SELECT: columnas normales, o agrupadas + agregados.
  const grouped = def.groupBy.length > 0 || def.aggregates.length > 0;
  const outCols: { key: string; label: string; type: ColType; sql: string }[] = [];
  if (grouped) {
    for (const k of def.groupBy) { const c = get(k, t('agrupar')); outCols.push({ key: k, label: c.label, type: c.type, sql: c.expr }); }
    for (const a of def.aggregates) {
      const c = get(a.column, t('totales'));
      if (a.fn !== 'count' && a.fn !== 'min' && a.fn !== 'max' && c.type !== 'number') throw invalid(a.fn === 'sum' ? t('Solo se puede sumar una columna numérica; "{label}" no lo es.', { label: t(c.label) }) : t('Solo se puede promediar una columna numérica; "{label}" no lo es.', { label: t(c.label) }));
      const column = minuscula(c.label);
      const label = {
        count: t('Cuántos {column}', { column }), sum: t('Suma de {column}', { column }), avg: t('Promedio de {column}', { column }),
        min: t('Mínimo de {column}', { column }), max: t('Máximo de {column}', { column }),
      }[a.fn];
      const sqlFn = a.fn === 'count' ? `count(${c.expr})` : a.fn === 'avg' ? `round(avg(${c.expr}), 2)` : `${a.fn}(${c.expr})`;
      outCols.push({ key: `${a.fn}_${a.column}`, label, type: a.fn === 'count' || c.type === 'number' ? 'number' : c.type, sql: sqlFn });
    }
    if (!outCols.length) throw invalid(t('Elige al menos una columna para agrupar o un total.'));
  } else {
    if (!def.columns.length) throw invalid(t('Elige al menos una columna.'));
    for (const k of def.columns) { const c = get(k, t('columnas')); outCols.push({ key: k, label: c.label, type: c.type, sql: c.expr }); }
  }

  // 2) WHERE: organización + alcance del usuario + filtros del reporte.
  const where: string[] = [`${source.orgCol} = ${p(actor.orgId)}`];
  if (source.warehouseCol && !actor.scope.allWarehouses) {
    const ids = actor.scope.warehouseIds.length ? actor.scope.warehouseIds : ['00000000-0000-0000-0000-000000000000'];
    where.push(`${source.warehouseCol} IN (${ids.map((id) => `${p(id)}::uuid`).join(', ')})`);
  }
  if (source.ownerCol && !actor.scope.allOwners) {
    const ids = actor.scope.ownerIds.length ? actor.scope.ownerIds : ['00000000-0000-0000-0000-000000000000'];
    const inList = `${source.ownerCol} IN (${ids.map((id) => `${p(id)}::uuid`).join(', ')})`;
    where.push(source.ownerNullable ? `(${source.ownerCol} IS NULL OR ${inList})` : inList);
  }
  for (const f of def.filters) {
    const c = get(f.column, t('filtros'));
    const e = c.type === 'text' ? `${c.expr}::text` : c.expr;
    switch (f.op) {
      case 'empty': where.push(`(${c.expr}) IS NULL`); break;
      case 'not_empty': where.push(`(${c.expr}) IS NOT NULL`); break;
      case 'contains':
      case 'starts': {
        // Se escapan % y _ para que el texto se busque tal cual.
        const s = String(f.value ?? '').replace(/[\\%_]/g, (m) => `\\${m}`);
        if (!s) throw invalid(t('El filtro de "{label}" necesita un texto.', { label: c.label }));
        where.push(`(${c.expr})::text ILIKE ${p(f.op === 'contains' ? `%${s}%` : `${s}%`)}`);
        break;
      }
      case 'in': {
        const list = Array.isArray(f.value) ? f.value : String(f.value ?? '').split(/[|,]/).map((x) => x.trim()).filter(Boolean);
        if (!list.length) throw invalid(t('El filtro "es uno de" de "{label}" necesita al menos un valor.', { label: c.label }));
        if (list.length > 200) throw invalid(t('Máximo 200 valores en "es uno de".'));
        where.push(`${e} IN (${list.map((v) => p(filterValue(c, v))).join(', ')})`);
        break;
      }
      case 'between':
        where.push(`${e} BETWEEN ${p(filterValue(c, f.value))} AND ${p(filterValue(c, f.value2))}`);
        break;
      default: {
        const op = { eq: '=', ne: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' }[f.op];
        // "distinto de" también incluye los vacíos, como lo espera una persona.
        where.push(f.op === 'ne' ? `(${e} ${op} ${p(filterValue(c, f.value))} OR (${c.expr}) IS NULL)` : `${e} ${op} ${p(filterValue(c, f.value))}`);
      }
    }
  }

  // 3) ORDER BY: por columnas de salida (incluidos los totales).
  const order: string[] = [];
  for (const s of def.sort) {
    const out = outCols.findIndex((o) => o.key === s.column);
    if (out === -1) throw invalid(t('Para ordenar por "{column}" inclúyela en el reporte.', { column: s.column }));
    order.push(`${out + 1} ${s.dir === 'desc' ? 'DESC' : 'ASC'} NULLS LAST`);
  }

  // 4) Campos personalizados: un LATERAL por entidad usada (una lectura por fila).
  const laterals = [...usedLaterals].map((ent) =>
    `LEFT JOIN LATERAL (SELECT wms.custom_values('${ent}', ${source.custom[ent]}) AS v) cf_${ent} ON true`);

  let text = `SELECT ${outCols.map((o, n) => `${o.sql} AS c${n}`).join(', ')}
    FROM ${source.from} ${laterals.join(' ')}
    WHERE ${where.join(' AND ')}`;
  if (grouped && def.groupBy.length) text += ` GROUP BY ${def.groupBy.map((_, n) => n + 1).join(', ')}`;
  if (order.length) text += ` ORDER BY ${order.join(', ')}`;
  text += ` LIMIT ${Number(limit) + 1}`; // una de más para saber si se cortó

  // Los códigos de campos personalizados van como parámetros.
  text = text.replace(/\$__cf(\d+)/g, (_, n: string) => p(customParams[Number(n)]!));
  return { text, params, columns: outCols.map(({ key, label, type }) => ({ key, label, type })) };
}

/** Ejecuta un reporte armado; devuelve filas con las llaves de columna. */
export async function runReport(db: Tx, actor: Actor, def: ReportDefinition, requestedLimit?: number) {
  const max = (await resolveSetting<number>(db, actor.orgId, REPORT_MAX_ROWS.key)).value;
  const seconds = (await resolveSetting<number>(db, actor.orgId, REPORT_TIMEOUT_SECONDS.key)).value;
  const limit = Math.min(requestedLimit ?? def.limit ?? 500, max);
  const built = await buildReportQuery(db, actor, def, limit);
  // Límite de tiempo propio del reporte (dentro de la transacción de solo lectura).
  await db.unsafe(`SET LOCAL statement_timeout = '${Math.round(seconds * 1000)}ms'`);
  let raw: Record<string, unknown>[];
  try {
    raw = await db.unsafe(built.text, built.params as never[]);
  } catch (e) {
    if ((e as { code?: string }).code === '57014') {
      throw conflict(t('El reporte tardó más de {seconds} segundos. Agrega filtros (almacén, fechas, artículo) para hacerlo más chico.', { seconds }));
    }
    throw e;
  }
  const truncated = raw.length > limit;
  const rows = raw.slice(0, limit).map((r) => Object.fromEntries(built.columns.map((c, n) => [c.key, normalize(r[`c${n}`])])));
  return { columns: built.columns, rows, truncated, limit };
}

function normalize(v: unknown): unknown {
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'bigint') return Number(v);
  return v;
}

/** ¿El actor puede ver/correr este reporte guardado? */
async function canUseReport(db: Tx, actor: Actor, rep: { created_by: string | null; shared_roles: string[] }) {
  if (actor.permissions.includes('*') || rep.created_by === actor.id) return true;
  if (!rep.shared_roles.length || actor.kind !== 'user') return false;
  const roles = await db<{ code: string }[]>`
    SELECT r.code FROM wms.user_role ur JOIN wms.role r ON r.id = ur.role_id WHERE ur.user_id = ${actor.id} AND ur.revoked_at IS NULL`;
  return roles.some((r) => rep.shared_roles.includes(r.code));
}

export async function loadReport(db: Tx, actor: Actor, id: string) {
  const [rep] = await db<{ id: string; name: string; description: string | null; source: string; definition: ReportDefinition; shared_roles: string[]; created_by: string | null; archived_at: Date | null }[]>`
    SELECT id, name, description, source, definition, shared_roles, created_by, archived_at FROM wms.report_def WHERE id = ${id} AND org_id = ${actor.orgId}`;
  if (!rep || rep.archived_at) throw missing(t('No encontré el reporte.'));
  if (!(await canUseReport(db, actor, rep))) throw forbidden(t('Ese reporte no está compartido contigo.'));
  return rep;
}

/** Texto legible de los filtros (para la hoja "Reporte" del Excel). */
export function describeFilters(def: ReportDefinition): string[] {
  return def.filters.map((f) => `${f.column} ${t(OP_LABEL[f.op])}${f.op === 'empty' || f.op === 'not_empty' ? '' : ` ${Array.isArray(f.value) ? f.value.join(', ') : String(f.value ?? '')}${f.op === 'between' ? ` y ${String(f.value2 ?? '')}` : ''}`}`);
}

export function registerReports(r: Registry) {
  r.query({
    name: 'view.report_sources',
    description: m('Fuentes de los reportes armables con sus columnas (incluidos los campos personalizados), operadores de filtro y totales.'),
    permission: 'report.run',
    input: z.object({}),
    async handler(ctx) {
      const out = [];
      for (const key of Object.keys(REPORT_SOURCES)) {
        const { source, cols } = await sourceColumns(ctx.db, ctx.orgId, key);
        out.push({ key, label: source.label, description: source.description, columns: [...cols.values()].map(({ key: k, label, type }) => ({ key: k, label, type })) });
      }
      return { sources: out, operators: FILTER_OPS.map((op) => ({ op, label: t(OP_LABEL[op]) })), aggregates: AGG_FNS };
    },
  });

  r.query({
    name: 'report.run',
    description: m('Corre un reporte armable (guardado o al vuelo) y devuelve sus filas. Solo lectura, con límite de filas y de tiempo.'),
    input: z.object({ reportId: z.string().uuid().optional(), definition: reportDefinition.optional(), limit: z.number().int().min(1).max(200_000).optional() }),
    async handler(ctx, i) {
      let def: ReportDefinition;
      let name: string | null = null;
      if (i.reportId) {
        const rep = await loadReport(ctx.db, ctx.actor, i.reportId);
        def = reportDefinition.parse(rep.definition);
        name = rep.name;
      } else if (i.definition) {
        // Armar al vuelo es diseñar: pide el permiso de guardar reportes.
        if (!hasPermission(ctx.actor.permissions, 'report.save')) throw forbidden(t('Para armar un reporte nuevo necesitas el permiso "report.save". Puedes correr los que te compartieron.'));
        def = i.definition;
      } else throw invalid(t('Indica reportId o definition.'));
      return { name, source: def.source, filters: describeFilters(def), ...(await runReport(ctx.db, ctx.actor, def, i.limit)) };
    },
  });

  r.query({
    name: 'view.reports',
    description: m('Reportes guardados que puedes usar: los tuyos y los compartidos con tus roles.'),
    permission: 'report.run',
    input: z.object({}),
    async handler(ctx) {
      const rows = await ctx.db<{ id: string; name: string; description: string | null; source: string; definition: ReportDefinition; shared_roles: string[]; created_by: string | null; author: string | null; updated_at: Date }[]>`
        SELECT d.id, d.name, d.description, d.source, d.definition, d.shared_roles, d.created_by, u.display_name AS author, d.updated_at
        FROM wms.report_def d LEFT JOIN wms.app_user u ON u.id = d.created_by
        WHERE d.org_id = ${ctx.orgId} AND d.archived_at IS NULL ORDER BY lower(d.name)`;
      const out = [];
      for (const rep of rows) if (await canUseReport(ctx.db, ctx.actor, rep)) out.push({ ...rep, mine: rep.created_by === ctx.actor.id });
      return out;
    },
  });

  r.command({
    name: 'report.save',
    description: m('Guarda (o actualiza) un reporte armable con nombre y lo comparte con roles. Antes de guardar se valida contra la lista permitida.'),
    input: z.object({
      id: z.string().uuid().optional(), name: z.string().trim().min(1).max(80), description: z.string().trim().max(300).optional(),
      definition: reportDefinition, sharedRoles: z.array(z.string()).max(30).default([]),
    }),
    async handler(ctx, i) {
      // Validación completa: arma la consulta (sin correrla) para rechazar columnas u operadores inválidos.
      await buildReportQuery(ctx.tx, ctx.actor, i.definition, 1);
      if (i.sharedRoles.length) {
        const found = await ctx.tx<{ code: string }[]>`SELECT code FROM wms.role WHERE org_id = ${ctx.orgId} AND code = ANY(${i.sharedRoles}) AND archived_at IS NULL`;
        const unknown = i.sharedRoles.filter((c) => !found.some((f) => f.code === c));
        if (unknown.length) throw missing(t('No encontré los roles {roles}.', { roles: unknown.join(', ') }));
      }
      if (i.id) {
        const [rep] = await ctx.tx<{ created_by: string | null; name: string; definition: unknown; shared_roles: string[]; archived_at: Date | null }[]>`
          SELECT created_by, name, definition, shared_roles, archived_at FROM wms.report_def WHERE id = ${i.id} AND org_id = ${ctx.orgId} FOR UPDATE`;
        if (!rep || rep.archived_at) throw missing(t('No encontré el reporte.'));
        // Solo quien lo creó o un administrador lo cambia; los demás pueden guardarlo como uno nuevo.
        if (rep.created_by !== ctx.actor.id && !ctx.actor.permissions.includes('*')) throw forbidden(t('Solo quien creó el reporte lo puede cambiar. Guárdalo con otro nombre para tener tu versión.'));
        await ctx.tx`UPDATE wms.report_def SET name = ${i.name}, description = ${i.description ?? null}, source = ${i.definition.source},
                     definition = ${ctx.tx.json(i.definition as never)}, shared_roles = ${i.sharedRoles}, updated_by = ${ctx.actor.id} WHERE id = ${i.id}`;
        await ctx.audit('report.save', 'report_def', i.id, rep, i);
        return { id: i.id };
      }
      const [rep] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.report_def (org_id, name, description, source, definition, shared_roles, created_by, updated_by)
        VALUES (${ctx.orgId}, ${i.name}, ${i.description ?? null}, ${i.definition.source}, ${ctx.tx.json(i.definition as never)}, ${i.sharedRoles}, ${ctx.actor.id}, ${ctx.actor.id})
        RETURNING id`;
      await ctx.audit('report.save', 'report_def', rep!.id, null, i);
      return { id: rep!.id };
    },
  });

  r.command({
    name: 'report.archive',
    description: m('Archiva un reporte guardado (deja de aparecer; no se borra).'),
    input: z.object({ id: z.string().uuid(), reason: z.string().trim().min(3).max(300) }),
    async handler(ctx, i) {
      const [rep] = await ctx.tx<{ created_by: string | null; archived_at: Date | null }[]>`SELECT created_by, archived_at FROM wms.report_def WHERE id = ${i.id} AND org_id = ${ctx.orgId} FOR UPDATE`;
      if (!rep || rep.archived_at) throw missing(t('No encontré el reporte.'));
      if (rep.created_by !== ctx.actor.id && !ctx.actor.permissions.includes('*')) throw forbidden(t('Solo quien creó el reporte o un administrador lo archiva.'));
      await ctx.tx`UPDATE wms.report_def SET archived_at = now(), updated_by = ${ctx.actor.id} WHERE id = ${i.id}`;
      await ctx.audit('report.archive', 'report_def', i.id, null, i);
      return { archived: true };
    },
  });
}
