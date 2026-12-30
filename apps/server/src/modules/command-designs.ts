// Comandos desde pantalla: comandos compuestos (macros) y textos visibles.
//
// Qué se puede hacer sin código, desde la pantalla Diseñador → Comandos:
//   - Textos: cambiar la etiqueta, la descripción y una ayuda que ve la gente
//     en la app (command_text.*). El nombre y lo que hace el comando no cambian.
//   - Macros: un comando compuesto que llama, en orden, comandos que ya
//     existen, con datos fijos, datos que pide al correr (parámetros) o datos
//     que regresó un paso anterior (macro.*). Corre en UNA transacción: si un
//     paso falla, no queda nada a medias.
//   - Permisos de cada comando en los roles: ya existe en Roles y permisos
//     (role.upsert); no se repite aquí.
//
// Qué NO se puede hacer desde pantalla (va en código, ver el manual técnico):
// lógica nueva, cálculos, condiciones o ciclos. Una macro no evalúa
// expresiones ni ejecuta código: solo copia valores. Tampoco puede llevar
// comandos que borran, archivan o piden aprobación (se saltaría la
// aprobación), ni comandos de administración o seguridad.
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import type { CommandContext } from '../core/types.js';
import { resolveSetting } from '../core/config.js';
import { conflict, invalid, missing } from '../core/errors.js';
import { warehouseByCode } from './lookup.js';
import { NOT_FROM_RF, typeProblem, valueProblem, zodField, type FlowProblem } from './flow-design.js';
import { FLOW_PUBLISH_APPROVAL, commandInfo } from './flows.js';
import {
  designScope, insertVersion, latestVersion, listVersions, publishVersion, publishedFor, retirePublished, versionRow,
} from './design-store.js';
import { m, t } from '../idiomas/index.js';

// ---------------------------------------------------------------------
// Macros: formato y validación
// ---------------------------------------------------------------------

const MACRO_CODE = /^[a-z][a-z0-9_]{2,40}$/;
const fieldName = z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,63}$/);

/** Un dato de un paso: fijo, un parámetro que se pide al correr o algo que regresó un paso anterior. */
const valueSchema = z.union([
  z.string().max(300),
  z.number(),
  z.boolean(),
  z.object({ param: fieldName }).strict(),
  z.object({ paso: z.number().int().min(1).max(10), campo: z.string().regex(/^[A-Za-z0-9_.]{1,80}$/) }).strict(),
]);

export const macroSchema = z.object({
  title: z.string().trim().min(1).max(60),
  description: z.string().trim().min(5).max(300),
  params: z.array(z.object({
    name: fieldName,
    label: z.string().trim().min(1).max(60),
    type: z.enum(['string', 'number', 'boolean']),
    required: z.boolean().default(true),
  }).strict()).max(10).default([]),
  steps: z.array(z.object({
    command: z.string().min(3).max(80),
    input: z.record(z.string(), valueSchema).default({}),
    nota: z.string().max(200).optional(),
  }).strict()).min(1).max(10),
}).strict();
export type MacroDefinition = z.infer<typeof macroSchema>;

/** Valor de ejemplo de un parámetro, para probar si el comando lo acepta. */
const SAMPLE: Record<string, unknown> = { string: 'ABC-123', number: 12, boolean: true };

/**
 * Revisa una macro: que cada paso sea un comando que se puede encadenar, que
 * reciba todos sus datos obligatorios y que cada dato tenga el tipo correcto.
 */
export function validateMacro(r: Registry, raw: unknown): { ok: boolean; problemas: FlowProblem[]; permisos: string[]; definicion: MacroDefinition | null } {
  const problems: FlowProblem[] = [];
  const err = (codigo: string, mensaje: string, indice?: number, paso?: string) => problems.push({ nivel: 'error', codigo, mensaje, indice, paso });
  const warn = (codigo: string, mensaje: string, indice?: number, paso?: string) => problems.push({ nivel: 'aviso', codigo, mensaje, indice, paso });
  const parsed = macroSchema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues.slice(0, 10)) err('formato', t('Dato inválido en "{path}": {message}', { path: issue.path.join('.') || t('definición'), message: issue.message }));
    return { ok: false, problemas: problems, permisos: [], definicion: null };
  }
  const def = parsed.data;
  const permisos = new Set<string>();
  const usedParams = new Set<string>();
  def.steps.forEach((s, i) => {
    const n = i + 1;
    const cmd = commandInfo(r, s.command);
    if (!cmd) return err('comando_desconocido', t('Paso {n}: no existe el comando "{command}".', { n, command: s.command }), i);
    if (NOT_FROM_RF.some((p) => s.command.startsWith(p))) return err('comando_no_permitido', t('Paso {n}: "{command}" es de administración, de seguridad o del propio diseñador y no va en una macro.', { n, command: s.command }), i);
    if (cmd.destructive) return err('comando_destructivo', t('Paso {n}: "{command}" borra, archiva o ajusta; esos comandos se ejecutan solos, con su revisión.', { n, command: s.command }), i);
    if (cmd.approval) return err('comando_con_aprobacion', t('Paso {n}: "{command}" puede pedir la aprobación de otra persona; dentro de una macro se saltaría esa aprobación, por eso no se permite.', { n, command: s.command }), i);
    permisos.add(cmd.permission);
    const props = cmd.json.properties ?? {};
    for (const [field, value] of Object.entries(s.input)) {
      if (!props[field]) {
        err('campo_desconocido', t('Paso {n}: el comando {command} no conoce el campo "{field}". Usa uno de: {props}.', { n, command: s.command, field, props: Object.keys(props).join(', ') }), i, field);
        continue;
      }
      const zf = zodField(cmd, field);
      if (typeof value === 'object' && 'param' in value) {
        const p = def.params.find((x) => x.name === value.param);
        if (!p) { err('parametro_desconocido', t('Paso {n}: "{field}" usa el parámetro "{param}", que no está en la lista de parámetros.', { n, field, param: value.param }), i, field); continue; }
        usedParams.add(p.name);
        const why = typeProblem(zf, props[field], SAMPLE[p.type]);
        if (why) err('tipo_distinto', t('Paso {n}: el parámetro "{label}" es {type} y "{field}" no lo acepta ({why}).', { n, label: p.label, type: p.type, field, why }), i, field);
      } else if (typeof value === 'object' && 'paso' in value) {
        if (value.paso >= n) err('referencia_adelante', t('Paso {n}: "{field}" usa lo que regresa el paso {paso}, que todavía no corre. Solo se puede usar un paso anterior.', { n, field, paso: value.paso }), i, field);
        else warn('referencia_resultado', t('Paso {n}: "{field}" toma "{campo}" de lo que regrese el paso {paso}. Compruébalo con el ensayo.', { n, field, campo: value.campo, paso: value.paso }), i, field);
      } else {
        const why = valueProblem(zf, value);
        if (why) err('valor_invalido', t('Paso {n}: el valor "{value}" de "{field}" no lo acepta el comando: {why}.', { n, value: String(value), field, why }), i, field);
      }
    }
    for (const f of cmd.json.required ?? []) {
      if (!(f in s.input)) err('falta_obligatorio', t('Paso {n}: el comando {command} pide "{f}" y la macro no se lo da (fijo, parámetro o de un paso anterior).', { n, command: s.command, f }), i, f);
    }
  });
  for (const p of def.params) if (!usedParams.has(p.name)) warn('parametro_sin_uso', t('El parámetro "{label}" no se usa en ningún paso.', { label: p.label }));
  return { ok: !problems.some((p) => p.nivel === 'error'), problemas: problems, permisos: [...permisos].sort(), definicion: def };
}

/** Lee un campo con puntos (por ejemplo "result.lpnCode" o "lines.0.qty"). */
function pick(obj: unknown, path: string): unknown {
  let cur: unknown = obj;
  for (const part of path.split('.')) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

// ---------------------------------------------------------------------
// Textos visibles de un comando
// ---------------------------------------------------------------------

/** Texto plano: sin etiquetas HTML ni enlaces (se muestran en pantallas de todos). */
const plainText = (max: number) => z.string().trim().min(1).max(max)
  .refine((v) => !/[<>]/.test(v), t('Sin etiquetas HTML: solo texto.'))
  .refine((v) => !/(https?:|www\.|javascript:)/i.test(v), t('Sin enlaces: solo texto.'));

export const commandTextSchema = z.object({
  etiqueta: plainText(60).optional(),
  descripcion: plainText(300).optional(),
  ayuda: plainText(500).optional(),
}).strict().refine((v) => v.etiqueta || v.descripcion || v.ayuda, m('Escribe al menos la etiqueta, la descripción o la ayuda.'));

export function registerCommandDesigns(r: Registry) {
  const macroCode = z.string().trim().regex(MACRO_CODE, m('Usa minúsculas, números y guion bajo (por ejemplo recibir_y_acomodar).'));
  const whCode = z.string().trim().min(1).max(64).optional();

  /** Falla con todos los problemas para que la pantalla los muestre. */
  const failIfErrors = (v: { problemas: FlowProblem[] }, what: string) => {
    const errors = v.problemas.filter((p) => p.nivel === 'error');
    if (errors.length) throw invalid(t('No se puede {what}: {errors}', { what, errors: errors.map((e) => e.mensaje).join(' ') }), { problemas: v.problemas });
  };

  const publishApproval = async (ctx: CommandContext, reason: string, warehouseCode?: string) => {
    if (!(await resolveSetting<boolean>(ctx.tx, ctx.orgId, FLOW_PUBLISH_APPROVAL.key)).value) return null;
    const wh = warehouseCode ? await warehouseByCode(ctx.tx, ctx.orgId, warehouseCode) : null;
    return { reason, warehouseId: wh?.id ?? null };
  };

  r.command({
    name: 'macro.validate',
    description: m('Revisa un comando compuesto (macro) sin guardarlo: que cada paso sea un comando existente que se puede encadenar, que reciba sus datos obligatorios y que los tipos coincidan. Dice qué permisos necesita quien la corra.'),
    permission: 'macro.edit',
    input: z.object({ code: macroCode, definicion: z.unknown() }),
    async handler(_ctx, i) {
      const v = validateMacro(r, i.definicion);
      return { ok: v.ok, problemas: v.problemas, permisos: v.permisos };
    },
  });

  r.command({
    name: 'macro.save_draft',
    description: m('Guarda un comando compuesto (macro) como borrador, en una versión nueva. No se guarda si tiene errores.'),
    permission: 'macro.edit',
    input: z.object({ code: macroCode, definicion: z.unknown(), warehouseCode: whCode, nota: z.string().trim().max(500).optional() }),
    async handler(ctx, i) {
      const scope = await designScope(ctx, i.warehouseCode);
      const v = validateMacro(r, i.definicion);
      failIfErrors(v, t('guardar la macro'));
      const row = await insertVersion(ctx, { kind: 'macro', key: i.code, warehouseId: scope.warehouseId, definition: v.definicion, problems: v.problemas, note: i.nota });
      await ctx.audit('macro.save_draft', 'design_version', row.id, null, { code: i.code, version: row.version });
      return { version: row.version, problemas: v.problemas, permisos: v.permisos };
    },
  });

  r.command({
    name: 'macro.publish',
    description: m('Publica una versión de un comando compuesto (macro): desde ese momento se puede correr con macro.run. Si hay avisos, hay que aceptarlos. Puede pedir aprobación (flows.publish_requires_approval).'),
    permission: 'macro.publish',
    input: z.object({
      code: macroCode,
      /** Número de versión, o "ultima" para el último borrador guardado. */
      version: z.union([z.number().int().min(1), z.literal('ultima')]),
      warehouseCode: whCode,
      aceptoAvisos: z.boolean().default(false),
    }),
    async needsApproval(i, ctx) {
      return publishApproval(ctx, t('Publicar la versión {version} de la macro {code}', { version: i.version, code: i.code }), i.warehouseCode);
    },
    async handler(ctx, i) {
      const scope = await designScope(ctx, i.warehouseCode);
      const version = i.version === 'ultima' ? await latestVersion(ctx.tx, ctx.orgId, 'macro', i.code, scope.warehouseId) : i.version;
      const row = await versionRow(ctx.tx, ctx.orgId, 'macro', i.code, scope.warehouseId, version);
      if (!row) throw missing(t('No encontré la versión {version} de la macro {code}.', { version: i.version, code: i.code }));
      if (row.status === 'published') throw conflict(t('La versión {version} ya está publicada.', { version }));
      const v = validateMacro(r, row.definition);
      failIfErrors(v, t('publicar la macro'));
      const avisos = v.problemas.filter((p) => p.nivel === 'aviso');
      if (avisos.length && !i.aceptoAvisos) throw invalid(t('Revisa los avisos antes de publicar: {avisos}', { avisos: avisos.map((a) => a.mensaje).join(' ') }), { problemas: v.problemas });
      const retired = await publishVersion(ctx, row, null);
      await ctx.audit('macro.publish', 'design_version', row.id, retired ? { version: retired } : null, { code: i.code, version, permisos: v.permisos });
      return { code: i.code, version, retirada: retired };
    },
  });

  r.command({
    name: 'macro.rollback',
    description: m('Vuelve atrás un comando compuesto (macro): publica otra vez una versión anterior o, sin versión, la retira (deja de poderse correr). Puede pedir aprobación.'),
    permission: 'macro.publish',
    input: z.object({ code: macroCode, warehouseCode: whCode, toVersion: z.number().int().min(1).optional(), motivo: z.string().trim().min(5).max(300) }),
    async needsApproval(i, ctx) {
      return publishApproval(ctx, t('Volver atrás la macro {code}: {motivo}', { code: i.code, motivo: i.motivo }), i.warehouseCode);
    },
    async handler(ctx, i) {
      const scope = await designScope(ctx, i.warehouseCode);
      if (!i.toVersion) {
        const retired = await retirePublished(ctx, 'macro', i.code, scope.warehouseId);
        await ctx.audit('macro.rollback', 'design_version', null, { version: retired }, { code: i.code, retirada: true, motivo: i.motivo });
        return { code: i.code, version: null, retirada: retired };
      }
      const old = await versionRow(ctx.tx, ctx.orgId, 'macro', i.code, scope.warehouseId, i.toVersion);
      if (!old) throw missing(t('No encontré la versión {toVersion} de la macro {code}.', { toVersion: i.toVersion, code: i.code }));
      const v = validateMacro(r, old.definition);
      failIfErrors(v, t('volver a la versión {toVersion}', { toVersion: i.toVersion }));
      const row = await insertVersion(ctx, { kind: 'macro', key: i.code, warehouseId: scope.warehouseId, definition: old.definition, problems: v.problemas, note: t('Vuelta a la versión {toVersion}: {motivo}', { toVersion: i.toVersion, motivo: i.motivo }), basedOn: i.toVersion });
      const retired = await publishVersion(ctx, row, null);
      await ctx.audit('macro.rollback', 'design_version', row.id, retired ? { version: retired } : null, { code: i.code, aVersion: i.toVersion, nueva: row.version, motivo: i.motivo });
      return { code: i.code, version: row.version, desde: i.toVersion, retirada: retired };
    },
  });

  r.command({
    name: 'macro.run',
    description: m('Corre un comando compuesto (macro) publicado: llama sus pasos en orden dentro de una sola transacción (si uno falla, no queda nada a medias). Cada paso revisa los permisos de quien la corre. Con ensayo (dryRun) no guarda nada.'),
    permission: 'macro.run',
    input: z.object({
      code: macroCode,
      /** Almacén de la macro (si hay una propia del almacén, manda esa). */
      warehouseCode: whCode,
      params: z.record(z.string(), z.union([z.string().max(300), z.number(), z.boolean()])).default({}),
    }),
    async handler(ctx, i) {
      const wh = i.warehouseCode ? await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode) : null;
      const row = (await publishedFor(ctx.tx, ctx.orgId, 'macro', wh?.id ?? null)).get(i.code);
      if (!row) throw missing(t('No encontré una macro publicada con el código {code}.', { code: i.code }));
      // Se revisa otra vez: un comando pudo cambiar desde que se publicó.
      const v = validateMacro(r, row.definition);
      failIfErrors(v, t('correr la macro'));
      const def = v.definicion!;
      for (const p of def.params) {
        const val = i.params[p.name];
        if (val === undefined || val === '') {
          if (p.required) throw invalid(t('Falta el dato "{label}".', { label: p.label }));
          continue;
        }
        if (typeof val !== p.type) throw invalid(t('"{label}" debe ser {type}.', { label: p.label, type: p.type === 'number' ? t('un número') : p.type === 'boolean' ? t('sí o no') : t('texto') }));
      }
      const results: unknown[] = [];
      for (const [idx, s] of def.steps.entries()) {
        // Solo se copian valores: fijos, parámetros o lo que regresó un paso anterior.
        const input: Record<string, unknown> = {};
        for (const [field, value] of Object.entries(s.input)) {
          if (typeof value === 'object' && 'param' in value) {
            if (i.params[value.param] !== undefined && i.params[value.param] !== '') input[field] = i.params[value.param];
          } else if (typeof value === 'object' && 'paso' in value) {
            input[field] = pick(results[value.paso - 1], value.campo);
          } else input[field] = value;
        }
        try {
          results.push(await ctx.call(s.command, input));
        } catch (e) {
          throw invalid(t('Paso {idx} ({command}): {message}', { idx: idx + 1, command: s.command, message: (e as Error).message }));
        }
      }
      await ctx.audit('macro.run', 'design_version', row.id, null, { code: i.code, version: row.version, params: i.params, pasos: def.steps.map((s) => s.command) });
      return { code: i.code, version: row.version, resultados: results };
    },
  });

  r.query({
    name: 'view.macros',
    description: m('Comandos compuestos (macros): versión publicada, último borrador, definición, parámetros que piden y permisos que necesita quien los corre.'),
    permission: 'view.flows',
    input: z.object({ warehouseCode: z.string().optional() }),
    async handler(ctx, i) {
      const wh = i.warehouseCode ? await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode) : null;
      const rows = await ctx.db<{ key: string; version: number; status: string; definition: MacroDefinition; warehouse_id: string | null; note: string | null }[]>`
        SELECT DISTINCT ON (key, status = 'published') key, version, status, definition, warehouse_id, note
        FROM wms.design_version WHERE org_id = ${ctx.orgId} AND kind = 'macro' AND status <> 'retired'
          AND (warehouse_id IS NULL OR warehouse_id IS NOT DISTINCT FROM ${wh?.id ?? null})
        ORDER BY key, status = 'published', (warehouse_id IS NULL), version DESC`;
      const byKey = new Map<string, { code: string; publicada: number | null; borrador: number | null; definicion: MacroDefinition; permisos: string[]; nivel: string }>();
      for (const row of rows) {
        const cur = byKey.get(row.key) ?? { code: row.key, publicada: null, borrador: null, definicion: row.definition, permisos: [], nivel: row.warehouse_id ? (i.warehouseCode ?? '') : t('organización') };
        if (row.status === 'published') { cur.publicada = row.version; cur.definicion = row.definition; } else cur.borrador = Math.max(cur.borrador ?? 0, row.version);
        cur.permisos = validateMacro(r, cur.definicion).permisos;
        byKey.set(row.key, cur);
      }
      return [...byKey.values()];
    },
  });

  r.query({
    name: 'view.macro_versions',
    description: m('Historial de versiones de un comando compuesto (macro).'),
    permission: 'view.flows',
    input: z.object({ code: z.string().min(3).max(41), warehouseCode: z.string().optional() }),
    async handler(ctx, i) {
      const wh = i.warehouseCode ? await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode) : null;
      const rows = await listVersions(ctx.db, ctx.orgId, 'macro', i.code, wh?.id ?? null);
      return rows.map((v) => ({ version: v.version, status: v.status, nota: v.note, created_at: v.created_at, published_at: v.published_at, definicion: v.definition }));
    },
  });

  // ------------------------------------------------------------------
  // Textos visibles de los comandos
  // ------------------------------------------------------------------

  r.command({
    name: 'command_text.publish',
    description: m('Cambia la etiqueta, la descripción o la ayuda que ve la gente de un comando en la app (solo texto, sin HTML ni enlaces). El nombre del comando y lo que hace no cambian. Cada cambio es una versión nueva.'),
    permission: 'command_text.publish',
    input: z.object({ command: z.string().min(3).max(80), texto: z.unknown(), nota: z.string().trim().max(500).optional() }),
    async handler(ctx, i) {
      if (!r.getCommand(i.command) && !r.getQuery(i.command)) throw missing(t('No encontré el comando "{command}".', { command: i.command }));
      const parsed = commandTextSchema.safeParse(i.texto);
      if (!parsed.success) throw invalid(parsed.error.issues[0]?.message ?? t('Texto inválido.'));
      // Los textos son de toda la organización: los ve igual cada almacén.
      const scope = await designScope(ctx, null);
      const row = await insertVersion(ctx, { kind: 'command_text', key: i.command, warehouseId: scope.warehouseId, definition: parsed.data, note: i.nota });
      const retired = await publishVersion(ctx, row, null);
      await ctx.audit('command_text.publish', 'design_version', row.id, retired ? { version: retired } : null, { command: i.command, ...parsed.data });
      return { command: i.command, version: row.version };
    },
  });

  r.command({
    name: 'command_text.rollback',
    description: m('Vuelve atrás los textos de un comando: a una versión anterior o, sin versión, a los textos de fábrica.'),
    permission: 'command_text.publish',
    input: z.object({ command: z.string().min(3).max(80), toVersion: z.number().int().min(1).optional(), motivo: z.string().trim().min(5).max(300) }),
    async handler(ctx, i) {
      const scope = await designScope(ctx, null);
      if (!i.toVersion) {
        const retired = await retirePublished(ctx, 'command_text', i.command, scope.warehouseId);
        await ctx.audit('command_text.rollback', 'design_version', null, { version: retired }, { command: i.command, aFabrica: true, motivo: i.motivo });
        return { command: i.command, version: null };
      }
      const old = await versionRow(ctx.tx, ctx.orgId, 'command_text', i.command, scope.warehouseId, i.toVersion);
      if (!old) throw missing(t('No encontré la versión {toVersion} de los textos de {command}.', { toVersion: i.toVersion, command: i.command }));
      const row = await insertVersion(ctx, { kind: 'command_text', key: i.command, warehouseId: scope.warehouseId, definition: old.definition, note: t('Vuelta a la versión {toVersion}: {motivo}', { toVersion: i.toVersion, motivo: i.motivo }), basedOn: i.toVersion });
      await publishVersion(ctx, row, null);
      await ctx.audit('command_text.rollback', 'design_version', row.id, null, { command: i.command, aVersion: i.toVersion, motivo: i.motivo });
      return { command: i.command, version: row.version };
    },
  });

  r.query({
    name: 'view.command_texts',
    description: m('Etiquetas, descripciones y ayudas propias de los comandos (las que cambió la organización desde pantalla), con su versión.'),
    permission: 'me.view',
    input: z.object({}),
    async handler(ctx) {
      const rows = await publishedFor(ctx.db, ctx.orgId, 'command_text', null);
      return [...rows.values()].map((row) => ({ command: row.key, version: row.version, ...(row.definition as Record<string, string>) }));
    },
  });
}
