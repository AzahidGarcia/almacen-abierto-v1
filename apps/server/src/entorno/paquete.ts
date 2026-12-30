// Paquete de configuración: exportar, comparar y aplicar entre ambientes.
//
//   exportar  -> lee la configuración y los datos maestros de un ambiente y
//                arma un archivo JSON legible, por código (nunca por id).
//   comparar  -> contra el ambiente destino dice qué es nuevo, qué cambia
//                (antes y después), qué solo existe en destino y qué choca.
//                Además ENSAYA cada cambio con los comandos del bus (dryRun)
//                y lo que fallaría también se reporta como conflicto.
//   aplicar   -> compara, ensaya y, si se pide, aplica TODO en una sola
//                transacción con los comandos del bus (permisos, auditoría y
//                aprobaciones de siempre). Si algo falla, no queda nada.
//                Nunca borra: lo que solo existe en destino se reporta, o se
//                archiva solo si se pide con archivarSobrantes.
//
// Aplicar dos veces el mismo archivo no cambia nada la segunda vez: todo sale
// "igual" en la comparación y no hay comandos que ejecutar.
import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Sql, Tx } from '../db/client.js';
import type { Services } from '../modules/index.js';
import type { Actor } from '../core/types.js';
import { openAfterCommit, runAfterCommit } from '../core/after-commit.js';
import { toAppError } from '../core/bus.js';
import { appEnv } from '../core/ambiente.js';
import { SECCIONES, SECCION_POR_NOMBRE, compararCampos, estable, ordenar, type Cambio, type Op, type Registro } from './secciones.js';
import { m, t } from '../idiomas/index.js';

export const FORMATO = 'almacen-abierto/paquete-configuracion';
export const VERSION_PAQUETE = 1;

export interface Paquete {
  formato: typeof FORMATO;
  version: number;
  generado: string;
  origen: { ambiente: string | null; organizacion: string };
  /** sha256 de las secciones: sirve para saber si dos archivos traen lo mismo. */
  huella: string;
  secciones: Record<string, Registro[]>;
}

export type Estado = 'nuevo' | 'cambiado' | 'igual' | 'solo_destino';

/** Una fila del reporte: un registro y lo que pasa con él. */
export interface Fila {
  seccion: string;
  titulo: string;
  clave: string;
  estado: Estado;
  cambios: Cambio[];
  /** Comandos que se van a ejecutar. */
  ops: Op[];
  /** Lo que no se puede aplicar, con su motivo en español sencillo. */
  conflictos: string[];
  /** Si un comando pide aprobación de otra persona, el motivo. */
  aprobacion?: string;
}

export interface Informe {
  destino: { ambiente: string | null; organizacion: string };
  origen: Paquete['origen'];
  huella: string;
  simulado: boolean;
  aplicado: boolean;
  resumen: { nuevos: number; cambiados: number; iguales: number; soloDestino: number; conflictos: number; comandos: number; aprobaciones: number };
  filas: Fila[];
  /** Si aplicar falló: el motivo. No quedó nada aplicado. */
  error?: string;
}

// ---------------------------------------------------------------------
// Exportar
// ---------------------------------------------------------------------

/**
 * Lee con la organización fijada (aislamiento por organización). Si ya viene
 * una transacción (por ejemplo la de una consulta), la usa; si no, abre una
 * de solo lectura.
 */
async function leyendo<T>(db: Sql | Tx, orgId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  if (typeof (db as Tx).savepoint === 'function') return fn(db as Tx);
  return (db as Sql).begin(async (tx) => {
    await tx`SET TRANSACTION READ ONLY`;
    await tx`SELECT set_config('wms.org_id', ${orgId}, true)`;
    return fn(tx);
  }) as Promise<T>;
}

export function huellaDe(secciones: Record<string, Registro[]>): string {
  return createHash('sha256').update(estable(secciones)).digest('hex');
}

/** Lee la configuración de una organización y arma el paquete. */
export async function exportar(sql: Sql | Tx, orgId: string, opts: { secciones?: string[] } = {}): Promise<Paquete> {
  const elegidas = elegir(opts.secciones);
  const secciones: Record<string, Registro[]> = {};
  const org = await leyendo(sql, orgId, async (tx) => {
    for (const s of elegidas) secciones[s.nombre] = (await s.leer({ db: tx, orgId })).map((r) => ordenar(r) as Registro);
    const [o] = await tx<{ code: string }[]>`SELECT code FROM wms.organization WHERE id = ${orgId}`;
    return o!.code;
  });
  return {
    formato: FORMATO, version: VERSION_PAQUETE, generado: new Date().toISOString(),
    origen: { ambiente: appEnv(), organizacion: org }, huella: huellaDe(secciones), secciones,
  };
}

function elegir(nombres?: string[]) {
  if (!nombres?.length) return SECCIONES;
  for (const n of nombres) if (!SECCION_POR_NOMBRE.has(n)) throw new Error(t('No conozco la sección "{n}". Las que hay: {list}.', { n, list: SECCIONES.map((x) => x.nombre).join(', ') }));
  return SECCIONES.filter((s) => nombres.includes(s.nombre));
}

const paqueteSchema = z.object({
  formato: z.literal(FORMATO, { message: m('No es un paquete de configuración de almacen-abierto (falta "formato": "almacen-abierto/paquete-configuracion").') }),
  version: z.number().int(),
  generado: z.string().optional(),
  origen: z.object({ ambiente: z.string().nullable(), organizacion: z.string() }).partial().optional(),
  huella: z.string().optional(),
  secciones: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
});

/** Revisa que un archivo sea un paquete que este servidor entiende. */
export function leerPaquete(raw: unknown): Paquete {
  const p = paqueteSchema.safeParse(raw);
  if (!p.success) throw new Error(t('El archivo no es un paquete válido: {message}', { message: t(p.error.issues[0]?.message ?? '') }));
  if (p.data.version > VERSION_PAQUETE) throw new Error(t('El paquete es de la versión {version} y este servidor entiende hasta la {max}. Actualiza el servidor destino.', { version: p.data.version, max: VERSION_PAQUETE }));
  for (const n of Object.keys(p.data.secciones)) {
    if (!SECCION_POR_NOMBRE.has(n)) throw new Error(t('El paquete trae la sección "{n}", que este servidor no conoce.', { n }));
  }
  return {
    formato: FORMATO, version: p.data.version, generado: p.data.generado ?? '',
    origen: { ambiente: p.data.origen?.ambiente ?? null, organizacion: p.data.origen?.organizacion ?? '' },
    huella: huellaDe(p.data.secciones), secciones: p.data.secciones,
  };
}

// ---------------------------------------------------------------------
// Comparar
// ---------------------------------------------------------------------

export interface OpcionesComparar {
  /** Ensaya cada cambio con el bus (dryRun) para encontrar lo que fallaría. Por defecto sí. */
  simular?: boolean;
  /** Archiva lo que solo existe en destino (solo si se pide). */
  archivarSobrantes?: boolean;
}

/** Arma el plan sin ensayar: qué es nuevo, qué cambia y qué choca. */
export async function planear(sql: Sql | Tx, orgId: string, paquete: Paquete, archivarSobrantes: boolean): Promise<Fila[]> {
  return leyendo(sql, orgId, async (tx) => {
    const l = { db: tx, orgId };
    const filas: Fila[] = [];
    for (const s of SECCIONES) {
      const registros = paquete.secciones[s.nombre];
      if (!registros) continue; // una sección que el paquete no trae no se toca
      const actuales = new Map((await s.leer(l)).map((r) => [s.clave(r), r]));
      const vistas = new Set<string>();
      for (const r of registros) {
        const clave = s.clave(r);
        const fila: Fila = { seccion: s.nombre, titulo: s.titulo, clave, estado: 'igual', cambios: [], ops: [], conflictos: [] };
        filas.push(fila);
        if (vistas.has(clave)) {
          fila.estado = 'cambiado';
          fila.conflictos.push(t('Código repetido en el archivo: {clave} aparece más de una vez en {titulo}. Deja solo uno.', { clave, titulo: s.titulo }));
          continue;
        }
        vistas.add(clave);
        const actual = actuales.get(clave);
        if (!actual) {
          fila.estado = 'nuevo';
          const plan = await s.crear(r, l);
          fila.ops = plan.ops;
          fila.conflictos.push(...plan.bloqueado);
          continue;
        }
        fila.cambios = s.comparar ? s.comparar(r, actual) : compararCampos(r, actual, s.ignorarVacios);
        if (!fila.cambios.length) continue;
        fila.estado = 'cambiado';
        const plan = await s.cambiar(r, actual, fila.cambios, l);
        fila.ops = plan.ops;
        fila.conflictos.push(...plan.bloqueado);
      }
      for (const [clave, actual] of actuales) {
        if (vistas.has(clave)) continue;
        const fila: Fila = { seccion: s.nombre, titulo: s.titulo, clave, estado: 'solo_destino', cambios: [], ops: [], conflictos: [] };
        if (archivarSobrantes) {
          if (s.archivar) fila.ops = await s.archivar(actual, l);
          if (!fila.ops.length) fila.conflictos.push(t('No hay un comando para archivar {titulo}: {clave} se queda como está.', { titulo: s.titulo.toLowerCase(), clave }));
        }
        filas.push(fila);
      }
    }
    return filas;
  });
}

/**
 * Orden de ejecución: primero lo que se crea o cambia, en el orden de las
 * secciones (dueños antes que artículos); al final lo que se archiva, en
 * orden inverso (artículos antes que dueños).
 */
function enOrden(filas: Fila[]): Fila[] {
  const orden = new Map(SECCIONES.map((s, i) => [s.nombre, i]));
  const activos = filas.filter((f) => f.estado !== 'solo_destino');
  const sobrantes = filas.filter((f) => f.estado === 'solo_destino').sort((a, b) => orden.get(b.seccion)! - orden.get(a.seccion)!);
  return [...activos, ...sobrantes].filter((f) => f.ops.length);
}

/**
 * Ejecuta los comandos de las filas dentro de una transacción ya abierta.
 * Con ensayo, cada fila va en su propio savepoint: si falla, se anota como
 * conflicto y se sigue con las demás. Sin ensayo, el primer error tumba todo.
 */
async function ejecutar(tx: Tx, services: Services, actor: Actor, filas: Fila[], ensayo: boolean): Promise<Fila[]> {
  const fallidas: Fila[] = [];
  for (const f of enOrden(filas)) {
    const correr = async (t: Tx) => {
      for (const op of f.ops) {
        const out = await services.bus.executeInTx(t, actor, op.command, op.input, { idempotencyKey: `entorno:${randomUUID()}`, dryRun: ensayo });
        if (out.status === 'pending_approval') f.aprobacion = `${op.que}: ${out.reason}`;
      }
    };
    if (!ensayo) {
      await correr(tx);
      continue;
    }
    try {
      await tx.savepoint(correr);
    } catch (err) {
      const e = toAppError(err);
      f.conflictos.push(t('Al ensayarlo falla: {message}', { message: e.message }));
      fallidas.push(f);
    }
  }
  return fallidas;
}

/** Marca de rollback para terminar un ensayo sin dejar nada. */
class FinDeEnsayo extends Error {}

/**
 * Ensaya el plan con el bus. Lo que falla se quita del plan y se vuelve a
 * ensayar (lo que dependía de eso también puede fallar), hasta que todo pase.
 */
async function ensayar(services: Services, actor: Actor, filas: Fila[]) {
  for (let vuelta = 0; vuelta < 5; vuelta++) {
    let fallidas: Fila[] = [];
    try {
      await services.sql.begin(async (tx) => {
        await tx`SELECT set_config('wms.org_id', ${actor.orgId}, true)`;
        fallidas = await ejecutar(tx, services, actor, filas, true);
        throw new FinDeEnsayo();
      });
    } catch (err) {
      if (!(err instanceof FinDeEnsayo)) throw err;
    }
    if (!fallidas.length) return;
    // Una fila que falla no se aplica (sus comandos se quitan); el motivo queda en conflictos.
    for (const f of fallidas) f.ops = [];
  }
}

export function resumir(filas: Fila[]): Informe['resumen'] {
  return {
    nuevos: filas.filter((f) => f.estado === 'nuevo').length,
    cambiados: filas.filter((f) => f.estado === 'cambiado').length,
    iguales: filas.filter((f) => f.estado === 'igual').length,
    soloDestino: filas.filter((f) => f.estado === 'solo_destino').length,
    conflictos: filas.filter((f) => f.conflictos.length).length,
    comandos: filas.reduce((n, f) => n + f.ops.length, 0),
    aprobaciones: filas.filter((f) => f.aprobacion).length,
  };
}

async function destinoDe(sql: Sql | Tx, orgId: string) {
  const [o] = await sql<{ code: string }[]>`SELECT code FROM wms.organization WHERE id = ${orgId}`;
  return { ambiente: appEnv(), organizacion: o?.code ?? '' };
}

/** Compara el paquete contra el ambiente donde corre este servidor (la organización del actor). */
export async function comparar(services: Services, actor: Actor, paquete: Paquete, opts: OpcionesComparar = {}): Promise<Informe> {
  const filas = await planear(services.sql, actor.orgId, paquete, !!opts.archivarSobrantes);
  const simular = opts.simular !== false;
  if (simular) await ensayar(services, actor, filas);
  return {
    destino: await destinoDe(services.sql, actor.orgId), origen: paquete.origen, huella: paquete.huella,
    simulado: simular, aplicado: false, resumen: resumir(filas), filas,
  };
}

/** Comparación sin ensayo, dentro de una transacción de lectura (la usa la consulta view.environment_compare). */
export async function compararSoloLectura(db: Tx, orgId: string, paquete: Paquete, archivarSobrantes = false): Promise<Informe> {
  const filas = await planear(db, orgId, paquete, archivarSobrantes);
  return { destino: await destinoDe(db, orgId), origen: paquete.origen, huella: paquete.huella, simulado: false, aplicado: false, resumen: resumir(filas), filas };
}

// ---------------------------------------------------------------------
// Aplicar
// ---------------------------------------------------------------------

export interface OpcionesAplicar {
  archivarSobrantes?: boolean;
  /** Solo compara y ensaya; no aplica (es lo que hace "comparar"). */
  soloEnsayo?: boolean;
}

/**
 * Compara, ensaya y aplica en UNA transacción. Lo que tiene conflicto se
 * salta (queda en el reporte con su motivo); si algo que pasó el ensayo
 * falla al aplicar, se deshace todo y el reporte dice por qué.
 */
export async function aplicar(services: Services, actor: Actor, paquete: Paquete, opts: OpcionesAplicar = {}): Promise<Informe> {
  const informe = await comparar(services, actor, paquete, { simular: true, archivarSobrantes: opts.archivarSobrantes });
  if (opts.soloEnsayo || !informe.resumen.comandos) return informe;
  let tx0: Tx | null = null;
  try {
    await services.sql.begin(async (tx) => {
      // El trabajo que los comandos dejan para después del commit corre al final, igual que en el bus.
      openAfterCommit((tx0 = tx));
      await tx`SELECT set_config('wms.org_id', ${actor.orgId}, true)`;
      await ejecutar(tx, services, actor, informe.filas, false);
    });
    if (tx0) await runAfterCommit(tx0, services.sql);
    informe.aplicado = true;
  } catch (err) {
    informe.error = t('No se aplicó nada (se deshizo todo): {message}', { message: toAppError(err).message });
  }
  informe.resumen = resumir(informe.filas);
  return informe;
}

// ---------------------------------------------------------------------
// Reporte en español sencillo
// ---------------------------------------------------------------------

const ETIQUETA: Record<Estado, string> = { nuevo: m('Nuevo'), cambiado: m('Cambia'), igual: m('Igual'), solo_destino: m('Solo en destino') };

function valor(v: unknown): string {
  if (v == null || v === '') return t('(vacío)');
  if (typeof v === 'string') return v;
  const text = JSON.stringify(v);
  return text.length > 160 ? `${text.slice(0, 157)}...` : text;
}

/** Reporte en Markdown para personas: primero el resumen, luego conflictos, cambios y nuevos. */
export function informeEnTexto(inf: Informe): string {
  const r = inf.resumen;
  const out: string[] = [];
  out.push(t('# Comparación de ambientes'));
  out.push('');
  out.push(t('- Archivo de: {ambiente} (organización {organizacion})', { ambiente: inf.origen.ambiente ?? t('ambiente sin marca'), organizacion: inf.origen.organizacion || '?' }));
  out.push(t('- Destino: {ambiente} (organización {organizacion})', { ambiente: inf.destino.ambiente ?? t('ambiente sin marca'), organizacion: inf.destino.organizacion }));
  out.push(t('- Huella del archivo: {hash}', { hash: inf.huella.slice(0, 12) }));
  out.push('');
  if (inf.error) out.push(`**${inf.error}**`, '');
  else if (inf.aplicado) out.push(t('**Se aplicó.** Todo quedó en la auditoría como cambios de quien lo ejecutó.'), '');
  out.push(t('## En pocas palabras'));
  out.push('');
  out.push(t('- {nuevos} cosas nuevas que se van a crear.', { nuevos: r.nuevos }));
  out.push(t('- {cambiados} cosas que ya existen y cambian.', { cambiados: r.cambiados }));
  out.push(t('- {iguales} cosas iguales (no se tocan).', { iguales: r.iguales }));
  const seArchivan = inf.filas.some((f) => f.estado === 'solo_destino' && f.ops.length);
  out.push(seArchivan
    ? t('- {n} cosas que solo existen en el destino (no se borran; se archivan porque así se pidió).', { n: r.soloDestino })
    : t('- {n} cosas que solo existen en el destino (no se borran; solo se avisan).', { n: r.soloDestino }));
  out.push(t('- {conflictos} con conflicto: esas partes NO se aplican. Lee abajo el motivo de cada una.', { conflictos: r.conflictos }));
  if (r.aprobaciones) out.push(t('- {aprobaciones} piden aprobación de otra persona: quedan en Aprobaciones.', { aprobaciones: r.aprobaciones }));
  out.push(inf.simulado ? t('- {n} comandos por ejecutar (ya se ensayaron sin guardar nada).', { n: r.comandos }) : t('- {n} comandos por ejecutar.', { n: r.comandos }));
  out.push('');
  const conflictos = inf.filas.filter((f) => f.conflictos.length);
  if (conflictos.length) {
    out.push(t('## Conflictos (no se aplican)'));
    out.push('');
    for (const f of conflictos) for (const c of f.conflictos) out.push(`- ${t(f.titulo)} · ${f.clave}: ${c}`);
    out.push('');
  }
  const cambiados = inf.filas.filter((f) => f.estado === 'cambiado' && f.cambios.length);
  if (cambiados.length) {
    out.push(t('## Cambios (antes → después)'));
    out.push('');
    for (const f of cambiados) {
      out.push(`- ${t(f.titulo)} · ${f.clave}`);
      for (const c of f.cambios) out.push(`  - ${c.campo}: ${valor(c.antes)} → ${valor(c.despues)}`);
    }
    out.push('');
  }
  for (const estado of ['nuevo', 'solo_destino'] as Estado[]) {
    const filas = inf.filas.filter((f) => f.estado === estado);
    if (!filas.length) continue;
    out.push(estado === 'nuevo' ? t('## Nuevos') : t('## Solo en destino'));
    out.push('');
    const porSeccion = new Map<string, string[]>();
    for (const f of filas) porSeccion.set(f.titulo, [...(porSeccion.get(f.titulo) ?? []), f.clave]);
    for (const [titulo, claves] of porSeccion) {
      const lista = claves.length > 30 ? t('{claves} y {n} más', { claves: claves.slice(0, 30).join(', '), n: claves.length - 30 }) : claves.join(', ');
      out.push(`- ${t(titulo)} (${claves.length}): ${lista}`);
    }
    out.push('');
  }
  const aprob = inf.filas.filter((f) => f.aprobacion);
  if (aprob.length) {
    out.push(t('## Piden aprobación'));
    out.push('');
    for (const f of aprob) out.push(`- ${f.aprobacion}`);
    out.push('');
  }
  out.push(t('Leyenda: {list}. Nada se borra; lo que no se puede aplicar se explica arriba.', { list: Object.values(ETIQUETA).map((x) => t(x)).join(' · ') }));
  return out.join('\n');
}
