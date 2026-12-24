-- =====================================================================
-- 110_reglas_almacenaje.sql
-- Reglas de almacenaje que dependen de QUÉ es el producto:
--   * familias de artículos (departamento > familia > subfamilia), además de
--     la clase, que ya existía; la configuración multinivel acepta el nivel
--     "familia" (item_family);
--   * grupos de almacenamiento ("seco", "húmedo", "alérgeno: cacahuate",
--     "químico de limpieza"...). Un artículo puede tener varios y los hereda
--     de su familia y de su clase; el artículo puede quitarse uno heredado;
--   * matriz de compatibilidad entre grupos por organización, almacén o zona,
--     con nivel de separación (misma ubicación, contiguas, pasillo, zona,
--     o "siempre abajo de");
--   * restricciones de grupos por zona o ubicación ("solo secos", "nada de
--     químicos");
--   * subdivisión de ubicaciones en compartimentos (sub-ubicaciones);
--   * medidas físicas de la nave, pasillos y racks, ligados a las ubicaciones;
--   * vida útil mínima y rotación por cliente, y bitácora de surtidos fuera
--     de rotación.
-- Las reglas se aplican en src/core/location-rules.ts (las llama
-- applyMovement) y las usa el sugeridor de acomodo (src/core/putaway.ts).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Familias de artículos
-- ---------------------------------------------------------------------
CREATE TABLE wms.item_family (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  parent_id   uuid REFERENCES wms.item_family(id),
  -- nivel en la jerarquía comercial: departamento > familia > subfamilia
  level       text NOT NULL CHECK (level IN ('department','family','subfamily')),
  code        text NOT NULL,
  name        text NOT NULL,
  description text,
  archived_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid,
  row_version integer NOT NULL DEFAULT 1,
  UNIQUE (org_id, code),
  CHECK ((level = 'department') = (parent_id IS NULL))
);

ALTER TABLE wms.item ADD COLUMN item_family_id uuid REFERENCES wms.item_family(id);
CREATE INDEX item_family_idx ON wms.item (item_family_id) WHERE item_family_id IS NOT NULL;

-- La configuración multinivel acepta el nivel "familia".
SELECT wms.extend_in_check('wms.setting'::regclass, 'scope_kind', ARRAY['item_family']);

-- ---------------------------------------------------------------------
-- Grupos de almacenamiento
-- ---------------------------------------------------------------------
CREATE TABLE wms.storage_group (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  code        text NOT NULL,
  name        text NOT NULL,
  -- categoría solo para ordenar y filtrar en pantalla
  category    text NOT NULL DEFAULT 'other'
              CHECK (category IN ('temperature','moisture','food_safety','allergen','chemical','hazard','odor',
                                  'value','fragile','size','pharma','status','other')),
  description text,
  -- zonas donde se prefiere acomodar este grupo (preferencia, no restricción)
  preferred_zone_codes text[] NOT NULL DEFAULT '{}',
  archived_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid,
  row_version integer NOT NULL DEFAULT 1,
  UNIQUE (org_id, code)
);

-- A quién pertenece un grupo: artículo, clase o familia.
--   include: el nivel tiene el grupo (y lo heredan los de abajo)
--   exclude: el nivel se quita un grupo que heredaría
CREATE TABLE wms.storage_group_member (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  group_id    uuid NOT NULL REFERENCES wms.storage_group(id),
  target_kind text NOT NULL CHECK (target_kind IN ('item','item_class','item_family')),
  target_id   uuid NOT NULL,
  mode        text NOT NULL DEFAULT 'include' CHECK (mode IN ('include','exclude')),
  archived_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  row_version integer NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX storage_group_member_active ON wms.storage_group_member (group_id, target_kind, target_id) WHERE archived_at IS NULL;
CREATE INDEX storage_group_member_target ON wms.storage_group_member (target_kind, target_id) WHERE archived_at IS NULL;

-- Matriz de compatibilidad entre dos grupos. El ámbito más específico gana:
-- zona > almacén > organización (warehouse_id y zone_id nulos).
--   none      -> permitido (sirve para anular una regla más general)
--   location  -> no en la misma ubicación (cada compartimento cuenta aparte)
--   adjacent  -> ni en la misma ubicación ni en contiguas (misma columna del
--                rack, vecinas del mismo nivel o compartimentos hermanos)
--   aisle     -> no en el mismo pasillo
--   zone      -> no en la misma zona
--   below     -> group_a nunca encima de group_b en la misma columna del rack
--                (ni en la misma ubicación). Es la única regla con dirección.
CREATE TABLE wms.storage_group_rule (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  group_a      uuid NOT NULL REFERENCES wms.storage_group(id),
  group_b      uuid NOT NULL REFERENCES wms.storage_group(id),
  separation   text NOT NULL CHECK (separation IN ('none','location','adjacent','aisle','zone','below')),
  warehouse_id uuid REFERENCES wms.warehouse(id),
  zone_id      uuid REFERENCES wms.zone(id),
  note         text,
  archived_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  updated_by   uuid,
  row_version  integer NOT NULL DEFAULT 1,
  CHECK (group_a <> group_b),
  CHECK (zone_id IS NULL OR warehouse_id IS NOT NULL)
);
-- Una sola regla activa por par (sin importar el orden) y por ámbito.
CREATE UNIQUE INDEX storage_group_rule_pair ON wms.storage_group_rule (
  org_id, least(group_a, group_b), greatest(group_a, group_b),
  coalesce(warehouse_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(zone_id, '00000000-0000-0000-0000-000000000000'::uuid)
) WHERE archived_at IS NULL;

-- Qué grupos acepta o rechaza una zona o una ubicación (o compartimento).
--   only -> lista blanca: solo entran artículos con alguno de estos grupos
--   deny -> lista negra: no entra un artículo que tenga este grupo
CREATE TABLE wms.storage_group_restriction (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id uuid NOT NULL REFERENCES wms.warehouse(id),
  target_kind  text NOT NULL CHECK (target_kind IN ('zone','location')),
  target_id    uuid NOT NULL,
  group_id     uuid NOT NULL REFERENCES wms.storage_group(id),
  mode         text NOT NULL CHECK (mode IN ('only','deny')),
  archived_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  row_version  integer NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX storage_group_restriction_active ON wms.storage_group_restriction (target_kind, target_id, group_id) WHERE archived_at IS NULL;

-- Grupos efectivos de un artículo: se recorre de lo general a lo específico
-- (departamento > familia > subfamilia > clase raíz > clase > artículo) y el
-- nivel más específico decide si cada grupo está o no.
CREATE OR REPLACE FUNCTION wms.item_storage_groups(p_item uuid) RETURNS uuid[]
LANGUAGE sql STABLE AS $$
  WITH RECURSIVE fam AS (
    SELECT f.id, f.parent_id, 0 AS depth FROM wms.item i JOIN wms.item_family f ON f.id = i.item_family_id WHERE i.id = p_item
    UNION ALL
    SELECT p.id, p.parent_id, fam.depth + 1 FROM wms.item_family p JOIN fam ON p.id = fam.parent_id WHERE fam.depth < 20
  ), cls AS (
    SELECT c.id, c.parent_id, 0 AS depth FROM wms.item i JOIN wms.item_class c ON c.id = i.item_class_id WHERE i.id = p_item
    UNION ALL
    SELECT p.id, p.parent_id, cls.depth + 1 FROM wms.item_class p JOIN cls ON p.id = cls.parent_id WHERE cls.depth < 20
  ), lvl AS (
    -- prioridad: mayor = más específico
    SELECT 'item_family'::text AS kind, id, 100 - depth AS prio FROM fam
    UNION ALL SELECT 'item_class', id, 200 - depth FROM cls
    UNION ALL SELECT 'item', p_item, 300
  ), pick AS (
    SELECT DISTINCT ON (m.group_id) m.group_id, m.mode
    FROM wms.storage_group_member m
    JOIN lvl ON lvl.kind = m.target_kind AND lvl.id = m.target_id
    JOIN wms.storage_group g ON g.id = m.group_id AND g.archived_at IS NULL
    WHERE m.archived_at IS NULL
    ORDER BY m.group_id, lvl.prio DESC
  )
  SELECT coalesce(array_agg(group_id ORDER BY group_id) FILTER (WHERE mode = 'include'), '{}'::uuid[]) FROM pick
$$;

-- ---------------------------------------------------------------------
-- Medidas físicas: nave, pasillos y racks
-- ---------------------------------------------------------------------
ALTER TABLE wms.warehouse
  ADD COLUMN length_m          numeric CHECK (length_m > 0),
  ADD COLUMN width_m           numeric CHECK (width_m > 0),
  ADD COLUMN clear_height_m    numeric CHECK (clear_height_m > 0),   -- altura libre bajo la estructura
  ADD COLUMN usable_area_m2    numeric CHECK (usable_area_m2 > 0),   -- superficie útil para almacenar
  ADD COLUMN floor_load_kg_m2  numeric CHECK (floor_load_kg_m2 > 0); -- resistencia del piso

CREATE TABLE wms.aisle (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id uuid NOT NULL REFERENCES wms.warehouse(id),
  zone_id      uuid REFERENCES wms.zone(id),
  code         text NOT NULL,                 -- el mismo que location.aisle
  width_m      numeric CHECK (width_m > 0),   -- ancho libre entre cargas
  length_m     numeric CHECK (length_m > 0),
  -- equipo más grande que debe circular por el pasillo
  equipment    text NOT NULL DEFAULT 'manual'
               CHECK (equipment IN ('manual','pallet_jack','walkie_stacker','counterbalance','reach_truck',
                                    'order_picker','vna_turret','other')),
  one_way      boolean NOT NULL DEFAULT false,
  note         text,
  archived_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  updated_by   uuid,
  row_version  integer NOT NULL DEFAULT 1,
  UNIQUE (warehouse_id, code)
);

CREATE TABLE wms.rack (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id             uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id       uuid NOT NULL REFERENCES wms.warehouse(id),
  zone_id            uuid NOT NULL REFERENCES wms.zone(id),
  aisle_code         text NOT NULL,            -- pasillo (location.aisle)
  code               text NOT NULL,            -- bahía o módulo (location.bay)
  rack_type          text NOT NULL DEFAULT 'selective'
                     CHECK (rack_type IN ('selective','double_deep','drive_in','push_back','pallet_flow','carton_flow',
                                          'cantilever','shelving','mezzanine','mobile','floor_block')),
  height_cm          numeric NOT NULL CHECK (height_cm > 0),   -- alto del marco
  width_cm           numeric NOT NULL CHECK (width_cm > 0),    -- largo del larguero (frente de la bahía)
  depth_cm           numeric NOT NULL CHECK (depth_cm > 0),    -- fondo del marco
  levels             integer NOT NULL CHECK (levels BETWEEN 1 AND 30),
  positions_per_level integer NOT NULL DEFAULT 1 CHECK (positions_per_level BETWEEN 1 AND 50),
  level_load_kg      numeric CHECK (level_load_kg > 0),        -- carga por par de largueros (nivel)
  bay_load_kg        numeric CHECK (bay_load_kg > 0),          -- carga total de la bahía (marcos)
  -- alturas de cada nivel desde el piso (cm), si no son uniformes
  level_heights_cm   numeric[],
  archived_at        timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  created_by         uuid,
  updated_at         timestamptz NOT NULL DEFAULT now(),
  updated_by         uuid,
  row_version        integer NOT NULL DEFAULT 1,
  UNIQUE (warehouse_id, aisle_code, code)
);

-- Ubicación: compartimentos, rack y altura desde el piso.
ALTER TABLE wms.location
  ADD COLUMN parent_location_id uuid REFERENCES wms.location(id),
  ADD COLUMN rack_id            uuid REFERENCES wms.rack(id),
  ADD COLUMN floor_height_cm    numeric CHECK (floor_height_cm >= 0),
  ADD CONSTRAINT location_not_own_parent CHECK (parent_location_id IS NULL OR parent_location_id <> id);
CREATE INDEX location_parent ON wms.location (parent_location_id) WHERE parent_location_id IS NOT NULL;
CREATE INDEX location_rack ON wms.location (rack_id) WHERE rack_id IS NOT NULL;

-- ---------------------------------------------------------------------
-- Rotación por cliente y surtidos fuera de rotación
-- ---------------------------------------------------------------------
ALTER TABLE wms.customer_outbound_policy
  ADD COLUMN min_shelf_life_days integer CHECK (min_shelf_life_days >= 0),
  -- porcentaje de la vida total que debe quedar (por ejemplo 75 = recibir con 3/4 de vida)
  ADD COLUMN min_shelf_life_pct  numeric CHECK (min_shelf_life_pct BETWEEN 0 AND 100),
  ADD COLUMN allocation_strategy text CHECK (allocation_strategy IN ('FIFO','FEFO','LIFO','FMFO','LOT'));

-- Cada vez que se surte o asigna un lote fuera de la rotación configurada.
-- Es bitácora: no se edita ni se borra.
CREATE TABLE wms.rotation_override (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id   uuid NOT NULL REFERENCES wms.warehouse(id),
  item_id        uuid NOT NULL REFERENCES wms.item(id),
  order_line_id  uuid REFERENCES wms.order_line(id),
  task_id        uuid,
  lot_id         uuid REFERENCES wms.lot(id),         -- lote que se tomó
  expected_lot_id uuid REFERENCES wms.lot(id),        -- el que tocaba por rotación
  strategy       text NOT NULL,
  reason         text NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  created_by     uuid
);
CREATE INDEX rotation_override_wh ON wms.rotation_override (warehouse_id, created_at DESC);
CREATE TRIGGER immutable BEFORE UPDATE ON wms.rotation_override FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();

-- ---------------------------------------------------------------------
-- Protección: nada se borra, versiones y aislamiento por organización
-- ---------------------------------------------------------------------
SELECT wms.protect_table('wms.item_family'::regclass);
SELECT wms.protect_table('wms.storage_group'::regclass);
SELECT wms.protect_table('wms.storage_group_member'::regclass);
SELECT wms.protect_table('wms.storage_group_rule'::regclass);
SELECT wms.protect_table('wms.storage_group_restriction'::regclass);
SELECT wms.protect_table('wms.aisle'::regclass);
SELECT wms.protect_table('wms.rack'::regclass);
SELECT wms.protect_table('wms.rotation_override'::regclass);
SELECT wms.track_versions('wms.item_family'::regclass);
SELECT wms.track_versions('wms.storage_group'::regclass);
SELECT wms.track_versions('wms.storage_group_member'::regclass);
SELECT wms.track_versions('wms.storage_group_rule'::regclass);
SELECT wms.track_versions('wms.storage_group_restriction'::regclass);
SELECT wms.track_versions('wms.aisle'::regclass);
SELECT wms.track_versions('wms.rack'::regclass);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['item_family','storage_group','storage_group_member','storage_group_rule',
                           'storage_group_restriction','aisle','rack','rotation_override']
  LOOP
    EXECUTE format('ALTER TABLE wms.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY org_isolation ON wms.%I
      USING (wms.current_org() IS NULL OR org_id = wms.current_org())
      WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org())$p$, t);
  END LOOP;
END $$;
