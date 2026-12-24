import { defineConfig } from 'vitest/config';

// Las pruebas de punta a punta levantan el servidor real del WMS con un
// Postgres de pruebas (apps/server/test/helpers.ts). Usan su propia base
// (<TEST_DATABASE_NAME>_terminal) para no chocar con las pruebas del servidor.
const base = process.env.TEST_DATABASE_NAME ?? 'almacen_test';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 90_000,
    env: { TEST_DATABASE_NAME: `${base}_terminal` },
  },
});
