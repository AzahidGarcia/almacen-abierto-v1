// Broker MQTT mínimo EN MEMORIA, solo para pruebas y la simulación.
// Entiende lo justo de MQTT 3.1.1: conectar, suscribirse (con + y #),
// publicar (QoS 0 y 1) y ping. No guarda nada ni tiene seguridad:
// en producción usa un broker de verdad (Mosquitto, EMQX, etc.).
import { createServer, type Socket } from 'node:net';
import mqttPacket from 'mqtt-packet';
import { topicMatches } from '../adapters/mqtt-generic.js';

export interface MiniBroker {
  port: number;
  url: string;
  /** Mensajes publicados (tema y texto), para revisar en pruebas. */
  published: { topic: string; payload: string }[];
  /** Cuántos temas tienen suscritos en total los clientes conectados. */
  subscriptionCount(): number;
  /** Publica desde "afuera" (como si fuera un equipo). */
  publish(topic: string, payload: string): void;
  close(): Promise<void>;
}

export async function startMiniBroker(opts: { port?: number; host?: string; user?: string; password?: string } = {}): Promise<MiniBroker> {
  const clients = new Map<Socket, string[]>(); // conexión → temas suscritos
  const published: MiniBroker['published'] = [];
  const send = (s: Socket, p: mqttPacket.Packet) => { if (!s.destroyed) s.write(mqttPacket.generate(p)); };
  const deliver = (topic: string, payload: Buffer) => {
    published.push({ topic, payload: payload.toString('utf8') });
    for (const [s, subs] of clients) if (subs.some((f) => topicMatches(f, topic))) send(s, { cmd: 'publish', topic, payload, qos: 0, retain: false, dup: false });
  };
  const server = createServer((s) => {
    const parser = mqttPacket.parser({ protocolVersion: 4 });
    s.on('data', (d) => parser.parse(d));
    s.on('close', () => clients.delete(s));
    s.on('error', () => {});
    parser.on('error', () => s.destroy());
    parser.on('packet', (p: mqttPacket.Packet) => {
      switch (p.cmd) {
        case 'connect': {
          const bad = opts.user !== undefined && (p.username !== opts.user || p.password?.toString() !== opts.password);
          send(s, { cmd: 'connack', returnCode: bad ? 4 : 0, sessionPresent: false });
          if (bad) s.end(); else clients.set(s, []);
          break;
        }
        case 'subscribe':
          clients.get(s)?.push(...p.subscriptions.map((x) => x.topic));
          send(s, { cmd: 'suback', messageId: p.messageId, granted: p.subscriptions.map(() => 0) });
          break;
        case 'unsubscribe':
          clients.set(s, (clients.get(s) ?? []).filter((t) => !p.unsubscriptions.includes(t)));
          send(s, { cmd: 'unsuback', messageId: p.messageId, granted: [] });
          break;
        case 'publish':
          if (p.qos === 1) send(s, { cmd: 'puback', messageId: p.messageId });
          deliver(p.topic, Buffer.isBuffer(p.payload) ? p.payload : Buffer.from(p.payload));
          break;
        case 'pingreq': send(s, { cmd: 'pingresp' }); break;
        case 'disconnect': s.end(); break;
        default: break;
      }
    });
  });
  await new Promise<void>((r) => server.listen(opts.port ?? 0, opts.host ?? '127.0.0.1', r));
  const port = (server.address() as { port: number }).port;
  return {
    port,
    url: `mqtt://${opts.host ?? '127.0.0.1'}:${port}`,
    published,
    subscriptionCount: () => [...clients.values()].reduce((n, subs) => n + subs.length, 0),
    publish: (topic, payload) => deliver(topic, Buffer.from(payload)),
    close: () => new Promise((r) => { for (const k of clients.keys()) k.destroy(); server.close(() => r()); }),
  };
}
