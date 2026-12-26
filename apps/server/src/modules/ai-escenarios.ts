// Pruebas de escenarios con el asistente: "¿qué pasa si…?" sin tocar nada real.
//
// Entrada: una matriz (CSV o JSON) o una descripción que el asistente convierte
// en matriz. Cada escenario tiene pasos; cada paso es un comando con su entrada
// y lo que se espera (ok, error o aprobación).
//
// Cómo corre:
//   - Solo en ambiente de pruebas o desarrollo (APP_ENV). En producción, en
//     archivo histórico o sin APP_ENV se rechaza: nunca se prueba en lo real.
//   - Con los permisos de quien lo pide (nunca más).
//   - Cada escenario va en su propia transacción que se DESHACE al final:
//     no queda nada guardado, ni siquiera en pruebas, y un escenario no
//     afecta al siguiente. Cada paso va en un savepoint para poder seguir
//     después de un error esperado.
//
// CSV de ejemplo (una fila por paso):
//   escenario,datos,paso,comando,entrada,esperado,mensaje
//   Mover de más,"{""sku"":""PAN""}",1,inventory.move,"{""sku"":""{{sku}}"",...}",error,saldo
// En "entrada" se puede usar {{clave}} para tomar el valor de "datos".
import { randomUUID } from 'node:crypto';
import { parse as parseCsv } from 'csv-parse/sync';
import { z } from 'zod';
import { appEnv, AMBIENTES } from '../core/ambiente.js';
import { hasPermission } from '../core/authz.js';
import { toAppError } from '../core/bus.js';
import { forbidden, invalid } from '../core/errors.js';
import { RuleApprovalNeeded } from '../core/custom-rules.js';
import type { Actor } from '../core/types.js';
import type { Services } from './index.js';
import { revisarComando } from './ai-seguridad.js';
import { minuscula, t } from '../idiomas/index.js';

const MAX_ESCENARIOS = 50;
const MAX_PASOS = 30;

const paso = z.object({
  comando: z.string().min(3).max(80),
  entrada: z.record(z.string(), z.unknown()).default({}),
  esperado: z.enum(['ok', 'error', 'aprobacion']).default('ok'),
  mensajeContiene: z.string().max(200).optional(),
});
const escenario = z.object({
  nombre: z.string().trim().min(1).max(120),
  datos: z.record(z.string(), z.unknown()).default({}),
  pasos: z.array(paso).min(1).max(MAX_PASOS),
  resultadoEsperado: z.string().max(500).optional(),
});
export const escenariosSchema = z.array(escenario).min(1).max(MAX_ESCENARIOS);
export type Escenario = z.infer<typeof escenario>;

export interface Plan {
  escenarios: Escenario[];
  /** Problemas que impiden correr el plan (comando inexistente o sin permiso). */
  problemas: string[];
}

/** Ambientes donde se pueden correr pruebas de escenarios. */
export function ambientePermiteEscenarios(env: NodeJS.ProcessEnv = process.env): { ok: boolean; motivo: string } {
  const amb = appEnv(env);
  if (amb === 'pruebas' || amb === 'desarrollo') return { ok: true, motivo: t('Ambiente de {label}.', { label: minuscula(AMBIENTES[amb].label) }) };
  if (amb === 'produccion') return { ok: false, motivo: t('Este es el ambiente de producción: las pruebas de escenarios nunca corren aquí. Llévalas a pruebas o desarrollo.') };
  if (amb === 'archivo') return { ok: false, motivo: t('Este es el archivo histórico: solo sirve para consultar.') };
  return { ok: false, motivo: t('Este servidor no declara su ambiente (APP_ENV). Por seguridad las pruebas de escenarios solo corren con APP_ENV=pruebas o APP_ENV=desarrollo.') };
}

/** Nombre de columna sin acentos ni espacios: "Resultado esperado" → "resultado_esperado". */
const col = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');

function json(texto: unknown, donde: string): Record<string, unknown> {
  if (texto === undefined || texto === null || String(texto).trim() === '') return {};
  if (typeof texto === 'object') return texto as Record<string, unknown>;
  try {
    const v = JSON.parse(String(texto));
    if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  } catch {
    // cae al error de abajo
  }
  throw invalid(t('{donde}: debe ser un objeto JSON, por ejemplo {"sku":"PAN"}.', { donde }));
}

/** ¿El texto parece una matriz (CSV con columna escenario, o JSON)? */
export function pareceMatriz(texto: string): boolean {
  const t = texto.trim();
  return t.startsWith('[') || t.startsWith('{') || /^\s*"?escenario"?\s*[,;]/im.test(t.split('\n')[0] ?? '');
}

/** Lee una matriz de escenarios en CSV o JSON y la normaliza. */
export function leerMatriz(texto: string): Escenario[] {
  const content = texto.trim();
  if (content.startsWith('[') || content.startsWith('{')) {
    let data: unknown;
    try {
      data = JSON.parse(content);
    } catch {
      throw invalid(t('La matriz JSON no se pudo leer. Revisa comas y comillas.'));
    }
    const lista = Array.isArray(data) ? data : (data as { escenarios?: unknown }).escenarios;
    const r = escenariosSchema.safeParse(lista);
    if (!r.success) {
      const i = r.error.issues[0]!;
      throw invalid(t('Matriz inválida en "{path}": {message}', { path: i.path.join('.'), message: i.message }));
    }
    return r.data;
  }
  // CSV: una fila por paso; las filas con el mismo "escenario" se juntan en orden de "paso".
  const sep = (content.split('\n')[0] ?? '').includes(';') && !(content.split('\n')[0] ?? '').includes(',') ? ';' : ',';
  const filas = parseCsv(content, { columns: (h: string[]) => h.map(col), skip_empty_lines: true, delimiter: sep, trim: true }) as Record<string, string>[];
  const grupos = new Map<string, { datos: Record<string, unknown>; resultado?: string; pasos: { n: number; p: z.infer<typeof paso> }[] }>();
  filas.forEach((f, i) => {
    const nombre = f.escenario?.trim();
    if (!nombre) throw invalid(t('Fila {i}: falta la columna "escenario".', { i: i + 2 }));
    const g = grupos.get(nombre) ?? { datos: {}, pasos: [] };
    if (f.datos) g.datos = { ...g.datos, ...json(f.datos, t('Fila {i}, datos', { i: i + 2 })) };
    if (f.resultado_esperado) g.resultado = f.resultado_esperado;
    if (f.comando) {
      const esperado = (f.esperado || 'ok').toLowerCase().replace('aprobación', 'aprobacion');
      const r = paso.safeParse({ comando: f.comando, entrada: json(f.entrada, t('Fila {i}, entrada', { i: i + 2 })), esperado, mensajeContiene: f.mensaje || f.mensaje_contiene || undefined });
      if (!r.success) throw invalid(t('Fila {i}: {message} ({path}).', { i: i + 2, message: r.error.issues[0]!.message, path: r.error.issues[0]!.path.join('.') }));
      g.pasos.push({ n: Number(f.paso) || g.pasos.length + 1, p: r.data });
    }
    grupos.set(nombre, g);
  });
  const lista = [...grupos.entries()].map(([nombre, g]) => ({
    nombre, datos: g.datos, resultadoEsperado: g.resultado,
    pasos: g.pasos.sort((a, b) => a.n - b.n).map((x) => x.p),
  }));
  const r = escenariosSchema.safeParse(lista);
  if (!r.success) throw invalid(t('Matriz inválida: {message} ({path}).', { message: r.error.issues[0]!.message, path: r.error.issues[0]!.path.join('.') }));
  return r.data;
}

/**
 * Revisa que cada comando exista, que esté en la lista permitida de
 * escenarios (ai-seguridad.ts: nunca usuarios, roles, llaves, ajustes,
 * integraciones, impresoras ni equipos, aunque todo se deshaga al final:
 * algunos hablan con el mundo de afuera) y que la persona lo pueda ejecutar.
 */
export function validarPlan(services: Services, actor: Actor, escenarios: Escenario[]): Plan {
  const problemas: string[] = [];
  for (const e of escenarios) {
    e.pasos.forEach((p, i) => {
      const def = services.registry.getCommand(p.comando)?.definition;
      const lista = revisarComando(services, p.comando, 'escenario');
      if (!def) problemas.push(t('{nombre}, paso {i}: no existe el comando "{comando}".', { nombre: e.nombre, i: i + 1, comando: p.comando }));
      else if (!lista.ok) problemas.push(t('{nombre}, paso {i}: {motivo}', { nombre: e.nombre, i: i + 1, motivo: lista.motivo }));
      else if (!hasPermission(actor.permissions, def.permission ?? def.name)) problemas.push(t('{nombre}, paso {i}: no tienes permiso para "{comando}".', { nombre: e.nombre, i: i + 1, comando: p.comando }));
    });
  }
  return { escenarios, problemas };
}

/** Cambia {{clave}} por el valor de datos (si el texto es solo {{clave}}, conserva el tipo). */
export function rellenar(valor: unknown, datos: Record<string, unknown>): unknown {
  if (typeof valor === 'string') {
    const solo = valor.match(/^\{\{\s*([\w.-]+)\s*\}\}$/);
    if (solo) return solo[1]! in datos ? datos[solo[1]!] : valor;
    return valor.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (m, k: string) => (k in datos ? String(datos[k]) : m));
  }
  if (Array.isArray(valor)) return valor.map((v) => rellenar(v, datos));
  if (valor && typeof valor === 'object') return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, rellenar(v, datos)]));
  return valor;
}

export interface ResultadoPaso { n: number; comando: string; esperado: string; obtenido: 'ok' | 'error' | 'aprobacion'; mensaje: string; paso: boolean }
export interface ResultadoEscenario { nombre: string; paso: boolean; pasos: ResultadoPaso[]; resultadoEsperado?: string }
export interface Reporte { ambiente: string; total: number; pasaron: number; fallaron: number; escenarios: ResultadoEscenario[]; nota: string }

/** Señal para deshacer la transacción del escenario. */
class Deshacer extends Error {}

/** Corre el plan (ya validado y confirmado) y devuelve pasó/falló por escenario. */
export async function correrPlan(services: Services, actor: Actor, plan: Plan, env: NodeJS.ProcessEnv = process.env): Promise<Reporte> {
  const amb = ambientePermiteEscenarios(env);
  if (!amb.ok) throw forbidden(amb.motivo);
  if (plan.problemas.length) throw invalid(t('El plan tiene problemas: {problemas}', { problemas: plan.problemas[0] }));
  const resultados: ResultadoEscenario[] = [];
  for (const e of plan.escenarios) {
    const pasos: ResultadoPaso[] = [];
    try {
      await services.sql.begin(async (tx) => {
        await tx`SET LOCAL statement_timeout = '30s'`;
        await tx`SELECT set_config('wms.org_id', ${actor.orgId}, true)`;
        for (const [i, p] of e.pasos.entries()) {
          let obtenido: ResultadoPaso['obtenido'] = 'ok';
          let mensaje = '';
          try {
            const out = await tx.savepoint((sp) => services.bus.executeInTx(sp, actor, p.comando, rellenar(p.entrada, e.datos), { idempotencyKey: `escenario:${randomUUID()}` }));
            if (out.status === 'pending_approval') {
              obtenido = 'aprobacion';
              mensaje = out.reason;
            } else mensaje = t('Se ejecutó.');
          } catch (err) {
            // Una regla propia que pide aprobación cuenta como "aprobacion", no como error.
            obtenido = err instanceof RuleApprovalNeeded ? 'aprobacion' : 'error';
            mensaje = toAppError(err).message;
          }
          const coincideMensaje = !p.mensajeContiene || mensaje.toLowerCase().includes(p.mensajeContiene.toLowerCase());
          pasos.push({ n: i + 1, comando: p.comando, esperado: p.esperado, obtenido, mensaje, paso: obtenido === p.esperado && coincideMensaje });
        }
        throw new Deshacer();
      });
    } catch (err) {
      if (!(err instanceof Deshacer)) pasos.push({ n: pasos.length + 1, comando: t('(escenario)'), esperado: 'ok', obtenido: 'error', mensaje: toAppError(err).message, paso: false });
    }
    resultados.push({ nombre: e.nombre, paso: pasos.every((x) => x.paso), pasos, resultadoEsperado: e.resultadoEsperado });
  }
  const pasaron = resultados.filter((r) => r.paso).length;
  return {
    ambiente: amb.motivo, total: resultados.length, pasaron, fallaron: resultados.length - pasaron, escenarios: resultados,
    nota: t('Cada escenario corrió en una transacción que se deshizo al final: no quedó nada guardado.'),
  };
}
