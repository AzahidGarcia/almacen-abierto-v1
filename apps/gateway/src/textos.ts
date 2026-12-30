// Textos que el gateway manda al WMS: el motivo de una orden que no se hizo
// (ack con ok: false), el de un desvío rechazado o el error de un robot.
//
// Misma regla que el servidor: lo que se guarda va EN ESPAÑOL. Se manda la
// frase completa con sus {variables} ya puestas; el WMS la guarda así y la
// traduce al mostrarla, porque su catálogo trae estas mismas frases
// (scripts/idiomas/extrae-textos.mjs lee también apps/gateway/src).
//
// Por eso: frases completas, nunca pedazos sumados ni ${} dentro del texto.
// El registro del gateway y "--check" los lee quien instala en su consola:
// esos se quedan en español y no pasan por aquí (scripts/idiomas/excepciones.json).

/** Frase en español para el WMS, con sus {variables} puestas. No traduce: traduce el servidor al leer. */
export function t(texto: string, vars?: Record<string, unknown>): string {
  return texto.replace(/\{(\w+)\}/g, (todo, nombre: string) => (vars && nombre in vars ? String(vars[nombre] ?? '') : todo));
}

/** Marca un texto de una constante para que el extractor lo lleve al catálogo del servidor. No cambia nada. */
export function m(texto: string): string {
  return texto;
}
