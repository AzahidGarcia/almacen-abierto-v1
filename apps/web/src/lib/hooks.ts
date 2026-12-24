import { useCallback, useEffect, useState } from 'react';
import { query } from './api';
import { cachedQuery } from './offline';

/** Carga una consulta y la vuelve a cargar cuando cambian sus dependencias. */
export function useQuery<T = Record<string, unknown>[]>(name: string, input: unknown, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const key = JSON.stringify(input);
  const reload = useCallback(async () => {
    if (!enabled) return;
    try {
      setError(null);
      setData(await query<T>(name, JSON.parse(key)));
    } catch (e) {
      setError(e as Error);
    }
  }, [name, key, enabled]);
  useEffect(() => void reload(), [reload]);
  return { data, error, reload };
}

/**
 * Como useQuery, pero guarda la última respuesta en el dispositivo: si se va
 * la red, devuelve esa copia (para la terminal de piso).
 */
export function useCachedQuery<T = Record<string, unknown>[]>(name: string, input: unknown, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const key = JSON.stringify(input);
  const reload = useCallback(async () => {
    if (!enabled) return;
    try {
      setError(null);
      const parsed = JSON.parse(key);
      const out = await cachedQuery<T>(name, parsed, () => query<T>(name, parsed));
      setData(out.data);
      setFromCache(out.fromCache);
    } catch (e) {
      setError(e as Error);
    }
  }, [name, key, enabled]);
  useEffect(() => void reload(), [reload]);
  return { data, error, fromCache, reload };
}
