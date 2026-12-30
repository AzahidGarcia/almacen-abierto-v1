// Versión instalada y aviso de versión nueva.
//
// Quien instala almacen-abierto en su propio servidor puede quedarse años en
// una versión vieja sin saberlo (y sin parches de seguridad). Por eso la app
// puede avisar en la pantalla Seguridad cuando sale una versión nueva.
//
// El aviso está APAGADO por defecto: el servidor no llama a internet a menos
// que quien instala defina UPDATE_CHECK_URL (https). Esa dirección debe
// devolver JSON con alguna de estas dos formas:
//   { "version": "0.2.0", "notes": "…", "url": "https://…", "security": true }
//   la respuesta de "último release" de GitHub ({ "tag_name": "v0.2.0", "html_url": "…", "body": "…" })
// Se revisa al arrancar y una vez al día. Si falla, no pasa nada: el aviso
// simplemente no aparece y queda el motivo para el diagnóstico.
import { readFileSync } from 'node:fs';
import { t, tGuardado } from '../idiomas/index.js';

/** Versión de este servidor, tomada de su package.json (sirve en desarrollo y en la imagen Docker). */
export const APP_VERSION: string = (() => {
  try {
    const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version?: string };
    return pkg.version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
})();

/** Saca "1.2.3" de textos como "v1.2.3" o "1.2.3-beta". Devuelve null si no parece versión. */
export function parseVersion(text: unknown): string | null {
  if (typeof text !== 'string') return null;
  const m = /^v?(\d+)\.(\d+)\.(\d+)/.exec(text.trim());
  return m ? `${Number(m[1])}.${Number(m[2])}.${Number(m[3])}` : null;
}

/** Compara dos versiones "x.y.z": negativo si a es más vieja, 0 si son iguales, positivo si a es más nueva. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

export interface LatestRelease {
  version: string;
  notes: string | null;
  url: string | null;
  /** true si el publicador marcó la versión como de seguridad. */
  security: boolean;
}

/** Interpreta la respuesta del servidor de versiones (formato propio o de GitHub). */
export function readRelease(data: unknown): LatestRelease | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  const version = parseVersion(d.version ?? d.tag_name);
  if (!version) return null;
  const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
  const url = text(d.url ?? d.html_url, 500);
  return {
    version,
    notes: text(d.notes ?? d.body, 2000),
    // Solo enlaces https: el aviso nunca debe llevar a otra cosa.
    url: url && url.startsWith('https://') ? url : null,
    security: d.security === true || /seguridad|security/i.test(String(d.notes ?? d.body ?? '')),
  };
}

// Último resultado de la revisión (vive en memoria; se repite cada día).
let latest: LatestRelease | null = null;
let checkedAt: Date | null = null;
let lastError: string | null = null;

/**
 * Revisa si hay versión nueva. Sin UPDATE_CHECK_URL no hace nada (apagado).
 * Recibe fetch como parámetro para poder probarlo sin red.
 */
export async function checkForUpdate(fetchImpl: typeof fetch = fetch, url = process.env.UPDATE_CHECK_URL): Promise<LatestRelease | null> {
  if (!url) return null;
  try {
    if (!url.startsWith('https://')) throw new Error(t('UPDATE_CHECK_URL debe empezar con https://'));
    const res = await fetchImpl(url, { headers: { accept: 'application/json' }, redirect: 'follow', signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(t('El servidor de versiones respondió {status}', { status: res.status }));
    const text = await res.text();
    if (text.length > 200_000) throw new Error(t('La respuesta del servidor de versiones es demasiado grande.'));
    const release = readRelease(JSON.parse(text));
    if (!release) throw new Error(t('La respuesta no trae un número de versión.'));
    latest = release;
    lastError = null;
  } catch (err) {
    lastError = err instanceof Error ? err.message : String(err);
  }
  checkedAt = new Date();
  return latest;
}

/** Lo que muestra la pantalla Seguridad. */
export function versionStatus() {
  const enabled = !!process.env.UPDATE_CHECK_URL;
  return {
    current: APP_VERSION,
    checkEnabled: enabled,
    checkedAt,
    latest,
    updateAvailable: !!latest && compareVersions(latest.version, APP_VERSION) > 0,
    // Se revisa en segundo plano (en español); se traduce al mostrarlo.
    error: tGuardado(lastError),
  };
}

/** Solo para pruebas: olvida lo revisado. */
export function resetVersionCheck() {
  latest = null;
  checkedAt = null;
  lastError = null;
}
