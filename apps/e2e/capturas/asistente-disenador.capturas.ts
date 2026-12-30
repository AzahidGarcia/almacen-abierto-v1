// Capturas de cada función del asistente (chatbot) y del diseñador, para el
// README y sus manuales (docs/manuales/chatbot.md y docs/manuales/disenador.md).
//
// Solo en la variante estándar. Cada prueba recorre una función como lo haría
// una persona (por rol y nombre accesible, nunca por clase CSS) y falla si la
// API respondió con error o si no apareció lo que la captura debe enseñar.
//
// El asistente usa el proveedor simulado (AI_PROVIDER=simulado): no sale nada
// a internet. Las capturas de producción y de pruebas se toman en dos
// servidores extra sobre la misma base (SERVIDORES_ASISTENTE en variantes.ts),
// porque el asistente se porta distinto en cada ambiente.
//
// Lo que cambia datos se deja como estaba: el movimiento que ejecuta el
// asistente es de 1 pieza en el almacén REF (no sale en otras capturas), y lo
// que se publica en el diseñador se regresa a lo de fábrica al terminar. Cada
// tamaño usa un flujo y un comando distintos para no chocar entre sí cuando
// corren al mismo tiempo.
import type { APIRequestContext, Locator, Page } from '@playwright/test';
import { CAPTURAS_ASISTENTE, CAPTURAS_DISENADOR } from './recorrido';
import { ALMACEN_ASISTENTE, SERVIDORES_ASISTENTE, VARIANTES } from './variantes';
import { comoAdmin, expect } from './fixtures';
import { elegirAlmacen, foto as fotoComun, vigilar } from './comun';

type Nombre = (typeof CAPTURAS_ASISTENTE)[number] | (typeof CAPTURAS_DISENADOR)[number];
/** Igual que foto() de comun.ts, pero solo acepta nombres de la lista de recorrido.ts. */
const foto = (page: Page, variante: string, tamano: string, nombre: Nombre, completa = false) => fotoComun(page, variante, tamano, nombre, completa);

const CSRF = { 'x-almacen-csrf': '1' };
const PRUEBAS = SERVIDORES_ASISTENTE.pruebas.url;
const PRODUCCION = SERVIDORES_ASISTENTE.produccion.url;

/** Flujo de la pistola y comando que edita cada tamaño (no chocan si corren a la vez). */
const POR_TAMANO: Record<string, { flujo: string; flowId: string; comando: string; proceso: string }> = {
  escritorio: { flujo: 'Cerrar tarima', flowId: 'lpn_close', comando: 'lpn.close', proceso: 'Devoluciones' },
  tableta: { flujo: 'Desarmar tarima', flowId: 'lpn_dismantle', comando: 'lpn.dismantle', proceso: 'Traspasos' },
};

async function consultar(api: APIRequestContext, base: string, nombre: string, entrada: unknown) {
  const r = await api.post(`${base}/api/queries/${nombre}`, { data: { input: entrada }, headers: CSRF });
  return ((await r.json().catch(() => ({}))) as { result?: unknown }).result;
}

/**
 * Una existencia para mover en el almacén del asistente: artículo sin lote,
 * serie ni tarima, con al menos 2 libres, y otra ubicación donde ya está el
 * mismo artículo (así el destino lo acepta sin reglas de mezcla).
 */
async function existenciaParaMover(api: APIRequestContext) {
  const filas = ((await consultar(api, PRODUCCION, 'view.inventory', { warehouseCode: ALMACEN_ASISTENTE, limit: 500 })) ?? []) as Record<string, unknown>[];
  const libres = filas.filter((r) => r.status === 'available' && Number(r.free_qty) >= 2 && !r.lot_code && !r.lpn_code && !r.serial);
  for (const origen of libres) {
    const destino = filas.find((r) => r.sku === origen.sku && r.location_code !== origen.location_code);
    if (destino) return { sku: String(origen.sku), desde: String(origen.location_code), hacia: String(destino.location_code) };
  }
  throw new Error(`No encontré en ${ALMACEN_ASISTENTE} un artículo sin lote en dos ubicaciones para que el asistente proponga moverlo. Revisa la siembra estándar (pnpm db:seed).`);
}

// ---------------------------------------------------------------------
// Asistente (chatbot)
// ---------------------------------------------------------------------

/** Abre el panel del asistente en una pantalla del servidor indicado. */
async function abrirAsistente(page: Page, servidor: string) {
  await elegirAlmacen(page, ALMACEN_ASISTENTE);
  await page.goto(`${servidor}/inventario`);
  await page.locator('h1').first().waitFor();
  // exact: el botón "Cerrar el asistente" del panel también contiene la palabra.
  await page.getByRole('button', { name: 'Asistente', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Asistente' });
  // El aviso de reglas sale cuando ya llegó el estado (proveedor y límites).
  await expect(panel.getByText(/Usa tus permisos y nunca ejecuta nada sin tu confirmación/)).toBeVisible();
  return { panel, log: page.getByRole('log', { name: 'Conversación con el asistente' }) };
}

/** Elige "Qué necesitas", escribe el mensaje, lo manda y espera la respuesta. */
async function enviar(page: Page, log: Locator, modo: string, texto: string) {
  const respuestas = log.getByText('Asistente:', { exact: true });
  const antes = await respuestas.count();
  await page.getByLabel('Qué necesitas').selectOption(modo);
  await page.getByLabel(/^Mensaje/).fill(texto);
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(respuestas).toHaveCount(antes + 1, { timeout: 20_000 });
}

comoAdmin.describe('asistente', () => {
  comoAdmin.skip(({ variante }) => variante !== 'estandar', 'el asistente se captura solo en la variante estándar');

  comoAdmin('pregunta, propuesta, CONFIRMAR y resultado (producción)', async ({ page, variante, tamano }) => {
    comoAdmin.setTimeout(120_000);
    const revisar = vigilar(page);
    const mover = await existenciaParaMover(page.request);
    const { log } = await abrirAsistente(page, PRODUCCION);
    await foto(page, variante, tamano, 'chatbot-panel');

    // Pregunta por datos: elige una consulta de solo lectura y resume.
    await enviar(page, log, 'consulta', `¿Cuánto ${mover.sku} hay?`);
    await expect(log).toContainText('Encontré');
    await foto(page, variante, tamano, 'chatbot-pregunta');

    // Propuesta: el comando con su ensayo (vista previa) y UN botón.
    await enviar(page, log, 'accion', `mueve 1 ${mover.sku} de ${mover.desde} a ${mover.hacia}`);
    await expect(log.getByRole('heading', { name: /Propuesta: inventory\.move/ })).toBeVisible();
    await expect(log).toContainText('Ensayo sin guardar: salió bien.');
    await log.getByText('Ver la entrada exacta del comando').click();
    await log.getByRole('heading', { name: /Propuesta: inventory\.move/ }).scrollIntoViewIfNeeded();
    await foto(page, variante, tamano, 'chatbot-propuesta');

    // En producción el botón queda apagado hasta escribir CONFIRMAR.
    const ejecutar = log.getByRole('button', { name: 'Ejecutar inventory.move' });
    await expect(ejecutar).toBeDisabled();
    await log.getByLabel(/escribe CONFIRMAR/).fill('CONFIRMAR');
    await expect(ejecutar).toBeEnabled();
    await foto(page, variante, tamano, 'chatbot-confirmar');

    await ejecutar.click();
    await expect(log).toContainText('Listo: se ejecutó inventory.move');
    await foto(page, variante, tamano, 'chatbot-ejecutado');

    const errores = await revisar();
    expect(errores, `asistente: hubo errores:\n  ${errores.join('\n  ')}`).toEqual([]);
  });

  comoAdmin('rastrear un error con su código de rastreo', async ({ page, variante, tamano }) => {
    comoAdmin.setTimeout(90_000);
    const mover = await existenciaParaMover(page.request);
    // Un movimiento que el servidor rechaza a propósito (pide más de lo que hay).
    // Va por page.request, fuera de la pantalla: su error no cuenta en vigilar().
    const fallo = await page.request.post(`${PRODUCCION}/api/commands/inventory.move`, {
      data: { input: { warehouseCode: ALMACEN_ASISTENTE, sku: mover.sku, fromLocationCode: mover.desde, toLocationCode: mover.hacia, qty: 999_999 } },
      headers: CSRF,
    });
    expect(fallo.status(), 'el movimiento de más debía rechazarse').toBe(409);
    const traza = fallo.headers()['x-trace-id'];
    expect(traza, 'la respuesta del error no trajo x-trace-id').toBeTruthy();

    const revisar = vigilar(page);
    const { log } = await abrirAsistente(page, PRODUCCION);
    await enviar(page, log, 'error', `¿Por qué falló mi último movimiento? Código de rastreo ${traza}`);
    await expect(log).toContainText('El último error fue en');
    await expect(log).toContainText('view.trace'); // siguió la traza (view.errors y view.trace)
    await foto(page, variante, tamano, 'chatbot-error-traza');

    const errores = await revisar();
    expect(errores, `asistente: hubo errores:\n  ${errores.join('\n  ')}`).toEqual([]);
  });

  comoAdmin('pruebas de escenarios en pruebas (descripción y matriz)', async ({ page, variante, tamano }) => {
    comoAdmin.setTimeout(120_000);
    const m = await existenciaParaMover(page.request);
    const entrada = (qty: number) => JSON.stringify({ warehouseCode: ALMACEN_ASISTENTE, sku: m.sku, fromLocationCode: m.desde, toLocationCode: m.hacia, qty });
    const revisar = vigilar(page);
    const { log } = await abrirAsistente(page, PRUEBAS);

    // Desde una descripción (líneas Escenario / Paso / Espera).
    await enviar(page, log, 'escenarios', [
      'Escenario: Mover más de lo que hay', `Paso: inventory.move ${entrada(999_999)}`, 'Espera: error saldo',
      'Escenario: Mover una pieza', `Paso: inventory.move ${entrada(1)}`, 'Espera: ok',
    ].join('\n'));
    await correrPlan(log);
    await foto(page, variante, tamano, 'chatbot-escenarios-descripcion');

    // Desde una matriz CSV (como sale de Excel). {{sku}} toma el valor de "datos".
    const csv = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const datos = csv(JSON.stringify({ sku: m.sku }));
    const conSku = (desde: string, qty: number) => csv(JSON.stringify({ warehouseCode: ALMACEN_ASISTENTE, sku: '{{sku}}', fromLocationCode: desde, toLocationCode: m.hacia, qty }));
    await enviar(page, log, 'escenarios', [
      'escenario,datos,paso,comando,entrada,esperado,mensaje',
      `Mover de más,${datos},1,inventory.move,${conSku(m.desde, 999_999)},error,saldo`,
      `Ubicación que no existe,${datos},1,inventory.move,${conSku('NO-EXISTE', 1)},error,`,
    ].join('\n'));
    await correrPlan(log);
    await foto(page, variante, tamano, 'chatbot-escenarios-matriz');

    const errores = await revisar();
    expect(errores, `asistente: hubo errores:\n  ${errores.join('\n  ')}`).toEqual([]);
  });

  comoAdmin('pruebas de escenarios bloqueadas en producción', async ({ page, variante, tamano }) => {
    comoAdmin.setTimeout(90_000);
    const m = await existenciaParaMover(page.request);
    const revisar = vigilar(page);
    const { log } = await abrirAsistente(page, PRODUCCION);
    await enviar(page, log, 'escenarios', [
      'Escenario: Mover una pieza',
      `Paso: inventory.move ${JSON.stringify({ warehouseCode: ALMACEN_ASISTENTE, sku: m.sku, fromLocationCode: m.desde, toLocationCode: m.hacia, qty: 1 })}`,
      'Espera: ok',
    ].join('\n'));
    const plan = log.getByRole('region', { name: 'Plan de pruebas de escenarios' }).last();
    await expect(plan).toContainText('ambiente de producción');
    await expect(plan.getByRole('button', { name: /^Correr/ })).toBeDisabled();
    await foto(page, variante, tamano, 'chatbot-escenarios-produccion');

    const errores = await revisar();
    expect(errores, `asistente: hubo errores:\n  ${errores.join('\n  ')}`).toEqual([]);
  });
});

/** Corre el último plan de escenarios del chat y espera su reporte (todos deben pasar). */
async function correrPlan(log: Locator) {
  const plan = log.getByRole('region', { name: 'Plan de pruebas de escenarios' }).last();
  await expect(plan).toContainText('Ambiente de pruebas.');
  await plan.getByRole('button', { name: /^Correr \d+ escenario/ }).click();
  await expect(plan).toContainText(/(\d+) de \1 pasaron/, { timeout: 20_000 });
}

// ---------------------------------------------------------------------
// Diseñador
// ---------------------------------------------------------------------

/** Abre el diseñador en la pestaña indicada (si la pantalla tiene pestañas). */
async function abrirDisenador(page: Page, ruta = '/disenador') {
  await elegirAlmacen(page, VARIANTES.estandar!.almacen);
  await page.goto(ruta);
  await page.locator('h1').first().waitFor();
}

/** Toca una pestaña por su nombre si existe (la de la pistola puede ser la única). */
async function pestana(page: Page, nombre: string) {
  const tab = page.getByRole('tab', { name: nombre, exact: true });
  if (await tab.count()) await tab.first().click();
}

/**
 * Hace un cambio en el editor de flujos y espera la revisión que el servidor
 * hace sola (flow.validate, medio segundo después del último cambio), para que
 * la captura ya muestre lo que señaló.
 */
async function conRevision(page: Page, cambio: () => Promise<void>) {
  const revision = page.waitForResponse((r) => r.url().includes('/api/commands/flow.validate'));
  await cambio();
  await revision;
}

/** Abre un flujo de la pistola de la lista "Flujos" y espera su diagrama. */
async function abrirFlujo(page: Page, titulo: string) {
  // El botón dice "<título> de fábrica" (u "de la organización"): se busca por el inicio exacto.
  await page.getByRole('navigation', { name: 'Flujos' }).getByRole('button', { name: new RegExp(`^${titulo} de`) }).click();
  await expect(page.getByRole('list', { name: `Pasos de ${titulo}` })).toBeVisible();
}

comoAdmin.describe('diseñador', () => {
  comoAdmin.skip(({ variante, tamano }) => variante !== 'estandar' || tamano === 'celular', 'el diseñador se captura en la variante estándar, en escritorio y tableta');

  comoAdmin('pistola: lista, diagrama, agregar, mover y revisión', async ({ page, variante, tamano }) => {
    comoAdmin.setTimeout(120_000);
    const revisar = vigilar(page);
    await abrirDisenador(page);
    await pestana(page, 'Pistola (RF)');
    await expect(page.getByRole('navigation', { name: 'Flujos' }).getByRole('button').first()).toBeVisible();
    await foto(page, variante, tamano, 'disenador-rf-flujos');

    // Diagrama completo del flujo "Mover" (nada se guarda en esta prueba).
    // Se espera su primera revisión para que la captura muestre el resultado real.
    await conRevision(page, () => abrirFlujo(page, 'Mover'));
    const sinProblemas = page.getByText(/Sin problemas: el flujo está bien armado/);
    await expect(sinProblemas).toBeVisible();
    await foto(page, variante, tamano, 'disenador-rf-diagrama', true);

    // Agregar un paso: queda abierto su formulario para elegir el campo. Mientras
    // el campo no exista en el comando, la revisión lo cuenta como error.
    await conRevision(page, () => page.getByRole('button', { name: 'Agregar paso después del paso 4' }).click());
    const nuevo = page.getByRole('group', { name: 'Configurar el paso 5' });
    await expect(nuevo).toBeVisible();
    await expect(page.getByRole('heading', { name: /por corregir/ })).toBeVisible();
    await nuevo.scrollIntoViewIfNeeded();
    await foto(page, variante, tamano, 'disenador-rf-agregar-paso');
    await page.getByRole('button', { name: 'Descartar cambios' }).click();
    await expect(sinProblemas).toBeVisible();

    // Mover un paso con el botón (sin arrastrar): el foco se queda en el paso.
    await conRevision(page, () => page.getByRole('button', { name: 'Bajar paso 1: Escanea la ubicación origen' }).click());
    const movido = page.getByRole('button', { name: 'Subir paso 2: Escanea la ubicación origen' });
    await expect(movido).toBeVisible();
    await movido.scrollIntoViewIfNeeded();
    await foto(page, variante, tamano, 'disenador-rf-mover-pasos');
    await page.getByRole('button', { name: 'Descartar cambios' }).click();
    await expect(sinProblemas).toBeVisible();

    // Revisión: sin el paso del destino, el comando no tiene lo que pide.
    await conRevision(page, () => page.getByRole('button', { name: /Quitar paso \d+: Escanea la ubicación destino/ }).click());
    const choque = page.getByText(/pide "toLocationCode" y ningún paso lo captura/).first();
    await expect(choque).toBeVisible();
    await expect(page.getByRole('button', { name: 'Guardar borrador' })).toBeDisabled();
    await choque.scrollIntoViewIfNeeded();
    await foto(page, variante, tamano, 'disenador-rf-revision');
    await page.getByRole('button', { name: 'Descartar cambios' }).click();

    const errores = await revisar();
    expect(errores, `diseñador: hubo errores:\n  ${errores.join('\n  ')}`).toEqual([]);
  });

  comoAdmin('pistola: guardar borrador, publicar, versiones y regresar', async ({ page, variante, tamano }) => {
    comoAdmin.setTimeout(120_000);
    const { flujo, flowId } = POR_TAMANO[tamano]!;
    const revisar = vigilar(page);
    await abrirDisenador(page);
    await pestana(page, 'Pistola (RF)');
    await conRevision(page, () => abrirFlujo(page, flujo));

    // Cambia solo el texto del primer paso (no cambia qué se captura).
    await page.getByRole('group', { name: 'Acciones del paso 1', exact: true }).getByRole('button', { name: 'Configurar' }).click();
    // Sin esperar la revisión: si un intento anterior dejó este mismo texto, no
    // hay cambio y no habría revisión que esperar. Guardar revisa de todos modos.
    await page.getByLabel('Texto que ve la persona').fill('Escanea la etiqueta de la tarima (LPN)');
    await expect(page.getByText(/Sin problemas: el flujo está bien armado/)).toBeVisible();
    const guardar = page.getByRole('button', { name: 'Guardar borrador' });
    await expect(guardar).toBeEnabled();
    await guardar.click();
    const publicar = page.getByRole('button', { name: /^Publicar borrador v\d+/ });
    await expect(publicar).toBeEnabled();
    await publicar.scrollIntoViewIfNeeded();
    await foto(page, variante, tamano, 'disenador-rf-borrador');

    await publicar.click();
    await expect(page.getByRole('heading', { name: /versión \d+ publicada/ })).toBeVisible();
    await foto(page, variante, tamano, 'disenador-rf-publicar');

    // Versiones: se escribe el motivo y se regresa a lo de fábrica.
    await page.getByRole('tab', { name: 'Versiones' }).click();
    await page.getByLabel('Motivo para volver atrás').fill('Era una prueba: se regresa a lo de fábrica');
    const regresar = page.getByRole('button', { name: 'Volver a lo de fábrica (o al de la organización)' });
    await expect(regresar).toBeEnabled();
    await foto(page, variante, tamano, 'disenador-rf-versiones');
    await regresar.click();
    // La pistola vuelve a usar el flujo de fábrica.
    await expect.poll(async () => {
      const flujos = ((await consultar(page.request, '', 'view.flows', {})) ?? []) as { id: string; origen: string }[];
      return flujos.find((f) => f.id === flowId)?.origen;
    }, { message: `el flujo ${flowId} debía regresar a lo de fábrica` }).toBe('fabrica');
    await foto(page, variante, tamano, 'disenador-rf-regresar');

    const errores = await revisar();
    expect(errores, `diseñador: hubo errores:\n  ${errores.join('\n  ')}`).toEqual([]);
  });

  comoAdmin('comandos: macro y textos', async ({ page, variante, tamano }) => {
    comoAdmin.setTimeout(90_000);
    const { comando } = POR_TAMANO[tamano]!;
    const revisar = vigilar(page);
    await abrirDisenador(page);
    await pestana(page, 'Pistola (RF)');

    // Macro: un paso (lpn.close) con la tarima como dato que se pide al correr. Solo se revisa.
    await page.getByRole('tab', { name: 'Comandos compuestos' }).click();
    await page.getByLabel('Código', { exact: true }).fill('cerrar_tarima_medida');
    await page.getByLabel('Nombre', { exact: true }).first().fill('Cerrar tarima medida');
    await page.getByLabel('Para qué sirve').fill('Cierra la tarima que se escanea, en el almacén ALI.');
    await page.getByRole('button', { name: 'Agregar dato' }).click();
    await page.getByLabel('Nombre', { exact: true }).last().fill('tarima');
    await page.getByLabel('Texto', { exact: true }).fill('Tarima');
    await page.getByLabel('Comando', { exact: true }).selectOption('lpn.close');
    // lpn.close pide warehouseCode y lpnCode (en ese orden): el primero fijo, el segundo del dato.
    await page.getByLabel('Valor', { exact: true }).first().fill(VARIANTES.estandar!.almacen);
    await page.getByLabel('De dónde sale').nth(1).selectOption('param');
    await page.getByLabel('Dato', { exact: true }).selectOption('tarima');
    await page.getByRole('button', { name: 'Revisar', exact: true }).click();
    await expect(page.getByText('Sin problemas.', { exact: true })).toBeVisible();
    await foto(page, variante, tamano, 'disenador-macros', true);

    // Textos: etiqueta y ayuda propias de un comando; se publican y se regresan a los de fábrica.
    await page.getByRole('tab', { name: 'Textos de comandos' }).click();
    await page.getByLabel('Comando', { exact: true }).selectOption(comando);
    await page.getByLabel('Etiqueta').fill(comando === 'lpn.close' ? 'Cerrar tarima (con medidas)' : 'Desarmar tarima (con motivo)');
    await page.getByLabel('Ayuda').fill('Mide la altura y pesa la tarima antes de cerrarla o desarmarla.');
    await page.getByRole('button', { name: 'Publicar textos' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Hecho.' }).first()).toBeVisible();
    await foto(page, variante, tamano, 'disenador-textos');
    await page.getByRole('button', { name: 'Volver a los de fábrica' }).click();
    await expect(page.getByRole('button', { name: 'Volver a los de fábrica' })).toHaveCount(0);

    const errores = await revisar();
    expect(errores, `diseñador: hubo errores:\n  ${errores.join('\n  ')}`).toEqual([]);
  });

  // Pestaña "Procesos del sistema": se escribe contra el contrato de pantalla de
  // la ola 8 (lista "Procesos", región "Diagrama del proceso", panel "Pasos del
  // proceso", botones Revisar / Guardar borrador / Publicar y región "Revisión").
  comoAdmin('procesos del sistema: lista, Recepción, agregar, revisión y publicar', async ({ page, variante, tamano }) => {
    comoAdmin.setTimeout(120_000);
    const { proceso } = POR_TAMANO[tamano]!;
    const revisar = vigilar(page);
    await abrirDisenador(page, '/disenador?vista=procesos');
    const lista = page.getByRole('listbox', { name: 'Procesos' });
    await expect(lista.getByRole('option', { name: 'Recepción' })).toBeVisible();
    await foto(page, variante, tamano, 'disenador-procesos-lista');

    await lista.getByRole('option', { name: 'Recepción' }).click();
    await expect(page.getByRole('region', { name: 'Diagrama del proceso' })).toBeVisible();
    await foto(page, variante, tamano, 'disenador-procesos-recepcion', true);

    // Agregar una etapa nueva: primero se elige su comando (el botón
    // "Agregar paso" está apagado hasta entonces); la revisión la comenta.
    const pasos = page.getByLabel('Pasos del proceso');
    const comando = pasos.getByLabel('Comando del paso nuevo');
    const opciones = await comando.locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value).filter(Boolean));
    await comando.selectOption(opciones[0]!);
    await pasos.getByRole('button', { name: /^Agregar paso/ }).first().click();
    await foto(page, variante, tamano, 'disenador-procesos-agregar');

    await page.getByRole('button', { name: 'Revisar', exact: true }).click();
    const revision = page.getByRole('status', { name: 'Revisión' });
    await expect(revision).toBeVisible();
    await expect(revision).not.toBeEmpty();
    await revision.scrollIntoViewIfNeeded();
    await foto(page, variante, tamano, 'disenador-procesos-revision');

    // Publicar otro proceso tal como está (no cambia lo que corre). Se vuelve
    // a abrir la página para dejar atrás la etapa agregada sin guardar.
    await abrirDisenador(page, '/disenador?vista=procesos');
    await page.getByRole('listbox', { name: 'Procesos' }).getByRole('option', { name: proceso }).click();
    await expect(page.getByRole('region', { name: 'Diagrama del proceso' })).toBeVisible();
    // .first(): el botón puede decir también la versión ("Publicar borrador v2").
    const guardar = page.getByRole('button', { name: /^Guardar borrador/ }).first();
    await expect(guardar).toBeEnabled();
    await guardar.click();
    // Antes de publicar se revisa: si hay avisos (por ejemplo eventos que nadie
    // lee), se marca "Revisé el aviso…" o "Revisé los {n} avisos…", como haría la persona.
    await page.getByRole('button', { name: 'Revisar', exact: true }).click();
    // Se espera el resultado de la revisión (la casilla de avisos o "Sin
    // problemas") antes de decidir: contar la casilla demasiado pronto la daba
    // por ausente y Publicar se quedaba apagado.
    const aviso = page.getByRole('checkbox', { name: /^Revisé (el aviso|los)/ });
    await expect(aviso.or(page.getByText('Sin problemas: el proceso está bien armado.'))).toBeVisible();
    if (await aviso.isVisible()) await aviso.check();
    const publicar = page.getByRole('button', { name: /^Publicar/ }).first();
    await expect(publicar).toBeEnabled();
    await publicar.click();
    await page.waitForLoadState('networkidle');
    await foto(page, variante, tamano, 'disenador-procesos-publicar');

    const errores = await revisar();
    expect(errores, `diseñador (procesos): hubo errores:\n  ${errores.join('\n  ')}`).toEqual([]);
  });
});
