// Cliente de la API. Todo pasa por aquí: comandos, consultas y sesión.
//
// Seguridad: la sesión vive en una cookie HttpOnly (el JavaScript no la puede
// leer) y cada escritura manda la cabecera x-almacen-csrf, que un sitio ajeno
// no puede agregar. Cada comando lleva una llave de idempotencia: si la red
// falla y se reintenta, el servidor no lo aplica dos veces.
import { enqueue } from './offline';
import { reportClientError } from './errores';
import { locale, t } from './i18n';

export class ApiError extends Error {
  /**
   * traceId: "código de rastreo" de la petición (encabezado x-trace-id). La
   * pantalla lo muestra junto al error para que soporte lo busque en la
   * pantalla Errores (manual de administración, "Buscar un error").
   */
  constructor(public code: string, message: string, public status: number, public details?: unknown, public traceId?: string) {
    super(message);
  }
}

/** Primeros 8 caracteres del código de rastreo: fáciles de dictar por teléfono (soporte los busca así). */
export const shortTrace = (traceId?: string) => (traceId ? traceId.slice(0, 8) : '');

async function request<T>(path: string, body?: unknown, method = body === undefined ? 'GET' : 'POST'): Promise<T> {
  const res = await fetch(path, {
    method,
    credentials: 'same-origin',
    // Accept-Language: el servidor contesta sus textos (errores, descripciones, flujos) en este idioma.
    headers: { 'content-type': 'application/json', 'x-almacen-csrf': '1', 'accept-language': locale() },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && data?.mfaRequired) throw new ApiError('mfa_required', t('Escribe el código de tu app de autenticación.'), 401);
  if (!res.ok && res.status !== 202) {
    const e = data?.error ?? {};
    const traceId: string | undefined = res.headers.get('x-trace-id') ?? e.traceId ?? undefined;
    // Una falla del servidor (500) se reporta con su código, para que el error
    // de la pantalla y el del servidor queden juntos en la pantalla Errores.
    if (res.status >= 500) reportClientError({ kind: 'api', message: `${res.status} en ${path.split('?')[0]}: ${e.message ?? ''}`, traceId });
    throw new ApiError(e.code ?? 'error', e.message ?? t('Error {status}', { status: res.status }), res.status, e.details, traceId);
  }
  return data as T;
}

export type CommandResult<T = any> =
  | { status: 'done'; result: T; commandId?: string }
  | { status: 'pending_approval'; approvalId: string; reason?: string }
  | { status: 'dry_run'; result: T }
  | { status: 'queued'; idempotencyKey: string };

export function newKey(prefix = 'web') {
  return `${prefix}:${crypto.randomUUID()}`;
}

/** Ejecuta un comando. Con offline=true, si no hay red lo guarda en la cola local. */
export async function command<T = any>(name: string, input: unknown, opts: { dryRun?: boolean; offline?: boolean; idempotencyKey?: string; ruleData?: Record<string, unknown> } = {}): Promise<CommandResult<T>> {
  const idempotencyKey = opts.idempotencyKey ?? newKey();
  try {
    // ruleData: datos extra que pidió una regla propia (por ejemplo un segundo escaneo).
    return await request<CommandResult<T>>(`/api/commands/${encodeURIComponent(name)}`, { input, dryRun: !!opts.dryRun, idempotencyKey, ruleData: opts.ruleData });
  } catch (err) {
    // Solo se encola si el error es de red (fetch lanza TypeError), nunca si el servidor dijo que no.
    if (opts.offline && !opts.dryRun && err instanceof TypeError) {
      await enqueue({ key: idempotencyKey, name, input, createdAt: Date.now() });
      return { status: 'queued', idempotencyKey };
    }
    throw err;
  }
}

export async function query<T = any>(name: string, input: unknown = {}): Promise<T> {
  const out = await request<{ result: T }>(`/api/queries/${encodeURIComponent(name)}`, { input });
  return out.result;
}

export const auth = {
  setupStatus: () => request<{ needsSetup: boolean }>('/api/setup/status'),
  setup: (body: Record<string, string>) => request('/api/setup', body),
  login: (username: string, password: string, totp?: string) =>
    request<{ ok: boolean; mustChangePassword: boolean }>('/api/auth/login', { username, password, totp }),
  logout: () => request('/api/auth/logout', {}),
  changePassword: (currentPassword: string, newPassword: string) => request('/api/auth/change-password', { currentPassword, newPassword }),
};

export interface MetaCommand {
  name: string; description: string; permission: string; destructive: boolean; allowed: boolean;
  importable: { entity: string; order: number; label: string } | null; layers: string[]; input: JsonSchema;
}
export interface JsonSchema {
  type?: string | string[]; properties?: Record<string, JsonSchema>; required?: string[]; items?: JsonSchema;
  enum?: unknown[]; default?: unknown; description?: string; format?: string; pattern?: string; anyOf?: JsonSchema[];
  minimum?: number; maximum?: number;
  /** Entidad de campos personalizados (artículo, ubicación...): la pantalla pinta un campo por definición. */
  'x-custom-fields'?: string;
}
export interface Meta {
  commands: MetaCommand[];
  queries: { name: string; description: string; allowed: boolean; input: JsonSchema }[];
  settings: { key: string; label: string; description: string; scopes: string[]; default: unknown }[];
}
export const meta = () => request<Meta>('/api/meta');
export const sendRaw = request;
