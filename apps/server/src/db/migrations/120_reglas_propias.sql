-- =====================================================================
-- 120_reglas_propias.sql: reglas propias configurables (sin programar).
--
-- Una regla propia es un JSON con condiciones y acciones de un catálogo
-- cerrado (src/core/custom-rules-schema.ts) que se engancha en un punto
-- del flujo (validar un movimiento, sugerir acomodo, ordenar la asignación,
-- validar al recibir/surtir/empacar/embarcar/ajustar, asignar tareas).
--
--   custom_rule          la regla con su versión vigente y su estado
--   custom_rule_version  cada versión guardada (inmutable): sirve para ver
--                        qué cambió y para regresar a una anterior
--   custom_rule_event    bitácora de lo que hicieron las reglas: avisos,
--                        lo que "habría hecho" una regla en prueba, fallas
--                        al evaluarse, datos capturados y aprobaciones
-- Nada se borra: una regla se archiva.
-- =====================================================================

CREATE TABLE wms.custom_rule (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  code         text NOT NULL CHECK (length(code) BETWEEN 2 AND 60),
  name         text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  description  text NOT NULL DEFAULT '' CHECK (length(description) <= 1000),
  -- Punto de enganche; no cambia después de crear la regla.
  hook         text NOT NULL CHECK (hook IN ('location.validate','putaway.suggest','allocation.order','receive.validate',
                                             'pick.validate','pack.validate','ship.validate','adjust.validate','task.assign')),
  -- borrador -> en prueba (solo avisa) -> activa -> pausada -> archivada
  status       text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','testing','active','paused','archived')),
  -- 1 se evalúa primero; a igual prioridad, por código.
  priority     integer NOT NULL DEFAULT 100 CHECK (priority BETWEEN 1 AND 9999),
  -- Si la regla falla al evaluarse: ignorarla (el trabajo sigue) o bloquear.
  on_error     text NOT NULL DEFAULT 'ignore' CHECK (on_error IN ('ignore','block')),
  -- Alcance: toda la organización, un almacén, un dueño o una zona.
  scope_kind   text NOT NULL DEFAULT 'org' CHECK (scope_kind IN ('org','warehouse','owner','zone')),
  scope_id     uuid,
  scope_code   text,
  definition   jsonb NOT NULL,
  version      integer NOT NULL DEFAULT 1,
  template     text,
  activated_at timestamptz,
  activated_by uuid,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  updated_by   uuid,
  row_version  integer NOT NULL DEFAULT 1,
  UNIQUE (org_id, code),
  CHECK ((scope_kind = 'org') = (scope_id IS NULL)),
  CHECK (length(definition::text) <= 16000)
);
-- El motor lee las reglas vivas de la organización una vez por transacción.
CREATE INDEX custom_rule_live ON wms.custom_rule (org_id, hook) WHERE status IN ('active','testing');
SELECT wms.protect_table('wms.custom_rule'::regclass);
SELECT wms.track_versions('wms.custom_rule'::regclass);
ALTER TABLE wms.custom_rule ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.custom_rule
  USING ((SELECT wms.current_org()) IS NULL OR org_id = (SELECT wms.current_org()))
  WITH CHECK ((SELECT wms.current_org()) IS NULL OR org_id = (SELECT wms.current_org()));

CREATE TABLE wms.custom_rule_version (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  rule_id     uuid NOT NULL REFERENCES wms.custom_rule(id),
  version     integer NOT NULL,
  name        text NOT NULL,
  description text NOT NULL DEFAULT '',
  priority    integer NOT NULL,
  on_error    text NOT NULL,
  scope_kind  text NOT NULL,
  scope_id    uuid,
  scope_code  text,
  definition  jsonb NOT NULL,
  note        text,
  -- De qué versión salió cuando se regresó a una anterior.
  reverted_from integer,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  UNIQUE (rule_id, version)
);
SELECT wms.protect_table('wms.custom_rule_version'::regclass);
CREATE TRIGGER immutable BEFORE UPDATE ON wms.custom_rule_version FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();
ALTER TABLE wms.custom_rule_version ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.custom_rule_version
  USING ((SELECT wms.current_org()) IS NULL OR org_id = (SELECT wms.current_org()))
  WITH CHECK ((SELECT wms.current_org()) IS NULL OR org_id = (SELECT wms.current_org()));

CREATE TABLE wms.custom_rule_event (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id         uuid NOT NULL REFERENCES wms.organization(id),
  rule_id        uuid REFERENCES wms.custom_rule(id),   -- nulo = regla escrita en código
  rule_code      text NOT NULL,
  rule_version   integer NOT NULL,
  hook           text NOT NULL,
  outcome        text NOT NULL,   -- warn, block, require_approval, require_field, would_block, applied, error, ...
  message        text,
  command_name   text,
  command_log_id uuid,
  detail         jsonb NOT NULL DEFAULT '{}',
  created_at     timestamptz NOT NULL DEFAULT now(),
  created_by     uuid
);
CREATE INDEX custom_rule_event_rule ON wms.custom_rule_event (org_id, rule_code, id DESC);
SELECT wms.protect_table('wms.custom_rule_event'::regclass);
CREATE TRIGGER immutable BEFORE UPDATE ON wms.custom_rule_event FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();
ALTER TABLE wms.custom_rule_event ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.custom_rule_event
  USING ((SELECT wms.current_org()) IS NULL OR org_id = (SELECT wms.current_org()))
  WITH CHECK ((SELECT wms.current_org()) IS NULL OR org_id = (SELECT wms.current_org()));

-- Las reglas de asignación de tareas buscan las tareas que creó el comando
-- (created_at = now() de la transacción).
CREATE INDEX IF NOT EXISTS task_created ON wms.task (org_id, created_at);
