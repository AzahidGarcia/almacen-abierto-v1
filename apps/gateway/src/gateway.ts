// El gateway: lee la configuración y arranca un DeviceRunner por equipo activo.
import { DeviceClient } from '@almacen/device-sdk';
import { findAdapter } from './adapters/index.js';
import { resolveToken, type GatewayConfig } from './config.js';
import { withErrorReporting, type Logger } from './log.js';
import { DeviceRunner, GATEWAY_VERSION, type RunnerStatus } from './runner.js';

export interface GatewayOptions {
  /** Para pruebas: otro fetch. */
  fetch?: typeof fetch;
  env?: NodeJS.ProcessEnv;
}

export class Gateway {
  private runners: DeviceRunner[] = [];

  private readonly log: Logger;
  // Cliente de cada equipo, para mandar sus errores al servidor con su propio token.
  private readonly clients = new Map<string, DeviceClient>();

  constructor(private readonly cfg: GatewayConfig, log: Logger, private readonly opts: GatewayOptions = {}) {
    // Los errores también van al rastreo de errores del servidor (POST /api/devices/errors).
    this.log = withErrorReporting(log, async (device, msg) => {
      const client = (device && this.clients.get(device)) || this.clients.values().next().value;
      if (client) await client.reportError({ message: msg, deviceCode: device ?? undefined, where: 'gateway', release: GATEWAY_VERSION });
    });
  }

  /**
   * Arranca todos los equipos activos. Un equipo sin token no detiene a los
   * demás: se avisa en el registro y se sigue.
   */
  async start(): Promise<void> {
    const active = this.cfg.equipos.filter((d) => d.activo);
    this.log.info(null, `Gateway ${GATEWAY_VERSION}: ${active.length} equipo(s) contra ${this.cfg.servidor.url}. Cola en ${this.cfg.cola.carpeta}.`);
    for (const d of active) {
      const def = findAdapter(d.adaptador)!; // la configuración ya validó que existe
      const tok = resolveToken(d, this.opts.env);
      if ('error' in tok) { this.log.error(d.codigo, `${tok.error} Este equipo no se conectará.`); continue; }
      const client = new DeviceClient({ serverUrl: this.cfg.servidor.url, token: tok.token, fetch: this.opts.fetch, userAgent: `almacen-gateway/${GATEWAY_VERSION}` });
      this.clients.set(d.codigo, client);
      const runner = new DeviceRunner(d, this.cfg, def, client, this.log);
      this.runners.push(runner);
      await runner.start();
    }
  }

  async stop(): Promise<void> {
    await Promise.all(this.runners.map((r) => r.stop()));
    this.runners = [];
    this.log.info(null, 'Gateway detenido.');
  }

  status(): RunnerStatus[] { return this.runners.map((r) => r.status()); }
}
