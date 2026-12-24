// Opciones y limpieza comunes para escáneres (serie y TCP).
import { z } from 'zod';
import { SuffixOption } from './lines.js';

export const ScanOptions = z.object({
  sufijo: SuffixOption,
  /** Texto que el escáner pone antes de cada código y hay que quitar. */
  quitar_prefijo: z.string().optional(),
  /** Lecturas más cortas se ignoran (ruido). */
  longitud_minima: z.number().int().min(1).default(1),
  /** El escáner manda el identificador AIM (]E0, ]C1...) al inicio: se usa para la simbología. */
  prefijo_aim: z.boolean().default(false),
});
export type ScanOptions = z.output<typeof ScanOptions>;

// Identificadores AIM más comunes (primeras dos letras después del "]").
const AIM: Record<string, string> = { C: 'CODE128', E: 'EAN_UPC', A: 'CODE39', I: 'ITF', Q: 'QR', d: 'DATAMATRIX', L: 'PDF417', e: 'GS1_DATABAR', F: 'CODABAR', G: 'CODE93' };

/** Limpia una lectura según las opciones. Devuelve null si hay que ignorarla. */
export function cleanScan(raw: string, o: ScanOptions): { data: string; symbology?: string } | null {
  let data = raw;
  let symbology: string | undefined;
  if (o.prefijo_aim) {
    const m = /^\](.)(.)/.exec(data);
    if (m) { symbology = AIM[m[1]!] ?? `AIM_${m[1]}${m[2]}`; data = data.slice(3); }
  }
  if (o.quitar_prefijo && data.startsWith(o.quitar_prefijo)) data = data.slice(o.quitar_prefijo.length);
  data = data.trim();
  if (data.length < o.longitud_minima) return null;
  if (data.length > 512) data = data.slice(0, 512); // límite del contrato
  return { data, symbology };
}
