// Errores con mensaje en lenguaje claro para quien opera el almacén.
// `code` es estable (sirve para integraciones y pruebas); `message` es para personas.
//
// Los lanzan los handlers y el núcleo (notFound, forbidden, invalid, conflict);
// http/app.ts (con toAppError de core/bus.ts) los convierte en la respuesta
// HTTP con su código y mensaje.

export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status = 400,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const notFound = (what: string, details?: unknown) =>
  new AppError('not_found', `No encontré ${what}.`, 404, details);

export const forbidden = (message = 'No tienes permiso para hacer esto.', details?: unknown) =>
  new AppError('forbidden', message, 403, details);

export const invalid = (message: string, details?: unknown) =>
  new AppError('invalid', message, 422, details);

export const conflict = (message: string, details?: unknown) =>
  new AppError('conflict', message, 409, details);

/** Señal interna para revertir una transacción de ensayo (dry-run). */
export class DryRunRollback extends Error {
  constructor(public readonly result: unknown) {
    super('dry-run');
  }
}

/**
 * Traduce errores de Postgres a AppError entendibles.
 * Los códigos vienen de https://www.postgresql.org/docs/current/errcodes-appendix.html
 */
export function fromDatabaseError(err: unknown): AppError | null {
  const e = err as { code?: string; constraint_name?: string; message?: string; table_name?: string };
  if (!e || typeof e.code !== 'string') return null;
  switch (e.code) {
    case '23505':
      return conflict('Ya existe un registro con esos datos.', { constraint: e.constraint_name });
    case '23503':
      return invalid('Hace referencia a algo que no existe.', { constraint: e.constraint_name });
    case '23514':
      if (e.constraint_name?.includes('qty') || e.constraint_name?.includes('allocated')) {
        return conflict('No hay saldo suficiente para ese movimiento.', { constraint: e.constraint_name });
      }
      return invalid('El dato no cumple una regla de la base.', { constraint: e.constraint_name });
    case '42501':
      return forbidden(e.message ?? 'Operación no permitida.');
    case 'WM409':
      // Reglas de la base con mensaje propio (por ejemplo, un LPN en dos ubicaciones).
      return conflict(e.message ?? 'La operación rompe una regla del almacén.');
    case '40001':
    case '40P01':
      // pgCode permite reconocerlo para reintentar (por ejemplo, el ensayo de importación).
      return conflict('Otra operación tocó lo mismo al mismo tiempo. Vuelve a intentarlo.', { pgCode: e.code });
    default:
      return null;
  }
}
