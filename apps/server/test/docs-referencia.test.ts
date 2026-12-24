// Documentación generada desde el código (docs/referencia, docs/CAMBIOS.md).
//
// Revisa las piezas con las que `pnpm docs:generate` arma las páginas: que
// falle con un mensaje claro si un comando o un ajuste no tiene descripción,
// que los ejemplos y errores salgan bien del código y que la base migrada
// tenga la descripción de sus tablas principales.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { Registry } from '../src/core/registry.js';
import { listSettingDefinitions, type SettingDefinition } from '../src/core/config.js';
import { createServices } from '../src/modules/index.js';
import { exampleFor, extractErrors, literalKeys, scanEmits, typeLabel, validateDescriptions } from '../src/docs/referencia.js';
import { buildCambios } from '../src/docs/cambios.js';
import { buildDatabase, readCatalog } from '../src/docs/base-de-datos.js';
import { createTestEnv, type TestEnv } from './helpers.js';

describe('validación de descripciones', () => {
  it('el registro real y todos los ajustes tienen descripción', () => {
    const services = createServices(null as never);
    expect(validateDescriptions(services.registry.describe(), listSettingDefinitions())).toEqual([]);
  });

  it('falla, en español, si un comando, una consulta o un ajuste no la tiene', () => {
    const r = new Registry();
    r.command({ name: 'demo.sin_descripcion', description: '', input: z.object({}), handler: async () => null });
    r.command({ name: 'demo.repite', description: 'demo.repite', input: z.object({}), handler: async () => null });
    r.query({ name: 'view.demo', description: 'Corta', input: z.object({}), handler: async () => null });
    const setting: SettingDefinition = { key: 'demo.ajuste', label: 'Ajuste', description: ' ', default: 1, schema: z.number(), scopes: ['org'] };
    const problems = validateDescriptions(r.describe(), [setting]);
    expect(problems).toHaveLength(4);
    expect(problems.join('\n')).toContain('El comando "demo.sin_descripcion" no tiene descripción');
    expect(problems.join('\n')).toContain('La consulta "view.demo"');
    expect(problems.join('\n')).toContain('El ajuste "demo.ajuste"');
  });
});

describe('piezas de la referencia', () => {
  it('cada comando sabe en qué archivo se registró', () => {
    const services = createServices(null as never);
    expect(services.registry.sourceOf('inventory.move')).toBe('modules/inventory.ts');
    expect(services.registry.sourceOf('view.devices')).toBe('modules/devices.ts');
  });

  it('el ejemplo respeta patrones, valores por defecto y no repite origen y destino', () => {
    const schema = z.toJSONSchema(z.object({
      fromLocationCode: z.string(), toLocationCode: z.string(), qty: z.number().positive(),
      code: z.string().regex(/^[a-z0-9_-]+$/), status: z.enum(['available', 'hold']).default('available'), note: z.string().optional(),
    }), { io: 'input' }) as Record<string, any>;
    const ex = exampleFor(schema) as Record<string, unknown>;
    expect(ex.fromLocationCode).not.toBe(ex.toLocationCode);
    expect(ex.qty).toBe(1);
    expect(String(ex.code)).toMatch(/^[a-z0-9_-]+$/);
    expect(ex).not.toHaveProperty('status'); // con valor por defecto no es obligatorio
    expect(ex).not.toHaveProperty('note'); // solo los obligatorios
    expect(typeLabel({ type: 'string', minLength: 1, maxLength: 64 })).toBe('texto (1 a 64 caracteres)');
  });

  it('saca del código los errores con mensaje fijo de cada comando', () => {
    const source = [
      "r.command({ name: 'a.uno', async handler() {",
      "  if (x) throw invalid('Origen y destino son la misma ubicación.');",
      '  if (y) throw conflict(`El LPN ${code} ya está cerrado.`);',
      "  throw notFound('el pedido');",
      '} });',
      "r.command({ name: 'a.dos', async handler() { throw forbidden('Solo supervisión.'); } });",
    ].join('\n');
    expect(extractErrors(source, 'a.uno', ['a.uno', 'a.dos'])).toEqual([
      { code: 'invalid', message: 'Origen y destino son la misma ubicación.' },
      { code: 'conflict', message: 'El LPN … ya está cerrado.' },
      { code: 'not_found', message: 'No encontré el pedido.' },
    ]);
    expect(extractErrors(source, 'a.dos', ['a.uno', 'a.dos'])).toEqual([{ code: 'forbidden', message: 'Solo supervisión.' }]);
  });

  it('encuentra los eventos de la outbox con sus campos', () => {
    expect(literalKeys("{ a, b: f(1, 2), 'c': [1, 2], ...rest }")).toEqual(['a', 'b', 'c', '...rest']);
    const text = "r.command({ name: 'order.ship', async handler(ctx) { await ctx.emit('order.shipped', { orderId: o.id, lines }); } });";
    expect(scanEmits([{ file: 'modules/x.ts', text }], new Set(['order.ship']))).toEqual([
      { event: 'order.shipped', file: 'modules/x.ts', command: 'order.ship', fields: ['orderId', 'lines'] },
    ]);
  });

  it('la página de cambios agrupa por fecha, junta repetidos y omite "docs: regenerada"', () => {
    const md = buildCambios([
      { hash: 'aaaa0001', date: '2026-12-23', subject: 'Une ola5-web' },
      { hash: 'aaaa0002', date: '2026-12-23', subject: 'docs: regenerada' },
      { hash: 'aaaa0003', date: '2026-12-23', subject: 'Une ola5-web' },
      { hash: 'aaaa0004', date: '2026-12-19', subject: 'Fase 0' },
    ]);
    expect(md).toContain('Commits: 3.');
    expect(md).toContain('- Une ola5-web (×2) · `aaaa0001`');
    expect(md).not.toContain('regenerada');
    expect(md.indexOf('## 2026-12-23')).toBeLessThan(md.indexOf('## 2026-12-19'));
  });
});

describe('referencia de la base de datos', () => {
  let env: TestEnv;
  beforeAll(async () => { env = await createTestEnv(); });
  afterAll(async () => env?.close());

  it('las tablas principales tienen descripción y el diagrama sale en Mermaid', async () => {
    const tables = await readCatalog(env.owner);
    for (const name of ['inventory_movement', 'inventory_balance', 'item', 'location', 'outbound_order', 'audit_log']) {
      expect(tables.find((t) => t.name === name)?.comment, name).toBeTruthy();
    }
    const balance = tables.find((t) => t.name === 'inventory_balance')!;
    expect(balance.fks.some((fk) => fk.refTable === 'location')).toBe(true);
    const md = buildDatabase(tables, new Map(tables.map((t) => [t.name, 'Todo'])));
    expect(md).toContain('```mermaid\nerDiagram');
    expect(md).toContain('inventory_balance }o--|| location : "location_id"');
  });
});
