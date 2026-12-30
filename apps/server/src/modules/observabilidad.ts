// Observabilidad para soporte: errores agrupados y "qué pasó con este código
// de rastreo". La pantalla Errores (apps/web/src/pages/Errores.tsx) y el
// asistente las usan.
//
//   view.errors  errores recientes agrupados (mismo error, mismo lugar) con
//                conteo, primera y última vez, último código de rastreo,
//                comando o pantalla, usuario y mensaje.
//   view.trace   { traceId } → los comandos, fallas, eventos, trabajos y
//                errores de ese código, y los pasos medidos con su tiempo.
//   error.resolve  marca un grupo como resuelto (se reabre solo si vuelve a pasar).
//
// Permisos: support.view para leer y support.resolve para resolver (el rol
// "Soporte técnico" los trae; administración los tiene todos). No son
// "view.*" a propósito: los mensajes técnicos son para soporte, no para todos
// los que pueden consultar.
//
// Cómo se llenan los datos: src/obs/ (trace.ts, errores.ts) y la migración 240.
import { z } from 'zod';
import { invalid, missing } from '../core/errors.js';
import type { Registry } from '../core/registry.js';
import { spansOf } from '../obs/trace.js';
import { m, t } from '../idiomas/index.js';

const TRACE_INPUT = z.object({
  traceId: z.string().trim().toLowerCase().regex(/^[0-9a-f]{8,32}$/, m('El código de rastreo son de 8 a 32 letras y números (0-9, a-f).')),
});

export function registerObservabilidad(r: Registry) {
  r.query({
    name: 'view.errors',
    description: m('Errores recientes agrupados por huella (mismo error, mismo lugar): cuántas veces, primera y última vez, código de rastreo de ejemplo, comando o pantalla, usuario y mensaje.'),
    permission: 'support.view',
    input: z.object({
      /** Solo "error" (fallas) o también "aviso" (rechazos de negocio: sin saldo, sin permiso...). */
      level: z.enum(['error', 'aviso', 'todos']).default('error'),
      source: z.enum(['servidor', 'worker', 'web', 'pistola', 'gateway']).optional(),
      /** Por defecto oculta los resueltos. */
      includeResolved: z.boolean().default(false),
      /** Busca en el mensaje, el comando o pantalla y el código. */
      search: z.string().trim().max(100).optional(),
      sinceHours: z.number().int().min(1).max(24 * 90).default(24 * 7),
      limit: z.number().int().min(1).max(500).default(100),
    }),
    async handler(ctx, i) {
      // Los errores sin organización (de la instalación) solo los ve quien tiene todos los permisos.
      const seesInstance = ctx.actor.permissions.includes('*');
      const like = i.search ? `%${i.search.replace(/[\\%_]/g, (m) => `\\${m}`)}%` : null;
      return ctx.db`
        SELECT g.id, g.fingerprint, g.source, g.level, g.code, g.where_at AS "where", g.message, g.count,
               g.first_seen_at, g.last_seen_at, g.last_trace_id AS trace_id, g.trace_ids, g.release,
               g.last_user_id AS user_id, u.username, u.display_name AS user_name,
               g.resolved_at, g.resolve_note, (g.org_id IS NULL) AS instance_level
        FROM wms.error_group g
        LEFT JOIN wms.app_user u ON u.id = g.last_user_id
        WHERE (g.org_id = ${ctx.orgId} OR (${seesInstance} AND g.org_id IS NULL))
          AND (${i.level} = 'todos' OR g.level = ${i.level})
          AND (${i.source ?? null}::text IS NULL OR g.source = ${i.source ?? null})
          AND (${i.includeResolved} OR g.resolved_at IS NULL)
          AND g.last_seen_at > now() - make_interval(hours => ${i.sinceHours})
          AND (${like}::text IS NULL OR g.message ILIKE ${like} OR g.where_at ILIKE ${like} OR g.code ILIKE ${like})
        ORDER BY g.last_seen_at DESC
        LIMIT ${i.limit}`;
    },
  });

  r.query({
    name: 'view.trace',
    description: m('Todo lo de un código de rastreo: comandos, fallas, eventos, trabajos y errores, y los pasos medidos con su tiempo. Acepta el código completo o sus primeros 8 caracteres.'),
    permission: 'support.view',
    input: TRACE_INPUT,
    async handler(ctx, i) {
      let traceId = i.traceId;
      // Código corto (lo dicta un operador): se busca el completo.
      if (traceId.length < 32) {
        const prefix = `${traceId}%`;
        const rows = await ctx.db<{ trace_id: string }[]>`
          (SELECT DISTINCT trace_id FROM wms.command_log WHERE org_id = ${ctx.orgId} AND trace_id LIKE ${prefix} LIMIT 6)
          UNION
          (SELECT DISTINCT trace_id FROM wms.command_failure WHERE org_id = ${ctx.orgId} AND trace_id LIKE ${prefix} LIMIT 6)`;
        const ids = [...new Set(rows.map((r) => r.trace_id))];
        if (ids.length > 1) return { traceId: null, found: false, ambiguous: true, matches: ids.slice(0, 10), message: t('Hay varios códigos que empiezan así: escribe más caracteres.') };
        if (!ids.length) return { traceId: i.traceId, found: false, ambiguous: false, matches: [], message: t('No encontré nada con ese código en esta organización.') };
        traceId = ids[0]!;
      }

      const commands = await ctx.db<{ id: string }[]>`
        SELECT c.id, c.command_name AS command, c.status, c.layer, c.actor_kind, u.username, c.started_at, c.finished_at,
               round((extract(epoch FROM c.finished_at - c.started_at) * 1000)::numeric, 1)::float8 AS ms,
               c.approval_id, c.import_batch_id
        FROM wms.command_log c LEFT JOIN wms.app_user u ON u.id = c.actor_id
        WHERE c.org_id = ${ctx.orgId} AND c.trace_id = ${traceId}
        ORDER BY c.started_at LIMIT 200`;
      const failures = await ctx.db`
        SELECT f.command_name AS command, f.error_code AS code, f.error_message AS message, f.created_at, f.actor_kind, u.username
        FROM wms.command_failure f LEFT JOIN wms.app_user u ON u.id = f.actor_id
        WHERE f.org_id = ${ctx.orgId} AND f.trace_id = ${traceId}
        ORDER BY f.created_at LIMIT 100`;
      const ids = commands.map((c) => c.id);
      const events = ids.length ? await ctx.db`
        SELECT id, event_type, created_at, published_at FROM wms.outbox_event
        WHERE org_id = ${ctx.orgId} AND command_log_id = ANY(${ids}) ORDER BY id LIMIT 200` : [];
      const jobs = await ctx.db`
        SELECT id, kind, status, attempts, last_error, created_at, finished_at FROM wms.job
        WHERE org_id = ${ctx.orgId} AND trace_id = ${traceId} ORDER BY id LIMIT 100`;
      const errors = await ctx.db`
        SELECT fingerprint, source, level, code, where_at AS "where", message, count, last_seen_at
        FROM wms.error_group WHERE org_id = ${ctx.orgId} AND ${traceId} = ANY(trace_ids) ORDER BY last_seen_at DESC LIMIT 20`;

      // Pasos medidos: en la memoria de este servidor (las últimas trazas) o en
      // el colector OpenTelemetry si está configurado. La memoria no separa por
      // organización, así que solo se muestran si la base confirma que el código
      // es de esta organización (tiene un comando, falla, trabajo o error suyo).
      const owned = commands.length + failures.length + jobs.length + errors.length > 0;
      const spans = owned ? spansOf(traceId) : [];
      const t0 = spans[0]?.start ?? 0;
      const steps = spans.map((s) => ({
        name: s.name, offsetMs: s.start - t0, ms: s.ms, ok: s.ok, spanId: s.spanId, parentSpanId: s.parentSpanId,
      }));
      const found = owned;
      return {
        traceId, found, ambiguous: false, matches: [traceId],
        commands, failures, events, jobs, errors, steps,
        stepsNote: steps.length ? null : t('Los pasos con su tiempo ya no están en la memoria del servidor (se guardan las últimas trazas) o pasaron por otro servidor. Para guardarlos más tiempo, configura OpenTelemetry (manual técnico, Observabilidad).'),
        message: found ? null : t('No encontré nada con ese código en esta organización.'),
      };
    },
  });

  r.command({
    name: 'error.resolve',
    description: m('Marca un grupo de errores como resuelto, con una nota. Si el error vuelve a pasar, el grupo se reabre solo.'),
    permission: 'support.resolve',
    input: z.object({ fingerprint: z.string().regex(/^[0-9a-f]{8,64}$/), note: z.string().trim().max(500).optional() }),
    async handler(ctx, i) {
      const [before] = await ctx.tx<{ id: string; resolved_at: Date | null; org_id: string | null }[]>`
        SELECT id, resolved_at, org_id FROM wms.error_group
        WHERE fingerprint = ${i.fingerprint} AND (org_id = ${ctx.orgId} OR (${ctx.actor.permissions.includes('*')} AND org_id IS NULL))
        ORDER BY org_id NULLS LAST LIMIT 1`;
      if (!before) throw missing(t('No encontré ese grupo de errores.'));
      if (before.resolved_at) throw invalid(t('Ese grupo ya estaba resuelto.'));
      await ctx.tx`UPDATE wms.error_group SET resolved_at = now(), resolved_by = ${ctx.actor.id}, resolve_note = ${i.note ?? null} WHERE id = ${before.id}`;
      await ctx.audit('error.resolve', 'error_group', before.id, { resolvedAt: null }, { note: i.note ?? null });
      return { ok: true, id: before.id };
    },
  });
}
