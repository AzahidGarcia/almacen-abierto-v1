-- =====================================================================
-- 030_locations_items.sql
-- Configuración de ubicaciones e ítems al nivel de un almacén real:
--   * jerarquía física de la ubicación (pasillo, rack/bahía, nivel, posición)
--     y secuencias de recorrido para acomodo y surtido;
--   * tipo físico, dimensiones y capacidades (unidades, peso, volumen y por
--     unidad de medida, por ejemplo "máximo 2 tarimas");
--   * restricciones de mezcla (artículos, lotes, caducidades, dueños);
--   * compatibilidad producto-ubicación (temperatura, peligrosos, controlados);
--   * slots fijos (ubicación dedicada a un artículo con mínimo y máximo);
--   * bloqueos de ubicación por entrada, salida, ambos o congelada, con motivo;
--   * maestro de artículo: jerarquía de empaque con medidas por nivel,
--     clase de temperatura, clase de riesgo, controlado y peso variable;
--   * peso real capturado en el movimiento (peso variable / catch weight).
-- Las reglas se aplican en src/core/location-rules.ts, que llama applyMovement.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Ubicación: jerarquía, tipo físico, medidas y restricciones
-- ---------------------------------------------------------------------
ALTER TABLE wms.location
  -- Partes del código (almacén > zona > pasillo > rack/bahía > nivel > posición).
  ADD COLUMN aisle            text,
  ADD COLUMN bay              text,
  ADD COLUMN level            text,
  ADD COLUMN position         text,
  -- Orden de recorrido al acomodar (el de surtir ya existe: pick_sequence).
  ADD COLUMN putaway_sequence integer NOT NULL DEFAULT 0,
  -- Tipo físico de la ubicación.
  ADD COLUMN kind             text NOT NULL DEFAULT 'shelf'
             CHECK (kind IN ('pallet_single','pallet_double','case','shelf','floor','flow_rack',
                             'staging','dock','quarantine','returns','virtual')),
  -- Medidas interiores útiles, en centímetros.
  ADD COLUMN height_cm        numeric CHECK (height_cm > 0),
  ADD COLUMN width_cm         numeric CHECK (width_cm > 0),
  ADD COLUMN depth_cm         numeric CHECK (depth_cm > 0),
  -- Volumen máximo en m³; si es nulo y hay medidas, se calcula alto x ancho x fondo.
  ADD COLUMN max_volume_m3    numeric CHECK (max_volume_m3 > 0),
  -- Capacidad por unidad de medida: por ejemplo capacity_uom = 'TAR', capacity_uom_qty = 2.
  ADD COLUMN capacity_uom     text,
  ADD COLUMN capacity_uom_qty numeric CHECK (capacity_uom_qty > 0),
  -- Compatibilidad con el producto.
  ADD COLUMN temperature_class text NOT NULL DEFAULT 'ambient'
             CHECK (temperature_class IN ('ambient','refrigerated','frozen')),
  ADD COLUMN controlled       boolean NOT NULL DEFAULT false,   -- jaula o bóveda de controlados
  ADD COLUMN hazmat_approved  boolean NOT NULL DEFAULT false,   -- apta para materiales peligrosos
  -- Mezclas adicionales a las de artículos y lotes.
  ADD COLUMN allow_mixed_owners boolean NOT NULL DEFAULT true,
  ADD COLUMN allow_mixed_expiry boolean NOT NULL DEFAULT true,
  ADD CONSTRAINT location_capacity_uom_pair CHECK ((capacity_uom IS NULL) = (capacity_uom_qty IS NULL));

CREATE INDEX location_hierarchy ON wms.location (warehouse_id, zone_id, aisle, bay, level, position);

-- ---------------------------------------------------------------------
-- Bloqueos de ubicación. Un bloqueo activo es una fila sin released_at.
-- Puede haber varios a la vez (por ejemplo "conteo" y "mantenimiento").
--   inbound  -> no acepta entradas
--   outbound -> no deja salir
--   both     -> ni entra ni sale (los ajustes de conteo y las correcciones sí pasan)
--   frozen   -> congelada: no acepta movimientos (solo los ajustes del conteo)
-- ---------------------------------------------------------------------
CREATE TABLE wms.location_lock (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id uuid NOT NULL REFERENCES wms.warehouse(id),
  location_id  uuid NOT NULL REFERENCES wms.location(id),
  direction    text NOT NULL CHECK (direction IN ('inbound','outbound','both','frozen')),
  reason_code  text NOT NULL CHECK (reason_code IN ('damaged','count','maintenance','quality','security','other')),
  note         text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  released_at  timestamptz,
  released_by  uuid,
  release_note text,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  row_version  integer NOT NULL DEFAULT 1
);
CREATE INDEX location_lock_active ON wms.location_lock (location_id) WHERE released_at IS NULL;

-- ---------------------------------------------------------------------
-- Slot fijo: ubicación dedicada a un artículo, con mínimo y máximo.
-- Si exclusive = true, la ubicación no acepta otros artículos.
-- ---------------------------------------------------------------------
CREATE TABLE wms.location_slot (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id uuid NOT NULL REFERENCES wms.warehouse(id),
  location_id  uuid NOT NULL REFERENCES wms.location(id),
  item_id      uuid NOT NULL REFERENCES wms.item(id),
  min_qty      numeric CHECK (min_qty >= 0),
  max_qty      numeric CHECK (max_qty > 0),
  exclusive    boolean NOT NULL DEFAULT true,
  archived_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  updated_by   uuid,
  row_version  integer NOT NULL DEFAULT 1,
  CHECK (min_qty IS NULL OR max_qty IS NULL OR max_qty > min_qty)
);
CREATE UNIQUE INDEX location_slot_active ON wms.location_slot (location_id, item_id) WHERE archived_at IS NULL;
CREATE INDEX location_slot_item ON wms.location_slot (item_id) WHERE archived_at IS NULL;

-- ---------------------------------------------------------------------
-- Tabla de segregación de materiales peligrosos: pares de clases de riesgo
-- que no pueden estar juntos en la misma ubicación o en la misma zona.
-- La matriz la define quien opera el almacén con base en las hojas de
-- seguridad y la norma que le aplique; el sistema no trae una por defecto.
-- ---------------------------------------------------------------------
CREATE TABLE wms.hazard_incompatibility (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  class_a     text NOT NULL,
  class_b     text NOT NULL,
  -- 'location': no en la misma ubicación; 'zone': ni siquiera en la misma zona.
  separation  text NOT NULL DEFAULT 'location' CHECK (separation IN ('location','zone')),
  note        text,
  archived_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  row_version integer NOT NULL DEFAULT 1,
  -- el par se guarda ordenado (a <= b) para no duplicarlo al revés
  CHECK (class_a <= class_b)
);
CREATE UNIQUE INDEX hazard_incompatibility_pair ON wms.hazard_incompatibility (org_id, class_a, class_b) WHERE archived_at IS NULL;

-- ---------------------------------------------------------------------
-- Artículo: compatibilidad, peso variable y medidas de la unidad base
-- ---------------------------------------------------------------------
ALTER TABLE wms.item
  ADD COLUMN temperature_class text NOT NULL DEFAULT 'ambient'
             CHECK (temperature_class IN ('ambient','refrigerated','frozen')),
  ADD COLUMN hazard_class     text,                               -- por ejemplo '3' o '5.1'; nulo = no peligroso
  ADD COLUMN controlled       boolean NOT NULL DEFAULT false,     -- medicamento controlado u otro de alto valor
  -- Peso variable: se maneja en piezas pero cada pieza pesa distinto.
  -- weight_kg es entonces el peso nominal por unidad base.
  ADD COLUMN catch_weight     boolean NOT NULL DEFAULT false,
  ADD COLUMN length_cm        numeric CHECK (length_cm > 0),
  ADD COLUMN width_cm         numeric CHECK (width_cm > 0),
  ADD COLUMN height_cm        numeric CHECK (height_cm > 0),
  ADD CONSTRAINT item_catch_weight_needs_nominal CHECK (NOT catch_weight OR weight_kg IS NOT NULL);

-- ---------------------------------------------------------------------
-- Jerarquía de empaque: nivel, medidas y peso por unidad alterna
-- ---------------------------------------------------------------------
ALTER TABLE wms.item_uom
  ADD COLUMN level      text CHECK (level IN ('piece','inner','case','pallet','other')),
  ADD COLUMN length_cm  numeric CHECK (length_cm > 0),
  ADD COLUMN width_cm   numeric CHECK (width_cm > 0),
  ADD COLUMN height_cm  numeric CHECK (height_cm > 0),
  ADD COLUMN weight_kg  numeric CHECK (weight_kg > 0),
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

-- ---------------------------------------------------------------------
-- Peso real capturado en el movimiento (peso variable)
-- ---------------------------------------------------------------------
ALTER TABLE wms.inventory_movement
  ADD COLUMN actual_weight_kg numeric CHECK (actual_weight_kg > 0);

-- ---------------------------------------------------------------------
-- Protección: nada se borra, versiones y aislamiento por organización
-- ---------------------------------------------------------------------
SELECT wms.protect_table('wms.location_lock'::regclass);
SELECT wms.protect_table('wms.location_slot'::regclass);
SELECT wms.protect_table('wms.hazard_incompatibility'::regclass);
SELECT wms.track_versions('wms.location_lock'::regclass);
SELECT wms.track_versions('wms.location_slot'::regclass);
SELECT wms.track_versions('wms.hazard_incompatibility'::regclass);

ALTER TABLE wms.location_lock ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.location_lock
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());
ALTER TABLE wms.location_slot ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.location_slot
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());
ALTER TABLE wms.hazard_incompatibility ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.hazard_incompatibility
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());
