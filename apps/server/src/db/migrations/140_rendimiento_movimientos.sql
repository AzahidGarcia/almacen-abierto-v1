-- =====================================================================
-- 140_rendimiento_movimientos.sql: menos trabajo por movimiento de RF.
--
-- inventory.move es el comando más usado en piso y corre muchas veces a la
-- vez. Esta migración no cambia ninguna regla; solo quita trabajo que no
-- hacía falta:
--
--  1. El disparador diferido lpn_single_location (100_contenedores.sql) se
--     encolaba por CADA cambio de saldo, aunque la función regresa de
--     inmediato cuando el saldo no está en un LPN (lpn_id nulo). Con la
--     condición WHEN el evento ni se encola: mismo resultado, menos trabajo
--     al confirmar cada movimiento.
--  2. Índices para dos consultas que corren en cada movimiento:
--     - wms.setting por organización y llave (resolveSetting en
--       core/config.ts). El índice único existente empieza por scope_kind,
--       así que con muchos ajustes por artículo o ubicación había que
--       recorrer todos los de la organización.
--     - wms.storage_group_restriction por organización (orgHasGroupRules en
--       core/storage-groups.ts): no tenía índice por org_id.
-- =====================================================================

-- 1. Disparador de LPN: solo cuando el saldo queda dentro de un LPN.
DROP TRIGGER lpn_single_location ON wms.inventory_balance;
CREATE CONSTRAINT TRIGGER lpn_single_location
  AFTER INSERT OR UPDATE OF qty, location_id, lpn_id ON wms.inventory_balance
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  WHEN (NEW.lpn_id IS NOT NULL)
  EXECUTE FUNCTION wms.lpn_check_location();

-- 2. Índices.
CREATE INDEX IF NOT EXISTS setting_org_key ON wms.setting (org_id, key) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS storage_group_restriction_org ON wms.storage_group_restriction (org_id) WHERE archived_at IS NULL;
