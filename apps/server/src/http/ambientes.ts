// Rutas de ambientes (core/ambiente.ts y entorno/paquete.ts):
//
//   GET  /api/environment          marca del ambiente para la barra de la app (pública)
//   GET  /api/environment/export   descarga el paquete de configuración de tu organización
//   POST /api/environment/compare  compara un paquete contra este ambiente (con ensayo, sin guardar nada)
//
// Aplicar un paquete NO se hace desde la web a propósito: es un cambio grande
// que se corre con `pnpm entorno:aplicar` (ver docs/manuales/ambientes.md).
import type { Context, Hono } from 'hono';
import type { Services } from '../modules/index.js';
import type { Actor } from '../core/types.js';
import { hasPermission } from '../core/authz.js';
import { forbidden, invalid } from '../core/errors.js';
import { infoAmbiente } from '../core/ambiente.js';
import { comparar, informeEnTexto, leerPaquete, type Paquete } from '../entorno/paquete.js';
import { runQuery } from '../core/queries.js';
import { guardandoEnEspanol, t } from '../idiomas/index.js';

interface Helpers {
  requireActor: (c: Context<any>) => Actor; // el Env de Hono vive en app.ts
  enforceMfa: (actor: Actor, target: string) => Promise<void>;
}

/** Permiso para comparar (el rol admin lo tiene por su "*"; el de exportar lo revisa la consulta). */
export const PERMISO_COMPARAR = 'environment.compare';

export function registerEnvironmentRoutes(app: Hono<any>, services: Services, h: Helpers) {
  // Pública: solo dice en qué ambiente está el servidor y si salen mensajes hacia afuera.
  app.get('/api/environment', (c) => c.json(infoAmbiente()));

  app.get('/api/environment/export', async (c) => {
    const actor = h.requireActor(c);
    await h.enforceMfa(actor, 'view.environment_export');
    // Por la consulta: revisa el permiso y respeta el alcance por dueño de quien descarga.
    const p = (await runQuery(services.sql, services.registry, actor, 'view.environment_export', {})) as Paquete;
    const fecha = p.generado.slice(0, 10);
    c.header('content-disposition', `attachment; filename="configuracion-${p.origen.organizacion}-${p.origen.ambiente ?? 'sin-marca'}-${fecha}.json"`);
    return c.json(p);
  });

  app.post('/api/environment/compare', async (c) => {
    const actor = h.requireActor(c);
    await h.enforceMfa(actor, PERMISO_COMPARAR);
    if (!hasPermission(actor.permissions, PERMISO_COMPARAR)) throw forbidden(t('No tienes el permiso "{permission}".', { permission: PERMISO_COMPARAR }));
    const body = (await c.req.json().catch(() => null)) as { paquete?: unknown; archivarSobrantes?: boolean } | null;
    if (!body?.paquete) throw invalid(t('Manda el paquete en "paquete".'));
    let paquete;
    try {
      paquete = leerPaquete(body.paquete);
    } catch (err) {
      throw invalid(err instanceof Error ? err.message : String(err));
    }
    return c.json(await guardandoEnEspanol(async () => {
      const informe = await comparar(services, actor, paquete, { archivarSobrantes: !!body.archivarSobrantes });
      return { informe, texto: informeEnTexto(informe) };
    }));
  });
}
