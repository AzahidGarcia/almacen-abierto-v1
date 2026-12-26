// Autorización: permisos por nombre de comando y alcance por almacén/dueño.
// Se revisa en el bus para TODOS los comandos, no endpoint por endpoint.
//
// Lo llaman core/bus.ts (cada comando), core/queries.ts (cada consulta) y
// los módulos que revisan un permiso extra a mano (por ejemplo ai-registro.ts).
import { forbidden } from './errors.js';
import type { Actor, ScopeTarget } from './types.js';
import { t } from '../idiomas/index.js';

/** ¿Alguno de los permisos cubre este nombre? Admite '*' y 'modulo.*'. */
export function hasPermission(permissions: string[], name: string): boolean {
  for (const p of permissions) {
    if (p === '*' || p === name) return true;
    if (p.endsWith('.*') && name.startsWith(p.slice(0, -1))) return true;
  }
  return false;
}

export function assertPermission(actor: Actor, permission: string): void {
  if (!hasPermission(actor.permissions, permission)) {
    throw forbidden(t('No tienes el permiso "{permission}".', { permission }), { permission });
  }
}

export function assertScope(actor: Actor, target: ScopeTarget): void {
  const { warehouseId, ownerId } = target;
  if (warehouseId && !actor.scope.allWarehouses && !actor.scope.warehouseIds.includes(warehouseId)) {
    throw forbidden(t('Ese almacén está fuera de tu alcance.'), { warehouseId });
  }
  if (ownerId && !actor.scope.allOwners && !actor.scope.ownerIds.includes(ownerId)) {
    throw forbidden(t('Ese dueño de inventario está fuera de tu alcance.'), { ownerId });
  }
}

/** Actor del sistema (worker, migraciones de demo). Tiene todo el alcance. */
export function systemActor(orgId: string): Actor {
  return {
    kind: 'system',
    id: null,
    orgId,
    displayName: t('Sistema'),
    permissions: ['*'],
    scope: { allWarehouses: true, warehouseIds: [], allOwners: true, ownerIds: [] },
  };
}
