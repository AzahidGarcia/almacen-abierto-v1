// Vistas guardadas de las tablas (columnas, filtros, orden). Se piden una sola
// vez por sesión con view.view_prefs (todas las tablas juntas) y se guardan
// también en la copia local para verlas sin red. Guardar y archivar son los
// comandos view_pref.save y view_pref.archive; después se vuelve a pedir la lista.
import { useEffect, useSyncExternalStore } from 'react';
import { command, query } from './api';
import { cachedQuery } from './offline';
import { useSession } from './session';
import { t } from './i18n';

/** Lo que guarda una vista (igual que viewConfig en apps/server/src/modules/view-prefs.ts). */
export interface ViewConfig {
  order: string[];
  hidden: string[];
  filters: Record<string, string>;
  search: string;
  sort: { col: string; dir: 1 | -1 } | null;
}
export const EMPTY_VIEW: ViewConfig = { order: [], hidden: [], filters: {}, search: '', sort: null };

export interface SavedView {
  id: string;
  viewKey: string;
  name: string;
  isDefault: boolean;
  config: ViewConfig;
  scope: 'user' | 'role';
  roleCode: string | null;
  roleName: string | null;
  canEdit: boolean;
}
export interface ViewPrefs {
  views: SavedView[];
  /** Por tabla, la vista que se abre al entrar (la propia o la del rol). */
  defaults: Record<string, string>;
}

// Estado compartido por todas las tablas de la app: de quién es y qué vistas tiene.
let state: { userId: string | null; prefs: ViewPrefs | null } = { userId: null, prefs: null };
let inflight: Promise<void> | null = null;
const subs = new Set<() => void>();
const notify = () => subs.forEach((s) => s());
const subscribe = (fn: () => void) => {
  subs.add(fn);
  return () => subs.delete(fn);
};

/** Pide (o vuelve a pedir) las vistas de la persona. Si falla, queda una lista vacía. */
export async function reloadViewPrefs(userId: string) {
  inflight = (async () => {
    let prefs: ViewPrefs = { views: [], defaults: {} };
    try {
      prefs = (await cachedQuery<ViewPrefs>('view.view_prefs', {}, () => query<ViewPrefs>('view.view_prefs', {}))).data;
    } catch {
      // Sin permiso o sin red y sin copia: las tablas se ven como vienen.
    }
    state = { userId, prefs };
    inflight = null;
    notify();
  })();
  return inflight;
}

/** Vistas de la persona que tiene la sesión abierta (null mientras cargan). */
export function useViewPrefs(enabled: boolean): ViewPrefs | null {
  const { me } = useSession();
  const userId = me?.user?.id ?? null;
  const snap = useSyncExternalStore(subscribe, () => state);
  useEffect(() => {
    // Se piden una vez por persona; si cambia quien entra, se vuelven a pedir.
    if (enabled && userId && state.userId !== userId && !inflight) void reloadViewPrefs(userId);
  }, [enabled, userId]);
  return enabled && snap.userId === userId ? snap.prefs : null;
}

/** Guarda una vista y refresca la lista. Regresa el id. */
export async function saveView(userId: string, input: {
  id?: string; viewKey: string; name: string; config: ViewConfig; isDefault: boolean; roleCode?: string;
}): Promise<string> {
  const out = await command<{ id: string }>('view_pref.save', input);
  await reloadViewPrefs(userId);
  if (out.status !== 'done') throw new Error(t('La vista no se guardó: revisa tu conexión.'));
  return out.result.id;
}

/** Archiva una vista (no se borra) y refresca la lista. */
export async function archiveView(userId: string, id: string) {
  await command('view_pref.archive', { id });
  await reloadViewPrefs(userId);
}
