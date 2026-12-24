-- =====================================================================
-- 007_rls.sql: aislamiento por organización en la propia base.
--
-- Defensa en profundidad: aunque una consulta del código olvidara filtrar
-- por organización, la base solo deja ver y escribir filas de la
-- organización activa en la transacción (wms.org_id). Los procesos internos
-- que no fijan organización (arranque, trabajos de fondo) siguen viendo todo;
-- las peticiones de personas y llaves de API siempre la fijan.
-- El dueño del esquema (migraciones) no está sujeto a estas reglas.
-- =====================================================================
CREATE OR REPLACE FUNCTION wms.current_org() RETURNS uuid
LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('wms.org_id', true), '')::uuid $$;

DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT c.table_name FROM information_schema.columns c
           JOIN information_schema.tables tb ON tb.table_schema = c.table_schema AND tb.table_name = c.table_name
           WHERE c.table_schema = 'wms' AND c.column_name = 'org_id' AND tb.table_type = 'BASE TABLE'
  LOOP
    EXECUTE format('ALTER TABLE wms.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY org_isolation ON wms.%I
      USING (wms.current_org() IS NULL OR org_id IS NULL OR org_id = wms.current_org())
      WITH CHECK (wms.current_org() IS NULL OR org_id IS NULL OR org_id = wms.current_org())$p$, t);
  END LOOP;
END $$;
