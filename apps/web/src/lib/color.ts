// Contraste de colores según WCAG 2.1. Se usa para rechazar temas que dejarían
// texto difícil de leer (mínimo 4.5:1 para texto normal).
// Copia de apps/server/src/core/color.ts: el servidor rechaza, aquí se avisa en vivo.

function channel(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Luminancia relativa de un color #rrggbb. */
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** Razón de contraste entre dos colores, de 1 a 21. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Color de texto (negro o blanco) que mejor se lee sobre un fondo. */
export function readableOn(bg: string): '#ffffff' | '#111111' {
  return contrast('#ffffff', bg) >= contrast('#111111', bg) ? '#ffffff' : '#111111';
}
