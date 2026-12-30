// Adaptador scanner-tcp: escáner fijo, túnel de lectura o cámara que manda
// códigos por TCP (texto, un código por línea).
//
// Dos formas, según el equipo:
//   modo: cliente   → el gateway se conecta al escáner (host + puerto del escáner)
//   modo: servidor  → el escáner se conecta al gateway (puerto donde escucha el gateway)
//
// Configuración:
//   adaptador: scanner-tcp
//   opciones:
//     modo: cliente
//     host: 192.168.1.60
//     puerto: 51236
//     sufijo: auto
import { buildEvent } from '@almacen/device-sdk';
import { z } from 'zod';
import { clip } from '../log.js';
import { LineSplitter, parseSuffix } from './shared/lines.js';
import { ByteLink, probeLink } from './shared/link.js';
import { cleanScan, ScanOptions } from './shared/scan.js';
import { ListenOptions, listenTcp, probeListen, type TcpListener } from './shared/tcp-server.js';
import { defineAdapter } from './types.js';
import { t } from '../textos.js';

const Options = z.discriminatedUnion('modo', [
  z.object({ modo: z.literal('cliente'), host: z.string().min(1), puerto: z.number().int().min(1).max(65535), ...ScanOptions.shape }),
  z.object({ modo: z.literal('servidor'), ...ListenOptions.shape, ...ScanOptions.shape }),
]);

export default defineAdapter({
  name: 'scanner-tcp',
  kinds: ['scanner'],
  description: 'Escáner fijo o túnel de lectura que manda códigos por TCP (como cliente o como servidor).',
  options: Options,
  create(ctx) {
    let link: ByteLink | null = null;
    let listener: TcpListener | null = null;
    return {
      name: 'scanner-tcp',
      kinds: ['scanner'],
      async start(config, emit) {
        const o = Options.parse(config);
        const onLine = (line: string) => {
          const scan = cleanScan(line, o);
          if (!scan) return;
          ctx.log.debug(ctx.deviceCode, `Lectura: ${clip(scan.data)}`);
          emit(buildEvent(ctx.deviceCode, { type: 'scan', data: scan.data, symbology: scan.symbology }));
        };
        if (o.modo === 'cliente') {
          const splitter = new LineSplitter(parseSuffix(o.sufijo), onLine);
          link = new ByteLink({ ruta: `tcp://${o.host}:${o.puerto}`, baudios: 9600, bits_datos: 8, paridad: 'none', bits_parada: 1 }, ctx.log, ctx.deviceCode);
          link.on('data', (b: Buffer) => splitter.push(b));
          link.on('down', () => splitter.flush());
          link.open();
        } else {
          listener = await listenTcp(o, (sock) => {
            // Cada conexión tiene su propio separador de líneas.
            const splitter = new LineSplitter(parseSuffix(o.sufijo), onLine);
            ctx.log.info(ctx.deviceCode, `Escáner conectado desde ${sock.remoteAddress?.replace(/^::ffff:/, '')}.`);
            sock.on('data', (b) => splitter.push(b));
            sock.on('close', () => splitter.flush());
          }, (ip) => ctx.log.warn(ctx.deviceCode, `Conexión rechazada desde ${ip}: no está en ips_permitidas.`));
          ctx.log.info(ctx.deviceCode, `Esperando escáneres en ${o.host}:${o.puerto}.`);
        }
      },
      async send(cmd) {
        if (cmd.type !== 'test') return { ok: false, reason: t('un escáner no sabe hacer "{type}"', { type: cmd.type }) };
        if (link) return link.connected ? { ok: true } : { ok: false, reason: t('el escáner no está conectado') };
        return listener ? { ok: true } : { ok: false, reason: t('el gateway no está escuchando') };
      },
      async stop() {
        await link?.close();
        await listener?.close();
        link = null;
        listener = null;
      },
    };
  },
  async check(o) {
    if (o.modo === 'servidor') return probeListen(o);
    const r = await probeLink({ ruta: `tcp://${o.host}:${o.puerto}`, baudios: 9600, bits_datos: 8, paridad: 'none', bits_parada: 1 }, 0);
    return r;
  },
});
