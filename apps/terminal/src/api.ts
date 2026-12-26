// Cliente HTTP del modo terminal. Habla con el servidor del WMS igual que la
// pistola del navegador (apps/web/src/lib/api.ts): las mismas rutas, la
// misma idempotencia y los mismos errores. No hay atajos: cada comando pasa
// por permisos, reglas, auditoría y aprobaciones en el servidor.
//
// Diferencia con el navegador: no hay cookie. El servidor devuelve el token
// de la sesión al entrar ("para clientes que no usan cookies") y aquí se
// manda como Authorization: Bearer. Con Bearer el servidor no pide la
// cabecera CSRF (no hay cookie que un sitio ajeno pueda aprovechar).
import { randomUUID } from 'node:crypto';
import { IDIOMA_BASE, traductorDe, type Idioma } from './textos.js';

/** Error que regresó el servidor (o la red). */
export class ErrorApi extends Error {
  constructor(public code: string, message: string, public status: number, public details?: unknown, public traceId?: string) {
    super(message);
  }
  /** true si no hubo respuesta del servidor (red caída, servidor apagado). */
  get sinRed() {
    return this.status === 0;
  }
}

export type ResultadoComando<T = unknown> =
  | { status: 'done'; result: T; commandId?: string }
  | { status: 'pending_approval'; approvalId: string; reason?: string }
  | { status: 'dry_run'; result: T };

/** Llave de idempotencia nueva. Se guarda ANTES de mandar el comando, para reintentar con la misma. */
export const nuevaLlave = () => `term:${randomUUID()}`;

/** Función fetch que se puede cambiar en pruebas (para ver qué se manda). */
export type Fetch = typeof fetch;

export class ClienteApi {
  token: string | null = null;
  private idioma: Idioma = IDIOMA_BASE;

  /**
   * @param base dirección del servidor (http://app:8080)
   * @param origen dirección de la pistola, para la bitácora del servidor
   *        (x-forwarded-for; el servidor solo la usa si TRUST_PROXY=true)
   */
  constructor(private base: string, private origen?: string, private hacerFetch: Fetch = fetch) {}

  /** Idioma en que el servidor contesta sus textos (encabezado Accept-Language). */
  ponerIdioma(idioma: Idioma) {
    this.idioma = idioma;
  }

  private async pedir<T>(ruta: string, cuerpo?: unknown): Promise<T> {
    const { t } = traductorDe(this.idioma);
    const headers: Record<string, string> = {
      'content-type': 'application/json', 'user-agent': 'almacen-terminal',
      'accept-language': this.idioma === 'pseudo' ? IDIOMA_BASE : this.idioma,
    };
    if (this.token) headers.authorization = `Bearer ${this.token}`;
    if (this.origen) headers['x-forwarded-for'] = this.origen;
    let res: Response;
    try {
      res = await this.hacerFetch(`${this.base}${ruta}`, {
        method: cuerpo === undefined ? 'GET' : 'POST',
        headers,
        body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw new ErrorApi('sin_red', t('Sin conexion con el servidor. Enter para reintentar.'), 0);
    }
    const data = (await res.json().catch(() => ({}))) as { error?: { code?: string; message?: string; details?: unknown; traceId?: string }; mfaRequired?: boolean };
    if (res.status === 401 && data.mfaRequired) throw new ErrorApi('mfa_required', t('Escribe el codigo de tu app de autenticacion.'), 401);
    if (!res.ok && res.status !== 202) {
      const e = data.error ?? {};
      throw new ErrorApi(e.code ?? 'error', e.message ?? t('Error {status}', { status: res.status }), res.status, e.details, res.headers.get('x-trace-id') ?? e.traceId);
    }
    return data as T;
  }

  /** Entra con usuario y contraseña (y el código del segundo factor si lo tiene). */
  async entrar(usuario: string, clave: string, totp?: string): Promise<{ mustChangePassword: boolean }> {
    const out = await this.pedir<{ token: string; mustChangePassword: boolean }>('/api/auth/login', { username: usuario, password: clave, totp });
    this.token = out.token;
    return { mustChangePassword: out.mustChangePassword };
  }

  /** Cierra la sesión en el servidor (el token deja de servir). */
  async salir() {
    if (!this.token) return;
    await this.pedir('/api/auth/logout', {}).catch(() => undefined);
    this.token = null;
  }

  /**
   * Ejecuta un comando con su llave de idempotencia. Si la red falla y se
   * reintenta con la MISMA llave, el servidor no lo aplica dos veces.
   */
  comando<T = Record<string, unknown>>(nombre: string, entrada: unknown, llave: string, ruleData?: Record<string, unknown>): Promise<ResultadoComando<T>> {
    return this.pedir<ResultadoComando<T>>(`/api/commands/${encodeURIComponent(nombre)}`, { input: entrada, idempotencyKey: llave, dryRun: false, ruleData });
  }

  async consulta<T = unknown>(nombre: string, entrada: unknown = {}): Promise<T> {
    const out = await this.pedir<{ result: T }>(`/api/queries/${encodeURIComponent(nombre)}`, { input: entrada });
    return out.result;
  }

  /** Comandos que existen y qué datos reciben (para saber si un comando lleva warehouseCode). */
  meta() {
    return this.pedir<{ commands: { name: string; input: { properties?: Record<string, unknown> } }[]; queries: { name: string }[] }>('/api/meta');
  }
}
