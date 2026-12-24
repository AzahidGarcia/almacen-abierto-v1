// Pruebas del adaptador Modbus TCP contra el PLC simulado por la red (puerto local).
import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { DeviceCommand, DeviceEvent } from '@almacen/device-contract';
import { ModbusPlcAdapter, ModbusTcpClient, registersToText, textToRegisters } from '../src/adapters/modbus-plc.js';
import { ModbusPlcSimulator } from '../src/simulators/modbus-plc.js';

async function waitFor(cond: () => boolean, ms = 3000) {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error('tiempo agotado esperando la condición');
    await new Promise((r) => setTimeout(r, 5));
  }
}

const divert = (containerCode: string, lane: string) =>
  DeviceCommand.parse({ id: randomUUID(), deviceCode: 'BANDA-01', at: new Date().toISOString(), type: 'divert', containerCode, lane });

let cleanup: (() => Promise<void> | void)[] = [];
afterEach(async () => { for (const c of cleanup) await c(); cleanup = []; });

async function setup(extra: Record<string, unknown> = {}) {
  const sim = new ModbusPlcSimulator({ lanes: ['1', '2', '3'], acceptMs: 5, travelMs: 20 });
  const port = await sim.listen(0);
  const events: DeviceEvent[] = [];
  const adapter = new ModbusPlcAdapter();
  await adapter.start({ deviceCode: 'BANDA-01', host: '127.0.0.1', port, pollMs: 10, acceptTimeoutMs: 300, timeoutMs: 200, ...extra }, (e) => {
    events.push(DeviceEvent.parse(e));
  });
  cleanup.push(() => adapter.stop(), () => sim.close());
  return { sim, port, adapter, events };
}

describe('modbus-plc', () => {
  it('texto a registros y de regreso (2 letras por registro)', () => {
    expect(textToRegisters('AB1', 3)).toEqual([0x4142, 0x3100, 0]);
    expect(textToRegisters('AB', 1, true)).toEqual([0x4241]);
    expect(registersToText([0x4142, 0x3100, 0])).toBe('AB1');
    expect(registersToText([0x4241], true)).toBe('AB');
    expect(registersToText([0x4142, 0x4344], false, 3)).toBe('ABC');
  });

  it('el cliente lee y escribe registros y entiende las excepciones', async () => {
    const { port } = await setup();
    const c = new ModbusTcpClient('127.0.0.1', port, 1, 500);
    cleanup.push(() => c.close());
    await c.writeMultiple(100, [1, 2, 3]);
    await c.writeSingle(103, 65535);
    expect(await c.readHolding(100, 4)).toEqual([1, 2, 3, 65535]);
    await expect(c.readHolding(199, 5)).rejects.toThrow('dirección de registro no permitida');
  });

  it('desvía con carril mapeado por nombre y confirma con el mismo nombre', async () => {
    const { sim, adapter, events } = await setup({ lanes: { 'RAMPA-NORTE': 2 } });
    expect(await adapter.send(divert('CJ-0001', 'RAMPA-NORTE'))).toEqual({ ok: true });
    await waitFor(() => events.some((e) => e.type === 'divert_confirm'));
    expect(events.find((e) => e.type === 'divert_confirm')).toMatchObject({ containerCode: 'CJ-0001', lane: 'RAMPA-NORTE', ok: true });
    expect(sim.core.diverted).toEqual([{ container: 'CJ-0001', lane: '2', ok: true }]);
  });

  it('varias cajas seguidas llegan todas, en orden', async () => {
    const { adapter, events } = await setup();
    const codes = ['A1', 'A2', 'A3', 'A4'];
    for (const [i, c] of codes.entries()) expect((await adapter.send(divert(c, String((i % 3) + 1)))).ok).toBe(true);
    await waitFor(() => events.filter((e) => e.type === 'divert_confirm').length === 4);
    expect(events.filter((e) => e.type === 'divert_confirm').map((e) => (e as any).containerCode)).toEqual(codes);
  });

  it('código de motivo del PLC se traduce a texto', async () => {
    const { sim, adapter, events } = await setup();
    sim.core.fullLanes.add('1');
    await adapter.send(divert('LLENO', '1'));
    await waitFor(() => events.some((e) => e.type === 'divert_confirm'));
    expect(events.find((e) => e.type === 'divert_confirm')).toMatchObject({ ok: false, reason: 'carril lleno' });
  });

  it('carril que no es número ni está en el mapa se rechaza con motivo', async () => {
    const { adapter } = await setup();
    const res = await adapter.send(divert('X', 'SUR'));
    expect(res.ok).toBe(false);
    expect(res.reason).toContain('no está en el mapa de carriles');
  });

  it('lecturas del túnel llegan como scan', async () => {
    const { sim, events } = await setup();
    sim.core.scanBox('7501234567890');
    await waitFor(() => events.some((e) => e.type === 'scan'));
    expect(events.find((e) => e.type === 'scan')).toMatchObject({ data: '7501234567890', deviceCode: 'BANDA-01' });
  });

  it('se recupera si se cae la conexión', async () => {
    const { sim, adapter, events } = await setup();
    sim.dropConnections();
    // El siguiente pedido reconecta solo.
    await new Promise((r) => setTimeout(r, 50));
    expect((await adapter.send(divert('R1', '1'))).ok).toBe(true);
    await waitFor(() => events.some((e) => e.type === 'divert_confirm' && e.containerCode === 'R1'));
  });

  it('PLC apagado: avisa sin conexión y rechaza órdenes', async () => {
    const { sim, adapter, events } = await setup();
    await sim.close();
    await waitFor(() => events.some((e) => e.type === 'heartbeat' && (e.info as any)?.plc === 'sin conexión'));
    expect(await adapter.send(divert('X', '1'))).toEqual({ ok: false, reason: 'sin conexión con el PLC' });
  });
});
