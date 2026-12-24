// Etiquetas sin impresora: el ZPL se valida, se dibuja y se manda a una
// impresora simulada; el código de barras dibujado se puede leer con un lector real (ZXing).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { BarcodeFormat, BinaryBitmap, DecodeHintType, HybridBinarizer, MultiFormatReader, RGBLuminanceSource } from '@zxing/library';
import { code128Modules } from '../src/labels/code128.js';
import { renderZplSvg, validateZpl } from '../src/labels/zpl.js';
import { startPrinterSimulator } from '../src/labels/printer-sim.js';
import { containerZpl } from '../src/modules/outbound.js';
import { basicWarehouse, createTestEnv, makeUser, query, run, type TestEnv } from './helpers.js';

/** Dibuja el Code 128 como imagen en memoria y lo lee con ZXing, como haría un escáner. */
function leerCodigo(texto: string): string {
  const modulos = code128Modules(texto);
  const escala = 3, margen = 30, alto = 60;
  const ancho = modulos.reduce((a, b) => a + b, 0) * escala + margen * 2;
  const pix = new Uint8ClampedArray(ancho * alto).fill(255);
  let x = margen;
  modulos.forEach((m, i) => {
    if (i % 2 === 0) for (let dx = 0; dx < m * escala; dx++) for (let y = 0; y < alto; y++) pix[y * ancho + x + dx] = 0;
    x += m * escala;
  });
  const fuente = new RGBLuminanceSource(pix, ancho, alto);
  const hints = new Map([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.CODE_128]]]);
  const lector = new MultiFormatReader();
  lector.setHints(hints);
  return lector.decode(new BinaryBitmap(new HybridBinarizer(fuente))).getText();
}

describe('Code 128', () => {
  it('lo que dibujamos lo lee un lector real', () => {
    for (const t of ['CJ-000123', 'A-01-02-03', 'Lote 7/b', 'PED-2026-0001']) expect(leerCodigo(t)).toBe(t);
  });
});

describe('validación de ZPL', () => {
  const buena = containerZpl({ containerCode: 'CJ-1', orderNumber: 'PED-1', shipTo: { name: 'Tienda', city: 'CDMX' }, warehouse: 'Centro' });
  it('acepta la etiqueta que genera el sistema y la dibuja', () => {
    const c = validateZpl(buena);
    expect(c.errors).toEqual([]);
    expect(c.elements.filter((e) => e.kind === 'barcode')).toHaveLength(1);
    const svg = renderZplSvg(buena);
    expect(svg).toContain('<svg');
    expect(svg).toContain('PED-1');
  });
  it('rechaza comandos de dispositivo, campos abiertos y lo que se sale del papel', () => {
    expect(validateZpl('~JR\n^XA^FO10,10^A0N,30,30^FDhola^FS^XZ').errors.join(' ')).toMatch(/dispositivo/);
    expect(validateZpl('^XA^FO10,10^A0N,30,30^FDhola^XZ').errors.join(' ')).toMatch(/sin cerrar|no se cerró/);
    expect(validateZpl('^XA^FO10,5000^A0N,30,30^FDhola^FS^XZ').errors.join(' ')).toMatch(/se sale/);
    expect(validateZpl('^XA^HZ^XZ').errors.join(' ')).toMatch(/no permitido/);
    expect(() => renderZplSvg('^XA^FO10,10^FDsin fin')).toThrow(/inválida/);
  });
  it('un dato con caracteres de control no puede inyectar comandos', () => {
    const z = containerZpl({ containerCode: 'CJ-2', orderNumber: 'X^XZ~JR', shipTo: { name: '^FO0,0' }, warehouse: 'W' });
    expect(validateZpl(z).ok).toBe(true);
  });
});

describe('impresora simulada', () => {
  let env: TestEnv;
  let sim: Awaited<ReturnType<typeof startPrinterSimulator>>;
  const dir = mkdtempSync(path.join(tmpdir(), 'etiquetas-'));
  beforeAll(async () => {
    env = await createTestEnv();
    sim = await startPrinterSimulator({ dir });
    await basicWarehouse(env, 'WH1');
    await run(env, env.admin, 'item.create', { sku: 'CABLE', description: 'Cable' });
    await run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'CABLE', delta: 5, category: 'found', reasonCode: 'INICIAL' });
  });
  afterAll(async () => { sim?.server.close(); await env?.close(); });

  it('imprime la etiqueta de una caja de principio a fin', async () => {
    const order = await run(env, env.admin, 'order.create', { warehouseCode: 'WH1', orderNumber: 'PED-9', shipTo: { name: 'Cliente', city: 'León' }, lines: [{ sku: 'CABLE', qty: 2 }] });
    const wave = await run(env, env.admin, 'wave.plan', { warehouseCode: 'WH1', stagingLocationCode: 'PACK-01', orderNumbers: ['PED-9'] });
    await run(env, env.admin, 'wave.release', { waveId: wave.waveId });
    const op = await makeUser(env, 'empacador', ['operator', 'supervisor']);
    const tasks = await env.sql`SELECT t.id, l.code AS loc, t.qty::float FROM wms.task t JOIN wms.location l ON l.id = t.from_location_id WHERE t.group_id = ${wave.waveId}`;
    for (const t of tasks) await run(env, op, 'pick.confirm', { taskId: t.id, locationCode: t.loc, sku: 'CABLE', qty: t.qty });
    const box = await run(env, op, 'pack.open', { orderId: order.id });
    await run(env, env.admin, 'printer.register', { warehouseCode: 'WH1', code: 'ZB1', name: 'Zebra simulada', host: '127.0.0.1', port: sim.port });
    const out = await run(env, env.admin, 'label.print', { containerId: box.containerId, printerCode: 'ZB1' });
    expect(out.printed).toBe(true);
    await new Promise((r) => setTimeout(r, 200)); // la impresora procesa al cerrar la conexión
    expect(sim.jobs).toHaveLength(1);
    expect(sim.jobs[0]!.ok).toBe(true);
    expect(readdirSync(dir).sort()).toEqual(['etiqueta-0001.svg', 'etiqueta-0001.zpl']);
    expect(readFileSync(path.join(dir, 'etiqueta-0001.svg'), 'utf8')).toContain('PED-9');
    // La vista previa para pantalla y PDF sale de la misma etiqueta.
    const label = await query(env, env.admin, 'view.label', { containerId: box.containerId });
    expect(label.svg).toContain('<svg');
  });
});
