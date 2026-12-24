// Administración sin programar: campos personalizados, reportes armables,
// roles editables, ajustes artículo-almacén y la parte de servidor de la
// operación sin red (idempotencia y conflictos al sincronizar).
//
// Los ejemplos usan productos reales de un almacén mixto (tienda de
// conveniencia + farmacia + refacciones): leche ultrapasteurizada en caja de
// 12 x 1 L, paracetamol 500 mg en caja de 20 tabletas, balatas delanteras.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/http/app.js';
import { getCustomValues } from '../src/core/custom-fields.js';
import { resolveSetting } from '../src/core/config.js';
import { readXlsx } from '../src/integrations/xlsx.js';
import { customTemplateColumns, rowsToInputs } from '../src/modules/imports.js';
import { toJsonSchema } from '../src/core/registry.js';
import { loadUserActor } from '../src/security/actors.js';
import type { JsonSchema } from '../src/integrations/schema-types.js';
import type { Actor } from '../src/core/types.js';
import { basicWarehouse, createTestEnv, ledgerMatchesBalances, makeUser, query, run, type TestEnv } from './helpers.js';

let env: TestEnv;
let ownerB: Actor; // usuario limitado al dueño FARMA (inquilino de la plaza)
const adj = (loc: string, sku: string, delta: number, extra = {}) =>
  run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: loc, sku, delta, category: 'found', reasonCode: 'INICIAL', ...extra });

beforeAll(async () => {
  env = await createTestEnv();
  await basicWarehouse(env, 'WH1');
  await basicWarehouse(env, 'WH2');
  await run(env, env.admin, 'owner.create', { code: 'FARMA', name: 'Farmacia de la plaza' });
  await run(env, env.admin, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: [] });
  const u = await run<{ id: string }>(env, env.admin, 'user.create', {
    username: 'farmacia', displayName: 'Encargada farmacia', password: 'password-1234', roles: ['supervisor'],
    allWarehouses: true, ownerCodes: ['FARMA'], allOwners: false, mustChangePassword: false,
  });
  ownerB = (await loadUserActor(env.sql, u.id))!;
});
afterAll(async () => env?.close());

describe('campos personalizados', () => {
  it('define campos de cada tipo y exige los obligatorios al dar de alta', async () => {
    await run(env, env.admin, 'custom_field.define', { entity: 'item', code: 'registro_sanitario', label: 'Registro sanitario', dataType: 'text', required: true, maxLength: 30 });
    await run(env, env.admin, 'custom_field.define', { entity: 'item', code: 'temporada', label: 'Temporada', dataType: 'list', options: ['Todo el año', 'Navidad', 'Regreso a clases'] });
    await run(env, env.admin, 'custom_field.define', { entity: 'item', code: 'temp_max_c', label: 'Temperatura máxima °C', dataType: 'number', minValue: -30, maxValue: 60 });
    await run(env, env.admin, 'custom_field.define', { entity: 'item', code: 'alta_cofepris', label: 'Fecha de alta', dataType: 'date' });
    await run(env, env.admin, 'custom_field.define', { entity: 'item', code: 'controlado_receta', label: 'Requiere receta', dataType: 'boolean' });

    // Sin el obligatorio: no se crea nada.
    await expect(run(env, env.admin, 'item.create', { sku: 'PARA-500', description: 'Paracetamol 500 mg caja 20 tabletas' }))
      .rejects.toThrow(/Falta el campo obligatorio "Registro sanitario"/);
    const [none] = await env.sql`SELECT count(*)::int AS n FROM wms.item WHERE sku = 'PARA-500'`;
    expect(none!.n).toBe(0);

    await run(env, env.admin, 'item.create', {
      sku: 'PARA-500', description: 'Paracetamol 500 mg caja 20 tabletas', ownerCode: 'FARMA', lotControlled: true, expiryControlled: true,
      uoms: [{ uom: 'CJA', factor: 20, level: 'case' }],
      customFields: { registro_sanitario: '123M2009 SSA', temporada: 'todo el año', temp_max_c: '25', alta_cofepris: '2009-05-14', controlado_receta: 'no' },
    });
    const [it] = await env.sql<{ id: string }[]>`SELECT id FROM wms.item WHERE sku = 'PARA-500'`;
    const values = await getCustomValues(env.sql, env.orgId, 'item', it!.id);
    // La lista guarda el valor como está definido; número, fecha y sí/no con su tipo.
    expect(values).toEqual({ registro_sanitario: '123M2009 SSA', temporada: 'Todo el año', temp_max_c: 25, alta_cofepris: '2009-05-14', controlado_receta: false });
  });

  it('rechaza valores fuera de la lista, del rango, fechas inválidas y códigos que no existen', async () => {
    const base = { description: 'Leche UHT entera 1 L', customFields: { registro_sanitario: 'N/A' } };
    await expect(run(env, env.admin, 'item.create', { ...base, sku: 'LECHE-1L', customFields: { ...base.customFields, temporada: 'Verano' } }))
      .rejects.toThrow(/no acepta "Verano". Valores permitidos: Todo el año, Navidad, Regreso a clases/);
    await expect(run(env, env.admin, 'item.create', { ...base, sku: 'LECHE-1L', customFields: { ...base.customFields, temp_max_c: 90 } }))
      .rejects.toThrow(/como máximo 60/);
    await expect(run(env, env.admin, 'item.create', { ...base, sku: 'LECHE-1L', customFields: { ...base.customFields, alta_cofepris: '2026-02-30' } }))
      .rejects.toThrow(/fecha AAAA-MM-DD/);
    await expect(run(env, env.admin, 'item.create', { ...base, sku: 'LECHE-1L', customFields: { ...base.customFields, temporda: 'Navidad' } }))
      .rejects.toThrow(/no existe el campo temporda/);
    await expect(run(env, env.admin, 'item.create', { ...base, sku: 'LECHE-1L', customFields: { ...base.customFields, controlado_receta: 'quizá' } }))
      .rejects.toThrow(/sí o no/);
    await run(env, env.admin, 'item.create', { ...base, sku: 'LECHE-1L', lotControlled: true, expiryControlled: true, uoms: [{ uom: 'CJA', factor: 12, level: 'case' }],
      customFields: { registro_sanitario: 'N/A', temporada: 'Todo el año', temp_max_c: 30 } });
  });

  it('en edición solo cambia lo que viene, permite quitar opcionales y no vaciar obligatorios', async () => {
    await run(env, env.admin, 'item.update', { sku: 'LECHE-1L', customFields: { temporada: 'Navidad', temp_max_c: '' } });
    const [it] = await env.sql<{ id: string }[]>`SELECT id FROM wms.item WHERE sku = 'LECHE-1L'`;
    expect(await getCustomValues(env.sql, env.orgId, 'item', it!.id)).toEqual({ registro_sanitario: 'N/A', temporada: 'Navidad' });
    await expect(run(env, env.admin, 'item.update', { sku: 'LECHE-1L', customFields: { registro_sanitario: '' } })).rejects.toThrow(/obligatorio/);
    // Queda en auditoría quién cambió qué.
    const [a] = await env.sql`SELECT after FROM wms.audit_log WHERE action = 'custom_field.values' AND entity_id = ${it!.id} ORDER BY id DESC LIMIT 1`;
    expect(a!.after).toEqual({ temporada: 'Navidad', temp_max_c: null });
  });

  it('ubicación, dueño, socio, pedido, líneas, ASN y recepción aceptan campos en su alta', async () => {
    await run(env, env.admin, 'custom_field.define', { entity: 'location', code: 'humedad', label: 'Zona húmeda o seca', dataType: 'list', options: ['seca', 'húmeda'] });
    await run(env, env.admin, 'location.update', { warehouseCode: 'WH1', code: 'A-01-01-01', customFields: { humedad: 'seca' } });
    await run(env, env.admin, 'custom_field.define', { entity: 'partner', code: 'rfc', label: 'RFC', dataType: 'text', maxLength: 13 });
    await run(env, env.admin, 'partner.create', { kind: 'customer', code: 'OXXO-123', name: 'Tienda 123', customFields: { rfc: 'XAXX010101000' } });
    await run(env, env.admin, 'custom_field.define', { entity: 'order', code: 'centro_costos', label: 'Centro de costos', dataType: 'text', required: true });
    await run(env, env.admin, 'custom_field.define', { entity: 'order_line', code: 'pedido_cliente_linea', label: 'Línea del cliente', dataType: 'number', required: true });
    await adj('A-01-01-01', 'LECHE-1L', 24, { lotCode: 'L2612', expiryDate: '2027-03-01' });
    await expect(run(env, env.admin, 'order.create', { warehouseCode: 'WH1', orderNumber: 'P-100', customFields: { centro_costos: 'CC-01' }, lines: [{ sku: 'LECHE-1L', qty: 12 }] }))
      .rejects.toThrow(/Línea del cliente/);
    const o = await run(env, env.admin, 'order.create', {
      warehouseCode: 'WH1', orderNumber: 'P-100', customerCode: 'OXXO-123', customFields: { centro_costos: 'CC-01' },
      lines: [{ sku: 'LECHE-1L', qty: 12, customFields: { pedido_cliente_linea: 10 } }],
    });
    const vals = await query(env, env.admin, 'view.custom_values', { entity: 'order_line', ref: { orderNumber: 'P-100', lineNo: 1 } });
    expect(vals.values).toEqual({ pedido_cliente_linea: 10 });
    expect((await getCustomValues(env.sql, env.orgId, 'order', o.id)).centro_costos).toBe('CC-01');
    await run(env, env.admin, 'custom_field.define', { entity: 'asn', code: 'sello', label: 'Número de sello', dataType: 'text' });
    await run(env, env.admin, 'asn.create', { warehouseCode: 'WH1', asnNumber: 'ASN-77', lines: [{ sku: 'LECHE-1L', qty: 24 }], customFields: { sello: 'SL-998877' } });
    await run(env, env.admin, 'custom_field.define', { entity: 'receipt', code: 'placas', label: 'Placas del camión', dataType: 'text' });
    const rec = await run(env, env.admin, 'receipt.open', { warehouseCode: 'WH1', dockLocationCode: 'REC-01', asnNumber: 'ASN-77', customFields: { placas: 'MX-12-345' } });
    expect((await getCustomValues(env.sql, env.orgId, 'receipt', rec.receiptId)).placas).toBe('MX-12-345');
  });

  it('captura valores sueltos de un LPN y respeta el alcance por dueño', async () => {
    await run(env, env.admin, 'custom_field.define', { entity: 'lpn', code: 'tipo_tarima', label: 'Tipo de tarima', dataType: 'list', options: ['Americana 1.20 x 1.00', 'Europea 1.20 x 0.80'] });
    const [w] = await env.sql<{ id: string }[]>`SELECT id FROM wms.warehouse WHERE code = 'WH1'`;
    await env.owner`INSERT INTO wms.lpn (org_id, warehouse_id, code) VALUES (${env.orgId}, ${w!.id}, 'LPN-0001')`;
    const out = await run(env, env.admin, 'custom_field.set_values', { entity: 'lpn', ref: { warehouseCode: 'WH1', code: 'LPN-0001' }, values: { tipo_tarima: 'americana 1.20 x 1.00' } });
    expect(out.saved).toEqual({ tipo_tarima: 'Americana 1.20 x 1.00' });
    // La encargada de la farmacia ve sus artículos, no los de otro dueño.
    const mine = await query(env, ownerB, 'view.custom_values', { entity: 'item', ref: { sku: 'PARA-500' } });
    expect(mine.values.registro_sanitario).toBe('123M2009 SSA');
    await expect(query(env, ownerB, 'view.custom_values', { entity: 'item', ref: { sku: 'LECHE-1L' } })).rejects.toThrow(/No encontré/);
    await expect(run(env, ownerB, 'custom_field.set_values', { entity: 'item', ref: { sku: 'LECHE-1L' }, values: { temporada: 'Navidad' } }))
      .rejects.toThrow(/fuera de tu alcance/);
  });

  it('no deja romper datos guardados: cambiar el tipo o quitar un valor en uso; archivar conserva valores', async () => {
    await expect(run(env, env.admin, 'custom_field.define', { entity: 'item', code: 'temporada', label: 'Temporada', dataType: 'text' }))
      .rejects.toThrow(/no se puede cambiar a text/);
    await expect(run(env, env.admin, 'custom_field.define', { entity: 'item', code: 'temporada', label: 'Temporada', dataType: 'list', options: ['Todo el año', 'Regreso a clases'] }))
      .rejects.toThrow(/Navidad/);
    await run(env, env.admin, 'custom_field.archive', { entity: 'item', code: 'temp_max_c', reason: 'Ya se maneja como clase de temperatura' });
    const list = await query(env, env.admin, 'view.custom_fields', { entity: 'item' });
    expect(list.fields.map((f: { code: string }) => f.code)).not.toContain('temp_max_c');
    // Un campo nuevo obligatorio solo se exige a lo nuevo: editar otra cosa no falla.
    const res = await run(env, env.admin, 'custom_field.define', { entity: 'item', code: 'pais_origen', label: 'País de origen', dataType: 'text', required: true });
    expect(res.note).toMatch(/lo que ya existe no se toca/);
    await run(env, env.admin, 'item.update', { sku: 'LECHE-1L', description: 'Leche UHT entera 1 L (caja 12)' });
    await run(env, env.admin, 'custom_field.archive', { entity: 'item', code: 'pais_origen', reason: 'Prueba' });
  });

  it('la plantilla de migración trae una columna por campo y la importación los valida', async () => {
    const schema = toJsonSchema(env.services.registry.getCommand('order.create')!.definition.input) as JsonSchema;
    const { loadFieldDefs } = await import('../src/core/custom-fields.js');
    const cols = await customTemplateColumns(schema, (e) => loadFieldDefs(env.sql, env.orgId, e as 'order'));
    expect(cols.map((c) => c.name).sort()).toEqual(['customFields.centro_costos', 'lines.customFields.pedido_cliente_linea']);
    const { inputs } = rowsToInputs(schema, [
      ['warehouseCode', 'orderNumber', 'customFields.centro_costos', 'lines.sku', 'lines.qty', 'lines.customFields.pedido_cliente_linea'],
      ['WH1', 'P-200', 'CC-02', 'LECHE-1L', '1', '10'],
      ['WH1', 'P-200', 'CC-02', 'LECHE-1L', '2', '20'],
    ]);
    expect(inputs).toHaveLength(1);
    expect(inputs[0]).toMatchObject({ customFields: { centro_costos: 'CC-02' }, lines: [{ customFields: { pedido_cliente_linea: '10' } }, { customFields: { pedido_cliente_linea: '20' } }] });
    await run(env, env.admin, 'order.create', inputs[0]);
    const line = await query(env, env.admin, 'view.custom_values', { entity: 'order_line', ref: { orderNumber: 'P-200', lineNo: 2 } });
    expect(line.values.pedido_cliente_linea).toBe(20); // texto del archivo convertido a número
    expect(() => rowsToInputs(schema, [['warehouseCode', 'customFields.no_existe'], ['WH1', 'x']])).not.toThrow(); // lo rechaza el comando
    expect(() => rowsToInputs(schema, [['warehouseCode', 'otroCampo.x'], ['WH1', 'x']])).toThrow(/Columnas que no conozco/);
  });
});

describe('reportes armables', () => {
  beforeAll(async () => {
    await adj('A-01-01-02', 'LECHE-1L', 36, { lotCode: 'L2701', expiryDate: '2027-06-01' });
    await run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'B-01-01-01', sku: 'PARA-500', ownerCode: 'FARMA', delta: 40, category: 'found', reasonCode: 'INICIAL', lotCode: 'PX1', expiryDate: '2028-01-31' });
  });

  it('arma un reporte de inventario con columnas, filtros, orden y campos personalizados', async () => {
    const out = await query(env, env.admin, 'report.run', { definition: {
      source: 'inventory', columns: ['location', 'sku', 'lot', 'expiry_date', 'qty', 'cf.item.temporada', 'cf.location.humedad'],
      filters: [{ column: 'warehouse', op: 'eq', value: 'WH1' }, { column: 'sku', op: 'starts', value: 'LECHE' }],
      sort: [{ column: 'expiry_date', dir: 'asc' }],
    } });
    expect(out.columns.map((c: { label: string }) => c.label)).toContain('Temporada (artículo)');
    expect(out.rows).toEqual([
      { location: 'A-01-01-01', sku: 'LECHE-1L', lot: 'L2612', expiry_date: expect.stringMatching(/^2027-03-01/), qty: 24, 'cf.item.temporada': 'Navidad', 'cf.location.humedad': 'seca' },
      { location: 'A-01-01-02', sku: 'LECHE-1L', lot: 'L2701', expiry_date: expect.stringMatching(/^2027-06-01/), qty: 36, 'cf.item.temporada': 'Navidad', 'cf.location.humedad': null },
    ]);
    // Filtrar por un campo personalizado y por rango de fechas.
    const f = await query(env, env.admin, 'report.run', { definition: {
      source: 'inventory', columns: ['sku', 'qty'],
      filters: [{ column: 'cf.item.registro_sanitario', op: 'eq', value: '123M2009 SSA' }, { column: 'expiry_date', op: 'between', value: '2028-01-01', value2: '2028-12-31' }],
    } });
    expect(f.rows).toEqual([{ sku: 'PARA-500', qty: 40 }]);
  });

  it('agrupa y totaliza, con "es uno de" y orden por total', async () => {
    const out = await query(env, env.admin, 'report.run', { definition: {
      source: 'inventory', groupBy: ['owner', 'sku'], aggregates: [{ column: 'qty', fn: 'sum' }, { column: 'location', fn: 'count' }],
      filters: [{ column: 'sku', op: 'in', value: ['LECHE-1L', 'PARA-500'] }], sort: [{ column: 'sum_qty', dir: 'desc' }],
    } });
    expect(out.rows).toEqual([
      { owner: 'DEMO', sku: 'LECHE-1L', sum_qty: 60, count_location: 2 },
      { owner: 'FARMA', sku: 'PARA-500', sum_qty: 40, count_location: 1 },
    ]);
    await expect(query(env, env.admin, 'report.run', { definition: { source: 'inventory', aggregates: [{ column: 'sku', fn: 'sum' }] } }))
      .rejects.toThrow(/columna numérica/);
  });

  it('solo acepta columnas y operadores de la lista permitida; los valores van como parámetros', async () => {
    await expect(query(env, env.admin, 'report.run', { definition: { source: 'inventory', columns: ['sku; DROP TABLE wms.item'] } }))
      .rejects.toThrow(/no existe en Inventario/);
    await expect(query(env, env.admin, 'report.run', { definition: { source: 'pg_catalog.pg_user', columns: ['usename'] } }))
      .rejects.toThrow(/No existe la fuente/);
    await expect(query(env, env.admin, 'report.run', { definition: { source: 'inventory', columns: ['sku'], filters: [{ column: 'sku', op: 'LIKE', value: 'x' }] } }))
      .rejects.toThrow(/Dato inválido/);
    // Un intento de inyección en el valor se busca tal cual (no trae nada) y la tabla sigue ahí.
    const inj = await query(env, env.admin, 'report.run', { definition: { source: 'inventory', columns: ['sku'], filters: [{ column: 'sku', op: 'eq', value: "x' OR '1'='1" }] } });
    expect(inj.rows).toEqual([]);
    const pct = await query(env, env.admin, 'report.run', { definition: { source: 'inventory', columns: ['sku'], filters: [{ column: 'sku', op: 'contains', value: '%' }] } });
    expect(pct.rows).toEqual([]); // el % se busca literal
    const [n] = await env.sql`SELECT count(*)::int AS n FROM wms.item`;
    expect(n!.n).toBeGreaterThan(0);
  });

  it('respeta el alcance por dueño y por almacén, y el tope de filas', async () => {
    // La encargada de la farmacia (limitada a su dueño) arma el mismo reporte y solo ve lo suyo.
    const farm = await query(env, ownerB, 'report.run', { definition: { source: 'inventory', columns: ['owner', 'sku', 'qty'] } });
    expect(farm.rows.length).toBeGreaterThan(0);
    expect(farm.rows.every((r: { owner: string }) => r.owner === 'FARMA')).toBe(true);
    const wh2Only = await makeUser(env, 'sup_wh2', ['supervisor'], { warehouseCodes: ['WH2'] });
    const none = await query(env, wh2Only, 'report.run', { definition: { source: 'inventory', columns: ['warehouse', 'sku'] } });
    expect(none.rows).toEqual([]);
    await run(env, env.admin, 'setting.set', { key: 'report.max_rows', scopeKind: 'org', value: 100 });
    const many = await query(env, env.admin, 'report.run', { definition: { source: 'movements', columns: ['id', 'sku', 'qty'] }, limit: 1 });
    expect(many.rows).toHaveLength(1);
    expect(many.truncated).toBe(true);
  });

  it('guarda, comparte con un rol, protege contra cambios ajenos y archiva', async () => {
    const def = { source: 'order_lines', columns: ['order_number', 'line_no', 'sku', 'qty', 'cf.order_line.pedido_cliente_linea', 'cf.order.centro_costos'], filters: [{ column: 'order_number', op: 'in', value: 'P-100|P-200' }], sort: [{ column: 'order_number', dir: 'asc' }] };
    await expect(run(env, env.admin, 'report.save', { name: 'Malo', definition: { ...def, columns: ['nada'] } })).rejects.toThrow(/no existe/);
    await expect(run(env, env.admin, 'report.save', { name: 'Pedidos con centro de costos', definition: def, sharedRoles: ['no-existe'] })).rejects.toThrow(/No encontré los roles no-existe/);
    const saved = await run(env, env.admin, 'report.save', { name: 'Pedidos con centro de costos', definition: def, sharedRoles: ['supervisor'] });
    await expect(run(env, env.admin, 'report.save', { name: 'pedidos con centro de costos', definition: def })).rejects.toThrow(/Ya existe/);
    const sup = await makeUser(env, 'sup1', ['supervisor']);
    const aud = await makeUser(env, 'auditora', ['auditor']);
    const op = await makeUser(env, 'op1', ['operator']);
    const res = await query(env, sup, 'report.run', { reportId: saved.id });
    expect(res.name).toBe('Pedidos con centro de costos');
    expect(res.rows[0]).toMatchObject({ order_number: 'P-100', 'cf.order.centro_costos': 'CC-01', 'cf.order_line.pedido_cliente_linea': 10 });
    expect((await query(env, sup, 'view.reports')).map((x: { name: string }) => x.name)).toContain('Pedidos con centro de costos');
    // La auditora no tiene ese rol: no lo ve ni lo corre.
    await expect(query(env, aud, 'report.run', { reportId: saved.id })).rejects.toThrow(/no está compartido/);
    expect((await query(env, aud, 'view.reports')).length).toBe(0);
    await expect(query(env, op, 'report.run', { reportId: saved.id })).rejects.toThrow(/report.run/);
    // Otro supervisor no lo cambia; lo puede guardar como suyo.
    await expect(run(env, sup, 'report.save', { id: saved.id, name: 'Cambio', definition: def })).rejects.toThrow(/Solo quien creó/);
    await run(env, sup, 'report.save', { name: 'Mi versión', definition: def });
    await expect(run(env, sup, 'report.archive', { id: saved.id, reason: 'no sirve' })).rejects.toThrow(/Solo quien creó/);
    await run(env, env.admin, 'report.archive', { id: saved.id, reason: 'Se reemplaza por otro' });
    await expect(query(env, sup, 'report.run', { reportId: saved.id })).rejects.toThrow(/No encontré el reporte/);
  });

  it('exporta a XLSX y a CSV por HTTP, con protección contra fórmulas', async () => {
    const app = createApp(env.services);
    const login = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'admin-password-123' }) });
    const { token } = (await login.json()) as { token: string };
    const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
    // Un artículo con descripción que parece fórmula.
    await run(env, env.admin, 'item.create', { sku: 'BAL-DEL', description: '=HYPERLINK("http://x")', customFields: { registro_sanitario: 'N/A' } });
    await adj('B-01-01-02', 'BAL-DEL', 4);
    const definition = { source: 'inventory', columns: ['sku', 'description', 'qty'], filters: [{ column: 'sku', op: 'eq', value: 'BAL-DEL' }] };
    const x = await app.request('/api/reports/export', { method: 'POST', headers, body: JSON.stringify({ definition, format: 'xlsx' }) });
    expect(x.status).toBe(200);
    expect(x.headers.get('content-disposition')).toMatch(/reporte-inventory\.xlsx/);
    const book = readXlsx(new Uint8Array(await x.arrayBuffer()));
    expect(book[0]).toEqual(['SKU', 'Descripción', 'Cantidad']);
    expect(book[1]).toEqual(['BAL-DEL', '=HYPERLINK("http://x")', '4']);
    const c = await app.request('/api/reports/export', { method: 'POST', headers, body: JSON.stringify({ definition, format: 'csv' }) });
    const csv = await c.text();
    expect(csv).toContain(`'=HYPERLINK`);
    // Sin sesión no hay archivo.
    const anon = await app.request('/api/reports/export', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ definition }) });
    expect(anon.status).toBe(401);
  });
});

describe('roles editables', () => {
  it('el catálogo agrupa los permisos por proceso con su descripción', async () => {
    const cat = await query(env, env.admin, 'view.permission_catalog');
    const salidas = cat.find((g: { key: string }) => g.key === 'salidas');
    const pick = salidas.permissions.find((p: { permission: string }) => p.permission === 'pick.confirm');
    expect(pick.description).toMatch(/surtido/i);
    expect(salidas.wildcards).toContain('pick.*');
    const all = cat.flatMap((g: { permissions: { permission: string }[] }) => g.permissions.map((p) => p.permission));
    // Todo comando registrado aparece en algún grupo.
    for (const name of env.services.registry.commandNames()) {
      const perm = env.services.registry.getCommand(name)!.definition.permission ?? name;
      expect(all).toContain(perm);
    }
  });

  it('copia un rol, lo edita, muestra sus usuarios y no archiva si tiene usuarios', async () => {
    await run(env, env.admin, 'role.copy', { fromCode: 'supervisor', code: 'sup_noche', name: 'Supervisión turno noche' });
    await expect(run(env, env.admin, 'role.copy', { fromCode: 'supervisor', code: 'sup_noche', name: 'x' })).rejects.toThrow(/Ya existe/);
    await run(env, env.admin, 'role.upsert', { code: 'sup_noche', name: 'Supervisión turno noche', permissions: ['view.*', 'pick.*', 'task.*'], description: 'Solo surtido y tareas' });
    await makeUser(env, 'nocturno', ['sup_noche']);
    const users = await query(env, env.admin, 'view.role_users', { code: 'sup_noche' });
    expect(users.map((u: { username: string }) => u.username)).toEqual(['nocturno']);
    const roles = await query(env, env.admin, 'view.roles');
    expect(roles.find((r: { code: string }) => r.code === 'sup_noche')).toMatchObject({ users: 1, description: 'Solo surtido y tareas' });
    await expect(run(env, env.admin, 'role.archive', { code: 'sup_noche', reason: 'ya no' })).rejects.toThrow(/nocturno/);
    await run(env, env.admin, 'user.set_roles', { username: 'nocturno', roles: ['operator'] });
    await run(env, env.admin, 'role.archive', { code: 'sup_noche', reason: 'Se juntó con supervisión' });
    await expect(run(env, env.admin, 'user.set_roles', { username: 'nocturno', roles: ['sup_noche'] })).rejects.toThrow(/archivado/);
  });

  it('nunca deja a la organización sin administrador', async () => {
    await expect(run(env, env.admin, 'user.set_roles', { username: 'admin', roles: ['supervisor'] })).rejects.toThrow(/sin ningún administrador/);
    await expect(run(env, env.admin, 'role.upsert', { code: 'admin', name: 'Administración', permissions: ['view.*'] })).rejects.toThrow(/sin ningún administrador/);
    const [r] = await env.sql`SELECT permissions FROM wms.role WHERE org_id = ${env.orgId} AND code = 'admin'`;
    expect(r!.permissions).toEqual(['*']); // nada cambió
    // Con un segundo administrador, el primero sí puede dejar de serlo.
    await makeUser(env, 'admin2', ['admin']);
    await run(env, env.admin, 'user.set_roles', { username: 'admin', roles: ['admin', 'supervisor'] });
    // Un supervisor no puede tocar el rol de administración.
    const sup = await makeUser(env, 'sup_roles', ['supervisor']);
    await run(env, env.admin, 'role.upsert', { code: 'supervisor', name: 'Supervisión', permissions: [...(await env.sql`SELECT permissions FROM wms.role WHERE org_id = ${env.orgId} AND code = 'supervisor'`)[0]!.permissions, 'role.upsert'] });
    const supFresh = (await loadUserActor(env.sql, sup.id!))!;
    await expect(run(env, supFresh, 'role.upsert', { code: 'admin', name: 'x', permissions: ['view.*'] })).rejects.toThrow(/Solo un administrador/);
  });
});

describe('ajustes por artículo-almacén', () => {
  it('el mismo artículo usa FEFO en un almacén y FIFO en otro', async () => {
    await run(env, env.admin, 'setting.set', { key: 'outbound.allocation_strategy', scopeKind: 'org', value: 'FIFO' });
    await run(env, env.admin, 'setting.set', { key: 'outbound.allocation_strategy', scopeKind: 'item_warehouse', scopeCode: 'LECHE-1L', warehouseCode: 'WH2', value: 'FEFO' });
    const [it] = await env.sql<{ id: string }[]>`SELECT id FROM wms.item WHERE sku = 'LECHE-1L'`;
    const [w1] = await env.sql<{ id: string }[]>`SELECT id FROM wms.warehouse WHERE code = 'WH1'`;
    const [w2] = await env.sql<{ id: string }[]>`SELECT id FROM wms.warehouse WHERE code = 'WH2'`;
    const r1 = await resolveSetting(env.sql, env.orgId, 'outbound.allocation_strategy', { itemId: it!.id, warehouseId: w1!.id });
    const r2 = await resolveSetting(env.sql, env.orgId, 'outbound.allocation_strategy', { itemId: it!.id, warehouseId: w2!.id });
    expect(r1).toMatchObject({ value: 'FIFO', source: { scopeKind: 'org' } });
    expect(r2).toMatchObject({ value: 'FEFO', source: { scopeKind: 'item_warehouse' } });
    // También cuando el almacén sale de la ubicación.
    const [loc] = await env.sql<{ id: string }[]>`SELECT l.id FROM wms.location l WHERE l.warehouse_id = ${w2!.id} AND l.code = 'A-01-01-01'`;
    expect((await resolveSetting(env.sql, env.orgId, 'outbound.allocation_strategy', { itemId: it!.id, locationId: loc!.id })).value).toBe('FEFO');
    // Y la pantalla de ajustes lo muestra con su origen.
    const view = await query(env, env.admin, 'view.settings', { warehouseCode: 'WH2', sku: 'LECHE-1L' });
    expect(view.find((s: { key: string }) => s.key === 'outbound.allocation_strategy').source.scopeKind).toBe('item_warehouse');
    const hist = await query(env, env.admin, 'view.setting_history', { key: 'outbound.allocation_strategy', scopeKind: 'item_warehouse', scopeCode: 'LECHE-1L', warehouseCode: 'WH2' });
    expect(hist[0].after).toBe('FEFO');
    // Un ajuste que no admite artículo o almacén no se puede fijar a ese nivel.
    await expect(run(env, env.admin, 'setting.set', { key: 'security.bulk_archive_threshold', scopeKind: 'item_warehouse', scopeCode: 'LECHE-1L', warehouseCode: 'WH2', value: 5 }))
      .rejects.toThrow(/no se configura a nivel item_warehouse/);
    await run(env, env.admin, 'setting.clear', { key: 'outbound.allocation_strategy', scopeKind: 'item_warehouse', scopeCode: 'LECHE-1L', warehouseCode: 'WH2' });
    expect((await resolveSetting(env.sql, env.orgId, 'outbound.allocation_strategy', { itemId: it!.id, warehouseId: w2!.id })).value).toBe('FIFO');
  });
});

describe('operación sin red: idempotencia y conflictos al sincronizar', () => {
  let tasks: { id: string; loc: string; sku: string; qty: number; lot_code: string | null }[] = [];
  let ana: Actor;
  let beto: Actor;

  beforeAll(async () => {
    await run(env, env.admin, 'custom_field.archive', { entity: 'order', code: 'centro_costos', reason: 'Fin de la prueba anterior' });
    await run(env, env.admin, 'custom_field.archive', { entity: 'order_line', code: 'pedido_cliente_linea', reason: 'Fin de la prueba anterior' });
    await run(env, env.admin, 'order.create', { warehouseCode: 'WH1', orderNumber: 'P-RED', lines: [{ sku: 'LECHE-1L', qty: 12 }, { sku: 'BAL-DEL', qty: 2 }] });
    const wave = await run(env, env.admin, 'wave.plan', { warehouseCode: 'WH1', stagingLocationCode: 'PACK-01', orderNumbers: ['P-RED'] });
    await run(env, env.admin, 'wave.release', { waveId: wave.waveId });
    tasks = await env.sql`SELECT t.id, l.code AS loc, it.sku, t.qty::float, lot.lot_code FROM wms.task t JOIN wms.location l ON l.id = t.from_location_id
                          JOIN wms.item it ON it.id = t.item_id LEFT JOIN wms.lot lot ON lot.id = t.lot_id
                          WHERE t.group_id = ${wave.waveId} AND t.kind = 'pick' ORDER BY t.sequence`;
    ana = await makeUser(env, 'ana', ['operator']);
    beto = await makeUser(env, 'beto', ['operator']);
  });

  it('el mismo comando reenviado con su llave (la red se cayó a la mitad) se aplica una sola vez', async () => {
    const t = tasks[0]!;
    const input = { taskId: t.id, locationCode: t.loc, sku: t.sku, qty: t.qty, lotCode: t.lot_code ?? undefined };
    await env.services.bus.execute(ana, 'task.claim', { taskId: t.id }, { idempotencyKey: 'rf:claim-1' });
    const first = await env.services.bus.execute(ana, 'pick.confirm', input, { idempotencyKey: 'rf:pick-1' });
    const again = await env.services.bus.execute(ana, 'pick.confirm', input, { idempotencyKey: 'rf:pick-1' });
    expect(first.status).toBe('done');
    expect(again).toMatchObject({ status: 'done', replayed: true });
    if (first.status === 'done' && again.status === 'done') expect(again.result).toEqual(first.result);
    const [m] = await env.sql`SELECT count(*)::int AS n FROM wms.inventory_movement WHERE reference_id IS NOT NULL AND command_log_id = ${first.status === 'done' ? first.commandLogId : ''}`;
    expect(m!.n).toBe(1);
    const [done] = await env.sql`SELECT done_qty::float FROM wms.task WHERE id = ${t.id}`;
    expect(done!.done_qty).toBe(t.qty);
    // Una llave usada por otro comando no se reaprovecha.
    await expect(env.services.bus.execute(ana, 'task.release', { taskId: t.id }, { idempotencyKey: 'rf:pick-1' })).rejects.toThrow(/llave de idempotencia ya se usó/);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });

  it('si otra persona tomó la tarea mientras no había red, el conflicto se explica', async () => {
    const t = tasks[1]!;
    // Beto la toma con red; Ana la "tomó" sin red y su cola se manda después.
    await run(env, beto, 'task.claim', { taskId: t.id });
    const claim = await env.services.bus.execute(ana, 'task.claim', { taskId: t.id }, { idempotencyKey: 'rf:claim-2' }).catch((e) => e);
    expect(claim.code).toBe('forbidden');
    expect(claim.details).toMatchObject({ reason: 'task_taken', taskId: t.id });
    const pick = await env.services.bus.execute(ana, 'pick.confirm', { taskId: t.id, locationCode: t.loc, sku: t.sku, qty: t.qty }, { idempotencyKey: 'rf:pick-2' }).catch((e) => e);
    expect(pick.details).toMatchObject({ reason: 'task_taken' });
    // Beto termina; si a Ana se le reintenta, ahora la tarea ya está cerrada.
    await run(env, beto, 'pick.confirm', { taskId: t.id, locationCode: t.loc, sku: t.sku, qty: t.qty, lotCode: t.lot_code ?? undefined });
    const late = await env.services.bus.execute(ana, 'pick.confirm', { taskId: t.id, locationCode: t.loc, sku: t.sku, qty: t.qty }, { idempotencyKey: 'rf:pick-2' }).catch((e) => e);
    expect(late.code).toBe('conflict');
    expect(late.details).toMatchObject({ reason: 'task_closed', status: 'done' });
    // Los fallos quedan registrados para revisión y no movieron inventario de más.
    const fails = await env.sql`SELECT error_code FROM wms.command_failure WHERE idempotency_key IN ('rf:claim-2', 'rf:pick-2')`;
    expect(fails.map((f) => f.error_code).sort()).toEqual(['conflict', 'forbidden', 'forbidden']);
    const [b] = await env.sql`SELECT coalesce(sum(qty), 0)::float AS q FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id WHERE i.sku = 'BAL-DEL'`;
    expect(b!.q).toBe(4); // 2 surtidas pasaron a preparación, siguen en el almacén: nada duplicado
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });
});
