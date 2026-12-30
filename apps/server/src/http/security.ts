// Defensas HTTP: cabeceras de seguridad, límite de velocidad y tamaño.
//
// http/app.ts monta securityHeaders (CSP y demás cabeceras) y rateLimit en
// toda la API; http/chatbot.ts, http/devices.ts y obs/http.ts reusan
// rateLimit y clientIp.
import type { MiddlewareHandler } from 'hono';
import { t } from '../idiomas/index.js';

const isProd = process.env.NODE_ENV === 'production';

export const securityHeaders: MiddlewareHandler = async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'no-referrer');
  c.header('X-Frame-Options', 'DENY');
  c.header('Cross-Origin-Opener-Policy', 'same-origin');
  c.header('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  c.header(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "worker-src 'self'",
      "manifest-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'none'",
      "form-action 'self'",
    ].join('; '),
  );
  if (isProd) c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
};

/**
 * Límite de velocidad en memoria (ventana deslizante simple).
 * Basta para una instancia; detrás de varios servidores conviene un proxy con límite.
 */
export function rateLimit(opts: { windowMs: number; max: number; key: (c: Parameters<MiddlewareHandler>[0]) => string }): MiddlewareHandler {
  const hits = new Map<string, number[]>();
  setInterval(() => {
    const cutoff = Date.now() - opts.windowMs;
    for (const [k, list] of hits) {
      const kept = list.filter((t) => t > cutoff);
      if (kept.length) hits.set(k, kept);
      else hits.delete(k);
    }
  }, opts.windowMs).unref();
  return async (c, next) => {
    const k = opts.key(c);
    const now = Date.now();
    const list = (hits.get(k) ?? []).filter((t) => t > now - opts.windowMs);
    if (list.length >= opts.max) {
      return c.json({ error: { code: 'rate_limited', message: t('Demasiadas solicitudes. Espera un momento.') } }, 429);
    }
    list.push(now);
    hits.set(k, list);
    await next();
  };
}

export function clientIp(c: Parameters<MiddlewareHandler>[0]): string {
  // Solo confiamos en X-Forwarded-For si quien instala lo indica (detrás de su proxy).
  if (process.env.TRUST_PROXY === 'true') {
    const fwd = c.req.header('x-forwarded-for');
    if (fwd) return fwd.split(',')[0]!.trim();
  }
  const env = c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined;
  return env?.incoming?.socket?.remoteAddress ?? 'unknown';
}
