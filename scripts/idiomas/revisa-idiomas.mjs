// Revisa que cada documento traducido diga lo mismo que su original en español,
// sin tocar lo que lee la computadora: código, rutas, enlaces, tablas y diagramas.
//
// Dónde vive cada cosa:
//   README.md            → README.<idioma>.md
//   docs/x/y.md          → docs/<idioma>/x/y.md
// Qué documentos se traducen: scripts/idiomas/documentos.json (lista de rutas).
//
// Uso:  node scripts/idiomas/revisa-idiomas.mjs                 (todos)
//       node scripts/idiomas/revisa-idiomas.mjs --idioma ja     (un idioma)
//       node scripts/idiomas/revisa-idiomas.mjs docs/ja/manual-usuario.md
//       agrega --sellar después de traducir o actualizar: pone la huella, la
//       barra de idiomas y acomoda los enlaces. Quien traduce copia los enlaces
//       tal como están en el original; aquí se cambian a su ruta y ancla reales.
//       agrega --barra para poner la barra de idiomas en los originales
//
// Cada traducción guarda en su primera línea la huella del original con que se
// hizo. Si el original cambia, el aviso dice qué traducciones hay que actualizar.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const NOMBRES = { es: 'Español', en: 'English', 'zh-CN': '简体中文', ja: '日本語', 'pt-BR': 'Português', de: 'Deutsch' };
const IDIOMAS = Object.keys(NOMBRES).filter((i) => i !== 'es');
const LISTA = 'scripts/idiomas/documentos.json';
const DOCS = existsSync(LISTA) ? JSON.parse(readFileSync(LISTA, 'utf8')) : ['README.md'];

const args = process.argv.slice(2);
const sellar = args.includes('--sellar');
const soloIdioma = args.includes('--idioma') ? args[args.indexOf('--idioma') + 1] : null;
const pedidos = args.filter((a) => a.endsWith('.md')).map((a) => path.posix.normalize(a));

const leer = (f) => readFileSync(f, 'utf8');
// Ruta de la traducción de un documento.
const traducida = (doc, idioma) => (idioma === 'es' ? doc
  : doc.startsWith('docs/') ? doc.replace('docs/', `docs/${idioma}/`) : doc.replace(/\.md$/, `.${idioma}.md`));

// Barra de idiomas que va debajo del título (el idioma actual, en negritas y sin enlace).
const barra = (doc, idioma) => Object.entries(NOMBRES).map(([i, nombre]) => (i === idioma ? `**${nombre}**`
  : `[${nombre}](${path.posix.relative(path.posix.dirname(traducida(doc, idioma)), traducida(doc, i))})`)).join(' · ');
const ES_BARRA = /^(\*\*Español\*\*|\[Español\]\([^)]*\)) · .*$/m;
const SELLO = /^<!-- fuente: .*-->\n/;
const limpio = (t) => t.replace(SELLO, '').split('\n').filter((l) => !ES_BARRA.test(l)).join('\n');
const huella = (doc) => createHash('sha256').update(limpio(leer(doc)).replace(/\n{2,}/g, '\n\n')).digest('hex').slice(0, 12);

// Ancla que GitHub arma a partir de un título.
const ancla = (t) => t.replace(/`/g, '').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, '')
  .replace(/[*_]{1,2}([^*_]+)[*_]{1,2}/g, '$1').trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '').replace(/\s/g, '-');

// Separa un documento en las piezas que se comparan.
function partes(texto) {
  const codigo = [];
  const resto = texto.replace(/^([ \t>]*)```[^\n]*\n[\s\S]*?^[ \t>]*```[ \t]*$/gm, (b) => { codigo.push(b); return '\u0000'; });
  const titulos = [...resto.matchAll(/^(#{1,6})\s+(.+)$/gm)].map((m) => ({ nivel: m[1].length, ancla: ancla(m[2]) }));
  // Un ejemplo de enlace dentro de `código en línea` no es un enlace: se quita antes de buscarlos.
  const sinCodigo = resto.replace(/(`+)[^`\n]+(?:\n[^`\n]+)?\1/g, '');
  const enlaces = [...sinCodigo.matchAll(/\]\(([^)\s]+)\)|(?:src|href)="([^"]+)"/g)].map((m) => m[1] ?? m[2]);
  const enLinea = [...resto.matchAll(/(`+)([^`\n]+(?:\n[^`\n]+)?)\1/g)].map((m) => m[2].replace(/\s+/g, ' '));
  const filas = resto.split('\n').filter((l) => /^\s*\|.*\|\s*$/.test(l)).map((l) => l.replace(/`[^`]*`/g, '').replace(/\\\|/g, '').split('|').length);
  const anclas = new Set(); const vistas = new Map();
  for (const x of titulos) { const n = vistas.get(x.ancla) ?? 0; vistas.set(x.ancla, n + 1); anclas.add(n ? `${x.ancla}-${n}` : x.ancla); }
  for (const m of resto.matchAll(/<a (?:id|name)="([^"]+)"/g)) anclas.add(m[1]); // anclas puestas a mano
  return { codigo, titulos, enlaces, enLinea, filas, anclas };
}
const guardadas = new Map();
const partesDe = (f) => { if (!guardadas.has(f)) guardadas.set(f, partes(limpio(leer(f)))); return guardadas.get(f); };

// Del código se comparan los renglones que no son comentario; de un diagrama, sus flechas y su tamaño.
function ordenes(bloque) {
  if (/```mermaid/.test(bloque)) {
    const flechas = bloque.replace(/"[^"]*"/g, '""').match(/[-=.ox<|]*(?:-->|->>|-->>|==>|-\.->|---|\|\|--|--\|\||--x|--o)/g) ?? [];
    return [`renglones:${bloque.trim().split('\n').length}`, `flechas:${flechas.length}`];
  }
  // Los bloques ```text son frases para copiar (instrucciones para una IA, mensajes): se traducen.
  // De ellos solo se comparan las rutas y archivos que nombran.
  if (/^[ \t>]*```text/.test(bloque)) return [...new Set(bloque.match(/[\w./-]+\.(?:md|ts|tsx|sql|mjs|json|yaml|env)\b/g) ?? [])];
  return bloque.split('\n').filter((l) => !/^\s*(#|\/\/|--|;)/.test(l)).map((l) => l.replace(/\s+(#|\/\/|--)\s.*$/, '').trimEnd());
}
const cuenta = (l) => l.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map());
function diferencia(a, b) {
  const x = cuenta(a); const y = cuenta(b); const d = [];
  for (const [k, n] of x) if ((y.get(k) ?? 0) < n) d.push(`falta: ${k}`);
  for (const [k, n] of y) if ((x.get(k) ?? 0) < n) d.push(`sobra: ${k}`);
  return d;
}

// Lleva un enlace a su forma común: la ruta del original en español, sin ancla.
function destino(enlace, desde, idioma) {
  if (/^[a-z]+:/i.test(enlace) || enlace.startsWith('#')) return { comun: enlace.startsWith('#') ? '#' : enlace };
  const [ruta, a] = enlace.split('#');
  const real = path.posix.normalize(path.posix.join(path.posix.dirname(desde), decodeURIComponent(ruta)));
  const doc = DOCS.find((x) => traducida(x, idioma) === real);
  return { comun: (doc ?? real) + (a ? '#' : ''), real, ancla: a, deberia: !doc && DOCS.includes(real) ? traducida(real, idioma) : null };
}

// Anclas de los títulos en orden, con el -1, -2… que GitHub agrega a los repetidos.
function anclasEnOrden(f) {
  const vistas = new Map();
  return partesDe(f).titulos.map((x) => { const n = vistas.get(x.ancla) ?? 0; vistas.set(x.ancla, n + 1); return n ? `${x.ancla}-${n}` : x.ancla; });
}

// Cambia los enlaces de una traducción a su lugar real: a la traducción si ya
// existe (si no, al original en español) y al título traducido que corresponde.
function acomodaEnlaces(texto, doc, idioma, esNueva) {
  const f = traducida(doc, idioma);
  const cambia = (enlace) => {
    if (/^[a-z]+:/i.test(enlace)) return enlace;
    const [ruta, a] = enlace.split('#');
    // Sin sellar, la ruta viene copiada del original; sellada, ya parte de la traducción.
    const base = path.posix.dirname(esNueva ? doc : f);
    const real = ruta ? path.posix.normalize(path.posix.join(base, decodeURIComponent(ruta))) : (esNueva ? doc : f);
    if (ruta && !existsSync(real)) return enlace;
    const origen = DOCS.find((x) => real === x || real === traducida(x, idioma)) ?? real;
    const final = DOCS.includes(origen) && existsSync(traducida(origen, idioma)) ? traducida(origen, idioma) : origen;
    let ancla = a && decodeURIComponent(a);
    if (ancla && final !== origen) {
      const i = anclasEnOrden(origen).indexOf(ancla);
      if (i >= 0 && !partesDe(final).anclas.has(ancla)) ancla = anclasEnOrden(final)[i] ?? ancla;
    }
    const nueva = final === f && a ? '' : path.posix.relative(path.posix.dirname(f), final) + (ruta.endsWith('/') ? '/' : '');
    return nueva + (a ? `#${ancla}` : '');
  };
  // Lo que está entre ``` no se toca.
  return texto.split(/(^[ \t>]*```[^\n]*\n[\s\S]*?^[ \t>]*```[ \t]*$)/m).map((parte, i) => (i % 2 ? parte : parte
    .replace(/\]\(([^)\s]+)\)/g, (_, e) => `](${cambia(e)})`)
    .replace(/(src|href)="([^"]+)"/g, (_, k, e) => `${k}="${cambia(e)}"`))).join('');
}

if (args.includes('--barra')) {
  for (const doc of DOCS) {
    const t = leer(doc); const linea = barra(doc, 'es');
    if (ES_BARRA.test(t)) writeFileSync(doc, t.replace(ES_BARRA, linea));
    else writeFileSync(doc, t.replace(/^(# .+)\n+/m, `$1\n\n${linea}\n\n`));
  }
  console.log(`Barra de idiomas al día en ${DOCS.length} documentos.`);
  process.exit(0);
}

let fallas = 0; let bien = 0;
for (const doc of DOCS) for (const idioma of IDIOMAS) {
  const f = traducida(doc, idioma);
  if (pedidos.length ? !pedidos.includes(f) : soloIdioma && soloIdioma !== idioma) continue;
  if (!existsSync(f)) { console.log(`✗ ${f}: no existe`); fallas++; continue; }
  const marca = `<!-- fuente: ${doc} ${huella(doc)} -->\n`;
  let t = leer(f);
  if (sellar) {
    const esNueva = !SELLO.test(t);
    const linea = barra(doc, idioma);
    t = acomodaEnlaces(limpio(t), doc, idioma, esNueva);
    t = marca + t.replace(/^(# .+)\n+/m, `$1\n\n${linea}\n\n`);
    writeFileSync(f, t); guardadas.delete(f);
  }
  const errores = [];
  if (t.includes('\uFFFD') || /[\u200B\u200E\u200F\u202A-\u202E\uFEFF]/.test(t)) errores.push('hay símbolos invisibles o dañados');
  if (!t.startsWith(marca)) errores.push('el original cambió después de traducir (o falta --sellar)');
  if (!t.includes(barra(doc, idioma))) errores.push('falta la barra de idiomas');
  const O = partesDe(doc); const T = partesDe(f);
  if (O.titulos.map((x) => x.nivel).join() !== T.titulos.map((x) => x.nivel).join()) {
    const i = O.titulos.findIndex((x, j) => x.nivel !== T.titulos[j]?.nivel);
    errores.push(`títulos: ${O.titulos.length} en español y ${T.titulos.length} aquí; el primero distinto es el ${i + 1} (${O.titulos[i]?.ancla ?? 'sobra al final'})`);
  }
  const eo = O.enlaces.map((e) => destino(e, doc, 'es')); const et = T.enlaces.map((e) => destino(e, f, idioma));
  errores.push(...diferencia(eo.map((e) => e.comun), et.map((e) => e.comun)).map((d) => `enlace ${d}`));
  T.enlaces.forEach((e, i) => {
    const d = et[i];
    if (e.startsWith('#')) { if (!T.anclas.has(decodeURIComponent(e.slice(1)))) errores.push(`ancla sin título: ${e}`); return; }
    if (!d.real) return;
    if (d.deberia && existsSync(d.deberia)) errores.push(`este enlace debe ir a la traducción ${d.deberia}: ${e}`);
    if (!existsSync(d.real)) errores.push(`enlace roto: ${e}`);
    else if (d.ancla && d.real.endsWith('.md') && !partesDe(d.real).anclas.has(decodeURIComponent(d.ancla))) errores.push(`ancla que no existe en ${d.real}: #${decodeURIComponent(d.ancla)}`);
  });
  errores.push(...diferencia(O.enLinea, T.enLinea).map((d) => `código en línea ${d}`));
  if (O.filas.join() !== T.filas.join()) {
    const i = O.filas.findIndex((x, j) => x !== T.filas[j]);
    errores.push(`tablas: ${O.filas.length} renglones en español y ${T.filas.length} aquí; el primero distinto es el ${i + 1}`);
  }
  if (O.codigo.length !== T.codigo.length) errores.push(`bloques de código: ${O.codigo.length} en español y ${T.codigo.length} aquí`);
  else O.codigo.forEach((b, i) => { const d = diferencia(ordenes(b), ordenes(T.codigo[i])); if (d.length) errores.push(`bloque de código ${i + 1}: ${d.slice(0, 3).join(' · ')}`); });
  if (errores.length) { fallas++; console.log(`✗ ${f}`); errores.slice(0, 30).forEach((e) => console.log(`   ${e}`)); if (errores.length > 30) console.log(`   … y ${errores.length - 30} más`); } else bien++;
}
console.log(`Traducciones en orden: ${bien}. Con pendientes: ${fallas}.`);
process.exit(fallas ? 1 : 0);
