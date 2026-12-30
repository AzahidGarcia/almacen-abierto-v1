// Ambientes: consultas del paquete de configuración (ver entorno/paquete.ts).
//
// Son consultas (solo lectura). Aplicar un paquete no es un comando suelto:
// lo hace `pnpm entorno:aplicar`, que ejecuta los comandos de siempre
// (almacenes, ubicaciones, artículos...) en una sola transacción.
// Registrarlas aquí también pone sus permisos en el catálogo de Roles.
import { z } from 'zod';
import type { Registry } from '../core/registry.js';
import { invalid } from '../core/errors.js';
import { compararSoloLectura, exportar, leerPaquete } from '../entorno/paquete.js';
import { m } from '../idiomas/index.js';

export function registerEnvironment(r: Registry) {
  r.query({
    name: 'view.environment_export',
    // La lista es SECCIONES (entorno/secciones.ts); la prueba idiomas.test.ts avisa si falta una.
    description:
      m('Configuración y datos maestros de este ambiente como paquete por código (sin ids, tokens ni datos personales) para llevarla a otro ambiente. Secciones: roles, duenos, clases, familias, tipos_ubicacion, almacenes, zonas, ubicaciones, articulos, grupos_almacenaje, grupos_asignaciones, compatibilidad, campos_personalizados, ajustes, reglas_propias, plantillas_ola, equipos, vistas_por_rol, disenos.'),
    permission: 'environment.export',
    input: z.object({ secciones: z.array(z.string()).optional() }),
    async handler(ctx, i) {
      return exportar(ctx.db, ctx.orgId, { secciones: i.secciones });
    },
  });

  r.query({
    name: 'view.environment_compare',
    description:
      m('Compara un paquete de configuración contra este ambiente: nuevo, cambiado (antes y después), solo en destino y conflictos. Sin ensayo; la ruta POST /api/environment/compare y `pnpm entorno:comparar` además ensayan cada cambio.'),
    permission: 'environment.compare',
    input: z.object({ paquete: z.unknown(), archivarSobrantes: z.boolean().default(false) }),
    async handler(ctx, i) {
      let paquete;
      try {
        paquete = leerPaquete(i.paquete);
      } catch (err) {
        throw invalid(err instanceof Error ? err.message : String(err));
      }
      return compararSoloLectura(ctx.db, ctx.orgId, paquete, i.archivarSobrantes);
    },
  });
}
