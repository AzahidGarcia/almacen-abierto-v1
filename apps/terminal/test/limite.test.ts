// Límite de intentos fallidos por pistola: el WMS ve a todas las pistolas del
// modo terminal con la misma dirección, así que la terminal limita por su cuenta.
import { describe, expect, it, vi } from 'vitest';
import { LimiteEntradas } from '../src/limite.js';

describe('límite de entradas por pistola', () => {
  it('bloquea a la pistola que falla de más y no a las demás; se libera con el tiempo', () => {
    vi.useFakeTimers();
    try {
      const l = new LimiteEntradas(3, 60_000);
      for (let i = 0; i < 3; i++) l.fallo('10.0.0.7');
      expect(l.bloqueado('10.0.0.7')).toBe(true);
      expect(l.bloqueado('10.0.0.8')).toBe(false);
      vi.advanceTimersByTime(61_000);
      expect(l.bloqueado('10.0.0.7')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
