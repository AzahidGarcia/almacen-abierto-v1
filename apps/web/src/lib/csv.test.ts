import { describe, expect, it } from 'vitest';
import { toCsv } from './csv';

describe('toCsv', () => {
  it('escapa comas y comillas', () => {
    expect(toCsv([{ a: 'x,y', b: 'di "hola"' }])).toBe('a,b\n"x,y","di ""hola"""');
  });
  it('neutraliza fórmulas (inyección CSV)', () => {
    expect(toCsv([{ a: '=HYPERLINK("http://malo")' }]).split('\n')[1]).toMatch(/^"'=HYPERLINK/);
  });
});
