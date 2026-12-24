// Escáneres simulados:
// - Pistola RF (DataWedge, Honeywell): escribe el código en milisegundos y manda Enter.
// - Persona tecleando: tarda ~100 ms por tecla; donde se exige escanear, se rechaza.
// - Cámara: Chromium recibe un video con un código de barras Code 128 como si
//   fuera la cámara del celular (ver scripts/camara-falsa.mjs).
import { expect, test } from '@playwright/test';
import { flujoDePiso } from './helpers';

test.use({ storageState: '.auth/operator.json' });

test('la pistola se acepta y el tecleo a mano se rechaza donde se exige escanear', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('warehouse', 'ESC'));
  await page.goto('/rf');
  await flujoDePiso(page, 'Mover').click();
  const captura = page.getByLabel('captura');
  // Persona tecleando despacio: rechazado.
  await captura.pressSequentially('E-01', { delay: 120 });
  await captura.press('Enter');
  await expect(page.getByText('Aquí hay que escanear, no escribir.')).toBeVisible();
  await expect(page.getByText(/escanea la ubicación origen/i)).toBeVisible();
  // Pistola: cada tecla en pocos milisegundos y Enter al final.
  await captura.pressSequentially('E-01', { delay: 5 });
  await captura.press('Enter');
  await expect(page.getByText(/escanea el artículo/i)).toBeVisible();
});

test('la cámara lee un código de barras', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'solo Chromium acepta un video como cámara simulada');
  await page.goto('/rf');
  await flujoDePiso(page, 'Mover').click();
  await page.getByRole('button', { name: 'Cámara' }).click();
  // Al leer A-01 por cámara, el flujo avanza solo al siguiente paso.
  await expect(page.getByText(/escanea el artículo/i)).toBeVisible({ timeout: 20_000 });
});
