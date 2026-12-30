// Motor de reglas propias.
//
// Cada almacén puede agregar sus propias reglas sin programar (JSON con
// condiciones y acciones, ver core/custom-rules-schema.ts) o, si tiene un
// programador, en TypeScript en la capa local (registerCodeRule). Ambas
// corren en los mismos puntos de enganche:
//
//   location.validate   applyMovement (core/inventory.ts), destino de cada movimiento
//   putaway.suggest     motor de acomodo (core/putaway.ts y core/putaway-rules.ts)
//   allocation.order    asignación de pedidos (modules/outbound-core.ts)
//   *.validate          antes de recibir, surtir, empacar, embarcar o ajustar
//                       (extensiones del registro, modules/rules.ts)
//   task.assign         al terminar cada comando, a las tareas que creó (core/bus.ts)
//
// Reglas de seguridad del motor (no se pueden apagar desde una regla):
//   * Una regla solo AGREGA restricciones o cambia preferencias. Corre después
//     de las validaciones del núcleo, así que nunca permite algo que el núcleo
//     bloquea (aislamiento por organización y dueño, saldos, bloqueos, etc.).
//   * Los conteos y las correcciones de errores humanos no se bloquean nunca:
//     siempre debe poder registrarse la realidad y deshacerse un error.
//   * Evaluar una regla no ejecuta código del usuario: solo compara campos de
//     un catálogo cerrado. Hay límite de pasos por regla y de tiempo por punto.
//   * Si una regla falla al evaluarse, se registra y, según su ajuste
//     on_error, se ignora (el comando sigue) o se bloquea con un mensaje claro.
//   * Prioridad explícita: las reglas se evalúan de la prioridad más baja
//     (1 = primero) a la más alta y, a igual prioridad, por código.
import { AsyncLocalStorage } from 'node:async_hooks';
import { memoized } from './lookup-memo.js';
import { z } from 'zod';
import type { Db, Tx } from '../db/client.js';
import { defineSetting, resolveSetting } from './config.js';
import { AppError } from './errors.js';
import type { CommandContext } from './types.js';
import {
  actionSchema, fieldDef, HOOKS, placeholders, type Condition, type ConditionLeaf, type HookName,
  type LocationSelector, type RuleAction, type RuleDefinition,
} from './custom-rules-schema.js';
import { m, t } from '../idiomas/index.js';

// ---------------------------------------------------------------------
// Ajustes
// ---------------------------------------------------------------------

export const RULES_ENABLED = defineSetting({
  key: 'rules.enabled',
  label: m('Reglas propias encendidas'),
  description: m('Interruptor general: si se apaga, ninguna regla propia (JSON o código) se evalúa en la organización. Sirve para una emergencia.'),
  default: true,
  schema: z.boolean(),
  scopes: ['org'],
});

export const RULES_EVAL_BUDGET_MS = defineSetting({
  key: 'rules.eval_budget_ms',
  label: m('Tiempo máximo de evaluación de reglas (ms)'),
  description: m('Tiempo máximo que pueden tardar las reglas propias en un punto de enganche. Lo que se pase se trata como una regla que falló.'),
  default: 300,
  schema: z.number().int().min(10).max(5000),
  scopes: ['org'],
});

export const RULES_ACTIVATION_APPROVAL = defineSetting({
  key: 'rules.activation_requires_approval',
  label: m('Activar reglas que bloquean pide aprobación'),
  description: m('Si está activo, activar (o cambiar estando activa) una regla que bloquea, pide aprobación o pide un dato necesita que otra persona lo apruebe.'),
  default: true,
  schema: z.boolean(),
  scopes: ['org'],
});

/** Pasos máximos (condiciones revisadas) por regla. */
const MAX_STEPS = 2_000;
/** Candidatas de acomodo que se revisan contra las reglas de movimiento. */
const MAX_PUTAWAY_PROBES = 100;

// ---------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------

export type RuleStatus = 'draft' | 'testing' | 'active' | 'paused' | 'archived';
export type ScopeKind = 'org' | 'warehouse' | 'owner' | 'zone';

/** Regla lista para evaluarse (de la base o de código). */
export interface LoadedRule {
  id: string | null;
  code: string;
  name: string;
  hook: HookName;
  status: 'active' | 'testing';
  priority: number;
  onError: 'ignore' | 'block';
  scopeKind: ScopeKind;
  scopeId: string | null;
  version: number;
  definition: RuleDefinition | null;
  code_rule?: CodeRule;
}

/** Lo que se sabe del momento en que se evalúa una regla. Todo es opcional. */
export interface RuleFacts {
  warehouseId?: string | null;
  itemId?: string | null;
  ownerId?: string | null;
  lotId?: string | null;
  locationId?: string | null;
  fromLocationId?: string | null;
  orderId?: string | null;
  taskId?: string | null;
  qty?: number | null;
  movementType?: string | null;
  stockStatus?: string | null;
  commandName?: string | null;
  input?: Record<string, unknown> | null;
  data?: Record<string, unknown> | null;
  actorId?: string | null;
  actorKind?: string | null;
  /** Momento a evaluar (simulación contra movimientos pasados). */
  at?: Date | string | null;
  /** Valores escritos a mano (simulación de un caso): ganan sobre la base. */
  values?: Record<string, unknown> | null;
}

/** Regla escrita en TypeScript por un programador (capa local). */
export interface CodeRule {
  code: string;
  name: string;
  hook: HookName;
  /** 1 = se evalúa primero. Por defecto 100. */
  priority?: number;
  /** Qué hacer si la función lanza un error. Por defecto 'block'. */
  onError?: 'ignore' | 'block';
  /** Devuelve las acciones a aplicar, o null/[] si la regla no aplica. */
  evaluate(api: CodeRuleApi): Promise<RuleAction[] | null> | RuleAction[] | null;
}

export interface CodeRuleApi {
  /** Lee un campo del catálogo (los mismos que usan las reglas JSON). */
  get(field: string): Promise<unknown>;
  orgId: string;
  hook: HookName;
  /** Solo lectura: la regla no debe escribir. */
  db: Db;
}

// ---------------------------------------------------------------------
// Reglas en código
// ---------------------------------------------------------------------

const codeRules: CodeRule[] = [];

/** Registra una regla en TypeScript. Úsalo desde src/local/ (ver docs). */
export function registerCodeRule(rule: CodeRule): void {
  if (!/^[A-Za-z0-9_.-]{2,60}$/.test(rule.code)) throw new Error(`Código de regla inválido: ${rule.code}`);
  if (!(rule.hook in HOOKS)) throw new Error(`Punto de enganche inválido: ${rule.hook}`);
  if (codeRules.some((r) => r.code === rule.code)) throw new Error(`La regla de código ${rule.code} ya está registrada`);
  codeRules.push(rule);
}

/** Quita una regla de código (útil en pruebas). */
export function unregisterCodeRule(code: string): void {
  const i = codeRules.findIndex((r) => r.code === code);
  if (i >= 0) codeRules.splice(i, 1);
}

export function listCodeRules(): { code: string; name: string; hook: HookName; priority: number; onError: string }[] {
  return codeRules.map((r) => ({ code: r.code, name: r.name, hook: r.hook, priority: r.priority ?? 100, onError: r.onError ?? 'block' }));
}

// ---------------------------------------------------------------------
// Simulación: cambia la regla candidata solo dentro de una llamada
// ---------------------------------------------------------------------

interface SimStore {
  /** with: agrega o reemplaza la regla candidata; without: la quita (línea base). */
  mode: 'with' | 'without';
  rule: LoadedRule | null;
  /** Código o id de la regla a quitar o reemplazar. */
  code: string | null;
}
const simulation = new AsyncLocalStorage<SimStore>();

/** Ejecuta fn con la regla candidata agregada (with) o quitada (without). No escribe eventos. */
export function runWithRuleOverride<T>(store: SimStore, fn: () => Promise<T>): Promise<T> {
  return simulation.run(store, fn);
}

// ---------------------------------------------------------------------
// Carga de reglas (una consulta por transacción)
// ---------------------------------------------------------------------

// Por transacción se guarda la PROMESA de la lectura: así applyMovement puede
// empezar a leer las reglas (preloadRules) mientras pide otras cosas, y quien
// las use después espera esa misma lectura en vez de repetirla.
const ruleCache = new WeakMap<object, Map<string, Promise<LoadedRule[]>>>();
const warningsByTx = new WeakMap<object, string[]>();
const loggedByTx = new WeakMap<object, Set<string>>();
const readOnlyByTx = new WeakMap<object, boolean>();

/** Solo las transacciones se guardan en caché (una conexión suelta podría ver reglas viejas). */
const isTx = (db: Db) => typeof (db as Tx).savepoint === 'function';

export function invalidateRuleCache(db: Db): void {
  ruleCache.delete(db);
}

async function orgIdOf(db: Db): Promise<string | null> {
  const [r] = await db<{ org: string | null }[]>`SELECT nullif(current_setting('wms.org_id', true), '') AS org`;
  return r?.org ?? null;
}

/** Lee de la base todas las reglas vivas (activas y en prueba) de la organización, de todos los puntos. */
async function readRules(db: Db, orgId: string): Promise<LoadedRule[]> {
  // El interruptor general y las reglas se piden juntos (una ida y vuelta a la
  // base); si el interruptor está apagado, las reglas leídas no se usan.
  const [enabled, rows] = await Promise.all([
    resolveSetting<boolean>(db, orgId, RULES_ENABLED.key, {}),
    db<{
      id: string; code: string; name: string; hook: HookName; status: 'active' | 'testing'; priority: number;
      on_error: 'ignore' | 'block'; scope_kind: ScopeKind; scope_id: string | null; version: number; definition: RuleDefinition;
    }[]>`
      SELECT id, code, name, hook, status, priority, on_error, scope_kind, scope_id, version, definition
      FROM wms.custom_rule WHERE org_id = ${orgId} AND status IN ('active','testing')`,
  ]);
  if (!enabled.value) return [];
  const all: LoadedRule[] = rows.map((r) => ({
    id: r.id, code: r.code, name: r.name, hook: r.hook, status: r.status, priority: r.priority, onError: r.on_error,
    scopeKind: r.scope_kind, scopeId: r.scope_id, version: r.version, definition: r.definition,
  }));
  for (const c of codeRules) {
    all.push({
      id: null, code: c.code, name: c.name, hook: c.hook, status: 'active', priority: c.priority ?? 100, onError: c.onError ?? 'block',
      scopeKind: 'org', scopeId: null, version: 0, definition: null, code_rule: c,
    });
  }
  return all;
}

/** Todas las reglas vivas de la organización; dentro de una transacción se leen una sola vez. */
function allRules(db: Db, orgId: string): Promise<LoadedRule[]> {
  if (!isTx(db)) return memoized(`rules:${orgId}`, () => readRules(db, orgId));
  let byOrg = ruleCache.get(db);
  if (!byOrg) ruleCache.set(db, (byOrg = new Map()));
  let all = byOrg.get(orgId);
  if (!all) {
    // En el ensayo de un lote se leen una sola vez para todas las filas (core/lookup-memo.ts).
    const reading = memoized(`rules:${orgId}`, () => readRules(db, orgId));
    byOrg.set(orgId, reading);
    // Una lectura que falló no se guarda (igual que antes de guardar promesas).
    reading.catch(() => { if (byOrg.get(orgId) === reading) byOrg.delete(orgId); });
    all = reading;
  }
  return all;
}

/**
 * Empieza a leer las reglas sin esperar el resultado, para que la consulta
 * viaje junto con las que siguen (lo usa applyMovement antes de revisar el
 * destino). Si la lectura falla, el error aparece donde se usen las reglas.
 */
export function preloadRules(db: Db, orgId: string): void {
  if (isTx(db)) allRules(db, orgId).catch(() => {});
}

/** Reglas vivas (activas y en prueba) de un punto de enganche, en orden de evaluación. */
export async function loadRules(db: Db, orgId: string, hook: HookName): Promise<LoadedRule[]> {
  const all = await allRules(db, orgId);
  let list = all.filter((r) => r.hook === hook);
  const sim = simulation.getStore();
  if (sim) {
    list = list.filter((r) => r.code !== sim.code);
    if (sim.mode === 'with' && sim.rule && sim.rule.hook === hook) list.push(sim.rule);
  }
  return list.sort((a, b) => a.priority - b.priority || a.code.localeCompare(b.code));
}

/** Avisos (no bloqueantes) que dejaron las reglas en esta transacción. */
export function takeRuleWarnings(db: Db): string[] {
  const w = warningsByTx.get(db) ?? [];
  warningsByTx.delete(db);
  return w;
}

/** Deja un aviso para la respuesta del comando (lo usan las reglas propias y las normas de seguridad). */
export function pushWarning(db: Db, message: string) {
  const list = warningsByTx.get(db) ?? [];
  if (!list.includes(message) && list.length < 50) list.push(message);
  warningsByTx.set(db, list);
}

interface EventInput {
  rule: LoadedRule; hook: HookName; outcome: string; message?: string | null;
  commandName?: string | null; commandLogId?: string | null; actorId?: string | null; detail?: Record<string, unknown>;
  /** Si se da, el evento se registra una sola vez por transacción con esta llave. */
  onceKey?: string;
}

/** Bitácora de lo que hicieron las reglas (nada en simulación). */
async function logEvent(db: Db, orgId: string, e: EventInput): Promise<void> {
  if (simulation.getStore()) return;
  // Las consultas (por ejemplo la sugerencia de acomodo en pantalla) corren en
  // transacciones de solo lectura: ahí no se registra nada.
  let ro = readOnlyByTx.get(db);
  if (ro === undefined) {
    const [r] = await db<{ ro: string }[]>`SELECT current_setting('transaction_read_only') AS ro`;
    ro = r?.ro === 'on';
    if (isTx(db)) readOnlyByTx.set(db, ro);
  }
  if (ro) return;
  if (e.onceKey) {
    const seen = loggedByTx.get(db) ?? new Set<string>();
    if (seen.has(e.onceKey)) return;
    seen.add(e.onceKey);
    loggedByTx.set(db, seen);
  }
  await db`INSERT INTO wms.custom_rule_event (org_id, rule_id, rule_code, rule_version, hook, outcome, message, command_name, command_log_id, detail, created_by)
           VALUES (${orgId}, ${e.rule.id}, ${e.rule.code}, ${e.rule.version}, ${e.hook}, ${e.outcome}, ${e.message ?? null},
                   ${e.commandName ?? null}, ${e.commandLogId ?? null}, ${db.json((e.detail ?? {}) as never)}, ${e.actorId ?? null})`;
}

// ---------------------------------------------------------------------
// Hechos: lectura perezosa de los campos (solo se consulta lo que se usa)
// ---------------------------------------------------------------------

interface ItemFacts {
  owner_id: string; sku: string; description: string; class_code: string | null; attributes: Record<string, unknown>;
  temperature_class: string; hazard_class: string | null; controlled: boolean; lot_controlled: boolean; serial_controlled: boolean;
  weight_kg: number | null; volume_m3: number | null; base_uom: string; classes: string[]; barcodes: string[];
}
interface LocationFacts {
  id: string; warehouse_id: string; zone_id: string; code: string; zone: string; zone_kind: string; role: string; kind: string;
  aisle: string | null; bay: string | null; level: string | null; temperature_class: string; controlled: boolean;
  hazmat_approved: boolean; attributes: Record<string, unknown>;
}

/** Compara niveles: numéricos si ambos son números ("2" < "10"), si no, como texto. */
export function compareLevels(a: string, b: string): number {
  const na = Number(a), nb = Number(b);
  if (a.trim() !== '' && b.trim() !== '' && Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
  return a.localeCompare(b);
}

/** Clases (con sus clases padre) del inventario en unas ubicaciones. */
async function classesIn(db: Db, locationIds: string[]): Promise<string[]> {
  if (!locationIds.length) return [];
  const rows = await db<{ code: string }[]>`
    WITH RECURSIVE base AS (
      SELECT DISTINCT i.item_class_id AS cid FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id
      WHERE b.location_id = ANY(${locationIds}::uuid[]) AND b.qty > 0 AND i.item_class_id IS NOT NULL
    ), chain AS (
      SELECT c.id, c.parent_id, c.code, 0 AS depth FROM wms.item_class c JOIN base ON base.cid = c.id
      UNION ALL
      SELECT p.id, p.parent_id, p.code, chain.depth + 1 FROM wms.item_class p JOIN chain ON p.id = chain.parent_id WHERE chain.depth < 20
    ) SELECT DISTINCT code FROM chain`;
  return rows.map((r) => r.code);
}

export class Facts {
  private memo = new Map<string, Promise<unknown>>();
  constructor(private readonly db: Db, private readonly orgId: string, readonly facts: RuleFacts) {}

  private once<T>(key: string, fn: () => Promise<T>): Promise<T> {
    let p = this.memo.get(key) as Promise<T> | undefined;
    if (!p) { p = fn(); this.memo.set(key, p); }
    return p;
  }

  item(): Promise<ItemFacts | null> {
    return this.once('item', async () => {
      const id = this.facts.itemId;
      if (!id) return null;
      const [it] = await this.db<Omit<ItemFacts, 'classes' | 'barcodes'>[]>`
        SELECT i.owner_id, i.sku, i.description, c.code AS class_code, i.attributes, i.temperature_class, i.hazard_class, i.controlled,
               i.lot_controlled, i.serial_controlled, i.weight_kg::float AS weight_kg, i.base_uom,
               CASE WHEN i.length_cm IS NOT NULL AND i.width_cm IS NOT NULL AND i.height_cm IS NOT NULL
                    THEN (i.length_cm * i.width_cm * i.height_cm / 1000000)::float END AS volume_m3
        FROM wms.item i LEFT JOIN wms.item_class c ON c.id = i.item_class_id WHERE i.id = ${id} AND i.org_id = ${this.orgId}`;
      if (!it) return null;
      const classes = await this.db<{ code: string }[]>`
        WITH RECURSIVE chain AS (
          SELECT c.id, c.parent_id, c.code, 0 AS depth FROM wms.item i JOIN wms.item_class c ON c.id = i.item_class_id WHERE i.id = ${id}
          UNION ALL
          SELECT p.id, p.parent_id, p.code, chain.depth + 1 FROM wms.item_class p JOIN chain ON p.id = chain.parent_id WHERE chain.depth < 20
        ) SELECT code FROM chain ORDER BY depth`;
      const barcodes = await this.db<{ barcode: string }[]>`SELECT barcode FROM wms.item_barcode WHERE item_id = ${id}`;
      return { ...it, classes: classes.map((c) => c.code), barcodes: barcodes.map((b) => b.barcode) };
    });
  }

  async ownerId(): Promise<string | null> {
    return this.facts.ownerId ?? (await this.item())?.owner_id ?? null;
  }

  location(which: 'to' | 'from'): Promise<LocationFacts | null> {
    return this.once(`loc:${which}`, async () => {
      const id = which === 'to' ? this.facts.locationId : this.facts.fromLocationId;
      if (!id) return null;
      const [l] = await this.db<LocationFacts[]>`
        SELECT l.id, l.warehouse_id, l.zone_id, l.code, z.code AS zone, z.kind AS zone_kind, l.role, l.kind, l.aisle, l.bay, l.level,
               l.temperature_class, l.controlled, l.hazmat_approved, l.attributes
        FROM wms.location l JOIN wms.zone z ON z.id = l.zone_id WHERE l.id = ${id} AND l.org_id = ${this.orgId}`;
      return l ?? null;
    });
  }

  async warehouseId(): Promise<string | null> {
    return this.facts.warehouseId ?? (await this.location('to'))?.warehouse_id ?? (await this.location('from'))?.warehouse_id ?? null;
  }

  async zoneId(): Promise<string | null> {
    return (await this.location('to'))?.zone_id ?? (await this.location('from'))?.zone_id ?? null;
  }

  private contents() {
    return this.once('contents', async () => {
      const loc = await this.location('to');
      if (!loc) return null;
      const rows = await this.db<{ sku: string; owner: string; hazard_class: string | null; qty: number }[]>`
        SELECT i.sku, o.code AS owner, i.hazard_class, sum(b.qty)::float AS qty
        FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id JOIN wms.owner o ON o.id = b.owner_id
        WHERE b.location_id = ${loc.id} AND b.qty > 0 GROUP BY i.sku, o.code, i.hazard_class`;
      return {
        skus: [...new Set(rows.map((r) => r.sku))],
        owners: [...new Set(rows.map((r) => r.owner))],
        hazard_classes: [...new Set(rows.map((r) => r.hazard_class).filter((x): x is string => !!x))],
        units: rows.reduce((s, r) => s + r.qty, 0),
        classes: await classesIn(this.db, [loc.id]),
      };
    });
  }

  /** Clases guardadas en los niveles de abajo o de arriba del mismo pasillo y rack. */
  private neighbors(side: 'below' | 'above') {
    return this.once(`n:${side}`, async () => {
      const loc = await this.location('to');
      if (!loc || loc.level == null || loc.aisle == null) return [];
      const rows = await this.db<{ id: string; level: string }[]>`
        SELECT DISTINCT l.id, l.level FROM wms.location l JOIN wms.inventory_balance b ON b.location_id = l.id AND b.qty > 0
        WHERE l.warehouse_id = ${loc.warehouse_id} AND l.aisle = ${loc.aisle} AND l.bay IS NOT DISTINCT FROM ${loc.bay}
          AND l.id <> ${loc.id} AND l.level IS NOT NULL LIMIT 200`;
      const ids = rows.filter((r) => (side === 'below' ? compareLevels(r.level, loc.level!) < 0 : compareLevels(r.level, loc.level!) > 0)).map((r) => r.id);
      return classesIn(this.db, ids);
    });
  }

  private lot() {
    return this.once('lot', async () => {
      if (!this.facts.lotId) return null;
      const at = this.facts.at ? new Date(this.facts.at) : null;
      const [l] = await this.db<{ code: string; expiry_date: string | null; days_left: number | null; on_hold: boolean }[]>`
        SELECT lot_code AS code, expiry_date::text AS expiry_date,
               (expiry_date - coalesce(${at}::timestamptz, now())::date)::int AS days_left, on_hold
        FROM wms.lot WHERE id = ${this.facts.lotId} AND org_id = ${this.orgId}`;
      return l ?? null;
    });
  }

  private order() {
    return this.once('order', async () => {
      if (!this.facts.orderId) return null;
      const [o] = await this.db<{ number: string; priority: number; customer: string | null; carrier: string | null; ship_date: string | null }[]>`
        SELECT o.order_number AS number, o.priority, c.code AS customer, k.code AS carrier, o.requested_ship_date::text AS ship_date
        FROM wms.outbound_order o LEFT JOIN wms.partner c ON c.id = o.customer_id LEFT JOIN wms.partner k ON k.id = o.carrier_id
        WHERE o.id = ${this.facts.orderId} AND o.org_id = ${this.orgId}`;
      return o ?? null;
    });
  }

  private task() {
    return this.once('task', async () => {
      if (!this.facts.taskId) return null;
      const [t] = await this.db<{ kind: string; priority: number }[]>`SELECT kind, priority FROM wms.task WHERE id = ${this.facts.taskId}`;
      return t ?? null;
    });
  }

  /** Hora, día y fecha en la zona horaria del almacén. */
  private time() {
    return this.once('time', async () => {
      const wid = await this.warehouseId();
      const at = this.facts.at ? new Date(this.facts.at) : null;
      const [t] = await this.db<{ hour: number; weekday: number; date: string }[]>`
        WITH w AS (SELECT coalesce((SELECT timezone FROM wms.warehouse WHERE id = ${wid}), 'America/Mexico_City') AS tz),
             t AS (SELECT (coalesce(${at}::timestamptz, now()) AT TIME ZONE (SELECT tz FROM w)) AS local)
        SELECT extract(hour FROM local)::int AS hour, extract(isodow FROM local)::int AS weekday, local::date::text AS date FROM t`;
      return t!;
    });
  }

  private actorRoles() {
    return this.once('roles', async () => {
      if (!this.facts.actorId) return [];
      const rows = await this.db<{ code: string }[]>`
        SELECT r.code FROM wms.user_role ur JOIN wms.role r ON r.id = ur.role_id WHERE ur.user_id = ${this.facts.actorId} AND ur.revoked_at IS NULL`;
      return rows.map((r) => r.code);
    });
  }

  /** Valor de un campo del catálogo. Lo que no se sabe es null. */
  async get(key: string): Promise<unknown> {
    const v = this.facts.values;
    if (v && Object.prototype.hasOwnProperty.call(v, key)) return v[key];
    const attr = (obj: Record<string, unknown> | null | undefined, name: string) => (obj && Object.prototype.hasOwnProperty.call(obj, name) ? obj[name] : null);
    if (key.startsWith('item.attr.')) return attr((await this.item())?.attributes, key.slice(10));
    if (key.startsWith('location.attr.')) return attr((await this.location('to'))?.attributes, key.slice(14));
    if (key.startsWith('input.')) return attr(this.facts.input, key.slice(6));
    if (key.startsWith('data.')) return attr(this.facts.data, key.slice(5));
    switch (key) {
      case 'item.sku': return (await this.item())?.sku ?? null;
      case 'item.description': return (await this.item())?.description ?? null;
      case 'item.class': return (await this.item())?.class_code ?? null;
      case 'item.classes': return (await this.item())?.classes ?? [];
      case 'item.family': {
        // Familia del maestro (reglas de almacenaje); si no tiene, el atributo libre "family".
        const id = this.facts.itemId;
        if (id) {
          const [f] = await this.db<{ code: string }[]>`SELECT f.code FROM wms.item i JOIN wms.item_family f ON f.id = i.item_family_id WHERE i.id = ${id}`;
          if (f) return f.code;
        }
        const a = (await this.item())?.attributes;
        return (a?.family ?? a?.familia ?? null) as unknown;
      }
      case 'item.groups': {
        // Grupos de almacenamiento heredados (artículo, clase y familia) más los del atributo libre "groups".
        const id = this.facts.itemId;
        const fromMaster = id
          ? (await this.db<{ code: string }[]>`SELECT code FROM wms.storage_group WHERE id = ANY(wms.item_storage_groups(${id}::uuid))`).map((g) => g.code)
          : [];
        const g = (await this.item())?.attributes?.groups ?? (await this.item())?.attributes?.grupos;
        return [...new Set([...fromMaster, ...(Array.isArray(g) ? g.map(String) : [])])];
      }
      case 'item.temperature_class': return (await this.item())?.temperature_class ?? null;
      case 'item.hazard_class': return (await this.item())?.hazard_class ?? null;
      case 'item.controlled': return (await this.item())?.controlled ?? null;
      case 'item.lot_controlled': return (await this.item())?.lot_controlled ?? null;
      case 'item.serial_controlled': return (await this.item())?.serial_controlled ?? null;
      case 'item.weight_kg': return (await this.item())?.weight_kg ?? null;
      case 'item.volume_m3': return (await this.item())?.volume_m3 ?? null;
      case 'item.base_uom': return (await this.item())?.base_uom ?? null;
      case 'item.barcodes': return (await this.item())?.barcodes ?? [];
      case 'item.codes': {
        const it = await this.item();
        return it ? [it.sku, ...it.barcodes] : [];
      }
      case 'owner.code': {
        const id = await this.ownerId();
        if (!id) return null;
        const [o] = await this.db<{ code: string }[]>`SELECT code FROM wms.owner WHERE id = ${id}`;
        return o?.code ?? null;
      }
      case 'warehouse.code': {
        const id = await this.warehouseId();
        if (!id) return null;
        const [w] = await this.db<{ code: string }[]>`SELECT code FROM wms.warehouse WHERE id = ${id}`;
        return w?.code ?? null;
      }
      case 'qty': return this.facts.qty ?? null;
      case 'lot.code': return (await this.lot())?.code ?? null;
      case 'lot.expiry_date': return (await this.lot())?.expiry_date ?? null;
      case 'lot.days_left': return (await this.lot())?.days_left ?? null;
      case 'lot.on_hold': return (await this.lot())?.on_hold ?? null;
      case 'location.code': return (await this.location('to'))?.code ?? null;
      case 'location.zone': return (await this.location('to'))?.zone ?? null;
      case 'location.zone_kind': return (await this.location('to'))?.zone_kind ?? null;
      case 'location.role': return (await this.location('to'))?.role ?? null;
      case 'location.kind': return (await this.location('to'))?.kind ?? null;
      case 'location.aisle': return (await this.location('to'))?.aisle ?? null;
      case 'location.level': return (await this.location('to'))?.level ?? null;
      case 'location.level_num': {
        const lv = (await this.location('to'))?.level;
        const n = lv == null ? NaN : Number(lv);
        return lv != null && lv.trim() !== '' && Number.isFinite(n) ? n : null;
      }
      case 'location.temperature_class': return (await this.location('to'))?.temperature_class ?? null;
      case 'location.controlled': return (await this.location('to'))?.controlled ?? null;
      case 'location.hazmat_approved': return (await this.location('to'))?.hazmat_approved ?? null;
      case 'location.units': return (await this.contents())?.units ?? null;
      case 'location.contents.skus': return (await this.contents())?.skus ?? [];
      case 'location.contents.classes': return (await this.contents())?.classes ?? [];
      case 'location.contents.owners': return (await this.contents())?.owners ?? [];
      case 'location.contents.hazard_classes': return (await this.contents())?.hazard_classes ?? [];
      case 'location.below.classes': return this.neighbors('below');
      case 'location.above.classes': return this.neighbors('above');
      case 'from_location.code': return (await this.location('from'))?.code ?? null;
      case 'from_location.zone': return (await this.location('from'))?.zone ?? null;
      case 'from_location.role': return (await this.location('from'))?.role ?? null;
      case 'movement.type': return this.facts.movementType ?? null;
      case 'movement.status': return this.facts.stockStatus ?? null;
      case 'order.number': return (await this.order())?.number ?? null;
      case 'order.priority': return (await this.order())?.priority ?? null;
      case 'order.customer': return (await this.order())?.customer ?? null;
      case 'order.carrier': return (await this.order())?.carrier ?? null;
      case 'order.ship_date': return (await this.order())?.ship_date ?? null;
      case 'task.kind': return (await this.task())?.kind ?? null;
      case 'task.priority': return (await this.task())?.priority ?? null;
      case 'command.name': return this.facts.commandName ?? null;
      case 'time.hour': return (await this.time()).hour;
      case 'time.weekday': return (await this.time()).weekday;
      case 'time.date': return (await this.time()).date;
      case 'actor.roles': return this.actorRoles();
      case 'actor.kind': return this.facts.actorKind ?? null;
      default: return null;
    }
  }
}

// ---------------------------------------------------------------------
// Evaluación de condiciones (sin código: comparaciones de un catálogo)
// ---------------------------------------------------------------------

class RuleEvalError extends Error {}

interface Budget { steps: number; deadline: number }

const norm = (v: unknown) => (typeof v === 'string' ? v.trim().toLowerCase() : v);
const asNumber = (v: unknown): number | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return null;
};
/** Igualdad tolerante: sin mayúsculas/minúsculas y "60" == 60. */
function same(a: unknown, b: unknown): boolean {
  if (a == null || b == null) return false;
  const na = asNumber(a), nb = asNumber(b);
  if (na != null && nb != null && (typeof a === 'number' || typeof b === 'number')) return na === nb;
  if (typeof a === 'boolean' || typeof b === 'boolean') return String(a) === String(b);
  return norm(String(a)) === norm(String(b));
}
/** Orden para mayor/menor: números o fechas AAAA-MM-DD (que se comparan como texto). */
function order(a: unknown, b: unknown): number | null {
  const na = asNumber(a), nb = asNumber(b);
  if (na != null && nb != null) return na - nb;
  if (typeof a === 'string' && typeof b === 'string') return a < b ? -1 : a > b ? 1 : 0;
  return null;
}

/** Evalúa una hoja. Con valor desconocido (null), las comparaciones positivas dan falso y las negativas verdadero. */
export function evalLeaf(leaf: ConditionLeaf, actual: unknown): boolean {
  const v = leaf.value;
  const list = Array.isArray(actual) ? actual : null;
  const missing = actual == null || (typeof actual === 'string' && actual === '');
  switch (leaf.op) {
    case 'exists': return !missing;
    case 'not_exists': return missing;
    case 'empty': return !list || list.length === 0;
    case 'not_empty': return !!list && list.length > 0;
    case 'eq': return !missing && same(actual, v);
    case 'neq': return missing || !same(actual, v);
    case 'in': return !missing && Array.isArray(v) && v.some((x) => same(actual, x));
    case 'not_in': return missing || !Array.isArray(v) || !v.some((x) => same(actual, x));
    case 'gt': case 'gte': case 'lt': case 'lte': {
      if (missing) return false;
      const c = order(actual, v);
      if (c == null) return false;
      return leaf.op === 'gt' ? c > 0 : leaf.op === 'gte' ? c >= 0 : leaf.op === 'lt' ? c < 0 : c <= 0;
    }
    case 'between': {
      if (missing || !Array.isArray(v) || v.length !== 2) return false;
      const lo = order(actual, v[0]), hi = order(actual, v[1]);
      return lo != null && hi != null && lo >= 0 && hi <= 0;
    }
    case 'contains':
      if (list) return list.some((x) => same(x, v));
      return !missing && String(norm(String(actual))).includes(String(norm(String(v))));
    case 'not_contains':
      if (list) return !list.some((x) => same(x, v));
      return missing || !String(norm(String(actual))).includes(String(norm(String(v))));
    case 'starts_with': return !missing && String(norm(String(actual))).startsWith(String(norm(String(v))));
    case 'ends_with': return !missing && String(norm(String(actual))).endsWith(String(norm(String(v))));
    case 'intersects': return !!list && Array.isArray(v) && list.some((x) => v.some((y) => same(x, y)));
    case 'not_intersects': return !list || !Array.isArray(v) || !list.some((x) => v.some((y) => same(x, y)));
    default: return false;
  }
}

async function evalCondition(node: Condition, facts: Facts, budget: Budget): Promise<boolean> {
  if (++budget.steps > MAX_STEPS) throw new RuleEvalError(t('La regla revisó demasiadas condiciones.'));
  if (Date.now() > budget.deadline) throw new RuleEvalError(t('Las reglas tardaron más del tiempo permitido.'));
  if ('all' in node) {
    for (const n of node.all) if (!(await evalCondition(n, facts, budget))) return false;
    return true;
  }
  if ('any' in node) {
    for (const n of node.any) if (await evalCondition(n, facts, budget)) return true;
    return false;
  }
  if ('not' in node) return !(await evalCondition(node.not, facts, budget));
  return evalLeaf(node, await facts.get(node.field));
}

/** Rellena {campo} en un mensaje con su valor. */
async function renderMessage(message: string, facts: Facts): Promise<string> {
  let out = message;
  for (const key of placeholders(message)) {
    if (!fieldDef(key)) continue;
    const v = await facts.get(key);
    const text = Array.isArray(v) ? v.join(', ') : v == null ? '—' : String(v);
    out = out.split(`{${key}}`).join(text);
  }
  return out;
}

async function scopeApplies(rule: LoadedRule, facts: Facts): Promise<boolean> {
  switch (rule.scopeKind) {
    case 'org': return true;
    case 'warehouse': return (await facts.warehouseId()) === rule.scopeId;
    case 'owner': return (await facts.ownerId()) === rule.scopeId;
    case 'zone': return (await facts.zoneId()) === rule.scopeId;
    default: return false;
  }
}

/** Resultado de evaluar una regla. */
export interface RuleResult {
  rule: LoadedRule;
  matched: boolean;
  actions: RuleAction[];
  error?: string;
}

/**
 * Evalúa una sola regla: alcance, condiciones y acciones. Nunca lanza: si la
 * regla falla, lo devuelve en error (quien llama decide con on_error).
 */
export async function evaluateRule(db: Db, orgId: string, rule: LoadedRule, facts: Facts, budget: Budget): Promise<RuleResult> {
  try {
    if (!(await scopeApplies(rule, facts))) return { rule, matched: false, actions: [] };
    if (rule.code_rule) {
      const raw = await rule.code_rule.evaluate({ get: (f) => facts.get(f), orgId, hook: rule.hook, db });
      if (Date.now() > budget.deadline) throw new RuleEvalError(t('Las reglas tardaron más del tiempo permitido.'));
      if (!raw || !raw.length) return { rule, matched: false, actions: [] };
      // Lo que devuelve el código pasa por el mismo esquema que las reglas JSON.
      const actions = z.array(actionSchema).max(10).parse(raw);
      return { rule, matched: true, actions };
    }
    const def = rule.definition!;
    const matched = def.when ? await evalCondition(def.when, facts, budget) : true;
    if (!matched) return { rule, matched: false, actions: [] };
    const actions: RuleAction[] = [];
    for (const a of def.then) {
      actions.push('message' in a ? { ...a, message: await renderMessage(a.message, facts) } : a);
    }
    return { rule, matched: true, actions };
  } catch (err) {
    const message = err instanceof RuleEvalError ? err.message : t('Error al evaluar: {message}', { message: (err as Error)?.message ?? String(err) }).slice(0, 300);
    return { rule, matched: false, actions: [], error: message };
  }
}

async function makeBudget(db: Db, orgId: string): Promise<Budget> {
  const ms = (await resolveSetting<number>(db, orgId, RULES_EVAL_BUDGET_MS.key, {})).value;
  return { steps: 0, deadline: Date.now() + ms };
}

// ---------------------------------------------------------------------
// Validaciones (bloquear, aprobar, pedir dato, advertir)
// ---------------------------------------------------------------------

const SEVERITY = { pass: 0, warn: 1, require_field: 2, require_approval: 3, block: 4 } as const;
type Severity = keyof typeof SEVERITY;

export interface ValidationOutcome {
  outcome: Severity;
  rule: LoadedRule | null;
  message: string | null;
  warnings: string[];
  missing: { field: string; label: string; rule: string }[];
  /** Lo que se registra en la bitácora. */
  events: EventInput[];
  /** Por regla (para la simulación y la pantalla). */
  perRule: { code: string; outcome: Severity | 'error' | 'allow' | 'no_match'; message: string | null; testing: boolean }[];
}

/**
 * Evalúa las reglas de validación de un punto. No lanza ni escribe: devuelve
 * el resultado combinado. Combinación: gana lo más severo (bloquear > pedir
 * aprobación > pedir dato > advertir) y el mensaje es el de la primera regla
 * (por prioridad) con esa severidad. "allow" detiene las reglas siguientes.
 * Una regla en prueba nunca detiene: lo que habría hecho queda como aviso.
 */
export async function evaluateValidation(db: Db, orgId: string, hook: HookName, facts: Facts, opts: {
  rules?: LoadedRule[]; approved?: boolean;
} = {}): Promise<ValidationOutcome> {
  const rules = opts.rules ?? (await loadRules(db, orgId, hook));
  const out: ValidationOutcome = { outcome: 'pass', rule: null, message: null, warnings: [], missing: [], events: [], perRule: [] };
  if (!rules.length) return out;
  const budget = await makeBudget(db, orgId);
  const raise = (sev: Severity, rule: LoadedRule, message: string | null) => {
    if (SEVERITY[sev] > SEVERITY[out.outcome]) { out.outcome = sev; out.rule = rule; out.message = message; }
  };
  for (const rule of rules) {
    const testing = rule.status === 'testing';
    const res = await evaluateRule(db, orgId, rule, facts, budget);
    if (res.error) {
      out.events.push({ rule, hook, outcome: 'error', message: res.error });
      out.perRule.push({ code: rule.code, outcome: 'error', message: res.error, testing });
      if (rule.onError === 'block' && !testing) {
        raise('block', rule, t('La regla {code} no se pudo evaluar ({error}). Por seguridad se detuvo la operación; pide que la revisen.', { code: rule.code, error: res.error }));
      }
      continue;
    }
    if (!res.matched) { out.perRule.push({ code: rule.code, outcome: 'no_match', message: null, testing }); continue; }
    let stop = false;
    let ruleSev: Severity = 'pass';
    let ruleMsg: string | null = null;
    for (const a of res.actions) {
      if (a.action === 'allow') { stop = !testing; continue; }
      if (a.action === 'warn') {
        out.warnings.push(t('{message} (regla {code})', { message: a.message, code: rule.code }));
        out.events.push({ rule, hook, outcome: 'warn', message: a.message });
        if (SEVERITY.warn > SEVERITY[ruleSev]) { ruleSev = 'warn'; ruleMsg = a.message; }
        continue;
      }
      if (a.action === 'require_field') {
        const value = await facts.get(a.field);
        const has = value != null && String(value).trim() !== '';
        let problem: string | null = null;
        if (!has) problem = t('Falta capturar: {label}.', { label: a.label });
        else if (a.mustMatch) {
          const expected = await facts.get(a.mustMatch);
          const ok = Array.isArray(expected) ? expected.some((x) => same(x, value)) : same(expected, value);
          if (!ok) problem = t('{label}: el dato capturado no coincide. Vuelve a escanear.', { label: a.label });
        }
        if (!problem) {
          out.events.push({ rule, hook, outcome: 'data_ok', message: a.label, detail: { field: a.field, value: String(value).slice(0, 100) } });
          continue;
        }
        if (testing) {
          out.warnings.push(t('En prueba, la regla {code} habría pedido: {label}.', { code: rule.code, label: a.label }));
          out.events.push({ rule, hook, outcome: 'would_require_field', message: problem });
          continue;
        }
        // Si el dato falta se pide; si no coincide, se bloquea con su mensaje.
        if (!has) out.missing.push({ field: a.field, label: a.label, rule: rule.code });
        const sev: Severity = has ? 'block' : 'require_field';
        if (SEVERITY[sev] > SEVERITY[ruleSev]) { ruleSev = sev; ruleMsg = problem; }
        continue;
      }
      if (a.action === 'block' || a.action === 'require_approval') {
        if (a.action === 'require_approval' && opts.approved) {
          out.events.push({ rule, hook, outcome: 'approved', message: a.message });
          continue;
        }
        if (testing) {
          const verb = a.action === 'block' ? t('habría bloqueado') : t('habría pedido aprobación');
          out.warnings.push(t('En prueba, la regla {code} {verb}: {message}', { code: rule.code, verb, message: a.message }));
          out.events.push({ rule, hook, outcome: a.action === 'block' ? 'would_block' : 'would_require_approval', message: a.message });
          continue;
        }
        const sev: Severity = a.action;
        if (SEVERITY[sev] > SEVERITY[ruleSev]) { ruleSev = sev; ruleMsg = a.message; }
      }
    }
    if (ruleSev !== 'pass' && ruleSev !== 'warn') {
      raise(ruleSev, rule, ruleMsg);
      out.events.push({ rule, hook, outcome: ruleSev, message: ruleMsg });
    } else if (ruleSev === 'warn') {
      raise('warn', rule, ruleMsg);
    }
    out.perRule.push({ code: rule.code, outcome: stop && ruleSev === 'pass' ? 'allow' : ruleSev, message: ruleMsg, testing });
    if (stop) break;
  }
  return out;
}

/** La regla pide aprobación: el bus crea la solicitud para el comando completo. */
export class RuleApprovalNeeded extends AppError {
  constructor(message: string, details: { rule: string; hook: string; warehouseId: string | null }) {
    super('rule_needs_approval', message, 409, details);
  }
}

/**
 * Aplica las reglas de validación dentro de un comando: lanza el error que
 * toque (bloqueo, aprobación o dato faltante), registra los eventos y deja
 * los avisos para la respuesta del comando.
 */
export async function enforceValidation(ctx: CommandContext, hook: HookName, rawFacts: RuleFacts): Promise<void> {
  const rules = await loadRules(ctx.tx, ctx.orgId, hook);
  if (!rules.length) return;
  const facts = new Facts(ctx.tx, ctx.orgId, {
    actorId: ctx.actor.id, actorKind: ctx.actor.kind, commandName: ctx.commandName, data: ctx.ruleData ?? null, ...rawFacts,
  });
  const res = await evaluateValidation(ctx.tx, ctx.orgId, hook, facts, { rules, approved: !!ctx.approvalId });
  for (const e of res.events) {
    await logEvent(ctx.tx, ctx.orgId, { ...e, commandName: ctx.commandName, commandLogId: ctx.commandLogId, actorId: ctx.actor.id });
  }
  for (const w of res.warnings) pushWarning(ctx.tx, w);
  const code = res.rule?.code ?? '';
  if (res.outcome === 'block') {
    throw new AppError('rule_blocked', `${res.message} (regla ${code})`, 409, { rule: code, hook });
  }
  if (res.outcome === 'require_approval') {
    throw new RuleApprovalNeeded(`${res.message} (regla ${code})`, { rule: code, hook, warehouseId: await facts.warehouseId() });
  }
  if (res.outcome === 'require_field') {
    const labels = res.missing.map((m) => m.label).join(', ');
    throw new AppError('rule_needs_data', t('Falta capturar: {labels} (regla {code}).', { labels, code }), 422, {
      rule: code, hook, fields: res.missing.map((m) => ({ field: m.field, label: m.label })),
    });
  }
}

/** Movimientos que una regla propia nunca bloquea: registrar la realidad y corregir errores. */
export const UNBLOCKABLE_MOVEMENTS = ['count', 'correct', 'void'];

/** Punto location.validate (lo llama applyMovement para el destino de cada movimiento). */
export async function applyLocationRules(ctx: CommandContext, p: {
  type: string; itemId: string; ownerId: string; lotId: string | null; qty: number; toLocationId: string | null;
  fromLocationId: string | null; status: string | null; warehouseId: string;
}): Promise<void> {
  if (!p.toLocationId || p.toLocationId === p.fromLocationId || UNBLOCKABLE_MOVEMENTS.includes(p.type)) return;
  await enforceValidation(ctx, 'location.validate', {
    warehouseId: p.warehouseId, itemId: p.itemId, ownerId: p.ownerId, lotId: p.lotId, qty: p.qty,
    locationId: p.toLocationId, fromLocationId: p.fromLocationId, movementType: p.type, stockStatus: p.status,
  });
}

// ---------------------------------------------------------------------
// Validaciones de comandos (recibir, surtir, empacar, embarcar, ajustar)
// ---------------------------------------------------------------------

const str = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);

/** Arma los hechos de un comando a partir de su entrada (sirve para casi todos). */
export async function buildCommandFacts(db: Db, orgId: string, commandName: string, input: Record<string, unknown>): Promise<RuleFacts> {
  const f: RuleFacts = { commandName, input };
  const qty = asNumber(input.qty) ?? asNumber(input.delta) ?? asNumber(input.foundQty);
  f.qty = qty == null ? null : Math.abs(qty);
  const id = (v: unknown) => (typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v) ? v : null);
  const taskId = id(input.taskId);
  if (taskId) {
    const [t] = await db<{ warehouse_id: string; item_id: string | null; owner_id: string | null; lot_id: string | null; from_location_id: string | null; order_id: string | null }[]>`
      SELECT t.warehouse_id, t.item_id, t.owner_id, t.lot_id, t.from_location_id,
             (SELECT ol.order_id FROM wms.allocation a JOIN wms.order_line ol ON ol.id = a.order_line_id WHERE a.pick_task_id = t.id LIMIT 1) AS order_id
      FROM wms.task t WHERE t.id = ${taskId} AND t.org_id = ${orgId}`;
    if (t) {
      Object.assign(f, { taskId, warehouseId: t.warehouse_id, itemId: t.item_id, ownerId: t.owner_id, lotId: t.lot_id, locationId: t.from_location_id, orderId: t.order_id });
    }
  }
  const receiptId = id(input.receiptId);
  if (receiptId) {
    const [r] = await db<{ warehouse_id: string; owner_id: string }[]>`SELECT warehouse_id, owner_id FROM wms.receipt WHERE id = ${receiptId} AND org_id = ${orgId}`;
    if (r) { f.warehouseId ??= r.warehouse_id; f.ownerId ??= r.owner_id; }
  }
  const containerId = id(input.containerId);
  if (containerId) {
    const [c] = await db<{ warehouse_id: string; order_id: string }[]>`SELECT warehouse_id, order_id FROM wms.container WHERE id = ${containerId} AND org_id = ${orgId}`;
    if (c) { f.warehouseId ??= c.warehouse_id; f.orderId ??= c.order_id; }
  }
  const orderId = id(input.orderId) ?? (Array.isArray(input.orderIds) ? id(input.orderIds[0]) : null);
  if (orderId) f.orderId ??= orderId;
  const loadId = id(input.loadId);
  if (loadId) {
    const [l] = await db<{ warehouse_id: string }[]>`SELECT warehouse_id FROM wms.load WHERE id = ${loadId} AND org_id = ${orgId}`;
    if (l) f.warehouseId ??= l.warehouse_id;
  }
  if (f.orderId) {
    const [o] = await db<{ warehouse_id: string; owner_id: string }[]>`SELECT warehouse_id, owner_id FROM wms.outbound_order WHERE id = ${f.orderId} AND org_id = ${orgId}`;
    if (o) { f.warehouseId ??= o.warehouse_id; f.ownerId ??= o.owner_id; }
  }
  const whCode = str(input.warehouseCode);
  if (whCode && !f.warehouseId) {
    const [w] = await db<{ id: string }[]>`SELECT id FROM wms.warehouse WHERE org_id = ${orgId} AND code = ${whCode}`;
    f.warehouseId = w?.id ?? null;
  }
  const ownerCode = str(input.ownerCode);
  if (ownerCode && !f.ownerId) {
    const [o] = await db<{ id: string }[]>`SELECT id FROM wms.owner WHERE org_id = ${orgId} AND code = ${ownerCode}`;
    f.ownerId = o?.id ?? null;
  }
  const sku = str(input.sku);
  if (sku && !f.itemId) {
    // Con dueño conocido, el SKU de ese dueño; si no, el SKU si es único en la organización.
    const rows = await db<{ id: string; owner_id: string }[]>`
      SELECT id, owner_id FROM wms.item WHERE org_id = ${orgId} AND sku = ${sku}
        AND (${f.ownerId ?? null}::uuid IS NULL OR owner_id = ${f.ownerId ?? null}) LIMIT 2`;
    if (rows.length === 1) { f.itemId = rows[0]!.id; f.ownerId ??= rows[0]!.owner_id; }
  }
  const locCode = str(input.locationCode) ?? str(input.toLocationCode);
  if (locCode && f.warehouseId && !f.locationId) {
    const [l] = await db<{ id: string }[]>`SELECT id FROM wms.location WHERE warehouse_id = ${f.warehouseId} AND code = ${locCode}`;
    f.locationId = l?.id ?? null;
  }
  const lotCode = str(input.lotCode);
  if (lotCode && f.itemId) {
    const [lt] = await db<{ id: string }[]>`SELECT id FROM wms.lot WHERE item_id = ${f.itemId} AND lot_code = ${lotCode}`;
    if (lt) f.lotId = lt.id;
  }
  return f;
}

/** Punto *.validate: lo llaman las extensiones del registro antes de cada comando del proceso. */
export async function applyCommandRules(ctx: CommandContext, hook: HookName, input: unknown): Promise<void> {
  const rules = await loadRules(ctx.tx, ctx.orgId, hook);
  if (!rules.length) return;
  const facts = await buildCommandFacts(ctx.tx, ctx.orgId, ctx.commandName, (input ?? {}) as Record<string, unknown>);
  await enforceValidation(ctx, hook, facts);
}

// ---------------------------------------------------------------------
// Ubicaciones: preferir y excluir (acomodo y asignación)
// ---------------------------------------------------------------------

export interface CandidateInfo {
  id: string; code: string; zone: string; level: string | null; kind: string; role: string; aisle: string | null;
}

const inList = (list: string[] | undefined, v: string | null) => !!list?.length && v != null && list.some((x) => same(x, v));

/** ¿La ubicación cumple el selector? Basta con que cumpla uno de sus criterios. */
export function matchesSelector(sel: LocationSelector, c: CandidateInfo): boolean {
  // Los niveles se comparan como número cuando se puede: "1" y "01" son el mismo nivel.
  const level = !!sel.levels?.length && c.level != null && sel.levels.some((x) => compareLevels(x, c.level!) === 0);
  return inList(sel.zones, c.zone) || level || inList(sel.kinds, c.kind)
    || inList(sel.roles, c.role) || inList(sel.aisles, c.aisle) || inList(sel.codes, c.code);
}

async function locationInfo(db: Db, ids: string[]): Promise<Map<string, CandidateInfo>> {
  if (!ids.length) return new Map();
  const rows = await db<CandidateInfo[]>`
    SELECT l.id, l.code, z.code AS zone, l.level, l.kind, l.role, l.aisle
    FROM wms.location l JOIN wms.zone z ON z.id = l.zone_id WHERE l.id = ANY(${ids}::uuid[])`;
  return new Map(rows.map((r) => [r.id, r]));
}

/** Aplica excluir y preferir sobre una lista (orden estable: las preferidas primero, en orden de regla). */
function applySelectors<T>(rows: T[], info: (r: T) => CandidateInfo | undefined, exclude: LocationSelector[], prefer: LocationSelector[]): T[] {
  const kept = rows.filter((r) => {
    const c = info(r);
    return !c || !exclude.some((s) => matchesSelector(s, c));
  });
  if (!prefer.length) return kept;
  const rank = (r: T) => {
    const c = info(r);
    if (!c) return prefer.length;
    const i = prefer.findIndex((s) => matchesSelector(s, c));
    return i < 0 ? prefer.length : i;
  };
  return kept.map((r, i) => ({ r, i, k: rank(r) })).sort((a, b) => a.k - b.k || a.i - b.i).map((x) => x.r);
}

interface Effects {
  exclude: LocationSelector[]; prefer: LocationSelector[]; rotation: 'FIFO' | 'FEFO' | 'LIFO' | null; minDays: number | null;
  priority: number | null; role: string | null; zone: string | null; applied: LoadedRule[];
}

/**
 * Junta los efectos de las reglas de acomodo, asignación o tareas. Reglas en
 * prueba: solo se registran ("would_apply"). Si una regla falla: con on_error
 * ignore se registra y se sigue; con block, se detiene la operación.
 */
async function collectEffects(db: Db, orgId: string, hook: HookName, rules: LoadedRule[], facts: Facts, log: Omit<EventInput, 'rule' | 'hook' | 'outcome'>): Promise<Effects> {
  const fx: Effects = { exclude: [], prefer: [], rotation: null, minDays: null, priority: null, role: null, zone: null, applied: [] };
  const budget = await makeBudget(db, orgId);
  for (const rule of rules) {
    const res = await evaluateRule(db, orgId, rule, facts, budget);
    if (res.error) {
      await logEvent(db, orgId, { ...log, rule, hook, outcome: 'error', message: res.error, onceKey: `${rule.code}:error:${log.onceKey ?? ''}` });
      if (rule.onError === 'block' && rule.status === 'active') {
        throw new AppError('rule_error', t('La regla {code} no se pudo evaluar ({error}). Por seguridad se detuvo la operación; pide que la revisen.', { code: rule.code, error: res.error }), 409, { rule: rule.code, hook });
      }
      continue;
    }
    if (!res.matched) continue;
    if (rule.status === 'testing') {
      await logEvent(db, orgId, { ...log, rule, hook, outcome: 'would_apply', detail: { actions: res.actions }, onceKey: `${rule.code}:would:${log.onceKey ?? ''}` });
      continue;
    }
    fx.applied.push(rule);
    let stop = false;
    for (const a of res.actions) {
      if (a.action === 'allow') stop = true;
      else if (a.action === 'exclude_locations') fx.exclude.push(a.where);
      else if (a.action === 'prefer_locations') fx.prefer.push(a.where);
      // La primera regla (por prioridad) que fija algo, gana.
      else if (a.action === 'rotation') fx.rotation ??= a.value;
      else if (a.action === 'set_priority') fx.priority ??= a.value;
      else if (a.action === 'assign_role') fx.role ??= a.value;
      else if (a.action === 'assign_zone') fx.zone ??= a.value;
      // Días mínimos: el más exigente.
      else if (a.action === 'min_days_left') fx.minDays = Math.max(fx.minDays ?? 0, a.value);
    }
    await logEvent(db, orgId, { ...log, rule, hook, outcome: 'applied', onceKey: `${rule.code}:applied:${log.onceKey ?? ''}` });
    if (stop) break;
  }
  return fx;
}

/**
 * Punto putaway.suggest: reordena y filtra candidatas de acomodo. Además quita
 * las que una regla ACTIVA de location.validate bloquearía (para no sugerir
 * algo que después se rechaza). Nunca agrega candidatas.
 */
export async function rankPutawayCandidates<T extends { id: string }>(db: Db, orgId: string | null, p: {
  warehouseId: string; itemId: string; ownerId?: string | null; lotId: string | null; qty: number; status?: string;
}, rows: T[]): Promise<T[]> {
  if (!rows.length) return rows;
  const org = orgId ?? (await orgIdOf(db));
  if (!org) return rows;
  const putawayRules = await loadRules(db, org, 'putaway.suggest');
  const blockRules = (await loadRules(db, org, 'location.validate')).filter((r) => r.status === 'active');
  if (!putawayRules.length && !blockRules.length) return rows;
  let out = rows;
  if (putawayRules.length) {
    const facts = new Facts(db, org, { warehouseId: p.warehouseId, itemId: p.itemId, ownerId: p.ownerId ?? null, lotId: p.lotId, qty: p.qty, stockStatus: p.status ?? null });
    const fx = await collectEffects(db, org, 'putaway.suggest', putawayRules, facts, { onceKey: `put:${p.itemId}` });
    if (fx.exclude.length || fx.prefer.length) {
      const info = await locationInfo(db, out.map((r) => r.id));
      out = applySelectors(out, (r) => info.get(r.id), fx.exclude, fx.prefer);
    }
  }
  if (blockRules.length) {
    const kept: T[] = [];
    for (const [i, r] of out.entries()) {
      if (i >= MAX_PUTAWAY_PROBES) { kept.push(...out.slice(i)); break; }
      const facts = new Facts(db, org, {
        warehouseId: p.warehouseId, itemId: p.itemId, ownerId: p.ownerId ?? null, lotId: p.lotId, qty: p.qty,
        locationId: r.id, movementType: 'putaway', stockStatus: p.status ?? 'available',
      });
      const v = await evaluateValidation(db, org, 'location.validate', facts, { rules: blockRules });
      if (v.outcome !== 'block') kept.push(r);
    }
    out = kept;
  }
  return out;
}

/** Candidata de asignación (la forma que usa allocateOrder). */
export interface AllocationCandidate { id: string; location_id: string; lot_id: string | null; role: string }

/**
 * Punto allocation.order: cambia el orden de lo que se asigna a una línea de
 * pedido (rotación, días mínimos, preferir/excluir). Nunca agrega inventario:
 * solo quita o reordena lo que el núcleo ya consideró asignable.
 */
export async function applyAllocationRules<T extends AllocationCandidate>(ctx: CommandContext, p: {
  orderId: string; warehouseId: string; ownerId: string; itemId: string; qty: number;
}, rows: T[]): Promise<T[]> {
  const rules = await loadRules(ctx.tx, ctx.orgId, 'allocation.order');
  if (!rules.length || !rows.length) return rows;
  const facts = new Facts(ctx.tx, ctx.orgId, { orderId: p.orderId, warehouseId: p.warehouseId, ownerId: p.ownerId, itemId: p.itemId, qty: p.qty });
  const fx = await collectEffects(ctx.tx, ctx.orgId, 'allocation.order', rules, facts, {
    commandName: ctx.commandName, commandLogId: ctx.commandLogId, actorId: ctx.actor.id, onceKey: `alloc:${p.orderId}`,
  });
  if (!fx.exclude.length && !fx.prefer.length && !fx.rotation && fx.minDays == null) return rows;
  const meta = await ctx.tx<{ id: string; days_left: number | null; expiry: string | null; received: string; pick_sequence: number; code: string }[]>`
    SELECT b.id, (lot.expiry_date - current_date)::int AS days_left, lot.expiry_date::text AS expiry,
           coalesce(lot.created_at, b.updated_at)::text AS received, l.pick_sequence, l.code
    FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id LEFT JOIN wms.lot lot ON lot.id = b.lot_id
    WHERE b.id = ANY(${rows.map((r) => r.id)}::uuid[])`;
  const byId = new Map(meta.map((m) => [m.id, m]));
  let out = rows;
  if (fx.minDays != null) {
    const min = fx.minDays;
    out = out.filter((r) => { const d = byId.get(r.id)?.days_left; return d == null || d >= min; });
  }
  if (fx.rotation) {
    const rot = fx.rotation;
    const key = (r: T) => {
      const m = byId.get(r.id);
      if (rot === 'FEFO') return m?.expiry ?? '9999-12-31';
      return m?.received ?? '';
    };
    out = [...out].sort((a, b) => {
      // Igual que el núcleo: primero ubicaciones de surtido, luego la rotación, luego el recorrido.
      const role = Number(b.role === 'pick') - Number(a.role === 'pick');
      if (role) return role;
      const ka = key(a), kb = key(b);
      const c = ka < kb ? -1 : ka > kb ? 1 : 0;
      if (c) return rot === 'LIFO' ? -c : c;
      const ma = byId.get(a.id), mb = byId.get(b.id);
      return (ma?.pick_sequence ?? 0) - (mb?.pick_sequence ?? 0) || (ma?.code ?? '').localeCompare(mb?.code ?? '');
    });
  }
  if (fx.exclude.length || fx.prefer.length) {
    const info = await locationInfo(ctx.tx, out.map((r) => r.location_id));
    out = applySelectors(out, (r) => info.get(r.location_id), fx.exclude, fx.prefer);
  }
  return out;
}

// ---------------------------------------------------------------------
// Tareas
// ---------------------------------------------------------------------

/**
 * Punto task.assign: lo llama el bus al terminar cada comando, para las
 * tareas que ese comando creó (creadas en esta transacción). Cambia la
 * prioridad o reserva la tarea para un rol o una zona de trabajo
 * (payload.requiredRole / payload.workZone, que respeta task.next).
 */
export async function applyTaskAssignRules(ctx: CommandContext): Promise<void> {
  const rules = await loadRules(ctx.tx, ctx.orgId, 'task.assign');
  if (!rules.length) return;
  const tasks = await ctx.tx<{ id: string; warehouse_id: string; item_id: string | null; owner_id: string | null; lot_id: string | null;
    from_location_id: string | null; to_location_id: string | null; qty: number | null; order_id: string | null }[]>`
    SELECT t.id, t.warehouse_id, t.item_id, t.owner_id, t.lot_id, t.from_location_id, t.to_location_id, t.qty::float AS qty,
           (SELECT ol.order_id FROM wms.allocation a JOIN wms.order_line ol ON ol.id = a.order_line_id WHERE a.pick_task_id = t.id LIMIT 1) AS order_id
    FROM wms.task t
    WHERE t.org_id = ${ctx.orgId} AND t.created_at = now() AND t.status = 'open' AND NOT (t.payload ? 'ruleAssigned')
    LIMIT 2000`;
  for (const t of tasks) {
    const facts = new Facts(ctx.tx, ctx.orgId, {
      taskId: t.id, warehouseId: t.warehouse_id, itemId: t.item_id, ownerId: t.owner_id, lotId: t.lot_id,
      locationId: t.from_location_id ?? t.to_location_id, qty: t.qty, orderId: t.order_id,
    });
    const fx = await collectEffects(ctx.tx, ctx.orgId, 'task.assign', rules, facts, {
      commandName: ctx.commandName, commandLogId: ctx.commandLogId, actorId: ctx.actor.id, onceKey: `task:${t.id}`,
    });
    const patch: Record<string, unknown> = { ruleAssigned: fx.applied.map((r) => r.code) };
    if (fx.role) patch.requiredRole = fx.role;
    if (fx.zone) patch.workZone = fx.zone;
    await ctx.tx`UPDATE wms.task SET priority = coalesce(${fx.priority}::int, priority), payload = payload || ${ctx.tx.json(patch as never)}
                 WHERE id = ${t.id}`;
  }
}

/** Evalúa solo los efectos (para la simulación de tareas, acomodo o asignación con un caso). */
export async function previewEffects(db: Db, orgId: string, hook: HookName, rule: LoadedRule, facts: Facts) {
  const budget = await makeBudget(db, orgId);
  return evaluateRule(db, orgId, rule, facts, budget);
}

/**
 * Limpia los datos extra que manda la pantalla para una regla (require_field):
 * máximo 20 datos, nombres simples y valores cortos de texto, número o sí/no.
 */
export function sanitizeRuleData(raw: unknown): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, 20)) {
    if (!fieldDef(`data.${k}`)) continue;
    if (typeof v === 'string') out[k] = v.slice(0, 200);
    else if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    else if (typeof v === 'boolean') out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}
