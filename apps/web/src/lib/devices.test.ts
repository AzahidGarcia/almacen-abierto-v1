// Pruebas de lo que no necesita equipo real: leer básculas, reportes de
// escáner HID y el estado que se muestra en la pantalla Equipos.
import { describe, expect, it } from 'vitest';
import { emitScan, formatKg, parseHidPosReport, parseScaleLine, subscribeScan } from './devices';
import { deviceState, sinceText, whatToCheck } from './deviceApi';

describe('parseScaleLine', () => {
  it('lee los formatos más comunes de báscula', () => {
    expect(parseScaleLine('ST,GS,+0001.250kg')).toEqual({ grams: 1250, stable: true });
    expect(parseScaleLine('US,GS,+0001.250kg')).toEqual({ grams: 1250, stable: false });
    expect(parseScaleLine('   0.500 kg')).toEqual({ grams: 500, stable: true });
    expect(parseScaleLine('1250 g')).toEqual({ grams: 1250, stable: true });
    expect(parseScaleLine('2,5 kg')).toEqual({ grams: 2500, stable: true });
    expect(parseScaleLine('1.00 lb')!.grams).toBeCloseTo(453.6, 1);
    expect(parseScaleLine('?  3.2 oz')!.stable).toBe(false);
    expect(parseScaleLine('-0.010kg')!.grams).toBe(-10);
  });
  it('ignora líneas sin peso', () => {
    expect(parseScaleLine('S00')).toBeNull();
    expect(parseScaleLine('')).toBeNull();
  });
});

describe('parseHidPosReport', () => {
  it('toma el código dentro del largo y quita el identificador AIM', () => {
    const text = ']C0ABC-123';
    const bytes = new Uint8Array([text.length, ...[...text].map((c) => c.charCodeAt(0)), 0, 0, 0]);
    expect(parseHidPosReport(bytes)).toBe('ABC-123');
  });
  it('sin largo válido usa los caracteres imprimibles', () => {
    expect(parseHidPosReport(new Uint8Array([200, 0x41, 0x2d, 0x30, 0x31, 0]))).toBe('A-01');
  });
});

describe('escaneos de equipos del navegador', () => {
  it('llegan solo al último campo anotado', () => {
    const a: string[] = [];
    const b: string[] = [];
    const offA = subscribeScan((c) => a.push(c));
    const offB = subscribeScan((c) => b.push(c));
    emitScan(' X1 ');
    offB();
    emitScan('X2');
    offA();
    emitScan('X3');
    expect(a).toEqual(['X2']);
    expect(b).toEqual(['X1']);
  });
});

describe('estado de un equipo', () => {
  const now = Date.parse('2026-12-23T12:00:00Z');
  it('conectado, sin señal, archivado y en el navegador', () => {
    expect(deviceState({ status: 'active', protocol: 'tcp', last_seen_at: '2026-12-23T11:59:30Z' }, now)).toBe('conectado');
    expect(deviceState({ status: 'active', protocol: 'tcp', last_seen_at: '2026-12-23T11:50:00Z' }, now)).toBe('sin_señal');
    expect(deviceState({ status: 'active', protocol: 'tcp', last_seen_at: null }, now)).toBe('sin_señal');
    expect(deviceState({ status: 'active', archived_at: '2026-12-20T00:00:00Z', protocol: 'tcp', last_seen_at: '2026-12-23T11:59:30Z' }, now)).toBe('archivado');
    expect(deviceState({ status: 'active', protocol: 'webserial', last_seen_at: null }, now)).toBe('en_navegador');
  });
  it('dice hace cuánto en palabras', () => {
    expect(sinceText(null, now)).toBe('nunca');
    expect(sinceText('2026-12-23T11:57:00Z', now)).toBe('hace 3 min');
    expect(formatKg(1250)).toBe('1.250 kg');
  });
  it('siempre da algo que revisar', () => {
    expect(whatToCheck('tcp', 'timeout').length).toBeGreaterThan(0);
    expect(whatToCheck('http', '').length).toBeGreaterThan(0);
  });
});
