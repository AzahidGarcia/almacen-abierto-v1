// Cada pantalla, en cada navegador y tamaño (celular, tableta, escritorio):
// abre sin errores de JavaScript, muestra su encabezado y no se desborda a lo ancho.
import { expect, test, type Page } from '@playwright/test';
import { flujosDePiso } from './helpers';

/** Falla si la página es más ancha que la pantalla (scroll horizontal). */
async function sinDesborde(page: Page, donde: string) {
  const { scroll, ancho } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, ancho: window.innerWidth }));
  expect(scroll, `${donde}: la página mide ${scroll}px y la pantalla ${ancho}px`).toBeLessThanOrEqual(ancho + 1);
}

function vigilarErrores(page: Page) {
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errores.push(m.text()); });
  return errores;
}

const RUTAS: [string, RegExp][] = [
  ['/rf', /piso/i], ['/tareas', /tareas/i], ['/empaque', /empaque/i], ['/inventario', /inventario/i], ['/contenedores', /contenedores/i],
  ['/recepcion', /recepción/i], ['/control', /control de inventario/i], ['/pedidos', /pedidos/i], ['/olas', /olas/i],
  ['/andenes', /andenes/i], ['/cargas', /cargas/i], ['/patio', /patio/i], ['/labor', /labor/i],
  ['/devoluciones', /devoluciones/i], ['/trabajo-vas', /trabajo vas/i], ['/aprobaciones', /aprobaciones/i], ['/indicadores', /indicadores/i],
  ['/cobro', /cobro/i], ['/asistente', /asistente/i], ['/migracion', /migración/i], ['/integraciones', /integraciones/i],
  ['/ubicaciones', /ubicaciones/i], ['/reglas', /reglas de almacenaje/i], ['/reglas-propias', /reglas propias/i], ['/ajustes', /ajustes/i], ['/personalizar', /personalizar/i], ['/auditoria', /auditoría/i],
  ['/seguridad', /seguridad/i], ['/comandos', /comandos/i], ['/pendientes', /sin enviar/i], ['/perfil', /perfil/i],
  ['/reportes', /reportes armables/i], ['/roles', /roles y permisos/i], ['/campos', /campos personalizados/i],
];

test.describe('administración', () => {
  test.use({ storageState: '.auth/admin.json' });
  test('todas las pantallas abren limpias', async ({ page }) => {
    test.setTimeout(120_000);
    const errores = vigilarErrores(page);
    for (const [ruta, titulo] of RUTAS) {
      await page.goto(ruta);
      await expect(page.getByRole('heading', { level: 1, name: titulo }), ruta).toBeVisible();
      await page.waitForLoadState('networkidle');
      await sinDesborde(page, ruta);
    }
    expect(errores, errores.join('\n')).toEqual([]);
  });

  test('el asistente simulado contesta con datos del almacén', async ({ page }) => {
    await page.goto('/asistente');
    await page.getByLabel('Pregunta').fill('¿Cuánto TOR hay?');
    await page.getByRole('button', { name: 'Enviar' }).click();
    await expect(page.getByText(/suman \d+ unidades/)).toBeVisible();
    await expect(page.getByText(/asistente simulado/).first()).toBeVisible();
  });

  test('el menú del celular abre y navega', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'solo en celular');
    await page.goto('/rf');
    await page.getByRole('button', { name: 'Abrir menú' }).click();
    await page.getByRole('link', { name: /inventario/i }).click();
    await expect(page.getByRole('heading', { level: 1, name: /inventario/i })).toBeVisible();
  });

  test('la apariencia cambia al instante y avisa si un color no se lee', async ({ page }) => {
    await page.goto('/personalizar');
    await page.getByRole('button', { name: /noche/i }).click();
    const fondo = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
    expect(fondo).toBe('#0f1419');
    await page.getByLabel('Texto', { exact: true }).fill('#10161c'); // texto oscuro sobre fondo oscuro
    await expect(page.getByText(/contraste .*se necesita al menos 4.5:1/i).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Guardar apariencia' })).toBeDisabled();
    await page.getByRole('button', { name: 'Deshacer cambios' }).click();
    await sinDesborde(page, '/personalizar');
  });
});

test.describe('piso', () => {
  test.use({ storageState: '.auth/operator.json' });
  test('cada flujo de RF abre y regresa', async ({ page }) => {
    const errores = vigilarErrores(page);
    await page.goto('/rf');
    // Por rol y nombre, no por clase: así un cambio de tema o de diseño no rompe la prueba.
    const flujos = flujosDePiso(page).getByRole('button');
    await expect(flujos.first()).toBeVisible();
    const nombres = (await flujos.allInnerTexts()).map((n) => n.trim());
    expect(nombres.length).toBeGreaterThanOrEqual(4);
    for (const [i, nombre] of nombres.entries()) {
      await flujosDePiso(page).getByRole('button').nth(i).click();
      await expect(page.getByRole('heading', { level: 1, name: nombre })).toBeVisible();
      await sinDesborde(page, `flujo ${i} (${nombre})`);
      await page.getByRole('button', { name: /regresar|atrás|volver/i }).first().click();
      await expect(flujosDePiso(page)).toBeVisible();
    }
    expect(errores, errores.join('\n')).toEqual([]);
  });
});
