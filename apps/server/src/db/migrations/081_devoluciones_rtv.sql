-- =====================================================================
-- 081_devoluciones_rtv.sql: devoluciones de cliente (RMA), recepción e
-- inspección por pieza, destrucción con evidencia y devolución a proveedor.
--
-- Flujo:
--   rma ──< rma_line                  lo que el cliente está autorizado a devolver
--   return_receipt ──< return_receipt_line   lo que de verdad llegó (pendiente de inspeccionar)
--   return_inspection                 decisión por pieza (inmutable)
--   disposal                          destrucción con evidencia (inmutable)
--   rtv_order ──< rtv_line ──< rtv_pick      devolución a proveedor
-- =====================================================================

CREATE TABLE wms.rma (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id  uuid NOT NULL REFERENCES wms.warehouse(id),
  owner_id      uuid NOT NULL REFERENCES wms.owner(id),
  rma_number    text NOT NULL,
  order_id      uuid REFERENCES wms.outbound_order(id),   -- pedido original (null solo en devolución sin pedido)
  customer_id   uuid REFERENCES wms.partner(id),
  -- authorized: la autorizó alguien antes; blind: llegó sin RMA y el ajuste lo permite
  kind          text NOT NULL DEFAULT 'authorized' CHECK (kind IN ('authorized','blind')),
  status        text NOT NULL DEFAULT 'open' CHECK (status IN ('open','receiving','closed','cancelled')),
  reason        text NOT NULL,
  valid_until   date,                                     -- después de esta fecha ya no se recibe
  closed_at     timestamptz,
  close_reason  text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  updated_by    uuid,
  row_version   integer NOT NULL DEFAULT 1,
  UNIQUE (org_id, owner_id, rma_number)
);

CREATE TABLE wms.rma_line (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         uuid NOT NULL REFERENCES wms.organization(id),
  rma_id         uuid NOT NULL REFERENCES wms.rma(id),
  line_no        integer NOT NULL,
  item_id        uuid NOT NULL REFERENCES wms.item(id),
  order_line_id  uuid REFERENCES wms.order_line(id),
  authorized_qty numeric NOT NULL CHECK (authorized_qty >= 0),
  received_qty   numeric NOT NULL DEFAULT 0 CHECK (received_qty >= 0),
  reason_code    text,
  serial         text,          -- si se autorizó una serie concreta
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  row_version    integer NOT NULL DEFAULT 1,
  UNIQUE (rma_id, line_no)
);

CREATE TABLE wms.return_receipt (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id  uuid NOT NULL REFERENCES wms.warehouse(id),
  rma_id        uuid NOT NULL REFERENCES wms.rma(id),
  location_id   uuid NOT NULL REFERENCES wms.location(id),  -- mesa o andén de devoluciones
  status        text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  opened_by     uuid,
  closed_at     timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  row_version   integer NOT NULL DEFAULT 1
);

-- Lo que llegó físicamente. inspected_qty avanza con cada inspección.
CREATE TABLE wms.return_receipt_line (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES wms.organization(id),
  return_receipt_id uuid NOT NULL REFERENCES wms.return_receipt(id),
  rma_id            uuid NOT NULL REFERENCES wms.rma(id),
  rma_line_id       uuid NOT NULL REFERENCES wms.rma_line(id),
  item_id           uuid NOT NULL REFERENCES wms.item(id),
  lot_id            uuid REFERENCES wms.lot(id),
  serial            text,
  location_id       uuid NOT NULL REFERENCES wms.location(id),
  stock_status      text NOT NULL,                  -- estado con el que quedó al recibir
  condition         text NOT NULL DEFAULT 'good' CHECK (condition IN ('good','opened','damaged')),
  flags             text[] NOT NULL DEFAULT '{}',   -- expired, unknown_serial, late...
  qty               numeric NOT NULL CHECK (qty > 0),
  inspected_qty     numeric NOT NULL DEFAULT 0 CHECK (inspected_qty >= 0),
  movement_id       bigint REFERENCES wms.inventory_movement(id),
  created_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid,
  updated_at        timestamptz NOT NULL DEFAULT now(),
  row_version       integer NOT NULL DEFAULT 1,
  CONSTRAINT inspected_not_above_qty CHECK (inspected_qty <= qty)
);
CREATE INDEX return_receipt_line_pending ON wms.return_receipt_line (rma_id) WHERE inspected_qty < qty;

-- Decisión de inspección. Inmutable: si alguien se equivoca, se corrige
-- con un movimiento nuevo (movement.correct), no editando esta fila.
CREATE TABLE wms.return_inspection (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL REFERENCES wms.organization(id),
  receipt_line_id uuid NOT NULL REFERENCES wms.return_receipt_line(id),
  qty             numeric NOT NULL CHECK (qty > 0),
  disposition     text NOT NULL CHECK (disposition IN ('restock','recondition','rtv','destroy','quarantine')),
  reason          text,
  to_location_id  uuid REFERENCES wms.location(id),
  movement_id     bigint REFERENCES wms.inventory_movement(id),
  vas_task_id     uuid,          -- tarea de reacondicionado (ver 082)
  disposal_id     uuid,          -- destrucción
  approval_id     uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid
);

-- Destrucción de inventario: siempre con evidencia y aprobación de otra persona.
CREATE TABLE wms.disposal (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id   uuid NOT NULL REFERENCES wms.warehouse(id),
  item_id        uuid NOT NULL REFERENCES wms.item(id),
  owner_id       uuid NOT NULL REFERENCES wms.owner(id),
  lot_id         uuid REFERENCES wms.lot(id),
  serial         text,
  location_id    uuid NOT NULL REFERENCES wms.location(id),
  stock_status   text NOT NULL,
  qty            numeric NOT NULL CHECK (qty > 0),
  method         text NOT NULL,       -- triturado, incineración, reciclaje...
  witness        text NOT NULL,       -- quién presenció
  evidence_ref   text NOT NULL,       -- folio de acta, foto o certificado del destructor
  reason         text NOT NULL,
  reference_kind text,
  reference_id   uuid,
  movement_id    bigint REFERENCES wms.inventory_movement(id),
  approval_id    uuid,
  created_at     timestamptz NOT NULL DEFAULT now(),
  created_by     uuid
);

CREATE TABLE wms.rtv_order (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id    uuid NOT NULL REFERENCES wms.warehouse(id),
  owner_id        uuid NOT NULL REFERENCES wms.owner(id),
  rtv_number      text NOT NULL,
  supplier_id     uuid NOT NULL REFERENCES wms.partner(id),
  vendor_auth     text,               -- número de autorización que dio el proveedor
  reason          text NOT NULL,
  status          text NOT NULL DEFAULT 'open' CHECK (status IN ('open','picking','picked','shipped','cancelled')),
  carrier_id      uuid REFERENCES wms.partner(id),
  tracking_number text,
  shipped_at      timestamptz,
  cancel_reason   text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid,
  updated_at      timestamptz NOT NULL DEFAULT now(),
  updated_by      uuid,
  row_version     integer NOT NULL DEFAULT 1,
  UNIQUE (org_id, rtv_number)
);

CREATE TABLE wms.rtv_line (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  rtv_id       uuid NOT NULL REFERENCES wms.rtv_order(id),
  line_no      integer NOT NULL,
  item_id      uuid NOT NULL REFERENCES wms.item(id),
  lot_id       uuid REFERENCES wms.lot(id),
  serial       text,
  qty          numeric NOT NULL CHECK (qty > 0),
  picked_qty   numeric NOT NULL DEFAULT 0 CHECK (picked_qty >= 0),
  shipped_qty  numeric NOT NULL DEFAULT 0 CHECK (shipped_qty >= 0),
  -- de qué estados se puede tomar (por defecto todo lo que no está disponible)
  from_statuses text[] NOT NULL DEFAULT ARRAY['quarantine','damaged','hold'],
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  row_version  integer NOT NULL DEFAULT 1,
  CONSTRAINT rtv_picked_not_above_qty CHECK (picked_qty <= qty),
  UNIQUE (rtv_id, line_no)
);

-- Cada surtido de RTV: de dónde salió y a qué mesa de embarque fue.
CREATE TABLE wms.rtv_pick (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         uuid NOT NULL REFERENCES wms.organization(id),
  rtv_line_id    uuid NOT NULL REFERENCES wms.rtv_line(id),
  item_id        uuid NOT NULL REFERENCES wms.item(id),
  lot_id         uuid REFERENCES wms.lot(id),
  serial         text,
  from_location_id uuid NOT NULL REFERENCES wms.location(id),
  to_location_id uuid NOT NULL REFERENCES wms.location(id),
  stock_status   text NOT NULL,
  qty            numeric NOT NULL CHECK (qty > 0),
  movement_id    bigint REFERENCES wms.inventory_movement(id),
  status         text NOT NULL DEFAULT 'staged' CHECK (status IN ('staged','shipped','returned')),
  created_at     timestamptz NOT NULL DEFAULT now(),
  created_by     uuid,
  updated_at     timestamptz NOT NULL DEFAULT now(),
  row_version    integer NOT NULL DEFAULT 1
);

CREATE SEQUENCE wms.rma_number_seq;
CREATE SEQUENCE wms.rtv_number_seq;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['rma','rma_line','return_receipt','return_receipt_line','return_inspection','disposal','rtv_order','rtv_line','rtv_pick'] LOOP
    PERFORM wms.protect_table(('wms.' || t)::regclass);
    EXECUTE format('ALTER TABLE wms.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY org_isolation ON wms.%I
      USING (wms.current_org() IS NULL OR org_id = wms.current_org())
      WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org())$p$, t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['rma','rma_line','return_receipt','return_receipt_line','rtv_order','rtv_line','rtv_pick'] LOOP
    PERFORM wms.track_versions(('wms.' || t)::regclass);
  END LOOP;
END $$;
CREATE TRIGGER immutable BEFORE UPDATE ON wms.return_inspection FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();
CREATE TRIGGER immutable BEFORE UPDATE ON wms.disposal FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();
