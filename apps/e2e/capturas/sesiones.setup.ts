// Preparación de cada variante, antes de abrir el navegador:
// 1. El administrador y el operador entran con su contraseña temporal, la
//    cambian por una nueva al azar y su sesión queda guardada (.auth/).
// 2. Se revisa por la API que el almacén tenga su tema y que cada pantalla que
//    debe mostrar datos los tenga. Si algo falta, falla aquí con la lista de
//    pantallas vacías (es más claro que descubrirlo en una imagen en blanco).
// 3. En la demo estándar se enciende el asistente (ai.enabled) para sus capturas.
// No usa navegador: se puede correr en cualquier máquina con el servidor arriba.
import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import type { APIRequestContext } from '@playwright/test';
import { PANTALLAS } from './recorrido';
import { VARIANTES, clavesDe, sesionDe } from './variantes';
import { expect, test as setup } from './fixtures';

const CSRF = { 'x-almacen-csrf': '1' };

async function consultar(api: APIRequestContext, nombre: string, entrada: unknown): Promise<{ ok: boolean; resultado: any; error: string }> {
  const r = await api.post(`/api/queries/${nombre}`, { data: { input: entrada }, headers: CSRF });
  const cuerpo = await r.json().catch(() => ({}));
  return { ok: r.ok(), resultado: cuerpo.result, error: `${r.status()} ${cuerpo.error?.message ?? ''}`.trim() };
}

setup('sesiones y datos de la variante', async ({ playwright, baseURL, variante }) => {
  const v = VARIANTES[variante];
  if (!v) throw new Error(`Variante desconocida: ${variante}`);
  let temporales: Record<string, string>;
  try {
    temporales = JSON.parse(readFileSync(clavesDe(variante), 'utf8'));
  } catch {
    throw new Error(`No encontré ${clavesDe(variante)}: siembra la variante ${variante} con DEMO_SEED_OUTPUT apuntando a ese archivo (ver capturas/README.md).`);
  }
  mkdirSync('.auth', { recursive: true });

  let admin: APIRequestContext | null = null;
  for (const [rol, usuario] of [['admin', v.admin], ['operador', v.operador]] as const) {
    const api = await playwright.request.newContext({ baseURL });
    const temporal = temporales[usuario];
    expect(temporal, `La siembra de ${variante} no dejó contraseña para ${usuario}.`).toBeTruthy();
    const entrar = await api.post('/api/auth/login', { data: { username: usuario, password: temporal }, headers: CSRF });
    expect(entrar.ok(), `${usuario} no pudo entrar (las contraseñas temporales sirven una sola vez: vuelve a sembrar): ${await entrar.text()}`).toBeTruthy();
    const nueva = `${randomBytes(12).toString('base64url')}-Aa1`;
    const cambio = await api.post('/api/auth/change-password', { data: { currentPassword: temporal, newPassword: nueva }, headers: CSRF });
    expect(cambio.ok(), await cambio.text()).toBeTruthy();
    const otra = await api.post('/api/auth/login', { data: { username: usuario, password: nueva }, headers: CSRF });
    expect(otra.ok(), await otra.text()).toBeTruthy();
    await api.storageState({ path: sesionDe(variante, rol) });
    if (rol === 'admin') admin = api;
    else await api.dispose();
  }

  // El tema del nicho está puesto en su almacén.
  const tema = await consultar(admin!, 'view.theme', { warehouseCode: v.almacen });
  expect(tema.ok, `view.theme falló: ${tema.error}`).toBe(true);
  expect(tema.resultado?.preset, `El almacén ${v.almacen} de ${variante} debería tener el tema ${v.preset}.`).toBe(v.preset);

  // El asistente (chatbot) viene apagado: se enciende en la demo estándar,
  // que es donde se toman sus capturas (asistente-disenador.capturas.ts). Usa
  // el proveedor simulado del servidor (AI_PROVIDER=simulado): nada sale.
  if (variante === 'estandar') {
    const r = await admin!.post('/api/commands/setting.set', { data: { input: { key: 'ai.enabled', scopeKind: 'org', value: true } }, headers: CSRF });
    expect(r.ok(), `No se pudo encender el asistente (ai.enabled): ${await r.text()}`).toBeTruthy();
  }

  // Cada pantalla que debe mostrar datos los tiene.
  const problemas: string[] = [];
  for (const p of PANTALLAS) {
    if (!p.consulta || !p.datos) continue;
    const r = await consultar(admin!, p.consulta.nombre, p.consulta.entrada(v.almacen));
    if (!r.ok) {
      problemas.push(`${p.ruta}: ${p.consulta.nombre} respondió ${r.error}`);
      continue;
    }
    const filas = p.consulta.filas ? p.consulta.filas(r.resultado) : Array.isArray(r.resultado) ? r.resultado.length : 0;
    if (!filas) problemas.push(`${p.ruta}: ${p.consulta.nombre} no regresó datos`);
  }
  await admin!.dispose();
  expect(problemas, `Variante ${variante} (almacén ${v.almacen}): estas pantallas quedarían vacías o con error. `
    + `Revisa la siembra y apps/server/src/demo/pantallas.ts:\n  ${problemas.join('\n  ')}`).toEqual([]);
});
