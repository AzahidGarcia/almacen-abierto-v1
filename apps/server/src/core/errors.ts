// Errores con mensaje en lenguaje claro para quien opera el almacén.
// `code` es estable (sirve para integraciones y pruebas); `message` es para personas.
//
// Los lanzan los handlers y el núcleo (notFound, forbidden, invalid, conflict);
// http/app.ts (con toAppError de core/bus.ts) los convierte en la respuesta
// HTTP con su código y mensaje.
import { m, t, tGuardado } from '../idiomas/index.js';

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
  new AppError('not_found', t('No encontré {what}.', { what }), 404, details);

/** Igual que notFound, con la frase completa (así se puede traducir): missing(t('No encontré el recibo.')). */
export const missing = (message: string, details?: unknown) =>
  new AppError('not_found', message, 404, details);

export const forbidden = (message = t('No tienes permiso para hacer esto.'), details?: unknown) =>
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
 * Mensajes que escriben las reglas de la base (RAISE EXCEPTION en las
 * migraciones). Van aquí, con {variables} donde la base pone sus valores,
 * para que el extractor de idiomas los vea: si agregas uno en una migración
 * y lo ve una persona, agrégalo también a esta lista.
 */
export const MENSAJES_DE_LA_BASE = [
  m('El LPN {code} quedaría en dos ubicaciones ({locations}). Un LPN está en un solo lugar: mueve el LPN completo o pasa la mercancía a otro LPN.'),
  m('El LPN {code} está {status}: ya no puede tener inventario. Usa otra etiqueta.'),
  m('embarcado'), m('anulado'),
  m('El LPN {code} está dentro de {parent} y quedaría en otra ubicación: desanídalo primero o mueve {parent} completo.'),
  m('El LPN {code} trae otros LPN adentro que quedarían en otra ubicación: mueve el LPN completo.'),
  m('Una versión guardada no se cambia: guarda una versión nueva.'),
  m('almacen-abierto no permite borrar registros de {table}: usa archivar o corregir'),
  m('La tabla {table} es inmutable: los registros no se modifican'),
  m('La ubicación {code} está congelada por el inventario físico "{name}": espera a que se cierre.'),
];
const mensajeDeLaBase = (mensaje: string | undefined) => tGuardado(mensaje);

/**
 * Traduce errores de Postgres a AppError entendibles.
 * Los códigos vienen de https://www.postgresql.org/docs/current/errcodes-appendix.html
 */
export function fromDatabaseError(err: unknown): AppError | null {
  const e = err as { code?: string; constraint_name?: string; message?: string; table_name?: string };
  if (!e || typeof e.code !== 'string') return null;
  switch (e.code) {
    case '23505':
      return conflict(t('Ya existe un registro con esos datos.'), { constraint: e.constraint_name });
    case '23503':
      return invalid(t('Hace referencia a algo que no existe.'), { constraint: e.constraint_name });
    case '23514':
      if (e.constraint_name?.includes('qty') || e.constraint_name?.includes('allocated')) {
        return conflict(t('No hay saldo suficiente para ese movimiento.'), { constraint: e.constraint_name });
      }
      return invalid(t('El dato no cumple una regla de la base.'), { constraint: e.constraint_name });
    case '42501':
      return forbidden(mensajeDeLaBase(e.message) ?? t('Operación no permitida.'));
    case 'WM409':
      // Reglas de la base con mensaje propio (por ejemplo, un LPN en dos ubicaciones).
      return conflict(mensajeDeLaBase(e.message) ?? t('La operación rompe una regla del almacén.'));
    case '40001':
    case '40P01':
      // pgCode permite reconocerlo para reintentar (por ejemplo, el ensayo de importación).
      return conflict(t('Otra operación tocó lo mismo al mismo tiempo. Vuelve a intentarlo.'), { pgCode: e.code });
    default:
      return null;
  }
}
