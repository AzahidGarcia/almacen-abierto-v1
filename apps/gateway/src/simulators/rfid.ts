// Lector RFID simulado. Como los reales, reporta la misma etiqueta varias
// veces seguidas (el adaptador debe quitar los repetidos).
//   - TCP: escucha y manda "EPC,antena" por línea a quien se conecte.
//   - HTTP: postRfid() manda JSON a un gateway en modo http.
import { createServer, type Socket } from 'node:net';

export interface RfidSim {
  port: number;
  /** Simula que pasan etiquetas frente a una antena (cada una se reporta `repeats` veces). */
  read(epcs: string[], antenna?: string, repeats?: number): void;
  connections(): number;
  close(): Promise<void>;
}

export async function startRfidSim(opts: { port?: number; host?: string } = {}): Promise<RfidSim> {
  const sockets = new Set<Socket>();
  const server = createServer((s) => {
    sockets.add(s);
    s.on('close', () => sockets.delete(s));
    s.on('error', () => {});
  });
  await new Promise<void>((r) => server.listen(opts.port ?? 0, opts.host ?? '127.0.0.1', r));
  return {
    port: (server.address() as { port: number }).port,
    read(epcs, antenna = '1', repeats = 3) {
      const lines: string[] = [];
      for (let i = 0; i < repeats; i++) for (const e of epcs) lines.push(`${e},${antenna}`);
      for (const s of sockets) s.write(`${lines.join('\r\n')}\r\n`);
    },
    connections: () => sockets.size,
    close: () => new Promise((r) => { for (const k of sockets) k.destroy(); server.close(() => r()); }),
  };
}

/** Manda lecturas por HTTP como lo haría un lector con "HTTP push". */
export async function postRfid(url: string, body: unknown, secret?: string): Promise<number> {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...(secret ? { authorization: `Bearer ${secret}` } : {}) }, body: JSON.stringify(body) });
  return res.status;
}
