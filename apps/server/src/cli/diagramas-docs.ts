// Revisa que cada diagrama Mermaid de README.md y docs/ se pueda dibujar.
//
// GitHub dibuja los bloques ```mermaid con la misma biblioteca; si uno trae un
// error (por ejemplo un ";" dentro del texto de un sequenceDiagram, que corta
// la línea), en GitHub sale "Parse error" en lugar del diagrama. Este script
// usa mermaid.parse() (el mismo analizador) sobre cada bloque y falla con el
// archivo, la línea y el error, para que no llegue a main nada roto.
//
// Además revisa cosas que también se ven mal en GitHub:
//   - bloques de código ``` abiertos y nunca cerrados;
//   - tablas cuyas filas no tienen el mismo número de columnas que el encabezado.
//
// Uso: pnpm docs:diagramas
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { JSDOM } from 'jsdom';
import { IDIOMAS_DOCS } from '../docs/lectura.js';

const raiz = join(import.meta.dirname, '../../../..');

/** README.md, sus traducciones y todos los .md de docs/, traducciones incluidas (sin la carpeta de capturas bajadas). */
function archivos(): string[] {
  const salida = [join(raiz, 'README.md')];
  // Las traducciones del README (README.en.md…); las de docs/<idioma>/ entran con el recorrido de abajo.
  for (const i of IDIOMAS_DOCS) if (existsSync(join(raiz, `README.${i}.md`))) salida.push(join(raiz, `README.${i}.md`));
  const recorrer = (dir: string) => {
    for (const nombre of readdirSync(dir)) {
      const ruta = join(dir, nombre);
      if (statSync(ruta).isDirectory()) { if (nombre !== 'img') recorrer(ruta); }
      else if (nombre.endsWith('.md')) salida.push(ruta);
    }
  };
  recorrer(join(raiz, 'docs'));
  return salida;
}

/** Cuenta columnas de una fila de tabla, sin contar "\|" escapados ni los de `código`. */
function columnas(fila: string): number {
  const sinCodigo = fila.replace(/`[^`]*`/g, 'x').replace(/\\\|/g, 'x');
  return sinCodigo.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').length;
}

async function main() {
  // mermaid necesita un DOM; jsdom basta para analizar (no para dibujar píxeles).
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  Object.assign(globalThis, { window: dom.window, document: dom.window.document });
  const { default: mermaid } = await import('mermaid');
  mermaid.initialize({ startOnLoad: false });

  const problemas: string[] = [];
  let diagramas = 0;
  for (const archivo of archivos()) {
    const rel = relative(raiz, archivo);
    const lineas = readFileSync(archivo, 'utf8').split('\n');
    let enBloque: { tipo: string; desde: number; texto: string[] } | null = null;
    let tabla: { columnas: number } | null = null;
    for (let i = 0; i < lineas.length; i++) {
      const l = lineas[i]!;
      const cerco = /^\s*(```+|~~~+)\s*([\w-]*)/.exec(l);
      if (enBloque) {
        if (cerco && !cerco[2]) {
          if (enBloque.tipo === 'mermaid') {
            diagramas++;
            try {
              await mermaid.parse(enBloque.texto.join('\n'));
            } catch (e) {
              const msg = (e as Error).message.split('\n').slice(0, 3).join(' ');
              problemas.push(`${rel}:${enBloque.desde + 1} diagrama que no se dibuja: ${msg}`);
            }
          }
          enBloque = null;
        } else enBloque.texto.push(l);
        continue;
      }
      if (cerco) { enBloque = { tipo: cerco[2] ?? '', desde: i, texto: [] }; tabla = null; continue; }
      // Tablas: la segunda línea |---|---| fija cuántas columnas debe tener cada fila.
      if (/^\s*\|.*\|\s*$/.test(l)) {
        if (!tabla && /^\s*\|[\s:|-]+\|\s*$/.test(lineas[i + 1] ?? '')) tabla = { columnas: columnas(l) };
        else if (tabla && columnas(l) !== tabla.columnas && !/^\s*\|[\s:|-]+\|\s*$/.test(l)) {
          problemas.push(`${rel}:${i + 1} fila de tabla con ${columnas(l)} columnas; el encabezado tiene ${tabla.columnas}`);
        }
      } else tabla = null;
    }
    if (enBloque) problemas.push(`${rel}:${enBloque.desde + 1} bloque de código abierto que nunca se cierra`);
  }
  if (problemas.length) {
    console.error(`Se ven mal en GitHub (${problemas.length}):\n` + problemas.map((p) => `  - ${p}`).join('\n'));
    console.error('\nPista: en sequenceDiagram el ";" y el "#" dentro del texto cortan la línea; usa "," o escríbelo como #59; / #35;.');
    process.exit(1);
  }
  console.log(`Diagramas revisados: ${diagramas}. Todos se dibujan. Tablas y bloques en orden.`);
}

await main();
