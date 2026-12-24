// Accesibilidad (meta: WCAG 2.2 AA) con axe-core, el motor de Deque.
//
// Recorre las pantallas principales, incluida la pistola RF, y falla si axe
// encuentra violaciones de impacto "serio" o "crítico" de WCAG 2.0/2.1/2.2
// A y AA. Además revisa con teclado, con letra al 200 % y el aviso de sesión.
//
// Si alguna regla todavía no se puede cumplir, va en EXCEPCIONES con su
// motivo: aparece como anotación en el reporte de Playwright (no se oculta
// en silencio) y se debe quitar cuando se arregle.
// Al final, la misma revisión con un tema "radical" (docs/temas/radical.json)
// demuestra que cambiar la apariencia no rompe flujos ni accesibilidad.
// Manual: docs/manuales/accesibilidad.md y docs/manuales/temas.md.
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, request as pwRequest, test, type Page } from '@playwright/test';
import { CSRF, accionesDelPaso, flujoDePiso, flujosDePiso, pasoRf } from './helpers';
import { bascula } from './equipos-simulado';

/** Reglas de WCAG 2.0, 2.1 y 2.2 en niveles A y AA (sin "best-practice"). */
const ETIQUETAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/**
 * Excepciones conocidas: regla de axe, en qué pantalla (o todas) y por qué.
 * Hoy no hay ninguna. Para agregar una, escribe el motivo y el plan para
 * quitarla; la prueba la reporta como anotación en cada corrida.
 */
const EXCEPCIONES: { regla: string; pantalla?: RegExp; motivo: string }[] = [];

/** Corre axe en la pantalla actual y falla con lo serio o crítico que no esté en EXCEPCIONES. */
async function revisar(page: Page, donde: string) {
  // Espera a que la pantalla termine de cargar datos para revisar lo que ve la persona.
  await page.waitForLoadState('networkidle');
  const res = await new AxeBuilder({ page }).withTags(ETIQUETAS).analyze();
  const graves = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  const pendientes = [];
  for (const v of graves) {
    const exc = EXCEPCIONES.find((e) => e.regla === v.id && (!e.pantalla || e.pantalla.test(donde)));
    if (exc) test.info().annotations.push({ type: 'excepción de accesibilidad', description: `${donde}: ${v.id} — ${exc.motivo}` });
    else pendientes.push(v);
  }
  const detalle = pendientes
    .map((v) => `• [${v.impact}] ${v.id}: ${v.help}\n  ${v.helpUrl}\n${v.nodes.slice(0, 5).map((n) => `    ${n.target.join(' ')} → ${n.failureSummary?.split('\n').join(' ')}`).join('\n')}`)
    .join('\n');
  expect(pendientes, `${donde}: violaciones WCAG 2.2 AA serias o críticas\n${detalle}`).toEqual([]);
}

/** Lo que se toca en la pistola y mide menos de 44 × 44 px (debe quedar vacío). */
async function objetivosChicos(page: Page): Promise<string[]> {
  // Todo lo que se toca dentro del contenido (en la pistola, el contenido es la pantalla RF).
  return page.getByRole('main').evaluate((main) =>
    [...main.querySelectorAll<HTMLElement>('button, input, select, a')]
      .filter((el) => el.offsetParent !== null)
      .map((el) => ({ el: el.outerHTML.slice(0, 80), r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 44 || r.height < 44)
      .map(({ el, r }) => `${Math.round(r.width)}×${Math.round(r.height)} ${el}`),
  );
}

/** Falla si la página es más ancha que la pantalla (scroll horizontal). */
async function sinDesborde(page: Page, donde: string) {
  const { scroll, ancho } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, ancho: window.innerWidth }));
  expect(scroll, `${donde}: la página mide ${scroll}px y la pantalla ${ancho}px`).toBeLessThanOrEqual(ancho + 1);
}

// axe da los mismos resultados en los tres motores; para no alargar el CI se
// revisa en Chromium (escritorio y celular). Las otras pruebas de este
// archivo sí corren en los navegadores que aplican.
const soloChromium = (browserName: string) => test.skip(browserName !== 'chromium', 'axe se revisa en Chromium (escritorio y celular)');

const PANTALLAS_ADMIN: [string, RegExp][] = [
  ['/rf', /piso/i], ['/tareas', /tareas/i], ['/inventario', /inventario/i], ['/recepcion', /recepción/i], ['/pedidos', /pedidos/i],
  ['/olas', /olas/i], ['/ubicaciones', /ubicaciones/i], ['/ajustes', /ajustes/i], ['/personalizar', /personalizar/i],
  ['/auditoria', /auditoría/i], ['/reportes', /reportes armables/i], ['/roles', /roles y permisos/i], ['/comandos', /comandos/i],
  ['/perfil', /perfil/i],
];

test.describe('axe: sin sesión', () => {
  test('la pantalla de entrada', async ({ page, browserName }) => {
    soloChromium(browserName);
    await page.goto('/');
    await expect(page.getByLabel(/usuario/i)).toBeVisible();
    await revisar(page, 'entrada');
  });
});

test.describe('axe: administración', () => {
  test.use({ storageState: '.auth/admin.json' });

  test('pantallas principales', async ({ page, browserName }) => {
    soloChromium(browserName);
    test.setTimeout(180_000);
    for (const [ruta, titulo] of PANTALLAS_ADMIN) {
      await page.goto(ruta);
      await expect(page.getByRole('heading', { level: 1, name: titulo }), ruta).toBeVisible();
      await revisar(page, ruta);
    }
  });

  // Asistente "Conectar un equipo" (pantallas para no técnicos) y Equipos.
  // Contra el servidor real; solo la báscula USB es falsa (ver equipos-simulado.ts).
  test('asistente Conectar un equipo, paso por paso, y la pantalla Equipos', async ({ page, browserName }, info) => {
    soloChromium(browserName);
    test.setTimeout(120_000);
    await bascula(page);
    await page.goto('/equipos');
    await expect(page.getByRole('heading', { level: 1, name: 'Equipos' })).toBeVisible();
    await revisar(page, '/equipos');
    await page.goto('/equipos/conectar');
    await expect(page.getByRole('heading', { level: 1, name: 'Conectar un equipo' })).toBeVisible();
    await revisar(page, 'asistente: paso 1 (tarjetas)');
    await page.getByRole('radio', { name: /^Báscula/ }).check();
    await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
    await page.getByRole('button', { name: 'No sé' }).click();
    await revisar(page, 'asistente: paso 2 (pregunta y ayuda)');
    await page.getByRole('button', { name: 'Con cable USB a esta computadora' }).click();
    await revisar(page, 'asistente: paso 2 (protocolo elegido)');
    await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
    await page.getByLabel('Código').fill('');
    await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
    await expect(page.getByLabel('Nombre')).toHaveAttribute('aria-invalid', 'true');
    await revisar(page, 'asistente: paso 3 (con errores)');
    await page.getByLabel('Nombre').fill('Báscula axe');
    await page.getByLabel('Código').fill(`BASC-AXE${Date.now().toString(36).toUpperCase()}${info.project.name.length}`);
    await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
    await revisar(page, 'asistente: paso 4 (antes de registrar)');
    await page.getByRole('button', { name: 'Registrar equipo' }).click();
    await expect(page.getByText(/no necesita instalar nada/)).toBeVisible();
    await page.getByText(/Ver token/).click();
    await revisar(page, 'asistente: paso 4 (token)');
    await page.getByRole('button', { name: 'Siguiente: probar' }).click();
    await page.getByRole('button', { name: 'Conectar báscula' }).click();
    await expect(page.getByTestId('peso-prueba')).toHaveText('1.250 kg');
    await revisar(page, 'asistente: paso 5 (peso leído)');
  });

  for (const contraste of ['alto', 'alto-oscuro'] as const) {
    test(`alto contraste ${contraste}`, async ({ page, browserName }) => {
      soloChromium(browserName);
      // La preferencia se guarda en el dispositivo antes de abrir la app.
      await page.addInitScript((c) => localStorage.setItem('a11y', JSON.stringify({ contrast: c })), contraste);
      for (const ruta of ['/inventario', '/perfil', '/rf']) {
        await page.goto(ruta);
        await expect(page.locator('html')).toHaveAttribute('data-contrast', contraste);
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
        await revisar(page, `${ruta} (${contraste})`);
      }
    });
  }
});

test.describe('axe: pistola', () => {
  test.use({ storageState: '.auth/operator.json' });

  test('menú de piso, flujo Mover y error de captura', async ({ page, browserName }) => {
    soloChromium(browserName);
    await page.goto('/rf');
    await expect(flujosDePiso(page).getByRole('button').first()).toBeVisible();
    await revisar(page, 'pistola: menú');
    await page.getByRole('button', { name: 'Mover', exact: true }).click();
    const captura = page.getByLabel('captura');
    await expect(captura).toBeFocused(); // el foco queda listo para la pistola
    // El nombre accesible del campo incluye la instrucción del paso.
    await expect(captura).toHaveAttribute('aria-label', /Captura: .*ubicación/i);
    await revisar(page, 'pistola: paso 1');
    // Un error del servidor se muestra dentro de la región role=alert.
    for (const v of ['A-03', 'TOR']) {
      await captura.fill(v);
      await captura.press('Enter');
    }
    // TOR no lleva lote: la pistola ya no pregunta el lote y pasa directo a la cantidad.
    await expect(pasoRf(page)).toHaveText('Cantidad');
    for (const v of ['5', 'A-01']) {
      await captura.fill(v);
      await captura.press('Enter');
    }
    await expect(page.getByRole('alert')).toContainText(/saldo|suficiente/i);
    await revisar(page, 'pistola: error');
  });

  test('objetivos táctiles de al menos 44 × 44 px en la pistola', async ({ page }) => {
    await page.goto('/rf');
    await page.getByRole('button', { name: 'Mover', exact: true }).click();
    await expect(page.getByLabel('captura')).toBeVisible();
    const chicos = await objetivosChicos(page);
    expect(chicos, chicos.join('\n')).toEqual([]);
  });

  test('con la letra al 200 % no se pierde nada ni hay scroll horizontal', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('a11y', JSON.stringify({ textScale: 2 })));
    for (const ruta of ['/rf', '/perfil']) {
      await page.goto(ruta);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await sinDesborde(page, `${ruta} con letra al 200 %`);
    }
    await page.goto('/rf');
    await page.getByRole('button', { name: 'Mover', exact: true }).click();
    await expect(page.getByLabel('captura')).toBeVisible();
    await sinDesborde(page, 'pistola con letra al 200 %');
  });

  test('la pistola se usa solo con teclado (sin mouse ni gestos)', async ({ page, browserName, isMobile }) => {
    test.skip(isMobile || browserName === 'webkit', 'Safari no pasa por enlaces con Tab por defecto; en celular no hay teclado físico');
    await page.goto('/rf');
    await expect(flujosDePiso(page).getByRole('button').first()).toBeVisible();
    // Primer Tab: "Saltar al contenido".
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused();
    await page.keyboard.press('Enter');
    // Tab hasta el mosaico "Mover" y Enter.
    const mover = page.getByRole('button', { name: 'Mover', exact: true });
    for (let k = 0; k < 40 && !(await mover.evaluate((el) => el === document.activeElement)); k++) await page.keyboard.press('Tab');
    await expect(mover).toBeFocused();
    await page.keyboard.press('Enter');
    // Cada paso: escribir y Enter (como la pistola). TOR no lleva lote, así que
    // después del artículo sigue la cantidad (la pistola ya no pregunta el lote).
    const captura = page.getByLabel('captura');
    const prompt = pasoRf(page);
    await expect(captura).toBeFocused();
    await page.keyboard.type('A-01');
    await page.keyboard.press('Enter');
    await expect(captura).toBeFocused();
    await page.keyboard.type('TOR');
    await page.keyboard.press('Enter');
    await expect(prompt).toHaveText('Cantidad');
    await expect(captura).toBeFocused();
    // Los botones del paso también se usan con teclado: Tab hasta "Atrás" y Enter
    // regresa al artículo conservando lo capturado, con el foco listo en el campo.
    const atras = accionesDelPaso(page).getByRole('button', { name: 'Atrás' });
    for (let k = 0; k < 10 && !(await atras.evaluate((el) => el === document.activeElement)); k++) await page.keyboard.press('Tab');
    await expect(atras).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(prompt).toHaveText(/escanea el artículo/i);
    await expect(captura).toBeFocused();
    await expect(captura).toHaveValue('TOR');
    await page.keyboard.press('Enter');
    await expect(prompt).toHaveText('Cantidad');
    await expect(captura).toBeFocused();
    await page.keyboard.type('1');
    await page.keyboard.press('Enter');
    await expect(captura).toBeFocused();
    await page.keyboard.type('A-02');
    await page.keyboard.press('Enter');
    // El resultado se anuncia en la región role=status y dice qué se hizo.
    await expect(page.getByRole('status').filter({ hasText: 'Movidas 1 pzas de TOR de A-01 a A-02.' })).toBeVisible();
  });

  test('las preferencias de voz y sonido se pueden apagar y la voz empieza apagada', async ({ page }) => {
    await page.goto('/perfil');
    const seccion = page.getByRole('region', { name: 'Accesibilidad' });
    await expect(seccion).toBeVisible();
    await expect(seccion.getByLabel(/leer en voz alta/i).or(seccion.getByText(/no puede leer en voz alta/i)).first()).toBeVisible();
    const voz = seccion.getByLabel(/leer en voz alta/i);
    if (await voz.count()) await expect(voz).not.toBeChecked();
    const sonido = seccion.getByLabel(/pitido al leer/i);
    await expect(sonido).toBeChecked();
    await sonido.uncheck();
    await expect(sonido).not.toBeChecked();
    await sonido.check(); // se deja como estaba para las demás pruebas
  });
});

test.describe('tiempo de sesión ajustable', () => {
  test('avisa antes de expirar, se puede extender con un botón y pasa axe', async ({ page, browserName, baseURL }, info) => {
    // Organización con sesiones de 1 hora y una persona que pide 120 minutos de aviso:
    // el aviso aparece en cuanto entra, sin esperar.
    const admin = await pwRequest.newContext({ baseURL, storageState: '.auth/admin.json' });
    const setOrg = async (value: number) => {
      const r = await admin.post('/api/commands/setting.set', { headers: CSRF, data: { input: { key: 'security.session_hours', scopeKind: 'org', value } } });
      expect(r.ok(), await r.text()).toBeTruthy();
    };
    const username = `sesion.${info.project.name.replace(/[^a-z]/gi, '').toLowerCase()}`;
    const password = `${randomBytes(12).toString('base64url')}-Aa1`;
    const nuevo = await admin.post('/api/commands/user.create', {
      headers: CSRF, data: { input: { username, displayName: 'Prueba de sesión', password, roles: ['operator'], allWarehouses: true, mustChangePassword: false } },
    });
    expect(nuevo.ok(), await nuevo.text()).toBeTruthy();
    await setOrg(1);
    try {
      await page.goto('/');
      await page.getByLabel(/usuario/i).fill(username);
      await page.getByLabel(/contraseña/i).fill(password);
      await page.getByRole('button', { name: /entrar/i }).click();
      await expect(page.getByLabel(/contraseña/i)).toHaveCount(0);
      // La persona pide más tiempo de aviso desde su perfil.
      await page.goto('/perfil');
      await page.getByLabel(/avisarme antes de que termine la sesión/i).fill('120');
      const aviso = page.getByRole('alertdialog', { name: /tu sesión está por terminar/i });
      await expect(aviso).toBeVisible({ timeout: 15_000 });
      if (browserName === 'chromium') await revisar(page, 'aviso de sesión');
      const extendida = page.waitForResponse((r) => r.url().includes('/api/auth/session/extend') && r.ok());
      await aviso.getByRole('button', { name: 'Seguir conectado' }).click();
      await extendida;
    } finally {
      await setOrg(12);
      await admin.dispose();
    }
  });
});

// ---------------------------------------------------------------------------
// Tema "radical": la apariencia cambia por completo (oscuro, letra de máquina de
// escribir, esquinas rectas, bordes punteados y CSS propio) y los flujos y axe
// siguen pasando. Funciona porque las pruebas buscan roles, etiquetas y textos,
// no clases ni colores, y porque el validador de paquetes (lib/themePackage.ts)
// no deja que un tema toque contraste, foco, tamaños de la pistola ni avisos.
// Se prueba en este dispositivo (localStorage "tema-prueba"), sin cambiar el tema
// de la organización: las demás pruebas no se enteran. Guía: docs/manuales/temas.md.
// Para probar TU paquete con estas mismas revisiones (ruta desde apps/e2e):
//   TEMA_ARCHIVO=../../mi-tema.json pnpm --filter @almacen/e2e e2e accesibilidad --project=desktop-chromium
// ---------------------------------------------------------------------------
const RADICAL_ARCHIVO = process.env.TEMA_ARCHIVO ?? '../../docs/temas/radical.json';
const RADICAL = JSON.parse(readFileSync(RADICAL_ARCHIVO, 'utf8')) as {
  nombre: string; tema?: { background?: string }; variables?: Record<string, string>;
};
const conTemaRadical = (page: Page) => page.addInitScript((p) => localStorage.setItem('tema-prueba', p), JSON.stringify(RADICAL));

test.describe('tema radical: administración', () => {
  test.use({ storageState: '.auth/admin.json' });

  test('se carga desde Apariencia, se revisa y se prueba solo en este dispositivo', async ({ page }) => {
    await page.goto('/personalizar');
    const archivo = page.getByLabel('Archivo del paquete (.json)');
    // Un paquete que esconde las alertas se rechaza y dice por qué.
    await archivo.setInputFiles({
      name: 'malo.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ formato: 1, nombre: 'Malo', css: '[role="alert"] { display: none }' })),
    });
    await expect(page.getByRole('alert').filter({ hasText: 'nunca se oculta' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Probar solo en este dispositivo' })).toBeDisabled();
    // El radical pasa la revisión y se prueba aquí.
    await archivo.setInputFiles(RADICAL_ARCHIVO);
    await expect(page.getByRole('status').filter({ hasText: 'pasó la revisión de accesibilidad' })).toBeVisible();
    await page.getByRole('button', { name: 'Probar solo en este dispositivo' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-tema-paquete', RADICAL.nombre);
    await expect(page.getByText(/Estás viendo el tema de prueba/)).toBeVisible();
    await page.getByRole('button', { name: 'Quitar tema de prueba' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-tema-paquete', '');
  });

  test('pantallas principales con axe', async ({ page, browserName }) => {
    soloChromium(browserName);
    test.setTimeout(180_000);
    await conTemaRadical(page);
    for (const [ruta, titulo] of PANTALLAS_ADMIN) {
      await page.goto(ruta);
      await expect(page.locator('html')).toHaveAttribute('data-tema-paquete', RADICAL.nombre);
      await expect(page.getByRole('heading', { level: 1, name: titulo }), ruta).toBeVisible();
      await revisar(page, `${ruta} (tema radical)`);
    }
  });
});

test.describe('tema radical: pistola', () => {
  test.use({ storageState: '.auth/operator.json' });

  test('flujo Mover completo, axe y objetivos de 44 px', async ({ page, browserName }) => {
    soloChromium(browserName);
    await conTemaRadical(page);
    await page.goto('/rf');
    await expect(page.locator('html')).toHaveAttribute('data-tema-paquete', RADICAL.nombre);
    // La apariencia de verdad cambió (si no, la prueba no demostraría nada).
    const visto = await page.evaluate(() => ({
      fondo: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
      letra: getComputedStyle(document.body).fontFamily,
    }));
    if (RADICAL.tema?.background) expect(visto.fondo).toBe(RADICAL.tema.background);
    const letra = RADICAL.variables?.['--font']?.split(',')[0]?.replace(/['"]/g, '').trim();
    if (letra) expect(visto.letra).toContain(letra);
    await revisar(page, 'pistola: menú (tema radical)');
    await flujoDePiso(page, 'Mover').click();
    const captura = page.getByLabel('captura');
    await expect(captura).toBeFocused();
    await revisar(page, 'pistola: paso 1 (tema radical)');
    const chicos = await objetivosChicos(page);
    expect(chicos, chicos.join('\n')).toEqual([]);
    for (const v of ['A-01', 'TOR']) {
      await captura.fill(v);
      await captura.press('Enter');
    }
    await expect(pasoRf(page)).toHaveText('Cantidad');
    for (const v of ['1', 'A-02']) {
      await captura.fill(v);
      await captura.press('Enter');
    }
    await expect(page.getByRole('status').filter({ hasText: 'Movidas 1 pzas de TOR de A-01 a A-02.' })).toBeVisible();
  });
});
