// Recorre la app de una variante (estándar o nicho) en un tamaño de pantalla y
// guarda capturas en docs/img/<variante>/<tamaño>/<nombre>.png.
// Una prueba por pantalla: si una pantalla da error o queda vacía cuando
// debería tener datos, su prueba falla diciendo cuál y por qué.
// Datos de ejemplo inventados (ver capturas/README.md).
import { FLUJOS_RF, PANTALLAS, TEMAS_VISTA_PREVIA, botonRf } from './recorrido';
import { VARIANTES } from './variantes';
import { comoAdmin, comoOperador, expect, test } from './fixtures';
import { elegirAlmacen, foto, vigilar } from './comun';
import { flujosDePiso, pasoRf } from '../tests/helpers';

test('inicio de sesión', async ({ page, variante, tamano }) => {
  // Antes de entrar no se sabe el almacén: se ve con el tema por omisión.
  await page.goto('/');
  await page.getByLabel(/usuario/i).waitFor();
  await foto(page, variante, tamano, 'login');
});

comoOperador('pantallas RF del operador', async ({ page, variante, tamano }) => {
  comoOperador.setTimeout(120_000);
  const v = VARIANTES[variante]!;
  await elegirAlmacen(page, v.almacen);
  const revisar = vigilar(page);
  const faltan: string[] = [];

  await page.goto('/rf');
  // Por rol y nombre, no por clase CSS: un cambio de tema o de diseño no rompe el recorrido.
  await flujosDePiso(page).getByRole('button').first().waitFor();
  await foto(page, variante, tamano, 'rf-menu');
  for (const [boton, nombre] of FLUJOS_RF) {
    const tile = flujosDePiso(page).getByRole('button', { name: boton });
    if (!(await tile.count())) {
      faltan.push(`${nombre} (no está el botón ${boton})`);
      continue;
    }
    await tile.first().click();
    await page.getByRole('heading', { level: 1, name: boton }).waitFor();
    await foto(page, variante, tamano, nombre);
    // El primer "Atrás" es el de la cabecera: sale del flujo.
    await page.getByRole('button', { name: 'Atrás' }).first().click();
    await flujosDePiso(page).waitFor();
  }

  // Un movimiento a medio capturar: el operador ve cada paso. No se confirma (no cambia nada).
  const inventario = await page.request.post('/api/queries/view.inventory', {
    data: { input: { warehouseCode: v.almacen, limit: 200 } }, headers: { 'x-almacen-csrf': '1' },
  }).then((r) => r.json()).catch(() => null);
  const fila = ((inventario?.result ?? []) as Record<string, unknown>[])
    .find((r) => r.status === 'available' && Number(r.free_qty) >= 1 && !r.lpn_code && !r.serial);
  if (fila) {
    // "Mover" (inventory.move) y no "Mover tarima completa" (lpn.move, que pide un LPN).
    await flujosDePiso(page).getByRole('button', { name: botonRf('Mover') }).click();
    const captura = page.getByLabel('captura');
    await captura.fill(String(fila.location_code));
    await captura.press('Enter');
    await captura.fill(String(fila.sku));
    await captura.press('Enter');
    await foto(page, variante, tamano, 'rf-mover-paso');
    await page.getByRole('button', { name: 'Atrás' }).first().click();
    await flujosDePiso(page).waitFor();
  } else faltan.push('rf-mover-paso (no hay existencia disponible a la vista del operador)');

  if (tamano === 'celular') {
    await page.getByRole('button', { name: 'Abrir menú' }).click();
    await foto(page, variante, tamano, 'menu-celular');
  }
  const errores = await revisar();
  expect(errores, `${variante} · RF: hubo errores:\n  ${errores.join('\n  ')}`).toEqual([]);
  expect(faltan, `${variante} · RF: faltaron capturas:\n  ${faltan.join('\n  ')}`).toEqual([]);
  expect(await page.title(), `${variante}: no se aplicó el tema del almacén ${v.almacen}`).toBe(v.marca);
});

// Normas de seguridad por ubicación (solo la demo estándar, que las trae
// encendidas): el operador intenta subir un saco de 50 kg al nivel 3 y la
// pistola lo rechaza con la ubicación sugerida, que está abajo. No mueve nada.
// Va en su propia prueba porque el rechazo es una respuesta 409 a propósito.
comoOperador.describe('normas de seguridad', () => {
  comoOperador.skip(({ variante }) => !VARIANTES[variante]?.pesado, 'solo la demo estándar trae un artículo pesado');
  comoOperador('pesado arriba: rechazo con sugerencia', async ({ page, variante, tamano }) => {
    const v = VARIANTES[variante]!;
    const { sku, arriba } = v.pesado!;
    await elegirAlmacen(page, v.almacen);
    // Dónde está el saco (cualquier ubicación con una pieza libre).
    const inventario = await page.request.post('/api/queries/view.inventory', {
      data: { input: { warehouseCode: v.almacen, sku, limit: 50 } }, headers: { 'x-almacen-csrf': '1' },
    }).then((r) => r.json()).catch(() => null);
    const fila = ((inventario?.result ?? []) as Record<string, unknown>[])
      .find((r) => r.sku === sku && r.status === 'available' && Number(r.free_qty) >= 1 && !r.lpn_code);
    expect(fila, `${variante}: no hay ${sku} disponible para la captura del rechazo. Revisa la siembra (pnpm db:seed).`).toBeTruthy();

    await page.goto('/rf');
    await flujosDePiso(page).getByRole('button', { name: botonRf('Mover') }).click();
    const captura = page.getByLabel('captura');
    const capturar = async (valor: string) => {
      await captura.fill(valor);
      await captura.press('Enter');
    };
    await capturar(String(fila!.location_code));
    await capturar(sku);
    // El saco lleva lote: la pistola lo pide antes de la cantidad.
    if (fila!.lot_code) {
      await expect(pasoRf(page)).toHaveText('Lote');
      await capturar(String(fila!.lot_code));
    }
    await expect(pasoRf(page)).toHaveText('Cantidad');
    await capturar('1');
    await capturar(arriba);
    const alerta = page.getByRole('alert').filter({ hasText: 'es pesado' });
    await expect(alerta, `${variante}: la pistola no mostró el rechazo de la norma de pesados`).toContainText(/Sugerencia: \S+ sí lo acepta/);
    await foto(page, variante, tamano, 'normas-seguridad-rechazo');
  });
});

// La pestaña "Seguridad por ubicación" de Reglas: "¿Entra aquí?" revisa sin mover nada.
comoAdmin.describe('normas de seguridad en reglas', () => {
  comoAdmin.skip(({ variante, tamano }) => !VARIANTES[variante]?.pesado || tamano === 'celular', 'solo la demo estándar, en escritorio y tableta');
  comoAdmin('pestaña seguridad por ubicación', async ({ page, variante, tamano }) => {
    const v = VARIANTES[variante]!;
    const { sku, arriba } = v.pesado!;
    await elegirAlmacen(page, v.almacen);
    const revisar = vigilar(page);
    await page.goto('/reglas');
    await page.getByRole('tab', { name: 'Seguridad por ubicación' }).click();
    await page.getByLabel('Ubicación a revisar').fill(arriba);
    await page.getByLabel('SKU a revisar').fill(sku);
    await page.getByLabel('Cantidad a revisar').fill('1');
    await page.getByRole('button', { name: 'Revisar', exact: true }).click();
    await expect(page.getByText(/pesados por nivel: .*los pesados van del nivel 2 hacia abajo/)).toBeVisible();
    await foto(page, variante, tamano, 'reglas-seguridad-ubicacion');
    const errores = await revisar();
    expect(errores, `${variante} · /reglas (seguridad): hubo errores:\n  ${errores.join('\n  ')}`).toEqual([]);
  });
});

for (const p of PANTALLAS) comoAdmin.describe(`pantalla ${p.ruta}`, () => {
  // En celular solo van las pantallas de piso (se decide antes de abrir el navegador).
  comoAdmin.skip(({ tamano }) => tamano === 'celular' && !p.celular, 'en celular solo van las pantallas de piso');
  comoAdmin(p.nombre, async ({ page, variante, tamano }) => {
    const v = VARIANTES[variante]!;
    await elegirAlmacen(page, v.almacen);
    const revisar = vigilar(page);
    await page.goto(p.ruta);
    await page.locator('h1').first().waitFor();

    // ¿Tiene datos? Se espera un poco a que lleguen antes de decidir que está vacía.
    let vacia = false;
    if (p.datos) vacia = !(await page.locator(p.datos).first().waitFor({ timeout: 10_000 }).then(() => true, () => false));
    // En Contenedores se abre la tarima armada para que se vea su árbol de LPN.
    if (p.nombre === 'contenedores' && !vacia) {
      await page.locator('#lpn-code').fill(`TAR-${v.almacen}-001`);
      await page.getByRole('button', { name: 'Ver árbol' }).click();
      await expect(page.locator('section[aria-label="Árbol del LPN"]'), `${variante}: no se abrió el árbol de TAR-${v.almacen}-001`).toBeVisible();
    }
    await foto(page, variante, tamano, p.nombre);

    const errores = await revisar();
    expect(errores, `${variante} · ${p.ruta}: la pantalla tuvo errores:\n  ${errores.join('\n  ')}`).toEqual([]);
    expect(vacia, `${variante} · ${p.ruta}: la pantalla quedó vacía (no apareció "${p.datos}"). Revisa la siembra y apps/server/src/demo/pantallas.ts.`).toBe(false);
    expect(await page.title(), `${variante}: no se aplicó el tema del almacén ${v.almacen}`).toBe(v.marca);
  });
});

comoAdmin.describe('apariencia', () => {
  comoAdmin.skip(({ tamano }) => tamano === 'celular', 'la apariencia y los temas se muestran en escritorio y tableta');
  comoAdmin('apariencia y temas', async ({ page, variante, tamano }) => {
    const v = VARIANTES[variante]!;
    await elegirAlmacen(page, v.almacen);
    await page.goto('/personalizar');
    await page.locator('h1').first().waitFor();
    await foto(page, variante, tamano, 'apariencia', true);
    if (variante !== 'estandar') return; // la vista previa de temas va una sola vez, en la estándar

    // Vista previa de cada tema sobre la pantalla de indicadores (no se guarda).
    for (const tema of TEMAS_VISTA_PREVIA) {
      await page.goto('/personalizar');
      await page.getByRole('button', { name: new RegExp(tema, 'i') }).click();
      // Navegar sin recargar conserva la vista previa. En tableta el menú está plegado.
      const menu = page.getByRole('button', { name: 'Abrir menú' });
      if (await menu.isVisible()) await menu.click();
      await page.getByRole('link', { name: /indicadores/i }).click();
      await page.locator('h1').first().waitFor();
      await foto(page, variante, tamano, `tema-${tema.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()}`);
    }
  });
});
