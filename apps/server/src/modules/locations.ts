// Configuración avanzada de ubicaciones e ítems.
//
// Aquí viven:
//   * los atributos de ubicación que comparten location.create, location.update
//     y location.generate (tipo físico, medidas, capacidades, temperatura...);
//   * el generador por rangos con máscara de nombre y secuencia en serpentina;
//   * bloqueos (entrada, salida, ambos, congelada) y su liberación auditada;
//   * slots fijos con mínimo y máximo (y su regla de reabasto);
//   * la tabla de segregación de peligrosos;
//   * la jerarquía de empaque y los códigos de barras por nivel;
//   * las consultas de la pantalla de Ubicaciones.
// Las reglas que se aplican al mover están en core/location-rules.ts.
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { conflict, invalid, missing } from '../core/errors.js';
import { LOCK_REASON_LABEL, TEMPERATURE_LABEL, locationVolumeM3 } from '../core/location-rules.js';
import type { CommandContext } from '../core/types.js';
import type { Db } from '../db/client.js';
import { itemByCode, locationByCode, ownerByCode, warehouseByCode, zoneByCode } from './lookup.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9._/-]+$/, m('Usa letras, números, punto, guion o diagonal'));

/** Sí/no que también acepta texto (para la importación por CSV). */
export const boolish = z.union([z.boolean(), z.enum(['true', 'false', 'si', m('sí'), 'no', '1', '0'])]).transform((v) =>
  typeof v === 'boolean' ? v : ['true', 'si', t('sí'), '1'].includes(v),
);

export const locationRole = z.enum(['storage', 'pick', 'receiving', 'staging', 'shipping', 'returns', 'quarantine', 'virtual']);
export const locationKind = z.enum([
  'pallet_single', 'pallet_double', 'case', 'shelf', 'floor', 'flow_rack', 'staging', 'dock', 'quarantine', 'returns', 'virtual',
]);
export const temperatureClass = z.enum(['ambient', 'refrigerated', 'frozen']);
export const hazardClass = z.string().trim().regex(/^[0-9A-Za-z.]{1,10}$/, m('Clase de riesgo como "3" o "5.1"'));
const lockDirection = z.enum(['inbound', 'outbound', 'both', 'frozen']);
const lockReason = z.enum(['damaged', 'count', 'maintenance', 'quality', 'security', 'other']);

const posNum = z.coerce.number().positive();
const segment = z.string().trim().min(1).max(20);

/** Atributos de ubicación que se pueden dar al crear o generar (todos opcionales). */
export const locationAttrs = {
  kind: locationKind.optional(),
  putawaySequence: z.coerce.number().int().optional(),
  heightCm: posNum.optional(),
  widthCm: posNum.optional(),
  depthCm: posNum.optional(),
  maxVolumeM3: posNum.optional(),
  maxWeightKg: posNum.optional(),
  capacityUom: z.string().trim().min(1).max(10).optional(),
  capacityUomQty: posNum.optional(),
  temperatureClass: temperatureClass.optional(),
  controlled: boolish.optional(),
  hazmatApproved: boolish.optional(),
  allowMixedOwners: boolish.optional(),
  allowMixedExpiry: boolish.optional(),
  // Altura de la base de la ubicación desde el piso (cm): la usan la zona de oro y la regla de pesados (110).
  floorHeightCm: z.coerce.number().min(0).max(5000).optional(),
};

/** Los mismos atributos al editar: los numéricos aceptan null para quitarlos. */
export const locationAttrsPatch = {
  role: locationRole.optional(),
  pickSequence: z.coerce.number().int().optional(),
  aisle: segment.nullable().optional(),
  bay: segment.nullable().optional(),
  level: segment.nullable().optional(),
  position: segment.nullable().optional(),
  kind: locationKind.optional(),
  putawaySequence: z.coerce.number().int().optional(),
  maxUnits: posNum.nullable().optional(),
  heightCm: posNum.nullable().optional(),
  widthCm: posNum.nullable().optional(),
  depthCm: posNum.nullable().optional(),
  maxVolumeM3: posNum.nullable().optional(),
  maxWeightKg: posNum.nullable().optional(),
  capacityUom: z.string().trim().min(1).max(10).nullable().optional(),
  capacityUomQty: posNum.nullable().optional(),
  temperatureClass: temperatureClass.optional(),
  controlled: z.boolean().optional(),
  hazmatApproved: z.boolean().optional(),
  allowMixedItems: z.boolean().optional(),
  allowMixedLots: z.boolean().optional(),
  allowMixedOwners: z.boolean().optional(),
  allowMixedExpiry: z.boolean().optional(),
  floorHeightCm: z.coerce.number().min(0).max(5000).nullable().optional(),
};

/** maxVolumeM3 -> max_volume_m3. Solo para nombres de atributos conocidos. */
const toColumn = (k: string) => k.replace(/([A-Z])/g, '_$1').toLowerCase();

/** Convierte los atributos presentes (no undefined) a { columna: valor }. */
export function attrsToColumns(i: Record<string, unknown>, keys: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of keys) if (i[k] !== undefined) out[toColumn(k)] = i[k];
  return out;
}

/** La capacidad por unidad de medida va en pareja: unidad y cantidad. */
export function checkCapacityPair(i: { capacityUom?: string | null; capacityUomQty?: number | null }) {
  if ((i.capacityUom == null) !== (i.capacityUomQty == null)) {
    throw invalid(t('La capacidad por unidad de medida necesita la unidad (por ejemplo TAR) y la cantidad (por ejemplo 2).'));
  }
}

// ---------------------------------------------------------------------
// Generación por rangos
// ---------------------------------------------------------------------

export const generateInput = z.object({
  warehouseCode: code, zoneCode: code,
  role: locationRole.default('storage'),
  aisles: z.array(z.string().regex(/^[A-Za-z0-9]+$/)).min(1).max(100),
  racks: z.number().int().min(1).max(200),
  levels: z.number().int().min(1).max(20),
  positions: z.number().int().min(1).max(50),
  /** Primer número de rack/bahía y de posición (para continuar una nave). */
  rackStart: z.number().int().min(0).max(9999).default(1),
  positionStart: z.number().int().min(0).max(999).default(1),
  separator: z.string().max(1).default('-'),
  /**
   * Máscara del código. Marcas: {aisle} {bay} {level} {position}; ":2" rellena
   * con ceros a 2 dígitos y ":L" usa letras (1=A, 2=B...). Si no se da, se arma
   * con el separador: {aisle}-{bay:2}-{level:2}-{position:2}.
   */
  mask: z.string().trim().max(80).optional(),
  /** same_direction: todos los pasillos de ida; serpentine: un pasillo de ida y el siguiente de regreso. */
  pickPath: z.enum(['same_direction', 'serpentine']).default('same_direction'),
  sequenceStart: z.number().int().min(0).default(1),
  maxUnits: z.number().positive().optional(),
  allowMixedItems: z.boolean().optional(),
  allowMixedLots: z.boolean().optional(),
  ...locationAttrs,
});
export type GenerateInput = z.infer<typeof generateInput>;

export interface PlannedLocation {
  code: string; aisle: string; bay: string; level: string; position: string; sequence: number;
}

/** Aplica una marca de la máscara: número con ceros o letra. */
function formatPart(n: number, fmt: string | undefined): string {
  if (fmt === 'L') {
    // 1 -> A, 26 -> Z, 27 -> AA
    let s = '';
    let x = n;
    while (x > 0) { s = String.fromCharCode(65 + ((x - 1) % 26)) + s; x = Math.floor((x - 1) / 26); }
    return s || '0';
  }
  const width = fmt ? Number(fmt) : 0;
  return String(n).padStart(width, '0');
}

/**
 * Arma la lista de ubicaciones a generar, en orden de recorrido.
 * Con serpentina, los pasillos pares (2.º, 4.º...) recorren las bahías al revés,
 * para que quien surte no regrese al inicio de cada pasillo.
 */
export function buildLocationPlan(i: GenerateInput): PlannedLocation[] {
  const mask = i.mask ?? `{aisle}${i.separator}{bay:2}${i.separator}{level:2}${i.separator}{position:2}`;
  for (const m of mask.matchAll(/\{(\w+)(?::(\w+))?\}/g)) {
    if (!['aisle', 'bay', 'level', 'position'].includes(m[1]!)) throw invalid(t('La máscara tiene una marca desconocida: {{m}}.', { m: m[1] }));
    if (m[2] && m[2] !== 'L' && !/^\d$/.test(m[2])) throw invalid(t('Formato desconocido en la máscara: {m} (usa :2 o :L).', { m: m[0] }));
  }
  if (!mask.includes('{aisle}') && i.aisles.length > 1) throw invalid(t('La máscara debe incluir {aisle} si hay varios pasillos.'));
  for (const part of ['bay', 'level', 'position'] as const) {
    const count = part === 'bay' ? i.racks : part === 'level' ? i.levels : i.positions;
    if (count > 1 && !new RegExp(`\\{${part}(:\\w+)?\\}`).test(mask)) throw invalid(t('La máscara debe incluir {{part}} porque hay más de uno.', { part }));
  }
  const out: PlannedLocation[] = [];
  let seq = i.sequenceStart;
  i.aisles.forEach((aisle, aisleIndex) => {
    const bays = Array.from({ length: i.racks }, (_, k) => i.rackStart + k);
    if (i.pickPath === 'serpentine' && aisleIndex % 2 === 1) bays.reverse();
    for (const bay of bays) {
      for (let lv = 1; lv <= i.levels; lv++) {
        for (let k = 0; k < i.positions; k++) {
          const ps = i.positionStart + k;
          const parts: Record<string, (fmt?: string) => string> = {
            aisle: () => aisle, bay: (f) => formatPart(bay, f), level: (f) => formatPart(lv, f), position: (f) => formatPart(ps, f),
          };
          const codeOut = mask.replace(/\{(\w+)(?::(\w+))?\}/g, (_m, name: string, fmt?: string) => parts[name]!(fmt));
          out.push({
            code: codeOut, aisle, bay: formatPart(bay, '2'), level: formatPart(lv, '2'), position: formatPart(ps, '2'), sequence: seq,
          });
          seq += 1;
        }
      }
    }
  });
  const dup = out.find((p, idx) => out.findIndex((q) => q.code === p.code) !== idx);
  if (dup) throw invalid(t('La máscara genera códigos repetidos (por ejemplo {code}); agrega las marcas que faltan.', { code: dup.code }));
  for (const p of out) {
    if (!/^[A-Za-z0-9._/-]+$/.test(p.code) || p.code.length > 64) throw invalid(t('El código {code} no es válido: usa letras, números, punto, guion o diagonal.', { code: p.code }));
  }
  return out;
}

// ---------------------------------------------------------------------
// Ayudas
// ---------------------------------------------------------------------

async function codesToLocations(db: Db, warehouseId: string, codes: string[]) {
  const rows = await db<{ id: string; code: string }[]>`
    SELECT id, code FROM wms.location WHERE warehouse_id = ${warehouseId} AND code = ANY(${codes}) AND archived_at IS NULL`;
  const notFoundCodes = codes.filter((c) => !rows.some((r) => r.code === c));
  if (notFoundCodes.length) throw missing(t('No encontré las ubicaciones {codes}.', { codes: notFoundCodes.slice(0, 10).join(', ') + (notFoundCodes.length > 10 ? '…' : '') }));
  return rows;
}

/** Orden de los niveles de empaque, del más chico al más grande. */
const LEVEL_RANK: Record<string, number> = { piece: 0, inner: 1, case: 2, pallet: 3 };
const LEVEL_LABEL: Record<string, string> = { piece: 'pieza', inner: 'inner', case: 'caja', pallet: 'tarima', other: 'otro' };

/**
 * Revisa que la jerarquía de empaque tenga sentido: cada nivel contiene más
 * unidades base que el anterior y es múltiplo exacto de él
 * (por ejemplo inner 6, caja 12, tarima 480).
 */
export function checkPackHierarchy(uoms: { uom: string; factor: number; level: string | null }[]) {
  const ranked = uoms.filter((u) => u.level && u.level in LEVEL_RANK).sort((a, b) => LEVEL_RANK[a.level!]! - LEVEL_RANK[b.level!]!);
  for (let k = 0; k < ranked.length; k++) {
    const cur = ranked[k]!;
    if (k > 0 && ranked[k - 1]!.level === cur.level) throw invalid(t('Hay dos unidades con nivel {level}: {uom} y {uom2}.', { level: LEVEL_LABEL[cur.level!], uom: ranked[k - 1]!.uom, uom2: cur.uom }));
    if (cur.level === 'piece' && cur.factor !== 1) throw invalid(t('La unidad {uom} es de nivel pieza: su factor debe ser 1.', { uom: cur.uom }));
    if (k === 0) continue;
    const prev = ranked[k - 1]!;
    if (cur.factor <= prev.factor) {
      throw invalid(t('La {level} ({uom}, {factor}) debe contener más unidades que la {level2} ({uom2}, {factor2}).', { level: LEVEL_LABEL[cur.level!], uom: cur.uom, factor: cur.factor, level2: LEVEL_LABEL[prev.level!], uom2: prev.uom, factor2: prev.factor }));
    }
    const ratio = cur.factor / prev.factor;
    if (Math.abs(ratio - Math.round(ratio)) > 1e-9) {
      throw invalid(t('La {level} ({uom}, {factor}) no es múltiplo exacto de la {level2} ({uom2}, {factor2}).', { level: LEVEL_LABEL[cur.level!], uom: cur.uom, factor: cur.factor, level2: LEVEL_LABEL[prev.level!], uom2: prev.uom, factor2: prev.factor }));
    }
  }
}

/** Avisos (no errores) cuando se cambia una ubicación que ya tiene inventario. */
async function locationWarnings(db: Db, locationId: string): Promise<string[]> {
  const [loc] = await db<{ code: string; max_units: number | null; temperature_class: string; controlled: boolean; role: string }[]>`
    SELECT code, max_units, temperature_class, controlled, role FROM wms.location WHERE id = ${locationId}`;
  const content = await db<{ sku: string; qty: number; temperature_class: string; controlled: boolean }[]>`
    SELECT i.sku, sum(b.qty)::float AS qty, i.temperature_class, i.controlled
    FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id
    WHERE b.location_id = ${locationId} AND b.qty > 0 GROUP BY i.sku, i.temperature_class, i.controlled`;
  const out: string[] = [];
  const units = content.reduce((s, c) => s + c.qty, 0);
  if (loc!.max_units != null && units > loc!.max_units) out.push(t('{code} ya tiene {units} unidades, más que la nueva capacidad de {max_units}.', { code: loc!.code, units, max_units: loc!.max_units }));
  for (const c of content) {
    if (c.temperature_class !== loc!.temperature_class) {
      out.push(t('{sku} es {temperature_class} y quedó en una ubicación {temperature_class2}.', { sku: c.sku, temperature_class: t(TEMPERATURE_LABEL[c.temperature_class]!), temperature_class2: t(TEMPERATURE_LABEL[loc!.temperature_class]!) }));
    }
    if (c.controlled && !loc!.controlled) out.push(t('{sku} es controlado y la ubicación dejó de ser controlada.', { sku: c.sku }));
  }
  return out;
}

/** Aplica un cambio de atributos a una ubicación, con auditoría y avisos. */
export async function patchLocation(ctx: CommandContext, locationId: string, patch: Record<string, unknown>) {
  if (!Object.keys(patch).length) return [];
  const [before] = await ctx.tx`SELECT * FROM wms.location WHERE id = ${locationId}`;
  // La unidad y la cantidad de capacidad viajan juntas.
  const merged = { capacityUom: patch.capacity_uom !== undefined ? patch.capacity_uom : before!.capacity_uom,
    capacityUomQty: patch.capacity_uom_qty !== undefined ? patch.capacity_uom_qty : before!.capacity_uom_qty } as { capacityUom: string | null; capacityUomQty: number | null };
  checkCapacityPair(merged);
  await ctx.tx`UPDATE wms.location SET ${ctx.tx({ ...patch, updated_by: ctx.actor.id } as never)} WHERE id = ${locationId}`;
  await ctx.audit('location.update', 'location', locationId, before, patch);
  return locationWarnings(ctx.tx, locationId);
}

export const patchKeys = Object.keys(locationAttrsPatch);

// ---------------------------------------------------------------------
// Comandos y consultas
// ---------------------------------------------------------------------

export function registerLocations(r: Registry) {
  // ---------------- Edición masiva ----------------
  r.command({
    name: 'location.update_many',
    description: m('Cambia los mismos atributos a varias ubicaciones: por lista de códigos, por zona o por pasillo.'),
    input: z.object({
      warehouseCode: code,
      codes: z.array(code).max(20000).optional(),
      zoneCode: code.optional(),
      aisle: segment.optional(),
      patch: z.object(locationAttrsPatch),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      if (!i.codes?.length && !i.zoneCode && !i.aisle) throw invalid(t('Indica las ubicaciones: lista de códigos, zona o pasillo.'));
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const zoneId = i.zoneCode ? (await zoneByCode(ctx.tx, w.id, i.zoneCode)).id : null;
      const patch = attrsToColumns(i.patch, patchKeys);
      if (!Object.keys(patch).length) throw invalid(t('No indicaste ningún atributo para cambiar.'));
      const targets = await ctx.tx<{ id: string }[]>`
        SELECT id FROM wms.location
        WHERE warehouse_id = ${w.id} AND archived_at IS NULL
          AND (${i.codes ?? null}::text[] IS NULL OR code = ANY(${i.codes ?? null}::text[]))
          AND (${zoneId}::uuid IS NULL OR zone_id = ${zoneId})
          AND (${i.aisle ?? null}::text IS NULL OR aisle = ${i.aisle ?? null})`;
      if (!targets.length) throw missing(t('No encontré ubicaciones con ese filtro.'));
      const warnings: string[] = [];
      for (const t of targets) warnings.push(...(await patchLocation(ctx, t.id, patch)));
      return { updated: targets.length, warnings: warnings.slice(0, 50) };
    },
  });

  // ---------------- Bloqueos ----------------
  r.command({
    name: 'location.lock',
    description: m('Bloquea ubicaciones para entradas, salidas, ambas, o las congela, con un motivo (dañada, conteo, mantenimiento...).'),
    // Lo puede hacer supervisión (inventory.*), no solo administración.
    permission: 'inventory.location_lock',
    input: z.object({
      warehouseCode: code, codes: z.array(code).min(1).max(5000),
      direction: lockDirection, reason: lockReason, note: z.string().trim().max(300).optional(),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const locs = await codesToLocations(ctx.tx, w.id, i.codes);
      let locked = 0;
      for (const l of locs) {
        // El mismo bloqueo (dirección y motivo) no se duplica.
        const [same] = await ctx.tx`SELECT id FROM wms.location_lock WHERE location_id = ${l.id} AND released_at IS NULL
                                    AND direction = ${i.direction} AND reason_code = ${i.reason}`;
        if (same) continue;
        const [row] = await ctx.tx<{ id: string }[]>`
          INSERT INTO wms.location_lock (org_id, warehouse_id, location_id, direction, reason_code, note, created_by)
          VALUES (${ctx.orgId}, ${w.id}, ${l.id}, ${i.direction}, ${i.reason}, ${i.note ?? null}, ${ctx.actor.id}) RETURNING id`;
        await ctx.audit('location.lock', 'location', l.id, null, { lockId: row!.id, code: l.code, direction: i.direction, reason: i.reason, note: i.note });
        locked += 1;
      }
      // Tareas abiertas que tocan esas ubicaciones: se avisa porque fallarán al confirmarse.
      const [t] = await ctx.tx<{ n: number }[]>`
        SELECT count(*)::int AS n FROM wms.task WHERE status IN ('open','assigned','in_progress')
          AND (from_location_id = ANY(${locs.map((l) => l.id)}::uuid[]) OR to_location_id = ANY(${locs.map((l) => l.id)}::uuid[]))`;
      await ctx.emit('location.locked', { warehouseId: w.id, codes: i.codes, direction: i.direction, reason: i.reason });
      return { locked, alreadyLocked: locs.length - locked, openTasks: t?.n ?? 0 };
    },
  });

  r.command({
    name: 'location.unlock',
    description: m('Libera los bloqueos de ubicaciones dejando nota de por qué. Si indicas el motivo, solo libera los de ese motivo.'),
    permission: 'inventory.location_unlock',
    input: z.object({
      warehouseCode: code, codes: z.array(code).min(1).max(5000),
      reason: lockReason.optional(), note: z.string().trim().min(5).max(300),
    }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const locs = await codesToLocations(ctx.tx, w.id, i.codes);
      const released = await ctx.tx<{ id: string; location_id: string; direction: string; reason_code: string }[]>`
        UPDATE wms.location_lock SET released_at = now(), released_by = ${ctx.actor.id}, release_note = ${i.note}
        WHERE location_id = ANY(${locs.map((l) => l.id)}::uuid[]) AND released_at IS NULL
          AND (${i.reason ?? null}::text IS NULL OR reason_code = ${i.reason ?? null})
        RETURNING id, location_id, direction, reason_code`;
      if (!released.length) throw conflict(i.reason ? t('Esas ubicaciones no tienen bloqueos activos por {reason}.', { reason: t(LOCK_REASON_LABEL[i.reason]!) }) : t('Esas ubicaciones no tienen bloqueos activos.'));
      for (const r1 of released) {
        await ctx.audit('location.unlock', 'location', r1.location_id, { lockId: r1.id, direction: r1.direction, reason: r1.reason_code }, { note: i.note });
      }
      await ctx.emit('location.unlocked', { warehouseId: w.id, codes: i.codes });
      return { released: released.length };
    },
  });

  // ---------------- Slot fijo ----------------
  r.command({
    name: 'location.slot_set',
    description: m('Dedica una ubicación a un artículo (slot fijo) con mínimo y máximo; si das los dos, también crea la regla de reabasto.'),
    input: z.object({
      warehouseCode: code, locationCode: code, sku: code, ownerCode: code.optional(),
      minQty: z.coerce.number().min(0).optional(), maxQty: z.coerce.number().positive().optional(),
      exclusive: boolish.default(true),
    }),
    importable: { entity: 'location_slot', order: 46, label: m('Slots fijos') },
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      if (i.minQty != null && i.maxQty != null && i.maxQty <= i.minQty) throw invalid(t('El máximo debe ser mayor que el mínimo.'));
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const loc = await locationByCode(ctx.tx, w.id, i.locationCode);
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : null;
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku, owner?.id);
      if (i.exclusive) {
        const others = await ctx.tx<{ sku: string }[]>`
          SELECT DISTINCT it.sku FROM wms.inventory_balance b JOIN wms.item it ON it.id = b.item_id
          WHERE b.location_id = ${loc.id} AND b.qty > 0 AND b.item_id <> ${item.id}`;
        if (others.length) throw conflict(t('La ubicación {code} tiene otros artículos ({others}). Muévelos antes de dedicarla.', { code: loc.code, others: others.map((o) => o.sku).join(', ') }));
        const [taken] = await ctx.tx<{ sku: string }[]>`
          SELECT it.sku FROM wms.location_slot s JOIN wms.item it ON it.id = s.item_id
          WHERE s.location_id = ${loc.id} AND s.archived_at IS NULL AND s.item_id <> ${item.id} LIMIT 1`;
        if (taken) throw conflict(t('La ubicación {code} ya es slot de {sku}. Quita ese slot primero.', { code: loc.code, sku: taken.sku }));
      }
      const [existing] = await ctx.tx<{ id: string }[]>`
        SELECT id FROM wms.location_slot WHERE location_id = ${loc.id} AND item_id = ${item.id} AND archived_at IS NULL`;
      let slotId: string;
      if (existing) {
        await ctx.tx`UPDATE wms.location_slot SET min_qty = ${i.minQty ?? null}, max_qty = ${i.maxQty ?? null}, exclusive = ${i.exclusive},
                     updated_by = ${ctx.actor.id} WHERE id = ${existing.id}`;
        slotId = existing.id;
      } else {
        const [s] = await ctx.tx<{ id: string }[]>`
          INSERT INTO wms.location_slot (org_id, warehouse_id, location_id, item_id, min_qty, max_qty, exclusive, created_by)
          VALUES (${ctx.orgId}, ${w.id}, ${loc.id}, ${item.id}, ${i.minQty ?? null}, ${i.maxQty ?? null}, ${i.exclusive}, ${ctx.actor.id})
          RETURNING id`;
        slotId = s!.id;
      }
      // Con mínimo y máximo, el slot se reabastece con la regla de reabasto de siempre.
      let replenishRule = false;
      if (i.minQty != null && i.maxQty != null) {
        await ctx.tx`INSERT INTO wms.replenish_rule (org_id, warehouse_id, location_id, item_id, min_qty, max_qty)
                     VALUES (${ctx.orgId}, ${w.id}, ${loc.id}, ${item.id}, ${i.minQty}, ${i.maxQty})
                     ON CONFLICT (location_id, item_id) DO UPDATE SET min_qty = EXCLUDED.min_qty, max_qty = EXCLUDED.max_qty, archived_at = NULL`;
        replenishRule = true;
      }
      await ctx.audit('location.slot_set', 'location_slot', slotId, null, i);
      return { slotId, replenishRule };
    },
  });

  r.command({
    name: 'location.slot_clear',
    description: m('Quita el slot fijo de un artículo en una ubicación (y su regla de reabasto, si la tiene).'),
    permission: 'location.slot_set',
    input: z.object({ warehouseCode: code, locationCode: code, sku: code, ownerCode: code.optional(), keepReplenishRule: z.boolean().default(false) }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const loc = await locationByCode(ctx.tx, w.id, i.locationCode);
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : null;
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku, owner?.id);
      const res = await ctx.tx<{ id: string }[]>`
        UPDATE wms.location_slot SET archived_at = now(), updated_by = ${ctx.actor.id}
        WHERE location_id = ${loc.id} AND item_id = ${item.id} AND archived_at IS NULL RETURNING id`;
      if (!res.length) throw missing(t('No encontré un slot de {sku} en {code}.', { sku: item.sku, code: loc.code }));
      if (!i.keepReplenishRule) {
        await ctx.tx`UPDATE wms.replenish_rule SET archived_at = now() WHERE location_id = ${loc.id} AND item_id = ${item.id} AND archived_at IS NULL`;
      }
      await ctx.audit('location.slot_clear', 'location_slot', res[0]!.id, null, i);
      return { cleared: res.length };
    },
  });

  // ---------------- Peligrosos ----------------
  r.command({
    name: 'hazard.incompatibility_set',
    description: m('Declara dos clases de riesgo incompatibles: no pueden quedar en la misma ubicación (o en la misma zona).'),
    input: z.object({ classA: hazardClass, classB: hazardClass, separation: z.enum(['location', 'zone']).default('location'), note: z.string().trim().max(300).optional() }),
    async handler(ctx, i) {
      const [a, b] = [i.classA, i.classB].sort() as [string, string];
      const [existing] = await ctx.tx<{ id: string; separation: string }[]>`
        SELECT id, separation FROM wms.hazard_incompatibility WHERE org_id = ${ctx.orgId} AND class_a = ${a} AND class_b = ${b} AND archived_at IS NULL`;
      let id: string;
      if (existing) {
        await ctx.tx`UPDATE wms.hazard_incompatibility SET separation = ${i.separation}, note = ${i.note ?? null} WHERE id = ${existing.id}`;
        id = existing.id;
      } else {
        const [row] = await ctx.tx<{ id: string }[]>`
          INSERT INTO wms.hazard_incompatibility (org_id, class_a, class_b, separation, note, created_by)
          VALUES (${ctx.orgId}, ${a}, ${b}, ${i.separation}, ${i.note ?? null}, ${ctx.actor.id}) RETURNING id`;
        id = row!.id;
      }
      await ctx.audit('hazard.incompatibility_set', 'hazard_incompatibility', id, existing ?? null, { classA: a, classB: b, separation: i.separation });
      // Lo que YA está junto y ahora viola la regla: se avisa para que lo separen.
      const current = await ctx.tx<{ location: string; warehouse: string }[]>`
        SELECT DISTINCT l.code AS location, w.code AS warehouse
        FROM wms.inventory_balance b1 JOIN wms.item i1 ON i1.id = b1.item_id
        JOIN wms.location l ON l.id = b1.location_id JOIN wms.warehouse w ON w.id = l.warehouse_id
        JOIN wms.inventory_balance b2 ON b2.qty > 0 JOIN wms.item i2 ON i2.id = b2.item_id
        JOIN wms.location l2 ON l2.id = b2.location_id
        WHERE b1.org_id = ${ctx.orgId} AND b1.qty > 0 AND i1.hazard_class = ${a} AND i2.hazard_class = ${b}
          AND (l2.id = l.id OR (${i.separation} = 'zone' AND l2.zone_id = l.zone_id))
        LIMIT 50`;
      return { id, classA: a, classB: b, currentConflicts: current };
    },
  });

  r.command({
    name: 'hazard.incompatibility_clear',
    description: m('Quita una incompatibilidad entre dos clases de riesgo.'),
    permission: 'hazard.incompatibility_set',
    input: z.object({ classA: hazardClass, classB: hazardClass, reason: z.string().trim().min(5) }),
    async handler(ctx, i) {
      const [a, b] = [i.classA, i.classB].sort() as [string, string];
      const res = await ctx.tx<{ id: string }[]>`
        UPDATE wms.hazard_incompatibility SET archived_at = now()
        WHERE org_id = ${ctx.orgId} AND class_a = ${a} AND class_b = ${b} AND archived_at IS NULL RETURNING id`;
      if (!res.length) throw missing(t('No encontré una incompatibilidad entre {a} y {b}.', { a, b }));
      await ctx.audit('hazard.incompatibility_clear', 'hazard_incompatibility', res[0]!.id, null, i);
      return { cleared: res.length };
    },
  });

  // ---------------- Empaques y códigos de barras ----------------
  r.command({
    name: 'item.uom_set',
    description:
      m('Crea o cambia una unidad de empaque del artículo (inner, caja, tarima) con su factor, medidas, peso y código de barras. En la caja: cuántas cajas aguanta encima (0 = no estibar) y "este lado arriba". En la tarima: cajas por cama (TI) y camas (HI).'),
    input: z.object({
      sku: code, ownerCode: code.optional(), uom: z.string().trim().min(1).max(10), factor: posNum,
      level: z.enum(['piece', 'inner', 'case', 'pallet', 'other']).optional(),
      lengthCm: posNum.optional(), widthCm: posNum.optional(), heightCm: posNum.optional(), weightKg: posNum.optional(),
      barcode: z.string().trim().min(1).max(64).optional(),
      // Manejo físico (bloque de contenedores, migración 100).
      ti: z.coerce.number().int().positive().optional(), hi: z.coerce.number().int().positive().optional(),
      stackLimit: z.coerce.number().int().min(0).optional(), thisSideUp: z.boolean().optional(),
    }),
    importable: { entity: 'item_uom', order: 41, label: m('Empaques de artículo') },
    async scope(i, ctx) {
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : null;
      return { ownerId: (await itemByCode(ctx.tx, ctx.orgId, i.sku, owner?.id)).owner_id };
    },
    async handler(ctx, i) {
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : null;
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku, owner?.id);
      if (i.uom === item.base_uom && i.factor !== 1) throw invalid(t('{uom} es la unidad base de {sku}: su factor es 1.', { uom: i.uom, sku: item.sku }));
      const current = await ctx.tx<{ uom: string; factor: number; level: string | null }[]>`
        SELECT uom, factor, level FROM wms.item_uom WHERE item_id = ${item.id}`;
      const [before] = await ctx.tx`SELECT * FROM wms.item_uom WHERE item_id = ${item.id} AND uom = ${i.uom}`;
      const next = [...current.filter((u) => u.uom !== i.uom), { uom: i.uom, factor: i.factor, level: i.level ?? (before?.level as string | null) ?? null }];
      checkPackHierarchy(next);
      // TI × HI debe cuadrar con el factor de la tarima: cajas por cama × camas × piezas por caja.
      const level = i.level ?? (before?.level as string | null) ?? null;
      if ((i.ti != null) !== (i.hi != null)) throw invalid(t('El patrón de tarima lleva las dos cosas: cajas por cama (TI) y camas (HI).'));
      if (i.ti != null && i.hi != null) {
        if (level !== 'pallet') throw invalid(t('TI y HI se capturan en la unidad de nivel tarima.'));
        const box = next.find((u) => u.level === 'case');
        if (!box) throw invalid(t('{sku} no tiene unidad de nivel caja: captúrala antes del patrón de tarima.', { sku: item.sku }));
        if (Math.abs(box.factor * i.ti * i.hi - i.factor) > 1e-9) {
          throw invalid(t('La tarima {uom} no cuadra con TI×HI: {ti} cajas por cama × {hi} camas × {factor} piezas = {total}, no {factor2}.', { uom: i.uom, ti: i.ti, hi: i.hi, factor: box.factor, total: box.factor * i.ti * i.hi, factor2: i.factor }));
        }
      }
      await ctx.tx`
        INSERT INTO wms.item_uom (org_id, item_id, uom, factor, level, length_cm, width_cm, height_cm, weight_kg, ti, hi, stack_limit, this_side_up)
        VALUES (${ctx.orgId}, ${item.id}, ${i.uom}, ${i.factor}, ${i.level ?? null}, ${i.lengthCm ?? null}, ${i.widthCm ?? null},
                ${i.heightCm ?? null}, ${i.weightKg ?? null}, ${i.ti ?? null}, ${i.hi ?? null}, ${i.stackLimit ?? null}, ${i.thisSideUp ?? false})
        ON CONFLICT (item_id, uom) DO UPDATE SET factor = EXCLUDED.factor,
          ti = coalesce(EXCLUDED.ti, wms.item_uom.ti), hi = coalesce(EXCLUDED.hi, wms.item_uom.hi),
          stack_limit = coalesce(EXCLUDED.stack_limit, wms.item_uom.stack_limit),
          this_side_up = ${i.thisSideUp === undefined ? ctx.tx`wms.item_uom.this_side_up` : i.thisSideUp},
          level = coalesce(EXCLUDED.level, wms.item_uom.level),
          length_cm = coalesce(EXCLUDED.length_cm, wms.item_uom.length_cm),
          width_cm = coalesce(EXCLUDED.width_cm, wms.item_uom.width_cm),
          height_cm = coalesce(EXCLUDED.height_cm, wms.item_uom.height_cm),
          weight_kg = coalesce(EXCLUDED.weight_kg, wms.item_uom.weight_kg),
          updated_at = now()`;
      if (i.barcode) await addBarcode(ctx, item.id, item.sku, i.barcode, i.uom);
      await ctx.audit('item.uom_set', 'item', item.id, before ?? null, i);
      return { sku: item.sku, uom: i.uom, factor: i.factor };
    },
  });

  r.command({
    name: 'item.barcode_add',
    description: m('Agrega un código de barras a un artículo, ligado a una unidad (pieza, caja, tarima).'),
    input: z.object({ sku: code, ownerCode: code.optional(), barcode: z.string().trim().min(1).max(64), uom: z.string().trim().min(1).max(10).optional() }),
    async scope(i, ctx) {
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : null;
      return { ownerId: (await itemByCode(ctx.tx, ctx.orgId, i.sku, owner?.id)).owner_id };
    },
    async handler(ctx, i) {
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : null;
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku, owner?.id);
      const uom = i.uom ?? item.base_uom;
      if (uom !== item.base_uom) {
        const [u] = await ctx.tx`SELECT 1 FROM wms.item_uom WHERE item_id = ${item.id} AND uom = ${uom}`;
        if (!u) throw invalid(t('{sku} no tiene la unidad {uom}; créala con item.uom_set primero.', { sku: item.sku, uom }));
      }
      await addBarcode(ctx, item.id, item.sku, i.barcode, uom);
      await ctx.audit('item.barcode_add', 'item', item.id, null, { barcode: i.barcode, uom });
      return { sku: item.sku, barcode: i.barcode, uom };
    },
  });

  // ---------------- Consultas para la pantalla de Ubicaciones ----------------
  r.query({
    name: 'view.location_generate_preview',
    description: m('Vista previa de una generación por rangos: cuántas ubicaciones, ejemplos de código y cuáles ya existen.'),
    permission: 'location.generate',
    input: generateInput,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      await zoneByCode(ctx.db, w.id, i.zoneCode);
      const total = i.aisles.length * i.racks * i.levels * i.positions;
      if (total > 20000) throw invalid(t('Serían {total} ubicaciones; el máximo por operación es 20,000.', { total }));
      const plan = buildLocationPlan(i);
      const existing = await ctx.db<{ code: string }[]>`
        SELECT code FROM wms.location WHERE warehouse_id = ${w.id} AND code = ANY(${plan.map((p) => p.code)})`;
      const sample = plan.length <= 24 ? plan : [...plan.slice(0, 20), ...plan.slice(-4)];
      return { total, toCreate: total - existing.length, existing: existing.map((e) => e.code).slice(0, 50), existingCount: existing.length, sample };
    },
  });

  r.query({
    name: 'view.location_tree',
    description: m('Jerarquía de un almacén: zonas y pasillos con cuántas ubicaciones tienen, cuántas ocupadas y cuántas bloqueadas.'),
    permission: 'view.locations',
    input: z.object({ warehouseCode: code }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return ctx.db`
        SELECT z.code AS zone_code, z.name AS zone_name, z.kind AS zone_kind, coalesce(l.aisle, '') AS aisle,
               count(*)::int AS locations,
               count(*) FILTER (WHERE EXISTS (SELECT 1 FROM wms.inventory_balance b WHERE b.location_id = l.id AND b.qty > 0))::int AS occupied,
               count(*) FILTER (WHERE EXISTS (SELECT 1 FROM wms.location_lock k WHERE k.location_id = l.id AND k.released_at IS NULL))::int AS locked
        FROM wms.location l JOIN wms.zone z ON z.id = l.zone_id
        WHERE l.warehouse_id = ${w.id} AND l.archived_at IS NULL
        GROUP BY z.code, z.name, z.kind, coalesce(l.aisle, '') ORDER BY z.code, 4`;
    },
  });

  r.query({
    name: 'view.location_detail',
    description: m('Todo de una ubicación: atributos, ocupación por unidades, peso, volumen y tarimas, contenido, bloqueos y slots.'),
    permission: 'view.locations',
    input: z.object({ warehouseCode: code, code }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      const [loc] = await ctx.db`
        SELECT l.*, z.code AS zone_code, t.code AS location_type_code FROM wms.location l JOIN wms.zone z ON z.id = l.zone_id
        LEFT JOIN wms.location_type t ON t.id = l.location_type_id WHERE l.warehouse_id = ${w.id} AND l.code = ${i.code}`;
      if (!loc) throw missing(t('No encontré la ubicación "{code}".', { code: i.code }));
      const content = await ctx.db<{ sku: string; qty: number; weight: number | null; volume: number | null }[]>`
        SELECT i.sku, i.description, o.code AS owner_code, lt.lot_code, lt.expiry_date, b.status, b.qty::float, b.allocated_qty::float,
               (b.qty * i.weight_kg)::float AS weight,
               (b.qty * i.length_cm * i.width_cm * i.height_cm / 1000000)::float AS volume
        FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id JOIN wms.owner o ON o.id = b.owner_id
        LEFT JOIN wms.lot lt ON lt.id = b.lot_id
        WHERE b.location_id = ${loc.id} AND b.qty > 0 ORDER BY i.sku`;
      const locks = await ctx.db`
        SELECT k.id, k.direction, k.reason_code, k.note, k.created_at, u.display_name AS created_by
        FROM wms.location_lock k LEFT JOIN wms.app_user u ON u.id = k.created_by
        WHERE k.location_id = ${loc.id} AND k.released_at IS NULL ORDER BY k.created_at`;
      const slots = await ctx.db`
        SELECT i.sku, s.min_qty, s.max_qty, s.exclusive FROM wms.location_slot s JOIN wms.item i ON i.id = s.item_id
        WHERE s.location_id = ${loc.id} AND s.archived_at IS NULL`;
      const units = content.reduce((s, c) => s + c.qty, 0);
      const weight = content.reduce((s, c) => s + (c.weight ?? 0), 0);
      const volume = content.reduce((s, c) => s + (c.volume ?? 0), 0);
      const maxVolume = locationVolumeM3(loc as never);
      return {
        location: loc, content, locks, slots,
        occupancy: {
          units, maxUnits: loc.max_units, weightKg: Math.round(weight * 100) / 100, maxWeightKg: loc.max_weight_kg,
          volumeM3: Math.round(volume * 1000) / 1000, maxVolumeM3: maxVolume,
        },
      };
    },
  });

  r.query({
    name: 'view.location_locks',
    description: m('Bloqueos activos de un almacén con motivo, quién y cuándo.'),
    permission: 'view.locations',
    input: z.object({ warehouseCode: code }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return ctx.db`
        SELECT l.code, k.direction, k.reason_code, k.note, k.created_at, u.display_name AS created_by
        FROM wms.location_lock k JOIN wms.location l ON l.id = k.location_id LEFT JOIN wms.app_user u ON u.id = k.created_by
        WHERE k.warehouse_id = ${w.id} AND k.released_at IS NULL ORDER BY l.code, k.created_at`;
    },
  });

  r.query({
    name: 'view.hazard_incompatibilities',
    description: m('Tabla de segregación de materiales peligrosos.'),
    permission: 'view.items',
    input: z.object({}),
    async handler(ctx) {
      return ctx.db`SELECT class_a, class_b, separation, note FROM wms.hazard_incompatibility
                    WHERE org_id = ${ctx.orgId} AND archived_at IS NULL ORDER BY class_a, class_b`;
    },
  });

  r.query({
    name: 'view.item_packaging',
    description: m('Jerarquía de empaque de un artículo: unidades, factores, medidas, peso y códigos de barras por nivel.'),
    permission: 'view.items',
    input: z.object({ sku: code, ownerCode: code.optional() }),
    async handler(ctx, i) {
      const owner = i.ownerCode ? await ownerByCode(ctx.db, ctx.orgId, i.ownerCode) : null;
      const item = await itemByCode(ctx.db, ctx.orgId, i.sku, owner?.id);
      const [base] = await ctx.db`
        SELECT sku, base_uom, weight_kg, length_cm, width_cm, height_cm, temperature_class, hazard_class, controlled, catch_weight, fragile, ship_alone
        FROM wms.item WHERE id = ${item.id}`;
      const uoms = await ctx.db`
        SELECT u.uom, u.factor, u.level, u.length_cm, u.width_cm, u.height_cm, u.weight_kg, u.ti, u.hi, u.stack_limit, u.this_side_up,
               (SELECT array_agg(barcode) FROM wms.item_barcode b WHERE b.item_id = u.item_id AND b.uom = u.uom) AS barcodes
        FROM wms.item_uom u WHERE u.item_id = ${item.id} ORDER BY u.factor`;
      const baseBarcodes = await ctx.db<{ barcode: string }[]>`
        SELECT barcode FROM wms.item_barcode WHERE item_id = ${item.id} AND (uom IS NULL OR uom = ${item.base_uom})`;
      return { item: base, baseBarcodes: baseBarcodes.map((b) => b.barcode), uoms };
    },
  });
}

/** Agrega un código de barras con un mensaje claro si ya lo tiene otro artículo. */
async function addBarcode(ctx: CommandContext, itemId: string, sku: string, barcode: string, uom: string) {
  const [taken] = await ctx.tx<{ sku: string; item_id: string; uom: string | null }[]>`
    SELECT i.sku, b.item_id, b.uom FROM wms.item_barcode b JOIN wms.item i ON i.id = b.item_id
    WHERE b.org_id = ${ctx.orgId} AND b.barcode = ${barcode}`;
  if (taken && taken.item_id !== itemId) throw conflict(t('El código de barras {barcode} ya está asignado a {sku}.', { barcode, sku: taken.sku }));
  if (taken && taken.uom !== uom) throw conflict(t('El código de barras {barcode} ya está asignado a {sku} en la unidad {uom}.', { barcode, sku, uom: taken.uom ?? t('base') }));
  if (!taken) await ctx.tx`INSERT INTO wms.item_barcode (org_id, item_id, barcode, uom) VALUES (${ctx.orgId}, ${itemId}, ${barcode}, ${uom})`;
}
