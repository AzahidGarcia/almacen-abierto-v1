import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sealAudit, verifyAudit } from '../src/core/audit.js';
import { resolveSetting } from '../src/core/config.js';
import { basicWarehouse, createTestEnv, ledgerMatchesBalances, makeUser, otherOrg, query, run, type TestEnv } from './helpers.js';

let env: TestEnv;

beforeAll(async () => {
  env = await createTestEnv();
  await basicWarehouse(env, 'WH1');
  await basicWarehouse(env, 'WH2');
  await run(env, env.admin, 'item_class.create', { code: 'ALIM', name: 'Alimentos' });
  await run(env, env.admin, 'item_class.create', { code: 'LACT', name: 'Lácteos', parentCode: 'ALIM' });
  await run(env, env.admin, 'item.create', { sku: 'TORN-1', description: 'Tornillo', barcodes: ['7500000000011'], uoms: [{ uom: 'CJA', factor: 100, barcode: '17500000000018' }] });
  await run(env, env.admin, 'item.create', { sku: 'LECHE-1', description: 'Leche 1L', itemClassCode: 'LACT', lotControlled: true, expiryControlled: true });
});

afterAll(async () => env?.close());

describe('protección contra borrados', () => {
  it('el rol de la app no tiene permiso de borrar', async () => {
    await expect(env.sql`DELETE FROM wms.warehouse`).rejects.toThrow(/permission denied/i);
    await expect(env.sql`TRUNCATE wms.item CASCADE`).rejects.toThrow(/permission denied/i);
  });

  it('ni el dueño del esquema puede borrar: los triggers lo impiden', async () => {
    await expect(env.owner`DELETE FROM wms.warehouse WHERE code = 'WH2'`).rejects.toThrow(/no permite borrar/);
    await expect(env.owner`TRUNCATE wms.audit_log`).rejects.toThrow(/no permite borrar/);
  });

  it('el libro de movimientos es inmutable', async () => {
    await run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'TORN-1', delta: 5, category: 'found', reasonCode: 'HALLAZGO' });
    await expect(env.owner`UPDATE wms.inventory_movement SET qty = 999`).rejects.toThrow(/inmutable/);
  });

  it('archivar un almacén siempre pide aprobación de otra persona', async () => {
    const out = await env.services.bus.execute(env.admin, 'warehouse.archive', { code: 'WH2', reason: 'Cierre de sucursal' });
    expect(out.status).toBe('pending_approval');
    const approvalId = (out as { approvalId: string }).approvalId;
    // La misma persona no puede aprobarse a sí misma.
    await expect(run(env, env.admin, 'approval.decide', { approvalId, decision: 'approve' })).rejects.toThrow(/propia solicitud/);
    const admin2 = await makeUser(env, 'admin2', ['admin']);
    // Aprobar algo destructivo exige haber entrado con segundo factor.
    await expect(run(env, admin2, 'approval.decide', { approvalId, decision: 'approve' })).rejects.toThrow(/segundo factor/);
    const res = await run(env, { ...admin2, mfaVerified: true }, 'approval.decide', { approvalId, decision: 'approve', note: 'Confirmado con dirección' });
    expect(res.status).toBe('executed');
    const [w] = await env.sql`SELECT archived_at FROM wms.warehouse WHERE code = 'WH2'`;
    expect(w!.archived_at).not.toBeNull();
  });
});

describe('ensayos (dryRun)', () => {
  it('un ensayo de un comando que pide aprobación no deja la solicitud guardada', async () => {
    const count = async () => Number((await env.sql`SELECT count(*)::int AS n FROM wms.approval_request`)[0]!.n);
    const logs = async () => Number((await env.sql`SELECT count(*)::int AS n FROM wms.command_log WHERE command_name = 'warehouse.archive'`)[0]!.n);
    const [antes, logsAntes] = [await count(), await logs()];
    const out = await env.services.bus.execute(env.admin, 'warehouse.archive', { code: 'WH1', reason: 'Solo ensayo' }, { dryRun: true });
    // Dice que pediría aprobación y por qué, pero sin id: no se guardó nada.
    expect(out).toMatchObject({ status: 'pending_approval', approvalId: '' });
    expect((out as { reason: string }).reason).toBeTruthy();
    expect(await count()).toBe(antes);
    expect(await logs()).toBe(logsAntes);
    const [w] = await env.sql`SELECT archived_at FROM wms.warehouse WHERE code = 'WH1'`;
    expect(w!.archived_at).toBeNull();
  });
});

describe('permisos y alcance', () => {
  it('un operador no puede crear almacenes', async () => {
    const op = await makeUser(env, 'op1', ['operator']);
    await expect(run(env, op, 'warehouse.create', { code: 'X', name: 'X' })).rejects.toThrow(/permiso/);
  });

  it('un operador con alcance en WH1 no puede mover en otro almacén', async () => {
    await run(env, env.admin, 'warehouse.create', { code: 'WH3', name: 'Tres' });
    await run(env, env.admin, 'zone.create', { warehouseCode: 'WH3', code: 'STO', name: 'Alm' });
    await run(env, env.admin, 'location.create', { warehouseCode: 'WH3', zoneCode: 'STO', code: 'L1' });
    await run(env, env.admin, 'location.create', { warehouseCode: 'WH3', zoneCode: 'STO', code: 'L2' });
    const op = await makeUser(env, 'op-wh1', ['operator'], { warehouseCodes: ['WH1'] });
    await expect(run(env, op, 'inventory.move', { warehouseCode: 'WH3', fromLocationCode: 'L1', toLocationCode: 'L2', sku: 'TORN-1', qty: 1 }))
      .rejects.toThrow(/fuera de tu alcance/);
  });

  it('nadie da más permisos de los que tiene', async () => {
    const sup = await makeUser(env, 'sup1', ['supervisor']);
    await expect(run(env, sup, 'user.create', { username: 'hacker', displayName: 'x', password: 'password-1234', roles: ['admin'], allWarehouses: true }))
      .rejects.toThrow(/permiso/);
  });
});

describe('inventario', () => {
  it('idempotencia: repetir con la misma llave no duplica', async () => {
    const input = { warehouseCode: 'WH1', locationCode: 'A-01-01-02', sku: 'TORN-1', delta: 10, category: 'found', reasonCode: 'HALLAZGO' };
    const a = await env.services.bus.execute(env.admin, 'inventory.adjust', input, { idempotencyKey: 'k-1' });
    const b = await env.services.bus.execute(env.admin, 'inventory.adjust', input, { idempotencyKey: 'k-1' });
    expect(a.status).toBe('done');
    expect(b.status === 'done' && b.replayed).toBe(true);
    const [bal] = await env.sql`SELECT qty::float FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id WHERE l.code = 'A-01-01-02'`;
    expect(bal!.qty).toBe(10);
  });

  it('un código de barras de caja multiplica por su factor', async () => {
    const res = await run(env, env.admin, 'inventory.move', { warehouseCode: 'WH1', fromLocationCode: 'A-01-01-02', toLocationCode: 'A-01-02-01', sku: 'TORN-1', qty: 0.05 });
    expect(res.qty).toBe(0.05);
    // 17500000000018 es la caja de 100: mover "1" caja requiere 100 piezas.
    await expect(run(env, env.admin, 'inventory.move', { warehouseCode: 'WH1', fromLocationCode: 'A-01-01-02', toLocationCode: 'A-01-02-01', sku: '17500000000018', qty: 1 }))
      .rejects.toThrow(/saldo suficiente/);
  });

  it('no permite sacar más de lo que hay', async () => {
    await expect(run(env, env.admin, 'inventory.move', { warehouseCode: 'WH1', fromLocationCode: 'A-01-01-01', toLocationCode: 'A-01-02-02', sku: 'TORN-1', qty: 999 }))
      .rejects.toThrow(/saldo suficiente/);
  });

  it('un artículo con lote exige el lote', async () => {
    await expect(run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'B-01-01-01', sku: 'LECHE-1', delta: 5, category: 'found', reasonCode: 'HALLAZGO' }))
      .rejects.toThrow(/lote/);
  });

  it('los saldos siempre cuadran con el libro de movimientos', async () => {
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });
});

describe('correcciones de errores humanos', () => {
  it('corrige una captura equivocada sin contarla como faltante', async () => {
    const op = await makeUser(env, 'op-corr', ['operator', 'supervisor']);
    const adj = await run(env, op, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'B-01-01-02', sku: 'LECHE-1', lotCode: 'L-100', expiryDate: '2027-03-01', delta: 40, category: 'found', reasonCode: 'CARGA' });
    // Se tecleó 40 y eran 24: corrección con reemplazo.
    const fix = await run(env, op, 'movement.correct', { movementId: adj.movementId, reason: 'Tecleé 40 en vez de 24', replacement: { qty: 24 } });
    expect(fix.reversalId).toBeGreaterThan(0);
    expect(fix.replacementId).toBeGreaterThan(0);
    const [bal] = await env.sql`SELECT b.qty::float FROM wms.inventory_balance b JOIN wms.location l ON l.id = b.location_id WHERE l.code = 'B-01-01-02'`;
    expect(bal!.qty).toBe(24);
    const cats = await env.sql`SELECT category, corrects_movement_id FROM wms.inventory_movement WHERE corrects_movement_id = ${adj.movementId}`;
    expect(cats.every((c) => c.category === 'human_error')).toBe(true);
    // No se puede corregir dos veces.
    await expect(run(env, op, 'movement.correct', { movementId: adj.movementId, reason: 'otra vez' })).rejects.toThrow(/ya fue corregido/);
  });

  it('corregir el movimiento de otra persona pide aprobación', async () => {
    const adj = await run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'B-01-02-01', sku: 'TORN-1', delta: 3, category: 'found', reasonCode: 'HALLAZGO' });
    const sup = await makeUser(env, 'sup-corr', ['supervisor']);
    const out = await env.services.bus.execute(sup, 'movement.correct', { movementId: adj.movementId, reason: 'Era de otro artículo' });
    expect(out.status).toBe('pending_approval');
  });

  it('si el inventario ya se usó, explica la cadena', async () => {
    const adj = await run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'B-02-01-01', sku: 'TORN-1', delta: 4, category: 'found', reasonCode: 'HALLAZGO' });
    await run(env, env.admin, 'inventory.move', { warehouseCode: 'WH1', fromLocationCode: 'B-02-01-01', toLocationCode: 'B-02-01-02', sku: 'TORN-1', qty: 3 });
    await expect(run(env, env.admin, 'movement.correct', { movementId: adj.movementId, reason: 'Prueba de cadena' }))
      .rejects.toThrow(/movimiento\(s\) posteriores/);
    expect(await ledgerMatchesBalances(env.sql)).toBe(true);
  });
});

describe('configuración multinivel', () => {
  it('gana el nivel más específico y dice de dónde sale', async () => {
    const key = 'outbound.allocation_strategy';
    await run(env, env.admin, 'setting.set', { key, scopeKind: 'item_class', scopeCode: 'ALIM', value: 'FEFO' });
    const [item] = await env.sql`SELECT id FROM wms.item WHERE sku = 'LECHE-1'`;
    let r = await resolveSetting(env.sql, env.orgId, key, { itemId: item!.id });
    expect(r.value).toBe('FEFO');
    expect(r.source.scopeKind).toBe('item_class'); // heredado de la clase padre ALIM
    await run(env, env.admin, 'setting.set', { key, scopeKind: 'item', scopeCode: 'LECHE-1', value: 'LIFO' });
    r = await resolveSetting(env.sql, env.orgId, key, { itemId: item!.id });
    expect(r).toMatchObject({ value: 'LIFO', source: { scopeKind: 'item' } });
    await run(env, env.admin, 'setting.clear', { key, scopeKind: 'item', scopeCode: 'LECHE-1' });
    r = await resolveSetting(env.sql, env.orgId, key, { itemId: item!.id });
    expect(r.value).toBe('FEFO');
  });

  it('guarda historial de cada ajuste y regresa a una versión anterior en un clic', async () => {
    const key = 'outbound.allocation_strategy';
    await run(env, env.admin, 'setting.set', { key, scopeKind: 'warehouse', scopeCode: 'WH1', value: 'FIFO' });
    await run(env, env.admin, 'setting.set', { key, scopeKind: 'warehouse', scopeCode: 'WH1', value: 'FEFO' });
    let hist = await query(env, env.admin, 'view.setting_history', { key, scopeKind: 'warehouse', scopeCode: 'WH1' });
    expect(hist.map((h: { after: unknown }) => h.after)).toEqual(['FEFO', 'FIFO']);
    // Regresar el último cambio deja FIFO otra vez.
    await run(env, env.admin, 'setting.revert', { key, scopeKind: 'warehouse', scopeCode: 'WH1', auditId: hist[0].id });
    const [w] = await env.sql`SELECT id FROM wms.warehouse WHERE code = 'WH1'`;
    expect((await resolveSetting(env.sql, env.orgId, key, { warehouseId: w!.id })).value).toBe('FIFO');
    // Regresar el primer cambio quita el valor: el almacén vuelve a heredar.
    hist = await query(env, env.admin, 'view.setting_history', { key, scopeKind: 'warehouse', scopeCode: 'WH1' });
    expect(hist).toHaveLength(3);
    await run(env, env.admin, 'setting.revert', { key, scopeKind: 'warehouse', scopeCode: 'WH1', auditId: hist.at(-1).id });
    expect((await resolveSetting(env.sql, env.orgId, key, { warehouseId: w!.id })).source.scopeKind).not.toBe('warehouse');
    await expect(run(env, env.admin, 'setting.revert', { key: 'otra.cosa', scopeKind: 'warehouse', scopeCode: 'WH1', auditId: hist[0].id })).rejects.toThrow();
  });

  it('rechaza valores inválidos o niveles no permitidos', async () => {
    await expect(run(env, env.admin, 'setting.set', { key: 'outbound.allocation_strategy', scopeKind: 'org', value: 'RANDOM' })).rejects.toThrow(/Valor inválido/);
    await expect(run(env, env.admin, 'setting.set', { key: 'security.bulk_archive_threshold', scopeKind: 'warehouse', scopeCode: 'WH1', value: 5 })).rejects.toThrow(/no se configura/);
  });
});

describe('seguridad de cuentas', () => {
  it('congela a quien hace una ráfaga de acciones destructivas', async () => {
    const sup = await makeUser(env, 'rafaga', ['supervisor']);
    process.env.SECURITY_DESTRUCTIVE_MAX = '30';
    let frozen = false;
    for (let k = 0; k < 40 && !frozen; k++) {
      try {
        await run(env, sup, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'A-02-01-01', sku: 'TORN-1', delta: 1, category: 'found', reasonCode: 'HALLAZGO' });
      } catch (e) {
        frozen = /congelad/.test(String(e));
      }
    }
    expect(frozen).toBe(true);
    const [u] = await env.sql`SELECT frozen_at FROM wms.app_user WHERE username = 'rafaga'`;
    expect(u!.frozen_at).not.toBeNull();
    const [alert] = await env.sql`SELECT kind FROM wms.security_alert WHERE kind = 'destructive_burst'`;
    expect(alert).toBeTruthy();
  });
});

describe('auditoría encadenada', () => {
  it('sella la cadena y detecta alteraciones', async () => {
    await new Promise((r) => setTimeout(r, 1100));
    await sealAudit(env.sql);
    let v = await verifyAudit(env.sql);
    expect(v.ok).toBe(true);
    expect(v.checked).toBeGreaterThan(10);
    // Alguien con acceso de superusuario desactiva el trigger y altera una fila.
    await env.owner.unsafe('ALTER TABLE wms.audit_log DISABLE TRIGGER guard');
    await env.owner`UPDATE wms.audit_log SET after = '{"manipulado":true}' WHERE id = (SELECT min(id) + 3 FROM wms.audit_log)`;
    await env.owner.unsafe('ALTER TABLE wms.audit_log ENABLE TRIGGER guard');
    v = await verifyAudit(env.sql);
    expect(v.ok).toBe(false);
    expect(v.brokenAt?.reason).toMatch(/hash/);
  });
});

describe('aislamiento por organización en la base', () => {
  it('con la organización fijada, la base no deja ver ni escribir filas de otra', async () => {
    const { bootstrapOrganization } = await import('../src/modules/security.js');
    const other = await bootstrapOrganization(env.owner, {
      orgCode: 'OTRA', orgName: 'Otra', adminUsername: 'admin_otra', adminPassword: 'otra-password-123', adminName: 'Otra',
    });
    const s = env.sql;
    const seen = await s.begin(async (tx) => {
      await tx`SELECT set_config('wms.org_id', ${env.orgId}, true)`;
      return tx<{ org_id: string }[]>`SELECT DISTINCT org_id FROM wms.owner`;
    });
    expect(seen.map((r) => r.org_id)).toEqual([env.orgId]);
    await expect(s.begin(async (tx) => {
      await tx`SELECT set_config('wms.org_id', ${env.orgId}, true)`;
      await tx`INSERT INTO wms.owner (org_id, code, name) VALUES (${other.orgId}, 'X', 'Intruso')`;
    })).rejects.toThrow(/row-level security/);
  });
});

describe('llaves de API e integración', () => {
  it('rotar una llave da una nueva con los mismos permisos y la vieja vence pronto', async () => {
    {
      const admin = await otherOrg(env, 'LLAVES');
      const k = await run(env, admin, 'apikey.create', { name: 'erp', permissions: ['order.create'] });
      const r = await run(env, admin, 'apikey.rotate', { id: k.id, graceHours: 2 });
      expect(r.key).toMatch(/^aa_/);
      expect(r.key).not.toBe(k.key);
      const rows = await env.sql`SELECT id, permissions, expires_at FROM wms.api_key WHERE org_id = ${admin.orgId} ORDER BY created_at`;
      expect(rows[1]!.permissions).toEqual(['order.create']);
      const horas = ((rows[0]!.expires_at as Date).getTime() - Date.now()) / 3_600_000;
      expect(horas).toBeGreaterThan(1.9);
      expect(horas).toBeLessThan(2.1);
      // El rol de integración existe y no puede ajustar inventario.
      const [role] = await env.sql`SELECT permissions FROM wms.role WHERE code = 'integration' AND org_id = ${admin.orgId}`;
      expect(role!.permissions).toContain('order.create');
      expect(role!.permissions).not.toContain('inventory.adjust');
    }
  });
});
