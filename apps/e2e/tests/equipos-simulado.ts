// Ayudas para las pruebas de equipos externos.
//
// Las pruebas de equipos corren contra el servidor REAL (device.register,
// /api/device-tools/test, view.devices, view.device_activity). Lo único que se
// simula es lo que no existe en CI:
//
//   bascula(page): una báscula USB falsa para WebSerial. Reemplaza
//   navigator.serial antes de abrir la app y manda "ST,GS,+0001.250kg" cada
//   300 ms, como una báscula en modo continuo.
//
// En CI no hay gateway encendido: la prueba de una impresora de red recibe del
// servidor real que nadie recogió la orden ("revisa que el gateway esté
// encendido"). El camino completo con gateway y simuladores se prueba en
// apps/server/test/equipos-cable.test.ts.
import type { Page } from '@playwright/test';

export async function bascula(page: Page) {
  await page.addInitScript(() => {
    const enc = new TextEncoder();
    let timer: ReturnType<typeof setInterval> | undefined;
    const port = {
      readable: new ReadableStream<Uint8Array>({
        start(c) {
          timer = setInterval(() => c.enqueue(enc.encode('ST,GS,+0001.250kg\r\n')), 300);
        },
        cancel() {
          clearInterval(timer);
        },
      }),
      writable: new WritableStream<Uint8Array>(),
      open: async () => undefined,
      close: async () => clearInterval(timer),
      getInfo: () => ({ usbVendorId: 0x1234, usbProductId: 0x5678 }),
    };
    Object.defineProperty(navigator, 'serial', {
      configurable: true,
      value: {
        requestPort: async () => port,
        getPorts: async () => [],
        addEventListener: () => undefined,
      },
    });
  });
}
