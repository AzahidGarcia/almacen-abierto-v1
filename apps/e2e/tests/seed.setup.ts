// Prepara la instalación: organización, administrador con MFA, operador,
// un almacén pequeño e inventario inicial.
import { expect, test as setup } from '@playwright/test';
import { ADMIN_USER, CSRF, OPERATOR_USER, cmd, freshTotp, login, newSecrets, saveSecrets } from './helpers';

setup('instalación de prueba', async ({ request }) => {
  setup.setTimeout(90_000); // puede esperar una ventana nueva de código de segundo factor
  const s = newSecrets();
  const status = await (await request.get('/api/setup/status')).json();
  expect(status.needsSetup).toBe(true);
  const res = await request.post('/api/setup', {
    data: { setupToken: process.env.E2E_SETUP_TOKEN, orgCode: 'E2E', orgName: 'Bodega de prueba', adminUsername: ADMIN_USER, adminPassword: s.adminPassword, adminName: 'Admin E2E' },
  });
  expect(res.ok()).toBeTruthy();
  let session = await login(request, ADMIN_USER, s.adminPassword);
  // El rol admin exige segundo factor: se activa antes de cualquier otra cosa.
  const begin = await cmd(request, session, 'me.mfa_begin', {});
  s.totpSecret = begin.result.secret as string;
  saveSecrets(s);
  await cmd(request, session, 'me.mfa_confirm', { code: await freshTotp(s.totpSecret!) });
  session = await login(request, ADMIN_USER, s.adminPassword, await freshTotp(s.totpSecret!));
  // La sesión del administrador se guarda para que las pruebas de pantallas no
  // tengan que esperar una ventana nueva de código de segundo factor.
  await request.storageState({ path: '.auth/admin.json' });

  await cmd(request, session, 'warehouse.create', { code: 'CDMX', name: 'Centro' });
  await cmd(request, session, 'zone.create', { warehouseCode: 'CDMX', code: 'STO', name: 'Almacenaje', kind: 'storage' });
  for (const code of ['A-01', 'A-02', 'A-03']) await cmd(request, session, 'location.create', { warehouseCode: 'CDMX', zoneCode: 'STO', code });
  await cmd(request, session, 'item.create', { sku: 'TOR', description: 'Tornillo 1/4' });
  // Almacén ESC: su pantalla Mover exige escanear (no se acepta lo tecleado a mano).
  await cmd(request, session, 'warehouse.create', { code: 'ESC', name: 'Solo escaneo' });
  await cmd(request, session, 'zone.create', { warehouseCode: 'ESC', code: 'STO', name: 'Almacenaje', kind: 'storage' });
  for (const code of ['E-01', 'E-02']) await cmd(request, session, 'location.create', { warehouseCode: 'ESC', zoneCode: 'STO', code });
  await cmd(request, session, 'setting.set', { key: 'ui.rf_variants', scopeKind: 'warehouse', scopeCode: 'ESC', value: [{ flow: 'move', requireScan: true, steps: [] }] });
  // Asistente con el proveedor simulado (el servidor de pruebas usa AI_PROVIDER=simulado).
  await cmd(request, session, 'setting.set', { key: 'ai.enabled', scopeKind: 'org', value: true });
  // 40 unidades: por debajo del umbral de aprobación de ajustes (50), así queda aplicado de inmediato.
  const adj = await cmd(request, session, 'inventory.adjust', { warehouseCode: 'CDMX', locationCode: 'A-01', sku: 'TOR', delta: 40, category: 'found', reasonCode: 'INICIAL' });
  expect(adj.status).toBe('done');
  await cmd(request, session, 'user.create', { username: OPERATOR_USER, displayName: 'Operador', password: s.operatorTemp, roles: ['operator'], allWarehouses: true });
  // El operador entra con contraseña temporal y la cambia.
  const opSession = await login(request, OPERATOR_USER, s.operatorTemp);
  const ch = await request.post('/api/auth/change-password', {
    data: { currentPassword: s.operatorTemp, newPassword: s.operatorPassword }, headers: { ...CSRF, authorization: `Bearer ${opSession}` },
  });
  expect(ch.ok()).toBeTruthy();
  await login(request, OPERATOR_USER, s.operatorPassword);
  await request.storageState({ path: '.auth/operator.json' });
});
