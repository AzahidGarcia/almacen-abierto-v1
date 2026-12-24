-- =====================================================================
-- 160_velocidad_rf.sql: índices para los comandos de la pistola RF.
--
-- No cambia ninguna regla ni ningún dato; solo agrega dos índices que usan
-- consultas que corren en cada escaneo (ver docs/manuales/tecnico/estandar.md,
-- sección Rendimiento):
--
--  1. inventory_movement_pick: la clase ABC por velocidad (core/putaway.ts,
--     abcClassOf) suma lo surtido en 90 días por almacén cada vez que se
--     sugiere dónde acomodar lo recibido. Sin índice había que recorrer todos
--     los movimientos del almacén; con él solo se leen los surtidos recientes
--     y sin tocar la tabla (INCLUDE).
--  2. setting_general: la configuración multinivel (core/config.ts) lee una
--     vez por comando los ajustes "generales" (organización, almacén, zona,
--     dueño, clase, familia, tipo de ubicación). Los de artículo, artículo-
--     almacén y ubicación pueden ser miles y se leen aparte, solo los del
--     contexto; este índice evita recorrerlos.
-- =====================================================================
CREATE INDEX IF NOT EXISTS inventory_movement_pick
  ON wms.inventory_movement (warehouse_id, created_at) INCLUDE (item_id, qty)
  WHERE movement_type = 'pick';

CREATE INDEX IF NOT EXISTS setting_general
  ON wms.setting (org_id)
  WHERE archived_at IS NULL AND scope_kind NOT IN ('item_warehouse', 'item', 'location');
