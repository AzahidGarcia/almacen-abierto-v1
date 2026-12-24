// Las variantes de pantallas RF no pueden romper el flujo.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { validateVariant } from '../src/modules/ui.js';
import { basicWarehouse, createTestEnv, makeUser, query, run, type TestEnv } from './helpers.js';

let env: TestEnv;
beforeAll(async () => {
  env = await createTestEnv();
  await basicWarehouse(env, 'WH1');
});
afterAll(async () => env?.close());

describe('variantes de pantallas RF', () => {
  it('no deja ocultar un paso obligatorio ni inventar campos', () => {
    expect(validateVariant({ flow: 'pick', steps: [{ field: 'locationCode', hidden: true }] })[0]).toMatch(/obligatorio/);
    expect(validateVariant({ flow: 'pick', steps: [{ field: 'precio' }] })[0]).toMatch(/inventar/);
    expect(validateVariant({ flow: 'pick', steps: [{ field: 'lotCode', hidden: true }] })).toEqual([]);
  });

  it('se guarda solo si es válida y se aplica por almacén', async () => {
    await expect(run(env, env.admin, 'setting.set', {
      key: 'ui.rf_variants', scopeKind: 'warehouse', scopeCode: 'WH1', value: [{ flow: 'move', steps: [{ field: 'qty', hidden: true }] }],
    })).rejects.toThrow(/obligatorio/);
    await run(env, env.admin, 'setting.set', {
      key: 'ui.rf_variants', scopeKind: 'warehouse', scopeCode: 'WH1',
      value: [{ flow: 'move', title: 'Reubicar', requireScan: true, steps: [{ field: 'toLocationCode', label: 'Destino' }, { field: 'qty', default: 1, hidden: true }] }],
    });
    const op = await makeUser(env, 'oper1', ['operator']);
    const flows = await query(env, op, 'view.rf_flows', { warehouseCode: 'WH1' });
    const move = flows.find((f: { id: string }) => f.id === 'move');
    expect(move.title).toBe('Reubicar');
    expect(move.steps[0].field).toBe('toLocationCode');
    expect(move.steps[1]).toMatchObject({ field: 'qty', hidden: true, default: 1 });
    // Sin almacén, se ve el flujo base.
    const base = await query(env, op, 'view.rf_flows', {});
    expect(base.find((f: { id: string }) => f.id === 'move').title).toBe('Mover');
  });

  it('el tema rechaza colores inválidos', async () => {
    await expect(run(env, env.admin, 'setting.set', { key: 'ui.theme', scopeKind: 'org', value: { primary: 'red' } })).rejects.toThrow(/color/);
    await run(env, env.admin, 'setting.set', { key: 'ui.theme', scopeKind: 'org', value: { primary: '#123456', brandName: 'Bodega Norte' } });
    // Texto gris claro sobre fondo blanco: ilegible, se rechaza con el motivo.
    await expect(run(env, env.admin, 'setting.set', { key: 'ui.theme', scopeKind: 'org', value: { text: '#cccccc', background: '#ffffff' } }))
      .rejects.toThrow(/Contraste insuficiente/);
    // Un logo SVG se rechaza (puede llevar código); PNG sí.
    await expect(run(env, env.admin, 'setting.set', { key: 'ui.theme', scopeKind: 'org', value: { logo: 'data:image/svg+xml;base64,PHN2Zz4=' } }))
      .rejects.toThrow(/PNG, JPEG o WebP/);
    const t = await query(env, env.admin, 'view.theme', {});
    expect(t).toMatchObject({ primary: '#123456', brandName: 'Bodega Norte', radius: 10, preset: 'grafito' });
  });
});
