// Simulador de un servidor de voz con sus operadores (sin diademas).
//
// Escucha por TCP el formato del adaptador voice-tcp (una línea JSON por
// mensaje). Por defecto "el operador" contesta solo: si la orden trae
// "expect" responde eso (como si dijera bien los dígitos de control); si no,
// responde "listo". También se puede contestar a mano.
//
// Uso desde la terminal:
//   PORT=7100 pnpm exec tsx src/simulators/voice-tcp.ts
// y escribe "<operador> <palabras>" + Enter para que un operador hable.
import net from 'node:net';
import { pathToFileURL } from 'node:url';
import { splitFrames } from './light-modules.js';

export interface SpokenPrompt { id: string; operator: string; text: string; expect?: string }

export class VoiceServerSimulator {
  /** Lo que el sistema "dijo" a cada operador, en orden. */
  readonly spoken: SpokenPrompt[] = [];
  /** Contesta solo después de este tiempo (ms); null = no contesta solo. */
  autoReplyMs: number | null = 20;
  /** Si se pone, la siguiente respuesta automática dice esto (para probar errores del operador). */
  nextWords: string | null = null;
  /** Operadores sin sesión: sus órdenes se rechazan. */
  readonly loggedOut = new Set<string>();
  private server?: net.Server;
  private sockets = new Set<net.Socket>();

  async listen(port = 0, host = '127.0.0.1'): Promise<number> {
    this.server = net.createServer((socket) => {
      this.sockets.add(socket);
      socket.setEncoding('utf8');
      let buffer = '';
      socket.on('data', (d: string) => {
        const { frames, rest } = splitFrames(buffer + d, 'line');
        buffer = rest;
        for (const f of frames) this.onMessage(f);
      });
      socket.on('error', () => {});
      socket.on('close', () => this.sockets.delete(socket));
    });
    await new Promise<void>((resolve) => this.server!.listen(port, host, resolve));
    return (this.server!.address() as net.AddressInfo).port;
  }

  private write(msg: object) {
    const line = `${JSON.stringify(msg)}\n`;
    for (const s of this.sockets) s.write(line);
  }

  private onMessage(line: string) {
    let msg: any;
    try { msg = JSON.parse(line); } catch { return; }
    if (msg.type !== 'speak') return;
    if (this.loggedOut.has(msg.operator)) {
      this.write({ type: 'error', replyTo: msg.id, reason: `el operador ${msg.operator} no tiene sesión` });
      return;
    }
    this.spoken.push({ id: msg.id, operator: msg.operator, text: msg.text, expect: msg.expect });
    if (this.autoReplyMs !== null) {
      setTimeout(() => {
        const words = this.nextWords ?? msg.expect ?? 'listo';
        this.nextWords = null;
        this.say(msg.operator, words, msg.id);
      }, this.autoReplyMs);
    }
  }

  /** Un operador dice algo. */
  say(operator: string, words: string, replyTo?: string) {
    this.write({ type: 'confirm', operator, words, replyTo });
  }

  heartbeat() {
    this.write({ type: 'heartbeat' });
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
  const sim = new VoiceServerSimulator();
  sim.autoReplyMs = Number(process.env.AUTO_MS ?? 1500);
  const port = await sim.listen(Number(process.env.PORT ?? 7100), process.env.HOST ?? '127.0.0.1');
  console.log(`Servidor de voz simulado en ${process.env.HOST ?? '127.0.0.1'}:${port}. Contesta solo en ${sim.autoReplyMs} ms.`);
  console.log('Escribe "<operador> <palabras>" y Enter para que un operador hable.');
  let shown = 0;
  setInterval(() => {
    for (; shown < sim.spoken.length; shown++) {
      const p = sim.spoken[shown]!;
      console.log(`[${p.operator}] el sistema dice: "${p.text}"${p.expect ? ` (espera: ${p.expect})` : ''}`);
    }
  }, 200);
  process.stdin.on('data', (d) => {
    const [operator, ...words] = d.toString().trim().split(/\s+/);
    if (operator && words.length) sim.say(operator, words.join(' '));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
