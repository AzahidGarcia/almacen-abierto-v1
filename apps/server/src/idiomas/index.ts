// Idioma de cada petición y traducción de los textos del servidor.
//
// Cómo se usa (formato de los catálogos en nucleo.ts):
//   t('Faltan {n} piezas', { n })                       texto para una persona
//   tn(n, 'Hay {n} pedido', 'Hay {n} pedidos')          con plural
//   m('Recepción')                                      marca un texto de una constante; se traduce al responder con t(x)
//
// La regla que cuida la base de datos: LO QUE SE GUARDA VA EN ESPAÑOL, lo pida
// quien lo pida. Por eso hay dos modos:
//   - directo (consultas y rutas HTTP): t() regresa el texto ya traducido.
//   - guardando (dentro de un comando del bus): t() regresa el español, que es
//     lo que llega a la bitácora, la auditoría y los eventos, y recuerda su
//     traducción. Al salir del comando, guardandoEnEspanol() cambia esos
//     mismos textos en la respuesta o en el error.
// El worker, los scripts y las pruebas corren sin petición: siempre español.
import { AsyncLocalStorage } from 'node:async_hooks';
import { z } from 'zod';
import { IDIOMA_BASE, buscar, buscarPlural, idiomaValido, ponerVariables, traducirFrase, type Idioma, type Variables } from './nucleo.js';

export { IDIOMAS, IDIOMA_BASE, idiomaValido, type Idioma } from './nucleo.js';

interface EstadoIdioma {
  idioma: Idioma;
  /** Dentro de un comando: español ya armado → el mismo texto en el idioma de la petición. */
  recuerdo: Map<string, string> | null;
}
const peticion = new AsyncLocalStorage<EstadoIdioma>();

/** Idioma de la petición en curso (español si no hay petición). */
export const idiomaActual = (): Idioma => peticion.getStore()?.idioma ?? IDIOMA_BASE;
/** El idioma como lo entiende Intl (fechas y números). */
export const locale = (): string => (idiomaActual() === 'pseudo' ? IDIOMA_BASE : idiomaActual());

/** Corre fn con ese idioma, traduciendo directo. */
export const conIdioma = <T>(idioma: Idioma, fn: () => T): T => peticion.run({ idioma, recuerdo: null }, fn);

/**
 * Idioma de una petición HTTP, en este orden:
 *   1. el encabezado Accept-Language que mandan la web y la terminal (ya con
 *      el idioma de la persona);
 *   2. el idioma guardado en la cuenta de quien entró (modules/idioma.ts);
 *   3. la cookie "idioma" (descargas por enlace, antes de entrar);
 *   4. el idioma por defecto de la plataforma (ajuste ui.language);
 *   5. el de la instalación (IDIOMA_POR_DEFECTO) o español.
 * El encabezado solo cuenta si trae UN idioma: la lista que manda sola el
 * navegador ("en-US,en;q=0.9") no es una elección de la persona. Antes de
 * saber quién entra solo hay encabezado, cookie e instalación.
 */
export function idiomaDePeticion(
  encabezado: string | undefined,
  cookie: string | undefined,
  cuenta: { usuario?: string | null; plataforma?: string | null } = {},
): Idioma {
  return idiomaValido(encabezado) ?? idiomaValido(cuenta.usuario) ?? idiomaValido(cookie) ?? idiomaValido(cuenta.plataforma) ?? idiomaInstalacion();
}

/** ¿El encabezado ya trae una elección? (entonces no hace falta leer la cuenta ni la plataforma) */
export const encabezadoEligeIdioma = (encabezado: string | undefined): boolean => idiomaValido(encabezado) !== null;

/** Idioma de la instalación (IDIOMA_POR_DEFECTO) o español. */
export const idiomaInstalacion = (): Idioma => idiomaValido(process.env.IDIOMA_POR_DEFECTO) ?? IDIOMA_BASE;

/**
 * Texto fijo de una etiqueta ZPL. La lee quien está en el piso o el
 * transportista, no solo quien la pidió, y la orden de impresión se guarda en
 * la base: por eso sale siempre en el idioma de la instalación, no en el de la
 * petición. La letra de fábrica de las impresoras Zebra (^A0) no trae chino ni
 * japonés (saldría en blanco o con cuadros), así que en esas instalaciones el
 * texto fijo va en inglés, o en español si no hay catálogo en inglés.
 */
export function textoEtiqueta(fn: () => string): string {
  const idioma = idiomaInstalacion();
  return conIdioma(idioma === 'ja' || idioma === 'zh-CN' ? 'en' : idioma, fn);
}

/** Marca un texto de una constante para que el extractor lo vea. No traduce. */
export function m<T extends string>(texto: T, _contexto?: string): T {
  return texto;
}

/** Entrega el texto según el modo (ver arriba). arma(true) = traducido, arma(false) = español. */
function entregar(arma: (traducido: boolean, estado: EstadoIdioma | null) => string): string {
  const e = peticion.getStore();
  if (!e || e.idioma === IDIOMA_BASE) return arma(false, null);
  if (!e.recuerdo) return arma(true, e);
  const espanol = arma(false, null);
  const otro = arma(true, e);
  if (otro !== espanol) e.recuerdo.set(espanol, otro);
  return espanol;
}

/**
 * Cambia por su traducción lo que t() recordó en este comando: el texto
 * completo o, si se juntaron varias frases (una lista con join, un aviso
 * pegado al final), cada frase dentro del texto. Las frases cortas solo se
 * cambian completas, para no tocar datos que las contengan.
 */
function cambiarRecordado(recuerdo: Map<string, string>, texto: string): string {
  const completo = recuerdo.get(texto);
  if (completo !== undefined) return completo;
  let out = texto;
  for (const [espanol, otro] of [...recuerdo].sort((a, b) => b[0].length - a[0].length)) {
    if (espanol.length < 12) break;
    if (out.includes(espanol)) out = out.replaceAll(espanol, () => otro);
  }
  return out;
}

/** Dentro de un comando las variables que son textos llegan en español: aquí se cambian por su traducción. */
function variablesDe(e: EstadoIdioma | null, vars?: Variables): Variables | undefined {
  if (!vars || !e?.recuerdo?.size) return vars;
  return Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, typeof v === 'string' ? cambiarRecordado(e.recuerdo!, v) : v]));
}

/** Traduce un texto. La clave es el texto en español, con {variables}. */
export function t(texto: string, vars?: Variables, contexto?: string): string {
  return entregar((traducido, e) => ponerVariables((traducido && buscar(e!.idioma, texto, contexto)) || texto, variablesDe(e, vars)));
}

/** Igual que t, pero escoge singular o plural según n (y pone {n}). */
export function tn(n: number, uno: string, muchos: string, vars?: Variables): string {
  return entregar((traducido, e) => ponerVariables((traducido && buscarPlural(e!.idioma, n, uno, muchos)) || (n === 1 ? uno : muchos), { n, ...variablesDe(e, vars) }));
}

/** Etiqueta marcada con m() dentro de una frase: en minúscula ("artículo"), salvo en alemán, donde los sustantivos van con mayúscula. */
export function minuscula(etiqueta: string): string {
  return entregar((traducido, e) => {
    const texto = (traducido && buscar(e!.idioma, etiqueta)) || etiqueta;
    return e?.idioma === 'de' ? texto : texto.toLowerCase();
  });
}

/** Para mostrar un texto que el sistema guardó en español (motivos de aprobación, avisos, errores de importación…). */
export function tGuardado<T extends string | null | undefined>(texto: T): T {
  if (!texto || idiomaActual() === IDIOMA_BASE) return texto;
  return entregar((traducido, e) => (traducido ? traducirFrase(e!.idioma, texto) : texto)) as T;
}

/**
 * Copia de un catálogo (procesos, flujos, ajustes…) con esos campos
 * traducidos, a cualquier profundidad. Dentro de un comando regresa el mismo
 * catálogo en español: ahí se usa para decidir o guardar, no para mostrar.
 */
export function traducirCampos<T>(valor: T, campos: readonly string[]): T {
  const e = peticion.getStore();
  if (!e || e.idioma === IDIOMA_BASE || e.recuerdo) return valor;
  const ver = (x: unknown): unknown => {
    if (Array.isArray(x)) return x.map(ver);
    if (!esObjeto(x)) return x;
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === 'string' && campos.includes(k) ? t(v) : ver(v)]));
  };
  return ver(valor) as T;
}

const esObjeto = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && Object.getPrototypeOf(x) === Object.prototype;

/**
 * Corre fn guardando en español y traduce lo que responde o el error que
 * lanza. Lo usan el bus y lo que escribe en la base fuera de él. Si ya se está
 * guardando (un comando dentro de otro), no hace nada: traduce el de afuera.
 */
export async function guardandoEnEspanol<T>(fn: () => Promise<T>): Promise<T> {
  const e = peticion.getStore();
  if (!e || e.idioma === IDIOMA_BASE || e.recuerdo) return fn();
  const recuerdo = new Map<string, string>();
  const ver = (x: unknown): unknown => {
    if (typeof x === 'string') return cambiarRecordado(recuerdo, x);
    if (Array.isArray(x)) return x.map(ver);
    return esObjeto(x) ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, ver(v)])) : x;
  };
  try {
    return ver(await peticion.run({ idioma: e.idioma, recuerdo }, fn)) as T;
  } catch (err) {
    // Se cambia el mismo error (no uno nuevo) para que el rastreo lo siga reconociendo.
    if (err instanceof Error) {
      err.message = ver(err.message) as string;
      const conDetalle = err as { details?: unknown };
      if (conDetalle.details) conDetalle.details = ver(conDetalle.details);
    }
    throw err;
  }
}

// ---------------------------------------------------------------------
// Mensajes de validación (zod trae los suyos en cada idioma)
// ---------------------------------------------------------------------
const ZOD = { es: z.locales.es, en: z.locales.en, zh: z.locales.zhCN, ja: z.locales.ja, pt: z.locales.pt, de: z.locales.de };
const localeZod = (idioma: Idioma) => (ZOD[idioma.slice(0, 2) as keyof typeof ZOD] ?? ZOD.es)().localeError;

/**
 * Mensajes de los problemas que encontró zod. Llegan en español (es la
 * configuración global, core/bus.ts); para otro idioma se vuelve a revisar el mismo
 * dato con los mensajes de ese idioma. Los mensajes propios del esquema
 * (marcados con m) se buscan en el catálogo.
 */
export function mensajesZod(schema: { safeParse?: unknown }, dato: unknown, issues: readonly { message: string }[]): string[] {
  const enEspanol = issues.map((i) => i.message);
  if (idiomaActual() === IDIOMA_BASE || typeof schema.safeParse !== 'function') return enEspanol;
  const otra = (schema as z.ZodType).safeParse(dato, { error: localeZod(idiomaActual()) });
  return enEspanol.map((texto, i) => {
    const suyo = otra.error?.issues.length === issues.length ? otra.error.issues[i]!.message : texto;
    return entregar((traducido, e) => (!traducido ? texto : suyo !== texto ? suyo : (e!.recuerdo?.get(texto) ?? traducirFrase(e!.idioma, texto))));
  });
}
