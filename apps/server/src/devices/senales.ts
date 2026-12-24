// Avisos en memoria para la "espera larga" (long polling).
//
// Un equipo pide sus órdenes con GET /api/devices/commands?wait=25. Si no hay
// nada, la petición se queda esperando hasta 25 segundos. Cuando el WMS
// encola una orden para ese equipo (y la transacción ya se confirmó), avisa
// aquí y la petición contesta de inmediato.
//
// Esto vive en la memoria del proceso. Si el servidor corre en varias
// instancias, la que espera igual revisa la base cada segundo: el aviso solo
// hace que la respuesta llegue antes, no es la única forma de enterarse.

const waiters = new Map<string, Set<() => void>>();

/** Despierta a quien espera algo con esta llave (por ejemplo "device:<id>" o "user:<id>"). */
export function notify(key: string): void {
  const set = waiters.get(key);
  if (!set) return;
  waiters.delete(key);
  for (const wake of set) wake();
}

/** Espera un aviso con alguna de las llaves o hasta `ms` milisegundos. Devuelve true si hubo aviso. */
export function waitFor(keys: string[], ms: number, signal?: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (woke: boolean) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      for (const k of keys) {
        const set = waiters.get(k);
        set?.delete(wake);
        if (set && !set.size) waiters.delete(k);
      }
      signal?.removeEventListener('abort', onAbort);
      resolve(woke);
    };
    const wake = () => finish(true);
    const onAbort = () => finish(false);
    const timer = setTimeout(() => finish(false), ms);
    timer.unref?.();
    for (const k of keys) {
      let set = waiters.get(k);
      if (!set) waiters.set(k, (set = new Set()));
      set.add(wake);
    }
    signal?.addEventListener('abort', onAbort);
  });
}
