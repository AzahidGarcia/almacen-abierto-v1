// Documentación generada de los flujos de la pistola.
//
// Los diagramas salen del mismo motor que corre la pistola (modules/rf-engine.ts
// a través de modules/flow-design.ts), así que no se desfasan: si alguien cambia
// un flujo de fábrica en ui.ts, "pnpm docs:check" falla hasta regenerar.
//
// Qué se genera:
//   docs/referencia/flujos-rf.md   todos los flujos de fábrica (los que corren
//                                  por defecto, sin diseño publicado), con sus
//                                  pantallas y diagrama
//   manual de usuario estándar     un trozo por sección (entre marcas
//                                  <!-- rf-diagrama-…:inicio --> y :fin) con el
//                                  diagrama de las pantallas de esos flujos
// Lo que una organización publica en su instalación con el Diseñador se
// documenta solo al publicar (consulta view.flow_doc y la columna doc_md).
import { BASE_FLOWS } from '../modules/ui.js';
import { buildGraph, flowDoc, toMermaid } from '../modules/flow-design.js';
import { t } from '../idiomas/index.js';
import { avisoCorto } from './referencia.js';

/** Marca del manual → flujos que dibuja (en el orden del manual). */
export const FLOW_REGIONS: Record<string, string[]> = {
  'rf-diagrama-recibir': ['receive', 'receive_pallet'],
  'rf-diagrama-rechazar': ['refuse'],
  'rf-diagrama-desconocido': ['receive_unknown'],
  'rf-diagrama-acomodar': ['putaway', 'putaway_pallet'],
  'rf-diagrama-surtir': ['pick', 'pick_cluster', 'pick_over', 'pick_empty', 'pick_damaged', 'pick_alternate', 'pick_substitute', 'pick_undo'],
  'rf-diagrama-reabastecer': ['replenish'],
  'rf-diagrama-contar': ['count'],
  'rf-diagrama-mover': ['move'],
  'rf-diagrama-tarimas': ['lpn_build', 'lpn_nest', 'lpn_move', 'lpn_close', 'lpn_dismantle'],
  'rf-diagrama-cargar': ['load'],
  'rf-diagrama-devoluciones': ['return_receive', 'return_inspect'],
  'rf-diagrama-traspaso': ['transfer_receive'],
  'rf-diagrama-kits': ['kit_stage', 'kit_build'],
  'rf-diagrama-caseta': ['yard_check_in'],
  'rf-diagrama-patiero': ['yard_move'],
  'rf-diagrama-inspeccion': ['inspect'],
};

/** Revisa que cada flujo de fábrica tenga su diagrama en el manual (y que no sobre ninguno). */
export function checkFlowRegions(): string[] {
  const listed = Object.values(FLOW_REGIONS).flat();
  const problems: string[] = [];
  for (const f of BASE_FLOWS) if (!listed.includes(f.id)) problems.push(`El flujo ${f.id} no tiene diagrama en el manual: agrégalo a FLOW_REGIONS en src/docs/flujos-rf.ts.`);
  for (const id of listed) if (!BASE_FLOWS.some((f) => f.id === id)) problems.push(`FLOW_REGIONS menciona el flujo ${id}, que ya no existe.`);
  return problems;
}

/** Trozo del manual: un diagrama plegable por flujo. */
export function buildFlowRegion(ids: string[]): string {
  const parts: string[] = [];
  for (const id of ids) {
    const f = BASE_FLOWS.find((x) => x.id === id)!;
    parts.push(
      '<details>',
      `<summary>Pantallas de "${f.title}" paso a paso (generado del motor de la pistola)</summary>`,
      '',
      '```mermaid',
      toMermaid(buildGraph(f)),
      '```',
      '',
      `Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#${anchor(f.id)}).`,
      '',
      '</details>',
      '',
    );
  }
  return parts.join('\n');
}

/** Ancla de GitHub de un encabezado "### 📥 Recibir (`receive`)": se arma con el id. */
function anchor(id: string): string {
  return `flujo-${id.replace(/_/g, '-')}`;
}

/** docs/referencia/flujos-rf.md */
export function buildFlowsReference(): string {
  // Los textos pasan por t(): también se arma en cada idioma (cli/docs.ts).
  const lines = [
    `# ${t('Flujos de la pistola (referencia generada)')}`,
    '',
    ...avisoCorto(),
    t('Estos son los flujos de fábrica: los que corre la pistola mientras no se publique otro diseño con el Diseñador de flujos. Cada diagrama sale del mismo motor que usa la pistola ({engine}), así que lo dibujado es lo que corre.', { engine: '`apps/server/src/modules/rf-engine.ts`' }),
    '',
    t('Cómo leer el diagrama: las cajas son pantallas, los rombos son condiciones (el paso solo se muestra si se cumple), las cajas dobles son el comando que se manda y las líneas punteadas son excepciones (no coincide, el servidor rechaza, botones como "Reportar faltante") o repeticiones (siguiente línea o tarea). Los atajos son los de fábrica (ajuste `ui.rf_speed`).'),
    '',
    t('Cuando una organización publica un diseño propio, su documentación se genera al publicar: consulta `view.flow_doc` o el botón "Documentación" del Diseñador. Ver el [manual de administración](../manuales/administracion/estandar.md) y el [manual técnico](../manuales/tecnico/estandar.md).'),
    '',
    `| ${t('Flujo')} | ${t('Id')} | ${t('Comando')} | ${t('Pantallas')} |`,
    '|---|---|---|---|',
    ...BASE_FLOWS.map((f) => `| ${f.icon} [${t(f.title)}](#${anchor(f.id)}) | \`${f.id}\` | \`${f.command}\` | ${f.steps.length} |`),
    '',
  ];
  for (const f of BASE_FLOWS) {
    lines.push(`<a id="${anchor(f.id)}"></a>`, '', flowDoc(f, '##'));
  }
  return `${lines.join('\n')}\n`;
}

