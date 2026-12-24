// Ejecuta los archivos .sql de src/db/migrations en orden alfabético.
// Cada archivo corre una sola vez y dentro de una transacción.
// Usa MIGRATION_DATABASE_URL (dueño del esquema) si existe; si no, DATABASE_URL.
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createSql, type Sql } from './client.js';

const migrationsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');

export async function migrate(sql: Sql, log: (msg: string) => void = console.log): Promise<string[]> {
  // Candado para que dos instancias no migren al mismo tiempo.
  await sql`SELECT pg_advisory_lock(727001)`;
  try {
    await sql`CREATE TABLE IF NOT EXISTS public.schema_migrations (
      name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`;
    const applied = new Set(
      (await sql<{ name: string }[]>`SELECT name FROM public.schema_migrations`).map((r) => r.name),
    );
    const files = (await readdir(migrationsDir)).filter((f) => f.endsWith('.sql')).sort();
    const ran: string[] = [];
    for (const file of files) {
      if (applied.has(file)) continue;
      const body = await readFile(path.join(migrationsDir, file), 'utf8');
      await sql.begin(async (tx) => {
        await tx.unsafe(body);
        await tx`INSERT INTO public.schema_migrations (name) VALUES (${file})`;
      });
      log(`migración aplicada: ${file}`);
      ran.push(file);
    }
    await grantAppRole(sql, log);
    return ran;
  } finally {
    await sql`SELECT pg_advisory_unlock(727001)`;
  }
}

/**
 * Si existe el rol de aplicación (por defecto wms_app), le da permisos de
 * lectura, inserción y actualización, pero NUNCA de borrado ni TRUNCATE.
 * Así ni un error de código ni una sesión robada pueden borrar datos.
 */
async function grantAppRole(sql: Sql, log: (msg: string) => void) {
  const role = process.env.APP_DB_ROLE ?? 'wms_app';
  if (!/^[a-z_][a-z0-9_]*$/.test(role)) throw new Error('APP_DB_ROLE inválido');
  const [exists] = await sql`SELECT 1 FROM pg_roles WHERE rolname = ${role}`;
  if (!exists) return;
  // Si quien migra ES el rol de la app, no hay separación posible: no se le
  // quitan permisos a sí mismo (GET /api/doctor y check.js lo avisan).
  const [me] = await sql<{ u: string }[]>`SELECT current_user AS u`;
  if (me!.u === role) {
    log(`aviso: las migraciones corren con el mismo rol de la app (${role}); usa MIGRATION_DATABASE_URL con otro usuario`);
    return;
  }
  await sql.unsafe(`GRANT USAGE ON SCHEMA wms TO ${role}`);
  await sql.unsafe(`GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA wms TO ${role}`);
  // Sin borrar, sin vaciar y sin crear triggers ni llaves foráneas propias.
  // DROP, ALTER y desactivar triggers solo los puede hacer el dueño de la
  // tabla, y el rol de la app nunca es dueño (las migraciones usan otro).
  await sql.unsafe(`REVOKE DELETE, TRUNCATE, TRIGGER, REFERENCES ON ALL TABLES IN SCHEMA wms FROM ${role}`);
  // Tampoco puede crear tablas, funciones o vistas en los esquemas.
  await sql.unsafe(`REVOKE CREATE ON SCHEMA wms FROM ${role}`);
  await sql.unsafe(`REVOKE CREATE ON SCHEMA public FROM ${role}`);
  await sql.unsafe(`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA wms TO ${role}`);
  await sql.unsafe(`GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA wms TO ${role}`);
  log(`permisos mínimos (sin borrar, vaciar ni alterar) aplicados al rol ${role}`);
}

// Permite correr: pnpm db:migrate
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const sql = createSql(process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL);
  migrate(sql)
    .then((ran) => console.log(ran.length ? `listo: ${ran.length} migraciones` : 'la base ya estaba al día'))
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(() => sql.end());
}
