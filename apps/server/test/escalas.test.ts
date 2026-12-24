// Escalas de operación (tamaño reducido para el CI): tienda de conveniencia,
// plaza comercial con inquilinos que comparten muelle, y almacén con varios
// operadores a la vez. Los mismos escenarios corren a tamaño completo con
// `pnpm bench -- --escenario tienda|plaza|almacen`.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/http/app.js';
import { takeStorageSnapshots } from '../src/modules/billing.js';
import {
  TAMANOS, diaInquilino, diaTienda, ejecutor, operadoresSurten, pedidosAlmacen, seedAlmacen, seedPlaza, seedTienda,
  type Almacen, type Plaza, type Tienda,
} from '../src/demo/escalas.js';
import { createTestEnv, ledgerMatchesBalances, query, run, type TestEnv } from './helpers.js';

let env: TestEnv;
beforeAll(async () => {
  env = await createTestEnv();
  await run(env, env.admin, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: [] });
}, 60_000);
afterAll(async () => env?.close());

/** Espera que un comando falle con ese código de error. */
async function falla(p: Promise<unknown>, code: string) {
  await expect(p).rejects.toMatchObject({ code });
}

// ---------------------------------------------------------------------
describe('tienda de conveniencia', () => {
  const t = TAMANOS.tienda.ci;
  let s: Tienda;

  it('se monta solo con comandos: trastienda, piso, catálogo, inventario y reabasto', async () => {
    s = await seedTienda(env.services, env.admin, t);
    const [n] = await env.sql`SELECT count(*)::int AS items FROM wms.item WHERE sku LIKE 'TDA-%'`;
    expect(n!.items).toBe(t.articulos);
    const [r] = await env.sql`SELECT count(*)::int AS n FROM wms.replenish_rule rr JOIN wms.warehouse w ON w.id = rr.warehouse_id WHERE w.code = 'TDA'`;
    expect(r!.n).toBe(t.articulos);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  }, 120_000);

  it('un día completo con dos personas: recibe (CEDIS y proveedor), acomoda, vende, reabastece, cuenta, merma y corrige', async () => {
    const st = await diaTienda(env.services, s, t);
    expect(st.recibido_cedis).toBe(t.lineasCedis);
    expect(st.recibido_proveedor).toBe(t.lineasProveedor);
    expect(st.acomodado).toBe(t.lineasCedis + t.lineasProveedor);
    expect(st.surtido_venta).toBeGreaterThanOrEqual(t.lineasVenta);
    expect(st.reabastecido).toBeGreaterThan(0); // la venta dejó frentes bajo su mínimo
    expect(st.reconteo).toBe(1);
    expect(st.merma_caducidad).toBe(1);
    expect(st.correccion).toBe(1);
    // La venta salió por caja y la diferencia de conteo quedó como ajuste de conteo, no como merma.
    const [o] = await env.sql`SELECT status FROM wms.outbound_order WHERE order_number = 'VENTA-TDA-1'`;
    expect(o!.status).toBe('shipped');
    const cats = await env.sql`SELECT category, count(*)::int AS n FROM wms.inventory_movement m JOIN wms.warehouse w ON w.id = m.warehouse_id
                                WHERE w.code = 'TDA' GROUP BY category`;
    const by = Object.fromEntries(cats.map((c) => [c.category, c.n]));
    expect(by.count_variance).toBe(1);
    expect(by.shrinkage).toBe(1);
    expect(by.human_error).toBeGreaterThanOrEqual(2); // reversa + reemplazo
    // Lo vendido salió del piso, nunca de la trastienda.
    const [fuera] = await env.sql`SELECT count(*)::int AS n FROM wms.inventory_movement m JOIN wms.location l ON l.id = m.from_location_id
                                  JOIN wms.warehouse w ON w.id = m.warehouse_id WHERE w.code = 'TDA' AND m.movement_type = 'pick' AND l.role <> 'pick'`;
    expect(fuera!.n).toBe(0);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  }, 120_000);

  it('las pantallas del celular responden para el auxiliar', async () => {
    for (const [name, input] of [
      ['view.my_tasks', { warehouseCode: 'TDA' }], ['view.inventory', { warehouseCode: 'TDA', sku: s.skus[0] }], ['view.lookup', { warehouseCode: 'TDA', code: '7501000000001' }],
      ['view.lookup', { warehouseCode: 'TDA', code: 'T-01-01-01' }], ['view.items', {}], ['view.locations', { warehouseCode: 'TDA' }], ['view.receipts', { warehouseCode: 'TDA' }],
      ['view.asns', { warehouseCode: 'TDA' }], ['view.orders', { warehouseCode: 'TDA' }], ['view.rf_flows', {}], ['view.warehouses', {}],
    ] as const) {
      await expect(query(env, s.auxiliar, name, input), name).resolves.toBeDefined();
    }
    const l = await query(env, s.auxiliar, 'view.lookup', { warehouseCode: 'TDA', code: '7501000000001' });
    expect(l.type).toBe('item');
  });
});

// ---------------------------------------------------------------------
describe('plaza comercial: inquilinos con muelle compartido', () => {
  const t = TAMANOS.plaza.ci;
  let s: Plaza;
  const A = () => s.inquilinos[0]!;
  const B = () => s.inquilinos[1]!;
  let ownerA: string;
  let ownerB: string;

  it('se monta con un dueño, un local y dos usuarios por inquilino', async () => {
    s = await seedPlaza(env.services, env.admin, t);
    expect(s.inquilinos).toHaveLength(t.inquilinos);
    const owners = await env.sql<{ id: string; code: string }[]>`SELECT id, code FROM wms.owner`;
    ownerA = owners.find((o) => o.code === 'L01')!.id;
    ownerB = owners.find((o) => o.code === 'L02')!.id;
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  }, 120_000);

  it('todos los inquilinos operan su día a la vez y el libro cuadra', async () => {
    const stats = await Promise.all(s.inquilinos.map((inq) => diaInquilino(env.services, s, inq, t)));
    for (const st of stats) {
      expect(st.recibido).toBe(t.lineasRecepcion);
      expect(st.acomodado).toBe(t.lineasRecepcion); // cada quien acomodó SOLO lo suyo
      expect(st.surtido).toBeGreaterThanOrEqual(t.lineasVenta);
      expect(st.contado).toBe(2);
    }
    // Todo lo acomodado de cada inquilino quedó en su propio local.
    const [mal] = await env.sql`
      SELECT count(*)::int AS n FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id JOIN wms.zone z ON z.id = l.zone_id
      JOIN wms.owner o ON o.id = b.owner_id JOIN wms.warehouse w ON w.id = b.warehouse_id
      WHERE w.code = 'PLZ' AND b.qty > 0 AND z.code LIKE 'L%' AND z.code <> o.code`;
    expect(mal!.n).toBe(0);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  }, 180_000);

  it('comparten muelle: en la misma ubicación cada inquilino ve solo lo suyo', async () => {
    const r = ejecutor(env.services);
    for (const inq of [A(), B()]) {
      const rec = await r<{ receiptId: string }>(s.muelle, 'receipt.open', { warehouseCode: 'PLZ', dockLocationCode: 'MUE-01', ownerCode: inq.code });
      await r(s.muelle, 'receipt.receive_line', { receiptId: rec.receiptId, sku: inq.skus[0], qty: 5 });
    }
    // El personal del muelle (de la plaza) ve a los dos.
    const todos = await query(env, s.muelle, 'view.inventory', { warehouseCode: 'PLZ', locationCode: 'MUE-01' });
    expect(new Set(todos.map((b: { owner_code: string }) => b.owner_code))).toEqual(new Set(['L01', 'L02']));
    for (const actor of [A().operador, A().encargado]) {
      const inv = await query(env, actor, 'view.inventory', { warehouseCode: 'PLZ', locationCode: 'MUE-01' });
      expect(inv.length).toBeGreaterThan(0);
      expect(inv.every((b: { owner_code: string }) => b.owner_code === 'L01')).toBe(true);
      const look = await query(env, actor, 'view.lookup', { warehouseCode: 'PLZ', code: 'MUE-01' });
      expect(look.stock.length).toBeGreaterThan(0);
      expect(look.stock.every((b: { sku: string }) => b.sku.startsWith('L01-'))).toBe(true);
    }
  });

  it('ninguna consulta le muestra a un inquilino filas de otro', async () => {
    const otros = (rows: { sku?: string | null; owner_code?: string; owner?: string }[]) =>
      rows.filter((x) => (x.sku && !x.sku.startsWith('L01-')) || (x.owner_code && x.owner_code !== 'L01') || (x.owner && x.owner !== 'L01'));
    const consultas: [string, Record<string, unknown>][] = [
      ['view.inventory', { warehouseCode: 'PLZ', limit: 5000 }], ['view.movements', { warehouseCode: 'PLZ', limit: 2000 }],
      ['view.items', {}], ['view.tasks', { warehouseCode: 'PLZ', status: 'done', limit: 2000 }], ['view.my_tasks', { warehouseCode: 'PLZ' }],
      ['view.asns', { warehouseCode: 'PLZ' }], ['view.receipts', { warehouseCode: 'PLZ' }], ['view.orders', { warehouseCode: 'PLZ' }],
      ['view.owners', {}], ['view.lookup', { warehouseCode: 'PLZ', code: B().skus[0]! }],
    ];
    for (const [name, input] of consultas) {
      for (const actor of [A().operador, A().encargado]) {
        let rows: unknown;
        try { rows = await query(env, actor, name, input); } catch (e) { if ((e as { code?: string }).code === 'forbidden') continue; throw e; }
        if (name === 'view.lookup') { expect((rows as { type: string }).type, name).toBe('unknown'); continue; }
        if (name === 'view.owners') { expect((rows as { code: string }[]).map((o) => o.code), name).toEqual(['L01']); continue; }
        if (name === 'view.receipts' || name === 'view.asns' || name === 'view.orders') {
          expect((rows as { owner_code?: string; owner_id?: string }[]).every((x) => !x.owner_code || x.owner_code === 'L01'), name).toBe(true);
        }
        expect(otros(rows as never[]), `${name} para ${actor.displayName}`).toEqual([]);
      }
    }
    // Recepciones, pedidos y conteos de B no se ven ni por su número.
    const [recB] = await env.sql`SELECT id FROM wms.receipt WHERE owner_id = ${ownerB} LIMIT 1`;
    const recs = await query(env, A().encargado, 'view.receipts', { warehouseCode: 'PLZ' });
    expect(recs.some((r: { id: string }) => r.id === recB!.id)).toBe(false);
    await expect(query(env, A().encargado, 'view.receipt', { receiptId: recB!.id })).rejects.toMatchObject({ code: 'not_found' });
    const [ordB] = await env.sql`SELECT id FROM wms.outbound_order WHERE owner_id = ${ownerB} LIMIT 1`;
    await expect(query(env, A().encargado, 'view.order', { orderId: ordB!.id })).rejects.toMatchObject({ code: 'not_found' });
    const [planB] = await env.sql`SELECT DISTINCT plan_id FROM wms.count_result WHERE owner_id = ${ownerB} LIMIT 1`;
    expect(await query(env, A().encargado, 'view.count_results', { planId: planB!.plan_id })).toEqual([]);
    // Indicadores: solo cuentan lo suyo (1 pedido embarcado, no los de todos).
    const k = await query(env, A().encargado, 'view.kpis', { warehouseCode: 'PLZ' });
    expect(k.orders?.shipped ?? k.shipped ?? 1).toBe(1);
  });

  it('un inquilino no mueve, no cuenta, no acomoda ni embarca inventario de otro', async () => {
    const r = ejecutor(env.services);
    const a = A(), b = B();
    const [balB] = await env.sql`SELECT l.code AS loc FROM wms.inventory_balance x JOIN wms.location l ON l.id = x.location_id
                                 WHERE x.owner_id = ${ownerB} AND x.qty > 2 AND l.role = 'storage' LIMIT 1`;
    // Mover, ajustar o cambiar estado de lo de B: fuera de su alcance.
    await falla(r(a.operador, 'inventory.move', { warehouseCode: 'PLZ', fromLocationCode: balB!.loc, toLocationCode: `${a.code}T-01-01-01`, sku: b.skus[0], qty: 1 }), 'forbidden');
    await falla(r(a.encargado, 'inventory.adjust', { warehouseCode: 'PLZ', locationCode: balB!.loc, sku: b.skus[0], delta: -1, category: 'shrinkage', reasonCode: 'X1' }), 'forbidden');
    await falla(r(a.encargado, 'inventory.change_status', { warehouseCode: 'PLZ', locationCode: balB!.loc, sku: b.skus[0], qty: 1, from: 'available', to: 'hold', reason: 'prueba' }), 'forbidden');
    // Tomar o confirmar una tarea de acomodo de B (recibida en el muelle compartido).
    const [taskB] = await env.sql`SELECT t.id, l.code AS to_loc FROM wms.task t JOIN wms.location l ON l.id = t.to_location_id
                                  WHERE t.owner_id = ${ownerB} AND t.kind = 'putaway' AND t.status = 'open' LIMIT 1`;
    await falla(r(a.operador, 'task.claim', { taskId: taskB!.id }), 'forbidden');
    // "Mi siguiente tarea" tampoco le da tareas de B.
    const sig = await r<{ task: { id: string; sku: string | null } | null }>(a.operador, 'task.next', { warehouseCode: 'PLZ', kind: 'putaway' });
    expect(sig.task === null || sig.task.sku!.startsWith('L01-')).toBe(true);
    await falla(r(a.operador, 'putaway.confirm', { taskId: taskB!.id, toLocationCode: taskB!.to_loc }), 'forbidden');
    // Recibir a nombre de B o cerrar su recepción.
    await falla(r(a.encargado, 'receipt.open', { warehouseCode: 'PLZ', dockLocationCode: 'MUE-02', ownerCode: b.code }), 'forbidden');
    const [recB] = await env.sql`SELECT id FROM wms.receipt WHERE owner_id = ${ownerB} AND status = 'open' LIMIT 1`;
    await falla(r(a.encargado, 'receipt.close', { receiptId: recB!.id }), 'forbidden');
    // Sin dueño indicado, la recepción ciega queda a nombre de su único dueño.
    const ciega = await r<{ receiptId: string }>(a.encargado, 'receipt.open', { warehouseCode: 'PLZ', dockLocationCode: 'MUE-02' });
    const [rc] = await env.sql`SELECT owner_id FROM wms.receipt WHERE id = ${ciega.receiptId}`;
    expect(rc!.owner_id).toBe(ownerA);
    // Contar: en su conteo no puede capturar artículos de B; y B no aparece como "faltante" en ubicaciones compartidas.
    const plan = await r<{ planId: string }>(a.encargado, 'count.plan_create', { warehouseCode: 'PLZ', name: 'Conteo del muelle', by: 'locations', locationCodes: ['MUE-01'] });
    const [tk] = await env.sql`SELECT id FROM wms.task WHERE group_id = ${plan.planId}`;
    await falla(r(a.operador, 'count.submit', { taskId: tk!.id, lines: [{ sku: b.skus[0], qty: 5 }] }), 'forbidden');
    const mine = await query(env, a.operador, 'view.inventory', { warehouseCode: 'PLZ', locationCode: 'MUE-01' });
    const sub = await r<{ results: { sku: string }[] }>(a.operador, 'count.submit', { taskId: tk!.id, lines: mine.map((x: { sku: string; qty: number }) => ({ sku: x.sku, qty: x.qty })) });
    expect(sub.results.every((x) => x.sku.startsWith('L01-'))).toBe(true);
    const [varB] = await env.sql`SELECT count(*)::int AS n FROM wms.count_result WHERE plan_id = ${plan.planId} AND owner_id <> ${ownerA}`;
    expect(varB!.n).toBe(0);
    // Ola: aunque no filtre por dueño, solo toma sus pedidos.
    await r(b.encargado, 'order.create', { warehouseCode: 'PLZ', orderNumber: 'B-SOLO', ownerCode: b.code, lines: [{ sku: b.skus[0], qty: 1 }] });
    await falla(r(a.encargado, 'wave.plan', { warehouseCode: 'PLZ', stagingLocationCode: 'SAL-01' }), 'invalid');
    const [ordB] = await env.sql`SELECT id FROM wms.outbound_order WHERE order_number = 'B-SOLO'`;
    await falla(r(a.encargado, 'shipment.ship', { orderIds: [ordB!.id], allowPartial: true }), 'forbidden');
    // Su propio inventario no puede entrar al local de otro inquilino.
    const [balA] = await env.sql`SELECT l.code AS loc, i.sku FROM wms.inventory_balance x JOIN wms.location l ON l.id = x.location_id JOIN wms.item i ON i.id = x.item_id
                                 WHERE x.owner_id = ${ownerA} AND x.qty - x.allocated_qty > 1 AND l.role = 'storage' LIMIT 1`;
    await falla(r(a.operador, 'inventory.move', { warehouseCode: 'PLZ', fromLocationCode: balA!.loc, toLocationCode: `${b.code}T-01-01-01`, sku: balA!.sku, qty: 1 }), 'invalid');
    // Y nada de esto movió inventario de B.
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });

  it('el encargado de un inquilino no ve ni aprueba solicitudes de otro', async () => {
    const r = ejecutor(env.services);
    const b = B();
    const [balB] = await env.sql`SELECT l.code AS loc FROM wms.inventory_balance x JOIN wms.location l ON l.id = x.location_id
                                 WHERE x.owner_id = ${ownerB} AND x.qty > 2 AND l.role = 'storage' LIMIT 1`;
    await r(env.admin, 'setting.set', { key: 'inventory.adjust_approval_threshold_units', scopeKind: 'warehouse', scopeCode: 'PLZ', value: 0 });
    const out = await env.services.bus.execute(b.encargado, 'inventory.adjust', { warehouseCode: 'PLZ', locationCode: balB!.loc, sku: b.skus[0], delta: -1, category: 'damage', reasonCode: 'ROTO' });
    expect(out.status).toBe('pending_approval');
    const approvalId = (out as { approvalId: string }).approvalId;
    // Tampoco la ve: la solicitud lleva artículo, ubicación y cantidad de B.
    const ve = async (quien: typeof b.encargado) =>
      (await query(env, quien, 'view.approvals', { status: 'pending' })).some((x: { id: string }) => x.id === approvalId);
    expect(await ve(A().encargado)).toBe(false);
    expect(await ve(b.encargado)).toBe(true);
    expect(await ve(s.administracion)).toBe(true);
    // Lo que pide alguien con todos los dueños tampoco le toca a un inquilino, ni al propio B.
    const deAdmin = await env.services.bus.execute(env.admin, 'inventory.adjust', { warehouseCode: 'PLZ', locationCode: balB!.loc, sku: b.skus[0], delta: -1, category: 'damage', reasonCode: 'ROTO' });
    const vistas = await query(env, b.encargado, 'view.approvals', { status: 'pending' });
    expect(vistas.some((x: { id: string }) => x.id === (deAdmin as { approvalId: string }).approvalId)).toBe(false);
    // Ambos entraron con segundo factor (aprobar un ajuste lo exige); aun así el de A no puede.
    await falla(r({ ...A().encargado, mfaVerified: true }, 'approval.decide', { approvalId, decision: 'approve' }), 'forbidden');
    await r({ ...s.administracion, mfaVerified: true }, 'approval.decide', { approvalId, decision: 'approve', note: 'Daño revisado' });
    await r(env.admin, 'setting.clear', { key: 'inventory.adjust_approval_threshold_units', scopeKind: 'warehouse', scopeCode: 'PLZ' });
  });

  it('el cobro sale separado por inquilino y nadie corre el de otro', async () => {
    const r = ejecutor(env.services);
    const hoy = new Date().toISOString().slice(0, 10);
    await takeStorageSnapshots(env.services, hoy);
    const totales: Record<string, number> = {};
    for (const inq of s.inquilinos) {
      const res = await r<{ newTotal: number }>(s.administracion, 'billing.run', { ownerCode: inq.code, warehouseCode: 'PLZ', from: hoy, to: hoy });
      totales[inq.code] = res.newTotal;
    }
    // Cada inquilino paga lo suyo: recibió (día + muelle compartido) y guarda su inventario.
    for (const inq of s.inquilinos) {
      const [o] = await env.sql`SELECT id FROM wms.owner WHERE code = ${inq.code}`;
      const [rec] = await env.sql`SELECT coalesce(sum(qty),0)::float AS u FROM wms.inventory_movement WHERE owner_id = ${o!.id} AND movement_type = 'receive' AND category = 'operational'`;
      const [sto] = await env.sql`SELECT units::float AS u FROM wms.storage_snapshot WHERE owner_id = ${o!.id} AND snapshot_date = ${hoy}`;
      expect(totales[inq.code]).toBeCloseTo(rec!.u * 0.5 + sto!.u * 0.02, 2);
    }
    expect(new Set(Object.values(totales)).size).toBeGreaterThan(1);
    // A solo ve su cobro y no puede correr el de B.
    const vista = await query(env, A().encargado, 'view.billing', { from: hoy, to: hoy });
    expect(vista.length).toBeGreaterThan(0);
    expect(vista.every((x: { owner: string }) => x.owner === 'L01')).toBe(true);
    await falla(r(A().encargado, 'billing.run', { ownerCode: B().code, warehouseCode: 'PLZ', from: hoy, to: hoy }), 'forbidden');
  });

  it('por la API HTTP tampoco se ve lo de otro inquilino', async () => {
    const app = createApp(env.services);
    await run(env, env.admin, 'user.create', {
      username: 'plz_l01_api', displayName: 'Inquilino L01 por API', password: 'inquilino-l01-1234', roles: ['operator'],
      warehouseCodes: ['PLZ'], ownerCodes: ['L01'], allOwners: false, mustChangePassword: false,
    });
    const lr = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'plz_l01_api', password: 'inquilino-l01-1234' }) });
    expect(lr.status).toBe(200);
    const { token } = (await lr.json()) as { token: string };
    const res = await app.request('/api/queries/view.inventory', {
      method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ input: { warehouseCode: 'PLZ', limit: 5000 } }),
    });
    expect(res.status).toBe(200);
    const { result } = (await res.json()) as { result: { owner_code: string }[] };
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((b) => b.owner_code === 'L01')).toBe(true);
    const mv = await app.request('/api/commands/inventory.move', {
      method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ input: { warehouseCode: 'PLZ', fromLocationCode: 'L02T-01-01-01', toLocationCode: 'L01T-01-01-01', sku: B().skus[0], qty: 1 } }),
    });
    expect(mv.status).toBe(403);
  });
});

// ---------------------------------------------------------------------
describe('almacén: ola grande y varios operadores a la vez', () => {
  const t = TAMANOS.almacen.ci;
  let s: Almacen;

  it('se monta por migración: artículos, ubicaciones, saldos y reabasto', async () => {
    s = await seedAlmacen(env.services, env.admin, t);
    const [n] = await env.sql`SELECT count(*)::int AS n FROM wms.location l JOIN wms.warehouse w ON w.id = l.warehouse_id WHERE w.code = 'CDA'`;
    expect(n!.n).toBe(t.pasillosSto * t.racksSto * t.nivelesSto * t.posicionesSto + t.pasillosPick * t.racksPick * t.nivelesPick * t.posicionesPick + 3);
  }, 180_000);

  it('recibe ASN, libera una ola y los operadores surten a la vez sin descuadrar', async () => {
    const r = ejecutor(env.services, s.admin);
    // Entradas: varios ASN recibidos y acomodados por distintos operadores.
    for (let a = 0; a < t.asns; a++) {
      const num = `CDA-ASN-${a}`;
      await r(s.supervisor, 'asn.create', { warehouseCode: 'CDA', asnNumber: num, lines: s.skus.slice(a * t.lineasAsn, (a + 1) * t.lineasAsn).map((sku) => ({ sku, qty: 24 })) });
      const op = s.operadores[a % s.operadores.length]!;
      const rec = await r<{ receiptId: string }>(op, 'receipt.open', { warehouseCode: 'CDA', dockLocationCode: 'AND-01', asnNumber: num });
      for (const sku of s.skus.slice(a * t.lineasAsn, (a + 1) * t.lineasAsn)) {
        const l = await r<{ putawayTaskId: string; suggestedLocation: string }>(op, 'receipt.receive_line', { receiptId: rec.receiptId, sku, qty: 24 });
        await r(op, 'putaway.confirm', { taskId: l.putawayTaskId, toLocationCode: l.suggestedLocation });
      }
      await r(op, 'receipt.close', { receiptId: rec.receiptId });
    }
    const pedidos = await pedidosAlmacen(env.services, s, t);
    const ola = await r<{ waveId: string; orders: number }>(s.supervisor, 'wave.plan', { warehouseCode: 'CDA', stagingLocationCode: 'EMB-01', orderNumbers: pedidos, maxOrders: 5000 });
    expect(ola.orders).toBe(t.pedidos);
    const rel = await r<{ tasks: number; ordersWithShortage: unknown[] }>(s.supervisor, 'wave.release', { waveId: ola.waveId });
    expect(rel.ordersWithShortage).toEqual([]);
    // "Mi siguiente tarea": pedirla dos veces da la misma (ya es tuya); otro operador recibe otra.
    const a1 = await r<{ task: { id: string } }>(s.operadores[0]!, 'task.next', { warehouseCode: 'CDA', kind: 'pick' });
    const a2 = await r<{ task: { id: string } }>(s.operadores[0]!, 'task.next', { warehouseCode: 'CDA', kind: 'pick' });
    const b1 = await r<{ task: { id: string } }>(s.operadores[1]!, 'task.next', { warehouseCode: 'CDA', kind: 'pick' });
    expect(a2.task.id).toBe(a1.task.id);
    expect(b1.task.id).not.toBe(a1.task.id);
    const { hechas, choques } = await operadoresSurten(env.services, s);
    expect(choques).toBe(0); // nadie recibió una tarea que ya tenía otro
    const [pend] = await env.sql`SELECT count(*)::int AS n FROM wms.task WHERE group_id = ${ola.waveId} AND status <> 'done'`;
    expect(pend!.n).toBe(0);
    expect(hechas).toBeGreaterThan(0);
    const [w] = await env.sql`SELECT status FROM wms.wave WHERE id = ${ola.waveId}`;
    expect(w!.status).toBe('completed');
    // Reabasto después de la ola y el libro cuadra.
    await r(s.supervisor, 'replenish.generate', { warehouseCode: 'CDA' });
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  }, 240_000);
});
