// Pruebas de capturas: cada proyecto dice su variante y su tamaño
// (playwright.capturas.config.ts → use: { variante, tamano }).
import { test as base } from '@playwright/test';
import { sesionDe } from './variantes';

export const test = base.extend<{ variante: string; tamano: string }>({
  variante: ['estandar', { option: true }],
  tamano: ['escritorio', { option: true }],
});

/** Mismas pruebas, ya con la sesión del administrador de la variante. */
export const comoAdmin = test.extend({
  storageState: async ({ variante }, use) => use(sesionDe(variante, 'admin')),
});

/** Mismas pruebas, con la sesión del operador de piso de la variante. */
export const comoOperador = test.extend({
  storageState: async ({ variante }, use) => use(sesionDe(variante, 'operador')),
});

export { expect } from '@playwright/test';
