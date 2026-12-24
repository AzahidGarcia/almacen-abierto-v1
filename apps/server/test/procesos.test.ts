// Diseñador de PROCESOS del sistema (recepción, acomodo, conteo, surtido y
// embarque, reabasto, devoluciones, traspasos e integraciones).
//
// Primero la validación sin base de datos (un caso por cada tipo de problema),
// luego guardar, publicar, volver atrás y permisos con la base, y al final el
// EFECTO REAL: lo publicado cambia lo que hace la operación (inspección de
// calidad, acomodo detenido, conteos por evento, inspección de devoluciones).
// Lógica en src/modules/process-design.ts, processes.ts y process-gates.ts.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServices } from '../src/modules/index.js';
import { hasPermission } from '../src/core/authz.js';
import { PROCESS_COMMANDS } from '../src/core/custom-rules-schema.js';
import { DEFAULT_ROLES } from '../src/modules/security.js';
import { commandInfo } from '../src/modules/flows.js';
import {
  KNOWN_EVENTS, PROCESSES, factoryDefinition, processById, processDoc, validateProcess,
  type ProcessDefinition, type ProcessValidationContext,
} from '../src/modules/process-design.js';
import { stageOn, triggerOn } from '../src/modules/process-gates.js';
import { listSourceFiles, scanEmits } from '../src/docs/referencia.js';
import { aplicar, exportar } from '../src/entorno/paquete.js';
import type { CommandContext } from '../src/core/types.js';
import { basicWarehouse, createTestEnv, makeUser, otherOrg, query, run, type TestEnv } from './helpers.js';

const registry = createServices(null as never).registry;
const fab = (id: string): ProcessDefinition => structuredClone(factoryDefinition(processById(id)!));
const ctxWith = (over: Partial<ProcessValidationContext> = {}): ProcessValidationContext => ({
  command: (n) => commandInfo(registry, n),
  roles: DEFAULT_ROLES.map((r) => ({ code: r.code, permissions: r.permissions })),
  hasPermission,
  codigos: { clases: new Set(['FARMA', 'FRIO']), propietarios: new Set(['DEMO', 'OTRO']), zonas: new Set(['STO']) },
  rules: [],
  processCommands: PROCESS_COMMANDS,
  ...over,
});
/** Códigos de los problemas de un nivel. */
const codes = (v: { problemas: { nivel: string; codigo: string }[] }, nivel: 'error' | 'aviso' = 'error') =>
  v.problemas.filter((p) => p.nivel === nivel).map((p) => p.codigo);
const stage = (def: ProcessDefinition, id: string) => def.etapas.find((s) => s.id === id)!;

describe('process.validate: un caso por tipo de problema', () => {
  it('los procesos de fábrica pasan sin errores (solo avisan de eventos sin consumidor)', () => {
    expect(PROCESSES.map((p) => p.nombre)).toEqual(['Recepción', 'Acomodo', 'Conteo cíclico', 'Surtido y embarque', 'Reabasto', 'Devoluciones', 'Traspasos', 'Integraciones y eventos']);
    for (const p of PROCESSES) {
      const v = validateProcess(p.id, factoryDefinition(p), ctxWith());
      expect(codes(v), `${p.id}: ${v.problemas.map((x) => x.mensaje).join(' | ')}`).toEqual([]);
      expect(codes(v, 'aviso').filter((c) => c !== 'evento_sin_consumidor')).toEqual([]);
      expect(v.mermaid).toContain('flowchart TD');
    }
  });

  it('cada comando del catálogo existe y cada evento lo emite el código de verdad', () => {
    for (const p of PROCESSES) {
      for (const s of p.etapas) for (const c of s.comandos) expect(registry.getCommand(c), `${p.id}.${s.id}: ${c}`).toBeTruthy();
    }
    // KNOWN_EVENTS sale de los ctx.emit() del código: si alguien agrega un evento, esta prueba lo pide.
    const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
    const registered = new Set([...registry.describe().commands.map((c) => c.name), ...registry.describe().queries.map((q) => q.name)]);
    const emitted = [...new Set(scanEmits(listSourceFiles(src), registered).map((e) => e.event))].sort();
    expect([...KNOWN_EVENTS].sort()).toEqual(emitted);
  });

  it('etapa obligatoria quitada o apagada', () => {
    const def = fab('recepcion');
    def.etapas = def.etapas.filter((s) => s.id !== 'recibir');
    expect(codes(validateProcess('recepcion', def, ctxWith()))).toContain('etapa_obligatoria');
    const off = fab('recepcion');
    stage(off, 'cerrar').activa = false;
    expect(validateProcess('recepcion', off, ctxWith()).problemas.find((p) => p.codigo === 'etapa_obligatoria')).toMatchObject({ elemento: 'cerrar' });
  });

  it('orden imposible: embarcar antes de surtir', () => {
    const def = fab('surtido_embarque');
    const ship = def.etapas.findIndex((s) => s.id === 'embarcar');
    const [e] = def.etapas.splice(ship, 1);
    def.etapas.splice(1, 0, e!);
    const v = validateProcess('surtido_embarque', def, ctxWith());
    expect(v.problemas.find((p) => p.codigo === 'orden_imposible')).toMatchObject({ elemento: 'embarcar' });
    expect(v.problemas.find((p) => p.codigo === 'orden_imposible')!.mensaje).toMatch(/Embarcar.*no puede ir antes de/);
  });

  it('comando que no existe, etapa desconocida y comandos de fábrica cambiados', () => {
    const def = fab('acomodo');
    def.etapas.push({ id: 'x_foto', nombre: 'Tomar foto', comandos: ['camara.disparar'], activa: true });
    def.etapas.push({ id: 'inventada', nombre: 'Inventada', comandos: ['putaway.confirm'], activa: true });
    stage(def, 'confirmar').comandos = ['putaway.confirm'];
    const v = validateProcess('acomodo', def, ctxWith());
    expect(codes(v)).toEqual(expect.arrayContaining(['comando_no_existe', 'etapa_desconocida', 'comandos_fijos']));
  });

  it('rol que no existe o que no puede ejecutar los comandos de su etapa', () => {
    const def = fab('surtido_embarque');
    stage(def, 'embarcar').rol = 'operator';
    stage(def, 'surtir').rol = 'montacarguista';
    const v = validateProcess('surtido_embarque', def, ctxWith());
    expect(v.problemas.find((p) => p.codigo === 'rol_sin_permiso')).toMatchObject({ elemento: 'embarcar' });
    expect(v.problemas.find((p) => p.codigo === 'rol_no_existe')).toMatchObject({ elemento: 'surtir' });
  });

  it('ciclo entre etapas nuevas y etapa repetida', () => {
    const def = fab('reabasto');
    def.etapas.push(
      { id: 'x_a', nombre: 'Paso A', comandos: ['replenish.confirm'], activa: true, despuesDe: ['x_b'] },
      { id: 'x_b', nombre: 'Paso B', comandos: ['replenish.confirm'], activa: true, despuesDe: ['x_a'] },
    );
    def.etapas.push({ ...stage(def, 'urgente') });
    const v = validateProcess('reabasto', def, ctxWith());
    expect(codes(v)).toEqual(expect.arrayContaining(['ciclo', 'etapa_repetida']));
  });

  it('condición que nunca se cumple, que choca o que el sistema no evalúa', () => {
    const def = fab('recepcion');
    stage(def, 'inspeccion_calidad').condiciones = { clases: ['NO_EXISTE'] };
    stage(def, 'cita_anden').condiciones = { propietarios: [] };
    stage(def, 'recibir').condiciones = { clases: ['FARMA'] };
    stage(def, 'etiquetar_lpn').condiciones = { clases: ['FARMA'], propietarios: ['OTRO'] };
    const v = validateProcess('recepcion', def, ctxWith({ combinacionesVacias: new Set(['etiquetar_lpn']) }));
    expect(v.problemas.filter((p) => p.codigo === 'condicion_nunca').map((p) => p.elemento)).toEqual(['cita_anden', 'etiquetar_lpn', 'inspeccion_calidad']);
    expect(v.problemas.find((p) => p.codigo === 'condicion_choca')).toMatchObject({ elemento: 'recibir' });
    // El sistema no sabe la zona al decidir la inspección: no se deja aparentar.
    const zona = fab('recepcion');
    stage(zona, 'inspeccion_calidad').condiciones = { zonas: ['STO'] };
    expect(codes(validateProcess('recepcion', zona, ctxWith()))).toContain('condicion_sin_efecto');
  });

  it('aprobación que ningún comando pide', () => {
    const def = fab('traspasos');
    stage(def, 'enviar').aprobacion = true; // inventory.transfer_ship no pide aprobación
    stage(def, 'cerrar').aprobacion = true; // inventory.transfer_close sí
    const v = validateProcess('traspasos', def, ctxWith());
    expect(v.problemas.filter((p) => p.codigo === 'aprobacion_imposible').map((p) => p.elemento)).toEqual(['enviar']);
  });

  it('disparadores: duplicado, desconocido, con etapa apagada y fijo', () => {
    const def = fab('conteo_ciclico');
    def.disparadores.push({ id: 'evento_saldo_cero', activo: true });
    def.disparadores.push({ id: 'inventado', activo: true });
    def.disparadores.push({ id: 'x_avisar', activo: true, nombre: 'Avisar', etapa: 'contar', crea: 'Correo a supervisión' });
    def.disparadores.push({ id: 'x_avisar_otra', activo: true, nombre: 'Avisar 2', etapa: 'contar', crea: 'correo a supervisión' });
    stage(def, 'por_evento').activa = false;
    const v = validateProcess('conteo_ciclico', def, ctxWith());
    expect(codes(v)).toEqual(expect.arrayContaining(['disparador_duplicado', 'disparador_desconocido', 'disparador_sin_etapa']));
    expect(v.problemas.filter((p) => p.codigo === 'disparador_duplicado').map((p) => p.elemento)).toEqual(['evento_saldo_cero', 'x_avisar_otra']);
    const fijo = fab('recepcion');
    fijo.disparadores[0]!.etapa = 'cerrar';
    expect(codes(validateProcess('recepcion', fijo, ctxWith()))).toContain('disparador_fijo');
  });

  it('eventos: desconocido es error; sin consumidor es aviso (salvo webhook o consumidor anotado)', () => {
    const def = fab('traspasos');
    def.eventos.push({ evento: 'traspaso.teletransportado' });
    expect(codes(validateProcess('traspasos', def, ctxWith()))).toContain('evento_desconocido');
    expect(codes(validateProcess('traspasos', fab('traspasos'), ctxWith()), 'aviso')).toEqual(['evento_sin_consumidor']);
    const leido = fab('traspasos');
    leido.eventos = leido.eventos.map((e) => ({ ...e, consumidor: 'ERP por webhook' }));
    expect(codes(validateProcess('traspasos', leido, ctxWith()), 'aviso')).toEqual([]);
    expect(codes(validateProcess('traspasos', fab('traspasos'), ctxWith({ webhookEvents: new Set(['*']) })), 'aviso')).toEqual([]);
  });

  it('choque con un ajuste guardado y con reglas propias; apagar un control avisa', () => {
    const def = fab('recepcion');
    stage(def, 'inspeccion_calidad').activa = false;
    const clash = validateProcess('recepcion', def, ctxWith({ encendidoPorAjuste: { 'recepcion.inspeccion_calidad': ['clase FARMA (inbound.qa_inspection)'] } }));
    expect(clash.problemas.find((p) => p.codigo === 'choque_ajuste')!.mensaje).toContain('clase FARMA');
    const ok = validateProcess('recepcion', def, ctxWith({ rules: [{ code: 'R1', name: 'Lote obligatorio', hook: 'receive.validate', status: 'active' }] }));
    expect(codes(ok)).toEqual([]);
    expect(codes(ok, 'aviso')).toEqual(expect.arrayContaining(['control_apagado']));
    const rules = fab('surtido_embarque');
    stage(rules, 'empacar').activa = false;
    const vr = validateProcess('surtido_embarque', rules, ctxWith({ rules: [{ code: 'R2', name: 'Caja completa', hook: 'pack.validate', status: 'active' }] }));
    expect(codes(vr, 'aviso')).toContain('regla_sin_efecto');
    // Un disparador cableado apagado con el ajuste que lo enciende también choca.
    const t = fab('conteo_ciclico');
    t.disparadores.find((x) => x.id === 'evento_bajo_minimo')!.activo = false;
    expect(codes(validateProcess('conteo_ciclico', t, ctxWith({ encendidoPorAjuste: { 'conteo_ciclico.evento_bajo_minimo': ['almacén WH1 (count.event_triggers)'] } })))).toContain('choque_ajuste');
  });

  it('otra versión guardada mientras se editaba y formato inválido', () => {
    expect(codes(validateProcess('recepcion', fab('recepcion'), ctxWith({ baseVersion: 1, latestVersion: 3 })), 'aviso')).toContain('version_nueva');
    expect(codes(validateProcess('recepcion', { etapas: [] }, ctxWith()))).toEqual(['formato']);
    expect(codes(validateProcess('nada', fab('recepcion'), ctxWith()))).toEqual(['proceso_desconocido']);
  });

  it('el diagrama y la documentación dicen qué está apagado y qué solo documenta', () => {
    const def = fab('recepcion');
    stage(def, 'inspeccion_calidad').activa = false;
    const v = validateProcess('recepcion', def, ctxWith());
    expect(v.mermaid).toMatch(/-\.->\|apagada\| e\d/);
    expect(v.mermaid).toContain('apagada');
    expect(v.efectos.find((e) => e.elemento === 'inspeccion_calidad')).toMatchObject({ real: true });
    expect(v.efectos.find((e) => e.elemento === 'cita_anden')).toMatchObject({ real: false });
    const md = processDoc(processById('recepcion')!, def);
    expect(md).toContain('```mermaid');
    expect(md).toContain('Solo documenta');
  });
});

describe('versiones de procesos con la base', () => {
  let env: TestEnv;
  let sup: CommandContext['actor'];
  let op: CommandContext['actor'];
  const W = 'WH1';
  const setting = (key: string, scopeKind: string, value: unknown, scopeCode?: string) => run(env, env.admin, 'setting.set', { key, scopeKind, scopeCode, value });
  const clear = (key: string, scopeKind: string, scopeCode?: string) => run(env, env.admin, 'setting.clear', { key, scopeKind, scopeCode });
  /** Guarda y publica (aceptando avisos). */
  const publish = async (processId: string, definicion: ProcessDefinition, warehouseCode?: string) => {
    const { version } = await run(env, env.admin, 'process.save_draft', { processId, definicion, warehouseCode });
    return run(env, env.admin, 'process.publish', { processId, version, warehouseCode, aceptoAvisos: true });
  };
  const receive = async (sku: string) => {
    const rec = await run(env, op, 'receipt.open', { warehouseCode: W, dockLocationCode: 'REC-01' });
    return run(env, op, 'receipt.receive_line', { receiptId: rec.receiptId, sku, qty: 4, ...(sku === 'MED' ? { lotCode: 'M1', expiryDate: '2099-01-01' } : {}) });
  };

  beforeAll(async () => {
    env = await createTestEnv();
    await basicWarehouse(env, W);
    await basicWarehouse(env, 'WH2');
    const a = env.admin;
    await run(env, a, 'location.create', { warehouseCode: W, zoneCode: 'DOCK', code: 'QC-01', role: 'quarantine' });
    await run(env, a, 'zone.create', { warehouseCode: W, code: 'RET', name: 'Devoluciones', kind: 'staging' });
    await run(env, a, 'location.create', { warehouseCode: W, zoneCode: 'RET', code: 'DEV-01', role: 'returns' });
    await run(env, a, 'item_class.create', { code: 'FARMA', name: 'Farmacia' });
    await run(env, a, 'item.create', { sku: 'TOR', description: 'Tornillo' });
    await run(env, a, 'item.create', { sku: 'MED', description: 'Medicamento', itemClassCode: 'FARMA', lotControlled: true, expiryControlled: true });
    sup = await makeUser(env, 'proc_sup', ['supervisor']);
    op = await makeUser(env, 'proc_op', ['operator']);
  });
  afterAll(async () => env?.close());

  const row = async (id: string, warehouseCode?: string) => {
    const out = await query<{ procesos: { id: string; origen: string; version: number | null; borrador: number | null; definicion: ProcessDefinition; markdown: string }[] }>(env, env.admin, 'view.processes', { warehouseCode });
    return out.procesos.find((p) => p.id === id)!;
  };

  it('guardar borrador no cambia nada; publicar sí, y la documentación se regenera', async () => {
    const def = fab('recepcion');
    stage(def, 'inspeccion_calidad').activa = false;
    const v = await run(env, env.admin, 'process.validate', { processId: 'recepcion', definicion: def });
    expect(v.ok).toBe(true);
    expect(v.mermaid).toContain('flowchart TD');
    const draft = await run(env, env.admin, 'process.save_draft', { processId: 'recepcion', definicion: def, nota: 'Sin inspección' });
    expect(draft.version).toBe(1);
    expect(await row('recepcion')).toMatchObject({ origen: 'fabrica', version: null, borrador: 1 });
    // Con avisos (control apagado, eventos sin consumidor) hay que aceptarlos.
    await expect(run(env, env.admin, 'process.publish', { processId: 'recepcion', version: 1 })).rejects.toThrow(/avisos? que revisar/);
    const pub = await run(env, env.admin, 'process.publish', { processId: 'recepcion', version: 1, aceptoAvisos: true });
    expect(pub).toMatchObject({ processId: 'recepcion', version: 1, retirada: null });
    expect(await row('recepcion')).toMatchObject({ origen: 'organizacion', version: 1 });
    const versions = await query(env, env.admin, 'view.process_versions', { processId: 'recepcion' });
    expect(versions[0]).toMatchObject({ version: 1, status: 'published' });
    expect(versions[0].documentacion).toContain('```mermaid');
    const [ev] = await env.sql`SELECT payload FROM wms.outbox_event WHERE event_type = 'process.published' ORDER BY id DESC LIMIT 1`;
    expect(ev!.payload).toMatchObject({ processId: 'recepcion', version: 1 });
    // Regresar a fábrica para las demás pruebas.
    await run(env, env.admin, 'process.rollback', { processId: 'recepcion', motivo: 'Volver a lo de fábrica' });
    expect(await row('recepcion')).toMatchObject({ origen: 'fabrica', version: null });
  });

  it('no guarda con errores y los señala', async () => {
    const def = fab('surtido_embarque');
    def.etapas = def.etapas.filter((s) => s.id !== 'surtir');
    await expect(run(env, env.admin, 'process.save_draft', { processId: 'surtido_embarque', definicion: def })).rejects.toMatchObject({
      message: expect.stringMatching(/obligatoria «Surtir»/),
    });
  });

  it('choque con un ajuste guardado: no deja publicar un control apagado que el ajuste pide', async () => {
    await setting('inbound.qa_inspection', 'item_class', { required: true, sampleMode: 'fixed', sampleValue: 1 }, 'FARMA');
    const def = fab('recepcion');
    stage(def, 'inspeccion_calidad').activa = false;
    const v = await run(env, env.admin, 'process.validate', { processId: 'recepcion', definicion: def });
    expect(v.problemas.find((p: { codigo: string }) => p.codigo === 'choque_ajuste').mensaje).toContain('clase FARMA');
    await expect(run(env, env.admin, 'process.save_draft', { processId: 'recepcion', definicion: def })).rejects.toThrow(/clase FARMA/);
    await clear('inbound.qa_inspection', 'item_class', 'FARMA');
  });

  it('efecto real: la etapa de inspección apagada gana sobre el ajuste y su condición se respeta', async () => {
    // De fábrica, con la política de calidad, MED entra retenido.
    await setting('inbound.qa_inspection', 'org', { required: true, sampleMode: 'fixed', sampleValue: 1 });
    expect((await receive('MED')).status).toBe('quarantine');
    await clear('inbound.qa_inspection', 'org');
    // Se publica la recepción con la inspección solo para la clase FARMA.
    const def = fab('recepcion');
    stage(def, 'inspeccion_calidad').condiciones = { clases: ['FARMA'] };
    await publish('recepcion', def);
    await setting('inbound.qa_inspection', 'org', { required: true, sampleMode: 'fixed', sampleValue: 1 });
    expect((await receive('MED')).status).toBe('quarantine');
    expect((await receive('TOR')).status).toBe('available'); // fuera de la condición: no se inspecciona
    // Validar ahora avisa que la condición limita al ajuste.
    const v = await run(env, env.admin, 'process.validate', { processId: 'recepcion', definicion: def });
    expect(v.problemas.map((p: { codigo: string }) => p.codigo)).toContain('condicion_limita_ajuste');
    await clear('inbound.qa_inspection', 'org');
    // Apagada: ni la política la vuelve a pedir (si alguien pone el ajuste después, manda el proceso).
    const off = fab('recepcion');
    stage(off, 'inspeccion_calidad').activa = false;
    await publish('recepcion', off);
    await setting('inbound.qa_inspection', 'org', { required: true, sampleMode: 'fixed', sampleValue: 1 });
    expect((await receive('MED')).status).toBe('available');
    await clear('inbound.qa_inspection', 'org');
    await run(env, env.admin, 'process.rollback', { processId: 'recepcion', motivo: 'Volver a lo de fábrica' });
  });

  it('efecto real: sin "Acomodo listo al recibir" las tareas quedan detenidas para supervisión', async () => {
    expect((await receive('TOR')).putawayHeld).toBe(false);
    const def = fab('recepcion');
    def.disparadores.find((t) => t.id === 'acomodo_al_recibir')!.activo = false;
    await publish('recepcion', def);
    const l = await receive('TOR');
    expect(l.putawayHeld).toBe(true);
    await expect(run(env, op, 'putaway.confirm', { taskId: l.putawayTaskId, toLocationCode: l.suggestedLocation })).rejects.toThrow(/supervisor/);
    await run(env, env.admin, 'process.rollback', { processId: 'recepcion', motivo: 'Volver a lo de fábrica' });
    expect((await receive('TOR')).putawayHeld).toBe(false);
  });

  it('efecto real: un disparador de conteo apagado ya no crea conteos; lo pedido a mano sí', async () => {
    const zero = await run(env, sup, 'count.trigger', { warehouseCode: W, locationCode: 'A-01-01-01', event: 'zero_balance' });
    expect(zero.created).toBe(true);
    const def = fab('conteo_ciclico');
    def.disparadores.find((t) => t.id === 'evento_saldo_cero')!.activo = false;
    await publish('conteo_ciclico', def);
    expect(await run(env, sup, 'count.trigger', { warehouseCode: W, locationCode: 'A-01-01-02', event: 'zero_balance' })).toMatchObject({ created: false, reason: 'disabled' });
    expect((await run(env, sup, 'count.trigger', { warehouseCode: W, locationCode: 'A-01-01-02', event: 'below_min' })).created).toBe(true);
    expect((await run(env, sup, 'count.trigger', { warehouseCode: W, locationCode: 'A-01-02-01', event: 'manual' })).created).toBe(true);
    await run(env, env.admin, 'process.rollback', { processId: 'conteo_ciclico', motivo: 'Volver a lo de fábrica' });
  });

  it('efecto real: devoluciones sin inspección regresan directo a disponible', async () => {
    await setting('returns.allow_without_rma', 'warehouse', true, W);
    const line = async () => {
      const rec = await run(env, op, 'rma.receive_open', { warehouseCode: W, locationCode: 'DEV-01', reason: 'Llegó sin papeles' });
      return run(env, op, 'rma.receive_line', { returnReceiptId: rec.returnReceiptId, sku: 'TOR', qty: 1 });
    };
    expect((await line()).status).toBe('quarantine');
    const def = fab('devoluciones');
    stage(def, 'inspeccion').activa = false;
    await publish('devoluciones', def);
    expect((await line()).status).toBe('available');
    await run(env, env.admin, 'process.rollback', { processId: 'devoluciones', motivo: 'Volver a lo de fábrica' });
    await clear('returns.allow_without_rma', 'warehouse', W);
  });

  it('el almacén manda sobre la organización, y sin versión vale lo de fábrica', async () => {
    const org = fab('surtido_embarque');
    stage(org, 'sello').activa = false;
    await publish('surtido_embarque', org);
    const own = fab('surtido_embarque');
    await publish('surtido_embarque', own, 'WH2');
    const gate = (warehouseCode: string) => env.sql.begin(async (tx) => {
      const [w] = await tx<{ id: string }[]>`SELECT id FROM wms.warehouse WHERE code = ${warehouseCode}`;
      const ctx = { tx, orgId: env.orgId } as unknown as CommandContext;
      return { sello: await stageOn(ctx, w!.id, 'surtido_embarque', 'sello'), etiqueta: await triggerOn(ctx, w!.id, 'surtido_embarque', 'etiqueta_al_cerrar_caja') };
    });
    expect(await gate('WH1')).toEqual({ sello: false, etiqueta: true });
    expect(await gate('WH2')).toEqual({ sello: true, etiqueta: true });
    expect(await row('surtido_embarque', 'WH2')).toMatchObject({ origen: 'almacen' });
    await run(env, env.admin, 'process.rollback', { processId: 'surtido_embarque', warehouseCode: 'WH2', motivo: 'Volver a lo de la organización' });
    expect(await gate('WH2')).toEqual({ sello: false, etiqueta: true });
    // Volver a una versión vieja la publica otra vez como versión nueva.
    const back = await run(env, env.admin, 'process.rollback', { processId: 'surtido_embarque', toVersion: 1, motivo: 'Probar la vuelta' });
    expect(back).toMatchObject({ desde: 1, version: 2, retirada: 1 });
    await run(env, env.admin, 'process.rollback', { processId: 'surtido_embarque', motivo: 'Volver a lo de fábrica' });
    expect(await gate('WH1')).toEqual({ sello: true, etiqueta: true });
  });

  it('permisos: operación no diseña; supervisión ve pero no publica; el chatbot no puede publicar', async () => {
    await expect(run(env, op, 'process.save_draft', { processId: 'acomodo', definicion: fab('acomodo') })).rejects.toThrow(/permiso/i);
    await expect(query(env, op, 'view.processes', {})).rejects.toThrow(/permiso/i);
    const vista = await query(env, sup, 'view.processes', {});
    expect(vista.procesos).toHaveLength(8);
    await expect(run(env, sup, 'process.validate', { processId: 'acomodo', definicion: fab('acomodo') })).rejects.toThrow(/permiso/i);
    await expect(run(env, sup, 'process.publish', { processId: 'acomodo', version: 1 })).rejects.toThrow(/permiso/i);
    const { proposableCommands } = await import('../src/modules/ai.js');
    const names = proposableCommands(env.services, env.admin).map((c) => c.name);
    expect(names).toContain('process.save_draft');
    expect(names).not.toContain('process.publish');
    expect(names).not.toContain('process.rollback');
  });

  it('viaja a otro ambiente con el paquete de configuración y otra organización no lo ve', async () => {
    const def = fab('traspasos');
    def.eventos = def.eventos.map((e) => ({ ...e, consumidor: 'ERP' }));
    await publish('traspasos', def);
    const paquete = await exportar(env.sql, env.orgId, { secciones: ['disenos'] });
    const procesos = paquete.secciones.disenos!.filter((r) => r.kind === 'process');
    expect(procesos.map((r) => r.key)).toEqual(['traspasos']);
    const destino = await otherOrg(env, 'DESTPROC');
    expect(await query(env, destino, 'view.process_versions', { processId: 'traspasos' })).toEqual([]);
    const inf = await aplicar(env.services, destino, { ...paquete, secciones: { disenos: procesos } });
    expect(inf).toMatchObject({ aplicado: true, resumen: { nuevos: 1, conflictos: 0 } });
    const vista = await query(env, destino, 'view.processes', {});
    expect(vista.procesos.find((p: { id: string }) => p.id === 'traspasos')).toMatchObject({ origen: 'organizacion', version: 1 });
  });
});
