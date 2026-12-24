-- =====================================================================
-- 091_escala_rendimiento.sql: lo que encontraron las pruebas de escala
-- (docs/procesos/escalas.md) con 50,000 artículos y 50 operadores.
-- =====================================================================

-- 1) Aislamiento por organización sin costo por fila. Las políticas de
--    007_rls.sql llaman wms.current_org() en cada fila; envuelta en
--    (SELECT ...) la base la calcula una vez por consulta. Mismo significado,
--    solo cambia cuándo se evalúa. Una consulta de 60,000 movimientos bajó de
--    ~80 ms a ~20 ms. Se reescriben todas las políticas org_isolation que
--    existan en este punto, con su misma expresión.
DO $$
DECLARE p record; q text; c text;
BEGIN
  FOR p IN SELECT tablename, qual, with_check FROM pg_policies
           WHERE schemaname = 'wms' AND policyname = 'org_isolation' AND permissive = 'PERMISSIVE' AND cmd = 'ALL'
  LOOP
    q := replace(p.qual, 'wms.current_org()', '(SELECT wms.current_org())');
    c := replace(coalesce(p.with_check, p.qual), 'wms.current_org()', '(SELECT wms.current_org())');
    EXECUTE format('DROP POLICY org_isolation ON wms.%I', p.tablename);
    EXECUTE format('CREATE POLICY org_isolation ON wms.%I USING (%s) WITH CHECK (%s)', p.tablename, q, c);
  END LOOP;
END $$;

-- 2) Índices que faltaban para operar con volumen.
-- Cerrar la ola al confirmar la última tarea y ver las tareas de una ola o plan.
CREATE INDEX IF NOT EXISTS task_group_open ON wms.task (group_id) WHERE status IN ('open', 'assigned', 'in_progress');
-- "Dame la siguiente tarea" y "mis tareas" en orden de recorrido.
CREATE INDEX IF NOT EXISTS task_next ON wms.task (warehouse_id, priority, group_id, sequence, created_at) WHERE status = 'open' AND assigned_to IS NULL;
-- La lista de artículos trae los códigos de barras de cada uno.
CREATE INDEX IF NOT EXISTS item_barcode_item ON wms.item_barcode (item_id);
-- Pedidos de una ola.
CREATE INDEX IF NOT EXISTS outbound_order_wave ON wms.outbound_order (wave_id) WHERE wave_id IS NOT NULL;
-- El libro de movimientos de un almacén, del más nuevo al más viejo.
CREATE INDEX IF NOT EXISTS inventory_movement_warehouse ON wms.inventory_movement (warehouse_id, id DESC);
