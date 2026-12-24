// Asistente "Conectar un equipo" y pantalla Equipos, como los usaría una
// persona no técnica: elegir el tipo, contestar preguntas, registrar, copiar
// el token y probar.
//
// Corren contra el servidor real. Solo la báscula USB es falsa (WebSerial no
// existe en CI) y no hay gateway encendido (ver equipos-simulado.ts).
import { expect, test } from '@playwright/test';
import { bascula } from './equipos-simulado';

test.use({ storageState: '.auth/admin.json' });

/** Código único por corrida y por navegador (el servidor real no acepta repetidos). */
const codigo = (prefijo: string, proyecto: string) => `${prefijo}-${proyecto.replace(/[^a-z]/gi, '').slice(0, 6).toUpperCase()}${Date.now().toString(36).toUpperCase()}`;

test('impresora de red: preguntas, registro con token una vez, instrucciones del gateway y Equipos', async ({ page }, info) => {
  // La prueba real espera hasta 10 s a que el equipo conteste.
  test.setTimeout(60_000);
  const code = codigo('IMP', info.project.name);
  await page.goto('/equipos/conectar');
  await expect(page.getByRole('heading', { level: 1, name: 'Conectar un equipo' })).toBeVisible();

  // Paso 1: tarjeta con dibujo.
  const siguiente = page.getByRole('button', { name: 'Siguiente', exact: true });
  await expect(siguiente).toBeDisabled();
  const impresora = page.getByRole('radio', { name: /Impresora de etiquetas/ });
  await impresora.check();
  await expect(impresora).toBeChecked();
  await siguiente.click();

  // Paso 2: "No sé" explica cómo averiguarlo sin avanzar; "Sí" elige red (tcp).
  await expect(page.getByRole('heading', { level: 2, name: /Paso 2 de 5/ })).toBeFocused();
  await page.getByRole('button', { name: 'No sé' }).click();
  await expect(page.getByText(/hoja de configuración/i).last()).toBeVisible();
  await page.getByRole('button', { name: 'Sí, tiene IP' }).click();
  await expect(page.getByText(/Hace falta el gateway/)).toBeVisible();
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();

  // Paso 3: sin datos marca los errores y lleva el foco al primero.
  await expect(page.getByRole('heading', { level: 2, name: /Paso 3 de 5/ })).toBeFocused();
  await expect(page.getByLabel('Puerto')).toHaveValue('9100'); // el puerto de costumbre de las impresoras
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect(page.getByLabel('Nombre')).toBeFocused();
  await expect(page.getByLabel('Nombre')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Dirección IP')).toHaveAttribute('aria-invalid', 'true');
  await page.getByLabel('Nombre').fill('Impresora de empaque e2e');
  await page.getByLabel('Código').fill(code);
  await page.getByLabel('Dirección IP').fill('192.168.50.10');
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();

  // Paso 4: registrar y ver el token una sola vez, con botón copiar y los pasos del gateway.
  await expect(page.getByRole('heading', { level: 2, name: /Paso 4 de 5/ })).toBeFocused();
  await page.getByRole('button', { name: 'Registrar equipo' }).click();
  const token = page.getByLabel('Token del equipo');
  await expect(token).toBeVisible();
  expect((await token.inputValue()).length).toBeGreaterThan(8);
  await expect(page.getByRole('button', { name: 'Copiar' })).toBeVisible();
  await expect(page.getByText(/única vez que se muestra/)).toBeVisible();
  // La configuración del gateway, en el formato que de verdad lee (gateway.yaml + variable con el token).
  const yaml = page.getByTestId('gateway-yaml');
  await expect(yaml).toContainText(`codigo: "${code}"`);
  await expect(yaml).toContainText('adaptador: zpl-tcp');
  await expect(yaml).toContainText('host: "192.168.50.10"');
  const tokenEnv = `ALMACEN_TOKEN_${code.replace(/[^A-Z0-9]+/g, '_')}`;
  await expect(yaml).toContainText(`token_env: ${tokenEnv}`);
  await expect(yaml).not.toContainText(await token.inputValue()); // el token nunca va en el archivo
  await expect(page.getByText(`export ${tokenEnv}=`)).toBeVisible();
  await page.getByRole('button', { name: 'Siguiente: probar' }).click();

  // Paso 5: sin gateway encendido, el servidor real espera 10 s y contesta que
  // nadie recogió la prueba; la pantalla dice qué revisar en palabras simples.
  await expect(page.getByRole('heading', { level: 2, name: /Paso 5 de 5/ })).toBeFocused();
  await page.getByRole('button', { name: 'Probar ahora' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Probando' })).toBeVisible();
  const fallo = page.getByRole('alert').filter({ hasText: 'Todavía no' });
  await expect(fallo).toContainText(/gateway/, { timeout: 20_000 });
  await expect(fallo).toContainText(/no ha recogido la prueba/);
  await page.getByRole('button', { name: 'Probar después' }).click();
  await expect(page.getByText(/quedó registrado sin probar/)).toBeVisible();

  // En Equipos aparece sin señal, con su detalle y actividad.
  await page.getByRole('link', { name: 'Ver equipos' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Equipos' })).toBeVisible();
  await page.getByRole('button', { name: `Ver ${code}` }).click();
  await expect(page.getByRole('heading', { level: 2, name: new RegExp(code) })).toBeFocused();
  await expect(page.getByText('Sin señal').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Actividad reciente' })).toBeVisible();
});

test('báscula USB directa al navegador: lee el peso y dice Listo', async ({ page }, info) => {
  await bascula(page);
  await page.goto('/equipos/conectar');
  await page.getByRole('radio', { name: /^Báscula/ }).check();
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await page.getByRole('button', { name: 'Con cable USB a esta computadora' }).click();
  await expect(page.getByText(/No hay que instalar nada/)).toBeVisible();
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await page.getByLabel('Nombre').fill('Báscula de empaque e2e');
  await page.getByLabel('Código').fill(codigo('BASC', info.project.name));
  await expect(page.getByLabel('Velocidad')).toHaveValue('9600');
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await page.getByRole('button', { name: 'Registrar equipo' }).click();
  // En el navegador no hace falta token: queda guardado en un desplegable.
  await expect(page.getByText(/no necesita instalar nada/)).toBeVisible();
  await page.getByRole('button', { name: 'Siguiente: probar' }).click();
  await page.getByRole('button', { name: 'Conectar báscula' }).click();
  await expect(page.getByTestId('peso-prueba')).toHaveText('1.250 kg');
  await expect(page.getByRole('status').filter({ hasText: 'Listo: la báscula marca 1.250 kg' })).toBeVisible();
  await page.getByRole('button', { name: 'Terminar' }).click();
  await expect(page.getByText(/Listo\. Báscula de empaque e2e quedó conectado/)).toBeVisible();
  // El indicador de la pistola muestra la báscula conectada en esta pantalla.
  await page.goto('/rf');
  await page.getByText('Conectar escáner o báscula a esta pantalla').click();
  await page.getByRole('button', { name: 'Báscula USB' }).click();
  await expect(page.getByTestId('peso-bascula').first()).toContainText('1.250 kg');
});

test('sin WebHID ni WebSerial ni Bluetooth se ofrece el modo teclado', async ({ page }) => {
  await page.addInitScript(() => {
    for (const k of ['hid', 'serial', 'bluetooth']) Object.defineProperty(navigator, k, { configurable: true, value: undefined });
  });
  await page.goto('/rf');
  await page.getByText('Conectar escáner o báscula a esta pantalla').click();
  await expect(page.getByText(/pon el escáner en modo teclado/)).toBeVisible();
});
