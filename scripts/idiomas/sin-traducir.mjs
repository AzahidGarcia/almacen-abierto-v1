// Busca texto visible escrito directo en el código, sin pasar por el traductor.
//   node scripts/idiomas/sin-traducir.mjs [--paquete web]
// Termina con error si encuentra algo. Lo que de verdad no se traduce va en
// excepciones.json (archivo → texto → razón); también se vale el comentario
// "sin-traducir: razón" al final de la línea.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { RAIZ, analizar, archivosDe, leerJson, lineaDe, paquetesPedidos, visibles } from './lib.mjs';

const excepciones = leerJson(path.join(RAIZ, 'scripts/idiomas/excepciones.json'));
const usadas = new Set();
let total = 0;
for (const p of paquetesPedidos()) {
  let n = 0;
  for (const archivo of archivosDe(p)) {
    const rel = path.relative(RAIZ, archivo).split(path.sep).join('/');
    const permitidos = excepciones[rel] ?? {};
    if (permitidos['*']) {
      usadas.add(`${rel}\n*`);
      continue;
    }
    if (archivo.endsWith('.html')) {
      // HTML estático: todo texto debe ir en un elemento con data-t.
      const html = readFileSync(archivo, 'utf8').replace(/<!--[\s\S]*?-->|<(script|style)[\s\S]*?<\/\1>/g, '');
      for (const x of html.matchAll(/<(\w+)([^>]*)>([^<]*\p{L}{2,}[^<]*)/gu)) {
        if (/\sdata-t(\s|$)/.test(x[2])) continue;
        const texto = x[3].replace(/\s+/g, ' ').trim();
        if (permitidos[texto]) usadas.add(`${rel}\n${texto}`);
        else {
          n++;
          console.log(`${rel} [html] ${texto}`);
        }
      }
      continue;
    }
    const sf = analizar(archivo);
    const lineas = sf.text.split('\n');
    for (const v of visibles(sf)) {
      const linea = lineaDe(sf, v.nodo);
      if (permitidos[v.texto]) usadas.add(`${rel}\n${v.texto}`);
      else if (!/sin-traducir:/.test(lineas[linea - 1])) {
        n++;
        console.log(`${rel}:${linea} [${v.clase}] ${v.texto}`);
      }
    }
  }
  console.log(`${p}: ${n} sin traducir`);
  total += n;
  for (const [rel, textos] of Object.entries(excepciones)) {
    if (!archivosDe(p).some((a) => path.relative(RAIZ, a).split(path.sep).join('/') === rel)) continue;
    for (const x of Object.keys(textos)) if (!usadas.has(`${rel}\n${x}`)) console.log(`  aviso: excepción que ya no se usa en ${rel}: ${x}`);
  }
}
process.exit(total ? 1 : 0);
