// Pantalla de texto: ASCII seguro, acomodo en pantallas chicas y redibujo mínimo.
import { describe, expect, it } from 'vitest';
import { Pantalla, TerminalVirtual, acomodar, aTexto, partir, tamanoPantalla, type Vista } from '../src/pantalla.js';

const vista = (over: Partial<Vista> = {}): Vista => ({
  titulo: 'Mover 1/4', lineas: ['Escanea la ubicación origen'], entrada: { valor: '' }, pie: 'F1 Ayuda F3 Atras', ...over,
});

describe('texto ASCII seguro', () => {
  it('quita acentos, ñ y símbolos; con acentos los deja', () => {
    expect(aTexto('Ubicación llena · año → ¿sí? 5°C')).toBe('Ubicacion llena - ano -> si? 5oC');
    expect(aTexto('Ubicación', true)).toBe('Ubicación');
    expect(aTexto('a\x1b[2Jb\x07')).toBe('a [2Jb '); // nada de secuencias de control desde los datos
    expect(aTexto('日本')).toBe('??');
  });

  it('parte por palabras y corta palabras más largas que la pantalla', () => {
    expect(partir('Escanea la ubicación destino', 16)).toEqual(['Escanea la', 'ubicación', 'destino']);
    expect(partir('0123456789012345678901', 10)).toEqual(['0123456789', '0123456789', '01']);
  });
});

describe('acomodo por perfil', () => {
  for (const [ancho, alto] of [[20, 16], [16, 8], [40, 8], [80, 24]] as const) {
    it(`${ancho}x${alto}: cada renglón cabe y la entrada va en el penúltimo`, () => {
      const c = acomodar(vista({
        lineas: ['Escanea la ubicación destino', '-> A-01-01-01', 'SKU-1 x12', 'De REC-01 a A-01-01-01', 'Más texto que no cabe en una pantalla chica'],
        mensaje: { tipo: 'error', texto: 'La ubicación A-99 no existe en el almacén WH1.' },
        entrada: { valor: 'A-01' },
      }), ancho, alto);
      expect(c.renglones).toHaveLength(alto);
      for (const r of c.renglones.slice(0, -1)) expect(r).toHaveLength(ancho);
      expect(c.renglones[alto - 1]).toHaveLength(ancho - 1); // la última columna del último renglón no se escribe
      expect(c.renglones[alto - 2]!.startsWith('> A-01')).toBe(true);
      expect(c.renglones[0]).toContain('MOVER');
      // El error siempre se ve (aunque sea cortado) y la instrucción también.
      expect(c.renglones.join('\n')).toContain('! La');
      expect(c.renglones[1]).toContain('Escanea');
      expect(c.cursor).toEqual({ renglon: alto - 2, columna: 6 });
    });
  }

  it('contraseña oculta y valores largos muestran el final', () => {
    expect(acomodar(vista({ entrada: { valor: 'secreta', oculta: true } }), 20, 8).renglones[6]).toBe('> *******'.padEnd(20));
    expect(acomodar(vista({ entrada: { valor: '(01)07501234567890(10)LOTE-1' } }), 16, 8).renglones[6]).toBe('> 890(10)LOTE-1 ');
  });

  it('tamaño: perfil fijo, lo que diga el cliente o 80x24', () => {
    expect(tamanoPantalla('16x8', { ancho: 132, alto: 50 })).toEqual({ ancho: 16, alto: 8 });
    expect(tamanoPantalla('auto', { ancho: 20, alto: 16 })).toEqual({ ancho: 20, alto: 16 });
    expect(tamanoPantalla('auto', {})).toEqual({ ancho: 80, alto: 24 });
    expect(tamanoPantalla('auto', { ancho: 5, alto: 2 })).toEqual({ ancho: 16, alto: 8 });
  });
});

describe('redibujo mínimo', () => {
  it('la primera vez pinta todo; después solo lo que cambió', () => {
    const p = new Pantalla(20, 16);
    const t = new TerminalVirtual(20, 16);
    const primero = p.dibujar(vista());
    t.escribir(primero);
    expect(primero.startsWith('\x1b[H\x1b[2J')).toBe(true);
    expect(t.texto()).toContain('MOVER 1/4');
    // Teclear una letra manda unos cuantos bytes, no la pantalla entera.
    const letra = p.dibujar(vista({ entrada: { valor: 'A' } }));
    t.escribir(letra);
    expect(letra.length).toBeLessThan(20);
    expect(t.texto().split('\n')[14]).toBe('> A');
    // Sin cambios no se manda nada.
    expect(p.dibujar(vista({ entrada: { valor: 'A' } }))).toBe('');
    // Lo que se ve es igual a pintar todo de nuevo.
    const otra = new TerminalVirtual(20, 16);
    otra.escribir(new Pantalla(20, 16).dibujar(vista({ entrada: { valor: 'A' } })));
    expect(t.texto()).toBe(otra.texto());
  });

  it('el render de una pantalla tarda menos de un milisegundo en promedio', () => {
    const p = new Pantalla(20, 16);
    const vistas = Array.from({ length: 2000 }, (_, i) => vista({ entrada: { valor: `A-01-${i}` }, mensaje: i % 3 ? null : { tipo: 'ok', texto: `Movidas ${i} pzas` } }));
    const t0 = performance.now();
    for (const v of vistas) p.dibujar(v);
    const promedio = (performance.now() - t0) / vistas.length;
    expect(promedio).toBeLessThan(1);
  });
});
