// Módulo de configuración del almacén: almacenes, zonas, ubicaciones,
// dueños, socios, clases y artículos, y ajustes multinivel.
//
// registerSetup lo llama modules/index.ts. Lo que comparten las ubicaciones
// (atributos, generador por rangos, bloqueos) vive en modules/locations.ts y
// las reglas que se aplican al mover, en core/location-rules.ts.
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { BULK_ARCHIVE_THRESHOLD, forgetConfigCache, getSettingDefinition, listSettingDefinitions, resolveSetting, scopeAllowed, type ScopeKind } from '../core/config.js';
import { conflict, invalid, missing } from '../core/errors.js';
import type { CommandContext } from '../core/types.js';
import { customFieldsInput, saveCustomFields } from '../core/custom-fields.js';
import { defaultOwner, itemByCode, locationByCode, ownerByCode, warehouseByCode, zoneByCode } from './lookup.js';
import {
  attrsToColumns, buildLocationPlan, checkCapacityPair, checkPackHierarchy, generateInput, hazardClass, locationAttrs,
  locationAttrsPatch, locationRole as locationRoleSchema, patchKeys, patchLocation, registerLocations, temperatureClass,
} from './locations.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9._/-]+$/, m('Usa letras, números, punto, guion o diagonal'));
const name = z.string().trim().min(1).max(200);

/** Revisa que un almacén no tenga saldo ni tareas abiertas antes de archivarlo. */
async function warehouseUsage(ctx: CommandContext, warehouseId: string) {
  const [s] = await ctx.tx<{ units: number; locations: number; tasks: number }[]>`
    SELECT
      (SELECT coalesce(sum(qty),0)::float FROM wms.inventory_balance WHERE warehouse_id = ${warehouseId}) AS units,
      (SELECT count(*)::int FROM wms.location WHERE warehouse_id = ${warehouseId} AND archived_at IS NULL) AS locations,
      (SELECT count(*)::int FROM wms.task WHERE warehouse_id = ${warehouseId} AND status IN ('open','assigned','in_progress')) AS tasks`;
  return s!;
}

export function registerSetup(r: Registry) {
  // ---------------- Almacenes ----------------
  r.command({
    name: 'warehouse.create',
    description: m('Crea un almacén.'),
    input: z.object({ code, name, timezone: z.string().default(m('America/Mexico_City')), address: z.record(z.string(), z.unknown()).default({}) }),
    importable: { entity: 'warehouse', order: 10, label: m('Almacenes') },
    async handler(ctx, i) {
      try {
        Intl.DateTimeFormat('es', { timeZone: i.timezone });
      } catch {
        throw invalid(t('Zona horaria desconocida: {timezone}', { timezone: i.timezone }));
      }
      const [w] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.warehouse (org_id, code, name, timezone, address, created_by)
        VALUES (${ctx.orgId}, ${i.code}, ${i.name}, ${i.timezone}, ${ctx.tx.json(i.address as never)}, ${ctx.actor.id})
        RETURNING id`;
      await ctx.audit('warehouse.create', 'warehouse', w!.id, null, i);
      // El creador obtiene alcance sobre el nuevo almacén si no tiene alcance total.
      if (ctx.actor.kind === 'user' && ctx.actor.id && !ctx.actor.scope.allWarehouses) {
        await ctx.tx`INSERT INTO wms.user_scope (org_id, user_id, warehouse_id, created_by) VALUES (${ctx.orgId}, ${ctx.actor.id}, ${w!.id}, ${ctx.actor.id})`;
      }
      return { id: w!.id, code: i.code };
    },
  });

  r.command({
    name: 'warehouse.update',
    description: m('Cambia nombre, zona horaria o dirección de un almacén.'),
    input: z.object({ code, name: name.optional(), timezone: z.string().optional(), address: z.record(z.string(), z.unknown()).optional() }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.code)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.code);
      const [before] = await ctx.tx`SELECT name, timezone, address FROM wms.warehouse WHERE id = ${w.id}`;
      await ctx.tx`UPDATE wms.warehouse SET
          name = coalesce(${i.name ?? null}, name),
          timezone = coalesce(${i.timezone ?? null}, timezone),
          address = coalesce(${i.address ? ctx.tx.json(i.address as never) : null}, address),
          updated_by = ${ctx.actor.id}
        WHERE id = ${w.id}`;
      await ctx.audit('warehouse.update', 'warehouse', w.id, before, i);
      return { id: w.id };
    },
  });

  r.command({
    name: 'warehouse.archive',
    description: m('Archiva un almacén vacío. Siempre requiere aprobación de otra persona.'),
    input: z.object({ code, reason: z.string().trim().min(5) }),
    destructive: true,
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.code)).id };
    },
    async needsApproval(i, ctx) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.code);
      const usage = await warehouseUsage(ctx, w.id);
      return { reason: t('Archivar el almacén {code}', { code: i.code }), impact: usage, warehouseId: w.id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.code);
      const usage = await warehouseUsage(ctx, w.id);
      if (usage.units > 0) throw conflict(t('El almacén todavía tiene {units} unidades. Vacíalo antes de archivarlo.', { units: usage.units }));
      if (usage.tasks > 0) throw conflict(t('El almacén tiene {tasks} tareas abiertas.', { tasks: usage.tasks }));
      await ctx.tx`UPDATE wms.warehouse SET archived_at = now(), updated_by = ${ctx.actor.id} WHERE id = ${w.id}`;
      await ctx.audit('warehouse.archive', 'warehouse', w.id, null, { reason: i.reason, ...usage });
      await ctx.emit('warehouse.archived', { warehouseId: w.id, code: i.code });
      return { id: w.id, archived: true };
    },
  });

  // ---------------- Zonas y ubicaciones ----------------
  r.command({
    name: 'zone.create',
    description: m('Crea una zona dentro de un almacén.'),
    input: z.object({
      warehouseCode: code, code, name,
      kind: z.enum(['storage', 'pick', 'bulk', 'dock', 'staging', 'returns', 'quarantine', 'cold', 'controlled']).default('storage'),
    }),
    importable: { entity: 'zone', order: 20, label: m('Zonas') },
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const [z1] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.zone (org_id, warehouse_id, code, name, kind, created_by)
        VALUES (${ctx.orgId}, ${w.id}, ${i.code}, ${i.name}, ${i.kind}, ${ctx.actor.id}) RETURNING id`;
      await ctx.audit('zone.create', 'zone', z1!.id, null, i);
      return { id: z1!.id };
    },
  });

  const locationRole = locationRoleSchema;
  // Atributos extra de la ubicación (tipo físico, medidas, capacidades, compatibilidad).
  const attrKeys = Object.keys(locationAttrs);

  r.command({
    name: 'location.create',
    description: m('Crea una ubicación con su jerarquía (pasillo, rack, nivel, posición), tipo físico, medidas, capacidades y restricciones.'),
    input: z.object({
      warehouseCode: code, zoneCode: code, code,
      role: locationRole.default('storage'),
      locationTypeCode: code.optional(),
      pickSequence: z.coerce.number().int().default(0),
      maxUnits: z.coerce.number().positive().optional(),
      allowMixedItems: z.coerce.boolean().default(true),
      allowMixedLots: z.coerce.boolean().default(true),
      aisle: z.string().trim().min(1).max(20).optional(),
      bay: z.string().trim().min(1).max(20).optional(),
      level: z.string().trim().min(1).max(20).optional(),
      position: z.string().trim().min(1).max(20).optional(),
      ...locationAttrs,
      attributes: z.record(z.string(), z.unknown()).default({}),
      customFields: customFieldsInput('location'),
    }),
    importable: { entity: 'location', order: 30, label: m('Ubicaciones') },
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      checkCapacityPair(i);
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const zn = await zoneByCode(ctx.tx, w.id, i.zoneCode);
      let typeId: string | null = null;
      if (i.locationTypeCode) {
        const [row] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.location_type WHERE org_id = ${ctx.orgId} AND code = ${i.locationTypeCode}`;
        if (!row) throw missing(t('No encontré el tipo de ubicación "{locationTypeCode}".', { locationTypeCode: i.locationTypeCode }));
        typeId = row.id;
      }
      const [l] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.location (org_id, warehouse_id, zone_id, location_type_id, code, role, pick_sequence,
          max_units, allow_mixed_items, allow_mixed_lots, aisle, bay, level, position, attributes, created_by)
        VALUES (${ctx.orgId}, ${w.id}, ${zn.id}, ${typeId}, ${i.code}, ${i.role}, ${i.pickSequence},
          ${i.maxUnits ?? null}, ${i.allowMixedItems}, ${i.allowMixedLots},
          ${i.aisle ?? null}, ${i.bay ?? null}, ${i.level ?? null}, ${i.position ?? null},
          ${ctx.tx.json(i.attributes as never)}, ${ctx.actor.id})
        RETURNING id`;
      // Los atributos opcionales se guardan solo si vienen (si no, quedan los valores por defecto).
      const extra = attrsToColumns(i, attrKeys);
      if (Object.keys(extra).length) await ctx.tx`UPDATE wms.location SET ${ctx.tx(extra as never)} WHERE id = ${l!.id}`;
      await saveCustomFields(ctx, 'location', l!.id, i.customFields, { creating: true });
      await ctx.audit('location.create', 'location', l!.id, null, i);
      return { id: l!.id, code: i.code };
    },
  });

  r.command({
    name: 'location.generate',
    description:
      m('Genera ubicaciones en serie por rangos (pasillos x racks x niveles x posiciones) con máscara de nombre configurable, secuencia de recorrido en serpentina opcional y los mismos atributos para todas. Las que ya existen se omiten.'),
    input: generateInput,
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      checkCapacityPair(i);
      const total = i.aisles.length * i.racks * i.levels * i.positions;
      if (total > 20000) throw invalid(t('Serían {total} ubicaciones; el máximo por operación es 20,000.', { total }));
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const zn = await zoneByCode(ctx.tx, w.id, i.zoneCode);
      const plan = buildLocationPlan(i);
      // Atributos comunes a todas las ubicaciones generadas.
      const common = {
        ...attrsToColumns(i, attrKeys),
        ...(i.allowMixedItems !== undefined ? { allow_mixed_items: i.allowMixedItems } : {}),
        ...(i.allowMixedLots !== undefined ? { allow_mixed_lots: i.allowMixedLots } : {}),
      };
      const rows: Record<string, unknown>[] = plan.map((p) => ({
        org_id: ctx.orgId, warehouse_id: w.id, zone_id: zn.id, code: p.code,
        aisle: p.aisle, bay: p.bay, level: p.level, position: p.position,
        role: i.role, pick_sequence: p.sequence, putaway_sequence: i.putawaySequence ?? p.sequence,
        max_units: i.maxUnits ?? null, created_by: ctx.actor.id,
      }));
      // Inserción por bloques; las ubicaciones que ya existen se omiten.
      let created = 0;
      for (let k = 0; k < rows.length; k += 1000) {
        const chunk = rows.slice(k, k + 1000);
        const res = await ctx.tx<{ id: string }[]>`
          INSERT INTO wms.location ${ctx.tx(chunk as never, 'org_id', 'warehouse_id', 'zone_id', 'code', 'aisle', 'bay', 'level', 'position',
            'role', 'pick_sequence', 'putaway_sequence', 'max_units', 'created_by')}
          ON CONFLICT (warehouse_id, code) DO NOTHING RETURNING id`;
        if (res.length && Object.keys(common).length) {
          await ctx.tx`UPDATE wms.location SET ${ctx.tx(common as never)} WHERE id = ANY(${res.map((x) => x.id)}::uuid[])`;
        }
        created += res.length;
      }
      await ctx.audit('location.generate', 'zone', zn.id, null, { ...i, created, requested: total });
      return { created, skipped: total - created, first: plan[0]?.code, last: plan[plan.length - 1]?.code };
    },
  });

  r.command({
    name: 'location.update',
    description: m('Cambia atributos de una ubicación: rol, secuencias, jerarquía, tipo físico, medidas, capacidades, temperatura y mezclas.'),
    input: z.object({ warehouseCode: code, code, ...locationAttrsPatch, customFields: customFieldsInput('location') }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const loc = await locationByCode(ctx.tx, w.id, i.code);
      const patch = attrsToColumns(i, patchKeys);
      // Devuelve avisos si lo que ya hay deja de cumplir (por ejemplo capacidad menor a lo guardado).
      const warnings = await patchLocation(ctx, loc.id, patch);
      await saveCustomFields(ctx, 'location', loc.id, i.customFields, { creating: false });
      return { id: loc.id, warnings };
    },
  });

  r.command({
    name: 'location.archive',
    description: m('Archiva ubicaciones vacías. Muchas a la vez requieren aprobación.'),
    input: z.object({ warehouseCode: code, codes: z.array(code).min(1).max(20000), reason: z.string().trim().min(5) }),
    destructive: true,
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async needsApproval(i, ctx) {
      const threshold = (await resolveSetting<number>(ctx.tx, ctx.orgId, BULK_ARCHIVE_THRESHOLD.key)).value;
      if (i.codes.length <= threshold) return null;
      return { reason: t('Archivar {n} ubicaciones (más de {threshold})', { n: i.codes.length, threshold }), impact: { locations: i.codes.length } };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const busy = await ctx.tx<{ code: string }[]>`
        SELECT DISTINCT l.code FROM wms.location l JOIN wms.inventory_balance b ON b.location_id = l.id
        WHERE l.warehouse_id = ${w.id} AND l.code = ANY(${i.codes}) AND b.qty > 0`;
      if (busy.length) throw conflict(t('Hay ubicaciones con inventario: {busy}.', { busy: busy.slice(0, 10).map((b) => b.code).join(', ') }));
      const res = await ctx.tx<{ id: string }[]>`
        UPDATE wms.location SET archived_at = now(), updated_by = ${ctx.actor.id}
        WHERE warehouse_id = ${w.id} AND code = ANY(${i.codes}) AND archived_at IS NULL RETURNING id`;
      await ctx.audit('location.archive', 'warehouse', w.id, null, { codes: i.codes, reason: i.reason, archived: res.length });
      return { archived: res.length };
    },
  });

  r.command({
    name: 'location_type.create',
    description: m('Crea un tipo de ubicación (por ejemplo rack selectivo, piso, refrigerado).'),
    input: z.object({ code, name }),
    async handler(ctx, i) {
      const [t] = await ctx.tx<{ id: string }[]>`INSERT INTO wms.location_type (org_id, code, name) VALUES (${ctx.orgId}, ${i.code}, ${i.name}) RETURNING id`;
      await ctx.audit('location_type.create', 'location_type', t!.id, null, i);
      return { id: t!.id };
    },
  });

  // ---------------- Dueños y socios ----------------
  r.command({
    name: 'owner.create',
    description: m('Crea un dueño de inventario (cliente en un 3PL o la propia empresa).'),
    input: z.object({ code, name, customFields: customFieldsInput('owner') }),
    importable: { entity: 'owner', order: 15, label: m('Dueños de inventario') },
    async handler(ctx, i) {
      const [o] = await ctx.tx<{ id: string }[]>`INSERT INTO wms.owner (org_id, code, name, created_by) VALUES (${ctx.orgId}, ${i.code}, ${i.name}, ${ctx.actor.id}) RETURNING id`;
      await saveCustomFields(ctx, 'owner', o!.id, i.customFields, { creating: true });
      await ctx.audit('owner.create', 'owner', o!.id, null, i);
      return { id: o!.id };
    },
  });

  r.command({
    name: 'owner.archive',
    description: m('Archiva un dueño sin inventario. Siempre requiere aprobación.'),
    input: z.object({ code, reason: z.string().trim().min(5) }),
    destructive: true,
    async scope(i, ctx) {
      return { ownerId: (await ownerByCode(ctx.tx, ctx.orgId, i.code)).id };
    },
    async needsApproval(i) {
      return { reason: t('Archivar el dueño {code}', { code: i.code }) };
    },
    async handler(ctx, i) {
      const o = await ownerByCode(ctx.tx, ctx.orgId, i.code);
      const [s] = await ctx.tx<{ units: number }[]>`SELECT coalesce(sum(qty),0)::float AS units FROM wms.inventory_balance WHERE owner_id = ${o.id}`;
      if ((s?.units ?? 0) > 0) throw conflict(t('El dueño todavía tiene {units} unidades en inventario.', { units: s!.units }));
      await ctx.tx`UPDATE wms.owner SET archived_at = now(), updated_by = ${ctx.actor.id} WHERE id = ${o.id}`;
      await ctx.audit('owner.archive', 'owner', o.id, null, i);
      return { id: o.id, archived: true };
    },
  });

  r.command({
    name: 'partner.create',
    description: m('Crea un proveedor, cliente o transportista.'),
    input: z.object({ kind: z.enum(['supplier', 'customer', 'carrier']), code, name, contact: z.record(z.string(), z.unknown()).default({}), customFields: customFieldsInput('partner') }),
    importable: { entity: 'partner', order: 16, label: m('Proveedores, clientes y transportistas') },
    async handler(ctx, i) {
      const [p] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.partner (org_id, kind, code, name, contact, created_by)
        VALUES (${ctx.orgId}, ${i.kind}, ${i.code}, ${i.name}, ${ctx.tx.json(i.contact as never)}, ${ctx.actor.id}) RETURNING id`;
      await saveCustomFields(ctx, 'partner', p!.id, i.customFields, { creating: true });
      await ctx.audit('partner.create', 'partner', p!.id, null, i);
      return { id: p!.id };
    },
  });

  // ---------------- Clases y artículos ----------------
  r.command({
    name: 'item_class.create',
    description: m('Crea una clase de artículo; puede colgar de otra clase (jerarquía).'),
    input: z.object({ code, name, parentCode: code.optional() }),
    importable: { entity: 'item_class', order: 17, label: m('Clases de artículo') },
    async handler(ctx, i) {
      let parentId: string | null = null;
      if (i.parentCode) {
        const [p] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.item_class WHERE org_id = ${ctx.orgId} AND code = ${i.parentCode}`;
        if (!p) throw missing(t('No encontré la clase "{parentCode}".', { parentCode: i.parentCode }));
        parentId = p.id;
      }
      const [c] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.item_class (org_id, parent_id, code, name) VALUES (${ctx.orgId}, ${parentId}, ${i.code}, ${i.name}) RETURNING id`;
      await ctx.audit('item_class.create', 'item_class', c!.id, null, i);
      return { id: c!.id };
    },
  });

  const bool = z.union([z.boolean(), z.enum(['true', 'false', 'si', m('sí'), 'no', '1', '0'])]).transform((v) =>
    typeof v === 'boolean' ? v : ['true', 'si', t('sí'), '1'].includes(v),
  );

  r.command({
    name: 'item.create',
    description: m('Crea un artículo con sus controles (lote, serie, caducidad), unidades y códigos de barras.'),
    input: z.object({
      sku: code,
      description: name,
      ownerCode: code.optional(),
      itemClassCode: code.optional(),
      baseUom: z.string().trim().min(1).max(10).default('PZA'),
      lotControlled: bool.default(false),
      serialControlled: bool.default(false),
      expiryControlled: bool.default(false),
      weightKg: z.coerce.number().positive().optional(),
      lengthCm: z.coerce.number().positive().optional(),
      widthCm: z.coerce.number().positive().optional(),
      heightCm: z.coerce.number().positive().optional(),
      temperatureClass: temperatureClass.default('ambient'),
      hazardClass: hazardClass.optional(),
      controlled: bool.default(false),
      catchWeight: bool.default(false),
      barcodes: z.union([z.array(z.string()), z.string().transform((s) => s.split('|').map((x) => x.trim()).filter(Boolean))]).default([]),
      uoms: z.array(z.object({
        uom: z.string().min(1), factor: z.number().positive(), barcode: z.string().optional(),
        level: z.enum(['piece', 'inner', 'case', 'pallet', 'other']).optional(),
        lengthCm: z.number().positive().optional(), widthCm: z.number().positive().optional(),
        heightCm: z.number().positive().optional(), weightKg: z.number().positive().optional(),
      })).default([]),
      attributes: z.record(z.string(), z.unknown()).default({}),
      customFields: customFieldsInput('item'),
    }),
    importable: { entity: 'item', order: 40, label: m('Artículos') },
    async scope(i, ctx) {
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : await defaultOwner(ctx.tx, ctx.orgId);
      return { ownerId: owner.id };
    },
    async handler(ctx, i) {
      if (i.expiryControlled && !i.lotControlled) throw invalid(t('Para controlar caducidad, el artículo también debe controlarse por lote.'));
      if (i.catchWeight && !i.weightKg) throw invalid(t('Un artículo de peso variable necesita su peso nominal por unidad (weightKg).'));
      checkPackHierarchy(i.uoms.map((u) => ({ uom: u.uom, factor: u.factor, level: u.level ?? null })));
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : await defaultOwner(ctx.tx, ctx.orgId);
      let classId: string | null = null;
      if (i.itemClassCode) {
        const [c] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.item_class WHERE org_id = ${ctx.orgId} AND code = ${i.itemClassCode}`;
        if (!c) throw missing(t('No encontré la clase "{itemClassCode}".', { itemClassCode: i.itemClassCode }));
        classId = c.id;
      }
      const [it] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.item (org_id, owner_id, item_class_id, sku, description, base_uom, lot_controlled, serial_controlled,
                              expiry_controlled, weight_kg, length_cm, width_cm, height_cm, temperature_class, hazard_class,
                              controlled, catch_weight, attributes, created_by)
        VALUES (${ctx.orgId}, ${owner.id}, ${classId}, ${i.sku}, ${i.description}, ${i.baseUom}, ${i.lotControlled},
                ${i.serialControlled}, ${i.expiryControlled}, ${i.weightKg ?? null}, ${i.lengthCm ?? null}, ${i.widthCm ?? null},
                ${i.heightCm ?? null}, ${i.temperatureClass}, ${i.hazardClass ?? null}, ${i.controlled}, ${i.catchWeight},
                ${ctx.tx.json(i.attributes as never)}, ${ctx.actor.id})
        RETURNING id`;
      for (const u of i.uoms) {
        await ctx.tx`INSERT INTO wms.item_uom (org_id, item_id, uom, factor, level, length_cm, width_cm, height_cm, weight_kg)
                     VALUES (${ctx.orgId}, ${it!.id}, ${u.uom}, ${u.factor}, ${u.level ?? null}, ${u.lengthCm ?? null},
                             ${u.widthCm ?? null}, ${u.heightCm ?? null}, ${u.weightKg ?? null})`;
        if (u.barcode) await ctx.tx`INSERT INTO wms.item_barcode (org_id, item_id, barcode, uom) VALUES (${ctx.orgId}, ${it!.id}, ${u.barcode}, ${u.uom})`;
      }
      for (const b of i.barcodes) {
        await ctx.tx`INSERT INTO wms.item_barcode (org_id, item_id, barcode, uom) VALUES (${ctx.orgId}, ${it!.id}, ${b}, ${i.baseUom})`;
      }
      await saveCustomFields(ctx, 'item', it!.id, i.customFields, { creating: true });
      await ctx.audit('item.create', 'item', it!.id, null, i);
      await ctx.emit('item.created', { itemId: it!.id, sku: i.sku });
      return { id: it!.id, sku: i.sku };
    },
  });

  r.command({
    name: 'item.update',
    description: m('Cambia descripción, clase, peso, medidas, temperatura, clase de riesgo, controlado, peso variable o atributos de un artículo.'),
    input: z.object({
      sku: code, ownerCode: code.optional(),
      description: name.optional(), itemClassCode: code.nullable().optional(),
      weightKg: z.number().positive().nullable().optional(),
      lengthCm: z.number().positive().nullable().optional(),
      widthCm: z.number().positive().nullable().optional(),
      heightCm: z.number().positive().nullable().optional(),
      temperatureClass: temperatureClass.optional(),
      hazardClass: hazardClass.nullable().optional(),
      controlled: z.boolean().optional(),
      catchWeight: z.boolean().optional(),
      attributes: z.record(z.string(), z.unknown()).optional(),
      customFields: customFieldsInput('item'),
    }),
    async scope(i, ctx) {
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : null;
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku, owner?.id);
      return { ownerId: item.owner_id };
    },
    async handler(ctx, i) {
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : null;
      const item = await itemByCode(ctx.tx, ctx.orgId, i.sku, owner?.id);
      const [before] = await ctx.tx`SELECT description, item_class_id, weight_kg, length_cm, width_cm, height_cm, temperature_class,
                                      hazard_class, controlled, catch_weight, attributes FROM wms.item WHERE id = ${item.id}`;
      const catchWeight = i.catchWeight ?? before!.catch_weight;
      const weightKg = i.weightKg === undefined ? before!.weight_kg : i.weightKg;
      if (catchWeight && weightKg == null) throw invalid(t('Un artículo de peso variable necesita su peso nominal por unidad (weightKg).'));
      let classId: string | null | undefined = undefined;
      if (i.itemClassCode === null) classId = null;
      else if (i.itemClassCode) {
        const [c] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.item_class WHERE org_id = ${ctx.orgId} AND code = ${i.itemClassCode}`;
        if (!c) throw missing(t('No encontré la clase "{itemClassCode}".', { itemClassCode: i.itemClassCode }));
        classId = c.id;
      }
      await ctx.tx`UPDATE wms.item SET
          description = coalesce(${i.description ?? null}, description),
          item_class_id = ${classId === undefined ? ctx.tx`item_class_id` : classId},
          weight_kg = ${i.weightKg === undefined ? ctx.tx`weight_kg` : i.weightKg},
          length_cm = ${i.lengthCm === undefined ? ctx.tx`length_cm` : i.lengthCm},
          width_cm = ${i.widthCm === undefined ? ctx.tx`width_cm` : i.widthCm},
          height_cm = ${i.heightCm === undefined ? ctx.tx`height_cm` : i.heightCm},
          temperature_class = coalesce(${i.temperatureClass ?? null}, temperature_class),
          hazard_class = ${i.hazardClass === undefined ? ctx.tx`hazard_class` : i.hazardClass},
          controlled = coalesce(${i.controlled ?? null}, controlled),
          catch_weight = coalesce(${i.catchWeight ?? null}, catch_weight),
          attributes = ${i.attributes ? ctx.tx.json(i.attributes as never) : ctx.tx`attributes`},
          updated_by = ${ctx.actor.id}
        WHERE id = ${item.id}`;
      forgetConfigCache(ctx.tx); // pudo cambiar la clase del artículo
      await saveCustomFields(ctx, 'item', item.id, i.customFields, { creating: false });
      await ctx.audit('item.update', 'item', item.id, before, i);
      return { id: item.id };
    },
  });

  r.command({
    name: 'item.archive',
    description: m('Archiva artículos sin inventario. Muchos a la vez requieren aprobación.'),
    input: z.object({ skus: z.array(code).min(1).max(20000), ownerCode: code.optional(), reason: z.string().trim().min(5) }),
    destructive: true,
    async needsApproval(i, ctx) {
      const threshold = (await resolveSetting<number>(ctx.tx, ctx.orgId, BULK_ARCHIVE_THRESHOLD.key)).value;
      return i.skus.length > threshold ? { reason: t('Archivar {n} artículos', { n: i.skus.length }), impact: { items: i.skus.length } } : null;
    },
    async handler(ctx, i) {
      const owner = i.ownerCode ? await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode) : null;
      const withStock = await ctx.tx<{ sku: string }[]>`
        SELECT DISTINCT it.sku FROM wms.item it JOIN wms.inventory_balance b ON b.item_id = it.id
        WHERE it.org_id = ${ctx.orgId} AND it.sku = ANY(${i.skus}) AND b.qty > 0
          AND (${owner?.id ?? null}::uuid IS NULL OR it.owner_id = ${owner?.id ?? null})`;
      if (withStock.length) throw conflict(t('Hay artículos con inventario: {withStock}.', { withStock: withStock.slice(0, 10).map((x) => x.sku).join(', ') }));
      const res = await ctx.tx<{ id: string }[]>`
        UPDATE wms.item SET archived_at = now(), updated_by = ${ctx.actor.id}
        WHERE org_id = ${ctx.orgId} AND sku = ANY(${i.skus}) AND archived_at IS NULL
          AND (${owner?.id ?? null}::uuid IS NULL OR owner_id = ${owner?.id ?? null})
        RETURNING id`;
      await ctx.audit('item.archive', 'item', null, null, { skus: i.skus, reason: i.reason, archived: res.length });
      return { archived: res.length };
    },
  });

  // ---------------- Ajustes multinivel ----------------
  const scopeKind = z.enum(['org', 'warehouse', 'zone', 'location_type', 'location', 'item_class', 'item_family', 'item', 'owner', 'item_warehouse']);

  /** Traduce un "nivel + código" a su id. */
  async function scopeIdFor(ctx: Pick<CommandContext, 'tx' | 'orgId'>, kind: ScopeKind, scopeCode?: string, warehouseCode?: string, actorId?: string | null): Promise<string | null> {
    if (kind === 'org') return null;
    if (!scopeCode) throw invalid(t('Indica el código del nivel.'));
    switch (kind) {
      case 'item_warehouse': {
        // Artículo (SKU en scopeCode) dentro de un almacén. El perfil se crea la
        // primera vez que se fija un ajuste (actorId presente = estamos escribiendo).
        if (!warehouseCode) throw invalid(t('Para artículo-almacén indica también el almacén.'));
        const w = await warehouseByCode(ctx.tx, ctx.orgId, warehouseCode);
        const it = await itemByCode(ctx.tx, ctx.orgId, scopeCode);
        const [iw] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.item_warehouse WHERE item_id = ${it.id} AND warehouse_id = ${w.id}`;
        if (iw) return iw.id;
        if (actorId === undefined) return '00000000-0000-0000-0000-000000000000'; // solo lectura: todavía no hay perfil
        const [created] = await ctx.tx<{ id: string }[]>`
          INSERT INTO wms.item_warehouse (org_id, item_id, warehouse_id, created_by) VALUES (${ctx.orgId}, ${it.id}, ${w.id}, ${actorId}) RETURNING id`;
        forgetConfigCache(ctx.tx); // el artículo ya tiene nivel artículo-almacén
        return created!.id;
      }
      case 'warehouse': return (await warehouseByCode(ctx.tx, ctx.orgId, scopeCode)).id;
      case 'owner': return (await ownerByCode(ctx.tx, ctx.orgId, scopeCode)).id;
      case 'item': return (await itemByCode(ctx.tx, ctx.orgId, scopeCode)).id;
      case 'item_class': {
        const [c] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.item_class WHERE org_id = ${ctx.orgId} AND code = ${scopeCode}`;
        if (!c) throw missing(t('No encontré la clase "{scopeCode}".', { scopeCode }));
        return c.id;
      }
      case 'item_family': {
        const [f] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.item_family WHERE org_id = ${ctx.orgId} AND code = ${scopeCode}`;
        if (!f) throw missing(t('No encontré la familia "{scopeCode}".', { scopeCode }));
        return f.id;
      }
      case 'location_type': {
        const [row] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.location_type WHERE org_id = ${ctx.orgId} AND code = ${scopeCode}`;
        if (!row) throw missing(t('No encontré el tipo de ubicación "{scopeCode}".', { scopeCode }));
        return row.id;
      }
      case 'zone':
      case 'location': {
        if (!warehouseCode) throw invalid(t('Para zona o ubicación indica también el almacén.'));
        const w = await warehouseByCode(ctx.tx, ctx.orgId, warehouseCode);
        return kind === 'zone' ? (await zoneByCode(ctx.tx, w.id, scopeCode)).id : (await locationByCode(ctx.tx, w.id, scopeCode)).id;
      }
    }
  }

  r.command({
    name: 'setting.set',
    description: m('Fija un ajuste en un nivel (organización, almacén, zona, ubicación, clase, artículo o dueño).'),
    input: z.object({ key: z.string(), scopeKind, scopeCode: z.string().optional(), warehouseCode: z.string().optional(), value: z.unknown() }),
    async handler(ctx, i) {
      const def = getSettingDefinition(i.key);
      if (!scopeAllowed(def, i.scopeKind)) throw invalid(t('"{label}" no se configura a nivel {scopeKind}.', { label: def.label, scopeKind: i.scopeKind }));
      const parsed = def.schema.safeParse(i.value);
      if (!parsed.success) throw invalid(t('Valor inválido para "{label}": {message}', { label: def.label, message: parsed.error.issues[0]?.message }));
      const scopeId = await scopeIdFor(ctx, i.scopeKind, i.scopeCode, i.warehouseCode, ctx.actor.id);
      const [before] = await ctx.tx`SELECT value FROM wms.setting WHERE org_id = ${ctx.orgId} AND scope_kind = ${i.scopeKind}
                                     AND scope_id IS NOT DISTINCT FROM ${scopeId} AND key = ${i.key} AND archived_at IS NULL`;
      await ctx.tx`
        INSERT INTO wms.setting (org_id, scope_kind, scope_id, key, value, created_by, updated_by)
        VALUES (${ctx.orgId}, ${i.scopeKind}, ${scopeId}, ${i.key}, ${ctx.tx.json(parsed.data as never)}, ${ctx.actor.id}, ${ctx.actor.id})
        ON CONFLICT (org_id, scope_kind, scope_id, key)
        DO UPDATE SET value = EXCLUDED.value, archived_at = NULL, updated_by = EXCLUDED.updated_by`;
      forgetConfigCache(ctx.tx); // lo que se resuelva después en esta transacción ve el valor nuevo
      await ctx.audit('setting.set', 'setting', `${i.key}@${i.scopeKind}:${scopeId ?? 'org'}`, before ?? null, { value: parsed.data });
      return { key: i.key, scopeKind: i.scopeKind, scopeId };
    },
  });

  r.command({
    name: 'setting.clear',
    description: m('Quita un ajuste de un nivel para que vuelva a heredar del nivel superior.'),
    input: z.object({ key: z.string(), scopeKind, scopeCode: z.string().optional(), warehouseCode: z.string().optional() }),
    async handler(ctx, i) {
      const scopeId = await scopeIdFor(ctx, i.scopeKind, i.scopeCode, i.warehouseCode);
      const res = await ctx.tx`UPDATE wms.setting SET archived_at = now(), updated_by = ${ctx.actor.id}
        WHERE org_id = ${ctx.orgId} AND scope_kind = ${i.scopeKind} AND scope_id IS NOT DISTINCT FROM ${scopeId}
          AND key = ${i.key} AND archived_at IS NULL RETURNING value`;
      forgetConfigCache(ctx.tx);
      await ctx.audit('setting.clear', 'setting', `${i.key}@${i.scopeKind}:${scopeId ?? 'org'}`, res[0] ?? null, null);
      return { cleared: res.length };
    },
  });

  // Historial de un ajuste y regreso a una versión anterior en un clic.
  // El historial sale de la auditoría (cada cambio guarda el valor de antes y el de después).
  const settingEntity = (key: string, kind: string, scopeId: string | null) => `${key}@${kind}:${scopeId ?? 'org'}`;

  r.command({
    name: 'setting.revert',
    description: m('Regresa un ajuste al valor que tenía antes de un cambio del historial. El regreso también queda auditado.'),
    permission: 'setting.set',
    input: z.object({ key: z.string(), scopeKind, scopeCode: z.string().optional(), warehouseCode: z.string().optional(), auditId: z.coerce.number().int().positive() }),
    async handler(ctx, i) {
      const scopeId = await scopeIdFor(ctx, i.scopeKind, i.scopeCode, i.warehouseCode);
      const [a] = await ctx.tx<{ before: { value?: unknown } | null; action: string }[]>`
        SELECT before, action FROM wms.audit_log WHERE id = ${i.auditId} AND org_id = ${ctx.orgId}
          AND action IN ('setting.set', 'setting.clear') AND entity_id = ${settingEntity(i.key, i.scopeKind, scopeId)}`;
      if (!a) throw missing(t('No encontré ese cambio en el historial de este ajuste.'));
      const previous = a.before?.value;
      if (previous === undefined) {
        // Antes de ese cambio el nivel heredaba: se quita el valor para volver a heredar.
        await ctx.call('setting.clear', { key: i.key, scopeKind: i.scopeKind, scopeCode: i.scopeCode, warehouseCode: i.warehouseCode });
        return { reverted: true, inherits: true };
      }
      await ctx.call('setting.set', { key: i.key, scopeKind: i.scopeKind, scopeCode: i.scopeCode, warehouseCode: i.warehouseCode, value: previous });
      return { reverted: true, value: previous };
    },
  });

  // ---------------- Consultas ----------------
  r.query({
    name: 'view.setting_history',
    description: m('Historial de cambios de un ajuste en un nivel: quién, cuándo, valor anterior y nuevo.'),
    permission: 'view.settings',
    input: z.object({ key: z.string(), scopeKind, scopeCode: z.string().optional(), warehouseCode: z.string().optional() }),
    async handler(ctx, i) {
      const scopeId = await scopeIdFor({ tx: ctx.db, orgId: ctx.orgId }, i.scopeKind, i.scopeCode, i.warehouseCode);
      return ctx.db`SELECT a.id, a.occurred_at, a.action, a.before->'value' AS before, a.after->'value' AS after, u.display_name AS actor
        FROM wms.audit_log a LEFT JOIN wms.app_user u ON u.id = a.actor_id
        WHERE a.org_id = ${ctx.orgId} AND a.action IN ('setting.set', 'setting.clear') AND a.entity_id = ${settingEntity(i.key, i.scopeKind, scopeId)}
        ORDER BY a.id DESC LIMIT 100`;
    },
  });

  r.query({
    name: 'view.settings',
    description: m('Lista los ajustes disponibles con su valor resuelto para un contexto y de qué nivel sale.'),
    input: z.object({ warehouseCode: z.string().optional(), sku: z.string().optional(), locationCode: z.string().optional() }),
    async handler(ctx, i) {
      const warehouse = i.warehouseCode ? await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode) : null;
      const item = i.sku ? await itemByCode(ctx.db, ctx.orgId, i.sku) : null;
      const loc = i.locationCode && warehouse ? await locationByCode(ctx.db, warehouse.id, i.locationCode) : null;
      const out = [];
      for (const def of listSettingDefinitions()) {
        const resolved = await resolveSetting(ctx.db, ctx.orgId, def.key, { warehouseId: warehouse?.id, itemId: item?.id, locationId: loc?.id });
        out.push({ key: def.key, label: def.label, description: def.description, scopes: def.scopes, default: def.default, ...resolved });
      }
      return out;
    },
  });

  r.query({
    name: 'view.warehouses',
    description: m('Almacenes a tu alcance.'),
    input: z.object({ includeArchived: z.boolean().default(false) }),
    async handler(ctx, i) {
      const rows = await ctx.db`
        SELECT id, code, name, timezone, archived_at FROM wms.warehouse
        WHERE org_id = ${ctx.orgId} AND (${i.includeArchived} OR archived_at IS NULL) ORDER BY code`;
      return rows.filter((w) => ctx.actor.scope.allWarehouses || ctx.actor.scope.warehouseIds.includes(w.id as string));
    },
  });

  r.query({
    name: 'view.zones',
    description: m('Zonas de un almacén.'),
    input: z.object({ warehouseCode: code }),
    scope: () => ({}),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return ctx.db`SELECT id, code, name, kind, archived_at FROM wms.zone WHERE warehouse_id = ${w.id} ORDER BY code`;
    },
  });

  r.query({
    name: 'view.locations',
    description: m('Ubicaciones de un almacén con su ocupación, atributos y bloqueos.'),
    input: z.object({
      warehouseCode: code, zoneCode: z.string().optional(), aisle: z.string().optional(), search: z.string().optional(),
      limit: z.number().int().max(1000).default(200), offset: z.number().int().default(0),
    }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return ctx.db`
        SELECT l.id, l.code, l.role, z.code AS zone_code, l.aisle, l.bay, l.level, l.position, l.kind,
               l.pick_sequence, l.putaway_sequence, l.max_units, l.max_weight_kg, l.max_volume_m3,
               l.capacity_uom, l.capacity_uom_qty, l.temperature_class, l.controlled, l.hazmat_approved,
               l.allow_mixed_items, l.allow_mixed_lots, l.allow_mixed_owners, l.allow_mixed_expiry, l.archived_at,
               coalesce(sum(b.qty),0)::float AS units,
               (SELECT array_agg(k.direction || ':' || k.reason_code) FROM wms.location_lock k
                 WHERE k.location_id = l.id AND k.released_at IS NULL) AS locks
        FROM wms.location l JOIN wms.zone z ON z.id = l.zone_id
        LEFT JOIN wms.inventory_balance b ON b.location_id = l.id
        WHERE l.warehouse_id = ${w.id}
          AND (${i.zoneCode ?? null}::text IS NULL OR z.code = ${i.zoneCode ?? null})
          AND (${i.aisle ?? null}::text IS NULL OR l.aisle = ${i.aisle ?? null})
          AND (${i.search ?? null}::text IS NULL OR l.code ILIKE ${'%' + (i.search ?? '') + '%'})
        GROUP BY l.id, z.code ORDER BY l.code LIMIT ${i.limit} OFFSET ${i.offset}`;
    },
  });

  r.query({
    name: 'view.items',
    description: m('Catálogo de artículos.'),
    input: z.object({ search: z.string().optional(), ownerCode: z.string().optional(), limit: z.number().int().max(1000).default(200), offset: z.number().int().default(0) }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT it.id, it.sku, it.description, it.base_uom, it.lot_controlled, it.serial_controlled, it.expiry_controlled,
               it.temperature_class, it.hazard_class, it.controlled, it.catch_weight, it.weight_kg,
               o.code AS owner_code, c.code AS class_code, it.archived_at,
               (SELECT array_agg(barcode) FROM wms.item_barcode b WHERE b.item_id = it.id) AS barcodes
        FROM wms.item it JOIN wms.owner o ON o.id = it.owner_id LEFT JOIN wms.item_class c ON c.id = it.item_class_id
        WHERE it.org_id = ${ctx.orgId}
          AND (${i.ownerCode ?? null}::text IS NULL OR o.code = ${i.ownerCode ?? null})
          AND (${i.search ?? null}::text IS NULL OR it.sku ILIKE ${'%' + (i.search ?? '') + '%'} OR it.description ILIKE ${'%' + (i.search ?? '') + '%'})
        ORDER BY it.sku LIMIT ${i.limit} OFFSET ${i.offset}`;
    },
  });

  r.query({
    name: 'view.owners',
    description: m('Dueños de inventario.'),
    input: z.object({}),
    async handler(ctx) {
      return ctx.db`SELECT id, code, name, archived_at FROM wms.owner WHERE org_id = ${ctx.orgId} ORDER BY code`;
    },
  });

  r.query({
    name: 'view.partners',
    description: m('Proveedores, clientes y transportistas.'),
    input: z.object({ kind: z.enum(['supplier', 'customer', 'carrier']).optional() }),
    async handler(ctx, i) {
      return ctx.db`SELECT id, kind, code, name, contact FROM wms.partner WHERE org_id = ${ctx.orgId}
                    AND (${i.kind ?? null}::text IS NULL OR kind = ${i.kind ?? null}) ORDER BY kind, code`;
    },
  });

  r.query({
    name: 'view.item_classes',
    description: m('Clases de artículo con su clase padre.'),
    input: z.object({}),
    async handler(ctx) {
      return ctx.db`SELECT c.id, c.code, c.name, p.code AS parent_code FROM wms.item_class c
                    LEFT JOIN wms.item_class p ON p.id = c.parent_id WHERE c.org_id = ${ctx.orgId} ORDER BY c.code`;
    },
  });

  // Bloqueos, slots fijos, peligrosos, empaques y consultas de la pantalla de Ubicaciones.
  registerLocations(r);
}
