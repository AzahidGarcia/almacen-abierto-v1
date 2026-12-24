// Diseñador de procesos del sistema (pestaña "Procesos del sistema" de /disenador):
// ver el diagrama, elegir proceso con el teclado, mover y agregar pasos, ver el
// problema en la región "Revisión" y que la pantalla pase axe (WCAG 2.2 AA).
// No guarda ni publica nada (para no cambiar la operación de las otras pruebas).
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

const PROCESOS = ['Recepción', 'Acomodo', 'Conteo cíclico', 'Surtido y embarque', 'Reabasto', 'Devoluciones', 'Traspasos', 'Integraciones y eventos'];

test('el diseñador de procesos dibuja el proceso, mueve pasos y señala el orden imposible', async ({ page }) => {
  test.setTimeout(90_000); // puede esperar una ventana nueva de código
  await entrarComoAdmin(page);
  await page.goto('/disenador?vista=procesos');
  await expect(page.getByRole('tab', { name: 'Procesos del sistema' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'Pistola (RF)' })).toHaveAttribute('aria-selected', 'false');

  // Los ocho procesos, en orden.
  const lista = page.getByRole('listbox', { name: 'Procesos' });
  await expect(lista.getByRole('option')).toHaveText(PROCESOS);
  await expect(lista.getByRole('option', { name: 'Recepción' })).toHaveAttribute('aria-selected', 'true');

  // Con el teclado: flecha abajo elige Acomodo.
  await lista.focus();
  await page.keyboard.press('ArrowDown');
  await expect(lista.getByRole('option', { name: 'Acomodo' })).toHaveAttribute('aria-selected', 'true');

  // Surtido y embarque con el clic.
  await lista.getByRole('option', { name: 'Surtido y embarque' }).click();
  const diagrama = page.getByRole('region', { name: 'Diagrama del proceso' });
  await expect(diagrama).toContainText('Embarcar');
  await expect(diagrama).toContainText('Efecto real'); // el sello y la etiqueta sí cambian la operación
  await expect(diagrama).toContainText('Solo documenta');
  const revision = page.getByRole('status', { name: 'Revisión' });
  await expect(revision).not.toContainText('Error:');

  // Subir "Embarcar" antes del sello: el servidor dice que no puede ir ahí.
  const pasos = page.getByRole('region', { name: 'Pasos del proceso' });
  await pasos.getByRole('radio', { name: /Embarcar/ }).check();
  await pasos.getByRole('button', { name: '↑ Subir' }).click();
  await expect(revision).toContainText(/Embarcar» no puede ir antes de/);
  await expect(page.getByRole('button', { name: 'Guardar borrador' })).toBeDisabled();
  await pasos.getByRole('button', { name: '↓ Bajar' }).click();
  await expect(revision).not.toContainText('Error:');

  // Agregar un paso con un comando que ya existe; quitarlo deja todo como estaba.
  await pasos.getByLabel('Comando del paso nuevo').selectOption('pick.confirm');
  await pasos.getByRole('button', { name: 'Agregar paso' }).click();
  await expect(diagrama).toContainText('Paso nuevo');
  await pasos.getByRole('button', { name: 'Quitar' }).click();
  await expect(diagrama).not.toContainText('Paso nuevo');

  // "Revisar" a pedido y el historial de versiones para regresar.
  await page.getByRole('button', { name: 'Revisar' }).click();
  await expect(revision).not.toContainText('Error:');
  await page.getByRole('button', { name: 'Regresar a una versión' }).click();
  await expect(page.getByRole('button', { name: /Volver a lo de fábrica/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publicar' })).toBeVisible();

  await page.waitForLoadState('networkidle');
  const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const graves = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(graves.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

test('la pestaña de la pistola sigue siendo la primera', async ({ page }) => {
  test.setTimeout(90_000);
  await entrarComoAdmin(page);
  await page.goto('/disenador');
  await expect(page.getByRole('tab', { name: 'Pistola (RF)' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('navigation', { name: 'Flujos' })).toBeVisible();
  await page.getByRole('tab', { name: 'Procesos del sistema' }).click();
  await expect(page).toHaveURL(/vista=procesos/);
  await expect(page.getByRole('listbox', { name: 'Procesos' })).toBeVisible();
});
