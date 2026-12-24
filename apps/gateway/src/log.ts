// Registro legible para personas: una línea por suceso, con hora, nivel y equipo.
//
//   2026-12-23 10:15:02 INFO  [BASC-01] Peso estable 1250 g
//
// Con formato json (variable GATEWAY_LOG_FORMAT=json) cada línea es un JSON
// para Loki, Docker o cualquier colector:
//
//   {"time":"2026-12-23T16:15:02.000Z","level":"info","device":"BASC-01","msg":"Peso estable 1250 g"}
//
// Nunca se escriben tokens ni contraseñas. Lo que viene de un equipo (por
// ejemplo un código escaneado) se recorta para que una lectura rara no llene el registro.
import { appendFileSync } from 'node:fs';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
const ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const LABEL: Record<LogLevel, string> = { debug: 'DEBUG', info: 'INFO ', warn: 'AVISO', error: 'ERROR' };

export interface Logger {
  debug(device: string | null, msg: string): void;
  info(device: string | null, msg: string): void;
  warn(device: string | null, msg: string): void;
  error(device: string | null, msg: string): void;
}

/** Hora local en formato 2026-12-23 10:15:02 (más fácil de leer que ISO). */
function stamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** Recorta textos que vienen de fuera y quita saltos de línea (no se puede "inventar" una línea de registro). */
export function clip(text: string, max = 80): string {
  // eslint-disable-next-line no-control-regex -- se quitan a propósito los caracteres de control
  const clean = text.replace(/[\r\n\t]+/g, ' ').replace(/[\x00-\x1f\x7f]/g, '?');
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

export function createLogger(opts: { level?: LogLevel; file?: string; write?: (line: string) => void; format?: 'texto' | 'json' } = {}): Logger {
  const min = ORDER[opts.level ?? 'info'];
  const json = opts.format === 'json';
  const out = opts.write ?? ((line: string) => {
    process.stdout.write(`${line}\n`);
    if (opts.file) { try { appendFileSync(opts.file, `${line}\n`); } catch {} }
  });
  const make = (level: LogLevel) => (device: string | null, msg: string) => {
    if (ORDER[level] < min) return;
    if (json) out(JSON.stringify({ time: new Date().toISOString(), level, device: device ?? undefined, msg: msg.replace(/[\r\n]+/g, ' ') }));
    else out(`${stamp()} ${LABEL[level]} ${device ? `[${device}] ` : ''}${msg}`);
  };
  return { debug: make('debug'), info: make('info'), warn: make('warn'), error: make('error') };
}

/** Registro que no escribe nada (pruebas). */
export const silentLogger: Logger = { debug() {}, info() {}, warn() {}, error() {} };

/**
 * Registro que además manda cada ERROR al servidor (pantalla "Errores"), para
 * que soporte vea que un equipo falla sin entrar a la computadora del gateway.
 * Para no saturar: el mismo mensaje del mismo equipo se manda a lo más una vez
 * por minuto, y en total a lo más 30 por minuto. Si el servidor no contesta,
 * solo queda en el registro local.
 */
export function withErrorReporting(base: Logger, report: (device: string | null, msg: string) => Promise<void>): Logger {
  const sent = new Map<string, number>();
  let windowStart = Date.now();
  let inWindow = 0;
  return {
    ...base,
    error(device, msg) {
      base.error(device, msg);
      const now = Date.now();
      if (now - windowStart > 60_000) { windowStart = now; inWindow = 0; sent.clear(); }
      // Mismo error aunque cambien números o ids: se comparan sin dígitos.
      const key = `${device ?? '-'}:${msg.replace(/\d+/g, '#').slice(0, 120)}`;
      if (sent.has(key) || inWindow >= 30) return;
      sent.set(key, now);
      inWindow += 1;
      report(device, msg).catch(() => undefined);
    },
  };
}
