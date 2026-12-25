// Ayudas del Diseñador de flujos: tipos de lo que manda el servidor y
// cambios sobre el borrador (mover, insertar, quitar pasos). Son funciones
// puras para poder probarlas sin pantalla (flowDraft.test.ts). La validación
// de verdad la hace el servidor (flow.validate); aquí solo se arma.

import { t } from './i18n';

export type StepInput = 'scan' | 'number' | 'text' | 'date' | 'choice';

export interface DesignStep {
  field: string;
  label: string;
  input: StepInput;
  optional?: boolean;
  options?: string[];
  optionLabels?: Record<string, string>;
  expect?: string;
  prefill?: string;
  default?: string | number;
  hidden?: boolean;
  confirmTwice?: boolean;
  showIf?: string;
  extra?: boolean;
  confirm?: boolean;
  fill?: string;
  validation?: { pattern?: string; min?: number; max?: number; maxLength?: number; message?: string };
}

export interface FlowDefinition {
  title: string;
  icon?: string;
  command: string;
  steps: DesignStep[];
  done?: string;
  requireScan?: boolean;
  reglas?: string[];
  escaneosQuitados?: { field: string; motivo: string }[];
  oculto?: boolean;
  basadoEn?: string;
}

export interface FlowProblem { nivel: 'error' | 'aviso'; codigo: string; mensaje: string; paso?: string; indice?: number }

export interface FlowRow {
  id: string; title: string; icon: string; command: string; taskKind: string | null;
  origen: 'fabrica' | 'organizacion' | 'almacen'; nuevo: boolean; oculto: boolean;
  version: number | null; borrador: number | null; ultima: number; definicion: FlowDefinition;
}

export interface CatalogField { name: string; type: string; required: boolean; enum: unknown[] | null; minimum: number | null; maximum: number | null; maxLength: number | null }
export interface CatalogCommand { name: string; description: string; permission: string; approval: boolean; destructive?: boolean; takesTask: boolean; takesWarehouse: boolean; fields: CatalogField[] }
export interface FlowCatalog {
  commands: CatalogCommand[];
  bases: { id: string; title: string; command: string; taskKind: string | null; setup: string | null }[];
  rules: { code: string; name: string; hook: string; status: string }[];
}

export interface WalkCost { screens: number; scans: number; keys: number }
export interface ValidationResult {
  ok: boolean; problemas: FlowProblem[]; mermaid: string | null; pasos: { caso: string; antes: WalkCost; ahora: WalkCost }[];
}

/** Mueve un paso de una posición a otra (sin cambiar el original). */
export function moveStep<T>(steps: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || from >= steps.length || to < 0 || to >= steps.length) return steps;
  const out = [...steps];
  const [s] = out.splice(from, 1);
  out.splice(to, 0, s!);
  return out;
}

/** Inserta un paso en la posición indicada. */
export function insertStep<T>(steps: T[], at: number, step: T): T[] {
  const out = [...steps];
  out.splice(Math.max(0, Math.min(at, out.length)), 0, step);
  return out;
}

/** Quita el paso de la posición indicada. */
export function removeStep<T>(steps: T[], at: number): T[] {
  return steps.filter((_, i) => i !== at);
}

/** Problemas que señalan a un paso (por campo o por posición). */
export function problemsFor(problems: FlowProblem[], step: DesignStep, index: number): FlowProblem[] {
  return problems.filter((p) => p.indice === index || (p.paso !== undefined && p.paso === step.field));
}

/** Paso nuevo con el tipo que corresponde al campo del comando. */
export function newStepFor(field: CatalogField | undefined, name: string): DesignStep {
  const input: StepInput = field?.enum ? 'choice' : field?.type === 'number' || field?.type === 'integer' ? 'number'
    : /Code$|^sku$|Number$/.test(name) ? 'scan' : /Date$/.test(name) ? 'date' : 'text';
  return {
    field: name, label: name, input, optional: field ? !field.required : true,
    ...(field?.enum ? { options: field.enum.map(String) } : {}),
  };
}

/** Condiciones que se pueden elegir en el editor de un paso (las mismas que entiende el motor de la pistola). */
export function conditionChoices(steps: DesignStep[], index: number, hasTask: boolean): { value: string; label: string }[] {
  const out = [
    { value: '', label: t('Siempre') },
    { value: 'item.lot', label: t('Si el artículo maneja lote') },
    { value: 'item.expiry', label: t('Si el artículo maneja caducidad') },
    { value: 'item.serial', label: t('Si el artículo maneja serie') },
    { value: 'item.catchWeight', label: t('Si el artículo es de peso variable') },
    { value: 'item.temperature', label: t('Si el artículo pide temperatura') },
  ];
  if (hasTask) out.push({ value: 'task.lot_code', label: t('Si la tarea trae lote') }, { value: 'task.catch_weight', label: t('Si la tarea es de peso variable') });
  for (const s of steps.slice(0, index)) {
    out.push({ value: s.field, label: t('Si se capturó "{label}"', { label: s.label }) }, { value: `!${s.field}`, label: t('Si "{label}" quedó vacío', { label: s.label }) });
    if (s.input === 'number') out.push({ value: `${s.field}>0`, label: t('Si "{label}" es mayor que cero', { label: s.label }) });
    if (s.expect) out.push({ value: t('changed:{field}', { field: s.field }), label: t('Si "{label}" no es lo que pedía la tarea', { label: s.label }) });
  }
  return out;
}
