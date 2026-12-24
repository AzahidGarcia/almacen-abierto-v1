// Cola local en disco, una por equipo.
//
// Todo evento se escribe primero en disco y después se manda. Si no hay red,
// se queda en el archivo y se manda al volver, en el mismo orden.
// No se duplica nada: cada evento tiene un id único (uuid) y el servidor ignora
// los ids que ya recibió; además la cola no acepta dos veces el mismo id.
//
// Archivos en la carpeta de la cola:
//   <EQUIPO>.jsonl             eventos pendientes (uno por línea)
//   <EQUIPO>.rechazados.jsonl  eventos que el servidor rechazó por datos (para revisarlos)
//   <EQUIPO>.ordenes.json      bitácora corta de órdenes ejecutadas (para no repetirlas)
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { DeviceEvent } from '@almacen/device-contract';

/** Nombre de archivo seguro para un código de equipo (los códigos pueden traer / o espacios). */
export function fileBase(dir: string, deviceCode: string): string {
  const safe = deviceCode.replace(/[^A-Za-z0-9_.-]/g, '_');
  // Si se cambió algún carácter, se agrega un pedazo de hash para que "A/B" y "A_B" no choquen.
  const suffix = safe === deviceCode ? '' : `-${createHash('sha1').update(deviceCode).digest('hex').slice(0, 6)}`;
  return path.join(dir, safe + suffix);
}

/** Escribe un archivo completo de forma segura: primero a un temporal y luego se renombra. */
function writeAtomic(file: string, content: string) {
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, content);
  renameSync(tmp, file);
}

export class EventQueue {
  private readonly file: string;
  private readonly rejectedFile: string;
  private pending: DeviceEvent[] = [];
  private ids = new Set<string>();

  constructor(dir: string, deviceCode: string) {
    mkdirSync(dir, { recursive: true });
    const base = fileBase(dir, deviceCode);
    this.file = `${base}.jsonl`;
    this.rejectedFile = `${base}.rechazados.jsonl`;
    this.load();
  }

  /** Carga lo que quedó de la vez anterior (por ejemplo, si se fue la luz). */
  private load() {
    if (!existsSync(this.file)) return;
    for (const line of readFileSync(this.file, 'utf8').split('\n')) {
      if (!line.trim()) continue;
      try {
        const e = DeviceEvent.parse(JSON.parse(line));
        if (this.ids.has(e.id)) continue;
        this.ids.add(e.id);
        this.pending.push(e);
      } catch {
        // Una línea a medias (corte de luz a mitad de escritura): se ignora.
      }
    }
  }

  get size(): number { return this.pending.length; }

  /** Guarda un evento. Devuelve false si ya estaba (mismo id). */
  push(e: DeviceEvent): boolean {
    if (this.ids.has(e.id)) return false;
    appendFileSync(this.file, `${JSON.stringify(e)}\n`);
    this.ids.add(e.id);
    this.pending.push(e);
    return true;
  }

  /** Los primeros n pendientes, sin sacarlos. */
  peek(n: number): DeviceEvent[] {
    return this.pending.slice(0, n);
  }

  /** Saca los eventos que el servidor ya recibió y reescribe el archivo. */
  remove(ids: Iterable<string>): void {
    const gone = new Set(ids);
    if (gone.size === 0) return;
    this.pending = this.pending.filter((e) => !gone.has(e.id));
    for (const id of gone) this.ids.delete(id);
    writeAtomic(this.file, this.pending.map((e) => `${JSON.stringify(e)}\n`).join(''));
  }

  /** Aparta un evento que el servidor rechazó por sus datos, para que no tape la cola. */
  reject(e: DeviceEvent, reason: string): void {
    appendFileSync(this.rejectedFile, `${JSON.stringify({ motivo: reason, rechazadoEn: new Date().toISOString(), evento: e })}\n`);
    this.remove([e.id]);
  }
}

/** Una orden ya ejecutada: su resultado y si el servidor ya recibió la confirmación. */
export interface DoneCommand { id: string; ok: boolean; reason?: string; acked: boolean }

/**
 * Bitácora de órdenes. Sirve para:
 *   - no ejecutar dos veces la misma orden (si el servidor la vuelve a mandar
 *     porque no le llegó la confirmación), y
 *   - no repetir a ciegas una orden que estaba a medias cuando el gateway se
 *     reinició (por ejemplo, imprimir o desviar dos veces).
 */
export class CommandJournal {
  private readonly file: string;
  private done: DoneCommand[] = [];
  private inProgress: string | null = null;
  private static readonly KEEP = 500;

  constructor(dir: string, deviceCode: string) {
    mkdirSync(dir, { recursive: true });
    this.file = `${fileBase(dir, deviceCode)}.ordenes.json`;
    if (existsSync(this.file)) {
      try {
        const j = JSON.parse(readFileSync(this.file, 'utf8')) as { done?: DoneCommand[]; inProgress?: string | null };
        this.done = Array.isArray(j.done) ? j.done : [];
        this.inProgress = typeof j.inProgress === 'string' ? j.inProgress : null;
      } catch {}
    }
  }

  private save() {
    writeAtomic(this.file, JSON.stringify({ done: this.done, inProgress: this.inProgress }));
  }

  find(id: string): DoneCommand | undefined { return this.done.find((d) => d.id === id); }

  /** ¿Esta orden estaba a medias cuando el gateway se detuvo? */
  wasInterrupted(id: string): boolean { return this.inProgress === id; }

  /** Marca que la orden empieza (se guarda ANTES de tocar el equipo). */
  begin(id: string): void { this.inProgress = id; this.save(); }

  /** Guarda el resultado (todavía sin confirmar al servidor). */
  finish(id: string, result: { ok: boolean; reason?: string }): void {
    this.inProgress = null;
    this.done = this.done.filter((d) => d.id !== id);
    this.done.push({ id, ok: result.ok, reason: result.reason, acked: false });
    if (this.done.length > CommandJournal.KEEP) this.done = this.done.slice(-CommandJournal.KEEP);
    this.save();
  }

  markAcked(id: string): void {
    const d = this.find(id);
    if (d && !d.acked) { d.acked = true; this.save(); }
  }

  /** Resultados que aún no llegan al servidor (se reintentan). */
  unacked(): DoneCommand[] { return this.done.filter((d) => !d.acked); }
}
