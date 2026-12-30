// Idioma de la web al entrar y salir (lib/i18n.ts): cuenta → plataforma → instalación,
// lo elegido en la pantalla de entrada se guarda en la cuenta y el bloqueo de administración.
// Corre sin navegador: se simulan document, cookie, localStorage y sessionStorage.
import { beforeAll, describe, expect, it } from 'vitest';

/** Un almacenamiento en memoria con la misma forma que localStorage. */
function almacen() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

let i18n: typeof import('./i18n');
const guardados: string[] = [];

beforeAll(async () => {
  // La instalación se construyó con VITE_IDIOMA=en (viene en <html lang>).
  const g = globalThis as Record<string, unknown>;
  g.document = { cookie: '', documentElement: { lang: 'en' } };
  g.localStorage = almacen();
  g.sessionStorage = almacen();
  i18n = await import('./i18n');
  i18n.registrarGuardadoDeIdioma(async (idioma) => void guardados.push(idioma));
  await i18n.prepararIdioma();
});

describe('idioma de la cuenta en la web', () => {
  it('antes de entrar usa el de la instalación', () => {
    expect(i18n.locale()).toBe('en');
  });

  it('al entrar: cuenta, luego plataforma, luego instalación', async () => {
    await i18n.aplicarIdiomaDeCuenta({ usuario: 'ja', plataforma: 'de', bloqueado: false });
    expect(i18n.locale()).toBe('ja');
    await i18n.aplicarIdiomaDeCuenta({ usuario: null, plataforma: 'de', bloqueado: false });
    expect(i18n.locale()).toBe('de');
    await i18n.aplicarIdiomaDeCuenta({ usuario: null, plataforma: null, bloqueado: false });
    expect(i18n.locale()).toBe('en');
  });

  it('ya adentro, el selector guarda en la cuenta; al salir vuelve lo elegido en este navegador', async () => {
    await i18n.setLang('pt-BR');
    expect(guardados.at(-1)).toBe('pt-BR');
    expect(i18n.locale()).toBe('pt-BR');
    await i18n.aplicarIdiomaDeCuenta(null);
    expect(i18n.locale()).toBe('pt-BR'); // la cookie del navegador
  });

  it('lo que se elige en la pantalla de entrada se guarda en la cuenta al entrar', async () => {
    guardados.length = 0;
    await i18n.setLang('de'); // sin cuenta: no guarda todavía
    expect(guardados).toEqual([]);
    await i18n.aplicarIdiomaDeCuenta({ usuario: 'ja', plataforma: null, bloqueado: false });
    expect(guardados).toEqual(['de']);
    expect(i18n.locale()).toBe('de');
    // La siguiente vez que entra (otra persona en el mismo equipo) ya no se guarda.
    await i18n.aplicarIdiomaDeCuenta(null);
    await i18n.aplicarIdiomaDeCuenta({ usuario: 'zh-CN', plataforma: null, bloqueado: false });
    expect(guardados).toEqual(['de']);
    expect(i18n.locale()).toBe('zh-CN');
  });

  it('si administración lo fijó, se aplica y el selector no lo cambia', async () => {
    guardados.length = 0;
    await i18n.aplicarIdiomaDeCuenta(null);
    await i18n.setLang('en'); // elegido en la entrada
    await i18n.aplicarIdiomaDeCuenta({ usuario: 'ja', plataforma: 'de', bloqueado: true });
    expect(i18n.locale()).toBe('ja');
    expect(i18n.idiomaBloqueado()).toBe(true);
    await i18n.setLang('de');
    expect(i18n.locale()).toBe('ja');
    expect(guardados).toEqual([]);
  });
});
