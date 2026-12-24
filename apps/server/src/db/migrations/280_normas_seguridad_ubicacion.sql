-- =====================================================================
-- 280_normas_seguridad_ubicacion.sql: normas de seguridad por ubicación.
--
-- Responde a "¿cómo evita el sistema que algo muy pesado quede hasta arriba
-- de un rack enorme?". Las reglas viven en src/core/location-safety.ts (las
-- llama destinationViolation, que corre en cada movimiento y en el sugeridor
-- de acomodo). Esta migración agrega lo que esas reglas necesitan guardar:
--
--   1. Datos de la placa del fabricante del rack: carga por par de largueros
--      de CADA nivel (si no es la misma en todos), carga por marco, marca y
--      folio de la placa. La carga por nivel (level_load_kg) y por bahía
--      (bay_load_kg) ya existían (migración 110).
--   2. Excepciones de seguridad: un supervisor autoriza, con motivo, que una
--      norma de política (no un límite físico) se salte en una ubicación.
--      Se guardan aquí, se usan una vez (o las veces que se autorizaron) y
--      cada uso queda en la auditoría. Nada se borra.
--   3. Índice para contar lo que ya va en camino a una ubicación (tareas de
--      acomodo abiertas), para que el sugeridor no ofrezca dos veces el mismo
--      hueco de peso.
--   4. El camino rápido de mover (migración 200) manda al camino normal los
--      casos donde estas normas pueden aplicar.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) Placa del fabricante del rack
-- ---------------------------------------------------------------------
ALTER TABLE wms.rack
  -- Carga por par de largueros de cada nivel, de abajo hacia arriba (kg).
  -- Si falta o es más corta que los niveles, se usa level_load_kg.
  ADD COLUMN level_loads_kg numeric[] CHECK (level_loads_kg IS NULL OR 0 < ALL (level_loads_kg)),
  -- Carga que aguanta un marco (los postes), según la placa (kg).
  ADD COLUMN frame_load_kg  numeric CHECK (frame_load_kg > 0),
  ADD COLUMN manufacturer   text CHECK (manufacturer IS NULL OR length(manufacturer) <= 120),
  ADD COLUMN plate_reference text CHECK (plate_reference IS NULL OR length(plate_reference) <= 120);

COMMENT ON TABLE wms.rack IS 'Racks (estructuras) de un pasillo: medidas, niveles y datos de la placa del fabricante (carga por nivel, por bahía y por marco). Los usan las reglas de carga y de segregación.';
COMMENT ON COLUMN wms.rack.level_load_kg IS 'Carga por par de largueros (nivel), la misma para todos los niveles. level_loads_kg manda si se captura.';
COMMENT ON COLUMN wms.rack.level_loads_kg IS 'Carga por par de largueros de cada nivel, de abajo hacia arriba, según la placa.';
COMMENT ON COLUMN wms.rack.bay_load_kg IS 'Carga total de la bahía.';
COMMENT ON COLUMN wms.rack.frame_load_kg IS 'Carga que aguanta un marco según la placa. La bahía no pasa de este valor (así ningún marco, que comparte carga con la bahía vecina, se pasa).';

-- ---------------------------------------------------------------------
-- 2) Excepciones de seguridad autorizadas por un supervisor
-- ---------------------------------------------------------------------
CREATE TABLE wms.location_safety_exception (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id  uuid NOT NULL REFERENCES wms.warehouse(id),
  location_id   uuid NOT NULL REFERENCES wms.location(id),
  -- Norma que se salta. Solo normas de política: los límites físicos
  -- (carga del rack, peso de la ubicación, que no quepa) no tienen excepción.
  rule          text NOT NULL CHECK (rule IN ('heavy_height','heavy_level','load_height','safety_data_missing')),
  -- Vacío = cualquier artículo en esa ubicación.
  item_id       uuid REFERENCES wms.item(id),
  reason        text NOT NULL CHECK (length(reason) BETWEEN 10 AND 500),
  max_uses      integer NOT NULL DEFAULT 1 CHECK (max_uses BETWEEN 1 AND 100),
  used_count    integer NOT NULL DEFAULT 0 CHECK (used_count >= 0 AND used_count <= max_uses),
  expires_at    timestamptz NOT NULL,
  revoked_at    timestamptz,
  revoked_by    uuid,
  revoke_reason text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  updated_by    uuid,
  row_version   integer NOT NULL DEFAULT 1
);
-- La búsqueda se hace solo cuando una norma rechaza (no en cada movimiento).
CREATE INDEX location_safety_exception_live ON wms.location_safety_exception (location_id, rule)
  WHERE revoked_at IS NULL;

SELECT wms.protect_table('wms.location_safety_exception'::regclass);
SELECT wms.track_versions('wms.location_safety_exception'::regclass);
ALTER TABLE wms.location_safety_exception ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.location_safety_exception
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());

COMMENT ON TABLE wms.location_safety_exception IS 'Excepciones a una norma de seguridad de ubicación (pesados arriba, alto de estiba, datos faltantes) autorizadas por un supervisor con motivo. Cada uso queda en la auditoría; nada se borra.';
COMMENT ON COLUMN wms.location_safety_exception.rule IS 'Norma que se salta: heavy_height, heavy_level, load_height o safety_data_missing.';
COMMENT ON COLUMN wms.location_safety_exception.item_id IS 'Vacío = cualquier artículo en esa ubicación.';
COMMENT ON COLUMN wms.location_safety_exception.used_count IS 'Veces que ya se usó (no pasa de max_uses).';

-- Supervisión autoriza y retira excepciones (los roles base de organizaciones que ya existían).
UPDATE wms.role SET permissions = permissions || ARRAY['safety_exception.*']
WHERE code = 'supervisor' AND NOT ('safety_exception.*' = ANY(permissions));

-- ---------------------------------------------------------------------
-- 3) Lo que va en camino a una ubicación
-- ---------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS task_open_to_location ON wms.task (to_location_id)
  WHERE to_location_id IS NOT NULL AND status IN ('open','assigned','in_progress');

-- ---------------------------------------------------------------------
-- 4) Camino rápido de mover (reemplaza las funciones de la migración 200)
-- ---------------------------------------------------------------------
-- Cambios contra la 200 (todo lo demás es igual):
--   * to_physical_limits también es verdadero si la ubicación tiene AL MENOS
--     una medida (alto, ancho o fondo): la norma "que quepa" la revisa
--     TypeScript (antes hacía falta tener las tres).
--   * to_rack_loaded ahora es "la ubicación es de un rack" (con o sin datos de
--     placa): sin datos, TypeScript avisa o bloquea según el ajuste
--     location.safety_missing_data.
--   * org_safety_rules: la organización configuró alguna norma de seguridad
--     que puede aplicar a cualquier ubicación (pesados por altura o por nivel,
--     alto de estiba, peso por altura o datos faltantes). Motivo propio. Sin
--     altura desde el piso la norma de pesados ahora AVISA que falta el dato,
--     por eso también cuenta location.heavy_max_floor_height_cm.
-- La función cambia de columnas, por eso se borra y se vuelve a crear
-- (wms.mover_rapido la lee con SELECT *, no depende de su forma).
DROP FUNCTION wms.mover_rapido_hechos(uuid, uuid, text, text, text);

CREATE OR REPLACE FUNCTION wms.mover_rapido_hechos(
  p_org uuid, p_warehouse_id uuid, p_sku text, p_from text, p_to text
) RETURNS TABLE (
  item_count int, item_id uuid, owner_id uuid, lot_controlled boolean, serial_controlled boolean,
  hazard_class text, item_controlled boolean, item_temperature text,
  from_id uuid, from_archived boolean,
  to_id uuid, to_archived boolean, to_role text, to_temperature text, to_floor_height boolean,
  to_max_units float8, to_physical_limits boolean, to_rack_loaded boolean,
  to_mixed_items boolean, to_mixed_lots boolean, to_mixed_owners boolean, to_mixed_expiry boolean,
  active_locks int, to_divided boolean, to_slot_conflict boolean,
  to_content_qty float8, to_other_items boolean, to_other_owners boolean, to_same_item boolean, to_same_item_lots boolean,
  org_move_rules boolean, org_group_rules boolean, org_owner_codes boolean, org_safety_rules boolean
) LANGUAGE plpgsql STABLE
SET plan_cache_mode = force_generic_plan
AS $$
#variable_conflict use_column
BEGIN
  RETURN QUERY
  WITH it AS (SELECT * FROM wms.item WHERE org_id = p_org AND sku = p_sku AND archived_at IS NULL),
  i1 AS (SELECT * FROM it LIMIT 1),
  lf AS (SELECT l.* FROM wms.location l WHERE l.warehouse_id = p_warehouse_id AND l.code = p_from),
  lt AS (SELECT l.* FROM wms.location l WHERE l.warehouse_id = p_warehouse_id AND l.code = p_to),
  content AS (
    SELECT b.item_id, b.owner_id, b.lot_id, b.qty FROM wms.inventory_balance b
    WHERE b.location_id = (SELECT id FROM lt) AND b.qty > 0)
  SELECT
    (SELECT count(*)::int FROM it), i1.id, i1.owner_id, i1.lot_controlled, i1.serial_controlled,
    i1.hazard_class, i1.controlled, i1.temperature_class,
    lf.id, lf.archived_at IS NOT NULL,
    lt.id, lt.archived_at IS NOT NULL, lt.role, lt.temperature_class, lt.floor_height_cm IS NOT NULL,
    lt.max_units::float8,
    -- Límites físicos que el camino rápido no revisa (peso, volumen, unidad de
    -- capacidad, y cualquier medida: la norma "que quepa" usa alto, ancho o fondo).
    (lt.max_weight_kg IS NOT NULL OR lt.max_volume_m3 IS NOT NULL OR lt.capacity_uom IS NOT NULL
      OR lt.height_cm IS NOT NULL OR lt.width_cm IS NOT NULL OR lt.depth_cm IS NOT NULL),
    -- Ubicación de un rack (con o sin datos de placa).
    EXISTS (SELECT 1 FROM wms.rack r WHERE r.id = lt.rack_id AND r.archived_at IS NULL),
    lt.allow_mixed_items, lt.allow_mixed_lots, lt.allow_mixed_owners, lt.allow_mixed_expiry,
    (SELECT count(*)::int FROM wms.location_lock k WHERE k.location_id IN (lf.id, lt.id) AND k.released_at IS NULL),
    EXISTS (SELECT 1 FROM wms.location c WHERE c.parent_location_id = lt.id AND c.archived_at IS NULL),
    (EXISTS (SELECT 1 FROM wms.location_slot s WHERE s.location_id = lt.id AND s.archived_at IS NULL AND s.exclusive)
      AND NOT EXISTS (SELECT 1 FROM wms.location_slot s WHERE s.location_id = lt.id AND s.archived_at IS NULL
                      AND s.exclusive AND s.item_id = i1.id)),
    (SELECT coalesce(sum(qty), 0)::float8 FROM content),
    EXISTS (SELECT 1 FROM content c WHERE c.item_id <> i1.id),
    EXISTS (SELECT 1 FROM content c WHERE c.owner_id <> i1.owner_id),
    EXISTS (SELECT 1 FROM content c WHERE c.item_id = i1.id),
    EXISTS (SELECT 1 FROM content c WHERE c.item_id = i1.id AND c.lot_id IS NOT NULL),
    EXISTS (SELECT 1 FROM wms.custom_rule r WHERE r.org_id = p_org AND r.hook = 'location.validate'
            AND r.status IN ('active', 'testing')),
    EXISTS (SELECT 1 FROM wms.storage_group_restriction g WHERE g.org_id = p_org AND g.archived_at IS NULL)
      OR EXISTS (SELECT 1 FROM wms.storage_group_rule g WHERE g.org_id = p_org AND g.archived_at IS NULL),
    EXISTS (SELECT 1 FROM wms.setting s WHERE s.org_id = p_org AND s.key = 'inventory.location_owner_codes' AND s.archived_at IS NULL),
    -- Normas de seguridad configuradas en cualquier nivel (la lista está en
    -- SAFETY_SETTING_KEYS de src/core/location-safety.ts).
    EXISTS (SELECT 1 FROM wms.setting s WHERE s.org_id = p_org AND s.archived_at IS NULL
            AND s.key IN ('location.heavy_max_floor_height_cm', 'location.heavy_max_level', 'location.max_load_height_cm',
                          'location.max_unit_kg_by_height', 'location.safety_missing_data'))
  FROM (SELECT 1) uno
  LEFT JOIN i1 ON true LEFT JOIN lf ON true LEFT JOIN lt ON true;
END $$;

COMMENT ON FUNCTION wms.mover_rapido_hechos(uuid, uuid, text, text, text) IS
  'Camino rápido de inventory.move: junta en una consulta lo que hay que revisar (migraciones 200 y 280).';

CREATE OR REPLACE FUNCTION wms.mover_rapido_motivo(
  h record, p_qty float8, p_scope_owners uuid[]
) RETURNS text LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  storage_like boolean := h.to_role IN ('storage', 'pick', 'quarantine', 'returns');
BEGIN
  IF h.item_count <> 1 THEN RETURN 'artículo no encontrado por SKU o repetido'; END IF;
  IF h.lot_controlled OR h.serial_controlled THEN RETURN 'lote o serie'; END IF;
  IF h.hazard_class IS NOT NULL OR h.item_controlled THEN RETURN 'peligroso o controlado'; END IF;
  IF p_scope_owners IS NOT NULL AND NOT h.owner_id = ANY(p_scope_owners) THEN RETURN 'alcance de dueño'; END IF;
  IF h.from_id IS NULL OR h.to_id IS NULL OR h.from_archived OR h.to_archived THEN RETURN 'ubicación'; END IF;
  IF h.from_id = h.to_id THEN RETURN 'misma ubicación'; END IF;
  IF h.active_locks > 0 THEN RETURN 'bloqueo'; END IF;
  IF storage_like AND h.item_temperature IS DISTINCT FROM h.to_temperature THEN RETURN 'temperatura'; END IF;
  IF storage_like AND h.to_floor_height THEN RETURN 'altura'; END IF;
  IF h.to_physical_limits OR h.to_rack_loaded THEN RETURN 'capacidad física'; END IF;
  IF h.to_divided OR h.to_slot_conflict THEN RETURN 'compartimentos o slot'; END IF;
  IF NOT h.to_mixed_items AND h.to_other_items THEN RETURN 'mezcla de artículos'; END IF;
  IF NOT h.to_mixed_lots AND h.to_same_item_lots THEN RETURN 'mezcla de lotes'; END IF;
  IF NOT h.to_mixed_owners AND h.to_other_owners THEN RETURN 'mezcla de dueños'; END IF;
  IF (NOT h.to_mixed_expiry OR h.to_role = 'pick') AND h.to_same_item THEN RETURN 'mezcla de caducidades'; END IF;
  IF h.to_max_units IS NOT NULL AND h.to_content_qty + p_qty > h.to_max_units - 0.000001 THEN RETURN 'capacidad en unidades'; END IF;
  IF h.org_move_rules THEN RETURN 'reglas propias'; END IF;
  IF h.org_group_rules THEN RETURN 'grupos de almacenamiento'; END IF;
  IF h.org_owner_codes THEN RETURN 'dueños por ubicación'; END IF;
  IF h.org_safety_rules THEN RETURN 'normas de seguridad por ubicación'; END IF;
  RETURN NULL;
END $$;

COMMENT ON FUNCTION wms.mover_rapido_motivo(record, float8, uuid[]) IS
  'Camino rápido de inventory.move: NULL si el caso es el común o el motivo para usar el camino normal (migraciones 200 y 280).';
