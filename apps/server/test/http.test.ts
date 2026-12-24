import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/http/app.js';
import { totpCode } from '../src/security/crypto.js';
import { createTestEnv, makeUser, run, type TestEnv } from './helpers.js';

let env: TestEnv;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  env = await createTestEnv();
  app = createApp(env.services);
  await makeUser(env, 'operador', ['operator']);
  // En pruebas, el rol admin no exige MFA salvo que la prueba lo active.
  await run(env, env.admin, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: [] });
});
afterAll(async () => env?.close());

async function login(username: string, password: string, totp?: string) {
  const res = await app.request('/api/auth/login', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password, totp }),
  });
  return { res, body: (await res.json()) as { token?: string; mfaRequired?: boolean } };
}

describe('API HTTP', () => {
  it('manda cabeceras de seguridad', async () => {
    const res = await app.request('/api/health');
    expect(res.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('rechaza credenciales malas con un mensaje genérico y bloquea tras 5 intentos', async () => {
    for (let k = 0; k < 5; k++) {
      const { res } = await login('operador', 'equivocada-1234');
      expect(res.status).toBe(401);
    }
    const { res } = await login('operador', 'password-1234');
    expect(res.status).toBe(423);
  });

  it('exige sesión para comandos y valida CSRF con cookie', async () => {
    let res = await app.request('/api/commands/warehouse.create', { method: 'POST', body: '{}' });
    expect(res.status).toBe(401);
    const { res: lr, body } = await login('admin', 'admin-password-123');
    expect(lr.status).toBe(200);
    const cookie = lr.headers.get('set-cookie')!.split(';')[0]!;
    expect(lr.headers.get('set-cookie')).toMatch(/HttpOnly/i);
    res = await app.request('/api/commands/warehouse.create', { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ input: { code: 'H1', name: 'H' } }) });
    expect(res.status).toBe(403); // falta cabecera CSRF
    res = await app.request('/api/commands/warehouse.create', {
      method: 'POST', headers: { cookie, 'content-type': 'application/json', 'x-almacen-csrf': '1' }, body: JSON.stringify({ input: { code: 'H1', name: 'H' } }),
    });
    expect(res.status).toBe(200);
    // Con token Bearer no hace falta CSRF (no lo manda el navegador solo).
    res = await app.request('/api/queries/view.warehouses', { method: 'POST', headers: { authorization: `Bearer ${body.token}`, 'content-type': 'application/json' }, body: '{}' });
    expect(res.status).toBe(200);
    const data = (await res.json()) as { result: { code: string }[] };
    expect(data.result.map((w) => w.code)).toContain('H1');
  });

  it('las llaves de API solo hacen lo que dicen sus permisos', async () => {
    const created = await run(env, env.admin, 'apikey.create', { name: 'erp', permissions: ['view.items'] });
    const auth = { authorization: `Bearer ${created.key}`, 'content-type': 'application/json' };
    let res = await app.request('/api/queries/view.items', { method: 'POST', headers: auth, body: '{}' });
    expect(res.status).toBe(200);
    res = await app.request('/api/commands/warehouse.create', { method: 'POST', headers: auth, body: JSON.stringify({ input: { code: 'Z', name: 'Z' } }) });
    expect(res.status).toBe(403);
    await expect(run(env, env.admin, 'apikey.create', { name: 'todo', permissions: ['*'] })).rejects.toThrow(/todos los permisos/);
  });

  it('el segundo factor funciona y es obligatorio cuando se activa', async () => {
    // Los códigos cambian cada 30 s: si faltan menos de 5 s para el cambio, se
    // espera a la siguiente ventana para que la prueba no falle por el reloj.
    const restante = 30_000 - (Date.now() % 30_000);
    if (restante < 5_000) await new Promise((ok) => setTimeout(ok, restante + 100));
    const sup = await makeUser(env, 'conmfa', ['supervisor']);
    const begin = await run(env, sup, 'me.mfa_begin', {});
    await run(env, sup, 'me.mfa_confirm', { code: totpCode(begin.secret) });
    const first = await login('conmfa', 'password-1234');
    expect(first.res.status).toBe(401);
    expect(first.body.mfaRequired).toBe(true);
    // El código con el que se activó ya no sirve: se usa el de la siguiente ventana.
    const reused = await login('conmfa', 'password-1234', totpCode(begin.secret));
    expect(reused.res.status).toBe(401);
    const next = totpCode(begin.secret, Date.now() + 30_000);
    const second = await login('conmfa', 'password-1234', next);
    expect(second.res.status).toBe(200);
    // Y tampoco se puede volver a usar.
    const replay = await login('conmfa', 'password-1234', next);
    expect((replay.body as { error?: { message: string } }).error?.message).toMatch(/ya se usó/);
  });

  it('si el rol exige MFA y no lo tiene, solo puede activarlo', async () => {
    await run(env, env.admin, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: ['supervisor'] });
    await makeUser(env, 'sinmfa', ['supervisor']);
    const { body } = await login('sinmfa', 'password-1234');
    const auth = { authorization: `Bearer ${body.token}`, 'content-type': 'application/json' };
    let res = await app.request('/api/queries/view.items', { method: 'POST', headers: auth, body: '{}' });
    expect(res.status).toBe(403);
    res = await app.request('/api/commands/me.mfa_begin', { method: 'POST', headers: auth, body: '{}' });
    expect(res.status).toBe(200);
  });

  it('publica la API en OpenAPI y la plantilla de migración trae instrucciones', async () => {
    const res = await app.request('/api/openapi.json');
    expect(res.status).toBe(200);
    const doc = (await res.json()) as { openapi: string; paths: Record<string, unknown> };
    expect(doc.openapi).toBe('3.1.0');
    expect(doc.paths['/api/commands/inventory.move']).toBeDefined();
    expect(doc.paths['/api/integrations/{endpoint}/messages']).toBeDefined();
    const key = await run(env, env.admin, 'apikey.create', { name: 'migracion', permissions: ['import.create', 'item.create'] });
    const t = await app.request('/api/import/template/item.create?format=xlsx', { headers: { authorization: `Bearer ${key.key}` } });
    expect(t.status).toBe(200);
    const { readXlsx } = await import('../src/integrations/xlsx.js');
    const { unzipSync, strFromU8 } = await import('fflate');
    const zip = unzipSync(new Uint8Array(await t.arrayBuffer()));
    expect(Object.keys(zip)).toContain('xl/worksheets/sheet2.xml'); // hoja de instrucciones
    expect(strFromU8(zip['xl/worksheets/sheet2.xml']!)).toContain('Obligatoria');
    expect(readXlsx(new Uint8Array(await (await app.request('/api/import/template/item.create?format=xlsx', { headers: { authorization: `Bearer ${key.key}` } })).arrayBuffer()))[0]).toContain('sku');
  });

  it('el diagnóstico confirma que la app no puede borrar', async () => {
    const { body } = await login('admin', 'admin-password-123');
    const res = await app.request('/api/doctor', { headers: { authorization: `Bearer ${body.token}` } });
    const data = (await res.json()) as { database: { can_delete: boolean } };
    expect(data.database.can_delete).toBe(false);
  });
});
