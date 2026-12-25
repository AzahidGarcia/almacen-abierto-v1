// Junta todos los textos que pasan por el traductor.
//   node scripts/idiomas/extrae-textos.mjs [--paquete web,server]          escribe textos.<paquete>.json
//   node scripts/idiomas/extrae-textos.mjs --faltan ja [--paquete web]     imprime el JSON de lo que falta traducir
// Hay un archivo por paquete (y no uno solo) para que dos ramas no choquen.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { RAIZ, extraer, leerJson, paquetesPedidos, rutaCatalogo } from './lib.mjs';

const args = process.argv.slice(2);
const i = args.indexOf('--faltan');
const idioma = i === -1 ? null : args[i + 1];
let mal = false;
const faltan = {};
for (const p of paquetesPedidos(args)) {
  const { textos, problemas } = extraer(p);
  for (const x of problemas) {
    mal = true;
    console.error(x);
  }
  if (idioma) {
    const cat = leerJson(rutaCatalogo(p, idioma));
    // Los plurales salen como objeto: se traduce una forma por cada categoría del idioma.
    const formas = Object.fromEntries(new Intl.PluralRules(idioma).resolvedOptions().pluralCategories.map((c) => [c, '']));
    for (const [k, v] of Object.entries(textos)) if (cat[k] === undefined) (faltan[p] ??= {})[k] = v.plural ? formas : '';
  } else {
    const salida = Object.fromEntries(Object.entries(textos).map(([k, v]) => [k, v.archivos]));
    const ruta = path.join(RAIZ, `scripts/idiomas/textos.${p}.json`);
    writeFileSync(ruta, `${JSON.stringify(salida, null, 1)}\n`);
    console.log(`${p}: ${Object.keys(textos).length} textos → ${path.relative(RAIZ, ruta)}`);
  }
}
if (idioma) console.log(JSON.stringify(faltan, null, 1));
if (mal) process.exitCode = 1;
