// Idioma de la app web: cuál está elegido, sus catálogos y cómo se avisa a
// React cuando cambia. Los textos viven en src/idiomas/<idioma>.json (clave en
// español → traducción) y las reglas del traductor en i18n-nucleo.ts.
// Cómo agregar o traducir textos: scripts/idiomas/README.md.
import { useSyncExternalStore } from 'react';
import { CADENA, IDIOMA_BASE, crearTraductor, idiomaValido, type Catalogo, type Idioma, type Variables } from './i18n-nucleo';

export { IDIOMAS, m, marcas, type Idioma, type Variables } from './i18n-nucleo';

const COOKIE = 'idioma';
// Cada catálogo es un archivo aparte: solo se descarga el del idioma elegido.
const archivos = import.meta.glob<{ default: Catalogo }>('../idiomas/*.json');

let idioma: Idioma = IDIOMA_BASE;
let traductor = crearTraductor(IDIOMA_BASE, []);
const subs = new Set<() => void>();

/** Traduce un texto. La clave es el texto en español, con {variables}. */
export const t = (texto: string, vars?: Variables, contexto?: string) => traductor.t(texto, vars, contexto);
/** Igual que t, pero escoge singular o plural según n (y pone {n}). */
export const tn = (n: number, uno: string, muchos: string, vars?: Variables) => traductor.tn(n, uno, muchos, vars);

/** Idioma activo como lo entiende Intl (fechas, números) y el encabezado Accept-Language. */
export const locale = () => (idioma === 'pseudo' ? IDIOMA_BASE : idioma);

/** Idioma guardado por la persona en este navegador, o null si no ha elegido. */
function elegido(): Idioma | null {
  const cookie = /(?:^|;\s*)idioma=([^;]+)/.exec(document.cookie)?.[1];
  // Antes se guardaba en localStorage como "es" o "en": se respeta esa elección.
  return idiomaValido(cookie) ?? idiomaValido(localStorage.getItem('lang'));
}

async function activar(nuevo: Idioma) {
  // Si un catálogo no carga (sin red la primera vez), ese idioma sale en español.
  const catalogos = await Promise.all(CADENA[nuevo].map((c) => archivos[`../idiomas/${c}.json`]?.().then((x) => x.default).catch(() => ({})) ?? {}));
  idioma = nuevo;
  traductor = crearTraductor(nuevo, catalogos);
  // El idioma de la página también se le dice al lector de pantalla y a la voz (WCAG 3.1.1).
  document.documentElement.lang = locale();
  subs.forEach((s) => s());
}

/**
 * Se llama una vez antes de pintar la app. Orden: lo que eligió la persona, el
 * idioma de la instalación (viene en <html lang>, ver VITE_IDIOMA en
 * vite.config.ts) y español de México. No se adivina con el idioma del navegador.
 */
export function prepararIdioma() {
  return activar(elegido() ?? idiomaValido(document.documentElement.lang) ?? IDIOMA_BASE);
}

/** Cambia el idioma y lo recuerda un año en este navegador. */
export function setLang(nuevo: Idioma) {
  document.cookie = `${COOKIE}=${nuevo}; path=/; max-age=31536000; samesite=lax`;
  localStorage.removeItem('lang');
  return activar(nuevo);
}

/** Hook para que los componentes se redibujen al cambiar de idioma. */
export function useLang(): Idioma {
  return useSyncExternalStore((cb) => {
    subs.add(cb);
    return () => {
      subs.delete(cb);
    };
  }, () => idioma);
}

// ---------------------------------------------------------------------
// Fechas y números con el idioma activo. La zona horaria no cambia: es la del
// equipo, como siempre.
// ---------------------------------------------------------------------

export const fechaHora = (x: string | number | Date) => new Date(x).toLocaleString(locale());
export const hora = (x: string | number | Date, opciones?: Intl.DateTimeFormatOptions) => new Date(x).toLocaleTimeString(locale(), opciones);
