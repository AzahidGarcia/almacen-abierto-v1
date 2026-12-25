// Traductor: la parte pura (sin React, sin navegador y sin importar nada).
// La usan la app web (lib/i18n.ts) y el modo terminal (apps/terminal/src/textos.ts).
//
// La clave de cada texto es el propio texto en español. Si falta la
// traducción sale el español: nunca se rompe ni aparece una clave rara.
//   t('Guardar cambios')
//   t('Faltan {n} piezas', { n })
//   t('Abierto', undefined, 'estado del recibo')        clave: "Abierto||estado del recibo"
//   tn(n, 'Hay {n} pedido', 'Hay {n} pedidos')          clave: "Hay {n} pedido|Hay {n} pedidos"

/** Idiomas del selector, cada uno con su nombre en su propio idioma. */
export const IDIOMAS = [
  { codigo: 'es-MX', nombre: 'Español (México)' },
  { codigo: 'es-419', nombre: 'Español (Latinoamérica)' },
  { codigo: 'en', nombre: 'English' },
  { codigo: 'en-GB', nombre: 'English (UK)' },
  { codigo: 'zh-CN', nombre: '简体中文' },
  { codigo: 'ja', nombre: '日本語' },
  { codigo: 'pt-BR', nombre: 'Português (Brasil)' },
  { codigo: 'pt-PT', nombre: 'Português (Portugal)' },
  { codigo: 'de', nombre: 'Deutsch' },
] as const;
/** "pseudo" es el modo de prueba: alarga los textos y les pone acentos. */
export type Idioma = (typeof IDIOMAS)[number]['codigo'] | 'pseudo';
export const IDIOMA_BASE: Idioma = 'es-MX';

/** Catálogos que se consultan, en orden, antes de caer al español. */
export const CADENA: Record<Idioma, string[]> = {
  'es-MX': [], pseudo: [],
  'es-419': ['es-419'],
  en: ['en'], 'en-GB': ['en-GB', 'en'],
  'zh-CN': ['zh-CN'], ja: ['ja'], de: ['de'],
  'pt-BR': ['pt-BR'], 'pt-PT': ['pt-PT', 'pt-BR'],
};

export type Catalogo = Record<string, string | Record<string, string>>;
export type Valor = string | number | boolean | null | undefined;
export type Variables = Record<string, Valor>;

/** Convierte lo que venga (cookie, variable de entorno, <html lang>) en un idioma conocido, o null. */
export function idiomaValido(s: string | null | undefined): Idioma | null {
  const x = (s ?? '').trim().replace('_', '-').toLowerCase();
  if (!x) return null;
  if (x === 'pseudo') return 'pseudo';
  const exacto = IDIOMAS.find((i) => i.codigo.toLowerCase() === x);
  if (exacto) return exacto.codigo;
  // Solo la lengua, sin región ("es", "pt", "zh").
  return ({ es: 'es-MX', pt: 'pt-BR', zh: 'zh-CN' } as Record<string, Idioma>)[x] ?? null;
}

/** Marca un texto de una constante para que el extractor lo vea. No traduce: se traduce al pintar con t(). */
export function m<T extends string>(texto: T, _contexto?: string): T {
  return texto;
}

/** Cambia {variables} por su valor. Lo vacío (null, undefined, true, false) no pinta nada, igual que en React. */
export function ponerVariables(texto: string, vars?: Variables): string {
  if (!vars) return texto;
  return texto.replace(/\{(\w+)\}/g, (todo, nombre: string) => {
    if (!(nombre in vars)) return todo;
    const v = vars[nombre];
    return v === null || v === undefined || typeof v === 'boolean' ? '' : String(v);
  });
}

const ACENTOS: Record<string, string> = { a: 'à', e: 'ë', i: 'ï', o: 'ö', u: 'ù', A: 'Å', E: 'Ë', I: 'Ï', O: 'Ö', U: 'Û', n: 'ñ', c: 'ç' };
/** Texto de prueba: con acentos raros y 35 % más largo. Respeta {variables} y marcas <1>. */
export function pseudo(texto: string): string {
  const cambiado = texto.split(/(\{\w+\}|<\/?\d+\/?>)/).map((p, i) => (i % 2 ? p : p.replace(/[aeiouAEIOUnc]/g, (c) => ACENTOS[c] ?? c))).join('');
  return `[${cambiado}${'~'.repeat(Math.ceil(texto.length * 0.35))}]`;
}

export interface Traductor {
  t(texto: string, vars?: Variables, contexto?: string): string;
  tn(n: number, uno: string, muchos: string, vars?: Variables): string;
}

/** Arma t y tn para un idioma con sus catálogos ya cargados (en el orden de CADENA). */
export function crearTraductor(idioma: Idioma, catalogos: Catalogo[]): Traductor {
  const reglas = new Map<string, Intl.PluralRules>();
  const plural = (lengua: string, n: number) => {
    if (!reglas.has(lengua)) reglas.set(lengua, new Intl.PluralRules(lengua));
    return reglas.get(lengua)!.select(n);
  };
  return {
    t(texto, vars, contexto) {
      const clave = contexto ? `${texto}||${contexto}` : texto;
      let out = texto;
      for (const c of catalogos) {
        const v = Object.hasOwn(c, clave) ? c[clave] : undefined;
        if (typeof v === 'string' && v) {
          out = v;
          break;
        }
      }
      return ponerVariables(idioma === 'pseudo' ? pseudo(out) : out, vars);
    },
    tn(n, uno, muchos, vars) {
      const clave = `${uno}|${muchos}`;
      let out = n === 1 ? uno : muchos;
      for (const c of catalogos) {
        const v = Object.hasOwn(c, clave) ? c[clave] : undefined;
        if (v && typeof v === 'object') {
          const forma = v[plural(idioma, n)] || v.other;
          if (forma) {
            out = forma;
            break;
          }
        }
      }
      return ponerVariables(idioma === 'pseudo' ? pseudo(out) : out, { n, ...vars });
    },
  };
}

/** Marca una lista de textos que comparten contexto (nombres de columnas, estados). Igual que m(), no traduce. */
export function marcas(textos: readonly string[], _contexto?: string): readonly string[] {
  return textos;
}

const patrones = new Map<string, { re: RegExp; nombres: string[] }>();
function patronDe(plantilla: string) {
  let p = patrones.get(plantilla);
  if (!p) {
    const nombres: string[] = [];
    const re = plantilla.split(/\{(\w+)\}/).map((x, i) => {
      if (i % 2) {
        nombres.push(x);
        return '([\\s\\S]+?)';
      }
      return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }).join('');
    p = { re: new RegExp(`^${re}$`), nombres };
    patrones.set(plantilla, p);
  }
  return p;
}

/**
 * Traduce un texto que ya viene armado en español ("Falta x en y") buscando de
 * qué plantilla salió. Es para los archivos que deben ser copia exacta de los
 * del servidor (rf/engine.ts y lib/themePackage.ts) y por eso no pueden llamar
 * al traductor. Si ninguna plantilla coincide, se deja el texto como está.
 */
export function traduceArmado(t: Traductor['t'], texto: string, plantillas: readonly string[]): string {
  for (const plantilla of plantillas) {
    const { re, nombres } = patronDe(plantilla);
    const hallado = re.exec(texto);
    // Lo que va adentro puede ser otra frase conocida ("los enlaces sobre el fondo").
    if (hallado) return t(plantilla, Object.fromEntries(nombres.map((n, i) => [n, t(hallado[i + 1]!)])));
  }
  return texto;
}
