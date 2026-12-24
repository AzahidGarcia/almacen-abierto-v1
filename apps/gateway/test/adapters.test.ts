// Cada adaptador contra su simulador (sin hardware).
import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import type { DeviceAdapter, DeviceCommand } from '@almacen/device-contract';
import { findAdapter } from '../src/adapters/index.js';
import { parseHostStatus, textToZpl } from '../src/adapters/zpl-tcp.js';
import { parseScaleLine, WeightFilter } from '../src/adapters/scale-serial.js';
import { parseTagJson, TagBatcher } from '../src/adapters/rfid-tcp.js';
import { topicMatches } from '../src/adapters/mqtt-generic.js';
import { LineSplitter } from '../src/adapters/shared/lines.js';
import { cleanScan } from '../src/adapters/shared/scan.js';
import { startMiniBroker } from '../src/simulators/mqtt-broker.js';
import { startPrinterSim } from '../src/simulators/printer.js';
import { postRfid, startRfidSim } from '../src/simulators/rfid.js';
import { startScaleSim } from '../src/simulators/scale.js';
import { sendScans, startScannerSim } from '../src/simulators/scanner.js';
import { collector, freePort, memoryLogger, waitFor } from './helpers.js';

const cleanup: (() => Promise<unknown>)[] = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!().catch(() => {}); });

/** Crea y arranca un adaptador; se detiene solo al final de la prueba. */
async function start(name: string, options: Record<string, unknown>, deviceCode = 'EQ-01') {
  const def = findAdapter(name)!;
  const log = memoryLogger();
  const a: DeviceAdapter = def.create({ deviceCode, log });
  const c = collector();
  await a.start(def.options ? (def.options.parse(options) as Record<string, unknown>) : options, c.emit);
  cleanup.push(() => a.stop());
  return { a, ...c, log, def };
}

const cmd = (c: Record<string, unknown>) => ({ id: randomUUID(), deviceCode: 'EQ-01', at: new Date().toISOString(), ...c }) as DeviceCommand;

describe('piezas sueltas', () => {
  it('parte lecturas por sufijo y por silencio', async () => {
    const got: string[] = [];
    const s = new LineSplitter(null, (l) => got.push(l));
    s.push('ABC\r'); s.push('\nDEF\n'); s.push('GH');
    expect(got).toEqual(['ABC', 'DEF']);
    const idle: string[] = [];
    const s2 = new LineSplitter('', (l) => idle.push(l), 20);
    s2.push('123'); s2.push('456');
    await new Promise((r) => setTimeout(r, 50));
    expect(idle).toEqual(['123456']);
  });

  it('limpia códigos con prefijo AIM', () => {
    expect(cleanScan(']E07501234567890', { sufijo: 'auto', longitud_minima: 1, prefijo_aim: true })).toEqual({ data: '7501234567890', symbology: 'EAN_UPC' });
    expect(cleanScan('X', { sufijo: 'auto', longitud_minima: 3, prefijo_aim: false })).toBeNull();
  });

  it('entiende el estado ~HS de la impresora', () => {
    const raw = '\x02030,1,0,1245,000,0,0,0,000,0,0,0\x03\r\n\x02000,0,1,0,0,2,4,0,00000000,1,000\x03\r\n\x021234,0\x03\r\n';
    expect(parseHostStatus(raw)).toMatchObject({ paperOut: true, headOpen: true, paused: false });
    expect(textToZpl('Hola ^XZ')).toMatch(/^\^XA.*Hola {2}XZ.*\^XZ$/);
  });

  it('lee formatos de báscula comunes', () => {
    const o = { formato: 'auto' as const, unidad_por_defecto: 'kg' as const, marcas_estable: ['ST'], marcas_inestable: ['US', 'MO', 'M', '?'] };
    expect(parseScaleLine('ST,GS,+  1.250kg', o)).toEqual({ grams: 1250, stable: true });
    expect(parseScaleLine('US,GS,+  0.800kg', o)).toEqual({ grams: 800, stable: false });
    expect(parseScaleLine('   2,5 lb', o)).toEqual({ grams: 1134, stable: null });
    expect(parseScaleLine('W: 12.0', o)).toEqual({ grams: 12000, stable: null });
    const rx = { ...o, formato: 'regex' as const, expresion: '^(?<estado>[SD])\\s+(?<peso>\\d+)(?<unidad>g)$' };
    expect(parseScaleLine('S 0450g', rx)).toEqual({ grams: 450, stable: null });
    expect(parseScaleLine('basura', o)).toBeNull();
  });

  it('no satura: manda cuando cambia o se estabiliza', () => {
    const f = new WeightFilter({ lecturas_iguales_para_estable: 3, cambio_minimo_g: 5, intervalo_minimo_ms: 500 });
    const out = [
      f.push({ grams: 0, stable: true }, 0),
      f.push({ grams: 0, stable: true }, 100), // igual: no
      f.push({ grams: 900, stable: false }, 200), // inestable pero muy pronto: no
      f.push({ grams: 1200, stable: false }, 800), // inestable, cambió y pasó el intervalo: sí
      f.push({ grams: 1250, stable: true }, 900), // se estabiliza: sí
      f.push({ grams: 1250, stable: true }, 1000), // mismo estable: no
      f.push({ grams: 1251, stable: true }, 1100), // cambio menor al mínimo: no
    ];
    expect(out).toEqual([{ grams: 0, stable: true }, null, null, { grams: 1200, stable: false }, { grams: 1250, stable: true }, null, null]);
    // Sin marcas: estable tras 3 lecturas iguales.
    const g = new WeightFilter({ lecturas_iguales_para_estable: 3, cambio_minimo_g: 5, intervalo_minimo_ms: 0 });
    const r = [500, 500, 500].map((w, i) => g.push({ grams: w, stable: null }, i * 10));
    expect(r).toEqual([{ grams: 500, stable: false }, null, { grams: 500, stable: true }]);
  });

  it('RFID: agrupa, quita repetidos y entiende varios JSON', () => {
    const sent: { epcs: string[]; antenna?: string }[] = [];
    const b = new TagBatcher({ agrupar_ms: 1000, ignorar_repetidos_ms: 2000, solo_hex: true }, (epcs, antenna) => sent.push({ epcs, antenna }));
    b.add({ epc: 'e200aa', antenna: '1' }, 0); b.add({ epc: 'E200AA', antenna: '1' }, 10); b.add({ epc: 'NOHEX!' }, 20); b.add({ epc: 'E200BB', antenna: '2' }, 30);
    b.flush();
    expect(sent).toEqual([{ epcs: ['E200AA'], antenna: '1' }, { epcs: ['E200BB'], antenna: '2' }]);
    expect(parseTagJson({ epcs: ['A1', 'A2'], antenna: 3 })).toEqual([{ epc: 'A1', antenna: '3' }, { epc: 'A2', antenna: '3' }]);
    expect(parseTagJson([{ data: { idHex: 'B1', antenna: 1 } }, { epc: 'B2' }])).toEqual([{ epc: 'B1', antenna: '1' }, { epc: 'B2', antenna: undefined }]);
  });

  it('temas MQTT con comodines', () => {
    expect(topicMatches('planta/+/peso', 'planta/b1/peso')).toBe(true);
    expect(topicMatches('planta/#', 'planta/b1/peso')).toBe(true);
    expect(topicMatches('planta/+', 'planta/b1/peso')).toBe(false);
  });
});

describe('zpl-tcp con la impresora simulada', () => {
  it('imprime ZPL y texto, con copias', async () => {
    const sim = await startPrinterSim();
    cleanup.push(() => sim.close());
    const { a } = await start('zpl-tcp', { host: '127.0.0.1', puerto: sim.port });
    expect(await a.send(cmd({ type: 'print', language: 'zpl', payload: '^XA^FO10,10^FDHola^FS^XZ', copies: 2 }))).toEqual({ ok: true });
    expect(await a.send(cmd({ type: 'print', language: 'text', payload: 'Ubicación A-01', copies: 1 }))).toEqual({ ok: true });
    await waitFor(() => sim.jobs.length === 2, 'dos trabajos');
    expect(sim.jobs[0]).toMatchObject({ labels: 2, ok: true });
    expect(sim.jobs[1]!.zpl).toMatch(/Ubicación A-01/);
    expect((await a.send(cmd({ type: 'print', language: 'pdf', payload: 'x', copies: 1 }))).ok).toBe(false);
  });

  it('la prueba y --check dicen si falta papel; sin impresora explica qué revisar', async () => {
    const sim = await startPrinterSim();
    cleanup.push(() => sim.close());
    const { a, def } = await start('zpl-tcp', { host: '127.0.0.1', puerto: sim.port, estado_antes_de_imprimir: true });
    expect(await a.send(cmd({ type: 'test' }))).toEqual({ ok: true });
    sim.setStatus({ paperOut: true });
    expect(await a.send(cmd({ type: 'test' }))).toEqual({ ok: false, reason: 'La impresora está sin etiquetas.' });
    expect((await a.send(cmd({ type: 'print', language: 'zpl', payload: '^XA^XZ', copies: 1 }))).reason).toMatch(/sin etiquetas/);
    expect(sim.jobs).toHaveLength(0);
    const port = await freePort();
    const r = await def.check!({ host: '127.0.0.1', puerto: port, tiempo_ms: 1000 }, { deviceCode: 'X', log: memoryLogger() });
    expect(r.ok).toBe(false);
    expect(r.detail).toMatch(/rechazó la conexión.*encendido.*IP fija/);
  });
});

describe('scale-serial con la báscula simulada (tcp://)', () => {
  it('manda peso estable en gramos y hace tara', async () => {
    const sim = await startScaleSim({ intervalMs: 20 });
    cleanup.push(() => sim.close());
    sim.setWeight(0, true);
    const { a, events } = await start('scale-serial', { ruta: `tcp://127.0.0.1:${sim.port}` });
    await waitFor(() => events.length >= 1, 'primer peso');
    sim.setWeight(1250, false);
    await waitFor(() => events.some((e) => e.type === 'weight' && !e.stable), 'peso inestable', 3000);
    sim.setWeight(1250, true);
    await waitFor(() => events.some((e) => e.type === 'weight' && e.stable && e.grams === 1250), 'peso estable');
    expect(await a.send(cmd({ type: 'tare' }))).toEqual({ ok: true });
    await waitFor(() => sim.tares === 1, 'tara en la báscula');
    expect(events.every((e) => e.deviceCode === 'EQ-01')).toBe(true);
  });

  it('báscula a pedido: el adaptador pregunta el peso', async () => {
    const sim = await startScaleSim({ mode: 'pedido' });
    cleanup.push(() => sim.close());
    sim.setWeight(3000, true);
    const { events } = await start('scale-serial', { ruta: `tcp://127.0.0.1:${sim.port}`, pedir_peso: 'W', pedir_cada_ms: 100 });
    await waitFor(() => events.some((e) => e.type === 'weight' && e.grams === 3000), 'peso pedido');
  });

  it('--check muestra el peso que lee', async () => {
    const sim = await startScaleSim({ intervalMs: 50 });
    cleanup.push(() => sim.close());
    sim.setWeight(750, true);
    const def = findAdapter('scale-serial')!;
    const r = await def.check!(def.options!.parse({ ruta: `tcp://127.0.0.1:${sim.port}` }) as Record<string, unknown>, { deviceCode: 'X', log: memoryLogger() });
    expect(r).toEqual({ ok: true, detail: 'La báscula contesta: 750 g (estable).' });
  });
});

describe('escáneres', () => {
  it('scanner-tcp cliente: se reconecta si el escáner se reinicia', async () => {
    const port = await freePort();
    let sim = await startScannerSim({ port });
    const { events, log } = await start('scanner-tcp', { modo: 'cliente', host: '127.0.0.1', puerto: port });
    await waitFor(() => sim.connections() === 1, 'conexión');
    sim.scan('7501234567890');
    await waitFor(() => events.length === 1, 'lectura');
    await sim.close();
    sim = await startScannerSim({ port });
    cleanup.push(() => sim.close());
    await waitFor(() => sim.connections() === 1, 'reconexión', 6000);
    sim.scan('LPN-0001');
    await waitFor(() => events.length === 2, 'segunda lectura');
    expect(events.map((e) => (e.type === 'scan' ? e.data : ''))).toEqual(['7501234567890', 'LPN-0001']);
    expect(log.lines.join('\n')).toMatch(/Se perdió la conexión|cortó la conexión/);
  }, 15_000);

  it('scanner-tcp servidor: acepta lecturas y rechaza IP no permitidas', async () => {
    const port = await freePort();
    const { events } = await start('scanner-tcp', { modo: 'servidor', host: '127.0.0.1', puerto: port });
    await sendScans('127.0.0.1', port, ['A1', 'B2']);
    await waitFor(() => events.length === 2, 'dos lecturas');
    const port2 = await freePort();
    const { events: ev2, log } = await start('scanner-tcp', { modo: 'servidor', host: '127.0.0.1', puerto: port2, ips_permitidas: ['10.9.9.9'] }, 'EQ-02');
    await sendScans('127.0.0.1', port2, ['C3']).catch(() => {});
    await waitFor(() => log.lines.some((l) => /rechazada/.test(l)), 'rechazo');
    expect(ev2).toHaveLength(0);
  });

  it('scanner-serial por tcp:// (convertidor serie-red) con sufijo CR', async () => {
    const sim = await startScannerSim({ suffix: '\r' });
    cleanup.push(() => sim.close());
    const { events, a } = await start('scanner-serial', { ruta: `tcp://127.0.0.1:${sim.port}`, sufijo: 'CR' });
    await waitFor(() => sim.connections() === 1, 'conexión');
    sim.scan('ABC-123');
    await waitFor(() => events.length === 1, 'lectura');
    expect(events[0]).toMatchObject({ type: 'scan', data: 'ABC-123' });
    expect(await a.send(cmd({ type: 'test' }))).toEqual({ ok: true });
  });

  it('scanner-serial: puerto inexistente se explica en español', async () => {
    const def = findAdapter('scanner-serial')!;
    const r = await def.check!(def.options!.parse({ ruta: '/dev/no-existe-ttyUSB9' }) as Record<string, unknown>, { deviceCode: 'X', log: memoryLogger() });
    expect(r.ok).toBe(false);
    // Con serialport cargado se nombra el puerto; si faltara el binario, se dice que falta el paquete.
    expect(r.detail).toMatch(/\/dev\/no-existe-ttyUSB9|serialport/);
  });
});

describe('rfid-tcp', () => {
  it('cliente TCP: lecturas repetidas llegan una vez, agrupadas por antena', async () => {
    const sim = await startRfidSim();
    cleanup.push(() => sim.close());
    const { events } = await start('rfid-tcp', { modo: 'cliente', host: '127.0.0.1', puerto: sim.port, agrupar_ms: 100 });
    await waitFor(() => sim.connections() === 1, 'conexión');
    sim.read(['E2000017221101441890ABCD', 'E2000017221101441890ABCE'], '1', 5);
    await waitFor(() => events.length >= 1, 'evento rfid');
    await new Promise((r) => setTimeout(r, 200));
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: 'rfid_read', antenna: '1', epcs: ['E2000017221101441890ABCD', 'E2000017221101441890ABCE'] });
  });

  it('http con secreto', async () => {
    process.env.RFID_SECRETO_PRUEBA = 's3creto';
    const port = await freePort();
    const { events } = await start('rfid-tcp', { modo: 'http', host: '127.0.0.1', puerto: port, formato: 'json', agrupar_ms: 0, secreto_env: 'RFID_SECRETO_PRUEBA' });
    expect(await postRfid(`http://127.0.0.1:${port}/rfid`, { epcs: ['AA11'] }, 'otro')).toBe(401);
    expect(await postRfid(`http://127.0.0.1:${port}/rfid`, [{ epc: 'AA11', antenna: 2 }], 's3creto')).toBe(202);
    await waitFor(() => events.length === 1, 'evento');
    expect(events[0]).toMatchObject({ epcs: ['AA11'], antenna: '2' });
  });
});

describe('mqtt-generic con el broker en memoria', () => {
  it('convierte mensajes en eventos y publica órdenes esperando el resultado', async () => {
    const broker = await startMiniBroker();
    cleanup.push(() => broker.close());
    const { a, events } = await start('mqtt-generic', {
      url: broker.url,
      escuchar: [
        { tema: 'planta/{equipo}/peso', tipo: 'weight', formato: 'json', campos: { grams: 'lectura.g' } },
        { tema: 'planta/tunel/+', tipo: 'scan', formato: 'texto' },
      ],
      ordenes: { tema: 'planta/{equipo}/ordenes/{tipo}', esperar_resultado: { tema: 'planta/{equipo}/resultado', tiempo_ms: 2000 } },
    }, 'BANDA-1');
    // Espera a que esté suscrito a los tres temas (dos de eventos y el de resultados).
    await waitFor(() => broker.subscriptionCount() === 3, 'suscripciones');
    expect(await a.send(cmd({ type: 'test' }))).toEqual({ ok: true });
    broker.publish('planta/BANDA-1/peso', JSON.stringify({ lectura: { g: 980 }, stable: true }));
    broker.publish('planta/tunel/1', 'CAJA-777');
    await waitFor(() => events.length === 2, 'dos eventos');
    expect(events[0]).toMatchObject({ type: 'weight', grams: 980, stable: true, deviceCode: 'BANDA-1' });
    expect(events[1]).toMatchObject({ type: 'scan', data: 'CAJA-777' });

    // El "equipo" contesta cada orden que ve.
    const orden = cmd({ type: 'divert', containerCode: 'CAJA-777', lane: '3' });
    const pending = a.send(orden);
    await waitFor(() => broker.published.some((p) => p.topic === 'planta/BANDA-1/ordenes/divert'), 'orden publicada');
    broker.publish('planta/BANDA-1/resultado', JSON.stringify({ id: orden.id, ok: false, reason: 'carril lleno' }));
    expect(await pending).toEqual({ ok: false, reason: 'carril lleno' });
  });

  it('--check explica usuario o contraseña equivocados', async () => {
    const broker = await startMiniBroker({ user: 'gw', password: 'bien' });
    cleanup.push(() => broker.close());
    process.env.MQTT_CLAVE_PRUEBA = 'mal';
    const def = findAdapter('mqtt-generic')!;
    const r = await def.check!(def.options!.parse({ url: broker.url, usuario: 'gw', contrasena_env: 'MQTT_CLAVE_PRUEBA' }) as Record<string, unknown>, { deviceCode: 'X', log: memoryLogger() });
    expect(r.ok).toBe(false);
    expect(r.detail).toMatch(/usuario o la contraseña/);
  });
});

describe('http-webhook', () => {
  it('recibe eventos por POST y manda órdenes por POST', async () => {
    const { createServer } = await import('node:http');
    const received: unknown[] = [];
    const equipo = createServer((req, res) => {
      let b = '';
      req.on('data', (c) => (b += c));
      req.on('end', () => { received.push(JSON.parse(b)); res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(received.length === 1 ? { ok: true } : { ok: false, reason: 'ocupado' })); });
    });
    await new Promise<void>((r) => equipo.listen(0, '127.0.0.1', r));
    cleanup.push(() => new Promise((r) => equipo.close(r)));
    const eqPort = (equipo.address() as { port: number }).port;
    const port = await freePort();
    const { a, events } = await start('http-webhook', { escuchar: { host: '127.0.0.1', puerto: port }, enviar: { url: `http://127.0.0.1:${eqPort}/ordenes` } });

    const post = (body: unknown) => fetch(`http://127.0.0.1:${port}/evento`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    expect((await post({ type: 'scan', data: 'X1', deviceCode: 'OTRO' })).status).toBe(202);
    expect((await post({ events: [{ type: 'light_ack', slot: 'A-01', qty: 2 }, { type: 'scan', data: 'X2' }] })).status).toBe(202);
    const bad = await post([{ type: 'scan', data: 'ok' }, { type: 'weight', grams: -1, stable: true }]);
    expect(bad.status).toBe(400);
    expect(events.map((e) => e.type)).toEqual(['scan', 'light_ack', 'scan']);
    expect(events[0]!.deviceCode).toBe('EQ-01'); // el equipo no puede hacerse pasar por otro

    expect(await a.send(cmd({ type: 'light_on', slot: 'A-01', qty: 2 }))).toEqual({ ok: true });
    expect(await a.send(cmd({ type: 'light_off', slot: 'A-01' }))).toEqual({ ok: false, reason: 'ocupado' });
    expect(received[0]).toMatchObject({ type: 'light_on', slot: 'A-01' });
  });

  it('no deja escuchar en la red sin secreto', () => {
    const def = findAdapter('http-webhook')!;
    const r = def.options!.safeParse({ escuchar: { puerto: 8701 } });
    expect(r.success).toBe(false);
  });
});
