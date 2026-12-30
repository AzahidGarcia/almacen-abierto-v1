// Piezas compartidas por extrae-textos, revisa-textos y sin-traducir.
// Leen el código con el analizador de TypeScript (no con expresiones
// regulares), así un texto en varias líneas o con comillas raras no se escapa.
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// TypeScript ya es dependencia de la web: no se agrega nada nuevo.
export const ts = createRequire(path.join(RAIZ, 'apps/web/package.json'))('typescript');

/** De dónde salen los textos de cada paquete y en qué carpeta viven sus catálogos. */
export const PAQUETES = {
  web: { fuentes: ['apps/web/src', 'apps/web/vite.config.ts'], catalogos: 'apps/web/src/idiomas' },
  terminal: { fuentes: ['apps/terminal/src'], catalogos: 'apps/terminal/src/idiomas' },
  desktop: { fuentes: ['apps/desktop/ui'], catalogos: 'apps/desktop/ui/idiomas' },
  // El gateway y el SDK de equipos mandan al WMS frases en español (el motivo de una orden que no se hizo):
  // el servidor las guarda así y las traduce al mostrarlas, por eso viven en su catálogo.
  server: { fuentes: ['apps/server/src', 'apps/gateway/src', 'apps/device-sdk/src'], catalogos: 'apps/server/src/idiomas' },
};
/** Idiomas completos y variantes cortas (la variante solo trae lo que cambia). */
export const IDIOMAS = ['en', 'zh-CN', 'ja', 'pt-BR', 'de'];
export const VARIANTES = { 'es-419': [], 'en-GB': ['en'], 'pt-PT': ['pt-BR'] };

/** Lee --paquete (uno o varios separados por coma); sin él, todos los que tengan carpeta de catálogos. */
export function paquetesPedidos(args = process.argv.slice(2)) {
  const i = args.indexOf('--paquete');
  if (i === -1) return Object.keys(PAQUETES).filter((p) => existsSync(path.join(RAIZ, PAQUETES[p].catalogos)));
  const lista = (args[i + 1] ?? '').split(',');
  for (const p of lista) if (!PAQUETES[p]) throw new Error(`--paquete ${p} no existe. Usa ${Object.keys(PAQUETES).join(', ')}.`);
  return lista;
}

/** Archivos de código de un paquete, sin pruebas ni catálogos. */
export function archivosDe(paquete) {
  const out = [];
  const entrar = (ruta) => {
    if (statSync(ruta).isDirectory()) {
      for (const n of readdirSync(ruta).sort()) if (n !== 'node_modules' && n !== 'dist') entrar(path.join(ruta, n));
    } else if (/\.(tsx?|js|html)$/.test(ruta) && !/\.test\.tsx?$|\.d\.ts$/.test(ruta)) out.push(ruta);
  };
  for (const f of PAQUETES[paquete].fuentes) entrar(path.join(RAIZ, f));
  return out;
}

export function analizar(archivo, texto = readFileSync(archivo, 'utf8')) {
  const tipo = archivo.endsWith('.tsx') ? ts.ScriptKind.TSX : archivo.endsWith('.js') ? ts.ScriptKind.JS : ts.ScriptKind.TS;
  return ts.createSourceFile(archivo, texto, ts.ScriptTarget.Latest, true, tipo);
}

export const lineaDe = (sf, nodo) => sf.getLineAndCharacterOfPosition(nodo.getStart(sf)).line + 1;

/** Llave del catálogo: el texto en español, `texto||contexto` o `uno|muchos` para plurales. */
export const llave = (texto, contexto) => (contexto ? `${texto}||${contexto}` : texto);
export const llavePlural = (uno, muchos) => `${uno}|${muchos}`;

const FUNCIONES = new Set(['t', 'tn', 'm', 'marcas']);
/** Nombre de la función traductora que se llama: t(...), tn(...), m(...), marcas([...]), this.t(...), ctx.t(...). */
export function traductora(nodo) {
  if (!ts.isCallExpression(nodo)) return null;
  const f = nodo.expression;
  const nombre = ts.isIdentifier(f) ? f.text : ts.isPropertyAccessExpression(f) ? f.name.text : null;
  return nombre && FUNCIONES.has(nombre) ? nombre : null;
}

/** Textos fijos de un argumento: 'a', cond ? 'a' : 'b', x ?? 'a', entre paréntesis. */
export function literales(nodo) {
  if (!nodo) return [];
  if (ts.isStringLiteralLike(nodo)) return [nodo.text];
  if (ts.isParenthesizedExpression(nodo) || ts.isAsExpression(nodo)) return literales(nodo.expression);
  if (ts.isConditionalExpression(nodo)) return [...literales(nodo.whenTrue), ...literales(nodo.whenFalse)];
  if (ts.isBinaryExpression(nodo) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(nodo.operatorToken.kind)) {
    return [...literales(nodo.left), ...literales(nodo.right)];
  }
  return [];
}

/** ¿El nodo corre dentro de una función? (si no, se evalúa una sola vez al cargar el archivo) */
export function dentroDeFuncion(nodo) {
  for (let p = nodo.parent; p; p = p.parent) {
    if (ts.isFunctionLike(p)) return true;
    if (ts.isPropertyDeclaration(p)) return true;
  }
  return false;
}

/** Textos de un HTML estático: elementos con data-t (su contenido) y data-t-<atributo>. */
export function textosHtml(html) {
  const out = [];
  for (const x of html.matchAll(/<(\w+)[^>]*\sdata-t(?=[\s>])[^>]*>([^<]*)<\/\1>/g)) out.push(x[2].replace(/\s+/g, ' ').trim());
  return out;
}

export const leerJson = (ruta) => (existsSync(ruta) ? JSON.parse(readFileSync(ruta, 'utf8')) : {});
export const rutaCatalogo = (paquete, idioma) => path.join(RAIZ, PAQUETES[paquete].catalogos, `${idioma}.json`);

/** Orden alfabético estable, igual en cualquier computadora. */
export const ordenar = (obj) => Object.fromEntries(Object.entries(obj).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));

/** ¿Falta traducir? No está en el catálogo o se dejó en blanco. */
export const sinTraducir = (v) => v === undefined || v === '' || (typeof v === 'object' && v !== null && Object.values(v).every((x) => x === ''));

/**
 * Junta los textos de un paquete.
 * Regresa { textos: { llave: { archivos, plural? } }, problemas: [] }. Un problema es algo
 * que el extractor no puede leer o que saldría sin traducir (llave con ${}, t() al cargar el módulo).
 */
export function extraer(paquete) {
  const textos = {};
  const problemas = [];
  for (const archivo of archivosDe(paquete)) {
    const rel = path.relative(RAIZ, archivo).split(path.sep).join('/');
    const anota = (k, plural) => {
      if (!k) return; // t('') no dice nada
      const e = (textos[k] ??= { archivos: [], ...(plural ? { plural: true } : {}) });
      if (!e.archivos.includes(rel)) e.archivos.push(rel);
    };
    if (archivo.endsWith('.html')) {
      textosHtml(readFileSync(archivo, 'utf8')).forEach((x) => anota(x));
      continue;
    }
    const sf = analizar(archivo);
    const ver = (n) => {
      const f = traductora(n);
      if (f) {
        const [a, b, c] = n.arguments;
        const mal = (x) => problemas.push(`${rel}:${lineaDe(sf, n)} ${x}`);
        const armado = (x) => x && (ts.isTemplateExpression(x) || (ts.isBinaryExpression(x) && x.operatorToken.kind === ts.SyntaxKind.PlusToken));
        if (f === 'tn') {
          const uno = literales(b), muchos = literales(c);
          if (uno.length === 1 && muchos.length === 1) anota(llavePlural(uno[0], muchos[0]), true);
          else if (n.arguments.length >= 3 && !/\/i18n(-nucleo)?\.ts$/.test(rel)) mal('tn() necesita los dos textos escritos ahí mismo.');
        } else if (f === 'marcas') {
          if (a && ts.isArrayLiteralExpression(a)) a.elements.forEach((x) => literales(x).forEach((y) => anota(llave(y, literales(b)[0]))));
        } else {
          const ctx = literales(f === 'm' ? b : c)[0];
          for (const x of literales(a)) anota(llave(x, ctx));
          if (armado(a)) mal(`${f}() con un texto armado (\${} o +): usa la frase completa con {variables}.`);
        }
        if (f !== 'm' && f !== 'marcas' && literales(f === 'tn' ? b : a).length && !dentroDeFuncion(n)) {
          mal(`${f}() al cargar el archivo: se traduciría una sola vez. Marca el texto con m() y traduce al pintar.`);
        }
      }
      // <Trans t="Abre <1>Ajustes</1>" partes={[<b />]} />
      if ((ts.isJsxSelfClosingElement(n) || ts.isJsxOpeningElement(n)) && n.tagName.getText(sf) === 'Trans') {
        for (const at of n.attributes.properties) {
          if (!ts.isJsxAttribute(at) || at.name.getText(sf) !== 't') continue;
          const v = at.initializer;
          const lits = v && ts.isStringLiteral(v) ? [v.text] : literales(v?.expression);
          if (!lits.length) problemas.push(`${rel}:${lineaDe(sf, n)} <Trans> necesita el texto escrito ahí mismo.`);
          lits.forEach((x) => anota(x));
        }
      }
      ts.forEachChild(n, ver);
    };
    ver(sf);
  }
  return { textos: ordenar(textos), problemas };
}

// ---------------------------------------------------------------------
// Búsqueda de texto visible que NO pasa por el traductor (sin-traducir).
// ---------------------------------------------------------------------

/** Atributos de JSX que nunca se leen en pantalla. */
const ATRIBUTOS_TECNICOS = new Set([
  'className', 'id', 'type', 'role', 'to', 'href', 'icon', 'kind', 'key', 'style', 'name', 'htmlFor', 'scope', 'rel', 'target', 'src', 'd', 'fill',
  'stroke', 'viewBox', 'autoComplete', 'autoCapitalize', 'inputMode', 'accept', 'method', 'value', 'testid', 'viewKey', 'entity', 'preserveAspectRatio',
  'strokeLinecap', 'strokeLinejoin', 'transform', 'points', 'enterKeyHint', 'crossOrigin', 'lang', 'pattern', 'aria-live', 'aria-controls', 'aria-describedby',
  'aria-labelledby', 'aria-haspopup', 'aria-current', 'command', 'mode', 'tone', 'columns',
  'path', 'step', 'unit', 'sandbox', 'focusable', 'aria-hidden', 'aria-atomic', 'aria-keyshortcuts',
]);
/** Etiquetas cuyo contenido es código, no lenguaje. */
const ETIQUETAS_CODIGO = new Set(['code', 'pre', 'kbd', 'samp', 'style', 'script']);
const LETRAS = /\p{L}{2,}/u;

/** ¿Un texto de código parece lenguaje de personas? */
export function pareceTexto(s) {
  const x = s.trim();
  if (!LETRAS.test(x)) return false;
  if (/^([a-z.]+:\/\/|\/|\.\/|#|--|@|\[|\.[a-z])/.test(x)) return false; // rutas, selectores, colores
  if (/^[Mm]-?\d[\d\s.,a-zA-Z-]*$/.test(x) || /(sans-serif|serif|monospace)$/.test(x) || /^\((prefers|max|min)-/.test(x) || /^[a-z_]+:$/.test(x)) return false; // dibujos SVG, letras, media queries
  if (/^[\p{L}\d]+(_[\p{L}\d]+)+$/u.test(x)) return false; // nombres de datos: sin_señal
  if (/^<[!?a-zA-Z/]/.test(x) || /^\^[A-Z]{2}/.test(x)) return false; // HTML, XML o SVG armado a mano y comandos ZPL (^FO…)
  if (/^[a-z][\w-]*(:[\w.*-]*)+$/.test(x)) return false; // llaves internas: rules:0, device-ack:0:1
  if (/^[a-z_]\w*(\.\w+)*\.\*$/i.test(x)) return false; // permisos y rutas con comodín: view.*, optionLabels.*
  if (/^(attachment|inline);|^[a-z]+\/[\w.+-]+(;|$)/.test(x)) return false; // Content-Disposition y tipos MIME
  if (/^[\w.-]+\/([\w.-]+\/)*([\w.-]+\.(ts|js|mjs|md|json|sql)\b|$)/.test(x)) return false; // rutas de archivos y carpetas: modules/x.ts, docs/
  // SQL armado a mano (reportes): tablas con esquema, palabras de SQL en mayúsculas o funciones de SQL al inicio.
  if (/\bwms\.\w|\b(SELECT|JOIN|WHERE|GROUP BY|ORDER BY|NULLS LAST|IS NULL|IS NOT NULL|BETWEEN|ILIKE|LATERAL|SET LOCAL|AT TIME ZONE|AS)\b/.test(x)) return false;
  if (/^\(?(round|count|avg|sum|coalesce|nullif|extract)\(|^\(\w+\.\w+/.test(x)) return false;
  if (/^[a-zA-Z_]\w*(=|>|<)[\w|.]+$/.test(x)) return false; // condiciones internas: result=partial, damagedQty>0
  if (/^\s*(flowchart|graph|classDef|class)\b|-->/.test(x)) return false; // líneas de un diagrama Mermaid
  if (/^[@\w\s.,#>:*()-]+\{[^{}]*:[^{}]*\}/.test(x)) return false; // hoja de estilos (CSS) armada a mano
  if (/[áéíóúñü¿¡…]/i.test(x)) return true;
  if (/^[\w.-]+([,;/|][\w.*-]+)*$/.test(x)) return /^[A-Z][a-z]{2,}$/.test(x); // una sola palabra: solo si va con mayúscula
  if (/^(select|from|where|on|and) /i.test(x)) return false;
  if (/^[\w-]+( [\w-]+)*$/.test(x) && /(^| )(row|muted|small|card|btn|ghost|secondary|danger|pill|dot|badge|notice|grid)( |$)/.test(x)) return false; // clases CSS
  if (/^[\d.\s%a-z(),#/-]*(px|rem|fr|vh|vw|%|minmax|solid|var\()[\s\S]*$/.test(x)) return false; // valores CSS
  return /\p{L}{2,}[^\p{L}]*\s+[^\s]*\p{L}/u.test(x) || /^[A-ZÁÉÍÓÚ]\p{Ll}{2,}\b/u.test(x) || /(^|\s)\p{Ll}{3,}/u.test(x);
}

/** Texto de una plantilla con {n} donde van los valores. */
export function textoDe(n) {
  if (ts.isStringLiteralLike(n)) return n.text;
  if (ts.isTemplateExpression(n)) return n.head.text + n.templateSpans.map((s, i) => `{${i}}${s.literal.text}`).join('');
  return '';
}

/** ¿El valor se pinta tal cual como hijo de JSX? {x ? 'sí' : 'no'} */
function sePinta(n) {
  let p = n;
  while (p.parent && (ts.isConditionalExpression(p.parent) ? p.parent.condition !== p : ts.isParenthesizedExpression(p.parent)
    || (ts.isBinaryExpression(p.parent) && ['&&', '||', '??'].includes(p.parent.operatorToken.getText())))) p = p.parent;
  return !!p.parent && ts.isJsxExpression(p.parent) && !ts.isJsxAttribute(p.parent.parent);
}

/** Lista los textos visibles escritos directo: { nodo, clase: 'jsx'|'atributo'|'codigo', texto }. */
export function visibles(sf) {
  const out = [];
  const ver = (n) => {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n) || ts.isTypeNode(n) || ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n)) return;
    const f = traductora(n);
    if (f === 'marcas') return;
    if (f) {
      // Los textos del traductor ya están cubiertos; las variables sí se revisan.
      n.arguments.forEach((a) => { if (!literales(a).length) ver(a); });
      return;
    }
    // Plantillas SQL de postgres.js en el servidor (sql`…`, ctx.tx`…`, ctx.db`…`): es SQL, no lenguaje. Sus ${valores} sí se revisan.
    if (ts.isTaggedTemplateExpression(n) && /(^|\.)(sql|tx|db|t2?)$/.test(n.tag.getText(sf))) {
      if (ts.isTemplateExpression(n.template)) n.template.templateSpans.forEach((s) => ver(s.expression));
      return;
    }
    if (ts.isCallExpression(n)) {
      const quien = n.expression.getText(sf);
      // console.* y el registro técnico del servidor (log, logger.*): los lee quien opera el servidor, en español.
      if (/^(console\.|import$|log$|logger\.)/.test(quien)) return;
      // De estas llamadas solo se saltan los textos (nombres de eventos, selectores), no las funciones que reciben.
      if (/\.(getItem|setItem|querySelector|querySelectorAll|getElementById|addEventListener|removeEventListener|setAttribute|getAttribute)$/.test(quien)) {
        n.arguments.forEach((a) => { if (!ts.isStringLiteralLike(a) && !ts.isTemplateExpression(a)) ver(a); });
        return;
      }
    }
    if (ts.isJsxElement(n) && ETIQUETAS_CODIGO.has(n.openingElement.tagName.getText(sf))) {
      ver(n.openingElement);
      n.children.forEach((c) => { if (!ts.isJsxText(c)) ver(c); });
      return;
    }
    if (ts.isJsxAttribute(n)) {
      const nombre = n.name.getText(sf);
      const esTrans = nombre === 't' && n.parent.parent.tagName?.getText(sf) === 'Trans';
      if (esTrans || ATRIBUTOS_TECNICOS.has(nombre) || nombre.startsWith('data-')) return;
      if (n.initializer && ts.isStringLiteral(n.initializer)) {
        if (LETRAS.test(n.initializer.text)) out.push({ nodo: n.initializer, clase: 'atributo', texto: n.initializer.text, atributo: nombre });
        return;
      }
    }
    if (ts.isJsxText(n)) {
      if (LETRAS.test(n.text)) out.push({ nodo: n, clase: 'jsx', texto: n.text.replace(/\s+/g, ' ').trim() });
      return;
    }
    if (ts.isStringLiteralLike(n) || ts.isTemplateExpression(n)) {
      const p = n.parent;
      const comparacion = ts.isBinaryExpression(p) && /^[!=]==?$/.test(p.operatorToken.getText(sf));
      const esLlave = (p.name === n && !ts.isJsxAttribute(p)) || (ts.isElementAccessExpression(p) && p.argumentExpression === n) || ts.isCaseClause(p) || ts.isLiteralTypeNode(p);
      const texto = textoDe(n);
      if (!comparacion && !esLlave && (sePinta(n) ? LETRAS.test(texto.replace(/\{\d+\}/g, '')) : pareceTexto(texto.replace(/\{\d+\}/g, '0')))) out.push({ nodo: n, clase: 'codigo', texto });
      if (ts.isTemplateExpression(n)) n.templateSpans.forEach((s) => ver(s.expression));
      return;
    }
    ts.forEachChild(n, ver);
  };
  ver(sf);
  return out;
}
