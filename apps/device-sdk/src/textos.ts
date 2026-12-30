// Textos que el SDK manda al WMS (el motivo de una orden que falló).
// Van en español, como frase completa con sus {variables} puestas: el WMS los
// guarda así y los traduce al mostrarlos (su catálogo trae estas frases;
// scripts/idiomas/extrae-textos.mjs lee también apps/device-sdk/src).
// Los errores que el SDK lanza al programa del equipo son para quien lo programa: se quedan en español.

/** Frase en español para el WMS, con sus {variables} puestas. No traduce: traduce el servidor al leer. */
export function t(texto: string, vars?: Record<string, unknown>): string {
  return texto.replace(/\{(\w+)\}/g, (todo, nombre: string) => (vars && nombre in vars ? String(vars[nombre] ?? '') : todo));
}
