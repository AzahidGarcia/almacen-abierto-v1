// Adaptador zpl-tcp: impresora de etiquetas por red, puerto 9100 (Zebra y compatibles).
//
// La impresora recibe ZPL "crudo" por TCP: se abre la conexión, se manda la
// etiqueta y se cierra. Para revisar el estado se usa el comando ~HS
// (host status) que contestan las Zebra y la mayoría de las compatibles.
//
// Configuración:
//   adaptador: zpl-tcp
//   opciones:
//     host: 192.168.1.50
//     puerto: 9100          # opcional
//     estado_antes_de_imprimir: false   # true = revisa papel/cabezal antes de cada etiqueta (más lento)
import { connect } from 'node:net';
import type { DeviceCommand } from '@almacen/device-contract';
import { z } from 'zod';
import { explainDeviceError } from '../errors.js';
import { defineAdapter } from './types.js';
import { t } from '../textos.js';

const Options = z.object({
  host: z.string().min(1),
  puerto: z.number().int().min(1).max(65535).default(9100),
  tiempo_ms: z.number().int().min(500).max(60_000).default(5000),
  estado_antes_de_imprimir: z.boolean().default(false),
});
type Options = z.output<typeof Options>;

/** Manda bytes a la impresora y espera a que se vayan completos. */
function sendRaw(o: Options, data: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = connect({ host: o.host, port: o.puerto });
    const t = setTimeout(() => { s.destroy(); reject(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })); }, o.tiempo_ms);
    s.once('error', (e) => { clearTimeout(t); reject(e); });
    s.once('connect', () => {
      s.setNoDelay(true);
      s.end(data, () => { clearTimeout(t); resolve(); });
    });
  });
}

/** Estado leído con ~HS. null si la impresora no contestó (algunas compatibles no lo soportan). */
export interface PrinterStatus { paperOut: boolean; paused: boolean; headOpen: boolean; ribbonOut: boolean; bufferFull: boolean }

/**
 * Interpreta la respuesta de ~HS: tres renglones entre STX y ETX.
 * Renglón 1: aaa,b(papel agotado),c(pausa),dddd,eee,f(búfer lleno),...
 * Renglón 2: mmm,n,o(cabezal abierto),p(sin cinta),...
 */
export function parseHostStatus(raw: string): PrinterStatus | null {
  // eslint-disable-next-line no-control-regex -- los equipos sí mandan caracteres de control (STX/ETX)
  const lines = raw.split('\x03').map((l) => l.replace(/[\x02\r\n]/g, '').trim()).filter(Boolean);
  if (lines.length < 2) return null;
  const a = lines[0]!.split(',');
  const b = lines[1]!.split(',');
  if (a.length < 6 || b.length < 4) return null;
  return { paperOut: a[1] === '1', paused: a[2] === '1', bufferFull: a[5] === '1', headOpen: b[2] === '1', ribbonOut: b[3] === '1' };
}

/** Pregunta el estado (~HS). Espera la respuesta hasta tiempo_ms. */
export function queryStatus(o: Options): Promise<PrinterStatus | null> {
  return new Promise((resolve, reject) => {
    const s = connect({ host: o.host, port: o.puerto });
    let raw = '';
    const finish = (r: PrinterStatus | null) => { clearTimeout(t); s.destroy(); resolve(r); };
    // Si conecta pero no contesta, no es error: devolvemos null.
    const t = setTimeout(() => finish(parseHostStatus(raw)), Math.min(o.tiempo_ms, 2000));
    s.once('error', (e) => { clearTimeout(t); reject(e); });
    s.once('connect', () => s.write('~HS'));
    s.on('data', (d) => {
      raw += d.toString('latin1');
      // eslint-disable-next-line no-control-regex -- los equipos sí mandan caracteres de control (STX/ETX)
      if ((raw.match(/\x03/g) ?? []).length >= 3) finish(parseHostStatus(raw));
    });
  });
}

/** Explica en español lo que está mal en la impresora (o null si está lista). */
export function statusProblem(st: PrinterStatus): string | null {
  const p: string[] = [];
  if (st.paperOut) p.push(t('sin etiquetas'));
  if (st.headOpen) p.push(t('cabezal abierto'));
  if (st.ribbonOut) p.push(t('sin cinta'));
  if (st.paused) p.push(t('en pausa'));
  if (st.bufferFull) p.push(t('memoria llena'));
  return p.length ? t('La impresora está {problemas}.', { problemas: p.join(', ') }) : null;
}

/** Convierte texto simple en una etiqueta ZPL básica (una línea de texto por renglón). */
export function textToZpl(text: string): string {
  const safe = text.replace(/[\^~]/g, ' '); // ^ y ~ son comandos en ZPL
  const lines = safe.split(/\r?\n/).slice(0, 20);
  const fields = lines.map((l, i) => `^FO30,${30 + i * 40}^A0N,32,32^FD${l}^FS`).join('');
  return `^XA^CI28${fields}^XZ`;
}

export default defineAdapter({
  name: 'zpl-tcp',
  kinds: ['printer'],
  description: 'Impresora de etiquetas por red (puerto 9100), Zebra y compatibles con ZPL.',
  options: Options,
  create(ctx) {
    let o: Options;
    const where = () => t('la impresora {host}:{port}', { host: o.host, port: o.puerto });
    return {
      name: 'zpl-tcp',
      kinds: ['printer'],
      async start(config) {
        o = Options.parse(config);
        // Nada que mantener abierto: cada etiqueta abre y cierra su conexión.
      },
      async send(cmd: DeviceCommand) {
        try {
          if (cmd.type === 'test') {
            const st = await queryStatus(o);
            if (!st) return { ok: true, reason: t('la impresora acepta conexión pero no contestó ~HS') };
            const problem = statusProblem(st);
            return problem ? { ok: false, reason: problem } : { ok: true };
          }
          if (cmd.type !== 'print') return { ok: false, reason: t('una impresora no sabe hacer "{type}"', { type: cmd.type }) };
          if (cmd.language === 'pdf') return { ok: false, reason: t('esta impresora recibe ZPL; manda la etiqueta en ZPL o texto') };
          if (o.estado_antes_de_imprimir) {
            const st = await queryStatus(o);
            const problem = st && statusProblem(st);
            if (problem) return { ok: false, reason: problem };
          }
          const zpl = cmd.language === 'text' ? textToZpl(cmd.payload) : cmd.payload;
          // Varias copias = mandar la etiqueta varias veces en la misma conexión.
          await sendRaw(o, zpl.repeat(cmd.copies));
          ctx.log.info(ctx.deviceCode, `Etiqueta enviada a ${where()} (${zpl.length} bytes, ${cmd.copies} copia${cmd.copies > 1 ? 's' : ''}).`);
          return { ok: true };
        } catch (err) {
          const msg = explainDeviceError(err, where());
          ctx.log.warn(ctx.deviceCode, msg);
          return { ok: false, reason: msg.slice(0, 200) };
        }
      },
      async stop() {},
    };
  },
  async check(o) {
    const where = `la impresora ${o.host}:${o.puerto}`;
    try {
      const st = await queryStatus(o);
      if (!st) return { ok: true, detail: `${where} acepta conexión. No contestó al estado (~HS); algunas compatibles no lo soportan.` };
      const problem = statusProblem(st);
      return problem ? { ok: false, detail: `${where} contesta, pero: ${problem}` } : { ok: true, detail: `${where} contesta y está lista.` };
    } catch (err) {
      return { ok: false, detail: `${explainDeviceError(err, where)} Conviene que la impresora tenga IP fija.` };
    }
  },
});
