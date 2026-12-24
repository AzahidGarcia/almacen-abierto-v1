// El asistente solo lee lo que la persona puede leer y nunca ejecuta nada.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { askAi, askInput, explainErrorAi, proposeAi, proposeInput, suggestMappingAi } from '../src/modules/ai.js';
import { basicWarehouse, createTestEnv, makeUser, run, type TestEnv } from './helpers.js';

let env: TestEnv;
/** Proveedor de prueba: devuelve respuestas fijas en orden y guarda lo que recibió. */
const fake = (answers: Record<string, unknown>[]) => {
  const seen: string[] = [];
  return { seen, json: async (_s: string, user: string) => (seen.push(user), answers.shift() ?? {}) };
};

beforeAll(async () => {
  env = await createTestEnv();
  await basicWarehouse(env, 'WH1');
  await run(env, env.admin, 'item.create', { sku: 'PAN', description: 'Pan' });
  await run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'PAN', delta: 7, category: 'found', reasonCode: 'INICIAL' });
});
afterAll(async () => env?.close());

describe('asistente de IA', () => {
  it('está apagado hasta que la organización lo prende', async () => {
    await expect(askAi(env.services, env.admin, { question: '¿cuánto pan hay?' }, fake([]))).rejects.toThrow(/apagado/);
    await run(env, env.admin, 'setting.set', { key: 'ai.enabled', scopeKind: 'org', value: true });
  });

  it('responde con una consulta de solo lectura y los permisos de la persona', async () => {
    const p = fake([{ query: 'view.inventory', inputJson: '{"warehouseCode":"WH1","sku":"PAN"}', why: 'saldos' }, { answer: 'Hay 7 panes.' }]);
    const out = await askAi(env.services, env.admin, { question: '¿cuánto pan hay?', warehouseCode: 'WH1' }, p);
    expect(out).toMatchObject({ query: 'view.inventory', answer: 'Hay 7 panes.' });
    expect(p.seen[1]).toContain('"qty":7');
  });

  it('un operador no puede usarlo para leer lo que no le toca', async () => {
    const op = await makeUser(env, 'oper1', ['operator']);
    await expect(askAi(env.services, op, { question: 'x' }, fake([]))).rejects.toThrow(/permiso/);
    const sup = await makeUser(env, 'super1', ['supervisor']);
    const p = fake([{ query: 'view.users', inputJson: '{}', why: '' }]);
    // view.users sí está en view.* del supervisor; pero una consulta fuera de la lista se rechaza:
    const p2 = fake([{ query: 'view.inexistente', inputJson: '{}', why: '' }]);
    await expect(askAi(env.services, sup, { question: 'usuarios' }, p2)).rejects.toThrow(/no tienes permitida/);
    void p;
  });

  it('propone un comando con ensayo pero no guarda nada', async () => {
    const p = fake([{ command: 'inventory.move', inputJson: '{"warehouseCode":"WH1","fromLocationCode":"A-01-01-01","toLocationCode":"A-01-01-02","sku":"PAN","qty":2}', explanation: 'mover 2' }]);
    const out = await proposeAi(env.services, env.admin, { instruction: 'mueve 2 panes al lado' }, p);
    expect(out.command).toBe('inventory.move');
    expect((out.preview as { status: string }).status).toBe('dry_run');
    const [b] = await env.sql`SELECT qty::float FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id WHERE l.code = 'A-01-01-01'`;
    expect(b!.qty).toBe(7);
    // Los comandos destructivos ni siquiera se le ofrecen.
    expect(p.seen[0]).not.toContain('item.archive');
  });
});

describe('asistente simulado (AI_PROVIDER=simulado)', () => {
  // Sin llaves ni red: responde con reglas fijas y siempre igual.
  beforeAll(() => { process.env.AI_PROVIDER = 'simulado'; });
  afterAll(() => { delete process.env.AI_PROVIDER; });

  it('contesta una pregunta de inventario con datos reales y lo marca como simulado', async () => {
    const a = await askAi(env.services, env.admin, { question: '¿Cuánto PAN hay?', warehouseCode: 'WH1' });
    const b = await askAi(env.services, env.admin, { question: '¿Cuánto PAN hay?', warehouseCode: 'WH1' });
    expect(a.query).toBe('view.inventory');
    expect(a.input).toMatchObject({ warehouseCode: 'WH1', sku: 'PAN' });
    expect(a.answer).toMatch(/suman 7 unidades/);
    expect(a.answer).toContain('simulado');
    expect(b.answer).toBe(a.answer); // determinista
  });

  it('contesta aunque la pantalla aún no tenga almacén elegido (llega null)', async () => {
    // La pantalla puede mandar warehouseCode: null mientras carga la lista de almacenes.
    const input = askInput.parse({ question: '¿Cuánto PAN hay?', warehouseCode: null });
    expect(input.warehouseCode).toBeUndefined();
    expect(proposeInput.parse({ instruction: 'mueve 1 PAN', warehouseCode: null }).warehouseCode).toBeUndefined();
    const a = await askAi(env.services, env.admin, input);
    expect(a.input).toMatchObject({ sku: 'PAN' });
    expect(a.answer).toMatch(/suman 7 unidades/);
  });

  it('propone un movimiento con ensayo y no guarda nada', async () => {
    const out = await proposeAi(env.services, env.admin, { instruction: 'mueve 1 PAN de A-01-01-01 a A-01-01-02', warehouseCode: 'WH1' });
    expect(out.command).toBe('inventory.move');
    expect((out.preview as { status: string }).status).toBe('dry_run');
  });

  it('sugiere mapeos de columnas solo con nombres que existen', async () => {
    const out = await suggestMappingAi(env.services, env.admin, {
      columns: ['Código Artículo', 'Ubicación', 'Cantidad', 'Lote', 'Columna rara'],
      fields: ['sku', 'locationCode', 'qty', 'lotCode', 'expiryDate'],
    });
    expect(out.mappings).toEqual(expect.arrayContaining([
      { field: 'sku', column: 'Código Artículo' }, { field: 'locationCode', column: 'Ubicación' },
      { field: 'qty', column: 'Cantidad' }, { field: 'lotCode', column: 'Lote' },
    ]));
    expect(out.mappings.find((m) => m.field === 'expiryDate')).toBeUndefined();
    expect(out.confirmRequired).toBe(true);
  });

  it('explica un error en pasos concretos', async () => {
    const out = await explainErrorAi(env.services, env.admin, { error: 'No hay saldo suficiente en A-01-01-01 para PAN.' });
    expect(out.steps.join(' ')).toMatch(/inventario/);
  });
});
