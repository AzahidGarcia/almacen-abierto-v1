// Alcance por dueño de inventario en los comandos.
//
// Caso que lo pide: una plaza (centro comercial) donde varios inquilinos
// comparten almacén y muelle, o un 3PL donde el personal de cada cliente
// entra al sistema. Cada usuario puede estar limitado a ciertos dueños
// (user.set_scope con ownerCodes). Las consultas las filtra la base
// (090_owner_rls.sql); los comandos pasan por aquí:
//
//  - assertOwnerInScope: nadie mueve, cuenta ni cobra inventario de un dueño
//    fuera de su alcance. Lo llama applyMovement para TODO movimiento, así
//    ningún comando nuevo se lo puede saltar.
//  - assertLocationAcceptsOwner: una zona o ubicación puede reservarse para
//    ciertos dueños (el local de un inquilino). El muelle compartido se deja
//    sin restricción.
import { z } from 'zod';
import type { Db } from '../db/client.js';
import { assertScope } from './authz.js';
import { defineSetting, resolveSetting, type KnownLocation } from './config.js';
import { invalid } from './errors.js';
import type { Actor } from './types.js';
import { m, t } from '../idiomas/index.js';

export const LOCATION_OWNER_CODES = defineSetting({
  key: 'inventory.location_owner_codes',
  label: m('Dueños que pueden guardar en la ubicación'),
  description:
    m('Códigos de dueño cuyo inventario puede entrar a esta zona o ubicación (por ejemplo, el local de un inquilino). Vacío = cualquier dueño (por ejemplo, el muelle compartido).'),
  default: [] as string[],
  schema: z.array(z.string()),
  scopes: ['org', 'warehouse', 'zone', 'location'],
});

/** Lanza "fuera de tu alcance" si el actor no puede tocar inventario de ese dueño. */
export function assertOwnerInScope(actor: Actor, ownerId: string, warehouseId?: string | null): void {
  assertScope(actor, { ownerId, warehouseId: warehouseId ?? null });
}

/**
 * Revisa que la ubicación destino acepte inventario de ese dueño. Recibe la
 * ubicación ya leída (applyMovement la tiene) para que la configuración
 * multinivel no la vuelva a consultar.
 */
export async function assertLocationAcceptsOwner(db: Db, orgId: string, loc: KnownLocation & { code: string }, ownerId: string): Promise<void> {
  const allowed = (await resolveSetting<string[]>(db, orgId, LOCATION_OWNER_CODES.key, { locationId: loc.id, location: loc })).value;
  if (!allowed.length) return;
  const [o] = await db<{ code: string }[]>`SELECT code FROM wms.owner WHERE id = ${ownerId}`;
  if (!o || !allowed.includes(o.code)) {
    throw invalid(t('La ubicación {code} es de {allowed}; no puede guardar inventario de {code2}.', { code: loc.code, allowed: allowed.join(', '), code2: o?.code ?? t('otro dueño') }));
  }
}
