-- =====================================================================
-- 090_owner_rls.sql: aislamiento por dueño de inventario en las consultas.
--
-- Para una plaza (centro comercial) o un 3PL con usuarios de cada cliente:
-- un usuario limitado a ciertos dueños (wms.user_scope.owner_id) solo debe
-- ver filas de esos dueños, aunque compartan almacén y muelle.
--
-- Las consultas (core/queries.ts) fijan wms.owner_ids con la lista de dueños
-- del usuario cuando NO tiene acceso a todos. Si no está fijado (comandos,
-- trabajos de fondo, usuarios con todos los dueños) la regla no filtra nada.
--
-- Son políticas RESTRICTIVE (se suman a org_isolation) y solo de SELECT: los
-- comandos necesitan ver lo físico de otros dueños para validar capacidad y
-- mezcla en una ubicación compartida; a los comandos los cuida el alcance
-- que revisa applyMovement (core/owner-scope.ts).
--
-- (SELECT wms.current_owners()) va entre paréntesis a propósito: así la base
-- la calcula una vez por consulta y no una vez por fila (con 60,000
-- movimientos, 20 ms en vez de 145 ms).
-- =====================================================================
CREATE OR REPLACE FUNCTION wms.current_owners() RETURNS uuid[]
LANGUAGE sql STABLE AS $$
  SELECT CASE WHEN nullif(current_setting('wms.owner_ids', true), '') IS NULL THEN NULL
              ELSE string_to_array(current_setting('wms.owner_ids', true), ',')::uuid[] END
$$;

-- Tablas con columna owner_id NOT NULL.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['item', 'inventory_balance', 'inventory_movement', 'asn', 'receipt', 'count_result',
                           'outbound_order', 'billing_rate', 'billing_charge', 'storage_snapshot']
  LOOP
    EXECUTE format($p$CREATE POLICY owner_isolation ON wms.%I AS RESTRICTIVE FOR SELECT
      USING ((SELECT wms.current_owners()) IS NULL OR owner_id = ANY((SELECT wms.current_owners())::uuid[]))$p$, t);
  END LOOP;
END $$;

-- Las tareas de conteo no tienen dueño (son por ubicación): esas sí se ven.
CREATE POLICY owner_isolation ON wms.task AS RESTRICTIVE FOR SELECT
  USING ((SELECT wms.current_owners()) IS NULL OR owner_id IS NULL OR owner_id = ANY((SELECT wms.current_owners())::uuid[]));

-- El catálogo de dueños: cada quien ve solo los suyos.
CREATE POLICY owner_isolation ON wms.owner AS RESTRICTIVE FOR SELECT
  USING ((SELECT wms.current_owners()) IS NULL OR id = ANY((SELECT wms.current_owners())::uuid[]));
