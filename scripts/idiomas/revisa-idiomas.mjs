// Revisa que cada README traducido diga lo mismo que README.md (español), sin
// tocar nada de lo que la computadora lee: código, rutas, enlaces y tablas.
//
// Uso:  node scripts/idiomas/revisa-idiomas.mjs            (revisa todos)
//       node scripts/idiomas/revisa-idiomas.mjs README.ja.md
//       node scripts/idiomas/revisa-idiomas.mjs --sellar   (después de traducir)
//
// Cada traducción guarda en su primera línea la huella del original con que se
// hizo. Si README.md cambia, el aviso dice qué idiomas hay que poner al día.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const IDIOMAS = ['en', 'zh-CN', 'ja', 'pt-BR', 'de'];
const BARRA = /^\*\*Español\*\*|^\[Español\]/m;
const args = process.argv.slice(2);
const sellar = args.includes('--sellar');
const elegidos = args.filter((a) => a.endsWith('.md'));
const archivos = elegidos.length ? elegidos : IDIOMAS.map((i) => `README.${i}.md`);

const sinBarra = (t) => t.split('\n').filter((l) => !BARRA.test(l)).join('\n');
const original = sinBarra(readFileSync('README.md', 'utf8'));
const huella = createHash('sha256').update(original).digest('hex').slice(0, 12);

// Ancla que GitHub arma a partir de un título.
const ancla = (t) => t.replace(/`/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_]{1,2}([^*_]+)[*_]{1,2}/g, '$1')
  .trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '').replace(/\s/g, '-');

// Separa un README en las piezas que se comparan.
function partes(texto) {
  const codigo = [];
  const resto = texto.replace(/^```[^\n]*\n[\s\S]*?^```/gm, (b) => { codigo.push(b); return '\u0000'; });
  const titulos = [...resto.matchAll(/^(#{1,6})\s+(.+)$/gm)].map((m) => ({ nivel: m[1].length, ancla: ancla(m[2]) }));
  const enlaces = [...resto.matchAll(/\]\(([^)\s]+)\)|(?:src|href)="([^"]+)"/g)].map((m) => m[1] ?? m[2]);
  const enLinea = [...resto.matchAll(/(`+)([^`\n]+(?:\n[^`\n]+)?)\1/g)].map((m) => m[2].replace(/\s+/g, ' '));
  const filas = resto.split('\n').filter((l) => /^\s*\|.*\|\s*$/.test(l)).map((l) => l.replace(/`[^`]*`/g, '').replace(/\\\|/g, '').split('|').length);
  return { codigo, titulos, enlaces, enLinea, filas, resto };
}
// Del código solo se comparan los renglones que no son comentario ni texto de diagrama.
const ordenes = (b) => (/^```mermaid/.test(b) ? [String(b.split('\n').length)] : b.split('\n').filter((l) => !/^\s*(#|\/\/|--|;)/.test(l)).map((l) => l.replace(/\s+(#|\/\/)\s.*$/, '').trimEnd()));
const cuenta = (l) => l.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map());
function diferencia(a, b) {
  const x = cuenta(a); const y = cuenta(b); const d = [];
  for (const [k, n] of x) if ((y.get(k) ?? 0) < n) d.push(`falta: ${k}`);
  for (const [k, n] of y) if ((x.get(k) ?? 0) < n) d.push(`sobra: ${k}`);
  return d;
}

const O = partes(original);
let fallas = 0;
for (const f of archivos) {
  if (!existsSync(f)) { console.log(`✗ ${f}: no existe`); fallas++; continue; }
  let t = readFileSync(f, 'utf8');
  if (sellar) { t = t.replace(/^<!-- fuente:.*-->\n/, ''); t = `<!-- fuente: README.md ${huella} -->\n${t}`; writeFileSync(f, t); }
  const errores = [];
  if (t.includes('\uFFFD') || /[\u200B-\u200F\u202A-\u202E\uFEFF]/.test(t)) errores.push('hay símbolos invisibles o dañados');
  if (!t.startsWith(`<!-- fuente: README.md ${huella} -->`)) errores.push('el original cambió después de traducir (o falta --sellar)');
  if (!BARRA.test(t)) errores.push('falta la barra de idiomas');
  const T = partes(sinBarra(t.replace(/^<!-- fuente:.*-->\n/, '')));
  if (O.titulos.map((x) => x.nivel).join() !== T.titulos.map((x) => x.nivel).join()) errores.push(`títulos: ${O.titulos.length} en español, ${T.titulos.length} aquí, o distinto nivel`);
  const fuera = (l) => l.filter((e) => !e.startsWith('#'));
  errores.push(...diferencia(fuera(O.enlaces), fuera(T.enlaces)).map((d) => `enlace ${d}`));
  errores.push(...diferencia(O.enLinea, T.enLinea).map((d) => `código en línea ${d}`));
  if (O.filas.join() !== T.filas.join()) errores.push(`tablas: ${O.filas.length} renglones en español, ${T.filas.length} aquí, o distinto número de columnas`);
  if (O.codigo.length !== T.codigo.length) errores.push(`bloques de código: ${O.codigo.length} y ${T.codigo.length}`);
  else O.codigo.forEach((b, i) => { const d = diferencia(ordenes(b), ordenes(T.codigo[i])); if (d.length) errores.push(`bloque de código ${i + 1}: ${d.slice(0, 3).join(' · ')}`); });
  // Las anclas (#seccion) deben existir en la propia traducción.
  const anclas = new Set(); const vistas = new Map();
  for (const x of T.titulos) { const n = vistas.get(x.ancla) ?? 0; vistas.set(x.ancla, n + 1); anclas.add(n ? `${x.ancla}-${n}` : x.ancla); }
  for (const m of T.resto.matchAll(/<a (?:id|name)="([^"]+)"/g)) anclas.add(m[1]); // anclas puestas a mano
  for (const e of T.enlaces.filter((l) => l.startsWith('#'))) if (!anclas.has(decodeURIComponent(e.slice(1)))) errores.push(`ancla sin título: ${e}`);
  if (O.enlaces.filter((l) => l.startsWith('#')).length !== T.enlaces.filter((l) => l.startsWith('#')).length) errores.push('distinto número de enlaces internos');
  if (errores.length) { fallas++; console.log(`✗ ${f}`); errores.slice(0, 25).forEach((e) => console.log(`   ${e}`)); } else console.log(`✓ ${f}`);
}
process.exit(fallas ? 1 : 0);
