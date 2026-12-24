-- =====================================================================
-- 002_inbound.sql: avisos de llegada (ASN), recepciones y su detalle.
-- =====================================================================

CREATE TABLE wms.asn (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id  uuid NOT NULL REFERENCES wms.warehouse(id),
  owner_id      uuid NOT NULL REFERENCES wms.owner(id),
  supplier_id   uuid REFERENCES wms.partner(id),
  asn_number    text NOT NULL,
  status        text NOT NULL DEFAULT 'open' CHECK (status IN ('open','receiving','closed','cancelled')),
  expected_at   timestamptz,
  reference     text,
  source_message_id uuid,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  updated_by    uuid,
  row_version   integer NOT NULL DEFAULT 1,
  UNIQUE (org_id, owner_id, asn_number)
);

CREATE TABLE wms.asn_line (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  asn_id        uuid NOT NULL REFERENCES wms.asn(id),
  line_no       integer NOT NULL,
  item_id       uuid NOT NULL REFERENCES wms.item(id),
  expected_qty  numeric NOT NULL CHECK (expected_qty > 0),
  received_qty  numeric NOT NULL DEFAULT 0 CHECK (received_qty >= 0),
  lot_code      text,
  expiry_date   date,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (asn_id, line_no)
);

CREATE TABLE wms.receipt (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id     uuid NOT NULL REFERENCES wms.warehouse(id),
  asn_id           uuid REFERENCES wms.asn(id),   -- null = recepción ciega
  owner_id         uuid NOT NULL REFERENCES wms.owner(id),
  receipt_number   text NOT NULL,
  dock_location_id uuid NOT NULL REFERENCES wms.location(id),
  status           text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed','void')),
  opened_by        uuid,
  closed_at        timestamptz,
  note             text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  row_version      integer NOT NULL DEFAULT 1,
  UNIQUE (org_id, receipt_number)
);

CREATE TABLE wms.receipt_line (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  receipt_id    uuid NOT NULL REFERENCES wms.receipt(id),
  asn_line_id   uuid REFERENCES wms.asn_line(id),
  item_id       uuid NOT NULL REFERENCES wms.item(id),
  lot_id        uuid REFERENCES wms.lot(id),
  serial        text,
  lpn_id        uuid REFERENCES wms.lpn(id),
  qty           numeric NOT NULL CHECK (qty > 0),
  stock_status  text NOT NULL,
  temperature_c numeric,
  movement_id   bigint REFERENCES wms.inventory_movement(id),
  putaway_task_id uuid REFERENCES wms.task(id),
  voided        boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid
);

CREATE SEQUENCE wms.receipt_number_seq;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['asn','asn_line','receipt','receipt_line'] LOOP
    PERFORM wms.protect_table(('wms.' || t)::regclass);
  END LOOP;
  PERFORM wms.track_versions('wms.asn'::regclass);
  PERFORM wms.track_versions('wms.receipt'::regclass);
END $$;
