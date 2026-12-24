// Guardia de reglas del camino rápido de mover (no usa la base de datos).
//
// El camino rápido de inventory.move (core/mover-rapido.ts y la función SQL
// wms.mover_rapido, migración 200) solo atiende el caso común y manda todo lo
// demás al camino de siempre en TypeScript. Esta prueba falla si alguien
// agrega o cambia una validación del camino de TypeScript sin declarar cómo
// la atiende el camino rápido. Qué hacer cuando falla: lee el mensaje y el
// encabezado de src/core/mover-rapido-reglas.ts.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { FUNCIONES_VIGILADAS, LLAMADAS_SIN_VIGILAR, REGLAS_MOVER } from '../src/core/mover-rapido-reglas.js';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const leer = (archivo: string) => readFileSync(`${RAIZ}${archivo}`, 'utf8');

const COMO_ARREGLAR =
  'Cómo arreglarlo: 1) revisa si tu cambio agrega o cambia una validación al mover; ' +
  '2) si sí, haz que la función SQL mande ese caso al camino normal (migración nueva que reemplace ' +
  'wms.mover_rapido_hechos / wms.mover_rapido_motivo) y declara la regla en REGLAS_MOVER; ' +
  '3) copia la huella nueva en FUNCIONES_VIGILADAS (src/core/mover-rapido-reglas.ts); ' +
  '4) agrega un caso a test/mover-paridad.test.ts y córrela. Detalle en el encabezado de src/core/mover-rapido-reglas.ts.';

// ---------------------------------------------------------------------
// Lectura del código con el compilador de TypeScript
// ---------------------------------------------------------------------

const fuentes = new Map<string, ts.SourceFile>();
function fuente(archivo: string): ts.SourceFile {
  let sf = fuentes.get(archivo);
  if (!sf) fuentes.set(archivo, (sf = ts.createSourceFile(archivo, leer(archivo), ts.ScriptTarget.Latest, true)));
  return sf;
}

/** Busca una función por nombre, o 'comando#método' para el handler de un comando registrado. */
function buscarFuncion(archivo: string, nombre: string): ts.Node | null {
  const sf = fuente(archivo);
  const [comando, metodo] = nombre.split('#');
  let hallada: ts.Node | null = null;
  const visitar = (n: ts.Node) => {
    if (hallada) return;
    if (!metodo && ts.isFunctionDeclaration(n) && n.name?.text === nombre) hallada = n;
    // r.command({ name: 'inventory.move', ..., async handler(ctx, i) { ... } })
    if (metodo && ts.isObjectLiteralExpression(n)) {
      const esElComando = n.properties.some((p) => ts.isPropertyAssignment(p) && p.name.getText(sf) === 'name'
        && ts.isStringLiteral(p.initializer) && p.initializer.text === comando);
      if (esElComando) hallada = n.properties.find((p) => p.name?.getText(sf) === metodo) ?? null;
    }
    ts.forEachChild(n, visitar);
  };
  visitar(sf);
  return hallada;
}

/** Huella del código de una función: sin comentarios ni espacios, para que reformatear no cuente. */
function huella(archivo: string, nodo: ts.Node): string {
  const texto = ts.createPrinter({ removeComments: true }).printNode(ts.EmitHint.Unspecified, nodo, fuente(archivo));
  return createHash('sha256').update(texto.replace(/\s+/g, '')).digest('hex').slice(0, 16);
}

/** Nombres de las funciones que se llaman dentro de un nodo. */
function llamadas(nodo: ts.Node): Set<string> {
  const out = new Set<string>();
  const visitar = (n: ts.Node) => {
    if (ts.isCallExpression(n)) {
      const e = n.expression;
      if (ts.isIdentifier(e)) out.add(e.text);
      else if (ts.isPropertyAccessExpression(e)) out.add(e.name.text);
    }
    ts.forEachChild(n, visitar);
  };
  visitar(nodo);
  return out;
}

/** ¿El nombre parece una validación? (assert…, check…, …Violation, …Rules, …Accepts…) */
const PARECE_VALIDACION = /^(assert|check|ensure|validate|enforce|verify|evaluate)|(Violation|Rules|Allows|Accepts)$/;

// ---------------------------------------------------------------------
// Motivos que devuelve el camino rápido (SQL y revisión en memoria)
// ---------------------------------------------------------------------

/** Cuerpo de la versión más nueva de una función SQL en las migraciones. */
function cuerpoSql(nombre: string): string {
  const dir = `${RAIZ}src/db/migrations`;
  const archivos = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  let cuerpo = '';
  for (const f of archivos) {
    const sqlTexto = readFileSync(`${dir}/${f}`, 'utf8');
    const i = sqlTexto.indexOf(`CREATE OR REPLACE FUNCTION ${nombre}(`);
    if (i < 0) continue;
    const ini = sqlTexto.indexOf('$$', i);
    cuerpo = sqlTexto.slice(ini, sqlTexto.indexOf('$$', ini + 2));
  }
  return cuerpo;
}

function motivosDelCaminoRapido(): Set<string> {
  const out = new Set<string>();
  for (const m of cuerpoSql('wms.mover_rapido_motivo').matchAll(/RETURN '([^']+)'/g)) out.add(m[1]!);
  for (const m of cuerpoSql('wms.mover_rapido').matchAll(/'normal',\s*'([^']+)'/g)) out.add(m[1]!);
  for (const m of leer('src/core/mover-rapido.ts').matchAll(/return '([^']+)';/g)) out.add(m[1]!);
  return out;
}

// ---------------------------------------------------------------------
// Las pruebas
// ---------------------------------------------------------------------

describe('guardia de reglas del camino rápido de mover', () => {
  it('ninguna función que valida al mover cambió sin revisarse', () => {
    const problemas: string[] = [];
    for (const f of FUNCIONES_VIGILADAS) {
      const nodo = buscarFuncion(f.archivo, f.funcion);
      if (!nodo) {
        problemas.push(`- ${f.funcion} ya no está en ${f.archivo}. Si la moviste o renombraste, actualiza FUNCIONES_VIGILADAS y revisa sus reglas.`);
        continue;
      }
      const nueva = huella(f.archivo, nodo);
      if (nueva !== f.huella) {
        problemas.push(`- ${f.funcion} (${f.archivo}) cambió: huella guardada '${f.huella}', huella nueva '${nueva}'.`);
      }
    }
    expect(problemas, `Cambió código que valida al mover y el camino rápido en SQL podría saltarse la regla.\n${problemas.join('\n')}\n${COMO_ARREGLAR}`).toEqual([]);
  });

  it('toda validación que se llama al mover está vigilada o explicada', () => {
    const vigiladas = new Set(FUNCIONES_VIGILADAS.map((f) => f.funcion.split('#')[0]));
    const explicadas = new Set(LLAMADAS_SIN_VIGILAR.map((l) => l.funcion));
    const problemas: string[] = [];
    for (const f of FUNCIONES_VIGILADAS) {
      const nodo = buscarFuncion(f.archivo, f.funcion);
      if (!nodo) continue; // lo reporta la prueba anterior
      for (const nombre of llamadas(nodo)) {
        if (PARECE_VALIDACION.test(nombre) && !vigiladas.has(nombre) && !explicadas.has(nombre)) {
          problemas.push(`- ${f.funcion} llama a ${nombre}(), que parece una validación y no está en FUNCIONES_VIGILADAS ni en LLAMADAS_SIN_VIGILAR.`);
        }
      }
    }
    expect(problemas, `Hay una validación nueva en el camino de mover.\n${problemas.join('\n')}\n` +
      'Agrégala a FUNCIONES_VIGILADAS (con su huella) y declara sus reglas en REGLAS_MOVER, o explica en LLAMADAS_SIN_VIGILAR por qué no hace falta. ' +
      COMO_ARREGLAR).toEqual([]);
  });

  it('cada código de regla (rule: "...") de las reglas de mover está declarado', () => {
    const declaradas = new Set(REGLAS_MOVER.map((r) => r.id));
    const archivos = ['src/core/inventory.ts', 'src/core/location-rules.ts', 'src/core/storage-groups.ts',
      'src/core/owner-scope.ts', 'src/core/lpn.ts', 'src/modules/lookup.ts', 'src/core/location-safety.ts'];
    const faltan: string[] = [];
    for (const a of archivos) {
      for (const m of leer(a).matchAll(/rule:\s*'([a-z_]+)'/g)) {
        if (!declaradas.has(m[1]!)) faltan.push(`- la regla '${m[1]}' (${a}) no está en REGLAS_MOVER.`);
      }
    }
    expect([...new Set(faltan)], `Hay reglas de ubicación sin declarar para el camino rápido.\n${faltan.join('\n')}\n${COMO_ARREGLAR}`).toEqual([]);
  });

  it('los motivos declarados son exactamente los que devuelve el camino rápido', () => {
    const enCodigo = motivosDelCaminoRapido();
    const declarados = new Set(REGLAS_MOVER.flatMap((r) => (r.motivo ? [r.motivo] : [])));
    const sinDeclarar = [...enCodigo].filter((m) => !declarados.has(m));
    const sinCodigo = [...declarados].filter((m) => !enCodigo.has(m));
    expect(sinDeclarar, `La función SQL o core/mover-rapido.ts devuelven motivos que ninguna regla de REGLAS_MOVER declara: ${sinDeclarar.join(', ')}. ` +
      'Declara la regla que corresponde a cada uno.').toEqual([]);
    expect(sinCodigo, `REGLAS_MOVER usa motivos que el camino rápido ya no devuelve: ${sinCodigo.join(', ')}. ` +
      'Si quitaste la revisión del SQL, la regla quedaría sin cubrir: vuelve a ponerla en una migración nueva o corrige la lista.').toEqual([]);
    // Para que esta prueba no pase en falso si cambia el formato del SQL.
    expect(enCodigo.size).toBeGreaterThan(15);
  });

  it('la lista de reglas está completa y bien escrita', () => {
    const vigiladas = new Set(FUNCIONES_VIGILADAS.map((f) => f.funcion));
    const problemas: string[] = [];
    const ids = new Set<string>();
    for (const r of REGLAS_MOVER) {
      if (ids.has(r.id)) problemas.push(`- la regla ${r.id} está repetida.`);
      ids.add(r.id);
      if (r.donde !== 'camino rápido' && !vigiladas.has(r.donde)) problemas.push(`- la regla ${r.id} dice vivir en ${r.donde}, que no está en FUNCIONES_VIGILADAS.`);
      if ((r.manejo === 'sql' || r.manejo === 'camino_normal') && !r.motivo) problemas.push(`- la regla ${r.id} (${r.manejo}) necesita su motivo.`);
      if ((r.manejo === 'no_aplica' || r.manejo === 'bus' || r.manejo === 'base') && !r.porque) problemas.push(`- la regla ${r.id} (${r.manejo}) necesita explicar por qué.`);
    }
    expect(problemas, problemas.join('\n')).toEqual([]);
  });

  it('la huella detecta un cambio en una validación (autoprueba)', () => {
    // Misma función con una regla de más: la huella debe cambiar.
    const original = 'function f(x: number) { if (x < 0) throw new Error("no"); return x; }';
    const cambiada = 'function f(x: number) { if (x < 0) throw new Error("no"); if (x > 9) throw new Error("tope"); return x; }';
    const conComentario = 'function f(x: number) {\n  // solo un comentario\n  if (x < 0) throw new Error("no");\n  return x;\n}';
    const h = (codigo: string) => {
      fuentes.set('prueba.ts', ts.createSourceFile('prueba.ts', codigo, ts.ScriptTarget.Latest, true));
      return huella('prueba.ts', fuentes.get('prueba.ts')!.statements[0]!);
    };
    expect(h(cambiada)).not.toBe(h(original));
    expect(h(conComentario)).toBe(h(original));
  });
});
