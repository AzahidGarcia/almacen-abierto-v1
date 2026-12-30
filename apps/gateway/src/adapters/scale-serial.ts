// Adaptador scale-serial: báscula por puerto serie (RS-232 o USB-COM).
//
// Las básculas mandan el peso de dos formas:
//   - continuo: varias lecturas por segundo, por ejemplo "ST,GS,+  1.250kg"
//   - a pedido: mandan una lectura cuando reciben un comando (W, P, S...)
// Cada marca usa su formato. Por eso el formato es configurable:
//   formato: auto  → busca el número y la unidad; ST = estable, US/M/? = inestable.
//   formato: regex → tu propia expresión con grupos (?<peso>...), (?<unidad>...), (?<estado>...).
//
// Para no saturar al WMS se manda un evento solo cuando el peso cambia (cambio_minimo_g)
// o cuando pasa de inestable a estable. Siempre en gramos (lo pide el contrato).
//
// Configuración:
//   adaptador: scale-serial
//   opciones:
//     ruta: /dev/ttyUSB0           # Windows: COM4; convertidor: tcp://10.0.0.7:4001
//     baudios: 9600
//     formato: auto
//     unidad_por_defecto: kg       # si la báscula no manda la unidad
//     pedir_peso: W                # solo si la báscula es "a pedido"
//     comando_tara: T
import { buildEvent } from '@almacen/device-sdk';
import { z } from 'zod';
import { LineSplitter, parseSuffix, SuffixOption } from './shared/lines.js';
import { ByteLink, probeLink, SerialOptions } from './shared/link.js';
import { defineAdapter } from './types.js';
import { t } from '../textos.js';

const Unit = z.enum(['g', 'kg', 'lb', 'oz']);
const TO_GRAMS: Record<z.infer<typeof Unit>, number> = { g: 1, kg: 1000, lb: 453.59237, oz: 28.349523125 };

const Options = SerialOptions.extend({
  sufijo: SuffixOption,
  formato: z.enum(['auto', 'regex']).default('auto'),
  /** Para formato regex: grupos con nombre peso (obligatorio), unidad y estado. */
  expresion: z.string().optional(),
  unidad_por_defecto: Unit.default('kg'),
  marcas_estable: z.array(z.string()).default(['ST']),
  marcas_inestable: z.array(z.string()).default(['US', 'MO', 'M', '?']),
  /** Si la báscula no marca estable/inestable: cuántas lecturas iguales seguidas cuentan como estable. */
  lecturas_iguales_para_estable: z.number().int().min(1).default(3),
  cambio_minimo_g: z.number().nonnegative().default(5),
  intervalo_minimo_ms: z.number().int().nonnegative().default(500),
  /** Comando para pedir el peso (básculas "a pedido"). Vacío = la báscula manda sola. */
  pedir_peso: z.string().optional(),
  pedir_cada_ms: z.number().int().min(100).default(500),
  comando_tara: z.string().default('T'),
  /** Qué se manda después de cada comando (pedir_peso, tara). */
  fin_de_comando: z.string().default('CRLF'),
}).refine((o) => o.formato !== 'regex' || !!o.expresion, { message: 'con formato regex hay que poner "expresion"', path: ['expresion'] });
type Options = z.output<typeof Options>;

export interface ScaleReading { grams: number; stable: boolean | null }

/**
 * Lee una línea de la báscula. stable = null si la línea no dice si es estable.
 * Devuelve null si la línea no trae un peso.
 */
export function parseScaleLine(line: string, o: Pick<Options, 'formato' | 'expresion' | 'unidad_por_defecto' | 'marcas_estable' | 'marcas_inestable'>): ScaleReading | null {
  let num: string | undefined;
  let unit: string | undefined;
  let state: string | undefined;
  if (o.formato === 'regex') {
    const m = new RegExp(o.expresion!).exec(line);
    if (!m?.groups?.peso) return null;
    num = m.groups.peso;
    unit = m.groups.unidad;
    state = m.groups.estado;
  } else {
    const m = /([-+]?)\s*(\d+(?:[.,]\d+)?)\s*(kg|lb|oz|g)?\b/i.exec(line);
    if (!m) return null;
    num = `${m[1]}${m[2]}`;
    unit = m[3];
    state = line;
  }
  const value = Number(num.replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(value)) return null;
  const u = (unit?.toLowerCase() ?? o.unidad_por_defecto) as keyof typeof TO_GRAMS;
  const grams = Math.round(value * (TO_GRAMS[u] ?? 1) * 10) / 10;
  // Busca las marcas como palabras sueltas (ST, US...) para no confundir "MOSTRADOR" con "MO".
  const has = (marks: string[]) => marks.some((mk) => new RegExp(`(^|[^A-Za-z])${mk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^A-Za-z])`).test(state ?? ''));
  let stable: boolean | null = null;
  if (has(o.marcas_inestable)) stable = false;
  else if (has(o.marcas_estable)) stable = true;
  return { grams, stable };
}

/**
 * Decide cuándo mandar un evento de peso: guarda la última lectura enviada
 * y solo deja pasar cambios que importan.
 */
export class WeightFilter {
  private sent: { grams: number; stable: boolean; at: number } | null = null;
  private same = 0;
  private lastGrams: number | null = null;

  constructor(private readonly o: Pick<Options, 'lecturas_iguales_para_estable' | 'cambio_minimo_g' | 'intervalo_minimo_ms'>) {}

  /** Recibe cada lectura; devuelve el evento a mandar o null. */
  push(r: ScaleReading, now = Date.now()): { grams: number; stable: boolean } | null {
    if (r.grams < 0) return null; // negativo (tras tara): el contrato no lo acepta
    // Sin marca de estabilidad: estable si se repite el mismo peso varias veces.
    this.same = this.lastGrams !== null && Math.abs(r.grams - this.lastGrams) < 0.5 ? this.same + 1 : 1;
    this.lastGrams = r.grams;
    const stable = r.stable ?? this.same >= this.o.lecturas_iguales_para_estable;
    const prev = this.sent;
    const diff = prev ? Math.abs(prev.grams - r.grams) : Infinity;
    let send: boolean;
    if (!prev) send = true;
    // Estable: sale si antes no lo era (lo más importante) o si es otro peso.
    else if (stable) send = !prev.stable || diff >= this.o.cambio_minimo_g;
    // Inestable: solo si cambió lo suficiente y ya pasó el intervalo (no saturar al WMS).
    else send = diff >= this.o.cambio_minimo_g && now - prev.at >= this.o.intervalo_minimo_ms;
    if (send) {
      this.sent = { grams: r.grams, stable, at: now };
      return { grams: r.grams, stable };
    }
    return null;
  }
}

export default defineAdapter({
  name: 'scale-serial',
  kinds: ['scale'],
  description: 'Báscula por puerto serie o USB-COM, en modo continuo o a pedido, con formato configurable.',
  options: Options,
  create(ctx) {
    let link: ByteLink | null = null;
    let poll: NodeJS.Timeout | null = null;
    let o: Options;
    const end = () => parseSuffix(o.fin_de_comando) ?? '\r\n';
    return {
      name: 'scale-serial',
      kinds: ['scale'],
      async start(config, emit) {
        o = Options.parse(config);
        const filter = new WeightFilter(o);
        const splitter = new LineSplitter(parseSuffix(o.sufijo), (line) => {
          const r = parseScaleLine(line, o);
          if (!r) return;
          const out = filter.push(r);
          if (!out) return;
          ctx.log.debug(ctx.deviceCode, `Peso ${out.stable ? 'estable' : 'inestable'} ${out.grams} g`);
          emit(buildEvent(ctx.deviceCode, { type: 'weight', grams: out.grams, stable: out.stable }));
        });
        link = new ByteLink(o, ctx.log, ctx.deviceCode);
        link.on('data', (b: Buffer) => splitter.push(b));
        link.open();
        if (o.pedir_peso) {
          const ask = o.pedir_peso + end();
          poll = setInterval(() => { if (link?.connected) link.write(ask).catch(() => {}); }, o.pedir_cada_ms);
        }
      },
      async send(cmd) {
        if (cmd.type === 'test') return link?.connected ? { ok: true } : { ok: false, reason: t('la báscula no está conectada') };
        if (cmd.type !== 'tare') return { ok: false, reason: t('una báscula no sabe hacer "{type}"', { type: cmd.type }) };
        try {
          await link!.write(o.comando_tara + end());
          ctx.log.info(ctx.deviceCode, 'Tara enviada a la báscula.');
          return { ok: true };
        } catch (err) {
          return { ok: false, reason: (err as Error).message };
        }
      },
      async stop() {
        if (poll) clearInterval(poll);
        poll = null;
        await link?.close();
        link = null;
      },
    };
  },
  async check(o) {
    const ask = o.pedir_peso ? o.pedir_peso + (parseSuffix(o.fin_de_comando) ?? '\r\n') : undefined;
    const r = await probeLink(o, 3000, ask);
    if (!r.ok || !r.sample) return r;
    const lines = r.sample.split(/\r\n|\r|\n/).filter(Boolean);
    const reading = lines.map((l) => parseScaleLine(l, o)).find(Boolean);
    if (!reading) return { ok: false, detail: `La báscula manda datos, pero no se entiende el peso en "${lines[0]?.slice(0, 40)}". Revisa formato, expresion o la velocidad (baudios).` };
    return { ok: true, detail: `La báscula contesta: ${reading.grams} g${reading.stable === null ? '' : reading.stable ? ' (estable)' : ' (inestable)'}.` };
  },
});
