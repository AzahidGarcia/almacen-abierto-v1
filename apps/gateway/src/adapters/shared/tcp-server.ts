// Servidor TCP pequeño para equipos que SE CONECTAN al gateway y mandan lecturas
// (escáneres fijos, túneles de lectura, lectores RFID en modo cliente).
import { createServer, type Server, type Socket } from 'node:net';
import { z } from 'zod';

export const ListenOptions = z.object({
  /** Dónde escuchar. 0.0.0.0 = en todas las redes de esta computadora. */
  host: z.string().default('0.0.0.0'),
  puerto: z.number().int().min(1).max(65535),
  /** Si se llena, solo se aceptan conexiones de estas IP (recomendado). */
  ips_permitidas: z.array(z.string()).optional(),
});
export type ListenOptions = z.output<typeof ListenOptions>;

/** Quita el prefijo IPv6 de una IPv4 (::ffff:10.0.0.5 → 10.0.0.5). */
const plainIp = (ip: string | undefined) => (ip ?? '').replace(/^::ffff:/, '');

export interface TcpListener { port: number; close(): Promise<void> }

export function listenTcp(o: ListenOptions, onSocket: (s: Socket) => void, onRejected?: (ip: string) => void): Promise<TcpListener> {
  const sockets = new Set<Socket>();
  const server: Server = createServer((s) => {
    const ip = plainIp(s.remoteAddress);
    if (o.ips_permitidas && o.ips_permitidas.length > 0 && !o.ips_permitidas.includes(ip)) {
      onRejected?.(ip);
      s.destroy();
      return;
    }
    sockets.add(s);
    s.on('close', () => sockets.delete(s));
    s.on('error', () => {});
    onSocket(s);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(o.puerto, o.host, () => {
      server.off('error', reject);
      resolve({
        port: (server.address() as { port: number }).port,
        // Cierra el servidor y corta las conexiones abiertas (si no, espera a que el equipo cuelgue).
        close: () => new Promise((r) => { server.close(() => r()); for (const k of sockets) k.destroy(); }),
      });
    });
  });
}

/** Prueba para `--check`: ¿se puede abrir ese puerto para escuchar? */
export async function probeListen(o: ListenOptions): Promise<{ ok: boolean; detail: string }> {
  try {
    const s = await listenTcp(o, (sock) => sock.destroy());
    await s.close();
    return { ok: true, detail: `Se puede escuchar en ${o.host}:${o.puerto}; el equipo debe conectarse a la IP de esta computadora en el puerto ${o.puerto}.` };
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === 'EADDRINUSE') return { ok: false, detail: `El puerto ${o.puerto} ya lo usa otro programa (¿otro gateway corriendo?). Detén el otro o cambia el puerto.` };
    if (code === 'EACCES') return { ok: false, detail: `Sin permiso para el puerto ${o.puerto}; usa uno mayor a 1024.` };
    return { ok: false, detail: `No se pudo escuchar en ${o.host}:${o.puerto}: ${(err as Error).message}` };
  }
}
