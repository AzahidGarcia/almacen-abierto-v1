-- =====================================================================
-- 070_control_inventario.sql: control de inventario completo.
--
--   * Catálogo de motivos de ajuste por nivel (organización o almacén).
--   * Estado "en inspección" para el inventario.
--   * Retenciones por lote, artículo, dueño o ubicación, con liberación
--     por otra persona (cuatro ojos).
--   * Inventario físico con ubicaciones congeladas: mientras el plan está
--     abierto, ningún movimiento puede tocar esas ubicaciones salvo los
--     ajustes del propio conteo.
--   * Programa de conteo cíclico ABC con su calendario.
--   * Traspasos entre almacenes con inventario en tránsito visible.
--   * Reabasto por caja completa.
-- Nada se borra: todo se archiva, se cierra o se corrige con movimientos.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Motivos de ajuste. warehouse_id NULL = vale para toda la organización;
-- un motivo con el mismo código en un almacén lo sustituye ahí.
-- ---------------------------------------------------------------------
CREATE TABLE wms.adjust_reason (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id      uuid REFERENCES wms.warehouse(id),
  code              text NOT NULL CHECK (code ~ '^[A-Z0-9_-]{2,40}$'),
  name              text NOT NULL,
  -- cómo se reporta: merma, daño, hallazgo, error humano o diferencia de conteo
  category          text NOT NULL CHECK (category IN ('shrinkage','damage','found','human_error','count_variance','operational')),
  -- 'in' solo suma, 'out' solo resta, 'both' cualquiera
  direction         text NOT NULL DEFAULT 'both' CHECK (direction IN ('in','out','both')),
  requires_approval boolean NOT NULL DEFAULT false,
  archived_at       timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid,
  updated_at        timestamptz NOT NULL DEFAULT now(),
  updated_by        uuid,
  row_version       integer NOT NULL DEFAULT 1,
  UNIQUE NULLS NOT DISTINCT (org_id, warehouse_id, code)
);

-- ---------------------------------------------------------------------
-- Estado "en inspección" (control de calidad antes de liberar).
-- ---------------------------------------------------------------------
ALTER TABLE wms.inventory_balance DROP CONSTRAINT inventory_balance_status_check;
ALTER TABLE wms.inventory_balance ADD CONSTRAINT inventory_balance_status_check
  CHECK (status IN ('available','quarantine','damaged','hold','inspection'));

-- ---------------------------------------------------------------------
-- Retenciones. Cada una aplica a UN tipo de cosa; lo que toca una
-- retención activa no se asigna a pedidos ni se usa para reabastecer.
-- ---------------------------------------------------------------------
CREATE TABLE wms.inventory_hold (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id uuid REFERENCES wms.warehouse(id),   -- NULL = todos los almacenes
  kind         text NOT NULL CHECK (kind IN ('lot','item','owner','location')),
  lot_id       uuid REFERENCES wms.lot(id),
  item_id      uuid REFERENCES wms.item(id),
  owner_id     uuid REFERENCES wms.owner(id),
  location_id  uuid REFERENCES wms.location(id),
  reason_code  text NOT NULL,
  reason       text NOT NULL,
  placed_by    uuid NOT NULL,
  placed_at    timestamptz NOT NULL DEFAULT now(),
  released_by  uuid,
  released_at  timestamptz,
  release_note text,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  row_version  integer NOT NULL DEFAULT 1,
  -- cada tipo exige su dato (una retención de artículo puede limitarse a un dueño)
  CHECK (kind <> 'lot' OR lot_id IS NOT NULL),
  CHECK (kind <> 'item' OR item_id IS NOT NULL),
  CHECK (kind <> 'owner' OR owner_id IS NOT NULL),
  CHECK (kind <> 'location' OR location_id IS NOT NULL),
  -- cuatro ojos: quien retiene no libera
  CHECK (released_by IS NULL OR released_by <> placed_by)
);
CREATE INDEX inventory_hold_active ON wms.inventory_hold (org_id) WHERE released_at IS NULL;

-- ¿Este saldo está retenido? La usan la asignación de pedidos y el reabasto.
CREATE OR REPLACE FUNCTION wms.stock_on_hold(p_item uuid, p_owner uuid, p_lot uuid, p_location uuid)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM wms.inventory_hold h
    JOIN wms.location l ON l.id = p_location
    WHERE h.released_at IS NULL
      AND (h.warehouse_id IS NULL OR h.warehouse_id = l.warehouse_id)
      AND ((h.kind = 'lot' AND h.lot_id = p_lot)
        OR (h.kind = 'item' AND h.item_id = p_item AND (h.owner_id IS NULL OR h.owner_id = p_owner))
        OR (h.kind = 'owner' AND h.owner_id = p_owner)
        OR (h.kind = 'location' AND h.location_id = p_location)))
$$;

-- ---------------------------------------------------------------------
-- Conteos: tipos nuevos, congelamiento, programa ABC y decisiones.
-- ---------------------------------------------------------------------
ALTER TABLE wms.count_plan DROP CONSTRAINT count_plan_kind_check;
ALTER TABLE wms.count_plan ADD CONSTRAINT count_plan_kind_check
  CHECK (kind IN ('locations','zone','items','abc','physical','event','program'));
ALTER TABLE wms.count_plan DROP CONSTRAINT count_plan_status_check;
ALTER TABLE wms.count_plan ADD CONSTRAINT count_plan_status_check
  CHECK (status IN ('open','closed','cancelled'));
-- freeze: inventario físico con la operación detenida en esas ubicaciones
ALTER TABLE wms.count_plan ADD COLUMN frozen boolean NOT NULL DEFAULT false;
ALTER TABLE wms.count_plan ADD COLUMN program_id uuid;
ALTER TABLE wms.count_plan ADD COLUMN close_note text;
ALTER TABLE wms.count_plan ADD COLUMN closed_by uuid;

ALTER TABLE wms.count_result DROP CONSTRAINT count_result_status_check;
ALTER TABLE wms.count_result ADD CONSTRAINT count_result_status_check
  CHECK (status IN ('matched','recount','pending_review','applied','dismissed','rejected'));
ALTER TABLE wms.count_result ADD COLUMN unit_cost numeric NOT NULL DEFAULT 0;
ALTER TABLE wms.count_result ADD COLUMN decided_by uuid;
ALTER TABLE wms.count_result ADD COLUMN decision_note text;

-- Ubicaciones de cada plan (sirve para congelar y para saber qué faltó contar).
CREATE TABLE wms.count_plan_location (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  plan_id     uuid NOT NULL REFERENCES wms.count_plan(id),
  location_id uuid NOT NULL REFERENCES wms.location(id),
  UNIQUE (plan_id, location_id)
);
CREATE INDEX count_plan_location_loc ON wms.count_plan_location (location_id);

-- Freno de base de datos: un movimiento no puede tocar una ubicación
-- congelada por un inventario físico abierto, salvo los ajustes de ese plan.
CREATE OR REPLACE FUNCTION wms.count_freeze_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE hit record;
BEGIN
  SELECT p.name, l.code INTO hit
  FROM wms.count_plan_location fl
  JOIN wms.count_plan p ON p.id = fl.plan_id
  JOIN wms.location l ON l.id = fl.location_id
  WHERE p.status = 'open' AND p.frozen
    AND fl.location_id IN (NEW.from_location_id, NEW.to_location_id)
    AND NOT (coalesce(NEW.reference_kind, '') = 'count_plan' AND NEW.reference_id IS NOT DISTINCT FROM p.id)
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'La ubicación % está congelada por el inventario físico "%": espera a que se cierre.', hit.code, hit.name
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER count_freeze BEFORE INSERT ON wms.inventory_movement
  FOR EACH ROW EXECUTE FUNCTION wms.count_freeze_guard();

-- Programa de conteo cíclico: cada cuántos días se cuenta cada clase ABC.
CREATE TABLE wms.count_program (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id    uuid NOT NULL REFERENCES wms.warehouse(id),
  name            text NOT NULL,
  a_days          integer NOT NULL CHECK (a_days > 0),
  b_days          integer NOT NULL CHECK (b_days > 0),
  c_days          integer NOT NULL CHECK (c_days > 0),
  abc_window_days integer NOT NULL DEFAULT 90,
  max_locations_per_day integer,               -- NULL = sin límite
  blind           boolean NOT NULL DEFAULT true,
  active          boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid,
  updated_at      timestamptz NOT NULL DEFAULT now(),
  row_version     integer NOT NULL DEFAULT 1,
  UNIQUE (warehouse_id, name)
);
ALTER TABLE wms.count_plan ADD CONSTRAINT count_plan_program FOREIGN KEY (program_id) REFERENCES wms.count_program(id);

-- Una corrida por programa y día: generar dos veces el mismo día no duplica.
CREATE TABLE wms.count_program_run (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  program_id  uuid NOT NULL REFERENCES wms.count_program(id),
  run_date    date NOT NULL,
  plan_id     uuid REFERENCES wms.count_plan(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (program_id, run_date)
);

-- ---------------------------------------------------------------------
-- Traspasos entre almacenes. Lo enviado vive en una ubicación de tránsito
-- del almacén origen (con un LPN por traspaso) hasta que destino lo recibe.
-- ---------------------------------------------------------------------
CREATE TABLE wms.transfer_order (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES wms.organization(id),
  number            text NOT NULL,
  from_warehouse_id uuid NOT NULL REFERENCES wms.warehouse(id),
  to_warehouse_id   uuid NOT NULL REFERENCES wms.warehouse(id),
  status            text NOT NULL DEFAULT 'open'
                    CHECK (status IN ('open','in_transit','receiving','closed','cancelled')),
  transit_location_id uuid REFERENCES wms.location(id),
  transit_lpn_id    uuid REFERENCES wms.lpn(id),
  note              text,
  close_note        text,
  shipped_at        timestamptz,
  closed_at         timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid,
  updated_at        timestamptz NOT NULL DEFAULT now(),
  row_version       integer NOT NULL DEFAULT 1,
  CHECK (from_warehouse_id <> to_warehouse_id),
  UNIQUE (org_id, number)
);

CREATE TABLE wms.transfer_line (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  transfer_id   uuid NOT NULL REFERENCES wms.transfer_order(id),
  line_no       integer NOT NULL,
  item_id       uuid NOT NULL REFERENCES wms.item(id),
  owner_id      uuid NOT NULL REFERENCES wms.owner(id),
  lot_id        uuid REFERENCES wms.lot(id),
  qty           numeric NOT NULL CHECK (qty > 0),
  shipped_qty   numeric NOT NULL DEFAULT 0 CHECK (shipped_qty >= 0),
  received_qty  numeric NOT NULL DEFAULT 0 CHECK (received_qty >= 0),   -- en buen estado
  damaged_qty   numeric NOT NULL DEFAULT 0 CHECK (damaged_qty >= 0),
  over_qty      numeric NOT NULL DEFAULT 0 CHECK (over_qty >= 0),       -- sobrante: llegó más de lo enviado
  -- cómo se explicó el faltante al cerrar: perdido en tránsito o regresado a origen
  short_qty     numeric NOT NULL DEFAULT 0 CHECK (short_qty >= 0),
  returned_qty  numeric NOT NULL DEFAULT 0 CHECK (returned_qty >= 0),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  row_version   integer NOT NULL DEFAULT 1,
  UNIQUE (transfer_id, line_no)
);

-- ---------------------------------------------------------------------
-- Reabasto por caja completa: la cantidad se redondea a múltiplos.
-- ---------------------------------------------------------------------
ALTER TABLE wms.replenish_rule ADD COLUMN case_qty numeric CHECK (case_qty IS NULL OR case_qty > 0);

-- ---------------------------------------------------------------------
-- Protección, versiones y aislamiento por organización.
-- ---------------------------------------------------------------------
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['adjust_reason','inventory_hold','count_plan_location','count_program','count_program_run','transfer_order','transfer_line'] LOOP
    PERFORM wms.protect_table(('wms.' || t)::regclass);
    EXECUTE format('ALTER TABLE wms.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY org_isolation ON wms.%I
      USING (wms.current_org() IS NULL OR org_id = wms.current_org())
      WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org())$p$, t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['adjust_reason','inventory_hold','count_program','transfer_order','transfer_line'] LOOP
    PERFORM wms.track_versions(('wms.' || t)::regclass);
  END LOOP;
END $$;
-- Las ubicaciones de un plan y las corridas del programa no cambian.
CREATE TRIGGER immutable BEFORE UPDATE ON wms.count_plan_location FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();
CREATE TRIGGER immutable BEFORE UPDATE ON wms.count_program_run FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();
