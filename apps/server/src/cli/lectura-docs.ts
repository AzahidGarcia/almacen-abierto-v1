// pnpm docs:lectura → revisa que el proyecto se pueda leer rápido (lo corre el CI en cada rama).
//
// Falla (código 1) si: un paquete de apps/ no tiene README de una pantalla con
// sus secciones, AGENTS.md o CLAUDE.md faltan o nombran rutas que no existen,
// MAPA-DEL-REPO.md o llms.txt quedaron viejos o enlazan algo que no existe, o
// un documento largo no trae su resumen al inicio. Las reglas y los límites
// viven en src/docs/lectura.ts; el porqué, en docs/lectura.md.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { problemasDeLectura } from '../docs/lectura.js';

// Raíz del repositorio: este archivo vive en apps/server/src/cli/.
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const problemas = problemasDeLectura(raiz);
if (problemas.length) {
  console.error(`${problemas.length} problema(s) de lectura rápida:`);
  for (const p of problemas) console.error(`  - ${p}`);
  process.exitCode = 1;
} else {
  console.log('Lectura rápida en orden: README por paquete, AGENTS.md, CLAUDE.md, MAPA-DEL-REPO.md, llms.txt y resúmenes.');
}
