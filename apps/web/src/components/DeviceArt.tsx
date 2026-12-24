// Dibujos sencillos de cada tipo de equipo para el asistente "Conectar un
// equipo". Trazo con currentColor (toma el color del tema y del alto
// contraste). Son decorativos: el nombre del equipo va en texto al lado.
import type { DeviceKind } from '@almacen/device-contract';

const ART: Record<DeviceKind, string> = {
  // Pistola: cuerpo, gatillo y haz de luz.
  scanner: 'M10 18h30l6 8H22l-4 22h-8l4-22h-4zM46 22h10M46 26l10 4M46 18l10-4M26 30l2 4',
  // Impresora con etiqueta saliendo.
  printer: 'M12 20h40v22H12zM18 20v-8h28v8M20 42v12h24V42M24 48h16M44 28h4',
  // Báscula: plato y base con pantalla.
  scale: 'M10 24h44M18 24v-4M46 24v-4M14 30h36v22H14zM24 36h16v8H24z',
  // Lector RFID: antena con ondas.
  rfid_reader: 'M16 14h20v36H16zM22 22h8M22 28h8M42 22a10 10 0 0 1 0 20M48 16a18 18 0 0 1 0 32',
  // Banda con rodillos y caja.
  conveyor: 'M6 40h52M6 48h52M12 44h0M24 44h0M36 44h0M48 44h0M22 22h20v18H22z',
  // Sorter: banda que se abre en dos carriles.
  sorter: 'M6 32h24M30 32l24-14M30 32l24 14M14 26h10v12H14zM44 12l10 6-6 8',
  // Diadema con micrófono.
  voice: 'M14 34a18 18 0 0 1 36 0M10 34h8v14h-8zM46 34h8v14h-8zM50 48c0 6-8 8-14 8',
  // Repisa con luces y números.
  light_module: 'M6 20h52M6 40h52M14 26h10v8H14zM40 26h10v8H40zM19 14v-4M45 14v-4M16 12l-3-3M48 12l3-3',
  // Robot móvil con estante encima.
  robot_fleet: 'M12 36h40v12H12zM18 52a4 4 0 1 0 0-1M46 52a4 4 0 1 0 0-1M20 36V16h24v20M20 26h24',
  // Caja con signo de pregunta.
  other: 'M12 14h40v36H12zM26 26a6 6 0 1 1 8 5c-2 1-2 3-2 5M32 42h0',
};

export function DeviceArt({ kind, size = 64 }: { kind: DeviceKind; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth={2.4}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={ART[kind]} />
    </svg>
  );
}
