// Vistas personalizadas de las tablas de la app web.
//
// Cada persona puede guardar, por tabla, qué columnas ve y en qué orden, sus
// filtros, la búsqueda y el orden, con un nombre. Administración puede fijar
// vistas por rol y marcar una como predeterminada del rol; la persona puede
// sobreescribirla para sí con su propia predeterminada.
//
// Qué vista se abre al entrar a una tabla:
//   1. la predeterminada de la persona, si tiene;
//   2. si no, la predeterminada de alguno de sus roles (el primero por código);
//   3. si no, la tabla como viene.
//
// Nada se borra: view_pref.archive la archiva. La tabla es wms.view_pref
// (migración 180) con aislamiento por organización.
import { z } from 'zod';
import { hasPermission } from '../core/authz.js';
import { conflict, forbidden, invalid, missing } from '../core/errors.js';
import type { Registry } from '../core/registry.js';
import type { Actor } from '../core/types.js';
import { m, t } from '../idiomas/index.js';

/** Permiso para fijar vistas por rol (administración lo tiene con '*'). */
export const ROLE_VIEW_PERMISSION = 'view_pref.role_default';
/** Máximo de vistas guardadas por persona (o rol) en una misma tabla. */
const MAX_VIEWS_PER_TABLE = 30;

// Nombre de columna tal como lo usa la tabla (sku, from_location, fuente…).
const column = z.string().regex(/^[\p{L}\p{N}_ .-]{1,64}$/u, m('Nombre de columna inválido.'));

/** Lo que guarda una vista. Todo es opcional: lo que no se guarda queda como viene la tabla. */
export const viewConfig = z.object({
  /** Orden de las columnas. Las columnas nuevas que no estén aquí se agregan al final. */
  order: z.array(column).max(80).default([]),
  /** Columnas ocultas. */
  hidden: z.array(column).max(80).default([]),
  /** Filtro por columna: texto que debe contener. */
  filters: z.record(column, z.string().max(100)).default({}).refine((f) => Object.keys(f).length <= 20, m('Máximo 20 filtros.')),
  /** Búsqueda general en todas las columnas. */
  search: z.string().max(100).default(''),
  /** Orden de las filas: columna y dirección (1 ascendente, -1 descendente). */
  sort: z.object({ col: column, dir: z.union([z.literal(1), z.literal(-1)]) }).nullable().default(null),
}).strict();
export type ViewConfig = z.infer<typeof viewConfig>;

const viewKey = z.string().regex(/^[a-z0-9][a-z0-9_.:-]{0,79}$/, m('La llave de la tabla solo lleva minúsculas, números y _ . : -'));

interface ViewRow {
  id: string;
  view_key: string;
  user_id: string | null;
  role_id: string | null;
  role_code: string | null;
  role_name: string | null;
  name: string;
  is_default: boolean;
  config: ViewConfig;
  archived_at: Date | null;
}

/** Las vistas guardan preferencias de una persona: una llave de API no tiene. */
function personOf(actor: Actor): string {
  if (actor.kind !== 'user' || !actor.id) throw forbidden(t('Las vistas se guardan por persona: entra con tu usuario.'));
  return actor.id;
}

/** ¿Puede esta persona cambiar o archivar esa vista? */
function assertCanEdit(actor: Actor, row: Pick<ViewRow, 'user_id' | 'role_id'>) {
  if (row.user_id && row.user_id !== actor.id) throw forbidden(t('Esa vista es de otra persona.'));
  if (row.role_id && !hasPermission(actor.permissions, ROLE_VIEW_PERMISSION)) {
    throw forbidden(t('Las vistas de un rol solo las cambia administración. Guárdala con tu nombre para tener tu versión.'));
  }
}

export function registerViewPrefs(r: Registry) {
  r.query({
    name: 'view.view_prefs',
    description:
      m('Tus vistas guardadas de las tablas de la app (columnas, filtros, orden) y las de tus roles, con cuál se abre por defecto en cada tabla.'),
    permission: 'me.view',
    input: z.object({ viewKey: viewKey.optional() }),
    async handler(ctx, i) {
      const me = ctx.actor.kind === 'user' ? ctx.actor.id : null;
      // Administración ve las vistas de todos los roles para poder ordenarlas.
      const allRoles = hasPermission(ctx.actor.permissions, ROLE_VIEW_PERMISSION);
      const rows = await ctx.db<ViewRow[]>`
        SELECT v.id, v.view_key, v.user_id, v.role_id, r.code AS role_code, r.name AS role_name,
               v.name, v.is_default, v.config, v.archived_at
        FROM wms.view_pref v LEFT JOIN wms.role r ON r.id = v.role_id
        WHERE v.org_id = ${ctx.orgId} AND v.archived_at IS NULL
          AND (${i.viewKey ?? null}::text IS NULL OR v.view_key = ${i.viewKey ?? null})
          AND (
            v.user_id = ${me}
            OR (v.role_id IS NOT NULL AND (${allRoles} OR v.role_id IN (
              SELECT ur.role_id FROM wms.user_role ur WHERE ur.user_id = ${me} AND ur.revoked_at IS NULL)))
          )
        ORDER BY v.view_key, (v.user_id IS NULL), r.code NULLS FIRST, lower(v.name)`;
      // Roles de la persona, para saber qué predeterminada de rol le toca.
      const myRoles = me ? (await ctx.db<{ role_id: string }[]>`
        SELECT ur.role_id FROM wms.user_role ur JOIN wms.role r ON r.id = ur.role_id
        WHERE ur.user_id = ${me} AND ur.revoked_at IS NULL ORDER BY r.code`).map((x) => x.role_id) : [];
      const defaults: Record<string, string> = {};
      for (const v of rows) {
        if (!v.is_default) continue;
        if (v.user_id) defaults[v.view_key] = v.id; // la propia siempre gana
      }
      for (const roleId of myRoles) {
        for (const v of rows) {
          if (v.is_default && v.role_id === roleId && !defaults[v.view_key]) defaults[v.view_key] = v.id;
        }
      }
      return {
        views: rows.map((v) => ({
          id: v.id, viewKey: v.view_key, name: v.name, isDefault: v.is_default, config: v.config,
          scope: v.user_id ? 'user' as const : 'role' as const, roleCode: v.role_code, roleName: v.role_name,
          canEdit: v.user_id ? v.user_id === me : allRoles,
        })),
        defaults,
      };
    },
  });

  r.command({
    name: 'view_pref.save',
    description:
      m('Guarda (o actualiza) una vista de una tabla: columnas visibles y su orden, filtros, búsqueda y orden, con nombre. Con roleCode la guarda para un rol (solo administración); con isDefault queda como la que se abre al entrar.'),
    permission: 'me.view_pref',
    input: z.object({
      id: z.string().uuid().optional(),
      viewKey,
      name: z.string().trim().min(1).max(60),
      config: viewConfig,
      isDefault: z.boolean().default(false),
      roleCode: z.string().trim().min(1).max(40).optional(),
    }),
    async handler(ctx, i) {
      const me = personOf(ctx.actor);
      let owner: { userId: string | null; roleId: string | null } = { userId: me, roleId: null };
      if (i.roleCode) {
        if (!hasPermission(ctx.actor.permissions, ROLE_VIEW_PERMISSION)) {
          throw forbidden(t('Solo administración fija vistas por rol.'), { permission: ROLE_VIEW_PERMISSION });
        }
        const [role] = await ctx.tx<{ id: string }[]>`
          SELECT id FROM wms.role WHERE org_id = ${ctx.orgId} AND code = ${i.roleCode} AND archived_at IS NULL`;
        if (!role) throw missing(t('No encontré el rol "{roleCode}".', { roleCode: i.roleCode }));
        owner = { userId: null, roleId: role.id };
      }

      let before: ViewRow | undefined;
      if (i.id) {
        [before] = await ctx.tx<ViewRow[]>`
          SELECT id, view_key, user_id, role_id, NULL AS role_code, NULL AS role_name, name, is_default, config, archived_at
          FROM wms.view_pref WHERE id = ${i.id} AND org_id = ${ctx.orgId} FOR UPDATE`;
        if (!before || before.archived_at) throw missing(t('No encontré la vista.'));
        assertCanEdit(ctx.actor, before);
        if (before.view_key !== i.viewKey) throw invalid(t('Una vista no se puede pasar a otra tabla: guárdala como nueva.'));
        // Una vista no cambia de dueño: la de un rol sigue siendo del rol.
        owner = { userId: before.user_id, roleId: before.role_id };
        if (i.roleCode && before.user_id) throw invalid(t('Esa vista es personal: guárdala como nueva para el rol.'));
      }

      // Nombre repetido del mismo dueño en la misma tabla: mensaje claro antes de que lo rechace la base.
      const [dup] = await ctx.tx<{ id: string }[]>`
        SELECT id FROM wms.view_pref
        WHERE org_id = ${ctx.orgId} AND view_key = ${i.viewKey} AND archived_at IS NULL AND lower(name) = lower(${i.name})
          AND user_id IS NOT DISTINCT FROM ${owner.userId} AND role_id IS NOT DISTINCT FROM ${owner.roleId}
          AND id <> ${i.id ?? '00000000-0000-0000-0000-000000000000'}`;
      if (dup) throw conflict(t('Ya hay una vista "{name}" en esta tabla. Usa otro nombre o cambia la que ya existe.', { name: i.name }));

      if (!i.id) {
        const [{ n } = { n: 0 }] = await ctx.tx<{ n: number }[]>`
          SELECT count(*)::int AS n FROM wms.view_pref
          WHERE org_id = ${ctx.orgId} AND view_key = ${i.viewKey} AND archived_at IS NULL
            AND user_id IS NOT DISTINCT FROM ${owner.userId} AND role_id IS NOT DISTINCT FROM ${owner.roleId}`;
        if (n >= MAX_VIEWS_PER_TABLE) throw invalid(t('Máximo {max} vistas por tabla. Archiva alguna que ya no uses.', { max: MAX_VIEWS_PER_TABLE }));
      }

      // Solo una predeterminada por dueño y tabla: la anterior deja de serlo.
      if (i.isDefault) {
        await ctx.tx`
          UPDATE wms.view_pref SET is_default = false, updated_by = ${me}
          WHERE org_id = ${ctx.orgId} AND view_key = ${i.viewKey} AND is_default AND archived_at IS NULL
            AND user_id IS NOT DISTINCT FROM ${owner.userId} AND role_id IS NOT DISTINCT FROM ${owner.roleId}
            AND id <> ${i.id ?? '00000000-0000-0000-0000-000000000000'}`;
      }

      let id = i.id;
      if (id) {
        await ctx.tx`
          UPDATE wms.view_pref SET name = ${i.name}, config = ${ctx.tx.json(i.config as never)}, is_default = ${i.isDefault}, updated_by = ${me}
          WHERE id = ${id}`;
      } else {
        const [row] = await ctx.tx<{ id: string }[]>`
          INSERT INTO wms.view_pref (org_id, view_key, user_id, role_id, name, is_default, config, created_by, updated_by)
          VALUES (${ctx.orgId}, ${i.viewKey}, ${owner.userId}, ${owner.roleId}, ${i.name}, ${i.isDefault},
                  ${ctx.tx.json(i.config as never)}, ${me}, ${me})
          RETURNING id`;
        id = row!.id;
      }
      await ctx.audit('view_pref.save', 'view_pref', id, before ?? null, { ...i, id });
      return { id, scope: owner.roleId ? 'role' : 'user', isDefault: i.isDefault };
    },
  });

  r.command({
    name: 'view_pref.archive',
    description: m('Archiva una vista guardada (deja de aparecer; no se borra). Las de un rol solo las archiva administración.'),
    permission: 'me.view_pref',
    input: z.object({ id: z.string().uuid() }),
    async handler(ctx, i) {
      const me = personOf(ctx.actor);
      const [row] = await ctx.tx<Pick<ViewRow, 'user_id' | 'role_id' | 'archived_at' | 'name' | 'view_key'>[]>`
        SELECT user_id, role_id, archived_at, name, view_key FROM wms.view_pref WHERE id = ${i.id} AND org_id = ${ctx.orgId} FOR UPDATE`;
      if (!row || row.archived_at) throw missing(t('No encontré la vista.'));
      assertCanEdit(ctx.actor, row);
      await ctx.tx`UPDATE wms.view_pref SET archived_at = now(), is_default = false, updated_by = ${me} WHERE id = ${i.id}`;
      await ctx.audit('view_pref.archive', 'view_pref', i.id, row, null);
      return { archived: true };
    },
  });
}
