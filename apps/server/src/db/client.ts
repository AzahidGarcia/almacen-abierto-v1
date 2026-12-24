// Conexión a Postgres con postgres.js.
// Todas las consultas usan plantillas etiquetadas (sql`...`), que siempre
// envían los valores como parámetros: no hay concatenación de SQL.
import postgres from 'postgres';

export type Sql = postgres.Sql;
export type Tx = postgres.TransactionSql;
/** Conexión o transacción: cualquiera de las dos sirve para consultar. */
export type Db = Sql | Tx;

/**
 * Crea la conexión. `extra` solo lo usa el bench para contar consultas
 * (opción debug de postgres.js); la app no lo necesita.
 */
export function createSql(url = process.env.DATABASE_URL, extra: Pick<postgres.Options<Record<string, never>>, 'debug' | 'max'> = {}): Sql {
  if (!url) {
    throw new Error('Falta DATABASE_URL. Copia .env.example a .env y ajústalo.');
  }
  return postgres(url, {
    max: Number(process.env.DATABASE_POOL_SIZE ?? 10),
    // Postgres devuelve numeric como texto para no perder precisión;
    // las cantidades de inventario caben sin problema en un number de JS.
    types: {
      numeric: {
        to: 1700,
        from: [1700],
        serialize: (x: unknown) => String(x),
        parse: (x: string) => Number(x),
      },
      bigint: {
        to: 20,
        from: [20],
        serialize: (x: unknown) => String(x),
        parse: (x: string) => Number(x),
      },
    },
    onnotice: () => {},
    connection: { application_name: 'almacen-abierto' },
    ...extra,
  });
}
