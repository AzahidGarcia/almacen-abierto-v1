// Código de barras Code 128 (juego B: letras, números y signos ASCII 32-126).
// Devuelve el patrón como anchos de módulo (barra, espacio, barra, ...), listo
// para dibujarse en SVG o en una imagen. Es lo mismo que hace una impresora
// Zebra con ^BC; aquí sirve para la vista previa y las pruebas.
import { t } from '../idiomas/index.js';

// Anchos de barras y espacios de cada valor 0-106 (106 = parada).
const PATTERNS = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];
const START_B = 104;
const STOP = 106;

/** ¿Se puede codificar en Code 128 B? (ASCII imprimible) */
export function isCode128B(text: string): boolean {
  return text.length > 0 && text.length <= 80 && /^[\x20-\x7e]+$/.test(text);
}

/** Valores Code 128 (inicio, datos, dígito verificador, parada). */
export function code128Values(text: string): number[] {
  if (!isCode128B(text)) throw new Error(t('Code 128 solo admite letras, números y signos ASCII.'));
  const data = [...text].map((c) => c.charCodeAt(0) - 32);
  const checksum = (START_B + data.reduce((sum, v, i) => sum + v * (i + 1), 0)) % 103;
  return [START_B, ...data, checksum, STOP];
}

/** Anchos de módulo alternando barra/espacio, empezando con barra. */
export function code128Modules(text: string): number[] {
  return code128Values(text).flatMap((v) => [...PATTERNS[v]!].map(Number));
}

export const CODE128_PATTERNS = PATTERNS;

// ---------------------------------------------------------------------
// GS1-128: Code 128 con FNC1 al inicio. Lo usamos para el SSCC de las
// tarimas: "(00)" + 18 dígitos. Con solo dígitos y en número par, todo va en
// el juego C (dos dígitos por símbolo): inicio C, FNC1, pares, verificador.
// ---------------------------------------------------------------------
const START_C = 105;
const FNC1 = 102;

/** Datos GS1 de solo dígitos y en número par (por ejemplo AI 00 + SSCC = 20 dígitos). */
export function isGs1Numeric(digits: string): boolean {
  return /^\d+$/.test(digits) && digits.length % 2 === 0 && digits.length <= 48;
}

export function gs1128Values(digits: string): number[] {
  if (!isGs1Numeric(digits)) throw new Error(t('GS1-128 aquí solo admite un número par de dígitos.'));
  const data = [FNC1];
  for (let k = 0; k < digits.length; k += 2) data.push(Number(digits.slice(k, k + 2)));
  const checksum = (START_C + data.reduce((sum, v, i) => sum + v * (i + 1), 0)) % 103;
  return [START_C, ...data, checksum, STOP];
}

export function gs1128Modules(digits: string): number[] {
  return gs1128Values(digits).flatMap((v) => [...PATTERNS[v]!].map(Number));
}
