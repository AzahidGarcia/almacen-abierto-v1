// Pruebas del adaptador de módulos de luces contra la barra simulada (TCP local).
import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { DeviceCommand, DeviceEvent } from '@almacen/device-contract';
import { LightModulesAdapter, fillTemplate } from '../src/adapters/light-modules.js';
import { LightBarSimulator, splitFrames } from '../src/simulators/light-modules.js';

async function waitFor(cond: () => boolean, ms = 3000) {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error('tiempo agotado esperando la condición');
    await new Promise((r) => setTimeout(r, 5));
  }
}

const cmd = (c: Record<string, unknown>) => DeviceCommand.parse({ id: randomUUID(), deviceCode: 'LUCES-01', at: new Date().toISOString(), ...c });

let cleanup: (() => Promise<void> | void)[] = [];
afterEach(async () => { for (const c of cleanup) await c(); cleanup = []; });

async function setup(extra: Record<string, unknown> = {}, framing: 'line' | 'stx_etx' = 'line') {
  const sim = new LightBarSimulator(framing);
  const port = await sim.listen(0);
  const events: DeviceEvent[] = [];
  const adapter = new LightModulesAdapter();
  await adapter.start({ deviceCode: 'LUCES-01', host: '127.0.0.1', port, framing, ...extra }, (e) => events.push(DeviceEvent.parse(e)));
  cleanup.push(() => adapter.stop(), () => sim.close());
  return { sim, adapter, events };
}

describe('light-modules', () => {
  it('las plantillas limpian separadores y caracteres de control', () => {
    expect(fillTemplate('ON;{address};{qty};{text}', { address: 'A-01', qty: 3, text: 'CAJA;OFF;X\r\nOFF;B' }, ';')).toBe('ON;A-01;3;CAJAOFFXOFFB');
    expect(fillTemplate('{a}-{b}', { a: 1 }, '')).toBe('1-');
  });

  it('separa tramas por línea y por STX/ETX', () => {
    expect(splitFrames('A\r\nB\nC', 'line')).toEqual({ frames: ['A', 'B'], rest: 'C' });
    expect(splitFrames('x\x02A\x03\x02B', 'stx_etx')).toEqual({ frames: ['A'], rest: '\x02B' });
  });

  it('prende con cantidad y color, el operador confirma y llega light_ack', async () => {
    const { sim, adapter, events } = await setup({ slots: { 'A-01-01': '101' }, colors: { verde: 'G' } });
    expect(await adapter.send(cmd({ type: 'light_on', slot: 'A-01-01', qty: 4, color: 'verde', text: 'PED-77' }))).toEqual({ ok: true });
    await waitFor(() => sim.lit.has('101'));
    expect(sim.lit.get('101')).toEqual({ qty: 4, color: 'G', text: 'PED-77' });
    sim.press('101');
    await waitFor(() => events.some((e) => e.type === 'light_ack'));
    expect(events.find((e) => e.type === 'light_ack')).toMatchObject({ slot: 'A-01-01', qty: 4, short: false });
  });

  it('confirmar menos de lo pedido se marca como faltante', async () => {
    const { sim, adapter, events } = await setup();
    await adapter.send(cmd({ type: 'light_on', slot: 'B-02', qty: 5 }));
    await waitFor(() => sim.lit.has('B-02'));
    sim.press('B-02', 3);
    await waitFor(() => events.some((e) => e.type === 'light_ack'));
    expect(events.find((e) => e.type === 'light_ack')).toMatchObject({ slot: 'B-02', qty: 3, short: true });
  });

  it('el controlador puede marcar faltante con su propia bandera', async () => {
    const { sim, adapter, events } = await setup();
    await adapter.send(cmd({ type: 'light_on', slot: 'C-03', qty: 2 }));
    await waitFor(() => sim.lit.has('C-03'));
    sim.press('C-03', 2, true);
    await waitFor(() => events.some((e) => e.type === 'light_ack'));
    expect(events.find((e) => e.type === 'light_ack')).toMatchObject({ qty: 2, short: true });
  });

  it('apaga con light_off', async () => {
    const { sim, adapter } = await setup();
    await adapter.send(cmd({ type: 'light_on', slot: 'D-04', qty: 1 }));
    await waitFor(() => sim.lit.has('D-04'));
    await adapter.send(cmd({ type: 'light_off', slot: 'D-04' }));
    await waitFor(() => !sim.lit.has('D-04'));
    expect(sim.received).toEqual(['ON;D-04;1;G;', 'OFF;D-04']);
  });

  it('plantillas propias y tramas STX/ETX', async () => {
    const { sim, adapter, events } = await setup({
      templates: { on: 'ON;{address};{qty};{color};{text}', off: 'OFF;{address}', test: '' },
      ackPattern: '^ACK;(?<address>\\w+);(?<qty>\\d+)',
    }, 'stx_etx');
    await adapter.send(cmd({ type: 'light_on', slot: 'E5', qty: 7 }));
    await waitFor(() => sim.lit.has('E5'));
    sim.press('E5');
    await waitFor(() => events.some((e) => e.type === 'light_ack'));
    expect(events.find((e) => e.type === 'light_ack')).toMatchObject({ slot: 'E5', qty: 7 });
  });

  it('sin conexión rechaza con motivo y reconecta sola', async () => {
    const { sim, adapter, events } = await setup();
    sim.dropConnections();
    await waitFor(() => events.some((e) => e.type === 'heartbeat' && (e.info as any)?.controlador === 'sin conexión'));
    expect(await adapter.send(cmd({ type: 'light_on', slot: 'F', qty: 1 }))).toEqual({ ok: false, reason: 'sin conexión con el controlador' });
    await waitFor(() => events.filter((e) => e.type === 'heartbeat' && (e.info as any)?.controlador === 'conectado').length === 2, 4000);
    expect((await adapter.send(cmd({ type: 'light_on', slot: 'F', qty: 1 }))).ok).toBe(true);
  });

  it('si el controlador no existe, start falla con error claro', async () => {
    const adapter = new LightModulesAdapter();
    await expect(adapter.start({ deviceCode: 'X', host: '127.0.0.1', port: 1 }, () => {})).rejects.toThrow();
  });
});
