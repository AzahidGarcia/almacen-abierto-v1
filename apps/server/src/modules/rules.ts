// Reglas propias: crear, versionar, simular, activar y consultar.
//
// El motor vive en core/custom-rules.ts y el lenguaje en
// core/custom-rules-schema.ts. Aquí están los comandos que usa la pantalla
// Reglas (y la API), las consultas y los ganchos de validación de procesos
// (recibir, surtir, empacar, embarcar, ajustar), que se ponen como
// extensiones del registro sobre los comandos existentes.
//
// Ciclo de vida: borrador -> en prueba (solo avisa) -> activa -> pausada
// -> archivada. Cada cambio de contenido es una versión nueva (inmutable) y
// se puede regresar a cualquiera. Activar una regla que bloquea puede pedir
// la aprobación de otra persona (ajuste rules.activation_requires_approval).
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import type { CommandContext } from '../core/types.js';
import { assertScope } from '../core/authz.js';
import { resolveSetting } from '../core/config.js';
import { conflict, forbidden, invalid, missing } from '../core/errors.js';
import {
  ACTION_LABELS, ACTIONS_BY_KIND, DYNAMIC_PREFIXES, FIELDS, HOOK_NAMES, HOOKS, LIMITS, OP_LABELS, OPS_BY_TYPE, PROCESS_COMMANDS,
  isRestrictive, referencedFields, validateDefinition, type HookName, type RuleDefinition,
} from '../core/custom-rules-schema.js';
import {
  applyCommandRules, buildCommandFacts, evaluateValidation, Facts, invalidateRuleCache, listCodeRules, previewEffects,
  RULES_ACTIVATION_APPROVAL, runWithRuleOverride, UNBLOCKABLE_MOVEMENTS, type LoadedRule, type RuleStatus, type ScopeKind,
} from '../core/custom-rules.js';
import { RULE_TEMPLATES, findTemplate } from '../core/custom-rule-templates.js';
import { suggestInboundLocation } from '../core/putaway-rules.js';
import { allocateOrder, registerAllocationOrder } from './outbound-core.js';
import { registerPutawayRanker } from '../core/putaway.js';
import { applyAllocationRules, rankPutawayCandidates } from '../core/custom-rules.js';
import { ownerByCode, warehouseByCode, zoneByCode } from './lookup.js';
import { m, t, tn } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);
const ruleCode = z.string().trim().min(2).max(60).regex(/^[A-Za-z0-9_.-]+$/, m('Usa letras, números, punto, guion o guion bajo.'));
const scopeInput = z.object({
  kind: z.enum(['org', 'warehouse', 'owner', 'zone']),
  // Código del almacén, del dueño o de la zona (con warehouseCode).
  code: code.optional(),
  warehouseCode: code.optional(),
}).strict();
type ScopeInput = z.infer<typeof scopeInput>;

const STATUS_LABEL: Record<RuleStatus, string> = { draft: m('borrador'), testing: m('en prueba'), active: m('activa'), paused: m('pausada'), archived: m('archivada') };
/** Cambios de estado permitidos. */
const TRANSITIONS: Record<RuleStatus, RuleStatus[]> = {
  draft: ['testing', 'active', 'archived'],
  testing: ['active', 'paused', 'draft', 'archived'],
  active: ['paused', 'testing', 'archived'],
  paused: ['active', 'testing', 'draft', 'archived'],
  archived: ['draft'],
};

interface RuleRow {
  id: string; code: string; name: string; description: string; hook: HookName; status: RuleStatus; priority: number;
  on_error: 'ignore' | 'block'; scope_kind: ScopeKind; scope_id: string | null; scope_code: string | null;
  definition: RuleDefinition; version: number; template: string | null;
}

async function ruleByCode(ctx: CommandContext, c: string, lock = true): Promise<RuleRow> {
  const rows = lock
    ? await ctx.tx<RuleRow[]>`SELECT * FROM wms.custom_rule WHERE org_id = ${ctx.orgId} AND code = ${c} FOR UPDATE`
    : await ctx.tx<RuleRow[]>`SELECT * FROM wms.custom_rule WHERE org_id = ${ctx.orgId} AND code = ${c}`;
  if (!rows[0]) throw missing(t('No encontré la regla "{c}".', { c }));
  return rows[0];
}

/**
 * Traduce el alcance a ids y revisa que quien la crea pueda tocar ese alcance.
 * Una regla de toda la organización solo la crea quien ve toda la organización.
 */
async function resolveScope(ctx: CommandContext, s: ScopeInput | undefined, hook: HookName) {
  const kind = s?.kind ?? 'org';
  if (kind === 'zone' && (HOOKS[hook].kind === 'putaway' || HOOKS[hook].kind === 'allocation')) {
    throw invalid(t('En acomodo y asignación usa "preferir/excluir ubicaciones" por zona en vez de un alcance de zona.'));
  }
  if (kind === 'org') {
    if (!ctx.actor.scope.allWarehouses || !ctx.actor.scope.allOwners) {
      throw forbidden(t('Solo quien ve toda la organización puede crear reglas para toda la organización. Limita la regla a tu almacén o dueño.'));
    }
    return { kind, id: null, code: null };
  }
  if (!s?.code) throw invalid(t('Indica el código del almacén, dueño o zona de la regla.'));
  if (kind === 'warehouse') {
    const w = await warehouseByCode(ctx.tx, ctx.orgId, s.code);
    assertScope(ctx.actor, { warehouseId: w.id });
    return { kind, id: w.id, code: s.code };
  }
  if (kind === 'owner') {
    const o = await ownerByCode(ctx.tx, ctx.orgId, s.code);
    assertScope(ctx.actor, { ownerId: o.id });
    return { kind, id: o.id, code: s.code };
  }
  if (!s.warehouseCode) throw invalid(t('Para una zona indica también el almacén.'));
  const w = await warehouseByCode(ctx.tx, ctx.orgId, s.warehouseCode);
  assertScope(ctx.actor, { warehouseId: w.id });
  const z = await zoneByCode(ctx.tx, w.id, s.code);
  return { kind, id: z.id, code: `${s.warehouseCode}/${s.code}` };
}

/** Quien tiene alcance limitado solo cambia reglas de su alcance. */
function assertRuleInScope(ctx: CommandContext, r: RuleRow) {
  if (r.scope_kind === 'org' && (!ctx.actor.scope.allWarehouses || !ctx.actor.scope.allOwners)) {
    throw forbidden(t('Esa regla es de toda la organización y tu alcance es limitado.'));
  }
  if (r.scope_kind === 'warehouse') assertScope(ctx.actor, { warehouseId: r.scope_id });
  if (r.scope_kind === 'owner') assertScope(ctx.actor, { ownerId: r.scope_id });
}

function checkedDefinition(hook: HookName, raw: unknown): RuleDefinition {
  const v = validateDefinition(hook, raw);
  if (!v.ok) {
    throw invalid(tn(v.problems.length, 'La regla tiene un problema: {list}', 'La regla tiene {n} problemas: {list}', { list: v.problems.map((p) => p.message).join(' ') }), { problems: v.problems });
  }
  return v.definition;
}

/** ¿Este cambio necesita aprobación? Solo si la regla queda activa y frena el trabajo. */
async function activationApproval(ctx: CommandContext, def: RuleDefinition, becomesActive: boolean, what: string) {
  if (!becomesActive || !isRestrictive(def)) return null;
  if (!(await resolveSetting<boolean>(ctx.tx, ctx.orgId, RULES_ACTIVATION_APPROVAL.key, {})).value) return null;
  return { reason: t('{what}: la regla bloquea, pide aprobación o pide datos, y está activa. Otra persona debe aprobarlo.', { what }), impact: { restrictive: true } };
}

async function writeVersion(ctx: CommandContext, r: Pick<RuleRow, 'id' | 'name' | 'description' | 'priority' | 'on_error' | 'scope_kind' | 'scope_id' | 'scope_code' | 'definition'>, version: number, note: string | null, revertedFrom: number | null) {
  await ctx.tx`
    INSERT INTO wms.custom_rule_version (org_id, rule_id, version, name, description, priority, on_error, scope_kind, scope_id, scope_code, definition, note, reverted_from, created_by)
    VALUES (${ctx.orgId}, ${r.id}, ${version}, ${r.name}, ${r.description}, ${r.priority}, ${r.on_error}, ${r.scope_kind}, ${r.scope_id}, ${r.scope_code},
            ${ctx.tx.json(r.definition as never)}, ${note}, ${revertedFrom}, ${ctx.actor.id})`;
}

const createInput = z.object({
  code: ruleCode,
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).optional(),
  hook: z.enum(HOOK_NAMES),
  priority: z.number().int().min(1).max(9999).default(100),
  onError: z.enum(['ignore', 'block']).default('ignore'),
  scope: scopeInput.optional(),
  definition: z.unknown(),
});

async function createRule(ctx: CommandContext, i: z.infer<typeof createInput>, template: string | null) {
  const definition = checkedDefinition(i.hook, i.definition);
  const scope = await resolveScope(ctx, i.scope, i.hook);
  const [dup] = await ctx.tx`SELECT 1 FROM wms.custom_rule WHERE org_id = ${ctx.orgId} AND code = ${i.code}`;
  if (dup) throw conflict(t('Ya existe una regla con el código {code}.', { code: i.code }));
  const [row] = await ctx.tx<{ id: string }[]>`
    INSERT INTO wms.custom_rule (org_id, code, name, description, hook, priority, on_error, scope_kind, scope_id, scope_code, definition, template, created_by, updated_by)
    VALUES (${ctx.orgId}, ${i.code}, ${i.name}, ${i.description ?? ''}, ${i.hook}, ${i.priority}, ${i.onError}, ${scope.kind}, ${scope.id}, ${scope.code},
            ${ctx.tx.json(definition as never)}, ${template}, ${ctx.actor.id}, ${ctx.actor.id})
    RETURNING id`;
  await writeVersion(ctx, {
    id: row!.id, name: i.name, description: i.description ?? '', priority: i.priority, on_error: i.onError,
    scope_kind: scope.kind, scope_id: scope.id, scope_code: scope.code, definition,
  }, 1, t('Versión inicial'), null);
  await ctx.audit('rule.create', 'custom_rule', row!.id, null, { code: i.code, hook: i.hook, definition, scope: scope.code ?? 'org', template });
  invalidateRuleCache(ctx.tx);
  return { id: row!.id, code: i.code, version: 1, status: 'draft' as const, fields: referencedFields(definition) };
}

/** Reglas candidatas para simular (la de la base o una definición sin guardar). */
async function candidateRule(ctx: CommandContext, i: { code?: string; version?: number; hook?: HookName; definition?: unknown; scope?: ScopeInput; priority?: number; onError?: 'ignore' | 'block' }): Promise<LoadedRule> {
  if (i.code && i.definition === undefined) {
    const r = await ruleByCode(ctx, i.code, false);
    let def = r.definition;
    let version = r.version;
    if (i.version) {
      const [v] = await ctx.tx<{ definition: RuleDefinition }[]>`SELECT definition FROM wms.custom_rule_version WHERE rule_id = ${r.id} AND version = ${i.version}`;
      if (!v) throw missing(t('No encontré la versión {version} de la regla {code}.', { version: i.version, code: i.code }));
      def = v.definition;
      version = i.version;
    }
    return {
      id: r.id, code: r.code, name: r.name, hook: r.hook, status: 'active', priority: r.priority, onError: r.on_error,
      scopeKind: r.scope_kind, scopeId: r.scope_id, version, definition: def,
    };
  }
  if (!i.hook) throw invalid(t('Para simular una regla sin guardar indica su punto de enganche (hook).'));
  const definition = checkedDefinition(i.hook, i.definition);
  const scope = i.scope ? await resolveScope(ctx, i.scope, i.hook) : { kind: 'org' as const, id: null };
  return {
    id: null, code: i.code ?? t('(sin guardar)'), name: t('Simulación'), hook: i.hook, status: 'active', priority: i.priority ?? 100,
    onError: i.onError ?? 'ignore', scopeKind: scope.kind as ScopeKind, scopeId: scope.id, version: 0, definition,
  };
}

/** Cuenta por llave y devuelve las más frecuentes. */
function top(values: (string | null | undefined)[], n = 10) {
  const m = new Map<string, number>();
  for (const v of values) if (v) m.set(v, (m.get(v) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([key, count]) => ({ key, count }));
}

interface SampleRow { ref: string; at: string | null; item: string | null; location: string | null; outcome: string; message: string | null; before?: string | null; after?: string | null }

// ---------------------------------------------------------------------
// Registro
// ---------------------------------------------------------------------

// Enganche de las reglas propias en los puntos que dejó el bloque de reglas de
// almacenaje: sugerencia de acomodo y orden de asignación. Se registran una sola
// vez al cargar el módulo (los arreglos de enganches son globales).
registerPutawayRanker((db, c, rows) => rankPutawayCandidates(db, c.orgId, {
  warehouseId: c.warehouseId, itemId: c.item.id, ownerId: c.item.owner_id, lotId: c.lotId, qty: c.qty, status: c.status,
}, rows));
registerAllocationOrder((ctx, info, rows) => applyAllocationRules(ctx, {
  orderId: info.orderId, warehouseId: info.warehouseId, ownerId: info.ownerId, itemId: info.itemId, qty: info.qty,
}, rows));

export function registerRules(r: Registry): void {
  r.command({
    name: 'rule.create',
    description: m('Crea una regla propia (queda como borrador). Lleva condiciones y acciones de un catálogo cerrado; se valida al guardar.'),
    input: createInput,
    async handler(ctx, i) {
      return createRule(ctx, i, null);
    },
  });

  r.command({
    name: 'rule.create_from_template',
    description: m('Crea una regla propia desde una plantilla (por ejemplo "nada de químicos sobre alimentos"). Queda como borrador para revisarla y simularla.'),
    permission: 'rule.create',
    input: z.object({
      template: z.string().trim().min(1).max(60),
      code: ruleCode,
      name: z.string().trim().min(1).max(120).optional(),
      params: z.record(z.string(), z.union([z.string().max(200), z.number(), z.array(z.string().max(64)).max(50)])).optional(),
      scope: scopeInput.optional(),
      priority: z.number().int().min(1).max(9999).optional(),
    }),
    async handler(ctx, i) {
      const entry = findTemplate(i.template);
      if (!entry) throw missing(t('No encontré la plantilla "{template}".', { template: i.template }));
      const built = entry.build(i.params ?? {});
      return createRule(ctx, {
        code: i.code, name: i.name ?? entry.name, description: entry.description, hook: entry.hook,
        priority: i.priority ?? built.priority ?? 100, onError: built.onError ?? 'ignore', scope: i.scope, definition: built.definition,
      }, entry.id);
    },
  });

  r.command({
    name: 'rule.update',
    description: m('Cambia una regla propia. Cada cambio guarda una versión nueva; la anterior queda para regresar a ella. Si la regla está activa y bloquea, puede pedir aprobación.'),
    input: z.object({
      code: ruleCode,
      name: z.string().trim().min(1).max(120).optional(),
      description: z.string().trim().max(1000).optional(),
      priority: z.number().int().min(1).max(9999).optional(),
      onError: z.enum(['ignore', 'block']).optional(),
      scope: scopeInput.optional(),
      definition: z.unknown().optional(),
      note: z.string().trim().max(300).optional(),
    }),
    async needsApproval(i, ctx) {
      const r = await ruleByCode(ctx, i.code, false);
      const def = i.definition === undefined ? r.definition : checkedDefinition(r.hook, i.definition);
      return activationApproval(ctx, def, r.status === 'active', t('Cambiar la regla {code}', { code: r.code }));
    },
    async handler(ctx, i) {
      const r = await ruleByCode(ctx, i.code);
      assertRuleInScope(ctx, r);
      if (r.status === 'archived') throw conflict(t('La regla está archivada: regrésala a borrador para cambiarla.'));
      const definition = i.definition === undefined ? r.definition : checkedDefinition(r.hook, i.definition);
      const scope = i.scope ? await resolveScope(ctx, i.scope, r.hook) : { kind: r.scope_kind, id: r.scope_id, code: r.scope_code };
      const next = {
        id: r.id, name: i.name ?? r.name, description: i.description ?? r.description, priority: i.priority ?? r.priority,
        on_error: i.onError ?? r.on_error, scope_kind: scope.kind as ScopeKind, scope_id: scope.id, scope_code: scope.code, definition,
      };
      const version = r.version + 1;
      await ctx.tx`
        UPDATE wms.custom_rule SET name = ${next.name}, description = ${next.description}, priority = ${next.priority}, on_error = ${next.on_error},
          scope_kind = ${next.scope_kind}, scope_id = ${next.scope_id}, scope_code = ${next.scope_code}, definition = ${ctx.tx.json(definition as never)},
          version = ${version}, updated_by = ${ctx.actor.id}
        WHERE id = ${r.id}`;
      await writeVersion(ctx, next, version, i.note ?? null, null);
      await ctx.audit('rule.update', 'custom_rule', r.id, { version: r.version, definition: r.definition }, { version, definition, note: i.note ?? null });
      invalidateRuleCache(ctx.tx);
      return { code: r.code, version, status: r.status };
    },
  });

  r.command({
    name: 'rule.set_status',
    description: m('Cambia el estado de una regla: en prueba (solo avisa lo que haría), activa, pausada, archivada o de vuelta a borrador. Activar una regla que bloquea puede pedir aprobación de otra persona.'),
    input: z.object({ code: ruleCode, status: z.enum(['draft', 'testing', 'active', 'paused', 'archived']), note: z.string().trim().max(300).optional() }),
    async needsApproval(i, ctx) {
      const r = await ruleByCode(ctx, i.code, false);
      if (r.status === i.status) return null;
      return activationApproval(ctx, r.definition, i.status === 'active', t('Activar la regla {code}', { code: r.code }));
    },
    async handler(ctx, i) {
      const r = await ruleByCode(ctx, i.code);
      assertRuleInScope(ctx, r);
      if (r.status === i.status) return { code: r.code, status: r.status, changed: false };
      if (!TRANSITIONS[r.status].includes(i.status)) {
        throw conflict(t('Una regla {status} no puede pasar a {status2}.', { status: t(STATUS_LABEL[r.status]), status2: t(STATUS_LABEL[i.status]) }));
      }
      // Antes de activar se revisa otra vez contra el lenguaje vigente.
      if (i.status === 'active' || i.status === 'testing') checkedDefinition(r.hook, r.definition);
      await ctx.tx`
        UPDATE wms.custom_rule SET status = ${i.status}, updated_by = ${ctx.actor.id},
          activated_at = CASE WHEN ${i.status} = 'active' THEN now() ELSE activated_at END,
          activated_by = CASE WHEN ${i.status} = 'active' THEN ${ctx.actor.id}::uuid ELSE activated_by END
        WHERE id = ${r.id}`;
      await ctx.audit('rule.set_status', 'custom_rule', r.id, { status: r.status }, { status: i.status, note: i.note ?? null, approvalId: ctx.approvalId ?? null });
      await ctx.emit('rule.status_changed', { code: r.code, from: r.status, to: i.status });
      invalidateRuleCache(ctx.tx);
      return { code: r.code, status: i.status, changed: true };
    },
  });

  r.command({
    name: 'rule.revert',
    description: m('Regresa una regla a una versión anterior en un paso. No borra nada: guarda una versión nueva igual a la elegida.'),
    input: z.object({ code: ruleCode, version: z.number().int().min(1), note: z.string().trim().max(300).optional() }),
    async needsApproval(i, ctx) {
      const r = await ruleByCode(ctx, i.code, false);
      const [v] = await ctx.tx<{ definition: RuleDefinition }[]>`SELECT definition FROM wms.custom_rule_version WHERE rule_id = ${r.id} AND version = ${i.version}`;
      if (!v) return null;
      return activationApproval(ctx, v.definition, r.status === 'active', t('Regresar la regla {code} a la versión {version}', { code: r.code, version: i.version }));
    },
    async handler(ctx, i) {
      const r = await ruleByCode(ctx, i.code);
      assertRuleInScope(ctx, r);
      const [v] = await ctx.tx<Omit<RuleRow, 'id' | 'code' | 'hook' | 'status' | 'version' | 'template'>[]>`
        SELECT name, description, priority, on_error, scope_kind, scope_id, scope_code, definition
        FROM wms.custom_rule_version WHERE rule_id = ${r.id} AND version = ${i.version}`;
      if (!v) throw missing(t('No encontré la versión {version} de la regla {code}.', { version: i.version, code: i.code }));
      const definition = checkedDefinition(r.hook, v.definition);
      const version = r.version + 1;
      await ctx.tx`
        UPDATE wms.custom_rule SET name = ${v.name}, description = ${v.description}, priority = ${v.priority}, on_error = ${v.on_error},
          scope_kind = ${v.scope_kind}, scope_id = ${v.scope_id}, scope_code = ${v.scope_code}, definition = ${ctx.tx.json(definition as never)},
          version = ${version}, updated_by = ${ctx.actor.id}
        WHERE id = ${r.id}`;
      await writeVersion(ctx, { ...v, id: r.id, definition }, version, i.note ?? t('Regreso a la versión {version}', { version: i.version }), i.version);
      await ctx.audit('rule.revert', 'custom_rule', r.id, { version: r.version }, { version, revertedFrom: i.version });
      invalidateRuleCache(ctx.tx);
      return { code: r.code, version, revertedFrom: i.version, status: r.status };
    },
  });

  r.command({
    name: 'rule.simulate',
    description:
      m('Prueba una regla sin activarla: contra un caso escrito a mano y/o contra datos reales (últimos movimientos, comandos, recepciones, pedidos abiertos o tareas abiertas). Dice a quién afectaría y qué cambiaría. Deshace todo al final; no cambia nada.'),
    input: z.object({
      code: ruleCode.optional(),
      version: z.number().int().min(1).optional(),
      hook: z.enum(HOOK_NAMES).optional(),
      definition: z.unknown().optional(),
      scope: scopeInput.optional(),
      case: z.record(z.string().max(80), z.union([z.string().max(200), z.number(), z.boolean(), z.array(z.string().max(200)).max(50)])).optional(),
      sample: z.object({
        source: z.enum(['movements', 'commands', 'receipts', 'open_orders', 'tasks']).optional(),
        limit: z.number().int().min(1).max(500).default(100),
        warehouseCode: code.optional(),
      }).optional(),
    }),
    async handler(ctx, i) {
      if (!i.case && !i.sample) throw invalid(t('Indica un caso escrito a mano, una muestra de datos reales o ambos.'));
      const rule = await candidateRule(ctx, i);
      const hook = rule.hook;
      const kind = HOOKS[hook].kind;
      const warehouseId = i.sample?.warehouseCode ? (await warehouseByCode(ctx.tx, ctx.orgId, i.sample.warehouseCode)).id : null;
      if (warehouseId) assertScope(ctx.actor, { warehouseId });
      // Quien tiene alcance limitado solo simula contra datos de su almacén y de sus dueños.
      if (i.sample && !warehouseId && !ctx.actor.scope.allWarehouses) throw invalid(t('Indica el almacén de la muestra (tu alcance es limitado).'));
      const owners = ctx.actor.scope.allOwners ? null : ctx.actor.scope.ownerIds;
      const out: Record<string, unknown> = { simulation: true, rule: rule.code, hook, hookLabel: t(HOOKS[hook].label) };

      // Todo lo que pase aquí se deshace al final (como wave.preview).
      await ctx.tx`SAVEPOINT rule_simulate`;
      try {
        // 1) Caso escrito a mano: los valores de los campos van directo (sin alcance).
        if (i.case) {
          for (const key of Object.keys(i.case)) {
            if (!FIELDS.some((f) => f.key === key) && !DYNAMIC_PREFIXES.some((d) => key.startsWith(d.prefix))) {
              throw invalid(t('El caso usa el campo "{key}", que no existe.', { key }));
            }
          }
          const facts = new Facts(ctx.tx, ctx.orgId, { values: i.case });
          const asOrg = { ...rule, scopeKind: 'org' as const, scopeId: null };
          if (kind === 'validate') {
            const v = await evaluateValidation(ctx.tx, ctx.orgId, hook, facts, { rules: [asOrg] });
            out.case = { outcome: v.outcome, message: v.message, warnings: v.warnings, missing: v.missing };
          } else {
            const res = await previewEffects(ctx.tx, ctx.orgId, hook, asOrg, facts);
            out.case = { outcome: res.error ? 'error' : res.matched ? 'applies' : 'no_match', actions: res.actions, error: res.error ?? null };
          }
        }

        // 2) Datos reales.
        if (i.sample) {
          const limit = i.sample.limit;
          const rows: SampleRow[] = [];
          let evaluated = 0;
          let note = '';
          if (hook === 'location.validate') {
            note = t('Contra los últimos movimientos hacia una ubicación, con el contenido ACTUAL de las ubicaciones.');
            const mv = await ctx.tx<{ id: number; movement_type: string; item_id: string; owner_id: string; lot_id: string | null; from_location_id: string | null;
              to_location_id: string; qty: number; to_status: string | null; warehouse_id: string; created_at: Date; created_by: string | null; sku: string; loc: string }[]>`
              SELECT m.id, m.movement_type, m.item_id, m.owner_id, m.lot_id, m.from_location_id, m.to_location_id, m.qty::float AS qty, m.to_status,
                     m.warehouse_id, m.created_at, m.created_by, i.sku, l.code AS loc
              FROM wms.inventory_movement m JOIN wms.item i ON i.id = m.item_id JOIN wms.location l ON l.id = m.to_location_id
              WHERE m.org_id = ${ctx.orgId} AND m.to_location_id IS NOT NULL AND m.from_location_id IS DISTINCT FROM m.to_location_id
                AND NOT (m.movement_type = ANY(${UNBLOCKABLE_MOVEMENTS}))
                AND (${warehouseId}::uuid IS NULL OR m.warehouse_id = ${warehouseId})
                AND (${owners}::uuid[] IS NULL OR m.owner_id = ANY(${owners}::uuid[]))
              ORDER BY m.id DESC LIMIT ${limit}`;
            for (const m of mv) {
              evaluated++;
              const facts = new Facts(ctx.tx, ctx.orgId, {
                warehouseId: m.warehouse_id, itemId: m.item_id, ownerId: m.owner_id, lotId: m.lot_id, qty: m.qty, locationId: m.to_location_id,
                fromLocationId: m.from_location_id, movementType: m.movement_type, stockStatus: m.to_status, at: m.created_at, actorId: m.created_by,
              });
              const v = await evaluateValidation(ctx.tx, ctx.orgId, hook, facts, { rules: [rule] });
              const err = v.perRule.find((p) => p.outcome === 'error');
              rows.push({ ref: t('movimiento {id} ({type})', { id: m.id, type: m.movement_type }), at: m.created_at.toISOString(), item: m.sku, location: m.loc,
                outcome: err ? 'error' : v.outcome, message: err?.message ?? v.message ?? v.warnings[0] ?? null });
            }
          } else if (kind === 'validate') {
            note = t('Contra los últimos comandos de este proceso, con los datos ACTUALES (sin los datos extra que se hayan capturado).');
            const cmds = PROCESS_COMMANDS[hook] ?? [];
            const logs = await ctx.tx<{ id: string; command_name: string; payload: Record<string, unknown>; actor_id: string | null; actor_kind: string; started_at: Date }[]>`
              SELECT id, command_name, payload, actor_id, actor_kind, started_at FROM wms.command_log
              WHERE org_id = ${ctx.orgId} AND command_name = ANY(${cmds}) AND status = 'done'
              ORDER BY started_at DESC LIMIT ${limit}`;
            for (const l of logs) {
              const base = await buildCommandFacts(ctx.tx, ctx.orgId, l.command_name, l.payload ?? {});
              if (warehouseId && base.warehouseId && base.warehouseId !== warehouseId) continue;
              if (owners && (!base.ownerId || !owners.includes(base.ownerId))) continue;
              evaluated++;
              const facts = new Facts(ctx.tx, ctx.orgId, { ...base, at: l.started_at, actorId: l.actor_id, actorKind: l.actor_kind });
              const v = await evaluateValidation(ctx.tx, ctx.orgId, hook, facts, { rules: [rule] });
              const err = v.perRule.find((p) => p.outcome === 'error');
              rows.push({ ref: l.command_name, at: l.started_at.toISOString(), item: (await facts.get('item.sku')) as string | null,
                location: (await facts.get('location.code')) as string | null, outcome: err ? 'error' : v.outcome, message: err?.message ?? v.message ?? null });
            }
          } else if (kind === 'putaway') {
            note = t('Contra lo recibido recientemente: compara la ubicación que se sugeriría hoy sin la regla y con la regla.');
            const rec = await ctx.tx<{ id: number; item_id: string; lot_id: string | null; qty: number; warehouse_id: string; created_at: Date; sku: string }[]>`
              SELECT m.id, m.item_id, m.lot_id, m.qty::float AS qty, m.warehouse_id, m.created_at, i.sku
              FROM wms.inventory_movement m JOIN wms.item i ON i.id = m.item_id
              WHERE m.org_id = ${ctx.orgId} AND m.movement_type = 'receive' AND (${warehouseId}::uuid IS NULL OR m.warehouse_id = ${warehouseId})
                AND (${owners}::uuid[] IS NULL OR m.owner_id = ANY(${owners}::uuid[]))
              ORDER BY m.id DESC LIMIT ${limit}`;
            for (const m of rec) {
              evaluated++;
              const p = { warehouseId: m.warehouse_id, itemId: m.item_id, lotId: m.lot_id, qty: m.qty, status: 'available' };
              const before = await runWithRuleOverride({ mode: 'without', code: rule.code, rule: null }, () => suggestInboundLocation(ctx.tx, ctx.orgId, p));
              const after = await runWithRuleOverride({ mode: 'with', code: rule.code, rule }, () => suggestInboundLocation(ctx.tx, ctx.orgId, p));
              const changed = (before?.locationCode ?? null) !== (after?.locationCode ?? null);
              rows.push({ ref: t('recepción {id}', { id: m.id }), at: m.created_at.toISOString(), item: m.sku, location: after?.locationCode ?? null,
                outcome: changed ? 'changed' : 'same', message: changed ? `${before?.locationCode ?? t('sin lugar')} → ${after?.locationCode ?? t('sin lugar')}` : null,
                before: before?.locationCode ?? null, after: after?.locationCode ?? null });
            }
          } else if (kind === 'allocation') {
            note = t('Contra los pedidos abiertos: asigna cada uno sin la regla y con la regla, compara y deshace.');
            const orders = await ctx.tx<{ id: string; order_number: string }[]>`
              SELECT id, order_number FROM wms.outbound_order
              WHERE org_id = ${ctx.orgId} AND status IN ('open','partially_allocated') AND (${warehouseId}::uuid IS NULL OR warehouse_id = ${warehouseId})
                AND (${owners}::uuid[] IS NULL OR owner_id = ANY(${owners}::uuid[]))
              ORDER BY priority, created_at LIMIT ${limit}`;
            const allocOf = async (ids: string[]) => {
              if (!ids.length) return '';
              const a = await ctx.tx<{ s: string }[]>`
                SELECT string_agg(l.code || coalesce(':' || lot.lot_code, '') || ' x' || a.qty::float, ', ' ORDER BY l.code, lot.lot_code) AS s
                FROM wms.allocation a JOIN wms.location l ON l.id = a.location_id LEFT JOIN wms.lot lot ON lot.id = a.lot_id
                WHERE a.id = ANY(${ids}::uuid[])`;
              return a[0]?.s ?? '';
            };
            for (const o of orders) {
              evaluated++;
              const attempt = async (mode: 'with' | 'without') => {
                await ctx.tx`SAVEPOINT rule_sim_order`;
                try {
                  const res = await runWithRuleOverride({ mode, code: rule.code, rule: mode === 'with' ? rule : null }, () => allocateOrder(ctx, o.id));
                  return { text: await allocOf(res.allocationIds), short: res.shortLines.reduce((s, x) => s + x.missing, 0), error: null as string | null };
                } catch (e) {
                  return { text: '', short: 0, error: (e as Error).message };
                } finally {
                  await ctx.tx`ROLLBACK TO SAVEPOINT rule_sim_order`;
                }
              };
              const withShort = (x: { text: string; short: number }) => (x.short ? t('{text} (faltan {n})', { text: x.text || t('nada'), n: x.short }) : x.text || t('nada'));
              const before = await attempt('without');
              const after = await attempt('with');
              const changed = before.text !== after.text || before.short !== after.short;
              rows.push({ ref: t('pedido {number}', { number: o.order_number }), at: null, item: null, location: null,
                outcome: after.error ? 'error' : changed ? (after.short > before.short ? 'more_shortage' : 'changed') : 'same',
                message: after.error ?? (changed ? t('Antes: {before}. Con la regla: {after}.', { before: withShort(before), after: withShort(after) }) : null),
                before: before.text, after: after.text });
            }
          } else {
            note = t('Contra las tareas abiertas: qué prioridad, rol o zona les pondría la regla.');
            const tasks = await ctx.tx<{ id: string; kind: string; priority: number; warehouse_id: string; item_id: string | null; owner_id: string | null; lot_id: string | null;
              loc: string | null; location_id: string | null; qty: number | null; order_id: string | null; sku: string | null }[]>`
              SELECT t.id, t.kind, t.priority, t.warehouse_id, t.item_id, t.owner_id, t.lot_id, l.code AS loc, coalesce(t.from_location_id, t.to_location_id) AS location_id,
                     t.qty::float AS qty, i.sku,
                     (SELECT ol.order_id FROM wms.allocation a JOIN wms.order_line ol ON ol.id = a.order_line_id WHERE a.pick_task_id = t.id LIMIT 1) AS order_id
              FROM wms.task t LEFT JOIN wms.item i ON i.id = t.item_id LEFT JOIN wms.location l ON l.id = coalesce(t.from_location_id, t.to_location_id)
              WHERE t.org_id = ${ctx.orgId} AND t.status = 'open' AND (${warehouseId}::uuid IS NULL OR t.warehouse_id = ${warehouseId})
                AND (${owners}::uuid[] IS NULL OR t.owner_id = ANY(${owners}::uuid[]))
              ORDER BY t.priority, t.created_at LIMIT ${limit}`;
            for (const task of tasks) {
              evaluated++;
              const facts = new Facts(ctx.tx, ctx.orgId, { taskId: task.id, warehouseId: task.warehouse_id, itemId: task.item_id, ownerId: task.owner_id, lotId: task.lot_id,
                locationId: task.location_id, qty: task.qty, orderId: task.order_id });
              const res = await previewEffects(ctx.tx, ctx.orgId, hook, rule, facts);
              const parts = res.actions.map((a) => a.action === 'set_priority' ? t('prioridad {from} → {to}', { from: task.priority, to: a.value })
                : a.action === 'assign_role' ? t('solo rol {role}', { role: a.value }) : a.action === 'assign_zone' ? t('zona {zone}', { zone: a.value }) : null).filter(Boolean);
              rows.push({ ref: t('tarea {kind}', { kind: task.kind }), at: null, item: task.sku, location: task.loc,
                outcome: res.error ? 'error' : res.matched && parts.length ? 'changed' : 'same', message: res.error ?? (parts.join(', ') || null) });
            }
          }
          const affected = rows.filter((x) => x.outcome !== 'pass' && x.outcome !== 'same');
          const byOutcome: Record<string, number> = {};
          for (const x of rows) byOutcome[x.outcome] = (byOutcome[x.outcome] ?? 0) + 1;
          out.sample = {
            note, evaluated, affected: affected.length, byOutcome,
            byItem: top(affected.map((x) => x.item)), byLocation: top(affected.map((x) => x.location)),
            rows: affected.slice(0, 100),
          };
        }
      } finally {
        await ctx.tx`ROLLBACK TO SAVEPOINT rule_simulate`;
      }
      return out;
    },
  });

  // ------------- Consultas -------------
  r.query({
    name: 'view.rules',
    description: m('Reglas propias con su estado, versión, alcance y lo que han hecho en los últimos 7 días. Incluye las reglas escritas en código (solo lectura).'),
    input: z.object({ status: z.enum(['draft', 'testing', 'active', 'paused', 'archived']).optional(), hook: z.enum(HOOK_NAMES).optional() }),
    async handler(ctx, i) {
      const rows = await ctx.db`
        SELECT r.code, r.name, r.description, r.hook, r.status, r.priority, r.on_error, r.scope_kind, r.scope_code, r.version, r.template,
               r.updated_at, r.activated_at, 'json' AS source,
               (SELECT count(*)::int FROM wms.custom_rule_event e WHERE e.org_id = r.org_id AND e.rule_code = r.code AND e.created_at > now() - interval '7 days') AS events_7d,
               (SELECT count(*)::int FROM wms.custom_rule_event e WHERE e.org_id = r.org_id AND e.rule_code = r.code AND e.outcome = 'error' AND e.created_at > now() - interval '7 days') AS errors_7d
        FROM wms.custom_rule r
        WHERE r.org_id = ${ctx.orgId} AND (${i.status ?? null}::text IS NULL OR r.status = ${i.status ?? null})
          AND (${i.hook ?? null}::text IS NULL OR r.hook = ${i.hook ?? null})
        ORDER BY r.hook, r.priority, r.code`;
      const code = listCodeRules()
        .filter((c) => (!i.hook || c.hook === i.hook) && (!i.status || i.status === 'active'))
        .map((c) => ({ ...c, description: t('Regla escrita en código (capa local).'), status: 'active', scope_kind: 'org', version: 0, source: 'code' }));
      return [...rows, ...code];
    },
  });

  r.query({
    name: 'view.rule',
    description: m('Detalle de una regla propia: definición vigente, versiones y lo último que hizo.'),
    input: z.object({ code: ruleCode }),
    async handler(ctx, i) {
      const [rule] = await ctx.db`SELECT * FROM wms.custom_rule WHERE org_id = ${ctx.orgId} AND code = ${i.code}`;
      if (!rule) throw missing(t('No encontré la regla "{code}".', { code: i.code }));
      const versions = await ctx.db`
        SELECT v.version, v.name, v.priority, v.on_error, v.scope_kind, v.scope_code, v.definition, v.note, v.reverted_from, v.created_at, u.display_name AS created_by_name
        FROM wms.custom_rule_version v LEFT JOIN wms.app_user u ON u.id = v.created_by
        WHERE v.rule_id = ${rule.id} ORDER BY v.version DESC`;
      const events = await ctx.db`
        SELECT id, rule_version, outcome, message, command_name,
               CASE WHEN ${ctx.actor.scope.allOwners} THEN detail ELSE '{}'::jsonb END AS detail, created_at FROM wms.custom_rule_event
        WHERE org_id = ${ctx.orgId} AND rule_code = ${i.code} ORDER BY id DESC LIMIT 50`;
      return { rule, versions, events, fields: referencedFields(rule.definition as RuleDefinition), restrictive: isRestrictive(rule.definition as RuleDefinition) };
    },
  });

  r.query({
    name: 'view.rule_events',
    description: m('Bitácora de las reglas propias: avisos, bloqueos, lo que habría hecho una regla en prueba, fallas al evaluarse y datos capturados.'),
    input: z.object({ code: ruleCode.optional(), outcome: z.string().max(40).optional(), limit: z.number().int().min(1).max(500).default(100) }),
    async handler(ctx, i) {
      return ctx.db`
        SELECT id, rule_code, rule_version, hook, outcome, message, command_name,
               -- El detalle puede traer datos capturados de cualquier dueño: solo para quien los ve todos.
               CASE WHEN ${ctx.actor.scope.allOwners} THEN detail ELSE '{}'::jsonb END AS detail, created_at FROM wms.custom_rule_event
        WHERE org_id = ${ctx.orgId} AND (${i.code ?? null}::text IS NULL OR rule_code = ${i.code ?? null})
          AND (${i.outcome ?? null}::text IS NULL OR outcome = ${i.outcome ?? null})
        ORDER BY id DESC LIMIT ${i.limit}`;
    },
  });

  r.query({
    name: 'view.rule_catalog',
    description: m('Catálogo del lenguaje de reglas: puntos de enganche, campos con sus operadores, acciones y plantillas. Lo usa el editor guiado.'),
    input: z.object({}),
    async handler() {
      return {
        hooks: HOOK_NAMES.map((h) => ({ name: h, ...HOOKS[h], commands: PROCESS_COMMANDS[h] ?? [], actions: ACTIONS_BY_KIND[HOOKS[h].kind] })),
        fields: FIELDS.map((f) => ({ ...f, ops: OPS_BY_TYPE[f.type] })),
        dynamic: DYNAMIC_PREFIXES.map((d) => ({ ...d, ops: OPS_BY_TYPE.any })),
        ops: OP_LABELS,
        actions: ACTION_LABELS,
        templates: RULE_TEMPLATES.map((t) => ({ id: t.id, name: t.name, description: t.description, niche: t.niche, hook: t.hook, params: t.params })),
        limits: LIMITS,
        statuses: STATUS_LABEL,
        codeRules: listCodeRules(),
      };
    },
  });

  // ------------- Ganchos de validación de procesos -------------
  // Una extensión "before" por comando del proceso. Solo corre si hay reglas
  // vivas para ese punto (una consulta por transacción).
  for (const [hook, commands] of Object.entries(PROCESS_COMMANDS)) {
    for (const name of commands) {
      if (!r.getCommand(name)) continue;
      r.extend(name, {
        layer: 'plugin',
        async before(ctx, input) {
          await applyCommandRules(ctx, hook as HookName, input);
        },
      });
    }
  }

  // Una tarea reservada para un rol (regla task.assign) solo la toma o se
  // le asigna a alguien con ese rol.
  const guardRole = async (ctx: CommandContext, taskId: string, userId: string | null) => {
    const [entry] = await ctx.tx<{ role: string | null }[]>`SELECT payload->>'requiredRole' AS role FROM wms.task WHERE id = ${taskId} AND org_id = ${ctx.orgId}`;
    if (!entry?.role) return;
    const [has] = await ctx.tx`
      SELECT 1 FROM wms.user_role ur JOIN wms.role r ON r.id = ur.role_id WHERE ur.user_id = ${userId} AND ur.revoked_at IS NULL AND r.code = ${entry.role}`;
    if (!has) throw forbidden(t('Esta tarea está reservada para el rol {role} (regla propia).', { role: entry.role }));
  };
  if (r.getCommand('task.claim')) {
    r.extend<{ taskId: string }, unknown>('task.claim', { layer: 'plugin', async before(ctx, i) { await guardRole(ctx, i.taskId, ctx.actor.id); } });
  }
  if (r.getCommand('task.assign')) {
    r.extend<{ taskId: string; username: string }, unknown>('task.assign', {
      layer: 'plugin',
      async before(ctx, i) {
        const [u] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.app_user WHERE org_id = ${ctx.orgId} AND username = ${i.username}`;
        await guardRole(ctx, i.taskId, u?.id ?? null);
      },
    });
  }
}
