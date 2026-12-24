// pnpm --filter @almacen/terminal start
// Levanta el modo terminal con la configuración de las variables de entorno
// (ver config.ts y el manual de administración, "Modo terminal").
import { leerConfig } from './config.js';
import { iniciarServidorTerminal } from './servidor.js';

const cfg = leerConfig();
const servidor = await iniciarServidorTerminal(cfg);

// Al apagar: suelta las tareas tomadas y cierra las sesiones en el servidor.
for (const senal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(senal, () => {
    console.log('[terminal] Apagando…');
    void servidor.cerrar().finally(() => process.exit(0));
  });
}
