// Registro (logs) estructurado: una línea JSON por suceso en la salida estándar.
//
//   {"time":"2026-12-23T16:02:11.120Z","level":"info","msg":"comando","traceId":"4f3a…",
//    "orgId":"…","user":"…","command":"inventory.move","ms":3.1,"result":"ok"}
//
// Por qué JSON: Docker, systemd, Loki, CloudWatch o cualquier colector lo leen
// sin configurar nada, y se puede filtrar por traceId para ver todo lo que pasó
// en una petición.
//
// Variables de entorno:
//   LOG_LEVEL   debug | info | warn | error | silent   (por defecto info en el
//               servidor; warn en los scripts de consola como bench o seed,
//               para no tapar su salida; silent en las pruebas)
//   LOG_FORMAT  json (por defecto) | texto (una línea legible, para desarrollo)
//
// Nunca se escriben secretos ni datos personales: todo lo que se registra pasa
// por redact() (abajo), que oculta campos con nombre sensible y tokens o
// correos dentro de los textos. Las entradas de los comandos NO se registran
// (pueden traer datos de clientes); solo su nombre, duración y resultado.
import { currentTrace } from './trace.js';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';
const ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40, silent: 99 };

function levelFromEnv(): LogLevel {
  const v = (process.env.LOG_LEVEL ?? '').toLowerCase();
  if (v in ORDER) return v as LogLevel;
  // En las pruebas (vitest) no se ensucia la salida, salvo que se pida.
  return process.env.VITEST ? 'silent' : defaultLevel;
}

let defaultLevel: LogLevel = 'warn';
let minLevel = levelFromEnv();

/** Nivel por defecto cuando no hay LOG_LEVEL. El servidor (index.ts) pone info. */
export function setDefaultLogLevel(level: LogLevel) {
  defaultLevel = level;
  minLevel = levelFromEnv();
}
let sink: ((line: string, record: Record<string, unknown>) => void) | null = null;

/** Para pruebas: captura las líneas en vez de escribirlas (null regresa a la salida estándar). */
export function setLogSink(fn: ((line: string, record: Record<string, unknown>) => void) | null, level?: LogLevel) {
  sink = fn;
  minLevel = level ?? levelFromEnv();
}

/** ¿Se escribiría un suceso de este nivel? Sirve para no armar datos caros de más. */
export function logEnabled(level: LogLevel): boolean {
  return ORDER[level] >= ORDER[minLevel];
}

// ---------------------------------------------------------------------
// Redacción: lo que nunca debe quedar en un registro
// ---------------------------------------------------------------------

// Nombres de campo cuyo valor se oculta completo (se compara en minúsculas y sin _ ni -).
const SENSITIVE_KEY = /pass|secret|token|authorization|cookie|apikey|totp|mfa|dsn|cvv|tarjeta|card|curp|rfc|ssn|email|correo|phone|telefono|celular|direccion|address|signature|firma/;

// Textos que parecen secretos o datos personales dentro de un mensaje.
const SECRET_PATTERNS: [RegExp, string][] = [
  [/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, 'Bearer [oculto]'],
  [/\baad?_[A-Za-z0-9_-]{8,}/g, '[token oculto]'], // llaves de API (aa_) y tokens de equipo (aad_)
  [/\bsk-[A-Za-z0-9_-]{8,}/g, '[llave oculta]'], // llaves de proveedores de IA
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[correo oculto]'],
  [/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+@/gi, '$1[oculto]@'], // contraseña dentro de una URL de base de datos
  [/([?&](?:token|key|password|secret|sig|signature)=)[^&\s]+/gi, '$1[oculto]'],
];

// Revisión rápida: si el texto no tiene nada de esto, ninguno de los patrones
// de arriba puede aplicar y se ahorran las seis búsquedas (la mayoría de los
// campos de un registro son ids, nombres de comando y números).
const MAYBE_SECRET = /[@=]|bearer|aad?_|sk-|:\/\//i;

/** Quita secretos y datos personales de un texto. */
export function redactText(text: string): string {
  if (!MAYBE_SECRET.test(text)) return text;
  let out = text;
  for (const [re, rep] of SECRET_PATTERNS) out = out.replace(re, rep);
  return out;
}

/**
 * Copia de un valor sin secretos: oculta los campos con nombre sensible y
 * limpia los textos. Corta objetos muy profundos o muy largos.
 */
export function redact(value: unknown, depth = 0): unknown {
  if (value == null) return value;
  if (typeof value === 'string') return redactText(value.length > 2000 ? `${value.slice(0, 2000)}…` : value);
  if (typeof value !== 'object') return value;
  if (depth > 5) return '[…]';
  if (value instanceof Error) return { name: value.name, message: redactText(value.message), stack: value.stack ? redactText(value.stack.split('\n').slice(0, 8).join('\n')) : undefined };
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => redact(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = SENSITIVE_KEY.test(k.toLowerCase().replace(/[_-]/g, '')) && v != null && v !== '' ? '[oculto]' : redact(v, depth + 1);
  }
  return out;
}

// ---------------------------------------------------------------------
// Escribir
// ---------------------------------------------------------------------

/**
 * Escribe un suceso. Agrega solo la hora y el traceId de la petición en curso
 * (si hay); lo demás lo manda quien llama en `fields`.
 */
export function log(level: Exclude<LogLevel, 'silent'>, msg: string, fields: Record<string, unknown> = {}): void {
  if (!logEnabled(level)) return;
  const t = currentTrace();
  const record = redact({ time: new Date().toISOString(), level, msg, traceId: t?.traceId, ...fields }) as Record<string, unknown>;
  const line = process.env.LOG_FORMAT === 'texto' ? textLine(record) : JSON.stringify(record);
  if (sink) return sink(line, record);
  // error y warn van a stderr (así los separa Docker o systemd); lo demás a stdout.
  buffered(level === 'error' || level === 'warn' ? 2 : 1, line);
}

// Escritura en lotes: en Linux escribir a un pipe (Docker, systemd) es
// síncrono, así que una escritura por comando costaría una llamada al sistema
// cada vez. Se juntan las líneas de la misma vuelta del ciclo de eventos y se
// escriben de una sola vez. Al salir del proceso se escribe lo pendiente.
const pending: Record<1 | 2, string[]> = { 1: [], 2: [] }; // 1 = stdout, 2 = stderr
let scheduled = false;
function buffered(fd: 1 | 2, line: string) {
  pending[fd].push(line);
  if (pending[fd].length >= 256) return flushLogs();
  if (!scheduled) {
    scheduled = true;
    setImmediate(flushLogs);
  }
}

/** Escribe lo pendiente (también lo llaman las pruebas y el apagado). */
export function flushLogs(): void {
  scheduled = false;
  for (const fd of [1, 2] as const) {
    if (!pending[fd].length) continue;
    const text = `${pending[fd].join('\n')}\n`;
    pending[fd] = [];
    try {
      (fd === 2 ? process.stderr : process.stdout).write(text);
    } catch {
      // Si la salida está cerrada (EPIPE) no hay a dónde escribir; se sigue.
    }
  }
}
process.on('exit', flushLogs);

/** Formato legible para desarrollo: hora nivel mensaje campo=valor... */
function textLine(r: Record<string, unknown>): string {
  const { time, level, msg, ...rest } = r;
  const extra = Object.entries(rest).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : String(v)}`);
  return `${String(time).slice(11, 23)} ${String(level).toUpperCase().padEnd(5)} ${msg} ${extra.join(' ')}`.trimEnd();
}

export const logger = {
  debug: (msg: string, f?: Record<string, unknown>) => log('debug', msg, f),
  info: (msg: string, f?: Record<string, unknown>) => log('info', msg, f),
  warn: (msg: string, f?: Record<string, unknown>) => log('warn', msg, f),
  error: (msg: string, f?: Record<string, unknown>) => log('error', msg, f),
};
