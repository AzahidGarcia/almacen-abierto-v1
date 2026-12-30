// Diseñador de flujos de la pistola: comandos y consultas.
//
// La pantalla "Diseñador de flujos" (apps/web/src/pages/Disenador.tsx) y el
// chatbot usan estos nombres fijos:
//   flow.validate    revisa una definición y regresa problemas y diagrama
//   flow.rehearse    ensayo: recorre el flujo con datos de prueba y prueba el comando sin guardar (dryRun)
//   flow.save_draft  guarda una versión nueva como borrador (si no tiene errores)
//   flow.publish     publica una versión (con aprobación si el ajuste lo pide)
//   flow.rollback    vuelve a una versión anterior o a lo de fábrica
//   view.flows, view.flow_versions, view.flow_catalog, view.flow_doc
// Y aquí vive view.rf_flows (antes en ui.ts): lo que corre la pistola. Usa la
// versión publicada del almacén, si no la de la organización, y si no hay,
// el flujo de fábrica con su variante de Personalizar (ui.rf_variants).
//
// La lógica de validación y el diagrama están en flow-design.ts.
import { z } from 'zod';
import { toJsonSchema, type Registry } from '../core/registry.js';
import type { CommandContext, QueryContext } from '../core/types.js';
import { defineSetting, resolveSetting } from '../core/config.js';
import { conflict, invalid, missing } from '../core/errors.js';
import { PROCESS_COMMANDS } from '../core/custom-rules-schema.js';
import type { Services } from './index.js';
import { warehouseByCode } from './lookup.js';
import { BASE_FLOWS, RF_VARIANTS, applyVariant, type RfFlow, type RfVariant } from './ui.js';
import {
  CUSTOM_FLOW_ID, NOT_FROM_RF, definitionOf, definitionSchema, flowDoc, rehearse, toRfFlow, validateFlow,
  type CommandInfo, type FlowDefinition, type FlowValidation, type JsonSchema, type RuleInfo, type ValidationContext,
} from './flow-design.js';
import {
  designScope, insertVersion, latestVersion, listVersions, publishVersion, publishedFor, retirePublished, versionRow, type DesignRow,
} from './design-store.js';
import { m, t, tn } from '../idiomas/index.js';

/** Publicar un flujo o una macro pide la aprobación de otra persona. */
export const FLOW_PUBLISH_APPROVAL = defineSetting({
  key: 'flows.publish_requires_approval',
  label: m('Publicar flujos y macros pide aprobación'),
  description: m('Si está activo, publicar o volver atrás un flujo de la pistola o un comando compuesto necesita que otra persona lo apruebe.'),
  default: false,
  schema: z.boolean(),
  scopes: ['org'],
});

const flowId = z.string().trim().min(2).max(60).refine(
  (v) => BASE_FLOWS.some((f) => f.id === v) || CUSTOM_FLOW_ID.test(v),
  m('Usa el id de un flujo de fábrica o uno nuevo que empiece con x_ (por ejemplo x_recibir_frio).'),
);
const whCode = z.string().trim().min(1).max(64).optional();

/** JSON Schema de la entrada de cada comando, calculado una vez (el registro no cambia después de arrancar). */
const schemaCache = new WeakMap<Registry, Map<string, JsonSchema>>();

/** Lo que la validación necesita saber de un comando registrado. */
export function commandInfo(r: Registry, name: string): CommandInfo | undefined {
  const entry = r.getCommand(name);
  if (!entry) return undefined;
  const d = entry.definition;
  let cache = schemaCache.get(r);
  if (!cache) schemaCache.set(r, (cache = new Map()));
  let json = cache.get(name);
  if (!json) cache.set(name, (json = toJsonSchema(d.input) as JsonSchema));
  return {
    name, description: d.description, permission: d.permission ?? d.name, destructive: !!d.destructive,
    approval: !!d.needsApproval, json, zod: d.input,
  };
}

/** Reglas propias de la organización (código, punto de enganche y estado). */
async function rulesOf(db: CommandContext['tx'], orgId: string): Promise<RuleInfo[]> {
  return db<RuleInfo[]>`SELECT code, name, hook, status FROM wms.custom_rule WHERE org_id = ${orgId} ORDER BY code`;
}

/** Variantes de Personalizar que valen en un almacén (o en la organización). */
async function variantsAt(db: CommandContext['tx'], orgId: string, warehouseId: string | null): Promise<RfVariant[]> {
  return (await resolveSetting<RfVariant[]>(db, orgId, RF_VARIANTS.key, { warehouseId })).value;
}

/**
 * Flujos que corre la pistola en un almacén. Para cada flujo de fábrica: el
 * diseño publicado del almacén, si no el de la organización, y si no hay,
 * el de fábrica con su variante. Después, los flujos nuevos publicados.
 */
export async function effectiveFlows(db: CommandContext['tx'], orgId: string, warehouseId: string | null) {
  const [published, variants] = await Promise.all([publishedFor(db, orgId, 'flow', warehouseId), variantsAt(db, orgId, warehouseId)]);
  const out: { flow: RfFlow; source: 'fabrica' | 'organizacion' | 'almacen'; row: DesignRow | null; oculto: boolean }[] = [];
  const fromRow = (id: string, row: DesignRow) => {
    const def = row.definition as FlowDefinition;
    return { flow: toRfFlow(id, def), source: row.warehouse_id ? 'almacen' as const : 'organizacion' as const, row, oculto: !!def.oculto };
  };
  for (const base of BASE_FLOWS) {
    const row = published.get(base.id);
    out.push(row ? fromRow(base.id, row) : { flow: applyVariant(base, variants.find((v) => v.flow === base.id)), source: 'fabrica', row: null, oculto: false });
  }
  for (const [id, row] of published) if (!BASE_FLOWS.some((f) => f.id === id)) out.push(fromRow(id, row));
  return out;
}

export function registerFlows(r: Registry, services: () => Services) {
  /** Arma el contexto de validación con lo que hay en la base. */
  async function validation(ctx: CommandContext, id: string, raw: unknown, warehouseId: string | null, baseVersion?: number | null): Promise<FlowValidation> {
    const [rules, variants, effective, latest] = await Promise.all([
      rulesOf(ctx.tx, ctx.orgId),
      variantsAt(ctx.tx, ctx.orgId, warehouseId),
      effectiveFlows(ctx.tx, ctx.orgId, warehouseId),
      latestVersion(ctx.tx, ctx.orgId, 'flow', id, warehouseId),
    ]);
    // Al publicar para toda la organización: ¿qué almacenes tienen su propio diseño de este flujo?
    const own = warehouseId ? [] : await ctx.tx<{ code: string }[]>`
      SELECT DISTINCT w.code FROM wms.design_version d JOIN wms.warehouse w ON w.id = d.warehouse_id
      WHERE d.org_id = ${ctx.orgId} AND d.kind = 'flow' AND d.key = ${id} AND d.status = 'published' ORDER BY w.code`;
    const vctx: ValidationContext = {
      command: (name) => commandInfo(r, name),
      rules,
      processCommands: PROCESS_COMMANDS,
      hasVariant: variants.some((v) => v.flow === id),
      otherFlows: effective.filter((e) => !e.oculto).map((e) => ({ id: e.flow.id, title: e.flow.title, command: e.flow.command })),
      baseVersion: baseVersion ?? null,
      latestVersion: latest || null,
      warehousesWithOwn: own.map((o) => o.code),
    };
    return validateFlow(id, raw, vctx);
  }

  /** Lanza el error con todos los problemas para que la pantalla los señale. */
  function failIfErrors(v: FlowValidation, what: string) {
    const errors = v.problemas.filter((p) => p.nivel === 'error');
    if (!errors.length) return;
    throw invalid(tn(errors.length, 'No se puede {what}: hay un problema. {list}', 'No se puede {what}: hay {n} problemas. {list}', { what, list: errors.map((e) => e.mensaje).join(' ') }), { problemas: v.problemas });
  }

  r.command({
    name: 'flow.validate',
    description: m('Revisa un flujo de la pistola antes de guardarlo: campos del comando, pasos que no se alcanzan, tipos, escaneos físicos, cuenta de pasos, reglas y choques. Regresa los problemas y el diagrama. No guarda nada.'),
    permission: 'flow.validate',
    input: z.object({
      flowId,
      definicion: z.unknown(),
      warehouseCode: whCode,
      /** Versión sobre la que se empezó a editar (avisa si alguien guardó otra). */
      baseVersion: z.number().int().min(0).optional(),
    }),
    async handler(ctx, i) {
      const scope = await designScope(ctx, i.warehouseCode);
      const v = await validation(ctx, i.flowId, i.definicion, scope.warehouseId, i.baseVersion);
      return { ok: v.ok, problemas: v.problemas, mermaid: v.mermaid, grafo: v.grafo, pasos: v.pasos, flujo: v.flujo };
    },
  });

  r.command({
    name: 'flow.rehearse',
    description: m('Ensayo de un flujo: lo recorre con datos de prueba como la pistola y prueba el comando de destino sin guardar nada (dryRun). Dice qué pantallas se verían y qué contestaría el servidor.'),
    permission: 'flow.validate',
    input: z.object({
      flowId,
      definicion: z.unknown(),
      warehouseCode: z.string().trim().min(1).max(64),
      /** Lo que capturaría la persona, por campo (por ejemplo { "sku": "TOR-001", "qty": "3" }). */
      valores: z.record(z.string(), z.string().max(200)).default({}),
      /** Tarea de prueba (para flujos con tarea): se lee para sugerir valores y se manda como taskId. */
      taskId: z.string().uuid().optional(),
      /** Id que entregaría el paso previo (por ejemplo el recibo abierto). */
      setupId: z.string().uuid().optional(),
    }),
    async handler(ctx, i) {
      const scope = await designScope(ctx, i.warehouseCode);
      const v = await validation(ctx, i.flowId, i.definicion, scope.warehouseId);
      if (!v.flujo) failIfErrors(v, t('ensayar'));
      const flow = v.flujo!;
      let task: Record<string, unknown> | null = null;
      if (i.taskId) {
        const [found] = await ctx.tx<Record<string, unknown>[]>`
          SELECT t.id, t.kind, fl.code AS from_location, tl.code AS to_location, it.sku, t.qty::float AS qty, lo.code AS lot_code
          FROM wms.task t LEFT JOIN wms.lot lo ON lo.id = t.lot_id
          LEFT JOIN wms.location fl ON fl.id = t.from_location_id LEFT JOIN wms.location tl ON tl.id = t.to_location_id
          LEFT JOIN wms.item it ON it.id = t.item_id
          WHERE t.id = ${i.taskId} AND t.org_id = ${ctx.orgId}`;
        if (!found) throw missing(t('No encontré la tarea de prueba.'));
        task = found;
      }
      const plan = rehearse(flow, i.valores, task);
      const payload: Record<string, unknown> = { ...plan.entrada };
      const cmd = commandInfo(r, flow.command);
      if (cmd?.json.properties?.warehouseCode) payload.warehouseCode = i.warehouseCode;
      if (flow.taskKind && i.taskId) payload.taskId = i.taskId;
      if (flow.setup && i.setupId) payload[flow.setup.inputField] = i.setupId;
      // El comando se prueba en su propia transacción y se deshace (dryRun): no cambia nada.
      let servidor: { ok: boolean; mensaje: string; resultado?: unknown };
      try {
        const out = await services().bus.execute(ctx.actor, flow.command, payload, { dryRun: true });
        servidor = out.status === 'pending_approval'
          ? { ok: true, mensaje: t('Pediría la aprobación de otra persona: {reason}', { reason: out.reason }) }
          : { ok: true, mensaje: t('El comando lo aceptaría.'), resultado: 'result' in out ? out.result : null };
      } catch (e) {
        servidor = { ok: false, mensaje: (e as Error).message };
      }
      return { problemas: v.problemas, pantallas: plan.pantallas, entrada: payload, comando: flow.command, servidor };
    },
  });

  r.command({
    name: 'flow.save_draft',
    description: m('Guarda un flujo de la pistola como borrador (versión nueva). No se guarda si tiene errores; los avisos quedan anotados para revisarlos al publicar.'),
    permission: 'flow.edit',
    input: z.object({
      flowId,
      definicion: z.unknown(),
      warehouseCode: whCode,
      baseVersion: z.number().int().min(0).optional(),
      nota: z.string().trim().max(500).optional(),
    }),
    async handler(ctx, i) {
      const scope = await designScope(ctx, i.warehouseCode);
      const v = await validation(ctx, i.flowId, i.definicion, scope.warehouseId, i.baseVersion);
      failIfErrors(v, t('guardar el borrador'));
      const def = definitionSchema.parse(i.definicion);
      const row = await insertVersion(ctx, {
        kind: 'flow', key: i.flowId, warehouseId: scope.warehouseId, definition: def, problems: v.problemas, note: i.nota, basedOn: i.baseVersion ?? null,
      });
      await ctx.audit('flow.save_draft', 'design_version', row.id, null, { flowId: i.flowId, version: row.version, warehouse: scope.warehouseCode ?? t('organización') });
      return { version: row.version, problemas: v.problemas };
    },
  });

  r.command({
    name: 'flow.publish',
    description: m('Publica una versión de un flujo de la pistola: desde ese momento la pistola la usa en ese almacén (o en toda la organización) y su documentación se regenera. Si hay avisos, hay que aceptarlos. Puede pedir aprobación (ajuste flows.publish_requires_approval).'),
    permission: 'flow.publish',
    input: z.object({
      flowId,
      /** Número de versión, o "ultima" para el último borrador guardado (lo usa la migración entre ambientes). */
      version: z.union([z.number().int().min(1), z.literal('ultima')]),
      warehouseCode: whCode,
      /** Confirmo que revisé los avisos (más pasos, escaneos quitados, reglas inactivas…). */
      aceptoAvisos: z.boolean().default(false),
      nota: z.string().trim().max(500).optional(),
    }),
    async needsApproval(i, ctx) {
      if (!(await resolveSetting<boolean>(ctx.tx, ctx.orgId, FLOW_PUBLISH_APPROVAL.key)).value) return null;
      const wh = i.warehouseCode ? await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode) : null;
      const version = i.version === 'ultima' ? await latestVersion(ctx.tx, ctx.orgId, 'flow', i.flowId, wh?.id ?? null) : i.version;
      const row = await versionRow(ctx.tx, ctx.orgId, 'flow', i.flowId, wh?.id ?? null, version);
      if (!row) throw missing(t('No encontré la versión {version} del flujo {flowId}.', { version: i.version, flowId: i.flowId }));
      return { reason: i.warehouseCode ? t('Publicar la versión {version} del flujo {name} en {warehouse}', { version, name: i.flowId, warehouse: i.warehouseCode }) : t('Publicar la versión {version} del flujo {name} en toda la organización', { version, name: i.flowId }), warehouseId: wh?.id ?? null };
    },
    async handler(ctx, i) {
      const scope = await designScope(ctx, i.warehouseCode);
      const version = i.version === 'ultima' ? await latestVersion(ctx.tx, ctx.orgId, 'flow', i.flowId, scope.warehouseId) : i.version;
      const row = await versionRow(ctx.tx, ctx.orgId, 'flow', i.flowId, scope.warehouseId, version);
      if (!row) throw missing(t('No encontré la versión {version} del flujo {flowId}.', { version: i.version, flowId: i.flowId }));
      if (row.status === 'published') throw conflict(t('La versión {version} ya está publicada.', { version }));
      // Se vuelve a revisar contra el sistema de hoy: un comando o una regla pudo cambiar desde el borrador.
      const v = await validation(ctx, i.flowId, row.definition, scope.warehouseId);
      failIfErrors(v, t('publicar'));
      const avisos = v.problemas.filter((p) => p.nivel === 'aviso' && p.codigo !== 'version_nueva');
      if (avisos.length && !i.aceptoAvisos) {
        throw invalid(tn(avisos.length, 'Hay un aviso que revisar antes de publicar: {list} Si estás de acuerdo, marca "Revisé el aviso y estoy de acuerdo".', 'Hay {n} avisos que revisar antes de publicar: {list} Si estás de acuerdo, marca "Revisé los {n} avisos y estoy de acuerdo".', { list: avisos.map((a) => a.mensaje).join(' ') }), { problemas: v.problemas });
      }
      const doc = flowDoc(v.flujo!, '##');
      const retired = await publishVersion(ctx, row, doc);
      const def = row.definition as FlowDefinition;
      await ctx.audit('flow.publish', 'design_version', row.id, retired ? { version: retired } : null, {
        flowId: i.flowId, version, warehouse: scope.warehouseCode ?? t('organización'), nota: i.nota ?? null,
        avisos: avisos.map((a) => a.mensaje), escaneosQuitados: def.escaneosQuitados ?? [],
      });
      await ctx.emit('flow.published', { flowId: i.flowId, version, warehouseCode: scope.warehouseCode });
      return { flowId: i.flowId, version, retirada: retired, avisos: avisos.length };
    },
  });

  r.command({
    name: 'flow.rollback',
    description: m('Vuelve atrás un flujo de la pistola: publica otra vez una versión anterior (como versión nueva) o, sin versión, retira la publicada y la pistola vuelve al flujo de fábrica (o al de la organización). Puede pedir aprobación.'),
    permission: 'flow.publish',
    input: z.object({
      flowId,
      warehouseCode: whCode,
      /** Versión a la que se regresa; sin ella se vuelve a lo de fábrica. */
      toVersion: z.number().int().min(1).optional(),
      motivo: z.string().trim().min(5).max(300),
    }),
    async needsApproval(i, ctx) {
      if (!(await resolveSetting<boolean>(ctx.tx, ctx.orgId, FLOW_PUBLISH_APPROVAL.key)).value) return null;
      const wh = i.warehouseCode ? await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode) : null;
      return { reason: i.toVersion ? t('Volver atrás el flujo {name} a la versión {version}: {motivo}', { name: i.flowId, version: i.toVersion, motivo: i.motivo }) : t('Volver atrás el flujo {name} a lo de fábrica: {motivo}', { name: i.flowId, motivo: i.motivo }), warehouseId: wh?.id ?? null };
    },
    async handler(ctx, i) {
      const scope = await designScope(ctx, i.warehouseCode);
      if (!i.toVersion) {
        const retired = await retirePublished(ctx, 'flow', i.flowId, scope.warehouseId);
        await ctx.audit('flow.rollback', 'design_version', null, { version: retired }, { flowId: i.flowId, aFabrica: true, motivo: i.motivo, warehouse: scope.warehouseCode ?? t('organización') });
        await ctx.emit('flow.published', { flowId: i.flowId, version: null, warehouseCode: scope.warehouseCode });
        return { flowId: i.flowId, version: null, retirada: retired };
      }
      const old = await versionRow(ctx.tx, ctx.orgId, 'flow', i.flowId, scope.warehouseId, i.toVersion);
      if (!old) throw missing(t('No encontré la versión {toVersion} del flujo {flowId}.', { toVersion: i.toVersion, flowId: i.flowId }));
      // La versión vieja se revisa contra el sistema de hoy antes de volver a publicarla.
      const v = await validation(ctx, i.flowId, old.definition, scope.warehouseId);
      failIfErrors(v, t('volver a la versión {toVersion}', { toVersion: i.toVersion }));
      const row = await insertVersion(ctx, {
        kind: 'flow', key: i.flowId, warehouseId: scope.warehouseId, definition: old.definition, problems: v.problemas,
        note: t('Vuelta a la versión {toVersion}: {motivo}', { toVersion: i.toVersion, motivo: i.motivo }), basedOn: i.toVersion,
      });
      const retired = await publishVersion(ctx, row, flowDoc(v.flujo!, '##'));
      await ctx.audit('flow.rollback', 'design_version', row.id, retired ? { version: retired } : null, { flowId: i.flowId, aVersion: i.toVersion, nueva: row.version, motivo: i.motivo });
      await ctx.emit('flow.published', { flowId: i.flowId, version: row.version, warehouseCode: scope.warehouseCode });
      return { flowId: i.flowId, version: row.version, desde: i.toVersion, retirada: retired };
    },
  });

  // ------------------------------------------------------------------
  // Consultas
  // ------------------------------------------------------------------

  const warehouseIdOf = async (ctx: QueryContext, code?: string) => (code ? (await warehouseByCode(ctx.db, ctx.orgId, code)).id : null);

  r.query({
    name: 'view.rf_flows',
    description: m('Pantallas RF disponibles para ti: el diseño publicado de tu almacén o de la organización y, si no hay, el de fábrica con su variante de Personalizar.'),
    permission: 'me.view',
    input: z.object({ warehouseCode: z.string().optional() }),
    async handler(ctx, i) {
      const all = await effectiveFlows(ctx.db, ctx.orgId, await warehouseIdOf(ctx, i.warehouseCode));
      return all.filter((e) => !e.oculto).map((e) => e.flow);
    },
  });

  r.query({
    name: 'view.flows',
    description: m('Flujos de la pistola para el Diseñador: de dónde sale cada uno (fábrica, organización o almacén), su versión publicada, si hay un borrador más nuevo y su definición editable.'),
    permission: 'view.flows',
    input: z.object({ warehouseCode: z.string().optional() }),
    async handler(ctx, i) {
      const warehouseId = await warehouseIdOf(ctx, i.warehouseCode);
      const all = await effectiveFlows(ctx.db, ctx.orgId, warehouseId);
      // Último borrador de cada flujo en este nivel.
      const drafts = await ctx.db<{ key: string; version: number }[]>`
        SELECT key, max(version) AS version FROM wms.design_version
        WHERE org_id = ${ctx.orgId} AND kind = 'flow' AND status = 'draft' AND warehouse_id IS NOT DISTINCT FROM ${warehouseId}
        GROUP BY key`;
      const latest = await ctx.db<{ key: string; version: number }[]>`
        SELECT key, max(version) AS version FROM wms.design_version
        WHERE org_id = ${ctx.orgId} AND kind = 'flow' AND warehouse_id IS NOT DISTINCT FROM ${warehouseId} GROUP BY key`;
      const draftOf = new Map(drafts.map((d) => [d.key, d.version]));
      const latestOf = new Map(latest.map((d) => [d.key, d.version]));
      const ids = new Set(all.map((e) => e.flow.id));
      // Flujos nuevos que solo tienen borrador (todavía no se publican).
      const onlyDrafts = [...draftOf.keys()].filter((k) => !ids.has(k));
      const draftRows = await Promise.all(onlyDrafts.map((k) => versionRow(ctx.db, ctx.orgId, 'flow', k, warehouseId, draftOf.get(k)!)));
      const rows = all.map((e) => ({
        id: e.flow.id,
        title: e.flow.title,
        icon: e.flow.icon,
        command: e.flow.command,
        taskKind: e.flow.taskKind ?? null,
        origen: e.source,
        nuevo: !BASE_FLOWS.some((f) => f.id === e.flow.id),
        oculto: e.oculto,
        version: e.row?.version ?? null,
        borrador: draftOf.get(e.flow.id) ?? null,
        ultima: latestOf.get(e.flow.id) ?? 0,
        definicion: e.row ? e.row.definition : definitionOf(e.flow),
      }));
      for (const d of draftRows.filter(Boolean) as DesignRow[]) {
        const def = d.definition as FlowDefinition;
        rows.push({
          id: d.key, title: def.title, icon: def.icon ?? '📋', command: def.command, taskKind: toRfFlow(d.key, def).taskKind ?? null,
          origen: warehouseId ? 'almacen' : 'organizacion', nuevo: true, oculto: !!def.oculto, version: null, borrador: d.version,
          ultima: latestOf.get(d.key) ?? d.version, definicion: def,
        });
      }
      return rows;
    },
  });

  r.query({
    name: 'view.flow_versions',
    description: m('Historial de versiones de un flujo de la pistola en un nivel (organización o almacén): estado, quién y cuándo, nota y avisos.'),
    permission: 'view.flows',
    input: z.object({ flowId: z.string().min(2).max(60), warehouseCode: z.string().optional() }),
    async handler(ctx, i) {
      const rows = await listVersions(ctx.db, ctx.orgId, 'flow', i.flowId, await warehouseIdOf(ctx, i.warehouseCode));
      return rows.map((v) => ({
        version: v.version, status: v.status, nivel: v.warehouse_code ?? t('organización'), nota: v.note, desde: v.based_on,
        avisos: (v.problems as { nivel: string }[]).filter((p) => p.nivel === 'aviso').length,
        created_at: v.created_at, published_at: v.published_at, retired_at: v.retired_at, definicion: v.definition,
      }));
    },
  });

  r.query({
    name: 'view.flow_doc',
    description: m('Documentación del flujo que corre hoy en la pistola (organización o almacén): pantallas, notas y diagrama Mermaid generado con el mismo motor.'),
    permission: 'view.flows',
    input: z.object({ flowId: z.string().min(2).max(60), warehouseCode: z.string().optional() }),
    async handler(ctx, i) {
      const all = await effectiveFlows(ctx.db, ctx.orgId, await warehouseIdOf(ctx, i.warehouseCode));
      const e = all.find((x) => x.flow.id === i.flowId);
      if (!e) throw missing(t('No encontré el flujo {flowId}.', { flowId: i.flowId }));
      return { origen: e.source, version: e.row?.version ?? null, markdown: flowDoc(e.flow, '##') };
    },
  });

  r.query({
    name: 'view.flow_catalog',
    description: m('Lo que el Diseñador de flujos puede usar: comandos que se pueden llamar desde la pistola con sus campos, flujos de fábrica de los que se puede partir y reglas propias con su punto de enganche.'),
    permission: 'view.flows',
    input: z.object({}),
    async handler(ctx) {
      const d = r.describe();
      const commands = d.commands.filter((c) => !NOT_FROM_RF.some((p) => c.name.startsWith(p))).map((c) => {
        const input = c.input as JsonSchema;
        return {
          name: c.name, description: c.description, permission: c.permission, approval: c.approval, destructive: c.destructive,
          takesTask: !!input.properties?.taskId, takesWarehouse: !!input.properties?.warehouseCode,
          fields: Object.entries(input.properties ?? {}).map(([name, p]) => ({
            name, type: Array.isArray(p.type) ? p.type.join('|') : (p.type ?? 'any'), required: (input.required ?? []).includes(name),
            enum: p.enum ?? null, minimum: p.minimum ?? p.exclusiveMinimum ?? null, maximum: p.maximum ?? null, maxLength: p.maxLength ?? null,
          })),
        };
      });
      const rules = await ctx.db<RuleInfo[]>`SELECT code, name, hook, status FROM wms.custom_rule WHERE org_id = ${ctx.orgId} AND status <> 'archived' ORDER BY code`;
      return {
        commands,
        bases: BASE_FLOWS.map((f) => ({ id: f.id, title: f.title, command: f.command, taskKind: f.taskKind ?? null, setup: f.setup?.command ?? null })),
        rules,
      };
    },
  });
}
