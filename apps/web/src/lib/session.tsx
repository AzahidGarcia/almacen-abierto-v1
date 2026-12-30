// Estado de la sesión: quién soy, qué puedo hacer, en qué almacén estoy.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { ApiError, command, meta as loadMeta, query, type Meta } from './api';
import { aplicarIdiomaDeCuenta, registrarGuardadoDeIdioma, type IdiomaDeCuenta } from './i18n';
import { applyTheme, setThemePackage, type Theme } from './theme';
import type { PaqueteTema } from './themePackage';
import { loadA11yFromServer } from './a11y';

export interface Me {
  user: { id: string; username: string; display_name: string; mfa_enabled: boolean; must_change_password: boolean } | null;
  organization: { code: string; name: string };
  permissions: string[];
  /** Idioma de la cuenta, el de la plataforma y si administración lo fijó (lib/i18n.ts). */
  idioma?: IdiomaDeCuenta;
}

// El selector de idioma guarda la elección en la cuenta de quien entró.
registrarGuardadoDeIdioma((idioma) => command('me.set_language', { idioma }));

interface Session {
  me: Me | null;
  meta: Meta | null;
  warehouse: string | null;
  warehouses: { code: string; name: string }[];
  theme: Partial<Theme>;
  loading: boolean;
  /** Bloqueos que el servidor pide resolver antes de seguir. */
  gate: 'none' | 'change_password' | 'mfa_setup';
  setWarehouse: (code: string) => void;
  reload: () => Promise<void>;
  can: (permission: string) => boolean;
}

const Ctx = createContext<Session | null>(null);

export function hasPermission(perms: string[], name: string) {
  return perms.some((p) => p === '*' || p === name || (p.endsWith('.*') && name.startsWith(p.slice(0, -1))));
}

/** Lo que responde view.theme. */
type ThemeView = Partial<Theme> & { paquete?: PaqueteTema | null };

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [metaState, setMeta] = useState<Meta | null>(null);
  const [warehouses, setWarehouses] = useState<{ code: string; name: string }[]>([]);
  const [warehouse, setWh] = useState<string | null>(localStorage.getItem('warehouse'));
  const [theme, setTheme] = useState<Partial<Theme>>({});
  const [loading, setLoading] = useState(true);
  const [gate, setGate] = useState<Session['gate']>('none');

  // view.theme trae el tema y, aparte, el paquete de tema (variables y CSS) si hay uno.
  const showTheme = useCallback(({ paquete, ...th }: ThemeView) => {
    setTheme(th);
    applyTheme(th);
    setThemePackage(paquete);
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const m = await query<Me>('view.me');
      // Primero el idioma de la cuenta: así la app no se pinta en el idioma de quien usó antes el equipo.
      await aplicarIdiomaDeCuenta(m.idioma ?? { usuario: null, plataforma: null, bloqueado: false });
      setMe(m);
      // Preferencias de accesibilidad de la persona (contraste, letra, voz...): la siguen a cualquier dispositivo.
      void loadA11yFromServer();
      if (m.user?.must_change_password) {
        setGate('change_password');
        return;
      }
      const th = await query<ThemeView>('view.theme', { warehouseCode: localStorage.getItem('warehouse') ?? undefined }).catch(() => ({}));
      showTheme(th);
      try {
        setMeta(await loadMeta());
        const whs = await query<{ code: string; name: string }[]>('view.warehouses', {});
        setWarehouses(whs);
        const saved = localStorage.getItem('warehouse');
        if ((!saved || !whs.some((w) => w.code === saved)) && whs[0]) {
          localStorage.setItem('warehouse', whs[0].code);
          setWh(whs[0].code);
        }
        setGate('none');
      } catch (e) {
        if (e instanceof ApiError && (e.details as { mfaSetupRequired?: boolean })?.mfaSetupRequired) setGate('mfa_setup');
        else throw e;
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        setMe(null);
        void aplicarIdiomaDeCuenta(null);
      }
      else if (e instanceof ApiError && (e.details as { mustChangePassword?: boolean })?.mustChangePassword) setGate('change_password');
      else console.error(e);
    } finally {
      setLoading(false);
    }
  }, [showTheme]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const setWarehouse = (code: string) => {
    localStorage.setItem('warehouse', code);
    setWh(code);
    void query<ThemeView>('view.theme', { warehouseCode: code }).then(showTheme);
  };

  const can = (p: string) => !!me && hasPermission(me.permissions, p);

  return (
    <Ctx.Provider value={{ me, meta: metaState, warehouse, warehouses, theme, loading, gate, setWarehouse, reload, can }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSession() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSession fuera de SessionProvider');
  return s;
}
