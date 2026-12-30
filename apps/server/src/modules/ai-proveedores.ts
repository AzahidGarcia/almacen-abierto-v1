// Proveedores de IA del asistente y cómo se elige cuál usar.
//
// Un proveedor es solo una función: recibe instrucciones, un texto y un
// esquema JSON, y devuelve un objeto que cumple ese esquema. Así cambiar de
// proveedor no cambia nada más del sistema.
//
// Proveedores incluidos:
//   anthropic          API oficial de Anthropic (SDK @anthropic-ai/sdk).
//                      Modelo por defecto: claude-opus-5-5.
//   openai-compatible  cualquier servicio con la API de OpenAI: OpenAI y muchos
//                      otros en la nube, o un modelo LOCAL con Ollama, vLLM,
//                      llama.cpp server o LM Studio (los datos no salen de tu red).
//   simulado           reglas fijas, sin red ni llaves: demo y pruebas.
//
// Quién elige:
//   1. El servidor declara su opción por defecto (AI_PROVIDER, AI_MODEL, AI_BASE_URL).
//   2. Cada organización puede elegir otra en Ajustes (ai.provider, ai.model…).
//   3. Si la organización lo permite (ai.allow_user_choice), cada persona
//      puede elegir la suya (comando me.set_ai_provider).
//
// Llaves: SOLO en variables de entorno del servidor. La organización indica el
// NOMBRE de la variable (por ejemplo AI_KEY_MI_EMPRESA), nunca la llave. Así la
// llave no pasa por la base, la bitácora de comandos ni la auditoría. Por
// seguridad solo se aceptan nombres que empiecen con AI_KEY_ (más las dos de
// siempre, ANTHROPIC_API_KEY y AI_API_KEY): una organización no puede pedir
// que se mande, por ejemplo, la contraseña de la base como "llave".
//
// Direcciones (base_url): una organización solo puede usar las que el servidor
// permite en AI_URLS_PERMITIDAS (separadas por coma) o la de AI_BASE_URL. Así
// nadie puede usar el servidor para mandar datos a una dirección cualquiera.
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { defineSetting, resolveSetting } from '../core/config.js';
import { AppError, invalid } from '../core/errors.js';
import type { Actor } from '../core/types.js';
import type { Db } from '../db/client.js';
import { simulatedProvider } from './ai-simulado.js';
import { m, t } from '../idiomas/index.js';

export type ProviderKind = 'anthropic' | 'openai-compatible' | 'simulado';
export const PROVIDER_KINDS: ProviderKind[] = ['anthropic', 'openai-compatible', 'simulado'];
export const DEFAULT_ANTHROPIC_MODEL = 'claude-opus-5-5';

export type JsonSchema = { type: 'object'; properties: Record<string, unknown>; required: string[]; additionalProperties: false };

export interface Provider {
  /** Pide una respuesta que cumpla un esquema JSON y la devuelve ya leída. */
  json(system: string, user: string, schema: JsonSchema): Promise<Record<string, unknown>>;
}

/** Configuración ya resuelta: qué proveedor, qué modelo, a dónde y con qué variable de llave. */
export interface ProviderConfig {
  kind: ProviderKind;
  model: string;
  baseUrl: string | null;
  apiKeyEnv: string | null;
  /** De dónde salió la elección. */
  source: 'servidor' | 'organizacion' | 'usuario';
  /** true si los datos salen del servidor hacia un servicio de terceros. */
  external: boolean;
}

// ---------------- Ajustes de la organización ----------------

export const AI_PROVIDER_SETTING = defineSetting<string>({
  key: 'ai.provider',
  label: m('Proveedor del asistente de IA'),
  description: m('"servidor" usa el que configuró quien instala (AI_PROVIDER). También: anthropic, openai-compatible (OpenAI, Ollama, vLLM, llama.cpp) o simulado.'),
  default: 'servidor',
  schema: z.enum(['servidor', ...PROVIDER_KINDS]) as never,
  scopes: ['org'],
});
export const AI_MODEL_SETTING = defineSetting<string>({
  key: 'ai.model',
  label: m('Modelo del asistente'),
  description: m('Nombre del modelo. Vacío = el del servidor (con Anthropic: claude-opus-5-5).'),
  default: '',
  schema: z.string().max(120) as never,
  scopes: ['org'],
});
export const AI_BASE_URL_SETTING = defineSetting<string>({
  key: 'ai.base_url',
  label: m('Dirección del proveedor compatible con OpenAI'),
  description: m('Por ejemplo http://ollama.interno:11434/v1. Debe estar en AI_URLS_PERMITIDAS del servidor. Vacío = AI_BASE_URL.'),
  default: '',
  schema: z.string().max(300).refine((v) => v === '' || /^https?:\/\/[^\s]+$/.test(v), m('Debe empezar con http:// o https://')) as never,
  scopes: ['org'],
});
export const AI_KEY_ENV_SETTING = defineSetting<string>({
  key: 'ai.api_key_env',
  label: m('Variable de entorno con la llave del proveedor'),
  description: m('Solo el NOMBRE de la variable (por ejemplo AI_KEY_MI_EMPRESA), nunca la llave. Vacío = ANTHROPIC_API_KEY o AI_API_KEY.'),
  default: '',
  schema: z.string().refine((v) => v === '' || isAllowedKeyEnv(v), m('Usa un nombre como AI_KEY_MI_EMPRESA (mayúsculas, empieza con AI_KEY_).')) as never,
  scopes: ['org'],
});
export const AI_SEND_DATA_SETTING = defineSetting<boolean>({
  key: 'ai.send_data_external',
  label: m('Autorizo mandar datos a un proveedor externo de IA'),
  description: m('Si el proveedor está fuera de tu servidor o tu red, el asistente solo funciona con esto encendido. Con un modelo local (Ollama en tu red) no hace falta.'),
  default: false,
  schema: z.boolean() as never,
  scopes: ['org'],
});
export const AI_USER_CHOICE_SETTING = defineSetting<boolean>({
  key: 'ai.allow_user_choice',
  label: m('Cada persona puede elegir su proveedor de IA'),
  description: m('Si está encendido, cada persona puede elegir proveedor y modelo en el panel del asistente.'),
  default: false,
  schema: z.boolean() as never,
  scopes: ['org'],
});

// ---------------- Reglas de seguridad de llaves y direcciones ----------------

/** Nombres de variable de entorno aceptados como llave. */
export function isAllowedKeyEnv(name: string): boolean {
  return name === 'ANTHROPIC_API_KEY' || name === 'AI_API_KEY' || /^AI_KEY_[A-Z0-9_]{1,50}$/.test(name);
}

/** Direcciones que el servidor permite para proveedores compatibles con OpenAI. */
export function allowedBaseUrls(env: NodeJS.ProcessEnv = process.env): string[] {
  const list = (env.AI_URLS_PERMITIDAS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (env.AI_BASE_URL) list.push(env.AI_BASE_URL.trim());
  return list.map((u) => u.replace(/\/$/, ''));
}

/**
 * ¿La dirección está fuera del servidor o de la red interna? localhost, IPs
 * privadas, nombres .local o .internal y los que liste AI_HOSTS_LOCALES se
 * consideran internos (por ejemplo un Ollama en otra máquina de tu red).
 */
export function isExternalUrl(url: string, env: NodeJS.ProcessEnv = process.env): boolean {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^\[|\]$/g, '');
  } catch {
    return true;
  }
  const locales = (env.AI_HOSTS_LOCALES ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (locales.includes(host)) return false;
  if (host === 'localhost' || host === '::1' || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.lan')) return false;
  if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host)) return false;
  const m = host.match(/^172\.(\d+)\./);
  if (m && Number(m[1]) >= 16 && Number(m[1]) <= 31) return false;
  // Nombre sin punto (por ejemplo "ollama" dentro de docker compose): red interna.
  if (!host.includes('.') && !host.includes(':')) return false;
  return true;
}

// ---------------- Resolución ----------------

/** Lo que el servidor configuró por variables de entorno (la opción "servidor"). */
export function serverConfig(env: NodeJS.ProcessEnv = process.env): ProviderConfig | null {
  const kind = env.AI_PROVIDER as ProviderKind | undefined;
  if (!kind || !PROVIDER_KINDS.includes(kind)) return null;
  return finish({ kind, model: env.AI_MODEL ?? '', baseUrl: env.AI_BASE_URL ?? null, apiKeyEnv: null, source: 'servidor' }, env);
}

function finish(c: Omit<ProviderConfig, 'external'>, env: NodeJS.ProcessEnv): ProviderConfig {
  const model = c.model || (c.kind === 'anthropic' ? (env.AI_MODEL || DEFAULT_ANTHROPIC_MODEL) : c.kind === 'simulado' ? 'reglas-fijas' : (env.AI_MODEL ?? ''));
  const external = c.kind === 'anthropic' ? true : c.kind === 'simulado' ? false : isExternalUrl(c.baseUrl ?? '', env);
  return { ...c, model, external };
}

/**
 * Configuración que aplica a esta persona: la suya si su organización lo
 * permite, si no la de la organización, y si no la del servidor.
 * Lanza un error claro si no hay ninguna o si la de la organización no es válida.
 */
export async function resolveProviderConfig(sql: Db, actor: Actor, env: NodeJS.ProcessEnv = process.env): Promise<ProviderConfig> {
  const val = async <T>(key: string) => (await resolveSetting<T>(sql, actor.orgId, key)).value;
  const orgKind = await val<string>(AI_PROVIDER_SETTING.key);
  const orgModel = await val<string>(AI_MODEL_SETTING.key);
  const orgUrl = await val<string>(AI_BASE_URL_SETTING.key);
  const orgKeyEnv = await val<string>(AI_KEY_ENV_SETTING.key);

  let base: Omit<ProviderConfig, 'external'>;
  if (orgKind === 'servidor' || !orgKind) {
    const s = serverConfig(env);
    if (!s) throw new AppError('ai_not_configured', t('El asistente no tiene proveedor: configura AI_PROVIDER en el servidor o elige uno en Ajustes (ai.provider).'), 503);
    base = { ...s, model: orgModel || s.model };
  } else {
    base = { kind: orgKind as ProviderKind, model: orgModel, baseUrl: orgUrl || env.AI_BASE_URL || null, apiKeyEnv: orgKeyEnv || null, source: 'organizacion' };
  }

  // Elección personal (solo si la organización la permite).
  if (actor.kind === 'user' && actor.id && (await val<boolean>(AI_USER_CHOICE_SETTING.key))) {
    const [mine] = await sql<{ provider: ProviderKind | null; model: string | null }[]>`
      SELECT provider, model FROM wms.ai_user_choice WHERE org_id = ${actor.orgId} AND user_id = ${actor.id}`;
    if (mine?.provider || mine?.model) {
      const kind = mine.provider ?? base.kind;
      base = { ...base, kind, model: mine.model ?? (kind === base.kind ? base.model : ''), source: 'usuario' };
    }
  }

  const cfg = finish(base, env);
  if (cfg.kind === 'openai-compatible') {
    if (!cfg.baseUrl) throw invalid(t('Falta la dirección del proveedor compatible con OpenAI (ai.base_url o AI_BASE_URL).'));
    const url = cfg.baseUrl.replace(/\/$/, '');
    if (!allowedBaseUrls(env).includes(url)) {
      throw invalid(t('La dirección {url} no está permitida en este servidor. Quien instala debe agregarla a AI_URLS_PERMITIDAS.', { url }));
    }
    if (!cfg.model) throw invalid(t('Falta el nombre del modelo (ai.model o AI_MODEL).'));
  }
  if (cfg.apiKeyEnv && !isAllowedKeyEnv(cfg.apiKeyEnv)) throw invalid(t('El nombre de la variable de la llave no es válido (usa AI_KEY_...).'));
  return cfg;
}

// ---------------- Proveedores ----------------

function anthropicProvider(cfg: ProviderConfig, env: NodeJS.ProcessEnv): Provider {
  const keyEnv = cfg.apiKeyEnv ?? 'ANTHROPIC_API_KEY';
  const apiKey = env[keyEnv];
  if (!apiKey) throw new AppError('ai_not_configured', t('Falta la llave del proveedor en la variable {keyEnv} del servidor.', { keyEnv }), 503);
  const client = new Anthropic({ apiKey });
  return {
    async json(system, user, schema) {
      const res = await client.beta.messages.create({
        model: cfg.model,
        max_tokens: 16000,
        system,
        messages: [{ role: 'user', content: user }],
        output_config: { format: { type: 'json_schema', schema } },
        // Si el modelo declina por una regla de seguridad, el servicio reintenta con su modelo de respaldo.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      });
      if (res.stop_reason === 'refusal') throw invalid(t('El asistente no quiso responder esa pregunta.'));
      const text = res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
      return JSON.parse(text);
    },
  };
}

function openAiCompatibleProvider(cfg: ProviderConfig, env: NodeJS.ProcessEnv): Provider {
  const base = cfg.baseUrl!.replace(/\/$/, '');
  const key = env[cfg.apiKeyEnv ?? 'AI_API_KEY'];
  return {
    async json(system, user, schema) {
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        signal: AbortSignal.timeout(120_000),
        headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) },
        body: JSON.stringify({
          model: cfg.model,
          messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
          response_format: { type: 'json_schema', json_schema: { name: 'respuesta', strict: true, schema } },
        }),
      });
      if (!res.ok) throw invalid(t('El proveedor de IA respondió {status}.', { status: res.status }));
      const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      try {
        return JSON.parse(data.choices?.[0]?.message?.content ?? '{}');
      } catch {
        throw invalid(t('El proveedor de IA respondió algo que no es JSON. Prueba con otro modelo.'));
      }
    },
  };
}

/** Crea el proveedor para una configuración ya resuelta. */
export function providerFromConfig(cfg: ProviderConfig, env: NodeJS.ProcessEnv = process.env): Provider {
  switch (cfg.kind) {
    case 'anthropic': return anthropicProvider(cfg, env);
    case 'openai-compatible': return openAiCompatibleProvider(cfg, env);
    case 'simulado': return simulatedProvider();
  }
}

/** Qué sale del servidor con este proveedor (para el aviso en pantalla). */
export function dataNotice(cfg: ProviderConfig): { external: boolean; texto: string; queSale: string[] } {
  if (!cfg.external) {
    return {
      external: false,
      texto: cfg.kind === 'simulado'
        ? t('Asistente simulado: no se manda nada a ningún lado.')
        : t('El modelo corre en tu servidor o tu red: los datos no salen hacia terceros.'),
      queSale: [],
    };
  }
  return {
    external: true,
    texto: t('Con este proveedor ({kind}, {model}) lo siguiente SALE del servidor hacia el servicio del proveedor:', { kind: cfg.kind, model: cfg.model }),
    queSale: [
      t('Tu mensaje tal como lo escribes.'),
      t('La lista de consultas y comandos que tu rol puede usar (nombres y campos, sin datos).'),
      t('Fragmentos de los manuales que se usen para responder.'),
      t('Los resultados de las consultas que el asistente corra con tus permisos (hasta 20 KB por pregunta).'),
      t('Al rastrear errores: el nombre del comando y el mensaje de error, nunca la entrada completa del comando.'),
      t('Nunca salen contraseñas ni llaves.'),
    ],
  };
}
