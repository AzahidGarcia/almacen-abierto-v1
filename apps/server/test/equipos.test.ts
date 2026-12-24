// Pruebas de punta a punta de equipos externos con un "equipo de mentira":
// un cliente HTTP que usa el token del equipo, igual que un gateway real.
// Cubre registro y tokens, cada tipo de evento, cada orden que el negocio
// pide (impresión, desvío, luces, voz, robots) y los errores (token
// archivado, evento repetido, orden vencida, evento de otra organización).
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEVICE_API, type DeviceCommand } from '@almacen/device-contract';
import { createApp } from '../src/http/app.js';
import { systemActor } from '../src/core/authz.js';
import { decodeSgtin96, gs1CheckDigit } from '../src/devices/sgtin.js';
import { parseVoice } from '../src/devices/voz.js';
import { basicWarehouse, createTestEnv, makeUser, otherOrg, query, run, type TestEnv } from './helpers.js';
import type { Actor } from '../src/core/types.js';

let env: TestEnv;
let app: ReturnType<typeof createApp>;
let operador: Actor;

const adj = (loc: string, sku: string, delta: number) =>
  run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: loc, sku, delta, category: 'found', reasonCode: 'INICIAL' });
const setting = (key: string, value: unknown, scopeKind = 'warehouse', scopeCode = 'WH1') =>
  run(env, env.admin, 'setting.set', { key, scopeKind, scopeCode, warehouseCode: 'WH1', value });

/** Equipo de mentira: habla con la API exactamente como lo haría un gateway. */
function fakeDevice(token: string, deviceCode: string) {
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  return {
    code: deviceCode,
    /** Arma un evento del contrato con id y hora. */
    ev(e: Record<string, unknown>, code = deviceCode) {
      return { id: randomUUID(), deviceCode: code, at: new Date().toISOString(), ...e };
    },
    async send(events: unknown[]) {
      const res = await app.request(DEVICE_API.events, { method: 'POST', headers, body: JSON.stringify(events) });
      return { status: res.status, body: (await res.json()) as { results: { id: string; status: string; result?: any; error?: { code: string; message: string } }[] } };
    },
    async poll(wait = 0) {
      const res = await app.request(`${DEVICE_API.commands}?wait=${wait}`, { headers });
      return { status: res.status, commands: res.status === 200 ? ((await res.json()) as { commands: DeviceCommand[] }).commands : [] };
    },
    async ack(id: string, ok = true, reason?: string) {
      const res = await app.request(DEVICE_API.ack(id), { method: 'POST', headers, body: JSON.stringify({ ok, reason }) });
      return { status: res.status, body: (await res.json()) as any };
    },
  };
}

async function register(input: Record<string, unknown>) {
  const out = await run<{ id: string; token: string }>(env, env.admin, 'device.register', { warehouseCode: 'WH1', ...input });
  return { ...out, device: fakeDevice(out.token, String(input.code)) };
}

async function login(username: string, password: string) {
  const res = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }) });
  return ((await res.json()) as { token: string }).token;
}

/** Pedido de una línea liberado en ola; devuelve sus tareas de surtido. */
async function releasedOrder(orderNumber: string, sku: string, qty: number, extra: Record<string, unknown> = {}) {
  const order = await run(env, env.admin, 'order.create', { warehouseCode: 'WH1', orderNumber, lines: [{ sku, qty }], ...extra });
  const wave = await run(env, env.admin, 'wave.plan', { warehouseCode: 'WH1', stagingLocationCode: 'PACK-01', orderNumbers: [orderNumber] });
  await run(env, env.admin, 'wave.release', { waveId: wave.waveId });
  const tasks = await env.sql<{ id: string; loc: string; sku: string; qty: number }[]>`
    SELECT t.id, l.code AS loc, it.sku, t.qty::float FROM wms.task t JOIN wms.location l ON l.id = t.from_location_id
    JOIN wms.item it ON it.id = t.item_id WHERE t.group_id = ${wave.waveId} AND t.kind = 'pick' ORDER BY t.sequence`;
  return { order, tasks };
}

beforeAll(async () => {
  env = await createTestEnv();
  app = createApp(env.services);
  await run(env, env.admin, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: [] });
  await basicWarehouse(env, 'WH1');
  await run(env, env.admin, 'zone.create', { warehouseCode: 'WH1', code: 'PICK', name: 'Surtido', kind: 'storage' });
  await run(env, env.admin, 'location.create', { warehouseCode: 'WH1', zoneCode: 'PICK', code: 'P-01', role: 'pick' });
  await run(env, env.admin, 'partner.create', { kind: 'carrier', code: 'PAQ', name: 'Paquetería' });
  // GTIN del ejemplo oficial de GS1 para SGTIN-96.
  await run(env, env.admin, 'item.create', { sku: 'CABLE', description: 'Cable USB', barcodes: ['80614141123458'] });
  await run(env, env.admin, 'item.create', { sku: 'TOR', description: 'Tornillo' });
  await adj('A-01-01-01', 'CABLE', 50);
  await adj('B-01-01-01', 'TOR', 40);
  operador = await makeUser(env, 'operador1', ['operator']);
});
afterAll(async () => env?.close());

describe('funciones puras', () => {
  it('decodifica SGTIN-96 (ejemplo oficial de GS1) y rechaza lo que no lo es', () => {
    expect(decodeSgtin96('3074257BF7194E4000001A85')).toMatchObject({ gtin14: '80614141123458', companyPrefix: '0614141', itemReference: '812345', serial: '6789', filter: 3 });
    expect(gs1CheckDigit('8061414112345')).toBe(8);
    expect(decodeSgtin96('E2801160600002')).toBeNull(); // otro tipo de EPC
    expect(decodeSgtin96('307F257BF7194E4000001A85')).toBeNull(); // partición 7 no existe
  });

  it('entiende lo que dice el operador por voz', () => {
    expect(parseVoice('listo 5')).toEqual({ action: 'confirm', qty: 5 });
    expect(parseVoice('Confirmo cinco')).toEqual({ action: 'confirm', qty: 5 });
    expect(parseVoice('treinta y dos')).toEqual({ action: 'confirm', qty: 32 });
    expect(parseVoice('listo')).toEqual({ action: 'confirm', qty: null });
    expect(parseVoice('corto 2')).toEqual({ action: 'short', found: 2 });
    expect(parseVoice('faltan')).toEqual({ action: 'short', found: 0 });
    expect(parseVoice('eh?')).toEqual({ action: 'unknown' });
  });
});

describe('registro y token', () => {
  it('muestra el token una sola vez y nunca lo guarda en claro', async () => {
    const { id, token, device } = await register({ code: 'HB-01', name: 'Equipo latido', kind: 'other', protocol: 'http' });
    expect(token).toMatch(/^aad_/);
    const [log] = await env.sql`SELECT result FROM wms.command_log WHERE command_name = 'device.register' ORDER BY started_at DESC LIMIT 1`;
    expect(JSON.stringify(log!.result)).not.toContain(token);
    expect(log!.result.token).toBe('[oculto]');
    const audits = await env.sql`SELECT after FROM wms.audit_log WHERE entity = 'device' AND entity_id = ${id}`;
    expect(JSON.stringify(audits)).not.toContain(token);
    const list = await query(env, env.admin, 'view.devices', { warehouseCode: 'WH1' });
    expect(JSON.stringify(list)).not.toContain('token_hash');
    // Latido: queda la última señal.
    const r = await device.send([device.ev({ type: 'heartbeat', info: { firmware: '1.2' } })]);
    expect(r.body.results[0]!.status).toBe('ok');
    const [p] = await env.sql`SELECT info FROM wms.device_presence WHERE device_id = ${id}`;
    expect(p!.info.firmware).toBe('1.2');
  });

  it('rechaza secretos en la configuración y a quien no tiene permiso', async () => {
    await expect(register({ code: 'MAL-01', name: 'x', kind: 'printer', protocol: 'tcp', config: { host: '10.0.0.5', password: 'x' } })).rejects.toThrow(/secretos/);
    await expect(run(env, operador, 'device.register', { warehouseCode: 'WH1', code: 'OP-01', name: 'x', kind: 'scanner', protocol: 'http' })).rejects.toThrow(/device.manage/);
    await expect(query(env, operador, 'view.devices', {})).rejects.toThrow(/device.view/);
  });

  it('token falso, rotado o de equipo archivado no entra', async () => {
    const { token, device } = await register({ code: 'ROT-01', name: 'Rotable', kind: 'other', protocol: 'http' });
    expect((await fakeDevice('aad_inventado', 'ROT-01').poll()).status).toBe(401);
    expect((await app.request(DEVICE_API.commands)).status).toBe(401);
    const rot = await run<{ token: string }>(env, env.admin, 'device.rotate_token', { code: 'ROT-01', graceMinutes: 0 });
    expect(rot.token).not.toBe(token);
    expect((await device.poll()).status).toBe(401); // el anterior ya no sirve
    const nuevo = fakeDevice(rot.token, 'ROT-01');
    expect((await nuevo.poll()).status).toBe(200);
    // Con gracia, el anterior sigue unos minutos.
    const rot2 = await run<{ token: string }>(env, env.admin, 'device.rotate_token', { code: 'ROT-01', graceMinutes: 10 });
    expect((await nuevo.poll()).status).toBe(200);
    await run(env, env.admin, 'device.archive', { code: 'ROT-01', reason: 'Se dio de baja' });
    expect((await fakeDevice(rot2.token, 'ROT-01').poll()).status).toBe(401);
    expect((await nuevo.send([nuevo.ev({ type: 'heartbeat' })])).status).toBe(401);
  });
});

describe('prueba de conexión', () => {
  it('manda "test" y el asistente recibe la respuesta del equipo', async () => {
    const { device } = await register({ code: 'TST-01', name: 'Probador', kind: 'scanner', protocol: 'http' });
    const session = await login('admin', 'admin-password-123');
    // El asistente espera; mientras, el equipo recoge la orden (espera larga) y la confirma.
    const waiting = app.request('/api/device-tools/test/TST-01?wait=10', { method: 'POST', headers: { authorization: `Bearer ${session}` } });
    const { commands } = await device.poll(5);
    expect(commands.map((c) => c.type)).toEqual(['test']);
    expect((await device.ack(commands[0]!.id)).status).toBe(200);
    const res = await waiting;
    const body = (await res.json()) as { ok: boolean; status: string; latencyMs: number };
    expect(body).toMatchObject({ ok: true, status: 'acked' });
    expect(body.latencyMs).toBeGreaterThanOrEqual(0);
    // Un ack repetido no cambia nada.
    expect((await device.ack(commands[0]!.id)).body.status).toBe('acked');
  });
});

describe('eventos', () => {
  it('escáner de anillo: el escaneo llega a la pistola de su operador, y repetido no se duplica', async () => {
    const { device } = await register({ code: 'ANI-01', name: 'Anillo', kind: 'scanner', protocol: 'http', assignedUsername: 'operador1' });
    const scan = device.ev({ type: 'scan', data: 'A-01-01-01', symbology: 'code128' });
    const r1 = await device.send([scan]);
    expect(r1.body.results[0]).toMatchObject({ status: 'ok', result: { routed: 'operator' } });
    const r2 = await device.send([scan]);
    expect(r2.body.results[0]!.status).toBe('duplicate');
    const inputs = await query(env, operador, 'me.device_input', { afterId: 0 });
    expect(inputs.filter((x: any) => x.kind === 'scan')).toHaveLength(1);
    expect(inputs[0].data.data).toBe('A-01-01-01');
    // La pistola también lo puede esperar con espera larga.
    const token = await login('operador1', 'password-1234');
    const waiting = app.request(`/api/me/device-input?after=${inputs.at(-1).id}&wait=5`, { headers: { authorization: `Bearer ${token}` } });
    await device.send([device.ev({ type: 'scan', data: 'B-01-01-01' })]);
    const got = (await (await waiting).json()) as { items: { data: { data: string } }[] };
    expect(got.items.map((x) => x.data.data)).toEqual(['B-01-01-01']);
    // Bitácora: el evento y su repetición.
    const j = await env.sql`SELECT status FROM wms.device_journal WHERE message_id = ${scan.id} ORDER BY id`;
    expect(j.map((x) => x.status)).toEqual(['ok', 'duplicate']);
  });

  it('rechaza eventos inválidos y de equipos de otra organización', async () => {
    const { device } = await register({ code: 'ESC-02', name: 'Escáner', kind: 'scanner', protocol: 'http', assignedUsername: 'operador1' });
    const otro = await otherOrg(env, 'OTRA');
    await run(env, otro, 'warehouse.create', { code: 'X1', name: 'Ajeno' });
    await run(env, otro, 'device.register', { warehouseCode: 'X1', code: 'AJENO-01', name: 'Ajeno', kind: 'scanner', protocol: 'http' });
    const r = await device.send([
      device.ev({ type: 'scan', data: 'X' }, 'AJENO-01'),
      { id: 'no-es-uuid', deviceCode: 'ESC-02', type: 'scan' },
      device.ev({ type: 'teletransporte' }),
    ]);
    expect(r.body.results.map((x) => x.status)).toEqual(['rejected', 'rejected', 'rejected']);
    expect(r.body.results[0]!.error!.code).toBe('unknown_device');
    expect((await device.send(Array.from({ length: 501 }, () => device.ev({ type: 'heartbeat' })))).status).toBe(422);
  });

  it('báscula: guarda el peso para empaque y recepción por peso', async () => {
    const { device } = await register({ code: 'BAS-01', name: 'Báscula empaque', kind: 'scale', protocol: 'serial', assignedUsername: 'operador1' });
    await device.send([device.ev({ type: 'weight', grams: 1234, stable: false }), device.ev({ type: 'weight', grams: 1250, stable: true })]);
    const w = await query(env, operador, 'view.station_weight', { warehouseCode: 'WH1', deviceCode: 'BAS-01' });
    expect(w).toMatchObject({ kg: 1.25, stable: true, fresh: true });
    const inputs = await query(env, operador, 'me.device_input', { afterId: 0 });
    // Solo el peso estable llega a la pistola.
    expect(inputs.filter((x: any) => x.kind === 'weight').map((x: any) => x.data.kg)).toEqual([1.25]);
  });

  it('RFID: reconoce artículos (SGTIN-96 -> GTIN) y LPN por EPC', async () => {
    await run(env, env.admin, 'lpn.create', { warehouseCode: 'WH1', locationCode: 'A-02-01-01', lpnCode: 'TAR-RF', kind: 'pallet' });
    await run(env, env.admin, 'lpn.epc_set', { warehouseCode: 'WH1', lpnCode: 'TAR-RF', epc: 'e280-1160-6000-0209' });
    const { device } = await register({ code: 'RFID-01', name: 'Portal RFID', kind: 'rfid_reader', protocol: 'tcp', assignedUsername: 'operador1' });
    const r = await device.send([device.ev({ type: 'rfid_read', epcs: [
      '3074257BF7194E4000001A85', '3074257BF7194E4000001A86', '3074257bf7194e4000001a85', 'E280116060000209', 'DEADBEEF00',
    ], antenna: '1' })]);
    const res = r.body.results[0]!.result;
    expect(res.reads).toBe(4); // el repetido (mismo EPC en minúsculas) cuenta una vez
    expect(res.items).toEqual([{ sku: 'CABLE', qty: 2, serials: ['6789', '6790'] }]);
    expect(res.lpns).toEqual(['TAR-RF']);
    expect(res.unknown).toEqual(['DEADBEEF00']);
    const inputs = await query(env, operador, 'me.device_input', { afterId: 0 });
    expect(inputs.some((x: any) => x.kind === 'rfid')).toBe(true);
  });
});

describe('órdenes que pide el negocio', () => {
  it('pick-to-light: al liberar se prende la luz y el botón confirma con pick.confirm', async () => {
    const { device } = await register({ code: 'LUZ-01', name: 'Luces pasillo A', kind: 'light_module', protocol: 'modbus_tcp' });
    await setting('devices.light_module', 'LUZ-01', 'zone', 'STO');
    const { tasks } = await releasedOrder('PED-LUZ', 'CABLE', 3);
    const { commands } = await device.poll();
    expect(commands).toHaveLength(1);
    expect(commands[0]).toMatchObject({ type: 'light_on', slot: tasks[0]!.loc, qty: 3, text: 'CABLE' });
    await device.ack(commands[0]!.id);
    // Sin luz encendida en otra ranura: error claro.
    const bad = await device.send([device.ev({ type: 'light_ack', slot: 'B-02-02-02' })]);
    expect(bad.body.results[0]).toMatchObject({ status: 'error' });
    const r = await device.send([device.ev({ type: 'light_ack', slot: tasks[0]!.loc, qty: 3 })]);
    expect(r.body.results[0]).toMatchObject({ status: 'ok', result: { short: false } });
    const [t] = await env.sql`SELECT status, done_qty::float FROM wms.task WHERE id = ${tasks[0]!.id}`;
    expect(t).toMatchObject({ status: 'done', done_qty: 3 });
    // El surtido quedó a nombre del usuario técnico del equipo, trazado en la bitácora de comandos.
    const [log] = await env.sql`SELECT actor_kind FROM wms.command_log WHERE command_name = 'device.event' AND payload->>'type' = 'light_ack' AND status = 'done'`;
    expect(log!.actor_kind).toBe('device');
    await setting('devices.light_module', '', 'zone', 'STO');
  });

  it('cerrar caja imprime su etiqueta y la desvía al carril de su transportista; el sorter confirma o falla', async () => {
    const printer = await register({ code: 'IMP-01', name: 'Zebra empaque', kind: 'printer', protocol: 'tcp', config: { host: '10.0.0.20', port: 9100 } });
    const sorter = await register({ code: 'SRT-01', name: 'Sorter salida', kind: 'sorter', protocol: 'opcua' });
    await setting('devices.print_on_pack_close', true);
    await setting('devices.label_printer', 'IMP-01');
    await setting('devices.sorter', 'SRT-01');
    await setting('devices.sorter_lanes', { PAQ: '3', '*': '9' });
    const { order, tasks } = await releasedOrder('PED-SRT', 'CABLE', 2, { carrierCode: 'PAQ', shipTo: { name: 'Cliente', city: 'CDMX' } });
    for (const t of tasks) await run(env, operador, 'pick.confirm', { taskId: t.id, locationCode: t.loc, sku: t.sku, qty: t.qty });
    const box = await run(env, operador, 'pack.open', { orderId: order.id });
    await run(env, operador, 'pack.add', { containerId: box.containerId, sku: 'CABLE', qty: 2 });
    const closed = await run(env, operador, 'pack.close', { containerId: box.containerId });
    expect(closed.labelCommandId).toBeTruthy();
    expect(closed.divert).toMatchObject({ lane: '3', deviceCode: 'SRT-01' });
    const pr = await printer.device.poll();
    expect(pr.commands[0]).toMatchObject({ type: 'print', language: 'zpl' });
    expect((pr.commands[0] as { payload: string }).payload).toContain('^XA');
    await printer.device.ack(pr.commands[0]!.id);
    const so = await sorter.device.poll();
    expect(so.commands[0]).toMatchObject({ type: 'divert', lane: '3' });
    await sorter.device.ack(so.commands[0]!.id);
    const [c] = await env.sql<{ code: string }[]>`SELECT code FROM wms.container WHERE id = ${box.containerId}`;
    const ok = await sorter.device.send([sorter.device.ev({ type: 'divert_confirm', containerCode: c!.code, lane: '3', ok: true })]);
    expect(ok.body.results[0]!.result).toMatchObject({ sorted: true, lane: '3' });
    const [sorted] = await env.sql`SELECT sorter_lane FROM wms.container WHERE id = ${box.containerId}`;
    expect(sorted!.sorter_lane).toBe('3');
    // Túnel de lectura: la banda lee la caja y el WMS pide el desvío otra vez (recirculación).
    const tunnel = await register({ code: 'TUN-01', name: 'Túnel', kind: 'conveyor', protocol: 'opcua' });
    const t1 = await tunnel.device.send([tunnel.device.ev({ type: 'scan', data: c!.code })]);
    expect(t1.body.results[0]!.result).toMatchObject({ routed: 'container', divert: { lane: '3' } });
    // Falla del desvío: excepción para atender.
    const fail = await sorter.device.send([sorter.device.ev({ type: 'divert_confirm', containerCode: c!.code, lane: '3', ok: false, reason: 'atasco' })]);
    expect(fail.body.results[0]!.result.sorted).toBe(false);
    const exc = await query(env, env.admin, 'view.device_exceptions', { warehouseCode: 'WH1' });
    expect(exc.find((e: any) => e.kind === 'divert_failed').message).toMatch(/atasco/);
    await run(env, env.admin, 'device.exception_resolve', { id: exc.find((e: any) => e.kind === 'divert_failed').id, resolution: 'Se desatascó y se pasó a mano' });
    // label.print con el código de un equipo impresora: va como orden, no por TCP directo.
    const lp = await run(env, env.admin, 'label.print', { containerId: box.containerId, printerCode: 'IMP-01' });
    expect(lp).toMatchObject({ queued: true });
    await setting('devices.print_on_pack_close', false);
    await setting('devices.sorter', '');
  });

  it('voz: confirma como la pistola y contesta hablando; si no entiende o falla, también lo dice', async () => {
    const { device } = await register({ code: 'VOZ-01', name: 'Voz', kind: 'voice', protocol: 'http' });
    const { tasks } = await releasedOrder('PED-VOZ', 'CABLE', 4);
    const t = tasks[0]!;
    await run(env, operador, 'task.claim', { taskId: t.id });
    const r1 = await device.send([device.ev({ type: 'voice_confirm', operator: 'operador1', words: 'eh?', taskId: t.id })]);
    expect(r1.body.results[0]!.result).toMatchObject({ understood: false });
    const r2 = await device.send([device.ev({ type: 'voice_confirm', operator: 'operador1', words: 'listo tres', taskId: t.id })]);
    expect(r2.body.results[0]!.result).toMatchObject({ understood: true, qty: 3, done: false, remaining: 1 });
    // Otra persona no puede confirmar la tarea de operador1 por voz.
    await makeUser(env, 'operador2', ['operator']);
    const r3 = await device.send([device.ev({ type: 'voice_confirm', operator: 'operador2', words: 'listo', taskId: t.id })]);
    expect(r3.body.results[0]).toMatchObject({ status: 'error', error: { code: 'forbidden' } });
    const r4 = await device.send([device.ev({ type: 'voice_confirm', operator: 'operador1', words: 'listo', taskId: t.id })]);
    expect(r4.body.results[0]!.result).toMatchObject({ done: true });
    const { commands } = await device.poll();
    expect(commands.map((c) => (c as { text: string }).text)).toEqual([
      expect.stringMatching(/No entendí/), 'Listo. Faltan 1.', expect.stringMatching(/^No se pudo/), 'Listo. Tarea terminada.',
    ]);
  });

  it('robots: la tarea de reabasto va a la flota y al llegar se confirma; un error abre excepción', async () => {
    const { id: fleetId, device } = await register({ code: 'AMR-01', name: 'Flota AMR', kind: 'robot_fleet', protocol: 'vda5050' });
    await setting('devices.robot_fleet', 'AMR-01', 'zone', 'STO');
    await run(env, env.admin, 'replenish.rule_set', { warehouseCode: 'WH1', locationCode: 'P-01', sku: 'TOR', minQty: 5, maxQty: 20 });
    await run(env, env.admin, 'replenish.generate', { warehouseCode: 'WH1' });
    const sent = await run(env, systemActor(env.orgId), 'device.dispatch_robots', {});
    expect(sent.sent).toBe(1);
    const [task] = await env.sql`SELECT id, status, assigned_to FROM wms.task WHERE kind = 'replenish' AND payload->>'robotDevice' IS NOT NULL`;
    expect(task).toMatchObject({ status: 'assigned', assigned_to: fleetId });
    // task.next ya no se la da a una persona.
    const next = await run(env, operador, 'task.next', { warehouseCode: 'WH1', kind: 'replenish' });
    expect(next.task).toBeNull();
    const { commands } = await device.poll();
    expect(commands[0]).toMatchObject({ type: 'robot_order', orderId: task!.id, nodes: ['B-01-01-01', 'P-01'], action: 'move' });
    await device.ack(commands[0]!.id);
    const moving = await device.send([device.ev({ type: 'robot_state', robotId: 'R7', state: 'moving', orderId: task!.id })]);
    expect(moving.body.results[0]!.status).toBe('ok');
    const arrived = await device.send([device.ev({ type: 'robot_state', robotId: 'R7', state: 'arrived', orderId: task!.id, at_node: 'P-01' })]);
    expect(arrived.body.results[0]!.result).toMatchObject({ confirmed: 'replenish.confirm' });
    const [done] = await env.sql`SELECT status FROM wms.task WHERE id = ${task!.id}`;
    expect(done!.status).toBe('done');
    const [bal] = await env.sql`SELECT sum(b.qty)::float AS q FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id WHERE l.code = 'P-01'`;
    expect(bal!.q).toBeGreaterThan(0);
    const err = await device.send([device.ev({ type: 'robot_state', robotId: 'R7', state: 'error', orderId: task!.id, error: 'obstáculo' })]);
    expect(err.body.results[0]!.result.exceptionId).toBeTruthy();
    await setting('devices.robot_fleet', '', 'zone', 'STO');
  });
});

describe('vencimiento, gateway y bitácora', () => {
  it('una orden sin ack a tiempo se vence, alerta y un ack tardío se rechaza', async () => {
    const { device } = await register({ code: 'LENTO-01', name: 'Lento', kind: 'printer', protocol: 'tcp' });
    const t = await run(env, env.admin, 'device.test', { code: 'LENTO-01' });
    const { commands } = await device.poll();
    expect(commands[0]!.id).toBe(t.commandId);
    await env.owner`UPDATE wms.device_command SET expires_at = now() - interval '1 second' WHERE id = ${t.commandId}`;
    const out = await run(env, systemActor(env.orgId), 'device.expire_commands', {});
    expect(out.expired).toBe(1);
    const cmd = await query(env, env.admin, 'view.device_command', { id: t.commandId });
    expect(cmd.status).toBe('expired');
    const late = await device.ack(t.commandId);
    expect(late.status).toBe(409);
    const exc = await query(env, env.admin, 'view.device_exceptions', { warehouseCode: 'WH1' });
    expect(exc.some((e: any) => e.kind === 'command_expired' && /no la confirmó/.test(e.message))).toBe(true);
    const [alert] = await env.sql`SELECT payload FROM wms.outbox_event WHERE event_type = 'device.alert' AND payload->>'kind' = 'command_expired'`;
    expect(alert).toBeTruthy();
    // Una orden fallida también abre excepción.
    const t2 = await run(env, env.admin, 'device.test', { code: 'LENTO-01' });
    await device.poll();
    expect((await device.ack(t2.commandId, false, 'sin papel')).body.status).toBe('failed');
  });

  it('un gateway con un token habla por sus equipos', async () => {
    const gw = await register({ code: 'GW-01', name: 'Gateway nave 1', kind: 'other', protocol: 'http' });
    await register({ code: 'BAS-02', name: 'Báscula recepción', kind: 'scale', protocol: 'serial', gatewayCode: 'GW-01' });
    const r = await gw.device.send([gw.device.ev({ type: 'weight', grams: 500, stable: true }, 'BAS-02')]);
    expect(r.body.results[0]!.status).toBe('ok');
    const t = await run(env, env.admin, 'device.test', { code: 'BAS-02' });
    const { commands } = await gw.device.poll();
    expect(commands).toEqual([expect.objectContaining({ id: t.commandId, deviceCode: 'BAS-02', type: 'test' })]);
    expect((await gw.device.ack(t.commandId)).body.status).toBe('acked');
    // Un equipo que no es suyo no le acepta eventos.
    const ajeno = await gw.device.send([gw.device.ev({ type: 'heartbeat' }, 'BAS-01')]);
    expect(ajeno.body.results[0]!.status).toBe('rejected');
  });

  it('la bitácora es de solo agregar y la actividad se puede consultar', async () => {
    await expect(env.sql`UPDATE wms.device_journal SET status = 'ok'`).rejects.toThrow();
    await expect(env.sql`DELETE FROM wms.device_journal`).rejects.toThrow();
    const act = await query(env, env.admin, 'view.device_activity', { code: 'ANI-01' });
    expect(act.length).toBeGreaterThan(0);
    expect(act.every((a: any) => a.device_code === 'ANI-01')).toBe(true);
  });
});

describe('fuerza bruta', () => {
  // Va al final: deja bloqueada la "IP" de las pruebas un minuto.
  it('frena a quien prueba tokens a ciegas', async () => {
    const intruso = fakeDevice('aad_adivinando', 'X');
    let last = 0;
    for (let k = 0; k < 61; k++) last = (await intruso.poll()).status;
    expect(last).toBe(429);
  });
});
