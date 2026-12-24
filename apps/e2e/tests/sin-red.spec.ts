// Surtido sin red: la señal Wi-Fi se corta a mitad del surtido (pasa en
// pasillos con racks metálicos y en cámaras de refrigeración).
//
// Recorrido:
//  1. El operador abre "Surtir" con red: la terminal guarda sus tareas.
//  2. Confirma la primera tarea, pero la respuesta del servidor se pierde
//     (el servidor sí la aplicó): la terminal la guarda en su cola con la
//     MISMA llave de idempotencia y la reenvía después.
//  3. Se corta la red (context.setOffline). Sigue viendo sus tareas guardadas,
//     toma la segunda y la confirma escaneando: todo queda en cola.
//  4. Mientras tanto, otra persona (con red) toma esa segunda tarea.
//  5. Vuelve la red: la cola se manda sola. La primera tarea NO se duplica
//     (un solo movimiento de surtido) y la segunda aparece como conflicto claro.
import { expect, request as apiRequest, test, type APIRequestContext } from '@playwright/test';
import { CSRF } from './helpers';

// Sin service worker en esta prueba. La app es PWA y su service worker toma
// control de la página a los pocos segundos de abrirla; desde ese momento, en
// WebKit (y a veces en Chromium) las llamadas a la API pasan por él y page.route
// ya no las ve, así que la respuesta "perdida" de abajo nunca se simulaba.
// Playwright recomienda bloquearlo al interceptar red:
// https://playwright.dev/docs/api/class-browser#browser-new-context-option-service-workers
// La API nunca pasa por la caché del service worker (vite.config.ts), así que
// la cola sin red que se prueba aquí funciona igual con o sin él.
test.use({ storageState: '.auth/operator.json', serviceWorkers: 'block' });

let admin: APIRequestContext;
test.beforeAll(async () => {
  // Sesión del administrador por API (independiente del navegador que se queda sin red).
  admin = await apiRequest.newContext({ baseURL: 'http://localhost:8091', storageState: '.auth/admin.json', extraHTTPHeaders: CSRF });
});
test.afterAll(async () => admin?.dispose());

async function cmd(name: string, input: unknown) {
  const res = await admin.post(`/api/commands/${name}`, { data: { input } });
  const body = await res.json();
  if (!res.ok()) throw new Error(`${name}: ${JSON.stringify(body)}`);
  return body.result;
}
async function qry<T = any>(name: string, input: unknown): Promise<T> {
  const res = await admin.post(`/api/queries/${name}`, { data: { input } });
  const body = await res.json();
  if (!res.ok()) throw new Error(`${name}: ${JSON.stringify(body)}`);
  return body.result as T;
}

test('se corta la red a mitad del surtido, se sigue escaneando y al volver se sincroniza sin duplicar', async ({ page, context }, info) => {
  test.setTimeout(90_000);
  // Datos propios de esta corrida (cada navegador corre la prueba sobre la misma base).
  const s = `${info.project.name.replace(/[^a-z0-9]/gi, '').slice(0, 10).toUpperCase()}${Date.now().toString(36).toUpperCase()}`;
  const sku = `AGUA-${s}`;
  const [loc1, loc2, staging] = [`R-${s}-1`, `R-${s}-2`, `PK-${s}`];
  await cmd('zone.create', { warehouseCode: 'CDMX', code: `Z${s}`, name: 'Pasillo sin señal', kind: 'storage' });
  await cmd('location.create', { warehouseCode: 'CDMX', zoneCode: `Z${s}`, code: loc1 });
  await cmd('location.create', { warehouseCode: 'CDMX', zoneCode: `Z${s}`, code: loc2 });
  await cmd('location.create', { warehouseCode: 'CDMX', zoneCode: `Z${s}`, code: staging, role: 'staging' });
  // Agua natural 1 L, caja de 12 (producto típico de tienda de conveniencia).
  await cmd('item.create', { sku, description: 'Agua natural 1 L', uoms: [{ uom: 'CJA', factor: 12, level: 'case' }] });
  for (const loc of [loc1, loc2]) {
    await cmd('inventory.adjust', { warehouseCode: 'CDMX', locationCode: loc, sku, delta: 12, category: 'found', reasonCode: 'INICIAL' });
  }
  await cmd('order.create', { warehouseCode: 'CDMX', orderNumber: `PED-${s}`, lines: [{ sku, qty: 18 }] });
  const wave = await cmd('wave.plan', { warehouseCode: 'CDMX', stagingLocationCode: staging, orderNumbers: [`PED-${s}`] });
  await cmd('wave.release', { waveId: wave.waveId });
  const tasks = (await qry<{ id: string; from_location: string; qty: number; sku: string }[]>('view.tasks', { warehouseCode: 'CDMX', kind: 'pick', groupId: wave.waveId }));
  expect(tasks).toHaveLength(2);
  const [t1, t2] = tasks as [typeof tasks[0], typeof tasks[0]];

  // Este recorrido prueba la cola sin red tarea por tarea: se apaga la toma
  // automática de la siguiente tarea de surtido para que la segunda la tome
  // otra persona (paso 4). Con la toma automática, la terminal ya la tendría.
  await cmd('setting.set', { key: 'ui.rf_speed', scopeKind: 'warehouse', scopeCode: 'CDMX', value: { flows: { pick: { chainNextTask: false } } } });

  await page.addInitScript(() => localStorage.setItem('warehouse', 'CDMX'));
  await page.goto('/rf');
  await page.getByRole('button', { name: 'Surtir', exact: true }).click();
  const capture = page.getByLabel('captura');
  const next = async (v: string) => {
    await capture.fill(v);
    await capture.press('Enter');
  };
  const scanTask = async (t: { from_location: string; sku: string }) => {
    await next(t.from_location);
    await next(t.sku);
    // Lote y peso variable no aparecen: la tarea no trae lote y el artículo no es de peso variable.
    await capture.press('Enter'); // cantidad: ya viene la de la tarea (más de 1, así que sí se confirma)
  };

  // 1-2. Primera tarea con red, pero la respuesta se pierde en el camino.
  await page.getByRole('button', { name: new RegExp(t1.from_location) }).click();
  await page.route('**/api/commands/pick.confirm', async (route) => {
    await route.fetch(); // el servidor sí recibe y aplica
    await route.abort('internetdisconnected'); // la terminal no ve la respuesta
  }, { times: 1 });
  await scanTask(t1);
  await expect(page.getByText(/quedó guardado y se enviará solo/i)).toBeVisible();

  // 3. Se corta la red. La lista sigue ahí (copia local) y se puede seguir surtiendo.
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Atrás' }).click(); // sale a los flujos y vuelve a entrar sin red
  await page.getByRole('button', { name: 'Surtir', exact: true }).click();
  await expect(page.getByText(/Sin red: trabajas con tus tareas guardadas/)).toBeVisible();
  await expect(page.getByRole('button', { name: new RegExp(t1.from_location) })).toHaveCount(0);

  // 4. Otra persona, con red, toma la segunda tarea mientras esta terminal está sin señal.
  await cmd('task.claim', { taskId: t2.id });

  await page.getByRole('button', { name: new RegExp(t2.from_location) }).click();
  await scanTask(t2);
  await expect(page.getByText(/quedó guardado y se enviará solo/i)).toBeVisible();

  // 5. Vuelve la red: la cola se manda sola.
  await context.setOffline(false);
  const conflict = page.getByTestId('sync-conflicts');
  await expect(conflict).toBeVisible({ timeout: 30_000 });
  await expect(conflict).toContainText('Conflicto al sincronizar');
  await expect(conflict).toContainText(/otra persona/);
  await expect(page.getByText(/Sin red: trabajas con tus tareas guardadas/)).toHaveCount(0);

  // Sin duplicar: un solo movimiento de surtido para la primera tarea, ninguno para la segunda.
  const moves = await qry<{ rows: { id: number; qty: number; from_location: string }[] }>('report.run', { definition: {
    source: 'movements', columns: ['id', 'qty', 'from_location'],
    filters: [{ column: 'sku', op: 'eq', value: sku }, { column: 'movement_type', op: 'eq', value: 'pick' }],
  } });
  expect(moves.rows).toHaveLength(1);
  expect(moves.rows[0]).toMatchObject({ qty: t1.qty, from_location: t1.from_location });
  const done = await qry<{ id: string; done_qty: number }[]>('view.tasks', { warehouseCode: 'CDMX', kind: 'pick', groupId: wave.waveId, status: 'done' });
  expect(done.map((t) => t.id)).toEqual([t1.id]);
  expect(done[0]!.done_qty).toBe(t1.qty);

  // La pantalla de pendientes explica el conflicto y deja quitarlo de la lista.
  await page.goto('/pendientes');
  await expect(page.getByText(/Conflicto: otra persona ya tomó o terminó lo mismo/).first()).toBeVisible();
});
