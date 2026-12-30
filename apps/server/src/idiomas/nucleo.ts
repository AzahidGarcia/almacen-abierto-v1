// Traductor del servidor: la parte pura (qué idiomas hay, catálogos, variables
// y plurales). El idioma de cada petición vive en index.ts.
//
// Mismo formato que la app web: la clave es el propio texto en español. Si
// falta la traducción sale el español.
//   "Guardar cambios"                       t('Guardar cambios')
//   "Abierto||estado del recibo"            t('Abierto', undefined, 'estado del recibo')
//   "Hay {n} pedido|Hay {n} pedidos"        tn(n, 'Hay {n} pedido', 'Hay {n} pedidos')
//                                           → { "one": …, "other": … } (formas de Intl.PluralRules)
import { existsSync, readFileSync } from 'node:fs';

export const IDIOMAS = ['es-MX', 'es-419', 'en', 'en-GB', 'zh-CN', 'ja', 'pt-BR', 'pt-PT', 'de'] as const;
/** "pseudo" es el modo de prueba (solo en desarrollo): alarga los textos y les pone acentos. */
export type Idioma = (typeof IDIOMAS)[number] | 'pseudo';
export const IDIOMA_BASE: Idioma = 'es-MX';

/** Catálogos que se consultan, en orden, antes de caer al español. */
const CADENA: Record<Idioma, string[]> = {
  'es-MX': [], pseudo: [],
  'es-419': ['es-419'],
  en: ['en'], 'en-GB': ['en-GB', 'en'],
  'zh-CN': ['zh-CN'], ja: ['ja'], de: ['de'],
  'pt-BR': ['pt-BR'], 'pt-PT': ['pt-PT', 'pt-BR'],
};

export type Catalogo = Record<string, string | Record<string, string>>;
export type Variables = Record<string, unknown>;

/** Convierte lo que venga (encabezado, cookie, variable de entorno) en un idioma conocido, o null. */
export function idiomaValido(s: string | null | undefined): Idioma | null {
  const x = (s ?? '').trim().replace('_', '-').toLowerCase();
  if (x === 'pseudo') return process.env.NODE_ENV === 'production' ? null : 'pseudo';
  const exacto = IDIOMAS.find((i) => i.toLowerCase() === x);
  if (exacto) return exacto;
  // Solo la lengua, sin región ("es", "pt", "zh").
  return ({ es: 'es-MX', pt: 'pt-BR', zh: 'zh-CN' } as Record<string, Idioma>)[x] ?? null;
}

const cargados = new Map<string, Catalogo>();
/** Lee src/idiomas/<idioma>.json la primera vez que se pide y lo recuerda. */
function catalogo(nombre: string): Catalogo {
  let c = cargados.get(nombre);
  if (!c) {
    const ruta = new URL(`./${nombre}.json`, import.meta.url);
    c = existsSync(ruta) ? (JSON.parse(readFileSync(ruta, 'utf8')) as Catalogo) : {};
    cargados.set(nombre, c);
  }
  return c;
}
export const catalogosDe = (idioma: Idioma): Catalogo[] => CADENA[idioma].map(catalogo);

/** Solo para pruebas: cambia un catálogo en memoria sin tocar el archivo. */
export function ponerCatalogo(nombre: string, c: Catalogo): void {
  cargados.set(nombre, c);
  patrones.clear();
}

/** Cambia {variables} por su valor. Lo vacío (null o undefined) no pone nada. */
export function ponerVariables(texto: string, vars?: Variables): string {
  if (!vars) return texto;
  return texto.replace(/\{(\w+)\}/g, (todo, nombre: string) => (nombre in vars ? String(vars[nombre] ?? '') : todo));
}

const ACENTOS: Record<string, string> = { a: 'à', e: 'ë', i: 'ï', o: 'ö', u: 'ù', A: 'Å', E: 'Ë', I: 'Ï', O: 'Ö', U: 'Û', n: 'ñ', c: 'ç' };
/** Texto de prueba: con acentos raros y 35 % más largo. Respeta {variables} y marcas <1>. */
export function pseudo(texto: string): string {
  const cambiado = texto.split(/(\{[^{}]+\}|<\/?\d+\/?>)/).map((p, i) => (i % 2 ? p : p.replace(/[aeiouAEIOUnc]/g, (c) => ACENTOS[c] ?? c))).join('');
  return `[${cambiado}${'~'.repeat(Math.ceil(texto.length * 0.35))}]`;
}

/** Texto traducido sin poner variables, o null si ese idioma no lo tiene. */
export function buscar(idioma: Idioma, texto: string, contexto?: string): string | null {
  if (idioma === 'pseudo') return pseudo(texto);
  const clave = contexto ? `${texto}||${contexto}` : texto;
  for (const c of catalogosDe(idioma)) {
    const v = Object.hasOwn(c, clave) ? c[clave] : undefined;
    if (typeof v === 'string' && v) return v;
  }
  return null;
}

/** Igual que buscar, con la forma plural que le toca a n en ese idioma. */
export function buscarPlural(idioma: Idioma, n: number, uno: string, muchos: string): string | null {
  if (idioma === 'pseudo') return pseudo(n === 1 ? uno : muchos);
  for (const c of catalogosDe(idioma)) {
    const v = c[`${uno}|${muchos}`];
    const forma = v && typeof v === 'object' ? v[new Intl.PluralRules(idioma).select(n)] || v.other : null;
    if (forma) return forma;
  }
  return null;
}

// ---------------------------------------------------------------------
// Textos que el sistema guardó en español (motivos, avisos, errores de una
// importación) y se leen después. Se reconoce la frase por su clave: exacta, o
// como patrón si tenía {variables}.
// ---------------------------------------------------------------------
interface Patron { inicio: string; re: RegExp; nombres: string[]; traduccion: string }
const patrones = new Map<Idioma, Patron[]>();
const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function patronesDe(idioma: Idioma): Patron[] {
  let lista = patrones.get(idioma);
  if (!lista) {
    lista = [];
    const agrega = (clave: string, traduccion: string) => {
      const partes = clave.split(/\{(\w+)\}/);
      // Sin variables lo resuelve la búsqueda exacta; con casi puro valor ("{a} de {b}") se confundiría con datos.
      if (partes.length < 3 || partes.filter((_, i) => i % 2 === 0).join('').replace(/[^\p{L}]/gu, '').length < 8) return;
      lista!.push({ inicio: partes[0]!, nombres: partes.filter((_, i) => i % 2), traduccion,
        re: new RegExp(`^${partes.map((p, i) => (i % 2 ? '([\\s\\S]*?)' : escapar(p))).join('')}$`) });
    };
    for (const c of catalogosDe(idioma)) {
      for (const [clave, v] of Object.entries(c)) {
        if (typeof v === 'string') { if (v) agrega(clave.split('||')[0]!, v); }
        else { const [uno, muchos] = clave.split('|'); agrega(uno!, v.one ?? v.other!); agrega(muchos!, v.other!); }
      }
    }
    // Primero las frases con más texto fijo: son las más seguras.
    lista.sort((a, b) => b.re.source.length - a.re.source.length);
    patrones.set(idioma, lista);
  }
  return lista;
}

/** Traduce una frase guardada en español, o la deja igual si no la reconoce. */
export function traducirFrase(idioma: Idioma, frase: string): string {
  const completa = fraseCompleta(idioma, frase);
  if (completa !== null) return completa;
  // Varias frases juntadas con " · " (concat_ws en la base: "nota de la persona · No se presentó"):
  // cada pedazo por su lado; lo que escribió una persona no está en el catálogo y queda igual.
  if (frase.includes(' · ')) return frase.split(' · ').map((x) => traducirFrase(idioma, x)).join(' · ');
  // "Etiqueta del sistema: nota de la persona" (por ejemplo el motivo de un conteo): solo la etiqueta.
  // Una etiqueta corta ("Caja") puede ser el inicio de una nota cualquiera: esas no se tocan.
  const dos = frase.indexOf(': ');
  if (dos >= 8) {
    const etiqueta = buscar(idioma, frase.slice(0, dos));
    if (etiqueta) return `${etiqueta}: ${frase.slice(dos + 2)}`;
  }
  return frase;
}

/** La frase entera: exacta o como patrón con {variables}. null si no la reconoce. */
function fraseCompleta(idioma: Idioma, frase: string): string | null {
  const exacta = buscar(idioma, frase);
  if (exacta) return exacta;
  for (const p of patronesDe(idioma)) {
    if (!frase.startsWith(p.inicio)) continue;
    const r = p.re.exec(frase);
    // Un valor que también es un texto del sistema ("sin lote", o el motivo que mandó el gateway) se traduce igual.
    if (r) return ponerVariables(p.traduccion, Object.fromEntries(p.nombres.map((n, i) => [n, fraseCompleta(idioma, r[i + 1]!) ?? r[i + 1]!])));
  }
  return null;
}
