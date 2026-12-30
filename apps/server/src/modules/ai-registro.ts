// Comandos y consultas del asistente (chatbot). La lógica del chat vive en
// ai-chat.ts; aquí solo lo que pasa por el bus o por el registro de consultas.
//
// registerAi lo llama modules/index.ts (el asistente es opcional y se
// enciende con el ajuste ai.enabled).
import { z } from 'zod';
import { assertScope, hasPermission } from '../core/authz.js';
import { resolveSetting } from '../core/config.js';
import { conflict, forbidden, invalid, missing } from '../core/errors.js';
import type { Registry } from '../core/registry.js';
import { parseInput } from '../core/bus.js';
import type { Services } from './index.js';
import { AI_USER_CHOICE_SETTING, PROVIDER_KINDS } from './ai-proveedores.js';
import { revisarComando } from './ai-seguridad.js';
// Registra los ajustes del chat (límites y confirmación en producción).
import './ai-chat.js';
import { m, t } from '../idiomas/index.js';

export function registerAi(r: Registry, services: () => Services) {
  r.command({
    name: 'me.set_ai_provider',
    description: m('Elige tu proveedor y modelo de IA para el asistente (solo si tu organización lo permite). Vacío = el de la organización.'),
    input: z.object({
      provider: z.enum(PROVIDER_KINDS as [string, ...string[]]).nullable().default(null),
      model: z.string().trim().min(1).max(120).nullable().default(null),
    }),
    async handler(ctx, i) {
      if (ctx.actor.kind !== 'user' || !ctx.actor.id) throw forbidden(t('Solo para personas.'));
      const allowed = (await resolveSetting<boolean>(ctx.tx, ctx.orgId, AI_USER_CHOICE_SETTING.key)).value;
      if (!allowed && (i.provider || i.model)) throw forbidden(t('Tu organización no permite elegir proveedor de IA por persona (ai.allow_user_choice).'));
      const [before] = await ctx.tx`SELECT provider, model FROM wms.ai_user_choice WHERE org_id = ${ctx.orgId} AND user_id = ${ctx.actor.id}`;
      await ctx.tx`
        INSERT INTO wms.ai_user_choice (org_id, user_id, provider, model) VALUES (${ctx.orgId}, ${ctx.actor.id}, ${i.provider}, ${i.model})
        ON CONFLICT (org_id, user_id) DO UPDATE SET provider = EXCLUDED.provider, model = EXCLUDED.model`;
      await ctx.audit('me.set_ai_provider', 'ai_user_choice', ctx.actor.id, before ?? null, i);
      return { provider: i.provider, model: i.model };
    },
  });

  // Confirmación de producción en modo "aprobacion": la propuesta del asistente
  // se vuelve una solicitud que OTRA persona aprueba (approval.decide la ejecuta).
  r.command({
    name: 'chat.request_approval',
    description: m('Convierte una propuesta del asistente en una solicitud de aprobación para otra persona (producción con ai.prod_confirmation = "aprobacion").'),
    permission: 'ai.propose',
    input: z.object({ proposalId: z.string().uuid() }),
    async handler(ctx, i) {
      const [row] = await ctx.tx<{ proposal: { command: string; input: unknown; resumen: string; ejecutable: boolean; expiresAt?: string }; created_at: Date }[]>`
        SELECT proposal, created_at FROM wms.ai_chat_log
        WHERE id = ${i.proposalId} AND org_id = ${ctx.orgId} AND kind = 'propuesta' AND actor_id IS NOT DISTINCT FROM ${ctx.actor.id}`;
      if (!row) throw missing(t('No encontré esa propuesta (o no es tuya).'));
      const p = row.proposal;
      if (!p.ejecutable) throw invalid(t('El ensayo de esta propuesta falló: no se puede pedir aprobación.'));
      // Mismas reglas que confirmar en el chat (ai-chat.ts): lista permitida, que no venza y que no se haya usado.
      const lista = revisarComando(services(), p.command, 'propone');
      if (!lista.ok) throw forbidden(lista.motivo);
      const limite = typeof p.expiresAt === 'string' ? Date.parse(p.expiresAt) : row.created_at.getTime() + 30 * 60_000;
      if (!Number.isFinite(limite) || Date.now() > limite) throw invalid(t('La propuesta venció (dura 30 minutos). Pídela otra vez.'));
      const [usada] = await ctx.tx`SELECT 1 FROM wms.ai_chat_log WHERE parent_id = ${i.proposalId} AND org_id = ${ctx.orgId}
        AND kind = 'confirmacion' AND status IN ('ejecutada','pendiente_aprobacion') LIMIT 1`;
      if (usada) throw conflict(t('Esta propuesta ya se confirmó.'));
      const def = services().registry.getCommand(p.command)?.definition;
      if (!def) throw invalid(t('El comando {command} ya no existe.', { command: p.command }));
      if (!hasPermission(ctx.actor.permissions, def.permission ?? def.name)) throw forbidden(t('No tienes el permiso "{permission}".', { permission: def.permission ?? def.name }));
      const input = parseInput(def.input, p.input);
      // El almacén de la solicitud sale del propio comando (así lo aprueba alguien con ese alcance).
      const target = def.scope ? await def.scope(input, { ...ctx, commandName: p.command }) : {};
      assertScope(ctx.actor, target);
      const [dup] = await ctx.tx`SELECT id FROM wms.approval_request WHERE org_id = ${ctx.orgId} AND status = 'pending'
        AND command_name = ${p.command} AND requested_by = ${ctx.actor.id} AND impact->>'proposalId' = ${i.proposalId}`;
      if (dup) throw conflict(t('Ya hay una solicitud pendiente para esta propuesta.'));
      const reason = t('Propuesta del asistente confirmada en producción: {resumen}', { resumen: p.resumen }).slice(0, 500);
      const [req] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.approval_request (org_id, warehouse_id, command_name, payload, reason, impact, requested_by)
        VALUES (${ctx.orgId}, ${target.warehouseId ?? null}, ${p.command}, ${ctx.tx.json(input as never)}, ${reason},
                ${ctx.tx.json({ proposalId: i.proposalId, proposedByAi: true } as never)}, ${ctx.actor.id ?? '00000000-0000-0000-0000-000000000000'})
        RETURNING id`;
      await ctx.audit('approval.requested', 'approval_request', req!.id, null, { command: p.command, reason, proposalId: i.proposalId });
      await ctx.emit('approval.requested', { approvalId: req!.id, command: p.command, reason });
      return { approvalId: req!.id, reason };
    },
  });

  // Lo que usa el asistente para "¿por qué falló mi…?" cuando la persona no
  // tiene support.view: SOLO sus propios comandos que fallaron. Pasa por
  // runQuery (permiso, RLS por organización) como cualquier consulta.
  r.query({
    name: 'view.my_command_failures',
    description: m('Tus propios comandos que fallaron en los últimos 7 días (sin su entrada: puede traer datos sensibles). Con traceId, solo los de ese código de rastreo.'),
    permission: 'me.view',
    input: z.object({ traceId: z.string().regex(/^[0-9a-f]{8,32}$/i).optional(), limit: z.number().int().min(1).max(50).default(20) }),
    async handler(ctx, i) {
      if (!ctx.actor.id) return [];
      const prefijo = i.traceId ? `${i.traceId.toLowerCase()}%` : null;
      return ctx.db`
        SELECT f.command_name, f.error_code, f.error_message, f.created_at, f.trace_id, u.username
        FROM wms.command_failure f LEFT JOIN wms.app_user u ON u.id = f.actor_id
        WHERE f.org_id = ${ctx.orgId} AND f.actor_id = ${ctx.actor.id}
          AND f.created_at > now() - interval '7 days'
          AND (${prefijo}::text IS NULL OR f.trace_id LIKE ${prefijo ?? ''})
        ORDER BY f.created_at DESC LIMIT ${i.limit}`;
    },
  });

  r.query({
    name: 'view.ai_chat_log',
    description: m('Bitácora del asistente: preguntas, herramientas usadas, propuestas, confirmaciones, resultados y bloqueos (lo que el servidor frenó). Sin el permiso de auditoría solo ves lo tuyo.'),
    input: z.object({
      sessionId: z.string().uuid().optional(),
      username: z.string().optional(),
      kind: z.enum(['turno', 'propuesta', 'confirmacion', 'plan_escenarios', 'corrida_escenarios', 'bloqueo']).optional(),
      limit: z.number().int().min(1).max(500).default(100),
    }),
    async handler(ctx, i) {
      const all = hasPermission(ctx.actor.permissions, 'view.audit');
      return ctx.db`
        SELECT l.id, l.created_at, u.username, l.kind, l.intent, l.message, l.tools, l.proposal, l.confirmation, l.result,
               l.status, l.provider, l.model, l.sent_external, l.trace_id, l.session_id, l.parent_id
        FROM wms.ai_chat_log l LEFT JOIN wms.app_user u ON u.id = l.actor_id
        WHERE l.org_id = ${ctx.orgId}
          AND (${all} OR l.actor_id IS NOT DISTINCT FROM ${ctx.actor.id})
          AND (${i.sessionId ?? null}::uuid IS NULL OR l.session_id = ${i.sessionId ?? null})
          AND (${i.username ?? null}::text IS NULL OR u.username = ${i.username ?? null})
          AND (${i.kind ?? null}::text IS NULL OR l.kind = ${i.kind ?? null})
        ORDER BY l.created_at DESC, l.id LIMIT ${i.limit}`;
    },
  });
}
