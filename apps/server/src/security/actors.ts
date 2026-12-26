// Construye el "actor" (quién ejecuta) a partir de una sesión o llave de API.
//
// Lo llaman http/app.ts (cada petición con sesión o llave), http/devices.ts
// (token de equipo) y los módulos que cargan a otro usuario. DEVICE_PERMISSIONS
// da permisos extra a los equipos que trabajan tareas de una persona.
import type { Db } from '../db/client.js';
import type { Actor, Scope } from '../core/types.js';
import { sha256 } from './crypto.js';
import { t } from '../idiomas/index.js';

export async function loadUserActor(db: Db, userId: string, mfaVerified = false): Promise<Actor | null> {
  const [user] = await db<{ id: string; org_id: string; display_name: string; archived_at: Date | null }[]>`
    SELECT id, org_id, display_name, archived_at FROM wms.app_user WHERE id = ${userId}`;
  if (!user || user.archived_at) return null;
  const roles = await db<{ code: string; permissions: string[] }[]>`
    SELECT r.code, r.permissions FROM wms.user_role ur JOIN wms.role r ON r.id = ur.role_id
    WHERE ur.user_id = ${userId} AND ur.revoked_at IS NULL AND r.archived_at IS NULL`;
  const scopes = await db<{ warehouse_id: string | null; owner_id: string | null }[]>`
    SELECT warehouse_id, owner_id FROM wms.user_scope WHERE user_id = ${userId} AND revoked_at IS NULL`;
  return {
    kind: 'user',
    id: user.id,
    orgId: user.org_id,
    displayName: user.display_name,
    permissions: [...new Set(roles.flatMap((r) => r.permissions))],
    scope: buildScope(scopes),
    mfaVerified,
  };
}

export function buildScope(rows: { warehouse_id: string | null; owner_id: string | null }[]): Scope {
  return {
    allWarehouses: rows.some((r) => r.warehouse_id === null),
    warehouseIds: rows.flatMap((r) => (r.warehouse_id ? [r.warehouse_id] : [])),
    allOwners: rows.some((r) => r.owner_id === null),
    ownerIds: rows.flatMap((r) => (r.owner_id ? [r.owner_id] : [])),
  };
}

export async function loadApiKeyActor(db: Db, rawKey: string): Promise<Actor | null> {
  return apiKeyActor(db, sha256(rawKey), null);
}

/** Para procesos internos (por ejemplo la carpeta de EDI) que actúan con la llave de un endpoint. */
export async function loadApiKeyActorById(db: Db, id: string): Promise<Actor | null> {
  return apiKeyActor(db, null, id);
}

async function apiKeyActor(db: Db, hash: string | null, id: string | null): Promise<Actor | null> {
  const [key] = await db<{ id: string; org_id: string; name: string; permissions: string[]; warehouse_id: string | null }[]>`
    UPDATE wms.api_key SET last_used_at = now()
    WHERE (${hash}::text IS NULL OR key_hash = ${hash}) AND (${id}::uuid IS NULL OR id = ${id})
      AND (${hash}::text IS NOT NULL OR ${id}::uuid IS NOT NULL)
      AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > now())
    RETURNING id, org_id, name, permissions, warehouse_id`;
  if (!key) return null;
  return {
    kind: 'api_key',
    id: key.id,
    orgId: key.org_id,
    displayName: t('Llave {name}', { name: key.name }),
    permissions: key.permissions,
    scope: {
      allWarehouses: key.warehouse_id === null,
      warehouseIds: key.warehouse_id ? [key.warehouse_id] : [],
      allOwners: true,
      ownerIds: [],
    },
  };
}

export async function userRoleCodes(db: Db, userId: string): Promise<string[]> {
  const rows = await db<{ code: string }[]>`
    SELECT r.code FROM wms.user_role ur JOIN wms.role r ON r.id = ur.role_id
    WHERE ur.user_id = ${userId} AND ur.revoked_at IS NULL AND r.archived_at IS NULL`;
  return rows.map((r) => r.code);
}

/** Equipo autenticado con su token: su fila y el actor con el que ejecuta comandos. */
export interface DeviceAuth {
  id: string;
  orgId: string;
  warehouseId: string;
  code: string;
  kind: string;
  actor: Actor;
}

/**
 * Permisos del "usuario técnico" de cada tipo de equipo: solo lo que necesita
 * para unir sus eventos con el negocio (mínimo privilegio). Todos tienen
 * device.io (mandar eventos y recibir órdenes). "task.*" deja confirmar una
 * tarea que una persona tomó (por ejemplo el surtido por voz de ese operador).
 */
export const DEVICE_PERMISSIONS: Record<string, string[]> = {
  light_module: ['device.io', 'pick.confirm', 'pick.short', 'task.*'],
  voice: ['device.io', 'pick.confirm', 'pick.short', 'task.*'],
  robot_fleet: ['device.io', 'replenish.confirm', 'putaway.confirm', 'task.*'],
};

/** Actor ("usuario técnico") de un equipo: sus permisos dependen del tipo y solo ve su almacén. */
export function deviceActorOf(d: { id: string; org_id: string; warehouse_id: string; code: string; kind: string }): Actor {
  return {
    kind: 'device',
    id: d.id,
    orgId: d.org_id,
    displayName: t('Equipo {code}', { code: d.code }),
    permissions: DEVICE_PERMISSIONS[d.kind] ?? ['device.io'],
    scope: { allWarehouses: false, warehouseIds: [d.warehouse_id], allOwners: true, ownerIds: [] },
  };
}

/**
 * Busca el equipo por el hash de su token (o el token anterior, dentro de su
 * tiempo de gracia). Un equipo archivado o desactivado no entra.
 */
export async function loadDeviceByToken(db: Db, rawToken: string): Promise<DeviceAuth | null> {
  // Los tokens de equipo empiezan con "aad_"; cualquier otra cosa ni se busca.
  if (!rawToken.startsWith('aad_') || rawToken.length > 200) return null;
  const hash = sha256(rawToken);
  const [d] = await db<{ id: string; org_id: string; warehouse_id: string; code: string; kind: string }[]>`
    SELECT id, org_id, warehouse_id, code, kind FROM wms.device
    WHERE (token_hash = ${hash} OR (prev_token_hash = ${hash} AND prev_token_valid_until > now()))
      AND archived_at IS NULL AND status = 'active'`;
  if (!d) return null;
  return { id: d.id, orgId: d.org_id, warehouseId: d.warehouse_id, code: d.code, kind: d.kind, actor: deviceActorOf(d) };
}
