// Accesibilidad del lado del servidor: preferencias por persona y tiempo de
// sesión ajustable (aviso antes de expirar y "Seguir conectado").
// Lo visual (contraste, foco, lectores de pantalla) se prueba en apps/e2e con axe.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/http/app.js';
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
async function loginHeaders(username: string, password: string) {
  const res = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }) });
  expect(res.status).toBe(200);
  const { token } = (await res.json()) as { token: string };
  return { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
}

describe('preferencias de accesibilidad', () => {
  it('cada persona guarda las suyas y solo cambian las llaves enviadas', async () => {
    const op = await makeUser(env, 'op_a11y', ['operator']);
    await run(env, op, 'me.set_accessibility', { prefs: { contrast: 'alto', voice: true, textScale: 1.5 } });
    await run(env, op, 'me.set_accessibility', { prefs: { sound: false } });
    const mine = await query(env, op, 'view.my_accessibility');
    expect(mine.prefs).toEqual({ contrast: 'alto', voice: true, textScale: 1.5, sound: false });
    expect(mine.orgSessionWarningMinutes).toBe(5);
    // Otra persona no ve ni hereda las preferencias.
    const other = await makeUser(env, 'op_a11y_2', ['operator']);
    expect((await query(env, other, 'view.my_accessibility')).prefs).toEqual({});
    // replace=true borra lo anterior (sin DELETE: solo reemplaza el valor).
    await run(env, op, 'me.set_accessibility', { prefs: { reduceMotion: true }, replace: true });
    expect((await query(env, op, 'view.my_accessibility')).prefs).toEqual({ reduceMotion: true });
  });

  it('rechaza llaves desconocidas y valores fuera de rango', async () => {
    const op = await makeUser(env, 'op_a11y_3', ['operator']);
    await expect(run(env, op, 'me.set_accessibility', { prefs: { password: 'x' } })).rejects.toThrow();
    await expect(run(env, op, 'me.set_accessibility', { prefs: { textScale: 5 } })).rejects.toThrow();
    await expect(run(env, op, 'me.set_accessibility', { prefs: { contrast: 'neon' } })).rejects.toThrow();
  });

  it('una llave de API no puede guardar preferencias (es solo para personas)', async () => {
    const key = await run<{ key: string }>(env, env.admin, 'apikey.create', { name: 'a11y', permissions: ['me.set_accessibility'] });
    const res = await app.request('/api/commands/me.set_accessibility', {
      method: 'POST', headers: { authorization: `Bearer ${key.key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ input: { prefs: { voice: true } } }),
    });
    expect(res.status).toBe(403);
  });

  it('el cambio queda en la auditoría', async () => {
    const op = await makeUser(env, 'op_a11y_4', ['operator']);
    await run(env, op, 'me.set_accessibility', { prefs: { vibration: false } });
    const rows = await env.sql`SELECT action FROM wms.audit_log WHERE action = 'me.set_accessibility' AND actor_id = ${op.id}`;
    expect(rows.length).toBe(1);
  });
});

describe('tiempo de sesión ajustable', () => {
  it('informa cuándo expira y con cuánto aviso (el de la persona gana al de la organización)', async () => {
    await makeUser(env, 'op_sesion', ['operator']);
    const h = await loginHeaders('op_sesion', 'password-1234');
    let res = await app.request('/api/auth/session', { headers: h });
    expect(res.status).toBe(200);
    let info = (await res.json()) as { expiresAt: string; warningMinutes: number; canExtend: boolean };
    expect(info.warningMinutes).toBe(5);
    expect(info.canExtend).toBe(true);
    const horas = (new Date(info.expiresAt).getTime() - Date.now()) / 3_600_000;
    expect(horas).toBeGreaterThan(11.9); // 12 h por defecto
    // La organización pide 10 minutos de aviso; la persona pide 20.
    await run(env, env.admin, 'setting.set', { key: 'security.session_warning_minutes', scopeKind: 'org', value: 10 });
    res = await app.request('/api/auth/session', { headers: h });
    expect(((await res.json()) as { warningMinutes: number }).warningMinutes).toBe(10);
    await app.request('/api/commands/me.set_accessibility', { method: 'POST', headers: h, body: JSON.stringify({ input: { prefs: { sessionWarningMinutes: 20 } } }) });
    res = await app.request('/api/auth/session', { headers: h });
    info = (await res.json()) as typeof info;
    expect(info.warningMinutes).toBe(20);
  });

  it('la organización fija la duración y la persona puede extender su sesión', async () => {
    await run(env, env.admin, 'setting.set', { key: 'security.session_hours', scopeKind: 'org', value: 2 });
    await makeUser(env, 'op_extiende', ['operator']);
    const h = await loginHeaders('op_extiende', 'password-1234');
    const before = (await (await app.request('/api/auth/session', { headers: h })).json()) as { expiresAt: string };
    const horas = (new Date(before.expiresAt).getTime() - Date.now()) / 3_600_000;
    expect(horas).toBeGreaterThan(1.9);
    expect(horas).toBeLessThan(2.1);
    // Simula que ya casi expira y extiende.
    await env.owner`UPDATE wms.session SET expires_at = now() + interval '1 minute' WHERE user_id = (SELECT id FROM wms.app_user WHERE username = 'op_extiende')`;
    const res = await app.request('/api/auth/session/extend', { method: 'POST', headers: h, body: '{}' });
    expect(res.status).toBe(200);
    const after = (await res.json()) as { expiresAt: string };
    expect(new Date(after.expiresAt).getTime() - Date.now()).toBeGreaterThan(1.9 * 3_600_000);
    const audit = await env.sql`SELECT 1 FROM wms.audit_log WHERE action = 'auth.session_extend'`;
    expect(audit.length).toBeGreaterThan(0);
    await run(env, env.admin, 'setting.set', { key: 'security.session_hours', scopeKind: 'org', value: 12 });
  });

  it('nunca pasa del límite absoluto de días ni revive una sesión expirada', async () => {
    await makeUser(env, 'op_limite', ['operator']);
    const h = await loginHeaders('op_limite', 'password-1234');
    // La sesión se creó hace casi 7 días: extender no pasa de ese límite.
    await env.owner`UPDATE wms.session SET created_at = now() - interval '7 days' + interval '30 minutes' WHERE user_id = (SELECT id FROM wms.app_user WHERE username = 'op_limite')`;
    const res = await app.request('/api/auth/session/extend', { method: 'POST', headers: h, body: '{}' });
    const out = (await res.json()) as { expiresAt: string };
    expect(new Date(out.expiresAt).getTime() - Date.now()).toBeLessThan(31 * 60_000);
    // Ya expirada: no se puede extender, hay que volver a entrar.
    await env.owner`UPDATE wms.session SET expires_at = now() - interval '1 second' WHERE user_id = (SELECT id FROM wms.app_user WHERE username = 'op_limite')`;
    const late = await app.request('/api/auth/session/extend', { method: 'POST', headers: h, body: '{}' });
    expect(late.status).toBe(401);
  });

  it('sin sesión no se puede consultar ni extender', async () => {
    expect((await app.request('/api/auth/session')).status).toBe(401);
    expect((await app.request('/api/auth/session/extend', { method: 'POST', body: '{}' })).status).toBe(401);
  });
});
