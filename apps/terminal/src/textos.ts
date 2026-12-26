// Textos del modo terminal en el idioma de cada pistola.
//
// Usa las mismas reglas que la app web (apps/web/src/lib/i18n-nucleo.ts). Los
// catálogos viven en ./idiomas/<idioma>.json (clave en español → traducción).
// Cada sesión tiene su propio idioma: dos pistolas pueden trabajar en idiomas
// distintos al mismo tiempo, por eso no hay un idioma global.
import { existsSync, readFileSync } from 'node:fs';
import { CADENA, IDIOMAS, IDIOMA_BASE, crearTraductor, idiomaValido, m, type Catalogo, type Idioma, type Traductor } from '../../web/src/lib/i18n-nucleo.js';

export { IDIOMAS, IDIOMA_BASE, idiomaValido, m, type Idioma, type Traductor };

const cache = new Map<Idioma, Traductor>();

export function traductorDe(idioma: Idioma): Traductor {
  let tr = cache.get(idioma);
  if (!tr) {
    const rutas = CADENA[idioma].map((c) => new URL(`./idiomas/${c}.json`, import.meta.url)).filter((u) => existsSync(u));
    tr = crearTraductor(idioma, rutas.map((u) => JSON.parse(readFileSync(u, 'utf8')) as Catalogo));
    cache.set(idioma, tr);
  }
  return tr;
}

/** Chino y japonés no se pueden escribir en ASCII: su pantalla va siempre en UTF-8. */
export const pideUnicode = (idioma: Idioma) => idioma === 'zh-CN' || idioma === 'ja';

/** Nombre para la lista del selector; en terminales solo ASCII, el chino y el japonés van en letras latinas. */
export function nombreIdioma(codigo: Idioma, unicode: boolean): string {
  if (!unicode && pideUnicode(codigo)) return codigo === 'ja' ? 'Nihongo (ja)' : 'Zhongwen (zh)';
  return IDIOMAS.find((i) => i.codigo === codigo)?.nombre ?? codigo;
}
