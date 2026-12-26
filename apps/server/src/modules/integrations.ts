// Integraciones: lo que entra (bandeja con sobre) y lo que sale (webhooks).
//
// Reglas para que una instrucción externa nunca se confunda:
//  1. Todo mensaje trae un sobre: quién lo manda (endpoint), un identificador
//     único (message_id) y su tipo con versión (pedido@1). Sin eso, se rechaza.
//  2. El tipo elige el mapeo EXACTO. Si no hay mapeo para ese tipo, el mensaje
//     queda como fallido con el motivo; nunca se adivina a qué comando va.
//  3. El mismo message_id se procesa una sola vez. Si llega repetido con otro
//     contenido, se rechaza: alguien lo alteró o el emisor tiene un error.
//  4. Si el endpoint lo pide, el cuerpo viene firmado (HMAC con fecha) y la
//     firma se verifica antes de guardar nada; el secreto vive en una variable
//     de entorno, nunca en la base ni en el repositorio.
//  5. El comando se ejecuta con los permisos de la llave de API que envió el
//     mensaje, con su propia llave de idempotencia, y queda ligado al mensaje.
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { z } from 'zod';
import { motivoBloqueo, salidaPermitida } from '../core/ambiente.js';
import type { Registry } from '../core/registry.js';
import type { Actor } from '../core/types.js';
import { AppError, conflict, forbidden, invalid, missing } from '../core/errors.js';
import { parseInput, toAppError } from '../core/bus.js';
import { hmacSha256, safeEqual, sha256 } from '../security/crypto.js';
import { applyMapping, mappingSchema, type Mapping } from '../integrations/mapping.js';
import { build846, build856, build944, build945, canonical940, canonical943, parseX12 } from '../integrations/x12.js';
import { build856Load } from '../integrations/x12-load.js';
import { onEvents, registerJob, registerPeriodic } from '../worker.js';
import { mkdir, readdir, readFile, rename } from 'node:fs/promises';
import path from 'node:path';
import type { Services } from './index.js';
import { ownerByCode, warehouseByCode } from './lookup.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);
const MAX_BODY = 5 * 1024 * 1024;
const SIGNATURE_TOLERANCE_S = 300;

interface Endpoint {
  id: string; org_id: string; code: string; secret_env: string | null; require_signature: boolean;
  api_key_id: string | null; x12_sender_id: string | null; x12_receiver_id: string | null; archived_at: Date | null;
}

/** Firma un cuerpo como lo esperan los sistemas que reciben nuestros webhooks. */
export function signBody(secret: string, timestamp: number, body: string) {
  return `sha256=${hmacSha256(secret, `${timestamp}.${body}`)}`;
}

function secretFor(ep: { secret_env: string | null; code: string }): string {
  const secret = ep.secret_env ? process.env[ep.secret_env] : undefined;
  if (!secret || secret.length < 16) throw new AppError('misconfigured', t('El endpoint {code} pide firma pero su secreto no está configurado en el servidor.', { code: ep.code }), 503);
  return secret;
}

/** Traduce el cuerpo a un objeto: JSON tal cual o X12 a su forma canónica. */
function parseBody(contentType: string, messageType: string, body: string): unknown {
  if (messageType.startsWith('x12.')) {
    const ix = parseX12(body);
    if (ix.transactions.length !== 1) throw invalid(t('Manda una transacción X12 por mensaje para que cada una tenga su propio identificador.'));
    const tx = ix.transactions[0]!;
    const expected = messageType.slice(4).split('@')[0];
    if (tx.type !== expected) throw invalid(t('El tipo declarado es {messageType} pero el archivo es un {type}.', { messageType, type: tx.type }));
    if (tx.type === '940') return canonical940(tx);
    if (tx.type === '943') return canonical943(tx);
    throw invalid(t('No se reciben documentos X12 {type}.', { type: tx.type }));
  }
  if (!contentType.includes('json')) throw invalid(t('El cuerpo debe ser JSON (o X12 con tipo x12.*).'));
  try {
    return JSON.parse(body);
  } catch {
    throw invalid(t('El cuerpo no es JSON válido.'));
  }
}

export interface IncomingMessage {
  endpointCode: string; messageId?: string; messageType?: string; correlationId?: string;
  /** Cuándo ocurrió en el sistema de origen (ISO 8601). Distinto de cuándo llegó. */
  occurredAt?: string;
  contentType: string; body: string; timestamp?: string; signature?: string;
}

/** Recibe un mensaje: valida sobre y firma, lo guarda y lo procesa. */
export async function receiveMessage(services: Services, actor: Actor, msg: IncomingMessage) {
  const { sql } = services;
  if (Buffer.byteLength(msg.body) > MAX_BODY) throw invalid(t('El mensaje pasa de 5 MB: divídelo.'));
  const [ep] = await sql<Endpoint[]>`SELECT * FROM wms.integration_endpoint WHERE org_id = ${actor.orgId} AND code = ${msg.endpointCode}`;
  if (!ep || ep.archived_at) throw missing(t('No encontré el endpoint "{endpointCode}".', { endpointCode: msg.endpointCode }));
  if (ep.api_key_id && !(actor.kind === 'api_key' && actor.id === ep.api_key_id)) throw forbidden(t('Esta llave no puede escribir en ese endpoint.'));

  // Si es X12 y no trae identificador, usamos los números de control del archivo.
  let messageId = msg.messageId;
  let messageType = msg.messageType;
  if (!messageType && msg.contentType.includes('x12')) {
    const ix = parseX12(msg.body);
    messageType = `x12.${ix.transactions[0]?.type}@1`;
    messageId ??= `${ix.sender}:${ix.control}:${ix.groupControl}:${ix.transactions[0]?.control}`;
  }
  if (!messageId) throw invalid(t('Falta el identificador del mensaje (cabecera X-Almacen-Message-Id).'));
  if (!messageType || !/^[a-z0-9_.-]+@[0-9]+$/.test(messageType)) throw invalid(t('Falta el tipo de mensaje con versión, por ejemplo pedido@1 (cabecera X-Almacen-Message-Type).'));

  let signatureValid: boolean | null = null;
  let signatureHash: string | null = null;
  if (ep.require_signature) {
    const ts = Number(msg.timestamp);
    if (!msg.signature || !Number.isFinite(ts)) throw forbidden(t('Falta la firma del mensaje (X-Almacen-Signature y X-Almacen-Timestamp).'));
    if (Math.abs(Date.now() / 1000 - ts) > SIGNATURE_TOLERANCE_S) throw forbidden(t('La firma venció: revisa el reloj del sistema que envía.'));
    if (!safeEqual(signBody(secretFor(ep), ts, msg.body), msg.signature)) throw forbidden(t('La firma no coincide: el mensaje se alteró o el secreto es otro.'));
    signatureValid = true;
    // Anti-repetición: la firma cubre la hora y el cuerpo, pero no el
    // identificador del mensaje. Una firma ya usada con OTRO identificador es
    // alguien que repite un mensaje capturado dentro de la ventana de 5 minutos.
    signatureHash = sha256(msg.signature);
    const [seen] = await sql<{ message_id: string }[]>`
      SELECT message_id FROM wms.inbox_message WHERE endpoint_id = ${ep.id} AND signature_sha256 = ${signatureHash}`;
    if (seen && seen.message_id !== messageId) throw forbidden(t('Esa firma ya se usó con otro mensaje: parece una repetición. Firma cada envío con su propia hora.'));
  }

  let occurredAt: Date | null = null;
  if (msg.occurredAt) {
    occurredAt = new Date(msg.occurredAt);
    if (Number.isNaN(occurredAt.getTime())) throw invalid(t('X-Almacen-Occurred-At debe ser una fecha ISO 8601, por ejemplo 2026-12-19T10:00:00Z.'));
  }
  const bodyHash = sha256(msg.body);
  // source_system: el conector que lo mandó (el código del endpoint).
  const inserted = await sql<{ id: string }[]>`
    INSERT INTO wms.inbox_message (org_id, endpoint_id, message_id, message_type, correlation_id, occurred_at, source_system, content_type, body, body_sha256, signature_valid, signature_sha256)
    VALUES (${actor.orgId}, ${ep.id}, ${messageId}, ${messageType}, ${msg.correlationId ?? null}, ${occurredAt}, ${ep.code}, ${msg.contentType}, ${msg.body}, ${bodyHash}, ${signatureValid}, ${signatureHash})
    ON CONFLICT (endpoint_id, message_id) DO NOTHING RETURNING id`.catch((err: { code?: string; constraint_name?: string }) => {
    // Dos repeticiones al mismo tiempo: la base (índice único de la firma) frena la segunda.
    if (err.code === '23505' && err.constraint_name === 'inbox_message_signature_once') {
      throw forbidden(t('Esa firma ya se usó con otro mensaje: parece una repetición. Firma cada envío con su propia hora.'));
    }
    throw err;
  });
  if (!inserted[0]) {
    const [prev] = await sql<{ id: string; status: string; body_sha256: string; result: unknown; error: string | null }[]>`
      SELECT id, status, body_sha256, result, error FROM wms.inbox_message WHERE endpoint_id = ${ep.id} AND message_id = ${messageId}`;
    if (prev!.body_sha256 !== bodyHash) throw conflict(t('Ya se recibió un mensaje con ese identificador y otro contenido. No se procesó.'));
    return { inboxId: prev!.id, duplicate: true, status: prev!.status, result: prev!.result, error: prev!.error };
  }
  return { inboxId: inserted[0].id, duplicate: false, ...(await processInbox(services, actor, inserted[0].id, 'first')) };
}

/** Aplica el mapeo vigente y ejecuta el comando. Guarda el resultado en el mensaje. */
export async function processInbox(services: Services, actor: Actor, inboxId: string, attempt: string) {
  const { sql, bus } = services;
  const [m] = await sql<{ id: string; endpoint_id: string; message_type: string; content_type: string; body: string }[]>`
    SELECT id, endpoint_id, message_type, content_type, body FROM wms.inbox_message WHERE id = ${inboxId} AND org_id = ${actor.orgId}`;
  if (!m) throw missing(t('No encontré el mensaje.'));
  const [mapping] = await sql<{ id: string; target_command: string; mapping: Mapping }[]>`
    SELECT id, target_command, mapping FROM wms.mapping_profile
    WHERE endpoint_id = ${m.endpoint_id} AND message_type = ${m.message_type} AND active
    ORDER BY version DESC LIMIT 1`;
  const save = async (status: string, extra: { mappingId?: string; target?: string; input?: unknown; result?: unknown; error?: string }) => {
    await sql`UPDATE wms.inbox_message SET status = ${status}, attempts = attempts + 1, processed_at = now(),
      mapping_id = ${extra.mappingId ?? null}, target_command = ${extra.target ?? null},
      mapped_input = ${extra.input === undefined ? null : sql.json(extra.input as never)},
      result = ${extra.result === undefined ? null : sql.json(extra.result as never)}, error = ${extra.error ?? null}
      WHERE id = ${m.id}`;
    return { status, result: extra.result ?? null, error: extra.error ?? null };
  };
  // El sistema nunca adivina: sin mapeo, o si el mapeo no produce una entrada
  // válida para SU comando, el mensaje queda en revisión y no se ejecuta a medias.
  if (!mapping) return save('needs_review', { error: t('No hay mapeo activo para el tipo {message_type}. Publica uno y reprocesa el mensaje.', { message_type: m.message_type }) });
  let input: Record<string, unknown>;
  try {
    input = applyMapping(mapping.mapping, parseBody(m.content_type, m.message_type, m.body));
    const def = services.registry.getCommand(mapping.target_command);
    if (!def) throw invalid(t('El mapeo apunta a un comando que no existe: {target_command}.', { target_command: mapping.target_command }));
    parseInput(def.definition.input, input); // valida contra el esquema del comando antes de ejecutar
  } catch (err) {
    return save('needs_review', { mappingId: mapping.id, target: mapping.target_command, error: toAppError(err).message });
  }
  await sql`UPDATE wms.inbox_message SET status = 'validated' WHERE id = ${m.id}`;
  try {
    const out = await bus.execute(actor, mapping.target_command, input, { idempotencyKey: `inbox:${m.id}:${attempt}`, sourceMessageId: m.id });
    if (out.status === 'pending_approval') {
      return save('pending_approval', { mappingId: mapping.id, target: mapping.target_command, input, result: { approvalId: out.approvalId, reason: out.reason } });
    }
    return save('executed', { mappingId: mapping.id, target: mapping.target_command, input, result: out.status === 'done' ? out.result : null });
  } catch (err) {
    return save('rejected', { mappingId: mapping.id, target: mapping.target_command, input, error: toAppError(err).message });
  }
}

/** Lista de rutas que cambiaron entre dos objetos JSON (para comparar versiones de mapeo). */
export function diffJson(a: unknown, b: unknown, base = ''): { path: string; change: 'added' | 'removed' | 'changed'; before?: unknown; after?: unknown }[] {
  const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
  if (isObj(a) && isObj(b)) {
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
    return keys.flatMap((k) => {
      const p = base ? `${base}.${k}` : k;
      if (!(k in a)) return [{ path: p, change: 'added' as const, after: b[k] }];
      if (!(k in b)) return [{ path: p, change: 'removed' as const, before: a[k] }];
      return diffJson(a[k], b[k], p);
    });
  }
  return JSON.stringify(a) === JSON.stringify(b) ? [] : [{ path: base || t('(todo)'), change: 'changed', before: a, after: b }];
}

// ----------------------------- Webhooks -----------------------------

const PRIVATE_V4 = [/^10\./, /^127\./, /^169\.254\./, /^172\.(1[6-9]|2\d|3[01])\./, /^192\.168\./, /^0\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./];
function isPrivate(ip: string) {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v.startsWith('::ffff:')) return isPrivate(v.slice(7));
    return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80');
  }
  return PRIVATE_V4.some((r) => r.test(ip));
}

/** Evita que un webhook apunte a la red interna (SSRF), salvo que se permita a propósito. */
export async function assertPublicUrl(url: string) {
  const u = new URL(url);
  if (u.protocol !== 'https:') throw invalid(t('Los webhooks solo van por https.'));
  if (process.env.WEBHOOK_ALLOW_PRIVATE === 'true') return;
  const addrs = isIP(u.hostname) ? [{ address: u.hostname }] : await lookup(u.hostname, { all: true });
  if (addrs.some((a) => isPrivate(a.address))) {
    throw invalid(t('Ese destino es una dirección interna. Para redes locales, activa WEBHOOK_ALLOW_PRIVATE en el servidor.'));
  }
}

interface Subscription { id: string; org_id: string; active: boolean; endpoint_id: string; url: string; format: 'json' | 'x12'; x12_set: string | null; event_types: string[] }

/** Arma el cuerpo de un aviso: JSON con sobre, o el documento X12 que corresponda. */
async function renderDelivery(services: Services, sub: Subscription, ev: { id: number; event_type: string; payload: Record<string, unknown>; created_at: Date }) {
  if (sub.format === 'json') {
    return { contentType: 'application/json', body: JSON.stringify({ id: String(ev.id), type: ev.event_type, occurredAt: ev.created_at, data: ev.payload }) };
  }
  const { sql } = services;
  const [ep] = await sql<{ code: string; x12_sender_id: string | null; x12_receiver_id: string | null; org_code: string }[]>`
    SELECT e.code, e.x12_sender_id, e.x12_receiver_id, o.code AS org_code FROM wms.integration_endpoint e
    JOIN wms.organization o ON o.id = e.org_id WHERE e.id = ${sub.endpoint_id}`;
  const [seq] = await sql<{ n: number }[]>`SELECT nextval('wms.edi_control_seq')::int AS n`;
  const env = { sender: ep!.x12_sender_id ?? ep!.org_code, receiver: ep!.x12_receiver_id ?? ep!.code, control: seq!.n, functionalId: '' };
  const p = ev.payload as Record<string, any>;  
  let body: string;
  switch (sub.x12_set) {
    case '945': body = build945(p as never, env).x12; break;
    // Si el evento es de una carga (trae paradas), el 856 lleva toda la carga.
    case '856': body = Array.isArray(p.stops) ? build856Load(p as never, env) : build856({ ...p, lines: (p.lines ?? []).map((l: { sku: string; shipped: number }) => ({ sku: l.sku, shipped: l.shipped })) } as never, env); break;
    case '944': body = build944({ receiptNumber: p.receiptNumber, asnNumber: p.asnNumber, lines: (p.lines ?? []).map((l: { sku: string; qty: number; lot_code: string | null }) => ({ sku: l.sku, qty: l.qty, lotCode: l.lot_code })) }, env); break;
    case '846': body = build846({ reference: p.reference, items: p.items }, env); break;
    default: throw new Error(t('Formato X12 desconocido: {set}', { set: sub.x12_set }));
  }
  return { contentType: 'application/edi-x12', body };
}

/**
 * Carpeta de EDI (para socios que mandan por SFTP): monta el SFTP con el
 * sistema operativo (por ejemplo rclone o sshfs) en EDI_INBOX_DIR con
 * subcarpetas <organización>/<endpoint>/. Cada archivo se procesa como un
 * mensaje y se mueve a procesados/ o fallidos/; nunca se borra.
 * Así el servidor no guarda llaves SSH.
 */
export async function pollEdiFolder(services: Services, root = process.env.EDI_INBOX_DIR) {
  if (!root) return 0;
  const { sql } = services;
  const { loadApiKeyActorById } = await import('../security/actors.js');
  let processed = 0;
  for (const orgDir of await readdir(root, { withFileTypes: true }).catch(() => [])) {
    if (!orgDir.isDirectory()) continue;
    for (const epDir of await readdir(path.join(root, orgDir.name), { withFileTypes: true })) {
      if (!epDir.isDirectory()) continue;
      const [ep] = await sql<{ api_key_id: string | null }[]>`
        SELECT e.api_key_id FROM wms.integration_endpoint e JOIN wms.organization o ON o.id = e.org_id
        WHERE o.code = ${orgDir.name} AND e.code = ${epDir.name} AND e.archived_at IS NULL`;
      if (!ep?.api_key_id) continue; // sin endpoint o sin llave asignada no se procesa nada
      const actor = await loadApiKeyActorById(sql, ep.api_key_id);
      if (!actor) continue;
      const dir = path.join(root, orgDir.name, epDir.name);
      for (const f of await readdir(dir, { withFileTypes: true })) {
        if (!f.isFile() || !/\.(edi|x12|txt)$/i.test(f.name)) continue;
        const file = path.join(dir, f.name);
        let target = 'procesados';
        try {
          const body = await readFile(file, 'utf8');
          // Firmado por el canal (SFTP) y no por HMAC: el endpoint debe permitirlo sin firma.
          const [cfg] = await sql<{ require_signature: boolean }[]>`SELECT require_signature FROM wms.integration_endpoint WHERE org_id = ${actor.orgId} AND code = ${epDir.name}`;
          if (cfg?.require_signature) throw new Error(t('El endpoint pide firma HMAC; para carpetas usa require_signature = false.'));
          const out = await receiveMessage(services, actor, { endpointCode: epDir.name, contentType: 'application/edi-x12', body });
          if (out.status === 'rejected' || out.status === 'needs_review') target = 'fallidos';
        } catch {
          target = 'fallidos';
        }
        await mkdir(path.join(dir, target), { recursive: true });
        await rename(file, path.join(dir, target, `${Date.now()}-${f.name}`));
        processed += 1;
      }
    }
  }
  return processed;
}

export function registerIntegrations(r: Registry, getServices: () => Services) {
  registerPeriodic('edi-folder', 60_000, (services) => pollEdiFolder(services));

  // Cada evento publicado genera un trabajo de entrega por suscripción interesada.
  onEvents(async (services, events) => {
    for (const ev of events) {
      const subs = await services.sql<{ id: string }[]>`
        SELECT id FROM wms.webhook_subscription
        WHERE org_id = ${ev.org_id} AND active AND (${ev.event_type} = ANY(event_types) OR '*' = ANY(event_types))`;
      for (const s of subs) {
        // trace_id: la entrega sigue el código de rastreo del comando que generó el evento.
        await services.sql`INSERT INTO wms.job (org_id, kind, payload, max_attempts, trace_id)
          VALUES (${ev.org_id}, 'webhook.deliver', ${services.sql.json({ subscriptionId: s.id, eventId: ev.id })}, 8, ${ev.trace_id ?? null})`;
      }
    }
  });

  registerJob('webhook.deliver', async (services, payload, job) => {
    const { sql } = services;
    const [sub] = await sql<(Subscription & { secret_env: string | null; ep_code: string })[]>`
      SELECT s.*, e.secret_env, e.code AS ep_code FROM wms.webhook_subscription s JOIN wms.integration_endpoint e ON e.id = s.endpoint_id
      WHERE s.id = ${payload.subscriptionId as string}`;
    if (!sub || !sub.active) return { skipped: true };
    // Fuera de producción no sale nada hacia otros sistemas (core/ambiente.ts), salvo que se habilite.
    if (!salidaPermitida('webhooks')) {
      await sql`INSERT INTO wms.webhook_delivery (org_id, subscription_id, event_id, event_type, attempt, status_code, ok, error)
        SELECT ${sub.org_id}, ${sub.id}, id, event_type, 1, NULL, false, ${motivoBloqueo('webhooks')}
        FROM wms.outbox_event WHERE id = ${payload.eventId as number}`;
      return { skipped: true, blocked: true };
    }
    const [ev] = await sql<{ id: number; event_type: string; payload: Record<string, unknown>; created_at: Date }[]>`
      SELECT id, event_type, payload, created_at FROM wms.outbox_event WHERE id = ${payload.eventId as number}`;
    if (!ev) return { skipped: true };
    const { contentType, body } = await renderDelivery(services, sub, ev);
    const ts = Math.floor(Date.now() / 1000);
    const [attemptRow] = await sql<{ n: number }[]>`SELECT count(*)::int + 1 AS n FROM wms.webhook_delivery WHERE subscription_id = ${sub.id} AND event_id = ${ev.id}`;
    let status: number | null = null;
    let error: string | null = null;
    try {
      await assertPublicUrl(sub.url);
      const res = await fetch(sub.url, {
        method: 'POST',
        redirect: 'manual', // una redirección podría llevar a la red interna
        signal: AbortSignal.timeout(10_000),
        headers: {
          'content-type': contentType,
          'x-almacen-event-id': String(ev.id),
          'x-almacen-event-type': ev.event_type,
          // Código de rastreo (W3C): el sistema que recibe puede seguir la misma traza.
          ...(job.trace_id ? { traceparent: `00-${job.trace_id}-${job.trace_id.slice(0, 16)}-01`, 'x-trace-id': job.trace_id } : {}),
          'x-almacen-timestamp': String(ts),
          'x-almacen-signature': signBody(secretFor({ secret_env: sub.secret_env, code: sub.ep_code }), ts, body),
        },
        body,
      });
      status = res.status;
      if (!res.ok) error = t('El destino respondió {status}', { status: res.status });
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }
    await sql`INSERT INTO wms.webhook_delivery (org_id, subscription_id, event_id, event_type, attempt, status_code, ok, error)
      VALUES (${sub.org_id}, ${sub.id}, ${ev.id}, ${ev.event_type}, ${attemptRow!.n}, ${status}, ${!error}, ${error})`;
    if (error) throw new Error(error); // el trabajo se reintenta con espera creciente
    return { delivered: true, status, job: job.id };
  });

  // ------------------------- Comandos -------------------------
  r.command({
    name: 'endpoint.create',
    description: m('Registra un sistema externo (ERP, tienda, socio EDI) que manda o recibe mensajes.'),
    input: z.object({
      code, name: z.string().min(1).max(120),
      secretEnv: z.string().regex(/^[A-Z][A-Z0-9_]{2,63}$/, m('Nombre de variable de entorno en MAYÚSCULAS')).optional(),
      requireSignature: z.boolean().default(true), apiKeyName: z.string().optional(),
      x12SenderId: z.string().max(15).optional(), x12ReceiverId: z.string().max(15).optional(),
    }),
    async handler(ctx, i) {
      if (i.requireSignature && !i.secretEnv) throw invalid(t('Si pides firma, indica la variable de entorno donde vive el secreto (secretEnv).'));
      let apiKeyId: string | null = null;
      if (i.apiKeyName) {
        const [k] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.api_key WHERE org_id = ${ctx.orgId} AND name = ${i.apiKeyName} AND revoked_at IS NULL`;
        if (!k) throw missing(t('No encontré la llave de API "{apiKeyName}".', { apiKeyName: i.apiKeyName }));
        apiKeyId = k.id;
      }
      const [ep] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.integration_endpoint (org_id, code, name, secret_env, require_signature, api_key_id, x12_sender_id, x12_receiver_id, created_by)
        VALUES (${ctx.orgId}, ${i.code}, ${i.name}, ${i.secretEnv ?? null}, ${i.requireSignature}, ${apiKeyId}, ${i.x12SenderId ?? null}, ${i.x12ReceiverId ?? null}, ${ctx.actor.id})
        RETURNING id`;
      await ctx.audit('endpoint.create', 'integration_endpoint', ep!.id, null, { ...i });
      return { id: ep!.id, secretConfigured: i.secretEnv ? !!process.env[i.secretEnv] : null };
    },
  });

  r.command({
    name: 'endpoint.archive',
    description: m('Desactiva un sistema externo: deja de aceptar sus mensajes.'),
    destructive: true,
    input: z.object({ code, reason: z.string().trim().min(3) }),
    needsApproval: async (i) => ({ reason: t('Desactivar la integración {code} detiene sus pedidos o avisos.', { code: i.code }) }),
    async handler(ctx, i) {
      const res = await ctx.tx`UPDATE wms.integration_endpoint SET archived_at = now() WHERE org_id = ${ctx.orgId} AND code = ${i.code} AND archived_at IS NULL RETURNING id`;
      if (!res[0]) throw missing(t('No encontré el endpoint "{code}".', { code: i.code }));
      await ctx.audit('endpoint.archive', 'integration_endpoint', res[0].id as string, null, i);
      return { archived: true };
    },
  });

  const publishInput = z.object({ endpointCode: code, messageType: z.string().regex(/^[a-z0-9_.-]+@[0-9]+$/), targetCommand: code, mapping: mappingSchema });
  const assertTarget = (name: string) => {
    const cmd = r.getCommand(name);
    if (!cmd) throw missing(t('No encontré el comando "{name}".', { name }));
    // Una integración nunca dispara comandos destructivos (archivar, corregir, ajustar a la baja).
    if (cmd.definition.destructive) throw forbidden(t('"{name}" es destructivo y no se puede disparar desde una integración.', { name }));
  };

  r.command({
    name: 'mapping.publish',
    description: m('Publica una versión nueva del mapeo de un tipo de mensaje a un comando. Las versiones anteriores se conservan.'),
    input: publishInput,
    async handler(ctx, i) {
      assertTarget(i.targetCommand);
      const [ep] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.integration_endpoint WHERE org_id = ${ctx.orgId} AND code = ${i.endpointCode} AND archived_at IS NULL`;
      if (!ep) throw missing(t('No encontré el endpoint "{endpointCode}".', { endpointCode: i.endpointCode }));
      const [v] = await ctx.tx<{ n: number }[]>`SELECT coalesce(max(version), 0)::int + 1 AS n FROM wms.mapping_profile WHERE endpoint_id = ${ep.id} AND message_type = ${i.messageType}`;
      const [m] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.mapping_profile (org_id, endpoint_id, message_type, version, target_command, mapping, created_by)
        VALUES (${ctx.orgId}, ${ep.id}, ${i.messageType}, ${v!.n}, ${i.targetCommand}, ${ctx.tx.json(i.mapping as never)}, ${ctx.actor.id}) RETURNING id`;
      await ctx.audit('mapping.publish', 'mapping_profile', m!.id, null, { ...i, version: v!.n });
      return { id: m!.id, version: v!.n };
    },
  });

  r.query({
    name: 'mapping.test',
    description: m('Prueba un mapeo contra un mensaje de ejemplo y muestra la entrada que recibiría el comando. No guarda nada.'),
    permission: 'mapping.publish',
    input: z.object({ messageType: z.string(), mapping: mappingSchema, sample: z.string().max(MAX_BODY), contentType: z.string().default('application/json') }),
    async handler(_ctx, i) {
      return { input: applyMapping(i.mapping, parseBody(i.contentType, i.messageType, i.sample)) };
    },
  });

  r.command({
    name: 'mapping.install_x12_defaults',
    description: m('Instala mapeos listos para EDI 940 (pedido de salida) y 943 (aviso de llegada).'),
    input: z.object({ endpointCode: code, warehouseCode: code, ownerCode: code.optional() }),
    async handler(ctx, i) {
      await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      if (i.ownerCode) await ownerByCode(ctx.tx, ctx.orgId, i.ownerCode);
      const owner = i.ownerCode ? { ownerCode: { const: i.ownerCode } } : {};
      const m940 = {
        fields: { warehouseCode: { const: i.warehouseCode }, ...owner, orderNumber: { path: '$.orderNumber', required: true },
          'shipTo.name': '$.shipTo.name', 'shipTo.street': '$.shipTo.street', 'shipTo.city': '$.shipTo.city',
          'shipTo.state': '$.shipTo.state', 'shipTo.postalCode': '$.shipTo.postalCode', 'shipTo.country': '$.shipTo.country',
          requestedShipDate: '$.requestedShipDate' },
        arrays: { lines: { from: '$.lines', fields: { lineNo: '$.lineNo', sku: { path: '$.sku', required: true }, qty: { path: '$.qty', type: 'number' } } } },
      };
      const m943 = {
        fields: { warehouseCode: { const: i.warehouseCode }, ...owner, asnNumber: { path: '$.asnNumber', required: true }, supplierCode: '$.supplier.code' },
        arrays: { lines: { from: '$.lines', fields: { lineNo: '$.lineNo', sku: { path: '$.sku', required: true }, qty: { path: '$.qty', type: 'number' }, lotCode: '$.lotCode' } } },
      };
      const a = await ctx.call<{ version: number }>('mapping.publish', { endpointCode: i.endpointCode, messageType: 'x12.940@1', targetCommand: 'order.create', mapping: m940 });
      const b = await ctx.call<{ version: number }>('mapping.publish', { endpointCode: i.endpointCode, messageType: 'x12.943@1', targetCommand: 'asn.create', mapping: m943 });
      return { '940': a.version, '943': b.version };
    },
  });

  r.command({
    name: 'integration.reprocess',
    description: m('Vuelve a procesar un mensaje fallido con el mapeo vigente (por ejemplo después de corregir el mapeo o dar de alta el artículo).'),
    input: z.object({ inboxId: z.string().uuid() }),
    async handler(ctx, i) {
      const [m] = await ctx.tx<{ status: string; attempts: number }[]>`SELECT status, attempts FROM wms.inbox_message WHERE id = ${i.inboxId} AND org_id = ${ctx.orgId}`;
      if (!m) throw missing(t('No encontré el mensaje.'));
      if (!['rejected', 'needs_review'].includes(m.status)) throw conflict(t('El mensaje está {status}; solo se reprocesan los rechazados o en revisión.', { status: m.status }));
      await ctx.audit('integration.reprocess', 'inbox_message', i.inboxId, null, null);
      // Se ejecuta después de esta transacción, con la llave de idempotencia del intento.
      await ctx.tx`INSERT INTO wms.job (org_id, kind, payload, max_attempts)
        VALUES (${ctx.orgId}, 'inbox.reprocess', ${ctx.tx.json({ inboxId: i.inboxId, attempt: m.attempts + 1, actorId: ctx.actor.id, actorKind: ctx.actor.kind })}, 1)`;
      return { queued: true };
    },
  });

  registerJob('inbox.reprocess', async (services, payload) => {
    const { loadUserActor } = await import('../security/actors.js');
    const actor = payload.actorKind === 'user' ? await loadUserActor(services.sql, payload.actorId as string) : null;
    if (!actor) throw new Error(t('Quien pidió reprocesar ya no está activo.'));
    return processInbox(services, actor, payload.inboxId as string, `retry${payload.attempt}`);
  });

  r.command({
    name: 'webhook.subscribe',
    description: m('Avisa a un sistema externo cuando pasa algo (por ejemplo order.shipped). Los avisos van firmados.'),
    input: z.object({
      endpointCode: code, url: z.string().url(), eventTypes: z.array(z.string().min(1)).min(1).max(30),
      format: z.enum(['json', 'x12']).default('json'), x12Set: z.enum(['944', '945', '856', '846']).optional(),
    }),
    async handler(ctx, i) {
      if (i.format === 'x12' && !i.x12Set) throw invalid(t('Para X12 indica qué documento mandar (944, 945, 856 u 846).'));
      await assertPublicUrl(i.url);
      const [ep] = await ctx.tx<{ id: string; secret_env: string | null }[]>`SELECT id, secret_env FROM wms.integration_endpoint WHERE org_id = ${ctx.orgId} AND code = ${i.endpointCode} AND archived_at IS NULL`;
      if (!ep) throw missing(t('No encontré el endpoint "{endpointCode}".', { endpointCode: i.endpointCode }));
      if (!ep.secret_env) throw invalid(t('El endpoint necesita un secreto (secretEnv) para firmar los avisos.'));
      const [s] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.webhook_subscription (org_id, endpoint_id, event_types, url, format, x12_set, created_by)
        VALUES (${ctx.orgId}, ${ep.id}, ${i.eventTypes}, ${i.url}, ${i.format}, ${i.x12Set ?? null}, ${ctx.actor.id}) RETURNING id`;
      await ctx.audit('webhook.subscribe', 'webhook_subscription', s!.id, null, i);
      return { id: s!.id };
    },
  });

  r.command({
    name: 'webhook.deactivate',
    description: m('Deja de mandar los avisos de una suscripción.'),
    input: z.object({ id: z.string().uuid() }),
    async handler(ctx, i) {
      const res = await ctx.tx`UPDATE wms.webhook_subscription SET active = false WHERE id = ${i.id} AND org_id = ${ctx.orgId} RETURNING id`;
      if (!res[0]) throw missing(t('No encontré la suscripción.'));
      await ctx.audit('webhook.deactivate', 'webhook_subscription', i.id, null, null);
      return { deactivated: true };
    },
  });

  r.command({
    name: 'inventory.publish_snapshot',
    description: m('Publica el inventario disponible por artículo (evento inventory.snapshot; en X12 sale como 846).'),
    input: z.object({ warehouseCode: code, ownerCode: code.optional() }),
    async scope(i, ctx) {
      return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
    },
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const items = await ctx.tx<{ sku: string; available: number }[]>`
        SELECT it.sku, sum(b.qty - b.allocated_qty)::float AS available FROM wms.inventory_balance b
        JOIN wms.item it ON it.id = b.item_id JOIN wms.owner o ON o.id = b.owner_id
        WHERE b.warehouse_id = ${w.id} AND b.status = 'available' AND (${i.ownerCode ?? null}::text IS NULL OR o.code = ${i.ownerCode ?? null})
        GROUP BY it.sku ORDER BY it.sku`;
      const reference = `INV-${i.warehouseCode}-${new Date().toISOString().slice(0, 10)}`;
      await ctx.emit('inventory.snapshot', { warehouseCode: i.warehouseCode, ownerCode: i.ownerCode ?? null, reference, items: [...items] });
      return { items: items.length, reference };
    },
  });

  // ------------------------- Consultas -------------------------
  r.query({
    name: 'view.endpoints',
    description: m('Sistemas externos registrados.'),
    input: z.object({}),
    async handler(ctx) {
      const rows = await ctx.db<{ secret_env: string | null }[]>`
        SELECT e.id, e.code, e.name, e.secret_env, e.require_signature, k.name AS api_key, e.x12_sender_id, e.x12_receiver_id, e.archived_at
        FROM wms.integration_endpoint e LEFT JOIN wms.api_key k ON k.id = e.api_key_id WHERE e.org_id = ${ctx.orgId} ORDER BY e.code`;
      // Solo se dice si el secreto existe; nunca su valor.
      return rows.map((r) => ({ ...r, secret_configured: r.secret_env ? !!process.env[r.secret_env] : null }));
    },
  });

  r.query({
    name: 'view.mappings',
    description: m('Mapeos publicados por endpoint y tipo de mensaje.'),
    input: z.object({ endpointCode: z.string().optional() }),
    async handler(ctx, i) {
      return ctx.db`SELECT m.id, e.code AS endpoint, m.message_type, m.version, m.target_command, m.active, m.mapping, m.created_at
        FROM wms.mapping_profile m JOIN wms.integration_endpoint e ON e.id = m.endpoint_id
        WHERE m.org_id = ${ctx.orgId} AND (${i.endpointCode ?? null}::text IS NULL OR e.code = ${i.endpointCode ?? null})
        ORDER BY e.code, m.message_type, m.version DESC`;
    },
  });

  r.query({
    name: 'view.mapping_diff',
    description: m('Diferencias entre dos versiones de un mapeo: qué campos se agregaron, quitaron o cambiaron.'),
    input: z.object({ endpointCode: z.string(), messageType: z.string(), from: z.number().int().positive(), to: z.number().int().positive() }),
    async handler(ctx, i) {
      const rows = await ctx.db<{ version: number; target_command: string; mapping: Record<string, unknown> }[]>`
        SELECT m.version, m.target_command, m.mapping FROM wms.mapping_profile m JOIN wms.integration_endpoint e ON e.id = m.endpoint_id
        WHERE m.org_id = ${ctx.orgId} AND e.code = ${i.endpointCode} AND m.message_type = ${i.messageType} AND m.version IN (${i.from}, ${i.to})`;
      const a = rows.find((r) => r.version === i.from);
      const b = rows.find((r) => r.version === i.to);
      if (!a || !b) throw missing(t('No encontré alguna de las dos versiones del mapeo.'));
      return { from: i.from, to: i.to, targetChanged: a.target_command !== b.target_command, changes: diffJson(a.mapping, b.mapping) };
    },
  });

  r.query({
    name: 'view.inbox',
    description: m('Mensajes recibidos con su estado, para revisar y reprocesar.'),
    input: z.object({ status: z.enum(['received', 'validated', 'executed', 'rejected', 'needs_review', 'pending_approval']).optional(), limit: z.number().int().max(1000).default(200) }),
    async handler(ctx, i) {
      return ctx.db`SELECT m.id, e.code AS endpoint, m.message_id, m.message_type, m.correlation_id, m.status, m.target_command,
          m.error, m.attempts, m.signature_valid, m.received_at, m.processed_at
        FROM wms.inbox_message m JOIN wms.integration_endpoint e ON e.id = m.endpoint_id
        WHERE m.org_id = ${ctx.orgId} AND (${i.status ?? null}::text IS NULL OR m.status = ${i.status ?? null})
        ORDER BY m.received_at DESC LIMIT ${i.limit}`;
    },
  });

  r.query({
    name: 'view.inbox_message',
    description: m('Detalle de un mensaje: cuerpo original, entrada traducida y resultado.'),
    input: z.object({ id: z.string().uuid() }),
    async handler(ctx, i) {
      const [m] = await ctx.db`SELECT * FROM wms.inbox_message WHERE id = ${i.id} AND org_id = ${ctx.orgId}`;
      if (!m) throw missing(t('No encontré el mensaje.'));
      return m;
    },
  });

  r.query({
    name: 'view.webhooks',
    description: m('Suscripciones de avisos y sus últimas entregas.'),
    input: z.object({}),
    async handler(ctx) {
      return ctx.db`SELECT s.id, e.code AS endpoint, s.url, s.event_types, s.format, s.x12_set, s.active,
          (SELECT count(*)::int FROM wms.webhook_delivery d WHERE d.subscription_id = s.id AND d.ok) AS delivered,
          (SELECT count(*)::int FROM wms.webhook_delivery d WHERE d.subscription_id = s.id AND NOT d.ok) AS failed_attempts
        FROM wms.webhook_subscription s JOIN wms.integration_endpoint e ON e.id = s.endpoint_id
        WHERE s.org_id = ${ctx.orgId} ORDER BY e.code`;
    },
  });

  void getServices;
}
