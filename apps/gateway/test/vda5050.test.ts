// Pruebas del adaptador VDA 5050 contra el robot simulado y el broker en memoria.
import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { DeviceCommand, DeviceEvent } from '@almacen/device-contract';
import { Vda5050Adapter } from '../src/adapters/vda5050.js';
import { MemoryBroker, SimulatedRobot, topicMatches } from '../src/simulators/vda5050.js';

/** Espera hasta que se cumpla la condición (o falla a los 3 s). */
async function waitFor(cond: () => boolean, ms = 3000) {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error('tiempo agotado esperando la condición');
    await new Promise((r) => setTimeout(r, 5));
  }
}

function robotOrder(orderId: string, nodes: string[], action: 'pick' | 'drop' | 'move' | 'charge' | 'cancel') {
  return DeviceCommand.parse({ id: randomUUID(), deviceCode: 'FLOTA-01', at: new Date().toISOString(), type: 'robot_order', orderId, nodes, action });
}

let cleanup: (() => Promise<void>)[] = [];
afterEach(async () => { for (const c of cleanup) await c(); cleanup = []; });

async function setup(opts: { robots?: number; stateTimeoutMs?: number } = {}) {
  const broker = new MemoryBroker();
  const robots: SimulatedRobot[] = [];
  const cfgRobots = [];
  for (let i = 1; i <= (opts.robots ?? 1); i++) {
    const r = new SimulatedRobot({ manufacturer: 'sim', serialNumber: `R${i}`, msPerEdge: 15, msPerAction: 10, startNode: 'BASE' });
    robots.push(r);
    cfgRobots.push({ robotId: `robot-${i}`, manufacturer: 'sim', serialNumber: `R${i}` });
  }
  const events: DeviceEvent[] = [];
  const adapter = new Vda5050Adapter({ connect: async () => broker.client(), watchdogMs: 10 });
  await adapter.start({ deviceCode: 'FLOTA-01', brokerUrl: 'memoria', robots: cfgRobots, stateTimeoutMs: opts.stateTimeoutMs ?? 60_000 }, (e) => {
    events.push(DeviceEvent.parse(e)); // todo lo que sale debe cumplir el contrato
  });
  for (const r of robots) await r.connect(broker.client());
  cleanup.push(() => adapter.stop());
  return { broker, robots, adapter, events };
}

describe('vda5050', () => {
  it('los comodines de MQTT funcionan en el broker de prueba', () => {
    expect(topicMatches('uagv/v2/+/+/state', 'uagv/v2/sim/R1/state')).toBe(true);
    expect(topicMatches('uagv/#', 'uagv/v2/sim/R1/state')).toBe(true);
    expect(topicMatches('uagv/v2/+/+/state', 'uagv/v2/sim/R1/order')).toBe(false);
  });

  it('arma la orden con nodos pares, aristas impares y la acción en el último nodo', async () => {
    const { broker, adapter } = await setup();
    const sent: any[] = [];
    const spy = broker.client();
    spy.onMessage((_t, p) => sent.push(JSON.parse(p)));
    await spy.subscribe('uagv/v2/sim/R1/order');
    await waitFor(() => (adapter as any).robots[0].online);

    const res = await adapter.send(robotOrder('OT-1', ['A', 'B', 'C'], 'pick'));
    expect(res.ok).toBe(true);
    await waitFor(() => sent.length === 1);
    const order = sent[0];
    expect(order.orderId).toBe('OT-1');
    expect(order.version).toBe('2.1.0');
    expect(order.manufacturer).toBe('sim');
    expect(order.serialNumber).toBe('R1');
    expect(order.nodes.map((n: any) => [n.nodeId, n.sequenceId])).toEqual([['A', 0], ['B', 2], ['C', 4]]);
    expect(order.edges.map((e: any) => [e.startNodeId, e.endNodeId, e.sequenceId])).toEqual([['A', 'B', 1], ['B', 'C', 3]]);
    expect(order.nodes[2].actions[0].actionType).toBe('pick');
    expect(order.nodes[2].actions[0].actionParameters).toContainEqual({ key: 'loadType', value: 'tote' });
    expect(order.nodes[0].actions).toEqual([]);
  });

  it('el robot recorre los nodos y el WMS recibe moving y luego arrived', async () => {
    const { robots, adapter, events } = await setup();
    await waitFor(() => (adapter as any).robots[0].online);
    await adapter.send(robotOrder('OT-2', ['BASE', 'P1', 'P2'], 'drop'));
    await waitFor(() => events.some((e) => e.type === 'robot_state' && e.state === 'arrived'));
    expect(robots[0]!.visited).toEqual(['BASE', 'P1', 'P2']);
    const states = events.filter((e) => e.type === 'robot_state');
    expect(states.some((e) => e.type === 'robot_state' && e.state === 'moving' && e.orderId === 'OT-2')).toBe(true);
    const arrived = states.find((e) => e.type === 'robot_state' && e.state === 'arrived');
    expect(arrived).toMatchObject({ robotId: 'robot-1', orderId: 'OT-2', at_node: 'P2' });
  });

  it('cancela con instantActions cancelOrder y el robot queda libre', async () => {
    const { robots, adapter, events } = await setup();
    await waitFor(() => (adapter as any).robots[0].online);
    await adapter.send(robotOrder('OT-3', ['BASE', 'P1', 'P2', 'P3', 'P4'], 'move'));
    await waitFor(() => robots[0]!.visited.includes('P1'));
    const res = await adapter.send(robotOrder('OT-3', ['P1'], 'cancel'));
    expect(res.ok).toBe(true);
    await waitFor(() => events.some((e) => e.type === 'robot_state' && e.error === 'orden cancelada'));
    expect(robots[0]!.visited).not.toContain('P4');
    // Ya libre: acepta otra orden.
    expect((await adapter.send(robotOrder('OT-4', ['P1'], 'move'))).ok).toBe(true);
  });

  it('cancelar una orden que nadie hace se rechaza con motivo', async () => {
    const { adapter } = await setup();
    const res = await adapter.send(robotOrder('NO-EXISTE', ['A'], 'cancel'));
    expect(res).toEqual({ ok: false, reason: 'ningún robot está haciendo la orden NO-EXISTE' });
  });

  it('reparte órdenes entre robots libres y rechaza si no hay ninguno', async () => {
    const { adapter } = await setup({ robots: 2 });
    await waitFor(() => (adapter as any).robots.every((r: any) => r.online));
    expect((await adapter.send(robotOrder('A1', ['BASE', 'X', 'Y', 'Z'], 'move'))).ok).toBe(true);
    expect((await adapter.send(robotOrder('A2', ['BASE', 'X', 'Y', 'Z'], 'move'))).ok).toBe(true);
    const third = await adapter.send(robotOrder('A3', ['BASE'], 'move'));
    expect(third).toEqual({ ok: false, reason: 'no hay robots en línea y libres' });
    expect((adapter as any).robots.map((r: any) => r.activeOrderId)).toEqual(['A1', 'A2']);
  });

  it('pérdida de conexión del robot se reporta como error', async () => {
    const { robots, adapter, events } = await setup();
    await waitFor(() => (adapter as any).robots[0].online);
    await robots[0]!.loseConnection();
    await waitFor(() => events.some((e) => e.type === 'robot_state' && e.state === 'error'));
    const ev = events.find((e) => e.type === 'robot_state' && e.state === 'error');
    expect(ev).toMatchObject({ error: 'el robot perdió la conexión' });
    // Ya no se le mandan órdenes.
    expect((await adapter.send(robotOrder('OT-5', ['A'], 'move'))).ok).toBe(false);
  });

  it('robot que deja de reportar se da por perdido', async () => {
    const { adapter, events } = await setup({ stateTimeoutMs: 40 });
    await waitFor(() => (adapter as any).robots[0].online);
    await waitFor(() => events.some((e) => e.type === 'robot_state' && e.error === 'el robot dejó de reportar su estado'));
  });

  it('un error FATAL y una acción fallida llegan como error', async () => {
    const { robots, adapter, events } = await setup();
    await waitFor(() => (adapter as any).robots[0].online);
    robots[0]!.failNextAction = 'pick';
    await adapter.send(robotOrder('OT-6', ['BASE', 'P1'], 'pick'));
    await waitFor(() => events.some((e) => e.type === 'robot_state' && e.state === 'error' && e.orderId === 'OT-6'));
    expect(events.find((e) => e.type === 'robot_state' && e.state === 'error')).toMatchObject({ error: 'no se pudo hacer pick' });

    await robots[0]!.fatalError('paro de emergencia');
    await waitFor(() => events.some((e) => e.type === 'robot_state' && e.error === 'paro de emergencia'));
  });

  it('rechaza órdenes de otro tipo y valida la configuración', async () => {
    const { adapter } = await setup();
    const tare = DeviceCommand.parse({ id: randomUUID(), deviceCode: 'FLOTA-01', at: new Date().toISOString(), type: 'tare' });
    expect((await adapter.send(tare)).ok).toBe(false);
    const bad = new Vda5050Adapter({ connect: async () => new MemoryBroker().client() });
    await expect(bad.start({ deviceCode: 'X', brokerUrl: 'm', robots: [] }, () => {})).rejects.toThrow();
  });
});
