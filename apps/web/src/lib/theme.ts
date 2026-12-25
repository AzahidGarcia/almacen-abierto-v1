// Aplica el tema como variables CSS. Todo el estilo (styles.css) sale de estas
// variables, así que cambiar un color aquí cambia la app entera al instante.
//
// Encima del tema puede ir un "paquete de tema" (variables y CSS acotado, ver
// lib/themePackage.ts y docs/manuales/temas.md):
// - el de la organización (ajuste ui.theme_package, llega con view.theme), o
// - uno de prueba guardado solo en este dispositivo (Apariencia → "Probar aquí").
// Con alto contraste (Mi perfil → Accesibilidad) el paquete no se aplica: la
// preferencia de accesibilidad de la persona siempre gana sobre la marca.
import { contrast, readableOn } from './color';
import { getA11y, onA11yChange } from './a11y';
import { FONTS, fullTheme, type FontChoice, type Theme } from './themes';
import { validarPaqueteTema, type PaqueteTema } from './themePackage';
export type { Theme } from './themes';
export { packageFromTheme } from './themes';

/** Mezcla dos colores #rrggbb. peso = cuánto de `b` (0 a 1). */
export function mix(a: string, b: string, peso: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (n: number, s: number) => (n >> s) & 255;
  const out = [16, 8, 0].map((s) => Math.round(ch(pa, s) * (1 - peso) + ch(pb, s) * peso));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Paletas de alto contraste (Mi perfil → Accesibilidad). Reemplazan los
 * colores del tema, pero conservan letra, redondeo, logo y nombre.
 * Ambas pasan 7:1 (WCAG AAA) en texto normal.
 */
const HIGH_CONTRAST = {
  alto: { primary: '#000000', accent: '#0040c0', background: '#ffffff', surface: '#ffffff', text: '#000000', nav: '#000000' },
  'alto-oscuro': { primary: '#ffff00', accent: '#00e5ff', background: '#000000', surface: '#000000', text: '#ffffff', nav: '#000000' },
} as const;

/**
 * Color del texto secundario: se aclara el texto hacia el fondo, pero sin
 * bajar de 4.5:1 contra el fondo, las tarjetas y los fondos suaves (WCAG 1.4.3). Antes era una
 * mezcla fija que en algunos temas quedaba en 3.9:1.
 */
function readableMuted(text: string, background: string, surface: string, soft: string): string {
  for (let peso = 0.42; peso > 0; peso -= 0.04) {
    const m = mix(text, background, peso);
    if ([background, surface, soft].every((fondo) => contrast(m, fondo) >= 4.6)) return m;
  }
  return text;
}

// Último tema aplicado: al cambiar el contraste se vuelve a pintar con él.
let lastTheme: Partial<Theme> = {};

// ---------------------------------------------------------------- paquetes de tema

/** Dónde se guarda el paquete de prueba de este dispositivo. */
const PRUEBA = 'tema-prueba';
/** Paquete de la organización o del almacén (llega con view.theme). */
let paqueteOrg: PaqueteTema | null = null;
/** Variables que puso el paquete, para quitarlas al cambiar de paquete. */
let variablesPuestas: string[] = [];

/** Cambia el paquete de la organización (lo llama la sesión al leer view.theme). */
export function setThemePackage(p: PaqueteTema | null | undefined) {
  paqueteOrg = p ?? null;
  applyTheme(lastTheme);
}

/** Paquete de prueba de este dispositivo, si hay y si pasa la revisión. */
export function trialPackage(): PaqueteTema | null {
  try {
    const crudo = localStorage.getItem(PRUEBA);
    if (!crudo) return null;
    const r = validarPaqueteTema(JSON.parse(crudo), { base: fullTheme(lastTheme) });
    return r.ok ? r.paquete! : null;
  } catch {
    return null;
  }
}

/** Prueba un paquete solo en este dispositivo (null lo quita). Nadie más lo ve. */
export function setTrialPackage(p: PaqueteTema | null) {
  if (p) localStorage.setItem(PRUEBA, JSON.stringify(p));
  else localStorage.removeItem(PRUEBA);
  applyTheme(lastTheme);
  window.dispatchEvent(new Event('tema-prueba'));
}

/** El paquete que se ve ahora: el de prueba gana al de la organización. */
export function activePackage(): { paquete: PaqueteTema; deEstePrueba: boolean } | null {
  const prueba = trialPackage();
  if (prueba) return { paquete: prueba, deEstePrueba: true };
  return paqueteOrg ? { paquete: paqueteOrg, deEstePrueba: false } : null;
}

/** Quita las variables y el CSS del paquete anterior. */
function quitarPaquete() {
  const root = document.documentElement.style;
  for (const k of variablesPuestas) root.removeProperty(k);
  variablesPuestas = [];
  document.getElementById('tema-paquete')?.remove();
}

/** Pone las variables y el CSS de un paquete ya revisado. */
function ponerPaquete(p: PaqueteTema) {
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(p.variables ?? {})) {
    root.setProperty(k, v);
    variablesPuestas.push(k);
  }
  if (p.css) {
    // textContent (no innerHTML): el CSS se trata como texto y no puede meter etiquetas.
    // Va al final de <head> para ganarle a styles.css con la misma especificidad.
    const style = document.createElement('style');
    style.id = 'tema-paquete';
    style.dataset.nombre = p.nombre;
    style.textContent = p.css;
    document.head.appendChild(style);
  }
}

/**
 * Aplica el tema. `highContrast` se dejó por compatibilidad: si no se pasa,
 * manda la preferencia de contraste de la persona (lib/a11y.ts).
 */
export function applyTheme(partial: Partial<Theme>, highContrast?: boolean) {
  lastTheme = partial;
  quitarPaquete();
  // Un paquete de prueba con colores o letra manda sobre el tema guardado (solo en este dispositivo).
  const prueba = trialPackage();
  const tema = fullTheme({ ...partial, ...(prueba?.tema as Partial<Theme> & { font?: FontChoice } | undefined) });
  const root = document.documentElement.style;
  const set = (k: string, v: string) => root.setProperty(k, v);
  const pref = getA11y().contrast;
  const mode = highContrast === undefined ? pref : highContrast ? (pref === 'alto-oscuro' ? 'alto-oscuro' : 'alto') : 'normal';
  const c = mode === 'normal' ? tema : { ...tema, ...HIGH_CONTRAST[mode] };
  const hc = mode !== 'normal';
  set('--primary', c.primary);
  set('--on-primary', readableOn(c.primary));
  set('--accent', c.accent);
  set('--on-accent', readableOn(c.accent));
  set('--bg', c.background);
  set('--surface', c.surface);
  set('--text', c.text);
  set('--nav', c.nav);
  set('--on-nav', readableOn(c.nav));
  // Tonos derivados: bordes, texto secundario y fondos suaves salen de los colores base.
  set('--muted', hc ? c.text : readableMuted(c.text, c.background, c.surface, mix(c.primary, c.surface, 0.9)));
  set('--border', hc ? c.text : mix(c.text, c.background, 0.84));
  set('--soft', mix(c.primary, c.surface, 0.9));
  set('--accent-soft', mix(c.accent, c.surface, 0.86));
  set('--radius', `${tema.radius}px`);
  set('--pad', tema.density === 'compact' ? '7px' : '11px');
  set('--font-scale', String(tema.fontScale));
  set('--font', FONTS[tema.font]?.stack ?? FONTS.sistema.stack);
  document.documentElement.dataset.dark = String(readableOn(c.background) === '#ffffff');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', c.nav);
  document.title = tema.brandName || 'almacen-abierto';
  // Variables y CSS del paquete, encima de todo lo anterior (nunca con alto contraste).
  const paquete = prueba ?? paqueteOrg;
  if (paquete && !hc) ponerPaquete(paquete);
  document.documentElement.dataset.temaPaquete = paquete && !hc ? paquete.nombre : '';
}

// Al cambiar el contraste en Mi perfil, se vuelve a pintar con el último tema.
onA11yChange(() => applyTheme(lastTheme));
