import { defineConfig } from 'vitest/config';

// Pruebas del gateway con simuladores y un servidor falso: no necesitan Postgres ni hardware.
export default defineConfig({ test: { include: ['test/**/*.test.ts'], testTimeout: 20_000 } });
