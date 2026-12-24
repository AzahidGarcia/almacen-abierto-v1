// Revisión de integridad: úsala después de restaurar un respaldo (o cuando
// quieras) para confirmar que la base está sana.
//   1. La cadena de auditoría no tiene huecos ni filas alteradas.
//   2. Los saldos de inventario cuadran con el libro de movimientos.
//   3. La app no puede borrar ni alterar: el rol de la app no tiene DELETE ni
//      TRUNCATE, no es dueño de tablas ni superusuario (core/privilegios-db.ts).
//   4. Informativo: cuántos errores sin resolver hay (pantalla Errores).
// Uso: pnpm --filter @almacen/server check   (sale con código 1 si algo falla)
import { createSql } from '../db/client.js';
import { verifyAudit } from '../core/audit.js';
import { appRolePrivileges, privilegeWarnings } from '../core/privilegios-db.js';

const sql = createSql(process.env.DATABASE_URL);
let failed = false;
const report = (ok: boolean, msg: string) => {
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${msg}`);
  if (!ok) failed = true;
};

try {
  const audit = await verifyAudit(sql);
  report(audit.ok, `Cadena de auditoría (${audit.checked} filas selladas)${audit.ok ? '' : `: ${JSON.stringify(audit.brokenAt)}`}`);
  const diff = await sql<{ n: number }[]>`
    WITH ledger AS (
      SELECT location_id, item_id, owner_id, lot_id, serial, lpn_id, status, sum(qty) AS qty FROM (
        SELECT to_location_id AS location_id, item_id, owner_id, lot_id, serial, to_lpn_id AS lpn_id, to_status AS status, qty FROM wms.inventory_movement WHERE to_location_id IS NOT NULL
        UNION ALL
        SELECT from_location_id, item_id, owner_id, lot_id, serial, from_lpn_id, from_status, -qty FROM wms.inventory_movement WHERE from_location_id IS NOT NULL
      ) x GROUP BY 1,2,3,4,5,6,7)
    SELECT count(*)::int AS n FROM ledger l FULL JOIN wms.inventory_balance b
      ON b.location_id = l.location_id AND b.item_id = l.item_id AND b.owner_id = l.owner_id AND b.lot_id IS NOT DISTINCT FROM l.lot_id
     AND b.serial IS NOT DISTINCT FROM l.serial AND b.lpn_id IS NOT DISTINCT FROM l.lpn_id AND b.status = l.status
    WHERE coalesce(l.qty, 0) <> coalesce(b.qty, 0)`;
  report(diff[0]!.n === 0, `Saldos contra movimientos (${diff[0]!.n} diferencias)`);
  // Mínimo privilegio: sin superusuario, sin ser dueño de tablas, sin borrar ni crear objetos.
  const warnings = privilegeWarnings(await appRolePrivileges(sql));
  report(!warnings.length, `El usuario de la app tiene permisos mínimos (corre esto con DATABASE_URL de la app)${warnings.length ? `: ${warnings.join(' ')}` : ''}`);
  // Informativo (no falla): errores sin resolver de las últimas 24 horas (pantalla Errores, migración 240).
  const [errs] = await sql<{ n: number }[]>`
    SELECT count(*)::int AS n FROM wms.error_group WHERE level = 'error' AND resolved_at IS NULL AND last_seen_at > now() - interval '1 day'`;
  console.log(`INFO  Grupos de error sin resolver en las últimas 24 horas: ${errs?.n ?? 0} (revísalos en la pantalla Errores)`);
} catch (err) {
  report(false, `No se pudo revisar: ${(err as Error).message}`);
} finally {
  await sql.end();
  process.exitCode = failed ? 1 : 0;
}
