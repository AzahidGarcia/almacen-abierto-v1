// Lo que se lee en una celda cambia con el idioma; el dato original no.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLang } from './i18n';
import { VALORES, nombreValor, textoBuscable, textoCelda } from './palabras';

// setLang escribe la cookie, localStorage y <html lang>; aquí no hay navegador.
vi.stubGlobal('document', { cookie: '', documentElement: { lang: '' } });
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
afterEach(() => setLang('es-MX'));

describe('valores de las tablas', () => {
  it('en español se ven igual que siempre', () => {
    for (const v of VALORES) expect(nombreValor(v)).toBe(v);
    expect(textoCelda('is_sscc', false)).toBe('false');
    expect(textoCelda('kind', null)).toBe('');
    expect(textoCelda('qty', 3)).toBe('3');
  });

  it('en otro idioma se traduce la lista del sistema, no lo que escribió la gente', async () => {
    await setLang('pseudo');
    expect(textoCelda('kind', 'pick')).toMatch(/^\[/);
    expect(textoCelda('is_sscc', true)).toMatch(/^\[/);
    expect(textoCelda('sku', 'pick')).toBe('pick'); // un artículo puede llamarse así
    expect(textoCelda('kind', 'algo_propio')).toBe('algo_propio');
  });

  it('el filtro encuentra el dato original y lo que se ve en pantalla', async () => {
    await setLang('pseudo');
    expect(textoBuscable('kind', 'pick')).toContain('pick [');
    expect(textoBuscable('sku', 'TOR')).toBe('TOR');
  });
});
