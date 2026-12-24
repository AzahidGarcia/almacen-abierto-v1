// Integraciones, EDI y migración masiva.
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { applyMapping, mappingSchema } from '../src/integrations/mapping.js';
import { build945, canonical940, envelope, parseX12 } from '../src/integrations/x12.js';
import { readXlsx, writeXlsx } from '../src/integrations/xlsx.js';
import { assertPublicUrl, pollEdiFolder, receiveMessage, signBody } from '../src/modules/integrations.js';
import { mkdtemp, mkdir, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { applyColumnMap, rowsToInputs, templateColumns } from '../src/modules/imports.js';
import { toJsonSchema } from '../src/core/registry.js';
import { loadApiKeyActor } from '../src/security/actors.js';
import { runOneJob } from '../src/worker.js';
import type { Actor } from '../src/core/types.js';
import { basicWarehouse, createTestEnv, ledgerMatchesBalances, makeUser, otherOrg, query, run, type TestEnv } from './helpers.js';

let env: TestEnv;
let erp: Actor;
// Secreto de prueba generado en cada corrida: el repositorio no guarda ninguno.
const SECRET = randomBytes(24).toString('hex');
process.env.TEST_ERP_SECRET = SECRET;

const send = (body: string, headers: Partial<{ id: string; type: string; ts: number; sig: string; contentType: string }> = {}) => {
  const ts = headers.ts ?? Math.floor(Date.now() / 1000);
  return receiveMessage(env.services, erp, {
    endpointCode: 'ERP', messageId: headers.id, messageType: headers.type, contentType: headers.contentType ?? 'application/json',
    body, timestamp: String(ts), signature: headers.sig ?? signBody(SECRET, ts, body),
  });
};
const drainJobs = async () => {
  while (await runOneJob(env.services)) { /* corre todo lo pendiente */ }
};

beforeAll(async () => {
  env = await createTestEnv();
  await basicWarehouse(env, 'WH1');
  await run(env, env.admin, 'item.create', { sku: 'CAJA', description: 'Caja' });
  const key = await run(env, env.admin, 'apikey.create', { name: 'erp', permissions: ['order.create', 'asn.create'] });
  erp = (await loadApiKeyActor(env.sql, key.key))!;
  await run(env, env.admin, 'endpoint.create', { code: 'ERP', name: 'ERP', secretEnv: 'TEST_ERP_SECRET', apiKeyName: 'erp' });
});
afterAll(async () => env?.close());

describe('mapeo declarativo', () => {
  it('traduce rutas, constantes, tipos y listas', () => {
    const m = mappingSchema.parse({
      fields: { orderNumber: '$.id', warehouseCode: { const: 'WH1' }, 'shipTo.name': '$.cliente.nombre', priority: { path: '$.urgente', map: { true: 10 }, default: 50 } },
      arrays: { lines: { from: '$.partidas', fields: { sku: '$.sku', qty: { path: '$.cant', type: 'number' } } } },
    });
    expect(applyMapping(m, { id: 'P1', cliente: { nombre: 'Ana' }, urgente: true, partidas: [{ sku: 'CAJA', cant: '3' }] })).toEqual({
      orderNumber: 'P1', warehouseCode: 'WH1', shipTo: { name: 'Ana' }, priority: 10, lines: [{ sku: 'CAJA', qty: 3 }],
    });
  });
  it('no deja tocar el prototipo', () => {
    expect(() => mappingSchema.parse({ fields: { __proto__x: '$.a' } })).toThrow();
    expect(() => applyMapping(mappingSchema.parse({ fields: { 'a.__proto__': '$.x' } }), { x: 1 })).toThrow(/no permitido/);
  });
});

describe('estados de la bandeja', () => {
  it('distingue revisión (mapeo), rechazo (negocio) y guarda cuándo ocurrió', async () => {
    // v1: falta el número de pedido → la salida del mapeo no cumple el comando → en revisión, sin ejecutar nada.
    await run(env, env.admin, 'mapping.publish', {
      endpointCode: 'ERP', messageType: 'pedido-mal@1', targetCommand: 'order.create',
      mapping: { fields: { warehouseCode: { const: 'WH1' } }, arrays: { lines: { from: '$.items', fields: { sku: '$.sku', qty: { path: '$.q', type: 'number' } } } } },
    });
    const body = JSON.stringify({ id: 'X-1', items: [{ sku: 'NOEXISTE', q: 1 }] });
    const ts = Math.floor(Date.now() / 1000);
    const a = await receiveMessage(env.services, erp, {
      endpointCode: 'ERP', messageId: 'st-1', messageType: 'pedido-mal@1', occurredAt: '2026-12-18T09:30:00-06:00',
      contentType: 'application/json', body, timestamp: String(ts), signature: signBody(SECRET, ts, body),
    });
    expect(a.status).toBe('needs_review');
    // v2 corrige el mapeo; al reprocesar, el comando corre pero el artículo no existe → rechazado.
    await run(env, env.admin, 'mapping.publish', {
      endpointCode: 'ERP', messageType: 'pedido-mal@1', targetCommand: 'order.create',
      mapping: { fields: { warehouseCode: { const: 'WH1' }, orderNumber: '$.id' }, arrays: { lines: { from: '$.items', fields: { sku: '$.sku', qty: { path: '$.q', type: 'number' } } } } },
    });
    await run(env, env.admin, 'integration.reprocess', { inboxId: a.inboxId });
    await drainJobs();
    const [m] = await env.sql`SELECT status, occurred_at, source_system FROM wms.inbox_message WHERE id = ${a.inboxId}`;
    expect(m!.status).toBe('rejected');
    expect(m!.source_system).toBe('ERP');
    expect((m!.occurred_at as Date).toISOString()).toBe('2026-12-18T15:30:00.000Z');
    // Las diferencias entre versiones del mapeo se ven campo por campo.
    const diff = await query(env, env.admin, 'view.mapping_diff', { endpointCode: 'ERP', messageType: 'pedido-mal@1', from: 1, to: 2 });
    expect(diff.changes).toEqual([{ path: 'fields.orderNumber', change: 'added', after: '$.id' }]);
  });
});

describe('EDI X12', () => {
  const sample940 = envelope('940', [
    ['W05', 'N', 'PED-940', 'OC-77'], ['N1', 'ST', 'Tienda Norte', '92', 'TN1'], ['N3', 'Av. Uno 10'], ['N4', 'Monterrey', 'NL', '64000', 'MX'],
    ['G62', '10', '20270115'], ['LX', '1'], ['W01', '4', 'EA', '', 'VN', 'CAJA'],
  ], { sender: 'CLIENTE', receiver: 'ALMACEN', control: 12, functionalId: 'OW' });

  it('lee un 940 y lo pasa a pedido', () => {
    const ix = parseX12(sample940);
    expect(ix.transactions[0]!.type).toBe('940');
    expect(canonical940(ix.transactions[0]!)).toMatchObject({ orderNumber: 'PED-940', requestedShipDate: '2027-01-15', shipTo: { name: 'Tienda Norte', city: 'Monterrey' }, lines: [{ sku: 'CAJA', qty: 4 }] });
  });
  it('rechaza un archivo con conteos alterados', () => {
    const broken = sample940.replace(/SE\*\d+\*/, 'SE*99*');
    expect(() => parseX12(broken)).toThrow(/segmentos/);
  });
  it('genera un 945 que se vuelve a leer igual', () => {
    const { x12, complete } = build945({ orderNumber: 'P1', shipmentNumber: 'EMB-1', lines: [{ line_no: 1, sku: 'CAJA', ordered: 4, shipped: 3, lots: ['L1'] }] },
      { sender: 'ALMACEN', receiver: 'CLIENTE', control: 5, functionalId: '' });
    expect(complete).toBe(false);
    const tx = parseX12(x12).transactions[0]!;
    expect(tx.type).toBe('945');
    expect(tx.segments.find((s) => s[0] === 'W12')).toEqual(['W12', 'CP', '4', '3', '1', 'EA', '', 'VN', 'CAJA']);
  });

  it('un 940 entra por la bandeja y crea el pedido', async () => {
    await run(env, env.admin, 'mapping.install_x12_defaults', { endpointCode: 'ERP', warehouseCode: 'WH1' });
    const out = await send(sample940, { contentType: 'application/edi-x12' });
    expect(out).toMatchObject({ status: 'executed', duplicate: false });
    const [o] = await env.sql`SELECT order_number, source_message_id FROM wms.outbound_order WHERE order_number = 'PED-940'`;
    expect(o!.source_message_id).toBe(out.inboxId);
  });
});

describe('carpeta EDI (SFTP montado)', () => {
  it('procesa archivos y los mueve sin borrarlos', async () => {
    const key = await run(env, env.admin, 'apikey.create', { name: 'edi-folder', permissions: ['order.create'] });
    await run(env, env.admin, 'endpoint.create', { code: 'SOCIO', name: 'Socio EDI', requireSignature: false, apiKeyName: 'edi-folder' });
    await run(env, env.admin, 'mapping.install_x12_defaults', { endpointCode: 'SOCIO', warehouseCode: 'WH1' });
    const root = await mkdtemp(path.join(tmpdir(), 'edi-'));
    const dir = path.join(root, 'DEMO', 'SOCIO');
    await mkdir(dir, { recursive: true });
    const file = envelope('940', [['W05', 'N', 'PED-SFTP'], ['W01', '1', 'EA', '', 'VN', 'CAJA']], { sender: 'SOCIO', receiver: 'ALM', control: 77, functionalId: 'OW' });
    await writeFile(path.join(dir, 'pedido.edi'), file);
    await writeFile(path.join(dir, 'roto.edi'), 'esto no es X12');
    expect(await pollEdiFolder(env.services, root)).toBe(2);
    expect(await readdir(path.join(dir, 'procesados'))).toHaveLength(1);
    expect(await readdir(path.join(dir, 'fallidos'))).toHaveLength(1);
    const [o] = await env.sql`SELECT count(*)::int AS n FROM wms.outbound_order WHERE order_number = 'PED-SFTP'`;
    expect(o!.n).toBe(1);
    void key;
  });
});

describe('bandeja de entrada', () => {
  const body = JSON.stringify({ id: 'WEB-1', items: [{ sku: 'CAJA', q: 2 }] });

  it('sin mapeo no adivina: queda en revisión con el motivo', async () => {
    const out = await send(body, { id: 'm-1', type: 'pedido@1' });
    expect(out.status).toBe('needs_review');
    expect(out.error).toMatch(/No hay mapeo/);
  });

  it('con mapeo crea el pedido una sola vez aunque llegue repetido', async () => {
    await run(env, env.admin, 'mapping.publish', {
      endpointCode: 'ERP', messageType: 'pedido@1', targetCommand: 'order.create',
      mapping: { fields: { warehouseCode: { const: 'WH1' }, orderNumber: '$.id' }, arrays: { lines: { from: '$.items', fields: { sku: '$.sku', qty: { path: '$.q', type: 'number' } } } } },
    });
    // Mismo cuerpo que m-1 pero firmado con otra hora: una firma ya usada con
    // otro identificador se rechaza como repetición (seguridad-ataques.test.ts).
    const ts = Math.floor(Date.now() / 1000) + 1;
    const first = await send(body, { id: 'm-2', type: 'pedido@1', ts });
    expect(first.status).toBe('executed');
    const again = await send(body, { id: 'm-2', type: 'pedido@1', ts });
    expect(again.duplicate).toBe(true);
    await expect(send(body.replace('2', '9'), { id: 'm-2', type: 'pedido@1' })).rejects.toThrow(/otro contenido/);
    const [n] = await env.sql`SELECT count(*)::int AS n FROM wms.outbound_order WHERE order_number = 'WEB-1'`;
    expect(n!.n).toBe(1);
  });

  it('rechaza firmas falsas o vencidas y llaves de otro endpoint', async () => {
    await expect(send(body, { id: 'm-3', type: 'pedido@1', sig: 'sha256=00' })).rejects.toThrow(/firma no coincide/);
    const old = Math.floor(Date.now() / 1000) - 3600;
    await expect(send(body, { id: 'm-4', type: 'pedido@1', ts: old, sig: signBody(SECRET, old, body) })).rejects.toThrow(/venció/);
    const other = await run(env, env.admin, 'apikey.create', { name: 'otra', permissions: ['order.create'] });
    const intruder = (await loadApiKeyActor(env.sql, other.key))!;
    await expect(receiveMessage(env.services, intruder, { endpointCode: 'ERP', messageId: 'x', messageType: 'pedido@1', contentType: 'application/json', body })).rejects.toThrow(/no puede escribir/);
  });

  it('una integración no puede disparar comandos destructivos', async () => {
    await expect(run(env, env.admin, 'mapping.publish', { endpointCode: 'ERP', messageType: 'borra@1', targetCommand: 'item.archive', mapping: { fields: {} } }))
      .rejects.toThrow(/destructivo/);
  });

  it('los webhooks no apuntan a la red interna', async () => {
    await expect(assertPublicUrl('http://ejemplo.com/hook')).rejects.toThrow(/https/);
    await expect(assertPublicUrl('https://127.0.0.1/hook')).rejects.toThrow(/interna/);
    await expect(assertPublicUrl('https://10.0.0.8/hook')).rejects.toThrow(/interna/);
  });
});

describe('migración masiva', () => {
  it('las plantillas salen del esquema y las filas se agrupan por pedido', () => {
    const schema = toJsonSchema(env.services.registry.getCommand('order.create')!.definition.input) as never;
    const cols = templateColumns(schema).map((c) => c.name);
    expect(cols).toEqual(expect.arrayContaining(['warehouseCode', 'orderNumber', 'lines.sku', 'lines.qty', 'shipTo.name']));
    const { inputs, rowMap } = rowsToInputs(schema, [
      ['warehouseCode', 'orderNumber', 'lines.sku', 'lines.qty'],
      ['WH1', 'A', 'CAJA', '1'], ['WH1', 'A', 'CAJA', '2'], ['WH1', 'B', 'CAJA', '5'],
    ]);
    expect(inputs).toHaveLength(2);
    expect(inputs[0]).toMatchObject({ orderNumber: 'A', lines: [{ sku: 'CAJA', qty: 1 }, { sku: 'CAJA', qty: 2 }] });
    expect(rowMap).toEqual([[2, 3], [4]]);
    expect(() => rowsToInputs(schema, [['warehouseCode', 'precio'], ['WH1', '3']])).toThrow(/no conozco: precio/);
  });

  it('mapeo de columnas de otro sistema: se guarda versionado y se reusa', async () => {
    const schema = toJsonSchema(env.services.registry.getCommand('inventory.load')!.definition.input) as never;
    const archivo = [['Almacen', 'Ubic', 'Codigo', 'Cant', 'Notas'], ['WH1', 'A-01-01-01', 'CAJA', '3', 'interna']];
    expect(() => rowsToInputs(schema, archivo)).toThrow(/no conozco/);
    const mapa = { warehouseCode: 'Almacen', locationCode: 'Ubic', sku: 'Codigo', qty: 'Cant' };
    const v1 = await run(env, env.admin, 'import.column_map_save', { name: 'SAP-inventario', command: 'inventory.load', mapping: mapa });
    const v2 = await run(env, env.admin, 'import.column_map_save', { name: 'SAP-inventario', command: 'inventory.load', mapping: { ...mapa, lotCode: 'Lote' } });
    expect([v1.version, v2.version]).toEqual([1, 2]);
    await expect(run(env, env.admin, 'import.column_map_save', { name: 'x', command: 'inventory.load', mapping: { precio: 'P' } })).rejects.toThrow(/no existen/);
    const [guardado] = await query(env, env.admin, 'view.import_column_maps', { command: 'inventory.load' });
    expect(guardado.version).toBe(2);
    const { inputs } = rowsToInputs(schema, applyColumnMap(archivo, guardado.mapping));
    expect(inputs).toEqual([{ warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'CAJA', qty: 3 }]);
  });

  it('el orden de carga no deja saltarse pasos', async () => {
    const nueva = await otherOrg(env, 'NUEVA'); // organización en blanco
    await expect(run(env, nueva, 'import.create', { command: 'location.create', inputs: [{ warehouseCode: 'X', zoneCode: 'Z', code: 'L1' }] }))
      .rejects.toThrow(/Antes de esto carga almacenes/);
    await run(env, nueva, 'warehouse.create', { code: 'X', name: 'X' });
    await expect(run(env, nueva, 'import.create', { command: 'location.create', inputs: [{ warehouseCode: 'X', zoneCode: 'Z', code: 'L1' }] }))
      .rejects.toThrow(/zonas/);
    await expect(run(env, nueva, 'import.create', { command: 'order.create', inputs: [{ warehouseCode: 'X', orderNumber: 'P', lines: [{ sku: 'A', qty: 1 }] }] }))
      .rejects.toThrow(/artículos/);
  });

  it('Excel de ida y vuelta', () => {
    const file = writeXlsx(['sku', 'description'], [['A-1', 'Café & té <bolsa>'], ['B-2', 12]]);
    expect(readXlsx(file)).toEqual([['sku', 'description'], ['A-1', 'Café & té <bolsa>'], ['B-2', '12']]);
  });

  it('valida en ensayo, aplica con aprobación y se revierte sin borrar nada', async () => {
    const lote = await run(env, env.admin, 'import.create', {
      command: 'inventory.load', fileName: 'inventario.csv',
      inputs: [
        { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'CAJA', qty: 10 },
        { warehouseCode: 'WH1', locationCode: 'NO-EXISTE', sku: 'CAJA', qty: 1 },
      ],
    });
    await drainJobs();
    const rows = await query(env, env.admin, 'view.import_rows', { batchId: lote.batchId });
    expect(rows.map((r: { status: string }) => r.status)).toEqual(['valid', 'invalid']);
    expect(rows[1].error).toMatch(/NO-EXISTE|ubicación/);
    // Nada se guardó durante la validación.
    const [none] = await env.sql`SELECT count(*)::int AS n FROM wms.inventory_movement WHERE import_batch_id = ${lote.batchId}`;
    expect(none!.n).toBe(0);

    const pending = await env.services.bus.execute(env.admin, 'import.apply', { batchId: lote.batchId, skipInvalid: true });
    expect(pending.status).toBe('pending_approval');
    const sup = await makeUser(env, 'super1', ['supervisor']);
    await run(env, { ...sup, mfaVerified: true }, 'approval.decide', { approvalId: (pending as { approvalId: string }).approvalId, decision: 'approve' });
    await drainJobs();
    const [b] = await env.sql`SELECT status, applied_rows FROM wms.import_batch WHERE id = ${lote.batchId}`;
    expect(b).toMatchObject({ status: 'applied', applied_rows: 1 });
    const [stock] = await env.sql`SELECT sum(qty)::float AS q FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id WHERE i.sku = 'CAJA'`;
    expect(stock!.q).toBe(10);
    // Conciliación: el archivo decía 10 en A-01-01-01 y quedaron 10.
    const conc = await query(env, env.admin, 'view.import_reconciliation', { batchId: lote.batchId });
    expect(conc).toMatchObject({ matches: true, fileUnits: 10, loadedUnits: 10 });

    const rev = await env.services.bus.execute(env.admin, 'import.revert', { batchId: lote.batchId, reason: 'archivo equivocado' });
    await run(env, { ...sup, mfaVerified: true }, 'approval.decide', { approvalId: (rev as { approvalId: string }).approvalId, decision: 'approve' });
    const [after] = await env.sql`SELECT coalesce(sum(qty),0)::float AS q FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id WHERE i.sku = 'CAJA'`;
    expect(after!.q).toBe(0);
    const [moves] = await env.sql`SELECT count(*)::int AS n FROM wms.inventory_movement`;
    expect(moves!.n).toBeGreaterThanOrEqual(2); // la carga y su reversa siguen ahí
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });

  it('el ensayo de un lote grande (varias filas a la vez, por tandas) da el resultado de cada fila en su lugar', async () => {
    // Más filas que una tanda (500) y errores intercalados: cada fila debe
    // quedar con su propio resultado aunque se revisen varias a la vez y las
    // búsquedas se recuerden entre filas.
    const inputs = Array.from({ length: 1203 }, (_, k) => {
      if (k % 4 === 1) return { warehouseCode: 'WH1', locationCode: `NO-EXISTE-${k % 3}`, sku: 'CAJA', qty: 1 };
      if (k % 4 === 2) return { warehouseCode: 'WH1', locationCode: 'A-01-01-02', sku: `FALTA-${k % 5}`, qty: 1 };
      return { warehouseCode: 'WH1', locationCode: k % 8 === 0 ? 'A-01-01-01' : 'B-02-02-02', sku: 'CAJA', qty: 1 + (k % 7) };
    });
    const lote = await run(env, env.admin, 'import.create', { command: 'inventory.load', fileName: 'grande.csv', inputs });
    await drainJobs();
    const rows = await query(env, env.admin, 'view.import_rows', { batchId: lote.batchId, limit: 2000 }) as { row_no: number; status: string; error: string | null }[];
    expect(rows).toHaveLength(inputs.length);
    for (const r of rows) {
      const k = r.row_no - 1;
      if (k % 4 === 1) expect(r.error, `fila ${r.row_no}`).toMatch(new RegExp(`NO-EXISTE-${k % 3}`));
      else if (k % 4 === 2) expect(r.error, `fila ${r.row_no}`).toMatch(new RegExp(`FALTA-${k % 5}`));
      else expect(r, `fila ${r.row_no}`).toMatchObject({ status: 'valid', error: null });
    }
    const [b] = await env.sql`SELECT status, valid_rows, invalid_rows FROM wms.import_batch WHERE id = ${lote.batchId}`;
    const bad = inputs.filter((_, k) => k % 4 === 1 || k % 4 === 2).length;
    expect(b).toMatchObject({ status: 'validated', valid_rows: inputs.length - bad, invalid_rows: bad });
    // El ensayo no dejó nada escrito.
    const [none] = await env.sql`SELECT count(*)::int AS n FROM wms.inventory_movement WHERE import_batch_id = ${lote.batchId}`;
    expect(none!.n).toBe(0);
  });

  it('inventory.load no se puede usar fuera de un lote', async () => {
    await expect(run(env, env.admin, 'inventory.load', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'CAJA', qty: 1 })).rejects.toThrow(/lote/);
  });
});
