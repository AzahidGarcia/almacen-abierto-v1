// Idiomas en la terminal de texto: selector, doble ancho y encabezado Accept-Language.
import { describe, expect, it } from 'vitest';
import { ClienteApi } from '../src/api.js';
import { leerConfig } from '../src/config.js';
import { Pantalla, TerminalVirtual, acomodar, anchoDe, aTexto, partir, recortar, type Vista } from '../src/pantalla.js';
import { SesionRf } from '../src/sesion.js';
import { TECLAS_DE_FABRICA, mapaDeTeclas } from '../src/teclas.js';

const vista = (over: Partial<Vista> = {}): Vista => ({ titulo: '入庫', tituloDerecha: '1/4', lineas: ['入荷ロケーションをスキャンしてください。'], entrada: { valor: '' }, pie: 'F1 ヘルプ F3 戻る', ...over });

describe('doble ancho (chino y japonés)', () => {
  it('mide, corta y parte en columnas, no en letras', () => {
    expect(anchoDe('入庫 A1')).toBe(7);
    expect(recortar('入庫登録', 5)).toBe('入庫'); // la tercera letra no cabe completa
    for (const r of partir('入荷ロケーションをスキャンしてください。', 20)) expect(anchoDe(r)).toBeLessThanOrEqual(20);
    expect(partir('あいうえお。', 10)).toEqual(['あいうえ', 'お。']); // el punto no empieza renglón
  });

  for (const [ancho, alto] of [[20, 16], [16, 8], [40, 8]] as const) {
    it(`${ancho}x${alto}: cada renglón ocupa justo el ancho de la pantalla`, () => {
      const c = acomodar(vista({ mensaje: { tipo: 'error', texto: 'ロケーションA-99は倉庫WH1に存在しません。' } }), ancho, alto, true);
      c.renglones.slice(0, -1).forEach((r) => expect(anchoDe(r)).toBe(ancho));
      expect(anchoDe(c.renglones[alto - 1]!)).toBe(ancho - 1);
      expect(c.renglones[0]!.endsWith('1/4')).toBe(true);
    });
  }

  it('redibujar solo lo que cambió deja lo mismo que pintar todo', () => {
    const p = new Pantalla(20, 8, true);
    const t = new TerminalVirtual(20, 8);
    const pasos = [vista(), vista({ lineas: ['A入B庫C'] }), vista({ lineas: ['AB入庫C'], entrada: { valor: '庫1' } }), vista({ lineas: ['plain text'] }), vista({ lineas: ['数量を入力'] })];
    for (const v of pasos) {
      t.escribir(p.dibujar(v));
      const otra = new TerminalVirtual(20, 8);
      otra.escribir(new Pantalla(20, 8, true).dibujar(v));
      expect(t.texto()).toBe(otra.texto());
    }
  });

  it('alemán en una terminal solo ASCII se puede leer', () => {
    expect(aTexto('Größe prüfen')).toBe('Grosse prufen');
  });
});

describe('selector de idioma', () => {
  const nueva = (over = {}) => new SesionRf(new ClienteApi('http://127.0.0.1:9'), { teclas: TECLAS_DE_FABRICA, ...over });
  const teclear = async (s: SesionRf, texto: string) => {
    for (const ch of texto) await s.atender({ tipo: 'caracter', ch });
    await s.atender({ tipo: 'enter' });
  };

  it('F7 en la entrada muestra la lista y el número cambia el idioma', async () => {
    const s = nueva();
    expect(s.vista(20, 16).pie).toBe('F1 Ayuda F7 Idioma');
    await s.atender({ tipo: 'accion', accion: 'idioma' });
    const lista = s.vista(20, 16).lineas;
    expect(lista[0]).toBe('1 Español (México)');
    expect(lista).toContain('6 Nihongo (ja)'); // la pistola todavía está en ASCII
    expect(s.unicode).toBe(false);
    await teclear(s, '6');
    expect(s.modo).toBe('usuario');
    expect(s.idioma).toBe('ja');
    expect(s.unicode).toBe(true); // japonés obliga a UTF-8
    expect(nueva().idioma).toBe('es-MX'); // otra pistola no cambia
  });

  it('a media captura no se puede cambiar', async () => {
    const s = nueva();
    await teclear(s, 'op1');
    await s.atender({ tipo: 'accion', accion: 'idioma' });
    expect(s.modo).toBe('clave');
  });

  it('empieza con TERMINAL_IDIOMA y recuerda el de cada persona', async () => {
    expect(leerConfig({ TERMINAL_IDIOMA: 'pt-br' }).idioma).toBe('pt-BR');
    expect(leerConfig({}).idioma).toBe('es-MX');
    expect(() => leerConfig({ TERMINAL_IDIOMA: 'xx' })).toThrow(/TERMINAL_IDIOMA/);
    const res = (o: unknown) => new Response(JSON.stringify(o), { status: 200 });
    const vistos: string[] = [];
    const hacerFetch = (async (url: string, init: RequestInit) => {
      vistos.push((init.headers as Record<string, string>)['accept-language']!);
      if (url.endsWith('/api/auth/login')) return res({ token: 't', mustChangePassword: false });
      if (url.endsWith('/api/meta')) return res({ commands: [], queries: [] });
      if (url.endsWith('view.me')) return res({ result: { permissions: ['*'] } });
      if (url.endsWith('view.warehouses')) return res({ result: [{ code: 'A', name: 'A' }, { code: 'B', name: 'B' }] });
      return res({ result: [] });
    }) as unknown as typeof fetch;
    const guardados = new Map([['ana', 'de' as const]]);
    const s = new SesionRf(new ClienteApi('http://x', undefined, hacerFetch), {
      teclas: TECLAS_DE_FABRICA, idioma: 'en', idiomaDe: { leer: (u) => guardados.get(u), guardar: () => undefined },
    });
    await teclear(s, 'ana');
    await teclear(s, 'clave');
    expect(s.idioma).toBe('de');
    expect(vistos[0]).toBe('en');
    expect(vistos.at(-1)).toBe('de');
  });

  // Servidor de mentiras: guarda lo que llega a me.set_language y regresa el idioma de la cuenta en view.me.
  const servidor = (cuenta: { usuario: string | null; plataforma: string | null; bloqueado: boolean }) => {
    const res = (o: unknown) => new Response(JSON.stringify(o), { status: 200 });
    const guardados: unknown[] = [];
    const hacerFetch = (async (url: string, init: RequestInit) => {
      if (url.endsWith('/api/auth/login')) return res({ token: 't', mustChangePassword: false });
      if (url.endsWith('/api/meta')) return res({ commands: [], queries: [] });
      if (url.endsWith('view.me')) return res({ result: { permissions: ['*'], idioma: cuenta } });
      if (url.endsWith('view.warehouses')) return res({ result: [{ code: 'A', name: 'A' }, { code: 'B', name: 'B' }] });
      if (url.endsWith('me.set_language')) {
        const idioma = (JSON.parse(String(init.body)) as { input: { idioma: string } }).input.idioma;
        guardados.push(idioma);
        cuenta.usuario = idioma;
        return res({ status: 'done', result: { idioma } });
      }
      return res({ result: [] });
    }) as unknown as typeof fetch;
    return { hacerFetch, guardados };
  };

  it('al entrar toma el idioma de la cuenta, luego el de la plataforma (no el de quien usó antes la pistola)', async () => {
    const conCuenta = servidor({ usuario: 'ja', plataforma: 'de', bloqueado: false });
    const s = new SesionRf(new ClienteApi('http://x', undefined, conCuenta.hacerFetch), { teclas: TECLAS_DE_FABRICA, idioma: 'en' });
    await teclear(s, 'ana');
    await teclear(s, 'clave');
    expect(s.idioma).toBe('ja');
    const sinPropio = servidor({ usuario: null, plataforma: 'de', bloqueado: false });
    const s2 = new SesionRf(new ClienteApi('http://x', undefined, sinPropio.hacerFetch), { teclas: TECLAS_DE_FABRICA, idioma: 'en' });
    await teclear(s2, 'beto');
    await teclear(s2, 'clave');
    expect(s2.idioma).toBe('de');
    const nada = servidor({ usuario: null, plataforma: null, bloqueado: false });
    const s3 = new SesionRf(new ClienteApi('http://x', undefined, nada.hacerFetch), { teclas: TECLAS_DE_FABRICA, idioma: 'en' });
    await teclear(s3, 'caro');
    await teclear(s3, 'clave');
    expect(s3.idioma).toBe('en'); // TERMINAL_IDIOMA
  });

  it('lo que elige con F7 antes de entrar y después de entrar se guarda en su cuenta', async () => {
    const srv = servidor({ usuario: 'de', plataforma: null, bloqueado: false });
    const s = new SesionRf(new ClienteApi('http://x', undefined, srv.hacerFetch), { teclas: TECLAS_DE_FABRICA });
    await s.atender({ tipo: 'accion', accion: 'idioma' });
    await teclear(s, '3'); // English
    await teclear(s, 'ana');
    await teclear(s, 'clave');
    expect(s.idioma).toBe('en');
    expect(srv.guardados).toEqual(['en']);
    // Ya adentro (lista de almacenes): F7 cambia y guarda.
    await s.atender({ tipo: 'accion', accion: 'idioma' });
    await teclear(s, '7'); // Português (Brasil)
    expect(s.idioma).toBe('pt-BR');
    expect(srv.guardados).toEqual(['en', 'pt-BR']);
  });

  it('si administración fijó su idioma, se aplica al entrar y F7 solo avisa', async () => {
    const srv = servidor({ usuario: 'de', plataforma: 'en', bloqueado: true });
    const s = new SesionRf(new ClienteApi('http://x', undefined, srv.hacerFetch), { teclas: TECLAS_DE_FABRICA });
    await s.atender({ tipo: 'accion', accion: 'idioma' });
    await teclear(s, '3'); // eligió English en la entrada, pero administración lo fijó
    await teclear(s, 'ana');
    await teclear(s, 'clave');
    expect(s.idioma).toBe('de');
    expect(srv.guardados).toEqual([]);
    await s.atender({ tipo: 'accion', accion: 'idioma' });
    expect(s.modo).toBe('almacen');
    expect(s.vista(40, 8).mensaje?.texto).toBeTruthy();
  });

  it('una instalación que ya usaba F7 para otra cosa sigue arrancando', () => {
    const k = mapaDeTeclas('ayuda=F7');
    expect(k.ayuda).toEqual(['F7']);
    expect(k.idioma).toEqual(['Ctrl-G']);
    expect(() => mapaDeTeclas('ayuda=F7;idioma=F7')).toThrow(/F7/);
  });
});
