// Simulador de impresora de etiquetas en red (puerto 9100, como una Zebra).
//
// Recibe lo mismo que una impresora real, valida el ZPL y guarda cada trabajo
// como .zpl y .svg (vista previa) en una carpeta. Sirve para probar el
// sistema sin impresora y en las pruebas automáticas.
//
//   pnpm printer:sim -- --port 9100 --dir ./etiquetas-simuladas
//
// Luego registra la impresora con printer.register (host 127.0.0.1).
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderZplSvg, validateZpl } from './zpl.js';

export interface PrintJob { n: number; zpl: string; ok: boolean; errors: string[]; file?: string }

export function startPrinterSimulator(opts: { port?: number; host?: string; dir?: string; log?: (m: string) => void } = {}): Promise<{ server: Server; port: number; jobs: PrintJob[] }> {
  const jobs: PrintJob[] = [];
  const log = opts.log ?? (() => {});
  if (opts.dir) mkdirSync(opts.dir, { recursive: true });
  const server = createServer((socket) => {
    const chunks: Buffer[] = [];
    let size = 0;
    socket.on('data', (c) => {
      size += c.length;
      if (size > 1_000_000) return socket.destroy(); // una etiqueta nunca pesa tanto
      chunks.push(c);
    });
    socket.on('end', () => {
      const zpl = Buffer.concat(chunks).toString('utf8');
      const check = validateZpl(zpl);
      const job: PrintJob = { n: jobs.length + 1, zpl, ok: check.ok, errors: check.errors };
      if (opts.dir) {
        const base = path.join(opts.dir, `etiqueta-${String(job.n).padStart(4, '0')}`);
        writeFileSync(`${base}.zpl`, zpl);
        if (check.ok) writeFileSync(`${base}.svg`, renderZplSvg(zpl));
        job.file = base;
      }
      jobs.push(job);
      log(check.ok ? `Etiqueta ${job.n} recibida (${zpl.length} bytes).` : `Etiqueta ${job.n} RECHAZADA: ${check.errors.join(' ')}`);
    });
    socket.on('error', () => {});
  });
  return new Promise((resolve) => server.listen(opts.port ?? 0, opts.host ?? '127.0.0.1', () => {
    const port = (server.address() as { port: number }).port;
    resolve({ server, port, jobs });
  }));
}

// pnpm printer:sim
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const arg = (n: string) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : undefined; };
  const dir = arg('dir') ?? 'etiquetas-simuladas';
  void startPrinterSimulator({ port: Number(arg('port') ?? 9100), host: arg('host') ?? '127.0.0.1', dir, log: console.log }).then(({ port }) =>
    console.log(`Impresora simulada escuchando en 127.0.0.1:${port}. Las etiquetas se guardan en ${dir}/`));
}
