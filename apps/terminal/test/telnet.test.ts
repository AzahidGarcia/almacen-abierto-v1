// Telnet: APAGADO por defecto (texto claro). Encendido a propósito, funciona
// con una pistola vieja de 16x8 que manda su tamaño por NAWS.
import net from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { leerConfig } from '../src/config.js';
import { TerminalVirtual } from '../src/pantalla.js';
import { RegistroSesiones } from '../src/registro.js';
import { LectorTelnet, iniciarTelnet } from '../src/servidor-telnet.js';
import { AVISO_TELNET } from '../src/servidor.js';
import { CLAVE, levantar, operador, type Banco } from './ayuda.js';

describe('telnet apagado por defecto', () => {
  it('sin TERMINAL_TELNET no se abre el puerto', async () => {
    const cfg = leerConfig({});
    expect(cfg.telnet).toBe(false);
    await expect(iniciarTelnet(cfg, new RegistroSesiones(0))).rejects.toThrow(/apagado/);
  });

  it('el lector de telnet quita los comandos del protocolo y lee el tamaño (NAWS)', () => {
    const tamanos: number[][] = [];
    const l = new LectorTelnet((a, h) => tamanos.push([a, h]));
    const datos = l.leer(Buffer.from([255, 253, 1, 65, 255, 250, 31, 0, 16, 0, 8, 255, 240, 66, 255, 255, 13, 0]));
    expect([...datos]).toEqual([65, 66, 255, 13, 0]);
    expect(tamanos).toEqual([[16, 8]]);
  });
});

describe('telnet encendido (solo red aislada)', () => {
  let b: Banco;
  beforeAll(async () => {
    b = await levantar({ telnet: true });
    await operador(b.env, 'op_telnet');
  }, 120_000);
  afterAll(async () => b?.cerrar());

  it('avisa al arrancar y una pistola de 16x8 entra y ve el menú', async () => {
    expect(b.term.telnet).not.toBeNull();
    expect(b.logs).toContain(`[terminal] ${AVISO_TELNET}`);
    const t = new TerminalVirtual(16, 8);
    const s = net.connect(b.term.telnet!.puerto, '127.0.0.1');
    let inicio = true;
    s.on('data', (d: Buffer) => {
      // Los primeros bytes son las peticiones del servidor (WILL ECHO, WILL SGA, DO NAWS).
      let datos = d;
      if (inicio && d[0] === 255) {
        datos = d.subarray(9);
        inicio = false;
      }
      t.escribir(datos.toString('utf8'));
    });
    await new Promise((r) => s.once('connect', r));
    s.write(Buffer.from([255, 251, 31, 255, 250, 31, 0, 16, 0, 8, 255, 240]));
    const esperar = async (re: RegExp) => {
      const fin = Date.now() + 8000;
      while (!re.test(t.texto().replace(/ *\n */g, ' '))) {
        if (Date.now() > fin) throw new Error(`Telnet no mostró ${re}:\n${t.texto()}`);
        await new Promise((r) => setTimeout(r, 20));
      }
    };
    await esperar(/Usuario:/);
    s.write('op_telnet\r\0');
    await esperar(/Contrasena:/);
    s.write(`${CLAVE}\r\n`);
    await esperar(/PISO WH1/);
    expect(t.texto().split('\n').every((r) => r.length <= 16)).toBe(true);
    expect(t.texto()).toMatch(/1 Recibir/);
    s.end();
  });
});
