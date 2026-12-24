// Pruebas de criterios del plan ("WMS libre: research y plan de trabajo") que
// ya estaban implementados pero no tenían una prueba directa, más el aviso de
// versión nueva y la versión de la API de extensiones. La matriz completa
// está en docs/cumplimiento.md.
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { build846, build856, build944, canonical943, envelope, parseX12 } from '../src/integrations/x12.js';
import { readXlsx } from '../src/integrations/xlsx.js';
import { receiveMessage, signBody } from '../src/modules/integrations.js';
import { createApp } from '../src/http/app.js';
import { APP_VERSION, checkForUpdate, compareVersions, parseVersion, readRelease, resetVersionCheck, versionStatus } from '../src/core/version.js';
import { EXTENSION_API_VERSION } from '../src/core/registry.js';
import { invalid } from '../src/core/errors.js';
import { loadApiKeyActor } from '../src/security/actors.js';
import { runOneJob, publishOutbox } from '../src/worker.js';

import { basicWarehouse, createTestEnv, ledgerMatchesBalances, makeUser, run, type TestEnv } from './helpers.js';

let env: TestEnv;
// Secreto de prueba generado en cada corrida: el repositorio no guarda ninguno.
const SECRET = randomBytes(24).toString('hex');
process.env.TEST_CUMPLIMIENTO_SECRET = SECRET;

const drainJobs = async () => {
  while (await runOneJob(env.services)) { /* corre todo lo pendiente */ }
};

/** Entra por HTTP y devuelve las cabeceras con la sesión. */
async function loginHeaders(app: ReturnType<typeof createApp>, username: string, password: string) {
  const res = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }) });
  const { token } = (await res.json()) as { token: string };
  return { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
}

beforeAll(async () => {
  env = await createTestEnv();
  await basicWarehouse(env, 'WH1');
  await run(env, env.admin, 'item.create', { sku: 'CAJA', description: 'Caja de tornillos' });
  await run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'CAJA', delta: 30, category: 'found', reasonCode: 'INICIAL' });
});
afterAll(async () => env?.close());

describe('fase 3: un conteo con diferencias genera ajustes trazables', () => {
  it('el ajuste apunta al plan de conteo, al resultado, a quien contó y a quien aplicó', async () => {
    await run(env, env.admin, 'item.create', { sku: 'CONT', description: 'Artículo para contar' });
    // Diferencias de hasta 2 unidades no piden reconteo (el reconteo tiene su propia prueba en counts.test.ts).
    await run(env, env.admin, 'setting.set', { key: 'count.recount_tolerance_units', scopeKind: 'org', value: 2 });
    await run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'B-01-01-01', sku: 'CONT', delta: 10, category: 'found', reasonCode: 'INICIAL' });
    const plan = await run(env, env.admin, 'count.plan_create', { warehouseCode: 'WH1', name: 'Conteo B', by: 'locations', locationCodes: ['B-01-01-01'] });
    const contador = await makeUser(env, 'contador-traza', ['operator']);
    const [task] = await env.sql`SELECT id FROM wms.task WHERE group_id = ${plan.planId}`;
    await run(env, contador, 'count.submit', { taskId: task!.id, lines: [{ sku: 'CONT', qty: 9 }] });
    await run(env, env.admin, 'count.apply_variances', { planId: plan.planId, note: 'Diferencia revisada' });
    const [r] = await env.sql<{ counted_by: string; decided_by: string; reference_kind: string; reference_id: string; qty: number; category: string; created_by: string }[]>`
      SELECT cr.counted_by, cr.decided_by, m.reference_kind, m.reference_id, m.qty::float AS qty, m.category, m.created_by
      FROM wms.count_result cr JOIN wms.inventory_movement m ON m.id = cr.movement_id
      WHERE cr.plan_id = ${plan.planId}`;
    expect(r).toMatchObject({ counted_by: contador.id, decided_by: env.admin.id, reference_kind: 'count_plan', reference_id: plan.planId, qty: 1, category: 'count_variance', created_by: env.admin.id });
  });
});

describe('fase 6: cada movimiento enlaza al mensaje que lo originó', () => {
  it('un mensaje de la bandeja que mueve inventario deja su id en el movimiento', async () => {
    const key = await run(env, env.admin, 'apikey.create', { name: 'wms-externo', permissions: ['inventory.move'] });
    const actor = (await loadApiKeyActor(env.sql, key.key))!;
    await run(env, env.admin, 'endpoint.create', { code: 'MOV', name: 'Sistema que reacomoda', secretEnv: 'TEST_CUMPLIMIENTO_SECRET', apiKeyName: 'wms-externo' });
    await run(env, env.admin, 'mapping.publish', {
      endpointCode: 'MOV', messageType: 'reacomodo@1', targetCommand: 'inventory.move',
      mapping: { fields: { warehouseCode: { const: 'WH1' }, fromLocationCode: '$.de', toLocationCode: '$.a', sku: '$.sku', qty: { path: '$.n', type: 'number' } } },
    });
    const body = JSON.stringify({ de: 'A-01-01-01', a: 'A-01-01-02', sku: 'CAJA', n: 4 });
    const ts = Math.floor(Date.now() / 1000);
    const out = await receiveMessage(env.services, actor, {
      endpointCode: 'MOV', messageId: 'reac-1', messageType: 'reacomodo@1', contentType: 'application/json', body, timestamp: String(ts), signature: signBody(SECRET, ts, body),
    });
    expect(out.status).toBe('executed');
    const moves = await env.sql<{ source_message_id: string | null; qty: number }[]>`
      SELECT source_message_id, qty::float AS qty FROM wms.inventory_movement WHERE source_message_id = ${out.inboxId}`;
    expect(moves).toHaveLength(1);
    expect(moves[0]!.qty).toBe(4);
    // Repetido: mismo efecto una sola vez.
    const again = await receiveMessage(env.services, actor, {
      endpointCode: 'MOV', messageId: 'reac-1', messageType: 'reacomodo@1', contentType: 'application/json', body, timestamp: String(ts), signature: signBody(SECRET, ts, body),
    });
    expect(again.duplicate).toBe(true);
    const [n] = await env.sql<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.inventory_movement WHERE source_message_id = ${out.inboxId}`;
    expect(n!.n).toBe(1);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });
});

describe('fase 6: webhooks firmados con reintentos y registro de entregas', () => {
  it('si el destino falla se reintenta; la entrega lleva firma verificable y queda registrada', async () => {
    // Los eventos anteriores se publican antes de suscribirse, para que la prueba solo vea el suyo.
    await publishOutbox(env.services);
    await drainJobs();
    process.env.WEBHOOK_ALLOW_PRIVATE = 'true'; // el destino de prueba no existe en internet
    await run(env, env.admin, 'webhook.subscribe', { endpointCode: 'MOV', url: 'https://127.0.0.1:9/eventos', eventTypes: ['inventory.moved'] });

    const calls: { headers: Record<string, string>; body: string }[] = [];
    const fake = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      calls.push({ headers: init!.headers as Record<string, string>, body: String(init!.body) });
      // Primera vez el destino está caído; la segunda contesta bien.
      return new Response('', { status: calls.length === 1 ? 503 : 200 });
    });
    try {
      await run(env, env.admin, 'inventory.move', { warehouseCode: 'WH1', fromLocationCode: 'A-01-01-02', toLocationCode: 'A-01-01-01', sku: 'CAJA', qty: 1 });
      await publishOutbox(env.services);
      await drainJobs(); // primer intento: falla y se programa para después
      expect(calls).toHaveLength(1);
      // Adelanta el reintento (en producción espera unos segundos que crecen en cada intento).
      await env.sql`UPDATE wms.job SET run_at = now() WHERE kind = 'webhook.deliver' AND status = 'queued'`;
      await drainJobs();
      expect(calls).toHaveLength(2);
    } finally {
      fake.mockRestore();
      delete process.env.WEBHOOK_ALLOW_PRIVATE;
    }
    // La firma se puede verificar con el secreto del endpoint, igual que lo haría quien recibe.
    const h = calls[1]!.headers;
    expect(h['x-almacen-signature']).toBe(signBody(SECRET, Number(h['x-almacen-timestamp']), calls[1]!.body));
    expect(JSON.parse(calls[1]!.body)).toMatchObject({ type: 'inventory.moved' });
    const deliveries = await env.sql<{ attempt: number; ok: boolean; status_code: number }[]>`
      SELECT attempt, ok, status_code FROM wms.webhook_delivery ORDER BY id`;
    expect(deliveries.map((d) => [d.attempt, d.ok, d.status_code])).toEqual([[1, false, 503], [2, true, 200]]);
  });
});

describe('fase 6: EDI X12 de los seis tipos del plan', () => {
  const e = { sender: 'ALMACEN', receiver: 'SOCIO', control: 7, functionalId: '' };

  it('un 943 se lee como ASN; si falta el proveedor se rechaza con motivo y se reprocesa después de darlo de alta', async () => {
    const x943 = envelope('943', [
      ['W06', 'N', 'TR-55', '20270110', 'EMB-55'], ['N1', 'SF', 'Planta Toluca', '92', 'PTOL'], ['N1', 'WH', 'Almacén', '92', 'WH1'],
      ['G62', '17', '20270112'], ['W04', '12', 'EA', '', 'VN', 'CAJA', 'LT', 'L-2701'],
    ], { ...e, functionalId: 'AR' });
    const asn = canonical943(parseX12(x943).transactions[0]!);
    expect(asn).toMatchObject({ asnNumber: 'EMB-55', expectedDate: '2027-01-12', lines: [{ sku: 'CAJA', qty: 12, lotCode: 'L-2701' }] });

    const key = await run(env, env.admin, 'apikey.create', { name: 'edi', permissions: ['asn.create', 'order.create'] });
    const actor = (await loadApiKeyActor(env.sql, key.key))!;
    await run(env, env.admin, 'endpoint.create', { code: 'EDI', name: 'Socio EDI', secretEnv: 'TEST_CUMPLIMIENTO_SECRET', apiKeyName: 'edi' });
    await run(env, env.admin, 'mapping.install_x12_defaults', { endpointCode: 'EDI', warehouseCode: 'WH1' });
    const ts = Math.floor(Date.now() / 1000);
    const out = await receiveMessage(env.services, actor, { endpointCode: 'EDI', contentType: 'application/edi-x12', body: x943, timestamp: String(ts), signature: signBody(SECRET, ts, x943) });
    // El proveedor no está dado de alta: se rechaza con un motivo claro y no se crea nada a medias.
    expect(out.status).toBe('rejected');
    expect(out.error).toMatch(/proveedor "PTOL"/);
    // Se corrige el dato maestro y se reprocesa el mismo mensaje (sin pedirlo de nuevo al socio).
    await run(env, env.admin, 'partner.create', { kind: 'supplier', code: 'PTOL', name: 'Planta Toluca' });
    await run(env, env.admin, 'integration.reprocess', { inboxId: out.inboxId });
    await drainJobs();
    const [m] = await env.sql`SELECT status FROM wms.inbox_message WHERE id = ${out.inboxId}`;
    expect(m!.status).toBe('executed');
    const [a] = await env.sql`SELECT asn_number, source_message_id FROM wms.asn WHERE asn_number = 'EMB-55'`;
    expect(a!.source_message_id).toBe(out.inboxId);
  });

  it('944, 856 y 846 se generan con su sobre y se vuelven a leer', () => {
    const t944 = parseX12(build944({ receiptNumber: 'REC-9', asnNumber: 'EMB-55', lines: [{ sku: 'CAJA', qty: 12, lotCode: 'L-2701' }] }, e)).transactions[0]!;
    expect(t944.type).toBe('944');
    expect(t944.segments.find((s) => s[0] === 'W07')).toEqual(['W07', '12', 'EA', '', 'VN', 'CAJA', 'LT', 'L-2701']);
    const t856 = parseX12(build856({ orderNumber: 'P-1', shipmentNumber: 'EMB-1', trackingNumber: 'GUIA-1', lines: [{ sku: 'CAJA', shipped: 3 }] }, e)).transactions[0]!;
    expect(t856.type).toBe('856');
    expect(t856.segments.find((s) => s[0] === 'SN1')).toEqual(['SN1', '', '3', 'EA']);
    const t846 = parseX12(build846({ reference: 'INV-1', items: [{ sku: 'CAJA', available: 25 }] }, e)).transactions[0]!;
    expect(t846.type).toBe('846');
    expect(t846.segments.find((s) => s[0] === 'QTY')).toEqual(['QTY', '33', '25', 'EA']);
  });
});

describe('fase 7: un supervisor arma un reporte sin código y lo exporta a XLSX', () => {
  it('lo arma, lo guarda y lo descarga en Excel con su propia sesión', async () => {
    const sup = await makeUser(env, 'supervisora', ['supervisor']);
    const saved = await run<{ id: string }>(env, sup, 'report.save', {
      name: 'Existencias de cajas', definition: { source: 'inventory', columns: ['location', 'sku', 'qty'], filters: [{ column: 'sku', op: 'eq', value: 'CAJA' }], sort: [{ column: 'location', dir: 'asc' }] },
    });
    const app = createApp(env.services);
    const headers = await loginHeaders(app, 'supervisora', 'password-1234');
    const x = await app.request(`/api/reports/${saved.id}/export`, { headers });
    expect(x.status).toBe(200);
    expect(x.headers.get('content-type')).toMatch(/spreadsheetml/);
    const book = readXlsx(new Uint8Array(await x.arrayBuffer()));
    expect(book[0]).toContain('SKU');
    expect(book.slice(1).every((row) => row.includes('CAJA'))).toBe(true);
  });
});

describe('rendimiento: los grupos de almacenamiento no cuestan si no hay reglas', () => {
  it('sin restricciones ni matriz se salta la revisión; la primera restricción aplica en el siguiente movimiento', async () => {
    const { orgHasGroupRules } = await import('../src/core/storage-groups.js');
    // Esta organización todavía no tiene grupos ni reglas.
    const [org] = await env.sql<{ id: string }[]>`SELECT id FROM wms.organization WHERE code = 'DEMO'`;
    await run(env, env.admin, 'item.create', { sku: 'HUM', description: 'Producto húmedo' });
    await run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'B-02-01-01', sku: 'HUM', delta: 5, category: 'found', reasonCode: 'INICIAL' });
    const before = await orgHasGroupRules(env.sql, org!.id);
    await run(env, env.admin, 'storage_group.create', { code: 'HUMEDO', name: 'Húmedo' });
    await run(env, env.admin, 'storage_group.assign', { groupCode: 'HUMEDO', targetKind: 'item', targetCode: 'HUM' });
    await run(env, env.admin, 'storage_group.restrict', { warehouseCode: 'WH1', locationCode: 'B-02-01-02', groupCode: 'HUMEDO', mode: 'deny' });
    expect(before).toBe(false);
    expect(await orgHasGroupRules(env.sql, org!.id)).toBe(true);
    await expect(run(env, env.admin, 'inventory.move', { warehouseCode: 'WH1', fromLocationCode: 'B-02-01-01', toLocationCode: 'B-02-01-02', sku: 'HUM', qty: 1 }))
      .rejects.toThrow(/no acepta ese grupo/);
  });
});

describe('capas de comandos: personalizar sin romper flujos', () => {
  it('una capa local agrega validaciones y resultados, pero su reemplazo no se salta esquema, permisos ni saldos', async () => {
    const operador = await makeUser(env, 'operador-capas', ['operator']);
    env.services.registry.extend('item.update', {
      layer: 'local', apiVersion: EXTENSION_API_VERSION,
      async before(_ctx, input: { description?: string }) {
        if (input.description?.includes('PROVISIONAL')) throw invalid('En este almacén no se guardan descripciones provisionales.');
      },
      async after(_ctx, _input, result) {
        return { ...(result as Record<string, unknown>), revisadoPor: 'capa local' };
      },
    });
    await expect(run(env, env.admin, 'item.update', { sku: 'CAJA', description: 'Caja PROVISIONAL' })).rejects.toThrow(/provisionales/);
    expect(await run(env, env.admin, 'item.update', { sku: 'CAJA', description: 'Caja de tornillos 1/4' })).toMatchObject({ revisadoPor: 'capa local' });

    // Reemplazo que intenta mover el doble de lo pedido: el núcleo sigue validando el saldo.
    env.services.registry.extend('inventory.move', {
      layer: 'local',
      async replace(ctx, input: { qty: number }, original) {
        return original(ctx, { ...input, qty: input.qty * 1000 });
      },
    });
    expect(env.services.registry.effectiveLayer('inventory.move')).toBe('local');
    await expect(run(env, env.admin, 'inventory.move', { warehouseCode: 'WH1', fromLocationCode: 'A-01-01-01', toLocationCode: 'A-01-01-02', sku: 'CAJA', qty: 1 }))
      .rejects.toThrow(/saldo suficiente/);
    // El esquema se valida antes de llegar a cualquier capa.
    await expect(run(env, env.admin, 'inventory.move', { warehouseCode: 'WH1', sku: 'CAJA', qty: -1 })).rejects.toThrow();
    // Y los permisos también: un operador no puede lo que no tiene, aunque exista una capa.
    await expect(run(env, operador, 'item.update', { sku: 'CAJA', description: 'Otra' })).rejects.toThrow(/permiso/i);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });

  it('una extensión escrita para otra versión de la API de extensiones no se carga y dice por qué', () => {
    expect(() => env.services.registry.extend('item.create', { layer: 'plugin', apiVersion: EXTENSION_API_VERSION + 1, async before() {} }))
      .toThrow(/versión .* de la API de extensiones/);
  });
});

describe('aviso de versión nueva (riesgo: instalaciones sin actualizar)', () => {
  it('lee versiones con o sin "v" y las compara', () => {
    expect(parseVersion('v1.2.3')).toBe('1.2.3');
    expect(parseVersion('0.10.0-beta')).toBe('0.10.0');
    expect(parseVersion('latest')).toBeNull();
    expect(compareVersions('0.10.0', '0.9.9')).toBeGreaterThan(0);
    expect(compareVersions('1.0.0', '1.0.0')).toBe(0);
    expect(readRelease({ tag_name: 'v9.0.0', html_url: 'javascript:alert(1)', body: 'Corrige un problema de seguridad' }))
      .toEqual({ version: '9.0.0', notes: 'Corrige un problema de seguridad', url: null, security: true });
  });

  it('apagado por defecto: sin UPDATE_CHECK_URL no llama a internet', async () => {
    resetVersionCheck();
    const fake = vi.fn();
    expect(await checkForUpdate(fake as unknown as typeof fetch, undefined)).toBeNull();
    expect(fake).not.toHaveBeenCalled();
    expect(versionStatus()).toMatchObject({ current: APP_VERSION, updateAvailable: false });
  });

  it('con una dirección https avisa si hay una más nueva; si falla, solo guarda el motivo', async () => {
    resetVersionCheck();
    const ok = (async () => new Response(JSON.stringify({ version: '99.0.0', notes: 'Notas', url: 'https://ejemplo.org/notas', security: true }))) as unknown as typeof fetch;
    const prev = process.env.UPDATE_CHECK_URL;
    process.env.UPDATE_CHECK_URL = 'https://ejemplo.org/version.json';
    try {
      await checkForUpdate(ok);
      expect(versionStatus()).toMatchObject({ checkEnabled: true, updateAvailable: true, latest: { version: '99.0.0', security: true }, error: null });
      const down = (async () => new Response('', { status: 500 })) as unknown as typeof fetch;
      await checkForUpdate(down);
      expect(versionStatus().error).toMatch(/500/);
      expect(versionStatus().updateAvailable).toBe(true); // se conserva lo último que sí se supo
      await checkForUpdate(ok, 'http://ejemplo.org/version.json');
      expect(versionStatus().error).toMatch(/https/);
    } finally {
      if (prev === undefined) delete process.env.UPDATE_CHECK_URL;
      else process.env.UPDATE_CHECK_URL = prev;
      resetVersionCheck();
    }
  });

  it('la pantalla Seguridad lo lee por /api/version: sin sesión no, operador no, administración sí', async () => {
    await makeUser(env, 'operador-version', ['operator']);
    await run(env, env.admin, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: [] });
    const app = createApp(env.services);
    expect((await app.request('/api/version')).status).toBe(401);
    const op = await loginHeaders(app, 'operador-version', 'password-1234');
    expect((await app.request('/api/version', { headers: op })).status).toBe(403);
    const admin = await loginHeaders(app, 'admin', 'admin-password-123');
    const res = await app.request('/api/version', { headers: admin });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ current: APP_VERSION, updateAvailable: false });
  });
});

