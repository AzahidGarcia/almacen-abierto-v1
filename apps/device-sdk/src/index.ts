// SDK de equipos de almacen-abierto.
//
// Sirve para que un técnico conecte SU PROPIO equipo (o un programa) con el WMS
// en pocas líneas, sin instalar el gateway:
//
//   import { connectDevice } from '@almacen/device-sdk';
//   const equipo = connectDevice({ serverUrl: 'https://wms.mi-almacen.mx', deviceCode: 'BASC-01', token: process.env.ALMACEN_TOKEN! });
//   await equipo.send({ type: 'weight', grams: 1250, stable: true });
//   equipo.onCommand(async (orden) => { console.log(orden); return { ok: true }; });
//
// Formato en el cable (lo mismo que hace el gateway):
//   - Autenticación: encabezado "Authorization: Bearer <token del equipo>".
//   - POST /api/devices/events con cuerpo { "events": [ ...hasta 500 eventos ] }.
//     Contesta 200 con { "results": [ { id, status, result?, error? } ] }, un
//     resultado por evento y en el mismo orden: status "ok", "duplicate" (ya
//     había llegado), "rejected" (no cumple el contrato o el token no maneja
//     ese equipo) o "error" (el negocio no lo aceptó; error trae code y message).
//   - GET  /api/devices/commands?wait=25 devuelve { "commands": [ ... ] } (también se acepta una lista sola).
//   - POST /api/devices/commands/:id/ack con { "ok": true } o { "ok": false, "reason": "..." }.
//
// Si necesitas cola en disco cuando no hay red, usa el gateway (apps/gateway):
// este SDK reintenta pero guarda en memoria.
import { randomUUID } from 'node:crypto';
import { DEVICE_API, DeviceCommand, DeviceEvent } from '@almacen/device-contract';
import { t } from './textos.js';

export { DEVICE_API, DeviceCommand, DeviceEvent } from '@almacen/device-contract';
export type { DeviceAdapter, DeviceKind, DeviceProtocol } from '@almacen/device-contract';

/** Máximo de eventos por llamada que acepta el servidor (ver DEVICE_API.events). */
export const MAX_EVENTS_PER_CALL = 500;
/** Espera larga máxima (segundos) al pedir órdenes. */
export const MAX_WAIT_SECONDS = 25;

/** Un evento sin los campos que el SDK llena solo (id, deviceCode, at). */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type EventInput = DistributiveOmit<DeviceEvent, 'id' | 'deviceCode' | 'at'> & { id?: string; at?: string };

/** Lo que el servidor contestó por cada evento (mismo orden en que se mandaron). */
export interface EventResult {
  id: string | null;
  status: 'ok' | 'duplicate' | 'rejected' | 'error';
  result?: unknown;
  error?: { code: string; message: string };
}

/** Respuesta de postEvents. */
export interface PostEventsResult {
  results: EventResult[];
  /** Cuántos se aplicaron (ok). */
  accepted: number;
  /** Cuántos ya habían llegado antes (mismo id) y no se repitieron. */
  duplicates: number;
  /** Los que el servidor no aceptó (rejected o error): reintentarlos no sirve. */
  rejected: EventResult[];
}

/** Resultado de ejecutar una orden en el equipo. */
export interface CommandResult { ok: boolean; reason?: string }

/**
 * Error al hablar con el servidor, con un mensaje en español que dice qué hacer.
 * retryable = true si vale la pena reintentar más tarde (sin red, servidor caído).
 */
export class DeviceApiError extends Error {
  constructor(message: string, readonly status: number | null, readonly retryable: boolean, readonly code?: string) {
    super(message);
    this.name = 'DeviceApiError';
  }
}

/** Traduce un código de error de red de Node a una explicación en español. */
export function explainNetworkError(err: unknown): { message: string; code?: string } {
  // fetch de Node envuelve el error real en err.cause
  const e = err as { code?: string; cause?: { code?: string; message?: string }; message?: string; name?: string };
  const code = e?.cause?.code ?? e?.code;
  const texts: Record<string, string> = {
    ECONNREFUSED: 'el servidor rechazó la conexión (¿está apagado o es otro puerto?)',
    ENOTFOUND: 'no se encontró el nombre del servidor (revisa la dirección o el DNS)',
    EAI_AGAIN: 'no se pudo resolver el nombre del servidor (sin DNS o sin internet)',
    ETIMEDOUT: 'el servidor no contestó a tiempo (red lenta o firewall)',
    UND_ERR_CONNECT_TIMEOUT: 'el servidor no contestó a tiempo (red lenta o firewall)',
    EHOSTUNREACH: 'no hay ruta hacia el servidor (revisa la red o el cable)',
    ENETUNREACH: 'la red no está disponible (revisa el cable o el wifi)',
    ECONNRESET: 'la conexión se cortó a la mitad',
    UND_ERR_SOCKET: 'la conexión se cortó a la mitad',
    EPIPE: 'la conexión se cortó a la mitad',
    DEPTH_ZERO_SELF_SIGNED_CERT: 'el certificado del servidor es autofirmado; instala el certificado de tu CA en el equipo (NODE_EXTRA_CA_CERTS)',
    SELF_SIGNED_CERT_IN_CHAIN: 'el certificado del servidor no es de confianza; instala el certificado de tu CA (NODE_EXTRA_CA_CERTS)',
    UNABLE_TO_VERIFY_LEAF_SIGNATURE: 'no se pudo verificar el certificado del servidor; instala el certificado de tu CA (NODE_EXTRA_CA_CERTS)',
    CERT_HAS_EXPIRED: 'el certificado del servidor ya venció',
    ERR_TLS_CERT_ALTNAME_INVALID: 'el certificado del servidor no corresponde a esa dirección',
  };
  if (e?.name === 'AbortError' || e?.name === 'TimeoutError') return { message: 'el servidor no contestó a tiempo', code: 'TIMEOUT' };
  if (code && texts[code]) return { message: texts[code]!, code };
  return { message: e?.cause?.message ?? e?.message ?? String(err), code };
}

/** Explica en español un estado HTTP de error del servidor. */
export function explainHttpStatus(status: number, detail?: string): { message: string; retryable: boolean } {
  const extra = detail ? ` Detalle del servidor: ${detail}` : '';
  if (status === 401) return { retryable: false, message: `El servidor no reconoce el token del equipo (401). Revisa que sea el token que te dio el WMS al registrar el equipo; si lo perdiste, genera uno nuevo.${extra}` };
  if (status === 403) return { retryable: false, message: `El servidor rechazó al equipo (403): puede estar desactivado o el código no corresponde al token.${extra}` };
  if (status === 404) return { retryable: false, message: `El servidor no tiene esa ruta (404). Revisa la dirección del servidor o que tenga el módulo de equipos.${extra}` };
  if (status === 400 || status === 422) return { retryable: false, message: `El servidor rechazó los datos (${status}).${extra}` };
  if (status === 413) return { retryable: false, message: `El envío es demasiado grande (413).${extra}` };
  if (status === 429) return { retryable: true, message: `El servidor pidió bajar el ritmo (429).${extra}` };
  if (status >= 500) return { retryable: true, message: `El servidor tuvo un problema (${status}); se reintentará.${extra}` };
  return { retryable: status >= 500, message: `Respuesta inesperada del servidor (${status}).${extra}` };
}

export interface DeviceClientOptions {
  /** Dirección del servidor, por ejemplo https://wms.mi-almacen.mx */
  serverUrl: string;
  /** Token del equipo (nunca lo pongas en el código: léelo de una variable de entorno). */
  token: string;
  /** Para pruebas: otro fetch. */
  fetch?: typeof fetch;
  /** Tiempo máximo de una llamada normal (ms). */
  timeoutMs?: number;
  /** Nombre del programa que llama (va en User-Agent). */
  userAgent?: string;
}

/**
 * Cliente de bajo nivel: una función por ruta del contrato.
 * No reintenta solo; quien lo usa decide (el gateway reintenta con cola en disco).
 */
export class DeviceClient {
  private readonly base: string;
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;

  constructor(private readonly opts: DeviceClientOptions) {
    if (!opts.token) throw new Error('Falta el token del equipo.');
    this.base = opts.serverUrl.replace(/\/+$/, '');
    this.fetchFn = opts.fetch ?? fetch;
    this.timeoutMs = opts.timeoutMs ?? 15_000;
  }

  /** Hace una llamada y convierte cualquier falla en DeviceApiError con mensaje en español. */
  private async call(method: 'GET' | 'POST', path: string, body?: unknown, timeoutMs = this.timeoutMs, signal?: AbortSignal): Promise<unknown> {
    const timeout = AbortSignal.timeout(timeoutMs);
    const finalSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
    let res: Response;
    try {
      res = await this.fetchFn(this.base + path, {
        method,
        headers: {
          authorization: `Bearer ${this.opts.token}`,
          accept: 'application/json',
          'user-agent': this.opts.userAgent ?? 'almacen-device-sdk/0.1',
          ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: finalSignal,
      });
    } catch (err) {
      // Si quien llama canceló (stop), lo dejamos pasar tal cual.
      if (signal?.aborted) throw err;
      const n = explainNetworkError(err);
      throw new DeviceApiError(`No se pudo hablar con el servidor: ${n.message}.`, null, true, n.code);
    }
    const text = await res.text().catch(() => '');
    if (!res.ok) {
      let detail = text.slice(0, 300);
      // El servidor contesta { error: { code, message } }; se muestra el mensaje.
      try {
        const j = JSON.parse(text);
        detail = j.error?.message ?? j.error ?? j.message ?? detail;
        if (typeof detail !== 'string') detail = JSON.stringify(detail).slice(0, 300);
      } catch {}
      const h = explainHttpStatus(res.status, detail || undefined);
      throw new DeviceApiError(h.message, res.status, h.retryable);
    }
    if (!text) return {};
    try { return JSON.parse(text); } catch { return {}; }
  }

  /**
   * Manda eventos (máximo 500). El servidor ignora los que ya recibió (mismo id).
   * Un evento que el servidor no acepta NO hace fallar la llamada: viene en
   * "rejected" con su motivo (reintentarlo no sirve).
   */
  async postEvents(events: DeviceEvent[]): Promise<PostEventsResult> {
    if (events.length > MAX_EVENTS_PER_CALL) throw new Error(`Máximo ${MAX_EVENTS_PER_CALL} eventos por llamada.`);
    const r = (await this.call('POST', DEVICE_API.events, { events })) as { results?: EventResult[] };
    const results = Array.isArray(r?.results) ? r.results : [];
    return {
      results,
      accepted: results.filter((x) => x.status === 'ok').length,
      duplicates: results.filter((x) => x.status === 'duplicate').length,
      rejected: results.filter((x) => x.status === 'rejected' || x.status === 'error'),
    };
  }

  /**
   * Pide las órdenes pendientes. Con waitSeconds > 0 el servidor espera hasta
   * ese tiempo si no hay ninguna (espera larga), así no hay que preguntar a cada rato.
   * Devuelve las órdenes válidas y las que no se entendieron (para rechazarlas con ack).
   */
  async pollCommands(opts: { waitSeconds?: number; signal?: AbortSignal } = {}): Promise<{ commands: DeviceCommand[]; invalid: { id?: string; reason: string }[] }> {
    const wait = Math.max(0, Math.min(MAX_WAIT_SECONDS, Math.floor(opts.waitSeconds ?? MAX_WAIT_SECONDS)));
    // El tiempo de la llamada es la espera más un margen para la red.
    const r = await this.call('GET', `${DEVICE_API.commands}?wait=${wait}`, undefined, wait * 1000 + this.timeoutMs, opts.signal);
    const list: unknown[] = Array.isArray(r) ? r : Array.isArray((r as { commands?: unknown[] })?.commands) ? (r as { commands: unknown[] }).commands : [];
    const commands: DeviceCommand[] = [];
    const invalid: { id?: string; reason: string }[] = [];
    for (const raw of list) {
      const parsed = DeviceCommand.safeParse(raw);
      if (parsed.success) commands.push(parsed.data);
      else {
        const id = typeof (raw as { id?: unknown })?.id === 'string' ? (raw as { id: string }).id : undefined;
        invalid.push({ id, reason: `orden no válida: ${parsed.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('; ').slice(0, 150)}` });
      }
    }
    return { commands, invalid };
  }

  /**
   * Manda un error al rastreo de errores del servidor (pantalla "Errores").
   * Úsalo para fallas que alguien debe revisar (el equipo no abre, un evento
   * rechazado). No mandes datos de personas en el mensaje.
   */
  async reportError(report: { message: string; where?: string; code?: string; deviceCode?: string; release?: string }): Promise<void> {
    await this.call('POST', DEVICE_API.errors, {
      message: report.message.slice(0, 1000),
      where: report.where?.slice(0, 200),
      code: report.code?.slice(0, 80),
      deviceCode: report.deviceCode?.slice(0, 64),
      release: report.release?.slice(0, 40),
    });
  }

  /** Confirma (ok) o rechaza (ok=false con motivo) una orden. */
  async ack(commandId: string, result: CommandResult): Promise<void> {
    const body: CommandResult = { ok: result.ok };
    if (result.reason) body.reason = result.reason.slice(0, 200);
    await this.call('POST', DEVICE_API.ack(commandId), body);
  }
}

/** Completa id, código de equipo y hora, y valida el evento contra el contrato. */
export function buildEvent(deviceCode: string, input: EventInput): DeviceEvent {
  const candidate = { id: randomUUID(), at: new Date().toISOString(), ...input, deviceCode };
  const parsed = DeviceEvent.safeParse(candidate);
  if (!parsed.success) {
    throw new Error(`Evento no válido: ${parsed.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('; ')}`);
  }
  return parsed.data;
}

export interface ConnectDeviceOptions extends DeviceClientOptions {
  /** Código del equipo tal como se registró en el WMS. */
  deviceCode: string;
  /** Mensajes de diagnóstico (por defecto, nada). */
  log?: (message: string) => void;
}

export interface ConnectedDevice {
  /** Envía un evento; reintenta solo si no hay red (en memoria). */
  send(event: EventInput): Promise<DeviceEvent>;
  /** Registra quién atiende las órdenes y empieza a escucharlas. */
  onCommand(handler: (cmd: DeviceCommand) => Promise<CommandResult> | CommandResult): void;
  /** Deja de escuchar órdenes y de reintentar. */
  close(): Promise<void>;
  /** El cliente de bajo nivel por si necesitas algo más. */
  readonly client: DeviceClient;
}

const sleep = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve) => {
  const t = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => { clearTimeout(t); resolve(); }, { once: true });
});

/**
 * Forma sencilla: conecta un equipo y devuelve send / onCommand / close.
 * Reintenta con espera creciente (1 s, 2 s, 4 s... hasta 30 s) cuando no hay red.
 */
export function connectDevice(opts: ConnectDeviceOptions): ConnectedDevice {
  const client = new DeviceClient(opts);
  const log = opts.log ?? (() => {});
  const stop = new AbortController();
  let listening: Promise<void> | null = null;

  async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
    let delay = 1000;
    for (;;) {
      try { return await fn(); } catch (err) {
        if (!(err instanceof DeviceApiError) || !err.retryable || stop.signal.aborted) throw err;
        log(`${err.message} Reintento en ${Math.round(delay / 1000)} s.`);
        await sleep(delay, stop.signal);
        if (stop.signal.aborted) throw err;
        delay = Math.min(delay * 2, 30_000);
      }
    }
  }

  return {
    client,
    async send(input) {
      const event = buildEvent(opts.deviceCode, input);
      // Reintentar con el MISMO id no duplica: el servidor ignora ids repetidos.
      const out = await withRetry(() => client.postEvents([event]));
      const bad = out.rejected[0];
      // El servidor lo recibió pero no lo aceptó (por ejemplo, una ubicación que no existe): se avisa.
      if (bad) throw new DeviceApiError(`El servidor no aceptó el evento ${event.type}: ${bad.error?.message ?? bad.status}`, null, false, bad.error?.code);
      return event;
    },
    onCommand(handler) {
      if (listening) throw new Error('onCommand ya se llamó para este equipo.');
      listening = (async () => {
        let delay = 1000;
        while (!stop.signal.aborted) {
          try {
            const { commands, invalid } = await client.pollCommands({ waitSeconds: MAX_WAIT_SECONDS, signal: stop.signal });
            delay = 1000;
            for (const bad of invalid) if (bad.id) await withRetry(() => client.ack(bad.id!, { ok: false, reason: bad.reason }));
            for (const cmd of commands) {
              let result: CommandResult;
              try { result = await handler(cmd); } catch (err) { result = { ok: false, reason: t('error del equipo: {error}', { error: (err as Error).message }) }; }
              await withRetry(() => client.ack(cmd.id, result));
            }
          } catch (err) {
            if (stop.signal.aborted) break;
            const retryable = err instanceof DeviceApiError ? err.retryable : true;
            log(`${(err as Error).message}${retryable ? '' : ' (se seguirá intentando despacio)'}`);
            await sleep(retryable ? delay : 30_000, stop.signal);
            delay = Math.min(delay * 2, 30_000);
          }
        }
      })();
    },
    async close() {
      stop.abort();
      await listening?.catch(() => {});
    },
  };
}
