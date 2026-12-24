-- =====================================================================
-- 060_yard.sql: patio y andenes.
--
-- El patio es todo lo que pasa entre la caseta y la puerta de andén:
--   - áreas (entrada, salida, estacionamiento, vacíos, lavado) con cajones;
--   - puertas de andén: atributos extra sobre una ubicación de andén ya
--     existente (dirección, refrigerada, bloqueada);
--   - equipo (remolques, contenedores, tractores) identificado por
--     transportista + número, único mientras esté dentro del patio;
--   - tareas de movimiento para el patiero (de cajón a puerta y de regreso);
--   - bitácora de eventos del patio (inmutable).
-- Nada se borra: las áreas y cajones se archivan y el equipo "sale".
-- =====================================================================

CREATE TABLE wms.yard_area (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id uuid NOT NULL REFERENCES wms.warehouse(id),
  code         text NOT NULL CHECK (length(code) BETWEEN 1 AND 64),
  name         text NOT NULL,
  -- entry = entrada/espera, exit = salida, parking = estacionamiento de cargados,
  -- empty = vacíos, wash = lavado
  kind         text NOT NULL CHECK (kind IN ('entry','exit','parking','empty','wash')),
  archived_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  row_version  integer NOT NULL DEFAULT 1,
  UNIQUE (warehouse_id, code)
);

CREATE TABLE wms.yard_slot (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id uuid NOT NULL REFERENCES wms.warehouse(id),
  area_id      uuid NOT NULL REFERENCES wms.yard_area(id),
  code         text NOT NULL CHECK (length(code) BETWEEN 1 AND 64),
  -- tiene toma de corriente para la unidad de refrigeración del remolque
  refrigerated boolean NOT NULL DEFAULT false,
  archived_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  row_version  integer NOT NULL DEFAULT 1,
  UNIQUE (warehouse_id, code)
);

-- Una puerta de andén es una ubicación de andén (recepción, embarque o
-- preparación) con atributos de patio. La cita de andén ya apunta a la ubicación.
CREATE TABLE wms.dock_door (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id   uuid NOT NULL REFERENCES wms.warehouse(id),
  location_id    uuid NOT NULL UNIQUE REFERENCES wms.location(id),
  direction      text NOT NULL DEFAULT 'both' CHECK (direction IN ('inbound','outbound','both')),
  refrigerated   boolean NOT NULL DEFAULT false,
  blocked_at     timestamptz,
  blocked_reason text,
  blocked_by     uuid,
  archived_at    timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  created_by     uuid,
  updated_at     timestamptz NOT NULL DEFAULT now(),
  row_version    integer NOT NULL DEFAULT 1
);

CREATE TABLE wms.yard_equipment (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id    uuid NOT NULL REFERENCES wms.warehouse(id),
  kind            text NOT NULL CHECK (kind IN ('trailer','container','tractor','truck')),
  carrier_id      uuid REFERENCES wms.partner(id),
  number          text NOT NULL CHECK (length(number) BETWEEN 1 AND 40),
  load_state      text NOT NULL CHECK (load_state IN ('loaded','empty')),
  refrigerated    boolean NOT NULL DEFAULT false,
  -- waiting = en espera de autorización (sin cita, fuera de horario)
  -- on_hold = retenido (sello distinto o roto); no va a puerta ni sale
  status          text NOT NULL DEFAULT 'in_yard' CHECK (status IN ('waiting','in_yard','on_hold','departed')),
  hold_reason     text,
  appointment_id  uuid REFERENCES wms.dock_appointment(id),
  driver_name     text,
  plate           text,
  seal_arrival    text,          -- sello con el que llegó
  seal_current    text,          -- sello vigente (cambia al cargar y sellar de nuevo)
  seal_departure  text,          -- sello verificado al salir
  -- Enlace con la carga del camión (la hace otro módulo): número de embarque
  -- o de carga como texto, y su estado.
  load_reference  text,
  load_status     text NOT NULL DEFAULT 'none' CHECK (load_status IN ('none','loading','closed')),
  -- dónde está: un cajón, una puerta o ninguno (en caseta, recién llegado)
  slot_id         uuid REFERENCES wms.yard_slot(id),
  door_id         uuid REFERENCES wms.dock_door(id),
  arrived_at      timestamptz NOT NULL DEFAULT now(),
  departed_at     timestamptz,
  note            text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid,
  updated_at      timestamptz NOT NULL DEFAULT now(),
  row_version     integer NOT NULL DEFAULT 1,
  CHECK (slot_id IS NULL OR door_id IS NULL),
  CHECK ((status = 'departed') = (departed_at IS NOT NULL))
);
-- El mismo remolque del mismo transportista no puede estar dos veces dentro del patio.
CREATE UNIQUE INDEX yard_equipment_inside ON wms.yard_equipment
  (org_id, coalesce(carrier_id, '00000000-0000-0000-0000-000000000000'::uuid), upper(number))
  WHERE departed_at IS NULL;
-- Un cajón y una puerta solo tienen un equipo a la vez (la base lo garantiza).
CREATE UNIQUE INDEX yard_equipment_slot ON wms.yard_equipment (slot_id) WHERE departed_at IS NULL AND slot_id IS NOT NULL;
CREATE UNIQUE INDEX yard_equipment_door ON wms.yard_equipment (door_id) WHERE departed_at IS NULL AND door_id IS NOT NULL;
CREATE INDEX yard_equipment_wh ON wms.yard_equipment (warehouse_id, status);

-- Lo que se espera de una cita: qué remolque y con qué sello llega.
ALTER TABLE wms.dock_appointment ADD COLUMN expected_equipment text;
ALTER TABLE wms.dock_appointment ADD COLUMN expected_seal text;

-- Tareas del patiero. El destino queda reservado mientras la tarea está abierta.
CREATE TABLE wms.yard_move (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id  uuid NOT NULL REFERENCES wms.warehouse(id),
  equipment_id  uuid NOT NULL REFERENCES wms.yard_equipment(id),
  from_slot_id  uuid REFERENCES wms.yard_slot(id),
  from_door_id  uuid REFERENCES wms.dock_door(id),
  to_slot_id    uuid REFERENCES wms.yard_slot(id),
  to_door_id    uuid REFERENCES wms.dock_door(id),
  status        text NOT NULL DEFAULT 'open' CHECK (status IN ('open','assigned','done','cancelled')),
  priority      integer NOT NULL DEFAULT 50,
  assigned_to   uuid,
  started_at    timestamptz,
  finished_at   timestamptz,
  -- a dónde quedó en realidad, si fue distinto a lo planeado, y por qué
  final_slot_id uuid REFERENCES wms.yard_slot(id),
  final_door_id uuid REFERENCES wms.dock_door(id),
  exception     text,
  note          text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  row_version   integer NOT NULL DEFAULT 1,
  CHECK ((to_slot_id IS NULL) <> (to_door_id IS NULL))
);
CREATE UNIQUE INDEX yard_move_one_open ON wms.yard_move (equipment_id) WHERE status IN ('open','assigned');
CREATE UNIQUE INDEX yard_move_door_reserved ON wms.yard_move (to_door_id) WHERE status IN ('open','assigned') AND to_door_id IS NOT NULL;
CREATE UNIQUE INDEX yard_move_slot_reserved ON wms.yard_move (to_slot_id) WHERE status IN ('open','assigned') AND to_slot_id IS NOT NULL;
CREATE INDEX yard_move_done ON wms.yard_move (warehouse_id, finished_at) WHERE status = 'done';

-- Bitácora del patio: llegada, movimientos, sellos, retenciones, excepciones y salida.
CREATE TABLE wms.yard_event (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id uuid NOT NULL REFERENCES wms.warehouse(id),
  equipment_id uuid NOT NULL REFERENCES wms.yard_equipment(id),
  kind         text NOT NULL,
  -- texto legible de dónde a dónde (códigos de cajón o puerta)
  from_place   text,
  to_place     text,
  details      jsonb NOT NULL DEFAULT '{}',
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid
);
CREATE INDEX yard_event_equipment ON wms.yard_event (equipment_id, created_at);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['yard_area','yard_slot','dock_door','yard_equipment','yard_move','yard_event'] LOOP
    PERFORM wms.protect_table(('wms.' || t)::regclass);
    EXECUTE format('ALTER TABLE wms.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY org_isolation ON wms.%I
      USING (wms.current_org() IS NULL OR org_id = wms.current_org())
      WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org())$p$, t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['yard_area','yard_slot','dock_door','yard_equipment','yard_move'] LOOP
    PERFORM wms.track_versions(('wms.' || t)::regclass);
  END LOOP;
END $$;
CREATE TRIGGER immutable BEFORE UPDATE ON wms.yard_event FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();

-- Rol base "yard" (caseta y patiero) y permisos del patio y labor para supervisión,
-- en organizaciones creadas antes de que existieran.
INSERT INTO wms.role (org_id, code, name, permissions)
SELECT o.id, 'yard', 'Patio (caseta y patiero)',
       ARRAY['me.*','view.yard','view.yard_equipment','view.yard_moves','view.yard_alerts','view.yard_history','view.dock_schedule',
             'yard.check_in','yard.check_out','yard.move_claim','yard.move_confirm','yard.seal_record','yard.correct_location',
             'labor.indirect_start','labor.indirect_stop']
FROM wms.organization o
ON CONFLICT (org_id, code) DO NOTHING;
UPDATE wms.role SET permissions = permissions || ARRAY['yard.*','labor.*']
WHERE code = 'supervisor' AND NOT ('yard.*' = ANY(permissions));
UPDATE wms.role SET permissions = permissions || ARRAY['labor.indirect_start','labor.indirect_stop']
WHERE code = 'operator' AND NOT ('labor.indirect_start' = ANY(permissions));
