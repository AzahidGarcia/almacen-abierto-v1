// Capturas de pantalla para el README y los manuales (docs/img/).
// No son pruebas de funciones: recorren la demo estándar y los cuatro nichos
// ya sembrados y guardan imágenes en celular, tableta y escritorio, pero
// fallan si una pantalla da error o queda vacía. Las genera el flujo
// .github/workflows/capturas.yml; cómo correrlas a mano: capturas/README.md.
//
// Variables opcionales:
//   WEB_URL               servidor (por omisión http://localhost:8092)
//   CAPTURAS_CLAVES       carpeta con <variante>.json de contraseñas temporales (por omisión .claves)
//   CAPTURAS_VARIANTES    solo algunas, por ejemplo "estandar,farmacia"
//   CAPTURAS_TAMANOS      solo algunos, por ejemplo "escritorio"
//   CAPTURAS_WORKERS      navegadores en paralelo (por omisión 2)
//   CAPTURAS_PRUEBAS_URL, CAPTURAS_PRODUCCION_URL
//                         servidores del asistente ya levantados (si no, se
//                         levantan aquí; ver SERVIDORES_ASISTENTE en capturas/variantes.ts)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';
import { SERVIDORES_ASISTENTE, TAMANOS, VARIANTES, elegidas, type Tamano } from './capturas/variantes';

const variantes = elegidas(Object.keys(VARIANTES), process.env.CAPTURAS_VARIANTES);
const tamanos = elegidas(Object.keys(TAMANOS) as Tamano[], process.env.CAPTURAS_TAMANOS);

// Raíz del repositorio (este archivo vive en apps/e2e/).
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/**
 * Dos servidores más contra la misma base (DATABASE_URL), uno en pruebas y
 * otro en producción, para las capturas del asistente. No aplican migraciones
 * ni corren el worker (eso ya lo hace el servidor principal). Solo se levantan
 * si no se dio su dirección por variable.
 */
const servidoresExtra = Object.values(SERVIDORES_ASISTENTE)
  .filter((s) => s.url === `http://localhost:${s.puerto}`)
  .map((s) => ({
    command: 'node apps/server/dist/index.js',
    cwd: RAIZ,
    url: `${s.url}/api/health`,
    reuseExistingServer: true,
    timeout: 60_000,
    env: {
      APP_ENV: s.appEnv, PORT: String(s.puerto), MIGRATE_ON_START: 'false', WORKER: 'false',
      WEB_DIST: path.join(RAIZ, 'apps/web/dist'), AI_PROVIDER: 'simulado',
      RATE_LIMIT_PER_MINUTE: '5000', LOGIN_RATE_LIMIT: '1000', AI_RATE_LIMIT_PER_MINUTE: '1000',
    },
  }));

export default defineConfig<{ variante: string; tamano: string }>({
  testDir: './capturas',
  workers: Number(process.env.CAPTURAS_WORKERS ?? 2),
  fullyParallel: true, // cada pantalla es una prueba independiente (solo leen)
  timeout: 60_000,
  globalTimeout: 18 * 60_000, // el trabajo completo de CI tiene 25 minutos
  reporter: 'list',
  webServer: servidoresExtra,
  use: { baseURL: process.env.WEB_URL ?? 'http://localhost:8092', locale: 'es-MX', timezoneId: 'America/Mexico_City' },
  projects: [
    // Una preparación por variante (sin navegador): sesiones y revisión de datos por la API.
    // Sin reintentos: las contraseñas temporales ya se usaron en el primer intento.
    ...variantes.map((variante) => ({
      name: `sesiones-${variante}`, testMatch: /sesiones\.setup\.ts/, retries: 0, use: { variante },
    })),
    // Las capturas de cada variante en cada tamaño, solo con Chromium.
    ...variantes.flatMap((variante) => tamanos.map((tamano) => ({
      name: `${variante}-${tamano}`, testMatch: /\.capturas\.ts$/, dependencies: [`sesiones-${variante}`],
      retries: process.env.CI ? 1 : 0, use: { ...TAMANOS[tamano], variante, tamano },
    }))),
  ],
});
