// Ejemplo 1: mandar lecturas de un equipo propio al WMS.
//
//   ALMACEN_URL=https://wms.mi-almacen.mx ALMACEN_TOKEN=xxxx pnpm --filter @almacen/device-sdk exec tsx examples/enviar-lecturas.ts
//
// El token te lo da el WMS al registrar el equipo (se muestra una sola vez).
import { connectDevice } from '../src/index.js';

const equipo = connectDevice({
  serverUrl: process.env.ALMACEN_URL ?? 'http://127.0.0.1:3000',
  deviceCode: process.env.ALMACEN_EQUIPO ?? 'BASC-01',
  token: process.env.ALMACEN_TOKEN ?? '',
  log: console.log,
});

// Un peso estable de 1.25 kg (el contrato siempre usa gramos).
await equipo.send({ type: 'weight', grams: 1250, stable: true });
// Un código leído por un escáner.
await equipo.send({ type: 'scan', data: '7501234567890', symbology: 'EAN13' });
// "Sigo vivo": útil cada minuto para que el WMS sepa que el equipo está conectado.
await equipo.send({ type: 'heartbeat', info: { firmware: '1.0.0' } });

console.log('Listo: 3 eventos enviados.');
await equipo.close();
