// Adaptador para módulos de luces (pick-to-light y put-to-light).
//
// Cada fabricante de barras de luces tiene su propio protocolo, casi siempre
// mensajes de texto cortos por TCP hacia un controlador. En lugar de un
// adaptador por marca, este se configura con PLANTILLAS:
//
//   on:   'ON;{address};{qty};{color};{text}'   -> prende el módulo y muestra la cantidad
//   off:  'OFF;{address}'                        -> lo apaga
//   ack:  expresión regular para lo que manda el controlador cuando el operador
//         presiona el botón, con grupos "address", "qty" y opcional "short":
//         '^ACK;(?<address>[^;]+);(?<qty>\d+)(?:;(?<short>[01]))?$'
//
// El técnico copia el formato del manual del controlador y listo. Los mensajes
// se separan por fin de línea o por STX/ETX (0x02 ... 0x03), lo más común.
//
// Traducción con el contrato:
//   light_on / light_off -> plantilla on / off
//   mensaje que cumple "ack" -> evento light_ack con la cantidad confirmada;
//   short = true si el operador confirmó menos de lo pedido (faltante) o si el
//   controlador lo marca así.
//
// También exporta TcpTextClient, la conexión TCP con reconexión que usa el
// adaptador de voz (voice-tcp.ts).
import net from 'node:net';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { DeviceAdapter, DeviceCommand, DeviceEvent, DeviceKind } from '@almacen/device-contract';
import { t } from '../textos.js';

// ---------------------------------------------------------------------------
// Conexión TCP de texto con reconexión
// ---------------------------------------------------------------------------

export type Framing = 'line' | 'stx_etx';
const STX = '\x02';
const ETX = '\x03';
/** Ninguna trama legítima es tan larga; si llega algo así, se descarta. */
const MAX_FRAME = 4096;

export class TcpTextClient {
  private socket?: net.Socket;
  private buffer = '';
  private stopped = false;
  private retryMs = 1000;
  private retryTimer?: NodeJS.Timeout;
  connected = false;
  onFrame: (text: string) => void = () => {};
  onConnectionChange: (connected: boolean) => void = () => {};

  constructor(
    private host: string,
    private port: number,
    private framing: Framing,
    /** Cómo se llama el otro lado en los mensajes de error. */
    private peerName = t('el controlador'),
    /** latin1 para controladores de luces (un byte por letra); utf8 para JSON con acentos. */
    private encoding: 'latin1' | 'utf8' = 'latin1',
  ) {}

  /** Primera conexión: si falla, se informa (para que el asistente diga "no conecta"). */
  async connect(): Promise<void> {
    try {
      await this.open();
    } catch (err) {
      // No arrancó: no dejamos reintentos sueltos.
      this.stopped = true;
      if (this.retryTimer) clearTimeout(this.retryTimer);
      throw err;
    }
  }

  private open(): Promise<void> {
    return new Promise((resolve, reject) => {
      const socket = net.createConnection({ host: this.host, port: this.port });
      socket.setNoDelay(true);
      socket.setKeepAlive(true, 10_000);
      socket.setEncoding(this.encoding);
      socket.once('connect', () => {
        this.socket = socket;
        this.connected = true;
        this.retryMs = 1000;
        this.onConnectionChange(true);
        resolve();
      });
      socket.on('data', (d: string) => this.onData(d));
      socket.on('error', (err) => reject(err)); // solo cuenta antes de conectar
      socket.on('close', () => {
        const was = this.connected;
        this.connected = false;
        this.buffer = '';
        if (was) this.onConnectionChange(false);
        this.scheduleRetry();
      });
    });
  }

  /** Reintenta cada vez más espaciado (1 s, 2 s, 4 s ... hasta 10 s). */
  private scheduleRetry() {
    if (this.stopped || this.retryTimer) return;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = undefined;
      this.open().catch(() => {});
    }, this.retryMs);
    this.retryMs = Math.min(this.retryMs * 2, 10_000);
  }

  private onData(d: string) {
    this.buffer += d;
    if (this.buffer.length > MAX_FRAME * 4) this.buffer = ''; // basura: se tira
    if (this.framing === 'line') {
      let i: number;
      while ((i = this.buffer.indexOf('\n')) >= 0) {
        const frame = this.buffer.slice(0, i).replace(/\r$/, '');
        this.buffer = this.buffer.slice(i + 1);
        if (frame && frame.length <= MAX_FRAME) this.onFrame(frame);
      }
    } else {
      let s: number, e: number;
      while ((s = this.buffer.indexOf(STX)) >= 0 && (e = this.buffer.indexOf(ETX, s)) >= 0) {
        const frame = this.buffer.slice(s + 1, e);
        this.buffer = this.buffer.slice(e + 1);
        if (frame && frame.length <= MAX_FRAME) this.onFrame(frame);
      }
    }
  }

  /** Manda un mensaje con su separador. Falla si no hay conexión. */
  send(text: string): Promise<void> {
    const socket = this.socket;
    if (!this.connected || !socket) return Promise.reject(new Error(t('sin conexión con {where}', { where: this.peerName })));
    const framed = this.framing === 'line' ? `${text}\r\n` : `${STX}${text}${ETX}`;
    return new Promise((resolve, reject) => socket.write(framed, this.encoding, (err) => (err ? reject(err) : resolve())));
  }

  async close(): Promise<void> {
    this.stopped = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.socket?.destroy();
  }
}

// ---------------------------------------------------------------------------
// Plantillas
// ---------------------------------------------------------------------------

/**
 * Llena una plantilla. Cada valor se limpia: sin caracteres de control y sin los
 * separadores del protocolo, para que un texto no pueda "inyectar" otro mensaje.
 */
export function fillTemplate(template: string, values: Record<string, string | number | undefined>, unsafe: string): string {
  return template.replace(/\{(\w+)\}/g, (_m, key: string) => {
    const raw = String(values[key] ?? '');
    let clean = '';
    for (const ch of raw) {
      const code = ch.charCodeAt(0);
      if (code < 0x20 || code === 0x7f || unsafe.includes(ch)) continue;
      clean += ch;
    }
    return clean;
  });
}

const ConfigSchema = z.object({
  deviceCode: z.string().min(1).max(64),
  host: z.string().min(1),
  port: z.number().int().min(1).max(65535),
  framing: z.enum(['line', 'stx_etx']).default('line'),
  templates: z.object({
    on: z.string().default('ON;{address};{qty};{color};{text}'),
    off: z.string().default('OFF;{address}'),
    /** Mensaje para la prueba de conexión; vacío = solo revisa que esté conectado. */
    test: z.string().default(''),
  }).default({ on: 'ON;{address};{qty};{color};{text}', off: 'OFF;{address}', test: '' }),
  /** Expresión regular del mensaje de confirmación (grupos: address, qty, short). */
  ackPattern: z.string().default('^ACK;(?<address>[^;]+);(?<qty>\\d+)(?:;(?<short>[01]))?$'),
  /** Caracteres que se quitan de los valores (los separadores del protocolo). */
  unsafeChars: z.string().default(';|,'),
  /** Ubicación del WMS -> dirección del módulo en el controlador (si no está, se usa la ubicación). */
  slots: z.record(z.string(), z.string()).default({}),
  /** Color del WMS -> código del controlador (por ejemplo { "verde": "G" }). */
  colors: z.record(z.string(), z.string()).default({}),
  defaultColor: z.string().default('G'),
});
export type LightModulesConfig = z.infer<typeof ConfigSchema>;

export class LightModulesAdapter implements DeviceAdapter {
  readonly name = 'light-modules';
  readonly kinds: readonly DeviceKind[] = ['light_module'];
  private cfg!: LightModulesConfig;
  private client?: TcpTextClient;
  private ack!: RegExp;
  private emit: (e: DeviceEvent) => void = () => {};
  /** Lo que está prendido: ubicación -> cantidad pedida. */
  private lit = new Map<string, number>();

  async start(config: Record<string, unknown>, emit: (e: DeviceEvent) => void): Promise<void> {
    this.cfg = ConfigSchema.parse(config);
    this.ack = new RegExp(this.cfg.ackPattern);
    this.emit = emit;
    this.client = new TcpTextClient(this.cfg.host, this.cfg.port, this.cfg.framing);
    this.client.onFrame = (f) => this.onFrame(f);
    this.client.onConnectionChange = (c) => this.emit({
      id: randomUUID(), type: 'heartbeat', deviceCode: this.cfg.deviceCode, at: new Date().toISOString(),
      info: { controlador: c ? 'conectado' : 'sin conexión' },
    });
    await this.client.connect();
  }

  private address(slot: string) { return this.cfg.slots[slot] ?? slot; }
  private slotOf(address: string) {
    const found = Object.entries(this.cfg.slots).find(([, a]) => a === address);
    return found ? found[0] : address;
  }

  async send(cmd: DeviceCommand): Promise<{ ok: boolean; reason?: string }> {
    if (!this.client) return { ok: false, reason: t('el adaptador no ha arrancado') };
    try {
      if (cmd.type === 'light_on') {
        const color = cmd.color ? (this.cfg.colors[cmd.color] ?? cmd.color) : this.cfg.defaultColor;
        await this.client.send(fillTemplate(this.cfg.templates.on, { address: this.address(cmd.slot), qty: cmd.qty, color, text: cmd.text }, this.cfg.unsafeChars));
        this.lit.set(cmd.slot, cmd.qty);
        return { ok: true };
      }
      if (cmd.type === 'light_off') {
        await this.client.send(fillTemplate(this.cfg.templates.off, { address: this.address(cmd.slot) }, this.cfg.unsafeChars));
        this.lit.delete(cmd.slot);
        return { ok: true };
      }
      if (cmd.type === 'test') {
        if (this.cfg.templates.test) await this.client.send(this.cfg.templates.test);
        return this.client.connected ? { ok: true } : { ok: false, reason: t('sin conexión con el controlador') };
      }
      return { ok: false, reason: t('el adaptador light-modules no maneja órdenes "{type}"', { type: cmd.type }) };
    } catch (err: any) {
      return { ok: false, reason: String(err?.message ?? err).slice(0, 200) };
    }
  }

  /** El operador presionó el botón de un módulo. */
  private onFrame(frame: string) {
    const m = this.ack.exec(frame);
    if (!m?.groups?.address) return; // otro mensaje (estado, eco): se ignora
    const slot = this.slotOf(m.groups.address);
    const qty = m.groups.qty !== undefined ? Number(m.groups.qty) : undefined;
    const requested = this.lit.get(slot);
    const short = m.groups.short === '1' || (qty !== undefined && requested !== undefined && qty < requested);
    this.lit.delete(slot); // el módulo se apaga solo al confirmar
    this.emit({
      id: randomUUID(), type: 'light_ack', deviceCode: this.cfg.deviceCode, at: new Date().toISOString(),
      slot: slot.slice(0, 64), qty: qty !== undefined && Number.isInteger(qty) ? qty : undefined, short,
    });
  }

  async stop(): Promise<void> {
    await this.client?.close();
    this.client = undefined;
  }
}

/** Para el índice de adaptadores del gateway. */
export function createLightModulesAdapter(): DeviceAdapter {
  return new LightModulesAdapter();
}
