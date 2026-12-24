// Paquetes de tema: cambiar la apariencia no puede romper la accesibilidad.
// Manual: docs/manuales/temas.md.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { validarPaqueteTema } from '../src/core/theme-package.js';
import { createTestEnv, query, run, type TestEnv } from './helpers.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.join(here, '../../..');
const leer = (archivo: string) => JSON.parse(readFileSync(path.join(raiz, 'docs/temas', archivo), 'utf8'));
const base = { formato: 1, nombre: 'Prueba' };
const errores = (p: unknown) => validarPaqueteTema(p).errores.join('\n');

describe('validador de paquetes de tema', () => {
  it('la copia de la app web es idéntica a la del servidor', () => {
    const servidor = readFileSync(path.join(here, '../src/core/theme-package.ts'), 'utf8');
    const web = readFileSync(path.join(here, '../../web/src/lib/themePackage.ts'), 'utf8');
    expect(web, 'apps/web/src/lib/themePackage.ts debe ser copia exacta de apps/server/src/core/theme-package.ts').toBe(servidor);
  });

  it('los ejemplos de docs/temas pasan', () => {
    for (const archivo of readdirSync(path.join(raiz, 'docs/temas')).filter((f) => f.endsWith('.json'))) {
      const r = validarPaqueteTema(leer(archivo));
      expect(r.errores, archivo).toEqual([]);
    }
  });

  it('rechaza combinaciones de color que no se leen (WCAG 1.4.3)', () => {
    expect(errores({ ...base, tema: { text: '#bbbbbb', background: '#ffffff' } })).toMatch(/texto sobre el fondo.*4\.5:1/);
    expect(errores({ ...base, tema: { primary: '#ffff66' } })).toMatch(/enlaces/);
    expect(errores({ ...base, variables: { '--ok-ink': '#a0d0b0', '--ok-soft': '#ffffff' } })).toMatch(/avisos "ok"/);
    expect(errores({ ...base, variables: { '--err': '#ffaaaa' } })).toMatch(/botón de peligro|"err"/);
    expect(errores({ ...base, css: '.card { color: #999999; background: #ffffff; }' })).toMatch(/contraste 2\.8:1/);
  });

  it('no deja tocar tamaños mínimos, foco ni variables calculadas', () => {
    expect(errores({ ...base, variables: { '--target-touch': '20px' } })).toMatch(/no se puede cambiar: es el tamaño mínimo táctil/);
    expect(errores({ ...base, variables: { '--muted': '#999999' } })).toMatch(/se calcula solo/);
    expect(errores({ ...base, variables: { '--inventada': '1' } })).toMatch(/no existe/);
    expect(errores({ ...base, css: '.rf button { min-height: 20px }' })).toMatch(/tamaño de algo que se toca/);
    expect(errores({ ...base, css: 'button:focus-visible { outline: none }' })).toMatch(/anillo de foco/);
    expect(errores({ ...base, css: ':root { --rf-target: 10px }' })).toMatch(/--rf-target/);
    expect(errores({ ...base, css: 'html { font-size: 12px }' })).toMatch(/letra base/);
  });

  it('no deja ocultar avisos, alertas ni estado; ocultar otra cosa solo avisa', () => {
    expect(errores({ ...base, css: '[role="alert"] { display: none }' })).toMatch(/nunca se oculta/);
    expect(errores({ ...base, css: '.notice { opacity: 0 }' })).toMatch(/nunca se oculta/);
    const r = validarPaqueteTema({ ...base, css: '.page-head p { display: none }' });
    expect(r.ok).toBe(true);
    expect(r.avisos.join('\n')).toMatch(/oculta algo/);
  });

  it('el CSS no puede cargar nada de fuera ni llevar código', () => {
    expect(errores({ ...base, css: '@import "https://ejemplo.invalid/x.css";' })).toMatch(/@import/);
    expect(errores({ ...base, css: 'body { background: url(https://ejemplo.invalid/p.png) }' })).toMatch(/url/);
    expect(errores({ ...base, css: '</style><script>alert(1)</script>' })).toMatch(/signo </);
    expect(errores({ ...base, css: '.a { color: red' })).toMatch(/llaves/);
    expect(errores({ ...base, css: '.a { content: "\\41" }' })).toMatch(/escape/);
  });

  it('pide formato y nombre y no acepta campos inventados', () => {
    expect(errores({ nombre: 'x' })).toMatch(/formato/);
    expect(errores({ formato: 1 })).toMatch(/nombre/);
    expect(errores({ ...base, colores: {} })).toMatch(/Campo desconocido «colores»/);
    expect(errores({ ...base, tema: { font: 'comic' } })).toMatch(/tema.font/);
    expect(errores({ ...base, tema: { fontScale: 0.5 } })).toMatch(/fontScale/);
  });
});

describe('ajuste ui.theme_package', () => {
  let env: TestEnv;
  beforeAll(async () => {
    env = await createTestEnv();
  });
  afterAll(async () => env?.close());

  it('se guarda sin recompilar, llega con view.theme y se puede quitar', async () => {
    const { tema: _tema, ...radical } = leer('radical.json');
    // Los colores van en ui.theme (el editor de Apariencia); el paquete guardado solo lleva variables y CSS.
    await expect(run(env, env.admin, 'setting.set', { key: 'ui.theme_package', scopeKind: 'org', value: leer('radical.json') }))
      .rejects.toThrow(/ui\.theme/);
    await run(env, env.admin, 'setting.set', { key: 'ui.theme', scopeKind: 'org', value: { ...leer('radical.json').tema, preset: 'personalizado' } });
    await run(env, env.admin, 'setting.set', { key: 'ui.theme_package', scopeKind: 'org', value: radical });
    const t = await query(env, env.admin, 'view.theme', {});
    expect(t).toMatchObject({ background: '#14001f', radius: 0 });
    expect(t.paquete).toMatchObject({ nombre: 'Radical (ejemplo de prueba)', variables: { '--weight-strong': '800' } });
    expect(t.paquete.css).toContain('border-style: dashed');

    // Un paquete que oculta las alertas no se guarda, con el motivo en español.
    await expect(run(env, env.admin, 'setting.set', { key: 'ui.theme_package', scopeKind: 'org', value: { ...base, css: '[role=status] { visibility: hidden }' } }))
      .rejects.toThrow(/nunca se oculta/);

    // Si el tema cambia y el paquete ya no se lee con él, la app no lo recibe (se ve con el tema solo).
    await run(env, env.admin, 'setting.set', { key: 'ui.theme', scopeKind: 'org', value: { preset: 'grafito' } });
    await run(env, env.admin, 'setting.set', { key: 'ui.theme_package', scopeKind: 'org', value: { ...base, variables: { '--ok': '#1d7a46' } } });
    expect((await query(env, env.admin, 'view.theme', {})).paquete).toMatchObject({ variables: { '--ok': '#1d7a46' } });
    await run(env, env.admin, 'setting.set', { key: 'ui.theme', scopeKind: 'org', value: { preset: 'noche', background: '#0f1419', surface: '#182129', text: '#e6edf3', primary: '#3b6f96', accent: '#f2a65a', nav: '#0a0e12' } });
    expect((await query(env, env.admin, 'view.theme', {})).paquete).toBeNull();

    await run(env, env.admin, 'setting.clear', { key: 'ui.theme_package', scopeKind: 'org' });
    expect((await query(env, env.admin, 'view.theme', {})).paquete).toBeNull();
  });
});
