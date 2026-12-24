// Camino completo de equipos externos SIN hardware y SIN servidor falso:
// el servidor real escuchando en un puerto (HTTP de verdad), la base de
// pruebas, el SDK de equipos (@almacen/device-sdk) y el gateway completo
// (@almacen/gateway) con sus simuladores de impresora y báscula.
//
// Lo que aquí se prueba es que las tres piezas, hechas por separado, hablan el
// mismo formato en el cable:
//   - Authorization: Bearer <token del equipo>;
//   - POST /api/devices/events con { events: [...] } → { results: [...] };
//   - GET /api/devices/commands?wait= → { commands: [...] };
//   - POST /api/devices/commands/:id/ack con { ok, reason }.
import { mkdtempSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { serve, type ServerType } from '@hono/node-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildEvent, connectDevice, DeviceApiError, DeviceClient } from '@almacen/device-sdk';
import { Gateway, silentLogger, startPrinterSim, startScaleSim, validateConfig } from '@almacen/gateway';
import { createApp } from '../src/http/app.js';
import { basicWarehouse, createTestEnv, makeUser, query, run, type TestEnv } from './helpers.js';
import type { Actor } from '../src/core/types.js';

let env: TestEnv;
let server: ServerType;
let url: string;
let session: string;
let operador: Actor;
const cleanup: (() => Promise<unknown>)[] = [];

/** Registra un equipo con el comando real y devuelve su token (se muestra una sola vez). */
async function register(input: Record<string, unknown>): Promise<string> {
  const out = await run<{ token: string }>(env, env.admin, 'device.register', { warehouseCode: 'WH1', ...input });
  return out.token;
}

/** Lo que hace el botón "Probar" de la web: manda "test" y espera la respuesta del equipo. */
async function probar(code: string, wait = 10) {
  const res = await fetch(`${url}/api/device-tools/test/${code}?wait=${wait}`, { method: 'POST', headers: { authorization: `Bearer ${session}` } });
  expect(res.status).toBe(200);
  return (await res.json()) as { ok: boolean; status: string; latencyMs: number | null; reason: string | null; message: string };
}

/** Espera a que algo se cumpla (o falla con el mensaje). */
async function until(fn: () => Promise<boolean> | boolean, msg: string, timeoutMs = 8000) {
  const end = Date.now() + timeoutMs;
  while (!(await fn())) {
    if (Date.now() > end) throw new Error(`No pasó a tiempo: ${msg}`);
    await new Promise((r) => setTimeout(r, 25));
  }
}

beforeAll(async () => {
  env = await createTestEnv();
  await run(env, env.admin, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: [] });
  await basicWarehouse(env, 'WH1');
  operador = await makeUser(env, 'op_cable', ['operator']);
  // El servidor de verdad, escuchando en un puerto libre de esta computadora.
  const app = createApp(env.services);
  const port = await new Promise<number>((resolve) => {
    server = serve({ fetch: app.fetch, port: 0, hostname: '127.0.0.1' }, (info: AddressInfo) => resolve(info.port));
  });
  url = `http://127.0.0.1:${port}`;
  const login = await fetch(`${url}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'admin-password-123' }) });
  session = ((await login.json()) as { token: string }).token;
});

afterAll(async () => {
  while (cleanup.length) await cleanup.pop()!().catch(() => {});
  await new Promise((r) => server?.close(r));
  await env?.close();
});

describe('SDK de equipos contra el servidor real', () => {
  it('manda eventos, recibe la orden de prueba por espera larga y la confirma', async () => {
    const token = await register({ code: 'SDK-01', name: 'Escáner propio', kind: 'scanner', protocol: 'http', assignedUsername: 'op_cable' });
    const eq = connectDevice({ serverUrl: url, deviceCode: 'SDK-01', token });
    cleanup.push(() => eq.close());

    // Evento: el escaneo llega a la pistola del operador asignado.
    const scan = await eq.send({ type: 'scan', data: 'A-01-01-01', symbology: 'code128' });
    const inputs = await query(env, operador, 'me.device_input', { afterId: 0 });
    expect(inputs.find((x: any) => x.kind === 'scan')).toMatchObject({ device_code: 'SDK-01', data: { data: 'A-01-01-01' } });

    // El mismo evento otra vez (mismo id): el servidor contesta "duplicate" y no lo repite.
    const again = await eq.client.postEvents([scan]);
    expect(again).toMatchObject({ accepted: 0, duplicates: 1, rejected: [] });
    expect((await query(env, operador, 'me.device_input', { afterId: 0 })).filter((x: any) => x.kind === 'scan')).toHaveLength(1);

    // Orden de prueba: el SDK la recoge con espera larga y contesta ok.
    const seen: string[] = [];
    eq.onCommand((cmd) => { seen.push(cmd.type); return { ok: true }; });
    const r = await probar('SDK-01');
    expect(r).toMatchObject({ ok: true, status: 'acked' });
    expect(r.latencyMs).toBeGreaterThanOrEqual(0);
    expect(seen).toEqual(['test']);

    // Todo queda en la bitácora: el evento que entró, la orden que salió y su confirmación.
    const act = await query<{ direction: string; kind: string; status: string }[]>(env, env.admin, 'view.device_activity', { code: 'SDK-01' });
    expect(act).toEqual(expect.arrayContaining([
      expect.objectContaining({ direction: 'in', kind: 'scan', status: 'ok' }),
      expect.objectContaining({ direction: 'in', kind: 'scan', status: 'duplicate' }),
      expect.objectContaining({ direction: 'out', kind: 'test' }),
      expect.objectContaining({ direction: 'in', kind: 'ack', status: 'acked' }),
    ]));
  });

  it('una orden que el equipo no puede hacer llega como fallida con su motivo', async () => {
    const token = await register({ code: 'SDK-02', name: 'Equipo que falla', kind: 'other', protocol: 'http' });
    const eq = connectDevice({ serverUrl: url, deviceCode: 'SDK-02', token });
    cleanup.push(() => eq.close());
    eq.onCommand(() => ({ ok: false, reason: 'sin papel' }));
    const r = await probar('SDK-02');
    expect(r).toMatchObject({ ok: false, status: 'failed', reason: 'sin papel' });
    const ex = await query<{ kind: string; device_code: string }[]>(env, env.admin, 'view.device_exceptions', { warehouseCode: 'WH1' });
    expect(ex.find((e) => e.device_code === 'SDK-02')?.kind).toBe('command_failed');
  });

  it('un evento de otro equipo se rechaza (200 con "rejected") y el SDK lo avisa sin reintentar', async () => {
    const token = await register({ code: 'SDK-03', name: 'Equipo', kind: 'other', protocol: 'http' });
    const client = new DeviceClient({ serverUrl: url, token });
    const out = await client.postEvents([buildEvent('SDK-01', { type: 'heartbeat' })]);
    expect(out.rejected[0]?.error?.code).toBe('unknown_device');
    const eq = connectDevice({ serverUrl: url, deviceCode: 'NO-EXISTE', token });
    const err = await eq.send({ type: 'heartbeat' }).catch((e) => e);
    expect(err).toBeInstanceOf(DeviceApiError);
    expect(err.retryable).toBe(false);
    await eq.close();
  });

  it('un token equivocado da 401 y el SDK lo explica en español', async () => {
    const err = await new DeviceClient({ serverUrl: url, token: 'aad_no-sirve' }).pollCommands({ waitSeconds: 0 }).catch((e) => e);
    expect(err).toBeInstanceOf(DeviceApiError);
    expect(err.status).toBe(401);
    expect(err.message).toMatch(/token/);
    expect(err.message).toMatch(/Token de equipo inválido/); // el mensaje del servidor, no "[object Object]"
  });
});

describe('gateway completo contra el servidor real (con simuladores)', () => {
  it('impresora ZPL y báscula: latido, prueba desde el WMS, falla con motivo y peso en la estación', async () => {
    const printer = await startPrinterSim();
    const scale = await startScaleSim({ intervalMs: 20 });
    cleanup.push(() => printer.close(), () => scale.close());
    scale.setWeight(1250, true);

    const tokImp = await register({ code: 'IMP-GW', name: 'Impresora por gateway', kind: 'printer', protocol: 'tcp', config: { host: '127.0.0.1', port: printer.port } });
    const tokBasc = await register({ code: 'BASC-GW', name: 'Báscula por gateway', kind: 'scale', protocol: 'serial', config: { serialPort: 'tcp' } });
    // La misma configuración que escribiría un técnico (el token va en variables de entorno).
    const cfg = validateConfig({
      servidor: { url, espera_ordenes_s: 1 },
      cola: { carpeta: mkdtempSync(path.join(tmpdir(), 'gw-cable-')) },
      latido_s: 3600,
      equipos: [
        { codigo: 'IMP-GW', token_env: 'ALMACEN_TOKEN_IMP_GW', adaptador: 'zpl-tcp', opciones: { host: '127.0.0.1', puerto: printer.port } },
        { codigo: 'BASC-GW', token_env: 'ALMACEN_TOKEN_BASC_GW', adaptador: 'scale-serial', opciones: { ruta: `tcp://127.0.0.1:${scale.port}` } },
      ],
    });
    const gw = new Gateway(cfg, silentLogger, { env: { ALMACEN_TOKEN_IMP_GW: tokImp, ALMACEN_TOKEN_BASC_GW: tokBasc } });
    await gw.start();
    cleanup.push(() => gw.stop());

    // El latido inicial marca la última señal: en Equipos sale "conectado".
    await until(async () => {
      const rows = await query<{ code: string; last_seen_at: Date | null }[]>(env, env.admin, 'view.devices', { warehouseCode: 'WH1' });
      return rows.filter((d) => ['IMP-GW', 'BASC-GW'].includes(d.code) && d.last_seen_at).length === 2;
    }, 'latido de los dos equipos');

    // El peso de la báscula queda como el de la estación.
    await until(async () => (await query(env, env.admin, 'view.station_weight', { warehouseCode: 'WH1', deviceCode: 'BASC-GW' })).kg === 1.25, 'peso de 1.250 kg');

    // "Probar" desde la web: la orden viaja al gateway, la impresora contesta su estado y vuelve el ack.
    expect(await probar('IMP-GW')).toMatchObject({ ok: true, status: 'acked' });
    // Sin papel: el gateway lo detecta y el WMS lo explica.
    printer.setStatus({ paperOut: true });
    const sinPapel = await probar('IMP-GW');
    expect(sinPapel).toMatchObject({ ok: false, status: 'failed' });
    expect(sinPapel.reason).toMatch(/sin etiquetas/);
    printer.setStatus({ paperOut: false });

    // Y la báscula también contesta la prueba.
    expect(await probar('BASC-GW')).toMatchObject({ ok: true, status: 'acked' });
  }, 30_000);

  it('sin gateway encendido la prueba dice que nadie la recogió (lo que ve el asistente en CI)', async () => {
    await register({ code: 'IMP-SOLA', name: 'Impresora sin gateway', kind: 'printer', protocol: 'tcp', config: { host: '127.0.0.1', port: 9100 } });
    const r = await probar('IMP-SOLA', 1);
    expect(r).toMatchObject({ ok: false, status: 'queued', latencyMs: null });
    expect(r.message).toMatch(/gateway/);
  });
});
