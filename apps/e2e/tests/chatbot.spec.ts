// Panel del asistente (chatbot) con el proveedor simulado del servidor de pruebas
// (AI_PROVIDER=simulado; seed.setup.ts enciende ai.enabled).
// Revisa que se use con teclado, que pase axe (WCAG 2.2 AA) y que una acción
// propuesta solo se ejecute con su botón (y CONFIRMAR si el servidor está
// en producción o no declara su ambiente).
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.use({ storageState: '.auth/admin.json' });

test('el asistente se abre, contesta, propone y ejecuta solo al confirmar', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'se revisa en Chromium (escritorio y celular)');
  await page.goto('/inventario');
  // exact: el botón "Cerrar el asistente" del panel también contiene la palabra.
  const abrir = page.getByRole('button', { name: 'Asistente', exact: true });
  await abrir.click();
  await expect(abrir).toHaveAttribute('aria-expanded', 'true');
  const panel = page.getByRole('complementary', { name: 'Asistente' });
  await expect(panel).toBeVisible();
  // Al abrirse, el foco va al mensaje.
  await expect(page.getByLabel(/^Mensaje/)).toBeFocused();

  const axe = await new AxeBuilder({ page }).include('#panel-asistente').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);

  // Pregunta con el teclado (Ctrl+Enter envía).
  await page.getByLabel(/^Mensaje/).fill('¿Cuánto TOR hay?');
  await page.keyboard.press('Control+Enter');
  const log = page.getByRole('log', { name: 'Conversación con el asistente' });
  await expect(log).toContainText('simulado');

  // Acción: se propone con ensayo y solo se ejecuta con su botón.
  await page.getByLabel('Qué necesitas').selectOption('accion');
  await page.getByLabel(/^Mensaje/).fill('mueve 1 TOR de A-01 a A-02');
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(log.getByRole('heading', { name: /Propuesta: inventory\.move/ })).toBeVisible();
  const ejecutar = log.getByRole('button', { name: 'Ejecutar inventory.move' });
  const confirmar = log.getByLabel(/escribe CONFIRMAR/);
  if (await confirmar.count()) {
    await expect(ejecutar).toBeDisabled();
    await confirmar.fill('CONFIRMAR');
  }
  await ejecutar.click();
  await expect(log).toContainText('Listo: se ejecutó inventory.move');

  // Escape cierra el panel y el foco regresa al botón.
  await page.getByLabel(/^Mensaje/).focus();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(abrir).toBeFocused();
});
