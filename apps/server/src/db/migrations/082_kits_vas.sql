-- =====================================================================
-- 082_kits_vas.sql: listas de materiales de kits, órdenes de armado y
-- desarmado, y tareas de servicios de valor agregado (VAS).
-- =====================================================================

-- Lista de materiales (BOM). Cada cambio crea una versión nueva; la anterior
-- se archiva para que las órdenes ya creadas sigan usando la suya.
CREATE TABLE wms.kit_bom (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  owner_id     uuid NOT NULL REFERENCES wms.owner(id),
  kit_item_id  uuid NOT NULL REFERENCES wms.item(id),
  version      integer NOT NULL,
  note         text,
  archived_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  UNIQUE (kit_item_id, version)
);
CREATE UNIQUE INDEX kit_bom_active ON wms.kit_bom (kit_item_id) WHERE archived_at IS NULL;

CREATE TABLE wms.kit_bom_line (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES wms.organization(id),
  bom_id            uuid NOT NULL REFERENCES wms.kit_bom(id),
  component_item_id uuid NOT NULL REFERENCES wms.item(id),
  qty_per           numeric NOT NULL CHECK (qty_per > 0),
  created_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (bom_id, component_item_id)
);

-- Orden de trabajo de armado (kit) o desarmado (dekit).
CREATE TABLE wms.work_order (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id              uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id        uuid NOT NULL REFERENCES wms.warehouse(id),
  owner_id            uuid NOT NULL REFERENCES wms.owner(id),
  wo_number           text NOT NULL,
  kind                text NOT NULL CHECK (kind IN ('kit','dekit')),
  kit_item_id         uuid NOT NULL REFERENCES wms.item(id),
  bom_id              uuid NOT NULL REFERENCES wms.kit_bom(id),
  station_location_id uuid NOT NULL REFERENCES wms.location(id),
  qty_planned         numeric NOT NULL CHECK (qty_planned > 0),
  qty_done            numeric NOT NULL DEFAULT 0 CHECK (qty_done >= 0),
  status              text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','done','cancelled')),
  cancel_reason       text,
  finished_at         timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  created_by          uuid,
  updated_at          timestamptz NOT NULL DEFAULT now(),
  updated_by          uuid,
  row_version         integer NOT NULL DEFAULT 1,
  CONSTRAINT wo_done_not_above_planned CHECK (qty_done <= qty_planned),
  UNIQUE (org_id, wo_number)
);

-- Componentes de la orden: cuánto se necesita, cuánto se llevó a la
-- estación (staged), cuánto se consumió y cuánto se regresó.
CREATE TABLE wms.work_order_component (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  work_order_id uuid NOT NULL REFERENCES wms.work_order(id),
  item_id       uuid NOT NULL REFERENCES wms.item(id),
  qty_per       numeric NOT NULL CHECK (qty_per > 0),
  required_qty  numeric NOT NULL CHECK (required_qty > 0),
  staged_qty    numeric NOT NULL DEFAULT 0 CHECK (staged_qty >= 0),
  consumed_qty  numeric NOT NULL DEFAULT 0 CHECK (consumed_qty >= 0),
  returned_qty  numeric NOT NULL DEFAULT 0 CHECK (returned_qty >= 0),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  row_version   integer NOT NULL DEFAULT 1,
  UNIQUE (work_order_id, item_id)
);

-- Tareas de VAS: etiquetar, re-etiquetar, envolver para regalo, ensamble
-- ligero, reacondicionar devoluciones. Si vienen de un pedido, bloquean su
-- empaque hasta terminarse (ver pendingVasForOrder en modules/vas.ts).
CREATE TABLE wms.vas_task (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id   uuid NOT NULL REFERENCES wms.warehouse(id),
  owner_id       uuid NOT NULL REFERENCES wms.owner(id),
  kind           text NOT NULL CHECK (kind IN ('label','relabel','gift_wrap','light_assembly','recondition','other')),
  instructions   text NOT NULL,
  order_id       uuid REFERENCES wms.outbound_order(id),
  order_line_id  uuid REFERENCES wms.order_line(id),
  reference_kind text,          -- p.ej. 'return_line' para reacondicionar
  reference_id   uuid,
  item_id        uuid REFERENCES wms.item(id),
  lot_id         uuid REFERENCES wms.lot(id),
  serial         text,
  location_id    uuid REFERENCES wms.location(id),
  qty            numeric NOT NULL CHECK (qty > 0),
  done_qty       numeric NOT NULL DEFAULT 0 CHECK (done_qty >= 0),
  status         text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','done','cancelled')),
  assigned_to    uuid,
  started_at     timestamptz,
  finished_at    timestamptz,
  outcome        text,
  note           text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  created_by     uuid,
  updated_at     timestamptz NOT NULL DEFAULT now(),
  updated_by     uuid,
  row_version    integer NOT NULL DEFAULT 1,
  CONSTRAINT vas_done_not_above_qty CHECK (done_qty <= qty)
);
CREATE INDEX vas_task_order ON wms.vas_task (order_id) WHERE status IN ('open','in_progress');
CREATE INDEX vas_task_open ON wms.vas_task (warehouse_id, status) WHERE status IN ('open','in_progress');

CREATE SEQUENCE wms.work_order_number_seq;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['kit_bom','kit_bom_line','work_order','work_order_component','vas_task'] LOOP
    PERFORM wms.protect_table(('wms.' || t)::regclass);
    EXECUTE format('ALTER TABLE wms.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY org_isolation ON wms.%I
      USING (wms.current_org() IS NULL OR org_id = wms.current_org())
      WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org())$p$, t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['work_order','work_order_component','vas_task'] LOOP
    PERFORM wms.track_versions(('wms.' || t)::regclass);
  END LOOP;
END $$;
-- Una línea de BOM no se edita: se crea otra versión de la lista.
CREATE TRIGGER immutable BEFORE UPDATE ON wms.kit_bom_line FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();

-- Permisos nuevos en los roles base que ya existen (las organizaciones
-- nuevas los toman de DEFAULT_ROLES en modules/security.ts).
UPDATE wms.role SET permissions = (SELECT array_agg(DISTINCT p) FROM unnest(permissions || ARRAY['rma.*','rtv.*','kit.*','vas.*','disposal.*']) AS p)
WHERE code = 'supervisor';
UPDATE wms.role SET permissions = (SELECT array_agg(DISTINCT p) FROM unnest(permissions || ARRAY[
  'rma.receive_open','rma.receive_line','rma.receive_close','rma.inspect','view.rmas','view.rma','view.return_pending',
  'rtv.pick','view.rtvs','kit.stage','kit.unstage','kit.build','kit.unbuild','view.work_orders','view.work_order','vas.task_start','vas.task_complete','view.vas_tasks']) AS p)
WHERE code = 'operator';
