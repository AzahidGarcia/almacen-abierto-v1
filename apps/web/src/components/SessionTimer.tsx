// Aviso de sesión por expirar (WCAG 2.2.1, tiempo ajustable).
//
// Unos minutos antes de que termine la sesión aparece un aviso con
// "Seguir conectado" (un solo botón o Alt+X). Cuántos minutos antes lo
// decide la organización (ajuste security.session_warning_minutes) y cada
// persona puede pedir más en Mi perfil → Accesibilidad. La duración la fija
// la organización (security.session_hours).
//
// En la pistola no se le quita el foco al campo de captura: si alguien está
// escaneando, el código no se pierde; el aviso se lee en voz y queda Alt+X.
import { useCallback, useEffect, useRef, useState } from 'react';
import { auth, sendRaw } from '../lib/api';
import { useA11y } from '../lib/a11y';
import { announce } from '../lib/announce';
import { useSession } from '../lib/session';
import { hora, t } from '../lib/i18n';

interface SessionInfo { expiresAt: string; warningMinutes: number; canExtend: boolean; serverTime: string }

const fmt = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return s >= 60 ? t('{s} min', { s: Math.ceil(s / 60) }) : `${s} s`;
};

export function SessionTimer() {
  const { reload } = useSession();
  const prefs = useA11y();
  const [info, setInfo] = useState<SessionInfo | null>(null);
  // Diferencia entre el reloj del servidor y el del dispositivo.
  const [skew, setSkew] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState<string | null>(null);
  const warned = useRef(false);
  const lastMinute = useRef(false);
  const btn = useRef<HTMLButtonElement>(null);
  const expired = useRef(false);

  const load = useCallback(async () => {
    try {
      const out = await sendRaw<SessionInfo>('/api/auth/session');
      setInfo(out);
      setSkew(new Date(out.serverTime).getTime() - Date.now());
    } catch {
      // Sin red: se conserva lo último que se supo.
    }
  }, []);

  useEffect(() => {
    void load();
    const refresh = window.setInterval(() => void load(), 5 * 60_000); // por si se extendió en otra pestaña
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => (window.clearInterval(refresh), window.clearInterval(tick));
  }, [load]);

  const remaining = info ? new Date(info.expiresAt).getTime() - (now + skew) : Infinity;
  const warnMs = (prefs.sessionWarningMinutes ?? info?.warningMinutes ?? 5) * 60_000;
  const show = info !== null && remaining <= warnMs;

  const extend = useCallback(async () => {
    try {
      setError(null);
      const out = await sendRaw<{ expiresAt: string }>('/api/auth/session/extend', {});
      setInfo((i) => (i ? { ...i, expiresAt: out.expiresAt } : i));
      warned.current = false;
      lastMinute.current = false;
      announce(t('Sesión extendida hasta las {expiresAt}.', { expiresAt: hora(out.expiresAt, { hour: '2-digit', minute: '2-digit' }) }));
      void load();
    } catch {
      setError(t('No se pudo extender (¿sin red?). Intenta de nuevo.'));
      announce(t('No se pudo extender la sesión. Intenta de nuevo.'), 'assertive');
    }
  }, [load]);

  // Al aparecer: se anuncia una vez y otra vez al quedar un minuto.
  useEffect(() => {
    if (!show) return;
    if (!warned.current) {
      warned.current = true;
      announce(`${t('Tu sesión termina en {remaining}.', { remaining: fmt(remaining) })} ${info?.canExtend ? t('Presiona Seguir conectado o Alt+X.') : t('Guarda tu trabajo y vuelve a entrar.')}`, 'assertive');
      // El foco va al botón solo si la persona no está escribiendo o escaneando.
      const el = document.activeElement;
      const typing = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
      if (!typing) btn.current?.focus();
    } else if (remaining <= 60_000 && !lastMinute.current) {
      lastMinute.current = true;
      announce(t('Queda un minuto de sesión.'), 'assertive');
    }
  }, [show, remaining, info?.canExtend]);

  // Expiró: se vuelve a la pantalla de entrada.
  useEffect(() => {
    if (info && remaining <= 0 && !expired.current) {
      expired.current = true;
      announce(t('La sesión terminó. Vuelve a entrar.'), 'assertive');
      void reload();
    }
  }, [info, remaining, reload]);

  // Alt+X = seguir conectado, desde cualquier campo.
  useEffect(() => {
    if (!show || !info?.canExtend) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'x' || e.key === 'X')) {
        e.preventDefault();
        void extend();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [show, info?.canExtend, extend]);

  if (!show) return null;
  return (
    <div className="session-dialog" role="alertdialog" aria-labelledby="sesion-titulo" aria-describedby="sesion-texto">
      <h2 id="sesion-titulo">{t('Tu sesión está por terminar')}</h2>
      <p id="sesion-texto">
        {t('Quedan {remaining}.', { remaining: fmt(remaining) })}{' '}
        {info?.canExtend ? t('Para seguir trabajando, extiéndela (o presiona Alt+X).') : t('Llegó al límite de días: guarda tu trabajo y vuelve a entrar.')}
      </p>
      {error && <p className="contrast bad">{error}</p>}
      <div className="row">
        {info?.canExtend && <button ref={btn} type="button" onClick={() => void extend()} aria-keyshortcuts="Alt+X">{t('Seguir conectado')}</button>}
        <button type="button" className="secondary" onClick={async () => { await auth.logout().catch(() => undefined); await reload(); }}>{t('Salir ahora')}</button>
      </div>
    </div>
  );
}
