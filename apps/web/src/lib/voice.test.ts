// Pruebas de cómo se interpreta lo que dice la persona al surtir por voz.
// No necesitan micrófono: solo revisan el texto que entregaría el navegador.
import { describe, expect, it } from 'vitest';
import { checkDigits, confirmsExpected, isReady, normalizeSpoken, spokenNumber } from './voice';

describe('voz en la pistola', () => {
  it('convierte palabras de dígitos y quita acentos y separadores', () => {
    expect(normalizeSpoken('A cero uno guion dos')).toBe('a01guion2');
    expect(normalizeSpoken('Uno Dos')).toBe('12');
    expect(normalizeSpoken('seven three')).toBe('73');
  });

  it('reconoce "listo" y sus sinónimos', () => {
    expect(isReady('Listo')).toBe(true);
    expect(isReady('ok')).toBe(true);
    expect(isReady('ya está listo')).toBe(true);
    expect(isReady('siete')).toBe(false);
  });

  it('el dígito de control siempre da dos cifras y es estable', () => {
    const d = checkDigits('A-01-02');
    expect(d).toMatch(/^\d{2}$/);
    expect(checkDigits('a0102')).toBe(d); // los guiones y mayúsculas no cambian el resultado
    expect(checkDigits('A-01-03')).not.toBe(undefined);
  });

  it('confirma una ubicación con el dígito de control o el código completo, no con otra cosa', () => {
    const code = 'A-01-02';
    const digits = checkDigits(code);
    expect(confirmsExpected([digits], code, true)).toBe(true);
    expect(confirmsExpected([digits.split('').join(' ')], code, true)).toBe(true);
    expect(confirmsExpected(['a cero uno cero dos'], code, true)).toBe(true);
    const otro = digits === '00' ? '01' : '00';
    expect(confirmsExpected([otro], code, true)).toBe(false);
    expect(confirmsExpected(['listo'], code, true)).toBe(false);
  });

  it('confirma un artículo con sus últimos 4 caracteres', () => {
    expect(confirmsExpected(['5 6 7 8'], '7501000005678', false)).toBe(true);
    expect(confirmsExpected(['1234'], '7501000005678', false)).toBe(false);
  });

  it('entiende cantidades dichas como cifras o palabras', () => {
    expect(spokenNumber(['12'])).toBe('12');
    expect(spokenNumber(['uno dos'])).toBe('12');
    expect(spokenNumber(['2,5'])).toBe('2.5');
    expect(spokenNumber(['hola'])).toBeNull();
  });

  it('entiende "listo" y las cifras en los idiomas del selector', () => {
    // El reconocimiento escucha en el idioma de la pantalla: cada idioma confirma con sus palabras.
    for (const dicho of ['Ready', 'Pronto', 'fertig', 'Okay.', 'オーケー', 'OK。', '完了', '好的', '完成']) expect(isReady(dicho)).toBe(true);
    expect(isReady('vier')).toBe(false);
    expect(normalizeSpoken('sete três')).toBe('73');
    expect(normalizeSpoken('sieben drei')).toBe('73');
    expect(normalizeSpoken('七三')).toBe('73');
    expect(normalizeSpoken('七十三')).toBe('73');
    expect(normalizeSpoken('十二')).toBe('12');
    expect(normalizeSpoken('１２')).toBe('12'); // cifras de ancho completo
    expect(spokenNumber(['zwölf'])).toBeNull(); // números enteros en palabras no: solo cifra por cifra
    expect(spokenNumber(['二十'])).toBe('20');
    expect(confirmsExpected(['fünf sechs sieben acht'], '7501000005678', false)).toBe(true);
    expect(confirmsExpected(['五六七八'], '7501000005678', false)).toBe(true);
  });
});
