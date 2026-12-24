// Lo que el asistente "Conectar un equipo" de la web muestra para copiar
// (apps/web/src/lib/gatewayYaml.ts) tiene que funcionar tal cual en el
// gateway: aquí se pasa por la misma validación que usa el gateway al arrancar.
import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import { resolveToken, validateConfig } from '../src/config.js';
import { gatewaySnippet, type GatewaySnippetInput } from '../../web/src/lib/gatewayYaml.js';

const base = { origin: 'https://wms.ejemplo.mx', name: 'Equipo de prueba' };
const casos: (Omit<GatewaySnippetInput, 'origin' | 'name'> & { adaptador: string })[] = [
  { code: 'IMP-01', kind: 'printer', protocol: 'tcp', config: { host: '192.168.1.50', port: 9100 }, adaptador: 'zpl-tcp' },
  { code: 'ESC-01', kind: 'scanner', protocol: 'tcp', config: { host: '192.168.1.60', port: 51236 }, adaptador: 'scanner-tcp' },
  { code: 'ESC-02', kind: 'scanner', protocol: 'serial', config: { serialPort: '/dev/ttyACM0', baudRate: 9600 }, adaptador: 'scanner-serial' },
  { code: 'BASC-01', kind: 'scale', protocol: 'serial', config: { serialPort: 'COM3', baudRate: 19200 }, adaptador: 'scale-serial' },
  { code: 'BASC-02', kind: 'scale', protocol: 'tcp', config: { host: '192.168.1.80', port: 4001 }, adaptador: 'scale-serial' },
  { code: 'RFID-01', kind: 'rfid_reader', protocol: 'tcp', config: { host: '192.168.1.70', port: 14150 }, adaptador: 'rfid-tcp' },
  { code: 'BANDA-1', kind: 'conveyor', protocol: 'mqtt', config: { broker: 'mqtt://192.168.1.10:1883', topic: 'planta/banda1/lectura' }, adaptador: 'mqtt-generic' },
  { code: 'LUZ-01', kind: 'light_module', protocol: 'tcp', config: { host: '192.168.1.90', port: 4001 }, adaptador: 'light-modules' },
  { code: 'VOZ-01', kind: 'voice', protocol: 'tcp', config: { host: '192.168.1.95', port: 5000 }, adaptador: 'voice-tcp' },
  { code: 'SORT-01', kind: 'sorter', protocol: 'modbus_tcp', config: { host: '192.168.1.20', port: 502 }, adaptador: 'modbus-plc' },
  { code: 'SORT-02', kind: 'sorter', protocol: 'opcua', config: { url: 'opc.tcp://192.168.1.21:4840' }, adaptador: 'opcua-plc' },
  { code: 'ROBOT-01', kind: 'robot_fleet', protocol: 'vda5050', config: { broker: 'mqtt://192.168.1.30:1883' }, adaptador: 'vda5050' },
  // Un código que YAML leería como número si no fuera entre comillas.
  { code: '123', kind: 'printer', protocol: 'tcp', config: { host: '10.0.0.5', port: 9100 }, adaptador: 'zpl-tcp' },
];

describe('configuración que muestra el asistente', () => {
  for (const c of casos) {
    it(`${c.kind} por ${c.protocol} → ${c.adaptador}: el gateway la acepta tal cual`, () => {
      const s = gatewaySnippet({ ...base, ...c });
      expect(s).not.toBeNull();
      const cfg = validateConfig(parseYaml(s!.yaml), '/tmp');
      const d = cfg.equipos[0]!;
      expect(cfg.servidor.url).toBe('https://wms.ejemplo.mx');
      expect(d.codigo).toBe(c.code);
      expect(d.adaptador).toBe(c.adaptador);
      expect(d.token_env).toBe(s!.tokenEnv);
      // El token se lee de la variable que dice el asistente.
      expect(resolveToken(d, { [s!.tokenEnv]: 'aad_prueba' })).toEqual({ token: 'aad_prueba' });
    });
  }

  it('las opciones llegan con los nombres que usa cada adaptador', () => {
    const imp = validateConfig(parseYaml(gatewaySnippet({ ...base, ...casos[0]! })!.yaml), '/tmp').equipos[0]!;
    expect(imp.opciones).toMatchObject({ host: '192.168.1.50', puerto: 9100 });
    const basc = validateConfig(parseYaml(gatewaySnippet({ ...base, ...casos[3]! })!.yaml), '/tmp').equipos[0]!;
    expect(basc.opciones).toMatchObject({ ruta: 'COM3', baudios: 19200 });
    const banda = validateConfig(parseYaml(gatewaySnippet({ ...base, ...casos[6]! })!.yaml), '/tmp').equipos[0]!;
    expect(banda.opciones).toMatchObject({ url: 'mqtt://192.168.1.10:1883', escuchar: [{ tema: 'planta/banda1/lectura', tipo: 'scan', formato: 'texto' }] });
  });

  it('con http:// a otra computadora el --check avisa hasta que se permita a propósito', () => {
    const s = gatewaySnippet({ ...base, ...casos[0]!, origin: 'http://10.0.0.2:3000' })!;
    expect(() => validateConfig(parseYaml(s.yaml), '/tmp')).toThrow(/permitir_http_sin_cifrar/);
    const permitido = s.yaml.replace('# permitir_http_sin_cifrar: true', 'permitir_http_sin_cifrar: true');
    expect(validateConfig(parseYaml(permitido), '/tmp').servidor.permitir_http_sin_cifrar).toBe(true);
  });
});
