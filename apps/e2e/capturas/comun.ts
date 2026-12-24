// Piezas que comparten los recorridos de capturas (sistema.capturas.ts y
// asistente-disenador.capturas.ts): guardar la imagen, elegir el almacén y
// juntar los errores de la página mientras se usa.
import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';

/** Guarda la captura en docs/img/<variante>/<tamaño>/<nombre>.png cuando la página dejó de cargar. */
export async function foto(page: Page, variante: string, tamano: string, nombre: string, completa = false) {
  const dir = `../../docs/img/${variante}/${tamano}`;
  mkdirSync(dir, { recursive: true });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(300); // deja terminar transiciones del menú
  await page.screenshot({ path: `${dir}/${nombre}.png`, fullPage: completa, animations: 'disabled' });
}

/**
 * El almacén queda elegido antes de que cargue la app (y con él su tema).
 * Se guarda en cada página que se abra, también en otro servidor (otro puerto).
 */
export async function elegirAlmacen(page: Page, almacen: string) {
  await page.addInitScript((wh) => localStorage.setItem('warehouse', wh), almacen);
}

/**
 * Junta lo que salga mal mientras se usa la página: errores de JavaScript y
 * respuestas de la API con error. Regresa una función que da la lista.
 * Lo que se pide con page.request (fuera de la página) no cuenta.
 */
export function vigilar(page: Page) {
  const errores: string[] = [];
  const lecturas: Promise<void>[] = [];
  page.on('pageerror', (e) => errores.push(`error de JavaScript: ${e.message}`));
  page.on('response', (r) => {
    const ruta = new URL(r.url()).pathname;
    if (!ruta.startsWith('/api/') || r.status() < 400) return;
    lecturas.push(r.json().catch(() => ({})).then((b: { error?: { message?: string } }) => {
      errores.push(`${ruta} respondió ${r.status()}${b?.error?.message ? `: ${b.error.message}` : ''}`);
    }));
  });
  return async () => {
    await Promise.all(lecturas);
    return errores;
  };
}
