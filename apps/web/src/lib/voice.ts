// Voz para la pistola: leer la instrucción en voz alta y, si el navegador
// puede, escuchar la confirmación ("listo" o el dígito de control).
//
// Es solo otra forma de capturar el MISMO dato que se escanearía: el comando
// que se manda al servidor es idéntico y el servidor lo valida igual.
//
// Navegadores: leer en voz alta (speechSynthesis) funciona en casi todos.
// Escuchar (SpeechRecognition) existe en Chrome/Edge/Android y en Safari
// reciente; en Firefox no. Si no existe, la opción se oculta y todo sigue
// por escaneo o teclado. Ojo: en varios navegadores el audio se manda al
// servicio de reconocimiento del fabricante del navegador (ver el manual).

import { locale } from './i18n';

// ---------- Tipos mínimos de la Web Speech API (no vienen en todos los lib.dom) ----------
interface RecognitionAlternative { transcript: string }
interface RecognitionResultEvent { results: ArrayLike<ArrayLike<RecognitionAlternative>> }
interface Recognition {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void; abort: () => void;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** ¿Este navegador puede leer en voz alta? */
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;
/** ¿Este navegador puede escuchar? */
export const canListen = () => typeof window !== 'undefined' && recognitionCtor() !== null;

/** Idioma de voz según el idioma de la interfaz. */
export function voiceLang(): string {
  const l = locale();
  // La voz pide región; donde el idioma no la trae se usa la más común.
  return ({ en: 'en-US', ja: 'ja-JP', de: 'de-DE', 'es-419': 'es-US' } as Record<string, string>)[l] ?? l;
}

/** Lee un texto en voz alta. Corta lo que se estuviera leyendo. Llama onEnd al terminar. */
export function speak(text: string, rate = 1, onEnd?: () => void) {
  if (!canSpeak() || !text) {
    onEnd?.();
    return;
  }
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = voiceLang();
  u.rate = rate;
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  window.speechSynthesis.speak(u);
}

export function stopSpeaking() {
  if (canSpeak()) window.speechSynthesis.cancel();
}

/**
 * Escucha una frase. Devuelve una función para dejar de escuchar.
 * onHeard recibe las alternativas que entendió el navegador (la más probable primero).
 */
export function listenOnce(onHeard: (alternatives: string[]) => void, onError?: (error: string) => void): () => void {
  const Ctor = recognitionCtor();
  if (!Ctor) {
    onError?.('not-supported');
    return () => undefined;
  }
  const rec = new Ctor();
  rec.lang = voiceLang();
  rec.continuous = false;
  rec.interimResults = false;
  rec.maxAlternatives = 3;
  rec.onresult = (e) => {
    const first = e.results[0];
    const alts: string[] = [];
    if (first) for (let k = 0; k < first.length; k++) alts.push(first[k]!.transcript);
    onHeard(alts);
  };
  rec.onerror = (e) => onError?.(e.error);
  try {
    rec.start();
  } catch {
    onError?.('start-failed');
  }
  return () => {
    try {
      rec.abort();
    } catch {
      // ya estaba detenido
    }
  };
}

// ---------- Interpretar lo que se dijo ----------

// El reconocimiento escucha en el idioma de la pantalla (voiceLang), así que
// aquí van las palabras de cada idioma del selector. Están todas juntas: no
// chocan entre sí y así no importa qué idioma tenga elegido cada quien.
// Español, inglés, portugués y alemán (sin acentos ni diéresis, como queda tras normalizar).
const DIGIT_WORDS: Record<string, string> = {
  cero: '0', uno: '1', una: '1', dos: '2', tres: '3', cuatro: '4', cinco: '5', seis: '6', siete: '7', ocho: '8', nueve: '9',
  zero: '0', oh: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9',
  um: '1', dois: '2', duas: '2', quatro: '4', sete: '7', oito: '8', nove: '9',
  null: '0', eins: '1', ein: '1', zwei: '2', zwo: '2', drei: '3', vier: '4', funf: '5', sechs: '6', sieben: '7', acht: '8', neun: '9',
};
// "Listo" en cada idioma. Chino y japonés van como los escribe el reconocimiento.
const READY_WORDS = [
  'listo', 'lista', 'confirmo', 'confirmado', 'correcto', 'ok', 'okay', 'ready', 'done',
  'pronto', 'pronta', 'certo', 'fertig', 'erledigt', 'bestatigt',
  'オーケー', 'オッケー', '完了', '準備完了', '好', '好的', '完成', '确认',
];
// Cifras escritas con caracteres chinos o japoneses (el reconocimiento a veces las da así).
const CJK_DIGITS: Record<string, string> = { '〇': '0', '零': '0', '一': '1', '幺': '1', '二': '2', '两': '2', '三': '3', '四': '4', '五': '5', '六': '6', '七': '7', '八': '8', '九': '9' };

/** Cambia números chinos o japoneses a cifras: 十二 → 12, 二十 → 20, 七三 → 73. */
function cjkToDigits(text: string): string {
  return text
    // Primero las decenas con 十 (diez): 十二, 二十, 二十三, 十.
    .replace(/([一二两三四五六七八九])?十([一二三四五六七八九])?/g, (_, a: string | undefined, b: string | undefined) =>
      String((a ? Number(CJK_DIGITS[a]) : 1) * 10 + (b ? Number(CJK_DIGITS[b]) : 0)))
    // Luego cada cifra suelta, con espacio para que se lea como palabra aparte.
    .replace(/[〇零一幺二两三四五六七八九]/g, (c) => ` ${CJK_DIGITS[c]} `);
}

/** Lo que dijo la persona, en minúsculas, sin acentos y con cifras normales (las de ancho completo también). */
function plain(text: string): string {
  return cjkToDigits(text.normalize('NFKC')).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Minúsculas, sin acentos, palabras de dígitos convertidas a cifras y sin espacios ni guiones. */
export function normalizeSpoken(text: string): string {
  const words = plain(text)
    .split(/[\s\-_/、。，．]+/)
    .filter(Boolean)
    .map((w) => DIGIT_WORDS[w] ?? w);
  return words.join('');
}

/** Igual que normalizeSpoken pero para un código escrito (A-01-02 → a0102). */
export const normalizeCode = (code: string) => code.toLowerCase().replace(/[^a-z0-9]/g, '');

/** ¿Dijo "listo" (o un sinónimo en el idioma de la pantalla)? */
export function isReady(text: string): boolean {
  // Sin signos al final ("Okay." u "OK。"); en chino y japonés no hay espacios, así que se compara la frase completa.
  const dicho = text.normalize('NFKC').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[.!?¡¿。！？、，]/g, '').trim();
  return READY_WORDS.some((w) => dicho === w || dicho.startsWith(`${w} `) || dicho.endsWith(` ${w}`));
}

/**
 * Dígito de control de una ubicación: dos cifras que salen del código de la
 * ubicación. Se imprimen en la etiqueta del rack (columna "control_voz" en
 * Ubicaciones) para que quien surte por voz demuestre que está frente a la
 * ubicación correcta sin decir el código completo. Siempre da lo mismo para
 * el mismo código; no es un secreto, solo evita confirmar de memoria.
 */
export function checkDigits(code: string): string {
  let n = 7;
  for (const ch of normalizeCode(code)) n = (n * 31 + ch.charCodeAt(0)) % 9973;
  return String(n % 100).padStart(2, '0');
}

/**
 * ¿Lo que se dijo confirma el valor esperado?
 * - Ubicaciones: el dígito de control o el código completo.
 * - Artículos, lotes, contenedores: los últimos 4 caracteres o el código completo.
 */
export function confirmsExpected(alternatives: string[], expected: string, isLocation: boolean): boolean {
  const full = normalizeCode(expected);
  return alternatives.some((alt) => {
    const said = normalizeCode(normalizeSpoken(alt));
    if (!said) return false;
    if (said === full) return true;
    if (isLocation) return said === checkDigits(expected);
    return full.length > 4 && said === full.slice(-4);
  });
}

/** Si lo que se dijo es un número (por ejemplo una cantidad), lo devuelve en cifras. */
export function spokenNumber(alternatives: string[]): string | null {
  for (const alt of alternatives) {
    const said = normalizeSpoken(alt).replace(/,/g, '.');
    if (/^\d+(\.\d+)?$/.test(said)) return said;
  }
  return null;
}
