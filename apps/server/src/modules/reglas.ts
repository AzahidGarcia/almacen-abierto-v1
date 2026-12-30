// Reglas de almacenaje: familias, grupos de almacenamiento, compatibilidad,
// compartimentos, medidas físicas del almacén y rotación por cliente.
//
// Aquí viven los comandos y consultas de configuración. Las reglas que se
// aplican al mover están en core/location-rules.ts y core/storage-groups.ts,
// las preferencias de acomodo en core/putaway.ts y la rotación al asignar en
// modules/outbound-core.ts.
//
// Comandos:
//   item_family.create / update / archive, item.family_assign
//   storage_group.create / update / archive / assign / unassign
//   storage_group.rule_set / rule_clear, storage_group.restrict / unrestrict
//   location.subdivide / location.merge_compartments
//   warehouse.dimensions_set, aisle.set, rack.create / rack.archive
//   customer.rotation_set, allocation.force_lot
// Consultas (view.*): familias, grupos, matriz, restricciones, perfil de un
// artículo, distribución física, ocupación, conflictos y fuera de rotación.
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { conflict, invalid, missing } from '../core/errors.js';
import { release, reserve } from '../core/inventory.js';
import { LOCATION_COLUMNS, STORAGE_ROLES, type LocationFull, type ItemFull } from '../core/location-rules.js';
import { SEPARATION_LABEL, itemStorageGroups, storageGroupViolation } from '../core/storage-groups.js';
import { putawayPreferences } from '../core/putaway.js';
import { ALLOCATION_STRATEGY, MIN_SHELF_LIFE_DAYS, forgetConfigCache, resolveSetting } from '../core/config.js';
import type { CommandContext } from '../core/types.js';
import type { Db } from '../db/client.js';
import { customerRotation, loadOrder, refreshOrderStatus } from './outbound-core.js';
import { itemByCode, locationByCode, ownerByCode, warehouseByCode, zoneByCode } from './lookup.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9._/-]+$/, m('Usa letras, números, punto, guion o diagonal'));
const name = z.string().trim().min(1).max(120);
const reason = z.string().trim().min(5).max(300);
const posNum = z.coerce.number().positive();

export const FAMILY_LEVELS = ['department', 'family', 'subfamily'] as const;
const FAMILY_LABEL: Record<string, string> = { department: m('departamento'), family: m('familia'), subfamily: m('subfamilia') };
/** Nivel que debe tener el padre de cada nivel. */
const PARENT_LEVEL: Record<string, string | null> = { department: null, family: 'department', subfamily: 'family' };

export const GROUP_CATEGORIES = ['temperature', 'moisture', 'food_safety', 'allergen', 'chemical', 'hazard', 'odor',
  'value', 'fragile', 'size', 'pharma', 'status', 'other'] as const;
export const SEPARATIONS = ['none', 'location', 'adjacent', 'aisle', 'zone', 'below'] as const;
export const AISLE_EQUIPMENT = ['manual', 'pallet_jack', 'walkie_stacker', 'counterbalance', 'reach_truck', 'order_picker', 'vna_turret', 'other'] as const;
export const RACK_TYPES = ['selective', 'double_deep', 'drive_in', 'push_back', 'pallet_flow', 'carton_flow',
  'cantilever', 'shelving', 'mezzanine', 'mobile', 'floor_block'] as const;
export const ROTATIONS = ['FIFO', 'FEFO', 'LIFO', 'FMFO', 'LOT'] as const;

/**
 * Ancho de pasillo de referencia (m) por equipo, para AVISAR (no bloquear).
 * Son valores típicos de la industria para tarima de 1.20 m; el dato real
 * sale de la ficha técnica del equipo (radio de giro + carga + holgura).
 */
export const AISLE_REFERENCE_M: Record<string, number> = {
  manual: 0.9, pallet_jack: 1.8, walkie_stacker: 2.4, counterbalance: 3.5, reach_truck: 2.7, order_picker: 1.6, vna_turret: 1.6, other: 0,
};

// ---------------------------------------------------------------------
// Búsquedas por código
// ---------------------------------------------------------------------

async function familyByCode(db: Db, orgId: string, c: string) {
  const [f] = await db<{ id: string; level: string; parent_id: string | null; archived_at: Date | null; name: string }[]>`
    SELECT id, level, parent_id, archived_at, name FROM wms.item_family WHERE org_id = ${orgId} AND code = ${c}`;
  if (!f) throw missing(t('No encontré la familia "{c}".', { c }));
  return f;
}

async function groupByCode(db: Db, orgId: string, c: string) {
  const [g] = await db<{ id: string; name: string; archived_at: Date | null }[]>`
    SELECT id, name, archived_at FROM wms.storage_group WHERE org_id = ${orgId} AND code = ${c}`;
  if (!g) throw missing(t('No encontré el grupo de almacenamiento "{c}".', { c }));
  if (g.archived_at) throw invalid(t('El grupo "{c}" está archivado.', { c }));
  return g;
}

async function classByCode(db: Db, orgId: string, c: string) {
  const [x] = await db<{ id: string }[]>`SELECT id FROM wms.item_class WHERE org_id = ${orgId} AND code = ${c}`;
  if (!x) throw missing(t('No encontré la clase "{c}".', { c }));
  return x;
}

/** Id del artículo, clase o familia al que se asigna un grupo. */
async function targetId(ctx: Pick<CommandContext, 'tx' | 'orgId'>, kind: 'item' | 'item_class' | 'item_family', c: string, ownerCode?: string) {
  if (kind === 'item') {
    const owner = ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, ownerCode) : null;
    return (await itemByCode(ctx.tx, ctx.orgId, c, owner?.id)).id;
  }
  if (kind === 'item_class') return (await classByCode(ctx.tx, ctx.orgId, c)).id;
  const f = await familyByCode(ctx.tx, ctx.orgId, c);
  if (f.archived_at) throw invalid(t('La familia "{c}" está archivada.', { c }));
  return f.id;
}

async function loadLocation(db: Db, id: string): Promise<LocationFull> {
  const [l] = await db<LocationFull[]>`SELECT ${db(LOCATION_COLUMNS)} FROM wms.location WHERE id = ${id}`;
  return l!;
}

/**
 * Inventario que HOY viola las restricciones de grupos o la matriz de
 * compatibilidad. Se usa al cambiar reglas (para avisar qué hay que separar)
 * y en la pantalla. Revisa hasta `limit` saldos.
 */
export async function scanStorageConflicts(db: Db, orgId: string, warehouseId: string, limit = 2000) {
  const rows = await db<{ location_id: string; item_id: string; sku: string }[]>`
    SELECT DISTINCT b.location_id, b.item_id, i.sku FROM wms.inventory_balance b
    JOIN wms.item i ON i.id = b.item_id JOIN wms.location l ON l.id = b.location_id
    WHERE l.warehouse_id = ${warehouseId} AND b.qty > 0 AND l.archived_at IS NULL
    ORDER BY b.location_id LIMIT ${limit}`;
  const locs = new Map<string, LocationFull>();
  const out: { location: string; sku: string; rule: string; message: string }[] = [];
  for (const r of rows) {
    if (!locs.has(r.location_id)) locs.set(r.location_id, await loadLocation(db, r.location_id));
    const loc = locs.get(r.location_id)!;
    const v = await storageGroupViolation(db, orgId, { loc, itemId: r.item_id, sku: r.sku, storageRoles: STORAGE_ROLES });
    if (v) out.push({ location: loc.code, sku: r.sku, rule: v.rule, message: v.message });
    if (out.length >= 100) break;
  }
  return out;
}

/** Almacenes donde revisar conflictos al cambiar una regla. */
async function warehousesFor(db: Db, orgId: string, warehouseId: string | null) {
  if (warehouseId) return [warehouseId];
  return (await db<{ id: string }[]>`SELECT id FROM wms.warehouse WHERE org_id = ${orgId} AND archived_at IS NULL ORDER BY code LIMIT 10`).map((w) => w.id);
}

export function registerReglas(r: Registry) {
  // =====================================================================
  // Familias de artículos
  // =====================================================================
  r.command({
    name: 'item_family.create',
    description: m('Crea un departamento, familia o subfamilia de artículos. Una familia cuelga de un departamento y una subfamilia de una familia.'),
    input: z.object({ code, name, level: z.enum(FAMILY_LEVELS), parentCode: code.optional(), description: z.string().trim().max(500).optional() }),
    importable: { entity: 'item_family', order: 16, label: m('Familias de artículos') },
    async handler(ctx, i) {
      const parentLevel = PARENT_LEVEL[i.level];
      let parentId: string | null = null;
      if (parentLevel) {
        if (!i.parentCode) throw invalid(t('Una {level} necesita su {parentLevel} (parentCode).', { level: FAMILY_LABEL[i.level], parentLevel: FAMILY_LABEL[parentLevel] }));
        const p = await familyByCode(ctx.tx, ctx.orgId, i.parentCode);
        if (p.archived_at) throw invalid(t('"{parentCode}" está archivada.', { parentCode: i.parentCode }));
        if (p.level !== parentLevel) throw invalid(t('Una {level} cuelga de un {parentLevel}, y "{parentCode}" es {level2}.', { level: FAMILY_LABEL[i.level], parentLevel: FAMILY_LABEL[parentLevel], parentCode: i.parentCode, level2: FAMILY_LABEL[p.level] }));
        parentId = p.id;
      } else if (i.parentCode) {
        throw invalid(t('Un departamento es el nivel más alto: no lleva padre.'));
      }
      const [dup] = await ctx.tx`SELECT 1 FROM wms.item_family WHERE org_id = ${ctx.orgId} AND code = ${i.code}`;
      if (dup) throw conflict(t('Ya existe la familia "{code}".', { code: i.code }));
      const [f] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.item_family (org_id, parent_id, level, code, name, description, created_by, updated_by)
        VALUES (${ctx.orgId}, ${parentId}, ${i.level}, ${i.code}, ${i.name}, ${i.description ?? null}, ${ctx.actor.id}, ${ctx.actor.id}) RETURNING id`;
      await ctx.audit('item_family.create', 'item_family', f!.id, null, i);
      return { id: f!.id };
    },
  });

  r.command({
    name: 'item_family.update',
    description: m('Cambia nombre, descripción o padre de una familia (el padre debe ser del nivel inmediato superior).'),
    permission: 'item_family.create',
    input: z.object({ code, name: name.optional(), parentCode: code.optional(), description: z.string().trim().max(500).optional() }),
    async handler(ctx, i) {
      const f = await familyByCode(ctx.tx, ctx.orgId, i.code);
      if (f.archived_at) throw invalid(t('La familia "{code}" está archivada.', { code: i.code }));
      let parentId = f.parent_id;
      if (i.parentCode) {
        const p = await familyByCode(ctx.tx, ctx.orgId, i.parentCode);
        if (p.archived_at) throw invalid(t('"{parentCode}" está archivada.', { parentCode: i.parentCode }));
        if (p.level !== PARENT_LEVEL[f.level]) throw invalid(PARENT_LEVEL[f.level] ? t('El padre de una {level} debe ser {parent}.', { level: t(FAMILY_LABEL[f.level]!), parent: t(FAMILY_LABEL[PARENT_LEVEL[f.level]!]!) }) : t('Una {level} no lleva padre.', { level: t(FAMILY_LABEL[f.level]!) }));
        parentId = p.id;
      }
      const [before] = await ctx.tx`SELECT name, description, parent_id FROM wms.item_family WHERE id = ${f.id}`;
      await ctx.tx`UPDATE wms.item_family SET name = ${i.name ?? f.name}, description = coalesce(${i.description ?? null}, description),
                   parent_id = ${parentId}, updated_by = ${ctx.actor.id} WHERE id = ${f.id}`;
      forgetConfigCache(ctx.tx); // cambió la cadena de familias
      await ctx.audit('item_family.update', 'item_family', f.id, before ?? null, i);
      return { id: f.id };
    },
  });

  r.command({
    name: 'item_family.archive',
    description: m('Archiva una familia. No se puede si tiene subfamilias activas o artículos asignados: reasígnalos primero.'),
    permission: 'item_family.create',
    input: z.object({ code, reason }),
    async handler(ctx, i) {
      const f = await familyByCode(ctx.tx, ctx.orgId, i.code);
      if (f.archived_at) return { archived: 0 };
      const [kids] = await ctx.tx<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.item_family WHERE parent_id = ${f.id} AND archived_at IS NULL`;
      if (kids!.n) throw conflict(t('La familia "{code}" tiene {n} familias o subfamilias activas debajo: archívalas o muévelas primero.', { code: i.code, n: kids!.n }));
      const [items] = await ctx.tx<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.item WHERE item_family_id = ${f.id} AND archived_at IS NULL`;
      if (items!.n) throw conflict(t('La familia "{code}" tiene {n} artículos: asígnalos a otra familia antes de archivarla.', { code: i.code, n: items!.n }));
      await ctx.tx`UPDATE wms.item_family SET archived_at = now(), updated_by = ${ctx.actor.id} WHERE id = ${f.id}`;
      await ctx.audit('item_family.archive', 'item_family', f.id, null, i);
      return { archived: 1 };
    },
  });

  r.command({
    name: 'item.family_assign',
    description: m('Asigna una familia (departamento, familia o subfamilia) a uno o varios artículos. Sus reglas y grupos se heredan.'),
    input: z.object({ familyCode: code, skus: z.array(code).min(1).max(5000), ownerCode: code.optional() }),
    importable: { entity: 'item_family_assign', order: 42, label: m('Familia de artículos (asignación)') },
    async handler(ctx, i) {
      const f = await familyByCode(ctx.tx, ctx.orgId, i.familyCode);
      if (f.archived_at) throw invalid(t('La familia "{familyCode}" está archivada.', { familyCode: i.familyCode }));
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : null;
      const ids: string[] = [];
      for (const sku of i.skus) ids.push((await itemByCode(ctx.tx, ctx.orgId, sku, owner?.id)).id);
      const res = await ctx.tx`UPDATE wms.item SET item_family_id = ${f.id}, updated_by = ${ctx.actor.id}
                               WHERE id = ANY(${ids}::uuid[]) AND item_family_id IS DISTINCT FROM ${f.id} RETURNING id`;
      forgetConfigCache(ctx.tx); // los artículos cambiaron de familia
      await ctx.audit('item.family_assign', 'item_family', f.id, null, { skus: i.skus, changed: res.length });
      return { assigned: res.length };
    },
  });

  // =====================================================================
  // Grupos de almacenamiento
  // =====================================================================
  r.command({
    name: 'storage_group.create',
    description: m('Crea un grupo de almacenamiento (seco, húmedo, alérgeno, químico...) con sus zonas preferidas de acomodo.'),
    input: z.object({
      code, name, category: z.enum(GROUP_CATEGORIES).default('other'), description: z.string().trim().max(500).optional(),
      preferredZoneCodes: z.array(code).max(20).default([]),
    }),
    importable: { entity: 'storage_group', order: 18, label: m('Grupos de almacenamiento') },
    async handler(ctx, i) {
      const [dup] = await ctx.tx`SELECT 1 FROM wms.storage_group WHERE org_id = ${ctx.orgId} AND code = ${i.code}`;
      if (dup) throw conflict(t('Ya existe el grupo "{code}".', { code: i.code }));
      const [g] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.storage_group (org_id, code, name, category, description, preferred_zone_codes, created_by, updated_by)
        VALUES (${ctx.orgId}, ${i.code}, ${i.name}, ${i.category}, ${i.description ?? null}, ${i.preferredZoneCodes}, ${ctx.actor.id}, ${ctx.actor.id})
        RETURNING id`;
      await ctx.audit('storage_group.create', 'storage_group', g!.id, null, i);
      return { id: g!.id };
    },
  });

  r.command({
    name: 'storage_group.update',
    description: m('Cambia nombre, categoría, descripción o zonas preferidas de un grupo.'),
    permission: 'storage_group.create',
    input: z.object({
      code, name: name.optional(), category: z.enum(GROUP_CATEGORIES).optional(), description: z.string().trim().max(500).optional(),
      preferredZoneCodes: z.array(code).max(20).optional(),
    }),
    async handler(ctx, i) {
      const g = await groupByCode(ctx.tx, ctx.orgId, i.code);
      const [before] = await ctx.tx`SELECT name, category, description, preferred_zone_codes FROM wms.storage_group WHERE id = ${g.id}`;
      await ctx.tx`UPDATE wms.storage_group SET
          name = coalesce(${i.name ?? null}, name), category = coalesce(${i.category ?? null}, category),
          description = coalesce(${i.description ?? null}, description),
          preferred_zone_codes = coalesce(${i.preferredZoneCodes ?? null}::text[], preferred_zone_codes), updated_by = ${ctx.actor.id}
        WHERE id = ${g.id}`;
      await ctx.audit('storage_group.update', 'storage_group', g.id, before ?? null, i);
      return { id: g.id };
    },
  });

  r.command({
    name: 'storage_group.archive',
    description: m('Archiva un grupo: deja de aplicar en reglas, restricciones y herencias (quedan en el historial).'),
    permission: 'storage_group.create',
    input: z.object({ code, reason }),
    async handler(ctx, i) {
      const g = await groupByCode(ctx.tx, ctx.orgId, i.code);
      const [uses] = await ctx.tx<{ rules: number; restrictions: number; members: number }[]>`
        SELECT (SELECT count(*) FROM wms.storage_group_rule WHERE (group_a = ${g.id} OR group_b = ${g.id}) AND archived_at IS NULL)::int AS rules,
               (SELECT count(*) FROM wms.storage_group_restriction WHERE group_id = ${g.id} AND archived_at IS NULL)::int AS restrictions,
               (SELECT count(*) FROM wms.storage_group_member WHERE group_id = ${g.id} AND archived_at IS NULL)::int AS members`;
      await ctx.tx`UPDATE wms.storage_group SET archived_at = now(), updated_by = ${ctx.actor.id} WHERE id = ${g.id}`;
      await ctx.audit('storage_group.archive', 'storage_group', g.id, null, { ...i, ...uses });
      const warnings = uses!.rules + uses!.restrictions
        ? [t('El grupo tenía {rules} reglas de compatibilidad y {restrictions} restricciones que dejan de aplicar.', { rules: uses!.rules, restrictions: uses!.restrictions })] : [];
      return { archived: 1, ...uses, warnings };
    },
  });

  const targetKind = z.enum(['item', 'item_class', 'item_family']);

  r.command({
    name: 'storage_group.assign',
    description: m('Pone un grupo a un artículo, clase o familia (lo heredan los de abajo), o con mode=exclude se lo quita a un nivel que lo heredaría.'),
    input: z.object({ groupCode: code, targetKind, targetCode: code, ownerCode: code.optional(), mode: z.enum(['include', 'exclude']).default('include') }),
    importable: { entity: 'storage_group_member', order: 43, label: m('Grupos de almacenamiento (asignación)') },
    async handler(ctx, i) {
      const g = await groupByCode(ctx.tx, ctx.orgId, i.groupCode);
      const tid = await targetId(ctx, i.targetKind, i.targetCode, i.ownerCode);
      const [existing] = await ctx.tx<{ id: string; mode: string }[]>`
        SELECT id, mode FROM wms.storage_group_member WHERE group_id = ${g.id} AND target_kind = ${i.targetKind} AND target_id = ${tid} AND archived_at IS NULL`;
      let id: string;
      if (existing) {
        await ctx.tx`UPDATE wms.storage_group_member SET mode = ${i.mode} WHERE id = ${existing.id}`;
        id = existing.id;
      } else {
        const [m] = await ctx.tx<{ id: string }[]>`
          INSERT INTO wms.storage_group_member (org_id, group_id, target_kind, target_id, mode, created_by)
          VALUES (${ctx.orgId}, ${g.id}, ${i.targetKind}, ${tid}, ${i.mode}, ${ctx.actor.id}) RETURNING id`;
        id = m!.id;
      }
      await ctx.audit('storage_group.assign', 'storage_group_member', id, existing ?? null, i);
      return { id, mode: i.mode };
    },
  });

  r.command({
    name: 'storage_group.unassign',
    description: m('Quita la asignación (o la exclusión) de un grupo en un artículo, clase o familia; vuelve a heredar del nivel de arriba.'),
    permission: 'storage_group.assign',
    input: z.object({ groupCode: code, targetKind, targetCode: code, ownerCode: code.optional() }),
    async handler(ctx, i) {
      const g = await groupByCode(ctx.tx, ctx.orgId, i.groupCode);
      const tid = await targetId(ctx, i.targetKind, i.targetCode, i.ownerCode);
      const res = await ctx.tx<{ id: string }[]>`
        UPDATE wms.storage_group_member SET archived_at = now()
        WHERE group_id = ${g.id} AND target_kind = ${i.targetKind} AND target_id = ${tid} AND archived_at IS NULL RETURNING id`;
      if (!res.length) throw missing(t('No encontré una asignación del grupo {groupCode} en {targetCode}.', { groupCode: i.groupCode, targetCode: i.targetCode }));
      await ctx.audit('storage_group.unassign', 'storage_group_member', res[0]!.id, null, i);
      return { cleared: res.length };
    },
  });

  /** Almacén y zona (opcionales) de una regla o restricción. */
  async function ruleScope(ctx: Pick<CommandContext, 'tx' | 'orgId'>, warehouseCode?: string, zoneCode?: string) {
    if (zoneCode && !warehouseCode) throw invalid(t('Para una regla de zona indica también el almacén.'));
    const w = warehouseCode ? await warehouseByCode(ctx.tx, ctx.orgId, warehouseCode) : null;
    const zone = zoneCode && w ? await zoneByCode(ctx.tx, w.id, zoneCode) : null;
    return { warehouseId: w?.id ?? null, zoneId: zone?.id ?? null };
  }

  r.command({
    name: 'storage_group.rule_set',
    description:
      m('Fija la compatibilidad entre dos grupos: none (permitido), location (no en la misma ubicación), adjacent (ni contiguas), aisle (no en el mismo pasillo), zone (no en la misma zona) o below (el grupo A siempre abajo del B). Puede ser de toda la organización, de un almacén o de una zona; gana la más específica.'),
    input: z.object({
      groupA: code, groupB: code, separation: z.enum(SEPARATIONS),
      warehouseCode: code.optional(), zoneCode: code.optional(), note: z.string().trim().max(300).optional(),
    }),
    importable: { entity: 'storage_group_rule', order: 44, label: m('Matriz de compatibilidad de grupos') },
    async handler(ctx, i) {
      if (i.groupA === i.groupB) throw invalid(t('Una regla de compatibilidad es entre dos grupos distintos.'));
      const a = await groupByCode(ctx.tx, ctx.orgId, i.groupA);
      const b = await groupByCode(ctx.tx, ctx.orgId, i.groupB);
      const s = await ruleScope(ctx, i.warehouseCode, i.zoneCode);
      const [existing] = await ctx.tx<{ id: string; group_a: string; separation: string }[]>`
        SELECT id, group_a, separation FROM wms.storage_group_rule
        WHERE org_id = ${ctx.orgId} AND archived_at IS NULL
          AND least(group_a, group_b) = least(${a.id}::uuid, ${b.id}::uuid) AND greatest(group_a, group_b) = greatest(${a.id}::uuid, ${b.id}::uuid)
          AND warehouse_id IS NOT DISTINCT FROM ${s.warehouseId} AND zone_id IS NOT DISTINCT FROM ${s.zoneId}`;
      let id: string;
      if (existing) {
        // Se guarda en el orden dado (importa para "below").
        await ctx.tx`UPDATE wms.storage_group_rule SET group_a = ${a.id}, group_b = ${b.id}, separation = ${i.separation},
                     note = ${i.note ?? null}, updated_by = ${ctx.actor.id} WHERE id = ${existing.id}`;
        id = existing.id;
      } else {
        const [row] = await ctx.tx<{ id: string }[]>`
          INSERT INTO wms.storage_group_rule (org_id, group_a, group_b, separation, warehouse_id, zone_id, note, created_by, updated_by)
          VALUES (${ctx.orgId}, ${a.id}, ${b.id}, ${i.separation}, ${s.warehouseId}, ${s.zoneId}, ${i.note ?? null}, ${ctx.actor.id}, ${ctx.actor.id})
          RETURNING id`;
        id = row!.id;
      }
      await ctx.audit('storage_group.rule_set', 'storage_group_rule', id, existing ?? null, i);
      // Lo que YA está guardado y ahora viola la regla: se avisa para que lo separen.
      const currentConflicts = [];
      for (const w of await warehousesFor(ctx.tx, ctx.orgId, s.warehouseId)) currentConflicts.push(...(await scanStorageConflicts(ctx.tx, ctx.orgId, w, 1000)));
      return { id, separation: i.separation, label: t(SEPARATION_LABEL[i.separation]!), currentConflicts };
    },
  });

  r.command({
    name: 'storage_group.rule_clear',
    description: m('Quita una regla de compatibilidad entre dos grupos en un ámbito; vuelve a aplicar la del ámbito más general, si hay.'),
    permission: 'storage_group.rule_set',
    input: z.object({ groupA: code, groupB: code, warehouseCode: code.optional(), zoneCode: code.optional(), reason }),
    async handler(ctx, i) {
      const a = await groupByCode(ctx.tx, ctx.orgId, i.groupA);
      const b = await groupByCode(ctx.tx, ctx.orgId, i.groupB);
      const s = await ruleScope(ctx, i.warehouseCode, i.zoneCode);
      const res = await ctx.tx<{ id: string }[]>`
        UPDATE wms.storage_group_rule SET archived_at = now(), updated_by = ${ctx.actor.id}
        WHERE org_id = ${ctx.orgId} AND archived_at IS NULL
          AND least(group_a, group_b) = least(${a.id}::uuid, ${b.id}::uuid) AND greatest(group_a, group_b) = greatest(${a.id}::uuid, ${b.id}::uuid)
          AND warehouse_id IS NOT DISTINCT FROM ${s.warehouseId} AND zone_id IS NOT DISTINCT FROM ${s.zoneId}
        RETURNING id`;
      if (!res.length) throw missing(t('No encontré una regla entre {groupA} y {groupB} en ese ámbito.', { groupA: i.groupA, groupB: i.groupB }));
      await ctx.audit('storage_group.rule_clear', 'storage_group_rule', res[0]!.id, null, i);
      return { cleared: res.length };
    },
  });

  const restrictTarget = z.object({ warehouseCode: code, zoneCode: code.optional(), locationCode: code.optional(), groupCode: code });
  async function restrictionTarget(ctx: Pick<CommandContext, 'tx' | 'orgId'>, i: z.infer<typeof restrictTarget>) {
    if (!!i.zoneCode === !!i.locationCode) throw invalid(t('Indica una zona o una ubicación (solo una).'));
    const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
    if (i.zoneCode) return { warehouseId: w.id, kind: 'zone' as const, id: (await zoneByCode(ctx.tx, w.id, i.zoneCode)).id };
    return { warehouseId: w.id, kind: 'location' as const, id: (await locationByCode(ctx.tx, w.id, i.locationCode!)).id };
  }

  r.command({
    name: 'storage_group.restrict',
    description:
      m('Restringe una zona o ubicación por grupo: only = solo acepta artículos de estos grupos (por ejemplo el lado seco de una repisa), deny = no acepta artículos de este grupo. Aplica a todo movimiento y al acomodo sugerido.'),
    input: restrictTarget.extend({ mode: z.enum(['only', 'deny']) }),
    importable: { entity: 'storage_group_restriction', order: 45, label: m('Restricciones de grupos por zona o ubicación') },
    async scope(i, ctx) { return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id }; },
    async handler(ctx, i) {
      const g = await groupByCode(ctx.tx, ctx.orgId, i.groupCode);
      const t = await restrictionTarget(ctx, i);
      const [existing] = await ctx.tx<{ id: string; mode: string }[]>`
        SELECT id, mode FROM wms.storage_group_restriction WHERE target_kind = ${t.kind} AND target_id = ${t.id} AND group_id = ${g.id} AND archived_at IS NULL`;
      let id: string;
      if (existing) {
        await ctx.tx`UPDATE wms.storage_group_restriction SET mode = ${i.mode} WHERE id = ${existing.id}`;
        id = existing.id;
      } else {
        const [row] = await ctx.tx<{ id: string }[]>`
          INSERT INTO wms.storage_group_restriction (org_id, warehouse_id, target_kind, target_id, group_id, mode, created_by)
          VALUES (${ctx.orgId}, ${t.warehouseId}, ${t.kind}, ${t.id}, ${g.id}, ${i.mode}, ${ctx.actor.id}) RETURNING id`;
        id = row!.id;
      }
      await ctx.audit('storage_group.restrict', 'storage_group_restriction', id, existing ?? null, i);
      return { id, mode: i.mode, currentConflicts: await scanStorageConflicts(ctx.tx, ctx.orgId, t.warehouseId, 1000) };
    },
  });

  r.command({
    name: 'storage_group.unrestrict',
    description: m('Quita la restricción de un grupo en una zona o ubicación.'),
    permission: 'storage_group.restrict',
    input: restrictTarget.extend({ reason }),
    async scope(i, ctx) { return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id }; },
    async handler(ctx, i) {
      const g = await groupByCode(ctx.tx, ctx.orgId, i.groupCode);
      const entry = await restrictionTarget(ctx, i);
      const res = await ctx.tx<{ id: string }[]>`
        UPDATE wms.storage_group_restriction SET archived_at = now()
        WHERE target_kind = ${entry.kind} AND target_id = ${entry.id} AND group_id = ${g.id} AND archived_at IS NULL RETURNING id`;
      if (!res.length) throw missing(t('No encontré una restricción del grupo {groupCode} ahí.', { groupCode: i.groupCode }));
      await ctx.audit('storage_group.unrestrict', 'storage_group_restriction', res[0]!.id, null, i);
      return { cleared: res.length };
    },
  });

  // =====================================================================
  // Compartimentos (subdivisión de ubicaciones)
  // =====================================================================
  const compartment = z.object({
    suffix: z.string().trim().min(1).max(12).regex(/^[A-Za-z0-9]+$/, m('Sufijo con letras o números')),
    widthCm: posNum.optional(), heightCm: posNum.optional(), depthCm: posNum.optional(),
    maxWeightKg: posNum.optional(), maxUnits: posNum.optional(),
    onlyGroups: z.array(code).max(20).default([]), denyGroups: z.array(code).max(20).default([]),
  });

  r.command({
    name: 'location.subdivide',
    description:
      m('Divide una ubicación en compartimentos (por ejemplo una repisa con lado seco y lado húmedo, o un hueco de piso con dos posiciones). Cada compartimento es una ubicación hija con sus medidas y los grupos que acepta. La ubicación debe estar vacía.'),
    permission: 'location.update',
    input: z.object({ warehouseCode: code, locationCode: code, compartments: z.array(compartment).min(2).max(20) }),
    async scope(i, ctx) { return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id }; },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const ref = await locationByCode(ctx.tx, w.id, i.locationCode);
      const parent = await loadLocation(ctx.tx, ref.id);
      if (parent.parent_location_id) throw invalid(t('{code} ya es un compartimento: no se vuelve a dividir.', { code: parent.code }));
      const [kids] = await ctx.tx<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.location WHERE parent_location_id = ${parent.id} AND archived_at IS NULL`;
      if (kids!.n) throw conflict(t('{code} ya está dividida: une sus compartimentos antes de volver a dividirla.', { code: parent.code }));
      const [stock] = await ctx.tx<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.inventory_balance WHERE location_id = ${parent.id} AND qty > 0`;
      if (stock!.n) throw conflict(t('{code} tiene inventario: muévelo antes de dividirla (el inventario debe quedar en un compartimento).', { code: parent.code }));
      const suffixes = i.compartments.map((c) => c.suffix.toUpperCase());
      if (new Set(suffixes).size !== suffixes.length) throw invalid(t('Los sufijos de los compartimentos se repiten.'));
      // Las medidas de los compartimentos no pueden sumar más que la ubicación.
      if (parent.width_cm != null && i.compartments.every((c) => c.widthCm != null)) {
        const sum = i.compartments.reduce((s, c) => s + c.widthCm!, 0);
        if (sum > Number(parent.width_cm) + 1e-9) throw invalid(t('Los compartimentos suman {sum} cm de ancho y {code} mide {width_cm} cm.', { sum, code: parent.code, width_cm: Number(parent.width_cm) }));
      }
      const [extra] = await ctx.tx<{ kind: string; pick_sequence: number; putaway_sequence: number; location_type_id: string | null; position: string | null }[]>`
        SELECT kind, pick_sequence, putaway_sequence, location_type_id, position FROM wms.location WHERE id = ${parent.id}`;
      const created: string[] = [];
      for (const c of i.compartments) {
        const childCode = `${parent.code}-${c.suffix.toUpperCase()}`;
        const [dup] = await ctx.tx`SELECT 1 FROM wms.location WHERE warehouse_id = ${w.id} AND code = ${childCode}`;
        if (dup) throw conflict(t('Ya existe una ubicación {childCode}.', { childCode }));
        // El compartimento hereda zona, uso, jerarquía, temperatura y banderas de la ubicación.
        const [row] = await ctx.tx<{ id: string }[]>`
          INSERT INTO wms.location (org_id, warehouse_id, zone_id, location_type_id, code, role, pick_sequence, putaway_sequence,
            aisle, bay, level, position, kind, height_cm, width_cm, depth_cm, max_weight_kg, max_units,
            temperature_class, controlled, hazmat_approved, allow_mixed_items, allow_mixed_lots, allow_mixed_owners, allow_mixed_expiry,
            parent_location_id, rack_id, floor_height_cm, created_by, updated_by)
          VALUES (${ctx.orgId}, ${w.id}, ${parent.zone_id}, ${extra!.location_type_id}, ${childCode}, ${parent.role}, ${extra!.pick_sequence}, ${extra!.putaway_sequence},
            ${parent.aisle}, ${parent.bay}, ${parent.level}, ${extra!.position}, ${extra!.kind},
            ${c.heightCm ?? parent.height_cm}, ${c.widthCm ?? null}, ${c.depthCm ?? parent.depth_cm}, ${c.maxWeightKg ?? null}, ${c.maxUnits ?? null},
            ${parent.temperature_class}, ${parent.controlled}, ${parent.hazmat_approved}, ${parent.allow_mixed_items}, ${parent.allow_mixed_lots},
            ${parent.allow_mixed_owners}, ${parent.allow_mixed_expiry}, ${parent.id}, ${parent.rack_id}, ${parent.floor_height_cm},
            ${ctx.actor.id}, ${ctx.actor.id})
          RETURNING id`;
        for (const [mode, list] of [['only', c.onlyGroups], ['deny', c.denyGroups]] as const) {
          for (const gc of list) {
            const g = await groupByCode(ctx.tx, ctx.orgId, gc);
            await ctx.tx`INSERT INTO wms.storage_group_restriction (org_id, warehouse_id, target_kind, target_id, group_id, mode, created_by)
                         VALUES (${ctx.orgId}, ${w.id}, 'location', ${row!.id}, ${g.id}, ${mode}, ${ctx.actor.id})`;
          }
        }
        created.push(childCode);
      }
      await ctx.audit('location.subdivide', 'location', parent.id, null, { compartments: created });
      // Tareas abiertas que apuntan a la ubicación dividida: se avisan (el acomodo nuevo irá al compartimento).
      const [open] = await ctx.tx<{ n: number }[]>`
        SELECT count(*)::int AS n FROM wms.task WHERE to_location_id = ${parent.id} AND status IN ('open','assigned','in_progress')`;
      const warnings = open!.n ? [t('Hay {n} tareas abiertas con destino {code}: reasígnalas a un compartimento.', { n: open!.n, code: parent.code })] : [];
      return { parent: parent.code, compartments: created, warnings };
    },
  });

  r.command({
    name: 'location.merge_compartments',
    description: m('Deshace la división de una ubicación: archiva sus compartimentos (deben estar vacíos).'),
    permission: 'location.update',
    input: z.object({ warehouseCode: code, locationCode: code, reason }),
    async scope(i, ctx) { return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id }; },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const parent = await locationByCode(ctx.tx, w.id, i.locationCode);
      const kids = await ctx.tx<{ id: string; code: string; units: number }[]>`
        SELECT l.id, l.code, coalesce((SELECT sum(qty) FROM wms.inventory_balance b WHERE b.location_id = l.id), 0)::float AS units
        FROM wms.location l WHERE l.parent_location_id = ${parent.id} AND l.archived_at IS NULL`;
      if (!kids.length) throw invalid(t('{code} no está dividida.', { code: parent.code }));
      const full = kids.filter((k) => k.units > 0);
      if (full.length) throw conflict(t('Los compartimentos {full} tienen inventario: muévelo antes de unirlos.', { full: full.map((k) => k.code).join(', ') }));
      const ids = kids.map((k) => k.id);
      await ctx.tx`UPDATE wms.location SET archived_at = now(), updated_by = ${ctx.actor.id} WHERE id = ANY(${ids}::uuid[])`;
      await ctx.tx`UPDATE wms.storage_group_restriction SET archived_at = now() WHERE target_kind = 'location' AND target_id = ANY(${ids}::uuid[]) AND archived_at IS NULL`;
      await ctx.audit('location.merge_compartments', 'location', parent.id, null, { archived: kids.map((k) => k.code), reason: i.reason });
      return { archived: kids.length };
    },
  });

  // =====================================================================
  // Medidas físicas del almacén
  // =====================================================================
  r.command({
    name: 'warehouse.dimensions_set',
    description: m('Registra las medidas de la nave: largo, ancho, altura libre, superficie útil y resistencia del piso.'),
    permission: 'warehouse.update',
    input: z.object({
      warehouseCode: code, lengthM: posNum.optional(), widthM: posNum.optional(), clearHeightM: posNum.optional(),
      usableAreaM2: posNum.optional(), floorLoadKgM2: posNum.optional(),
    }),
    async scope(i, ctx) { return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id }; },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const [before] = await ctx.tx<{ length_m: number | null; width_m: number | null; clear_height_m: number | null; usable_area_m2: number | null; floor_load_kg_m2: number | null }[]>`
        SELECT length_m::float, width_m::float, clear_height_m::float, usable_area_m2::float, floor_load_kg_m2::float FROM wms.warehouse WHERE id = ${w.id}`;
      const next = {
        length_m: i.lengthM ?? before!.length_m, width_m: i.widthM ?? before!.width_m, clear_height_m: i.clearHeightM ?? before!.clear_height_m,
        usable_area_m2: i.usableAreaM2 ?? before!.usable_area_m2, floor_load_kg_m2: i.floorLoadKgM2 ?? before!.floor_load_kg_m2,
      };
      if (next.usable_area_m2 != null && next.length_m != null && next.width_m != null && next.usable_area_m2 > next.length_m * next.width_m + 1e-9) {
        throw invalid(t('La superficie útil ({usable_area_m2} m²) no puede ser mayor que largo por ancho ({length_m} m²).', { usable_area_m2: next.usable_area_m2, length_m: next.length_m * next.width_m }));
      }
      // Racks más altos que la nave: se rechaza bajar la altura libre por debajo de ellos.
      if (next.clear_height_m != null) {
        const [tall] = await ctx.tx<{ aisle_code: string; code: string; height_cm: number }[]>`
          SELECT aisle_code, code, height_cm::float FROM wms.rack WHERE warehouse_id = ${w.id} AND archived_at IS NULL AND height_cm > ${next.clear_height_m * 100}
          ORDER BY height_cm DESC LIMIT 1`;
        if (tall) throw conflict(t('El rack {aisle_code}-{code} mide {height_cm} cm y la altura libre quedaría en {clear_height_m} cm.', { aisle_code: tall.aisle_code, code: tall.code, height_cm: tall.height_cm, clear_height_m: next.clear_height_m * 100 }));
      }
      await ctx.tx`UPDATE wms.warehouse SET length_m = ${next.length_m}, width_m = ${next.width_m}, clear_height_m = ${next.clear_height_m},
                   usable_area_m2 = ${next.usable_area_m2}, floor_load_kg_m2 = ${next.floor_load_kg_m2}, updated_by = ${ctx.actor.id} WHERE id = ${w.id}`;
      await ctx.audit('warehouse.dimensions_set', 'warehouse', w.id, before ?? null, next);
      return { warehouse: i.warehouseCode, ...next };
    },
  });

  r.command({
    name: 'aisle.set',
    description: m('Crea o cambia un pasillo: ancho libre, largo y el equipo más grande que circula. Avisa si el ancho es menor al de referencia del equipo.'),
    permission: 'location.update',
    input: z.object({
      warehouseCode: code, code, zoneCode: code.optional(), widthM: posNum.optional(), lengthM: posNum.optional(),
      equipment: z.enum(AISLE_EQUIPMENT).default('manual'), oneWay: z.boolean().default(false), note: z.string().trim().max(300).optional(),
    }),
    async scope(i, ctx) { return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id }; },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const zoneId = i.zoneCode ? (await zoneByCode(ctx.tx, w.id, i.zoneCode)).id : null;
      const warnings: string[] = [];
      const ref = AISLE_REFERENCE_M[i.equipment] ?? 0;
      if (i.widthM != null && ref > 0 && i.widthM < ref) {
        warnings.push(t('El pasillo {code} mide {widthM} m y un equipo tipo {equipment} suele necesitar {ref} m o más: revisa la ficha técnica del equipo.', { code: i.code, widthM: i.widthM, equipment: i.equipment, ref }));
      }
      const [dims] = await ctx.tx<{ length_m: number | null; width_m: number | null }[]>`SELECT length_m::float, width_m::float FROM wms.warehouse WHERE id = ${w.id}`;
      const longest = Math.max(dims?.length_m ?? 0, dims?.width_m ?? 0);
      if (i.lengthM != null && longest > 0 && i.lengthM > longest) warnings.push(t('El pasillo mide {lengthM} m y la nave {longest} m en su lado más largo.', { lengthM: i.lengthM, longest }));
      const [row] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.aisle (org_id, warehouse_id, zone_id, code, width_m, length_m, equipment, one_way, note, created_by, updated_by)
        VALUES (${ctx.orgId}, ${w.id}, ${zoneId}, ${i.code}, ${i.widthM ?? null}, ${i.lengthM ?? null}, ${i.equipment}, ${i.oneWay}, ${i.note ?? null},
                ${ctx.actor.id}, ${ctx.actor.id})
        ON CONFLICT (warehouse_id, code) DO UPDATE SET zone_id = EXCLUDED.zone_id, width_m = EXCLUDED.width_m, length_m = EXCLUDED.length_m,
          equipment = EXCLUDED.equipment, one_way = EXCLUDED.one_way, note = EXCLUDED.note, archived_at = NULL, updated_by = EXCLUDED.updated_by
        RETURNING id`;
      await ctx.audit('aisle.set', 'aisle', row!.id, null, i);
      return { id: row!.id, warnings };
    },
  });

  r.command({
    name: 'rack.create',
    description:
      m('Da de alta un rack (bahía) con sus medidas, niveles y carga por nivel, y opcionalmente genera sus ubicaciones (pasillo-bahía-nivel-posición) con medidas, altura desde el piso y peso máximo calculados. Si una ubicación ya existe, la liga al rack.'),
    permission: 'location.generate',
    input: z.object({
      warehouseCode: code, zoneCode: code, aisleCode: code, code,
      rackType: z.enum(RACK_TYPES).default('selective'),
      heightCm: posNum, widthCm: posNum, depthCm: posNum,
      levels: z.coerce.number().int().min(1).max(30), positionsPerLevel: z.coerce.number().int().min(1).max(50).default(1),
      levelLoadKg: posNum.optional(), bayLoadKg: posNum.optional(),
      // Placa del fabricante (ver también rack.set_load_data): carga de cada nivel de abajo hacia arriba,
      // carga por marco, marca y folio.
      levelLoadsKg: z.array(posNum).max(30).optional(), frameLoadKg: posNum.optional(),
      manufacturer: z.string().trim().max(120).optional(), plateReference: z.string().trim().max(120).optional(),
      // Altura de la base de cada nivel desde el piso (cm). Si no se da, se reparten parejo empezando en 0 (nivel de piso).
      levelHeightsCm: z.array(z.coerce.number().min(0)).optional(),
      // Espacio que ocupan el larguero y la holgura de maniobra arriba de la carga (cm).
      clearanceCm: z.coerce.number().min(0).max(100).default(15),
      generateLocations: z.boolean().default(true),
      role: z.enum(['storage', 'pick']).default('storage'),
      kind: z.enum(['pallet_single', 'pallet_double', 'case', 'shelf', 'floor', 'flow_rack']).optional(),
    }),
    async scope(i, ctx) { return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id }; },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const zone = await zoneByCode(ctx.tx, w.id, i.zoneCode);
      const warnings: string[] = [];
      const [wh] = await ctx.tx<{ clear_height_m: number | null }[]>`SELECT clear_height_m::float FROM wms.warehouse WHERE id = ${w.id}`;
      if (wh?.clear_height_m != null && i.heightCm > wh.clear_height_m * 100) {
        throw invalid(t('El rack mide {heightCm} cm y la altura libre de la nave es {clear_height_m} cm.', { heightCm: i.heightCm, clear_height_m: wh.clear_height_m * 100 }));
      }
      const heights = i.levelHeightsCm ?? Array.from({ length: i.levels }, (_, k) => Math.round((k * i.heightCm) / i.levels));
      if (heights.length !== i.levels) throw invalid(t('Diste {n} alturas para {levels} niveles.', { n: heights.length, levels: i.levels }));
      for (let k = 1; k < heights.length; k++) {
        if (heights[k]! <= heights[k - 1]!) throw invalid(t('Las alturas de los niveles deben ir de abajo hacia arriba sin repetirse.'));
      }
      if (heights[heights.length - 1]! >= i.heightCm) throw invalid(t('El último nivel ({heights} cm) queda a la altura del marco ({heightCm} cm) o más arriba.', { heights: heights[heights.length - 1], heightCm: i.heightCm }));
      if (i.levelLoadsKg && i.levelLoadsKg.length > i.levels) throw invalid(t('Diste la carga de {n} niveles y el rack tiene {levels}.', { n: i.levelLoadsKg.length, levels: i.levels }));
      // Carga de cada nivel: la de la placa por nivel o la general.
      const levelKg = (lv: number) => i.levelLoadsKg?.[lv] ?? i.levelLoadKg ?? null;
      if (i.levelLoadKg != null && i.bayLoadKg != null && !i.levelLoadsKg && i.levelLoadKg * i.levels > i.bayLoadKg) {
        warnings.push(t('Con {levels} niveles de {levelLoadKg} kg la bahía cargaría {totalKg} kg y sus marcos aguantan {bayLoadKg} kg: no se podrán llenar todos los niveles al máximo.', { levels: i.levels, levelLoadKg: i.levelLoadKg, totalKg: i.levelLoadKg * i.levels, bayLoadKg: i.bayLoadKg }));
      }
      if (levelKg(0) == null && i.bayLoadKg == null && i.frameLoadKg == null) {
        warnings.push(t('El rack no tiene la carga de la placa del fabricante: captúrala con rack.set_load_data para que el sistema revise la carga por nivel y por bahía.'));
      }
      const [aisle] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.aisle WHERE warehouse_id = ${w.id} AND code = ${i.aisleCode} AND archived_at IS NULL`;
      if (!aisle) warnings.push(t('El pasillo {aisleCode} no está dado de alta con sus medidas (aisle.set).', { aisleCode: i.aisleCode }));
      const [dup] = await ctx.tx`SELECT 1 FROM wms.rack WHERE warehouse_id = ${w.id} AND aisle_code = ${i.aisleCode} AND code = ${i.code} AND archived_at IS NULL`;
      if (dup) throw conflict(t('Ya existe el rack {aisleCode}-{code}.', { aisleCode: i.aisleCode, code: i.code }));
      const [rack] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.rack (org_id, warehouse_id, zone_id, aisle_code, code, rack_type, height_cm, width_cm, depth_cm, levels, positions_per_level,
                              level_load_kg, bay_load_kg, level_heights_cm, level_loads_kg, frame_load_kg, manufacturer, plate_reference,
                              created_by, updated_by)
        VALUES (${ctx.orgId}, ${w.id}, ${zone.id}, ${i.aisleCode}, ${i.code}, ${i.rackType}, ${i.heightCm}, ${i.widthCm}, ${i.depthCm}, ${i.levels},
                ${i.positionsPerLevel}, ${i.levelLoadKg ?? null}, ${i.bayLoadKg ?? null}, ${heights}, ${i.levelLoadsKg ?? null},
                ${i.frameLoadKg ?? null}, ${i.manufacturer ?? null}, ${i.plateReference ?? null}, ${ctx.actor.id}, ${ctx.actor.id})
        RETURNING id`;
      let created = 0;
      let linked = 0;
      if (i.generateLocations) {
        const kind = i.kind ?? (i.rackType === 'shelving' ? 'shelf' : i.rackType === 'carton_flow' ? 'flow_rack' : i.rackType === 'double_deep' ? 'pallet_double' : 'pallet_single');
        const [seq] = await ctx.tx<{ n: number }[]>`SELECT coalesce(max(pick_sequence), 0)::int AS n FROM wms.location WHERE warehouse_id = ${w.id}`;
        let s = seq!.n;
        const pad = (n: number) => String(n).padStart(2, '0');
        for (let lv = 0; lv < i.levels; lv++) {
          // Alto útil: hasta el siguiente nivel menos larguero y holgura; el último hasta el marco.
          const top = lv + 1 < i.levels ? heights[lv + 1]! : i.heightCm;
          const usableH = Math.max(1, top - heights[lv]! - (lv + 1 < i.levels ? i.clearanceCm : 0));
          for (let pos = 1; pos <= i.positionsPerLevel; pos++) {
            const locCode = `${i.aisleCode}-${i.code}-${pad(lv + 1)}-${pad(pos)}`;
            const width = Math.round((i.widthCm / i.positionsPerLevel) * 10) / 10;
            const lvKg = levelKg(lv);
            const maxKg = lvKg != null ? Math.round((lvKg / i.positionsPerLevel) * 10) / 10 : null;
            const [existing] = await ctx.tx<{ id: string; rack_id: string | null }[]>`SELECT id, rack_id FROM wms.location WHERE warehouse_id = ${w.id} AND code = ${locCode}`;
            if (existing) {
              if (existing.rack_id && existing.rack_id !== rack!.id) throw conflict(t('La ubicación {locCode} ya pertenece a otro rack.', { locCode }));
              await ctx.tx`UPDATE wms.location SET rack_id = ${rack!.id}, aisle = coalesce(aisle, ${i.aisleCode}), bay = coalesce(bay, ${i.code}),
                           level = coalesce(level, ${pad(lv + 1)}), position = coalesce(position, ${pad(pos)}),
                           floor_height_cm = coalesce(floor_height_cm, ${heights[lv]!}), height_cm = coalesce(height_cm, ${usableH}),
                           width_cm = coalesce(width_cm, ${width}), depth_cm = coalesce(depth_cm, ${i.depthCm}),
                           max_weight_kg = coalesce(max_weight_kg, ${maxKg}), updated_by = ${ctx.actor.id}
                           WHERE id = ${existing.id}`;
              linked++;
              continue;
            }
            s++;
            await ctx.tx`
              INSERT INTO wms.location (org_id, warehouse_id, zone_id, code, role, pick_sequence, putaway_sequence, aisle, bay, level, position, kind,
                                        height_cm, width_cm, depth_cm, max_weight_kg, rack_id, floor_height_cm, created_by, updated_by)
              VALUES (${ctx.orgId}, ${w.id}, ${zone.id}, ${locCode}, ${i.role}, ${s}, ${s}, ${i.aisleCode}, ${i.code}, ${pad(lv + 1)}, ${pad(pos)},
                      ${heights[lv] === 0 && kind !== 'shelf' ? 'floor' : kind}, ${usableH}, ${width}, ${i.depthCm}, ${maxKg}, ${rack!.id}, ${heights[lv]!},
                      ${ctx.actor.id}, ${ctx.actor.id})`;
            created++;
          }
        }
      }
      await ctx.audit('rack.create', 'rack', rack!.id, null, { ...i, created, linked });
      return { id: rack!.id, created, linked, levelHeightsCm: heights, warnings };
    },
  });

  r.command({
    name: 'rack.archive',
    description: m('Archiva un rack y sus ubicaciones (deben estar vacías). Por ejemplo, al desmontar una bahía.'),
    permission: 'location.archive',
    input: z.object({ warehouseCode: code, aisleCode: code, code, reason }),
    async scope(i, ctx) { return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id }; },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const [rack] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.rack WHERE warehouse_id = ${w.id} AND aisle_code = ${i.aisleCode} AND code = ${i.code} AND archived_at IS NULL`;
      if (!rack) throw missing(t('No encontré el rack {aisleCode}-{code}.', { aisleCode: i.aisleCode, code: i.code }));
      const full = await ctx.tx<{ code: string }[]>`
        SELECT DISTINCT l.code FROM wms.location l JOIN wms.inventory_balance b ON b.location_id = l.id AND b.qty > 0
        WHERE l.rack_id = ${rack.id} ORDER BY l.code LIMIT 10`;
      if (full.length) throw conflict(t('El rack tiene inventario en {full}: vacíalo antes de archivarlo.', { full: full.map((f) => f.code).join(', ') }));
      const res = await ctx.tx`UPDATE wms.location SET archived_at = now(), updated_by = ${ctx.actor.id} WHERE rack_id = ${rack.id} AND archived_at IS NULL RETURNING id`;
      await ctx.tx`UPDATE wms.rack SET archived_at = now(), updated_by = ${ctx.actor.id} WHERE id = ${rack.id}`;
      await ctx.audit('rack.archive', 'rack', rack.id, null, { ...i, locations: res.length });
      return { archived: 1, locations: res.length };
    },
  });

  // =====================================================================
  // Rotación por cliente y surtido fuera de rotación
  // =====================================================================
  r.command({
    name: 'customer.rotation_set',
    description:
      m('Rotación y vida útil mínima que exige un cliente: estrategia propia (FIFO, FEFO, LIFO, FMFO, LOT), días mínimos de vida y porcentaje mínimo de vida restante (por ejemplo 75 = el producto debe llegar con 3/4 de su vida). Vacío = usa el ajuste.'),
    permission: 'order.create',
    input: z.object({
      customerCode: code, allocationStrategy: z.enum(ROTATIONS).nullable().optional(),
      minShelfLifeDays: z.coerce.number().int().min(0).max(3650).nullable().optional(),
      minShelfLifePct: z.coerce.number().min(0).max(100).nullable().optional(),
    }),
    async handler(ctx, i) {
      const [c] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${ctx.orgId} AND kind = 'customer' AND code = ${i.customerCode}`;
      if (!c) throw missing(t('No encontré el cliente "{customerCode}".', { customerCode: i.customerCode }));
      const before = await customerRotation(ctx.tx, c.id);
      const val = <T>(v: T | null | undefined, old: T | null | undefined) => (v === undefined ? (old ?? null) : v);
      const next = {
        allocation_strategy: val(i.allocationStrategy, before?.allocation_strategy),
        min_shelf_life_days: val(i.minShelfLifeDays, before?.min_shelf_life_days),
        min_shelf_life_pct: val(i.minShelfLifePct, before?.min_shelf_life_pct),
      };
      await ctx.tx`
        INSERT INTO wms.customer_outbound_policy (org_id, customer_id, allocation_strategy, min_shelf_life_days, min_shelf_life_pct, created_by)
        VALUES (${ctx.orgId}, ${c.id}, ${next.allocation_strategy}, ${next.min_shelf_life_days}, ${next.min_shelf_life_pct}, ${ctx.actor.id})
        ON CONFLICT (customer_id) DO UPDATE SET allocation_strategy = EXCLUDED.allocation_strategy,
          min_shelf_life_days = EXCLUDED.min_shelf_life_days, min_shelf_life_pct = EXCLUDED.min_shelf_life_pct, updated_at = now()`;
      await ctx.audit('customer.rotation_set', 'partner', c.id, before ?? null, next);
      return { customer: i.customerCode, ...next };
    },
  });

  r.command({
    name: 'allocation.force_lot',
    description:
      m('Asigna a una línea de pedido un lote fuera de la rotación (por ejemplo, el cliente acepta un lote más corto o hay que sacar un lote con daño de empaque). Pide motivo y el permiso pick.rotation_override; queda en bitácora. No salta retenciones ni la vida útil mínima.'),
    permission: 'pick.rotation_override',
    input: z.object({ orderId: z.string().uuid(), lineNo: z.coerce.number().int().positive(), lotCode: code, reason }),
    async scope(i, ctx) {
      const o = await loadOrder(ctx, i.orderId, false);
      return { warehouseId: o.warehouse_id, ownerId: o.owner_id };
    },
    async handler(ctx, i) {
      const order = await loadOrder(ctx, i.orderId);
      if (['cancelled', 'shipped'].includes(order.status)) throw conflict(t('El pedido está {status}.', { status: order.status }));
      const [line] = await ctx.tx<{ id: string; item_id: string; lot_code: string | null; qty: number; picked_qty: number; short_qty: number }[]>`
        SELECT id, item_id, lot_code, qty::float, picked_qty::float, short_qty::float FROM wms.order_line
        WHERE order_id = ${order.id} AND line_no = ${i.lineNo} FOR UPDATE`;
      if (!line) throw missing(t('No encontré la línea {lineNo} del pedido.', { lineNo: i.lineNo }));
      if (line.lot_code && line.lot_code !== i.lotCode) throw invalid(t('El cliente pidió el lote {lot_code}: no se puede asignar otro.', { lot_code: line.lot_code }));
      const [lot] = await ctx.tx<{ id: string; on_hold: boolean; expiry: string | null }[]>`
        SELECT id, on_hold, expiry_date::text AS expiry FROM wms.lot WHERE item_id = ${line.item_id} AND lot_code = ${i.lotCode}`;
      if (!lot) throw missing(t('No encontré el lote {lotCode} del artículo.', { lotCode: i.lotCode }));
      if (lot.on_hold) throw conflict(t('El lote {lotCode} está retenido: no se puede asignar.', { lotCode: i.lotCode }));
      const sctx = { warehouseId: order.warehouse_id, itemId: line.item_id, ownerId: order.owner_id };
      const cust = await customerRotation(ctx.tx, order.customer_id);
      const minLife = Math.max((await resolveSetting<number>(ctx.tx, ctx.orgId, MIN_SHELF_LIFE_DAYS.key, sctx)).value, cust?.min_shelf_life_days ?? 0);
      if (minLife > 0 && lot.expiry) {
        const [ok] = await ctx.tx<{ ok: boolean }[]>`SELECT ${lot.expiry}::date >= current_date + ${minLife}::int AS ok`;
        if (!ok?.ok) throw invalid(t('El lote {lotCode} no cumple la vida útil mínima de {minLife} días: eso no se puede saltar.', { lotCode: i.lotCode, minLife }));
      }
      // Lo asignado y no surtido de la línea se libera; lo que ya tiene tarea de surtido no se toca.
      const open = await ctx.tx<{ id: string; balance_id: string; qty: number; lot_id: string | null; pick_task_id: string | null }[]>`
        SELECT id, balance_id, (qty - picked_qty)::float AS qty, lot_id, pick_task_id FROM wms.allocation
        WHERE order_line_id = ${line.id} AND status = 'open' FOR UPDATE`;
      if (open.some((a) => a.pick_task_id)) {
        throw conflict(t('La línea ya tiene tarea de surtido: el cambio de lote se hace al surtir, escaneando el lote con un motivo de fuera de rotación.'));
      }
      const expectedLot = open.find((a) => a.lot_id && a.lot_id !== lot.id)?.lot_id ?? null;
      let freed = 0;
      for (const a of open) {
        await release(ctx.tx, a.balance_id, a.qty);
        await ctx.tx`UPDATE wms.allocation SET status = 'cancelled', updated_at = now() WHERE id = ${a.id}`;
        freed += a.qty;
      }
      if (freed) await ctx.tx`UPDATE wms.order_line SET allocated_qty = allocated_qty - ${freed} WHERE id = ${line.id}`;
      const [cur] = await ctx.tx<{ need: number }[]>`SELECT (qty - allocated_qty - short_qty - substituted_qty)::float AS need FROM wms.order_line WHERE id = ${line.id}`;
      let need = cur!.need;
      const balances = await ctx.tx<{ id: string; location_id: string; free: number }[]>`
        SELECT b.id, b.location_id, (b.qty - b.allocated_qty)::float AS free
        FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id
        WHERE b.warehouse_id = ${order.warehouse_id} AND b.item_id = ${line.item_id} AND b.owner_id = ${order.owner_id} AND b.lot_id = ${lot.id}
          AND b.status = 'available' AND b.qty - b.allocated_qty > 0 AND l.role IN ('pick','storage') AND l.archived_at IS NULL
          AND NOT wms.stock_on_hold(b.item_id, b.owner_id, b.lot_id, b.location_id)
        ORDER BY (l.role = 'pick') DESC, l.pick_sequence, l.code`;
      const available = balances.reduce((s, b) => s + b.free, 0);
      if (available < need - 1e-9) throw conflict(t('Del lote {lotCode} hay {available} disponibles y la línea necesita {need}.', { lotCode: i.lotCode, available, need }));
      for (const b of balances) {
        if (need <= 0) break;
        const take = Math.min(need, b.free);
        if (!(await reserve(ctx.tx, b.id, take))) continue;
        await ctx.tx`INSERT INTO wms.allocation (org_id, order_line_id, balance_id, location_id, lot_id, qty)
                     VALUES (${ctx.orgId}, ${line.id}, ${b.id}, ${b.location_id}, ${lot.id}, ${take})`;
        await ctx.tx`UPDATE wms.order_line SET allocated_qty = allocated_qty + ${take} WHERE id = ${line.id}`;
        need -= take;
      }
      const strategy = cust?.allocation_strategy ?? (await resolveSetting<string>(ctx.tx, ctx.orgId, ALLOCATION_STRATEGY.key, sctx)).value;
      await ctx.tx`
        INSERT INTO wms.rotation_override (org_id, warehouse_id, item_id, order_line_id, lot_id, expected_lot_id, strategy, reason, created_by)
        VALUES (${ctx.orgId}, ${order.warehouse_id}, ${line.item_id}, ${line.id}, ${lot.id}, ${expectedLot}, ${strategy}, ${i.reason}, ${ctx.actor.id})`;
      await ctx.audit('allocation.force_lot', 'order_line', line.id, { freed }, { lot: i.lotCode, strategy, reason: i.reason });
      const status = await refreshOrderStatus(ctx, order.id);
      return { line: i.lineNo, lot: i.lotCode, allocated: cur!.need - need, status };
    },
  });

  // =====================================================================
  // Consultas
  // =====================================================================
  r.query({
    name: 'view.item_families',
    description: m('Departamentos, familias y subfamilias con su padre y cuántos artículos tienen.'),
    input: z.object({ includeArchived: z.boolean().default(false) }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT f.code, f.name, f.level, p.code AS parent_code, f.description, f.archived_at,
               (SELECT count(*) FROM wms.item it WHERE it.item_family_id = f.id AND it.archived_at IS NULL)::int AS items,
               (SELECT array_agg(g.code ORDER BY g.code) FROM wms.storage_group_member m JOIN wms.storage_group g ON g.id = m.group_id
                 WHERE m.target_kind = 'item_family' AND m.target_id = f.id AND m.archived_at IS NULL AND m.mode = 'include' AND g.archived_at IS NULL) AS groups
        FROM wms.item_family f LEFT JOIN wms.item_family p ON p.id = f.parent_id
        WHERE f.org_id = ${ctx.orgId} AND (${i.includeArchived} OR f.archived_at IS NULL)
        ORDER BY coalesce(p.code, f.code), f.level, f.code`;
    },
  });

  r.query({
    name: 'view.storage_groups',
    description: m('Grupos de almacenamiento con su categoría, zonas preferidas y a cuántos artículos, clases y familias se asignan.'),
    input: z.object({}),
    async handler(ctx) {
      return ctx.db`
        SELECT g.code, g.name, g.category, g.description, g.preferred_zone_codes,
               count(m.id) FILTER (WHERE m.target_kind = 'item' AND m.mode = 'include')::int AS items,
               count(m.id) FILTER (WHERE m.target_kind = 'item_class' AND m.mode = 'include')::int AS classes,
               count(m.id) FILTER (WHERE m.target_kind = 'item_family' AND m.mode = 'include')::int AS families,
               count(m.id) FILTER (WHERE m.mode = 'exclude')::int AS exclusions
        FROM wms.storage_group g LEFT JOIN wms.storage_group_member m ON m.group_id = g.id AND m.archived_at IS NULL
        WHERE g.org_id = ${ctx.orgId} AND g.archived_at IS NULL
        GROUP BY g.id ORDER BY g.category, g.code`;
    },
  });

  r.query({
    name: 'view.storage_group_members',
    description: m('A qué artículos, clases y familias está asignado (o excluido) un grupo.'),
    permission: 'view.storage_groups',
    input: z.object({ groupCode: code }),
    async handler(ctx, i) {
      const g = await groupByCode(ctx.db, ctx.orgId, i.groupCode);
      return ctx.db`
        SELECT m.target_kind, m.mode,
               coalesce(it.sku, c.code, f.code) AS target_code, coalesce(it.description, c.name, f.name) AS target_name
        FROM wms.storage_group_member m
        LEFT JOIN wms.item it ON m.target_kind = 'item' AND it.id = m.target_id
        LEFT JOIN wms.item_class c ON m.target_kind = 'item_class' AND c.id = m.target_id
        LEFT JOIN wms.item_family f ON m.target_kind = 'item_family' AND f.id = m.target_id
        WHERE m.group_id = ${g.id} AND m.archived_at IS NULL ORDER BY m.target_kind, 3`;
    },
  });

  r.query({
    name: 'view.storage_group_matrix',
    description: m('Matriz de compatibilidad entre grupos: la regla efectiva de cada par para un almacén o zona, y de qué ámbito sale.'),
    permission: 'view.storage_groups',
    input: z.object({ warehouseCode: code.optional(), zoneCode: code.optional() }),
    async handler(ctx, i) {
      const w = i.warehouseCode ? await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode) : null;
      const zone = i.zoneCode && w ? await zoneByCode(ctx.db, w.id, i.zoneCode) : null;
      const groups = await ctx.db<{ code: string; name: string; category: string }[]>`
        SELECT code, name, category FROM wms.storage_group WHERE org_id = ${ctx.orgId} AND archived_at IS NULL ORDER BY category, code`;
      const rules = await ctx.db`
        SELECT DISTINCT ON (least(r.group_a, r.group_b), greatest(r.group_a, r.group_b))
               ga.code AS group_a, gb.code AS group_b, r.separation, r.note,
               CASE WHEN r.zone_id IS NOT NULL THEN 'zone' WHEN r.warehouse_id IS NOT NULL THEN 'warehouse' ELSE 'org' END AS source
        FROM wms.storage_group_rule r
        JOIN wms.storage_group ga ON ga.id = r.group_a AND ga.archived_at IS NULL
        JOIN wms.storage_group gb ON gb.id = r.group_b AND gb.archived_at IS NULL
        WHERE r.org_id = ${ctx.orgId} AND r.archived_at IS NULL
          AND (r.warehouse_id IS NULL OR r.warehouse_id = ${w?.id ?? null})
          AND (r.zone_id IS NULL OR r.zone_id = ${zone?.id ?? null})
        ORDER BY least(r.group_a, r.group_b), greatest(r.group_a, r.group_b), (r.zone_id IS NOT NULL) DESC, (r.warehouse_id IS NOT NULL) DESC`;
      return { groups, rules, labels: Object.fromEntries(Object.entries(SEPARATION_LABEL).map(([k, v]) => [k, t(v)])) };
    },
  });

  r.query({
    name: 'view.storage_group_restrictions',
    description: m('Qué grupos acepta (solo) o rechaza cada zona, ubicación y compartimento del almacén.'),
    permission: 'view.storage_groups',
    input: z.object({ warehouseCode: code }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return ctx.db`
        SELECT r.target_kind, coalesce(z.code, l.code) AS target_code, p.code AS parent_code, g.code AS group_code, g.name AS group_name, r.mode
        FROM wms.storage_group_restriction r JOIN wms.storage_group g ON g.id = r.group_id
        LEFT JOIN wms.zone z ON r.target_kind = 'zone' AND z.id = r.target_id
        LEFT JOIN wms.location l ON r.target_kind = 'location' AND l.id = r.target_id
        LEFT JOIN wms.location p ON p.id = l.parent_location_id
        WHERE r.warehouse_id = ${w.id} AND r.archived_at IS NULL AND g.archived_at IS NULL
        ORDER BY r.target_kind DESC, 2, g.code`;
    },
  });

  r.query({
    name: 'view.item_storage_profile',
    description: m('Por qué un artículo se guarda donde se guarda: familia, clase, grupos efectivos (y de dónde los hereda), preferencias de acomodo y rotación.'),
    permission: 'view.items',
    input: z.object({ sku: code, ownerCode: code.optional(), warehouseCode: code }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      const owner = i.ownerCode ? await ownerByCode(ctx.db, ctx.orgId, i.ownerCode) : null;
      const ref = await itemByCode(ctx.db, ctx.orgId, i.sku, owner?.id);
      const [item] = await ctx.db<(ItemFull & { family_code: string | null; class_code: string | null })[]>`
        SELECT i.id, i.sku, i.owner_id, i.base_uom, i.lot_controlled, i.serial_controlled, i.archived_at, i.weight_kg::float, i.length_cm::float,
               i.width_cm::float, i.height_cm::float, i.temperature_class, i.hazard_class, i.controlled, i.catch_weight,
               f.code AS family_code, c.code AS class_code
        FROM wms.item i LEFT JOIN wms.item_family f ON f.id = i.item_family_id LEFT JOIN wms.item_class c ON c.id = i.item_class_id
        WHERE i.id = ${ref.id}`;
      const groupIds = await itemStorageGroups(ctx.db, ref.id);
      // Origen de cada asignación (artículo, clase o familia) para mostrar la herencia.
      const sources = await ctx.db`
        WITH RECURSIVE fam AS (
          SELECT f.id, f.parent_id FROM wms.item it JOIN wms.item_family f ON f.id = it.item_family_id WHERE it.id = ${ref.id}
          UNION ALL SELECT p.id, p.parent_id FROM wms.item_family p JOIN fam ON p.id = fam.parent_id
        ), cls AS (
          SELECT c.id, c.parent_id FROM wms.item it JOIN wms.item_class c ON c.id = it.item_class_id WHERE it.id = ${ref.id}
          UNION ALL SELECT p.id, p.parent_id FROM wms.item_class p JOIN cls ON p.id = cls.parent_id
        )
        SELECT g.code AS group_code, g.name AS group_name, m.mode, m.target_kind,
               coalesce(f.code, c.code, ${i.sku}) AS from_code
        FROM wms.storage_group_member m JOIN wms.storage_group g ON g.id = m.group_id AND g.archived_at IS NULL
        LEFT JOIN wms.item_family f ON m.target_kind = 'item_family' AND f.id = m.target_id
        LEFT JOIN wms.item_class c ON m.target_kind = 'item_class' AND c.id = m.target_id
        WHERE m.archived_at IS NULL AND (
          (m.target_kind = 'item' AND m.target_id = ${ref.id}) OR
          (m.target_kind = 'item_family' AND m.target_id IN (SELECT id FROM fam)) OR
          (m.target_kind = 'item_class' AND m.target_id IN (SELECT id FROM cls)))
        ORDER BY g.code, m.target_kind`;
      const groups = groupIds.length
        ? await ctx.db<{ code: string; name: string }[]>`SELECT code, name FROM wms.storage_group WHERE id = ANY(${groupIds}::uuid[]) ORDER BY code` : [];
      const prefs = await putawayPreferences(ctx.db, ctx.orgId, w.id, item!);
      const rotation = await resolveSetting(ctx.db, ctx.orgId, ALLOCATION_STRATEGY.key, { warehouseId: w.id, itemId: ref.id });
      return { sku: item!.sku, family: item!.family_code, itemClass: item!.class_code, groups, sources, putaway: prefs, rotation };
    },
  });

  r.query({
    name: 'view.warehouse_layout',
    description: m('Medidas de la nave, pasillos y racks del almacén, con cuántas ubicaciones tiene cada rack.'),
    permission: 'view.locations',
    input: z.object({ warehouseCode: code }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      const [building] = await ctx.db`
        SELECT code, name, length_m::float, width_m::float, clear_height_m::float, usable_area_m2::float, floor_load_kg_m2::float,
               (length_m * width_m)::float AS gross_area_m2, (usable_area_m2 * clear_height_m)::float AS usable_volume_m3
        FROM wms.warehouse WHERE id = ${w.id}`;
      const aisles = await ctx.db`
        SELECT a.code, z.code AS zone_code, a.width_m::float, a.length_m::float, a.equipment, a.one_way, a.note
        FROM wms.aisle a LEFT JOIN wms.zone z ON z.id = a.zone_id WHERE a.warehouse_id = ${w.id} AND a.archived_at IS NULL ORDER BY a.code`;
      const racks = await ctx.db`
        SELECT r.aisle_code, r.code, z.code AS zone_code, r.rack_type, r.height_cm::float, r.width_cm::float, r.depth_cm::float, r.levels,
               r.positions_per_level, r.level_load_kg::float, r.bay_load_kg::float, r.level_heights_cm,
               r.level_loads_kg, r.frame_load_kg::float, r.manufacturer, r.plate_reference,
               (SELECT count(*) FROM wms.location l WHERE l.rack_id = r.id AND l.archived_at IS NULL)::int AS locations
        FROM wms.rack r JOIN wms.zone z ON z.id = r.zone_id WHERE r.warehouse_id = ${w.id} AND r.archived_at IS NULL ORDER BY r.aisle_code, r.code`;
      return { building, aisles, racks, aisleReferenceM: AISLE_REFERENCE_M };
    },
  });

  r.query({
    name: 'view.warehouse_occupancy',
    description:
      m('Ocupación de las ubicaciones de almacenaje por posición (ocupadas contra totales) y por volumen (m³ usados contra capacidad), agrupada por zona, pasillo o rack. Las ubicaciones divididas cuentan por sus compartimentos.'),
    permission: 'view.locations',
    input: z.object({ warehouseCode: code, by: z.enum(['zone', 'aisle', 'rack']).default('zone') }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      const key = i.by === 'zone' ? ctx.db`z.code` : i.by === 'aisle' ? ctx.db`z.code || ' / ' || coalesce(l.aisle, ${t('(sin pasillo)')}::text)`
        : ctx.db`coalesce(r.aisle_code || '-' || r.code, ${t('(sin rack)')}::text)`;
      const rows = await ctx.db<{ grp: string; positions: number; occupied: number; capacity_m3: number | null; used_m3: number | null;
        capacity_kg: number | null; used_kg: number | null }[]>`
        WITH used AS (
          SELECT b.location_id,
                 sum(b.qty * coalesce(i.length_cm * i.width_cm * i.height_cm / 1000000.0, u.m3))::float AS m3,
                 sum(b.qty * coalesce(i.weight_kg, u.kg))::float AS kg
          FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id
          LEFT JOIN LATERAL (SELECT length_cm * width_cm * height_cm / 1000000.0 / factor AS m3, weight_kg / factor AS kg
                             FROM wms.item_uom WHERE item_id = i.id ORDER BY factor LIMIT 1) u ON true
          WHERE b.warehouse_id = ${w.id} AND b.qty > 0 GROUP BY b.location_id
        )
        SELECT ${key} AS grp, count(*)::int AS positions, count(used.location_id)::int AS occupied,
               sum(coalesce(l.max_volume_m3, l.height_cm * l.width_cm * l.depth_cm / 1000000.0))::float AS capacity_m3,
               sum(used.m3)::float AS used_m3, sum(l.max_weight_kg)::float AS capacity_kg, sum(used.kg)::float AS used_kg
        FROM wms.location l JOIN wms.zone z ON z.id = l.zone_id LEFT JOIN wms.rack r ON r.id = l.rack_id
        LEFT JOIN used ON used.location_id = l.id
        WHERE l.warehouse_id = ${w.id} AND l.archived_at IS NULL AND l.role = ANY(${STORAGE_ROLES})
          AND NOT EXISTS (SELECT 1 FROM wms.location ch WHERE ch.parent_location_id = l.id AND ch.archived_at IS NULL)
        GROUP BY 1 ORDER BY 1`;
      const pct = (a: number | null, b: number | null) => (a != null && b ? Math.round((a / b) * 1000) / 10 : null);
      const out = rows.map((r) => ({
        ...r, used_m3: r.used_m3 == null ? 0 : Math.round(r.used_m3 * 1000) / 1000,
        positions_pct: pct(r.occupied, r.positions), volume_pct: pct(r.used_m3, r.capacity_m3), weight_pct: pct(r.used_kg, r.capacity_kg),
      }));
      const total = out.reduce((s, r) => ({
        positions: s.positions + r.positions, occupied: s.occupied + r.occupied,
        capacity_m3: s.capacity_m3 + (r.capacity_m3 ?? 0), used_m3: s.used_m3 + (r.used_m3 ?? 0),
      }), { positions: 0, occupied: 0, capacity_m3: 0, used_m3: 0 });
      return { by: i.by, rows: out, total: { ...total, positions_pct: pct(total.occupied, total.positions), volume_pct: pct(total.used_m3, total.capacity_m3) } };
    },
  });

  r.query({
    name: 'view.storage_conflicts',
    description: m('Inventario que hoy no cumple las restricciones de grupos o la matriz de compatibilidad (por ejemplo después de cambiar una regla).'),
    permission: 'view.storage_groups',
    input: z.object({ warehouseCode: code }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return scanStorageConflicts(ctx.db, ctx.orgId, w.id);
    },
  });

  r.query({
    name: 'view.rotation_overrides',
    description: m('Bitácora de lotes surtidos o asignados fuera de la rotación configurada, con motivo y quién lo autorizó.'),
    input: z.object({ warehouseCode: code, limit: z.coerce.number().int().min(1).max(500).default(100) }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return ctx.db`
        SELECT o.created_at, it.sku, l.lot_code, e.lot_code AS expected_lot, o.strategy, o.reason, u.display_name AS actor
        FROM wms.rotation_override o JOIN wms.item it ON it.id = o.item_id
        LEFT JOIN wms.lot l ON l.id = o.lot_id LEFT JOIN wms.lot e ON e.id = o.expected_lot_id
        LEFT JOIN wms.app_user u ON u.id = o.created_by
        WHERE o.warehouse_id = ${w.id} ORDER BY o.created_at DESC LIMIT ${i.limit}`;
    },
  });
}
