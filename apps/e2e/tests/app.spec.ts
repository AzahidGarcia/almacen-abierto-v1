// Recorridos reales en el navegador: operador en RF y administrador en escritorio.
import { expect, test } from '@playwright/test';
import { ADMIN_USER, OPERATOR_USER, freshTotp, pasoRf, secrets } from './helpers';

const OPERATOR = () => ({ username: OPERATOR_USER, password: secrets().operatorPassword });

async function loginUi(page: import('@playwright/test').Page, user: { username: string; password: string }, secret?: string) {
  await page.goto('/');
  await page.getByLabel(/usuario/i).fill(user.username);
  await page.getByLabel(/contraseña/i).fill(user.password);
  await page.getByRole('button', { name: /entrar/i }).click();
  if (secret) {
    await page.getByLabel(/código de 6/i).fill(await freshTotp(secret));
    await page.getByRole('button', { name: /entrar/i }).click();
  }
  // Espera a que la sesión quede abierta antes de navegar; si no, un goto
  // inmediato cancela el inicio de sesión a medio camino.
  await expect(page.getByLabel(/contraseña/i)).toHaveCount(0);
}

test('el operador mueve inventario con la pantalla RF', async ({ page }) => {
  await loginUi(page, OPERATOR());
  await page.getByRole('button', { name: 'Mover', exact: true }).click();
  const capture = page.getByLabel('captura');
  const next = async (value: string) => {
    await capture.fill(value);
    await capture.press('Enter');
  };
  await next('A-01');
  await next('TOR');
  // La pistola pregunta al servidor qué maneja TOR: no lleva lote, así que sigue la cantidad.
  await expect(pasoRf(page)).toHaveText('Cantidad');
  await next('1');
  await next('A-02');
  // Al terminar dice qué se hizo, no solo "Hecho.".
  await expect(page.getByText('Movidas 1 pzas de TOR de A-01 a A-02.')).toBeVisible();
  if (process.env.SCREENSHOTS) await page.screenshot({ path: `../../docs/img/rf-${test.info().project.name}.png` });
});

test('un dato equivocado muestra el error del servidor y no mueve nada', async ({ page }) => {
  await loginUi(page, OPERATOR());
  await page.getByRole('button', { name: 'Mover', exact: true }).click();
  const capture = page.getByLabel('captura');
  for (const v of ['A-03', 'TOR', '5', 'A-01']) {
    if (v === '5') await expect(pasoRf(page)).toHaveText('Cantidad'); // TOR no lleva lote
    await capture.fill(v);
    await capture.press('Enter');
  }
  await expect(page.getByRole('alert')).toContainText(/saldo|suficiente/i);
  // Debajo del error va el código de rastreo (8 caracteres) para que soporte lo busque en Errores.
  await expect(page.getByTestId('trace-code')).toHaveText(/^[0-9a-f]{8}$/);
});

test('el administrador entra con segundo factor y ve auditoría y personalización', async ({ page }) => {
  test.setTimeout(90_000); // puede esperar una ventana nueva de código
  const s = secrets();
  await loginUi(page, { username: ADMIN_USER, password: s.adminPassword }, s.totpSecret);
  await page.goto('/auditoria');
  await page.getByRole('button', { name: /verificar la cadena/i }).click();
  await expect(page.locator('pre')).toContainText('"ok"');
  await page.goto('/personalizar');
  await expect(page.getByRole('heading', { name: /pantallas rf/i })).toBeVisible();
  if (process.env.SCREENSHOTS) await page.screenshot({ path: `../../docs/img/personalizar-${test.info().project.name}.png`, fullPage: true });
  await page.goto('/inventario');
  // Celda exacta "TOR": getByText('TOR') a secas también encuentra "AudiTORía" en
  // el menú, que en tableta y celular está cerrado (oculto) hasta abrirlo.
  await expect(page.getByRole('cell', { name: 'TOR', exact: true }).first()).toBeVisible();
  if (process.env.SCREENSHOTS) await page.screenshot({ path: `../../docs/img/inventario-${test.info().project.name}.png` });
});
