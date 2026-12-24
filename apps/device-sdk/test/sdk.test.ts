// Pruebas del SDK contra el servidor falso (sin WMS real).
import { createServer } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { connectDevice, DeviceApiError, DeviceClient } from '../src/index.js';
import { startFakeDeviceServer, type FakeDeviceServer } from '../src/testing.js';

let srv: FakeDeviceServer | null = null;
afterEach(async () => { await srv?.close(); srv = null; });

describe('SDK de equipos', () => {
  it('envía un evento con id, código y hora llenados solos', async () => {
    srv = await startFakeDeviceServer({ devices: { t1: 'BASC-01' } });
    const eq = connectDevice({ serverUrl: srv.url, deviceCode: 'BASC-01', token: 't1' });
    const e = await eq.send({ type: 'weight', grams: 1250, stable: true });
    expect(e.id).toMatch(/[0-9a-f-]{36}/);
    expect(srv.events).toHaveLength(1);
    expect(srv.events[0]).toMatchObject({ type: 'weight', grams: 1250, deviceCode: 'BASC-01' });
    await eq.close();
  });

  it('rechaza un evento que no cumple el contrato antes de mandarlo', async () => {
    srv = await startFakeDeviceServer({ devices: { t1: 'BASC-01' } });
    const eq = connectDevice({ serverUrl: srv.url, deviceCode: 'BASC-01', token: 't1' });
    await expect(eq.send({ type: 'weight', grams: -5, stable: true })).rejects.toThrow(/no válido/);
    expect(srv.requests).toBe(0);
  });

  it('avisa si el servidor recibe el evento pero no lo acepta (no reintenta)', async () => {
    srv = await startFakeDeviceServer({ devices: { t1: 'BASC-01' } });
    // El token es de BASC-01, el código no: el servidor contesta 200 con status "rejected".
    const eq = connectDevice({ serverUrl: srv.url, deviceCode: 'OTRO-01', token: 't1' });
    const err = await eq.send({ type: 'weight', grams: 10, stable: true }).catch((e) => e);
    expect(err).toBeInstanceOf(DeviceApiError);
    expect(err.retryable).toBe(false);
    expect(err.code).toBe('unknown_device');
    expect(srv.requests).toBe(1);
    const out = await eq.client.postEvents([]);
    expect(out).toMatchObject({ results: [], accepted: 0, duplicates: 0, rejected: [] });
    await eq.close();
  });

  it('recibe órdenes por espera larga y las confirma', async () => {
    srv = await startFakeDeviceServer({ devices: { t2: 'IMP-01' } });
    const eq = connectDevice({ serverUrl: srv.url, deviceCode: 'IMP-01', token: 't2' });
    const got: string[] = [];
    eq.onCommand((cmd) => { got.push(cmd.type); return cmd.type === 'test' ? { ok: true } : { ok: false, reason: 'no sé hacer eso' }; });
    // Las órdenes se encolan DESPUÉS de que el equipo ya está esperando.
    await new Promise((r) => setTimeout(r, 50));
    const c1 = srv.queueCommand('IMP-01', { type: 'test' });
    const c2 = srv.queueCommand('IMP-01', { type: 'tare' });
    const acks = await srv.waitForAcks(2);
    expect(got).toEqual(['test', 'tare']);
    expect(acks.find((a) => a.commandId === c1.id)).toMatchObject({ ok: true });
    expect(acks.find((a) => a.commandId === c2.id)).toMatchObject({ ok: false, reason: 'no sé hacer eso' });
    await eq.close();
  });

  it('explica en español un token equivocado', async () => {
    srv = await startFakeDeviceServer({ devices: { bueno: 'X' } });
    const c = new DeviceClient({ serverUrl: srv.url, token: 'malo' });
    const err = await c.pollCommands({ waitSeconds: 0 }).catch((e) => e);
    expect(err).toBeInstanceOf(DeviceApiError);
    expect(err.status).toBe(401);
    expect(err.retryable).toBe(false);
    expect(err.message).toMatch(/token/);
  });

  it('explica en español que el servidor no contesta', async () => {
    // Un puerto que estuvo libre hace un momento: nadie escucha ahí.
    const tmp = createServer();
    await new Promise<void>((r) => tmp.listen(0, '127.0.0.1', r));
    const port = (tmp.address() as { port: number }).port;
    await new Promise((r) => tmp.close(r));
    const c = new DeviceClient({ serverUrl: `http://127.0.0.1:${port}`, token: 'x', timeoutMs: 2000 });
    const err = await c.postEvents([]).catch((e) => e);
    expect(err).toBeInstanceOf(DeviceApiError);
    expect(err.retryable).toBe(true);
    expect(err.message).toMatch(/rechazó la conexión/);
  });

  it('reintenta cuando el servidor falla y no duplica', async () => {
    srv = await startFakeDeviceServer({ devices: { t1: 'BASC-01' } });
    srv.failNext(503, 1);
    const eq = connectDevice({ serverUrl: srv.url, deviceCode: 'BASC-01', token: 't1' });
    await eq.send({ type: 'scan', data: 'ABC123' });
    expect(srv.events).toHaveLength(1);
    expect(srv.requests).toBe(2);
    await eq.close();
  }, 10_000);
});
