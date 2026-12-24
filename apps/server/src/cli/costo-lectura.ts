// Costo de lectura: cuánto hay que leer del repositorio para contestar las
// preguntas típicas de quien llega nuevo (persona o asistente de IA).
//
// Uso: pnpm docs:costo            tabla en la terminal
//      pnpm docs:costo --ruta     además, el camino de archivos de cada pregunta
//      pnpm docs:costo --json     el resultado en JSON (para comparar antes/después)
//
// Método (explicado también en docs/lectura.md):
//   1. Se arma un grafo con los archivos de texto del repositorio (.md, .txt,
//      .ts, .tsx, .yml y package.json). Un archivo "apunta" a otro cuando lo
//      enlaza ([texto](ruta)) o nombra su ruta (por ejemplo `core/bus.ts`).
//   2. Se lee de arriba hacia abajo y solo hasta la línea del puntero que
//      sirve: si el puntero está en la línea 20 de un manual de 3,000 líneas,
//      se cuentan 20 líneas. Un enlace con ancla (#seccion) empieza a leer en
//      ese título.
//   3. Dos lectores:
//        - agente: su herramienta carga CLAUDE.md (y lo que importa con @)
//          completo en cada tarea; ese costo se cuenta siempre.
//        - persona: abre README.md y lee de arriba hacia abajo.
//   4. Para cada pregunta se busca el camino MÁS BARATO (Dijkstra) hasta un
//      archivo que la contesta. Es una cota baja: supone que el lector elige
//      bien cada enlace. Si el camino barato es caro, el real es peor.
//   5. Se mide de dos formas: "hasta el puntero" (lo de arriba) y "archivo
//      completo" (cada archivo del camino se lee entero, como cuando una
//      herramienta abre el archivo y lo regresa todo). La primera es la cota
//      baja; la segunda se parece más a lo que hace un agente con prisa.
//   6. Tokens ≈ caracteres / 4 (aproximación común; cada modelo cuenta distinto).
// Las preguntas y sus respuestas están fijas abajo para medir igual antes y
// después de un cambio en la documentación.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Raíz del repositorio: este archivo vive en apps/server/src/cli/.
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');

/** Dónde está la respuesta: un archivo (llegar basta) o un archivo y la línea que contesta. */
interface Respuesta {
  /** Ruta desde la raíz, o '*.md' para "cualquier documento que tenga la frase". */
  archivo: string;
  /** Si hay frase, hay que leer el archivo hasta la primera línea que la cumple. */
  frase?: RegExp;
}
interface Pregunta { id: string; texto: string; respuestas: Respuesta[] }

// Preguntas típicas y dónde está su respuesta. No cambies estas definiciones
// para mejorar un número: cambian la medida, no la documentación.
const PREGUNTAS: Pregunta[] = [
  {
    id: 'comando', texto: '¿Cómo corre un comando?',
    respuestas: [{ archivo: 'apps/server/src/core/bus.ts' }],
  },
  {
    id: 'ubicacion', texto: '¿Dónde se valida una ubicación?',
    respuestas: [{ archivo: 'apps/server/src/core/location-rules.ts' }, { archivo: 'apps/server/src/core/location-safety.ts' }],
  },
  {
    id: 'flujo-rf', texto: '¿Cómo agrego un flujo RF?',
    respuestas: [
      { archivo: 'apps/server/src/modules/ui.ts' }, // BASE_FLOWS: los flujos de fábrica
      { archivo: 'docs/manuales/tecnico/estandar.md', frase: /^### 17\.2 Un flujo RF/ }, // la receta
    ],
  },
  {
    id: 'equipo', texto: '¿Cómo conecto un equipo?',
    respuestas: [{ archivo: 'docs/manuales/equipos/conectar-un-equipo.md' }],
  },
  {
    id: 'pruebas', texto: '¿Cómo corro las pruebas?',
    // Cualquier documento que diga con qué variable se elige la base de pruebas.
    respuestas: [{ archivo: '*.md', frase: /TEST_(ADMIN_DATABASE_URL|DATABASE_NAME)/ }],
  },
  {
    id: 'terminal', texto: '¿Qué hace el modo terminal?',
    respuestas: [
      { archivo: 'apps/terminal/README.md' },
      { archivo: '*.md', frase: /^#{1,4} .*[Mm]odo terminal/ }, // una sección dedicada en cualquier documento
    ],
  },
];

const EXTENSIONES = ['.md', '.txt', '.ts', '.tsx', '.yml', '.yaml'];

/** Archivos que cuentan: los del repositorio (con git) que son texto útil para leer. */
function archivosDelRepo(): string[] {
  const salida = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: RAIZ, maxBuffer: 64 * 1024 * 1024 });
  return salida.toString().split('\n').filter((f) => {
    if (!f || !existsSync(path.join(RAIZ, f))) return false;
    if (f.endsWith('package.json')) return true; // sus scripts apuntan a los archivos de entrada
    return EXTENSIONES.some((e) => f.endsWith(e));
  });
}

/** Un archivo ya leído: líneas, caracteres acumulados y a qué apunta cada línea. */
interface Archivo {
  lineas: string[];
  acumulado: number[]; // acumulado[i] = caracteres de las líneas 0..i-1
  punteros: { linea: number; destino: string; desde: number }[];
}

const archivos = archivosDelRepo();
const enRepo = new Set(archivos);
const cache = new Map<string, Archivo>();

/** Ancla de un título con la regla de GitHub (igual que docs:enlaces). */
function anclaDeTitulo(titulo: string): string {
  const texto = titulo
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '').replace(/[`*]/g, '').trim().toLowerCase();
  return texto.replace(/[^\p{L}\p{N}\p{M}_\- ]/gu, '').replace(/ /g, '-');
}

/** Línea del título que corresponde a un ancla (0 si no se encuentra: se lee desde arriba). */
function lineaDeAncla(lineas: string[], ancla: string): number {
  const buscada = decodeURIComponent(ancla).toLowerCase();
  const vistas = new Map<string, number>();
  for (let i = 0; i < lineas.length; i++) {
    const t = /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(lineas[i]!);
    if (!t) continue;
    const base = anclaDeTitulo(t[1]!);
    const veces = vistas.get(base) ?? 0;
    vistas.set(base, veces + 1);
    if ((veces === 0 ? base : `${base}-${veces}`) === buscada) return i;
  }
  return 0;
}

/**
 * Convierte lo que se nombró en una línea en un archivo del repositorio.
 * Prueba, en orden: junto al archivo, desde la raíz, desde apps/server y
 * apps/server/src (así se citan en el código), y por último el único archivo
 * que termina igual (solo si el nombre trae una carpeta, para no adivinar).
 * Una carpeta cuenta como su README.md.
 */
function resolver(desde: string, nombre: string): string | null {
  const limpio = nombre.replace(/^\.\//, '').replace(/[.,;:)]+$/, '');
  if (!limpio || limpio.startsWith('http')) return null;
  const candidatos = [
    path.join(path.dirname(desde), limpio), limpio, path.join('apps/server', limpio), path.join('apps/server/src', limpio),
  ].map((c) => path.normalize(c));
  for (const c of candidatos) {
    if (enRepo.has(c)) return c;
    const leeme = path.join(c, 'README.md');
    if (existsSync(path.join(RAIZ, c)) && statSync(path.join(RAIZ, c)).isDirectory() && enRepo.has(leeme)) return leeme;
  }
  if (limpio.includes('/') && /\.\w+$/.test(limpio)) {
    const iguales = archivos.filter((f) => f.endsWith(`/${limpio}`));
    if (iguales.length === 1) return iguales[0]!;
  }
  return null;
}

/** Lee un archivo una sola vez y anota sus punteros. */
function leer(f: string): Archivo {
  const guardado = cache.get(f);
  if (guardado) return guardado;
  const lineas = readFileSync(path.join(RAIZ, f), 'utf8').split('\n');
  const acumulado = [0];
  for (const l of lineas) acumulado.push(acumulado[acumulado.length - 1]! + l.length + 1);
  const punteros: Archivo['punteros'] = [];
  lineas.forEach((linea, i) => {
    const vistos = new Set<string>();
    const anotar = (destino: string | null, desde: number) => {
      if (!destino || destino === f || vistos.has(destino)) return;
      vistos.add(destino);
      punteros.push({ linea: i, destino, desde });
    };
    // Enlaces de Markdown, con o sin ancla.
    for (const m of linea.matchAll(/\]\(([^)\s]+)\)/g)) {
      const [ruta, ancla] = m[1]!.split('#') as [string, string | undefined];
      const destino = ruta ? resolver(f, decodeURIComponent(ruta)) : null;
      const desde = destino && ancla && destino.endsWith('.md') ? lineaDeAncla(leerLineas(destino), ancla) : 0;
      anotar(destino, desde);
    }
    // Rutas nombradas en el texto o en el código: con carpeta, o un archivo con extensión.
    for (const m of linea.matchAll(/[\w@.-]*\/[\w@./-]+|[\w@-]+\.(?:md|txt|ts|tsx|yml|json|sql|sh)\b/g)) {
      anotar(resolver(f, m[0]), 0);
    }
  });
  const leido = { lineas, acumulado, punteros };
  cache.set(f, leido);
  return leido;
}

function leerLineas(f: string): string[] {
  return readFileSync(path.join(RAIZ, f), 'utf8').split('\n');
}

/** Cómo se lee cada archivo del camino: hasta el puntero, o el archivo completo. */
type Modo = 'parcial' | 'completo';
let modo: Modo = 'parcial';

/** Costo de leer de la línea `desde` hasta la línea `hasta` incluida (si está antes, se lee hasta el final y luego desde arriba). */
function tramo(a: Archivo, desde: number, hasta: number): { car: number; lineas: number } {
  if (modo === 'completo') return { car: a.acumulado[a.lineas.length]!, lineas: a.lineas.length };
  if (hasta >= desde) return { car: a.acumulado[hasta + 1]! - a.acumulado[desde]!, lineas: hasta - desde + 1 };
  const total = a.lineas.length;
  return { car: a.acumulado[total]! - a.acumulado[desde]! + a.acumulado[hasta + 1]!, lineas: total - desde + hasta + 1 };
}

/** Primera línea desde `desde` (dando la vuelta) que cumple la frase, o -1. */
function lineaConFrase(a: Archivo, desde: number, frase: RegExp): number {
  for (let k = 0; k < a.lineas.length; k++) {
    const i = (desde + k) % a.lineas.length;
    if (frase.test(a.lineas[i]!)) return i;
  }
  return -1;
}

interface Resultado {
  pregunta: string; texto: string;
  archivos: number; lineas: number; tokens: number;
  camino: string[];
}

/** Archivos que una herramienta carga sola: CLAUDE.md y lo que importa con @ruta (o AGENTS.md si no hay CLAUDE.md). */
function cargaAutomatica(): string[] {
  const inicio = enRepo.has('CLAUDE.md') ? 'CLAUDE.md' : enRepo.has('AGENTS.md') ? 'AGENTS.md' : null;
  if (!inicio) return [];
  const lista = [inicio];
  for (let k = 0; k < lista.length; k++) {
    for (const linea of leer(lista[k]!).lineas) {
      const m = /^@(\S+)\s*$/.exec(linea.trim());
      const destino = m ? resolver(lista[k]!, m[1]!) : null;
      if (destino && !lista.includes(destino)) lista.push(destino);
    }
  }
  return lista;
}

/**
 * Camino más barato hasta una respuesta. Estado = (archivo, línea donde se
 * empieza a leer). `inicio` son los estados de arranque con su costo ya pagado.
 */
function buscar(p: Pregunta, inicio: { f: string; desde: number; car: number; lineas: number; camino: string[] }[], yaLeidos: string[]): Resultado {
  // final = ya se leyó la respuesta: su costo total ya está sumado y solo falta que salga primero de la cola.
  type Estado = { f: string; desde: number; car: number; lineas: number; camino: string[]; final?: boolean };
  const pendientes: Estado[] = [...inicio];
  const mejor = new Map<string, number>();
  const contesta = (e: Estado): { car: number; lineas: number } | null => {
    let mejorAqui: { car: number; lineas: number } | null = null;
    for (const r of p.respuestas) {
      const aplica = r.archivo === '*.md' ? e.f.endsWith('.md') : r.archivo === e.f;
      if (!aplica) continue;
      if (!r.frase) return { car: 0, lineas: 0 }; // llegar al archivo correcto basta
      const a = leer(e.f);
      const i = lineaConFrase(a, e.desde, r.frase);
      if (i === -1) continue;
      const t = tramo(a, e.desde, i);
      if (!mejorAqui || t.car < mejorAqui.car) mejorAqui = t;
    }
    return mejorAqui;
  };
  // Si lo que se cargó solo ya contesta, el costo es esa carga.
  for (const f of yaLeidos) {
    for (const r of p.respuestas) {
      const aplica = r.archivo === '*.md' ? f.endsWith('.md') : r.archivo === f;
      if (aplica && (!r.frase || leer(f).lineas.some((l) => r.frase!.test(l)))) {
        const base = inicio[0];
        return { pregunta: p.id, texto: p.texto, archivos: yaLeidos.length, lineas: base?.lineas ?? 0, tokens: Math.round((base?.car ?? 0) / 4), camino: [...yaLeidos, '(ya cargado)'] };
      }
    }
  }
  while (pendientes.length) {
    // Dijkstra simple: se toma el estado más barato (los grafos son chicos).
    pendientes.sort((x, y) => x.car - y.car);
    const e = pendientes.shift()!;
    if (e.final) {
      // La respuesta más barata: lo que sale primero de la cola ya con todo sumado.
      const archivosLeidos = new Set(e.camino.map((c) => c.replace(/ \(desde la línea \d+\)$/, '')));
      if (e.desde === -1) archivosLeidos.delete(e.f); // al archivo correcto solo se llega, no se lee
      return { pregunta: p.id, texto: p.texto, archivos: archivosLeidos.size, lineas: e.lineas, tokens: Math.round(e.car / 4), camino: e.camino };
    }
    const llave = `${e.f}:${e.desde}`;
    if ((mejor.get(llave) ?? Infinity) <= e.car) continue;
    mejor.set(llave, e.car);
    const fin = contesta(e);
    if (fin) {
      // No se regresa todavía: leer la respuesta puede costar más que otro camino pendiente.
      pendientes.push({ ...e, car: e.car + fin.car, lineas: e.lineas + fin.lineas, final: true, desde: fin.car === 0 ? -1 : e.desde });
    }
    const a = leer(e.f);
    for (const ptr of a.punteros) {
      const t = tramo(a, e.desde, ptr.linea);
      pendientes.push({
        f: ptr.destino, desde: ptr.desde, car: e.car + t.car, lineas: e.lineas + t.lineas,
        camino: [...e.camino, ptr.desde ? `${ptr.destino} (desde la línea ${ptr.desde + 1})` : ptr.destino],
      });
    }
  }
  return { pregunta: p.id, texto: p.texto, archivos: -1, lineas: -1, tokens: -1, camino: ['(no se llega siguiendo punteros)'] };
}

function medir(m: Modo) {
  modo = m;
  // Agente: paga la carga automática completa y desde ahí sigue cualquier puntero de esos archivos sin costo extra.
  const auto = cargaAutomatica();
  const autoCar = auto.reduce((s, f) => s + leer(f).acumulado[leer(f).lineas.length]!, 0);
  const autoLineas = auto.reduce((s, f) => s + leer(f).lineas.length, 0);
  const inicioAgente = auto.flatMap((f) => leer(f).punteros.map((ptr) => ({
    f: ptr.destino, desde: ptr.desde, car: autoCar, lineas: autoLineas, camino: [...auto, ptr.destino],
  })));
  // Persona: abre README.md y lee desde arriba.
  const inicioPersona = [{ f: 'README.md', desde: 0, car: 0, lineas: 0, camino: ['README.md'] }];
  return {
    cargaAutomatica: { archivos: auto, lineas: autoLineas, tokens: Math.round(autoCar / 4) },
    agente: PREGUNTAS.map((p) => buscar(p, inicioAgente, auto)),
    persona: PREGUNTAS.map((p) => buscar(p, inicioPersona, [])),
  };
}

const medidas = { parcial: medir('parcial'), completo: medir('completo') };
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(medidas, null, 2));
} else {
  for (const [nombre, r] of Object.entries(medidas)) {
  console.log(`\n## Lectura ${nombre === 'parcial' ? 'hasta el puntero (cota baja)' : 'de archivos completos'}\n`);
  const n = (x: number) => (x < 0 ? 'no se llega' : x.toLocaleString('es-MX'));
  console.log(`Carga automática del agente (${r.cargaAutomatica.archivos.join(' + ') || 'nada'}): ${n(r.cargaAutomatica.lineas)} líneas, ~${n(r.cargaAutomatica.tokens)} tokens en cada tarea.\n`);
  console.log('| Pregunta | Agente: archivos | Agente: líneas | Agente: tokens | Persona: archivos | Persona: líneas | Persona: tokens |');
  console.log('|---|---|---|---|---|---|---|');
  r.agente.forEach((a, i) => {
    const pe = r.persona[i]!;
    console.log(`| ${a.texto} | ${n(a.archivos)} | ${n(a.lineas)} | ${n(a.tokens)} | ${n(pe.archivos)} | ${n(pe.lineas)} | ${n(pe.tokens)} |`);
  });
  const suma = (l: Resultado[]) => l.reduce((s, x) => s + Math.max(0, x.tokens), 0);
  console.log(`| **Total** |  |  | ${n(suma(r.agente))} |  |  | ${n(suma(r.persona))} |`);
  if (process.argv.includes('--ruta')) {
    console.log('\nCaminos:');
    r.agente.forEach((a, i) => {
      console.log(`- ${a.texto}\n    agente:  ${a.camino.join(' → ')}\n    persona: ${r.persona[i]!.camino.join(' → ')}`);
    });
  }
  }
}
