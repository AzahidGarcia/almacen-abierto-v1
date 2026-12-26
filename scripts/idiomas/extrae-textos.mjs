// Junta todos los textos que pasan por el traductor.
//   node scripts/idiomas/extrae-textos.mjs [--paquete web,server]          escribe textos.<paquete>.json
//   node scripts/idiomas/extrae-textos.mjs --faltan ja [--paquete web]     imprime el JSON de lo que falta traducir
//   node scripts/idiomas/extrae-textos.mjs --unir ja traducido.json --paquete web     agrega esas traducciones al catálogo, en orden
// Hay un archivo por paquete (y no uno solo) para que dos ramas no choquen.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { RAIZ, extraer, leerJson, ordenar, paquetesPedidos, rutaCatalogo, sinTraducir } from './lib.mjs';

const args = process.argv.slice(2);
const i = args.indexOf('--faltan');
const idioma = i === -1 ? null : args[i + 1];

// --unir: un solo paquete. Lo que viene en blanco se ignora; lo demás gana sobre lo que había.
const u = args.indexOf('--unir');
if (u !== -1) {
  const paquetes = paquetesPedidos(args);
  if (!args.includes('--paquete') || paquetes.length !== 1) {
    console.error('Con --unir di un solo paquete: --paquete web');
    process.exit(1);
  }
  const ruta = rutaCatalogo(paquetes[0], args[u + 1]);
  const nuevas = Object.fromEntries(Object.entries(leerJson(path.resolve(args[u + 2]))).filter(([, v]) => !sinTraducir(v)));
  writeFileSync(ruta, `${JSON.stringify(ordenar({ ...leerJson(ruta), ...nuevas }), null, 1)}\n`);
  console.log(`${Object.keys(nuevas).length} traducciones → ${path.relative(RAIZ, ruta)}`);
  process.exit(0);
}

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
    for (const [k, v] of Object.entries(textos)) if (sinTraducir(cat[k])) (faltan[p] ??= {})[k] = v.plural ? formas : '';
  } else {
    const salida = Object.fromEntries(Object.entries(textos).map(([k, v]) => [k, v.archivos]));
    const ruta = path.join(RAIZ, `scripts/idiomas/textos.${p}.json`);
    writeFileSync(ruta, `${JSON.stringify(salida, null, 1)}\n`);
    console.log(`${p}: ${Object.keys(textos).length} textos → ${path.relative(RAIZ, ruta)}`);
  }
}
// Un solo paquete: sale con la misma forma que el catálogo. Varios: uno dentro de otro.
const pedidos = Object.values(faltan);
if (idioma) console.log(JSON.stringify(args.includes('--paquete') && paquetesPedidos(args).length === 1 ? (pedidos[0] ?? {}) : faltan, null, 1));
if (mal) process.exitCode = 1;
