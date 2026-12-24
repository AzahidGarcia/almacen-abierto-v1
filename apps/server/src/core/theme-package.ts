// Paquetes de tema: cambiar la apariencia sin tocar el código de la app.
//
// ESTE ARCHIVO ESTÁ COPIADO TAL CUAL en dos lugares:
//   apps/server/src/core/theme-package.ts  (guarda el paquete y `pnpm tema:validar`)
//   apps/web/src/lib/themePackage.ts       (lo revisa en vivo y lo aplica)
// La prueba apps/server/test/temas.test.ts revisa que sean idénticos. Si
// cambias uno, copia el otro. No importa nada para poder copiarse sin cambios.
//
// Un paquete es un JSON con esta forma (ver docs/temas/ y docs/manuales/temas.md):
//   {
//     "formato": 1,
//     "nombre": "Mi tema",
//     "descripcion": "opcional",
//     "tema": { "primary": "#...", "accent": "#...", "background": "#...", "surface": "#...",
//               "text": "#...", "nav": "#...", "font": "serif", "radius": 4,
//               "density": "comfortable", "fontScale": 1.1, "brandName": "Mi marca" },
//     "variables": { "--font": "Georgia, serif", "--ok-ink": "#14532d" },
//     "css": ".card { border-style: dashed; }"
//   }
// Todo es opcional salvo formato y nombre. La regla de oro: un tema cambia
// cómo se VE la app, nunca qué HACE. Por eso el validador rechaza lo que
// rompería la accesibilidad (contraste, foco, tamaños de la pistola, avisos)
// y avisa de lo que no puede revisar por sí solo.

export const FORMATO_PAQUETE = 1;

/** Colores base de un tema (los mismos del editor de Apariencia). */
export interface ColoresBase {
  primary: string; accent: string; background: string; surface: string; text: string; nav: string;
}

export interface PaqueteTema {
  formato: 1;
  nombre: string;
  descripcion?: string;
  tema?: Partial<ColoresBase> & {
    brandName?: string; font?: string; radius?: number; density?: 'comfortable' | 'compact'; fontScale?: number;
  };
  variables?: Record<string, string>;
  css?: string;
}

export interface ResultadoPaquete {
  ok: boolean;
  /** Lo que impide usar el paquete (se rechaza). */
  errores: string[];
  /** Lo que se recomienda revisar (se acepta). */
  avisos: string[];
  /** El paquete ya limpio (solo si ok). */
  paquete?: PaqueteTema;
}

/** Colores del tema de fábrica (Grafito): se usan cuando el paquete no trae todos. */
export const COLORES_FABRICA: ColoresBase = {
  primary: '#1f3a4d', accent: '#e07a2e', background: '#f3f4f1', surface: '#ffffff', text: '#17202a', nav: '#14232e',
};

/** Tipografías que ya conoce el editor de Apariencia. */
export const LETRAS = ['sistema', 'humanista', 'geometrica', 'condensada', 'serif'];

/**
 * Variables que un paquete puede cambiar libremente y qué tipo de valor llevan.
 * Las de color deben ser #rrggbb para poder medir su contraste.
 */
export const VARIABLES_LIBRES: Record<string, { tipo: 'letra' | 'sombra' | 'color' | 'numero'; ayuda: string }> = {
  '--font': { tipo: 'letra', ayuda: 'Tipografía de toda la app' },
  '--mono': { tipo: 'letra', ayuda: 'Tipografía de códigos y capturas' },
  '--shadow': { tipo: 'sombra', ayuda: 'Sombra de tarjetas e indicadores' },
  '--weight-strong': { tipo: 'numero', ayuda: 'Grosor de títulos y botones (400 a 900)' },
  '--ok': { tipo: 'color', ayuda: 'Color de "todo bien"' },
  '--err': { tipo: 'color', ayuda: 'Color de error y del botón de peligro' },
  '--warn': { tipo: 'color', ayuda: 'Color de advertencia' },
  '--on-danger': { tipo: 'color', ayuda: 'Texto del botón de peligro' },
  '--ok-soft': { tipo: 'color', ayuda: 'Fondo de avisos y etiquetas "bien"' },
  '--ok-ink': { tipo: 'color', ayuda: 'Texto de avisos y etiquetas "bien"' },
  '--err-soft': { tipo: 'color', ayuda: 'Fondo de avisos y etiquetas de error' },
  '--err-ink': { tipo: 'color', ayuda: 'Texto de avisos y etiquetas de error' },
  '--warn-soft': { tipo: 'color', ayuda: 'Fondo de avisos y etiquetas de advertencia' },
  '--warn-ink': { tipo: 'color', ayuda: 'Texto de avisos y etiquetas de advertencia' },
  '--brand-mark-bg': { tipo: 'color', ayuda: 'Fondo detrás del logo' },
};

/**
 * Variables que un paquete NO puede tocar, con el motivo. Los tamaños mínimos
 * y el foco protegen a quien usa guantes, teclado o lector de pantalla; los
 * colores base pasan por "tema" para que se mida su contraste.
 */
export const VARIABLES_PROTEGIDAS: Record<string, string> = {
  '--target-min': 'es el alto mínimo de botones y campos',
  '--target-touch': 'es el tamaño mínimo táctil (44 px)',
  '--rf-target': 'es el tamaño de los botones de la pistola',
  '--rf-input': 'es el alto del campo de captura de la pistola',
  '--check-size': 'es el tamaño mínimo de casillas (WCAG 2.5.8)',
  '--focus-ring': 'es el anillo de foco (WCAG 2.4.7)',
  '--focus-halo': 'es el anillo de foco (WCAG 2.4.7)',
  '--focus-width': 'es el grosor del anillo de foco (WCAG 2.4.7)',
  '--user-scale': 'es el tamaño de letra que eligió cada persona',
  '--font-scale': 'usa "tema.fontScale" (de 0.85 a 1.6)',
  '--radius': 'usa "tema.radius" (de 0 a 24)',
  '--pad': 'usa "tema.density"',
  '--primary': 'usa "tema.primary" para que se mida el contraste',
  '--accent': 'usa "tema.accent" para que se mida el contraste',
  '--bg': 'usa "tema.background" para que se mida el contraste',
  '--surface': 'usa "tema.surface" para que se mida el contraste',
  '--text': 'usa "tema.text" para que se mida el contraste',
  '--nav': 'usa "tema.nav" para que se mida el contraste',
  '--on-primary': 'se calcula solo para que se lea sobre el color principal',
  '--on-accent': 'se calcula solo para que se lea sobre el acento',
  '--on-nav': 'se calcula solo para que se lea sobre el menú',
  '--muted': 'se calcula solo para que se lea (4.5:1)',
  '--border': 'se calcula solo a partir del texto y el fondo',
  '--soft': 'se calcula solo a partir del color principal',
  '--accent-soft': 'se calcula solo a partir del acento',
};

// ---------------------------------------------------------------- contraste

const HEX = /^#[0-9a-fA-F]{6}$/;

function canal(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Luminancia relativa de un color #rrggbb (WCAG). */
function luminancia(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * canal((n >> 16) & 255) + 0.7152 * canal((n >> 8) & 255) + 0.0722 * canal(n & 255);
}

/** Razón de contraste entre dos colores #rrggbb, de 1 a 21. */
export function contraste(a: string, b: string): number {
  const [alto, bajo] = [luminancia(a), luminancia(b)].sort((x, y) => y - x) as [number, number];
  return (alto + 0.05) / (bajo + 0.05);
}

/** Texto blanco o casi negro, el que mejor se lea sobre un fondo (igual que la app). */
export function textoSobre(fondo: string): string {
  return contraste('#ffffff', fondo) >= contraste('#111111', fondo) ? '#ffffff' : '#111111';
}

// ---------------------------------------------------------------- CSS libre

/** Lo que nunca puede ir en el CSS de un paquete (seguridad y privacidad). */
const CSS_PROHIBIDO: [RegExp, string][] = [
  [/@import/i, 'no se permite @import (el tema no puede cargar archivos de otros sitios)'],
  [/url\s*\(/i, 'no se permite url(...): el tema no puede pedir imágenes ni letras a otros sitios; el logo se sube en Apariencia'],
  [/expression\s*\(|javascript:|behavior\s*:|-moz-binding/i, 'no se permite código dentro del CSS'],
  [/</, 'no se permite el signo < (nada de etiquetas HTML)'],
  [/\\/, 'no se permiten secuencias de escape con \\ (esconden lo que realmente dice el CSS)'],
  [/@(font-face|namespace|charset|layer|property)/i, 'no se permiten @font-face, @namespace, @charset, @layer ni @property'],
];

/** Selectores de avisos, alertas, estado y foco: nunca se pueden ocultar. */
const SELECTOR_SENSIBLE = /role\s*=\s*["']?(alert|alertdialog|status|progressbar|log)|aria-live|\.notice|\.sr-only|\.skip-link|:focus|\.session-dialog|\.contrast|\.badge/i;
/** Selectores de lo que se toca (botones, campos, enlaces, pistola). */
const SELECTOR_TOCABLE = /(^|[\s,+~(])(button|input|select|textarea|a|summary|label)\b|\.rf\b|\.tile|\.kind-card|\.nav-link|\.button|\[role|\[type/i;
/** Declaraciones que ocultan algo. */
const OCULTA = /^(display\s*:\s*none|visibility\s*:\s*(hidden|collapse)|opacity\s*:\s*0*\.?0+\s*(!important)?$|font-size\s*:\s*0|content-visibility\s*:\s*hidden|color\s*:\s*transparent|clip(-path)?\s*:|transform\s*:\s*scale\(\s*0)/i;
/** Propiedades de tamaño que no se cambian en lo que se toca. */
const TAMANO = /^(min-|max-)?(height|width|block-size|inline-size)\s*:|^(padding|font-size|line-height)\s*:/i;

interface ReglaCss { selector: string; declaraciones: string[] }

/** Separa el CSS en reglas sencillas (selector + declaraciones). Basta para revisar; no es un analizador completo. */
function reglasCss(css: string): ReglaCss[] | null {
  const sinComentarios = css.replace(/\/\*[\s\S]*?\*\//g, '');
  // Llaves desbalanceadas: el navegador "repara" el CSS de formas difíciles de prever.
  let nivel = 0;
  for (const c of sinComentarios) {
    if (c === '{') nivel++;
    if (c === '}') nivel--;
    if (nivel < 0) return null;
  }
  if (nivel !== 0) return null;
  const reglas: ReglaCss[] = [];
  // Las reglas más internas (las que están dentro de @media también) tienen la forma "selector { ... }".
  for (const m of sinComentarios.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    const selector = (m[1] ?? '').trim().replace(/^@media[^{]*$/i, '').trim();
    const declaraciones = (m[2] ?? '').split(';').map((d) => d.trim()).filter(Boolean);
    reglas.push({ selector, declaraciones });
  }
  return reglas;
}

function revisarCss(css: string, errores: string[], avisos: string[]) {
  if (css.length > 20_000) errores.push('El CSS mide más de 20 000 caracteres; un tema no necesita tanto (usa las variables).');
  for (const [patron, motivo] of CSS_PROHIBIDO) if (patron.test(css)) errores.push(`CSS: ${motivo}.`);
  const reglas = reglasCss(css);
  if (!reglas) {
    errores.push('CSS: las llaves { } no están balanceadas.');
    return;
  }
  let coloresSueltos = false;
  let importante = false;
  for (const { selector, declaraciones } of reglas) {
    const donde = selector || '(sin selector)';
    let color: string | undefined;
    let fondo: string | undefined;
    for (const d of declaraciones) {
      const prop = d.split(':')[0]!.trim().toLowerCase();
      const valor = d.slice(d.indexOf(':') + 1).trim();
      if (/!important/i.test(d)) importante = true;
      // Variables dentro del CSS: las mismas reglas que en "variables".
      if (prop.startsWith('--') && VARIABLES_PROTEGIDAS[prop]) {
        errores.push(`CSS: «${donde}» cambia ${prop}, que no se puede cambiar: ${VARIABLES_PROTEGIDAS[prop]}.`);
      }
      if (OCULTA.test(d)) {
        if (SELECTOR_SENSIBLE.test(selector)) errores.push(`CSS: «${donde}» oculta avisos, alertas, estado o foco («${d}»). Eso nunca se oculta.`);
        else avisos.push(`CSS: «${donde}» oculta algo («${d}»). Un tema cambia cómo se ve, no qué se muestra: revisa que no quites algo que un flujo necesita.`);
      }
      if (/^outline(-width|-style)?\s*:\s*(none|0)/i.test(d) || (/:focus/i.test(selector) && /^box-shadow\s*:\s*none/i.test(d))) {
        errores.push(`CSS: «${donde}» quita el anillo de foco («${d}»). Quien usa teclado o pistola no sabría dónde está (WCAG 2.4.7).`);
      }
      if (TAMANO.test(d) && SELECTOR_TOCABLE.test(selector)) {
        errores.push(`CSS: «${donde}» cambia el tamaño de algo que se toca («${d}»). Los tamaños mínimos (44 × 44 px en la pistola, WCAG 2.5.8) no se cambian desde un tema; usa "tema.fontScale" o "tema.density".`);
      }
      if (/^font-size\s*:/i.test(d) && /(^|[\s,])(html|:root)\b/i.test(selector)) {
        errores.push(`CSS: «${donde}» cambia la letra base. Eso rompe el tamaño de letra que elige cada persona; usa "tema.fontScale".`);
      }
      if (/^pointer-events\s*:\s*none/i.test(d) && SELECTOR_TOCABLE.test(selector)) {
        errores.push(`CSS: «${donde}» desactiva los clics («${d}»). Un tema no puede impedir usar un botón o un campo.`);
      }
      // Colores escritos a mano: si la regla trae texto y fondo en #rrggbb, se mide; si no, solo se avisa.
      if (/^(color|background(-color)?|border(-[a-z]+)?-color|fill|stroke)\s*:/i.test(d) && !/var\(--/.test(valor)) coloresSueltos = true;
      const hex = valor.match(/#[0-9a-fA-F]{6}\b/)?.[0];
      if (prop === 'color' && hex) color = hex;
      if ((prop === 'background' || prop === 'background-color') && hex) fondo = hex;
    }
    if (color && fondo) {
      const r = contraste(color, fondo);
      if (r < 4.5) errores.push(`CSS: en «${donde}» el texto ${color} sobre ${fondo} tiene contraste ${r.toFixed(1)}:1; se necesita al menos 4.5:1 (WCAG 1.4.3).`);
    }
  }
  if (coloresSueltos) avisos.push('CSS: hay colores escritos a mano. No se pueden medir todos aquí; mejor usa las variables (var(--primary), var(--text)...) o corre la prueba de accesibilidad.');
  if (importante) avisos.push('CSS: usa !important. Puede ganarle a ajustes de accesibilidad de cada persona; úsalo solo si de verdad hace falta.');
}

// ---------------------------------------------------------------- validador

function esObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Pares de texto y fondo que se miden con el tema ya armado. Con
 * `conBase: false` solo se miden los pares cuyos dos colores trae el propio
 * paquete (o son fijos): sirve cuando todavía no se sabe con qué tema se usará.
 */
function revisarContraste(c: ColoresBase, propios: Set<string>, variables: Record<string, string>, conBase: boolean, errores: string[], avisos: string[]) {
  const oscuro = textoSobre(c.background) === '#ffffff';
  const enlace = oscuro ? 'accent' : 'primary'; // en temas oscuros los enlaces usan el acento
  // [color de texto, color de fondo, qué es, ¿los dos colores salen del paquete?]
  const pares: [string, string, string, boolean][] = [];
  const delTema = (frente: keyof ColoresBase | 'auto', fondo: keyof ColoresBase, que: string) => {
    const f = frente === 'auto' ? textoSobre(c[fondo]) : c[frente];
    pares.push([f, c[fondo], que, (frente === 'auto' || propios.has(frente)) && propios.has(fondo)]);
  };
  delTema('text', 'background', 'el texto sobre el fondo');
  delTema('text', 'surface', 'el texto sobre las tarjetas');
  delTema('auto', 'primary', 'el texto de los botones');
  delTema('auto', 'accent', 'el texto sobre el acento');
  delTema('auto', 'nav', 'el texto del menú');
  delTema(enlace, 'background', 'los enlaces sobre el fondo');
  delTema(enlace, 'surface', 'los enlaces sobre las tarjetas');
  const v = (k: string) => (HEX.test(variables[k] ?? '') ? variables[k] : undefined);
  // Colores de estado: solo si el paquete los cambia (los de fábrica ya cumplen).
  for (const estado of ['ok', 'err', 'warn']) {
    const tinta = v(`--${estado}-ink`), suave = v(`--${estado}-soft`);
    if (tinta || suave) pares.push([tinta ?? c.text, suave ?? c.surface, `los avisos "${estado}"`, !!tinta && !!suave]);
    const color = v(`--${estado}`);
    if (color) pares.push([color, c.surface, `el color "${estado}" sobre las tarjetas`, propios.has('surface')]);
  }
  // El botón de peligro: los valores de fábrica son fijos, así que este par siempre se puede medir.
  if (v('--err') || v('--on-danger')) pares.push([v('--on-danger') ?? '#ffffff', v('--err') ?? '#b3261e', 'el botón de peligro', true]);
  for (const [frente, fondo, que, propio] of pares) {
    if (!conBase && !propio) continue;
    const r = contraste(frente, fondo);
    if (r < 4.5) errores.push(`Contraste insuficiente en ${que}: ${r.toFixed(1)}:1 (${frente} sobre ${fondo}); se necesita al menos 4.5:1 (WCAG 1.4.3).`);
  }
  // Componentes que no son texto (bordes de selección, barra de avance): 3:1 recomendado (WCAG 1.4.11).
  const r = contraste(c.accent, c.surface);
  if ((conBase || (propios.has('accent') && propios.has('surface'))) && r < 3) {
    avisos.push(`El acento sobre las tarjetas tiene ${r.toFixed(1)}:1; para bordes y barras se recomienda 3:1 (WCAG 1.4.11).`);
  }
}

/**
 * Revisa un paquete de tema.
 * - `base`: colores vigentes; lo que el paquete no trae se completa con ellos
 *   para medir el contraste (sin base, con los de fábrica).
 * - `permitirTema: false`: lo que se guarda como ajuste ui.theme_package; los
 *   colores y la letra van en el ajuste ui.theme.
 * - `medirConBase: false`: solo mide los pares de colores que trae el propio
 *   paquete (al guardar todavía no se sabe con qué tema se verá; la app lo
 *   vuelve a revisar con el tema vigente antes de aplicarlo).
 */
export function validarPaqueteTema(
  entrada: unknown,
  opciones: { base?: ColoresBase; permitirTema?: boolean; medirConBase?: boolean } = {},
): ResultadoPaquete {
  const errores: string[] = [];
  const avisos: string[] = [];
  if (!esObjeto(entrada)) return { ok: false, errores: ['El paquete debe ser un objeto JSON: { "formato": 1, "nombre": "..." }.'], avisos };

  const conocidas = ['formato', 'nombre', 'descripcion', 'tema', 'variables', 'css'];
  for (const k of Object.keys(entrada)) if (!conocidas.includes(k)) errores.push(`Campo desconocido «${k}». Los campos son: ${conocidas.join(', ')}.`);
  if (entrada.formato !== FORMATO_PAQUETE) errores.push(`"formato" debe ser ${FORMATO_PAQUETE}.`);
  if (typeof entrada.nombre !== 'string' || !entrada.nombre.trim() || entrada.nombre.length > 60) errores.push('"nombre" es obligatorio y mide hasta 60 letras.');
  if (entrada.descripcion !== undefined && (typeof entrada.descripcion !== 'string' || entrada.descripcion.length > 300)) errores.push('"descripcion" es texto de hasta 300 letras.');

  // ---- tema: colores, letra y forma (las mismas opciones del editor de Apariencia)
  const tema: NonNullable<PaqueteTema['tema']> = {};
  if (entrada.tema !== undefined) {
    if (opciones.permitirTema === false) {
      errores.push('Aquí no va "tema": los colores y la letra se guardan con el ajuste ui.theme (el editor de Apariencia los revisa). Este ajuste solo lleva variables y css.');
    } else if (!esObjeto(entrada.tema)) {
      errores.push('"tema" debe ser un objeto.');
    } else {
      for (const [k, v] of Object.entries(entrada.tema)) {
        if (['primary', 'accent', 'background', 'surface', 'text', 'nav'].includes(k)) {
          if (typeof v === 'string' && HEX.test(v)) tema[k as keyof ColoresBase] = v.toLowerCase();
          else errores.push(`tema.${k} debe ser un color #rrggbb (por ejemplo #1f3a4d).`);
        } else if (k === 'brandName') {
          if (typeof v === 'string' && v.trim().length <= 40) tema.brandName = v.trim();
          else errores.push('tema.brandName es texto de hasta 40 letras.');
        } else if (k === 'font') {
          if (typeof v === 'string' && LETRAS.includes(v)) tema.font = v;
          else errores.push(`tema.font debe ser una de: ${LETRAS.join(', ')}. Para otra letra usa la variable --font.`);
        } else if (k === 'radius') {
          if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 24) tema.radius = v;
          else errores.push('tema.radius es un entero de 0 a 24.');
        } else if (k === 'density') {
          if (v === 'comfortable' || v === 'compact') tema.density = v;
          else errores.push('tema.density es "comfortable" o "compact".');
        } else if (k === 'fontScale') {
          if (typeof v === 'number' && v >= 0.85 && v <= 1.6) tema.fontScale = v;
          else errores.push('tema.fontScale es un número de 0.85 a 1.6 (la letra nunca queda más chica que eso).');
        } else errores.push(`tema.${k} no existe. Opciones: primary, accent, background, surface, text, nav, brandName, font, radius, density, fontScale.`);
      }
    }
  }

  // ---- variables: solo las de la lista, con valores sencillos
  const variables: Record<string, string> = {};
  if (entrada.variables !== undefined) {
    if (!esObjeto(entrada.variables)) errores.push('"variables" debe ser un objeto { "--nombre": "valor" }.');
    else {
      for (const [k, v] of Object.entries(entrada.variables)) {
        const libre = VARIABLES_LIBRES[k];
        if (VARIABLES_PROTEGIDAS[k]) errores.push(`La variable ${k} no se puede cambiar: ${VARIABLES_PROTEGIDAS[k]}.`);
        else if (!libre) errores.push(`La variable ${k} no existe o no se puede cambiar. Las libres son: ${Object.keys(VARIABLES_LIBRES).join(', ')}.`);
        else if (typeof v !== 'string' || v.length > 300) errores.push(`${k}: el valor debe ser texto de hasta 300 letras.`);
        else if (libre.tipo === 'color' && !HEX.test(v)) errores.push(`${k}: usa un color #rrggbb para poder medir su contraste.`);
        else if (libre.tipo === 'letra' && !/^[\w\s,'"-]+$/.test(v)) errores.push(`${k}: una lista de letras, por ejemplo "Georgia, 'Times New Roman', serif".`);
        else if (libre.tipo === 'sombra' && !/^[\w\s#(),.%-]+$/.test(v)) errores.push(`${k}: una sombra CSS sencilla, por ejemplo "0 2px 6px rgba(0,0,0,.2)" o "none".`);
        else if (libre.tipo === 'numero' && !(/^\d{3}$/.test(v) && Number(v) >= 400 && Number(v) <= 900)) errores.push(`${k}: un grosor de 400 a 900.`);
        else variables[k] = libre.tipo === 'color' ? v.toLowerCase() : v;
      }
    }
  }

  // ---- css libre (acotado)
  let css: string | undefined;
  if (entrada.css !== undefined) {
    if (typeof entrada.css !== 'string') errores.push('"css" debe ser texto.');
    else {
      css = entrada.css;
      revisarCss(css, errores, avisos);
    }
  }

  // ---- contraste con el tema ya armado (lo que no trae el paquete sale de la base)
  const colores: ColoresBase = { ...(opciones.base ?? COLORES_FABRICA), ...tema } as ColoresBase;
  const propios = new Set(Object.keys(tema));
  revisarContraste(colores, propios, variables, opciones.medirConBase !== false, errores, avisos);

  if (errores.length) return { ok: false, errores, avisos };
  const paquete: PaqueteTema = { formato: 1, nombre: String(entrada.nombre).trim() };
  if (typeof entrada.descripcion === 'string') paquete.descripcion = entrada.descripcion;
  if (Object.keys(tema).length) paquete.tema = tema;
  if (Object.keys(variables).length) paquete.variables = variables;
  if (css?.trim()) paquete.css = css;
  return { ok: true, errores, avisos, paquete };
}
