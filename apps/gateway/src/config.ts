// Archivo de configuración del gateway (YAML o JSON).
//
// Ejemplo mínimo (ver apps/gateway/examples/gateway.ejemplo.yaml):
//
//   servidor:
//     url: https://wms.mi-almacen.mx
//   equipos:
//     - codigo: IMP-01
//       token_env: ALMACEN_TOKEN_IMP01   # el token NUNCA va en este archivo
//       adaptador: zpl-tcp
//       opciones:
//         host: 192.168.1.50
//
// Los errores se explican en español con la ruta exacta (equipos[0].opciones.host).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';
import { ADAPTERS, findAdapter } from './adapters/index.js';

// Mensajes de validación de zod en español.
z.config(z.locales.es());

const DeviceConfig = z.object({
  codigo: z.string().min(1).max(64),
  nombre: z.string().max(120).optional(),
  /** Nombre de la variable de entorno con el token (recomendado). */
  token_env: z.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/, 'nombre de variable no válido').optional(),
  /** O un archivo que solo contiene el token (útil con credenciales de systemd o Docker secrets). */
  token_archivo: z.string().optional(),
  adaptador: z.string().min(1),
  opciones: z.record(z.string(), z.unknown()).default({}),
  activo: z.boolean().default(true),
}).strict();

const GatewayConfig = z.object({
  servidor: z.object({
    url: z.string().url(),
    /** Permite http:// a un servidor que no es esta misma computadora (el token viajaría sin cifrar). */
    permitir_http_sin_cifrar: z.boolean().default(false),
    /** Espera larga para recibir órdenes, en segundos (máx. 25). */
    espera_ordenes_s: z.number().int().min(1).max(25).default(25),
  }).strict(),
  cola: z.object({
    /** Carpeta donde se guardan los eventos cuando no hay red. */
    carpeta: z.string().default('./cola-equipos'),
  }).strict().default({ carpeta: './cola-equipos' }),
  registro: z.object({
    nivel: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    archivo: z.string().optional(),
  }).strict().default({ nivel: 'info' }),
  /** Cada cuánto el gateway avisa "sigo vivo" por cada equipo (segundos). */
  latido_s: z.number().int().min(5).max(3600).default(60),
  /** Tiempo máximo para que un equipo ejecute una orden (ms). */
  tiempo_orden_ms: z.number().int().min(500).max(300_000).default(15_000),
  equipos: z.array(DeviceConfig).min(1, 'agrega al menos un equipo'),
}).strict();

export type DeviceConfig = z.output<typeof DeviceConfig>;
export type GatewayConfig = z.output<typeof GatewayConfig>;

export class ConfigError extends Error {
  constructor(readonly problems: string[]) {
    super(`La configuración tiene ${problems.length} problema(s):\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    this.name = 'ConfigError';
  }
}

/** equipos.0.opciones.host → equipos[0].opciones.host */
function where(pathParts: PropertyKey[]): string {
  return pathParts.map((p, i) => (typeof p === 'number' ? `[${p}]` : `${i ? '.' : ''}${String(p)}`)).join('') || '(raíz)';
}

const LOCAL = ['localhost', '127.0.0.1', '[::1]'];

/** Valida un objeto ya leído (de YAML o JSON). baseDir sirve para rutas relativas. */
export function validateConfig(raw: unknown, baseDir = process.cwd()): GatewayConfig {
  // Un token escrito en el archivo es un error grave: se avisa antes que cualquier otra cosa.
  const devicesRaw = (raw as { equipos?: unknown[] })?.equipos;
  if (Array.isArray(devicesRaw)) {
    const withToken = devicesRaw.map((d, i) => (d && typeof d === 'object' && 'token' in d ? i : -1)).filter((i) => i >= 0);
    if (withToken.length) throw new ConfigError(withToken.map((i) => `equipos[${i}].token: no escribas el token en el archivo; ponlo en una variable de entorno y usa token_env.`));
  }
  const parsed = GatewayConfig.safeParse(raw);
  if (!parsed.success) throw new ConfigError(parsed.error.issues.map((i) => `${where(i.path)}: ${i.message}`));
  const cfg = parsed.data;
  const problems: string[] = [];

  const url = new URL(cfg.servidor.url);
  if (url.protocol === 'http:' && !LOCAL.includes(url.hostname) && !cfg.servidor.permitir_http_sin_cifrar) {
    problems.push('servidor.url: usa https:// (el token viajaría sin cifrar). Si de verdad es una red cerrada, agrega permitir_http_sin_cifrar: true.');
  }

  const seen = new Set<string>();
  cfg.equipos.forEach((d, i) => {
    if (seen.has(d.codigo)) problems.push(`equipos[${i}].codigo: "${d.codigo}" está repetido.`);
    seen.add(d.codigo);
    if (!d.token_env && !d.token_archivo) problems.push(`equipos[${i}]: falta token_env (variable de entorno con el token del equipo).`);
    const def = findAdapter(d.adaptador);
    if (!def) {
      problems.push(`equipos[${i}].adaptador: "${d.adaptador}" no existe. Disponibles: ${ADAPTERS.map((a) => a.name).join(', ')}.`);
      return;
    }
    if (def.options) {
      const r = def.options.safeParse(d.opciones);
      if (!r.success) for (const iss of r.error.issues) problems.push(`equipos[${i}].opciones${iss.path.length ? `.${where(iss.path)}` : ''}: ${iss.message}`);
      else d.opciones = r.data as Record<string, unknown>; // con los valores por defecto ya puestos
    }
    if (d.token_archivo) d.token_archivo = path.resolve(baseDir, d.token_archivo);
  });
  if (problems.length) throw new ConfigError(problems);

  cfg.cola.carpeta = path.resolve(baseDir, cfg.cola.carpeta);
  if (cfg.registro.archivo) cfg.registro.archivo = path.resolve(baseDir, cfg.registro.archivo);
  return cfg;
}

/** Lee el archivo (YAML o JSON: JSON también es YAML válido) y lo valida. */
export function loadConfig(file: string): GatewayConfig {
  let text: string;
  try { text = readFileSync(file, 'utf8'); } catch (err) {
    throw new ConfigError([`No se pudo leer ${file}: ${(err as NodeJS.ErrnoException).code === 'ENOENT' ? 'no existe' : (err as Error).message}.`]);
  }
  let raw: unknown;
  try { raw = parseYaml(text); } catch (err) {
    throw new ConfigError([`${file} no es YAML/JSON válido: ${(err as Error).message.split('\n')[0]}`]);
  }
  return validateConfig(raw, path.dirname(path.resolve(file)));
}

/** Busca el token del equipo. Nunca lo escribe en el registro. */
export function resolveToken(d: DeviceConfig, env: NodeJS.ProcessEnv = process.env): { token: string } | { error: string } {
  if (d.token_env) {
    const v = env[d.token_env]?.trim();
    if (v) return { token: v };
    if (!d.token_archivo) return { error: `Falta la variable de entorno ${d.token_env}. Ponle el token que te dio el WMS al registrar el equipo ${d.codigo}.` };
  }
  if (d.token_archivo) {
    try {
      const v = readFileSync(d.token_archivo, 'utf8').trim();
      if (v) return { token: v };
      return { error: `El archivo ${d.token_archivo} está vacío.` };
    } catch {
      return { error: `No se pudo leer el archivo del token ${d.token_archivo}.` };
    }
  }
  return { error: 'Falta token_env.' };
}
