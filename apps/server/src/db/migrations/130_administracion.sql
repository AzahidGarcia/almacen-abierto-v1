-- =====================================================================
-- 130_administracion.sql: administración sin programar.
--
--  1. Campos personalizados por entidad (artículo, ubicación, dueño, socio,
--     pedido, línea de pedido, ASN, recepción, LPN). La definición vive en
--     custom_field y los valores en custom_field_value (una fila por campo y
--     registro). Se eligió una tabla propia en vez de la columna attributes:
--       - solo artículo y ubicación tienen attributes, y ahí ya viven llaves
--         del sistema (abc_class, fixed_location, medidas); mezclarlas con las
--         del usuario haría que un campo "abc_class" pisara al del núcleo;
--       - no hay que alterar nueve tablas que otros bloques también cambian;
--       - cada valor sabe quién lo cambió y cuándo, y se puede filtrar por
--         dueño en la base (owner_id + política de 090).
--  2. Reportes armables guardados (report_def): fuente, columnas, filtros,
--     agrupación y orden, compartidos con roles.
--  3. Roles con descripción y archivado (nada se borra).
--  4. Ajustes por artículo-almacén: item_warehouse es el "perfil del artículo
--     en un almacén"; setting.scope_kind = 'item_warehouse' apunta a esa fila.
-- =====================================================================

CREATE TABLE wms.custom_field (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  entity      text NOT NULL CHECK (entity IN ('item','location','owner','partner','order','order_line','asn','receipt','lpn')),
  -- código estable: lo usan la API, las plantillas de migración, los reportes y las reglas
  code        text NOT NULL CHECK (code ~ '^[a-z][a-z0-9_]{0,39}$'),
  label       text NOT NULL CHECK (length(label) BETWEEN 1 AND 80),
  data_type   text NOT NULL CHECK (data_type IN ('text','number','date','list','boolean')),
  required    boolean NOT NULL DEFAULT false,
  options     text[] NOT NULL DEFAULT '{}',     -- valores permitidos (tipo lista)
  min_value   numeric,                          -- límites opcionales (tipo número)
  max_value   numeric,
  max_length  integer CHECK (max_length IS NULL OR max_length BETWEEN 1 AND 2000),
  help        text,
  sort_order  integer NOT NULL DEFAULT 0,
  archived_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid,
  row_version integer NOT NULL DEFAULT 1,
  UNIQUE (org_id, entity, code)
);
SELECT wms.protect_table('wms.custom_field'::regclass);
SELECT wms.track_versions('wms.custom_field'::regclass);
ALTER TABLE wms.custom_field ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.custom_field
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());

CREATE TABLE wms.custom_field_value (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  field_id    uuid NOT NULL REFERENCES wms.custom_field(id),
  entity      text NOT NULL,
  entity_id   uuid NOT NULL,
  -- dueño del registro cuando la entidad tiene dueño (para aislar por dueño)
  owner_id    uuid REFERENCES wms.owner(id),
  -- valor ya validado y convertido a su tipo; JSON null = se quitó el valor
  value       jsonb NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid,
  row_version integer NOT NULL DEFAULT 1,
  UNIQUE (field_id, entity_id)
);
CREATE INDEX custom_field_value_entity ON wms.custom_field_value (org_id, entity, entity_id);
SELECT wms.protect_table('wms.custom_field_value'::regclass);
SELECT wms.track_versions('wms.custom_field_value'::regclass);
ALTER TABLE wms.custom_field_value ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.custom_field_value
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());
CREATE POLICY owner_isolation ON wms.custom_field_value AS RESTRICTIVE FOR SELECT
  USING ((SELECT wms.current_owners()) IS NULL OR owner_id IS NULL OR owner_id = ANY((SELECT wms.current_owners())::uuid[]));

-- Todos los valores de un registro en un solo objeto { codigo: valor }.
-- Lo usan los reportes y el motor de reglas (core/custom-fields.ts).
CREATE OR REPLACE FUNCTION wms.custom_values(p_entity text, p_entity_id uuid) RETURNS jsonb
LANGUAGE sql STABLE AS $$
  SELECT coalesce(jsonb_object_agg(f.code, v.value) FILTER (WHERE v.value <> 'null'::jsonb), '{}'::jsonb)
  FROM wms.custom_field_value v JOIN wms.custom_field f ON f.id = v.field_id
  WHERE v.entity = p_entity AND v.entity_id = p_entity_id AND f.archived_at IS NULL
$$;

-- ---------------------------------------------------------------------
-- Reportes armables
-- ---------------------------------------------------------------------
CREATE TABLE wms.report_def (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  name         text NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  description  text,
  source       text NOT NULL,
  -- { columns, filters, groupBy, aggregates, sort, limit }: validado contra la lista permitida
  definition   jsonb NOT NULL,
  -- roles con los que se comparte (además de quien lo creó)
  shared_roles text[] NOT NULL DEFAULT '{}',
  archived_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  updated_by   uuid,
  row_version  integer NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX report_def_name ON wms.report_def (org_id, lower(name)) WHERE archived_at IS NULL;
SELECT wms.protect_table('wms.report_def'::regclass);
SELECT wms.track_versions('wms.report_def'::regclass);
ALTER TABLE wms.report_def ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.report_def
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());

-- ---------------------------------------------------------------------
-- Roles: descripción y archivado
-- ---------------------------------------------------------------------
ALTER TABLE wms.role ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE wms.role ADD COLUMN IF NOT EXISTS archived_at timestamptz;

-- ---------------------------------------------------------------------
-- Perfil del artículo en un almacén (nivel de ajuste artículo-almacén)
-- ---------------------------------------------------------------------
CREATE TABLE wms.item_warehouse (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  item_id      uuid NOT NULL REFERENCES wms.item(id),
  warehouse_id uuid NOT NULL REFERENCES wms.warehouse(id),
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  UNIQUE (item_id, warehouse_id)
);
SELECT wms.protect_table('wms.item_warehouse'::regclass);
ALTER TABLE wms.item_warehouse ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.item_warehouse
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());

SELECT wms.extend_in_check('wms.setting'::regclass, 'scope_kind', ARRAY['item_warehouse']);
