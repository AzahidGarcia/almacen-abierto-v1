// Pruebas del adaptador OPC UA contra el PLC simulado (sesión en memoria).
import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { DeviceCommand, DeviceEvent } from '@almacen/device-contract';
import { OpcUaPlcAdapter, nextSeq } from '../src/adapters/opcua-plc.js';
import { SorterSimCore, memoryOpcUaSession } from '../src/simulators/opcua-plc.js';

async function waitFor(cond: () => boolean, ms = 3000) {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error('tiempo agotado esperando la condición');
    await new Promise((r) => setTimeout(r, 5));
  }
}

const divert = (containerCode: string, lane: string) =>
  DeviceCommand.parse({ id: randomUUID(), deviceCode: 'SORTER-01', at: new Date().toISOString(), type: 'divert', containerCode, lane });

let cleanup: (() => Promise<void> | void)[] = [];
afterEach(async () => { for (const c of cleanup) await c(); cleanup = []; });

async function setup(extra: Record<string, unknown> = {}) {
  const core = new SorterSimCore({ lanes: ['1', '2', '3'], acceptMs: 5, travelMs: 20 });
  const session = memoryOpcUaSession(core);
  const events: DeviceEvent[] = [];
  const adapter = new OpcUaPlcAdapter({ connect: async () => session });
  await adapter.start({ deviceCode: 'SORTER-01', endpointUrl: 'opc.tcp://simulado:4840', pollMs: 10, acceptTimeoutMs: 300, ...extra }, (e) => {
    events.push(DeviceEvent.parse(e));
  });
  cleanup.push(() => adapter.stop(), () => core.stop());
  return { core, session, adapter, events };
}

describe('opcua-plc', () => {
  it('la secuencia da la vuelta antes del límite de 16 bits', () => {
    expect(nextSeq(1)).toBe(2);
    expect(nextSeq(32_000)).toBe(1);
  });

  it('desvía una caja: el PLC acepta y luego confirma el carril', async () => {
    const { core, adapter, events } = await setup();
    const res = await adapter.send(divert('CJ-0001', '2'));
    expect(res).toEqual({ ok: true });
    await waitFor(() => events.some((e) => e.type === 'divert_confirm'));
    expect(events.find((e) => e.type === 'divert_confirm')).toMatchObject({ containerCode: 'CJ-0001', lane: '2', ok: true, deviceCode: 'SORTER-01' });
    expect(core.diverted).toEqual([{ container: 'CJ-0001', lane: '2', ok: true }]);
    // El adaptador vació el buzón (AckSeq = Seq) para que el PLC pueda publicar la siguiente.
    await waitFor(() => core.confirm.ackSeq === core.confirm.seq);
  });

  it('varias cajas seguidas no se pierden ni se repiten', async () => {
    const { adapter, events } = await setup();
    const codes = ['C1', 'C2', 'C3', 'C4', 'C5'];
    const results = await Promise.all(codes.map((c, i) => adapter.send(divert(c, String((i % 3) + 1)))));
    expect(results.every((r) => r.ok)).toBe(true);
    await waitFor(() => events.filter((e) => e.type === 'divert_confirm').length === 5);
    await new Promise((r) => setTimeout(r, 50));
    const confirmed = events.filter((e) => e.type === 'divert_confirm').map((e) => (e as any).containerCode);
    expect(confirmed).toEqual(codes);
  });

  it('carril lleno o inexistente llega como confirmación con ok=false y motivo', async () => {
    const { core, adapter, events } = await setup();
    core.fullLanes.add('3');
    await adapter.send(divert('LLENO', '3'));
    await adapter.send(divert('NOEXISTE', '9'));
    await waitFor(() => events.filter((e) => e.type === 'divert_confirm').length === 2);
    const [a, b] = events.filter((e) => e.type === 'divert_confirm') as any[];
    expect(a).toMatchObject({ containerCode: 'LLENO', ok: false, reason: 'carril lleno' });
    expect(b).toMatchObject({ containerCode: 'NOEXISTE', ok: false, reason: 'carril inexistente' });
  });

  it('si el PLC no acepta a tiempo, la orden se rechaza con motivo', async () => {
    const { core, adapter } = await setup();
    core.frozen = true;
    expect(await adapter.send(divert('CJ-9', '1'))).toEqual({ ok: false, reason: 'el PLC no aceptó la petición a tiempo' });
  });

  it('las lecturas del túnel llegan como eventos scan', async () => {
    const { core, events } = await setup();
    core.scanBox('7501234567890');
    core.scanBox('LPN-000123');
    await waitFor(() => events.filter((e) => e.type === 'scan').length === 2);
    expect(events.filter((e) => e.type === 'scan').map((e) => (e as any).data)).toEqual(['7501234567890', 'LPN-000123']);
  });

  it('pérdida de conexión: avisa, rechaza órdenes y se recupera sola', async () => {
    const { session, adapter, events } = await setup();
    session.broken = true;
    await waitFor(() => events.some((e) => e.type === 'heartbeat' && (e.info as any)?.plc === 'sin conexión'));
    expect(await adapter.send(divert('X', '1'))).toEqual({ ok: false, reason: 'sin conexión con el PLC' });
    session.broken = false;
    await waitFor(() => events.filter((e) => e.type === 'heartbeat' && (e.info as any)?.plc === 'conectado').length === 2);
    expect((await adapter.send(divert('X', '1'))).ok).toBe(true);
  });

  it('con carril numérico rechaza carriles que no son número', async () => {
    const { adapter } = await setup({ laneType: 'Int16' });
    const res = await adapter.send(divert('X', 'RAMPA'));
    expect(res.ok).toBe(false);
    expect(res.reason).toContain('debe ser un número');
  });

  it('rechaza órdenes de otro tipo y una dirección que no es opc.tcp', async () => {
    const { adapter } = await setup();
    const tare = DeviceCommand.parse({ id: randomUUID(), deviceCode: 'SORTER-01', at: new Date().toISOString(), type: 'tare' });
    expect((await adapter.send(tare)).ok).toBe(false);
    const bad = new OpcUaPlcAdapter({ connect: async () => { throw new Error('no debe conectar'); } });
    await expect(bad.start({ deviceCode: 'X', endpointUrl: 'http://plc' }, () => {})).rejects.toThrow();
  });
});
