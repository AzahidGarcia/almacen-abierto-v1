// Pruebas del motor de reglas propias: lenguaje y validación al guardar,
// puntos de enganche (movimiento, acomodo, asignación, procesos, tareas),
// ciclo de vida y versiones, simulación sin escribir, seguridad del motor
// (fallas, tiempo, núcleo intocable, aislamiento) y reglas en código.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { registerCodeRule, sanitizeRuleData, unregisterCodeRule } from '../src/core/custom-rules.js';
import { createApp } from '../src/http/app.js';
import { validateDefinition } from '../src/core/custom-rules-schema.js';
import { RULE_TEMPLATES } from '../src/core/custom-rule-templates.js';
import { CODIGO_REGLA_SKUS, reglaMaxSkusEnSurtido } from '../src/local/ejemplo-regla.js';
import type { Actor } from '../src/core/types.js';
import { basicWarehouse, createTestEnv, ledgerMatchesBalances, makeUser, otherOrg, query, run, type TestEnv } from './helpers.js';

let env: TestEnv;
let jefa: Actor; // segunda persona para aprobar
const W = 'WH1';
const adj = (loc: string, sku: string, delta: number, extra = {}) =>
  run(env, env.admin, 'inventory.adjust', { warehouseCode: W, locationCode: loc, sku, delta, category: 'found', reasonCode: 'INICIAL', ...extra });
const move = (sku: string, from: string, to: string, qty: number, actor = env.admin, extra = {}) =>
  run(env, actor, 'inventory.move', { warehouseCode: W, sku, fromLocationCode: from, toLocationCode: to, qty, ...extra });
const setStatus = (code: string, status: string) => run(env, env.admin, 'rule.set_status', { code, status });
const days = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

beforeAll(async () => {
  env = await createTestEnv();
  const a = env.admin;
  await basicWarehouse(env, W);
  // Aprobar ajustes (destructivos) pide haber entrado con segundo factor.
  jefa = { ...(await makeUser(env, 'jefa', ['admin'])), mfaVerified: true };
  // Por defecto activar reglas que bloquean pide aprobación; en casi todas las
  // pruebas lo apagamos para ir directo (la prueba de aprobación lo enciende).
  await run(env, a, 'setting.set', { key: 'rules.activation_requires_approval', scopeKind: 'org', value: false });
  // El umbral de aprobación de ajustes del núcleo se sube para cargar inventario inicial.
  await run(env, a, 'setting.set', { key: 'inventory.adjust_approval_threshold_units', scopeKind: 'org', value: 1000 });
  // Clases reales de una tienda mixta: alimentos (secos y húmedos) y químicos de limpieza.
  await run(env, a, 'item_class.create', { code: 'ALIM', name: 'Alimentos' });
  await run(env, a, 'item_class.create', { code: 'ALIM-SEC', name: 'Abarrotes secos', parentCode: 'ALIM' });
  await run(env, a, 'item_class.create', { code: 'ALIM-HUM', name: 'Alimentos húmedos', parentCode: 'ALIM' });
  await run(env, a, 'item_class.create', { code: 'QUIM', name: 'Químicos de limpieza' });
  await run(env, a, 'item.create', { sku: 'ARROZ-1KG', description: 'Arroz 1 kg', itemClassCode: 'ALIM-SEC', weightKg: 1 });
  await run(env, a, 'item.create', { sku: 'QUESO-400', description: 'Queso fresco 400 g', itemClassCode: 'ALIM-HUM' });
  await run(env, a, 'item.create', { sku: 'CLORO-1L', description: 'Blanqueador cloro 1 L', itemClassCode: 'QUIM', weightKg: 1.1 });
  await run(env, a, 'item.create', { sku: 'COPA-VIDRIO', description: 'Copa de vidrio', attributes: { fragil: true } });
  await run(env, a, 'item.create', { sku: 'CABLE', description: 'Cable USB', barcodes: ['7501234567890'] });
  await run(env, a, 'item.create', { sku: 'MOTOR-30', description: 'Motor eléctrico 30 kg', weightKg: 30 });
  await run(env, a, 'item.create', { sku: 'LECHE', description: 'Leche 1 L', lotControlled: true, expiryControlled: true });
  await run(env, a, 'partner.create', { kind: 'customer', code: 'CADENA', name: 'Cadena de autoservicio' });
  await run(env, a, 'partner.create', { kind: 'customer', code: 'TIENDITA', name: 'Tienda de la esquina' });
  // Inventario inicial en el andén para moverlo en las pruebas.
  for (const sku of ['ARROZ-1KG', 'QUESO-400', 'CLORO-1L', 'COPA-VIDRIO', 'CABLE', 'MOTOR-30']) await adj('REC-01', sku, 100);
});
afterAll(async () => env?.close());

describe('lenguaje: validación al guardar', () => {
  it('rechaza campos que no existen, operadores que no aplican, acciones de otro punto y mensajes con campos inválidos', () => {
    const bad = validateDefinition('location.validate', {
      when: { all: [
        { field: 'item.color_favorito', op: 'eq', value: 'rojo' },
        { field: 'qty', op: 'contains', value: 'x' },
        { field: 'item.controlled', op: 'eq', value: 'sí' },
        { field: 'order.customer', op: 'eq', value: 'X' },
      ] },
      then: [{ action: 'rotation', value: 'FEFO' }, { action: 'block', message: 'No en {pedido.numero}' }],
    });
    expect(bad.ok).toBe(false);
    const msgs = (bad as { problems: { message: string }[] }).problems.map((p) => p.message).join(' | ');
    expect(msgs).toMatch(/No existe el campo "item.color_favorito"/);
    expect(msgs).toMatch(/no sirve para "Cantidad"/);
    expect(msgs).toMatch(/sí o no/);
    expect(msgs).toMatch(/no está disponible en "Movimiento hacia una ubicación"/);
    expect(msgs).toMatch(/no aplica/);
    expect(msgs).toMatch(/\{pedido.numero\}/);
  });

  it('rechaza código, expresiones y reglas demasiado grandes o profundas', () => {
    // No hay operador para código ni para expresiones regulares: el esquema lo rechaza.
    expect(validateDefinition('location.validate', { when: { field: 'item.sku', op: 'regex', value: '(a+)+$' }, then: [{ action: 'block', message: 'x' }] }).ok).toBe(false);
    expect(validateDefinition('location.validate', { when: { field: 'item.sku', op: 'eq', value: 'A' }, then: [{ action: 'block', message: 'x', code: 'process.exit()' }] }).ok).toBe(false);
    const huge = { when: { any: Array.from({ length: 30 }, () => ({ field: 'item.description', op: 'in', value: Array.from({ length: 200 }, (_, i) => `valor-${i}-xxxxxxxx`) })) }, then: [{ action: 'warn', message: 'x' }] };
    expect(validateDefinition('location.validate', huge)).toMatchObject({ ok: false });
    let deep: unknown = { field: 'item.sku', op: 'eq', value: 'A' };
    for (let k = 0; k < 8; k++) deep = { not: deep };
    const res = validateDefinition('location.validate', { when: deep, then: [{ action: 'warn', message: 'x' }] });
    expect(res.ok).toBe(false);
    expect(JSON.stringify(res)).toMatch(/anidados/);
  });

  it('todas las plantillas producen reglas válidas para su punto de enganche', () => {
    for (const t of RULE_TEMPLATES) {
      const built = t.build({});
      const v = validateDefinition(t.hook, built.definition);
      expect(v.ok, `${t.id}: ${JSON.stringify(v)}`).toBe(true);
    }
  });

  it('el comando rule.create explica los problemas en español y no guarda nada', async () => {
    await expect(run(env, env.admin, 'rule.create', {
      code: 'MALA', name: 'Mala', hook: 'location.validate', definition: { when: { field: 'nada', op: 'eq', value: 1 }, then: [] },
    })).rejects.toThrow(/problema/);
    const [n] = await env.sql`SELECT count(*)::int AS n FROM wms.custom_rule WHERE code = 'MALA'`;
    expect(n!.n).toBe(0);
  });
});

describe('segregación: nada de químicos sobre alimentos (plantilla)', () => {
  it('bloquea químico arriba de alimentos y alimento debajo de químicos, permite otro rack, y nunca bloquea correcciones', async () => {
    await run(env, env.admin, 'rule.create_from_template', { template: 'quimicos_sobre_alimentos', code: 'SEG-QUIM' });
    // Borrador: no hace nada todavía.
    await move('ARROZ-1KG', 'REC-01', 'A-01-01-01', 10); // nivel 01, rack 01
    await move('CLORO-1L', 'REC-01', 'A-01-02-01', 5);   // nivel 02, mismo rack: aún permitido (borrador)
    await move('CLORO-1L', 'A-01-02-01', 'REC-01', 5);
    await setStatus('SEG-QUIM', 'active');
    await expect(move('CLORO-1L', 'REC-01', 'A-01-02-01', 5)).rejects.toThrow(/Químicos y alimentos no van juntos.*A-01-02-01.*regla SEG-QUIM/);
    // En el mismo hueco tampoco.
    await expect(move('CLORO-1L', 'REC-01', 'A-01-01-01', 5)).rejects.toThrow(/regla SEG-QUIM/);
    // Otro rack (02) sin alimentos: permitido.
    await move('CLORO-1L', 'REC-01', 'A-02-02-01', 5);
    // Al revés: alimento debajo del químico (nivel 01 del rack 02) se bloquea.
    await expect(move('QUESO-400', 'REC-01', 'A-02-01-01', 2)).rejects.toThrow(/regla SEG-QUIM/);
    // El código de error es estable para integraciones.
    await expect(env.services.bus.execute(env.admin, 'inventory.move', { warehouseCode: W, sku: 'QUESO-400', fromLocationCode: 'REC-01', toLocationCode: 'A-02-01-01', qty: 1 }))
      .rejects.toMatchObject({ code: 'rule_blocked' });
    // Las correcciones de errores siempre pasan: se corrige el movimiento del cloro y queda donde estaba.
    const [mv] = await env.sql<{ id: number }[]>`SELECT m.id FROM wms.inventory_movement m JOIN wms.item i ON i.id = m.item_id JOIN wms.location l ON l.id = m.to_location_id
      WHERE i.sku = 'CLORO-1L' AND l.code = 'A-02-02-01' ORDER BY m.id DESC LIMIT 1`;
    await run(env, env.admin, 'movement.correct', { movementId: mv!.id, reason: 'Se movió por error' });
    await setStatus('SEG-QUIM', 'paused');
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });

  it('húmedos y secos no comparten ubicación (clases hijas cuentan por su padre)', async () => {
    await run(env, env.admin, 'rule.create_from_template', { template: 'no_mezclar_clases', code: 'HUM-SEC' });
    await setStatus('HUM-SEC', 'active');
    await move('ARROZ-1KG', 'REC-01', 'B-01-01-01', 3);
    await expect(move('QUESO-400', 'REC-01', 'B-01-01-01', 1)).rejects.toThrow(/ALIM-HUM y ALIM-SEC no comparten ubicación/);
    await move('QUESO-400', 'REC-01', 'B-01-01-02', 1);
    await setStatus('HUM-SEC', 'archived');
  });
});

describe('ciclo de vida, versiones y aprobación', () => {
  const fragile = { template: 'fragil_no_en_piso', code: 'FRAGIL' };

  it('en prueba solo advierte (y queda en la bitácora); activa bloquea; pausada no hace nada', async () => {
    await run(env, env.admin, 'rule.create_from_template', fragile);
    await setStatus('FRAGIL', 'testing');
    const res = await move('COPA-VIDRIO', 'REC-01', 'B-02-01-01', 1);
    expect(res.ruleWarnings?.[0]).toMatch(/En prueba, la regla FRAGIL habría bloqueado: COPA-VIDRIO es frágil/);
    const [ev] = await env.sql`SELECT outcome, rule_version FROM wms.custom_rule_event WHERE rule_code = 'FRAGIL' ORDER BY id DESC LIMIT 1`;
    expect(ev).toMatchObject({ outcome: 'would_block', rule_version: 1 });
    await setStatus('FRAGIL', 'active');
    await expect(move('COPA-VIDRIO', 'REC-01', 'B-02-01-01', 1)).rejects.toThrow(/es frágil/);
    await move('COPA-VIDRIO', 'REC-01', 'B-02-02-01', 1); // nivel 02: permitido
    await setStatus('FRAGIL', 'paused');
    await move('COPA-VIDRIO', 'REC-01', 'B-02-01-02', 1);
    // Un archivado no se activa directo.
    await setStatus('FRAGIL', 'archived');
    await expect(setStatus('FRAGIL', 'active')).rejects.toThrow(/archivada no puede pasar a activa/);
    await setStatus('FRAGIL', 'draft');
  });

  it('cada cambio es una versión; se regresa a una anterior en un paso', async () => {
    const v2 = await run(env, env.admin, 'rule.update', {
      code: 'FRAGIL', note: 'Ahora solo advierte',
      definition: { when: { field: 'item.attr.fragil', op: 'eq', value: true }, then: [{ action: 'warn', message: 'Cuidado: {item.sku} es frágil.' }] },
    });
    expect(v2.version).toBe(2);
    const back = await run(env, env.admin, 'rule.revert', { code: 'FRAGIL', version: 1 });
    expect(back).toMatchObject({ version: 3, revertedFrom: 1 });
    const detail = await query(env, env.admin, 'view.rule', { code: 'FRAGIL' });
    expect(detail.versions.map((v: { version: number }) => v.version)).toEqual([3, 2, 1]);
    expect(detail.versions[0].definition).toEqual(detail.versions[2].definition);
    expect(detail.versions[0].reverted_from).toBe(1);
    expect(detail.restrictive).toBe(true);
    // Las versiones no se pueden editar ni borrar.
    await expect(env.sql`UPDATE wms.custom_rule_version SET note = 'x' WHERE rule_id = ${detail.rule.id}`).rejects.toThrow();
    await expect(env.sql`DELETE FROM wms.custom_rule WHERE code = 'FRAGIL'`).rejects.toThrow();
  });

  it('activar una regla que bloquea pide aprobación de otra persona (ajustable)', async () => {
    await run(env, env.admin, 'setting.set', { key: 'rules.activation_requires_approval', scopeKind: 'org', value: true });
    const out = await env.services.bus.execute(env.admin, 'rule.set_status', { code: 'FRAGIL', status: 'active' });
    expect(out.status).toBe('pending_approval');
    const [r1] = await env.sql`SELECT status FROM wms.custom_rule WHERE code = 'FRAGIL'`;
    expect(r1!.status).toBe('draft');
    // Nadie aprueba lo suyo.
    await expect(run(env, env.admin, 'approval.decide', { approvalId: (out as { approvalId: string }).approvalId, decision: 'approve' })).rejects.toThrow(/otra persona/);
    await run(env, jefa, 'approval.decide', { approvalId: (out as { approvalId: string }).approvalId, decision: 'approve' });
    const [r2] = await env.sql`SELECT status, activated_by FROM wms.custom_rule WHERE code = 'FRAGIL'`;
    expect(r2!.status).toBe('active');
    // Pausar no pide aprobación (quita restricciones).
    await setStatus('FRAGIL', 'paused');
    await run(env, env.admin, 'setting.set', { key: 'rules.activation_requires_approval', scopeKind: 'org', value: false });
  });
});

describe('validaciones de procesos (recibir, surtir, ajustar)', () => {
  it('ajustes grandes piden aprobación; al aprobarse se ejecutan', async () => {
    await run(env, env.admin, 'rule.create_from_template', { template: 'ajuste_mayor_supervisor', code: 'AJ-GRANDE', params: { units: 20 } });
    await setStatus('AJ-GRANDE', 'active');
    await adj('B-01-02-01', 'CABLE', 5); // chico: pasa
    const out = await env.services.bus.execute(env.admin, 'inventory.adjust',
      { warehouseCode: W, locationCode: 'B-01-02-01', sku: 'CABLE', delta: -25, category: 'shrinkage', reasonCode: 'MERMA' });
    // El umbral del núcleo es 1000: lo pide la regla propia.
    expect(out.status).toBe('pending_approval');
    const approvalId = (out as { approvalId: string }).approvalId;
    const [req] = await env.sql`SELECT reason FROM wms.approval_request WHERE id = ${approvalId}`;
    expect(req!.reason).toBeTruthy();
    await setStatus('AJ-GRANDE', 'paused');
  });

  it('la regla propia pide aprobación aunque el núcleo no la pida, y el aprobado se ejecuta', async () => {
    await run(env, env.admin, 'rule.create', {
      code: 'AJ-CABLE', name: 'Ajustes de cable con aprobación', hook: 'adjust.validate',
      definition: { when: { field: 'item.sku', op: 'eq', value: 'CABLE' }, then: [{ action: 'require_approval', message: 'Ajuste de {item.sku}: lo aprueba supervisión.' }] },
    });
    await setStatus('AJ-CABLE', 'active');
    const out = await env.services.bus.execute(env.admin, 'inventory.adjust',
      { warehouseCode: W, locationCode: 'B-01-02-01', sku: 'CABLE', delta: 2, category: 'found', reasonCode: 'HALLAZGO' });
    expect(out).toMatchObject({ status: 'pending_approval', reason: expect.stringMatching(/lo aprueba supervisión.*regla AJ-CABLE/) });
    const [before] = await env.sql`SELECT coalesce(sum(b.qty),0)::float AS q FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id JOIN wms.location l ON l.id = b.location_id WHERE i.sku = 'CABLE' AND l.code = 'B-01-02-01'`;
    await run(env, jefa, 'approval.decide', { approvalId: (out as { approvalId: string }).approvalId, decision: 'approve' });
    const [after] = await env.sql`SELECT coalesce(sum(b.qty),0)::float AS q FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id JOIN wms.location l ON l.id = b.location_id WHERE i.sku = 'CABLE' AND l.code = 'B-01-02-01'`;
    expect(after!.q).toBe(before!.q + 2);
    // En ensayo (dryRun) no se crea solicitud: se avisa con el error.
    await expect(env.services.bus.execute(env.admin, 'inventory.adjust',
      { warehouseCode: W, locationCode: 'B-01-02-01', sku: 'CABLE', delta: 1, category: 'found', reasonCode: 'HALLAZGO' }, { dryRun: true })).rejects.toMatchObject({ code: 'rule_needs_approval' });
    await setStatus('AJ-CABLE', 'archived');
  });

  it('pide un dato extra (segundo escaneo) y valida que coincida', async () => {
    await run(env, env.admin, 'rule.create', {
      code: 'DOBLE-ESC', name: 'Doble escaneo de cable', hook: 'adjust.validate', onError: 'block',
      definition: { when: { field: 'item.sku', op: 'eq', value: 'CABLE' },
        then: [{ action: 'require_field', field: 'data.segundo_escaneo', label: 'Segundo escaneo', mustMatch: 'item.codes' }] },
    });
    await setStatus('DOBLE-ESC', 'active');
    const input = { warehouseCode: W, locationCode: 'B-01-02-01', sku: 'CABLE', delta: 1, category: 'found', reasonCode: 'HALLAZGO' };
    await expect(env.services.bus.execute(env.admin, 'inventory.adjust', input)).rejects.toMatchObject({
      code: 'rule_needs_data', details: { fields: [{ field: 'data.segundo_escaneo', label: 'Segundo escaneo' }] },
    });
    await expect(env.services.bus.execute(env.admin, 'inventory.adjust', input, { ruleData: { segundo_escaneo: 'OTRO' } })).rejects.toThrow(/no coincide/);
    // El código de barras también vale como segundo escaneo.
    const ok = await env.services.bus.execute(env.admin, 'inventory.adjust', input, { ruleData: { segundo_escaneo: '7501234567890' } });
    expect(ok.status).toBe('done');
    const [ev] = await env.sql`SELECT outcome, detail FROM wms.custom_rule_event WHERE rule_code = 'DOBLE-ESC' ORDER BY id DESC LIMIT 1`;
    expect(ev).toMatchObject({ outcome: 'data_ok', detail: { value: '7501234567890' } });
    await setStatus('DOBLE-ESC', 'archived');
  });

  it('al recibir refrigerado exige la temperatura (plantilla)', async () => {
    await run(env, env.admin, 'item.create', { sku: 'YOGUR', description: 'Yogur 1 kg', temperatureClass: 'refrigerated' });
    await run(env, env.admin, 'rule.create_from_template', { template: 'temperatura_al_recibir', code: 'TEMP-REC' });
    await setStatus('TEMP-REC', 'active');
    const rec = await run(env, env.admin, 'receipt.open', { warehouseCode: W, dockLocationCode: 'REC-01' });
    await expect(run(env, env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'YOGUR', qty: 10 })).rejects.toThrow(/Falta capturar: Temperatura/);
    await run(env, env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'YOGUR', qty: 10, temperatureC: 4 });
    // Un artículo de ambiente no la necesita.
    await run(env, env.admin, 'receipt.receive_line', { receiptId: rec.receiptId, sku: 'CABLE', qty: 1 });
    await setStatus('TEMP-REC', 'paused');
  });
});

describe('prioridad y conflictos', () => {
  it('la de menor número va primero; "permitir" detiene las siguientes; gana lo más severo', async () => {
    const base = { hook: 'location.validate', scope: { kind: 'warehouse', code: W } };
    await run(env, env.admin, 'rule.create', { ...base, code: 'MOTOR-ADV', name: 'Aviso motor', priority: 30,
      definition: { when: { field: 'item.sku', op: 'eq', value: 'MOTOR-30' }, then: [{ action: 'warn', message: 'Motor pesado, usa montacargas.' }] } });
    await run(env, env.admin, 'rule.create', { ...base, code: 'MOTOR-NO', name: 'Motor no en B', priority: 20,
      definition: { when: { all: [{ field: 'item.sku', op: 'eq', value: 'MOTOR-30' }, { field: 'location.aisle', op: 'eq', value: 'B' }] },
        then: [{ action: 'block', message: 'El motor no va al pasillo B.' }] } });
    await run(env, env.admin, 'rule.create', { ...base, code: 'MOTOR-EXC', name: 'Excepción B-02-02-02', priority: 10,
      definition: { when: { field: 'location.code', op: 'eq', value: 'B-02-02-02' }, then: [{ action: 'allow' }] } });
    for (const c of ['MOTOR-ADV', 'MOTOR-NO', 'MOTOR-EXC']) await setStatus(c, 'active');
    const ok = await move('MOTOR-30', 'REC-01', 'A-02-01-02', 1);
    expect(ok.ruleWarnings).toEqual(['Motor pesado, usa montacargas. (regla MOTOR-ADV)']);
    await expect(move('MOTOR-30', 'REC-01', 'B-01-01-02', 1)).rejects.toThrow(/no va al pasillo B/);
    // La excepción (prioridad 10) permite y ya no se revisan las demás.
    const exc = await move('MOTOR-30', 'REC-01', 'B-02-02-02', 1);
    expect(exc.ruleWarnings).toBeUndefined();
    for (const c of ['MOTOR-ADV', 'MOTOR-NO', 'MOTOR-EXC']) await setStatus(c, 'archived');
  });

  it('el interruptor general apaga todas las reglas', async () => {
    await run(env, env.admin, 'rule.create', { code: 'TODO-NO', name: 'Bloquea todo', hook: 'location.validate',
      definition: { when: { field: 'item.sku', op: 'eq', value: 'ARROZ-1KG' }, then: [{ action: 'block', message: 'Nada de arroz.' }] } });
    await setStatus('TODO-NO', 'active');
    await expect(move('ARROZ-1KG', 'REC-01', 'A-01-01-02', 1)).rejects.toThrow(/Nada de arroz/);
    await run(env, env.admin, 'setting.set', { key: 'rules.enabled', scopeKind: 'org', value: false });
    await move('ARROZ-1KG', 'REC-01', 'A-01-01-02', 1);
    await run(env, env.admin, 'setting.set', { key: 'rules.enabled', scopeKind: 'org', value: true });
    await setStatus('TODO-NO', 'archived');
  });
});

describe('acomodo y asignación', () => {
  it('lo pesado se sugiere abajo y nunca en niveles prohibidos; se evita lo que una regla bloquearía', async () => {
    const sug = () => query(env, env.admin, 'view.putaway_suggestion', { warehouseCode: W, sku: 'MOTOR-30', qty: 1 });
    await run(env, env.admin, 'setting.set', { key: 'inbound.putaway_strategy', scopeKind: 'item', scopeCode: 'MOTOR-30', value: ['empty_location'] }).catch(async () => {
      // Si el ajuste por artículo no acepta scopeCode, se usa a nivel organización.
      await run(env, env.admin, 'setting.set', { key: 'inbound.putaway_strategy', scopeKind: 'org', value: ['empty_location'] });
    });
    const before = await sug();
    await run(env, env.admin, 'rule.create_from_template', { template: 'pesado_niveles_bajos', code: 'PESADO', params: { weightKg: 20, lowLevels: ['1'], highLevels: ['2'] } });
    await setStatus('PESADO', 'active');
    const after = await sug();
    const code = (after.suggestion ?? after).locationCode as string;
    expect(code).toMatch(/^[AB]-\d\d-01-\d\d$/); // nivel 01
    // Una regla de movimiento que bloquea esa ubicación hace que se sugiera otra.
    await run(env, env.admin, 'rule.create', { code: 'NO-ESA', name: 'No esa', hook: 'location.validate',
      definition: { when: { field: 'location.code', op: 'eq', value: code }, then: [{ action: 'block', message: 'Ubicación en reparación.' }] } });
    await setStatus('NO-ESA', 'active');
    // Ya no queda otra vacía de nivel 01: no sugiere nada antes que romper la regla de niveles.
    expect(await sug()).toBeNull();
    await run(env, env.admin, 'location.create', { warehouseCode: W, zoneCode: 'STO', code: 'C-01-01-01', aisle: 'C', bay: '01', level: '01', position: '01' });
    const third = await sug();
    expect(third.locationCode).toBe('C-01-01-01');
    expect((third.suggestion ?? third).locationCode).not.toBe(code);
    expect(before).toBeTruthy();
    for (const c of ['PESADO', 'NO-ESA']) await setStatus(c, 'archived');
  });

  it('cliente con FEFO y 60 días mínimos; los demás siguen con FIFO; la simulación compara sin escribir', async () => {
    // Lotes: el más viejo (recibido primero) caduca en 200 días; luego uno en 30 y otro en 90.
    await adj('A-02-01-01', 'LECHE', 10, { lotCode: 'L-200', expiryDate: days(200) });
    await adj('A-02-02-01', 'LECHE', 10, { lotCode: 'L-030', expiryDate: days(30) });
    await adj('A-02-02-02', 'LECHE', 10, { lotCode: 'L-090', expiryDate: days(90) });
    await run(env, env.admin, 'setting.set', { key: 'outbound.allocation_strategy', scopeKind: 'org', value: 'FIFO' });
    await run(env, env.admin, 'setting.set', { key: 'outbound.allow_pick_from_storage', scopeKind: 'org', value: true });
    await run(env, env.admin, 'rule.create_from_template', { template: 'cliente_fefo_dias', code: 'CADENA-FEFO', params: { customerCode: 'CADENA', minDays: 60 } });
    const oc = await run(env, env.admin, 'order.create', { warehouseCode: W, orderNumber: 'PED-CAD', customerCode: 'CADENA', lines: [{ sku: 'LECHE', qty: 5 }] });
    const ot = await run(env, env.admin, 'order.create', { warehouseCode: W, orderNumber: 'PED-TIE', customerCode: 'TIENDITA', lines: [{ sku: 'LECHE', qty: 5 }] });

    // Simulación contra pedidos abiertos (borrador): dice qué cambiaría y no escribe nada.
    const [allocBefore] = await env.sql`SELECT count(*)::int AS n FROM wms.allocation`;
    const sim = await run(env, env.admin, 'rule.simulate', { code: 'CADENA-FEFO', sample: { source: 'open_orders', limit: 50 } });
    expect(sim.sample.evaluated).toBeGreaterThanOrEqual(2);
    const cad = sim.sample.rows.find((r: { ref: string }) => r.ref === 'pedido PED-CAD');
    expect(cad.before).toMatch(/L-200/);
    expect(cad.after).toMatch(/L-090/);
    expect(sim.sample.rows.find((r: { ref: string }) => r.ref === 'pedido PED-TIE')).toBeUndefined();
    const [allocAfter] = await env.sql`SELECT count(*)::int AS n FROM wms.allocation`;
    expect(allocAfter!.n).toBe(allocBefore!.n);
    const [st] = await env.sql`SELECT status FROM wms.outbound_order WHERE id = ${oc.id}`;
    expect(st!.status).toBe('open');

    await setStatus('CADENA-FEFO', 'active');
    await run(env, env.admin, 'order.allocate', { orderId: oc.id });
    await run(env, env.admin, 'order.allocate', { orderId: ot.id });
    const lots = async (orderId: string) => (await env.sql`
      SELECT lot.lot_code FROM wms.allocation a JOIN wms.order_line ol ON ol.id = a.order_line_id JOIN wms.lot lot ON lot.id = a.lot_id
      WHERE ol.order_id = ${orderId}`).map((r) => r.lot_code);
    expect(await lots(oc.id)).toEqual(['L-090']); // FEFO pero sin el de 30 días
    expect(await lots(ot.id)).toEqual(['L-200']); // FIFO normal
    await setStatus('CADENA-FEFO', 'paused');
  });
});

describe('asignación de tareas', () => {
  it('cambia la prioridad y reserva para un rol; task.next y task.claim lo respetan', async () => {
    await run(env, env.admin, 'rule.create', { code: 'TAREA-CABLE', name: 'Cable lo trabaja supervisión', hook: 'task.assign',
      definition: { when: { field: 'item.sku', op: 'eq', value: 'CABLE' }, then: [{ action: 'set_priority', value: 3 }, { action: 'assign_role', value: 'supervisor' }] } });
    await setStatus('TAREA-CABLE', 'active');
    const task = await run(env, env.admin, 'inventory.consolidation_task', { warehouseCode: W, sku: 'CABLE', fromLocationCode: 'REC-01', toLocationCode: 'A-01-01-02', qty: 1 })
      .catch(() => null);
    let taskId: string;
    if (task?.taskId) taskId = task.taskId;
    else {
      const ord = await run(env, env.admin, 'order.create', { warehouseCode: W, orderNumber: 'PED-TAREA', lines: [{ sku: 'CABLE', qty: 1 }] });
      const wave = await run(env, env.admin, 'wave.plan', { warehouseCode: W, stagingLocationCode: 'PACK-01', orderNumbers: ['PED-TAREA'] });
      await run(env, env.admin, 'wave.release', { waveId: wave.waveId });
      const [t] = await env.sql`SELECT t.id FROM wms.task t WHERE t.group_id = ${wave.waveId}`;
      taskId = t!.id;
      void ord;
    }
    const [t] = await env.sql`SELECT priority, payload FROM wms.task WHERE id = ${taskId}`;
    expect(t!.priority).toBe(3);
    expect(t!.payload).toMatchObject({ requiredRole: 'supervisor', ruleAssigned: ['TAREA-CABLE'] });
    const op = await makeUser(env, 'operador1', ['operator']);
    const next = await run(env, op, 'task.next', { warehouseCode: W });
    expect(next.task?.id).not.toBe(taskId);
    if (next.task) await run(env, op, 'task.release', { taskId: next.task.id });
    await expect(run(env, op, 'task.claim', { taskId })).rejects.toThrow(/reservada para el rol supervisor/);
    const sup = await makeUser(env, 'super1', ['supervisor']);
    await run(env, sup, 'task.claim', { taskId });
    // Simulación de tareas: muestra el cambio de prioridad sin aplicarlo.
    const sim = await run(env, env.admin, 'rule.simulate', { code: 'TAREA-CABLE', case: { 'item.sku': 'CABLE' } });
    expect(sim.case).toMatchObject({ outcome: 'applies', actions: [{ action: 'set_priority', value: 3 }, { action: 'assign_role', value: 'supervisor' }] });
    await setStatus('TAREA-CABLE', 'archived');
  });
});

describe('simulación antes de activar', () => {
  it('un caso escrito a mano y los últimos movimientos, sin escribir nada', async () => {
    const def = { when: { all: [{ field: 'item.classes', op: 'contains', value: 'QUIM' }, { field: 'location.below.classes', op: 'intersects', value: ['ALIM'] }] },
      then: [{ action: 'block', message: 'Químico sobre alimento en {location.code}' }] };
    const caso = await run(env, env.admin, 'rule.simulate', { hook: 'location.validate', definition: def,
      case: { 'item.classes': ['QUIM'], 'location.below.classes': ['ALIM-SEC', 'ALIM'], 'location.code': 'X-1' } });
    expect(caso.case).toMatchObject({ outcome: 'block', message: 'Químico sobre alimento en X-1' });
    const caso2 = await run(env, env.admin, 'rule.simulate', { hook: 'location.validate', definition: def, case: { 'item.classes': ['ALIM'] } });
    expect(caso2.case.outcome).toBe('pass');

    const [events0] = await env.sql`SELECT count(*)::int AS n FROM wms.custom_rule_event`;
    const sim = await run(env, env.admin, 'rule.simulate', { hook: 'location.validate', sample: { source: 'movements', limit: 500 },
      definition: { when: { field: 'item.sku', op: 'eq', value: 'CLORO-1L' }, then: [{ action: 'block', message: 'Cloro' }] } });
    expect(sim.sample.evaluated).toBeGreaterThan(5);
    expect(sim.sample.affected).toBeGreaterThan(0);
    expect(sim.sample.byItem[0]).toMatchObject({ key: 'CLORO-1L' });
    expect(sim.sample.rows.every((r: { item: string }) => r.item === 'CLORO-1L')).toBe(true);
    const [events1] = await env.sql`SELECT count(*)::int AS n FROM wms.custom_rule_event`;
    expect(events1!.n).toBe(events0!.n);
    // Muestra de comandos de un proceso (ajustes).
    const simCmd = await run(env, env.admin, 'rule.simulate', { hook: 'adjust.validate', sample: { limit: 100 },
      definition: { when: { field: 'qty', op: 'gt', value: 50 }, then: [{ action: 'require_approval', message: 'grande' }] } });
    expect(simCmd.sample.affected).toBeGreaterThan(0); // los ajustes iniciales de 100
    // Muestra de recepciones para acomodo.
    const simPut = await run(env, env.admin, 'rule.simulate', { hook: 'putaway.suggest', sample: { source: 'receipts', limit: 20 },
      definition: { then: [{ action: 'exclude_locations', where: { aisles: ['A'] } }] } });
    expect(simPut.sample.evaluated).toBeGreaterThan(0);
  });
});

describe('seguridad del motor', () => {
  it('una regla de código que falla: con ignore se registra y el trabajo sigue; con block se detiene con mensaje claro', async () => {
    registerCodeRule({ code: 'test.falla', name: 'Falla', hook: 'location.validate', onError: 'ignore',
      evaluate() { throw new Error('división entre cero'); } });
    await move('ARROZ-1KG', 'REC-01', 'A-01-01-02', 1);
    const [ev] = await env.sql`SELECT outcome, message FROM wms.custom_rule_event WHERE rule_code = 'test.falla' ORDER BY id DESC LIMIT 1`;
    expect(ev).toMatchObject({ outcome: 'error', message: expect.stringMatching(/división entre cero/) });
    unregisterCodeRule('test.falla');
    registerCodeRule({ code: 'test.falla2', name: 'Falla', hook: 'location.validate', onError: 'block',
      evaluate() { throw new Error('dato raro'); } });
    await expect(move('ARROZ-1KG', 'REC-01', 'A-01-01-02', 1)).rejects.toThrow(/test.falla2 no se pudo evaluar.*dato raro.*Por seguridad/);
    unregisterCodeRule('test.falla2');
  });

  it('respeta el tiempo máximo de evaluación', async () => {
    await run(env, env.admin, 'setting.set', { key: 'rules.eval_budget_ms', scopeKind: 'org', value: 20 });
    registerCodeRule({ code: 'test.lenta', name: 'Lenta', hook: 'location.validate', onError: 'block',
      async evaluate() { await new Promise((r) => setTimeout(r, 60)); return [{ action: 'warn', message: 'tarde' }]; } });
    await expect(move('ARROZ-1KG', 'REC-01', 'A-01-01-02', 1)).rejects.toThrow(/tardaron más del tiempo permitido/);
    unregisterCodeRule('test.lenta');
    await run(env, env.admin, 'setting.set', { key: 'rules.eval_budget_ms', scopeKind: 'org', value: 300 });
  });

  it('lo que devuelve una regla de código pasa por el catálogo de acciones', async () => {
    registerCodeRule({ code: 'test.basura', name: 'Basura', hook: 'location.validate', onError: 'ignore',
      evaluate: () => [{ action: 'borrar_todo' } as never] });
    const res = await move('ARROZ-1KG', 'REC-01', 'A-01-01-02', 1);
    expect(res.movementId ?? res).toBeTruthy();
    const [ev] = await env.sql`SELECT outcome FROM wms.custom_rule_event WHERE rule_code = 'test.basura' ORDER BY id DESC LIMIT 1`;
    expect(ev!.outcome).toBe('error');
    unregisterCodeRule('test.basura');
  });

  it('permisos, alcance y aislamiento por organización', async () => {
    const op = await makeUser(env, 'operador2', ['operator']);
    await expect(run(env, op, 'rule.create', { code: 'X1', name: 'x', hook: 'location.validate', definition: { then: [{ action: 'warn', message: 'x' }] } }))
      .rejects.toThrow(/permiso/);
    // Alguien limitado a un almacén no crea reglas de toda la organización.
    const local = await makeUser(env, 'jefe_local', ['admin'], { warehouseCodes: [W], allWarehouses: false });
    await expect(run(env, local, 'rule.create', { code: 'X2', name: 'x', hook: 'location.validate', definition: { then: [{ action: 'warn', message: 'x' }] } }))
      .rejects.toThrow(/toda la organización/);
    await run(env, local, 'rule.create', { code: 'X3', name: 'x', hook: 'location.validate', scope: { kind: 'warehouse', code: W }, definition: { then: [{ action: 'warn', message: 'x' }] } });
    // Y solo simula contra datos de su almacén.
    await expect(run(env, local, 'rule.simulate', { code: 'X3', sample: { limit: 10 } })).rejects.toThrow(/Indica el almacén/);
    expect((await run(env, local, 'rule.simulate', { code: 'X3', sample: { limit: 10, warehouseCode: W } })).sample.evaluated).toBeGreaterThan(0);
    // Otra organización no ve ni sufre las reglas de esta.
    const other = await otherOrg(env, 'OTRA');
    const list = await query(env, other, 'view.rules', {});
    expect(list.filter((r: { source: string }) => r.source === 'json')).toEqual([]);
    await expect(run(env, other, 'rule.set_status', { code: 'X3', status: 'active' })).rejects.toThrow(/No encontré la regla/);
  });

  it('una regla con alcance de almacén no toca otro almacén', async () => {
    await basicWarehouse(env, 'WH2');
    await run(env, env.admin, 'rule.create', { code: 'SOLO-WH2', name: 'Arroz no en WH2', hook: 'location.validate', scope: { kind: 'warehouse', code: 'WH2' },
      definition: { when: { all: [{ field: 'item.sku', op: 'eq', value: 'ARROZ-1KG' }, { field: 'location.role', op: 'eq', value: 'storage' }] },
        then: [{ action: 'block', message: 'Arroz no aquí' }] } });
    await setStatus('SOLO-WH2', 'active');
    await move('ARROZ-1KG', 'REC-01', 'A-01-01-02', 1); // WH1: sin efecto
    await run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH2', locationCode: 'REC-01', sku: 'ARROZ-1KG', delta: 5, category: 'found', reasonCode: 'INICIAL' });
    await expect(run(env, env.admin, 'inventory.move', { warehouseCode: 'WH2', sku: 'ARROZ-1KG', fromLocationCode: 'REC-01', toLocationCode: 'A-01-01-01', qty: 1 }))
      .rejects.toThrow(/Arroz no aquí/);
    await setStatus('SOLO-WH2', 'archived');
  });
});

describe('regla en código (capa local)', () => {
  it('ejemplo: máximo 2 artículos distintos por ubicación de surtido', async () => {
    reglaMaxSkusEnSurtido(env.services.registry, () => env.services);
    await run(env, env.admin, 'location.create', { warehouseCode: W, zoneCode: 'STO', code: 'PICK-01', role: 'pick' });
    await move('ARROZ-1KG', 'REC-01', 'PICK-01', 1);
    await move('CABLE', 'REC-01', 'PICK-01', 1);
    await move('ARROZ-1KG', 'REC-01', 'PICK-01', 1); // el mismo SKU sí
    await expect(move('MOTOR-30', 'REC-01', 'PICK-01', 1)).rejects.toThrow(/ya tiene 2 artículos distintos.*regla local.max_skus_surtido/);
    const list = await query(env, env.admin, 'view.rules', {});
    expect(list.some((r: { code: string; source: string }) => r.code === CODIGO_REGLA_SKUS && r.source === 'code')).toBe(true);
    unregisterCodeRule(CODIGO_REGLA_SKUS);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });

  it('el catálogo describe puntos, campos, acciones y plantillas para el editor', async () => {
    const cat = await query(env, env.admin, 'view.rule_catalog', {});
    expect(cat.hooks.map((h: { name: string }) => h.name)).toContain('allocation.order');
    expect(cat.fields.find((f: { key: string }) => f.key === 'lot.days_left').ops).toContain('lt');
    expect(cat.templates.length).toBeGreaterThanOrEqual(10);
  });
});

describe('datos extra por la API', () => {
  it('la API responde qué dato falta y acepta ruleData limpio', async () => {
    expect(sanitizeRuleData({ segundo_escaneo: 'x'.repeat(500), 'mal nombre': 1, obj: { a: 1 }, n: 5 })).toEqual({ segundo_escaneo: 'x'.repeat(200), n: 5 });
    expect(sanitizeRuleData('nada')).toBeUndefined();
    await run(env, env.admin, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: [] });
    await run(env, env.admin, 'rule.create', {
      code: 'API-DATO', name: 'Dato por API', hook: 'adjust.validate',
      definition: { when: { field: 'item.sku', op: 'eq', value: 'MOTOR-30' }, then: [{ action: 'require_field', field: 'data.revisado_por', label: 'Quién revisó el motor' }] },
    });
    await setStatus('API-DATO', 'active');
    const app = createApp(env.services);
    const login = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin-password-123' }) });
    const { token } = (await login.json()) as { token: string };
    const call = (ruleData?: unknown) => app.request('/api/commands/inventory.adjust', {
      method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ input: { warehouseCode: W, locationCode: 'REC-01', sku: 'MOTOR-30', delta: 1, category: 'found', reasonCode: 'HALLAZGO' }, ruleData }),
    });
    const r1 = await call();
    expect(r1.status).toBe(422);
    const b1 = (await r1.json()) as { error: { code: string; details: { fields: { field: string }[] } } };
    expect(b1.error).toMatchObject({ code: 'rule_needs_data', details: { fields: [{ field: 'data.revisado_por' }] } });
    const r2 = await call({ revisado_por: 'Ana' });
    expect(r2.status).toBe(200);
    await setStatus('API-DATO', 'archived');
  });
});

describe('surtir, empacar y embarcar', () => {
  it('doble escaneo al surtir, dato al cerrar caja y bloqueo al embarcar por cliente', async () => {
    const a = env.admin;
    await run(env, a, 'setting.set', { key: 'outbound.allow_pick_from_storage', scopeKind: 'org', value: true });
    await adj('A-01-02-02', 'CABLE', 10);
    await run(env, a, 'rule.create', { code: 'SURT-DOBLE', name: 'Doble escaneo de cable al surtir', hook: 'pick.validate',
      definition: { when: { field: 'item.sku', op: 'eq', value: 'CABLE' },
        then: [{ action: 'require_field', field: 'data.segundo_escaneo', label: 'Segundo escaneo', mustMatch: 'item.codes' }] } });
    await run(env, a, 'rule.create', { code: 'CAJA-TARJETA', name: 'Tarjeta de regalo para la tiendita', hook: 'pack.validate',
      definition: { when: { all: [{ field: 'command.name', op: 'eq', value: 'pack.close' }, { field: 'order.customer', op: 'eq', value: 'TIENDITA' }] },
        then: [{ action: 'require_field', field: 'data.tarjeta_regalo', label: 'Folio de la tarjeta de regalo' }] } });
    await run(env, a, 'rule.create', { code: 'EMB-TIENDITA', name: 'La tiendita no embarca hoy', hook: 'ship.validate',
      definition: { when: { field: 'order.customer', op: 'eq', value: 'TIENDITA' }, then: [{ action: 'block', message: 'El pedido {order.number} espera la ruta del jueves.' }] } });
    for (const c of ['SURT-DOBLE', 'CAJA-TARJETA', 'EMB-TIENDITA']) await setStatus(c, 'active');

    const order = await run(env, a, 'order.create', { warehouseCode: W, orderNumber: 'PED-PROC', customerCode: 'TIENDITA', lines: [{ sku: 'CABLE', qty: 2 }] });
    const wave = await run(env, a, 'wave.plan', { warehouseCode: W, stagingLocationCode: 'PACK-01', orderNumbers: ['PED-PROC'] });
    await run(env, a, 'wave.release', { waveId: wave.waveId });
    const tasks = await env.sql`SELECT t.id, l.code AS loc, t.qty::float AS qty FROM wms.task t JOIN wms.location l ON l.id = t.from_location_id WHERE t.group_id = ${wave.waveId}`;
    for (const t of tasks) {
      const input = { taskId: t.id, locationCode: t.loc, sku: 'CABLE', qty: t.qty };
      await expect(env.services.bus.execute(a, 'pick.confirm', input)).rejects.toMatchObject({ code: 'rule_needs_data' });
      await expect(env.services.bus.execute(a, 'pick.confirm', input, { ruleData: { segundo_escaneo: 'LECHE' } })).rejects.toThrow(/no coincide/);
      expect((await env.services.bus.execute(a, 'pick.confirm', input, { ruleData: { segundo_escaneo: 'cable' } })).status).toBe('done');
    }
    const box = await run(env, a, 'pack.open', { orderId: order.id });
    await run(env, a, 'pack.add', { containerId: box.containerId, sku: 'CABLE', qty: 2 });
    await expect(env.services.bus.execute(a, 'pack.close', { containerId: box.containerId })).rejects.toThrow(/Folio de la tarjeta de regalo/);
    expect((await env.services.bus.execute(a, 'pack.close', { containerId: box.containerId }, { ruleData: { tarjeta_regalo: 'TR-0001' } })).status).toBe('done');
    await expect(run(env, a, 'shipment.ship', { orderIds: [order.id] })).rejects.toThrow(/PED-PROC espera la ruta del jueves.*regla EMB-TIENDITA/);
    await setStatus('EMB-TIENDITA', 'paused');
    await run(env, a, 'shipment.ship', { orderIds: [order.id] });
    for (const c of ['SURT-DOBLE', 'CAJA-TARJETA']) await setStatus(c, 'archived');
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });
});
