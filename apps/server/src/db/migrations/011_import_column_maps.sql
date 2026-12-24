-- Mapeos de columnas para migración: cuando el archivo viene de otro sistema
-- con otros nombres de columna, se emparejan una vez y se guardan para
-- reusarlos. Cada cambio es una versión nueva; las anteriores no se tocan.
CREATE TABLE wms.import_column_map (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL REFERENCES wms.organization(id),
  name            text NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  command_name    text NOT NULL,
  version         integer NOT NULL,
  -- { "columna de la plantilla": "columna del archivo" }
  mapping         jsonb NOT NULL,
  suggested_by_ai boolean NOT NULL DEFAULT false,
  created_by      uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, name, version)
);
SELECT wms.protect_table('wms.import_column_map'::regclass);
CREATE TRIGGER immutable BEFORE UPDATE ON wms.import_column_map FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();
ALTER TABLE wms.import_column_map ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.import_column_map
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());
