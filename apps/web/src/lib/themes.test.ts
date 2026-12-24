// Los temas listos y el ejemplo radical pasan la misma revisión que un paquete
// de tema cargado desde archivo (lib/themePackage.ts). Guía: docs/manuales/temas.md.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { THEMES, packageFromTheme } from './themes';
import { validarPaqueteTema } from './themePackage';

describe('paquetes de tema en la app', () => {
  it('cada tema listo, descargado como paquete, pasa la revisión', () => {
    for (const [id, p] of Object.entries(THEMES)) {
      const r = validarPaqueteTema(packageFromTheme(p.theme, p.label));
      expect(r.errores, id).toEqual([]);
    }
  });

  it('el ejemplo radical pasa y un color de estado se mide contra el tema donde se usa', () => {
    const radical = JSON.parse(readFileSync(new URL('../../../../docs/temas/radical.json', import.meta.url), 'utf8'));
    expect(validarPaqueteTema(radical).errores).toEqual([]);
    // Verde oscuro: se lee en un tema claro, no en uno oscuro.
    const verde = { formato: 1, nombre: 'Verde', variables: { '--ok': '#1d7a46' } };
    expect(validarPaqueteTema(verde, { base: THEMES.grafito!.theme }).ok).toBe(true);
    expect(validarPaqueteTema(verde, { base: THEMES.noche!.theme }).errores.join()).toMatch(/"ok" sobre las tarjetas/);
  });
});
