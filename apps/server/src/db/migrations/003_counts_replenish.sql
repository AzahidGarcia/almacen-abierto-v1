-- =====================================================================
-- 003_counts_replenish.sql: conteos cíclicos y reglas de reabasto.
-- =====================================================================

CREATE TABLE wms.count_plan (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id  uuid NOT NULL REFERENCES wms.warehouse(id),
  name          text NOT NULL,
  kind          text NOT NULL CHECK (kind IN ('locations','zone','items','abc')),
  blind         boolean NOT NULL DEFAULT true,   -- ciego: quien cuenta no ve la cantidad del sistema
  criteria      jsonb NOT NULL DEFAULT '{}',
  status        text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid,
  closed_at     timestamptz,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  row_version   integer NOT NULL DEFAULT 1
);

CREATE TABLE wms.count_result (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  plan_id       uuid NOT NULL REFERENCES wms.count_plan(id),
  task_id       uuid NOT NULL REFERENCES wms.task(id),
  location_id   uuid NOT NULL REFERENCES wms.location(id),
  item_id       uuid NOT NULL REFERENCES wms.item(id),
  owner_id      uuid NOT NULL REFERENCES wms.owner(id),
  lot_id        uuid REFERENCES wms.lot(id),
  attempt       integer NOT NULL DEFAULT 1,
  system_qty    numeric NOT NULL,
  counted_qty   numeric NOT NULL CHECK (counted_qty >= 0),
  variance      numeric NOT NULL,
  status        text NOT NULL CHECK (status IN ('matched','recount','pending_review','applied','dismissed')),
  movement_id   bigint REFERENCES wms.inventory_movement(id),
  counted_by    uuid,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  row_version   integer NOT NULL DEFAULT 1
);

-- Reabasto de ubicaciones de surtido: mínimo y máximo por artículo y ubicación.
CREATE TABLE wms.replenish_rule (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id  uuid NOT NULL REFERENCES wms.warehouse(id),
  location_id   uuid NOT NULL REFERENCES wms.location(id),
  item_id       uuid NOT NULL REFERENCES wms.item(id),
  min_qty       numeric NOT NULL CHECK (min_qty >= 0),
  max_qty       numeric NOT NULL,
  archived_at   timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  row_version   integer NOT NULL DEFAULT 1,
  CHECK (max_qty > min_qty),
  UNIQUE (location_id, item_id)
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['count_plan','count_result','replenish_rule'] LOOP
    PERFORM wms.protect_table(('wms.' || t)::regclass);
    PERFORM wms.track_versions(('wms.' || t)::regclass);
  END LOOP;
END $$;
