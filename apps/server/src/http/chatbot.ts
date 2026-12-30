// Rutas del asistente conversacional (modules/ai-chat.ts):
//
//   GET  /api/chat/status            proveedor, aviso de qué datos salen, límites y herramientas
//   POST /api/chat/message           un mensaje → respuesta (y propuestas o plan para confirmar)
//   POST /api/chat/confirm           confirma UNA propuesta: { proposalId, token, confirmText? } (token de un solo uso)
//   POST /api/chat/scenarios/run     corre un plan de escenarios: { planId, token } (solo pruebas o desarrollo)
//   GET  /api/chat/history/:session  mensajes de una conversación propia
//
// Fuera de transacciones de base: la llamada al modelo puede tardar.
// Lo que escribe la bitácora del asistente se guarda en español (guardandoEnEspanol).
import type { Context, Hono } from 'hono';
import { currentTraceId, newTraceId } from '../obs/trace.js';
import type { Services } from '../modules/index.js';
import type { Actor } from '../core/types.js';
import { chatHistory, chatStatus, chatTurn, confirmProposal, runScenarioPlan } from '../modules/ai-chat.js';
import { clientIp, rateLimit } from './security.js';
import { guardandoEnEspanol } from '../idiomas/index.js';

interface Helpers {
  requireActor: (c: Context<any>) => Actor; // el Env de Hono vive en app.ts
  enforceMfa: (actor: Actor, target: string) => Promise<void>;
}

/**
 * traceId de la petición: el código de rastreo que puso la observabilidad
 * (obs/http.ts, el mismo del encabezado x-trace-id de la respuesta). Así la
 * bitácora del asistente se cruza con view.trace y los registros del servidor.
 * Si por algo no hay (una prueba sin el middleware), se usa uno nuevo.
 */
function traceIdOf(): string {
  return currentTraceId() ?? newTraceId();
}

export function registerChatRoutes(app: Hono<any>, services: Services, h: Helpers) {
  // Además del límite diario por persona y organización (ajustes ai.daily_limit_*),
  // un tope por minuto por IP para cortar ráfagas.
  const perMinute = rateLimit({ windowMs: 60_000, max: Number(process.env.AI_RATE_LIMIT_PER_MINUTE ?? 30), key: (c) => `chat:${clientIp(c)}` });

  app.get('/api/chat/status', async (c) => {
    const actor = h.requireActor(c);
    await h.enforceMfa(actor, 'ai.ask');
    return c.json(await chatStatus(services, actor));
  });

  app.post('/api/chat/message', perMinute, async (c) => {
    const actor = h.requireActor(c);
    await h.enforceMfa(actor, 'ai.ask');
    return c.json(await guardandoEnEspanol(async () => chatTurn(services, actor, await c.req.json().catch(() => ({})), { traceId: traceIdOf() })));
  });

  app.post('/api/chat/confirm', perMinute, async (c) => {
    const actor = h.requireActor(c);
    await h.enforceMfa(actor, 'ai.propose');
    return c.json(await guardandoEnEspanol(async () => confirmProposal(services, actor, await c.req.json().catch(() => ({})), { traceId: traceIdOf() })));
  });

  app.post('/api/chat/scenarios/run', perMinute, async (c) => {
    const actor = h.requireActor(c);
    await h.enforceMfa(actor, 'ai.test_scenarios');
    return c.json(await guardandoEnEspanol(async () => runScenarioPlan(services, actor, await c.req.json().catch(() => ({})), { traceId: traceIdOf() })));
  });

  app.get('/api/chat/history/:session', async (c) => {
    const actor = h.requireActor(c);
    await h.enforceMfa(actor, 'ai.ask');
    return c.json({ rows: await chatHistory(services, actor, { sessionId: c.req.param('session') }) });
  });
}
