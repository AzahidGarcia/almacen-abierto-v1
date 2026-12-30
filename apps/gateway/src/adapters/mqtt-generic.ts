// Adaptador mqtt-generic: equipo que publica y escucha en temas MQTT.
//
// MQTT es común en sensores, básculas de piso, contadores de banda, luces y
// equipos IoT. El equipo publica en un tema (por ejemplo "planta/basc01/peso")
// y el gateway lo convierte en un evento del contrato. Las órdenes del WMS se
// publican en otro tema para que el equipo las ejecute.
//
// Configuración:
//   adaptador: mqtt-generic
//   opciones:
//     url: mqtt://192.168.1.10:1883        # mqtts:// para cifrado
//     usuario: gateway                     # opcional
//     contrasena_env: ALMACEN_MQTT_CLAVE   # opcional, nunca la contraseña en el archivo
//     escuchar:
//       - tema: planta/basc01/peso
//         tipo: weight
//         formato: json                    # {"grams": 1250, "stable": true}
//       - tema: planta/tunel1/codigo
//         tipo: scan
//         formato: texto                   # el mensaje es el código tal cual
//     ordenes:
//       tema: planta/{equipo}/ordenes/{tipo}
//       esperar_resultado:                 # opcional: el equipo contesta {"id": "...", "ok": true}
//         tema: planta/{equipo}/resultados
//         tiempo_ms: 5000
import { readFileSync } from 'node:fs';
import { buildEvent, type EventInput } from '@almacen/device-sdk';
import type { DeviceCommand } from '@almacen/device-contract';
import mqtt, { type MqttClient } from 'mqtt';
import { z } from 'zod';
import { explainDeviceError } from '../errors.js';
import { clip } from '../log.js';
import { defineAdapter } from './types.js';
import { t } from '../textos.js';

const EVENT_TYPES = ['heartbeat', 'scan', 'weight', 'rfid_read', 'divert_confirm', 'light_ack', 'voice_confirm', 'robot_state', 'command_result'] as const;

const Options = z.object({
  url: z.string().regex(/^(mqtt|mqtts|ws|wss):\/\//, 'debe empezar con mqtt://, mqtts://, ws:// o wss://'),
  usuario: z.string().optional(),
  contrasena_env: z.string().optional(),
  client_id: z.string().optional(),
  /** Archivo con el certificado de la CA (si el broker usa uno propio). */
  ca_archivo: z.string().optional(),
  escuchar: z.array(z.object({
    tema: z.string().min(1),
    tipo: z.enum(EVENT_TYPES),
    formato: z.enum(['json', 'texto']).default('json'),
    /** Para json: campo del evento → ruta en el mensaje (por ejemplo grams: "lectura.peso_g"). */
    campos: z.record(z.string(), z.string()).optional(),
    /** Para weight en texto: en qué unidad viene el número. */
    unidad: z.enum(['g', 'kg']).default('g'),
  })).default([]),
  ordenes: z.object({
    tema: z.string().min(1),
    qos: z.union([z.literal(0), z.literal(1), z.literal(2)]).default(1),
    esperar_resultado: z.object({ tema: z.string().min(1), tiempo_ms: z.number().int().min(100).default(5000) }).optional(),
  }).optional(),
});
type Options = z.output<typeof Options>;

/** ¿El tema recibido coincide con el patrón (con + y #)? */
export function topicMatches(pattern: string, topic: string): boolean {
  const p = pattern.split('/');
  const t = topic.split('/');
  for (let i = 0; i < p.length; i++) {
    if (p[i] === '#') return true;
    if (i >= t.length) return false;
    if (p[i] !== '+' && p[i] !== t[i]) return false;
  }
  return p.length === t.length;
}

/** Lee "a.b.c" dentro de un objeto. */
function pick(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), obj);
}

/** Convierte un mensaje MQTT en los campos del evento (sin id/hora/código). */
export function messageToEvent(rule: Options['escuchar'][number], payload: Buffer): EventInput {
  const text = payload.toString('utf8').trim();
  if (rule.formato === 'texto') {
    switch (rule.tipo) {
      case 'scan': return { type: 'scan', data: text };
      case 'weight': {
        const n = Number(text.replace(',', '.'));
        return { type: 'weight', grams: rule.unidad === 'kg' ? n * 1000 : n, stable: true };
      }
      case 'rfid_read': return { type: 'rfid_read', epcs: text.split(/[\s,;]+/).filter(Boolean) };
      case 'heartbeat': return { type: 'heartbeat', info: { texto: text.slice(0, 200) } };
      default: throw new Error(`el tipo ${rule.tipo} necesita formato json`);
    }
  }
  const body = JSON.parse(text) as Record<string, unknown>;
  const fields: Record<string, unknown> = { ...(body && typeof body === 'object' ? body : {}) };
  for (const [field, path] of Object.entries(rule.campos ?? {})) fields[field] = pick(body, path);
  // El tipo y el código del equipo siempre los pone el gateway, no el mensaje.
  delete fields.deviceCode;
  return { ...fields, type: rule.tipo } as EventInput;
}

/** Arma las opciones de conexión de la librería mqtt (sin poner secretos en el registro). */
function connectOptions(o: Options, deviceCode: string): mqtt.IClientOptions {
  const password = o.contrasena_env ? process.env[o.contrasena_env] : undefined;
  if (o.contrasena_env && !password) throw new Error(`Falta la variable de entorno ${o.contrasena_env} (contraseña del broker MQTT).`);
  return {
    clientId: o.client_id ?? `almacen-gw-${deviceCode}-${Math.random().toString(16).slice(2, 8)}`,
    username: o.usuario,
    password,
    ca: o.ca_archivo ? readFileSync(o.ca_archivo) : undefined,
    reconnectPeriod: 2000,
    connectTimeout: 10_000,
    clean: true,
  };
}

const KINDS = ['scanner', 'scale', 'rfid_reader', 'conveyor', 'sorter', 'light_module', 'other'] as const;

const fill = (tpl: string, deviceCode: string, type?: string) => tpl.replaceAll('{equipo}', deviceCode).replaceAll('{tipo}', type ?? '');

export default defineAdapter({
  name: 'mqtt-generic',
  kinds: KINDS,
  description: 'Equipo que publica y escucha en temas MQTT configurables (JSON o texto).',
  options: Options,
  create(ctx) {
    let client: MqttClient | null = null;
    let o: Options;
    // Órdenes esperando la respuesta del equipo: id → resolver.
    const waiting = new Map<string, (r: { ok: boolean; reason?: string }) => void>();
    return {
      name: 'mqtt-generic',
      kinds: KINDS,
      async start(config, emit) {
        o = Options.parse(config);
        const where = t('el broker MQTT {host}', { host: new URL(o.url).host });
        client = mqtt.connect(o.url, connectOptions(o, ctx.deviceCode));
        let lastErr = '';
        client.on('connect', () => {
          lastErr = '';
          ctx.log.info(ctx.deviceCode, `Conectado con ${where}.`);
          const topics = o.escuchar.map((r) => fill(r.tema, ctx.deviceCode));
          if (o.ordenes?.esperar_resultado) topics.push(fill(o.ordenes.esperar_resultado.tema, ctx.deviceCode));
          if (topics.length) client!.subscribe(topics, { qos: 1 }, (err) => { if (err) ctx.log.warn(ctx.deviceCode, `No se pudo suscribir: ${err.message}`); });
        });
        client.on('error', (err) => {
          const msg = explainDeviceError(err, where);
          if (msg !== lastErr) ctx.log.warn(ctx.deviceCode, msg);
          lastErr = msg;
        });
        client.on('offline', () => { if (!lastErr) ctx.log.warn(ctx.deviceCode, `Sin conexión con ${where}; se reintentará.`); });
        client.on('message', (topic, payload) => {
          // ¿Es la respuesta a una orden?
          const res = o.ordenes?.esperar_resultado;
          if (res && topicMatches(fill(res.tema, ctx.deviceCode), topic)) {
            try {
              const r = JSON.parse(payload.toString('utf8')) as { id?: string; commandId?: string; ok?: boolean; reason?: string };
              const id = r.commandId ?? r.id;
              if (id && waiting.has(id)) waiting.get(id)!({ ok: r.ok === true, reason: typeof r.reason === 'string' ? r.reason : undefined });
            } catch {}
            return;
          }
          const rule = o.escuchar.find((r) => topicMatches(fill(r.tema, ctx.deviceCode), topic));
          if (!rule) return;
          try {
            emit(buildEvent(ctx.deviceCode, messageToEvent(rule, payload)));
          } catch (err) {
            ctx.log.warn(ctx.deviceCode, `Mensaje en "${clip(topic, 60)}" no se pudo convertir: ${clip((err as Error).message, 150)}`);
          }
        });
      },
      async send(cmd: DeviceCommand) {
        if (!client) return { ok: false, reason: t('MQTT no iniciado') };
        if (cmd.type === 'test') return client.connected ? { ok: true } : { ok: false, reason: t('sin conexión con el broker MQTT') };
        if (!o.ordenes) return { ok: false, reason: t('este equipo no tiene tema de órdenes configurado') };
        if (!client.connected) return { ok: false, reason: t('sin conexión con el broker MQTT') };
        const topic = fill(o.ordenes.tema, ctx.deviceCode, cmd.type);
        const res = o.ordenes.esperar_resultado;
        // Se prepara la espera ANTES de publicar para no perder una respuesta rápida.
        const answer = res ? new Promise<{ ok: boolean; reason?: string }>((resolve) => {
          const espera = setTimeout(() => { waiting.delete(cmd.id); resolve({ ok: false, reason: t('el equipo no confirmó en {ms} ms', { ms: res.tiempo_ms }) }); }, res.tiempo_ms);
          waiting.set(cmd.id, (r) => { clearTimeout(espera); waiting.delete(cmd.id); resolve(r); });
        }) : null;
        try {
          await client.publishAsync(topic, JSON.stringify(cmd), { qos: o.ordenes.qos });
        } catch (err) {
          waiting.delete(cmd.id);
          return { ok: false, reason: t('no se pudo publicar: {error}', { error: (err as Error).message }) };
        }
        return answer ? answer : { ok: true };
      },
      async stop() {
        for (const r of waiting.values()) r({ ok: false, reason: t('el gateway se detuvo') });
        waiting.clear();
        await client?.endAsync(true).catch(() => {});
        client = null;
      },
    };
  },
  async check(o, ctx) {
    const where = `el broker MQTT ${new URL(o.url).host}`;
    let opts: mqtt.IClientOptions;
    try { opts = connectOptions(o, ctx.deviceCode); } catch (err) { return { ok: false, detail: (err as Error).message }; }
    try {
      const c = await mqtt.connectAsync(o.url, { ...opts, reconnectPeriod: 0, connectTimeout: 5000 });
      await c.endAsync(true);
      return { ok: true, detail: `${where} acepta la conexión${o.usuario ? ` con el usuario ${o.usuario}` : ''}.` };
    } catch (err) {
      return { ok: false, detail: explainDeviceError(err, where) };
    }
  },
});
