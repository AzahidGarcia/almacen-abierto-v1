// La web contra las formas reales del servidor de equipos (modules/devices.ts
// y http/devices.ts) y la configuración del gateway que muestra el asistente.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { deviceState, devices, eventData, splitActivity, whatToCheck, type ActivityRow } from './deviceApi';
import { gatewayAdapter, gatewaySnippet, tokenEnvName } from './gatewayYaml';

/** Respuesta falsa del servidor para fetch. */
function fakeFetch(status: number, body: unknown) {
  const fn = vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));
  vi.stubGlobal('fetch', fn);
  return fn;
}
afterEach(() => vi.unstubAllGlobals());

const row = (r: Partial<ActivityRow>): ActivityRow => ({
  id: 1, created_at: '2026-12-23T12:00:00Z', device_code: 'IMP-01', direction: 'in', kind: 'scan', message_id: null, status: 'ok', detail: {}, ...r,
});

describe('llamadas al servidor de equipos', () => {
  it('registrar manda los campos de device.register y lee { id, code, token }', async () => {
    const fetchFn = fakeFetch(200, { status: 'done', result: { id: 'u1', code: 'IMP-01', token: 'aad_x', note: 'guárdalo' } });
    const r = await devices.register({ warehouseCode: 'WH1', code: 'IMP-01', name: 'Impresora', kind: 'printer', protocol: 'tcp', config: { host: '10.0.0.5', port: 9100 } });
    expect(r.status === 'done' && r.result.token).toBe('aad_x');
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/commands/device.register');
    expect(JSON.parse(String(init.body)).input).toEqual({ warehouseCode: 'WH1', code: 'IMP-01', name: 'Impresora', kind: 'printer', protocol: 'tcp', config: { host: '10.0.0.5', port: 9100 } });
  });

  it('probar usa la ruta que espera la respuesta del equipo', async () => {
    const fetchFn = fakeFetch(200, { commandId: 'c1', status: 'queued', ok: false, reason: null, latencyMs: null, message: 'El equipo no ha recogido la prueba: revisa que el gateway esté encendido y tenga el token correcto.' });
    const r = await devices.test('IMP 01');
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/device-tools/test/IMP%2001?wait=10');
    expect(init.method).toBe('POST');
    expect(r).toMatchObject({ ok: false, status: 'queued', latencyMs: null });
    expect(r.message).toMatch(/gateway/);
  });

  it('si la prueba queda pendiente de aprobación (202) lo dice', async () => {
    fakeFetch(202, { status: 'pending_approval', approvalId: 'a1' });
    expect(await devices.test('IMP-01')).toMatchObject({ ok: false, status: 'pending_approval' });
  });

  it('la actividad llega como lista con direction y se separa en eventos y órdenes', async () => {
    fakeFetch(200, { result: [
      row({ id: 4, direction: 'in', kind: 'ack', status: 'acked', detail: { type: 'test', ok: true } }),
      row({ id: 3, direction: 'out', kind: 'test', status: 'sent' }),
      row({ id: 2, direction: 'in', kind: 'weight', detail: { event: { type: 'weight', grams: 1250, stable: true }, result: {} } }),
    ] });
    const a = await devices.activity('BASC-01');
    expect(a.events.map((e) => e.id)).toEqual([2]);
    expect(a.commands.map((c) => c.id)).toEqual([4, 3]);
    expect(eventData(a.events[0]!)).toMatchObject({ grams: 1250 });
    expect(eventData(a.commands[0]!)).toEqual({});
    expect(splitActivity([]).events).toEqual([]);
  });

  it('explica lo que contesta la impresora por el gateway y lo que dice el servidor sin gateway', () => {
    expect(whatToCheck('tcp', 'La impresora está sin etiquetas.').join(' ')).toMatch(/etiquetas y cinta/);
    expect(whatToCheck('tcp', 'El equipo no ha recogido la prueba: revisa que el gateway esté encendido y tenga el token correcto.').join(' ')).toMatch(/gateway/);
  });

  it('un equipo archivado se reconoce por archived_at (el servidor no tiene estado "archived")', () => {
    expect(deviceState({ status: 'active', archived_at: '2026-12-01T00:00:00Z', protocol: 'tcp', last_seen_at: null })).toBe('archivado');
    expect(deviceState({ status: 'disabled', archived_at: null, protocol: 'tcp', last_seen_at: null })).toBe('sin_señal');
  });
});

describe('configuración del gateway que muestra el asistente', () => {
  it('nombre de la variable del token válido para el gateway', () => {
    expect(tokenEnvName('IMP-01')).toBe('ALMACEN_TOKEN_IMP_01');
    expect(tokenEnvName('basc.recibo-1')).toBe('ALMACEN_TOKEN_BASC_RECIBO_1');
    expect(tokenEnvName('--')).toBe('ALMACEN_TOKEN_EQUIPO');
    expect(tokenEnvName('IMP-01')).toMatch(/^[A-Za-z_][A-Za-z0-9_]*$/);
  });

  it('impresora de red → zpl-tcp con token_env y sin token en el archivo', () => {
    const s = gatewaySnippet({ origin: 'https://wms.ejemplo.mx', code: 'IMP-01', name: 'Impresora "andén"', kind: 'printer', protocol: 'tcp', config: { host: '192.168.1.50', port: 9100 } })!;
    expect(s.adapter).toBe('zpl-tcp');
    expect(s.tokenEnv).toBe('ALMACEN_TOKEN_IMP_01');
    expect(s.yaml).toContain('url: "https://wms.ejemplo.mx"');
    expect(s.yaml).toContain('codigo: "IMP-01"');
    expect(s.yaml).toContain('token_env: ALMACEN_TOKEN_IMP_01');
    expect(s.yaml).toContain('nombre: "Impresora \\"andén\\""');
    expect(s.yaml).toMatch(/puerto: 9100/);
    expect(s.yaml).not.toMatch(/^\s*token:/m);
    expect(s.toComplete).toBeNull();
  });

  it('http a otra computadora deja comentado el permiso, no lo activa solo', () => {
    const s = gatewaySnippet({ origin: 'http://10.0.0.2:3000', code: 'IMP-01', name: 'x', kind: 'printer', protocol: 'tcp', config: { host: 'a', port: 9100 } })!;
    expect(s.yaml).toContain('# permitir_http_sin_cifrar: true');
  });

  it('elige el adaptador según tipo y conexión, o ninguno si no hay', () => {
    expect(gatewayAdapter('scale', 'serial', { serialPort: 'COM3', baudRate: 9600 })?.adapter).toBe('scale-serial');
    expect(gatewayAdapter('scanner', 'serial', { serialPort: '/dev/ttyACM0' })?.adapter).toBe('scanner-serial');
    expect(gatewayAdapter('rfid_reader', 'tcp', { host: 'a', port: 1 })?.adapter).toBe('rfid-tcp');
    expect(gatewayAdapter('voice', 'tcp', { host: 'a', port: 1 })?.adapter).toBe('voice-tcp');
    expect(gatewayAdapter('light_module', 'tcp', { host: 'a', port: 1 })?.adapter).toBe('light-modules');
    expect(gatewayAdapter('sorter', 'modbus_tcp', { host: 'a', port: 502 })?.toComplete).toMatch(/registros/);
    expect(gatewayAdapter('robot_fleet', 'vda5050', { broker: 'mqtt://a' })?.toComplete).toMatch(/robots/);
    expect(gatewayAdapter('other', 'tcp', {})).toBeNull();
    expect(gatewayAdapter('scanner', 'keyboard_wedge', {})).toBeNull();
  });
});
