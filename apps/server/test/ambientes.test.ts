// Ambientes: paquete de configuración (exportar, comparar, aplicar),
// anonimización de una copia de producción y marca de ambiente (APP_ENV).
//
// Para no levantar dos servidores, los "dos ambientes" son dos organizaciones
// en la misma base: ORIGEN (la de siempre, DEMO) y DESTINO. El paquete se
// exporta de una y se aplica en la otra, igual que entre dos bases.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { aplicar, comparar, exportar, informeEnTexto, leerPaquete, type Paquete } from '../src/entorno/paquete.js';
import { anonimizar } from '../src/entorno/anonimizar.js';
import { appEnv, infoAmbiente, motivoBloqueo, salidaPermitida } from '../src/core/ambiente.js';
import { createApp } from '../src/http/app.js';
import { basicWarehouse, createTestEnv, makeUser, query, run, type TestEnv } from './helpers.js';
import { bootstrapOrganization } from '../src/modules/security.js';
import { loadUserActor } from '../src/security/actors.js';
import type { Actor } from '../src/core/types.js';

let env: TestEnv;
let destino: Actor; // administrador de la organización DESTINO
let paquete: Paquete;

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** La configuración del origen: un poco de todo lo que viaja en el paquete. */
async function montarOrigen() {
  const a = env.admin;
  await run(env, a, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: [] });
  await basicWarehouse(env, 'WH1');
  await run(env, a, 'location_type.create', { code: 'RACK', name: 'Rack selectivo' });
  await run(env, a, 'owner.create', { code: 'FARMA', name: 'Farmacia' });
  await run(env, a, 'item_class.create', { code: 'LACTEOS', name: 'Lácteos' });
  await run(env, a, 'item_family.create', { code: 'ALIM', name: 'Alimentos', level: 'department' });
  await run(env, a, 'item_family.create', { code: 'BEB', name: 'Bebidas', level: 'family', parentCode: 'ALIM' });
  await run(env, a, 'item.create', {
    sku: 'LECHE-1L', description: 'Leche 1 L', itemClassCode: 'LACTEOS', lotControlled: true, expiryControlled: true, weightKg: 1.05,
    uoms: [{ uom: 'PZA', factor: 1, level: 'piece' }, { uom: 'CAJA', factor: 12, level: 'case' }, { uom: 'TAR', factor: 960, level: 'pallet' }],
    barcodes: ['7501055300013'],
  });
  await run(env, a, 'item.uom_set', { sku: 'LECHE-1L', uom: 'TAR', factor: 960, level: 'pallet', ti: 10, hi: 8 });
  await run(env, a, 'item.family_assign', { familyCode: 'BEB', skus: ['LECHE-1L'] });
  await run(env, a, 'item.create', { sku: 'PARA-500', ownerCode: 'FARMA', description: 'Paracetamol 500 mg', controlled: true });
  await run(env, a, 'role.upsert', { code: 'calidad', name: 'Calidad', permissions: ['view.inventory', 'inventory.change_status'] });
  await run(env, a, 'storage_group.create', { code: 'SECO', name: 'Seco', category: 'moisture' });
  await run(env, a, 'storage_group.create', { code: 'HUMEDO', name: 'Húmedo', category: 'moisture' });
  await run(env, a, 'storage_group.assign', { groupCode: 'HUMEDO', targetKind: 'item_class', targetCode: 'LACTEOS' });
  await run(env, a, 'storage_group.rule_set', { groupA: 'SECO', groupB: 'HUMEDO', separation: 'location' });
  await run(env, a, 'custom_field.define', { entity: 'item', code: 'registro_sanitario', label: 'Registro sanitario', dataType: 'text' });
  await run(env, a, 'setting.set', { key: 'outbound.allocation_strategy', scopeKind: 'warehouse', scopeCode: 'WH1', value: 'FEFO' });
  await run(env, a, 'location.update', { warehouseCode: 'WH1', code: 'A-01-01-01', maxWeightKg: 900, pickSequence: 5 });
  await run(env, a, 'rule.create', {
    code: 'NO-QUIMICOS', name: 'Avisar químicos', hook: 'adjust.validate',
    definition: { when: { field: 'item.sku', op: 'eq', value: 'CLORO' }, then: [{ action: 'warn', message: 'Revisa el cloro' }] },
  });
  await run(env, a, 'rule.set_status', { code: 'NO-QUIMICOS', status: 'testing' });
  await run(env, a, 'wave.template_set', { warehouseCode: 'WH1', code: 'MANANA', name: 'Ola de la mañana', stagingLocationCode: 'PACK-01', maxOrders: 50 });
  await run(env, a, 'device.register', { warehouseCode: 'WH1', code: 'IMP-01', name: 'Impresora de empaque', kind: 'printer', protocol: 'tcp', config: { host: '10.0.0.5', port: 9100 } });
  await run(env, a, 'view_pref.save', { viewKey: 'inventario', name: 'Solo caducidad', roleCode: 'supervisor', config: { order: ['sku', 'qty'], hidden: [], filters: {}, search: '', sort: { col: 'qty', dir: 1 } } });
}

beforeAll(async () => {
  env = await createTestEnv();
  await montarOrigen();
  // El destino es "la misma empresa en otro ambiente": su dueño por defecto se llama igual (DEMO).
  const { adminUserId } = await bootstrapOrganization(env.owner, {
    orgCode: 'DESTINO', orgName: 'Destino', ownerCode: 'DEMO', ownerName: 'Demo',
    adminUsername: 'admin_destino', adminPassword: 'admin-password-123', adminName: 'Admin destino',
  });
  destino = (await loadUserActor(env.sql, adminUserId))!;
  await run(env, destino, 'setting.set', { key: 'security.mfa_required_roles', scopeKind: 'org', value: [] });
  paquete = await exportar(env.sql, env.orgId);
}, 120_000);
afterAll(async () => env?.close());

describe('exportar', () => {
  it('arma un archivo por código, sin ids, tokens ni contraseñas', () => {
    const texto = JSON.stringify(paquete);
    expect(texto).not.toMatch(UUID);
    expect(texto).not.toMatch(/token_hash|password_hash|"token"|mfa_secret/i);
    expect(paquete.formato).toBe('almacen-abierto/paquete-configuracion');
    expect(paquete.secciones.ubicaciones!.find((u) => u.code === 'A-01-01-01')).toMatchObject({ warehouseCode: 'WH1', zoneCode: 'STO', maxWeightKg: 900 });
    const leche = paquete.secciones.articulos!.find((r) => r.sku === 'LECHE-1L')!;
    expect(leche).toMatchObject({ familyCode: 'BEB', itemClassCode: 'LACTEOS', baseUom: 'PZA' });
    expect((leche.uoms as { uom: string; ti: number | null }[]).find((u) => u.uom === 'TAR')!.ti).toBe(10);
    expect(paquete.secciones.equipos![0]).not.toHaveProperty('token');
    // El mismo contenido da la misma huella: sirve para versionar el archivo en git.
    expect(leerPaquete(JSON.parse(texto)).huella).toBe(paquete.huella);
  });

  it('rechaza archivos que no son paquetes o de una versión más nueva', () => {
    expect(() => leerPaquete({ hola: 1 })).toThrow(/no es un paquete/i);
    expect(() => leerPaquete({ ...paquete, version: 99 })).toThrow(/versión 99/);
    expect(() => leerPaquete({ ...paquete, secciones: { inventario: [] } })).toThrow(/no conoce/);
  });
});

describe('comparar y aplicar en otro ambiente', () => {
  it('con diferencias: dice qué es nuevo, qué cambia (antes y después) y qué solo está en destino', async () => {
    // El destino ya tiene el almacén con otro nombre y una zona que el origen no tiene.
    await run(env, destino, 'warehouse.create', { code: 'WH1', name: 'Nombre viejo' });
    await run(env, destino, 'zone.create', { warehouseCode: 'WH1', code: 'VIEJA', name: 'Zona vieja' });
    const inf = await comparar(env.services, destino, paquete);
    const wh = inf.filas.find((f) => f.seccion === 'almacenes' && f.clave === 'WH1')!;
    expect(wh.estado).toBe('cambiado');
    expect(wh.cambios).toContainEqual({ campo: 'name', antes: 'Nombre viejo', despues: 'Almacén WH1' });
    expect(inf.filas.find((f) => f.seccion === 'zonas' && f.clave === 'WH1/VIEJA')!.estado).toBe('solo_destino');
    expect(inf.filas.find((f) => f.seccion === 'articulos' && f.clave === 'FARMA/PARA-500')!.estado).toBe('nuevo');
    expect(inf.resumen.nuevos).toBeGreaterThan(20);
    expect(inf.simulado).toBe(true);
    // Comparar no guarda nada.
    const [n] = await env.sql<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.location l JOIN wms.warehouse w ON w.id = l.warehouse_id
      JOIN wms.organization o ON o.id = w.org_id WHERE o.code = 'DESTINO'`;
    expect(n!.n).toBe(0);
    const texto = informeEnTexto(inf);
    expect(texto).toMatch(/En pocas palabras/);
    expect(texto).toMatch(/name: Nombre viejo → Almacén WH1/);
  });

  it('aplica en una sola transacción con los comandos del bus, nunca borra, y la segunda vez no cambia nada', async () => {
    const inf = await aplicar(env.services, destino, paquete);
    expect(inf.error).toBeUndefined();
    expect(inf.aplicado).toBe(true);
    expect(inf.resumen.conflictos).toBe(0);
    // La zona que solo estaba en destino sigue ahí (no se borra ni se archiva sin pedirlo).
    const [z] = await env.sql`SELECT z.archived_at FROM wms.zone z JOIN wms.warehouse w ON w.id = z.warehouse_id WHERE w.org_id = ${destino.orgId} AND z.code = 'VIEJA'`;
    expect(z!.archived_at).toBeNull();
    // Quedó en la auditoría como cambios del administrador del destino.
    const [aud] = await env.sql<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.audit_log WHERE org_id = ${destino.orgId} AND actor_id = ${destino.id} AND action = 'item.create'`;
    expect(aud!.n).toBe(2);
    // El equipo se registró con un token propio del destino (no viaja).
    const [d] = await env.sql`SELECT token_hash FROM wms.device WHERE org_id = ${destino.orgId} AND code = 'IMP-01'`;
    const [o] = await env.sql`SELECT token_hash FROM wms.device WHERE org_id = ${env.orgId} AND code = 'IMP-01'`;
    expect(d!.token_hash).not.toBe(o!.token_hash);
    // Idempotente: la segunda vez todo sale igual y no hay nada que ejecutar.
    const otra = await aplicar(env.services, destino, paquete);
    expect(otra.resumen).toMatchObject({ nuevos: 0, cambiados: 0, comandos: 0 });
    // Lo exportado del destino trae lo mismo que el origen en cada sección.
    const deDestino = await exportar(env.sql, destino.orgId);
    for (const s of ['ubicaciones', 'articulos', 'roles', 'compatibilidad', 'reglas_propias', 'plantillas_ola', 'equipos', 'vistas_por_rol', 'campos_personalizados']) {
      expect(deDestino.secciones[s], s).toEqual(paquete.secciones[s]);
    }
  });

  it('archiva lo que solo está en destino solo si se pide', async () => {
    const inf = await aplicar(env.services, destino, { ...paquete, secciones: { zonas: paquete.secciones.zonas! } }, { archivarSobrantes: true });
    const vieja = inf.filas.find((f) => f.clave === 'WH1/VIEJA')!;
    // Las zonas no tienen comando de archivar: se avisa y se queda.
    expect(vieja.conflictos[0]).toMatch(/No hay un comando para archivar/);
    expect(inf.error).toBeUndefined();
  });
});

describe('conflictos', () => {
  it('ubicación con inventario, unidad distinta con movimientos y código repetido: se rechaza esa parte con motivo', async () => {
    // En destino: inventario en A-01-01-01, el artículo LECHE-1L con movimientos, y otro artículo con el código de barras.
    await run(env, destino, 'item.create', { sku: 'OTRA', description: 'Otra cosa', barcodes: ['7509999999990'] });
    await run(env, destino, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'LECHE-1L', delta: 24, category: 'found', reasonCode: 'INICIAL', lotCode: 'L1', expiryDate: '2030-01-31' });

    const cambiado = structuredClone(paquete);
    const ubic = cambiado.secciones.ubicaciones!.find((u) => u.code === 'A-01-01-01')!;
    ubic.maxWeightKg = 500; // con inventario: no
    ubic.pickSequence = 9;  // la secuencia sí se puede
    const leche = cambiado.secciones.articulos!.find((r) => r.sku === 'LECHE-1L')!;
    leche.baseUom = 'LT';   // unidad base distinta con movimientos: no
    (leche.uoms as { uom: string; factor: number }[]).find((u) => u.uom === 'CAJA')!.factor = 6; // factor de caja con inventario: no
    leche.description = 'Leche entera 1 L'; // esto sí
    (leche.barcodes as { barcode: string; uom: string }[]).push({ barcode: '7509999999990', uom: 'PZA' }); // repetido: no
    cambiado.secciones.roles!.push({ ...cambiado.secciones.roles![0]! }); // código repetido en el archivo

    const inf = await aplicar(env.services, destino, cambiado);
    expect(inf.error).toBeUndefined();
    const c = (s: string, k: string) => inf.filas.find((f) => f.seccion === s && f.clave === k)!.conflictos.join(' | ');
    expect(c('ubicaciones', 'WH1/A-01-01-01')).toMatch(/tiene 24 unidades.*maxWeightKg/);
    expect(c('articulos', 'DEMO/LECHE-1L')).toMatch(/unidad base.*ya tiene movimientos/);
    expect(c('articulos', 'DEMO/LECHE-1L')).toMatch(/CAJA.*de 12 a 6/);
    expect(c('articulos', 'DEMO/LECHE-1L')).toMatch(/Código repetido: 7509999999990 ya es del artículo DEMO\/OTRA/);
    expect(inf.filas.some((f) => f.seccion === 'roles' && /repetido en el archivo/.test(f.conflictos.join()))).toBe(true);

    // Lo que no chocaba sí se aplicó.
    const [loc] = await env.sql`SELECT l.pick_sequence, l.max_weight_kg::float AS w FROM wms.location l JOIN wms.warehouse w ON w.id = l.warehouse_id
      WHERE w.org_id = ${destino.orgId} AND l.code = 'A-01-01-01'`;
    expect(loc).toMatchObject({ pick_sequence: 9, w: 900 });
    const [it] = await env.sql`SELECT description, base_uom FROM wms.item WHERE org_id = ${destino.orgId} AND sku = 'LECHE-1L'`;
    expect(it).toMatchObject({ description: 'Leche entera 1 L', base_uom: 'PZA' });
    const [u] = await env.sql`SELECT u.factor::float AS f FROM wms.item_uom u JOIN wms.item i ON i.id = u.item_id WHERE i.org_id = ${destino.orgId} AND i.sku = 'LECHE-1L' AND u.uom = 'CAJA'`;
    expect(u!.f).toBe(12);
  });

  it('lo que el ensayo con el bus rechaza también sale como conflicto, y quien no tiene permisos no aplica nada', async () => {
    const malo = structuredClone(paquete);
    malo.secciones = { zonas: [{ warehouseCode: 'NOEXISTE', code: 'Z1', name: 'Zona', kind: 'storage' }] };
    const inf = await comparar(env.services, destino, malo);
    expect(inf.filas[0]!.conflictos.join()).toMatch(/Al ensayarlo falla: .*NOEXISTE/);
    expect(inf.resumen.comandos).toBe(0);

    const op = await makeUser(env, 'operador_amb', ['operator']);
    const sinPermiso = await comparar(env.services, op, { ...paquete, secciones: { tipos_ubicacion: [{ code: 'NUEVO', name: 'Nuevo' }] } });
    expect(sinPermiso.filas[0]!.conflictos.join()).toMatch(/permiso/);
  });
});

describe('consultas y permisos', () => {
  it('la consulta view.environment_export da el mismo paquete y la de comparar no guarda nada', async () => {
    const q = await query<Paquete>(env, env.admin, 'view.environment_export');
    expect(q.huella).toBe(paquete.huella);
    const inf = await query<{ simulado: boolean; resumen: { comandos: number } }>(env, destino, 'view.environment_compare', { paquete });
    expect(inf.simulado).toBe(false);
    const op = await makeUser(env, 'operador_exp', ['operator']);
    await expect(query(env, op, 'view.environment_export')).rejects.toThrow(/environment.export/);
  });

  it('en el ambiente de archivo histórico el bus rechaza capturas', async () => {
    const before = process.env.APP_ENV;
    process.env.APP_ENV = 'archivo';
    try {
      await expect(run(env, env.admin, 'owner.create', { code: 'NO', name: 'No' })).rejects.toThrow(/archivo histórico/);
      // Lo personal sí (preferencias de accesibilidad), para poder entrar y consultar.
      await run(env, env.admin, 'me.set_accessibility', { contrast: 'alto' }).catch((e: Error) => expect(e.message).not.toMatch(/archivo/));
    } finally {
      if (before === undefined) delete process.env.APP_ENV;
      else process.env.APP_ENV = before;
    }
  });
});

describe('copia de producción a pruebas', () => {
  it('anonimiza personas, contactos y direcciones; invalida accesos; apaga salidas y equipos', async () => {
    await run(env, env.admin, 'partner.create', { kind: 'customer', code: 'CLI-1', name: 'Tiendita', contact: { email: 'ana@ejemplo.mx', phone: '5512345678' } });
    await run(env, env.admin, 'order.create', { warehouseCode: 'WH1', orderNumber: 'P-ANON', customerCode: 'CLI-1', shipTo: { name: 'Ana Pérez', street: 'Calle 1', city: 'Toluca', postalCode: '50000' }, lines: [{ sku: 'LECHE-1L', qty: 1 }] });
    await makeUser(env, 'juan.perez', ['operator']);
    const n = await anonimizar(env.owner, { conservarUsuario: 'admin', passwordConservado: 'nueva-clave-de-pruebas' });
    expect(n.usuarios).toBeGreaterThan(0);

    const users = await env.sql<{ username: string; display_name: string }[]>`SELECT username, display_name FROM wms.app_user WHERE org_id = ${env.orgId}`;
    expect(users.map((u) => u.username)).toContain('admin');
    expect(users.map((u) => u.username)).not.toContain('juan.perez');
    expect(users.every((u) => u.username === 'admin' || /^usuario-\d+$/.test(u.username))).toBe(true);
    const [p] = await env.sql`SELECT contact FROM wms.partner WHERE org_id = ${env.orgId} AND code = 'CLI-1'`;
    expect(p!.contact).toEqual({});
    const [o] = await env.sql`SELECT ship_to FROM wms.outbound_order WHERE org_id = ${env.orgId} AND order_number = 'P-ANON'`;
    expect(o!.ship_to).toEqual({ city: 'Toluca', postalCode: '50000' });
    // El historial ya no trae el nombre de la persona.
    const [log] = await env.sql<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.command_log WHERE payload::text LIKE '%Ana Pérez%' OR payload::text LIKE '%juan.perez%'`;
    expect(log!.n).toBe(0);
    const [aud] = await env.sql<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.audit_log WHERE after::text LIKE '%Ana Pérez%' OR after::text LIKE '%ana@ejemplo.mx%'`;
    expect(aud!.n).toBe(0);
    // Equipos desactivados y con token nuevo; sesiones y llaves revocadas.
    const devs = await env.sql<{ status: string; token_hash: string }[]>`SELECT status, token_hash FROM wms.device`;
    expect(devs.every((d) => d.status === 'disabled' && d.token_hash.startsWith('anonimizado-'))).toBe(true);
    const [s] = await env.sql<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.session WHERE revoked_at IS NULL`;
    expect(s!.n).toBe(0);
    // El usuario conservado entra con su contraseña nueva; los demás no.
    const app = createApp(env.services);
    const login = (username: string, password: string) => app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }) });
    expect((await login('admin', 'nueva-clave-de-pruebas')).status).toBe(200);
    expect((await login('admin', 'admin-password-123')).status).toBe(401);
  });
});

describe('marca de ambiente (APP_ENV)', () => {
  it('lee el ambiente, bloquea salidas fuera de producción salvo que se habiliten', () => {
    expect(appEnv({})).toBeNull();
    expect(appEnv({ APP_ENV: 'Producción' })).toBe('produccion');
    expect(appEnv({ APP_ENV: 'test' })).toBe('pruebas');
    expect(appEnv({ APP_ENV: 'algo-raro' })).toBe('pruebas'); // lo desconocido se trata como pruebas
    expect(salidaPermitida('webhooks', {})).toBe(true); // sin APP_ENV: como siempre
    expect(salidaPermitida('webhooks', { APP_ENV: 'produccion' })).toBe(true);
    expect(salidaPermitida('webhooks', { APP_ENV: 'pruebas' })).toBe(false);
    expect(salidaPermitida('impresoras', { APP_ENV: 'desarrollo', PERMITIR_SALIDAS: 'impresoras' })).toBe(true);
    expect(salidaPermitida('webhooks', { APP_ENV: 'desarrollo', PERMITIR_SALIDAS: 'impresoras' })).toBe(false);
    expect(salidaPermitida('webhooks', { APP_ENV: 'archivo', PERMITIR_SALIDAS: 'todas' })).toBe(true);
    expect(motivoBloqueo('webhooks', { APP_ENV: 'pruebas' })).toMatch(/PERMITIR_SALIDAS=webhooks/);
    expect(infoAmbiente({ APP_ENV: 'pruebas' })).toMatchObject({ ambiente: 'pruebas', label: 'Pruebas', salidas: { webhooks: false, impresoras: false } });
  });

  it('la ruta pública dice el ambiente y la de comparar pide permiso', async () => {
    const before = process.env.APP_ENV;
    process.env.APP_ENV = 'pruebas';
    try {
      const app = createApp(env.services);
      const res = await app.request('/api/environment');
      expect(await res.json()).toMatchObject({ ambiente: 'pruebas', color: expect.any(String) });
      const sin = await app.request('/api/environment/compare', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
      expect(sin.status).toBe(401);
    } finally {
      if (before === undefined) delete process.env.APP_ENV;
      else process.env.APP_ENV = before;
    }
  });
});
