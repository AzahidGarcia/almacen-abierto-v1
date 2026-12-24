// Escáner fijo simulado: escucha por TCP y manda cada código a quien esté
// conectado (el gateway en modo "cliente"). También trae una función para
// mandar códigos a un gateway en modo "servidor".
import { connect, createServer, type Socket } from 'node:net';

export interface ScannerSim {
  port: number;
  /** "Escanea" un código: lo manda terminado en CR LF a todos los conectados. */
  scan(code: string): void;
  connections(): number;
  close(): Promise<void>;
}

export async function startScannerSim(opts: { port?: number; host?: string; suffix?: string } = {}): Promise<ScannerSim> {
  const sockets = new Set<Socket>();
  const server = createServer((s) => {
    sockets.add(s);
    s.on('close', () => sockets.delete(s));
    s.on('error', () => {});
  });
  await new Promise<void>((r) => server.listen(opts.port ?? 0, opts.host ?? '127.0.0.1', r));
  return {
    port: (server.address() as { port: number }).port,
    scan(code) { for (const s of sockets) s.write(code + (opts.suffix ?? '\r\n')); },
    connections: () => sockets.size,
    close: () => new Promise((r) => { for (const k of sockets) k.destroy(); server.close(() => r()); }),
  };
}

/** Se conecta a un gateway que escucha y le manda códigos (uno por línea). */
export function sendScans(host: string, port: number, codes: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = connect({ host, port }, () => s.end(codes.map((c) => `${c}\r\n`).join(''), () => resolve()));
    s.once('error', reject);
  });
}
