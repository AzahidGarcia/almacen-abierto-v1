// Reporte de errores de la web y de la pistola al servidor (pantalla Errores).
//
// Qué se manda: tipo de error, mensaje, pila, pantalla (sin ?consulta) y el
// código de rastreo si el error vino de la API. NO se mandan datos de la
// pantalla ni lo que la persona escribió. El servidor vuelve a limpiar
// secretos y solo guarda si hay sesión (POST /api/client-errors).
//
// Para no saturar: el mismo mensaje una vez por minuto y a lo más 10 por minuto.
// Lo que no es una falla no se manda: sin red (normal en un almacén), un
// rechazo de negocio (sin saldo, sin permiso) o avisos conocidos del navegador.

import { t } from './i18n';

const sent = new Map<string, number>();
let windowStart = Date.now();
let inWindow = 0;

/** Quita correos y tokens del texto antes de mandarlo (el servidor también lo hace). */
function clean(text: string, max: number): string {
  return text
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[correo]')
    .replace(/\b(Bearer\s+)?aad?_[A-Za-z0-9_-]{8,}/g, '[token]')
    .slice(0, max);
}

export function reportClientError(e: { kind?: string; message: string; stack?: string; traceId?: string }): void {
  try {
    const now = Date.now();
    if (now - windowStart > 60_000) { windowStart = now; inWindow = 0; sent.clear(); }
    const key = `${e.kind}:${e.message.slice(0, 120)}`;
    if (sent.has(key) || inWindow >= 10) return;
    sent.set(key, now);
    inWindow += 1;
    const route = location.pathname;
    void fetch('/api/client-errors', {
      method: 'POST',
      credentials: 'same-origin',
      keepalive: true, // sale aunque la página se esté cerrando
      headers: { 'content-type': 'application/json', 'x-almacen-csrf': '1' },
      body: JSON.stringify({
        source: route.startsWith('/rf') ? 'pistola' : 'web',
        kind: (e.kind ?? t('Error')).slice(0, 80),
        message: clean(e.message || t('Error sin mensaje'), 1000),
        stack: e.stack ? clean(e.stack, 4000) : undefined,
        route,
        traceId: e.traceId,
      }),
    }).catch(() => undefined);
  } catch {
    // Reportar nunca debe causar otro error.
  }
}

/** ¿Vale la pena reportarlo? */
function worthReporting(err: unknown, message: string): boolean {
  // Sin red: fetch lanza TypeError "Failed to fetch" (o parecido). Es normal en el piso.
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(message)) return false;
  // Rechazos de negocio de la API (4xx): ya se muestran en pantalla.
  const status = (err as { status?: unknown })?.status;
  if (typeof status === 'number' && status < 500) return false;
  // Avisos inofensivos del navegador.
  if (/ResizeObserver loop/i.test(message)) return false;
  return true;
}

/** Escucha los errores no atrapados de toda la app. Se llama una vez en main.tsx. */
export function installErrorReporting(): void {
  window.addEventListener('error', (ev) => {
    const err = ev.error as Error | undefined;
    const message = err?.message ?? ev.message ?? '';
    if (!worthReporting(err, message)) return;
    reportClientError({ kind: err?.name ?? t('Error'), message, stack: err?.stack });
  });
  window.addEventListener('unhandledrejection', (ev) => {
    const err = ev.reason as Error | undefined;
    const message = err?.message ?? String(ev.reason ?? '');
    if (!worthReporting(err, message)) return;
    // Un error de la API ya se reportó con su código de rastreo (lib/api.ts).
    if ((err as { traceId?: string } | undefined)?.traceId) return;
    reportClientError({ kind: err?.name ?? 'PromiseRejection', message, stack: err?.stack });
  });
}
