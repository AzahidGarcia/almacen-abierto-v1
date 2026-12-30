// Idioma por persona y por plataforma (modules/idioma.ts).
// Orden que se prueba: persona → plataforma (ajuste ui.language) → instalación → español.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/http/app.js';
import { idiomaDePeticion } from '../src/idiomas/index.js';
import { createTestEnv, makeUser, query, run, type TestEnv } from './helpers.js';

let env: TestEnv;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  env = await createTestEnv();
  app = createApp(env.services);
  // En pruebas, el rol admin no exige MFA.
  await run(env, env.admin, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: [] });
});
afterAll(async () => env?.close());

/** Entra por HTTP y devuelve las cabeceras con la sesión Bearer. */
async function entrar(username: string, password = 'password-1234') {
  const res = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }) });
  expect(res.status).toBe(200);
  const { token } = (await res.json()) as { token: string };
  return { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
}

/** Pide una consulta que no existe: el mensaje de error dice en qué idioma contestó el servidor. */
async function mensajeDeError(cabeceras: Record<string, string>) {
  const res = await app.request('/api/queries/no.existe', { method: 'POST', headers: cabeceras, body: JSON.stringify({ input: {} }) });
  return ((await res.json()) as { error: { message: string } }).error.message;
}

describe('orden de precedencia (sin base)', () => {
  it('encabezado → persona → cookie → plataforma → instalación', () => {
    const antes = process.env.IDIOMA_POR_DEFECTO;
    delete process.env.IDIOMA_POR_DEFECTO;
    try {
      expect(idiomaDePeticion('ja', 'de', { usuario: 'en', plataforma: 'pt-BR' })).toBe('ja');
      expect(idiomaDePeticion(undefined, 'de', { usuario: 'en', plataforma: 'pt-BR' })).toBe('en');
      expect(idiomaDePeticion(undefined, 'de', { usuario: null, plataforma: 'pt-BR' })).toBe('de');
      expect(idiomaDePeticion(undefined, undefined, { usuario: null, plataforma: 'pt-BR' })).toBe('pt-BR');
      expect(idiomaDePeticion(undefined, undefined, {})).toBe('es-MX');
      // La lista que manda sola el navegador no es una elección: sigue la cuenta.
      expect(idiomaDePeticion('en-US,en;q=0.9', undefined, { usuario: 'de' })).toBe('de');
      process.env.IDIOMA_POR_DEFECTO = 'en-GB';
      expect(idiomaDePeticion(undefined, undefined, {})).toBe('en-GB');
    } finally {
      if (antes === undefined) delete process.env.IDIOMA_POR_DEFECTO;
      else process.env.IDIOMA_POR_DEFECTO = antes;
    }
  });
});

describe('idioma de cada persona', () => {
  it('se guarda en la cuenta, view.me lo regresa y null vuelve a seguir a la plataforma', async () => {
    const op = await makeUser(env, 'op_idioma_1', ['operator']);
    expect((await query(env, op, 'view.me')).idioma).toEqual({ usuario: null, plataforma: null, bloqueado: false });
    await run(env, op, 'me.set_language', { idioma: 'pt-BR' });
    expect((await query(env, op, 'view.me')).idioma.usuario).toBe('pt-BR');
    await run(env, op, 'me.set_language', { idioma: null });
    expect((await query(env, op, 'view.me')).idioma.usuario).toBeNull();
  });

  it('rechaza idiomas que no existen y el modo de prueba', async () => {
    const op = await makeUser(env, 'op_idioma_2', ['operator']);
    await expect(run(env, op, 'me.set_language', { idioma: 'fr' })).rejects.toThrow();
    await expect(run(env, op, 'me.set_language', { idioma: 'pseudo' })).rejects.toThrow();
  });

  it('una llave de API no tiene idioma propio', async () => {
    const llave = await run<{ key: string }>(env, env.admin, 'apikey.create', { name: 'idioma', permissions: ['me.set_language'] });
    const res = await app.request('/api/commands/me.set_language', {
      method: 'POST', headers: { authorization: `Bearer ${llave.key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ input: { idioma: 'en' } }),
    });
    expect(res.status).toBe(403);
  });

  it('el cambio queda en la auditoría', async () => {
    const op = await makeUser(env, 'op_idioma_3', ['operator']);
    await run(env, op, 'me.set_language', { idioma: 'de' });
    const [a] = await env.sql<{ before: unknown; after: unknown }[]>`
      SELECT before, after FROM wms.audit_log WHERE action = 'me.set_language' AND entity_id = ${op.id} ORDER BY id DESC LIMIT 1`;
    expect(a).toMatchObject({ before: { idioma: null }, after: { idioma: 'de' } });
  });
});

describe('administración fija el idioma de una persona', () => {
  it('lo fija y, con bloquear, la persona ya no lo puede cambiar', async () => {
    const op = await makeUser(env, 'op_idioma_4', ['operator']);
    await run(env, env.admin, 'user.set_language', { username: 'op_idioma_4', idioma: 'ja', bloquear: true });
    expect((await query(env, op, 'view.me')).idioma).toMatchObject({ usuario: 'ja', bloqueado: true });
    await expect(run(env, op, 'me.set_language', { idioma: 'en' })).rejects.toThrow(/Administración fijó tu idioma/);
    // Al quitar el bloqueo, la persona vuelve a elegir.
    await run(env, env.admin, 'user.set_language', { username: 'op_idioma_4', idioma: 'ja', bloquear: false });
    await run(env, op, 'me.set_language', { idioma: 'en' });
    expect((await query(env, op, 'view.me')).idioma).toMatchObject({ usuario: 'en', bloqueado: false });
    // view.users lo muestra a administración.
    const fila = (await query<{ username: string; idioma: string; idioma_bloqueado: boolean }[]>(env, env.admin, 'view.users')).find((u) => u.username === 'op_idioma_4');
    expect(fila).toMatchObject({ idioma: 'en', idioma_bloqueado: false });
  });

  it('sin el permiso user.set_language no se puede (ni la supervisión)', async () => {
    await makeUser(env, 'op_idioma_5', ['operator']);
    const sup = await makeUser(env, 'sup_idioma', ['supervisor']);
    const op = await makeUser(env, 'op_idioma_6', ['operator']);
    await expect(run(env, op, 'user.set_language', { username: 'op_idioma_5', idioma: 'en' })).rejects.toThrow();
    await expect(run(env, sup, 'user.set_language', { username: 'op_idioma_5', idioma: 'en' })).rejects.toThrow();
  });

  it('no encuentra personas de otra organización', async () => {
    await expect(run(env, env.admin, 'user.set_language', { username: 'no_existe_idioma', idioma: 'en' })).rejects.toThrow(/No encontré/);
  });
});

describe('idioma de la plataforma', () => {
  it('administración lo fija en el ajuste ui.language; valores inválidos se rechazan', async () => {
    const op = await makeUser(env, 'op_idioma_7', ['operator']);
    await expect(run(env, env.admin, 'setting.set', { key: 'ui.language', scopeKind: 'org', value: 'klingon' })).rejects.toThrow();
    // Solo a nivel organización.
    await expect(run(env, env.admin, 'setting.set', { key: 'ui.language', scopeKind: 'warehouse', scopeCode: 'X', value: 'en' })).rejects.toThrow();
    // La operación de piso no cambia ajustes.
    await expect(run(env, op, 'setting.set', { key: 'ui.language', scopeKind: 'org', value: 'en' })).rejects.toThrow();
    await run(env, env.admin, 'setting.set', { key: 'ui.language', scopeKind: 'org', value: 'de' });
    expect((await query(env, op, 'view.me')).idioma).toMatchObject({ usuario: null, plataforma: 'de' });
    await run(env, env.admin, 'setting.clear', { key: 'ui.language', scopeKind: 'org' });
    expect((await query(env, op, 'view.me')).idioma.plataforma).toBeNull();
  });
});

describe('por HTTP, el servidor contesta en el idioma de la cuenta', () => {
  it('sin encabezado: persona y luego plataforma; con encabezado, gana el encabezado', async () => {
    await makeUser(env, 'op_idioma_http', ['operator']);
    const cab = await entrar('op_idioma_http');
    // Sin nada guardado: español (la instalación de pruebas no fija idioma).
    expect(await mensajeDeError(cab)).toContain('No existe la consulta');
    // La plataforma en alemán.
    await run(env, env.admin, 'setting.set', { key: 'ui.language', scopeKind: 'org', value: 'de' });
    expect(await mensajeDeError(cab)).toContain('Die Abfrage');
    // La persona eligió inglés: gana a la plataforma.
    await app.request('/api/commands/me.set_language', { method: 'POST', headers: cab, body: JSON.stringify({ input: { idioma: 'en' } }) });
    expect(await mensajeDeError(cab)).toContain('Query "no.existe"');
    // El encabezado de la web o la terminal manda sobre todo.
    expect(await mensajeDeError({ ...cab, 'accept-language': 'de' })).toContain('Die Abfrage');
    await run(env, env.admin, 'setting.clear', { key: 'ui.language', scopeKind: 'org' });
  });
});
