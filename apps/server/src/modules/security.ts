// Módulo de seguridad: usuarios, roles, alcance, llaves de API,
// aprobaciones de dos personas y alertas.
//
// registerSecurity lo llama modules/index.ts. DEFAULT_ROLES son los roles de
// fábrica y bootstrapOrganization crea una organización con su primer
// administrador (lo usan el CLI org:create, la instalación en http/app.ts,
// las semillas y el bench).
import { z } from 'zod';
import type { Sql } from '../db/client.js';
import type { CommandBus } from '../core/bus.js';
import type { Registry } from '../core/registry.js';
import { conflict, forbidden, invalid, missing } from '../core/errors.js';
import { loadApiKeyActor, loadUserActor } from '../security/actors.js';
import { hashPassword, newTotpSecret, randomToken, sha256, totpStep, totpUri } from '../security/crypto.js';
import { ownerByCode, warehouseByCode } from './lookup.js';
import type { Actor } from '../core/types.js';
import { detectAnomalies, securityActivity } from '../core/anomalias.js';
import { registerPeriodic } from '../worker.js';
import { m, t } from '../idiomas/index.js';
import { idiomaDeCuenta, idiomaPlataforma } from './idioma.js';

/** Roles base que trae cada organización nueva. Se pueden editar. */
export const DEFAULT_ROLES: { code: string; name: string; permissions: string[] }[] = [
  { code: 'admin', name: m('Administración'), permissions: ['*'] },
  {
    code: 'supervisor', name: m('Supervisión'),
    permissions: [
      'me.*', 'view.*', 'asn.*', 'receipt.*', 'putaway.*', 'inventory.*', 'movement.*', 'lot.*', 'count.*',
      'order.*', 'wave.*', 'pick.*', 'pack.*', 'shipment.*', 'return.*', 'task.*', 'approval.decide',
      'dock.*', 'crossdock.*', 'load.*', 'replenish.*', 'import.*', 'report.*', 'integration.reprocess', 'billing.run', 'ai.ask', 'ai.propose',
      'yard.*', 'labor.*',
      'rma.*', 'rtv.*', 'kit.*', 'vas.*', 'disposal.*',
      'lpn.*', 'pallet.*',
      'safety_exception.*', // excepciones a normas de seguridad de ubicación, con motivo (modules/location-safety.ts)
      'custom_field.set_values', // captura de campos personalizados (definirlos es de administración)
      'device.view', 'device.resolve', // ver equipos externos y atender sus excepciones (registrarlos es de administración)
    ],
  },
  {
    code: 'operator', name: m('Operación de piso'),
    permissions: [
      'me.*', 'view.inventory', 'view.items', 'view.locations', 'view.tasks', 'view.my_tasks', 'view.receipts', 'view.asns',
      'view.orders', 'view.order', 'view.label', 'view.warehouses', 'view.lookup', 'view.packing_list',
      'receipt.receive_line', 'receipt.open', 'receipt.close', 'putaway.confirm', 'putaway.suggest', 'inventory.move', 'movement.correct',
      'pick.confirm', 'pick.short', 'pick.substitute', 'pick.location_empty', 'pick.damaged', 'pick.from_alternate', 'pick.undo',
      'pack.*', 'count.submit', 'replenish.confirm', 'replenish.short', 'task.claim', 'task.release', 'return.receive',
      'inventory.transfer_receipt_start', 'inventory.transfer_receive',
      'load.start', 'load.scan', 'load.unload_container', 'view.loads', 'view.load', 'view.load_documents',
      'labor.indirect_start', 'labor.indirect_stop',
      // Devoluciones, kits y VAS en piso (la destrucción y la RTV completa son de supervisión).
      'rma.receive_open', 'rma.receive_line', 'rma.receive_close', 'rma.inspect', 'view.rmas', 'view.rma', 'view.return_pending',
      'rtv.pick', 'view.rtvs', 'kit.stage', 'kit.unstage', 'kit.build', 'kit.unbuild', 'view.work_orders', 'view.work_order',
      'vas.task_start', 'vas.task_complete', 'view.vas_tasks',
      // Contenedores: armar, anidar, mover, cerrar y desarmar tarimas y cajas (modules/containers.ts).
      'lpn.create', 'lpn.nest', 'lpn.unnest', 'lpn.move', 'lpn.build', 'lpn.close', 'lpn.reopen', 'lpn.dismantle', 'lpn.empty', 'lpn.print',
      'view.lpn', 'view.lpns', 'view.lpn_label', 'view.pallet_pattern',
      // Equipos externos: peso de la báscula de su mesa (lo que mandan a su pistola entra por me.*).
      'view.station_weight',
    ],
  },
  {
    // Caseta y patiero: entradas, salidas y movimientos de remolques en el patio.
    code: 'yard', name: m('Patio (caseta y patiero)'),
    permissions: [
      'me.*', 'view.yard', 'view.yard_equipment', 'view.yard_moves', 'view.yard_alerts', 'view.yard_history', 'view.dock_schedule',
      'yard.check_in', 'yard.check_out', 'yard.move_claim', 'yard.move_confirm', 'yard.seal_record', 'yard.correct_location',
      'labor.indirect_start', 'labor.indirect_stop',
    ],
  },
  { code: 'auditor', name: m('Auditoría (solo lectura)'), permissions: ['me.*', 'view.*', 'audit.verify', 'report.*', 'ai.ask'] },
  // Soporte técnico: errores agrupados y códigos de rastreo (pantalla Errores, view.errors, view.trace).
  { code: 'support', name: m('Soporte técnico'), permissions: ['me.*', 'support.*', 'view.audit', 'view.warehouses'] },
  {
    // Para cuentas de sistemas externos: solo lo que un conector suele necesitar.
    // A cada llave de API se le pueden quitar aún más permisos al crearla.
    code: 'integration', name: m('Integración (sistemas externos)'),
    permissions: ['order.create', 'order.cancel', 'asn.create', 'asn.cancel', 'item.create', 'view.inventory', 'view.orders', 'view.order', 'view.asns', 'view.warehouses'],
  },
];

/**
 * Crea una organización desde cero con su dueño por defecto, roles base y
 * el primer usuario administrador. No pasa por el bus porque todavía no
 * existe nadie que ejecute; queda registrado en auditoría igualmente.
 */
export async function bootstrapOrganization(sql: Sql, input: {
  orgCode: string; orgName: string; adminUsername: string; adminPassword: string; adminName: string;
  ownerCode?: string; ownerName?: string;
}) {
  const passwordHash = await hashPassword(input.adminPassword);
  return sql.begin(async (tx) => {
    const [org] = await tx<{ id: string }[]>`INSERT INTO wms.organization (code, name) VALUES (${input.orgCode}, ${input.orgName}) RETURNING id`;
    const orgId = org!.id;
    await tx`INSERT INTO wms.owner (org_id, code, name) VALUES (${orgId}, ${input.ownerCode ?? input.orgCode}, ${input.ownerName ?? input.orgName})`;
    const roleIds: Record<string, string> = {};
    for (const role of DEFAULT_ROLES) {
      const [r] = await tx<{ id: string }[]>`INSERT INTO wms.role (org_id, code, name, permissions) VALUES (${orgId}, ${role.code}, ${role.name}, ${role.permissions}) RETURNING id`;
      roleIds[role.code] = r!.id;
    }
    const [user] = await tx<{ id: string }[]>`
      INSERT INTO wms.app_user (org_id, username, display_name, password_hash)
      VALUES (${orgId}, ${input.adminUsername.toLowerCase()}, ${input.adminName}, ${passwordHash}) RETURNING id`;
    await tx`INSERT INTO wms.user_role (org_id, user_id, role_id) VALUES (${orgId}, ${user!.id}, ${roleIds.admin!})`;
    await tx`INSERT INTO wms.user_scope (org_id, user_id, warehouse_id, owner_id) VALUES (${orgId}, ${user!.id}, NULL, NULL)`;
    await tx`INSERT INTO wms.audit_log (org_id, actor_kind, actor_id, action, entity, entity_id, after)
             VALUES (${orgId}, 'system', NULL, 'organization.bootstrap', 'organization', ${orgId},
                     ${tx.json({ code: input.orgCode, admin: input.adminUsername })})`;
    return { orgId, adminUserId: user!.id };
  });
}

const username = z.string().trim().toLowerCase().min(3).max(80).regex(/^[a-z0-9._@-]+$/, m('Usa letras, números, punto, guion, arroba'));
const password = z.string().min(10, m('Mínimo 10 caracteres')).max(200);

export function registerSecurity(r: Registry, getBus: () => CommandBus) {
  // Cada minuto: ¿hay actividad anormal (muchos ajustes, archivados, cambios de
  // permisos, exportaciones o entradas fallidas)? Ver core/anomalias.ts.
  registerPeriodic('security-anomalies', 60_000, (services) => services.sql.begin((tx) => detectAnomalies(tx)));

  r.command({
    name: 'user.create',
    description: m('Crea un usuario con sus roles y su alcance (almacenes y dueños).'),
    input: z.object({
      username, displayName: z.string().trim().min(1).max(120), password,
      roles: z.array(z.string()).min(1),
      warehouseCodes: z.array(z.string()).default([]),   // vacío + allWarehouses = todos
      allWarehouses: z.boolean().default(false),
      ownerCodes: z.array(z.string()).default([]),
      allOwners: z.boolean().default(true),
      mustChangePassword: z.boolean().default(true),
    }),
    async handler(ctx, i) {
      const passwordHash = await hashPassword(i.password);
      const roles = await ctx.tx<{ id: string; code: string; permissions: string[] }[]>`
        SELECT id, code, permissions FROM wms.role WHERE org_id = ${ctx.orgId} AND code = ANY(${i.roles}) AND archived_at IS NULL`;
      if (roles.length !== i.roles.length) throw missing(t('No encontré alguno de los roles indicados (o está archivado).'));
      // Nadie puede dar más permisos de los que tiene.
      if (!ctx.actor.permissions.includes('*') && roles.some((role) => role.permissions.includes('*'))) {
        throw forbidden(t('Solo un administrador puede crear otro administrador.'));
      }
      const [user] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.app_user (org_id, username, display_name, password_hash, must_change_password, created_by)
        VALUES (${ctx.orgId}, ${i.username}, ${i.displayName}, ${passwordHash}, ${i.mustChangePassword}, ${ctx.actor.id})
        RETURNING id`;
      for (const role of roles) {
        await ctx.tx`INSERT INTO wms.user_role (org_id, user_id, role_id, created_by) VALUES (${ctx.orgId}, ${user!.id}, ${role.id}, ${ctx.actor.id})`;
      }
      await setScope(ctx.tx, ctx.orgId, user!.id, i, ctx.actor);
      await ctx.audit('user.create', 'app_user', user!.id, null, { ...i, password: '[oculto]' });
      return { id: user!.id, username: i.username };
    },
  });

  r.command({
    name: 'user.set_roles',
    description: m('Reemplaza los roles de un usuario.'),
    input: z.object({ username, roles: z.array(z.string()).min(1) }),
    async handler(ctx, i) {
      const user = await userByName(ctx.tx, ctx.orgId, i.username);
      const roles = await ctx.tx<{ id: string; permissions: string[] }[]>`SELECT id, permissions FROM wms.role WHERE org_id = ${ctx.orgId} AND code = ANY(${i.roles}) AND archived_at IS NULL`;
      if (roles.length !== i.roles.length) throw missing(t('No encontré alguno de los roles indicados (o está archivado).'));
      if (!ctx.actor.permissions.includes('*') && roles.some((role) => role.permissions.includes('*'))) {
        throw forbidden(t('Solo un administrador puede dar el rol de administración.'));
      }
      await ctx.tx`UPDATE wms.user_role SET revoked_at = now() WHERE user_id = ${user.id} AND revoked_at IS NULL`;
      for (const role of roles) {
        await ctx.tx`INSERT INTO wms.user_role (org_id, user_id, role_id, created_by) VALUES (${ctx.orgId}, ${user.id}, ${role.id}, ${ctx.actor.id})`;
      }
      await assertOrgKeepsAdmin(ctx);
      await ctx.audit('user.set_roles', 'app_user', user.id, null, i);
      return { id: user.id };
    },
  });

  r.command({
    name: 'user.set_scope',
    description: m('Define a qué almacenes y dueños tiene acceso un usuario.'),
    input: z.object({
      username, warehouseCodes: z.array(z.string()).default([]), allWarehouses: z.boolean().default(false),
      ownerCodes: z.array(z.string()).default([]), allOwners: z.boolean().default(true),
    }),
    async handler(ctx, i) {
      const user = await userByName(ctx.tx, ctx.orgId, i.username);
      await ctx.tx`UPDATE wms.user_scope SET revoked_at = now() WHERE user_id = ${user.id} AND revoked_at IS NULL`;
      await setScope(ctx.tx, ctx.orgId, user.id, i, ctx.actor);
      await ctx.audit('user.set_scope', 'app_user', user.id, null, i);
      return { id: user.id };
    },
  });

  r.command({
    name: 'user.reset_password',
    description: m('Asigna una contraseña temporal; el usuario debe cambiarla al entrar.'),
    input: z.object({ username, password }),
    async handler(ctx, i) {
      const user = await userByName(ctx.tx, ctx.orgId, i.username);
      await ctx.tx`UPDATE wms.app_user SET password_hash = ${await hashPassword(i.password)}, must_change_password = true,
                   failed_logins = 0, locked_until = NULL, updated_by = ${ctx.actor.id} WHERE id = ${user.id}`;
      await ctx.tx`UPDATE wms.session SET revoked_at = now() WHERE user_id = ${user.id} AND revoked_at IS NULL`;
      await ctx.audit('user.reset_password', 'app_user', user.id, null, { username: i.username });
      return { id: user.id };
    },
  });

  r.command({
    name: 'user.archive',
    description: m('Desactiva un usuario y cierra sus sesiones. Requiere aprobación.'),
    input: z.object({ username, reason: z.string().trim().min(5) }),
    destructive: true,
    async needsApproval(i) {
      return { reason: t('Desactivar al usuario {username}', { username: i.username }) };
    },
    async handler(ctx, i) {
      const user = await userByName(ctx.tx, ctx.orgId, i.username);
      if (user.id === ctx.actor.id) throw invalid(t('No puedes desactivar tu propio usuario.'));
      await ctx.tx`UPDATE wms.app_user SET archived_at = now(), updated_by = ${ctx.actor.id} WHERE id = ${user.id}`;
      await ctx.tx`UPDATE wms.session SET revoked_at = now() WHERE user_id = ${user.id} AND revoked_at IS NULL`;
      await assertOrgKeepsAdmin(ctx);
      await ctx.audit('user.archive', 'app_user', user.id, null, i);
      return { id: user.id };
    },
  });

  r.command({
    name: 'user.unfreeze',
    description: m('Libera un usuario congelado por seguridad, después de revisar la alerta.'),
    input: z.object({ username, note: z.string().trim().min(5) }),
    async handler(ctx, i) {
      const user = await userByName(ctx.tx, ctx.orgId, i.username);
      if (user.id === ctx.actor.id) throw forbidden(t('No puedes liberar tu propio usuario: pide a otra persona.'));
      await ctx.tx`UPDATE wms.app_user SET frozen_at = NULL, frozen_reason = NULL, updated_by = ${ctx.actor.id} WHERE id = ${user.id}`;
      await ctx.audit('user.unfreeze', 'app_user', user.id, null, i);
      return { id: user.id };
    },
  });

  r.command({
    name: 'role.upsert',
    description: m('Crea o cambia un rol con su lista de permisos. No deja a la organización sin ningún administrador.'),
    input: z.object({
      code: z.string().regex(/^[a-z0-9_-]+$/), name: z.string().min(1), permissions: z.array(z.string()).min(1),
      description: z.string().trim().max(500).optional(),
    }),
    async handler(ctx, i) {
      if (i.permissions.includes('*') && !ctx.actor.permissions.includes('*')) throw forbidden(t('Solo un administrador puede crear roles con todos los permisos.'));
      const [before] = await ctx.tx<{ name: string; permissions: string[]; description: string | null }[]>`
        SELECT name, permissions, description FROM wms.role WHERE org_id = ${ctx.orgId} AND code = ${i.code}`;
      // Quitarle "todo" a un rol de administración también es cosa de administradores.
      if (before?.permissions.includes('*') && !ctx.actor.permissions.includes('*')) throw forbidden(t('Solo un administrador puede cambiar un rol de administración.'));
      // Volver a guardar un rol archivado lo reactiva.
      const [role] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.role (org_id, code, name, permissions, description) VALUES (${ctx.orgId}, ${i.code}, ${i.name}, ${i.permissions}, ${i.description ?? null})
        ON CONFLICT (org_id, code) DO UPDATE SET name = EXCLUDED.name, permissions = EXCLUDED.permissions,
          description = coalesce(EXCLUDED.description, wms.role.description), archived_at = NULL RETURNING id`;
      await assertOrgKeepsAdmin(ctx);
      await ctx.audit('role.upsert', 'role', role!.id, before ?? null, i);
      return { id: role!.id };
    },
  });

  r.command({
    name: 'apikey.create',
    description: m('Crea una llave de API con permisos mínimos. La llave se muestra una sola vez.'),
    // La llave no queda en la bitácora de comandos (se muestra una sola vez).
    secretResultFields: ['key'],
    input: z.object({
      name: z.string().min(1).max(80), permissions: z.array(z.string()).min(1),
      warehouseCode: z.string().optional(), expiresInDays: z.number().int().min(1).max(730).default(365),
    }),
    async handler(ctx, i) {
      if (i.permissions.includes('*')) throw invalid(t('Una llave de API no puede tener todos los permisos: lista solo los necesarios.'));
      const warehouse = i.warehouseCode ? await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode) : null;
      const raw = `aa_${randomToken(24)}`;
      const [key] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.api_key (org_id, name, prefix, key_hash, permissions, warehouse_id, expires_at, created_by)
        VALUES (${ctx.orgId}, ${i.name}, ${raw.slice(0, 8)}, ${sha256(raw)}, ${i.permissions}, ${warehouse?.id ?? null},
                now() + make_interval(days => ${i.expiresInDays}), ${ctx.actor.id})
        RETURNING id`;
      await ctx.audit('apikey.create', 'api_key', key!.id, null, { ...i });
      // En ensayo no se devuelve la llave real.
      return { id: key!.id, key: ctx.dryRun ? '[ensayo]' : raw, note: t('Guarda esta llave ahora: no se vuelve a mostrar.') };
    },
  });

  r.command({
    name: 'apikey.revoke',
    description: m('Revoca una llave de API de inmediato.'),
    input: z.object({ id: z.string().uuid(), reason: z.string().trim().min(3) }),
    async handler(ctx, i) {
      const res = await ctx.tx`UPDATE wms.api_key SET revoked_at = now() WHERE id = ${i.id} AND org_id = ${ctx.orgId} AND revoked_at IS NULL RETURNING id`;
      if (!res.length) throw missing(t('No encontré una llave activa con ese id.'));
      await ctx.audit('apikey.revoke', 'api_key', i.id, null, i);
      return { revoked: true };
    },
  });

  r.command({
    name: 'apikey.rotate',
    description: m('Rota una llave de API: crea una nueva con los mismos permisos y deja la anterior viva solo unas horas para cambiarla sin cortar el servicio.'),
    secretResultFields: ['key'],
    input: z.object({ id: z.string().uuid(), graceHours: z.number().int().min(0).max(168).default(24), expiresInDays: z.number().int().min(1).max(730).default(365) }),
    async handler(ctx, i) {
      const [old] = await ctx.tx<{ id: string; name: string; permissions: string[]; warehouse_id: string | null }[]>`
        SELECT id, name, permissions, warehouse_id FROM wms.api_key
        WHERE id = ${i.id} AND org_id = ${ctx.orgId} AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > now()) FOR UPDATE`;
      if (!old) throw missing(t('No encontré una llave activa con ese id.'));
      const raw = `aa_${randomToken(24)}`;
      const [key] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.api_key (org_id, name, prefix, key_hash, permissions, warehouse_id, expires_at, created_by)
        VALUES (${ctx.orgId}, ${old.name}, ${raw.slice(0, 8)}, ${sha256(raw)}, ${old.permissions}, ${old.warehouse_id},
                now() + make_interval(days => ${i.expiresInDays}), ${ctx.actor.id})
        RETURNING id`;
      await ctx.tx`UPDATE wms.api_key SET expires_at = least(coalesce(expires_at, 'infinity'), now() + make_interval(hours => ${i.graceHours})) WHERE id = ${old.id}`;
      // Los endpoints que usaban la llave anterior pasan a la nueva.
      await ctx.tx`UPDATE wms.integration_endpoint SET api_key_id = ${key!.id} WHERE org_id = ${ctx.orgId} AND api_key_id = ${old.id}`;
      await ctx.audit('apikey.rotate', 'api_key', key!.id, { previous: old.id }, { graceHours: i.graceHours });
      return { id: key!.id, key: ctx.dryRun ? '[ensayo]' : raw, previousExpiresInHours: i.graceHours, note: t('Guarda esta llave ahora: no se vuelve a mostrar.') };
    },
  });

  // ------------- Aprobaciones de dos personas -------------
  r.command({
    name: 'approval.decide',
    description: m('Aprueba o rechaza una solicitud de otra persona. Al aprobar, el comando se ejecuta en ese momento.'),
    input: z.object({ approvalId: z.string().uuid(), decision: z.enum(['approve', 'reject']), note: z.string().trim().max(500).optional() }),
    async handler(ctx, i) {
      const [req] = await ctx.tx<{ id: string; command_name: string; payload: unknown; requested_by: string; status: string; warehouse_id: string | null; impact: { ruleData?: Record<string, unknown> | null } }[]>`
        SELECT id, command_name, payload, requested_by, status, warehouse_id, impact FROM wms.approval_request
        WHERE id = ${i.approvalId} AND org_id = ${ctx.orgId} FOR UPDATE`;
      if (!req) throw missing(t('No encontré la solicitud.'));
      if (req.status !== 'pending') throw conflict(t('La solicitud ya está {status}.', { status: req.status }));
      if (req.requested_by === ctx.actor.id) throw forbidden(t('No puedes aprobar tu propia solicitud: tiene que ser otra persona.'));
      if (ctx.actor.kind !== 'user') throw forbidden(t('Solo una persona puede aprobar.'));
      if (req.warehouse_id && !ctx.actor.scope.allWarehouses && !ctx.actor.scope.warehouseIds.includes(req.warehouse_id)) {
        throw forbidden(t('La solicitud es de un almacén fuera de tu alcance.'));
      }
      // Aprobar algo destructivo (archivar almacenes, revertir cargas...) exige
      // haber entrado con segundo factor en esta sesión.
      const target = getBus().registry.getCommand(req.command_name);
      if (i.decision === 'approve' && target?.definition.destructive && !ctx.actor.mfaVerified) {
        throw forbidden(t('Para aprobar una acción destructiva necesitas haber entrado con segundo factor (MFA).'));
      }
      // Quien aprueba también debe tener permiso para el comando que aprueba.
      if (!ctx.actor.permissions.some((p) => p === '*' || p === req.command_name || (p.endsWith('.*') && req.command_name.startsWith(p.slice(0, -1))))) {
        throw forbidden(t('Para aprobar necesitas también el permiso "{command_name}".', { command_name: req.command_name }));
      }
      if (i.decision === 'reject') {
        await ctx.tx`UPDATE wms.approval_request SET status = 'rejected', decided_by = ${ctx.actor.id}, decided_at = now(),
                     decision_note = ${i.note ?? null} WHERE id = ${req.id}`;
        await ctx.audit('approval.reject', 'approval_request', req.id, null, i);
        await ctx.emit('approval.rejected', { approvalId: req.id });
        return { status: 'rejected' };
      }
      // Ejecuta el comando original como quien lo pidió, marcado con la aprobación.
      const requester = await loadUserActor(ctx.tx, req.requested_by)
        ?? (await loadApiKeyById(ctx.tx, req.requested_by));
      if (!requester) throw conflict(t('Quien hizo la solicitud ya no está activo; la solicitud no puede ejecutarse.'));
      // Un aprobador limitado a ciertos dueños (encargado de un inquilino) no
      // aprueba solicitudes de quien puede tocar otros dueños.
      const mine = ctx.actor.scope;
      if (!mine.allOwners && (requester.scope.allOwners || requester.scope.ownerIds.some((o) => !mine.ownerIds.includes(o)))) {
        throw forbidden(t('La solicitud es de alguien que trabaja con dueños fuera de tu alcance.'));
      }
      await ctx.tx`UPDATE wms.approval_request SET status = 'approved', decided_by = ${ctx.actor.id}, decided_at = now(),
                   decision_note = ${i.note ?? null} WHERE id = ${req.id}`;
      const out = await getBus().executeInTx(ctx.tx, requester, req.command_name, req.payload, {
        idempotencyKey: `approval:${req.id}`, approvalId: req.id,
        // Si una regla propia había pedido datos extra (por ejemplo un segundo escaneo), van con la ejecución.
        ruleData: req.impact?.ruleData ?? undefined,
      });
      const result = out.status === 'done' ? out.result : out;
      await ctx.tx`UPDATE wms.approval_request SET status = 'executed', result = ${ctx.tx.json((result ?? null) as never)} WHERE id = ${req.id}`;
      await ctx.audit('approval.approve', 'approval_request', req.id, null, { ...i, command: req.command_name });
      await ctx.emit('approval.executed', { approvalId: req.id, command: req.command_name });
      return { status: 'executed', result };
    },
  });

  r.command({
    name: 'security_alert.resolve',
    description: m('Marca una alerta de seguridad como revisada.'),
    input: z.object({ id: z.string().uuid(), note: z.string().trim().min(3) }),
    async handler(ctx, i) {
      const res = await ctx.tx`UPDATE wms.security_alert SET resolved_at = now(), resolved_by = ${ctx.actor.id}
                               WHERE id = ${i.id} AND org_id = ${ctx.orgId} AND resolved_at IS NULL RETURNING id`;
      if (!res.length) throw missing(t('No encontré una alerta abierta con ese id.'));
      await ctx.audit('security_alert.resolve', 'security_alert', i.id, null, i);
      return { resolved: true };
    },
  });

  // ------------- Mi cuenta (MFA) -------------
  r.command({
    name: 'me.mfa_begin',
    description: m('Genera un secreto TOTP para activar el segundo factor con una app autenticadora. Si ya estaba activo, pide el código actual.'),
    input: z.object({ currentCode: z.string().regex(/^\d{6}$/).optional() }),
    async handler(ctx, i) {
      if (ctx.actor.kind !== 'user') throw forbidden(t('Solo para personas.'));
      // Cambiar un segundo factor que ya funciona exige el código actual: así
      // una sesión robada no puede cambiar el MFA por el del atacante.
      const [cur] = await ctx.tx<{ mfa_enabled: boolean; mfa_secret: string | null }[]>`
        SELECT mfa_enabled, mfa_secret FROM wms.app_user WHERE id = ${ctx.actor.id}`;
      if (cur?.mfa_enabled) {
        if (!i.currentCode || !cur.mfa_secret || totpStep(cur.mfa_secret, i.currentCode) === null) {
          throw forbidden(t('Ya tienes segundo factor: para cambiarlo escribe el código actual de tu app.'));
        }
      }
      const secret = newTotpSecret();
      await ctx.tx`UPDATE wms.app_user SET mfa_secret = ${secret}, mfa_enabled = false WHERE id = ${ctx.actor.id}`;
      const [u] = await ctx.tx<{ username: string }[]>`SELECT username FROM wms.app_user WHERE id = ${ctx.actor.id}`;
      await ctx.audit('me.mfa_begin', 'app_user', ctx.actor.id, null, null);
      return { secret, uri: totpUri(secret, u!.username) };
    },
  });

  r.command({
    name: 'me.mfa_confirm',
    description: m('Confirma el segundo factor con el código de la app.'),
    input: z.object({ code: z.string().regex(/^\d{6}$/) }),
    async handler(ctx, i) {
      const [u] = await ctx.tx<{ mfa_secret: string | null }[]>`SELECT mfa_secret FROM wms.app_user WHERE id = ${ctx.actor.id}`;
      const step = u?.mfa_secret ? totpStep(u.mfa_secret, i.code) : null;
      if (step === null) throw invalid(t('El código no coincide. Revisa la hora de tu teléfono.'));
      await ctx.tx`UPDATE wms.app_user SET mfa_last_step = ${step} WHERE id = ${ctx.actor.id}`;
      await ctx.tx`UPDATE wms.app_user SET mfa_enabled = true WHERE id = ${ctx.actor.id}`;
      await ctx.audit('me.mfa_confirm', 'app_user', ctx.actor.id, null, null);
      return { mfaEnabled: true };
    },
  });

  // ------------- Consultas -------------
  r.query({
    name: 'view.approvals',
    description: m('Solicitudes de aprobación dentro de tu alcance (almacenes y dueños), más las que tú pediste.'),
    input: z.object({ status: z.enum(['pending', 'approved', 'rejected', 'executed', 'failed']).optional() }),
    async handler(ctx, i) {
      // Se ve lo mismo que se puede decidir (ver approval.decide): quien está
      // limitado a ciertos dueños o almacenes solo ve solicitudes de su alcance.
      // Las propias siempre se ven, para saber en qué van.
      const { allOwners, ownerIds, allWarehouses, warehouseIds } = ctx.actor.scope;
      return ctx.db`
        SELECT a.id, a.command_name, a.payload, a.reason, a.impact, a.status, a.requested_at, a.decided_at, a.decision_note,
               ru.display_name AS requested_by_name, du.display_name AS decided_by_name, a.requested_by
        FROM wms.approval_request a
        LEFT JOIN wms.app_user ru ON ru.id = a.requested_by LEFT JOIN wms.app_user du ON du.id = a.decided_by
        WHERE a.org_id = ${ctx.orgId} AND (${i.status ?? null}::text IS NULL OR a.status = ${i.status ?? null})
          AND (a.requested_by = ${ctx.actor.id} OR (
            (${allWarehouses} OR a.warehouse_id IS NULL OR a.warehouse_id = ANY(${warehouseIds}::uuid[]))
            -- Quien pidió debe trabajar solo con dueños de mi alcance. Una llave
            -- de API o alguien con todos los dueños no tiene renglones así.
            AND (${allOwners} OR (
              EXISTS (SELECT 1 FROM wms.user_scope s WHERE s.user_id = a.requested_by AND s.revoked_at IS NULL)
              AND NOT EXISTS (SELECT 1 FROM wms.user_scope s WHERE s.user_id = a.requested_by AND s.revoked_at IS NULL
                              AND (s.owner_id IS NULL OR s.owner_id <> ALL(${ownerIds}::uuid[])))))))
        ORDER BY a.requested_at DESC LIMIT 200`;
    },
  });

  r.query({
    name: 'view.users',
    description: m('Usuarios, roles y estado de seguridad.'),
    input: z.object({}),
    async handler(ctx) {
      return ctx.db`
        SELECT u.id, u.username, u.display_name, u.mfa_enabled, u.frozen_at, u.frozen_reason, u.archived_at, u.locked_until,
               u.locale AS idioma, u.locale_locked AS idioma_bloqueado,
               coalesce(array_agg(r.code) FILTER (WHERE r.code IS NOT NULL), '{}') AS roles
        FROM wms.app_user u LEFT JOIN wms.user_role ur ON ur.user_id = u.id AND ur.revoked_at IS NULL
        LEFT JOIN wms.role r ON r.id = ur.role_id
        WHERE u.org_id = ${ctx.orgId} GROUP BY u.id ORDER BY u.username`;
    },
  });

  r.query({
    name: 'view.roles',
    description: m('Roles y permisos.'),
    input: z.object({}),
    async handler(ctx) {
      return ctx.db`
        SELECT r.id, r.code, r.name, r.description, r.permissions, r.archived_at,
               (SELECT count(*)::int FROM wms.user_role ur JOIN wms.app_user u ON u.id = ur.user_id
                 WHERE ur.role_id = r.id AND ur.revoked_at IS NULL AND u.archived_at IS NULL) AS users
        FROM wms.role r WHERE r.org_id = ${ctx.orgId} ORDER BY r.archived_at NULLS FIRST, r.code`;
    },
  });

  r.query({
    name: 'view.api_keys',
    description: m('Llaves de API (sin el secreto).'),
    input: z.object({}),
    async handler(ctx) {
      return ctx.db`SELECT id, name, prefix, permissions, expires_at, revoked_at, last_used_at, created_at FROM wms.api_key
                    WHERE org_id = ${ctx.orgId} ORDER BY created_at DESC`;
    },
  });

  r.query({
    name: 'view.security_activity',
    description: m('Actividad sensible de los últimos minutos contra sus umbrales de alerta (ajustes, archivados, permisos, exportaciones, entradas fallidas).'),
    input: z.object({}),
    async handler(ctx) {
      return securityActivity(ctx.db, ctx.orgId);
    },
  });

  r.query({
    name: 'view.security_alerts',
    description: m('Alertas de seguridad.'),
    input: z.object({ open: z.boolean().default(true) }),
    async handler(ctx, i) {
      return ctx.db`SELECT a.*, u.username FROM wms.security_alert a LEFT JOIN wms.app_user u ON u.id = a.user_id
                    WHERE a.org_id = ${ctx.orgId} AND (NOT ${i.open} OR a.resolved_at IS NULL) ORDER BY a.created_at DESC LIMIT 200`;
    },
  });

  r.query({
    name: 'view.audit',
    description: m('Bitácora de auditoría.'),
    input: z.object({ entity: z.string().optional(), entityId: z.string().optional(), limit: z.number().int().max(1000).default(200) }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT a.id, a.occurred_at, a.actor_kind, u.display_name AS actor_name, a.action, a.entity, a.entity_id, a.before, a.after,
               a.seal_seq, a.hash
        FROM wms.audit_log a LEFT JOIN wms.app_user u ON u.id = a.actor_id
        WHERE a.org_id = ${ctx.orgId} AND (${i.entity ?? null}::text IS NULL OR a.entity = ${i.entity ?? null})
          AND (${i.entityId ?? null}::text IS NULL OR a.entity_id = ${i.entityId ?? null})
        ORDER BY a.id DESC LIMIT ${i.limit}`;
    },
  });

  r.query({
    name: 'view.me',
    description: m('Tu usuario, permisos y alcance.'),
    permission: 'me.view',
    input: z.object({}),
    async handler(ctx) {
      const [u] = await ctx.db`SELECT id, username, display_name, mfa_enabled, must_change_password, locale FROM wms.app_user WHERE id = ${ctx.actor.id}`;
      const [org] = await ctx.db`SELECT code, name FROM wms.organization WHERE id = ${ctx.orgId}`;
      // Idioma: el de la persona, el de la plataforma y si administración se lo fijó (modules/idioma.ts).
      const idioma = u && ctx.actor.id ? await idiomaDeCuenta(ctx.db, ctx.orgId, ctx.actor.id) : { usuario: null, plataforma: await idiomaPlataforma(ctx.db, ctx.orgId), bloqueado: false };
      return { user: u ?? null, organization: org, permissions: ctx.actor.permissions, scope: ctx.actor.scope, kind: ctx.actor.kind, idioma };
    },
  });
}

async function userByName(db: Sql | import('../db/client.js').Tx, orgId: string, name: string) {
  const [u] = await db<{ id: string }[]>`SELECT id FROM wms.app_user WHERE org_id = ${orgId} AND username = ${name.toLowerCase()}`;
  if (!u) throw missing(t('No encontré el usuario "{name}".', { name }));
  return u;
}

async function setScope(db: import('../db/client.js').Tx, orgId: string, userId: string, i: {
  warehouseCodes: string[]; allWarehouses: boolean; ownerCodes: string[]; allOwners: boolean;
}, actor: Actor) {
  const warehouses = i.allWarehouses ? [null] : await Promise.all(i.warehouseCodes.map(async (c) => (await warehouseByCode(db, orgId, c)).id));
  const owners = i.allOwners ? [null] : await Promise.all(i.ownerCodes.map(async (c) => (await ownerByCode(db, orgId, c)).id));
  if (!warehouses.length) throw invalid(t('Indica al menos un almacén o marca todos los almacenes.'));
  if (!owners.length) throw invalid(t('Indica al menos un dueño o marca todos los dueños.'));
  // Nadie puede dar un alcance mayor que el propio.
  for (const w of warehouses) {
    if (w === null ? !actor.scope.allWarehouses : !(actor.scope.allWarehouses || actor.scope.warehouseIds.includes(w))) {
      throw forbidden(t('No puedes dar acceso a almacenes fuera de tu propio alcance.'));
    }
  }
  for (const w of warehouses) {
    for (const o of owners) {
      await db`INSERT INTO wms.user_scope (org_id, user_id, warehouse_id, owner_id, created_by)
               VALUES (${orgId}, ${userId}, ${w}, ${o}, ${actor.id})`;
    }
  }
}

async function loadApiKeyById(db: import('../db/client.js').Tx, id: string): Promise<Actor | null> {
  const [k] = await db<{ key_hash: string }[]>`SELECT key_hash FROM wms.api_key WHERE id = ${id}`;
  if (!k) return null;
  // Reutiliza la carga normal sin conocer la llave en claro.
  const [key] = await db<{ id: string; org_id: string; name: string; permissions: string[]; warehouse_id: string | null }[]>`
    SELECT id, org_id, name, permissions, warehouse_id FROM wms.api_key WHERE id = ${id} AND revoked_at IS NULL`;
  if (!key) return null;
  void loadApiKeyActor;
  return {
    kind: 'api_key', id: key.id, orgId: key.org_id, displayName: t('Llave {name}', { name: key.name }), permissions: key.permissions,
    scope: { allWarehouses: key.warehouse_id === null, warehouseIds: key.warehouse_id ? [key.warehouse_id] : [], allOwners: true, ownerIds: [] },
  };
}

/**
 * La organización nunca puede quedar sin al menos una persona activa con
 * todos los permisos: si no, nadie podría crear usuarios ni reparar roles.
 * Se llama DESPUÉS del cambio, dentro de la misma transacción: si el
 * resultado deja cero administradores, el error revierte todo.
 */
export async function assertOrgKeepsAdmin(ctx: { tx: import('../db/client.js').Tx; orgId: string }) {
  const [row] = await ctx.tx<{ n: number }[]>`
    SELECT count(DISTINCT u.id)::int AS n FROM wms.app_user u
    JOIN wms.user_role ur ON ur.user_id = u.id AND ur.revoked_at IS NULL
    JOIN wms.role r ON r.id = ur.role_id AND r.archived_at IS NULL
    WHERE u.org_id = ${ctx.orgId} AND u.archived_at IS NULL AND '*' = ANY(r.permissions)`;
  if (!row?.n) {
    throw conflict(t('Ese cambio dejaría a la organización sin ningún administrador activo. Primero da el rol de administración a otra persona.'));
  }
}
