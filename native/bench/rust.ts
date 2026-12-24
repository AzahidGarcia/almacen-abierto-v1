// Puente con el binario de Rust en modo "serve" (una petición JSON por línea).
// Lo usa la prueba de paridad: Node valida la entrada y el permiso (como el
// bus), Rust intenta el camino rápido y, si responde "camino normal", Node
// ejecuta el comando de siempre.
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createInterface } from 'node:readline';
import type { Services } from '../../apps/server/src/modules/index.js';
import type { Actor } from '../../apps/server/src/core/types.js';
import type { Move } from './comun.js';
import { alcance, caminoNormal, revisarEnMemoria, type Salida } from './variantes.js';

export class RustServe {
  private proc: ChildProcessWithoutNullStreams;
  private pendientes: ((linea: string) => void)[] = [];

  constructor(bin: string, url: string) {
    this.proc = spawn(bin, ['serve', url]);
    this.proc.stderr.on('data', (d) => process.stderr.write(d));
    createInterface({ input: this.proc.stdout }).on('line', (l) => this.pendientes.shift()?.(l));
  }

  /** Manda una petición y espera su línea de respuesta. */
  private pedir(peticion: unknown): Promise<string> {
    return new Promise((resolve) => {
      this.pendientes.push(resolve);
      this.proc.stdin.write(`${JSON.stringify(peticion)}\n`);
    });
  }

  async mover(services: Services, actor: Actor, raw: Move, modo: 'cliente' | 'funcion'): Promise<Salida> {
    const input = revisarEnMemoria(services, actor, raw);
    if (!input) return caminoNormal(services, actor, raw, 'entrada');
    const s = alcance(actor);
    const r = JSON.parse(await this.pedir({
      modo, org: actor.orgId, actorKind: actor.kind, actorId: actor.id, input, scopeWarehouses: s.warehouses, scopeOwners: s.owners,
    })) as { ok?: unknown; caminoNormal?: string };
    if ('ok' in r) return { result: r.ok, rapido: true };
    return caminoNormal(services, actor, raw, r.caminoNormal);
  }

  async cerrar() {
    this.proc.stdin.end();
    await new Promise((resolve) => this.proc.on('close', resolve));
  }
}
