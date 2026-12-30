// Rutas HTTP de equipos externos.
//
// Para equipos y gateways (contrato DEVICE_API de @almacen/device-contract),
// autenticadas con el token del equipo: Authorization: Bearer aad_...
//   POST /api/devices/events               lista de eventos (máximo 500)
//   GET  /api/devices/commands?wait=25     órdenes pendientes (espera hasta 25 s)
//   POST /api/devices/commands/:id/ack     { ok, reason } confirma o rechaza una orden
//
// Para personas (sesión de la app):
//   POST /api/device-tools/test/:code      manda una orden de prueba y espera su resultado
//   GET  /api/me/device-input?after=&wait= lo que tus equipos mandaron a tu pistola
//
// Cada evento entra como el comando device.event (con su id como llave de
// idempotencia: repetirlo no duplica nada) y queda en la bitácora, también
// cuando se rechaza o falla.
import type { Context, Hono } from 'hono';
import { z } from 'zod';
import { trackError } from '../obs/errores.js';
import { DEVICE_API, DeviceEvent } from '@almacen/device-contract';
import { AppError, forbidden, invalid } from '../core/errors.js';
import { parseInput, toAppError } from '../core/bus.js';
import { hasPermission } from '../core/authz.js';
import type { Actor } from '../core/types.js';
import type { Services } from '../modules/index.js';
import { journal } from '../modules/devices-core.js';
import { readOperatorInput } from '../modules/devices.js';
import { type DeviceAuth, deviceActorOf, loadDeviceByToken } from '../security/actors.js';
import { waitFor } from '../devices/senales.js';
import { clientIp } from './security.js';
import { guardandoEnEspanol, t } from '../idiomas/index.js';

/** Máximo de eventos por llamada (lo dice el contrato). */
const MAX_EVENTS = 500;
/** Espera larga máxima para GET de órdenes y de entradas del operador. */
const MAX_WAIT_SECONDS = 25;
// Límite por equipo (no por IP: un gateway con muchos equipos sale de una sola IP).
const DEVICE_RATE_PER_MINUTE = Number(process.env.DEVICE_RATE_LIMIT_PER_MINUTE ?? 1200);

/** ¿La ruta es de la API de equipos? (tiene su propio límite por equipo, no el de IP) */
export function isDeviceApiPath(path: string): boolean {
  return path === DEVICE_API.events || path === DEVICE_API.commands || path === DEVICE_API.errors || /^\/api\/devices\/commands\/[^/]+\/ack$/.test(path);
}

// Ventana deslizante en memoria por equipo (igual idea que http/security.ts).
const hits = new Map<string, number[]>();
setInterval(() => {
  const cutoff = Date.now() - 60_000;
  for (const [k, list] of hits) {
    const kept = list.filter((t) => t > cutoff);
    if (kept.length) hits.set(k, kept);
    else hits.delete(k);
  }
}, 60_000).unref();

function overLimit(key: string, max: number): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => t > now - 60_000);
  if (list.length >= max) return true;
  list.push(now);
  hits.set(key, list);
  return false;
}

// Tokens equivocados por IP: estas rutas no usan el límite general por IP, así
// que probar tokens a ciegas se frena aquí (60 intentos fallidos por minuto).
const BAD_TOKEN_PER_MINUTE = 60;
const badTokens = (ip: string) => (hits.get(`bad:${ip}`) ?? []).filter((t) => t > Date.now() - 60_000).length;

interface Helpers {
  requireActor: (c: Context<any>) => Actor; // el Env de Hono vive en app.ts
  enforceMfa: (actor: Actor, target: string) => Promise<void>;
}

/** Equipos vigentes que maneja este token: el propio y los que conecta como gateway, por código. */
async function handledDevices(services: Services, auth: DeviceAuth) {
  const rows = await services.sql<{ id: string; org_id: string; warehouse_id: string; code: string; kind: string }[]>`
    SELECT id, org_id, warehouse_id, code, kind FROM wms.device
    WHERE org_id = ${auth.orgId} AND archived_at IS NULL AND status = 'active' AND (id = ${auth.id} OR gateway_id = ${auth.id})`;
  return new Map(rows.map((r) => [r.code, r]));
}

export function registerDeviceRoutes(app: Hono<any>, services: Services, h: Helpers) {
  const { sql, bus } = services;

  /** Autentica al equipo por su token y anota su última señal. */
  const authDevice = async (c: Context): Promise<DeviceAuth> => {
    const header = c.req.header('authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const ip = clientIp(c);
    if (badTokens(ip) >= BAD_TOKEN_PER_MINUTE) throw new AppError('rate_limited', t('Demasiados intentos con token equivocado. Espera un minuto.'), 429);
    const auth = token ? await loadDeviceByToken(sql, token) : null;
    if (!auth) {
      overLimit(`bad:${ip}`, Number.POSITIVE_INFINITY); // solo cuenta el intento
      throw new AppError('device_unauthorized', t('Token de equipo inválido, archivado o desactivado.'), 401);
    }
    if (overLimit(auth.id, DEVICE_RATE_PER_MINUTE)) throw new AppError('rate_limited', t('Demasiadas solicitudes de este equipo. Espera un momento.'), 429);
    // Última señal: a lo más una escritura cada 5 segundos por equipo.
    await sql`
      INSERT INTO wms.device_presence (device_id, org_id, last_ip) VALUES (${auth.id}, ${auth.orgId}, ${ip})
      ON CONFLICT (device_id) DO UPDATE SET last_seen_at = now(), last_ip = EXCLUDED.last_ip
      WHERE wms.device_presence.last_seen_at < now() - interval '5 seconds'`;
    return auth;
  };

  // ---------------- Eventos ----------------
  app.post(DEVICE_API.events, async (c) => {
    const auth = await authDevice(c);
    const body = await c.req.json().catch(() => null) as unknown;
    const list = Array.isArray(body) ? body : (body as { events?: unknown })?.events;
    if (!Array.isArray(list)) throw invalid(t('Manda una lista de eventos (o { "events": [...] }).'));
    if (list.length > MAX_EVENTS) throw invalid(t('Máximo {max} eventos por llamada.', { max: MAX_EVENTS }));
    const devices = await handledDevices(services, auth);
    const results: { id: string | null; status: 'ok' | 'duplicate' | 'error' | 'rejected'; result?: unknown; error?: { code: string; message: string } }[] = [];
    // El diario del equipo se guarda en español; la respuesta sale en el idioma de quien llama.
    return c.json(await guardandoEnEspanol(async () => {
      // En orden: un escaneo y su peso llegan en la secuencia en que pasaron.
      for (const raw of list) {
        const rawId = typeof (raw as { id?: unknown })?.id === 'string' ? String((raw as { id: string }).id) : null;
        const parsed = DeviceEvent.safeParse(raw);
        if (!parsed.success) {
          const issue = parsed.error.issues[0];
          const message = issue ? t('Evento inválido en "{field}": {message}.', { field: issue.path.join('.'), message: issue.message }) : t('Evento inválido.');
          await journal(sql, auth.orgId, { deviceId: auth.id, direction: 'in', kind: 'invalid', messageId: z.string().uuid().safeParse(rawId).success ? rawId : null,
            status: 'rejected', detail: { message } });
          results.push({ id: rawId, status: 'rejected', error: { code: 'invalid', message } });
          continue;
        }
        const ev = parsed.data;
        // El evento debe ser de este equipo o de uno que conecta como gateway (y de su organización).
        const target = devices.get(ev.deviceCode);
        if (!target) {
          const message = t('El equipo "{deviceCode}" no existe en tu organización o este token no lo maneja.', { deviceCode: ev.deviceCode });
          await journal(sql, auth.orgId, { deviceId: auth.id, direction: 'in', kind: ev.type, messageId: ev.id, status: 'rejected', detail: { message } });
          results.push({ id: ev.id, status: 'rejected', error: { code: 'unknown_device', message } });
          continue;
        }
        const actor = deviceActorOf(target);
        try {
          const out = await bus.execute(actor, 'device.event', ev, { idempotencyKey: `device-event:${ev.id}` });
          if (out.status === 'done' && out.replayed) {
            await journal(sql, auth.orgId, { deviceId: target.id, direction: 'in', kind: ev.type, messageId: ev.id, status: 'duplicate', detail: {} });
            results.push({ id: ev.id, status: 'duplicate', result: out.result });
          } else {
            results.push({ id: ev.id, status: 'ok', result: out.status === 'done' ? out.result : out });
          }
        } catch (err) {
          const e = toAppError(err);
          await journal(sql, auth.orgId, { deviceId: target.id, direction: 'in', kind: ev.type, messageId: ev.id, status: 'error',
            detail: { code: e.code, message: e.message } });
          results.push({ id: ev.id, status: 'error', error: { code: e.code, message: e.message } });
          // En voz, el operador escucha por qué no se pudo (en lugar de quedarse esperando).
          if (ev.type === 'voice_confirm' && target.kind === 'voice') {
            await bus.execute(actor, 'device.say', { operator: ev.operator, text: t('No se pudo. {message}', { message: e.message }).slice(0, 500) }).catch(() => {});
          }
        }
      }
      return { results };
    }));
  });

  // ---------------- Órdenes (espera larga) ----------------
  app.get(DEVICE_API.commands, async (c) => {
    const auth = await authDevice(c);
    const wait = Math.min(Math.max(Number(c.req.query('wait') ?? 0) || 0, 0), MAX_WAIT_SECONDS) * 1000;
    const deadline = Date.now() + wait;
    const devices = [...(await handledDevices(services, auth)).values()];
    const ids = devices.map((d) => d.id);
    const keys = ids.map((id) => `device:${id}`);
    for (;;) {
      // Revisión barata (solo lectura); si hay algo, se toma con el comando que las marca enviadas.
      const [pending] = await sql`
        SELECT 1 FROM wms.device_command WHERE device_id = ANY(${ids}) AND expires_at > now()
          AND (status = 'queued' OR (status = 'sent' AND sent_at < now() - interval '20 seconds')) LIMIT 1`;
      if (pending) {
        const out = await bus.execute(auth.actor, 'device.commands_take', {});
        const commands = out.status === 'done' ? (out.result as { commands: unknown[] }).commands : [];
        if (commands.length) return c.json({ commands });
      }
      const left = deadline - Date.now();
      if (left <= 0) return c.json({ commands: [] });
      // Espera el aviso de una orden nueva, o revisa otra vez en un segundo (varias instancias).
      await waitFor(keys, Math.min(left, 1000), c.req.raw.signal);
      if (c.req.raw.signal?.aborted) return c.json({ commands: [] });
    }
  });

  app.post('/api/devices/commands/:id/ack', async (c) => {
    const auth = await authDevice(c);
    const id = c.req.param('id');
    const body = parseInput(z.object({ ok: z.boolean(), reason: z.string().max(200).optional() }), await c.req.json().catch(() => ({})));
    if (!z.string().uuid().safeParse(id).success) throw invalid(t('El id de la orden no es válido.'));
    const out = await bus.execute(auth.actor, 'device.command_ack', { commandId: id, ...body }, { idempotencyKey: `device-ack:${id}:${body.ok}` });
    return c.json(out.status === 'done' ? out.result as object : out);
  });

  // ---------------- Errores del gateway (rastreo de errores, src/obs/errores.ts) ----------------
  // El gateway manda aquí lo que anotó como ERROR (un equipo que no abre, un
  // evento rechazado). Cuenta en el límite por equipo y el texto se limpia de
  // secretos antes de guardarse; no lleva datos de personas.
  app.post(DEVICE_API.errors, async (c) => {
    const auth = await authDevice(c);
    const body = parseInput(z.object({
      message: z.string().min(1).max(1000), where: z.string().max(200).optional(), code: z.string().max(80).optional(),
      deviceCode: z.string().max(64).optional(), release: z.string().max(40).optional(),
    }), await c.req.json().catch(() => ({})));
    const where = [body.deviceCode ?? auth.code, body.where].filter(Boolean).join(' · ');
    const fp = trackError(sql, { source: 'gateway', level: 'error', orgId: auth.orgId, code: body.code ?? 'gateway', where, message: body.message, release: body.release ?? null });
    return c.json({ ok: true, fingerprint: fp }, 202);
  });

  // ---------------- Para personas ----------------

  // Prueba del asistente: manda "test" y espera hasta ?wait= segundos (10 por omisión) a que el equipo conteste.
  app.post('/api/device-tools/test/:code', async (c) => {
    const actor = h.requireActor(c);
    await h.enforceMfa(actor, 'device.test');
    const started = Date.now();
    const out = await bus.execute(actor, 'device.test', { code: c.req.param('code') });
    if (out.status !== 'done') return c.json(out, 202);
    const { commandId } = out.result as { commandId: string };
    const wait = Math.min(Math.max(Number(c.req.query('wait') ?? 10) || 0, 0), MAX_WAIT_SECONDS) * 1000;
    const deadline = started + wait;
    for (;;) {
      const [cmd] = await sql<{ status: string; result_reason: string | null }[]>`
        SELECT status, result_reason FROM wms.device_command WHERE id = ${commandId} AND org_id = ${actor.orgId}`;
      const done = cmd && !['queued', 'sent'].includes(cmd.status);
      const left = deadline - Date.now();
      if (done || left <= 0) {
        return c.json({
          commandId, status: cmd?.status ?? 'unknown', ok: cmd?.status === 'acked', reason: cmd?.result_reason ?? null,
          latencyMs: done ? Date.now() - started : null,
          message: cmd?.status === 'acked' ? t('El equipo respondió: está conectado.')
            : cmd?.status === 'failed' ? t('El equipo respondió con un problema: {result_reason}.', { result_reason: cmd.result_reason ?? t('sin motivo') })
            : cmd?.status === 'sent' ? t('El equipo recibió la prueba pero todavía no contesta.')
            : t('El equipo no ha recogido la prueba: revisa que el gateway esté encendido y tenga el token correcto.'),
        });
      }
      await waitFor([`command:${commandId}`], Math.min(left, 500), c.req.raw.signal);
    }
  });

  // Entradas de equipos para la pistola del operador (escáner de anillo, báscula, RFID), con espera larga.
  app.get('/api/me/device-input', async (c) => {
    const actor = h.requireActor(c);
    if (actor.kind !== 'user' || !actor.id) throw forbidden(t('Solo para personas.'));
    if (!hasPermission(actor.permissions, 'me.device_input')) throw forbidden();
    const after = Math.max(Number(c.req.query('after') ?? 0) || 0, 0);
    const wait = Math.min(Math.max(Number(c.req.query('wait') ?? 0) || 0, 0), MAX_WAIT_SECONDS) * 1000;
    const deadline = Date.now() + wait;
    for (;;) {
      const items = await readOperatorInput(sql, actor.id, after);
      const left = deadline - Date.now();
      if (items.length || left <= 0) return c.json({ items, lastId: items.at(-1)?.id ?? after });
      await waitFor([`user:${actor.id}`], Math.min(left, 1000), c.req.raw.signal);
      if (c.req.raw.signal?.aborted) return c.json({ items: [], lastId: after });
    }
  });
}
