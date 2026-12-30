// Conexión de bytes con un equipo por PUERTO SERIE o por TCP, con reconexión.
//
// "ruta" puede ser:
//   - un puerto serie: /dev/ttyUSB0, /dev/ttyACM0 (Linux) o COM3 (Windows)
//   - tcp://IP:PUERTO para convertidores serie-ethernet o simuladores
// Si el cable se desconecta, se reintenta con espera creciente y se avisa en el registro.
import { EventEmitter } from 'node:events';
import { connect, type Socket } from 'node:net';
import { z } from 'zod';
import { Backoff, sleep } from '../../backoff.js';
import { explainDeviceError } from '../../errors.js';
import type { Logger } from '../../log.js';
import { t } from '../../textos.js';

export const SerialOptions = z.object({
  ruta: z.string().min(1).describe('/dev/ttyUSB0, COM3 o tcp://IP:PUERTO'),
  baudios: z.number().int().positive().default(9600),
  bits_datos: z.union([z.literal(5), z.literal(6), z.literal(7), z.literal(8)]).default(8),
  paridad: z.enum(['none', 'even', 'odd']).default('none'),
  bits_parada: z.union([z.literal(1), z.literal(2)]).default(1),
});
export type SerialOptions = z.output<typeof SerialOptions>;

/** Una conexión abierta (de una sola vida: si se cierra, se abre otra). */
interface RawStream {
  write(data: Buffer | string): Promise<void>;
  onData(cb: (b: Buffer) => void): void;
  /** Se cumple cuando la conexión se cierra (con el error, si hubo). */
  closed: Promise<Error | undefined>;
  destroy(): void;
}

function openTcp(host: string, port: number, timeoutMs: number): Promise<RawStream> {
  return new Promise((resolve, reject) => {
    const s: Socket = connect({ host, port });
    const t = setTimeout(() => { s.destroy(); reject(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })); }, timeoutMs);
    s.once('error', (e) => { clearTimeout(t); reject(e); });
    s.once('connect', () => {
      clearTimeout(t);
      s.setKeepAlive(true, 10_000);
      s.setNoDelay(true);
      let lastErr: Error | undefined;
      s.on('error', (e) => { lastErr = e; });
      resolve({
        write: (d) => new Promise((ok, ko) => s.write(d, (e) => (e ? ko(e) : ok()))),
        onData: (cb) => s.on('data', cb),
        closed: new Promise((r) => s.once('close', () => r(lastErr))),
        destroy: () => s.destroy(),
      });
    });
  });
}

async function openSerial(o: SerialOptions): Promise<RawStream> {
  // serialport es opcional: solo se carga si de verdad hay un puerto serie.
  const { SerialPort } = await import('serialport');
  const port = new SerialPort({ path: o.ruta, baudRate: o.baudios, dataBits: o.bits_datos, parity: o.paridad, stopBits: o.bits_parada, autoOpen: false });
  await new Promise<void>((ok, ko) => port.open((e) => (e ? ko(e) : ok())));
  let lastErr: Error | undefined;
  port.on('error', (e) => { lastErr = e; });
  return {
    write: (d) => new Promise((ok, ko) => port.write(d, (e) => (e ? ko(e) : port.drain((e2) => (e2 ? ko(e2) : ok()))))),
    onData: (cb) => port.on('data', cb),
    closed: new Promise((r) => port.once('close', (e?: Error) => r(e ?? lastErr))),
    destroy: () => { if (port.isOpen) port.close(() => {}); },
  };
}

/** Abre una vez (sin reintentos) según la ruta. */
export function openRaw(o: SerialOptions, timeoutMs = 5000): Promise<RawStream> {
  const m = /^tcp:\/\/([^:/]+):(\d+)\/?$/.exec(o.ruta);
  if (m) return openTcp(m[1]!, Number(m[2]), timeoutMs);
  return openSerial(o);
}

/** Texto para el registro: "el puerto /dev/ttyUSB0" o "el equipo en 10.0.0.5:4001". */
export function describeRoute(ruta: string): string {
  const m = /^tcp:\/\/(.+?)\/?$/.exec(ruta);
  return m ? t('el equipo en {address}', { address: m[1] }) : t('el puerto {port}', { port: ruta });
}

/**
 * Conexión que se mantiene viva: eventos 'data' (Buffer), 'up' y 'down'.
 * write() falla con un mensaje claro si en ese momento no hay conexión.
 */
export class ByteLink extends EventEmitter {
  private stream: RawStream | null = null;
  private readonly stop = new AbortController();
  private loop: Promise<void> | null = null;

  constructor(private readonly o: SerialOptions, private readonly log: Logger, private readonly deviceCode: string) { super(); }

  get connected(): boolean { return this.stream !== null; }

  open(): void {
    if (!this.loop) this.loop = this.run();
  }

  private async run() {
    const backoff = new Backoff(1000, 30_000);
    const where = describeRoute(this.o.ruta);
    let lastMsg = '';
    while (!this.stop.signal.aborted) {
      try {
        const s = await openRaw(this.o);
        if (this.stop.signal.aborted) { s.destroy(); break; }
        this.stream = s;
        backoff.reset();
        lastMsg = '';
        this.log.info(this.deviceCode, `Conectado con ${where}.`);
        s.onData((b) => this.emit('data', b));
        this.emit('up');
        const err = await s.closed;
        this.stream = null;
        this.emit('down');
        if (this.stop.signal.aborted) break;
        this.log.warn(this.deviceCode, err ? explainDeviceError(err, where) : `Se perdió la conexión con ${where}.`);
      } catch (err) {
        const msg = explainDeviceError(err, where);
        // Mismo error repetido: solo se escribe una vez para no llenar el registro.
        if (msg !== lastMsg) this.log.warn(this.deviceCode, `${msg} Se reintentará.`);
        lastMsg = msg;
      }
      await sleep(backoff.next(), this.stop.signal);
    }
  }

  async write(data: Buffer | string): Promise<void> {
    if (!this.stream) throw new Error(t('sin conexión con {where}', { where: describeRoute(this.o.ruta) }));
    await this.stream.write(data);
  }

  async close(): Promise<void> {
    this.stop.abort();
    this.stream?.destroy();
    await this.loop?.catch(() => {});
    this.stream = null;
  }
}

/**
 * Prueba para `--check`: abre, espera datos un momento (si se pide) y cierra.
 * Devuelve lo primero que mandó el equipo (para mostrarlo).
 */
export async function probeLink(o: SerialOptions, waitDataMs: number, send?: string): Promise<{ ok: boolean; detail: string; sample?: string }> {
  const where = describeRoute(o.ruta);
  let s: RawStream;
  try { s = await openRaw(o); } catch (err) { return { ok: false, detail: explainDeviceError(err, where) }; }
  try {
    if (waitDataMs <= 0) return { ok: true, detail: `${where} abre bien.` };
    const sample = await new Promise<string | undefined>((resolve) => {
      const t = setTimeout(() => resolve(undefined), waitDataMs);
      s.onData((b) => { clearTimeout(t); resolve(b.toString('latin1')); });
      if (send) s.write(send).catch(() => {});
    });
    return { ok: true, detail: sample ? `${where} abre bien y mandó datos.` : `${where} abre bien (no mandó datos en ${Math.round(waitDataMs / 1000)} s; normal si nadie escaneó o pesó).`, sample };
  } finally { s.destroy(); }
}
