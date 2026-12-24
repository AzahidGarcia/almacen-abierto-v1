// Simulador de un controlador de barras de luces (pick/put-to-light).
//
// Habla el formato por defecto del adaptador (líneas de texto):
//   recibe  ON;<dirección>;<cantidad>;<color>;<texto>   y   OFF;<dirección>
//   manda   ACK;<dirección>;<cantidad>[;1]   cuando el "operador" presiona el botón
//
// Uso desde la terminal:
//   PORT=7000 pnpm exec tsx src/simulators/light-modules.ts
// y escribe "<dirección> [cantidad]" + Enter para presionar el botón de un módulo.
import net from 'node:net';
import { pathToFileURL } from 'node:url';

/** Separa las tramas completas de lo recibido; "rest" es lo que falta por llegar. */
export function splitFrames(buffer: string, framing: 'line' | 'stx_etx'): { frames: string[]; rest: string } {
  const frames: string[] = [];
  let pos = 0;
  if (framing === 'line') {
    let i: number;
    while ((i = buffer.indexOf('\n', pos)) >= 0) {
      frames.push(buffer.slice(pos, i).replace(/\r$/, ''));
      pos = i + 1;
    }
  } else {
    let s: number, e: number;
    while ((s = buffer.indexOf('\x02', pos)) >= 0 && (e = buffer.indexOf('\x03', s)) >= 0) {
      frames.push(buffer.slice(s + 1, e));
      pos = e + 1;
    }
  }
  return { frames, rest: buffer.slice(pos) };
}

export interface LitModule { qty: number; color: string; text: string }

export class LightBarSimulator {
  /** Módulos prendidos: dirección -> lo que muestran. */
  readonly lit = new Map<string, LitModule>();
  /** Todo lo que llegó, en orden (para las pruebas). */
  readonly received: string[] = [];
  private server?: net.Server;
  private sockets = new Set<net.Socket>();

  constructor(private framing: 'line' | 'stx_etx' = 'line') {}

  async listen(port = 0, host = '127.0.0.1'): Promise<number> {
    this.server = net.createServer((socket) => {
      this.sockets.add(socket);
      socket.setEncoding('latin1');
      let buffer = '';
      socket.on('data', (d: string) => {
        const { frames, rest } = splitFrames(buffer + d, this.framing);
        buffer = rest;
        frames.forEach((f) => this.onCommand(f));
      });
      socket.on('error', () => {});
      socket.on('close', () => this.sockets.delete(socket));
    });
    await new Promise<void>((resolve) => this.server!.listen(port, host, resolve));
    return (this.server!.address() as net.AddressInfo).port;
  }

  private onCommand(text: string) {
    this.received.push(text);
    const [verb, address, qty, color, label] = text.split(';');
    if (verb === 'ON' && address) this.lit.set(address, { qty: Number(qty ?? 0), color: color ?? '', text: label ?? '' });
    if (verb === 'OFF' && address) this.lit.delete(address);
  }

  /** El operador presiona el botón. Sin cantidad = confirma lo que muestra. */
  press(address: string, qty?: number, markShort = false) {
    const shown = this.lit.get(address);
    const confirmed = qty ?? shown?.qty ?? 0;
    this.lit.delete(address);
    const body = `ACK;${address};${confirmed}${markShort ? ';1' : ''}`;
    const framed = this.framing === 'line' ? `${body}\r\n` : `\x02${body}\x03`;
    for (const s of this.sockets) s.write(framed, 'latin1');
  }

  dropConnections() {
    for (const s of this.sockets) s.destroy();
  }

  async close() {
    this.dropConnections();
    await new Promise<void>((resolve) => (this.server ? this.server.close(() => resolve()) : resolve()));
  }
}

async function main() {
  const sim = new LightBarSimulator();
  const port = await sim.listen(Number(process.env.PORT ?? 7000), process.env.HOST ?? '127.0.0.1');
  console.log(`Barra de luces simulada en ${process.env.HOST ?? '127.0.0.1'}:${port}`);
  console.log('Escribe "<dirección> [cantidad]" y Enter para presionar un botón.');
  setInterval(() => {
    const on = [...sim.lit.entries()].map(([a, m]) => `${a}=${m.qty}`).join(' ');
    if (on) console.log(`Prendidos: ${on}`);
  }, 3000);
  process.stdin.on('data', (d) => {
    const [address, qty] = d.toString().trim().split(/\s+/);
    if (address) sim.press(address, qty ? Number(qty) : undefined);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
