// Temas listos para usar. Cada uno se puede ajustar color por color en
// Personalizar → Apariencia; al cambiar algo, el tema pasa a "personalizado".
// Para agregar un tema: copia uno, cambia los colores y agrégalo a THEMES
// (y al enum `preset` de apps/server/src/modules/ui.ts).
import type { PaqueteTema } from './themePackage';
import { m } from './i18n';

export type FontChoice = 'sistema' | 'humanista' | 'geometrica' | 'condensada' | 'serif';

export interface Theme {
  preset: string; brandName: string;
  primary: string; accent: string; background: string; surface: string; text: string; nav: string;
  font: FontChoice; radius: number; density: 'comfortable' | 'compact'; fontScale: number; logo?: string;
}

const base = { brandName: 'almacen-abierto', font: 'sistema' as FontChoice, radius: 10, density: 'comfortable' as const, fontScale: 1 };

export const THEMES: Record<string, { label: string; description: string; theme: Theme }> = {
  grafito: {
    label: m('Grafito'), description: m('Azul acero con acento naranja de seguridad. El de siempre.'),
    theme: { ...base, preset: 'grafito', primary: '#1f3a4d', accent: '#e07a2e', background: '#f3f4f1', surface: '#ffffff', text: '#17202a', nav: '#14232e' },
  },
  bosque: {
    label: m('Bosque'), description: m('Verde profundo y ocre. Sereno para turnos largos.'),
    theme: { ...base, preset: 'bosque', primary: '#24513f', accent: '#b8862b', background: '#f2f4ef', surface: '#ffffff', text: '#1b2620', nav: '#17332a', font: 'humanista' },
  },
  oceano: {
    label: m('Océano'), description: m('Azul marino con turquesa. Limpio y corporativo.'),
    theme: { ...base, preset: 'oceano', primary: '#1b4f8a', accent: '#0f8b8d', background: '#f1f5f9', surface: '#ffffff', text: '#0f1c2b', nav: '#0f2742', font: 'geometrica', radius: 12 },
  },
  arena: {
    label: m('Arena'), description: m('Tierra cálida y azul petróleo. Ideal para tiendas y farmacias.'),
    theme: { ...base, preset: 'arena', primary: '#6b4a24', accent: '#2c6e86', background: '#f7f2ea', surface: '#fffdf8', text: '#2a2118', nav: '#3d2a15', font: 'serif', radius: 6 },
  },
  noche: {
    label: m('Noche'), description: m('Oscuro de alto contraste para turnos nocturnos y pantallas de andén.'),
    theme: { ...base, preset: 'noche', primary: '#3b6f96', accent: '#f2a65a', background: '#0f1419', surface: '#182129', text: '#e6edf3', nav: '#0a0e12', font: 'condensada' },
  },
  // Temas por nicho (los usan las demos de `pnpm seed:nicho` y los manuales de cada nicho).
  // Las marcas son ficticias; no se parecen a ninguna marca real.
  botica: {
    label: m('Botica'), description: m('Verde farmacia con acento terracota. Para farmacias y dispositivos médicos ("Botica Alameda").'),
    theme: { ...base, preset: 'botica', brandName: 'Botica Alameda', primary: '#0f5c4d', accent: '#c2410c', background: '#f3f7f6', surface: '#ffffff', text: '#10201c', nav: '#0b3d34', font: 'humanista', radius: 8 },
  },
  glaciar: {
    label: m('Glaciar'), description: m('Azul hielo y cian. Para cadena fría: refrigerados y congelados ("Frigorífico Cumbre Fría").'),
    theme: { ...base, preset: 'glaciar', brandName: 'Cumbre Fría', primary: '#155e8a', accent: '#0e7490', background: '#eef5fa', surface: '#ffffff', text: '#0c1d2b', nav: '#0b2a40', font: 'geometrica', radius: 12 },
  },
  pasarela: {
    label: m('Pasarela'), description: m('Ciruela y coral sobre marfil. Para moda, calzado y e-commerce ("Paso Firme").'),
    theme: { ...base, preset: 'pasarela', brandName: 'Paso Firme', primary: '#6d2851', accent: '#d9485f', background: '#faf6f3', surface: '#ffffff', text: '#24141d', nav: '#3f1430', font: 'geometrica', radius: 14 },
  },
  taller: {
    label: m('Taller'), description: m('Gris acero y amarillo de seguridad. Para refacciones y mostradores ("Refaccionaria El Pistón").'),
    theme: { ...base, preset: 'taller', brandName: 'El Pistón', primary: '#334155', accent: '#ca8a04', background: '#f1f2f4', surface: '#ffffff', text: '#111827', nav: '#1f2937', font: 'condensada', radius: 4, density: 'compact' },
  },
  obra: {
    label: m('Obra'), description: m('Concreto y naranja de obra. Para materiales de construcción ("Materiales La Cimbra").'),
    theme: { ...base, preset: 'obra', brandName: 'La Cimbra', primary: '#7c2d12', accent: '#ea580c', background: '#f5f3f0', surface: '#ffffff', text: '#1c1917', nav: '#292524', font: 'condensada', radius: 2 },
  },
  mercado: {
    label: m('Mercado'), description: m('Verde hoja y amarillo maíz. Para abarrotes, tiendas y consumo masivo ("Abarrotes La Milpa").'),
    theme: { ...base, preset: 'mercado', brandName: 'La Milpa', primary: '#3f6212', accent: '#b45309', background: '#f7f7ef', surface: '#ffffff', text: '#1a2010', nav: '#26330f', font: 'humanista', radius: 10 },
  },
};

export const DEFAULT_THEME = THEMES.grafito!.theme;

export const FONTS: Record<FontChoice, { label: string; stack: string }> = {
  sistema: { label: m('Sistema (la del dispositivo)'), stack: "system-ui, -apple-system, 'Segoe UI', Roboto, Ubuntu, sans-serif" },
  humanista: { label: m('Humanista'), stack: "'Seravek', 'Gill Sans Nova', 'Calibri', 'Source Sans 3', 'Noto Sans', sans-serif" },
  geometrica: { label: m('Geométrica'), stack: "'Avenir Next', 'Avenir', 'Montserrat', 'Century Gothic', 'Futura', system-ui, sans-serif" },
  condensada: { label: m('Condensada (lectura rápida en RF)'), stack: "'Roboto Condensed', 'Arial Narrow', 'Helvetica Neue', 'Ubuntu Condensed', sans-serif-condensed, system-ui, sans-serif" },
  serif: { label: m('Con remates'), stack: "'Iowan Old Style', 'Palatino Linotype', 'Book Antiqua', Georgia, serif" },
};

/** Completa un tema parcial (por ejemplo, guardado con una versión anterior). */
export function fullTheme(tema: Partial<Theme>): Theme {
  const preset = THEMES[tema.preset ?? ''] ?? THEMES.grafito!;
  return { ...preset.theme, ...Object.fromEntries(Object.entries(tema).filter(([, v]) => v !== undefined && v !== null)) } as Theme;
}

/** Convierte un tema del editor en un paquete de tema (para descargarlo y dárselo a alguien o a una IA). */
export function packageFromTheme(tema: Theme, nombre: string): PaqueteTema {
  const { primary, accent, background, surface, text, nav, brandName, font, radius, density, fontScale } = tema;
  return { formato: 1, nombre, tema: { primary, accent, background, surface, text, nav, brandName, font, radius, density, fontScale } };
}
