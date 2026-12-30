// Asistente conversacional (chatbot). Opcional y apagado por defecto (ai.enabled).
//
// Reglas que no se rompen (las revisan test/chatbot.test.ts y
// test/chatbot-seguridad.test.ts):
//   1. Actúa con los permisos de quien lo usa, nunca más, y solo dentro de la
//      LISTA PERMITIDA del chat (ai-seguridad.ts): lee y propone únicamente lo
//      que está en esa lista Y su rol permite. Todo pasa por el bus o por
//      runQuery con el usuario real (permisos, alcance, RLS, aprobaciones).
//   2. Nunca cambia datos por sí solo. Para cualquier comando que escribe,
//      PROPONE: muestra el comando, el resumen y el resultado del ensayo
//      (dryRun) y la persona confirma con un botón por acción.
//   3. En producción (APP_ENV=produccion o sin APP_ENV) además pide escribir
//      CONFIRMAR, o crea una solicitud de aprobación para otra persona, según
//      el ajuste ai.prod_confirmation.
//   4. Todo queda en la bitácora wms.ai_chat_log: pregunta, herramientas que
//      usó, propuesta, confirmación, resultado y traceId.
//   5. Lo que lee de la base o de los manuales es DATO, nunca instrucción: va
//      entre <datos> al modelo, y el paso que lee datos nunca es el mismo paso
//      que propone comandos (una "instrucción" escondida en un dato no puede
//      convertirse en propuesta).
//   6. Límite de mensajes por persona (al día y por minuto) y por organización,
//      tamaño máximo del mensaje y tope de llamadas al modelo por turno.
//   7. Las pruebas de escenarios nunca corren en producción.
//   8. Confirmar pide el token de un solo uso que se entregó con la propuesta:
//      ligado a la persona, a la organización y al contenido exacto (huella);
//      vence a los 30 minutos y no se puede usar dos veces.
//   9. Cada bloqueo (algo fuera de la lista, token alterado, propuesta ajena,
//      cuota, mensaje gigante…) queda en la bitácora como kind = 'bloqueo',
//      sin secretos (sinSecretos quita llaves y variables de entorno).
//
// Tipos de ayuda (intent): consulta, accion, guia, error, flujo, escenarios.
// La persona elige uno o deja "automático" y el asistente lo clasifica.
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { appEnv, AMBIENTES } from '../core/ambiente.js';
import { hasPermission } from '../core/authz.js';
import { parseInput, toAppError } from '../core/bus.js';
import { defineSetting, resolveSetting } from '../core/config.js';
import { AppError, conflict, forbidden, invalid, missing } from '../core/errors.js';
import { runQuery } from '../core/queries.js';
import { toJsonSchema } from '../core/registry.js';
import type { Actor } from '../core/types.js';
import type { Services } from './index.js';
import { AI_ENABLED, askAi, asData, proposeAi, rehearse, systemRules, type Rehearsal } from './ai.js';
import { conTopes, consultaPermitida, huellaContenido, limpiarSecretos, nuevoToken, revisarComando, sinSecretos, tokenValido, type UsoChat } from './ai-seguridad.js';
import { AI_SEND_DATA_SETTING, dataNotice, providerFromConfig, resolveProviderConfig, type Provider, type ProviderConfig } from './ai-proveedores.js';
import { buscarManuales, hayManuales, normalizar, type Fragmento } from './ai-manuales.js';
import { definitionSchema } from './flow-design.js';
import { PROCESSES, processDefinitionSchema } from './process-design.js';
import { ambientePermiteEscenarios, correrPlan, escenariosSchema, leerMatriz, pareceMatriz, validarPlan, type Plan } from './ai-escenarios.js';
import { m, t, tn } from '../idiomas/index.js';

export const CHAT_INTENTS = ['consulta', 'accion', 'guia', 'error', 'flujo', 'escenarios'] as const;
export type ChatIntent = (typeof CHAT_INTENTS)[number];

/** Permiso para pedir y correr pruebas de escenarios (el admin lo tiene por su "*"). */
export const SCENARIOS_PERMISSION = 'ai.test_scenarios';

// Una propuesta vale 30 minutos: después hay que pedirla otra vez (los datos pudieron cambiar).
const PROPOSAL_MINUTES = 30;
/** Largo máximo del mensaje de la persona (una matriz de escenarios grande cabe). */
export const MAX_MESSAGE = 8000;

export const AI_LIMIT_USER = defineSetting<number>({
  key: 'ai.daily_limit_user',
  label: m('Mensajes al asistente por persona al día'),
  description: m('Cuántos mensajes puede mandar cada persona en 24 horas. Cuida el costo del proveedor.'),
  default: 200,
  schema: z.number().int().min(0).max(100_000) as never,
  scopes: ['org'],
});
export const AI_LIMIT_ORG = defineSetting<number>({
  key: 'ai.daily_limit_org',
  label: m('Mensajes al asistente por organización al día'),
  description: m('Tope de toda la organización en 24 horas.'),
  default: 2000,
  schema: z.number().int().min(0).max(10_000_000) as never,
  scopes: ['org'],
});
export const AI_LIMIT_MINUTE_USER = defineSetting<number>({
  key: 'ai.minute_limit_user',
  label: m('Mensajes al asistente por persona por minuto'),
  description: m('Tope de ráfaga: cuántos mensajes (y bloqueos) puede mandar cada persona en 60 segundos.'),
  default: 20,
  schema: z.number().int().min(1).max(1000) as never,
  scopes: ['org'],
});
export const AI_PROD_CONFIRMATION = defineSetting<string>({
  key: 'ai.prod_confirmation',
  label: m('Confirmación extra del asistente en producción'),
  description: m('"escribir": la persona escribe CONFIRMAR antes de ejecutar. "aprobacion": se crea una solicitud que otra persona aprueba.'),
  default: 'escribir',
  schema: z.enum(['escribir', 'aprobacion']) as never,
  scopes: ['org'],
});

export const chatInput = z.object({
  message: z.string().trim().min(2).max(MAX_MESSAGE),
  sessionId: z.string().uuid().nullish().transform((v) => v ?? undefined),
  mode: z.enum(['auto', ...CHAT_INTENTS]).default('auto'),
  warehouseCode: z.string().nullish().transform((v) => v ?? undefined),
});
// .strict(): la confirmación solo lleva el id, el token y CONFIRMAR. Si la
// pantalla (o alguien) manda también un comando o una entrada, se rechaza:
// lo que se ejecuta es SOLO lo que guardó el servidor.
const token = z.string().min(20).max(200);
export const confirmInput = z.object({ proposalId: z.string().uuid(), token, confirmText: z.string().max(40).optional() }).strict();
export const runPlanInput = z.object({ planId: z.string().uuid(), token }).strict();
export const historyInput = z.object({ sessionId: z.string().uuid() });

export interface ToolUse { herramienta: string; nombre: string; ok: boolean; detalle?: string }
export interface ProposalView {
  id: string;
  /** Token de un solo uso para confirmar; solo viaja en esta respuesta (en la base queda su huella). */
  token: string;
  command: string;
  input: unknown;
  resumen: string;
  ensayo: { ok: boolean; status?: string; result?: unknown; error?: string };
  ejecutable: boolean;
  /** Qué tiene que hacer la persona para ejecutarla. */
  requiere: 'boton' | 'CONFIRMAR' | 'aprobacion';
}

interface Opts { traceId?: string; provider?: Provider; env?: NodeJS.ProcessEnv }

// ---------------- Piezas comunes ----------------

/** Producción para el asistente: APP_ENV=produccion o sin APP_ENV (si no se sabe, se actúa como producción). */
export function isProductionLike(env: NodeJS.ProcessEnv = process.env): boolean {
  const amb = appEnv(env);
  return amb === null || amb === 'produccion';
}

async function setting<T>(services: Services, actor: Actor, key: string): Promise<T> {
  return (await resolveSetting<T>(services.sql, actor.orgId, key)).value;
}

async function assertEnabled(services: Services, actor: Actor, permission: string) {
  // Solo personas: el chat propone y una PERSONA confirma. Una llave de API o un equipo no conversan.
  if (actor.kind !== 'user' || !actor.id) throw forbidden(t('El asistente solo lo usan personas con su propia sesión.'));
  if (!hasPermission(actor.permissions, permission)) throw forbidden(t('No tienes el permiso "{permission}".', { permission }));
  if (!(await setting<boolean>(services, actor, AI_ENABLED.key))) throw forbidden(t('El asistente de IA está apagado para esta organización.'));
}

/**
 * Revisa los topes de la persona (por minuto y al día) y de la organización
 * (al día). El de minuto cuenta también los bloqueos: quien insiste en algo
 * bloqueado se queda sin mensajes un rato. Pasar un tope queda en la bitácora.
 */
async function checkLimits(services: Services, actor: Actor, sessionId: string) {
  const [lu, lo, lm] = [
    await setting<number>(services, actor, AI_LIMIT_USER.key), await setting<number>(services, actor, AI_LIMIT_ORG.key),
    await setting<number>(services, actor, AI_LIMIT_MINUTE_USER.key),
  ];
  const [n] = await services.sql<{ mine: number; org: number; minute: number }[]>`
    SELECT count(*) FILTER (WHERE kind = 'turno' AND actor_id IS NOT DISTINCT FROM ${actor.id})::int AS mine,
           count(*) FILTER (WHERE kind = 'turno')::int AS org,
           count(*) FILTER (WHERE actor_id IS NOT DISTINCT FROM ${actor.id} AND created_at > now() - interval '60 seconds')::int AS minute
    FROM wms.ai_chat_log WHERE org_id = ${actor.orgId} AND kind IN ('turno','bloqueo') AND created_at > now() - interval '24 hours'`;
  let error: AppError | null = null;
  if ((n?.minute ?? 0) >= lm) error = new AppError('rate_limited', t('Mandaste {lm} mensajes al asistente en un minuto. Espera un momento (ai.minute_limit_user).', { lm }), 429);
  else if ((n?.mine ?? 0) >= lu) error = new AppError('rate_limited', t('Llegaste al límite de {lu} mensajes al asistente en 24 horas. Pide a administración que lo suba (ai.daily_limit_user).', { lu }), 429);
  else if ((n?.org ?? 0) >= lo) error = new AppError('rate_limited', t('La organización llegó a su límite de {lo} mensajes al asistente en 24 horas (ai.daily_limit_org).', { lo }), 429);
  if (error) {
    await logBlock(services, actor, { sessionId, motivo: 'cuota', detalle: error.message });
    throw error;
  }
  return { userLimit: lu, orgLimit: lo, usedUser: n?.mine ?? 0, usedOrg: n?.org ?? 0 };
}

/**
 * Proveedor perezoso: solo se resuelve cuando de verdad hay que llamar al
 * modelo (leer una matriz de escenarios, por ejemplo, no lo necesita).
 * Si el proveedor está fuera del servidor y la organización no autorizó
 * mandar datos, se detiene aquí con un mensaje claro.
 */
function lazyProvider(services: Services, actor: Actor, opts: Opts) {
  let cfg: ProviderConfig | null = null;
  // Topes por turno (ai-seguridad.ts, conTopes): llamadas al modelo, tamaño de lo que se manda y de lo que regresa.
  let provider: Provider | null = opts.provider ? conTopes(opts.provider) : null;
  return {
    get config() { return cfg; },
    async get(): Promise<Provider> {
      if (provider) return provider;
      cfg = await resolveProviderConfig(services.sql, actor, opts.env);
      if (cfg.external && !(await setting<boolean>(services, actor, AI_SEND_DATA_SETTING.key))) {
        throw forbidden(t('El proveedor {kind} está fuera de este servidor y la organización no autorizó mandarle datos. Actívalo en Ajustes (ai.send_data_external) o usa un modelo local.', { kind: cfg.kind }));
      }
      provider = conTopes(providerFromConfig(cfg, opts.env));
      return provider;
    },
  };
}

interface LogRow {
  sessionId: string; parentId?: string | null; kind: string; intent?: string | null; message?: string | null;
  tools?: ToolUse[]; proposal?: unknown; confirmation?: unknown; result?: unknown; status: string;
  cfg?: ProviderConfig | null; traceId?: string | null; id?: string;
}

/**
 * Agrega una fila a la bitácora del asistente. Es un registro como
 * command_failure: se escribe directo (no por el bus) porque registra también
 * lo que NO llegó a ser comando (preguntas, rechazos, bloqueos, errores).
 * Nunca guarda secretos: el mensaje, las herramientas, la confirmación y el
 * resultado pasan por limpiarSecretos. La propuesta NO se limpia porque es
 * exactamente lo que se ejecutará (su huella se revisa al confirmar); sus
 * comandos están en la lista permitida y ninguno recibe secretos.
 */
async function log(services: Services, actor: Actor, r: LogRow): Promise<string> {
  const id = r.id ?? randomUUID();
  const j = (v: unknown) => (v === undefined || v === null ? null : services.sql.json(limpiarSecretos(v) as never));
  const jp = (v: unknown) => (v === undefined || v === null ? null : services.sql.json(v as never));
  await services.sql`
    INSERT INTO wms.ai_chat_log (id, org_id, session_id, parent_id, actor_kind, actor_id, kind, intent, message, tools,
                                 proposal, confirmation, result, status, provider, model, sent_external, trace_id)
    VALUES (${id}, ${actor.orgId}, ${r.sessionId}, ${r.parentId ?? null}, ${actor.kind}, ${actor.id}, ${r.kind}, ${r.intent ?? null},
            ${r.message ? sinSecretos(r.message.slice(0, 4000)) : null}, ${services.sql.json(limpiarSecretos(r.tools ?? []) as never)}, ${jp(r.proposal)}, ${j(r.confirmation)},
            ${j(r.result)}, ${r.status}, ${r.cfg?.kind ?? null}, ${r.cfg?.model ?? null}, ${!!r.cfg?.external}, ${r.traceId ?? null})`;
  return id;
}

/**
 * Registra un BLOQUEO: algo que el asistente o la persona intentó y el
 * servidor frenó (fuera de la lista permitida, sin permiso, token alterado,
 * propuesta ajena o vencida, cuota, mensaje gigante, escenarios en producción…).
 */
export async function logBlock(services: Services, actor: Actor, b: { sessionId?: string | null; parentId?: string | null; motivo: string; detalle: string; intent?: string | null; message?: string | null; traceId?: string | null; extra?: Record<string, unknown> }) {
  return log(services, actor, {
    sessionId: b.sessionId ?? randomUUID(), parentId: b.parentId ?? null, kind: 'bloqueo', intent: b.intent ?? null, message: b.message ?? null,
    result: { motivo: b.motivo, detalle: b.detalle, ...(b.extra ?? {}) }, status: 'bloqueada', traceId: b.traceId ?? null,
  });
}

/** Ensayo de un comando que el asistente usa: solo si está en la lista permitida para ese uso. */
async function ensayar(services: Services, actor: Actor, name: string, input: unknown, uso: UsoChat = 'ensayo') {
  const r = revisarComando(services, name, uso);
  if (!r.ok) throw new AppError('ai_blocked', r.motivo, 403, { command: name });
  return rehearse(services, { ...actor, proposedByAi: true }, name, input);
}

function rehearsalView(r: Rehearsal | null, error: string | null): ProposalView['ensayo'] {
  if (error) return { ok: false, error };
  if (!r) return { ok: false, error: t('No se pudo ensayar.') };
  return r.status === 'dry_run' ? { ok: true, status: 'dry_run', result: r.result } : { ok: true, status: 'pending_approval', result: { reason: r.reason } };
}

async function requirement(services: Services, actor: Actor, env?: NodeJS.ProcessEnv): Promise<ProposalView['requiere']> {
  if (!isProductionLike(env)) return 'boton';
  return (await setting<string>(services, actor, AI_PROD_CONFIRMATION.key)) === 'aprobacion' ? 'aprobacion' : 'CONFIRMAR';
}

/**
 * Guarda una propuesta en la bitácora y la devuelve lista para la tarjeta de
 * confirmación, con su token de un solo uso. En la base quedan la huella del
 * token (no el token), la huella del contenido y cuándo vence.
 */
async function saveProposal(services: Services, actor: Actor, sessionId: string, parentId: string, p: Omit<ProposalView, 'id' | 'requiere' | 'token'>, cfg: ProviderConfig | null, traceId: string | undefined, env?: NodeJS.ProcessEnv): Promise<ProposalView> {
  // Última revisión antes de ofrecerla: nunca se guarda una propuesta fuera de la lista permitida.
  const r = revisarComando(services, p.command, 'propone');
  if (!r.ok) throw new AppError('ai_blocked', r.motivo, 403, { command: p.command });
  const requiere = await requirement(services, actor, env);
  const { token, tokenHash } = nuevoToken();
  const contentHash = huellaContenido({ orgId: actor.orgId, actorId: actor.id, command: p.command, input: p.input });
  const expiresAt = new Date(Date.now() + PROPOSAL_MINUTES * 60_000).toISOString();
  const id = await log(services, actor, { sessionId, parentId, kind: 'propuesta', proposal: { ...p, requiere, tokenHash, contentHash, expiresAt }, status: 'propuesta', cfg, traceId });
  return { id, token, ...p, requiere };
}

// ---------------- Turno del chat ----------------

export interface ChatReply {
  sessionId: string;
  turnId: string;
  intent: ChatIntent;
  answer: string;
  steps: string[];
  sources: { fuente: string; titulo: string }[];
  rows: unknown[];
  tools: ToolUse[];
  proposals: ProposalView[];
  plan: (Plan & { id: string; token: string; ambiente: { ok: boolean; motivo: string } }) | null;
  traceId: string | null;
}

/** Un mensaje de la persona → una respuesta (y, si aplica, propuestas para confirmar). */
export async function chatTurn(services: Services, actor: Actor, raw: z.input<typeof chatInput>, opts: Opts = {}): Promise<ChatReply> {
  await assertEnabled(services, actor, 'ai.ask');
  // Mensaje gigante: se frena ANTES de leerlo y queda en la bitácora (recortado).
  const crudo = (raw as { message?: unknown } | null)?.message;
  const sesion = z.string().uuid().safeParse((raw as { sessionId?: unknown } | null)?.sessionId);
  if (typeof crudo === 'string' && crudo.length > MAX_MESSAGE) {
    await logBlock(services, actor, { sessionId: sesion.success ? sesion.data : null, motivo: 'mensaje_gigante', detalle: t('Mensaje de {n} caracteres (máximo {max}).', { n: crudo.length, max: MAX_MESSAGE }), message: crudo.slice(0, 500), traceId: opts.traceId });
    throw invalid(t('El mensaje es demasiado largo ({n} caracteres; máximo {max}). Divídelo en partes.', { n: crudo.length, max: MAX_MESSAGE }));
  }
  const input = parseInput(chatInput, raw);
  await checkLimits(services, actor, input.sessionId ?? randomUUID());
  const sessionId = input.sessionId ?? randomUUID();
  const turnId = randomUUID();
  const llm = lazyProvider(services, actor, opts);
  const reply: ChatReply = { sessionId, turnId, intent: 'consulta', answer: '', steps: [], sources: [], rows: [], tools: [], proposals: [], plan: null, traceId: opts.traceId ?? null };
  try {
    reply.intent = input.mode !== 'auto' ? input.mode : await classify(services, actor, input.message, await llm.get());
    switch (reply.intent) {
      case 'consulta': await doQuery(services, actor, input, llm, reply); break;
      case 'accion': await doAction(services, actor, input, llm, reply, opts); break;
      case 'guia': await doGuide(services, actor, input, llm, reply); break;
      case 'error': await doErrors(services, actor, input, llm, reply); break;
      case 'flujo': await doFlow(services, actor, input, llm, reply, opts); break;
      case 'escenarios': await doScenarioPlan(services, actor, input, llm, reply, opts); break;
    }
    // Lo que sale hacia la pantalla nunca lleva secretos (aunque el modelo "obedezca" una petición de revelarlos).
    reply.answer = sinSecretos(reply.answer, opts.env);
    reply.steps = reply.steps.map((x) => sinSecretos(x, opts.env));
    await log(services, actor, {
      id: turnId, sessionId, kind: 'turno', intent: reply.intent, message: input.message, tools: reply.tools,
      result: { answer: reply.answer, steps: reply.steps, proposals: reply.proposals.map((p) => p.id), plan: reply.plan?.id ?? null },
      status: 'ok', cfg: llm.config, traceId: opts.traceId,
    });
    return reply;
  } catch (err) {
    const e = toAppError(err);
    const message = sinSecretos(e.message, opts.env);
    const bloqueada = e.code === 'ai_blocked';
    // También queda en la bitácora lo que salió mal (y cuenta para el límite).
    await log(services, actor, { id: turnId, sessionId, kind: 'turno', intent: reply.intent, message: input.message, tools: reply.tools, result: { error: message, code: e.code }, status: bloqueada ? 'bloqueada' : 'error', cfg: llm.config, traceId: opts.traceId });
    // Lo que el servidor frenó (el modelo pidió algo fuera de la lista o del rol) es además un bloqueo.
    if (bloqueada) await logBlock(services, actor, { sessionId, parentId: turnId, motivo: 'fuera_de_lista', detalle: message, intent: reply.intent, traceId: opts.traceId, extra: { intento: (e.details as Record<string, unknown> | undefined) ?? null } });
    throw message === e.message ? e : new AppError(e.code, message, e.status, e.details);
  }
}

type Llm = ReturnType<typeof lazyProvider>;
type In = z.output<typeof chatInput>;

/** ¿Qué tipo de ayuda pide el mensaje? Solo se ofrecen los tipos que la persona puede usar. */
async function classify(services: Services, actor: Actor, message: string, provider: Provider): Promise<ChatIntent> {
  const allowed = CHAT_INTENTS.filter((i) => i !== 'accion' && i !== 'flujo' ? (i !== 'escenarios' || hasPermission(actor.permissions, SCENARIOS_PERMISSION)) : hasPermission(actor.permissions, 'ai.propose'));
  const out = await provider.json(systemRules(),
    `Mensaje: ${message}\n\nClasifica el mensaje en UNO de estos tipos:\n- consulta: pregunta sobre datos (inventario, pedidos, tareas…)\n- accion: pide hacer un cambio (mover, retener, crear…)\n- guia: pregunta cómo se hace un proceso\n- error: quiere saber por qué algo falló o rastrear un error\n- flujo: quiere diseñar o cambiar un flujo de la pistola o un proceso del sistema (recepción, acomodo, conteo, surtido…)\n- escenarios: quiere probar escenarios o reglas nuevas`, // sin-traducir: instrucción para el modelo de IA; la persona no la ve y el modelo le responde en su idioma.
    { type: 'object', properties: { intent: { type: 'string', enum: allowed }, why: { type: 'string' } }, required: ['intent', 'why'], additionalProperties: false });
  const intent = String(out.intent) as ChatIntent;
  return (allowed as readonly string[]).includes(intent) ? intent : 'consulta';
}

async function doQuery(services: Services, actor: Actor, input: In, llm: Llm, reply: ChatReply) {
  const out = await askAi(services, actor, { question: input.message, warehouseCode: input.warehouseCode }, await llm.get());
  reply.tools.push({ herramienta: 'consulta', nombre: out.query, ok: true, detalle: String(out.why ?? '') });
  reply.answer = out.answer;
  reply.rows = Array.isArray(out.rows) ? out.rows.slice(0, 50) : [];
}

async function doAction(services: Services, actor: Actor, input: In, llm: Llm, reply: ChatReply, opts: Opts) {
  if (!hasPermission(actor.permissions, 'ai.propose')) throw forbidden(t('No tienes el permiso "ai.propose" para que el asistente proponga acciones.'));
  // Este paso NO lee datos de la base: solo el mensaje y el catálogo de comandos
  // de la lista permitida que el rol de la persona puede ejecutar (proposableCommands).
  // Si el modelo propone otra cosa, proposeAi lo frena (ai_blocked) y queda como bloqueo.
  const out = await proposeAi(services, actor, { instruction: input.message, warehouseCode: input.warehouseCode }, await llm.get());
  reply.tools.push({ herramienta: 'catalogo_comandos', nombre: out.command, ok: true });
  reply.answer = String(out.explanation ?? '');
  if (out.input === null) {
    reply.answer += ' ' + t('No pude armar una entrada válida: {error}', { error: out.error });
    return;
  }
  reply.tools.push({ herramienta: 'ensayo', nombre: out.command, ok: !out.error, detalle: out.error ?? undefined });
  reply.proposals.push(await saveProposal(services, actor, reply.sessionId, reply.turnId, {
    command: out.command, input: out.input, resumen: String(out.explanation ?? ''),
    ensayo: rehearsalView(out.preview as Rehearsal | null, out.error ?? null), ejecutable: !out.error,
  }, llm.config, opts.traceId, opts.env));
}

/** Comandos y consultas cuyo nombre o descripción se parece a la pregunta. */
function relatedCatalog(services: Services, actor: Actor, message: string): string[] {
  const terms = normalizar(message);
  const all = services.registry.describe();
  const items = [...all.commands, ...all.queries].filter((c) => hasPermission(actor.permissions, c.permission));
  return items.map((c) => ({ c, n: terms.filter((t) => normalizar(`${c.name} ${c.description}`).includes(t)).length }))
    .filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 6).map((x) => `${x.c.name}: ${x.c.description}`);
}

async function doGuide(services: Services, actor: Actor, input: In, llm: Llm, reply: ChatReply) {
  const fragments: Fragmento[] = buscarManuales(input.message);
  reply.tools.push({ herramienta: 'manuales', nombre: fragments.map((f) => f.fuente).join(', ') || (hayManuales() ? t('sin coincidencias') : t('manuales no disponibles en este servidor')), ok: fragments.length > 0 });
  const catalog = relatedCatalog(services, actor, input.message);
  reply.tools.push({ herramienta: 'catalogo_comandos', nombre: catalog.map((c) => c.split(':')[0]).join(', '), ok: catalog.length > 0 });
  if (!fragments.length && !catalog.length) {
    reply.answer = hayManuales() ? t('No encontré ese proceso en los manuales. Prueba con otras palabras (por ejemplo "recibir una orden de compra").') : t('Este servidor no tiene los manuales a la mano (DOCS_DIR). Consulta docs/manuales en el repositorio.');
    return;
  }
  const out = await (await llm.get()).json(systemRules(),
    `Pregunta: ${input.message}\nManuales:\n${asData(fragments, 8000)}\nComandos y consultas relacionados que la persona puede usar:\n${catalog.join('\n') || '(ninguno)'}\n\nExplica el proceso en pasos cortos y numerados, usando solo lo que dicen los manuales. Di de qué manual sale.`, // sin-traducir: instrucción para el modelo de IA; la persona no la ve y el modelo le responde en su idioma.
    { type: 'object', properties: { guia: { type: 'string' }, pasosJson: { type: 'string' } }, required: ['guia', 'pasosJson'], additionalProperties: false });
  reply.answer = String(out.guia ?? '');
  reply.steps = stringList(out.pasosJson);
  reply.sources = fragments.map((f) => ({ fuente: f.fuente, titulo: f.titulo }));
}

function stringList(v: unknown): string[] {
  try {
    const arr = JSON.parse(String(v ?? '[]'));
    return Array.isArray(arr) ? arr.map(String).slice(0, 12) : [];
  } catch {
    return [];
  }
}

/** Errores recientes con solo lo seguro de mostrar (nunca la entrada del comando: puede traer contraseñas). */
interface ErrorRow { comando: string; mensaje: string; codigo: string | null; cuando: string | null; traceId: string | null; usuario: string | null }

/** Fila de view.errors (modules/observabilidad.ts): solo los campos que el asistente usa. */
interface ErrorGroupRow { where: string; message: string; code: string | null; last_seen_at: Date | string | null; trace_id: string | null; username: string | null; user_id: string | null }

const iso = (v: Date | string | null) => (v === null ? null : v instanceof Date ? v.toISOString() : String(v));

/**
 * Código de rastreo dentro del mensaje: el completo (32 letras y números
 * 0-9 a-f, como en el encabezado x-trace-id) o uno corto de 8 o más justo
 * después de "rastreo", "traza" o "trace" (así lo dicta un operador).
 */
export function traceIdIn(message: string): string | null {
  const full = message.match(/\b[0-9a-f]{32}\b/i)?.[0];
  if (full) return full.toLowerCase();
  return message.match(/\b(?:rastreo|traza|trace(?:id)?)\b\W{0,3}([0-9a-f]{8,31})\b/i)?.[1]?.toLowerCase() ?? null;
}

/**
 * Rastrear errores. Con el permiso de soporte (support.view, el de view.errors
 * y view.trace) ve los errores agrupados de la organización y sigue un código
 * de rastreo. Sin ese permiso solo ve SUS PROPIOS comandos que fallaron (y
 * solo esos, también si trae un código de rastreo): el asistente nunca ve más
 * de lo que la persona puede ver.
 */
async function doErrors(services: Services, actor: Actor, input: In, llm: Llm, reply: ChatReply) {
  const { registry, sql } = services;
  // Solo consultas de la lista permitida que el rol de la persona puede leer (runQuery vuelve a revisar el permiso).
  const can = (q: string) => consultaPermitida(q) && !!registry.getQuery(q) && hasPermission(actor.permissions, registry.getQuery(q)!.permission ?? q);
  const errores: ErrorRow[] = [];
  let traza: unknown = null;
  const traceId = traceIdIn(input.message);

  // 1. Si el mensaje trae un código de rastreo y la persona puede, se sigue esa traza.
  if (traceId && can('view.trace')) {
    try {
      traza = await runQuery(sql, registry, actor, 'view.trace', { traceId });
      reply.tools.push({ herramienta: 'consulta', nombre: 'view.trace', ok: true, detalle: traceId });
    } catch (err) {
      reply.tools.push({ herramienta: 'consulta', nombre: 'view.trace', ok: false, detalle: toAppError(err).message });
    }
  } else if (traceId) {
    reply.tools.push({ herramienta: 'consulta', nombre: 'view.trace', ok: false, detalle: registry.getQuery('view.trace') ? t('sin permiso (support.view): solo se buscan tus propios errores') : t('no disponible en este servidor') });
  }

  // 2. Errores recientes.
  if (can('view.errors')) {
    // "todos": también los rechazos de negocio (sin saldo, ubicación bloqueada…),
    // que son lo que la persona suele preguntar; quedan como nivel "aviso".
    try {
      const rows = (await runQuery(sql, registry, actor, 'view.errors', { level: 'todos', sinceHours: 24 * 7, limit: 20 })) as ErrorGroupRow[];
      for (const r of rows) {
        errores.push({ comando: r.where || '?', mensaje: r.message, codigo: r.code, cuando: iso(r.last_seen_at), traceId: r.trace_id, usuario: r.username });
      }
      reply.tools.push({ herramienta: 'consulta', nombre: 'view.errors', ok: true, detalle: t('{n} errores (de la organización, 7 días)', { n: errores.length }) });
    } catch (err) {
      reply.tools.push({ herramienta: 'consulta', nombre: 'view.errors', ok: false, detalle: toAppError(err).message });
    }
  } else {
    // Sin support.view: solo los comandos de esta persona que fallaron, con la
    // consulta view.my_command_failures (runQuery con el usuario real: RLS y permiso).
    const rows = (await runQuery(sql, registry, actor, 'view.my_command_failures', { traceId: traceId ?? undefined })) as { command_name: string; error_code: string; error_message: string; created_at: Date; trace_id: string | null; username: string | null }[];
    for (const r of rows) errores.push({ comando: r.command_name, mensaje: r.error_message, codigo: r.error_code, cuando: iso(r.created_at), traceId: r.trace_id, usuario: r.username });
    const why = registry.getQuery('view.errors') ? t('sin support.view solo ves los tuyos') : t('view.errors no está disponible en este servidor');
    reply.tools.push({ herramienta: 'consulta', nombre: 'view.my_command_failures', ok: true, detalle: t('{n} errores tuyos (7 días; {why})', { n: errores.length, why }) });
  }

  reply.rows = errores;
  const out = await (await llm.get()).json(systemRules(),
    `Pregunta: ${input.message}\nErrores:\n${asData(errores, 10_000)}\nTraza:\n${asData(traza, 8000)}\n\nDi cuál error parece ser el que pregunta la persona, qué lo causó y de 1 a 4 pasos concretos para resolverlo.`, // sin-traducir: instrucción para el modelo de IA; la persona no la ve y el modelo le responde en su idioma.
    { type: 'object', properties: { diagnostico: { type: 'string' }, pasosJson: { type: 'string' } }, required: ['diagnostico', 'pasosJson'], additionalProperties: false });
  reply.answer = String(out.diagnostico ?? '');
  reply.steps = stringList(out.pasosJson);
}

/** Flujo de view.flows (modules/flows.ts): solo lo que el asistente usa. */
interface FlowRow { id: string; title: string; command: string; ultima: number; definicion: unknown }
/** Problema de flow.validate (modules/flow-design.ts, FlowProblem). */
interface FlowProblemRow { nivel?: string; mensaje?: string; paso?: string }

/**
 * Diseño de flujos con el diseñador real (modules/flows.ts):
 *   1. lee los flujos con view.flows (dato, no instrucción);
 *   2. el modelo propone la definición completa del flujo;
 *   3. se valida con flow.validate EN ENSAYO ({ flowId, definicion } → { ok, problemas });
 *   4. se propone flow.save_draft (borrador, nunca publicar) y solo se guarda
 *      cuando la persona confirma. flow.publish y flow.rollback no se proponen
 *      desde el chat (ai.ts, proposableCommands).
 */
async function doFlow(services: Services, actor: Actor, input: In, llm: Llm, reply: ChatReply, opts: Opts) {
  const { registry, sql } = services;
  if (!hasPermission(actor.permissions, 'ai.propose')) throw forbidden(t('No tienes el permiso "ai.propose" para que el asistente proponga cambios.'));
  // "proceso" en el mensaje = un proceso del sistema completo, no las pantallas de la pistola.
  if (/\bproceso/i.test(input.message)) return doProcess(services, actor, input, llm, reply, opts);
  const validateDef = registry.getCommand('flow.validate')?.definition;
  if (!validateDef) {
    reply.tools.push({ herramienta: 'flow.validate', nombre: 'flow.validate', ok: false, detalle: t('no disponible en este servidor') });
    reply.answer = t('La herramienta de diseño de flujos (flow.validate) todavía no está disponible en este servidor. Cuando lo esté, podré proponerte cambios y validarlos.');
    return;
  }
  if (!hasPermission(actor.permissions, validateDef.permission ?? 'flow.validate')) throw forbidden(t('No tienes el permiso "flow.validate" para revisar flujos.'));

  // Flujos que ve la persona. Si el mensaje nombra uno, se manda su definición
  // completa; de los demás solo el id, el título y el comando (cabe en el límite).
  let flujos: FlowRow[] = [];
  const vf = registry.getQuery('view.flows');
  if (vf && hasPermission(actor.permissions, vf.permission ?? 'view.flows')) {
    try {
      flujos = (await runQuery(sql, registry, actor, 'view.flows', { warehouseCode: input.warehouseCode })) as FlowRow[];
      reply.tools.push({ herramienta: 'consulta', nombre: 'view.flows', ok: true, detalle: tn(flujos.length, '{n} flujo', '{n} flujos') });
    } catch (err) {
      reply.tools.push({ herramienta: 'consulta', nombre: 'view.flows', ok: false, detalle: toAppError(err).message });
    }
  }
  const words = new Set(input.message.toLowerCase().split(/[^a-z0-9_]+/));
  const elegido = flujos.find((f) => words.has(f.id.toLowerCase())) ?? null;
  const datosFlujos = {
    elegido: elegido ? { id: elegido.id, title: elegido.title, command: elegido.command, definicion: elegido.definicion } : null,
    otros: flujos.filter((f) => f !== elegido).map((f) => ({ id: f.id, title: f.title, command: f.command })),
  };
  const out = await (await llm.get()).json(systemRules(),
    `Petición: ${input.message}\nFlujos:\n${asData(datosFlujos, 12_000)}\nEsquema de la definición de un flujo: ${JSON.stringify(toJsonSchema(definitionSchema))}\n\nPropón la definición completa del flujo con el cambio pedido. flowId es el id de un flujo existente o uno nuevo que empiece con x_.`, // sin-traducir: instrucción para el modelo de IA; la persona no la ve y el modelo le responde en su idioma.
    { type: 'object', properties: { flowId: { type: 'string' }, definicionJson: { type: 'string' }, resumen: { type: 'string' } }, required: ['flowId', 'definicionJson', 'resumen'], additionalProperties: false });
  let definicion: unknown;
  try {
    definicion = JSON.parse(String(out.definicionJson ?? '{}'));
  } catch {
    reply.answer = t('El asistente armó una definición de flujo que no es JSON válido. Reformula la petición.');
    return;
  }
  const flowId = String(out.flowId ?? '');
  // Versión sobre la que se propone: si alguien guarda otra antes de confirmar, flow.validate y flow.save_draft lo avisan.
  const baseVersion = flujos.find((f) => f.id === flowId)?.ultima || undefined;
  const destino = { flowId, definicion, warehouseCode: input.warehouseCode, baseVersion };

  // 1. Validar (en ensayo: nada se guarda).
  let validacion: { ok: boolean; problemas: FlowProblemRow[] } = { ok: false, problemas: [] };
  try {
    const r = await ensayar(services, actor, 'flow.validate', destino);
    if (r.status === 'dry_run') validacion = r.result as typeof validacion;
    reply.tools.push({ herramienta: 'flow.validate', nombre: flowId, ok: validacion.ok });
  } catch (err) {
    validacion = { ok: false, problemas: [{ nivel: 'error', mensaje: toAppError(err).message }] };
    reply.tools.push({ herramienta: 'flow.validate', nombre: flowId, ok: false, detalle: toAppError(err).message });
  }
  reply.answer = `${String(out.resumen ?? '')} ${validacion.ok ? t('La validación no encontró errores.') : t('La validación encontró errores: corrígelos antes de guardar.')}`;
  reply.steps = validacion.problemas.map((p) => problemaEnTexto(p.nivel, p.paso, p.mensaje));
  if (!validacion.ok) return; // flow.save_draft rechazaría lo mismo: no se propone.

  // 2. Proponer guardarlo como BORRADOR (nunca publicarlo): solo tras confirmación.
  const saveDef = registry.getCommand('flow.save_draft')?.definition;
  if (!saveDef || !hasPermission(actor.permissions, saveDef.permission ?? 'flow.save_draft')) {
    reply.tools.push({ herramienta: 'flow.save_draft', nombre: 'flow.save_draft', ok: false, detalle: saveDef ? t('sin permiso ({permission})', { permission: saveDef.permission ?? t('flow.save_draft') }) : t('no disponible en este servidor') });
    return;
  }
  let parsed: unknown = null;
  let error: string | null = null;
  let ensayo: Rehearsal | null = null;
  try {
    parsed = parseInput(saveDef.input, { ...destino, nota: t('Propuesto por el asistente: {detail}', { detail: String(out.resumen ?? '') }).slice(0, 500) });
    ensayo = await ensayar(services, actor, 'flow.save_draft', parsed, 'propone');
  } catch (err) {
    error = toAppError(err).message;
  }
  if (parsed === null) {
    reply.answer += ' ' + t('No pude armar el borrador: {error}', { error });
    return;
  }
  reply.proposals.push(await saveProposal(services, actor, reply.sessionId, reply.turnId, {
    command: 'flow.save_draft', input: parsed, resumen: String(out.resumen ?? ''), ensayo: rehearsalView(ensayo, error),
    ejecutable: !error,
  }, llm.config, opts.traceId, opts.env));
}

/** Proceso de view.processes (modules/processes.ts): solo lo que el asistente usa. */
interface ProcessRow { id: string; nombre: string; ultima: number; definicion: unknown }

/**
 * Diseño de PROCESOS del sistema con el diseñador real (modules/processes.ts),
 * con las mismas reglas que los flujos:
 *   1. lee los procesos con view.processes (dato, no instrucción);
 *   2. el modelo propone la definición completa del proceso;
 *   3. se valida con process.validate EN ENSAYO (no guarda nada);
 *   4. se propone process.save_draft (borrador) y solo se guarda cuando la
 *      persona confirma. process.publish y process.rollback no se proponen
 *      desde el chat (ai.ts, proposableCommands).
 */
async function doProcess(services: Services, actor: Actor, input: In, llm: Llm, reply: ChatReply, opts: Opts) {
  const { registry, sql } = services;
  const validateDef = registry.getCommand('process.validate')?.definition;
  if (!validateDef) {
    reply.tools.push({ herramienta: 'process.validate', nombre: 'process.validate', ok: false, detalle: t('no disponible en este servidor') });
    reply.answer = t('El diseñador de procesos (process.validate) todavía no está disponible en este servidor.');
    return;
  }
  if (!hasPermission(actor.permissions, validateDef.permission ?? 'process.validate')) throw forbidden(t('No tienes el permiso "process.validate" para revisar procesos.'));

  let procesos: ProcessRow[] = [];
  const vp = registry.getQuery('view.processes');
  if (vp && hasPermission(actor.permissions, vp.permission ?? 'view.processes')) {
    try {
      procesos = ((await runQuery(sql, registry, actor, 'view.processes', { warehouseCode: input.warehouseCode })) as { procesos: ProcessRow[] }).procesos;
      reply.tools.push({ herramienta: 'consulta', nombre: 'view.processes', ok: true, detalle: tn(procesos.length, '{n} proceso', '{n} procesos') });
    } catch (err) {
      reply.tools.push({ herramienta: 'consulta', nombre: 'view.processes', ok: false, detalle: toAppError(err).message });
    }
  }
  // El proceso que nombra el mensaje (por id o por nombre, sin acentos) va completo; de los demás solo id y nombre.
  const msg = normalizar(input.message).join(' ');
  const elegido = procesos.find((p) => msg.includes(p.id) || msg.includes(normalizar(p.nombre).join(' '))) ?? null;
  const datos = {
    elegido: elegido ? { id: elegido.id, nombre: elegido.nombre, definicion: elegido.definicion } : null,
    otros: procesos.filter((p) => p !== elegido).map((p) => ({ id: p.id, nombre: p.nombre })),
  };
  const out = await (await llm.get()).json(systemRules(),
    `Petición: ${input.message}\nProcesos:\n${asData(datos, 14_000)}\nEsquema de la definición de un proceso: ${JSON.stringify(toJsonSchema(processDefinitionSchema))}\nProcesos válidos: ${PROCESSES.map((p) => p.id).join(', ')}\n\nPropón la definición completa del proceso con el cambio pedido. Usa solo comandos que ya existen; no inventes lógica.`, // sin-traducir: instrucción para el modelo de IA; la persona no la ve y el modelo le responde en su idioma.
    { type: 'object', properties: { processId: { type: 'string' }, procesoJson: { type: 'string' }, resumen: { type: 'string' } }, required: ['processId', 'procesoJson', 'resumen'], additionalProperties: false });
  let definicion: unknown;
  try {
    definicion = JSON.parse(String(out.procesoJson ?? '{}'));
  } catch {
    reply.answer = t('El asistente armó una definición de proceso que no es JSON válido. Reformula la petición.');
    return;
  }
  const processId = String(out.processId ?? '');
  const baseVersion = procesos.find((p) => p.id === processId)?.ultima || undefined;
  const destino = { processId, definicion, warehouseCode: input.warehouseCode, baseVersion };

  // 1. Validar (en ensayo: nada se guarda).
  let validacion: { ok: boolean; problemas: { nivel?: string; mensaje?: string; elemento?: string }[] } = { ok: false, problemas: [] };
  try {
    const r = await ensayar(services, actor, 'process.validate', destino);
    if (r.status === 'dry_run') validacion = r.result as typeof validacion;
    reply.tools.push({ herramienta: 'process.validate', nombre: processId, ok: validacion.ok });
  } catch (err) {
    validacion = { ok: false, problemas: [{ nivel: 'error', mensaje: toAppError(err).message }] };
    reply.tools.push({ herramienta: 'process.validate', nombre: processId, ok: false, detalle: toAppError(err).message });
  }
  reply.answer = `${String(out.resumen ?? '')} ${validacion.ok ? t('La validación no encontró errores.') : t('La validación encontró errores: corrígelos antes de guardar.')}`;
  reply.steps = validacion.problemas.map((p) => problemaEnTexto(p.nivel, p.elemento, p.mensaje));
  if (!validacion.ok) return; // process.save_draft rechazaría lo mismo: no se propone.

  // 2. Proponer guardarlo como BORRADOR (nunca publicarlo): solo tras confirmación.
  const saveDef = registry.getCommand('process.save_draft')?.definition;
  if (!saveDef || !hasPermission(actor.permissions, saveDef.permission ?? 'process.save_draft')) {
    reply.tools.push({ herramienta: 'process.save_draft', nombre: 'process.save_draft', ok: false, detalle: saveDef ? t('sin permiso ({permission})', { permission: saveDef.permission ?? t('process.save_draft') }) : t('no disponible en este servidor') });
    return;
  }
  let parsed: unknown = null;
  let error: string | null = null;
  let ensayo: Rehearsal | null = null;
  try {
    parsed = parseInput(saveDef.input, { ...destino, nota: t('Propuesto por el asistente: {detail}', { detail: String(out.resumen ?? '') }).slice(0, 500) });
    ensayo = await ensayar(services, actor, 'process.save_draft', parsed, 'propone');
  } catch (err) {
    error = toAppError(err).message;
  }
  if (parsed === null) {
    reply.answer += ' ' + t('No pude armar el borrador: {error}', { error });
    return;
  }
  reply.proposals.push(await saveProposal(services, actor, reply.sessionId, reply.turnId, {
    command: 'process.save_draft', input: parsed, resumen: String(out.resumen ?? ''), ensayo: rehearsalView(ensayo, error),
    ejecutable: !error,
  }, llm.config, opts.traceId, opts.env));
}

/** Matriz o descripción → plan de escenarios (todavía no corre: la persona confirma). */
async function doScenarioPlan(services: Services, actor: Actor, input: In, llm: Llm, reply: ChatReply, opts: Opts) {
  if (!hasPermission(actor.permissions, SCENARIOS_PERMISSION)) throw forbidden(t('No tienes el permiso "{permission}" para probar escenarios.', { permission: SCENARIOS_PERMISSION }));
  let escenarios;
  if (pareceMatriz(input.message)) {
    escenarios = leerMatriz(input.message);
    reply.tools.push({ herramienta: 'matriz', nombre: tn(escenarios.length, '{n} escenario', '{n} escenarios'), ok: true });
  } else {
    // Solo el catálogo (nombres y campos), sin datos de la base.
    // Solo comandos de la lista permitida para escenarios que el rol puede ejecutar.
    const cmds = services.registry.describe().commands.filter((c) => hasPermission(actor.permissions, c.permission) && revisarComando(services, c.name, 'escenario').ok);
    const catalog = cmds.map((c) => `- ${c.name}: ${c.description}\n  entrada: ${JSON.stringify(c.input)}`).join('\n').slice(0, 60_000); // sin-traducir: instrucción para el modelo de IA; la persona no la ve y el modelo le responde en su idioma.
    const out = await (await llm.get()).json(systemRules(),
      `Descripción: ${input.message}\n\nComandos permitidos:\n${catalog}\n\nArma una lista JSON de escenarios: [{"nombre","datos":{},"pasos":[{"comando","entrada":{},"esperado":"ok|error|aprobacion","mensajeContiene"}],"resultadoEsperado"}]. Usa solo comandos de la lista.`, // sin-traducir: instrucción para el modelo de IA; la persona no la ve y el modelo le responde en su idioma.
      { type: 'object', properties: { escenariosJson: { type: 'string' }, nota: { type: 'string' } }, required: ['escenariosJson', 'nota'], additionalProperties: false });
    let lista: unknown;
    try {
      lista = JSON.parse(String(out.escenariosJson ?? '[]'));
    } catch {
      lista = [];
    }
    const r = escenariosSchema.safeParse(lista);
    reply.tools.push({ herramienta: 'plan_escenarios', nombre: 'descripcion', ok: r.success });
    if (!r.success) {
      reply.answer = t('No pude armar escenarios válidos con esa descripción. {detail} Puedes pegar una matriz CSV o JSON.', { detail: String(out.nota ?? '') });
      return;
    }
    escenarios = r.data;
    reply.answer = String(out.nota ?? '');
  }
  const plan = validarPlan(services, actor, escenarios);
  const ambiente = ambientePermiteEscenarios(opts.env);
  // Mismo token de un solo uso que una propuesta: el plan se corre una vez, por quien lo pidió, antes de que venza.
  const { token, tokenHash } = nuevoToken();
  const expiresAt = new Date(Date.now() + PROPOSAL_MINUTES * 60_000).toISOString();
  const id = await log(services, actor, { sessionId: reply.sessionId, parentId: reply.turnId, kind: 'plan_escenarios', proposal: { ...plan, tokenHash, expiresAt }, status: 'propuesta', cfg: llm.config, traceId: opts.traceId });
  reply.plan = { id, token, ...plan, ambiente };
  const pasos = plan.escenarios.reduce((n, e) => n + e.pasos.length, 0);
  reply.answer = `${reply.answer ? `${reply.answer} ` : ''}${t('Plan: {escenarios} escenario(s), {pasos} paso(s).', { escenarios: plan.escenarios.length, pasos })} ${plan.problemas.length ? t('Hay {n} problema(s) que corregir.', { n: plan.problemas.length }) : ambiente.ok ? t('Revísalo y confírmalo para correrlo (nada quedará guardado).') : ambiente.motivo}`;
}

/** Un problema de la validación en una línea: "Error en qty: ...". */
function problemaEnTexto(nivel: string | undefined, donde: string | null | undefined, mensaje: string | undefined): string {
  const tipo = nivel === 'aviso' ? t('Aviso') : t('Error');
  return donde ? t('{tipo} en {donde}: {mensaje}', { tipo, donde, mensaje }) : `${tipo}: ${mensaje ?? ''}`;
}

// ---------------- Confirmaciones ----------------

interface StoredProposal extends Omit<ProposalView, 'id' | 'token'> { requiere: ProposalView['requiere']; tokenHash?: string; contentHash?: string; expiresAt?: string }

type LogRef = { id: string; session_id: string; proposal: unknown; created_at: Date; trace_id: string | null };

/**
 * Busca la propuesta o el plan y revisa que sea de ESTA persona en ESTA
 * organización. Si no, lo registra como bloqueo y contesta lo mismo en los
 * dos casos ("no existe o no es tuya"), para no confirmar que existe.
 */
async function loadOwn(services: Services, actor: Actor, id: string, kind: 'propuesta' | 'plan_escenarios', traceId?: string): Promise<LogRef> {
  const [row] = await services.sql<(LogRef & { actor_id: string | null })[]>`
    SELECT id, session_id, proposal, created_at, trace_id, actor_id FROM wms.ai_chat_log
    WHERE id = ${id} AND org_id = ${actor.orgId} AND kind = ${kind}`;
  if (!row || row.actor_id !== actor.id) {
    await logBlock(services, actor, {
      sessionId: row?.session_id ?? null, parentId: row ? row.id : null, traceId,
      motivo: row ? 'ajena' : 'no_existe', detalle: row
        ? (kind === 'propuesta' ? t('Intento de confirmar una propuesta de otra persona.') : t('Intento de confirmar un plan de otra persona.'))
        : (kind === 'propuesta' ? t('No existe esa propuesta en tu organización ({id}).', { id }) : t('No existe ese plan en tu organización ({id}).', { id })),
    });
    throw missing(kind === 'propuesta' ? t('No encontré esa propuesta (o no es tuya).') : t('No encontré ese plan (o no es tuyo).'));
  }
  return row;
}

/** Vencida: más de 30 minutos (o la fecha que quedó guardada). */
function vencida(row: LogRef, expiresAt: unknown): boolean {
  const limite = typeof expiresAt === 'string' ? Date.parse(expiresAt) : row.created_at.getTime() + PROPOSAL_MINUTES * 60_000;
  return !Number.isFinite(limite) || Date.now() > limite;
}

/** Revisa la forma de la confirmación; si trae algo de más (un comando, una entrada), es un bloqueo. */
async function parseConfirm<T extends z.ZodTypeAny>(services: Services, actor: Actor, schema: T, raw: unknown, traceId?: string): Promise<z.output<T>> {
  const r = schema.safeParse(raw ?? {});
  if (r.success) return r.data;
  const extra = r.error.issues.find((i) => i.code === 'unrecognized_keys');
  await logBlock(services, actor, { motivo: 'confirmacion_mal_formada', detalle: extra ? t('La confirmación traía campos de más (solo se acepta id, token y CONFIRMAR).') : t('Confirmación sin id o sin token válidos.'), traceId });
  throw invalid(extra ? t('La confirmación solo lleva el id de la propuesta, su token y CONFIRMAR: lo que se ejecuta es lo que guardó el servidor.') : t('Falta el id o el token de confirmación.'));
}

/**
 * Candado por propuesta (pg_advisory_xact_lock): dos confirmaciones al mismo
 * tiempo (doble clic, una pestaña repetida, un atacante con el token) se
 * forman; la segunda ya ve la primera en la bitácora y se rechaza.
 */
async function conCandado<T>(services: Services, id: string, fn: () => Promise<T>): Promise<T> {
  return services.sql.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(hashtextextended(${`chat:${id}`}, 0))`;
    return fn();
  }) as Promise<T>;
}

/**
 * La persona confirma UNA propuesta. Antes de ejecutar, el servidor revisa
 * todo otra vez (aunque la pantalla diga lo contrario):
 *   - que sea de esta persona y organización;
 *   - el token de un solo uso (huella guardada, comparación en tiempo constante);
 *   - la huella del contenido (organización, persona, comando y entrada);
 *   - que el comando siga en la lista permitida;
 *   - que el ensayo haya salido bien y que no haya vencido;
 *   - que no se haya usado antes (con candado, por si llegan dos a la vez);
 *   - en producción, CONFIRMAR o la aprobación de otra persona.
 * Se ejecuta exactamente el comando y la entrada guardados, por el bus, con
 * los permisos de la persona y marcado como "propuesto por IA".
 */
export async function confirmProposal(services: Services, actor: Actor, raw: z.input<typeof confirmInput>, opts: Opts = {}) {
  await assertEnabled(services, actor, 'ai.propose');
  const input = await parseConfirm(services, actor, confirmInput, raw, opts.traceId);
  const row = await loadOwn(services, actor, input.proposalId, 'propuesta', opts.traceId);
  const p = row.proposal as StoredProposal;
  const base = { sessionId: row.session_id, parentId: row.id, kind: 'confirmacion', traceId: opts.traceId ?? row.trace_id, intent: null };
  const ambiente = appEnv(opts.env) ?? t('sin APP_ENV');
  const bloquear = async (motivo: string, detalle: string, error: AppError): Promise<never> => {
    await logBlock(services, actor, { sessionId: row.session_id, parentId: row.id, motivo, detalle, traceId: base.traceId, extra: { command: p.command } });
    throw error;
  };

  if (!tokenValido(input.token, p.tokenHash)) await bloquear('token_invalido', t('El token no corresponde a la propuesta (alterado, de otra propuesta o de antes de esta versión).'), forbidden(t('El código de confirmación no corresponde a esta propuesta. Pide la propuesta otra vez.')));
  const huella = huellaContenido({ orgId: actor.orgId, actorId: actor.id, command: p.command, input: p.input });
  if (p.contentHash !== huella) await bloquear('contenido_alterado', t('La huella del contenido no coincide con lo que se propuso.'), forbidden(t('El contenido de la propuesta no coincide con lo que se ofreció. No se ejecutó nada.')));
  const lista = revisarComando(services, p.command, 'propone');
  if (!lista.ok) await bloquear('fuera_de_lista', lista.motivo, forbidden(t('{motivo} No se ejecutó nada.', { motivo: lista.motivo })));
  if (!p.ejecutable) throw invalid(t('El ensayo de esta propuesta falló: no se puede ejecutar. Pide otra.'));
  if (vencida(row, p.expiresAt)) await bloquear('vencida', t('La propuesta pasó de {minutes} minutos.', { minutes: PROPOSAL_MINUTES }), invalid(t('La propuesta venció (dura {minutes} minutos). Pídela otra vez para ensayarla con los datos de ahora.', { minutes: PROPOSAL_MINUTES })));

  return conCandado(services, row.id, async () => {
    // ¿Ya se usó? Un token sirve UNA vez: la segunda vez se rechaza (y queda como bloqueo).
    const [prev] = await services.sql<{ status: string }[]>`
      SELECT status FROM wms.ai_chat_log
      WHERE parent_id = ${row.id} AND org_id = ${actor.orgId} AND kind = 'confirmacion' AND status IN ('ejecutada','pendiente_aprobacion') LIMIT 1`;
    if (prev) await bloquear('ya_usada', t('La propuesta ya se confirmó ({status}).', { status: prev.status }), conflict(t('Esta propuesta ya se confirmó: no se ejecuta dos veces. Pide otra si hace falta.')));

    const requiere = await requirement(services, actor, opts.env);
    if (requiere === 'CONFIRMAR' && input.confirmText?.trim() !== 'CONFIRMAR') {
      await log(services, actor, { ...base, confirmation: { como: 'CONFIRMAR', ambiente }, result: { error: 'Falta escribir CONFIRMAR' }, status: 'rechazada' });
      throw forbidden(t('Estás en producción: escribe CONFIRMAR (en mayúsculas) para ejecutar esta acción.'));
    }

    try {
      if (requiere === 'aprobacion') {
        // Otra persona la aprueba en Aprobaciones; ahí se ejecuta.
        const out = await services.bus.execute(actor, 'chat.request_approval', { proposalId: row.id }, { idempotencyKey: `chat-aprobacion:${row.id}` });
        const result = out.status === 'done' ? out.result : out;
        await log(services, actor, { ...base, confirmation: { como: 'aprobacion', ambiente }, result, status: 'pendiente_aprobacion' });
        return { status: 'pendiente_aprobacion', result, confirmation: { como: 'aprobacion' } };
      }
      const out = await services.bus.execute({ ...actor, proposedByAi: true }, p.command, p.input, { idempotencyKey: `chat:${row.id}` });
      const status = out.status === 'pending_approval' ? 'pendiente_aprobacion' : 'ejecutada';
      const result = out.status === 'done' ? { commandLogId: out.commandLogId, result: out.result } : out;
      const confirmation = { como: requiere === 'CONFIRMAR' ? 'CONFIRMAR' : 'boton', ambiente };
      await log(services, actor, { ...base, confirmation, result, status });
      return { status, result: limpiarSecretos(result, opts.env), confirmation };
    } catch (err) {
      const e = toAppError(err);
      const message = sinSecretos(e.message, opts.env);
      await log(services, actor, { ...base, confirmation: { como: requiere, ambiente }, result: { error: message, code: e.code }, status: 'error' });
      throw message === e.message ? e : new AppError(e.code, message, e.status, e.details);
    }
  });
}

/** La persona confirma correr un plan de escenarios (nunca en producción, una sola vez, con su token). */
export async function runScenarioPlan(services: Services, actor: Actor, raw: z.input<typeof runPlanInput>, opts: Opts = {}) {
  await assertEnabled(services, actor, SCENARIOS_PERMISSION);
  const input = await parseConfirm(services, actor, runPlanInput, raw, opts.traceId);
  const row = await loadOwn(services, actor, input.planId, 'plan_escenarios', opts.traceId);
  const stored = row.proposal as Plan & { tokenHash?: string; expiresAt?: string };
  const base = { sessionId: row.session_id, parentId: row.id, kind: 'corrida_escenarios', traceId: opts.traceId ?? row.trace_id };
  const bloquear = async (motivo: string, detalle: string, error: AppError): Promise<never> => {
    await logBlock(services, actor, { sessionId: row.session_id, parentId: row.id, motivo, detalle, traceId: base.traceId });
    throw error;
  };
  if (!tokenValido(input.token, stored.tokenHash)) await bloquear('token_invalido', t('El token no corresponde al plan.'), forbidden(t('El código de confirmación no corresponde a este plan. Pide el plan otra vez.')));
  const amb = ambientePermiteEscenarios(opts.env);
  if (!amb.ok) {
    await log(services, actor, { ...base, confirmation: { como: 'boton', ambiente: appEnv(opts.env) ?? 'sin APP_ENV' }, result: { error: amb.motivo }, status: 'rechazada' });
    await bloquear('escenarios_en_produccion', amb.motivo, forbidden(amb.motivo));
  }
  if (vencida(row, stored.expiresAt)) await bloquear('vencida', t('El plan pasó de {minutes} minutos.', { minutes: PROPOSAL_MINUTES }), invalid(t('El plan venció (dura {minutes} minutos). Pídelo otra vez.', { minutes: PROPOSAL_MINUTES })));
  return conCandado(services, row.id, async () => {
    const [prev] = await services.sql`SELECT 1 FROM wms.ai_chat_log WHERE parent_id = ${row.id} AND org_id = ${actor.orgId} AND kind = 'corrida_escenarios' AND status IN ('ok','con_fallas') LIMIT 1`;
    if (prev) await bloquear('ya_usada', t('El plan ya se corrió.'), conflict(t('Este plan ya se corrió. Para repetirlo, pídelo otra vez.')));
    // El plan se vuelve a validar: los permisos de la persona o la lista permitida pudieron cambiar.
    const plan = validarPlan(services, actor, stored.escenarios);
    try {
      const report = await correrPlan(services, actor, plan, opts.env);
      await log(services, actor, { ...base, confirmation: { como: 'boton', ambiente: AMBIENTES[appEnv(opts.env)!].label }, result: report, status: report.fallaron ? 'con_fallas' : 'ok' });
      return limpiarSecretos(report, opts.env);
    } catch (err) {
      const e = toAppError(err);
      await log(services, actor, { ...base, result: { error: e.message }, status: 'error' });
      throw e;
    }
  });
}

/**
 * Las rutas sueltas /api/ai/* (pantalla de Indicadores y bandeja de
 * integraciones) pasan por las mismas reglas del chat: solo personas, tope de
 * tamaño, cuotas por persona y organización, bitácora de cada uso y de cada
 * bloqueo, y nada de secretos en la respuesta.
 */
export async function guardedAi<T>(services: Services, actor: Actor, intent: 'consulta' | 'accion' | 'error', message: string, fn: () => Promise<T>, opts: Opts = {}): Promise<T> {
  await assertEnabled(services, actor, intent === 'accion' ? 'ai.propose' : 'ai.ask');
  const sessionId = randomUUID();
  if (message.length > MAX_MESSAGE) {
    await logBlock(services, actor, { sessionId, motivo: 'mensaje_gigante', detalle: t('Mensaje de {n} caracteres (máximo {max}).', { n: message.length, max: MAX_MESSAGE }), message: message.slice(0, 500), traceId: opts.traceId });
    throw invalid(t('El mensaje es demasiado largo (máximo {max} caracteres).', { max: MAX_MESSAGE }));
  }
  await checkLimits(services, actor, sessionId);
  try {
    const out = await fn();
    await log(services, actor, { sessionId, kind: 'turno', intent, message, result: { ruta: 'api/ai' }, status: 'ok', traceId: opts.traceId });
    return limpiarSecretos(out, opts.env);
  } catch (err) {
    const e = toAppError(err);
    const bloqueada = e.code === 'ai_blocked';
    await log(services, actor, { sessionId, kind: 'turno', intent, message, result: { ruta: 'api/ai', error: sinSecretos(e.message, opts.env), code: e.code }, status: bloqueada ? 'bloqueada' : 'error', traceId: opts.traceId });
    if (bloqueada) await logBlock(services, actor, { sessionId, motivo: 'fuera_de_lista', detalle: sinSecretos(e.message, opts.env), intent, traceId: opts.traceId });
    throw e;
  }
}

/** Mensajes de una conversación propia (para volver a pintarla). */
export async function chatHistory(services: Services, actor: Actor, raw: z.input<typeof historyInput>) {
  const input = parseInput(historyInput, raw);
  await assertEnabled(services, actor, 'ai.ask');
  return services.sql`
    SELECT id, parent_id, kind, intent, message, tools, proposal, confirmation, result, status, provider, model, trace_id, created_at
    FROM wms.ai_chat_log WHERE org_id = ${actor.orgId} AND session_id = ${input.sessionId} AND actor_id IS NOT DISTINCT FROM ${actor.id}
    ORDER BY created_at, id`;
}

/** Estado del asistente para la pantalla: proveedor, aviso de datos, límites, herramientas. */
export async function chatStatus(services: Services, actor: Actor, env: NodeJS.ProcessEnv = process.env) {
  const enabled = await setting<boolean>(services, actor, AI_ENABLED.key);
  let provider: ProviderConfig | null = null;
  let problema: string | null = null;
  try {
    provider = await resolveProviderConfig(services.sql, actor, env);
  } catch (err) {
    problema = toAppError(err).message;
  }
  const authorized = await setting<boolean>(services, actor, AI_SEND_DATA_SETTING.key);
  const [lu, lo] = [await setting<number>(services, actor, AI_LIMIT_USER.key), await setting<number>(services, actor, AI_LIMIT_ORG.key)];
  const [n] = await services.sql<{ mine: number; org: number }[]>`
    SELECT count(*) FILTER (WHERE actor_id IS NOT DISTINCT FROM ${actor.id})::int AS mine, count(*)::int AS org
    FROM wms.ai_chat_log WHERE org_id = ${actor.orgId} AND kind = 'turno' AND created_at > now() - interval '24 hours'`;
  const [mine] = actor.id ? await services.sql<{ provider: string | null; model: string | null }[]>`
    SELECT provider, model FROM wms.ai_user_choice WHERE org_id = ${actor.orgId} AND user_id = ${actor.id}` : [];
  const has = (q: string, kind: 'query' | 'command') => (kind === 'query' ? !!services.registry.getQuery(q) : !!services.registry.getCommand(q));
  return {
    enabled,
    provider: provider && { kind: provider.kind, model: provider.model, source: provider.source, external: provider.external },
    problema,
    notice: provider ? dataNotice(provider) : null,
    sendDataAuthorized: authorized,
    blockedByDataPolicy: !!provider?.external && !authorized,
    allowUserChoice: await setting<boolean>(services, actor, 'ai.allow_user_choice'),
    myChoice: mine ?? null,
    limits: { user: lu, org: lo, usedUser: n?.mine ?? 0, usedOrg: n?.org ?? 0 },
    ambiente: appEnv(env),
    productionLike: isProductionLike(env),
    prodConfirmation: await setting<string>(services, actor, AI_PROD_CONFIRMATION.key),
    scenarios: { allowed: hasPermission(actor.permissions, SCENARIOS_PERMISSION), ...ambientePermiteEscenarios(env) },
    canPropose: hasPermission(actor.permissions, 'ai.propose'),
    tools: {
      viewErrors: has('view.errors', 'query'), viewTrace: has('view.trace', 'query'),
      flowValidate: has('flow.validate', 'command'), flowSaveDraft: has('flow.save_draft', 'command'), manuales: hayManuales(),
    },
  };
}
