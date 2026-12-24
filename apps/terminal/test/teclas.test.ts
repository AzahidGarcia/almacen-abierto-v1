// Teclado: teclas de función de VT100, VT220 y consola Linux, Ctrl, Enter del escáner y TERMINAL_TECLAS.
import { describe, expect, it } from 'vitest';
import { LectorTeclas, TECLAS_DE_FABRICA, accionDe, mapaDeTeclas } from '../src/teclas.js';
import { leerConfig } from '../src/config.js';

const nombres = (ts: ReturnType<LectorTeclas['leer']>) => ts.map((t) => (t.tipo === 'caracter' ? t.ch : t.tipo === 'especial' ? t.nombre : t.tipo));

describe('lector de teclas', () => {
  it('escáner: código y Enter (CR, LF, CRLF o CR NUL cuentan como un solo Enter)', () => {
    const l = new LectorTeclas();
    expect(nombres(l.leer('A-01\r\n'))).toEqual(['A', '-', '0', '1', 'enter']);
    expect(nombres(l.leer('B\r\0'))).toEqual(['B', 'enter']);
    expect(nombres(l.leer('C\n'))).toEqual(['C', 'enter']);
    expect(nombres(l.leer('\r'))).toEqual(['enter']);
    expect(nombres(l.leer('\n'))).toEqual([]); // el LF que sigue al CR del paquete anterior
  });

  it('teclas de función en tres dialectos y secuencias partidas en dos paquetes', () => {
    const l = new LectorTeclas();
    expect(nombres(l.leer('\x1bOP\x1b[13~\x1b[[D\x1b[20~'))).toEqual(['F1', 'F3', 'F4', 'F9']);
    expect(nombres(l.leer('\x1b['))).toEqual([]);
    expect(l.esperando).toBe(true);
    expect(nombres(l.leer('14~'))).toEqual(['F4']);
    expect(nombres(l.leer('\x18\x7f\x08'))).toEqual(['Ctrl-X', 'borrar', 'borrar']);
  });

  it('el GS de una etiqueta GS1-128 queda dentro del código', () => {
    expect(nombres(new LectorTeclas().leer('0107501234567890\x1d10L1\r'))).toContain('\x1d');
  });
});

describe('mapa de teclas', () => {
  it('de fábrica: F1 ayuda, F3 atrás, F4 salir, Ctrl-X cancelar', () => {
    expect(accionDe(TECLAS_DE_FABRICA, 'F1')).toBe('ayuda');
    expect(accionDe(TECLAS_DE_FABRICA, 'F3')).toBe('atras');
    expect(accionDe(TECLAS_DE_FABRICA, 'F4')).toBe('salir');
    expect(accionDe(TECLAS_DE_FABRICA, 'Ctrl-X')).toBe('cancelar');
  });

  it('TERMINAL_TECLAS cambia teclas y rechaza lo que rompería la pistola', () => {
    const m = mapaDeTeclas('salir=F10,ctrl+q2;ayuda=F12'.replace('ctrl+q2', 'Ctrl-W'));
    expect(m.salir).toEqual(['F10', 'Ctrl-W']);
    expect(m.ayuda).toEqual(['F12']);
    expect(m.atras).toEqual(TECLAS_DE_FABRICA.atras);
    expect(() => mapaDeTeclas('volar=F1')).toThrow(/no es una acción/);
    expect(() => mapaDeTeclas('salir=Ctrl-M')).toThrow(/la usa la terminal/);
    expect(() => mapaDeTeclas('salir=Ctrl-S')).toThrow(/la usa la terminal/);
    expect(() => mapaDeTeclas('ayuda=F3')).toThrow(/está en/);
    expect(() => mapaDeTeclas('salir=')).toThrow(/al menos una tecla/);
  });
});

describe('configuración', () => {
  it('telnet está APAGADO por defecto y solo se enciende con TERMINAL_TELNET=true', () => {
    expect(leerConfig({}).telnet).toBe(false);
    expect(leerConfig({ TERMINAL_TELNET: '' }).telnet).toBe(false);
    expect(leerConfig({ TERMINAL_TELNET: 'false' }).telnet).toBe(false);
    expect(leerConfig({ TERMINAL_TELNET: 'true' }).telnet).toBe(true);
  });

  it('valores por defecto: SSH en 2222, solo ASCII, con pitido, 10 minutos de inactividad', () => {
    const c = leerConfig({});
    expect(c).toMatchObject({ sshPuerto: 2222, acentos: false, sonido: true, inactividadMs: 600_000, perfil: 'auto', sshClave: null, sshLlave: null });
    expect(() => leerConfig({ TERMINAL_PERFIL: '10x2' })).toThrow(/no existe/);
  });
});
