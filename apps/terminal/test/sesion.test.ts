// Sesión sin servidor: lo que no necesita la API (ayuda por páginas, Atrás en la entrada).
import { describe, expect, it } from 'vitest';
import { ClienteApi } from '../src/api.js';
import { SesionRf } from '../src/sesion.js';
import { TECLAS_DE_FABRICA } from '../src/teclas.js';

const nueva = () => new SesionRf(new ClienteApi('http://127.0.0.1:9'), { teclas: TECLAS_DE_FABRICA });

describe('sesión de terminal sin servidor', () => {
  it('la ayuda va por páginas en 16x8 y cualquier tecla avanza o regresa', async () => {
    const s = nueva();
    await s.atender({ tipo: 'accion', accion: 'ayuda' });
    const p1 = s.vista(16, 8);
    expect(p1.titulo).toBe('Ayuda');
    expect(p1.tituloDerecha).toBe('1/2');
    expect(p1.lineas[1]).toBe('F1/Ctrl-A Ayuda');
    await s.atender({ tipo: 'caracter', ch: 'x' });
    expect(s.vista(16, 8).tituloDerecha).toBe('2/2');
    await s.atender({ tipo: 'enter' });
    expect(s.modo).toBe('usuario');
    expect(s.entrada).toBe(''); // lo tecleado en la ayuda no se anotó
    // En 20x16 cabe en una sola página.
    await s.atender({ tipo: 'accion', accion: 'ayuda' });
    expect(s.vista(20, 16).tituloDerecha).toBe('');
  });

  it('la contraseña se guarda tal cual (con espacios) y no se muestra; sin servidor avisa', async () => {
    const s = nueva();
    for (const ch of 'op1') await s.atender({ tipo: 'caracter', ch });
    await s.atender({ tipo: 'enter' });
    expect(s.modo).toBe('clave');
    for (const ch of ' clave ') await s.atender({ tipo: 'caracter', ch });
    expect(s.vista(20, 16).entrada).toEqual({ valor: ' clave ', oculta: true });
    await s.atender({ tipo: 'enter' });
    expect(s.modo).toBe('usuario');
    expect(s.mensaje?.texto).toMatch(/Sin conexion/);
  });
});
