-- =====================================================================
-- 061_labor.sql: estándares de labor y tiempo indirecto.
--
-- Estándar = cuánto DEBERÍA tardar una tarea: tiempo fijo + tiempo por
-- unidad + tiempo por ubicación visitada. Se guarda por almacén y tipo de
-- tarea. Un cambio no reescribe la historia: el estándar anterior se
-- archiva y el nuevo vale desde ese momento, así los rendimientos pasados
-- se siguen calculando con el estándar que estaba vigente.
--
-- Tiempo indirecto = tiempo pagado que no produce tareas (junta, limpieza,
-- espera...). Se registra con motivo; un error se anula con motivo, no se borra.
-- =====================================================================

CREATE TABLE wms.labor_standard (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id               uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id         uuid NOT NULL REFERENCES wms.warehouse(id),
  task_kind            text NOT NULL CHECK (length(task_kind) BETWEEN 1 AND 40),
  fixed_seconds        numeric NOT NULL CHECK (fixed_seconds >= 0),
  per_unit_seconds     numeric NOT NULL DEFAULT 0 CHECK (per_unit_seconds >= 0),
  per_location_seconds numeric NOT NULL DEFAULT 0 CHECK (per_location_seconds >= 0),
  valid_from           timestamptz NOT NULL DEFAULT now(),
  archived_at          timestamptz,
  note                 text,
  created_at           timestamptz NOT NULL DEFAULT now(),
  created_by           uuid
);
-- Solo un estándar vigente por almacén y tipo de tarea.
CREATE UNIQUE INDEX labor_standard_active ON wms.labor_standard (warehouse_id, task_kind) WHERE archived_at IS NULL;

CREATE TABLE wms.labor_indirect (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES wms.organization(id),
  warehouse_id uuid NOT NULL REFERENCES wms.warehouse(id),
  user_id      uuid NOT NULL REFERENCES wms.app_user(id),
  reason       text NOT NULL CHECK (length(reason) BETWEEN 1 AND 40),
  started_at   timestamptz NOT NULL,
  ended_at     timestamptz,
  note         text,
  voided_at    timestamptz,
  void_reason  text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  row_version  integer NOT NULL DEFAULT 1,
  CHECK (ended_at IS NULL OR ended_at > started_at)
);
-- Una persona solo tiene una actividad indirecta abierta a la vez.
CREATE UNIQUE INDEX labor_indirect_open ON wms.labor_indirect (user_id) WHERE ended_at IS NULL AND voided_at IS NULL;
CREATE INDEX labor_indirect_period ON wms.labor_indirect (warehouse_id, started_at);

-- Para calcular rendimiento por persona sin recorrer todas las tareas.
CREATE INDEX task_done_by_person ON wms.task (warehouse_id, assigned_to, finished_at) WHERE status = 'done';

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['labor_standard','labor_indirect'] LOOP
    PERFORM wms.protect_table(('wms.' || t)::regclass);
    EXECUTE format('ALTER TABLE wms.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY org_isolation ON wms.%I
      USING (wms.current_org() IS NULL OR org_id = wms.current_org())
      WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org())$p$, t);
  END LOOP;
  PERFORM wms.track_versions('wms.labor_indirect'::regclass);
END $$;
