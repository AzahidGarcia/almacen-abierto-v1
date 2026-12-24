// Levanta TODO junto para probar sin hardware: impresora, báscula, escáneres,
// lector RFID, broker MQTT y un equipo webhook simulados, más el gateway.
//
//   pnpm --filter @almacen/gateway simular
//       Usa un servidor falso en memoria (no necesita el WMS ni Postgres).
//
//   pnpm --filter @almacen/gateway simular -- --servidor http://127.0.0.1:3000
//       Contra el WMS local. Registra antes los equipos SIM-IMP-01, SIM-BASC-01,
//       SIM-ESC-01, SIM-ESC-02, SIM-RFID-01, SIM-MQTT-01 y SIM-WEB-01 y pon sus
//       tokens en ALMACEN_TOKEN_SIM_IMP_01, ALMACEN_TOKEN_SIM_BASC_01, etc.
//
//   --segundos 30   termina solo después de ese tiempo (por defecto, hasta Ctrl+C)
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { startFakeDeviceServer, type FakeDeviceServer } from '@almacen/device-sdk/testing';
import { validateConfig } from '../config.js';
import { Gateway } from '../gateway.js';
import { createLogger } from '../log.js';
import { startMiniBroker } from './mqtt-broker.js';
import { startPrinterSim } from './printer.js';
import { startRfidSim } from './rfid.js';
import { startScaleSim } from './scale.js';
import { startScannerSim } from './scanner.js';

const args = process.argv.slice(2);
const value = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };

const CODES = ['SIM-IMP-01', 'SIM-BASC-01', 'SIM-ESC-01', 'SIM-ESC-02', 'SIM-RFID-01', 'SIM-MQTT-01', 'SIM-WEB-01'] as const;
const envName = (code: string) => `ALMACEN_TOKEN_${code.replace(/-/g, '_')}`;

async function main() {
  const realServer = value('servidor');
  const seconds = Number(value('segundos') ?? 0);
  const say = (m: string) => console.log(`[simulación] ${m}`);

  // 1. Equipos simulados.
  const labelsDir = path.resolve('etiquetas-simuladas');
  const printer = await startPrinterSim({ dir: labelsDir, log: say });
  const scale = await startScaleSim({ intervalMs: 200 });
  const scanner = await startScannerSim();
  const handScanner = await startScannerSim({ suffix: '\r' });
  const rfid = await startRfidSim();
  const broker = await startMiniBroker();
  const webhookPort = 18_700 + Math.floor(Math.random() * 200);

  // 2. Servidor: falso en memoria o el WMS real.
  let fake: FakeDeviceServer | null = null;
  const env: NodeJS.ProcessEnv = { ...process.env };
  let url: string;
  if (realServer) {
    const missing = CODES.filter((c) => !env[envName(c)]);
    if (missing.length) {
      console.error(`Faltan los tokens de: ${missing.join(', ')}.\nRegistra esos equipos en el WMS y pon cada token en ${missing.map(envName).join(', ')}.`);
      process.exit(2);
    }
    url = realServer;
  } else {
    const devices: Record<string, string> = {};
    for (const c of CODES) { devices[`sim-${c}`] = c; env[envName(c)] = `sim-${c}`; }
    fake = await startFakeDeviceServer({ devices });
    url = fake.url;
    say(`Servidor falso en ${url} (no guarda nada).`);
  }

  // 3. Configuración del gateway apuntando a los simuladores.
  const cfg = validateConfig({
    servidor: { url, espera_ordenes_s: 10 },
    cola: { carpeta: mkdtempSync(path.join(tmpdir(), 'gateway-simulacion-')) },
    latido_s: 30,
    equipos: [
      { codigo: 'SIM-IMP-01', token_env: envName('SIM-IMP-01'), adaptador: 'zpl-tcp', opciones: { host: '127.0.0.1', puerto: printer.port } },
      { codigo: 'SIM-BASC-01', token_env: envName('SIM-BASC-01'), adaptador: 'scale-serial', opciones: { ruta: `tcp://127.0.0.1:${scale.port}` } },
      { codigo: 'SIM-ESC-01', token_env: envName('SIM-ESC-01'), adaptador: 'scanner-tcp', opciones: { modo: 'cliente', host: '127.0.0.1', puerto: scanner.port } },
      { codigo: 'SIM-ESC-02', token_env: envName('SIM-ESC-02'), adaptador: 'scanner-serial', opciones: { ruta: `tcp://127.0.0.1:${handScanner.port}`, sufijo: 'CR' } },
      { codigo: 'SIM-RFID-01', token_env: envName('SIM-RFID-01'), adaptador: 'rfid-tcp', opciones: { modo: 'cliente', host: '127.0.0.1', puerto: rfid.port } },
      { codigo: 'SIM-MQTT-01', token_env: envName('SIM-MQTT-01'), adaptador: 'mqtt-generic', opciones: {
        url: broker.url,
        escuchar: [{ tema: 'planta/banda1/caja', tipo: 'scan', formato: 'texto' }],
        ordenes: { tema: 'planta/{equipo}/ordenes/{tipo}' },
      } },
      { codigo: 'SIM-WEB-01', token_env: envName('SIM-WEB-01'), adaptador: 'http-webhook', opciones: { escuchar: { host: '127.0.0.1', puerto: webhookPort } } },
    ],
  });

  const gw = new Gateway(cfg, createLogger({ level: 'info' }), { env });
  await gw.start();

  // 4. Actividad: algo pasa cada 2 segundos.
  let tick = 0;
  const timer = setInterval(() => {
    tick++;
    const n = String(tick).padStart(4, '0');
    scanner.scan(`750100000${n}`);
    if (tick % 2 === 0) handScanner.scan(`LPN-${n}`);
    scale.setWeight(1000 + (tick % 5) * 250, tick % 3 !== 0);
    if (tick % 3 === 0) rfid.read([`E28011700000020${n}AB`, `E28011700000020${n}AC`], String(1 + (tick % 4)));
    broker.publish('planta/banda1/caja', `CAJA-${n}`);
    if (tick % 4 === 0) fetch(`http://127.0.0.1:${webhookPort}/evento`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'light_ack', slot: `A-${n}`, qty: 1 }) }).catch(() => {});
    // Con el servidor falso, el "WMS" también manda órdenes.
    if (fake && tick % 3 === 0) fake.queueCommand('SIM-IMP-01', { type: 'print', language: 'zpl', payload: `^XA^FO40,40^A0N,40,40^FDLPN-${n}^FS^XZ`, copies: 1 });
    if (fake && tick % 5 === 0) fake.queueCommand('SIM-BASC-01', { type: 'tare' });
    if (fake && tick % 6 === 0) fake.queueCommand('SIM-MQTT-01', { type: 'divert', containerCode: `CAJA-${n}`, lane: '2' });
  }, 2000);

  const stop = async () => {
    clearInterval(timer);
    await gw.stop();
    if (fake) {
      const byType: Record<string, number> = {};
      for (const e of fake.events) byType[e.type] = (byType[e.type] ?? 0) + 1;
      say(`Eventos recibidos por el servidor: ${JSON.stringify(byType)}; repetidos ignorados: ${fake.duplicates}.`);
      say(`Órdenes confirmadas: ${fake.acks.filter((a) => a.ok).length} bien, ${fake.acks.filter((a) => !a.ok).length} con problema.`);
      await fake.close();
    }
    say(`Etiquetas impresas: ${printer.jobs.length} (en ${labelsDir}).`);
    await Promise.all([printer.close(), scale.close(), scanner.close(), handScanner.close(), rfid.close(), broker.close()]);
  };

  say(`Todo corriendo. ${seconds ? `Termina en ${seconds} s.` : 'Ctrl+C para terminar.'}`);
  await new Promise<void>((resolve) => {
    if (seconds > 0) setTimeout(resolve, seconds * 1000);
    process.once('SIGINT', resolve);
    process.once('SIGTERM', resolve);
  });
  await stop();
  process.exit(0);
}

main().catch((err) => { console.error(err); process.exit(1); });
