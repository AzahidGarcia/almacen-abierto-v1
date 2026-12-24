// Diseñador de flujos: ver el diagrama, mover pasos con el teclado, ver el
// problema señalado en el paso y que la pantalla pase axe (WCAG 2.2 AA).
// No guarda ni publica nada (para no cambiar la pistola de las otras pruebas).
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { ADMIN_USER, freshTotp, secrets } from './helpers';

async function entrarComoAdmin(page: Page) {
  const s = secrets();
  await page.goto('/');
  await page.getByLabel(/usuario/i).fill(ADMIN_USER);
  await page.getByLabel(/contraseña/i).fill(s.adminPassword);
  await page.getByRole('button', { name: /entrar/i }).click();
  if (s.totpSecret) {
    await page.getByLabel(/código de 6/i).fill(await freshTotp(s.totpSecret));
    await page.getByRole('button', { name: /entrar/i }).click();
  }
  await expect(page.getByLabel(/contraseña/i)).toHaveCount(0);
}

test('el diseñador dibuja el flujo, mueve pasos con botones y señala lo que rompe', async ({ page }) => {
  test.setTimeout(90_000); // puede esperar una ventana nueva de código
  await entrarComoAdmin(page);
  await page.goto('/disenador');
  await expect(page.getByRole('heading', { name: 'Diseñador de flujos' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Flujos' }).getByRole('button', { name: /^Mover del? /, exact: false }).click();
  const pasos = page.getByRole('list', { name: /Pasos de Mover/ });
  await expect(pasos).toContainText('Escanea la ubicación origen');
  await expect(pasos).toContainText('Manda inventory.move');
  // Sin cambios, el flujo de fábrica no tiene problemas.
  await expect(page.getByText(/Sin problemas: el flujo está bien armado/)).toBeVisible();

  // Bajar el primer paso con el botón (sin arrastrar).
  await page.getByRole('button', { name: 'Bajar paso 1: Escanea la ubicación origen' }).click();
  await expect(page.getByRole('button', { name: 'Subir paso 2: Escanea la ubicación origen' })).toBeVisible();

  // Quitar el destino: el servidor dice que el comando lo pide y lo señala.
  await page.getByRole('button', { name: /Quitar paso \d+: Escanea la ubicación destino/ }).click();
  await expect(page.getByText(/pide "toLocationCode" y ningún paso lo captura/).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Guardar borrador' })).toBeDisabled();

  // Descartar deja todo como estaba.
  await page.getByRole('button', { name: 'Descartar cambios' }).click();
  await expect(page.getByText(/Sin problemas: el flujo está bien armado/)).toBeVisible();

  await page.waitForLoadState('networkidle');
  const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const graves = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(graves.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

test('el asistente guía paso a paso y revisa antes de guardar', async ({ page }) => {
  test.setTimeout(90_000);
  await entrarComoAdmin(page);
  await page.goto('/disenador');
  await page.getByRole('button', { name: 'Asistente paso a paso' }).click();
  await expect(page.getByRole('heading', { name: /Asistente · paso 1 de 4/ })).toBeFocused();
  await page.getByLabel(/qué flujo de la pistola/i).selectOption('move');
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByLabel('Quitar un paso').check();
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByLabel('¿Qué paso?').selectOption({ label: '2. Escanea el artículo' });
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await expect(page.getByText(/Así no se puede guardar/)).toBeVisible();
  await expect(page.getByText(/pide "sku"/)).toBeVisible();
  await page.getByRole('button', { name: 'Atrás' }).click();
  await page.getByRole('button', { name: 'Atrás' }).click();
  await page.getByRole('button', { name: 'Atrás' }).click();
  await page.getByRole('button', { name: 'Cancelar' }).click();
});
