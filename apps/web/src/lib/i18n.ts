// Idioma de la app web: cuál está elegido, sus catálogos y cómo se avisa a
// React cuando cambia. Los textos viven en src/idiomas/<idioma>.json (clave en
// español → traducción) y las reglas del traductor en i18n-nucleo.ts.
// Cómo agregar o traducir textos: scripts/idiomas/README.md.
import { useSyncExternalStore } from 'react';
import { CADENA, IDIOMA_BASE, crearTraductor, idiomaValido, type Catalogo, type Idioma, type Variables } from './i18n-nucleo';

export { IDIOMAS, m, marcas, type Idioma, type Variables } from './i18n-nucleo';

const COOKIE = 'idioma';
// Lo que la persona eligió en la pantalla de entrada, para guardarlo en su cuenta al entrar.
const ELEGIDO_EN_ENTRADA = 'idioma-entrada';
// Idioma de la instalación (VITE_IDIOMA, viene en <html lang>). Lo lee
// prepararIdioma(), antes de que activar() cambie <html lang>.
let instalacion: Idioma | null = null;
// sessionStorage de esta pestaña (las pruebas sin navegador no lo tienen).
const pestana = (): Storage | undefined => globalThis.sessionStorage;

/** Lo que dice el servidor del idioma de la cuenta (view.me → idioma; modules/idioma.ts del servidor). */
export interface IdiomaDeCuenta {
  usuario: string | null;
  plataforma: string | null;
  bloqueado: boolean;
}
// null = nadie ha entrado (pantalla de entrada).
let cuenta: IdiomaDeCuenta | null = null;
// Cómo guardar el idioma en la cuenta (lo pone lib/session.tsx; así este archivo no depende de api.ts).
let guardarEnCuenta: ((idioma: Idioma) => Promise<unknown>) | null = null;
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
 * Se llama una vez antes de pintar la app, cuando aún no se sabe quién entra.
 * Orden: lo que se eligió en este navegador (cookie), el idioma de la
 * instalación (viene en <html lang>, ver VITE_IDIOMA en vite.config.ts) y
 * español de México. No se adivina con el idioma del navegador. Al entrar,
 * aplicarIdiomaDeCuenta() lo cambia por el de la cuenta.
 */
export function prepararIdioma() {
  instalacion = idiomaValido(document.documentElement.lang);
  return activar(elegido() ?? instalacion ?? IDIOMA_BASE);
}

/** lib/session.tsx dice cómo guardar el idioma en la cuenta (comando me.set_language). */
export function registrarGuardadoDeIdioma(fn: (idioma: Idioma) => Promise<unknown>) {
  guardarEnCuenta = fn;
}

/**
 * Se llama cada vez que se lee view.me (o con null al salir). Orden al entrar:
 *   1. lo que la persona eligió en la pantalla de entrada justo antes de entrar
 *      (se guarda en su cuenta), salvo que administración le haya fijado uno;
 *   2. el idioma de su cuenta;
 *   3. el idioma por defecto de la plataforma (Ajustes → Idioma);
 *   4. el de la instalación y luego español de México.
 * Así, en una pistola compartida cada quien ve el suyo y no hereda el del anterior.
 */
export async function aplicarIdiomaDeCuenta(c: IdiomaDeCuenta | null) {
  cuenta = c;
  if (!c) {
    // Salió: la pantalla de entrada vuelve a lo que se eligió en este navegador.
    const antes = elegido() ?? instalacion ?? IDIOMA_BASE;
    return antes === idioma ? subs.forEach((s) => s()) : activar(antes);
  }
  const deEntrada = idiomaValido(pestana()?.getItem(ELEGIDO_EN_ENTRADA));
  pestana()?.removeItem(ELEGIDO_EN_ENTRADA);
  if (deEntrada && deEntrada !== 'pseudo' && !c.bloqueado && deEntrada !== c.usuario) {
    // Si no se puede guardar (sin red), igual se usa en esta sesión.
    await guardarEnCuenta?.(deEntrada).then(() => (c.usuario = deEntrada)).catch(() => undefined);
    return activar(deEntrada);
  }
  const nuevo = idiomaValido(c.usuario) ?? idiomaValido(c.plataforma) ?? instalacion ?? IDIOMA_BASE;
  // Si ya está en el modo de prueba y nada lo fija, se respeta (solo en desarrollo).
  if (idioma === 'pseudo' && !c.usuario) return subs.forEach((s) => s());
  return nuevo === idioma ? subs.forEach((s) => s()) : activar(nuevo);
}

/** ¿Administración fijó el idioma de quien entró? (entonces el selector no lo cambia) */
export const idiomaBloqueado = () => !!cuenta?.bloqueado;

/** Hook: true si administración fijó el idioma de quien entró. */
export function useIdiomaBloqueado(): boolean {
  return useSyncExternalStore((cb) => {
    subs.add(cb);
    return () => {
      subs.delete(cb);
    };
  }, idiomaBloqueado);
}

/**
 * Cambia el idioma. Siempre lo recuerda un año en este navegador (es el que
 * sale en la pantalla de entrada). Si alguien entró, también se guarda en su
 * cuenta para que lo siga a cualquier equipo; si aún no entra, se guarda en
 * su cuenta al entrar.
 */
export async function setLang(nuevo: Idioma) {
  if (cuenta?.bloqueado) return;
  document.cookie = `${COOKIE}=${nuevo}; path=/; max-age=31536000; samesite=lax`;
  localStorage.removeItem('lang');
  if (!cuenta) pestana()?.setItem(ELEGIDO_EN_ENTRADA, nuevo);
  else if (nuevo !== 'pseudo' && guardarEnCuenta) {
    const c = cuenta;
    await guardarEnCuenta(nuevo).then(() => (c.usuario = nuevo)).catch(() => undefined);
  }
  return activar(nuevo);
}

/** Hook para que los componentes se redibujen al cambiar de idioma (o al entrar y salir). */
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
