// Detección de actividad anormal.
//
// Un atacante que entra con credenciales robadas (o un empleado que quiere
// hacer daño) suele dejar un patrón: muchos ajustes, muchos archivados,
// cambios de permisos, exportaciones masivas o muchos intentos de entrada
// fallidos en poco tiempo. Este detector cuenta esas acciones en una ventana
// y, si alguna pasa su umbral, deja:
//   - una alerta en wms.security_alert (pantalla Seguridad), y
//   - un evento "security.anomaly" en la outbox, para que un webhook lo saque
//     del servidor (correo, chat, SIEM) aunque el atacante controle la app.
//
// Los umbrales son ajustes de la configuración multinivel (nivel organización);
// 0 apaga esa revisión. Corre cada minuto en el worker (modules/security.ts).
//
// No congela a nadie: eso ya lo hace el bus con las ráfagas de acciones
// destructivas (core/bus.ts). Aquí solo se avisa.
import { z } from 'zod';
import type { Db } from '../db/client.js';
import { defineSetting, resolveSetting } from './config.js';
import { m } from '../idiomas/index.js';

export const ANOMALY_WINDOW = defineSetting({
  key: 'security.anomaly_window_minutes',
  label: m('Ventana para detectar actividad anormal (minutos)'),
  description: m('Periodo en el que se cuentan ajustes, archivados, cambios de permisos, exportaciones e intentos de entrada fallidos.'),
  default: 15,
  schema: z.number().int().min(1).max(1440),
  scopes: ['org'],
});

/** Cada revisión: qué cuenta, su ajuste de umbral y el texto de la alerta. */
export const ANOMALY_CHECKS = [
  {
    kind: 'anomaly_adjustments',
    setting: defineSetting({
      key: 'security.anomaly_max_adjustments', label: m('Alerta: ajustes de inventario en la ventana'),
      description: m('Más ajustes, correcciones o aplicaciones de diferencias de conteo que este número en la ventana generan una alerta (0 = no revisar).'),
      default: 40, schema: z.number().int().min(0), scopes: ['org'],
    }),
    message: m('Muchos ajustes de inventario en poco tiempo'),
  },
  {
    kind: 'anomaly_archives',
    setting: defineSetting({
      key: 'security.anomaly_max_archives', label: m('Alerta: archivados en la ventana'),
      description: m('Más acciones de archivar (almacenes, artículos, ubicaciones, usuarios...) que este número en la ventana generan una alerta (0 = no revisar).'),
      default: 20, schema: z.number().int().min(0), scopes: ['org'],
    }),
    message: m('Muchos registros archivados en poco tiempo'),
  },
  {
    kind: 'anomaly_permissions',
    setting: defineSetting({
      key: 'security.anomaly_max_permission_changes', label: m('Alerta: cambios de permisos en la ventana'),
      description: m('Más cambios de usuarios, roles, alcance, llaves de API o ajustes de seguridad que este número en la ventana generan una alerta (0 = no revisar).'),
      default: 10, schema: z.number().int().min(0), scopes: ['org'],
    }),
    message: m('Muchos cambios de permisos en poco tiempo'),
  },
  {
    kind: 'anomaly_exports',
    setting: defineSetting({
      key: 'security.anomaly_max_exports', label: m('Alerta: exportaciones en la ventana'),
      description: m('Más exportaciones de reportes (Excel o CSV) que este número en la ventana generan una alerta (0 = no revisar).'),
      default: 15, schema: z.number().int().min(0), scopes: ['org'],
    }),
    message: m('Muchas exportaciones de datos en poco tiempo'),
  },
  {
    kind: 'anomaly_failed_logins',
    setting: defineSetting({
      key: 'security.anomaly_max_failed_logins', label: m('Alerta: entradas fallidas en la ventana'),
      description: m('Más intentos de inicio de sesión fallidos que este número en la ventana generan una alerta (0 = no revisar).'),
      default: 20, schema: z.number().int().min(0), scopes: ['org'],
    }),
    message: m('Muchos intentos de inicio de sesión fallidos'),
  },
] as const;

export type AnomalyKind = (typeof ANOMALY_CHECKS)[number]['kind'];

/**
 * Qué comandos cuentan en cada revisión (por nombre en wms.command_log).
 * Se usan patrones LIKE para que los comandos nuevos que sigan la convención
 * de nombres (algo.archive, user.*, role.*) entren solos.
 */
const COMMAND_PATTERNS: Partial<Record<AnomalyKind, string[]>> = {
  anomaly_adjustments: ['inventory.adjust%', 'movement.correct', 'count.apply_variances'],
  anomaly_archives: ['%.archive', '%\\_archive'],
  anomaly_permissions: ['user.create', 'user.set_roles', 'user.set_scope', 'user.reset_password', 'user.unfreeze',
    'role.%', 'apikey.%', 'setting.set', 'setting.clear', 'setting.revert'],
};

export interface ActivityRow {
  kind: AnomalyKind;
  label: string;
  count: number;
  threshold: number;
  /** Quién hizo más de esas acciones en la ventana (para la alerta). */
  topActors: { actorId: string | null; name: string | null; count: number }[];
}

/**
 * Cuenta la actividad de la ventana para una organización. Sirve para el
 * detector y para la consulta view.security_activity (pantalla Seguridad).
 */
export async function securityActivity(db: Db, orgId: string): Promise<{ windowMinutes: number; rows: ActivityRow[] }> {
  const windowMinutes = (await resolveSetting<number>(db, orgId, ANOMALY_WINDOW.key)).value;
  const rows: ActivityRow[] = [];
  for (const check of ANOMALY_CHECKS) {
    const threshold = (await resolveSetting<number>(db, orgId, check.setting.key)).value;
    let counts: { actor_id: string | null; n: number }[];
    const patterns = COMMAND_PATTERNS[check.kind];
    if (patterns) {
      // Comandos terminados o en curso; los fallidos no cambiaron nada.
      counts = await db<{ actor_id: string | null; n: number }[]>`
        SELECT actor_id, count(*)::int AS n FROM wms.command_log
        WHERE org_id = ${orgId} AND started_at > now() - make_interval(mins => ${windowMinutes}) AND command_name LIKE ANY(${patterns})
        GROUP BY actor_id ORDER BY n DESC`;
    } else {
      // Entradas fallidas y exportaciones viven en security_event. Un intento
      // con un usuario que no existe no tiene organización: cuenta para todas.
      const kind = check.kind === 'anomaly_exports' ? 'report_export' : 'login_failed';
      counts = await db<{ actor_id: string | null; n: number }[]>`
        SELECT user_id AS actor_id, count(*)::int AS n FROM wms.security_event
        WHERE kind = ${kind} AND created_at > now() - make_interval(mins => ${windowMinutes}) AND (org_id = ${orgId} OR org_id IS NULL)
        GROUP BY user_id ORDER BY n DESC`;
    }
    const total = counts.reduce((s, r) => s + r.n, 0);
    const top = counts.slice(0, 3);
    const names = top.some((t) => t.actor_id)
      ? await db<{ id: string; username: string }[]>`
          SELECT id, username FROM wms.app_user WHERE id = ANY(${top.map((t) => t.actor_id).filter((x): x is string => !!x)})`
      : [];
    rows.push({
      kind: check.kind, label: check.setting.label, count: total, threshold,
      topActors: top.map((t) => ({ actorId: t.actor_id, name: names.find((u) => u.id === t.actor_id)?.username ?? null, count: t.n })),
    });
  }
  return { windowMinutes, rows };
}

/**
 * Revisa todas las organizaciones (o una) y crea las alertas que hagan falta.
 * No repite una alerta del mismo tipo mientras haya una abierta dentro de la
 * ventana. Devuelve las alertas nuevas.
 */
export async function detectAnomalies(db: Db, onlyOrgId?: string): Promise<{ orgId: string; kind: AnomalyKind; count: number }[]> {
  const orgs = onlyOrgId
    ? [{ id: onlyOrgId }]
    : await db<{ id: string }[]>`SELECT id FROM wms.organization`;
  const created: { orgId: string; kind: AnomalyKind; count: number }[] = [];
  for (const org of orgs) {
    const { windowMinutes, rows } = await securityActivity(db, org.id);
    for (const row of rows) {
      if (row.threshold <= 0 || row.count <= row.threshold) continue;
      const [open] = await db`
        SELECT 1 FROM wms.security_alert WHERE org_id = ${org.id} AND kind = ${row.kind} AND resolved_at IS NULL
          AND created_at > now() - make_interval(mins => ${windowMinutes})`;
      if (open) continue;
      const message = ANOMALY_CHECKS.find((c) => c.kind === row.kind)!.message;
      const detail = { message, count: row.count, threshold: row.threshold, windowMinutes, topActors: row.topActors };
      const mainActor = row.topActors[0]?.actorId ?? null;
      await db`INSERT INTO wms.security_alert (org_id, kind, user_id, detail)
               VALUES (${org.id}, ${row.kind}, ${mainActor}, ${db.json(detail)})`;
      // La outbox lo manda a los webhooks suscritos (por ejemplo a un canal de avisos fuera del servidor).
      await db`INSERT INTO wms.outbox_event (org_id, event_type, payload)
               VALUES (${org.id}, 'security.anomaly', ${db.json({ kind: row.kind, ...detail })})`;
      created.push({ orgId: org.id, kind: row.kind, count: row.count });
    }
  }
  return created;
}

/** Guarda un evento de seguridad que no pasa por el bus (entrada fallida, exportación). */
export async function recordSecurityEvent(db: Db, e: {
  orgId: string | null; kind: 'login_failed' | 'report_export'; userId?: string | null; username?: string | null;
  ip?: string | null; detail?: Record<string, unknown>;
}) {
  await db`INSERT INTO wms.security_event (org_id, kind, user_id, username, ip, detail)
           VALUES (${e.orgId}, ${e.kind}, ${e.userId ?? null}, ${e.username ?? null}, ${e.ip ?? null}, ${db.json((e.detail ?? {}) as never)})`;
}
