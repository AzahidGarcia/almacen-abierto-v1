// Ejemplo 2: escuchar órdenes del WMS y confirmarlas.
//
//   ALMACEN_URL=https://wms.mi-almacen.mx ALMACEN_TOKEN=xxxx pnpm --filter @almacen/device-sdk exec tsx examples/escuchar-ordenes.ts
//
// Cada orden se confirma con { ok: true } o se rechaza con { ok: false, reason }.
// Así ninguna orden queda "en el aire".
import { connectDevice } from '../src/index.js';

const equipo = connectDevice({
  serverUrl: process.env.ALMACEN_URL ?? 'http://127.0.0.1:3000',
  deviceCode: process.env.ALMACEN_EQUIPO ?? 'LUZ-01',
  token: process.env.ALMACEN_TOKEN ?? '',
  log: console.log,
});

equipo.onCommand(async (orden) => {
  switch (orden.type) {
    case 'light_on':
      console.log(`Prender luz en ${orden.slot} mostrando ${orden.qty}`);
      // ...aquí va el código que habla con tu equipo...
      return { ok: true };
    case 'light_off':
      console.log(`Apagar luz en ${orden.slot}`);
      return { ok: true };
    case 'test':
      return { ok: true };
    default:
      return { ok: false, reason: `este equipo no sabe hacer "${orden.type}"` };
  }
});

console.log('Escuchando órdenes. Ctrl+C para salir.');
process.on('SIGINT', () => { void equipo.close().then(() => process.exit(0)); });
