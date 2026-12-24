// Pruebas de punta a punta en escritorio, tableta y celular, con Chromium,
// WebKit (motor de Safari/iPhone) y Firefox.
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

// Chromium usa un video con un código de barras como cámara (scripts/camara-falsa.mjs).
const camara = { launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${path.resolve('.camara/codigo.y4m')}`] }, permissions: ['camera'] };

// Un solo token por corrida, compartido entre el servidor y la prueba de instalación.
process.env.E2E_SETUP_TOKEN ??= randomBytes(16).toString('hex');

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  globalTimeout: 20 * 60_000,
  retries: process.env.CI ? 1 : 0,
  workers: 1, // comparten la misma base; en serie es más predecible
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://localhost:8091', trace: 'retain-on-failure', locale: 'es-MX' },
  webServer: {
    command: 'node scripts/start-server.mjs',
    url: 'http://localhost:8091/api/health',
    timeout: 60_000,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'setup', testMatch: /seed\.setup\.ts/ },
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], ...camara }, dependencies: ['setup'] },
    { name: 'desktop-firefox', use: { ...devices['Desktop Firefox'] }, dependencies: ['setup'] },
    { name: 'tablet-webkit', use: { ...devices['iPad (gen 7)'] }, dependencies: ['setup'] },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'], ...camara }, dependencies: ['setup'] },
    { name: 'mobile-webkit', use: { ...devices['iPhone 14'] }, dependencies: ['setup'] },
  ],
});
