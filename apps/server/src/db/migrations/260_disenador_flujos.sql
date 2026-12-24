-- =====================================================================
-- 260_disenador_flujos.sql: versiones de lo que se diseña desde pantalla.
--
-- Una sola tabla guarda tres tipos de diseño (columna kind):
--   flow          flujo de la pistola (Diseñador de flujos); key = id del flujo
--   macro         comando compuesto que encadena comandos existentes; key = código
--   command_text  etiqueta y descripción visibles de un comando; key = nombre del comando
--
-- Cada guardado es una versión nueva. La definición de una versión no se
-- cambia nunca (trigger design_version_guard): solo cambia su estado
-- (borrador → publicada → retirada). Volver atrás publica otra vez una
-- versión vieja como versión nueva. Nada se borra (protect_table).
--
-- Nivel: warehouse_id vacío = toda la organización; lleno = solo ese almacén.
-- Puede haber a lo más UNA versión publicada por diseño y nivel.
-- =====================================================================

CREATE TABLE wms.design_version (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id uuid REFERENCES wms.warehouse(id),
  kind         text NOT NULL CHECK (kind IN ('flow', 'macro', 'command_text')),
  key          text NOT NULL CHECK (key ~ '^[a-z][a-z0-9_.]{1,79}$'),
  version      integer NOT NULL CHECK (version > 0),
  status       text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'retired')),
  -- lo diseñado (validado por los comandos flow.*, macro.* y command_text.*)
  definition   jsonb NOT NULL,
  -- avisos que tenía al guardarse (los errores impiden guardar)
  problems     jsonb NOT NULL DEFAULT '[]',
  -- documentación generada al publicar (Markdown con su diagrama Mermaid)
  doc_md       text,
  note         text CHECK (note IS NULL OR length(note) <= 500),
  -- versión de la que se partió (para avisar si alguien guardó otra mientras tanto)
  based_on     integer,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  published_at timestamptz,
  published_by uuid,
  retired_at   timestamptz,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  updated_by   uuid,
  row_version  integer NOT NULL DEFAULT 1
);

-- Número de versión único por diseño y nivel.
CREATE UNIQUE INDEX design_version_number ON wms.design_version
  (org_id, kind, key, coalesce(warehouse_id, '00000000-0000-0000-0000-000000000000'::uuid), version);
-- Una sola publicada por diseño y nivel.
CREATE UNIQUE INDEX design_version_published ON wms.design_version
  (org_id, kind, key, coalesce(warehouse_id, '00000000-0000-0000-0000-000000000000'::uuid)) WHERE status = 'published';
-- La pistola lee las publicadas de su organización en cada arranque.
CREATE INDEX design_version_live ON wms.design_version (org_id, kind) WHERE status = 'published';

-- Lo guardado no se cambia: solo el estado y sus fechas.
CREATE OR REPLACE FUNCTION wms.design_version_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.definition IS DISTINCT FROM OLD.definition OR NEW.kind IS DISTINCT FROM OLD.kind
     OR NEW.key IS DISTINCT FROM OLD.key OR NEW.version IS DISTINCT FROM OLD.version
     OR NEW.org_id IS DISTINCT FROM OLD.org_id OR NEW.warehouse_id IS DISTINCT FROM OLD.warehouse_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Una versión guardada no se cambia: guarda una versión nueva.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard BEFORE UPDATE ON wms.design_version FOR EACH ROW EXECUTE FUNCTION wms.design_version_guard();

SELECT wms.protect_table('wms.design_version'::regclass);
SELECT wms.track_versions('wms.design_version'::regclass);
ALTER TABLE wms.design_version ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.design_version
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());

COMMENT ON TABLE wms.design_version IS 'Versiones de lo que se diseña desde pantalla: flujos de la pistola, comandos compuestos (macros) y textos de comandos. Cada guardado es una versión nueva; solo cambia su estado (borrador, publicada, retirada).';
COMMENT ON COLUMN wms.design_version.kind IS 'flow, macro o command_text.';
COMMENT ON COLUMN wms.design_version.key IS 'Id del flujo, código de la macro o nombre del comando.';
COMMENT ON COLUMN wms.design_version.warehouse_id IS 'Vacío = toda la organización; lleno = solo ese almacén (manda sobre el de la organización).';
COMMENT ON COLUMN wms.design_version.definition IS 'Lo diseñado. No se cambia después de guardarse.';
COMMENT ON COLUMN wms.design_version.doc_md IS 'Documentación generada al publicar (Markdown con diagrama Mermaid).';
