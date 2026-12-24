// Programa del gateway.
//
//   pnpm --filter @almacen/gateway start -- --config gateway.yaml
//   pnpm --filter @almacen/gateway start -- --config gateway.yaml --check
//   pnpm --filter @almacen/gateway start -- --adaptadores      (lista los adaptadores)
import { ADAPTERS } from './adapters/index.js';
import { runCheck, formatCheck } from './check.js';
import { ConfigError, loadConfig } from './config.js';
import { Gateway } from './gateway.js';
import { createLogger } from './log.js';

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(`--${n}`);
const value = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };

async function main(): Promise<number> {
  if (flag('ayuda') || flag('help')) {
    console.log('Uso: gateway --config archivo.yaml [--check] [--adaptadores]\nVer docs/manuales/equipos/README.md');
    return 0;
  }
  if (flag('adaptadores')) {
    for (const a of ADAPTERS) console.log(`${a.name.padEnd(16)} ${a.description}`);
    return 0;
  }
  const file = value('config') ?? process.env.ALMACEN_GATEWAY_CONFIG ?? 'gateway.yaml';
  let cfg;
  try { cfg = loadConfig(file); } catch (err) {
    console.error(err instanceof ConfigError ? err.message : `Error al leer la configuración: ${(err as Error).message}`);
    return 2;
  }
  if (flag('check')) {
    console.log(`Revisando ${cfg.equipos.length} equipo(s) contra ${cfg.servidor.url}...\n`);
    const lines = await runCheck(cfg);
    console.log(formatCheck(lines));
    return lines.some((l) => l.level === 'FALLA') ? 1 : 0;
  }
  // GATEWAY_LOG_FORMAT=json: una línea JSON por suceso (para Loki, Docker o un colector).
  const log = createLogger({ level: cfg.registro.nivel, file: cfg.registro.archivo, format: process.env.GATEWAY_LOG_FORMAT === 'json' ? 'json' : 'texto' });
  const gw = new Gateway(cfg, log);
  await gw.start();
  // Detener limpio con Ctrl+C o cuando el servicio (systemd / Windows) lo pide.
  await new Promise<void>((resolve) => {
    process.once('SIGINT', resolve);
    process.once('SIGTERM', resolve);
  });
  await gw.stop();
  return 0;
}

main().then((code) => process.exit(code), (err) => { console.error(err); process.exit(1); });
