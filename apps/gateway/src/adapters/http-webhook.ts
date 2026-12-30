// Adaptador http-webhook: equipo que habla HTTP con JSON.
//
// Sirve en los dos sentidos (se puede usar uno o los dos):
//   escuchar: el equipo hace POST al gateway con sus eventos.
//             Cuerpo: un evento { "type": "scan", "data": "..." }, una lista,
//             o { "events": [...] }. id, hora y código del equipo se llenan solos.
//   enviar:   el gateway hace POST al equipo con cada orden (JSON del contrato).
//             El equipo contesta 2xx (hecho) o { "ok": false, "reason": "..." }.
//
// Configuración:
//   adaptador: http-webhook
//   opciones:
//     escuchar:
//       puerto: 8701
//       ruta: /evento
//       secreto_env: ALMACEN_WEBHOOK_SECRETO   # obligatorio si se escucha en la red
//     enviar:
//       url: http://192.168.1.70/ordenes
//       secreto_env: ALMACEN_EQUIPO_CLAVE      # opcional: va como "Authorization: Bearer ..."
import { timingSafeEqual } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { buildEvent, explainNetworkError, type EventInput } from '@almacen/device-sdk';
import type { DeviceCommand } from '@almacen/device-contract';
import { z } from 'zod';
import { defineAdapter } from './types.js';
import { t } from '../textos.js';

const KINDS = ['scanner', 'scale', 'conveyor', 'sorter', 'light_module', 'voice', 'other'] as const;
const LOCAL_HOSTS = ['127.0.0.1', 'localhost', '::1'];

const Options = z.object({
  escuchar: z.object({
    host: z.string().default('0.0.0.0'),
    puerto: z.number().int().min(1).max(65535),
    ruta: z.string().default('/evento'),
    secreto_env: z.string().optional(),
    ips_permitidas: z.array(z.string()).optional(),
  }).optional(),
  enviar: z.object({
    url: z.string().url(),
    secreto_env: z.string().optional(),
    tiempo_ms: z.number().int().min(100).max(60_000).default(5000),
  }).optional(),
})
  .refine((o) => o.escuchar || o.enviar, { message: 'pon "escuchar", "enviar" o los dos' })
  // Escuchar en la red sin secreto dejaría que cualquiera mande eventos en nombre del equipo.
  .refine((o) => !o.escuchar || o.escuchar.secreto_env || LOCAL_HOSTS.includes(o.escuchar.host), {
    message: 'para escuchar en la red pon secreto_env (o host: 127.0.0.1 si el equipo está en esta computadora)',
    path: ['escuchar', 'secreto_env'],
  });
type Options = z.output<typeof Options>;

function sameSecret(a: string, b: string): boolean {
  const x = Buffer.from(a); const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Saca la lista de eventos de cualquiera de las tres formas aceptadas. */
export function bodyToEvents(body: unknown): EventInput[] {
  const list = Array.isArray(body) ? body : body && typeof body === 'object' && Array.isArray((body as { events?: unknown }).events) ? (body as { events: unknown[] }).events : [body];
  return list.map((e) => {
    if (!e || typeof e !== 'object') throw new Error('cada evento debe ser un objeto JSON');
    const { deviceCode: _ignored, ...rest } = e as Record<string, unknown>;
    return rest as EventInput;
  });
}

export default defineAdapter({
  name: 'http-webhook',
  kinds: KINDS,
  description: 'Equipo que manda eventos por POST al gateway y/o recibe las órdenes por POST (webhook).',
  options: Options,
  create(ctx) {
    let server: Server | null = null;
    let o: Options;
    return {
      name: 'http-webhook',
      kinds: KINDS,
      async start(config, emit) {
        o = Options.parse(config);
        const l = o.escuchar;
        if (!l) return;
        const secret = l.secreto_env ? process.env[l.secreto_env] : undefined;
        if (l.secreto_env && !secret) throw new Error(`Falta la variable de entorno ${l.secreto_env} (secreto del webhook).`);
        server = createServer((req, res) => {
          const reply = (status: number, body: unknown) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
          const ip = (req.socket.remoteAddress ?? '').replace(/^::ffff:/, '');
          if (l.ips_permitidas?.length && !l.ips_permitidas.includes(ip)) return reply(403, { error: 'IP no permitida' });
          if (req.method !== 'POST' || (req.url ?? '').split('?')[0] !== l.ruta) return reply(404, { error: `usa POST ${l.ruta}` });
          if (secret && !sameSecret(req.headers.authorization ?? '', `Bearer ${secret}`)) return reply(401, { error: 'falta o no coincide el secreto (Authorization: Bearer ...)' });
          const chunks: Buffer[] = [];
          let size = 0;
          req.on('data', (c: Buffer) => { size += c.length; if (size > 2_000_000) req.destroy(); else chunks.push(c); });
          req.on('end', () => {
            let events;
            try {
              // Se validan TODOS antes de aceptar alguno: o entran todos o ninguno.
              events = bodyToEvents(JSON.parse(Buffer.concat(chunks).toString('utf8'))).map((e) => buildEvent(ctx.deviceCode, e));
            } catch (err) {
              return reply(400, { error: (err as Error).message.slice(0, 300) });
            }
            for (const e of events) emit(e);
            reply(202, { recibidos: events.length });
          });
        });
        await new Promise<void>((resolve, reject) => { server!.once('error', reject); server!.listen(l.puerto, l.host, () => resolve()); });
        ctx.log.info(ctx.deviceCode, `Esperando eventos en http://${l.host}:${l.puerto}${l.ruta}.`);
      },
      async send(cmd: DeviceCommand) {
        if (!o.enviar) {
          if (cmd.type === 'test') return server ? { ok: true } : { ok: false, reason: t('el gateway no está escuchando') };
          return { ok: false, reason: t('este equipo no tiene "enviar" configurado') };
        }
        const secret = o.enviar.secreto_env ? process.env[o.enviar.secreto_env] : undefined;
        try {
          const res = await fetch(o.enviar.url, {
            method: 'POST',
            headers: { 'content-type': 'application/json', ...(secret ? { authorization: `Bearer ${secret}` } : {}) },
            body: JSON.stringify(cmd),
            signal: AbortSignal.timeout(o.enviar.tiempo_ms),
          });
          const text = await res.text().catch(() => '');
          let body: { ok?: unknown; reason?: unknown } = {};
          try { body = JSON.parse(text); } catch {}
          if (!res.ok) return { ok: false, reason: (typeof body.reason === 'string' ? t('el equipo contestó {status}: {reason}', { status: res.status, reason: body.reason }) : t('el equipo contestó {status}', { status: res.status })).slice(0, 200) };
          if (body.ok === false) return { ok: false, reason: typeof body.reason === 'string' ? body.reason.slice(0, 200) : t('el equipo rechazó la orden') };
          return { ok: true };
        } catch (err) {
          return { ok: false, reason: t('no se pudo llamar al equipo: {error}', { error: explainNetworkError(err).message }).slice(0, 200) };
        }
      },
      async stop() {
        if (server) { server.closeAllConnections(); await new Promise((r) => server!.close(() => r(null))); }
        server = null;
      },
    };
  },
  async check(o) {
    const parts: string[] = [];
    let ok = true;
    if (o.escuchar) {
      const l = o.escuchar;
      if (l.secreto_env && !process.env[l.secreto_env]) { ok = false; parts.push(`Falta la variable de entorno ${l.secreto_env}.`); }
      const probe = await new Promise<string | null>((resolve) => {
        const s = createServer();
        s.once('error', (e: NodeJS.ErrnoException) => resolve(e.code === 'EADDRINUSE' ? `el puerto ${l.puerto} ya lo usa otro programa` : e.message));
        s.listen(l.puerto, l.host, () => s.close(() => resolve(null)));
      });
      if (probe) { ok = false; parts.push(`No se puede escuchar: ${probe}.`); } else parts.push(`Se puede escuchar en ${l.host}:${l.puerto}${l.ruta}.`);
    }
    if (o.enviar) {
      try {
        // Solo se pregunta si el equipo contesta (cualquier respuesta HTTP sirve); no se manda ninguna orden.
        const r = await fetch(o.enviar.url, { method: 'HEAD', signal: AbortSignal.timeout(o.enviar.tiempo_ms) });
        parts.push(`El equipo contesta en ${new URL(o.enviar.url).host} (HTTP ${r.status}).`);
      } catch (err) {
        ok = false;
        parts.push(`El equipo no contesta en ${new URL(o.enviar.url).host}: ${explainNetworkError(err).message}.`);
      }
    }
    return { ok, detail: parts.join(' ') };
  },
});
