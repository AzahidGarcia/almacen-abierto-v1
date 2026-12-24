// Decodificación de EPC tipo SGTIN-96 (etiquetas RFID de producto).
//
// Un lector RFID entrega el EPC como texto hexadecimal de 24 caracteres
// (96 bits). Si empieza con 0x30 es un SGTIN-96: trae el GTIN del artículo
// (el mismo número del código de barras) y un número de serie. Con el GTIN
// el WMS encuentra el artículo en item_barcode.
//
// Estructura (estándar de datos de etiquetas de GS1, TDS):
//   encabezado 8 bits (0x30) | filtro 3 | partición 3 |
//   prefijo de empresa + referencia del artículo 44 bits | serie 38 bits
// La partición dice cuántos bits (y dígitos) son del prefijo de empresa y
// cuántos de la referencia del artículo.

export interface Sgtin {
  /** GTIN-14 con su dígito verificador, por ejemplo "80614141123458". */
  gtin14: string;
  /** El mismo GTIN sin ceros a la izquierda sobrantes (GTIN-13 o GTIN-12 cuando aplica). */
  gtinShort: string;
  companyPrefix: string;
  itemReference: string;
  serial: string;
  filter: number;
}

// partición -> [bits del prefijo, dígitos del prefijo, bits de la referencia, dígitos de la referencia]
const PARTITIONS: [number, number, number, number][] = [
  [40, 12, 4, 1],
  [37, 11, 7, 2],
  [34, 10, 10, 3],
  [30, 9, 14, 4],
  [27, 8, 17, 5],
  [24, 7, 20, 6],
  [20, 6, 24, 7],
];

/** Dígito verificador GS1 (módulo 10, pesos 3 y 1 de derecha a izquierda). */
export function gs1CheckDigit(digits: string): number {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    const d = Number(digits[digits.length - 1 - i]);
    sum += i % 2 === 0 ? d * 3 : d;
  }
  return (10 - (sum % 10)) % 10;
}

/** Toma `bits` bits empezando en `from` (contando desde el bit más significativo de 96). */
function bitsOf(value: bigint, from: number, bits: number): bigint {
  const shift = BigInt(96 - from - bits);
  return (value >> shift) & ((1n << BigInt(bits)) - 1n);
}

/** ¿El EPC es un SGTIN-96? (24 caracteres hexadecimales que empiezan con 30). */
export function isSgtin96(epcHex: string): boolean {
  return /^30[0-9A-Fa-f]{22}$/.test(epcHex);
}

/**
 * Decodifica un SGTIN-96. Devuelve null si no lo es o si viene mal
 * (partición inválida o números que no caben en sus dígitos).
 */
export function decodeSgtin96(epcHex: string): Sgtin | null {
  if (!isSgtin96(epcHex)) return null;
  const value = BigInt(`0x${epcHex}`);
  const filter = Number(bitsOf(value, 8, 3));
  const partition = Number(bitsOf(value, 11, 3));
  const p = PARTITIONS[partition];
  if (!p) return null;
  const [companyBits, companyDigits, itemBits, itemDigits] = p;
  const company = bitsOf(value, 14, companyBits);
  const item = bitsOf(value, 14 + companyBits, itemBits);
  const serial = bitsOf(value, 58, 38);
  const companyPrefix = company.toString().padStart(companyDigits, '0');
  const itemReference = item.toString().padStart(itemDigits, '0');
  // Si el número no cabe en sus dígitos, la etiqueta está mal escrita.
  if (companyPrefix.length !== companyDigits || itemReference.length !== itemDigits) return null;
  // El primer dígito de la referencia es el "indicador" y va al inicio del GTIN-14.
  const body = itemReference[0] + companyPrefix + itemReference.slice(1);
  const gtin14 = body + gs1CheckDigit(body);
  return {
    gtin14,
    gtinShort: gtin14.replace(/^0+(?=\d{12,})/, ''),
    companyPrefix,
    itemReference,
    serial: serial.toString(),
    filter,
  };
}

/** Normaliza un EPC tal como llega del lector: sin espacios, guiones ni "0x", en mayúsculas. */
export function normalizeEpc(raw: string): string {
  return raw.trim().replace(/^0x/i, '').replace(/[\s:-]/g, '').toUpperCase();
}
