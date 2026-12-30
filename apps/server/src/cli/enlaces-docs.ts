// Revisa los enlaces internos de la documentación: que cada archivo enlazado
// exista y que cada ancla (#seccion) apunte a un título que exista.
//
// Qué revisa:
//   - README.md (y sus traducciones README.<idioma>.md) y todos los .md de
//     docs/, también las traducciones de docs/<idioma>/ (salvo docs/img/, que son capturas),
//     más lo que se lee primero: AGENTS.md, CLAUDE.md, MAPA-DEL-REPO.md,
//     llms.txt y el README de cada paquete (apps/*/README.md y native/README.md).
//   - Enlaces [texto](ruta), imágenes ![texto](ruta) y <img src="ruta">.
//   - Anclas a títulos (#71-recibir-mercancía) con la misma regla que usa
//     GitHub para armarlas, y anclas puestas a mano con <a id="...">.
//   - Capturas enlazadas a la rama `capturas`: que el nombre siga la forma
//     <variante>/<tamaño>/<nombre>.png y, si hay una copia local (docs/img/ de
//     `pnpm capturas:bajar`, o la rama capturas ya bajada con git), que exista.
//   - Bloques mermaid: que empiecen con un tipo de diagrama conocido.
// No revisa enlaces a internet (pueden caerse sin que sea culpa del proyecto).
//
// Uso: pnpm docs:enlaces   (sale con código 1 si encuentra un enlace roto)
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { IDIOMAS_DOCS } from '../docs/lectura.js';

// Raíz del repositorio: este archivo vive en apps/server/src/cli/.
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const CAPTURAS_URL = 'https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/';
const VARIANTES = ['estandar', 'farmacia', 'frio', 'moda', 'refacciones'];
const TAMANOS = ['escritorio', 'tableta', 'celular'];
const TIPOS_MERMAID = ['flowchart', 'graph', 'sequenceDiagram', 'stateDiagram-v2', 'stateDiagram', 'erDiagram', 'classDiagram', 'gantt', 'journey', 'pie'];

const errores: string[] = [];
const avisos: string[] = [];

/** Todos los .md a revisar: README.md, lo que se lee primero, los README de paquetes y docs/ completo (sin docs/img/). */
function archivosMarkdown(): string[] {
  const lista = [path.join(RAIZ, 'README.md')];
  // Las traducciones del README (README.en.md…) también: sus enlaces llevan a docs/<idioma>/.
  for (const i of IDIOMAS_DOCS) if (existsSync(path.join(RAIZ, `README.${i}.md`))) lista.push(path.join(RAIZ, `README.${i}.md`));
  for (const f of ['AGENTS.md', 'CLAUDE.md', 'MAPA-DEL-REPO.md', 'llms.txt', 'native/README.md']) {
    if (existsSync(path.join(RAIZ, f))) lista.push(path.join(RAIZ, f));
  }
  for (const d of readdirSync(path.join(RAIZ, 'apps'))) {
    const leeme = path.join(RAIZ, 'apps', d, 'README.md');
    if (existsSync(leeme)) lista.push(leeme);
  }
  const recorrer = (dir: string) => {
    for (const nombre of readdirSync(dir)) {
      const ruta = path.join(dir, nombre);
      if (statSync(ruta).isDirectory()) {
        if (ruta !== path.join(RAIZ, 'docs', 'img')) recorrer(ruta);
      } else if (nombre.endsWith('.md')) {
        lista.push(ruta);
      }
    }
  };
  recorrer(path.join(RAIZ, 'docs'));
  return lista;
}

/** Quita los bloques de código (``` ... ```) para no leer enlaces de ejemplo. Devuelve líneas con su número. */
function lineasFueraDeCodigo(texto: string): { n: number; linea: string; mermaid?: string }[] {
  const salida: { n: number; linea: string; mermaid?: string }[] = [];
  const lineas = texto.split('\n');
  let enCodigo = false;
  let esMermaid = false;
  let primeraMermaid = '';
  lineas.forEach((linea, i) => {
    const valla = linea.trim().startsWith('```');
    if (valla && !enCodigo) {
      enCodigo = true;
      esMermaid = linea.trim() === '```mermaid';
      primeraMermaid = '';
      return;
    }
    if (valla && enCodigo) {
      enCodigo = false;
      if (esMermaid) salida.push({ n: i + 1, linea: '', mermaid: primeraMermaid });
      return;
    }
    if (enCodigo) {
      if (esMermaid && !primeraMermaid && linea.trim()) primeraMermaid = linea.trim();
      return;
    }
    // También se quita el código en línea (`...`), que puede traer corchetes.
    salida.push({ n: i + 1, linea: linea.replace(/`[^`]*`/g, '``') });
  });
  return salida;
}

/** Ancla de un título con la regla de GitHub: minúsculas, sin signos, espacios a guiones. */
function anclaDeTitulo(titulo: string): string {
  const texto = titulo
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1') // imágenes: su texto
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // enlaces: su texto
    .replace(/<[^>]+>/g, '') // etiquetas HTML
    .replace(/[`*]/g, '') // código y negritas
    .trim()
    .toLowerCase();
  // Se conservan letras, números, guion bajo, guion y espacio (como GitHub).
  return texto.replace(/[^\p{L}\p{N}\p{M}_\- ]/gu, '').replace(/ /g, '-');
}

/** Anclas que existen en un archivo .md (títulos con su número si se repiten, y <a id>). */
const cacheAnclas = new Map<string, Set<string>>();
function anclasDe(archivo: string): Set<string> {
  const guardadas = cacheAnclas.get(archivo);
  if (guardadas) return guardadas;
  const anclas = new Set<string>();
  const vistas = new Map<string, number>();
  let enCodigo = false;
  for (const linea of readFileSync(archivo, 'utf8').split('\n')) {
    if (linea.trim().startsWith('```')) enCodigo = !enCodigo;
    if (enCodigo) continue;
    const titulo = /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(linea);
    if (titulo) {
      const base = anclaDeTitulo(titulo[1]!);
      const veces = vistas.get(base) ?? 0;
      anclas.add(veces === 0 ? base : `${base}-${veces}`);
      vistas.set(base, veces + 1);
    }
    for (const m of linea.matchAll(/<a\s+(?:id|name)="([^"]+)"/g)) anclas.add(m[1]!);
  }
  cacheAnclas.set(archivo, anclas);
  return anclas;
}

/** Lista de capturas disponible localmente, o null si no hay copia local. */
function capturasLocales(): Set<string> | null {
  const img = path.join(RAIZ, 'docs', 'img');
  if (existsSync(img)) {
    const lista = new Set<string>();
    for (const v of readdirSync(img)) {
      if (!statSync(path.join(img, v)).isDirectory()) continue;
      for (const t of readdirSync(path.join(img, v))) {
        if (!statSync(path.join(img, v, t)).isDirectory()) continue;
        for (const n of readdirSync(path.join(img, v, t))) lista.add(`${v}/${t}/${n}`);
      }
    }
    return lista;
  }
  try {
    const salida = execFileSync('git', ['ls-tree', '-r', '--name-only', 'refs/remotes/origin/capturas'], { cwd: RAIZ, stdio: ['ignore', 'pipe', 'ignore'] });
    return new Set(salida.toString().split('\n').filter(Boolean));
  } catch {
    return null;
  }
}

const capturas = capturasLocales();
let revisados = 0;
let capturasRevisadas = 0;
let diagramas = 0;

for (const archivo of archivosMarkdown()) {
  const relativo = path.relative(RAIZ, archivo);
  const texto = readFileSync(archivo, 'utf8');
  for (const { n, linea, mermaid } of lineasFueraDeCodigo(texto)) {
    if (mermaid !== undefined) {
      diagramas++;
      const tipo = mermaid.split(/\s+/)[0] ?? '';
      if (!TIPOS_MERMAID.includes(tipo)) errores.push(`${relativo}:${n}: el bloque mermaid no empieza con un tipo de diagrama conocido ("${mermaid}")`);
      continue;
    }
    const destinos = [
      ...[...linea.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)].map((m) => m[1]!),
      ...[...linea.matchAll(/<img[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]!),
    ];
    for (const destino of destinos) {
      // Capturas en la rama capturas.
      if (destino.startsWith(CAPTURAS_URL)) {
        capturasRevisadas++;
        const nombre = destino.slice(CAPTURAS_URL.length).replace(/\?raw=true$/, '');
        const [v, t, png] = nombre.split('/');
        if (!v || !t || !png || !VARIANTES.includes(v) || !TAMANOS.includes(t) || !png.endsWith('.png')) {
          errores.push(`${relativo}:${n}: captura con forma inválida: ${nombre}`);
        } else if (capturas && !capturas.has(nombre)) {
          const msg = `${relativo}:${n}: la captura ${nombre} no existe en la rama capturas`;
          // En el CI de cada push las capturas nuevas todavía no existen: se
          // publican al pasar a main, y el flujo Capturas hace esta revisión
          // estricta al terminar. Con DOCS_CAPTURAS_FALTANTES=aviso solo se avisa.
          if (process.env.DOCS_CAPTURAS_FALTANTES === 'aviso') avisos.push(msg);
          else errores.push(msg);
        }
        continue;
      }
      // Enlaces externos y correos: no se revisan.
      if (/^[a-z]+:/i.test(destino)) continue;
      revisados++;
      const [rutaCruda, ancla] = destino.split('#') as [string, string | undefined];
      const ruta = decodeURIComponent(rutaCruda.split('?')[0]!);
      const objetivo = ruta ? path.resolve(path.dirname(archivo), ruta) : archivo;
      if (!existsSync(objetivo)) {
        errores.push(`${relativo}:${n}: no existe ${ruta}`);
        continue;
      }
      if (ancla && objetivo.endsWith('.md')) {
        const buscada = decodeURIComponent(ancla).toLowerCase();
        if (!anclasDe(objetivo).has(buscada)) {
          errores.push(`${relativo}:${n}: el ancla #${ancla} no existe en ${path.relative(RAIZ, objetivo)}`);
        }
      }
    }
  }
}

if (avisos.length) {
  console.log(`${avisos.length} captura(s) todavía no publicada(s) (se revisan en el flujo Capturas al pasar a main):`);
  for (const a of avisos) console.log(`::warning::${a}`);
}
console.log(`Enlaces internos revisados: ${revisados}. Capturas: ${capturasRevisadas}${capturas ? '' : ' (solo la forma: no hay copia local de la rama capturas)'}. Diagramas mermaid: ${diagramas}.`);
if (errores.length) {
  console.log(`\n${errores.length} enlace(s) roto(s):`);
  for (const e of errores) console.log(`  ${e}`);
  process.exit(1);
}
console.log('Todo en orden.');
