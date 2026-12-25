// themePackage.ts es copia exacta del servidor y no puede llamar al traductor:
// aquí se revisa que cada mensaje que produce tenga su plantilla en textosTema.ts.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { traduceArmado } from './i18n-nucleo';
import { MENSAJES_TEMA } from './textosTema';
import { validarPaqueteTema } from './themePackage';

/** Traductor falso: marca lo que sí pasó por una plantilla. */
const marca = (x: string, vars?: Record<string, unknown>) => (vars ? `OK:${x}` : x);

describe('mensajes del paquete de tema', () => {
  it('cada mensaje del revisor sale de una plantilla conocida', () => {
    const paquetes: unknown[] = [
      null, {}, { formato: 9, nombre: '', descripcion: 5, tema: 3, variables: 4, css: 5, raro: 1 },
      { formato: 1, nombre: 'x', tema: { primary: 'rojo', brandName: 5, font: 'x', radius: 99, density: 'x', fontScale: 9, otro: 1 },
        variables: { '--bg': '#fff', '--nada': '1', '--err': 'rojo', '--font': 5, '--shadow': 'url(x)', '--heading-weight': '5' } },
      { formato: 1, nombre: 'x', tema: { text: '#777777', background: '#888888', surface: '#888888', accent: '#888888' }, variables: { '--err': '#ffeeee', '--ok-ink': '#eeeeee' } },
      { formato: 1, nombre: 'x', css: '@import "a"; .a{background:url(x)}' }, { formato: 1, nombre: 'x', css: '.a{' },
      { formato: 1, nombre: 'x', css: ':root{--bg:#fff} .notice{display:none} .x{display:none} button:focus{outline:none} button{height:10px} html{font-size:9px} button{pointer-events:none} .y{color:#777777;background:#888888 !important}' },
    ];
    const mensajes = paquetes.flatMap((p) => {
      const r = validarPaqueteTema(p);
      return [...r.errores, ...r.avisos];
    });
    expect(mensajes.length).toBeGreaterThan(25);
    const sinPlantilla = [...new Set(mensajes)].filter((x) => !traduceArmado(marca, x, MENSAJES_TEMA).startsWith('OK:'));
    expect(sinPlantilla).toEqual([]);
  });

  it('hay tantas plantillas como mensajes en themePackage.ts', () => {
    const codigo = readFileSync(path.join(import.meta.dirname, 'themePackage.ts'), 'utf8');
    // Un push por mensaje; si agregas uno allá, agrégalo también a textosTema.ts.
    const empujes = codigo.match(/(errores|avisos)\.push\(/g)!.length;
    expect(MENSAJES_TEMA.length).toBeGreaterThanOrEqual(empujes);
  });
});
