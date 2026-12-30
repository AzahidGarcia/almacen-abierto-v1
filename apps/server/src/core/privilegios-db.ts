// Revisión de mínimo privilegio del usuario de base de datos de la app.
//
// La app debe conectarse con un rol (por defecto wms_app) que:
//   - no es superusuario ni puede crear roles o bases,
//   - no se salta RLS,
//   - no es dueño de ninguna tabla del esquema wms (solo el dueño puede
//     DROP, ALTER, TRUNCATE o desactivar triggers),
//   - no tiene DELETE ni TRUNCATE,
//   - no puede crear objetos en los esquemas wms ni public.
// Así, aunque alguien robe la conexión de la app (o explote una inyección),
// no puede borrar tablas, apagar los triggers que impiden borrar, ni
// reescribir el historial. Las migraciones usan OTRO usuario
// (MIGRATION_DATABASE_URL), que sí es dueño del esquema.
//
// Lo usan cli/check.ts (después de restaurar) y GET /api/doctor.
import type { Db } from '../db/client.js';
import { t } from '../idiomas/index.js';

export interface PrivilegeReport {
  role: string;
  isSuperuser: boolean;
  canCreateRole: boolean;
  canCreateDb: boolean;
  bypassRls: boolean;
  ownedTables: number;
  canDelete: boolean;
  canTruncate: boolean;
  canCreateInSchema: boolean;
}

export async function appRolePrivileges(db: Db): Promise<PrivilegeReport> {
  const [r] = await db<{
    role: string; rolsuper: boolean; rolcreaterole: boolean; rolcreatedb: boolean; rolbypassrls: boolean;
    owned: number; can_delete: boolean; can_truncate: boolean; create_wms: boolean; create_public: boolean;
  }[]>`
    SELECT current_user AS role, r.rolsuper, r.rolcreaterole, r.rolcreatedb, r.rolbypassrls,
           (SELECT count(*)::int FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'wms' AND c.relkind IN ('r', 'p') AND pg_get_userbyid(c.relowner) = current_user) AS owned,
           -- Basta con que alguna tabla del esquema permita borrar o vaciar.
           -- (has_table_privilege por oid: nunca falla por un nombre que no existe.)
           EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                   WHERE n.nspname = 'wms' AND c.relkind IN ('r', 'p') AND has_table_privilege(current_user, c.oid, 'DELETE')) AS can_delete,
           EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                   WHERE n.nspname = 'wms' AND c.relkind IN ('r', 'p') AND has_table_privilege(current_user, c.oid, 'TRUNCATE')) AS can_truncate,
           has_schema_privilege(current_user, 'wms', 'CREATE') AS create_wms,
           has_schema_privilege(current_user, 'public', 'CREATE') AS create_public
    FROM pg_roles r WHERE r.rolname = current_user`;
  return {
    role: r!.role,
    isSuperuser: r!.rolsuper,
    canCreateRole: r!.rolcreaterole,
    canCreateDb: r!.rolcreatedb,
    bypassRls: r!.rolbypassrls,
    ownedTables: r!.owned,
    canDelete: r!.can_delete,
    canTruncate: r!.can_truncate,
    canCreateInSchema: r!.create_wms || r!.create_public,
  };
}

/** Avisos en español para la pantalla de diagnóstico y la revisión por consola. */
export function privilegeWarnings(p: PrivilegeReport): string[] {
  const w: string[] = [];
  if (p.isSuperuser) w.push(t('La aplicación se conecta como superusuario ({role}). Usa el rol wms_app (ver docs/seguridad.md).', { role: p.role }));
  if (p.ownedTables > 0) w.push(t('El rol de la app ({role}) es dueño de {ownedTables} tablas: podría borrarlas o desactivar sus triggers. Migra con otro usuario (MIGRATION_DATABASE_URL).', { role: p.role, ownedTables: p.ownedTables }));
  if (p.canDelete || p.canTruncate) w.push(t('El rol de la app ({role}) tiene permiso de borrar o vaciar tablas. Usa el rol wms_app sin DELETE ni TRUNCATE.', { role: p.role }));
  if (p.bypassRls) w.push(t('El rol de la app ({role}) se salta el aislamiento por organización (BYPASSRLS).', { role: p.role }));
  if (p.canCreateRole || p.canCreateDb) w.push(t('El rol de la app ({role}) puede crear roles o bases: quítale CREATEROLE y CREATEDB.', { role: p.role }));
  if (p.canCreateInSchema) w.push(t('El rol de la app ({role}) puede crear objetos en los esquemas wms o public: revoca CREATE.', { role: p.role }));
  return w;
}
