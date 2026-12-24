// Motor de pasos de las pantallas RF.
//
// ESTE ARCHIVO ESTÁ COPIADO TAL CUAL en dos lugares:
//   apps/server/src/modules/rf-engine.ts  (lo usan las pruebas y el conteo de pasos)
//   apps/web/src/rf/engine.ts             (lo usa la pistola)
// La prueba apps/server/test/rf-pasos.test.ts revisa que sean idénticos. Si
// cambias uno, copia el otro.
//
// Aquí se decide, sin hablar con el servidor, qué pantalla sigue: qué pasos
// no aplican al artículo (lote, caducidad, serie, peso, temperatura), cuáles
// se contestan solos (una sola opción, cantidad 1 de la tarea), qué llena una
// etiqueta GS1-128 de un solo escaneo y qué mensaje se muestra al terminar.
// Son funciones puras: no tienen estado ni hacen llamadas, por eso se pueden
// probar recorriendo cada flujo y contando pantallas, escaneos y teclazos.
//
// Nada de esto quita validaciones: el servidor revisa todo de nuevo al
// recibir el comando. Si el motor no sabe algo (sin red, artículo
// desconocido), muestra el paso: en la duda, se pregunta.

/** Lo que el motor necesita saber de un paso (el resto lo usa la pantalla). */
export interface EngineStep {
  field: string;
  label: string;
  input: 'scan' | 'number' | 'text' | 'date' | 'choice';
  optional?: boolean;
  options?: string[];
  optionLabels?: Record<string, string>;
  expect?: string;
  prefill?: string;
  default?: string | number;
  hidden?: boolean;
  confirmTwice?: boolean;
  /**
   * Condición para mostrar un paso opcional. Formas:
   *   item.lot | item.expiry | item.serial | item.catchWeight | item.temperature
   *        → el artículo escaneado lo maneja (si no se sabe, se muestra)
   *   task.<campo>   → la tarea trae ese dato (por ejemplo task.lot_code)
   *   <campo>        → ya se capturó ese campo
   *   !<campo>       → ese campo quedó vacío
   *   <campo>=a|b    → el campo vale a o b
   *   <campo>>0      → el campo es un número mayor que cero
   *   changed:<campo> → lo capturado no es lo que esperaba la tarea
   */
  showIf?: string;
  /** Dato de excepción: solo aparece si la persona toca "Más datos". */
  extra?: boolean;
  /** Confirmación deliberada: nunca se contesta sola aunque tenga una sola opción. */
  confirm?: boolean;
  /** Valor sugerido tomado del artículo escaneado: item.expectedQty, item.lotCode o item.expiryDate. */
  fill?: string;
  /** Revisión extra del valor en la pistola (la pone el Diseñador de flujos; el servidor revisa de nuevo). */
  validation?: StepValidation;
}

/**
 * Revisión de un valor capturado antes de seguir. Es una ayuda para la
 * persona en piso: el comando del servidor vuelve a validar todo.
 *   pattern   → expresión regular que debe cumplir (por ejemplo ^A-\\d{2}-)
 *   min / max → rango para cantidades
 *   maxLength → largo máximo del texto
 *   message   → texto a mostrar si no cumple (si no, se arma uno)
 */
export interface StepValidation {
  pattern?: string;
  min?: number;
  max?: number;
  maxLength?: number;
  message?: string;
}

/** Revisa un valor contra la validación del paso. Regresa el mensaje si no cumple, o null. */
export function checkValue(step: EngineStep, value: string): string | null {
  const v = step.validation;
  if (!v || value === '') return null;
  const fail = (why: string) => v.message ?? `${step.label}: ${why}`;
  if (v.maxLength !== undefined && value.length > v.maxLength) return fail(`máximo ${v.maxLength} caracteres.`);
  if (step.input === 'number' && (v.min !== undefined || v.max !== undefined)) {
    const n = Number(value);
    if (Number.isNaN(n)) return fail('debe ser un número.');
    if (v.min !== undefined && n < v.min) return fail(`mínimo ${v.min}.`);
    if (v.max !== undefined && n > v.max) return fail(`máximo ${v.max}.`);
  }
  if (v.pattern) {
    let re: RegExp | null = null;
    try {
      re = new RegExp(v.pattern);
    } catch {
      return null; // un patrón mal escrito no debe frenar el piso (el diseñador ya lo rechaza)
    }
    if (!re.test(value)) return fail('no tiene la forma esperada.');
  }
  return null;
}

export interface EngineFlow {
  id: string;
  steps: EngineStep[];
  taskKind?: string;
  linesField?: string;
  repeat?: boolean;
  setup?: { steps: EngineStep[]; done?: string };
  /** Mensaje al terminar, con {campo}; ver renderDone. */
  done?: string;
}

/**
 * Atajos de velocidad. Cada almacén los ajusta con el ajuste multinivel
 * ui.rf_speed (organización o almacén, y por flujo).
 */
export interface RfSpeed {
  /** Oculta pasos opcionales que no aplican (lote si el artículo no lleva lote, etc.). */
  skipIrrelevant: boolean;
  /** Los datos de excepción (daño, unidad, notas) quedan detrás del botón "Más datos". */
  extrasOnDemand: boolean;
  /** Una etiqueta GS1-128 llena artículo, lote, caducidad, serie y cantidad de un escaneo. */
  gs1: boolean;
  /** Si la tarea pide 1 pieza, escanear el artículo basta: no se pregunta la cantidad. */
  qtyOneAuto: boolean;
  /** Acepta la cantidad de la tarea sin pantalla (la cantidad parcial va en "Más datos"). */
  skipPrefilledQty: boolean;
  /** Un paso de elección con una sola opción se contesta solo (salvo confirmaciones). */
  autoSingleChoice: boolean;
  /** Al terminar una tarea, toma sola la siguiente de la ruta. */
  chainNextTask: boolean;
}

/** Como funcionaba la pistola antes de los atajos: sirve para comparar. */
export const SPEED_OFF: RfSpeed = {
  skipIrrelevant: false, extrasOnDemand: false, gs1: false, qtyOneAuto: false,
  skipPrefilledQty: false, autoSingleChoice: false, chainNextTask: false,
};

/** Valores por defecto recomendados. */
export const SPEED_DEFAULT: RfSpeed = {
  skipIrrelevant: true, extrasOnDemand: true, gs1: true, qtyOneAuto: true,
  skipPrefilledQty: false, autoSingleChoice: true, chainNextTask: true,
};

/** Forma guardada del ajuste: valores generales y cambios por flujo. */
export interface SpeedSetting extends Partial<RfSpeed> {
  flows?: Record<string, Partial<RfSpeed>>;
}

/** Atajos que aplican a un flujo: por defecto ← generales ← los del flujo. */
export function speedFor(setting: SpeedSetting | null | undefined, flowId: string): RfSpeed {
  const { flows, ...general } = setting ?? {};
  return { ...SPEED_DEFAULT, ...general, ...(flows?.[flowId] ?? {}) };
}

/** Lo que el servidor dice del artículo escaneado (consulta view.rf_scan). */
export interface ItemInfo {
  sku: string;
  /** Piezas por unidad escaneada (una caja de 12 → 12). */
  factor: number;
  lot: boolean;
  expiry: boolean;
  serial: boolean;
  catchWeight: boolean;
  temperature: boolean;
  /** Pendiente de recibir en el ASN del recibo, si hay. */
  expectedQty?: number | null;
  lotCode?: string | null;
  expiryDate?: string | null;
}

/** Estado de la línea que se está capturando. */
export interface LineState {
  values: Record<string, string>;
  task: Record<string, unknown> | null;
  /** null = no se sabe (sin red o todavía no se escanea el artículo). */
  item: ItemInfo | null;
  /** La persona tocó "Más datos": se muestran todos los pasos. */
  extras: boolean;
  speed: RfSpeed;
}

const filled = (v: unknown) => v !== undefined && v !== null && v !== '';

/** Revisa la condición showIf de un paso. */
export function conditionHolds(cond: string, st: LineState, steps: EngineStep[]): boolean {
  if (cond.startsWith('item.')) {
    if (!st.item) return true; // no se sabe: se pregunta
    return Boolean((st.item as unknown as Record<string, unknown>)[cond.slice(5)]);
  }
  if (cond.startsWith('task.')) {
    if (!st.task) return true;
    const v = st.task[cond.slice(5)];
    return filled(v) && v !== false;
  }
  if (cond.startsWith('changed:')) {
    const field = cond.slice(8);
    const step = steps.find((s) => s.field === field);
    const expected = step?.expect && st.task ? st.task[step.expect] : undefined;
    if (!filled(expected)) return true;
    return String(st.values[field] ?? '') !== String(expected);
  }
  if (cond.startsWith('!')) return !filled(st.values[cond.slice(1)]);
  const gt = /^(\w+)>0$/.exec(cond);
  if (gt) return Number(st.values[gt[1]!] ?? 0) > 0;
  const eq = /^(\w+)=(.+)$/.exec(cond);
  if (eq) return eq[2]!.split('|').includes(String(st.values[eq[1]!] ?? ''));
  return filled(st.values[cond]);
}

/** ¿Se le muestra (o se le pide) este paso a la persona? */
export function isVisible(step: EngineStep, st: LineState, steps: EngineStep[]): boolean {
  if (step.hidden) return false;
  if (step.extra && st.speed.extrasOnDemand && !st.extras) return false;
  if (step.showIf && st.speed.skipIrrelevant && !conditionHolds(step.showIf, st, steps)) return false;
  return true;
}

/** Valor que se propone en la pantalla (la persona solo presiona Enter). */
export function suggested(step: EngineStep, st: LineState): string | undefined {
  const own = st.values[step.field];
  if (filled(own)) return own;
  if (step.fill?.startsWith('item.') && st.item) {
    const v = (st.item as unknown as Record<string, unknown>)[step.fill.slice(5)];
    if (filled(v)) return String(v);
  }
  if (step.prefill && st.task && filled(st.task[step.prefill])) return String(st.task[step.prefill]);
  if (filled(step.default)) return String(step.default);
  return undefined;
}

/** Valor que se acepta sin pantalla, o undefined si hay que preguntar. */
export function autoAnswer(step: EngineStep, st: LineState): string | undefined {
  if (st.extras) return undefined; // con "Más datos" se pregunta todo
  if (step.input === 'choice' && step.options?.length === 1 && st.speed.autoSingleChoice && !step.confirm) return step.options[0];
  if (step.input === 'number' && step.prefill && st.task && !step.confirmTwice) {
    const v = st.task[step.prefill];
    if (!filled(v)) return undefined;
    if (st.speed.skipPrefilledQty) return String(v);
    if (st.speed.qtyOneAuto && Number(v) === 1) return String(v);
  }
  return undefined;
}

/**
 * Busca la siguiente pantalla después de la posición `from` (-1 = desde el
 * inicio). Los pasos que se contestan solos se agregan a los valores. Regresa
 * index null cuando ya no hay nada que preguntar (hay que mandar el comando).
 */
export function nextIndex(steps: EngineStep[], st: LineState, from: number): { index: number | null; values: Record<string, string> } {
  const values = { ...st.values };
  for (let i = from + 1; i < steps.length; i++) {
    const step = steps[i]!;
    const cur = { ...st, values };
    if (!isVisible(step, cur, steps)) continue;
    if (filled(values[step.field]) && values[`${step.field}@scan`]) continue; // ya lo llenó una etiqueta GS1
    const auto = autoAnswer(step, cur);
    if (auto !== undefined) {
      values[step.field] = auto;
      continue;
    }
    return { index: i, values };
  }
  return { index: null, values };
}

/** ¿Después de este paso hay que preguntar al servidor por el artículo? */
export function needsItemInfo(steps: EngineStep[], field: string): boolean {
  if (field !== 'sku') return false;
  return steps.some((s) => s.showIf?.startsWith('item.') || s.fill?.startsWith('item.'));
}

// ---------------------------------------------------------------------
// Etiquetas GS1-128 (las que traen las cajas y tarimas de proveedor).
// Una etiqueta trae varios datos pegados, cada uno con su "identificador
// de aplicación" (AI): (01) GTIN, (10) lote, (17) caducidad AAMMDD, (21)
// serie, (30)/(37) cantidad, (00) SSCC de la tarima. Se aceptan con
// paréntesis, como se imprimen, o en crudo como las manda la pistola
// (con el carácter GS 0x1D entre campos de largo variable).
// ---------------------------------------------------------------------

export interface Gs1Data {
  gtin?: string;
  lot?: string;
  expiry?: string;   // AAAA-MM-DD
  serial?: string;
  qty?: string;
  sscc?: string;
}

/** Largo fijo de los AI que se usan; los demás son de largo variable. */
const GS1_FIXED: Record<string, number> = { '00': 18, '01': 14, '02': 14, '11': 6, '13': 6, '15': 6, '17': 6 };
const GS1_VARIABLE = new Set(['10', '21', '30', '37']);
const GS = '\u001d';

/** Fecha GS1 AAMMDD → AAAA-MM-DD. Día 00 = último día del mes. */
function gs1Date(v: string): string | undefined {
  if (!/^\d{6}$/.test(v)) return undefined;
  const year = 2000 + Number(v.slice(0, 2));
  const month = Number(v.slice(2, 4));
  let day = Number(v.slice(4, 6));
  if (month < 1 || month > 12) return undefined;
  if (day === 0) day = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Lee una etiqueta GS1-128. Regresa null si no es una (un código normal). */
export function parseGs1(raw: string): Gs1Data | null {
  let text = raw.trim();
  if (text.startsWith(']C1') || text.startsWith(']d2') || text.startsWith(']Q3')) text = text.slice(3);
  const parts: [string, string][] = [];
  if (text.startsWith('(')) {
    // Con paréntesis: (01)07501234567890(10)L-1
    const re = /\((\d{2})\)([^(]*)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) parts.push([m[1]!, m[2]!.replace(GS, '')]);
    if (!parts.length) return null;
  } else {
    // En crudo: solo si empieza con un AI conocido y trae al menos dos datos o un GS.
    if (!/^\d{2}/.test(text) || !(text.slice(0, 2) in GS1_FIXED || GS1_VARIABLE.has(text.slice(0, 2)))) return null;
    let i = 0;
    while (i < text.length) {
      const ai = text.slice(i, i + 2);
      i += 2;
      const fixed = GS1_FIXED[ai];
      if (fixed) {
        parts.push([ai, text.slice(i, i + fixed)]);
        i += fixed;
      } else if (GS1_VARIABLE.has(ai)) {
        const end = text.indexOf(GS, i);
        parts.push([ai, text.slice(i, end === -1 ? text.length : end)]);
        i = end === -1 ? text.length : end;
      } else {
        return null; // AI que no conocemos: mejor tratarlo como código normal
      }
      if (text[i] === GS) i++;
    }
    // Un número de 16 dígitos que empieza con 01 podría ser un código normal: pide al menos dos datos.
    if (parts.length < 2 && !raw.includes(GS)) return null;
  }
  const out: Gs1Data = {};
  for (const [ai, v] of parts) {
    if (ai === '01' || ai === '02') out.gtin = /^\d{14}$/.test(v) ? v : undefined;
    else if (ai === '10') out.lot = v || undefined;
    else if (ai === '17') out.expiry = gs1Date(v);
    else if (ai === '21') out.serial = v || undefined;
    else if (ai === '30' || ai === '37') out.qty = /^\d{1,8}$/.test(v) ? String(Number(v)) : undefined;
    else if (ai === '00') out.sscc = /^\d{18}$/.test(v) ? v : undefined;
  }
  return Object.values(out).some(filled) ? out : null;
}

/** GTIN-14 que empieza con 0 → EAN-13 (como suelen darse de alta los códigos). */
export function gtinToBarcode(gtin: string): string {
  return gtin.length === 14 && gtin.startsWith('0') ? gtin.slice(1) : gtin;
}

/**
 * Qué campos del flujo llena una etiqueta GS1 escaneada en el paso `field`.
 * Solo llena campos que existen en el flujo y que no se han capturado.
 */
export function gs1Values(data: Gs1Data, steps: EngineStep[], field: string, values: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  const has = (f: string) => steps.some((s) => s.field === f) && !filled(values[f]);
  if (field === 'lpnCode' || field === 'parentLpnCode') {
    if (data.sscc) out[field] = data.sscc;
    return out;
  }
  if (data.gtin && field === 'sku') out.sku = gtinToBarcode(data.gtin);
  if (data.lot && has('lotCode')) out.lotCode = data.lot;
  if (data.expiry && has('expiryDate')) out.expiryDate = data.expiry;
  if (data.serial && has('serial')) out.serial = data.serial;
  if (data.qty && has('qty')) out.qty = data.qty;
  if (data.sscc && has('lpnCode')) out.lpnCode = data.sscc;
  return out;
}

// ---------------------------------------------------------------------
// Mensaje al terminar.
// ---------------------------------------------------------------------

/**
 * Llena una plantilla como "Movidas {result.qty|qty} pzas de {fromLocationCode} a {toLocationCode}".
 * - {a|b} usa a, y si está vacío, b.
 * - [ ... ] es un trozo opcional: se quita si algún dato de adentro falta.
 * Si falta un dato fuera de los corchetes, regresa null (se muestra "Hecho.").
 */
export function renderDone(template: string, data: Record<string, unknown>, labelOf?: (field: string, value: string) => string): string | null {
  const fill = (part: string): string | null => {
    let missing = false;
    const text = part.replace(/\{([^}]+)\}/g, (_, names: string) => {
      for (const name of names.split('|')) {
        const v = data[name.trim()];
        if (filled(v)) {
          const s = String(v);
          return labelOf ? labelOf(name.trim().replace(/^(task|result)\./, ''), s) : s;
        }
      }
      missing = true;
      return '';
    });
    return missing ? null : text;
  };
  const withOptional = template.replace(/\[([^\]]*)\]/g, (_, inner: string) => fill(inner) ?? '');
  return fill(withOptional);
}

// ---------------------------------------------------------------------
// Recorrido simulado: cuenta pantallas, escaneos y teclazos de un flujo.
// Usa las mismas funciones que la pistola, así el conteo no se separa de
// lo que la persona vive en piso.
// ---------------------------------------------------------------------

export interface WalkScenario {
  task?: Record<string, unknown> | null;
  item?: ItemInfo | null;
  /**
   * Respuestas distintas a la sugerida, por campo:
   *   'skip'      → toca Saltar
   *   'mismatch'  → escanea algo distinto, ve el aviso y vuelve a escanear
   *   'gs1:<etiqueta>' → escanea una etiqueta GS1-128
   *   cualquier otro texto → lo teclea (cantidad parcial, por ejemplo)
   */
  answers?: Record<string, string>;
  /** Toca "Más datos" antes de empezar. */
  extras?: boolean;
  /** La tarea llegó sola al terminar la anterior (ya en ritmo). */
  chained?: boolean;
  /**
   * Excepción por botón: después de contestar `after` (null = al llegar a la
   * primera pantalla) toca `taps` botones, teclea `typed` y la línea termina.
   */
  exception?: { after: string | null; taps: number; typed?: string };
  /** Botones que se tocan además del camino (por ejemplo "Ubicación llena" antes de escanear otra). */
  extraTaps?: number;
}

export interface WalkCost {
  screens: number;
  scans: number;
  keys: number;
  /** Campos tecleados a mano que no son cantidades (motivos, notas). */
  typedFields: number;
}

/** Recorre el camino de una línea (o tarea) y cuenta lo que cuesta. */
export function walk(flow: EngineFlow, scenario: WalkScenario, speed: RfSpeed): WalkCost {
  const cost: WalkCost = { screens: 0, scans: 0, keys: 0, typedFields: 0 };
  const steps = flow.steps;
  let st: LineState = { values: {}, task: scenario.task ?? null, item: null, extras: !!scenario.extras, speed };
  // Elegir la tarea en la lista (si no llegó sola).
  if (flow.taskKind && !(speed.chainNextTask && scenario.chained)) {
    cost.screens++;
    cost.keys++;
  }
  if (scenario.extras) cost.keys++; // tocar "Más datos"
  cost.keys += scenario.extraTaps ?? 0;
  let { index, values } = nextIndex(steps, st, -1);
  st = { ...st, values };
  if (scenario.exception && scenario.exception.after === null && index !== null) {
    cost.screens++;
    cost.keys += scenario.exception.taps + (scenario.exception.typed ? scenario.exception.typed.length + 1 : 0);
    return cost;
  }
  while (index !== null) {
    const step = steps[index]!;
    const answer = scenario.answers?.[step.field];
    const sug = suggested(step, st);
    const rounds = step.confirmTwice ? 2 : 1;
    // Un paso opcional que sí aplica (lote de un artículo con lote) se contesta; los demás se saltan.
    const relevant = !!step.showIf && conditionHolds(step.showIf, st, steps);
    const expected = step.expect && st.task ? st.task[step.expect] : undefined;
    let value = sug ?? '';
    for (let r = 0; r < rounds; r++) {
      cost.screens++;
      if (answer === 'skip' || (step.optional && answer === undefined && sug === undefined && !relevant)) {
        cost.keys++;
        value = '';
        break;
      }
      if (step.input === 'scan') {
        if (answer === 'mismatch') cost.scans += 2;
        else cost.scans++;
        if (answer === 'mismatch') value = 'OTRO';
        else if (answer && !answer.startsWith('gs1:')) value = answer;
        else value = filled(expected) ? String(expected) : (sug ?? `${step.field}-ok`);
        if (answer?.startsWith('gs1:') && speed.gs1) {
          const data = parseGs1(answer.slice(4));
          if (data) {
            const extra = gs1Values(data, steps, step.field, st.values);
            for (const [k, v] of Object.entries(extra)) {
              st.values = { ...st.values, [k]: v, [`${k}@scan`]: '1' };
            }
            value = extra[step.field] ?? value;
          }
        }
      } else if (step.input === 'number' || step.input === 'date') {
        if (answer !== undefined) {
          cost.keys += answer.replace(/\D/g, '').length + 1;
          value = answer;
        } else if (sug !== undefined) {
          cost.keys++;
        } else {
          const typed = step.input === 'date' ? '20270131' : '12';
          cost.keys += typed.length + 1;
          value = typed;
        }
      } else if (step.input === 'choice') {
        cost.keys++;
        value = answer ?? sug ?? step.options?.[0] ?? '';
      } else {
        const typed = answer ?? sug ?? 'nota';
        cost.keys += typed.length + 1;
        cost.typedFields++;
        value = typed;
      }
    }
    st = { ...st, values: { ...st.values, [step.field]: value } };
    if (step.field === 'sku' && scenario.item !== undefined) st = { ...st, item: scenario.item };
    if (scenario.exception && scenario.exception.after === step.field) {
      cost.keys += scenario.exception.taps + (scenario.exception.typed ? scenario.exception.typed.length + 1 : 0);
      return cost;
    }
    ({ index, values } = nextIndex(steps, st, index));
    st = { ...st, values };
  }
  if (flow.linesField) cost.keys++; // "Terminar conteo"
  return cost;
}

// ---------------------------------------------------------------------
// Armar el comando al terminar una línea.
// Lo usan la pistola del navegador (RfRunner.tsx) y la terminal de texto
// (apps/terminal): así las dos mandan exactamente la misma entrada con los
// mismos datos. Si cambias cómo se arma el comando, cámbialo aquí.
// ---------------------------------------------------------------------

/** Texto en español para opciones conocidas de pasos de elección. */
export const CHOICE_LABEL: Record<string, string> = {
  good: 'Buen estado', opened: 'Abierto', damaged: 'Dañado',
  restock: 'Reacomodar', recondition: 'Reacondicionar', rtv: 'Devolver a proveedor', quarantine: 'Cuarentena', destroy: 'Destruir',
};

/** Texto en español de un valor de elección: el del flujo, el conocido o el valor tal cual. */
export function choiceLabel(steps: EngineStep[], field: string, value: string): string {
  return steps.find((s) => s.field === field)?.optionLabels?.[value] ?? CHOICE_LABEL[value] ?? value;
}

/** Copia un objeto con prefijo en las llaves: { qty: 1 } → { 'task.qty': 1 }. */
export function prefixed(obj: Record<string, unknown> | null | undefined, prefix: string): Record<string, unknown> {
  return Object.fromEntries(Object.entries(obj ?? {}).map(([k, v]) => [`${prefix}${k}`, v]));
}

/** Lo que se necesita para armar el comando de una línea terminada. */
export interface CommandParts {
  flowId: string;
  /** Pasos en pantalla: los del paso previo (abrir recibo) si inSetup. */
  steps: EngineStep[];
  values: Record<string, string>;
  task: Record<string, unknown> | null;
  /** true mientras se captura el paso previo (por ejemplo abrir el recibo). */
  inSetup: boolean;
  /** Conteo: el comando lleva todas las líneas en este campo. */
  linesField?: string;
  lines?: Record<string, unknown>[];
  /** Código del almacén, solo si el comando recibe warehouseCode (si no, null). */
  warehouseCode?: string | null;
  /** Campos tecleados a mano (no escaneados). */
  typed?: Record<string, boolean>;
  /** Paso previo ya hecho: campo del comando donde va su id (receiptId) y el id. */
  setupInputField?: string;
  setupId?: string | null;
}

/** Una línea de conteo con lo capturado (cantidades como número). */
export function countLine(steps: EngineStep[], values: Record<string, string>): Record<string, unknown> {
  const line: Record<string, unknown> = {};
  for (const s of steps) {
    const v = values[s.field] ?? s.default;
    if (v !== undefined && v !== '') line[s.field] = s.input === 'number' ? Number(v) : v;
  }
  return line;
}

/**
 * Entrada del comando (payload) y los datos para el mensaje al terminar
 * (summary: lo capturado, la tarea como task.* y lineCount).
 */
export function buildCommandInput(p: CommandParts): { payload: Record<string, unknown>; summary: Record<string, unknown> } {
  const input: Record<string, unknown> = {};
  for (const s of p.steps) {
    const v = p.values[s.field] ?? s.default ?? (s.prefill && p.task ? p.task[s.prefill] : undefined);
    if (v !== undefined && v !== null && v !== '') input[s.field] = s.input === 'number' ? Number(v) : v;
  }
  let payload: Record<string, unknown> = input;
  const lines = p.lines ?? [];
  if (!p.inSetup && p.linesField) payload = { [p.linesField]: lines };
  if (p.warehouseCode) payload.warehouseCode = p.warehouseCode;
  // En recepción, un artículo tecleado (no escaneado) queda registrado como "el código no leyó".
  if (!p.inSetup && p.flowId === 'receive' && p.typed?.sku) {
    payload.keyed = true;
    payload.keyedReason = 'Tecleado en RF';
  }
  if (p.task && !p.inSetup) payload.taskId = p.task.id;
  if (p.setupId && !p.inSetup && p.setupInputField) payload[p.setupInputField] = p.setupId;
  const summary = { ...prefixed(p.task, 'task.'), ...input, lineCount: lines.length };
  return { payload, summary };
}

/**
 * Mensaje al terminar ("Movidas 12 pzas de A-01 a B-02"): la plantilla del
 * flujo con lo capturado y lo que regresó el servidor como result.*.
 */
export function doneMessage(template: string | undefined, steps: EngineStep[], data: Record<string, unknown>, fromServer: Record<string, unknown> | null): string | null {
  if (!template) return null;
  const all = { ...prefixed(fromServer, 'result.'), ...data };
  return renderDone(template, all, (field, value) => choiceLabel(steps, field, value));
}
