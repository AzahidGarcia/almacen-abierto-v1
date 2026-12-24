-- =====================================================================
-- 004_outbound.sql: pedidos de salida, asignación, olas, surtido,
-- empaque, embarque, devoluciones e impresoras de etiquetas.
-- =====================================================================

CREATE TABLE wms.outbound_order (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id             uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id       uuid NOT NULL REFERENCES wms.warehouse(id),
  owner_id           uuid NOT NULL REFERENCES wms.owner(id),
  order_number       text NOT NULL,
  customer_id        uuid REFERENCES wms.partner(id),
  carrier_id         uuid REFERENCES wms.partner(id),
  ship_to            jsonb NOT NULL DEFAULT '{}',
  priority           integer NOT NULL DEFAULT 50,
  requested_ship_date date,
  status             text NOT NULL DEFAULT 'open' CHECK (status IN
                     ('open','allocated','partially_allocated','picking','picked','packed','shipped','cancelled')),
  wave_id            uuid,
  source_message_id  uuid,
  shipped_at         timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  created_by         uuid,
  updated_at         timestamptz NOT NULL DEFAULT now(),
  updated_by         uuid,
  row_version        integer NOT NULL DEFAULT 1,
  UNIQUE (org_id, owner_id, order_number)
);

CREATE TABLE wms.order_line (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         uuid NOT NULL REFERENCES wms.organization(id),
  order_id       uuid NOT NULL REFERENCES wms.outbound_order(id),
  line_no        integer NOT NULL,
  item_id        uuid NOT NULL REFERENCES wms.item(id),
  qty            numeric NOT NULL CHECK (qty > 0),
  lot_code       text,                 -- si el cliente pide un lote específico
  allocated_qty  numeric NOT NULL DEFAULT 0,
  picked_qty     numeric NOT NULL DEFAULT 0,
  packed_qty     numeric NOT NULL DEFAULT 0,
  shipped_qty    numeric NOT NULL DEFAULT 0,
  short_qty      numeric NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  row_version    integer NOT NULL DEFAULT 1,
  UNIQUE (order_id, line_no)
);

CREATE TABLE wms.wave (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id  uuid NOT NULL REFERENCES wms.warehouse(id),
  wave_number   text NOT NULL,
  pick_method   text NOT NULL CHECK (pick_method IN ('discrete','batch','zone')),
  staging_location_id uuid NOT NULL REFERENCES wms.location(id),
  status        text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','released','completed','cancelled')),
  criteria      jsonb NOT NULL DEFAULT '{}',
  released_at   timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  row_version   integer NOT NULL DEFAULT 1,
  UNIQUE (org_id, wave_number)
);
ALTER TABLE wms.outbound_order ADD CONSTRAINT outbound_order_wave FOREIGN KEY (wave_id) REFERENCES wms.wave(id);

-- Reserva concreta: de qué saldo sale cada línea del pedido.
CREATE TABLE wms.allocation (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         uuid NOT NULL REFERENCES wms.organization(id),
  order_line_id  uuid NOT NULL REFERENCES wms.order_line(id),
  balance_id     uuid NOT NULL REFERENCES wms.inventory_balance(id),
  location_id    uuid NOT NULL REFERENCES wms.location(id),
  lot_id         uuid REFERENCES wms.lot(id),
  qty            numeric NOT NULL CHECK (qty > 0),
  picked_qty     numeric NOT NULL DEFAULT 0,
  shipped_qty    numeric NOT NULL DEFAULT 0,
  staged_location_id uuid REFERENCES wms.location(id),
  pick_task_id   uuid REFERENCES wms.task(id),
  status         text NOT NULL DEFAULT 'open' CHECK (status IN ('open','picked','shipped','cancelled')),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  row_version    integer NOT NULL DEFAULT 1
);
CREATE INDEX allocation_line ON wms.allocation (order_line_id);
CREATE INDEX allocation_task ON wms.allocation (pick_task_id);

CREATE TABLE wms.shipment (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id    uuid NOT NULL REFERENCES wms.warehouse(id),
  shipment_number text NOT NULL,
  carrier_id      uuid REFERENCES wms.partner(id),
  tracking_number text,
  status          text NOT NULL DEFAULT 'shipped' CHECK (status IN ('open','shipped')),
  shipped_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid,
  UNIQUE (org_id, shipment_number)
);

-- Contenedor de empaque (caja o tarima) con su contenido.
CREATE TABLE wms.container (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id  uuid NOT NULL REFERENCES wms.warehouse(id),
  order_id      uuid NOT NULL REFERENCES wms.outbound_order(id),
  code          text NOT NULL,
  status        text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed','shipped')),
  weight_kg     numeric,
  shipment_id   uuid REFERENCES wms.shipment(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  row_version   integer NOT NULL DEFAULT 1,
  UNIQUE (warehouse_id, code)
);

CREATE TABLE wms.container_line (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  container_id  uuid NOT NULL REFERENCES wms.container(id),
  order_line_id uuid NOT NULL REFERENCES wms.order_line(id),
  item_id       uuid NOT NULL REFERENCES wms.item(id),
  lot_id        uuid REFERENCES wms.lot(id),
  serial        text,
  qty           numeric NOT NULL CHECK (qty > 0),
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid
);

-- Impresoras de etiquetas registradas: solo a estas se les puede mandar ZPL.
CREATE TABLE wms.printer (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id  uuid NOT NULL REFERENCES wms.warehouse(id),
  code          text NOT NULL,
  name          text NOT NULL,
  host          text NOT NULL,
  port          integer NOT NULL DEFAULT 9100 CHECK (port BETWEEN 1 AND 65535),
  archived_at   timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (warehouse_id, code)
);

CREATE SEQUENCE wms.wave_number_seq;
CREATE SEQUENCE wms.shipment_number_seq;
CREATE SEQUENCE wms.container_number_seq;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['outbound_order','order_line','wave','allocation','shipment','container','container_line','printer'] LOOP
    PERFORM wms.protect_table(('wms.' || t)::regclass);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['outbound_order','order_line','wave','allocation','container'] LOOP
    PERFORM wms.track_versions(('wms.' || t)::regclass);
  END LOOP;
END $$;
