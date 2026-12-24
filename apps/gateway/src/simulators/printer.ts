// Impresora de etiquetas simulada (TCP, como una Zebra en el puerto 9100).
// Imita a apps/server/src/labels/printer-sim.ts y además contesta el estado (~HS),
// que se puede cambiar para probar "sin etiquetas" o "cabezal abierto".
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer, type Socket } from 'node:net';
import path from 'node:path';

export interface SimPrintJob { n: number; zpl: string; labels: number; ok: boolean }
export interface PrinterSim {
  port: number;
  jobs: SimPrintJob[];
  /** Cambia lo que contesta ~HS. */
  setStatus(s: Partial<{ paperOut: boolean; headOpen: boolean; paused: boolean }>): void;
  close(): Promise<void>;
}

export async function startPrinterSim(opts: { port?: number; host?: string; dir?: string; log?: (m: string) => void } = {}): Promise<PrinterSim> {
  const jobs: SimPrintJob[] = [];
  const status = { paperOut: false, headOpen: false, paused: false };
  const sockets = new Set<Socket>();
  if (opts.dir) mkdirSync(opts.dir, { recursive: true });
  const hostStatus = () =>
    `\x02030,${status.paperOut ? 1 : 0},${status.paused ? 1 : 0},1245,000,0,0,0,000,0,0,0\x03\r\n` +
    `\x02000,0,${status.headOpen ? 1 : 0},0,0,2,4,0,00000000,1,000\x03\r\n` +
    '\x021234,0\x03\r\n';
  const server = createServer((s) => {
    sockets.add(s);
    let data = '';
    s.on('data', (c) => {
      data += c.toString('utf8');
      // ~HS se contesta en cuanto llega (la conexión sigue abierta).
      if (data.includes('~HS')) { s.write(hostStatus()); data = data.replace(/~HS/g, ''); }
      if (data.length > 1_000_000) s.destroy();
    });
    s.on('end', () => {
      const zpl = data.trim();
      if (zpl) {
        const labels = (zpl.match(/\^XA/g) ?? []).length;
        const ok = labels > 0 && labels === (zpl.match(/\^XZ/g) ?? []).length;
        const job = { n: jobs.length + 1, zpl, labels, ok };
        jobs.push(job);
        if (opts.dir) writeFileSync(path.join(opts.dir, `etiqueta-${String(job.n).padStart(4, '0')}.zpl`), zpl);
        opts.log?.(`[impresora simulada] trabajo ${job.n}: ${labels} etiqueta(s)${ok ? '' : ' (ZPL incompleto)'}`);
      }
      s.end();
    });
    s.on('close', () => sockets.delete(s));
    s.on('error', () => {});
  });
  await new Promise<void>((r) => server.listen(opts.port ?? 0, opts.host ?? '127.0.0.1', r));
  return {
    port: (server.address() as { port: number }).port,
    jobs,
    setStatus: (s) => Object.assign(status, s),
    close: () => new Promise((r) => { for (const k of sockets) k.destroy(); server.close(() => r()); }),
  };
}
