// Observabilidad (ola 7): código de rastreo, registro JSON sin secretos,
// rastreo de errores agrupados, /metrics, errores de la web y del gateway.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/http/app.js';
import { flushErrorTracking, fingerprint, normalizeMessage, parseDsn, topFrame, trackError } from '../src/obs/errores.js';
import { redact, redactText, setLogSink } from '../src/obs/log.js';
import { flushOtlp, otlpBody } from '../src/obs/otlp.js';
import { currentTraceId, newTraceId, span, spansOf, traceIdFromHeaders, withTrace } from '../src/obs/trace.js';
import { registerJob, runOneJob } from '../src/worker.js';
import { withErrorReporting, silentLogger } from '@almacen/gateway';
import { DEVICE_API } from '@almacen/device-contract';
import { basicWarehouse, createTestEnv, makeUser, query, run, type TestEnv } from './helpers.js';

let env: TestEnv;
let app: ReturnType<typeof createApp>;
let token: string;

const json = (body: unknown, extra: Record<string, string> = {}) => ({
  method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, ...extra }, body: JSON.stringify(body),
});

beforeAll(async () => {
  // Límite bajo para probarlo (se lee al crear la app).
  process.env.CLIENT_ERROR_RATE_PER_MINUTE = '4';
  env = await createTestEnv();
  app = createApp(env.services);
  delete process.env.CLIENT_ERROR_RATE_PER_MINUTE;
  await run(env, env.admin, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: [] });
  await basicWarehouse(env);
  const res = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'admin-password-123' }) });
  token = ((await res.json()) as { token: string }).token;
});
afterAll(async () => env?.close());
afterEach(() => setLogSink(null));

/** Captura las líneas de registro mientras corre fn. */
async function captureLogs(fn: () => Promise<unknown>) {
  const records: Record<string, unknown>[] = [];
  const lines: string[] = [];
  setLogSink((line, rec) => { lines.push(line); records.push(rec); }, 'debug');
  try { await fn(); } finally { setLogSink(null); }
  return { records, lines };
}

describe('código de rastreo (traceId)', () => {
  it('cada respuesta lleva x-trace-id y se continúa el traceparent de quien llama', async () => {
    const a = await app.request('/api/health');
    expect(a.headers.get('x-trace-id')).toMatch(/^[0-9a-f]{32}$/);
    const mine = newTraceId();
    const b = await app.request('/api/health', { headers: { traceparent: `00-${mine}-0123456789abcdef-01` } });
    expect(b.headers.get('x-trace-id')).toBe(mine);
    // Un valor raro se ignora (no se confía en texto libre).
    const c = await app.request('/api/health', { headers: { 'x-trace-id': 'hola; DROP TABLE' } });
    expect(c.headers.get('x-trace-id')).toMatch(/^[0-9a-f]{32}$/);
    expect(traceIdFromHeaders(() => '00-00000000000000000000000000000000-0123456789abcdef-01')).toBeNull();
  });

  it('el comando guarda el código en su bitácora y sus eventos, y el registro lo trae', async () => {
    let traceId = '';
    const { records } = await captureLogs(async () => {
      const res = await app.request('/api/commands/zone.create', json({ input: { warehouseCode: 'WH1', code: 'FRIO', name: 'Frío', kind: 'storage' } }));
      expect(res.status).toBe(200);
      traceId = res.headers.get('x-trace-id')!;
    });
    const [log] = await env.sql<{ trace_id: string; id: string }[]>`SELECT id, trace_id FROM wms.command_log WHERE command_name = 'zone.create' ORDER BY started_at DESC LIMIT 1`;
    expect(log!.trace_id).toBe(traceId);
    // Registro JSON: nivel, hora, traceId, organización, usuario, comando, duración y resultado.
    const cmd = records.find((r) => r.msg === 'comando' && r.command === 'zone.create')!;
    expect(cmd).toMatchObject({ level: 'debug', traceId, orgId: env.orgId, user: env.admin.id, result: 'ok' }); // los que salen bien van en debug (los lentos en info)
    expect(typeof cmd.ms).toBe('number');
    expect(typeof cmd.time).toBe('string');
    const http = records.find((r) => r.msg === 'peticion')!;
    expect(http).toMatchObject({ traceId, status: 200, method: 'POST' });
    // Pasos en memoria: el comando, su handler y el commit.
    const names = spansOf(traceId).map((s) => s.name);
    expect(names).toEqual(expect.arrayContaining(['POST /api/commands/zone.create', 'comando zone.create', 'handler zone.create', 'preparar', 'commit']));
  });

  it('un error devuelve el código en el cuerpo y queda en command_failure', async () => {
    const res = await app.request('/api/commands/zone.create', json({ input: { warehouseCode: 'NOEXISTE', code: 'X', name: 'X', kind: 'storage' } }));
    expect(res.status).toBeGreaterThanOrEqual(400);
    const body = (await res.json()) as { error: { traceId: string } };
    expect(body.error.traceId).toBe(res.headers.get('x-trace-id'));
    const [f] = await env.sql<{ trace_id: string }[]>`SELECT trace_id FROM wms.command_failure WHERE trace_id = ${body.error.traceId}`;
    expect(f).toBeDefined();
  });

  it('un comando fuera de HTTP también tiene código y el worker lo continúa en el trabajo', async () => {
    let seen: string | undefined;
    registerJob('prueba.traza', async () => { seen = currentTraceId(); return { ok: true }; });
    const id = newTraceId();
    await env.owner.begin(async (tx) => {
      await tx`SELECT set_config('wms.trace_id', ${id}, true)`;
      await tx`INSERT INTO wms.job (org_id, kind, payload) VALUES (${env.orgId}, 'prueba.traza', '{}')`;
    });
    const [job] = await env.sql<{ trace_id: string }[]>`SELECT trace_id FROM wms.job WHERE kind = 'prueba.traza'`;
    expect(job!.trace_id).toBe(id); // el DEFAULT toma la variable de sesión
    while (await runOneJob(env.services)) { /* corre lo pendiente */ }
    expect(seen).toBe(id);
    expect(spansOf(id).map((s) => s.name)).toContain('trabajo prueba.traza');
  });

  it('view.trace junta comandos y pasos, acepta el código corto y respeta permisos', async () => {
    const res = await app.request('/api/commands/zone.create', json({ input: { warehouseCode: 'WH1', code: 'SECO', name: 'Seco', kind: 'storage' } }));
    const traceId = res.headers.get('x-trace-id')!;
    const full = await query(env, env.admin, 'view.trace', { traceId });
    expect(full.found).toBe(true);
    expect(full.commands.map((c: { command: string }) => c.command)).toContain('zone.create');
    expect(full.steps.length).toBeGreaterThan(2);
    const short = await query(env, env.admin, 'view.trace', { traceId: traceId.slice(0, 10) });
    expect(short.traceId).toBe(traceId);
    const none = await query(env, env.admin, 'view.trace', { traceId: newTraceId() });
    expect(none.found).toBe(false);
    expect(none.steps).toEqual([]);
    const op = await makeUser(env, 'op_obs', ['operator']);
    await expect(query(env, op, 'view.trace', { traceId })).rejects.toThrow();
    await expect(query(env, op, 'view.errors', {})).rejects.toThrow();
    const soporte = await makeUser(env, 'soporte_obs', ['support']);
    expect((await query(env, soporte, 'view.trace', { traceId })).found).toBe(true);
  });
});

describe('registro sin secretos', () => {
  it('oculta campos sensibles y tokens, correos y contraseñas en textos', () => {
    const out = redact({
      password: 'muy-secreta', nested: { apiKey: 'k', authorization: 'Bearer x', ok: 'visible' }, count: 3,
      msg: 'falló con Bearer abcdefghijklmnop y aa_1234567890abcdef y aad_zzzzzzzzzzzz para ana@ejemplo.com',
      url: 'postgres://wms_app:clave123@db:5432/wms',
    }) as Record<string, any>;
    expect(out.password).toBe('[oculto]');
    expect(out.nested.apiKey).toBe('[oculto]');
    expect(out.nested.authorization).toBe('[oculto]');
    expect(out.nested.ok).toBe('visible');
    expect(out.count).toBe(3);
    const text = JSON.stringify(out);
    for (const secret of ['muy-secreta', 'abcdefghijklmnop', 'aa_1234567890abcdef', 'aad_zzzzzzzzzzzz', 'ana@ejemplo.com', 'clave123']) expect(text).not.toContain(secret);
    expect(redactText('https://x/api?token=abc123&otro=1')).toBe('https://x/api?token=[oculto]&otro=1');
  });

  it('un inicio de sesión fallido no escribe la contraseña en el registro', async () => {
    const { lines } = await captureLogs(async () => app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'contrasena-equivocada-xyz' }) }));
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) {
      expect(() => JSON.parse(l)).not.toThrow();
      expect(l).not.toContain('contrasena-equivocada-xyz');
    }
  });

  it('el error guardado tampoco lleva secretos', async () => {
    trackError(env.sql, { source: 'servidor', level: 'error', orgId: env.orgId, code: 'internal', where: 'prueba.secreto', message: 'falló la conexión postgres://u:superclave@h/db con token aa_abcdefgh12345678' });
    await flushErrorTracking();
    const [g] = await env.sql<{ message: string }[]>`SELECT message FROM wms.error_group WHERE where_at = 'prueba.secreto'`;
    expect(g!.message).not.toContain('superclave');
    expect(g!.message).not.toContain('aa_abcdefgh12345678');
  });
});

describe('rastreo de errores agrupados', () => {
  it('normaliza números, ids y textos, y quita líneas y hashes de la pila', () => {
    expect(normalizeMessage('No hay saldo de "SKU-1" en 12 piezas (a1b2c3d4-0000-4000-8000-000000000001)')).toBe('No hay saldo de <texto> en <n> piezas (<id>)');
    expect(topFrame('TypeError: x\n    at Pick (https://wms.local/assets/index-a1B2c3D4.js:10:22)')).toBe('at Pick (/assets/index.js)');
  });

  it('el mismo error en el mismo lugar suma; otro lugar es otro grupo', async () => {
    const base = { source: 'servidor' as const, level: 'error' as const, orgId: env.orgId, code: 'internal' };
    const fp1 = trackError(env.sql, { ...base, where: 'pick.confirm', message: 'Falló el renglón 15' });
    const fp2 = trackError(env.sql, { ...base, where: 'pick.confirm', message: 'Falló el renglón 27' });
    const fp3 = trackError(env.sql, { ...base, where: 'pack.close', message: 'Falló el renglón 15' });
    await flushErrorTracking();
    trackError(env.sql, { ...base, where: 'pick.confirm', message: 'Falló el renglón 99', traceId: 'a'.repeat(32) });
    await flushErrorTracking();
    expect(fp1).toBe(fp2);
    expect(fp1).not.toBe(fp3);
    expect(fp1).toBe(fingerprint({ source: 'servidor', code: 'internal', where: 'pick.confirm', message: 'Falló el renglón 1', stack: null }));
    const rows = await query(env, env.admin, 'view.errors', { search: 'renglón' });
    const g1 = rows.find((r: { fingerprint: string }) => r.fingerprint === fp1);
    expect(g1.count).toBe(3);
    expect(g1.trace_id).toBe('a'.repeat(32));
    expect(g1.message).toBe('Falló el renglón 99');
    expect(new Date(g1.first_seen_at).getTime()).toBeLessThanOrEqual(new Date(g1.last_seen_at).getTime());
    expect(rows.find((r: { fingerprint: string }) => r.fingerprint === fp3).count).toBe(1);
  });

  it('los rechazos de un comando quedan como aviso; resolver y volver a pasar reabre', async () => {
    await expect(run(env, env.admin, 'zone.create', { warehouseCode: 'NOEXISTE2', code: 'Y', name: 'Y', kind: 'storage' })).rejects.toThrow();
    await flushErrorTracking();
    const avisos = await query(env, env.admin, 'view.errors', { level: 'aviso' });
    const g = avisos.find((r: { where: string }) => r.where === 'zone.create');
    expect(g).toBeDefined();
    expect((await query(env, env.admin, 'view.errors', { level: 'error' })).some((r: { where: string }) => r.where === 'zone.create')).toBe(false);
    await run(env, env.admin, 'error.resolve', { fingerprint: g.fingerprint, note: 'era una prueba' });
    expect((await query(env, env.admin, 'view.errors', { level: 'aviso' })).some((r: { fingerprint: string }) => r.fingerprint === g.fingerprint)).toBe(false);
    await expect(run(env, env.admin, 'zone.create', { warehouseCode: 'NOEXISTE3', code: 'Y', name: 'Y', kind: 'storage' })).rejects.toThrow();
    await flushErrorTracking();
    expect((await query(env, env.admin, 'view.errors', { level: 'aviso' })).some((r: { fingerprint: string }) => r.fingerprint === g.fingerprint)).toBe(true);
  });

  it('una ráfaga del mismo error se junta en pocas escrituras sin perder la cuenta', async () => {
    const r = { source: 'worker' as const, level: 'error' as const, orgId: env.orgId, code: 'job_failed', where: 'rafaga', message: 'se cayó' };
    for (let k = 0; k < 50; k++) trackError(env.sql, r);
    await flushErrorTracking();
    const [g] = await env.sql<{ count: string }[]>`SELECT count FROM wms.error_group WHERE where_at = 'rafaga'`;
    expect(Number(g!.count)).toBe(50);
  });
});

describe('errores de la web, la pistola y el gateway', () => {
  it('la web manda un error con sesión; la ruta se guarda sin la consulta', async () => {
    const res = await app.request('/api/client-errors', json({
      source: 'pistola', kind: 'TypeError', message: "Cannot read properties of undefined (reading 'qty')",
      stack: 'TypeError: x\n    at Rf (https://wms.local/assets/index-abc12345.js:1:2)', route: '/rf?tarea=123&token=zzz', traceId: 'b'.repeat(32), release: '0.1.0',
    }));
    expect(res.status).toBe(202);
    expect(((await res.json()) as { stored: boolean }).stored).toBe(true);
    await flushErrorTracking();
    const rows = await query(env, env.admin, 'view.errors', { source: 'pistola' });
    expect(rows[0]).toMatchObject({ source: 'pistola', where: '/rf', code: 'TypeError', trace_id: 'b'.repeat(32), username: 'admin' });
  });

  it('sin sesión no se guarda, y hay límite de envíos por minuto', async () => {
    const anon = await app.request('/api/client-errors', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'x' }) });
    expect(anon.status).toBe(202);
    expect(((await anon.json()) as { stored: boolean }).stored).toBe(false);
    // Ya van 2 en este minuto; el límite de la prueba es 4.
    const statuses: number[] = [];
    for (let k = 0; k < 4; k++) statuses.push((await app.request('/api/client-errors', json({ message: `error ${k}` }))).status);
    expect(statuses).toContain(429);
    expect(statuses.filter((s) => s === 202).length).toBe(2);
  });

  it('el gateway manda sus errores con el token del equipo', async () => {
    const out = await run<{ token: string }>(env, env.admin, 'device.register', { warehouseCode: 'WH1', code: 'GW-OBS', name: 'Gateway', kind: 'other', protocol: 'http' });
    const res = await app.request(DEVICE_API.errors, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${out.token}` },
      body: JSON.stringify({ message: 'No se pudo abrir /dev/ttyUSB0', where: 'serial', code: 'ENOENT' }),
    });
    expect(res.status).toBe(202);
    await flushErrorTracking();
    const rows = await query(env, env.admin, 'view.errors', { source: 'gateway' });
    expect(rows[0]).toMatchObject({ source: 'gateway', code: 'ENOENT', where: 'GW-OBS · serial' });
    const bad = await app.request(DEVICE_API.errors, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer aad_falso' }, body: '{"message":"x"}' });
    expect(bad.status).toBe(401);
  });

  it('el registro del gateway manda cada error una vez por minuto', async () => {
    const sent: string[] = [];
    const log = withErrorReporting(silentLogger, async (_d, msg) => { sent.push(msg); });
    log.error('BASC-01', 'No contesta en 192.168.1.20:9100');
    log.error('BASC-01', 'No contesta en 192.168.1.21:9100'); // mismo error, otra IP: no se repite
    log.error('IMP-01', 'Sin papel');
    log.warn('IMP-01', 'aviso que no se manda');
    expect(sent).toEqual(['No contesta en 192.168.1.20:9100', 'Sin papel']);
  });
});

describe('métricas (/metrics)', () => {
  it('sin token solo desde la red interna; con METRICS_TOKEN exige el token', async () => {
    // app.request no trae IP de red: cuenta como de fuera.
    expect((await app.request('/metrics')).status).toBe(403);
    process.env.METRICS_TOKEN = 'token-de-metricas-123';
    try {
      expect((await app.request('/metrics', { headers: { authorization: 'Bearer otro' } })).status).toBe(403);
      const res = await app.request('/metrics', { headers: { authorization: 'Bearer token-de-metricas-123' } });
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/plain');
      const text = await res.text();
      expect(text).toMatch(/wms_command_duration_seconds_bucket\{command="zone.create",result="ok",le="0.1"\} \d+/);
      expect(text).toMatch(/wms_command_errors_total\{command="zone.create",code="[a-z_]+"\} \d+/);
      expect(text).toMatch(/wms_outbox_pending \d+/);
      expect(text).toMatch(/wms_jobs\{status="queued"\} \d+/);
      expect(text).toContain('wms_database_up 1');
      expect(text).toMatch(/wms_errors_total\{source="pistola",level="error"\} \d+/);
      expect(text).toContain('wms_worker_runs_total');
      // Un comando inventado no crea series nuevas.
      await app.request('/api/commands/no.existe', json({ input: {} }));
      const again = await (await app.request('/metrics', { headers: { authorization: 'Bearer token-de-metricas-123' } })).text();
      expect(again).not.toContain('no.existe');
      expect(again).toContain('command="desconocido"');
    } finally {
      delete process.env.METRICS_TOKEN;
    }
  });
});

describe('exportación opcional (OpenTelemetry y Sentry/GlitchTip)', () => {
  it('sin OTEL_EXPORTER_OTLP_ENDPOINT no manda nada; con la variable manda OTLP/JSON', async () => {
    const calls: { url: string; body: any }[] = [];
    const fakeFetch = (async (url: string, init: RequestInit) => { calls.push({ url, body: JSON.parse(String(init.body)) }); return new Response('{}'); }) as unknown as typeof fetch;
    await withTrace(null, () => span('sin colector', undefined, async () => undefined));
    expect(await flushOtlp(fakeFetch)).toBe(0);
    process.env.OTEL_EXPORTER_OTLP_ENDPOINT = 'http://colector:4318/';
    try {
      const id = newTraceId();
      await withTrace(id, () => span('con colector', { 'wms.command': 'x' }, async () => undefined));
      expect(await flushOtlp(fakeFetch)).toBe(1);
      expect(calls[0]!.url).toBe('http://colector:4318/v1/traces');
      const s = calls[0]!.body.resourceSpans[0].scopeSpans[0].spans[0];
      expect(s).toMatchObject({ traceId: id, name: 'con colector', status: { code: 1 } });
      expect(BigInt(s.endTimeUnixNano)).toBeGreaterThanOrEqual(BigInt(s.startTimeUnixNano));
    } finally {
      delete process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
    }
    expect(otlpBody([]).resourceSpans[0]!.resource.attributes[0]!.value.stringValue).toBe('almacen-abierto');
  });

  it('con SENTRY_DSN manda el error al store de Sentry o GlitchTip (solo nivel error, una vez por huella por minuto)', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const original = globalThis.fetch;
    globalThis.fetch = (async (url: string, init: RequestInit) => { calls.push({ url: String(url), init }); return new Response('{}'); }) as unknown as typeof fetch;
    process.env.SENTRY_DSN = 'https://llavepublica@glitchtip.local/3';
    try {
      const r = { source: 'servidor' as const, orgId: env.orgId, code: 'internal', where: 'prueba.sentry', message: 'se cayó algo' };
      trackError(env.sql, { ...r, level: 'error' });
      await flushErrorTracking();
      trackError(env.sql, { ...r, level: 'error' }); // misma huella en menos de un minuto: no se repite
      trackError(env.sql, { ...r, where: 'prueba.sentry.aviso', level: 'aviso' }); // los avisos no salen
      await flushErrorTracking();
      await new Promise((res) => setTimeout(res, 20));
      const sentry = calls.filter((c) => c.url.includes('glitchtip.local'));
      expect(sentry).toHaveLength(1);
      expect(sentry[0]!.url).toBe('https://glitchtip.local/api/3/store/');
      expect((sentry[0]!.init.headers as Record<string, string>)['x-sentry-auth']).toContain('sentry_key=llavepublica');
      const body = JSON.parse(String(sentry[0]!.init.body));
      expect(body).toMatchObject({ level: 'error', transaction: 'prueba.sentry', tags: { source: 'servidor', code: 'internal' } });
    } finally {
      globalThis.fetch = original;
      delete process.env.SENTRY_DSN;
    }
  });

  it('entiende el DSN de Sentry o GlitchTip', () => {
    expect(parseDsn('https://abc123@glitchtip.miempresa.mx/7')).toEqual({ storeUrl: 'https://glitchtip.miempresa.mx/api/7/store/', key: 'abc123' });
    expect(parseDsn('no es un dsn')).toBeNull();
    expect(parseDsn(undefined)).toBeNull();
  });
});
