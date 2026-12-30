// Qué campos de cada consulta son texto del sistema y se traducen al responder.
//
// Hay textos que no pasan por t() al armarse: los que viven en constantes
// (flujos de fábrica, ajustes, catálogos) y los que un comando guardó en
// español (motivos, avisos, errores). core/queries.ts los traduce aquí, justo
// antes de responder; en la base siguen en español.
//
// NO se traduce lo que la app regresa al servidor para guardarlo: las
// definiciones que abre el diseñador (view.flows.definicion,
// view.processes…definicion, view.rule…definition) ni el valor de un ajuste.
// Si salieran traducidas, al guardar quedarían en otro idioma.
import { IDIOMA_BASE } from './nucleo.js';
import { idiomaActual, tGuardado } from './index.js';

/** Campos con motivos, notas y avisos, en cualquier consulta. Lo que escribió una persona no está en el catálogo y sale igual. */
const CAMPOS_GUARDADOS = new Set([
  'reason', 'note', 'nota', 'message', 'error', 'last_error', 'error_message', 'void_reason', 'remove_reason', 'cancel_reason', 'cancelReason', 'result_reason',
  'hold_reason', 'blocked_reason', 'frozen_reason', 'resolution', 'exception', 'exceptions', 'warnings', 'ruleWarnings', 'close_note', 'why',
]);

const PASOS_RF = ['label', 'optionLabels.*'];
/** Rutas de cada consulta: "a.b" entra a los objetos (y a cada elemento de una lista); "*" es cualquier campo. */
const RUTAS: Record<string, string[]> = {
  'view.rf_flows': ['title', 'done', 'setup.done', ...PASOS_RF.flatMap((c) => [`steps.${c}`, `setup.steps.${c}`])],
  'view.flows': ['title'],
  'view.flow_catalog': ['bases.title', 'commands.description'],
  'view.processes': ['procesos.nombre', 'procesos.descripcion', ...['etapas', 'disparadores'].flatMap((x) =>
    ['nombre', 'descripcion', 'crea', 'nota', 'cableado.alApagar'].map((c) => `procesos.fabrica.${x}.${c}`)), 'comandos.description'],
  'view.settings': ['label', 'description'],
  'view.permission_catalog': ['label', 'permissions.description'],
  'view.import_plan': ['label'],
  // Reglas instaladas desde una plantilla: nombre y descripción de fábrica. view.rule (lo que abre
  // el editor para guardar) no se traduce. Tampoco view.roles: la pantalla de roles guarda el nombre
  // tal como lo muestra, y un rol de fábrica quedaría con su nombre en otro idioma.
  'view.rules': ['name', 'description'],
  'view.view_prefs': ['views.roleName'],
  'view.rule_catalog': ['fields.label', 'dynamic.label', 'hooks.label', 'hooks.description', 'ops.*', 'actions.*', 'statuses.*',
    'templates.name', 'templates.description', 'templates.niche', 'templates.params.label'],
  'view.environment_compare': ['filas.titulo'],
  'view.pallet_pattern': ['source'],
  'view.yard_history': ['from_place', 'to_place'],
  'view.yard_moves': ['from_location', 'to_location'],
  'report.run': ['columns.label'],
};

/** Una sola palabra sin acentos puede ser un código ("quality"): esa no se toca en los campos guardados. */
const pareceCodigo = (s: string) => /^[\w.:-]+$/.test(s);

function porRuta(x: unknown, ruta: string[]): unknown {
  if (Array.isArray(x)) return x.map((y) => porRuta(y, ruta));
  if (!ruta.length) return typeof x === 'string' ? tGuardado(x) : x;
  if (!x || typeof x !== 'object' || x instanceof Date) return x;
  const [campo, ...resto] = ruta;
  const o = x as Record<string, unknown>;
  if (campo === '*') return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, porRuta(v, resto)]));
  return campo! in o ? { ...o, [campo!]: porRuta(o[campo!], resto) } : x;
}

/** Aquí adentro hay datos tal como se guardaron o como llegaron de otro sistema: no se tocan. */
const DATOS = new Set(['definicion', 'definition', 'before', 'after', 'body', 'input', 'value', 'default', 'mapping', 'config']);
/** Consultas que entregan los datos tal cual: el paquete entre ambientes y la bitácora de auditoría. */
const SIN_TRADUCIR = /^view\.(environment_export|audit)/;

function motivos(x: unknown, enCampo: boolean): unknown {
  if (typeof x === 'string') return enCampo && !pareceCodigo(x) ? tGuardado(x) : x;
  if (Array.isArray(x)) return x.map((y) => motivos(y, enCampo));
  if (!x || typeof x !== 'object' || x instanceof Date) return x;
  return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, DATOS.has(k) ? v : motivos(v, CAMPOS_GUARDADOS.has(k))]));
}

/** Traduce solo los motivos y avisos guardados (ver CAMPOS_GUARDADOS). */
export const traducirMotivos = (x: unknown): unknown => (idiomaActual() === IDIOMA_BASE ? x : motivos(x, false));

/** La respuesta de una consulta en el idioma de la petición. En español la regresa tal cual. */
export function traducirConsulta(nombre: string, resultado: unknown): unknown {
  if (idiomaActual() === IDIOMA_BASE || SIN_TRADUCIR.test(nombre)) return resultado;
  return traducirMotivos((RUTAS[nombre] ?? []).reduce((r, ruta) => porRuta(r, ruta.split('.')), resultado));
}
