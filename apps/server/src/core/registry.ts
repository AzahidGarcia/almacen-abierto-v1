// Registro central de comandos y consultas.
//
// La idea es la misma que usan los WMS grandes: cada acción vive en UN lugar,
// con un nombre ("inventory.move"), y todo el que quiera ejecutarla la llama
// por ese nombre: la pantalla, la API, la importación, los conectores y la IA.
//
// Capas de sobrescritura (de menor a mayor prioridad):
//   core   -> lo que trae almacen-abierto
//   plugin -> módulos opcionales (por ejemplo IA, conectores)
//   local  -> personalizaciones de quien instala
// Una capa superior puede agregar ganchos antes/después o reemplazar el
// handler. Nunca puede saltarse las validaciones del núcleo: el esquema de
// entrada, los permisos y las reglas de inventario se aplican igual.
import { z, type ZodType } from 'zod';
import { traducirCampos } from '../idiomas/index.js';
import type { ApprovalNeed, CommandContext, Layer, QueryContext, ScopeTarget } from './types.js';

const LAYER_ORDER: Record<Layer, number> = { core: 0, plugin: 1, local: 2 };

/**
 * Versión de la forma de extender comandos (before, after, replace y lo que
 * reciben). Si algún día cambia de forma incompatible, sube este número: una
 * extensión que declare otra versión no se carga y el servidor dice por qué,
 * en vez de romper un flujo en piso sin avisar.
 */
export const EXTENSION_API_VERSION = 1;

export interface CommandDefinition<I = any, O = any> {
  name: string;
  /** Qué hace, en lenguaje claro. Aparece en la UI, la API y los manuales. */
  description: string;
  input: ZodType<I, any>;
  /** Permiso requerido; por defecto el nombre del comando. */
  permission?: string;
  /** Almacén o dueño que toca, para revisar el alcance del usuario. */
  scope?: (input: I, ctx: CommandContext) => Promise<ScopeTarget> | ScopeTarget;
  /** Si devuelve algo, otra persona debe aprobar antes de ejecutar. */
  needsApproval?: (input: I, ctx: CommandContext) => Promise<ApprovalNeed | null> | ApprovalNeed | null;
  /** Cuenta para el límite de acciones destructivas por usuario. */
  destructive?: boolean;
  /** Se puede usar desde la importación masiva (plantilla + ensayo). */
  importable?: { entity: string; order: number; label: string };
  /**
   * El ensayo de un lote puede recordar entre filas las lecturas de
   * core/lookup-memo.ts (almacén, ubicación, artículo, reglas). Solo para
   * comandos que no crean ni cambian nada de eso.
   */
  memoLookups?: boolean;
  /**
   * Campos del resultado que son secretos de un solo uso (por ejemplo el token
   * de un equipo o una llave de API). Quien ejecuta los recibe una vez; en la
   * bitácora de comandos se guardan como "[oculto]", así que repetir el
   * comando con la misma llave de idempotencia tampoco los vuelve a mostrar.
   */
  secretResultFields?: string[];
  handler: (ctx: CommandContext, input: I) => Promise<O>;
}

export interface CommandExtension<I = any, O = any> {
  layer: Exclude<Layer, 'core'>;
  /** Versión de la API de extensiones para la que se escribió (opcional; ver EXTENSION_API_VERSION). */
  apiVersion?: number;
  /** Corre antes del handler; puede validar y lanzar error. */
  before?: (ctx: CommandContext, input: I) => Promise<void>;
  /** Corre después; recibe el resultado y puede devolver uno ampliado. */
  after?: (ctx: CommandContext, input: I, result: O) => Promise<O | void>;
  /** Reemplaza el handler; recibe el original por si quiere llamarlo. */
  replace?: (ctx: CommandContext, input: I, original: CommandDefinition<I, O>['handler']) => Promise<O>;
}

export interface QueryDefinition<I = any, O = any> {
  name: string;
  description: string;
  input: ZodType<I, any>;
  permission?: string;
  scope?: (input: I) => ScopeTarget;
  handler: (ctx: QueryContext, input: I) => Promise<O>;
}

interface RegisteredCommand {
  definition: CommandDefinition;
  extensions: CommandExtension[];
}

export class Registry {
  private commands = new Map<string, RegisteredCommand>();
  private queries = new Map<string, QueryDefinition>();
  /** Archivo que registró cada comando o consulta (lo usa la documentación generada). */
  private sources = new Map<string, string>();

  command<I, O>(def: CommandDefinition<I, O>): void {
    if (this.commands.has(def.name)) throw new Error(`El comando ${def.name} ya está registrado`);
    this.commands.set(def.name, { definition: def as CommandDefinition, extensions: [] });
    this.sources.set(def.name, callerFile());
  }

  query<I, O>(def: QueryDefinition<I, O>): void {
    if (this.queries.has(def.name)) throw new Error(`La consulta ${def.name} ya está registrada`);
    this.queries.set(def.name, def as QueryDefinition);
    this.sources.set(def.name, callerFile());
  }

  /**
   * Archivo de src/ que registró el comando o la consulta, por ejemplo
   * "modules/inbound.ts". La referencia generada (docs/referencia/comandos)
   * arma una página por archivo con esto. Vacío si no se pudo saber.
   */
  sourceOf(name: string): string {
    return this.sources.get(name) ?? '';
  }

  /** Agrega una capa (plugin o local) sobre un comando existente. */
  extend<I, O>(name: string, ext: CommandExtension<I, O>): void {
    const entry = this.commands.get(name);
    if (!entry) throw new Error(`No existe el comando ${name} para extender`);
    if (ext.apiVersion !== undefined && ext.apiVersion !== EXTENSION_API_VERSION) {
      throw new Error(`La extensión de ${name} se escribió para la versión ${ext.apiVersion} de la API de extensiones y este servidor usa la ${EXTENSION_API_VERSION}. Revisa las notas de la versión antes de activarla.`);
    }
    entry.extensions.push(ext as CommandExtension);
    entry.extensions.sort((a, b) => LAYER_ORDER[a.layer] - LAYER_ORDER[b.layer]);
  }

  getCommand(name: string): RegisteredCommand | undefined {
    return this.commands.get(name);
  }

  getQuery(name: string): QueryDefinition | undefined {
    return this.queries.get(name);
  }

  /** Capa efectiva: la más alta que tenga algo registrado. */
  effectiveLayer(name: string): Layer {
    const entry = this.commands.get(name);
    const last = entry?.extensions.at(-1);
    return last ? last.layer : 'core';
  }

  /**
   * Ejecuta el handler con sus capas: ganchos "before" en orden de capa,
   * el reemplazo de la capa más alta (o el original) y ganchos "after".
   */
  async runLayers(entry: RegisteredCommand, ctx: CommandContext, input: unknown): Promise<unknown> {
    for (const ext of entry.extensions) if (ext.before) await ext.before(ctx, input);
    const replacer = [...entry.extensions].reverse().find((e) => e.replace);
    let result = replacer?.replace
      ? await replacer.replace(ctx, input, entry.definition.handler)
      : await entry.definition.handler(ctx, input);
    for (const ext of entry.extensions) {
      if (ext.after) {
        const changed = await ext.after(ctx, input, result);
        if (changed !== undefined) result = changed;
      }
    }
    return result;
  }

  /** Descripción pública de comandos y consultas, con su JSON Schema, en el idioma de la petición. */
  describe() {
    const commands = [...this.commands.values()].map(({ definition: d, extensions }) => ({
      name: d.name,
      description: d.description,
      permission: d.permission ?? d.name,
      destructive: !!d.destructive,
      // true cuando el comando puede pedir la aprobación de otra persona.
      approval: !!d.needsApproval,
      importable: d.importable ?? null,
      layers: ['core', ...extensions.map((e) => e.layer)],
      input: toJsonSchema(d.input),
    }));
    const queries = [...this.queries.values()].map((q) => ({
      name: q.name,
      description: q.description,
      permission: q.permission ?? q.name,
      input: toJsonSchema(q.input),
    }));
    return traducirCampos({ commands: commands.sort((a, b) => a.name.localeCompare(b.name)), queries }, ['description', 'title', 'label']);
  }

  commandNames(): string[] {
    return [...this.commands.keys()].sort();
  }
}

/**
 * Primer archivo de la pila de llamadas que no es este registro: quien llamó a
 * command() o query(). Se lee del texto de la pila de un Error; solo se usa
 * para documentar, así que si el formato cambia se devuelve vacío.
 */
function callerFile(): string {
  const stack = new Error().stack ?? '';
  for (const line of stack.split('\n').slice(1)) {
    const m = /.*[\\/]src[\\/](.+?\.[jt]s):\d+:\d+/.exec(line); // el último "src/" de la ruta
    if (m && !m[1]!.endsWith('core/registry.ts') && !m[1]!.endsWith('core/registry.js')) return m[1]!.replace(/\\/g, '/');
  }
  return '';
}

/** JSON Schema de la entrada (lo usan la UI, la API, las plantillas y los manuales). */
export function toJsonSchema(schema: ZodType): Record<string, unknown> {
  return z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }) as Record<string, unknown>;
}
