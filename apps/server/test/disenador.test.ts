// Diseñador de flujos de la pistola, comandos compuestos (macros) y textos de comandos.
//
// Primero la validación sin base de datos (un caso por cada tipo de problema),
// luego guardar, publicar y volver atrás con la base, y que la pistola use lo
// publicado (view.rf_flows). Lógica en src/modules/flow-design.ts, flows.ts y
// command-designs.ts.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServices } from '../src/modules/index.js';
import { BASE_FLOWS } from '../src/modules/ui.js';
import {
  buildGraph, definitionOf, graphReach, rehearse, toMermaid, validateFlow, type FlowDefinition, type RuleInfo, type ValidationContext,
} from '../src/modules/flow-design.js';
import { commandInfo } from '../src/modules/flows.js';
import { validateMacro } from '../src/modules/command-designs.js';
import { PROCESS_COMMANDS } from '../src/core/custom-rules-schema.js';
import { aplicar, exportar } from '../src/entorno/paquete.js';
import { basicWarehouse, createTestEnv, makeUser, otherOrg, query, run, type TestEnv } from './helpers.js';

const registry = createServices(null as never).registry;
const base = (id: string) => definitionOf(BASE_FLOWS.find((f) => f.id === id)!);
const ctxWith = (over: Partial<ValidationContext> = {}): ValidationContext => ({
  command: (n) => commandInfo(registry, n), rules: [], processCommands: PROCESS_COMMANDS, ...over,
});
/** Códigos de los problemas de un nivel. */
const codes = (v: { problemas: { nivel: string; codigo: string }[] }, nivel: 'error' | 'aviso' = 'error') =>
  v.problemas.filter((p) => p.nivel === nivel).map((p) => p.codigo);

describe('flow.validate: un caso por tipo de problema', () => {
  it('los flujos de fábrica pasan sin errores', () => {
    for (const f of BASE_FLOWS) {
      const v = validateFlow(f.id, definitionOf(f), ctxWith());
      expect(codes(v), `${f.id}: ${v.problemas.map((p) => p.mensaje).join(' | ')}`).toEqual([]);
    }
  });

  it('falta un campo obligatorio del comando', () => {
    const def = base('move');
    def.steps = def.steps.filter((s) => s.field !== 'toLocationCode');
    const v = validateFlow('move', def, ctxWith());
    expect(v.ok).toBe(false);
    expect(v.problemas.find((p) => p.codigo === 'falta_obligatorio')).toMatchObject({ paso: 'toLocationCode' });
  });

  it('un obligatorio no se puede saltar sin valor sugerido', () => {
    const def = base('move');
    def.steps.find((s) => s.field === 'qty')!.optional = true;
    expect(codes(validateFlow('move', def, ctxWith()))).toContain('obligatorio_saltable');
  });

  it('un campo que el comando no conoce', () => {
    const def = base('move');
    def.steps.push({ field: 'carrito', label: 'Carrito', input: 'scan', optional: true });
    const v = validateFlow('move', def, ctxWith());
    expect(v.problemas.find((p) => p.codigo === 'campo_desconocido')).toMatchObject({ paso: 'carrito', indice: 5 });
  });

  it('un campo que llena la pistola sola no lleva paso', () => {
    const def = base('move');
    def.steps.unshift({ field: 'warehouseCode', label: 'Almacén', input: 'scan' });
    expect(codes(validateFlow('move', def, ctxWith()))).toContain('campo_automatico');
  });

  it('paso repetido', () => {
    const def = base('move');
    def.steps.push({ ...def.steps[0]! });
    expect(codes(validateFlow('move', def, ctxWith()))).toContain('paso_repetido');
  });

  it('tipo distinto al de la entrada zod del comando', () => {
    const def = base('move');
    def.steps.find((s) => s.field === 'qty')!.input = 'text';
    expect(codes(validateFlow('move', def, ctxWith()))).toContain('tipo_distinto');
  });

  it('opción que el comando no acepta y valor sugerido inválido', () => {
    const def = base('yard_check_in');
    def.steps.find((s) => s.field === 'loadState')!.options = ['loaded', 'medio'];
    def.steps.find((s) => s.field === 'kind')!.default = 'bicicleta';
    const v = validateFlow('yard_check_in', def, ctxWith());
    expect(codes(v)).toEqual(expect.arrayContaining(['opcion_invalida', 'sugerido_invalido']));
  });

  it('validación del paso: patrón mal escrito, rango imposible y más amplio que el comando', () => {
    const def = base('move');
    def.steps[0]!.validation = { pattern: '([A-' };
    def.steps.find((s) => s.field === 'qty')!.validation = { min: 10, max: 5 };
    const v = validateFlow('move', def, ctxWith());
    expect(codes(v)).toEqual(expect.arrayContaining(['patron_invalido', 'rango_imposible']));
    const def2 = base('move');
    def2.steps.find((s) => s.field === 'qty')!.validation = { min: -5, max: 100 };
    expect(codes(validateFlow('move', def2, ctxWith()), 'aviso')).toContain('rango_mas_amplio');
  });

  it('paso inalcanzable: su condición lee un dato que se captura después', () => {
    const def = base('receive');
    // damageReason depende de damagedQty>0; si va antes, nunca se cumple.
    const reason = def.steps.find((s) => s.field === 'damageReason')!;
    def.steps = [reason, ...def.steps.filter((s) => s !== reason)];
    const v = validateFlow('receive', def, ctxWith());
    expect(v.problemas.find((p) => p.codigo === 'paso_inalcanzable')).toMatchObject({ paso: 'damageReason', indice: 0 });
  });

  it('condición mal escrita y condición en un obligatorio', () => {
    const def = base('move');
    def.steps.find((s) => s.field === 'lotCode')!.showIf = 'item.color';
    def.steps.find((s) => s.field === 'qty')!.showIf = 'sku';
    expect(codes(validateFlow('move', def, ctxWith()))).toEqual(expect.arrayContaining(['condicion_invalida', 'condicion_obligatorio']));
  });

  it('ciclo sin salida y nodo inalcanzable en el diagrama', () => {
    const g = {
      nodes: [
        { id: 'inicio', kind: 'inicio' as const, label: 'Toca' }, { id: 'a', kind: 'paso' as const, label: 'A' },
        { id: 'b', kind: 'paso' as const, label: 'B' }, { id: 'suelto', kind: 'paso' as const, label: 'Suelto' },
        { id: 'salida', kind: 'salida' as const, label: 'Salir' },
      ],
      edges: [
        { from: 'inicio', to: 'a', kind: 'normal' as const }, { from: 'a', to: 'b', kind: 'normal' as const },
        { from: 'b', to: 'a', kind: 'repite' as const }, { from: 'suelto', to: 'salida', kind: 'normal' as const },
      ],
    };
    expect(graphReach(g)).toEqual({ unreachable: ['suelto', 'salida'], noExit: ['inicio', 'a', 'b'] });
    // Los flujos de fábrica no tienen ni lo uno ni lo otro.
    for (const f of BASE_FLOWS) expect(graphReach(buildGraph(f)), f.id).toEqual({ unreachable: [], noExit: [] });
  });

  it('no se quita un escaneo físico sin marcarlo', () => {
    const def = base('pick');
    def.steps.find((s) => s.field === 'locationCode')!.default = 'A-01-01';
    const v = validateFlow('pick', def, ctxWith());
    expect(v.problemas.find((p) => p.codigo === 'escaneo_fisico')).toMatchObject({ paso: 'locationCode' });
    def.escaneosQuitados = [{ field: 'locationCode', motivo: 'Surtido a ciegas de una sola ubicación por pasillo' }];
    const ok = validateFlow('pick', def, ctxWith());
    expect(codes(ok)).not.toContain('escaneo_fisico');
    expect(codes(ok, 'aviso')).toContain('escaneo_quitado');
  });

  it('avisa si sube la cuenta de pasos (rf-pasos)', () => {
    const def = base('move');
    def.steps.splice(3, 0, { field: 'note', label: 'Nota', input: 'text' } as FlowDefinition['steps'][number]);
    const v = validateFlow('move', def, ctxWith());
    expect(codes(v, 'aviso')).toContain('mas_pasos');
    const caso = v.pasos.find((p) => p.caso === 'Artículo sin lote')!;
    expect(caso.ahora.screens).toBe(caso.antes.screens + 1);
  });

  it('reglas propias: que existan, estén activas y su punto corresponda', () => {
    const rules: RuleInfo[] = [
      { code: 'R-SURTIR', name: 'x', hook: 'pick.validate', status: 'active' },
      { code: 'R-PAUSA', name: 'x', hook: 'location.validate', status: 'paused' },
      { code: 'R-VIEJA', name: 'x', hook: 'pick.validate', status: 'archived' },
      { code: 'R-ASIG', name: 'x', hook: 'allocation.order', status: 'active' },
    ];
    const def = base('move');
    def.reglas = ['R-SURTIR', 'R-PAUSA', 'R-VIEJA', 'R-ASIG', 'NO-EXISTE'];
    const v = validateFlow('move', def, ctxWith({ rules }));
    expect(codes(v)).toEqual(expect.arrayContaining(['regla_no_corresponde', 'regla_archivada', 'regla_desconocida']));
    expect(codes(v, 'aviso')).toContain('regla_inactiva');
    const pick = base('pick');
    pick.reglas = ['R-SURTIR'];
    expect(validateFlow('pick', pick, ctxWith({ rules })).ok).toBe(true);
  });

  it('choques: otra versión guardada, título repetido, variante y almacenes propios', () => {
    const def = base('move');
    def.title = 'Surtir';
    const v = validateFlow('move', def, ctxWith({
      baseVersion: 2, latestVersion: 3, hasVariant: true, warehousesWithOwn: ['WH9'],
      otherFlows: [{ id: 'pick', title: 'Surtir', command: 'pick.confirm' }],
    }));
    expect(codes(v)).toEqual(expect.arrayContaining(['version_nueva', 'titulo_repetido']));
    expect(codes(v, 'aviso')).toEqual(expect.arrayContaining(['variante_reemplazada', 'almacen_propio']));
  });

  it('comando: que exista, que no sea de administración y que reciba la tarea', () => {
    expect(codes(validateFlow('move', { ...base('move'), command: 'nada.existe' }, ctxWith()))).toContain('comando_desconocido');
    expect(codes(validateFlow('move', { ...base('move'), command: 'role.upsert' }, ctxWith()))).toContain('comando_no_permitido');
    expect(codes(validateFlow('pick', { ...base('pick'), command: 'inventory.move' }, ctxWith()))).toContain('comando_sin_tarea');
  });

  it('flujo nuevo: id x_… basado en uno de fábrica, con otro comando', () => {
    const def: FlowDefinition = {
      title: 'Mover a cuarentena', icon: '🧪', command: 'inventory.move', basadoEn: 'move',
      steps: [
        { field: 'fromLocationCode', label: 'Origen', input: 'scan' },
        { field: 'sku', label: 'Artículo', input: 'scan' },
        { field: 'qty', label: 'Cantidad', input: 'number', validation: { min: 1, max: 500 } },
        { field: 'toLocationCode', label: 'Destino', input: 'scan' },
        { field: 'status', label: 'Estado', input: 'choice', options: ['quarantine'], hidden: true, default: 'quarantine', optional: true },
      ],
    };
    const v = validateFlow('x_cuarentena', def, ctxWith());
    expect(codes(v), v.problemas.map((p) => p.mensaje).join(' | ')).toEqual([]);
    expect(validateFlow('nuevo', def, ctxWith()).problemas[0]?.codigo).toBe('flujo_desconocido');
    expect(codes(validateFlow('x_cuarentena', { ...def, basadoEn: undefined }, ctxWith()))).toContain('falta_base');
  });

  it('formato inválido', () => {
    expect(codes(validateFlow('move', { title: '', steps: [] }, ctxWith()))).toContain('formato');
  });

  it('el diagrama sale del motor: cambia si cambia el flujo', () => {
    const move = BASE_FLOWS.find((f) => f.id === 'move')!;
    const m = toMermaid(buildGraph(move));
    expect(m).toMatch(/^flowchart TD/);
    expect(m).toContain('¿el artículo maneja lote?');
    expect(m).toContain('Manda inventory.move');
    const sinLote = toMermaid(buildGraph({ ...move, steps: move.steps.filter((s) => s.field !== 'lotCode') }));
    expect(sinLote).not.toContain('maneja lote');
  });

  it('ensayo puro: qué pantallas se ven y qué se mandaría', () => {
    const pick = BASE_FLOWS.find((f) => f.id === 'pick')!;
    const out = rehearse(pick, { locationCode: 'A-01', sku: 'TOR-001' }, { qty: 1, lot_code: null });
    expect(out.pantallas.find((p) => p.field === 'qty')).toMatchObject({ como: 'sola', valor: '1' });
    expect(out.pantallas.find((p) => p.field === 'lotCode')).toMatchObject({ como: 'saltada' });
    expect(out.entrada).toEqual({ locationCode: 'A-01', sku: 'TOR-001', qty: 1 });
  });
});

describe('versiones de flujos con la base', () => {
  let env: TestEnv;
  const W = 'WH1';
  const nuevoMover = (): FlowDefinition => {
    const def = base('move');
    def.title = 'Mover (con nota)';
    // La nota va detrás de "Más datos": no sube los pasos del camino normal.
    def.steps.push({ field: 'note', label: 'Nota', input: 'text', optional: true, extra: true });
    return def;
  };

  beforeAll(async () => {
    env = await createTestEnv();
    await basicWarehouse(env, W);
    await basicWarehouse(env, 'WH2');
    await run(env, env.admin, 'item.create', { sku: 'TOR-001', description: 'Tornillo' });
    await run(env, env.admin, 'inventory.adjust', { warehouseCode: W, locationCode: 'A-01-01-01', sku: 'TOR-001', delta: 10, category: 'found', reasonCode: 'HALLAZGO' });
  });
  afterAll(async () => env?.close());

  const rfFlow = async (id: string, wh = W) => (await query<{ id: string; title: string; steps: { field: string }[] }[]>(env, env.admin, 'view.rf_flows', { warehouseCode: wh })).find((f) => f.id === id);

  it('guardar borrador no cambia la pistola; publicar sí, y la documentación se regenera', async () => {
    const v = await run(env, env.admin, 'flow.validate', { flowId: 'move', definicion: nuevoMover() });
    expect(v.ok).toBe(true);
    expect(v.mermaid).toContain('Nota');
    const draft = await run(env, env.admin, 'flow.save_draft', { flowId: 'move', definicion: nuevoMover(), nota: 'Nota opcional' });
    expect(draft.version).toBe(1);
    expect((await rfFlow('move'))!.title).toBe('Mover');
    await run(env, env.admin, 'flow.publish', { flowId: 'move', version: 1 });
    const live = await rfFlow('move');
    expect(live!.title).toBe('Mover (con nota)');
    expect(live!.steps.map((s) => s.field)).toContain('note');
    const doc = await query(env, env.admin, 'view.flow_doc', { flowId: 'move', warehouseCode: W });
    expect(doc).toMatchObject({ origen: 'organizacion', version: 1 });
    expect(doc.markdown).toContain('```mermaid');
    const [row] = await env.sql`SELECT doc_md FROM wms.design_version WHERE key = 'move' AND version = 1`;
    expect(row!.doc_md).toContain('Mover (con nota)');
  });

  it('no guarda con errores y señala el paso', async () => {
    const def = base('move');
    def.steps = def.steps.filter((s) => s.field !== 'sku');
    await expect(run(env, env.admin, 'flow.save_draft', { flowId: 'move', definicion: def })).rejects.toMatchObject({
      code: 'invalid', details: { problemas: expect.arrayContaining([expect.objectContaining({ codigo: 'falta_obligatorio', paso: 'sku' })]) },
    });
  });

  it('avisa si alguien guardó otra versión mientras se editaba', async () => {
    const v = await run(env, env.admin, 'flow.validate', { flowId: 'move', definicion: nuevoMover(), baseVersion: 0 });
    expect(v.problemas.map((p: { codigo: string }) => p.codigo)).toContain('version_nueva');
  });

  it('con avisos hay que aceptarlos para publicar', async () => {
    const def = nuevoMover();
    def.steps.splice(3, 0, { field: 'ownerCode', label: 'Dueño', input: 'scan', optional: true });
    const { version } = await run(env, env.admin, 'flow.save_draft', { flowId: 'move', definicion: def });
    await expect(run(env, env.admin, 'flow.publish', { flowId: 'move', version })).rejects.toThrow(/avisos? que revisar/);
    await run(env, env.admin, 'flow.publish', { flowId: 'move', version, aceptoAvisos: true });
    expect((await rfFlow('move'))!.steps.map((s) => s.field)).toContain('ownerCode');
  });

  it('el almacén puede tener su propio diseño y manda sobre el de la organización', async () => {
    const def = base('move');
    def.title = 'Mover WH2';
    const { version } = await run(env, env.admin, 'flow.save_draft', { flowId: 'move', definicion: def, warehouseCode: 'WH2' });
    await run(env, env.admin, 'flow.publish', { flowId: 'move', version, warehouseCode: 'WH2' });
    expect((await rfFlow('move', 'WH2'))!.title).toBe('Mover WH2');
    expect((await rfFlow('move', W))!.title).toBe('Mover (con nota)');
    // Al validar para toda la organización se avisa que WH2 tiene el suyo.
    const v = await run(env, env.admin, 'flow.validate', { flowId: 'move', definicion: nuevoMover() });
    expect(v.problemas.find((p: { codigo: string }) => p.codigo === 'almacen_propio')?.mensaje).toContain('WH2');
  });

  it('volver atrás: a una versión vieja (como versión nueva) y a lo de fábrica', async () => {
    const back = await run(env, env.admin, 'flow.rollback', { flowId: 'move', toVersion: 1, motivo: 'El dueño estorbaba' });
    expect(back).toMatchObject({ desde: 1, retirada: 2 });
    expect((await rfFlow('move'))!.steps.map((s) => s.field)).not.toContain('ownerCode');
    const versions = await query<{ version: number; status: string }[]>(env, env.admin, 'view.flow_versions', { flowId: 'move' });
    expect(versions.map((v) => [v.version, v.status])).toEqual([[3, 'published'], [2, 'retired'], [1, 'retired']]);
    await run(env, env.admin, 'flow.rollback', { flowId: 'move', motivo: 'Regresar a fábrica' });
    expect((await rfFlow('move'))!.title).toBe('Mover');
    // WH2 sigue con el suyo.
    expect((await rfFlow('move', 'WH2'))!.title).toBe('Mover WH2');
  });

  it('un flujo nuevo publicado aparece en la pistola y uno oculto no', async () => {
    const def: FlowDefinition = { ...base('move'), title: 'Mover rápido', basadoEn: 'move' };
    const { version } = await run(env, env.admin, 'flow.save_draft', { flowId: 'x_mover_rapido', definicion: def });
    const listed = await query<{ id: string; borrador: number | null }[]>(env, env.admin, 'view.flows', {});
    expect(listed.find((f) => f.id === 'x_mover_rapido')).toMatchObject({ borrador: version });
    await run(env, env.admin, 'flow.publish', { flowId: 'x_mover_rapido', version });
    expect(await rfFlow('x_mover_rapido')).toBeTruthy();
    const hidden = await run(env, env.admin, 'flow.save_draft', { flowId: 'x_mover_rapido', definicion: { ...def, oculto: true } });
    await run(env, env.admin, 'flow.publish', { flowId: 'x_mover_rapido', version: hidden.version, aceptoAvisos: true });
    expect(await rfFlow('x_mover_rapido')).toBeUndefined();
  });

  it('ensayo con el servidor: dice qué contestaría el comando sin guardar nada', async () => {
    const before = await env.sql`SELECT count(*)::int AS n FROM wms.inventory_movement`;
    const ok = await run(env, env.admin, 'flow.rehearse', {
      flowId: 'move', definicion: base('move'), warehouseCode: W,
      valores: { fromLocationCode: 'A-01-01-01', sku: 'TOR-001', qty: '2', toLocationCode: 'A-01-01-02' },
    });
    expect(ok.servidor).toMatchObject({ ok: true });
    expect(ok.entrada).toMatchObject({ warehouseCode: W, qty: 2 });
    const bad = await run(env, env.admin, 'flow.rehearse', {
      flowId: 'move', definicion: base('move'), warehouseCode: W,
      valores: { fromLocationCode: 'A-01-01-01', sku: 'TOR-001', qty: '999', toLocationCode: 'A-01-01-02' },
    });
    expect(bad.servidor.ok).toBe(false);
    const after = await env.sql`SELECT count(*)::int AS n FROM wms.inventory_movement`;
    expect(after[0]!.n).toBe(before[0]!.n);
  });

  it('permisos: operación de piso no diseña ni publica; supervisión ve pero no publica', async () => {
    const op = await makeUser(env, 'dis_op', ['operator']);
    await expect(run(env, op, 'flow.save_draft', { flowId: 'move', definicion: nuevoMover() })).rejects.toThrow(/permiso/i);
    await expect(query(env, op, 'view.flows', {})).rejects.toThrow(/permiso/i);
    const sup = await makeUser(env, 'dis_sup', ['supervisor']);
    expect((await query<unknown[]>(env, sup, 'view.flows', { warehouseCode: W })).length).toBeGreaterThan(10);
    await expect(run(env, sup, 'flow.publish', { flowId: 'move', version: 1 })).rejects.toThrow(/permiso/i);
    // Con alcance de un almacén no se cambia el diseño de toda la organización.
    await run(env, env.admin, 'role.upsert', { code: 'disenador', name: 'Diseño', permissions: ['flow.*', 'view.flows'] });
    const local = await makeUser(env, 'dis_local', ['disenador'], { warehouseCodes: [W] });
    await expect(run(env, local, 'flow.save_draft', { flowId: 'move', definicion: nuevoMover() })).rejects.toThrow(/toda la organización/);
    expect((await run(env, local, 'flow.save_draft', { flowId: 'move', definicion: nuevoMover(), warehouseCode: W })).version).toBe(1);
  });

  it('publicar puede pedir aprobación de otra persona', async () => {
    await run(env, env.admin, 'setting.set', { key: 'flows.publish_requires_approval', scopeKind: 'org', value: true });
    const out = await env.services.bus.execute(env.admin, 'flow.publish', { flowId: 'move', version: 1, warehouseCode: W });
    expect(out.status).toBe('pending_approval');
    expect((await rfFlow('move'))!.title).toBe('Mover');
    const admin2 = await makeUser(env, 'dis_admin2', ['admin']);
    await run(env, { ...admin2, mfaVerified: true }, 'approval.decide', { approvalId: (out as { approvalId: string }).approvalId, decision: 'approve' });
    expect((await rfFlow('move'))!.title).toBe('Mover (con nota)');
    await run(env, env.admin, 'setting.set', { key: 'flows.publish_requires_approval', scopeKind: 'org', value: false });
  });

  it('viaja a otro ambiente con el paquete de configuración (sección disenos)', async () => {
    const paquete = await exportar(env.sql, env.orgId, { secciones: ['disenos'] });
    const deOrg = paquete.secciones.disenos!.filter((r) => r.kind === 'flow' && !r.warehouseCode);
    // De la organización solo quedó publicado el flujo nuevo (oculto); move se regresó a fábrica.
    expect(deOrg.map((r) => r.key)).toEqual(['x_mover_rapido']);
    const destino = await otherOrg(env, 'DESTINO');
    const inf = await aplicar(env.services, destino, { ...paquete, secciones: { disenos: deOrg } });
    expect(inf).toMatchObject({ aplicado: true, resumen: { nuevos: 1, conflictos: 0 } });
    const flows = await query<{ id: string; version: number | null; oculto: boolean }[]>(env, destino, 'view.flows', {});
    expect(flows.find((f) => f.id === 'x_mover_rapido')).toMatchObject({ version: 1, oculto: true });
    // Aplicar otra vez no cambia nada.
    expect((await aplicar(env.services, destino, { ...paquete, secciones: { disenos: deOrg } })).resumen).toMatchObject({ nuevos: 0, cambiados: 0 });
  });

  it('nada se borra, lo guardado no se cambia y otra organización no lo ve', async () => {
    await expect(env.owner`DELETE FROM wms.design_version`).rejects.toThrow();
    await expect(env.owner`UPDATE wms.design_version SET definition = '{}'::jsonb`).rejects.toThrow(/no se cambia/);
    const other = await otherOrg(env, 'OTRA');
    expect(await query(env, other, 'view.flow_versions', { flowId: 'move' })).toEqual([]);
    const [n] = await env.sql.begin(async (tx) => {
      await tx`SELECT set_config('wms.org_id', ${other.orgId}, true)`;
      return tx`SELECT count(*)::int AS n FROM wms.design_version`;
    });
    expect(n!.n).toBe(0);
  });
});

describe('comandos compuestos (macros) y textos de comandos', () => {
  let env: TestEnv;
  const W = 'WH1';
  const macro = {
    title: 'Mover y volver', description: 'Mueve piezas a otra ubicación y las regresa (prueba).',
    params: [{ name: 'cantidad', label: 'Cantidad', type: 'number' }],
    steps: [
      { command: 'inventory.move', input: { warehouseCode: W, fromLocationCode: 'A-01-01-01', toLocationCode: 'A-01-01-02', sku: 'TOR-001', qty: { param: 'cantidad' } } },
      { command: 'inventory.move', input: { warehouseCode: W, fromLocationCode: 'A-01-01-02', toLocationCode: 'A-01-01-01', sku: 'TOR-001', qty: { paso: 1, campo: 'qty' } } },
    ],
  };

  beforeAll(async () => {
    env = await createTestEnv();
    await basicWarehouse(env, W);
    await run(env, env.admin, 'item.create', { sku: 'TOR-001', description: 'Tornillo' });
    await run(env, env.admin, 'inventory.adjust', { warehouseCode: W, locationCode: 'A-01-01-01', sku: 'TOR-001', delta: 10, category: 'found', reasonCode: 'HALLAZGO' });
  });
  afterAll(async () => env?.close());

  it('valida: sin comandos que borran o piden aprobación, sin datos faltantes ni referencias adelante', () => {
    const codesOf = (d: unknown) => validateMacro(registry, d).problemas.filter((p) => p.nivel === 'error').map((p) => p.codigo);
    expect(validateMacro(registry, macro).ok).toBe(true);
    expect(codesOf({ ...macro, steps: [{ command: 'warehouse.archive', input: { code: 'X', reason: 'xxxxx' } }] })).toContain('comando_destructivo');
    expect(codesOf({ ...macro, steps: [{ command: 'inventory.adjust', input: {} }] })).toEqual(expect.arrayContaining(['comando_destructivo']));
    expect(codesOf({ ...macro, steps: [{ command: 'role.upsert', input: {} }] })).toContain('comando_no_permitido');
    expect(codesOf({ ...macro, steps: [{ command: 'inventory.move', input: { warehouseCode: W } }] })).toContain('falta_obligatorio');
    expect(codesOf({ ...macro, steps: [{ ...macro.steps[0]!, input: { ...macro.steps[0]!.input, qty: { paso: 1, campo: 'qty' } } }] })).toContain('referencia_adelante');
    expect(codesOf({ ...macro, steps: [{ ...macro.steps[0]!, input: { ...macro.steps[0]!.input, qty: 'mucho' } }] })).toContain('valor_invalido');
    expect(codesOf({ ...macro, steps: [{ ...macro.steps[0]!, input: { ...macro.steps[0]!.input, qty: { param: 'otro' } } }] })).toContain('parametro_desconocido');
  });

  it('guardar, publicar, ensayar y correr en una sola transacción', async () => {
    const { version } = await run(env, env.admin, 'macro.save_draft', { code: 'mover_y_volver', definicion: macro });
    await expect(run(env, env.admin, 'macro.run', { code: 'mover_y_volver', params: { cantidad: 2 } })).rejects.toThrow(/macro publicada/);
    await run(env, env.admin, 'macro.publish', { code: 'mover_y_volver', version, aceptoAvisos: true });
    const dry = await env.services.bus.execute(env.admin, 'macro.run', { code: 'mover_y_volver', params: { cantidad: 2 } }, { dryRun: true });
    expect(dry.status).toBe('dry_run');
    const out = await run(env, env.admin, 'macro.run', { code: 'mover_y_volver', params: { cantidad: 3 } });
    expect(out.resultados).toHaveLength(2);
    // Si un paso falla, no queda nada a medias.
    const moves = await env.sql`SELECT count(*)::int AS n FROM wms.inventory_movement`;
    await expect(run(env, env.admin, 'macro.run', { code: 'mover_y_volver', params: { cantidad: 999 } })).rejects.toThrow(/Paso 1/);
    expect((await env.sql`SELECT count(*)::int AS n FROM wms.inventory_movement`)[0]!.n).toBe(moves[0]!.n);
    const list = await query<{ code: string; publicada: number; permisos: string[] }[]>(env, env.admin, 'view.macros', {});
    expect(list.find((m) => m.code === 'mover_y_volver')).toMatchObject({ publicada: version, permisos: ['inventory.move'] });
  });

  it('quien corre la macro necesita el permiso de cada paso', async () => {
    await run(env, env.admin, 'role.upsert', { code: 'solo_macros', name: 'Solo macros', permissions: ['macro.run'] });
    const u = await makeUser(env, 'mac_user', ['solo_macros']);
    await expect(run(env, u, 'macro.run', { code: 'mover_y_volver', params: { cantidad: 1 } })).rejects.toThrow(/permiso/i);
  });

  it('volver atrás una macro la retira', async () => {
    await run(env, env.admin, 'macro.rollback', { code: 'mover_y_volver', motivo: 'Ya no se usa' });
    await expect(run(env, env.admin, 'macro.run', { code: 'mover_y_volver', params: { cantidad: 1 } })).rejects.toThrow(/macro publicada/);
  });

  it('textos de comandos: solo texto, versionados y con vuelta atrás', async () => {
    await expect(run(env, env.admin, 'command_text.publish', { command: 'inventory.move', texto: { etiqueta: '<b>Mover</b>' } })).rejects.toThrow(/HTML/);
    await expect(run(env, env.admin, 'command_text.publish', { command: 'inventory.move', texto: { ayuda: 'Ver https://ejemplo.mx' } })).rejects.toThrow(/enlaces/);
    await expect(run(env, env.admin, 'command_text.publish', { command: 'no.existe', texto: { etiqueta: 'X' } })).rejects.toThrow(/no.existe/);
    await run(env, env.admin, 'command_text.publish', { command: 'inventory.move', texto: { etiqueta: 'Reubicar', descripcion: 'Cambia piezas de lugar.' } });
    await run(env, env.admin, 'command_text.publish', { command: 'inventory.move', texto: { etiqueta: 'Mover piezas' } });
    expect(await query(env, env.admin, 'view.command_texts', {})).toEqual([expect.objectContaining({ command: 'inventory.move', version: 2, etiqueta: 'Mover piezas' })]);
    await run(env, env.admin, 'command_text.rollback', { command: 'inventory.move', toVersion: 1, motivo: 'Gustaba más' });
    expect(await query(env, env.admin, 'view.command_texts', {})).toEqual([expect.objectContaining({ version: 3, etiqueta: 'Reubicar' })]);
    await run(env, env.admin, 'command_text.rollback', { command: 'inventory.move', motivo: 'Textos de fábrica' });
    expect(await query(env, env.admin, 'view.command_texts', {})).toEqual([]);
  });
});
