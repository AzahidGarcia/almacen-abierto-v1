// Lenguaje de reglas propias: qué se puede preguntar y qué se puede hacer.
//
// Una regla propia es un JSON con condiciones y acciones. NO es código: no
// hay expresiones, no hay funciones, no hay expresiones regulares del
// usuario. Solo campos de un catálogo cerrado, operadores de un catálogo
// cerrado y acciones de un catálogo cerrado. Así una regla mal escrita
// puede estar equivocada, pero no puede colgar ni romper el sistema.
//
// Forma de una regla:
//   {
//     "when": { "all": [ { "field": "item.classes", "op": "contains", "value": "QUIM" },
//                        { "field": "location.below.classes", "op": "intersects", "value": ["ALIM"] } ] },
//     "then": [ { "action": "block", "message": "No se guardan químicos arriba de alimentos ({location.code})." } ]
//   }
// "when" es opcional (sin "when" la regla siempre aplica). Una condición es
// una hoja { field, op, value } o un grupo { all: [...] }, { any: [...] } o
// { not: {...} }.
//
// Este archivo es puro (no toca la base): lo usan el motor, la pantalla
// (vía la consulta view.rule_catalog) y las pruebas.
import { z } from 'zod';

// ---------------------------------------------------------------------
// Puntos de enganche
// ---------------------------------------------------------------------

export const HOOK_NAMES = [
  'location.validate', 'putaway.suggest', 'allocation.order',
  'receive.validate', 'pick.validate', 'pack.validate', 'ship.validate', 'adjust.validate',
  'task.assign',
] as const;
export type HookName = (typeof HOOK_NAMES)[number];

/** Validaciones de un proceso: se enganchan a estos comandos con extensiones del registro. */
export const PROCESS_COMMANDS: Record<string, string[]> = {
  'receive.validate': ['receipt.receive_line', 'receipt.receive_lpn', 'receipt.receive_unknown', 'rma.receive_line', 'return.receive', 'inventory.transfer_receive'],
  'pick.validate': ['pick.confirm', 'pick.from_alternate', 'pick.substitute', 'rtv.pick'],
  'pack.validate': ['pack.add', 'pack.close', 'pack.finish'],
  'ship.validate': ['shipment.ship', 'load.close', 'load.ship', 'rtv.ship'],
  'adjust.validate': ['inventory.adjust', 'inventory.change_status', 'inventory.owner_change'],
};

export const HOOKS: Record<HookName, { label: string; description: string; kind: 'validate' | 'putaway' | 'allocation' | 'task' }> = {
  'location.validate': {
    label: 'Movimiento hacia una ubicación',
    description: 'Se revisa en cada movimiento que entra a una ubicación (recibir, acomodar, mover, reabastecer, surtir a preparación). Puede permitir, bloquear con mensaje, pedir aprobación, pedir un dato o solo advertir. Los conteos y las correcciones de errores nunca se bloquean.',
    kind: 'validate',
  },
  'putaway.suggest': {
    label: 'Sugerencia de acomodo',
    description: 'Cambia a dónde sugiere el sistema llevar lo recibido: preferir o excluir zonas, niveles, tipos o ubicaciones. También evita sugerir ubicaciones que una regla de movimiento bloquearía.',
    kind: 'putaway',
  },
  'allocation.order': {
    label: 'Orden de asignación al surtir',
    description: 'Cambia qué inventario se toma primero para un pedido: rotación (FIFO, FEFO, LIFO), días mínimos de vida y preferir o excluir ubicaciones.',
    kind: 'allocation',
  },
  'receive.validate': { label: 'Al recibir', description: 'Validaciones extra al recibir (recepción, devoluciones, traspasos).', kind: 'validate' },
  'pick.validate': { label: 'Al surtir', description: 'Validaciones extra al confirmar un surtido.', kind: 'validate' },
  'pack.validate': { label: 'Al empacar', description: 'Validaciones extra al meter, cerrar o terminar cajas.', kind: 'validate' },
  'ship.validate': { label: 'Al embarcar', description: 'Validaciones extra al cerrar o embarcar cargas y pedidos.', kind: 'validate' },
  'adjust.validate': { label: 'Al ajustar', description: 'Validaciones extra al ajustar inventario, cambiar su estado o su dueño.', kind: 'validate' },
  'task.assign': {
    label: 'Asignación de tareas',
    description: 'Al crear una tarea (acomodo, surtido, conteo, reabasto, movimiento) cambia su prioridad o la reserva para un rol o una zona de trabajo.',
    kind: 'task',
  },
};

const VALIDATE_CMD: HookName[] = ['receive.validate', 'pick.validate', 'pack.validate', 'ship.validate', 'adjust.validate'];
const ALL: HookName[] = [...HOOK_NAMES];
const WITH_LOT: HookName[] = ['location.validate', 'putaway.suggest', 'task.assign', ...VALIDATE_CMD];
const WITH_LOCATION: HookName[] = ['location.validate', 'task.assign', ...VALIDATE_CMD];
const WITH_CONTENTS: HookName[] = ['location.validate', ...VALIDATE_CMD];
const WITH_ORDER: HookName[] = ['allocation.order', 'task.assign', ...VALIDATE_CMD];

// ---------------------------------------------------------------------
// Campos que una condición puede leer
// ---------------------------------------------------------------------

export type FieldType = 'string' | 'number' | 'boolean' | 'date' | 'list' | 'any';

export interface FieldDef { key: string; label: string; type: FieldType; hooks: HookName[] }

export const FIELDS: FieldDef[] = [
  // Artículo
  { key: 'item.sku', label: 'Artículo: SKU', type: 'string', hooks: ALL },
  { key: 'item.description', label: 'Artículo: descripción', type: 'string', hooks: ALL },
  { key: 'item.class', label: 'Artículo: clase', type: 'string', hooks: ALL },
  { key: 'item.classes', label: 'Artículo: clase y sus clases padre', type: 'list', hooks: ALL },
  { key: 'item.family', label: 'Artículo: familia', type: 'string', hooks: ALL },
  { key: 'item.groups', label: 'Artículo: grupos', type: 'list', hooks: ALL },
  { key: 'item.temperature_class', label: 'Artículo: temperatura (ambient, refrigerated, frozen)', type: 'string', hooks: ALL },
  { key: 'item.hazard_class', label: 'Artículo: clase de riesgo (peligroso)', type: 'string', hooks: ALL },
  { key: 'item.controlled', label: 'Artículo: es controlado', type: 'boolean', hooks: ALL },
  { key: 'item.lot_controlled', label: 'Artículo: se controla por lote', type: 'boolean', hooks: ALL },
  { key: 'item.serial_controlled', label: 'Artículo: se controla por serie', type: 'boolean', hooks: ALL },
  { key: 'item.weight_kg', label: 'Artículo: peso por unidad (kg)', type: 'number', hooks: ALL },
  { key: 'item.volume_m3', label: 'Artículo: volumen por unidad (m³)', type: 'number', hooks: ALL },
  { key: 'item.base_uom', label: 'Artículo: unidad base', type: 'string', hooks: ALL },
  { key: 'item.barcodes', label: 'Artículo: códigos de barras', type: 'list', hooks: ALL },
  { key: 'item.codes', label: 'Artículo: SKU y códigos de barras (para un segundo escaneo)', type: 'list', hooks: ALL },
  { key: 'owner.code', label: 'Dueño del inventario', type: 'string', hooks: ALL },
  { key: 'warehouse.code', label: 'Almacén', type: 'string', hooks: ALL },
  { key: 'qty', label: 'Cantidad', type: 'number', hooks: ALL },
  // Lote
  { key: 'lot.code', label: 'Lote', type: 'string', hooks: WITH_LOT },
  { key: 'lot.expiry_date', label: 'Lote: caducidad', type: 'date', hooks: WITH_LOT },
  { key: 'lot.days_left', label: 'Lote: días de vida restantes', type: 'number', hooks: WITH_LOT },
  { key: 'lot.on_hold', label: 'Lote: retenido', type: 'boolean', hooks: WITH_LOT },
  // Ubicación (destino del movimiento, o la del comando o la tarea)
  { key: 'location.code', label: 'Ubicación: código', type: 'string', hooks: WITH_LOCATION },
  { key: 'location.zone', label: 'Ubicación: zona', type: 'string', hooks: WITH_LOCATION },
  { key: 'location.zone_kind', label: 'Ubicación: tipo de zona', type: 'string', hooks: WITH_LOCATION },
  { key: 'location.role', label: 'Ubicación: uso (storage, pick, receiving...)', type: 'string', hooks: WITH_LOCATION },
  { key: 'location.kind', label: 'Ubicación: tipo físico (floor, shelf, pallet_single...)', type: 'string', hooks: WITH_LOCATION },
  { key: 'location.aisle', label: 'Ubicación: pasillo', type: 'string', hooks: WITH_LOCATION },
  { key: 'location.level', label: 'Ubicación: nivel (texto)', type: 'string', hooks: WITH_LOCATION },
  { key: 'location.level_num', label: 'Ubicación: nivel (número)', type: 'number', hooks: WITH_LOCATION },
  { key: 'location.temperature_class', label: 'Ubicación: temperatura', type: 'string', hooks: WITH_LOCATION },
  { key: 'location.controlled', label: 'Ubicación: es controlada', type: 'boolean', hooks: WITH_LOCATION },
  { key: 'location.hazmat_approved', label: 'Ubicación: apta para peligrosos', type: 'boolean', hooks: WITH_LOCATION },
  { key: 'location.units', label: 'Ubicación: unidades que ya tiene', type: 'number', hooks: WITH_CONTENTS },
  { key: 'location.contents.skus', label: 'Ubicación: artículos que ya tiene', type: 'list', hooks: WITH_CONTENTS },
  { key: 'location.contents.classes', label: 'Ubicación: clases que ya tiene', type: 'list', hooks: WITH_CONTENTS },
  { key: 'location.contents.owners', label: 'Ubicación: dueños que ya tiene', type: 'list', hooks: WITH_CONTENTS },
  { key: 'location.contents.hazard_classes', label: 'Ubicación: clases de riesgo que ya tiene', type: 'list', hooks: WITH_CONTENTS },
  { key: 'location.below.classes', label: 'Niveles de abajo (mismo pasillo y rack): clases que tienen', type: 'list', hooks: WITH_CONTENTS },
  { key: 'location.above.classes', label: 'Niveles de arriba (mismo pasillo y rack): clases que tienen', type: 'list', hooks: WITH_CONTENTS },
  { key: 'from_location.code', label: 'Origen: código', type: 'string', hooks: ['location.validate'] },
  { key: 'from_location.zone', label: 'Origen: zona', type: 'string', hooks: ['location.validate'] },
  { key: 'from_location.role', label: 'Origen: uso', type: 'string', hooks: ['location.validate'] },
  { key: 'movement.type', label: 'Movimiento: tipo (receive, putaway, move, pick, replenish...)', type: 'string', hooks: ['location.validate'] },
  { key: 'movement.status', label: 'Movimiento: estado del inventario (available, quarantine...)', type: 'string', hooks: ['location.validate'] },
  // Pedido y cliente
  { key: 'order.number', label: 'Pedido: número', type: 'string', hooks: WITH_ORDER },
  { key: 'order.priority', label: 'Pedido: prioridad', type: 'number', hooks: WITH_ORDER },
  { key: 'order.customer', label: 'Pedido: cliente', type: 'string', hooks: WITH_ORDER },
  { key: 'order.carrier', label: 'Pedido: transportista', type: 'string', hooks: WITH_ORDER },
  { key: 'order.ship_date', label: 'Pedido: fecha de embarque pedida', type: 'date', hooks: WITH_ORDER },
  // Tarea
  { key: 'task.kind', label: 'Tarea: tipo (putaway, pick, count, replenish, move)', type: 'string', hooks: ['task.assign', 'pick.validate'] },
  { key: 'task.priority', label: 'Tarea: prioridad actual', type: 'number', hooks: ['task.assign', 'pick.validate'] },
  // Comando
  { key: 'command.name', label: 'Comando', type: 'string', hooks: VALIDATE_CMD },
  // Hora y persona
  { key: 'time.hour', label: 'Hora del día (0 a 23, hora del almacén)', type: 'number', hooks: ALL },
  { key: 'time.weekday', label: 'Día de la semana (1 lunes ... 7 domingo)', type: 'number', hooks: ALL },
  { key: 'time.date', label: 'Fecha', type: 'date', hooks: ALL },
  { key: 'actor.roles', label: 'Persona: roles', type: 'list', hooks: [...VALIDATE_CMD, 'location.validate'] },
  { key: 'actor.kind', label: 'Quién ejecuta (user, api_key, system, ai)', type: 'string', hooks: [...VALIDATE_CMD, 'location.validate'] },
];

/** Campos con nombre libre después del prefijo (atributos y datos del comando). */
export const DYNAMIC_PREFIXES: { prefix: string; label: string; hooks: HookName[] }[] = [
  { prefix: 'item.attr.', label: 'Artículo: atributo propio', hooks: ALL },
  { prefix: 'location.attr.', label: 'Ubicación: atributo propio', hooks: WITH_LOCATION },
  { prefix: 'input.', label: 'Dato que trae el comando', hooks: VALIDATE_CMD },
  { prefix: 'data.', label: 'Dato extra pedido por una regla', hooks: [...VALIDATE_CMD, 'location.validate'] },
];

// Nombre de un atributo o dato: letras, números y guion bajo. Es la única
// expresión regular y es del sistema, no del usuario.
const DYNAMIC_NAME = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;

const FIELD_BY_KEY = new Map(FIELDS.map((f) => [f.key, f]));

/** Definición de un campo (o null si no existe). Los dinámicos son de tipo "any". */
export function fieldDef(key: string): FieldDef | null {
  const known = FIELD_BY_KEY.get(key);
  if (known) return known;
  for (const d of DYNAMIC_PREFIXES) {
    if (key.startsWith(d.prefix) && DYNAMIC_NAME.test(key.slice(d.prefix.length))) {
      return { key, label: `${d.label}: ${key.slice(d.prefix.length)}`, type: 'any', hooks: d.hooks };
    }
  }
  return null;
}

// ---------------------------------------------------------------------
// Operadores
// ---------------------------------------------------------------------

export const OPS = [
  'eq', 'neq', 'in', 'not_in', 'gt', 'gte', 'lt', 'lte', 'between',
  'contains', 'not_contains', 'starts_with', 'ends_with', 'intersects', 'not_intersects',
  'exists', 'not_exists', 'empty', 'not_empty',
] as const;
export type Op = (typeof OPS)[number];

export const OP_LABELS: Record<Op, string> = {
  eq: 'es igual a', neq: 'es distinto de', in: 'es alguno de', not_in: 'no es ninguno de',
  gt: 'es mayor que', gte: 'es mayor o igual que', lt: 'es menor que', lte: 'es menor o igual que', between: 'está entre',
  contains: 'contiene', not_contains: 'no contiene', starts_with: 'empieza con', ends_with: 'termina con',
  intersects: 'tiene alguno de', not_intersects: 'no tiene ninguno de',
  exists: 'tiene valor', not_exists: 'no tiene valor', empty: 'está vacía', not_empty: 'no está vacía',
};

export const OPS_BY_TYPE: Record<FieldType, Op[]> = {
  string: ['eq', 'neq', 'in', 'not_in', 'contains', 'not_contains', 'starts_with', 'ends_with', 'exists', 'not_exists'],
  number: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'between', 'in', 'not_in', 'exists', 'not_exists'],
  date: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'between', 'exists', 'not_exists'],
  boolean: ['eq', 'neq', 'exists', 'not_exists'],
  list: ['contains', 'not_contains', 'intersects', 'not_intersects', 'empty', 'not_empty'],
  any: ['eq', 'neq', 'in', 'not_in', 'gt', 'gte', 'lt', 'lte', 'between', 'contains', 'not_contains', 'starts_with', 'ends_with', 'exists', 'not_exists'],
};

const NO_VALUE: Op[] = ['exists', 'not_exists', 'empty', 'not_empty'];
const ARRAY_VALUE: Op[] = ['in', 'not_in', 'intersects', 'not_intersects'];

// ---------------------------------------------------------------------
// Esquema JSON de la regla
// ---------------------------------------------------------------------

/** Límites para que ninguna regla pueda pesar de más. */
export const LIMITS = { maxJsonBytes: 16_000, maxDepth: 6, maxConditions: 60, maxActions: 10, maxListValues: 200, maxText: 300 };

const scalar = z.union([z.string().max(200), z.number().finite(), z.boolean()]);
const leafSchema = z.object({
  field: z.string().min(1).max(80),
  op: z.enum(OPS),
  value: z.union([scalar, z.array(z.union([z.string().max(200), z.number().finite()])).max(LIMITS.maxListValues)]).optional(),
}).strict();

export type ConditionLeaf = z.infer<typeof leafSchema>;
export type Condition = ConditionLeaf | { all: Condition[] } | { any: Condition[] } | { not: Condition };

const conditionSchema: z.ZodType<Condition> = z.lazy(() => z.union([
  leafSchema,
  z.object({ all: z.array(conditionSchema).min(1).max(30) }).strict(),
  z.object({ any: z.array(conditionSchema).min(1).max(30) }).strict(),
  z.object({ not: conditionSchema }).strict(),
])) as z.ZodType<Condition>;

const text = z.string().trim().min(1).max(LIMITS.maxText);
const codes = z.array(z.string().trim().min(1).max(64)).max(100).optional();
/** Selector de ubicaciones: por zona, nivel, tipo físico, uso, pasillo o código. */
const selector = z.object({ zones: codes, levels: codes, kinds: codes, roles: codes, aisles: codes, codes }).strict();
export type LocationSelector = z.infer<typeof selector>;

// Nombre del dato que pide require_field: data.<nombre> o input.<nombre>.
const dataField = z.string().max(60).refine((s) => {
  const d = fieldDef(s);
  return !!d && (s.startsWith('data.') || s.startsWith('input.'));
}, 'Debe ser data.<nombre> o input.<nombre>');

export const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('block'), message: text }).strict(),
  z.object({ action: z.literal('require_approval'), message: text }).strict(),
  z.object({ action: z.literal('warn'), message: text }).strict(),
  z.object({ action: z.literal('require_field'), field: dataField, label: text, mustMatch: z.string().max(80).optional() }).strict(),
  z.object({ action: z.literal('allow') }).strict(),
  z.object({ action: z.literal('exclude_locations'), where: selector }).strict(),
  z.object({ action: z.literal('prefer_locations'), where: selector }).strict(),
  z.object({ action: z.literal('rotation'), value: z.enum(['FIFO', 'FEFO', 'LIFO']) }).strict(),
  z.object({ action: z.literal('min_days_left'), value: z.number().int().min(0).max(3650) }).strict(),
  z.object({ action: z.literal('set_priority'), value: z.number().int().min(1).max(99) }).strict(),
  z.object({ action: z.literal('assign_role'), value: z.string().trim().min(1).max(40) }).strict(),
  z.object({ action: z.literal('assign_zone'), value: z.string().trim().min(1).max(64) }).strict(),
]);
export type RuleAction = z.infer<typeof actionSchema>;
export type ActionName = RuleAction['action'];

export const ACTION_LABELS: Record<ActionName, string> = {
  block: 'Bloquear con mensaje', require_approval: 'Pedir aprobación de otra persona', warn: 'Solo advertir',
  require_field: 'Pedir un dato extra (o un segundo escaneo)', allow: 'Permitir y no revisar las reglas siguientes',
  exclude_locations: 'Excluir ubicaciones', prefer_locations: 'Preferir ubicaciones',
  rotation: 'Rotación (FIFO, FEFO, LIFO)', min_days_left: 'Días mínimos de vida del lote',
  set_priority: 'Cambiar prioridad (1 urgente ... 99)', assign_role: 'Reservar para un rol', assign_zone: 'Mandar a una zona de trabajo',
};

/** Acciones que tiene sentido usar en cada punto de enganche. */
export const ACTIONS_BY_KIND: Record<'validate' | 'putaway' | 'allocation' | 'task', ActionName[]> = {
  validate: ['block', 'require_approval', 'warn', 'require_field', 'allow'],
  putaway: ['exclude_locations', 'prefer_locations', 'allow'],
  allocation: ['rotation', 'min_days_left', 'exclude_locations', 'prefer_locations', 'allow'],
  task: ['set_priority', 'assign_role', 'assign_zone', 'allow'],
};

export const definitionSchema = z.object({
  when: conditionSchema.optional(),
  then: z.array(actionSchema).min(1).max(LIMITS.maxActions),
}).strict();
export type RuleDefinition = z.infer<typeof definitionSchema>;

/** Acciones que detienen o frenan el trabajo (activarlas puede pedir aprobación). */
export function isRestrictive(def: RuleDefinition): boolean {
  return def.then.some((a) => a.action === 'block' || a.action === 'require_approval' || a.action === 'require_field');
}

// ---------------------------------------------------------------------
// Validación completa al guardar
// ---------------------------------------------------------------------

export interface DefinitionProblem { path: string; message: string }

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Valida una definición para un punto de enganche. Devuelve la definición
 * limpia o la lista de problemas en lenguaje claro. Revisa: forma, tamaño,
 * profundidad, que cada campo exista y aplique a ese punto, que el operador
 * sirva para el tipo del campo, que el valor tenga la forma del operador,
 * que cada acción aplique al punto y que los {campos} del mensaje existan.
 */
export function validateDefinition(hook: HookName, raw: unknown): { ok: true; definition: RuleDefinition } | { ok: false; problems: DefinitionProblem[] } {
  const problems: DefinitionProblem[] = [];
  let size = 0;
  try {
    size = Buffer.byteLength(JSON.stringify(raw ?? null), 'utf8');
  } catch {
    return { ok: false, problems: [{ path: '', message: 'La regla no es un JSON válido.' }] };
  }
  if (size > LIMITS.maxJsonBytes) {
    return { ok: false, problems: [{ path: '', message: `La regla pesa ${size} bytes; el máximo es ${LIMITS.maxJsonBytes}. Pártela en varias reglas.` }] };
  }
  const parsed = definitionSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, problems: parsed.error.issues.slice(0, 20).map((i) => ({ path: i.path.join('.'), message: i.message })) };
  }
  const def = parsed.data;
  const kind = HOOKS[hook].kind;
  let count = 0;

  const walk = (node: Condition, path: string, depth: number) => {
    if (depth > LIMITS.maxDepth) { problems.push({ path, message: `Demasiados grupos anidados (máximo ${LIMITS.maxDepth}).` }); return; }
    if ('all' in node) { node.all.forEach((n, i) => walk(n, `${path}.all.${i}`, depth + 1)); return; }
    if ('any' in node) { node.any.forEach((n, i) => walk(n, `${path}.any.${i}`, depth + 1)); return; }
    if ('not' in node) { walk(node.not, `${path}.not`, depth + 1); return; }
    count++;
    const f = fieldDef(node.field);
    if (!f) { problems.push({ path, message: `No existe el campo "${node.field}".` }); return; }
    if (!f.hooks.includes(hook)) { problems.push({ path, message: `El campo "${node.field}" no está disponible en "${HOOKS[hook].label}".` }); return; }
    if (!OPS_BY_TYPE[f.type].includes(node.op)) {
      problems.push({ path, message: `El operador "${OP_LABELS[node.op]}" no sirve para "${f.label}".` }); return;
    }
    const v = node.value;
    if (NO_VALUE.includes(node.op)) {
      if (v !== undefined) problems.push({ path, message: `"${OP_LABELS[node.op]}" no lleva valor.` });
      return;
    }
    if (v === undefined) { problems.push({ path, message: `Falta el valor para "${f.label}".` }); return; }
    if (ARRAY_VALUE.includes(node.op)) {
      if (!Array.isArray(v) || v.length === 0) problems.push({ path, message: `"${OP_LABELS[node.op]}" lleva una lista de valores.` });
      return;
    }
    if (node.op === 'between') {
      if (!Array.isArray(v) || v.length !== 2) { problems.push({ path, message: '"está entre" lleva dos valores: desde y hasta.' }); return; }
      if (f.type === 'number' && !v.every((x) => typeof x === 'number')) problems.push({ path, message: 'Los dos valores deben ser números.' });
      if (f.type === 'date' && !v.every((x) => typeof x === 'string' && DATE.test(x))) problems.push({ path, message: 'Las fechas van como AAAA-MM-DD.' });
      return;
    }
    if (Array.isArray(v)) { problems.push({ path, message: `"${OP_LABELS[node.op]}" lleva un solo valor.` }); return; }
    if (f.type === 'number' && typeof v !== 'number') problems.push({ path, message: `"${f.label}" se compara con un número.` });
    if (f.type === 'boolean' && typeof v !== 'boolean') problems.push({ path, message: `"${f.label}" se compara con sí o no (true/false).` });
    if (f.type === 'date' && (typeof v !== 'string' || !DATE.test(v))) problems.push({ path, message: 'Las fechas van como AAAA-MM-DD.' });
    if (f.type === 'list' && typeof v !== 'string') problems.push({ path, message: `"${OP_LABELS[node.op]}" lleva un texto.` });
    if ((node.op === 'gt' || node.op === 'gte' || node.op === 'lt' || node.op === 'lte') && f.type === 'any' && typeof v !== 'number') {
      problems.push({ path, message: 'Para comparar mayor o menor usa un número.' });
    }
  };
  if (def.when) walk(def.when, 'when', 1);
  if (count > LIMITS.maxConditions) problems.push({ path: 'when', message: `Demasiadas condiciones (${count}); el máximo es ${LIMITS.maxConditions}.` });

  def.then.forEach((a, i) => {
    const path = `then.${i}`;
    if (!ACTIONS_BY_KIND[kind].includes(a.action)) {
      problems.push({ path, message: `La acción "${ACTION_LABELS[a.action]}" no aplica en "${HOOKS[hook].label}".` });
      return;
    }
    if ('message' in a) {
      for (const key of placeholders(a.message)) {
        const f = fieldDef(key);
        if (!f || !f.hooks.includes(hook)) problems.push({ path, message: `El mensaje usa {${key}} y ese campo no está disponible aquí.` });
      }
    }
    if (a.action === 'require_field') {
      const f = fieldDef(a.field);
      if (!f || !f.hooks.includes(hook)) problems.push({ path, message: `El dato "${a.field}" no está disponible en "${HOOKS[hook].label}".` });
      if (a.mustMatch) {
        const m = fieldDef(a.mustMatch);
        if (!m || !m.hooks.includes(hook)) problems.push({ path, message: `"Debe coincidir con" usa "${a.mustMatch}" y ese campo no está disponible aquí.` });
      }
    }
    if ((a.action === 'exclude_locations' || a.action === 'prefer_locations') && !Object.values(a.where).some((x) => x && x.length)) {
      problems.push({ path, message: 'Indica al menos una zona, nivel, tipo, uso, pasillo o código.' });
    }
  });
  if (def.then.filter((a) => a.action === 'allow').length && def.then.length > 1 && kind === 'validate'
      && def.then.some((a) => a.action === 'block' || a.action === 'require_approval')) {
    problems.push({ path: 'then', message: 'Una regla no puede permitir y bloquear a la vez.' });
  }
  return problems.length ? { ok: false, problems } : { ok: true, definition: def };
}

/** Nombres entre llaves dentro de un mensaje: "No cabe en {location.code}". */
export function placeholders(message: string): string[] {
  const out: string[] = [];
  // Recorrido simple, sin expresiones regulares: busca { ... }.
  let i = message.indexOf('{');
  while (i >= 0 && out.length < 20) {
    const j = message.indexOf('}', i + 1);
    if (j < 0) break;
    const key = message.slice(i + 1, j).trim();
    if (key.length > 0 && key.length <= 80) out.push(key);
    i = message.indexOf('{', j + 1);
  }
  return out;
}

/** Campos que usa una regla (para el editor y para saber qué leer). */
export function referencedFields(def: RuleDefinition): string[] {
  const out = new Set<string>();
  const walk = (n: Condition) => {
    if ('all' in n) n.all.forEach(walk);
    else if ('any' in n) n.any.forEach(walk);
    else if ('not' in n) walk(n.not);
    else out.add(n.field);
  };
  if (def.when) walk(def.when);
  return [...out];
}
