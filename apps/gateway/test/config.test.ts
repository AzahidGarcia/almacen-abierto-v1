// Configuración: lo que está bien carga, lo que está mal se explica en español.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig, resolveToken, validateConfig } from '../src/config.js';
import { tempDir } from './helpers.js';

const ok = { servidor: { url: 'https://wms.ejemplo.mx' }, equipos: [{ codigo: 'IMP-01', token_env: 'TOK_IMP', adaptador: 'zpl-tcp', opciones: { host: '10.0.0.5' } }] };
const problems = (raw: unknown) => { try { validateConfig(raw); return []; } catch (e) { return (e as ConfigError).problems; } };

describe('configuración del gateway', () => {
  it('carga YAML con valores por defecto del adaptador', () => {
    const dir = tempDir();
    const file = path.join(dir, 'gw.yaml');
    writeFileSync(file, `servidor:\n  url: https://wms.ejemplo.mx\nequipos:\n  - codigo: IMP-01\n    token_env: TOK_IMP\n    adaptador: zpl-tcp\n    opciones:\n      host: 10.0.0.5\n`);
    const cfg = loadConfig(file);
    expect(cfg.equipos[0]!.opciones).toMatchObject({ host: '10.0.0.5', puerto: 9100 });
    expect(cfg.cola.carpeta).toBe(path.join(dir, 'cola-equipos'));
  });

  it('también acepta JSON', () => {
    const file = path.join(tempDir(), 'gw.json');
    writeFileSync(file, JSON.stringify(ok));
    expect(loadConfig(file).equipos).toHaveLength(1);
  });

  it('rechaza un token escrito en el archivo', () => {
    const p = problems({ ...ok, equipos: [{ ...ok.equipos[0], token: 'secreto' }] });
    expect(p.join()).toMatch(/no escribas el token/);
  });

  it('explica adaptador inexistente, opción mala y código repetido', () => {
    const p = problems({ servidor: ok.servidor, equipos: [
      { codigo: 'A', token_env: 'T', adaptador: 'no-existe' },
      { codigo: 'B', token_env: 'T', adaptador: 'zpl-tcp', opciones: { puerto: 9100 } },
      { codigo: 'B', token_env: 'T', adaptador: 'scale-serial', opciones: { ruta: '/dev/ttyUSB0', formato: 'regex' } },
    ] });
    expect(p.find((x) => x.startsWith('equipos[0].adaptador'))).toMatch(/no existe. Disponibles: zpl-tcp/);
    expect(p.find((x) => x.startsWith('equipos[1].opciones.host'))).toBeTruthy();
    expect(p.find((x) => x.startsWith('equipos[2].codigo'))).toMatch(/repetido/);
    expect(p.find((x) => x.startsWith('equipos[2].opciones.expresion'))).toMatch(/expresion/);
  });

  it('pide https salvo en esta computadora o con permiso explícito', () => {
    expect(problems({ ...ok, servidor: { url: 'http://10.0.0.2:3000' } }).join()).toMatch(/https/);
    expect(problems({ ...ok, servidor: { url: 'http://127.0.0.1:3000' } })).toEqual([]);
    expect(problems({ ...ok, servidor: { url: 'http://10.0.0.2:3000', permitir_http_sin_cifrar: true } })).toEqual([]);
  });

  it('mensajes de zod en español', () => {
    expect(problems({ equipos: [] }).join()).toMatch(/servidor/);
    expect(problems({ ...ok, equipos: [] }).join()).toMatch(/agrega al menos un equipo/);
  });

  it('dice qué variable de entorno falta', () => {
    const cfg = validateConfig(ok);
    expect(resolveToken(cfg.equipos[0]!, {})).toEqual({ error: expect.stringMatching(/Falta la variable de entorno TOK_IMP/) });
    expect(resolveToken(cfg.equipos[0]!, { TOK_IMP: ' abc ' })).toEqual({ token: 'abc' });
  });

  it('el ejemplo de la documentación es válido', () => {
    const cfg = loadConfig(path.join(import.meta.dirname, '../examples/gateway.ejemplo.yaml'));
    expect(cfg.equipos.length).toBeGreaterThanOrEqual(7);
  });
});
