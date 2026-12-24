-- =====================================================================
-- 080_vas_tipos_y_estados.sql
-- Devoluciones, kits, VAS y cobro 3PL necesitan valores nuevos en algunas
-- listas cerradas de la base (tipos de movimiento y conceptos de cobro).
--
-- Para no pisar lo que otras migraciones hayan agregado a la misma lista,
-- no se reescribe la regla completa: se leen los valores que ya permite,
-- se suman los nuevos y se vuelve a crear con el mismo nombre.
-- =====================================================================

-- Amplía una regla CHECK del tipo "columna IN (...)" sin perder valores.
-- Busca la regla que solo usa esa columna; si no existe, la crea.
CREATE OR REPLACE FUNCTION wms.extend_in_check(tbl regclass, col text, new_values text[]) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  con record;
  current_values text[] := ARRAY[]::text[];
  con_name text;
BEGIN
  SELECT c.conname, pg_get_constraintdef(c.oid) AS def INTO con
  FROM pg_constraint c
  JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
  WHERE c.conrelid = tbl AND c.contype = 'c' AND array_length(c.conkey, 1) = 1 AND a.attname = col
  LIMIT 1;

  IF con.conname IS NOT NULL THEN
    -- Los valores aparecen como 'valor'::text (CHECK escrito con IN) o, si esta
    -- función ya lo reescribió antes, como un solo arreglo '{a,b,c}'::text[].
    -- Se aceptan las dos formas para poder ampliar la misma regla varias veces.
    SELECT coalesce(array_agg(DISTINCT v), ARRAY[]::text[]) INTO current_values
    FROM regexp_matches(con.def, '''([^'']+)''', 'g') AS m,
         LATERAL unnest(CASE WHEN left(m[1], 1) = '{' THEN m[1]::text[] ELSE ARRAY[m[1]] END) AS v;
    con_name := con.conname;
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', tbl, con_name);
  ELSE
    con_name := format('%s_%s_check', (SELECT relname FROM pg_class WHERE oid = tbl), col);
  END IF;

  SELECT array_agg(DISTINCT v ORDER BY v) INTO current_values
  FROM unnest(current_values || new_values) AS v;

  EXECUTE format('ALTER TABLE %s ADD CONSTRAINT %I CHECK (%I = ANY (%L::text[]))', tbl, con_name, col, current_values);
END $$;

-- Movimientos nuevos:
--   kit_consume  se consume un componente (o el kit al desarmarlo)
--   kit_produce  se produce el kit (o los componentes al desarmarlo)
--   dispose      destrucción con evidencia y aprobación
--   rtv          salida del almacén de vuelta al proveedor
SELECT wms.extend_in_check('wms.inventory_movement'::regclass, 'movement_type',
  ARRAY['kit_consume','kit_produce','dispose','rtv']);

-- Conceptos de cobro 3PL por evento.
SELECT wms.extend_in_check('wms.billing_rate'::regclass, 'event',
  ARRAY['receive_pallet','receive_case','pick_line','vas_task','vas_unit','kit_unit','rma_received','rtv_order','disposal_unit']);
