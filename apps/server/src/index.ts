// Punto de entrada: aplica migraciones, levanta la API, sirve la app web
// (si está compilada) y arranca el worker.
//
// Lo corre `pnpm --filter @almacen/server dev` (tsx) o `node dist/index.js` en
// la imagen Docker. Arma los servicios con modules/index.ts, las rutas con
// http/app.ts y el trabajo en segundo plano con worker.ts.
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { createSql } from './db/client.js';
import { migrate } from './db/migrate.js';
import { createApp } from './http/app.js';
import { createServices } from './modules/index.js';
import { startWorker } from './worker.js';
import { checkForUpdate } from './core/version.js';
import { loadLocalModules } from './local/index.js';
import { logger, setDefaultLogLevel } from './obs/log.js';

// El servidor registra en nivel info salvo que LOG_LEVEL diga otra cosa (obs/log.ts).
setDefaultLogLevel('info');

async function main() {
  if (process.env.MIGRATE_ON_START !== 'false') {
    const owner = createSql(process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL);
    await migrate(owner);
    await owner.end();
  }
  const sql = createSql();
  const services = createServices(sql, loadLocalModules());
  const webDist = process.env.WEB_DIST ?? path.resolve(process.cwd(), '../web/dist');

  const app = createApp(services, {
    extend(a) {
      if (existsSync(webDist)) {
        a.use('/*', serveStatic({ root: path.relative(process.cwd(), webDist) }));
        // Rutas del cliente (SPA): cualquier ruta que no sea /api devuelve index.html.
        a.get('*', serveStatic({ path: path.relative(process.cwd(), path.join(webDist, 'index.html')) }));
      }
    },
  });

  // Aviso de versión nueva: solo si quien instala definió UPDATE_CHECK_URL (apagado por defecto).
  // Revisa al arrancar y luego una vez al día, en el proceso que atiende la API
  // (el resultado vive en memoria y lo lee la pantalla Seguridad).
  if (process.env.UPDATE_CHECK_URL && process.env.WORKER_ONLY !== 'true') {
    void checkForUpdate();
    setInterval(() => void checkForUpdate(), 24 * 3600_000).unref();
  }
  if (process.env.WORKER !== 'false') startWorker(services);
  if (process.env.WORKER_ONLY === 'true') return;

  const port = Number(process.env.PORT ?? 8080);
  serve({ fetch: app.fetch, port, hostname: process.env.HOST ?? '0.0.0.0' });
  logger.info('servidor_listo', { port, url: `http://localhost:${port}` });
}

main().catch((err) => {
  logger.error('arranque_fallo', { error: err });
  process.exit(1);
});
