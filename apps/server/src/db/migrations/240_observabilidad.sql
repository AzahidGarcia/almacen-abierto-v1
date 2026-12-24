-- =====================================================================
-- 240_observabilidad.sql: rastreo de errores y códigos de rastreo (ola 7).
--
-- 1. Código de rastreo (trace_id) en la bitácora de comandos, sus fallas, la
--    outbox y la cola de trabajos. El bus fija la variable de sesión
--    wms.trace_id al abrir la transacción del comando (en la misma ida y
--    vuelta que fija la organización) y estas columnas la toman solas con su
--    DEFAULT. Por eso no hubo que tocar cada INSERT ni la función SQL del
--    camino rápido de mover (migración 200): también ella queda rastreada.
--    Si no hay variable (scripts, migraciones), la columna queda en NULL.
--
-- 2. wms.error_group: errores agrupados por huella (mismo error en el mismo
--    lugar) con conteo, primera y última vez y los últimos códigos de
--    rastreo. Lo llena src/obs/errores.ts; lo leen view.errors y la pantalla
--    "Errores". No guarda entradas de comandos ni datos de personas: solo el
--    mensaje y la pila ya limpios de secretos, y el id interno del usuario.
--
-- Nada se borra: un grupo se marca como resuelto (resolved_at) y se reabre
-- solo si el error vuelve a pasar.
-- =====================================================================

-- Valor de la variable de sesión o NULL. STABLE: dentro de una consulta no cambia.
CREATE OR REPLACE FUNCTION wms.current_trace_id() RETURNS text
LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('wms.trace_id', true), '') $$;

ALTER TABLE wms.command_log     ADD COLUMN IF NOT EXISTS trace_id text DEFAULT wms.current_trace_id();
ALTER TABLE wms.command_failure ADD COLUMN IF NOT EXISTS trace_id text DEFAULT wms.current_trace_id();
ALTER TABLE wms.outbox_event    ADD COLUMN IF NOT EXISTS trace_id text DEFAULT wms.current_trace_id();
ALTER TABLE wms.job             ADD COLUMN IF NOT EXISTS trace_id text DEFAULT wms.current_trace_id();

-- text_pattern_ops: sirve para el código completo y para buscar por sus
-- primeros caracteres (el operador dicta "4f3a9c1e" por teléfono).
CREATE INDEX IF NOT EXISTS command_log_trace ON wms.command_log (trace_id text_pattern_ops) WHERE trace_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS command_failure_trace ON wms.command_failure (trace_id text_pattern_ops) WHERE trace_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS job_trace ON wms.job (trace_id) WHERE trace_id IS NOT NULL;
-- Para las métricas: trabajos corriendo (los en cola ya tienen job_ready).
CREATE INDEX IF NOT EXISTS job_running ON wms.job (id) WHERE status = 'running';

CREATE TABLE wms.error_group (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- NULL = error de la instalación sin organización (por ejemplo el worker
  -- sin poder conectarse). Solo lo ve quien tiene todos los permisos.
  org_id         uuid REFERENCES wms.organization(id),
  fingerprint    text NOT NULL CHECK (fingerprint ~ '^[0-9a-f]{8,64}$'),
  source         text NOT NULL CHECK (source IN ('servidor','worker','web','pistola','gateway')),
  level          text NOT NULL CHECK (level IN ('error','aviso')),
  code           text NOT NULL CHECK (length(code) BETWEEN 1 AND 80),
  where_at       text NOT NULL DEFAULT '' CHECK (length(where_at) <= 200),
  message        text NOT NULL CHECK (length(message) <= 1100),
  stack          text CHECK (length(stack) <= 4100),
  count          bigint NOT NULL DEFAULT 1 CHECK (count > 0),
  first_seen_at  timestamptz NOT NULL DEFAULT now(),
  last_seen_at   timestamptz NOT NULL DEFAULT now(),
  last_trace_id  text,
  -- Los últimos 5 códigos de rastreo (el más nuevo primero).
  trace_ids      text[] NOT NULL DEFAULT '{}',
  last_user_id   uuid,
  release        text,
  resolved_at    timestamptz,
  resolved_by    uuid,
  resolve_note   text CHECK (length(resolve_note) <= 500)
);
-- NULLS NOT DISTINCT: los errores sin organización también se agrupan entre sí.
CREATE UNIQUE INDEX error_group_fp ON wms.error_group (org_id, fingerprint) NULLS NOT DISTINCT;
CREATE INDEX error_group_recent ON wms.error_group (org_id, last_seen_at DESC);
CREATE INDEX error_group_trace ON wms.error_group (last_trace_id) WHERE last_trace_id IS NOT NULL;
SELECT wms.protect_table('wms.error_group'::regclass);

-- Aislamiento por organización (como 007_rls.sql). Los errores sin
-- organización se ven desde cualquiera; la consulta view.errors solo los
-- muestra a quien tiene todos los permisos ('*').
ALTER TABLE wms.error_group ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.error_group
  USING (wms.current_org() IS NULL OR org_id IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id IS NULL OR org_id = wms.current_org());

COMMENT ON TABLE wms.error_group IS 'Errores agrupados por huella (mismo error en el mismo lugar): conteo, primera y última vez y códigos de rastreo de ejemplo. Lo leen la pantalla Errores y view.errors.';
COMMENT ON COLUMN wms.command_log.trace_id IS 'Código de rastreo de la petición o trabajo que ejecutó el comando (encabezado x-trace-id).';
COMMENT ON COLUMN wms.command_failure.trace_id IS 'Código de rastreo del comando que falló.';
COMMENT ON COLUMN wms.outbox_event.trace_id IS 'Código de rastreo del comando que generó el evento.';
COMMENT ON COLUMN wms.job.trace_id IS 'Código de rastreo de quien encoló el trabajo; el worker lo continúa.';

-- Eventos de un comando (para view.trace: qué publicó el comando del código de rastreo).
CREATE INDEX IF NOT EXISTS outbox_event_command ON wms.outbox_event (command_log_id) WHERE command_log_id IS NOT NULL;
