// Espera creciente para reintentos: 1 s, 2 s, 4 s, 8 s... hasta un tope.
// Se le suma un poco de azar para que 20 equipos no reintenten todos al mismo segundo.
export class Backoff {
  private attempt = 0;
  constructor(private readonly minMs = 1000, private readonly maxMs = 60_000) {}

  /** Cuánto esperar antes del siguiente intento (y cuenta el intento). */
  next(): number {
    const base = Math.min(this.maxMs, this.minMs * 2 ** this.attempt);
    this.attempt = Math.min(this.attempt + 1, 30);
    return Math.round(base * (0.8 + Math.random() * 0.4));
  }

  /** Vuelve a empezar después de un intento bueno. */
  reset(): void { this.attempt = 0; }

  get failures(): number { return this.attempt; }
}

/** Espera ms milisegundos; termina antes si se cancela. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => { clearTimeout(t); resolve(); }, { once: true });
  });
}
