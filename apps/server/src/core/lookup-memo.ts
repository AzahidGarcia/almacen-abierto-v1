// Memo de lecturas para el ensayo de un lote de importación.
//
// El ensayo de un lote corre el mismo comando miles de veces (una por fila) y
// cada fila vuelve a leer lo mismo: el almacén, la ubicación, el artículo, si
// la organización tiene reglas... Como cada ensayo se revierte, esas lecturas
// dan lo mismo en todas las filas, así que dentro de un lote basta leerlas una
// vez.
//
// Solo se activa con withLookupMemo() y solo para comandos que lo declaran
// (importable.memoLookups): comandos que no crean ni cambian lo que se
// recuerda. Fuera de eso, memoized() lee siempre de la base.
//
// Se guardan solo resultados que salieron bien: si una lectura falla (por
// ejemplo, "no encontré el artículo"), cada fila la repite y da su propio error.
import { AsyncLocalStorage } from 'node:async_hooks';

const memo = new AsyncLocalStorage<Map<string, unknown>>();

/** Corre fn con un memo nuevo; al terminar se descarta. */
export function withLookupMemo<T>(fn: () => Promise<T>): Promise<T> {
  return memo.run(new Map(), fn);
}

/** Devuelve lo recordado para `key` o lo lee con `load` (y lo recuerda si hay memo activo). */
export async function memoized<T>(key: string, load: () => Promise<T>): Promise<T> {
  const store = memo.getStore();
  if (!store) return load();
  if (store.has(key)) return store.get(key) as T;
  const value = await load();
  store.set(key, value);
  return value;
}
