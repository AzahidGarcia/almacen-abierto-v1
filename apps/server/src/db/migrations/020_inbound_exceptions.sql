-- =====================================================================
-- 020_inbound_exceptions.sql: entradas al nivel de un almacén real.
--
--  * Documentos esperados de tres tipos en la misma tabla wms.asn:
--    aviso de llegada (ASN), orden de compra sin ASN y traspaso entre
--    almacenes (el traspaso lo crea el bloque de traspasos con
--    asn.expect_transfer; aquí solo se recibe).
--  * Registro de discrepancias de recepción (faltantes, sobrantes,
--    rechazos en andén, artículos desconocidos, dañados, llegadas tarde...)
--    que además funciona como cola de investigación.
--  * Inspecciones de calidad (retención, muestreo, dictamen).
-- Nada se borra: las discrepancias se resuelven y las líneas se anulan.
-- =====================================================================

ALTER TABLE wms.asn
  ADD COLUMN doc_kind text NOT NULL DEFAULT 'asn' CHECK (doc_kind IN ('asn','purchase_order','transfer')),
  ADD COLUMN source_warehouse_id uuid REFERENCES wms.warehouse(id),  -- solo traspasos
  ADD COLUMN closed_short boolean NOT NULL DEFAULT false,             -- se cerró sabiendo que faltó mercancía
  ADD COLUMN close_reason text;

ALTER TABLE wms.asn_line
  ADD COLUMN lpn_code text,                                           -- tarima/caja que anuncia el proveedor (SSCC)
  ADD COLUMN damaged_qty numeric NOT NULL DEFAULT 0 CHECK (damaged_qty >= 0),
  ADD COLUMN refused_qty numeric NOT NULL DEFAULT 0 CHECK (refused_qty >= 0);

ALTER TABLE wms.receipt
  ADD COLUMN appointment_id uuid REFERENCES wms.dock_appointment(id),
  -- cómo llegó contra su cita: a tiempo, tarde, antes, sin cita (null = no aplica)
  ADD COLUMN arrival text CHECK (arrival IN ('on_time','late','early','unscheduled'));

ALTER TABLE wms.receipt_line
  ADD COLUMN uom text,
  ADD COLUMN reason_code text,                -- motivo de daño u otra condición
  ADD COLUMN note text,
  ADD COLUMN keyed boolean NOT NULL DEFAULT false,  -- se tecleó porque el código no leía
  ADD COLUMN replaces_line_id uuid REFERENCES wms.receipt_line(id),
  ADD COLUMN void_reason text,
  ADD COLUMN voided_at timestamptz,
  ADD COLUMN voided_by uuid,
  ADD COLUMN inspection_id uuid;

-- ---------------------------------------------------------------------
-- Discrepancias e investigaciones de recepción
-- ---------------------------------------------------------------------
CREATE TABLE wms.receipt_discrepancy (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id    uuid NOT NULL REFERENCES wms.warehouse(id),
  receipt_id      uuid REFERENCES wms.receipt(id),
  asn_id          uuid REFERENCES wms.asn(id),
  asn_line_id     uuid REFERENCES wms.asn_line(id),
  receipt_line_id uuid REFERENCES wms.receipt_line(id),
  item_id         uuid REFERENCES wms.item(id),
  kind            text NOT NULL CHECK (kind IN (
                    'short','over','not_on_asn','unknown_item','damaged','refused','keyed_entry',
                    'late_arrival','early_arrival','no_appointment','short_shelf_life','temperature',
                    'correction','putaway_overflow','putaway_override','lot_mismatch')),
  qty             numeric,
  expected_qty    numeric,
  received_qty    numeric,
  scanned_code    text,      -- lo que se leyó cuando el artículo no existe
  description     text,
  reason_code     text,
  detail          jsonb NOT NULL DEFAULT '{}',
  -- open = alguien debe revisarla; resolved = ya se atendió
  status          text NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved')),
  assigned_to     uuid,
  resolution      text,
  resolved_by     uuid,
  resolved_at     timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid,
  updated_at      timestamptz NOT NULL DEFAULT now(),
  row_version     integer NOT NULL DEFAULT 1
);
CREATE INDEX receipt_discrepancy_open ON wms.receipt_discrepancy (warehouse_id, status, kind);
CREATE INDEX receipt_discrepancy_asn ON wms.receipt_discrepancy (asn_id);

-- ---------------------------------------------------------------------
-- Inspecciones de calidad (lo recibido queda en cuarentena hasta el dictamen)
-- ---------------------------------------------------------------------
CREATE SEQUENCE wms.inspection_number_seq;

CREATE TABLE wms.inbound_inspection (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id      uuid NOT NULL REFERENCES wms.warehouse(id),
  inspection_number text NOT NULL,
  receipt_id        uuid NOT NULL REFERENCES wms.receipt(id),
  receipt_line_id   uuid NOT NULL REFERENCES wms.receipt_line(id),
  item_id           uuid NOT NULL REFERENCES wms.item(id),
  owner_id          uuid NOT NULL REFERENCES wms.owner(id),
  lot_id            uuid REFERENCES wms.lot(id),
  serial            text,
  lpn_id            uuid REFERENCES wms.lpn(id),
  supplier_id       uuid REFERENCES wms.partner(id),
  -- dónde está físicamente lo retenido (andén, cuarentena...)
  location_id       uuid NOT NULL REFERENCES wms.location(id),
  qty               numeric NOT NULL CHECK (qty > 0),
  sample_qty        numeric NOT NULL CHECK (sample_qty >= 0),
  -- por qué se retuvo: política de calidad, temperatura, vida útil corta, manual
  hold_reason       text NOT NULL DEFAULT 'policy',
  status            text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','partial','cancelled')),
  accepted_qty      numeric,
  rejected_qty      numeric,
  disposition       text CHECK (disposition IN ('damaged','return_to_vendor')),
  returned_qty      numeric NOT NULL DEFAULT 0,
  note              text,
  decided_by        uuid,
  decided_at        timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid,
  updated_at        timestamptz NOT NULL DEFAULT now(),
  row_version       integer NOT NULL DEFAULT 1,
  UNIQUE (org_id, inspection_number)
);
CREATE INDEX inbound_inspection_pending ON wms.inbound_inspection (warehouse_id, status);

SELECT wms.protect_table('wms.receipt_discrepancy'::regclass);
SELECT wms.protect_table('wms.inbound_inspection'::regclass);
SELECT wms.track_versions('wms.receipt_discrepancy'::regclass);
SELECT wms.track_versions('wms.inbound_inspection'::regclass);

ALTER TABLE wms.receipt_discrepancy ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.receipt_discrepancy
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());
ALTER TABLE wms.inbound_inspection ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.inbound_inspection
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());
