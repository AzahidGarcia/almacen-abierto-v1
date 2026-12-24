// Capa "local": personalizaciones de quien instala almacen-abierto.
//
// Aquí puedes agregar ganchos o reemplazos a cualquier comando SIN tocar el
// núcleo. Las reglas del núcleo (permisos, saldos, auditoría) siguen activas.
//
// Ejemplo: exigir una nota en todos los ajustes de la clase "CONTROLADOS".
//
//   import type { ModuleRegistrar } from '../modules/index.js';
//   import { invalid } from '../core/errors.js';
//   export const exigirNota: ModuleRegistrar = (r) => {
//     r.extend('inventory.adjust', {
//       layer: 'local',
//       apiVersion: 1, // versión de la API de extensiones; si cambia, el servidor avisa al arrancar
//       async before(ctx, input: { note?: string }) {
//         // Usa invalid() (o forbidden/conflict de core/errors.ts) para que la persona vea
//         // tu mensaje; un Error común se muestra como "error inesperado".
//         if (!input.note) throw invalid('En este almacén todo ajuste lleva nota.');
//       },
//     });
//   };
//
// y agrégalo al arreglo que devuelve loadLocalModules().
//
// Reglas propias en TypeScript (mismo motor y mismos puntos de enganche que
// las reglas de la pantalla Reglas): mira ./ejemplo-regla.ts y la sección
// "Reglas en código" de docs/manual-reglas-propias.md.
import type { ModuleRegistrar } from '../modules/index.js';

export function loadLocalModules(): ModuleRegistrar[] {
  return [];
}
