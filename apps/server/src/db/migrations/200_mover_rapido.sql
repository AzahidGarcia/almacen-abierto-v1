-- 200: camino rápido de inventory.move en una sola llamada a la base.
--
-- Por qué: mover es el comando más usado en piso. En TypeScript, el handler
-- hace unas 7 idas y vueltas a la base (artículo, ubicaciones, bloqueos, saldo,
-- reglas del destino, escrituras). Esta función hace lo mismo en UNA, para el
-- caso común. Decisión y números: docs/adr/0009-rust-rutas-calientes.md.
--
-- Cómo se usa: el handler de inventory.move (src/modules/inventory.ts, por
-- medio de src/core/mover-rapido.ts) la llama dentro de la transacción del
-- bus, que ya validó la entrada, el permiso, el almacén y abrió la bitácora.
--
--   * Si el movimiento es el caso común, la función escribe saldos,
--     movimiento y evento, y devuelve {"movementId": ..., "qty": ...}.
--   * Si NO es el caso común, devuelve {"normal": "<motivo>"} SIN haber
--     escrito nada, y el handler sigue por el camino de siempre en
--     TypeScript (applyMovement), en la misma transacción. Ese camino da el
--     resultado o el mensaje de error de siempre.
--
-- Regla de oro: aquí NO se imitan reglas complicadas. Ante cualquier cosa
-- fuera de lo común (lote, serie, peligroso, bloqueo, temperatura distinta,
-- capacidad por peso o volumen, slots, reglas propias, grupos, dueños por
-- ubicación, saldo justo o insuficiente...) se responde "camino normal".
--
-- Cada motivo de abajo está declarado en src/core/mover-rapido-reglas.ts y
-- lo revisa la prueba test/mover-guardia.test.ts. La prueba
-- test/mover-paridad.test.ts compara que ambos caminos dejen la base igual.
-- Si cambias esta lógica, hazlo en una migración NUEVA (CREATE OR REPLACE) y
-- corre las dos pruebas.

-- ---------------------------------------------------------------------
-- 1) Hechos: todo lo que hay que saber, en una sola consulta.
-- ---------------------------------------------------------------------
-- El almacén ya lo resolvió el bus (scope del comando), por eso llega su id.
CREATE OR REPLACE FUNCTION wms.mover_rapido_hechos(
  p_org uuid, p_warehouse_id uuid, p_sku text, p_from text, p_to text
) RETURNS TABLE (
  -- Artículo (por SKU exacto; si hay 0 o más de 1, se va al camino normal).
  item_count int, item_id uuid, owner_id uuid, lot_controlled boolean, serial_controlled boolean,
  hazard_class text, item_controlled boolean, item_temperature text,
  -- Origen y destino.
  from_id uuid, from_archived boolean,
  to_id uuid, to_archived boolean, to_role text, to_temperature text, to_floor_height boolean,
  to_max_units float8, to_physical_limits boolean, to_rack_loaded boolean,
  to_mixed_items boolean, to_mixed_lots boolean, to_mixed_owners boolean, to_mixed_expiry boolean,
  -- Bloqueos, compartimentos y slots.
  active_locks int, to_divided boolean, to_slot_conflict boolean,
  -- Lo que ya hay en el destino.
  to_content_qty float8, to_other_items boolean, to_other_owners boolean, to_same_item boolean, to_same_item_lots boolean,
  -- Reglas de la organización que el camino rápido no evalúa.
  org_move_rules boolean, org_group_rules boolean, org_owner_codes boolean
) LANGUAGE plpgsql STABLE
-- En PL/pgSQL (y no en SQL) para que Postgres guarde el plan de la consulta
-- por conexión, y con plan genérico desde la primera llamada: planearla en
-- cada llamada costaba unos 3 ms, más que ejecutarla (0.5 ms). Todas sus
-- búsquedas son por llave, así que el plan genérico es igual de bueno.
SET plan_cache_mode = force_generic_plan
AS $$
#variable_conflict use_column
BEGIN
  RETURN QUERY
  WITH it AS (SELECT * FROM wms.item WHERE org_id = p_org AND sku = p_sku AND archived_at IS NULL),
  i1 AS (SELECT * FROM it LIMIT 1),
  lf AS (SELECT l.* FROM wms.location l WHERE l.warehouse_id = p_warehouse_id AND l.code = p_from),
  lt AS (SELECT l.* FROM wms.location l WHERE l.warehouse_id = p_warehouse_id AND l.code = p_to),
  -- Lo que ya está en el destino (solo saldos con cantidad, como las reglas de destino).
  content AS (
    SELECT b.item_id, b.owner_id, b.lot_id, b.qty FROM wms.inventory_balance b
    WHERE b.location_id = (SELECT id FROM lt) AND b.qty > 0)
  SELECT
    (SELECT count(*)::int FROM it), i1.id, i1.owner_id, i1.lot_controlled, i1.serial_controlled,
    i1.hazard_class, i1.controlled, i1.temperature_class,
    lf.id, lf.archived_at IS NOT NULL,
    lt.id, lt.archived_at IS NOT NULL, lt.role, lt.temperature_class, lt.floor_height_cm IS NOT NULL,
    lt.max_units::float8,
    -- Límites físicos que el camino rápido no revisa (peso, volumen, unidad de capacidad).
    (lt.max_weight_kg IS NOT NULL OR lt.max_volume_m3 IS NOT NULL OR lt.capacity_uom IS NOT NULL
      OR (lt.height_cm IS NOT NULL AND lt.width_cm IS NOT NULL AND lt.depth_cm IS NOT NULL)),
    -- Rack con límite de carga por nivel o por bahía.
    EXISTS (SELECT 1 FROM wms.rack r WHERE r.id = lt.rack_id AND r.archived_at IS NULL
            AND (r.level_load_kg IS NOT NULL OR r.bay_load_kg IS NOT NULL)),
    lt.allow_mixed_items, lt.allow_mixed_lots, lt.allow_mixed_owners, lt.allow_mixed_expiry,
    (SELECT count(*)::int FROM wms.location_lock k WHERE k.location_id IN (lf.id, lt.id) AND k.released_at IS NULL),
    EXISTS (SELECT 1 FROM wms.location c WHERE c.parent_location_id = lt.id AND c.archived_at IS NULL),
    -- Slot exclusivo de otro artículo.
    (EXISTS (SELECT 1 FROM wms.location_slot s WHERE s.location_id = lt.id AND s.archived_at IS NULL AND s.exclusive)
      AND NOT EXISTS (SELECT 1 FROM wms.location_slot s WHERE s.location_id = lt.id AND s.archived_at IS NULL
                      AND s.exclusive AND s.item_id = i1.id)),
    (SELECT coalesce(sum(qty), 0)::float8 FROM content),
    EXISTS (SELECT 1 FROM content c WHERE c.item_id <> i1.id),
    EXISTS (SELECT 1 FROM content c WHERE c.owner_id <> i1.owner_id),
    EXISTS (SELECT 1 FROM content c WHERE c.item_id = i1.id),
    EXISTS (SELECT 1 FROM content c WHERE c.item_id = i1.id AND c.lot_id IS NOT NULL),
    -- Reglas propias del punto "movimiento hacia una ubicación" (las de código las revisa TypeScript).
    EXISTS (SELECT 1 FROM wms.custom_rule r WHERE r.org_id = p_org AND r.hook = 'location.validate'
            AND r.status IN ('active', 'testing')),
    EXISTS (SELECT 1 FROM wms.storage_group_restriction g WHERE g.org_id = p_org AND g.archived_at IS NULL)
      OR EXISTS (SELECT 1 FROM wms.storage_group_rule g WHERE g.org_id = p_org AND g.archived_at IS NULL),
    EXISTS (SELECT 1 FROM wms.setting s WHERE s.org_id = p_org AND s.key = 'inventory.location_owner_codes' AND s.archived_at IS NULL)
  FROM (SELECT 1) uno
  LEFT JOIN i1 ON true LEFT JOIN lf ON true LEFT JOIN lt ON true;
END $$;

COMMENT ON FUNCTION wms.mover_rapido_hechos(uuid, uuid, text, text, text) IS
  'Camino rápido de inventory.move: junta en una consulta lo que hay que revisar (ver migración 200).';

-- ---------------------------------------------------------------------
-- 2) Motivo: NULL si el caso es el común, o por qué se va al camino normal.
-- ---------------------------------------------------------------------
-- La lista está en el mismo orden que src/core/mover-rapido-reglas.ts.
-- Ante la duda, siempre "camino normal": es más lento, pero nunca se equivoca.
CREATE OR REPLACE FUNCTION wms.mover_rapido_motivo(
  h record, p_qty float8, p_scope_owners uuid[]
) RETURNS text LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  -- Roles donde el producto se guarda (STORAGE_ROLES en core/location-rules.ts).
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
  -- Capacidad en unidades: si queda justo en el límite (o casi), decide TypeScript.
  IF h.to_max_units IS NOT NULL AND h.to_content_qty + p_qty > h.to_max_units - 0.000001 THEN RETURN 'capacidad en unidades'; END IF;
  IF h.org_move_rules THEN RETURN 'reglas propias'; END IF;
  IF h.org_group_rules THEN RETURN 'grupos de almacenamiento'; END IF;
  IF h.org_owner_codes THEN RETURN 'dueños por ubicación'; END IF;
  RETURN NULL;
END $$;

COMMENT ON FUNCTION wms.mover_rapido_motivo(record, float8, uuid[]) IS
  'Camino rápido de inventory.move: NULL si el caso es el común o el motivo para usar el camino normal (migración 200).';

-- ---------------------------------------------------------------------
-- 3) El movimiento completo, en una llamada.
-- ---------------------------------------------------------------------
-- Quien llama (src/core/mover-rapido.ts) ya validó la entrada, el permiso y
-- el almacén, abrió la bitácora (p_command_log_id) y revisó en memoria el
-- interruptor inventory.move_fast_path, que no haya lote, serie ni dueño
-- escaneado, ni reglas propias o de destino en código.
-- p_scope_owners: dueños que puede tocar quien ejecuta; NULL = todos.
CREATE OR REPLACE FUNCTION wms.mover_rapido(
  p_org uuid, p_warehouse_id uuid, p_sku text, p_from text, p_to text,
  p_qty numeric, p_status text, p_note text,
  p_command_log_id uuid, p_actor_id uuid, p_import_batch_id uuid, p_source_message_id uuid,
  p_scope_owners uuid[]
) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
  h record;
  v_why text;
  v_bal record;
  v_mov bigint;
BEGIN
  -- 1) Hechos y revisión del caso común. Todavía no se escribe nada.
  SELECT * INTO h FROM wms.mover_rapido_hechos(p_org, p_warehouse_id, p_sku, p_from, p_to);
  v_why := wms.mover_rapido_motivo(h, p_qty::float8, p_scope_owners);
  IF v_why IS NOT NULL THEN RETURN jsonb_build_object('normal', v_why); END IF;

  -- 2) Saldo de origen, bloqueado como en applyMovement (FOR UPDATE).
  --    Se compara en float8, igual que JavaScript, para decidir lo mismo.
  --    Si no alcanza, TypeScript da el mensaje de siempre.
  SELECT id, qty, allocated_qty INTO v_bal FROM wms.inventory_balance
  WHERE location_id = h.from_id AND item_id = h.item_id AND owner_id = h.owner_id
    AND lot_id IS NULL AND serial IS NULL AND lpn_id IS NULL AND status = p_status
  FOR UPDATE;
  IF NOT FOUND OR v_bal.qty::float8 - v_bal.allocated_qty::float8 < p_qty::float8 THEN
    RETURN jsonb_build_object('normal', 'saldo');
  END IF;

  -- 3) Escrituras, en el mismo orden que applyMovement: origen, destino,
  --    movimiento inmutable y evento (la bitácora la cierra el bus).
  UPDATE wms.inventory_balance SET qty = qty - p_qty, updated_at = now() WHERE id = v_bal.id;
  INSERT INTO wms.inventory_balance (org_id, warehouse_id, location_id, item_id, owner_id, lot_id, serial, lpn_id, status, qty)
  VALUES (p_org, p_warehouse_id, h.to_id, h.item_id, h.owner_id, NULL, NULL, NULL, p_status, p_qty)
  ON CONFLICT (location_id, item_id, owner_id, lot_id, serial, lpn_id, status)
  DO UPDATE SET qty = wms.inventory_balance.qty + EXCLUDED.qty, updated_at = now();
  INSERT INTO wms.inventory_movement (
    org_id, warehouse_id, movement_type, category, item_id, owner_id, lot_id, serial,
    from_location_id, from_lpn_id, from_status, to_location_id, to_lpn_id, to_status,
    qty, reason_code, note, command_log_id, import_batch_id, source_message_id, created_by)
  VALUES (p_org, p_warehouse_id, 'move', 'operational', h.item_id, h.owner_id, NULL, NULL,
          h.from_id, NULL, p_status, h.to_id, NULL, p_status,
          p_qty, NULL, p_note, p_command_log_id, p_import_batch_id, p_source_message_id, p_actor_id)
  RETURNING id INTO v_mov;
  -- Mismo evento que applyMovement (ctx.emit). qty como número de JavaScript.
  INSERT INTO wms.outbox_event (org_id, event_type, payload, command_log_id)
  VALUES (p_org, 'inventory.moved', jsonb_build_object(
    'movementId', v_mov, 'type', 'move', 'category', 'operational', 'itemId', h.item_id, 'qty', p_qty::float8,
    'from', h.from_id, 'to', h.to_id, 'warehouseId', p_warehouse_id), p_command_log_id);
  RETURN jsonb_build_object('movementId', v_mov, 'qty', p_qty::float8);
END $$;

COMMENT ON FUNCTION wms.mover_rapido(uuid, uuid, text, text, text, numeric, text, text, uuid, uuid, uuid, uuid, uuid[]) IS
  'Camino rápido de inventory.move en una llamada; devuelve {"normal": motivo} sin escribir si no es el caso común (migración 200).';
