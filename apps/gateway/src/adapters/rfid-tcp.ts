// Adaptador rfid-tcp: lector RFID que manda los EPC leídos por TCP o por HTTP.
//
// Casi todos los lectores fijos (y los portales de andén) pueden mandar sus
// lecturas en texto por TCP o como JSON a una URL. Este adaptador soporta:
//   modo: cliente   → el gateway se conecta al lector (host + puerto)
//   modo: servidor  → el lector se conecta al gateway por TCP
//   modo: http      → el lector hace POST con JSON al gateway
// Formatos:
//   lineas: un EPC por línea, opcionalmente "EPC,antena" o "EPC;antena;rssi"
//   json:   { "epcs": [...], "antenna": "1" } o lista de { "epc"|"idHex", "antenna" }
//           (también { "data": { "idHex": "...", "antenna": 1 } }, que usan varios lectores)
//
// Un lector reporta la misma etiqueta muchas veces por segundo: se agrupan las
// lecturas cada agrupar_ms y una misma etiqueta no se repite antes de ignorar_repetidos_ms.
//
// LLRP completo (el protocolo estándar de lectores, binario, puerto 5084) queda
// para después: la mayoría de los lectores pueden mandar TCP/HTTP sin LLRP.
import { createServer, type Server } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { buildEvent } from '@almacen/device-sdk';
import { z } from 'zod';
import { LineSplitter, parseSuffix } from './shared/lines.js';
import { ByteLink, probeLink } from './shared/link.js';
import { ListenOptions, listenTcp, probeListen, type TcpListener } from './shared/tcp-server.js';
import { defineAdapter } from './types.js';
import { t } from '../textos.js';

const Common = {
  formato: z.enum(['lineas', 'json']).default('lineas'),
  agrupar_ms: z.number().int().min(0).max(10_000).default(300),
  ignorar_repetidos_ms: z.number().int().min(0).default(2000),
  /** Solo acepta EPC en hexadecimal (descarta basura). */
  solo_hex: z.boolean().default(true),
};

const Options = z.discriminatedUnion('modo', [
  z.object({ modo: z.literal('cliente'), host: z.string().min(1), puerto: z.number().int().min(1).max(65535), ...Common }),
  z.object({ modo: z.literal('servidor'), ...ListenOptions.shape, ...Common }),
  z.object({
    modo: z.literal('http'), ...ListenOptions.shape, ...Common,
    ruta: z.string().default('/rfid'),
    /** Variable de entorno con un secreto que el lector manda en "Authorization: Bearer ...". */
    secreto_env: z.string().optional(),
  }),
]);
type Options = z.output<typeof Options>;

interface TagRead { epc: string; antenna?: string }

/** Lee "EPC", "EPC,antena" o "EPC;antena;rssi". */
export function parseTagLine(line: string): TagRead | null {
  const [epc, antenna] = line.split(/[,;\t ]+/);
  if (!epc) return null;
  return { epc: epc.trim(), antenna: antenna?.trim() || undefined };
}

/** Saca las lecturas de un JSON con cualquiera de las formas comunes. */
export function parseTagJson(body: unknown): TagRead[] {
  const out: TagRead[] = [];
  const one = (item: unknown, antenna?: string) => {
    if (typeof item === 'string') { out.push({ epc: item, antenna }); return; }
    if (!item || typeof item !== 'object') return;
    const o = item as Record<string, unknown>;
    if (Array.isArray(o.epcs)) { for (const e of o.epcs) one(e, o.antenna != null ? String(o.antenna) : antenna); return; }
    if (o.data && typeof o.data === 'object') { one(o.data, antenna); return; }
    const epc = o.epc ?? o.EPC ?? o.idHex ?? o.tag;
    const ant = o.antenna ?? o.antena ?? o.antennaPort ?? antenna;
    if (typeof epc === 'string') out.push({ epc, antenna: ant != null ? String(ant) : undefined });
  };
  if (Array.isArray(body)) for (const b of body) one(b); else one(body);
  return out;
}

/** Junta lecturas por un rato y las manda agrupadas por antena, sin repetir etiquetas. */
export class TagBatcher {
  private pending = new Map<string, Set<string>>(); // antena → EPCs
  private lastSeen = new Map<string, number>();
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly o: { agrupar_ms: number; ignorar_repetidos_ms: number; solo_hex: boolean }, private readonly flushTo: (epcs: string[], antenna?: string) => void) {}

  add(t: TagRead, now = Date.now()): void {
    const epc = t.epc.toUpperCase().replace(/\s/g, '');
    if (!epc || epc.length > 128) return;
    if (this.o.solo_hex && !/^[0-9A-F]+$/.test(epc)) return;
    const last = this.lastSeen.get(epc);
    if (last !== undefined && now - last < this.o.ignorar_repetidos_ms) return;
    this.lastSeen.set(epc, now);
    // Limpieza para que el mapa no crezca sin fin en un portal que lee miles de etiquetas.
    if (this.lastSeen.size > 50_000) for (const [k, v] of this.lastSeen) if (now - v > this.o.ignorar_repetidos_ms) this.lastSeen.delete(k);
    const key = t.antenna ?? '';
    const set = this.pending.get(key) ?? new Set<string>();
    set.add(epc);
    this.pending.set(key, set);
    if (this.o.agrupar_ms === 0) this.flush();
    else if (!this.timer) this.timer = setTimeout(() => this.flush(), this.o.agrupar_ms);
  }

  flush(): void {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    for (const [antenna, set] of this.pending) {
      const all = [...set];
      // El contrato acepta hasta 5000 EPC por evento.
      for (let i = 0; i < all.length; i += 5000) this.flushTo(all.slice(i, i + 5000), antenna || undefined);
    }
    this.pending.clear();
  }
}

/** Compara secretos sin dar pistas por el tiempo de respuesta. */
function sameSecret(a: string, b: string): boolean {
  const x = Buffer.from(a); const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export default defineAdapter({
  name: 'rfid-tcp',
  kinds: ['rfid_reader'],
  description: 'Lector RFID que manda EPC por TCP (cliente o servidor) o por HTTP con JSON. LLRP completo queda para después.',
  options: Options,
  create(ctx) {
    let link: ByteLink | null = null;
    let listener: TcpListener | null = null;
    let http: Server | null = null;
    let batcher: TagBatcher | null = null;
    return {
      name: 'rfid-tcp',
      kinds: ['rfid_reader'],
      async start(config, emit) {
        const o = Options.parse(config);
        batcher = new TagBatcher(o, (epcs, antenna) => {
          ctx.log.debug(ctx.deviceCode, `RFID: ${epcs.length} etiqueta(s)${antenna ? ` en antena ${antenna}` : ''}`);
          emit(buildEvent(ctx.deviceCode, { type: 'rfid_read', epcs, antenna }));
        });
        const b = batcher;
        const onText = (text: string) => {
          if (o.formato === 'json') { try { for (const t of parseTagJson(JSON.parse(text))) b.add(t); } catch { ctx.log.warn(ctx.deviceCode, 'El lector mandó un JSON que no se entiende.'); } return; }
          const t = parseTagLine(text);
          if (t) b.add(t);
        };
        if (o.modo === 'cliente') {
          const splitter = new LineSplitter(parseSuffix('auto'), onText);
          link = new ByteLink({ ruta: `tcp://${o.host}:${o.puerto}`, baudios: 9600, bits_datos: 8, paridad: 'none', bits_parada: 1 }, ctx.log, ctx.deviceCode);
          link.on('data', (d: Buffer) => splitter.push(d));
          link.open();
        } else if (o.modo === 'servidor') {
          listener = await listenTcp(o, (sock) => {
            const splitter = new LineSplitter(parseSuffix('auto'), onText);
            sock.on('data', (d) => splitter.push(d));
            sock.on('close', () => splitter.flush());
          }, (ip) => ctx.log.warn(ctx.deviceCode, `Conexión rechazada desde ${ip}: no está en ips_permitidas.`));
        } else {
          const secret = o.secreto_env ? process.env[o.secreto_env] : undefined;
          if (o.secreto_env && !secret) throw new Error(`Falta la variable de entorno ${o.secreto_env} (secreto del lector).`);
          http = createServer((req, res) => {
            const ip = (req.socket.remoteAddress ?? '').replace(/^::ffff:/, '');
            if (o.ips_permitidas?.length && !o.ips_permitidas.includes(ip)) { res.writeHead(403).end(); return; }
            const path = (req.url ?? '').split('?')[0];
            if (req.method !== 'POST' || path !== o.ruta) { res.writeHead(404).end(); return; }
            if (secret && !sameSecret(req.headers.authorization ?? '', `Bearer ${secret}`)) { res.writeHead(401).end(); return; }
            const chunks: Buffer[] = [];
            let size = 0;
            req.on('data', (c: Buffer) => { size += c.length; if (size > 5_000_000) req.destroy(); else chunks.push(c); });
            req.on('end', () => {
              try {
                const tags = parseTagJson(JSON.parse(Buffer.concat(chunks).toString('utf8')));
                for (const t of tags) b.add(t);
                res.writeHead(202, { 'content-type': 'application/json' }).end(JSON.stringify({ recibidas: tags.length }));
              } catch { res.writeHead(400).end(JSON.stringify({ error: 'JSON no válido' })); }
            });
          });
          await new Promise<void>((resolve, reject) => { http!.once('error', reject); http!.listen(o.puerto, o.host, () => resolve()); });
          ctx.log.info(ctx.deviceCode, `Esperando lecturas RFID en http://${o.host}:${o.puerto}${o.ruta}.`);
          if (!secret && !['127.0.0.1', 'localhost', '::1'].includes(o.host)) ctx.log.warn(ctx.deviceCode, 'Sin secreto_env cualquiera en la red puede mandar lecturas; pon un secreto o ips_permitidas.');
        }
      },
      async send(cmd) {
        if (cmd.type !== 'test') return { ok: false, reason: t('un lector RFID no sabe hacer "{type}"', { type: cmd.type }) };
        if (link) return link.connected ? { ok: true } : { ok: false, reason: t('el lector no está conectado') };
        return { ok: true };
      },
      async stop() {
        batcher?.flush();
        await link?.close();
        await listener?.close();
        if (http) { http.closeAllConnections(); await new Promise((r) => http!.close(() => r(null))); }
        link = null; listener = null; http = null;
      },
    };
  },
  async check(o) {
    if (o.modo === 'cliente') return probeLink({ ruta: `tcp://${o.host}:${o.puerto}`, baudios: 9600, bits_datos: 8, paridad: 'none', bits_parada: 1 }, 0);
    if (o.modo === 'http' && o.secreto_env && !process.env[o.secreto_env]) return { ok: false, detail: `Falta la variable de entorno ${o.secreto_env} con el secreto del lector.` };
    return probeListen(o);
  },
});
