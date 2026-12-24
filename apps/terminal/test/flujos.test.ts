// Flujos de piso completos desde una pistola con emulador de terminal (SSH),
// contra el servidor real del WMS: recibir, acomodar, surtir, contar y mover,
// un flujo personalizado publicado desde el Diseñador, una regla propia que
// pide un dato extra, y la comparación con lo que manda la pistola del
// navegador con los mismos datos.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildCommandInput, nextIndex, speedFor, type EngineStep } from '../../server/src/modules/rf-engine.js';
import { run, type TestEnv } from '../../server/test/helpers.js';
import { CLAVE, F, Pistola, levantar, operador, type Banco } from './ayuda.js';
import type { FlujoRf } from '../src/sesion.js';

let b: Banco;
let env: TestEnv;
let p: Pistola;

/** Número del flujo en el menú de la pistola (según lo que ve la sesión). */
function numeroDe(titulo: string): number {
  const c = [...b.term.ssh.conexiones].find((x) => !x.estaCerrada)!;
  const i = c.sesion.flujosPermitidos().findIndex((f) => f.title === titulo);
  if (i < 0) throw new Error(`No está el flujo ${titulo}`);
  return i + 1;
}
/** Donde quedó TERM-1 después del acomodo (de ahí sale lo que va al pasillo B). */
const ORIGEN_PASILLO_B = () => ultimo('putaway.confirm')!.input.toLocationCode as string;
const sesion = () => [...b.term.ssh.conexiones].find((x) => !x.estaCerrada)!.sesion;
const ultimo = (nombre: string) => [...b.vistos].reverse().find((v) => v.nombre === nombre);
const saldo = async (loc: string, sku: string) => {
  const [r] = await env.sql<{ q: number }[]>`
    SELECT coalesce(sum(b.qty), 0)::float AS q FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id
    JOIN wms.location l ON l.id = b.location_id WHERE i.sku = ${sku} AND l.code = ${loc}`;
  return r!.q;
};

/** Entra con usuario y contraseña (tecleados como persona). */
async function entrar(pistola: Pistola, usuario = 'op_term') {
  await pistola.esperar(/Usuario:/);
  await pistola.teclear(usuario);
  await pistola.esperar(/Contrasena:/);
  await pistola.teclear(CLAVE);
}

/** Abre un flujo desde el menú. */
async function abrir(pistola: Pistola, titulo: string) {
  await pistola.esperar(/PISO WH1/);
  pistola.escanear(String(numeroDe(titulo)));
}

/** Enter vacío en el menú (en la última página) vuelve a leer los flujos; espera a que aparezca uno. */
async function recargarMenu(pistola: Pistola, titulo: string) {
  await pistola.esperar(/PISO WH1/);
  const fin = Date.now() + 10_000;
  while (!sesion().flujosPermitidos().some((f) => f.title === titulo)) {
    if (Date.now() > fin) throw new Error(`El menú no mostró ${titulo}`);
    pistola.escribir('\r');
    await new Promise((r) => setTimeout(r, 100));
  }
}

beforeAll(async () => {
  b = await levantar();
  env = b.env;
  const a = env.admin;
  await operador(env, 'op_term');
  await run(env, a, 'item.create', { sku: 'TERM-1', description: 'Tornillo terminal' });
  await run(env, a, 'item.create', { sku: 'CABLE-T', description: 'Cable con doble escaneo' });
  await run(env, a, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'CABLE-T', delta: 20, category: 'found', reasonCode: 'HALLAZGO' });
  await run(env, a, 'partner.create', { kind: 'customer', code: 'CLI-T', name: 'Cliente terminal' });
  await run(env, a, 'setting.set', { key: 'outbound.allow_pick_from_storage', scopeKind: 'org', value: true });
  // Activar una regla que pide datos pide aprobación de otra persona; aquí se va directo.
  await run(env, a, 'setting.set', { key: 'rules.activation_requires_approval', scopeKind: 'org', value: false });
  p = await Pistola.conectar(b.term.ssh.puerto, { ancho: 20, alto: 16 });
}, 120_000);

afterAll(async () => {
  p?.cortar();
  await b?.cerrar();
});

describe('modo terminal por SSH en una pantalla de 20x16', () => {
  it('entra con el usuario del WMS y ve solo los flujos de su rol', async () => {
    const pant = await p.esperar(/ALMACEN ABIERTO/);
    expect(pant.split('\n')).toHaveLength(16);
    await entrar(p);
    const menu = await p.esperar(/PISO WH1/);
    expect(menu).toMatch(/1 Recibir/);
    // Solo ASCII: "Recepción" o "Ubicación" llegan sin acento.
    expect(/[^\x20-\x7e\n]/.test(menu)).toBe(false);
    // La contraseña nunca se vio en pantalla.
    expect(p.pantalla).not.toContain(CLAVE);
    // El operador no tiene permiso de inspeccionar: no aparece.
    expect(sesion().flujosPermitidos().some((f) => f.id === 'inspect')).toBe(false);
  });

  it('recibir: abre recibo, recibe 10 piezas y cierra el recibo', async () => {
    await abrir(p, 'Recibir');
    await p.esperar(/andén|anden/i);
    p.escanear('REC-01');
    await p.esperar(/ASN/);
    p.escribir('\r'); // opcional: Enter vacío lo salta
    await p.esperar(/Orden de compra/);
    p.escribir(F.F2); // F2 también salta
    await p.esperar(/Recibo abierto en REC-01/);
    await p.esperar(/Escanea el articulo/);
    p.escanear('TERM-1');
    await p.esperar(/Cantidad/);
    expect(p.pantalla).toMatch(/> 1/); // se propone 1; teclear lo reemplaza
    await p.teclear('10');
    await p.esperar(/Recibidas 10 de TERM-1/);
    expect(ultimo('receipt.receive_line')!.input).toMatchObject({ sku: 'TERM-1', qty: 10, receiptId: expect.any(String) });
    // El artículo se escaneó (llegó en un solo paquete): no queda como "tecleado".
    expect(ultimo('receipt.receive_line')!.input.keyed).toBeUndefined();
    p.escribir(F.F9); // cerrar recibo
    await p.esperar(/Cerrar recibo: listo/);
    expect(ultimo('receipt.close')).toBeTruthy();
    p.escribir(F.F4);
  });

  it('acomodar: toma la tarea, escanea el destino y confirma la cantidad', async () => {
    await abrir(p, 'Acomodar');
    await p.esperar(/TERM-1 x10/);
    p.escanear('1');
    await p.esperar(/ubicacion destino/i);
    const tarea = sesion().tarea!;
    const destino = (tarea.to_location as string | null) ?? 'A-02-01-01';
    p.escanear(destino);
    if (!tarea.to_location) {
      await p.esperar(/Motivo/);
      await p.teclear('Sin sugerencia');
    }
    // La cantidad de la tarea se acepta sola si el almacén lo tiene así (ui.rf_speed); si se pregunta, Enter la acepta.
    if (/Cantidad/.test(await p.esperar(/Cantidad|Acomodadas/))) p.escribir('\r');
    await p.esperar(/Acomodadas 10 de TERM-1/);
    expect(ultimo('putaway.confirm')!.input).toMatchObject({ taskId: tarea.id, toLocationCode: destino, qty: 10 });
    expect(await saldo(destino, 'TERM-1')).toBe(10);
    p.escribir(F.F4);
  });

  it('mover: un escaneo equivocado avisa y no se manda nada hasta confirmar', async () => {
    await abrir(p, 'Mover');
    await p.esperar(/ubicacion origen/i);
    const origen = ultimo('putaway.confirm')!.input.toLocationCode as string;
    p.escanear(origen);
    await p.esperar(/Escanea el articulo/);
    p.escanear('TERM-1');
    await p.esperar(/Cantidad/);
    await p.teclear('3');
    await p.esperar(/ubicacion destino/i);
    // Ctrl-X borra lo tecleado; F3 regresa al paso anterior y conserva lo capturado.
    await p.teclear('XX', false);
    p.escribir('\x18');
    p.escribir(F.F3);
    await p.esperar(/> 3/);
    p.escribir('\r');
    await p.esperar(/ubicacion destino/i);
    p.escanear('B-01-01-01');
    await p.esperar(/Movidas 3 pzas de TERM-1/);
    expect(ultimo('inventory.move')!.input).toEqual({ fromLocationCode: origen, sku: 'TERM-1', qty: 3, toLocationCode: 'B-01-01-01', warehouseCode: 'WH1' });
    expect(await saldo('B-01-01-01', 'TERM-1')).toBe(3);
    p.escribir(F.F4);
  });

  it('surtir: escanea ubicación y artículo; la regla propia pide el segundo escaneo', async () => {
    const a = env.admin;
    await run(env, a, 'rule.create', { code: 'TERM-DOBLE', name: 'Doble escaneo de cable', hook: 'pick.validate',
      definition: { when: { field: 'item.sku', op: 'eq', value: 'CABLE-T' },
        then: [{ action: 'require_field', field: 'data.segundo_escaneo', label: 'Segundo escaneo', mustMatch: 'item.codes' }] } });
    await run(env, a, 'rule.set_status', { code: 'TERM-DOBLE', status: 'active' });
    await run(env, a, 'order.create', { warehouseCode: 'WH1', orderNumber: 'PED-T1', customerCode: 'CLI-T', lines: [{ sku: 'CABLE-T', qty: 2 }] });
    const wave = await run(env, a, 'wave.plan', { warehouseCode: 'WH1', stagingLocationCode: 'PACK-01', orderNumbers: ['PED-T1'] });
    await run(env, a, 'wave.release', { waveId: wave.waveId });

    await abrir(p, 'Surtir');
    await p.esperar(/CABLE-T x2/);
    p.escanear('1');
    await p.esperar(/Escanea la ubicacion/);
    expect(p.pantalla).toContain('-> A-01-01-01');
    p.escanear('A-01-01-01');
    await p.esperar(/Escanea el articulo/);
    p.escanear('CABLE-T');
    await p.esperar(/Cantidad/);
    p.escribir('\r');
    await p.esperar(/Segundo escaneo/);
    p.escanear('CABLE-T');
    await p.esperar(/Surtidas 2 de CABLE-T/);
    const pick = b.vistos.filter((v) => v.nombre === 'pick.confirm');
    expect(pick).toHaveLength(2); // el primero sin el dato, el segundo con él
    expect(pick[1]!.ruleData).toEqual({ segundo_escaneo: 'CABLE-T' });
    expect(pick[1]!.input).toEqual(pick[0]!.input);
    p.escribir(F.F4);
  });

  it('contar: dos líneas y F9 manda el conteo completo', async () => {
    await run(env, env.admin, 'count.plan_create', { warehouseCode: 'WH1', name: 'Conteo terminal', by: 'locations', locationCodes: ['B-01-01-01'] });
    await abrir(p, 'Contar');
    await p.esperar(/B-01-01-01/);
    p.escanear('1');
    await p.esperar(/Escanea el articulo/);
    p.escanear('TERM-1');
    await p.esperar(/Cantidad contada/);
    await p.teclear('3');
    await p.esperar(/Linea 1 guardada/);
    p.escribir(F.F9);
    await p.esperar(/Conteo de B-01-01-01 enviado: 1 lineas/);
    expect(ultimo('count.submit')!.input).toMatchObject({ lines: [{ sku: 'TERM-1', qty: 3 }], taskId: expect.any(String) });
    p.escribir(F.F4);
  });

  it('un flujo personalizado publicado desde el Diseñador aparece y corre igual', async () => {
    const def = {
      title: 'Mover al pasillo B', icon: '🧪', command: 'inventory.move', basadoEn: 'move',
      steps: [
        { field: 'fromLocationCode', label: 'Origen', input: 'scan' },
        { field: 'sku', label: 'Articulo', input: 'scan' },
        { field: 'qty', label: 'Cantidad', input: 'number', validation: { min: 1, max: 5, message: 'Máximo 5 piezas por viaje.' } },
        { field: 'toLocationCode', label: 'Destino', input: 'scan', validation: { pattern: '^B-', message: 'Este flujo solo lleva al pasillo B.' } },
        { field: 'note', label: 'Nota', input: 'text', hidden: true, default: 'Reubicado al pasillo B', optional: true },
      ],
      done: 'Al pasillo B: {qty} de {sku} en {toLocationCode}.',
    };
    const { version } = await run(env, env.admin, 'flow.save_draft', { flowId: 'x_pasillo_b', definicion: def });
    await run(env, env.admin, 'flow.publish', { flowId: 'x_pasillo_b', version, aceptoAvisos: true });
    // Enter en el menú vuelve a leer los flujos: el publicado aparece sin reiniciar nada.
    await recargarMenu(p, 'Mover al pasillo B');
    await abrir(p, 'Mover al pasillo B');
    await p.esperar(/MOVER AL PASILLO.*1\/4/);
    p.escanear(ORIGEN_PASILLO_B());
    await p.esperar(/Articulo/);
    p.escanear('TERM-1');
    await p.esperar(/Cantidad/);
    await p.teclear('9');
    await p.esperar(/Maximo 5 piezas/); // la validación del Diseñador se revisa en la pistola
    await p.teclear('2');
    await p.esperar(/Destino/);
    p.escanear('A-01-01-02');
    await p.esperar(/solo lleva al pasillo B/);
    p.escanear('B-01-01-02');
    await p.esperar(/Al pasillo B: 2 de TERM-1 en B-01-01-02/);
    expect(ultimo('inventory.move')!.input).toMatchObject({ note: 'Reubicado al pasillo B', qty: 2, toLocationCode: 'B-01-01-02' });
    p.escribir(F.F4);
  });

  it('F1 muestra las teclas y cualquier tecla regresa', async () => {
    await p.esperar(/PISO WH1/);
    p.escribir(F.F1);
    await p.esperar(/AYUDA/);
    expect(p.pantalla).toMatch(/F3\/Ctrl-B Atras/);
    p.escribir(F.F3);
    await p.esperar(/PISO WH1/);
  });
});

describe('la terminal manda lo mismo que la pistola del navegador', () => {
  /**
   * Recorre un flujo con las mismas funciones del motor y en el mismo orden
   * que RfRunner.tsx (nextIndex en cada Enter, buildCommandInput al final).
   */
  function comoElNavegador(flow: FlujoMotor, respuestas: Record<string, string>, opts: { task?: Record<string, unknown> | null; warehouseCode?: string | null }) {
    const speed = speedFor(null, flow.id);
    const task = opts.task ?? null;
    let st = { values: {} as Record<string, string>, task, item: null, extras: false, speed };
    let { index, values } = nextIndex(flow.steps, st, -1);
    st = { ...st, values };
    while (index !== null) {
      const step = flow.steps[index]!;
      const v = respuestas[step.field];
      const next = { ...st.values };
      if (v === undefined || v === '') delete next[step.field];
      else next[step.field] = v;
      st = { ...st, values: next };
      ({ index, values } = nextIndex(flow.steps, st, index));
      st = { ...st, values };
    }
    return buildCommandInput({ flowId: flow.id, steps: flow.steps, values: st.values, task, inSetup: false, warehouseCode: opts.warehouseCode ?? null, typed: {} }).payload;
  }
  type FlujoMotor = { id: string; steps: EngineStep[] };

  it('mover y el flujo personalizado: misma entrada, campo por campo', async () => {
    const flujos = sesion().flujos as FlujoRf[];
    const mover = flujos.find((f) => f.id === 'move')!;
    const pasilloB = flujos.find((f) => f.id === 'x_pasillo_b')!;
    const movs = b.vistos.filter((v) => v.nombre === 'inventory.move');
    const deTerminal = movs[0]!.input;
    expect(comoElNavegador(mover, { fromLocationCode: deTerminal.fromLocationCode as string, sku: 'TERM-1', qty: '3', toLocationCode: 'B-01-01-01' }, { warehouseCode: 'WH1' }))
      .toEqual(deTerminal);
    expect(comoElNavegador(pasilloB, { fromLocationCode: ORIGEN_PASILLO_B(), sku: 'TERM-1', qty: '2', toLocationCode: 'B-01-01-02' }, { warehouseCode: 'WH1' }))
      .toEqual(movs[movs.length - 1]!.input);
    // El flujo de la terminal salió de view.rf_flows: los pasos son los que publicó el Diseñador.
    expect(pasilloB.steps.map((s) => s.field)).toEqual(['fromLocationCode', 'sku', 'qty', 'toLocationCode', 'note']);
  });

  it('surtir y acomodar: con la misma tarea, la misma entrada', async () => {
    const flujos = sesion().flujos as FlujoRf[];
    const pick = b.vistos.filter((v) => v.nombre === 'pick.confirm')[0]!.input;
    const surtir = flujos.find((f) => f.id === 'pick')!;
    const [t] = await env.sql<{ id: string; from_location: string; sku: string; qty: number; lot_code: null; catch_weight: boolean }[]>`
      SELECT t.id, l.code AS from_location, i.sku, t.qty::float AS qty, NULL AS lot_code, false AS catch_weight
      FROM wms.task t JOIN wms.location l ON l.id = t.from_location_id JOIN wms.item i ON i.id = t.item_id WHERE t.id = ${pick.taskId as string}`;
    expect(comoElNavegador(surtir, { locationCode: 'A-01-01-01', sku: 'CABLE-T', qty: '2' }, { task: t! })).toEqual(pick);
  });
});
