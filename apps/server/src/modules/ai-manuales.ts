// Búsqueda en los manuales para que el asistente guíe paso a paso.
//
// Lee los .md de docs/manuales y docs/referencia (la referencia de comandos se
// genera sola), los parte por títulos (#, ##, ###) y busca por palabras: sin
// base de datos de vectores ni servicios externos, para que funcione igual con
// cualquier proveedor y sin red. Lo que se encuentra se manda al modelo como
// DATO (entre <datos>), nunca como instrucción.
//
// Dónde busca: la variable DOCS_DIR o, si no está, la carpeta docs/ del repo.
// En la imagen de Docker los manuales se copian a /app/docs (ver Dockerfile).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface Fragmento {
  /** Ruta relativa a docs/, por ejemplo manuales/usuario/estandar.md */
  fuente: string;
  titulo: string;
  texto: string;
}

interface Seccion extends Fragmento {
  palabras: Set<string>;
  palabrasTitulo: Set<string>;
}

const CARPETAS = ['manuales', 'referencia'];
const MAX_TEXTO = 1500;

// Palabras tan comunes que no ayudan a encontrar nada.
const VACIAS = new Set(['como', 'para', 'que', 'una', 'uno', 'los', 'las', 'del', 'con', 'por', 'hago', 'hacer', 'se', 'el', 'la', 'de', 'en', 'y', 'o', 'un', 'al', 'es', 'mi', 'me', 'lo', 'le', 'su', 'sus', 'paso', 'pasos', 'guia', 'ayudame', 'quiero', 'necesito', 'puedo']);

/** Minúsculas, sin acentos, solo letras y números. */
export function normalizar(texto: string): string[] {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .split(/[^a-z0-9_.]+/).map((w) => w.replace(/^\.+|\.+$/g, '')).filter((w) => w.length > 2 && !VACIAS.has(w));
}

export function docsDir(): string | null {
  const desdeEnv = process.env.DOCS_DIR;
  if (desdeEnv) return existsSync(desdeEnv) ? desdeEnv : null;
  // src/modules o dist/modules → cuatro niveles arriba está la raíz del repo.
  const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
  const docs = path.join(raiz, 'docs');
  return existsSync(docs) ? docs : null;
}

function archivosMd(dir: string): string[] {
  const out: string[] = [];
  for (const nombre of readdirSync(dir)) {
    const p = path.join(dir, nombre);
    if (statSync(p).isDirectory()) out.push(...archivosMd(p));
    else if (nombre.endsWith('.md')) out.push(p);
  }
  return out;
}

/** Parte un .md en secciones por título. */
function secciones(fuente: string, contenido: string): Seccion[] {
  const out: Seccion[] = [];
  let titulo = fuente;
  let lineas: string[] = [];
  const cerrar = () => {
    const texto = lineas.join('\n').trim();
    if (texto) out.push({ fuente, titulo, texto: texto.slice(0, MAX_TEXTO), palabras: new Set(normalizar(texto)), palabrasTitulo: new Set(normalizar(titulo)) });
  };
  for (const l of contenido.split('\n')) {
    const m = l.match(/^#{1,3}\s+(.+)$/);
    if (m) {
      cerrar();
      titulo = m[1]!.trim();
      lineas = [];
    } else lineas.push(l);
  }
  cerrar();
  return out;
}

let indice: Seccion[] | null = null;

/** Arma el índice la primera vez (unos cientos de archivos: tarda milisegundos). */
function cargarIndice(): Seccion[] {
  if (indice) return indice;
  const dir = docsDir();
  indice = [];
  if (!dir) return indice;
  for (const carpeta of CARPETAS) {
    const base = path.join(dir, carpeta);
    if (!existsSync(base)) continue;
    for (const archivo of archivosMd(base)) {
      const fuente = path.relative(dir, archivo).split(path.sep).join('/');
      indice.push(...secciones(fuente, readFileSync(archivo, 'utf8')));
    }
  }
  return indice;
}

/** Para pruebas: vuelve a leer los manuales. */
export function olvidarIndice() {
  indice = null;
}

/** ¿Hay manuales para buscar en este servidor? */
export function hayManuales(): boolean {
  return cargarIndice().length > 0;
}

/**
 * Las secciones que más se parecen a la pregunta. Una palabra en el título
 * pesa tres veces; los manuales de usuario y administración van antes que la
 * referencia técnica cuando empatan.
 */
export function buscarManuales(pregunta: string, max = 4): Fragmento[] {
  const terminos = [...new Set(normalizar(pregunta))];
  if (!terminos.length) return [];
  const puntuadas = cargarIndice().map((s) => {
    let puntos = 0;
    for (const t of terminos) {
      if (s.palabrasTitulo.has(t)) puntos += 3;
      if (s.palabras.has(t)) puntos += 1;
    }
    if (puntos && s.fuente.startsWith('manuales/')) puntos += 0.5;
    return { s, puntos };
  }).filter((x) => x.puntos > 0);
  puntuadas.sort((a, b) => b.puntos - a.puntos);
  return puntuadas.slice(0, max).map(({ s }) => ({ fuente: s.fuente, titulo: s.titulo, texto: s.texto }));
}
