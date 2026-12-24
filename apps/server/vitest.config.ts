import { defineConfig } from 'vitest/config';

// Las pruebas usan un Postgres real (ver test/helpers.ts).
// Corren en serie porque comparten la misma base de pruebas.
export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
