// Utilidades para las pruebas: llamadas directas a la API y códigos TOTP.
import { createHmac, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import type { APIRequestContext, Page } from '@playwright/test';

// Si el contexto ya trae cookie de sesión, las escrituras piden esta cabecera.
export const CSRF = { 'x-almacen-csrf': '1' };

// Las contraseñas de prueba se generan al azar en cada corrida y se guardan
// en un archivo local ignorado por git: el repositorio no lleva ninguna.
const SECRETS_FILE = '.e2e-secrets.json';
export interface E2eSecrets { adminPassword: string; operatorPassword: string; operatorTemp: string; totpSecret?: string; lastTotpStep?: number }
export function newSecrets(): E2eSecrets {
  const r = () => `${randomBytes(12).toString('base64url')}-Aa1`;
  return { adminPassword: r(), operatorPassword: r(), operatorTemp: r() };
}
export const saveSecrets = (s: E2eSecrets) => writeFileSync(SECRETS_FILE, JSON.stringify(s));
export const secrets = (): E2eSecrets => JSON.parse(readFileSync(SECRETS_FILE, 'utf8'));
export const ADMIN_USER = 'admin';
export const OPERATOR_USER = 'operador';

function base32Decode(s: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of s.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(c).toString(2).padStart(5, '0');
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

export function totp(secret: string, time = Date.now()): string {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(Math.floor(time / 30_000)));
  const mac = createHmac('sha1', base32Decode(secret)).update(buf).digest();
  const o = mac[mac.length - 1]! & 0x0f;
  const bin = ((mac[o]! & 0x7f) << 24) | (mac[o + 1]! << 16) | (mac[o + 2]! << 8) | mac[o + 3]!;
  return String(bin % 1_000_000).padStart(6, '0');
}

/**
 * El servidor no acepta dos veces el mismo código (protección contra repetición),
 * así que cada entrada usa una ventana de 30 s nueva. Acepta hasta una ventana
 * adelantada; si ya se usó, espera a la siguiente.
 */
export async function freshTotp(secret: string): Promise<string> {
  const s = secrets();
  const last = s.lastTotpStep ?? 0;
  for (;;) {
    const current = Math.floor(Date.now() / 30_000);
    const step = Math.max(current, last + 1);
    if (step <= current + 1) {
      saveSecrets({ ...secrets(), lastTotpStep: step });
      return totp(secret, step * 30_000 + 1000);
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

export async function login(api: APIRequestContext, username: string, password: string, code?: string) {
  const res = await api.post('/api/auth/login', { data: { username, password, totp: code }, headers: CSRF });
  const body = await res.json();
  if (!res.ok()) throw new Error(`login ${username}: ${JSON.stringify(body)}`);
  return body.token as string;
}

// ---- Selectores por rol y nombre (no por clase CSS) ----
// Un tema, un paquete de tema o un rediseño pueden cambiar clases y colores sin
// romper las pruebas: se busca lo que la persona ve y lo que lee el lector de pantalla.

/** Mosaicos del menú de piso. */
export const flujosDePiso = (page: Page) => page.getByRole('group', { name: 'Flujos de piso' });
/** El botón de un flujo del menú de piso, por su nombre (exacto si es texto). */
export const flujoDePiso = (page: Page, nombre: string | RegExp) =>
  flujosDePiso(page).getByRole('button', { name: nombre, exact: typeof nombre === 'string' });
/** La instrucción del paso actual de la pistola (es un encabezado de nivel 2). */
export const pasoRf = (page: Page) => page.getByRole('main').getByRole('heading', { level: 2 });
/** Botones del paso de la pistola (Atrás, Saltar). */
export const accionesDelPaso = (page: Page) => page.getByRole('group', { name: 'Acciones del paso' });

export async function cmd(api: APIRequestContext, token: string, name: string, input: unknown) {
  const res = await api.post(`/api/commands/${name}`, { data: { input }, headers: { ...CSRF, authorization: `Bearer ${token}` } });
  const body = await res.json();
  if (!res.ok()) throw new Error(`${name}: ${JSON.stringify(body)}`);
  return body;
}
