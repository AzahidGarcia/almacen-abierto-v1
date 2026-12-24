// El gateway completo contra un servidor falso que implementa DEVICE_API:
// eventos, órdenes con espera larga, ack, cola sin red y --check.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { startFakeDeviceServer, type FakeDeviceServer } from '@almacen/device-sdk/testing';
import { formatCheck, runCheck } from '../src/check.js';
import { Gateway } from '../src/gateway.js';
import { CommandJournal, fileBase } from '../src/queue.js';
import { startPrinterSim } from '../src/simulators/printer.js';
import { startScaleSim } from '../src/simulators/scale.js';
import { sendScans } from '../src/simulators/scanner.js';
import { freePort, memoryLogger, testConfig, waitFor } from './helpers.js';

const cleanup: (() => Promise<unknown>)[] = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!().catch(() => {}); });

const env = { TOK_IMP: 'tok-imp', TOK_BASC: 'tok-basc', TOK_ESC: 'tok-esc' };
const devices = { 'tok-imp': 'IMP-01', 'tok-basc': 'BASC-01', 'tok-esc': 'ESC-01' };

async function server(opts: { redeliverMs?: number } = {}): Promise<FakeDeviceServer> {
  const s = await startFakeDeviceServer({ devices, ...opts });
  cleanup.push(() => s.close());
  return s;
}

async function gateway(cfg: ReturnType<typeof testConfig>) {
  const log = memoryLogger();
  const gw = new Gateway(cfg, log, { env });
  await gw.start();
  cleanup.push(() => gw.stop());
  return { gw, log };
}

describe('gateway completo', () => {
  it('báscula → eventos al servidor; servidor → orden de impresión → ack', async () => {
    const srv = await server();
    const printer = await startPrinterSim();
    const scale = await startScaleSim({ intervalMs: 20 });
    cleanup.push(() => printer.close(), () => scale.close());
    scale.setWeight(2500, true);
    await gateway(testConfig(srv.url, [
      { codigo: 'IMP-01', token_env: 'TOK_IMP', adaptador: 'zpl-tcp', opciones: { host: '127.0.0.1', puerto: printer.port } },
      { codigo: 'BASC-01', token_env: 'TOK_BASC', adaptador: 'scale-serial', opciones: { ruta: `tcp://127.0.0.1:${scale.port}` } },
    ]));
    await waitFor(() => srv.events.some((e) => e.type === 'weight' && e.grams === 2500 && e.deviceCode === 'BASC-01'), 'peso en el servidor');
    // Latido inicial de cada equipo.
    await waitFor(() => srv.events.filter((e) => e.type === 'heartbeat').length >= 2, 'latidos');

    const order = srv.queueCommand('IMP-01', { type: 'print', language: 'zpl', payload: '^XA^FDLPN-1^FS^XZ', copies: 1 });
    const [ack] = await srv.waitForAcks(1);
    expect(ack).toMatchObject({ commandId: order.id, ok: true, deviceCode: 'IMP-01' });
    await waitFor(() => printer.jobs.length === 1, 'etiqueta en la impresora');

    const tare = srv.queueCommand('BASC-01', { type: 'tare' });
    await srv.waitForAcks(2);
    expect(srv.acks.find((a) => a.commandId === tare.id)?.ok).toBe(true);
    await waitFor(() => scale.tares === 1, 'tara');
  });

  it('sin red guarda en disco y al volver manda todo una sola vez, en orden', async () => {
    const srv = await server();
    const port = await freePort();
    const { gw, log } = await gateway(testConfig(srv.url, [
      { codigo: 'ESC-01', token_env: 'TOK_ESC', adaptador: 'scanner-tcp', opciones: { modo: 'servidor', host: '127.0.0.1', puerto: port } },
    ]));
    await waitFor(() => srv.events.some((e) => e.type === 'heartbeat'), 'latido inicial');
    srv.setOffline(true);
    await sendScans('127.0.0.1', port, ['C1', 'C2', 'C3']);
    await waitFor(() => gw.status()[0]!.queued === 3 && !gw.status()[0]!.online, 'tres en cola, sin red');
    expect(log.lines.join('\n')).toMatch(/se guardan en disco/);
    srv.setOffline(false);
    await waitFor(() => srv.events.filter((e) => e.type === 'scan').length === 3, 'tres lecturas al volver', 8000);
    await new Promise((r) => setTimeout(r, 300));
    const scans = srv.events.filter((e) => e.type === 'scan');
    expect(scans.map((e) => (e.type === 'scan' ? e.data : ''))).toEqual(['C1', 'C2', 'C3']);
    expect(srv.duplicates).toBe(0);
    expect(gw.status()[0]!.queued).toBe(0);
    expect(log.lines.join('\n')).toMatch(/Conexión con el servidor recuperada/);
  }, 15_000);

  it('lo que quedó en disco de una ejecución anterior se manda al arrancar', async () => {
    const srv = await server();
    const port = await freePort();
    const cfg = testConfig(srv.url, [{ codigo: 'ESC-01', token_env: 'TOK_ESC', adaptador: 'scanner-tcp', opciones: { modo: 'servidor', host: '127.0.0.1', puerto: port } }]);
    srv.setOffline(true);
    const first = new Gateway(cfg, memoryLogger(), { env });
    await first.start();
    await sendScans('127.0.0.1', port, ['ANTES-1', 'ANTES-2']);
    await waitFor(() => first.status()[0]!.queued === 2, 'en cola');
    await first.stop(); // "se fue la luz"
    expect(readFileSync(`${fileBase(cfg.cola.carpeta, 'ESC-01')}.jsonl`, 'utf8').trim().split('\n')).toHaveLength(2);
    srv.setOffline(false);
    const { log } = await gateway(cfg);
    await waitFor(() => srv.events.filter((e) => e.type === 'scan').length === 2, 'enviados al arrancar');
    expect(log.lines.join('\n')).toMatch(/2 evento\(s\) guardados de antes/);
  });

  it('un evento que el servidor recibe pero no acepta se aparta con su motivo y no tapa la cola', async () => {
    const srv = await server();
    const port = await freePort();
    // El token es de ESC-01 pero el archivo dice ESC-99: el servidor contesta 200 con "rejected".
    const cfg = testConfig(srv.url, [{ codigo: 'ESC-99', token_env: 'TOK_ESC', adaptador: 'scanner-tcp', opciones: { modo: 'servidor', host: '127.0.0.1', puerto: port } }]);
    const { gw, log } = await gateway(cfg);
    await sendScans('127.0.0.1', port, ['X1']);
    await waitFor(() => log.lines.some((l) => /no aceptó un evento scan/.test(l)), 'aviso en el registro');
    expect(gw.status()[0]!.queued).toBe(0);
    expect(srv.events.filter((e) => e.type === 'scan')).toHaveLength(0);
    expect(readFileSync(`${fileBase(cfg.cola.carpeta, 'ESC-99')}.rechazados.jsonl`, 'utf8')).toMatch(/unknown_device/);
  });

  it('si la confirmación se pierde, se reintenta sin volver a imprimir', async () => {
    const srv = await server();
    const printer = await startPrinterSim();
    cleanup.push(() => printer.close());
    await gateway(testConfig(srv.url, [{ codigo: 'IMP-01', token_env: 'TOK_IMP', adaptador: 'zpl-tcp', opciones: { host: '127.0.0.1', puerto: printer.port } }]));
    await waitFor(() => srv.events.some((e) => e.type === 'heartbeat'), 'arranque');
    srv.failNext(503, 1); // la siguiente llamada nueva (el ack) falla
    const order = srv.queueCommand('IMP-01', { type: 'print', language: 'zpl', payload: '^XA^FDuna vez^FS^XZ', copies: 1 });
    const [ack] = await srv.waitForAcks(1, 8000);
    expect(ack).toMatchObject({ commandId: order.id, ok: true });
    await waitFor(() => printer.jobs.length === 1, 'etiqueta en la impresora');
    await new Promise((r) => setTimeout(r, 100));
    expect(printer.jobs).toHaveLength(1);
  }, 12_000);

  it('una orden que el servidor vuelve a mandar y ya se hizo solo se vuelve a confirmar', async () => {
    const srv = await server();
    const printer = await startPrinterSim();
    cleanup.push(() => printer.close());
    const cfg = testConfig(srv.url, [{ codigo: 'IMP-01', token_env: 'TOK_IMP', adaptador: 'zpl-tcp', opciones: { host: '127.0.0.1', puerto: printer.port } }]);
    const order = srv.queueCommand('IMP-01', { type: 'print', language: 'zpl', payload: '^XA^XZ', copies: 1 });
    // La bitácora dice que ya se imprimió y se confirmó (el servidor no se enteró).
    const j = new CommandJournal(cfg.cola.carpeta, 'IMP-01');
    j.begin(order.id); j.finish(order.id, { ok: true }); j.markAcked(order.id);
    await gateway(cfg);
    const [ack] = await srv.waitForAcks(1);
    expect(ack).toMatchObject({ commandId: order.id, ok: true });
    expect(printer.jobs).toHaveLength(0);
  });

  it('una orden a medias cuando se reinició el gateway no se repite a ciegas', async () => {
    const srv = await server();
    const printer = await startPrinterSim();
    cleanup.push(() => printer.close());
    const cfg = testConfig(srv.url, [{ codigo: 'IMP-01', token_env: 'TOK_IMP', adaptador: 'zpl-tcp', opciones: { host: '127.0.0.1', puerto: printer.port } }]);
    const order = srv.queueCommand('IMP-01', { type: 'print', language: 'zpl', payload: '^XA^XZ', copies: 1 });
    new CommandJournal(cfg.cola.carpeta, 'IMP-01').begin(order.id); // quedó "a medias"
    await gateway(cfg);
    const [ack] = await srv.waitForAcks(1);
    expect(ack).toMatchObject({ commandId: order.id, ok: false });
    expect(ack!.reason).toMatch(/se reinició/);
    expect(printer.jobs).toHaveLength(0);
  });

  it('un equipo sin token no detiene a los demás', async () => {
    const srv = await server();
    const port = await freePort();
    const { log } = await gateway(testConfig(srv.url, [
      { codigo: 'IMP-01', token_env: 'NO_EXISTE', adaptador: 'zpl-tcp', opciones: { host: '127.0.0.1' } },
      { codigo: 'ESC-01', token_env: 'TOK_ESC', adaptador: 'scanner-tcp', opciones: { modo: 'servidor', host: '127.0.0.1', puerto: port } },
    ]));
    await sendScans('127.0.0.1', port, ['OK-1']);
    await waitFor(() => srv.events.some((e) => e.type === 'scan'), 'lectura del otro equipo');
    expect(log.lines.join('\n')).toMatch(/Falta la variable de entorno NO_EXISTE/);
  });

  it('token equivocado: error claro y los eventos esperan en disco', async () => {
    const srv = await server();
    const port = await freePort();
    const log = memoryLogger();
    const gw = new Gateway(testConfig(srv.url, [{ codigo: 'ESC-01', token_env: 'TOK_ESC', adaptador: 'scanner-tcp', opciones: { modo: 'servidor', host: '127.0.0.1', puerto: port } }]), log, { env: { TOK_ESC: 'malo' } });
    await gw.start();
    cleanup.push(() => gw.stop());
    await sendScans('127.0.0.1', port, ['X']);
    await waitFor(() => log.lines.some((l) => l.startsWith('error') && /token/.test(l)), 'error de token');
    expect(gw.status()[0]!.queued).toBe(1);
  });
});

describe('--check', () => {
  it('dice qué está bien y qué falla, en español', async () => {
    const srv = await server();
    const printer = await startPrinterSim();
    cleanup.push(() => printer.close());
    const deadPort = await freePort();
    const cfg = testConfig(srv.url, [
      { codigo: 'IMP-01', token_env: 'TOK_IMP', adaptador: 'zpl-tcp', opciones: { host: '127.0.0.1', puerto: printer.port } },
      { codigo: 'BASC-01', token_env: 'TOK_BASC', adaptador: 'scale-serial', opciones: { ruta: `tcp://127.0.0.1:${deadPort}` } },
      { codigo: 'ESC-01', token_env: 'FALTA', adaptador: 'scanner-tcp', opciones: { modo: 'cliente', host: '127.0.0.1', puerto: deadPort } },
    ]);
    const lines = await runCheck(cfg, { env: { ...env, TOK_BASC: 'equivocado' } });
    const text = formatCheck(lines);
    expect(lines.find((l) => l.device === 'IMP-01' && l.what === 'servidor')?.level).toBe('OK');
    expect(lines.find((l) => l.device === 'IMP-01' && l.what === 'equipo')).toMatchObject({ level: 'OK', detail: expect.stringMatching(/lista/) });
    expect(lines.find((l) => l.device === 'BASC-01' && l.what === 'servidor')).toMatchObject({ level: 'FALLA', detail: expect.stringMatching(/token/) });
    expect(lines.find((l) => l.device === 'BASC-01' && l.what === 'equipo')).toMatchObject({ level: 'FALLA', detail: expect.stringMatching(/rechazó la conexión/) });
    expect(lines.find((l) => l.device === 'ESC-01' && l.what === 'token')).toMatchObject({ level: 'FALLA', detail: expect.stringMatching(/FALTA/) });
    expect(text).toMatch(/problema\(s\)/);
    // La prueba no ejecuta órdenes; solo manda un latido marcado como prueba.
    expect(srv.events.every((e) => e.type === 'heartbeat')).toBe(true);
  });
});
