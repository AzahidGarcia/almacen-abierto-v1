// Diseñador de flujos de la pistola: formato, validación, diagrama y ensayo.
//
// Todo aquí es lógica pura (sin base de datos): recibe la definición que
// armó la persona en la pantalla "Diseñador de flujos" y lo que hace falta
// saber del sistema (comandos registrados, reglas propias, otros flujos) y
// regresa los problemas, el diagrama y el costo en pantallas. Los comandos
// flow.* (modules/flows.ts) guardan y publican; la pistola corre lo publicado
// con el mismo motor (rf-engine.ts), así que lo que se dibuja es lo que corre.
//
// Formato de una definición (lo que se guarda en wms.design_version):
//   {
//     title, icon, command,          // nombre en la pistola, ícono y comando que llama al final
//     steps: [ ...pasos ],           // igual que un paso de ui.ts (field, label, input, optional, showIf…)
//     done?,                         // mensaje al terminar ({campo}, [opcional])
//     requireScan?,                  // obliga a escanear (no teclear)
//     reglas?: ['CODIGO', …],        // reglas propias que este flujo declara usar
//     escaneosQuitados?: [{ field, motivo }], // escaneos físicos que se quitaron a propósito
//     oculto?,                       // no aparece en la pistola
//     basadoEn?,                     // flujos nuevos (x_…): de qué flujo de fábrica toman tarea y paso previo
//   }
// Lo que NO se diseña (viene del flujo de fábrica): de dónde salen las tareas,
// el paso previo (abrir recibo, abrir carga) y si las líneas se juntan (conteo).
import { z, type ZodType } from 'zod';
import { BASE_FLOWS, RF_SPEED_DEFAULT, type RfFlow, type RfStep } from './ui.js';
import {
  autoAnswer, isVisible, speedFor, walk, SPEED_DEFAULT, type EngineStep, type LineState, type RfSpeed, type WalkCost,
} from './rf-engine.js';
import { RF_CASES } from '../docs/rf-pasos.js';
import { m, minuscula, t } from '../idiomas/index.js';

// ---------------------------------------------------------------------
// Formato
// ---------------------------------------------------------------------

/** Flujos nuevos: x_ y letras minúsculas, números o guion bajo. */
export const CUSTOM_FLOW_ID = /^x_[a-z0-9_]{2,40}$/;

const fieldName = z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,63}$/, m('El campo debe ser un nombre del comando (letras y números).'));
const taskField = z.enum(['from_location', 'to_location', 'sku', 'qty', 'lot_code', 'description', 'container_code']);

export const stepSchema = z.object({
  field: fieldName,
  label: z.string().trim().min(1).max(80),
  input: z.enum(['scan', 'number', 'text', 'date', 'choice']),
  optional: z.boolean().optional(),
  options: z.array(z.string().min(1).max(40)).max(20).optional(),
  optionLabels: z.record(z.string(), z.string().max(40)).optional(),
  expect: taskField.optional(),
  prefill: taskField.optional(),
  default: z.union([z.string().max(100), z.number()]).optional(),
  hidden: z.boolean().optional(),
  confirmTwice: z.boolean().optional(),
  showIf: z.string().max(80).optional(),
  extra: z.boolean().optional(),
  confirm: z.boolean().optional(),
  fill: z.enum(['item.expectedQty', 'item.lotCode', 'item.expiryDate']).optional(),
  validation: z.object({
    pattern: z.string().max(120).optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    maxLength: z.number().int().min(1).max(500).optional(),
    message: z.string().max(120).optional(),
  }).strict().optional(),
}).strict();

export const definitionSchema = z.object({
  title: z.string().trim().min(1).max(40),
  icon: z.string().max(8).default('📋'),
  command: z.string().min(3).max(80),
  steps: z.array(stepSchema).min(1).max(30),
  done: z.string().max(160).optional(),
  requireScan: z.boolean().optional(),
  reglas: z.array(z.string().max(60)).max(20).optional(),
  escaneosQuitados: z.array(z.object({ field: fieldName, motivo: z.string().trim().min(10).max(300) }).strict()).max(10).optional(),
  oculto: z.boolean().optional(),
  basadoEn: z.string().max(60).optional(),
}).strict();
export type FlowDefinition = z.infer<typeof definitionSchema>;

/** Un problema encontrado. "error" impide guardar o publicar; "aviso" hay que confirmarlo al publicar. */
export interface FlowProblem {
  nivel: 'error' | 'aviso';
  /** Tipo de problema (fijo, para pruebas y para el chatbot). */
  codigo: string;
  mensaje: string;
  /** Campo del paso señalado en el diagrama, si aplica. */
  paso?: string;
  /** Posición del paso (0 = primero). */
  indice?: number;
}

// ---------------------------------------------------------------------
// Lo que la validación necesita saber del sistema (lo arma modules/flows.ts)
// ---------------------------------------------------------------------

export interface CommandInfo {
  name: string;
  description: string;
  permission: string;
  destructive: boolean;
  /** true si el comando puede pedir aprobación de otra persona. */
  approval: boolean;
  /** JSON Schema de la entrada (registry.describe()). */
  json: JsonSchema;
  /** Esquema zod de la entrada, para probar tipos y valores tal como los revisa el comando. */
  zod?: ZodType;
}

export interface JsonSchema {
  type?: string | string[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  enum?: unknown[];
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  maxLength?: number;
  minLength?: number;
  pattern?: string;
  format?: string;
}

export interface RuleInfo { code: string; name: string; hook: string; status: string }

export interface ValidationContext {
  command: (name: string) => CommandInfo | undefined;
  /** Reglas propias de la organización. */
  rules: RuleInfo[];
  /** Comandos a los que se engancha cada punto de validación (PROCESS_COMMANDS de reglas propias). */
  processCommands: Record<string, string[]>;
  /** Hay una variante guardada en Personalizar (ui.rf_variants) para este flujo en el mismo nivel. */
  hasVariant?: boolean;
  /** Título de los demás flujos que ve la pistola en el mismo almacén. */
  otherFlows?: { id: string; title: string; command: string }[];
  /** Versión sobre la que se empezó a editar y la última que existe (para avisar si alguien guardó otra). */
  baseVersion?: number | null;
  latestVersion?: number | null;
  /** Almacenes que tienen su propio diseño de este flujo (al publicar para toda la organización). */
  warehousesWithOwn?: string[];
}

/** Comandos que no se llaman desde la pistola: administración, seguridad y el propio diseñador. */
export const NOT_FROM_RF = ['flow.', 'macro.', 'command_text.', 'setting.', 'role.', 'user.', 'apikey.', 'environment.', 'org.',
  'rule.', 'device.', 'integration.', 'import.', 'mapping.', 'me.', 'audit.', 'view_pref.', 'custom_field.'];

/** Comandos que mueven inventario a una ubicación (donde aplica el punto location.validate). */
const MOVING_COMMANDS = new Set([
  'receipt.receive_line', 'receipt.receive_lpn', 'putaway.confirm', 'putaway.confirm_lpn', 'pick.confirm', 'pick.from_alternate',
  'pick.substitute', 'pick.undo', 'replenish.confirm', 'inventory.move', 'inventory.transfer_receive', 'lpn.build', 'lpn.move',
  'rma.receive_line', 'rma.inspect', 'kit.stage', 'kit.build', 'return.receive',
]);

/** Botones de excepción que la pistola muestra según el tipo de tarea (los dibuja apps/web/src/rf/RfRunner.tsx). */
export const RF_EXCEPTION_BUTTONS: Record<string, { label: string; command: string }[]> = {
  pick: [{ label: m('Reportar faltante'), command: 'pick.short' }],
  putaway: [{ label: m('Ubicación llena'), command: 'putaway.report_full' }, { label: m('Dejar a medias'), command: 'putaway.pause' }],
  replenish: [{ label: m('Origen sin saldo'), command: 'replenish.short' }],
};

/** Datos del artículo escaneado que una condición puede leer (view.rf_scan). */
const ITEM_FLAGS = ['lot', 'expiry', 'serial', 'catchWeight', 'temperature'];
/** Datos de la tarea que una condición puede leer. */
const TASK_FIELDS = ['sku', 'qty', 'from_location', 'to_location', 'lot_code', 'container_code', 'description', 'catch_weight'];

// ---------------------------------------------------------------------
// De la definición al flujo que corre la pistola
// ---------------------------------------------------------------------

/** Flujo de fábrica del que sale la estructura (tarea, paso previo, líneas). */
export function baseFor(flowId: string, def?: Pick<FlowDefinition, 'basadoEn'>): RfFlow | undefined {
  return BASE_FLOWS.find((f) => f.id === flowId) ?? (def?.basadoEn ? BASE_FLOWS.find((f) => f.id === def.basadoEn) : undefined);
}

/** Definición editable a partir de un flujo que ya corre (para empezar a diseñar). */
export function definitionOf(flow: RfFlow): FlowDefinition {
  return {
    title: flow.title, icon: flow.icon, command: flow.command, steps: flow.steps.map((s) => ({ ...s })) as FlowDefinition['steps'],
    done: flow.done, requireScan: flow.requireScan,
  };
}

/**
 * Arma el flujo que corre la pistola: la estructura del flujo de fábrica con
 * los pasos, textos y comando de la definición. El permiso es el del comando.
 */
export function toRfFlow(flowId: string, def: FlowDefinition, permission?: string): RfFlow {
  const base = baseFor(flowId, def);
  return {
    id: flowId,
    title: def.title,
    icon: def.icon ?? base?.icon ?? '📋',
    command: def.command,
    permission: permission ?? (def.command === base?.command ? base.permission : def.command),
    taskKind: base?.taskKind,
    taskSource: base?.taskSource,
    setup: base?.setup,
    linesField: base?.linesField,
    repeat: base?.repeat,
    requireScan: def.requireScan ?? base?.requireScan,
    done: def.done ?? (def.command === base?.command ? base?.done : undefined),
    steps: def.steps as RfStep[],
  };
}

// ---------------------------------------------------------------------
// Campos del comando
// ---------------------------------------------------------------------

/** Quita envolturas de zod (opcional, por defecto, preprocesar) hasta llegar al objeto. */
function unwrap(schema: unknown): any {
  let s: any = schema;
  for (let i = 0; i < 6 && s; i++) {
    if (s.shape) return s;
    const def = s._zod?.def ?? s.def;
    if (!def) return s;
    s = def.innerType ?? def.in ?? def.schema ?? def.element ?? null;
  }
  return s;
}

/** Esquema zod de un campo (o de un campo de cada línea, en conteos). */
export function zodField(cmd: CommandInfo, field: string, linesField?: string): ZodType | undefined {
  let obj = unwrap(cmd.zod);
  if (linesField) {
    const arr = obj?.shape?.[linesField];
    const def = arr?._zod?.def ?? arr?.def;
    obj = unwrap(def?.element ?? def?.innerType);
    if (obj && !obj.shape) obj = unwrap((obj._zod?.def ?? obj.def)?.element);
  }
  return obj?.shape?.[field] as ZodType | undefined;
}

/** Propiedades y obligatorios de la entrada que llenan los pasos (en conteos, las de cada línea). */
function stepFields(cmd: CommandInfo, linesField?: string): { props: Record<string, JsonSchema>; required: string[] } {
  if (linesField) {
    const items = cmd.json.properties?.[linesField]?.items;
    return { props: items?.properties ?? {}, required: items?.required ?? [] };
  }
  return { props: cmd.json.properties ?? {}, required: cmd.json.required ?? [] };
}

/** Valor de ejemplo según el tipo de paso, para probar si el comando lo acepta. */
function sampleFor(step: Pick<RfStep, 'input' | 'options'>): unknown {
  if (step.input === 'number') return 12;
  if (step.input === 'date') return '2027-01-31';
  if (step.input === 'choice') return step.options?.[0] ?? 'x';
  return 'ABC-123';
}

/** Valor tal como lo manda la pistola (RfRunner.finish: los números se convierten). */
function asSent(step: Pick<RfStep, 'input'>, v: string | number): unknown {
  return step.input === 'number' ? Number(v) : v;
}

/** ¿El comando rechaza el valor por su tipo o formato? Regresa el motivo o null. */
export function typeProblem(schema: ZodType | undefined, json: JsonSchema | undefined, value: unknown): string | null {
  if (schema) {
    const r = schema.safeParse(value);
    if (r.success) return null;
    const issue = r.error.issues[0];
    if (!issue) return null;
    // Largo mínimo, rango y similares no son de tipo: dependen del valor que capture la persona.
    if (issue.code === 'invalid_type' || issue.code === 'invalid_format' || issue.code === 'invalid_value') return issue.message;
    return null;
  }
  if (!json?.type) return null;
  const types = Array.isArray(json.type) ? json.type : [json.type];
  const row = typeof value === 'number' ? ['number', 'integer'] : typeof value === 'boolean' ? ['boolean'] : ['string'];
  return types.some((x) => row.includes(x)) ? null : t('el comando espera {types}', { types: types.join(' o ') });
}

/** ¿El comando acepta este valor concreto (por ejemplo un valor por defecto)? Regresa el motivo o null. */
export function valueProblem(schema: ZodType | undefined, value: unknown): string | null {
  if (!schema) return null;
  const r = schema.safeParse(value);
  return r.success ? null : (r.error.issues[0]?.message ?? t('valor no válido'));
}

// ---------------------------------------------------------------------
// Condiciones (showIf) en palabras y cuándo pueden cumplirse
// ---------------------------------------------------------------------

const ITEM_TEXT: Record<string, string> = {
  lot: m('el artículo maneja lote'), expiry: m('el artículo maneja caducidad'), serial: m('el artículo maneja serie'),
  catchWeight: m('el artículo es de peso variable'), temperature: m('el artículo pide temperatura'),
};

/** La condición de un paso, en español. */
export function describeCondition(cond: string): string {
  if (cond.startsWith('item.')) return ITEM_TEXT[cond.slice(5)] ? t(ITEM_TEXT[cond.slice(5)]!) : t('el artículo tiene {cond}', { cond: cond.slice(5) });
  if (cond.startsWith('task.')) return t('la tarea trae {cond}', { cond: cond.slice(5).replace(/_/g, ' ') });
  if (cond.startsWith('changed:')) return t('{cond} no es lo que pedía la tarea', { cond: cond.slice(8) });
  if (cond.startsWith('!')) return t('{cond} quedó vacío', { cond: cond.slice(1) });
  const gt = /^(\w+)>0$/.exec(cond);
  if (gt) return t('{gt} es mayor que cero', { gt: gt[1] });
  const eq = /^(\w+)=(.+)$/.exec(cond);
  if (eq) return t('{eq} es {split}', { eq: eq[1], split: eq[2]!.split('|').join(` ${t('o')} `) });
  return t('{cond} tiene valor', { cond });
}

/**
 * ¿La condición puede cumplirse y puede no cumplirse en ese punto del flujo?
 * `before` son los pasos anteriores (ya capturados). Regresa null si la
 * condición está mal escrita o usa algo que no existe.
 */
function conditionRange(cond: string, before: RfStep[], hasTask: boolean, allFields: Set<string>):
  { canTrue: boolean; canFalse: boolean; note?: string } | null {
  const prev = (f: string) => before.find((s) => s.field === f);
  if (cond.startsWith('item.')) return ITEM_FLAGS.includes(cond.slice(5)) ? { canTrue: true, canFalse: true } : null;
  if (cond.startsWith('task.')) {
    if (!TASK_FIELDS.includes(cond.slice(5))) return null;
    // Sin tarea el motor muestra el paso siempre (en la duda se pregunta).
    return hasTask ? { canTrue: true, canFalse: true } : { canTrue: true, canFalse: false, note: t('este flujo no trabaja con tareas: la condición no hace nada y el paso siempre se muestra') };
  }
  const own = /^(?:changed:(\w+)|!(\w+)|(\w+)>0|(\w+)=.+|(\w+))$/.exec(cond);
  if (!own) return null;
  const [, changed, not, gt, eq, plain] = own;
  const f = (changed ?? not ?? gt ?? eq ?? plain)!;
  if (!allFields.has(f)) return null;
  const p = prev(f);
  if (changed) {
    if (!p?.expect) return { canTrue: true, canFalse: false, note: t('{f} no se compara con la tarea: el paso siempre se muestra', { f }) };
    return { canTrue: true, canFalse: true };
  }
  if (not) {
    if (!p) return { canTrue: true, canFalse: false, note: t('{f} todavía no se captura en ese punto: el paso siempre se muestra', { f }) };
    // Un paso obligatorio anterior nunca queda vacío: la condición nunca se cumple.
    return p.optional ? { canTrue: true, canFalse: true } : { canTrue: false, canFalse: true };
  }
  // Las demás formas leen un valor ya capturado: si todavía no se captura, nunca se cumplen.
  if (!p) return { canTrue: false, canFalse: true };
  return { canTrue: true, canFalse: !(plain && !p.optional) };
}

// ---------------------------------------------------------------------
// Diagrama: nodos y aristas a partir del flujo y del motor
// ---------------------------------------------------------------------

export interface GraphNode {
  id: string;
  kind: 'inicio' | 'tarea' | 'previo' | 'decision' | 'paso' | 'comando' | 'fin' | 'salida' | 'excepcion';
  label: string;
  /** Campo del paso, para señalarlo en la pantalla. */
  field?: string;
  /** Notas cortas del paso (opcional, se contesta solo, Más datos…). */
  notes?: string[];
}
export interface GraphEdge { from: string; to: string; label?: string; kind: 'normal' | 'excepcion' | 'repite' }
export interface FlowGraph { nodes: GraphNode[]; edges: GraphEdge[] }

/** Estado de una línea para preguntar al motor (rf-engine.ts) cómo se comporta un paso. */
function probe(speed: RfSpeed, over: Partial<LineState> = {}): LineState {
  return { values: {}, task: null, item: null, extras: false, speed, ...over };
}

/** Notas de un paso, preguntándole al motor (rf-engine.ts) con estados de ejemplo. */
function stepNotes(step: RfStep, steps: EngineStep[], speed: RfSpeed, hasTask: boolean): string[] {
  const notes: string[] = [];
  if (step.hidden) notes.push(t('oculto: se usa {value}', { value: step.default ?? t('el valor de la tarea') }));
  if (step.optional) notes.push(t('se puede saltar'));
  if (!isVisible(step, probe(speed), steps) && isVisible(step, probe(speed, { extras: true }), steps) && !step.showIf) notes.push(t('detrás de "Más datos"'));
  if (hasTask && step.prefill) {
    const one = autoAnswer(step, probe(speed, { task: { [step.prefill]: 1 } }));
    const many = autoAnswer(step, probe(speed, { task: { [step.prefill]: 6 } }));
    if (many !== undefined) notes.push(t('se acepta lo de la tarea sin preguntar'));
    else if (one !== undefined) notes.push(t('si la tarea pide 1, no se pregunta'));
  }
  if (step.input === 'choice' && step.options?.length === 1 && autoAnswer(step, probe(speed)) !== undefined) notes.push(t('una sola opción: se contesta sola'));
  if (step.confirmTwice) notes.push(t('se captura dos veces'));
  if (step.fill) notes.push(t('sugiere el dato del artículo'));
  if (step.default !== undefined && !step.hidden) notes.push(t('sugerido: {value}', { value: step.default }));
  if (step.validation) notes.push(t('con validación'));
  return notes;
}

const INPUT_VERB: Record<string, string> = { scan: m('Escanear'), number: m('Capturar número'), text: m('Escribir'), date: m('Capturar fecha'), choice: m('Elegir') };

/**
 * Diagrama del flujo: el camino normal de arriba a abajo y las excepciones a
 * un lado. Las decisiones salen de las condiciones de cada paso tal como las
 * evalúa el motor de la pistola.
 */
export function buildGraph(flow: RfFlow, speed: RfSpeed = speedFor(RF_SPEED_DEFAULT, flow.id)): FlowGraph {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const hasTask = !!flow.taskKind;
  const allFields = new Set(flow.steps.map((s) => s.field));
  nodes.push({ id: 'inicio', kind: 'inicio', label: t('Toca {title}', { title: flow.title }) });
  // "Puntas sueltas": de dónde llega el camino al siguiente nodo (con su etiqueta).
  let tails: { from: string; label?: string }[] = [{ from: 'inicio' }];
  const connect = (to: string) => {
    for (const t of tails) edges.push({ from: t.from, to, label: t.label, kind: 'normal' });
    tails = [{ from: to }];
  };

  if (flow.setup) {
    flow.setup.steps.forEach((s, i) => {
      const id = `previo${i}`;
      nodes.push({ id, kind: 'previo', label: `${t(s.label)}${s.optional ? ` ${t('(se puede saltar)')}` : ''}`, field: s.field });
      connect(id);
    });
    nodes.push({ id: 'previo_cmd', kind: 'comando', label: t('Abre con {command} (una vez)', { command: flow.setup.command }) });
    connect('previo_cmd');
  }
  if (hasTask) {
    nodes.push({ id: 'tarea', kind: 'tarea', label: t('Toma la tarea de la lista (o llega sola al terminar la anterior)') });
    connect('tarea');
  }
  const firstStepId = `p0`;
  flow.steps.forEach((s, i) => {
    const id = `p${i}`;
    const before = flow.steps.slice(0, i);
    const node: GraphNode = { id, kind: 'paso', label: `${t(INPUT_VERB[s.input] ?? s.input)}: ${t(s.label)}`, field: s.field, notes: stepNotes(s, flow.steps, speed, hasTask) };
    // Condición del paso: decisión con "sí" (se muestra) y "no" (se salta).
    if (s.showIf) {
      const range = conditionRange(s.showIf, before, hasTask, allFields) ?? { canTrue: false, canFalse: true };
      const dec = `d${i}`;
      nodes.push({ id: dec, kind: 'decision', label: `¿${describeCondition(s.showIf)}?`, field: s.field });
      connect(dec);
      nodes.push(node);
      tails = [];
      if (range.canTrue) {
        edges.push({ from: dec, to: id, label: t('sí'), kind: 'normal' });
        tails.push({ from: id });
      }
      if (range.canFalse) tails.push({ from: dec, label: 'no' });
    } else if (s.extra && !isVisible(s, probe(speed), flow.steps)) {
      const dec = `d${i}`;
      nodes.push({ id: dec, kind: 'decision', label: t('¿Tocó "Más datos"?'), field: s.field });
      connect(dec);
      nodes.push(node);
      edges.push({ from: dec, to: id, label: t('sí'), kind: 'normal' });
      tails = [{ from: id }, { from: dec, label: 'no' }];
    } else {
      nodes.push(node);
      connect(id);
    }
    // Escaneo que se compara con la tarea: si no coincide, aviso y se vuelve a escanear.
    if (s.input === 'scan' && s.expect && hasTask) edges.push({ from: id, to: id, label: t('no coincide: aviso y vuelve a escanear'), kind: 'excepcion' });
  });
  nodes.push({ id: 'comando', kind: 'comando', label: flow.linesField ? t('Terminar: manda {command} con todas las líneas', { command: flow.command }) : t('Manda {command}', { command: flow.command }) });
  if (flow.linesField) {
    // Conteo: cada línea vuelve al primer paso hasta tocar "Terminar".
    for (const row of tails) edges.push({ from: row.from, to: firstStepId, label: row.label ? t('{label} · otra línea', { label: row.label }) : t('otra línea'), kind: 'repite' });
    tails = tails.map((row) => ({ from: row.from, label: t('Terminar') }));
  }
  connect('comando');
  const last = flow.steps.length ? `p${flow.steps.length - 1}` : 'comando';
  edges.push({ from: 'comando', to: last, label: t('el servidor rechaza: aviso rojo y corrige'), kind: 'excepcion' });
  // En el mensaje, {campo} se muestra como «campo» y los corchetes de lo opcional se quitan.
  const doneText = (flow.done ? t(flow.done) : undefined)?.replace(/\{([^}]+)\}/g, (_, n: string) => `«${n.split('|').join(` ${t('o')} `)}»`).replace(/[[\]]/g, '');
  nodes.push({ id: 'fin', kind: 'fin', label: doneText ? t('Aviso verde: {doneText}', { doneText }) : t('Aviso verde: Hecho.') });
  connect('fin');
  if (flow.repeat) edges.push({ from: 'fin', to: firstStepId, label: t('siguiente'), kind: 'repite' });
  if (hasTask) edges.push({ from: 'fin', to: 'tarea', label: t('siguiente tarea'), kind: 'repite' });
  nodes.push({ id: 'salida', kind: 'salida', label: t('Salir al menú') });
  edges.push({ from: 'fin', to: 'salida', kind: 'normal' });
  // Botones de excepción de la tarea (faltante, ubicación llena…).
  for (const [i, b] of (RF_EXCEPTION_BUTTONS[flow.taskKind ?? ''] ?? []).entries()) {
    const id = `x${i}`;
    nodes.push({ id, kind: 'excepcion', label: `${t(b.label)} (${b.command})` });
    if (flow.steps.length) edges.push({ from: firstStepId, to: id, label: t('botón'), kind: 'excepcion' });
    edges.push({ from: id, to: 'salida', kind: 'excepcion' });
  }
  return { nodes, edges };
}

/** Texto seguro para una etiqueta de Mermaid (sin comillas ni símbolos que la rompan). */
function mermaidText(s: string): string {
  return s.replace(/"/g, "'").replace(/[<>{}[\]|#;]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Diagrama en Mermaid (lo usan los manuales, la referencia y la pantalla). */
export function toMermaid(g: FlowGraph): string {
  const shape = (n: GraphNode) => {
    const text = mermaidText(n.notes?.length ? `${n.label} · ${n.notes.join(' · ')}` : n.label);
    if (n.kind === 'inicio' || n.kind === 'salida') return `(["${text}"])`;
    if (n.kind === 'decision') return `{"${text}"}`;
    if (n.kind === 'comando') return `[["${text}"]]`;
    if (n.kind === 'fin') return `(["${text}"])`;
    if (n.kind === 'excepcion') return `>"${text}"]`;
    return `["${text}"]`;
  };
  const lines = ['flowchart TD'];
  for (const n of g.nodes) lines.push(`  ${n.id}${shape(n)}`);
  for (const e of g.edges) {
    const arrow = e.kind === 'normal' ? '-->' : '-.->';
    lines.push(`  ${e.from} ${arrow}${e.label ? `|"${mermaidText(e.label)}"|` : ''} ${e.to}`);
  }
  return lines.join('\n');
}

/** Nodos que no se alcanzan desde el inicio y nodos desde donde no se llega a terminar. */
export function graphReach(g: FlowGraph): { unreachable: string[]; noExit: string[] } {
  const out = new Map<string, string[]>();
  const inn = new Map<string, string[]>();
  for (const e of g.edges) {
    out.set(e.from, [...(out.get(e.from) ?? []), e.to]);
    inn.set(e.to, [...(inn.get(e.to) ?? []), e.from]);
  }
  const bfs = (start: string[], next: Map<string, string[]>) => {
    const seen = new Set(start);
    const queue = [...start];
    while (queue.length) for (const n of next.get(queue.shift()!) ?? []) if (!seen.has(n)) { seen.add(n); queue.push(n); }
    return seen;
  };
  const fromStart = bfs(['inicio'], out);
  const toEnd = bfs(g.nodes.filter((n) => n.kind === 'salida').map((n) => n.id), inn);
  return {
    unreachable: g.nodes.filter((n) => !fromStart.has(n.id)).map((n) => n.id),
    noExit: g.nodes.filter((n) => fromStart.has(n.id) && !toEnd.has(n.id)).map((n) => n.id),
  };
}

// ---------------------------------------------------------------------
// Validación
// ---------------------------------------------------------------------

export interface StepCost { caso: string; antes: WalkCost; ahora: WalkCost }

export interface FlowValidation {
  ok: boolean;
  problemas: FlowProblem[];
  /** El flujo como lo correría la pistola (solo si la definición se pudo leer). */
  flujo: RfFlow | null;
  grafo: FlowGraph | null;
  mermaid: string | null;
  /** Pantallas, escaneos y teclazos de cada caso medido, contra el flujo de fábrica. */
  pasos: StepCost[];
}

/**
 * Revisa una definición antes de guardarla o publicarla. Cada problema dice
 * qué paso es, para señalarlo en el diagrama.
 */
export function validateFlow(flowId: string, raw: unknown, vctx: ValidationContext): FlowValidation {
  const problems: FlowProblem[] = [];
  const err = (codigo: string, mensaje: string, paso?: string, indice?: number) => problems.push({ nivel: 'error', codigo, mensaje, paso, indice });
  const warn = (codigo: string, mensaje: string, paso?: string, indice?: number) => problems.push({ nivel: 'aviso', codigo, mensaje, paso, indice });
  const done = (flujo: RfFlow | null = null, grafo: FlowGraph | null = null, pasos: StepCost[] = []): FlowValidation => ({
    ok: !problems.some((p) => p.nivel === 'error'), problemas: problems, flujo, grafo, mermaid: grafo ? toMermaid(grafo) : null, pasos,
  });

  // 1. Forma de la definición.
  const parsed = definitionSchema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues.slice(0, 10)) {
      const idx = issue.path[0] === 'steps' && typeof issue.path[1] === 'number' ? issue.path[1] : undefined;
      err('formato', t('Dato inválido en "{path}": {message}', { path: issue.path.join('.') || t('definición'), message: issue.message }), undefined, idx);
    }
    return done();
  }
  const def = parsed.data;

  // 2. El flujo: de fábrica o nuevo basado en uno de fábrica.
  const isCustom = !BASE_FLOWS.some((f) => f.id === flowId);
  if (isCustom && !CUSTOM_FLOW_ID.test(flowId)) {
    err('flujo_desconocido', t('No existe el flujo "{flowId}". Un flujo nuevo se nombra x_ y letras minúsculas (por ejemplo x_recibir_frio).', { flowId }));
    return done();
  }
  if (isCustom && !def.basadoEn) err('falta_base', t('Un flujo nuevo debe decir en qué flujo de fábrica se basa (basadoEn): de ahí toma las tareas y el paso previo.'));
  if (!isCustom && def.basadoEn && def.basadoEn !== flowId) warn('base_ignorada', t('"{flowId}" ya es de fábrica: se ignora basadoEn.', { flowId }));
  const base = baseFor(flowId, def);
  if (isCustom && def.basadoEn && !base) err('falta_base', t('No existe el flujo de fábrica "{basadoEn}".', { basadoEn: def.basadoEn }));

  // 3. El comando de destino.
  const cmd = vctx.command(def.command);
  if (!cmd) {
    err('comando_desconocido', t('No existe el comando "{command}". Elige uno de la lista de comandos registrados.', { command: def.command }));
    return done();
  }
  if (NOT_FROM_RF.some((p) => def.command.startsWith(p))) {
    err('comando_no_permitido', t('"{command}" es de administración o de seguridad y no se llama desde la pistola.', { command: def.command }));
  }
  const flow = toRfFlow(flowId, def, base && def.command === base.command ? base.permission : cmd.permission);
  const hasTask = !!flow.taskKind;
  const topProps = cmd.json.properties ?? {};
  // Campos que llena la pistola sola (RfRunner.finish).
  const auto = new Set<string>();
  if (topProps.warehouseCode) auto.add('warehouseCode');
  if (hasTask) {
    if (!topProps.taskId) err('comando_sin_tarea', t('Este flujo trabaja con tareas y "{command}" no recibe taskId: elige un comando que confirme la tarea.', { command: def.command }));
    auto.add('taskId');
  }
  if (flow.setup) {
    if (!topProps[flow.setup.inputField]) err('comando_sin_previo', t('El paso previo ({command}) entrega "{inputField}" y "{command2}" no lo recibe.', { command: flow.setup.command, inputField: flow.setup.inputField, command2: def.command }));
    auto.add(flow.setup.inputField);
  }
  if (flow.linesField && !topProps[flow.linesField]) err('comando_sin_lineas', t('Este flujo junta líneas en "{linesField}" y "{command}" no lo recibe.', { linesField: flow.linesField, command: def.command }));
  const { props, required } = stepFields(cmd, flow.linesField);

  // 4. Cada paso: que el comando conozca el campo, que el tipo coincida y que lo sugerido sea válido.
  const seen = new Map<string, number>();
  def.steps.forEach((s, i) => {
    if (seen.has(s.field)) err('paso_repetido', t('"{label}" captura "{field}", que ya se captura en el paso {n}: el segundo borraría al primero.', { label: s.label, field: s.field, n: seen.get(s.field)! + 1 }), s.field, i);
    seen.set(s.field, i);
    if (auto.has(s.field) && !flow.linesField) {
      err('campo_automatico', t('"{field}" lo llena la pistola sola: quita este paso.', { field: s.field }), s.field, i);
      return;
    }
    const prop = props[s.field];
    if (!prop) {
      err('campo_desconocido', t('El comando {command} no conoce el campo "{field}" ("{label}"). Usa uno de: {props}.', { command: def.command, field: s.field, label: s.label, props: Object.keys(props).filter((f) => !auto.has(f)).join(', ') }), s.field, i);
      return;
    }
    const zf = cmd.zod ? zodField(cmd, s.field, flow.linesField) : undefined;
    if (s.input === 'choice') {
      if (!s.options?.length) err('sin_opciones', t('"{label}" es de elegir y no tiene opciones.', { label: s.label }), s.field, i);
      for (const o of s.options ?? []) {
        const why = typeProblem(zf, prop, o);
        if (why || (prop.enum && !prop.enum.includes(o))) err('opcion_invalida', prop.enum ? t('La opción "{o}" de "{label}" no la acepta el comando (acepta: {list}).', { o, label: s.label, list: prop.enum.join(', ') }) : t('La opción "{o}" de "{label}" no la acepta el comando.', { o, label: s.label }), s.field, i);
      }
    } else {
      // Con lista cerrada de valores (enum) no se prueba con un valor inventado: se avisa abajo.
      const why = prop.enum ? null : typeProblem(zf, prop, asSent(s, sampleFor(s) as string | number));
      if (why) err('tipo_distinto', t('"{label}" se captura como {input} y el comando no lo acepta así ({why}).', { label: s.label, input: minuscula(INPUT_VERB[s.input] ?? s.input), why }), s.field, i);
      if (prop.enum && s.input !== 'scan') warn('mejor_elegir', t('El comando solo acepta {enum} en "{field}": conviene un paso de elegir.', { enum: prop.enum.join(', '), field: s.field }), s.field, i);
    }
    if (s.default !== undefined) {
      const why = valueProblem(zf, asSent(s, s.default));
      if (why) err('sugerido_invalido', t('El valor sugerido "{default}" de "{label}" no lo acepta el comando: {why}.', { default: s.default, label: s.label, why }), s.field, i);
    }
    // La validación del paso no debe pedir algo que el comando rechaza.
    const v = s.validation;
    if (v) {
      if (v.pattern) {
        try {
          new RegExp(v.pattern);
        } catch {
          err('patron_invalido', t('El patrón de "{label}" está mal escrito.', { label: s.label }), s.field, i);
        }
      }
      if (v.min !== undefined && v.max !== undefined && v.min > v.max) err('rango_imposible', t('En "{label}" el mínimo ({min}) es mayor que el máximo ({max}): nada pasaría.', { label: s.label, min: v.min, max: v.max }), s.field, i);
      if ((v.min !== undefined || v.max !== undefined) && s.input !== 'number') warn('rango_sin_numero', t('El rango de "{label}" solo se revisa en pasos de número.', { label: s.label }), s.field, i);
      const schemaMin = prop.minimum ?? prop.exclusiveMinimum;
      if (v.min !== undefined && schemaMin !== undefined && v.min < schemaMin) warn('rango_mas_amplio', prop.exclusiveMinimum !== undefined ? t('"{label}" acepta desde {min} y el comando desde más de {schemaMin}: la pistola dejaría pasar valores que el servidor rechaza.', { label: s.label, min: v.min, schemaMin }) : t('"{label}" acepta desde {min} y el comando desde {schemaMin}: la pistola dejaría pasar valores que el servidor rechaza.', { label: s.label, min: v.min, schemaMin }), s.field, i);
      if (v.max !== undefined && prop.maximum !== undefined && v.max > prop.maximum) warn('rango_mas_amplio', t('"{label}" acepta hasta {max} y el comando hasta {maximum}.', { label: s.label, max: v.max, maximum: prop.maximum }), s.field, i);
      if (v.maxLength !== undefined && prop.maxLength !== undefined && v.maxLength > prop.maxLength) warn('largo_mas_amplio', t('"{label}" acepta {maxLength} caracteres y el comando {maxLength2}.', { label: s.label, maxLength: v.maxLength, maxLength2: prop.maxLength }), s.field, i);
    }
    if ((s.expect || s.prefill) && !hasTask) warn('sin_tarea', t('"{label}" compara o sugiere con la tarea, pero este flujo no trabaja con tareas.', { label: s.label }), s.field, i);
    if (s.showIf && !s.optional) err('condicion_obligatorio', t('"{label}" es obligatorio y tiene condición: solo un paso que se puede saltar puede tener condición.', { label: s.label }), s.field, i);
    if (s.extra && !s.optional) err('extra_obligatorio', t('"{label}" es obligatorio: no puede ir detrás de "Más datos".', { label: s.label }), s.field, i);
    if (s.hidden && !s.optional && s.default === undefined && !s.prefill) err('oculto_sin_valor', t('"{label}" es obligatorio y está oculto sin valor sugerido: nadie lo capturaría.', { label: s.label }), s.field, i);
    if (s.confirm && s.input !== 'choice') warn('confirmar_sin_elegir', t('"{label}" está marcado como confirmación, que solo aplica a pasos de elegir.', { label: s.label }), s.field, i);
  });

  // 5. Cada campo obligatorio del comando se captura o tiene valor.
  for (const f of required) {
    if (auto.has(f) && !flow.linesField) continue;
    const s = def.steps.find((x) => x.field === f);
    if (!s) {
      err('falta_obligatorio', t('El comando {command} pide "{f}" y ningún paso lo captura. Agrega un paso para "{f}".', { command: def.command, f }), f);
      continue;
    }
    const idx = def.steps.indexOf(s);
    if (s.optional && s.default === undefined && !s.prefill) {
      err('obligatorio_saltable', t('"{label}" se puede saltar, pero el comando lo pide siempre: quita "se puede saltar" o ponle un valor sugerido.', { label: s.label }), f, idx);
    }
  }

  // 6. Condiciones: que existan y que el paso se pueda alcanzar.
  const allFields = new Set(def.steps.map((s) => s.field));
  def.steps.forEach((s, i) => {
    if (!s.showIf) return;
    const range = conditionRange(s.showIf, def.steps.slice(0, i) as RfStep[], hasTask, allFields);
    if (!range) err('condicion_invalida', t('La condición "{showIf}" de "{label}" está mal escrita o usa un dato que no existe.', { showIf: s.showIf, label: s.label }), s.field, i);
    else if (!range.canTrue) err('paso_inalcanzable', t('"{label}" nunca se muestra: su condición ({showIf}) no se puede cumplir en ese punto. Revisa el orden de los pasos.', { label: s.label, showIf: describeCondition(s.showIf) }), s.field, i);
    else if (range.note) warn('condicion_sin_efecto', `"${s.label}": ${range.note}.`, s.field, i);
  });

  // 7. Diagrama: todo se alcanza y de todo se puede salir.
  const graph = buildGraph(flow);
  const reach = graphReach(graph);
  for (const id of reach.unreachable) {
    const n = graph.nodes.find((x) => x.id === id);
    // Los pasos inalcanzables ya se explicaron arriba con su motivo.
    if (n?.kind === 'paso' && problems.some((p) => p.codigo === 'paso_inalcanzable' && p.paso === n.field)) continue;
    err('nodo_inalcanzable', t('"{label}" no se alcanza desde el inicio.', { label: n?.label ?? id }), n?.field);
  }
  for (const id of reach.noExit) {
    const n = graph.nodes.find((x) => x.id === id);
    err('ciclo_sin_salida', t('Desde "{label}" no hay forma de terminar: es un ciclo sin salida.', { label: n?.label ?? id }), n?.field);
  }

  // 8. Escaneos que son validación física: no se quitan sin marcarlo.
  if (base) {
    for (const b of base.steps.filter((x) => x.input === 'scan' && !x.optional)) {
      const now = def.steps.find((x) => x.field === b.field);
      const removed = !now || now.input !== 'scan' || now.hidden || now.optional || now.default !== undefined;
      if (!removed) continue;
      const marked = def.escaneosQuitados?.find((x) => x.field === b.field);
      if (!marked) {
        err('escaneo_fisico', t('"{label}" es una validación física (se escanea para comprobar que es lo correcto). Si de verdad lo quieres quitar o volver opcional, márcalo en "Escaneos quitados" con el motivo.', { label: b.label }), b.field, now ? def.steps.indexOf(now) : undefined);
      } else {
        warn('escaneo_quitado', t('Quitaste la validación física "{label}" (motivo: {motivo}). Queda en la auditoría al publicar.', { label: b.label, motivo: marked.motivo }), b.field);
      }
    }
  }

  // 9. Cuenta de pasos: los casos medidos (docs/rf-pasos.ts) no deben costar más sin avisar.
  const costs: StepCost[] = [];
  const caseFlow = BASE_FLOWS.some((f) => f.id === flowId) ? flowId : def.basadoEn;
  if (base && caseFlow && problems.every((p) => p.nivel !== 'error' || !['campo_desconocido', 'formato'].includes(p.codigo))) {
    const speed = speedFor(RF_SPEED_DEFAULT, base.id);
    for (const c of RF_CASES.filter((x) => x.flow === caseFlow && !x.setup)) {
      const antes = walk(base, c.scenario, speed);
      const ahora = walk(flow, c.scenario, speed);
      costs.push({ caso: c.name, antes, ahora });
      if (ahora.screens > antes.screens || ahora.keys > antes.keys || ahora.scans > antes.scans) {
        warn('mas_pasos', t('Caso "{name}": de {screens} a {screens2} pantallas, de {scans} a {scans2} escaneos y de {keys} a {keys2} teclazos. Revisa si vale la pena.', { name: c.name, screens: antes.screens, screens2: ahora.screens, scans: antes.scans, scans2: ahora.scans, keys: antes.keys, keys2: ahora.keys }));
      }
    }
  }

  // 10. Reglas propias enganchadas: que existan y que su punto corresponda al comando.
  for (const code of def.reglas ?? []) {
    const rule = vctx.rules.find((r) => r.code === code);
    if (!rule) { err('regla_desconocida', t('No existe la regla propia "{code}".', { code })); continue; }
    if (rule.status === 'archived') { err('regla_archivada', t('La regla "{code}" está archivada.', { code })); continue; }
    if (rule.status !== 'active') warn('regla_inactiva', t('La regla "{code}" está {status}: no frena nada hasta que la actives.', { code, status: rule.status === 'testing' ? t('en prueba (solo avisa)') : rule.status === 'paused' ? t('pausada') : t('en borrador') }));
    const fits = ruleFits(rule.hook, flow, vctx.processCommands);
    if (fits === false) err('regla_no_corresponde', t('La regla "{code}" se revisa en "{hook}" y eso no ocurre en {command}.', { code, hook: rule.hook, command: def.command }));
    if (fits === null) warn('regla_dudosa', t('No se pudo confirmar que "{hook}" (regla "{code}") ocurra en {command}.', { hook: rule.hook, code, command: def.command }));
  }

  // 11. Choques con otros diseños del mismo flujo y almacén.
  if (vctx.baseVersion != null && vctx.latestVersion != null && vctx.latestVersion > vctx.baseVersion) {
    err('version_nueva', t('Mientras editabas se guardó la versión {latestVersion} de este flujo (empezaste en la {baseVersion}). Abre la última y vuelve a hacer tu cambio.', { latestVersion: vctx.latestVersion, baseVersion: vctx.baseVersion }));
  }
  if (vctx.hasVariant) warn('variante_reemplazada', t('Hay una variante de este flujo en Personalizar (ui.rf_variants): al publicar este diseño, la variante deja de aplicarse.'));
  for (const o of vctx.otherFlows ?? []) {
    if (o.id !== flowId && o.title.trim().toLowerCase() === def.title.trim().toLowerCase()) {
      err('titulo_repetido', t('Ya hay un flujo "{title}" ({id}) en este almacén: en la pistola no se distinguirían.', { title: o.title, id: o.id }));
    }
  }
  if (vctx.warehousesWithOwn?.length) warn('almacen_propio', t('Los almacenes {warehousesWithOwn} tienen su propio diseño de este flujo: ahí no cambia.', { warehousesWithOwn: vctx.warehousesWithOwn.join(', ') }));

  // 12. El mensaje al terminar solo usa datos que existen.
  if (def.done) {
    for (const [, names] of def.done.matchAll(/\{([^}]+)\}/g)) {
      for (const n of names!.split('|').map((x) => x.trim())) {
        const ok = n.startsWith('result.') || n === 'lineCount' || (n.startsWith('task.') && TASK_FIELDS.includes(n.slice(5))) || allFields.has(n);
        if (!ok) warn('mensaje_dato', t('El mensaje al terminar usa {{n}}, que este flujo no captura: se mostrará "Hecho.".', { n }));
      }
    }
  }
  if (def.oculto) warn('oculto', t('El flujo queda oculto: no aparece en la pistola.'));
  return done(flow, graph, costs);
}

/**
 * ¿El punto de enganche de una regla ocurre en el comando del flujo?
 * true = sí, false = no, null = no se puede saber.
 */
export function ruleFits(hook: string, flow: RfFlow, processCommands: Record<string, string[]>): boolean | null {
  if (processCommands[hook]) return processCommands[hook]!.includes(flow.command);
  if (hook === 'location.validate') {
    if (MOVING_COMMANDS.has(flow.command)) return true;
    if (flow.command.startsWith('yard.') || flow.command.startsWith('load.')) return false;
    return null;
  }
  if (hook === 'putaway.suggest') return flow.taskKind === 'putaway' || flow.command.startsWith('receipt.') || flow.command.startsWith('putaway.');
  if (hook === 'task.assign') return !!flow.taskKind;
  if (hook === 'allocation.order') return false; // se aplica al liberar pedidos, no en la pistola
  return null;
}

// ---------------------------------------------------------------------
// Ensayo: recorre el flujo con datos de prueba y arma lo que mandaría
// ---------------------------------------------------------------------

export interface RehearsalScreen { indice: number; field: string; label: string; valor: string | null; como: 'pregunta' | 'sola' | 'saltada' }

/**
 * Recorre el flujo como la pistola, con los valores de prueba. Regresa qué
 * pantallas se verían y la entrada que se mandaría al comando (sin
 * warehouseCode, taskId ni el id del paso previo: esos los pone quien ensaya).
 */
export function rehearse(flow: RfFlow, valores: Record<string, string>, task: Record<string, unknown> | null, speed: RfSpeed = SPEED_DEFAULT) {
  const screens: RehearsalScreen[] = [];
  const steps = flow.steps;
  let values: Record<string, string> = {};
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i]!;
    const st: LineState = { values, task, item: null, extras: false, speed };
    if (!isVisible(s, st, steps)) {
      screens.push({ indice: i, field: s.field, label: s.label, valor: null, como: 'saltada' });
      continue;
    }
    const solo = autoAnswer(s, st);
    if (solo !== undefined && valores[s.field] === undefined) {
      values = { ...values, [s.field]: solo };
      screens.push({ indice: i, field: s.field, label: s.label, valor: solo, como: 'sola' });
      continue;
    }
    const v = valores[s.field] ?? (s.default !== undefined ? String(s.default) : s.prefill && task?.[s.prefill] != null ? String(task[s.prefill]) : '');
    if (v !== '') values = { ...values, [s.field]: v };
    screens.push({ indice: i, field: s.field, label: s.label, valor: v || null, como: v ? 'pregunta' : 'saltada' });
  }
  const input: Record<string, unknown> = {};
  for (const s of steps) {
    const v = values[s.field];
    if (v !== undefined && v !== '') input[s.field] = s.input === 'number' ? Number(v) : v;
  }
  return { pantallas: screens, entrada: flow.linesField ? { [flow.linesField]: [input] } : input };
}

// ---------------------------------------------------------------------
// Documentación de un flujo (Markdown con su diagrama)
// ---------------------------------------------------------------------

/** Página de un flujo: qué pide cada pantalla y su diagrama. */
export function flowDoc(flow: RfFlow, heading = '###'): string {
  const lines = [`${heading} ${flow.icon} ${t(flow.title)} (\`${flow.id}\`)`, ''];
  lines.push(`${[
    t('Comando que llama al final: `{command}`', { command: flow.command }),
    t('permiso `{permission}`', { permission: flow.permission }),
    ...(flow.taskKind ? [t('trabaja con tareas de {kind}', { kind: flow.taskKind })] : []),
    ...(flow.repeat ? [t('se repite sin salir')] : []),
  ].join(' · ')}.`, '');
  if (flow.setup) lines.push(t('Paso previo (una vez): {steps} y abre con `{command}`.', { steps: flow.setup.steps.map((s) => t(s.label)).join(' → '), command: flow.setup.command }), '');
  lines.push(t('| # | Pantalla | Campo | Tipo | Notas |'), '|---|---|---|---|---|');
  const speed = speedFor(RF_SPEED_DEFAULT, flow.id);
  flow.steps.forEach((s, i) => {
    const notes = [...(s.showIf ? [t('solo si {cond}', { cond: describeCondition(s.showIf) })] : []), ...stepNotes(s, flow.steps, speed, !!flow.taskKind)];
    lines.push(`| ${i + 1} | ${t(s.label).replace(/\|/g, '/')} | \`${s.field}\` | ${t(INPUT_VERB[s.input] ?? s.input)} | ${notes.join('; ').replace(/\|/g, '/') || '—'} |`);
  });
  if (flow.done) lines.push('', t('Al terminar dice: *{done}*', { done: t(flow.done) }));
  lines.push('', '```mermaid', toMermaid(buildGraph(flow, speed)), '```', '');
  return lines.join('\n');
}
