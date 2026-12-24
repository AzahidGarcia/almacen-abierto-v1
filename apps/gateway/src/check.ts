// `--check`: prueba cada equipo y dice en español qué falla y qué revisar.
//
//   [OK]    IMP-01 token: variable ALMACEN_TOKEN_IMP01
//   [OK]    IMP-01 servidor: acepta el token
//   [FALLA] IMP-01 equipo: la impresora 192.168.1.50:9100 rechazó la conexión...
//
// No deja nada corriendo y no ejecuta órdenes: al servidor solo le manda un
// latido marcado como prueba, y al equipo solo le pregunta su estado.
import { mkdirSync, accessSync, constants } from 'node:fs';
import { buildEvent, DeviceClient } from '@almacen/device-sdk';
import { findAdapter } from './adapters/index.js';
import { resolveToken, type GatewayConfig } from './config.js';
import { silentLogger } from './log.js';
import { GATEWAY_VERSION } from './runner.js';

export interface CheckLine { level: 'OK' | 'FALLA' | 'AVISO'; device: string | null; what: string; detail: string }

export async function runCheck(cfg: GatewayConfig, opts: { env?: NodeJS.ProcessEnv; fetch?: typeof fetch } = {}): Promise<CheckLine[]> {
  const out: CheckLine[] = [];
  // Carpeta de la cola: si no se puede escribir, los eventos se perderían sin red.
  try {
    mkdirSync(cfg.cola.carpeta, { recursive: true });
    accessSync(cfg.cola.carpeta, constants.W_OK);
    out.push({ level: 'OK', device: null, what: 'cola', detail: `se puede escribir en ${cfg.cola.carpeta}` });
  } catch {
    out.push({ level: 'FALLA', device: null, what: 'cola', detail: `no se puede escribir en ${cfg.cola.carpeta}; revisa permisos del usuario del servicio` });
  }
  if (new URL(cfg.servidor.url).protocol === 'http:') out.push({ level: 'AVISO', device: null, what: 'servidor', detail: 'la conexión al servidor no va cifrada (http://)' });

  // Cada equipo se revisa en paralelo (con 30 equipos no hay que esperar uno tras otro).
  const perDevice = await Promise.all(cfg.equipos.map(async (d) => {
    const lines: CheckLine[] = [];
    const add = (level: CheckLine['level'], what: string, detail: string) => lines.push({ level, device: d.codigo, what, detail });
    if (!d.activo) { add('AVISO', 'equipo', 'está desactivado (activo: false); no se revisa'); return lines; }
    const def = findAdapter(d.adaptador)!;

    const tok = resolveToken(d, opts.env);
    if ('error' in tok) add('FALLA', 'token', tok.error);
    else {
      add('OK', 'token', d.token_env && (opts.env ?? process.env)[d.token_env] ? `variable ${d.token_env}` : `archivo ${d.token_archivo}`);
      try {
        const client = new DeviceClient({ serverUrl: cfg.servidor.url, token: tok.token, fetch: opts.fetch, timeoutMs: 10_000, userAgent: `almacen-gateway/${GATEWAY_VERSION}` });
        const out = await client.postEvents([buildEvent(d.codigo, { type: 'heartbeat', info: { prueba: true, gateway: GATEWAY_VERSION } })]);
        // El servidor acepta el token pero puede no aceptar el código (por ejemplo, el token es de otro equipo).
        const bad = out.rejected[0];
        if (bad) add('FALLA', 'servidor', `acepta el token pero no el equipo: ${bad.error?.message ?? bad.status}`);
        else add('OK', 'servidor', 'contesta y acepta el token');
      } catch (err) {
        add('FALLA', 'servidor', (err as Error).message);
      }
    }

    if (!def.check) add('AVISO', 'equipo', `el adaptador ${def.name} no tiene prueba automática; manda una orden "test" desde el WMS`);
    else {
      try {
        const r = await def.check(d.opciones, { deviceCode: d.codigo, log: silentLogger });
        add(r.ok ? 'OK' : 'FALLA', 'equipo', r.detail);
      } catch (err) {
        add('FALLA', 'equipo', `la prueba falló: ${(err as Error).message}`);
      }
    }
    return lines;
  }));
  return out.concat(...perDevice);
}

/** Texto para la terminal. */
export function formatCheck(lines: CheckLine[]): string {
  const rows = lines.map((l) => `${`[${l.level}]`.padEnd(8)}${l.device ? `${l.device} ` : ''}${l.what}: ${l.detail}`);
  const fails = lines.filter((l) => l.level === 'FALLA').length;
  rows.push('', fails ? `${fails} problema(s). Corrige lo marcado con [FALLA] y vuelve a correr --check.` : 'Todo en orden.');
  return rows.join('\n');
}
