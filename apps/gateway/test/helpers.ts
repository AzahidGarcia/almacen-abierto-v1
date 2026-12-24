// Utilidades de las pruebas del gateway.
import { mkdtempSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DeviceEvent } from '@almacen/device-contract';
import { validateConfig, type GatewayConfig } from '../src/config.js';
import type { Logger } from '../src/log.js';

/** Un puerto libre en este momento. */
export async function freePort(): Promise<number> {
  const s = createServer();
  await new Promise<void>((r) => s.listen(0, '127.0.0.1', r));
  const port = (s.address() as { port: number }).port;
  await new Promise((r) => s.close(r));
  return port;
}

export const tempDir = () => mkdtempSync(path.join(tmpdir(), 'gw-prueba-'));

/** Espera a que algo se cumpla (o falla con el mensaje). */
export async function waitFor(fn: () => boolean, msg: string, timeoutMs = 5000): Promise<void> {
  const end = Date.now() + timeoutMs;
  while (!fn()) {
    if (Date.now() > end) throw new Error(`No pasó a tiempo: ${msg}`);
    await new Promise((r) => setTimeout(r, 10));
  }
}

/** Registro que guarda las líneas para revisarlas. */
export function memoryLogger(): Logger & { lines: string[] } {
  const lines: string[] = [];
  const add = (lvl: string) => (d: string | null, m: string) => { lines.push(`${lvl} ${d ?? '-'} ${m}`); };
  return { lines, debug: add('debug'), info: add('info'), warn: add('warn'), error: add('error') };
}

/** Recolector de eventos para probar adaptadores sueltos. */
export function collector() {
  const events: DeviceEvent[] = [];
  return { events, emit: (e: DeviceEvent) => { events.push(e); } };
}

/** Configuración con valores por defecto para pruebas. */
export function testConfig(url: string, equipos: unknown[], extra: Record<string, unknown> = {}): GatewayConfig {
  return validateConfig({ servidor: { url, espera_ordenes_s: 1 }, cola: { carpeta: tempDir() }, latido_s: 3600, equipos, ...extra });
}
