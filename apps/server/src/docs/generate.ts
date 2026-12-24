// Documentación que sale del código y por eso nunca queda vieja:
//  - openapi.json: la API REST completa (cada comando y consulta con su esquema).
//  - MAPA.md: quién puede llamar cada comando, si pide aprobación, si es
//    destructivo, si se carga por archivo y en qué capas está extendido.
// Se regeneran con `pnpm docs:generate`; el CI corre `pnpm docs:check` y falla
// si alguien cambió un comando sin regenerarlos.
import { z } from 'zod';
import { DeviceCommand, DeviceEvent } from '@almacen/device-contract';
import type { Registry } from '../core/registry.js';

type Described = ReturnType<Registry['describe']>;

export function buildOpenApi(meta: Described, version = '1.0.0') {
  const paths: Record<string, unknown> = {};
  const errorResponses = {
    400: { description: 'Entrada inválida (el mensaje dice qué campo y por qué).' },
    401: { description: 'Sin sesión o llave inválida.' },
    403: { description: 'Sin permiso o fuera de tu alcance.' },
    409: { description: 'Conflicto con el estado actual (por ejemplo, saldo insuficiente).' },
  };
  for (const c of meta.commands) {
    paths[`/api/commands/${c.name}`] = {
      post: {
        operationId: c.name.replace(/\./g, '_'),
        summary: c.description,
        tags: [c.name.split('.')[0]],
        description: [
          `Permiso: \`${c.permission}\`.`,
          c.approval ? 'Puede quedar pendiente de aprobación de otra persona (respuesta `pending_approval`).' : '',
          c.destructive ? 'Acción destructiva: cuenta para el congelamiento por ráfagas y su aprobación exige MFA.' : '',
          'Manda `Idempotency-Key` para que un reintento no duplique el efecto; `dryRun: true` ensaya sin guardar.',
        ].filter(Boolean).join(' '),
        parameters: [{ name: 'Idempotency-Key', in: 'header', required: false, schema: { type: 'string', maxLength: 200 } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { type: 'object', properties: { input: c.input, dryRun: { type: 'boolean' } }, required: ['input'] } } },
        },
        responses: {
          200: { description: 'Hecho, ensayado o pendiente de aprobación.', content: { 'application/json': { schema: { $ref: '#/components/schemas/CommandResult' } } } },
          ...errorResponses,
        },
      },
    };
  }
  for (const q of meta.queries) {
    paths[`/api/queries/${q.name}`] = {
      post: {
        operationId: q.name.replace(/\./g, '_'),
        summary: q.description,
        tags: ['consultas'],
        description: `Solo lectura. Permiso: \`${q.permission}\`.`,
        requestBody: { required: false, content: { 'application/json': { schema: { type: 'object', properties: { input: q.input } } } } },
        responses: { 200: { description: 'Resultado.', content: { 'application/json': { schema: { type: 'object', properties: { result: {} } } } } }, ...errorResponses },
      },
    };
  }
  paths['/api/integrations/{endpoint}/messages'] = {
    post: {
      operationId: 'integration_receive',
      summary: 'Bandeja de entrada: un sistema externo manda un mensaje (JSON o EDI X12).',
      tags: ['integraciones'],
      description: 'Cada mensaje se convierte en exactamente un comando según el mapeo publicado para su tipo. Ver docs/integraciones.md.',
      parameters: [
        { name: 'endpoint', in: 'path', required: true, schema: { type: 'string' } },
        { name: 'X-Almacen-Message-Id', in: 'header', required: true, description: 'Identidad única dada por el origen (llave de idempotencia).', schema: { type: 'string' } },
        { name: 'X-Almacen-Message-Type', in: 'header', required: true, description: 'Tipo y versión, por ejemplo pedido@1.', schema: { type: 'string' } },
        { name: 'X-Almacen-Correlation-Id', in: 'header', required: false, schema: { type: 'string' } },
        { name: 'X-Almacen-Occurred-At', in: 'header', required: false, description: 'Cuándo ocurrió en el origen (ISO 8601).', schema: { type: 'string', format: 'date-time' } },
        { name: 'X-Almacen-Timestamp', in: 'header', required: false, schema: { type: 'integer' } },
        { name: 'X-Almacen-Signature', in: 'header', required: false, description: 'sha256=HMAC(secreto, timestamp + "." + cuerpo).', schema: { type: 'string' } },
      ],
      requestBody: { required: true, content: { 'application/json': { schema: {} }, 'application/edi-x12': { schema: { type: 'string' } } } },
      responses: {
        201: { description: 'Recibido y procesado (ver status: executed, rejected, needs_review o pending_approval).' },
        200: { description: 'Duplicado: se devuelve el resultado original sin volver a ejecutar.' },
        422: { description: 'Rechazado o en revisión.' },
        ...errorResponses,
      },
    },
  };
  // ---------- Equipos externos (contrato @almacen/device-contract) ----------
  // Autenticación con el token del equipo: Authorization: Bearer aad_...
  const deviceSecurity = [{ deviceToken: [] }];
  const deviceErrors = {
    401: { description: 'Token de equipo inválido, archivado o desactivado.' },
    429: { description: 'Demasiadas solicitudes de este equipo (DEVICE_RATE_LIMIT_PER_MINUTE).' },
  };
  paths['/api/devices/events'] = {
    post: {
      operationId: 'device_events', tags: ['equipos'], security: deviceSecurity,
      summary: 'Un equipo o gateway manda eventos (máximo 500 por llamada).',
      description: 'Cada evento se procesa en orden y por separado: el resultado dice ok, duplicate (mismo id ya recibido), rejected (no cumple el contrato o el equipo no es de este token) o error (el negocio lo rechazó, con el motivo).',
      requestBody: { required: true, content: { 'application/json': { schema: { oneOf: [
        { type: 'array', maxItems: 500, items: { $ref: '#/components/schemas/DeviceEvent' } },
        { type: 'object', properties: { events: { type: 'array', maxItems: 500, items: { $ref: '#/components/schemas/DeviceEvent' } } } },
      ] } } } },
      responses: { 200: { description: 'Resultado por evento: { results: [{ id, status, result?, error? }] }.' }, 422: { description: 'No es una lista o trae más de 500.' }, ...deviceErrors },
    },
  };
  paths['/api/devices/commands'] = {
    get: {
      operationId: 'device_commands', tags: ['equipos'], security: deviceSecurity,
      summary: 'Órdenes pendientes del equipo (y de los equipos que conecta como gateway).',
      parameters: [{ name: 'wait', in: 'query', required: false, description: 'Segundos de espera larga si no hay órdenes (0 a 25).', schema: { type: 'integer', minimum: 0, maximum: 25 } }],
      responses: { 200: { description: '{ commands: [...] }', content: { 'application/json': { schema: { type: 'object', properties: { commands: { type: 'array', items: { $ref: '#/components/schemas/DeviceCommand' } } } } } } }, ...deviceErrors },
    },
  };
  paths['/api/devices/commands/{id}/ack'] = {
    post: {
      operationId: 'device_command_ack', tags: ['equipos'], security: deviceSecurity,
      summary: 'Confirma (ok: true) o rechaza con motivo (ok: false) una orden.',
      parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
      requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['ok'], properties: { ok: { type: 'boolean' }, reason: { type: 'string', maxLength: 200 } } } } } },
      responses: { 200: { description: '{ commandId, status: acked | failed, repeated }' }, 404: { description: 'La orden no es de este equipo.' }, 409: { description: 'La orden ya venció o se canceló.' }, ...deviceErrors },
    },
  };
  return {
    openapi: '3.1.0',
    info: {
      title: 'almacen-abierto API', version,
      description: 'Toda escritura es un comando con nombre en POST /api/commands/{nombre}; toda lectura, una consulta en POST /api/queries/{nombre}. Autenticación: cookie de sesión (app) o `Authorization: Bearer aa_...` (llave de API).',
      license: { name: 'Apache-2.0', identifier: 'Apache-2.0' },
    },
    servers: [{ url: '/' }],
    security: [{ bearer: [] }, { cookie: [] }],
    components: {
      securitySchemes: {
        bearer: { type: 'http', scheme: 'bearer' }, cookie: { type: 'apiKey', in: 'cookie', name: 'aa_session' },
        deviceToken: { type: 'http', scheme: 'bearer', description: 'Token del equipo (aad_...), se muestra una sola vez al registrarlo o rotarlo.' },
      },
      schemas: {
        DeviceEvent: z.toJSONSchema(DeviceEvent, { io: 'input', unrepresentable: 'any' }),
        DeviceCommand: z.toJSONSchema(DeviceCommand, { io: 'output', unrepresentable: 'any' }),
        CommandResult: {
          oneOf: [
            { type: 'object', properties: { status: { const: 'done' }, result: {}, commandLogId: { type: 'string' }, replayed: { type: 'boolean' } } },
            { type: 'object', properties: { status: { const: 'dry_run' }, result: {} } },
            { type: 'object', properties: { status: { const: 'pending_approval' }, approvalId: { type: 'string' }, reason: { type: 'string' } } },
          ],
        },
      },
    },
    paths,
  };
}

export function buildMapa(meta: Described): string {
  const yes = (b: boolean) => (b ? 'sí' : '');
  const lines = [
    '# Mapa de comandos y consultas',
    '',
    'Generado del registro de comandos con `pnpm docs:generate`. No lo edites a mano: el CI revisa que esté al día.',
    '',
    'Cada escritura del sistema (pantallas, API, migración, integraciones, IA) pasa por uno de estos comandos.',
    'Para personalizar uno sin tocar el núcleo, extiéndelo en la capa `local` (ver docs/manual-tecnico.md).',
    '',
    `Comandos: ${meta.commands.length} · Consultas: ${meta.queries.length}`,
    '',
    '## Comandos',
    '',
    '| Comando | Qué hace | Permiso | Aprobación | Destructivo | Carga por archivo | Capas |',
    '|---|---|---|---|---|---|---|',
    ...meta.commands.map((c) => `| \`${c.name}\` | ${c.description.replace(/\|/g, '\\|')} | \`${c.permission}\` | ${yes(c.approval)} | ${yes(c.destructive)} | ${c.importable ? `paso ${c.importable.order}: ${c.importable.label}` : ''} | ${c.layers.join(' → ')} |`),
    '',
    '## Consultas (solo lectura)',
    '',
    '| Consulta | Qué devuelve | Permiso |',
    '|---|---|---|',
    ...meta.queries.slice().sort((a, b) => a.name.localeCompare(b.name)).map((q) => `| \`${q.name}\` | ${q.description.replace(/\|/g, '\\|')} | \`${q.permission}\` |`),
    '',
  ];
  return lines.join('\n');
}
