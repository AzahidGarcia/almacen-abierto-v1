// Interpreta lo que dijo el operador en el surtido por voz.
//
// El sistema de voz (o el gateway) ya convirtió el audio en texto; aquí solo
// se entiende la intención con un vocabulario corto, como en los sistemas de
// voz de almacén:
//   "listo 5", "confirmo cinco", "5"   -> surtí 5
//   "listo" (sin número)               -> surtí lo pendiente
//   "corto 2", "falta", "faltan 3"     -> faltante: solo encontré 2 (o 0)
// Cualquier otra cosa no se adivina: se responde que repita.

export type VoiceIntent =
  | { action: 'confirm'; qty: number | null }
  | { action: 'short'; found: number }
  | { action: 'unknown' };

const NUMBER_WORDS: Record<string, number> = {
  cero: 0, uno: 1, una: 1, un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17,
  dieciocho: 18, diecinueve: 19, veinte: 20, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60,
  setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100,
};

const CONFIRM_WORDS = new Set(['listo', 'lista', 'confirmo', 'confirmar', 'ok', 'okay', 'si', 'hecho', 'tomado', 'tome']);
const SHORT_WORDS = new Set(['corto', 'corta', 'falta', 'faltan', 'faltante', 'faltaron', 'no', 'vacio', 'vacia']);

/** Quita acentos y signos para comparar palabras. */
function clean(text: string): string[] {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
}

/**
 * Lee un número dicho con cifras ("12") o con palabras sencillas
 * ("doce", "treinta y dos", "veinte tres"). Devuelve null si no hay número.
 */
export function readNumber(words: string[]): number | null {
  let total: number | null = null;
  for (const w of words) {
    if (/^\d+$/.test(w)) return Number(w);
    if (w === 'y') continue;
    const n = NUMBER_WORDS[w];
    if (n === undefined) continue;
    // "treinta y dos" = 30 + 2; "ciento veinte" = 100 + 20.
    total = (total ?? 0) + n;
  }
  return total;
}

export function parseVoice(text: string): VoiceIntent {
  const words = clean(text);
  if (!words.length) return { action: 'unknown' };
  const qty = readNumber(words);
  if (words.some((w) => SHORT_WORDS.has(w))) return { action: 'short', found: qty ?? 0 };
  if (words.some((w) => CONFIRM_WORDS.has(w))) return { action: 'confirm', qty };
  // Solo un número: es la cantidad que tomó.
  if (qty !== null) return { action: 'confirm', qty };
  return { action: 'unknown' };
}
