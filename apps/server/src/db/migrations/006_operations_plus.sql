-- =====================================================================
-- 006_operations_plus.sql: citas de andén, cobro 3PL y fotos diarias
-- de inventario para cobrar almacenaje.
-- =====================================================================

CREATE TABLE wms.dock_appointment (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id     uuid NOT NULL REFERENCES wms.warehouse(id),
  dock_location_id uuid NOT NULL REFERENCES wms.location(id),
  kind             text NOT NULL CHECK (kind IN ('inbound','outbound')),
  carrier_id       uuid REFERENCES wms.partner(id),
  reference        text,                -- número de ASN o de embarque
  starts_at        timestamptz NOT NULL,
  ends_at          timestamptz NOT NULL CHECK (ends_at > starts_at),
  status           text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','arrived','done','cancelled','no_show')),
  arrived_at       timestamptz,
  note             text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  created_by       uuid,
  updated_at       timestamptz NOT NULL DEFAULT now(),
  row_version      integer NOT NULL DEFAULT 1
);
CREATE INDEX dock_appointment_time ON wms.dock_appointment (dock_location_id, starts_at);

-- Tarifas por dueño (cliente 3PL). Una tarifa nueva no cambia lo ya cobrado.
CREATE TABLE wms.billing_rate (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  owner_id    uuid NOT NULL REFERENCES wms.owner(id),
  event       text NOT NULL CHECK (event IN ('receive_unit','putaway_unit','pick_unit','ship_order','pack_container','storage_unit_day','return_unit')),
  rate        numeric NOT NULL CHECK (rate >= 0),
  currency    text NOT NULL DEFAULT 'MXN' CHECK (currency ~ '^[A-Z]{3}$'),
  valid_from  date NOT NULL DEFAULT current_date,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid
);
CREATE INDEX billing_rate_lookup ON wms.billing_rate (owner_id, event, valid_from DESC);

-- Unidades guardadas por dueño y almacén al cierre de cada día.
CREATE TABLE wms.storage_snapshot (
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  snapshot_date date NOT NULL,
  warehouse_id uuid NOT NULL REFERENCES wms.warehouse(id),
  owner_id     uuid NOT NULL REFERENCES wms.owner(id),
  units        numeric NOT NULL,
  locations    integer NOT NULL,
  PRIMARY KEY (snapshot_date, warehouse_id, owner_id)
);

-- Cargos calculados. Inmutables: si algo cambia, se genera un ajuste aparte.
CREATE TABLE wms.billing_charge (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  owner_id    uuid NOT NULL REFERENCES wms.owner(id),
  warehouse_id uuid NOT NULL REFERENCES wms.warehouse(id),
  event       text NOT NULL,
  source_kind text NOT NULL,
  source_id   text NOT NULL,
  activity_date date NOT NULL,
  qty         numeric NOT NULL,
  rate        numeric NOT NULL,
  amount      numeric NOT NULL,
  currency    text NOT NULL,
  run_id      uuid NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, event, source_kind, source_id)  -- nunca se cobra dos veces lo mismo
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['dock_appointment','billing_rate','storage_snapshot','billing_charge'] LOOP
    PERFORM wms.protect_table(('wms.' || t)::regclass);
  END LOOP;
  PERFORM wms.track_versions('wms.dock_appointment'::regclass);
END $$;
CREATE TRIGGER immutable BEFORE UPDATE ON wms.billing_charge FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();
CREATE TRIGGER immutable BEFORE UPDATE ON wms.billing_rate FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();
