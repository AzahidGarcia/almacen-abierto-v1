// API HTTP. Todo lo que escribe pasa por POST /api/commands/:nombre,
// y todo lo que lee por POST /api/queries/:nombre. Así cada acción tiene un
// solo camino, con los mismos permisos, auditoría e idempotencia.
import { sanitizeRuleData } from '../core/custom-rules.js';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { z } from 'zod';
import { AppError, forbidden, invalid } from '../core/errors.js';
import { listSettingDefinitions, MFA_REQUIRED_ROLES, resolveSetting } from '../core/config.js';
import { runQuery } from '../core/queries.js';
import { buildOpenApi } from '../docs/generate.js';
import { parseInput, toAppError } from '../core/bus.js';
import { verifyAudit } from '../core/audit.js';
import { hasPermission } from '../core/authz.js';
import type { Actor } from '../core/types.js';
import type { Services } from '../modules/index.js';
import { bootstrapOrganization } from '../modules/security.js';
import { SESSION_HOURS_SETTING, SESSION_MAX_DAYS, SESSION_WARNING_SETTING, type A11yPrefs } from '../modules/accessibility.js';
import { receiveMessage } from '../modules/integrations.js';
import { askAi, askInput, explainErrorAi, explainInput, proposeAi, proposeInput, suggestMappingAi, suggestMappingInput } from '../modules/ai.js';
import { applyColumnMap, customTemplateColumns, rowsToInputs, templateColumns, templateDetails } from '../modules/imports.js';
import { loadFieldDefs, type CustomEntity } from '../core/custom-fields.js';
import { readXlsx, writeXlsxSheets } from '../integrations/xlsx.js';
import type { JsonSchema } from '../integrations/schema-types.js';
import { parse as parseCsv } from 'csv-parse/sync';
import { stringify as stringifyCsv } from 'csv-stringify/sync';
import { loadApiKeyActor, loadUserActor, userRoleCodes } from '../security/actors.js';
import { hashPassword, randomToken, safeEqual, sha256, verifyPassword, totpStep } from '../security/crypto.js';
import { clientIp, rateLimit, securityHeaders } from './security.js';
import { appRolePrivileges, privilegeWarnings } from '../core/privilegios-db.js';
import { recordSecurityEvent } from '../core/anomalias.js';
import { versionStatus } from '../core/version.js';
import { isDeviceApiPath, registerDeviceRoutes } from './devices.js';
import { registerEnvironmentRoutes } from './ambientes.js';
import { registerChatRoutes } from './chatbot.js';
import { guardedAi } from '../modules/ai-chat.js';
import { appEnv } from '../core/ambiente.js';
import { observeHttp, registerObservabilityRoutes } from '../obs/http.js';
import { trackError, wasTracked } from '../obs/errores.js';
import { currentTraceId } from '../obs/trace.js';
import { conIdioma, encabezadoEligeIdioma, guardandoEnEspanol, idiomaActual, idiomaDePeticion, t } from '../idiomas/index.js';
import { idiomaPlataforma } from '../modules/idioma.js';

type Env = { Variables: { actor: Actor | null; viaCookie: boolean; sessionId: string | null } };

const SESSION_COOKIE = 'aa_session';
// Duración por defecto; cada organización la puede cambiar con el ajuste security.session_hours.
const SESSION_HOURS = Number(process.env.SESSION_HOURS ?? 12);
const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;
// Hash ficticio para que un usuario inexistente tarde lo mismo que uno real.
const DUMMY_HASH = 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';

export interface AppOptions {
  /** Middleware extra (por ejemplo rutas de integraciones o archivos estáticos). */
  extend?: (app: Hono<Env>, services: Services) => void;
}

export function createApp(services: Services, options: AppOptions = {}) {
  const { sql, registry, bus } = services;
  const app = new Hono<Env>();

  // Idioma de la petición: todo lo que sigue responde en él (src/idiomas/index.ts).
  app.use('*', (c, next) => conIdioma(idiomaDePeticion(c.req.header('accept-language'), getCookie(c, 'idioma')), next));
  // Código de rastreo (x-trace-id), registro y métricas de cada petición (obs/http.ts).
  app.use('*', observeHttp());
  app.use('*', securityHeaders);
  app.use('/api/*', bodyLimit({ maxSize: 30 * 1024 * 1024, onError: (c) => c.json({ error: { code: 'too_large', message: t('El envío es demasiado grande.') } }, 413) }));
  // La API de equipos tiene su propio límite POR EQUIPO (http/devices.ts): un gateway
  // con muchos equipos sale de una sola IP y no debe chocar con el límite por IP.
  const ipLimit = rateLimit({ windowMs: 60_000, max: Number(process.env.RATE_LIMIT_PER_MINUTE ?? 600), key: (c) => clientIp(c) });
  app.use('/api/*', (c, next) => (isDeviceApiPath(c.req.path) ? next() : ipLimit(c, next)));
  app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60_000, max: Number(process.env.LOGIN_RATE_LIMIT ?? 20), key: (c) => `login:${clientIp(c)}` }));

  // ---------- Autenticación: cookie de sesión, token Bearer o llave de API ----------
  app.use('/api/*', async (c, next) => {
    c.set('actor', null);
    c.set('viaCookie', false);
    c.set('sessionId', null);
    let idiomaUsuario: string | null = null; // el idioma guardado en la cuenta, si entró una persona
    const auth = c.req.header('authorization');
    const bearer = auth?.startsWith('Bearer ') ? auth.slice(7).trim() : null;
    const cookie = getCookie(c, SESSION_COOKIE);
    if (bearer?.startsWith('aad_')) {
      // Token de equipo: lo revisan solo las rutas de equipos (http/devices.ts).
    } else if (bearer?.startsWith('aa_')) {
      c.set('actor', await loadApiKeyActor(sql, bearer));
    } else {
      const token = bearer ?? cookie;
      if (token) {
        const [s] = await sql<{ id: string; user_id: string; mfa_verified: boolean; locale: string | null }[]>`
          UPDATE wms.session SET last_seen_at = now()
          WHERE token_hash = ${sha256(token)} AND revoked_at IS NULL AND expires_at > now()
          RETURNING id, user_id, mfa_verified, (SELECT u.locale FROM wms.app_user u WHERE u.id = user_id) AS locale`;
        if (s) {
          c.set('actor', await loadUserActor(sql, s.user_id, s.mfa_verified));
          c.set('viaCookie', !bearer);
          c.set('sessionId', s.id);
          idiomaUsuario = s.locale;
        }
      }
    }
    // CSRF: con cookie, toda escritura exige una cabecera propia que un
    // sitio ajeno no puede mandar sin permiso CORS.
    if (c.get('viaCookie') && c.req.method !== 'GET' && c.req.header('x-almacen-csrf') !== '1') {
      return c.json({ error: { code: 'csrf', message: t('Falta la cabecera de protección CSRF.') } }, 403);
    }
    // Ya se sabe quién es: si la petición no trae su idioma en el encabezado,
    // contesta en el de su cuenta o en el de su plataforma (modules/idioma.ts).
    const actor = c.get('actor');
    const encabezado = c.req.header('accept-language');
    if (actor && !encabezadoEligeIdioma(encabezado)) {
      const plataforma = idiomaUsuario ? null : await idiomaPlataforma(sql, actor.orgId);
      return conIdioma(idiomaDePeticion(encabezado, getCookie(c, 'idioma'), { usuario: idiomaUsuario, plataforma }), next);
    }
    await next();
  });

  const requireActor = (c: Context<Env>): Actor => {
    const actor = c.get('actor');
    if (!actor) throw new AppError('unauthenticated', t('Inicia sesión para continuar.'), 401);
    return actor;
  };

  /** Si el rol exige MFA y el usuario no lo activó, solo puede activarlo. */
  const enforceMfa = async (actor: Actor, target: string) => {
    if (actor.kind !== 'user' || !actor.id) return;
    if (target.startsWith('me.') || target === 'view.me' || target === 'view.theme' || target === 'view.my_accessibility') return;
    const [u] = await sql<{ mfa_enabled: boolean; must_change_password: boolean }[]>`SELECT mfa_enabled, must_change_password FROM wms.app_user WHERE id = ${actor.id}`;
    if (u?.must_change_password) throw forbidden(t('Cambia tu contraseña temporal antes de continuar.'), { mustChangePassword: true });
    const required = (await resolveSetting<string[]>(sql, actor.orgId, MFA_REQUIRED_ROLES.key)).value;
    if (!required.length) return;
    const roles = await userRoleCodes(sql, actor.id);
    // "*" en la lista = cualquier usuario con todos los permisos, aunque su rol
    // se llame distinto de "admin" (un rol de administración creado a mano).
    const fullAccess = required.includes('*') && actor.permissions.includes('*');
    if ((fullAccess || roles.some((r) => required.includes(r))) && !u?.mfa_enabled) {
      throw forbidden(t('Tu rol requiere segundo factor (MFA). Actívalo en tu perfil para continuar.'), { mfaSetupRequired: true });
    }
  };

  /** Horas de sesión de la organización (ajuste security.session_hours o variable SESSION_HOURS). */
  const sessionHours = async (orgId: string): Promise<number> => {
    const r = await resolveSetting<number>(sql, orgId, SESSION_HOURS_SETTING.key);
    return r.source.scopeKind === 'default' ? SESSION_HOURS : r.value;
  };

  app.onError((err, c) => {
    const e = toAppError(err);
    // Las fallas del servidor fuera de un comando (el bus ya anota las suyas) van al rastreo de errores.
    if (e.status >= 500 && !wasTracked(e) && !wasTracked(err)) {
      const actor = c.get('actor');
      trackError(sql, { source: 'servidor', level: 'error', orgId: actor?.orgId ?? null, userId: actor?.id ?? null, code: e.code,
        where: `${c.req.method} ${c.req.routePath}`, message: err instanceof Error ? err.message : e.message, stack: err instanceof Error ? err.stack : null });
    }
    // traceId: el "código de rastreo" que la web muestra para que soporte lo busque.
    return c.json({ error: { code: e.code, message: e.message, details: e.details, traceId: currentTraceId() } }, e.status as 400);
  });

  // La API completa en OpenAPI 3.1, generada del registro de comandos (una vez por idioma).
  const openapi = new Map<string, unknown>();
  app.get('/api/openapi.json', (c) => {
    const idioma = idiomaActual();
    if (!openapi.has(idioma)) openapi.set(idioma, buildOpenApi(registry.describe()));
    return c.json(openapi.get(idioma) as object);
  });

  app.get('/api/health', async (c) => {
    await sql`SELECT 1`;
    return c.json({ ok: true, service: 'almacen-abierto' });
  });

  // ---------- Primer arranque: crear organización y administrador ----------
  app.get('/api/setup/status', async (c) => {
    const [row] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.organization`;
    return c.json({ needsSetup: (row?.n ?? 0) === 0, setupTokenRequired: true });
  });

  app.post('/api/setup', async (c) => {
    const expected = process.env.SETUP_TOKEN;
    const body = await c.req.json();
    const input = parseInput(z.object({
      setupToken: z.string(), orgCode: z.string().min(2).max(32), orgName: z.string().min(2),
      adminUsername: z.string().min(3), adminPassword: z.string().min(10), adminName: z.string().min(2),
    }), body);
    // Sin SETUP_TOKEN configurado no se puede crear desde la web: evita que
    // un desconocido tome una instalación recién publicada.
    if (!expected || !safeEqual(sha256(input.setupToken), sha256(expected))) throw forbidden(t('Token de instalación inválido.'));
    const [row] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.organization`;
    if ((row?.n ?? 0) > 0) throw forbidden(t('La instalación ya está configurada.'));
    const out = await bootstrapOrganization(sql, input);
    return c.json({ ok: true, orgId: out.orgId });
  });

  // ---------- Sesión ----------
  app.post('/api/auth/login', async (c) => {
    const input = parseInput(z.object({
      username: z.string().trim().toLowerCase().min(1), password: z.string().min(1), totp: z.string().optional(),
    }), await c.req.json());
    const [u] = await sql<{ id: string; org_id: string; password_hash: string; locked_until: Date | null; archived_at: Date | null;
      mfa_enabled: boolean; mfa_secret: string | null; failed_logins: number; must_change_password: boolean }[]>`
      SELECT id, org_id, password_hash, locked_until, archived_at, mfa_enabled, mfa_secret, failed_logins, must_change_password
      FROM wms.app_user WHERE username = ${input.username}`;
    const ok = await verifyPassword(input.password, u?.password_hash ?? DUMMY_HASH);
    const bad = () => new AppError('bad_credentials', t('Usuario o contraseña incorrectos.'), 401);
    // Cada intento fallido queda en security_event: el detector de actividad
    // anormal (core/anomalias.ts) avisa si hay muchos en poco tiempo.
    const logFailure = (reason: string) => recordSecurityEvent(sql, {
      orgId: u?.org_id ?? null, kind: 'login_failed', userId: u?.id ?? null, username: input.username.slice(0, 80), ip: clientIp(c), detail: { reason },
    });
    if (!u || u.archived_at) {
      await logFailure(u ? 'archived' : 'unknown_user');
      throw bad();
    }
    if (u.locked_until && u.locked_until > new Date()) {
      await logFailure('locked');
      throw new AppError('locked', t('Usuario bloqueado temporalmente por intentos fallidos. Intenta más tarde.'), 423);
    }
    if (!ok) {
      await logFailure('bad_password');
      const failed = u.failed_logins + 1;
      await sql`UPDATE wms.app_user SET failed_logins = ${failed},
                locked_until = ${failed >= MAX_FAILED_LOGINS ? sql`now() + make_interval(mins => ${LOCK_MINUTES})` : null}
                WHERE id = ${u.id}`;
      if (failed >= MAX_FAILED_LOGINS) {
        await sql`INSERT INTO wms.security_alert (org_id, kind, user_id, detail)
                  VALUES (${u.org_id}, 'login_lockout', ${u.id}, ${sql.json({ ip: clientIp(c) })})`;
      }
      throw bad();
    }
    if (u.mfa_enabled) {
      if (!input.totp) return c.json({ mfaRequired: true }, 401);
      const step = u.mfa_secret ? totpStep(u.mfa_secret, input.totp) : null;
      if (step === null) {
        await logFailure('bad_totp');
        throw new AppError('bad_totp', t('El código del segundo factor no es válido.'), 401);
      }
      // Un mismo código no sirve dos veces.
      const fresh = await sql`UPDATE wms.app_user SET mfa_last_step = ${step} WHERE id = ${u.id} AND (mfa_last_step IS NULL OR mfa_last_step < ${step}) RETURNING id`;
      if (!fresh[0]) throw new AppError('bad_totp', t('Ese código ya se usó. Espera el siguiente.'), 401);
    }
    const token = randomToken();
    const hours = await sessionHours(u.org_id);
    await sql`UPDATE wms.app_user SET failed_logins = 0, locked_until = NULL WHERE id = ${u.id}`;
    await sql`INSERT INTO wms.session (org_id, user_id, token_hash, mfa_verified, user_agent, ip, expires_at)
              VALUES (${u.org_id}, ${u.id}, ${sha256(token)}, ${u.mfa_enabled}, ${c.req.header('user-agent') ?? null}, ${clientIp(c)},
                      now() + make_interval(hours => ${hours}))`;
    await sql`INSERT INTO wms.audit_log (org_id, actor_kind, actor_id, action, entity, entity_id, after)
              VALUES (${u.org_id}, 'user', ${u.id}, 'auth.login', 'app_user', ${u.id}, ${sql.json({ ip: clientIp(c) })})`;
    setCookie(c, SESSION_COOKIE, token, {
      httpOnly: true, sameSite: 'Strict', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: hours * 3600,
    });
    // El token también se devuelve para clientes que no usan cookies (terminales, apps).
    return c.json({ ok: true, token, mustChangePassword: u.must_change_password });
  });

  // ---------- Tiempo de sesión ajustable (WCAG 2.2.1) ----------
  // La pantalla pregunta cuándo expira la sesión para avisar antes y ofrecer
  // "Seguir conectado". Extender no da permisos nuevos: solo mueve la hora de
  // expiración de la MISMA sesión, nunca más allá de SESSION_MAX_DAYS desde
  // que se entró, y queda en la auditoría.
  app.get('/api/auth/session', async (c) => {
    const actor = requireActor(c);
    const id = c.get('sessionId');
    if (!id) throw invalid(t('Esta consulta es para sesiones de persona, no para llaves de API.'));
    const [s] = await sql<{ expires_at: Date; max_at: Date }[]>`
      SELECT expires_at, created_at + make_interval(days => ${SESSION_MAX_DAYS}) AS max_at FROM wms.session WHERE id = ${id}`;
    const [u] = await sql<{ a11y_prefs: A11yPrefs }[]>`SELECT a11y_prefs FROM wms.app_user WHERE id = ${actor.id}`;
    const orgWarning = (await resolveSetting<number>(sql, actor.orgId, SESSION_WARNING_SETTING.key)).value;
    return c.json({
      expiresAt: s!.expires_at.toISOString(),
      // Se puede extender mientras no se llegue al límite absoluto.
      canExtend: s!.expires_at < s!.max_at,
      warningMinutes: u?.a11y_prefs?.sessionWarningMinutes ?? orgWarning,
      serverTime: new Date().toISOString(),
    });
  });

  app.post('/api/auth/session/extend', async (c) => {
    const actor = requireActor(c);
    const id = c.get('sessionId');
    if (!id) throw invalid(t('Esta acción es para sesiones de persona, no para llaves de API.'));
    const hours = await sessionHours(actor.orgId);
    const [s] = await sql<{ expires_at: Date }[]>`
      UPDATE wms.session
      SET expires_at = least(now() + make_interval(hours => ${hours}), created_at + make_interval(days => ${SESSION_MAX_DAYS}))
      WHERE id = ${id} AND revoked_at IS NULL AND expires_at > now()
      RETURNING expires_at`;
    if (!s) throw new AppError('unauthenticated', t('La sesión ya expiró. Vuelve a entrar.'), 401);
    await sql`INSERT INTO wms.audit_log (org_id, actor_kind, actor_id, action, entity, entity_id, after)
              VALUES (${actor.orgId}, 'user', ${actor.id}, 'auth.session_extend', 'session', ${id}, ${sql.json({ expiresAt: s.expires_at.toISOString() })})`;
    // La cookie también se renueva para que el navegador no la tire antes.
    const cookie = getCookie(c, SESSION_COOKIE);
    if (cookie && c.get('viaCookie')) {
      const seconds = Math.max(60, Math.floor((s.expires_at.getTime() - Date.now()) / 1000));
      setCookie(c, SESSION_COOKIE, cookie, {
        httpOnly: true, sameSite: 'Strict', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: seconds,
      });
    }
    return c.json({ ok: true, expiresAt: s.expires_at.toISOString() });
  });

  app.post('/api/auth/logout', async (c) => {
    const id = c.get('sessionId');
    if (id) await sql`UPDATE wms.session SET revoked_at = now() WHERE id = ${id}`;
    deleteCookie(c, SESSION_COOKIE, { path: '/' });
    return c.json({ ok: true });
  });

  app.post('/api/auth/change-password', async (c) => {
    const actor = requireActor(c);
    if (actor.kind !== 'user') throw forbidden(t('Solo para personas.'));
    const input = parseInput(z.object({ currentPassword: z.string(), newPassword: z.string().min(10).max(200) }), await c.req.json());
    const [u] = await sql<{ password_hash: string }[]>`SELECT password_hash FROM wms.app_user WHERE id = ${actor.id}`;
    if (!u || !(await verifyPassword(input.currentPassword, u.password_hash))) throw invalid(t('La contraseña actual no coincide.'));
    if (input.currentPassword === input.newPassword) throw invalid(t('La nueva contraseña debe ser distinta.'));
    await sql.begin(async (tx) => {
      await tx`UPDATE wms.app_user SET password_hash = ${await hashPassword(input.newPassword)}, must_change_password = false WHERE id = ${actor.id}`;
      // Cierra las demás sesiones.
      await tx`UPDATE wms.session SET revoked_at = now() WHERE user_id = ${actor.id} AND id <> ${c.get('sessionId')} AND revoked_at IS NULL`;
      await tx`INSERT INTO wms.audit_log (org_id, actor_kind, actor_id, action, entity, entity_id)
               VALUES (${actor.orgId}, 'user', ${actor.id}, 'auth.change_password', 'app_user', ${actor.id})`;
    });
    return c.json({ ok: true });
  });

  // ---------- Metadatos: comandos, consultas y ajustes disponibles ----------
  app.get('/api/meta', async (c) => {
    const actor = requireActor(c);
    const meta = registry.describe();
    return c.json({
      commands: meta.commands.map((m) => ({ ...m, allowed: hasPermission(actor.permissions, m.permission) })),
      queries: meta.queries.map((q) => ({ ...q, allowed: hasPermission(actor.permissions, q.permission) })),
      settings: listSettingDefinitions().map((s) => ({ key: s.key, label: s.label, description: s.description, scopes: s.scopes, default: s.default })),
    });
  });

  // ---------- Comandos y consultas ----------
  app.post('/api/commands/:name', async (c) => {
    const actor = requireActor(c);
    const name = c.req.param('name');
    await enforceMfa(actor, name);
    const body = (await c.req.json().catch(() => ({}))) as { input?: unknown; idempotencyKey?: string; dryRun?: boolean; ruleData?: unknown };
    const idempotencyKey = c.req.header('idempotency-key') ?? body.idempotencyKey;
    if (idempotencyKey && idempotencyKey.length > 200) throw invalid(t('La llave de idempotencia es demasiado larga.'));
    // ruleData: datos extra que pidió una regla propia (por ejemplo un segundo escaneo).
    const ruleData = sanitizeRuleData(body.ruleData);
    const out = await bus.execute(actor, name, body.input ?? {}, { idempotencyKey, dryRun: !!body.dryRun, ruleData });
    return c.json(out, out.status === 'pending_approval' ? 202 : 200);
  });

  app.post('/api/queries/:name', async (c) => {
    const actor = requireActor(c);
    const name = c.req.param('name');
    await enforceMfa(actor, name);
    const body = (await c.req.json().catch(() => ({}))) as { input?: unknown };
    return c.json({ result: await runQuery(sql, registry, actor, name, body.input ?? {}) });
  });

  // ---------- Asistente de IA (opcional, apagado por defecto) ----------
  // Fuera de transacciones de base: la llamada al modelo puede tardar.
  const aiLimit = rateLimit({ windowMs: 60_000, max: 20, key: (c) => `ai:${clientIp(c)}` });
  // Pasan por guardedAi (modules/ai-chat.ts): cuotas, tope de tamaño, bitácora y bloqueos como el chat.
  app.post('/api/ai/ask', aiLimit, async (c) => {
    const actor = requireActor(c);
    await enforceMfa(actor, 'ai.ask');
    const input = parseInput(askInput, await c.req.json());
    return c.json(await guardandoEnEspanol(() => guardedAi(services, actor, 'consulta', input.question, () => askAi(services, actor, input))));
  });
  app.post('/api/ai/propose', aiLimit, async (c) => {
    const actor = requireActor(c);
    await enforceMfa(actor, 'ai.propose');
    const input = parseInput(proposeInput, await c.req.json());
    return c.json(await guardandoEnEspanol(() => guardedAi(services, actor, 'accion', input.instruction, () => proposeAi(services, actor, input))));
  });
  app.post('/api/ai/suggest-mapping', aiLimit, async (c) => {
    const actor = requireActor(c);
    await enforceMfa(actor, 'ai.ask');
    const input = parseInput(suggestMappingInput, await c.req.json());
    return c.json(await guardandoEnEspanol(() => guardedAi(services, actor, 'consulta', t('Sugerir mapeo de {n} columnas', { n: input.columns.length }), () => suggestMappingAi(services, actor, input))));
  });
  app.post('/api/ai/explain', aiLimit, async (c) => {
    const actor = requireActor(c);
    await enforceMfa(actor, 'ai.ask');
    const input = parseInput(explainInput, await c.req.json());
    return c.json(await guardandoEnEspanol(() => guardedAi(services, actor, 'error', t('Explicar error: {error}', { error: input.error }), () => explainErrorAi(services, actor, input))));
  });

  // ---------- Integraciones: bandeja de entrada ----------
  // Ejemplo: POST /api/integrations/ERP/messages con cabeceras
  //   Authorization: Bearer aa_...            (llave de API del sistema externo)
  //   X-Almacen-Message-Id: <único por mensaje>
  //   X-Almacen-Message-Type: pedido@1        (o x12.940@1 para EDI)
  //   X-Almacen-Timestamp / X-Almacen-Signature (si el endpoint pide firma)
  app.post('/api/integrations/:endpoint/messages', async (c) => {
    const actor = requireActor(c);
    const body = await c.req.text();
    // La bandeja guarda sus errores en español (los lee cualquiera después).
    const out = await guardandoEnEspanol(() => receiveMessage(services, actor, {
      endpointCode: c.req.param('endpoint'),
      messageId: c.req.header('x-almacen-message-id'),
      messageType: c.req.header('x-almacen-message-type'),
      correlationId: c.req.header('x-almacen-correlation-id'),
      occurredAt: c.req.header('x-almacen-occurred-at'),
      contentType: c.req.header('content-type') ?? 'application/json',
      timestamp: c.req.header('x-almacen-timestamp'),
      signature: c.req.header('x-almacen-signature'),
      body,
    }));
    return c.json(out, out.status === 'rejected' || out.status === 'needs_review' ? 422 : out.duplicate ? 200 : 201);
  });

  // ---------- Migración: plantillas y lectura de archivos ----------
  const importableSchema = (actor: Actor, name: string) => {
    const meta = registry.describe().commands.find((m) => m.name === name && m.importable);
    if (!meta) throw invalid(t('"{name}" no se puede cargar por archivo.', { name }));
    if (!hasPermission(actor.permissions, 'import.create') || !hasPermission(actor.permissions, meta.permission)) throw forbidden();
    return meta.input as JsonSchema;
  };

  app.get('/api/import/template/:command', async (c) => {
    const actor = requireActor(c);
    const name = c.req.param('command');
    const schema = importableSchema(actor, name);
    // Campos personalizados de la organización: una columna por campo (customFields.<codigo>).
    const custom = await customTemplateColumns(schema, (entity) => loadFieldDefs(sql, actor.orgId, entity as CustomEntity));
    const cols = [...templateColumns(schema).map((x) => x.name), ...custom.map((x) => x.name)];
    if (c.req.query('format') === 'xlsx') {
      // Hoja 1: datos (con una fila de ejemplo). Hoja 2: instrucciones con tipo, si es obligatoria y ejemplo.
      const details = [...templateDetails(schema), ...custom];
      const book = writeXlsxSheets([
        { name: name.slice(0, 31), header: cols, rows: [] },
        { name: t('Instrucciones'), header: [t('Columna'), t('Obligatoria'), t('Tipo'), t('Ejemplo'), t('Descripción')],
          rows: details.map((d) => [d.name, d.required ? t('sí') : 'no', d.type, d.example, d.description]) },
      ]);
      return c.body(new Uint8Array(book) as Uint8Array<ArrayBuffer>, 200, {
        'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'content-disposition': `attachment; filename="plantilla-${name}.xlsx"`,
      });
    }
    return c.body(stringifyCsv([cols]), 200, { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="plantilla-${name}.csv"` });
  });

  app.post('/api/import/parse', async (c) => {
    const actor = requireActor(c);
    const input = parseInput(z.object({
      command: z.string(), fileName: z.string().max(200), contentBase64: z.string().max(40 * 1024 * 1024),
      // Mapeo de columnas opcional: { "columna de la plantilla": "columna del archivo" }.
      columnMap: z.record(z.string(), z.string()).optional(),
    }), await c.req.json());
    const schema = importableSchema(actor, input.command);
    const data = Buffer.from(input.contentBase64, 'base64');
    let table: string[][];
    if (/\.xlsx$/i.test(input.fileName)) table = readXlsx(new Uint8Array(data));
    else table = parseCsv(data, { bom: true, skip_empty_lines: true, relax_column_count: true, delimiter: [',', ';', '\t'] }) as string[][];
    if (input.columnMap) table = applyColumnMap(table, input.columnMap);
    try {
      return c.json(rowsToInputs(schema, table));
    } catch (err) {
      // Si los encabezados no son los de la plantilla, se regresan para emparejarlos.
      const e = toAppError(err);
      return c.json({ error: { code: e.code, message: e.message, details: { headers: table[0] ?? [], templateColumns: templateColumns(schema).map((x) => x.name) } } }, 422);
    }
  });

  // Errores de un lote en CSV, para corregir en Excel y volver a subir.
  app.get('/api/import/:batchId/errors.csv', async (c) => {
    const actor = requireActor(c);
    if (!hasPermission(actor.permissions, 'import.create')) throw forbidden();
    const rows = await runQuery(sql, registry, actor, 'view.import_rows', { batchId: c.req.param('batchId'), limit: 20000 }) as { row_no: number; status: string; error: string | null; input: Record<string, unknown> }[];
    const bad = rows.filter((r) => r.status === 'invalid' || r.status === 'failed');
    const keys = [...new Set(bad.flatMap((r) => Object.keys(r.input ?? {})))];
    const table = [['fila', 'error', ...keys], ...bad.map((r) => [String(r.row_no), r.error ?? '', ...keys.map((k) => {
      const v = r.input?.[k];
      return typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? '');
    })])];
    return c.body(stringifyCsv(table), 200, { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="errores-${c.req.param('batchId')}.csv"` });
  });

  // ---------- Reportes armables: exportar a Excel (XLSX) o CSV ----------
  // Corre la consulta report.run (mismos permisos, solo lectura, RLS por
  // organización y dueño, límite de filas y de tiempo) y la convierte a archivo.
  const exportReport = async (actor: Actor, input: { reportId?: string; definition?: unknown }, format: string) => {
    const out = await runQuery(sql, registry, actor, 'report.run', { ...input, limit: 200_000 }) as {
      name: string | null; source: string; filters: string[]; truncated: boolean; limit: number;
      columns: { key: string; label: string; type: string }[]; rows: Record<string, unknown>[];
    };
    // Toda exportación queda registrada (quién, qué y cuántas filas): sacar
    // datos en masa es una señal típica de robo de información.
    await recordSecurityEvent(sql, {
      orgId: actor.orgId, kind: 'report_export', userId: actor.id, ip: null,
      detail: { report: out.name ?? null, source: out.source, rows: out.rows.length, format },
    });
    const base = (out.name ?? `reporte-${out.source}`).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'reporte';
    const header = out.columns.map((col) => col.label);
    const value = (v: unknown, type: string): string | number | null => {
      if (v === null || v === undefined) return null;
      if (type === 'number' && typeof v === 'number') return v;
      if (type === 'boolean') return v ? t('sí') : 'no';
      return typeof v === 'object' ? JSON.stringify(v) : String(v);
    };
    const rows = out.rows.map((r) => out.columns.map((col) => value(r[col.key], col.type)));
    if (format === 'csv') {
      // Protección contra fórmulas al abrir el CSV en Excel (guía de OWASP "CSV Injection"): un texto
      // que empieza con = + - @, tabulador, salto de línea o sus versiones de ancho completo va con ' al inicio.
      const safe = rows.map((r) => r.map((v) => (typeof v === 'string' && /^[=+\-@\t\r\n＝＋－＠]/.test(v) ? `'${v}` : v ?? '')));
      return { body: new TextEncoder().encode('\uFEFF' + stringifyCsv([header, ...safe])), type: 'text/csv; charset=utf-8', file: `${base}.csv` };
    }
    const book = writeXlsxSheets([
      { name: t('Datos'), header, rows },
      { name: t('Reporte'), header: [t('Dato'), t('Valor')], rows: [
        [t('Reporte'), out.name ?? t('(sin guardar)')], [t('Fuente'), out.source], [t('Filtros'), out.filters.join('; ') || 'ninguno'],
        [t('Generado'), new Date().toISOString()], [t('Por'), actor.displayName], [t('Filas'), out.rows.length],
        [t('Cortado al límite'), out.truncated ? t('sí: solo las primeras {limit} filas; agrega filtros', { limit: out.limit }) : 'no'],
      ] },
    ]);
    return { body: book, type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', file: `${base}.xlsx` };
  };

  app.post('/api/reports/export', async (c) => {
    const actor = requireActor(c);
    await enforceMfa(actor, 'report.run');
    const input = parseInput(z.object({ reportId: z.string().uuid().optional(), definition: z.unknown().optional(), format: z.enum(['xlsx', 'csv']).default('xlsx') }), await c.req.json());
    const f = await exportReport(actor, { reportId: input.reportId, definition: input.definition }, input.format);
    return c.body(new Uint8Array(f.body) as Uint8Array<ArrayBuffer>, 200, { 'content-type': f.type, 'content-disposition': `attachment; filename="${f.file}"` });
  });

  app.get('/api/reports/:id/export', async (c) => {
    const actor = requireActor(c);
    await enforceMfa(actor, 'report.run');
    const f = await exportReport(actor, { reportId: c.req.param('id') }, c.req.query('format') === 'csv' ? 'csv' : 'xlsx');
    return c.body(new Uint8Array(f.body) as Uint8Array<ArrayBuffer>, 200, { 'content-type': f.type, 'content-disposition': `attachment; filename="${f.file}"` });
  });

  app.post('/api/audit/verify', async (c) => {
    const actor = requireActor(c);
    if (!hasPermission(actor.permissions, 'audit.verify')) throw forbidden();
    return c.json(await verifyAudit(sql));
  });

  // Diagnóstico de seguridad de la instalación (por ejemplo si la app puede borrar).
  app.get('/api/doctor', async (c) => {
    const actor = requireActor(c);
    if (!hasPermission(actor.permissions, 'view.security_alerts')) throw forbidden();
    // Mínimo privilegio del usuario de base de datos (core/privilegios-db.ts).
    const p = await appRolePrivileges(sql);
    const warnings = privilegeWarnings(p);
    if (!appEnv()) warnings.push(t('Sin APP_ENV: la app no muestra en qué ambiente está (producción, pruebas...). Defínela en cada servidor (docs/manuales/ambientes.md).'));
    if (!process.env.SETUP_TOKEN) warnings.push(t('Sin SETUP_TOKEN: la instalación inicial solo puede hacerse por consola (es lo recomendado).'));
    // Observabilidad: en producción /metrics debe pedir token (detrás de Docker o NAT todo puede parecer red interna).
    if (process.env.NODE_ENV === 'production' && !process.env.METRICS_TOKEN && process.env.METRICS_ENABLED !== 'false') {
      warnings.push(t('Sin METRICS_TOKEN: /metrics responde sin token desde la red interna. Defínelo (o METRICS_ENABLED=false) si el servidor está detrás de Docker, NAT o un proxy.'));
    }
    // can_delete, can_truncate e is_super se mantienen por compatibilidad con clientes anteriores.
    // Qué observabilidad está encendida (sin mostrar tokens ni direcciones).
    const observability = {
      logLevel: process.env.LOG_LEVEL ?? 'info', logFormat: process.env.LOG_FORMAT ?? 'json',
      metricsToken: !!process.env.METRICS_TOKEN, otlp: !!(process.env.OTEL_EXPORTER_OTLP_ENDPOINT || process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT),
      sentry: !!process.env.SENTRY_DSN,
    };
    return c.json({ ok: warnings.length === 0, warnings, observability, database: { ...p, can_delete: p.canDelete, can_truncate: p.canTruncate, is_super: p.isSuperuser } });
  });

  // Versión instalada y, si quien instala activó UPDATE_CHECK_URL, si hay una nueva.
  app.get('/api/version', (c) => {
    const actor = requireActor(c);
    if (!hasPermission(actor.permissions, 'view.security_alerts')) throw forbidden();
    return c.json(versionStatus());
  });

  // ---------- Observabilidad: GET /metrics y errores de la web y la pistola (obs/http.ts) ----------
  registerObservabilityRoutes(app, services);

  // ---------- Equipos externos (escáneres, impresoras, básculas, RFID, sorters, voz, luces, robots) ----------
  registerDeviceRoutes(app, services, { requireActor, enforceMfa });

  // ---------- Ambientes: marca (producción, pruebas...) y paquete de configuración ----------
  registerEnvironmentRoutes(app, services, { requireActor, enforceMfa });

  // ---------- Asistente conversacional (chatbot, opcional): http/chatbot.ts ----------
  registerChatRoutes(app, services, { requireActor, enforceMfa });

  options.extend?.(app, services);
  return app;
}
