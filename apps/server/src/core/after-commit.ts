// Trabajo que corre DESPUÉS de confirmar la transacción de un comando.
//
// Sirve para revisiones que solo salen bien cuando ya se ven los cambios de
// otros comandos que corrían a la vez. Ejemplo: cerrar una ola cuando se
// surtió la última tarea. Si dos operadores confirman las dos últimas tareas
// al mismo tiempo, dentro de su transacción cada uno ve la del otro abierta.
// Antes se resolvía bloqueando la ola en cada surtido (y los 50 operadores
// hacían fila); ahora cada uno revisa otra vez después de confirmar, y el
// último en confirmar ya ve todo.
//
// Solo el bus (core/bus.ts) abre la lista para la transacción de un comando
// normal. En un ensayo o dentro de una importación no hay lista: afterCommit()
// regresa false y quien llama hace la revisión de siempre dentro de la
// transacción.
import type { Sql, Tx } from '../db/client.js';
import { logger } from '../obs/log.js';
import { trackError } from '../obs/errores.js';

type AfterCommitFn = (sql: Sql) => Promise<void>;
const pendingByTx = new WeakMap<object, AfterCommitFn[]>();

/** Lo llama el bus al abrir la transacción de un comando. */
export function openAfterCommit(tx: Tx): void {
  pendingByTx.set(tx, []);
}

/**
 * Pide correr fn después de confirmar la transacción tx (con una conexión
 * nueva, fuera de esa transacción). Devuelve false si esta transacción no lo
 * permite; entonces quien llama debe hacer el trabajo dentro de la transacción.
 */
export function afterCommit(tx: Tx, fn: AfterCommitFn): boolean {
  const list = pendingByTx.get(tx);
  if (!list) return false;
  list.push(fn);
  return true;
}

/**
 * Lo llama el bus después del commit. Un error aquí no deshace el comando (ya
 * quedó confirmado): se anota en la consola y se sigue.
 */
export async function runAfterCommit(tx: Tx, sql: Sql): Promise<void> {
  const list = pendingByTx.get(tx) ?? [];
  pendingByTx.delete(tx);
  for (const fn of list) {
    try {
      await fn(sql);
    } catch (err) {
      // Queda en el registro y en el rastreo de errores, con el código de rastreo del comando.
      logger.error('despues_del_commit_fallo', { error: err });
      trackError(sql, { source: 'servidor', level: 'error', orgId: null, code: 'after_commit', where: 'después del commit',
        message: err instanceof Error ? err.message : String(err), stack: err instanceof Error ? err.stack : null });
    }
  }
}
