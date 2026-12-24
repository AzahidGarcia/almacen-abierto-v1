// Arranca el servidor para las pruebas de punta a punta con una base limpia.
// Lo usa Playwright (webServer); no es para producción.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import postgres from 'postgres';
import { generarVideo } from './camara-falsa.mjs';

await generarVideo(); // video de cámara con un código de barras para la prueba de cámara

const here = path.dirname(fileURLToPath(import.meta.url));
const admin = process.env.TEST_ADMIN_DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/postgres';
const db = 'almacen_e2e';
const sql = postgres(admin, { onnotice: () => {} });
await sql.unsafe(`DROP DATABASE IF EXISTS ${db} WITH (FORCE)`);
await sql.unsafe(`CREATE DATABASE ${db}`);
await sql.end();

const url = new URL(admin);
url.pathname = `/${db}`;
const child = spawn(process.execPath, [path.resolve(here, '../../server/dist/index.js')], {
  stdio: 'inherit',
  env: {
    ...process.env,
    DATABASE_URL: url.toString(),
    PORT: '8091',
    WEB_DIST: path.resolve(here, '../../web/dist'),
    // El token de instalación se genera en cada corrida; Playwright lo pasa a las pruebas.
    SETUP_TOKEN: process.env.E2E_SETUP_TOKEN ?? randomBytes(16).toString('hex'),
    RATE_LIMIT_PER_MINUTE: '5000',
    LOGIN_RATE_LIMIT: '1000', // las pruebas entran muchas veces desde la misma IP
    AI_PROVIDER: 'simulado', // asistente sin llaves ni red
  },
});
const stop = () => child.kill('SIGTERM');
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
child.on('exit', (code) => process.exit(code ?? 0));
