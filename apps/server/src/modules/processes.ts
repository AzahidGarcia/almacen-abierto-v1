// Diseñador de PROCESOS del sistema: comandos, consultas y el efecto real.
//
// La pestaña "Procesos del sistema" del diseñador (apps/web/src/pages/
// DisenadorProcesos.tsx) y el chatbot usan estos nombres fijos:
//   process.validate    revisa una definición y regresa problemas, diagrama y efectos (no guarda)
//   process.save_draft  guarda una versión nueva como borrador (si no tiene errores)
//   process.publish     publica una versión (con aprobación si flows.publish_requires_approval lo pide)
//   process.rollback    vuelve a una versión anterior o a lo de fábrica
//   view.processes, view.process_versions
// Las versiones viven en wms.design_version con kind = 'process' (migración 270),
// igual que los flujos de la pistola (design-store.ts).
//
// Efecto real (lo único que cambia lo que hace el sistema): stageOn() y
// triggerOn() (process-gates.ts) leen la versión publicada del almacén (si no, la de la
// organización; si no hay, lo de fábrica = todo activo). Los módulos las
// llaman en los puntos marcados como "cableado" en process-design.ts:
//   inbound-core.ts  inspección de calidad, acomodo en dos pasos y acomodo listo al recibir
//   counts.ts        disparadores de conteo por evento
//   returns.ts       inspección de devoluciones
//   loads.ts         sello obligatorio al cerrar la carga
//   devices-core.ts  etiqueta al cerrar la caja
// Todo lo demás del proceso solo documenta, y la pantalla lo dice.
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import type { QueryContext } from '../core/types.js';
import { hasPermission } from '../core/authz.js';
import { resolveSetting } from '../core/config.js';
import { conflict, invalid, missing } from '../core/errors.js';
import { PROCESS_COMMANDS } from '../core/custom-rules-schema.js';
import type { Tx } from '../db/client.js';
import type { RuleInfo } from './flow-design.js';
import { FLOW_PUBLISH_APPROVAL, commandInfo } from './flows.js';
import { warehouseByCode } from './lookup.js';
import {
  designScope, insertVersion, latestVersion, listVersions, publishVersion, publishedFor, retirePublished, versionRow,
} from './design-store.js';
import {
  KNOWN_EVENTS, PROCESSES, PROCESS_IDS, factoryDefinition, processById, processDefinitionSchema, processDoc, validateProcess,
  type ProcessDefinition, type ProcessValidation, type ProcessValidationContext,
} from './process-design.js';
import { m, t, tn } from '../idiomas/index.js';

const processId = z.string().superRefine((v, ctx) => {
  if (!PROCESS_IDS.includes(v)) ctx.addIssue({ code: 'custom', message: t('Elige uno de estos procesos: {list}.', { list: PROCESS_IDS.join(', ') }) });
});
const whCode = z.string().trim().min(1).max(64).optional();

// ---------------------------------------------------------------------
// Contexto de validación (lo que hay en la base)
// ---------------------------------------------------------------------

/** Nivel de un ajuste para mostrarlo: "almacén WH1", "clase ALIMENTO"... */
function nivelEnPalabras(kind: string, code: string): string {
  switch (kind) {
    case 'org': return t('organización');
    case 'warehouse': return t('almacén {code}', { code });
    case 'zone': return t('zona {code}', { code });
    case 'location': return t('ubicación {code}', { code });
    case 'location_type': return t('tipo de ubicación {code}', { code });
    case 'item_class': return t('clase {code}', { code });
    case 'item_family': return t('familia {code}', { code });
    case 'item': return t('artículo {code}', { code });
    case 'owner': return t('dueño {code}', { code });
    case 'item_warehouse': return t('artículo {code} en su almacén', { code });
    default: return kind;
  }
}

/** Filas de ajustes con su nivel en palabras y su almacén (si el nivel es de un almacén). */
async function settingLevels(db: Tx, orgId: string, keys: string[]) {
  if (!keys.length) return [];
  const rows = await db<{ key: string; value: unknown; scope_kind: string; codigo: string | null; warehouse_id: string | null }[]>`
    SELECT s.key, s.value, s.scope_kind,
      CASE s.scope_kind
        WHEN 'warehouse' THEN (SELECT code FROM wms.warehouse WHERE id = s.scope_id)
        WHEN 'zone' THEN (SELECT code FROM wms.zone WHERE id = s.scope_id)
        WHEN 'location' THEN (SELECT code FROM wms.location WHERE id = s.scope_id)
        WHEN 'location_type' THEN (SELECT code FROM wms.location_type WHERE id = s.scope_id)
        WHEN 'item_class' THEN (SELECT code FROM wms.item_class WHERE id = s.scope_id)
        WHEN 'item_family' THEN (SELECT code FROM wms.item_family WHERE id = s.scope_id)
        WHEN 'item' THEN (SELECT sku FROM wms.item WHERE id = s.scope_id)
        WHEN 'owner' THEN (SELECT code FROM wms.owner WHERE id = s.scope_id)
        WHEN 'item_warehouse' THEN (SELECT it.sku FROM wms.item_warehouse iw JOIN wms.item it ON it.id = iw.item_id WHERE iw.id = s.scope_id)
      END AS codigo,
      CASE s.scope_kind
        WHEN 'warehouse' THEN s.scope_id
        WHEN 'zone' THEN (SELECT warehouse_id FROM wms.zone WHERE id = s.scope_id)
        WHEN 'location' THEN (SELECT warehouse_id FROM wms.location WHERE id = s.scope_id)
        WHEN 'item_warehouse' THEN (SELECT warehouse_id FROM wms.item_warehouse WHERE id = s.scope_id)
      END AS warehouse_id
    FROM wms.setting s
    WHERE s.org_id = ${orgId} AND s.archived_at IS NULL AND s.key = ANY(${keys})
    ORDER BY s.key, 3`;
  return rows.map((x) => ({ key: x.key, value: x.value, warehouse_id: x.warehouse_id, nivel: nivelEnPalabras(x.scope_kind, x.codigo ?? '') }));
}

/**
 * Por cada elemento cableado: en qué niveles un ajuste lo enciende a propósito
 * (solo ajustes guardados, no el valor por defecto). Para un diseño de un
 * almacén se ignoran los ajustes de otros almacenes.
 */
async function switchedOnBySettings(db: Tx, orgId: string, warehouseId: string | null, processIdValue: string): Promise<Record<string, string[]>> {
  const proc = processById(processIdValue)!;
  const wired = [
    ...proc.etapas.filter((s) => s.cableado).map((s) => ({ id: s.id, ajustes: s.cableado!.ajustes })),
    ...proc.disparadores.filter((t) => t.cableado).map((t) => ({ id: t.id, ajustes: t.cableado!.ajustes })),
  ];
  const rows = await settingLevels(db, orgId, [...new Set(wired.flatMap((w) => w.ajustes.map((a) => a.key)))]);
  const out: Record<string, string[]> = {};
  for (const w of wired) {
    const levels: string[] = [];
    for (const a of w.ajustes) {
      for (const r of rows.filter((x) => x.key === a.key)) {
        if (warehouseId && r.warehouse_id && r.warehouse_id !== warehouseId) continue;
        if (a.enciende(r.value)) levels.push(`${r.nivel} (${a.key})`);
      }
    }
    if (levels.length) out[`${proc.id}.${w.id}`] = levels;
  }
  return out;
}

export function registerProcesses(r: Registry) {
  /** Arma el contexto con lo que hay en la base y valida. */
  async function validation(ctx: { tx: Tx; orgId: string }, id: string, raw: unknown, warehouseId: string | null, baseVersion?: number | null): Promise<ProcessValidation> {
    const [roles, rules, clases, propietarios, zonas, hooks, latest, encendido] = await Promise.all([
      ctx.tx<{ code: string; permissions: string[] }[]>`SELECT code, permissions FROM wms.role WHERE org_id = ${ctx.orgId}`,
      ctx.tx<RuleInfo[]>`SELECT code, name, hook, status FROM wms.custom_rule WHERE org_id = ${ctx.orgId} ORDER BY code`,
      ctx.tx<{ code: string }[]>`SELECT code FROM wms.item_class WHERE org_id = ${ctx.orgId}`,
      ctx.tx<{ code: string }[]>`SELECT code FROM wms.owner WHERE org_id = ${ctx.orgId}`,
      ctx.tx<{ code: string }[]>`
        SELECT DISTINCT z.code FROM wms.zone z JOIN wms.warehouse w ON w.id = z.warehouse_id
        WHERE w.org_id = ${ctx.orgId} AND (${warehouseId}::uuid IS NULL OR z.warehouse_id = ${warehouseId}::uuid)`,
      ctx.tx<{ event_types: string[] }[]>`SELECT event_types FROM wms.webhook_subscription WHERE org_id = ${ctx.orgId} AND active`,
      latestVersion(ctx.tx, ctx.orgId, 'process', id, warehouseId),
      switchedOnBySettings(ctx.tx, ctx.orgId, warehouseId, id),
    ]);
    // Etapas con clases y propietarios a la vez: ¿hay algún artículo que cumpla las dos?
    const vacias = new Set<string>();
    const parsed = processDefinitionSchema.safeParse(raw);
    if (parsed.success) {
      for (const s of parsed.data.etapas) {
        const c = s.condiciones;
        if (!c?.clases?.length || !c.propietarios?.length) continue;
        const [hit] = await ctx.tx`
          SELECT 1 FROM wms.item i JOIN wms.item_class ic ON ic.id = i.item_class_id JOIN wms.owner o ON o.id = i.owner_id
          WHERE i.org_id = ${ctx.orgId} AND ic.code = ANY(${c.clases}) AND o.code = ANY(${c.propietarios}) LIMIT 1`;
        if (!hit) vacias.add(s.id);
      }
    }
    const vctx: ProcessValidationContext = {
      command: (name) => commandInfo(r, name),
      roles,
      hasPermission,
      codigos: { clases: new Set(clases.map((x) => x.code)), propietarios: new Set(propietarios.map((x) => x.code)), zonas: new Set(zonas.map((x) => x.code)) },
      combinacionesVacias: vacias,
      encendidoPorAjuste: encendido,
      rules,
      processCommands: PROCESS_COMMANDS,
      webhookEvents: new Set(hooks.flatMap((h) => h.event_types)),
      baseVersion: baseVersion ?? null,
      latestVersion: latest || null,
    };
    return validateProcess(id, raw, vctx);
  }

  /** Lanza el error con todos los problemas para que la pantalla los señale. */
  function failIfErrors(v: ProcessValidation, what: string) {
    const errors = v.problemas.filter((p) => p.nivel === 'error');
    if (!errors.length) return;
    throw invalid(tn(errors.length, 'No se puede {what}: hay un problema. {list}', 'No se puede {what}: hay {n} problemas. {list}', { what, list: errors.map((e) => e.mensaje).join(' ') }), { problemas: v.problemas });
  }

  /** Documentación al publicar: Markdown con tabla y diagrama (se guarda en doc_md). */
  const docOf = (id: string, def: ProcessDefinition, origen: string) => processDoc(processById(id)!, def, '##', origen);

  r.command({
    name: 'process.validate',
    description: m('Revisa un proceso del sistema (recepción, acomodo, conteo, surtido y embarque…) antes de guardarlo: etapas obligatorias, orden, comandos y roles, condiciones, aprobaciones, disparadores, eventos sin consumidor y choques con ajustes y reglas propias. Regresa problemas, diagrama y qué tiene efecto real. No guarda nada.'),
    permission: 'process.validate',
    input: z.object({
      processId,
      definicion: z.unknown(),
      warehouseCode: whCode,
      /** Versión sobre la que se empezó a editar (avisa si alguien guardó otra). */
      baseVersion: z.number().int().min(0).optional(),
    }),
    async handler(ctx, i) {
      const scope = await designScope(ctx, i.warehouseCode);
      const v = await validation(ctx, i.processId, i.definicion, scope.warehouseId, i.baseVersion);
      return { ok: v.ok, problemas: v.problemas, mermaid: v.mermaid, efectos: v.efectos };
    },
  });

  r.command({
    name: 'process.save_draft',
    description: m('Guarda un proceso del sistema como borrador (versión nueva). No se guarda si tiene errores; los avisos quedan anotados para revisarlos al publicar. Un borrador no cambia nada en la operación.'),
    permission: 'process.edit',
    input: z.object({
      processId,
      definicion: z.unknown(),
      warehouseCode: whCode,
      baseVersion: z.number().int().min(0).optional(),
      nota: z.string().trim().max(500).optional(),
    }),
    async handler(ctx, i) {
      const scope = await designScope(ctx, i.warehouseCode);
      const v = await validation(ctx, i.processId, i.definicion, scope.warehouseId, i.baseVersion);
      failIfErrors(v, t('guardar el borrador'));
      const row = await insertVersion(ctx, {
        kind: 'process', key: i.processId, warehouseId: scope.warehouseId, definition: v.definicion, problems: v.problemas, note: i.nota, basedOn: i.baseVersion ?? null,
      });
      await ctx.audit('process.save_draft', 'design_version', row.id, null, { processId: i.processId, version: row.version, warehouse: scope.warehouseCode ?? t('organización') });
      return { version: row.version, problemas: v.problemas };
    },
  });

  r.command({
    name: 'process.publish',
    description: m('Publica una versión de un proceso del sistema en un almacén o en toda la organización: las etapas y disparadores con efecto real se leen desde ese momento y su documentación se regenera. Si hay avisos, hay que aceptarlos. Puede pedir aprobación (ajuste flows.publish_requires_approval).'),
    permission: 'process.publish',
    input: z.object({
      processId,
      /** Número de versión, o "ultima" para el último borrador guardado (lo usa la migración entre ambientes). */
      version: z.union([z.number().int().min(1), z.literal('ultima')]),
      warehouseCode: whCode,
      /** Confirmo que revisé los avisos (controles que se apagan, eventos sin consumidor…). */
      aceptoAvisos: z.boolean().default(false),
      nota: z.string().trim().max(500).optional(),
    }),
    async needsApproval(i, ctx) {
      if (!(await resolveSetting<boolean>(ctx.tx, ctx.orgId, FLOW_PUBLISH_APPROVAL.key)).value) return null;
      const wh = i.warehouseCode ? await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode) : null;
      const version = i.version === 'ultima' ? await latestVersion(ctx.tx, ctx.orgId, 'process', i.processId, wh?.id ?? null) : i.version;
      const row = await versionRow(ctx.tx, ctx.orgId, 'process', i.processId, wh?.id ?? null, version);
      if (!row) throw missing(t('No encontré la versión {version} del proceso {processId}.', { version: i.version, processId: i.processId }));
      return { reason: i.warehouseCode ? t('Publicar la versión {version} del proceso {name} en {warehouse}', { version, name: t(processById(i.processId)!.nombre), warehouse: i.warehouseCode }) : t('Publicar la versión {version} del proceso {name} en toda la organización', { version, name: t(processById(i.processId)!.nombre) }), warehouseId: wh?.id ?? null };
    },
    async handler(ctx, i) {
      const scope = await designScope(ctx, i.warehouseCode);
      const version = i.version === 'ultima' ? await latestVersion(ctx.tx, ctx.orgId, 'process', i.processId, scope.warehouseId) : i.version;
      const row = await versionRow(ctx.tx, ctx.orgId, 'process', i.processId, scope.warehouseId, version);
      if (!row) throw missing(t('No encontré la versión {version} del proceso {processId}.', { version: i.version, processId: i.processId }));
      if (row.status === 'published') throw conflict(t('La versión {version} ya está publicada.', { version }));
      // Se revisa otra vez contra el sistema de hoy: un ajuste, un rol o una regla pudo cambiar desde el borrador.
      const v = await validation(ctx, i.processId, row.definition, scope.warehouseId);
      failIfErrors(v, t('publicar'));
      const avisos = v.problemas.filter((p) => p.nivel === 'aviso' && p.codigo !== 'version_nueva');
      if (avisos.length && !i.aceptoAvisos) {
        throw invalid(tn(avisos.length, 'Hay un aviso que revisar antes de publicar: {list} Si estás de acuerdo, marca "Revisé el aviso y estoy de acuerdo".', 'Hay {n} avisos que revisar antes de publicar: {list} Si estás de acuerdo, marca "Revisé los {n} avisos y estoy de acuerdo".', { list: avisos.map((a) => a.mensaje).join(' ') }), { problemas: v.problemas });
      }
      const retired = await publishVersion(ctx, row, docOf(i.processId, v.definicion!, `${version}${scope.warehouseCode ? ` ${t('del almacén {code}', { code: scope.warehouseCode })}` : ` ${t('de la organización')}`}`));
      await ctx.audit('process.publish', 'design_version', row.id, retired ? { version: retired } : null, {
        processId: i.processId, version, warehouse: scope.warehouseCode ?? t('organización'), nota: i.nota ?? null, avisos: avisos.map((a) => a.mensaje),
      });
      await ctx.emit('process.published', { processId: i.processId, version, warehouseCode: scope.warehouseCode });
      return { processId: i.processId, version, retirada: retired, avisos: avisos.length };
    },
  });

  r.command({
    name: 'process.rollback',
    description: m('Vuelve atrás un proceso del sistema: publica otra vez una versión anterior (como versión nueva) o, sin versión, retira la publicada y el proceso vuelve a lo de fábrica (o al de la organización). Puede pedir aprobación.'),
    permission: 'process.publish',
    input: z.object({
      processId,
      warehouseCode: whCode,
      /** Versión a la que se regresa; sin ella se vuelve a lo de fábrica. */
      toVersion: z.number().int().min(1).optional(),
      motivo: z.string().trim().min(5).max(300),
    }),
    async needsApproval(i, ctx) {
      if (!(await resolveSetting<boolean>(ctx.tx, ctx.orgId, FLOW_PUBLISH_APPROVAL.key)).value) return null;
      const wh = i.warehouseCode ? await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode) : null;
      return { reason: i.toVersion ? t('Volver atrás el proceso {name} a la versión {version}: {motivo}', { name: t(processById(i.processId)!.nombre), version: i.toVersion, motivo: i.motivo }) : t('Volver atrás el proceso {name} a lo de fábrica: {motivo}', { name: t(processById(i.processId)!.nombre), motivo: i.motivo }), warehouseId: wh?.id ?? null };
    },
    async handler(ctx, i) {
      const scope = await designScope(ctx, i.warehouseCode);
      if (!i.toVersion) {
        const retired = await retirePublished(ctx, 'process', i.processId, scope.warehouseId);
        await ctx.audit('process.rollback', 'design_version', null, { version: retired }, { processId: i.processId, aFabrica: true, motivo: i.motivo, warehouse: scope.warehouseCode ?? t('organización') });
        await ctx.emit('process.published', { processId: i.processId, version: null, warehouseCode: scope.warehouseCode });
        return { processId: i.processId, version: null, retirada: retired };
      }
      const old = await versionRow(ctx.tx, ctx.orgId, 'process', i.processId, scope.warehouseId, i.toVersion);
      if (!old) throw missing(t('No encontré la versión {toVersion} del proceso {processId}.', { toVersion: i.toVersion, processId: i.processId }));
      // La versión vieja se revisa contra el sistema de hoy antes de volver a publicarla.
      const v = await validation(ctx, i.processId, old.definition, scope.warehouseId);
      failIfErrors(v, t('volver a la versión {toVersion}', { toVersion: i.toVersion }));
      const row = await insertVersion(ctx, {
        kind: 'process', key: i.processId, warehouseId: scope.warehouseId, definition: old.definition, problems: v.problemas,
        note: t('Vuelta a la versión {toVersion}: {motivo}', { toVersion: i.toVersion, motivo: i.motivo }), basedOn: i.toVersion,
      });
      const retired = await publishVersion(ctx, row, docOf(i.processId, v.definicion!, t('{version} (igual a la {toVersion})', { version: row.version, toVersion: i.toVersion })));
      await ctx.audit('process.rollback', 'design_version', row.id, retired ? { version: retired } : null, { processId: i.processId, aVersion: i.toVersion, nueva: row.version, motivo: i.motivo });
      await ctx.emit('process.published', { processId: i.processId, version: row.version, warehouseCode: scope.warehouseCode });
      return { processId: i.processId, version: row.version, desde: i.toVersion, retirada: retired };
    },
  });

  // ------------------------------------------------------------------
  // Consultas
  // ------------------------------------------------------------------

  const warehouseIdOf = async (ctx: QueryContext, code?: string) => (code ? (await warehouseByCode(ctx.db, ctx.orgId, code)).id : null);

  r.query({
    name: 'view.processes',
    description: m('Procesos del sistema para el diseñador: de dónde sale cada uno (fábrica, organización o almacén), su versión publicada, si hay un borrador más nuevo, su definición editable, el catálogo de fábrica (qué es obligatorio, el orden mínimo y qué tiene efecto real) y la documentación con su diagrama.'),
    permission: 'view.processes',
    input: z.object({ warehouseCode: z.string().optional() }),
    async handler(ctx, i) {
      const warehouseId = await warehouseIdOf(ctx, i.warehouseCode);
      const published = await publishedFor(ctx.db, ctx.orgId, 'process', warehouseId);
      const latest = await ctx.db<{ key: string; version: number; draft: number | null }[]>`
        SELECT key, max(version) AS version, max(version) FILTER (WHERE status = 'draft') AS draft FROM wms.design_version
        WHERE org_id = ${ctx.orgId} AND kind = 'process' AND warehouse_id IS NOT DISTINCT FROM ${warehouseId} GROUP BY key`;
      const roles = await ctx.db<{ code: string }[]>`SELECT code FROM wms.role WHERE org_id = ${ctx.orgId} ORDER BY code`;
      const d = r.describe();
      const procesos = PROCESSES.map((p) => {
        const row = published.get(p.id) ?? null;
        const def = row ? (row.definition as ProcessDefinition) : factoryDefinition(p);
        const l = latest.find((x) => x.key === p.id);
        const origen = row ? (row.warehouse_id ? 'almacen' : 'organizacion') : 'fabrica';
        return {
          id: p.id,
          nombre: p.nombre,
          descripcion: p.descripcion,
          origen,
          version: row?.version ?? null,
          borrador: l?.draft ?? null,
          ultima: l?.version ?? 0,
          definicion: def,
          // Lo que no se cambia desde la pantalla: obligatorias, orden mínimo y efecto real.
          fabrica: {
            definicion: factoryDefinition(p),
            etapas: p.etapas.map((s) => ({
              id: s.id, nombre: s.nombre, descripcion: s.descripcion, comandos: s.comandos, obligatoria: s.obligatoria, despuesDe: s.despuesDe, rol: s.rol,
              cableado: s.cableado ? { donde: s.cableado.donde, alApagar: s.cableado.alApagar, ajustes: s.cableado.ajustes.map((a) => a.key), condiciones: s.cableado.condiciones } : null,
            })),
            disparadores: p.disparadores.map((t) => ({
              id: t.id, nombre: t.nombre, etapa: t.etapa, crea: t.crea, nota: t.nota ?? null,
              cableado: t.cableado ? { donde: t.cableado.donde, alApagar: t.cableado.alApagar, ajustes: t.cableado.ajustes.map((a) => a.key) } : null,
            })),
          },
          markdown: processDoc(p, def, '##', row ? `${row.version}` : t('de fábrica')),
        };
      });
      return {
        procesos,
        // Para "Agregar paso": cualquier comando registrado (la lógica no se edita aquí).
        comandos: d.commands.map((c) => ({ name: c.name, description: c.description, approval: c.approval })),
        eventos: KNOWN_EVENTS,
        roles: roles.map((x) => x.code),
      };
    },
  });

  r.query({
    name: 'view.process_versions',
    description: m('Historial de versiones de un proceso del sistema en un nivel (organización o almacén): estado, quién y cuándo, nota y avisos.'),
    permission: 'view.processes',
    input: z.object({ processId: z.string().min(2).max(60), warehouseCode: z.string().optional() }),
    async handler(ctx, i) {
      const rows = await listVersions(ctx.db, ctx.orgId, 'process', i.processId, await warehouseIdOf(ctx, i.warehouseCode));
      return rows.map((v) => ({
        version: v.version, status: v.status, nivel: v.warehouse_code ?? t('organización'), nota: v.note, desde: v.based_on,
        avisos: (v.problems as { nivel: string }[]).filter((p) => p.nivel === 'aviso').length,
        created_at: v.created_at, published_at: v.published_at, retired_at: v.retired_at, definicion: v.definition, documentacion: v.doc_md,
      }));
    },
  });
}
