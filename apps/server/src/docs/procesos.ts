// Documentación generada de los procesos del sistema (diseñador de procesos).
//
// docs/referencia/procesos.md trae cada proceso DE FÁBRICA (el que vale
// mientras una organización no publique el suyo): etapas con sus comandos,
// qué es obligatorio, disparadores, eventos, qué tiene efecto real y qué solo
// documenta, y su diagrama Mermaid. Sale del mismo catálogo y del mismo
// dibujo que usa el diseñador (modules/process-design.ts), así que no se
// desfasa: si alguien cambia el catálogo, "pnpm docs:check" falla hasta
// regenerar. Lo que una organización publica se documenta al publicar
// (columna doc_md y consulta view.process_versions).
import { PROCESSES, factoryDefinition, processDoc } from '../modules/process-design.js';
import { t } from '../idiomas/index.js';
import { avisoCorto } from './referencia.js';

/** docs/referencia/procesos.md */
export function buildProcessesReference(): string {
  // Los textos pasan por t(): también se arma en cada idioma (cli/docs.ts).
  const lines = [
    `# ${t('Procesos del sistema (referencia generada)')}`,
    '',
    ...avisoCorto(),
    t('Estos son los procesos de fábrica: los que valen mientras una organización no publique otra versión con el diseñador (pestaña "Procesos del sistema"). Cada etapa usa comandos que ya existen; desde el diseñador no se programa lógica.'),
    '',
    t('Cómo leer el diagrama: las cajas son etapas en orden (punteadas las opcionales, grises las apagadas), los hexágonos son disparadores automáticos y los paralelogramos son los eventos que salen a otros sistemas.'),
    '',
    t('La columna **Efecto** dice qué cambia de verdad al publicar y qué solo documenta. Con efecto real hoy:'),
    '',
    ...PROCESSES.flatMap((p) => [
      ...p.etapas.filter((s) => s.cableado).map((s) => `- ${t('{proceso}: etapa "{etapa}" (se lee en {donde}).', { proceso: t(p.nombre), etapa: t(s.nombre), donde: `\`${s.cableado!.donde}\`` })}`),
      ...p.disparadores.filter((d) => d.cableado).map((d) => `- ${t('{proceso}: disparador "{disparador}" (se lee en {donde}).', { proceso: t(p.nombre), disparador: t(d.nombre), donde: `\`${d.cableado!.donde}\`` })}`),
    ]),
    '',
    t('Ver el [manual técnico](../manuales/tecnico/estandar.md) (sección del diseñador) y [cumplimiento](../cumplimiento.md).'),
    '',
    `| ${t('Proceso')} | ${t('Id')} | ${t('Etapas')} | ${t('Disparadores')} | ${t('Eventos')} |`,
    '|---|---|---|---|---|',
    ...PROCESSES.map((p) => `| [${t(p.nombre)}](#proceso-${p.id.replace(/_/g, '-')}) | \`${p.id}\` | ${p.etapas.length} | ${p.disparadores.length} | ${p.eventos.length} |`),
    '',
  ];
  for (const p of PROCESSES) lines.push(`<a id="proceso-${p.id.replace(/_/g, '-')}"></a>`, '', processDoc(p, factoryDefinition(p), '##'));
  return `${lines.join('\n')}\n`;
}
