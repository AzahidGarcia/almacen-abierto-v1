// Administración sin programar: campos personalizados y roles editables.
//
// - Campos personalizados: el administrador define qué datos extra lleva cada
//   entidad (artículo, ubicación, pedido...) y de qué tipo. Los comandos de
//   alta y edición los validan (core/custom-fields.ts); aquí están la
//   definición, la captura suelta (custom_field.set_values) y las consultas.
// - Roles: catálogo de permisos agrupado por proceso, generado del registro
//   de comandos (así un comando nuevo aparece solo, con su descripción),
//   copia de roles, usuarios por rol y archivado sin dejar a la organización
//   sin administrador.
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { conflict, forbidden, invalid, notFound } from '../core/errors.js';
import {
  CUSTOM_ENTITIES, CUSTOM_TYPES, coerceCustomValue, customEntitySchema, entityRefSchema, getCustomValues, loadFieldDefs,
  resolveEntity, saveCustomFields,
} from '../core/custom-fields.js';
import { assertOrgKeepsAdmin } from './security.js';

const fieldCode = z.string().trim().regex(/^[a-z][a-z0-9_]{0,39}$/, 'Usa minúsculas, números y guion bajo; empieza con letra (máx. 40).');

/**
 * Grupos de permisos por proceso del almacén. Cada permiso cae en el grupo
 * cuyo prefijo coincide con el inicio de su nombre (pick.confirm → "pick").
 * Lo que no esté aquí cae en "Otros" con su prefijo: nunca se pierde.
 */
export const PROCESS_GROUPS: { key: string; label: string; prefixes: string[] }[] = [
  { key: 'entradas', label: 'Entradas: citas, recepción, calidad y acomodo', prefixes: ['asn', 'receipt', 'putaway', 'crossdock', 'inbound', 'qc', 'inspection'] },
  { key: 'inventario', label: 'Inventario: movimientos, lotes, retenciones, conteos y reabasto', prefixes: ['inventory', 'movement', 'lot', 'count', 'replenish', 'transfer', 'hold', 'lpn', 'adjust_reason'] },
  { key: 'tareas', label: 'Tareas de piso', prefixes: ['task'] },
  { key: 'salidas', label: 'Salidas: pedidos, olas, surtido, empaque y embarque', prefixes: ['order', 'wave', 'pick', 'pack', 'shipment', 'carton_type', 'substitute', 'customer_policy', 'printer', 'label'] },
  { key: 'carga', label: 'Carga de camión', prefixes: ['load'] },
  { key: 'patio', label: 'Patio y andenes', prefixes: ['yard', 'dock', 'appointment'] },
  { key: 'devoluciones', label: 'Devoluciones, VAS y kits', prefixes: ['return', 'rma', 'rtv', 'kit', 'vas', 'disposal', 'work_order'] },
  { key: 'labor', label: 'Labor (tiempos y productividad)', prefixes: ['labor'] },
  { key: 'catalogos', label: 'Catálogos: almacenes, ubicaciones, artículos, dueños y socios', prefixes: ['warehouse', 'zone', 'location', 'location_type', 'item', 'item_class', 'owner', 'partner', 'uom', 'hazard', 'slot'] },
  { key: 'administracion', label: 'Administración y seguridad', prefixes: ['user', 'role', 'apikey', 'approval', 'security_alert', 'setting', 'audit', 'custom_field', 'me', 'ui', 'theme'] },
  { key: 'datos', label: 'Integraciones y migración', prefixes: ['import', 'integration', 'webhook', 'mapping', 'edi'] },
  { key: 'analisis', label: 'Reportes, cobro 3PL e IA', prefixes: ['report', 'billing', 'ai', 'analytics'] },
  { key: 'consultas', label: 'Consultas (solo lectura)', prefixes: ['view'] },
];

function groupFor(name: string): { key: string; label: string; prefix: string } {
  const prefix = name.split('.')[0] ?? name;
  const g = PROCESS_GROUPS.find((x) => x.prefixes.includes(prefix));
  return g ? { key: g.key, label: g.label, prefix } : { key: `otros_${prefix}`, label: `Otros (${prefix})`, prefix };
}

export function registerAdmin(r: Registry) {
  // ------------------------------------------------------------------
  // Campos personalizados
  // ------------------------------------------------------------------
  r.command({
    name: 'custom_field.define',
    description: 'Crea o cambia un campo personalizado de una entidad (artículo, ubicación, pedido...): tipo, si es obligatorio y valores permitidos.',
    input: z.object({
      entity: customEntitySchema,
      code: fieldCode,
      label: z.string().trim().min(1).max(80),
      dataType: z.enum(CUSTOM_TYPES),
      required: z.coerce.boolean().default(false),
      options: z.array(z.string().trim().min(1).max(80)).max(200).default([]),
      minValue: z.coerce.number().optional(),
      maxValue: z.coerce.number().optional(),
      maxLength: z.coerce.number().int().min(1).max(2000).optional(),
      help: z.string().trim().max(300).optional(),
      sortOrder: z.coerce.number().int().default(0),
    }),
    async handler(ctx, i) {
      if (i.dataType === 'list' && !i.options.length) throw invalid('Un campo de tipo lista necesita sus valores permitidos (options).');
      if (i.dataType !== 'list' && i.options.length) throw invalid('Solo los campos de tipo lista llevan valores permitidos.');
      if (new Set(i.options.map((o) => o.toLowerCase())).size !== i.options.length) throw invalid('Hay valores repetidos en la lista.');
      if (i.minValue !== undefined && i.maxValue !== undefined && i.minValue > i.maxValue) throw invalid('El mínimo no puede ser mayor que el máximo.');
      const [before] = await ctx.tx<{ id: string; data_type: string; label: string; required: boolean; options: string[]; archived_at: Date | null }[]>`
        SELECT id, data_type, label, required, options, archived_at FROM wms.custom_field WHERE org_id = ${ctx.orgId} AND entity = ${i.entity} AND code = ${i.code}`;
      if (before) {
        // Cambiar el tipo dejaría valores guardados que ya no cumplen: mejor crear otro campo.
        const [used] = await ctx.tx<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.custom_field_value WHERE field_id = ${before.id} AND value <> 'null'::jsonb`;
        if (before.data_type !== i.dataType && (used?.n ?? 0) > 0) {
          throw conflict(`El campo ${i.code} ya tiene ${used!.n} valores de tipo ${before.data_type}: no se puede cambiar a ${i.dataType}. Crea un campo nuevo y archiva este.`);
        }
        // Quitar un valor de la lista que ya se usa también rompería datos guardados.
        if (i.dataType === 'list') {
          const removed = before.options.filter((o) => !i.options.includes(o));
          if (removed.length) {
            const [inUse] = await ctx.tx<{ n: number }[]>`
              SELECT count(*)::int AS n FROM wms.custom_field_value WHERE field_id = ${before.id} AND value #>> '{}' = ANY(${removed})`;
            if ((inUse?.n ?? 0) > 0) throw conflict(`Hay ${inUse!.n} registros con ${removed.join(', ')}: cámbialos antes de quitar esos valores de la lista.`);
          }
        }
      }
      const [f] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.custom_field (org_id, entity, code, label, data_type, required, options, min_value, max_value, max_length, help, sort_order, created_by, updated_by)
        VALUES (${ctx.orgId}, ${i.entity}, ${i.code}, ${i.label}, ${i.dataType}, ${i.required}, ${i.options}, ${i.minValue ?? null}, ${i.maxValue ?? null},
                ${i.maxLength ?? null}, ${i.help ?? null}, ${i.sortOrder}, ${ctx.actor.id}, ${ctx.actor.id})
        ON CONFLICT (org_id, entity, code) DO UPDATE SET label = EXCLUDED.label, data_type = EXCLUDED.data_type, required = EXCLUDED.required,
          options = EXCLUDED.options, min_value = EXCLUDED.min_value, max_value = EXCLUDED.max_value, max_length = EXCLUDED.max_length,
          help = EXCLUDED.help, sort_order = EXCLUDED.sort_order, archived_at = NULL, updated_by = EXCLUDED.updated_by
        RETURNING id`;
      await ctx.audit('custom_field.define', 'custom_field', f!.id, before ?? null, i);
      // Aviso útil: un obligatorio nuevo no se exige a lo que ya existe, solo a lo que se cree desde hoy.
      const note = i.required && !before?.required ? 'Es obligatorio para lo que se cree desde ahora; lo que ya existe no se toca hasta que se edite ese campo.' : undefined;
      return { id: f!.id, entity: i.entity, code: i.code, note };
    },
  });

  r.command({
    name: 'custom_field.archive',
    description: 'Archiva un campo personalizado: deja de pedirse y de mostrarse. Sus valores se conservan y vuelve si se define otra vez.',
    input: z.object({ entity: customEntitySchema, code: fieldCode, reason: z.string().trim().min(3) }),
    async handler(ctx, i) {
      const res = await ctx.tx<{ id: string }[]>`
        UPDATE wms.custom_field SET archived_at = now(), updated_by = ${ctx.actor.id}
        WHERE org_id = ${ctx.orgId} AND entity = ${i.entity} AND code = ${i.code} AND archived_at IS NULL RETURNING id`;
      if (!res.length) throw notFound(`un campo activo "${i.code}" de ${CUSTOM_ENTITIES[i.entity].toLowerCase()}`);
      await ctx.audit('custom_field.archive', 'custom_field', res[0]!.id, null, i);
      return { archived: true };
    },
  });

  r.command({
    name: 'custom_field.set_values',
    description: 'Captura o corrige campos personalizados de un registro existente (por ejemplo un LPN o una línea de pedido). Un valor vacío lo quita, salvo si es obligatorio.',
    input: z.object({ entity: customEntitySchema, ref: entityRefSchema, values: z.record(z.string(), z.unknown()) }),
    async scope(i, ctx) {
      const t = await resolveEntity(ctx.tx, ctx.orgId, i.entity, i.ref);
      return { warehouseId: t.warehouseId, ownerId: t.ownerId };
    },
    async handler(ctx, i) {
      if (!Object.keys(i.values).length) throw invalid('No mandaste ningún valor.');
      const t = await resolveEntity(ctx.tx, ctx.orgId, i.entity, i.ref);
      const saved = await saveCustomFields(ctx, i.entity, t.id, i.values, { creating: false });
      return { entity: i.entity, id: t.id, label: t.label, saved };
    },
  });

  r.query({
    name: 'view.custom_fields',
    description: 'Campos personalizados definidos, por entidad, con cuántos registros tienen valor.',
    input: z.object({ entity: customEntitySchema.optional(), includeArchived: z.boolean().default(false) }),
    async handler(ctx, i) {
      const rows = await ctx.db`
        SELECT f.id, f.entity, f.code, f.label, f.data_type, f.required, f.options, f.min_value::float, f.max_value::float,
               f.max_length, f.help, f.sort_order, f.archived_at,
               (SELECT count(*)::int FROM wms.custom_field_value v WHERE v.field_id = f.id AND v.value <> 'null'::jsonb) AS values_count
        FROM wms.custom_field f
        WHERE f.org_id = ${ctx.orgId} AND (${i.entity ?? null}::text IS NULL OR f.entity = ${i.entity ?? null})
          AND (${i.includeArchived} OR f.archived_at IS NULL)
        ORDER BY f.entity, f.sort_order, f.code`;
      return { entities: Object.entries(CUSTOM_ENTITIES).map(([key, label]) => ({ key, label })), types: CUSTOM_TYPES, fields: rows };
    },
  });

  r.query({
    name: 'view.custom_values',
    description: 'Valores de los campos personalizados de un registro.',
    permission: 'view.custom_fields',
    input: z.object({ entity: customEntitySchema, ref: entityRefSchema }),
    async handler(ctx, i) {
      // Si el registro es de un dueño fuera del alcance, la base lo oculta y aquí no se encuentra.
      const t = await resolveEntity(ctx.db, ctx.orgId, i.entity, i.ref);
      return { entity: i.entity, id: t.id, label: t.label, values: await getCustomValues(ctx.db, ctx.orgId, i.entity, t.id) };
    },
  });

  r.query({
    name: 'view.custom_field_check',
    description: 'Prueba un valor contra la definición de un campo sin guardar nada (para la pantalla y la plantilla de migración).',
    permission: 'view.custom_fields',
    input: z.object({ entity: customEntitySchema, code: fieldCode, value: z.unknown() }),
    async handler(ctx, i) {
      const def = (await loadFieldDefs(ctx.db, ctx.orgId, i.entity)).find((d) => d.code === i.code);
      if (!def) throw notFound(`el campo "${i.code}"`);
      try {
        return { ok: true, value: coerceCustomValue(def, i.value) };
      } catch (e) {
        return { ok: false, message: (e as Error).message };
      }
    },
  });

  // ------------------------------------------------------------------
  // Roles
  // ------------------------------------------------------------------
  r.query({
    name: 'view.permission_catalog',
    description: 'Todos los permisos (comandos y consultas) agrupados por proceso, con su descripción, para armar roles.',
    permission: 'view.roles',
    input: z.object({}),
    async handler() {
      const d = r.describe();
      const entries = [
        ...d.commands.map((c) => ({ permission: c.permission, kind: 'command' as const, description: c.description, destructive: c.destructive, approval: c.approval })),
        ...d.queries.map((q) => ({ permission: q.permission, kind: 'query' as const, description: q.description, destructive: false, approval: false })),
      ];
      // Un mismo permiso puede cubrir varios comandos (p. ej. setting.set y setting.revert): se muestra una vez.
      const seen = new Map<string, (typeof entries)[number]>();
      for (const e of entries) if (!seen.has(e.permission)) seen.set(e.permission, e);
      const groups = new Map<string, { key: string; label: string; prefixes: Set<string>; permissions: (typeof entries)[number][] }>();
      for (const e of [...seen.values()].sort((a, b) => a.permission.localeCompare(b.permission))) {
        const g = groupFor(e.permission);
        const bucket = groups.get(g.key) ?? { key: g.key, label: g.label, prefixes: new Set<string>(), permissions: [] };
        bucket.prefixes.add(g.prefix);
        bucket.permissions.push(e);
        groups.set(g.key, bucket);
      }
      const order = PROCESS_GROUPS.map((g) => g.key);
      return [...groups.values()]
        .sort((a, b) => (order.indexOf(a.key) === -1 ? 99 : order.indexOf(a.key)) - (order.indexOf(b.key) === -1 ? 99 : order.indexOf(b.key)))
        .map((g) => ({ key: g.key, label: g.label, wildcards: [...g.prefixes].sort().map((p) => `${p}.*`), permissions: g.permissions }));
    },
  });

  r.query({
    name: 'view.role_users',
    description: 'Usuarios que tienen un rol.',
    permission: 'view.roles',
    input: z.object({ code: z.string() }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT u.username, u.display_name, u.mfa_enabled, u.frozen_at, u.created_at
        FROM wms.user_role ur JOIN wms.role r ON r.id = ur.role_id JOIN wms.app_user u ON u.id = ur.user_id
        WHERE r.org_id = ${ctx.orgId} AND r.code = ${i.code} AND ur.revoked_at IS NULL AND u.archived_at IS NULL
        ORDER BY u.username`;
    },
  });

  r.command({
    name: 'role.copy',
    description: 'Crea un rol nuevo copiando los permisos de otro, para ajustarlo después (por ejemplo "Supervisión de turno noche").',
    permission: 'role.upsert',
    input: z.object({ fromCode: z.string(), code: z.string().regex(/^[a-z0-9_-]+$/), name: z.string().trim().min(1).max(80) }),
    async handler(ctx, i) {
      const [src] = await ctx.tx<{ permissions: string[]; description: string | null }[]>`
        SELECT permissions, description FROM wms.role WHERE org_id = ${ctx.orgId} AND code = ${i.fromCode}`;
      if (!src) throw notFound(`el rol "${i.fromCode}"`);
      const [exists] = await ctx.tx`SELECT 1 FROM wms.role WHERE org_id = ${ctx.orgId} AND code = ${i.code}`;
      if (exists) throw conflict(`Ya existe un rol con el código ${i.code}.`);
      return ctx.call('role.upsert', { code: i.code, name: i.name, permissions: src.permissions, description: src.description ?? undefined });
    },
  });

  r.command({
    name: 'role.archive',
    description: 'Archiva un rol que ya nadie usa. No se puede si todavía tiene usuarios.',
    permission: 'role.upsert',
    destructive: true,
    input: z.object({ code: z.string(), reason: z.string().trim().min(3) }),
    async handler(ctx, i) {
      const [role] = await ctx.tx<{ id: string; permissions: string[]; archived_at: Date | null }[]>`
        SELECT id, permissions, archived_at FROM wms.role WHERE org_id = ${ctx.orgId} AND code = ${i.code} FOR UPDATE`;
      if (!role) throw notFound(`el rol "${i.code}"`);
      if (role.archived_at) throw conflict('El rol ya está archivado.');
      if (role.permissions.includes('*') && !ctx.actor.permissions.includes('*')) throw forbidden('Solo un administrador puede archivar un rol de administración.');
      const users = await ctx.tx<{ username: string }[]>`
        SELECT u.username FROM wms.user_role ur JOIN wms.app_user u ON u.id = ur.user_id
        WHERE ur.role_id = ${role.id} AND ur.revoked_at IS NULL AND u.archived_at IS NULL ORDER BY u.username LIMIT 20`;
      if (users.length) throw conflict(`El rol todavía lo tienen: ${users.map((u) => u.username).join(', ')}. Cámbiales el rol primero.`);
      await ctx.tx`UPDATE wms.role SET archived_at = now() WHERE id = ${role.id}`;
      await assertOrgKeepsAdmin(ctx);
      await ctx.audit('role.archive', 'role', role.id, null, i);
      return { archived: true };
    },
  });
}
