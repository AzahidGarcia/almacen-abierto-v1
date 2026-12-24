// Las variantes visuales de los manuales: la demo estándar y cuatro nichos.
// Cada variante es una organización sembrada en la misma base, con su almacén,
// sus usuarios y su tema. Las capturas quedan en docs/img/<variante>/<tamaño>/.
// Solo datos: lo importa también la configuración de Playwright.
import { devices } from '@playwright/test';

export interface Variante {
  /** Almacén que se recorre (se elige en el selector de arriba). */
  almacen: string;
  /** Usuario administrador y operador de piso (los crea la siembra). */
  admin: string;
  operador: string;
  /** Tema que debe verse: preset y nombre de marca (la app lo pone de título). */
  preset: string;
  marca: string;
  /**
   * Normas de seguridad por ubicación (solo la demo estándar, que trae un
   * artículo pesado y racks con placa): el SKU pesado y una ubicación de
   * nivel 3 donde se intenta ponerlo para la captura del rechazo.
   */
  pesado?: { sku: string; arriba: string };
}

export const VARIANTES: Record<string, Variante> = {
  // pnpm db:seed + pnpm simulate: alimentos con caducidad (lotes, FEFO, tareas).
  estandar: { almacen: 'ALI', admin: 'admin', operador: 'op_ali', preset: 'grafito', marca: 'almacen-abierto', pesado: { sku: 'ALI-AZUCAR-50K', arriba: 'S-01-03-01' } },
  // pnpm seed:nicho <nombre>: cada uno en su propia organización.
  farmacia: { almacen: 'FAR', admin: 'admin_farmacia', operador: 'far_operador', preset: 'botica', marca: 'Botica Alameda' },
  frio: { almacen: 'CFR', admin: 'admin_frio', operador: 'cfr_operador', preset: 'glaciar', marca: 'Cumbre Fría' },
  moda: { almacen: 'MOD', admin: 'admin_moda', operador: 'mod_operador', preset: 'pasarela', marca: 'Paso Firme' },
  refacciones: { almacen: 'REF', admin: 'admin_refacciones', operador: 'ref_operador', preset: 'taller', marca: 'El Pistón' },
};

/** Tamaños de pantalla. Todo con Chromium: para las capturas WebKit no aporta y tarda más. */
export const TAMANOS = {
  escritorio: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 860 } },
  tableta: { ...devices['iPad Mini'], browserName: 'chromium' as const, deviceScaleFactor: 1.5 },
  // Celular con densidad 2 para que las imágenes pesen menos.
  celular: { ...devices['Pixel 7'], deviceScaleFactor: 2 },
};
export type Tamano = keyof typeof TAMANOS;

/** Lista de una variable de entorno ("estandar,farmacia"); vacía = todas. */
export function elegidas<T extends string>(todas: T[], env: string | undefined): T[] {
  const pedidas = (env ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  const malas = pedidas.filter((p) => !todas.includes(p as T));
  if (malas.length) throw new Error(`No conozco ${malas.join(', ')}. Opciones: ${todas.join(', ')}.`);
  return pedidas.length ? (pedidas as T[]) : todas;
}

/** Archivo con las contraseñas temporales que dejó la siembra (DEMO_SEED_OUTPUT). */
export const clavesDe = (variante: string) => `${process.env.CAPTURAS_CLAVES ?? '.claves'}/${variante}.json`;
/** Sesión guardada de cada persona de la variante. */
export const sesionDe = (variante: string, rol: 'admin' | 'operador') => `.auth/cap-${variante}-${rol}.json`;

/**
 * Servidores extra para las capturas del asistente (chatbot). Usan la MISMA
 * base que el servidor principal (WEB_URL, que no declara APP_ENV), pero cada
 * uno declara su ambiente, porque el asistente se porta distinto en cada uno:
 *   - pruebas: las pruebas de escenarios sí corren (y se deshacen al final).
 *   - produccion: ejecutar pide escribir CONFIRMAR y los escenarios se rechazan.
 * Los levanta playwright.capturas.config.ts (webServer) si no están ya
 * arriba; las sesiones guardadas sirven igual porque la cookie de localhost
 * no depende del puerto. Para usar otros, define CAPTURAS_PRUEBAS_URL y
 * CAPTURAS_PRODUCCION_URL (entonces no se levanta nada).
 */
export const SERVIDORES_ASISTENTE = {
  pruebas: { appEnv: 'pruebas', puerto: 8093, url: process.env.CAPTURAS_PRUEBAS_URL ?? 'http://localhost:8093' },
  produccion: { appEnv: 'produccion', puerto: 8094, url: process.env.CAPTURAS_PRODUCCION_URL ?? 'http://localhost:8094' },
};

/**
 * Almacén de la demo estándar en el que el asistente propone y ejecuta un
 * movimiento: sus refacciones no llevan lote, así que el ensayo sale bien sin
 * pedir más datos. Es de la misma organización que ALI (variante estándar).
 */
export const ALMACEN_ASISTENTE = 'REF';
