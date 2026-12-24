// Báscula simulada. Se expone por TCP (como un convertidor serie-red), así el
// adaptador scale-serial la abre con `ruta: tcp://127.0.0.1:PUERTO`.
//
// Para verla como un puerto serie de verdad en Linux:
//   socat -d -d pty,raw,echo=0,link=/tmp/bascula tcp:127.0.0.1:PUERTO
// y en la configuración `ruta: /tmp/bascula`.
//
// Formato que manda (común en básculas industriales): "ST,GS,+  1.250kg\r\n"
//   ST = estable, US = inestable. Entiende "T" (tara) y "W" (pedir peso).
import { createServer, type Socket } from 'node:net';

export interface ScaleSim {
  port: number;
  /** Pone un peso (en gramos) y si está estable. */
  setWeight(grams: number, stable?: boolean): void;
  /** Cuántas veces recibió la orden de tara. */
  tares: number;
  close(): Promise<void>;
}

export function formatScaleLine(grams: number, stable: boolean): string {
  const kg = (grams / 1000).toFixed(3);
  const sign = grams < 0 ? '-' : '+';
  return `${stable ? 'ST' : 'US'},GS,${sign}${kg.replace('-', '').padStart(7, ' ')}kg\r\n`;
}

export async function startScaleSim(opts: { port?: number; host?: string; mode?: 'continuo' | 'pedido'; intervalMs?: number } = {}): Promise<ScaleSim> {
  const mode = opts.mode ?? 'continuo';
  let gross = 0;
  let tare = 0;
  let stable = true;
  const sockets = new Set<Socket>();
  const line = () => formatScaleLine(gross - tare, stable);
  const sim: ScaleSim = {
    port: 0,
    tares: 0,
    setWeight(g, st = true) { gross = g; stable = st; },
    close: async () => {},
  };
  const server = createServer((s) => {
    sockets.add(s);
    s.on('data', (d) => {
      for (const cmd of d.toString('latin1').split(/\r\n|\r|\n/).filter(Boolean)) {
        if (cmd.trim() === 'T') { tare = gross; sim.tares++; }
        if (cmd.trim() === 'W' || cmd.trim() === 'P') s.write(line());
      }
    });
    s.on('close', () => sockets.delete(s));
    s.on('error', () => {});
  });
  const timer = mode === 'continuo' ? setInterval(() => { for (const s of sockets) s.write(line()); }, opts.intervalMs ?? 100) : null;
  await new Promise<void>((r) => server.listen(opts.port ?? 0, opts.host ?? '127.0.0.1', r));
  sim.port = (server.address() as { port: number }).port;
  sim.close = () => new Promise((r) => { if (timer) clearInterval(timer); for (const k of sockets) k.destroy(); server.close(() => r()); });
  return sim;
}
