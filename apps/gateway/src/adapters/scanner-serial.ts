// Adaptador scanner-serial: escáner por puerto serie (o USB en modo "COM virtual").
//
// Muchos escáneres de mano y fijos se pueden poner en modo USB-COM (CDC) o
// RS-232: mandan cada código terminado en CR o LF. Este adaptador lee cada
// código y lo manda al WMS como evento "scan".
//
// Configuración:
//   adaptador: scanner-serial
//   opciones:
//     ruta: /dev/ttyACM0        # Windows: COM3. Convertidor serie-red: tcp://10.0.0.5:4001
//     baudios: 9600
//     sufijo: auto              # auto, CR, LF, CRLF, TAB, ninguno
//     prefijo_aim: false        # true si el escáner manda ]E0, ]C1... al inicio
import { buildEvent } from '@almacen/device-sdk';
import { clip } from '../log.js';
import { LineSplitter, parseSuffix } from './shared/lines.js';
import { ByteLink, probeLink, SerialOptions } from './shared/link.js';
import { cleanScan, ScanOptions } from './shared/scan.js';
import { defineAdapter } from './types.js';
import { t } from '../textos.js';

const Options = SerialOptions.extend(ScanOptions.shape);

export default defineAdapter({
  name: 'scanner-serial',
  kinds: ['scanner'],
  description: 'Escáner por puerto serie o USB-COM (también tcp:// para convertidores serie-red).',
  options: Options,
  create(ctx) {
    let link: ByteLink | null = null;
    return {
      name: 'scanner-serial',
      kinds: ['scanner'],
      async start(config, emit) {
        const o = Options.parse(config);
        const splitter = new LineSplitter(parseSuffix(o.sufijo), (line) => {
          const scan = cleanScan(line, o);
          if (!scan) return;
          ctx.log.debug(ctx.deviceCode, `Lectura: ${clip(scan.data)}`);
          emit(buildEvent(ctx.deviceCode, { type: 'scan', data: scan.data, symbology: scan.symbology }));
        });
        link = new ByteLink(o, ctx.log, ctx.deviceCode);
        link.on('data', (b: Buffer) => splitter.push(b));
        link.on('down', () => splitter.flush());
        link.open();
      },
      async send(cmd) {
        if (cmd.type === 'test') return link?.connected ? { ok: true } : { ok: false, reason: t('el escáner no está conectado') };
        return { ok: false, reason: t('un escáner no sabe hacer "{type}"', { type: cmd.type }) };
      },
      async stop() { await link?.close(); link = null; },
    };
  },
  async check(o) {
    const r = await probeLink(o, 3000);
    return { ok: r.ok, detail: r.ok ? `${r.detail} Escanea un código mientras corre la prueba para verlo llegar.` : r.detail };
  },
});

