// Vistas personalizadas de las tablas: por persona, por rol y sin borrar nada.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestEnv, makeUser, otherOrg, query, run, type TestEnv } from './helpers.js';
import type { Actor } from '../src/core/types.js';

let env: TestEnv;
let ana: Actor;
let beto: Actor;
let sup: Actor;
beforeAll(async () => {
  env = await createTestEnv();
  await run(env, env.admin, 'warehouse.create', { code: 'WH1', name: 'Almacén 1' });
  ana = await makeUser(env, 'ana', ['operator']);
  beto = await makeUser(env, 'beto', ['operator']);
  sup = await makeUser(env, 'sup1', ['supervisor']);
});
afterAll(async () => env?.close());

const cfg = (over: Record<string, unknown> = {}) => ({ order: ['sku', 'qty', 'location'], hidden: ['lot_code'], filters: { location: 'A-' }, search: '', sort: { col: 'qty', dir: -1 }, ...over });

describe('vistas personalizadas', () => {
  it('cada persona guarda sus vistas y solo ella las ve y cambia', async () => {
    const v = await run(env, ana, 'view_pref.save', { viewKey: 'inventario', name: 'Pasillo A', config: cfg(), isDefault: true });
    expect(v).toMatchObject({ scope: 'user', isDefault: true });
    const mine = await query(env, ana, 'view.view_prefs', { viewKey: 'inventario' });
    expect(mine.views).toHaveLength(1);
    expect(mine.views[0]).toMatchObject({ name: 'Pasillo A', scope: 'user', canEdit: true, config: { hidden: ['lot_code'], sort: { col: 'qty', dir: -1 } } });
    expect(mine.defaults.inventario).toBe(v.id);
    // Beto no la ve ni la puede cambiar o archivar.
    expect((await query(env, beto, 'view.view_prefs', {})).views).toHaveLength(0);
    await expect(run(env, beto, 'view_pref.save', { id: v.id, viewKey: 'inventario', name: 'Mía', config: cfg() })).rejects.toThrow(/otra persona/);
    await expect(run(env, beto, 'view_pref.archive', { id: v.id })).rejects.toThrow(/otra persona/);
    // Nombre repetido en la misma tabla: mensaje claro.
    await expect(run(env, ana, 'view_pref.save', { viewKey: 'inventario', name: 'pasillo a', config: cfg() })).rejects.toThrow(/Ya hay una vista/);
    // El mismo nombre en otra tabla sí se puede.
    await run(env, ana, 'view_pref.save', { viewKey: 'tareas', name: 'Pasillo A', config: cfg() });
  });

  it('solo administración fija vistas de rol; la predeterminada propia gana sobre la del rol', async () => {
    await expect(run(env, sup, 'view_pref.save', { viewKey: 'pedidos', name: 'Del día', config: cfg(), roleCode: 'operator', isDefault: true }))
      .rejects.toThrow(/Solo administración/);
    const rol = await run(env, env.admin, 'view_pref.save', { viewKey: 'pedidos', name: 'Del día', config: cfg({ hidden: [] }), roleCode: 'operator', isDefault: true });
    expect(rol.scope).toBe('role');
    // Beto (operador) la recibe como su vista por defecto; el supervisor no.
    const b = await query(env, beto, 'view.view_prefs', { viewKey: 'pedidos' });
    expect(b.views[0]).toMatchObject({ scope: 'role', roleCode: 'operator', canEdit: false });
    expect(b.defaults.pedidos).toBe(rol.id);
    expect((await query(env, sup, 'view.view_prefs', { viewKey: 'pedidos' })).views).toHaveLength(0);
    // Beto no puede cambiar la del rol, pero sí sobreescribirla para sí.
    await expect(run(env, beto, 'view_pref.save', { id: rol.id, viewKey: 'pedidos', name: 'Del día', config: cfg() })).rejects.toThrow(/administración/);
    const propia = await run(env, beto, 'view_pref.save', { viewKey: 'pedidos', name: 'Del día', config: cfg({ search: 'urgente' }), isDefault: true });
    expect((await query(env, beto, 'view.view_prefs', { viewKey: 'pedidos' })).defaults.pedidos).toBe(propia.id);
    // Al archivar la propia, vuelve a abrirse la del rol.
    await run(env, beto, 'view_pref.archive', { id: propia.id });
    expect((await query(env, beto, 'view.view_prefs', { viewKey: 'pedidos' })).defaults.pedidos).toBe(rol.id);
  });

  it('una sola predeterminada por persona y tabla', async () => {
    const a = await run(env, beto, 'view_pref.save', { viewKey: 'olas', name: 'Uno', config: cfg(), isDefault: true });
    const b = await run(env, beto, 'view_pref.save', { viewKey: 'olas', name: 'Dos', config: cfg(), isDefault: true });
    const out = await query(env, beto, 'view.view_prefs', { viewKey: 'olas' });
    expect(out.defaults.olas).toBe(b.id);
    expect(out.views.find((v: { id: string }) => v.id === a.id).isDefault).toBe(false);
  });

  it('rechaza configuraciones inválidas y llaves raras', async () => {
    await expect(run(env, ana, 'view_pref.save', { viewKey: 'Inventario; DROP', name: 'x', config: cfg() })).rejects.toThrow();
    await expect(run(env, ana, 'view_pref.save', { viewKey: 'inventario', name: 'x', config: { ...cfg(), script: '<b>' } })).rejects.toThrow();
    await expect(run(env, ana, 'view_pref.save', { viewKey: 'inventario', name: 'x', config: cfg({ sort: { col: 'qty', dir: 2 } }) })).rejects.toThrow();
  });

  it('nada se borra y otra organización no ve nada', async () => {
    const v = await run(env, ana, 'view_pref.save', { viewKey: 'recibos', name: 'Temporal', config: cfg() });
    await run(env, ana, 'view_pref.archive', { id: v.id });
    const [row] = await env.owner`SELECT archived_at FROM wms.view_pref WHERE id = ${v.id}`;
    expect(row!.archived_at).not.toBeNull();
    await expect(env.sql`DELETE FROM wms.view_pref WHERE id = ${v.id}`).rejects.toThrow();
    const otro = await otherOrg(env, 'OTRA');
    expect((await query(env, otro, 'view.view_prefs', {})).views).toHaveLength(0);
    await expect(run(env, otro, 'view_pref.archive', { id: v.id })).rejects.toThrow(/No encontré/);
    // Queda en la auditoría.
    const [audit] = await env.owner`SELECT count(*)::int AS n FROM wms.audit_log WHERE action = 'view_pref.archive'`;
    expect(audit!.n).toBeGreaterThan(0);
  });
});
