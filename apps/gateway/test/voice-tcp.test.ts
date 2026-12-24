// Pruebas del adaptador de voz contra el servidor de voz simulado (TCP local).
import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { DeviceCommand, DeviceEvent } from '@almacen/device-contract';
import { VoiceTcpAdapter } from '../src/adapters/voice-tcp.js';
import { VoiceServerSimulator } from '../src/simulators/voice-tcp.js';

async function waitFor(cond: () => boolean, ms = 3000) {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error('tiempo agotado esperando la condición');
    await new Promise((r) => setTimeout(r, 5));
  }
}

const speak = (operator: string, text: string, expectWords?: string) =>
  DeviceCommand.parse({ id: randomUUID(), deviceCode: 'VOZ-01', at: new Date().toISOString(), type: 'speak', operator, text, expect: expectWords });

let cleanup: (() => Promise<void> | void)[] = [];
afterEach(async () => { for (const c of cleanup) await c(); cleanup = []; });

async function setup() {
  const sim = new VoiceServerSimulator();
  const port = await sim.listen(0);
  const events: DeviceEvent[] = [];
  const adapter = new VoiceTcpAdapter();
  await adapter.start({ deviceCode: 'VOZ-01', host: '127.0.0.1', port }, (e) => events.push(DeviceEvent.parse(e)));
  cleanup.push(() => adapter.stop(), () => sim.close());
  return { sim, adapter, events };
}

describe('voice-tcp', () => {
  it('dice la instrucción y el operador contesta los dígitos de control', async () => {
    const { sim, adapter, events } = await setup();
    expect(await adapter.send(speak('OP-07', 'Pasillo 3, nivel 2. Dígitos de control', '42'))).toEqual({ ok: true });
    await waitFor(() => events.some((e) => e.type === 'voice_confirm'));
    expect(sim.spoken[0]).toMatchObject({ operator: 'OP-07', text: 'Pasillo 3, nivel 2. Dígitos de control', expect: '42' });
    expect(events.find((e) => e.type === 'voice_confirm')).toMatchObject({ operator: 'OP-07', words: '42', deviceCode: 'VOZ-01' });
  });

  it('pasa tal cual lo que dijo el operador aunque no coincida (el WMS decide)', async () => {
    const { sim, adapter, events } = await setup();
    sim.nextWords = '24';
    await adapter.send(speak('OP-08', 'Ubicación B-12', '42'));
    await waitFor(() => events.some((e) => e.type === 'voice_confirm'));
    expect(events.find((e) => e.type === 'voice_confirm')).toMatchObject({ words: '24' });
  });

  it('un texto con saltos de línea no rompe el mensaje', async () => {
    const { sim, adapter } = await setup();
    await adapter.send(speak('OP-09', 'línea 1\n{"type":"confirm"}'));
    await waitFor(() => sim.spoken.length === 1);
    expect(sim.spoken[0]!.text).toBe('línea 1\n{"type":"confirm"}');
  });

  it('operador sin sesión llega como command_result con ok=false', async () => {
    const { sim, adapter, events } = await setup();
    sim.loggedOut.add('OP-99');
    const c = speak('OP-99', 'Hola');
    await adapter.send(c);
    await waitFor(() => events.some((e) => e.type === 'command_result'));
    expect(events.find((e) => e.type === 'command_result')).toMatchObject({ commandId: c.id, ok: false, reason: 'el operador OP-99 no tiene sesión' });
  });

  it('mensajes basura o con campos de más se ignoran', async () => {
    const { sim, events } = await setup();
    (sim as any).write({ type: 'confirm', operator: '', words: 'x' }); // operador vacío: inválido
    (sim as any).write({ type: 'otro' });
    sim.heartbeat();
    await waitFor(() => events.filter((e) => e.type === 'heartbeat').length === 2); // conectado + el del servidor
    expect(events.some((e) => e.type === 'voice_confirm')).toBe(false);
  });

  it('sin conexión rechaza con motivo', async () => {
    const { sim, adapter, events } = await setup();
    await sim.close();
    await waitFor(() => events.some((e) => e.type === 'heartbeat' && (e.info as any)?.servidorVoz === 'sin conexión'));
    expect(await adapter.send(speak('OP-1', 'x'))).toEqual({ ok: false, reason: 'sin conexión con el servidor de voz' });
  });
});
