// Revisa los catálogos contra el código.
//   node scripts/idiomas/revisa-textos.mjs [--paquete web] [--sobrantes]
// Faltantes y sobrantes solo se cuentan (lo que falta sale en español). Termina
// con error por lo que sí rompe: variables, marcas <1> o formas plurales distintas.
import { existsSync } from 'node:fs';
import { IDIOMAS, VARIANTES, extraer, leerJson, paquetesPedidos, rutaCatalogo, sinTraducir } from './lib.mjs';

const args = process.argv.slice(2);
const variables = (s) => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]))].sort().join(',');
const marcas = (s) => [...s.matchAll(/<\/?\d+\/?>/g)].map((x) => x[0]).sort().join('');
const errores = [];

for (const p of paquetesPedidos(args)) {
  const { textos, problemas } = extraer(p);
  errores.push(...problemas);
  const total = Object.keys(textos).length;
  for (const idioma of [...IDIOMAS, ...Object.keys(VARIANTES)]) {
    const ruta = rutaCatalogo(p, idioma);
    if (!existsSync(ruta)) {
      errores.push(`${p}/${idioma}: no existe el catálogo.`);
      continue;
    }
    const cat = leerJson(ruta);
    const llaves = Object.keys(cat).filter((k) => !sinTraducir(cat[k])); // en blanco = falta
    const sobrantes = llaves.filter((k) => !textos[k]);
    const faltan = total - (llaves.length - sobrantes.length);
    console.log(`${p}/${idioma}: ${llaves.length - sobrantes.length} de ${total}${idioma in VARIANTES ? ' (variante: solo lo distinto)' : `, faltan ${faltan}`}${sobrantes.length ? `, sobran ${sobrantes.length}` : ''}`);
    if (args.includes('--sobrantes')) sobrantes.forEach((k) => console.log(`  sobra: ${k}`));
    if (llaves.some((k, i) => i && llaves[i - 1] > k)) console.log(`  aviso: ${p}/${idioma} no está en orden alfabético.`);
    for (const k of llaves) {
      if (!textos[k]) continue;
      const mal = (x) => errores.push(`${p}/${idioma}: ${x}\n    ${k}`);
      const v = cat[k];
      if (textos[k].plural) {
        const formas = new Intl.PluralRules(idioma).resolvedOptions().pluralCategories;
        if (typeof v !== 'object' || v === null) {
          mal('es un plural: necesita un objeto con las formas.');
          continue;
        }
        // Solo «other» es obligatoria: «many» (portugués, millones) cae a ella.
        if (typeof v.other !== 'string') mal('falta la forma «other».');
        for (const c of formas) if (c !== 'many' && typeof v[c] !== 'string') mal(`falta la forma «${c}».`);
        for (const [c, s] of Object.entries(v)) {
          if (!formas.includes(c)) mal(`la forma «${c}» no existe en ese idioma.`);
          // En singular se vale no escribir el número ("un pedido"), nunca inventar una variable.
          const sobra = variables(String(s)).split(',').filter((x) => x && !variables(k).split(',').includes(x));
          if (sobra.length) mal(`variable desconocida: ${sobra.join(', ')}`);
          if (c === 'other' && variables(String(s)) !== variables(k)) mal(`variables distintas: {${variables(k)}} y {${variables(String(s))}}`);
        }
      } else if (typeof v !== 'string') mal('debe ser un texto.');
      else {
        const original = k.split('||')[0];
        if (variables(original) !== variables(v)) mal(`variables distintas: {${variables(original)}} y {${variables(v)}}`);
        if (marcas(original) !== marcas(v)) mal(`marcas distintas: ${marcas(original)} y ${marcas(v)}`);
      }
    }
  }
}
if (errores.length) {
  console.error(`\n${errores.length} errores:\n${errores.join('\n')}`);
  process.exit(1);
}
