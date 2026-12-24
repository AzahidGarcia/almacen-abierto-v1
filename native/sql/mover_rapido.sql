-- Prototipo de la ola 4 (rama ola4-rust): "mover" en un solo viaje a la base.
--
-- NO es una migración y el servidor no lo usa. Solo lo cargan los scripts de
-- native/bench (medición y prueba de paridad) en sus bases desechables.
-- Ver docs/adr/0009-rust-rutas-calientes.md para la decisión.
--
-- Qué hay aquí:
--   1. wms_proto.hechos_mover(): UNA consulta que junta todo lo que el camino
--      rápido necesita saber (almacén, artículo, origen, destino, bloqueos,
--      contenido del destino y si la organización tiene reglas). La usan las
--      tres variantes del prototipo (TypeScript, Rust y la función de abajo),
--      así todas leen exactamente lo mismo.
--   2. wms_proto.mover(): el comando inventory.move completo (bitácora,
--      saldos, movimiento y evento) en una sola llamada.
--
-- Camino rápido = solo el caso común. Si algo se sale de lo común (lote,
-- serie, bloqueo, reglas propias, capacidad por peso, etc.) NO se intenta
-- imitar: se responde "usa el camino normal" y quien llama ejecuta el comando
-- en TypeScript, que da el mensaje de error o el resultado de siempre.

CREATE SCHEMA IF NOT EXISTS wms_proto;

-- Código de error propio para "usa el camino normal". La transacción se
-- deshace completa (incluida la bitácora), igual que cualquier error.
-- P0F01 = "fallback" del prototipo.

CREATE OR REPLACE FUNCTION wms_proto.hechos_mover(
  p_org uuid, p_warehouse text, p_sku text, p_from text, p_to text
) RETURNS TABLE (
  warehouse_id uuid, warehouse_archived boolean,
  item_count int, item_id uuid, owner_id uuid, lot_controlled boolean, serial_controlled boolean,
  hazard_class text, item_controlled boolean, item_temperature text,
  from_id uuid, from_archived boolean,
  to_id uuid, to_archived boolean, to_role text, to_temperature text, to_floor_height boolean,
  to_max_units float8, to_physical_limits boolean, to_rack_loaded boolean,
  to_mixed_items boolean, to_mixed_lots boolean, to_mixed_owners boolean, to_mixed_expiry boolean,
  active_locks int, to_divided boolean, to_slot_conflict boolean,
  to_content_qty float8, to_other_items boolean, to_other_owners boolean, to_same_item boolean, to_same_item_lots boolean,
  org_rules boolean, org_group_rules boolean, org_owner_codes boolean
) LANGUAGE sql STABLE AS $$
  WITH w AS (SELECT id, archived_at FROM wms.warehouse WHERE org_id = p_org AND code = p_warehouse),
  it AS (SELECT * FROM wms.item WHERE org_id = p_org AND sku = p_sku AND archived_at IS NULL),
  i1 AS (SELECT * FROM it LIMIT 1),
  lf AS (SELECT l.* FROM wms.location l JOIN w ON l.warehouse_id = w.id WHERE l.code = p_from),
  lt AS (SELECT l.* FROM wms.location l JOIN w ON l.warehouse_id = w.id WHERE l.code = p_to),
  -- Lo que ya está en el destino (solo saldos con cantidad).
  content AS (
    SELECT b.item_id, b.owner_id, b.lot_id, b.qty FROM wms.inventory_balance b
    WHERE b.location_id = (SELECT id FROM lt) AND b.qty > 0)
  SELECT
    (SELECT id FROM w), (SELECT archived_at IS NOT NULL FROM w),
    (SELECT count(*)::int FROM it), i1.id, i1.owner_id, i1.lot_controlled, i1.serial_controlled,
    i1.hazard_class, i1.controlled, i1.temperature_class,
    lf.id, lf.archived_at IS NOT NULL,
    lt.id, lt.archived_at IS NOT NULL, lt.role, lt.temperature_class, lt.floor_height_cm IS NOT NULL,
    lt.max_units::float8,
    -- Límites físicos que el camino rápido no revisa (peso, volumen, unidad de capacidad).
    (lt.max_weight_kg IS NOT NULL OR lt.max_volume_m3 IS NOT NULL OR lt.capacity_uom IS NOT NULL
      OR (lt.height_cm IS NOT NULL AND lt.width_cm IS NOT NULL AND lt.depth_cm IS NOT NULL)),
    EXISTS (SELECT 1 FROM wms.rack r WHERE r.id = lt.rack_id AND r.archived_at IS NULL
            AND (r.level_load_kg IS NOT NULL OR r.bay_load_kg IS NOT NULL)),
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
    EXISTS (SELECT 1 FROM wms.custom_rule r WHERE r.org_id = p_org AND r.status IN ('active', 'testing')),
    EXISTS (SELECT 1 FROM wms.storage_group_restriction g WHERE g.org_id = p_org AND g.archived_at IS NULL)
      OR EXISTS (SELECT 1 FROM wms.storage_group_rule g WHERE g.org_id = p_org AND g.archived_at IS NULL),
    EXISTS (SELECT 1 FROM wms.setting s WHERE s.org_id = p_org AND s.key = 'inventory.location_owner_codes' AND s.archived_at IS NULL)
  FROM (SELECT 1) uno
  LEFT JOIN i1 ON true LEFT JOIN lf ON true LEFT JOIN lt ON true
$$;

-- Devuelve NULL si el camino rápido sirve, o el motivo por el que no.
-- Es la misma lista que revisan native/bench/variantes.ts y native/rust/src/main.rs.
CREATE OR REPLACE FUNCTION wms_proto.motivo_camino_normal(
  h record, p_qty float8, p_scope_warehouses uuid[], p_scope_owners uuid[]
) RETURNS text LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  storage_like boolean := h.to_role IN ('storage', 'pick', 'quarantine', 'returns');
BEGIN
  IF h.warehouse_id IS NULL OR h.warehouse_archived THEN RETURN 'almacén'; END IF;
  IF p_scope_warehouses IS NOT NULL AND NOT h.warehouse_id = ANY(p_scope_warehouses) THEN RETURN 'alcance de almacén'; END IF;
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
  IF h.to_max_units IS NOT NULL AND h.to_content_qty + p_qty > h.to_max_units THEN RETURN 'capacidad en unidades'; END IF;
  IF h.org_rules OR h.org_group_rules OR h.org_owner_codes THEN RETURN 'reglas de la organización'; END IF;
  RETURN NULL;
END $$;

-- El comando completo en un viaje. Quien llama ya validó la entrada (zod),
-- el permiso y que el comando no tenga capas locales ni reglas en código.
-- p_payload es la entrada ya validada (se guarda tal cual en la bitácora).
CREATE OR REPLACE FUNCTION wms_proto.mover(
  p_org uuid, p_actor_kind text, p_actor_id uuid, p_idempotency_key text, p_payload jsonb,
  p_scope_warehouses uuid[], p_scope_owners uuid[]
) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
  v_status text := coalesce(p_payload->>'status', 'available');
  v_qty float8 := (p_payload->>'qty')::float8;
  v_user record;
  v_log uuid;
  h record;
  v_why text;
  v_bal record;
  v_mov bigint;
  v_result jsonb;
BEGIN
  -- Solo el caso simple: sin lote, serie ni dueño escaneado.
  IF p_payload ? 'lotCode' OR p_payload ? 'serial' OR p_payload ? 'ownerCode' THEN
    RAISE EXCEPTION 'camino normal: lote, serie o dueño' USING ERRCODE = 'P0F01';
  END IF;

  -- 1) Organización de la transacción (RLS) y usuario activo, como el bus.
  PERFORM set_config('wms.org_id', p_org::text, true);
  IF p_actor_kind = 'user' THEN
    SELECT frozen_at, archived_at INTO v_user FROM wms.app_user WHERE id = p_actor_id;
    IF NOT FOUND OR v_user.frozen_at IS NOT NULL OR v_user.archived_at IS NOT NULL THEN
      RAISE EXCEPTION 'camino normal: usuario' USING ERRCODE = 'P0F01';
    END IF;
  END IF;

  -- 2) Bitácora con llave de idempotencia. Si la llave ya existía, el camino
  --    normal devuelve el resultado original.
  INSERT INTO wms.command_log (org_id, command_name, layer, idempotency_key, actor_kind, actor_id, proposed_by_ai, payload)
  VALUES (p_org, 'inventory.move', 'core', p_idempotency_key, p_actor_kind, p_actor_id, false, p_payload)
  ON CONFLICT (org_id, idempotency_key) DO NOTHING
  RETURNING id INTO v_log;
  IF v_log IS NULL THEN RAISE EXCEPTION 'camino normal: llave repetida' USING ERRCODE = 'P0F01'; END IF;

  -- 3) Hechos y revisión del caso simple.
  SELECT * INTO h FROM wms_proto.hechos_mover(p_org, p_payload->>'warehouseCode', p_payload->>'sku',
                                              p_payload->>'fromLocationCode', p_payload->>'toLocationCode');
  v_why := wms_proto.motivo_camino_normal(h, v_qty, p_scope_warehouses, p_scope_owners);
  IF v_why IS NOT NULL THEN RAISE EXCEPTION 'camino normal: %', v_why USING ERRCODE = 'P0F01'; END IF;

  -- 4) Saldo de origen bloqueado; si no alcanza, el camino normal da el mensaje.
  SELECT id, qty, allocated_qty INTO v_bal FROM wms.inventory_balance
  WHERE location_id = h.from_id AND item_id = h.item_id AND owner_id = h.owner_id
    AND lot_id IS NULL AND serial IS NULL AND lpn_id IS NULL AND status = v_status
  FOR UPDATE;
  IF NOT FOUND OR v_bal.qty - v_bal.allocated_qty < v_qty THEN
    RAISE EXCEPTION 'camino normal: saldo' USING ERRCODE = 'P0F01';
  END IF;

  -- 5) Escrituras, en el mismo orden que applyMovement y el bus.
  UPDATE wms.inventory_balance SET qty = qty - v_qty::numeric, allocated_qty = allocated_qty - 0, updated_at = now()
  WHERE id = v_bal.id;
  INSERT INTO wms.inventory_balance (org_id, warehouse_id, location_id, item_id, owner_id, lot_id, serial, lpn_id, status, qty)
  VALUES (p_org, h.warehouse_id, h.to_id, h.item_id, h.owner_id, NULL, NULL, NULL, v_status, v_qty::numeric)
  ON CONFLICT (location_id, item_id, owner_id, lot_id, serial, lpn_id, status)
  DO UPDATE SET qty = wms.inventory_balance.qty + EXCLUDED.qty, updated_at = now();
  INSERT INTO wms.inventory_movement (
    org_id, warehouse_id, movement_type, category, item_id, owner_id, lot_id, serial,
    from_location_id, from_lpn_id, from_status, to_location_id, to_lpn_id, to_status,
    qty, reason_code, note, command_log_id, created_by)
  VALUES (p_org, h.warehouse_id, 'move', 'operational', h.item_id, h.owner_id, NULL, NULL,
          h.from_id, NULL, v_status, h.to_id, NULL, v_status,
          v_qty::numeric, NULL, p_payload->>'note', v_log, p_actor_id)
  RETURNING id INTO v_mov;
  INSERT INTO wms.outbox_event (org_id, event_type, payload, command_log_id)
  VALUES (p_org, 'inventory.moved', jsonb_build_object(
    'movementId', v_mov, 'type', 'move', 'category', 'operational', 'itemId', h.item_id, 'qty', v_qty,
    'from', h.from_id, 'to', h.to_id, 'warehouseId', h.warehouse_id), v_log);
  v_result := jsonb_build_object('movementId', v_mov, 'qty', v_qty);
  UPDATE wms.command_log SET status = 'done', result = v_result, finished_at = now() WHERE id = v_log;
  RETURN jsonb_build_object('result', v_result, 'commandLogId', v_log);
END $$;
