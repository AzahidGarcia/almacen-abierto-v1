// Defensa contra ataques (ola 4): qué pasa si alguien entra con la conexión
// de la app, con credenciales de un usuario o repite mensajes firmados.
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/http/app.js';
import { detectAnomalies, recordSecurityEvent, securityActivity } from '../src/core/anomalias.js';
import { appRolePrivileges, privilegeWarnings } from '../src/core/privilegios-db.js';
import { receiveMessage, signBody } from '../src/modules/integrations.js';
import { loadApiKeyActor } from '../src/security/actors.js';
import { totpCode } from '../src/security/crypto.js';
import type { Actor } from '../src/core/types.js';
import { basicWarehouse, createTestEnv, makeUser, run, type TestEnv } from './helpers.js';

let env: TestEnv;
let app: ReturnType<typeof createApp>;
const SECRET = randomBytes(24).toString('hex');
process.env.TEST_SEG_SECRET = SECRET;

beforeAll(async () => {
  env = await createTestEnv();
  app = createApp(env.services);
  await run(env, env.admin, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: [] });
});
afterAll(async () => env?.close());

describe('Mínimo privilegio en la base: el usuario de la app', () => {
  // Cada intento debe fallar por permisos, no por otra cosa.
  const denied = async (statement: string) => {
    const err = await env.sql.unsafe(statement).then(() => null, (e: { code?: string; message: string }) => e);
    expect(err, `debió fallar: ${statement}`).not.toBeNull();
    // 42501 = insufficient_privilege (incluye "debe ser dueño").
    expect(err!.code, `${statement}: ${err!.message}`).toBe('42501');
  };

  it('no puede borrar, vaciar, tirar tablas ni desactivar los triggers que lo impiden', async () => {
    await denied('DELETE FROM wms.inventory_movement');
    await denied('TRUNCATE wms.audit_log');
    await denied('DROP TABLE wms.audit_log');
    await denied('ALTER TABLE wms.inventory_movement DISABLE TRIGGER ALL');
    await denied('ALTER TABLE wms.inventory_movement DISABLE TRIGGER no_delete');
    await denied('DROP TRIGGER no_delete ON wms.inventory_movement');
    await denied('ALTER TABLE wms.audit_log DISABLE ROW LEVEL SECURITY');
    await denied("SET session_replication_role = 'replica'"); // apagaría todos los triggers
    await denied('CREATE TABLE wms.puerta_trasera (id int)');
    await denied('CREATE TABLE public.puerta_trasera (id int)');
    await denied('CREATE TRIGGER t BEFORE INSERT ON wms.item FOR EACH ROW EXECUTE FUNCTION wms.touch_row()');
  });

  it('no puede reescribir el historial: movimientos inmutables y auditoría sellada', async () => {
    // Un movimiento real para que el UPDATE tenga filas que tocar.
    await basicWarehouse(env, 'WHS');
    await run(env, env.admin, 'item.create', { sku: 'SEG-1', description: 'Prueba' });
    await run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WHS', locationCode: 'REC-01', sku: 'SEG-1', delta: 5, category: 'found', reasonCode: 'HALLAZGO' });
    await recordSecurityEvent(env.sql, { orgId: env.orgId, kind: 'report_export', userId: env.admin.id });
    await denied('UPDATE wms.inventory_movement SET qty = qty + 1');
    await denied('UPDATE wms.security_event SET ip = \'x\'');
  });

  it('la revisión de privilegios no da avisos para la app y sí para el superusuario', async () => {
    const app = await appRolePrivileges(env.sql);
    expect(app.ownedTables).toBe(0);
    expect(privilegeWarnings(app)).toEqual([]);
    const owner = await appRolePrivileges(env.owner);
    expect(privilegeWarnings(owner).join(' ')).toMatch(/superusuario/);
  });
});

describe('Detección de actividad anormal', () => {
  it('avisa (alerta + evento en outbox) cuando hay muchos cambios de permisos, y no repite la alerta', async () => {
    await run(env, env.admin, 'setting.set', { key: 'security.anomaly_max_permission_changes', scopeKind: 'org', value: 3 });
    for (let k = 0; k < 4; k++) {
      await run(env, env.admin, 'role.upsert', { code: `temporal${k}`, name: `Temporal ${k}`, permissions: ['view.items'] });
    }
    const activity = await securityActivity(env.sql, env.orgId);
    const perms = activity.rows.find((r) => r.kind === 'anomaly_permissions')!;
    expect(perms.count).toBeGreaterThan(3);
    expect(perms.topActors[0]!.name).toBe('admin');

    const created = await detectAnomalies(env.sql, env.orgId);
    expect(created.map((c) => c.kind)).toContain('anomaly_permissions');
    const [alert] = await env.owner`SELECT kind, detail FROM wms.security_alert WHERE org_id = ${env.orgId} AND kind = 'anomaly_permissions'`;
    expect((alert!.detail as { message: string }).message).toMatch(/permisos/);
    const [ev] = await env.owner`SELECT payload FROM wms.outbox_event WHERE org_id = ${env.orgId} AND event_type = 'security.anomaly'`;
    expect((ev!.payload as { kind: string }).kind).toBe('anomaly_permissions');

    // Mientras siga abierta, la misma alerta no se duplica.
    const again = await detectAnomalies(env.sql, env.orgId);
    expect(again.map((c) => c.kind)).not.toContain('anomaly_permissions');
  });

  it('cuenta las entradas fallidas por la API y avisa al pasar el umbral', async () => {
    await run(env, env.admin, 'setting.set', { key: 'security.anomaly_max_failed_logins', scopeKind: 'org', value: 2 });
    await makeUser(env, 'victima', ['operator']);
    for (let k = 0; k < 3; k++) {
      const res = await app.request('/api/auth/login', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'victima', password: `adivina-${k}-xxxx` }),
      });
      expect(res.status).toBe(401);
    }
    const [n] = await env.owner<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.security_event WHERE kind = 'login_failed' AND username = 'victima'`;
    expect(n!.n).toBe(3);
    const created = await detectAnomalies(env.sql, env.orgId);
    expect(created.map((c) => c.kind)).toContain('anomaly_failed_logins');
  });

  it('cuenta exportaciones; un umbral en 0 apaga la revisión', async () => {
    await run(env, env.admin, 'setting.set', { key: 'security.anomaly_max_exports', scopeKind: 'org', value: 0 });
    for (let k = 0; k < 5; k++) {
      await recordSecurityEvent(env.sql, { orgId: env.orgId, kind: 'report_export', userId: env.admin.id, detail: { rows: 1000 } });
    }
    expect((await detectAnomalies(env.sql, env.orgId)).map((c) => c.kind)).not.toContain('anomaly_exports');
    await run(env, env.admin, 'setting.set', { key: 'security.anomaly_max_exports', scopeKind: 'org', value: 4 });
    expect((await detectAnomalies(env.sql, env.orgId)).map((c) => c.kind)).toContain('anomaly_exports');
  });
});

describe('Integraciones firmadas: anti-repetición', () => {
  let erp: Actor;
  beforeAll(async () => {
    const key = await run(env, env.admin, 'apikey.create', { name: 'erp-seg', permissions: ['item.create'] });
    erp = (await loadApiKeyActor(env.sql, key.key))!;
    await run(env, env.admin, 'endpoint.create', { code: 'ERPSEG', name: 'ERP', secretEnv: 'TEST_SEG_SECRET', apiKeyName: 'erp-seg' });
  });

  it('no acepta la misma firma con otro identificador de mensaje; el reenvío idéntico es idempotente', async () => {
    const body = JSON.stringify({ sku: 'X1' });
    const ts = Math.floor(Date.now() / 1000);
    const signature = signBody(SECRET, ts, body);
    const msg = { endpointCode: 'ERPSEG', messageType: 'articulo@1', contentType: 'application/json', body, timestamp: String(ts), signature };
    const first = await receiveMessage(env.services, erp, { ...msg, messageId: 'm-1' });
    expect(first.duplicate).toBe(false);
    // Un atacante captura el mensaje y lo repite cambiando el identificador.
    await expect(receiveMessage(env.services, erp, { ...msg, messageId: 'm-1-copia' })).rejects.toThrow(/repetición/);
    // El socio reenvía el mismo mensaje (mismo id): no se duplica ni se rechaza.
    const again = await receiveMessage(env.services, erp, { ...msg, messageId: 'm-1' });
    expect(again.duplicate).toBe(true);
    // Una firma alterada no pasa (la comparación es de tiempo constante).
    await expect(receiveMessage(env.services, erp, { ...msg, messageId: 'm-2', signature: signature.replace(/.$/, (c) => (c === '0' ? '1' : '0')) }))
      .rejects.toThrow(/no coincide/);
  });
});

describe('MFA obligatorio para administración', () => {
  it('"*" en security.mfa_required_roles exige MFA a cualquier rol con todos los permisos', async () => {
    await run(env, env.admin, 'role.upsert', { code: 'jefe', name: 'Jefatura', permissions: ['*'] });
    await makeUser(env, 'jefa', ['jefe']);
    await run(env, env.admin, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: ['*'] });
    try {
      const lr = await app.request('/api/auth/login', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'jefa', password: 'password-1234' }),
      });
      const { token } = (await lr.json()) as { token: string };
      const res = await app.request('/api/queries/view.warehouses', {
        method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: '{}',
      });
      expect(res.status).toBe(403);
      expect(((await res.json()) as { error: { details: { mfaSetupRequired: boolean } } }).error.details.mfaSetupRequired).toBe(true);
    } finally {
      await run(env, env.admin, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: [] });
    }
  });

  it('cambiar un segundo factor que ya funciona pide el código actual', async () => {
    const sup = await makeUser(env, 'conmfa2', ['supervisor']);
    const begin = await run<{ secret: string }>(env, sup, 'me.mfa_begin', {});
    await run(env, sup, 'me.mfa_confirm', { code: totpCode(begin.secret) });
    // Con una sesión robada (sin el teléfono) no se puede reemplazar.
    await expect(run(env, sup, 'me.mfa_begin', {})).rejects.toThrow(/código actual/);
    await expect(run(env, sup, 'me.mfa_begin', { currentCode: '000000' === totpCode(begin.secret) ? '111111' : '000000' })).rejects.toThrow(/código actual/);
    const again = await run<{ secret: string }>(env, sup, 'me.mfa_begin', { currentCode: totpCode(begin.secret) });
    expect(again.secret).not.toBe(begin.secret);
  });
});
