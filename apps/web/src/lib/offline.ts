// Cola de comandos sin conexión (IndexedDB).
//
// Cuando la pistola pierde señal, el comando se guarda con su llave de
// idempotencia y se manda solo al volver la red. Si el servidor lo rechaza
// (por ejemplo, otra persona ya surtió esa ubicación), queda marcado como
// fallido con el motivo, para que alguien lo revise: nunca se pierde en silencio.
//
// Además guarda una copia de las últimas respuestas de algunas consultas
// (las tareas asignadas, los flujos de la terminal): si la red se corta a
// mitad del surtido, el operador sigue viendo sus tareas y escaneando; lo que
// confirma se encola y se manda al volver la señal.
import { openDB, type IDBPDatabase } from 'idb';
import { locale, t } from './i18n';

export interface QueuedCommand {
  key: string;
  name: string;
  input: unknown;
  createdAt: number;
  status?: 'pending' | 'failed';
  error?: string;
  /** El servidor dijo que otra persona ya tomó o cerró lo mismo (no es un error de captura). */
  conflict?: boolean;
}

let dbPromise: Promise<IDBPDatabase> | null = null;
function db() {
  // Versión 2: agrega la copia local de consultas ("cache").
  dbPromise ??= openDB('almacen-abierto', 2, {
    upgrade(d) {
      if (!d.objectStoreNames.contains('queue')) d.createObjectStore('queue', { keyPath: 'key' });
      if (!d.objectStoreNames.contains('cache')) d.createObjectStore('cache');
    },
  });
  return dbPromise;
}

const listeners = new Set<() => void>();
export function onQueueChange(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
const notify = () => listeners.forEach((fn) => fn());

export async function enqueue(c: QueuedCommand) {
  await (await db()).put('queue', { ...c, status: 'pending' });
  notify();
}

export async function listQueue(): Promise<QueuedCommand[]> {
  return ((await (await db()).getAll('queue')) as QueuedCommand[]).sort((a, b) => a.createdAt - b.createdAt);
}

/** Descarta un comando de la cola local (solo existe en este dispositivo). */
export async function discard(key: string) {
  await (await db()).delete('queue', key);
  notify();
}

/** Ids de tareas que tienen algo pendiente de mandar (para no mostrarlas como libres sin red). */
export async function queuedTaskIds(): Promise<Set<string>> {
  const ids = new Set<string>();
  for (const c of await listQueue()) {
    const id = (c.input as { taskId?: string } | null)?.taskId;
    // Tomar una tarea no la termina: sigue a la vista para trabajarla.
    if (id && c.name !== 'task.claim' && c.status !== 'failed') ids.add(id);
  }
  return ids;
}

/** Comandos que el servidor rechazó por conflicto (otra persona tomó o cerró la tarea). */
export async function listConflicts(): Promise<QueuedCommand[]> {
  return (await listQueue()).filter((c) => c.status === 'failed' && c.conflict);
}

/**
 * Consulta con copia local: con red, pregunta al servidor y guarda la
 * respuesta; sin red (fetch lanza TypeError), devuelve la última copia.
 * `fromCache` avisa a la pantalla que está trabajando sin conexión.
 */
export async function cachedQuery<T>(name: string, input: unknown, run: () => Promise<T>): Promise<{ data: T; fromCache: boolean; savedAt?: number }> {
  const key = `${name}:${JSON.stringify(input)}`;
  try {
    const data = await run();
    await (await db()).put('cache', { data, savedAt: Date.now() }, key);
    return { data, fromCache: false };
  } catch (err) {
    if (!(err instanceof TypeError)) throw err; // el servidor contestó con un error: no se oculta
    const hit = (await (await db()).get('cache', key)) as { data: T; savedAt: number } | undefined;
    if (!hit) throw err;
    return { data: hit.data, fromCache: true, savedAt: hit.savedAt };
  }
}

let syncing = false;
/** Manda lo pendiente en orden. Se detiene al primer error de red. */
export async function syncQueue(): Promise<{ sent: number; failed: number }> {
  if (syncing || !navigator.onLine) return { sent: 0, failed: 0 };
  syncing = true;
  let sent = 0;
  let failed = 0;
  try {
    for (const c of await listQueue()) {
      if (c.status === 'failed') continue;
      let res: Response;
      try {
        res = await fetch(`/api/commands/${encodeURIComponent(c.name)}`, {
          method: 'POST', credentials: 'same-origin',
          headers: { 'content-type': 'application/json', 'x-almacen-csrf': '1', 'accept-language': locale() },
          body: JSON.stringify({ input: c.input, idempotencyKey: c.key }),
        });
      } catch {
        break; // sin red otra vez
      }
      if (res.ok || res.status === 202) {
        await (await db()).delete('queue', c.key);
        sent += 1;
      } else if (res.status === 401) {
        break; // la sesión venció: se reintenta al volver a entrar
      } else {
        const data = await res.json().catch(() => ({}));
        // 409 o "la tiene otra persona": alguien más trabajó lo mismo mientras no había red.
        const reason = data?.error?.details?.reason;
        const conflict = res.status === 409 || reason === 'task_taken' || reason === 'task_closed';
        await (await db()).put('queue', { ...c, status: 'failed', conflict, error: data?.error?.message ?? t('Error {status}', { status: res.status }) });
        failed += 1;
      }
    }
  } finally {
    syncing = false;
    notify();
  }
  return { sent, failed };
}

export function startAutoSync() {
  window.addEventListener('online', () => void syncQueue());
  const timer = window.setInterval(() => void syncQueue(), 20_000);
  void syncQueue();
  return () => window.clearInterval(timer);
}
